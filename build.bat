@echo off
REM Build script for Safe Internet Extension
REM This script compiles TypeScript files to JavaScript

echo ========================================
echo Building Safe Internet Extension
echo ========================================
echo.

cd /d "%~dp0"

echo [1/3] Checking if node_modules exists...
if not exist "node_modules\" (
    echo ERROR: node_modules not found!
    echo Please run: npm install
    pause
    exit /b 1
)

echo [2/3] Compiling TypeScript...
call npx tsc

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ERROR: TypeScript compilation failed!
    echo Please check the errors above.
    pause
    exit /b 1
)

echo [3/3] Running post-build script...
call node postbuild.js

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo WARNING: Post-build script had issues
)

echo.
echo ========================================
echo Build completed successfully!
echo ========================================
echo.
echo Next steps:
echo 1. Open Chrome and go to: chrome://extensions/
echo 2. Enable "Developer mode" (top right)
echo 3. Click "Load unpacked"
echo 4. Select the "dist" folder from this directory
echo.
echo If extension is already loaded:
echo - Just click the Reload button on the extension card
echo.
pause
