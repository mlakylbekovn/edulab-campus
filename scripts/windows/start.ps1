# EduLab Campus - start on this Windows computer (Docker Desktop). Run through EduLab-Start.bat.
# First start builds the app (5-15 minutes, needs internet); later starts take seconds.
# 'Continue': docker writes progress to stderr, which Windows PowerShell 5.1 would otherwise turn into errors.
# Every native command is checked through $LASTEXITCODE instead.
$ErrorActionPreference = 'Continue'
$Root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
Set-Location $Root
$EnvFile = Join-Path $Root '.env.local-app'
$Accounts = Join-Path $Root 'EduLab-accounts.txt'
$Url = 'http://localhost:3000'

function Say($t)  { Write-Host ''; Write-Host "==> $t" -ForegroundColor Cyan }
function Fail($t) { Write-Host ''; Write-Host "XX $t" -ForegroundColor Red; Read-Host 'Press Enter to close'; exit 1 }
function Dc { & docker compose -f docker-compose.local.yml --env-file .env.local-app @args }
function NewSecret([int]$bytes = 18) {
  $b = New-Object byte[] $bytes
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  return (($b | ForEach-Object { $_.ToString('x2') }) -join '')
}

Write-Host 'EduLab Campus' -ForegroundColor Green

# 1. Docker Desktop
Say 'Checking Docker Desktop'
& docker version *> $null
if ($LASTEXITCODE -ne 0) { Fail 'Docker Desktop is not installed or not in PATH. Install it from https://www.docker.com/products/docker-desktop/ and run this again.' }
$ok = $false
for ($i = 0; $i -lt 60; $i++) {
  & docker info *> $null
  if ($LASTEXITCODE -eq 0) { $ok = $true; break }
  if ($i -eq 0) {
    Write-Host 'Docker Desktop is not running yet. Starting it and waiting (up to 3 minutes)...'
    if ($env:ProgramFiles) { $dd = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'; if (Test-Path $dd) { Start-Process $dd } }
  }
  Start-Sleep -Seconds 3
}
if (-not $ok) { Fail 'Docker Desktop did not start. Open Docker Desktop, wait until it says "Engine running", then run this again.' }

# 2. Settings with generated passwords (created once, kept afterwards)
$firstRun = -not (Test-Path $EnvFile)
if ($firstRun) {
  Say 'Creating settings (.env.local-app) with new random passwords'
  $demoPass = 'Demo-' + (NewSecret 6)
  $pg = NewSecret; $rd = NewSecret
  $lines = @(
    '# EduLab Campus on this computer. Contains passwords: do not share or commit this file.',
    'NODE_ENV=production',
    "POSTGRES_PASSWORD=$pg",
    "REDIS_PASSWORD=$rd",
    "DATABASE_URL=postgres://edulab:$pg@postgres:5432/edulab",
    "REDIS_URL=redis://:$rd@redis:6379",
    "BETTER_AUTH_SECRET=$(NewSecret 32)",
    "BETTER_AUTH_URL=$Url",
    'AUTH_SECURE_COOKIES=false',
    'AUTH_IP_HEADER=x-real-ip',
    '# Huawei Cloud ModelArts Studio (MaaS). Fill in to turn on the AI tutor and AI quiz, then run EduLab-Start.bat again.',
    'MAAS_BASE_URL=',
    'MAAS_API_KEY=',
    'MAAS_MODEL=',
    'AI_RATE_LIMIT_PER_HOUR=40',
    'SEED_DEMO_ACCOUNTS=false',
    'PUBLIC_DEMO_ACCOUNTS=true',
    "SEED_DEMO_PASSWORD=$demoPass"
  )
  [System.IO.File]::WriteAllLines($EnvFile, $lines)   # UTF-8 without BOM
}

# 3. Build (first time) and database
& docker image inspect edulab-app:latest edulab-tools:latest *> $null
$haveImages = ($LASTEXITCODE -eq 0)
# Rebuild automatically when the code changed (for example after copying a newer version over this folder).
$stampFile = Join-Path $Root '.edulab-build-stamp'
$files = @(Get-ChildItem -Recurse -File -Path (Join-Path $Root 'src'), (Join-Path $Root 'public'), (Join-Path $Root 'scripts'), (Join-Path $Root 'drizzle') -ErrorAction SilentlyContinue) +
         @(Get-Item (Join-Path $Root 'package-lock.json'), (Join-Path $Root 'Dockerfile') -ErrorAction SilentlyContinue)
$sig = ($files | Sort-Object FullName | ForEach-Object { $_.FullName.Substring($Root.Length) + ':' + $_.Length + ':' + $_.LastWriteTimeUtc.Ticks }) -join "`n"
$sha = [System.Security.Cryptography.SHA256]::Create()
$stamp = [System.BitConverter]::ToString($sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($sig))) -replace '-', ''
$oldStamp = if (Test-Path $stampFile) { (Get-Content $stampFile -Raw).Trim() } else { '' }
if (-not $haveImages -or $stamp -ne $oldStamp -or $args -contains '--rebuild') {
  Say 'Building EduLab Campus (first time: 5-15 minutes, needs internet)'
  Dc --profile setup build app migrate
  if ($LASTEXITCODE -ne 0) { Fail 'Build failed. Check the internet connection and that Docker Desktop has at least 4 GB of memory (Settings > Resources), then run again.' }
  [System.IO.File]::WriteAllText($stampFile, $stamp)
}

Say 'Starting the database'
Dc up -d postgres redis
if ($LASTEXITCODE -ne 0) { Fail 'Could not start the database containers.' }
$ready = $false
for ($i = 0; $i -lt 60; $i++) {
  Dc exec -T postgres pg_isready -U edulab -d edulab *> $null
  if ($LASTEXITCODE -eq 0) { $ready = $true; break }
  Start-Sleep -Seconds 2
}
if (-not $ready) { Fail 'PostgreSQL did not start. Try EduLab-Reset.bat, then EduLab-Start.bat.' }
Start-Sleep -Seconds 3

Say 'Preparing the database (migrations and courses)'
Dc --profile setup run --rm migrate
if ($LASTEXITCODE -ne 0) { Fail 'Database migration failed. If you deleted .env.local-app, run EduLab-Reset.bat first.' }
$seedOut = (Dc --profile setup run --rm seed 2>&1 | Out-String)
if ($LASTEXITCODE -ne 0) { Write-Host $seedOut; Fail 'Loading the courses failed.' }

# Remember the demo accounts (the admin password is shown only when it is first created).
$demoPass = ((Get-Content $EnvFile | Where-Object { $_ -like 'SEED_DEMO_PASSWORD=*' }) -replace '^SEED_DEMO_PASSWORD=', '')
$adminLine = ($seedOut -split "`n" | Where-Object { $_ -match 'admin@demo\.edulab\.local / \S+\s+\(shown once\)' } | Select-Object -First 1)
if (-not (Test-Path $Accounts) -or $adminLine) {
  $txt = @(
    'EduLab Campus - demo accounts on this computer (fictional data)',
    "Open: $Url",
    '',
    "Learner:  learner@demo.edulab.local   password: $demoPass",
    "Learner:  learner2@demo.edulab.local  password: $demoPass",
    "Teacher:  teacher@demo.edulab.local   password: $demoPass",
    'Group join code: DEMO-7A'
  )
  if ($adminLine) { $txt += ('Admin:    ' + ($adminLine.Trim() -replace '\s+\(shown once\)', '')) }
  [System.IO.File]::WriteAllLines($Accounts, $txt)
}

Say 'Starting the app'
Dc up -d app
if ($LASTEXITCODE -ne 0) { Fail 'Could not start the app.' }
$up = $false
for ($i = 0; $i -lt 60; $i++) {
  try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 "$Url/api/health"; if ($r.StatusCode -eq 200) { $up = $true; break } } catch { }
  Start-Sleep -Seconds 2
}
if (-not $up) { Fail 'The app did not answer. See: docker compose -f docker-compose.local.yml logs app' }

Write-Host ''
Write-Host '============================================' -ForegroundColor Green
Write-Host " EduLab Campus is running:  $Url" -ForegroundColor Green
Write-Host '============================================' -ForegroundColor Green
Get-Content $Accounts | Select-Object -Skip 2 | ForEach-Object { Write-Host "  $_" }
Write-Host ''
Write-Host '  These accounts are also saved in EduLab-accounts.txt'
$maas = (Get-Content $EnvFile | Where-Object { $_ -like 'MAAS_API_KEY=*' }) -replace '^MAAS_API_KEY=', ''
if (-not $maas) { Write-Host '  AI tutor / AI quiz: off until MAAS_* is filled in .env.local-app (Huawei Cloud MaaS).' -ForegroundColor Yellow }
Write-Host '  To stop: EduLab-Stop.bat'
Start-Process $Url
Read-Host 'Press Enter to close this window (EduLab keeps running)'
