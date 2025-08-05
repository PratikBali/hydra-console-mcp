export interface ProtocolMessage {
    id: number;
    method?: string;
    params?: any;
    result?: any;
    error?: {
        code: number;
        message: string;
        data?: any;
    };
}

export interface CommandDefinition {
    name: string;
    parameters: string[];
    returnType: string;
}

export const protocol: CommandDefinition[] = [
    {
        name: 'Page.navigate',
        parameters: ['url'],
        returnType: 'NavigationResponse',
    },
    {
        name: 'Network.requestWillBeSent',
        parameters: ['requestId', 'url', 'method', 'headers'],
        returnType: 'void',
    },
    {
        name: 'Console.messageAdded',
        parameters: ['message'],
        returnType: 'void',
    },
    {
        name: 'Runtime.evaluate',
        parameters: ['expression', 'contextId'],
        returnType: 'EvaluationResult',
    },
];

// Define protocol events namespace
export namespace Protocol {
    export namespace Events {
        export const ConsoleMessageAdded = 'Console.messageAdded';
        export const NetworkRequestWillBeSent = 'Network.requestWillBeSent';
        export const RuntimeExceptionThrown = 'Runtime.exceptionThrown';
        export const RuntimeConsoleAPICalled = 'Runtime.consoleAPICalled';
        export const NetworkResponseReceived = 'Network.responseReceived';
        export const SomeEvent = 'Some.event'; // Placeholder for inspector
    }
}