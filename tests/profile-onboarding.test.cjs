const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const mini = fs.readFileSync('assets/uydosh-mini-app.js','utf8');
const api = fs.readFileSync('assets/uydosh-api.js','utf8');

test('ask only for missing profile answers, preserving a negative employment answer', () => {
  const ctx = vm.createContext({});
  vm.runInContext(mini.slice(mini.indexOf('function missingWelcomeFields'),mini.indexOf('async function showProfileOnboarding')),ctx);
  const missing = profile => [...ctx.missingWelcomeFields(profile)];
  for (const is_student of [true, false]) {
    assert.ok(!missing({is_student}).includes('is_student'));
  }
  const needsRegion = profile => missing(profile).includes('region_id');
  assert.equal(needsRegion({tashkent_status:'other_region'}), true);
  assert.equal(needsRegion({tashkent_status:'other_region',region_id:1}), true);
  assert.equal(needsRegion({tashkent_status:'other_region',region_id:12}), false);
  for (const status of ['local','relocated','planning',null]) {
    assert.equal(needsRegion({tashkent_status:status}), false);
  }
  assert.deepEqual(missing({}), ['gender','birth_year','is_student','employed','tashkent_status']);
  assert.deepEqual(missing({gender:2,birth_year:2001,employed:false}), ['is_student','tashkent_status']);
  assert.deepEqual(missing({gender:1,birth_year:1999,employed:false,university_id:24}), ['tashkent_status']);
  assert.deepEqual(missing({gender:1,birth_year:1999,employed:false,university_id:24,tashkent_status:'planning'}), []);
});

test('only a new profile opens the wizard, after the session is established', async () => {
  let user, token;
  const opened = [];
  const payload = {user:{id:12}, profile:{gender:null}, sessionToken:'sample'};
  const ctx = vm.createContext({
    getTelegramInitData: () => 'example', API_BASE: '',
    fetch: async () => ({ok:true,json:async()=>payload}),
    setSessionUserId(id){ user = id; },setSessionToken(value){ token = value; },setSessionUserRole(){},
    async showProfileOnboarding(id, profile){opened.push({id,profile,user,token});},
  });
  const i = api.indexOf('async function doAuthenticateTelegramMiniApp');
  vm.runInContext(api.slice(i,api.indexOf('async function ensureTelegramMiniAppSession',i)),ctx);
  await ctx.doAuthenticateTelegramMiniApp();
  assert.equal(opened.length,0);
  payload.showProfileOnboarding = true;
  user = token = null;
  await ctx.doAuthenticateTelegramMiniApp();
  assert.deepEqual(opened,[{id:12, profile:payload.profile,user:12,token:'sample'}]);
});
