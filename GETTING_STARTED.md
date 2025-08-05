# Chrome DevTools MCP Server - Getting Started

## Quick Setup Guide

### Prerequisites
- Node.js (v14 or higher)
- Google Chrome browser
- Your application running on localhost:4200

### Step 1: Install and Build
```bash
# Install dependencies
npm install

# Build the project
npm run build
```

### Step 2: Start Chrome with Remote Debugging
```bash
# Windows (Command Prompt)
chrome.exe --remote-debugging-port=9222

# Windows (if Chrome is not in PATH)
"C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222

# PowerShell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222
```

### Step 3: Open Your Application
1. Open Chrome (it should start with remote debugging enabled)
2. Navigate to `http://localhost:4200`
3. Keep this tab open

### Step 4: Start the MCP Server
```bash
# Option 1: Use npm
npm start

# Option 2: Use the batch file (Windows)
start.bat

# Option 3: Use PowerShell script (Windows)
.\start.ps1

# Option 4: Development mode
npm run dev
```

### Step 5: Test the Connection
```bash
# Run the test client
npm run test-client
```

## What You'll See

When everything is working correctly:

1. **Chrome with Remote Debugging**: A yellow bar at the top saying "Chrome is being controlled by automated test software"

2. **MCP Server**: Console output showing:
   ```
   Chrome DevTools MCP Server is running on port 3001
   Ready to connect to applications on localhost:4200
   
   To use:
   1. Start Chrome with: chrome --remote-debugging-port=9222
   2. Open your application at http://localhost:4200
   3. Connect via WebSocket to ws://localhost:3001
   ```

3. **Test Client**: Successful connection and tool execution:
   ```
   🧪 Starting MCP Server Tests
   
   1. Testing connection to Chrome DevTools...
   ✓ connect_to_chrome succeeded
   
   2. Getting page information...
   ✓ get_page_info succeeded
   ...
   ```

## Available Tools

Once connected, you can use these tools via WebSocket:

### 1. `connect_to_chrome`
Establishes connection to Chrome DevTools for your application.

### 2. `get_console_logs`
Retrieves console messages from your application.

### 3. `get_network_activity`
Gets network requests and responses.

### 4. `execute_script`
Executes JavaScript code in your application's context.

### 5. `get_page_info`
Returns current page information (URL, title, etc.).

### 6. `get_runtime_errors`
Retrieves JavaScript runtime errors.

## Troubleshooting

### Chrome Remote Debugging Not Working
- Ensure Chrome is completely closed before starting with `--remote-debugging-port=9222`
- Check if port 9222 is available: `netstat -ano | findstr :9222`
- Try visiting `http://localhost:9222/json` to see available targets

### Application Not Found
- Verify your application is running on port 4200
- Make sure the application is open in a Chrome tab
- Check the exact URL matches (including protocol: http://)

### MCP Server Connection Issues
- Ensure port 3001 is available
- Check Windows Firewall settings
- Try restarting the MCP server

### Test Client Fails
- Make sure the MCP server is running first
- Verify Chrome is started with remote debugging
- Ensure your application is loaded in Chrome

## Next Steps

Once everything is working:

1. **Integrate with your tools**: Connect to `ws://localhost:3001` from your applications
2. **Monitor in real-time**: Use the WebSocket connection to receive live updates
3. **Automate testing**: Use the script execution feature for automated testing
4. **Debug issues**: Monitor console logs and network activity for debugging

## Example Integration

```javascript
const ws = new WebSocket('ws://localhost:3001');

ws.onopen = function() {
    // Connect to Chrome DevTools
    ws.send(JSON.stringify({
        id: 1,
        method: 'tools/call',
        params: {
            name: 'connect_to_chrome',
            arguments: { port: 4200 }
        }
    }));
};

ws.onmessage = function(event) {
    const response = JSON.parse(event.data);
    console.log('Received:', response);
};
```

## Support

If you encounter issues:
1. Check the troubleshooting section above
2. Review the console output for error messages
3. Test with the provided test client
4. Ensure all prerequisites are met
