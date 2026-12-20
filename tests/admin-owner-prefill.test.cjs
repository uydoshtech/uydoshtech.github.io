const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const core = fs.readFileSync('assets/uydosh-core.js','utf8');
const create = fs.readFileSync('assets/telegram-create.js','utf8');

async function openEditor(listing, failure) {
  const calls = [];
  const input = {addEventListener(event,fn){this[event]=fn;}};
  const button = {addEventListener(event, fn) { this.click = fn; }};
  const save = { ...button };
  const updates = [];
  const form = {description:listing.description};
  const nodes = {'admin-contact-save':save,'admin-owner-panel':{}, 'admin-owner-input':input, 'admin-owner-submit':button, 'admin-owner-status':{}};
  const c = vm.createContext({
    renderStep(){},state:{form,editingListingId:1554}, hydrateFormFromListing(){},
    document:{getElementById:id=>nodes[id]},
    UyDosh:{
      isAdmin:()=>true, fetchMyTelegramMiniAppListings:async()=>({listings:[]}),
      fetchListingForAdminEditFromTelegramMiniApp:async()=>({listing}),
      listingContactPhone:l=>l.contact_phone || '', t:key=>key,
      updateListingFromTelegramMiniApp:async(id,payload)=>updates.push([id,payload]),
      reassignListingOwnerFromTelegramMiniApp:async(id,payload)=>{if(failure) throw failure; calls.push([id,payload]);},
    },
  });
  vm.runInContext(core.slice(core.indexOf('function normalizeTelegramUsername('),core.indexOf('window.UyDosh =',core.indexOf('function listingContactTelegram('))),c);
  c.UyDosh.listingContactTelegram=c.listingContactTelegram;
  vm.runInContext(create.slice(create.indexOf('async function loadListingForEdit('),create.indexOf('function reviewListingForBadges(')),c);
  await c.loadListingForEdit(1554);
  c.bindAdminOwnerPanel();
  assert.equal(calls.length,0);
  return {form,save,updates,button,input,calls,status:nodes['admin-owner-status']};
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

test('missing account preserves the author and allows retry with a different contact',async()=>{
  const {input,button,status}=await openEditor({contact_telegram:'aannyutik'},
    {status:404,payload:{error:'No UyDosh account found for that Telegram username/phone number'}});
  await button.click();
  assert.equal(status.textContent,'create.adminOwnerNotFound');
  assert.equal(input.value,'@aannyutik');
  assert.equal(input.disabled,false);
  input.input();
  assert.equal(status.hidden,true);
});

test('a missing listing is not a missing author',async()=>{
  const {button,status}=await openEditor({contact_telegram:'aannyutik'},{status:404,payload:{error:'Listing not found'}});
  await button.click();
  assert.equal(status.textContent,'create.adminReassignOwnerError');
});

test('correcting a Telegram handle does not require an account or publish draft edits',async()=>{
  const {input,save,updates,calls,form,status}=await openEditor({
    contact_telegram:'aannyutik',description:'☎ @aannyutik и @aannyutik_other',
  });
  form.description='Черновик @aannyutik';
  input.value='@aannyutikk';
  await save.click();
  assert.equal(calls.length,0);
  assert.equal(updates[0][0],1554);
  assert.deepEqual({...updates[0][1]}, {contactTelegram:'aannyutikk',description:'☎ @aannyutikk и @aannyutik_other'});
  assert.equal(form.description,'Черновик @aannyutikk');
  assert.equal(status.textContent,'create.adminContactSaved');
});

test('rejects stale contact edits',async()=>{
  const listing={contact_telegram:'original'};
  const {input,save,updates,status}=await openEditor(listing);
  listing.contact_telegram='someone_else';
  input.value='@corrected';
  await save.click();
  assert.equal(updates.length,0);
  assert.equal(status.textContent,'create.adminContactChanged');
});
