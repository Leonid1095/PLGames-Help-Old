@echo off
echo ========================================
echo Compiling New TypeScript Files
echo ========================================
echo.

REM Navigate to project directory
cd /d "%~dp0"

echo [1/4] Compiling risk-decision-engine.ts...
npx tsc src/background/engines/risk-decision-engine.ts --outDir dist --target ES2020 --module ES2020 --esModuleInterop --skipLibCheck --lib ES2020,DOM

echo [2/4] Compiling notification-bubble.ts...
npx tsc src/content/notification-bubble.ts --outDir dist --target ES2020 --module ES2020 --esModuleInterop --skipLibCheck --lib ES2020,DOM

echo [3/4] Compiling risk-detector.ts...
npx tsc src/content/risk-detector.ts --outDir dist --target ES2020 --module ES2020 --esModuleInterop --skipLibCheck --lib ES2020,DOM

echo [4/4] Recompiling content/index.ts and background/index.ts...
npx tsc src/content/index.ts --outDir dist --target ES2020 --module ES2020 --esModuleInterop --skipLibCheck --lib ES2020,DOM
npx tsc src/background/index.ts --outDir dist --target ES2020 --module ES2020 --esModuleInterop --skipLibCheck --lib ES2020,DOM

echo.
echo ========================================
echo Copying CSS file...
echo ========================================
copy "src\content\notification-bubble.css" "dist\content\notification-bubble.css"

echo.
echo ========================================
echo Compilation Complete!
echo ========================================
echo.
echo Next steps:
echo 1. Go to chrome://extensions/
echo 2. Click "Reload" on the extension
echo 3. Try visiting a site with downloads or payment forms
echo.
pause
