@echo off
setlocal
title SOPTracer Launcher
cd /d "%~dp0"

set "SERVE_FRONTEND=false"
if /i "%~1"=="--public" set "SERVE_FRONTEND=true"
if not "%~1"=="" if /i not "%~1"=="--public" (
    echo Usage: start.bat [--public]
    exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Install Node.js before starting SOPTracer.
    exit /b 1
)

if not exist "backend\.env" (
    if exist "backend\.env.example" copy "backend\.env.example" "backend\.env" >nul
    echo [SETUP] Configure backend\.env before starting SOPTracer.
    exit /b 1
)

set "PORT=5000"
set "PORTS=5000 8000 5173"
if "%SERVE_FRONTEND%"=="true" (
    set "PORT=5173"
    set "PORTS=5173 8000"
)
for %%p in (%PORTS%) do (
    for /f "tokens=5" %%a in ('netstat -ano -p tcp ^| findstr /i "LISTENING" ^| findstr ":%%p " 2^>nul') do (
        echo [ERROR] Port %%p is already in use. Stop the existing service or keep using the running instance.
        exit /b 1
    )
)

if not exist "backend\node_modules\" (
    call npm --prefix backend ci
    if errorlevel 1 exit /b 1
)
if not exist "frontend\node_modules\" (
    call npm --prefix frontend ci
    if errorlevel 1 exit /b 1
)
if "%SERVE_FRONTEND%"=="true" (
    call npm --prefix frontend run build
    if errorlevel 1 exit /b 1
    set "BIND_HOST=127.0.0.1"
)

if not exist "backend\uploads\proofs\" mkdir "backend\uploads\proofs"
sc.exe query MongoDB | findstr /i "STOPPED" >nul 2>&1
if not errorlevel 1 (
    net start MongoDB >nul 2>&1
    if errorlevel 1 echo [WARNING] Local MongoDB could not be started. Check your configured database.
)

set "PYTHON=python"
if exist "analytics\venv\Scripts\python.exe" set "PYTHON=.\venv\Scripts\python.exe"
set "ANALYTICS_OPTIONS=--port 8000 --host 127.0.0.1"
if "%SERVE_FRONTEND%"=="false" set "ANALYTICS_OPTIONS=%ANALYTICS_OPTIONS% --reload"
start "SOPTracer - Analytics [8000]" /D "%~dp0analytics" "%ComSpec%" /k "%PYTHON% -m uvicorn main:app %ANALYTICS_OPTIONS%"
start "SOPTracer - Backend API [%PORT%]" /D "%~dp0backend" "%ComSpec%" /k "node server.js"

if "%SERVE_FRONTEND%"=="true" (
    echo Built frontend and API: http://127.0.0.1:%PORT%
    echo Public tunnel origin: http://127.0.0.1:%PORT%
) else (
    start "SOPTracer - Local Development [5173]" /D "%~dp0frontend" "%ComSpec%" /k "npm run dev -- --host 127.0.0.1 --strictPort"
    echo Local development: http://localhost:5173
)
echo Database readiness: http://127.0.0.1:%PORT%/api/health
