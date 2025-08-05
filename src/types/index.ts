export type Message = {
    id: number;
    method: string;
    params?: any;
};

export type Response<T> = {
    id: number;
    result?: T;
    error?: {
        code: number;
        message: string;
    };
};

export interface NetworkRequest {
    id: string;
    url: string;
    method: string;
    headers: Record<string, string>;
    postData?: string;
}

export interface NetworkResponse {
    requestId: string;
    status: number;
    statusText: string;
    headers: Record<string, string>;
    body: string;
}

export interface ConsoleMessage {
    type: 'log' | 'error' | 'warn' | 'info';
    text: string;
    timestamp: number;
}

export interface RuntimeExecutionContext {
    id: number;
    name: string;
    isDefault: boolean;
}