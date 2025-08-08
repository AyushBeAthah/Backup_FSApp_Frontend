import React from 'react';
import { logScreenError } from './logger';

// Higher-order component to wrap screens with error logging
export const withErrorLogging = (WrappedComponent, screenName) => {
  return class ErrorLoggedComponent extends React.Component {
    constructor(props) {
      super(props);
      this.state = { hasError: false };
    }

    static getDerivedStateFromError(error) {
      logScreenError(screenName, error, {
        props: this.props,
        timestamp: new Date().toISOString()
      });
      return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
      logScreenError(screenName, error, {
        errorInfo,
        props: this.props,
        timestamp: new Date().toISOString()
      });
    }

    render() {
      if (this.state.hasError) {
        // You can render a custom error UI here
        return (
          <WrappedComponent 
            {...this.props} 
            error={this.state.hasError}
          />
        );
      }

      return <WrappedComponent {...this.props} />;
    }
  };
};

// Hook for functional components to log errors
export const useErrorLogging = (screenName) => {
  const logError = React.useCallback((error, extra = {}) => {
    logScreenError(screenName, error, {
      ...extra,
      timestamp: new Date().toISOString()
    });
  }, [screenName]);

  return { logError };
};

// Wrapper for async operations with error logging
export const withAsyncErrorLogging = (asyncFunction, screenName, operationName) => {
  return async (...args) => {
    try {
      return await asyncFunction(...args);
    } catch (error) {
      logScreenError(screenName, error, {
        operationName,
        args: args.map(arg => typeof arg === 'object' ? '[Object]' : String(arg)),
        timestamp: new Date().toISOString()
      });
      throw error;
    }
  };
};

export default withErrorLogging; 