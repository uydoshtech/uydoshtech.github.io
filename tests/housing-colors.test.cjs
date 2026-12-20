const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function palette(status) {
  const c = vm.createContext({window:{UyDosh:{}}, state:{filters:{listingTypeId:6,housingStatus:status}},
    LISTING_TYPE_HOUSING_GROUPS:6});
  const run = (name,start,end) => {
    const src = fs.readFileSync('assets/'+name+'.js','utf8');
    vm.runInContext(src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start))),c);
  };
  run('uydosh-core','const LISTING_TYPE_COLORS','/** Strip leading @');
  run('uydosh-core','function listingTypeIdFromListing','function listingTypeCodeFromListing');
  run('uydosh-badges','function chipIconFilled','function listingHas3dTour');
  run('uydosh-map-pins','function resolveListingTypeIdFromPin','function drawMapPinIconPath');
  run('telegram-feed','function listingTypeCycleChipHtml','function housingStatusChipHtml');
  c.UyDosh={listingTypeColor:c.listingTypeColor,filterListingTypeIcon:c.filterListingTypeIcon,t:k=>k,escapeHtml:s=>s};
  return c;
}
for(const [status,id,color] of [['with_apartment',2,'#22C55E'],['without_apartment',3,'#FF9800']]){
  test('matching filter, badge and map colors for '+status,()=>{
    const c=palette(status);
    const filter=c.listingTypeCycleChipHtml([{value:6,iconId:3,label:'Группы'}],'ru');
    assert.ok(filter.includes('--type-color:'+color));
    assert.ok(filter.includes('style="color:'+color+'"'));
    assert.equal(c.listingTypeColor(id),color);
    for(const listing_type_id of [2,3]){
      const listing={listing_type_id,housing_status:status};
      assert.ok(c.listingTypeBadgeIcon(listing).includes(color));
      assert.equal(c.categoryPinColor(listing),color);
    }
    assert.equal(c.categoryPinColor({listing_type_id:5}),'#2DD4BF');
  });
}
