import { gql } from '@apollo/client';

export const GET_INCOMPLETE_TASKS = gql`
  query IncompleteTasks($filter: TaskFilterInput) {
    incompleteTasks(filter: $filter) {
      _id
      title
      priority
      status
      createdAt
      category
      emailId
      inputType
      department
      dueDate
      eisenhowerQuadrant
      estimatedTime
      stakeholder
      taskStartTime
      taskEndTime
      audioUrl
      emailUrl
      projectAssociated {
        projectId
        projectName
      }
    }
  }
`;

export const GET_COMPLETED_TASKS = gql`
  query UserCompletedTasks($filter: TaskFilterInput) {
    userCompletedTasks(filter: $filter) {
      _id
      title
      inputType
      priority
      status
      dueDate
      eisenhowerQuadrant
      estimatedTime
      stakeholder
      taskStartTime
      taskEndTime
      audioUrl
      emailUrl
    }
  }
`;

export const GET_FAILED_TASKS = gql`
  query FailedTasks($filter: TaskFilterInput) {
    failedTasks(filter: $filter) {
      _id
      title
      priority
      status
      createdAt
      category
      emailId
      inputType
      department
      dueDate
      eisenhowerQuadrant
      estimatedTime
      stakeholder
      taskStartTime
      taskEndTime
      audioUrl
      emailUrl
    }
  }
`;

export const GET_DELETED_TASKS = gql`
  query DeletedTasks($filter: TaskFilterInput) {
    deletedTasks(filter: $filter) {
      _id
      title
      priority
      status
      createdAt
      category
      emailId
      inputType
      department
      dueDate
      eisenhowerQuadrant
      estimatedTime
      stakeholder
      taskStartTime
      taskEndTime
      audioUrl
      emailUrl
    }
  }
`;

export const GET_USER_TASKS_BY_PROJECT = gql`
  query GetUserTasksByProject($projectId: String!) {
    getUserTasksByProject(projectId: $projectId) {
      _id
      title
      priority
      status
      createdAt
      category
      emailId
      inputType
      department
      dueDate
      eisenhowerQuadrant
      estimatedTime
      stakeholder
      taskStartTime
      taskEndTime
      audioUrl
      emailUrl
      projectAssociated {
        projectId
        projectName
      }
    }
  }
`;

export const GET_DAILY_DASHBOARD = gql`
  query GetTodayTaskSchemDailyDashbOArd {
    getTodayTaskSchemDailyDashbOArd {
      date
      workDayStart
      workDayEnd
      totalAvailableMinutes
      scheduledTasks {
        task {
          _id
          title
          description
          priority
          estimatedTime
          status
          dueDate
          taskStartTime
          taskEndTime
        }
        scheduledStartTime
        scheduledEndTime
        duration
        isFixedTime
      }
      overworkTasks {
        task {
          _id
          title
          description
          priority
          estimatedTime
          status
          dueDate
        }
        estimatedDuration
        priority
      }
      totalScheduledMinutes
      totalOverworkMinutes
      remainingMinutes
      scheduledCount
      overworkCount
      completedCount
      overworkMessage
      isWorkDayFull
      hasOverwork
    }
  }
`;



export const GET_NO_DUE_DATE_TASKS = gql`
  query NoDueDateTasks($filter: TaskFilterInput) {
    nodueDate(filter: $filter) {
      _id
      title
      priority
      status
      createdAt
      category
      emailId
      inputType
      department
      dueDate
      eisenhowerQuadrant
      estimatedTime
      stakeholder
      taskStartTime
      taskEndTime
      audioUrl
      emailUrl
    }
  }
`;

export const GET_TASK_ACTIVITIES = gql`
  query GetTaskActivities($taskId: String!) {
    taskActivities(taskId: $taskId) {
      _id
      userId
      taskId
      activityType
      oldValue
      newValue
      description
      metadata {
        fieldName
        changeType
        additionalInfo
      }
      createdAt
    }
  }
`; 