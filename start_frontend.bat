@echo off
title FinPath Frontend (:5173)
cd /d "%~dp0frontend"
echo ===================================================
echo     Starting FinPath Frontend on port 5173...
echo ===================================================
npm run dev
pause
