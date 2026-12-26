const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('groups housing toggle defaults to all groups and cycles through three states', () => {
  const feed = fs.readFileSync('assets/telegram-feed.js', 'utf8');
  const ru = fs.readFileSync('assets/i18n/ru.js', 'utf8');
  assert.match(ru, /'filter\.housing\.all': 'Все группы'/);
  assert.match(feed, /function nextHousingStatus/);
  assert.match(feed, /filter\.housing\.all/);
  assert.match(feed, /data-housing-status="\$\{status \|\| 'all'\}"/);
  assert.match(feed, /return activeHousingStatus\(\) \|\| undefined;/);
  assert.doesNotMatch(feed, /housingStatus: 'with_apartment';\n        \}/);
});
