import { DevToolsClient, RuntimeError } from '../devtools/client';

export function setupRuntimeHandlers(
  devToolsClient: DevToolsClient, 
  notificationCallback: (data: any) => void
) {
  // Runtime handlers are already set up in the DevToolsClient
  // This function can be used for additional runtime-specific processing
  console.log('Runtime handlers set up');
}

export function handleRuntimeError(error: RuntimeError) {
  console.error('Runtime error:', error);
}

export function executeScript(devToolsClient: DevToolsClient, script: string) {
  return devToolsClient.executeScript(script);
}

export function getRuntimeErrors(devToolsClient: DevToolsClient) {
  return devToolsClient.getRuntimeErrors();
}

export function evaluateScript(script: string): Promise<any> {
    return new Promise((resolve, reject) => {
        // SECURITY: Never use eval() in production - this is a placeholder
        // Script evaluation should be done via Chrome DevTools Protocol only
        reject(new Error('Direct script evaluation disabled for security. Use executeScript via DevToolsClient instead.'));
    });
}

export function getExecutionContext(): string {
    return 'Current execution context information';
}

export function setExecutionContext(context: string): void {
    console.log(`Execution context set to: ${context}`);
}