@echo off
REM ============================================================
REM  Easy-Flow - start the app
REM  Starts the API server and the web app, then opens the browser.
REM  Close the two "Easy-Flow" console windows to stop the app.
REM ============================================================
setlocal
cd /d "%~dp0"

if not exist "node_modules" (
  echo [ERROR] Packages are not installed. Run install.bat first.
  pause
  exit /b 1
)

echo Starting Easy-Flow API server (port 3003)...
start "Easy-Flow API" cmd /k npm run server

echo Starting Easy-Flow web app (port 5173)...
start "Easy-Flow Web" cmd /k npm run dev

REM Give the servers a few seconds to start, then open the browser.
timeout /t 5 /nobreak >nul
start "" http://localhost:5173

echo.
echo Easy-Flow is running at http://localhost:5173
echo Other devices on the same Wi-Fi can use http://^<this-PC-IP^>:5173
endlocal
