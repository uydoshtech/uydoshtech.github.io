const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../assets/listing-detail.js'), 'utf8');
const tabs = source.slice(source.indexOf('      function groupTabsHtml('), source.indexOf('      async function openGroupMapByDefault('));
const content = source.slice(source.indexOf('        const contentHtml = isGroupPage'), source.indexOf('\n\n        rootEl.innerHTML', source.indexOf('        const contentHtml = isGroupPage')));

function render(phase, active = 'description') {
  const context = {
    activeGroupTab: active, isGroupPage: true,
    l: {}, titleHtml: '', roomScanHtml: '', descHtml: '', mapHtml: '', metaHtml: '', compatibilityHtml: '', discoveryHtml: '',
    groupSectionHtml: () => '', groupOrganizerHtml: () => '',
    listingGroupContext: () => phase == null ? null : { group_progress: { phase } },
    UyDosh: { escapeHtml: value => value, t: key => key },
    UyDoshGroupHome: { html: () => '<div data-group-home></div>' },
  };
  vm.createContext(context);
  return vm.runInContext(`${tabs}\n${content}\n({ html: contentHtml, active: activeGroupTab });`, context);
}

test('Our home tab and panel are absent until the group has moved in', () => {
  for (const phase of [null, 'forming', 'housing_search', 'shortlisting', 'landlord_outreach', 'landlord_joined', 'closed']) {
    const { html } = render(phase);
    assert.doesNotMatch(html, /group-tab-home|group-panel-home|data-group-home/, String(phase));
    assert.match(html, /--group-tab-count:3/);
  }
});

test('Moved-in groups can open Our home', () => {
  const { html, active } = render('moved_in', 'home');
  assert.match(html, /data-group-tab="home"[^>]*aria-selected="true"/);
  assert.match(html, /data-group-home/);
  assert.match(html, /--group-tab-count:4/);
  assert.equal(active, 'home');
});

test('A stale home selection falls back to the group description', () => {
  assert.equal(render('housing_search', 'home').active, 'description');
});
