import { gql } from '@apollo/client';

export const GET_CURRENT_USER = gql`
  query GetCurrentUser {
    getCurrentUser {
      id
      phone
      inviteStatus
      isVerified
      name
      designation
      aboutUser
      profileImage
      blockedDomains
    }
  }
`;

export const CHECK_USER_INVITE_STATUS = gql`
  query CheckUserInviteStatus {
    checkUserInviteStatus {
      inviteStatus
      shouldRedirectToDashboard
      message
    }
  }
`;

 