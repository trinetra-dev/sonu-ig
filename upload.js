
const { IgApiClient } = require('instagram-private-api');
const { S3Client, ListObjectsV2Command, GetObjectCommand } = require('@aws-sdk/client-s3');
const { promises: fs, createWriteStream } = require('fs');
const path = require('path');
const config = require('./config.json');

const sessionsDir = path.join(__dirname, 'sessions');
const uploadedLogPath = path.join(__dirname, config.uploaded_videos_log || 'uploaded.json');
const tempDir = path.join(__dirname, 'temp');

// Helper function to get a random item from an array
const getRandomItem = (arr) => arr[Math.floor(Math.random() * arr.length)];

async function loadUploadedLog() {
    try {
        const data = await fs.readFile(uploadedLogPath, 'utf8');
        return new Set(JSON.parse(data));
    } catch (error) {
        if (error.code === 'ENOENT') {
            return new Set(); // File doesn't exist, start with an empty set
        }
        throw error;
    }
}

async function saveUploadedLog(uploadedSet) {
    await fs.writeFile(uploadedLogPath, JSON.stringify(Array.from(uploadedSet)));
}

async function downloadFromR2(s3, bucket, key) {
    const tempFilePath = path.join(tempDir, path.basename(key));
    console.log(`Downloading ${key} from R2 to ${tempFilePath}...`);

    const { Body } = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));

    return new Promise((resolve, reject) => {
        const writer = createWriteStream(tempFilePath);
        Body.pipe(writer);
        writer.on('finish', () => resolve(tempFilePath));
        writer.on('error', reject);
    });
}

(async () => {
    try {
        await fs.mkdir(sessionsDir, { recursive: true });
        await fs.mkdir(tempDir, { recursive: true });

        // 1. Select a random Instagram session
        const sessionFiles = (await fs.readdir(sessionsDir)).filter(f => f.endsWith('.json'));
        if (sessionFiles.length === 0) {
            console.error('No session files found. Please run "npm run login" first.');
            return;
        }
        const randomSessionFile = getRandomItem(sessionFiles);
        const sessionPath = path.join(sessionsDir, randomSessionFile);
        const session = JSON.parse(await fs.readFile(sessionPath, 'utf8'));
        const username = path.basename(randomSessionFile, '.json');

        console.log(`Using account: ${username}`);

        // 2. Initialize Instagram client with the session
        const ig = new IgApiClient();
        ig.state.generateDevice(username);
        await ig.state.deserialize(session);
        console.log('Instagram client initialized with session.');

        // 3. Initialize S3 client for R2
        const s3 = new S3Client({
            region: 'auto',
            endpoint: config.r2_config.endpoint_url,
            credentials: {
                accessKeyId: config.r2_config.aws_access_key_id,
                secretAccessKey: config.r2_config.aws_secret_access_key,
            },
        });
        console.log('R2 client initialized.');

        // 4. List videos in R2 bucket
        const listCommand = new ListObjectsV2Command({ Bucket: config.r2_config.bucket_name });
        const { Contents } = await s3.send(listCommand);
        const videoKeys = Contents
            .map(obj => obj.Key)
            .filter(key => /\.(mp4|mov)$/i.test(key)); // Filter for video files
        
        if (videoKeys.length === 0) {
            console.log('No videos found in the R2 bucket.');
            return;
        }

        // 5. Find a video that hasn't been uploaded yet
        const uploadedVideos = await loadUploadedLog();
        const videoToUploadKey = videoKeys.find(key => !uploadedVideos.has(key));

        if (!videoToUploadKey) {
            console.log('All videos from the bucket have already been uploaded.');
            return;
        }
        console.log(`Selected video to upload: ${videoToUploadKey}`);

        // 6. Download the video from R2
        const videoPath = await downloadFromR2(s3, config.r2_config.bucket_name, videoToUploadKey);

        // 7. Upload to Instagram as a Reel
        console.log('Uploading to Instagram as a Reel...');
        const publishResult = await ig.publish.video({
            video: await fs.readFile(videoPath),
            // A cover image is required for reels. This will generate one from the video.
            coverImage: await fs.readFile(videoPath), // This is not ideal, but the library can use it to generate a cover
            // You can add a caption
            caption: 'Check out this awesome reel!',
            // It's required to select a media aspect ratio
            mediaAspectRatio: '9:16', 
        });

        if (publishResult.status === 'ok') {
            console.log('Reel uploaded successfully!');
            // 8. Log the uploaded video
            uploadedVideos.add(videoToUploadKey);
            await saveUploadedLog(uploadedVideos);
            console.log(`Added ${videoToUploadKey} to the uploaded log.`);
        } else {
            console.error('Failed to upload Reel.', publishResult);
        }

        // 9. Clean up the temporary file
        await fs.unlink(videoPath);
        console.log(`Cleaned up temporary file: ${videoPath}`);

    } catch (error) {
        console.error('An unexpected error occurred during the upload process:', error);
    }
})();
