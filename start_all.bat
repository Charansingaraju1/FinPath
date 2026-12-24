@echo off
title FinPath Full-Stack Launcher
echo ===================================================
echo           Starting FinPath Local Servers
echo ===================================================
echo.

cd /d "%~dp0backend"
echo [1/2] Starting Spring Boot Backend (Port 8080)...
start "FinPath Backend (:8080)" cmd /k "mvn spring-boot:run"

cd /d "%~dp0frontend"
echo [2/2] Starting Vite React Frontend (Port 5173)...
start "FinPath Frontend (:5173)" cmd /k "npm run dev"

echo.
echo Waiting for servers to initialize...
timeout /t 5 /nobreak >nul

echo Opening FinPath in browser: http://localhost:5173
start http://localhost:5173

echo.
echo ===================================================
echo FinPath is now launching!
echo Frontend URL: http://localhost:5173
echo Backend API:  http://localhost:8080
echo.
echo Demo User:    alex.chen@finpath.demo
echo Demo Pass:    password123
echo (Or click "Explore Demo Account" on the login page)
echo ===================================================
pause
