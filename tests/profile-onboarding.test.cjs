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
  assert.deepEqual(missing({}), ['acquisition_source','gender','birth_year','is_student','employed','tashkent_status']);
  assert.deepEqual(missing({acquisition_source:'threads',gender:2,birth_year:2001,employed:false}), ['is_student','tashkent_status']);
  assert.deepEqual(missing({acquisition_source:'instagram',gender:1,birth_year:1999,employed:false,university_id:24}), ['tashkent_status']);
  assert.deepEqual(missing({acquisition_source:'other',gender:1,birth_year:1999,employed:false,university_id:24,tashkent_status:'planning'}), []);
});

test('source choices show Threads, Instagram, and Other icons', () => {
  assert.match(mini, /welcome-source-choice welcome-source-/);
  assert.match(mini, /threads: '<svg viewBox="0 0 24 24"/);
  assert.match(mini, /instagram: '<svg viewBox="0 0 24 24"/);
  assert.match(mini, /other: UyDosh\.iconChrome\("globe"\)/);
});

test('the auth flag opens a new profile wizard after the session is established', async () => {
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

test('a requested replay is scoped to the current user and consumed once', async () => {
  const opened = [];
  const requests = [null, {user_id: 13}, {user_id: 12, birth_year: 1998}, null];
  const ctx = vm.createContext({
    ensureTelegramMiniAppSession: async () => true,
    getSessionUserId: () => 12,
    document: {querySelector: () => null},
    fetchJsonAuth: async (path, opts) => {
      assert.equal(path, '/users/me/claim-profile-onboarding');
      assert.equal(opts.method, 'POST');
      return {request: requests.shift()};
    },
    fetchProfile: async () => null,
    showProfileOnboarding: (...args) => opened.push(args),
  });
  vm.runInContext(mini.slice(mini.indexOf('const PROFILE_ONBOARDING_PREVIEW'), mini.indexOf('async function showProfileOnboarding')), ctx);
  while (requests.length) await ctx.checkRequestedOnboarding();
  assert.deepEqual(opened, [[12, {user_id: 12, birth_year: 1998}, true]]);
});


test('existing accounts see only missing fields, once per launch', async () => {
  const opened = [], storage = new Map();
  const complete = {user_id:12, acquisition_source:'threads',gender:2,birth_year:2001,is_student:false,employed:false,tashkent_status:'local'};
  let profile = {...complete, acquisition_source:null, employed:null};
  let userId=12, reads=0;
  const makeContext = () => {
    const ctx = vm.createContext({
      ensureTelegramMiniAppSession: async () => true,
      getSessionUserId: () => userId,
      document: {querySelector: () => null},
      sessionStorage: {getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
      fetchJsonAuth: async () => ({request:null}),
      fetchProfile: async (id,opts) => {assert.equal(id,userId);assert.equal(opts.fresh,true); reads++;return profile;},
      showProfileOnboarding: (id,p,replay) => {
        opened.push({id,fields:[...ctx.missingWelcomeFields(p)],replay});
        ctx.markAutomaticWelcomeChecked(id);
      },
    });
    vm.runInContext(mini.slice(mini.indexOf('function missingWelcomeFields'),mini.indexOf('async function showProfileOnboarding')),ctx);
    return ctx;
  };
  await makeContext().checkRequestedOnboarding();
  assert.deepEqual(opened,[{id:12,fields:['acquisition_source','employed'],replay:undefined}]);
  await makeContext().checkRequestedOnboarding();
  assert.equal(reads,1);
  assert.equal(opened.length,1);
  storage.clear(); // a fresh Mini App launch
  profile=complete;
  await makeContext().checkRequestedOnboarding();
  await makeContext().checkRequestedOnboarding();
  assert.equal(reads,2);
  assert.equal(opened.length,1);
  storage.clear();
  profile={...complete,user_id:13,gender:null}; // do not show another account's profile
  await makeContext().checkRequestedOnboarding();
  assert.equal(opened.length,1);
});
