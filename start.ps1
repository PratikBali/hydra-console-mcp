#!/usr/bin/env pwsh

Write-Host "Starting Chrome DevTools MCP Server..." -ForegroundColor Cyan
Write-Host ""

# Check if the project is built
if (-not (Test-Path "dist/server.js")) {
    Write-Host "Building project..." -ForegroundColor Yellow
    npm run build
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Build failed!" -ForegroundColor Red
        Read-Host "Press Enter to exit"
        exit 1
    }
}

Write-Host "Starting MCP Server on port 3001..." -ForegroundColor Green
Write-Host ""
Write-Host "Instructions:" -ForegroundColor Yellow
Write-Host "1. Start Chrome with: chrome --remote-debugging-port=9222" -ForegroundColor White
Write-Host "2. Open your application at http://localhost:4200" -ForegroundColor White
Write-Host "3. The MCP server will be available at ws://localhost:3001" -ForegroundColor White
Write-Host ""
Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Magenta
Write-Host ""

try {
    node dist/server.js
} catch {
    Write-Host "Server stopped" -ForegroundColor Red
} finally {
    Read-Host "Press Enter to exit"
}
