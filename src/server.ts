#!/usr/bin/env node

import * as http from 'http';
import WebSocket from 'ws';
import { DevToolsClient } from './devtools/client';
import { setupConsoleHandlers } from './handlers/console';
import { setupNetworkHandlers } from './handlers/network';
import { setupRuntimeHandlers } from './handlers/runtime';
import fetch from 'node-fetch';

const MCP_PORT = 3001; // MCP server port
const TARGET_PORT = 4200; // Your application port

interface MCPRequest {
  id: string | number;
  method: string;
  params?: any;
}

interface MCPResponse {
  id: string | number;
  result?: any;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
}

class ChromeDevToolsMCPServer {
  private readonly server: http.Server;
  private readonly wss: WebSocket.Server;
  private devToolsClient: DevToolsClient | null = null;
  private readonly connectedClients: Set<WebSocket> = new Set();
  
  // Rate limiting
  private readonly rateLimitMap: Map<string, { count: number; resetTime: number }> = new Map();
  private readonly MAX_REQUESTS_PER_MINUTE = 60;
  private readonly RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
  
  // Connection limits
  private readonly MAX_CONNECTIONS = 10;

  constructor() {
    this.server = http.createServer((req, res) => {
      // Security headers
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('X-XSS-Protection', '1; mode=block');
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      
      // Only allow WebSocket upgrades
      if (req.url !== '/') {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('Chrome DevTools MCP Server - WebSocket only');
    });
    
    this.wss = new WebSocket.Server({ 
      server: this.server,
      // Additional security options
      perMessageDeflate: false, // Disable compression to prevent attacks
      maxPayload: 100 * 1024, // 100KB max message size
      clientTracking: true
    });
    
    this.setupWebSocketHandlers();
  }

  private setupWebSocketHandlers() {
    this.wss.on('connection', (ws: WebSocket, req) => {
      // Connection limit check
      if (this.connectedClients.size >= this.MAX_CONNECTIONS) {
        console.warn('Connection limit reached, rejecting new connection');
        ws.close(1008, 'Connection limit reached');
        return;
      }

      const clientIp = req.socket.remoteAddress || 'unknown';
      console.log(`MCP client connected from ${clientIp}`);
      this.connectedClients.add(ws);

      ws.on('message', async (data: WebSocket.Data) => {
        try {
          // Rate limiting
          if (!this.checkRateLimit(clientIp)) {
            ws.send(JSON.stringify({
              id: -1,
              error: {
                code: -32600,
                message: 'Rate limit exceeded. Try again later.'
              }
            }));
            return;
          }

          // Message size limit
          const messageStr = data.toString();
          if (messageStr.length > 100000) { // 100KB limit
            ws.send(JSON.stringify({
              id: -1,
              error: {
                code: -32600,
                message: 'Message too large'
              }
            }));
            return;
          }

          const message = JSON.parse(messageStr) as MCPRequest;
          
          // Validate message structure
          if (!message.method || typeof message.method !== 'string') {
            ws.send(JSON.stringify({
              id: message.id || -1,
              error: {
                code: -32600,
                message: 'Invalid request: method required'
              }
            }));
            return;
          }

          const response = await this.handleMCPRequest(message);
          ws.send(JSON.stringify(response));
        } catch (error) {
          const errorResponse: MCPResponse = {
            id: -1,
            error: {
              code: -32700,
              message: 'Parse error',
              data: (error as Error).message
            }
          };
          ws.send(JSON.stringify(errorResponse));
        }
      });

      ws.on('close', () => {
        console.log('MCP client disconnected');
        this.connectedClients.delete(ws);
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        this.connectedClients.delete(ws);
      });

      // Send initial capabilities
      this.sendCapabilities(ws);
    });
  }

  private checkRateLimit(clientIp: string): boolean {
    const now = Date.now();
    const clientKey = clientIp;
    
    if (!this.rateLimitMap.has(clientKey)) {
      this.rateLimitMap.set(clientKey, { count: 1, resetTime: now + this.RATE_LIMIT_WINDOW });
      return true;
    }
    
    const rateData = this.rateLimitMap.get(clientKey)!;
    
    if (now > rateData.resetTime) {
      // Reset the counter
      rateData.count = 1;
      rateData.resetTime = now + this.RATE_LIMIT_WINDOW;
      return true;
    }
    
    if (rateData.count >= this.MAX_REQUESTS_PER_MINUTE) {
      return false;
    }
    
    rateData.count++;
    return true;
  }

  private sendCapabilities(ws: WebSocket) {
    const capabilities = {
      id: 'init',
      result: {
        capabilities: {
          tools: [
            {
              name: 'connect_to_chrome',
              description: 'Connect to Chrome DevTools for localhost:4200',
              inputSchema: {
                type: 'object',
                properties: {
                  port: { type: 'number', default: 4200 }
                }
              }
            },
            {
              name: 'get_console_logs',
              description: 'Get console logs from the application'
            },
            {
              name: 'get_network_activity',
              description: 'Get network requests and responses'
            },
            {
              name: 'execute_script',
              description: 'Execute JavaScript in the application context',
              inputSchema: {
                type: 'object',
                properties: {
                  script: { type: 'string' }
                },
                required: ['script']
              }
            },
            {
              name: 'get_page_info',
              description: 'Get current page information'
            },
            {
              name: 'get_runtime_errors',
              description: 'Get JavaScript runtime errors'
            }
          ]
        }
      }
    };
    ws.send(JSON.stringify(capabilities));
  }

  private async handleMCPRequest(request: MCPRequest): Promise<MCPResponse> {
    try {
      switch (request.method) {
        case 'tools/list':
          return this.listTools(request.id);
        
        case 'tools/call':
          return await this.callTool(request.id, request.params);
        
        default:
          return {
            id: request.id,
            error: {
              code: -32601,
              message: `Method not found: ${request.method}`
            }
          };
      }
    } catch (error) {
      return {
        id: request.id,
        error: {
          code: -32603,
          message: 'Internal error',
          data: (error as Error).message
        }
      };
    }
  }

  private listTools(id: string | number): MCPResponse {
    return {
      id,
      result: {
        tools: [
          {
            name: 'connect_to_chrome',
            description: 'Connect to Chrome DevTools for localhost:4200'
          },
          {
            name: 'get_console_logs',
            description: 'Get console logs from the application'
          },
          {
            name: 'get_network_activity',
            description: 'Get network requests and responses'
          },
          {
            name: 'execute_script',
            description: 'Execute JavaScript in the application context'
          },
          {
            name: 'get_page_info',
            description: 'Get current page information'
          },
          {
            name: 'get_runtime_errors',
            description: 'Get JavaScript runtime errors'
          }
        ]
      }
    };
  }

  private async callTool(id: string | number, params: any): Promise<MCPResponse> {
    const { name, arguments: args } = params;

    switch (name) {
      case 'connect_to_chrome':
        return await this.connectToChrome(id, args?.port || TARGET_PORT);
      
      case 'get_console_logs':
        return await this.getConsoleLogs(id);
      
      case 'get_network_activity':
        return await this.getNetworkActivity(id);
      
      case 'execute_script':
        return await this.executeScript(id, args?.script);
      
      case 'get_page_info':
        return await this.getPageInfo(id);
      
      case 'get_runtime_errors':
        return await this.getRuntimeErrors(id);

      default:
        return {
          id,
          error: {
            code: -32601,
            message: `Unknown tool: ${name}`
          }
        };
    }
  }

  private async connectToChrome(id: string | number, port: number = TARGET_PORT): Promise<MCPResponse> {
    try {
      // Input validation
      if (typeof port !== 'number' || port < 1 || port > 65535) {
        return {
          id,
          result: {
            success: false,
            message: 'Invalid port number. Must be between 1 and 65535.'
          }
        };
      }

      console.log(`Attempting to connect to Chrome DevTools for localhost:${port}`);
      
      // Check if Chrome DevTools is available with timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      let response;
      try {
        response = await fetch('http://localhost:9222/json', { 
          signal: controller.signal,
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'Chrome-DevTools-MCP-Server/1.0.0'
          }
        });
        clearTimeout(timeoutId);
      } catch (fetchError) {
        clearTimeout(timeoutId);
        throw new Error('Chrome DevTools not available. Make sure Chrome is running with --remote-debugging-port=9222');
      }

      if (!response.ok) {
        throw new Error(`Chrome DevTools API returned ${response.status}: ${response.statusText}`);
      }

      const targets = await response.json() as any[];
      
      if (!Array.isArray(targets)) {
        throw new Error('Invalid response from Chrome DevTools API');
      }
      
      // Find the target tab running our application
      const targetTab = targets.find((target: any) => 
        target.url?.includes(`localhost:${port}`) && target.type === 'page'
      );

      if (!targetTab) {
        return {
          id,
          result: {
            success: false,
            message: `No Chrome tab found for localhost:${port}. Please:
1. Start Chrome with: chrome --remote-debugging-port=9222
2. Open your application at http://localhost:${port} in Chrome
3. Then try connecting again`,
            availableTargets: targets.filter(t => t.type === 'page').map(t => ({
              title: t.title,
              url: t.url,
              id: t.id
            }))
          }
        };
      }

      // Disconnect existing connection if any
      if (this.devToolsClient) {
        console.log('Disconnecting existing DevTools connection');
        this.devToolsClient.disconnect();
      }

      // Create DevTools client connection
      console.log(`Connecting to WebSocket: ${targetTab.webSocketDebuggerUrl}`);
      this.devToolsClient = new DevToolsClient(targetTab.webSocketDebuggerUrl);
      
      // Setup handlers
      setupConsoleHandlers(this.devToolsClient, (data) => this.broadcastToClients(data));
      setupNetworkHandlers(this.devToolsClient, (data) => this.broadcastToClients(data));
      setupRuntimeHandlers(this.devToolsClient, (data) => this.broadcastToClients(data));

      console.log(`Successfully connected to Chrome DevTools for ${targetTab.title}`);

      return {
        id,
        result: {
          success: true,
          message: `Connected to Chrome DevTools for localhost:${port}`,
          target: {
            title: targetTab.title,
            url: targetTab.url,
            id: targetTab.id
          }
        }
      };
    } catch (error) {
      console.error('Failed to connect to Chrome DevTools:', error);
      return {
        id,
        result: {
          success: false,
          message: `Failed to connect: ${(error as Error).message}`,
          instructions: [
            "1. Start Chrome with remote debugging: chrome --remote-debugging-port=9222",
            "2. Open your application at http://localhost:4200 in Chrome",
            "3. Make sure your application is running on port 4200",
            "4. Check that Chrome DevTools port 9222 is not blocked by firewall",
            "5. Try connecting again"
          ]
        }
      };
    }
  }

  private async getConsoleLogs(id: string | number): Promise<MCPResponse> {
    if (!this.devToolsClient) {
      return {
        id,
        error: {
          code: -32002,
          message: 'Not connected to Chrome DevTools. Use connect_to_chrome first.'
        }
      };
    }

    try {
      const logs = await this.devToolsClient.getConsoleLogs();
      return {
        id,
        result: {
          logs,
          count: logs.length
        }
      };
    } catch (error) {
      return {
        id,
        error: {
          code: -32603,
          message: `Failed to get console logs: ${(error as Error).message}`
        }
      };
    }
  }

  private async getNetworkActivity(id: string | number): Promise<MCPResponse> {
    if (!this.devToolsClient) {
      return {
        id,
        error: {
          code: -32002,
          message: 'Not connected to Chrome DevTools. Use connect_to_chrome first.'
        }
      };
    }

    try {
      const networkData = await this.devToolsClient.getNetworkActivity();
      return {
        id,
        result: networkData
      };
    } catch (error) {
      return {
        id,
        error: {
          code: -32603,
          message: `Failed to get network activity: ${(error as Error).message}`
        }
      };
    }
  }

  private async executeScript(id: string | number, script: string): Promise<MCPResponse> {
    if (!this.devToolsClient) {
      return {
        id,
        error: {
          code: -32002,
          message: 'Not connected to Chrome DevTools. Use connect_to_chrome first.'
        }
      };
    }

    // Input validation
    if (!script || typeof script !== 'string') {
      return {
        id,
        error: {
          code: -32602,
          message: 'Script parameter is required and must be a string'
        }
      };
    }

    // Security: Limit script length to prevent DoS
    if (script.length > 10000) {
      return {
        id,
        error: {
          code: -32602,
          message: 'Script too long. Maximum 10,000 characters allowed.'
        }
      };
    }

    // Security: Basic dangerous pattern detection
    const dangerousPatterns = [
      /require\s*\(/i,
      /import\s+/i,
      /fetch\s*\(/i,
      /XMLHttpRequest/i,
      /document\.cookie/i,
      /localStorage/i,
      /sessionStorage/i
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern.test(script)) {
        return {
          id,
          error: {
            code: -32602,
            message: 'Script contains potentially dangerous operations'
          }
        };
      }
    }

    try {
      const result = await this.devToolsClient.executeScript(script);
      return {
        id,
        result
      };
    } catch (error) {
      return {
        id,
        error: {
          code: -32603,
          message: `Script execution failed: ${(error as Error).message}`
        }
      };
    }
  }

  private async getPageInfo(id: string | number): Promise<MCPResponse> {
    if (!this.devToolsClient) {
      return {
        id,
        error: {
          code: -32002,
          message: 'Not connected to Chrome DevTools. Use connect_to_chrome first.'
        }
      };
    }

    try {
      const pageInfo = await this.devToolsClient.getPageInfo();
      return {
        id,
        result: pageInfo
      };
    } catch (error) {
      return {
        id,
        error: {
          code: -32603,
          message: `Failed to get page info: ${(error as Error).message}`
        }
      };
    }
  }

  private async getRuntimeErrors(id: string | number): Promise<MCPResponse> {
    if (!this.devToolsClient) {
      return {
        id,
        error: {
          code: -32002,
          message: 'Not connected to Chrome DevTools. Use connect_to_chrome first.'
        }
      };
    }

    try {
      const errors = await this.devToolsClient.getRuntimeErrors();
      return {
        id,
        result: {
          errors,
          count: errors.length
        }
      };
    } catch (error) {
      return {
        id,
        error: {
          code: -32603,
          message: `Failed to get runtime errors: ${(error as Error).message}`
        }
      };
    }
  }

  private broadcastToClients(data: any) {
    const message = JSON.stringify({
      method: 'notification',
      params: data
    });

    this.connectedClients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  public start() {
    this.server.listen(MCP_PORT, () => {
      console.log(`Chrome DevTools MCP Server is running on port ${MCP_PORT}`);
      console.log(`Ready to connect to applications on localhost:${TARGET_PORT}`);
      console.log('');
      console.log('To use:');
      console.log(`1. Start Chrome with: chrome --remote-debugging-port=9222`);
      console.log(`2. Open your application at http://localhost:${TARGET_PORT}`);
      console.log(`3. Connect via WebSocket to ws://localhost:${MCP_PORT}`);
    });

    // Periodic cleanup for rate limiting and memory management
    setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000); // Every 5 minutes

    process.on('SIGINT', () => {
      console.log('\nShutting down MCP server...');
      this.shutdown();
    });

    process.on('SIGTERM', () => {
      console.log('\nReceived SIGTERM, shutting down MCP server...');
      this.shutdown();
    });
  }

  private cleanup() {
    const now = Date.now();
    
    // Clean up expired rate limit entries
    for (const [key, value] of this.rateLimitMap.entries()) {
      if (now > value.resetTime) {
        this.rateLimitMap.delete(key);
      }
    }
    
    // Clean up DevTools client data if connected
    if (this.devToolsClient) {
      this.devToolsClient.cleanup();
    }
    
    console.log(`Cleanup completed. Active connections: ${this.connectedClients.size}, Rate limit entries: ${this.rateLimitMap.size}`);
  }

  private shutdown() {
    // Close all WebSocket connections
    this.connectedClients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.close(1001, 'Server shutting down');
      }
    });

    // Disconnect from DevTools
    if (this.devToolsClient) {
      this.devToolsClient.disconnect();
    }

    // Close the server
    this.server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });

    // Force exit if server doesn't close within 10 seconds
    setTimeout(() => {
      console.log('Force closing server');
      process.exit(1);
    }, 10000);
  }
}

// Start the server
const server = new ChromeDevToolsMCPServer();
server.start();