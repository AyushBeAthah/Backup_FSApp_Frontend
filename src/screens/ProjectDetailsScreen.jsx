import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  TextInput,
  Alert,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useQuery, useMutation } from '@apollo/client';
import { GET_PROJECT_BY_ID, GET_USER_PROJECTS } from '../graphql/queries/projects';
import { GET_USER_TASKS_BY_PROJECT } from '../graphql/queries/tasks';
import { CREATE_PROJECT, UPDATE_PROJECT, DELETE_PROJECT } from '../graphql/mutations/projects';

const ProjectDetailsScreen = ({ navigation, route }) => {
  const { projectId, project: initialProject, isNewProject } = route.params || {};
  console.log(projectId, "projectId");
  
  const [activeTab, setActiveTab] = useState('Task List');
  const [description, setDescription] = useState('');
  const [projectName, setProjectName] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // Dropdown menu state
  const [showDropdownMenu, setShowDropdownMenu] = useState(false);

  // Dropdown menu handler function
  const handleDropdownMenuOption = (option) => {
    console.log('Dropdown menu option clicked:', option);
    setShowDropdownMenu(false);
    switch (option) {
      case 'home-screen':
        console.log('Navigating to Search');
        navigation.navigate('Search');
        break;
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
      default:
        console.log('Unknown option:', option);
        break;
    }
  };

  const tabs = ['Task List', 'Comments', 'Settings'];

  // Fetch project data if editing existing project
  const { loading: projectLoading, error: projectError, data: projectData } = useQuery(
    GET_PROJECT_BY_ID,
    {
      variables: { projectId },
      skip: isNewProject || !projectId,
      onError: (error) => {
        console.log('GraphQL Error:', error);
        console.log('Error message:', error.message);
        console.log('Error networkError:', error.networkError);
        console.log('Error graphQLErrors:', error.graphQLErrors);
      },
      onCompleted: (data) => {
        console.log('GraphQL Success:', data);
      }
    }
  );

  // Fetch tasks associated with this project
  const { loading: tasksLoading, error: tasksError, data: tasksData } = useQuery(
    GET_USER_TASKS_BY_PROJECT,
    {
      variables: { projectId },
      skip: isNewProject || !projectId,
      onError: (error) => {
        console.log('Tasks GraphQL Error:', error);
      },
      onCompleted: (data) => {
        console.log('Tasks GraphQL Success:', data);
      }
    }
  );

  const project = projectData?.getProjectById || initialProject;
  const projectTasks = tasksData?.getUserTasksByProject || [];

  // Initialize form data
  useEffect(() => {
    if (project && !isNewProject) {
      setProjectName(project.name || '');
      setDescription(project.description || '');
    }
  }, [project, isNewProject]);

  // Mutations with cache updates
  const [createProject] = useMutation(CREATE_PROJECT, {
    onCompleted: (data) => {
      setIsSaving(false);
      Alert.alert('Success', 'Project created successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    },
    onError: (error) => {
      setIsSaving(false);
      Alert.alert('Error', error.message || 'Failed to create project');
    },
    update: (cache, { data: { createProject } }) => {
      // Update the user projects list
      try {
        const existingData = cache.readQuery({ query: GET_USER_PROJECTS });
        if (existingData) {
          cache.writeQuery({
            query: GET_USER_PROJECTS,
            data: {
              getUserProjects: [...existingData.getUserProjects, createProject]
            }
          });
        }
      } catch (error) {
        console.log('Cache update error:', error);
      }
    }
  });

  const [updateProject] = useMutation(UPDATE_PROJECT, {
    onCompleted: (data) => {
      setIsSaving(false);
      setIsEditing(false);
      Alert.alert('Success', 'Project updated successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    },
    onError: (error) => {
      setIsSaving(false);
      Alert.alert('Error', error.message || 'Failed to update project');
    },
    update: (cache, { data: { updateProject } }) => {
      // Update the user projects list
      try {
        const existingData = cache.readQuery({ query: GET_USER_PROJECTS });
        if (existingData) {
          const updatedProjects = existingData.getUserProjects.map(p => 
            p.id === updateProject.id ? updateProject : p
          );
          cache.writeQuery({
            query: GET_USER_PROJECTS,
            data: {
              getUserProjects: updatedProjects
            }
          });
        }
      } catch (error) {
        console.log('Cache update error:', error);
      }
    }
  });

  const [deleteProject] = useMutation(DELETE_PROJECT, {
    onCompleted: (data) => {
      Alert.alert('Success', 'Project deleted successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    },
    onError: (error) => {
      Alert.alert('Error', error.message || 'Failed to delete project');
    },
    update: (cache, { data }) => {
      if (data?.deleteProject?.success) {
        // Remove the project from the user projects list
        try {
          const existingData = cache.readQuery({ query: GET_USER_PROJECTS });
          if (existingData) {
            const updatedProjects = existingData.getUserProjects.filter(p => p.id !== projectId);
            cache.writeQuery({
              query: GET_USER_PROJECTS,
              data: {
                getUserProjects: updatedProjects
              }
            });
          }
        } catch (error) {
          console.log('Cache update error:', error);
        }
      }
    }
  });

  const handleSave = async () => {
    if (!projectName.trim()) {
      Alert.alert('Error', 'Project name is required');
      return;
    }

    setIsSaving(true);

    if (isNewProject) {
      // Create new project
      await createProject({
        variables: {
          input: {
            name: projectName.trim(),
            description: description.trim(),
          },
        },
      });
    } else {
      // Update existing project
      await updateProject({
        variables: {
          input: {
            id: projectId,
            name: projectName.trim(),
            description: description.trim(),
          },
        },
      });
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Project',
      'Are you sure you want to delete this project? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteProject({ variables: { projectId } }),
        },
      ]
    );
  };

  const handleBack = () => {
    if (isEditing || isNewProject) {
      Alert.alert(
        'Unsaved Changes',
        'You have unsaved changes. Are you sure you want to leave?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Leave', style: 'destructive', onPress: () => navigation.goBack() },
        ]
      );
    } else {
      navigation.goBack();
    }
  };

  if (projectLoading || tasksLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#333" />
          <Text style={styles.loadingText}>Loading project...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if ((projectError && !isNewProject) || (tasksError && !isNewProject)) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Error loading project</Text>
          <Text style={styles.errorSubtext}>
            {projectError?.message || tasksError?.message || 'Unknown error occurred'}
          </Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => navigation.goBack()}>
            <Text style={styles.retryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerTop}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <MaterialIcons name="arrow-back" size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.superAppText}>Super App</Text>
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
            </View>
          )}
        </View>
      </View>
      
      <View style={styles.projectTitleContainer}>
        {isNewProject || isEditing ? (
          <TextInput
            style={styles.projectNameInput}
            value={projectName}
            onChangeText={setProjectName}
            placeholder="Enter project name"
            placeholderTextColor="#999"
          />
        ) : (
          <Text style={styles.projectTitle}>{project?.name || 'Project name'}</Text>
        )}
        <View style={styles.actionButtons}>
          {isNewProject ? (
            <TouchableOpacity 
              style={[styles.actionButton, isSaving && styles.disabledButton]} 
              onPress={handleSave}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#000" />
              ) : (
                <MaterialIcons name="check" size={20} color="#000" />
              )}
            </TouchableOpacity>
          ) : (
            <>
              {isEditing ? (
                <TouchableOpacity 
                  style={[styles.actionButton, isSaving && styles.disabledButton]} 
                  onPress={handleSave}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <ActivityIndicator size="small" color="#000" />
                  ) : (
                    <MaterialIcons name="check" size={20} color="#000" />
                  )}
                </TouchableOpacity>
              ) : (
                <TouchableOpacity 
                  style={styles.actionButton}
                  onPress={() => setIsEditing(!isEditing)}
                >
                  <MaterialIcons name="edit" size={20} color="#000" />
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.actionButton} onPress={handleDelete}>
                <MaterialIcons name="delete" size={20} color="#000" />
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </View>
  );

  const renderDescriptionSection = () => (
    <View style={styles.descriptionSection}>
      <Text style={styles.descriptionLabel}>Description</Text>
      <View style={styles.descriptionInputContainer}>
        <TextInput
          style={styles.descriptionInput}
          placeholder="Enter description..."
          value={description}
          onChangeText={setDescription}
          multiline
          editable={isNewProject || isEditing}
        />
      </View>
      <View style={styles.divider} />
      <TouchableOpacity style={styles.microphoneButton}>
        <MaterialIcons name="mic" size={12} color="#fff" />
      </TouchableOpacity>
    </View>
  );

  const renderProjectInfo = () => (
    <View style={styles.projectInfoContainer}>
      <View style={styles.divider} />
      
      <View style={styles.projectDetails}>
        <View style={styles.detailRow}>
          <View style={styles.detailItem}>
            <MaterialIcons name="trending-up" size={20} color="#000" />
            <Text style={styles.detailText}>Overall Status</Text>
          </View>
          <View style={[styles.detailItem, styles.detailItemRight]}>
            <MaterialIcons name="event" size={20} color="#000" />
            <Text style={styles.detailText}>Timeline</Text>
          </View>
        </View>
        
        <View style={styles.detailRow}>
          <View style={styles.detailItem}>
            <MaterialIcons name="people" size={20} color="#000" />
            <Text style={styles.detailText}>Collaborators</Text>
          </View>
          <View style={[styles.detailItem, styles.detailItemRight]}>
            <MaterialIcons name="assignment" size={20} color="#000" />
            <Text style={styles.detailText}>Project Files</Text>
          </View>
        </View>
      </View>
    </View>
  );

  const renderTabs = () => (
    <View style={styles.tabsContainer}>
      <View style={styles.divider} />
      <View style={styles.tabsRow}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.tab,
              activeTab === tab && styles.activeTab
            ]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[
              styles.tabText,
              activeTab === tab && styles.activeTabText
            ]}>
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderTaskCard = (task) => (
    <TouchableOpacity 
      key={task._id} 
      style={styles.taskCard}
      onPress={() => navigation.navigate('SubtaskDetails', { taskId: task._id })}
      activeOpacity={0.7}
    >
      <View style={styles.taskHeader}>
        <Text style={styles.taskTitle}>{task.title}</Text>
      </View>
      <View style={styles.taskDivider} />
      <View style={styles.taskDetails}>
      </View>
      <View style={styles.taskButtons}>
        <TouchableOpacity style={styles.taskButton}>
          <Text style={styles.taskButtonText}>Description</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.taskButton}>
        <View style={styles.taskDetail}>
            <MaterialIcons name="schedule" size={16} color="#ffffff" />
            <Text style={styles.taskButtonText}>{task.estimatedTime}</Text>
          </View>      
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  const renderTaskList = () => (
    <ScrollView 
      style={styles.taskListContainer}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.taskListContent}
    >
      {projectTasks.length > 0 ? (
        projectTasks.map(renderTaskCard)
      ) : (
        <View style={styles.emptyTasksContainer}>
          <Text style={styles.emptyTasksText}>No tasks associated with this project</Text>
          <Text style={styles.emptyTasksSubtext}>Tasks associated with this project will appear here</Text>
        </View>
      )}
    </ScrollView>
  );

  return (
    <Pressable 
      style={styles.container}
      onPress={() => setShowDropdownMenu(false)}
    >
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      
      {renderHeader()}
      {renderDescriptionSection()}
      {renderProjectInfo()}
      {renderTabs()}
      {renderTaskList()}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 10,
    textAlign: 'center',
  },
  errorSubtext: {
    fontSize: 14,
    color: '#999',
    marginBottom: 20,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#333',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 5,
    zIndex: 999998,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  backButton: {
    padding: 5,
  },
  superAppText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
  },
  menuButton: {
    padding: 5,
  },
  projectTitleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  projectTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
  },
  projectNameInput: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
    flex: 1,
    marginRight: 10,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.5,
  },
  descriptionSection: {
    paddingHorizontal: 20,
    marginBottom: 5,
  },
  descriptionLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 5,
  },
  divider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginBottom: 8,
  },
  descriptionInputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    minHeight: 60,
  },
  microphoneButton: {
    width: 30,
    height: 30,
    borderRadius: 20,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  descriptionInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
    minHeight: 50,
    paddingTop: 10,
  },
  projectInfoContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  projectDetails: {
    gap: 20,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  detailText: {
    fontSize: 12,
    color: '#000',
  },
  detailItemRight: {
    justifyContent: 'flex-start',
    paddingLeft:'15%'
  },
  tabsContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '75%',
  },
  tab: {
    flex: 1,
    paddingVertical: 4,
    paddingHorizontal: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#000',
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  activeTab: {
    backgroundColor: '#000',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#000',
  },
  activeTabText: {
    color: '#fff',
  },
  taskListContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  taskListContent: {
    paddingBottom: 20,
  },
  taskCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  taskTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
    flex: 1,
    marginRight: 10,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    minWidth: 80,
    alignItems: 'center',
  },
  pendingBadge: {
    backgroundColor: '#fff3cd',
  },
  completedBadge: {
    backgroundColor: '#d4edda',
  },
  failedBadge: {
    backgroundColor: '#f8d7da',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  taskDivider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginBottom: 15,
  },
  taskDetails: {
    marginBottom: 15,
    gap: 8,
  },
  taskDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  taskDetailText: {
    fontSize: 14,
    color: '#666',
  },
  taskButtons: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  taskButton: {
    backgroundColor: '#000',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 20,
    alignItems: 'center',
  },
  taskButtonText: {
    color: '#fff',
    fontSize: 12,
  },
  emptyTasksContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  emptyTasksText: {
    fontSize: 18,
    color: '#666',
    marginBottom: 10,
  },
  emptyTasksSubtext: {
    fontSize: 14,
    color: '#999',
  },
});

export default ProjectDetailsScreen; 