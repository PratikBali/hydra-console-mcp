// Core MCP Types
export interface Message {
    id: number;
    method: string;
    params?: Record<string, unknown>;
}

export interface Response<T = unknown> {
    id: number;
    result?: T;
    error?: {
        code: number;
        message: string;
        data?: unknown;
    };
}

// Chrome DevTools Protocol Types
export interface NetworkRequest {
    id: string;
    url: string;
    method: string;
    headers: Record<string, string>;
    postData?: string;
    timestamp: number;
}

export interface NetworkResponse {
    requestId: string;
    status: number;
    statusText: string;
    headers: Record<string, string>;
    body?: string;
    timestamp: number;
}

export interface ConsoleMessage {
    type: 'log' | 'error' | 'warn' | 'info' | 'debug';
    text: string;
    timestamp: number;
    source?: string;
    line?: number;
    column?: number;
}

export interface RuntimeError {
    message: string;
    source: string;
    line: number;
    column: number;
    timestamp: number;
    stack?: string;
}

export interface RuntimeExecutionContext {
    id: number;
    name: string;
    isDefault: boolean;
    origin: string;
    auxData?: Record<string, unknown>;
}

// MCP Tool Schemas
export interface ToolSchema {
    name: string;
    description: string;
    inputSchema?: {
        type: string;
        properties?: Record<string, unknown>;
        required?: string[];
    };
}

// Security Types
export interface RateLimitEntry {
    count: number;
    resetTime: number;
}

export interface SecurityConfig {
    maxConnections: number;
    rateLimitPerMinute: number;
    maxMessageSize: number;
    connectionTimeout: number;
}

// Chrome DevTools Target
export interface ChromeDevToolsTarget {
    id: string;
    title: string;
    type: string;
    url: string;
    webSocketDebuggerUrl: string;
    devtoolsFrontendUrl?: string;
}