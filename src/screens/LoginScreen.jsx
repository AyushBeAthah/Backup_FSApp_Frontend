import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert } from 'react-native'
import React, { useState } from 'react'
import { useMutation } from '@apollo/client'
import { LOGIN } from '../graphql/mutations/auth'
import { logError, logInfo, logApiError } from '../utils/logger'
import { useErrorLogging } from '../utils/withErrorLogging'
import MaterialIcons from 'react-native-vector-icons/MaterialIcons'

const LoginScreen = ({ navigation }) => {
  const [mobileNumber, setMobileNumber] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { logError: logScreenError } = useErrorLogging('LoginScreen')

  const [login, { loading: mutationLoading }] = useMutation(LOGIN)

  const handleLogin = async () => {
    if (!mobileNumber) {
      setError('Please enter your mobile number')
      logError('Login validation failed: No mobile number', 
        new Error('Mobile number required'), 
        { mobileNumber }, 
        'login_validation'
      )
      return
    }

    if (mobileNumber.length !== 10) {
      setError('Please enter a valid 10-digit mobile number')
      logError('Login validation failed: Invalid mobile number length', 
        new Error('Invalid mobile number length'), 
        { mobileNumber, length: mobileNumber.length }, 
        'login_validation'
      )
      return
    }

    setError('')
    setLoading(true)

    try {
      logInfo('Login attempt started', { 
        mobileNumber: `+91${mobileNumber}`,
        timestamp: new Date().toISOString()
      }, 'login_attempt')

      const { data } = await login({ variables: { input: { phone: `+91${mobileNumber}` } } })
      
      if (data.login.message === 'OTP sent successfully') {
        logInfo('Login OTP sent successfully', { 
          mobileNumber: `+91${mobileNumber}`,
          message: data.login.message
        }, 'login_success')
        
        navigation.navigate('OtpVerification', { 
          mobileNumber: `+91${mobileNumber}`,
          isSignup: false 
        })
      }
    } catch (error) {
      logApiError('LOGIN_MUTATION', error, {
        mobileNumber: `+91${mobileNumber}`,
        mutation: 'LOGIN'
      })

      if (error.message.includes('User not found')) {
        setError('User is not registered you need to signup first')
        logInfo('User not found, redirecting to signup', { 
          mobileNumber: `+91${mobileNumber}`,
          error: error.message
        }, 'login_user_not_found')
        
        setTimeout(() => {
          navigation.navigate('Signup', { 
            phone: mobileNumber
          })
        }, 1000)
      } else {
        setError(error.message || 'Something went wrong')
        logError('Login failed with unknown error', error, {
          mobileNumber: `+91${mobileNumber}`,
          errorMessage: error.message
        }, 'login_unknown_error')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleSignupPress = () => {
    try {
      logInfo('User navigated to signup from login screen', {}, 'navigation')
      navigation.navigate('Signup')
    } catch (error) {
      logScreenError(error, { action: 'navigate_to_signup' })
    }
  }

  const isPhoneValid = mobileNumber.length === 10

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Hello! Login to continue</Text>

      <View style={styles.inputContainer}>
        <View style={styles.phoneInputWrapper}>
          <MaterialIcons name="phone" size={20} color="#fff" style={styles.phoneIcon} />
          <TextInput
            style={styles.phoneInput}
            placeholder="Phone Number"
            placeholderTextColor="#fff"
            keyboardType="numeric"
            value={mobileNumber}
            onChangeText={(text) => {
              setMobileNumber(text)
              setError('')
            }}
            maxLength={10}
          />
        </View>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>

      <TouchableOpacity
        style={[styles.verifyButton, isPhoneValid && styles.verifyButtonActive]}
        onPress={handleLogin}
        disabled={mutationLoading || !isPhoneValid}
      >
        <Text style={[styles.verifyButtonText, isPhoneValid && styles.verifyButtonTextActive]}>
          {mutationLoading ? "Sending OTP..." : "Verify"}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={styles.signupLink}
        onPress={handleSignupPress}
      >
        <Text style={styles.signupText}>Don't have an account? Sign up</Text>
      </TouchableOpacity>
    </View>
  )
}

export default LoginScreen

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    paddingHorizontal: 30,
    justifyContent: 'center',
    backgroundColor: '#fff'
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 40,
    textAlign: 'left',
    color: '#000'
  },
  inputContainer: {
    marginBottom: 30
  },
  phoneInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000',
    borderRadius: 25,
    paddingHorizontal: 20,
    paddingVertical: 15,
    minHeight: 50
  },
  phoneIcon: {
    marginRight: 15
  },
  phoneInput: {
    flex: 1,
    fontSize: 16,
    color: '#fff',
    paddingVertical: 0
  },
  errorText: {
    color: 'red',
    marginTop: 10,
    fontSize: 14,
    textAlign: 'center'
  },
  verifyButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#000',
    borderRadius: 25,
    paddingVertical: 7,
    paddingHorizontal: 20,
    alignItems: 'center',
    minHeight: 40,
    justifyContent: 'center',
    width: '50%',
    alignSelf: 'flex-start',
  },
  verifyButtonActive: {
    backgroundColor: '#000',
    borderColor: '#000'
  },
  verifyButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000'
  },
  verifyButtonTextActive: {
    color: '#fff'
  },
  signupLink: {
    marginTop: 30,
    alignItems: 'center'
  },
  signupText: {
    color: 'black',
    fontSize: 16
  }
}) 