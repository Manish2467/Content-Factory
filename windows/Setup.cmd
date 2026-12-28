@echo off
setlocal
title Content Factory setup
cd /d "%~dp0.."
echo.
echo  Content Factory setup for Windows
echo  ---------------------------------
echo.
set NEED=
where node >nul 2>&1
if errorlevel 1 set NEED=%NEED% node
if exist "tools\bin\ffmpeg.exe" goto have_ffmpeg
where ffmpeg >nul 2>&1
if errorlevel 1 set NEED=%NEED% ffmpeg
:have_ffmpeg
if "%NEED%"=="" goto packages

echo  Missing:%NEED%
where winget >nul 2>&1
if errorlevel 1 goto by_hand
echo  Windows can download and install them for you. Both are free.
choice /C YN /M " Install now"
if errorlevel 2 goto by_hand
echo %NEED% | find "node" >nul && winget install --id OpenJS.NodeJS.LTS -e
echo %NEED% | find "ffmpeg" >nul && winget install --id Gyan.FFmpeg -e
echo.
echo  Now close this window and open Setup.cmd again, so Windows can find them.
goto end

:by_hand
echo.
echo  Install these yourself, then open Setup.cmd again:
echo    Node.js LTS   https://nodejs.org
echo    ffmpeg        https://ffmpeg.org/download.html  (put ffmpeg.exe and ffprobe.exe in tools\bin)
goto end

:packages
node -e "process.exit(parseInt(process.versions.node)>=22?0:1)"
if errorlevel 1 (
  echo  Your Node.js is too old. Install the LTS version from https://nodejs.org, then open Setup.cmd again.
  goto end
)
echo  Next: the parts this project uses, and the browser that draws the video. This needs internet once.
choice /C YN /M " Download them now"
if errorlevel 2 goto end
call npm ci --no-audit --no-fund
if errorlevel 1 goto failed
call npx --no-install remotion browser ensure
if errorlevel 1 goto failed
echo.
echo  What this computer can do:
echo.
node src\cli.js doctor
echo.
echo  Done. Open Start.cmd to begin.
goto end

:failed
echo.
echo  That did not finish. Check the internet, then open Setup.cmd again.
echo  If it fails again, send a photo of this window.
:end
echo.
pause
