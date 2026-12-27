const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

const source = fs.readFileSync('assets/telegram-feed.js', 'utf8');
const start = source.indexOf('function isGroupFeedListing');
const end = source.indexOf('function listingOwnerAvatarHtml');
const context = vm.createContext({
  UyDosh: {
    getLang: () => 'ru',
    t: (key) => (key === 'detail.group.spots' ? '{count} из {target}' : key === 'detail.group.organizer' ? 'Организатор' : key),
    escapeHtml: (value) => String(value),
    listingContactTelegram: (listing) => listing.contact_telegram || '',
    telegramAvatarUrl: (handle) => `https://t.me/i/userpic/320/${handle}.jpg`,
    iconChrome: () => '<svg></svg>',
  },
});
vm.runInContext(`${source.slice(start, end)}\nthis.groupFeedPeopleHtml = groupFeedPeopleHtml;`, context);

test('a group card shows the organizer and the empty seats', () => {
  const html = context.groupFeedPeopleHtml({
    listing_type_id: 3,
    group_size_target: 3,
    group_member_count: 1,
    contact_telegram: 'obastelard',
  });
  assert.match(html, /card-group-slot is-organizer/);
  assert.match(html, /obastelard/);
  assert.equal((html.match(/card-group-slot is-empty/g) || []).length, 2);
  assert.match(html, /1 из 3/);
  assert.doesNotMatch(html, /card-group-slot is-filled/);
});

test('a partly filled group keeps the organizer, the other member, and one empty seat', () => {
  const html = context.groupFeedPeopleHtml({
    listing_type_id: 3,
    group_size_target: 3,
    group_member_count: 2,
    user: { telegram_username: 'cowys1' },
  });
  assert.match(html, /card-group-slot is-organizer/);
  assert.equal((html.match(/card-group-slot is-filled/g) || []).length, 1);
  assert.equal((html.match(/card-group-slot is-empty/g) || []).length, 1);
  assert.match(html, /2 из 3/);
});

test('ordinary listings do not get group seats', () => {
  assert.equal(context.groupFeedPeopleHtml({ listing_type_id: 5, group_size_target: 3 }), '');
});
