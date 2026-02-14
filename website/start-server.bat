@echo off
REM Start local web server for landing page testing
REM Requires Python 3 installed

echo ========================================
echo Starting Local Web Server
echo ========================================
echo.

cd /d "%~dp0"

echo Checking for Python...
python --version >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Python not found!
    echo Please install Python 3 from https://www.python.org/
    pause
    exit /b 1
)

echo.
echo Starting server on http://localhost:8000
echo.
echo Open your browser and navigate to:
echo http://localhost:8000
echo.
echo Press Ctrl+C to stop the server
echo.

python -m http.server 8000
