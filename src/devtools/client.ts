import WebSocket from 'ws';

export interface ConsoleMessage {
  type: 'log' | 'warn' | 'error' | 'info' | 'debug';
  message: string;
  timestamp: number;
  source?: string;
  line?: number;
  column?: number;
}

export interface NetworkRequest {
  requestId: string;
  url: string;
  method: string;
  headers: Record<string, string>;
  timestamp: number;
  postData?: string;
}

export interface NetworkResponse {
  requestId: string;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  timestamp: number;
  body?: string;
}

export interface RuntimeError {
  message: string;
  source: string;
  line: number;
  column: number;
  timestamp: number;
  stack?: string;
}

export class DevToolsClient {
  private socket: WebSocket;
  private messageId: number = 1;
  private pendingCallbacks: Map<number, (result: any) => void> = new Map();
  private consoleLogs: ConsoleMessage[] = [];
  private networkRequests: NetworkRequest[] = [];
  private networkResponses: NetworkResponse[] = [];
  private runtimeErrors: RuntimeError[] = [];
  private isConnected: boolean = false;

  constructor(private websocketUrl: string) {
    this.socket = new WebSocket(websocketUrl);
    this.initialize();
  }

  private initialize() {
    this.socket.on('open', async () => {
      console.log('Connected to Chrome DevTools');
      this.isConnected = true;
      
      // Enable necessary domains
      await this.enableDomain('Runtime');
      await this.enableDomain('Console');
      await this.enableDomain('Network');
      await this.enableDomain('Page');
    });

    this.socket.on('message', (data: WebSocket.Data) => {
      try {
        const message = JSON.parse(data.toString());
        this.handleMessage(message);
      } catch (error) {
        console.error('Error parsing message:', error);
      }
    });

    this.socket.on('close', () => {
      console.log('Disconnected from Chrome DevTools');
      this.isConnected = false;
    });

    this.socket.on('error', (error: Error) => {
      console.error('WebSocket error:', error);
      this.isConnected = false;
    });
  }

  private handleMessage(message: any) {
    // Handle method responses
    if (message.id && this.pendingCallbacks.has(message.id)) {
      const callback = this.pendingCallbacks.get(message.id);
      if (callback) {
        callback(message.result || message.error);
        this.pendingCallbacks.delete(message.id);
      }
      return;
    }

    // Handle events
    if (message.method) {
      switch (message.method) {
        case 'Console.messageAdded':
          this.handleConsoleMessage(message.params);
          break;
        case 'Runtime.consoleAPICalled':
          this.handleConsoleAPICall(message.params);
          break;
        case 'Network.requestWillBeSent':
          this.handleNetworkRequest(message.params);
          break;
        case 'Network.responseReceived':
          this.handleNetworkResponse(message.params);
          break;
        case 'Runtime.exceptionThrown':
          this.handleRuntimeException(message.params);
          break;
        default:
          // console.log('Unhandled method:', message.method);
          break;
      }
    }
  }

  private handleConsoleMessage(params: any) {
    const consoleMessage: ConsoleMessage = {
      type: params.level || 'log',
      message: params.text || '',
      timestamp: Date.now(),
      source: params.source,
      line: params.line,
      column: params.column
    };
    this.consoleLogs.push(consoleMessage);
    
    // Keep only last 1000 messages
    if (this.consoleLogs.length > 1000) {
      this.consoleLogs = this.consoleLogs.slice(-1000);
    }
  }

  private handleConsoleAPICall(params: any) {
    const args = params.args || [];
    const message = args.map((arg: any) => {
      if (arg.value !== undefined) return String(arg.value);
      if (arg.description) return arg.description;
      return '[object]';
    }).join(' ');

    const consoleMessage: ConsoleMessage = {
      type: params.type || 'log',
      message,
      timestamp: Date.now()
    };
    this.consoleLogs.push(consoleMessage);
    
    // Keep only last 1000 messages
    if (this.consoleLogs.length > 1000) {
      this.consoleLogs = this.consoleLogs.slice(-1000);
    }
  }

  private handleNetworkRequest(params: any) {
    const request: NetworkRequest = {
      requestId: params.requestId,
      url: params.request.url,
      method: params.request.method,
      headers: params.request.headers || {},
      timestamp: params.timestamp * 1000, // Convert to milliseconds
      postData: params.request.postData
    };
    this.networkRequests.push(request);
    
    // Keep only last 500 requests
    if (this.networkRequests.length > 500) {
      this.networkRequests = this.networkRequests.slice(-500);
    }
  }

  private handleNetworkResponse(params: any) {
    const response: NetworkResponse = {
      requestId: params.requestId,
      status: params.response.status,
      statusText: params.response.statusText,
      headers: params.response.headers || {},
      timestamp: params.timestamp * 1000 // Convert to milliseconds
    };
    this.networkResponses.push(response);
    
    // Keep only last 500 responses
    if (this.networkResponses.length > 500) {
      this.networkResponses = this.networkResponses.slice(-500);
    }
  }

  private handleRuntimeException(params: any) {
    const error: RuntimeError = {
      message: params.exceptionDetails.text,
      source: params.exceptionDetails.url || 'unknown',
      line: params.exceptionDetails.lineNumber || 0,
      column: params.exceptionDetails.columnNumber || 0,
      timestamp: Date.now(),
      stack: params.exceptionDetails.stackTrace?.callFrames?.map((frame: any) => 
        `${frame.functionName || 'anonymous'} (${frame.url}:${frame.lineNumber}:${frame.columnNumber})`
      ).join('\n')
    };
    this.runtimeErrors.push(error);
    
    // Keep only last 100 errors
    if (this.runtimeErrors.length > 100) {
      this.runtimeErrors = this.runtimeErrors.slice(-100);
    }
  }

  private async sendCommand(method: string, params?: any): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!this.isConnected) {
        reject(new Error('Not connected to Chrome DevTools'));
        return;
      }

      const id = this.messageId++;
      const message = { id, method, params };

      this.pendingCallbacks.set(id, (result) => {
        if (result && result.code) {
          reject(new Error(result.message || 'Command failed'));
        } else {
          resolve(result);
        }
      });

      this.socket.send(JSON.stringify(message));

      // Set timeout for command
      setTimeout(() => {
        if (this.pendingCallbacks.has(id)) {
          this.pendingCallbacks.delete(id);
          reject(new Error('Command timeout'));
        }
      }, 10000);
    });
  }

  private async enableDomain(domain: string): Promise<void> {
    try {
      await this.sendCommand(`${domain}.enable`);
    } catch (error) {
      console.warn(`Failed to enable ${domain} domain:`, error);
    }
  }

  // Public methods for the MCP server
  async getConsoleLogs(): Promise<ConsoleMessage[]> {
    return [...this.consoleLogs];
  }

  async getNetworkActivity(): Promise<{ requests: NetworkRequest[], responses: NetworkResponse[] }> {
    return {
      requests: [...this.networkRequests],
      responses: [...this.networkResponses]
    };
  }

  async executeScript(script: string): Promise<any> {
    try {
      const result = await this.sendCommand('Runtime.evaluate', {
        expression: script,
        returnByValue: true
      });

      if (result.exceptionDetails) {
        throw new Error(`Script execution failed: ${result.exceptionDetails.text}`);
      }

      return {
        success: true,
        result: result.result.value,
        type: result.result.type
      };
    } catch (error) {
      return {
        success: false,
        error: (error as Error).message
      };
    }
  }

  async getPageInfo(): Promise<any> {
    try {
      const [url, title, frameTree] = await Promise.all([
        this.sendCommand('Runtime.evaluate', { expression: 'window.location.href' }),
        this.sendCommand('Runtime.evaluate', { expression: 'document.title' }),
        this.sendCommand('Page.getFrameTree')
      ]);

      return {
        url: url.result.value,
        title: title.result.value,
        frameId: frameTree.frameTree.frame.id,
        securityOrigin: frameTree.frameTree.frame.securityOrigin,
        mimeType: frameTree.frameTree.frame.mimeType
      };
    } catch (error) {
      throw new Error(`Failed to get page info: ${(error as Error).message}`);
    }
  }

  async getRuntimeErrors(): Promise<RuntimeError[]> {
    return [...this.runtimeErrors];
  }

  disconnect() {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.close();
    }
    this.isConnected = false;
    
    // Clear accumulated data to prevent memory leaks
    this.consoleLogs = [];
    this.networkRequests = [];
    this.networkResponses = [];
    this.runtimeErrors = [];
    this.pendingCallbacks.clear();
  }

  isConnectedToDevTools(): boolean {
    return this.isConnected;
  }

  // Add cleanup method for periodic maintenance
  cleanup() {
    const now = Date.now();
    const maxAge = 10 * 60 * 1000; // 10 minutes
    
    // Remove old console logs
    this.consoleLogs = this.consoleLogs.filter(log => 
      now - log.timestamp < maxAge
    );
    
    // Remove old network data
    this.networkRequests = this.networkRequests.filter(req => 
      now - req.timestamp < maxAge
    );
    
    this.networkResponses = this.networkResponses.filter(res => 
      now - res.timestamp < maxAge
    );
    
    // Remove old errors
    this.runtimeErrors = this.runtimeErrors.filter(error => 
      now - error.timestamp < maxAge
    );
  }
}
