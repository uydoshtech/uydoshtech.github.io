const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assets = path.join(__dirname, '../assets');

for (const initial of ['uz', 'ru', 'en']) {
  test(`all languages are available for in-place switches starting in ${initial}`, () => {
    let language = initial;
    const loaded = [];
    const context = vm.createContext({
      getLang: () => language,
      UyDosh: {},
      document: {
        readyState: 'loading',
        currentScript: { src: 'https://example.test/assets/uydosh-i18n.js?v=test' },
        addEventListener() {},
        write(markup) {
          const code = markup.match(/i18n\/(uz|ru|en)\.js/)[1];
          loaded.push(code);
          vm.runInContext(fs.readFileSync(path.join(assets, `i18n/${code}.js`), 'utf8'), context);
        },
      },
    });
    context.window = context;
    vm.runInContext(fs.readFileSync(path.join(assets, 'uydosh-i18n.js'), 'utf8'), context);
    assert.deepEqual(loaded, ['uz', 'ru', 'en']);
    for (const next of ['en', 'ru', 'uz', 'en']) {
      language = next;
      assert.equal(context.UyDosh.t('profile.save'), context.I18N[next]['profile.save']);
    }
    assert.equal(context.UyDosh.t('profile.nameOrNickname'), 'Name or nickname');
    assert.equal(context.UyDosh.t('profile.gender'), 'Gender');
    assert.equal(context.UyDosh.t('profile.save'), 'Save');
  });
}

test('profile switch overrides the bot language before notifying listeners', () => {
  const core = fs.readFileSync(path.join(assets, 'uydosh-core.js'), 'utf8');
  const location = new URL('https://example.test/telegram/profile.html?lang=ru&id=5#basic');
  const context = vm.createContext({
    URL, URLSearchParams, location, LANGS: ['ru','uz','en'],
    history: { replaceState(_, title, url) { location.href = url.href; } },
    localStorage: { setItem() {} },
    CustomEvent: class {},
    document: { documentElement: {}, dispatchEvent() {
      assert.equal(context.getLang(), 'en');
    } },
  });
  vm.runInContext(core.slice(core.indexOf('function isMiniAppPage('), core.indexOf('function localized(')), context);
  context.setLang('en');
  assert.equal(location.search, '?lang=en&id=5');
  assert.equal(location.hash, '#basic');
});

test('Mini App labels and attributes have translations in every dictionary', () => {
  const context = vm.createContext({});
  context.window = context;
  const pages = path.join(assets, '../telegram');
  const keys = new Set();
  for (const name of fs.readdirSync(pages).filter(name => name.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(pages, name), 'utf8');
    for (const match of html.matchAll(/data-i18n(?:-title|-placeholder|-aria-label)?="([^"]+)"/g)) keys.add(match[1]);
  }
  for (const lang of ['ru','en','uz']) {
    vm.runInContext(fs.readFileSync(path.join(assets, 'i18n', lang + '.js'), 'utf8'), context);
    Object.keys(context.I18N[lang]).forEach(key => keys.add(key));
  }
  for (const [lang, dict] of Object.entries(context.I18N)) {
    for (const key of keys) assert.ok(key in dict, lang + ' ' + key);
  }
});
