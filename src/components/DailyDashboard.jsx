import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
} from 'react-native';
import { useQuery, useMutation } from '@apollo/client';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { GET_DAILY_DASHBOARD } from '../graphql/queries/tasks';
import { MARK_TASK_COMPLETE, MARK_TASK_FAILED } from '../graphql/mutations/tasks';

const { width: screenWidth } = Dimensions.get('window');

const DailyDashboard = ({ selectedDate = new Date() }) => {
  const [refreshing, setRefreshing] = useState(false);

  // Query for daily dashboard data
  const { data, loading, error, refetch } = useQuery(GET_DAILY_DASHBOARD, {
    fetchPolicy: 'cache-and-network',
  });

  console.log('Daily Dashboard Data:', data);
  console.log('Data structure:', JSON.stringify(data, null, 2));

  // Mutations for task actions
  const [markTaskComplete] = useMutation(MARK_TASK_COMPLETE);
  const [markTaskFailed] = useMutation(MARK_TASK_FAILED);

  // Get the dashboard data from the correct path
  const dashboard = data?.getTodayTaskSchemDailyDashbOArd;

  console.log('Dashboard Data:', dashboard);
  console.log('getTodayTaskSchemDailyDashbOArd:', data?.getTodayTaskSchemDailyDashbOArd);

  // Handle task completion
  const handleTaskComplete = async (taskId) => {
    try {
      await markTaskComplete({
        variables: { taskId },
        refetchQueries: [
          {
            query: GET_DAILY_DASHBOARD
          }
        ]
      });
    } catch (error) {
      console.error('Error completing task:', error);
      Alert.alert('Error', 'Failed to complete task. Please try again.');
    }
  };

  // Handle task failure
  const handleTaskFailed = async (taskId) => {
    try {
      await markTaskFailed({
        variables: { taskId },
        refetchQueries: [
          {
            query: GET_DAILY_DASHBOARD
          }
        ]
      });
    } catch (error) {
      console.error('Error marking task as failed:', error);
      Alert.alert('Error', 'Failed to mark task as failed. Please try again.');
    }
  };

  // Handle task action
  const handleTaskAction = (action, taskId) => {
    Alert.alert(
      'Task Action',
      `Are you sure you want to mark this task as ${action}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action === 'complete' ? 'Complete' : 'Failed',
          style: action === 'complete' ? 'default' : 'destructive',
          onPress: () => {
            if (action === 'complete') {
              handleTaskComplete(taskId);
            } else {
              handleTaskFailed(taskId);
            }
          }
        }
      ]
    );
  };

  // Format time for display
  const formatTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  // Format duration
  const formatDuration = (minutes) => {
    if (minutes < 60) {
      return `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  // Get priority color
  const getPriorityColor = (priority) => {
    switch (priority?.toLowerCase()) {
      case 'high':
        return '#f44336';
      case 'medium':
        return '#ff9800';
      case 'low':
        return '#4caf50';
      default:
        return '#9e9e9e';
    }
  };



  if (loading && !data) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading your daily schedule...</Text>
      </View>
    );
  }

  if (error) {
    console.error('GraphQL Error:', error);
    console.error('Error details:', error.graphQLErrors);
    console.error('Network error:', error.networkError);
    
    return (
      <View style={styles.errorContainer}>
        <Icon name="error" size={48} color="#f44336" />
        <Text style={styles.errorText}>Failed to load daily dashboard</Text>
        <Text style={styles.errorDetails}>{error.message}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => refetch()}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!dashboard) {
    return (
      <View style={styles.emptyContainer}>
        <Icon name="schedule" size={48} color="#9e9e9e" />
        <Text style={styles.emptyText}>No daily schedule available</Text>
        <Text style={styles.emptySubText}>
          Your daily schedule will be generated automatically at 6 AM or you can trigger it manually.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header Summary */}
      <View style={styles.headerContainer}>
        <Text style={styles.dateText}>
          {selectedDate.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}
        </Text>
        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Work Day</Text>
            <Text style={styles.summaryValue}>
              {dashboard.workDayStart}:00 - {dashboard.workDayEnd}:00
            </Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Scheduled</Text>
            <Text style={styles.summaryValue}>
              {dashboard.scheduledCount} tasks ({formatDuration(dashboard.totalScheduledMinutes)})
            </Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Remaining</Text>
            <Text style={styles.summaryValue}>
              {formatDuration(dashboard.remainingMinutes)}
            </Text>
          </View>
        </View>
      </View>

      {/* Overwork Warning */}
      {dashboard.hasOverwork && (
        <View style={styles.overworkWarning}>
          <Icon name="warning" size={20} color="#ff9800" />
          <Text style={styles.overworkText}>
            {dashboard.overworkMessage || `You have ${dashboard.overworkCount} additional tasks (${formatDuration(dashboard.totalOverworkMinutes)}) that exceed your work day.`}
          </Text>
        </View>
      )}

      {/* Timeline Section */}
      <View style={styles.timelineContainer}>
        <Text style={styles.sectionTitle}>Today's Schedule</Text>
        
        {/* Time slots from 10 AM to 6 PM */}
        {Array.from({ length: 8 }, (_, i) => {
          const hour = 10 + i; // 10 AM to 6 PM
          const timeSlot = `${hour}:00`;
          const tasksInSlot = dashboard.scheduledTasks.filter(task => {
            const startHour = new Date(task.scheduledStartTime).getHours();
            return startHour === hour;
          });

          return (
            <View key={hour} style={styles.timeSlot}>
              <View style={styles.timeLabel}>
                <Text style={styles.timeText}>{timeSlot}</Text>
              </View>
              <View style={styles.tasksInSlot}>
                {tasksInSlot.map((scheduledTask, index) => (
                  <View key={index} style={styles.taskCard}>
                    <View style={styles.taskHeader}>
                      <Text style={styles.taskTitle} numberOfLines={2}>
                        {scheduledTask.task.title}
                      </Text>
                      <View style={styles.taskActions}>
                        <TouchableOpacity
                          style={[styles.actionButton, styles.completeButton]}
                          onPress={() => handleTaskAction('complete', scheduledTask.task._id)}
                        >
                          <Icon name="check" size={16} color="#fff" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionButton, styles.failButton]}
                          onPress={() => handleTaskAction('failed', scheduledTask.task._id)}
                        >
                          <Icon name="close" size={16} color="#fff" />
                        </TouchableOpacity>
                      </View>
                    </View>
                    
                    <View style={styles.taskDetails}>
                      <View style={styles.taskMeta}>
                        <View style={[styles.priorityBadge, { backgroundColor: getPriorityColor(scheduledTask.task.priority) }]}>
                          <Text style={styles.priorityText}>{scheduledTask.task.priority}</Text>
                        </View>
                        <Text style={styles.durationText}>{formatDuration(scheduledTask.duration)}</Text>
                        {scheduledTask.isFixedTime && (
                          <View style={styles.fixedTimeBadge}>
                            <Icon name="schedule" size={12} color="#fff" />
                            <Text style={styles.fixedTimeText}>Fixed</Text>
                          </View>
                        )}
                      </View>
                      
                      <Text style={styles.timeRange}>
                        {formatTime(scheduledTask.scheduledStartTime)} - {formatTime(scheduledTask.scheduledEndTime)}
                      </Text>
                      
                      {scheduledTask.task.description && (
                        <Text style={styles.taskDescription} numberOfLines={2}>
                          {scheduledTask.task.description}
                        </Text>
                      )}
                      
                    </View>
                  </View>
                ))}
                
                {tasksInSlot.length === 0 && (
                  <View style={styles.emptySlot}>
                    <Text style={styles.emptySlotText}>No tasks scheduled</Text>
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </View>

      {/* Overwork Tasks Section */}
      {dashboard.overworkTasks && dashboard.overworkTasks.length > 0 && (
        <View style={styles.overworkSection}>
          <Text style={styles.sectionTitle}>Overwork Tasks</Text>
          {dashboard.overworkTasks.map((overworkTask, index) => (
            <View key={index} style={styles.overworkTaskCard}>
                             <View style={styles.taskHeader}>
                 <Text style={styles.taskTitle} numberOfLines={2}>
                   {overworkTask.task.title}
                 </Text>
                 <View style={styles.taskActions}>
                   <TouchableOpacity
                     style={[styles.actionButton, styles.completeButton]}
                     onPress={() => handleTaskAction('complete', overworkTask.task._id)}
                   >
                     <Icon name="check" size={16} color="#fff" />
                   </TouchableOpacity>
                   <TouchableOpacity
                     style={[styles.actionButton, styles.failButton]}
                     onPress={() => handleTaskAction('failed', overworkTask.task._id)}
                   >
                     <Icon name="close" size={16} color="#fff" />
                   </TouchableOpacity>
                 </View>
               </View>
              
                             <View style={styles.taskDetails}>
                 <View style={styles.taskMeta}>
                   <View style={[styles.priorityBadge, { backgroundColor: getPriorityColor(overworkTask.task.priority) }]}>
                     <Text style={styles.priorityText}>{overworkTask.task.priority}</Text>
                   </View>
                   <Text style={styles.durationText}>{formatDuration(overworkTask.estimatedDuration)}</Text>
                 </View>
                 
                 {overworkTask.task.description && (
                   <Text style={styles.taskDescription} numberOfLines={2}>
                     {overworkTask.task.description}
                   </Text>
                 )}
                
                {/* Project association removed as it's not in the new structure */}
              </View>
            </View>
          ))}
        </View>
      )}

    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  errorText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: '#4CAF50',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
  },
  headerContainer: {
    backgroundColor: '#fff',
    padding: 20,
    marginBottom: 8,
  },
  dateText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  overworkWarning: {
    backgroundColor: '#fff3cd',
    borderColor: '#ffeaa7',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  overworkText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#856404',
    flex: 1,
  },
  timelineContainer: {
    backgroundColor: '#fff',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    padding: 16,
    paddingBottom: 8,
  },
  timeSlot: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  timeLabel: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  tasksInSlot: {
    flex: 1,
    marginLeft: 16,
  },
  taskCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  taskTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    flex: 1,
    marginRight: 8,
  },
  taskActions: {
    flexDirection: 'row',
    gap: 4,
  },
  actionButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  completeButton: {
    backgroundColor: '#4CAF50',
  },
  failButton: {
    backgroundColor: '#f44336',
  },
  taskDetails: {
    gap: 8,
  },
  taskMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  priorityText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  durationText: {
    fontSize: 12,
    color: '#666',
  },
  fixedTimeBadge: {
    backgroundColor: '#2196F3',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 2,
  },
  fixedTimeText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
  timeRange: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  taskDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  projectBadge: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  projectText: {
    fontSize: 12,
    color: '#1976d2',
    fontWeight: '500',
  },
  emptySlot: {
    padding: 12,
    alignItems: 'center',
  },
  emptySlotText: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
  },
  overworkSection: {
    backgroundColor: '#fff',
    marginBottom: 8,
  },
  overworkTaskCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#ff9800',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  errorDetails: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 8,
  },
  emptySubText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 8,
  },

});

export default DailyDashboard; 