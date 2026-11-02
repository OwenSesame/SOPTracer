@echo off
setlocal enabledelayedexpansion
title SOPTracer - Dependencies Setup
cd /d "%~dp0"

echo ===================================================
echo     SOPTracer - Environment ^& Dependencies Setup
echo ===================================================
echo This script will verify system requirements and install
echo all required packages for Backend, Frontend, and Analytics.
echo ===================================================
echo.

:: 1. Verify Node.js
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not found in PATH!
    echo Please install Node.js v24.22.1 LTS from:
    echo https://nodejs.org/dist/v24.22.1/node-v24.22.1-x64.msi
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('node -v 2^>nul') do set NODE_VERSION=%%v
echo [OK] Node.js detected: !NODE_VERSION! (Target: v24.22.1 LTS)
echo.

:: 2. Verify Python
where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not found in PATH!
    echo Please install Python 3.10+ from https://www.python.org/
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('python --version 2^>nul') do set PY_VERSION=%%v
echo [OK] Python detected: !PY_VERSION!
echo.

:: 3. Setup Backend
echo [1/3] Installing Backend Dependencies (Node.js)...
cd /d "%~dp0backend"
call npm install
if not exist uploads (
    echo Creating uploads directory for announcements and proof documents...
    mkdir uploads
)
if not exist uploads\proofs (
    mkdir uploads\proofs
)
if not exist .env (
    if exist .env.example (
        echo Creating .env file from .env.example...
        copy .env.example .env >nul
    ) else (
        echo Creating default .env file...
        (
            echo PORT=5000
            echo MONGO_URI=mongodb://127.0.0.1:27017/soptracer
            echo JWT_SECRET=soptracer_secret_key
            echo PYTHON_API_URL=http://127.0.0.1:8000
        ) > .env
    )
)
echo Backend dependencies installed successfully!
echo.

:: 4. Setup Frontend
echo [2/3] Installing Frontend Dependencies (React + Vite)...
cd /d "%~dp0frontend"
call npm install
echo Frontend dependencies installed successfully!
echo.

:: 5. Setup Python Analytics Microservice
echo [3/3] Setting up Python Analytics Environment...
cd /d "%~dp0analytics"
if not exist venv (
    echo Creating Python Virtual Environment...
    python -m venv venv
)
echo Installing/Updating Python dependencies into virtual environment...
call .\venv\Scripts\python.exe -m pip install --upgrade pip
call .\venv\Scripts\python.exe -m pip install -r requirements.txt
echo Python dependencies installed successfully!
echo.

:: 6. Check Database Service
cd /d "%~dp0"
echo ===================================================
echo Checking MongoDB Database Status...
sc query MongoDB | findstr /i "RUNNING" >nul 2>&1
if errorlevel 1 (
    echo [NOTICE] MongoDB service is currently stopped.
    echo To start it now or automatically, run start.bat or execute: net start MongoDB
) else (
    echo [OK] MongoDB service is active.
)

echo ===================================================
echo SETUP COMPLETE!
echo All dependencies have been verified and installed.
echo You can now run start.bat to launch all SOPTracer services.
echo ===================================================
pause
