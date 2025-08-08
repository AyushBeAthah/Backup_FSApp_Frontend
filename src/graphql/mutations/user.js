import { gql } from '@apollo/client';

export const UPDATE_BLOCKED_DOMAINS = gql`
  mutation UpdateBlockedDomains($input: UpdateBlockedDomainsInput!) {
    updateBlockedDomains(input: $input) {
      id
      blockedDomains
      message
    }
  }
`;

export const GET_BLOCKED_DOMAINS = gql`
  query GetBlockedDomains {
    getBlockedDomains {
      blockedDomains
    }
  }
`;

export const SUBMIT_QUESTIONNAIRE = gql`
  mutation SubmitQuestionnaire($input: QuestionnaireInput!) {
    submitQuestionnaire(input: $input) {
      success
      message
      user {
        id
        name
        email
        phone
        inviteStatus
      }
    }
  }
`; 