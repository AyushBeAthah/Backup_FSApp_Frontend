import React from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useQuery } from '@apollo/client';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { GET_TASK_ACTIVITIES } from '../graphql/queries/tasks';

const TaskActivities = ({ taskId }) => {
  const { loading, error, data, refetch } = useQuery(GET_TASK_ACTIVITIES, {
    variables: { taskId },
    fetchPolicy: 'cache-and-network',
  });

  const getActivityIcon = (activityType) => {
    switch (activityType) {
      case 'TASK_CREATED':
        return 'add-task';
      case 'TITLE_UPDATED':
        return 'edit';
      case 'DESCRIPTION_UPDATED':
        return 'description';
      case 'PRIORITY_CHANGED':
        return 'priority-high';
      case 'STATUS_CHANGED':
        return 'check-circle';
      case 'DUE_DATE_UPDATED':
        return 'event';
      case 'TASK_START_TIME_UPDATED':
      case 'TASK_END_TIME_UPDATED':
        return 'schedule';
      case 'REMARK_ADDED':
      case 'REMARK_UPDATED':
        return 'comment';
      case 'COMMENT_ADDED':
        return 'chat';
      case 'IMAGE_ADDED':
        return 'image';
      case 'AUDIO_ADDED':
        return 'audiotrack';
      case 'DEPARTMENT_CHANGED':
        return 'business';
      case 'CATEGORY_CHANGED':
        return 'category';
      case 'EISENHOWER_QUADRANT_CHANGED':
        return 'grid-4x4';
      case 'ESTIMATED_TIME_UPDATED':
        return 'timer';
      case 'STAKEHOLDER_UPDATED':
        return 'people';
      case 'REASON_UPDATED':
        return 'help';
      case 'REFERENCE_LINK_ADDED':
      case 'REFERENCE_LINK_REMOVED':
        return 'link';
      case 'CONTACT_INFO_UPDATED':
        return 'contact-phone';
      case 'PROJECT_ASSOCIATED':
      case 'PROJECT_DISASSOCIATED':
        return 'folder';
      case 'ATTACHMENT_ADDED':
      case 'ATTACHMENT_REMOVED':
        return 'attach-file';
      case 'TASK_DELETED':
        return 'delete';
      case 'TASK_RESTORED':
        return 'restore';
      default:
        return 'info';
    }
  };

  const getActivityColor = (activityType) => {
    switch (activityType) {
      case 'TASK_CREATED':
        return '#4CAF50';
      case 'TASK_DELETED':
        return '#F44336';
      case 'STATUS_CHANGED':
        return '#2196F3';
      case 'PRIORITY_CHANGED':
        return '#FF9800';
      case 'COMMENT_ADDED':
        return '#9C27B0';
      case 'IMAGE_ADDED':
      case 'AUDIO_ADDED':
      case 'ATTACHMENT_ADDED':
        return '#607D8B';
      default:
        return '#757575';
    }
  };

  const formatActivityTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMinutes = Math.floor((now - date) / (1000 * 60));
    
    if (diffInMinutes < 1) {
      return 'Just now';
    } else if (diffInMinutes < 60) {
      return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
    } else if (diffInMinutes < 1440) {
      const hours = Math.floor(diffInMinutes / 60);
      return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    } else {
      const days = Math.floor(diffInMinutes / 1440);
      return `${days} day${days > 1 ? 's' : ''} ago`;
    }
  };

  const formatActivityDescription = (activity) => {
    if (activity.description) {
      return activity.description;
    }

    // Fallback description based on activity type
    switch (activity.activityType) {
      case 'TASK_CREATED':
        return 'Task created';
      case 'TITLE_UPDATED':
        return `Title updated${activity.oldValue && activity.newValue ? ` from "${activity.oldValue}" to "${activity.newValue}"` : ''}`;
      case 'STATUS_CHANGED':
        return `Status changed${activity.oldValue && activity.newValue ? ` from ${activity.oldValue} to ${activity.newValue}` : ''}`;
      case 'PRIORITY_CHANGED':
        return `Priority changed${activity.oldValue && activity.newValue ? ` from ${activity.oldValue} to ${activity.newValue}` : ''}`;
      case 'DUE_DATE_UPDATED':
        return 'Due date updated';
      case 'COMMENT_ADDED':
        return 'Comment added';
      case 'IMAGE_ADDED':
        return 'Image added';
      case 'AUDIO_ADDED':
        return 'Audio added';
      case 'ATTACHMENT_ADDED':
        return 'Attachment added';
      case 'TASK_DELETED':
        return 'Task deleted';
      default:
        return 'Task updated';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading activities...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <MaterialIcons name="error" size={24} color="#F44336" />
        <Text style={styles.errorText}>Failed to load activities</Text>
        <Text style={styles.errorSubtext}>{error.message}</Text>
      </View>
    );
  }

  const activities = data?.taskActivities || [];

  if (activities.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <MaterialIcons name="history" size={48} color="#BDBDBD" />
        <Text style={styles.emptyText}>No activities yet</Text>
        <Text style={styles.emptySubtext}>Activities will appear here as you make changes to this task</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Activity History</Text>
          <Text style={styles.headerSubtitle}>{activities.length} activity{activities.length !== 1 ? 'ies' : 'y'}</Text>
        </View>
        <TouchableOpacity 
          style={styles.refreshButton}
          onPress={() => refetch()}
        >
          <MaterialIcons name="refresh" size={20} color="#007AFF" />
        </TouchableOpacity>
      </View>
      
      {activities.map((activity, index) => (
        <View key={activity._id} style={styles.activityItem}>
          <View style={styles.activityIconContainer}>
            <View style={[styles.iconBackground, { backgroundColor: getActivityColor(activity.activityType) }]}>
              <MaterialIcons 
                name={getActivityIcon(activity.activityType)} 
                size={16} 
                color="white" 
              />
            </View>
            {index < activities.length - 1 && <View style={styles.timelineLine} />}
          </View>
          
          <View style={styles.activityContent}>
            <Text style={styles.activityDescription}>
              {formatActivityDescription(activity)}
            </Text>
            
            {activity.metadata?.additionalInfo && (
              <Text style={styles.additionalInfo}>
                {activity.metadata.additionalInfo}
              </Text>
            )}
            
            <Text style={styles.activityTime}>
              {formatActivityTime(activity.createdAt)}
            </Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  refreshButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  errorText: {
    marginTop: 12,
    fontSize: 16,
    color: '#F44336',
  },
  errorSubtext: {
    marginTop: 8,
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    textAlign: 'center',
  },
  emptySubtext: {
    marginTop: 8,
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    lineHeight: 20,
  },
  activityItem: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  activityIconContainer: {
    alignItems: 'center',
    marginRight: 16,
    position: 'relative',
  },
  iconBackground: {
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
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  timelineLine: {
    position: 'absolute',
    top: 32,
    width: 2,
    height: 40,
    backgroundColor: '#E0E0E0',
  },
  activityContent: {
    flex: 1,
    paddingBottom: 8,
  },
  activityDescription: {
    fontSize: 15,
    color: '#000',
    lineHeight: 20,
    marginBottom: 4,
  },
  additionalInfo: {
    fontSize: 13,
    color: '#666',
    fontStyle: 'italic',
    marginBottom: 4,
  },
  activityTime: {
    fontSize: 12,
    color: '#999',
  },
});

export default TaskActivities; 