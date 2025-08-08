import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, useColorScheme, Modal, Switch, Pressable } from 'react-native';
import { Linking, Alert } from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import config from '../config/env';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

const CLIENT_ID = config.oauth.outlook.clientId;
const REDIRECT_URI = config.oauth.outlook.redirectUri;
const SCOPES = 'openid offline_access Mail.Read Calendars.Read Calendars.ReadWrite';
const AUTH_URL = `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=${CLIENT_ID}&response_type=code&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&response_mode=query&scope=${encodeURIComponent(SCOPES)}&prompt=select_account`;

// Update Gmail OAuth constants for web-based flow
const GMAIL_CLIENT_ID = config.oauth.gmail.clientId;
const GMAIL_REDIRECT_URI = config.oauth.gmail.redirectUri;
const GMAIL_SCOPES = 'https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/userinfo.email';

// Cooldown duration in milliseconds (90 minutes)
const COOLDOWN_DURATION = 10 * 60 * 1000;

// GraphQL mutations for the new unified API
const MANAGE_EMAIL_INTEGRATION = `
  mutation ManageEmailIntegration($input: IntegrationManagementInput!) {
    manageEmailIntegration(input: $input) {
      integrationType
      isConnected
      message
      needsReauth
      lastSync
      email
      expiresAt
    }
  }
`;

const GET_ALL_INTEGRATION_STATUSES = `
  query GetAllEmailIntegrationStatuses {
    getAllEmailIntegrationStatuses {
      integrationType
      isConnected
      message
      needsReauth
      lastSync
      email
      expiresAt
    }
  }
`;

const Integrations = ({ navigation }) => {
  const dispatch = useDispatch();
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const integrationsStatus = useSelector(state => state.user.integrations);
  const [outlookConnected, setOutlookConnected] = useState(false);
  const [outlookConnecting, setOutlookConnecting] = useState(false);
  const [gmailConnected, setGmailConnected] = useState(false);
  const [gmailConnecting, setGmailConnecting] = useState(false);
  const [outlookLastUsed, setOutlookLastUsed] = useState(null);
  const [gmailLastUsed, setGmailLastUsed] = useState(null);
  
  // Dropdown menu state
  const [showDropdownMenu, setShowDropdownMenu] = useState(false);
  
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
  
  // Popup states
  const [showDisconnectPopup, setShowDisconnectPopup] = useState(false);
  const [selectedIntegration, setSelectedIntegration] = useState(null);

  const integrations = [
    {
      name: 'Gmail',
      logo: 'https://res.cloudinary.com/ddqihctud/image/upload/v1746439366/Gmail-logo-design-on-transparent-background-PNG_ma14bq.png',
      description: 'Automatically pull tasks from your Gmail inbox. Convert emails into actionable tasks with due dates and priorities.',
    },
    {
      name: 'Microsoft Outlook',
      logo: 'https://res.cloudinary.com/ddqihctud/image/upload/v1746439365/11735761301nvlr1qwrke2o9d9z3dnskqxogi8fjrgo3lkw5yvf8rvxpoh7vffospcl3rhzihzin2dixub5zp7rwmoej0wf2axry00uagvjspgx_urcu8a.webp',
      description: 'Auto-pull tasks from Outlook. Turn emails into tasks with due dates and priorities. After authentication, fetching and AI processing may take a minute—keep using the app, tasks will appear automatically under Incomplete Tasks screen.',
    },
    {
      name: 'Slack',
      logo: 'https://res.cloudinary.com/ddqihctud/image/upload/v1746439366/slack-logo-11609355403bvkrb66pg8_vdbrfl.png',
      description: 'Connect Slack to automatically extract tasks from your conversations and organize them efficiently.',
    },
    {
      name: 'WhatsApp',
      logo: 'https://res.cloudinary.com/ddqihctud/image/upload/v1746439366/whatsapp-logo-11609355403bvkrb66pg8_vdbrfl.png',
      description: 'Connect WhatsApp to automatically extract tasks from your conversations and organize them efficiently.',
    },
  ];
  console.log("token", AsyncStorage.getItem('userToken'));
  
  useEffect(() => {
    // On mount, check AsyncStorage for connection status and last used timestamps
    const loadIntegrationData = async () => {
      const outlookConnectedVal = await AsyncStorage.getItem('outlookConnected');
      const gmailConnectedVal = await AsyncStorage.getItem('gmailConnected');
      const outlookLastUsedVal = await AsyncStorage.getItem('outlookLastUsed');
      const gmailLastUsedVal = await AsyncStorage.getItem('gmailLastUsed');
      
      setOutlookConnected(outlookConnectedVal === 'true');
      setGmailConnected(gmailConnectedVal === 'true');
      setOutlookLastUsed(outlookLastUsedVal ? parseInt(outlookLastUsedVal) : null);
      setGmailLastUsed(gmailLastUsedVal ? parseInt(gmailLastUsedVal) : null);
    };
    
    loadIntegrationData();
    // Also fetch current status from backend
    fetchIntegrationStatuses();
  }, []);

  // Function to fetch integration statuses from backend
  const fetchIntegrationStatuses = async () => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      const response = await fetch(config.backend.graphqlEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          query: GET_ALL_INTEGRATION_STATUSES,
        }),
      });
      const result = await response.json();
      
      if (result?.data?.getAllEmailIntegrationStatuses) {
        const statuses = result.data.getAllEmailIntegrationStatuses;
        statuses.forEach(status => {
          if (status.integrationType === 'gmail') {
            setGmailConnected(status.isConnected);
            if (status.isConnected) {
              AsyncStorage.setItem('gmailConnected', 'true');
            } else {
              AsyncStorage.removeItem('gmailConnected');
            }
          } else if (status.integrationType === 'outlook') {
            setOutlookConnected(status.isConnected);
            if (status.isConnected) {
              AsyncStorage.setItem('outlookConnected', 'true');
            } else {
              AsyncStorage.removeItem('outlookConnected');
            }
          }
        });
      }
    } catch (error) {
      console.error('Error fetching integration statuses:', error);
    }
  };

  // Function to check if an integration is in cooldown
  const isInCooldown = (lastUsedTime) => {
    if (!lastUsedTime) return false;
    const now = Date.now();
    const timeSinceLastUsed = now - lastUsedTime;
    return timeSinceLastUsed < COOLDOWN_DURATION;
  };

  // Function to get remaining cooldown time in minutes
  const getRemainingCooldownMinutes = (lastUsedTime) => {
    if (!lastUsedTime) return 0;
    const now = Date.now();
    const timeSinceLastUsed = now - lastUsedTime;
    const remainingTime = COOLDOWN_DURATION - timeSinceLastUsed;
    return Math.ceil(remainingTime / (60 * 1000));
  };

  // Function to check if an integration is disabled due to cooldown
  const isIntegrationDisabled = (integrationName) => {
    if (integrationName === 'Microsoft Outlook') {
      return gmailLastUsed && isInCooldown(gmailLastUsed);
    } else if (integrationName === 'Gmail') {
      return outlookLastUsed && isInCooldown(outlookLastUsed);
    }
    return false;
  };

  // Function to get cooldown message
  const getCooldownMessage = (integrationName) => {
    if (integrationName === 'Microsoft Outlook' && gmailLastUsed && isInCooldown(gmailLastUsed)) {
      const remainingMinutes = getRemainingCooldownMinutes(gmailLastUsed);
      return `Gmail was recently connected. Please wait ${remainingMinutes} minutes before connecting Outlook.`;
    } else if (integrationName === 'Gmail' && outlookLastUsed && isInCooldown(outlookLastUsed)) {
      const remainingMinutes = getRemainingCooldownMinutes(outlookLastUsed);
      return `Outlook was recently connected. Please wait ${remainingMinutes} minutes before connecting Gmail.`;
    }
    return '';
  };

  // Function to record integration usage
  const recordIntegrationUsage = async (integrationName) => {
    const timestamp = Date.now();
    if (integrationName === 'Microsoft Outlook') {
      setOutlookLastUsed(timestamp);
      await AsyncStorage.setItem('outlookLastUsed', timestamp.toString());
    } else if (integrationName === 'Gmail') {
      setGmailLastUsed(timestamp);
      await AsyncStorage.setItem('gmailLastUsed', timestamp.toString());
    }
  };

  // Handle toggle switch change
  const handleToggleChange = (integration, newValue) => {
    const isOutlook = integration.name === 'Microsoft Outlook';
    const isGmail = integration.name === 'Gmail';
    
    // Only allow Gmail and Outlook integrations
    if (!isOutlook && !isGmail) {
      Alert.alert(
        'Coming Soon',
        `${integration.name} integration is coming soon!`,
        [
          {
            text: 'OK',
            style: 'default',
          },
        ]
      );
      return;
    }
    
    if (newValue) {
      // Connecting - start connection after 0.5 seconds
      setTimeout(() => {
        if (integration.name === 'Microsoft Outlook') {
          handleConnectOutlook();
        } else if (integration.name === 'Gmail') {
          handleConnectGmail();
        }
      }, 500);
    } else {
      // Disconnecting - show confirmation popup
      setSelectedIntegration(integration);
      setShowDisconnectPopup(true);
    }
  };

  // Handle disconnect confirmation using new unified API
  const handleDisconnectConfirm = async () => {
    setShowDisconnectPopup(false);
    
    try {
      const token = await AsyncStorage.getItem('userToken');
      const integrationType = selectedIntegration.name.toLowerCase().includes('outlook') ? 'outlook' : 'gmail';
      
      const response = await fetch(config.backend.graphqlEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          query: MANAGE_EMAIL_INTEGRATION,
          variables: {
            input: {
              integrationType: integrationType,
              action: "disconnect"
            }
          },
        }),
      });
      
      const result = await response.json();
      
      if (result?.data?.manageEmailIntegration?.isConnected === false) {
        // Update local state
        if (integrationType === 'outlook') {
          setOutlookConnected(false);
          await AsyncStorage.removeItem('outlookConnected');
        } else if (integrationType === 'gmail') {
          setGmailConnected(false);
          await AsyncStorage.removeItem('gmailConnected');
        }
        
        Alert.alert('Success', `${selectedIntegration.name} disconnected successfully!`);
      } else {
        Alert.alert('Error', `Failed to disconnect ${selectedIntegration.name}. Please try again.`);
      }
    } catch (error) {
      console.error('Error disconnecting integration:', error);
      Alert.alert('Error', `Failed to disconnect ${selectedIntegration.name}. Please try again.`);
    }
  };

  useEffect(() => {
    // Listen for OAuth callback (deep link)
    const getCodeFromUrl = (url) => {
      const match = url.match(/[?&]code=([^&]+)/);
      return match ? decodeURIComponent(match[1]) : null;
    };
    
    const handleDeepLink = async ({ url }) => {
      console.log('Deep link handler triggered. URL received:', url);
      
      if (url.startsWith('myapp://gmail-success')) {
        // For Gmail, we need to wait for the backend to process the token
        // The success URL is called after the backend has processed the token
        setGmailConnected(true);
        setGmailConnecting(false);
        await AsyncStorage.setItem('gmailConnected', 'true');
        await recordIntegrationUsage('Gmail');
        await fetchIntegrationStatuses(); // Refresh status from backend
        Alert.alert('Success', 'Gmail connected successfully!');
      } else if (url.startsWith('myapp://gmail-failure')) {
        Alert.alert('Error', 'Failed to connect Gmail.');
        setGmailConnected(false);
        setGmailConnecting(false);
      } else {
        // Handle Outlook OAuth callback
        const code = getCodeFromUrl(url);
        if (code) {
          setOutlookConnecting(true);
          try {
            const token = await AsyncStorage.getItem('userToken');
            
            // Use the new unified API for Outlook connection
            const response = await fetch(config.backend.graphqlEndpoint, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
              },
              body: JSON.stringify({
                query: MANAGE_EMAIL_INTEGRATION,
                variables: {
                  input: {
                    integrationType: "outlook",
                    action: "connect",
                    code: code
                  }
                },
              }),
            });
            
            const result = await response.json();
            
            if (result?.data?.manageEmailIntegration?.isConnected) {
              await AsyncStorage.setItem('outlookConnected', 'true');
              setOutlookConnected(true);
              await recordIntegrationUsage('Microsoft Outlook');
              await fetchIntegrationStatuses(); // Refresh status from backend
              Alert.alert('Success', 'Outlook connected successfully!');
            } else {
              setOutlookConnected(false);
              Alert.alert('Error', 'Failed to connect Outlook. Please try again.');
            }
          } catch (e) {
            console.error('Error connecting Outlook:', e);
            setOutlookConnected(false);
            Alert.alert('Error', 'Failed to connect Outlook. Please try again.');
          } finally {
            setOutlookConnecting(false);
          }
        } else {
          console.log('No code found in URL.');
          Alert.alert('No OAuth Code', 'No code parameter found in the URL.');
        }
      }
    };
    
    const listener = Linking.addEventListener('url', handleDeepLink);
    Linking.getInitialURL().then(url => {
      if (url) handleDeepLink({ url });
    });
    return () => listener.remove();
  }, []);

  const handleConnectOutlook = async () => {
    // Check if Gmail was recently connected
    if (gmailLastUsed && isInCooldown(gmailLastUsed)) {
      const remainingMinutes = getRemainingCooldownMinutes(gmailLastUsed);
      Alert.alert(
        'Cooldown Active',
        `Gmail was recently connected. Please wait ${remainingMinutes} minutes before connecting Outlook.`
      );
      return;
    }

    setOutlookConnecting(true);
    try {
      await Linking.openURL(AUTH_URL);
    } catch (e) {
      Alert.alert('OAuth Error', e.message);
      setOutlookConnecting(false);
    }
  };

  const handleConnectGmail = async () => {
    // Check if Outlook was recently connected
    if (outlookLastUsed && isInCooldown(outlookLastUsed)) {
      const remainingMinutes = getRemainingCooldownMinutes(outlookLastUsed);
      Alert.alert(
        'Cooldown Active',
        `Outlook was recently connected. Please wait ${remainingMinutes} minutes before connecting Gmail.`
      );
      return;
    }

    setGmailConnecting(true);
    try {
      const token = await AsyncStorage.getItem('userToken');
      const gmailAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${GMAIL_CLIENT_ID}&redirect_uri=${encodeURIComponent(GMAIL_REDIRECT_URI)}&response_type=code&scope=${encodeURIComponent(GMAIL_SCOPES)}&access_type=offline&prompt=consent&state=${encodeURIComponent(token)}`;
      const canOpen = await Linking.canOpenURL(gmailAuthUrl);
      if (canOpen) {
        await Linking.openURL(gmailAuthUrl);
        
        // Set a timeout to reset connecting state if user doesn't return
        setTimeout(() => {
          if (gmailConnecting) {
            setGmailConnecting(false);
            Alert.alert('Connection Timeout', 'Gmail connection timed out. Please try again.');
          }
        }, 300000); // 5 minutes timeout
      } else {
        Alert.alert('Error', 'Cannot open browser for Gmail login.');
        setGmailConnecting(false);
      }
    } catch (e) {
      Alert.alert('OAuth Error', e.message);
      setGmailConnecting(false);
    }
  };

  const handleRefresh = async () => {
    // Refresh integration status from backend
    await fetchIntegrationStatuses();
    Alert.alert('Refresh', 'Integration status refreshed!');
  };

  return (
    <Pressable 
      style={[styles.container, { backgroundColor: '#ffffff' }]}
      onPress={() => setShowDropdownMenu(false)}
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Text style={[styles.superAppText, { color: '#007AFF' }]}>
          Super App
        </Text>
        <View style={styles.menuContainer}>
          <TouchableOpacity
            style={styles.refreshButton}
            onPress={() => {
              console.log('Refresh button clicked, toggling dropdown');
              setShowDropdownMenu(!showDropdownMenu);
            }}
            onPressIn={(e) => e.stopPropagation()}
          >
            <MaterialIcons name="refresh" size={24} color="#333" />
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
                  console.log('Integrations menu item clicked');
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

      <ScrollView style={styles.scrollView}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: '#000000' }]}>
            Integrations
          </Text>
          <Text style={[styles.subtitle, { color: '#000000' }]}>
            Connect your tools to automatically pull tasks and stay organized
          </Text>
          <Text style={[styles.subtitle, { color: '#000000' }]}>Donot click again and again on toggle button as  
            we are analsying and preapring the tasks for you. once its done it can be swtiched on automatically
          </Text>
        </View>

        <View style={styles.integrationList}>
          {integrations.map((integration, index) => {
            const isOutlook = integration.name === 'Microsoft Outlook';
            const isGmail = integration.name === 'Gmail';
            const isConnected = isOutlook
              ? outlookConnected
              : isGmail
              ? gmailConnected
              : false;
            const isDisabled = isIntegrationDisabled(integration.name);
            const isComingSoon = !isOutlook && !isGmail;

            return (
              <View key={index} style={styles.integrationItem}>
                <Image
                  source={{ uri: integration.logo }}
                  style={styles.integrationLogo}
                  resizeMode="contain"
                  onError={(e) => console.error(`Error loading image ${integration.name}:`, e)}
                />
                <Text style={[styles.integrationName, { color: isComingSoon ? '#999999' : '#000000' }]}>
                  {integration.name}
                </Text>
                <Switch
                  value={isConnected}
                  onValueChange={(newValue) => handleToggleChange(integration, newValue)}
                  trackColor={{ false: '#e0e0e0', true: '#34C759' }}
                  thumbColor={isConnected ? '#ffffff' : '#ffffff'}
                  disabled={isComingSoon || (isOutlook ? outlookConnecting || isDisabled : isGmail ? gmailConnecting || isDisabled : false)}
                />
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Disconnect Popup */}
      <Modal
        visible={showDisconnectPopup}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowDisconnectPopup(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalQuestion}>
              Are you sure you want to disconnect?
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.yesButton}
                onPress={handleDisconnectConfirm}
              >
                <Text style={styles.yesButtonText}>Yes</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.noButton}
                onPress={() => setShowDisconnectPopup(false)}
              >
                <Text style={styles.noButtonText}>No</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    zIndex: 1,
  },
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
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
    zIndex: 999998,
  },
  superAppText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  refreshButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  refreshIcon: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 20,
    lineHeight: 22,
  },
  integrationList: {
    paddingHorizontal: 20,
  },
  integrationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  integrationLogo: {
    width: 40,
    height: 40,
    marginRight: 15,
  },
  integrationName: {
    fontSize: 16,
    fontWeight: '500',
    flex: 1,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: '#000000',
    borderRadius: 15,
    padding: 30,
    margin: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  modalQuestion: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'left',
    marginBottom: 25,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 15,
  },
  yesButton: {
    backgroundColor: '#ffffff',
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 8,
    flex: 1,
    alignItems: 'center',
  },
  yesButtonText: {
    color: '#000000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  noButton: {
    backgroundColor: '#000000',
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffffff',
    flex: 1,
    alignItems: 'center',
  },
  noButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default Integrations;
