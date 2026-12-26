const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('find people list uses infinite scroll and shows filled profile facts', () => {
  const account = fs.readFileSync('assets/telegram-account.js', 'utf8');
  const css = fs.readFileSync('assets/telegram-account.css', 'utf8');
  const html = fs.readFileSync('telegram/account.html', 'utf8');

  assert.match(account, /IntersectionObserver/);
  assert.match(account, /data-follows-sentinel/);
  assert.match(account, /function bindFollowsInfiniteScroll/);
  assert.match(account, /function followFactsHtml/);
  assert.match(account, /profile\.lifestyle\.employed/);
  assert.match(account, /profile\.genderMale/);
  assert.match(account, /birthYear/);
  assert.doesNotMatch(account, /data-follows-more/);
  assert.doesNotMatch(account, /account\.follows\.more/);
  assert.match(css, /\.follow-facts/);
  assert.match(css, /\.follows-sentinel/);
  assert.match(html, /telegram-account\.js\?v=20261226-account-tab/);
  assert.match(html, /telegram-account\.css\?v=20261226-bot-blocked/);
});

test('returning from a profile restores the follows tab that was open', () => {
  const account = fs.readFileSync('assets/telegram-account.js', 'utf8');
  assert.match(account, /function followsSegmentFromUrl/);
  assert.match(account, /function followsBackTo/);
  assert.match(account, /function syncAccountUrl/);
  assert.match(account, /params\.set\('segment', state\.followsSegment\)/);
  assert.match(account, /backTo: followsBackTo\(\)/);
  assert.match(account, /segment=discover|followsSegmentFromUrl/);
});

test('follow cards mark people who unsubscribed from the bot', () => {
  const account = fs.readFileSync('assets/telegram-account.js', 'utf8');
  const css = fs.readFileSync('assets/telegram-account.css', 'utf8');
  const ru = fs.readFileSync('assets/i18n/ru.js', 'utf8');
  assert.match(account, /function followBotBlockedBadgeHtml/);
  assert.match(account, /account\.follows\.botBlocked/);
  assert.match(css, /\.follow-bot-blocked/);
  assert.match(ru, /'account\.follows\.botBlocked': 'Отписался от бота'/);
});
