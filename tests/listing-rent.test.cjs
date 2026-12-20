const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('assets/uydosh-core.js', 'utf8');
const ctx = vm.createContext({});
vm.runInContext(source.slice(source.indexOf('function formatAmount('), source.indexOf('function listingViewsCountText(')), ctx);

test('budget displays both bounds only when consistent with the saved price', () => {
  assert.equal(ctx.formatPrice({price:125,min_price:100,max_price:125}, 'ru'), '$100–$125');
  assert.equal(ctx.formatPrice({price:300,min_price:100,max_price:300}, 'ru'), '$100–$300');
  assert.equal(ctx.formatPrice({price:225,min_price:100,max_price:125}, 'ru'), '$225');
  assert.equal(ctx.formatPrice({price:null}, 'ru'), '');
});

test('introductory charge is separate from monthly rent', () => {
  const row = {first_month_price:250,price:200};
  assert.equal(ctx.firstMonthAmount(row, 'ru'), '$250');
  assert.equal(ctx.formatPrice(row, 'ru'), '$200');
  assert.equal(ctx.firstMonthAmount({price:null,first_month_price:125}, 'ru'), '$125');
  assert.equal(ctx.firstMonthAmount({price:150}, 'ru'), '');
  assert.equal(ctx.firstMonthAmount({price:150,first_month_price:150}, 'ru'), '');
});
