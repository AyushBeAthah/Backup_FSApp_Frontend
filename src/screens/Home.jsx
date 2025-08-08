import { Button, StyleSheet, Text, View, TouchableOpacity } from 'react-native'
import React from 'react'

const Home = ({navigation}) => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome to BeAthah</Text>
      <Text style={styles.subtitle}>Your Ultimate Task Sortifier</Text>
      
      <View style={styles.contentContainer}>
        <Text style={styles.description}>
          BeAthah helps you to soritfy your task based on priority level, reason for doing the task, and time required to complete the task using user speech input.
        </Text>
        <Text style={styles.features}>
          • Proper Transcription of user speech input{'\n'}
          • Sorting task based on priority level, reason for doing the task, and time required to complete the task{'\n'}
          • Community support
        </Text>
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={styles.loginButton}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={styles.loginButtonText}>Continue</Text>
        </TouchableOpacity>
        
        {/* <TouchableOpacity 
          style={styles.signupButton}
          onPress={() => navigation.navigate('Signup')}
        >
          <Text style={styles.signupButtonText}>Sign Up</Text>
        </TouchableOpacity> */}
      </View>
    </View>
  )
}

export default Home

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff'
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333'
  },
  subtitle: {
    fontSize: 18,
    color: '#666',
    marginBottom: 30
  },
  contentContainer: {
    marginBottom: 40,
    padding: 20,
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    width: '100%'
  },
  description: {
    fontSize: 16,
    color: '#444',
    marginBottom: 20,
    textAlign: 'center'
  },
  features: {
    fontSize: 16,
    color: '#555',
    lineHeight: 24
  },
  buttonContainer: {
    width: '100%',
    marginTop: 20,
    gap: 15
  },
  loginButton: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center'
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600'
  },
  signupButton: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#007AFF'
  },
  signupButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600'
  }
})