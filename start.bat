@echo off
echo Starting Chrome DevTools MCP Server...
echo.

REM Check if the project is built
if not exist "dist\server.js" (
    echo Building project...
    call npm run build
    if errorlevel 1 (
        echo Build failed!
        pause
        exit /b 1
    )
)

echo Starting MCP Server on port 3001...
echo.
echo Instructions:
echo 1. Start Chrome with: chrome --remote-debugging-port=9222
echo 2. Open your application at http://localhost:4200
echo 3. The MCP server will be available at ws://localhost:3001
echo.
echo Press Ctrl+C to stop the server
echo.

node dist\server.js
pause
