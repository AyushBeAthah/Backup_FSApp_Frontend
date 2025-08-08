import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Image, ScrollView, Alert, ActivityIndicator } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import * as ImagePicker from 'react-native-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import API_CONFIG from '../config/api';
import axios from 'axios';
import { useQuery, useMutation, gql } from '@apollo/client';
import { client } from '../config/apollo';
import { useDispatch } from 'react-redux';
import { setUser } from '../store/slices/userSlice';

// Correct GraphQL queries and mutations
const GET_USER_DETAILS = gql`
  query {
    getUserDetails {
      id
      name
      email
      designation
      aboutUser
      profileImage
      phone
      isVerified
      createdAt
      updatedAt
      blockedDomains
    }
  }
`;

const UPDATE_USER_DETAILS = gql`
  mutation UpdateUserDetails($input: UpdateUserInput!) {
    updateUserDetails(input: $input) {
      id
      name
      email
      designation
      aboutUser
      profileImage
      phone
      isVerified
      createdAt
      updatedAt
      blockedDomains
    }
  }
`;

const GET_BLOCKED_DOMAINS = gql`
  query {
    getBlockedDomains {
      blockedDomains
    }
  }
`;

const UPDATE_BLOCKED_DOMAINS = gql`
  mutation UpdateBlockedDomains($input: UpdateBlockedDomainsInput!) {
    updateBlockedDomains(input: $input) {
      id
      blockedDomains
      message
    }
  }
`;

const Profile = ({ navigation }) => {
  const { data, loading, error, refetch } = useQuery(GET_USER_DETAILS, {
    onError: (error) => {
      console.error('GraphQL Error in Profile:', error);
      console.error('Error details:', {
        message: error.message,
        graphQLErrors: error.graphQLErrors,
        networkError: error.networkError,
        extraInfo: error.extraInfo
      });
      
      // If it's an authentication error, redirect to login
      if (error.message.includes('Unauthorized') || error.message.includes('401')) {
        Alert.alert(
          'Authentication Error',
          'Your session has expired. Please log in again.',
          [
            {
              text: 'OK',
              onPress: () => navigation.navigate('Login')
            }
          ]
        );
      }
    },
    errorPolicy: 'all',
    fetchPolicy: 'cache-and-network'
  });
  const { data: blockedDomainsData, loading: blockedDomainsLoading, refetch: refetchBlockedDomains } = useQuery(GET_BLOCKED_DOMAINS, {
    onError: (error) => {
      console.error('GraphQL Error in Blocked Domains:', error);
    }
  });
  const [updateUserDetailsMutation] = useMutation(UPDATE_USER_DETAILS);
  const [updateBlockedDomainsMutation] = useMutation(UPDATE_BLOCKED_DOMAINS);
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    designation: '',
    about: '',
    profileImage: ''
  });
  const [blockedDomains, setBlockedDomains] = useState([]);
  const [newDomain, setNewDomain] = useState('');
  const [imageLoading, setImageLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingDomains, setSavingDomains] = useState(false);
  const dispatch = useDispatch();

  // Debug: Log authentication token
  useEffect(() => {
    const checkAuth = async () => {
      const token = await AsyncStorage.getItem('userToken');
      console.log('Profile Screen - Auth Token:', token ? 'Token exists' : 'No token found');
      
      if (!token) {
        Alert.alert(
          'Authentication Error',
          'No authentication token found. Please log in again.',
          [
            {
              text: 'OK',
              onPress: () => navigation.navigate('Login')
            }
          ]
        );
      }
    };
    checkAuth();
  }, [navigation]);

  useEffect(() => {
    if (data && data.getUserDetails) {
      console.log('Profile Screen - User data received:', data.getUserDetails);
      setProfile({
        name: data.getUserDetails.name || '',
        email: data.getUserDetails.email || '',
        designation: data.getUserDetails.designation || '',
        about: data.getUserDetails.aboutUser || '',
        profileImage: data.getUserDetails.profileImage || ''
      });
      // Set blocked domains from user details if available
      if (data.getUserDetails.blockedDomains) {
        setBlockedDomains(data.getUserDetails.blockedDomains);
      }
    }
  }, [data]);

  useEffect(() => {
    if (blockedDomainsData && blockedDomainsData.getBlockedDomains) {
      setBlockedDomains(blockedDomainsData.getBlockedDomains.blockedDomains || []);
    }
  }, [blockedDomainsData]);

  const updateUserDetails = async () => {
    try {
      setSaving(true);
      const { data } = await updateUserDetailsMutation({
        variables: {
          input: {
            name: profile.name,
            email: profile.email,
            designation: profile.designation,
            aboutUser: profile.about,
            profileImage: profile.profileImage
          }
        }
      });
      Alert.alert('Success', 'Profile updated successfully');
      refetch();
      // Update Redux store with new user data
      if (data && data.updateUserDetails) {
        let userData = data.updateUserDetails;
        if (!userData.integrations) {
          userData.integrations = { outlook: null, gmail: null };
        }
        dispatch(setUser(userData));
      }
    } catch (err) {
      console.error('Update User Details Error:', err);
      Alert.alert('Error', err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibrary({
        mediaType: 'photo',
        includeBase64: true,
        maxHeight: 500,
        maxWidth: 500
      });

      if (result.assets && result.assets[0]) {
        const image = result.assets[0];
        setImageLoading(true);

        // Upload to Cloudinary
        const formData = new FormData();
        formData.append('file', {
          uri: image.uri,
          type: image.type,
          name: 'profile-image.jpg'
        });
        formData.append('upload_preset', 'unsigned_preset');

        const cloudinaryResponse = await axios.post(
          'https://api.cloudinary.com/v1_1/ddqihctud/image/upload',
          formData,
          {
            headers: {
              'Content-Type': 'multipart/form-data'
            }
          }
        );

        if (cloudinaryResponse.data && cloudinaryResponse.data.secure_url) {
          setProfile(prev => ({
            ...prev,
            profileImage: cloudinaryResponse.data.secure_url
          }));
          Alert.alert('Success', 'Image uploaded successfully');
        } else {
          throw new Error('Failed to get image URL from Cloudinary');
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    } finally {
      setImageLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setProfile(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const addBlockedDomain = () => {
    if (!newDomain.trim()) {
      Alert.alert('Error', 'Please enter a domain');
      return;
    }
    
    let domain = newDomain.trim().toLowerCase();
    
    // Remove http/https and www if present
    domain = domain.replace(/^https?:\/\//, '').replace(/^www\./, '');
    
    // Basic domain validation
    const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    if (!domainRegex.test(domain)) {
      Alert.alert('Error', 'Please enter a valid domain (e.g., example.com)');
      return;
    }
    
    if (blockedDomains.includes(domain)) {
      Alert.alert('Error', 'Domain already exists');
      return;
    }
    
    setBlockedDomains(prev => [...prev, domain]);
    setNewDomain('');
  };

  const removeBlockedDomain = (domainToRemove) => {
    Alert.alert(
      'Remove Domain',
      `Are you sure you want to remove "${domainToRemove}" from blocked domains?`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            setBlockedDomains(prev => prev.filter(domain => domain !== domainToRemove));
          },
        },
      ]
    );
  };

  const updateBlockedDomains = async () => {
    try {
      setSavingDomains(true);
      const { data } = await updateBlockedDomainsMutation({
        variables: {
          input: {
            blockedDomains: blockedDomains
          }
        }
      });
      Alert.alert('Success', 'Blocked domains updated successfully');
      refetchBlockedDomains();
    } catch (err) {
      console.error('Update Blocked Domains Error:', err);
      Alert.alert('Error', err.message || 'Failed to update blocked domains');
    } finally {
      setSavingDomains(false);
    }
  };

  if (loading || blockedDomainsLoading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Error loading profile: {error.message}</Text>
        <Text style={styles.errorDetails}>
          {error.graphQLErrors && error.graphQLErrors.length > 0 
            ? `GraphQL Errors: ${error.graphQLErrors.map(e => e.message).join(', ')}`
            : ''
          }
        </Text>
        <Text style={styles.errorDetails}>
          {error.networkError 
            ? `Network Error: ${error.networkError.message}`
            : ''
          }
        </Text>
        <TouchableOpacity 
          style={styles.retryButton}
          onPress={() => refetch()}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Profile Header */}
      <View style={styles.profileHeader}>
        <TouchableOpacity 
          style={styles.profileImageContainer} 
          onPress={pickImage}
        >
          {profile.profileImage ? (
            <Image 
              source={{ uri: profile.profileImage }} 
              style={styles.profileImage}
            />
          ) : (
            <View style={styles.placeholderContainer}>
              <Icon name="person" size={40} color="#666" />
              <Text style={styles.placeholderText}>Add Profile Photo</Text>
            </View>
          )}
          {imageLoading && (
            <View style={styles.imageLoader}>
              <ActivityIndicator size="small" color="#fff" />
            </View>
          )}
        </TouchableOpacity>
        <Text style={styles.userName}>{profile.name || 'Hello User'}</Text>
      </View>

      {/* Profile Form */}
      <View style={styles.formContainer}>
        <View style={styles.formField}>
          <Icon name="person" size={24} color="#666" style={styles.fieldIcon} />
          <TextInput
            style={styles.input}
            placeholder="Full Name"
            placeholderTextColor="#888"  
            value={profile.name}
            onChangeText={(text) => handleInputChange('name', text)}
          />
        </View>

        <View style={styles.formField}>
          <Icon name="email" size={24} color="#666" style={styles.fieldIcon} />
          <TextInput
            style={styles.input}
            placeholder="Email Address"
            placeholderTextColor="#888"  
            value={profile.email}
            onChangeText={(text) => handleInputChange('email', text)}
            keyboardType="email-address"
          />
        </View>

        <View style={styles.formField}>
          <Icon name="work" size={24} color="#666" style={styles.fieldIcon} />
          <TextInput
            style={styles.input}
            placeholder="Designation"
            placeholderTextColor="#888"  
            value={profile.designation}
            onChangeText={(text) => handleInputChange('designation', text)}
          />
        </View>

        <View style={styles.formField}>
          <Icon name="description" size={24} color="#666" style={styles.fieldIcon} />
          <TextInput
            style={[styles.input, styles.aboutInput]}
            placeholder="Tell me about youself in brief"
            placeholderTextColor="#888"  
            value={profile.about}
            onChangeText={(text) => handleInputChange('about', text)}
            multiline
            numberOfLines={4}
          />
        </View>

        <TouchableOpacity 
          style={styles.saveButton}
          onPress={updateUserDetails}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>{saving ? 'Updating...' : 'Save Profile'}</Text>
        </TouchableOpacity>

        {/* Blocked Domains Section */}
        <View style={styles.sectionDivider} />
        
        <View style={styles.sectionHeader}>
          <Icon name="block" size={24} color="#666" style={styles.fieldIcon} />
          <Text style={styles.sectionTitle}>Blocked Email Domains</Text>
        </View>
        
        <Text style={styles.sectionDescription}>
          Add domains you want to filter out from email processing. These will be combined with system defaults.
        </Text>

        {/* Add New Domain */}
        <View style={styles.addDomainContainer}>
          <View style={styles.addDomainInput}>
            <TextInput
              style={styles.domainInput}
              placeholder="Enter domain (e.g., spam.com)"
              placeholderTextColor="#888"
              value={newDomain}
              onChangeText={setNewDomain}
              onSubmitEditing={addBlockedDomain}
            />
            <TouchableOpacity 
              style={styles.addDomainButton}
              onPress={addBlockedDomain}
            >
              <Icon name="add" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Blocked Domains List */}
        {blockedDomains.length > 0 ? (
          <View style={styles.domainsList}>
            <Text style={styles.domainsListTitle}>Your Blocked Domains ({blockedDomains.length}):</Text>
            {blockedDomains.map((domain, index) => (
              <View key={index} style={styles.domainItem}>
                <Icon name="domain" size={16} color="#666" style={{ marginRight: 10 }} />
                <Text style={styles.domainText}>{domain}</Text>
                <TouchableOpacity 
                  style={styles.removeDomainButton}
                  onPress={() => removeBlockedDomain(domain)}
                >
                  <Icon name="close" size={16} color="black" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyDomainsList}>
            <Icon name="info" size={20} color="#666" style={{ marginBottom: 5 }} />
            <Text style={styles.emptyDomainsText}>No custom blocked domains added yet</Text>
            <Text style={styles.emptyDomainsSubtext}>Add domains above to filter them from email processing</Text>
          </View>
        )}

        {/* Save Blocked Domains Button */}
        <View style={styles.domainsButtonsContainer}>
          <TouchableOpacity 
            style={[styles.saveButton, styles.saveDomainsButton]}
            onPress={updateBlockedDomains}
            disabled={savingDomains}
          >
            <Text style={styles.saveButtonText}>
              {savingDomains ? 'Updating...' : 'Save Blocked Domains'}
            </Text>
          </TouchableOpacity>
          
          {blockedDomains.length > 0 && (
            <TouchableOpacity 
              style={[styles.saveButton, styles.clearDomainsButton]}
              onPress={() => {
                Alert.alert(
                  'Clear All Domains',
                  'Are you sure you want to remove all blocked domains?',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { 
                      text: 'Clear All', 
                      style: 'destructive',
                      onPress: () => setBlockedDomains([])
                    }
                  ]
                );
              }}
            >
              <Text style={styles.saveButtonText}>Clear All</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  imageLoader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 100,
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginTop: 20,
  },
  errorText: {
    fontSize: 16,
    color: '#ff4444',
    textAlign: 'center',
    marginTop: 20,
    marginBottom: 10,
  },
  errorDetails: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 10,
    paddingHorizontal: 20,
  },
  retryButton: {
    backgroundColor: '#4CAF50',
    padding: 15,
    borderRadius: 25,
    alignItems: 'center',
    marginTop: 20,
    marginHorizontal: 20,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  profileHeader: {
    alignItems: 'center',
    paddingVertical: 30,
    backgroundColor: '#ffffff',
  },
  profileImageContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'black',
    marginBottom: 10,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
  },
  profileImage: {
    width: '100%',
    height: '100%',
  },
  editPhotoButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#4CAF50',
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  userName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  formContainer: {
    padding: 20,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  formField: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    paddingVertical: 15,
    marginBottom: 15,
  },
  fieldIcon: {
    marginRight: 15,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  aboutInput: {
    height: 100,
  },
  saveButton: {
    backgroundColor: 'black',
    padding: 15,
    borderRadius: 25,
    alignItems: 'center',
    marginTop: 20,
  },
  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  sectionDivider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  sectionDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
    lineHeight: 20,
  },
  addDomainContainer: {
    marginBottom: 20,
  },
  addDomainInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  domainInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  addDomainButton: {
    backgroundColor: 'black',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  domainsList: {
    marginBottom: 20,
  },
  domainsListTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  domainItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8f8f8',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  domainText: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  removeDomainButton: {
    padding: 5,
  },
  saveDomainsButton: {
    backgroundColor: 'black',
  },
  emptyDomainsList: {
    alignItems: 'center',
    paddingVertical: 20,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    marginBottom: 20,
  },
  emptyDomainsText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  emptyDomainsSubtext: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  domainsButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  clearDomainsButton: {
    borderWidth:1,
    borderColor:'black',
    flex: 1,
  },
});

export default Profile;