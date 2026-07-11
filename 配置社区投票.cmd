@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\configure-community.ps1"
if errorlevel 1 (
  echo.
  echo 配置没有完成，请查看上方错误信息。
)
echo.
pause
