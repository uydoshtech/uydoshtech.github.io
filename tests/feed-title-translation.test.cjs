const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');

const source = fs.readFileSync('assets/city-radar-ui.js', 'utf8');
const start = source.indexOf('function feedTranslationPayload');
const end = source.indexOf('async function localizeFeed');
const context = vm.createContext({});
vm.runInContext(`${source.slice(start, end)}\nthis.feedTranslationPayload = feedTranslationPayload;\nthis.splitFeedTranslation = splitFeedTranslation;`, context);

function split(text, count) {
  const parts = context.splitFeedTranslation(text, count);
  return parts && [...parts];
}

const titles = ["Zakovat Quizning 41-o'yini", 'Yangi yil Art Bazaar yarmarkasi'];

test('feed titles are sent as a numbered list', () => {
  assert.equal(context.feedTranslationPayload(titles), "1. Zakovat Quizning 41-o'yini\n\n2. Yangi yil Art Bazaar yarmarkasi");
});

test('a numbered model reply maps back onto the same cards', () => {
  assert.deepEqual(
    split("1. 41-я игра Zakovat Quiz\n\n2. Новогодняя ярмарка Art Bazaar", 2),
    ['41-я игра Zakovat Quiz', 'Новогодняя ярмарка Art Bazaar'],
  );
});

test('blank lines still split a reply that dropped the numbers', () => {
  assert.deepEqual(
    split('41-я игра Zakovat Quiz\n\nНовогодняя ярмарка Art Bazaar', 2),
    ['41-я игра Zakovat Quiz', 'Новогодняя ярмарка Art Bazaar'],
  );
});

test('a record separator left by an older request still splits', () => {
  assert.deepEqual(
    split('41-я игра Zakovat Quiz\n\u241e\nНовогодняя ярмарка Art Bazaar', 2),
    ['41-я игра Zakovat Quiz', 'Новогодняя ярмарка Art Bazaar'],
  );
});

test('one title uses the whole reply', () => {
  assert.deepEqual(split('1. 41-я игра Zakovat Quiz', 1), ['41-я игра Zakovat Quiz']);
});

test('a joined reply is rejected instead of assigning one title to every card', () => {
  assert.equal(split('41-я игра Zakovat Quiz и новогодняя ярмарка Art Bazaar', 2), null);
});
