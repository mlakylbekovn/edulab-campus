# EduLab Campus - delete ALL local data (accounts, progress, courses created here) and settings.
$Root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
Set-Location $Root
Write-Host 'This deletes all EduLab data on this computer (accounts, progress, teacher courses) and the generated passwords.' -ForegroundColor Yellow
$a = Read-Host 'Type YES to continue'
if ($a -ne 'YES') { Write-Host 'Nothing was deleted.'; Read-Host 'Press Enter to close'; exit 0 }
if (Test-Path '.env.local-app') { & docker compose -f docker-compose.local.yml --env-file .env.local-app down -v }
Remove-Item -Force -ErrorAction SilentlyContinue '.env.local-app', 'EduLab-accounts.txt'
Write-Host 'Done. Run EduLab-Start.bat to start from scratch.' -ForegroundColor Green
Read-Host 'Press Enter to close'
