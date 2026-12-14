# EduLab Campus - stop (data is kept). Run through EduLab-Stop.bat.
$Root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
Set-Location $Root
& docker compose -f docker-compose.local.yml --env-file .env.local-app stop
Write-Host ''
Write-Host 'EduLab Campus stopped. Your data is kept. Start again with EduLab-Start.bat.' -ForegroundColor Green
Read-Host 'Press Enter to close'
