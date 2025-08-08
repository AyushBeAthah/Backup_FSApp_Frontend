import { gql } from '@apollo/client';

export const GET_USER_PROJECTS = gql`
  query GetUserProjects {
    getUserProjects {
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

export const GET_USER_PROJECTS_BASIC = gql`
  query GetUserProjectsBasic {
    getUserProjectsBasic {
      id
      name
    }
  }
`;

export const GET_PROJECT_BY_ID = gql`
  query GetProjectById($projectId: String!) {
    getProjectById(projectId: $projectId) {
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