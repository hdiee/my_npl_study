'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');

const { loadDotEnv } = require('./server/env');
loadDotEnv(path.join(__dirname, '.env'));

const config = require('./server/config');
const qwen = require('./server/qwen');
const db = require('./server/db');
const auth = require('./server/auth');
const chatStore = require('./server/chat-store');
const { verifyPassword } = require('./server/passwords');

const ROOT = __dirname;
const STATIC_FILES = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/styles.css', 'styles.css'],
  ['/app.js', 'app.js'],
]);
const STATIC_IMAGE_PATTERN = /^\/(?:assets|screenshots)\/[A-Za-z0-9._-]+\.(?:png|jpe?g|webp|gif|svg)$/i;
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

const rateBuckets = new Map();

function applyBaseHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
}

function sendJson(res, statusCode, payload) {
  if (res.writableEnded) return;
  applyBaseHeaders(res);
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendText(res, statusCode, text) {
  if (res.writableEnded) return;
  applyBaseHeaders(res);
  res.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(text);
}

function serveStatic(res, pathname) {
  let relative = STATIC_FILES.get(pathname);
  if (!relative && STATIC_IMAGE_PATTERN.test(pathname)) {
    relative = pathname.slice(1);
  }
  if (!relative) return false;

  const filePath = path.resolve(ROOT, relative);
  if (!filePath.startsWith(ROOT + path.sep)) return false;

  let content;
  try {
    content = fs.readFileSync(filePath);
  } catch {
    return false;
  }

  const extension = path.extname(filePath).toLowerCase();
  applyBaseHeaders(res);
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[extension] || 'application/octet-stream',
    'Content-Length': content.length,
    'Cache-Control': 'no-cache',
  });
  res.end(content);
  return true;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let settled = false;
    const chunks = [];

    req.on('data', (chunk) => {
      if (settled) return;
      size += chunk.length;

      if (size > config.chat.requestBodyLimitBytes) {
        settled = true;
        const error = new Error('请求内容过大。');
        error.statusCode = 413;
        reject(error);
        req.resume();
        return;
      }

      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;

      if (chunks.length === 0) {
        const error = new Error('请求内容为空。');
        error.statusCode = 400;
        reject(error);
        return;
      }

      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        const error = new Error('请求内容不是有效的 JSON。');
        error.statusCode = 400;
        reject(error);
      }
    });

    req.on('error', (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });
}

function getClientIp(req) {
  return req.socket.remoteAddress || 'unknown';
}

function allowRate(key, limitPerMinute) {
  const now = Date.now();
  const windowStart = now - 60 * 1000;
  const bucket = rateBuckets.get(key) || [];
  const recent = bucket.filter((timestamp) => timestamp > windowStart);

  if (recent.length >= limitPerMinute) {
    rateBuckets.set(key, recent);
    return false;
  }

  recent.push(now);
  rateBuckets.set(key, recent);
  return true;
}

function writeSse(res, event, payload) {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
}

function publicAiError(error) {
  if (error?.status === 401 || error?.status === 403) {
    return 'AI 服务鉴权失败，请检查 API Key 是否正确。';
  }
  if (error?.code === 'AI_TIMEOUT') {
    return '甄嬛想了太久，请稍后再试。';
  }
  if (error?.code === 'AI_ABORTED') {
    return '本次回复已取消。';
  }
  return '甄嬛暂时无法回应，请稍后再试。';
}

async function handleLogin(req, res) {
  if (!allowRate(`login:${getClientIp(req)}`, config.auth.loginRateLimitPerMinute)) {
    sendJson(res, 429, { error: '登录尝试过于频繁，请稍后再试。' });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    sendJson(res, error.statusCode || 400, { error: error.message });
    return;
  }

  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!username || !password || username.length > 64 || password.length > 200) {
    sendJson(res, 400, { error: '请输入正确的账号和密码。' });
    return;
  }

  const rows = await db.execute(
    `SELECT id, username, display_name, password_hash
     FROM users
     WHERE username = ?
     LIMIT 1`,
    [username],
  );

  const user = rows[0];
  const valid = user ? await verifyPassword(password, user.password_hash) : false;

  if (!valid) {
    sendJson(res, 401, { error: '账号或密码不正确。' });
    return;
  }

  const session = await auth.createSession(user.id);
  auth.setSessionCookie(res, session);

  await db.execute(
    'UPDATE users SET last_login_at = NOW(3) WHERE id = ?',
    [user.id],
  );

  sendJson(res, 200, {
    ok: true,
    user: {
      id: user.id,
      username: user.username,
      displayName: user.display_name || user.username,
    },
  });
}

async function handleLogout(req, res) {
  await auth.destroyCurrentSession(req);
  auth.clearSessionCookie(res);
  sendJson(res, 200, { ok: true });
}

async function handleCurrentUser(req, res) {
  const user = await auth.getCurrentUser(req);
  if (!user) {
    sendJson(res, 401, { error: '登录状态已失效，请重新登录。' });
    return;
  }
  sendJson(res, 200, { ok: true, user });
}

async function handleChatHistory(req, res) {
  const user = await auth.getCurrentUser(req);
  if (!user) {
    sendJson(res, 401, { error: '登录状态已失效，请重新登录。' });
    return;
  }

  if (req.method === 'GET') {
    const history = await chatStore.getHistory(user.id);
    sendJson(res, 200, {
      ok: true,
      characterId: chatStore.CHARACTER_ID,
      ...history,
    });
    return;
  }

  if (req.method === 'DELETE') {
    const history = await chatStore.clearHistory(user.id);
    sendJson(res, 200, {
      ok: true,
      characterId: chatStore.CHARACTER_ID,
      ...history,
    });
    return;
  }

  res.setHeader('Allow', 'GET, DELETE');
  sendJson(res, 405, { error: 'Method Not Allowed' });
}

async function handleChatStream(req, res) {
  if (!allowRate(`chat:${getClientIp(req)}`, config.chat.rateLimitPerMinute)) {
    sendJson(res, 429, { error: '请求过于频繁，请稍后再试。' });
    return;
  }

  const user = await auth.getCurrentUser(req);
  if (!user) {
    sendJson(res, 401, { error: '登录状态已失效，请重新登录。' });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    sendJson(res, error.statusCode || 400, { error: error.message });
    return;
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    sendJson(res, 400, { error: '消息不能为空。' });
    return;
  }
  if (message.length > config.chat.maxInputChars) {
    sendJson(res, 400, { error: `消息不能超过 ${config.chat.maxInputChars} 个字符。` });
    return;
  }

  if (!qwen.isConfigured()) {
    sendJson(res, 503, {
      error: '服务器尚未配置 QWEN_API_KEY，请先在 .env 文件中填入 API Key。',
    });
    return;
  }

  let history;
  try {
    history = await chatStore.getContext(user.id);
  } catch (error) {
    console.error('[chat] failed to load history:', error.message);
    sendJson(res, 503, { error: '聊天记录暂时无法读取，请稍后再试。' });
    return;
  }

  const messages = [
    { role: 'system', content: config.persona.systemPrompt },
    ...history,
    { role: 'user', content: message },
  ];

  applyBaseHeaders(res);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();

  writeSse(res, 'meta', {
    model: config.qwen.model,
    personaVersion: config.persona.version,
  });

  const controller = new AbortController();
  let clientClosed = false;
  let streamedText = '';

  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
      controller.abort();
    }
  });

  try {
    const result = await qwen.streamChat({
      messages,
      signal: controller.signal,
      onDelta(delta) {
        streamedText += delta;
        writeSse(res, 'delta', { text: delta });
      },
    });

    if (!clientClosed && !res.writableEnded) {
      const finalText = (streamedText || result.text || '').trim();
      const saved = await chatStore.saveExchange(user.id, message, finalText);

      writeSse(res, 'done', {
        text: finalText,
        conversationId: saved.conversationId,
        userMessageId: saved.userMessageId,
        assistantMessageId: saved.assistantMessageId,
        usage: result.usage || null,
      });
      res.end();
    }
  } catch (error) {
    if (!clientClosed && !res.writableEnded) {
      writeSse(res, 'error', { error: publicAiError(error) });
      res.end();
    }

    if (error.code !== 'AI_ABORTED') {
      console.error(
        `[api/chat] code=${error.code || 'UNKNOWN'} status=${error.status || 500} message=${error.message}`,
      );
    }
  }
}

async function handleRequest(req, res) {
  let pathname;
  try {
    const requestUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    pathname = decodeURIComponent(requestUrl.pathname);
  } catch {
    sendJson(res, 400, { error: '无效的请求地址。' });
    return;
  }

  if (pathname === '/api/health') {
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      sendJson(res, 405, { error: 'Method Not Allowed' });
      return;
    }

    let database = 'down';
    try {
      await db.ping();
      database = 'up';
    } catch {
      // Health still returns a safe status without database error details.
    }

    sendJson(res, database === 'up' ? 200 : 503, {
      ok: database === 'up',
      database,
      ...qwen.getProviderInfo(),
      apiKeyEnv: config.qwen.apiKeyEnv,
    });
    return;
  }

  if (pathname === '/api/auth/login') {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, { error: 'Method Not Allowed' });
      return;
    }
    await handleLogin(req, res);
    return;
  }

  if (pathname === '/api/auth/logout') {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, { error: 'Method Not Allowed' });
      return;
    }
    await handleLogout(req, res);
    return;
  }

  if (pathname === '/api/auth/me') {
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      sendJson(res, 405, { error: 'Method Not Allowed' });
      return;
    }
    await handleCurrentUser(req, res);
    return;
  }

  if (pathname === '/api/chat/history') {
    await handleChatHistory(req, res);
    return;
  }

  if (pathname === '/api/chat/stream') {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, { error: 'Method Not Allowed' });
      return;
    }

    await handleChatStream(req, res);
    return;
  }

  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: 'API not found' });
    return;
  }

  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  if (serveStatic(res, pathname)) return;

  sendText(res, 404, 'Not Found');
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    console.error('[server] unhandled error:', error);
    if (!res.headersSent) {
      sendJson(res, 500, { error: '服务器内部错误。' });
    } else if (!res.writableEnded) {
      res.end();
    }
  });
});

const rateCleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, timestamps] of rateBuckets) {
    const recent = timestamps.filter((timestamp) => timestamp > now - 60 * 1000);
    if (recent.length === 0) rateBuckets.delete(key);
    else rateBuckets.set(key, recent);
  }
}, 5 * 60 * 1000);
rateCleanup.unref?.();

const sessionCleanup = setInterval(() => {
  auth.cleanupExpiredSessions().catch((error) => {
    console.error('[db] failed to clean expired sessions:', error.message);
  });
}, 60 * 60 * 1000);
sessionCleanup.unref?.();

server.listen(config.server.port, config.server.host, () => {
  console.log(`[server] http://localhost:${config.server.port}`);
  console.log(`[server] Qwen configured: ${qwen.isConfigured() ? 'yes' : 'no'}`);
  console.log(`[server] model: ${config.qwen.model}`);
  console.log(`[server] database: ${config.database.name}`);
});
