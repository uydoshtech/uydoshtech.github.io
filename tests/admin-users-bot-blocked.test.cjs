const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('admin user cards mark people who blocked the bot', () => {
  const directory = fs.readFileSync('assets/telegram-admin-directory.js', 'utf8');
  const css = fs.readFileSync('assets/telegram-admin.css', 'utf8');
  const html = fs.readFileSync('telegram/admin-users.html', 'utf8');
  const ru = fs.readFileSync('assets/i18n/ru.js', 'utf8');

  assert.match(directory, /function userBotBlocked/);
  assert.match(directory, /telegram_bot_blocked_at/);
  assert.match(directory, /admin-bot-blocked/);
  assert.match(directory, /account\.follows\.botBlocked/);
  assert.match(css, /\.admin-bot-blocked/);
  assert.match(html, /telegram-admin-directory\.js\?v=20261226-bot-blocked/);
  assert.match(html, /telegram-admin\.css\?v=20261226-bot-blocked/);
  assert.match(ru, /'account\.follows\.botBlocked': 'Отписался от бота'/);
});
