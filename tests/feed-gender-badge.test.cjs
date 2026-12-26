const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const feed = fs.readFileSync('assets/telegram-feed.js', 'utf8');
const card = feed.slice(feed.indexOf('function listingCardHtml'), feed.indexOf('function hostelCardHtml'));

test('group cards keep the gender badge on placeholder and empty photos', () => {
  assert.match(card, /const genderPhotoBadge = UyDosh\.listingPhotoGenderBadgeHtml\(listing, lang\);/);
  assert.doesNotMatch(card, /photoSrc \? UyDosh\.listingPhotoGenderBadgeHtml/);
  assert.match(card, /thumb thumb-placeholder[\s\S]*\$\{photoBadges\}/);
  assert.match(card, /thumb empty[\s\S]*\$\{photoBadges\}/);
});
