// src/utils/queueProcessor.js

import { store } from '../store';
import { updateQueueItem } from '../store/slices/queueSlice';
import axios from 'axios';
import API_CONFIG from '../config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getQueue, updateQueueItemStatus } from './queueUtils';
import NetInfo from '@react-native-community/netinfo';
import { getSocket, subscribeToMessageStatus } from './socket';
import client from '../config/apollo';
import { gql } from '@apollo/client';

// Add processing lock
let isProcessing = false;
let networkListener = null;
let processedClientIds = new Set(); // Track processed clientIds

// Setup network monitoring
export const setupNetworkMonitoring = () => {
  if (networkListener) {
    networkListener();
  }
  
  networkListener = NetInfo.addEventListener(async state => {
    if (state.isConnected) {
      // Wait for 1 second to allow network stack to stabilize
      await new Promise(resolve => setTimeout(resolve, 1000));
      let socket = getSocket();
      if (!socket || !socket.connected) {
        try {
          socket = await require('./socket').initializeSocket();
          if (socket && socket.connected) {
            processQueue();
          } else {
            setTimeout(async () => {
              const retrySocket = getSocket();
              if (retrySocket && retrySocket.connected) {
                processQueue();
              } else {
                console.log('[NetInfo] Socket still not connected after retry. Queue will be processed when socket connects.');
              }
            }, 2000);
          }
        } catch (err) {
          console.error('[NetInfo] Error initializing socket after network reconnect:', err);
        }
      } else {
        console.log('[NetInfo] Socket already connected. Processing queue...');
        processQueue();
      }
    } else {
      console.log('[NetInfo] Network is disconnected.');
    }
  });
};

// Cleanup network monitoring
export const cleanupNetworkMonitoring = () => {
  if (networkListener) {
    networkListener();
    networkListener = null;
  }
};

// Utility function to delete specific item from AsyncStorage
export const deleteAsyncStorageItem = async (key) => {
  try {
    await AsyncStorage.removeItem(key);
  } catch (error) {
    console.error('Error deleting item from AsyncStorage:', error);
  }
};

// Utility function to clear all AsyncStorage data
export const clearAllAsyncStorage = async () => {
  try {
    await AsyncStorage.clear();
  } catch (error) {
    console.error('Error clearing AsyncStorage:', error);
  }
};

export const processQueue = async () => {
  // Set lock immediately to prevent concurrent runs
  if (isProcessing) {
    return;
  }
  isProcessing = true;
  try {
    // Check internet connectivity first
    const netInfo = await NetInfo.fetch();
    if (!netInfo.isConnected) {
      isProcessing = false;
      return;
    }

    // Check socket connection
    const socket = getSocket();
    if (!socket || !socket.connected) {
      // Wait for 2 seconds and retry
      await new Promise(resolve => setTimeout(resolve, 2000));
      const retrySocket = getSocket();
      if (!retrySocket || !retrySocket.connected) {
        isProcessing = false;
        return;
      }
    }

    
    // Get queue from AsyncStorage first
    const queueItems = await getQueue();
    
    if (!queueItems || queueItems.length === 0) {
      return;
    }
    
    // Filter pending messages (status 0) and sort by original timestamp to ensure FIFO
    const pendingMessages = queueItems
      .filter(msg => msg && msg.id && msg.status === 0)
      .sort((a, b) => new Date(a.originalTimestamp || a.timestamp) - new Date(b.originalTimestamp || b.timestamp));
    

    if (pendingMessages.length === 0) {
      return;
    }

    // Process messages one by one
    for (const message of pendingMessages) {
      try {
        // Check if this clientId has already been processed
        if (processedClientIds.has(message.id)) {
          continue;
        }

        // Double check socket connection before each message
        const currentSocket = getSocket();
        if (!currentSocket || !currentSocket.connected) {
          break;
        }

        // Double check if message is still pending (status 0)
        const currentQueue = await getQueue();
        const currentMessage = currentQueue.find(item => item.id === message.id);
        
        if (!currentMessage || currentMessage.status !== 0) {
          continue;
        }

      
        
        // Create a new message object to avoid proxy issues
        const updatedMessage = {
          ...message,
          status: 1
        };

        // Update status to processing (1) in both Redux and AsyncStorage
        store.dispatch(updateQueueItem(updatedMessage));
        await updateQueueItemStatus(message.id, 1);

        // Process the message
        if (message.type === 'audio') {
          await processAudioMessage(message);
        } else if (message.type === 'text') {
          await processTextMessage(message);
        } else if (message.type === 'image') {
          await processImageMessage(message);
        }

        // Add to processed set
        processedClientIds.add(message.id);
        
        // Wait a bit before processing next message to ensure proper sequencing
        await new Promise(resolve => setTimeout(resolve, 1000));
        
      } catch (error) {
        // Update message status to failed (4) for retry
        const failedMessage = {
          ...message,
          status: 4
        };
        store.dispatch(updateQueueItem(failedMessage));
        await updateQueueItemStatus(message.id, 4);
      }
    }
  } catch (error) {
    console.error('Error in queue processing:', error);
  } finally {
    isProcessing = false;
  }
};

// Clear processed clientIds periodically (e.g., every hour)
setInterval(() => {
  processedClientIds.clear();
}, 3600000); // 1 hour in milliseconds

// Replace processAudioMessage
const processAudioMessage = async (message) => {
  try {
    // Upload to Cloudinary
    const cloudinaryUrl = await uploadToCloudinary(message.content);
    const token = await AsyncStorage.getItem('userToken');
    const userData = JSON.parse(await AsyncStorage.getItem('userData'));
    if (!token || !userData) {
      throw new Error('Authentication data not found');
    }
    const ADD_TO_MESSAGE_QUEUE = gql`
      mutation AddToMessageQueue($input: AddToMessageQueueInput!) {
        addToMessageQueue(input: $input) {
          id
          clientId
          userId
          type
          content
          audioUrl
          status
          timestamp
        }
      }
    `;
    const variables = {
      input: {
        userId: userData.id,
        type: 'audio',
        content: message.content,
        clientId: message.id,
        status: 1,
        timestamp: message.originalTimestamp || message.timestamp,
        audioUrl: cloudinaryUrl,
      }
    };
    const { data } = await client.mutate({
      mutation: ADD_TO_MESSAGE_QUEUE,
      variables,
    });
    const backendMessage = data.addToMessageQueue;
    const updatedMessage = {
      ...message,
      backendId: backendMessage.id,
      status: 1
    };
    store.dispatch(updateQueueItem(updatedMessage));
    await updateQueueItemStatus(message.id, 1, updatedMessage);
    subscribeToMessageStatus(backendMessage.id);
  } catch (error) {
    console.error('Error processing audio message:', error);
    throw error;
  }
};

// Replace processTextMessage
const processTextMessage = async (message) => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    const userData = JSON.parse(await AsyncStorage.getItem('userData'));
    if (!token || !userData) {
      throw new Error('Authentication data not found');
    }
    const ADD_TO_MESSAGE_QUEUE = gql`
      mutation AddToMessageQueue($input: AddToMessageQueueInput!) {
        addToMessageQueue(input: $input) {
          id
          clientId
          userId
          type
          content
          audioUrl
          status
          timestamp
        }
      }
    `;
    const variables = {
      input: {
        userId: userData.id,
        type: 'text',
        content: message.content,
        clientId: message.id,
        status: 1,
        timestamp: message.originalTimestamp || message.timestamp,
      }
    };
    const { data } = await client.mutate({
      mutation: ADD_TO_MESSAGE_QUEUE,
      variables,
    });
    const backendMessage = data.addToMessageQueue;
    const updatedMessage = {
      ...message,
      backendId: backendMessage.id,
      status: 1
    };
    store.dispatch(updateQueueItem(updatedMessage));
    await updateQueueItemStatus(message.id, 1, updatedMessage);
    subscribeToMessageStatus(backendMessage.id);
  } catch (error) {
    console.error('Error processing text message:', error);
    throw error;
  }
};

// Add after processTextMessage
const processImageMessage = async (message) => {
  try {
    let imageUrl = message.content;
    // If the content is not a URL, upload to Cloudinary
    if (!/^https?:\/\//.test(imageUrl)) {
      imageUrl = await uploadImageToCloudinary(message.content);
    }
    const token = await AsyncStorage.getItem('userToken');
    const userData = JSON.parse(await AsyncStorage.getItem('userData'));
    if (!token || !userData) {
      throw new Error('Authentication data not found');
    }
    const ADD_TO_MESSAGE_QUEUE = gql`
      mutation AddToMessageQueue($input: AddToMessageQueueInput!) {
        addToMessageQueue(input: $input) {
          id
          clientId
          userId
          type
          content
          imageUrl
          status
          timestamp
        }
      }
    `;
    const variables = {
      input: {
        userId: userData.id,
        type: 'image',
        content: message.content, // original content for reference
        clientId: message.id,
        status: 1,
        timestamp: message.originalTimestamp || message.timestamp,
        imageUrl: imageUrl,
      }
    };
    const { data } = await client.mutate({
      mutation: ADD_TO_MESSAGE_QUEUE,
      variables,
    });
    const backendMessage = data.addToMessageQueue;
    const updatedMessage = {
      ...message,
      backendId: backendMessage.id,
      status: 1
    };
    store.dispatch(updateQueueItem(updatedMessage));
    await updateQueueItemStatus(message.id, 1, updatedMessage);
    subscribeToMessageStatus(backendMessage.id);
  } catch (error) {
    console.error('Error processing image message:', error);
    throw error;
  }
};

// Helper function to upload to Cloudinary
const uploadToCloudinary = async (audioFile) => {
  try {
    
    // Validate file path
    if (!audioFile || typeof audioFile !== 'string') {
      throw new Error('Invalid audio file path');
    }

    const formData = new FormData();
    formData.append('file', {
      uri: audioFile,
      type: 'audio/x-m4a',
      name: 'audio.m4a'
    });
    formData.append('upload_preset', 'unsigned_preset');
    formData.append('resource_type', 'auto');

    const response = await axios.post(
      'https://api.cloudinary.com/v1_1/ddqihctud/upload',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Accept': 'application/json'
        }
      }
    );

    if (!response.data || !response.data.secure_url) {
      throw new Error('Invalid response from Cloudinary');
    }

    return response.data.secure_url;
  } catch (error) {
    console.error('Cloudinary upload error details:', {
      message: error.message,
      response: error.response?.data,
      status: error.response?.status
    });
    throw error;
  }
};

// Helper function to upload image to Cloudinary
const uploadImageToCloudinary = async (imageFile) => {
  try {
    if (!imageFile || typeof imageFile !== 'string') {
      throw new Error('Invalid image file path');
    }
    const formData = new FormData();
    formData.append('file', {
      uri: imageFile,
      type: 'image/jpeg', // or detect type if needed
      name: 'image.jpg'
    });
    formData.append('upload_preset', 'unsigned_preset');
    formData.append('resource_type', 'image');
    const response = await axios.post(
      'https://api.cloudinary.com/v1_1/ddqihctud/image/upload',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Accept': 'application/json'
        }
      }
    );
    if (!response.data || !response.data.secure_url) {
      throw new Error('Invalid response from Cloudinary');
    }
    return response.data.secure_url;
  } catch (error) {
    console.error('Cloudinary image upload error details:', {
      message: error.message,
      response: error.response?.data,
      status: error.response?.status
    });
    throw error;
  }
};

