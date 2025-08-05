#!/usr/bin/env node

// Simple test client for Chrome DevTools MCP Server
const WebSocket = require('ws');

const COLORS = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function colorLog(color, message) {
  console.log(`${COLORS[color]}${message}${COLORS.reset}`);
}

class MCPTestClient {
  constructor() {
    this.ws = null;
    this.messageId = 1;
    this.pendingRequests = new Map();
  }

  connect() {
    return new Promise((resolve, reject) => {
      colorLog('cyan', 'Connecting to MCP Server at ws://localhost:3001...');
      
      this.ws = new WebSocket('ws://localhost:3001');

      this.ws.on('open', () => {
        colorLog('green', '✓ Connected to MCP Server');
        this.setupMessageHandler();
        resolve();
      });

      this.ws.on('error', (error) => {
        colorLog('red', `✗ Connection failed: ${error.message}`);
        reject(error);
      });

      this.ws.on('close', () => {
        colorLog('yellow', '! Connection closed');
      });
    });
  }

  setupMessageHandler() {
    this.ws.on('message', (data) => {
      try {
        const message = JSON.parse(data);
        
        if (message.id === 'init') {
          colorLog('blue', '📋 Received server capabilities');
          console.log(JSON.stringify(message.result.capabilities, null, 2));
          return;
        }

        if (this.pendingRequests.has(message.id)) {
          const { resolve, reject, name } = this.pendingRequests.get(message.id);
          this.pendingRequests.delete(message.id);

          if (message.error) {
            colorLog('red', `✗ ${name} failed: ${message.error.message}`);
            reject(new Error(message.error.message));
          } else {
            colorLog('green', `✓ ${name} succeeded`);
            console.log(JSON.stringify(message.result, null, 2));
            resolve(message.result);
          }
        }
      } catch (error) {
        colorLog('red', `Error parsing message: ${error.message}`);
      }
    });
  }

  sendRequest(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.messageId++;
      const request = { id, method, params };

      this.pendingRequests.set(id, { 
        resolve, 
        reject, 
        name: params.name || method 
      });

      this.ws.send(JSON.stringify(request));

      // Timeout after 30 seconds
      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          reject(new Error('Request timeout'));
        }
      }, 30000);
    });
  }

  async callTool(name, args = {}) {
    return this.sendRequest('tools/call', { name, arguments: args });
  }

  async runTests() {
    try {
      colorLog('bright', '\n🧪 Starting MCP Server Tests\n');

      // Test 1: Connect to Chrome
      colorLog('yellow', '1. Testing connection to Chrome DevTools...');
      await this.callTool('connect_to_chrome', { port: 4200 });

      // Wait a bit for connection to stabilize
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Test 2: Get page info
      colorLog('yellow', '\n2. Getting page information...');
      await this.callTool('get_page_info');

      // Test 3: Execute a simple script
      colorLog('yellow', '\n3. Executing test script...');
      await this.callTool('execute_script', { 
        script: 'console.log("Hello from MCP Test!"); document.title + " - " + window.location.href;' 
      });

      // Test 4: Get console logs
      colorLog('yellow', '\n4. Getting console logs...');
      await this.callTool('get_console_logs');

      // Test 5: Get network activity
      colorLog('yellow', '\n5. Getting network activity...');
      await this.callTool('get_network_activity');

      // Test 6: Get runtime errors
      colorLog('yellow', '\n6. Getting runtime errors...');
      await this.callTool('get_runtime_errors');

      colorLog('green', '\n🎉 All tests completed successfully!');

    } catch (error) {
      colorLog('red', `\n💥 Test failed: ${error.message}`);
      
      if (error.message.includes('Not connected to Chrome DevTools')) {
        colorLog('yellow', '\n📝 Setup Instructions:');
        console.log('1. Start Chrome with: chrome --remote-debugging-port=9222');
        console.log('2. Open your application at http://localhost:4200');
        console.log('3. Run this test again');
      }
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

// Main execution
async function main() {
  const client = new MCPTestClient();
  
  try {
    await client.connect();
    await client.runTests();
  } catch (error) {
    colorLog('red', `Failed to connect to MCP server: ${error.message}`);
    colorLog('yellow', '\nMake sure the MCP server is running:');
    console.log('npm start');
  } finally {
    client.disconnect();
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  colorLog('yellow', '\n👋 Shutting down test client...');
  process.exit(0);
});

if (require.main === module) {
  main();
}

module.exports = MCPTestClient;
