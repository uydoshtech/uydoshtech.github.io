const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const directory = fs.readFileSync('assets/telegram-admin-directory.js', 'utf8');
const html = fs.readFileSync('telegram/admin-user-activity.html', 'utf8');
const css = fs.readFileSync('assets/telegram-admin.css', 'utf8');
const miniApp = fs.readFileSync('assets/uydosh-mini-app.js', 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

class Element {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.value = "";
    this.hidden = false;
    this.isConnected = true;
    this.classList = { toggle() {} };
  }
  append(...elements) {
    for (const el of elements) { el.parent = this; this.children.push(el); }
  }
  appendChild(el) { this.append(el); return el; }
  replaceChildren() {
    this.children.forEach(el => { el.isConnected = false; });
    this.children = [];
  }
  replaceWith(el) {
    const index = this.parent.children.indexOf(this);
    this.parent.children[index] = el;
    el.parent = this.parent;
    this.isConnected = false;
  }
  querySelector(selector) {
    if (selector === 'button') return this.children.find(el => el.tagName === 'BUTTON') || null;
    return this.selectors?.[selector] || null;
  }
  setAttribute() {}
  focus() {}
}

async function boot({ admin = true, canRead = true, search = '?user=908', favorites = 1 } = {}) {
  const root = new Element('main');
  root.dataset = { adminDirectory: 'activity' };
  const status = new Element('div');
  const title = new Element('h1');
  const content = new Element('div');
  content.hidden = true;
  const back = new Element('button');
  root.selectors = {
    '[data-admin-status]': status,
    '[data-admin-list]': content,
    '[data-activity-title]': title,
    '[data-activity-back]': back,
  };
  const doc = {
    readyState: 'complete',
    referrer: '',
    querySelector: () => root,
    createElement: tag => new Element(tag),
  };
  const calls = [];
  const states = [null];
  let index = 0;
  let backHandler, pop;
  const redirects = [];
  const location = { search, origin: 'https://uydosh.com', replace: path => redirects.push(path) };
  const history = {
    length: 1,
    replaceState: state => { states[index] = state; },
    pushState: state => { states.splice(++index, states.length, state); },
    back: () => { if (index > 0) pop({ state: states[--index] }); },
    forward: () => { if (index + 1 < states.length) pop({ state: states[++index] }); },
  };
  const UyDosh = {
    initTelegramMiniApp() {}, applyI18n() {},
    isMiniApp: () => true, isInsideTelegramHost: () => true,
    ensureTelegramMiniAppSession: async () => true,
    isAdmin: () => admin, isModerationStaff: () => true,
    listingPageUrl: id => '/listing.html?id=' + id,
    iconChrome: name => `<svg data-icon="${name}"></svg>`,
    fetchUserActivity: async (id, section, before, body) => {
      calls.push({ id, section, body });
      if (section === 'summary') return { canRead, favorites, dialogs: 1, messages: 3, last: null };
      if (section === 'favorites') return { rows: [{ listing_id: 12, title: 'Apartment' }], next: null };
      if (section === 'dialogs') return { rows: [{ conversation_id: 42, messages: 1 }], next: null };
      return { rows: [{ sender_id: 908, content: 'Example', message_type: 'text' }], next: null };
    },
  };
  const window = {
    UyDosh,
    Telegram: { WebApp: { BackButton: { show() {}, onClick(fn) { backHandler = fn; } } } },
    addEventListener(name, callback) { if (name === 'popstate') pop = callback; },
    scrollTo() {},
  };
  vm.runInNewContext(directory, {
    window, document: doc, UyDosh, location, history, URLSearchParams, URL,
    getLang: () => 'ru', localeTag: () => 'ru-RU', t: key => key,
    setTimeout() {}, console,
  });
  await tick();
  return { title, content, status, back, calls, states, redirects, history, nativeBack: () => backHandler() };
}

test('activity has its own page and neither a modal nor a branded header or tab bar', () => {
  assert.match(directory, /admin-user-activity\.html\?user=/);
  assert.match(html, /<main class="admin-page user-activity" data-admin-directory="activity">/);
  assert.doesNotMatch(html, /<header|<dialog|data-uydosh-mini-app-header/);
  assert.doesNotMatch(directory, /showModal\(|activity-open/);
  assert.doesNotMatch(css, /\.user-activity\[open\]|\.user-activity::backdrop|html\.activity-open|\.user-activity header/);
  assert.ok(miniApp.includes('admin-user-activity\\.html$/i.test(path)) return false'));
});

test('summary separates two real navigation buttons from read-only statistics', async () => {
  const view = await boot({ favorites: 0 });
  const [favorites, dialogs, stats] = view.content.children[0].children;
  for (const button of [favorites, dialogs]) {
    assert.equal(button.tagName, 'BUTTON');
    assert.equal(button.type, 'button');
    assert.equal(button.className, 'activity-summary-action');
    assert.equal(typeof button.onclick, 'function');
    assert.equal(button.children[3].className, 'activity-summary-chevron');
  }
  assert.match(favorites.children[0].innerHTML, /heartOutline/);
  assert.equal(favorites.children[1].textContent, 'Избранное · жильё');
  assert.equal(favorites.children[2].textContent, '0');
  assert.match(dialogs.children[0].innerHTML, /chatBubbles/);
  assert.equal(dialogs.children[1].textContent, 'Диалоги с отправленными сообщениями');
  assert.equal(dialogs.children[2].textContent, '1');
  assert.equal(stats.tagName, 'DL');
  assert.equal(stats.className, 'activity-summary-stats');
  assert.equal(stats.onclick, undefined);
  const pairs = stats.children.map(row => row.children.map(el => [el.tagName, el.textContent]));
  assert.deepEqual(pairs, [
    [['DT', 'Отправлено'], ['DD', '3']],
    [['DT', 'Последнее сообщение'], ['DD', '—']],
  ]);
  assert.ok(stats.children.every(row => row.children.every(el => !el.onclick)));
  assert.match(css, /\.activity-summary-action\s*\{[^}]*min-height:\s*56px/s);
  assert.match(css, /\.activity-summary-stats dt\s*\{[^}]*color:\s*var\(--muted\)/s);
  assert.doesNotMatch(css, /\.user-activity\s+:is\(button,\s*a,\s*p\)/);
  assert.equal(view.content.children[1].hidden, true);
  assert.match(css, /\.user-activity\s+\[hidden\]\s*\{[^}]*display:\s*none\s*!important/s);
  favorites.onclick();
  await tick();
  assert.equal(view.calls.at(-1).section, 'favorites');
});

test('authorized admin opens messages directly with an audited request and can return using native Back', async () => {
  const view = await boot();
  assert.equal(view.content.hidden, false);
  assert.equal(view.back.hidden, true);
  assert.match(view.title.textContent, /908 · Активность/);
  const list = () => view.content.children[0];
  list().children[0].onclick();
  await tick();
  assert.match(view.title.textContent, /Избранное/);
  assert.equal(list().children[0].href, '/listing.html?id=12');
  view.nativeBack();
  await tick();
  list().children[1].onclick();
  await tick();
  assert.match(view.title.textContent, /Диалоги/);
  assert.match(list().children[0].textContent, /42 · Отправлено 1 ›/);
  assert.equal(view.calls.filter(call => call.section === 'review').length, 0);
  list().children[0].onclick();
  await tick();
  assert.match(view.title.textContent, /Переписка/);
  assert.equal(list().children[0].textContent, 'Example');
  assert.equal(list().children[0].className, 'activity-message sent');
  assert.equal(view.calls.at(-1).section, 'review');
  assert.equal(view.calls.at(-1).body.conversation, 42);
  assert.equal(view.calls.at(-1).body.reason, 'Direct admin review (no manual reason supplied)');
  assert.equal(JSON.stringify(view.states).includes('Direct admin review'), false);
  assert.equal(JSON.stringify(view.states).includes('42'), false);
  view.nativeBack();
  await tick();
  assert.match(view.title.textContent, /Диалоги/);
  view.history.forward();
  await tick();
  assert.equal(view.calls.filter(call => call.section === 'review').length, 1);
  view.nativeBack();
  await tick();
  view.nativeBack();
  await tick();
  assert.match(view.title.textContent, /Активность/);
  view.nativeBack();
  assert.deepEqual(view.redirects, ['/telegram/admin-users.html']);
});

test('manager and malformed IDs cannot request activity', async () => {
  for (const options of [{ admin: false }, { search: '?user=0' }, { search: '?user=0x10' }]) {
    const view = await boot(options);
    assert.equal(view.content.hidden, true);
    assert.equal(view.calls.length, 0);
  }
});

test('admin without chat-review access can see metadata but cannot open message content', async () => {
  const view = await boot({ canRead: false });
  view.content.children[0].children[1].onclick();
  await tick();
  const rows = view.content.children[0].children;
  assert.match(rows[0].textContent, /недоступен/);
  assert.equal(rows[1].tagName, 'P');
  assert.equal(rows[1].onclick, undefined);
  assert.equal(view.calls.some(call => call.section === 'review'), false);
});
