const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const directory = fs.readFileSync('assets/telegram-admin-directory.js', 'utf8');
const css = fs.readFileSync('assets/telegram-admin.css', 'utf8');
const api = fs.readFileSync('assets/uydosh-api.js', 'utf8');

class Element {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.hidden = false;
    this.handlers = {};
    this.classList = {
      add: name => { this.className += ` ${name}`; },
      toggle() {},
    };
  }
  get childElementCount() { return this.children.length; }
  append(...elements) { this.children.push(...elements); }
  appendChild(element) { this.append(element); return element; }
  replaceChildren() { this.children = []; }
  after() {}
  querySelector(selector) { return this.selectors?.[selector] || null; }
  setAttribute() {}
  addEventListener(name, handler) { this.handlers[name] = handler; }
}

async function boot({ admin = true, lang = 'ru', session = true, profileSummary = undefined } = {}) {
  const root = new Element('main');
  root.dataset = { adminDirectory: 'users' };
  const list = new Element('div');
  const status = new Element('div');
  root.selectors = { '[data-admin-list]': list, '[data-admin-status]': status };
  const opened = [];
  const requests = [];
  const UyDosh = {
    initTelegramMiniApp() {}, applyI18n() {}, isMiniApp: () => false,
    ensureTelegramMiniAppSession: async () => session,
    isAdmin: () => admin, isModerationStaff: () => true,
    loadingMarkup: () => '', iconChrome: name => `<svg data-symbol="${name}"></svg>`,
    profilePageUrl: (id, { backTo }) => `/telegram/profile.html?user=${id}&back=${encodeURIComponent(backTo)}`,
    fetchAdminUsers: async options => {
      requests.push(options);
      return [
        { id: 233, telegramUsername: '@ArturMusin', role: 'admin', isOnline: true, botBlocked: true,
          sentMessagesCount: 51, favoritesCount: 4, lastActiveAt: '2026-12-31T12:45:00Z', profileSummary },
        { id: 946, email: 'example@example.test' },
      ];
    },
  };
  const window = { UyDosh, Telegram: { WebApp: { openTelegramLink: url => opened.push(url) } } };
  const document = { readyState: 'complete', querySelector: () => root,
    createElement: tag => new Element(tag), addEventListener() {} };
  vm.runInNewContext(directory, { window, document, UyDosh, URLSearchParams,
    location: { search: '' }, localeTag: () => 'ru-RU', getLang: () => lang,
    t: key => ({ 'profile.title': { ru: 'Профиль', en: 'Profile', uz: 'Profil' },
      'profile.zodiac.libra': { ru: 'Весы', en: 'Libra', uz: 'Mezon' } }[key]?.[lang] || key),
    IntersectionObserver: class { observe() {} }, console });
  await new Promise(resolve => setImmediate(resolve));
  return { list, opened, requests };
}

test('one card contains separate Telegram, profile and activity targets', async () => {
  const { list, opened, requests } = await boot();
  assert.equal(list.children.length, 2);
  assert.equal(requests[0].includeActivity, true);
  assert.equal(requests[0].includeProfileSummary, true);
  const card = list.children[0];
  assert.equal(card.tagName, 'ARTICLE');
  const [main, actions] = card.children;
  assert.equal(main.tagName, 'BUTTON');
  assert.equal(main.type, 'button');
  assert.equal(main.title, 'Открыть в Telegram');
  assert.equal(card.handlers.click, undefined);
  assert.ok(main.children[0].children.some(el => el.className === 'admin-bot-blocked'));
  assert.ok(main.children[0].children.some(el => el.className?.includes('admin-user-card-telegram')));
  assert.deepEqual(main.children[2].children.map(b => b.textContent), ['Сообщения · 51', 'Избранное · 4']);
  assert.equal(actions.children.length, 2);
  const [profile, activity] = actions.children;
  assert.equal(profile.tagName, 'A');
  assert.equal(profile.children[1].textContent, 'Профиль');
  assert.equal(profile.href, '/telegram/profile.html?user=233&back=%2Ftelegram%2Fadmin-users.html');
  assert.equal(activity.tagName, 'A');
  assert.equal(activity.children[1].textContent, 'Активность');
  assert.equal(activity.href, '/telegram/admin-user-activity.html?user=233');
  assert.equal(profile.handlers.click, undefined);
  assert.equal(activity.handlers.click, undefined);
  main.handlers.click();
  assert.deepEqual(opened, ['https://t.me/ArturMusin']);
});

test('no Telegram handle means no misleading icon or Telegram tap but both admin links remain', async () => {
  const { list, opened } = await boot();
  const [main, actions] = list.children[1].children;
  assert.equal(main.tagName, 'DIV');
  assert.equal(main.handlers.click, undefined);
  assert.ok(!main.children[0].children.some(el => el.className?.includes('admin-user-card-telegram')));
  assert.equal(actions.children.length, 2);
  assert.deepEqual(opened, []);
});

test('moderation staff still cannot see or request activity or survey data, but can open Telegram and profile', async () => {
  const { list, requests, opened } = await boot({ admin: false, profileSummary: { employed: true } });
  assert.equal(requests[0].includeActivity, false);
  assert.equal(requests[0].includeProfileSummary, false);
  const [main, actions] = list.children[0].children;
  assert.equal(main.children.length, 2);
  assert.equal(actions.children.length, 1);
  assert.equal(actions.children[0].children[1].textContent, 'Профиль');
  main.handlers.click();
  assert.deepEqual(opened, ['https://t.me/ArturMusin']);
});

test('survey displays compact read-only icons and only stored answers, including false', async () => {
  const profileSummary = { employed: true, is_student: false, birth_year: 1983, zodiac_sign: 'libra' };
  const { list, opened } = await boot({ profileSummary });
  const [main, actions] = list.children[0].children;
  const row = main.children[2];
  assert.equal(row.className, 'admin-card-profile-summary');
  assert.deepEqual(row.children.map(item => item.children[1].textContent), ['Работает', 'Не учится', '1983', 'Весы']);
  assert.match(row.children[0].children[0].innerHTML, /briefcase/);
  assert.match(row.children[1].children[0].innerHTML, /graduationCap/);
  assert.match(row.children[1].className, /is-negative/);
  assert.match(row.children[2].children[0].innerHTML, /cake/);
  assert.equal(row.children[2].title, 'Год рождения');
  assert.match(row.children[3].children[0].textContent, /♎/);
  assert.ok(row.children.every(item => item.tagName === 'SPAN' && !item.handlers.click));
  assert.equal(main.children[3].className, 'admin-card-activity');
  assert.equal(actions.children.length, 2);
  main.handlers.click();
  assert.deepEqual(opened, ['https://t.me/ArturMusin']);
});

test('unknown or invalid survey data does not create misleading labels or guess zodiac', async () => {
  for (const profileSummary of [null, {}, { employed: null, is_student: null, birth_year: null, zodiac_sign: null },
    { employed: 'true', is_student: 0, birth_year: 0, zodiac_sign: '__proto__' }]) {
    const { list } = await boot({ profileSummary });
    assert.ok(!list.children[0].children[0].children.some(el => el.className === 'admin-card-profile-summary'));
  }
  const { list } = await boot({ profileSummary: { employed: false, is_student: true } });
  assert.deepEqual(list.children[0].children[0].children[2].children.map(el => el.children[1].textContent), ['Не работает', 'Учится']);
});

test('survey labels are localized and the API requests exactly the opted-in summary', async () => {
  const profileSummary = { employed: true, is_student: false, birth_year: 1983, zodiac_sign: 'libra' };
  for (const [lang, labels] of [['en', ['Works', 'Not studying', '1983', 'Libra']], ['uz', ['Ishlaydi', 'O‘qimaydi', '1983', 'Mezon']]]) {
    const { list } = await boot({ lang, profileSummary });
    assert.deepEqual(list.children[0].children[0].children[2].children.map(el => el.children[1].textContent), labels);
  }
  const calls = [];
  const context = vm.createContext({ fetchJsonAuth: (path, options) => calls.push({ path, options }) });
  vm.runInContext(api.slice(api.indexOf('function fetchAdminUsers('), api.indexOf('/** Telegram visitors')), context);
  context.fetchAdminUsers({ includeProfileSummary: true });
  context.fetchAdminUsers();
  assert.equal(calls[0].path, '/users');
  assert.equal(calls[0].options.params.includeProfileSummary, 1);
  assert.equal(calls[1].options.params.includeProfileSummary, undefined);
  assert.match(css, /\.admin-card-profile-summary\s*\{[^}]*flex-wrap:\s*wrap/s);
});

test('buttons are localized and retain at least 44px tap targets', async () => {
  for (const [lang, labels] of [['en', ['Profile', 'Activity']], ['uz', ['Profil', 'Faollik']]]) {
    const { list } = await boot({ lang });
    assert.deepEqual(list.children[0].children[1].children.map(el => el.children[1].textContent), labels);
  }
  assert.match(css, /\.admin-user-card-action\s*\{[^}]*min-height:\s*44px/s);
  assert.match(css, /\.admin-user-card-actions\s*\{[^}]*border-top:/s);
});
