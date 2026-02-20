const { IgApiClient } = require('@instagram-private/api');
const fs = require('fs-extra');
const path = require('path');
const { SESSION_DIR, INSTA_PASSWORD } = require('../config/config');

class InstagramHandler {
  constructor() {
    this.sessions = new Map();
  }

  /**
   * Get or create session for an Instagram account
   */
  async getSession(username) {
    // Check if we already have a session in memory
    if (this.sessions.has(username)) {
      const session = this.sessions.get(username);
      try {
        // Verify session is still valid
        await session.account.currentUser();
        console.log(`[${username}] Session restored from memory`);
        return session;
      } catch (error) {
        console.log(`[${username}] Session expired, need to relogin`);
        this.sessions.delete(username);
      }
    }

    // Try to load session from file
    const sessionFile = path.join(SESSION_DIR, `${username}.json`);
    const ig = new IgApiClient();

    // Generate device ID if not exists
    ig.state.generateDevice(username);

    if (await fs.pathExists(sessionFile)) {
      console.log(`[${username}] Loading session from file...`);
      try {
        const sessionData = await fs.readJson(sessionFile);
        await ig.state.deserialize(sessionData);
        
        // Verify session works
        await ig.account.currentUser();
        console.log(`[${username}] Session loaded and verified`);
        
        this.sessions.set(username, ig);
        return ig;
      } catch (error) {
        console.log(`[${username}] Session file invalid, need to login`);
      }
    }

    // Login and create new session
    console.log(`[${username}] Logging in to Instagram...`);
    return await this.login(username, ig, sessionFile);
  }

  /**
   * Login to Instagram and save session
   */
  async login(username, ig, sessionFile) {
    try {
      // Perform login
      await ig.account.login(username, INSTA_PASSWORD);
      
      console.log(`[${username}] Login successful!`);
      
      // Save session to file
      await fs.ensureDir(SESSION_DIR);
      const serialized = await ig.state.serialize();
      await fs.writeJson(sessionFile, serialized);
      console.log(`[${username}] Session saved to ${sessionFile}`);
      
      // Store in memory
      this.sessions.set(username, ig);
      
      return ig;
    } catch (error) {
      console.error(`[${username}] Login failed:`, error.message);
      throw error;
    }
  }

  /**
   * Upload a reel/video to Instagram
   */
  async uploadReel(username, videoPath, caption = '') {
    const ig = await this.getSession(username);
    
    try {
      console.log(`[${username}] Preparing to upload reel...`);
      
      // Read video file
      const videoBuffer = await fs.readFile(videoPath);
      
      // Upload the video as a reel
      const mediaInfo = await ig.publish.reel({
        videoBuffer,
        caption: caption,
        coverImage: await this.extractCoverFrame(videoPath),
      });
      
      console.log(`[${username}] Reel uploaded successfully!`);
      console.log(`[${username}] Media ID: ${mediaInfo.media.id}`);
      
      return mediaInfo;
    } catch (error) {
      console.error(`[${username}] Upload failed:`, error.message);
      throw error;
    }
  }

  /**
   * Extract cover frame from video (placeholder - would need ffmpeg in production)
   * For now, we'll use a simple approach
   */
  async extractCoverFrame(videoPath) {
    // In a real implementation, you'd use ffmpeg to extract a frame
    // For now, we'll create a placeholder
    // This would require additional dependencies like fluent-ffmpeg
    
    // Return null - Instagram will generate one automatically
    return null;
  }

  /**
   * Upload video as story (alternative to reel)
   */
  async uploadStory(username, videoPath, caption = '') {
    const ig = await this.getSession(username);
    
    try {
      console.log(`[${username}] Uploading story video...`);
      
      const videoBuffer = await fs.readFile(videoPath);
      
      const mediaInfo = await ig.publish.story({
        video: videoBuffer,
        caption: caption
      });
      
      console.log(`[${username}] Story uploaded successfully!`);
      
      return mediaInfo;
    } catch (error) {
      console.error(`[${username}] Story upload failed:`, error.message);
      throw error;
    }
  }

  /**
   * Upload video as feed post (alternative)
   */
  async uploadFeed(username, videoPath, caption = '') {
    const ig = await this.getSession(username);
    
    try {
      console.log(`[${username}] Uploading video as feed post...`);
      
      const videoBuffer = await fs.readFile(videoPath);
      
      const mediaInfo = await ig.publish.video({
        videoBuffer,
        caption: caption,
        coverImage: await this.extractCoverFrame(videoPath),
      });
      
      console.log(`[${username}] Video uploaded as feed post successfully!`);
      
      return mediaInfo;
    } catch (error) {
      console.error(`[${username}] Feed upload failed:`, error.message);
      throw error;
    }
  }

  /**
   * Check if session exists for an account
   */
  async hasSession(username) {
    const sessionFile = path.join(SESSION_DIR, `${username}.json`);
    return await fs.pathExists(sessionFile);
  }

  /**
   * Delete session for an account
   */
  async deleteSession(username) {
    const sessionFile = path.join(SESSION_DIR, `${username}.json`);
    if (await fs.pathExists(sessionFile)) {
      await fs.remove(sessionFile);
      console.log(`[${username}] Session file deleted`);
    }
    this.sessions.delete(username);
  }

  /**
   * Get all saved sessions
   */
  async getAllSessions() {
    await fs.ensureDir(SESSION_DIR);
    const files = await fs.readdir(SESSION_DIR);
    return files.filter(f => f.endsWith('.json')).map(f => f.replace('.json', ''));
  }
}

module.exports = new InstagramHandler();
