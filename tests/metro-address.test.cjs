const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const src=require('node:fs').readFileSync('assets/telegram-create.js','utf8');
function fixture() {
  const ctx=vm.createContext({
    state:{form:{selectedStationIds:[17,5]},autoStationIds:new Set([17]),stationCache:{},dismissedNearbyStationIds:[]},
    UyDosh:{getLang:()=> 'ru'}, renderStep(){}, isDemandSideType:()=>false,showFormError(){},
    applyNearbyStations:(lat,lon)=>{ctx.point=[lat,lon];},
  });
  vm.runInContext(src.slice(src.indexOf('const STATIC_METRO_STATIONS'),src.indexOf('const STATIC_LOCATIONS'))+
    'let addressGeocodeRequestId=0;'+src.slice(src.indexOf('function stationForAddress'),src.indexOf('function bindAddressAutocomplete')),ctx);
  return ctx;
}
const label='метро Мирзо Улугбек, Чиланзарская линия';
test('station uses catalog coordinates and becomes primary without losing manual picks',async()=>{
  const c=fixture();
  await c.resolveAddressLocation(label);
  assert.deepEqual(c.point,[41.2820342,69.2125834]);
  assert.deepEqual([...c.state.form.selectedStationIds],[8,5]);
  assert.equal(c.stationForAddress('Mirzo Ulug‘bek metro bekati').id,8);
  for(const addr of ['Мирзо-Улугбекский район','метро Мирзо Улугбек, дом 5','Мирзо Улугбек','ул. Мирзо Улугбека, 17'])assert.equal(c.stationForAddress(addr),null);
});
test('slow address response cannot replace a later station choice',async()=>{
  const c=fixture();
  let finish;
  c.UyDosh.fetchGeocodeAddress=()=>new Promise(resolve=>{finish=resolve});
  const prev=c.resolveAddressLocation('улица, дом 5');
  await c.resolveAddressLocation(label);
  finish({latitude:41.326104,longitude:69.328758});
  await prev;
  assert.deepEqual(c.point,[41.2820342,69.2125834]);
});

test('editing restores the saved line before rendering and retains transfer stations', () => {
  const c = fixture();
  c.LOCATION_MODE_METRO = 'metro';
  vm.runInContext(src.slice(src.indexOf('function loadStationsForLine('), src.indexOf('async function loadLocations(')) +
    'function restore(listing){' + src.slice(src.indexOf('  const searchStations = Array.isArray(listing.'), src.indexOf('  if (isDemandSideType() && listing.search_area)')) + '}', c);
  c.loadStationsForLine(1);
  c.restore({search_subway_stations:[{id:25,line:2},{id:29,line:3}],location_id:1});
  assert.equal(c.state.form.subwayLineId,2);
  assert.ok(c.state.stations.some(st => st.name_ru === 'Ойбек'));
  assert.deepEqual([...c.state.form.selectedStationIds],[25,29]);
  c.restore({subway_station_id:29});
  assert.equal(c.state.form.subwayLineId,3);
  assert.ok(c.state.stations.some(st => st.name_ru === 'Мингурик'));
});
