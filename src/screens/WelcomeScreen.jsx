import React from 'react';
import { View, Text, StyleSheet, Dimensions, TouchableOpacity } from 'react-native';

const { width, height } = Dimensions.get('window');

const WelcomeScreen = ({ navigation }) => {
  return (
    <View style={styles.container}>
      {/* Status Bar */}
     
      {/* Main Content */}
      <View style={styles.contentContainer}>
        <Text style={styles.title}>Welcome to BeAthah</Text>
        <Text style={styles.subtitle}>Your Ultimate Task Sortifier</Text>
        
        <View style={styles.descriptionContainer}>
          <Text style={styles.description}>
            BeAthah helps you to sortify your task based on priority level, reason for doing the task, and time required to complete the task using user speech input.
          </Text>
          <Text style={styles.features}>
            • Proper Transcription of user speech input{'\n'}
            • Sorting task based on priority level, reason for doing the task, and time required to complete the task{'\n'}
            • Community support
          </Text>
        </View>

        <TouchableOpacity 
          style={styles.continueButton}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={styles.continueButtonText}>Continue</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

 
  contentContainer: {
    flex: 1,
    paddingHorizontal: width * 0.05,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontFamily: 'Poppins, -apple-system, BlinkMacSystemFont, sans-serif',
    fontWeight: '600',
    fontSize: width * 0.08, // 32px equivalent
    lineHeight: width * 0.127, // 50.85px equivalent
    letterSpacing: -0.02, // -2%
    color: '#000000',
    textAlign: 'center',
    marginBottom: height * 0.02,
  },
  subtitle: {
    fontFamily: 'Poppins, -apple-system, BlinkMacSystemFont, sans-serif',
    fontWeight: '300',
    fontSize: width * 0.041, // 16.3px equivalent
    lineHeight: width * 0.072, // 28.94px equivalent
    letterSpacing: 0,
    color: '#666666',
    textAlign: 'center',
    marginBottom: height * 0.06,
  },
  descriptionContainer: {
    backgroundColor: '#F5F5F5',
    borderRadius: width * 0.025,
    padding: width * 0.05,
    marginBottom: height * 0.06,
    width: '100%',
  },
  description: {
    fontFamily: 'Poppins, -apple-system, BlinkMacSystemFont, sans-serif',
    fontWeight: '300',
    fontSize: width * 0.04, // 16px equivalent
    lineHeight: width * 0.06, // 24px equivalent
    letterSpacing: -0.02, // -2%
    color: '#444444',
    textAlign: 'center',
    marginBottom: height * 0.03,
  },
  features: {
    fontFamily: 'Poppins, -apple-system, BlinkMacSystemFont, sans-serif',
    fontWeight: '300',
    fontSize: width * 0.04, // 16px equivalent
    lineHeight: width * 0.06, // 24px equivalent
    letterSpacing: -0.02, // -2%
    color: '#555555',
    textAlign: 'left',
  },
  continueButton: {
    backgroundColor: '#007AFF',
    paddingVertical: height * 0.02,
    paddingHorizontal: width * 0.1,
    borderRadius: width * 0.02,
    alignItems: 'center',
    width: '100%',
  },
  continueButtonText: {
    fontFamily: 'Poppins, -apple-system, BlinkMacSystemFont, sans-serif',
    fontWeight: '600',
    fontSize: width * 0.04,
    color: '#FFFFFF',
  },
});

export default WelcomeScreen; 