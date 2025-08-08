import { Platform } from 'react-native';
import config from '../config/env';

// Log levels
export const LOG_LEVELS = {
  ERROR: 'error',
  WARN: 'warn',
  INFO: 'info',
  DEBUG: 'debug'
};

// Queue for offline logging
let logQueue = [];
const MAX_QUEUE_SIZE = 100;

// Get device info for better debugging
const getDeviceInfo = () => {
  return {
    platform: Platform.OS,
    version: Platform.Version,
    isTablet: Platform.isPad,
    timestamp: new Date().toISOString(),
  };
};

// Get user context if available
const getUserContext = async () => {
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    const userToken = await AsyncStorage.getItem('userToken');
    const userDataString = await AsyncStorage.getItem('userData');
    
    if (userDataString) {
      const userData = JSON.parse(userDataString);
      return {
        userId: userData.id,
        userEmail: userData.email,
        hasToken: !!userToken
      };
    }
    return { hasToken: !!userToken };
  } catch (error) {
    return { error: 'Failed to get user context' };
  }
};

// Send log to backend
const sendLogToBackend = async (logData) => {
  try {
    const response = await fetch(`${config.backend.url}/log`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(logData),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return true;
  } catch (error) {
    // If backend is unreachable, add to queue
    if (logQueue.length < MAX_QUEUE_SIZE) {
      logQueue.push(logData);
    }
    return false;
  }
};

// Process queued logs when network is available
export const processLogQueue = async () => {
  if (logQueue.length === 0) return;

  const logsToSend = [...logQueue];
  logQueue = [];

  for (const logData of logsToSend) {
    try {
      await sendLogToBackend(logData);
    } catch (error) {
      // Re-add to queue if failed
      if (logQueue.length < MAX_QUEUE_SIZE) {
        logQueue.push(logData);
      }
    }
  }
};

// Main logging function
export const logToBackend = async ({ 
  level = LOG_LEVELS.ERROR, 
  message, 
  stack, 
  extra = {},
  source = 'unknown'
}) => {
  const deviceInfo = getDeviceInfo();
  const userContext = await getUserContext();

  const logData = {
    level,
    message,
    stack,
    extra: {
      ...extra,
      source,
      deviceInfo,
      userContext,
      appVersion: '1.0.0', // You can get this from package.json or app config
      environment: __DEV__ ? 'development' : 'production'
    },
  };

  // Always log to console in development
  if (__DEV__) {
    console.log(`[${level.toUpperCase()}] ${message}`, {
      stack,
      extra: logData.extra
    });
  }

  // Send to backend
  await sendLogToBackend(logData);
};

// Convenience functions for different log levels
export const logError = (message, error, extra = {}, source = 'manual') => {
  return logToBackend({
    level: LOG_LEVELS.ERROR,
    message,
    stack: error?.stack || error?.message || 'No stack trace available',
    extra,
    source
  });
};

export const logWarn = (message, extra = {}, source = 'manual') => {
  return logToBackend({
    level: LOG_LEVELS.WARN,
    message,
    stack: new Error().stack,
    extra,
    source
  });
};

export const logInfo = (message, extra = {}, source = 'manual') => {
  return logToBackend({
    level: LOG_LEVELS.INFO,
    message,
    stack: new Error().stack,
    extra,
    source
  });
};

export const logDebug = (message, extra = {}, source = 'manual') => {
  return logToBackend({
    level: LOG_LEVELS.DEBUG,
    message,
    stack: new Error().stack,
    extra,
    source
  });
};

// API error logging wrapper
export const logApiError = (apiCall, error, extra = {}) => {
  return logError(
    `API Error in ${apiCall}`,
    error,
    {
      ...extra,
      apiCall,
      url: extra.url || 'unknown'
    },
    'api'
  );
};

// Screen/component error logging
export const logScreenError = (screenName, error, extra = {}) => {
  return logError(
    `Screen Error in ${screenName}`,
    error,
    {
      ...extra,
      screenName
    },
    'screen'
  );
};

// Navigation error logging
export const logNavigationError = (fromScreen, toScreen, error, extra = {}) => {
  return logError(
    `Navigation Error from ${fromScreen} to ${toScreen}`,
    error,
    {
      ...extra,
      fromScreen,
      toScreen
    },
    'navigation'
  );
};

export default logToBackend; 