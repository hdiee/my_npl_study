'use strict';

const { loadDotEnv } = require('./env');
loadDotEnv();

const db = require('./db');

function printUsage() {
  console.log('清空聊天记录');
  console.log('');
  console.log('Usage:');
  console.log('  npm run chat:clear                     清空所有用户的聊天记录');
  console.log('  npm run chat:clear -- --user root      只清空指定用户');
  console.log('');
  console.log('清空后会话回到空状态，不会再自动写入开场白。');
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    printUsage();
    return;
  }

  const userIndex = argv.indexOf('--user');
  const username = userIndex >= 0 ? argv[userIndex + 1] : null;

  if (userIndex >= 0 && !username) {
    throw new Error('--user 后面需要用户名');
  }

  let result;
  if (username) {
    result = await db.execute(
      `DELETE m
       FROM messages m
       JOIN conversations c ON c.id = m.conversation_id
       JOIN users u ON u.id = c.user_id
       WHERE u.username = ?`,
      [username],
    );
  } else {
    result = await db.execute('DELETE FROM messages');
  }

  const affected = result.affectedRows ?? 0;
  console.log(
    username
      ? `已清空用户 ${username} 的聊天记录，删除 ${affected} 条消息`
      : `已清空所有聊天记录，删除 ${affected} 条消息`,
  );
  console.log('刷新页面即可看到空会话。');
}

main()
  .catch((error) => {
    console.error(`清空失败：${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.close().catch(() => {});
  });
