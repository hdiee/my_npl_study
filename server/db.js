'use strict';

const mysql = require('mysql2/promise');
const config = require('./config');

let pool = null;

function getPool() {
  if (pool) return pool;

  if (!config.database.password) {
    throw new Error('DB_PASSWORD is not configured. Run: npm run db:setup');
  }

  pool = mysql.createPool({
    host: config.database.host,
    port: config.database.port,
    user: config.database.user,
    password: config.database.password,
    database: config.database.name,
    waitForConnections: true,
    connectionLimit: config.database.connectionLimit,
    queueLimit: 0,
    charset: 'utf8mb4',
    timezone: 'local',
    // Local development only. Use TLS and remove this in production.
    allowPublicKeyRetrieval: true,
  });

  return pool;
}

async function execute(sql, params = []) {
  const [rows] = await getPool().execute(sql, params);
  return rows;
}

async function query(sql, params = []) {
  const [rows] = await getPool().query(sql, params);
  return rows;
}

async function withTransaction(callback) {
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      // Keep the original database error.
    }
    throw error;
  } finally {
    connection.release();
  }
}

async function ping() {
  await getPool().query('SELECT 1');
  return true;
}

async function close() {
  if (!pool) return;
  const current = pool;
  pool = null;
  await current.end();
}

module.exports = {
  getPool,
  execute,
  query,
  withTransaction,
  ping,
  close,
};
