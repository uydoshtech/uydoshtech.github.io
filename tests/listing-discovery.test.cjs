const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({ window: {}, URLSearchParams });
vm.runInContext(fs.readFileSync('assets/listing-discovery.js', 'utf8'), context);
const D = context.window.UyDoshDiscovery;
const plain = value => JSON.parse(JSON.stringify(value));
const group = { id: 10, price: 100, min_price: 80, max_price: 120, group_size_target: 3,
  group_context: { is_group_forming: true, is_member: true, group_member_count: 2,
    group_forming_status: 'open', group_progress: { can_view_shortlist: true } } };

test('similar search carries type, station ahead of district, and 20% price band', () => {
  assert.deepEqual(plain(D.similarFilters({ listing_type_id: 2, price: 500, subway_station: { id: 4 }, location: { id: 7 } })),
    { listingTypeId: 2, subwayStationId: 4, minPrice: 400, maxPrice: 600 });
});
test('similar search falls back to district and omits missing price', () => {
  assert.deepEqual(plain(D.similarFilters({ listing_type_id: 2, price: 0, location: { id: 7 } })), { listingTypeId: 2, locationId: 7 });
});
test('search URLs round-trip context and reject malformed price ranges', () => {
  const link = D.searchUrl({ id: 42, listing_type_id: 2, price: 500 }, { group: 10 });
  const filters = D.readSearch(link.split('?')[1]);
  assert.equal(filters.group, 10); assert.equal(filters.exclude, 42); assert.equal(filters.minPrice, 400);
  assert.equal(D.readSearch('?search=similar&minPrice=900&maxPrice=1').minPrice, null);
  assert.equal(D.readSearch('?search=similar&subwayStationId=-1').subwayStationId, null);
  assert.equal(D.readSearch('?search=similar&minPrice=0').minPrice, 0);
});
test('group search presets the total upper budget without excluding cheaper housing', () => {
  const parsed = D.readSearch(D.searchUrl(group, { group: 10, housing: true }).split('?')[1]);
  assert.equal(parsed.listingTypeId, 5); assert.equal(parsed.minPrice, null); assert.equal(parsed.maxPrice, 360);
});
test('budget comparison uses target size and explicit ranges without hidden tolerance', () => {
  const budget = D.budget(group, { price: 360 });
  assert.equal(budget.fit, 'fits'); assert.equal(budget.share.max, 120); assert.equal(budget.total.max, 360);
  assert.equal(D.budget(group, { price: 361 }).fit, 'above');
  assert.equal(D.budget(group, { min_price: 300, max_price: 400 }).fit, 'partial');
});
test('missing budget or group size never produces a false fit', () => {
  assert.equal(D.budget({ price: 0, group_size_target: 3 }, { price: 300 }), null);
  assert.equal(D.budget({ price: 100 }, { price: 300 }), null);
});
test('shortlists require membership, minimum group size, and server capability', () => {
  assert.equal(D.canShortlist(group), true);
  assert.equal(D.canShortlist({ ...group, group_context: { ...group.group_context, is_member: false } }), false);
  assert.equal(D.canShortlist({ ...group, group_context: { ...group.group_context, group_member_count: 1 } }), false);
  assert.equal(D.canShortlist({ ...group, group_context: { ...group.group_context, group_forming_status: 'closed' } }), false);
});
test('list and map API requests forward station and price filters, including zero minimum', async () => {
  const calls = [];
  const source = fs.readFileSync('assets/uydosh-api.js', 'utf8');
  const api = vm.createContext({ fetchJson: (path, params) => calls.push({ path, params }) });
  for (const name of ['fetchListings', 'fetchListingsForMap']) {
    const start = source.indexOf(`function ${name}(`);
    const end = source.indexOf('\n}\n', start) + 2;
    vm.runInContext(source.slice(start, end), api);
    api[name]({ subwayStationId: 4, minPrice: 0, maxPrice: 600, locationIds:[4,9], subwayStationIds:[2,8] });
  }
  for (const call of calls) {
    assert.equal(call.params.subwayStationId, 4);
    assert.equal(call.params.locationIds, "4,9"); assert.equal(call.params.subwayStationIds, "2,8");
    assert.equal(call.params.minPrice, 0); assert.equal(call.params.maxPrice, 600);
  }
});

test('group apartment search omits gender and carries every selected district', () => {
 const parsed = D.readSearch(D.searchUrl({...group, gender: 1, location_id:4, search_locations:[{id:4},{id:9},{id:4}]}, {group:10,housing:true}).split('?')[1]);
 assert.equal(parsed.gender,null); assert.deepEqual(plain(parsed.locationIds),[4,9]); assert.equal(parsed.locationId,null);
});
test('group search carries selected stations instead of legacy district', () => {
 const parsed = D.readSearch(D.searchUrl({...group, gender:2, location_id:4, search_subway_stations:[{id:2},{id:8}]}, {group:10,housing:true}).split('?')[1]);
 assert.equal(parsed.gender,null); assert.deepEqual(plain(parsed.subwayStationIds),[2,8]); assert.equal(parsed.locationId,null);
});

test('radius search round-trips and replaces old district and station filters', () => {
 const search_area = {latitude:41.31,longitude:69.28,radiusKm:1};
 const url = D.searchUrl({...group, search_area, subway_station:{id:4},search_locations:[{id:2}]},{housing:true});
 const result = D.readSearch(url.slice(url.indexOf('?')));
 assert.deepEqual(plain(result.searchArea),search_area);
 assert.deepEqual(plain(result.locationIds),[]);
 assert.equal(result.subwayStationId,null);
});


test('legacy group housing links select apartments and discard gender', () => {
  for (const query of ['?search=group&group=10&listingTypeId=2&gender=1&maxPrice=600', '?search=group&listingTypeId=5&gender=2&maxPrice=600']) {
    const parsed = D.readSearch(query);
    assert.equal(parsed.listingTypeId, 5);
    assert.equal(parsed.gender, null);
    assert.equal(parsed.maxPrice, 600);
  }
  const similar = D.readSearch('?search=similar&listingTypeId=2&gender=1');
  assert.equal(similar.listingTypeId, 2);
  assert.equal(similar.gender, 1);
  const url = D.searchUrl({...group, gender: 1}, {group: 10, housing: true});
  assert.equal(new URLSearchParams(url.split('?')[1]).has('gender'), false);
});

test('roommate prices are already per person, including legacy and estimated shares', () => {
  const trio = { group_size_target: 3, min_price: 150, max_price: 200 };
  for (const attrs of [
    { price_basis: 'per_person', first_month_price: 170, rent_total: 450 },
    { price_basis: 'estimated_per_person' }, { listing_type_id: 2 },
    { listing_type: { code: 'roommate_needed' } }, { housing_status: 'with_apartment' },
  ]) {
    const result = D.budget(trio, { price: 150, ...attrs });
    assert.deepEqual(plain(result.share), { min: 150, max: 150 });
    assert.equal(result.fit, 'fits');
    assert.deepEqual(plain(result.total), { min: 450, max: 600 });
    assert.equal(D.budget(trio, { price: 201, ...attrs }).fit, 'above');
    assert.equal(D.budget(trio, { min_price: 180, max_price: 230, ...attrs }).fit, 'partial');
  }
});

test('only whole rents are divided, with explicit basis taking priority', () => {
  for (const attrs of [{listing_type_id: 5}, {listing_type_code: 'apartment_rent'},
    {listing_type_id: 2, price_basis: 'total'}]) {
    assert.equal(D.budget(group, {price: 450, ...attrs}).share.min, 150);
  }
});

test('personal rent is shown against a personal budget in both budget panels', () => {
  const ctx = vm.createContext({ window: { UyDoshDiscovery: D }, UyDosh: {
    escapeHtml: String, getLang: () => 'ru', formatPrice: row => '$' + row.price,
    t: key => ({'discovery.personalRent':'{amount} per person', 'discovery.personalBudget':'Budget {amount}'})[key] || key,
  } });
  vm.runInContext(fs.readFileSync('assets/listing-detail-discovery.js', 'utf8'), ctx);
  for (const showStatus of [true, false]) {
    const html = ctx.window.UyDoshListingDiscovery.budgetHtml(
      {group_size_target: 3, min_price: 150, max_price: 200},
      {price: 150, first_month_price: 170, listing_type_id: 2}, { showStatus });
    assert.match(html, />\$150<\/strong> per person/);
    assert.match(html, /Budget \$150–\$200/);
    assert.doesNotMatch(html, /\$50\b/);
  }
});

test('a room or an ambiguous offer cannot be divided by unrelated group size', () => {
  for (const price_basis of ['per_room', 'unspecified']) {
    assert.equal(D.budget(group, { listing_type_id: 2, price: 400, price_basis }), null);
  }
});

test('never computes a monthly share from a non-priced status or alternative budgets', () => {
  for (const row of [{price_status:'free'}, {price_status:'negotiable'}, {price_status:'unknown'}, {budget_options:{}}]) {
    assert.equal(D.budget(group, {...row, price:150, min_price:100,max_price:150}), null);
  }
});

test('a shared ceiling stays fixed when group size changes', () => {
  for (const size of [2,3,4]) {
    const g = {listing_type_id:3, price_basis:'total', price:500, group_size_target:size};
    assert.equal(D.readSearch(D.searchUrl(g, {housing:true}).split('?')[1]).maxPrice, 500);
    assert.equal(D.budget(g, {price:501, price_basis:'total'}).fit, 'above');
    assert.equal(D.budget(g, {price:500, price_basis:'total'}).perPerson.max, 500 / size);
  }
});
