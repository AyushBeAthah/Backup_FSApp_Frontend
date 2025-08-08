import React, { useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert, SafeAreaView } from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useQuery, useMutation, gql } from '@apollo/client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { client } from '../config/apollo';
import Modal from 'react-native-modal';

const GET_COMPLETED_TASKS = gql`
  query UserCompletedTasks($filter: TaskFilterInput) {
    userCompletedTasks(filter: $filter) {
      _id
      title
      inputType
      description
      reason
      priority
      status
    }
  }
`;

const DELETE_TASK = gql`
  mutation DeleteTask($taskId: String!) {
    userDeleteTask(taskId: $taskId)
  }
`;

const TOGGLE_TASK_STATUS = gql`
  mutation ToggleTaskStatus($taskId: String!) {
    userToggleTaskStatus(taskId: $taskId) {
      _id
      status
    }
  }
`;

const CompletedTasks = () => {
  const navigation = useNavigation();
  const [inputTypeFilters, setInputTypeFilters] = React.useState([]);
  const [departmentFilters, setDepartmentFilters] = React.useState([]);
  const [appliedInputTypeFilters, setAppliedInputTypeFilters] = React.useState([]);
  const [appliedDepartmentFilters, setAppliedDepartmentFilters] = React.useState([]);
  const [isFilterModalVisible, setFilterModalVisible] = React.useState(false);
  const [filter, setFilter] = React.useState({});
  const inputTypes = ['Text', 'Image', 'Audio', 'Email'];
  const departments = [
    'Product & R&D',
    'Manufacturing',
    'Operations',
    'Regulatory',
    'QA & QC',
    'Sales & Business Development',
    'Marketing',
    'Customers Success',
    'Finance & Investor Relations',
    'People & Culture',
    'Technical',
    'ESG & Sustainibility',
    'Founders office'
  ];
  const selectedFilterCount = (appliedInputTypeFilters?.length || 0) + (appliedDepartmentFilters?.length || 0);
  const isAnyFilterSelected = inputTypeFilters.length > 0 || departmentFilters.length > 0;
  const isAnyAppliedFilter = appliedInputTypeFilters.length > 0 || appliedDepartmentFilters.length > 0;
  const isApplyDisabled =
    inputTypeFilters.length === appliedInputTypeFilters.length &&
    departmentFilters.length === appliedDepartmentFilters.length &&
    inputTypeFilters.every(f => appliedInputTypeFilters.includes(f)) &&
    departmentFilters.every(f => appliedDepartmentFilters.includes(f));
  const isClearDisabled = !isAnyFilterSelected && !isAnyAppliedFilter;

  const { data, loading, error, refetch } = useQuery(GET_COMPLETED_TASKS, {
    variables: { filter }
  });
  const [deleteTask] = useMutation(DELETE_TASK);
  const [toggleTaskStatus] = useMutation(TOGGLE_TASK_STATUS);

  useFocusEffect(
    React.useCallback(() => {
      refetch();
    }, [refetch])
  );

  const handleDeleteTask = async (taskId) => {
    try {
      await deleteTask({ variables: { taskId } });
      refetch();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to delete task');
    }
  };

  const handleUndoTask = async (taskId) => {
    try {
      await toggleTaskStatus({ variables: { taskId } });
      Alert.alert('Success', 'Task status updated');
      refetch();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to update task status');
    }
  };

  const getPriorityColor = (priority) => {
    switch ((priority || '').toLowerCase()) {
      case 'high':
        return '#ff4444';
      case 'medium':
        return '#ffbb33';
      case 'low':
        return '#00C851';
      default:
        return '#666';
    }
  };

  return (
    <View style={styles.container}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Text style={styles.header}>Completed Tasks</Text>
        <View>
          <TouchableOpacity onPress={() => setFilterModalVisible(true)}>
            <MaterialIcons name="filter-list" size={28} color="#007AFF" />
            {selectedFilterCount > 0 && (
              <View style={{
                position: 'absolute',
                top: -6,
                right: -6,
                backgroundColor: '#ff4444',
                borderRadius: 10,
                width: 20,
                height: 20,
                justifyContent: 'center',
                alignItems: 'center',
              }}>
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>
                  {selectedFilterCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>
      {loading ? (
        <ActivityIndicator size="large" color="#007AFF" style={styles.loader} />
      ) : error ? (
        <Text style={styles.errorText}>{error.message}</Text>
      ) : !data || data.userCompletedTasks.length === 0 ? (
        <Text style={styles.emptyText}>No completed tasks</Text>
      ) : (
        <ScrollView style={styles.scrollView}>
          {data.userCompletedTasks.map((task, index) => (
            <TouchableOpacity 
              key={`completed-${task._id || index}`} 
              style={styles.taskCard}
              onPress={() => navigation.navigate('SubtaskDetails', { taskId: task._id })}
            >
              <View style={styles.taskHeader}>
                <Text style={styles.taskTitle}>Task ID: {task._id}</Text>
                <View style={styles.actionButtons}>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => {
                      Alert.alert(
                        'Delete Task',
                        'Are you sure you want to delete this task?',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Delete', onPress: () => handleDeleteTask(task._id), style: 'destructive' }
                        ]
                      );
                    }}
                  >
                    <MaterialIcons name="delete" size={18} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.undoButton}
                    onPress={() => {
                      Alert.alert(
                        'Undo Task',
                        'Are you sure you want to undo this task?',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Undo', onPress: () => handleUndoTask(task._id), style: 'destructive' }
                        ]
                      );
                    }}
                  >
                    <MaterialIcons name="undo" size={18} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>
              <Text style={[styles.taskTitle, { fontSize: 17 }]}>
                {task.title ? task.title.replace(/^Title:\s*/i, '') : task.description}
              </Text>
              {task.inputType && (
                <Text style={styles.taskReason}>Input type: {task.inputType}</Text>
              )}
              <Text style={styles.taskReason}>{task.reason}</Text>
              <View style={styles.taskFooter}>
                <Text style={[styles.priority, { color: getPriorityColor(task.priority) }]}>
                  {task.priority}
                </Text>
                <Text style={styles.completedText}>Completed</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
      <Modal
        isVisible={isFilterModalVisible}
        onBackdropPress={() => setFilterModalVisible(false)}
        style={{ justifyContent: 'flex-end', margin: 0 }}
      >
        <SafeAreaView style={{
          backgroundColor: '#fff',
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          padding: 20,
          paddingBottom: 40,
          maxHeight: '80%',
        }}>
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between' }}
            showsVerticalScrollIndicator={false}
          >
            <View>
              <Text style={{ fontSize: 22, fontWeight: 'bold', marginBottom: 16 }}>Filters</Text>
              {/* Input Type */}
              <Text style={{ fontWeight: 'bold', marginBottom: 8 }}>Input Type</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16 }}>
                {inputTypes.map(type => (
                  <TouchableOpacity
                    key={type}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      marginRight: 20,
                      marginBottom: 10
                    }}
                    onPress={() => {
                      setInputTypeFilters(prev =>
                        prev.includes(type)
                          ? prev.filter(t => t !== type)
                          : [...prev, type]
                      );
                    }}
                  >
                    <View style={{
                      width: 22, height: 22, borderRadius: 5, borderWidth: 2,
                      borderColor: '#007AFF', marginRight: 8, justifyContent: 'center', alignItems: 'center',
                      backgroundColor: inputTypeFilters.includes(type) ? '#007AFF' : '#fff'
                    }}>
                      {inputTypeFilters.includes(type) && (
                        <MaterialIcons name="check" size={16} color="#fff" />
                      )}
                    </View>
                    <Text>{type}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {/* Department Wise */}
           
            </View>
            {/* Action Buttons */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  borderWidth: 1,
                  borderColor: '#ccc',
                  borderRadius: 8,
                  padding: 14,
                  marginRight: 10,
                  alignItems: 'center',
                  opacity: isClearDisabled ? 0.5 : 1
                }}
                disabled={isClearDisabled}
                onPress={() => {
                  setInputTypeFilters([]);
                  setDepartmentFilters([]);
                  setAppliedInputTypeFilters([]);
                  setAppliedDepartmentFilters([]);
                  setFilter({});
                  setFilterModalVisible(false);
                }}
              >
                <Text style={{ color: '#888', fontWeight: 'bold' }}>Clear Filter</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  flex: 1,
                  backgroundColor: '#007AFF',
                  borderRadius: 8,
                  padding: 14,
                  alignItems: 'center',
                  opacity: isApplyDisabled ? 0.5 : 1
                }}
                disabled={isApplyDisabled}
                onPress={() => {
                  setFilter({
                    inputTypes: inputTypeFilters.length > 0
                      ? inputTypeFilters.map(type => type === 'Voice' ? 'audio' : type)
                      : undefined,
                    departments: departmentFilters.length > 0 ? departmentFilters : undefined
                  });
                  setAppliedInputTypeFilters(inputTypeFilters);
                  setAppliedDepartmentFilters(departmentFilters);
                  setFilterModalVisible(false);
                }}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Apply Filter</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 16,
  },
  header: {
    fontSize: 24,
    color: '#000000',
    fontWeight: 'bold',
    marginBottom: 20,
  },
  scrollView: {
    flex: 1,
  },
  loader: {
    marginTop: 20,
  },
  errorText: {
    color: 'red',
    textAlign: 'center',
    marginTop: 20,
  },
  emptyText: {
    color: '#666',
    textAlign: 'center',
    marginTop: 20,
  },
  taskCard: {
    backgroundColor: '#f5f5f5',
    padding: 16,
    borderRadius: 10,
    marginBottom: 16,
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  taskTitle: {
    color: '#000000',
    fontSize: 14,
    marginBottom: 8,
    flex: 1,
  },
  taskDescription: {
    color: '#000000',
    fontSize: 16,
    marginBottom: 8,
  },
  taskReason: {
    color: '#666',
    fontSize: 14,
    marginBottom: 8,
  },
  taskFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priority: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  completedText: {
    color: '#00C851',
    fontWeight: 'bold',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
    marginLeft: 'auto',
  },
  deleteButton: {
    padding: 2,
    backgroundColor: '#ff4444',
    borderRadius: 5,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  undoButton:{
    padding: 2,
    backgroundColor: 'orange',
    borderRadius: 5,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  }
});

export default CompletedTasks; 