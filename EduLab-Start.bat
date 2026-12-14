@echo off
REM EduLab Campus - Start (double-click). Needs Docker Desktop.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\windows\start.ps1" %*
