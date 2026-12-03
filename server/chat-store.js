'use strict';

const config = require('./config');
const db = require('./db');

const CHARACTER_ID = 'zhenhuan';

function mapMessage(row) {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.created_at instanceof Date
      ? row.created_at.toISOString()
      : row.created_at,
  };
}

async function ensureConversation(userId) {
  await db.execute(
    `INSERT IGNORE INTO conversations (user_id, character_id, title)
     VALUES (?, ?, ?)`,
    [userId, CHARACTER_ID, config.persona.name],
  );

  const rows = await db.execute(
    `SELECT id
     FROM conversations
     WHERE user_id = ? AND character_id = ?
     LIMIT 1`,
    [userId, CHARACTER_ID],
  );

  if (!rows[0]) {
    throw new Error('Failed to create conversation.');
  }

  const conversationId = rows[0].id;

  await db.execute(
    `INSERT INTO messages (conversation_id, role, content)
     SELECT ?, 'assistant', ?
     WHERE NOT EXISTS (
       SELECT 1 FROM messages WHERE conversation_id = ?
     )`,
    [conversationId, config.chat.initialGreeting, conversationId],
  );

  return conversationId;
}

async function getHistory(userId, limit = config.chat.maxHistoryLoad) {
  const conversationId = await ensureConversation(userId);
  const safeLimit = Math.max(
    1,
    Math.min(Number(limit) || config.chat.maxHistoryLoad, config.chat.maxHistoryLoad),
  );

  const rows = await db.query(
    `SELECT id, role, content, created_at
     FROM (
       SELECT id, role, content, created_at
       FROM messages
       WHERE conversation_id = ?
       ORDER BY id DESC
       LIMIT ${safeLimit}
     ) AS recent
     ORDER BY id ASC`,
    [conversationId],
  );

  return {
    conversationId,
    messages: rows.map(mapMessage),
  };
}

async function getContext(userId, limit = config.chat.maxHistoryMessages) {
  const history = await getHistory(userId, limit);
  return history.messages.map((message) => ({
    role: message.role,
    content: message.content,
  }));
}

async function saveExchange(userId, userText, assistantText) {
  const conversationId = await ensureConversation(userId);

  return db.withTransaction(async (connection) => {
    const [userResult] = await connection.execute(
      `INSERT INTO messages (conversation_id, role, content)
       VALUES (?, 'user', ?)`,
      [conversationId, userText],
    );

    const [assistantResult] = await connection.execute(
      `INSERT INTO messages (conversation_id, role, content)
       VALUES (?, 'assistant', ?)`,
      [conversationId, assistantText],
    );

    await connection.execute(
      'UPDATE conversations SET updated_at = NOW(3) WHERE id = ?',
      [conversationId],
    );

    return {
      conversationId,
      userMessageId: userResult.insertId,
      assistantMessageId: assistantResult.insertId,
    };
  });
}

async function clearHistory(userId) {
  const conversationId = await ensureConversation(userId);

  await db.withTransaction(async (connection) => {
    await connection.execute(
      'DELETE FROM messages WHERE conversation_id = ?',
      [conversationId],
    );
    await connection.execute(
      `INSERT INTO messages (conversation_id, role, content)
       VALUES (?, 'assistant', ?)`,
      [conversationId, config.chat.initialGreeting],
    );
    await connection.execute(
      'UPDATE conversations SET updated_at = NOW(3) WHERE id = ?',
      [conversationId],
    );
  });

  return getHistory(userId);
}

module.exports = {
  CHARACTER_ID,
  ensureConversation,
  getHistory,
  getContext,
  saveExchange,
  clearHistory,
};
