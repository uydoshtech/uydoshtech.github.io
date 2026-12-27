UyDosh.initTelegramMiniApp();
window.Telegram?.WebApp?.MainButton?.hide();

/** Browser feed uses a roomier, ungrouped filter panel. Telegram keeps the compact cycling ribbon. */
function browserFeedFilters() {
  return !UyDosh.isInsideTelegramHost?.();
}

const PAGE_SIZE = 10;
// LISTING_TYPE_*, GENDER_*, METRO_LINE_ANY are already global consts declared by
// uydosh-icons.js (loaded before this file) — do not redeclare them here, classic
// <script> top-level `const` lives in a shared lexical scope and a second `const`
// with the same name throws a SyntaxError that aborts this entire script.
const DEFAULT_WITH_PHOTO = false;
const DEFAULT_HAS_3D_TOUR = false;
// Default period filter value; kept in sync with uydosh_mobile's
// listingBrowseCreatedWithinDays so first-load behavior matches the app.
const PERIOD_DEFAULT_DAYS = 60;
const PERIOD_ALL_TIME = 0;
const PERIOD_OPTION_VALUES = [30, 60, 90, PERIOD_ALL_TIME];
// "Sort by price" cycling chip (second filter row, list view only — see
// PRICE_SORT_ORDER_VALUES/`renderFilters`): null (default order) -> 'asc'
// (cheapest first) -> 'desc' (priciest first) -> back to null.
const PRICE_SORT_ORDER_VALUES = [null, 'asc', 'desc'];
// localStorage (not sessionStorage): filters should still be there the next time the
// user opens the Mini App, not just for the rest of the current Telegram WebView launch.
const FILTER_STORAGE_KEY = 'uydosh_tg_feed_filters';
const FILTER_COLLAPSED_KEY = 'uydosh_tg_filters_collapsed';
// Feed scroll restoration: the Mini App's Telegram header BackButton always
// does a hard `location.href` navigation (no SPA history, no bfcache), so
// returning from a listing's detail page would otherwise cold-start the feed
// back at page 1 / scrollY 0 — see `saveFeedScrollState()` (set on card tap)
// and `restoreFeedScrollOrLoad()` (consumed once on the next feed load).
// Mirrors the equivalent fix in uydosh_mobile's ListingsBloc.
const FEED_SCROLL_STATE_KEY = 'uydosh_tg_feed_scroll_state';
const FEED_SCROLL_STATE_MAX_AGE_MS = 30 * 60 * 1000;
// Sanity cap on how many pages a single restore will re-fetch, in case of a
// pathologically long-lived session — 30 pages is far beyond any real scroll
// depth and keeps a worst case from firing dozens of requests.
const FEED_SCROLL_RESTORE_MAX_PAGES = 30;
const FEED_VIEW_STORAGE_KEY = 'uydosh_tg_feed_view';
// Scrolling down this far auto-collapses the filters — and skips straight
// to the folded, chevron-only state (see `.filters--folded`) instead of
// pausing at the compact icon ribbon in between, so listings underneath
// stop being covered as soon as possible. Once already collapsed — whether
// that was scroll-driven or a manual chevron tap — scrolling down this same
// distance folds the compact ribbon down to the bare chevron too; only a
// scroll-driven collapse also re-expands back to the full ribbon on the way
// back up (see `handleFeedScrollForFilters`/`expandFiltersFromScroll`).
const FILTER_SCROLL_COLLAPSE_PX = 120;
const FILTER_SCROLL_EXPAND_PX = 24;
const SCROLL_TOP_HIDE_PX = 72;

const gridEl = document.getElementById('grid');
const statusEl = document.getElementById('status');
const filtersEl = document.getElementById('filters');
const sentinelEl = document.getElementById('sentinel');
const feedListPanel = document.getElementById('feed-list-panel');
const feedMapPanel = document.getElementById('feed-map-panel');
const feedMapEl = document.getElementById('feed-map');
const feedMapTooltipEl = document.getElementById('feed-map-tooltip');
const feedMapStatusEl = document.getElementById('feed-map-status');
const feedMapLocateBannerEl = document.getElementById('feed-map-locate-banner');
const viewTabs = document.querySelectorAll('[data-view]');
const fabCreateEl = document.getElementById('fab-create');
const scrollTopBtnEl = document.getElementById('scroll-top-btn');
fabCreateEl?.addEventListener('click', () => {
  UyDosh.getTelegramInitData();
  UyDosh.logMiniAppEvent('create_listing_tap');
});
let filtersScrollAnchorY = 0;
let filtersScrollRaf = 0;
let filtersCollapsedByScroll = false;
let filtersFolded = false;
let showScrollTopButton = false;

function resetFiltersScrollAnchor(y = window.scrollY) {
  filtersScrollAnchorY = Number.isFinite(y) ? Math.max(0, y) : 0;
}

function setFiltersCollapsedVisual(collapsed = state.filtersCollapsed) {
  closeDistrictMenu();
  filtersEl.classList.toggle('filters--collapsed', collapsed);
  // Also drop the sticky wrapper's own opaque background once collapsed —
  // see `.feed-sticky--collapsed` in telegram-index.css — so only the
  // `.filters` card's own rounded grey border stays visible around the
  // compact ribbon, instead of a full-width rectangle behind it.
  filtersEl.parentElement?.classList.toggle('feed-sticky--collapsed', collapsed);
  const lang = UyDosh.getLang();
  const toggleLabel = collapsed
    ? UyDosh.t('filter.expand.aria', lang)
    : UyDosh.t('filter.collapse.aria', lang);
  for (const btn of filtersEl.querySelectorAll('[data-filters-toggle]')) {
    btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    btn.setAttribute('aria-label', toggleLabel);
  }
}

function collapseFiltersFromScroll() {
  if (state.filtersCollapsed || state.view !== 'list') return;
  state.filtersCollapsed = true;
  filtersCollapsedByScroll = true;
  persistFiltersCollapsed();
  setFiltersCollapsedVisual(true);
  foldFiltersFromScroll();
}

function expandFiltersFromScroll() {
  if (!state.filtersCollapsed || !filtersCollapsedByScroll || state.view !== 'list') return;
  state.filtersCollapsed = false;
  filtersCollapsedByScroll = false;
  persistFiltersCollapsed();
  setFiltersCollapsedVisual(false);
  unfoldFilters();
}

function setFiltersFoldedVisual(folded) {
  filtersEl.classList.toggle('filters--folded', folded);
}

function foldFiltersFromScroll() {
  if (filtersFolded || !state.filtersCollapsed || state.view !== 'list') return;
  closeDistrictMenu();
  filtersFolded = true;
  setFiltersFoldedVisual(true);
}

function unfoldFilters() {
  if (!filtersFolded) return;
  filtersFolded = false;
  setFiltersFoldedVisual(false);
}

function scrollTopShowThresholdPx() {
  return window.innerHeight;
}

function setScrollTopButtonVisible(visible) {
  if (!scrollTopBtnEl || showScrollTopButton === visible) return;
  showScrollTopButton = visible;
  scrollTopBtnEl.classList.toggle('visible', visible);
  scrollTopBtnEl.setAttribute('aria-hidden', visible ? 'false' : 'true');
}

function updateScrollTopButton() {
  if (state.view !== 'list') {
    setScrollTopButtonVisible(false);
    return;
  }
  const y = window.scrollY;
  const shouldShow = showScrollTopButton
    ? y > SCROLL_TOP_HIDE_PX
    : y >= scrollTopShowThresholdPx();
  setScrollTopButtonVisible(shouldShow);
}

function scrollToFeedTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
  resetFiltersScrollAnchor(0);
}

function handleFeedScrollForFilters() {
  if (filtersScrollRaf) return;
  filtersScrollRaf = requestAnimationFrame(() => {
    filtersScrollRaf = 0;
    updateScrollTopButton();
    if (browserFeedFilters() || state.view !== 'list') return;
    const delta = window.scrollY - filtersScrollAnchorY;
    if (!state.filtersCollapsed) {
      if (delta >= FILTER_SCROLL_COLLAPSE_PX) collapseFiltersFromScroll();
      return;
    }
    // Already collapsed — whether that was scroll-driven or a manual chevron
    // tap, scrolling further down still folds the compact ribbon down to the
    // bare chevron (same threshold/hysteresis as the expanded->collapsed
    // case above), and scrolling back up near the anchor un-folds it. Only
    // a scroll-driven collapse also re-expands back to the full ribbon.
    if (delta >= FILTER_SCROLL_COLLAPSE_PX) {
      foldFiltersFromScroll();
      return;
    }
    if (delta <= FILTER_SCROLL_EXPAND_PX) {
      if (filtersFolded) {
        unfoldFilters();
      } else if (filtersCollapsedByScroll) {
        expandFiltersFromScroll();
      }
    }
  });
}

function readFiltersCollapsed() {
  if (browserFeedFilters()) return false;
  try {
    return localStorage.getItem(FILTER_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function persistFiltersCollapsed() {
  try {
    localStorage.setItem(FILTER_COLLAPSED_KEY, state.filtersCollapsed ? 'true' : 'false');
  } catch {
    // ignore quota / private mode
  }
}

function filterChevronIcon() {
  return `
    <span class="filters-toggle-icon filters-toggle-icon-chevron" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <path d="M6 9l6 6 6-6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
      </svg>
    </span>
  `;
}

// Shown instead of the chevron once the ribbon is folded down to a lone
// corner button (see `.filters--folded`): alone and out of context, a plain
// chevron reads as an ambiguous "expand" arrow, whereas a funnel glyph
// still reads as "filters" at a glance.
function filterFunnelIcon() {
  return `
    <span class="filters-toggle-icon filters-toggle-icon-filter" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
      </svg>
    </span>
  `;
}

/**
 * Shareable bot link. Telegram only allows [A-Za-z0-9_-] in startapp, so the
 * district id is packed into the payload rather than a normal query string:
 *   https://t.me/uydosh_bot?startapp=feed_d9          Yunusabad
 *   https://t.me/uydosh_bot?startapp=feed_t5_d9       apartments in Yunusabad
 * The same filters also work as a page URL: ?locationId=9&listingTypeId=5
 */
function readMiniAppStartParam() {
  const tg = window.Telegram?.WebApp;
  return String(
    tg?.initDataUnsafe?.start_param
    || new URLSearchParams(location.search).get('tgWebAppStartParam')
    || '',
  ).trim();
}

function parseFeedStartParam(raw) {
  const match = /^feed(?:_t(\d+))?(?:_d(\d{1,2}))?$/.exec(raw);
  if (!match || (match[1] == null && match[2] == null)) return null;
  const listingTypeId = match[1] != null ? Number(match[1]) : null;
  const locationId = match[2] != null ? Number(match[2]) : null;
  if (listingTypeId != null && !isKnownListingTypeId(listingTypeId)) return null;
  if (locationId != null && !(UyDosh.DISTRICT_IDS || []).includes(locationId)) return null;
  return { listingTypeId, locationId };
}

function consumeMiniAppStartParam(raw) {
  const key = 'uydosh:consumedStartParam';
  try {
    if (sessionStorage.getItem(key) === raw) return false;
    sessionStorage.setItem(key, raw);
  } catch {
    /* apply anyway — a second visit may re-select the district */
  }
  return true;
}

function isKnownListingTypeId(id) {
  return (
    id === LISTING_TYPE_ALL ||
    id === LISTING_TYPE_ROOMMATE_NEEDED ||
    id === LISTING_TYPE_GROUP_FORMING ||
    id === LISTING_TYPE_HOSTEL ||
    id === LISTING_TYPE_APARTMENT_RENT
  );
}

/** Deep-link support: bot buttons open the feed with ?listingTypeId=1|2 to pre-apply a filter. */
function readUrlListingTypeId() {
  try {
    const raw = new URLSearchParams(location.search).get('listingTypeId');
    if (raw == null) return null;
    const id = Number(raw);
    if (isKnownListingTypeId(id)) return id;
  } catch {
    // ignore
  }
  return null;
}

function readUrlDistrictId() {
  try {
    const raw = new URLSearchParams(location.search).get('locationId');
    if (raw == null || raw === '') return null;
    const id = Number(raw);
    return (UyDosh.DISTRICT_IDS || []).includes(id) ? id : null;
  } catch {
    return null;
  }
}

/** Link filters win over whatever the recipient last used. Start payload applies once per launch. */
function readLaunchFeedPreset() {
  const startRaw = readMiniAppStartParam();
  const start = parseFeedStartParam(startRaw);
  const startFresh = start && consumeMiniAppStartParam(startRaw) ? start : null;
  const listingTypeId = startFresh?.listingTypeId ?? readUrlListingTypeId();
  const locationId = startFresh?.locationId ?? readUrlDistrictId();
  if (listingTypeId == null && locationId == null) return null;
  return { listingTypeId, locationId };
}

function readStoredFilters() {
  try {
    const raw = localStorage.getItem(FILTER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      listingTypeId: Number(parsed.listingTypeId) === LISTING_TYPE_ROOM_NEEDED
        ? LISTING_TYPE_ALL
        : (Number(parsed.listingTypeId) || LISTING_TYPE_ALL),
      housingStatus: parsed.housingStatus === 'with_apartment' || parsed.housingStatus === 'without_apartment'
        ? parsed.housingStatus
        : null,
      gender: Number(parsed.gender) || GENDER_ANY,
      roomsNumber: [1, 2, 3, 4, 5].includes(Number(parsed.roomsNumber))
        ? Number(parsed.roomsNumber)
        : null,
      withPhoto:
        parsed.withPhotoExplicit === true
          ? parsed.withPhoto === true
          : DEFAULT_WITH_PHOTO,
      withPhotoExplicit: parsed.withPhotoExplicit === true,
      has3dTour: parsed.has3dTour === true,
      subwayLineId: Number(parsed.subwayLineId) || METRO_LINE_ANY,
      locationId: Number(parsed.locationId) || DISTRICT_ANY,
      createdWithinDays: PERIOD_OPTION_VALUES.includes(Number(parsed.createdWithinDays))
        ? Number(parsed.createdWithinDays)
        : PERIOD_DEFAULT_DAYS,
      priceSortOrder: PRICE_SORT_ORDER_VALUES.includes(parsed.priceSortOrder)
        ? parsed.priceSortOrder
        : null,
      maxPrice: parsed.maxPrice == null || parsed.maxPrice === ''
        ? null
        : (Number.isFinite(Number(parsed.maxPrice)) && Number(parsed.maxPrice) >= 0
          ? Math.round(Number(parsed.maxPrice))
          : null),
    };
  } catch {
    return null;
  }
}

function persistFilters() {
  if (discoverySearch) return;
  try {
    localStorage.setItem(
      FILTER_STORAGE_KEY,
      JSON.stringify({
        listingTypeId: state.filters.listingTypeId,
        housingStatus: state.filters.housingStatus,
        gender: state.filters.gender,
        roomsNumber: state.filters.roomsNumber,
        withPhoto: state.filters.withPhoto,
        withPhotoExplicit: state.withPhotoExplicit,
        has3dTour: state.filters.has3dTour,
        subwayLineId: state.filters.subwayLineId,
        locationId: state.filters.locationId,
        createdWithinDays: state.filters.createdWithinDays,
        priceSortOrder: state.filters.priceSortOrder,
        maxPrice: state.filters.maxPrice,
      }),
    );
  } catch {
    // ignore quota / private mode
  }
}

function readStoredFeedView() {
  try {
    return localStorage.getItem(FEED_VIEW_STORAGE_KEY) === 'map' ? 'map' : 'list';
  } catch {
    return 'list';
  }
}

function persistFeedView(view) {
  try {
    localStorage.setItem(FEED_VIEW_STORAGE_KEY, view === 'map' ? 'map' : 'list');
  } catch {
    /* ignore quota / private mode */
  }
}

function coerceListingTypeFilter(listingTypeId, housingStatus) {
  // Avoid an invisible hostel filter on previously saved searches.
  if (listingTypeId === LISTING_TYPE_HOSTEL) return { listingTypeId: LISTING_TYPE_ALL, housingStatus: null };
  if (listingTypeId === LISTING_TYPE_ROOMMATE_NEEDED) {
    return { listingTypeId: LISTING_TYPE_HOUSING_GROUPS, housingStatus: 'with_apartment' };
  }
  if (listingTypeId === LISTING_TYPE_GROUP_FORMING) {
    return { listingTypeId: LISTING_TYPE_HOUSING_GROUPS, housingStatus: 'without_apartment' };
  }
  const nextTypeId = listingTypeId || LISTING_TYPE_ALL;
  return {
    listingTypeId: nextTypeId,
    housingStatus: nextTypeId === LISTING_TYPE_HOUSING_GROUPS
      ? normalizeHousingStatus(housingStatus)
      : null,
  };
}

function normalizeHousingStatus(housingStatus) {
  return housingStatus === 'with_apartment' || housingStatus === 'without_apartment'
    ? housingStatus
    : null;
}

function nextHousingStatus(housingStatus) {
  if (housingStatus === 'with_apartment') return 'without_apartment';
  if (housingStatus === 'without_apartment') return null;
  return 'with_apartment';
}

function housingStatusLabelKey(housingStatus) {
  if (housingStatus === 'without_apartment') return 'filter.housing.withoutApartment';
  if (housingStatus === 'with_apartment') return 'filter.housing.withApartment';
  return 'filter.housing.all';
}

let discoverySearch = UyDoshDiscovery.readSearch(location.search);
const storedFilters = discoverySearch ? null : readStoredFilters();
const launchPreset = discoverySearch ? null : readLaunchFeedPreset();
const state = {
  page: 0,
  totalPages: 1,
  loading: false,
  errored: false,
  reachedEnd: false,
  // Guards the empty-result haptic burst (see `showEnd`) so it fires once per
  // search/filter cycle instead of on every re-render of an already-empty state
  // (e.g. a language switch while zero listings match the current filters).
  emptyResultHapticFired: false,
  items: [],
  filters: {
    ...(() => {
      const coerced = coerceListingTypeFilter(
        discoverySearch?.listingTypeId ?? launchPreset?.listingTypeId ?? storedFilters?.listingTypeId ?? LISTING_TYPE_ALL,
        storedFilters?.housingStatus,
      );
      return { listingTypeId: coerced.listingTypeId, housingStatus: coerced.housingStatus };
    })(),
    gender: discoverySearch?.gender ?? storedFilters?.gender ?? GENDER_ANY,
    roomsNumber: storedFilters?.roomsNumber ?? null,
    withPhoto: discoverySearch?.withPhoto ?? storedFilters?.withPhoto ?? DEFAULT_WITH_PHOTO,
    has3dTour: discoverySearch?.has3dTour ?? storedFilters?.has3dTour ?? DEFAULT_HAS_3D_TOUR,
    subwayLineId: launchPreset?.locationId
      ? METRO_LINE_ANY
      : (discoverySearch?.subwayLineId ?? storedFilters?.subwayLineId ?? METRO_LINE_ANY),
    locationIds: discoverySearch?.locationIds ?? [],
    searchArea: discoverySearch?.searchArea ?? null,
    subwayStationIds: discoverySearch?.subwayStationIds ?? [],
    locationId: discoverySearch?.locationId ?? launchPreset?.locationId ?? storedFilters?.locationId ?? DISTRICT_ANY,
    subwayStationId: discoverySearch?.subwayStationId ?? null,
    minPrice: discoverySearch?.minPrice ?? null,
    maxPrice: discoverySearch?.maxPrice ?? storedFilters?.maxPrice ?? null,
    createdWithinDays: discoverySearch?.createdWithinDays ?? storedFilters?.createdWithinDays ?? PERIOD_DEFAULT_DAYS,
    priceSortOrder: discoverySearch?.priceSortOrder ?? storedFilters?.priceSortOrder ?? null,
  },
  withPhotoExplicit: storedFilters?.withPhotoExplicit ?? false,
  filtersCollapsed: readFiltersCollapsed(),
  view: readStoredFeedView(),
  mapPins: [],
  mapResultTotal: 0,
  mapLoading: false,
  mapLoaded: false,
  mapModule: null,
  // All listings currently on the map, ordered so coordinate-mates (composite
  // pins) stay adjacent — lets the open tooltip swipe seamlessly from one
  // pin/group straight into the next rather than being capped at the tapped
  // pin's own group. See rebuildMapCarouselIndex() in telegram-feed-map.js.
  selectedMapPins: [],
  selectedMapPinIndex: 0,
  mapTooltipListings: {},
  mapTooltipRequestId: 0,
};

// A shared link (district, listing type) wins over a stale stored filter and is
// persisted, so the chip stays selected after the start payload is consumed.
if (launchPreset) {
  persistFilters();
}

function feedFiltersSignature() {
  return JSON.stringify([UyDosh.API_BASE, state.filters, discoverySearch?.exclude, discoverySearch?.group]);
}

/** True once any filter has moved off its default value — drives whether the
 * "reset filters" button (see renderFilters) is enabled. */
function hasActiveFilters() {
  const f = state.filters;
  return (
    f.listingTypeId !== LISTING_TYPE_ALL ||
    (f.listingTypeId === LISTING_TYPE_HOUSING_GROUPS && normalizeHousingStatus(f.housingStatus) != null) ||
    (genderFilterApplies() && f.gender !== GENDER_ANY) ||
    (roomsFilterApplies() && (roomsQueryParam() != null || minRoomsQueryParam() != null)) ||
    f.withPhoto !== DEFAULT_WITH_PHOTO ||
    // 3D chip is commented out below, so a saved 3D filter must not keep the reset button on.
    // f.has3dTour !== DEFAULT_HAS_3D_TOUR ||
    f.subwayLineId !== METRO_LINE_ANY ||
    f.locationId !== DISTRICT_ANY ||
    f.createdWithinDays !== PERIOD_DEFAULT_DAYS ||
    f.locationIds.length > 0 || f.subwayStationIds.length > 0 || f.subwayStationId != null || f.minPrice != null || f.maxPrice != null ||
    f.priceSortOrder != null
  );
}

/** Called right before navigating to a listing's detail page (see the `gridEl` click handler below). */
function saveFeedScrollState() {
  try {
    sessionStorage.setItem(
      FEED_SCROLL_STATE_KEY,
      JSON.stringify({
        page: state.page,
        snapshot: state.page <= FEED_SCROLL_RESTORE_MAX_PAGES ? feedSnapshot() : null,
        scrollY: window.scrollY,
        filters: feedFiltersSignature(),
        ts: Date.now(),
      }),
    );
  } catch {
    // ignore quota / private mode
  }
}

/** Consumes (clears) any saved scroll state — one-shot, so a later unrelated feed visit doesn't reapply a stale position. */
function takeFeedScrollState() {
  let saved = null;
  try {
    const raw = sessionStorage.getItem(FEED_SCROLL_STATE_KEY);
    sessionStorage.removeItem(FEED_SCROLL_STATE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = null;
  }
  if (!saved || typeof saved.page !== 'number' || saved.page < 1) return null;
  if (Date.now() - Number(saved.ts) > FEED_SCROLL_STATE_MAX_AGE_MS) return null;
  // Filters changed since the tap (e.g. via a stale/shared link) — the saved
  // page depth no longer corresponds to what this filter set would return.
  if (saved.filters !== feedFiltersSignature()) return null;
  return saved;
}

function clearFeedScrollState() {
  try {
    sessionStorage.removeItem(FEED_SCROLL_STATE_KEY);
  } catch {
    // ignore
  }
}

/** Feedback for map interactions that aren't a plain DOM button/link tap (e.g. a native map-pin tap) — see `onHaptic` above. */
function filterTapHaptic() {
  UyDosh.haptic.light();
}

function discoveryListingUrl(id) {
  if (!discoverySearch) return UyDosh.listingPageUrl(id);
  const params = new URLSearchParams({ id: String(id), mini: '1', back: location.pathname + location.search });
  if (discoverySearch.group) params.set('group', discoverySearch.group);
  return `/listing.html?${params}`;
}

function renderDiscoveryBanner() {
  let banner = document.getElementById('discovery-banner');
  if (!discoverySearch) { banner?.remove(); return; }
  if (!banner) {
    banner = document.createElement('section');
    banner.id = 'discovery-banner';
    banner.className = 'discovery-banner';
    filtersEl.parentElement.before(banner);
  }
  banner.classList.toggle('discovery-banner--group', discoverySearch.mode === 'group');
  const escape = UyDosh.escapeHtml;
  const labels = [];
  const area = discoverySearch.area[UyDosh.getLang()] || discoverySearch.area.uz;
  if (area && (state.filters.subwayStationId || state.filters.locationId || state.filters.locationIds.length || state.filters.subwayStationIds.length)) labels.push(area);
  if (state.filters.minPrice != null || state.filters.maxPrice != null) {
    const minLabel = state.filters.minPrice != null ? UyDosh.formatStoredListingPrice(state.filters.minPrice) : UyDosh.formatStoredListingPrice(0);
    const maxLabel = state.filters.maxPrice != null ? UyDosh.formatStoredListingPrice(state.filters.maxPrice) : '…';
    labels.push(`${minLabel}–${maxLabel}`);
  }
  const groupLink = discoverySearch.group
    ? `<a href="/listing.html?id=${discoverySearch.group}&mini=1#group-shortlist">${escape(UyDosh.t('discovery.shortlist'))}</a>` : '';
  banner.innerHTML = `<strong>${escape(UyDosh.t(discoverySearch.mode === 'group' ? 'discovery.findHousing' : 'discovery.similar'))}</strong>
    <span>${escape(labels.join(' · '))}</span>${groupLink}
    <a href="/telegram/">${escape(UyDosh.t('discovery.allListings'))}</a>`;
}

function listingTypeQueryParam() {
  const id = state.filters.listingTypeId;
  if (id === LISTING_TYPE_HOUSING_GROUPS) return undefined;
  return id > 0 && id !== LISTING_TYPE_HOSTEL ? id : undefined;
}

function listingTypeIdsQueryParam() {
  return state.filters.listingTypeId === LISTING_TYPE_HOUSING_GROUPS ? '2,3' : undefined;
}

function housingStatusQueryParam() {
  if (state.filters.listingTypeId !== LISTING_TYPE_HOUSING_GROUPS) return undefined;
  return activeHousingStatus() || undefined;
}

function isHostelsOnlyFilter() {
  return state.filters.listingTypeId === LISTING_TYPE_HOSTEL;
}

/** Gender is only for an explicit roommate, group, or hostel pick.
 * "Все" and apartment rent hide the control and do not filter by it. */
function genderFilterApplies() {
  const typeId = state.filters.listingTypeId;
  return typeId === LISTING_TYPE_ROOMMATE_NEEDED
    || typeId === LISTING_TYPE_GROUP_FORMING
    || typeId === LISTING_TYPE_HOUSING_GROUPS
    || typeId === LISTING_TYPE_HOSTEL;
}

function genderQueryParam() {
  if (!genderFilterApplies()) return undefined;
  const id = state.filters.gender;
  return id > 0 ? id : undefined;
}

/** Room count applies only to apartment-for-rent. Empty selection means every size. */
function roomsFilterApplies() {
  return state.filters.listingTypeId === LISTING_TYPE_APARTMENT_RENT;
}

function roomsQueryParam() {
  if (!roomsFilterApplies()) return undefined;
  const n = Number(state.filters.roomsNumber);
  return n >= 1 && n <= 4 ? n : undefined;
}

/** 5 on the rooms chip means five or more, not an exact count. */
function minRoomsQueryParam() {
  if (!roomsFilterApplies()) return undefined;
  return Number(state.filters.roomsNumber) >= 5 ? 5 : undefined;
}

function roomsChipHtml(lang) {
  const n = Number(state.filters.roomsNumber);
  const selected = n >= 1 && n <= 5;
  const label = n >= 5
    ? UyDosh.t('filter.rooms.5plus', lang)
    : n >= 1
      ? UyDosh.t(`filter.rooms.${n}`, lang)
      : UyDosh.t('filter.rooms.label', lang);
  return UyDosh.chipButtonHtml({
    className: 'chip chip-rooms',
    attrs: { 'data-rooms-cycle': true },
    pressed: selected,
    label,
    ariaLabel: `${UyDosh.t('filter.rooms.aria', lang)}: ${label}`,
  });
}

function hostelGenderQueryParam() {
  if (state.filters.gender === GENDER_MALE) return 'male';
  if (state.filters.gender === GENDER_FEMALE) return 'female';
  return undefined;
}

function withPhotoQueryParam() {
  return state.filters.withPhoto ? true : undefined;
}

function has3dTourQueryParam() {
  // Chip is hidden. Restore the line below together with ${threeDChip} in the filter rows.
  return undefined;
  // return state.filters.has3dTour ? true : undefined;
}

function subwayLineQueryParam() {
  const id = state.filters.subwayLineId;
  return id > 0 ? id : undefined;
}

function locationQueryParam() {
  const id = state.filters.locationId;
  return id > 0 ? id : undefined;
}

function createdWithinDaysQueryParam() {
  const days = state.filters.createdWithinDays;
  return days > 0 ? days : undefined;
}

/** Price-sort query params for `UyDosh.fetchListings` (list view only — the
 * map view never sorts, see `filter-row-metro`'s `.filters--map-view` CSS). */
function sortByQueryParam() {
  return state.filters.priceSortOrder ? 'price' : undefined;
}

function sortOrderQueryParam() {
  return state.filters.priceSortOrder || undefined;
}

function logSearchEvent() {
  UyDosh.logMiniAppEvent('search', {
    listing_type_id: state.filters.listingTypeId,
    gender: genderQueryParam() ?? GENDER_ANY,
    rooms_number: minRoomsQueryParam() ?? roomsQueryParam() ?? 0,
    with_photo: state.filters.withPhoto ? 'true' : 'false',
    has_3d_tour: state.filters.has3dTour ? 'true' : 'false',
    subway_line_id: state.filters.subwayLineId,
    location_id: state.filters.locationId,
    created_within_days: state.filters.createdWithinDays,
    price_sort_order: state.filters.priceSortOrder || 'none',
  });
}

function hostelMapPin(hostel) {
  const price = hostelMinPrice(hostel);
  return {
    id: -Number(hostel.id),
    hostel_id: Number(hostel.id),
    is_hostel: true,
    title: hostel.name,
    address: hostel.address || UyDosh.t('mini.Tashkent'),
    latitude: Number(hostel.latitude),
    longitude: Number(hostel.longitude),
    listing_type_id: LISTING_TYPE_HOSTEL,
    listing_type_code: 'hostel',
    price: price || 0,
    // Only actual photos belong here: tooltip photoUrl() resolves relative
    // media against the API, while its placeholder is served by this site.
    photo_url: hostel.photos?.[0]?.photo_url || null,
    detail_url: `/telegram/hostel.html?id=${encodeURIComponent(hostel.id)}`,
    created_at: hostel.created_at,
  };
}

async function fetchFeedMapPins(params) {
  if (!isHostelsOnlyFilter()) {
    const data = await UyDosh.fetchListingsForMap(params);
    if (!discoverySearch) return data;
    return { ...data, pins: (data.pins || []).filter(pin => Number(pin.id) !== discoverySearch.exclude)
      .map(pin => ({ ...pin, detail_url: discoveryListingUrl(pin.id) })) };
  }
  const hostels = await UyDosh.fetchHostels({
    districtId: params.locationId,
    gender: hostelGenderQueryParam(),
  });
  const pins = hostels.map(hostelMapPin).filter((pin) => Number.isFinite(pin.latitude) && Number.isFinite(pin.longitude));
  return { pins, total: pins.length };
}

let feedMapController = null;
let feedMapPromise = null;

function applyFeedViewLayout(isMap) {
  feedListPanel?.classList.toggle('hidden', isMap);
  feedMapPanel?.classList.toggle('active', isMap);
  document.body.classList.toggle('view-map', isMap);
  if (isMap) feedMapController?.scheduleSyncFeedMapPanelHeight?.();
}

/** Map wrapper + Yandex load only after the user opens the map tab. */
function ensureFeedMap() {
  if (feedMapController) return Promise.resolve(feedMapController);
  if (!feedMapPromise) {
    feedMapPromise = Promise.all([
      UyDosh.loadClassicScript('uydosh-map-pins.js'),
      UyDosh.loadClassicScript('telegram-feed-map.js'),
    ]).then(() => {
      feedMapController = UyDoshTelegramFeedMap.createFeedMapController({
        UyDosh,
        elements: {
          feedListPanel,
          feedMapPanel,
          feedMapEl,
          feedMapTooltipEl,
          feedMapStatusEl,
          feedMapLocateBannerEl,
          fabCreateEl,
        },
        state,
        onHaptic: filterTapHaptic,
        fetchMapPins: fetchFeedMapPins,
        getFilterParams: () => ({
          listingTypeId: listingTypeQueryParam(),
          listingTypeIds: listingTypeIdsQueryParam(),
          housingStatus: housingStatusQueryParam(),
          gender: genderQueryParam(),
          roomsNumber: roomsQueryParam(),
          minRoomsNumber: minRoomsQueryParam(),
          withPhoto: withPhotoQueryParam(),
          has3dTour: has3dTourQueryParam(),
          subwayLineId: subwayLineQueryParam(),
          subwayStationId: state.filters.subwayStationId,
          minPrice: state.filters.minPrice,
          maxPrice: state.filters.maxPrice,
          locationIds: state.filters.locationIds,
          subwayStationIds: state.filters.subwayStationIds,
          searchArea: state.filters.searchArea,
          locationId: locationQueryParam(),
          createdWithinDays: createdWithinDaysQueryParam(),
        }),
      });
      window.UyDoshFeedMap = feedMapController;
      return feedMapController;
    }).catch((err) => {
      feedMapPromise = null;
      throw err;
    });
  }
  return feedMapPromise;
}

function withFeedMap(fn) {
  return ensureFeedMap().then(fn).catch((err) => {
    console.error('Failed to load feed map', err);
  });
}

function updateViewTabs() {
  for (const tab of viewTabs) {
    const selected = tab.getAttribute('data-view') === state.view;
    tab.setAttribute('aria-selected', selected ? 'true' : 'false');
  }
  applyFeedViewLayout(state.view === 'map');
  // Price sort only makes sense for the paginated list, not the map's pins —
  // see `.filters--map-view .chip-price-sort` in telegram-index.css.
  filtersEl.classList.toggle('filters--map-view', state.view === 'map');
}

function switchView(nextView) {
  if (state.view === nextView) return;
  state.view = nextView;
  persistFeedView(nextView);
  updateViewTabs();
  updateScrollTopButton();
  unfoldFilters();
  if (nextView === 'map') {
    withFeedMap((map) => map.onEnterMapView());
  } else {
    resetFiltersScrollAnchor();
    feedMapController?.onLeaveMapView?.();
    // A filter changed while the Map tab was active still clears the list's own
    // items/grid right away (see `resetAndLoad()`), but skips re-fetching them since
    // `loadMore()` is a no-op while `state.view !== 'list'` — so without this, tabbing
    // back to List could keep showing whatever was on screen before that filter change
    // (or nothing) instead of loading fresh results for the now-active filters.
    if (!state.loading && !state.reachedEnd && !state.errored && state.items.length === 0) {
      loadMore();
    }
  }
}

function listingTypeCycleChipHtml(typeOptions, lang, { compact = false } = {}) {
  const selected = typeOptions.find((opt) => opt.value === state.filters.listingTypeId);
  const label = selected?.label ?? UyDosh.t('filter.type.all', lang);
  const glyphs = typeOptions.map((opt) => {
    const active = selected?.value === opt.value;
    const housingStatus = opt.value === LISTING_TYPE_HOUSING_GROUPS ? activeHousingStatus() : undefined;
    const iconId = opt.iconId || opt.value;
    const color = UyDosh.listingTypeColor(iconId, housingStatus);
    return `<span class="chip-type-glyph${active ? ' is-active' : ''}" data-type="${opt.value}" style="--type-color:${color}" aria-hidden="true">${UyDosh.filterListingTypeIcon(iconId, { pressed: false, housingStatus })}</span>`;
  }).join('');
  const typeAttr = selected ? ` data-listing-type="${selected.value}"` : '';
  const className = compact
    ? 'chip chip-icon-only chip-type chip-type-cycle'
    : 'chip chip-type chip-type-cycle';
  return `
    <button
      type="button"
      class="${className}"
      data-listing-type-cycle
      data-haptic="selection"${typeAttr}
      aria-pressed="${selected != null ? 'true' : 'false'}"
      aria-label="${UyDosh.escapeHtml(`${UyDosh.t('filter.type.aria', lang)}: ${label}`)}"
    >
      <span class="chip-type-icons">${glyphs}</span>
      <span class="chip-label">${UyDosh.escapeHtml(label)}</span>
    </button>
  `;
}

function activeHousingStatus() {
  return normalizeHousingStatus(state.filters.housingStatus);
}

function housingStatusChipHtml(lang) {
  if (state.filters.listingTypeId !== LISTING_TYPE_HOUSING_GROUPS) return '';
  const status = activeHousingStatus();
  const label = UyDosh.t(housingStatusLabelKey(status), lang);
  return `<button type="button" class="chip chip-housing-status" data-haptic="selection" data-housing-status-cycle data-housing-status="${status || 'all'}" aria-pressed="true" aria-label="${UyDosh.escapeHtml(label)}">${UyDosh.escapeHtml(label)}</button>`;
}

function parseMaxPriceInput(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) return null;
  return UyDosh.storedUsdFromDisplayPrice?.(value) ?? Math.round(value);
}

function maxPriceInputValue(storedUsd) {
  if (storedUsd == null) return '';
  return UyDosh.displayPriceFromStoredUsd?.(storedUsd) ?? String(storedUsd);
}

function maxPricePlaceholder(lang) {
  const national = UyDosh.getPriceDisplayCurrency?.() === 'national';
  return UyDosh.t(national ? 'filter.maxPrice.placeholderUzs' : 'filter.maxPrice.placeholder', lang);
}

function browserTypeChipsHtml(typeOptions, lang) {
  const selected = state.filters.listingTypeId;
  const typeChips = typeOptions.map((opt) => {
    const housingStatus = opt.value === LISTING_TYPE_HOUSING_GROUPS ? activeHousingStatus() : undefined;
    const iconId = opt.iconId || opt.value;
    return UyDosh.chipButtonHtml({
      className: 'chip chip-type',
      attrs: { 'data-listing-type': opt.value },
      pressed: selected === opt.value,
      icon: `<span class="chip-icon" aria-hidden="true">${UyDosh.filterListingTypeIcon(iconId, { pressed: false, housingStatus })}</span>`,
      label: opt.label,
      ariaLabel: opt.label,
    });
  }).join('');
  return typeChips;
}

function browserHousingStatusHtml(lang) {
  if (state.filters.listingTypeId !== LISTING_TYPE_HOUSING_GROUPS) return '';
  return [null, 'with_apartment', 'without_apartment'].map((status) => {
    const label = UyDosh.t(housingStatusLabelKey(status), lang);
    const pressed = activeHousingStatus() === status;
    return `<button type="button" class="chip chip-housing-status" data-haptic="selection" data-housing-status="${status || 'all'}" aria-pressed="${pressed ? 'true' : 'false'}" aria-label="${UyDosh.escapeHtml(label)}">${UyDosh.escapeHtml(label)}</button>`;
  }).join('');
}

function browserRoomsHtml(lang) {
  if (!roomsFilterApplies()) return '';
  const selected = Number(state.filters.roomsNumber);
  const chips = [1, 2, 3, 4, 5].map((n) => {
    const label = n >= 5 ? UyDosh.t('filter.rooms.5plus', lang) : UyDosh.t(`filter.rooms.${n}`, lang);
    return UyDosh.chipButtonHtml({
      className: 'chip chip-rooms',
      attrs: { 'data-rooms': n },
      pressed: selected === n,
      label,
      ariaLabel: label,
    });
  }).join('');
  return `
    <div class="filter-row filter-row-rooms">
      <span class="filter-label">${UyDosh.escapeHtml(UyDosh.t('filter.rooms.label', lang))}</span>
      <div class="chips" role="group" aria-label="${UyDosh.escapeHtml(UyDosh.t('filter.rooms.aria', lang))}">
        ${chips}
      </div>
    </div>
  `;
}

function browserDistrictSelectHtml(lang) {
  const selected = Number(state.filters.locationIds?.[0] || state.filters.locationId) || DISTRICT_ANY;
  const options = [
    `<option value="${DISTRICT_ANY}">${UyDosh.escapeHtml(UyDosh.t('filter.district.any', lang))}</option>`,
    ...UyDosh.districtIdsAlphabetical(lang).map((id) => {
      const label = UyDosh.districtLabel(id, lang);
      return `<option value="${id}"${selected === id ? ' selected' : ''}>${UyDosh.escapeHtml(label)}</option>`;
    }),
  ];
  return `
    <label class="filter-field">
      <span class="filter-label">${UyDosh.escapeHtml(UyDosh.t('filter.district.placeholder', lang))}</span>
      <select class="filter-select" data-district-select aria-label="${UyDosh.escapeHtml(UyDosh.t('filter.district.aria', lang))}">
        ${options.join('')}
      </select>
    </label>
  `;
}

function browserPriceSortChipHtml(lang) {
  const order = state.filters.priceSortOrder;
  const label = order === 'desc'
    ? UyDosh.t('filter.priceSort.desc', lang)
    : order === 'asc'
      ? UyDosh.t('filter.priceSort.asc', lang)
      : UyDosh.t('filter.priceSort.aria', lang);
  const ariaLabel = order
    ? UyDosh.t(order === 'asc' ? 'filter.priceSort.asc' : 'filter.priceSort.desc', lang)
    : UyDosh.t('filter.priceSort.aria', lang);
  return UyDosh.chipButtonHtml({
    className: 'chip chip-price-sort',
    attrs: { 'data-price-sort-cycle': true },
    pressed: order != null,
    icon: UyDosh.filterPriceSortIcon(order),
    label,
    iconAfterLabel: true,
    ariaLabel,
  });
}

function browserPriceRowHtml(lang) {
  const maxPrice = state.filters.maxPrice;
  return `
    <div class="filter-row filter-row-price">
      <span class="filter-label">${UyDosh.escapeHtml(UyDosh.t('filter.priceSort.chipLabel', lang))}</span>
      <div class="chips" role="group" aria-label="${UyDosh.escapeHtml(UyDosh.t('filter.priceSort.aria', lang))}">
        ${browserPriceSortChipHtml(lang)}
      </div>
      <label class="filter-field filter-field-price">
        <span class="filter-label">${UyDosh.escapeHtml(UyDosh.t('filter.maxPrice.label', lang))}</span>
        <input
          class="filter-max-price"
          data-max-price
          type="number"
          min="0"
          step="10"
          inputmode="numeric"
          placeholder="${UyDosh.escapeHtml(maxPricePlaceholder(lang))}"
          aria-label="${UyDosh.escapeHtml(UyDosh.t('filter.maxPrice.aria', lang))}"
          value="${maxPrice != null ? UyDosh.escapeHtml(maxPriceInputValue(maxPrice)) : ''}"
        />
      </label>
    </div>
  `;
}

function browserFiltersHtml({ lang, typeOptions, genderSwitch, genderApplies, filtersResetHtml }) {
  const category = roomsFilterApplies()
    ? browserRoomsHtml(lang)
    : genderApplies
      ? `<div class="filter-row filter-row-gender">
          <span class="filter-label">${UyDosh.escapeHtml(UyDosh.t('filter.gender.label', lang))}</span>
          ${genderSwitch}
        </div>`
      : '';
  return `
    <div class="filters-main filters-browser">
      <div class="filter-row filter-row-type">
        <span class="filter-label">${UyDosh.escapeHtml(UyDosh.t('filter.type.label', lang))}</span>
        <div class="chips chips-type" role="group" aria-label="${UyDosh.escapeHtml(UyDosh.t('filter.type.aria', lang))}">
          ${browserTypeChipsHtml(typeOptions, lang)}
          ${browserHousingStatusHtml(lang)}
        </div>
        ${filtersResetHtml}
      </div>
      ${category}
      <div class="filter-row filter-row-metro">
        <div class="filter-field filter-field-metro">
          <span class="filter-label">${UyDosh.escapeHtml(UyDosh.t('filter.line.placeholder', lang))}</span>
          <div class="chips chips-metro" role="group" aria-label="${UyDosh.escapeHtml(UyDosh.t('filter.line.aria', lang))}">
            ${UyDosh.metroLineChipsHtml(state.filters.subwayLineId, lang)}
          </div>
        </div>
        ${browserDistrictSelectHtml(lang)}
      </div>
      ${browserPriceRowHtml(lang)}
    </div>
  `;
}

function renderFilters() {
  closeDistrictMenu();
  renderDiscoveryBanner();
  const lang = UyDosh.getLang();
  if (browserFeedFilters()) {
    state.filtersCollapsed = false;
    filtersCollapsedByScroll = false;
    filtersFolded = false;
  }
  const typeOptions = [
    { value: LISTING_TYPE_APARTMENT_RENT, label: UyDosh.t('filter.type.apartmentRent', lang) },
    { value: LISTING_TYPE_HOUSING_GROUPS, label: UyDosh.t('filter.type.housingGroups', lang), iconId: LISTING_TYPE_GROUP_FORMING },
    // Temporarily hidden. Restore together with the guard in coerceListingTypeFilter.
    // { value: LISTING_TYPE_HOSTEL, label: UyDosh.t('filter.type.hostels', lang) },
  ];
  const genderOptions = [
    { value: GENDER_MALE, label: UyDosh.t('filter.gender.male', lang) },
    { value: GENDER_FEMALE, label: UyDosh.t('filter.gender.female', lang) },
  ];
  const periodOptions = [
    { value: 30, label: UyDosh.t('filter.period.30', lang) },
    { value: 60, label: UyDosh.t('filter.period.60', lang) },
    { value: 90, label: UyDosh.t('filter.period.90', lang) },
    { value: PERIOD_ALL_TIME, label: UyDosh.t('filter.period.all', lang) },
  ];
  const collapsed = state.filtersCollapsed;
  const toggleLabel = collapsed
    ? UyDosh.t('filter.expand.aria', lang)
    : UyDosh.t('filter.collapse.aria', lang);

  const typeChips = listingTypeCycleChipHtml(typeOptions, lang);
  // Compact twin: same 3-icon cycle, label hidden (icon-only ribbon).
  const typeChipCompact = listingTypeCycleChipHtml(typeOptions, lang, { compact: true });

  const selectedGender = state.filters.gender;
  const genderApplies = genderFilterApplies();
  const genderSegments = genderOptions.map((opt) => UyDosh.chipButtonHtml({
    className: 'gender-switch-segment',
    attrs: { 'data-gender': opt.value },
    pressed: selectedGender === opt.value,
    icon: UyDosh.filterGenderIcon(opt.value, { pressed: false }),
    label: opt.label,
    ariaLabel: opt.label,
  })).join('');
  const genderSwitch = `
    <div
      class="gender-switch${genderApplies ? '' : ' is-disabled'}"
      data-selected="${selectedGender}"
      role="group"
      aria-disabled="${genderApplies ? 'false' : 'true'}"
      aria-label="${UyDosh.escapeHtml(UyDosh.t('filter.gender.aria', lang))}"
    >
      <span class="gender-switch-thumb" aria-hidden="true"></span>
      ${genderSegments}
    </div>
  `;

  // Compact-row gender control: a single cycling chip (any -> M -> F -> any)
  // instead of two side-by-side chips — same single-button cycle pattern as
  // the district/metro-line chips, reclaiming one chip's width in the dense
  // icon-only ribbon. The expanded row keeps the two-segment gender switch
  // above. Icon-only in every state (no label reveal): the ♂/♀ glyph colors
  // already read at a glance, and a neutral man+woman glyph marks "any".
  const genderCycleOption = genderOptions.find((opt) => opt.value === selectedGender);
  const genderCycleLabel = genderCycleOption?.label ?? UyDosh.t('filter.gender.any', lang);
  const genderChipCompact = UyDosh.chipButtonHtml({
    className: `chip chip-icon-only chip-gender${genderApplies ? '' : ' is-disabled'}`,
    attrs: {
      'data-gender-cycle': true,
      // Set only while a gender is picked so the existing
      // `.chips-compact .chip-gender[data-gender="…"][aria-pressed="true"]`
      // color rules in telegram-index.css keep applying. The `[data-gender]`
      // click handler below skips this chip via :not([data-gender-cycle]).
      'data-gender': genderCycleOption ? selectedGender : false,
    },
    pressed: genderCycleOption != null,
    icon: genderCycleOption
      ? UyDosh.filterGenderIcon(selectedGender, { pressed: false })
      : UyDosh.iconGenderAny(),
    ariaLabel: `${UyDosh.t('filter.gender.aria', lang)}: ${genderCycleLabel}`,
  });

  const photoPressed = state.filters.withPhoto;
  const photoChip = UyDosh.chipButtonHtml({
    className: 'chip chip-photo',
    attrs: { 'data-with-photo': true },
    pressed: photoPressed,
    icon: UyDosh.filterPhotoIcon({ pressed: false }),
    label: UyDosh.t('filter.photo.chipLabel', lang),
    ariaLabel: UyDosh.t('filter.photo.aria', lang),
  });

  // Compact-row twin (icon only, matching typeChipCompact/genderChipCompact):
  // the label stays in the DOM (via `.chip-icon-only .chip-label { display: none }`)
  // for consistency, but read via `ariaLabel` for assistive tech.
  const photoChipCompact = UyDosh.chipButtonHtml({
    className: 'chip chip-icon-only chip-photo',
    attrs: { 'data-with-photo': true },
    pressed: photoPressed,
    icon: UyDosh.filterPhotoIcon({ pressed: false }),
    ariaLabel: UyDosh.t('filter.photo.aria', lang),
  });

  // "3D View" mini filter — shown in both the expanded and collapsed
  // (compact) ribbons, matching the mobile app's 3D room-scan badge/icon
  // (see Room3dIconBadge, Icons.view_in_ar). Expanded: second row, right
  // after the photo chip. Compact: still last in the icon ribbon.
  const threeDPressed = state.filters.has3dTour;
  const threeDChip = UyDosh.chipButtonHtml({
    className: 'chip chip-3d',
    attrs: { 'data-has-3d-tour': true },
    pressed: threeDPressed,
    icon: UyDosh.filterThreeDIcon(),
    label: UyDosh.t('filter.threeDTour.chipLabel', lang),
    ariaLabel: UyDosh.t('filter.threeDTour.aria', lang),
  });

  // Compact-row twin — same reasoning as photoChipCompact above.
  const threeDChipCompact = UyDosh.chipButtonHtml({
    className: 'chip chip-icon-only chip-3d',
    attrs: { 'data-has-3d-tour': true },
    pressed: threeDPressed,
    icon: UyDosh.filterThreeDIcon(),
    ariaLabel: UyDosh.t('filter.threeDTour.aria', lang),
  });

  const currentPeriod = periodOptions.find((opt) => opt.value === state.filters.createdWithinDays) ?? periodOptions[0];
  const periodChip = UyDosh.chipButtonHtml({
    className: 'chip chip-period',
    attrs: { 'data-period-cycle': true },
    icon: '',
    label: currentPeriod.label,
    ariaLabel: `${UyDosh.t('filter.period.aria', lang)}: ${currentPeriod.label}`,
  });

  // "Sort by price" cycling chip: same single-button cycle pattern as the
  // period/district/metro-line chips above. Lives in the second filter row
  // (next to rooms and photo). List-view only — hidden on the Map tab via
  // `.filters--map-view` (see updateViewTabs) since map pins aren't sorted.
  const priceSortOrder = state.filters.priceSortOrder;
  const priceSortAriaLabel = priceSortOrder
    ? UyDosh.t(priceSortOrder === 'asc' ? 'filter.priceSort.asc' : 'filter.priceSort.desc', lang)
    : UyDosh.t('filter.priceSort.aria', lang);
  const priceSortChip = UyDosh.chipButtonHtml({
    className: 'chip chip-price-sort',
    attrs: { 'data-price-sort-cycle': true },
    pressed: priceSortOrder != null || state.filters.maxPrice != null,
    icon: UyDosh.filterPriceSortIcon(priceSortOrder),
    label: state.filters.maxPrice != null ? `≤ ${UyDosh.formatStoredListingPrice(state.filters.maxPrice, lang)}` : UyDosh.t('filter.priceSort.chipLabel', lang),
    iconAfterLabel: true,
    ariaLabel: priceSortAriaLabel,
  });

  // Compact-row twin — unlike the other icon-only compact chips, this one
  // keeps a "$" glyph next to the arrow (via `.chip-price-sort-compact` in
  // telegram-index.css, which overrides the usual `.chip-icon-only .chip-label
  // { display: none }` rule) since a bare up/down chevron wouldn't read as
  // "price" at a glance in the dense icon-only ribbon. Only the compact
  // twin carries the "$" glyph now — the expanded chip's "Цена"/"Price"
  // label already says what it sorts by, so it doesn't need one too.
  const priceSortChipCompact = UyDosh.chipButtonHtml({
    className: 'chip chip-icon-only chip-price-sort chip-price-sort-compact',
    attrs: { 'data-price-sort-cycle': true },
    pressed: priceSortOrder != null || state.filters.maxPrice != null,
    icon: UyDosh.filterPriceSortIcon(priceSortOrder),
    label: UyDosh.getPriceDisplayCurrency?.() === 'national' ? UyDosh.t('card.currencyUzs', lang) : '$',
    iconAfterLabel: true,
    ariaLabel: priceSortAriaLabel,
  });

  // Single cycling metro-line button: bare grey "M" badge that steps to the
  // next line (Chilanzar -> Uzbekistan -> ...) on each tap instead of a row
  // of four separate line buttons, revealing the selected line's name via a
  // slide + fade animation (`.chip-label-collapse` in telegram-shared.css) —
  // see `metroLineChipHtml`/`nextMetroLineId` in uydosh-icons.js. The
  // create-listing wizard still uses the four-button `metroLineChipsHtml`
  // ribbon (there the line is a required field, not a togglable filter).
  const lineChip = UyDosh.metroLineChipHtml(state.filters.subwayLineId, lang);

  // Collapsed row uses the same single cycling button, just denser (see
  // `.chip-line-compact` in telegram-shared.css).
  const lineChipCompact = UyDosh.metroLineChipHtml(state.filters.subwayLineId, lang, { compact: true });

  // District filter button: a single pin badge that opens a dropdown of every
  // district, so picking one no longer takes a tap per district — see
  // `districtChipHtml` in uydosh-icons.js and `openDistrictMenu` below.
  const districtChip = UyDosh.districtChipHtml(state.filters.locationId, lang);
  const districtChipCompact = UyDosh.districtChipHtml(state.filters.locationId, lang, { compact: true });

  filtersEl.classList.toggle('filters--collapsed', collapsed);
  const filtersToggleHtml = `
      <button
        type="button"
        class="filters-toggle"
        data-filters-toggle
        aria-expanded="${collapsed ? 'false' : 'true'}"
        aria-label="${UyDosh.escapeHtml(toggleLabel)}"
      >${filterChevronIcon()}${filterFunnelIcon()}</button>
  `;

  // Sits right under the expand/collapse chevron above (same right-edge
  // column, see `.filters-reset` margin-left: auto) — only in the expanded
  // ribbon, since the compact/collapsed rows have no room for it and are
  // reachable again by expanding first. Disabled once no filter differs
  // from its default, which also hides it (see `.filters-reset:disabled`
  // in telegram-index.css).
  const filtersResetHtml = `
      <button
        type="button"
        class="filters-reset"
        data-filters-reset
        data-haptic="warning"
        aria-label="${UyDosh.escapeHtml(UyDosh.t('filter.reset.aria', lang))}"
        ${hasActiveFilters() ? '' : 'disabled'}
      ><span class="icon" aria-hidden="true">${UyDosh.iconChrome('refresh')}</span></button>
  `;

  const categoryControls = roomsFilterApplies() ? roomsChipHtml(lang) : genderApplies ? genderSwitch : '';
  filtersEl.classList.toggle('filters--browser', browserFeedFilters());
  filtersEl.innerHTML = browserFeedFilters()
    ? browserFiltersHtml({ lang, typeOptions, genderSwitch, genderApplies, filtersResetHtml })
    : `
    <div class="filters-main">
      <div class="filters-slide filters-slide-expanded">
        <div class="filters-slide-inner">
          <div class="filters-expanded">
            <div class="filter-row filter-row-type">
              <div class="chips chips-type" role="group" aria-label="${UyDosh.escapeHtml(UyDosh.t('filter.type.aria', lang))}">
                ${typeChips}
                ${housingStatusChipHtml(lang)}
              </div>
              ${filtersToggleHtml}
            </div>
            ${categoryControls ? `<div class="filter-row filter-row-gender">
              <div class="filter-controls">
                ${categoryControls}
                <!-- ${state.filters.listingTypeId === LISTING_TYPE_HOUSING_GROUPS ? '' : photoChip} -->
                <!-- ${threeDChip} -->
              </div>
              ${filtersResetHtml}
            </div>` : ''}
            <div class="filter-row filter-row-metro">
              <div class="chips chips-metro" role="group" aria-label="${UyDosh.escapeHtml(UyDosh.t('filter.line.aria', lang))}">
                ${districtChip}
                ${lineChip}
                ${priceSortChip}
                <!-- ${state.filters.listingTypeId === LISTING_TYPE_HOUSING_GROUPS ? photoChip : ''} -->
                <!-- ${periodChip} -->
              </div>
              ${categoryControls ? '' : filtersResetHtml}
            </div>
          </div>
        </div>
      </div>
      <div class="filters-slide filters-slide-compact">
        <div class="filters-slide-inner">
          <div class="filters-collapsed">
            <div class="filter-row filter-row-compact">
              <div class="chips chips-compact" role="group" aria-label="${UyDosh.escapeHtml(UyDosh.t('filter.type.aria', lang))}">
                ${typeChipCompact}
                ${housingStatusChipHtml(lang)}
                ${roomsFilterApplies() ? roomsChipHtml(lang) : genderApplies ? genderChipCompact : ''}
                ${districtChipCompact}
                ${lineChipCompact}
                <!-- ${photoChipCompact} -->
                ${priceSortChipCompact}
                <!-- ${threeDChipCompact} -->
              </div>
              ${filtersToggleHtml}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  syncDistrictChipState();
  syncMetroLineCycleChipState();
  setFiltersCollapsedVisual(collapsed);
  setFiltersFoldedVisual(filtersFolded);

  filtersEl.querySelectorAll('[data-filters-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextCollapsed = !state.filtersCollapsed;
      state.filtersCollapsed = nextCollapsed;
      filtersCollapsedByScroll = false;
      unfoldFilters();
      // Re-anchor scroll-driven fold/collapse tracking to "now" on every manual
      // toggle (not just expand) so a manual collapse only folds to the bare
      // chevron after the user scrolls another FILTER_SCROLL_COLLAPSE_PX from
      // here, instead of inheriting a stale anchor from earlier in the page.
      resetFiltersScrollAnchor();
      persistFiltersCollapsed();
      setFiltersCollapsedVisual(nextCollapsed);
      if (state.view === 'map') {
        // The collapse/expand row swap animates via CSS grid-template-rows
        // (see .filters-slide); re-measure once now and once after the
        // transition so the map panel height tracks the ribbon's final size.
        withFeedMap((map) => {
          map.scheduleSyncFeedMapPanelHeight();
          setTimeout(() => map.scheduleSyncFeedMapPanelHeight(), 340);
        });
      }
    });
  });

  // Expanded-row leftover: per-type chips were replaced by the cycle button
  // (`data-listing-type-cycle`). Keep skipping that button here in case any
  // extra `data-listing-type` node is added later.
  filtersEl.querySelectorAll('[data-listing-type]:not([data-listing-type-cycle])').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = Number(btn.getAttribute('data-listing-type'));
      const toggledOff = next !== LISTING_TYPE_ALL && state.filters.listingTypeId === next;
      state.filters.listingTypeId = next === LISTING_TYPE_ALL || toggledOff ? LISTING_TYPE_ALL : next;
      if (state.filters.listingTypeId === LISTING_TYPE_HOUSING_GROUPS) {
        state.filters.housingStatus = normalizeHousingStatus(state.filters.housingStatus);
      } else {
        state.filters.housingStatus = null;
      }
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-housing-status]:not([data-housing-status-cycle])').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-housing-status');
      if (next !== 'all' && next !== 'with_apartment' && next !== 'without_apartment') return;
      state.filters.housingStatus = next === 'all' ? null : next;
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-housing-status-cycle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filters.housingStatus = nextHousingStatus(activeHousingStatus());
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-listing-type-cycle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      // all -> first type -> ... -> last type -> all, in typeOptions order
      // (off -> first type -> ... -> last type -> off).
      const order = typeOptions.map((opt) => opt.value);
      const index = order.indexOf(state.filters.listingTypeId);
      state.filters.listingTypeId = index === -1
        ? order[0]
        : index === order.length - 1
          ? LISTING_TYPE_ALL
          : order[index + 1];
      if (state.filters.listingTypeId === LISTING_TYPE_HOUSING_GROUPS) {
        state.filters.housingStatus = normalizeHousingStatus(state.filters.housingStatus);
      } else {
        state.filters.housingStatus = null;
      }
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-subway-line-cycle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filters.searchArea = null;
      state.filters.locationIds = [];
      state.filters.subwayStationIds = [];
      state.filters.subwayStationId = null;
      if (discoverySearch) discoverySearch.area = {};
      state.filters.subwayLineId = UyDosh.nextMetroLineId(state.filters.subwayLineId);
      // Metro and district are mutually exclusive location filters: picking a
      // line clears any district selection so the two never combine.
      if (state.filters.subwayLineId !== METRO_LINE_ANY) state.filters.locationId = DISTRICT_ANY;
      // Update the button(s) in place (instead of a full re-render) so the
      // icon-reveals-name transition gets to play on every tap, like the
      // district chip's cycle does.
      syncMetroLineCycleChipState();
      syncDistrictChipState();
      syncFiltersResetButtonState();
      persistFilters();
      logSearchEvent();
      resetAndLoad({ skipFiltersRender: true });
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-district-menu]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      if (districtMenuAnchor === btn && districtMenuEl && !districtMenuEl.hidden) {
        closeDistrictMenu();
        return;
      }
      openDistrictMenu(btn);
    });
  });

  // Expanded-row gender switch segments only — the compact cycle chip also
  // carries a `data-gender` attribute (for the pressed-state color CSS) and
  // must not get this toggle handler on top of its cycle handler below.
  filtersEl.querySelectorAll('[data-rooms-cycle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!roomsFilterApplies()) return;
      const order = [1, 2, 3, 4, 5];
      const index = order.indexOf(Number(state.filters.roomsNumber));
      state.filters.roomsNumber = index === -1
        ? order[0]
        : index === order.length - 1
          ? null
          : order[index + 1];
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-rooms]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!roomsFilterApplies()) return;
      const next = Number(btn.getAttribute('data-rooms'));
      state.filters.roomsNumber = state.filters.roomsNumber === next ? null : next;
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-subway-line]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = Number(btn.getAttribute('data-subway-line'));
      state.filters.searchArea = null;
      state.filters.locationIds = [];
      state.filters.subwayStationIds = [];
      state.filters.subwayStationId = null;
      if (discoverySearch) discoverySearch.area = {};
      state.filters.subwayLineId = state.filters.subwayLineId === next ? METRO_LINE_ANY : next;
      if (state.filters.subwayLineId !== METRO_LINE_ANY) state.filters.locationId = DISTRICT_ANY;
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-district-select]').forEach((select) => {
    select.addEventListener('change', () => {
      const next = Number(select.value) || DISTRICT_ANY;
      state.filters.searchArea = null;
      state.filters.locationIds = [];
      state.filters.subwayStationIds = [];
      state.filters.subwayStationId = null;
      if (discoverySearch) discoverySearch.area = {};
      state.filters.locationId = next;
      if (state.filters.locationId !== DISTRICT_ANY) state.filters.subwayLineId = METRO_LINE_ANY;
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-gender]:not([data-gender-cycle])').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!genderFilterApplies()) return;
      const next = Number(btn.getAttribute('data-gender'));
      const toggledOff = state.filters.gender === next;
      state.filters.gender = toggledOff ? GENDER_ANY : next;
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-gender-cycle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!genderFilterApplies()) return;
      // any -> male -> female -> any.
      const current = state.filters.gender;
      state.filters.gender = current === GENDER_ANY
        ? GENDER_MALE
        : current === GENDER_MALE
          ? GENDER_FEMALE
          : GENDER_ANY;
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-with-photo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filters.withPhoto = !state.filters.withPhoto;
      state.withPhotoExplicit = true;
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-has-3d-tour]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filters.has3dTour = !state.filters.has3dTour;
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-period-cycle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const currentIndex = PERIOD_OPTION_VALUES.indexOf(state.filters.createdWithinDays);
      const nextIndex = (currentIndex + 1) % PERIOD_OPTION_VALUES.length;
      state.filters.createdWithinDays = PERIOD_OPTION_VALUES[nextIndex];
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });

  filtersEl.querySelectorAll('[data-price-sort-cycle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const currentIndex = PRICE_SORT_ORDER_VALUES.indexOf(state.filters.priceSortOrder);
      const nextIndex = (currentIndex + 1) % PRICE_SORT_ORDER_VALUES.length;
      state.filters.priceSortOrder = PRICE_SORT_ORDER_VALUES[nextIndex];
      persistFilters();
      logSearchEvent();
      resetAndLoad();
    });
  });

  filtersEl.querySelectorAll('[data-max-price]').forEach((input) => {
    const applyMaxPrice = () => {
      const next = parseMaxPriceInput(input.value);
      if (state.filters.maxPrice === next) return;
      state.filters.maxPrice = next;
      persistFilters();
      logSearchEvent();
      resetAndLoad();
    };
    input.addEventListener('change', applyMaxPrice);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        input.blur();
      }
    });
  });

  filtersEl.querySelectorAll('[data-filters-reset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!hasActiveFilters()) return;
      state.filters.listingTypeId = LISTING_TYPE_ALL;
      state.filters.housingStatus = null;
      state.filters.gender = GENDER_ANY;
      state.filters.roomsNumber = null;
      state.filters.withPhoto = DEFAULT_WITH_PHOTO;
      state.withPhotoExplicit = false;
      state.filters.has3dTour = DEFAULT_HAS_3D_TOUR;
      state.filters.subwayLineId = METRO_LINE_ANY;
      state.filters.locationId = DISTRICT_ANY;
      state.filters.createdWithinDays = PERIOD_DEFAULT_DAYS;
      state.filters.priceSortOrder = null;
      state.filters.searchArea = null;
      state.filters.locationIds = [];
      state.filters.subwayStationIds = [];
      state.filters.subwayStationId = null;
      state.filters.minPrice = null;
      state.filters.maxPrice = null;
      if (discoverySearch) { discoverySearch.exclude = null; discoverySearch.area = {}; }
      persistFilters();
      logSearchEvent();
      resetAndLoad();
      if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
    });
  });
}

/** Keeps the "reset filters" trash button's `disabled` state in sync with
 * `hasActiveFilters()` for handlers that pass `skipFiltersRender: true` to
 * `resetAndLoad()` (currently the district menu and metro-line cycle button)
 * so it doesn't skip the full `renderFilters()` that would otherwise
 * update it. Without this, picking a district or metro line left the button
 * stuck disabled (and thus hidden, per `.filters-reset:disabled`) even
 * though a filter was now active. */
function syncFiltersResetButtonState() {
  const active = hasActiveFilters();
  filtersEl.querySelectorAll('[data-filters-reset]').forEach((btn) => {
    btn.disabled = !active;
  });
}

/** Updates the already-rendered metro-line cycle button(s) (expanded +
 * compact rows) in place: like the district chip below, this single button's
 * label/color changes on every tap (it cycles through lines), so this
 * rewrites `.chip-label` text and `--line-color` too — not just
 * `aria-pressed` — while still avoiding a full re-render, so the
 * reveal/collapse transition plays each time. */
function syncMetroLineCycleChipState() {
  const lang = UyDosh.getLang();
  const stationIds = state.filters.subwayStationIds;
  const selected = stationIds.length || state.filters.subwayStationId ? 1 : state.filters.subwayLineId;
  const selectedLabel = stationIds.length || state.filters.subwayStationId ? `${UyDosh.t('filter.line.placeholder', lang)} · ${stationIds.length || 1}` : selected > 0 ? UyDosh.metroLineLabel(selected, lang) : '';
  const ariaLabel = selected > 0 ? selectedLabel : UyDosh.t('filter.line.aria', lang);
  // Full row falls back to the "Метро" placeholder once cycled back to off (see
  // metroLineChipHtml's `compact` branch); the compact row stays icon-only, same as
  // its own initial render.
  const placeholderLabel = UyDosh.t('filter.line.placeholder', lang);
  filtersEl.querySelectorAll('[data-subway-line-cycle]').forEach((btn) => {
    btn.setAttribute('aria-pressed', selected > 0 ? 'true' : 'false');
    btn.setAttribute('aria-label', ariaLabel);
    if (selected > 0) {
      btn.style.setProperty('--line-color', UyDosh.metroLineColor(selected));
    } else {
      btn.style.removeProperty('--line-color');
    }
    const labelEl = btn.querySelector('.chip-label');
    if (labelEl) {
      labelEl.textContent =
        selectedLabel || (btn.classList.contains('chip-line-compact') ? '' : placeholderLabel);
    }
  });
}

/** Updates the already-rendered district button(s) (expanded + compact rows)
 * in place after a menu pick, rewriting `.chip-label` text and `--line-color`
 * without a full re-render. */
function syncDistrictChipState() {
  const lang = UyDosh.getLang();
  const ids = state.filters.locationIds;
  const selected = ids.length ? ids[0] : state.filters.locationId;
  const selectedLabel = ids.length > 1
    ? UyDosh.listingLocationLabel({ listing_type_id: 3, search_locations: ids.map(id => ({ id, name_ru: UyDosh.districtLabel(id, 'ru'), name_en: UyDosh.districtLabel(id, 'en'), name_uz: UyDosh.districtLabel(id, 'uz') })) }, lang)
    : selected > 0 ? UyDosh.districtLabel(selected, lang) : '';
  const ariaLabel = selected > 0 ? selectedLabel : UyDosh.t('filter.district.aria', lang);
  // Full row falls back to the "Район" placeholder once cleared (see
  // districtChipHtml's `compact` branch); the compact row stays icon-only, same as
  // its own initial render.
  const placeholderLabel = UyDosh.t('filter.district.placeholder', lang);
  filtersEl.querySelectorAll('[data-district-menu]').forEach((btn) => {
    btn.setAttribute('aria-pressed', selected > 0 ? 'true' : 'false');
    btn.setAttribute('aria-label', ariaLabel);
    // Each pick can land on a different district, so its color (mirrors the
    // mobile map's per-district palette — see `UyDosh.districtColor`) has to
    // be re-applied here too, not just baked into the initial render.
    if (selected > 0) {
      btn.style.setProperty('--line-color', UyDosh.districtColor(selected));
    } else {
      btn.style.removeProperty('--line-color');
    }
    const labelEl = btn.querySelector('.chip-label');
    if (labelEl) {
      labelEl.textContent =
        selectedLabel || (btn.classList.contains('chip-line-compact') ? '' : placeholderLabel);
    }
  });
}

let districtMenuEl = null;
let districtMenuAnchor = null;

function selectedDistrictFilterId() {
  const ids = state.filters.locationIds;
  if (ids.length > 1) return null;
  return Number(ids[0] || state.filters.locationId) || DISTRICT_ANY;
}

function districtMenuHtml(lang) {
  const selected = selectedDistrictFilterId();
  const anyLabel = UyDosh.t('filter.district.any', lang);
  const anySelected = selected === DISTRICT_ANY;
  const options = [
    `<button type="button" class="district-menu-option${anySelected ? ' is-selected' : ''}" role="option" data-district-id="${DISTRICT_ANY}" aria-selected="${anySelected ? 'true' : 'false'}">
      <span class="district-menu-swatch district-menu-swatch-any" aria-hidden="true"></span>
      <span class="district-menu-label">${UyDosh.escapeHtml(anyLabel)}</span>
      <span class="district-menu-check" aria-hidden="true">${anySelected ? '✓' : ''}</span>
    </button>`,
    ...UyDosh.districtIdsAlphabetical(lang).map((id) => {
      const label = UyDosh.districtLabel(id, lang);
      const isSelected = selected === id;
      return `<button type="button" class="district-menu-option${isSelected ? ' is-selected' : ''}" role="option" data-district-id="${id}" aria-selected="${isSelected ? 'true' : 'false'}" style="--district-color:${UyDosh.districtColor(id)}">
        <span class="district-menu-swatch" aria-hidden="true"></span>
        <span class="district-menu-label">${UyDosh.escapeHtml(label)}</span>
        <span class="district-menu-check" aria-hidden="true">${isSelected ? '✓' : ''}</span>
      </button>`;
    }),
  ];
  return options.join('');
}

function ensureDistrictMenu() {
  if (districtMenuEl) return districtMenuEl;
  districtMenuEl = document.createElement('div');
  districtMenuEl.className = 'district-menu';
  districtMenuEl.id = 'district-menu';
  districtMenuEl.hidden = true;
  districtMenuEl.setAttribute('role', 'listbox');
  document.body.appendChild(districtMenuEl);
  districtMenuEl.addEventListener('click', (event) => {
    const option = event.target.closest('[data-district-id]');
    if (!option) return;
    applyDistrictFilter(option.getAttribute('data-district-id'));
    closeDistrictMenu();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!districtMenuEl || districtMenuEl.hidden) return;
    if (districtMenuEl.contains(event.target) || districtMenuAnchor?.contains(event.target)) return;
    closeDistrictMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeDistrictMenu();
  });
  window.addEventListener('resize', () => {
    if (!districtMenuEl || districtMenuEl.hidden || !districtMenuAnchor) return;
    positionDistrictMenu(districtMenuEl, districtMenuAnchor);
  });
  window.addEventListener('scroll', () => {
    if (!districtMenuEl || districtMenuEl.hidden || !districtMenuAnchor) return;
    positionDistrictMenu(districtMenuEl, districtMenuAnchor);
  }, { passive: true });
  return districtMenuEl;
}

function positionDistrictMenu(menu, btn) {
  const rect = btn.getBoundingClientRect();
  const pad = 12;
  const width = Math.min(280, window.innerWidth - pad * 2);
  menu.style.width = `${width}px`;
  let left = rect.left;
  if (left + width > window.innerWidth - pad) left = window.innerWidth - pad - width;
  if (left < pad) left = pad;
  menu.style.left = `${Math.round(left)}px`;
  const below = window.innerHeight - rect.bottom - 8;
  const above = rect.top - 8;
  const preferred = Math.min(menu.scrollHeight || 360, 420);
  const openUp = below < Math.min(preferred, 220) && above > below;
  menu.classList.toggle('is-above', openUp);
  if (openUp) {
    const maxHeight = Math.max(160, above - pad);
    menu.style.maxHeight = `${Math.round(maxHeight)}px`;
    const height = Math.min(menu.scrollHeight, maxHeight);
    menu.style.top = `${Math.round(Math.max(pad, rect.top - height - 6))}px`;
  } else {
    const maxHeight = Math.max(160, below - pad);
    menu.style.maxHeight = `${Math.round(maxHeight)}px`;
    menu.style.top = `${Math.round(rect.bottom + 6)}px`;
  }
}

function openDistrictMenu(btn) {
  const lang = UyDosh.getLang();
  const menu = ensureDistrictMenu();
  menu.innerHTML = districtMenuHtml(lang);
  menu.setAttribute('aria-label', UyDosh.t('filter.district.aria', lang));
  menu.hidden = false;
  districtMenuAnchor = btn;
  filtersEl.querySelectorAll('[data-district-menu]').forEach((chip) => {
    chip.setAttribute('aria-expanded', chip === btn ? 'true' : 'false');
  });
  positionDistrictMenu(menu, btn);
  menu.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}

function closeDistrictMenu() {
  if (districtMenuEl) districtMenuEl.hidden = true;
  districtMenuAnchor = null;
  filtersEl?.querySelectorAll('[data-district-menu]').forEach((chip) => {
    chip.setAttribute('aria-expanded', 'false');
  });
}

function applyDistrictFilter(nextId) {
  state.filters.searchArea = null;
  state.filters.locationIds = [];
  state.filters.subwayStationIds = [];
  state.filters.subwayStationId = null;
  if (discoverySearch) discoverySearch.area = {};
  state.filters.locationId = Number(nextId) || DISTRICT_ANY;
  // Metro and district are mutually exclusive location filters: picking a
  // district clears any metro line selection so the two never combine.
  if (state.filters.locationId !== DISTRICT_ANY) state.filters.subwayLineId = METRO_LINE_ANY;
  syncDistrictChipState();
  syncMetroLineCycleChipState();
  syncFiltersResetButtonState();
  persistFilters();
  logSearchEvent();
  resetAndLoad({ skipFiltersRender: true });
  if (state.view === 'map') withFeedMap((map) => map.loadFeedMap());
}

// Bumped on every filter change / reset so a slow, still-in-flight `loadMore()`
// request from a *previous* filter selection can recognize it's stale once it
// resolves and discard itself instead of appending its (now wrong) results —
// mirrors the `mapLoadGeneration` guard in telegram-feed-map.js. Without this,
// rapidly switching filters (e.g. tapping through metro lines) could let an
// older, slower response land after a newer one and clobber the grid with
// results for a filter that's no longer selected.
let loadGeneration = 0;

function resetAndLoad({ skipFiltersRender = false } = {}) {
  if (discoverySearch) {
    const params = new URLSearchParams(location.search);
    for (const key of ['listingTypeId', 'subwayStationId', 'locationId', 'locationIds', 'subwayStationIds', 'minPrice', 'maxPrice', 'gender', 'subwayLineId', 'createdWithinDays', 'priceSortOrder', 'withPhoto', 'has3dTour']) {
      const value = state.filters[key];
      if (value != null) params.set(key, value);
      else params.delete(key);
    }
    if (!discoverySearch.exclude) params.delete('exclude');
    if (!discoverySearch.area.uz) for (const lang of ['uz', 'ru', 'en']) params.delete(`area_${lang}`);
    history.replaceState(null, '', `${location.pathname}?${params}`);
    renderDiscoveryBanner();
  }
  loadGeneration += 1;
  clearFeedScrollState();
  state.page = 0;
  state.totalPages = 1;
  state.items = [];
  state.reachedEnd = false;
  state.emptyResultHapticFired = false;
  state.errored = false;
  state.loading = false;
  gridEl.innerHTML = '';
  statusEl.innerHTML = '';
  if (!skipFiltersRender) renderFilters();
  if (state.view === 'list') loadMore();
}

const FEED_ID_TITLE = /^(?:\p{Extended_Pictographic}\uFE0F?\s*)*id\s*[:：]\s*\d+\s*$/iu;

/** Room count written in the post: "Количество комнат: 3" or "СДАЁТСЯ | 3-КОМНАТНАЯ". */
function roomCountFromListingText(text) {
  const stated = text.match(/количество\s+комнат\s*[:：]\s*(\d+)/iu);
  if (stated) return stated[1];
  const headline = text.match(/сда[её]тся\s*\|\s*(\d+)\s*-\s*комнатн/iu);
  if (headline) return headline[1];
  const adjective = text.match(/(\d+)\s*-\s*комнатн/iu);
  return adjective ? adjective[1] : null;
}

/**
 * Feed card headline. Templated posts keep "ID: 1453" as the stored title
 * (the detail screen still shows it); the card says how many rooms the post lists.
 */
function feedCardTitle(listing, lang = UyDosh.getLang()) {
  const title = String(listing?.title || '').trim();
  if (!FEED_ID_TITLE.test(title)) return title;
  const description = String(
    listing.description || listing.description_ru || listing.description_uz || listing.description_en || '',
  );
  const rooms = roomCountFromListingText(description);
  if (!rooms) return title;
  if (lang === 'uz') return `${rooms} xonali kvartira ijaraga beriladi`;
  if (lang === 'en') return `${rooms}-room apartment for rent`;
  return `Сдаётся ${rooms}-комнатная квартира`;
}

/**
 * Author portrait in the photo's top-right corner. Prefer the person the
 * contact button writes to. Imported posts are owned by the import account,
 * so that account's username is not a fallback.
 * A person glyph stays underneath so a missing photo still reads as an avatar.
 */
function isGroupFeedListing(listing) {
  const typeId = Number(listing?.listing_type_id ?? listing?.listing_type?.id);
  return typeId === 3 || listing?.listing_type?.code === 'group_forming';
}

function groupFeedOccupancy(listing) {
  if (!isGroupFeedListing(listing) || listing?.is_imported) return null;
  const target = Number(listing?.group_context?.group_size_target ?? listing?.group_size_target);
  if (!Number.isFinite(target) || target < 1) return null;
  let filled = Number(listing?.group_context?.group_member_count ?? listing?.group_member_count);
  if (!Number.isFinite(filled) || filled < 1) filled = 1;
  if (filled > target) filled = target;
  return { filled, target };
}

function groupOrganizerHandle(listing) {
  const fromContact = typeof UyDosh.listingContactTelegram === 'function'
    ? UyDosh.listingContactTelegram(listing)
    : '';
  const fromUser = listing?.is_imported
    ? ''
    : String(listing?.user?.telegram_username || '').trim().replace(/^@+/, '');
  return fromContact || fromUser;
}

function groupFeedSlotHtml(listing, { filled = false, organizer = false } = {}) {
  const person = typeof UyDosh.iconChrome === 'function' ? UyDosh.iconChrome('person') : '';
  const handle = organizer ? groupOrganizerHandle(listing) : '';
  const url = handle && typeof UyDosh.telegramAvatarUrl === 'function'
    ? UyDosh.telegramAvatarUrl(handle)
    : '';
  const photo = url
    ? `<img loading="lazy" fetchpriority="low" src="${UyDosh.escapeHtml(url)}" alt="" referrerpolicy="no-referrer" onerror="this.remove();" />`
    : '';
  const kind = organizer ? 'is-organizer' : filled ? 'is-filled' : 'is-empty';
  const label = organizer ? UyDosh.t('detail.group.organizer') : '';
  return `<span class="card-group-slot ${kind}"${label ? ` role="img" aria-label="${UyDosh.escapeHtml(label)}"` : ' aria-hidden="true"'}>${person}${photo}</span>`;
}

/** Organizer portrait, other filled seats, and the empty seats still open. */
function groupFeedPeopleHtml(listing, lang = UyDosh.getLang()) {
  const occupancy = groupFeedOccupancy(listing);
  if (!occupancy) return '';
  const visible = Math.min(occupancy.target, 6);
  const filledVisible = Math.min(occupancy.filled, visible);
  const slots = [];
  for (let index = 0; index < visible; index += 1) {
    slots.push(groupFeedSlotHtml(listing, {
      organizer: index === 0,
      filled: index < filledVisible,
    }));
  }
  const spots = UyDosh.t('detail.group.spots', lang)
    .replace('{count}', String(occupancy.filled))
    .replace('{target}', String(occupancy.target));
  return `<span class="card-group-people">
    <span class="card-group-slots">${slots.join('')}</span>
    <span class="card-group-spots">${UyDosh.escapeHtml(spots)}</span>
  </span>`;
}

function listingOwnerAvatarHtml(listing) {
  const fromContact = typeof UyDosh.listingContactTelegram === 'function'
    ? UyDosh.listingContactTelegram(listing)
    : '';
  const fromUser = listing?.is_imported
    ? ''
    : String(listing?.user?.telegram_username || '').trim().replace(/^@+/, '');
  const handle = fromContact || fromUser;
  const url = handle && typeof UyDosh.telegramAvatarUrl === 'function'
    ? UyDosh.telegramAvatarUrl(handle)
    : '';
  const label = UyDosh.t('detail.author');
  const fallback = typeof UyDosh.iconChrome === 'function' ? UyDosh.iconChrome('person') : '';
  const photo = url
    ? `<img loading="lazy" fetchpriority="low" src="${UyDosh.escapeHtml(url)}" alt="" referrerpolicy="no-referrer" onerror="this.remove();" />`
    : '';
  return `<span class="owner-avatar" role="img" aria-label="${UyDosh.escapeHtml(label)}">${fallback}${photo}</span>`;
}

function feedCoverUrl(original) {
  return original.replace(/^(https:\/\/d209xrpmuvrbjf\.cloudfront\.net\/listings\/\d+\/\d+)\.jpg$/, '$1.feed.webp');
}

function listingCardHtml(listing, index = 0) {
  const lang = UyDosh.getLang();
  const photo = UyDosh.primaryPhoto(listing);
  const original = photo ? UyDosh.photoUrl(photo) : '';
  const photoSrc = feedCoverUrl(original);
  const priority = index === 0 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  const fallback = original === photoSrc ? '' : ` data-original="${UyDosh.escapeHtml(original)}"`;
  const title = UyDosh.escapeHtml(feedCardTitle(listing));
  const price = UyDosh.formatPrice(listing, lang);
  const typeName = UyDosh.listingTypeBadgeLabel(listing, lang);
  const listingTypeId = listing.listing_type_id ?? listing.listing_type?.id;
  const typeColor = UyDosh.listingTypeColor(listingTypeId, listing.housing_status);
  const locName = UyDosh.listingLocationLabel(listing, lang);
  const metro = UyDosh.localized(listing.subway_station, lang);
  const rooms = Number(listing.rooms_number);
  const metaParts = [];
  if (locName) {
    metaParts.push(`<span>${UyDosh.iconPin()}${UyDosh.escapeHtml(locName)}</span>`);
  }
  if (metro) {
    const line = UyDosh.resolveMetroLine(listing);
    metaParts.push(`<span>${UyDosh.iconMetro(line)}${UyDosh.escapeHtml(metro)}</span>`);
  }
  const roomsHtml = Number.isFinite(rooms) && rooms > 0
    ? `<span class="rooms-badge">${rooms >= 5 ? '5+' : rooms} ${UyDosh.escapeHtml(UyDosh.t('card.rooms'))}</span>`
    : '';
  const privateRoomHtml = listing.private_room
    ? `<div class="meta meta-private-room"><span>${UyDosh.iconLock()}${UyDosh.escapeHtml(UyDosh.t('card.privateRoom'))}</span></div>`
    : '';
  const priceHtml = price ? `<div class="price">${price}<small>${UyDosh.escapeHtml(UyDosh.priceSuffixText(listing, lang))}</small></div>` : '';
  const first = UyDosh.firstMonthAmount(listing, lang);
  const firstHtml = first
    ? `<small class="first-month">${UyDosh.escapeHtml(UyDosh.t('card.firstMonth', lang))} ${first}</small>`
    : '';
  const basis = listing.housing_status === 'with_apartment' && listing.price_status !== 'free'
    ? ({ per_room: 'card.perRoom', per_person: 'card.perPerson', estimated_per_person: 'card.estimatedShare', total: 'card.wholeRent' })[listing.price_basis]
    : UyDosh.isTotalBudget(listing) ? 'card.rate.groupTotal'
    : Number(listing.listing_type_id) === 1 ? 'card.budgetLabel' : null;
  const basisHtml = basis ? `<small class="first-month">${UyDosh.escapeHtml(UyDosh.t(basis, lang))}</small>` : '';
  const priceColHtml = (priceHtml || firstHtml || roomsHtml || privateRoomHtml)
    ? `<div class="price-col">${priceHtml}${basisHtml}${firstHtml}${roomsHtml}${privateRoomHtml}</div>`
    : '';

  const featured = UyDosh.isFeatured(listing)
    ? `<div class="featured-badge">${UyDosh.escapeHtml(UyDosh.t('card.featured'))}</div>`
    : '';
  const typeStyle = typeColor ? ` style="--badge-type-color:${typeColor}"` : '';
  const typeIcon = UyDosh.listingTypeBadgeIcon(listing);
  const typeBadge = typeName
    ? `<span class="type-badge" data-type="${Number(listingTypeId) || ''}"${typeStyle}>${typeIcon ? `<span class="type-badge-glyph">${typeIcon}</span>` : ''}<span class="type-badge-label">${UyDosh.escapeHtml(typeName)}</span></span>`
    : '';
  const genderPhotoBadge = UyDosh.listingPhotoGenderBadgeHtml(listing, lang);
  const photoBadges = (typeBadge || genderPhotoBadge)
    ? `<div class="thumb-badges">${typeBadge}${genderPhotoBadge}</div>`
    : '';
  const amenityRow = UyDosh.amenityIconsRowHtml(listing.amenities, lang);
  const posted = listing.created_at
    ? UyDosh.formatListingCardPublicationDate(listing.created_at, lang)
    : '';
  const groupPeople = groupFeedPeopleHtml(listing, lang);
  const amenityHtml = (groupPeople || amenityRow || posted)
    ? `<div class="card-footer"><div class="amenity-row">
        ${groupPeople || (amenityRow ? `<span class="amenity-row-icons">${amenityRow}</span>` : '<span class="amenity-row-icons"></span>')}
        ${posted ? `<span class="card-posted">${UyDosh.iconCalendar()}${UyDosh.escapeHtml(posted)}</span>` : ''}
      </div></div>`
    : '';
  const photoDots = UyDosh.cardPhotoDotsHtml(listing);
  // Top-right is the owner avatar. The 3D marker drops below it (see CSS).
  // Group cards show the organizer in the footer instead.
  const ownerAvatar = groupPeople ? '' : listingOwnerAvatarHtml(listing);
  const threeDBadge = UyDosh.threeDTourBadgeHtml(listing, lang);
  const placeholderSrc = !photoSrc ? UyDosh.noPhotoPlaceholderImageUrl(listing) : '';
  const thumb = photoSrc
    ? `<div class="thumb"><img ${priority}${fallback} decoding="async" src="${UyDosh.escapeHtml(photoSrc)}" alt="${title}" onerror="if(this.dataset.original){this.src=this.dataset.original;delete this.dataset.original}else{this.parentElement.classList.add('empty');this.remove()}" />${featured}${photoBadges}${ownerAvatar}${threeDBadge}${photoDots}</div>`
    : placeholderSrc
      ? `<div class="thumb thumb-placeholder"><img loading="lazy" decoding="async" src="${UyDosh.escapeHtml(placeholderSrc)}" alt="${title}" />${featured}${photoBadges}${ownerAvatar}${threeDBadge}</div>`
      : `<div class="thumb empty">${featured}${photoBadges}${ownerAvatar}${threeDBadge}</div>`;

  return `
    <a class="card" href="${UyDosh.escapeHtml(discoveryListingUrl(listing.id))}">
      ${thumb}
      <div class="body">
        <div class="title-row">
          <div class="title-col">
            <div class="title">${title}</div>
            ${metaParts.length ? `<div class="meta">${metaParts.join('')}</div>` : ''}
          </div>
          ${priceColHtml}
        </div>
        ${amenityHtml}
      </div>
    </a>
  `;
}

function renderAll() {
  gridEl.innerHTML = isHostelsOnlyFilter()
    ? state.items.map(hostelCardHtml).join('')
    : state.items.map(listingCardHtml).join('');
}

/**
 * Re-applies only the language-dependent bits of an already-rendered card
 * (labels, badges, translated meta text) without touching its `<thumb><img>` —
 * used on language change instead of `renderAll()` so previously loaded photos
 * aren't torn down/re-decoded and long, already-scrolled grids don't repaint
 * in one big expensive reflow. Falls back to `renderAll()` if anything about
 * the existing DOM doesn't look like what this function expects.
 */
function patchCardThumbBadges(oldThumb, newThumb) {
  const oldImg = oldThumb.querySelector(':scope > img');
  const newImg = newThumb.querySelector(':scope > img');
  for (const child of Array.from(oldThumb.children)) {
    if (child !== oldImg) child.remove();
  }
  for (const child of Array.from(newThumb.children)) {
    if (child !== newImg) oldThumb.appendChild(child);
  }
}

function patchCardLanguage(cardEl, listing) {
  const tmp = document.createElement('div');
  tmp.innerHTML = listingCardHtml(listing);
  const newCard = tmp.firstElementChild;
  if (!newCard) return false;
  const oldBody = cardEl.querySelector(':scope > .body');
  const newBody = newCard.querySelector(':scope > .body');
  if (!oldBody || !newBody) return false;
  oldBody.replaceWith(newBody);
  const oldThumb = cardEl.querySelector(':scope > .thumb');
  const newThumb = newCard.querySelector(':scope > .thumb');
  if (oldThumb && newThumb) patchCardThumbBadges(oldThumb, newThumb);
  return true;
}

function updateCardsLanguage() {
  if (isHostelsOnlyFilter()) {
    renderAll();
    return;
  }
  const cards = gridEl.querySelectorAll(':scope > a.card');
  if (cards.length !== state.items.length) {
    // Structural mismatch (shouldn't normally happen) — fall back to a full rebuild.
    renderAll();
    return;
  }
  cards.forEach((cardEl, i) => {
    if (!patchCardLanguage(cardEl, state.items[i])) renderAll();
  });
}

function appendListings(list) {
  const frag = document.createElement('div');
  frag.innerHTML = list.map(listingCardHtml).join('');
  while (frag.firstChild) gridEl.appendChild(frag.firstChild);
}

function showSkeletons(n = 6) {
  const row = `
    <div class="skeleton">
      <div class="thumb"></div>
      <div class="body">
        <div class="line w60"></div>
        <div class="line w40"></div>
      </div>
    </div>`;
  statusEl.innerHTML = '';
  const holder = document.createElement('div');
  holder.className = 'grid';
  holder.style.gridColumn = '1 / -1';
  holder.innerHTML = row.repeat(n);
  statusEl.appendChild(holder);
}

function showError() {
  const retryButtonHtml = `
    <button class="btn" id="retry" type="button">${UyDosh.iconChrome('refresh')}<span>${UyDosh.escapeHtml(UyDosh.t('feed.retry'))}</span></button>
  `;
  // Only center the error in the middle of the (otherwise empty) screen when there's
  // nothing else on the page yet, i.e. the very first page failed to load — a
  // *pagination* failure (loading page 2+ while earlier pages' cards are still showing)
  // keeps the plain inline treatment below the existing grid instead, same as `showEnd()`
  // distinguishes an empty feed from an in-progress one.
  if (state.items.length === 0) {
    feedListPanel?.classList.add('is-empty');
    statusEl.className = 'status is-error-state';
    statusEl.innerHTML = `
      <div class="feed-error-state">
        <p class="feed-error-state-title">${UyDosh.escapeHtml(UyDosh.t('feed.error'))}</p>
        ${retryButtonHtml}
      </div>
    `;
  } else {
    feedListPanel?.classList.remove('is-empty');
    statusEl.className = 'status';
    statusEl.innerHTML = `
      <div>${UyDosh.escapeHtml(UyDosh.t('feed.error'))}</div>
      ${retryButtonHtml}
    `;
  }
  document.getElementById('retry')?.addEventListener('click', () => {
    state.errored = false;
    loadMore();
  });
}

function showEnd() {
  if (state.items.length === 0) {
    feedListPanel?.classList.add('is-empty');
    statusEl.className = 'status is-empty-state';
    statusEl.innerHTML = UyDosh.feedEmptyStateHtml();
    // Fires once per search/filter cycle (see `emptyResultHapticFired` reset in
    // `resetAndLoad`) — `showEnd()` also re-runs on e.g. a language switch while
    // already empty, which shouldn't buzz again.
    if (!state.emptyResultHapticFired) {
      state.emptyResultHapticFired = true;
      UyDosh.haptic.notFound();
    }
    return;
  }
  feedListPanel?.classList.remove('is-empty');
  statusEl.className = 'status';
  statusEl.innerHTML = '';
  statusEl.textContent = '';
}

function clearStatus() {
  feedListPanel?.classList.remove('is-empty');
  statusEl.className = 'status';
  statusEl.innerHTML = '';
  statusEl.textContent = '';
}

function showLoadingMore() {
  statusEl.innerHTML = UyDosh.loadingMarkup(UyDosh.t('feed.loading'));
}

function updatePagination(data, listings, page) {
  const totalPages = Number(data?.totalPages);
  if (Number.isFinite(totalPages) && totalPages >= 0) {
    state.totalPages = totalPages;
    return;
  }
  if (listings.length < PAGE_SIZE) {
    state.totalPages = page;
  }
}

function hostelMinPrice(hostel) {
  const prices = (hostel?.units || [])
    .filter((unit) => Number(unit?.beds_available) > 0 && Number(unit?.price) > 0)
    .map((unit) => Number(unit.price));
  return prices.length ? Math.min(...prices) : null;
}

function hostelFreeBeds(hostel) {
  return (hostel?.units || []).reduce((total, unit) => total + Number(unit?.beds_available || 0), 0);
}

function hostelCardHtml(hostel) {
  const lang = UyDosh.getLang();
  const title = UyDosh.escapeHtml(hostel?.name || '');
  const photoSrc = hostel?.photos?.[0]?.photo_url
    ? UyDosh.photoUrl(hostel.photos[0].photo_url)
    : UyDosh.hostelPlaceholderImageUrl();
  const price = hostelMinPrice(hostel);
  const beds = hostelFreeBeds(hostel);
  const address = UyDosh.escapeHtml(hostel?.address || UyDosh.t('mini.Tashkent'));
  const hostelTypeLabel = UyDosh.escapeHtml(UyDosh.t('filter.type.hostels', lang));
  const typeBadge = `<span class="type-badge" data-type="4" style="--badge-type-color:#a78bfa"><span class="type-badge-glyph">${UyDosh.filterListingTypeIcon(4)}</span><span class="type-badge-label">${hostelTypeLabel}</span></span>`;
  const thumb = `<div class="thumb thumb-placeholder"><img loading="lazy" decoding="async" src="${UyDosh.escapeHtml(photoSrc)}" alt="${title}" onerror="this.parentElement.classList.add('empty'); this.remove();" /><div class="thumb-badges">${typeBadge}</div></div>`;
  const priceHtml = price
    ? `<div class="price">${UyDosh.escapeHtml(UyDosh.formatAmount(price, lang))}<small>${UyDosh.escapeHtml(UyDosh.t('card.perMonth', lang))}</small></div>`
    : '';
  return `<a class="card hostel-feed-card" href="/telegram/hostel.html?id=${encodeURIComponent(hostel.id)}" data-hostel-card>${thumb}<div class="body"><div class="title-row"><div class="title-col"><div class="title">${title}</div><div class="meta"><span>${UyDosh.iconPin()}${address}</span><span>${beds} ${UyDosh.t(beds === 1 ? 'mini.bed' : 'mini.beds')}</span></div></div>${priceHtml ? `<div class="price-col">${priceHtml}</div>` : ''}</div></div></a>`;
}

function appendFeedItems(items) {
  const markup = isHostelsOnlyFilter() ? items.map(hostelCardHtml).join('') : items.map(listingCardHtml).join('');
  const frag = document.createElement('div');
  frag.innerHTML = markup;
  while (frag.firstChild) gridEl.appendChild(frag.firstChild);
}

const FIRST_FEED_KEY = 'uydosh-public-feed-v1';

// Keep only public card data. Never persist profiles, emails, coordinates or full descriptions.
function cacheCard(row) {
  const fields = ['id', 'price', 'min_price', 'max_price', 'first_month_price', 'price_basis', 'price_status', 'price_is_estimate', 'allows_bargaining', 'budget_options', 'listing_type', 'listing_type_id', 'rooms_number', 'private_room',
    'housing_status', 'host_resident', 'gender', 'is_imported', 'group_member_count', 'group_size_target',
    'reported_occupant_count', 'available_places', 'created_at', 'featured_at', 'location', 'subway_station',
    'search_locations', 'search_subway_stations', 'amenities', 'contact_telegram'];
  const card = Object.fromEntries(fields.map(key => [key, row[key]]));
  card.title = feedCardTitle(row);
  card.user = { telegram_username: row.user?.telegram_username };
  card.photos = (row.photos || []).map(({photo_url, photo_order, is_primary}) => ({photo_url, photo_order, is_primary}));
  if (row.search_area) card.search_area = { universityName: row.search_area.universityName, radiusKm: row.search_area.radiusKm };
  card.room_scan_glb_url = Boolean(row.room_scan_glb_url || row.point_cloud_url);
  return card;
}

function feedSnapshot() {
  if (isHostelsOnlyFilter() || !state.items.length) return null;
  return { filters: feedFiltersSignature(), ts: Date.now(), items: state.items.map(cacheCard),
    page: state.page, totalPages: state.totalPages, reachedEnd: state.reachedEnd };
}

function readFirstFeed() {
  if (discoverySearch || isHostelsOnlyFilter()) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(FIRST_FEED_KEY));
    if (saved?.filters === feedFiltersSignature() && Date.now() - saved.ts < 120000 &&
        saved.page === 1 && Array.isArray(saved.items) && saved.items.length <= PAGE_SIZE) return saved;
  } catch { /* Private storage may be unavailable. */ }
  return null;
}

function markFeedPainted() {
  if (window.uydoshFeedPainted) return;
  window.uydoshFeedPainted = true;
  performance.mark?.('uydosh-feed-cards');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    window.dispatchEvent(new Event('uydosh:feed-painted'));
  }));
}

// Preserve loaded images when revalidation returns the same cards.
function reconcileFirstPage(previous, items) {
  const nodes = [...gridEl.children];
  items.forEach((item, i) => {
    if (nodes[i] && JSON.stringify(previous[i]) === JSON.stringify(cacheCard(item))) return;
    if (nodes[i]) nodes[i].outerHTML = listingCardHtml(item, i);
    else gridEl.insertAdjacentHTML('beforeend', listingCardHtml(item, i));
  });
  nodes.slice(items.length).forEach(node => node.remove());
}

async function loadMore() {
  if (state.view === 'map') return;
  if (state.loading || state.reachedEnd || state.errored) return;
  if (state.page >= state.totalPages && state.page > 0) {
    state.reachedEnd = true;
    showEnd();
    return;
  }

  const requestGeneration = loadGeneration;
  state.loading = true;
  const nextPage = state.page + 1;
  let cached = nextPage === 1 ? readFirstFeed() : null;
  if (cached) {
    try {
      gridEl.innerHTML = cached.items.map(listingCardHtml).join('');
      markFeedPainted();
    } catch { cached = null; showSkeletons(6); }
  } else if (nextPage === 1) {
    showSkeletons(6);
  } else {
    showLoadingMore();
  }

  try {
    const data = isHostelsOnlyFilter()
      ? { listings: await UyDosh.fetchHostels({ districtId: locationQueryParam(), gender: hostelGenderQueryParam() }), totalPages: 1 }
      : await UyDosh.fetchListings({
        page: nextPage,
        limit: PAGE_SIZE,
        listingTypeId: listingTypeQueryParam(),
        listingTypeIds: listingTypeIdsQueryParam(),
        housingStatus: housingStatusQueryParam(),
        gender: genderQueryParam(),
        roomsNumber: roomsQueryParam(),
        minRoomsNumber: minRoomsQueryParam(),
        withPhoto: withPhotoQueryParam(),
        has3dTour: has3dTourQueryParam(),
        subwayLineId: subwayLineQueryParam(),
          subwayStationId: state.filters.subwayStationId,
          minPrice: state.filters.minPrice,
          maxPrice: state.filters.maxPrice,
        locationIds: state.filters.locationIds,
        subwayStationIds: state.filters.subwayStationIds,
          searchArea: state.filters.searchArea,
        locationId: locationQueryParam(),
        createdWithinDays: createdWithinDaysQueryParam(),
        sortBy: sortByQueryParam(),
        sortOrder: sortOrderQueryParam(),
      });
    // A newer filter/reset superseded this request while it was in flight —
    // drop the stale response instead of appending results for a filter
    // that's no longer selected (see `loadGeneration` comment above).
    if (requestGeneration !== loadGeneration) return;
    const rawListings = Array.isArray(data?.listings) ? data.listings : [];
    const listings = rawListings.filter(item => Number(item.id) !== discoverySearch?.exclude);
    updatePagination(data, rawListings, nextPage);
    state.page = nextPage;
    state.items.push(...listings);
    if (cached) reconcileFirstPage(cached.items, listings);
    else {
      if (nextPage === 1) gridEl.innerHTML = '';
      appendFeedItems(listings);
    }
    if (nextPage === 1) markFeedPainted();
    clearStatus();

    if (rawListings.length === 0 || state.page >= state.totalPages) {
      state.reachedEnd = true;
      showEnd();
    }
    if (nextPage === 1 && !discoverySearch && !isHostelsOnlyFilter()) {
      try {
        const snapshot = feedSnapshot();
        if (snapshot) localStorage.setItem(FIRST_FEED_KEY, JSON.stringify(snapshot));
        else localStorage.removeItem(FIRST_FEED_KEY);
      } catch { /* Low storage must not interrupt pagination. */ }
    }
  } catch (err) {
    if (requestGeneration !== loadGeneration) return;
    console.error('Failed to load listings', err);
    state.errored = true;
    if (state.page === 0 && !cached) gridEl.innerHTML = '';
    showError();
  } finally {
    if (requestGeneration === loadGeneration) {
      state.loading = false;
    }
  }
}

// Restore the actual cards and cursor. Older or unavailable snapshots use normal pagination.
async function restoreFeedScrollOrLoad() {
  const saved = takeFeedScrollState();
  if (!saved) {
    loadMore();
    return;
  }
  const targetPage = Math.min(saved.page, FEED_SCROLL_RESTORE_MAX_PAGES);
  const snapshot = saved.snapshot;
  if (snapshot?.filters === feedFiltersSignature() && snapshot.page === targetPage &&
      Array.isArray(snapshot.items) && snapshot.items.length <= PAGE_SIZE * targetPage) {
    state.items = snapshot.items;
    state.page = snapshot.page;
    state.totalPages = snapshot.totalPages;
    state.reachedEnd = snapshot.reachedEnd;
    renderAll();
    clearStatus();
    markFeedPainted();
    performance.mark?.('uydosh-feed-restored');
  }
  const generation = loadGeneration;
  for (let i = state.page; i < targetPage; i += 1) {
    // Sequential and awaited: loadMore() reads/writes shared `state.page`,
    // so pages must resolve and apply in order, one at a time.
    // eslint-disable-next-line no-await-in-loop
    await loadMore();
    if (generation !== loadGeneration) return;
    if (state.reachedEnd || state.errored) break;
  }
  const restoreY = Number(saved.scrollY);
  if (!Number.isFinite(restoreY) || restoreY <= 0) return;
  // Lazy-loaded photos can still shift layout after the first paint, so the
  // jump is reasserted a couple of times rather than trusting a single shot.
  const jump = () => {
    if (generation !== loadGeneration) return;
    window.scrollTo(0, restoreY);
    // Keep the filter-collapse anchor and scroll-top button in sync with the
    // jump instead of the stale scrollY=0 they were set up with at page load.
    resetFiltersScrollAnchor(restoreY);
    updateScrollTopButton();
  };
  requestAnimationFrame(() => {
    jump();
    requestAnimationFrame(jump);
  });
  setTimeout(jump, 350);
}

if ('IntersectionObserver' in window) {
  const scrollObserver = new IntersectionObserver(
    (entries) => {
      if (state.view !== 'list') return;
      if (entries.some((entry) => entry.isIntersecting)) loadMore();
    },
    { root: null, rootMargin: '240px 0px', threshold: 0 },
  );
  scrollObserver.observe(sentinelEl);
}

for (const tab of viewTabs) {
  tab.addEventListener('click', () => {
    switchView(tab.getAttribute('data-view') || 'list');
  });
}

UyDosh.initLangSwitcher();
function refreshFeedPrices() {
  renderFilters();
  updateCardsLanguage();
  if (state.view === 'map') {
    withFeedMap((map) => map.onLangChange());
  } else if (feedMapController && state.selectedMapPins.length > 0) {
    feedMapController.renderMapPinTooltip();
  }
}

document.addEventListener('uydosh:langchange', () => {
  UyDosh.applyI18n();
  renderFilters();
  updateViewTabs();
  updateCardsLanguage();
  if (state.reachedEnd && state.view === 'list') showEnd();
  if (state.view === 'map') {
    withFeedMap((map) => map.onLangChange());
  } else if (feedMapController && state.selectedMapPins.length > 0) {
    feedMapController.renderMapPinTooltip();
  }
  UyDosh.logMiniAppEvent('lang_changed', { language: UyDosh.getLang() });
});
document.addEventListener('uydosh:currencychange', refreshFeedPrices);

gridEl.addEventListener('click', (event) => {
  const card = event.target.closest('a.card');
  if (!card) return;
  // Saved unconditionally (not just in the Mini App) so returning via the
  // browser's own Back button benefits too, in case bfcache doesn't kick in.
  saveFeedScrollState();
  if (!UyDosh.isMiniApp()) return;
  const href = card.getAttribute('href') || '';
  const match = href.match(/[?&]id=(\d+)/);
  if (match) {
    UyDosh.logMiniAppEvent('listing_tap', { listing_id: Number(match[1]) });
  }
});

filtersEl.classList.add('filters--instant');
renderFilters();
updateViewTabs();
resetFiltersScrollAnchor();
requestAnimationFrame(() => {
  requestAnimationFrame(() => filtersEl.classList.remove('filters--instant'));
});
scrollTopBtnEl?.addEventListener('click', () => {
  scrollToFeedTop();
});
window.addEventListener('scroll', handleFeedScrollForFilters, { passive: true });
window.addEventListener('resize', updateScrollTopButton, { passive: true });
window.addEventListener('pageshow', () => {
  resetFiltersScrollAnchor();
  updateScrollTopButton();
});
requestAnimationFrame(() => resetFiltersScrollAnchor());
updateScrollTopButton();
if (state.view === 'map') {
  withFeedMap((map) => map.onEnterMapView());
} else {
  restoreFeedScrollOrLoad();
}
// Best-effort "add your university" nudge — never blocks the feed itself.
afterFeedPaint(() => UyDosh.maybeShowProfileNudge?.());
