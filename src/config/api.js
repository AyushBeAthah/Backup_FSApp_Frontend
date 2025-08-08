import config from './env';

// Replace YOUR_IP_ADDRESS with your computer's IP address
// You can find your IP address by running 'ipconfig' in Windows command prompt
// Look for "IPv4 Address" under your active network adapter

const API_CONFIG = {
  // BASE_URL: 'http://192.168.1.22:5000/api',
    BASE_URL: config.backend.apiBaseUrl,
  ENDPOINTS: {
    AUTH: {
      SIGNUP: '/auth/signup',
      LOGIN: '/auth/login',
      VERIFY_OTP: '/auth/verify-otp'
    },
    MESSAGE_QUEUE: {
      ADD_MESSAGE: '/message-queue/message-queue'
    },
    TASKS: {
      COMPLETED: '/tasks/completed', // TO FETCH COMPLETED TASKS
      INCOMPLETE: '/tasks/incomplete', // TO FETCH INCOMPLETE TASKS
      DETAILS: '/tasks/:taskId', // TO FETCH TASK DETAILS
      REMARK: '/tasks/:taskId/remark', // TO ADD REMARK TO TASK
      COMPLETE: '/tasks/:taskId/complete', // TO COMPLETE TASK (mark as complete button )
      DESCRIPTION: '/tasks/:taskId/description', // TO UPDATE TASK DESCRIPTION
      DELETE: '/tasks/:taskId', // TO DELETE TASK
      TOGGLESTATUS: '/tasks/:taskId/toggle-status', // TO UNDO TASK
    },
    USER: {
      GET_DETAILS: '/user/get-user-details',
      UPDATE_DETAILS: '/user/update-user-details'
    }
  }
};

export default API_CONFIG; 