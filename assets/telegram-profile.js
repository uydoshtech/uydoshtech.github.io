// Depends on uydosh-core.js, uydosh-api.js, uydosh-i18n.js, uydosh-icons.js,
// uydosh-mini-app.js. Load last.

const embeddedProfile = window.parent !== window && new URLSearchParams(location.search).get('embedded') === '1';
if (embeddedProfile) {
  // The same-origin parent owns the Telegram bridge. Clicks stay in this frame.
  if (window.parent.UyDosh?.haptic) UyDosh.haptic = window.parent.UyDosh.haptic;
  UyDosh.bindMiniAppHapticFeedback();
  document.documentElement.classList.add('profile-embedded');
  const parentTheme = window.parent.getComputedStyle(window.parent.document.documentElement);
  for (const token of ['--bg', '--fg', '--muted', '--card', '--stroke', '--brand', '--brand2']) {
    document.documentElement.style.setProperty(token, parentTheme.getPropertyValue(token));
  }
} else {
  UyDosh.initTelegramMiniApp();
}

// Reached from the account menu on any page — the header's BackButton
// defaults to hidden (see `initTelegramMiniApp`), so show it here and send
// the user back to wherever a `?back=` deep link points, falling back to
// the feed (same pattern as listing.html/telegram-account.js).
if (!embeddedProfile && UyDosh.isMiniApp()) {
  const webApp = window.Telegram?.WebApp;
  webApp?.BackButton?.show();
  webApp?.BackButton?.onClick(() => {
    UyDosh.haptic.light();
    location.href = UyDosh.miniAppBackTargetFromUrl();
  });
}

const viewRootEl = document.getElementById('view-root');
const loadingEl = document.getElementById('loading');
const formRootEl = document.getElementById('form-root');
const footerEl = document.getElementById('profile-footer');

const tabButtons = Array.from(document.querySelectorAll('[data-profile-tab]'));
const tabBasicEl = document.getElementById('tab-basic');
const tabLifestyleEl = document.getElementById('tab-lifestyle');

const genderSelect = document.getElementById('profile-gender');
const sourceSelect = document.getElementById('profile-source');
const ACQUISITION_SOURCES = ['threads', 'instagram', 'other'];
const settingsMode = new URLSearchParams(location.search).get('settings') === '1' && !viewUserIdFromUrl();
const profileLangSelectEl = document.getElementById('profile-lang-select');
const profileLangFlagEl = document.getElementById('profile-lang-flag');
const profileLangNameEl = document.getElementById('profile-lang-name');
const profileRoleSelectEl = document.getElementById('profile-role-select');
const profileRoleNameEl = document.getElementById('profile-role-name');
const profileCurrencySelectEl = document.getElementById('profile-currency-select');
const profileCurrencyNameEl = document.getElementById('profile-currency-name');
const regionSelectEl = document.getElementById('profile-region-select');
const regionNameEl = document.getElementById('profile-region-name');
const studentSwitch = document.getElementById('student-switch');
const employmentSwitch = document.getElementById('employment-switch');
const universityFieldEl = document.getElementById('university-field');
const universitySearchEl = document.getElementById('university-search');
const universityListEl = document.getElementById('university-list');
const aboutMeInputEl = document.getElementById('about-me-input');
const nameInputEl = document.getElementById('name-input');
const lifestyleFieldsEl = document.getElementById('lifestyle-fields');
const employmentFieldsEl = document.getElementById('employment-fields');
const isEmploymentField = (field) => ['employed', 'profession'].includes(field.key);
const lookingGenderChipsEl = document.getElementById('looking-gender-chips');
const lookingOverlapChipsEl = document.getElementById('looking-overlap-chips');
const lookingDealbreakerChipsEl = document.getElementById('looking-dealbreaker-chips');
const lookingPriorityChipsEl = document.getElementById('looking-priority-chips');
const birthYearInputEl = document.getElementById('birth-year-input');
const prefAgeMinInputEl = document.getElementById('pref-age-min-input');
const prefAgeMaxInputEl = document.getElementById('pref-age-max-input');
const budgetMinInputEl = document.getElementById('budget-min-input');
const budgetMaxInputEl = document.getElementById('budget-max-input');

const saveBtn = document.getElementById('save-btn');
const saveBtnLabel = document.getElementById('save-btn-label');
const saveBtnSpinner = document.getElementById('save-btn-spinner');


const TAB_BASIC = 'basic';
const TAB_LIFESTYLE = 'lifestyle';

const PROFILE_LANGS = [
  { id: 'uz', flag: '🇺🇿', native: "Özbekça" },
  { id: 'ru', flag: '🇷🇺', native: 'Русский' },
  { id: 'en', flag: '🇺🇸', native: 'English' },
];

function normalizeProfileLang(code) {
  const id = String(code || '').trim().toLowerCase();
  return PROFILE_LANGS.some((l) => l.id === id) ? id : UyDosh.getLang();
}

function profileLangMeta(code) {
  const id = normalizeProfileLang(code);
  return PROFILE_LANGS.find((l) => l.id === id) || PROFILE_LANGS[1];
}

function renderLanguageRow() {
  const meta = profileLangMeta(state.preferredLanguage);
  if (profileLangSelectEl) profileLangSelectEl.value = meta.id;
  if (profileLangFlagEl) profileLangFlagEl.textContent = meta.flag;
  if (profileLangNameEl) profileLangNameEl.textContent = meta.native;
}

const STAFF_ROLES = new Set(['admin', 'manager', 'moderator']);
const ROLE_LABEL_KEYS = {
  tenant: 'profile.roleTenant',
  landlord: 'profile.roleLandlord',
  admin: 'profile.roleAdmin',
  manager: 'profile.roleManager',
  moderator: 'profile.roleModerator',
};

function visibleProfileRole(role) {
  const id = String(role || '').trim().toLowerCase();
  if (id === 'admin' || id === 'manager' || id === 'moderator') return id;
  if (id === 'landlord' || id === 'service_provider') return 'landlord';
  return 'tenant';
}

function roleToSave(serverRole, selected) {
  if (serverRole === 'admin') return 'admin';
  if (serverRole === 'manager') return 'manager';
  if (serverRole === 'moderator') return 'moderator';
  if (serverRole === 'service_provider' && selected === 'landlord') return 'service_provider';
  if (serverRole === 'service_requester' && selected === 'tenant') return 'service_requester';
  return selected === 'landlord' ? 'landlord' : 'tenant';
}

const tashkentSelect = document.getElementById('profile-tashkent');

function renderTashkentStatus() {
  tashkentSelect.replaceChildren(...['', ...TASHKENT_STATUSES].map(value =>
    new Option(UyDosh.t(value ? 'profile.tashkent.' + value : 'profile.lifestyle.notSpecified'), value)
  ));
  tashkentSelect.value = state.tashkentStatus;
  document.getElementById('profile-tashkent-value').textContent = UyDosh.t(
    tashkentSelect.value ? 'profile.group.status.' + tashkentSelect.value : 'profile.lifestyle.notSpecified'
  );
}

const zodiacSelect = document.getElementById('profile-zodiac-select');
const zodiacSigns = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];

function renderZodiacRow() {
  if (!zodiacSelect) return;
  zodiacSelect.replaceChildren(...['', ...zodiacSigns].map(sign =>
    new Option(UyDosh.t(sign ? 'profile.zodiac.' + sign : 'profile.lifestyle.notSpecified'), sign)
  ));
  zodiacSelect.value = state.zodiac;
  document.getElementById('profile-zodiac-name').textContent = zodiacSelect.selectedOptions[0].text;
}

function renderCurrencyRow() {
  if (!profileCurrencySelectEl || !profileCurrencyNameEl) return;
  const selected = UyDosh.getPriceDisplayCurrency?.() === 'national' ? 'national' : 'usd';
  const options = [
    { id: 'national', label: UyDosh.t('profile.priceCurrencyNational') },
    { id: 'usd', label: UyDosh.t('profile.priceCurrencyUsd') },
  ];
  profileCurrencySelectEl.innerHTML = options.map((option) =>
    `<option value="${option.id}">${UyDosh.escapeHtml(option.label)}</option>`
  ).join('');
  profileCurrencySelectEl.value = selected;
  profileCurrencyNameEl.textContent = options.find((option) => option.id === selected)?.label || '';
}

function renderRoleRow() {
  if (!profileRoleSelectEl || !profileRoleNameEl) return;
  const staff = STAFF_ROLES.has(state.serverRole);
  const selected = staff ? state.serverRole : visibleProfileRole(state.selectedRole);
  const options = staff ? [state.serverRole] : ['landlord', 'tenant'];
  profileRoleSelectEl.innerHTML = options.map((id) => {
    const label = UyDosh.t(ROLE_LABEL_KEYS[id] || 'profile.roleTenant');
    return `<option value="${id}">${UyDosh.escapeHtml(label)}</option>`;
  }).join('');
  profileRoleSelectEl.value = selected;
  profileRoleSelectEl.disabled = staff;
  profileRoleNameEl.textContent = UyDosh.t(ROLE_LABEL_KEYS[selected] || 'profile.roleTenant');
}

// Mirrors the lifestyle fields on the Flutter app's edit-profile screen
// (`user_profiles` columns) — kept here as data so adding another field is
// just one more config entry instead of new bespoke markup/handlers.
const LIFESTYLE_FIELDS = [
  {
    key: 'employed',
    labelKey: 'profile.lifestyle.employed',
    options: [
      { value: true, labelKey: 'profile.lifestyle.employedYes', icon: 'checkCircle' },
      { value: false, labelKey: 'profile.lifestyle.employedNo', icon: 'xCircle' },
    ],
  },
  {
    key: 'profession',
    labelKey: 'profile.profession',
    type: 'select',
    options: [
      { value: null, labelKey: 'profile.profession.choose' },
      { value: 'sales', icon: 'briefcase', labelKey: 'profile.profession.sales' },
      { value: 'retail', icon: 'takeout', labelKey: 'profile.profession.retail' },
      { value: 'cashier', icon: 'calculator', labelKey: 'profile.profession.cashier' },
      { value: 'call_center', icon: 'headset', labelKey: 'profile.profession.call_center' },
      { value: 'support', icon: 'chatBubble', labelKey: 'profile.profession.support' },
      { value: 'courier', icon: 'truck', labelKey: 'profile.profession.courier' },
      { value: 'driver', icon: 'truck', labelKey: 'profile.profession.driver' },
      { value: 'waiter', icon: 'cookingPot', labelKey: 'profile.profession.waiter' },
      { value: 'barista', icon: 'coffee', labelKey: 'profile.profession.barista' },
      { value: 'cook', icon: 'cookingPot', labelKey: 'profile.profession.cook' },
      { value: 'administrator', icon: 'person', labelKey: 'profile.profession.administrator' },
      { value: 'office_manager', icon: 'briefcase', labelKey: 'profile.profession.office_manager' },
      { value: 'accountant', icon: 'calculator', labelKey: 'profile.profession.accountant' },
      { value: 'teacher', icon: 'graduationCap', labelKey: 'profile.profession.teacher' },
      { value: 'translator', icon: 'globe', labelKey: 'profile.profession.translator' },
      { value: 'developer', icon: 'code', labelKey: 'profile.profession.developer' },
      { value: 'qa', icon: 'checkCircle', labelKey: 'profile.profession.qa' },
      { value: 'designer', icon: 'palette', labelKey: 'profile.profession.designer' },
      { value: 'smm', icon: 'chatBubble', labelKey: 'profile.profession.smm' },
      { value: 'marketer', icon: 'megaphone', labelKey: 'profile.profession.marketer' },
      { value: 'content', icon: 'camera', labelKey: 'profile.profession.content' },
      { value: 'hr', icon: 'users', labelKey: 'profile.profession.hr' },
      { value: 'beauty', icon: 'scissors', labelKey: 'profile.profession.beauty' },
      { value: 'fitness', icon: 'dumbbell', labelKey: 'profile.profession.fitness' },
      { value: 'logistics', icon: 'truck', labelKey: 'profile.profession.logistics' },
      { value: 'other', icon: 'briefcase', labelKey: 'profile.profession.other' },
    ],
  },
  {
    key: 'wakeup_time',
    labelKey: 'profile.lifestyle.wakeupTime',
    icon: 'sun',
    options: [
      { value: 'morning', labelKey: 'profile.lifestyle.morning', icon: 'sun' },
      { value: 'evening', labelKey: 'profile.lifestyle.evening', icon: 'sunset' },
      { value: 'night', labelKey: 'profile.lifestyle.night', icon: 'moon' },
    ],
  },
  {
    key: 'sleep_time',
    labelKey: 'profile.lifestyle.sleepTime',
    icon: 'moon',
    options: [
      { value: 'morning', labelKey: 'profile.lifestyle.morning', icon: 'sun' },
      { value: 'evening', labelKey: 'profile.lifestyle.evening', icon: 'sunset' },
      { value: 'night', labelKey: 'profile.lifestyle.night', icon: 'moon' },
    ],
  },
  {
    key: 'cleanliness',
    labelKey: 'profile.lifestyle.cleanliness',
    icon: 'sparkles',
    options: [
      { value: null, labelKey: 'profile.lifestyle.notSpecified' },
      { value: 1, labelKey: 'profile.lifestyle.veryMessy' },
      { value: 2, labelKey: 'profile.lifestyle.messy' },
      { value: 3, labelKey: 'profile.lifestyle.average' },
      { value: 4, labelKey: 'profile.lifestyle.clean' },
      { value: 5, labelKey: 'profile.lifestyle.veryClean' },
    ],
  },
  {
    key: 'noise_level',
    labelKey: 'profile.lifestyle.noiseLevel',
    icon: 'volume',
    options: [
      { value: null, labelKey: 'profile.lifestyle.notSpecified' },
      { value: 1, labelKey: 'profile.lifestyle.veryQuiet' },
      { value: 2, labelKey: 'profile.lifestyle.quiet' },
      { value: 3, labelKey: 'profile.lifestyle.average' },
      { value: 4, labelKey: 'profile.lifestyle.loud' },
      { value: 5, labelKey: 'profile.lifestyle.veryLoud' },
    ],
  },
  {
    key: 'sociability',
    labelKey: 'profile.lifestyle.sociability',
    icon: 'chatBubble',
    options: [
      { value: null, labelKey: 'profile.lifestyle.notSpecified' },
      { value: 1, labelKey: 'profile.lifestyle.veryIntroverted' },
      { value: 2, labelKey: 'profile.lifestyle.introverted' },
      { value: 3, labelKey: 'profile.lifestyle.balanced' },
      { value: 4, labelKey: 'profile.lifestyle.extroverted' },
      { value: 5, labelKey: 'profile.lifestyle.veryExtroverted' },
    ],
  },
  {
    key: 'guests_allowed',
    shortLabel: 'profile.group.guests',
    icon: 'users',
    labelKey: 'profile.lifestyle.guestsAllowed',
    options: [
      { value: true, labelKey: 'profile.lifestyle.guestsYes', icon: 'users' },
      { value: false, labelKey: 'profile.lifestyle.guestsNo', icon: 'xCircle' },
    ],
  },
  {
    key: 'smoking_preference',
    icon: 'cigarette',
    labelKey: 'profile.lifestyle.smokingPreference',
    options: [
      { value: 'non-smoker', labelKey: 'profile.lifestyle.nonSmoker', icon: 'smokeFree' },
      { value: 'occasional', labelKey: 'profile.lifestyle.occasionalSmoker', icon: 'cigarette' },
      { value: 'regular', labelKey: 'profile.lifestyle.regularSmoker', icon: 'cigarette' },
    ],
  },
  {
    key: 'alcohol_preference',
    icon: 'wineGlass',
    labelKey: 'profile.lifestyle.alcoholPreference',
    options: [
      { value: 'non-drinker', labelKey: 'profile.lifestyle.nonDrinker', icon: 'noDrink' },
      { value: 'occasional', labelKey: 'profile.lifestyle.occasionalDrinker', icon: 'wineGlass' },
      { value: 'regular', labelKey: 'profile.lifestyle.regularDrinker', icon: 'wineGlass' },
    ],
  },
  {
    key: 'cooking_habits',
    icon: 'cookingPot',
    labelKey: 'profile.lifestyle.cookingHabits',
    options: [
      { value: true, labelKey: 'profile.lifestyle.cook', icon: 'cookingPot' },
      { value: false, labelKey: 'profile.lifestyle.dontCook', icon: 'takeout' },
    ],
  },
  {
    key: 'pets_preference',
    shortLabel: 'profile.group.pets',
    icon: 'cat',
    labelKey: 'profile.lifestyle.petsPreference',
    options: [
      { value: 'dont_like_pets', labelKey: 'profile.lifestyle.dontLikePets', icon: 'xCircle' },
      { value: 'like_pets', labelKey: 'profile.lifestyle.likePets', icon: 'heartOutline' },
      { value: 'have_cat', labelKey: 'profile.lifestyle.haveCat', icon: 'cat' },
      { value: 'have_dog', labelKey: 'profile.lifestyle.haveDog', icon: 'dog' },
    ],
  },
];

const state = {
  userId: null,
  readOnly: false,
  isSelf: false,
  following: false,
  followBusy: false,
  profile: null,
  authError: false,
  loadError: false,
  // Distinct from loadError: the user is authenticated but has no
  // `user_profiles` row yet. The backend now silently creates one on first
  // Mini App login (see `ensureTelegramMiniAppSession`/`telegramWebAppAuth`),
  // so this should only bite pre-existing sessions from before that change,
  // or edge cases — PUT /profiles/:userId can't create one, so we still
  // can't offer the form for those without a fresh login.
  noProfile: false,
  activeTab: TAB_BASIC,
  // null = not answered yet; 1/2 once the user (or existing data) answers.
  gender: null,
  regions: [],
  regionsError: false,
  selectedRegionId: null,
  // Not reflected in `render()` — the textarea's own value is the source of
  // truth once the user starts typing (see `bindEvents`), so re-rendering it
  // on every state change would reset the cursor position mid-edit.
  aboutMe: '',
  preferredLanguage: 'ru',
  serverRole: 'tenant',
  tashkentStatus: '',
  zodiac: '',
  selectedRole: 'tenant',
  universities: [],
  universitiesError: false,
  // null = not answered yet, true/false once the user (or existing data) answers.
  isStudent: null,
  selectedUniversityId: null,
  searchQuery: '',
  displayName: '',
  // Guards the empty-result haptic burst in `renderUniversityList` so it fires once per
  // "typed into a no-match query" rather than again on every subsequent keystroke while
  // the result set stays empty.
  universitySearchEmptyHapticFired: false,
  // Keyed by LIFESTYLE_FIELDS[].key (snake_case, matching the API body directly).
  lifestyle: Object.fromEntries(LIFESTYLE_FIELDS.map((f) => [f.key, null])),
  looking: {
    prefRoommateGender: null,
    prefBudgetOverlapRequired: null,
    dealbreakers: new Set(),
    topPriorities: new Set(),
  },
  saving: false,
};

const MAX_TOP_PRIORITIES = 3;
const LOOKING_GENDER_OPTIONS = [
  { value: null, labelKey: 'profile.lifestyle.notSpecified' },
  { value: 'any', labelKey: 'profile.looking.anyGender' },
  { value: 'male', labelKey: 'profile.genderMale' },
  { value: 'female', labelKey: 'profile.genderFemale' },
];
const LOOKING_OVERLAP_OPTIONS = [
  { value: null, labelKey: 'profile.lifestyle.notSpecified' },
  { value: true, labelKey: 'profile.studentYes' },
  { value: false, labelKey: 'profile.studentNo' },
];
const DEALBREAKER_SLUGS = ['smoking', 'pets', 'cleanliness', 'noise', 'gender', 'age', 'budget', 'sleep'];
const PRIORITY_SLUGS = ['sleep', 'smoking', 'pets', 'cleanliness', 'noise', 'sociability', 'drinking', 'gender', 'age', 'budget'];
const MATCH_DIM_LABEL = {
  sleep: 'profile.looking.dimSleep',
  smoking: 'profile.lifestyle.smokingPreference',
  pets: 'profile.lifestyle.petsPreference',
  cleanliness: 'profile.lifestyle.cleanliness',
  noise: 'profile.lifestyle.noiseLevel',
  sociability: 'profile.lifestyle.sociability',
  drinking: 'profile.lifestyle.alcoholPreference',
  gender: 'compat.dimGender',
  age: 'compat.dimAge',
  budget: 'compat.dimBudget',
};

function slugSetFrom(raw) {
  if (!Array.isArray(raw)) return new Set();
  return new Set(raw.filter((s) => typeof s === 'string' && s));
}

function optionalIntFromInput(el) {
  const raw = String(el?.value || '').trim();
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) return NaN;
  return n;
}

function intOrEmpty(value) {
  return value == null || value === '' ? '' : String(value);
}

function lookingChipHtml(opts, current, attrName) {
  return opts.map((opt, i) => UyDosh.chipButtonHtml({
    attrs: { [attrName]: i },
    pressed: current === opt.value,
    label: UyDosh.t(opt.labelKey),
    labelWrap: false,
  })).join('');
}

function lookingMultiChipHtml(slugs, selected) {
  return slugs.map((slug) => UyDosh.chipButtonHtml({
    attrs: { 'data-match-slug': slug },
    pressed: selected.has(slug),
    label: UyDosh.t(MATCH_DIM_LABEL[slug] || slug),
    labelWrap: false,
  })).join('');
}

function renderLookingFor() {
  if (!lookingGenderChipsEl) return;
  lookingGenderChipsEl.innerHTML = lookingChipHtml(
    LOOKING_GENDER_OPTIONS,
    state.looking.prefRoommateGender,
    'data-looking-gender',
  );
  lookingOverlapChipsEl.innerHTML = lookingChipHtml(
    LOOKING_OVERLAP_OPTIONS,
    state.looking.prefBudgetOverlapRequired,
    'data-looking-overlap',
  );
  lookingDealbreakerChipsEl.innerHTML = lookingMultiChipHtml(
    DEALBREAKER_SLUGS,
    state.looking.dealbreakers,
  );
  lookingPriorityChipsEl.innerHTML = lookingMultiChipHtml(
    PRIORITY_SLUGS,
    state.looking.topPriorities,
  );
}

function showFormError(message) {
  if (!message) {
    UyDosh.hideToast?.();
    return;
  }
  UyDosh.showToast?.(message, 'error', { duration: 4500 });
}

function showFormWarning(message) {
  UyDosh.showToast?.(message, 'warning', { duration: 4000 });
}

function showFormSuccess(message) {
  UyDosh.showToast?.(message, 'success', { duration: 3000 });
}

function filteredUniversities(lang) {
  const query = state.searchQuery.trim().toLowerCase();
  const sorted = [...state.universities].sort((a, b) =>
    UyDosh.localized(a, lang).localeCompare(UyDosh.localized(b, lang), lang));
  if (!query) return sorted;
  return sorted.filter((u) => {
    const name = UyDosh.localized(u, lang).toLowerCase();
    const shortName = UyDosh.localizedShort(u, lang).toLowerCase();
    return name.includes(query) || shortName.includes(query);
  });
}

function universityById(id) {
  return state.universities.find((u) => Number(u.id) === Number(id)) || null;
}

// Regions are a short static list (Uzbekistan's ~14 provinces/republic/capital).
// One native <select> (same overlay-row pattern as language) instead of a
// chip grid, so the basic tab stays compact.

const CAPITAL_REGION_ID = 1;

function sortedRegions(lang) {
  return [...state.regions].sort((a, b) => {
    const aIsCapital = Number(a.id) === CAPITAL_REGION_ID;
    const bIsCapital = Number(b.id) === CAPITAL_REGION_ID;
    if (aIsCapital !== bIsCapital) return aIsCapital ? -1 : 1;
    return UyDosh.localizedShort(a, lang).localeCompare(UyDosh.localizedShort(b, lang), lang);
  });
}

function renderRegionList() {
  if (!regionSelectEl || !regionNameEl) return;
  const lang = UyDosh.getLang();
  const placeholder = UyDosh.t('profile.regionPlaceholder');
  if (state.regionsError) {
    regionNameEl.textContent = UyDosh.t('profile.errorLoad');
    regionNameEl.classList.add('is-placeholder');
    regionSelectEl.innerHTML = '';
    regionSelectEl.disabled = true;
    return;
  }
  regionSelectEl.disabled = false;
  const options = [`<option value="">${UyDosh.escapeHtml(placeholder)}</option>`]
    .concat(sortedRegions(lang).map((r) => {
      const id = Number(r.id);
      const label = UyDosh.titleCaseWords(UyDosh.localizedShort(r, lang));
      return `<option value="${id}">${UyDosh.escapeHtml(label)}</option>`;
    }));
  regionSelectEl.innerHTML = options.join('');
  const selected = state.selectedRegionId != null
    ? state.regions.find((r) => Number(r.id) === Number(state.selectedRegionId))
    : null;
  regionSelectEl.value = selected ? String(Number(selected.id)) : '';
  if (selected) {
    regionNameEl.textContent = UyDosh.titleCaseWords(UyDosh.localizedShort(selected, lang));
    regionNameEl.classList.remove('is-placeholder');
  } else {
    regionNameEl.textContent = placeholder;
    regionNameEl.classList.add('is-placeholder');
  }
}

function positionProfileDropdown(list, input) {
  if (!list || list.hidden || !input) return;
  const trigger = input.getBoundingClientRect();
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  const bottom = Math.min(footerEl.getBoundingClientRect().top, top + (viewport?.height ?? window.innerHeight));
  const above = trigger.top - top - 14;
  const below = bottom - trigger.bottom - 14;
  const openUp = below < 260 && above > below;
  list.classList.toggle('opens-up', openUp);
  list.style.maxHeight = Math.max(0, Math.min(260, openUp ? above : below)) + 'px';
}

function renderUniversityList() {
  universityListEl.hidden = false;
  universitySearchEl.setAttribute?.('aria-expanded', 'true');
  positionProfileDropdown(universityListEl, universitySearchEl);
  if (state.universitiesError) {
    universityListEl.innerHTML = `<div class="station-list-empty">${UyDosh.escapeHtml(UyDosh.t('profile.errorLoad'))}</div>`;
    return;
  }
  const lang = UyDosh.getLang();
  const items = filteredUniversities(lang);
  if (items.length === 0) {
    universityListEl.innerHTML = `<div class="station-list-empty">${UyDosh.escapeHtml(UyDosh.t('profile.universityNotFound'))}</div>`;
    if (!state.universitySearchEmptyHapticFired) {
      state.universitySearchEmptyHapticFired = true;
      UyDosh.haptic.notFound();
    }
    return;
  }
  state.universitySearchEmptyHapticFired = false;
  universityListEl.innerHTML = items.map((u) => {
    const id = Number(u.id);
    const pressed = Number(state.selectedUniversityId) === id;
    return `
      <button type="button" class="station-item" data-university-id="${id}" data-haptic="selection" aria-pressed="${pressed ? 'true' : 'false'}">
        ${UyDosh.escapeHtml(UyDosh.titleCaseWords(UyDosh.localized(u, lang)))}
      </button>`;
  }).join('');
}

function closeUniversitySuggestions() {
  universityListEl.hidden = true;
  universitySearchEl.setAttribute?.('aria-expanded', 'false');
  universityListEl.innerHTML = '';
  state.universitySearchEmptyHapticFired = false;
}

// Commit selection explicitly: mobile WebViews can leave the search input
// focused when a suggestion is tapped, so render() deliberately won't fill it.
function selectUniversity(id) {
  const selected = universityById(id);
  if (!selected) return;
  state.selectedUniversityId = Number(selected.id);
  state.searchQuery = '';
  universitySearchEl.value = UyDosh.titleCaseWords(UyDosh.localized(selected, UyDosh.getLang()));
  universitySearchEl.closest('.university-search-wrap')?.classList.add('is-picked');
  closeUniversitySuggestions();
  universitySearchEl.blur();
  showFormError('');
  render();
}

function handleUniversitySearchInput() {
  const value = universitySearchEl.value || '';
  const selected = universityById(state.selectedUniversityId);
  const selectedLabel = selected
    ? UyDosh.titleCaseWords(UyDosh.localized(selected, UyDosh.getLang()))
    : null;
  // A duplicate input event for the committed label isn't a new search.
  if (selectedLabel != null && value === selectedLabel) {
    state.searchQuery = '';
    closeUniversitySuggestions();
    universitySearchEl.closest('.university-search-wrap')?.classList.add('is-picked');
    return;
  }
  // New text invalidates the previous selection; saving must require a new pick.
  state.selectedUniversityId = null;
  state.searchQuery = value;
  universitySearchEl.closest('.university-search-wrap')?.classList.remove('is-picked');
  if (state.searchQuery.trim()) {
    renderUniversityList();
  } else {
    closeUniversitySuggestions();
  }
}

function scaleValueLabel(field, value) {
  const opt = field.options.find((o) => o.value === value);
  return UyDosh.t(opt ? opt.labelKey : 'profile.lifestyle.notSpecified');
}

const lifestyleGroups = [
  ['routine', ['wakeup_time', 'sleep_time']],
  ['household', ['cleanliness', 'noise_level', 'sociability', 'guests_allowed', 'pets_preference']],
  ['habits', ['cooking_habits', 'smoking_preference', 'alcohol_preference']],
];

function fieldLabelHtml(field) {
  const icon = field.icon ? `<span class="field-label-icon" aria-hidden="true">${UyDosh.iconChrome(field.icon)}</span>` : '';
  return `${icon}${UyDosh.escapeHtml(UyDosh.t(field.labelKey))}`;
}

function renderLifestyleFields() {
  const renderField = (field) => {
    const current = state.lifestyle[field.key];
    if (field.key === 'profession' && state.lifestyle.employed !== true) return '';
    if (field.type === 'select') {
      const selected = field.options.find((opt) => opt.value === current && opt.value);
      return `<div class="field"><label class="field-label" for="profile-profession">${fieldLabelHtml(field)}</label>
        <div class="university-search-wrap profession-search-wrap${selected ? ' is-picked' : ''}">
          <span class="icon university-search-icon" data-profession-icon aria-hidden="true">${UyDosh.iconChrome(selected?.icon || 'briefcase')}</span>
          <button type="button" id="profile-profession" class="profession-dropdown" aria-controls="profession-options" aria-expanded="false">
            <span data-profession-label>${UyDosh.escapeHtml(selected ? UyDosh.t(selected.labelKey) : UyDosh.t('profile.profession.choose'))}</span>
            <span class="profession-chevron" aria-hidden="true">${UyDosh.iconChrome('chevronDown')}</span>
          </button>
          <div id="profession-options" class="station-list" hidden></div>
        </div></div>`;
    }

    const options = field.options.map((opt, index) =>
      `<option value="${index}"${current === opt.value ? ' selected' : ''}>${UyDosh.escapeHtml(UyDosh.t(opt.labelKey))}</option>`
    );
    if (!field.options.some(opt => opt.value === null)) {
      options.unshift(`<option value="" disabled${current == null ? ' selected' : ''}>${UyDosh.escapeHtml(UyDosh.t('profile.lifestyle.notSpecified'))}</option>`);
    }
    const label = UyDosh.escapeHtml(UyDosh.t(field.shortLabel || field.labelKey));
    return `<div class="profile-lang-wrap">
      <div class="profile-lang-row" aria-hidden="true">
        <span class="icon" data-icon="${field.icon}">${UyDosh.iconChrome(field.icon)}</span>
        <span>${label}</span>
        <span class="profile-lang-value">${UyDosh.escapeHtml(scaleValueLabel(field, current))}</span>
        <span class="icon profile-lang-chevron">${UyDosh.iconChrome('chevronRight')}</span>
      </div>
      <label class="profile-lang-select-label">
        <span class="visually-hidden">${label}</span>
        <select class="profile-lang-select" data-lifestyle-key="${field.key}">${options.join('')}</select>
      </label>
    </div>`;
  };
  employmentFieldsEl.innerHTML = LIFESTYLE_FIELDS.filter(field => field.key === 'profession').map(renderField).join('');
  lifestyleFieldsEl.innerHTML = lifestyleGroups.map(([group, keys]) => `
    <section class="profile-section">
      <h2>${UyDosh.escapeHtml(UyDosh.t('profile.group.' + group))}</h2>
      <div class="profile-card">${keys.map(key => renderField(LIFESTYLE_FIELDS.find(f => f.key === key))).join('')}</div>
    </section>`).join('');
}

function setActiveTab(tab) {
  if (state.activeTab === tab) return;
  state.activeTab = tab;
  for (const btn of tabButtons) {
    btn.setAttribute('aria-selected', btn.getAttribute('data-profile-tab') === tab ? 'true' : 'false');
  }
  tabBasicEl.hidden = tab !== TAB_BASIC;
  tabLifestyleEl.hidden = tab !== TAB_LIFESTYLE;
}

function renderBirthYear() {
  document.getElementById('birth-year-value').textContent = birthYearInputEl.value || UyDosh.t('welcome.year');
}

function render() {
  renderBirthYear();
  const lang = UyDosh.getLang();

  genderSelect.replaceChildren(...['profile.lifestyle.notSpecified', 'profile.genderMale', 'profile.genderFemale']
    .map((key, index) => new Option(UyDosh.t(key), index || '', false, false)));
  genderSelect.options[0].disabled = state.gender != null;
  genderSelect.value = state.gender || '';
  document.getElementById('profile-gender-value').textContent = genderSelect.selectedOptions[0].text;
  if (sourceSelect) {
    sourceSelect.replaceChildren(...['', ...ACQUISITION_SOURCES].map(value =>
      new Option(value ? UyDosh.t('welcome.source.' + value) : UyDosh.t('profile.lifestyle.notSpecified'), value)));
    sourceSelect.value = ACQUISITION_SOURCES.includes(state.acquisitionSource) ? state.acquisitionSource : '';
    document.getElementById('profile-source-value').textContent = sourceSelect.selectedOptions[0].text;
  }
  renderRegionList();
  studentSwitch.checked = state.isStudent === true;
  employmentSwitch.checked = state.lifestyle.employed === true;

  const showUniversityField = state.isStudent === true;
  universityFieldEl.hidden = !showUniversityField;

  if (showUniversityField) {
    const selected = state.selectedUniversityId != null ? universityById(state.selectedUniversityId) : null;
    const wrap = universitySearchEl?.closest('.university-search-wrap');
    if (selected && !state.searchQuery.trim()) {
      const label = UyDosh.titleCaseWords(UyDosh.localized(selected, lang));
      if (universitySearchEl && document.activeElement !== universitySearchEl) {
        universitySearchEl.value = label;
      }
      wrap?.classList.add('is-picked');
    } else if (!state.searchQuery.trim()) {
      if (universitySearchEl && document.activeElement !== universitySearchEl) {
        universitySearchEl.value = '';
      }
      wrap?.classList.remove('is-picked');
    } else {
      wrap?.classList.remove('is-picked');
    }
    if (state.searchQuery.trim()) {
      renderUniversityList();
    } else {
      closeUniversitySuggestions();
    }
  }

  // Employment fields live on Basic and must render on initial load too.
  renderLifestyleFields();
  if (state.activeTab === TAB_LIFESTYLE) {
    renderLookingFor();
  }

  renderLanguageRow();
  renderCurrencyRow();
  renderRoleRow();
  renderTashkentStatus();
  renderZodiacRow();

  saveBtn.disabled = state.saving;
  saveBtnLabel.textContent = state.saving ? UyDosh.t('profile.saving') : UyDosh.t('profile.save');
  saveBtnSpinner.hidden = !state.saving;
}

function bindEvents() {
  const yearDialog = document.getElementById('birth-year-dialog');
  const yearWheel = document.getElementById('birth-year-wheel');
  function setYear(value) {
    birthYearInputEl.value = value;
    renderBirthYear();
    yearDialog.close();
  }
  document.getElementById('birth-year-open').onclick = () => {
    yearWheel.replaceChildren();
    yearDialog.showModal();
    const readYear = UyDosh.mountBirthYearWheel(yearWheel, 'birth-year-title', birthYearInputEl.value);
    document.getElementById('birth-year-done').onclick = () => setYear(readYear());
    yearWheel.firstElementChild.querySelector('[role=spinbutton]').focus();
  };
  document.getElementById('birth-year-clear').onclick = () => setYear('');
  document.getElementById('birth-year-cancel').onclick = () => yearDialog.close();
  document.querySelectorAll('[data-number-target]').forEach(button => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.numberTarget);
      if (!input || input.disabled) return;
      const isBudget = input.id.startsWith('budget-');
      const isMin = input.id.includes('-min-');
      const peer = document.getElementById(input.id.replace(isMin ? '-min-' : '-max-', isMin ? '-max-' : '-min-'));
      const delta = Number(button.dataset.numberDelta) * (isBudget ? 10 : 1);
      const current = input.value === '' ? (isBudget ? (isMin ? 100 : 150) : (isMin ? 18 : 30)) : Number(input.value);
      let next = Math.max(Number(input.min), Math.min(Number(input.max), current + delta));
      if (peer?.value !== '' && Number.isFinite(Number(peer?.value))) {
        next = isMin ? Math.min(next, Number(peer.value)) : Math.max(next, Number(peer.value));
      }
      input.value = String(next);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
  for (const btn of tabButtons) {
    btn.addEventListener('click', () => {
      setActiveTab(btn.getAttribute('data-profile-tab'));
      render();
    });
  }

  const positionDropdowns = () => {
    positionProfileDropdown(universityListEl, universitySearchEl);
    positionProfileDropdown(document.getElementById('profession-options'), document.getElementById('profile-profession'));
  };
  window.addEventListener('resize', positionDropdowns);
  window.addEventListener('scroll', positionDropdowns, { passive: true });
  window.visualViewport?.addEventListener('resize', positionDropdowns);
  window.visualViewport?.addEventListener('scroll', positionDropdowns);

  const showProfessions = () => {
    const list = document.getElementById('profession-options');
    const input = document.getElementById('profile-profession');
    if (!list || !input) return;
    const field = LIFESTYLE_FIELDS.find((item) => item.key === 'profession');
    const options = field.options.filter((opt) => opt.value);
    list.innerHTML = options.map((opt) => `<button type="button" class="station-item profession-option" data-profession="${opt.value}" aria-pressed="${state.lifestyle.profession === opt.value}"><span aria-hidden="true">${UyDosh.iconChrome(opt.icon)}</span>${UyDosh.escapeHtml(UyDosh.t(opt.labelKey))}</button>`).join('');
    list.hidden = !options.length;
    positionProfileDropdown(list, input);
    input.setAttribute('aria-expanded', String(!list.hidden));
  };
  const closeProfessions = () => {
    const list = document.getElementById('profession-options');
    if (list) list.hidden = true;
    document.getElementById('profile-profession')?.setAttribute('aria-expanded', 'false');
  };
  // Keep focus on the input until click commits the suggestion. Some mobile
  // WebViews otherwise blur with relatedTarget=null and hide it before click.
  employmentFieldsEl.addEventListener('pointerdown', (e) => {
    if (e.target.closest('[data-profession]')) e.preventDefault();
  });
  employmentFieldsEl.addEventListener('click', (e) => {
    const trigger = e.target.closest('#profile-profession');
    if (trigger) {
      if (trigger.getAttribute('aria-expanded') === 'true') closeProfessions();
      else showProfessions();
      return;
    }
    const option = e.target.closest('[data-profession]');
    if (!option) return;
    const selected = LIFESTYLE_FIELDS.find((field) => field.key === 'profession').options
      .find((item) => item.value === option.dataset.profession);
    if (!selected) return;
    const input = document.getElementById('profile-profession');
    state.lifestyle.profession = selected.value;
    input.querySelector('[data-profession-label]').textContent = UyDosh.t(selected.labelKey);
    input.removeAttribute('aria-invalid');
    input.closest('.profession-search-wrap').classList.add('is-picked');
    employmentFieldsEl.querySelector('[data-profession-icon]').innerHTML = UyDosh.iconChrome(selected.icon);
    showFormError('');
    closeProfessions();
    input.focus();
  });
  employmentFieldsEl.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeProfessions();
      document.getElementById('profile-profession')?.focus();
    }
    if (e.key === 'ArrowDown' && e.target.id === 'profile-profession') {
      e.preventDefault(); showProfessions();
      document.querySelector('[data-profession]')?.focus();
    }
  });
  employmentFieldsEl.addEventListener('focusout', (e) => {
    if (!e.relatedTarget?.closest('.profession-search-wrap')) closeProfessions();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.profession-search-wrap')) closeProfessions();
  });

  lifestyleFieldsEl.addEventListener('change', (e) => {
    const select = e.target.closest('select[data-lifestyle-key]');
    if (!select || select.value === '') return;
    const field = LIFESTYLE_FIELDS.find(f => f.key === select.dataset.lifestyleKey);
    const option = field.options[Number(select.value)];
    state.lifestyle[field.key] = option.value;
    select.closest('.profile-lang-wrap').querySelector('.profile-lang-value').textContent = UyDosh.t(option.labelKey);
    UyDosh.haptic.selection();
    showFormError('');
  });

  genderSelect.onchange = () => {
    state.gender = Number(genderSelect.value) || null;
    showFormError('');
    render();
  };
  if (sourceSelect) {
    sourceSelect.onchange = () => {
      state.acquisitionSource = ACQUISITION_SOURCES.includes(sourceSelect.value) ? sourceSelect.value : '';
      showFormError('');
      render();
    };
  }
  employmentSwitch.onchange = () => {
    state.lifestyle.employed = employmentSwitch.checked;
    showFormError('');
    renderLifestyleFields();
  };

  regionSelectEl?.addEventListener('change', () => {
    const raw = regionSelectEl.value;
    const id = raw === '' ? null : Number(raw);
    if (id != null && !Number.isFinite(id)) return;
    if (state.selectedRegionId === id) return;
    state.selectedRegionId = id;
    showFormError('');
    render();
  });

  // Free-text field — updates state directly on every keystroke instead of
  // going through render(), which would reset the textarea's value/cursor
  // position mid-edit (nothing else in the UI depends on `state.aboutMe`).
  aboutMeInputEl.addEventListener('input', () => {
    state.aboutMe = aboutMeInputEl.value;
    showFormError('');
  });

  nameInputEl?.addEventListener('input', () => {
    state.displayName = nameInputEl.value;
    showFormError('');
  });

  lookingGenderChipsEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-looking-gender]');
    if (!btn) return;
    const option = LOOKING_GENDER_OPTIONS[Number(btn.getAttribute('data-looking-gender'))];
    if (!option) return;
    state.looking.prefRoommateGender = option.value;
    showFormError('');
    renderLookingFor();
  });

  lookingOverlapChipsEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-looking-overlap]');
    if (!btn) return;
    const option = LOOKING_OVERLAP_OPTIONS[Number(btn.getAttribute('data-looking-overlap'))];
    if (!option) return;
    state.looking.prefBudgetOverlapRequired = option.value;
    showFormError('');
    renderLookingFor();
  });

  lookingDealbreakerChipsEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-match-slug]');
    if (!btn) return;
    const slug = btn.getAttribute('data-match-slug');
    const next = new Set(state.looking.dealbreakers);
    if (next.has(slug)) next.delete(slug);
    else next.add(slug);
    state.looking.dealbreakers = next;
    showFormError('');
    renderLookingFor();
  });

  lookingPriorityChipsEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-match-slug]');
    if (!btn) return;
    const slug = btn.getAttribute('data-match-slug');
    const next = new Set(state.looking.topPriorities);
    if (next.has(slug)) {
      next.delete(slug);
    } else if (next.size >= MAX_TOP_PRIORITIES) {
      showFormWarning(UyDosh.t('profile.looking.prioritiesHint'));
      return;
    } else {
      next.add(slug);
    }
    state.looking.topPriorities = next;
    showFormError('');
    renderLookingFor();
  });

  profileLangSelectEl?.addEventListener('change', () => {
    const next = normalizeProfileLang(profileLangSelectEl.value);
    if (next === state.preferredLanguage && next === UyDosh.getLang()) return;
    state.preferredLanguage = next;
    UyDosh.setLang(next);
    showFormError('');
    renderLanguageRow();
  });

  profileRoleSelectEl?.addEventListener('change', () => {
    const next = visibleProfileRole(profileRoleSelectEl.value);
    if (next === state.selectedRole) return;
    state.selectedRole = next;
    showFormError('');
    renderRoleRow();
  });

  profileCurrencySelectEl?.addEventListener('change', async () => {
    const next = profileCurrencySelectEl.value === 'national' ? 'national' : 'usd';
    UyDosh.setPriceDisplayCurrency?.(next);
    showFormError('');
    renderCurrencyRow();
    try {
      await UyDosh.saveMyPriceDisplayCurrency?.(next);
    } catch {
      showFormError(UyDosh.t('profile.errorSave'));
    }
  });

  studentSwitch.onchange = () => {
    state.isStudent = studentSwitch.checked;
    state.searchQuery = '';
    showFormError('');
    render();
  };

  const openUniversities = () => {
    state.searchQuery = '';
    renderUniversityList();
  };
  universitySearchEl.addEventListener('click', () => {
    if (universityListEl.hidden) openUniversities();
    else closeUniversitySuggestions();
  });
  universitySearchEl.addEventListener('keydown', (event) => {
    if (['Enter', ' ', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      openUniversities();
      universityListEl.querySelector('[data-university-id]')?.focus();
    }
    if (event.key === 'Escape') closeUniversitySuggestions();
  });
  universityListEl.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeUniversitySuggestions();
      universitySearchEl.focus();
    }
  });
  universitySearchEl.closest('.university-search-wrap').addEventListener('focusout', (event) => {
    if (!event.relatedTarget?.closest('.university-search-wrap')) closeUniversitySuggestions();
  });
  universityListEl.addEventListener('pointerdown', (event) => {
    if (event.target.closest('[data-university-id]')) event.preventDefault();
  });

  document.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('.university-search-wrap')) {
      closeUniversitySuggestions();
    }
  });

  universityListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-university-id]');
    if (!btn) return;
    selectUniversity(Number(btn.getAttribute('data-university-id')));
  });

  saveBtn.addEventListener('click', settingsMode ? saveSettings : onSave);
}

async function saveSettings() {
  if (state.saving) return;
  state.saving = true;
  showFormError('');
  render();
  const staff = STAFF_ROLES.has(state.serverRole);
  const role = roleToSave(state.serverRole, state.selectedRole);
  try {
    await UyDosh.updateProfile(state.userId, {
      preferred_language: state.preferredLanguage,
      ...(!staff ? { role } : {}),
    });
    await UyDosh.saveMyPriceDisplayCurrency?.(UyDosh.getPriceDisplayCurrency?.() || 'usd');
    if (!staff) {
      state.serverRole = role;
      UyDosh.setSessionUserRole?.(role);
    }
    UyDosh.haptic.success();
    showFormSuccess(UyDosh.t('profile.saved'));
  } catch {
    showFormError(UyDosh.t('profile.errorSave'));
  } finally {
    state.saving = false;
    render();
  }
}

async function onSave() {
  if (state.saving) return;

  if (state.lifestyle.employed === true) {
    const field = LIFESTYLE_FIELDS.find((item) => item.key === 'profession');
    const selected = field.options.some((option) => option.value != null
      && option.value === state.lifestyle.profession);
    if (!selected) {
      setActiveTab(TAB_BASIC);
      const message = UyDosh.t('profile.errorProfessionRequired');
      showFormError(message);
      const select = document.getElementById('profile-profession');
      if (select) {
        select.setAttribute('aria-invalid', 'true');
        select.focus();
      }
      return;
    }
  }


  if (state.isStudent && state.searchQuery.trim() && !state.selectedUniversityId) {
    setActiveTab(TAB_BASIC);
    showFormError(UyDosh.t('profile.universityNotSelected'));
    return;
  }

  const name = String(state.displayName || '').trim();
  if (!name) {
    setActiveTab(TAB_BASIC);
    showFormError(UyDosh.t('profile.errorNameRequired'));
    render();
    return;
  }

  const birthYear = optionalIntFromInput(birthYearInputEl);
  const prefAgeMin = optionalIntFromInput(prefAgeMinInputEl);
  const prefAgeMax = optionalIntFromInput(prefAgeMaxInputEl);
  const budgetMin = optionalIntFromInput(budgetMinInputEl);
  const budgetMax = optionalIntFromInput(budgetMaxInputEl);
  const lookingInts = [birthYear, prefAgeMin, prefAgeMax, budgetMin, budgetMax];
  const lookingInvalid = lookingInts.some((n) => Number.isNaN(n))
    || (birthYear != null && (birthYear < 1900 || birthYear > 2100))
    || (prefAgeMin != null && (prefAgeMin < 0 || prefAgeMin > 120))
    || (prefAgeMax != null && (prefAgeMax < 0 || prefAgeMax > 120))
    || (prefAgeMin != null && prefAgeMax != null && prefAgeMin > prefAgeMax)
    || (budgetMin != null && (budgetMin < 0 || budgetMin > 100000000))
    || (budgetMax != null && (budgetMax < 0 || budgetMax > 100000000))
    || (budgetMin != null && budgetMax != null && budgetMin > budgetMax);
  if (lookingInvalid) {
    document.getElementById('looking-for').open = true;
    setActiveTab(TAB_LIFESTYLE);
    showFormError(UyDosh.t('profile.errorLookingNumbers'));
    render();
    return;
  }

  showFormError('');
  state.saving = true;
  render();

  const body = {
    ...(state.isStudent != null ? { is_student: state.isStudent } : {}),
    ...(state.isStudent === false ? { university_id: 0 }
      : state.selectedUniversityId ? { university_id: state.selectedUniversityId } : {}),
    tashkent_status: state.tashkentStatus || null,
    // Gender/region are optional and have no "not specified" chip — only
    // send them once the user (or existing data) has actually picked one,
    // so an untouched field never overwrites a value set elsewhere (e.g.
    // the Flutter app) with a clear.
    ...(state.gender != null ? { gender: state.gender } : {}),
    ...(state.acquisitionSource ? { acquisition_source: state.acquisitionSource } : {}),
    ...(state.selectedRegionId != null ? { region_id: state.selectedRegionId } : {}),
    about_me: state.aboutMe.trim(),
    name,
    ...state.lifestyle,
    profession: state.lifestyle.employed === true ? state.lifestyle.profession : null,
    birth_year: birthYear,
    zodiac_sign: state.zodiac || null,
    pref_age_min: prefAgeMin,
    pref_age_max: prefAgeMax,
    budget_min: budgetMin,
    budget_max: budgetMax,
    pref_roommate_gender: state.looking.prefRoommateGender,
    pref_budget_overlap_required: state.looking.prefBudgetOverlapRequired,
    dealbreakers: [...state.looking.dealbreakers],
    top_priorities: [...state.looking.topPriorities],
  };

  try {
    await UyDosh.updateProfile(state.userId, body);
    UyDosh.dismissProfileNudge?.();
    UyDosh.hideProfileMenuBadge?.();
    UyDosh.haptic.success();
    showFormSuccess(UyDosh.t('profile.saved'));
  } catch (err) {
    console.error('Failed to save profile', err);
    UyDosh.haptic.error();
    if (err?.status === 401) {
      UyDosh.clearTelegramInitData();
      showFormError(UyDosh.t('profile.errorAuth'));
    } else {
      showFormError(UyDosh.t('profile.errorSave'));
    }
  } finally {
    state.saving = false;
    render();
  }
}

async function loadUniversities() {
  const lang = UyDosh.getLang();
  try {
    const data = await UyDosh.fetchUniversitiesAll(lang);
    if (lang !== UyDosh.getLang()) return;
    state.universitiesError = false;
    state.universities = Array.isArray(data?.universities) ? data.universities : [];
  } catch (err) {
    if (lang !== UyDosh.getLang()) return;
    console.error('Failed to load universities', err);
    state.universitiesError = true;
  }
}

async function loadRegions() {
  const lang = UyDosh.getLang();
  try {
    const data = await UyDosh.fetchRegionsAll(lang);
    if (lang !== UyDosh.getLang()) return;
    state.regionsError = false;
    state.regions = Array.isArray(data?.regions) ? data.regions : [];
  } catch (err) {
    if (lang !== UyDosh.getLang()) return;
    console.error('Failed to load regions', err);
    state.regionsError = true;
  }
}

async function loadProfile() {
  try {
    const profile = await UyDosh.fetchProfile(state.userId);
    state.profile = profile;
    const universityId = profile?.university_id != null ? Number(profile.university_id) : null;
    state.isStudent = universityId != null ? true : (profile?.is_student ?? null);
    state.selectedUniversityId = universityId;
    state.gender = profile?.gender === 1 || profile?.gender === 2 ? profile.gender : null;
    state.acquisitionSource = ACQUISITION_SOURCES.includes(profile?.acquisition_source)
      ? profile.acquisition_source : '';
    state.selectedRegionId = profile?.region_id != null ? Number(profile.region_id) : null;
    state.aboutMe = profile?.about_me ?? '';
    state.displayName = String(profile?.name || '').trim();
    if (!state.displayName) {
      const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
      const fromTg = [tgUser?.first_name, tgUser?.last_name].filter(Boolean).join(' ').trim()
        || String(tgUser?.username || '').trim();
      if (fromTg) state.displayName = fromTg;
    }
    state.preferredLanguage = normalizeProfileLang(UyDosh.getLang() || profile?.preferred_language);
    state.serverRole = String(UyDosh.getSessionUserRole?.() || profile?.role || 'tenant').toLowerCase();
    state.selectedRole = visibleProfileRole(state.serverRole);
    for (const field of LIFESTYLE_FIELDS) {
      const raw = profile?.[field.key];
      state.lifestyle[field.key] = raw === undefined ? null : raw;
    }
    const genderPref = profile?.pref_roommate_gender;
    state.looking.prefRoommateGender = genderPref === 'any' || genderPref === 'male' || genderPref === 'female'
      ? genderPref
      : null;
    const overlap = profile?.pref_budget_overlap_required;
    state.looking.prefBudgetOverlapRequired = overlap === true || overlap === false ? overlap : null;
    state.looking.dealbreakers = slugSetFrom(profile?.dealbreakers);
    state.looking.topPriorities = slugSetFrom(profile?.top_priorities);
  } catch (err) {
    if (err?.status === 404) {
      state.noProfile = true;
      return;
    }
    console.error('Failed to load profile', err);
    state.loadError = true;
  }
}

function viewUserIdFromUrl() {
  try {
    const raw = new URLSearchParams(window.location.search).get('user');
    const id = Number(raw);
    return Number.isFinite(id) && id > 0 ? id : 0;
  } catch {
    return 0;
  }
}

function lifestyleFieldValueLabel(field, value, lang) {
  if (!field || value == null || value === '') return '';
  const match = field.options.find((opt) => opt.value === value
    || (typeof opt.value === 'number' && Number(value) === opt.value)
    || String(opt.value) === String(value));
  if (!match || match.value == null) return '';
  return UyDosh.t(match.labelKey, lang);
}

function viewRowHtml({ icon, iconClass, label, value }) {
  if (!value) return '';
  return `
    <div class="pv-row">
      <span class="pv-icon${iconClass ? ` ${iconClass}` : ''}" aria-hidden="true">${UyDosh.iconChrome?.(icon) || ''}</span>
      <div class="pv-text">
        <div class="pv-label">${UyDosh.escapeHtml(label)}</div>
        <div class="pv-value">${UyDosh.escapeHtml(value)}</div>
      </div>
    </div>`;
}

function renderReadOnlyProfile() {
  const lang = UyDosh.getLang();
  const profile = state.profile || {};
  const name = String(profile.name || '').trim();
  const avatarUrl = profile.avatar_url || profile.telegram_avatar_url || '';
  const avatarInner = avatarUrl
    ? `<img src="${UyDosh.escapeHtml(avatarUrl)}" alt="" referrerpolicy="no-referrer" onerror="this.remove();" />`
    : (UyDosh.iconChrome?.('person') || '');
  const genderValue = profile.gender === 1
    ? UyDosh.t('profile.genderMale', lang)
    : profile.gender === 2
      ? UyDosh.t('profile.genderFemale', lang)
      : '';
  const genderIconClass = profile.gender === 1 ? 'is-male' : profile.gender === 2 ? 'is-female' : '';
  const region = state.regions.find((r) => Number(r.id) === Number(profile.region_id));
  const regionName = region ? (UyDosh.localized(region, lang) || region.name || '') : '';
  const university = state.universities.find((u) => Number(u.id) === Number(profile.university_id));
  const universityName = university ? (UyDosh.localized(university, lang) || university.name || '') : '';
  const langMeta = profileLangMeta(profile.preferred_language);
  const langValue = `${langMeta.flag} ${langMeta.native}`;
  const about = String(profile.about_me || '').trim();

  const lifestyleRow = (field) => {
    if (field.key === 'profession' && profile.employed !== true) return '';
    const value = profile[field.key];
    const option = field.options.find((item) => item.value != null && String(item.value) === String(value));
    return viewRowHtml({
      icon: field.icon || option?.icon || 'person',
      label: UyDosh.t(field.labelKey, lang),
      value: lifestyleFieldValueLabel(field, value, lang),
    });
  };

  const basicRows = [
    viewRowHtml({
      icon: 'sparkles',
      label: UyDosh.t('profile.zodiac', lang),
      value: zodiacSigns.includes(profile.zodiac_sign) ? UyDosh.t('profile.zodiac.' + profile.zodiac_sign, lang) : '',
    }),
    ...LIFESTYLE_FIELDS.filter(isEmploymentField).map(lifestyleRow),
    viewRowHtml({ icon: 'person', label: UyDosh.t('profile.nameOrNickname', lang), value: name }),
    viewRowHtml({
      icon: 'person',
      iconClass: genderIconClass,
      label: UyDosh.t('profile.gender', lang),
      value: genderValue,
    }),
    viewRowHtml({ icon: 'cake', label: UyDosh.t('profile.looking.birthYear', lang), value: profile.birth_year ? String(profile.birth_year) : '' }),
    viewRowHtml({
      icon: 'mapPin',
      iconClass: 'is-pin',
      label: UyDosh.t('profile.district', lang),
      value: regionName,
    }),
    viewRowHtml({ icon: 'graduationCap', label: UyDosh.t('profile.universityLabel', lang), value: universityName }),
    viewRowHtml({ icon: 'globe', label: UyDosh.t('profile.language', lang), value: langValue }),
    viewRowHtml({ icon: 'alertCircle', label: UyDosh.t('profile.aboutMe', lang), value: about }),
  ].join('');

  const roommateGenderLabel = profile.pref_roommate_gender === 'any'
    ? UyDosh.t('profile.looking.anyGender', lang)
    : profile.pref_roommate_gender === 'male'
      ? UyDosh.t('profile.genderMale', lang)
      : profile.pref_roommate_gender === 'female'
        ? UyDosh.t('profile.genderFemale', lang)
        : '';
  const overlapLabel = profile.pref_budget_overlap_required === true
    ? UyDosh.t('profile.studentYes', lang)
    : profile.pref_budget_overlap_required === false
      ? UyDosh.t('profile.studentNo', lang)
      : '';
  const dimList = (slugs) => Array.isArray(slugs) && slugs.length
    ? slugs.map((s) => UyDosh.t(MATCH_DIM_LABEL[s] || s, lang)).join(', ')
    : '';
  const ageRange = [profile.pref_age_min, profile.pref_age_max].every((n) => n == null)
    ? ''
    : `${profile.pref_age_min ?? '—'}–${profile.pref_age_max ?? '—'}`;
  const budgetRange = [profile.budget_min, profile.budget_max].every((n) => n == null)
    ? ''
    : `${profile.budget_min ?? '—'}–${profile.budget_max ?? '—'}`;

  const lookingRows = [
    viewRowHtml({ icon: 'person', label: UyDosh.t('profile.looking.roommateGender', lang), value: roommateGenderLabel }),
    viewRowHtml({ icon: 'cake', label: UyDosh.t('profile.looking.ageRange', lang), value: ageRange }),
    viewRowHtml({ icon: 'wallet', label: UyDosh.t('profile.looking.budgetRange', lang), value: budgetRange }),
    viewRowHtml({ icon: 'wallet', label: UyDosh.t('profile.looking.budgetOverlap', lang), value: overlapLabel }),
    viewRowHtml({ icon: 'xCircle', label: UyDosh.t('profile.looking.dealbreakers', lang), value: dimList(profile.dealbreakers) }),
    viewRowHtml({ icon: 'sparkles', label: UyDosh.t('profile.looking.priorities', lang), value: dimList(profile.top_priorities) }),
  ].join('');

  // Use the same field definitions as the editor so completed answers are
  // also visible in both the standalone profile and the map popup.
  const lifeRows = LIFESTYLE_FIELDS.filter((field) => !isEmploymentField(field)).map((field) => {
    if (field.key === 'sleep_time') return '';
    if (field.key === 'wakeup_time') {
      const sleep = LIFESTYLE_FIELDS.find((item) => item.key === 'sleep_time');
      const rows = lifestyleRow(field) + lifestyleRow(sleep);
      return rows ? `<div class="pv-grid">${rows}</div>` : '';
    }
    return lifestyleRow(field);
  }).join('');

  const followButton = state.readOnly && !state.isSelf ? `
    <button type="button" class="pv-follow${state.following ? ' is-on' : ''}" data-follow ${state.followBusy ? 'disabled' : ''}>
      ${state.following ? `<span class="pv-follow-icon" aria-hidden="true">${UyDosh.iconCheck()}</span>` : ''}
      <span>${UyDosh.escapeHtml(UyDosh.t(state.following ? 'profile.following' : 'profile.follow', lang))}</span>
    </button>` : '';
  viewRootEl.innerHTML = `
    <div class="pv-avatar-wrap"><div class="pv-avatar">${avatarInner}</div></div>
    ${followButton}
    ${basicRows ? `<div class="pv-card">${basicRows}</div>` : ''}
    ${lifeRows ? `
      <div class="pv-card-title">${UyDosh.escapeHtml(UyDosh.t('profile.tabs.lifestyle', lang))}</div>
      <div class="pv-card">${lifeRows}</div>` : ''}
    ${lookingRows ? `
      <div class="pv-card-title">${UyDosh.escapeHtml(UyDosh.t('profile.looking.title', lang))}</div>
      <div class="pv-card">${lookingRows}</div>` : ''}`;
}

function showReadOnlyProfile() {
  document.body.classList.add('profile-readonly');
  loadingEl.hidden = true;
  formRootEl.hidden = true;
  footerEl.hidden = true;
  viewRootEl.hidden = false;
  renderReadOnlyProfile();
}

function renderNoProfileState() {
  const lang = UyDosh.getLang();
  loadingEl.innerHTML = `
    <div>
      <p>${UyDosh.escapeHtml(UyDosh.t('profile.noProfileYet', lang))}</p>
      <a class="status-cta" href="${UyDosh.MINI_APP_CREATE_PATH}">${UyDosh.escapeHtml(UyDosh.t('profile.noProfileCta', lang))}</a>
    </div>`;
}

async function boot() {
  UyDosh.applyI18n();
  document.addEventListener('uydosh:langchange', () => {
    UyDosh.applyI18n();
    if (!state.readOnly) state.preferredLanguage = normalizeProfileLang(UyDosh.getLang());
    const refresh = () => state.readOnly ? renderReadOnlyProfile() : render();
    refresh();
    Promise.all([loadUniversities(), loadRegions()]).then(refresh);
  });

  const viewUserId = viewUserIdFromUrl();
  state.readOnly = viewUserId > 0;

  if (!state.readOnly) {
    const sessionReady = await UyDosh.ensureTelegramMiniAppSession();
    if (!sessionReady) {
      state.authError = true;
      loadingEl.classList.add('error');
      loadingEl.textContent = UyDosh.websiteAuthMessage ? UyDosh.websiteAuthMessage() : UyDosh.t('profile.errorAuth');
      UyDosh.mountWebsiteLoginPanel?.(loadingEl);
      return;
    }
    state.userId = UyDosh.getSessionUserId();
    if (!state.userId) {
      state.authError = true;
      loadingEl.classList.add('error');
      loadingEl.textContent = UyDosh.websiteAuthMessage ? UyDosh.websiteAuthMessage() : UyDosh.t('profile.errorAuth');
      if (typeof UyDosh.isInsideTelegramHost === 'function' && !UyDosh.isInsideTelegramHost()) {
        UyDosh.openWebsiteLoginSheet?.();
      } else {
        UyDosh.mountWebsiteLoginPanel?.(loadingEl);
      }
      return;
    }
  } else {
    state.userId = viewUserId;
    if (!embeddedProfile) await UyDosh.ensureTelegramMiniAppSession();
    const viewerId = Number(UyDosh.getSessionUserId());
    state.isSelf = Number.isFinite(viewerId) && viewerId === viewUserId;
    if (!state.isSelf) {
      try {
        const follow = await UyDosh.checkIfFollowing(viewUserId);
        state.following = follow?.isFollowing === true;
      } catch (err) {
        console.error('Failed to load follow state', err);
      }
    }
  }

  await Promise.all([
    loadProfile(),
    loadUniversities(),
    loadRegions(),
    UyDosh.hydratePriceDisplayCurrency?.(),
  ]);

  if (state.noProfile) {
    renderNoProfileState();
    return;
  }

  if (state.loadError) {
    loadingEl.classList.add('error');
    loadingEl.textContent = UyDosh.t('profile.errorLoad');
    return;
  }

  if (state.readOnly) {
    showReadOnlyProfile();
    return;
  }

  if (!aboutMeInputEl) {
    loadingEl.classList.add('error');
    loadingEl.textContent = UyDosh.t('profile.errorLoad');
    return;
  }

  aboutMeInputEl.value = state.aboutMe;
  if (nameInputEl) nameInputEl.value = state.displayName;
  state.tashkentStatus = TASHKENT_STATUSES.includes(state.profile?.tashkent_status)
    ? state.profile.tashkent_status : '';
  tashkentSelect.onchange = () => { state.tashkentStatus = tashkentSelect.value; renderTashkentStatus(); };
  state.zodiac = zodiacSigns.includes(state.profile?.zodiac_sign) ? state.profile.zodiac_sign : '';
  zodiacSelect?.addEventListener('change', () => {
    state.zodiac = zodiacSelect.value;
    renderZodiacRow();
  });
  if (birthYearInputEl) birthYearInputEl.value = intOrEmpty(state.profile?.birth_year);
  if (prefAgeMinInputEl) prefAgeMinInputEl.value = intOrEmpty(state.profile?.pref_age_min ?? 18);
  if (prefAgeMaxInputEl) prefAgeMaxInputEl.value = intOrEmpty(state.profile?.pref_age_max ?? 30);
  if (budgetMinInputEl) budgetMinInputEl.value = intOrEmpty(state.profile?.budget_min ?? 100);
  if (budgetMaxInputEl) budgetMaxInputEl.value = intOrEmpty(state.profile?.budget_max ?? 150);

  loadingEl.hidden = true;
  formRootEl.querySelector('.view-tabs').hidden = settingsMode;
  tabBasicEl.hidden = settingsMode;
  document.getElementById('profile-settings').hidden = !settingsMode;
  formRootEl.hidden = false;
  footerEl.hidden = false;
  bindEvents();
  render();
}

function confirmUnfollow(message) {
  return new Promise((resolve) => {
    const tg = window.Telegram?.WebApp;
    if (typeof tg?.showConfirm === 'function') {
      tg.showConfirm(message, (confirmed) => resolve(!!confirmed));
    } else {
      resolve(window.confirm(message));
    }
  });
}

viewRootEl?.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-follow]');
  if (!button || state.followBusy || state.isSelf) return;
  if (state.following) {
    const lang = UyDosh.getLang();
    const name = String(state.displayName || state.profile?.name || '').trim()
      || UyDosh.t('complaints.anonymous', lang);
    const confirmed = await confirmUnfollow(
      UyDosh.t('account.follows.unfollowConfirm', lang).replace('{name}', name),
    );
    if (!confirmed || state.followBusy) return;
  }
  state.followBusy = true;
  renderReadOnlyProfile();
  try {
    const result = await UyDosh.toggleFollow(state.userId);
    state.following = result?.isFollowing === true;
    UyDosh.haptic?.success?.();
  } catch (err) {
    console.error('Failed to toggle follow', err);
    UyDosh.haptic?.error?.();
  } finally {
    state.followBusy = false;
    renderReadOnlyProfile();
  }
});

boot().catch((err) => {
  console.error('Profile page failed to start', err);
  if (loadingEl) {
    loadingEl.classList.add('error');
    loadingEl.textContent = UyDosh.t('profile.errorLoad');
  }
});

// Login may complete while the profile form underneath the dialog is loading.
document.addEventListener('uydosh:onboarding-saved', () => {
  if (!state.readOnly || state.isSelf) location.reload();
});
