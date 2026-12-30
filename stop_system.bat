@echo off
title Stop Smart Attendance System
color 0c

echo ==============================================================================
echo                 STOPPING SMART ATTENDANCE BACKGROUND SERVICES
echo ==============================================================================
echo.

echo [*] Terminating Python Face Recognition background processes...
taskkill /fi "WINDOWTITLE eq SmartAttendance-FaceEngine*" /f /t >nul 2>&1

:: Also kill any remaining process listening on port 5000
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5000') do (
    taskkill /f /pid %%a >nul 2>&1
)

echo [OK] Background AI services stopped cleanly.
echo.
timeout /t 3
