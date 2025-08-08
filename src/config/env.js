import {
  BACKEND_URL,
  API_BASE_URL,
  GMAIL_CLIENT_ID,
  GMAIL_REDIRECT_URI,
  OUTLOOK_CLIENT_ID,
  OUTLOOK_REDIRECT_URI
} from '@env';

// Debug: Log environment variables to verify they're loading
console.log('Environment variables loaded:', {
  BACKEND_URL: 'https://task.beathah.com',
  API_BASE_URL,
  GMAIL_CLIENT_ID: GMAIL_CLIENT_ID ? '***' : undefined,
  GMAIL_REDIRECT_URI,
  OUTLOOK_CLIENT_ID: OUTLOOK_CLIENT_ID ? '***' : undefined,
  OUTLOOK_REDIRECT_URI
});

// Use BACKEND_URL as the single source of truth
const baseUrl = BACKEND_URL || 'https://task.beathah.com';

export const config = {
  backend: {
    url: baseUrl,
    graphqlEndpoint: `${baseUrl}/graphql`,
    socketUrl: baseUrl,
    apiBaseUrl: `${baseUrl}/api`
  },
  oauth: {
    gmail: {
      clientId: GMAIL_CLIENT_ID || '970969444931-jjs5d4svaahb15repngbfcunf1d40241.apps.googleusercontent.com',
      redirectUri: GMAIL_REDIRECT_URI || 'https://task.beathah.com/auth/google/callback'
    },
    outlook: {
      clientId: OUTLOOK_CLIENT_ID || '0660be63-e8eb-4c2c-9705-a9a411ffeed5',
      redirectUri: OUTLOOK_REDIRECT_URI || 'myapp://auth'
    }
  }
};

export default config; 