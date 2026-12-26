const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('listing details show the room count as a beige pill beside the type label', () => {
  const detail = fs.readFileSync('assets/listing-detail.js', 'utf8');
  const css = fs.readFileSync('assets/listing-detail.css', 'utf8');
  assert.match(detail, /class="badge badge-rooms"/);
  assert.match(detail, /filter\.rooms\.\$\{roomsCount\}/);
  assert.match(detail, /filter\.rooms\.5plus/);
  assert.match(detail, /class="listing-type-row"/);
  assert.doesNotMatch(detail, /factBits\.push\(`<span class="fact">\$\{rooms >= 5 \? '5\+' : rooms\}/);
  assert.match(css, /\.badge\.badge-rooms \{[\s\S]*?background:\s*#e8d3b0;/);
  assert.match(css, /\.badge\.badge-rooms \{[\s\S]*?border:\s*1px solid #9ca3af;/);
});
