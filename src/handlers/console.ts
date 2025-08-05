// Function to handle console messages from Chrome DevTools
import { DevToolsClient, ConsoleMessage } from '../devtools/client';

export function setupConsoleHandlers(
  devToolsClient: DevToolsClient, 
  notificationCallback: (data: any) => void
) {
  // Console handlers are already set up in the DevToolsClient
  // This function can be used for additional console-specific processing
  console.log('Console handlers set up');
}

export function handleConsoleMessage(message: ConsoleMessage) {
  console.log('Console message:', message);
}

export function getConsoleHistory(devToolsClient: DevToolsClient): Promise<ConsoleMessage[]> {
  return devToolsClient.getConsoleLogs();
}

// Function to clear the console
export function clearConsole() {
    console.clear();
}

// Function to log an error message
export function logError(message: string) {
    console.error(`[Console Error] ${message}`);
}