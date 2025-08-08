import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert, TextInput, SafeAreaView } from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useQuery, useMutation, gql } from '@apollo/client';
import { client } from '../config/apollo';
import Modal from 'react-native-modal';
// If you want native checkboxes, also import:
// import CheckBox from '@react-native-community/checkbox';
const GET_INCOMPLETE_TASKS = gql`
  query IncompleteTasks($filter: TaskFilterInput) {
    incompleteTasks(filter: $filter) {
      _id
      title
      description
      reason
      priority
      status
      createdAt
      category
      emailId
      inputType
      department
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
      title
      description
      status
      priority
      reason
      createdAt
      inputType
    }
  }
`;

const UPDATE_TASK = gql`
  mutation UpdateTask($input: UpdateTaskInput!) {
    userUpdateTask(input: $input) {
      _id
      description
      status
    }
  }
`;

const AllIncompleteTasks = () => {
  const navigation = useNavigation();
  const [filter, setFilter] = useState({});
  const { data, loading, error, refetch } = useQuery(GET_INCOMPLETE_TASKS, {
    variables: { filter }
  });
  const [deleteTask] = useMutation(DELETE_TASK);
  const [toggleTaskStatus] = useMutation(TOGGLE_TASK_STATUS);
  const [updateTask] = useMutation(UPDATE_TASK);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [editField, setEditField] = useState('title');

const [isFilterModalVisible, setFilterModalVisible] = useState(false);
const [inputTypeFilters, setInputTypeFilters] = useState([]);
const [departmentFilters, setDepartmentFilters] = useState([]);
const [appliedInputTypeFilters, setAppliedInputTypeFilters] = useState([]);
const [appliedDepartmentFilters, setAppliedDepartmentFilters] = useState([]);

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

  // Helper to get tasks array
  const incompleteTasks = data?.incompleteTasks || [];

  // Helper to get the IDs of the latest 3 tasks (by createdAt)
  const latestTaskIds = React.useMemo(() => {
    if (!incompleteTasks.length) return [];
    return [...incompleteTasks]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5)
      .map(task => task._id);
  }, [incompleteTasks]);

  // Helper to determine if a task is among the latest 3
  const isLatestTask = (task) => {
    return latestTaskIds.includes(task._id);
  };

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

  const handleEditButton = (task) => {
    setEditingTaskId(task._id);
    if (task.title) {
      setEditValue(task.title);
      setEditField('title');
    } else {
      setEditValue(task.description);
      setEditField('description');
    }
  };

  const handleEditSave = async (taskId) => {
    try {
      const input = { taskId };
      input[editField] = editValue;
      await updateTask({ variables: { input } });
      Alert.alert('Success', `Task ${editField} updated successfully`);
      setEditingTaskId(null);
      setEditValue('');
      setEditField('title');
      refetch();
    } catch (err) {
      Alert.alert('Error', err.message || `Failed to update task ${editField}`);
    }
  };

  // Complete = toggle status
  const handleCompleteTask = async (taskId) => {
    try {
      const response = await toggleTaskStatus({ 
        variables: { taskId },
        refetchQueries: ['GetIncompleteTasks'] // Force refetch of the tasks list
      });
      
      const updatedTask = response.data?.userToggleTaskStatus;
      if (!updatedTask) {
        throw new Error('No response from toggle status mutation');
      }
      
      console.log('Task status updated:', updatedTask);
      if (updatedTask.status === 'Complete') {
        Alert.alert('Success', 'Task marked as complete');
      } else {
        Alert.alert('Note', 'Task status could not be updated');
      }
      
      await refetch(); // Refetch the tasks list
    } catch (err) {
      console.error('Error completing task:', err);
      Alert.alert('Error', err.message || 'Failed to complete task');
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

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const selectedFilterCount = (appliedInputTypeFilters?.length || 0) + (appliedDepartmentFilters?.length || 0);

  const isAnyFilterSelected = inputTypeFilters.length > 0 || departmentFilters.length > 0;
  const isAnyAppliedFilter = appliedInputTypeFilters.length > 0 || appliedDepartmentFilters.length > 0;
  const isApplyDisabled =
    inputTypeFilters.length === appliedInputTypeFilters.length &&
    departmentFilters.length === appliedDepartmentFilters.length &&
    inputTypeFilters.every(f => appliedInputTypeFilters.includes(f)) &&
    departmentFilters.every(f => appliedDepartmentFilters.includes(f));
  const isClearDisabled = !isAnyFilterSelected && !isAnyAppliedFilter;

  return (
    <View style={styles.container}>
<View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
  <Text style={styles.header}>All Incomplete Tasks</Text>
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
</View>      {loading ? (
        <ActivityIndicator size="large" color="#007AFF" style={styles.loader} />
      ) : error ? (
        <Text style={styles.errorText}>{error.message}</Text>
      ) : incompleteTasks.length === 0 ? (
        <Text style={styles.emptyText}>No incomplete tasks</Text>
      ) : (
        <ScrollView style={styles.scrollView}>
          {incompleteTasks.map((task, index) => (
            <TouchableOpacity
              key={`incomplete-${task._id || index}`}
              style={styles.taskCard}
              onPress={() => navigation.navigate('SubtaskDetails', { taskId: task._id })}
            >
              {isLatestTask(task) && (
                <View style={styles.latestTag}>
                  <Text style={styles.latestTagText}>Latest</Text>
                </View>
              )}
              <View style={styles.taskContent}>
                <View style={styles.taskHeader}>
                  <Text style={styles.taskTitle}>Task ID: {task._id}</Text>
                  <View style={styles.actionButtons}>
                    {editingTaskId === task._id ? (
                      <TouchableOpacity
                        style={styles.doneButton}
                        onPress={() => handleEditSave(task._id)}
                      >
                        <Text style={styles.doneButtonText}>Done</Text>
                      </TouchableOpacity>
                    ) : (
                      <>
                        <TouchableOpacity
                          style={styles.editButton}
                          onPress={() => handleEditButton(task)}
                        >
                          <MaterialIcons name="edit" size={18} color="#fff" />
                        </TouchableOpacity>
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
                      </>
                    )}
                  </View>
                </View>
                {editingTaskId === task._id ? (
                  <TextInput
                    style={styles.descriptionInput}
                    value={editValue}
                    onChangeText={setEditValue}
                    multiline
                    autoFocus
                    placeholder={editField === 'title' ? 'Edit title' : 'Edit description'}
                  />
                ) : (
                  <Text style={[styles.taskTitle, { fontSize: 17 }]}>
                    {task.title ? task.title.replace(/^Title:\s*/i, '') : task.description}
                  </Text>
                )}
                {task.inputType && (
                  <Text style={styles.taskReason}>Input type: {task.inputType}</Text>
                )}
              

                <Text style={styles.taskReason}>
                  Created At: {task.createdAt ? new Date(task.createdAt).toLocaleString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true
                  }) : 'Not available'}
                </Text>
                <View style={styles.taskFooter}>
                  <Text style={[styles.priority, { color: getPriorityColor(task.priority) }]}> 
                    {task.priority}
                  </Text>
                  <TouchableOpacity
                    style={styles.completeButton}
                    onPress={() => handleCompleteTask(task._id)}
                  >
                    <MaterialIcons name="task-alt" size={30} color="#007AFF" />
                  </TouchableOpacity>
                </View>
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
    paddingVertical: 16,
    paddingHorizontal: 30,
    borderRadius: 10,
    marginBottom: 16,
    flexDirection: 'row',
    position: 'relative',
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
    color: '#000000',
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
  incompleteText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  editButton: {
    padding: 2,
    backgroundColor: '#007AFF',
    borderRadius: 5,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  doneButton: {
    padding: 8,
    backgroundColor: '#00C851',
    borderRadius: 5,
  },
  doneButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  editContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  editInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 5,
    padding: 8,
    marginBottom: 8,
    color: '#000000',
    fontSize: 16,
  },
  saveButton: {
    padding: 8,
    backgroundColor: '#007AFF',
    borderRadius: 5,
  },
  saveButtonText: {
    color: '#fff',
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
  undoButton: {
    padding: 2,
    backgroundColor: 'orange',
    borderRadius: 5,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  latestTag: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    backgroundColor: '#007AFF',
    paddingVertical: 4,
    paddingHorizontal: 16,
    borderBottomRightRadius: 4,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 20,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
    transform: [{ rotate: '-90deg' }],
    transformOrigin: 'left top',
  },
  latestTagText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  taskContent: {
    flex: 1,
  },
  descriptionInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 5,
    padding: 8,
    marginBottom: 8,
    color: '#000000',
    fontSize: 16,
    backgroundColor: '#fff',
    minHeight: 40,
  },
  completeButton: {
    marginLeft: 10,
    backgroundColor: '#e6f0ff',
    borderRadius: 5,
    padding: 2,
    justifyContent: 'center',
    alignItems: 'center',
  }
});

export default AllIncompleteTasks; 