@echo off
setlocal
title Content Factory voices
cd /d "%~dp0.."
echo.
echo  Make a voice on Windows
echo  -----------------------
echo.
if exist "node_modules" goto ask
echo  Open Setup.cmd first.
goto end
:ask
echo  This downloads Python and the parts that speak, about 0.5 GB.
echo  With an NVIDIA graphics card it is about 3 GB, and voices are then made much faster.
echo  It is free, and after this it works without internet.
choice /C YN /M " Download them now"
if errorlevel 2 goto end
node src\cli.js setup-voice
if errorlevel 1 goto failed
echo.
echo  Done. Open Start.cmd, choose Make a video, then Make a voice.
goto end
:failed
echo.
echo  That did not finish. Read the line above, then open Voice.cmd again.
:end
echo.
pause
