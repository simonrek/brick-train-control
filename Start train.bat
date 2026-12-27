@echo off
rem Double-click to connect the train and open its page. Keep this window open; closing it brakes the trains and quits.
title Brick train control
cd /d "%~dp0"
if not exist controller.py (
  echo This file is still inside the ZIP. Close this window, right-click the ZIP file and choose Extract All.
  echo Then open "Start train.bat" in the new folder.
  pause
  exit /b 1
)
set "PATH=%USERPROFILE%\.local\bin;%PATH%"
set PYTHONUTF8=1
set PYTHONUNBUFFERED=1
rem uv gets Python and the Bluetooth library; it is missing only the first time
where uv >nul 2>nul && goto run
echo This app needs one free helper program, uv, which gets the Bluetooth parts. It comes from https://astral.sh/uv
choice /c yn /m "Download and install it now"
if errorlevel 2 goto missing
set UV_NO_MODIFY_PATH=1
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://astral.sh/uv/install.ps1 | iex"
where uv >nul 2>nul && goto run
:missing
echo uv is not installed, so the app cannot start. Open this file again to try once more.
pause
exit /b 1
:run
uv run controller.py
pause
