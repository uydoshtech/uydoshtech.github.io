const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('assets/listing-detail-compat.js','utf8');
function fixture(profile) {
  const nodes = {}, calls = [];
  function querySelector(key) {
    return nodes[key] ||= {querySelector, classList:{toggle(){}}, setAttribute(){}, replaceChildren(){this.innerHTML='';},appendChild(img){this.image=img;}};
  }
  const ctx = vm.createContext({rootEl:{querySelector}, document:{createElement:()=>({addEventListener(){}})},UyDosh:{
    ensureTelegramMiniAppSession:async()=>true, getSessionUserId:()=>23,
    listingContactTelegram:l=>l.contact_telegram, telegramAvatarUrl:h=>'https://example.test/'+h,
    photoUrl:v=>v, t:k=>k, iconChrome:()=>'', getLang:()=>'ru',
    fetchProfile:async id=>{calls.push(id);if(profile===404)throw {status:404};return profile;},
    computeProfileCompatibility:()=>({percent:78,scoredFieldCount:1}),isProfileFullyPopulated:()=>true,
  }});
  vm.runInContext(source,ctx);
  ctx.buildCompatibilityBreakdown=async()=>[];
  ctx.renderCompatibilityResult=body=>{body.innerHTML='results';};
  return {ctx,calls,querySelector};
}
const post={user_id:1,author_user_id:461,is_imported:true,contact_telegram:'author'};
test('missing, blank and unresolved authors never score against importer',async()=>{
  for(const [id,profile] of [[461,404],[461,{name:'Name',avatar_url:'pic',telegram:'author'}],[null,{}],[1,{}],[undefined,{}]]){
    const {ctx,calls,querySelector:q}=fixture(profile);
    await ctx.loadCompatibilityTile({...post,author_user_id:id},false);
    assert.deepEqual(calls,id===461?[461]:[]);
    assert.equal(q('.compat-toggle-label').textContent,'@author');
    assert.equal(q('[data-compat-avatar-owner]').image.src,'https://example.test/author');
    assert.equal(q('[data-compat-percent]').textContent,'compat.noProfile');
    assert.equal(q('[data-compat-body]').hidden,true);
    assert.equal(q('[data-compat-toggle]').disabled,true);
  }
});
test('pair mode reads the resolved author and viewer, and clears stale scores',async()=>{
  const {ctx,calls,querySelector:q}=fixture({guests_allowed:false});
  await ctx.loadCompatibilityTile(post,false);
  assert.deepEqual(calls,[461,23]);
  assert.equal(q('[data-compat-percent]').textContent,'78%');
  await ctx.loadCompatibilityTile({...post,author_user_id:null},false);
  assert.equal(q('[data-compat-percent]').textContent,'compat.noProfile');
  assert.equal(q('[data-compat-body]').innerHTML,'');
  assert.equal(ctx.compatibilityAuthorId({user_id:26}),26);
  assert.equal(ctx.compatibilityAuthorId({user_id:26,author_user_id:null}),null);
});
test('request is a draft for the displayed author, opened only on click', async()=>{
  const {ctx,querySelector:q}=fixture({});
  const opened=[];
  ctx.buildListingShareUrl=id=>'listing_'+id;
  ctx.UyDosh.openTelegramContact=(...args)=>opened.push(args);
  await ctx.loadCompatibilityTile({...post,id:3695},false);
  const ask=q('[data-compat-request]');
  assert.equal(ask.hidden,false);
  assert.equal(opened.length,0);
  ask.onclick();
  assert.deepEqual(opened,[['author','compat.askMessage\n\nlisting_3695']]);
  await ctx.loadCompatibilityTile({...post,contact_telegram:''},false);
  assert.equal(ask.hidden,true);
  assert.equal(ask.onclick,null);
});
