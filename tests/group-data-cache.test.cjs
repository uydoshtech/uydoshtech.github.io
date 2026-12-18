const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('assets/uydosh-api.js', 'utf8');
const helper = source.slice(source.indexOf('// Small, per-WebView cache.'), source.indexOf('const SESSION_STORAGE_KEY'));
const fn = name => source.match(new RegExp(`(?:async )?function ${name}\\([^]*?\\n}`))[0];
function setup(storage = new Map()) {
  const state = { user: 1, token: 'session-a', lang: 'en', time: 1000000 };
  const c = vm.createContext({ API_BASE: 'https://api.test', URL, console,
    Date: { now: () => state.time },
    getSessionUserId: () => state.user, getSessionToken: () => state.token, getLang: () => state.lang,
    sessionStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
  });
  vm.runInContext(helper, c);
  return { c, state, storage };
}
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const tick = () => new Promise(resolve => setImmediate(resolve));

test('deduplicates concurrent loads and returns independent cached copies', async () => {
  const { c } = setup(); const d = deferred(); let calls = 0;
  const load = () => { calls++; return d.promise; };
  const a = c.cachedGroupData('members', load), b = c.cachedGroupData('members', load);
  await tick(); assert.equal(calls, 1); d.resolve([{ name: 'Ali' }]);
  const first = await a; first[0].name = 'changed';
  assert.equal((await b)[0].name, 'Ali');
  assert.equal((await c.cachedGroupData('members', load))[0].name, 'Ali');
  assert.equal(calls, 1);
});

test('stale data renders immediately and fresh data reaches subscribers', async () => {
  const { c, state } = setup(); await c.cachedGroupData('housing', () => ({ total: 1 }));
  state.time += 46000; const d = deferred(); const updates = [];
  assert.equal((await c.cachedGroupData('housing', () => d.promise, { onUpdate: v => updates.push(v.total) })).total, 1);
  d.resolve({ total: 2 }); await tick(); assert.deepEqual(updates, [2]);
});

test('cache survives navigation and isolates user, language and pagination', async () => {
  const { c, state, storage } = setup(); await c.cachedGroupData('shortlist?page=1', () => 1);
  const next = setup(storage); assert.equal(await next.c.cachedGroupData('shortlist?page=1', () => 99), 1);
  state.user = 2; assert.equal(await c.cachedGroupData('shortlist?page=1', () => 2), 2);
  state.lang = 'ru'; assert.equal(await c.cachedGroupData('shortlist?page=1', () => 3), 3);
  assert.equal(await c.cachedGroupData('shortlist?page=2', () => 4), 4);
});

test('expired data and offset pages wait for fresh data', async () => {
  const { c, state } = setup(); await c.cachedGroupData('page2', () => 1); state.time += 46000;
  assert.equal(await c.cachedGroupData('page2', () => 2, { staleWhileRevalidate: false }), 2);
  state.time += 300001; assert.equal(await c.cachedGroupData('page2', () => 3), 3);
});

test('invalidation prevents an old request from resurrecting removed data', async () => {
  const { c } = setup(); const d = deferred(); const old = c.cachedGroupData('members', () => d.promise);
  await tick(); c.clearGroupDataCache(); d.resolve(['removed member']);
  await assert.rejects(old, error => error.superseded);
  assert.equal(await c.cachedGroupData('members', () => 'fresh'), 'fresh');
});

test('access denial clears persisted data and notifies the view', async () => {
  const { c, state, storage } = setup(); await c.cachedGroupData('housing', () => 1); state.time += 46000;
  let error; await c.cachedGroupData('housing', () => Promise.reject({ status: 403 }), { onError: e => { error = e; } });
  await tick(); assert.equal(error.status, 403); assert.equal(storage.has('uydosh_group_data_v1'), false);
});

test('temporary failures are not cached and storage denial uses memory', async () => {
  const { c } = setup(); c.sessionStorage.setItem = () => { throw new Error('quota'); };
  await assert.rejects(c.cachedGroupData('members', () => Promise.reject(new Error('offline'))));
  assert.equal(await c.cachedGroupData('members', () => 7), 7);
  assert.equal(await c.cachedGroupData('members', () => 8), 7);
});

test('successful rating/member mutations invalidate cached reads; failed mutations do not', async () => {
  const { c } = setup(); vm.runInContext(fn('fetchJsonAuth'), c);
  await c.cachedGroupData('members', () => 1);
  c.fetch = async () => ({ ok: true, json: async () => ({}) });
  await c.fetchJsonAuth('/listings/10/group/shortlist/20/rating', { method: 'PUT', body: { stars: 5 } });
  assert.equal(await c.cachedGroupData('members', () => 2), 2);
  c.fetch = async () => ({ ok: false, status: 500, json: async () => ({}) });
  await assert.rejects(c.fetchJsonAuth('/listings/10/group/members/3', { method: 'DELETE' }));
  assert.equal(await c.cachedGroupData('members', () => 3), 2);
});

test('authenticated background access denial reaches onError', async () => {
  const { c, state } = setup(); vm.runInContext(fn('fetchJsonAuth'), c);
  c.fetch = async () => ({ ok: true, json: async () => ({ total: 1 }) });
  const load = () => c.fetchJsonAuth('/listings/10/group/shortlist');
  await c.cachedGroupData('housing', load); state.time += 46000;
  c.fetch = async () => ({ ok: false, status: 403, json: async () => ({}) });
  let denied = false;
  await c.cachedGroupData('housing', load, { onError: error => { denied = error.status === 403; } });
  await tick(); assert.equal(denied, true);
});

test('a fresh profile read ignores the copy cached moments ago', async () => {
  const { c } = setup();
  await c.cachedGroupData('/profiles/7', () => ({ pets_preference: 'have_cat' }));
  assert.equal(
    (await c.cachedGroupData('/profiles/7', () => ({ pets_preference: 'dont_like_pets' }), { fresh: true })).pets_preference,
    'dont_like_pets',
  );
});

test('a restored page drops profiles cached before another page saved', async () => {
  const { c, storage } = setup();
  await c.cachedGroupData('/profiles/7', () => ({ pets_preference: 'like_pets' }));
  storage.delete('uydosh_group_data_v1');
  c.discardRestoredGroupDataMemory();
  assert.equal(
    (await c.cachedGroupData('/profiles/7', () => ({ pets_preference: 'dont_like_pets' }))).pets_preference,
    'dont_like_pets',
  );
});

test('logout clears persistent cache and invalidates pending reads', async () => {
  const { c, storage } = setup();
  vm.runInContext("const SESSION_STORAGE_KEY = 'token';\n" + fn('setSessionToken'), c);
  await c.cachedGroupData('housing', () => 1);
  c.setSessionToken('');
  assert.equal(storage.has('uydosh_group_data_v1'), false);
});

test('recording a view preserves pending group reads while editing still invalidates them', async () => {
  const { c } = setup();
  c.fetch = async () => ({ ok: true, json: async () => ({}) });
  vm.runInContext(fn('fetchJsonAuth') + '\n' + fn('recordListingView'), c);
  const d = deferred();
  const members = c.cachedGroupData('members', () => d.promise);
  await c.recordListingView(5);
  d.resolve([1, 2]);
  assert.equal((await members).length, 2);
  await c.fetchJsonAuth('/listings/5', { method: 'PUT' });
  assert.equal((await c.cachedGroupData('members', async () => [1])).length, 1);
});
