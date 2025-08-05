import { DevToolsClient, NetworkRequest, NetworkResponse } from '../devtools/client';

export function setupNetworkHandlers(
  devToolsClient: DevToolsClient, 
  notificationCallback: (data: any) => void
) {
  // Network handlers are already set up in the DevToolsClient
  // This function can be used for additional network-specific processing
  console.log('Network handlers set up');
}

export function handleNetworkRequest(request: NetworkRequest) {
  console.log('Network request:', request);
}

export function handleNetworkResponse(response: NetworkResponse) {
  console.log('Network response:', response);
}

export function getNetworkActivity(devToolsClient: DevToolsClient) {
  return devToolsClient.getNetworkActivity();
}