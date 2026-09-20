@echo off
echo ===================================================
echo     SOPTracer - First Time Setup ^& Dependencies
echo ===================================================
echo This script will install all required packages for 
echo the Backend, Frontend, and Analytics Microservice.
echo ===================================================
echo.

echo [1/3] Installing Backend Dependencies (Node.js)...
cd backend
call npm install
cd ..
echo Backend dependencies installed successfully!
echo.

echo [2/3] Installing Frontend Dependencies (React)...
cd frontend
call npm install
cd ..
echo Frontend dependencies installed successfully!
echo.

echo [3/3] Setting up Python Analytics Environment...
cd analytics
if not exist venv (
    echo Creating Python Virtual Environment...
    python -m venv venv
)
echo Installing Python dependencies...
call .\venv\Scripts\activate.bat
pip install -r requirements.txt
deactivate
cd ..
echo Python dependencies installed successfully!
echo.

echo ===================================================
echo SETUP COMPLETE! 
echo You can now use start_all.bat to launch the system.
echo ===================================================
pause
