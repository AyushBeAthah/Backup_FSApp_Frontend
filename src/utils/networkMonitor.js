// src/utils/networkMonitor.js

import NetInfo from '@react-native-community/netinfo';
import { processQueue } from './queueProcessor';
import { processLogQueue } from './logger';

export const setupNetworkMonitoring = () => {
  return NetInfo.addEventListener(state => {
    if (state.isConnected) {
      // Process both task queue and log queue when network is available
      processQueue();
      processLogQueue();
    }
  });
};