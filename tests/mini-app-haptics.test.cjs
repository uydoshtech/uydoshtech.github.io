const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('assets/uydosh-mini-app.js', 'utf8');
function setup() {
  const calls = [];
  const listeners = {};
  const document = {
    documentElement: { dataset: {} },
    addEventListener(type, fn, capture) {
      assert.equal(capture, true);
      assert.ok(!listeners[type], 'only one listener per event');
      listeners[type] = fn;
    },
  };
  const haptic = Object.fromEntries(['selection', 'light', 'heavy'].map(key => [key, () => calls.push(key)]));
  const context = vm.createContext({ document, window: { UyDosh: { haptic } } });
  vm.runInContext(source.slice(source.indexOf('const MINI_APP_SELECTION_SELECTOR'), source.indexOf('// --- Single active')), context);
  context.bindMiniAppHapticFeedback();
  context.bindMiniAppHapticFeedback();
  function tap(selector, override, disabled = false) {
    const el = {
      matches: list => list === ':disabled' ? disabled : list.split(', ').includes(selector),
      closest: () => override ? { getAttribute: () => override } : null,
      getAttribute: () => null,
    };
    listeners.click({ target: { closest: list => el.matches(list) ? el : null } });
  }
  return { tap, calls, listeners };
}

test('delegated taps respect custom feedback, disabled controls and opt-outs', () => {
  const { tap, calls } = setup();
  for (const selector of ['button', 'summary', '[role="link"]']) tap(selector);
  for (const selector of ['input[type="radio"]', 'input[type="checkbox"]', '[aria-pressed]']) tap(selector);
  tap('button', 'heavy');
  tap('button', 'none');
  tap('button', null, true);
  tap('span');
  assert.deepEqual(calls, ['light', 'light', 'light', 'selection', 'selection', 'selection', 'heavy']);
});

test('select changes use selection feedback without duplicating checkbox changes', () => {
  const { calls, listeners } = setup();
  for (const selector of ['select:enabled', 'input[type="checkbox"]']) {
    listeners.change({ target: { matches: s => s === selector, getAttribute: () => null, closest: () => null } });
  }
  assert.deepEqual(calls, ['selection']);
});
