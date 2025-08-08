import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');

const SplashScreen = ({ navigation }) => {
  useEffect(() => {
    const checkAuthAndNavigate = async () => {
      try {
        // Wait for 2 seconds to show splash screen
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Check authentication state
        const token = await AsyncStorage.getItem('userToken');
        const inviteCodeStatus = await AsyncStorage.getItem('hasInviteCode');
        const questionnaireStatus = await AsyncStorage.getItem('questionnaireCompleted');
        
        if (!token) {
          // No token - go to onboarding flow
          navigation.reset({
            index: 0,
            routes: [{ name: 'Onboarding01' }],
          });
          return;
        }
        
        // User is authenticated - check their status
        try {
          const userDataString = await AsyncStorage.getItem('userData');
          if (userDataString) {
            const userData = JSON.parse(userDataString);
            console.log('SplashScreen - userData inviteStatus:', userData.inviteStatus);
            
            if (userData.inviteStatus === 'invite_verified') {
              // User has verified invite code, go directly to Search screen
              navigation.reset({
                index: 0,
                routes: [{ name: 'Search' }],
              });
            } else if (userData.inviteStatus === 'no_invite') {
              navigation.reset({
                index: 0,
                routes: [{ name: 'Waitlist' }],
              });
            } else {
              navigation.reset({
                index: 0,
                routes: [{ name: 'PostAuthInvite' }],
              });
            }
          } else {
            // Fallback to hasInviteCode if userData not available
            if (inviteCodeStatus === 'true') {
              navigation.reset({
                index: 0,
                routes: [{ name: 'Search' }],
              });
            } else if (inviteCodeStatus === 'false') {
              navigation.reset({
                index: 0,
                routes: [{ name: 'Waitlist' }],
              });
            } else {
              navigation.reset({
                index: 0,
                routes: [{ name: 'PostAuthInvite' }],
              });
            }
          }
        } catch (error) {
          console.error('Error getting user data:', error);
          // Fallback to hasInviteCode
          if (inviteCodeStatus === 'true') {
            navigation.reset({
              index: 0,
              routes: [{ name: 'Search' }],
            });
          } else if (inviteCodeStatus === 'false') {
            navigation.reset({
              index: 0,
              routes: [{ name: 'Waitlist' }],
            });
          } else {
            navigation.reset({
              index: 0,
              routes: [{ name: 'PostAuthInvite' }],
            });
          }
        }
      } catch (error) {
        console.error('Error in splash screen navigation:', error);
        // Fallback to onboarding
        navigation.reset({
          index: 0,
          routes: [{ name: 'Onboarding01' }],
        });
      }
    };

    checkAuthAndNavigate();
  }, [navigation]);

  return (
    <View style={styles.container}>
      <Text style={styles.mainText}>Nue</Text>
      <Text style={styles.versionText}>Version 1.0</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: width * 0.05, // 5% of screen width
  },
  mainText: {
    fontFamily: 'Poppins, -apple-system, BlinkMacSystemFont, sans-serif',
    fontWeight: '500',
    fontSize: width * 0.0875, // 35px equivalent for different screen sizes
    lineHeight: width * 0.06, // 24px equivalent
    letterSpacing: -0.02, // -2%
    textAlign: 'center',
    color: '#000000',
    marginBottom: height * 0.1, // Space between main text and version
  },
  versionText: {
    fontFamily: 'Poppins, -apple-system, BlinkMacSystemFont, sans-serif',
    fontWeight: '300',
    fontSize: width * 0.035, // 14px equivalent
    lineHeight: width * 0.06, // 24px equivalent
    letterSpacing: -0.02, // -2%
    textAlign: 'center',
    color: '#000000',
    position: 'absolute',
    bottom: height * 0.1, // 10% from bottom
  },
});

export default SplashScreen; 