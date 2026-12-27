const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('the main feed no longer shows the concierge button', () => {
  for (const file of ['telegram/index.html', 'index.html']) {
    const html = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(html, /concierge-banner/);
    assert.doesNotMatch(html, /concierge\.html/);
  }
});

test('Yalaev apartment details keep the fixed-fee search label and open the concierge screen', () => {
  const detail = fs.readFileSync('assets/listing-detail.js', 'utf8');
  const ru = fs.readFileSync('assets/i18n/ru.js', 'utf8');
  const css = fs.readFileSync('assets/listing-detail.css', 'utf8');
  assert.match(detail, /function isYalaevApartmentRent/);
  assert.match(detail, /handle === 'laev_al'/);
  assert.match(detail, /concierge\.banner/);
  assert.match(detail, /\/telegram\/concierge\.html\?back=/);
  assert.match(ru, /concierge\.banner': 'Подбор квартиры за фикс-цену'/);
  assert.doesNotMatch(ru, /concierge\.banner': 'Консьерж'/);
  assert.match(css, /\.detail-concierge-btn[\s\S]*calc\(\(100vw - 1000px\) \/ 2\)/);
  assert.match(css, /html\.has-detail-contact \.detail-concierge-btn/);
});

test('concierge screen uses the $85 price and replaces itself on back', () => {
  const page = fs.readFileSync('telegram/concierge.html', 'utf8');
  const ru = fs.readFileSync('assets/i18n/ru.js', 'utf8');
  assert.match(page, /\$85/);
  assert.doesNotMatch(page, /\$99/);
  assert.match(ru, /concierge\.headline': "Квартира под ваши запросы за \$85"/);
  assert.match(page, /location\.replace\(conciergeBackTarget\(\)\)/);
  assert.doesNotMatch(page, /history\.back\(/);
});
