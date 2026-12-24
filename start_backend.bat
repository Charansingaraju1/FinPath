@echo off
title FinPath Backend (:8080)
cd /d "%~dp0backend"
echo ===================================================
echo     Starting FinPath Backend on port 8080...
echo ===================================================
mvn spring-boot:run
pause
