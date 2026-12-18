@echo off
cd /d "%~dp0"
if "%PORT%"=="" set PORT=4173
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 20 or newer first.
  pause
  exit /b 1
)
echo Open http://localhost:%PORT% in your browser.
node scripts\serve.mjs
