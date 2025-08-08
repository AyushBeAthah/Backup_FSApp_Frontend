import React, { useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert, TextInput, SafeAreaView, Pressable, Dimensions, Animated } from 'react-native';
// import { PanGestureHandler, State, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import Modal from 'react-native-modal';

// This component integrates with the real API to display all tasks (incomplete, completed, failed, deleted)
// The API provides tasks with fields like: title, description, priority, status, 
// createdAt, category, inputType, department, eisenhowerQuadrant, estimatedTime, etc.
//
// FILTERING APPROACH:
// Frontend Filtering Only:
// - All data is fetched and filtered client-side
// - Better for real-time filtering
// - Works offline with cached data
// - More responsive UI updates
//
// Eisenhower Matrix Filtering:
// - When a quadrant is selected, other quadrants become disabled
// - All filtering happens on the frontend
// - Visual indicators show active filtering state

// GraphQL queries for real API integration
import { useQuery, useMutation, gql } from '@apollo/client';
import { client } from '../config/apollo';
import { 
  GET_INCOMPLETE_TASKS, 
  GET_COMPLETED_TASKS, 
  GET_FAILED_TASKS, 
  GET_DELETED_TASKS,
  GET_NO_DUE_DATE_TASKS
} from '../graphql/queries/tasks';


const AllTasks = () => {
  // Helper function to truncate text based on display view
  const truncateTaskTitle = (title, displayView) => {
    if (!title) return 'Task Title';
    const cleanTitle = title.replace(/^Title:\s*/i, '');
    const maxLength = displayView === 'calendar' ? 35 : displayView === 'list' ? 200 : 130;
    return cleanTitle.length > maxLength ? cleanTitle.substring(0, maxLength) + '...' : cleanTitle;
  };

  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState('incomplete');
  const [filter, setFilter] = useState({});
  const [isFilterModalVisible, setFilterModalVisible] = useState(false);
  const [inputTypeFilters, setInputTypeFilters] = useState([]);
  const [departmentFilters, setDepartmentFilters] = useState([]);
  const [appliedInputTypeFilters, setAppliedInputTypeFilters] = useState([]);
  const [appliedDepartmentFilters, setAppliedDepartmentFilters] = useState([]);



  // New state for filter type and eisenhower quadrant filters
  const [filterType, setFilterType] = useState('inputType'); // 'inputType' or 'eisenhower'
  const [eisenhowerFilters, setEisenhowerFilters] = useState([]);
  const [appliedEisenhowerFilters, setAppliedEisenhowerFilters] = useState([]);

  // New state for input type filtering
  const [selectedInputType, setSelectedInputType] = useState(null);

  // New state for priority filtering
  const [selectedPriority, setSelectedPriority] = useState(null);

  // New state for display view toggle
  const [displayView, setDisplayView] = useState('eisenhower'); // 'eisenhower', 'inputType', 'priority', or 'calendar'
  
  // New state for accordion/collapse functionality
  const [isDisplayCardsCollapsed, setIsDisplayCardsCollapsed] = useState(false);
  
  // New state for display menu
  const [showDisplayMenu, setShowDisplayMenu] = useState(false);
  
  // New state for dropdown menu
  const [showDropdownMenu, setShowDropdownMenu] = useState(false);

  // Eisenhower matrix filtering state
  const [selectedEisenhowerQuadrant, setSelectedEisenhowerQuadrant] = useState(null);



  // Calendar specific state
  const [selectedDate, setSelectedDate] = useState(new Date());
  
  // Initialize selectedDate with current date when component mounts
  React.useEffect(() => {
    setSelectedDate(new Date());
  }, []);
  
  // Drag and drop state for calendar view - DISABLED
  // const [draggedTask, setDraggedTask] = useState(null);
  // const [dragPosition, setDragPosition] = useState({ x: 0, y: 0 });
  // const [isDragging, setIsDragging] = useState(false);
  // const [dropZones, setDropZones] = useState([]);
  // const initialDragOffsetRef = useRef({ x: 0, y: 0 });
  


  // Helper functions to filter tasks based on view type
  const getTasksForEisenhowerQuadrant = (quadrantId) => {
    const tasks = getTasks();
    if (selectedEisenhowerQuadrant) {
      // If a quadrant is selected, only show tasks from that quadrant
      return tasks.filter(task => task.eisenhowerQuadrant === selectedEisenhowerQuadrant);
    }
    return tasks.filter(task => task.eisenhowerQuadrant === quadrantId);
  };

  const getTasksForInputType = (inputType) => {
    const tasks = getTasks();
    if (selectedInputType) {
      // If an input type is selected, only show tasks from that input type
      return tasks.filter(task => task.inputType === selectedInputType);
    }
    return tasks.filter(task => task.inputType === inputType);
  };

  const getTasksForPriority = (priority) => {
    const tasks = getTasks();
    const currentDate = new Date();
    const indianTimeZone = 'Asia/Kolkata';
    
    // Convert current date to Indian Standard Time
    const indianCurrentDate = new Date(currentDate.toLocaleString('en-US', { timeZone: indianTimeZone }));
    
    switch (priority) {
      case 'urgent':
        // Urgent: High priority tasks
        return tasks.filter(task => task.priority === 'High');
      case 'next-up':
        // Next Up: Medium and Low priority tasks
        return tasks.filter(task => task.priority === 'Medium' || task.priority === 'Low');
      case 'backlog':
        // Backlog: Tasks with due dates that have passed (missed tasks)
        return tasks.filter(task => {
          if (!task.dueDate) return false;
          
          const taskDueDate = new Date(task.dueDate);
          const indianTaskDueDate = new Date(taskDueDate.toLocaleString('en-US', { timeZone: indianTimeZone }));
          
          // Check if due date has passed (task is overdue)
          return indianTaskDueDate < indianCurrentDate;
        });
      default:
        return tasks.filter(task => task.priority === priority);
    }
  };

  // Helper function to get task count for priority
  const getPriorityTaskCount = (priorityId) => {
    return getTasksForPriority(priorityId).length;
  };

  // Helper function to get tasks filtered by selected date
  const getTasksForSelectedDate = () => {
    const tasks = getTasks();
    if (!selectedDate) return tasks;
    
    return tasks.filter(task => {
      if (!task.dueDate) return false;
      
      const taskDueDate = new Date(task.dueDate);
      const selectedDateOnly = new Date(selectedDate);
      
      // Compare only date part (ignore time)
      return taskDueDate.toDateString() === selectedDateOnly.toDateString();
    });
  };

  // Helper function to get tasks for a specific time slot based on selected date
  const getTasksForTimeSlot = (timeSlot) => {
    const tasksForDate = getTasksForSelectedDate();
    const tasksWithTime = [];
    const tasksWithoutTime = [];
    
    // Separate tasks with and without startTime/endTime
    tasksForDate.forEach(task => {
      if (task.startTime && task.endTime) {
        // Task has specific time - check if it matches the time slot
        const taskStartHour = parseInt(task.startTime.split(':')[0]);
        const slotHour = timeSlot.includes('AM') 
          ? parseInt(timeSlot.split(' ')[0]) 
          : parseInt(timeSlot.split(' ')[0]) + 12;
        
        if (taskStartHour === slotHour) {
          tasksWithTime.push(task);
        }
      } else {
        // Task without specific time - will be distributed randomly
        tasksWithoutTime.push(task);
      }
    });
    
    // Return tasks with specific time for this slot
    return tasksWithTime;
  };

  // Helper function to distribute tasks without time across available slots
  const distributeTasksWithoutTime = () => {
    const tasksForDate = getTasksForSelectedDate();
    const tasksWithoutTime = tasksForDate.filter(task => !task.startTime || !task.endTime);
    const timeSlots = getTimeSlots();
    const distributedTasks = [];
    
    // Create a copy of tasks without time to avoid modifying the original
    const remainingTasks = [...tasksWithoutTime];
    
    timeSlots.forEach((timeSlot, slotIndex) => {
      const tasksWithTime = getTasksForTimeSlot(timeSlot);
      
      // If this slot is available (no tasks with specific time)
      if (tasksWithTime.length === 0 && remainingTasks.length > 0) {
        // Take one task from remaining tasks and assign it to this slot
        const taskToAssign = remainingTasks.shift();
        if (taskToAssign) {
          // Calculate time for this task based on slot
          const slotHour = timeSlot.includes('AM') 
            ? parseInt(timeSlot.split(' ')[0]) 
            : parseInt(timeSlot.split(' ')[0]) + 12;
          
          const startHour = slotHour;
          const endHour = startHour + 1;
          const startTime = `${startHour.toString().padStart(2, '0')}:00`;
          const endTime = `${endHour.toString().padStart(2, '0')}:00`;
          
          const distributedTask = {
            ...taskToAssign,
            startTime,
            endTime,
            time: startHour <= 12 
              ? `${startHour} AM - ${endHour} AM`
              : `${startHour - 12} PM - ${endHour - 12} PM`,
            column: 0, // Default column position
            isDistributed: true // Mark as distributed task
          };
          
          distributedTasks.push(distributedTask);
        }
      }
    });
    
    return distributedTasks;
  };

  // Helper function to get all tasks for a time slot (both with specific time and distributed)
  const getAllTasksForTimeSlot = (timeSlot) => {
    const tasksWithTime = getTasksForTimeSlot(timeSlot);
    const distributedTasks = distributeTasksWithoutTime();
    
    // Filter distributed tasks for this specific time slot
    const slotHour = timeSlot.includes('AM') 
      ? parseInt(timeSlot.split(' ')[0]) 
      : parseInt(timeSlot.split(' ')[0]) + 12;
    
    const distributedTasksForSlot = distributedTasks.filter(task => {
      const taskStartHour = parseInt(task.startTime.split(':')[0]);
      return taskStartHour === slotHour;
    });
    
    return [...tasksWithTime, ...distributedTasksForSlot];
  };

  const inputTypes = [
    { id: 'text', title: 'Text', subtitle: 'Text Input', description: 'Text-based tasks', icon: 'edit' },
    { id: 'image', title: 'Image', subtitle: 'Image Upload', description: 'Image-based tasks', icon: 'image' },
    { id: 'audio', title: 'Audio', subtitle: 'Voice Recording', description: 'Voice-based tasks', icon: 'mic' },
    { id: 'email', title: 'Email', subtitle: 'Email Input', description: 'Email-based tasks', icon: 'mail' }
  ];

  const eisenhowerQuadrants = [
    { id: '1-DO FIRST', title: 'Do', subtitle: 'Immediately', description: 'Important & Urgent' },
    { id: '2-SCHEDULE', title: 'Plan', subtitle: 'and prioritize', description: 'Important & Not Urgent' },
    { id: '3-DELEGATE', title: 'Delegate', subtitle: 'for completion', description: 'Not Important & Urgent' },
    { id: '4-ELIMINATE', title: 'Delete', subtitle: 'these tasks', description: 'Not Important & Not Urgent' }
  ];
  
  const priorityOptions = [
    { id: 'urgent', title: 'Urgent', subtitle: 'High Priority', description: 'Tasks requiring immediate attention', icon: 'flash-on' },
    { id: 'next-up', title: 'Next Up', subtitle: 'Medium & Low Priority', description: 'Tasks to plan and prioritize', icon: 'star-outline' },
    { id: 'backlog', title: 'Backlog', subtitle: 'Overdue Tasks', description: 'Tasks with missed due dates', icon: 'schedule' }
  ];

  // Calendar helper functions
  const getWeekDays = () => {
    const days = [];
    const today = new Date();
    
    // Get 3 days before current date
    for (let i = 3; i > 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      days.push({
        day: date.toLocaleDateString('en-US', { weekday: 'short' }),
        date: date.getDate(),
        fullDate: date,
        isCurrent: false
      });
    }
    
    // Add current date
    days.push({
      day: today.toLocaleDateString('en-US', { weekday: 'short' }),
      date: today.getDate(),
      fullDate: today,
      isCurrent: true
    });
    
    // Get 3 days after current date
    for (let i = 1; i <= 3; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      days.push({
        day: date.toLocaleDateString('en-US', { weekday: 'short' }),
        date: date.getDate(),
        fullDate: date,
        isCurrent: false
      });
    }
    
    return days;
  };

  const getTimeSlots = () => {
    const slots = [];
    // Updated to show 10 AM to 6 PM as requested
    for (let hour = 10; hour <= 18; hour++) {
      const time = hour <= 12 ? `${hour.toString().padStart(2, '0')} AM` : `${(hour - 12).toString().padStart(2, '0')} PM`;
      slots.push(time);
    }
    return slots;
  };

  // Helper function to check if a time slot is available for dropping - DISABLED
  // const isTimeSlotAvailable = (timeSlot) => {
  //   const tasksInSlot = getAllTasksForTimeSlot(timeSlot);
  //   return tasksInSlot.length === 0;
  // };



  // Drag and drop handlers for calendar view - DISABLED
  // const handleDragStart = (task, event) => {
  //   console.log('Full event:', event.nativeEvent);
  //   const { absoluteX, absoluteY, x, y, translationX, translationY } = event.nativeEvent;
  //   console.log('Drag start:', { absoluteX, absoluteY, x, y, translationX, translationY, taskId: task._id });
  //   setDraggedTask(task);
  //   initialDragOffsetRef.current = { x: absoluteX || x, y: absoluteY || y };
  //   setDragPosition({ x: absoluteX || x, y: absoluteY || y });
  //   setIsDragging(true);
  // };

  // const handleDragUpdate = (event) => {
  //   if (!isDragging || !draggedTask) return;
  //   const { absoluteX, absoluteY, x, y } = event.nativeEvent;
  //   console.log('Drag update:', { absoluteX, absoluteY, x, y });
  //   setDragPosition({
  //     x: absoluteX || x,
  //     y: absoluteY || y
  //   });
  // };

  // const handleDragEnd = (event) => {
  //   if (!isDragging || !draggedTask) return;
    
  //   const { absoluteX, absoluteY, translationX, translationY } = event.nativeEvent;
    
  //   // Check if the drag distance is significant enough
  //   const dragDistance = Math.sqrt(translationX * translationX + translationY * translationY);
  //   if (dragDistance < 20) {
  //     // Reset drag state if drag distance is too small
  //     setDraggedTask(null);
  //     setDragPosition({ x: 0, y: 0 });
  //     initialDragOffsetRef.current = { x: 0, y: 0 };
  //     setIsDragging(false);
  //     return;
  //   }
    
  //   // Find the drop zone (time slot) based on position
  //   const timeSlots = getTimeSlots();
  //   const timeSlotHeight = 60; // Height of each time slot
  //   const calendarTop = 500; // Approximate top position of calendar
    
  //   const relativeY = absoluteY - calendarTop;
  //   const timeSlotIndex = Math.floor(relativeY / timeSlotHeight);
    
  //   if (timeSlotIndex >= 0 && timeSlotIndex < timeSlots.length) {
  //     const newTimeSlot = timeSlots[timeSlotIndex];
      
  //     // Check if the time slot is available (no conflicts)
  //     const tasksInTimeSlot = getAllTasksForTimeSlot(newTimeSlot);
  //     const isSlotAvailable = tasksInTimeSlot.length === 0;
      
  //     if (isSlotAvailable) {
  //       // Update the task's time slot
  //       const updatedTasks = getTasks().map(task => {
  //         if (task._id === draggedTask._id) {
  //           const startHour = timeSlotIndex + 10; // 10 AM to 6 PM
  //           const endHour = startHour + 1;
  //           const startTime = `${startHour.toString().padStart(2, '0')}:00`;
  //           const endTime = `${endHour.toString().padStart(2, '0')}:00`;
  //           const timeDisplay = startHour <= 12 
  //             ? `${startHour} AM - ${endHour} AM`
  //             : `${startHour - 12} PM - ${endHour - 12} PM`;
            
  //             return {
  //               ...task,
  //               startTime,
  //               endTime,
  //               time: timeDisplay
  //             };
  //           }
  //           return task;
  //         });
        
  //       // Note: In a real implementation, you would update the task in the backend
  //       // For now, we'll just show a success message
  //       console.log('Task moved successfully:', draggedTask._id, 'to', newTimeSlot);
  //       Alert.alert('Success', `Task moved to ${newTimeSlot}`);
  //     } else {
  //       Alert.alert('Slot Occupied', 'This time slot is already occupied. Please choose another time.');
  //     }
  //   }
    
  //   // Reset drag state
  //   setDraggedTask(null);
  //   setDragPosition({ x: 0, y: 0 });
  //   initialDragOffsetRef.current = { x: 0, y: 0 };
  //   setIsDragging(false);
  // };

  // API queries for real data
  const { data: incompleteData, loading: incompleteLoading, error: incompleteError, refetch: refetchIncomplete } = useQuery(GET_INCOMPLETE_TASKS, {
    variables: { filter },
    skip: activeTab !== 'incomplete'
  });
  console.log('incompleteData', incompleteData);

  const { data: completedData, loading: completedLoading, error: completedError, refetch: refetchCompleted } = useQuery(GET_COMPLETED_TASKS, {
    variables: { filter },
    skip: activeTab !== 'complete'
  });

  const { data: failedData, loading: failedLoading, error: failedError, refetch: refetchFailed } = useQuery(GET_FAILED_TASKS, {
    variables: { filter },
    skip: activeTab !== 'failed'
  });

  const { data: deletedData, loading: deletedLoading, error: deletedError, refetch: refetchDeleted } = useQuery(GET_DELETED_TASKS, {
    variables: { filter },
    skip: activeTab !== 'deleted'
  });

  const { data: noDueDateData, loading: noDueDateLoading, error: noDueDateError, refetch: refetchNoDueDate } = useQuery(GET_NO_DUE_DATE_TASKS, {
    variables: { filter },
    skip: activeTab !== 'noduedate'
  });


  // Helper to get tasks array based on active tab using real API data
  const getTasks = () => {
    switch (activeTab) {
      case 'incomplete':
        return incompleteData?.incompleteTasks || [];
      case 'complete':
        return completedData?.userCompletedTasks || [];
      case 'failed':
        return failedData?.failedTasks || [];
      case 'deleted':
        return deletedData?.deletedTasks || [];
      case 'noduedate':
        return noDueDateData?.nodueDate || [];
      default:
        return incompleteData?.incompleteTasks || [];
    }
  };

  const isLoading = () => {
    switch (activeTab) {
      case 'incomplete':
        return incompleteLoading;
      case 'complete':
        return completedLoading;
      case 'failed':
        return failedLoading;
      case 'deleted':
        return deletedLoading;
      case 'noduedate':
        return noDueDateLoading;
      default:
        return false;
    }
  };

  const getError = () => {
    switch (activeTab) {
      case 'incomplete':
        return incompleteError;
      case 'complete':
        return completedError;
      case 'failed':
        return failedError;
      case 'deleted':
        return deletedError;
      case 'noduedate':
        return noDueDateError;
      default:
        return null;
    }
  };

  const refetchTasks = () => {
    switch (activeTab) {
      case 'incomplete':
        return refetchIncomplete();
      case 'complete':
        return refetchCompleted();
      case 'failed':
        return refetchFailed();
      case 'deleted':
        return refetchDeleted();
      case 'noduedate':
        return refetchNoDueDate();
      default:
        return Promise.resolve();
    }
  };


  useFocusEffect(
    useCallback(() => {
      // Refetch data when screen is focused
      refetchTasks();
    }, [refetchTasks])
  );

  const selectedFilterCount = (appliedInputTypeFilters?.length || 0) + (appliedDepartmentFilters?.length || 0) + (appliedEisenhowerFilters?.length || 0);
  const isAnyFilterSelected = inputTypeFilters.length > 0 || departmentFilters.length > 0 || eisenhowerFilters.length > 0;
  const isAnyAppliedFilter = appliedInputTypeFilters.length > 0 || appliedDepartmentFilters.length > 0 || appliedEisenhowerFilters.length > 0;
  const isApplyDisabled =
    inputTypeFilters.length === appliedInputTypeFilters.length &&
    departmentFilters.length === appliedDepartmentFilters.length &&
    eisenhowerFilters.length === appliedEisenhowerFilters.length &&
    inputTypeFilters.every(f => appliedInputTypeFilters.includes(f)) &&
    departmentFilters.every(f => appliedDepartmentFilters.includes(f)) &&
    eisenhowerFilters.every(f => appliedEisenhowerFilters.includes(f));
  const isClearDisabled = !isAnyFilterSelected && !isAnyAppliedFilter;

  // Handle Eisenhower quadrant selection
  const handleEisenhowerQuadrantSelect = (quadrantId) => {
    if (selectedEisenhowerQuadrant === quadrantId) {
      // Deselect if already selected
      setSelectedEisenhowerQuadrant(null);
    } else {
      // Select new quadrant
      setSelectedEisenhowerQuadrant(quadrantId);
    }
  };

  // Handle Input Type selection
  const handleInputTypeSelect = (inputTypeId) => {
    if (selectedInputType === inputTypeId) {
      // Deselect if already selected
      setSelectedInputType(null);
    } else {
      // Select new input type
      setSelectedInputType(inputTypeId);
    }
  };

  // Handle Priority selection
  const handlePrioritySelect = (priorityId) => {
    if (selectedPriority === priorityId) {
      // Deselect if already selected
      setSelectedPriority(null);
    } else {
      // Select new priority
      setSelectedPriority(priorityId);
    }
  };

  // Handle dropdown menu option selection
  const handleDropdownMenuOption = (option) => {
    console.log('Dropdown menu option clicked:', option);
    setShowDropdownMenu(false);
    switch (option) {
      case 'search':
        console.log('Navigating to Search');
        navigation.navigate('Search');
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



  // Clear selections when changing tabs or display view
  React.useEffect(() => {
    setSelectedEisenhowerQuadrant(null);
    setSelectedInputType(null);
    setSelectedPriority(null);
  }, [activeTab, displayView]);

  const tasks = getTasks();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerContainer}>
        <View style={styles.headerLeft}>
          <Text style={styles.superAppText}>Super App</Text>
          <Text style={styles.headerTitle}>All Tasks</Text>
          <Text style={styles.headerSubtitle}>Organize your tasks based on their deadlines and completion status.</Text>

        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => {
              console.log('Dropdown button clicked, toggling dropdown');
              setShowDropdownMenu(!showDropdownMenu);
            }}
          >
            <MaterialIcons name="more-vert" size={24} color="#000" />
          </TouchableOpacity>
          
          {/* Dropdown Menu */}
          {showDropdownMenu && (
            <View style={styles.dropdownMenu}>
              <TouchableOpacity 
                style={styles.dropdownMenuItem}
                onPress={() => {
                  console.log('Search menu item clicked');
                  handleDropdownMenuOption('search');
                }}
              >
                <Text style={styles.dropdownMenuText}>Search</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.dropdownMenuItem}
                onPress={() => {
                  console.log('Integrations menu item clicked');
                  handleDropdownMenuOption('integrations');
                }}
              >
                <Text style={styles.dropdownMenuText}>Integrations</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.dropdownMenuItem}
                onPress={() => {
                  console.log('Profile menu item clicked');
                  handleDropdownMenuOption('profile');
                }}
              >
                <Text style={styles.dropdownMenuText}>Profile</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.dropdownMenuItem}
                onPress={() => {
                  console.log('Projects menu item clicked');
                  handleDropdownMenuOption('projects');
                }}
              >
                <Text style={styles.dropdownMenuText}>Projects</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'incomplete' && styles.activeTab]}
            onPress={() => setActiveTab('incomplete')}
          >
            <Text style={[styles.tabText, activeTab === 'incomplete' && styles.activeTabText]}>
              Incomplete
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'complete' && styles.activeTab]}
            onPress={() => setActiveTab('complete')}
          >
            <Text style={[styles.tabText, activeTab === 'complete' && styles.activeTabText]}>
              Complete
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'failed' && styles.activeTab]}
            onPress={() => setActiveTab('failed')}
          >
            <Text style={[styles.tabText, activeTab === 'failed' && styles.activeTabText]}>
              Failed
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'deleted' && styles.activeTab]}
            onPress={() => setActiveTab('deleted')}
          >
            <Text style={[styles.tabText, activeTab === 'deleted' && styles.activeTabText]}>
              Deleted
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'noduedate' && styles.activeTab]}
            onPress={() => setActiveTab('noduedate')}
          >
            <Text style={[styles.tabText, activeTab === 'noduedate' && styles.activeTabText]}>
              No Due Date
            </Text>
          </TouchableOpacity>
                 </ScrollView>
                             <View style={styles.filterControls}>
            <TouchableOpacity 
              onPress={() => setShowDisplayMenu(!showDisplayMenu)} 
              style={styles.displayToggle}
            >
              <MaterialIcons 
                name="tune" 
                size={24} 
                color="#000" 
              />
            </TouchableOpacity>
          
          </View>
          
          {/* Display Menu Dropdown */}
          {showDisplayMenu && (
            <>
              <Pressable 
                style={styles.menuBackdrop} 
                onPress={() => setShowDisplayMenu(false)}
              />
              <View style={styles.displayMenu}>
                <TouchableOpacity 
                  style={[styles.displayMenuItem, displayView === 'eisenhower' && styles.displayMenuItemActive]}
                  onPress={() => {
                    setDisplayView('eisenhower');
                    setShowDisplayMenu(false);
                  }}
                >
                  <MaterialIcons name="grid-view" size={16} color={displayView === 'eisenhower' ? '#007AFF' : '#666'} />
                  <Text style={[styles.displayMenuItemText, displayView === 'eisenhower' && styles.displayMenuItemTextActive]}>
                    Eisenhower Matrix
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[styles.displayMenuItem, displayView === 'inputType' && styles.displayMenuItemActive]}
                  onPress={() => {
                    setDisplayView('inputType');
                    setShowDisplayMenu(false);
                  }}
                >
                  <MaterialIcons name="view-list" size={16} color={displayView === 'inputType' ? '#007AFF' : '#666'} />
                  <Text style={[styles.displayMenuItemText, displayView === 'inputType' && styles.displayMenuItemTextActive]}>
                    Input Types
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[styles.displayMenuItem, displayView === 'priority' && styles.displayMenuItemActive]}
                  onPress={() => {
                    setDisplayView('priority');
                    setShowDisplayMenu(false);
                  }}
                >
                  <MaterialIcons name="priority-high" size={16} color={displayView === 'priority' ? '#007AFF' : '#666'} />
                  <Text style={[styles.displayMenuItemText, displayView === 'priority' && styles.displayMenuItemTextActive]}>
                    Priority
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[styles.displayMenuItem, displayView === 'calendar' && styles.displayMenuItemActive]}
                  onPress={() => {
                    setDisplayView('calendar');
                    setShowDisplayMenu(false);
                  }}
                >
                  <MaterialIcons name="calendar-today" size={16} color={displayView === 'calendar' ? '#007AFF' : '#666'} />
                  <Text style={[styles.displayMenuItemText, displayView === 'calendar' && styles.displayMenuItemTextActive]}>
                    Calendar
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>

               {/* Display Cards Section - Hidden for No Due Date tab */}
        {activeTab !== 'noduedate' && (
          <View style={[styles.displayContainer, { 
            height: isDisplayCardsCollapsed ? 60 : 
              displayView === 'eisenhower' ? 320 :
              displayView === 'inputType' ? 310 :
              displayView === 'priority' ? 200 :
              displayView === 'calendar' ? 500 : 310
          }]}>
          <View style={styles.displayHeader}>
            <Text style={styles.displayTitle}>
              {displayView === 'eisenhower' ? 'Eisenhower Matrix' : 
               displayView === 'inputType' ? 'Input Types' : 
               displayView === 'priority' ? 'Priority' : 'Calendar'}
            </Text>
            <TouchableOpacity 
              onPress={() => setIsDisplayCardsCollapsed(!isDisplayCardsCollapsed)}
              style={styles.collapseButton}
            >
              <MaterialIcons 
                name={isDisplayCardsCollapsed ? 'expand-more' : 'expand-less'} 
                size={24} 
                color="#666" 
              />
            </TouchableOpacity>
          </View>
          {!isDisplayCardsCollapsed && (
            <View style={[styles.displayGrid, displayView === 'calendar' && { height: 450 }]}>
           {displayView === 'eisenhower' ? (
             // Eisenhower Quadrants with Task Cards
             <View style={styles.categoryTabsContainer}>
               {eisenhowerQuadrants.map((quadrant, index) => {
                 const quadrantTasks = getTasksForEisenhowerQuadrant(quadrant.id);
                 const isSelected = selectedEisenhowerQuadrant === quadrant.id;
                 const isDisabled = selectedEisenhowerQuadrant && selectedEisenhowerQuadrant !== quadrant.id;
                 
                 return (
                   <View key={quadrant.id} style={styles.quadrantContainer}>
                     <TouchableOpacity 
                       style={[styles.quadrantHeader, isDisabled && styles.quadrantDisabled]}
                       onPress={() => handleEisenhowerQuadrantSelect(quadrant.id)}
                       disabled={isDisabled}
                     >
                       <View style={[
                         styles.displayCard,
                         isSelected && styles.displayCardActive,
                         isDisabled && styles.displayCardDisabled
                       ]}>
                         <View style={styles.displayCardContent}>
                           <View style={[styles.displayIcon, isSelected && styles.displayIconActive]}>
                             <MaterialIcons 
                               name={
                                 quadrant.id === '1-DO FIRST' ? 'check-circle' :
                                 quadrant.id === '2-SCHEDULE' ? 'schedule' :
                                 quadrant.id === '3-DELEGATE' ? 'arrow-forward' :
                                 'delete'
                               } 
                               size={24} 
                               color={isSelected ? "#007AFF" : "#fff"} 
                             />
                           </View>
                           <Text style={[styles.displayCardTitle, isSelected && styles.displayCardTitleActive]}>
                             {quadrant.title}
                           </Text>
                           <Text style={[styles.displayCardSubtitle, isSelected && styles.displayCardSubtitleActive]}>
                             {quadrant.subtitle}
                           </Text>
                           <Text style={[styles.displayCardDescription, isSelected && styles.displayCardDescriptionActive]}>
                             {quadrant.description}
                           </Text>
                           {isSelected && (
                             <View style={styles.selectedIndicator}>
                               <MaterialIcons name="check" size={16} color="#007AFF" />
                             </View>
                           )}
                         </View>
                       </View>
                     </TouchableOpacity>
                   </View>
                 );
               })}
             </View>
           ) : displayView === 'inputType' ? (
             // Input Types with Task Cards
             <View style={styles.categoryTabsContainer}>
               {inputTypes.map((inputType, index) => {
                 const inputTypeTasks = getTasksForInputType(inputType.id);
                 const isSelected = selectedInputType === inputType.id;
                 const isDisabled = selectedInputType && selectedInputType !== inputType.id;
                 
                 return (
                   <View key={inputType.id} style={styles.inputTypeContainer}>
                     <TouchableOpacity 
                       style={[styles.inputTypeHeader, isDisabled && styles.inputTypeDisabled]}
                       onPress={() => handleInputTypeSelect(inputType.id)}
                       disabled={isDisabled}
                     >
                       <View style={[
                         styles.displayCard,
                         isSelected && styles.displayCardActive,
                         isDisabled && styles.displayCardDisabled
                       ]}>
                         <View style={styles.displayCardContent}>
                           <View style={[styles.displayIcon, isSelected && styles.displayIconActive]}>
                             <MaterialIcons 
                               name={inputType.icon} 
                               size={24} 
                               color={isSelected ? "#007AFF" : "#fff"} 
                             />
                           </View>
                           <Text style={[styles.displayCardTitle, isSelected && styles.displayCardTitleActive]}>
                             {inputType.title}
                           </Text>
                           <Text style={[styles.displayCardSubtitle, isSelected && styles.displayCardSubtitleActive]}>
                             {inputType.subtitle}
                           </Text>
                           <Text style={[styles.displayCardDescription, isSelected && styles.displayCardDescriptionActive]}>
                             {inputType.description}
                           </Text>
                           {isSelected && (
                             <View style={styles.selectedIndicator}>
                               <MaterialIcons name="check" size={16} color="#007AFF" />
                             </View>
                           )}
                         </View>
                       </View>
                     </TouchableOpacity>
                   </View>
                 );
               })}
             </View>
           ) : displayView === 'priority' ? (
             // Priority Options with Task Cards - 3 cards per row
             <View style={[styles.categoryTabsContainer, { justifyContent: 'space-between' }]}>
               {priorityOptions.map((priority, index) => {
                 const priorityTasks = getTasksForPriority(priority.id);
                 const isSelected = selectedPriority === priority.id;
                 const isDisabled = selectedPriority && selectedPriority !== priority.id;
                 
                 return (
                   <View key={priority.id} style={[styles.categoryTabSection, { width: '31%' }]}>
                     <TouchableOpacity 
                       style={[styles.categoryTabHeader, isDisabled && styles.priorityDisabled]}
                       onPress={() => handlePrioritySelect(priority.id)}
                       disabled={isDisabled}
                     >
                       <View style={[
                         styles.priorityCard,
                         isSelected && styles.priorityCardActive,
                         isDisabled && styles.priorityCardDisabled
                       ]}>
                         <View style={styles.priorityCardTop}>
                           <MaterialIcons 
                             name={priority.icon} 
                             size={24} 
                             color="#fff" 
                           />
                         </View>
                         <View style={styles.priorityCardBottom}>
                           <Text style={styles.priorityCardTitle}>{priority.title}</Text>
    
                           <Text style={styles.priorityCardCount}>{getPriorityTaskCount(priority.id)} tasks</Text>
                         </View>
                         {isSelected && (
                           <View style={styles.selectedIndicator}>
                             <MaterialIcons name="check" size={16} color="#007AFF" />
                           </View>
                         )}
                       </View>
                     </TouchableOpacity>
                   </View>
                 );
               })}
             </View>
           ) : (
             // Calendar View - Exact design from image
             <View style={[styles.calendarViewContainer, { width: '100%' }]}>
               {/* Date Navigation */}
               <View style={styles.calendarDateNavigation}>
                 <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                      {getWeekDays().map((day, index) => {
                     const isSelected = selectedDate && day.fullDate.toDateString() === selectedDate.toDateString();
                     return (
                       <TouchableOpacity 
                         key={day.day} 
                         style={[styles.calendarDateItem, isSelected && styles.calendarDateItemActive]}
                         onPress={() => {
                           console.log('Date selected:', day.fullDate);
                           setSelectedDate(day.fullDate);
                         }}
                       >
                         <Text style={[styles.calendarDateDay, isSelected && styles.calendarDateDayActive]}>{day.day}</Text>
                         <Text style={[styles.calendarDateNumber, isSelected && styles.calendarDateNumberActive]}>{day.date}</Text>
                       </TouchableOpacity>
                     );
                   })}
                 </ScrollView>
               </View>

               {/* Selected Date Info */}
               <View style={styles.selectedDateInfo}>
                 <Text style={styles.selectedDateText}>
                   Selected: {selectedDate ? selectedDate.toLocaleDateString() : 'Today'}
                 </Text>
                 <Text style={styles.taskCountText}>
                   Tasks: {getTasksForSelectedDate().length}
                 </Text>
               </View>

               {/* Calendar Schedule */}
               <View style={styles.calendarScheduleContainer}>
                 <ScrollView style={styles.calendarScheduleScroll} showsVerticalScrollIndicator={true}>
                   <View style={styles.calendarScheduleContent}>
                     {/* Time Axis */}
                     <View style={styles.calendarTimeAxis}>
                       {getTimeSlots().map(slot => (
                         <View key={slot} style={styles.calendarTimeSlot}>
                           <Text style={styles.calendarTimeText}>{slot}</Text>
                         </View>
                       ))}
                     </View>

                     {/* Task Cards Area */}
                     <View style={styles.calendarTasksArea}>
                       {getTimeSlots().map(slot => (
                         <View key={slot} style={styles.calendarTaskSlot}>
                           {getAllTasksForTimeSlot(slot).map((task, taskIndex) => (
                             <View
                               key={task._id}
                               style={[
                                 styles.calendarTaskCard,
                                 { 
                                   backgroundColor: '#ffffff',
                                   left: task.column * 120 + 10,
                                   top: taskIndex * 80,
                                 }
                               ]}
                             >
                               <Text style={[styles.calendarTaskTitle, { color: '#333' }]}>
                                 {truncateTaskTitle(task.title, 'calendar')}
                               </Text>
                               <Text style={[styles.calendarTaskTime, { color: '#666' }]}>
                                 {task.startTime && task.endTime ? `${task.startTime} - ${task.endTime}` : (task.estimatedTime || 'No time set')}
                               </Text>
                             </View>
                           ))}
                         </View>
                       ))}
                     </View>
                   </View>
                 </ScrollView>
               </View>
             </View>
           )}
            </View>
          )}
        </View>
        )}

       {/* Tasks List */}
      {(displayView !== 'calendar' || activeTab === 'noduedate') && (
        <>
          {/* Filtering Mode Indicator - Only show for other tabs, not for No Due Date */}
          {activeTab !== 'noduedate' && displayView === 'eisenhower' && selectedEisenhowerQuadrant && (
            <View style={styles.filteringModeIndicator}>
              <MaterialIcons 
                name="filter-list" 
                size={16} 
                color="#007AFF" 
              />
              <Text style={styles.filteringModeText}>
                Showing tasks from {eisenhowerQuadrants.find(q => q.id === selectedEisenhowerQuadrant)?.title || selectedEisenhowerQuadrant}
              </Text>
              <TouchableOpacity 
                onPress={() => setSelectedEisenhowerQuadrant(null)}
                style={styles.clearFilterButton}
              >
                <MaterialIcons name="close" size={16} color="#666" />
              </TouchableOpacity>
            </View>
          )}
          
          {activeTab !== 'noduedate' && displayView === 'inputType' && selectedInputType && (
            <View style={styles.filteringModeIndicator}>
              <MaterialIcons 
                name="filter-list" 
                size={16} 
                color="#007AFF" 
              />
              <Text style={styles.filteringModeText}>
                Showing tasks from {inputTypes.find(t => t.id === selectedInputType)?.title || selectedInputType}
              </Text>
              <TouchableOpacity 
                onPress={() => setSelectedInputType(null)}
                style={styles.clearFilterButton}
              >
                <MaterialIcons name="close" size={16} color="#666" />
              </TouchableOpacity>
            </View>
          )}
          
          {activeTab !== 'noduedate' && displayView === 'priority' && selectedPriority && (
            <View style={styles.filteringModeIndicator}>
              <MaterialIcons 
                name="filter-list" 
                size={16} 
                color="#007AFF" 
              />
              <Text style={styles.filteringModeText}>
                Showing tasks from {priorityOptions.find(p => p.id === selectedPriority)?.title || selectedPriority}
              </Text>
              <TouchableOpacity 
                onPress={() => setSelectedPriority(null)}
                style={styles.clearFilterButton}
              >
                <MaterialIcons name="close" size={16} color="#666" />
              </TouchableOpacity>
            </View>
          )}
          
          {isLoading() ? (
            <ActivityIndicator size="large" color="#007AFF" style={styles.loader} />
          ) : getError() ? (
            <Text style={styles.errorText}>{getError().message}</Text>
          ) : tasks.length === 0 ? (
            <Text style={styles.emptyText}>
              {activeTab === 'noduedate' ? 'No tasks without due date' : `No ${activeTab} tasks`}
            </Text>
          ) : (
            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={true}>
              {tasks
                .filter(task => {
                  // For No Due Date tab, show all tasks without filtering
                  if (activeTab === 'noduedate') {
                    return true;
                  }
                  
                  // Apply Eisenhower quadrant filtering if a quadrant is selected
                  if (selectedEisenhowerQuadrant) {
                    return task.eisenhowerQuadrant === selectedEisenhowerQuadrant;
                  }
                  // Apply Input Type filtering if an input type is selected
                  if (selectedInputType) {
                    return task.inputType === selectedInputType;
                  }
                  // Apply Priority filtering if a priority is selected
                  if (selectedPriority) {
                    const priorityTasks = getTasksForPriority(selectedPriority);
                    return priorityTasks.some(pt => pt._id === task._id);
                  }
                  return true; // Show all tasks if no quadrant, input type, or priority is selected
                })
                .map((task, index) => (
                <TouchableOpacity
                  key={`${activeTab}-${task._id || index}`}
                  style={styles.taskCard}
                  onPress={() => navigation.navigate('SubtaskDetails', { taskId: task._id })}
                >
                  {/* {isLatestTask(task) && (
                    <View style={styles.latestTag}>
                      <Text style={styles.latestTagText}>Latest</Text>
                    </View>
                  )} */}
                                                     <View style={styles.taskContent}>
                    <Text style={styles.taskTitle}>
                      {truncateTaskTitle(task.title || task.description, activeTab === 'noduedate' ? 'list' : displayView)}
                    </Text>
                    <View style={styles.taskDivider} />
                    <View style={styles.taskInfo}>
                      <Text style={styles.taskInfoText}>{task.category || 'Project Name'}</Text>
                      <Text style={styles.taskInfoText}>{task.priority}</Text>
                      <Text style={styles.taskInfoText}>
                        {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No Due Date'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </>
      )}

      {/* Dragged Task Overlay - DISABLED */}
      {/* {isDragging && draggedTask && (
        <View style={styles.draggedTaskOverlay}>
          <Animated.View style={[
            styles.draggedTaskCard,
            {
              backgroundColor: draggedTask.color,
              left: dragPosition.x - 100,
              top: dragPosition.y - 40,
            }
          ]}>
            <Text style={[styles.draggedTaskTitle, { color: draggedTask.color === '#000' ? '#fff' : '#333' }]}>
              {truncateTaskTitle(draggedTask.title, 'calendar')}
            </Text>
            <Text style={[styles.draggedTaskTime, { color: draggedTask.color === '#000' ? '#fff' : '#666' }]}>
              {draggedTask.time}
            </Text>
          </Animated.View>
        </View>
      )} */}

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 16,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  headerLeft: {
    flex: 1,
  },
  superAppText: {
    fontSize: 16,
    color: '#000',
    fontWeight: '500',
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 28,
    color: '#000',
    fontWeight: 'bold',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },

  headerIcon: {
    padding: 8,
  },
  headerRight: {
    position: 'relative',
    zIndex: 999999,
  },
  dropdownButton: {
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
  tabContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 10,
    backgroundColor: '#f0f0f0',
  },
  activeTab: {
    backgroundColor: '#000',
  },
  tabText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  activeTabText: {
    color: '#fff',
  },
       filterControls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 'auto',
    position: 'relative',
  },
   displayToggle: {
     padding: 8,
     marginRight: 8,
   },

   filterIcon: {
     padding: 8,
     position: 'relative',
   },
  filterBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#ff4444',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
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
    backgroundColor: '#ffffff',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  taskContent: {
    flex: 1,
  },
  taskTitle: {
    color: '#000000',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  taskDivider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 12,
  },
  taskInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  taskInfoText: {
    color: '#999999',
    fontSize: 13,
    fontWeight: '400',
  },



  // Display Cards Styles
  displayContainer: {
    marginBottom: 20,
    backgroundColor: '#fff',
    padding: 5,

  },
  displayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  displayTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  collapseButton: {
    padding: 4,
  },
  displayMenu: {
    position: 'absolute',
    top: 40,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 1000,
    minWidth: 180,
  },
  displayMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  displayMenuItemActive: {
    backgroundColor: '#f8f9fa',
  },
  displayMenuItemText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 12,
    fontWeight: '500',
  },
  displayMenuItemTextActive: {
    color: '#007AFF',
    fontWeight: 'bold',
  },
  menuBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    zIndex: 999,
  },
  displayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    flex: 1,
    paddingHorizontal: 2,
  },
  displayCard: {
    width: '100%',
    backgroundColor: '#333',
    borderRadius: 12,
    padding: 8,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  displayCardContent: {
    alignItems: 'center',
  },
  displayIcon: {
    marginBottom: 8,
  },
  displayCardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 2,
  },
  displayCardSubtitle: {
    fontSize: 12,
    color: '#fff',
    textAlign: 'center',
    marginBottom: 4,
  },
  displayCardDescription: {
    fontSize: 10,
    color: '#ccc',
    textAlign: 'center',
  },
  displayCardDisabled: {
    opacity: 0.9,
  },
  displayIconActive: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 4,
  },
  displayCardTitleActive: {
    color: '#fff',
  },
  displayCardSubtitleActive: {
    color: '#fff',
  },
  displayCardDescriptionActive: {
    color: '#fff',
  },
  selectedIndicator: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#fff',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quadrantDisabled: {
    opacity: 0.5,
  },
  inputTypeDisabled: {
    opacity: 0.5,
  },
  filteringModeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f8ff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#007AFF',
    marginTop:-25
  },
  filteringModeText: {
    fontSize: 12,
    color: '#007AFF',
    marginLeft: 8,
    flex: 1,
  },
  clearFilterButton: {
    padding: 4,
  },

  // Priority Card Styles
  priorityCard: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: 'hidden',
  },
  priorityCardTop: {
    backgroundColor: '#000',
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorityCardBottom: {
    backgroundColor: '#fff',
    paddingVertical: 16,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorityCardTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#000',
    textAlign: 'center',
    marginBottom: 2,
  },
  priorityCardSubtitle: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginBottom: 2,
  },
  priorityCardDescription: {
    fontSize: 10,
    color: '#999',
    textAlign: 'center',
  },
  priorityCardActive: {
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  priorityCardDisabled: {
    opacity: 0.5,
  },
  priorityDisabled: {
    opacity: 0.5,
  },
  priorityCardCount: {
    fontSize: 11,
    color: '#007AFF',
    textAlign: 'center',
    fontWeight: 'bold',
    marginTop: 4,
  },

  // Container Styles for different views
  quadrantContainer: {
    width: '48%',
    marginBottom: 12,
  },
  quadrantHeader: {
    marginBottom: 8,
  },
  inputTypeContainer: {
    width: '48%',
    marginBottom: 12,
  },
  inputTypeHeader: {
    marginBottom: 8,
  },
  priorityContainer: {
    width: '31%',
    marginBottom: 12,
  },
  priorityHeader: {
    marginBottom: 8,
  },
  taskListContainer: {
    // maxHeight will be set dynamically
  },

  // Category Tabs Styles
  categoryTabsContainer: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  categoryTabSection: {
    width: '100%',
    marginBottom: 10,
  },
  categoryTabHeader: {
    marginBottom: 8,
  },

  // Calendar View Styles - Exact design from image
  calendarViewContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },

  calendarDateNavigation: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  selectedDateInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f8f9fa',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  selectedDateText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  taskCountText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  calendarDateItem: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    borderRadius: 8,
  },
  calendarDateItemActive: {
    backgroundColor: '#000',
  },
  calendarDateDay: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  calendarDateDayActive: {
    color: '#fff',
  },
  calendarDateNumber: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  calendarDateNumberActive: {
    color: '#fff',
  },
  calendarScheduleContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  calendarScheduleScroll: {
    flex: 1,
  },
  calendarScheduleContent: {
    flexDirection: 'row',
    minHeight: 400,
  },
  calendarTimeAxis: {
    width: 60,
    backgroundColor: '#f8f9fa',
  },
  calendarTimeSlot: {
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  calendarTimeText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  calendarTasksArea: {
    flex: 1,
    position: 'relative',
  },
  calendarTaskSlot: {
    height: 60,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    position: 'relative',
  },
  calendarTaskCard: {
    position: 'absolute',
    width: '90%',
    borderRadius: 4,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  calendarTaskTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 2,

  },
  calendarTaskTime: {
    fontSize: 10,
    opacity: 0.8,
  },

  // Drop zone styles
  availableDropZone: {
    backgroundColor: '#e8f5e8',
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderStyle: 'dashed',
  },
  dropZoneIndicator: {
    position: 'absolute',
    right: 8,
    top: '50%',
    transform: [{ translateY: -8 }],
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },

  // Dragged task overlay styles
  draggedTaskOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
  },
  draggedTaskCard: {
    position: 'absolute',
    width: 200,
    borderRadius: 8,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  draggedTaskTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  draggedTaskTime: {
    fontSize: 10,
    opacity: 0.8,
  },

 });

export default AllTasks; 