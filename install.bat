@echo off
REM ============================================================
REM  Easy-Flow - first-time installation for Windows
REM  Double-click this file once on a new PC.
REM ============================================================
setlocal
cd /d "%~dp0"

echo === Easy-Flow installation ===
echo.

REM 1) Check that Node.js is installed
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not installed.
  echo Download the LTS version from https://nodejs.org , install it,
  echo then run install.bat again.
  pause
  exit /b 1
)

REM 2) Check the Node.js version (22.5 or newer is required for node:sqlite)
node -e "const v=process.versions.node.split('.').map(Number);process.exit((v[0]>22||(v[0]===22&&v[1]>=5))?0:1)"
if errorlevel 1 (
  echo [ERROR] Node.js version is too old. Found:
  node -v
  echo Install Node.js 22.5 or newer from https://nodejs.org and run install.bat again.
  pause
  exit /b 1
)
echo [OK] Node.js found:
node -v

REM 3) Install the project packages
echo.
echo Installing packages (this can take a few minutes)...
call npm install
if errorlevel 1 (
  echo [ERROR] npm install failed. Check the messages above and your internet connection.
  pause
  exit /b 1
)

REM 4) Create the data folders (the database file is created on first start)
if not exist "data" mkdir "data"
if not exist "data\documents" mkdir "data\documents"

echo.
echo === Installation complete ===
echo To start the app, double-click run.bat.
echo To use existing data, copy easyflow.db into the data folder first.
echo.
pause
endlocal
