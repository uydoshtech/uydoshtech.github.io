const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const directory = fs.readFileSync('assets/telegram-admin-directory.js', 'utf8');
const css = fs.readFileSync('assets/telegram-admin.css', 'utf8');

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

async function boot({ admin = true, lang = 'ru', session = true } = {}) {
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
          sentMessagesCount: 51, favoritesCount: 4, lastActiveAt: '2026-12-31T12:45:00Z' },
        { id: 946, email: 'example@example.test' },
      ];
    },
  };
  const window = { UyDosh, Telegram: { WebApp: { openTelegramLink: url => opened.push(url) } } };
  const document = { readyState: 'complete', querySelector: () => root,
    createElement: tag => new Element(tag), addEventListener() {} };
  vm.runInNewContext(directory, { window, document, UyDosh, URLSearchParams,
    location: { search: '' }, localeTag: () => 'ru-RU', getLang: () => lang,
    t: key => key === 'profile.title' ? { ru: 'Профиль', en: 'Profile', uz: 'Profil' }[lang] : key,
    IntersectionObserver: class { observe() {} }, console });
  await new Promise(resolve => setImmediate(resolve));
  return { list, opened, requests };
}

test('one card contains separate Telegram, profile and activity targets', async () => {
  const { list, opened, requests } = await boot();
  assert.equal(list.children.length, 2);
  assert.equal(requests[0].includeActivity, true);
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

test('moderation staff still cannot see or request activity, but can open Telegram and profile', async () => {
  const { list, requests, opened } = await boot({ admin: false });
  assert.equal(requests[0].includeActivity, false);
  const [main, actions] = list.children[0].children;
  assert.equal(main.children.length, 2);
  assert.equal(actions.children.length, 1);
  assert.equal(actions.children[0].children[1].textContent, 'Профиль');
  main.handlers.click();
  assert.deepEqual(opened, ['https://t.me/ArturMusin']);
});

test('buttons are localized and retain at least 44px tap targets', async () => {
  for (const [lang, labels] of [['en', ['Profile', 'Activity']], ['uz', ['Profil', 'Faollik']]]) {
    const { list } = await boot({ lang });
    assert.deepEqual(list.children[0].children[1].children.map(el => el.children[1].textContent), labels);
  }
  assert.match(css, /\.admin-user-card-action\s*\{[^}]*min-height:\s*44px/s);
  assert.match(css, /\.admin-user-card-actions\s*\{[^}]*border-top:/s);
});
