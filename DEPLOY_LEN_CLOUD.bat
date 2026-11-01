@echo off
chcp 65001 >nul
cd /d "%~dp0"

if /I "%~1"=="--music" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy\deploy-gcp.ps1" -IncludeMusic
) else if not "%~1"=="" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy\deploy-gcp.ps1" -Domain "%~1"
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy\deploy-gcp.ps1"
)

echo.
pause
