@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist node_modules call npm install
node runner\generate-visual-novel.mjs
node scripts\build-offline-report.mjs
echo.
echo Done. Open docs\index.html
pause
