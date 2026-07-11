@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo 请先在 Supabase 的 .env.local 黑色代码框中按 Ctrl+A、Ctrl+C。
echo 脚本会自动从剪贴板识别 Project URL 和 Publishable Key。
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\configure-community.ps1"
if errorlevel 1 (
  echo.
  echo 配置没有完成，请查看上方错误信息。
)
echo.
pause
