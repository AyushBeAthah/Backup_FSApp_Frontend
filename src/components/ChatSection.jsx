import { StyleSheet, Text, View, ScrollView, Image, TouchableOpacity } from 'react-native'
import React, { useRef, useEffect, useState } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import Icon from 'react-native-vector-icons/MaterialIcons'
import { getSocket } from '../utils/socket'
import { updateQueueItem } from '../store/slices/queueSlice'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { store } from '../store'
import { useNavigation } from '@react-navigation/native'

const QUEUE_STORAGE_KEY = '@message_queue'

// Function to log AsyncStorage contents
const logAsyncStorage = async () => {
  try {
    const queueData = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
    const parsedQueueData = queueData ? JSON.parse(queueData) : [];
    
    // Format queue data as array of objects
    
    // Get all AsyncStorage data
    const allKeys = await AsyncStorage.getAllKeys();
    const allData = await AsyncStorage.multiGet(allKeys);
    
    // Format all AsyncStorage data as array of objects
    const formattedData = allData.map(([key, value]) => ({
      key,
      value: key === QUEUE_STORAGE_KEY ? JSON.parse(value) : value
    }));
    
  } catch (error) {
    console.error('Error logging AsyncStorage:', error);
  }
};

// Date Separator Component
const DateSeparator = ({ date }) => {
  return (
    <View style={styles.dateSeparatorContainer}>
      <View style={styles.dateSeparatorLine} />
      <Text style={styles.dateSeparatorText}>{date}</Text>
      <View style={styles.dateSeparatorLine} />
    </View>
  );
};

const ChatSection = ({ userId }) => {
  const queueItems = useSelector((state) => state.queue.items);
  const dispatch = useDispatch();
  const scrollViewRef = useRef(null);
  const navigation = useNavigation();
  const [userToken, setUserToken] = useState(null);

  // Add useEffect to log AsyncStorage
  useEffect(() => {
    logAsyncStorage();
  }, [queueItems]); // Log whenever queue items change

  useEffect(() => {
    const fetchToken = async () => {
      const token = await AsyncStorage.getItem('userToken');
      setUserToken(token);
    };
    fetchToken();
  }, []);

  // Subscribe to socket events for message status updates
  useEffect(() => {
    const socket = getSocket();
    if (!socket) {
      return;
    }

    // Subscribe to message status updates
    socket.on('messageStatusUpdate', async (data) => {
      
      try {
        // Get current queue from Redux
        const state = store.getState();
        const queueItems = state.queue.items;
        
        // Find the message in the queue by backendId or clientId
        const messageIndex = queueItems.findIndex(item => 
          item.backendId === data.messageId || item.id === data.clientId
        );
        
        if (messageIndex === -1) {
          return;
        }

       

        // Create updated message object
        const updatedMessage = {
          ...queueItems[messageIndex],
          backendId: data.messageId, // Ensure backendId is set
          status: data.status,
          timestamp: data.timestamp
          
        };
        
        // Update Redux store
        dispatch(updateQueueItem(updatedMessage));
        
        // Update AsyncStorage
        const queueData = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
        if (queueData) {
          const queue = JSON.parse(queueData);
          queue[messageIndex] = updatedMessage;
          await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
        }

        // Log when tasks are ready (status 3)
        if (data.status === 3) {
          console.log('ChatSection: Your tasks are ready! Message ID:', data.messageId);
        }
      } catch (error) {
        console.error('ChatSection: Error handling message status update:', error);
      }
    });

    // Add connection status logging
    socket.on('connect', () => {
      console.log('ChatSection: Socket connected successfully');
    });

    socket.on('disconnect', () => {
      console.log('ChatSection: Socket disconnected');
    });

    socket.on('error', (error) => {
      console.error('ChatSection: Socket error:', error);
    });

    return () => {
      socket.off('messageStatusUpdate');
      socket.off('connect');
      socket.off('disconnect');
      socket.off('error');
    };
  }, [dispatch]); // Only depend on dispatch

  // Separate effect for subscribing to messages
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    // Only subscribe to messages that have a backendId
    queueItems.forEach(item => {
      if (item.backendId) {
        socket.emit('subscribeToMessageStatus', item.backendId);
      }
    });
  }, [queueItems]); // Only run when queueItems changes

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollViewRef.current) {
      scrollViewRef.current.scrollToEnd({ animated: true });
    }
  }, [queueItems]);

  const getStatusIcon = (status) => {
    switch (status) {
      case 0: // initial storage
        return <Icon name="access-time" size={20} color="#666" />;
      case 1: // submitted to backend
        return <Icon name="done" size={20} color="#4CAF50" />;
      case 2: // processing
        return <Icon name="sync" size={20} color="#666" />;
      case 3: // completed
        return <Icon name="done-all" size={20} color="#4CAF50" />;
      case 4: // failed (retry)
        return <Icon name="error" size={20} color="#FFA500" />;
      case 5: // failed (permanent)
        return <Icon name="error" size={20} color="#f44336" />;
      case 6: // all tasks are duplicates
        return <Icon name="warning" size={20} color="#2196F3" />;
      case 7: // some tasks are duplicates
        return <Icon name="info" size={20} color="#2196F3" />;
      default:
        return <Icon name="done" size={20} color="#4CAF50" />;
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 0:
        return 'Stored';
      case 1:
        return 'Submitted';
      case 2:
        return 'Processing';
      case 3:
        return 'Completed';
      case 4:
        return 'Failed ';
      case 5:
        return 'Failed';
      case 6:
        return 'Existing tasks';
      case 7:
        return 'Some tasks are existing';
      case 8:
        return 'No actionable tasks found';
      default:
        return 'Submitted';
    }
  };

  // Helper function to format date
  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        year: 'numeric'
      });
    }
  };

  // Group messages by date
  const groupMessagesByDate = (messages) => {
    const groups = [];
    let currentDate = null;

    messages.forEach((item, index) => {
      const messageDate = formatDate(item.timestamp);
      
      if (messageDate !== currentDate) {
        currentDate = messageDate;
        groups.push({ type: 'date', date: messageDate });
      }
      
      groups.push({ type: 'message', item });
    });

    return groups;
  };

  return (
    <View style={styles.container}>
      
      <ScrollView 
        style={styles.chatContainer}
        ref={scrollViewRef}
      >
        {queueItems.length === 0 ? (
          <View style={styles.emptyStateContainer}>
            <Text style={styles.emptyStateText}>Just give your task—via text or voice—and we'll organize it for you</Text>
            {/* {userId && (
              <Text style={[styles.emptyStateText, { fontSize: 14, color: '#888', marginTop: 8 }]}>User ID: {userId}</Text>
            )} */}
           
          </View>
        ) : (
          groupMessagesByDate(queueItems).map((group, index) => {
            if (group.type === 'date') {
              return <DateSeparator key={`date-${index}`} date={group.date} />;
            }

            const item = group.item;
            return (
              <View key={`message-group-${index}`}>
                <View 
                  key={`other-message-${index}`}
                  style={[styles.messageContainer, styles.userMessage]}
                >
                  <View style={styles.messageContent}>
                    <Text style={styles.userText}>
                      {item.type === 'text'
                        ? item.content
                        : item.type === 'image'
                        ? 'Your image has been uploaded'
                        : 'Your voice has been uploaded'}
                    </Text>
                    <View style={styles.timestamp}>
                      <Text style={styles.statusText}>{getStatusText(item.status)}</Text>
                      <Text style={{ color: '#666', fontSize: 12 }}>
                        {new Date(item.timestamp).toLocaleTimeString()}
                      </Text>
                      {getStatusIcon(item.status)}
                    </View>
                  </View>
                </View>
                {item.status === 2 && (
                  <View style={[styles.messageContainer, styles.otherMessageGif]}>
                    <View style={styles.messageContent}>
                      <Image 
                        source={{ uri: 'https://res.cloudinary.com/ddqihctud/image/upload/v1747113023/Loader_gkuwxq_2_cscszs.gif' }}
                        style={styles.loadingGif}
                        resizeMode="contain"
                      />
                    </View>
                  </View>
                )}
                {item.status === 3 && (
                  <TouchableOpacity 
                    key={`tasks-message-${index}`}
                    style={[styles.messageContainer, styles.otherMessage]}
                    onPress={() => navigation.navigate('AllTasks')}
                  >
                    <View style={styles.messageContent}>
                      <Text style={styles.otherText}>Your tasks are ready</Text>
                    </View>
                  </TouchableOpacity>
                )}
                {/* Status 6: All tasks are duplicates */}
                {item.status === 6 && (
                  <View
                    key={`all-duplicates-message-${index}`}
                    style={[styles.messageContainer, styles.otherMessage]}
                  >
                    <View style={styles.messageContent}>
                      <Text style={styles.otherText}>Tasks are being analysed, these tasks are already existing.</Text>
                    </View>
                  </View>
                )}
                {/* Status 7: Some tasks are duplicates */}
                {item.status === 7 && (
                  <TouchableOpacity
                    key={`some-duplicates-message-${index}`}
                    style={[styles.messageContainer, styles.otherMessage]}
                    onPress={() => navigation.navigate('AllTasks')}
                    activeOpacity={0.8}
                  >
                    <View style={styles.messageContent}>
                      <Text style={styles.otherText}>Your tasks are ready, but some tasks are already existing.</Text>
                      {Array.isArray(item.duplicateTasks) && item.duplicateTasks.length > 0 && (
                        <View style={{ marginTop: 8 }}>
                          {item.duplicateTasks.map((dup, dupIdx) => (
                            <View key={`dup-task-${dupIdx}`} style={{ marginBottom: 6 }}>
                              <Text style={{ color: 'white', fontWeight: 'bold' }}>{dup.title}</Text>
                              <Text style={{ color: 'white' }}>{dup.description}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  )
}

export default ChatSection

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingVertical: 5
  },
  chatContainer: {
    flex: 1,
    padding: 10,
  },
  messageContainer: {
    marginBottom: 10,
    flexDirection: 'column',
    alignItems: 'flex-start',
    backgroundColor: 'transparent',
  },
  userMessage: {
    alignSelf: 'flex-end',
    backgroundColor: '#E5E5EA',
    borderRadius: 10,
    paddingVertical: 5,
    paddingHorizontal: 10,
    maxWidth: '80%',
    marginHorizontal: 0
  },
  otherMessage: {
    alignSelf: 'flex-start',
    backgroundColor: '#007AFF',
    borderRadius: 10,
    paddingVertical: 5,
    paddingHorizontal: 10,
    maxWidth: '80%',
    marginHorizontal: 0
  },
  otherMessageGif: {
    alignSelf: 'flex-start',
    paddingVertical: 5,
    paddingHorizontal: 10,
    maxWidth: '80%',
    marginHorizontal: 0
  },
  messageContent: {
    width: '100%', 
  },
  userText: {
    color: 'black',
    fontSize: 16,
    textAlign: 'left'
  },
  otherText: {
    color: 'white',
    fontSize: 16,
    textAlign: 'left'
  },
  timestamp: {
    color: '#666',
    fontSize: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    marginTop: -3,
  },
  statusText: {
    color: '#666',
    fontSize: 12,
    marginRight: 5,
  },
  otherTimestamp: {
    color: '#666',
    fontSize: 12,
    alignSelf: 'flex-end',
    marginTop: 2,
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 10,
    height: '100%',
  },
  emptyStateText: {
    fontSize: 18,
    color: '#666',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  loadingGif: {
    width: 50,
    height: 15,
    resizeMode: 'contain',

  },
  dateSeparatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 15,
    paddingHorizontal: 10,
  },
  dateSeparatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E5E5EA',
    marginHorizontal: 10,
  },
  dateSeparatorText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '500',
  },
});