@echo off
REM EduLab Campus - Stop (double-click). Needs Docker Desktop.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\windows\stop.ps1" %*
