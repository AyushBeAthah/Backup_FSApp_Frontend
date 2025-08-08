import { StyleSheet, Text, View, TextInput, TouchableOpacity } from 'react-native'
import React, { useState } from 'react'
import { useMutation } from '@apollo/client'
import { SIGNUP } from '../graphql/mutations/auth'
import { getSignupErrorMessage } from '../utils/errorHandler'
import MaterialIcons from 'react-native-vector-icons/MaterialIcons'

const SignupScreen = ({ navigation, route }) => {
  const [phone, setPhone] = useState(route.params?.phone || '')
  const [inviteCode, setInviteCode] = useState(route.params?.inviteCode || '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const [signup] = useMutation(SIGNUP)

  const handleSignup = async () => {
    if (phone.length !== 10) {
      setError('Please enter a valid 10-digit mobile number')
      return
    }
    setError('')
    setLoading(true)
    try {
      const { data } = await signup({ 
        variables: { 
          input: { 
            phone: `+91${phone}`
          } 
        } 
      });
      if (data.signup.message === 'OTP sent successfully') {
        navigation.navigate('OtpVerification', {
          mobileNumber: `+91${phone}`,
          isSignup: true
        })
      }
    } catch (error) {
      setError(getSignupErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  const isPhoneValid = phone.length === 10

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Hello! Register to get started</Text>

      <View style={styles.inputContainer}>
        <View style={styles.phoneInputWrapper}>
          <MaterialIcons name="phone" size={20} color="#fff" style={styles.phoneIcon} />
          <TextInput
            style={styles.phoneInput}
            placeholder="Phone Number"
            placeholderTextColor="#fff"
            keyboardType="numeric"
            value={phone}
            onChangeText={(text) => {
              setPhone(text)
              setError('')
            }}
            maxLength={10}
          />
        </View>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>

      <TouchableOpacity
        style={[styles.verifyButton, isPhoneValid && styles.verifyButtonActive]}
        onPress={handleSignup}
        disabled={loading || !isPhoneValid}
      >
        <Text style={[styles.verifyButtonText, isPhoneValid && styles.verifyButtonTextActive]}>
          {loading ? "Signing up..." : "Verify"}
        </Text>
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

export default SignupScreen

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    paddingHorizontal:'30',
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
    width:'50%',
    alignSelf:'flex-start',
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
  loginLink: {
    marginTop: 30,
    alignItems: 'center'
  },
  loginText: {
    color: 'black',
    fontSize: 16
  }
}) 