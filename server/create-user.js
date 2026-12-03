'use strict';

const { loadDotEnv } = require('./env');
loadDotEnv();

const db = require('./db');
const { hashPassword } = require('./passwords');

function printUsage() {
  console.log('Usage: npm run user:create -- <username> <password> [displayName]');
  console.log('Example: npm run user:create -- huanfen StrongPass123 "甄嬛迷"');
}

async function main() {
  const [username, password, ...displayParts] = process.argv.slice(2);

  if (!username || !password) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  if (!/^[A-Za-z0-9_]{3,32}$/.test(username)) {
    throw new Error('username must be 3-32 letters, digits or underscores.');
  }
  if (password.length < 8 || password.length > 128) {
    throw new Error('password must be 8-128 characters.');
  }

  const displayName = (displayParts.join(' ').trim() || username).slice(0, 64);
  const passwordHash = await hashPassword(password);

  try {
    await db.execute(
      `INSERT INTO users (username, password_hash, display_name)
       VALUES (?, ?, ?)`,
      [username, passwordHash, displayName],
    );
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new Error(`username already exists: ${username}`);
    }
    throw error;
  }

  console.log(`User created: ${username} (${displayName})`);
  console.log('The password was stored as a scrypt hash.');
}

main()
  .catch((error) => {
    console.error(`Create user failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.close().catch(() => {});
  });
