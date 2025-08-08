import { gql } from '@apollo/client';

export const MARK_TASK_COMPLETE = gql`
  mutation MarkTaskComplete($taskId: String!) {
    markTaskComplete(taskId: $taskId) {
      _id
      title
      description
      priority
      status
      estimatedTime
      dueDate
      taskStartTime
      taskEndTime
      category
      inputType
      department
      eisenhowerQuadrant
      stakeholder
      audioUrl
      emailUrl
      projectAssociated {
        projectId
        projectName
      }
    }
  }
`;

export const MARK_TASK_FAILED = gql`
  mutation MarkTaskFailed($taskId: String!) {
    markTaskFailed(taskId: $taskId) {
      _id
      title
      description
      priority
      status
      estimatedTime
      dueDate
      taskStartTime
      taskEndTime
      category
      inputType
      department
      eisenhowerQuadrant
      stakeholder
      audioUrl
      emailUrl
      projectAssociated {
        projectId
        projectName
      }
    }
  }
`;

export const DELETE_TASK = gql`
  mutation DeleteTask($taskId: String!) {
    deleteTask(taskId: $taskId)
  }
`;

export const TOGGLE_TASK_STATUS = gql`
  mutation ToggleTaskStatus($taskId: String!) {
    toggleTaskStatus(taskId: $taskId) {
      _id
      title
      description
      priority
      status
      estimatedTime
      dueDate
      taskStartTime
      taskEndTime
      category
      inputType
      department
      eisenhowerQuadrant
      stakeholder
      audioUrl
      emailUrl
      projectAssociated {
        projectId
        projectName
      }
    }
  }
`;

export const UPDATE_TASK = gql`
  mutation UpdateTask($input: UpdateTaskInput!) {
    updateTask(input: $input) {
      _id
      title
      description
      priority
      status
      estimatedTime
      dueDate
      taskStartTime
      taskEndTime
      category
      inputType
      department
      eisenhowerQuadrant
      stakeholder
      audioUrl
      emailUrl
      projectAssociated {
        projectId
        projectName
      }
    }
  }
`;

export const UPDATE_TASK_STATUS = gql`
  mutation UpdateTaskStatus($taskId: String!, $status: String!) {
    updateTaskStatus(taskId: $taskId, status: $status) {
      _id
      title
      description
      priority
      status
      estimatedTime
      dueDate
      taskStartTime
      taskEndTime
      category
      inputType
      department
      eisenhowerQuadrant
      stakeholder
      audioUrl
      emailUrl
      projectAssociated {
        projectId
        projectName
      }
    }
  }
`;

export const USER_UPDATE_TASK = gql`
  mutation UpdateTask($input: UpdateTaskInput!) {
    userUpdateTask(input: $input) {
      _id
      title
      description
      remark
      dueDate
      priority
      estimatedTime
      status
    }
  }
`;

export const UPDATE_DAILY_DASHBOARD_TASK_STATUS = gql`
  mutation UpdateDailyDashboardTaskStatus($input: UpdateDailyDashboardTaskInput!) {
    updateDailyDashboardTaskStatus(input: $input)
  }
`; 