import { Linking } from 'react-native';

// Build the mobile app link for Outlook
export function buildMobileLink(id) {
  return `ms-outlook://emails/message/open?restID=${encodeURIComponent(id)}`;
}

// Build the mobile app link for Gmail
export function buildGmailMobileLink(emailUrl) {
  // Extract message ID from Gmail URL
  const messageIdMatch = emailUrl.match(/#inbox\/([a-f0-9]+)/);
  if (messageIdMatch) {
    const messageId = messageIdMatch[1];
    // Try different Gmail app URL schemes
    return `googlegmail:///co?messageId=${messageId}`;
  }
  return null;
}

// Detect email provider from URL
export function detectEmailProvider(emailUrl) {
  if (!emailUrl) return 'unknown';
  
  if (emailUrl.includes('outlook.office365.com') || emailUrl.includes('outlook.office.com')) {
    return 'outlook';
  } else if (emailUrl.includes('mail.google.com') || emailUrl.includes('gmail.com')) {
    return 'gmail';
  }
  
  return 'unknown';
}

// Open email message with provider-specific handling
export async function openEmailMessage(emailId, emailUrl) {
  if (!emailUrl) {
    console.warn('No email URL provided');
    return;
  }

  const provider = detectEmailProvider(emailUrl);
  
  try {
    switch (provider) {
      case 'outlook':
        return await openOutlookMessage(emailId, emailUrl);
      
      case 'gmail':
        return await openGmailMessage(emailUrl);
      
      default:
        // Fallback to web URL
        return await Linking.openURL(emailUrl);
    }
  } catch (error) {
    console.error('Error opening email:', error);
    // Fallback to web URL
    return await Linking.openURL(emailUrl);
  }
}

// Open Outlook message with graceful fallback
export async function openOutlookMessage(id, webLink) {
  const appUrl = buildMobileLink(id);
  const webUrl = webLink || 
    `https://outlook.office.com/mail/deeplink/read/${encodeURIComponent(id)}` +
    `?ItemID=${encodeURIComponent(id)}&exvsurl=1`;
  
  try {
    const canOpen = await Linking.canOpenURL(appUrl);
    if (canOpen) {
      return await Linking.openURL(appUrl);
    }
  } catch (error) {
    console.log('Outlook app not available, falling back to web');
  }
  
  return await Linking.openURL(webUrl);
}

// Open Gmail message with graceful fallback
export async function openGmailMessage(emailUrl) {
  console.log('Attempting to open Gmail message:', emailUrl);
  
  // Extract message ID
  const messageId = extractGmailMessageId(emailUrl);
  console.log('Extracted message ID:', messageId);
  
  // Try to open Gmail app directly with the message
  // Gmail app URL schemes for Android
  const gmailAppUrls = [
    // Try with message ID
    `googlegmail:///co?messageId=${messageId}`,
    `gmail:///co?messageId=${messageId}`,
    // Try with different parameter names
    `googlegmail:///co?message=${messageId}`,
    `gmail:///co?message=${messageId}`,
    // Try with account parameter
    `googlegmail:///co?account=0&messageId=${messageId}`,
    `gmail:///co?account=0&messageId=${messageId}`,
    // Try Android-specific Gmail URL
    `com.google.android.gm:///co?messageId=${messageId}`,
    // Try opening Gmail app to inbox
    `googlegmail:///co`,
    `gmail:///co`,
    `com.google.android.gm:///co`
  ];
  
  // Try each Gmail app URL scheme directly without canOpenURL check
  for (const appUrl of gmailAppUrls) {
    try {
      console.log('Trying Gmail app URL directly:', appUrl);
      await Linking.openURL(appUrl);
      console.log('Successfully opened Gmail app URL:', appUrl);
      return; // Successfully opened, exit
    } catch (error) {
      console.log('Failed to open Gmail app URL:', appUrl, error.message);
      // Continue to next URL
    }
  }
  
  // If all Gmail app URLs fail, try to open the web URL
  // The web URL should automatically redirect to the Gmail app
  try {
    console.log('All Gmail app URLs failed, trying web URL:', emailUrl);
    return await Linking.openURL(emailUrl);
  } catch (error) {
    console.log('Failed to open Gmail URL:', error);
    throw error;
  }
}

// Extract Gmail message ID from URL
function extractGmailMessageId(emailUrl) {
  const messageIdMatch = emailUrl.match(/#inbox\/([a-f0-9]+)/);
  return messageIdMatch ? messageIdMatch[1] : '';
} 