const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup() {
  let lang = 'ru';
  const applied = [], requests = [], delays = [];
  const context = vm.createContext({
    UyDosh: { getLang: () => lang },
    getLang: () => lang,
    getSessionToken: () => null,
    API_BASE: 'https://example.test',
    URL,
    setTimeout(done, ms) { delays.push(ms); done(); },
    applyGroupCompatReport(el, report) { applied.push(report); },
    fetch: async url => {
      requests.push(new URL(url).searchParams.get('language'));
      return { ok: true, json: async () => ({ group_compatibility_report: 'Сводка' }) };
    },
  });
  for (const [file, fn] of [['uydosh-api', 'fetchListing'], ['listing-detail-compat', 'maybeRefreshGroupCompatReport']]) {
    const source = fs.readFileSync('assets/' + file + '.js', 'utf8');
    const start = source.indexOf('async function ' + fn + '(');
    const end = source.indexOf('\n}', start);
    const block = file === 'uydosh-api' ? source.slice(start, end + 2) :
      source.slice(start, source.indexOf('async function loadGroupCompatibilityTile', start));
    vm.runInContext(block, context);
  }
  context.UyDosh.fetchListing = context.fetchListing;
  return { context, applied, requests, delays, setLang: value => { lang = value; } };
}

test('switching from English refreshes the Russian report immediately', async () => {
  const { context, requests, applied, delays } = setup();
  const listing = { id: 5, group_compatibility_report_language: 'en', group_compatibility_report: 'Summary' };
  await context.maybeRefreshGroupCompatReport(listing, { isConnected: true });
  assert.deepEqual(requests, ['ru']);
  assert.deepEqual(delays, [0]);
  assert.deepEqual(applied, ['Сводка']);
  assert.equal(listing.group_compatibility_report_language, 'ru');
});

test('late responses cannot overwrite a different language', async () => {
  const { context, setLang, applied } = setup();
  context.UyDosh.fetchListing = id => {
    const pending = context.fetchListing(id);
    setLang('uz');
    return pending;
  };
  await context.maybeRefreshGroupCompatReport({ id: 5 }, { isConnected: true });
  assert.deepEqual(applied, []);
});
