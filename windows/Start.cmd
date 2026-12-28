@echo off
title Content Factory
cd /d "%~dp0.."
if not exist "node_modules" (
  echo Open Setup.cmd first.
  pause
  exit /b 1
)
echo Keep this window open while you make videos. Close it to stop.
echo.
start "" /b cmd /c "ping -n 4 127.0.0.1 >nul & start "" http://localhost:4173"
node src\cli.js dashboard
echo.
echo Content Factory has stopped.
pause
