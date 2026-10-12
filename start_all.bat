@echo off
echo ===================================================
echo       SOPTracer - Application Startup Script
echo ===================================================


echo [1/3] Starting Python Analytics Engine...
start "SOPTracer Analytics" cmd /k "cd analytics && .\venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000"

echo [2/3] Starting Node.js Backend...
start "SOPTracer Backend" cmd /k "cd backend && node server.js"

echo [3/3] Starting React Frontend...
start "SOPTracer Frontend" cmd /k "cd frontend && npm run dev"

echo ===================================================
echo All services have been launched in separate windows!
echo ===================================================
pause
