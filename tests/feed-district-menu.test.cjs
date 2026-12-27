const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('district filter opens a dropdown instead of cycling through districts', () => {
  const feed = fs.readFileSync('assets/telegram-feed.js', 'utf8');
  const icons = fs.readFileSync('assets/uydosh-icons.js', 'utf8');
  const css = fs.readFileSync('assets/telegram-index.css', 'utf8');
  assert.match(icons, /data-district-menu/);
  assert.match(icons, /aria-haspopup="listbox"/);
  assert.match(icons, /chip-district-chevron/);
  assert.doesNotMatch(icons, /data-district-cycle/);
  assert.match(feed, /function openDistrictMenu/);
  assert.match(feed, /function applyDistrictFilter/);
  assert.match(feed, /data-district-menu/);
  assert.doesNotMatch(feed, /UyDosh\.nextDistrictId/);
  assert.match(css, /\.district-menu \{/);
  assert.match(css, /\.district-menu-option/);
});
