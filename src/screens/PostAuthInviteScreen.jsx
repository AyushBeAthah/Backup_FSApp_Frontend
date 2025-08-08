import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useDispatch, useSelector } from 'react-redux';
import { useMutation } from '@apollo/client';
import { HAS_INVITE_CODE, SUBMIT_INVITE_CODE } from '../graphql/mutations/auth';
import { setInviteCodeStatus } from '../store/slices/userSlice';
import { getInviteErrorMessage } from '../utils/errorHandler';

const PostAuthInviteScreen = ({ navigation, route }) => {
  const [inviteCode, setInviteCode] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState('');
  const [showInviteInput, setShowInviteInput] = useState(route.params?.fromWaitlist || false);
  
  const dispatch = useDispatch();
  const userData = useSelector(state => state.user.userData);

  const [hasInviteCodeMutation] = useMutation(HAS_INVITE_CODE, {
    onCompleted: async (data) => {
      console.log('Has invite code response:', data);
      if (data.hasInviteCode.success) {
        if (data.hasInviteCode.inviteStatus === 'has_invite') {
          setShowInviteInput(true);
        } else if (data.hasInviteCode.inviteStatus === 'no_invite') {
          dispatch(setInviteCodeStatus(false));
          await AsyncStorage.setItem('hasInviteCode', JSON.stringify(false));
          navigation.navigate('Waitlist');
        }
      }
    },
    onError: (error) => {
      console.error('Has invite code error:', error);
      setError(getInviteErrorMessage(error));
    }
  });

  const [submitInviteCodeMutation] = useMutation(SUBMIT_INVITE_CODE, {
    onCompleted: async (data) => {
      console.log('Submit invite code response:', data);
      if (data.submitInviteCode.success) {
        // Update token and user data
        await AsyncStorage.setItem('userToken', data.submitInviteCode.token);
        await AsyncStorage.setItem('userData', JSON.stringify(data.submitInviteCode.user));
        await AsyncStorage.setItem('hasInviteCode', JSON.stringify(true));
        
        dispatch(setInviteCodeStatus(true));
        
        // Navigate to splash screen which will handle the routing
        navigation.reset({
          index: 0,
          routes: [{ name: 'SplashScreen' }],
        });
      } else {
        setError(data.submitInviteCode.message || 'Invalid invite code');
      }
      setIsValidating(false);
    },
    onError: (error) => {
      console.error('Submit invite code error:', error);
      setError(getInviteErrorMessage(error));
      setIsValidating(false);
    }
  });

  // Auto-verify when 8 characters are entered
  useEffect(() => {
    if (inviteCode.length === 8 && !isValidating) {
      console.log('Auto-verifying invite code:', inviteCode);
      handleValidateInviteCode();
    }
  }, [inviteCode]);

  const handleYes = async () => {
    try {
      await hasInviteCodeMutation({
        variables: {
          input: {
            hasInviteCode: true
          }
        }
      });
    } catch (error) {
      console.error('Error in handleYes:', error);
    }
  };

  const handleNo = async () => {
    try {
      console.log('User selected NO for invite code');
      await hasInviteCodeMutation({
        variables: {
          input: {
            hasInviteCode: false
          }
        }
      });
    } catch (error) {
      console.error('Error in handleNo:', error);
      // Still try to navigate even if API call fails
      dispatch(setInviteCodeStatus(false));
      await AsyncStorage.setItem('hasInviteCode', JSON.stringify(false));
      navigation.navigate('Waitlist');
    }
  };

  const handleValidateInviteCode = async () => {
    if (!inviteCode.trim()) {
      setError('Please enter an invite code');
      return;
    }

    // Validate that invite code is exactly 8 characters
    if (inviteCode.length !== 8) {
      setError('Invite code must be exactly 8 characters');
      return;
    }

    setIsValidating(true);
    setError('');

    try {
      await submitInviteCodeMutation({
        variables: {
          input: {
            inviteCode: inviteCode.toUpperCase()
          }
        }
      });
    } catch (error) {
      setError('Failed to validate invite code. Please try again.');
      setIsValidating(false);
    }
  };

  // Check if button should be disabled
  const isButtonDisabled = inviteCode.length !== 8 || isValidating;

  if (showInviteInput) {
    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.title}>Enter your invite code!</Text>

          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Invite code"
              placeholderTextColor="#fff"
              value={inviteCode}
              onChangeText={(text) => {
                setInviteCode(text.toUpperCase());
                setError('');
              }}
              autoCapitalize="characters"
              maxLength={8}
            />
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </View>

          <TouchableOpacity 
            style={[styles.verifyButton, isButtonDisabled && styles.buttonDisabled]}
            onPress={handleValidateInviteCode}
            disabled={isButtonDisabled}
          >
            {isValidating ? (
              <ActivityIndicator color="#000" />
            ) : (
              <Text style={styles.verifyButtonText}>Verify</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => setShowInviteInput(false)}
          >
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Do you have an invite code?</Text>
        
        <View style={styles.buttonContainer}>
          <TouchableOpacity 
            style={styles.yesButton}
            onPress={handleYes}
          >
            <Text style={styles.yesButtonText}>Yes</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.noButton}
            onPress={handleNo}
          >
            <Text style={styles.noButtonText}>No</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    backgroundColor: '#000',
    borderRadius: 20,
    padding: 30,
    width: '90%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    marginBottom: 30,
    color: '#fff',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 20,
  },
  yesButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
    minWidth: 100,
    alignItems: 'center',
  },
  yesButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
  noButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#fff',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
    minWidth: 100,
    alignItems: 'center',
  },
  noButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  inputContainer: {
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: '#fff',
    borderRadius: 25,
    padding: 15,
    fontSize: 16,
    backgroundColor: 'transparent',
    color: '#fff',
    textAlign: 'center',
  },
  errorText: {
    color: '#ff6b6b',
    fontSize: 14,
    marginTop: 10,
    textAlign: 'center',
  },
  verifyButton: {
    backgroundColor: '#fff',
    paddingVertical: 12,
    borderRadius: 25,
    marginBottom: 15,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  verifyButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
  backButton: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
  },
});

export default PostAuthInviteScreen; 