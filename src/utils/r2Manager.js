const { S3Client, ListObjectsV2Command, GetObjectCommand } = require('@aws-sdk/client-s3');
const fs = require('fs-extra');
const path = require('path');
const { r2Config, TEMP_DIR } = require('../config/config');

class R2Manager {
  constructor() {
    this.client = new S3Client({
      region: 'auto',
      endpoint: r2Config.endpoint_url,
      credentials: {
        accessKeyId: r2Config.aws_access_key_id,
        secretAccessKey: r2Config.aws_secret_access_key
      }
    });
    
    this.bucketName = r2Config.bucket_name;
  }

  /**
   * List all video files in the R2 bucket
   */
  async listVideos() {
    try {
      const command = new ListObjectsV2Command({
        Bucket: this.bucketName
      });
      
      const response = await this.client.send(command);
      
      if (!response.Contents || response.Contents.length === 0) {
        console.log('No files found in R2 bucket');
        return [];
      }

      // Filter for video files only
      const videoExtensions = ['.mp4', '.mov', '.avi', '.mkv', '.webm'];
      const videos = response.Contents.filter(item => {
        const ext = path.extname(item.Key).toLowerCase();
        return videoExtensions.includes(ext);
      });

      console.log(`Found ${videos.length} video files in R2 bucket`);
      return videos;
    } catch (error) {
      console.error('Error listing videos from R2:', error.message);
      throw error;
    }
  }

  /**
   * Get the next video to upload (the oldest one not yet uploaded)
   */
  async getNextVideo() {
    try {
      const videos = await this.listVideos();
      
      if (videos.length === 0) {
        return null;
      }

      // Sort by last modified (oldest first)
      videos.sort((a, b) => a.LastModified - b.LastModified);
      
      return videos[0];
    } catch (error) {
      console.error('Error getting next video:', error.message);
      throw error;
    }
  }

  /**
   * Download a video from R2 bucket
   */
  async downloadVideo(key, customPath = null) {
    try {
      await fs.ensureDir(TEMP_DIR);
      
      const fileName = path.basename(key);
      const localPath = customPath || path.join(TEMP_DIR, fileName);
      
      console.log(`Downloading ${key} from R2 bucket...`);
      
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key
      });
      
      const response = await this.client.send(command);
      
      // Convert the stream to a buffer
      const chunks = [];
      for await (const chunk of response.Body) {
        chunks.push(chunk);
      }
      const buffer = Buffer.concat(chunks);
      
      // Save to local file
      await fs.writeFile(localPath, buffer);
      
      console.log(`Video downloaded successfully to: ${localPath}`);
      return localPath;
    } catch (error) {
      console.error('Error downloading video from R2:', error.message);
      throw error;
    }
  }

  /**
   * Get video metadata from R2
   */
  async getVideoMetadata(key) {
    try {
      const videos = await this.listVideos();
      const video = videos.find(v => v.Key === key);
      
      if (!video) {
        return null;
      }

      return {
        key: video.Key,
        size: video.Size,
        lastModified: video.LastModified
      };
    } catch (error) {
      console.error('Error getting video metadata:', error.message);
      throw error;
    }
  }

  /**
   * Delete video from R2 bucket after successful upload
   */
  async deleteVideo(key) {
    try {
      const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
      
      const command = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: key
      });
      
      await this.client.send(command);
      console.log(`Video ${key} deleted from R2 bucket after successful upload`);
    } catch (error) {
      console.error('Error deleting video from R2:', error.message);
      // Don't throw - upload was successful, deletion is optional
    }
  }

  /**
   * Get list of all video keys in bucket
   */
  async getVideoKeys() {
    const videos = await this.listVideos();
    return videos.map(v => v.Key);
  }
}

module.exports = new R2Manager();
