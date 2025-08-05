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

  constructor() {
    this.server = http.createServer();
    this.wss = new WebSocket.Server({ server: this.server });
    this.setupWebSocketHandlers();
  }

  private setupWebSocketHandlers() {
    this.wss.on('connection', (ws: WebSocket) => {
      console.log('MCP client connected');
      this.connectedClients.add(ws);

      ws.on('message', async (data: WebSocket.Data) => {
        try {
          const message = JSON.parse(data.toString()) as MCPRequest;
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
      // Check if Chrome DevTools is available
      const response = await fetch('http://localhost:9222/json');
      const targets = await response.json() as any[];
      
      // Find the target tab running our application
      const targetTab = targets.find((target: any) => 
        target.url?.includes(`localhost:${port}`)
      );

      if (!targetTab) {
        return {
          id,
          result: {
            success: false,
            message: `No Chrome tab found for localhost:${port}. Please:
1. Start Chrome with: chrome --remote-debugging-port=9222
2. Open your application at http://localhost:${port} in Chrome
3. Then try connecting again`
          }
        };
      }

      // Create DevTools client connection
      this.devToolsClient = new DevToolsClient(targetTab.webSocketDebuggerUrl);
      
      // Setup handlers
      setupConsoleHandlers(this.devToolsClient, (data) => this.broadcastToClients(data));
      setupNetworkHandlers(this.devToolsClient, (data) => this.broadcastToClients(data));
      setupRuntimeHandlers(this.devToolsClient, (data) => this.broadcastToClients(data));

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
      return {
        id,
        result: {
          success: false,
          message: `Failed to connect: ${(error as Error).message}`,
          instructions: [
            "1. Start Chrome with remote debugging: chrome --remote-debugging-port=9222",
            "2. Open your application at http://localhost:4200 in Chrome",
            "3. Make sure your application is running on port 4200",
            "4. Try connecting again"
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

    if (!script) {
      return {
        id,
        error: {
          code: -32602,
          message: 'Script parameter is required'
        }
      };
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

    process.on('SIGINT', () => {
      console.log('\nShutting down MCP server...');
      if (this.devToolsClient) {
        this.devToolsClient.disconnect();
      }
      this.server.close(() => {
        process.exit(0);
      });
    });
  }
}

// Start the server
const server = new ChromeDevToolsMCPServer();
server.start();