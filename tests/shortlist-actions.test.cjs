const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('assets/listing-detail-discovery.js', 'utf8');
const start = source.indexOf('    function actionHtml(item)');
const code = source.slice(start, source.indexOf('    const back =', start));
function html(context, extra = {}, item = { listing_id: 7, listing: {} }) {
  const sandbox = { UyDosh: { iconChrome: name => `<span>${name}</span>` }, context, pendingInvite: null, pendingListing: null, items: [], actionBusy: false, actionListingId: null, actionError: '', e: String, t: k => k, ...extra };
  vm.runInNewContext(code + '\nresult = actionHtml(item);', Object.assign(sandbox, { item }));
  return sandbox.result;
}
test('owner can invite and discuss without any rating requirement', () => {
  const result = html({ is_owner: true, group_conversation_id: 4, group_progress: { can_invite_landlord: true } });
  assert.match(result, /data-invite-landlord="7"/);
  assert.match(result, /data-discuss-housing="7"/);
});
test('ordinary participant can discuss but cannot invite or revoke', () => {
  const result = html({ is_owner: false, group_conversation_id: 4 }, {}, { listing_id: 7, listing: {}, pending_landlord_invite_id: 3 });
  assert.match(result, /data-discuss-housing/);
  assert.doesNotMatch(result, /data-invite-landlord|data-revoke-landlord/);
});
test('pending invitation blocks other invites and allows owner to revoke', () => {
  const context = { is_owner: true, group_progress: { can_invite_landlord: false } };
  assert.match(html(context, { pendingInvite: 3, pendingListing: 7 }), /data-revoke-landlord="3"/);
  assert.doesNotMatch(html(context, { pendingInvite: 3, pendingListing: 8 }), /data-invite-landlord/);
});
test('every name in the rating summary is bold across scripts', () => {
  const start = source.indexOf('  const CYRILLIC_NAME_KEY = {');
  const end = source.indexOf('  function ratingHtml(', start);
  const sandbox = {
    e: value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])),
  };
  vm.runInNewContext(source.slice(start, end) + '\nthis.html = ratingSummaryHtml;', sandbox);
  const summary = 'Группа имеет смешанные мнения о варианте жилья. Вано считает, что это отличный выбор и подходит для всех, в то время как Айюб предлагает рассмотреть его, но с некоторыми оговорками по поводу локации. Артур Мусин полностью не согласен и считает жилье слишком дорогим и неподходящим по всем параметрам.';
  const html = sandbox.html(summary, [{ name: 'Ayub' }, { name: 'Vano' }, { name: 'Artur Musin' }]);
  assert.match(html, /<strong>Вано<\/strong>/);
  assert.match(html, /<strong>Айюб<\/strong>/);
  assert.match(html, /<strong>Артур Мусин<\/strong>/);
  assert.doesNotMatch(html, /<strong>[^<]*вариант/);
  const marked = sandbox.html('**Ayub** предлагает, а Вано <нет>.', [{ name: 'Vano' }]);
  assert.match(marked, /<strong>Ayub<\/strong>/);
  assert.match(marked, /<strong>Вано<\/strong>/);
  assert.match(marked, /&lt;нет&gt;/);
  assert.doesNotMatch(marked, /\*\*/);
  const embedded = sandbox.html('Айюбов молчит, а Айюб нет.', [{ name: 'Ayub' }]);
  assert.match(embedded, /Айюбов молчит, а <strong>Айюб<\/strong> нет\./);
});
test('variant heading follows the visible card instead of the list size', () => {
  const start = source.indexOf('  function shortlistHeading(');
  const end = source.indexOf('  function isSaveableHousing', start);
  const sandbox = {};
  vm.runInNewContext(source.slice(start, end) + '\nthis.heading = shortlistHeading;', sandbox);
  const heading = sandbox.heading;
  assert.equal(heading(0, 7, 7), ': 1 / 7');
  assert.equal(heading(1, 7, 7), ': 2 / 7');
  assert.equal(heading(6, 7, 7), ': 7 / 7');
  assert.equal(heading(0, 1, 1), ': 1');
  assert.equal(heading(0, 0, 0), '');
  assert.equal(heading(0, 0, 7), ': 1 / 7');
});
test('joined landlord or unavailable listing blocks invitations', () => {
  assert.doesNotMatch(html({ is_owner: true, group_progress: { can_invite_landlord: true, active_landlord_user_id: 9 } }), /data-invite-landlord/);
  assert.equal(html({ is_owner: true }, {}, { listing_id: 7 }), '');
});

const handlersStart = source.indexOf("      body.querySelectorAll('[data-invite-landlord], [data-revoke-landlord], [data-discuss-housing]')");
const handlersCode = source.slice(handlersStart, source.indexOf("      const carousel =", handlersStart));
async function clickDiscuss(error) {
  let handler, sent = 0;
  const button = { dataset: { discussHousing: '7' }, addEventListener: (_, fn) => { handler = fn; } };
  const sandbox = {
    body: { querySelectorAll: () => [button] }, actionBusy: false, busy: false,
    actionListingId: null, actionError: '', paint: () => {},
    items: [{ listing_id: 7, listing: { id: 7, user_id: 8, title: 'Home' } }],
    context: { group_conversation_id: 4 }, group: { id: 10 }, discussed: new Set(),
    location: { href: '' }, back: '/listing.html?id=10', t: key => key, errorText: () => 'error',
    UyDosh: {
      fetchProfile: async () => ({}), getLang: () => 'en', listingLocationLabel: () => '',
      localized: () => '', formatPrice: () => '$300', fetchListing: async () => ({}),
      sendConversationMessage: async () => { sent++; if (error) throw error; },
      chatPageUrl: id => `/telegram/chat.html?id=${id}`,
    },
  };
  vm.runInNewContext(handlersCode, sandbox);
  await handler();
  return { sandbox, sent, click: handler };
}
test('Discuss opens the group chat after sharing the housing card', async () => {
  const { sandbox, click } = await clickDiscuss();
  assert.equal(sandbox.location.href, '/telegram/chat.html?id=4');
  assert.equal(sandbox.discussed.has(7), true);
  await click();
  assert.equal(sandbox.actionBusy, false);
});
test('already-discussed housing opens the existing chat on a repeat visit', async () => {
  const { sandbox } = await clickDiscuss({ status: 409, payload: { code: 'LISTING_ALREADY_DISCUSSED' } });
  assert.equal(sandbox.location.href, '/telegram/chat.html?id=4');
  assert.equal(sandbox.actionError, '');
});
test('unrelated conflicts and permission failures remain visible and do not navigate', async () => {
  for (const error of [{ status: 409, payload: { code: 'OTHER' } }, { status: 403 }]) {
    const { sandbox } = await clickDiscuss(error);
    assert.equal(sandbox.location.href, '');
    assert.equal(sandbox.actionError, 'error');
    assert.equal(sandbox.discussed.size, 0);
    assert.equal(sandbox.actionBusy, false);
  }
});
