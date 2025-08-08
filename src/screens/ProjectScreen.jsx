import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Dimensions,
  Alert,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useQuery } from '@apollo/client';
import { GET_USER_PROJECTS } from '../graphql/queries/projects';

const { width: screenWidth } = Dimensions.get('window');

const ProjectScreen = ({ navigation }) => {
  const [searchText, setSearchText] = useState('');
  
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

  // Fetch projects using GraphQL
  const { loading, error, data, refetch } = useQuery(GET_USER_PROJECTS, {
    fetchPolicy: 'cache-and-network',
    errorPolicy: 'all',
  });

  const projects = data?.getUserProjects || [];

  // Filter projects based on search text
  const filteredProjects = projects.filter(project =>
    project.name.toLowerCase().includes(searchText.toLowerCase())
  );

  const handleProjectPress = (project) => {
    navigation.navigate('ProjectDetails', { projectId: project.id, project });
  };

  const handleAddProject = () => {
    navigation.navigate('ProjectDetails', { isNewProject: true });
  };

  // Refresh projects when screen comes into focus
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      refetch();
    });

    return unsubscribe;
  }, [navigation, refetch]);

  const renderProjectCard = (project) => (
    <TouchableOpacity 
      key={project.id} 
      style={styles.projectCard}
      onPress={() => handleProjectPress(project)}
    >
      {/* Project content */}
      <View style={styles.projectCardContent}>
        <View style={styles.projectCardTop}>
          <Text style={styles.projectName}>{project.name}</Text>
        </View>
        
        {/* Progress bar */}
        <View style={styles.progressContainer}>
          <Text style={styles.progressText}>{project.progress || 0}%</Text>
          <View style={styles.progressBarContainer}>
            <View style={[styles.progressBar, { width: `${project.progress || 0}%` }]} />
          </View>
        </View>
        
        {/* Team members */}
        <View style={styles.teamMembersContainer}>
          <View style={styles.teamMemberStack}>
            {project.teamMembers?.slice(0, 3).map((member, index) => (
              <View
                key={member.id}
                style={[
                  styles.teamMemberAvatar,
                  { marginLeft: index > 0 ? -8 : 0 }
                ]}
              >
                {member.profileImage ? (
                  <View style={styles.avatarPlaceholder} />
                ) : (
                  <Text style={styles.avatarInitial}>
                    {member.name?.charAt(0)?.toUpperCase() || '?'}
                  </Text>
                )}
              </View>
            ))}
            {project.teamMembers?.length > 3 && (
              <View style={[styles.teamMemberAvatar, { marginLeft: -8 }]}>
                <Text style={styles.teamMemberCount}>+{project.teamMembers.length - 3}</Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderAddProjectCard = () => (
    <TouchableOpacity style={styles.addProjectCard} onPress={handleAddProject}>
      <Text style={styles.addProjectIcon}>+</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <ActivityIndicator size="large" color="#333" />
        <Text style={styles.loadingText}>Loading projects...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, styles.errorContainer]}>
        <Text style={styles.errorText}>Error loading projects</Text>
        <Text style={styles.errorSubtext}>{error.message}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => refetch()}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <Pressable 
      style={styles.container}
      onPress={() => setShowDropdownMenu(false)}
    >
      {/* Header */}
      <View style={styles.headerContainer}>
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

      {/* Greeting Section */}
      <View style={styles.greetingContainer}>
        <Text style={styles.greetingText}>Hello Pareena</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Find your project"
          placeholderTextColor="#999"
          value={searchText}
          onChangeText={setSearchText}
        />
        <Icon name="search" size={20} color="#999" style={styles.searchIcon} />
      </View>

      {/* Projects Grid */}
      <ScrollView style={styles.projectsContainer} showsVerticalScrollIndicator={false}>
        {filteredProjects.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              {searchText ? 'No projects found matching your search' : 'No projects found'}
            </Text>
            {!searchText && (
              <TouchableOpacity style={styles.addFirstProjectButton} onPress={handleAddProject}>
                <Text style={styles.addFirstProjectText}>Create your first project</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.projectsGrid}>
            {/* First row - 2 projects */}
            {filteredProjects.length >= 2 && (
              <View style={styles.projectsRow}>
                {filteredProjects.slice(0, 2).map(renderProjectCard)}
              </View>
            )}
            
            {/* Second row - remaining projects + add card */}
            {filteredProjects.length > 2 && (
              <View style={styles.projectsRow}>
                {filteredProjects.slice(2, 4).map(renderProjectCard)}
                {filteredProjects.length <= 3 && renderAddProjectCard()}
              </View>
            )}
            
            {/* Add card row if less than 2 projects */}
            {filteredProjects.length < 2 && (
              <View style={styles.projectsRow}>
                {filteredProjects.map(renderProjectCard)}
                {renderAddProjectCard()}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  emptyText: {
    fontSize: 18,
    color: '#666',
    marginBottom: 20,
    textAlign: 'center',
  },
  addFirstProjectButton: {
    backgroundColor: '#333',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  addFirstProjectText: {
    color: '#fff',
    fontSize: 16,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 20,
    zIndex: 999998,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
  },
  menuButton: {
    padding: 5,
  },
  greetingContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  greetingText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  dateText: {
    fontSize: 16,
    color: '#666',
  },
  searchContainer: {
    paddingHorizontal: 20,
    marginBottom: 30,
    position: 'relative',
  },
  searchInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 25,
    paddingHorizontal: 20,
    paddingVertical: 15,
    fontSize: 16,
    paddingRight: 50,
  },
  searchIcon: {
    position: 'absolute',
    right: 35,
    top: 15,
  },
  projectsContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  projectsGrid: {
    gap: 20,
  },
  projectsRow: {
    flexDirection: 'row',
    gap: 15,
  },
  projectCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: 'hidden',
  },
  projectCardTop: {
    height: 80,
    backgroundColor: '#000000',
    color: '#ffffff',
    paddingHorizontal: 5,
    paddingVertical: 5
  },
  projectName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 5,
  },
  taskCount: {
    fontSize: 14,
    color: '#ffffff',
    marginBottom: 15,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    paddingHorizontal: 10
  },
  progressText: {
    fontSize: 14,
    color: '#333',
    marginRight: 10,
    minWidth: 30,
  },
  progressBarContainer: {
    flex: 1,
    height: 4,
    backgroundColor: '#e0e0e0',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#333',
    borderRadius: 2,
  },
  teamMembersContainer: {
    alignItems: 'flex-end',
  },
  teamMemberStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  teamMemberAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  avatarPlaceholder: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ccc',
  },
  avatarInitial: {
    fontSize: 10,
    color: '#666',
    fontWeight: 'bold',
  },
  teamMemberCount: {
    fontSize: 10,
    color: '#666',
    fontWeight: 'bold',
  },
  addProjectCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 140,
  },
  addProjectIcon: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#333',
  },
});

export default ProjectScreen; 