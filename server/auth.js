'use strict';

const crypto = require('crypto');
const config = require('./config');
const db = require('./db');

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function parseCookies(header) {
  const cookies = {};
  if (!header) return cookies;

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 1) continue;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }

  return cookies;
}

function getSessionToken(req) {
  const cookies = parseCookies(req.headers.cookie);
  return cookies[config.auth.cookieName] || '';
}

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(
    Date.now() + config.auth.sessionTtlHours * 60 * 60 * 1000,
  );

  await db.execute(
    `INSERT INTO auth_sessions (user_id, token_hash, expires_at)
     VALUES (?, ?, ?)`,
    [userId, hashToken(token), expiresAt],
  );

  return { token, expiresAt };
}

function setSessionCookie(res, session) {
  const maxAge = Math.max(
    0,
    Math.floor((session.expiresAt.getTime() - Date.now()) / 1000),
  );
  const secure = config.auth.secureCookie ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${config.auth.cookieName}=${encodeURIComponent(session.token)}; Max-Age=${maxAge}; Path=/; HttpOnly; SameSite=Strict${secure}`,
  );
}

function clearSessionCookie(res) {
  const secure = config.auth.secureCookie ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${config.auth.cookieName}=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict${secure}`,
  );
}

async function getCurrentUser(req) {
  const token = getSessionToken(req);
  if (!token) return null;

  const rows = await db.execute(
    `SELECT u.id, u.username, u.display_name, u.last_login_at
     FROM auth_sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?
       AND s.expires_at > NOW(3)
     LIMIT 1`,
    [hashToken(token)],
  );

  const row = rows[0];
  if (!row) return null;

  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name || row.username,
  };
}

async function destroyCurrentSession(req) {
  const token = getSessionToken(req);
  if (!token) return;
  await db.execute('DELETE FROM auth_sessions WHERE token_hash = ?', [hashToken(token)]);
}

async function cleanupExpiredSessions() {
  await db.execute('DELETE FROM auth_sessions WHERE expires_at < NOW(3)');
}

module.exports = {
  createSession,
  setSessionCookie,
  clearSessionCookie,
  getCurrentUser,
  destroyCurrentSession,
  cleanupExpiredSessions,
};
