'use strict';

const persona = require('./persona');

function numberFromEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) ? value : fallback;
}

/**
 * 全项目统一的 AI 配置。
 * 更换 Base URL、模型、采样参数、人设、历史长度或限流，只改这里和 .env。
 */
module.exports = {
  server: {
    host: process.env.HOST || '127.0.0.1',
    port: numberFromEnv('PORT', 3000),
  },

  database: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: numberFromEnv('DB_PORT', 3306),
    name: process.env.DB_NAME || 'zhenhuan_chat',
    user: process.env.DB_USER || 'zhenhuan_app',
    password: process.env.DB_PASSWORD || '',
    connectionLimit: numberFromEnv('DB_CONNECTION_LIMIT', 10),
  },

  auth: {
    cookieName: process.env.AUTH_COOKIE_NAME || 'zhenhuan_session',
    sessionTtlHours: numberFromEnv('SESSION_TTL_HOURS', 24 * 7),
    secureCookie: process.env.COOKIE_SECURE === 'true',
    loginRateLimitPerMinute: numberFromEnv('LOGIN_RATE_LIMIT_PER_MINUTE', 10),
  },

  qwen: {
    // 只保存环境变量名，真实密钥只从 process.env 读取。
    apiKeyEnv: 'QWEN_API_KEY',
    baseUrl: (process.env.QWEN_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1').replace(/\/+$/, ''),
    chatPath: '/chat/completions',
    model: process.env.QWEN_MODEL || 'qwen-plus',
    temperature: numberFromEnv('QWEN_TEMPERATURE', 0.85),
    topP: numberFromEnv('QWEN_TOP_P', 0.9),
    maxTokens: numberFromEnv('QWEN_MAX_TOKENS', 512),
    timeoutMs: numberFromEnv('QWEN_TIMEOUT_MS', 60000),
  },

  persona: {
    id: persona.id,
    name: persona.name,
    version: persona.version,
    systemPrompt: persona.systemPrompt,
  },

  chat: {
    maxInputChars: 1200,
    maxHistoryMessages: 20,
    maxHistoryLoad: 500,
    initialGreeting: '你好',
    rateLimitPerMinute: 20,
    requestBodyLimitBytes: 32 * 1024,
  },
};
