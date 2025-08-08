import React, { useEffect, useState } from 'react'
import { setupNetworkMonitoring } from './src/utils/networkMonitor';
import { setupErrorHandlers } from './src/utils/globalErrorHandler';
import { logInfo, logError } from './src/utils/logger';
import SplashScreen from './src/screens/SplashScreen'
import Onboarding01 from './src/screens/Onboarding01'
import Onboarding02 from './src/screens/Onboarding02'
import Onboarding03 from './src/screens/Onboarding03'
import WelcomeScreen from './src/screens/WelcomeScreen'
import Search from './src/screens/Search'
import Home from './src/screens/Home'
import LoginScreen from './src/screens/LoginScreen'
import SignupScreen from './src/screens/SignupScreen'
import OtpVerificationScreen from './src/screens/OtpVerificationScreen'
import InviteCodeScreen from './src/screens/InviteCodeScreen'
import PostAuthInviteScreen from './src/screens/PostAuthInviteScreen'
import UserQuestionnaire from './src/screens/UserQuestionnaire'
import WaitlistScreen from './src/screens/WaitlistScreen'
import AllIncompleteTasks from './src/screens/AllIncompleteTasks'
import CompletedTasks from './src/screens/CompletedTasks'
import AllTasks from './src/screens/AllTasks'
import ProjectScreen from './src/screens/ProjectScreen'
import ProjectDetailsScreen from './src/screens/ProjectDetailsScreen'
import SubtaskDetails from './src/screens/SubtaskDetails'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { NavigationContainer } from '@react-navigation/native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import Integrations from './src/screens/Integrations'
import Profile from './src/screens/Profile'
import { Provider } from 'react-redux'
import { PersistGate } from 'redux-persist/integration/react'
import { store, persistor } from './src/store'
import { ApolloProvider } from '@apollo/client';
import client from './src/config/apollo';
import { Linking } from 'react-native';
import Mails from './src/screens/Mails'
import config from './src/config/env';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

const Stack = createNativeStackNavigator();

const StackNavigator = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [userToken, setUserToken] = useState(null);
  const [hasInviteCode, setHasInviteCode] = useState(null);
  const [questionnaireCompleted, setQuestionnaireCompleted] = useState(null);
  const [initialRoute, setInitialRoute] = useState("SplashScreen");

  useEffect(() => {
    // Check for token and invite code status on app start
    const checkAuthState = async () => {
      try {
        const token = await AsyncStorage.getItem('userToken');
        const inviteCodeStatus = await AsyncStorage.getItem('hasInviteCode');
        const questionnaireStatus = await AsyncStorage.getItem('questionnaireCompleted');
        setUserToken(token);
        setHasInviteCode(inviteCodeStatus ? JSON.parse(inviteCodeStatus) : null);
        setQuestionnaireCompleted(questionnaireStatus === 'true');

        if (token) {
          // Try to get user data to check invite status
          try {
            const userDataString = await AsyncStorage.getItem('userData');
            if (userDataString) {
              const userData = JSON.parse(userDataString);
              console.log('App.jsx - userData inviteStatus:', userData.inviteStatus);
              
              if (userData.inviteStatus === 'invite_verified') {
                // User has verified invite code, go directly to Search screen
                setInitialRoute("Search");
              } else if (userData.inviteStatus === 'no_invite') {
                setInitialRoute("Waitlist"); // User has no invite code
              } else {
                setInitialRoute("PostAuthInvite"); // User needs to answer invite question
              }
            } else {
                          // Fallback to hasInviteCode if userData not available
            if (inviteCodeStatus === 'true') {
              // User has invite code, go directly to Search screen
              setInitialRoute("Search");
            } else if (inviteCodeStatus === 'false') {
              setInitialRoute("Waitlist");
            } else {
              setInitialRoute("PostAuthInvite");
            }
            }
          } catch (error) {
            console.error('Error getting user data:', error);
            // Fallback to hasInviteCode
            if (inviteCodeStatus === 'true') {
              // User has invite code, go directly to Search screen
              setInitialRoute("Search");
            } else if (inviteCodeStatus === 'false') {
              setInitialRoute("Waitlist");
            } else {
              setInitialRoute("PostAuthInvite");
            }
          }
        }
      } catch (error) {
        console.error('Error checking auth state:', error);
      } finally {
        setIsLoading(false);
      }
    };

    checkAuthState();
  }, []);

  if (isLoading) {
    return null; // Or a loading screen
  }
  
  console.log('App.jsx - userToken:', userToken);
  console.log('App.jsx - hasInviteCode:', hasInviteCode);
  console.log('App.jsx - initialRoute:', initialRoute);

  // Always start with SplashScreen
  const getInitialRoute = () => {
    return "SplashScreen";
  };

  return (
    <Stack.Navigator 
      screenOptions={{ 
        headerShown: false,
        animation: 'none',
        gestureEnabled: false
      }}
      initialRouteName={getInitialRoute()}
    >
      <Stack.Screen name="SplashScreen" component={SplashScreen} />
      <Stack.Screen name="Onboarding01" component={Onboarding01} />
      <Stack.Screen name="Onboarding02" component={Onboarding02} />
      <Stack.Screen name="Onboarding03" component={Onboarding03} />
      <Stack.Screen name="Welcome" component={WelcomeScreen} />
      <Stack.Screen name="Home" component={Home} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="InviteCode" component={InviteCodeScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="OtpVerification" component={OtpVerificationScreen} />
      <Stack.Screen name="PostAuthInvite" component={PostAuthInviteScreen} />
      <Stack.Screen name="UserQuestionnaire" component={UserQuestionnaire} />
      <Stack.Screen name="Waitlist" component={WaitlistScreen} />
      <Stack.Screen name="Search" component={Search} />
      <Stack.Screen name="AllIncompleteTasks" component={AllIncompleteTasks} />
      <Stack.Screen name="CompletedTasks" component={CompletedTasks} />
      <Stack.Screen name="AllTasks" component={AllTasks} />
      <Stack.Screen name="SubtaskDetails" component={SubtaskDetails} />
      <Stack.Screen name="Profile" component={Profile} />
      <Stack.Screen name="Integrations" component={Integrations} />
      <Stack.Screen name="Mails" component={Mails} />
      <Stack.Screen name="ProjectScreen" component={ProjectScreen} />
      <Stack.Screen name="ProjectDetails" component={ProjectDetailsScreen} />
    </Stack.Navigator>
  );
};

export default function App() {

  useEffect(() => {
    // Setup error handlers first
    setupErrorHandlers();
    
    // Log app startup
    logInfo('App started', { 
      environment: __DEV__ ? 'development' : 'production',
      timestamp: new Date().toISOString()
    }, 'app_startup');

    const unsubscribe = setupNetworkMonitoring();
    
    // Helper to extract code param from URL string
    const getCodeFromUrl = (url) => {
      const match = url.match(/[?&]code=([^&]+)/);
      return match ? decodeURIComponent(match[1]) : null;
    };
    
    // Deep link listener for OAuth
    const handleDeepLink = async ({ url }) => {
      try {
        const code = getCodeFromUrl(url);
        if (code) {
          const token = await AsyncStorage.getItem('userToken');
          if (!token) {
            logError('[Outlook OAuth] No JWT token found. User must be authenticated.', 
              new Error('No JWT token found'), 
              { url }, 
              'oauth_deep_link'
            );
            return;
          }
          const response = await fetch(config.backend.graphqlEndpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`,
            },
            body: JSON.stringify({
              query: `mutation SaveOutlookToken($code: String!) { saveOutlookToken(code: $code) { outlookConnected } }`,
              variables: { code },
            }),
          });
          const result = await response.json();
          if (result?.data?.saveOutlookToken?.outlookConnected) {
            await AsyncStorage.setItem('outlookConnected', 'true');
            logInfo('Outlook OAuth successful', { code: '***' }, 'oauth_deep_link');
          }
        } else {
          logInfo('[Outlook OAuth] No code found in URL.', { url }, 'oauth_deep_link');
        }
      } catch (e) {
        logError('[Outlook OAuth] Error in deep link handler', e, { url }, 'oauth_deep_link');
      }
    };
    
    const listener = Linking.addEventListener('url', handleDeepLink);
    Linking.getInitialURL().then(url => {
      if (url) {
        handleDeepLink({ url });
      }
    });
    
    return () => {
      unsubscribe();
      listener.remove();
    };
  }, []);

  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <ApolloProvider client={client}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <NavigationContainer>
              <StackNavigator />
            </NavigationContainer>
          </GestureHandlerRootView>
        </ApolloProvider>
      </PersistGate>
    </Provider>
  );
};

// import { Button, StyleSheet, Text, View } from 'react-native'
// import React from 'react'

// const App = () => {
//   return (
//     <View>
//       <Text>i am app screen</Text>
//     </View>
//   )
// }

// export default App

// const styles = StyleSheet.create({})