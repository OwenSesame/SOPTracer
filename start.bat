@echo off
setlocal enabledelayedexpansion
title SOPTracer Launcher
cd /d "%~dp0"

echo ===================================================
echo       SOPTracer - Application Startup Script
echo ===================================================
echo.

:: 1. Verify Prerequisites
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not found in PATH!
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

:: 2. Auto-repair missing backend .env or uploads folder
if not exist "backend\uploads\" (
    mkdir "backend\uploads" >nul 2>&1
)
if not exist "backend\uploads\proofs\" (
    mkdir "backend\uploads\proofs" >nul 2>&1
)
if not exist "backend\.env" (
    if exist "backend\.env.example" (
        echo [INFO] Creating backend\.env from .env.example...
        copy "backend\.env.example" "backend\.env" >nul
    ) else (
        echo [INFO] Generating default backend\.env...
        (
            echo PORT=5000
            echo MONGO_URI=mongodb://127.0.0.1:27017/soptracer
            echo JWT_SECRET=soptracer_secret_key
            echo PYTHON_API_URL=http://127.0.0.1:8000
        ) > "backend\.env"
    )
)

:: 3. Check for dependencies
if not exist "backend\node_modules\" (
    echo [SETUP] Installing backend dependencies...
    cd /d "%~dp0backend" && call npm install && cd /d "%~dp0"
)
if not exist "frontend\node_modules\" (
    echo [SETUP] Installing frontend dependencies...
    cd /d "%~dp0frontend" && call npm install && cd /d "%~dp0"
)

:: 4. Free ports if previous instances are still bound (5000, 8000, 5173)
echo Freeing application ports (5000, 8000, 5173)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r ":5000\>" 2^>nul') do (
    if not "%%a"=="0" taskkill /f /pid %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r ":8000\>" 2^>nul') do (
    if not "%%a"=="0" taskkill /f /pid %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /r ":5173\>" 2^>nul') do (
    if not "%%a"=="0" taskkill /f /pid %%a >nul 2>&1
)

:: 5. Check and Start MongoDB service if stopped
echo Checking MongoDB database service...
sc query MongoDB | findstr /i "RUNNING" >nul 2>&1
if errorlevel 1 (
    echo Attempting to start MongoDB service...
    net start MongoDB >nul 2>&1
    sc query MongoDB | findstr /i "RUNNING" >nul 2>&1
    if errorlevel 1 (
        powershell -Command "Start-Process cmd -ArgumentList '/c net start MongoDB' -Verb RunAs -Wait" >nul 2>&1
        sc query MongoDB | findstr /i "RUNNING" >nul 2>&1
        if errorlevel 1 (
            echo [WARNING] MongoDB service is not currently running.
            echo If backend throws a connection error, right-click start.bat and select "Run as Administrator",
            echo or execute: net start MongoDB
        ) else (
            echo [OK] MongoDB service started successfully!
        )
    ) else (
        echo [OK] MongoDB service started successfully!
    )
) else (
    echo [OK] MongoDB service is active.
)
echo.

:: 6. Launch Services
echo [1/3] Starting Python Analytics Engine (Port 8000)...
if exist "%~dp0analytics\venv\Scripts\python.exe" (
    start "SOPTracer - Analytics Engine [8000]" cmd /k "cd /d "%~dp0analytics" && ".\venv\Scripts\python.exe" -m uvicorn main:app --reload --port 8000 --host 127.0.0.1"
) else (
    start "SOPTracer - Analytics Engine [8000]" cmd /k "cd /d "%~dp0analytics" && python -m uvicorn main:app --reload --port 8000 --host 127.0.0.1"
)

echo [2/3] Starting Node.js Backend API (Port 5000)...
start "SOPTracer - Backend API [5000]" cmd /k "cd /d "%~dp0backend" && node server.js"

echo [3/3] Starting React Vite Frontend (Port 5173)...
start "SOPTracer - React Frontend [5173]" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo ===================================================
echo     All SOPTracer Services Started Successfully!
echo ===================================================
echo   - Frontend:       http://localhost:5173
echo   - Backend API:    http://localhost:5000
echo   - Analytics Docs: http://127.0.0.1:8000/docs
echo ===================================================
echo.
echo Opening browser to http://localhost:5173...
ping 127.0.0.1 -n 4 >nul
start http://localhost:5173

echo.
echo Startup complete. Services are running in background windows.
pause
