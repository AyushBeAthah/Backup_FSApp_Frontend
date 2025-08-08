import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, ActivityIndicator } from 'react-native'
import React, { useState, useEffect } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useMutation } from '@apollo/client'
import { SUBMIT_INVITE_CODE } from '../graphql/mutations/auth'
import { getInviteErrorMessage } from '../utils/errorHandler'

const InviteCodeScreen = ({ navigation }) => {
  const [inviteCode, setInviteCode] = useState('')
  const [isValidating, setIsValidating] = useState(false)
  const [error, setError] = useState('')

  const [submitInviteCodeMutation] = useMutation(SUBMIT_INVITE_CODE, {
    onCompleted: async (data) => {
      console.log('Submit invite code response:', data);
      if (data.submitInviteCode.success) {
        // Update token and user data
        await AsyncStorage.setItem('userToken', data.submitInviteCode.token);
        await AsyncStorage.setItem('userData', JSON.stringify(data.submitInviteCode.user));
        await AsyncStorage.setItem('hasInviteCode', JSON.stringify(true));
        
        // Navigate to dashboard
        navigation.reset({
          index: 0,
          routes: [{ name: 'Search' }],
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
  })

  // Auto-verify when 8 characters are entered
  useEffect(() => {
    if (inviteCode.length === 8 && !isValidating) {
      console.log('Auto-verifying invite code:', inviteCode);
      handleValidateInviteCode();
    }
  }, [inviteCode]);

  const handleValidateInviteCode = async () => {
    if (!inviteCode.trim()) {
      setError('Please enter an invite code')
      return
    }

    // Validate that invite code is exactly 8 characters
    if (inviteCode.length !== 8) {
      setError('Invite code must be exactly 8 characters')
      return
    }

    setIsValidating(true)
    setError('')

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
  }

  // Check if button should be disabled
  const isButtonDisabled = inviteCode.length !== 8 || isValidating;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Enter Invite Code</Text>
      <Text style={styles.subtitle}>Please enter your 8-character invite code to access the app</Text>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Invite Code</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your invite code"
          placeholderTextColor="#999"
          value={inviteCode}
          onChangeText={(text) => {
            setInviteCode(text.toUpperCase())
            setError('')
          }}
          autoCapitalize="characters"
          maxLength={8}
        />
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>

      <TouchableOpacity 
        style={[styles.button, isButtonDisabled && styles.buttonDisabled]}
        onPress={handleValidateInviteCode}
        disabled={isButtonDisabled}
      >
        {isValidating ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Verify Invite Code</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity 
        style={styles.loginLink}
        onPress={() => navigation.navigate('Login')}
      >
        <Text style={styles.loginText}>Already have an account? Login</Text>
      </TouchableOpacity>
    </View>
  )
}

export default InviteCodeScreen

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: '#fff'
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
    color: '#333'
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 30,
    textAlign: 'center'
  },
  inputContainer: {
    marginBottom: 20
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
    color: '#333'
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#fff',
    textAlign: 'center',
    letterSpacing: 2
  },
  errorText: {
    color: 'red',
    marginTop: 5,
    fontSize: 14,
    textAlign: 'center'
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20
  },
  buttonDisabled: {
    backgroundColor: '#ccc'
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600'
  },
  loginLink: {
    marginTop: 20,
    alignItems: 'center'
  },
  loginText: {
    color: '#007AFF',
    fontSize: 16
  }
}) 