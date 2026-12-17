const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const api = fs.readFileSync('assets/uydosh-api.js','utf8');
const feed = fs.readFileSync('assets/telegram-feed.js','utf8');
const fn = (name) => feed.match(new RegExp('(?:async )?function '+name+'\\([^]*?\\n}'))[0];

test('location reads coalesce only within the same session and expire after writes', async () => {
  let token = 'one', calls = 0;
  const ctx = vm.createContext({ getSessionToken: () => token, fetchJsonAuth: async () => ++calls });
  vm.runInContext(api.slice(api.indexOf('let friendSettingsRead;'), api.indexOf('function publishFriendLiveLocation')), ctx);
  await Promise.all(Array.from({length:5}, () => ctx.fetchFriendLocationSettings()));
  assert.equal(calls,1);
  token = 'two';
  assert.equal(await ctx.fetchFriendLocationSettings(),2);
  await ctx.updateFriendLocationSettings({enabled:false});
  assert.equal(await ctx.fetchFriendLocationSettings(),4);
});
test('restore ten pages without a single replay request', async () => {
  const items = Array.from({length:100}, (_,id)=>({id}));
  const state = { page:0 };
  const ctx = vm.createContext({ state, loadGeneration:1, FEED_SCROLL_RESTORE_MAX_PAGES:30, PAGE_SIZE:10,
    takeFeedScrollState:()=>({page:10, scrollY:0, snapshot:{filters:'a',page:10,items,totalPages:25}}),
    feedFiltersSignature:()=> 'a', renderAll(){}, clearStatus(){}, markFeedPainted(){}, performance:{},
    loadMore(){assert.fail('Unexpected replay');} });
  vm.runInContext(fn('restoreFeedScrollOrLoad'),ctx);
  await ctx.restoreFeedScrollOrLoad();
  assert.equal(state.page,10);
  assert.equal(state.items.length,100);
});
test('only CDN listing JPEGs use previews',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(fn('feedCoverUrl'),ctx);
  const url='https://d209xrpmuvrbjf.cloudfront.net/listings/4/1.jpg';
  assert.equal(ctx.feedCoverUrl(url),url.replace('.jpg','.feed.webp'));
  assert.equal(ctx.feedCoverUrl('/images/defaults/a.jpg'),'/images/defaults/a.jpg');
});
test('public card cache omits account details, coordinates and description',()=>{
  const ctx=vm.createContext({feedCardTitle:r=>r.title});
  vm.runInContext(fn('cacheCard'),ctx);
  const json=JSON.stringify(ctx.cacheCard({id:1, user:{email:'private'},description:'private',address_latitude:42}));
  assert.doesNotMatch(json,/private|latitude/);
});
test('cached feed requires exact filters and freshness',()=>{
  let time=0, filters='a';
  const saved={filters:'a',ts:0,page:1,items:[{id:1}]};
  const ctx=vm.createContext({PAGE_SIZE:10,FIRST_FEED_KEY:'test',discoverySearch:null,isHostelsOnlyFilter:()=>false,
    feedFiltersSignature:()=>filters,localStorage:{getItem:()=>JSON.stringify(saved)}, Date:{now:()=>time}});
  vm.runInContext(fn('readFirstFeed'),ctx);
  assert.equal(ctx.readFirstFeed().items.length,1);
  filters='b'; assert.equal(ctx.readFirstFeed(),null);
  filters='a';time=120001;assert.equal(ctx.readFirstFeed(),null);
});
