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
            echo JWT_SECRET=sopt_8f3k2m9x7v4b1n6p0w5q3r8e2y7u4i1o6a9s2d5f8g3h7j0k4l
            echo PYTHON_API_URL=http://127.0.0.1:8000
            echo CLIENT_URL=https://soptrace.ragetech.dev
            echo APP_DOMAIN=ragetech.dev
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

:: 4. Free application server ports (5000, 8000, 5173) - ONLY target LISTENING servers
echo Freeing application ports (5000, 8000, 5173)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /i "LISTENING" ^| findstr ":5000 " 2^>nul') do (
    if not "%%a"=="0" taskkill /f /pid %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /i "LISTENING" ^| findstr ":8000 " 2^>nul') do (
    if not "%%a"=="0" taskkill /f /pid %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /i "LISTENING" ^| findstr ":5173 " 2^>nul') do (
    if not "%%a"=="0" taskkill /f /pid %%a >nul 2>&1
)

:: 5. Check and Start MongoDB service if stopped
echo Checking MongoDB database service...
sc.exe query MongoDB | findstr /i "RUNNING" >nul 2>&1
if errorlevel 1 (
    echo Attempting to start MongoDB service...
    net start MongoDB >nul 2>&1
    sc.exe query MongoDB | findstr /i "RUNNING" >nul 2>&1
    if errorlevel 1 (
        powershell -Command "Start-Process cmd -ArgumentList '/c net start MongoDB' -Verb RunAs -Wait" >nul 2>&1
        sc.exe query MongoDB | findstr /i "RUNNING" >nul 2>&1
        if errorlevel 1 (
            echo [WARNING] MongoDB service could not be started automatically.
            echo If backend throws a connection error, right-click start.bat and select "Run as Administrator",
            echo or execute in an elevated terminal: net start MongoDB
        ) else (
            echo [OK] MongoDB service started successfully!
        )
    ) else (
        echo [OK] MongoDB service started successfully!
    )
) else (
    echo [OK] MongoDB service is active.
)

:: Wait for MongoDB port 27017 to be open so Node connects reliably
echo Verifying MongoDB port 27017 is listening...
set /a mongo_wait=0
:check_mongo
netstat -ano | findstr /i "LISTENING" | findstr ":27017" >nul 2>&1
if errorlevel 1 (
    set /a mongo_wait+=1
    if !mongo_wait! leq 10 (
        ping 127.0.0.1 -n 2 >nul
        goto check_mongo
    ) else (
        echo [WARNING] Port 27017 not detected yet. Starting services anyway...
    )
) else (
    echo [OK] MongoDB is accepting connections.
)

:: 6. Check and Start Cloudflare Tunnel (cloudflared)
echo Checking Cloudflare Tunnel...
sc.exe query Cloudflared | findstr /i "RUNNING" >nul 2>&1
if errorlevel 1 (
    echo Attempting to start Cloudflared service...
    net start Cloudflared >nul 2>&1
    if errorlevel 1 (
        powershell -Command "Start-Process cmd -ArgumentList '/c net start Cloudflared' -Verb RunAs -Wait" >nul 2>&1
    )
)
sc.exe query Cloudflared | findstr /i "RUNNING" >nul 2>&1
if errorlevel 1 (
    tasklist /fi "imagename eq cloudflared.exe" | findstr /i "cloudflared.exe" >nul 2>&1
    if errorlevel 1 (
        if exist "C:\Program Files (x86)\cloudflared\cloudflared.exe" (
            echo [TUNNEL] Launching Cloudflare Tunnel agent in background...
            start "SOPTracer - Cloudflare Tunnel" /min "C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel run
        )
    ) else (
        echo [OK] Cloudflare Tunnel process is active.
    )
) else (
    echo [OK] Cloudflare Tunnel service is active.
)
echo.

:: 7. Launch Services in Staggered Sequence
echo [1/3] Starting Python Analytics Engine (Port 8000)...
if exist "%~dp0analytics\venv\Scripts\python.exe" (
    start "SOPTracer - Analytics Engine [8000]" cmd /k "cd /d "%~dp0analytics" && ".\venv\Scripts\python.exe" -m uvicorn main:app --reload --port 8000 --host 127.0.0.1"
) else (
    start "SOPTracer - Analytics Engine [8000]" cmd /k "cd /d "%~dp0analytics" && python -m uvicorn main:app --reload --port 8000 --host 127.0.0.1"
)

:: Brief pause to let Python bind port 8000
ping 127.0.0.1 -n 3 >nul

echo [2/3] Starting Node.js Backend API (Port 5000)...
start "SOPTracer - Backend API [5000]" cmd /k "cd /d "%~dp0backend" && node server.js"

:: Brief pause to let Node connect to MongoDB
ping 127.0.0.1 -n 3 >nul

echo [3/3] Starting React Vite Frontend (Port 5173)...
start "SOPTracer - React Frontend [5173]" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo ===================================================
echo     All SOPTracer Services Started Successfully!
echo ===================================================
echo   - Local Web UI:    http://localhost:5173
echo   - Public Tunnel:   https://soptrace.ragetech.dev
echo   - Backend API:     http://localhost:5000
echo   - Analytics Docs:  http://127.0.0.1:8000/docs
echo ===================================================
echo.
echo Opening browser to http://localhost:5173...
ping 127.0.0.1 -n 4 >nul
start http://localhost:5173

echo.
echo Startup complete. Services are running in background windows.
pause
