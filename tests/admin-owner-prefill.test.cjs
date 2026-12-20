const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const core = fs.readFileSync('assets/uydosh-core.js','utf8');
const create = fs.readFileSync('assets/telegram-create.js','utf8');

async function openEditor(listing) {
  const calls = [];
  const input = {};
  const button = {addEventListener(event, fn) { this.click = fn; }};
  const nodes = {'admin-owner-panel':{}, 'admin-owner-input':input, 'admin-owner-submit':button, 'admin-owner-status':{}};
  const c = vm.createContext({
    state:{editingListingId:1554}, hydrateFormFromListing(){},
    document:{getElementById:id=>nodes[id]},
    UyDosh:{
      isAdmin:()=>true, fetchMyTelegramMiniAppListings:async()=>({listings:[]}),
      fetchListingForAdminEditFromTelegramMiniApp:async()=>({listing}),
      listingContactPhone:l=>l.contact_phone || '', t:key=>key,
      reassignListingOwnerFromTelegramMiniApp:async(id,payload)=>calls.push([id,payload]),
    },
  });
  vm.runInContext(core.slice(core.indexOf('function normalizeTelegramUsername('),core.indexOf('window.UyDosh =',core.indexOf('function listingContactTelegram('))),c);
  c.UyDosh.listingContactTelegram=c.listingContactTelegram;
  vm.runInContext(create.slice(create.indexOf('async function loadListingForEdit('),create.indexOf('function reviewListingForBadges(')),c);
  await c.loadListingForEdit(1554);
  c.bindAdminOwnerPanel();
  assert.equal(calls.length,0);
  return {button,input,calls};
}

test('uses the detail author and only transfers on explicit click',async()=>{
  const {input,button,calls}=await openEditor({contact_telegram:'@aannyutik',contact_phone:'+998901234567',user:{telegram_username:'importer'}});
  assert.equal(input.value,'@aannyutik');
  input.value='@corrected';
  await button.click();
  assert.equal(calls[0][1].ownerTelegramUsername,'@corrected');
  assert.equal(input.value,'@corrected');
});

test('uses a published phone when no handle is shown and ignores the importer',async()=>{
  assert.equal((await openEditor({contact_telegram:'roommateuz',contact_phone:'+998901234567'})).input.value,'+998901234567');
  assert.equal((await openEditor({user:{telegram_username:'importer'}})).input.value,'');
});
