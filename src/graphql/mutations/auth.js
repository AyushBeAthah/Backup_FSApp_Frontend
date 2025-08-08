import { gql } from '@apollo/client';

export const SIGNUP = gql`
  mutation Signup($input: SignupInput!) {
    signup(input: $input) {
      message
    }
  }
`;

export const LOGIN = gql`
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      message
    }
  }
`;

export const VERIFY_OTP = gql`
  mutation VerifyOtp($input: VerifyOtpInput!) {
    verifyOtp(input: $input) {
      message
      token
      shouldRedirectToDashboard
      user {
        id
        phone
        inviteStatus
        isVerified
      }
    }
  }
`;

export const HAS_INVITE_CODE = gql`
  mutation HasInviteCode($input: HasInviteCodeInput!) {
    hasInviteCode(input: $input) {
      message
      success
      inviteStatus
    }
  }
`;

export const SUBMIT_INVITE_CODE = gql`
  mutation SubmitInviteCode($input: SubmitInviteCodeInput!) {
    submitInviteCode(input: $input) {
      message
      success
      token
      user {
        id
        phone
        inviteStatus
        isVerified
      }
    }
  }
`; 