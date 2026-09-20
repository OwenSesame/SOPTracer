@echo off
echo ===================================================
echo       SOPTracer - Application Startup Script
echo ===================================================

echo [1/4] Starting MongoDB...
start "SOPTracer MongoDB" cmd /c "\"C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe\" --dbpath=\"%~dp0data\db\""

echo [2/4] Starting Python Analytics Engine...
start "SOPTracer Analytics" cmd /c "cd analytics && .\venv\Scripts\uvicorn main:app --reload --port 8000"

echo [3/4] Starting Node.js Backend...
start "SOPTracer Backend" cmd /c "cd backend && npx nodemon server.js"

echo [4/4] Starting React Frontend...
start "SOPTracer Frontend" cmd /c "cd frontend && npm run dev"

echo ===================================================
echo All services have been launched in separate windows!
echo ===================================================
pause
