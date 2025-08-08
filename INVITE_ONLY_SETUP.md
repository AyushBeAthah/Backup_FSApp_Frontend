# Invite-Only Signup Implementation

This document outlines the implementation of invite-only signup functionality for the BeAthah app.

## 🎯 **Overview**

The app now requires users to have a valid invite code to create an account. The signup flow has been updated to:

1. **Invite Code Validation** → 2. **Phone Number Input** → 3. **OTP Verification** → 4. **Account Creation**

## 🔧 **Backend Requirements**

### Required Backend Endpoints:

1. **Validate Invite Code Query**
```graphql
query ValidateInviteCode($code: String!) {
  validateInviteCode(code: $code) {
    isValid
    message
  }
}
```

2. **Updated Signup Mutation**
```graphql
mutation Signup($input: SignupInput!) {
  signup(input: $input) {
    message
  }
}
```

3. **Updated OTP Verification**
```graphql
mutation VerifyOtp($input: VerifyOtpInput!) {
  verifyOtp(input: $input) {
    message
    token
    user {
      id
      name
      phone
      isVerified
      # ... other user fields
    }
  }
}
```

### Backend Input Types:

**SignupInput:**
```typescript
{
  phone: string;
  inviteCode: string; // NEW FIELD
}
```

**VerifyOtpInput:**
```typescript
{
  phone: string;
  otp: string;
  inviteCode: string; // NEW FIELD
}
```

## 📱 **Frontend Implementation**

### New Files Created:

1. **`src/screens/InviteCodeScreen.jsx`** - Invite code input screen
2. **`src/graphql/queries/invite.js`** - Invite-related GraphQL queries
3. **`src/graphql/mutations/auth.js`** - Updated auth mutations
4. **`src/utils/errorHandler.js`** - Error handling utilities

### Updated Files:

1. **`src/screens/SignupScreen.jsx`** - Now includes invite code validation
2. **`src/screens/OtpVerificationScreen.jsx`** - Includes invite code in OTP verification
3. **`src/screens/Home.jsx`** - Updated to show separate login/signup options
4. **`src/screens/LoginScreen.jsx`** - Updated signup link to go to invite code screen
5. **`App.jsx`** - Added InviteCodeScreen to navigation

## 🔄 **User Flow**

### New Signup Flow:
```
Home Screen
    ↓
Choose "Sign Up"
    ↓
Invite Code Screen
    ↓ (Validate invite code)
Signup Screen (with pre-filled invite code)
    ↓
OTP Verification Screen
    ↓
Account Created Successfully
```

### Login Flow (Unchanged):
```
Home Screen
    ↓
Choose "Login"
    ↓
Login Screen
    ↓
OTP Verification Screen
    ↓
Login Successful
```

## 🎨 **UI/UX Features**

### Invite Code Screen:
- Clean, centered design
- Auto-capitalization for invite codes
- Real-time validation
- Loading states with activity indicator
- User-friendly error messages

### Signup Screen Updates:
- Shows validated invite code (read-only)
- Shows associated email if available (read-only)
- Phone number input (required)
- Improved error handling

### Error Handling:
- Specific error messages for different scenarios
- Network error handling
- Invalid/expired invite code messages
- Already used invite code messages

## 🧪 **Testing Scenarios**

### Valid Scenarios:
1. ✅ Valid invite code → Proceeds to signup
2. ✅ Valid invite code → Proceeds to signup
3. ✅ Complete signup flow → Account created successfully
4. ✅ Login flow → Works as before

### Error Scenarios:
1. ❌ Invalid invite code → Shows error message
2. ❌ Expired invite code → Shows expiration message
3. ❌ Already used invite code → Shows usage message
4. ❌ Network errors → Shows network error message
5. ❌ Invalid phone number → Shows validation error
6. ❌ Invalid OTP → Shows OTP error

## 🔧 **Configuration**

### Backend URL:
Update the GraphQL endpoint in `src/config/env.js` to point to your backend.

### Environment Variables:
Ensure your backend is configured to handle the new invite code validation and signup flow.

## 🚀 **Deployment Checklist**

### Backend:
- [ ] Implement `validateInviteCode` query
- [ ] Update `signup` mutation to accept `inviteCode`
- [ ] Update `verifyOtp` mutation to accept `inviteCode`
- [ ] Implement invite code validation logic
- [ ] Implement invite code usage tracking
- [ ] Test all scenarios

### Frontend:
- [ ] Update GraphQL endpoint in config
- [ ] Test invite code validation
- [ ] Test complete signup flow
- [ ] Test error scenarios
- [ ] Test login flow (should remain unchanged)
- [ ] Test navigation flow

## 📝 **Error Messages**

### Invite Code Errors:
- "The invite code you entered is invalid or has expired"
- "This invite code has already been used"
- "The invite code you entered does not exist"
- "Network error. Please check your internet connection"

### Signup Errors:
- "A user with this phone number already exists"
- "The invite code is invalid"
- "An invite code is required to create an account"

### OTP Errors:
- "Invalid OTP. Please check the code and try again"
- "OTP has expired. Please request a new one"
- "The invite code is invalid. Please start the signup process again"

## 🔒 **Security Considerations**

1. **Invite Code Validation**: All invite codes are validated server-side
2. **Rate Limiting**: Consider implementing rate limiting for invite code validation
3. **Code Expiration**: Invite codes should have expiration dates
4. **Single Use**: Each invite code should be usable only once
5. **Audit Trail**: Track invite code usage for security

## 📞 **Support**

For issues or questions regarding the invite-only implementation:

1. Check the error messages for specific guidance
2. Verify backend endpoints are properly configured
3. Ensure GraphQL schema matches the expected input/output types
4. Test with valid invite codes from your backend

---

**Note**: This implementation assumes your backend provides the required GraphQL endpoints. Make sure your backend team implements the corresponding server-side logic for invite code validation and management. 