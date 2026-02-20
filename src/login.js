require('dotenv').config();
const fs = require('fs-extra');
const path = require('path');
const { IgApiClient } = require('@instagram-private/api');
const { instaAccounts, INSTA_PASSWORD, SESSION_DIR } = require('./config/config');

class AccountManager {
  constructor() {
    this.ig = new IgApiClient();
  }

  /**
   * Login to a single Instagram account
   */
  async loginAccount(username) {
    const ig = new IgApiClient();
    ig.state.generateDevice(username);

    console.log(`\n🔐 Logging in to ${username}...`);
    
    try {
      await ig.account.login(username, INSTA_PASSWORD);
      console.log(`✅ ${username} - Login successful!`);

      // Save session
      await fs.ensureDir(SESSION_DIR);
      const serialized = await ig.state.serialize();
      const sessionFile = path.join(SESSION_DIR, `${username}.json`);
      await fs.writeJson(sessionFile, serialized);
      console.log(`💾 Session saved to ${sessionFile}`);

      return { success: true, username };
    } catch (error) {
      console.error(`❌ ${username} - Login failed:`, error.message);
      return { success: false, username, error: error.message };
    }
  }

  /**
   * Login to all configured accounts
   */
  async loginAllAccounts() {
    console.log('========================================');
    console.log('   Instagram Account Login');
    console.log('========================================\n');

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

    console.log(`Total accounts to login: ${instaAccounts.length}\n`);

    const results = [];
    for (const username of instaAccounts) {
      const result = await this.loginAccount(username);
      results.push(result);

      // Delay between accounts to avoid rate limiting
      if (instaAccounts.indexOf(username) < instaAccounts.length - 1) {
        console.log('⏳ Waiting before next account...');
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }

    // Summary
    console.log('\n========================================');
    console.log('   Login Summary');
    console.log('========================================');
    
    const successful = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);

    console.log(`✅ Successful: ${successful.length}`);
    successful.forEach(r => console.log(`   - ${r.username}`));

    if (failed.length > 0) {
      console.log(`\n❌ Failed: ${failed.length}`);
      failed.forEach(r => console.log(`   - ${r.username}: ${r.error}`));
    }

    console.log('========================================\n');
  }

  /**
   * Show current session status
   */
  async showStatus() {
    console.log('========================================');
    console.log('   Account Session Status');
    console.log('========================================\n');

    await fs.ensureDir(SESSION_DIR);
    const files = await fs.readdir(SESSION_DIR);
    const sessions = files.filter(f => f.endsWith('.json')).map(f => f.replace('.json', ''));

    console.log(`Saved sessions: ${sessions.length}`);
    if (sessions.length > 0) {
      sessions.forEach(s => console.log(`  ✅ ${s}`));
    } else {
      console.log('No sessions found. Run login first.');
    }

    console.log(`\nConfigured accounts: ${instaAccounts.length}`);
    instaAccounts.forEach(a => {
      const hasSession = sessions.includes(a);
      console.log(`  ${hasSession ? '✅' : '❌'} ${a}`);
    });

    console.log('\n========================================\n');
  }

  /**
   * Delete session for an account
   */
  async deleteSession(username) {
    const sessionFile = path.join(SESSION_DIR, `${username}.json`);
    
    if (await fs.pathExists(sessionFile)) {
      await fs.remove(sessionFile);
      console.log(`✅ Session deleted for ${username}`);
    } else {
      console.log(`❌ No session found for ${username}`);
    }
  }

  /**
   * Delete all sessions
   */
  async deleteAllSessions() {
    console.log('🗑️  Deleting all sessions...');
    await fs.ensureDir(SESSION_DIR);
    const files = await fs.readdir(SESSION_DIR);
    
    for (const file of files) {
      if (file.endsWith('.json')) {
        await fs.remove(path.join(SESSION_DIR, file));
      }
    }
    
    console.log('✅ All sessions deleted');
  }
}

// Parse command line arguments
const args = process.argv.slice(2);
const command = args[0] || 'status';

const manager = new AccountManager();

switch (command) {
  case 'login':
    manager.loginAllAccounts();
    break;
  case 'status':
    manager.showStatus();
    break;
  case 'delete':
    if (args[1]) {
      manager.deleteSession(args[1]);
    } else {
      console.log('Usage: node src/login.js delete <username>');
    }
    break;
  case 'delete-all':
    manager.deleteAllSessions();
    break;
  default:
    console.log('Usage:');
    console.log('  node src/login.js login      - Login to all accounts');
    console.log('  node src/login.js status     - Show session status');
    console.log('  node src/login.js delete <username> - Delete session');
    console.log('  node src/login.js delete-all - Delete all sessions');
}
