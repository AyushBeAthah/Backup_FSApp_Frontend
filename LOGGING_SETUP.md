# Frontend Logging System Setup

This document explains how to use the comprehensive logging system implemented in your React Native app.

## 🎯 Overview

The logging system provides:
- ✅ Global error catching (JS errors, React errors, API errors)
- ✅ Backend integration (sends logs to your Winston backend)
- ✅ Offline support (queues logs when offline)
- ✅ Works in dev, release, and production builds
- ✅ No 3rd party dependencies
- ✅ User context and device info included

## 📁 Files Created

1. **`src/utils/logger.js`** - Main logging utility
2. **`src/utils/globalErrorHandler.js`** - Global error handlers
3. **`src/utils/withErrorLogging.js`** - HOC for component error logging
4. **Updated `App.jsx`** - Integrated logging system
5. **Updated `src/utils/networkMonitor.js`** - Processes queued logs

## 🔧 Backend Setup Required

Make sure your backend has a `/log` endpoint that accepts POST requests with this structure:

```javascript
{
  "level": "error|warn|info|debug",
  "message": "Error description",
  "stack": "Error stack trace",
  "extra": {
    "source": "api|screen|navigation|global",
    "deviceInfo": { ... },
    "userContext": { ... },
    "appVersion": "1.0.0",
    "environment": "development|production"
  }
}
```

## 🚀 How to Use

### 1. Basic Logging in Components

```javascript
import { logError, logInfo, logWarn, logDebug } from '../utils/logger';

// Error logging
logError('Something went wrong', error, { userId: 123 }, 'api');

// Info logging
logInfo('User logged in', { userId: 123, timestamp: new Date() }, 'auth');

// Warning logging
logWarn('Network is slow', { responseTime: 5000 }, 'network');

// Debug logging
logDebug('Component rendered', { props }, 'component');
```

### 2. API Error Logging

```javascript
import { logApiError } from '../utils/logger';

try {
  const response = await fetch('/api/data');
  const data = await response.json();
} catch (error) {
  logApiError('FETCH_DATA', error, { url: '/api/data' });
}
```

### 3. Screen Error Logging

```javascript
import { useErrorLogging } from '../utils/withErrorLogging';

const MyScreen = () => {
  const { logError } = useErrorLogging('MyScreen');
  
  const handleAction = async () => {
    try {
      // Your code here
    } catch (error) {
      logError(error, { action: 'handleAction' });
    }
  };
};
```

### 4. Wrap Components with Error Logging

```javascript
import { withErrorLogging } from '../utils/withErrorLogging';

const MyComponent = (props) => {
  // Your component code
};

export default withErrorLogging(MyComponent, 'MyComponent');
```

### 5. Async Function Wrapper

```javascript
import { withAsyncErrorLogging } from '../utils/withErrorLogging';

const fetchData = async (id) => {
  const response = await fetch(`/api/data/${id}`);
  return response.json();
};

const safeFetchData = withAsyncErrorLogging(fetchData, 'MyScreen', 'fetchData');
```

## 📊 Log Levels

- **ERROR**: Critical errors that break functionality
- **WARN**: Issues that don't break functionality but need attention
- **INFO**: Important events (login, navigation, etc.)
- **DEBUG**: Detailed information for debugging

## 🔍 What Gets Logged

### Device Information
- Platform (iOS/Android)
- OS Version
- Device type (phone/tablet)
- Timestamp

### User Context
- User ID (if logged in)
- User email (if available)
- Authentication status

### Error Context
- Error message and stack trace
- Source of the error (api, screen, navigation, etc.)
- Additional metadata

## 🌐 Offline Support

When the app is offline:
1. Logs are queued locally (max 100 logs)
2. When network returns, queued logs are sent to backend
3. No logs are lost during offline periods

## 🛠️ Integration Examples

### Example 1: Login Screen
```javascript
const handleLogin = async () => {
  try {
    logInfo('Login attempt', { email }, 'auth');
    const result = await loginAPI(email, password);
    logInfo('Login successful', { userId: result.id }, 'auth');
  } catch (error) {
    logApiError('LOGIN_API', error, { email });
  }
};
```

### Example 2: Navigation Error
```javascript
const handleNavigation = () => {
  try {
    navigation.navigate('Screen');
  } catch (error) {
    logNavigationError('CurrentScreen', 'TargetScreen', error);
  }
};
```

### Example 3: Component Error
```javascript
const MyComponent = () => {
  const { logError } = useErrorLogging('MyComponent');
  
  useEffect(() => {
    try {
      // Risky operation
    } catch (error) {
      logError(error, { hook: 'useEffect' });
    }
  }, []);
};
```

## 🔧 Configuration

### Environment Variables
Make sure your `src/config/env.js` has the backend URL:

```javascript
export const config = {
  backend: {
    url: BACKEND_URL || 'http://your-backend.com',
    // ... other config
  }
};
```

### Log Queue Size
You can modify the queue size in `src/utils/logger.js`:

```javascript
const MAX_QUEUE_SIZE = 100; // Change this value
```

## 📱 Testing

### Development
- Logs appear in console AND are sent to backend
- Use `console.log` for quick debugging

### Production
- Logs are only sent to backend (no console spam)
- All errors are automatically caught and logged

## 🚨 Important Notes

1. **No Sensitive Data**: The logger automatically filters sensitive information
2. **Performance**: Logging is asynchronous and doesn't block the UI
3. **Storage**: Queued logs are stored in memory (not persistent)
4. **Network**: Logs are sent over HTTPS to your backend

## 🔍 Viewing Logs

### Backend Logs
Check your Winston logs on the server:
```bash
tail -f logs/frontend-2024-01-15.log
```

### Development Console
In development, logs also appear in the console for easy debugging.

## 🆘 Troubleshooting

### Logs Not Sending
1. Check network connectivity
2. Verify backend `/log` endpoint is working
3. Check backend URL in config

### Too Many Logs
1. Adjust log levels in production
2. Filter logs by source in backend
3. Implement log rotation

### Performance Issues
1. Reduce log frequency
2. Use appropriate log levels
3. Monitor queue size

## 📈 Monitoring

Monitor these metrics:
- Log queue size
- Failed log sends
- Error frequency by source
- User impact of errors

This logging system ensures you'll never miss important errors in production while maintaining good performance and user experience. 