import { io } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import API_CONFIG from '../config/api';
import { store } from '../store';
import { updateQueueItem } from '../store/slices/queueSlice';
import { AppState } from 'react-native';
import config from '../config/env';

let socket = null;
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 5;

// Track app state
let appState = AppState.currentState;

// Handle app state changes
AppState.addEventListener('change', nextAppState => {
  if (appState.match(/inactive|background/) && nextAppState === 'active') {
    // Reconnect socket if it was disconnected
    if (!socket || !socket.connected) {
      initializeSocket();
    }
  }
  appState = nextAppState;
});

export const initializeSocket = async () => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    const userData = JSON.parse(await AsyncStorage.getItem('userData'));
    
    if (!token || !userData) {
      return null;
    }

    // Close existing socket if any
    if (socket) {
      console.log('[Socket] Closing existing socket before re-initializing.');
      socket.close();
      socket = null;
    }

    // Create new socket connection
    socket = io(config.backend.socketUrl, {
      auth: {
        token,
        userId: userData.id
      },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: MAX_RECONNECT_ATTEMPTS,
      reconnectionDelay: 1000,
      timeout: 10000,
      forceNew: true
    });

    // Socket event listeners
    socket.on('connect', () => {
      reconnectAttempts = 0;
      // Resubscribe to all message status updates
      const state = store.getState();
      const queueItems = state.queue.items;
      queueItems.forEach(item => {
        if (item.backendId) {
          subscribeToMessageStatus(item.backendId);
        }
      });
    });

    // Add comprehensive event logging
    socket.onAny((eventName, ...args) => {
      console.log(`[Socket Event] ${eventName}:`, args);
    });

    socket.on('connect_error', (error) => {
      reconnectAttempts++;
      
      if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
        // console.error('[Socket] Max reconnect attempts reached. Closing socket.');
        socket.close();
        socket = null;
      }
    });

    socket.on('disconnect', (reason) => {
      console.warn('[Socket] Disconnected. Reason:', reason);
      if (reason === 'io server disconnect') {
        console.log('[Socket] Server disconnected. Attempting to reconnect...');
        socket.connect();
      }
    });

    socket.on('error', (error) => {
      console.error('[Socket] General error:', error);
    });

    socket.on('ping', () => {
      console.log('[Socket] Ping sent');
    });

    socket.on('pong', (latency) => {
      console.log('[Socket] Pong received, latency:', latency);
    });

    // Handle message status updates with detailed logging
    socket.on('messageStatusUpdate', async (data) => {
      try {
        // Get current queue from Redux
        const state = store.getState();
        const queueItems = state.queue.items;
        // Find the message in the queue
        const messageIndex = queueItems.findIndex(item => 
          item.backendId === data.messageId || item.id === data.clientId
        );
        if (messageIndex !== -1) {
          const updatedMessage = {
            ...queueItems[messageIndex],
            status: data.status,
            timestamp: data.timestamp
          };
          // Update Redux store
          store.dispatch(updateQueueItem(updatedMessage));
          // Update AsyncStorage
          const queueData = await AsyncStorage.getItem('@message_queue');
          if (queueData) {
            const queue = JSON.parse(queueData);
            queue[messageIndex] = updatedMessage;
            await AsyncStorage.setItem('@message_queue', JSON.stringify(queue));
          }
        } else {
          console.warn('[Socket] Message not found in queue:', {
            messageId: data.messageId,
            clientId: data.clientId,
            status: data.status
          });
        }
      } catch (error) {
        console.error('[Socket] Error handling message status update:', {
          error: error.message,
          stack: error.stack,
          data: data
        });
      }
    });

    return socket;
  } catch (error) {
    console.error('[Socket] Error initializing socket:', error);
    return null;
  }
};

export const closeSocket = () => {
  if (socket) {
    socket.close();
    socket = null;
    reconnectAttempts = 0;
  }
};

export const getSocket = () => socket;

export const isSocketConnected = () => {
  return socket && socket.connected;
};

// Function to subscribe to message status updates
export const subscribeToMessageStatus = (messageId) => {
  if (!messageId) {
    console.warn('Cannot subscribe to message status: messageId is undefined');
    return;
  }

  if (socket && socket.connected) {
    socket.emit('subscribeToMessageStatus', messageId);
  } else {
    // Try to reconnect and subscribe
    initializeSocket().then(newSocket => {
      if (newSocket) {
        newSocket.emit('subscribeToMessageStatus', messageId);
      }
    });
  }
};