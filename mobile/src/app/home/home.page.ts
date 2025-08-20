
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RefresherCustomEvent, IonHeader, IonToolbar, IonTitle, IonContent, IonRefresher, IonRefresherContent, IonButton, IonItem, IonLabel, IonCard, IonCardHeader, IonCardContent, IonCardTitle, IonTextarea, IonIcon } from '@ionic/angular/standalone';
import { CapacitorSignalR, TransportType, ConnectionState } from 'capacitor-signalr';
import { addIcons } from 'ionicons';
import { send, person } from 'ionicons/icons';

import { DataService, Message } from '../services/data.service';

export interface ChatMessage {
  id: string;
  user: string;
  message: string;
  timestamp: Date;
  isOwnMessage: boolean;
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [FormsModule, IonHeader, IonToolbar, IonTitle, IonContent, IonRefresher, IonRefresherContent, IonButton, IonItem, IonLabel, IonCard, IonCardHeader, IonCardContent, IonCardTitle, IonTextarea, IonIcon],
})
export class HomePage implements OnInit {
  private data = inject(DataService);
  private cdr = inject(ChangeDetectorRef);
  
  // Make ConnectionState accessible in template
  readonly ConnectionState = ConnectionState;
  
  // Connection state tracking
  connectionState: ConnectionState = ConnectionState.DISCONNECTED;
  connectionId?: string;
  connectionError?: string;
  
  // Chat functionality
  messages: ChatMessage[] = [];
  currentUser: string = 'User' + Math.floor(Math.random() * 1000);
  newMessage: string = '';
  
  constructor() {
    addIcons({ send, person });
  }

  async ngOnInit() {
    await this.setupSignalRConnection();
  }

  private async setupSignalRConnection() {
    try {
      // Clear any previous error
      this.connectionError = undefined;
      
      // Set up event listeners before connecting
      await this.setupEventListeners();
      
      // Attempt to connect
      console.log('Attempting to connect to SignalR hub...');
      const connectionInfo = await CapacitorSignalR.create({
        url: 'http://10.205.111.186:5236/chatHub',
        
        // Logging configuration
        logLevel: 'Information',
        
        // Auto-reconnection
        enableAutoReconnect: true,
        autoReconnectRetryDelays: [0, 2000, 10000, 30000],
        
        // Transport support
        transport: TransportType.ALL,
        
        // Use accessToken to pass authentication and custom data
        accessToken: 'Bearer your-token-here|custom-value-from-mobile',
        
        // Headers are still sent during negotiation but won't be visible in hub
        headers: { 'X-Custom-Header': 'some-value' }
      });
      
      this.connectionId = connectionInfo.connectionId;
      this.connectionState = connectionInfo.state;
      console.log('Connected to SignalR hub:', connectionInfo);
      
      // Subscribe to receive messages from the ChatHub
      await CapacitorSignalR.on({ eventName: 'ReceiveMessage' });
      await CapacitorSignalR.on({ eventName: 'UserConnected' });
      await CapacitorSignalR.on({ eventName: 'UserDisconnected' });
      
      console.log('Subscribed to hub events');
      
    } catch (error) {
      console.error('Failed to connect to SignalR hub:', error);
      this.connectionError = this.getErrorMessage(error);
      this.connectionState = ConnectionState.DISCONNECTED;
    }
  }

  async sendMessage() {
    if (!this.newMessage.trim()) {
      console.log('Message is empty, not sending');
      return;
    }
    
    if (this.connectionState !== ConnectionState.CONNECTED) {
      console.error('Not connected to SignalR hub');
      return;
    }
    
    try {
      console.log('Sending message:', this.newMessage, 'from user:', this.currentUser);
      
      // Add the message locally first (since hub now uses Clients.Others)
      const chatMessage: ChatMessage = {
        id: Date.now().toString(),
        user: this.currentUser,
        message: this.newMessage,
        timestamp: new Date(),
        isOwnMessage: true
      };
      this.messages.push(chatMessage);
      
      // Call the SendMessage method on the ChatHub
      await CapacitorSignalR.invoke({
        methodName: 'SendMessage',
        args: [this.currentUser, this.newMessage]
      });
      
      console.log('Message sent successfully');
      this.newMessage = ''; // Clear the input
      
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  }

  updateUsername() {
    // Allow users to change their username
    const newUser = prompt('Enter your username:', this.currentUser);
    if (newUser && newUser.trim()) {
      this.currentUser = newUser.trim();
    }
  }

  private async setupEventListeners() {
    // Connection state changes
    await CapacitorSignalR.addListener('onConnectionStateChanged', (state: { state: any; }) => {
      console.log('Connection state changed:', state.state);
      this.connectionState = state.state;
      this.cdr.detectChanges();
    });

    // Connection closed
    await CapacitorSignalR.addListener('onClosed', (error: { error: string | undefined; }) => {
      console.log('Connection closed:', error?.error);
      this.connectionState = ConnectionState.DISCONNECTED;
      if (error?.error) {
        this.connectionError = error.error;
      }
      this.cdr.detectChanges();
    });

    // Reconnecting
    await CapacitorSignalR.addListener('onReconnecting', (error: { error: any; }) => {
      console.log('Reconnecting...', error?.error);
      this.connectionState = ConnectionState.RECONNECTING;
      this.cdr.detectChanges();
    });

    // Reconnected
    await CapacitorSignalR.addListener('onReconnected', (info: { connectionId: string | undefined; }) => {
      console.log('Reconnected:', info.connectionId);
      this.connectionId = info.connectionId;
      this.connectionState = ConnectionState.CONNECTED;
      this.connectionError = undefined;
      this.cdr.detectChanges();
    });

    // Message received - This is the key listener for chat messages
    await CapacitorSignalR.addListener('onReceive', (event: { eventName: string; data: any; }) => {
      console.log('Received SignalR event:', event.eventName, event.data);
      
      if (event.eventName === 'ReceiveMessage') {
        this.handleReceiveMessage(event.data);
      } else if (event.eventName === 'UserConnected') {
        this.handleUserConnected(event.data);
      } else if (event.eventName === 'UserDisconnected') {
        this.handleUserDisconnected(event.data);
      }
      
      // Trigger change detection after handling any received event
      this.cdr.detectChanges();
    });
  }

  private handleReceiveMessage(data: any) {
    console.log('Handling received message:', data);
    
    // Data should be an array [user, message] from the ChatHub
    if (Array.isArray(data) && data.length >= 2) {
      const [user, message] = data;
      const chatMessage: ChatMessage = {
        id: Date.now().toString(),
        user: user,
        message: message,
        timestamp: new Date(),
        isOwnMessage: user === this.currentUser
      };
      
      this.messages.push(chatMessage);
      console.log('Added message to list:', chatMessage);
    }
  }

  private handleUserConnected(data: any) {
    console.log('User connected:', data);
    // Handle user connection if needed
  }

  private handleUserDisconnected(data: any) {
    console.log('User disconnected:', data);
    // Handle user disconnection if needed
  }

  private getErrorMessage(error: any): string {
    if (error?.message) {
      if (error.message.includes('ERR_CONNECTION_REFUSED') || error.message.includes('Failed to fetch')) {
        return 'SignalR server is not running or not accessible at http://localhost:5236/chatHub';
      }
      return error.message;
    }
    return 'Unknown connection error';
  }

  async reconnect() {
    await this.setupSignalRConnection();
  }

  async disconnect() {
    try {
      await CapacitorSignalR.disconnect();
      this.connectionState = ConnectionState.DISCONNECTED;
      this.connectionId = undefined;
      this.connectionError = undefined;
      console.log('Disconnected from SignalR hub');
    } catch (error) {
      console.error('Error disconnecting:', error);
    }
  }

  getConnectionStateText(): string {
    switch (this.connectionState) {
      case ConnectionState.CONNECTED:
        return 'Connected';
      case ConnectionState.CONNECTING:
        return 'Connecting...';
      case ConnectionState.DISCONNECTING:
        return 'Disconnecting...';
      case ConnectionState.RECONNECTING:
        return 'Reconnecting...';
      case ConnectionState.DISCONNECTED:
      default:
        return 'Disconnected';
    }
  }

  getConnectionStateColor(): string {
    switch (this.connectionState) {
      case ConnectionState.CONNECTED:
        return 'green';
      case ConnectionState.CONNECTING:
      case ConnectionState.RECONNECTING:
        return 'orange';
      case ConnectionState.DISCONNECTING:
      case ConnectionState.DISCONNECTED:
      default:
        return 'red';
    }
  }

  onKeyDown(event: KeyboardEvent) {
    // Send message on Enter
    if (event.key === 'Enter') {
      event.preventDefault();
      this.sendMessage();
    }
  }

  refresh(ev: any) {
    setTimeout(() => {
      (ev as RefresherCustomEvent).detail.complete();
    }, 3000);
  }

  getMessages(): Message[] {
    return this.data.getMessages();
  }
}
