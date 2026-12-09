const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('assets/telegram-account.js', 'utf8');
const start = source.indexOf('async function openParticipantsSheet(');
const code = source.slice(start, source.indexOf('\nfunction bindMemberSwipe', start));

test('participants render before profiles; late profile results cannot repaint a closed sheet', async () => {
  let resolveProfile;
  const profile = new Promise(resolve => { resolveProfile = resolve; });
  const renders = [];
  const c = vm.createContext({
    participantsSheetRequest: 0, participantsSheetState: {},
    participantsRoot: { hidden: true, classList: { add() {} }, querySelector: () => null },
    resolveParticipantsListing: async () => ({ id: 10, user_id: 1 }),
    currentUserId: () => 1, location: { pathname: '/telegram/account.html', search: '' },
    listingFromPayload: x => x, closeParticipantsSheet() {}, console,
    UyDosh: {
      escapeHtml: x => x, t: x => x,
      fetchListing: async () => ({ id: 10, group_context: {} }),
      fetchListingGroupMembers: async () => [{ user_id: 1, name: 'Ali' }, { user_id: 2, name: 'Vali' }],
      fetchProfile: () => profile,
    },
  });
  c.renderParticipantsSheet = () => renders.push(c.participantsSheetState.members.length);
  vm.runInContext(code, c);
  await c.openParticipantsSheet(10);
  assert.deepEqual(renders, [2]);
  c.participantsSheetRequest++;
  c.participantsRoot.hidden = true;
  resolveProfile({ name: 'Late profile' });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(renders, [2]);
});
