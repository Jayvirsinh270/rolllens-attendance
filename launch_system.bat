@echo off
title RollLens AI Attendance System
color 0A

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

set "PYTHON_EXE=python"
where python >nul 2>&1
if errorlevel 1 (
    if exist "D:\python\python.exe" (
        set "PYTHON_EXE=D:\python\python.exe"
    ) else (
        echo  [ERROR] Python not found on PATH. Install Python 3.10+ and retry.
        pause
        exit /b 1
    )
)

echo.
echo  =========================================================
echo    RollLens Smart Attendance System (Pure Rust + Python + PostgreSQL)
echo    No PHP / No MySQL required!
echo  =========================================================
echo.

:: ── 1. Start Python FastAPI AI Service (port 8000) ───────────
echo  [1/2] Starting Python FastAPI AI Service (port 8000)...
start "FastAPI AI Service" /D "%ROOT_DIR%\python_ai_service" cmd /k ""%PYTHON_EXE%" -m uvicorn main:app --host 0.0.0.0 --port 8000"
timeout /t 4 /nobreak >nul
echo        OK - FastAPI at http://localhost:8000/docs

:: ── 2. Start Rust Gateway + Frontend (port 8080) ─────────────
echo.
echo  [2/2] Starting Rust Axum Gateway + Web Portal (port 8080)...
start "Rust Gateway" /D "%ROOT_DIR%\rust_gateway" cmd /k "cargo run --release"
timeout /t 4 /nobreak >nul
echo        OK - Portal at http://localhost:8080

:: ── 3. Open Website in Default Browser ───────────────────────
echo.
echo  Opening http://localhost:8080 in your browser...
start "" "http://localhost:8080"

echo.
echo  =========================================================
echo    ALL SERVICES STARTED
echo  =========================================================
echo.
echo    Web Portal (Open this!) :  http://localhost:8080
echo    FastAPI AI Docs         :  http://localhost:8000/docs
echo    Gateway Health          :  http://localhost:8080/health
echo.
echo    Seed test data (first time only):
echo    "%PYTHON_EXE%" "%ROOT_DIR%\student_face_system\database\seed_test_data.py"
echo.
echo    Demo Login (local development defaults):
echo      Teacher : rajesh.sharma@techmanjari.edu / teacher123
echo      Admin   : admin@techmanjari.edu / admin123
echo.
pause
