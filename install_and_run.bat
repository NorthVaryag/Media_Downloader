@echo off
setlocal
cd /d "%~dp0"
title NorrKald Media Downloader

echo ============================================
echo NorrKald Media Downloader
echo ============================================

if exist ".venv\Scripts\python.exe" goto install_deps

where py >nul 2>nul
if not errorlevel 1 (
    py -3 -m venv .venv
    if errorlevel 1 goto failed
    goto install_deps
)

where python >nul 2>nul
if errorlevel 1 goto no_python
python -m venv .venv
if errorlevel 1 goto failed

:install_deps
echo Installing Python dependencies...
".venv\Scripts\python.exe" -m pip install --upgrade pip
if errorlevel 1 goto failed
".venv\Scripts\python.exe" -m pip install -r "server\requirements.txt"
if errorlevel 1 goto failed

echo.
echo Starting NorrKald server...
echo Keep this window open while using the extension.
echo.
".venv\Scripts\python.exe" "server\server.py"
echo.
echo NorrKald server has stopped.
pause
exit /b 0

:no_python
echo ERROR: Python 3.11 or newer was not found.
echo Install Python from https://www.python.org/downloads/windows/
echo During setup, enable the option to add Python to PATH.
pause
exit /b 1

:failed
echo.
echo ERROR: Setup failed. Check the messages above.
echo Make sure you have an internet connection and Python 3.11 or newer.
pause
exit /b 1
