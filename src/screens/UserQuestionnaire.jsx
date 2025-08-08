import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  ActivityIndicator,
  Alert
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation } from '@apollo/client';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { SUBMIT_QUESTIONNAIRE } from '../graphql/mutations/user';

const { width: screenWidth } = Dimensions.get('window');

const UserQuestionnaire = ({ navigation }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState({
    workingHours: '',
    productivity: '',
    breaks: ''
  });
  const [loading, setLoading] = useState(false);

  const [submitQuestionnaire] = useMutation(SUBMIT_QUESTIONNAIRE);

  const questions = [
    {
      id: 'workingHours',
      question: "What do your typical daily working hours look like?",
      options: [
        { value: '8am-6pm', label: '8am-6pm' },
        { value: '8am-8pm', label: '8am-8pm' },
        { value: '10am-8pm', label: '10am-8pm' }
      ]
    },
    {
      id: 'productivity',
      question: "When are you usually at your highest productivity?",
      options: [
        { value: 'early_morning', label: 'Early morning (before 10am)' },
        { value: 'afternoon', label: 'Afternoon (12pm-5pm)' },
        { value: 'evening_night', label: 'Evening/night (after 5pm)' }
      ]
    },
    {
      id: 'breaks',
      question: "When do you usually take breaks during your day?",
      options: [
        { value: 'scheduled_breaks', label: 'Scheduled breaks (like mid-morning or lunch)' },
        { value: 'as_needed', label: 'Short, as-needed breaks throughout the day' },
        { value: 'rarely', label: 'I rarely take formal breaks' }
      ]
    }
  ];

  const handleAnswerSelect = (questionId, value) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: value
    }));
  };

  const handleNext = () => {
    if (currentStep < questions.length) {
      setCurrentStep(currentStep + 1);
    } else {
      handleSubmit();
    }
  };

  const handleSubmit = async () => {
    // Check if all questions are answered
    const unansweredQuestions = questions.filter(q => !answers[q.id]);
    if (unansweredQuestions.length > 0) {
      Alert.alert('Incomplete', 'Please answer all questions before proceeding.');
      return;
    }

    setLoading(true);
    try {
      // Submit questionnaire answers to backend
      const { data } = await submitQuestionnaire({
        variables: {
          input: {
            workingHours: answers.workingHours,
            productivity: answers.productivity,
            breaks: answers.breaks
          }
        }
      });

      if (data.submitQuestionnaire.success) {
        // Store that questionnaire is completed
        await AsyncStorage.setItem('questionnaireCompleted', 'true');
        
        // Update user data if returned
        if (data.submitQuestionnaire.user) {
          await AsyncStorage.setItem('userData', JSON.stringify(data.submitQuestionnaire.user));
        }
        
        // Navigate to splash screen which will handle the routing
        navigation.reset({
          index: 0,
          routes: [{ name: 'SplashScreen' }],
        });
      } else {
        Alert.alert('Error', data.submitQuestionnaire.message || 'Failed to submit questionnaire.');
      }
    } catch (error) {
      console.error('Error submitting questionnaire:', error);
      Alert.alert('Error', 'Failed to submit questionnaire. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    if (currentStep === 0) {
      // Introduction screen
      return (
        <View style={styles.stepContainer}>
          <Text style={styles.title}>Let's Personalize Your Experience</Text>
          <Text style={styles.description}>
            To help us tailor insights and features to your unique journey, please answer a few quick questions about your work habits. This will only take a moment!
          </Text>
          <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
            <Icon name="arrow-forward" size={24} color="white" />
          </TouchableOpacity>
        </View>
      );
    } else if (currentStep <= questions.length) {
      // Question screens
      const question = questions[currentStep - 1];
      return (
        <View style={styles.stepContainer}>
          <Text style={styles.question}>{question.question}</Text>
          <View style={styles.optionsContainer}>
            {question.options.map((option, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.optionButton,
                  answers[question.id] === option.value && styles.selectedOption
                ]}
                onPress={() => handleAnswerSelect(question.id, option.value)}
              >
                <View style={[
                  styles.radioButton,
                  answers[question.id] === option.value && styles.selectedRadio
                ]}>
                  {answers[question.id] === option.value && (
                    <View style={styles.radioInner} />
                  )}
                </View>
                <Text style={[
                  styles.optionText,
                  answers[question.id] === option.value && styles.selectedOptionText
                ]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity 
            style={[
              styles.nextButton, 
              !answers[question.id] && styles.disabledButton
            ]} 
            onPress={handleNext}
            disabled={!answers[question.id]}
          >
            <Icon name="arrow-forward" size={24} color="white" />
          </TouchableOpacity>
        </View>
      );
    } else {
      // Completion screen
      return (
        <View style={styles.stepContainer}>
          <Text style={styles.title}>Thank You for Sharing!</Text>
          <Text style={styles.description}>
            Your responses will help us tailor the app experience just for you.
          </Text>
          <TouchableOpacity 
            style={styles.getStartedButton} 
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Text style={styles.getStartedButtonText}>Get Started</Text>
            )}
          </TouchableOpacity>
        </View>
      );
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView 
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {renderStep()}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  stepContainer: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#ffffff',
    borderRadius: 15,
    padding: 30,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    minHeight: 300,
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000000',
    textAlign: 'center',
    marginBottom: 20,
  },
  description: {
    fontSize: 16,
    color: '#000000',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 30,
  },
  question: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000000',
    textAlign: 'center',
    marginBottom: 30,
  },
  optionsContainer: {
    marginBottom: 30,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 20,
    marginBottom: 10,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  selectedOption: {
    backgroundColor: '#f8f8f8',
    borderColor: '#000000',
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#000000',
    marginRight: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedRadio: {
    backgroundColor: '#000000',
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ffffff',
  },
  optionText: {
    fontSize: 16,
    color: '#000000',
    flex: 1,
  },
  selectedOptionText: {
    fontWeight: '600',
  },
  nextButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  disabledButton: {
    backgroundColor: '#cccccc',
  },
  getStartedButton: {
    backgroundColor: '#000000',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  getStartedButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default UserQuestionnaire; 