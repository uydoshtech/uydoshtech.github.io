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

test('separate status, billing period, estimate and room/apartment budgets', () => {
  ctx.window = ctx;
  for (const lang of ['ru', 'uz', 'en']) {
    vm.runInContext(fs.readFileSync('assets/i18n/' + lang + '.js', 'utf8'), ctx);
    ctx.t = key => ctx.I18N[lang][key];
    for (const price_status of ['negotiable','free','unknown']) {
      assert.ok(ctx.formatPrice({price_status}, lang));
      assert.equal(ctx.priceSuffixText({price_status}, lang), '');
    }
    assert.equal(ctx.formatPrice({price:99,price_is_estimate:true}, lang), '≈$99');
    const row = {budget_options:{per_room:{max:300},total:{min:500,max:600}}};
    assert.match(ctx.budgetLabels(row, lang)[0], /\$300/);
    assert.match(ctx.budgetLabels(row, lang)[1], /\$500–\$600/);
  }
});

test('national display converts USD-scale listing prices with the CBU rate', () => {
  ctx.window = ctx;
  vm.runInContext(fs.readFileSync('assets/i18n/ru.js', 'utf8'), ctx);
  ctx.t = key => ctx.I18N.ru[key];
  ctx.setUzsPerUsd(12000);
  ctx.setPriceDisplayCurrency('national');
  assert.equal(ctx.formatPrice({ price: 750 }, 'ru'), '9M сум');
  assert.equal(ctx.formatPrice({ price: 125, min_price: 100, max_price: 125 }, 'ru'), '1,2M–1,5M сум');
  ctx.setPriceDisplayCurrency('usd');
  assert.equal(ctx.formatPrice({ price: 750 }, 'ru'), '$750');
});

test('occupancy rates and shared ceilings have distinct labels', () => {
  ctx.window = ctx;
  vm.runInContext(fs.readFileSync('assets/i18n/ru.js','utf8'), ctx);
  ctx.t = key => ctx.I18N.ru[key];
  const listing = {budget_options:{rates:[{kind:'room',amount:200,month:7},{kind:'bed',amount:100}]}};
  assert.equal(ctx.formatPrice(listing,'ru'),'Варианты оплаты');
  assert.equal(ctx.budgetLabels(listing,'ru')[0], 'Отдельная комната $200 · с июля');
  assert.equal(ctx.formatPrice({listing_type_id:3, price_basis:'total', price:500,max_price:500},'ru'),'до $500');
});
