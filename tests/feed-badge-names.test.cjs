const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('group card badges use the new names and keep occupancy numbers', () => {
  const ru = fs.readFileSync('assets/i18n/ru.js', 'utf8');
  const core = fs.readFileSync('assets/uydosh-core.js', 'utf8');
  assert.match(ru, /'card\.type\.groupOccupancy': 'Ищем жильё вместе \{n\}\/\{m\}'/);
  assert.match(ru, /'card\.housing\.withApartment': 'Есть квартира'/);
  assert.match(ru, /'card\.photoGender\.male': 'Ищем парня'/);
  assert.match(ru, /'card\.photoGender\.female': 'Ищем девушку'/);
  assert.match(core, /card\.type\.lookingTogether/);
  assert.doesNotMatch(ru, /'card\.photoGender\.male': 'Соседа'/);
  assert.doesNotMatch(ru, /'card\.housing\.withApartment': 'Квартира уже есть'/);
});
