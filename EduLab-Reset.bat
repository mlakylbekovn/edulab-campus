@echo off
REM EduLab Campus - Reset (double-click). Needs Docker Desktop.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\windows\reset.ps1" %*
