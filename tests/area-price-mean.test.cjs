const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

const context = {
  window: { UyDoshDiscovery: { typeCode: () => 'apartment_rent' } },
  UyDosh: {
    escapeHtml: String, getLang: () => 'ru', formatPrice: ({price}) => '$' + price,
    t: key => key + ' {amount} {percent}',
  },
};
vm.runInNewContext(fs.readFileSync('assets/listing-detail-discovery.js','utf8'), context);
const { areaPricesHtml } = context.window.UyDoshListingDiscovery;
const location = { listing_type_id: 5, mean: 600, median: 450, sample_count: 3 };
const listing = { listing_type_id: 5, price: 750, price_basis: 'total', price_status: 'priced',
  area_price_stats: { location } };

test('district comparison uses the arithmetic mean for both amount and percentage', () => {
  const html = areaPricesHtml(listing);
  assert.match(html, /\$600/);
  assert.match(html, /aboveMean.*<strong>25<\/strong>/);
  assert.doesNotMatch(html, /\$450/);
});

test('no room or group price comparison or legacy mixed benchmark', () => {
  for (const patch of [{private_room:true}, {price_basis:'per_room'}, {listing_type_id:2}]) {
    assert.doesNotMatch(areaPricesHtml({...listing,...patch}), /discovery-price-compare/);
  }
  for (const patch of [{sample_count:2},{listing_type_id:0}]) {
    assert.doesNotMatch(areaPricesHtml({...listing,area_price_stats:{location:{...location,...patch}}}), /\$600/);
  }
});
