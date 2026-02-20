# Instagram Reel Uploader from R2 Bucket

This project contains a set of Node.js scripts to automate uploading videos as Reels to multiple Instagram accounts from a Cloudflare R2 bucket.

## Features

- **Multi-Account Support**: Log in to and manage multiple Instagram accounts.
- **Session Management**: Saves login sessions to avoid logging in for every run. Handles 2FA and checkpoint challenges.
- **R2 Bucket Integration**: Lists videos from a specified Cloudflare R2 bucket.
- **Automated Uploading**: Uploads one video per run as a Reel.
- **Upload Tracking**: Keeps a log of uploaded videos to prevent duplicates.

## Prerequisites

- [Node.js](https://nodejs.org/) (v14 or higher recommended)

## Setup

1.  **Get the code**:
    Clone this repository or download the files to a directory on your computer.

2.  **Install Dependencies**:
    Open a terminal in the project directory and run:
    ```bash
    npm install
    ```
    *If you encounter a permission error (`EPERM`), you may need to run this command in a terminal with administrator/root privileges.*

3.  **Configure the application**:
    - Rename `config.json.example` to `config.json`.
    - Open `config.json` and fill in the details:
        - `instagram_accounts`: Add the `username` and `password` for each Instagram account you want to use.
        - `r2_config`: The R2 bucket details have been pre-filled from your request. Ensure they are correct.

    Your `config.json` should look like this:
    ```json
    {
      "instagram_accounts": [
        {
          "username": "your_insta_username_1",
          "password": "your_insta_password_1"
        },
        {
          "username": "your_insta_username_2",
          "password": "your_insta_password_2"
        }
      ],
      "r2_config": {
        "endpoint_url": "https://<your_r2_endpoint>",
        "aws_access_key_id": "<your_r2_access_key>",
        "aws_secret_access_key": "<your_r2_secret_key>",
        "bucket_name": "<your_r2_bucket_name>"
      },
      "uploaded_videos_log": "./uploaded.json"
    }
    ```

## Usage

There are two main scripts to run.

### 1. Login (`npm run login`)

First, you must log in to your Instagram accounts to create session files. This script will attempt to log in to every account listed in your `config.json`.

```bash
npm run login
```

- If you have Two-Factor Authentication (2FA) or a security checkpoint enabled, the script will prompt you to enter the security code in the terminal.
- Successful logins will create session files in a new `sessions/` directory. You only need to run this script once, or whenever your sessions expire (usually after a long time).

### 2. Upload (`npm run upload`)

This script uploads one video per run. It will:
- Randomly select one of your Instagram accounts.
- Pick a video from your R2 bucket that has not been uploaded before.
- Upload the video as a Reel.

```bash
npm run upload
```

You can run this command manually whenever you want to upload a new Reel.

### Automation

To run the upload script automatically, you can set up a scheduled task.

- **On Linux/macOS**: Use `cron`. Edit your crontab with `crontab -e` and add a line like this to run the script every hour:
  ```
  0 * * * * cd /path/to/your/project && /usr/bin/npm run upload >> /path/to/your/project/upload.log 2>&1
  ```
- **On Windows**: Use **Task Scheduler**. Create a new task that runs `npm` with the `upload` argument at your desired interval.

---
*Disclaimer: This script uses the private, internal Instagram API. Use it at your own risk. Automating account actions can be against Instagram's Terms of Service.*
