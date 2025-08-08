# Questionnaire API Endpoint

## Overview
This document describes the API endpoint that needs to be implemented on the backend to handle user questionnaire submissions.

## GraphQL Mutation

### Mutation Name: `submitQuestionnaire`

### Input Type: `QuestionnaireInput`
```graphql
input QuestionnaireInput {
  workingHours: String!
  productivity: String!
  breaks: String!
}
```

### Response Type
```graphql
type QuestionnaireResponse {
  success: Boolean!
  message: String
  user: User
}

type User {
  id: ID!
  name: String
  email: String
  phone: String
  inviteStatus: String
  integrations: JSON
}
```

### Example Request
```graphql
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
      integrations
    }
  }
}
```

### Example Variables
```json
{
  "input": {
    "workingHours": "8am-8pm",
    "productivity": "afternoon",
    "breaks": "as_needed"
  }
}
```

### Expected Response
```json
{
  "data": {
    "submitQuestionnaire": {
      "success": true,
      "message": "Questionnaire submitted successfully",
      "user": {
        "id": "user_id",
        "name": "John Doe",
        "email": "john@example.com",
        "phone": "+911234567890",
        "inviteStatus": "invite_verified",
        "integrations": {
          "outlook": null,
          "gmail": null
        }
      }
    }
  }
}
```

## Implementation Notes

1. **Authentication**: The mutation should require a valid JWT token in the Authorization header.

2. **Data Storage**: Store the questionnaire answers in the user's profile or a separate questionnaire table.

3. **User Update**: Optionally update the user's profile with the questionnaire data.

4. **Validation**: Ensure all required fields are provided and values are valid.

5. **Error Handling**: Return appropriate error messages for validation failures or server errors.

## Possible Values

### workingHours
- `"8am-6pm"`
- `"8am-8pm"`
- `"10am-8pm"`

### productivity
- `"early_morning"` (Early morning before 10am)
- `"afternoon"` (Afternoon 12pm-5pm)
- `"evening_night"` (Evening/night after 5pm)

### breaks
- `"scheduled_breaks"` (Scheduled breaks like mid-morning or lunch)
- `"as_needed"` (Short, as-needed breaks throughout the day)
- `"rarely"` (I rarely take formal breaks)

## Error Responses

### Validation Error
```json
{
  "errors": [
    {
      "message": "All questionnaire fields are required",
      "extensions": {
        "code": "VALIDATION_ERROR"
      }
    }
  ]
}
```

### Authentication Error
```json
{
  "errors": [
    {
      "message": "Authentication required",
      "extensions": {
        "code": "UNAUTHENTICATED"
      }
    }
  ]
}
``` 