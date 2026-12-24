@echo off
title Stop FinPath Servers
echo ===================================================
echo          Stopping FinPath Local Servers
echo ===================================================

echo Stopping backend processes on port 8080...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8080 ^| findstr LISTENING') do (
    taskkill /F /PID %%a 2>nul
)

echo Stopping frontend processes on port 5173...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5173 ^| findstr LISTENING') do (
    taskkill /F /PID %%a 2>nul
)

echo.
echo All FinPath local servers stopped.
pause
