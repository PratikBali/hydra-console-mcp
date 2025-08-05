# Chrome DevTools MCP Server

This project implements an MCP (Message Channel Protocol) server that connects to Chrome DevTools to monitor and interact with applications running on localhost:4200.

## Features

- **Console Monitoring**: Capture and retrieve console logs, warnings, and errors
- **Network Monitoring**: Track HTTP requests and responses
- **Runtime Monitoring**: Monitor JavaScript runtime errors and exceptions
- **Script Execution**: Execute JavaScript code in the target application context
- **Page Information**: Get current page details (URL, title, etc.)
- **Real-time Updates**: WebSocket-based real-time communication

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Build the Project
```bash
npm run build
```

### 3. Start Chrome with Remote Debugging
```bash
# Windows
chrome.exe --remote-debugging-port=9222

# macOS
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --remote-debugging-port=9222

# Linux
google-chrome --remote-debugging-port=9222
```

### 4. Open Your Application
Open your application in Chrome at `http://localhost:4200`

### 5. Start the MCP Server
```bash
npm start
```

The MCP server will start on port 3001 and provide WebSocket access for Chrome DevTools integration.

## Usage

### Connect to Chrome DevTools
```javascript
// Connect via WebSocket
const ws = new WebSocket('ws://localhost:3001');

// Send connection request
ws.send(JSON.stringify({
  id: 1,
  method: 'tools/call',
  params: {
    name: 'connect_to_chrome',
    arguments: { port: 4200 }
  }
}));
```

### Available Tools

#### 1. Connect to Chrome
```javascript
{
  "method": "tools/call",
  "params": {
    "name": "connect_to_chrome",
    "arguments": { "port": 4200 }
  }
}
```

#### 2. Get Console Logs
```javascript
{
  "method": "tools/call",
  "params": {
    "name": "get_console_logs"
  }
}
```

#### 3. Get Network Activity
```javascript
{
  "method": "tools/call",
  "params": {
    "name": "get_network_activity"
  }
}
```

#### 4. Execute JavaScript
```javascript
{
  "method": "tools/call",
  "params": {
    "name": "execute_script",
    "arguments": {
      "script": "console.log('Hello from MCP!'); document.title;"
    }
  }
}
```

#### 5. Get Page Information
```javascript
{
  "method": "tools/call",
  "params": {
    "name": "get_page_info"
  }
}
```

#### 6. Get Runtime Errors
```javascript
{
  "method": "tools/call",
  "params": {
    "name": "get_runtime_errors"
  }
}
```

## Project Structure

```
src/
├── server.ts              # Main MCP server
├── devtools/
│   ├── client.ts          # Chrome DevTools client
│   ├── inspector.ts       # Inspector utilities
│   └── protocol.ts        # DevTools protocol definitions
├── handlers/
│   ├── console.ts         # Console log handlers
│   ├── network.ts         # Network request handlers
│   └── runtime.ts         # Runtime error handlers
├── types/
│   └── index.ts          # TypeScript type definitions
└── utils/
    └── websocket.ts      # WebSocket utilities
```

## Development

### Run in Development Mode
```bash
npm run dev
```

### Watch Mode (Auto-rebuild)
```bash
npm run watch
```

### Run Tests
```bash
npm test
```

## API Reference

### WebSocket Events

#### Connection Response
```javascript
{
  "id": "init",
  "result": {
    "capabilities": {
      "tools": [/* array of available tools */]
    }
  }
}
```

#### Tool Response
```javascript
{
  "id": 1,
  "result": {
    "success": true,
    "message": "Connected to Chrome DevTools for localhost:4200",
    "target": {
      "title": "My App",
      "url": "http://localhost:4200",
      "id": "tab-id"
    }
  }
}
```

#### Error Response
```javascript
{
  "id": 1,
  "error": {
    "code": -32002,
    "message": "Not connected to Chrome DevTools. Use connect_to_chrome first."
  }
}
```

## Troubleshooting

### Chrome Not Found
- Ensure Chrome is running with `--remote-debugging-port=9222`
- Check that port 9222 is not blocked by firewall
- Try accessing `http://localhost:9222/json` to verify Chrome's debug port

### Application Not Found
- Ensure your application is running on the specified port (default: 4200)
- Make sure the application is open in a Chrome tab
- Verify the URL matches exactly (including protocol)

### Connection Issues
- Check that both Chrome and your application are running
- Ensure WebSocket port 3001 is available
- Try restarting the MCP server

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details.