import { EventEmitter } from 'events';
import { Protocol } from './protocol';

class Inspector {
    private eventEmitter: EventEmitter;
    private isActive: boolean;

    constructor() {
        this.eventEmitter = new EventEmitter();
        this.isActive = false;
    }

    public start() {
        if (this.isActive) {
            throw new Error('Inspector is already running');
        }
        this.isActive = true;
        this.setupEventListeners();
        console.log('Inspector started');
    }

    public stop() {
        if (!this.isActive) {
            throw new Error('Inspector is not running');
        }
        this.isActive = false;
        this.eventEmitter.removeAllListeners();
        console.log('Inspector stopped');
    }

    private setupEventListeners() {
        this.eventEmitter.on(Protocol.Events.SomeEvent, this.handleSomeEvent.bind(this));
        // Add more event listeners as needed
    }

    private handleSomeEvent(data: any) {
        // Handle the event data
        console.log('Handling some event:', data);
    }
}

export const inspector = new Inspector();