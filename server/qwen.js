'use strict';

const config = require('./config');

function createError(code, message, status = 500) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

function getApiKey() {
  const value = process.env[config.qwen.apiKeyEnv];
  return typeof value === 'string' ? value.trim() : '';
}

function isConfigured() {
  return Boolean(getApiKey());
}

function getProviderInfo() {
  return {
    provider: 'qwen',
    model: config.qwen.model,
    configured: isConfigured(),
    personaVersion: config.persona.version,
  };
}

/**
 * 调用千问的 OpenAI 兼容流式聊天接口。
 * 这里只负责请求、解析 SSE 和返回文本，不决定会话记忆。
 */
async function streamChat({ messages, signal, onDelta }) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw createError('AI_NOT_CONFIGURED', '服务器尚未配置 QWEN_API_KEY。', 503);
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, config.qwen.timeoutMs);

  const abortFromCaller = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', abortFromCaller, { once: true });
  }

  const url = `${config.qwen.baseUrl}${config.qwen.chatPath}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        model: config.qwen.model,
        messages,
        temperature: config.qwen.temperature,
        top_p: config.qwen.topP,
        max_tokens: config.qwen.maxTokens,
        stream: true,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const upstreamText = await response.text().catch(() => '');
      const error = createError(
        'AI_UPSTREAM_ERROR',
        response.status === 401 || response.status === 403
          ? 'AI 服务鉴权失败，请检查 API Key 是否正确。'
          : 'AI 服务暂时不可用，请稍后再试。',
        response.status,
      );
      error.upstreamStatus = response.status;
      error.upstreamBody = upstreamText.slice(0, 1200);
      throw error;
    }

    const contentType = response.headers.get('content-type') || '';

    // 少数兼容服务会忽略 stream 参数，直接返回普通 JSON。
    if (contentType.includes('application/json')) {
      const payload = await response.json();
      const text = payload?.choices?.[0]?.message?.content || '';
      if (!text.trim()) {
        throw createError('AI_EMPTY_RESPONSE', 'AI 返回了空内容。', 502);
      }
      if (typeof onDelta === 'function') onDelta(text);
      return { text, usage: payload.usage || null };
    }

    if (!response.body) {
      throw createError('AI_EMPTY_RESPONSE', 'AI 没有返回可读取的内容。', 502);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let fullText = '';
    let usage = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);

        for (const line of block.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;

          const data = trimmed.slice(5).trim();
          if (!data || data === '[DONE]') continue;

          let payload;
          try {
            payload = JSON.parse(data);
          } catch {
            continue;
          }

          const delta = payload?.choices?.[0]?.delta?.content;
          if (typeof delta === 'string' && delta.length > 0) {
            fullText += delta;
            if (typeof onDelta === 'function') onDelta(delta);
          }

          if (payload?.usage) usage = payload.usage;
        }

        boundary = buffer.indexOf('\n\n');
      }
    }

    buffer += decoder.decode();
    if (!fullText.trim()) {
      throw createError('AI_EMPTY_RESPONSE', 'AI 返回了空内容。', 502);
    }

    return { text: fullText, usage };
  } catch (error) {
    if (error.name === 'AbortError') {
      throw createError(
        timedOut ? 'AI_TIMEOUT' : 'AI_ABORTED',
        timedOut ? 'AI 响应超时，请稍后再试。' : '本次请求已取消。',
        timedOut ? 504 : 499,
      );
    }

    if (error.code) throw error;

    throw createError('AI_NETWORK_ERROR', '无法连接 AI 服务，请检查网络和接口地址。', 502);
  } finally {
    clearTimeout(timeout);
    if (signal) signal.removeEventListener('abort', abortFromCaller);
  }
}

module.exports = {
  getProviderInfo,
  isConfigured,
  streamChat,
};
