const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('account page waits for the real tab instead of flashing People first', () => {
  const account = fs.readFileSync('assets/telegram-account.js', 'utf8');
  const html = fs.readFileSync('telegram/account.html', 'utf8');

  assert.match(account, /function initialTabFromUrl\(\) \{\n  return tabFromUrl\(\);\n\}/);
  assert.doesNotMatch(account, /tabFromUrl\(\) \|\| TAB_FRIENDS/);
  assert.match(account, /let accountReady = false/);
  assert.match(account, /if \(!accountReady \|\| !isAccountTab\(state\.activeTab\)\) return;/);
  assert.match(account, /function applyDefaultAccountTab/);
  assert.match(account, /userHasGroups\(\) \? TAB_GROUPS : TAB_FAVORITES/);
  assert.match(account, /function syncAccountUrl/);
  assert.match(account, /url\.searchParams\.set\('tab', state\.activeTab\)/);
  assert.match(html, /data-account-tab="friends"[^>]*aria-selected="false"/);
  assert.doesNotMatch(html, /data-account-tab="friends"[^>]*aria-selected="true"/);
  assert.match(html, /telegram-account\.js\?v=20261226-account-tab/);
});
