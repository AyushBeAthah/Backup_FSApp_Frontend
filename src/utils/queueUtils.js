// src/utils/queueUtils.js

import AsyncStorage from '@react-native-async-storage/async-storage';
import { store } from '../store';
import { addQueueItem, updateQueueItem, setItems } from '../store/slices/queueSlice';
import { processQueue } from './queueProcessor';
import NetInfo from '@react-native-community/netinfo';

const QUEUE_STORAGE_KEY = '@message_queue';

// Helper function to generate a unique ID
const generateId = () => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

export const addToQueue = async (message) => {
  try {
    // Get current queue from AsyncStorage
    const queueData = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
    const queue = queueData ? JSON.parse(queueData) : [];

    // Check for duplicate: same type, content, and timestamp within 5 seconds
    const now = new Date(message.timestamp || new Date().toISOString());
    const isDuplicate = queue.some(item => {
      if (item.type !== message.type) return false;
      if (item.content !== message.content) return false;
      const itemTime = new Date(item.timestamp || item.originalTimestamp);
      return Math.abs(now - itemTime) < 5000; // 5 seconds window
    });
    if (isDuplicate) {
      console.warn('Duplicate message detected, skipping addToQueue:', message);
      return null;
    }

    // Generate local ID first
    const localId = generateId();
    // Create a new message object to avoid proxy issues
    const newMessage = {
      id: localId, // local ID
      backendId: null, // will be set when message is sent to backend
      type: message.type,
      content: message.content,
      status: message.status || 0,
      timestamp: message.timestamp || new Date().toISOString(),
      originalTimestamp: message.timestamp || new Date().toISOString() // Store original timestamp
    };

    // Add to both Redux and AsyncStorage
    store.dispatch(addQueueItem(newMessage));
    queue.push(newMessage);
    // Save to AsyncStorage
    await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
    processQueue();

    // Check internet connectivity and process queue if connected
    // const netInfo = await NetInfo.fetch();
    // if (netInfo.isConnected) {
    //   // Add a small delay to ensure the message is properly saved
    //   setTimeout(() => {
    //     processQueue();
    //   }, 500);
    // } else {
    //   console.log('No internet connection, queue will be processed when connection is restored');
    // }
    // Only log if offline
    const netInfo = await NetInfo.fetch();
    if (!netInfo.isConnected) {
      console.log('No internet connection, queue will be processed when connection is restored');
    }
    return newMessage;
  } catch (error) {
    console.error('Error adding to queue:', error);
    throw error;
  }
};

export const updateQueueItemStatus = async (messageId, status, updatedMessage = null) => {
  try {    
    const queueData = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
    const queue = queueData ? JSON.parse(queueData) : [];
    
    const updatedQueue = queue.map(item => {
      if (item.id === messageId) {
        // Create a new item object to avoid proxy issues
        const updatedItem = updatedMessage || {
          ...item,
          status
        };
        // Update Redux state
        store.dispatch(updateQueueItem(updatedItem));
        return updatedItem;
      }
      return item;
    });
    
    await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(updatedQueue));
  } catch (error) {
    console.error('Error updating queue status:', error);
    throw error;
  }
};

export const getQueue = async () => {
  try {
    const queueData = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
    const queue = queueData ? JSON.parse(queueData) : [];
        
    // Sync Redux state with AsyncStorage
    const state = store.getState();

    
    // Only sync if AsyncStorage has items and Redux is empty
    if (queue.length > 0 && state.queue.items.length === 0) {
      store.dispatch(setItems(queue));
    } else if (state.queue.items.length > 0 && queue.length === 0) {
      // If Redux has items but AsyncStorage is empty, sync AsyncStorage with Redux
      await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(state.queue.items));
      return state.queue.items;
    }
    
    return queue;
  } catch (error) {
    console.error('Error getting queue:', error);
    return [];
  }
};

export const clearQueue = async () => {
  try {
    await AsyncStorage.removeItem(QUEUE_STORAGE_KEY);
    store.dispatch({ type: 'queue/clearQueue' });
  } catch (error) {
    console.error('Error clearing queue:', error);
    throw error;
  }
};