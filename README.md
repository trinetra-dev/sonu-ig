# Instagram Reel Uploader with R2 Bucket Integration

An advanced Node.js script to automatically upload Instagram Reels from Cloudflare R2 bucket to multiple Instagram accounts with session management.

## Features

- 🔐 **Multi-Account Login**: Login to multiple Instagram accounts with the same password
- 💾 **Session Management**: Save sessions as JSON files (username.json) for reuse
- 📹 **R2 Integration**: Download videos directly from Cloudflare R2 bucket
- 🎬 **Auto-Upload**: Upload one video per run to one account
- 🔄 **Round-Robin**: Distributes uploads across available accounts
- ⏳ **Retry Logic**: Automatic retry on failed uploads
- 🗑️ **Auto-Delete**: Removes video from R2 after successful upload

## Prerequisites

- Node.js 18+
- npm or yarn

## Installation

1. Clone this repository and navigate to the project directory:

```bash
cd instagram-reel-uploader
```

2. Install dependencies:

```bash
npm install
```

## Configuration

### 1. Set Instagram Password

Edit the `.env` file and set your Instagram password:

```env
INSTA_PASSWORD=YourPassword123!
```

### 2. Add Instagram Accounts

Open `src/config/config.js` and add your Instagram usernames to the `instaAccounts` array:

```javascript
const instaAccounts = [
  'your_account_1',
  'your_account_2',
  'your_account_3'
  // Add more accounts as needed
];
```

### 3. R2 Bucket Configuration

The R2 configuration is already set in the code with your provided credentials:

```javascript
const r2Config = {
  endpoint_url: 'https://84cb4cfaf579ba5ceb98714281b47b73.r2.cloudflarestorage.com',
  aws_access_key_id: 'ffc20421724b90609035f7a44707d539',
  aws_secret_access_key: '44ccf2b4dc95c07b6f418f4260fbbc9fcdcb4196e44c9e05ad00b4512c6dd3db',
  bucket_name: 'inauto'
};
```

You can modify these in `src/config/config.js` if needed.

## Usage

### Step 1: Login to Instagram Accounts

Before uploading, you need to login to your Instagram accounts to create session files:

```bash
node src/login.js login
```

This will:
- Login to all accounts in the `instaAccounts` array
- Save sessions as `sessions/username.json` files
- Sessions are reusable (no need to login again)

### Step 2: Check Session Status

To see which accounts have valid sessions:

```bash
node src/login.js status
```

### Step 3: Upload a Reel

To upload one video from R2 bucket:

```bash
node src/index.js
```

This will:
1. Fetch the oldest video from your R2 bucket
2. Download it to the temp folder
3. Upload it as a Reel to the first available account
4. Delete the video from R2 after successful upload

### Additional Commands

Delete a specific account session:
```bash
node src/login.js delete username
```

Delete all sessions:
```bash
node src/login.js delete-all
```

## How It Works

### Session Management
- Sessions are stored in `sessions/` directory as `username.json`
- Each session contains encrypted authentication data
- Sessions are automatically loaded and validated on each run
- If a session expires, you'll need to login again

### Upload Process
1. **Get Next Video**: Script fetches the oldest video from R2 (FIFO)
2. **Download**: Video is downloaded to `temp/` folder
3. **Select Account**: First account with valid session is selected
4. **Upload**: Video is uploaded as a Reel with caption
5. **Cleanup**: Video is deleted from R2, temp file is removed

### Caption Format
Default caption includes:
- Custom hashtags
- Video filename
- Upload timestamp

## Project Structure

```
instagram-reel-uploader/
├── .env                    # Environment variables
├── .env.example            # Example environment file
├── package.json            # Dependencies
├── README.md               # This file
├── sessions/               # Saved Instagram sessions (auto-created)
│   └── username.json       # Session file for each account
├── temp/                   # Temporary video downloads (auto-created)
└── src/
    ├── config/
    │   └── config.js       # Configuration settings
    ├── instagram/
    │   └── InstagramHandler.js  # Instagram API handler
    ├── utils/
    │   └── r2Manager.js    # R2 bucket manager
    ├── index.js            # Main upload script
    └── login.js            # Login/session management
```

## Troubleshooting

### Login Failed
- Check if your password is correct in `.env`
- Instagram might require 2FA - currently not supported
- Try logging in manually to see if account is blocked

### Upload Failed
- Check internet connection
- Video might be too long (Instagram has limits)
- Try increasing retry attempts in config

### R2 Connection Failed
- Verify R2 credentials in `.env`
- Check bucket name is correct
- Ensure bucket is public or properly configured

## Important Notes

- ⚠️ This script uses Instagram's private API - use at your own risk
- 📝 Instagram has rate limits - don't run too frequently
- 🔒 Keep your `.env` file secure and never commit it to git
- 📹 Supported video formats: MP4, MOV, AVI, MKV, WebM

## License

ISC
