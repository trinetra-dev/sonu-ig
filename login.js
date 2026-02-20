
const { IgApiClient } = require('instagram-private-api');
const { promises: fs } = require('fs');
const path = require('path');
const inquirer = require('inquirer');
const config = require('./config.json');

const sessionsDir = path.join(__dirname, 'sessions');

async function saveSession(username, data) {
  const sessionPath = path.join(sessionsDir, `${username}.json`);
  await fs.writeFile(sessionPath, JSON.stringify(data));
  console.log(`[${username}] Session saved.`);
}

async function loadSession(username) {
    const sessionPath = path.join(sessionsDir, `${username}.json`);
    try {
        const data = await fs.readFile(sessionPath, 'utf8');
        console.log(`[${username}] Session loaded.`);
        return JSON.parse(data);
    } catch (error) {
        if (error.code === 'ENOENT') {
            console.log(`[${username}] No existing session found.`);
        }
        return null;
    }
}


async function login(account) {
  const { username, password } = account;
  const ig = new IgApiClient();

  console.log(`[${username}] Attempting to log in...`);

  // You must generate device id's before login.
  // Id's generated based on seed
  ig.state.generateDevice(username);

  // This function is executed when instagram wants you to solve a challenge
  ig.challenge.auto(true);

  const session = await loadSession(username);
  if (session) {
      ig.state.deviceString = session.deviceString;
      ig.state.deviceId = session.deviceId;
      ig.state.uuid = session.uuid;
      ig.state.phoneId = session.phoneId;
      ig.state.adid = session.adid;
      ig.state.build = session.build;
      await ig.state.deserializeCookieJar(session.cookies);
      console.log(`[${username}] Logged in using session.`);
      return; // Already logged in
  }


  try {
    const loggedInUser = await ig.account.login(username, password);
    console.log(`[${username}] Logged in successfully as ${loggedInUser.username}.`);

    const sessionData = {
        cookies: await ig.state.serializeCookieJar(),
        deviceString: ig.state.deviceString,
        deviceId: ig.state.deviceId,
        uuid: ig.state.uuid,
        phoneId: ig.state.phoneId,
        adid: ig.state.adid,
        build: ig.state.build,
    };
    await saveSession(username, sessionData);

  } catch (e) {
    if (
      e instanceof IgApiClient.IgCheckpointError ||
      e.response && e.response.body && e.response.body.message === 'checkpoint_required'
    ) {
      console.log(`[${username}] Checkpoint challenge required.`);
      await ig.challenge.auto(true); // Requesting the challenge flow automatically
      const { code } = await inquirer.prompt([
        {
          type: 'input',
          name: 'code',
          message: `[${username}] Enter the 6-digit code sent to your email or phone:`,
        },
      ]);
      await ig.challenge.sendSecurityCode(code);
      console.log(`[${username}] Logged in successfully after challenge.`);
    } else if (e instanceof IgApiClient.IgLoginTwoFactorRequiredError) {
        const twoFactorIdentifier = e.response.body.two_factor_info.two_factor_identifier;
        const { code } = await inquirer.prompt([
            {
                type: 'input',
                name: 'code',
                message: `[${username}] Enter 2FA code:`,
            },
        ]);
        await ig.account.twoFactorLogin({
            username,
            verificationCode: code,
            twoFactorIdentifier,
            verificationMethod: '1', // Default method: 1 for authenticator app
            trustThisDevice: '1',
        });
        console.log(`[${username}] Logged in successfully with 2FA.`);
    } else {
      console.error(`[${username}] Login failed!`, e.message);
      // console.log(e.response.body); // For debugging
    }
    const sessionData = {
        cookies: await ig.state.serializeCookieJar(),
        deviceString: ig.state.deviceString,
        deviceId: ig.state.deviceId,
        uuid: ig.state.uuid,
        phoneId: ig.state.phoneId,
        adid: ig.state.adid,
        build: ig.state.build,
    };
    await saveSession(username, sessionData);
  }
}

(async () => {
  try {
    await fs.mkdir(sessionsDir, { recursive: true });
    console.log('Sessions directory created/ensured.');

    for (const account of config.instagram_accounts) {
      await login(account);
    }

    console.log('All accounts have been processed.');
  } catch (error) {
    console.error('An unexpected error occurred:', error);
  }
})();
