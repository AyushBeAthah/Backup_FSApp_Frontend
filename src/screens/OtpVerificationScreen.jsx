import { StyleSheet, Text, View, TextInput, TouchableOpacity, Alert, ActivityIndicator } from 'react-native'
import React, { useState, useRef, useEffect } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { initializeSocket } from '../utils/socket'
import { setupNetworkMonitoring } from '../utils/queueProcessor'
import { processQueue } from '../utils/queueProcessor'
import { useMutation } from '@apollo/client'
import { VERIFY_OTP } from '../graphql/mutations/auth'
import { getOtpErrorMessage } from '../utils/errorHandler'
import { useDispatch } from 'react-redux'
import { setAuthenticated } from '../store/slices/userSlice'

const OtpVerificationScreen = ({ route, navigation }) => {
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [resendTimer, setResendTimer] = useState(30)
  const [canResend, setCanResend] = useState(false)
  const { mobileNumber, isSignup, inviteCode } = route.params
  const dispatch = useDispatch()
  const inputRefs = useRef([])

  const [verifyOtp] = useMutation(VERIFY_OTP)

  useEffect(() => {
    const timer = setInterval(() => {
      setResendTimer((prev) => {
        if (prev <= 1) {
          setCanResend(true)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  const handleOtpChange = (text, index) => {
    const newOtp = [...otp]
    newOtp[index] = text
    setOtp(newOtp)
    setError('')

    // Auto-focus to next input
    if (text && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyPress = (e, index) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  const handleVerifyOtp = async () => {
    const otpString = otp.join('')
    if (otpString.length !== 6) {
      setError('Please enter the complete 6-digit OTP')
      return
    }
    setError('')
    setLoading(true)
    try {
      const { data } = await verifyOtp({ 
        variables: { 
          input: { 
            phone: mobileNumber, 
            otp: otpString
          } 
        } 
      });
      console.log('OTP verification response:', data);
      if (data.verifyOtp.token) {
        let userData = data.verifyOtp.user;
        // Add default integrations if not present
        if (!userData.integrations) {
          userData.integrations = { outlook: null, gmail: null };
        }
        await AsyncStorage.setItem('userToken', data.verifyOtp.token)
        await AsyncStorage.setItem('userData', JSON.stringify(userData))
        const socket = await initializeSocket()
        if (!socket) {
          console.warn('Failed to initialize socket connection')
        }
        setupNetworkMonitoring();
        processQueue();
        
        // Set authentication state
        dispatch(setAuthenticated({
          token: data.verifyOtp.token,
          userData: userData
        }))
        
        // Check if backend suggests direct dashboard redirect
        console.log('User invite status:', userData.inviteStatus);
        console.log('Should redirect to dashboard:', data.verifyOtp.shouldRedirectToDashboard);
        console.log('User data:', JSON.stringify(userData, null, 2));
        
        // Check if questionnaire has been completed
        const questionnaireCompleted = await AsyncStorage.getItem('questionnaireCompleted');
        
        if (data.verifyOtp.shouldRedirectToDashboard) {
          // Backend suggests direct dashboard access
          console.log('Backend suggests direct dashboard access');
          await AsyncStorage.setItem('hasInviteCode', JSON.stringify(true));
          
          // Navigate to splash screen which will handle the routing
          navigation.reset({
            index: 0,
            routes: [{ name: 'SplashScreen' }],
          });
        } else if (userData.inviteStatus === 'invite_verified') {
          // User already has verified invite code, go directly to dashboard
          console.log('User has verified invite code, going to Search screen');
          await AsyncStorage.setItem('hasInviteCode', JSON.stringify(true));
          
          // Navigate to splash screen which will handle the routing
          navigation.reset({
            index: 0,
            routes: [{ name: 'SplashScreen' }],
          });
        } else if (userData.inviteStatus === 'no_invite') {
          // User has no invite code, go to waitlist
          console.log('User has no invite code, going to Waitlist screen');
          await AsyncStorage.setItem('hasInviteCode', JSON.stringify(false));
          navigation.reset({
            index: 0,
            routes: [{ name: 'SplashScreen' }],
          });
        } else {
          // User needs to answer invite code question (pending status)
          console.log('User needs to answer invite question, going to PostAuthInvite screen');
          await AsyncStorage.removeItem('hasInviteCode');
          navigation.reset({
            index: 0,
            routes: [{ name: 'SplashScreen' }],
          });
        }
      }
    } catch (error) {
      setError(getOtpErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  const handleResendOtp = () => {
    if (canResend) {
      // Implement resend OTP logic here
      setResendTimer(30)
      setCanResend(false)
    }
  }

  const formatPhoneNumber = (phone) => {
    // Format phone number for display
    const cleaned = phone.replace(/\D/g, '')
    const match = cleaned.match(/^(\d{2})(\d{3})(\d{3})(\d{4})$/)
    if (match) {
      return `+${match[1]} ${match[2]} ${match[3]} ${match[4]}`
    }
    return phone
  }

  return (
    <View style={styles.container}>
      <View style={styles.headingContainer}>
      <Text style={styles.title}>Verify Phone Number</Text>
      <Text style={styles.subtitle}>We Have Sent Code To Your Phone Number</Text>
      <Text style={styles.phoneNumber}>{formatPhoneNumber(mobileNumber)}</Text>
      </View>
      <View style={styles.otpContainer}>
        {otp.map((digit, index) => (
          <TextInput
            key={index}
            ref={(ref) => (inputRefs.current[index] = ref)}
            style={styles.otpInput}
            value={digit}
            onChangeText={(text) => handleOtpChange(text, index)}
            onKeyPress={(e) => handleKeyPress(e, index)}
            keyboardType="numeric"
            maxLength={1}
            textAlign="center"
            selectTextOnFocus
          />
        ))}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <TouchableOpacity
        style={[styles.verifyButton, otp.join('').length === 6 && styles.verifyButtonActive]}
        onPress={handleVerifyOtp}
        disabled={loading || otp.join('').length !== 6}
      >
        <Text style={[styles.verifyButtonText, otp.join('').length === 6 && styles.verifyButtonTextActive]}>
          {loading ? "Verifying..." : "Verify"}
        </Text>
      </TouchableOpacity>

      {/* <View style={styles.resendContainer}>
        <Text style={styles.resendText}>Didn't receive the code?</Text>
        <TouchableOpacity 
          style={styles.resendLink}
          onPress={handleResendOtp}
          disabled={!canResend}
        >
          <Text style={[styles.resendLinkText, !canResend && styles.resendLinkTextDisabled]}>
            Resend- {resendTimer > 0 ? `00:${resendTimer.toString().padStart(2, '0')}` : '00:00'}
          </Text>
        </TouchableOpacity>
      </View> */}
    </View>
  )
}

export default OtpVerificationScreen

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    paddingHorizontal: 10,
    justifyContent: 'center',
    backgroundColor: '#fff'
  },
  headingContainer:{
    paddingHorizontal:'15',
    width:'100%',
    alignItems:'flex-start',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
    color: '#000'
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
    textAlign: 'center'
  },
  phoneNumber: {
    fontSize: 16,
    color: '#000',
    marginBottom: 40,
    textAlign: 'center',
    fontWeight: '500'
  },
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 30,
    paddingHorizontal: 20
  },
  otpInput: {
    width: 40,
    height: 40,
    borderWidth: 1,
    borderColor: '#000',
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
    backgroundColor: '#fff'
  },
  errorText: {
    color: 'red',
    marginBottom: 20,
    textAlign: 'center',
    fontSize: 14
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
    alignSelf: 'center',
    marginBottom: 30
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
  resendContainer: {
    alignItems: 'center'
  },
  resendText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5
  },
  resendLink: {
    alignItems: 'center'
  },
  resendLinkText: {
    fontSize: 14,
    color: '#666'
  },
  resendLinkTextDisabled: {
    color: '#999'
  }
}) 