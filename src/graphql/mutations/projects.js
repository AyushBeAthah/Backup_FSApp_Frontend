import { gql } from '@apollo/client';

export const CREATE_PROJECT = gql`
  mutation CreateProject($input: CreateProjectInput!) {
    createProject(input: $input) {
      id
      name
      description
      progress
      tasks {
        id
        title
        description
        estimatedTime
        status
      }
      teamMembers {
        id
        name
        profileImage
      }
      createdAt
      updatedAt
    }
  }
`;

export const UPDATE_PROJECT = gql`
  mutation UpdateProject($input: UpdateProjectInput!) {
    updateProject(input: $input) {
      id
      name
      description
      progress
      tasks {
        id
        title
        description
        estimatedTime
        status
      }
      teamMembers {
        id
        name
        profileImage
      }
      createdAt
      updatedAt
    }
  }
`;

export const DELETE_PROJECT = gql`
  mutation DeleteProject($projectId: String!) {
    deleteProject(projectId: $projectId) {
      success
      message
    }
  }
`;

export const CREATE_TASK = gql`
  mutation CreateTask($input: CreateTaskInput!) {
    createTask(input: $input) {
      id
      title
      description
      estimatedTime
      status
      projectId
    }
  }
`;

export const UPDATE_TASK = gql`
  mutation UpdateTask($input: UpdateTaskInput!) {
    updateTask(input: $input) {
      id
      title
      description
      estimatedTime
      status
      projectId
    }
  }
`;

export const DELETE_TASK = gql`
  mutation DeleteTask($taskId: String!) {
    deleteTask(taskId: $taskId) {
      success
      message
    }
  }
`;

export const ASSOCIATE_TASK_WITH_PROJECT = gql`
  mutation AssociateTaskWithProject($input: AssociateTaskProjectInput!) {
    associateTaskWithProject(input: $input) {
      success
      message
    }
  }
`; 