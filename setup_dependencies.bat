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
if not exist uploads (
    echo Creating uploads directory for announcements...
    mkdir uploads
)
if not exist .env (
    echo Creating default .env file...
    echo PORT=5000 > .env
    echo MONGO_URI=mongodb://localhost:27017/SOPTracer >> .env
    echo JWT_SECRET=fallback_secret_for_development_only >> .env
)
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
