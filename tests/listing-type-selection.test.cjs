const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('assets/telegram-create.js', 'utf8');
function load() {
  const state = {form:{listingTypeId:null,selectedLocationIds:[],selectedStationIds:[],addressText:'',locationMode:'metro'},step:0};
  const element = () => ({dataset:{},classList:{toggle(){},add(){}},removeAttribute(){}});
  const context = vm.createContext({state, LISTING_TYPE_ROOM_NEEDED:1,LISTING_TYPE_ROOMMATE_NEEDED:2,LISTING_TYPE_GROUP_FORMING:3,LISTING_TYPE_APARTMENT_RENT:5,LOCATION_MODE_METRO:'metro',LOCATION_MODE_UNIVERSITY:'university',LOCATION_MODE_RADIUS:'radius',LOCATION_MODE_DISTRICT:'district',STEP_COUNT:4,
    UyDosh:{getLang:()=> 'ru',t:key=>key,escapeHtml:s=>s,filterListingTypeIcon:()=>'<svg></svg>',iconChrome:()=>'',logMiniAppEvent(){}},
    legacyLocationTabsHtml:()=>'<div id="search-location"></div>',roommateLocationSectionHtml:()=>'<input id="listing-address">',
    supportsMultiLocation:()=>true,updateDefaultTitle(){},renderStep(){},applyNearbyStations(){},updateTelegramBackButton(){},hideTelegramMainButton(){},
    URLSearchParams,location:{search:''},formRoot:{hidden:false},successRoot:{hidden:true},wizardFooterEl:element(),wizardNextBtn:element(),wizardBackBtn:element(),wizardNextLabelEl:element(),wizardNextSpinnerEl:element(),wizardNextIconEl:element()});
  for (const [start,end] of [ ['function isHousingGroupForm(', 'function isDemandSideType('], ['function isDemandSideType(', 'function isGroupForming('], ['function listingTypeCycleOrder(', 'function listingTypeLabel('], ['function renderStep0(', 'const ADDRESS_SUGGEST_MIN_LENGTH'], ['function validateStep(', 'async function submitListing('], ['function updateWizardFooter(', 'function renderProgress('] ]) {
    vm.runInContext(source.slice(source.indexOf(start),source.indexOf(end)),context);
  }
  return context;
}
test('new listings begin unselected, hide locations, and disable Next',()=>{
 assert.match(source,/listingTypeId: null/);
 const c=load(),html=c.renderStep0('ru');
 assert.equal((html.match(/aria-pressed="false"/g)||[]).length,3);
 assert.doesNotMatch(html,/is-active|id="listing-address"|id="search-location"/);
 assert.equal(c.validateStep(0).anchor,'listingType');
 c.updateWizardFooter();assert.equal(c.wizardNextBtn.disabled,true);
});
test('a tapped opening card stays put, draws the blue frame, and enables Next',()=>{
 const c=load();
 const tone = { housing: 'group', apartment: 'apartment', gathering: 'gathering' };
 for (const choice of ['housing','apartment','gathering']) {
  c.state.form.openingChoice=choice;
  c.state.form.listingTypeId=null;
  c.state.form.chooseHousing=false;
  const html=c.renderStep0('ru');
  assert.equal((html.match(/is-active/g)||[]).length,1);
  assert.match(html,new RegExp(`listing-type-row--${tone[choice]}[^"]*is-active`));
  assert.equal((html.match(/aria-pressed="true"/g)||[]).length,1);
  assert.doesNotMatch(html,/id="listing-address"|id="search-location"|create-gathering\\.html/);
  c.updateWizardFooter();
  assert.equal(c.wizardNextBtn.disabled,false);
 }
});
test('each card selects exactly one type and exposes its existing location flow',()=>{
 const c=load();
 for(const id of [5,2,3,2]) {
  c.applyListingTypeId(String(id));
  assert.equal(c.state.form.listingTypeId,id);
  const html=c.renderStep0('ru');
  assert.doesNotMatch(html,/listing-type-card/);
  assert.match(html,id===3?/id="search-location"/:/id="listing-address"/);
  c.updateWizardFooter();assert.equal(c.wizardNextBtn.disabled,false);
 }
 c.applyListingTypeId('99');assert.equal(c.state.form.listingTypeId,2);
 c.applyListingTypeId(null);assert.equal(c.state.form.listingTypeId,2);
});
test('required address, metro and district validation still blocks progress after selection',()=>{
 const c=load();
 c.applyListingTypeId(2);assert.equal(c.validateStep(0).anchor,'location');
 c.state.form.addressText='Amir Temur 10';assert.equal(c.validateStep(0),null);
 for(const id of [3]) {
  c.applyListingTypeId(id);c.state.form.locationMode='metro';
  assert.equal(c.validateStep(0).anchor,'location');
  c.state.form.selectedStationIds=[1];assert.equal(c.validateStep(0),null);
  c.state.form.locationMode='district';assert.equal(c.validateStep(0).anchor,'location');
  c.state.form.selectedLocationIds=[1];assert.equal(c.validateStep(0),null);
  c.state.form.selectedLocationIds=[];
 }
});
test('reselecting the active card keeps locations; switching clears metro selections',()=>{
 const c=load();c.applyListingTypeId(2);c.state.form.selectedStationIds=[1];
 c.applyListingTypeId(2);assert.equal(c.state.form.selectedStationIds.length,1);
 c.applyListingTypeId(3);assert.equal(c.state.form.selectedStationIds.length,0);
 c.state.submitting=true;c.updateWizardFooter();assert.equal(c.wizardNextBtn.disabled,true);
});
test('creation links never silently select a type and edit hydration retains stored types',()=>{
 const boot = source.slice(source.indexOf('async function boot('), source.lastIndexOf('boot();'));
 assert.doesNotMatch(boot, /state\.form\.listingTypeId\s*=/);
 const hydrate=source.slice(source.indexOf('function hydrateFormFromListing('),source.indexOf('function hydrateFormFromListing(')+520);
 assert.match(hydrate,/listingTypeCycleOrder\(\)\.includes\(typeId\)/);
 assert.doesNotMatch(hydrate,/state\.form\.listingTypeId = isDemandSideType\(typeId\)/);
});

test('the location step hides the type tiles after a type is chosen',()=>{
 const c=load();
 let html=c.renderStep0('ru');
 assert.equal((html.match(/class="listing-type-description"/g)||[]).length,3);
 assert.deepEqual(Array.from(html.matchAll(/data-opening-choice="([^"]+)"/g), m=>m[1]),
   ['gathering','apartment','housing']);
 assert.doesNotMatch(html,/create.chooseListingAction/);
 for(const id of [5,2,3]) {
  c.applyListingTypeId(id);
  html=c.renderStep0('ru');
  assert.doesNotMatch(html,/listing-type-field|listing-type-card|listing-type-glyph|create.chooseListingAction/);
  assert.match(html,id===3?/id="search-location"/:/id="listing-address"/);
  c.state.step=1;c.state.step=0;
  assert.equal(c.renderStep0('ru'),html);
 }
});

test('editing an apartment listing keeps apartment rent selected', () => {
  const state = {
    form: {
      listingTypeId: null,
      selectedLocationIds: [],
      selectedStationIds: [],
      addressText: '',
      locationMode: 'metro',
      price: 100,
      priceMin: 50,
      priceMax: 150,
      gender: 1,
      amenityIds: new Set(),
      moveInDate: '',
      privateRoom: false,
      groupSizeTarget: 3,
      title: '',
      description: '',
    },
    locations: [],
    nearbyStationsRadiusMinutes: 15,
    stationCache: {},
    existingPhotos: [],
  };
  const context = vm.createContext({
    state,
    LISTING_TYPE_ROOMMATE_NEEDED: 2,
    LISTING_TYPE_GROUP_FORMING: 3,
    LISTING_TYPE_APARTMENT_RENT: 5,
    LOCATION_MODE_METRO: 'metro',
    LOCATION_MODE_DISTRICT: 'district',
    LOCATION_MODE_UNIVERSITY: 'university',
    LOCATION_MODE_RADIUS: 'radius',
    UyDosh: { formatAddressText: (value) => value },
    isValidGroupSize: () => false,
    applyNearbyStations() {},
  });
  const start = source.indexOf('function isDemandSideType(');
  const end = source.indexOf('/**\n * Fetch the caller');
  vm.runInContext(source.slice(start, end), context);
  context.hydrateFormFromListing({ listing_type_id: 5, title: '2-комнатная', price: 680 });
  assert.equal(state.form.listingTypeId, 5);
  context.hydrateFormFromListing({ listing_type: { id: 3 }, title: 'Группа' });
  assert.equal(state.form.listingTypeId, 3);
  context.hydrateFormFromListing({ listing_type_id: 1, title: 'Старое' });
  assert.equal(state.form.listingTypeId, 2);
});

test('radius mode requires a loaded map and preserves required selection', () => {
 const c=load();c.applyListingTypeId(3);c.state.form.locationMode='radius';
 c.state.form.searchArea={latitude:41.31,longitude:69.28,radiusKm:5};
 c.updateWizardFooter();assert.equal(c.wizardNextBtn.disabled,true);
 assert.equal(c.validateStep(0).anchor,'location');
 c.state.searchAreaMapReady=true;c.updateWizardFooter();
 assert.equal(c.wizardNextBtn.disabled,false);assert.equal(c.validateStep(0),null);
});

test('back from the location screen returns to the apartment question', () => {
  const state = {
    form: { listingTypeId: 3, housingStatus: 'without_apartment', chooseHousing: false },
    step: 0,
    editingListingId: null,
  };
  const shown = [];
  const context = vm.createContext({
    state,
    LISTING_TYPE_ROOMMATE_NEEDED: 2,
    LISTING_TYPE_GROUP_FORMING: 3,
    showFormError() {},
    renderStep() { shown.push(state.form.chooseHousing); },
    window: { scrollTo() {} },
  });
  const start = source.indexOf('function isHousingGroupForm(');
  const end = source.indexOf('function isDemandSideType(');
  vm.runInContext(source.slice(start, end), context);
  vm.runInContext(source.slice(
    source.indexOf('function returnToPreviousCreateScreen('),
    source.indexOf('// Telegram\'s header BackButton'),
  ), context);
  assert.equal(context.returnToPreviousCreateScreen(), true);
  assert.equal(state.form.listingTypeId, null);
  assert.equal(state.form.housingStatus, null);
  assert.equal(state.form.chooseHousing, true);
  assert.equal(shown.length, 1);
  state.form.listingTypeId = 5;
  state.form.chooseHousing = false;
  assert.equal(context.returnToPreviousCreateScreen(), true);
  assert.equal(state.form.chooseHousing, false);
  assert.equal(state.form.listingTypeId, null);
});

test('wizard uses one medium tap on the final step and light feedback on earlier steps', () => {
  const c = load();
  c.state.step = c.STEP_COUNT - 1;
  c.updateWizardFooter();
  assert.equal(c.wizardNextBtn.dataset.haptic, 'medium');
  c.state.step--;
  c.updateWizardFooter();
  assert.equal(c.wizardNextBtn.dataset.haptic, 'light');
});

test('offer tabs validate independently and restore the address and its stations',()=>{
 for(const id of [2,5]){
  const c=load();
  Object.assign(c,{addressGeocodeRequestId:0,addressSuggestRequestId:0,clearTimeout(){},
   addressSuggestDebounceTimer:null,loadStationsForLine(){},showFormError(){},
   resolveAddressLocation(){},offerAddressHtml:()=>'<textarea></textarea>'});
  vm.runInContext(source.slice(source.indexOf('function roommateLocationSectionHtml('),source.indexOf('function offerAddressHtml(')),c);
  c.applyListingTypeId(id);
  const f=c.state.form;
  assert.equal(c.roommateLocationSectionHtml('ru').match(/data-offer-tab=/g).length,3);
  f.addressText='Amir Temur 10';
  f.selectedStationIds=[8];
  c.switchOfferTab('metro');
  assert.equal(c.validateStep(0).anchor,'location');
  f.selectedStationIds=[17];
  assert.equal(c.validateStep(0),null);
  assert.equal(c.offerLocationFields(f,false).addressText,undefined);
  c.switchOfferTab('district');
  assert.equal(c.validateStep(0).anchor,'location');
  f.selectedLocationIds=[3];
  assert.equal(c.validateStep(0),null);
  const edit=c.offerLocationFields(f,true);
  assert.equal(edit.addressText,'');
  assert.equal(edit.subwayStationId,null);
  assert.equal(edit.subwayStationIds.length,0);
  c.switchOfferTab('metro');
  assert.deepEqual(f.selectedStationIds,[17]);
  c.switchOfferTab('address');
  assert.deepEqual(f.selectedStationIds,[8]);
  assert.equal(c.offerLocationFields(f,false).addressText,'Amir Temur 10');
 }
});

test('housing search checks run before preview even when a map point is set',()=>{
 const c=load();
 vm.runInContext(source.slice(source.indexOf('function housingSearchIntent('),source.indexOf('function validateStep(')),c);
 vm.runInContext(source.slice(source.indexOf('function hasGroupApartment('),source.indexOf('function roomsChoicePressed(')),c);
 Object.assign(c,{TITLE_MAX:50,DESCRIPTION_MAX:1000});
 c.applyListingTypeId(2);
 Object.assign(c.state.form,{addressText:'Истикбол',addressLatitude:41.31,addressLongitude:69.28,
   title:'#Ищем жильё',description:'Буду жить с женой и дочкой'});
 assert.equal(c.validateStep(3).message,'create.errorPersonalSearch');
 c.state.form.title='Ищу соседку';
 c.state.form.description='Район обсудим при поиске квартиры';
 assert.equal(c.validateStep(3).message,'create.errorJointSearch');
 c.state.form.listingTypeId=3;
 c.state.form.housingStatus='without_apartment';
 assert.equal(c.validateStep(3),null);
 c.state.form.listingTypeId=2;
 c.state.form.description='Ищем сожителя в квартиру бюджет 1.5-2 млн район Мирабад парк Фуркат';
 assert.equal(c.validateStep(3),null);
});

test('offer picks replace the other choice but browsing tabs preserves it', () => {
  for (const type of [2, 5]) {
    const c = load();
    const clicks = {};
    const button = selector => ({
      getAttribute: () => selector === '[data-location-id]' ? '6' : '25',
      addEventListener: (_, listener) => { clicks[selector] = listener; },
    });
    Object.assign(c, {
      addressGeocodeRequestId: 0, addressSuggestRequestId: 0, addressSuggestDebounceTimer: null,
      clearTimeout(){}, loadStationsForLine(){}, showFormError(){}, updateStationSelectionUi(){},
      updateLocationSelectionUi(){}, supportsMultiStation: () => true, supportsMultiLocation: () => false,
      stepPanelsEl: {querySelector: button, querySelectorAll: selector => [button(selector)]},
    });
    const run = (start, end) => vm.runInContext(source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start))), c);
    run('function switchOfferTab(', 'function offerAddressHtml(');
    run('function toggleSelection(', '/** Clears the free-text');
    run('function clearOtherOfferChoice(', '/**');
    run('  bindStationListEvents();\n\n  stepPanelsEl', '  // Price sliders');
    c.applyListingTypeId(type);
    const f = c.state.form;
    f.selectedStationIds = [8];
    c.state.stations = [{id:25},{id:26}];
    for (const pick of ['[data-station-id]', '[data-select-all-stations]']) {
      c.switchOfferTab('metro');
      clicks[pick]();
      assert.ok(f.selectedStationIds.includes(25));
      assert.equal(f.selectedLocationIds.length, 0);
      c.switchOfferTab('district');
      c.switchOfferTab('metro');
      assert.ok(f.selectedStationIds.includes(25));
      c.switchOfferTab('district');
      clicks['[data-location-id]']();
      c.switchOfferTab('metro');
      assert.equal(f.selectedStationIds.length, 0);
      c.switchOfferTab('district');
      assert.deepEqual([...f.selectedLocationIds], [6]);
    }
    c.switchOfferTab('address');
    assert.deepEqual([...f.selectedStationIds], [8]);
  }
});
