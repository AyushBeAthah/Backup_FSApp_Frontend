import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Button,
  PermissionsAndroid,
  Platform,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  TextInput,
  Animated,
  Dimensions,
  Modal,
  Pressable,
  Image,
  KeyboardAvoidingView,
} from 'react-native';
import { PanGestureHandler, State } from 'react-native-gesture-handler';

import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import RNFS from 'react-native-fs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useDispatch, useSelector } from 'react-redux';
import * as ImagePicker from 'react-native-image-picker';
import ImageCropPicker from 'react-native-image-crop-picker';
import axios from 'axios';
import { useQuery, useMutation } from '@apollo/client';
import { CHECK_USER_INVITE_STATUS } from '../graphql/queries/user';
import { GET_DAILY_DASHBOARD } from '../graphql/queries/tasks';
import { UPDATE_TASK_STATUS, UPDATE_DAILY_DASHBOARD_TASK_STATUS } from '../graphql/mutations/tasks';

import Icon from 'react-native-vector-icons/MaterialIcons'
import ChatSection from '../components/ChatSection';
import { addQueueItem, updateQueueItem } from '../store/slices/queueSlice';
import { processQueue, addToQueue, getQueue } from '../utils/queueUtils';
import { setupNetworkMonitoring, cleanupNetworkMonitoring } from '../utils/queueProcessor';
import { initializeSocket, closeSocket } from '../utils/socket';

const audioRecorderPlayer = new AudioRecorderPlayer();
const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const Search = ({navigation}) => {
  const dispatch = useDispatch();
  
  // Check user invite status using GraphQL query
  const { data: inviteStatusData, loading: inviteStatusLoading, error: inviteStatusError } = useQuery(CHECK_USER_INVITE_STATUS, {
    onCompleted: (data) => {
      console.log('Search screen - invite status query result:', data);
      if (data?.checkUserInviteStatus) {
        const { inviteStatus, shouldRedirectToDashboard } = data.checkUserInviteStatus;
        console.log('Search screen - inviteStatus:', inviteStatus);
        console.log('Search screen - shouldRedirectToDashboard:', shouldRedirectToDashboard);
        
        if (inviteStatus === 'invite_verified' || shouldRedirectToDashboard) {
          console.log('User has verified invite code, allowing dashboard access');
          return; // Allow access
        } else if (inviteStatus === 'no_invite') {
          console.log('User has no invite code, redirecting to waitlist');
          navigation.reset({
            index: 0,
            routes: [{ name: 'SplashScreen' }],
          });
        } else {
          console.log('User needs to complete registration, redirecting to PostAuthInvite');
          navigation.reset({
            index: 0,
            routes: [{ name: 'SplashScreen' }],
          });
        }
      }
    },
    onError: (error) => {
      console.error('Search screen - invite status query error:', error);
      // Fallback to local storage check
      const checkLocalInviteStatus = async () => {
        try {
          const hasInviteCode = await AsyncStorage.getItem('hasInviteCode');
          const userDataString = await AsyncStorage.getItem('userData');
          console.log('Search screen - fallback hasInviteCode:', hasInviteCode);
          
          if (userDataString) {
            const userData = JSON.parse(userDataString);
            console.log('Search screen - fallback userData inviteStatus:', userData.inviteStatus);
            
            if (userData.inviteStatus === 'invite_verified') {
              console.log('User has verified invite code, allowing dashboard access');
              return; // Allow access
            } else if (userData.inviteStatus === 'no_invite') {
              console.log('User has no invite code, redirecting to waitlist');
              navigation.reset({
                index: 0,
                routes: [{ name: 'SplashScreen' }],
              });
              return;
            }
          }
          
          // Fallback to hasInviteCode check
          if (hasInviteCode !== 'true') {
            console.log('User does not have invite code access, redirecting to waitlist');
            navigation.reset({
              index: 0,
              routes: [{ name: 'SplashScreen' }],
            });
          } else {
            console.log('User has invite code access, allowing dashboard access');
          }
        } catch (error) {
          console.error('Error in fallback invite code check:', error);
          navigation.reset({
            index: 0,
            routes: [{ name: 'SplashScreen' }],
          });
        }
      };
      
      checkLocalInviteStatus();
    }
  });

  // Fetch real tasks from API
  const { data: dashboardData, loading: tasksLoading, error: tasksError, refetch: refetchDashboard } = useQuery(GET_DAILY_DASHBOARD, {
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true,
    onCompleted: (data) => {
      console.log('Search: Daily dashboard data fetched:', data);
    },
    onError: (error) => {
      console.error('Search: Error fetching daily dashboard:', error);
    }
  });

  // Mutations for updating task status
  const [updateTaskStatus] = useMutation(UPDATE_TASK_STATUS, {
    onCompleted: async (data) => {
      console.log('Search: Task status updated successfully:', data);
      // Wait 1 second then refetch the dashboard to ensure UI updates
      setTimeout(async () => {
        try {
          await refetchDashboard();
          console.log('Search: Dashboard refetched after task status update');
        } catch (error) {
          console.error('Search: Error refetching dashboard:', error);
        }
      }, 1000);
    },
    onError: (error) => {
      console.error('Error updating task status:', error);
      Alert.alert('Error', 'Failed to update task status. Please try again.');
    }
  });

  const [updateDailyDashboardTaskStatus] = useMutation(UPDATE_DAILY_DASHBOARD_TASK_STATUS, {
    onCompleted: async (data) => {
      console.log('Search: Daily dashboard task status updated successfully:', data);
      // Wait 1 second then refetch the dashboard to ensure UI updates
      setTimeout(async () => {
        try {
          await refetchDashboard();
          console.log('Search: Dashboard refetched after daily dashboard task status update');
        } catch (error) {
          console.error('Search: Error refetching dashboard:', error);
        }
      }, 1000);
    },
    onError: (error) => {
      console.error('Error updating daily dashboard task status:', error);
      Alert.alert('Error', 'Failed to update task status. Please try again.');
    }
  });

  // Transform API data to match dummy card format
  const transformTasksFromAPI = () => {
    if (!dashboardData?.getTodayTaskSchemDailyDashbOArd) {
      return [];
    }

    const dashboard = dashboardData.getTodayTaskSchemDailyDashbOArd;
    const allTasks = [];
    
    console.log('Search: Transforming tasks from API, dashboard data:', dashboard);

    // Add scheduled tasks
    if (dashboard.scheduledTasks) {
      dashboard.scheduledTasks.forEach((scheduledTask, index) => {
        const task = scheduledTask.task;
        const startTime = new Date(scheduledTask.scheduledStartTime);
        const endTime = new Date(scheduledTask.scheduledEndTime);
        
        allTasks.push({
          id: `scheduled_${index}`,
          title: task.title,
          project: task.priority, // Hardcoded project name
          time: `${startTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })} - ${endTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`,
          originalTask: task,
          isScheduled: true
        });
      });
    }

    // Add overwork tasks
    if (dashboard.overworkTasks) {
      dashboard.overworkTasks.forEach((overworkTask, index) => {
        const task = overworkTask.task;
        
        allTasks.push({
          id: `overwork_${index}`,
          title: task.title,
          project: task.priority, // Hardcoded project name
          time: "Overwork",
          originalTask: task,
          isOverwork: true
        });
      });
    }

    return allTasks;
  };

  // No dummy tasks. Show empty state when there is no data.

  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [transcript, setTranscript] = useState('Your transcription will appear here.');

  const [tasks, setTasks] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [currentTaskId, setCurrentTaskId] = useState(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [pulseAnim] = useState(new Animated.Value(1));
  const [showRecordingSentForSortification, setShowRecordingSentForSortification] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
  const [inputText, setInputText] = useState('');
  const [isTextFocused, setIsTextFocused] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [userId, setUserId] = useState(null);
  const [showImagePickerModal, setShowImagePickerModal] = useState(false);
  const [showInputOverlay, setShowInputOverlay] = useState(false);
  const [showDropdownMenu, setShowDropdownMenu] = useState(false);
  const [showSubmissionFeedback, setShowSubmissionFeedback] = useState(false);
  const [isUpdatingTask, setIsUpdatingTask] = useState(false);

  // Remove dashboard view state - only show simple task list
  const [selectedDate, setSelectedDate] = useState(new Date());
  
  // New state for image cropping
  const [selectedImage, setSelectedImage] = useState(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [croppedImage, setCroppedImage] = useState(null);

  // Audio waveform animation state
  const [waveformHeights, setWaveformHeights] = useState([...Array(20)].map(() => Math.floor(Math.random() * 10 + 5)));

  // Typing state
  const [isTyping, setIsTyping] = useState(false);
  const [inputHeight, setInputHeight] = useState(48);

  // Swipe gesture task card functionality
  const [swipedTaskId, setSwipedTaskId] = useState(null);
  const [swipeDirection, setSwipeDirection] = useState(null); // 'left' or 'right'
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [activeAction, setActiveAction] = useState(null); // 'complete', 'delete', 'edit'

  // Update tasks when API data changes
  useEffect(() => {
    if (!tasksLoading && dashboardData) {
      const transformedTasks = transformTasksFromAPI();
      console.log('Search: Setting transformed tasks:', transformedTasks.length, 'tasks');
      setTasks(transformedTasks);
    }
  }, [dashboardData, tasksLoading]);

  // Handle task status updates
  useEffect(() => {
    if (dashboardData) {
      const transformedTasks = transformTasksFromAPI();
      setTasks(transformedTasks);
    }
  }, [dashboardData]);

  // Memoize the input field container style to prevent unnecessary re-renders
  const inputFieldContainerStyle = React.useMemo(() => [
    styles.inputFieldContainer
  ], []);
  
  // Simple typing state management
  const [showBlurOverlay, setShowBlurOverlay] = useState(false);
  const [showVoiceIcon, setShowVoiceIcon] = useState(true);
  
  // TextInput ref for programmatic focus
  const textInputRef = React.useRef(null);
  
  // Handle typing with 0.5s delay for voice icon
  const handleTyping = (text) => {
    setInputText(text);
    if (text.length > 0) {
      // Hide voice icon after 0.5 seconds when typing starts
      setTimeout(() => {
        setShowVoiceIcon(false);
      }, 500);
    } else {
      // Show voice icon immediately when text is empty
      setShowVoiceIcon(true);
    }
  };

  const name = useSelector(state => state.user.name);
  const userName = name ? name.split(' ')[0] : 'Founder';
  const queueItems = useSelector(state => state.queue.items);

  // Setup network monitoring and socket connection when component mounts
  useEffect(() => {
    let socketInitialized = false;

    const setupSocket = async () => {
      try {
        const token = await AsyncStorage.getItem('userToken');
        const userData = await AsyncStorage.getItem('userData');
        if (token && userData) {
          const parsedUserData = JSON.parse(userData);
          if (parsedUserData.id) {
            setUserId(parsedUserData.id);
          }
          const socket = await initializeSocket();
          if (socket) {
            socketInitialized = true;
            console.log('Socket initialized successfully');
          } else {
            console.warn('Failed to initialize socket connection');
          }
        }
      } catch (error) {
        console.error('Error initializing socket:', error);
      }
    };
    // Initial setup
    setupNetworkMonitoring();
    setupSocket();

    // Cleanup when component unmounts
    return () => {
      cleanupNetworkMonitoring();
      if (socketInitialized) {
        closeSocket();
      }
    };
  }, []);

  const handleMenuPress = (event) => {
    setMenuPosition({
      x: event.nativeEvent.pageX,
      y: event.nativeEvent.pageY,
    });
    setShowMenu(true);
  };

  const handleMenuOption = (option) => {
    setShowMenu(false);
    if (option === 'logout') {
      Alert.alert(
        'Logout',
        'Are you sure you want to logout?',
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Logout',
            style: 'destructive',
            onPress: handleLogout,
          },
        ]
      );
    } else if (option === 'profile') {
      navigation.navigate('Profile');
    } else if (option === 'integrations') {
      navigation.navigate('Integrations');
    }
  };

  const handleDropdownMenuOption = (option) => {
    console.log('Dropdown menu option clicked:', option);
    setShowDropdownMenu(false);
    switch (option) {
      case 'all-tasks':
        console.log('Navigating to AllTasks');
        navigation.navigate('AllTasks');
        break;
      case 'integrations':
        console.log('Navigating to Integrations');
        navigation.navigate('Integrations');
        break;
      case 'profile':
        console.log('Navigating to Profile');
        navigation.navigate('Profile');
        break;
      case 'projects':
        console.log('Navigating to ProjectScreen');
        navigation.navigate('ProjectScreen');
        break;
      default:
        console.log('Unknown option:', option);
        break;
    }
  };

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: 'Microphone Permission',
          message: 'App needs access to your microphone to record audio.',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
    return true;
  };

  const startRecording = async () => {
    const permission = await requestPermissions();
    if (!permission) return;

    const audioPath = Platform.select({
      ios: 'recording.m4a',
      android: `${RNFS.DocumentDirectoryPath}/recording.m4a`,
    });

    await audioRecorderPlayer.startRecorder(audioPath);
    setIsRecording(true);
    setIsPaused(false);
  };

  const stopRecording = async () => {
    const audioFile = await audioRecorderPlayer.stopRecorder();
    setIsRecording(false);
    setIsPaused(false);
    
    // Store audio file in queue using the imported addToQueue function
    const item = {
      type: 'audio',
      content: audioFile,
      timestamp: new Date().toISOString()
    };
    await addToQueue(item);
    
    setShowRecordingSentForSortification(true);
    setInputText(''); // Clear input after voice recording
    setShowSubmissionFeedback(true);
    // Hide feedback after 2 seconds
    setTimeout(() => setShowSubmissionFeedback(false), 2000);
  };

  const pauseRecording = async () => {
    if (isRecording && !isPaused) {
      await audioRecorderPlayer.pauseRecorder();
      setIsPaused(true);
    } else if (isPaused) {
      await audioRecorderPlayer.resumeRecorder();
      setIsPaused(false);
    }
  };

  const deleteRecording = async () => {
    try {
      await audioRecorderPlayer.stopRecorder();
      setIsRecording(false);
      setIsPaused(false);
      setRecordingTime(0);
    } catch (error) {
      console.error('Error deleting recording:', error);
    }
  };

  const handleSend = async () => {
    if (isRecording) {
      await stopRecording();
    } else if (inputText.trim()) {
      // Store text message in queue using the imported addToQueue function
      const item = {
        type: 'text',
        content: inputText,
        timestamp: new Date().toISOString()
      };
      await addToQueue(item);
      
      setInputText('');
      setIsTyping(false); // Reset typing state
      setShowRecordingSentForSortification(true);
      setShowSubmissionFeedback(true);
      // Hide feedback after 2 seconds
      setTimeout(() => setShowSubmissionFeedback(false), 2000);
    } else {
      // Start recording if no text
      startRecording();
    }
  };

  const handleInputFocus = () => {
    // Set focus immediately for keyboard to open
    setIsTextFocused(true);
    
    // Show blur overlay after 0.5 seconds
    setTimeout(() => {
      setShowBlurOverlay(true);
    }, 500);
    
    // Force keyboard to open by ensuring the input is properly focused
    console.log('Input focused - keyboard should open');
  };

  const handleInputBlur = () => {
    // Remove blur overlay and reset states
    setShowBlurOverlay(false);
    setIsTextFocused(false);
  };



  const handleLogout = async () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        {
          text: "Cancel",
          style: "cancel"
        },
        {
          text: "Logout",
          onPress: async () => {
            try {
              setIsLoggingOut(true);
              // Close socket connection
              closeSocket();
              // Simulate a 2-second delay
              await new Promise(resolve => setTimeout(resolve, 2000));
              // Clear the token from AsyncStorage
              await AsyncStorage.removeItem('userToken');
              // await AsyncStorage.removeItem('userData');
              // Navigate to the splash screen
              navigation.reset({
                index: 0,
                routes: [{ name: 'SplashScreen' }],
              });
            } catch (error) {
              console.error('Logout error:', error);
            } finally {
              setIsLoggingOut(false);
            }
          },
          style: "destructive"
        }
      ]
    );
  };

  // Timer for recording time
  useEffect(() => {
    let timer;
    if (isRecording && !isPaused) {
      timer = setInterval(() => {
        setRecordingTime(prevTime => prevTime + 1);
      }, 1000);
    } else if (!isRecording && !isPaused) {
      // Only reset time when recording is completely stopped (not paused)
      setRecordingTime(0);
    }
    return () => clearInterval(timer);
  }, [isRecording, isPaused]);

  useEffect(() => {
    if (isRecording && !isPaused) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Animate waveform bars
      const waveformInterval = setInterval(() => {
        setWaveformHeights(prev => 
          prev.map(() => {
            // Create a more realistic waveform pattern
            const baseHeight = 5;
            const maxHeight = 35;
            const randomFactor = Math.random();
            const height = baseHeight + (randomFactor * (maxHeight - baseHeight));
            return Math.floor(height);
          })
        );
      }, 150);

      return () => clearInterval(waveformInterval);
    } else if (!isRecording && !isPaused) {
      // Only reset animations when recording is completely stopped (not paused)
      pulseAnim.setValue(1);
      setWaveformHeights([...Array(20)].map(() => Math.floor(Math.random() * 10 + 5)));
    }
  }, [isRecording, isPaused]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleImagePicker = async (fromCamera = false) => {
    try {
      let result;
      if (fromCamera) {
        result = await ImagePicker.launchCamera({
          mediaType: 'photo',
          includeBase64: false,
          maxHeight: 2000,
          maxWidth: 2000,
          quality: 0.9,
        });
      } else {
        result = await ImagePicker.launchImageLibrary({
          mediaType: 'photo',
          includeBase64: false,
          maxHeight: 2000,
          maxWidth: 2000,
          quality: 0.9,
        });
      }

      if (!result.assets || !result.assets[0]) return;
      const image = result.assets[0];

      // Validation: allowed types
      const allowedTypes = [
        'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/bmp', 'image/heic', 'image/heif'
      ];
      if (!allowedTypes.includes(image.type)) {
        Alert.alert('Invalid file', 'Only JPG, PNG, WEBP, BMP, HEIC images are allowed.');
        return;
      }
      // Validation: file size (max 5MB)
      if (image.fileSize && image.fileSize > 5 * 1024 * 1024) {
        Alert.alert('File too large', 'Image must be less than 5MB.');
        return;
      }

      // Set selected image and show direct crop interface
      setSelectedImage(image);
      setShowCropModal(true);
      setShowImagePickerModal(false);
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image.');
    }
  };

  const handleSaveAndUpload = async () => {
    try {
      if (!selectedImage) return;
      
      setIsLoading(true);
      
      // Open crop picker directly
      const croppedImage = await ImageCropPicker.openCropper({
        path: selectedImage.uri,
        width: 800,
        height: 600,
        cropperCircleOverlay: false,
        freeStyleCropEnabled: true,
        cropperActiveWidgetColor: '#4CAF50', // Green for active widgets
        cropperStatusBarColor: '#ffffff', // White status bar
        cropperToolbarColor: '#ffffff', // White toolbar to make buttons visible
        cropperToolbarTitle: '', // Remove title
        cropperCancelText: 'Cancel',
        cropperChooseText: 'Save', // Changed to "Save" to match your button
        cropperRotateButtonsHidden: false, // Show rotate buttons
        cropperResetButtonHidden: false, // Show reset button
        cropperResetButtonTitle: 'Reset', // Custom reset button text
      });

      // Add to queue as type 'image' with cropped image path
      const item = {
        type: 'image',
        content: croppedImage.path, // cropped image path
        timestamp: new Date().toISOString(),
      };
      await addToQueue(item);
      console.log('Added cropped image to queue:', item);
      const queue = await getQueue();
      console.log('Current queue:', queue);
      setShowRecordingSentForSortification(true);
      setShowSubmissionFeedback(true);
      // Hide feedback after 2 seconds
      setTimeout(() => setShowSubmissionFeedback(false), 2000);
    } catch (error) {
      console.error('Error cropping image:', error);
      if (error.code !== 'E_PICKER_CANCELLED') {
        Alert.alert('Error', 'Failed to crop image.');
      }
    } finally {
      setIsLoading(false);
      setShowCropModal(false);
      setSelectedImage(null);
    }
  };



  // Task card swipe gesture handlers
  const handleSwipeGesture = (taskId, event) => {
    const { translationX } = event.nativeEvent;
    
    // Update swipe state immediately for smooth animation
    if (Math.abs(translationX) > 10) {
      setSwipedTaskId(taskId);
      
      if (translationX > 0) {
        // Swipe right - show delete and edit options on the left
        setSwipeDirection('right');
        setSwipeOffset(Math.min(translationX, 50)); // Reduced offset for new layout
      } else {
        // Swipe left - show complete option on the right
        setSwipeDirection('left');
        setSwipeOffset(Math.max(translationX, -50)); // Reduced offset for new layout
      }
    }
  };

  const handleSwipeEnd = () => {
    // Snap to final position or reset
    if (Math.abs(swipeOffset) > 25) {
      // Keep the swipe open
      setSwipeOffset(swipeDirection === 'right' ? 50 : -50);
    } else {
      // Reset swipe
      resetSwipe();
    }
  };

  const resetSwipe = () => {
    setSwipedTaskId(null);
    setSwipeDirection(null);
    setSwipeOffset(0);
    setActiveAction(null);
  };

  const handleTaskAction = async (action, task) => {
    setActiveAction(action);
    
    try {
      setIsUpdatingTask(true);
      
      switch (action) {
        case 'delete':
          Alert.alert(
            'Delete Task',
            `Are you sure you want to delete "${task.title}"?`,
            [
              { text: 'Cancel', style: 'cancel' },
              { 
                text: 'Delete', 
                style: 'destructive',
                onPress: async () => {
                  try {
                    setIsUpdatingTask(true);
                    
                    // Only update the main task status - the daily dashboard will be updated via refetch
                    await updateTaskStatus({
                      variables: {
                        taskId: task.originalTask._id,
                        status: 'Deleted'
                      }
                    });

                    console.log('Task deleted successfully');
                    resetSwipe();
                  } catch (error) {
                    console.error('Error deleting task:', error);
                    Alert.alert('Error', 'Failed to delete task. Please try again.');
                  } finally {
                    setIsUpdatingTask(false);
                  }
                }
              }
            ]
          );
          break;
        case 'edit':
          console.log('Search: Edit action clicked, navigating to SubtaskDetails with taskId:', task.originalTask._id);
          resetSwipe();
          navigation.navigate('SubtaskDetails', { taskId: task.originalTask._id });
          break;
        case 'complete':
          try {
            // Only update the main task status - the daily dashboard will be updated via refetch
            await updateTaskStatus({
              variables: {
                taskId: task.originalTask._id,
                status: 'Complete'
              }
            });

            console.log('Task completed successfully');
            resetSwipe();
          } catch (error) {
            console.error('Error completing task:', error);
            Alert.alert('Error', 'Failed to complete task. Please try again.');
          } finally {
            setIsUpdatingTask(false);
          }
          break;

        default:
          resetSwipe();
      }
    } catch (error) {
      console.error('Error in handleTaskAction:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    }
  };



  return (
    <View 
      style={styles.container}
      onTouchStart={() => {
        if (showDropdownMenu) {
          setShowDropdownMenu(false);
        }
      }}
    >
      <KeyboardAvoidingView 
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        enabled={Platform.OS === 'ios'}
      >
      {/* Header */}
      <View style={styles.headerContainer}>
        <Text style={styles.heading}>Super App</Text>
        <View 
          style={styles.menuContainer}
          onTouchStart={(e) => e.stopPropagation()}
        >
          {/* Dashboard/Tasks Toggle */}
          {/* Removed dashboard toggle */}
          
          <TouchableOpacity
            style={styles.refreshButton}
            onPress={() => {
              console.log('Refresh button clicked, toggling dropdown');
              setShowDropdownMenu(!showDropdownMenu);
            }}
            onPressIn={(e) => e.stopPropagation()}
          >
            <Icon name="refresh" size={24} color="#333" />
          </TouchableOpacity>
          
          {/* Dropdown Menu */}
          {showDropdownMenu && (
            <View 
              style={styles.dropdownMenu}
              onTouchStart={(e) => e.stopPropagation()}
            >
              <TouchableOpacity 
                style={styles.dropdownMenuItem}
                onPress={() => {
                  console.log('All Tasks menu item clicked');
                  handleDropdownMenuOption('all-tasks');
                }}
                onPressIn={(e) => e.stopPropagation()}
              >
                <Text style={styles.dropdownMenuText}>All Tasks</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.dropdownMenuItem}
                onPress={() => {
                  console.log('Integrations menu item clicked');
                  handleDropdownMenuOption('integrations');
                }}
                onPressIn={(e) => e.stopPropagation()}
              >
                <Text style={styles.dropdownMenuText}>Integrations</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.dropdownMenuItem}
                onPress={() => {
                  console.log('Profile menu item clicked');
                  handleDropdownMenuOption('profile');
                }}
                onPressIn={(e) => e.stopPropagation()}
              >
                <Text style={styles.dropdownMenuText}>Profile</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.dropdownMenuItem}
                onPress={() => {
                  console.log('Projects menu item clicked');
                  handleDropdownMenuOption('projects');
                }}
                onPressIn={(e) => e.stopPropagation()}
              >
                <Text style={styles.dropdownMenuText}>Projects</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      {/* Queue Modal */}
      {showQueue && (
        <Modal
          animationType="slide"
          transparent={true}
          visible={showQueue}
          onRequestClose={() => setShowQueue(false)}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Queue Items</Text>
              <ScrollView>
                {queueItems.map((item, index) => (
                  <View key={index} style={styles.queueItem}>
                    <Text style={styles.itemType}>Type: {item.type}</Text>
                    <Text style={styles.itemContent}>Content: {item.content}</Text>
                    <Text style={styles.itemTimestamp}>Time: {item.timestamp}</Text>
                  </View>
                ))}
              </ScrollView>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowQueue(false)}
              >
                <Text style={styles.closeButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

             {/* Greeting Section */}
       <View style={styles.greetingContainer}>
         <Text style={styles.greetingText}>Hello {userName}</Text>
         {/* <TouchableOpacity onPress={() => navigation.navigate('AllTasks')}>
           <Text style={styles.clickableText}>All Tasks</Text>
         </TouchableOpacity>
         <TouchableOpacity onPress={() => navigation.navigate('Integrations')}>
           <Text style={styles.clickableText}>Integrations</Text>
         </TouchableOpacity>
         <TouchableOpacity onPress={() => navigation.navigate('ProjectScreen')}>
           <Text style={styles.clickableText}>Project Screen</Text>
         </TouchableOpacity>
         <TouchableOpacity onPress={() => navigation.navigate('ProjectDetails')}>
           <Text style={styles.clickableText}>Project Details screen</Text>
         </TouchableOpacity> */}

         <Text style={styles.subtitleText}>Be productive today!</Text>
         <Text style={styles.hintText}>Swipe left to complete/fail tasks • Swipe right to edit/delete • Long press to reset</Text>
       </View>

       {/* Submission Feedback */}
       {showSubmissionFeedback && (
         <View style={styles.submissionFeedback}>
           <Icon name="check-circle" size={20} color="#4CAF50" />
           <Text style={styles.submissionFeedbackText}>Sent successfully!</Text>
         </View>
       )}

             {/* Main Content Area */}
       <View style={styles.mainContentContainer}>
         {/* Removed Daily Dashboard View */}
         <View style={styles.tasksContainer}>
             <ScrollView 
               style={styles.tasksScrollView} 
               showsVerticalScrollIndicator={true}
               indicatorStyle="black"
               onScrollBeginDrag={() => {
                 if (swipedTaskId) {
                   resetSwipe();
                 }
               }}
              >
                {tasks.length === 0 ? (
                  <View style={styles.emptyStateContainer}>
                    <Text style={styles.emptyStateTitle}>We’re analyzing your profile</Text>
                    <Text style={styles.emptyStateSubtitle}>Your daily dashboard will be visible here shortly.</Text>
                  </View>
                ) : (
                tasks.map((task) => (
                 <View key={task.id} style={styles.taskCardContainer}>
                   {/* Swipe Actions Background */}
                   {swipedTaskId === task.id && (
                     <View style={[
                       styles.swipeActionsBackground,
                       swipeDirection === 'right' ? styles.swipeLeftBackground : styles.swipeRightBackground
                     ]}>
                       {swipeDirection === 'right' && (
                         <View style={styles.swipeLeftActionsContainer}>
                           <TouchableOpacity
                             style={[
                               styles.swipeActionButton,
                               styles.deleteActionButton,
                               activeAction === 'delete' && styles.activeActionButton
                             ]}
                             onPress={() => handleTaskAction('delete', task)}
                           >
                             <Icon name="delete" size={24} color={activeAction === 'delete' ? 'white' : 'black'} />
                           </TouchableOpacity>
                           <TouchableOpacity
                             style={[
                               styles.swipeActionButton,
                               styles.editActionButton,
                               activeAction === 'edit' && styles.activeActionButton
                             ]}
                             onPress={() => handleTaskAction('edit', task)}
                           >
                             <Icon name="edit" size={24} color={activeAction === 'edit' ? 'white' : 'black'} />
                           </TouchableOpacity>
                         </View>
                       )}
                       {swipeDirection === 'left' && (
                         <View style={styles.swipeRightActionsContainer}>
                           <TouchableOpacity
                             style={[
                               styles.swipeActionButton,
                               styles.completeActionButton,
                               activeAction === 'complete' && styles.activeActionButton
                             ]}
                             onPress={() => handleTaskAction('complete', task)}
                           >
                             <Icon name="check-circle" size={24} color={activeAction === 'complete' ? 'white' : 'black'} />
                           </TouchableOpacity>
                         </View>
                       )}
                     </View>
                   )}
                   
                   {/* Task Card */}
                   <PanGestureHandler
                     onGestureEvent={(event) => handleSwipeGesture(task.id, event)}
                     onHandlerStateChange={(event) => {
                       if (event.nativeEvent.state === State.END) {
                         handleSwipeEnd();
                       }
                     }}
                     activeOffsetX={[-10, 10]}
                   >
                     <Animated.View
                       style={[
                         styles.taskCard,
                         {
                           width: swipedTaskId === task.id && swipeDirection === 'right' ? '70%' : 
                                  swipedTaskId === task.id && swipeDirection === 'left' ? '85%' : '100%',
                           alignSelf: swipedTaskId === task.id && swipeDirection === 'right' ? 'flex-end' : 'flex-start',
                           zIndex: 1,
                         }
                       ]}
                     >
                                                <TouchableOpacity
                           style={styles.taskCardContent}
                           onPress={() => {
                             if (swipedTaskId === task.id) {
                               resetSwipe();
                             } else {
                               // Navigate to subtask details when task card is pressed
                               console.log('Search: Navigating to SubtaskDetails with taskId:', task.originalTask._id);
                               navigation.navigate('SubtaskDetails', { taskId: task.originalTask._id });
                             }
                           }}
                           onLongPress={() => {
                             Alert.alert(
                               'Reset Task Status',
                               `Do you want to reset "${task.title}" to Incomplete?`,
                               [
                                 { text: 'Cancel', style: 'cancel' },
                                 { 
                                   text: 'Reset', 
                                   style: 'default',
                                   onPress: async () => {
                                     try {
                                       setIsUpdatingTask(true);
                                       
                                       // Only update the main task status - the daily dashboard will be updated via refetch
                                       await updateTaskStatus({
                                         variables: {
                                           taskId: task.originalTask._id,
                                           status: 'Incomplete'
                                         }
                                       });

                                       console.log('Task reset to incomplete successfully');
                                     } catch (error) {
                                       console.error('Error resetting task:', error);
                                       Alert.alert('Error', 'Failed to reset task. Please try again.');
                                     } finally {
                                       setIsUpdatingTask(false);
                                     }
                                   }
                                 }
                               ]
                             );
                           }}
                           disabled={isUpdatingTask}
                         >
                                                    <View style={styles.taskHeaderContainer}>
                             <Text style={styles.taskTitle}>{task.title}</Text>
                             {isUpdatingTask && (
                               <ActivityIndicator size="small" color="#4CAF50" style={styles.taskLoadingIndicator} />
                             )}
                           </View>
                           <View style={styles.taskDivider} />
                           <View style={styles.taskTagsContainer}>
                             <View style={styles.taskTag}>
                               <Text style={styles.taskTagText}>{task.project}</Text>
                             </View>
                             <View style={styles.timeTag}>
                               <Text style={styles.timeTagText}>{task.time}</Text>
                             </View>
                             {/* Task status removed as requested - only show when marked complete/failed/deleted */}
                           </View>
                       </TouchableOpacity>
                     </Animated.View>
                   </PanGestureHandler>
                  </View>
                ))
                )}
             </ScrollView>
           </View>
         </View>

      {/* Menu Overlay */}
      <Modal
        visible={showMenu}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowMenu(false)}
      >
        <Pressable
          style={styles.overlay}
          onPress={() => setShowMenu(false)}
        >
          <Animated.View
            style={[
              styles.menu,
              {
                top: menuPosition.y,
                left: Dimensions.get('window').width - 150,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => handleMenuOption('profile')}
            >
              <Text style={styles.menuItemText}>Your Profile</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => handleMenuOption('integrations')}
            >
              <Text style={styles.menuItemText}>Integrations</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => handleMenuOption('logout')}
            >
              <Text style={styles.menuItemText}>Logout</Text>
            </TouchableOpacity>
          </Animated.View>
        </Pressable>
      </Modal>

      {/* Input Overlay */}
      <Modal
        visible={showInputOverlay}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowInputOverlay(false)}
      >
        <Pressable style={styles.inputOverlay} onPress={() => setShowInputOverlay(false)}>
          <View style={styles.inputModalContent}>
            <TextInput
              style={styles.modalInputField}
              placeholder="Type your task here..."
              value={inputText}
              onChangeText={(text) => {
                setInputText(text);
                setIsTyping(text.length > 0);
                
                // Calculate dynamic height based on content
                const lineHeight = 24; // Better line height estimate
                const minHeight = 48;
                const maxHeight = 200; // Maximum height before scrolling
                
                // Count actual lines by counting newlines and estimating word wrap
                const lines = text.split('\n').length;
                const estimatedWrappedLines = Math.ceil(text.length / 25); // Better character per line estimate
                const totalLines = Math.max(lines, estimatedWrappedLines);
                
                const contentHeight = Math.max(totalLines * lineHeight, minHeight);
                const newHeight = Math.min(contentHeight, maxHeight);
                
                setInputHeight(newHeight);
              }}
              multiline={true}
              numberOfLines={3}
              maxLength={2000}
              placeholderTextColor="#999"
              autoFocus={true}
              onBlur={handleInputBlur}
              textAlignVertical="top"
            />
            <View style={styles.modalInputButtons}>
              {/* <TouchableOpacity
                style={styles.modalImageButton}
                onPress={() => setShowImagePickerModal(true)}
              >
                <Icon name="photo-camera" size={24} color="#333" />
              </TouchableOpacity> */}
              <TouchableOpacity
                style={styles.modalSendButton}
                onPress={() => {
                  if (inputText.trim()) {
                    handleSend();
                    setShowInputOverlay(false);
                  }
                }}
              >
                <Icon name="send" size={24} color="white" />
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* Image Picker Modal */}
      <Modal
        visible={showImagePickerModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowImagePickerModal(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setShowImagePickerModal(false)}>
          <View style={[styles.menu, { bottom: '10%', left: '5%' }]}>  
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => handleImagePicker(true)}
            >
              <Text style={styles.menuItemText}>Camera</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => handleImagePicker(false)}
            >
              <Text style={styles.menuItemText}>Gallery</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      {/* Direct Image Crop Modal */}
      <Modal
        visible={showCropModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCropModal(false)}
      >
        <View style={styles.directCropModalContainer}>
          <View style={styles.directCropModalContent}>
            {/* Header with Super App title and profile icon */}
          
            
            {/* Image Container */}
            {selectedImage && (
              <View style={styles.directCropImageWrapper}>
                <TouchableOpacity 
                  style={styles.directCropImageContainer}
                  onPress={handleSaveAndUpload}
                  activeOpacity={0.9}
                >
                  <Image 
                    source={{ uri: selectedImage.uri }} 
                    style={styles.directCropImage}
                    resizeMode="contain"
                  />
                </TouchableOpacity>
                <Text style={styles.directCropHint}>Tap image to crop</Text>
              </View>
            )}
            
            {/* Save and Upload Button */}
            <TouchableOpacity
              style={[styles.saveUploadButton, isLoading && styles.saveUploadButtonDisabled]}
              onPress={handleSaveAndUpload}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveUploadButtonText}>Save and Upload</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>



      {/* Blurred Background Overlay - appears when input is focused */}
      {showBlurOverlay && (
        <TouchableOpacity 
          style={styles.blurredOverlay} 
          activeOpacity={1}
          onPress={() => {
            setShowBlurOverlay(false);
            setIsTextFocused(false);
            setShowVoiceIcon(true);
            // setInputText(''); // Clear input when clicking outside
            if (textInputRef.current) {
              textInputRef.current.blur();
            }
          }}
        >
          <View style={styles.blurredContent} />
        </TouchableOpacity>
      )}

      {/* Bottom Input Interface - 25% height */}
      <View style={[
        styles.bottomInputContainer, 
        isTextFocused && styles.bottomInputContainerFocused
      ]}>
        {isRecording || isPaused ? (
          // Audio Recording UI
          <View style={styles.audioRecordingContainer}>
            <View style={styles.audioRecordingBar}>
              {/* Time Display */}
              <Text style={[styles.recordingTimeText, isPaused && styles.pausedText]}>
                {formatTime(recordingTime)}{isPaused ? ' (PAUSED)' : ''}
              </Text>
              
              {/* Audio Waveform Visualization */}
              <View style={styles.audioWaveformContainer}>
                {waveformHeights.map((height, index) => (
                  <View
                    key={index}
                    style={[
                      styles.audioWaveformBar,
                      {
                        height: height,
                        backgroundColor: isRecording && !isPaused ? '#ffffff' : '#cccccc'
                      }
                    ]}
                  />
                ))}
              </View>
              
              {/* Delete Button */}
              <TouchableOpacity 
                style={styles.deleteRecordingButton}
                onPress={deleteRecording}
              >
                <Icon name="delete" size={20} color="#ffffff" />
              </TouchableOpacity>
              
              {/* Pause Button */}
              <TouchableOpacity 
                style={styles.pauseRecordingButton}
                onPress={pauseRecording}
              >
                <Icon name={isPaused ? "play-arrow" : "pause"} size={20} color="#ffffff" />
              </TouchableOpacity>
            </View>
            
            {/* Send Button */}
            <TouchableOpacity 
              style={styles.audioSendButton}
              onPress={stopRecording}
            >
              <Icon name="send" size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
        ) : (
          // Normal Input UI
          <View style={styles.inputBarContainer}>
            {/* Gallery Icon */}
            <TouchableOpacity 
              style={styles.galleryIcon}
              onPress={() => setShowImagePickerModal(true)}
            >
              <Icon name="photo-library" size={24} color="#333" />
            </TouchableOpacity>

            {/* Main Input Field */}
            <View style={inputFieldContainerStyle}>
              <TextInput
                ref={textInputRef}
                style={[styles.mainInputField]}
                placeholder="Ask me anything..."
                placeholderTextColor="#999"
                value={inputText}
                onChangeText={handleTyping}
                onContentSizeChange={(event) => {
                  const { height } = event.nativeEvent.contentSize;
                  console.log('Content height:', height, 'Max height:', screenHeight * 0.7);
                }}
                multiline={true}
                maxLength={2000}
                onFocus={handleInputFocus}
                onBlur={handleInputBlur}
                textAlignVertical="top"
                keyboardType="default"
                returnKeyType="default"
                blurOnSubmit={false}
                autoCorrect={true}
                autoCapitalize="sentences"
                spellCheck={true}
                editable={true}
                selectTextOnFocus={false}
              />
              
              {/* Microphone Icon inside input field - only show when not typing */}
              {showVoiceIcon && (
                <TouchableOpacity 
                  style={styles.micIcon}
                  onPress={handleSend}
                >
                  <Icon name="mic" size={24} color="#fff" />
                </TouchableOpacity>
              )}
            </View>

            {/* Send Button */}
            <TouchableOpacity 
              style={styles.sendButton}
              onPress={() => {
                if (inputText.trim()) {
                  handleSend();
                }
              }}
            >
              <Icon name="send" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        )}
      </View>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    width: '90%',
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  queueItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ccc',
  },
  itemType: {
    fontWeight: 'bold',
  },
  itemContent: {
    color: '#666',
  },
  itemTimestamp: {
    color: '#999',
    fontSize: 12,
  },
  closeButton: {
    backgroundColor: '#4caf50',
    padding: 10,
    borderRadius: 5,
    marginTop: 15,
  },
  closeButtonText: {
    color: 'white',
    textAlign: 'center',
  },
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    zIndex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  menu: {
    position: 'absolute',
    backgroundColor: '#2d2d2d',
    borderRadius: 10,
    padding: 10,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  menuItem: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#444',
  },
  menuItemText: {
    fontSize: 16,
    color:'white'
  },
  userButton: {
    backgroundColor: '#4CAF50',
    padding: 5,
    borderRadius: 5,
    marginRight: 10,
  },
  userButtonText: {
    color:'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  logoutButton: {
    backgroundColor: '#f44336',
    padding: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  scrollView: {
    flex: 1,
    padding: 10,
    display: 'flex',
    flexDirection:'column',
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    zIndex: 999998,
  },
  buttonRow: {
    flex:0.08,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 5,
  },
  loaderMessages: {
    flex:0.04,
    padding: 10,
    width:'100%',
  },

  ChatSectionContainer: {
    flex: 0.72,
    borderRadius: 10,
  },
  topSection: {
    flex: 0.4,
  },
  heading: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
  },
  refreshButton: {
    padding: 5,
  },
  toggleButton: {
    padding: 5,
    marginRight: 8,
  },
  menuContainer: {
    position: 'relative',
    zIndex: 999999,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 40,
    right: 0,
    backgroundColor: '#000000',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 0,
    minWidth: 150,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 999999999,
  },
  dropdownMenuItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    zIndex: 999999999,
  },
  dropdownMenuText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  greetingContainer: {
    marginTop: 10,
    marginBottom: 10,
    paddingHorizontal: 15,
  },
  greetingText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 2,
  },
  userNameText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  subtitleText: {
    fontSize: 16,
    color: '#666',
    marginTop: 0,
  },
  hintText: {
    fontSize: 12,
    color: '#999',
    marginTop: 5,
    fontStyle: 'italic',
  },
  clickableText: {
    fontSize: 16,
    color: '#4CAF50',
    fontWeight: '600',
    marginVertical: 5,
    textDecorationLine: 'underline',
  },
  tasksScrollView: {
    flex: 1,
    paddingHorizontal: 15,
  },
  mainContentContainer: {
    flex: 0.85, // 85% of screen height
  },
  tasksContainer: {
    flex: 1,
    paddingVertical: 10, // Add more padding to avoid overlap with bottom input
  },
  taskCard: {
    backgroundColor: '#ffffff',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    position: 'relative',
    zIndex: 1,
  },
  taskTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  taskHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  taskLoadingIndicator: {
    marginLeft: 10,
  },
  taskDivider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginBottom: 10,
  },
  taskTagsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  taskTag: {
    backgroundColor: '#333',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  taskTagText: {
    fontSize: 12,
    color: 'white',
    fontWeight: '500',
  },
  timeTag: {
    backgroundColor: '#333',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  timeTagText: {
    fontSize: 12,
    color: 'white',
    fontWeight: '500',
  },
  statusTag: {
    backgroundColor: '#666',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    marginLeft: 8,
  },
  statusComplete: {
    backgroundColor: '#4CAF50',
  },
  statusFailed: {
    backgroundColor: '#f44336',
  },
  statusDeleted: {
    backgroundColor: '#9E9E9E',
  },
  statusTagText: {
    fontSize: 10,
    color: 'white',
    fontWeight: '500',
  },
  resultBox: {
    marginTop: 30,
    backgroundColor: '#1f1f1f',
    padding: 15,
    borderRadius: 10,
  },
  label: {
    color: '#888',
    fontSize: 14,
  },
  resultText: {
    fontSize: 18,
    marginTop: 5,
  },
  loadingContainer: {
    marginTop: 20,
    alignItems: 'center',
  },
  loadingText: {
    color: '#333',
    marginTop: 10,
  },

  tasksHeading: {
    fontSize: 20,
    color: '#333',
    fontWeight: 'bold',
    marginBottom: 15,
  },
  taskDescription: {
    color: '#333',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  taskDetails: {
    marginTop: 5,
  },
  priority: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  reason: {
    color: '#666',
    fontSize: 14,
    marginBottom: 5,
  },
  time: {
    color: '#666',
    fontSize: 14,
    marginBottom: 5,
  },
  dependencies: {
    color: '#666',
    fontSize: 14,
    fontStyle: 'italic',
  },
  transcriptHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  editButton: {
    backgroundColor: '#4caf50',
    padding: 8,
    borderRadius: 5,
  },
  recordingSent: {
    marginTop: 20,
    textAlign: 'center',
    color: '#4caf50',
    fontSize: 16,
  },
 
  editButtonText: {
    fontSize: 14,
  },
  editInput: {
    backgroundColor: '#f5f5f5',
    color: '#333',
    padding: 10,
    borderRadius: 5,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  editButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 10,
    gap: 10,
  },
  cancelButton: {
    backgroundColor: '#f44336',
  },
  submitButton: {
    backgroundColor: '#4caf50',
  },
  recordingContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#f5f5f5',
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    display:'flex',
    flexDirection:'row'
  },
  inputContainer: {
    flex: 0.8,
    marginRight: 10,
  },
  inputField: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 25,
    padding: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#ddd',
    maxHeight: 80,
  },
  recordButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  recordingButton: {
    backgroundColor: '#f44336',
  },
  recordingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
  },
  recordingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#f44336',
    marginRight: 5,
  },
  recordingText: {
    fontSize: 16,
  },
  recordingSent:{
    marginTop:20,
    color:'#333',
    fontWeight:'300',
    fontSize:15,
    textAlign:'right'
  },
  recordingTimer: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
  },
  myTasksButton: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    marginBottom:10,
    alignItems: 'center',
  },
  myTasksButtonText: {
    color: 'white',
    fontSize: 16,
  },
  statusButton: {
    padding: 8,
    borderRadius: 5,
    marginBottom: 5,
    alignSelf: 'flex-start',
  },
  statusButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },

  // Bottom Input Interface Styles
  bottomInputContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 2,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'flex-end', // Align to bottom to allow expansion upward
    paddingBottom: Platform.OS === 'android' ? 10 : 0, // Adjust for mobile navigation bar
    zIndex: 10, // Ensure it's above other content
  },
  bottomInputContainerFocused: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'transparent',
    zIndex: 10, // Above the blurred overlay
    paddingHorizontal: 2,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'flex-end', // Align to bottom to allow expansion upward
  },
  inputBarContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end', // Align to bottom to allow expansion upward
    paddingHorizontal: 5,
    paddingVertical: 8,
    width: '97%',
    maxWidth: 400,
  },
  galleryIcon: {
    padding: 4,
    marginRight: 2,
    marginBottom: 6,
  
  },
  inputFieldContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end', // Align to bottom for expanding input
    backgroundColor: '#000000',
    borderRadius: 25,
    paddingHorizontal: 15,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
    position: 'relative',
    minHeight: 48, // Minimum height
    maxHeight: screenHeight * 0.7, // 70% of screen height
    height: 'auto', // Allow natural height expansion
    zIndex: 10, // Ensure it's above the blurred overlay
  },
  mainInputField: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 0,
    paddingHorizontal: 0,
    color: '#ffffff',
    backgroundColor: 'transparent',
    borderWidth: 0,
    textAlignVertical: 'top', // Align text to top for multiline
    minHeight: 24, // Minimum height for the text input
  },
  micIcon: {
    position: 'absolute',
    right: 15,
    bottom: 8, // Position at bottom
    padding: 5,
  },
  sendButton: {
    backgroundColor: '#000000',
    padding: 5,
    borderRadius: 20,
    marginLeft: 2,
    marginBottom: 8,
  
  },

  // Input Overlay Styles
  inputOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  inputModalContent: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    width: '90%',
    maxWidth: 400,
    minHeight: 200,
  },
  modalInputField: {
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#ddd',
    minHeight: 100,
    textAlignVertical: 'top',
    marginBottom: 15,
  },
  modalInputButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalImageButton: {
    backgroundColor: '#f0f0f0',
    padding: 12,
    borderRadius: 25,
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSendButton: {
    backgroundColor: '#333',
    padding: 12,
    borderRadius: 25,
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Direct Crop Modal Styles
  directCropModalContainer: {
    flex: 1,
  },
  directCropModalContent: {
    flex: 1,
    backgroundColor: 'white',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 30,
  },
  directCropHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  directCropTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
  },
  directCropProfileIcon: {
    padding: 5,
  },
  directCropImageWrapper: {
    flex: 1,
    marginBottom: 20,
  },
  directCropImageContainer: {
    flex: 1,
    marginBottom: 10,
  },
  directCropHint: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  directCropImage: {
    width: '100%',
    height: '100%',
  },
  saveUploadButton: {
    backgroundColor: '#000000',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#000000',
  },
  saveUploadButtonDisabled: {
    backgroundColor: '#cccccc',
    borderColor: '#cccccc',
  },
  saveUploadButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },


  blurredOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)', // Semi-transparent dark overlay
    zIndex: 1, // Ensure it's above other content
  },
  blurredContent: {
    flex: 1,
    backgroundColor: 'transparent', // Transparent content
  },

  // Audio Recording UI Styles
  audioRecordingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 10,
    width: '100%',
  },
  audioRecordingBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000000',
    borderRadius: 25,
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginRight: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  recordingTimeText: {
    fontSize: 14,
    color: '#cccccc',
    fontWeight: '500',
    marginRight: 15,
    minWidth: 40,
  },
  pausedText: {
    color: '#ff9800', // Orange color for paused state
  },
  audioWaveformContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 30,
    marginRight: 15,
  },
  audioWaveformBar: {
    width: 2,
    marginHorizontal: 1,
    backgroundColor: '#ffffff',
    borderRadius: 1,
  },
  deleteRecordingButton: {
    padding: 8,
    marginRight: 10,
  },
  pauseRecordingButton: {
    padding: 8,
  },
  audioSendButton: {
    backgroundColor: '#000000',
    padding: 10,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },

  // Swipe Gesture Styles
  taskCardContainer: {
    position: 'relative',
    marginBottom: 10,
    overflow: 'hidden',
  },
  taskCardContent: {
    flex: 1,
  },
  swipeActionsBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
  },
  swipeRightBackground: {
    justifyContent: 'flex-end',
    paddingRight: 0,
  },
  swipeLeftBackground: {
    justifyContent: 'flex-start',
    paddingLeft: 0,
  },
  swipeActionButton: {
    height: '100%',
    borderRadius:6,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
  },
  completeActionButton: {
    width: '98%',
    marginRight: 0,
    borderWidth:1,
  },
  failActionButton: {
    width: '50%',
    marginLeft: 0,
    backgroundColor:'#f44336'
  },
  deleteActionButton: {
    width: '46%',
    marginLeft: 0,
    marginRight: 5,
    color: 'black',
    borderWidth:1,
  },
  editActionButton: {
    width: '46%',
    marginLeft: 0,
    borderWidth:1,
  },
  swipeLeftActionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '98%',
    width:'30%'
  },
  swipeRightActionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '98%',
    width:'15%'
  },
  activeActionButton: {
    backgroundColor: '#333',
  },
  submissionFeedback: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F5E8',
    paddingHorizontal: 15,
    paddingVertical: 8,
    marginHorizontal: 15,
    marginBottom: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  submissionFeedbackText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  emptyStateContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyStateSubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
});

export default Search;