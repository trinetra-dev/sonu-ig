require('dotenv').config();
const fs = require('fs-extra');
const path = require('path');

const r2Manager = require('./utils/r2Manager');
const instagramHandler = require('./instagram/InstagramHandler');
const { 
  instaAccounts, 
  INSTA_PASSWORD, 
  SESSION_DIR, 
  TEMP_DIR, 
  uploadSettings 
} = require('./config/config');

class ReelUploader {
  constructor() {
    this.uploadedVideos = new Set();
  }

  /**
   * Initialize the uploader
   */
  async init() {
    console.log('========================================');
    console.log('   Instagram Reel Uploader - Starting');
    console.log('========================================\n');

    // Check for required configuration
    if (!INSTA_PASSWORD || INSTA_PASSWORD === 'YourPassword123!') {
      console.error('ERROR: Please set your Instagram password in .env file');
      console.error('Create a .env file with: INSTA_PASSWORD=your_password');
      process.exit(1);
    }

    if (instaAccounts.length === 0) {
      console.error('ERROR: No Instagram accounts configured!');
      console.error('Please add your accounts in src/config/config.js');
      process.exit(1);
    }

    // Ensure directories exist
    await fs.ensureDir(SESSION_DIR);
    await fs.ensureDir(TEMP_DIR);

    console.log(`📁 Session directory: ${SESSION_DIR}`);
    console.log(`📁 Temp directory: ${TEMP_DIR}`);
    console.log(`👥 Configured accounts: ${instaAccounts.join(', ')}\n`);
  }

  /**
   * List available videos in R2 bucket
   */
  async listAvailableVideos() {
    console.log('📹 Fetching videos from R2 bucket...\n');
    const videos = await r2Manager.listVideos();
    
    if (videos.length === 0) {
      console.log('No videos found in R2 bucket!');
      return [];
    }

    console.log(`Found ${videos.length} video(s):\n`);
    videos.forEach((video, index) => {
      console.log(`  ${index + 1}. ${video.Key} (${(video.Size / 1024 / 1024).toFixed(2)} MB)`);
    });
    console.log('');

    return videos;
  }

  /**
   * Check which accounts have valid sessions
   */
  async checkAccountSessions() {
    console.log('🔐 Checking account sessions...\n');
    
    const accountsWithSessions = [];
    const accountsNeedingLogin = [];

    for (const username of instaAccounts) {
      const hasSession = await instagramHandler.hasSession(username);
      if (hasSession) {
        accountsWithSessions.push(username);
        console.log(`  ✅ ${username} - Session exists`);
      } else {
        accountsNeedingLogin.push(username);
        console.log(`  ❌ ${username} - Needs login`);
      }
    }

    console.log('');
    return { accountsWithSessions, accountsNeedingLogin };
  }

  /**
   * Upload a video to an account
   */
  async uploadToAccount(username, videoPath, videoKey, caption) {
    let attempts = 0;
    
    while (attempts < uploadSettings.maxRetries) {
      try {
        attempts++;
        console.log(`\n📤 Attempt ${attempts}/${uploadSettings.maxRetries} for ${username}`);
        
        const result = await instagramHandler.uploadReel(username, videoPath, caption);
        
        console.log(`\n✅ Successfully uploaded to ${username}`);
        console.log(`   Media ID: ${result.media.id}`);
        
        return result;
      } catch (error) {
        console.error(`\n❌ Upload attempt ${attempts} failed:`, error.message);
        
        if (attempts < uploadSettings.maxRetries) {
          console.log(`⏳ Retrying in ${uploadSettings.retryDelay / 1000} seconds...`);
          await new Promise(resolve => setTimeout(resolve, uploadSettings.retryDelay));
        }
      }
    }

    throw new Error(`Failed to upload after ${uploadSettings.maxRetries} attempts`);
  }

  /**
   * Main upload process - upload one video to one account per run
   */
  async run() {
    try {
      await this.init();

      // Get next video from R2
      const nextVideo = await r2Manager.getNextVideo();
      
      if (!nextVideo) {
        console.log('❌ No videos available in R2 bucket to upload.');
        return;
      }

      console.log(`\n🎬 Next video to upload: ${nextVideo.Key}`);
      console.log(`   Size: ${(nextVideo.Size / 1024 / 1024).toFixed(2)} MB\n`);

      // Check account sessions
      const { accountsWithSessions, accountsNeedingLogin } = await this.checkAccountSessions();

      // Get all accounts that have sessions (already logged in)
      const availableAccounts = [...accountsWithSessions];
      
      if (availableAccounts.length === 0) {
        console.log('\n❌ No accounts with valid sessions available!');
        console.log('Please run the login script first to create sessions.');
        return;
      }

      // Select first available account (round-robin could be implemented)
      const targetAccount = availableAccounts[0];
      
      console.log(`\n🎯 Target account: ${targetAccount}`);

      // Download video from R2
      console.log('\n⬇️  Downloading video from R2...');
      const localVideoPath = await r2Manager.downloadVideo(nextVideo.Key);
      
      // Generate caption
      const caption = this.generateCaption(nextVideo.Key);
      console.log(`📝 Caption: ${caption}`);

      // Upload to Instagram
      const result = await this.uploadToAccount(
        targetAccount, 
        localVideoPath, 
        nextVideo.Key, 
        caption
      );

      // Delete from R2 after successful upload
      console.log('\n🗑️  Deleting video from R2 bucket...');
      await r2Manager.deleteVideo(nextVideo.Key);

      // Clean up local temp file
      console.log('\n🧹 Cleaning up temp files...');
      await fs.remove(localVideoPath);

      console.log('\n========================================');
      console.log('   Upload Complete!');
      console.log('========================================');
      console.log(`📹 Video: ${nextVideo.Key}`);
      console.log(`👤 Account: ${targetAccount}`);
      console.log(`🔗 Media ID: ${result.media.id}`);
      console.log('========================================\n');

    } catch (error) {
      console.error('\n❌ Upload failed:', error.message);
      process.exit(1);
    }
  }

  /**
   * Generate a caption for the video
   */
  generateCaption(videoKey) {
    const videoName = path.basename(videoKey, path.extname(videoKey));
    const timestamp = new Date().toLocaleString();
    
    return `${uploadSettings.defaultCaption}\n\n📹 Video: ${videoName}\n⏰ Uploaded: ${timestamp}\n\n#instagrammers #instagram #love #follow #photooftheday #like #picoftheday #instadaily #beautiful #happy #cute #tbt #nature #like4like #instamood #followme #fitness #igers #food #beautiful`;
  }
}

// Run the uploader
const uploader = new ReelUploader();
uploader.run().catch(console.error);
