import WebSocket from 'ws';

export function createWebSocketServer(port: number): WebSocket.Server {
    const wss = new WebSocket.Server({ port });

    wss.on('connection', (ws: WebSocket) => {
        console.log('Client connected');

        ws.on('message', (message: string) => {
            console.log(`Received message: ${message}`);
            // Handle incoming messages
        });

        ws.on('close', () => {
            console.log('Client disconnected');
        });
    });

    console.log(`WebSocket server is running on ws://localhost:${port}`);
    return wss;
}

export function sendMessage(ws: WebSocket, message: string): void {
    if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
    } else {
        console.error('WebSocket is not open. Unable to send message.');
    }
}