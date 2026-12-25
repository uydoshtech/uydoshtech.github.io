// UyDosh Web — feed empty-state markup, listing type / gender / metro line
// enums shared across pages, metro line formatting, the base SVG icon
// set (pin, metro, clock, calendar, lock, camera, article), the shared
// "chrome" icon set (list, mapPin, house, heartOutline, plus, chevrons,
// person — see CHROME_ICONS/hydrateIcons) plus the create-form
// description/title templates.
// Depends on uydosh-i18n.js (t()). Load after it.

/**
 * Static "chrome" icons shared verbatim across mini-app pages — view-tab
 * icons, wizard back/next, the create FAB, scroll-to-top, back links, and
 * the account menu. Each is a self-contained `<svg>` (stroke/fill set on the
 * root so it recolors via CSS `color`/`currentColor` wherever it's placed).
 *
 * HTML pages render these by adding `data-icon="name"` to the element that
 * should hold the icon (see `hydrateIcons`), e.g.:
 *   <span class="view-tab-icon" aria-hidden="true" data-icon="list"></span>
 * JS call sites can instead call `iconChrome('name')` directly.
 */
const CHROME_ICONS = {
  discoBall: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v3"/><circle cx="12" cy="13" r="8"/><ellipse cx="12" cy="13" rx="3.5" ry="8"/><path d="M4 13h16M6 8h12M6 18h12M2 3v4M0 5h4M21 4v4M19 6h4"/></svg>',
  dice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" stroke-width="2.6"/></svg>',
  briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h18v13H3z M8 7V4h8v3 M3 12h18 M10 12v3h4v-3"></path></svg>',
  code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7-5 5 5 5 m8-10 5 5-5 5 M14 4l-4 16"></path></svg>',
  headset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 13v-2a8 8 0 0 1 16 0v7h-4v-7h4 M4 11h4v7H4z M20 18v3h-7"></path></svg>',
  coffee: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h12v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z M16 9h2a3 3 0 0 1 0 6h-2 M7 3v2 M12 3v2"></path></svg>',
  truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5h12v12H2z M14 10h4l4 5v2h-8 M4 17v3h3v-3 M17 17v3h3v-3"></path></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h18v14H3z M8 7l2-4h4l2 4 M16 14a4 4 0 1 1-8 0 4 4 0 0 1 8 0"></path></svg>',
  scissors: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 9l12 12 M9 15 21 3 M9 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0"></path></svg>',
  dumbbell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 12h10 M3 8v8h4V8z M17 8v8h4V8z M1 10v4 M23 10v4"></path></svg>',
  palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c3 0 1-4 4-4h2c5 0 5-14-6-14z M7 8h.01 M12 6h.01 M17 9h.01 M6 13h.01"></path></svg>',
  megaphone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10h5l11-6v16L8 14H3z M7 14l2 7h4l-3-6"></path></svg>',
  calculator: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 2h14v20H5z M8 5h8v4H8z M8 13h1 M15 13h1 M8 17h1 M15 17h1"></path></svg>',

  foldedMap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"></path><path d="M9 3v15M15 6v15"></path></svg>',
  districtBoundary: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 5 8-2 3 5 6 2-3 10-8 1-7-7 1-9Z"></path><path d="m4 5 5 6 6-3M9 11l1 10M9 11l9 9"></path></svg>',

  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13"></path><path d="M3 6h.01M3 12h.01M3 18h.01" stroke-width="3"></path></svg>',
  mapPin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"></path><circle cx="12" cy="9.5" r="2.25"></circle></svg>',
  house: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5"></path><path d="M6 9.5V19a1 1 0 0 0 1 1h3v-5h4v5h3a1 1 0 0 0 1-1V9.5"></path></svg>',
  heartOutline: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7-4.5-9-9A5 5 0 0 1 12 6a5 5 0 0 1 9 5.5c-2 4.5-9 9-9 9Z"></path></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 4v6h-6"></path><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>',
  chevronUp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"></path></svg>',
  chevronDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>',
  chevronLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"></path></svg>',
  chevronRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"></path></svg>',
  // Admin "edit listing" floating action button (see .detail-admin-edit-fab
  // in listing-detail.css / listing-detail.js) — self-contained stroke
  // (unlike iconPencil() below, which relies on a caller-supplied CSS
  // override) since chrome icons are meant to be dropped in via [data-icon].
  pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z"></path></svg>',
  personMinus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="7" r="3.5"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M17 10h6"/></svg>',
  personPlus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="7" r="3.5"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M20 7v6M17 10h6"/></svg>',
  person: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="3.5"></circle><path d="M4.5 20c1.4-3.6 4.4-5.5 7.5-5.5s6.1 1.9 7.5 5.5" stroke-linecap="round"></path></svg>',
  graduationCap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9.5 12 5l10 4.5-10 4.5-10-4.5Z"></path><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5"></path><path d="M20 9.5v5.5"></path></svg>',
  // Header hamburger trigger + its dropdown's app-level nav items (privacy,
  // terms, delete account, contact) — see accountMenuHtml() in uydosh-mini-app.js.
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"></path></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6l7-3Z"></path></svg>',
  fileText: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"></path><path d="M14 3v4h4"></path><path d="M9 12h6M9 16h6"></path></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"></path><path d="M9 7V4h6v3"></path><path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"></path><path d="M10 11v6M14 11v6"></path></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="M4 7l8 6 8-6"></path></svg>',
  // Nav drawer App Store / APK download links — see
  // MINI_APP_APP_STORE_HREF / MINI_APP_ANDROID_APK_HREF in uydosh-mini-app.js.
  // Drawn as open stroke outlines (not filled logos) since the drawer's own
  // CSS forces `fill: none` on every icon inside it (see `.nav-drawer-body
  // svg` in ensureMiniAppSafeAreaStyles) — a filled Apple/Android silhouette
  // would render as invisible/broken there.
  apple: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8c-2.5-2-6-1-6.8 2.5-1 4.5 1.5 10 4.3 10 1 0 1.5-.6 2.5-.6s1.5.6 2.5.6c2.8 0 5.3-5.5 4.3-10C18 7 14.5 6 12 8Z"></path><path d="M12.3 7c.2-1.5 1.3-2.6 2.8-2.8-.1 1.5-1.2 2.7-2.8 2.8Z"></path></svg>',
  android: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5a7 7 0 0 1 14 0V16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-3.5Z"></path><path d="M8 6.5 6.3 4.7M16 6.5l1.7-1.8"></path><path d="M8.5 17v2.2M15.5 17v2.2"></path></svg>',
  // Nav drawer's collapsed "More" disclosure row (privacy/terms/contact/delete
  // account) — see the nav-drawer-more-toggle markup in navDrawerHtml(). Zero
  // -length round-capped strokes (not filled circles) so the generic `.nav-
  // drawer-body svg { fill: none }` rule doesn't blank the dots out.
  moreHorizontal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"></path></svg>',
  sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3c.6 3 2 4.4 5 5-3 .6-4.4 2-5 5-.6-3-2-4.4-5-5 3-.6 4.4-2 5-5Z"></path><path d="M18.5 14.5c.3 1.4.9 2 2.3 2.3-1.4.3-2 .9-2.3 2.3-.3-1.4-.9-2-2.3-2.3 1.4-.3 2-.9 2.3-2.3Z"></path></svg>',
  // Lifestyle chip/field icons (profile.html) — kept small and generic
  // (check/x/dash for yes/no/unspecified) so they read clearly at chip size.
  dash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M8 12h8" stroke-linecap="round"></path></svg>',
  checkCircle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M8 12.5l2.5 2.5L16 9" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
  xCircle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M9.5 9.5l5 5M14.5 9.5l-5 5" stroke-linecap="round"></path></svg>',
  alertCircle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 8v5"></path><path d="M12 16.2h.01" stroke-width="3"></path></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 3v2.5M12 18.5V21M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M3 12h2.5M18.5 12H21M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"></path></svg>',
  sunset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 18h18"></path><circle cx="12" cy="12" r="4"></circle><path d="M12 3.5v2M5.6 8.6l1.4 1.4M18.4 8.6l-1.4 1.4"></path></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.2A8.3 8.3 0 1 1 9.8 4a6.8 6.8 0 0 0 10.2 10.2Z"></path></svg>',
  cigarette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="14" width="13" height="3" rx="1"></rect><path d="M11.5 14v3"></path><path d="M17.5 14.5c1-1 1-2.5 0-3.5M20 13c1.4-1.4 1.4-3.4 0-4.8"></path></svg>',
  smokeFree: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="14" width="11" height="3" rx="1"></rect><path d="M16 14.5c1-1 1-2.5 0-3.5"></path><path d="M4 20L20 4"></path></svg>',
  wineGlass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h8l-1 6.5a3 3 0 0 1-6 0L8 3Z"></path><path d="M12 12.5V19M9 19h6"></path></svg>',
  noDrink: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h8l-1 6.5a3 3 0 0 1-6 0L8 3Z"></path><path d="M12 12.5V19M9 19h6"></path><path d="M4 20L20 4"></path></svg>',
  cookingPot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11h16v2a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6v-2Z"></path><path d="M2 11h20"></path><path d="M8 11V8M12 11V7M16 11V8"></path></svg>',
  takeout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 11a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z"></path><path d="M9 8V6a3 3 0 0 1 6 0v2"></path></svg>',
  cat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4l2 4.5M19 4l-2 4.5"></path><path d="M6.5 8h11a4.5 4.5 0 0 1 4.5 4.5v2A6.5 6.5 0 0 1 15.5 21h-7A6.5 6.5 0 0 1 2 14.5v-2A4.5 4.5 0 0 1 6.5 8Z"></path><path d="M9 14v.5M15 14v.5"></path><path d="M10.3 16.8c1 .7 2.4.7 3.4 0"></path></svg>',
  dog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8c-1.2-1.5-1.2-3.5 0-5 1.4.5 2.6 1.6 3 3"></path><path d="M19 8c1.2-1.5 1.2-3.5 0-5-1.4.5-2.6 1.6-3 3"></path><path d="M6 9h12a3 3 0 0 1 3 3v1.5A6.5 6.5 0 0 1 14.5 20h-5A6.5 6.5 0 0 1 3 13.5V12a3 3 0 0 1 3-3Z"></path><path d="M9.5 13.8v.4M14.5 13.8v.4"></path><path d="M11 16.3h2"></path></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8.5" cy="8" r="3"></circle><path d="M2.5 19c.8-3 3-4.8 6-4.8s5.2 1.8 6 4.8"></path><path d="M15 8.2a3 3 0 1 1 3.6 2.9"></path><path d="M15.5 14.5c2.3.4 3.9 1.9 4.5 4.4"></path></svg>',
  company: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7.2" cy="7.6" r="2.2"></circle><path d="M3.5 16.8c.7-2.4 2.1-3.6 3.7-3.6s3 1.2 3.7 3.6"></path><circle cx="16.2" cy="9.2" r="2.2"></circle><path d="M12.5 18.6c.7-2.4 2.1-3.6 3.7-3.6s3 1.2 3.7 3.6"></path></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="M16 16.5 20.5 21"></path></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5"></path><path d="M4 19h16"></path><path d="M8 16v-5"></path><path d="M12 16V8"></path><path d="M16 16v-8"></path></svg>',
  friends: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="2.6"></circle><circle cx="16" cy="9" r="2.2"></circle><path d="M2.8 19c.6-2.6 2.6-4.2 5.2-4.2s4.6 1.6 5.2 4.2"></path><path d="M13.5 14.6c1.5.4 2.7 1.5 3.2 3.4"></path></svg>',
  volume: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h3.5L12 17.5v-11L7.5 10H4Z"></path><path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"></path></svg>',
  chatBubble: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-4 3.5V16H4V5Z"></path></svg>',
  chatBubbles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h10v7H9l-3.5 2.5V14H5V7Z"></path><path d="M9 7V5h10v7h-2"></path></svg>',
  paperPlane: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.2 11.05 20.4 3.7a1 1 0 0 1 1.35 1.2L14.9 21.4a1.1 1.1 0 0 1-2.08.08l-2.7-6.55-6.55-2.7a1.1 1.1 0 0 1 .08-2.08l-.45-.1Zm5.7 3.15 1.85 4.5 4.95-12.05-6.8 7.55Z"></path></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><path d="M16 6l-4-4-4 4"></path><path d="M12 2v13"></path></svg>',
  // Compatibility breakdown row icons (listing.html + uydosh-profile-match.js)
  // for the "language" / "age" / "budget" matching dimensions — no existing
  // chrome icon fit these, so kept minimal and consistent with the set above.
  globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3c2.5 2.5 4 5.8 4 9s-1.5 6.5-4 9c-2.5-2.5-4-5.8-4-9s1.5-6.5 4-9Z"></path></svg>',
  cake: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6"></path><path d="M4 20h16"></path><path d="M8 12V9M12 12V9M16 12V9"></path><path d="M8 9c0-1 .7-1.5.7-2.5S8 4.5 8 4M12 9c0-1 .7-1.5.7-2.5S12 4.5 12 4M16 9c0-1 .7-1.5.7-2.5S16 4.5 16 4"></path><path d="M4 16.5c1 .7 2 .7 3 0s2-.7 3 0 2 .7 3 0 2-.7 3 0 2 .7 3 0"></path></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h13A1.5 1.5 0 0 1 19 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 16.5v-9Z"></path><path d="M3 10h16.5a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5H17"></path><circle cx="16.25" cy="13" r="1"></circle></svg>',
  banknote: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"></rect><circle cx="12" cy="12" r="2.25"></circle><path d="M6 12h.01M18 12h.01"></path></svg>',
};

function iconChrome(name) {
  return CHROME_ICONS[name] || '';
}

/** Fills every `[data-icon]` element under `root` with its named chrome icon markup. */
function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    el.innerHTML = iconChrome(el.getAttribute('data-icon'));
  });
}

let feedEmptyStateStylesInjected = false;

function ensureFeedEmptyStateStyles() {
  if (feedEmptyStateStylesInjected) return;
  feedEmptyStateStylesInjected = true;
  const style = document.createElement('style');
  style.id = 'uydosh-feed-empty-state';
  style.textContent = `
    .status.is-empty-state {
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0;
      min-height: min(52vh, 420px);
      padding: 24px 16px 40px;
      text-align: center;
    }
    .feed-empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      max-width: 280px;
    }
    .feed-empty-state-icon {
      width: 72px;
      height: 72px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 999px;
      background: color-mix(in srgb, var(--accent, #60a5fa) 14%, transparent);
      color: color-mix(in srgb, var(--muted, #94a3b8) 88%, var(--fg, #fff));
    }
    .feed-empty-state-icon svg {
      width: 36px;
      height: 36px;
      display: block;
    }
    .feed-empty-state-icon svg * {
      stroke: currentColor;
      fill: none;
    }
    .feed-empty-state-title {
      margin: 0;
      font-size: 18px;
      font-weight: 700;
      line-height: 1.35;
      color: var(--fg);
    }
  `;
  document.head.appendChild(style);
}

/** Centered empty feed markup with a housing icon above the title. */
function feedEmptyStateHtml(lang = getLang()) {
  ensureFeedEmptyStateStyles();
  const title = escapeHtml(t('feed.empty', lang));
  return `
    <div class="feed-empty-state" role="status">
      <div class="feed-empty-state-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M3 10.5 12 3l9 7.5" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></path>
          <path d="M5 9.5V20h14V9.5" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></path>
          <path d="M9 20v-6h6v6" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></path>
        </svg>
      </div>
      <p class="feed-empty-state-title">${title}</p>
    </div>
  `;
}

/** Centered empty-map markup (crossed-out pin above the title), styled to
 * match `feedEmptyStateHtml()` so the map view's "no results" state doesn't
 * look like a bare fallback compared to the list view's. */
function mapEmptyStateHtml(lang = getLang()) {
  ensureFeedEmptyStateStyles();
  const title = escapeHtml(t('map.empty', lang));
  return `
    <div class="feed-empty-state" role="status">
      <div class="feed-empty-state-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" stroke-width="1.75" stroke-linejoin="round"></path>
          <circle cx="12" cy="9.5" r="2.25" stroke-width="1.75"></circle>
          <path d="M4 20 20 4" stroke-width="1.75" stroke-linecap="round"></path>
        </svg>
      </div>
      <p class="feed-empty-state-title">${title}</p>
    </div>
  `;
}

/** Tashkent metro line colors (match mobile app). */
const METRO_LINE_COLORS = {
  1: '#E53E3E',
  2: '#3182CE',
  3: '#38A169',
  4: '#FF9800',
};

/** Tashkent metro line names (match mobile MetroCache). */
const METRO_LINE_NAMES = {
  1: { uz: 'Çilanzar', ru: 'Чиланзар', en: 'Chilanzar' },
  2: { uz: 'Özbekiston', ru: 'Узбекистан', en: 'Uzbekistan' },
  3: { uz: 'Yunusobod', ru: 'Юнусабад', en: 'Yunusobod' },
  4: { uz: 'Circle', ru: 'Кольцевая', en: 'Circle' },
};

const METRO_LINE_IDS = [1, 2, 3, 4];

/**
 * Transfer (interchange) station pairs, matching mobile MetroCache.
 * Maps a station id to its transfer partner's id + line + name (per
 * language, matching mobile metro_cache.dart), so a transfer station can
 * render the connecting station's icon + name alongside its own.
 */
const METRO_TRANSFER_PAIRS = {
  // Paxtakor <-> Alisher Navoiy
  12: { partnerId: 22, partnerLine: 2, partnerName: { uz: 'Alişer Navoiy', ru: 'Алишер Навои', en: 'Alisher Navoi' } },
  22: { partnerId: 12, partnerLine: 1, partnerName: { uz: 'Paxtakor', ru: 'Пахтакор', en: 'Pakhtakor' } },
  // A. Temur Xiyoboni <-> Yunus Rajabiy
  14: { partnerId: 30, partnerLine: 3, partnerName: { uz: 'Yunus Rajabiy', ru: 'Юнус Раджаби', en: 'Yunus Rajabiy' } },
  30: { partnerId: 14, partnerLine: 1, partnerName: { uz: 'A. Temur Xiyoboni', ru: 'Сквер Амира Темура', en: 'A. Temur Square' } },
  // Oybek <-> Mingurik
  25: { partnerId: 29, partnerLine: 3, partnerName: { uz: 'Mingurik', ru: 'Мингурик', en: 'Mingurik' } },
  29: { partnerId: 25, partnerLine: 2, partnerName: { uz: 'Oybek', ru: 'Ойбек', en: 'Oybek' } },
  // Chinor <-> Qipchoq
  1: { partnerId: 50, partnerLine: 4, partnerName: { uz: 'Qipçoq', ru: 'Кипчок', en: 'Qipchoq' } },
  50: { partnerId: 1, partnerLine: 1, partnerName: { uz: 'Çinor', ru: 'Чинор', en: 'Chinor' } },
  // Do'stlik <-> Texnopark
  28: { partnerId: 37, partnerLine: 4, partnerName: { uz: 'Texnopark', ru: 'Технопарк', en: 'Technopark' } },
  37: { partnerId: 28, partnerLine: 2, partnerName: { uz: 'Döstlik', ru: 'Дустлик', en: 'Dustlik' } },
};

function metroTransferPartner(stationId) {
  return METRO_TRANSFER_PAIRS[Number(stationId)] || null;
}

/**
 * Tashkent district (rayon) short names for the feed's district filter button —
 * must stay in sync with `STATIC_LOCATIONS` in telegram-create.js and mobile's
 * LocationCache (same ids/short names, just trimmed to what the filter needs).
 */
const DISTRICT_ANY = 0;
const DISTRICT_NAMES = {
  1: { uz: 'Uçtepa', ru: 'Учтепа', en: 'Uchtepa' },
  2: { uz: 'Bektemir', ru: 'Бектемир', en: 'Bektemir' },
  3: { uz: 'Mirzo Ulugbek', ru: 'Мирзо-Улугбек', en: 'Mirzo Ulugbek' },
  4: { uz: 'Mirobod', ru: 'Мирабад', en: 'Mirabad' },
  5: { uz: 'Sergeli', ru: 'Сергели', en: 'Sergeli' },
  6: { uz: 'Olmazor', ru: 'Алмазар', en: 'Almazar' },
  7: { uz: 'Çilanzar', ru: 'Чиланзар', en: 'Chilanzar' },
  8: { uz: 'Şayxontohur', ru: 'Шайхантаур', en: 'Shaykhantahur' },
  9: { uz: 'Yunusobod', ru: 'Юнусабад', en: 'Yunusabad' },
  10: { uz: 'Yakkasaroy', ru: 'Яккасарай', en: 'Yakkasaray' },
  11: { uz: 'Yaşnobod', ru: 'Яшнабад', en: 'Yashnabad' },
  12: { uz: 'Yangi Hayot', ru: 'Янгихаёт', en: 'Yangihayot' },
};
const DISTRICT_IDS = Object.keys(DISTRICT_NAMES).map(Number);

function districtLabel(id, lang = getLang()) {
  const names = DISTRICT_NAMES[Number(id)];
  return names?.[lang] || names?.en || '';
}

/**
 * Per-district colors — mirrors the mobile app's `_districtLayerColor` (map
 * district-boundary layer, `yandex_map_widget_map_objects.dart`) so a given
 * district reads with the same color everywhere: the same cycling 12-color
 * palette, indexed the same way, keyed by the same location id.
 */
const DISTRICT_COLORS = [
  '#E53935', '#8E24AA', '#3949AB', '#1E88E5', '#00ACC1', '#43A047',
  '#7CB342', '#FDD835', '#FFB300', '#FB8C00', '#6D4C41', '#546E7A',
];

function districtColor(id) {
  const n = Number(id) || 0;
  return DISTRICT_COLORS[Math.abs(n - 1) % DISTRICT_COLORS.length];
}

/** District ids ordered alphabetically by their current-language name — this is
 * the tap order for the feed's single-button district cycle below. */
function districtIdsAlphabetical(lang = getLang()) {
  return [...DISTRICT_IDS].sort((a, b) => districtLabel(a, lang).localeCompare(districtLabel(b, lang), lang));
}

/** Next id in the tap cycle: off -> first district (A-Z) -> ... -> last -> off. */
function nextDistrictId(currentId, lang = getLang()) {
  const order = districtIdsAlphabetical(lang);
  const current = Number(currentId) || 0;
  if (!current) return order[0] ?? DISTRICT_ANY;
  const index = order.indexOf(current);
  if (index === -1 || index === order.length - 1) return DISTRICT_ANY;
  return order[index + 1];
}

/** Location-pin badge sized/styled like `metroLineBadgeHtml`'s "M" circle, so
 * the district chip below reads as part of the same family of controls. */
function districtPinBadgeHtml() {
  return `<span class="metro-m-badge district-pin-badge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-4.8 7-11a7 7 0 1 0-14 0c0 6.2 7 11 7 11Z"></path><circle cx="12" cy="10" r="2.25"></circle></svg></span>`;
}

/**
 * Single cycling district-filter button — "just like" `metroLineChipsHtml`'s M
 * ribbon, but one button instead of four: starts as a bare pin badge and each
 * tap steps to the next district alphabetically, revealing its name with the
 * same slide + fade animation (`.chip-line` / `.chip-label-collapse` in
 * telegram-shared.css) until the cycle wraps back to the off state. Shared by
 * the feed's expanded + compact filter rows (`compact: true`).
 *
 * Callers wire up the `[data-district-cycle]` click handler themselves and use
 * `nextDistrictId` above to compute the next value — see
 * `syncDistrictChipState` in telegram-feed.js for the in-place DOM update used
 * to let the reveal animation play on every tap, not just the first.
 */
function districtChipHtml(selectedId, lang = getLang(), { compact = false } = {}) {
  const selected = Number(selectedId) || 0;
  // The compact ribbon stays icon-only until picked (no room to spare); the full
  // filter row shows a "Район"-style placeholder up front instead of a bare pin,
  // so it reads as a filter control rather than a mystery icon — see the
  // `.chip-district:not(.chip-line-compact)` override in telegram-shared.css that
  // keeps this label always expanded (skipping the tap-to-reveal collapse) there.
  const label = selected > 0 ? districtLabel(selected, lang) : (compact ? '' : t('filter.district.placeholder', lang));
  const ariaLabel = selected > 0 ? label : t('filter.district.aria', lang);
  // Only set --line-color once a specific district is selected — this one
  // button cycles through every district, so before a tap we don't yet know
  // which color to show (stays neutral grey via the shared `.chip-line`
  // default; see `syncDistrictChipState` for the in-place update on cycle).
  const colorStyle = selected > 0 ? ` style="--line-color:${districtColor(selected)}"` : '';
  return `
    <button
      type="button"
      class="chip chip-line chip-district${compact ? ' chip-line-compact' : ''}"
      data-district-cycle
      data-haptic="selection"
      aria-pressed="${selected > 0 ? 'true' : 'false'}"
      aria-label="${escapeHtml(ariaLabel)}"${colorStyle}
    >${districtPinBadgeHtml()}<span class="chip-label-collapse"><span class="chip-label">${escapeHtml(label)}</span></span></button>
  `;
}

/** Listing type ids shared by the Telegram feed and create-listing wizard. */
const LISTING_TYPE_ALL = 0;
const LISTING_TYPE_ROOM_NEEDED = 1;
const LISTING_TYPE_ROOMMATE_NEEDED = 2;
const LISTING_TYPE_GROUP_FORMING = 3;
// A hostel is catalogued separately from user listings, but participates as
// an explicitly selected fourth type in the shared feed/map filter.
const LISTING_TYPE_HOSTEL = 4;
// Whole-apartment rent (`listing_types.code = apartment_rent`). Id 5 matches
// the migration so it does not collide with the hostel filter id.
const LISTING_TYPE_APARTMENT_RENT = 5;
/** Client-only feed chip. Queries listing types 2 and 3 together. Never sent as listingTypeId. */
const LISTING_TYPE_HOUSING_GROUPS = 6;

const GENDER_ANY = 0;
const GENDER_MALE = 1;
const GENDER_FEMALE = 2;

const METRO_LINE_ANY = 0;

function metroLineColor(line) {
  const n = Number(line);
  return METRO_LINE_COLORS[n] || null;
}

function metroLineLabel(line, lang = getLang()) {
  const names = METRO_LINE_NAMES[Number(line)];
  return names?.[lang] || names?.en || '';
}

/** Circular “M” badge matching mobile MLetterIcon. */
function metroLineBadgeHtml(line) {
  const color = metroLineColor(line) || 'currentColor';
  return `<span class="metro-m-badge" style="--line-color:${color}" aria-hidden="true">M</span>`;
}

/**
 * Metro-line selector ribbon: one `.chip-line` button per line, each an
 * icon-only "M" badge that reveals its line name (slide + fade, via the
 * shared `.chip-line` / `.chip-label-collapse` CSS in telegram-shared.css)
 * once selected. Used by the create-listing wizard's metro-line picker,
 * where the line is a required field the user must pick explicitly (seeing
 * all four at once). The feed filter bar uses the single cycling
 * `metroLineChipHtml` below instead, since there a line is just one of many
 * optional filters and a four-button row would cost more ribbon space than
 * it's worth.
 *
 * Callers are expected to wire up `[data-subway-line]` click handlers
 * themselves (see `syncSubwayLineChipPressedState` in telegram-create.js for
 * the aria-pressed-only update used to let the reveal animation play).
 */
function metroLineChipsHtml(selectedId, lang = getLang(), { compact = false } = {}) {
  const selected = Number(selectedId);
  return METRO_LINE_IDS.map((lineId) => {
    const pressed = selected === lineId;
    const color = metroLineColor(lineId) || 'currentColor';
    const label = metroLineLabel(lineId, lang);
    return `
    <button
      type="button"
      class="chip chip-line${compact ? ' chip-line-compact' : ''}"
      data-subway-line="${lineId}"
      data-haptic="selection"
      style="--line-color:${color}"
      aria-pressed="${pressed ? 'true' : 'false'}"
      aria-label="${escapeHtml(label)}"
    >${metroLineBadgeHtml(lineId)}<span class="chip-label-collapse"><span class="chip-label">${escapeHtml(label)}</span></span></button>
  `;
  }).join('');
}

/** Next id in the tap cycle: off -> line 1 -> line 2 -> ... -> last line -> off. */
function nextMetroLineId(currentId) {
  const current = Number(currentId) || 0;
  if (!current) return METRO_LINE_IDS[0] ?? METRO_LINE_ANY;
  const index = METRO_LINE_IDS.indexOf(current);
  if (index === -1 || index === METRO_LINE_IDS.length - 1) return METRO_LINE_ANY;
  return METRO_LINE_IDS[index + 1];
}

/**
 * Single cycling metro-line-filter button — merges `metroLineChipsHtml`'s four
 * separate "M" buttons into one, "just like" `districtChipHtml`'s pin button
 * merges the district list into one: starts as a bare grey "M" badge and each
 * tap steps to the next line in id order (Chilanzar -> Uzbekistan -> ... ->
 * off), revealing the line's name with the same slide + fade animation
 * (`.chip-line` / `.chip-label-collapse` in telegram-shared.css) until the
 * cycle wraps back to the off state. Shared by the feed's expanded + compact
 * filter rows (`compact: true`).
 *
 * Callers wire up the `[data-subway-line-cycle]` click handler themselves and
 * use `nextMetroLineId` above to compute the next value — see
 * `syncMetroLineCycleChipState` in telegram-feed.js for the in-place DOM
 * update used to let the reveal animation play on every tap, not just the
 * first.
 */
function metroLineChipHtml(selectedId, lang = getLang(), { compact = false } = {}) {
  const selected = Number(selectedId) || 0;
  // See the matching comment in `districtChipHtml` above — same full-vs-compact
  // placeholder treatment, just for the "Метро" cycling button.
  const label = selected > 0 ? metroLineLabel(selected, lang) : (compact ? '' : t('filter.line.placeholder', lang));
  const ariaLabel = selected > 0 ? label : t('filter.line.aria', lang);
  // Only set --line-color once a specific line is picked — this one button
  // cycles through every line, so before a tap we don't yet know which color
  // to show (stays neutral grey via the `.chip-metro-cycle` override in
  // telegram-shared.css; see `syncMetroLineCycleChipState` for the in-place
  // update on cycle).
  const colorStyle = selected > 0 ? ` style="--line-color:${metroLineColor(selected)}"` : '';
  // The badge itself deliberately never sets its own `--line-color` (unlike
  // `metroLineBadgeHtml`'s standalone use above) — it inherits from the
  // button so that `syncMetroLineCycleChipState`'s in-place update (which
  // only touches the button's inline style, not this span's) keeps recoloring
  // it correctly across repeated cycles instead of freezing on the color the
  // chip happened to have at render time.
  return `
    <button
      type="button"
      class="chip chip-line chip-metro-cycle${compact ? ' chip-line-compact' : ''}"
      data-subway-line-cycle
      data-haptic="selection"
      aria-pressed="${selected > 0 ? 'true' : 'false'}"
      aria-label="${escapeHtml(ariaLabel)}"${colorStyle}
    ><span class="metro-m-badge" aria-hidden="true">M</span><span class="chip-label-collapse"><span class="chip-label">${escapeHtml(label)}</span></span></button>
  `;
}

/**
 * Generic `.chip`-style toggle button — shared by the feed filter ribbon
 * (telegram-feed.js: listing type, gender, photo, period chips), the
 * create-listing wizard (telegram-create.js: listing type, location mode,
 * gender, amenity chips), and the profile page's lifestyle chips
 * (telegram-profile.js), all of which rendered near-identical
 * `<button class="chip" data-*="..." data-haptic="selection"
 * aria-pressed="...">icon+label</button>` markup by hand before this existed.
 * Bespoke shapes (the metro-line reveal ribbon, icon-only chips with just an
 * `aria-label`) still just pass a different `className`/`labelWrap` — this
 * only centralizes the common attribute/escaping plumbing, not every
 * possible chip variant.
 */
function chipButtonHtml({
  className = 'chip',
  attrs = {},
  pressed,
  icon = '',
  label = '',
  labelWrap = true,
  labelClassName = 'chip-label',
  ariaLabel = '',
  haptic = 'selection',
  iconAfterLabel = false,
} = {}) {
  const attrHtml = Object.entries(attrs).map(([name, value]) => {
    if (value === true) return ` ${name}`;
    if (value == null || value === false) return '';
    return ` ${name}="${escapeHtml(String(value))}"`;
  }).join('');
  const pressedHtml = pressed == null ? '' : ` aria-pressed="${pressed ? 'true' : 'false'}"`;
  const ariaLabelHtml = ariaLabel ? ` aria-label="${escapeHtml(ariaLabel)}"` : '';
  const labelText = label ? escapeHtml(label) : '';
  const labelHtml = labelText ? (labelWrap ? `<span class="${labelClassName}">${labelText}</span>` : labelText) : '';
  const contentHtml = iconAfterLabel ? `${labelHtml}${icon}` : `${icon}${labelHtml}`;
  return `<button type="button" class="${className}"${attrHtml} data-haptic="${haptic}"${pressedHtml}${ariaLabelHtml}>${contentHtml}</button>`;
}

function resolveMetroLine(listing) {
  const st = listing?.subway_station;
  if (st?.line != null) return Number(st.line);
  if (listing?.subway_line_id != null) return Number(listing.subway_line_id);
  return null;
}

function iconSvg(color, paths) {
  const colorStyle = color ? ` style="color:${color}"` : '';
  return `<span class="icon" aria-hidden="true"${colorStyle}><svg viewBox="0 0 24 24" fill="none">${paths}</svg></span>`;
}

/** Match mobile app listing tile location pin (AppColors.error). */
const LOCATION_PIN_COLOR = '#F44336';

function iconPin() {
  return iconSvg(LOCATION_PIN_COLOR, `
    <path d="M12 21s7-4.8 7-11a7 7 0 1 0-14 0c0 6.2 7 11 7 11Z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    <path d="M12 10.5a2.5 2.5 0 1 0 0.001-5.001A2.5 2.5 0 0 0 12 10.5Z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
  `);
}

/** Street address marker — used on the listing detail page when the host entered an exact address. */
function iconHome() {
  return iconSvg(LOCATION_PIN_COLOR, `
    <path d="M4 10.5 12 4l8 6.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    <path d="M6 9.5V19a1 1 0 0 0 1 1h3v-5h4v5h3a1 1 0 0 0 1-1V9.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
  `);
}

/** Isometric cube — 3D room scan tile (listing detail). */
function iconCube() {
  return iconSvg(null, `
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3Z" stroke-width="2" stroke-linejoin="round"></path>
    <path d="M12 12v9M12 12l8-4.5M12 12 4 7.5" stroke-width="2" stroke-linejoin="round"></path>
  `);
}

/** Floor outline — room scan "dimensions" row. Mirrors mobile app's Icons.rectangle_outlined. */
function iconRectangleOutline() {
  return iconSvg(null, `
    <rect x="3" y="6" width="18" height="12" rx="2" stroke-width="2"></rect>
  `);
}

/** Double-headed vertical arrow — room scan "height" row. Mirrors mobile app's Icons.height. */
function iconHeightArrows() {
  return iconSvg(null, `
    <path d="M12 3v18M12 3l-3.5 3.5M12 3l3.5 3.5M12 21l-3.5-3.5M12 21l3.5-3.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
  `);
}

/** Overlapping rectangles — room scan "area" row. Mirrors mobile app's Icons.flip_to_front_outlined. */
function iconOverlapRects() {
  return iconSvg(null, `
    <rect x="3" y="3" width="13" height="13" rx="2" stroke-width="2"></rect>
    <path d="M9 21h10a2 2 0 0 0 2-2V9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
  `);
}

/** "My location" crosshair — used by the create-listing address field's "Use current location" button. */
function iconLocateMe(color = null) {
  return iconSvg(color, `
    <circle cx="12" cy="12" r="6.5" stroke-width="2"></circle>
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"></circle>
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke-width="2" stroke-linecap="round"></path>
  `);
}

/** Two waypoints joined by a dashed path — "draw a route to this station" button (listing detail's metro rows). */
function iconRoute() {
  return iconSvg(null, `
    <circle cx="5" cy="18" r="2.2" stroke-width="2"></circle>
    <circle cx="19" cy="6" r="2.2" stroke-width="2"></circle>
    <path d="M7 16.5C10 13 8.5 9.5 11.5 7.5S15 4 17 3" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 3.4"></path>
  `);
}

function iconMetro(line) {
  const color = metroLineColor(line) || 'currentColor';
  return iconSvg(color, `
    <path d="M7 3h10a3 3 0 0 1 3 3v10a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V6a3 3 0 0 1 3-3Z" stroke-width="2" stroke-linejoin="round"></path>
    <path d="M8 17h0.01M16 17h0.01" stroke-width="3" stroke-linecap="round"></path>
    <path d="M7 21l-2 2M17 21l2 2" stroke-width="2" stroke-linecap="round"></path>
    <path d="M7 8h10" stroke-width="2" stroke-linecap="round"></path>
  `);
}

/**
 * Trailing "<-> icon Name" suffix for a station's transfer partner, shown
 * after the station name for interchange stations, e.g.
 * "icon Do'stlik <-> icon Texnopark". Empty string when the station isn't a
 * transfer station.
 */
function metroTransferSuffixHtml(stationId, lang = getLang()) {
  const partner = metroTransferPartner(stationId);
  if (!partner) return '';
  const name = partner.partnerName?.[lang] || partner.partnerName?.en || '';
  return `<span class="station-item-transfer">↔ ${iconMetro(partner.partnerLine)}<span class="station-item-transfer-name">${escapeHtml(name)}</span></span>`;
}

function iconClock() {
  return iconSvg(null, `
    <circle cx="12" cy="12" r="9" stroke-width="2"></circle>
    <path d="M12 7v5l3 2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
  `);
}

/** Plain "+" — the "Add" link button next to a suggested nearby station. */
function iconPlus() {
  return iconSvg(null, `
    <path d="M12 5v14M5 12h14" stroke-width="2" stroke-linecap="round"></path>
  `);
}

/** Plain checkmark, unused by the nearby-station add toggle itself (see
 * iconMinus) but kept for other selected/done states. */
function iconCheck() {
  return iconSvg(null, `
    <path d="M5 13l4 4L19 7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
  `);
}

/** Plain "−" — the "Remove" state of a selected nearby station's add
 * toggle (see nearbyStationsHtml in telegram-create.js), mirroring
 * iconPlus's "+" for the unselected state. */
function iconMinus() {
  return iconSvg(null, `
    <path d="M5 12h14" stroke-width="2" stroke-linecap="round"></path>
  `);
}

function iconPhone() {
  return iconSvg(null, `
    <path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.9 21 3 13.1 3 3.6c0-.6.4-1 1-1h3.4c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.4 0 .8-.2 1L6.6 10.8Z" stroke-width="2" stroke-linejoin="round"></path>
  `);
}

/** Match mobile app owner-toolbar view count icon (CupertinoIcons.eye). */
function iconEye() {
  return iconSvg(null, `
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    <circle cx="12" cy="12" r="3" stroke-width="2"></circle>
  `);
}

function iconCalendar() {
  return iconSvg(null, `
    <rect x="4" y="5" width="16" height="16" rx="2" stroke-width="2" stroke-linejoin="round"></rect>
    <path d="M8 3v4M16 3v4M4 10h16" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
  `);
}

function iconLock() {
  return iconSvg(null, `
    <path d="M7 11V8a5 5 0 0 1 10 0v3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    <rect x="5" y="11" width="14" height="10" rx="2" stroke-width="2" stroke-linejoin="round"></rect>
  `);
}

/** "My Listings" row action icons (edit / show / hide / boost-renew / delete). */
function iconPencil() {
  return iconSvg(null, `
    <path d="M12 20h9" stroke-width="2" stroke-linecap="round"></path>
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
  `);
}

function iconEyeOff() {
  return iconSvg(null, `
    <path d="M10.6 5.1A11 11 0 0 1 12 5c7 0 11 7 11 7a13.4 13.4 0 0 1-3.1 3.9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    <path d="M6.5 6.6C3.7 8.3 1 12 1 12s4 7 11 7a10.6 10.6 0 0 0 4.2-.9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    <path d="M3 3l18 18" stroke-width="2" stroke-linecap="round"></path>
  `);
}

function iconArrowUp() {
  return iconSvg(null, `
    <path d="M12 19V5" stroke-width="2" stroke-linecap="round"></path>
    <path d="M5 12l7-7 7 7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
  `);
}

function iconTrash() {
  return iconSvg(null, `
    <path d="M3 6h18" stroke-width="2" stroke-linecap="round"></path>
    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    <path d="M10 11v6M14 11v6" stroke-width="2" stroke-linecap="round"></path>
  `);
}

/** Vertical three-dot "more actions" trigger — owner edit/delete menu on the listing detail page. */
function iconKebab() {
  return iconSvg(null, `
    <path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path>
  `);
}

function iconCamera(color) {
  return chipIconFilled(
    color,
    'M9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.65 0-3 1.35-3 3s1.35 3 3 3 3-1.35 3-3-1.35-3-3-3z',
  );
}

/** Match mobile [Icons.article_outlined] for description templates. */
function iconArticle(color) {
  return iconSvg(color, `
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" stroke-width="2" stroke-linejoin="round"></path>
    <path d="M14 2v6h6" stroke-width="2" stroke-linejoin="round"></path>
    <path d="M16 13H8" stroke-width="2" stroke-linecap="round"></path>
    <path d="M16 17H8" stroke-width="2" stroke-linecap="round"></path>
    <path d="M10 9H8" stroke-width="2" stroke-linecap="round"></path>
  `);
}

/** Match mobile `Icons.auto_awesome` for the "Improve with AI" description action. */
function iconSparkles(color) {
  return iconSvg(color, `
    <path d="M11 3c.6 3 2 4.4 5 5-3 .6-4.4 2-5 5-.6-3-2-4.4-5-5 3-.6 4.4-2 5-5Z" stroke-width="2" stroke-linejoin="round"></path>
    <path d="M18.5 14.5c.3 1.4.9 2 2.3 2.3-1.4.3-2 .9-2.3 2.3-.3-1.4-.9-2-2.3-2.3 1.4-.3 2-.9 2.3-2.3Z" stroke-width="2" stroke-linejoin="round"></path>
  `);
}

/** Match mobile `Icons.mic_none_outlined` — idle state for the description "Dictate" button. */
function iconMic(color) {
  return iconSvg(color, `
    <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Z" stroke-width="2" stroke-linejoin="round"></path>
    <path d="M19 11a7 7 0 0 1-14 0" stroke-width="2" stroke-linecap="round"></path>
    <path d="M12 18v3" stroke-width="2" stroke-linecap="round"></path>
    <path d="M9 21h6" stroke-width="2" stroke-linecap="round"></path>
  `);
}

/** Match mobile `Icons.stop_circle` — active-recording state for the "Dictate" button. */
function iconStopCircle(color) {
  return iconSvg(color, `
    <circle cx="12" cy="12" r="9" stroke-width="2"></circle>
    <rect x="9" y="9" width="6" height="6" rx="1" stroke-width="2"></rect>
  `);
}

/** Listing description starter text; mirrors mobile [ListingDescriptionTemplateButton]. */
function descriptionTemplateText(listingTypeId, gender, lang = getLang()) {
  const typeId = Number(listingTypeId);
  if (typeId === 1) return t('create.descriptionTemplate.roomNeeded', lang);
  if (typeId === 3) return t('create.descriptionTemplate.groupForming', lang);
  if (Number(gender) === 2) return t('create.descriptionTemplate.roommateNeededFemale', lang);
  return t('create.descriptionTemplate.roommateNeededMale', lang);
}

/** Default listing title hashtag; mirrors mobile [ListingUtils.presetListingTitleL10nKey]. */
function presetListingTitleText(listingTypeId, gender, lang = getLang()) {
  const typeId = Number(listingTypeId);
  const g = Number(gender);
  if (typeId === 3) return t('create.presetTitle.groupForming', lang);
  if (typeId === 2) {
    if (g === 2) return t('create.presetTitle.femaleRoommate', lang);
    if (g === 0) return t('create.presetTitle.anyRoommate', lang);
    return t('create.presetTitle.maleRoommate', lang);
  }
  return g === 2
    ? t('create.presetTitle.femaleRoom', lang)
    : t('create.presetTitle.maleRoom', lang);
}

function filterPhotoIcon({ pressed = false } = {}) {
  const color = pressed ? '#fff' : null;
  return iconCamera(color);
}

/** "3D View" filter chip icon — same isometric cube glyph used for the room
 * scan toggle on the listing detail page, matching the mobile app's
 * Icons.view_in_ar 3D badge (see Room3dIconBadge). */
function filterThreeDIcon() {
  return iconCube();
}

/**
 * "Sort by price" chip icon: a single up or down arrow once engaged, or a
 * neutral up+down chevron pair before the feed has been explicitly sorted —
 * see the price-sort cycling chip in telegram-feed.js's `renderFilters`
 * (mirrors the district/metro-line cycling chips' single-button pattern).
 * `order` is `'asc'`, `'desc'`, or omitted for the neutral/off state.
 */
function filterPriceSortIcon(order) {
  if (order === 'asc') {
    return iconSvg(null, `
      <path d="M12 19V5M6 11l6-6 6 6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    `);
  }
  if (order === 'desc') {
    return iconSvg(null, `
      <path d="M12 5v14M6 13l6 6 6-6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    `);
  }
  return iconSvg(null, `
    <path d="M8 16l4 4 4-4M8 8l4-4 4 4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
  `);
}

/** Checked/unchecked checkbox glyphs, matching mobile's
 * Icons.check_box / Icons.check_box_outline_blank used by
 * MultiStationPicker / MultiLocationPicker. */
function iconCheckboxChecked(color) {
  return chipIconFilled(
    color,
    'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
  );
}

function iconCheckboxUnchecked(color) {
  return chipIconFilled(
    color,
    'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14z',
  );
}

/**
 * Checked + unchecked checkbox markup for a multi-select list row. Both
 * states are rendered and toggled purely via CSS keyed off the row's
 * `aria-pressed` attribute (see `.checkbox-icon-checked` /
 * `.checkbox-icon-unchecked` rules in telegram/create.html), so callers that
 * patch `aria-pressed` in place — see `updateStationSelectionUi` /
 * `updateLocationSelectionUi` in telegram-create.js — don't need to
 * re-render the row to reflect a new selection state.
 */
function iconCheckboxPair() {
  return `<span class="checkbox-icon" aria-hidden="true">` +
    `<span class="checkbox-icon-unchecked">${iconCheckboxUnchecked('var(--muted)')}</span>` +
    `<span class="checkbox-icon-checked">${iconCheckboxChecked('var(--brand2)')}</span>` +
    `</span>`;
}

Object.assign(window.UyDosh, {
  iconChrome,
  hydrateIcons,
  feedEmptyStateHtml,
  mapEmptyStateHtml,
  metroLineColor,
  metroLineLabel,
  metroLineBadgeHtml,
  metroLineChipsHtml,
  nextMetroLineId,
  metroLineChipHtml,
  chipButtonHtml,
  METRO_LINE_IDS,
  METRO_LINE_ANY,
  DISTRICT_IDS,
  DISTRICT_ANY,
  districtLabel,
  districtIdsAlphabetical,
  nextDistrictId,
  districtColor,
  districtPinBadgeHtml,
  districtChipHtml,
  LISTING_TYPE_ALL,
  LISTING_TYPE_ROOM_NEEDED,
  LISTING_TYPE_ROOMMATE_NEEDED,
  LISTING_TYPE_GROUP_FORMING,
  LISTING_TYPE_HOSTEL,
  LISTING_TYPE_APARTMENT_RENT,
  LISTING_TYPE_HOUSING_GROUPS,
  GENDER_ANY,
  GENDER_MALE,
  GENDER_FEMALE,
  resolveMetroLine,
  metroTransferPartner,
  metroTransferSuffixHtml,
  iconPin,
  iconHome,
  iconCube,
  iconRectangleOutline,
  iconHeightArrows,
  iconOverlapRects,
  iconLocateMe,
  iconMetro,
  iconRoute,
  iconClock,
  iconPlus,
  iconCheck,
  iconMinus,
  iconPhone,
  iconEye,
  iconEyeOff,
  iconCalendar,
  iconLock,
  iconPencil,
  iconArrowUp,
  iconTrash,
  iconKebab,
  iconCamera,
  filterPhotoIcon,
  filterThreeDIcon,
  filterPriceSortIcon,
  iconCheckboxPair,
  iconArticle,
  iconSparkles,
  iconMic,
  iconStopCircle,
  descriptionTemplateText,
  presetListingTitleText,
});

// This script loads at the bottom of the page (after the markup containing
// `[data-icon]` placeholders), so the DOM is already parsed by the time this
// runs — no DOMContentLoaded wait needed.
hydrateIcons();
