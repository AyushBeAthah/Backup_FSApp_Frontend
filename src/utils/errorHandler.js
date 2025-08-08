export const getInviteErrorMessage = (error) => {
  if (!error || !error.message) {
    return 'An unexpected error occurred. Please try again.';
  }

  const message = error.message.toLowerCase();
  
  if (message.includes('invalid or expired invite code')) {
    return 'The invite code you entered is invalid or has expired. Please check with your team administrator.';
  }
  
  if (message.includes('invite code already used')) {
    return 'This invite code has already been used. Please request a new invite.';
  }
  
  if (message.includes('invite code not found')) {
    return 'The invite code you entered does not exist. Please check the code and try again.';
  }
  
  if (message.includes('network') || message.includes('connection')) {
    return 'Network error. Please check your internet connection and try again.';
  }
  
  return error.message;
};

export const getSignupErrorMessage = (error) => {
  if (!error || !error.message) {
    return 'An unexpected error occurred during signup. Please try again.';
  }

  const message = error.message.toLowerCase();
  
  if (message.includes('phone already exists')) {
    return 'A user with this phone number already exists. Please try logging in instead.';
  }
  
  if (message.includes('invalid invite code')) {
    return 'The invite code is invalid. Please check the code and try again.';
  }
  
  if (message.includes('invite code required')) {
    return 'An invite code is required to create an account.';
  }
  
  return error.message;
};

export const getOtpErrorMessage = (error) => {
  if (!error || !error.message) {
    return 'An unexpected error occurred during OTP verification. Please try again.';
  }

  const message = error.message.toLowerCase();
  
  if (message.includes('invalid otp')) {
    return 'Invalid OTP. Please check the code and try again.';
  }
  
  if (message.includes('expired')) {
    return 'OTP has expired. Please request a new one.';
  }
  
  if (message.includes('invalid invite code')) {
    return 'The invite code is invalid. Please start the signup process again.';
  }
  
  return error.message;
}; 