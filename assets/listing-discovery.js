// Shared search links, price ranges, and group budget calculations.
(function () {
  const positiveId = value => {
    const n = Number(value);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  };
  function typeCode(listing) {
    return listing?.listing_type?.code || listing?.listing_type_code || '';
  }
  function bounds(listing) {
    if (listing?.budget_options || (listing?.price_status && listing.price_status !== 'priced')) return null;
    const min = Number(listing?.min_price), max = Number(listing?.max_price);
    if (min > 0 && Number.isFinite(max) && max >= min) return { min, max };
    const price = Number(listing?.price);
    // Do not invent a budget when a listing has no price.
    return Number.isFinite(price) && price > 0 ? { min: price, max: price } : null;
  }
  function similarFilters(listing) {
    const filters = {};
    const type = positiveId(listing.listing_type_id ?? listing.listing_type?.id);
    if (type) filters.listingTypeId = type;
    const station = positiveId(listing.subway_station_id ?? listing.subway_station?.id);
    const district = positiveId(listing.location_id ?? listing.location?.id);
    if (station) filters.subwayStationId = station;
    else if (district) filters.locationId = district;
    const price = bounds(listing);
    if (price) {
      // Mini-app listing prices use dollars. Widen by 20% without the native
      // client's legacy 100,000-unit floor, which would erase the price filter.
      filters.minPrice = Math.max(0, Math.floor(price.min * 0.8));
      filters.maxPrice = Math.ceil(price.max * 1.2);
    }
    return filters;
  }
  function searchUrl(listing, { group = null, housing = false } = {}) {
    const filters = similarFilters(listing);
    if (housing) {
      filters.listingTypeId = 5; // apartment_rent: the first feed filter, for whole apartments.
      delete filters.minPrice;
      delete filters.maxPrice;
      const size = positiveId(listing.group_context?.group_size_target ?? listing.group_size_target);
      const price = bounds(listing);
      if (price && listing.price_basis === 'total') filters.maxPrice = price.max;
      else if (size && price) filters.maxPrice = price.max * size;
      const stations = [...new Set((listing.search_subway_stations || []).map(s => positiveId(s.id)).filter(Boolean))];
      const districts = [...new Set((listing.search_locations || []).map(d => positiveId(d.id)).filter(Boolean))];
      if (stations.length || districts.length) {
        delete filters.subwayStationId;
        delete filters.locationId;
        if (stations.length) filters.subwayStationIds = stations.join(',');
        else filters.locationIds = districts.join(',');
      }
    }
    if (listing.search_area) {
      for (const key of ['locationId', 'locationIds', 'subwayStationId', 'subwayStationIds', 'subwayLineId']) delete filters[key];
      filters.searchLatitude = listing.search_area.latitude;
      filters.searchLongitude = listing.search_area.longitude;
      filters.searchRadiusKm = listing.search_area.radiusKm;
    }
    const params = new URLSearchParams({ search: housing ? 'group' : 'similar', ...filters });
    if (!housing && positiveId(listing.id)) params.set('exclude', listing.id);
    if (positiveId(group)) params.set('group', group);
    const searchDistricts = listing.search_area || (housing && filters.locationIds);
    const area = listing.subway_station || listing.location;
    if (searchDistricts && window.UyDosh?.listingLocationLabel) {
      for (const lang of ['uz', 'ru', 'en']) params.set(`area_${lang}`, window.UyDosh.listingLocationLabel(listing, lang));
    }
    if (area && !searchDistricts) {
      for (const lang of ['uz', 'ru', 'en']) {
        if (area[`name_${lang}`]) params.set(`area_${lang}`, area[`name_${lang}`]);
      }
    }
    return `/telegram/?${params}`;
  }
  function readSearch(search) {
    const params = new URLSearchParams(search);
    if (!['similar', 'group'].includes(params.get('search'))) return null;
    const result = { mode: params.get('search'), group: positiveId(params.get('group')), exclude: positiveId(params.get('exclude')) };
    if (params.has('searchRadiusKm')) {
      const latitude = Number(params.get('searchLatitude')), longitude = Number(params.get('searchLongitude')), radiusKm = Number(params.get('searchRadiusKm'));
      if (params.has('searchLatitude') && params.has('searchLongitude') && [latitude, longitude, radiusKm].every(Number.isFinite) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 && radiusKm >= 1 && radiusKm <= 10) result.searchArea = { latitude, longitude, radiusKm };
    }
    for (const key of ['listingTypeId', 'subwayStationId', 'locationId']) result[key] = positiveId(params.get(key));
    for (const key of ['locationIds', 'subwayStationIds']) result[key] = [...new Set((params.get(key) || '').split(',').map(positiveId).filter(Boolean))];
    for (const key of ['minPrice', 'maxPrice']) {
      const raw = params.get(key), n = Number(raw);
      result[key] = raw !== null && raw.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
    }
    if (result.minPrice != null && result.maxPrice != null && result.minPrice > result.maxPrice) {
      result.minPrice = result.maxPrice = null;
    }
    for (const key of ['gender', 'subwayLineId', 'createdWithinDays']) {
      const raw = params.get(key), n = Number(raw);
      result[key] = raw !== null && Number.isSafeInteger(n) && n >= 0 ? n : null;
    }
    for (const key of ['withPhoto', 'has3dTour']) result[key] = params.get(key) === 'true';
    // Older group-search links used roommate offers and inherited group gender.
    if (result.mode === 'group') {
      if (result.listingTypeId == null || result.listingTypeId === 2) result.listingTypeId = 5;
      if (result.listingTypeId === 5) result.gender = null;
    }
    result.priceSortOrder = ['asc', 'desc'].includes(params.get('priceSortOrder')) ? params.get('priceSortOrder') : null;
    result.area = Object.fromEntries(['uz', 'ru', 'en'].map(lang => [lang, params.get(`area_${lang}`) || '']));
    return result;
  }
  function isPersonalPrice(housing) {
    if (housing.price_basis === 'total') return false;
    if (['per_person', 'estimated_per_person'].includes(housing.price_basis)) return true;
    const type = positiveId(housing.listing_type_id ?? housing.listing_type?.id);
    const code = typeCode(housing);
    if (type === 5 || code === 'apartment_rent') return false;
    return type === 2 || code === 'roommate_needed' || housing.housing_status === 'with_apartment';
  }
  function budget(group, housing) {
    const size = positiveId(group?.group_context?.group_size_target ?? group?.group_size_target);
    const limit = bounds(group), rent = bounds(housing);
    if (!size || size < 2 || !limit || !rent) return null;
    const combined = group.price_basis === 'total';
    const total = combined ? limit : { min: limit.min * size, max: limit.max * size };
    const perPerson = combined ? {min: limit.min / size, max: limit.max / size} : limit;
    if (['per_room', 'unspecified'].includes(housing.price_basis)) return null;
    const personal = isPersonalPrice(housing);
    const divisor = personal ? 1 : size;
    const share = { min: rent.min / divisor, max: rent.max / divisor };
    const fit = share.max <= perPerson.max ? 'fits' : share.min > perPerson.max ? 'above' : 'partial';
    return { size, total, perPerson, share, personal, fit };
  }
  function canShortlist(group) {
    const ctx = group?.group_context;
    return Boolean(ctx?.is_group_forming && (ctx.is_member || ctx.is_owner)
      && ctx.group_forming_status !== 'closed' && Number(ctx.group_member_count) >= 2
      && (ctx.group_progress?.can_view_shortlist || ctx.group_progress?.available_actions?.includes('view_shortlist')));
  }
  window.UyDoshDiscovery = { positiveId, typeCode, bounds, similarFilters, searchUrl, readSearch, budget, canShortlist };
})();
