require('dotenv').config();

// R2 Bucket Configuration
const r2Config = {
  endpoint_url: process.env.R2_ENDPOINT_URL || 'https://84cb4cfaf579ba5ceb98714281b47b73.r2.cloudflarestorage.com',
  aws_access_key_id: process.env.R2_ACCESS_KEY_ID || 'ffc20421724b90609035f7a44707d539',
  aws_secret_access_key: process.env.R2_SECRET_ACCESS_KEY || '44ccf2b4dc95c07b6f418f4260fbbc9fcdcb4196e44c9e05ad00b4512c6dd3db',
  bucket_name: process.env.R2_BUCKET_NAME || 'inauto'
};

// Instagram Accounts Configuration
// Add your accounts here - all passwords are the same
const instaAccounts = [
  // Add your Instagram usernames here
  // Example: 'my_account_1'
];

// Common password for all accounts
const INSTA_PASSWORD = process.env.INSTA_PASSWORD || 'YourPassword123!';

// Session storage directory
const SESSION_DIR = './sessions';

// Temp download directory
const TEMP_DIR = './temp';

// Upload settings
const uploadSettings = {
  // Caption for the reels
  defaultCaption: '🔥 #reels #viral #trending',
  
  // Upload delay between accounts (in milliseconds)
  delayBetweenAccounts: 5000,
  
  // Retry attempts for failed uploads
  maxRetries: 3,
  
  // Retry delay (in milliseconds)
  retryDelay: 3000
};

module.exports = {
  r2Config,
  instaAccounts,
  INSTA_PASSWORD,
  SESSION_DIR,
  TEMP_DIR,
  uploadSettings
};
