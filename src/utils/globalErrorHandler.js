import { LogBox } from 'react-native';
import { logError, logScreenError, logNavigationError } from './logger';

// Global error handler for unhandled JavaScript errors
const setupGlobalErrorHandler = () => {
  if (!__DEV__) {
    // Ignore warnings in production
    LogBox.ignoreAllLogs();
  }

  // Handle JavaScript errors
  const originalErrorHandler = ErrorUtils.getGlobalHandler();
  
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    // Log the error
    logError(
      `Global JavaScript Error: ${error.message}`,
      error,
      {
        isFatal,
        errorType: 'javascript',
        timestamp: new Date().toISOString()
      },
      'globalErrorHandler'
    );

    // Call the original handler to maintain default behavior
    if (originalErrorHandler) {
      originalErrorHandler(error, isFatal);
    }
  });
};

// Handle React Native promise rejections
const setupPromiseRejectionHandler = () => {
  const originalHandler = global.__onUnhandledRejection;
  
  global.__onUnhandledRejection = (id, error) => {
    logError(
      `Unhandled Promise Rejection: ${error?.message || 'Unknown error'}`,
      error,
      {
        rejectionId: id,
        errorType: 'promise_rejection',
        timestamp: new Date().toISOString()
      },
      'promiseRejectionHandler'
    );

    // Call original handler if it exists
    if (originalHandler) {
      originalHandler(id, error);
    }
  };
};

// Handle React Native bridge errors
const setupBridgeErrorHandler = () => {
  if (global.__fbBatchedBridge) {
    const originalCallFunctionReturnFlushedQueue = global.__fbBatchedBridge.callFunctionReturnFlushedQueue;
    
    global.__fbBatchedBridge.callFunctionReturnFlushedQueue = function() {
      try {
        return originalCallFunctionReturnFlushedQueue.apply(this, arguments);
      } catch (error) {
        logError(
          `React Native Bridge Error: ${error.message}`,
          error,
          {
            errorType: 'bridge_error',
            timestamp: new Date().toISOString()
          },
          'bridgeErrorHandler'
        );
        throw error;
      }
    };
  }
};

// Setup all error handlers
export const setupErrorHandlers = () => {
  setupGlobalErrorHandler();
  setupPromiseRejectionHandler();
  setupBridgeErrorHandler();
  
  if (__DEV__) {
    console.log('🔧 Error handlers initialized');
  }
};

// Error boundary for React components
export class ErrorBoundary {
  constructor() {
    this.hasError = false;
  }

  static getDerivedStateFromError(error) {
    logError(
      'React Error Boundary caught an error',
      error,
      {
        errorType: 'react_error_boundary',
        timestamp: new Date().toISOString()
      },
      'errorBoundary'
    );
    
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    logError(
      'React Error Boundary componentDidCatch',
      error,
      {
        errorInfo,
        errorType: 'react_error_boundary',
        timestamp: new Date().toISOString()
      },
      'errorBoundary'
    );
  }
}

export default setupErrorHandlers; 