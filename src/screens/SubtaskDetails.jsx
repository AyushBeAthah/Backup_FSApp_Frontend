import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TextInput, TouchableOpacity, Alert, Linking, Platform, Modal, Image, Dimensions, Pressable } from 'react-native';
import { useQuery, useMutation, gql } from '@apollo/client';
import { client } from '../config/apollo';
import DateTimePicker from '@react-native-community/datetimepicker';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { Picker } from '@react-native-picker/picker';
import { openEmailMessage } from '../utils/outlookUtils';
import FileViewer from 'react-native-file-viewer';
import ImageViewer from 'react-native-image-zoom-viewer';
import RNFS from 'react-native-fs';
import Share from 'react-native-share';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import * as ImagePicker from 'react-native-image-picker';
import { GET_USER_PROJECTS_BASIC } from '../graphql/queries/projects';
import { ASSOCIATE_TASK_WITH_PROJECT } from '../graphql/mutations/projects';
import { uploadToCloudinary } from '../utils/cloudinaryUtils';
import TaskActivities from '../components/TaskActivities';

const GET_TASK_DETAILS = gql`
  query TaskDetails($taskId: String!) {
    taskDetails(taskId: $taskId) {
      _id
      title
      description
      priority
      status
      estimatedTime
      createdAt
      remark
      dueDate
      emailId
      inputType
      emailUrl
      referenceLink
      contactInfo {
        name
        organization
        email
        phone
      }
      audioUrl
      imageUrl
      eisenhowerQuadrant
      hasAttachments
      projectAssociated {
        projectId
        projectName
      }
      attachments {
        id
        name
        contentType
        size
        isInline
        lastModifiedDateTime
        contentBytes
      }
      comments {
        text
        imageUrl
        createdAt
      }
    }
  }
`;

const UPDATE_TASK = gql`
  mutation UpdateTask($input: UpdateTaskInput!) {
    userUpdateTask(input: $input) {
      _id
      title
      description
      remark
      dueDate
      priority
      estimatedTime
      status
    }
  }
`;

const ADD_COMMENT_TO_TASK = gql`
  mutation AddCommentToTask($input: AddCommentInput!) {
    addCommentToTask(input: $input) {
      title
      comments {
        text
        imageUrl
        createdAt
      }
    }
  }
`;


// Helper functions
const formatDate = (dateString) => {
  if (!dateString) return 'Not available';
  return new Date(dateString).toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

// Function to clean description by removing Task Start Time and Task End Time lines
const cleanDescription = (description) => {
  if (!description) return '';
  
  // Split the description into lines
  const lines = description.split('\n');
  
  // Filter out lines that contain "Task Start Time:" or "Task End Time:"
  const cleanedLines = lines.filter(line => {
    const trimmedLine = line.trim();
    return !trimmedLine.startsWith('Task Start Time:') && 
           !trimmedLine.startsWith('Task End Time:');
  });
  
  // Join the remaining lines back together
  return cleanedLines.join('\n').trim();
};

// Function to render description with reference links and contact info
const renderDescriptionWithLinksAndContact = (description, referenceLink, contactInfo) => {
  const components = [];
  
  // Add description text
  if (description) {
    const cleanedDesc = cleanDescription(description);
    if (cleanedDesc) {
      components.push(
        <Text key="description" style={styles.descriptionLine}>
          {cleanedDesc}
        </Text>
      );
    }
  }
  
  // Add reference links
  if (referenceLink && Array.isArray(referenceLink) && referenceLink.length > 0) {
    referenceLink.forEach((link, index) => {
      if (link && isValidUrl(link)) {
        components.push(
          <TouchableOpacity 
            key={`link-${index}`}
            style={styles.linkContainer}
            onPress={() => handleReferenceLinkPress(link)}
          >
            <MaterialIcons name="link" size={16} color="#007AFF" />
            <Text style={styles.linkText}>{link}</Text>
          </TouchableOpacity>
        );
      }
    });
  }
  
  // Add contact info
  if (contactInfo) {
    if (contactInfo.name) {
      components.push(
        <View key="contact-name" style={styles.contactInfoContainer}>
          <MaterialIcons name="person" size={16} color="#666" />
          <Text style={styles.contactInfoText}>{contactInfo.name}</Text>
        </View>
      );
    }
    
    if (contactInfo.organization) {
      components.push(
        <View key="contact-org" style={styles.contactInfoContainer}>
          <MaterialIcons name="business" size={16} color="#666" />
          <Text style={styles.contactInfoText}>{contactInfo.organization}</Text>
        </View>
      );
    }
    
    if (contactInfo.email) {
      components.push(
        <TouchableOpacity 
          key="contact-email" 
          style={styles.contactInfoContainer}
          onPress={() => {
            if (contactInfo.email) {
              Linking.openURL(`mailto:${contactInfo.email}`).catch(() => {
                Alert.alert('Error', 'Could not open email app');
              });
            }
          }}
        >
          <MaterialIcons name="email" size={16} color="#007AFF" />
          <Text style={styles.contactInfoText}>{contactInfo.email}</Text>
        </TouchableOpacity>
      );
    }
    
    if (contactInfo.phone) {
      components.push(
        <TouchableOpacity 
          key="contact-phone" 
          style={styles.contactInfoContainer}
          onPress={() => {
            if (contactInfo.phone) {
              Linking.openURL(`tel:${contactInfo.phone}`).catch(() => {
                Alert.alert('Error', 'Could not open phone app');
              });
            }
          }}
        >
          <MaterialIcons name="phone" size={16} color="#007AFF" />
          <Text style={styles.contactInfoText}>{contactInfo.phone}</Text>
        </TouchableOpacity>
      );
    }
  }
  
  return components.length > 0 ? components : null;
};

const formatDueDate = (date) => {
  if (!date) return 'No due date';
  
  const now = new Date();
  const dueDate = new Date(date);
  const diffTime = dueDate - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) {
    return `Overdue by ${Math.abs(diffDays)} day${Math.abs(diffDays) !== 1 ? 's' : ''}`;
  } else if (diffDays === 0) {
    return 'Due today';
  } else if (diffDays === 1) {
    return 'Due tomorrow';
  } else if (diffDays <= 7) {
    return `Due in ${diffDays} days`;
  } else {
    return dueDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }
};

const getEisenhowerQuadrantDisplay = (quadrant) => {
  if (!quadrant) return 'Not specified';
  
  if (typeof quadrant === 'string') {
    const match = quadrant.match(/^(\d+)-(.+)$/);
    if (match) {
      const quadrantNumber = match[1];
      const action = match[2];
      
      const quadrantMap = {
        '1': 'Quadrant I - Urgent and Important (Do First)',
        '2': 'Quadrant II - Important, but Not Urgent (Schedule)',
        '3': 'Quadrant III - Urgent, but Not Important (Delegate)',
        '4': 'Quadrant IV - Not Urgent and Not Important (Eliminate)'
      };
      
      return quadrantMap[quadrantNumber] || `${quadrant} - ${action}`;
    }
  }
  
  const legacyQuadrantMap = {
    'Q1': 'Quadrant I - Urgent and Important (Do First)',
    'Q2': 'Quadrant II - Important, but Not Urgent (Schedule)',
    'Q3': 'Quadrant III - Urgent, but Not Important (Delegate)',
    'Q4': 'Quadrant IV - Not Urgent and Not Important (Eliminate)'
  };
  
  return legacyQuadrantMap[quadrant] || quadrant;
};

  const getEisenhowerQuadrantColor = (quadrant) => {
    if (!quadrant) return '#666666';
    
    if (typeof quadrant === 'string') {
      const match = quadrant.match(/^(\d+)-(.+)$/);
      if (match) {
        const quadrantNumber = match[1];
        
        const colorMap = {
          '1': '#ff4444',
          '2': '#00C851',
          '3': '#ffbb33',
          '4': '#666666'
        };
        
        return colorMap[quadrantNumber] || '#666666';
      }
    }
    
    const legacyColorMap = {
      'Q1': '#ff4444',
      'Q2': '#00C851',
      'Q3': '#ffbb33',
      'Q4': '#666666'
    };
    
    return legacyColorMap[quadrant] || '#666666';
  };

  const getStatusColor = (status) => {
    if (!status) return '#000000';
    
    switch (status) {
      case 'Complete':
        return '#00C851';
      case 'Failed':
        return '#ff4444';
      case 'Deleted':
        return '#666666';
      default:
        return '#000000';
    }
  };

const formatFileSize = (bytes) => {
  if (!bytes) return 'Unknown size';
  
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  if (bytes === 0) return '0 Bytes';
  
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
};

const isValidUrl = (url) => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

const getReferenceLinks = (referenceLink) => {
  if (!referenceLink) return [];
  
  if (Array.isArray(referenceLink)) {
    return referenceLink.filter(link => link && typeof link === 'string');
  }
  
  if (typeof referenceLink === 'string') {
    return [referenceLink];
  }
  
  return [];
};

const getDisplayName = (url, index) => {
  const displayNames = [
    'foundersuperapp/ikhf',
    'foundersuperapp/ikgnkd', 
    'foundersuperapp/idnvo',
    'foundersuperapp/dnkjds'
  ];
  
  return displayNames[index] || `foundersuperapp/project${index + 1}`;
};

const handleReferenceLinkPress = (url) => {
  if (!url) {
    Alert.alert('Error', 'No valid reference link available');
    return;
  }
  
  if (!isValidUrl(url)) {
    Alert.alert('Error', 'Invalid URL format');
    return;
  }
  
  Linking.openURL(url).catch(() => {
    Alert.alert('Error', 'Could not open the link');
  });
};

const isImageFile = (contentType, fileName) => {
  const imageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/bmp'];
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'];
  
  if (imageTypes.includes(contentType?.toLowerCase())) {
    return true;
  }
  
  if (fileName) {
    const extension = fileName.toLowerCase().substring(fileName.lastIndexOf('.'));
    return imageExtensions.includes(extension);
  }
  
  return false;
};

const isPdfOrDoc = (contentType, fileName) => {
  const documentTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ];
  
  const documentExtensions = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx'];
  
  if (contentType && documentTypes.includes(contentType.toLowerCase())) {
    return true;
  }
  
  if (fileName) {
    const extension = fileName.toLowerCase().substring(fileName.lastIndexOf('.'));
    return documentExtensions.includes(extension);
  }
  
  return false;
};

const getFileIcon = (contentType, fileName) => {
  if (isImageFile(contentType, fileName)) {
    return 'image';
  } else if (isPdfOrDoc(contentType, fileName)) {
    if (contentType?.includes('pdf') || fileName?.toLowerCase().includes('.pdf')) {
      return 'picture-as-pdf';
    } else {
      return 'description';
    }
  } else {
    return 'attach-file';
  }
};

const prepareImageUrls = (attachments) => {
  if (!attachments || attachments.length === 0) return [];
  
  const imageAttachments = attachments.filter(att => {
    const attContentData = att.contentBytes || att.content || att.data || att.fileContent;
    return isImageFile(att.contentType, att.name) && attContentData;
  });
  
  return imageAttachments.map((att, index) => {
    const attContentData = att.contentBytes || att.content || att.data || att.fileContent;
    return {
      url: `data:${att.contentType};base64,${attContentData}`,
      props: {
        source: { uri: `data:${att.contentType};base64,${attContentData}` }
      }
    };
  });
};

const SubtaskDetails = ({ route, navigation }) => {
  const { taskId } = route.params;
  const { data, loading, error, refetch } = useQuery(GET_TASK_DETAILS, { 
    variables: { taskId },
    fetchPolicy: 'network-only', // Always fetch from network, not cache
    notifyOnNetworkStatusChange: true
  });
  const [updateTask] = useMutation(UPDATE_TASK);
  const [addCommentToTask] = useMutation(ADD_COMMENT_TO_TASK);
  
  // Project queries and mutations
  const { data: projectsData, loading: projectsLoading } = useQuery(GET_USER_PROJECTS_BASIC);
  const [associateTaskWithProject] = useMutation(ASSOCIATE_TASK_WITH_PROJECT);
  
  // Ensure API is called every time the component mounts or taskId changes
  useEffect(() => {
    if (taskId) {
      console.log('SubtaskDetails: Fetching task data for taskId:', taskId);
      refetch();
    }
  }, [taskId, refetch]);
  
  // Add focus listener to refetch data when screen comes into focus
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      if (taskId) {
        console.log('SubtaskDetails: Screen focused, refetching task data for taskId:', taskId);
        refetch();
      }
    });

    return unsubscribe;
  }, [navigation, taskId, refetch]);
  
  // Individual field editing states
  const [editingField, setEditingField] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionTextOnly, setDescriptionTextOnly] = useState(''); // For editing
  const [remark, setRemark] = useState('');
  const [dueDate, setDueDate] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [priority, setPriority] = useState('');
  const [estimatedTime, setEstimatedTime] = useState('');
  
  // Attachment handling states
  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imageUrls, setImageUrls] = useState([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [processingAttachment, setProcessingAttachment] = useState(false);

  // Audio player states
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState(null);
  const [isStopping, setIsStopping] = useState(false);
  const audioRecorderPlayerRef = React.useRef(new AudioRecorderPlayer());

  // Tab states
  const [activeTab, setActiveTab] = useState('comments');
  
  // Status menu states
  const [showStatusMenu, setShowStatusMenu] = useState(false);

  // Project dropdown states
  const [showProjectMenu, setShowProjectMenu] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [associatingProject, setAssociatingProject] = useState(false);
  const [dropdownClickTime, setDropdownClickTime] = useState(0);
  const [justOpenedDropdown, setJustOpenedDropdown] = useState(false);
  const projectMenuRef = React.useRef(null);
  const statusMenuRef = React.useRef(null);

  // ImageUrl modal states
  const [showImageUrlModal, setShowImageUrlModal] = useState(false);
  const [imageUrlData, setImageUrlData] = useState(null);

  // Comment input states for dynamic height
  const [commentText, setCommentText] = useState('');
  const [commentInputHeight, setCommentInputHeight] = useState(48);
  const [showImagePickerModal, setShowImagePickerModal] = useState(false);
  const [selectedImageForComment, setSelectedImageForComment] = useState(null);
  const [uploadingComment, setUploadingComment] = useState(false);

  // Dropdown menu state
  const [showDropdownMenu, setShowDropdownMenu] = useState(false);

  useEffect(() => {
    if (data && data.taskDetails) {
      setTitle(data.taskDetails.title || '');
      const cleanedDescription = cleanDescription(data.taskDetails.description || '');
      setDescription(cleanedDescription);
      setDescriptionTextOnly(cleanedDescription); // Set text-only for editing
      setRemark(data.taskDetails.remark || '');
      setDueDate(data.taskDetails.dueDate ? new Date(data.taskDetails.dueDate) : null);
      setPriority(data.taskDetails.priority || '');
      setEstimatedTime(data.taskDetails.estimatedTime || '');
      
      if (data.taskDetails.audioUrl) {
        setAudioUrl(data.taskDetails.audioUrl);
      }
      
      if (data.taskDetails.attachments) {
        const urls = prepareImageUrls(data.taskDetails.attachments);
        setImageUrls(urls);
      }

      // Set selected project if task is already associated with a project
      if (data.taskDetails.projectAssociated) {
        setSelectedProject(data.taskDetails.projectAssociated);
      }

      // Set imageUrl data if available
      if (data.taskDetails.imageUrl) {
        setImageUrlData(data.taskDetails.imageUrl);
      }
    }
  }, [data]);

  // Handle imageUrl click
  const handleImageUrlPress = () => {
    if (imageUrlData) {
      setShowImageUrlModal(true);
    } else {
      Alert.alert('No Image', 'No image is available for this task.');
    }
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

      // Set the selected image for comment
      setSelectedImageForComment(image);
      setShowImagePickerModal(false);
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image.');
    }
  };

  // Dropdown menu handler function
  const handleDropdownMenuOption = (option) => {
    console.log('Dropdown menu option clicked:', option);
    setShowDropdownMenu(false);
    switch (option) {
      case 'all-tasks':
        console.log('Navigating to AllTasks');
        navigation.navigate('AllTasks');
        break;
      case 'home-screen':
        console.log('Navigating to Home Screen');
        navigation.navigate('Search');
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

  const handleSendComment = async () => {
    if (!commentText.trim() && !selectedImageForComment) {
      Alert.alert('Error', 'Please enter a comment or select an image.');
      return;
    }

    try {
      setUploadingComment(true);
      let imageUrl = null;

      // Upload image to Cloudinary if selected
      if (selectedImageForComment) {
        try {
          imageUrl = await uploadToCloudinary(selectedImageForComment.uri, 'image');
          console.log('Image uploaded to Cloudinary:', imageUrl);
        } catch (uploadError) {
          console.error('Error uploading image:', uploadError);
          Alert.alert('Error', 'Failed to upload image. Please try again.');
          return;
        }
      }

      // Prepare comment input
      const commentInput = {
        taskId: taskId,
        text: commentText.trim() || null,
        imageUrl: imageUrl
      };

      // Remove null values
      Object.keys(commentInput).forEach(key => {
        if (commentInput[key] === null) {
          delete commentInput[key];
        }
      });

      // Add comment to task
      const result = await addCommentToTask({
        variables: {
          input: commentInput
        }
      });

      if (result.data?.addCommentToTask) {
        console.log('Comment added successfully:', result.data.addCommentToTask);
        
        // Clear form
        setCommentText('');
        setSelectedImageForComment(null);
        setCommentInputHeight(48);
        
        // Refresh task data
        await refetch();
        
        Alert.alert('Success', 'Comment added successfully!');
      } else {
        throw new Error('Failed to add comment');
      }
    } catch (error) {
      console.error('Error adding comment:', error);
      Alert.alert('Error', 'Failed to add comment. Please try again.');
    } finally {
      setUploadingComment(false);
    }
  };

  // Audio player functions
  const handleAudioPress = () => {
    console.log('=== AUDIO PRESS HANDLED ===');
    console.log('Audio URL available:', !!audioUrl);
    console.log('Current isPlaying state:', isPlaying);
    console.log('Audio loading state:', audioLoading);
    
    if (!audioUrl) {
      Alert.alert('No Audio', 'No audio file is available for this task.');
      return;
    }

    if (isPlaying) {
      console.log('Audio is playing, calling pauseAudio()');
      pauseAudio();
    } else {
      console.log('Audio is not playing, calling startAudioPlayback()');
      startAudioPlayback();
    }
  };



  const startAudioPlayback = async () => {
    try {
      console.log('=== STARTING AUDIO PLAYBACK ===');
      console.log('Audio URL:', audioUrl);
      
      if (!audioUrl) return;
      
      setAudioLoading(true);
      setAudioError(null);
      
      // Remove any existing listener first
      audioRecorderPlayerRef.current.removePlayBackListener();
      
      // Start playing from the beginning
      const result = await audioRecorderPlayerRef.current.startPlayer(audioUrl);
      console.log('Audio playback started:', result);
      
      setIsPlaying(true);
      setAudioLoading(false);
      
      // Add the playback listener
      audioRecorderPlayerRef.current.addPlayBackListener((e) => {
        // Don't update if we're in the process of stopping
        if (isStopping) {
          console.log('Ignoring playback update - stopping in progress');
          return;
        }
        
        console.log('Playback update:', e.currentPosition, e.duration);
        setCurrentTime(e.currentPosition);
        setDuration(e.duration);
        
        if (e.currentPosition >= e.duration && e.duration > 0) {
          console.log('Audio finished playing');
          setIsPlaying(false);
          setCurrentTime(0);
        }
      });
    } catch (error) {
      console.error('Error starting audio playback:', error);
      setAudioError(error.message);
      setAudioLoading(false);
      Alert.alert('Error', 'Failed to play audio: ' + error.message);
    }
  };

  const pauseAudio = async () => {
    try {
      console.log('=== PAUSING AUDIO ===');
      console.log('Current isPlaying state:', isPlaying);
      
      // Set stopping flag to prevent listener updates
      setIsStopping(true);
      
      // Update UI state immediately to give user feedback
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      
      // Remove the playback listener first
      audioRecorderPlayerRef.current.removePlayBackListener();
      
      // Force stop the player completely
      await audioRecorderPlayerRef.current.stopPlayer();
      console.log('Audio stopped successfully');
      
      // Create a new audio player instance to ensure clean state
      audioRecorderPlayerRef.current = new AudioRecorderPlayer();
      
    } catch (error) {
      console.error('Error stopping audio:', error);
      // UI state is already updated above
    } finally {
      setIsStopping(false);
    }
  };







  const handleProjectAssociation = async (project) => {
    try {
      console.log('=== ENTERING handleProjectAssociation ===');
      console.log('Project to associate:', project);
      console.log('Task ID:', taskId);
      
      setAssociatingProject(true);
      console.log('Associating task with project:', project.name);
      
      const result = await associateTaskWithProject({
        variables: {
          input: {
            taskId,
            projectId: project.id,
          },
        },
      });
      
      console.log('Project association result:', result);
      
      if (result.data?.associateTaskWithProject?.success) {
        setSelectedProject({
          projectId: project.id,
          projectName: project.name
        });
        setShowProjectMenu(false);
        Alert.alert('Success', `Task associated with project: ${project.name}`);
        await refetch();
      } else {
        throw new Error('Failed to associate task with project');
      }
    } catch (err) {
      console.error('Error associating task with project:', err);
      console.error('Error details:', {
        message: err.message,
        stack: err.stack,
        name: err.name
      });
      Alert.alert('Error', err.message || 'Failed to associate task with project');
    } finally {
      setAssociatingProject(false);
      console.log('=== EXITING handleProjectAssociation ===');
    }
  };

  useEffect(() => {
    return () => {
      if (audioRecorderPlayerRef.current) {
        console.log('Cleaning up audio player');
        audioRecorderPlayerRef.current.removePlayBackListener();
        audioRecorderPlayerRef.current.stopPlayer().catch(console.error);
      }
    };
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      // Don't close if dropdown was just opened
      if (justOpenedDropdown) {
        return;
      }

      if (showStatusMenu) {
        setShowStatusMenu(false);
      }
      if (showProjectMenu) {
        setShowProjectMenu(false);
      }
      if (showDropdownMenu) {
        setShowDropdownMenu(false);
      }
    };

    // Only set up the timeout if dropdowns are open
    if (showStatusMenu || showProjectMenu || showDropdownMenu) {
      const timeoutId = setTimeout(handleClickOutside, 300);
      return () => clearTimeout(timeoutId);
    }
  }, [showStatusMenu, showProjectMenu, showDropdownMenu, justOpenedDropdown]);

  const handleStatusChange = async (newStatus) => {
    try {
      console.log('=== ENTERING handleStatusChange ===');
      console.log('New status:', newStatus);
      console.log('Task data:', task);
      console.log('Task ID:', taskId);
      
      setSaving(true);
      console.log('Updating task status to:', newStatus);
      
      // Check if task data is available
      if (!task) {
        console.error('Task data is not available');
        Alert.alert('Error', 'Task data is not available');
        return;
      }
      
      // Use updateTask mutation to set specific status
      const result = await updateTask({
        variables: {
          input: {
            taskId,
            title: task.title || '',
            description: task.description || '',
            remark: task.remark || '',
            dueDate: task.dueDate || null,
            priority: task.priority || '',
            estimatedTime: task.estimatedTime || '',
            status: newStatus,
          },
        },
      });
      
      console.log('Status update result:', result);
      
      if (result.data?.userUpdateTask) {
        const updatedTask = result.data.userUpdateTask;
        console.log('Updated task:', updatedTask);
        Alert.alert('Success', `Task status updated to ${newStatus}`);
        setShowStatusMenu(false);
        await refetch();
      } else {
        throw new Error('No response from server');
      }
    } catch (err) {
      console.error('Error updating task status:', err);
      console.error('Error details:', {
        message: err.message,
        stack: err.stack,
        name: err.name
      });
      Alert.alert('Error', err.message || 'Failed to update status');
    } finally {
      setSaving(false);
      console.log('=== EXITING handleStatusChange ===');
    }
  };

  const handleSaveField = async (fieldName) => {
    try {
      setSaving(true);
      let dueDateToSend = null;
      if (dueDate instanceof Date && !isNaN(dueDate.getTime())) {
        dueDateToSend = dueDate.toISOString();
      }
      
      // For description, use the text-only version for saving
      const descriptionToSave = fieldName === 'description' ? descriptionTextOnly : description;
      
      await updateTask({
        variables: {
          input: {
            taskId,
            title,
            description: descriptionToSave,
            remark,
            dueDate: dueDateToSend,
            priority,
            estimatedTime,
          },
        },
      });
      
      setEditingField(null);
      refetch();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleDueDateConfirm = async (date) => {
    setDueDate(date);
    setShowDatePicker(false);
    try {
      setSaving(true);
      await updateTask({
        variables: {
          input: {
            taskId,
            title,
            description,
            remark,
            dueDate: date.toISOString(),
            priority,
            estimatedTime,
          },
        },
      });
      refetch();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save due date');
    } finally {
      setSaving(false);
    }
  };

  const handleAttachmentPress = async (attachment) => {
    console.log('=== ENTERING handleAttachmentPress ===');
    
    try {
      console.log('Step 1: Function entered');
      
      console.log('Step 2: Checking attachment data');
      console.log('Attachment name:', attachment.name);
      console.log('ContentType:', attachment.contentType);
      console.log('Has contentBytes:', !!attachment.contentBytes);
      
      if (!attachment.contentBytes) {
        Alert.alert('Error', 'Attachment content not available');
        return;
      }
      
      console.log('Step 3: Checking file type');
      const isImage = isImageFile(attachment.contentType, attachment.name);
      const isPdfOrDocFile = isPdfOrDoc(attachment.contentType, attachment.name);
      console.log('Is image file:', isImage);
      console.log('Is PDF/DOC:', isPdfOrDocFile);
      
      // Clean filename to avoid path issues
      const cleanFileName = attachment.name?.replace(/[^a-zA-Z0-9.-]/g, '_') || 'attachment';
      
      // Use external directory for Android to allow sharing
      const filePath = Platform.OS === 'android' 
        ? `${RNFS.ExternalDirectoryPath}/${cleanFileName}`
        : `${RNFS.DocumentDirectoryPath}/${cleanFileName}`;
      
      // FileProvider URI for Android
      const fileProviderUri = Platform.OS === 'android'
        ? `content://com.beathah.fileprovider/external_files/${cleanFileName}`
        : filePath;
      
      // Alternative paths for different approaches
      const cachePath = Platform.OS === 'android'
        ? `${RNFS.CachesDirectoryPath}/${cleanFileName}`
        : filePath;
      
      const documentsPath = Platform.OS === 'android'
        ? `${RNFS.DocumentDirectoryPath}/${cleanFileName}`
        : filePath;
      
      console.log('Step 4: Writing file to device');
      console.log('File path:', filePath);
      console.log('FileProvider URI:', fileProviderUri);
      
      // Check if file already exists and delete it
      try {
        const exists = await RNFS.exists(filePath);
        if (exists) {
          await RNFS.unlink(filePath);
          console.log('Deleted existing file at:', filePath);
        }
        
        // Also check and clean up alternative paths
        const cacheExists = await RNFS.exists(cachePath);
        if (cacheExists) {
          await RNFS.unlink(cachePath);
          console.log('Deleted existing file at:', cachePath);
        }
        
        const docExists = await RNFS.exists(documentsPath);
        if (docExists) {
          await RNFS.unlink(documentsPath);
          console.log('Deleted existing file at:', documentsPath);
        }
      } catch (fileError) {
        console.error('Error checking/deleting existing file:', fileError);
      }
      
      // Write file to device
      let writeSuccess = false;
      let finalFilePath = filePath;
      
      try {
        await RNFS.writeFile(filePath, attachment.contentBytes, 'base64');
        console.log('File written successfully to:', filePath);
        writeSuccess = true;
        finalFilePath = filePath;
      } catch (writeError) {
        console.error('Error writing to external path:', writeError);
        
        // Try writing to cache directory as fallback
        try {
          await RNFS.writeFile(cachePath, attachment.contentBytes, 'base64');
          console.log('File written successfully to cache:', cachePath);
          writeSuccess = true;
          finalFilePath = cachePath;
        } catch (cacheError) {
          console.error('Error writing to cache path:', cacheError);
          
          // Try writing to documents directory as last resort
          try {
            await RNFS.writeFile(documentsPath, attachment.contentBytes, 'base64');
            console.log('File written successfully to documents:', documentsPath);
            writeSuccess = true;
            finalFilePath = documentsPath;
          } catch (docError) {
            console.error('Error writing to documents path:', docError);
            throw new Error(`Failed to write file to any location: ${docError.message}`);
          }
        }
      }
      
      if (writeSuccess) {
        // Verify file was written
        const fileExists = await RNFS.exists(finalFilePath);
        const fileStats = await RNFS.stat(finalFilePath);
        console.log('File exists after writing:', fileExists);
        console.log('File size:', fileStats.size);
        console.log('Final file path:', finalFilePath);
        
        // Test if we can read the file back
        try {
          const testRead = await RNFS.readFile(finalFilePath, 'base64');
          console.log('File can be read back, length:', testRead.length);
          
          // Also check file permissions
          const fileInfo = await RNFS.stat(finalFilePath);
          console.log('File permissions:', fileInfo.mode);
          console.log('File is readable:', fileInfo.isReadable());
        } catch (readError) {
          console.error('Error reading file back:', readError);
        }
      }
      
            if (isImage) {
        console.log('Step 5: Opening image in modal');
        const imageUrl = `data:${attachment.contentType};base64,${attachment.contentBytes}`;
        setSelectedImage({ url: imageUrl });
        setShowImageModal(true);
        console.log('Image modal should be visible');
      } else if (isPdfOrDocFile) {
        console.log('Step 5: Opening PDF/DOC with file viewer');
        console.log('File path for viewer:', finalFilePath);
        
        // Try FileViewer first as it's more reliable
        try {
          console.log('Trying FileViewer...');
          await FileViewer.open(finalFilePath, {
            showOpenWithDialog: true,
            onDismiss: () => {
              // Clean up file after viewing
              RNFS.unlink(finalFilePath).catch(console.error);
            }
          });
          console.log('File viewer opened successfully');
        } catch (viewerError) {
          console.error('FileViewer error:', viewerError);
          
          // Try with react-native-share as fallback
          try {
            console.log('Trying Share as fallback...');
            console.log('File path for share:', finalFilePath);
            console.log('Content type:', attachment.contentType);
            
            if (Platform.OS === 'android') {
              // For Android, try multiple approaches
              console.log('Android FileProvider URI:', fileProviderUri);
              
              try {
                // First try with FileProvider URI
                await Share.open({
                  url: fileProviderUri,
                  type: attachment.contentType,
                  title: attachment.name,
                  showAppsToView: true
                });
                console.log('Share opened successfully with FileProvider');
              } catch (providerError) {
                console.error('FileProvider Share error:', providerError);
                
                // Try with file:// URI as fallback
                const fileUri = `file://${finalFilePath}`;
                console.log('Trying file:// URI:', fileUri);
                
                await Share.open({
                  url: fileUri,
                  type: attachment.contentType,
                  title: attachment.name,
                  showAppsToView: true
                });
                console.log('Share opened successfully with file:// URI');
              }
            } else {
              // Use file URI for iOS
              await Share.open({
                url: `file://${finalFilePath}`,
                type: attachment.contentType,
                title: attachment.name,
                showAppsToView: true
              });
            }
            console.log('Share opened successfully');
          } catch (shareError) {
            console.error('Share error:', shareError);
            console.error('Share error details:', {
              message: shareError.message,
              stack: shareError.stack
            });
            
            // Try a simpler approach - just use the file path directly
            try {
              console.log('Trying direct file path approach...');
              await Share.open({
                url: finalFilePath,
                type: attachment.contentType,
                title: attachment.name,
                showAppsToView: true
              });
              console.log('Share opened successfully with direct path');
            } catch (directError) {
              console.error('Direct path error:', directError);
              
              // Try Android Intent approach
              try {
                console.log('Trying Android Intent approach...');
                const intentUrl = `intent://${finalFilePath}#Intent;scheme=file;type=${attachment.contentType};action=android.intent.action.VIEW;end`;
                await Linking.openURL(intentUrl);
                console.log('Opened with Android Intent');
              } catch (intentError) {
                console.error('Intent error:', intentError);
                
                // Try simple Linking as last resort
                try {
                  console.log('Trying simple Linking...');
                  await Linking.openURL(`file://${finalFilePath}`);
                  console.log('Opened with simple Linking');
                } catch (linkError) {
                  console.error('Linking error:', linkError);
                  
                  // Try one more approach - use content URI directly
                  try {
                    console.log('Trying content URI approach...');
                    await Linking.openURL(fileProviderUri);
                    console.log('Opened with content URI');
                  } catch (contentError) {
                    console.error('Content URI error:', contentError);
                    
                    // Show helpful message with manual instructions
                    Alert.alert(
                      'Open PDF Manually', 
                      'The PDF file has been saved to your device.\n\n' +
                      'To open it:\n' +
                      '1. Go to your file manager\n' +
                      '2. Navigate to the app\'s documents folder\n' +
                      '3. Find the file: ' + cleanFileName + '\n' +
                      '4. Tap it to open with your preferred app'
                    );
                  }
                }
              }
            }
          }
        }
      } else {
        console.log('Step 5: Opening with default app');
        try {
          await FileViewer.open(finalFilePath, {
            showOpenWithDialog: true,
            onDismiss: () => {
              // Clean up file after viewing
              RNFS.unlink(finalFilePath).catch(console.error);
            }
          });
          console.log('File opened with default app');
        } catch (viewerError) {
          console.error('FileViewer error:', viewerError);
          Alert.alert('Error', 'No suitable app found to open this file type.');
        }
      }
      
    } catch (error) {
      console.error('=== ERROR IN handleAttachmentPress ===');
      console.error('Error type:', error.constructor.name);
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
      console.error('Full error object:', error);
      Alert.alert('Error', `Failed to process attachment: ${error.message}`);
    }
  };



  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>{error.message}</Text>
      </View>
    );
  }

  const task = data?.taskDetails;

    return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Super App</Text>
        <View style={styles.menuContainer}>
          <TouchableOpacity 
            style={styles.refreshButton}
            onPress={() => {
              console.log('Refresh button clicked, toggling dropdown');
              setShowDropdownMenu(!showDropdownMenu);
            }}
            onPressIn={(e) => e.stopPropagation()}
          >
            <MaterialIcons name="refresh" size={24} color="#000" />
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
                  console.log('Home Screen menu item clicked');
                  handleDropdownMenuOption('home-screen');
                }}
                onPressIn={(e) => e.stopPropagation()}
              >
                <Text style={styles.dropdownMenuText}>Home Screen</Text>
              </TouchableOpacity>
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

      <ScrollView 
        style={styles.scrollView}
      >
        {/* Project Name Tag */}
        <View style={styles.projectSection}>
          <TouchableOpacity 
            style={[
              styles.projectTag,
              selectedProject && styles.projectTagSelected
            ]}
            onPress={() => {
              console.log('=== Project dropdown clicked! ===');
              console.log('Current selected project:', selectedProject);
              console.log('Current showProjectMenu:', showProjectMenu);
              console.log('Projects loading:', projectsLoading);
              setDropdownClickTime(Date.now());
              setJustOpenedDropdown(true);
              setShowProjectMenu(!showProjectMenu);
              console.log('New showProjectMenu will be:', !showProjectMenu);
              
              // Reset the just opened flag after a delay
              setTimeout(() => {
                setJustOpenedDropdown(false);
              }, 1000);
            }}
            disabled={projectsLoading}
          >
            {associatingProject ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Text style={styles.projectTagText}>
                  {selectedProject ? selectedProject.projectName : 'Select Project'}
                </Text>
                <MaterialIcons name="keyboard-arrow-down" size={16} color="#fff" style={{ marginLeft: 5 }} />
              </>
            )}
          </TouchableOpacity>
          
          {showProjectMenu && (
            <View 
              ref={projectMenuRef}
              style={styles.projectMenu}
              onTouchStart={(event) => {
                console.log('=== Project menu container touched ===');
                event.stopPropagation();
              }}
              onPress={(event) => {
                event.stopPropagation();
              }}
              onTouchEnd={(event) => {
                event.stopPropagation();
              }}
            >
              {console.log('=== Project menu is visible! ===')}
              {projectsLoading ? (
                <View style={styles.projectMenuItem}>
                  <ActivityIndicator size="small" color="#fff" />
                  <Text style={styles.projectMenuItemText}>Loading projects...</Text>
                </View>
              ) : projectsData?.getUserProjectsBasic?.length > 0 ? (
                projectsData.getUserProjectsBasic.map((project) => (
                  <TouchableOpacity 
                    key={project.id}
                    style={[
                      styles.projectMenuItem, 
                      selectedProject?.projectId === project.id && styles.projectMenuItemActive,
                      associatingProject && styles.projectMenuItemDisabled
                    ]}
                    onPress={(event) => {
                      event.stopPropagation();
                      console.log('=== Project button clicked! ===');
                      console.log('Project:', project);
                      console.log('Current selected project:', selectedProject);
                      console.log('Associating state:', associatingProject);
                      console.log('Project data available:', !!project);
                      console.log('Button disabled:', associatingProject);
                      
                      // Add a small delay to ensure the log appears
                      setTimeout(() => {
                        if (!associatingProject) {
                          console.log('Calling handleProjectAssociation with project:', project);
                          handleProjectAssociation(project);
                        } else {
                          console.log('Button is disabled, not calling handleProjectAssociation');
                        }
                      }, 100);
                    }}
                    disabled={associatingProject}
                    activeOpacity={0.7}
                  >
                    <Text style={[
                      styles.projectMenuItemText, 
                      selectedProject?.projectId === project.id && styles.projectMenuItemTextActive
                    ]}>
                      {project.name}
                    </Text>
                  </TouchableOpacity>
                ))
              ) : (
                <View style={styles.projectMenuItem}>
                  <Text style={styles.projectMenuItemText}>No projects available</Text>
                </View>
              )}
            </View>
          )}
          
          <View style={styles.statusContainer}>
            <TouchableOpacity 
              style={[
                styles.statusButton,
                { backgroundColor: getStatusColor(task?.status) }
              ]}
              onPress={() => {
                console.log('=== Status dropdown clicked! ===');
                console.log('Current status:', task?.status);
                console.log('Current showStatusMenu:', showStatusMenu);
                console.log('Saving state:', saving);
                setJustOpenedDropdown(true);
                setShowStatusMenu(!showStatusMenu);
                console.log('New showStatusMenu will be:', !showStatusMenu);
                
                // Reset the just opened flag after a delay
                setTimeout(() => {
                  setJustOpenedDropdown(false);
                }, 1000);
              }}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <MaterialIcons 
                    name={task?.status === 'Complete' ? 'check-circle' : 
                          task?.status === 'Failed' ? 'error' : 
                          task?.status === 'Deleted' ? 'delete' : 'schedule'} 
                    size={16} 
                    color="#fff" 
                    style={{ marginRight: 5 }}
                  />
                  <Text style={styles.statusButtonText}>{task?.status || 'Incomplete'}</Text>
                  <MaterialIcons name="keyboard-arrow-down" size={16} color="#fff" />
                </>
              )}
            </TouchableOpacity>
                          {showStatusMenu && (
              <View 
                ref={statusMenuRef}
                style={styles.statusMenu}
                onTouchStart={(event) => {
                  console.log('=== Status menu container touched ===');
                  event.stopPropagation();
                }}
                onPress={(event) => {
                  event.stopPropagation();
                }}
                onTouchEnd={(event) => {
                  event.stopPropagation();
                }}
              >
                {console.log('=== Status menu is visible! ===')}
                <TouchableOpacity 
                  style={[
                    styles.statusMenuItem, 
                    (task?.status === 'Incomplete' || !task?.status) && styles.statusMenuItemActive,
                    saving && styles.statusMenuItemDisabled
                  ]}
                  onPress={(event) => {
                    event.stopPropagation();
                    console.log('=== Incomplete button clicked! ===');
                    console.log('Current task status:', task?.status);
                    console.log('Saving state:', saving);
                    console.log('Task data available:', !!task);
                    console.log('Button disabled:', saving);
                    console.log('Event target:', event.target);
                    console.log('Event currentTarget:', event.currentTarget);
                    
                    // Add a small delay to ensure the log appears
                    setTimeout(() => {
                      if (!saving) {
                        console.log('Calling handleStatusChange with Incomplete');
                        handleStatusChange('Incomplete');
                      } else {
                        console.log('Button is disabled, not calling handleStatusChange');
                      }
                    }, 100);
                  }}
                  disabled={saving}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.statusMenuItemText, (task?.status === 'Incomplete' || !task?.status) && styles.statusMenuItemTextActive]}>
                    Incomplete
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[
                    styles.statusMenuItem, 
                    task?.status === 'Complete' && styles.statusMenuItemActive,
                    saving && styles.statusMenuItemDisabled
                  ]}
                  onPress={(event) => {
                    event.stopPropagation();
                    console.log('=== Complete button clicked! ===');
                    console.log('Current task status:', task?.status);
                    console.log('Saving state:', saving);
                    console.log('Task data available:', !!task);
                    console.log('Button disabled:', saving);
                    console.log('Event target:', event.target);
                    console.log('Event currentTarget:', event.currentTarget);
                    
                    // Add a small delay to ensure the log appears
                    setTimeout(() => {
                      if (!saving) {
                        console.log('Calling handleStatusChange with Complete');
                        handleStatusChange('Complete');
                      } else {
                        console.log('Button is disabled, not calling handleStatusChange');
                      }
                    }, 100);
                  }}
                  disabled={saving}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.statusMenuItemText, task?.status === 'Complete' && styles.statusMenuItemTextActive]}>
                    Complete
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[
                    styles.statusMenuItem, 
                    task?.status === 'Failed' && styles.statusMenuItemActive,
                    saving && styles.statusMenuItemDisabled
                  ]}
                  onPress={(event) => {
                    event.stopPropagation();
                    console.log('=== Failed button clicked! ===');
                    console.log('Current task status:', task?.status);
                    console.log('Saving state:', saving);
                    console.log('Task data available:', !!task);
                    console.log('Button disabled:', saving);
                    console.log('Event target:', event.target);
                    console.log('Event currentTarget:', event.currentTarget);
                    
                    // Add a small delay to ensure the log appears
                    setTimeout(() => {
                      if (!saving) {
                        console.log('Calling handleStatusChange with Failed');
                        handleStatusChange('Failed');
                      } else {
                        console.log('Button is disabled, not calling handleStatusChange');
                      }
                    }, 100);
                  }}
                  disabled={saving}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.statusMenuItemText, task?.status === 'Failed' && styles.statusMenuItemTextActive]}>
                    Failed
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[
                    styles.statusMenuItem, 
                    task?.status === 'Deleted' && styles.statusMenuItemActive,
                    saving && styles.statusMenuItemDisabled
                  ]}
                  onPress={(event) => {
                    event.stopPropagation();
                    console.log('=== Deleted button clicked! ===');
                    console.log('Current task status:', task?.status);
                    console.log('Saving state:', saving);
                    console.log('Task data available:', !!task);
                    console.log('Button disabled:', saving);
                    console.log('Event target:', event.target);
                    console.log('Event currentTarget:', event.currentTarget);
                    
                    // Add a small delay to ensure the log appears
                    setTimeout(() => {
                      if (!saving) {
                        console.log('Calling handleStatusChange with Deleted');
                        handleStatusChange('Deleted');
                      } else {
                        console.log('Button is disabled, not calling handleStatusChange');
                      }
                    }, 100);
                  }}
                  disabled={saving}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.statusMenuItemText, task?.status === 'Deleted' && styles.statusMenuItemTextActive]}>
                    Deleted
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        {/* Task Title */}
        <View style={styles.titleSection}>
          <View style={styles.titleContainer}>
            {editingField === 'title' ? (
              <TextInput
                style={styles.taskTitle}
                value={title}
                onChangeText={setTitle}
                placeholder="Task Title"
                autoFocus
              />
            ) : (
              <Text style={styles.taskTitle}>{title || 'Task Title'}</Text>
            )}
            {editingField === 'title' ? (
              <TouchableOpacity 
                style={styles.tickButton} 
                onPress={() => handleSaveField('title')}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <MaterialIcons name="check" size={20} color="#fff" />
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => setEditingField('title')}>
                <MaterialIcons name="edit" size={20} color="#666" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Task ID */}
        <Text style={styles.taskId}>Task ID : {task._id}</Text>

        <View style={styles.divider} />

                  {/* Description Section */}
          <View style={styles.descriptionSection}>
            <View style={styles.descriptionSectionHeader}>
              <Text style={styles.sectionTitle}>Description</Text>
              {editingField === 'description' ? (
                <TouchableOpacity 
                  style={styles.tickButton} 
                  onPress={() => handleSaveField('description')}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <MaterialIcons name="check" size={20} color="#fff" />
                  )}
                </TouchableOpacity>
              ) : (
                <TouchableOpacity onPress={() => setEditingField('description')}>
                  <MaterialIcons name="edit" size={20} color="#666" />
                </TouchableOpacity>
              )}
            </View>
          {editingField === 'description' ? (
            <View style={styles.descriptionContainer}>
              <View style={styles.descriptionContent}>
                <TextInput
                  style={styles.descriptionText}
                  value={descriptionTextOnly}
                  onChangeText={setDescriptionTextOnly}
                  placeholder="Task description will be here..."
                  multiline
                  numberOfLines={4}
                  autoFocus
                />
              </View>
            </View>
          ) : (
            <View style={styles.descriptionContainer}>
              <View style={styles.descriptionContent}>
                {description || task?.referenceLink || task?.contactInfo ? (
                  renderDescriptionWithLinksAndContact(description, task?.referenceLink, task?.contactInfo)
                ) : (
                  <Text style={styles.descriptionText}>
                    Task description will be here...
                  </Text>
                )}
              </View>
            </View>
          )}
        </View>

        <View style={styles.divider} />

        {/* Action Icons */}
        <View style={styles.actionIcons}>
          <TouchableOpacity 
            style={styles.actionIcon}
            onPress={handleAudioPress}
            disabled={!audioUrl}
          >
            <View style={styles.audioLogoContainer}>
              <View style={styles.audioLogo}>
                <View style={[styles.audioBar, isPlaying && styles.audioBarActive]} />
                <View style={[styles.audioBar, isPlaying && styles.audioBarActive]} />
                <View style={[styles.audioBar, isPlaying && styles.audioBarActive]} />
                <View style={[styles.audioBar, isPlaying && styles.audioBarActive]} />
                <View style={[styles.audioBar, isPlaying && styles.audioBarActive]} />
              </View>
            </View>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.actionIcon, imageUrlData && styles.actionIconActive]}
            onPress={handleImageUrlPress}
            disabled={!imageUrlData}
          >
            <MaterialIcons 
              name="image" 
              size={24} 
              color={imageUrlData ? "#007AFF" : "#000"} 
            />
            {imageUrlData && (
              <View style={styles.imageIndicator}>
                <View style={styles.imageIndicatorDot} />
              </View>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionIcon}>
            <MaterialIcons name="description" size={24} color="#000" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionIcon}>
            <MaterialIcons name="folder" size={24} color="#000" />
          </TouchableOpacity>
        </View>

        <View style={styles.divider} />

        {/* Task Details Grid */}
        <View style={styles.taskDetailsGrid}>
          <View style={styles.detailColumn}>
            <View style={styles.detailItem}>
              <MaterialIcons name="event" size={20} color="#666" />
              <Text style={[styles.detailLabel , {fontSize: 12}]}>
  {new Date(task.createdAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })}
</Text>            </View>
            <View style={styles.detailItem}>
              <MaterialIcons name="access-time" size={20} color="#666" />
              <Text style={styles.detailLabel}>{task.estimatedTime}</Text>
            </View>
            <View style={styles.detailItem}>
              <MaterialIcons name="show-chart" size={20} color="#666" />
              <Text style={styles.detailLabel}>Progress</Text>
            </View>
          </View>
          
          <View style={styles.detailColumn}>
            <TouchableOpacity 
              style={styles.detailItem}
              onPress={() => setShowDatePicker(true)}
            >
              <MaterialIcons name="schedule" size={20} color="#666" />
              <Text style={[
                styles.detailLabel,  {fontSize: 12},
                dueDate && new Date(dueDate) < new Date() && styles.overdueText
              ]}>
                {formatDueDate(dueDate)}
              </Text>
              <MaterialIcons name="edit" size={16} color="#666" />
            </TouchableOpacity>
            <View style={styles.detailItem}>
              <MaterialIcons name="my-location" size={20} color="#666" />
              <Text style={styles.detailLabel}>{task.eisenhowerQuadrant}</Text>
            </View>
            <View style={styles.detailItem}>
              <MaterialIcons name="folder" size={20} color="#666" />
              <Text style={styles.detailLabel}>Project Files</Text>
            </View>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Add Subtask */}
        <TouchableOpacity style={styles.addSubtaskButton}>
          <MaterialIcons name="add" size={20} color="#000" />
          <Text style={styles.addSubtaskText}>Add subtask</Text>
        </TouchableOpacity>

        <View style={styles.divider} />

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'comments' && styles.activeTab]}
            onPress={() => setActiveTab('comments')}
          >
            <Text style={[styles.tabText, activeTab === 'comments' && styles.activeTabText]}>
              Comments
            </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'activity' && styles.activeTab]}
            onPress={() => setActiveTab('activity')}
          >
            <Text style={[styles.tabText, activeTab === 'activity' && styles.activeTabText]}>
              Activity
            </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'ai' && styles.activeTab]}
            onPress={() => setActiveTab('ai')}
          >
            <Text style={[styles.tabText, activeTab === 'ai' && styles.activeTabText]}>
              Ai Assistant
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tab Content */}
        {activeTab === 'comments' && (
          <>
            {/* Comments Section */}
            <View style={styles.commentSection}>
              {task?.comments && task.comments.length > 0 ? (
                task.comments.map((comment, index) => (
                  <View key={comment._id || index} style={styles.commentItem}>
                    <View style={styles.commentAvatar}>
                      <Text style={styles.commentAvatarText}>P</Text>
                    </View>
                    <View style={styles.commentContent}>
                      <Text style={styles.commentAuthor}>Pareena Sogani</Text>
                      {comment.text && (
                        <Text style={styles.commentText}>{comment.text}</Text>
                      )}
                      {comment.imageUrl && (
                        <TouchableOpacity 
                          style={styles.commentImageLinkContainer}
                          onPress={() => {
                            setSelectedImage({ url: comment.imageUrl });
                            setShowImageModal(true);
                          }}
                        >
                          <MaterialIcons name="image" size={16} color="#007AFF" />
                          <Text style={styles.commentImageLink}>View Image</Text>
                        </TouchableOpacity>
                      )}
                      <Text style={styles.commentTime}>
                        {comment.createdAt ? formatDate(comment.createdAt) : ''}
                      </Text>
                    </View>
                  </View>
                ))
              ) : (
                <View style={styles.noCommentsContainer}>
                  <MaterialIcons name="chat-bubble-outline" size={48} color="#ccc" />
                  <Text style={styles.noCommentsText}>No comments yet</Text>
                  <Text style={styles.noCommentsSubtext}>Be the first to add a comment</Text>
                </View>
              )}
            </View>

            {/* Comment Input */}
            <View style={styles.commentInputContainer}>
              {/* Selected Image Preview */}
              {selectedImageForComment && (
                <View style={styles.selectedImageContainer}>
                  <Image 
                    source={{ uri: selectedImageForComment.uri }} 
                    style={styles.selectedImagePreview}
                    resizeMode="cover"
                  />
                  <TouchableOpacity 
                    style={styles.removeImageButton}
                    onPress={() => setSelectedImageForComment(null)}
                  >
                    <MaterialIcons name="close" size={20} color="#fff" />
                  </TouchableOpacity>
                </View>
              )}
              
              <View style={[styles.commentInput, { minHeight: commentInputHeight }]}>
                <View style={styles.commentInputText}>
                  <TextInput
                    style={[styles.commentTextInput, { height: commentInputHeight }]}
                    placeholder="Type here"
                    placeholderTextColor="#999"
                    value={commentText}
                    onChangeText={(text) => {
                      setCommentText(text);
                      
                      // Calculate dynamic height based on content
                      const lineHeight = 24;
                      const minHeight = 48;
                      const maxHeight = 200;
                      
                      // Count actual lines by counting newlines and estimating word wrap
                      const lines = text.split('\n').length;
                      const estimatedWrappedLines = Math.ceil(text.length / 25);
                      const totalLines = Math.max(lines, estimatedWrappedLines);
                      
                      const contentHeight = Math.max(totalLines * lineHeight, minHeight);
                      const newHeight = Math.min(contentHeight, maxHeight);
                      
                      setCommentInputHeight(newHeight);
                    }}
                    multiline={true}
                    numberOfLines={3}
                    maxLength={2000}
                    textAlignVertical="top"
                  />
                </View>
                <View style={styles.commentInputIcons}>
                  <View style={styles.inputIcons}>
                    <TouchableOpacity 
                      style={styles.addButton}
                      onPress={() => setShowImagePickerModal(true)}
                    >
                      <MaterialIcons name="add" size={20} color="#fff" />
                    </TouchableOpacity>
                    <MaterialIcons name="attach-file" size={20} color="#fff" />
                  </View>
                  <TouchableOpacity 
                    style={[styles.sendButton, uploadingComment && styles.sendButtonDisabled]}
                    onPress={handleSendComment}
                    disabled={uploadingComment}
                  >
                    {uploadingComment ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <MaterialIcons name="arrow-forward" size={20} color="#fff" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </>
        )}

        {activeTab === 'activity' && (
          <TaskActivities taskId={taskId} />
        )}

        {activeTab === 'ai' && (
          <View style={styles.aiSection}>
            <View style={styles.aiEmptyContainer}>
              <MaterialIcons name="smart-toy" size={48} color="#BDBDBD" />
              <Text style={styles.aiEmptyText}>AI Assistant</Text>
              <Text style={styles.aiEmptySubtext}>AI features coming soon</Text>
            </View>
          </View>
        )}
      </ScrollView>



      {/* Image Viewer Modal */}
      <Modal
        visible={showImageModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowImageModal(false)}
      >
        <View style={styles.imageModalContainer}>
          <View style={styles.imageModalContent}>
            <View style={styles.imageModalHeader}>
              <Text style={styles.imageModalTitle}>Image Viewer</Text>
              <TouchableOpacity
                onPress={() => setShowImageModal(false)}
                style={styles.closeButton}
              >
                <MaterialIcons name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>
            {selectedImage && (
              <ImageViewer
                imageUrls={[selectedImage]}
                enableSwipeDown={true}
                onSwipeDown={() => setShowImageModal(false)}
                renderIndicator={(currentIndex, allSize) => (
                  <View style={styles.imageIndicator}>
                   
                  </View>
                )}
                renderHeader={() => (
                  <View style={styles.imageModalHeader}>
                    <TouchableOpacity
                      onPress={() => setShowImageModal(false)}
                      style={styles.closeButton}
                    >
                      <MaterialIcons name="close" size={24} color="#fff" />
                    </TouchableOpacity>
                  </View>
                )}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* ImageUrl Glassy Modal */}
      <Modal
        visible={showImageUrlModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowImageUrlModal(false)}
      >
        <View style={styles.imageUrlModalContainer}>
          <TouchableOpacity 
            style={styles.imageUrlModalOverlay}
            onPress={() => setShowImageUrlModal(false)}
            activeOpacity={1}
          >
            <View style={styles.imageUrlModalContent}>
              <TouchableOpacity 
                style={styles.imageUrlModalCloseButton}
                onPress={() => setShowImageUrlModal(false)}
              >
                <MaterialIcons name="close" size={24} color="#fff" />
              </TouchableOpacity>
              {imageUrlData && (
                <Image
                  source={{ uri: imageUrlData }}
                  style={styles.imageUrlModalImage}
                  resizeMode="contain"
                />
              )}
            </View>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* DateTime Picker Modal */}
      <DateTimePickerModal
        isVisible={showDatePicker}
        mode="datetime"
        onConfirm={handleDueDateConfirm}
        onCancel={() => setShowDatePicker(false)}
        date={dueDate || new Date()}
        is24Hour={true}
      />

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
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 20,
  
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 20,
  },
  projectSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 15,
  },
  projectTag: {
    backgroundColor: '#000',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
  },
  projectTagText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  projectTagSelected: {
    backgroundColor: '#007AFF',
  },
  statusContainer: {
    position: 'relative',
  },
  statusButton: {
    backgroundColor: '#000',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  statusMenu: {
    position: 'absolute',
    top: 35,
    right: 0,
    backgroundColor: '#000',
    borderRadius: 8,
    paddingVertical: 5,
    minWidth: 120,
    zIndex: 1000,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  statusMenuItem: {
    paddingHorizontal: 15,
    paddingVertical: 8,
  },
  statusMenuItemActive: {
    backgroundColor: '#fff',
  },
  statusMenuItemText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  statusMenuItemTextActive: {
    color: '#000',
  },
  statusMenuItemDisabled: {
    opacity: 0.5,
  },
  projectMenu: {
    position: 'absolute',
    top: 35,
    left: 0,
    backgroundColor: '#000',
    borderRadius: 8,
    paddingVertical: 5,
    minWidth: 150,
    zIndex: 1000,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  projectMenuItem: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  projectMenuItemActive: {
    backgroundColor: '#fff',
  },
  projectMenuItemText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  projectMenuItemTextActive: {
    color: '#000',
  },
  projectMenuItemDisabled: {
    opacity: 0.5,
  },
  titleSection: {
    marginBottom: 10,
  },
  titleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    position: 'relative',
  },
  taskTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    flex: 1,
  },
  titleInput: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 5,
    padding: 10,
    backgroundColor: '#fff',
  },

  tickButton: {
    backgroundColor: '#007AFF',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  taskId: {
    fontSize: 12,
    color: '#666',
    marginBottom: 0,
  },
  divider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 10,
  },
  descriptionSection: {
    marginBottom: 0,
  },
  descriptionSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000',
    marginBottom: 10,
  },
  descriptionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    minHeight: 60,
    position: 'relative',
  },
  descriptionText: {
    fontSize: 14,
    color: '#000',
    flex: 1,
    lineHeight: 24,
  },
  descriptionContent: {
    flex: 1,
  },
  descriptionLine: {
    fontSize: 14,
    color: '#000',
    lineHeight: 24,
    marginBottom: 4,
  },
  linkContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    paddingVertical: 2,
  },
  linkText: {
    fontSize: 14,
    color: '#007AFF',
    textDecorationLine: 'underline',
    marginLeft: 4,
    flex: 1,
  },
  contactInfoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    paddingVertical: 2,
  },
  contactInfoText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 4,
    flex: 1,
  },
  descriptionInput: {
    fontSize: 16,
    color: '#000',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 5,
    padding: 10,
    backgroundColor: '#fff',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  editContainer: {
    marginBottom: 15,
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 10,
    gap: 10,
  },
  saveButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 5,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 5,
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
  },
  actionIcons: {
    width: '60%',
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginVertical: 5,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: '#000',
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  actionIconActive: {
    borderColor: '#007AFF',
    borderWidth: 2,
  },
  imageIndicator: {
    position: 'absolute',
    top: -2,
    right: -2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageIndicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#007AFF',
  },
  audioLogoContainer: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  audioLogo: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 16,
    gap: 2,
  },
  audioBar: {
    width: 2,
    backgroundColor: '#ccc',
    borderRadius: 1,
    height: 8,
  },
  audioBarActive: {
    backgroundColor: '#000',
    height: 16,
  },
  taskDetailsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 20,
  },
  detailColumn: {
    flex: 1,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  detailLabel: {
    fontSize: 14,
    color: '#000',
    marginLeft: 10,
  },
  addSubtaskButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 5,
  },
  addSubtaskText: {
    fontSize: 16,
    color: '#000',
    marginLeft: 10,
  },
  tabsContainer: {
    width:'80%',
    flexDirection: 'row',
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 5,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    marginHorizontal: 5,
    alignItems: 'center',
  },
  activeTab: {
    backgroundColor: '#000',
  },
  tabText: {
    fontSize: 10,
    color: '#000',
    fontWeight: '600',
  },
  activeTabText: {
    color: '#fff',
  },
  commentSection: {
    marginVertical: 5,
  },
  commentItem: {
    flexDirection: 'row',
    marginBottom: 15,
  },
  commentAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  commentAvatarText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  commentContent: {
    flex: 1,
  },
  commentAuthor: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 5,
  },
  commentText: {
    fontSize: 14,
    color: '#000',
  },
  commentInputContainer: {
    marginTop: 20,
    marginBottom: 20,
  },
  commentInput: {
    backgroundColor: '#000',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  commentInputText: {
    flex: 1,
    backgroundColor: 'transparent',
    marginRight: 10,
  },
  commentInputIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 5,
  },
  commentTextInput: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    paddingHorizontal: 0,
    paddingVertical: 0,
    textAlignVertical: 'top',
    minHeight: 24,
  },
  sendButton: {
    width: 35,
    height: 35,
    borderRadius: 17.5,
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 5,
  },
  errorText: {
    color: 'red',
    textAlign: 'center',
    marginTop: 20,
  },
  imageModalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageModalContent: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  imageModalHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  imageModalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  imageIndicator: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  imageIndicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#007AFF',
  },
  imageIndicatorText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  overdueText: {
    color: '#ff4444',
    fontWeight: '600',
  },
  imageUrlModalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    backdropFilter: 'blur(10px)',
  },
  imageUrlModalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    height: '100%',
  },
  imageUrlModalContent: {
    width: Dimensions.get('window').width * 0.8,
    height: Dimensions.get('window').height * 0.8,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 10,
  },
  imageUrlModalCloseButton: {
    position: 'absolute',
    top: 15,
    right: 15,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageUrlModalImage: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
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
    color: 'white',
  },
  addButton: {
    padding: 2,
  },
  selectedImageContainer: {
    position: 'relative',
    marginBottom: 10,
    borderRadius: 10,
    overflow: 'hidden',
  },
  selectedImagePreview: {
    width: '100%',
    height: 150,
    borderRadius: 10,
  },
  removeImageButton: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 15,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  commentImageContainer: {
    marginTop: 8,
    borderRadius: 8,
    overflow: 'hidden',
  },
  commentImage: {
    width: 200,
    height: 150,
    borderRadius: 8,
  },
  commentImageLinkContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  commentImageLink: {
    fontSize: 14,
    color: '#007AFF',
    marginLeft: 6,
    fontWeight: '500',
  },
  commentTime: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
  },
  noCommentsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  noCommentsText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 10,
    marginBottom: 5,
  },
  noCommentsSubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  // Dropdown menu styles
  menuContainer: {
    position: 'relative',
    zIndex: 999999,
  },
  refreshButton: {
    padding: 8,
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
  // AI Section styles
  aiSection: {
    flex: 1,
    paddingHorizontal: 20,
  },
  aiEmptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  aiEmptyText: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    textAlign: 'center',
  },
  aiEmptySubtext: {
    marginTop: 8,
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default SubtaskDetails; 
