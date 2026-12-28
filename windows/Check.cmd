@echo off
title Content Factory check
cd /d "%~dp0.."
echo Checking the programs...
echo.
node src\cli.js doctor
echo.
echo Making a short silent test video with no internet needed. This can take a few minutes.
echo.
node src\cli.js check > windows-check.txt 2>&1
type windows-check.txt
echo.
echo If something failed, send the file windows-check.txt from this folder.
pause
