'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mysql = require('mysql2/promise');
const mysqlBase = require('mysql2');
const {
  ROOT,
  ENV_PATH,
  loadDotEnv,
  upsertEnvValues,
} = require('./env');
const { hashPassword } = require('./passwords');

loadDotEnv();

function requiredIdentifier(name, value) {
  if (!/^[A-Za-z0-9_]{1,64}$/.test(value)) {
    throw new Error(`${name} may only contain letters, digits and underscores.`);
  }
  return value;
}

async function main() {
  const adminUser = process.env.MYSQL_ADMIN_USER || 'root';
  const adminPassword = process.env.MYSQL_ADMIN_PASSWORD || '';
  if (!adminPassword) {
    throw new Error(
      'MYSQL_ADMIN_PASSWORD is required. Set it in the terminal for this one command only.',
    );
  }

  const host = process.env.DB_HOST || '127.0.0.1';
  const port = Number(process.env.DB_PORT || 3306);
  const dbName = requiredIdentifier('DB_NAME', process.env.DB_NAME || 'zhenhuan_chat');
  const appUser = requiredIdentifier('DB_USER', process.env.DB_USER || 'zhenhuan_app');
  const existingPassword = (process.env.DB_PASSWORD || '').trim();
  const appPassword = existingPassword || crypto.randomBytes(32).toString('base64url');

  let admin;
  let dbAdmin;
  let appConnection;

  try {
    admin = await mysql.createConnection({
      host,
      port,
      user: adminUser,
      password: adminPassword,
      multipleStatements: true,
      charset: 'utf8mb4',
      // Local development only. Use TLS and remove this in production.
      allowPublicKeyRetrieval: true,
    });

    await admin.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\`
       CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );

    for (const accountHost of ['localhost', '127.0.0.1']) {
      const account = `'${appUser}'@'${accountHost}'`;
      await admin.query(
        `CREATE USER IF NOT EXISTS ${account} IDENTIFIED BY ${mysqlBase.escape(appPassword)}`,
      );
      await admin.query(
        `ALTER USER ${account} IDENTIFIED BY ${mysqlBase.escape(appPassword)}`,
      );
      await admin.query(
        `GRANT SELECT, INSERT, UPDATE, DELETE ON \`${dbName}\`.* TO ${account}`,
      );
    }

    await admin.query('FLUSH PRIVILEGES');

    dbAdmin = await mysql.createConnection({
      host,
      port,
      user: adminUser,
      password: adminPassword,
      database: dbName,
      multipleStatements: true,
      charset: 'utf8mb4',
      allowPublicKeyRetrieval: true,
    });

    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    await dbAdmin.query(schema);

    const rootPasswordHash = await hashPassword('123456');
    await dbAdmin.execute(
      `INSERT IGNORE INTO users (username, password_hash, display_name)
       VALUES (?, ?, ?)`,
      ['root', rootPasswordHash, 'root'],
    );

    appConnection = await mysql.createConnection({
      host,
      port,
      user: appUser,
      password: appPassword,
      database: dbName,
      charset: 'utf8mb4',
      allowPublicKeyRetrieval: true,
    });
    await appConnection.query('SELECT 1');

    upsertEnvValues({
      DB_HOST: host,
      DB_PORT: String(port),
      DB_NAME: dbName,
      DB_USER: appUser,
      DB_PASSWORD: appPassword,
    });

    console.log('Database setup complete.');
    console.log(`Database: ${dbName}`);
    console.log(`App user: ${appUser} (SELECT/INSERT/UPDATE/DELETE only)`);
    console.log('Default app login: root / 123456');
    console.log(`DB connection values written to: ${ENV_PATH}`);
    console.log('No admin MySQL password was written to disk.');
  } finally {
    await appConnection?.end().catch(() => {});
    await dbAdmin?.end().catch(() => {});
    await admin?.end().catch(() => {});
  }
}

main().catch((error) => {
  console.error(`Database setup failed: ${error.message}`);
  process.exitCode = 1;
});
