# Blocked Domains Feature

## Overview

The blocked domains feature allows users to add custom domains that should be filtered out from email processing. This works in conjunction with the system's default blocked domains to provide a comprehensive filtering system.

## Features

### User Interface
- **Add Domains**: Users can add custom domains through a text input field
- **Domain Validation**: Basic domain format validation (removes http/https, www)
- **Remove Domains**: Individual domain removal with confirmation dialog
- **Clear All**: Option to remove all custom blocked domains at once
- **Visual Feedback**: Shows count of blocked domains and empty state

### GraphQL Integration
- **GET_BLOCKED_DOMAINS**: Query to fetch user's blocked domains
- **UPDATE_BLOCKED_DOMAINS**: Mutation to update user's blocked domains
- **User Profile Integration**: Blocked domains are included in user profile queries

## Implementation Details

### Frontend Components
- **Profile Screen**: Enhanced with blocked domains section
- **Domain Input**: Validates and formats domain input
- **Domain List**: Shows current blocked domains with remove functionality
- **Save/Clear Buttons**: Manage blocked domains with proper loading states

### GraphQL Schema Requirements

The backend needs to support these GraphQL operations:

```graphql
# Query to get user's blocked domains
query GetBlockedDomains {
  getBlockedDomains {
    blockedDomains
  }
}

# Mutation to update blocked domains
mutation UpdateBlockedDomains($input: UpdateBlockedDomainsInput!) {
  updateBlockedDomains(input: $input) {
    id
    blockedDomains
    message
  }
}

# User details should include blockedDomains field
query GetUserDetails {
  getUserDetails {
    id
    name
    email
    designation
    aboutUser
    profileImage
    phone
    isVerified
    createdAt
    updatedAt
    blockedDomains
  }
}
```

### Input Types Required

```graphql
input UpdateBlockedDomainsInput {
  blockedDomains: [String!]!
}
```

## User Experience

### Adding Domains
1. User enters domain in text field (e.g., "spam.com", "https://marketing.example.com")
2. System validates and formats domain
3. Domain is added to local list
4. User clicks "Save Blocked Domains" to persist changes

### Removing Domains
1. User clicks remove button (X) next to domain
2. Confirmation dialog appears
3. User confirms removal
4. Domain is removed from list

### Clear All
1. User clicks "Clear All" button
2. Confirmation dialog appears
3. User confirms action
4. All custom domains are removed

## Validation Rules

- Domains are automatically converted to lowercase
- HTTP/HTTPS protocols are stripped
- WWW prefix is removed
- Basic domain format validation is applied
- Duplicate domains are prevented
- Empty domains are rejected

## Integration with Email Processing

The blocked domains feature integrates with the existing email filtering system:

1. **System Defaults**: Always filtered (LinkedIn, Facebook, etc.)
2. **User Custom**: Added to system defaults for comprehensive filtering
3. **Combined Filtering**: Both system and user domains are checked during email processing

## Error Handling

- Network errors during save operations
- Invalid domain format validation
- Duplicate domain prevention
- Loading states for all async operations
- User-friendly error messages

## Future Enhancements

- Import/export blocked domains
- Bulk domain addition
- Domain categories (spam, marketing, etc.)
- Domain blocking statistics
- Integration with email analytics 