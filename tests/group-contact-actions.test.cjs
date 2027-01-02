const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '../assets', file), 'utf8');
const detail = read('listing-detail.js');
const core = read('uydosh-core.js');
const group = read('listing-detail-group.js');
const pins = read('uydosh-map-pins.js');

function extract(source, name, indent = '') {
  const start = source.indexOf(indent + 'function ' + name + '(');
  assert.notEqual(start, -1, name);
  const end = source.indexOf('\n' + indent + '}', start);
  assert.notEqual(end, -1, name);
  return source.slice(start, end + indent.length + 2);
}

function render(listing, { isOwner = false, isMember = false, groupChat = null } = {}) {
  const bar = {
    hidden: true, innerHTML: '',
    setAttribute() {},
    querySelector() { return null; },
  };
  const classes = new Set();
  const ctx = {
    listing, isOwner, isMember,
    SHOW_OWNER_DIRECT_CHAT: true,
    detailContactBarEl: bar, detailAdminEditFabEl: null,
    listingGroupChatCta: () => groupChat,
    listingAuthorProfileUserId: listing => Number(listing.author_user_id),
    rootEl: { querySelector: () => null },
    document: { documentElement: { classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      toggle: (name, on) => on ? classes.add(name) : classes.delete(name),
    } } },
    window: { Telegram: { WebApp: { initDataUnsafe: { user: { username: 'viewer' } } } } },
    normalizePhoneNumber: phone => String(phone || '').trim(),
    escapeHtml: value => String(value),
    t: key => key,
    iconPhone: () => '',
    iconTelegram: () => '',
    buildListingContactMessage: () => '',
    UyDosh: {
      isMiniApp: () => true,
      listingContactPhone: listing => listing.contact_phone || '',
      getLang: () => 'ru',
      escapeHtml: value => String(value),
      bindDetailContactBar() {}, applyI18n() {},
    },
  };
  const source = [
    'const DETAIL_CONTACT_TELEGRAM_BLOCKLIST = new Set(["roommateuz"]);',
    ...['listingTypeIdFromListing', 'listingTypeCodeFromListing', 'isGroupFormingListing', 'normalizeTelegramUsername', 'listingContactTelegram'].map(name => extract(core, name)),
    extract(group, 'listingGroupContext', '      '),
    extract(pins, 'detailContactChatIcon'),
    extract(pins, 'detailContactBarHtml'),
    'Object.assign(UyDosh, {normalizeTelegramUsername, listingContactTelegram, detailContactBarHtml});',
    extract(detail, 'hideDetailContactBar', '      '),
    extract(detail, 'updateDetailContactBar', '      '),
    'updateDetailContactBar(listing, {isOwner, isMember});',
  ].join('\n');
  vm.runInNewContext(source, ctx);
  return bar;
}

const listing = { id: 15, listing_type_id: 3, author_user_id: 22, user_id: 22, contact_telegram: '@organizer', contact_phone: '+998901234567' };

test('groups with a Telegram contact show Telegram and phone, without redundant direct chat', () => {
  for (const item of [
    {...listing, housing_status: 'with_apartment'},
    {...listing, housing_status: 'without_apartment'},
    {...listing, listing_type_id: undefined, listing_type: { code: 'group_forming' }},
    {...listing, listing_type_id: undefined, group_context: { is_group_forming: true }},
  ]) {
    const bar = render(item);
    assert.equal(bar.hidden, false);
    assert.match(bar.innerHTML, /data-detail-contact-telegram/);
    assert.match(bar.innerHTML, /data-detail-contact-phone/);
    assert.doesNotMatch(bar.innerHTML, /data-detail-contact-chat/);
  }
});

test('groups with only Telegram show one CTA with no phone or direct chat', () => {
  const bar = render({...listing, contact_phone: null});
  assert.match(bar.innerHTML, /data-detail-contact-telegram/);
  assert.doesNotMatch(bar.innerHTML, /data-detail-contact-(chat|phone)/);
});

test('groups with missing or blocked Telegram contact retain the internal chat', () => {
  for (const contact_telegram of [null, '  ', '@roommateuz']) {
    const bar = render({...listing, contact_telegram});
    assert.match(bar.innerHTML, /data-detail-contact-chat/);
    assert.doesNotMatch(bar.innerHTML, /data-detail-contact-telegram/);
  }
});

test('other listing categories keep the direct chat and Telegram contact', () => {
  for (const listing_type_id of [1, 2, 4, 5]) {
    const bar = render({...listing, listing_type_id});
    assert.match(bar.innerHTML, /data-detail-contact-chat/);
    assert.match(bar.innerHTML, /data-detail-contact-telegram/);
  }
});

test('existing group chat for a member is not replaced with Telegram', () => {
  const bar = render(listing, {isMember: true, groupChat: {href: '/telegram/chat.html?id=42', label: 'Group chat'}});
  assert.match(bar.innerHTML, /detail-contact-btn-group-chat/);
  assert.doesNotMatch(bar.innerHTML, /data-detail-contact-telegram/);
});

test('no contact and no known direct-chat recipient still hides the bar', () => {
  const bar = render({...listing, contact_telegram: null, contact_phone: null, author_user_id: null});
  assert.equal(bar.hidden, true);
});
