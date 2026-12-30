@echo off
title Stop RollLens Services
color 0c

echo ==============================================================================
echo                       STOPPING ROLLLENS SERVICES
echo ==============================================================================
echo.

echo [*] Stopping FastAPI AI Service (port 8000)...
taskkill /fi "WINDOWTITLE eq FastAPI AI Service*" /f /t >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr "LISTENING" ^| findstr ":8000 "') do (
    taskkill /f /pid %%a >nul 2>&1
)

echo [*] Stopping Rust Axum Gateway (port 8080)...
taskkill /fi "WINDOWTITLE eq Rust Gateway*" /f /t >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr "LISTENING" ^| findstr ":8080 "') do (
    taskkill /f /pid %%a >nul 2>&1
)

echo.
echo [OK] RollLens services stopped cleanly.
echo.
timeout /t 3
