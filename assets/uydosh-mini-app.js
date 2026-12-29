// UyDosh Web — Mini App bootstrap: URL routing helpers, Telegram theme/safe-area
// handling, the mini-app header, and Firebase Analytics wiring.
// Depends on all other uydosh-*.js modules. Load last.

const MINI_APP_FEED_PATH = "/telegram/";
const MINI_APP_CREATE_PATH = "/telegram/create.html";
const MINI_APP_CHATS_PATH = "/telegram/chats.html";
const MINI_APP_HOUSING_PATH = "/telegram/?listingTypeId=0";
const MINI_APP_COMMUNITY_PATH = "/telegram/account.html";
const MINI_APP_HOSTELS_PATH = "/telegram/hostels.html";
const MINI_APP_HOSTEL_CREATE_PATH = "/telegram/hostel-create.html";
const MINI_APP_ADMIN_PATH = "/telegram/admin.html";

let miniAppToastTimer = null;
let miniAppToastHideTimer = null;

function ensureMiniAppToast() {
  let toast = document.getElementById("uydosh-app-toast");
  if (toast) return toast;

  const style = document.createElement("style");
  style.textContent = `
    .uydosh-app-toast { position: fixed; z-index: 500; top: calc(var(--uydosh-tg-inset-top, var(--tg-content-safe-area-inset-top, 0px)) + 12px); left: 50%; width: min(calc(100% - 32px), 520px); box-sizing: border-box; padding: 12px 16px; border: 1px solid transparent; border-radius: 14px; color: #fff; font-size: 14px; font-weight: 700; line-height: 1.35; text-align: center; box-shadow: 0 12px 30px rgba(0, 0, 0, .3); opacity: 0; pointer-events: none; transform: translate(-50%, -10px); transition: opacity .18s ease, transform .18s ease; }
    .uydosh-app-toast.is-visible { opacity: 1; transform: translate(-50%, 0); }
    .uydosh-app-toast--success { background: #166534; border-color: #4ade80; color: #f0fdf4; }
    .uydosh-app-toast--error { background: #7f1d1d; border-color: #f87171; color: #fef2f2; }
    .uydosh-app-toast--warning { background: #713f12; border-color: #facc15; color: #fefce8; }
  `;
  document.head.append(style);
  toast = document.createElement("div");
  toast.id = "uydosh-app-toast";
  toast.className = "uydosh-app-toast";
  toast.hidden = true;
  document.body.append(toast);
  return toast;
}

function hideMiniAppToast() {
  const toast = document.getElementById("uydosh-app-toast");
  window.clearTimeout(miniAppToastTimer);
  window.clearTimeout(miniAppToastHideTimer);
  if (!toast) return;
  toast.classList.remove("is-visible");
  miniAppToastHideTimer = window.setTimeout(() => { toast.hidden = true; }, 180);
}

function showMiniAppToast(message, tone = "success", { duration = 3500 } = {}) {
  const text = String(message || "").trim();
  if (!text) return hideMiniAppToast();
  const toast = ensureMiniAppToast();
  const variant = ["success", "error", "warning"].includes(tone) ? tone : "success";
  window.clearTimeout(miniAppToastTimer);
  window.clearTimeout(miniAppToastHideTimer);
  toast.className = `uydosh-app-toast uydosh-app-toast--${variant}`;
  toast.setAttribute("role", variant === "success" ? "status" : "alert");
  toast.textContent = text;
  toast.hidden = false;
  requestAnimationFrame(() => toast.classList.add("is-visible"));
  miniAppToastTimer = window.setTimeout(hideMiniAppToast, duration);
}

/** True when this page is running inside Telegram, not merely in a browser. */
function isInsideTelegramHost() {
  try {
    const tg = window.Telegram?.WebApp;
    if (tg?.initData && String(tg.initData).length > 0) return true;
    if (tg?.platform && tg.platform !== "unknown") return true;
  } catch {
    /* ignore */
  }
  return false;
}

function isTelegramRoute() {
  try {
    const path = location.pathname || "";
    if (/\/telegram\.html$/i.test(path)) return true;
    if (/\/telegram(?:\/|$)/i.test(path)) return true;
  } catch {
    /* ignore */
  }
  return false;
}

/** Feed URL for the current surface: Mini App stays on /telegram/, the website uses the homepage. */
function appFeedPath() {
  if (isInsideTelegramHost() || isTelegramRoute()) return MINI_APP_FEED_PATH;
  return "/index.html";
}

/** True inside Telegram Mini App, on the website app shell, or on `?mini=1` / /telegram/. */
function isMiniApp() {
  if (isMiniAppPage()) return true;
  return isInsideTelegramHost();
}

/**
 * @param {object} [options]
 * @param {string} [options.backTo] Same-origin path (e.g. a favorites/my-listings
 *   deep link) the Mini App's Telegram header BackButton should return to instead
 *   of the feed — see `miniAppBackTargetFromUrl`/listing.html's BackButton handler.
 * @param {string} [options.view] When `'3d'`, listing.html auto-opens the fullscreen
 *   3D room scan viewer once the listing loads (see maybeAutoOpenRoomScanFullscreen
 *   in listing-detail-roomscan.js) — set by redirectFromMiniAppStartParam for a
 *   `listing_{id}_3d` share link (see buildListing3dShareUrl).
 * @param {string} [options.group] When `'requests'`, listing.html scrolls to the
 *   group join-request panel (owner inbox / applicant CTA).
 * @param {string|number} [options.rate] Housing listing id to open on the
 *   group shortlist, with the rating sheet when the viewer has not voted.
 */
function listingPageUrl(id, options = {}) {
  const lid = String(id ?? "").trim();
  if (!lid) return MINI_APP_FEED_PATH;
  const rate = String(options.rate ?? "").trim();
  if (isMiniApp()) {
    const params = new URLSearchParams({ id: lid, mini: "1" });
    if (!isInsideTelegramHost() && !isTelegramRoute()) params.set("from", "web");
    if (options.backTo) params.set("back", options.backTo);
    if (options.view) params.set("view", options.view);
    if (options.group) params.set("group", options.group);
    if (rate) params.set("rate", rate);
    return `/listing.html?${params.toString()}${rate ? "#group-shortlist" : ""}`;
  }
  return `/listing/${encodeURIComponent(lid)}`;
}

/**
 * Reads the `?back=` deep-link param set by `listingPageUrl` (mine/favorites
 * rows in telegram-account.js) and validates it's a safe same-site path before
 * handing it to the Telegram header BackButton handler — guards against an
 * open-redirect via a crafted `back=` value (e.g. `//evil.com`).
 */
function miniAppBackTargetFromUrl() {
  let back = "";
  try {
    back = new URLSearchParams(location.search).get("back") || "";
  } catch {
    /* ignore */
  }
  return back.startsWith("/") && !back.startsWith("//")
    ? back
    : appFeedPath();
}

function feedPageUrl() {
  return isMiniApp() ? appFeedPath() : "listings.html";
}

function createPageUrl() {
  return MINI_APP_CREATE_PATH;
}

function profilePageUrl(userId, options = {}) {
  const params = new URLSearchParams();
  const id = Number(userId);
  if (Number.isFinite(id) && id > 0) params.set("user", String(id));
  if (options.backTo) params.set("back", options.backTo);
  const query = params.toString();
  return query ? `${MINI_APP_PROFILE_PATH}?${query}` : MINI_APP_PROFILE_PATH;
}

function chatPageUrl(id, options = {}) {
  const cid = String(id ?? "").trim();
  if (!cid) return MINI_APP_GROUPS_PATH;
  const params = new URLSearchParams({ id: cid, mini: "1" });
  if (options.backTo) params.set("back", options.backTo);
  return `/telegram/chat.html?${params.toString()}`;
}

// Telegram's dark theme is not one color. Some accounts use the classic
// blue-black (`#17212b`), others pure black (`#000000`). Copying `bg_color`
// made the same phone flip between those when the user switched accounts.
// The mini app always paints its own surface; light/dark still follows the
// in-app toggle, then Telegram's color scheme.
const MINI_APP_CHROME = { dark: "#061525", light: "#f6f7fb" };

function miniAppColorScheme(tg) {
  try {
    const manual = typeof getManualTheme === "function" ? getManualTheme() : null;
    if (manual === "light" || manual === "dark") return manual;
  } catch {
    /* ignore */
  }
  return tg?.colorScheme === "light" ? "light" : "dark";
}

function paintMiniAppChrome(tg, scheme) {
  const color = MINI_APP_CHROME[scheme] || MINI_APP_CHROME.dark;
  for (const method of ["setBackgroundColor", "setHeaderColor", "setBottomBarColor"]) {
    try {
      tg?.[method]?.(color);
    } catch {
      /* Older clients reject a custom chrome color. */
    }
  }
}

function applyTelegramTheme(tg) {
  const root = document.documentElement;
  root.style.removeProperty("--tg-bg");
  root.style.removeProperty("--tg-fg");
  root.style.removeProperty("--tg-muted");
  root.style.removeProperty("--tg-card");
  root.style.removeProperty("--tg-btn");
  const scheme = miniAppColorScheme(tg);
  if (typeof applyManualThemeVars === "function") {
    applyManualThemeVars(scheme);
  } else {
    root.style.setProperty("--bg", MINI_APP_CHROME[scheme] || MINI_APP_CHROME.dark);
  }
  paintMiniAppChrome(tg, scheme);
}

/** Swaps the mini-app header's skyline photo to the light variant when the
 * app's UI theme (see currentUiTheme() in uydosh-map-pins.js) is 'light' —
 * kept in sync on manual toggle + Telegram theme changes via the
 * 'uydosh:themechange' event (dispatched by both). */
function applyHeaderBgTheme() {
  // `currentUiTheme` belongs to the optional map bundle. The shared chrome
  // also runs on pages that do not load maps, so retain the already-applied
  // default header treatment when that bundle is absent instead of aborting
  // page initialization.
  if (typeof currentUiTheme !== "function") return;
  document.documentElement.classList.toggle(
    "mini-app-header-light",
    currentUiTheme() === "light",
  );
}

function applyOptionalMapTheme() {
  if (typeof applyStoredManualTheme === "function") {
    applyStoredManualTheme();
  }
  applyHeaderBgTheme();
}
if (typeof document !== "undefined") {
  document.addEventListener("uydosh:themechange", applyHeaderBgTheme);
}

// The auth response marks only the request that created the profile.
// Don't block feed loading or persist any answers outside the profile.
const TASHKENT_STATUSES = ["local", "other_region", "relocated", "planning"];

function mountBirthYearWheel(options, labelId, initialYear, isBusy = () => false) {
  const latest = new Date().getFullYear() - 16;
  const frame = document.createElement("div");
  frame.className = "welcome-year-frame";
  const wheel = document.createElement("div");
  wheel.className = "welcome-year-wheel";
  wheel.tabIndex = 0;
  wheel.setAttribute("role", "spinbutton");
  wheel.setAttribute("aria-labelledby", labelId);
  wheel.setAttribute("aria-valuemin", "1900");
  wheel.setAttribute("aria-valuemax", latest);
  for (let year = latest; year >= 1900; year--) {
    const row = document.createElement("div");
    row.textContent = year;
    row.dataset.year = year;
    row.setAttribute("aria-hidden", "true");
    wheel.append(row);
  }
  frame.append(wheel);
  options.append(frame);
  let selected = initialYear >= 1900 && initialYear <= latest ? Number(initialYear) : latest - 4;
  const height = () => wheel.firstElementChild.offsetHeight;
  const clamp = year => Math.max(1900, Math.min(latest, year));
  function highlight(year) {
    wheel.children[latest - selected].classList.remove("is-current");
    selected = year;
    wheel.children[latest - year].classList.add("is-current");
    wheel.setAttribute("aria-valuenow", year);
  }
  function syncYear() {
    if (!height() || isBusy()) return;
    const year = clamp(latest - Math.round(wheel.scrollTop / height()));
    if (year === selected) return;
    highlight(year);
    UyDosh.haptic?.selection?.();
  }
  function moveTo(year) {
    if (isBusy()) return;
    wheel.scrollTop = (latest - clamp(year)) * height();
    syncYear();
  }
  highlight(selected);
  // The first step can render before showModal(), when rows have no height.
  if (height()) wheel.scrollTop = (latest - selected) * height();
  else requestAnimationFrame(() => { if (wheel.isConnected) moveTo(selected); });
  wheel.addEventListener("scroll", syncYear, { passive: true });
  wheel.onclick = event => {
    const row = event.target.closest("[data-year]");
    if (row) moveTo(Number(row.dataset.year));
  };
  wheel.onkeydown = event => {
    const targets = { ArrowUp: selected + 1, ArrowDown: selected - 1,
      PageUp: selected + 10, PageDown: selected - 10, Home: latest, End: 1900 };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    moveTo(targets[event.key]);
  };
  return () => {
    syncYear();
    moveTo(selected);
    return selected;
  };
}

function missingWelcomeFields(profile) {
  const fields = ["acquisition_source", "gender", "birth_year", "is_student", "employed", "tashkent_status"]
    .filter(key => profile[key] == null && !(key === "is_student" && profile.university_id != null));
  if (needsOriginRegion(profile)) fields.push("region_id");
  return fields;
}

function needsOriginRegion(profile) {
  // Region 1 is Tashkent city. Tashkent Region is a separate option.
  return profile.tashkent_status === "other_region" && !(Number(profile.region_id) > 1);
}

// Temporary design preview. Set to false to restore server-gated onboarding.
const PROFILE_ONBOARDING_PREVIEW = false;
let welcomePreviewShown = false;
const welcomeCheckedUsers = new Set();
const welcomeCheckKey = userId => `uydosh_profile_welcome_checked_${userId}`;

// sessionStorage follows a Mini App launch across page navigations. Skipped
// answers remain missing, but never interrupt the same launch a second time.
function automaticWelcomeChecked(userId) {
  try { if (sessionStorage.getItem(welcomeCheckKey(userId)) === "1") return true; } catch { /* storage unavailable */ }
  return welcomeCheckedUsers.has(userId);
}
function markAutomaticWelcomeChecked(userId) {
  welcomeCheckedUsers.add(userId);
  try { sessionStorage.setItem(welcomeCheckKey(userId), "1"); } catch { /* storage unavailable */ }
}

async function checkRequestedOnboarding() {
  if (PROFILE_ONBOARDING_PREVIEW || !await ensureTelegramMiniAppSession()) return;
  const userId = getSessionUserId();
  if (!userId || document.querySelector(".profile-welcome[open]")) return;
  const { request } = await fetchJsonAuth("/users/me/claim-profile-onboarding", { method: "POST" });
  if (userId !== getSessionUserId()) return;
  if (request && Number(request.user_id) === userId) {
    // Preserve the existing explicitly requested admin replay.
    await showProfileOnboarding(userId, request, true);
    return;
  }
  if (automaticWelcomeChecked(userId) || document.querySelector(".profile-welcome[open]")) return;
  const profile = await fetchProfile(userId, { fresh: true });
  if (!profile || Number(profile.user_id) !== userId || userId !== getSessionUserId() ||
      automaticWelcomeChecked(userId) || document.querySelector(".profile-welcome[open]")) return;
  if (!missingWelcomeFields(profile).length) {
    markAutomaticWelcomeChecked(userId);
    return;
  }
  await showProfileOnboarding(userId, profile);
}

async function showProfileOnboarding(userId, initial, replay = false) {
  const preview = PROFILE_ONBOARDING_PREVIEW && isMiniApp();
  if (preview) {
    if (welcomePreviewShown) return;
    welcomePreviewShown = true;
    initial = {};
  }
  if (!initial || (!preview && userId !== getSessionUserId()) || document.querySelector(".profile-welcome[open]")) return;
  if (!preview && !replay && automaticWelcomeChecked(userId)) return;
  const fields = missingWelcomeFields(replay ? {} : initial);
  if (!fields.length) {
    if (!preview) markAutomaticWelcomeChecked(userId);
    return;
  }
  const dialog = document.createElement("dialog");
  dialog.className = "profile-welcome";
  dialog.setAttribute("aria-labelledby", "welcome-title");
  const tr = key => escapeHtml(t(key));
  const titles = {
    acquisition_source: "welcome.source",
    gender: "welcome.gender", birth_year: "profile.looking.birthYear",
    is_student: "profile.studentQuestion", employed: "welcome.employed",
    tashkent_status: "profile.tashkent.question", region_id: "welcome.region",
  };
  let index = 0;
  let saving = false;
  let changed = false;
  const finish = () => {
    dialog.close();
    dialog.remove();
    if (changed) {
      document.querySelectorAll("[data-profile-menu-badge]").forEach(el => { el.hidden = true; });
      document.dispatchEvent(new CustomEvent("uydosh:onboarding-saved"));
    }
  };
  dialog.oncancel = event => {
    event.preventDefault();
    if (!saving) finish();
  };
  function busy(value) {
    saving = value;
    dialog.querySelectorAll("button,select,input").forEach(el => { el.disabled = value; });
    dialog.setAttribute("aria-busy", String(value));
  }
  async function advance(value) {
    if (saving) return;
    busy(true);
    try {
      const field = fields[index];
      if (!preview && userId !== getSessionUserId()) return finish();
      if (!preview && value != null) {
        await updateProfile(userId, { [field]: value });
        changed = true;
      }
      if (field === "tashkent_status" && needsOriginRegion({ ...initial, tashkent_status: value })) {
        fields.push("region_id");
      }
      index++;
      // Telegram birth sync runs asynchronously on login.
      if (!preview && !replay && fields[index] === "birth_year") {
        const fresh = await fetchProfile(userId, { fresh: true }).catch(() => null);
        if (fresh?.birth_year != null) index++;
      }
      if (index >= fields.length || (!preview && userId !== getSessionUserId())) return finish();
      busy(false);
      render();
    } catch {
      dialog.querySelector("[role=alert]").textContent = t("profile.errorSave");
      busy(false);
    }
  }
  function render() {
    const key = fields[index];
    dialog.innerHTML = `
      <div class="welcome-meta"><span>UyDosh · ${index + 1} / ${fields.length}</span><button type="button" class="welcome-skip">${tr("welcome.skip")}</button></div>
      <progress max="${fields.length}" value="${index + 1}"></progress>
      <h2 id="welcome-title" tabindex="-1">${tr(titles[key])}</h2>
      <p>${tr("welcome.hint")}</p>
      <div class="welcome-options"></div>
      <div role="alert"></div>`;
    const options = dialog.querySelector(".welcome-options");
    const button = (label, action, icon = "") => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      btn.onclick = action;
      if (icon) {
        btn.className = "welcome-icon-choice";
        btn.insertAdjacentHTML(icon === "chevronRight" ? "beforeend" : "afterbegin", UyDosh.iconChrome(icon));
      }
      options.append(btn);
      return btn;
    };
    dialog.querySelector(".welcome-skip").onclick = () => advance();
    if (key === "birth_year") {
      const readYear = mountBirthYearWheel(options, "welcome-title", initial.birth_year ?? null, () => saving);
      button(t("welcome.next"), () => advance(readYear()), "chevronRight");
    } else if (key === "acquisition_source") {
      const sourceIcons = {
        threads: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z"/></svg>',
        instagram: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><defs><linearGradient id="welcome-instagram-grad" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#f58529"/><stop offset=".45" stop-color="#dd2a7b"/><stop offset="1" stop-color="#8134af"/></linearGradient></defs><path fill="url(#welcome-instagram-grad)" d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg>',
        other: UyDosh.iconChrome("globe"),
      };
      for (const source of ["threads", "instagram", "other"]) {
        const choice = button(t("welcome.source." + source), () => advance(source));
        choice.className = "welcome-source-choice welcome-source-" + source;
        choice.insertAdjacentHTML("afterbegin", sourceIcons[source]);
      }
    } else if (key === "gender") {
      for (const [value, label, symbol] of [
        [1, "profile.genderMale", '<circle cx="9" cy="15" r="6"/><path d="M13.3 10.7 21 3m-7 0h7v7"/>'],
        [2, "profile.genderFemale", '<circle cx="12" cy="8.5" r="6"/><path d="M12 14.5V22m-4-3.5h8"/>'],
      ]) {
        const choice = button(t(label), () => advance(value));
        choice.className = value === 1 ? "welcome-male" : "welcome-female";
        choice.insertAdjacentHTML("afterbegin", `<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbol}</svg>`);
      }
    } else if (key === "region_id") {
      const select = document.createElement("select");
      select.setAttribute("aria-labelledby", "welcome-title");
      select.add(new Option(t("profile.regionPlaceholder"), ""));
      select.disabled = true;
      options.append(select);
      const next = button(t("welcome.next"), () => advance(Number(select.value)), "chevronRight");
      next.disabled = true;
      select.onchange = () => { next.disabled = !select.value; };
      const lang = getLang();
      fetchRegionsAll(lang).then(({ regions }) => {
        if (!options.isConnected) return;
        const choices = regions.filter(r => Number(r.id) > 1)
          .map(r => new Option(localizedShort(r, lang), r.id))
          .sort((a, b) => a.text.localeCompare(b.text, lang));
        if (!choices.length) throw new Error("No regions");
        select.append(...choices);
        select.disabled = false;
      }).catch(() => {
        if (!options.isConnected) return;
        options.replaceChildren();
        button(t("welcome.retryRegions"), render);
      });
    } else if (key === "tashkent_status") {
      for (const status of TASHKENT_STATUSES) {
        button(t("profile.tashkent." + status), () => advance(status));
      }
    } else {
      button(t("profile.studentYes"), () => advance(true),
        key === "is_student" ? "graduationCap" : "briefcase");
      button(t("profile.studentNo"), () => advance(false), "xCircle");
    }
    dialog.querySelector("h2").focus();
  }
  document.body.append(dialog);
  render();
  dialog.showModal();
  if (!preview) {
    markAutomaticWelcomeChecked(userId);
    dismissProfileNudge();
  }
  if (fields[0] === "birth_year") {
    busy(true);
    const fresh = await fetchProfile(userId, { fresh: true }).catch(() => null);
    busy(false);
    if (fresh?.birth_year != null) await advance();
  }
}

/**
 * "Add your university" nudge banner (feed page only — see `maybeShowProfileNudge`).
 * Dismissed permanently on this device either via its own close button or by
 * completing a save on the profile page itself (see telegram-profile.js),
 * since `user_profiles.university_id` alone can't distinguish "never asked"
 * from "answered — not a student" (both are `null`).
 */
const PROFILE_NUDGE_DISMISSED_KEY = "uydosh_profile_nudge_dismissed";
const PROFILE_NUDGE_STYLE_ID = "uydosh-profile-nudge-styles";

function isProfileNudgeDismissed() {
  try {
    return localStorage.getItem(PROFILE_NUDGE_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

function dismissProfileNudge() {
  try {
    localStorage.setItem(PROFILE_NUDGE_DISMISSED_KEY, "1");
  } catch {
    /* ignore */
  }
  document.querySelector(".profile-nudge")?.remove();
}

function ensureProfileNudgeStyles() {
  if (document.getElementById(PROFILE_NUDGE_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = PROFILE_NUDGE_STYLE_ID;
  style.textContent = `
    .profile-nudge {
      display: flex;
      align-items: center;
      gap: 10px;
      /* Horizontal margin (not the padding-based .content-gutter helper) so this
         card's own border/background sits at the same inset as sibling cards like
         .filters — .content-gutter only nudges an element's *inner* content in,
         which left this card's outer edge flush with .wrap's tighter padding. */
      margin: 10px var(--content-gutter-offset, 6px) 4px;
      padding: 11px 12px;
      border: 1px solid var(--stroke, rgba(127, 127, 127, 0.35));
      border-radius: 14px;
      background: color-mix(in srgb, var(--brand2, #e11d2e) 10%, transparent);
    }
    .profile-nudge-icon {
      flex-shrink: 0;
      display: inline-flex;
      color: var(--brand2, #e11d2e);
    }
    .profile-nudge-icon svg { width: 22px; height: 22px; display: block; }
    .profile-nudge-text {
      flex: 1;
      min-width: 0;
      font-size: 13px;
      font-weight: 600;
      line-height: 1.35;
      color: var(--fg);
    }
    .profile-nudge-cta {
      flex-shrink: 0;
      appearance: none;
      border: 0;
      border-radius: 999px;
      padding: 8px 14px;
      background: var(--brand2, #e11d2e);
      color: #fff;
      font-weight: 700;
      font-size: 12px;
      text-decoration: none;
      white-space: nowrap;
    }
    @media (max-width: 375px) {
      .profile-nudge { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 6px 8px; }
      .profile-nudge-text { overflow-wrap: anywhere; }
      .profile-nudge-cta { grid-column: 2; justify-self: start; }
      .profile-nudge-close { grid-column: 3; grid-row: 1; }
    }
    .profile-nudge-close {
      flex-shrink: 0;
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--muted);
      width: 22px;
      height: 22px;
      padding: 0;
      cursor: pointer;
      font-size: 16px;
      line-height: 1;
    }
  `;
  document.head.appendChild(style);
}

function profileNudgeHtml() {
  return `
    <div class="profile-nudge" data-profile-nudge>
      <span class="profile-nudge-icon" aria-hidden="true">${UyDosh.iconChrome("graduationCap")}</span>
      <span class="profile-nudge-text" data-i18n="profile.nudgeText"></span>
      <a class="profile-nudge-cta" href="${MINI_APP_PROFILE_PATH}" data-i18n="profile.nudgeCta"></a>
      <button type="button" class="profile-nudge-close" data-profile-nudge-close data-i18n-aria-label="profile.nudgeDismiss" aria-label="${escapeHtml(t("profile.nudgeDismiss", getLang()))}">×</button>
    </div>`;
}

/**
 * Best-effort, non-blocking "add your university" nudge shown once per page
 * load on the feed when the signed-in user's profile is missing a
 * university (see `PROFILE_NUDGE_DISMISSED_KEY` for the suppression rule).
 * Silently no-ops on any auth/network failure — this must never block or
 * break the page it's called from.
 */
async function maybeShowProfileNudge(anchorEl) {
  if (!isMiniApp() || isProfileNudgeDismissed()) return;
  const anchor =
    anchorEl || document.querySelector("header.uydosh-mini-app-header");
  if (!anchor || anchor.parentElement?.querySelector(".profile-nudge")) return;
  try {
    const sessionReady = await ensureTelegramMiniAppSession();
    if (!sessionReady) return;
    const userId = getSessionUserId();
    if (!userId) return;
    const profile = await fetchProfile(userId);
    if (profile?.university_id != null || profile?.is_student === false) return;
    if (isProfileNudgeDismissed()) return; // re-check: user may have dismissed while this was in flight
    ensureProfileNudgeStyles();
    anchor.insertAdjacentHTML("afterend", profileNudgeHtml());
    const banner = anchor.parentElement?.querySelector(".profile-nudge");
    if (!banner) return;
    applyI18n(banner);
    banner
      .querySelector("[data-profile-nudge-close]")
      ?.addEventListener("click", dismissProfileNudge);
  } catch (err) {
    console.warn("[UyDosh] profile nudge skipped", err);
  }
}

/**
 * `user_profiles` columns the Telegram profile page (telegram-profile.js)
 * can fill in today — used only to decide whether the account-menu "Profile"
 * green dot (below) should show, not tied to that page's own field list.
 */
const PROFILE_COMPLETENESS_FIELDS = [
  "university_id",
  "employed",
  "wakeup_time",
  "sleep_time",
  "cleanliness",
  "noise_level",
  "sociability",
  "guests_allowed",
  "smoking_preference",
  "alcohol_preference",
  "cooking_habits",
  "pets_preference",
];

/** True when every field the profile page can edit is still unset. */
function isProfileEmpty(profile) {
  if (!profile) return true;
  return PROFILE_COMPLETENESS_FIELDS.every((key) => profile[key] == null);
}

/**
 * True only when every field the profile page can edit has been filled in —
 * used to decide whether to nudge a viewer to finish their profile even when
 * they've already filled in some fields (e.g. the listing compatibility
 * tile's "complete profile" CTA, shown for any gap, not just a fully empty
 * profile).
 */
function isProfileFullyPopulated(profile) {
  if (!profile) return false;
  return PROFILE_COMPLETENESS_FIELDS.every((key) => profile[key] != null);
}

/** Hides the green "profile not populated" dot on every account menu on the page. */
function hideProfileMenuBadge() {
  document.querySelectorAll("[data-profile-menu-badge]").forEach((el) => {
    el.hidden = true;
  });
}

function hideJoinRequestNavBadge() {
  document
    .querySelectorAll("[data-nav-join-badge], [data-join-request-menu-badge]")
    .forEach((el) => {
      el.hidden = true;
    });
}

function listingLooksGroupForming(listing) {
  const typeId = Number(listing?.listing_type_id ?? listing?.listing_type?.id);
  const code = listing?.listing_type?.code;
  return typeId === 3 || code === "group_forming";
}

/**
 * Green blinking dot on the header hamburger (and a matching dot on
 * "My listings" in the drawer) when the signed-in owner has pending
 * group join requests. Fire-and-forget from initTelegramMiniApp; never
 * blocks the page.
 */
async function maybeShowJoinRequestNavBadge() {
  if (!isMiniApp()) return;
  try {
    const sessionReady = await ensureTelegramMiniAppSession();
    if (!sessionReady) return;
    const payload = await fetchMyTelegramMiniAppListings();
    const listings = Array.isArray(payload?.listings) ? payload.listings : [];
    let total = 0;
    const hasServerCount = listings.some(
      (row) => row?.pending_join_request_count != null,
    );
    if (hasServerCount) {
      total = listings.reduce(
        (sum, row) => sum + (Number(row.pending_join_request_count) || 0),
        0,
      );
    } else {
      const groupListings = listings
        .filter(listingLooksGroupForming)
        .slice(0, 10);
      const counts = await Promise.all(
        groupListings.map(async (row) => {
          try {
            const result = await fetchListingGroupJoinRequests(row.id);
            const rows = result?.data ?? result?.requests ?? result;
            return Array.isArray(rows) ? rows.length : 0;
          } catch {
            return 0;
          }
        }),
      );
      total = counts.reduce((sum, n) => sum + n, 0);
    }
    if (total <= 0) {
      hideJoinRequestNavBadge();
      return;
    }
    const label = (typeof t === "function" ? t : UyDosh.t)(
      "nav.joinRequestsPending",
    );
    document.querySelectorAll("[data-nav-join-badge]").forEach((el) => {
      el.hidden = false;
    });
    document.querySelectorAll("[data-nav-drawer-trigger]").forEach((el) => {
      el.setAttribute("aria-label", label);
    });
    document
      .querySelectorAll("[data-join-request-menu-badge]")
      .forEach((el) => {
        el.hidden = false;
      });
  } catch (err) {
    console.warn("[UyDosh] join-request nav badge skipped", err);
  }
}

/**
 * Best-effort, non-blocking green dot on the header account menu's "Profile"
 * item, shown whenever the signed-in user hasn't filled in anything on their
 * profile yet. Runs on every mini-app page (see initTelegramMiniApp) since
 * the account menu itself appears in every page header. Silently no-ops on
 * any auth/network failure — this must never block or break the page it's
 * called from.
 */
async function maybeShowProfileMenuBadge() {
  if (!isMiniApp()) return;
  try {
    const sessionReady = await ensureTelegramMiniAppSession();
    if (!sessionReady) return;
    const userId = getSessionUserId();
    if (!userId) return;
    let profile = null;
    try {
      profile = await fetchProfile(userId);
    } catch (err) {
      if (err?.status !== 404) throw err; // 404 = no profile row yet, i.e. definitely empty
    }
    if (!isProfileEmpty(profile)) return;
    document.querySelectorAll("[data-profile-menu-badge]").forEach((el) => {
      el.hidden = false;
    });
  } catch (err) {
    console.warn("[UyDosh] profile menu badge skipped", err);
  }
}

const MINI_APP_SAFE_AREA_STYLE_ID = "uydosh-mini-app-safe-area-v2";
const MINI_APP_ZOOM_GUARD_STYLE_ID = "uydosh-mini-app-zoom-guard";
// Max gap (ms) between two touchend events for the second one to count as a
// double-tap for `preventMiniAppDoubleTapZoom`'s purposes — long enough to
// cover a deliberate-but-quick double-tap, short enough to never eat two
// genuinely separate taps (e.g. tapping two different buttons in a hurry).
const MINI_APP_DOUBLE_TAP_WINDOW_MS = 350;
const TELEGRAM_MOBILE_PLATFORMS = new Set(["ios", "android", "android_x"]);
const TELEGRAM_DESKTOP_PLATFORMS = new Set([
  "tdesktop",
  "macos",
  "unigram",
  "weba",
  "webk",
]);
/** Minimum space below Telegram mobile header chrome (Close + title bar). */
const TELEGRAM_MOBILE_HEADER_MIN_TOP = 72;
/** Minimum left inset so brand/logo clears the floating Close control. */
const TELEGRAM_MOBILE_HEADER_MIN_LEFT = 100;
/** Minimum right inset so lang switcher clears Telegram menu controls. */
const TELEGRAM_MOBILE_HEADER_MIN_RIGHT = 60;

function normalizeTelegramPlatform(tg) {
  return String(tg?.platform || "unknown").toLowerCase();
}

/** True when the Mini App runs inside Telegram iOS/Android. */
function isTelegramMobile(tg = window.Telegram?.WebApp) {
  return TELEGRAM_MOBILE_PLATFORMS.has(normalizeTelegramPlatform(tg));
}

/** True when the Mini App runs inside Telegram Desktop or Web. */
function isTelegramDesktop(tg = window.Telegram?.WebApp) {
  return TELEGRAM_DESKTOP_PLATFORMS.has(normalizeTelegramPlatform(tg));
}

function applyTelegramPlatformClass(tg) {
  const root = document.documentElement;
  root.classList.remove("mini-app-mobile", "mini-app-desktop");
  if (!tg) return;
  if (isTelegramMobile(tg)) {
    root.classList.add("mini-app-mobile");
  } else if (isTelegramDesktop(tg)) {
    root.classList.add("mini-app-desktop");
  }
}

/** Sum device + Telegram UI insets (see core.telegram.org/bots/webapps). */
function sumTelegramInsets(device = {}, content = {}) {
  return {
    top: (Number(device.top) || 0) + (Number(content.top) || 0),
    right: (Number(device.right) || 0) + (Number(content.right) || 0),
    bottom: (Number(device.bottom) || 0) + (Number(content.bottom) || 0),
    left: (Number(device.left) || 0) + (Number(content.left) || 0),
  };
}

function applyTelegramSafeAreaInsets(tg) {
  const root = document.documentElement;
  const device = tg?.safeAreaInset ?? {};
  const content = tg?.contentSafeAreaInset ?? {};
  const insets = sumTelegramInsets(device, content);
  // Sum device + content insets (Telegram docs); content-only top under-reports on mobile.
  let top = insets.top || 0;
  let right = insets.right || 0;
  const bottom = insets.bottom || 0;
  let left = insets.left || 0;
  if (tg && isTelegramMobile(tg)) {
    top = Math.max(top, TELEGRAM_MOBILE_HEADER_MIN_TOP);
    left = Math.max(left, TELEGRAM_MOBILE_HEADER_MIN_LEFT);
    right = Math.max(right, TELEGRAM_MOBILE_HEADER_MIN_RIGHT);
  }
  applyTelegramPlatformClass(tg);
  root.style.setProperty("--uydosh-tg-inset-top", `${top}px`);
  root.style.setProperty("--uydosh-tg-sticky-top", `${top}px`);
  root.style.setProperty("--uydosh-tg-filters-sticky-top", `${top}px`);
  root.style.setProperty("--uydosh-tg-inset-right", `${right}px`);
  root.style.setProperty("--uydosh-tg-inset-bottom", `${bottom}px`);
  root.style.setProperty("--uydosh-tg-inset-left", `${left}px`);
}

function parseMiniAppHeaderOptions(el) {
  const options = {};
  const subtitle = el?.getAttribute("data-uydosh-header-subtitle");
  if (subtitle) options.subtitleKey = subtitle;
  if (el?.getAttribute("data-uydosh-header-brand-link") === "false") {
    options.brandLink = false;
  }
  const iconSrc = el?.getAttribute("data-uydosh-header-icon");
  if (iconSrc) options.iconSrc = iconSrc;
  return options;
}

const MINI_APP_ACCOUNT_PATH = "/telegram/account.html";
const MINI_APP_GROUPS_PATH = "/telegram/account.html?tab=groups";
const MINI_APP_FAVORITES_PATH = "/telegram/account.html?tab=favorites";
const MINI_APP_PROFILE_PATH = "/telegram/profile.html";
const MINI_APP_PRIVACY_PATH = "/privacy-policy.html";
const MINI_APP_TERMS_PATH = "/terms-of-service.html";
const MINI_APP_DELETE_ACCOUNT_PATH = "/delete-account.html";
const MINI_APP_CONTACT_HREF = "mailto:uydoshtech@gmail.com";
// Native-app download links — App Store (production iOS) plus the same
// App Store / APK CTAs as the public landing page (index.html). Surfaced
// here since Mini App users otherwise have no way to find them without
// leaving Telegram to visit the website.
const MINI_APP_APP_STORE_HREF =
  "https://apps.apple.com/uz/app/uydosh/id6767800712";
const MINI_APP_ANDROID_APK_HREF =
  "https://github.com/uydoshtech/uydoshtech.github.io/releases/latest/download/app-release.apk";

const SESSION_AVATAR_KEY = "uydosh_session_avatar";

function storedWebsiteAvatarUrl() {
  try {
    return sessionStorage.getItem(SESSION_AVATAR_KEY) || "";
  } catch {
    return "";
  }
}

function setWebsiteAvatarUrl(url) {
  const next = typeof url === "string" ? url.trim() : "";
  try {
    if (next) sessionStorage.setItem(SESSION_AVATAR_KEY, next);
    else sessionStorage.removeItem(SESSION_AVATAR_KEY);
  } catch {
    /* ignore */
  }
  syncHeaderAvatar();
  persistWebsiteSession();
}

function resolvedAvatarUrl(url) {
  const raw = typeof url === "string" ? url.trim() : "";
  if (!raw) return "";
  return typeof UyDosh.photoUrl === "function" ? UyDosh.photoUrl(raw) : raw;
}

/** Telegram profile photo, or the signed-in website profile photo. */
function accountMenuAvatarUrl() {
  try {
    const telegramPhoto = window.Telegram?.WebApp?.initDataUnsafe?.user?.photo_url || "";
    if (telegramPhoto) return telegramPhoto;
  } catch {
    /* ignore */
  }
  return resolvedAvatarUrl(storedWebsiteAvatarUrl());
}

function syncHeaderAvatar() {
  const avatarUrl = accountMenuAvatarUrl();
  for (const avatar of document.querySelectorAll(".account-menu-avatar, .nav-drawer-avatar")) {
    const imgClass = avatar.classList.contains("nav-drawer-avatar")
      ? "nav-drawer-avatar-img"
      : "account-menu-avatar-img";
    avatar.classList.toggle("has-avatar", Boolean(avatarUrl));
    const current = avatar.querySelector("img");
    if (!avatarUrl) {
      current?.remove();
      if (!avatar.querySelector("svg")) avatar.insertAdjacentHTML("afterbegin", UyDosh.iconChrome("person"));
      continue;
    }
    if (current) {
      if (current.getAttribute("src") !== avatarUrl) current.setAttribute("src", avatarUrl);
      continue;
    }
    avatar.querySelector("svg")?.remove();
    avatar.insertAdjacentHTML(
      "afterbegin",
      `<img class="${imgClass}" src="${escapeHtml(avatarUrl)}" alt="" referrerpolicy="no-referrer" onerror="this.parentElement.classList.remove('has-avatar');this.remove();" />`,
    );
  }
}

async function refreshWebsiteHeaderAvatar() {
  if (isInsideTelegramHost()) return;
  if (typeof getSessionToken !== "function" || !getSessionToken()) return;
  try {
    if (typeof ensureTelegramMiniAppSession === "function") await ensureTelegramMiniAppSession();
    let userId = typeof getSessionUserId === "function" ? getSessionUserId() : null;
    if (!userId && typeof fetchJsonAuth === "function") {
      const me = await fetchJsonAuth("/users/me");
      if (me?.id != null) {
        if (typeof setSessionUserId === "function") setSessionUserId(me.id);
        userId = me.id;
        persistWebsiteSession();
      }
    }
    if (!userId || typeof fetchProfile !== "function") {
      syncHeaderAvatar();
      return;
    }
    const profile = await fetchProfile(userId);
    const avatar = profile?.avatar_url || profile?.telegram_avatar_url || storedWebsiteAvatarUrl();
    if (avatar) setWebsiteAvatarUrl(avatar);
    else syncHeaderAvatar();
  } catch (err) {
    if (err?.status === 401 && !isInsideTelegramHost()) {
      clearWebsiteSession();
      mountWebsiteSignIn();
      return;
    }
    if (err?.status !== 404) console.warn("[UyDosh] header avatar skipped", err);
    syncHeaderAvatar();
  }
}

/** Telegram display name ("First Last", falling back to "@username") of the current Mini App user, for the nav drawer's own profile header — empty outside Telegram. */
function accountMenuDisplayName() {
  try {
    const user = window.Telegram?.WebApp?.initDataUnsafe?.user;
    if (!user) return "";
    const fullName = [user.first_name, user.last_name]
      .filter(Boolean)
      .join(" ")
      .trim();
    if (fullName) return fullName;
    return user.username ? `@${user.username}` : "";
  } catch {
    return "";
  }
}

/** One drawer row that reveals its links when the chevron is tapped. */
function navDrawerSectionHtml(id, labelKey, iconName, itemsHtml) {
  return `
    <button
      type="button"
      class="nav-drawer-more-toggle"
      data-nav-drawer-section-toggle
      aria-expanded="false"
      aria-controls="${id}"
    >
      ${UyDosh.iconChrome(iconName)}<span data-i18n="${labelKey}"></span>
      <span class="nav-drawer-more-chevron" aria-hidden="true">${UyDosh.iconChrome("chevronDown")}</span>
    </button>
    <div class="nav-drawer-more-panel" id="${id}" data-nav-drawer-section-panel hidden>
      ${itemsHtml}
    </div>`;
}

/**
 * Account shortcuts for the nav drawer. Housing and the install links live
 * in collapsed sections (see navDrawerHtml) so the closed menu stays short.
 * Badge and theme-toggle elements are still found by the existing
 * querySelectorAll binders.
 */
function accountShortcutItemsHtml() {
  const housingItems = `
    <a role="menuitem" href="${MINI_APP_CREATE_PATH}">${UyDosh.iconChrome("plus")}<span data-i18n="create.postListing"></span></a>
    <a role="menuitem" href="${MINI_APP_HOSTELS_PATH}">${UyDosh.iconChrome("house")}<span data-i18n="mini.Hostels">Хостелы</span></a>
    <a role="menuitem" href="${MINI_APP_HOSTEL_CREATE_PATH}" data-admin-hostel-create hidden>${UyDosh.iconChrome("plus")}<span data-i18n="mini.AddHostel">Добавить хостел</span></a>
    <a role="menuitem" href="${MINI_APP_ACCOUNT_PATH}?tab=mine">${UyDosh.iconChrome("house")}<span data-i18n="account.tabs.mine"></span></a>
    <a role="menuitem" href="${MINI_APP_GROUPS_PATH}" data-join-request-menu-item>
      ${UyDosh.iconChrome("users")}<span data-i18n="account.tabs.groups"></span>
      <span class="account-menu-badge" data-join-request-menu-badge hidden aria-hidden="true"></span>
    </a>
    <a role="menuitem" href="${MINI_APP_FAVORITES_PATH}">${UyDosh.iconChrome("heartOutline")}<span data-i18n="account.tabs.favorites"></span></a>`;
  return `
    ${navDrawerSectionHtml("nav-drawer-housing-panel", "nav.section.housing", "house", housingItems)}
    <a role="menuitem" href="${MINI_APP_PROFILE_PATH}" data-profile-menu-item>
      ${UyDosh.iconChrome("graduationCap")}<span data-i18n="profile.menuLabel"></span>
      <span class="account-menu-badge" data-profile-menu-badge hidden aria-hidden="true"></span>
    </a>
    <a role="menuitem" href="${MINI_APP_PROFILE_PATH}?settings=1">
      ${UyDosh.iconChrome("globe")}<span data-i18n="profile.group.settings"></span>
    </a>
    <div class="account-menu-divider" role="separator"></div>
    <button type="button" class="account-menu-theme" role="menuitem" data-uydosh-theme-toggle>
      <span data-theme-toggle-icon aria-hidden="true"></span>
      <span data-theme-toggle-label></span>
    </button>`;
}

/**
 * Avatar shown at the right of the Mini App header — replaces the public
 * site's language switcher here since the bot already sets the Mini App's
 * language via `?lang=` (see initTelegramMiniApp). Links straight to the
 * user's own profile page (the same shortcuts it used to open in a dropdown —
 * Post/My listings/Favorites/Profile/theme — already live one tap away in
 * the hamburger nav drawer, see navDrawerHtml(), so this avatar no longer
 * needs to duplicate them behind its own dropdown).
 */
function accountMenuHtml() {
  const avatarUrl = accountMenuAvatarUrl();
  const avatarInner = avatarUrl
    ? `<img class="account-menu-avatar-img" src="${escapeHtml(avatarUrl)}" alt="" referrerpolicy="no-referrer" onerror="this.parentElement.classList.remove('has-avatar');this.remove();" />`
    : UyDosh.iconChrome("person");
  return `
    <a
      class="account-menu-trigger"
      href="${MINI_APP_PROFILE_PATH}"
      data-i18n="profile.menuLabel"
      data-i18n-attr="aria-label"
    >
      <span class="account-menu-avatar has-profile-halo${avatarUrl ? " has-avatar" : ""}" aria-hidden="true">${avatarInner}</span>
      <span class="account-menu-edit-badge" aria-hidden="true">${UyDosh.iconPencil()}</span>
    </a>`;
}

/**
 * Hamburger trigger shown at the left of the Mini App header (before the
 * brand logo) — bare icon (no circular chrome), separate from the avatar
 * link on the right (see accountMenuHtml(), which just navigates straight to
 * the profile page). Opens the full-height nav drawer (see navDrawerHtml()),
 * which holds the account shortcuts plus the app-level links.
 */
function navMenuHtml() {
  return `
    <div class="nav-menu">
      <button
        type="button"
        class="nav-menu-trigger"
        aria-haspopup="dialog"
        aria-expanded="false"
        data-nav-drawer-trigger
        data-i18n="nav.menuLabel"
        data-i18n-attr="aria-label"
      >
        <span class="nav-menu-icon" aria-hidden="true">${UyDosh.iconChrome("menu")}</span>
        <span class="nav-menu-join-badge" data-nav-join-badge hidden aria-hidden="true"></span>
      </button>
    </div>`;
}

/**
 * Left slide-out drawer opened by the hamburger trigger above — mounted once
 * on `document.body` (not inside the header) so it renders as a true
 * full-viewport overlay regardless of the header's own position/overflow.
 * Holds the account shortcuts (see accountShortcutItemsHtml()). Housing,
 * the native app downloads, and the legal links each sit behind a chevron
 * so the closed drawer stays a short list.
 */
function navDrawerHtml() {
  const avatarUrl = accountMenuAvatarUrl();
  const avatarInner = avatarUrl
    ? `<img class="nav-drawer-avatar-img" src="${escapeHtml(avatarUrl)}" alt="" referrerpolicy="no-referrer" onerror="this.parentElement.classList.remove('has-avatar');this.remove();" />`
    : UyDosh.iconChrome("person");
  const displayName = accountMenuDisplayName();
  return `
    <div class="nav-drawer-backdrop" data-nav-drawer-backdrop hidden aria-hidden="true">
      <div class="nav-drawer" role="dialog" aria-modal="true" data-i18n="nav.menuLabel" data-i18n-attr="aria-label">
        <div class="nav-drawer-header">
          <a class="nav-drawer-user" role="menuitem" href="${MINI_APP_PROFILE_PATH}">
            <span class="nav-drawer-avatar${avatarUrl ? " has-avatar" : ""}" aria-hidden="true">${avatarInner}</span>
            ${displayName ? `<strong class="nav-drawer-username">${escapeHtml(displayName)}</strong>` : ""}
          </a>
        </div>
        <div class="nav-drawer-body" role="menu">
          ${accountShortcutItemsHtml()}
          <div data-admin-drawer hidden>
            <div class="account-menu-divider" role="separator"></div>
            ${navDrawerSectionHtml(
              "nav-drawer-admin-panel",
              "nav.admin",
              "shield",
              `<a role="menuitem" href="/telegram/admin-events.html">${UyDosh.iconChrome("sparkles")}<span data-i18n="tabbar.events"></span></a>
              <a role="menuitem" href="/telegram/admin.html#admin-stats">${UyDosh.iconChrome("chart")}<span data-i18n="mini.Stats"></span></a>
              <a role="menuitem" href="/telegram/admin-users.html">${UyDosh.iconChrome("person")}<span data-i18n="nav.adminUserList"></span></a>
              <a role="menuitem" href="/telegram/admin-locations.html" data-admin-only hidden>${UyDosh.iconChrome("mapPin")}<span data-i18n="nav.adminLocations"></span></a>`,
            )}
          </div>
          <div class="account-menu-divider" role="separator"></div>
          ${navDrawerSectionHtml(
            "nav-drawer-app-panel",
            "nav.section.app",
            "sparkles",
            `<a role="menuitem" href="${MINI_APP_APP_STORE_HREF}" target="_blank" rel="noopener noreferrer" data-get-app-app-store>${UyDosh.iconChrome("apple")}<span data-i18n="nav.appStore"></span></a>
            <a role="menuitem" href="${MINI_APP_ANDROID_APK_HREF}" download="uydosh.apk" data-get-app-android-apk>${UyDosh.iconChrome("android")}<span data-i18n="nav.androidApk"></span></a>`,
          )}
          <div class="account-menu-divider" role="separator"></div>
          ${navDrawerSectionHtml(
            "nav-drawer-more-panel",
            "nav.more",
            "moreHorizontal",
            `<a role="menuitem" href="${MINI_APP_PRIVACY_PATH}">${UyDosh.iconChrome("shield")}<span data-i18n="nav.privacy"></span></a>
            <a role="menuitem" href="${MINI_APP_TERMS_PATH}">${UyDosh.iconChrome("fileText")}<span data-i18n="nav.terms"></span></a>
            <a role="menuitem" href="${MINI_APP_CONTACT_HREF}">${UyDosh.iconChrome("mail")}<span data-i18n="nav.contact"></span></a>
            <div class="account-menu-divider" role="separator"></div>
            <a role="menuitem" href="${MINI_APP_DELETE_ACCOUNT_PATH}" class="account-menu-item-danger">${UyDosh.iconChrome("trash")}<span data-i18n="nav.delete"></span></a>`,
          )}
        </div>
        <div class="nav-drawer-build">${window.UYDOSH_BUILD?.id ? `Build ${escapeHtml(String(window.UYDOSH_BUILD.id))}` : `<span data-i18n="build.local"></span>`}</div>
      </div>
    </div>`;
}

/** Mirrors the drawer's own transition duration below (used for the close fallback timer). */
const NAV_DRAWER_TRANSITION_MS = 220;

function openNavDrawer() {
  const backdrop = document.querySelector("[data-nav-drawer-backdrop]");
  if (!backdrop) return;
  backdrop.hidden = false;
  backdrop.setAttribute("aria-hidden", "false");
  // Force layout before adding the open class so the browser registers the
  // collapsed starting state and animates towards it instead of snapping.
  backdrop.getBoundingClientRect();
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => backdrop.classList.add("is-open"));
  for (const trigger of document.querySelectorAll(
    "[data-nav-drawer-trigger]",
  )) {
    trigger.setAttribute("aria-expanded", "true");
  }
}

function closeNavDrawer() {
  const backdrop = document.querySelector("[data-nav-drawer-backdrop]");
  if (!backdrop || backdrop.hidden) return;
  backdrop.classList.remove("is-open");
  document.body.style.overflow = "";
  // Keep the drawer rendered (but not interactive) until the closing
  // transition finishes, then hide it — animating `display` directly isn't possible.
  window.setTimeout(() => {
    if (!backdrop.classList.contains("is-open")) {
      backdrop.hidden = true;
      backdrop.setAttribute("aria-hidden", "true");
      // Sections always reopen collapsed.
      collapseNavDrawerSections(backdrop);
    }
  }, NAV_DRAWER_TRANSITION_MS);
  for (const trigger of document.querySelectorAll(
    "[data-nav-drawer-trigger]",
  )) {
    trigger.setAttribute("aria-expanded", "false");
  }
}

/** Collapses every chevron section so the drawer reopens as a short list. */
function collapseNavDrawerSections(backdrop) {
  for (const toggle of backdrop.querySelectorAll("[data-nav-drawer-section-toggle]")) {
    toggle.setAttribute("aria-expanded", "false");
    const panel = backdrop.querySelector(`#${toggle.getAttribute("aria-controls")}`);
    if (panel) panel.hidden = true;
  }
}

/** Lazily creates (once per page) and wires up the nav drawer + its hamburger trigger(s). */
function ensureNavDrawerMounted() {
  let backdrop = document.querySelector("[data-nav-drawer-backdrop]");
  if (!backdrop) {
    const holder = document.createElement("div");
    holder.innerHTML = navDrawerHtml();
    backdrop = holder.firstElementChild;
    document.body.appendChild(backdrop);
    applyI18n(backdrop);
    initThemeToggle();
  }
  for (const trigger of document.querySelectorAll(
    "[data-nav-drawer-trigger]",
  )) {
    if (trigger.dataset.bound) continue;
    trigger.dataset.bound = "1";
    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      openNavDrawer();
    });
  }
  if (backdrop.dataset.bound) return;
  backdrop.dataset.bound = "1";
  // No dedicated close button — tapping the backdrop or Escape (below) are
  // the only ways out, same as tapping outside the account-menu dropdown.
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) closeNavDrawer();
  });
  // A section chevron expands its own panel in place and must not close the drawer.
  backdrop.addEventListener("click", (e) => {
    const toggle = e.target.closest("[data-nav-drawer-section-toggle]");
    if (!toggle || !backdrop.contains(toggle)) return;
    e.stopPropagation();
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    const panel = backdrop.querySelector(`#${toggle.getAttribute("aria-controls")}`);
    if (panel) panel.hidden = expanded;
  });
  // Nav items (`<a>`) close the drawer implicitly by navigating away; button
  // items (e.g. the theme toggle) don't navigate, so close explicitly. The
  // App Store / APK links are `<a>`s too, but `target="_blank"` / `download`
  // means this page never navigates away, so they need the same explicit
  // close as a button — plus a one-off analytics ping.
  backdrop.querySelector(".nav-drawer")?.addEventListener("click", (e) => {
    if (e.target.closest("[data-get-app-app-store]")) {
      logMiniAppEvent("get_app_tap", { platform: "ios" });
    } else if (e.target.closest("[data-get-app-android-apk]")) {
      logMiniAppEvent("get_app_tap", { platform: "android" });
    }
    if (
      e.target.closest(
        "button:not([data-nav-drawer-section-toggle]), [data-get-app-app-store], [data-get-app-android-apk]",
      )
    ) {
      closeNavDrawer();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && backdrop.classList.contains("is-open"))
      closeNavDrawer();
  });
}

/** Shared Telegram mini-app header markup (nav menu + brand + account menu slots). */
function miniAppHeaderHtml(options = {}) {
  const {
    subtitleKey = "brand.tagline",
    brandLink = true,
    iconSrc = "/images/uydosh-logo.svg?v=20260715-1",
  } = options;
  const brandContent =
    `<img src="${escapeHtml(iconSrc)}" width="44" height="44" alt="UyDosh" />` +
    `<div><strong><span class="brand-uy">Uy</span><span class="brand-dosh">Dosh</span></strong><span class="brand-tagline" data-i18n="${escapeHtml(subtitleKey)}"></span></div>`;
  const brand = brandLink
    ? `<a class="brand" href="${appFeedPath()}" data-mini-app-home>${brandContent}</a>`
    : `<div class="brand">${brandContent}</div>`;
  return `${navMenuHtml()}${brand}<div class="header-actions">${accountMenuHtml()}</div>`;
}

/** Inject the shared mini-app header into a <header> or mount element. */
function mountMiniAppHeader(target, options = {}) {
  const header =
    target?.tagName === "HEADER" ? target : target?.closest?.("header");
  if (!header) return null;
  header.innerHTML = miniAppHeaderHtml(options);
  header.classList.add("uydosh-mini-app-header");
  header.dataset.uydoshHeaderMounted = "1";
  applyI18n(header);
  initThemeToggle();
  ensureNavDrawerMounted();
  syncMobileHeaderLayout();
  return header;
}

function mountAllMiniAppHeaders() {
  for (const el of document.querySelectorAll("[data-uydosh-mini-app-header]")) {
    if (el.dataset.uydoshHeaderMounted === "1") continue;
    mountMiniAppHeader(el, parseMiniAppHeaderOptions(el));
  }
}

const MINI_APP_TABBAR_STYLE_ID = "uydosh-mini-app-tabbar-styles";

function shouldMountMiniAppTabbar() {
  if (!isMiniApp()) return false;
  const path = location.pathname || "";
  if (/listing\.html/i.test(path)) return false;
  if (/chat\.html/i.test(path)) return false;
  if (/\/admin-user-activity\.html$/i.test(path)) return false;
  if (/\/event\.html/i.test(path)) return false;
  if (/hostel-create\.html/i.test(path)) return false;
  if (/profile\.html/i.test(path)) return false;
  if (/concierge\.html/i.test(path)) return false;
  if (/delete-account/i.test(path)) return false;
  if (path === "/" || /\/index\.html$/i.test(path)) return true;
  return /\/telegram(\/|$)/i.test(path) || /telegram\.html$/i.test(path);
}

function miniAppTabbarActiveId() {
  const path = location.pathname || "";
  const params = new URLSearchParams(location.search);
  if (/chats\.html/i.test(path)) return "messages";
  if (/create\.html/i.test(path)) return "create";
  if (/account\.html/i.test(path)) return "community";
  if (/\/events\.html/i.test(path)) return "events";
  if (/\/telegram\/?$/i.test(path) || /\/telegram\/index\.html$/i.test(path))
    return "housing";
  if (path === "/" || /\/index\.html$/i.test(path)) return "housing";
  return "";
}

function ensureMiniAppTabbarStyles() {
  if (document.getElementById(MINI_APP_TABBAR_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = MINI_APP_TABBAR_STYLE_ID;
  style.textContent = `
    html.mini-app-has-tabbar {
      --uydosh-tabbar-height: 58px;
      --uydosh-fixed-footer-height: calc(var(--uydosh-tabbar-height) + 8px);
    }
    html.mini-app-has-tabbar .fab-create { display: none !important; }
    html.mini-app-has-tabbar .scroll-top-btn {
      bottom: calc(var(--uydosh-tabbar-height) + 78px + max(env(safe-area-inset-bottom, 0px), var(--uydosh-tg-inset-bottom, 0px)));
    }
    .mini-app-tabbar {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 40;
      height: calc(var(--uydosh-tabbar-height) + max(env(safe-area-inset-bottom, 0px), var(--uydosh-tg-inset-bottom, 0px)));
      padding-bottom: max(env(safe-area-inset-bottom, 0px), var(--uydosh-tg-inset-bottom, 0px));
      background: #0b1a2b;
    }
    html.mini-app-header-light .mini-app-tabbar { background: #e8eef6; }
    .mini-app-tabbar-items {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      height: var(--uydosh-tabbar-height);
      align-items: center;
      padding: 0 6px;
    }
    .mini-app-tab {
      appearance: none;
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      padding: 6px 4px;
      color: rgba(255, 255, 255, 0.88);
      text-decoration: none;
      font-size: 11px;
      font-weight: 600;
      line-height: 1.1;
      min-width: 0;
    }
    .mini-app-tab > span:not(.mini-app-tab-badge) { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    @media (max-width: 390px) {
      .mini-app-tabbar-items { grid-template-columns: 1fr 1fr 1fr 1.35fr 1fr; }
      .mini-app-tab { padding-inline: 1px; }
    }
    .mini-app-tab svg { width: 22px; height: 22px; display: block; }
    .mini-app-tab.is-active { color: #38bdf8; }
    html.mini-app-header-light .mini-app-tab { color: rgba(15, 23, 42, 0.72); }
    html.mini-app-header-light .mini-app-tab.is-active { color: #0284c7; }
    .mini-app-tab-badge {
      position: absolute;
      top: 4px;
      margin-left: 16px;
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      border-radius: 999px;
      background: #ef4444;
      color: #fff;
      font-size: 10px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .mini-app-tab-badge[hidden] { display: none !important; }
  `;
  document.head.appendChild(style);
}

function miniAppTabbarHtml(activeId) {
  const item = (id, href, icon, labelKey) => {
    const active = id === activeId ? " is-active" : "";
    const badge =
      id === "messages"
        ? '<span class="mini-app-tab-badge" data-tabbar-unread hidden></span>'
        : "";
    return `<a class="mini-app-tab${active}" href="${href}" data-tabbar-id="${id}">${badge}${UyDosh.iconChrome(icon)}<span data-i18n="${labelKey}"></span></a>`;
  };
  return `
    <nav class="mini-app-tabbar" aria-label="Main" data-i18n-aria-label="mini.MainNavigation">
      <div class="mini-app-tabbar-items">
        ${item("housing", `${appFeedPath()}?listingTypeId=0`, "house", "tabbar.housing")}
        ${item("events", "/telegram/events.html", "sparkles", "tabbar.events")}
        ${item("community", MINI_APP_COMMUNITY_PATH, "users", "tabbar.community")}
        ${item("messages", MINI_APP_CHATS_PATH, "chatBubbles", "tabbar.messages")}
        ${item("create", MINI_APP_CREATE_PATH, "plus", "tabbar.create")}
      </div>
    </nav>`;
}

// Do not compete with the first feed request. Map and error paths have a timeout.
function afterFeedPaint(fn) {
  if (!window.uydoshFeedPage || window.uydoshFeedPainted) return fn();
  const run = () => {
    clearTimeout(timer);
    window.removeEventListener("uydosh:feed-painted", run);
    fn();
  };
  const timer = setTimeout(run, 1800);
  window.addEventListener("uydosh:feed-painted", run, { once: true });
}

function mountMiniAppTabbar() {
  if (!shouldMountMiniAppTabbar()) return null;
  if (!document.documentElement.dataset.uydoshTabbarUnreadBound) {
    document.documentElement.dataset.uydoshTabbarUnreadBound = "1";
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshMiniAppTabbarUnread();
    });
  }
  const existing = document.querySelector(".mini-app-tabbar");
  if (existing) {
    ensureMiniAppTabbarStyles();
    document.documentElement.classList.add("mini-app-has-tabbar");
    if (existing.dataset.staticTabbar !== undefined) {
      existing.outerHTML = miniAppTabbarHtml(miniAppTabbarActiveId());
      const hydrated = document.querySelector(".mini-app-tabbar");
      applyI18n(hydrated);
      if (typeof hydrateIcons === "function") hydrateIcons(hydrated);
      refreshMiniAppTabbarUnread();
      return hydrated;
    }
    return existing;
  }
  ensureMiniAppTabbarStyles();
  document.documentElement.classList.add("mini-app-has-tabbar");
  document.body.insertAdjacentHTML(
    "beforeend",
    miniAppTabbarHtml(miniAppTabbarActiveId()),
  );
  const bar = document.querySelector(".mini-app-tabbar");
  applyI18n(bar);
  if (typeof hydrateIcons === "function") hydrateIcons(bar);
  afterFeedPaint(refreshMiniAppTabbarUnread);
  return bar;
}

/** Reveals staff-only operational shortcuts after the Mini App session resolves. */
async function revealAdminHostelTools() {
  try {
    if (!(await ensureTelegramMiniAppSession())) return;
    const staff = typeof isModerationStaff === "function" ? isModerationStaff() : isAdmin();
    if (!staff) return;
    document.querySelectorAll("[data-admin-hostel-create]").forEach((el) => {
      el.hidden = !isAdmin();
    });
    document.querySelectorAll("[data-admin-drawer]").forEach((el) => {
      el.hidden = false;
    });
    document.querySelectorAll("[data-admin-only]").forEach((el) => {
      el.hidden = !isAdmin();
    });
  } catch {
    /* The menu remains safely hidden for unauthenticated users. */
  }
}

async function refreshMiniAppTabbarUnread() {
  const badge = document.querySelector("[data-tabbar-unread]");
  const unreadFn =
    typeof fetchUnreadMessageCount === "function" ? fetchUnreadMessageCount : null;
  const invitesFn =
    typeof UyDosh?.fetchPendingLandlordInvites === "function"
      ? UyDosh.fetchPendingLandlordInvites
      : null;
  if (!badge || (!unreadFn && !invitesFn)) return;
  try {
    const sessionReady = await ensureTelegramMiniAppSession();
    if (!sessionReady) return;
    const [unreadResult, invitesResult] = await Promise.all([
      unreadFn ? unreadFn().catch(() => null) : null,
      invitesFn ? invitesFn().catch(() => null) : null,
    ]);
    let count = 0;
    let known = false;
    if (unreadResult) {
      known = true;
      count +=
        Number(unreadResult?.data?.unread_count ?? unreadResult?.unread_count) || 0;
    }
    if (Array.isArray(invitesResult?.data)) {
      known = true;
      count += invitesResult.data.length;
    }
    if (!known) return;
    if (count > 0) {
      badge.hidden = false;
      badge.textContent = count > 99 ? "99+" : String(count);
    } else {
      badge.hidden = true;
      badge.textContent = "";
    }
  } catch {
    /* ignore */
  }
}

/** Keep brand + account menu in one header row on phone (undo legacy relocation). */
function syncMobileHeaderLayout() {
  if (!isTelegramMobile()) return;
  const header = document.querySelector("header");
  if (!header) return;
  header.removeAttribute("hidden");
  for (const row of document.querySelectorAll(".mobile-lang-row")) {
    const menu = row.querySelector(".account-menu");
    if (menu && !header.querySelector(".account-menu")) {
      const nav = header.querySelector("nav");
      (nav || header).appendChild(menu);
    }
    row.remove();
  }
  const orphanMenu = document.querySelector(
    ".feed-sticky > .account-menu, .wrap > .account-menu",
  );
  if (orphanMenu && !header.contains(orphanMenu)) {
    const nav = header.querySelector("nav");
    (nav || header).appendChild(orphanMenu);
  }
}

/**
 * Stops Telegram's in-app WebView from zooming in on a double-tap anywhere
 * in the mini app (reported as happening when tapping outside a focused
 * control) — called once from `initTelegramMiniApp`. Three layers, because
 * no single one is reliable across every WebView Telegram embeds:
 *
 * 1. `touch-action: manipulation` on `html.mini-app`(+`body`) — the CSS-level
 *    way to disable double-tap-to-zoom while still allowing normal
 *    scrolling/panning.
 * 2. A `gesturestart` listener — stops pinch-zoom specifically, which
 *    `touch-action` doesn't cover on older WebKit.
 * 3. A manual `touchend`-timestamp double-tap guard (the classic "FastClick"
 *    technique) — the layer that actually matters: iOS Safari (and every
 *    WKWebView built on it, including Telegram's) has ignored
 *    `user-scalable=no`/`maximum-scale` viewport hints for accessibility
 *    since iOS 10, and `touch-action` only covers whatever DOM the tap
 *    directly lands on — not reliable everywhere, e.g. right after a
 *    control loses focus. Suppressing the second tap's default action
 *    directly, independent of viewport/touch-action support, is what
 *    actually stops the zoom, including on form controls. Keeping the page
 *    scale fixed takes priority over WebKit's text-selection shortcut.
 */
function preventMiniAppDoubleTapZoom() {
  let style = document.getElementById(MINI_APP_ZOOM_GUARD_STYLE_ID);
  if (!style) {
    style = document.createElement("style");
    style.id = MINI_APP_ZOOM_GUARD_STYLE_ID;
    style.textContent = `
      html.mini-app, html.mini-app body {
        touch-action: manipulation;
      }
    `;
    document.head.appendChild(style);
  }
  if (window.__uydoshMiniAppZoomGuardBound) return;
  window.__uydoshMiniAppZoomGuardBound = true;

  document.addEventListener("gesturestart", (event) => event.preventDefault());

  let lastTouchEnd = 0;
  document.addEventListener(
    "touchend",
    (event) => {
      const now = Date.now();
      if (now - lastTouchEnd <= MINI_APP_DOUBLE_TAP_WINDOW_MS) {
        event.preventDefault();
      }
      lastTouchEnd = now;
    },
    { passive: false },
  );
}

const MINI_APP_BACK_SWIPE_EDGE_PX = 28;
const MINI_APP_BACK_SWIPE_COMMIT_RATIO = 0.2;
const MINI_APP_BACK_SWIPE_FLICK_PX = 48;
const MINI_APP_BACK_SWIPE_FLICK_VELOCITY = 0.55;

function miniAppBackSwipeShouldComplete(horizontal, vertical, elapsed, width) {
  if (horizontal <= 0) return false;
  if (vertical > Math.max(72, horizontal * 0.85)) return false;
  if (horizontal >= Math.max(width, 1) * MINI_APP_BACK_SWIPE_COMMIT_RATIO) return true;
  const velocity = horizontal / Math.max(elapsed, 1);
  return horizontal >= MINI_APP_BACK_SWIPE_FLICK_PX && velocity >= MINI_APP_BACK_SWIPE_FLICK_VELOCITY;
}

function isPlainCreateTab() {
  const path = location.pathname || "";
  if (!/\/telegram\/create\.html$/i.test(path)) return false;
  const params = new URLSearchParams(location.search);
  if (params.get("type") === "group_forming") return false;
  const editId = Number(params.get("id"));
  return !(Number.isFinite(editId) && editId > 0);
}

function isMiniAppRootRoute() {
  const path = location.pathname || "";
  if (/\/telegram\/account\.html$/i.test(path)) {
    return !new URLSearchParams(location.search).get("back");
  }
  return (
    /\/telegram\/?$/i.test(path) ||
    /\/telegram\/index\.html$/i.test(path) ||
    isPlainCreateTab() ||
    /\/telegram\/(?:admin|chats|events)\.html$/i.test(path)
  );
}

/**
 * iPhone-style back navigation for nested Mini App screens. It begins only
 * from the left edge, so normal horizontal gestures within maps, carousels,
 * filters, and form controls remain untouched. Releasing after about a fifth
 * of the screen, or a short flick, goes back.
 */
/**
 * Telegram keeps the header BackButton in whatever state the previous page
 * left it. A fresh load hides it in `initTelegramMiniApp`, then nested pages
 * show it. Re-apply the right visibility whenever a screen is shown again,
 * including a back-forward cache restore.
 */
let miniAppBackButtonHandler = null;

function captureMiniAppBackButtonHandler() {
  const back = window.Telegram?.WebApp?.BackButton;
  if (!back || back.__uydoshBackCapture || typeof back.onClick !== "function") return;
  const originalOnClick = back.onClick.bind(back);
  const originalOffClick = typeof back.offClick === "function" ? back.offClick.bind(back) : null;
  back.onClick = (handler) => {
    if (typeof handler === "function") miniAppBackButtonHandler = handler;
    return originalOnClick(handler);
  };
  if (originalOffClick) {
    back.offClick = (handler) => {
      if (typeof handler !== "function" || miniAppBackButtonHandler === handler) {
        miniAppBackButtonHandler = null;
      }
      return originalOffClick(handler);
    };
  }
  back.__uydoshBackCapture = true;
}

function navigateMiniAppBackFromSwipe() {
  const before = location.href;
  if (typeof miniAppBackButtonHandler === "function") {
    miniAppBackButtonHandler();
  } else {
    fireMiniAppHapticProfile("light");
    location.href = miniAppBackTargetFromUrl();
  }
  // Overlay closes and wizard steps stay on this page. Put the screen back
  // if the back action did not navigate away.
  window.setTimeout(() => {
    if (location.href === before) resetMiniAppBackSwipe();
  }, 400);
}

function syncMiniAppBackButton() {
  const tg = window.Telegram?.WebApp;
  if (!tg?.BackButton || !isMiniApp()) return;
  const path = location.pathname || "";
  if (/\/telegram\/create\.html$/i.test(path)) {
    if (typeof updateTelegramBackButton === "function") {
      try {
        updateTelegramBackButton();
      } catch {
        /* The wizard is not ready yet. */
      }
      return;
    }
  }
  // Root tabs keep Telegram's Close control. Every nested screen shows Back.
  try {
    if (isMiniAppRootRoute()) tg.BackButton.hide();
    else tg.BackButton.show();
  } catch {
    /* ignore */
  }
}

function bindMiniAppBackButtonSync() {
  if (window.__uydoshBackButtonSyncBound) return;
  window.__uydoshBackButtonSyncBound = true;
  const resync = () => {
    syncMiniAppBackButton();
    // Some Telegram WebViews reapply header chrome just after the page is
    // shown (same delay hostel pages use to reassert BackButton.show).
    setTimeout(syncMiniAppBackButton, 200);
    setTimeout(syncMiniAppBackButton, 600);
  };
  window.addEventListener("pageshow", resync);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") resync();
  });
}

function resetMiniAppBackSwipe() {
  const layer = document.body;
  if (!layer) return;
  layer.style.transition = "";
  layer.style.transform = "";
  document.documentElement.classList.remove("is-back-swiping");
}

function moveMiniAppBackSwipe(offset, animate) {
  const layer = document.body;
  if (!layer) return;
  const distance = Math.max(0, Math.min(offset, window.innerWidth));
  layer.style.transition = animate
    ? "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)"
    : "none";
  if (distance > 0) {
    document.documentElement.classList.add("is-back-swiping");
    layer.style.transform = `translate3d(${distance}px, 0, 0)`;
    return;
  }
  if (!animate) {
    resetMiniAppBackSwipe();
    return;
  }
  layer.style.transform = "translate3d(0, 0, 0)";
  const done = (event) => {
    if (event.propertyName !== "transform") return;
    layer.removeEventListener("transitionend", done);
    resetMiniAppBackSwipe();
  };
  layer.addEventListener("transitionend", done);
}

function bindMiniAppBackSwipe() {
  if (document.documentElement.dataset.uydoshBackSwipeBound) return;
  document.documentElement.dataset.uydoshBackSwipeBound = "1";
  bindMiniAppBackButtonSync();
  window.addEventListener("pageshow", resetMiniAppBackSwipe);

  let startX = 0;
  let startY = 0;
  let startedAt = 0;
  let tracking = false;
  let axis = "";
  let offset = 0;
  let opensDrawer = false;

  const finishBackSwipe = () => {
    const layer = document.body;
    const width = window.innerWidth;
    layer.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
    layer.style.transform = `translate3d(${width}px, 0, 0)`;
    let left = false;
    const go = () => {
      if (left) return;
      left = true;
      // Match the Telegram Back button. `history.back()` restores the previous
      // screen from the back-forward cache, which leaves Back visible on home
      // and desynchronizes the header button from the in-app back targets.
      navigateMiniAppBackFromSwipe();
    };
    layer.addEventListener("transitionend", go, { once: true });
    setTimeout(go, 280);
  };

  document.addEventListener(
    "touchstart",
    (event) => {
      const touch = event.touches[0];
      const drawer = document.querySelector("[data-nav-drawer-backdrop]");
      if (
        !touch ||
        event.touches.length !== 1 ||
        (drawer && !drawer.hidden) ||
        document.body.classList.contains("gallery-fullscreen-open")
      ) {
        tracking = false;
        return;
      }
      tracking = touch.clientX <= MINI_APP_BACK_SWIPE_EDGE_PX;
      opensDrawer = isMiniAppRootRoute();
      axis = "";
      offset = 0;
      startX = touch.clientX;
      startY = touch.clientY;
      startedAt = Date.now();
    },
    { passive: true },
  );

  document.addEventListener(
    "touchmove",
    (event) => {
      if (!tracking) return;
      const touch = event.touches[0];
      if (!touch || event.touches.length !== 1) return;
      const horizontalDistance = touch.clientX - startX;
      const verticalDistance = Math.abs(touch.clientY - startY);
      if (!axis) {
        if (horizontalDistance < 8 && verticalDistance < 8) return;
        if (verticalDistance > horizontalDistance || horizontalDistance <= 0) {
          tracking = false;
          return;
        }
        axis = "h";
      }
      if (event.cancelable) event.preventDefault();
      offset = Math.max(0, horizontalDistance);
      if (!opensDrawer) moveMiniAppBackSwipe(offset, false);
    },
    { passive: false },
  );

  document.addEventListener(
    "touchend",
    (event) => {
      if (!tracking) return;
      tracking = false;
      const touch = event.changedTouches[0];
      const horizontalDistance = touch ? touch.clientX - startX : offset;
      const verticalDistance = touch ? Math.abs(touch.clientY - startY) : 0;
      const completed =
        touch &&
        miniAppBackSwipeShouldComplete(
          horizontalDistance,
          verticalDistance,
          Date.now() - startedAt,
          window.innerWidth,
        );
      axis = "";
      if (!completed) {
        if (!opensDrawer) moveMiniAppBackSwipe(0, offset > 0);
        offset = 0;
        return;
      }
      offset = 0;
      if (opensDrawer) {
        ensureNavDrawerMounted();
        openNavDrawer();
        fireMiniAppHapticProfile("light");
        return;
      }
      finishBackSwipe();
    },
    { passive: true },
  );

  document.addEventListener("touchcancel", () => {
    if (!tracking && offset <= 0) return;
    tracking = false;
    axis = "";
    const dragged = offset > 0;
    offset = 0;
    if (!opensDrawer) moveMiniAppBackSwipe(0, dragged);
  });
}

function ensureMiniAppSafeAreaStyles() {
  let style = document.getElementById(MINI_APP_SAFE_AREA_STYLE_ID);
  if (!style) {
    style = document.createElement("style");
    style.id = MINI_APP_SAFE_AREA_STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = `
    html.mini-app.is-back-swiping {
      background: #02060d;
      overflow: hidden;
    }
    html.mini-app.is-back-swiping body {
      min-height: 100dvh;
      background: var(--bg, #061525);
      box-shadow: -20px 0 40px rgba(0, 0, 0, 0.45);
    }
    html.mini-app {
      --bg: #061525;
      --fg: rgba(255, 255, 255, 0.92);
      --muted: rgba(255, 255, 255, 0.7);
      --card: rgba(255, 255, 255, 0.06);
    }
    html.mini-app .wrap {
      max-width: none;
      margin: 0;
      padding-top: 0;
      padding-bottom: 32px;
      --feed-wrap-gutter: max(5px, env(safe-area-inset-left, 0px));
      padding-left: var(--feed-wrap-gutter);
      padding-right: max(5px, env(safe-area-inset-right, 0px));
      /* Must be declared here (not up on 'html.mini-app') so its
         'var(--feed-wrap-gutter, ...)' resolves against the *runtime* value
         just set above, not the stale 14px default baked into
         telegram-index.css's/telegram-shared.css's ':root' — custom
         properties resolve 'var()' using the value cascaded on the same
         element they're declared on, not the element(s) that read them, so
         declaring this on the 'html' ancestor captured the pre-override
         14px and threw off every '.content-gutter'/'.view-tabs'/grid
         consumer (they ended up ~9px closer to the edge than the header
         and filter ribbon, which compute their own margins inline instead
         of going through this variable). */
      --content-gutter-offset: calc(var(--feed-content-gutter, 25px) - var(--feed-wrap-gutter, max(5px, env(safe-area-inset-left, 0px))));
    }
    html.mini-app:not(.web-browser) .grid,
    html.mini-app.web-browser .grid {
      gap: 20px;
    }
    html.mini-app:not(.web-browser) .grid,
    html.mini-app.web-browser:not(.web-wide) .grid {
      grid-template-columns: 1fr;
    }
    html.mini-app body {
      background: var(--bg);
      /* '--uydosh-fixed-footer-height' lets a page reserve extra room above
         this safe-area padding for its OWN fixed bottom bar (e.g. the create
         wizard's/profile form's footer) — set on ':root' in that page's own
         CSS. Defaults to 0 so pages without one (feed, account, …) are
         unaffected. This rule's selector is deliberately as specific as any
         page-level 'body { padding-bottom: … }' override so it always wins
         the cascade instead of silently discarding it (that used to drop the
         page's fixed-footer reservation entirely, letting content hide
         behind the footer with no way to scroll it into view). */
      padding-bottom: calc(var(--uydosh-fixed-footer-height, 0px) + max(env(safe-area-inset-bottom, 0px), var(--uydosh-tg-inset-bottom, 0px)));
    }
    html.mini-app header {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      flex-wrap: nowrap;
      gap: 12px;
      /* Safe-area inset lives OUTSIDE the bordered box (margin), not inside it (padding),
         so the tile's border wraps only the brand row and never stretches up to
         enclose Telegram's own status bar / native Close button chrome. */
      margin-top: var(--uydosh-tg-inset-top, var(--tg-content-safe-area-inset-top, 0px));
      margin-left: calc(var(--feed-content-gutter, 25px) - var(--feed-wrap-gutter, max(5px, env(safe-area-inset-left, 0px))));
      margin-right: calc(var(--feed-content-gutter, 25px) - max(5px, env(safe-area-inset-right, 0px)));
      padding: 12px 14px;
      min-height: 44px;
      box-sizing: border-box;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 18px;
      /* Header art is a skyline photo, dark by default (dark/blue theme) —
         the gradient keeps brand text/icons legible over it. Light theme
         swaps in a lighter skyline variant below ('mini-app-header-light'),
         kept in sync with currentUiTheme() — see applyHeaderBgTheme().
         'bottom' anchoring means any extra cover-crop (on wide/short header
         boxes) trims sky off the top instead of cutting into the skyline
         itself. */
      background-image: linear-gradient(180deg, rgba(6, 21, 37, 0.32), rgba(6, 21, 37, 0.55)), url('/images/telegram-header-bg.webp');
      background-size: cover;
      /* Not fully bottom-anchored (100%) — that clipped the tops of the
         taller buildings/tower. 80% keeps the skyline low enough to read as
         a "header backdrop" while leaving the rooftops and tower tip clear
         of the top edge on every header width. */
      background-position: center 80%;
      background-repeat: no-repeat;
    }
    html.mini-app-header-light header {
      background-image: linear-gradient(180deg, rgba(6, 21, 37, 0.22), rgba(6, 21, 37, 0.45)), url('/images/telegram-header-bg-light.webp');
    }
    html.mini-app header,
    html.mini-app header .brand strong {
      color: rgba(255, 255, 255, 0.95);
    }
    html.mini-app header .brand span {
      color: rgba(255, 255, 255, 0.72);
    }
    html.mini-app header .brand .brand-uy,
    html.mini-app header .brand .brand-dosh {
      /* '.brand span' (below) forces display:block + 13px on every span
         inside .brand for the tagline — override both back to inline
         text so "Uy"/"Dosh" stay on one line at the title's font size. */
      display: inline;
      font-size: inherit;
    }
    html.mini-app header .brand .brand-uy {
      color: var(--brand, #ff0000);
    }
    html.mini-app header .brand .brand-dosh {
      color: rgba(255, 255, 255, 0.95);
    }
    html.mini-app header .account-menu-avatar {
      border-color: rgba(255, 255, 255, 0.3);
      background: rgba(255, 255, 255, 0.12);
      color: rgba(255, 255, 255, 0.85);
    }
    html.mini-app header .nav-menu-trigger {
      color: rgba(255, 255, 255, 0.85);
    }
    /* Light-theme header (lighter skyline variant, see 'mini-app-header-light'
       above) — "Dosh" and the tagline read better dark here, even though the
       header's photo is still dark-blue-tinted overall. */
    html.mini-app-header-light header .brand img {
      content: url("/images/uydosh-logo-black-u.svg");
    }
    html.mini-app {
      --spinner-logo: url("/images/uydosh-logo.svg?v=20260715-1");
    }
    html.mini-app.mini-app-header-light {
      --spinner-logo: url("/images/uydosh-logo-black-u.svg");
    }
    html.mini-app-header-light header .brand .brand-dosh {
      color: rgba(0, 0, 0, 0.92);
    }
    html.mini-app-header-light header .brand .brand-tagline {
      color: rgba(0, 0, 0, 0.72);
    }
    html.mini-app-header-light header .account-menu-avatar {
      border-color: rgba(0, 0, 0, 0.45);
    }
    html.mini-app-header-light header .nav-menu-trigger {
      color: rgba(0, 0, 0, 0.75);
    }
    html.mini-app-desktop header {
      margin-top: var(--uydosh-tg-inset-top, 0px);
    }
    html.mini-app .feed-sticky {
      margin-left: calc(-1 * var(--feed-wrap-gutter, max(5px, env(safe-area-inset-left, 0px))));
      margin-right: calc(-1 * max(5px, env(safe-area-inset-right, 0px)));
      padding-top: 8px;
      padding-bottom: 0;
      box-sizing: border-box;
    }
    html.mini-app-desktop .feed-sticky {
      padding-left: var(--feed-content-gutter, 25px);
      padding-right: var(--feed-content-gutter, 25px);
    }
    html.mini-app-mobile header {
      align-items: center;
      margin-top: var(--uydosh-tg-inset-top, ${TELEGRAM_MOBILE_HEADER_MIN_TOP}px);
    }
    html.mini-app-mobile .feed-sticky {
      top: var(--uydosh-tg-filters-sticky-top, var(--uydosh-tg-sticky-top, ${TELEGRAM_MOBILE_HEADER_MIN_TOP}px));
      /* Same as the desktop rule below: '.feed-sticky' already breaks out to
         the raw screen edge (margin cancels '.wrap''s padding above), so this
         padding IS the full inset — it must not also add the wrap gutter on
         top, or the filters box ends up further in than the header/feed tiles. */
      padding-left: var(--feed-content-gutter, 25px);
      padding-right: var(--feed-content-gutter, 25px);
    }
    html.mini-app header nav {
      display: flex;
      align-items: center;
      flex: 1 1 auto;
      min-width: 0;
      gap: 10px;
    }
    html.mini-app .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      flex: 0 1 auto;
      text-decoration: none;
    }
    html.mini-app .brand:hover { text-decoration: none; }
    html.mini-app .brand img {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      box-shadow: none;
      background: transparent;
    }
    html.mini-app .brand strong {
      font-size: 15px;
      letter-spacing: 0.2px;
    }
    html.mini-app .brand span {
      color: var(--muted);
      font-size: 13px;
      display: block;
    }
    html.mini-app .header-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-left: auto;
      flex-shrink: 0;
    }
    /* Pulls the hamburger closer to the header's left edge (3px) and the
       logo (6px) — header's own 14px padding + 12px inter-item gap are
       otherwise shared by every header child, so this trims just this one
       item's flanks without touching the brand/account-menu spacing). */
    html.mini-app .nav-menu {
      /* display:flex (not the default block) so this wrapper shrinks exactly
         to the 24px button's height — left as block, the inline-flex button
         gets baseline-aligned inside an invisible line box that pads the
         wrapper a few px taller than its content, which then throws off the
         header's own align-items: center centering against the 44px logo/
         avatar by a visible ~1.5px. */
      display: flex;
      align-items: center;
      margin-left: -6px;
      margin-right: -6px;
      flex-shrink: 0;
    }
    html.mini-app .account-menu-trigger {
      position: relative;
      appearance: none;
      border: none;
      background: none;
      padding: 0;
      /* Matches .brand img (the UyDosh logo) so both header circles/tiles
         read as the same visual size. */
      width: 44px;
      height: 44px;
      display: inline-flex;
      cursor: pointer;
      flex-shrink: 0;
    }
    html.mini-app .account-menu-trigger:active {
      opacity: 0.88;
    }
    html.mini-app .account-menu-edit-badge {
      position: absolute;
      right: -2px;
      bottom: -2px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      border: 2px solid var(--bg, #061725);
      border-radius: 50%;
      background: #2563eb;
      color: #fff;
      pointer-events: none;
    }
    html.mini-app .account-menu-edit-badge svg {
      width: 12px;
      height: 12px;
      display: block;
      stroke: currentColor;
      fill: none;
    }
    html.mini-app .account-menu-edit-badge .icon {
      display: inline-flex;
      color: inherit;
    }
    html.mini-app .account-menu-avatar {
      width: 100%;
      height: 100%;
      box-sizing: border-box;
      border-radius: 50%;
      overflow: hidden;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: 1.5px solid var(--stroke, rgba(127, 127, 127, 0.45));
      background: rgba(127, 127, 127, 0.08);
      color: var(--muted, rgba(255, 255, 255, 0.7));
    }
    /* Enabled for every header avatar for now. Later, toggle this class
       based on profile completeness without changing the halo styling. */
    html.mini-app .account-menu-avatar.has-profile-halo {
      border-color: #4ade80;
      box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.3),
                  0 0 10px 3px rgba(34, 197, 94, 0.55),
                  0 0 22px 6px rgba(34, 197, 94, 0.22);
    }
    /* Animate a separate outer ring with compositor-friendly properties.
       It sits outside the clipped portrait, so the face stays still. */
    html.mini-app .account-menu-trigger:has(.has-profile-halo)::before {
      content: "";
      position: absolute;
      inset: -3px;
      border: 2px solid #4ade80;
      border-radius: 50%;
      box-shadow: 0 0 12px 3px rgba(34, 197, 94, 0.65);
      pointer-events: none;
      animation: profile-halo-pulse 1.8s ease-out infinite;
    }
    @keyframes profile-halo-pulse {
      0% { transform: scale(1); opacity: 0.95; }
      75%, 100% { transform: scale(1.32); opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      html.mini-app .account-menu-trigger:has(.has-profile-halo)::before {
        animation: none;
        display: none;
      }
    }
    html.mini-app .account-menu-avatar svg {
      width: 20px;
      height: 20px;
      display: block;
    }
    html.mini-app .account-menu-avatar.has-avatar .account-menu-avatar-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    /* Bare icon, deliberately no circular chrome behind it — distinguishes
       this app-level nav trigger from the avatar-styled account menu. */
    html.mini-app .nav-menu-trigger {
      appearance: none;
      border: none;
      background: none;
      padding: 0;
      /* Hugs the 24px icon exactly (unlike the old 44px box, which padded
         the glyph 10px on every side — invisible space the .nav-menu
         margins below couldn't reach since they only push on the *outside*
         of this box). Tap target is restored via the ::before below instead
         of by oversizing this box. */
      width: 24px;
      height: 24px;
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      color: var(--muted, rgba(255, 255, 255, 0.7));
    }
    html.mini-app .nav-menu-trigger:active {
      opacity: 0.88;
    }
    /* Invisible hit-area expansion back to ~44px so the smaller visual box
       above doesn't shrink the actual tap target — doesn't affect layout
       since it's taken out of flow. */
    html.mini-app .nav-menu-trigger::before {
      content: '';
      position: absolute;
      inset: -10px;
    }
    html.mini-app .nav-menu-join-badge {
      display: block;
      position: absolute;
      top: -4px;
      right: -4px;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #22c55e;
      box-shadow: 0 0 0 2px rgba(6, 21, 37, 0.85);
      z-index: 2;
      pointer-events: none;
      transform-origin: center;
      animation: nav-menu-join-pulse 1s ease-in-out infinite;
    }
    html.mini-app .nav-menu-join-badge::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: 50%;
      box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.85);
      animation: nav-menu-join-ring 1.4s ease-out infinite;
    }
    html.mini-app-header-light header .nav-menu-join-badge {
      box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.9);
    }
    html.mini-app .nav-menu-join-badge[hidden] {
      display: none;
    }
    @keyframes nav-menu-join-pulse {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.45); }
    }
    @keyframes nav-menu-join-ring {
      0% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.8); opacity: 1; }
      100% { box-shadow: 0 0 0 10px rgba(34, 197, 94, 0); opacity: 0; }
    }
    html.mini-app .nav-menu-icon svg {
      width: 24px;
      height: 24px;
      display: block;
    }
    html.mini-app .account-menu-badge {
      display: inline-block;
      flex-shrink: 0;
      margin-left: auto;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #22c55e;
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--bg), black 6%);
    }
    html.mini-app .account-menu-badge[hidden] {
      display: none;
    }
    html.mini-app .account-menu-divider {
      height: 1px;
      margin: 4px 6px;
      background: var(--stroke, rgba(127, 127, 127, 0.35));
      flex-shrink: 0;
    }
    html.mini-app .account-menu-theme {
      appearance: none;
      width: 100%;
      border: none;
      background: none;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    /* Flags "Delete account" as a sensitive/destructive action, same red
       used by the standalone delete button on the account page
       (.account-delete-btn in telegram-account.css). */
    html.mini-app .nav-drawer-body a.account-menu-item-danger {
      color: var(--error, #f87171);
    }
    /* Left slide-out drawer opened by the hamburger trigger — mounted on
       document.body (see ensureNavDrawerMounted()), not inside the header,
       so it renders as a true full-viewport overlay above everything else. */
    html.mini-app .nav-drawer-backdrop {
      position: fixed;
      inset: 0;
      z-index: 300;
      background: rgba(0, 0, 0, 0.55);
      display: flex;
      align-items: stretch;
      justify-content: flex-start;
      opacity: 0;
      transition: opacity 0.2s ease;
    }
    html.mini-app .nav-drawer-backdrop[hidden] {
      display: none !important;
    }
    html.mini-app .nav-drawer-backdrop.is-open {
      opacity: 1;
    }
    html.mini-app .nav-drawer {
      width: min(82vw, 300px);
      max-width: 300px;
      height: 100%;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      /* Same solid tint used elsewhere behind the account-menu-badge, so its
         box-shadow ring (color-mix'd against that background) still matches. */
      background: color-mix(in srgb, var(--bg), black 6%);
      border-right: 1px solid var(--stroke, rgba(127, 127, 127, 0.35));
      box-shadow: 18px 0 60px rgba(0, 0, 0, 0.45);
      /* Top padding adds a flat 16px on top of --uydosh-tg-inset-top (not just
         max()'d against it, like the other three sides) — that variable is
         Telegram's own reserved header-chrome height (its native title bar/
         close button sit *inside* the WebView's top edge on some clients, see
         its definition above), so max() alone would leave the logo row and
         "Профиль" flush against that chrome with zero breathing room. */
      padding: calc(var(--uydosh-tg-inset-top, env(safe-area-inset-top, 0px)) + 16px) 16px
        max(16px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));
      transform: translateX(-100%);
      transition: transform 0.22s cubic-bezier(0.4, 0, 0.2, 1);
      overflow: hidden;
    }
    html.mini-app .nav-drawer-backdrop.is-open .nav-drawer {
      transform: translateX(0);
    }
    html.mini-app .nav-drawer-header {
      margin-bottom: 18px;
      flex: 0 0 auto;
    }
    html.mini-app .nav-drawer-build {
      align-self: stretch;
      text-align: center;
      margin-top: 16px;
      flex: 0 0 auto;
      font-size: 12px;
      line-height: 1.5;
      color: var(--muted, #aeb8c4);
    }
    /* Own circular Telegram avatar + display name, replacing the brand logo
       that used to sit here — the drawer already opens from an identity
       -bearing avatar trigger in the header, so it reads better as "this is
       your account" than as another UyDosh wordmark. Row layout (not
       stacked) — no dedicated close button anymore, so there's no corner
       element to keep clear of either; tap the backdrop or Escape to close.
       Itself a link to the profile page (mirrors the "Profile" item further
       down in .nav-drawer-body, but tapping the avatar/name directly is the
       more natural gesture). */
    html.mini-app .nav-drawer-user {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 12px;
      min-width: 0;
      margin: -6px -8px;
      padding: 6px 8px;
      border-radius: 12px;
      color: inherit;
      text-decoration: none;
    }
    html.mini-app .nav-drawer-user:active {
      background: rgba(127, 127, 127, 0.16);
    }
    html.mini-app .nav-drawer-avatar {
      width: 48px;
      height: 48px;
      box-sizing: border-box;
      border-radius: 50%;
      overflow: hidden;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: rgba(127, 127, 127, 0.16);
      color: var(--fg, rgba(255, 255, 255, 0.85));
    }
    html.mini-app .nav-drawer-avatar svg {
      width: 22px;
      height: 22px;
      display: block;
    }
    html.mini-app .nav-drawer-avatar.has-avatar {
      background: transparent;
    }
    html.mini-app .nav-drawer-avatar-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    html.mini-app .nav-drawer-username {
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0.1px;
      color: var(--fg, rgba(255, 255, 255, 0.92));
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    html.mini-app .nav-drawer-body {
      display: flex;
      flex-direction: column;
      gap: 2px;
      overflow-y: auto;
      flex: 1 1 auto;
      min-height: 0;
    }
    html.mini-app .nav-drawer-body a,
    html.mini-app .nav-drawer-body button {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 10px;
      border-radius: 10px;
      color: var(--fg, rgba(255, 255, 255, 0.92));
      font-size: 15px;
      font-weight: 600;
      text-decoration: none;
      width: 100%;
      border: none;
      background: none;
      font-family: inherit;
      text-align: left;
      cursor: pointer;
    }
    html.mini-app .nav-drawer-body a:active,
    html.mini-app .nav-drawer-body button:active {
      background: rgba(127, 127, 127, 0.16);
    }
    html.mini-app .nav-drawer-body a svg,
    html.mini-app .nav-drawer-body button svg {
      width: 20px;
      height: 20px;
      flex-shrink: 0;
      display: block;
      stroke: currentColor;
      fill: none;
    }
    /* Collapsed "More" disclosure (privacy/terms/contact/delete account) —
       trailing chevron rotates open the same way as .filters-toggle's
       (telegram-index.css) and the listing-detail page's collapsible
       sections (.compat-chevron/.roomscan-chevron). */
    html.mini-app .nav-drawer-more-toggle {
      color: var(--muted, rgba(255, 255, 255, 0.65));
    }
    html.mini-app .nav-drawer-more-chevron svg {
      width: 18px;
      height: 18px;
      display: block;
      transition: transform 180ms ease;
    }
    html.mini-app .nav-drawer-more-toggle[aria-expanded="true"] .nav-drawer-more-chevron svg {
      transform: rotate(180deg);
    }
    html.mini-app .nav-drawer-more-toggle .nav-drawer-more-chevron {
      margin-left: auto;
    }
    html.mini-app .nav-drawer-more-panel {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding-left: 8px;
    }
    html.mini-app .nav-drawer-more-panel[hidden] {
      display: none;
    }
    html.mini-app [data-hide-in-mini-app] {
      display: none !important;
    }
    html.mini-app.has-detail-contact .wrap {
      padding-bottom: calc(88px + max(env(safe-area-inset-bottom, 0px), var(--uydosh-tg-inset-bottom, 0px)));
    }
    .detail-contact-bar {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 40;
      padding:
        10px max(16px, env(safe-area-inset-left, 0px))
        calc(10px + max(env(safe-area-inset-bottom, 0px), var(--uydosh-tg-inset-bottom, 0px)))
        max(16px, env(safe-area-inset-right, 0px));
      background: color-mix(in srgb, var(--bg) 90%, transparent);
      border-top: 1px solid var(--stroke);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
    }
    .detail-contact-bar[hidden] {
      display: none !important;
    }
    .detail-contact-bar-inner {
      max-width: 1000px;
      margin: 0 auto;
    }
    .detail-contact-bar-inner-row {
      display: flex;
      gap: 10px;
    }
    .detail-contact-bar-inner-row .detail-contact-btn {
      flex: 1 1 0;
    }
    .detail-contact-btn {
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 14px 18px;
      border-radius: 14px;
      border: 0;
      background: linear-gradient(135deg, #229ED9, #2AABEE);
      box-shadow: 0 10px 28px rgba(34, 158, 217, 0.35);
      color: #fff;
      font: inherit;
      font-weight: 700;
      font-size: 16px;
      cursor: pointer;
    }
    .detail-contact-btn:active {
      opacity: 0.92;
    }
    .detail-contact-btn .icon svg {
      width: 22px;
      height: 22px;
      display: block;
    }
    .detail-contact-btn-phone {
      background: linear-gradient(135deg, #25C06D, #1FAE60);
      box-shadow: 0 10px 28px rgba(37, 192, 109, 0.35);
    }
    .detail-contact-btn-chat {
      background: var(--brand2, #22c55e);
      box-shadow: 0 10px 28px color-mix(in srgb, var(--brand2, #22c55e) 40%, transparent);
    }
    .detail-contact-btn-chat:disabled {
      opacity: 0.7;
      cursor: progress;
    }
    a.detail-contact-btn-group-chat {
      background: var(--brand2, #22c55e);
      box-shadow: 0 10px 28px color-mix(in srgb, var(--brand2, #22c55e) 40%, transparent);
      text-decoration: none;
      box-sizing: border-box;
    }
  `;
}

const META_PIXEL_ID = "1421193423481652";

/** Telegram identity fields. They stay on Firebase events and are not sent to Meta. */
const META_PIXEL_OMIT_KEYS = new Set([
  "tg_user_id",
  "tg_username",
  "tg_first_name",
  "tg_last_name",
  "tg_photo_url",
  "tg_query_id",
  "tg_chat_instance",
  "tg_chat_id",
]);

let _metaPixelReady = false;

/** Flat, non-empty params Meta Pixel will accept. Drops identity fields. */
function metaPixelParams(params) {
  const out = {};
  if (!params || typeof params !== "object") return out;
  for (const [key, value] of Object.entries(params)) {
    if (META_PIXEL_OMIT_KEYS.has(key)) continue;
    if (value == null || value === "") continue;
    if (typeof value === "boolean") {
      out[key] = value ? 1 : 0;
      continue;
    }
    if (typeof value === "number") {
      if (Number.isFinite(value)) out[key] = value;
      continue;
    }
    if (typeof value === "string") out[key] = _clip(value, 100);
  }
  return out;
}

function metaContentIds(params) {
  const id = params?.listing_id;
  if (id == null || id === "") return undefined;
  return [String(id)];
}

/**
 * Loads the Meta Pixel base code once per page. `fbq` queues calls until
 * fbevents.js arrives, matching the snippet from Events Manager.
 */
function initMetaPixel() {
  if (!isMiniApp() || _metaPixelReady) return _metaPixelReady;
  _metaPixelReady = true;
  !(function (f, b, e, v, n, t, s) {
    if (f.fbq) return;
    n = f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    };
    if (!f._fbq) f._fbq = n;
    n.push = n;
    n.loaded = !0;
    n.version = "2.0";
    n.queue = [];
    t = b.createElement(e);
    t.async = !0;
    t.src = v;
    s = b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t, s);
  })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  window.fbq("init", META_PIXEL_ID);
  window.fbq("track", "PageView");
  return true;
}

/** Forwards a Mini App analytics event to Meta. Standard events stay deduped. */
function trackMetaMiniAppEvent(name, params) {
  if (!initMetaPixel() || typeof window.fbq !== "function") return;
  if (name === "exception" || name === "app_opened" || name === "screen_view") return;
  const safe = metaPixelParams(params);
  const contentIds = metaContentIds(safe);
  const content = {
    ...(contentIds ? { content_ids: contentIds, content_type: "product" } : {}),
  };
  if (name === "listing_viewed") {
    window.fbq("track", "ViewContent", content);
    return;
  }
  if (name === "search") {
    const searchString = [
      safe.listing_type_id != null ? `type:${safe.listing_type_id}` : "",
      safe.gender ? `gender:${safe.gender}` : "",
      safe.location_id != null ? `location:${safe.location_id}` : "",
      safe.subway_line_id != null ? `metro:${safe.subway_line_id}` : "",
    ]
      .filter(Boolean)
      .join(" ");
    window.fbq("track", "Search", {
      ...(searchString ? { search_string: searchString } : {}),
      ...safe,
    });
    return;
  }
  if (name === "listing_favorite_toggled") {
    if (safe.is_favorited) window.fbq("track", "AddToWishlist", content);
    else window.fbq("trackCustom", "listing_favorite_removed", { ...safe, ...content });
    return;
  }
  if (name === "telegram_contact_tapped" || name === "phone_contact_tapped") {
    window.fbq("track", "Contact", content);
    return;
  }
  if (name === "listing_published") {
    window.fbq("track", "Lead", content);
    return;
  }
  window.fbq("trackCustom", name, safe);
}

const FIREBASE_VERSION = "11.6.0";
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAv3KDcxTbeLCuyh7QVVk-MwxR4fnC96yM",
  authDomain: "uydosh-cd0fe.firebaseapp.com",
  projectId: "uydosh-cd0fe",
  storageBucket: "uydosh-cd0fe.firebasestorage.app",
  messagingSenderId: "626930983094",
  appId: "1:626930983094:web:0e1a429bcdf9602f580617",
  measurementId: "G-EH9C2VMSD8",
};

let _logEventFn = null;
let _analyticsInitPromise = null;

/** Truncates a string to `max` chars for safe GA4/Firebase param/property values. */
function _clip(value, max) {
  if (value == null) return undefined;
  const s = String(value);
  return s.length > max ? s.slice(0, max) : s;
}

/** Telegram WebApp context attached to every Mini App analytics event (max extraction). */
function getTelegramAnalyticsContext() {
  const tg = window.Telegram?.WebApp;
  const initDataUnsafe = tg?.initDataUnsafe || {};
  const user = initDataUnsafe.user;
  const chat = initDataUnsafe.chat;
  return {
    platform: tg?.platform || "unknown",
    tg_version: tg?.version || "",
    color_scheme: tg?.colorScheme || "",
    user_language: user?.language_code || "",
    start_param: initDataUnsafe.start_param || "",
    chat_type: initDataUnsafe.chat_type || "",
    is_expanded: tg?.isExpanded ? 1 : 0,
    ...(user?.id != null ? { tg_user_id: user.id } : {}),
    ...(user?.username ? { tg_username: _clip(user.username, 100) } : {}),
    ...(user?.first_name ? { tg_first_name: _clip(user.first_name, 100) } : {}),
    ...(user?.last_name ? { tg_last_name: _clip(user.last_name, 100) } : {}),
    ...(user?.photo_url ? { tg_photo_url: _clip(user.photo_url, 100) } : {}),
    ...(user?.is_premium != null
      ? { is_premium: user.is_premium ? 1 : 0 }
      : {}),
    ...(user?.is_bot != null ? { tg_is_bot: user.is_bot ? 1 : 0 } : {}),
    ...(user?.allows_write_to_pm != null
      ? { allows_write_pm: user.allows_write_to_pm ? 1 : 0 }
      : {}),
    ...(user?.added_to_attachment_menu != null
      ? { added_to_menu: user.added_to_attachment_menu ? 1 : 0 }
      : {}),
    ...(initDataUnsafe.query_id
      ? { tg_query_id: _clip(initDataUnsafe.query_id, 100) }
      : {}),
    ...(initDataUnsafe.chat_instance
      ? { tg_chat_instance: _clip(initDataUnsafe.chat_instance, 100) }
      : {}),
    ...(initDataUnsafe.auth_date
      ? { tg_auth_date: initDataUnsafe.auth_date }
      : {}),
    ...(initDataUnsafe.can_send_after != null
      ? { tg_can_send_after: initDataUnsafe.can_send_after }
      : {}),
    ...(chat?.id != null ? { tg_chat_id: chat.id } : {}),
    ...(chat?.type ? { tg_chat_kind: chat.type } : {}),
  };
}

/** Sets Telegram identity fields as GA4/Firebase user properties (persist on the user, not just one event). */
function setTelegramAnalyticsUserProperties(analyticsMod, analytics) {
  const user = window.Telegram?.WebApp?.initDataUnsafe?.user;
  if (!user) return;
  const props = {
    tg_username: _clip(user.username, 36),
    tg_first_name: _clip(user.first_name, 36),
    tg_last_name: _clip(user.last_name, 36),
    tg_language: _clip(user.language_code, 36),
    tg_platform: _clip(window.Telegram?.WebApp?.platform, 36),
    ...(user.is_premium != null
      ? { tg_is_premium: user.is_premium ? "1" : "0" }
      : {}),
    ...(user.is_bot != null ? { tg_is_bot: user.is_bot ? "1" : "0" } : {}),
  };
  for (const k of Object.keys(props)) {
    if (props[k] === undefined) delete props[k];
  }
  if (Object.keys(props).length > 0) {
    analyticsMod.setUserProperties(analytics, props);
  }
}

/** Loads Firebase Analytics once; no-op outside Telegram Mini App. */
function initMiniAppAnalytics() {
  if (!isMiniApp()) return Promise.resolve(false);
  if (_analyticsInitPromise) return _analyticsInitPromise;

  _analyticsInitPromise = (async () => {
    try {
      const appMod = await import(
        `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`
      );
      const analyticsMod = await import(
        `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-analytics.js`
      );
      if (!(await analyticsMod.isSupported())) {
        console.warn(
          "[UyDosh] Firebase Analytics not supported in this environment",
        );
        return false;
      }
      const app = appMod.getApps().length ? appMod.getApps()[0] : appMod.initializeApp(FIREBASE_CONFIG);
      const analytics = analyticsMod.getAnalytics(app);
      _logEventFn = (name, params) =>
        analyticsMod.logEvent(analytics, name, params);

      const tgUserId = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
      if (tgUserId != null) {
        analyticsMod.setUserId(analytics, String(tgUserId));
      }
      setTelegramAnalyticsUserProperties(analyticsMod, analytics);

      _logEventFn("app_opened", {
        source: "telegram_mini_app",
        ...getTelegramAnalyticsContext(),
      });
      return true;
    } catch (err) {
      console.warn("[UyDosh] Firebase Analytics init failed", err);
      return false;
    }
  })();

  return _analyticsInitPromise;
}

/** Log a custom GA4/Firebase event (Telegram Mini App only). */
function logMiniAppEvent(name, params) {
  if (!isMiniApp()) return;
  const payload = {
    source: "telegram_mini_app",
    ...getTelegramAnalyticsContext(),
    ...params,
  };
  trackMetaMiniAppEvent(name, payload);
  initMiniAppAnalytics().then((ok) => {
    if (ok && _logEventFn) _logEventFn(name, payload);
  });
}

/** Log a screen view for the Mini App feed or listing detail. */
function logMiniAppScreen(screenName, params) {
  logMiniAppEvent("screen_view", {
    firebase_screen: screenName,
    firebase_screen_class: "telegram_mini_app",
    screen_name: screenName,
    ...params,
  });
}

// Firebase Crashlytics has no web/JS SDK (mobile/desktop only), so uncaught
// JS errors here previously only showed up in a device's own devtools
// console — e.g. the `haptic is not defined` ReferenceError that silently
// killed the admin-edit button's click handler. Report them as GA4
// `exception` events on the same Firebase project instead, via the
// Mini-App-only analytics pipeline above.
const _reportedJsErrorKeys = new Set();
function _logJsException(description, extra) {
  const key = _clip(description, 100);
  if (!key || _reportedJsErrorKeys.has(key)) return; // de-dupe repeats within this page load
  _reportedJsErrorKeys.add(key);
  logMiniAppEvent("exception", {
    description: key,
    fatal: false,
    page_path: _clip(location.pathname, 100),
    ...extra,
  });
}

window.addEventListener("error", (event) => {
  // Plain resource-load Events (img/script 404s) aren't real ErrorEvents.
  if (!(event instanceof ErrorEvent)) return;
  _logJsException(
    `${event.message} @ ${event.filename}:${event.lineno}:${event.colno}`,
    {
      error_stack: _clip(event.error?.stack, 100),
    },
  );
});

window.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason;
  const message = reason instanceof Error ? reason.message : String(reason);
  _logJsException(`unhandled rejection: ${message}`, {
    error_stack: _clip(reason instanceof Error ? reason.stack : "", 100),
  });
});

/**
 * `t.me/<bot>?startapp=listing_123` direct links (used by the in-app Share
 * button) launch the Mini App at its configured menu-button URL — the feed —
 * with `listing_123` passed through as `start_param` (mirrored in the
 * `tgWebAppStartParam` query param). Redirect straight to that listing
 * instead of flashing the feed first.
 *
 * Unlike a URL query param, `tg.initDataUnsafe.start_param` is scoped to the
 * whole Mini App *launch session*, not the current page — Telegram keeps
 * reporting the exact same value on every page of that session, including
 * ones reached by later in-app navigation (e.g. tapping the header
 * BackButton to go from the listing back to the feed). Without the
 * `sessionStorage` guard below, that stale value would re-trigger this
 * redirect back to the listing every time the feed page loads for the rest
 * of the session, making it impossible to ever land on/stay on the feed
 * after opening a shared listing link.
 *
 * A trailing `_3d` (from `buildListing3dShareUrl`, the 3D viewer's own share
 * button — see listing-detail-roomscan.js) carries through as `?view=3d` so
 * the listing page auto-opens the fullscreen 3D viewer instead of just
 * landing on the listing. `_rate_<housingId>` opens that group's shortlist
 * card and the rating sheet.
 */
function redirectFromMiniAppStartParam() {
  if (/listing\.html/i.test(location.pathname)) return false;
  const tg = window.Telegram?.WebApp;
  const startParam =
    tg?.initDataUnsafe?.start_param ||
    new URLSearchParams(location.search).get("tgWebAppStartParam") ||
    "";
  const trimmed = String(startParam).trim();
  const sessionKey = "uydosh:consumedStartParam";

  // Return leg of the App Clip room-scan flow: the clip's "Return to
  // Telegram" button deep-links here with scan_<token>. Show a blocking
  // status overlay, poll the scan session, and land on the listing's 3D
  // view once the backend finishes building the plan.
  const scanMatch = /^scan_([A-Za-z0-9_-]{4,64})$/.exec(trimmed);
  if (scanMatch) {
    try {
      if (sessionStorage.getItem(sessionKey) === trimmed) return false;
      sessionStorage.setItem(sessionKey, trimmed);
    } catch {
      /* ignore — worst case this restore fires again */
    }
    restoreScanSessionFromStartParam(scanMatch[1]);
    return true;
  }

  const match = /^listing_(\d+)(?:_(3d|join)|_rate_(\d+))?$/.exec(trimmed);
  if (!match) return false;
  try {
    if (sessionStorage.getItem(sessionKey) === trimmed) return false;
    sessionStorage.setItem(sessionKey, trimmed);
  } catch {
    /* ignore — worst case this redirect fires again */
  }
  const extras = {};
  if (match[2] === "3d") extras.view = "3d";
  if (match[2] === "join") extras.group = "requests";
  if (match[3] && Number(match[3]) > 0) extras.rate = match[3];
  location.replace(listingPageUrl(match[1], extras));
  return true;
}

/**
 * Blocking overlay + polling for a returning room-scan session. Polls only
 * while the session is still pending/processing and stops on any terminal
 * status (completed → redirect to the listing's 3D view; failed/expired →
 * message with a plain "open listing" fallback).
 */
function restoreScanSessionFromStartParam(token) {
  const t = (key) => window.UyDosh?.t?.(key, window.UyDosh?.getLang?.()) || key;

  const overlay = document.createElement("div");
  overlay.className = "scan-restore-overlay";
  const spinner = document.createElement("div");
  spinner.className = "loading-spinner";
  const message = document.createElement("p");
  message.className = "scan-restore-message";
  message.textContent = t("scanRestore.loading");
  overlay.appendChild(spinner);
  overlay.appendChild(message);
  const attach = () => document.body.appendChild(overlay);
  if (document.body) attach();
  else document.addEventListener("DOMContentLoaded", attach, { once: true });

  const showFallbackButton = (listingId) => {
    spinner.remove();
    const button = document.createElement("button");
    button.type = "button";
    button.className = "scan-restore-button";
    button.textContent = t("scanRestore.openListing");
    button.addEventListener("click", () => {
      location.replace(
        listingId ? listingPageUrl(listingId) : MINI_APP_FEED_PATH,
      );
    });
    overlay.appendChild(button);
  };

  const startedAt = Date.now();
  const maxWaitMs = 4 * 60 * 1000;
  let listingId = null;

  const poll = async () => {
    let session;
    try {
      session = await window.UyDosh.fetchScanSession(token);
    } catch (err) {
      if (err?.status === 404 || err?.status === 410) {
        message.textContent = t("scanRestore.expired");
        showFallbackButton(listingId);
        return;
      }
      // Transient error — keep polling until the deadline.
      session = null;
    }

    if (session) {
      listingId = session.listingId ?? listingId;
      if (session.status === "completed") {
        location.replace(listingPageUrl(session.listingId, { view: "3d" }));
        return;
      }
      if (session.status === "failed") {
        message.textContent = t("scanRestore.failed");
        showFallbackButton(listingId);
        return;
      }
      if (session.status === "expired") {
        message.textContent = t("scanRestore.expired");
        showFallbackButton(listingId);
        return;
      }
      message.textContent = t(
        session.status === "processing"
          ? "scanRestore.processing"
          : "scanRestore.loading",
      );
    }

    if (Date.now() - startedAt > maxWaitMs) {
      message.textContent = t("scanRestore.failed");
      showFallbackButton(listingId);
      return;
    }
    setTimeout(poll, 3000);
  };

  poll();
}

/**
 * Telegram's Mini App WebView doesn't reliably follow a plain `<a href>` tap to a
 * same-origin page on every client/platform — the tap can silently do nothing (see
 * https://bugs.telegram.org/c/19188 and multiple developer reports of internal links
 * "not working" inside Mini Apps). Explicitly driving navigation from the click handler
 * via `location.href` — instead of leaving it to the WebView's native tap-to-navigate
 * behavior — is the reliable way to move between this app's own pages. External links
 * (different origin), `target="_blank"`/download links, and modified clicks (cmd/ctrl/
 * middle-click) are left alone so they keep their normal/native handling.
 */
function bindMiniAppInternalNav() {
  if (document.documentElement.dataset.uydoshInternalNavBound) return;
  document.documentElement.dataset.uydoshInternalNavBound = "1";
  document.addEventListener("click", (e) => {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    )
      return;
    const link = e.target.closest("a[href]");
    if (!link || link.target === "_blank" || link.hasAttribute("download"))
      return;
    let url;
    try {
      url = new URL(link.href, location.href);
    } catch {
      return;
    }
    if (url.origin !== location.origin) return;
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    e.preventDefault();
    location.href = url.href;
  });
}

/**
 * Elements that get automatic tap feedback from `bindMiniAppHapticFeedback`
 * below — every real button, link, and ARIA button/tab/switch/menu item in
 * the Mini App, so new UI gets feedback for free without wiring up a
 * `HapticFeedback` call by hand on every tap.
 */
const MINI_APP_SELECTION_SELECTOR = [
  'input[type="radio"]',
  'input[type="checkbox"]',
  '[role="radio"]',
  '[role="menuitemradio"]',
  '[role="menuitemcheckbox"]',
  '[role="checkbox"]',
  '[role="option"]',
  '[role="switch"]',
  '[role="tab"]',
  '[aria-pressed]',
].join(", ");

const MINI_APP_HAPTIC_TAP_SELECTOR = [
  MINI_APP_SELECTION_SELECTOR,
  "summary",
  "[data-haptic]",
  '[role="link"]',
  'input[type="reset"]',
  'input[type="image"]',
  "button",
  ".btn",
  'input[type="submit"]',
  'input[type="button"]',
  "a[href]",
  '[role="button"]',
  '[role="menuitem"]',
].join(", ");

/**
 * Resolves which `UyDosh.haptic` profile a tapped element should use.
 * Selection controls default to `selection`, other taps to `light`. Set `data-haptic="medium"`,
 * `"heavy"`, `"selection"`, `"success"`, `"warning"`, or `"error"` on an
 * element (or an ancestor) to use a different profile for it, or
 * `data-haptic="none"` to opt out entirely — e.g. an element whose own click
 * handler already fires more specific feedback itself.
 */
function miniAppHapticProfileFor(el) {
  return el.closest("[data-haptic]")?.getAttribute("data-haptic") ||
    (el.matches(MINI_APP_SELECTION_SELECTOR) ? "selection" : "light");
}

function fireMiniAppHapticProfile(profile) {
  if (profile === "none") return;
  const haptic = window.UyDosh?.haptic;
  const fn = haptic?.[profile];
  (typeof fn === "function" ? fn : haptic?.light)?.();
}

/**
 * Best-effort tactile feedback on every button/link/tab press across the
 * Mini App. A single delegated (capture-phase, so it still runs even if a
 * handler later calls `stopPropagation`) listener replaces having to wire up
 * a `HapticFeedback` call by hand in every click handler — see
 * `MINI_APP_HAPTIC_TAP_SELECTOR`/`miniAppHapticProfileFor` above for the
 * element matching + profile override rules.
 */
function bindMiniAppHapticFeedback() {
  if (document.documentElement.dataset.uydoshHapticBound) return;
  document.documentElement.dataset.uydoshHapticBound = "1";
  // Native selects can open a system picker without a DOM click on an option.
  document.addEventListener("change", (event) => {
    const select = event.target;
    if (!select.matches?.("select:enabled") || select.getAttribute("aria-disabled") === "true") return;
    fireMiniAppHapticProfile(select.closest("[data-haptic]")?.getAttribute("data-haptic") || "selection");
  }, true);
  document.addEventListener(
    "click",
    (e) => {
      if (e.defaultPrevented) return;
      const target = e.target.closest?.(MINI_APP_HAPTIC_TAP_SELECTOR);
      if (
        !target ||
        target.matches(":disabled") ||
        target.getAttribute("aria-disabled") === "true"
      )
        return;
      fireMiniAppHapticProfile(miniAppHapticProfileFor(target));
    },
    true,
  );
}

// --- Single active Mini App instance: blocking "session revoked" screen ---
// Paired with `startTelegramMiniAppSession`/`onMiniAppSessionRevoked` in
// uydosh-api.js. Shown when this tab/WebView's instance has been superseded
// by another one opened for the same Telegram user (either pushed instantly
// over the Socket.IO channel, or discovered on the next ~10s heartbeat).

const MINI_APP_SESSION_REVOKED_STYLE_ID =
  "uydosh-mini-app-session-revoked-styles";

function ensureMiniAppSessionRevokedStyles() {
  if (document.getElementById(MINI_APP_SESSION_REVOKED_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = MINI_APP_SESSION_REVOKED_STYLE_ID;
  style.textContent = `
    .mini-app-session-revoked-overlay {
      position: fixed;
      inset: 0;
      z-index: 20000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: color-mix(in srgb, var(--bg, #061525) 96%, black);
      -webkit-backdrop-filter: blur(6px);
      backdrop-filter: blur(6px);
    }
    .mini-app-session-revoked-card {
      max-width: 360px;
      width: 100%;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .mini-app-session-revoked-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .mini-app-session-revoked-icon img {
      width: 68px;
      height: 68px;
      display: block;
    }
    .mini-app-session-revoked-title {
      font-size: 18px;
      font-weight: 700;
      color: var(--fg, rgba(255, 255, 255, 0.92));
      margin: 0;
    }
    .mini-app-session-revoked-message {
      font-size: 14px;
      line-height: 1.5;
      color: var(--muted, rgba(255, 255, 255, 0.7));
      margin: 0;
    }
    .mini-app-session-revoked-device {
      font-size: 12px;
      font-weight: 600;
      color: var(--muted, rgba(255, 255, 255, 0.6));
      background: rgba(127, 127, 127, 0.14);
      border-radius: 999px;
      padding: 6px 14px;
      margin: 0;
    }
    .mini-app-session-revoked-actions {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      margin-top: 6px;
      width: 100%;
    }
    .mini-app-session-revoked-refresh,
    .mini-app-session-revoked-close {
      appearance: none;
      border: 0;
      border-radius: 999px;
      padding: 12px 28px;
      font-weight: 700;
      font-size: 15px;
      cursor: pointer;
      width: 100%;
      max-width: 240px;
    }
    .mini-app-session-revoked-refresh {
      background: var(--brand2, #60a5fa);
      color: #06121f;
    }
    .mini-app-session-revoked-close {
      background: transparent;
      border: 1px solid var(--muted, rgba(255, 255, 255, 0.35));
      color: var(--fg, rgba(255, 255, 255, 0.92));
    }
    .mini-app-session-revoked-refresh:active,
    .mini-app-session-revoked-close:active {
      opacity: 0.88;
    }
  `;
  document.head.appendChild(style);
}

/** Locale-aware "HH:MM" for the new session's start time, matching `formatPublicationDate`'s locale mapping. */
function formatMiniAppSessionRevokedTime(startedAt, lang) {
  if (!startedAt) return "";
  const d = new Date(startedAt);
  if (Number.isNaN(d.getTime())) return "";
  const locale = lang === "ru" ? "ru-RU" : lang === "en" ? "en-US" : "uz-UZ";
  return d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

/**
 * Renders the full-screen blocking overlay with two actions: "Refresh" (reloads
 * the page, in case this instance is actually still the active one — a race
 * between the heartbeat and the other tab closing) and "Close" (attempts
 * `Telegram.WebApp.close()`) — satisfies "show a blocking screen or call
 * Telegram.WebApp.close()" without abruptly closing the app out from under the
 * user before they understand why.
 *
 * `details` (from the `session_revoked` socket payload or the heartbeat's 409
 * body — see TelegramMiniAppSessionService server-side) optionally carries
 * `{ device, startedAt }` describing the *new* session that took over, shown
 * as a small security-style hint (e.g. "New session: iPhone/iPad • 14:32").
 */
function showMiniAppSessionRevokedScreen(_reason, details = {}) {
  if (document.querySelector(".mini-app-session-revoked-overlay")) return;
  ensureMiniAppSessionRevokedStyles();
  const lang = getLang();
  const device =
    typeof details?.device === "string" ? details.device.trim() : "";
  const time = formatMiniAppSessionRevokedTime(details?.startedAt, lang);
  const info = [device, time].filter(Boolean).join(" • ");
  const deviceLineHtml = info
    ? `<p class="mini-app-session-revoked-device">${escapeHtml(t("session.revokedDeviceLine", lang).replace("{info}", info))}</p>`
    : "";
  const overlay = document.createElement("div");
  overlay.className = "mini-app-session-revoked-overlay";
  overlay.setAttribute("role", "alertdialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.innerHTML = `
    <div class="mini-app-session-revoked-card">
      <span class="mini-app-session-revoked-icon" aria-hidden="true"><img src="/images/uydosh-logo.svg?v=20260715-1" alt="" /></span>
      <h2 class="mini-app-session-revoked-title">${escapeHtml(t("session.revokedTitle", lang))}</h2>
      <p class="mini-app-session-revoked-message">${escapeHtml(t("session.revokedMessage", lang))}</p>
      ${deviceLineHtml}
      <div class="mini-app-session-revoked-actions">
        <button type="button" class="mini-app-session-revoked-refresh" data-session-revoked-refresh>${escapeHtml(t("session.revokedRefresh", lang))}</button>
        <button type="button" class="mini-app-session-revoked-close" data-session-revoked-close>${escapeHtml(t("session.revokedClose", lang))}</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  overlay
    .querySelector("[data-session-revoked-refresh]")
    ?.addEventListener("click", () => {
      // Covers the case where this instance was revoked stale (e.g. the other
      // session already ended) — reloading re-runs `startTelegramMiniAppSession`
      // and drops back into the normal app if this is once again the sole active
      // instance, instead of forcing the user all the way out via `close()`.
      window.location.reload();
    });
  overlay
    .querySelector("[data-session-revoked-close]")
    ?.addEventListener("click", () => {
      try {
        if (typeof window.Telegram?.WebApp?.close === "function") {
          window.Telegram.WebApp.close();
          return;
        }
      } catch {
        /* ignore */
      }
      // Outside Telegram (desktop browser testing) there's nothing to "close" —
      // leave the blocking overlay up, which already prevents further interaction.
    });
}

const WEB_BROWSER_LAYOUT_STYLE_ID = "uydosh-web-browser-layout";

function syncWebsiteBrowserLayout() {
  const root = document.documentElement;
  const browser = !isInsideTelegramHost();
  root.classList.toggle("web-browser", browser);
  const wide = browser && window.matchMedia("(min-width: 760px)").matches;
  root.classList.toggle("web-wide", wide);
  if (!browser || document.getElementById(WEB_BROWSER_LAYOUT_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = WEB_BROWSER_LAYOUT_STYLE_ID;
  style.textContent = `
    html.web-browser, html.web-browser body {
      min-height: 100dvh;
    }
    html.web-browser body {
      display: flex;
      flex-direction: column;
    }
    html.web-browser .wrap {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      width: 100%;
      min-width: 0;
      margin-inline: auto;
    }
    html.web-browser main {
      flex: 1 1 auto;
      min-width: 0;
      min-height: 0;
    }
    html.web-browser .mini-app-tabbar-items {
      width: min(1120px, 100%);
      margin-inline: auto;
    }
    html.web-browser.web-wide .wrap {
      max-width: 1120px;
    }
    html.web-browser.web-wide .grid {
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    }
    html.mini-app.web-browser .back,
    html.mini-app.web-browser [data-mini-app-back] {
      display: inline-flex !important;
    }
    html.mini-app.web-browser body .wrap {
      padding-top: 12px;
    }
    html.web-browser .web-signin {
      appearance: none;
      border: 1px solid var(--stroke, rgba(255,255,255,.16));
      background: rgba(255,255,255,.08);
      color: inherit;
      border-radius: 999px;
      padding: 8px 12px;
      font: inherit;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .web-login-sheet {
      position: fixed;
      inset: 0;
      z-index: 80;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      background: rgba(2, 6, 13, .55);
      padding: 16px;
    }
    .web-login-card {
      width: min(420px, 100%);
      border-radius: 18px;
      padding: 18px 16px 20px;
      background: var(--bg, #061525);
      color: var(--fg, #fff);
      border: 1px solid var(--stroke, rgba(255,255,255,.14));
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .web-login-card p { margin: 0; color: var(--muted, rgba(255,255,255,.72)); line-height: 1.45; }
    .web-login-widget { min-height: 44px; display: flex; justify-content: center; }
    .web-login-error { color: #fca5a5; font-size: 13px; }
    .web-login-fallback { margin: 0; font-size: 14px; }
    .web-login-fallback a { color: #60a5fa; }
    .web-login-panel { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 12px; }
    .web-google-signin {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      width: min(280px, 100%);
      min-height: 44px;
      padding: 0 16px;
      border: 1px solid rgba(15, 23, 42, .16);
      border-radius: 12px;
      background: #fff;
      color: #1f1f1f;
      font: inherit;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
    }
    .web-google-signin:disabled { opacity: 0.7; cursor: default; }
    .web-google-signin svg { width: 18px; height: 18px; display: block; }
  `;
  document.head.appendChild(style);
  if (!window.__uydoshWebLayoutBound) {
    window.__uydoshWebLayoutBound = true;
    window.addEventListener("resize", () => {
      const nextWide = !isInsideTelegramHost() && window.matchMedia("(min-width: 760px)").matches;
      document.documentElement.classList.toggle("web-wide", nextWide);
    });
  }
}

const WEBSITE_SESSION_TOKEN_KEY = "uydosh_session_token";
const WEBSITE_SESSION_USER_KEY = "uydosh_session_user_id";
const WEBSITE_SESSION_ROLE_KEY = "uydosh_session_user_role";

function websiteLiveSessionToken() {
  try {
    if (typeof getSessionToken === "function") {
      const token = getSessionToken();
      if (token) return token;
    }
  } catch {
    /* ignore */
  }
  try {
    if (typeof UyDosh?.getSessionToken === "function") {
      const token = UyDosh.getSessionToken();
      if (token) return token;
    }
  } catch {
    /* ignore */
  }
  try {
    return sessionStorage.getItem(WEBSITE_SESSION_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

function persistWebsiteSession() {
  if (isInsideTelegramHost()) return;
  const token = websiteLiveSessionToken();
  try {
    if (!token) {
      localStorage.removeItem(WEBSITE_SESSION_TOKEN_KEY);
      localStorage.removeItem(WEBSITE_SESSION_USER_KEY);
      localStorage.removeItem(WEBSITE_SESSION_ROLE_KEY);
      localStorage.removeItem(SESSION_AVATAR_KEY);
      return;
    }
    localStorage.setItem(WEBSITE_SESSION_TOKEN_KEY, token);
    const userId = typeof getSessionUserId === "function"
      ? getSessionUserId()
      : (typeof UyDosh?.getSessionUserId === "function" ? UyDosh.getSessionUserId() : null);
    if (userId != null) localStorage.setItem(WEBSITE_SESSION_USER_KEY, String(userId));
    else localStorage.removeItem(WEBSITE_SESSION_USER_KEY);
    const role = typeof getSessionUserRole === "function" ? getSessionUserRole() : null;
    if (role) localStorage.setItem(WEBSITE_SESSION_ROLE_KEY, role);
    else localStorage.removeItem(WEBSITE_SESSION_ROLE_KEY);
    const avatar = storedWebsiteAvatarUrl();
    if (avatar) localStorage.setItem(SESSION_AVATAR_KEY, avatar);
    else localStorage.removeItem(SESSION_AVATAR_KEY);
  } catch {
    /* ignore */
  }
}

function restoreWebsiteSession() {
  if (isInsideTelegramHost()) return;
  if (websiteLiveSessionToken()) {
    persistWebsiteSession();
    return;
  }
  let token = "";
  let userId = "";
  let role = "";
  let avatar = "";
  try {
    token = localStorage.getItem(WEBSITE_SESSION_TOKEN_KEY) || "";
    userId = localStorage.getItem(WEBSITE_SESSION_USER_KEY) || "";
    role = localStorage.getItem(WEBSITE_SESSION_ROLE_KEY) || "";
    avatar = localStorage.getItem(SESSION_AVATAR_KEY) || "";
  } catch {
    return;
  }
  if (!token) return;
  if (typeof setSessionToken === "function") setSessionToken(token);
  else if (typeof UyDosh?.setSessionToken === "function") UyDosh.setSessionToken(token);
  if (userId) {
    const id = Number(userId);
    if (typeof setSessionUserId === "function") setSessionUserId(id);
    else if (typeof UyDosh?.setSessionUserId === "function") UyDosh.setSessionUserId(id);
  }
  if (role && typeof setSessionUserRole === "function") setSessionUserRole(role);
  if (avatar) {
    try { sessionStorage.setItem(SESSION_AVATAR_KEY, avatar); } catch { /* ignore */ }
  }
}

function clearWebsiteSession() {
  if (typeof setSessionToken === "function") setSessionToken("");
  else if (typeof UyDosh?.setSessionToken === "function") UyDosh.setSessionToken("");
  if (typeof setSessionUserId === "function") setSessionUserId(null);
  else if (typeof UyDosh?.setSessionUserId === "function") UyDosh.setSessionUserId(null);
  if (typeof setSessionUserRole === "function") setSessionUserRole(null);
  setWebsiteAvatarUrl("");
  try {
    localStorage.removeItem(WEBSITE_SESSION_TOKEN_KEY);
    localStorage.removeItem(WEBSITE_SESSION_USER_KEY);
    localStorage.removeItem(WEBSITE_SESSION_ROLE_KEY);
    localStorage.removeItem(SESSION_AVATAR_KEY);
  } catch {
    /* ignore */
  }
}

function websiteAuthNeeded() {
  return !isInsideTelegramHost() && !websiteLiveSessionToken();
}

function websiteAuthMessage() {
  if (websiteAuthNeeded()) return UyDosh.t("web.authNeeded");
  if (!isInsideTelegramHost()) return UyDosh.t("web.signInFailed");
  return UyDosh.t("create.errorAuth");
}

function applyWebsiteSession(payload) {
  UyDosh.setSessionToken(payload.sessionToken);
  if (payload?.user?.id != null) {
    if (typeof UyDosh.setSessionUserId === "function") UyDosh.setSessionUserId(payload.user.id);
    else if (typeof setSessionUserId === "function") setSessionUserId(payload.user.id);
  }
  if (typeof setSessionUserRole === "function") setSessionUserRole(payload?.user?.role ?? null);
  persistWebsiteSession();
  if (payload?.requiresProfileCreation || payload?.showProfileOnboarding) {
    location.href = MINI_APP_PROFILE_PATH;
    return;
  }
  location.reload();
}

async function completeWebsiteTelegramLogin(user) {
  const res = await fetch(`${typeof API_BASE === "string" ? API_BASE : "https://api.uydosh.com"}/users/telegram-auth`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(user || {}),
  });
  let payload = null;
  try { payload = await res.json(); } catch { /* ignore */ }
  if (!res.ok || !payload?.sessionToken) {
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  applyWebsiteSession(payload);
}

let websiteFirebaseAuthPromise = null;

async function loadWebsiteFirebaseAuth() {
  if (!websiteFirebaseAuthPromise) {
    websiteFirebaseAuthPromise = (async () => {
      const appMod = await import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`);
      const authMod = await import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-auth.js`);
      const app = appMod.getApps().length ? appMod.getApps()[0] : appMod.initializeApp(FIREBASE_CONFIG);
      return { authMod, auth: authMod.getAuth(app) };
    })();
  }
  return websiteFirebaseAuthPromise;
}

async function completeWebsiteGoogleLogin(firebaseUser) {
  const idToken = await firebaseUser.getIdToken();
  const res = await fetch(`${typeof API_BASE === "string" ? API_BASE : "https://api.uydosh.com"}/users/firebase-auth`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      id_token: idToken,
      email: firebaseUser.email || undefined,
      firebase_uid: firebaseUser.uid,
      avatar_url: firebaseUser.photoURL || undefined,
    }),
  });
  let payload = null;
  try { payload = await res.json(); } catch { /* ignore */ }
  if (!res.ok || !payload?.sessionToken) {
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  setWebsiteAvatarUrl(payload?.profile?.avatar_url || firebaseUser.photoURL || "");
  applyWebsiteSession(payload);
}

async function restoreWebsiteGoogleSession() {
  if (isInsideTelegramHost() || websiteLiveSessionToken()) return;
  let pendingRedirect = false;
  try { pendingRedirect = sessionStorage.getItem(GOOGLE_REDIRECT_KEY) === "1"; } catch { /* ignore */ }
  if (pendingRedirect) return;
  try {
    const { auth } = await loadWebsiteFirebaseAuth();
    if (typeof auth.authStateReady === "function") await auth.authStateReady();
    if (auth.currentUser) await completeWebsiteGoogleLogin(auth.currentUser);
  } catch (error) {
    console.warn("Website Google session restore failed", error);
  }
}

const GOOGLE_REDIRECT_KEY = "uydosh_google_redirect";

async function signInWebsiteWithGoogle() {
  const { authMod, auth } = await loadWebsiteFirebaseAuth();
  const provider = new authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const preferRedirect = window.matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  if (preferRedirect) {
    try { sessionStorage.setItem(GOOGLE_REDIRECT_KEY, "1"); } catch { /* ignore */ }
    await authMod.signInWithRedirect(auth, provider);
    return;
  }
  try {
    const result = await authMod.signInWithPopup(auth, provider);
    await completeWebsiteGoogleLogin(result.user);
  } catch (error) {
    if (error?.code === "auth/popup-blocked") {
      try { sessionStorage.setItem(GOOGLE_REDIRECT_KEY, "1"); } catch { /* ignore */ }
      await authMod.signInWithRedirect(auth, provider);
      return;
    }
    throw error;
  }
}

async function finishWebsiteGoogleRedirect() {
  if (!websiteAuthNeeded()) return;
  let pending = false;
  try { pending = sessionStorage.getItem(GOOGLE_REDIRECT_KEY) === "1"; } catch { /* ignore */ }
  if (!pending) return;
  try { sessionStorage.removeItem(GOOGLE_REDIRECT_KEY); } catch { /* ignore */ }
  try {
    const { authMod, auth } = await loadWebsiteFirebaseAuth();
    const result = await authMod.getRedirectResult(auth);
    if (result?.user) await completeWebsiteGoogleLogin(result.user);
  } catch (error) {
    console.warn("Google redirect sign-in failed", error);
  }
}

function googleSignInButtonHtml() {
  return `<button type="button" class="web-google-signin" data-web-google-signin>
    <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.5-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.7 7.1l6.3 5.3C38.2 37.3 44 31.5 44 24c0-1.3-.1-2.5-.4-3.5z"/></svg>
    <span>${UyDosh.escapeHtml(UyDosh.t("web.googleSignIn"))}</span>
  </button>`;
}

function bindWebsiteGoogleSignIn(root) {
  const button = root?.querySelector("[data-web-google-signin]");
  if (!button || button.dataset.bound === "1") return;
  button.dataset.bound = "1";
  button.addEventListener("click", async () => {
    const error = root.querySelector(".web-login-error");
    button.disabled = true;
    const label = button.querySelector("span");
    if (label) label.textContent = UyDosh.t("web.googleSignInBusy");
    try {
      await signInWebsiteWithGoogle();
    } catch (err) {
      console.warn("Google sign-in failed", err);
      const cancelled = err?.code === "auth/popup-closed-by-user" || err?.code === "auth/cancelled-popup-request";
      if (error && !cancelled) {
        error.hidden = false;
        error.textContent = err?.code === "auth/unauthorized-domain"
          ? UyDosh.t("web.googleSignInDomain")
          : UyDosh.t("web.signInFailed");
      }
      button.disabled = false;
      if (label) label.textContent = UyDosh.t("web.googleSignIn");
    }
  });
}

function mountWebsiteLoginWidget(host) {
  if (!host || host.dataset.widgetMounted === "1") return;
  host.dataset.widgetMounted = "1";
  const localHost = /^(localhost|127\.0\.0\.1)$/i.test(location.hostname);
  if (localHost) {
    const error = document.createElement("p");
    error.className = "web-login-error";
    error.textContent = UyDosh.t("web.signInDomain");
    host.appendChild(error);
  } else {
  window.uydoshOnTelegramWebsiteAuth = (user) => {
    completeWebsiteTelegramLogin(user).catch(() => {
      const error = host.parentElement?.querySelector(".web-login-error");
      if (error) {
        error.hidden = false;
        error.textContent = UyDosh.t("web.signInFailed");
      }
    });
  };
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://telegram.org/js/telegram-widget.js?22";
  script.setAttribute("data-telegram-login", "uydosh_bot");
  script.setAttribute("data-size", "large");
  script.setAttribute("data-radius", "12");
  script.setAttribute("data-onauth", "uydoshOnTelegramWebsiteAuth(user)");
  script.setAttribute("data-request-access", "write");
  host.appendChild(script);
  }
  const fallback = document.createElement("p");
  fallback.className = "web-login-fallback";
  fallback.innerHTML = `<a href="https://t.me/uydosh_bot" target="_blank" rel="noopener noreferrer">${UyDosh.escapeHtml(UyDosh.t("web.openTelegram"))}</a>`;
  host.parentElement?.appendChild(fallback);
  window.setTimeout(() => {
    const frame = host.querySelector("iframe");
    const text = host.textContent || "";
    if (!frame || /domain invalid/i.test(text)) {
      const error = host.parentElement?.querySelector(".web-login-error");
      if (error) {
        error.hidden = false;
        error.textContent = UyDosh.t("web.signInDomain");
      }
    }
  }, 1800);
}

function mountWebsiteLoginPanel(container) {
  if (!websiteAuthNeeded() || !container) return;
  if (container.querySelector("[data-web-login-panel]")) return;
  const panel = document.createElement("div");
  panel.className = "web-login-panel";
  panel.dataset.webLoginPanel = "1";
  panel.innerHTML = `${googleSignInButtonHtml()}<p class="web-login-error" hidden></p>`;
  container.appendChild(panel);
  bindWebsiteGoogleSignIn(panel);
}

function openWebsiteLoginSheet() {
  if (document.querySelector(".web-login-sheet")) return;
  const sheet = document.createElement("div");
  sheet.className = "web-login-sheet";
  sheet.innerHTML = `
    <div class="web-login-card" role="dialog" aria-modal="true">
      <strong>${UyDosh.escapeHtml(UyDosh.t("web.signIn"))}</strong>
      ${googleSignInButtonHtml()}
      <p class="web-login-error" hidden></p>
    </div>`;
  sheet.addEventListener("click", (event) => {
    if (event.target === sheet) sheet.remove();
  });
  document.body.appendChild(sheet);
  bindWebsiteGoogleSignIn(sheet);
}

function mountWebsiteSignIn() {
  syncWebsiteBrowserLayout();
  restoreWebsiteSession();
  const existing = document.querySelector("[data-web-signin]");
  if (!websiteAuthNeeded()) {
    existing?.remove();
    return;
  }
  const actions = document.querySelector(".header-actions");
  if (!actions || existing) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "web-signin";
  button.dataset.webSignin = "1";
  button.textContent = UyDosh.t("web.signIn");
  button.addEventListener("click", openWebsiteLoginSheet);
  actions.prepend(button);
}

/** Call on mini-app pages after telegram-web-app.js is loaded. */
function initTelegramMiniApp() {
  captureMiniAppBackButtonHandler();
  if (PROFILE_ONBOARDING_PREVIEW && isMiniApp()) {
    void showProfileOnboarding(null, {}).catch(() => console.warn("Profile preview unavailable"));
  }
  if (isMiniApp()) bindMiniAppHapticFeedback();
  // Persist the bot-selected `?lang=` for the rest of this session so
  // in-app navigation (links without `?lang=`) keeps using it too.
  if (isMiniAppPage()) {
    try {
      const urlLang = new URLSearchParams(location.search).get("lang");
      if (urlLang && LANGS.includes(urlLang)) setLang(urlLang);
    } catch {
      /* ignore */
    }
  }
  const tg = window.Telegram?.WebApp;
  if (tg) {
    // Pages that don't load uydosh-api.js (the concierge screen) have no
    // session helpers. A missing function must not abort startup: the page
    // script calls this before translating the screen and showing BackButton.
    if (typeof getTelegramInitData === "function") getTelegramInitData();
    try {
      tg.ready();
    } catch {
      /* ignore */
    }
    try {
      tg.expand();
    } catch {
      /* ignore */
    }
    // Block content-area swipe-down so the Mini App doesn't collapse while
    // scrolling / dragging maps. Users still close via the header ✕ (or by
    // swiping the header itself). No-op on clients < Bot API 7.7.
    // Same call as makon3d.js `initTelegramChrome`.
    try {
      tg.disableVerticalSwipes?.();
    } catch {
      /* ignore */
    }
    // Telegram doesn't reset the header BackButton to match whatever page
    // you've navigated to — it can carry over "shown" from wherever you came
    // from (e.g. back from a listing to the feed). Default it off here, then
    // `syncMiniAppBackButton` shows it on nested screens and leaves Close on
    // the root tabs.
    try {
      tg.BackButton?.hide();
    } catch {
      /* ignore */
    }
    if (redirectFromMiniAppStartParam()) return true;
    // Single active Mini App instance per Telegram user: register this launch,
    // then start the ~10s heartbeat / realtime socket that detect being
    // superseded by another instance (see uydosh-api.js + backend
    // TelegramMiniAppSessionService). Fire-and-forget — must never block startup.
    if (typeof onMiniAppSessionRevoked === "function") {
      onMiniAppSessionRevoked(showMiniAppSessionRevokedScreen);
    }
    if (typeof startTelegramMiniAppSession === "function") {
      void startTelegramMiniAppSession()
        .then(ready => ready && checkRequestedOnboarding())
        .catch(() => console.warn("Could not check for requested onboarding"));
    }
    // Fire-and-forget: inits the LocationManager and requests the user's location right away.
    // On a user's very first Mini App visit ever, this is what triggers Telegram's native
    // location permission prompt; on every visit after that (granted or denied), it silently
    // resolves/no-ops with no repeat prompt. See `requestAndReportUserLocation`.
    // The map bundle owns this helper and is intentionally loaded only on the
    // feed. Other Mini App pages must still finish mounting their shared
    // header and tab bar when that optional bundle is absent.
    if (typeof requestAndReportUserLocation === "function") {
      requestAndReportUserLocation();
    }
    applyTelegramTheme(tg);
    applyOptionalMapTheme();
    applyTelegramSafeAreaInsets(tg);
    if (typeof tg.onEvent === "function") {
      tg.onEvent("themeChanged", () => {
        applyTelegramTheme(tg);
        applyOptionalMapTheme();
        // Keeps the header toggle's icon/label correct if Telegram's theme flips while a user
        // has no manual override set — currentUiTheme() falls back to tg.colorScheme (see
        // uydosh-map-pins.js), manual overrides still win regardless of this event firing.
        document.dispatchEvent(new CustomEvent("uydosh:themechange"));
      });
      tg.onEvent("contentSafeAreaChanged", () => {
        applyTelegramSafeAreaInsets(tg);
        syncMobileHeaderLayout();
        reflowActiveMaps();
        window.UyDoshFeedMap?.scheduleSyncFeedMapPanelHeight?.();
      });
      tg.onEvent("safeAreaChanged", () => {
        applyTelegramSafeAreaInsets(tg);
        syncMobileHeaderLayout();
        reflowActiveMaps();
        window.UyDoshFeedMap?.scheduleSyncFeedMapPanelHeight?.();
      });
      tg.onEvent("viewportChanged", () => {
        applyTelegramSafeAreaInsets(tg);
        syncMobileHeaderLayout();
        reflowActiveMaps();
        window.UyDoshFeedMap?.scheduleSyncFeedMapPanelHeight?.();
      });
    }
    requestAnimationFrame(() => {
      applyTelegramSafeAreaInsets(tg);
      syncMobileHeaderLayout();
    });
    setTimeout(() => {
      applyTelegramSafeAreaInsets(tg);
      syncMobileHeaderLayout();
    }, 150);
  }
  if (!isMiniApp()) return false;
  restoreWebsiteSession();
  document.documentElement.classList.add("mini-app");
  // Prevent double-tap zoom throughout the Mini App. This must run globally:
  // a double tap on any free area should never scale the page.
  preventMiniAppDoubleTapZoom();
  applyOptionalMapTheme();
  ensureMiniAppSafeAreaStyles();
  applyTelegramSafeAreaInsets(tg);
  bindMiniAppInternalNav();
  bindMiniAppBackSwipe();
  mountAllMiniAppHeaders();
  mountMiniAppTabbar();
  revealAdminHostelTools();
  syncMobileHeaderLayout();
  // Fire-and-forget: reveals a green dot on the account menu's "Profile" item
  // once the profile fetch resolves, if the user hasn't filled anything in yet.
  afterFeedPaint(maybeShowProfileMenuBadge);
  afterFeedPaint(refreshWebsiteHeaderAvatar);
  afterFeedPaint(maybeShowJoinRequestNavBadge);
  for (const el of document.querySelectorAll("[data-hide-in-mini-app]")) {
    if (
      document.documentElement.classList.contains("web-browser") &&
      el.matches("[data-mini-app-back], .back")
    ) {
      continue;
    }
    el.setAttribute("hidden", "");
  }
  for (const el of document.querySelectorAll("[data-mini-app-home]")) {
    el.setAttribute("href", appFeedPath());
  }
  syncWebsiteBrowserLayout();
  mountWebsiteSignIn();
  void finishWebsiteGoogleRedirect();
  void restoreWebsiteGoogleSession();
  if (!window.__uydoshWebsiteSignInBound) {
    window.__uydoshWebsiteSignInBound = true;
    window.addEventListener("pageshow", () => {
      restoreWebsiteSession();
      mountWebsiteSignIn();
    });
  }
  // Custom back links are hidden in Mini App — Telegram header BackButton handles navigation.
  // for (const el of document.querySelectorAll('[data-mini-app-back]')) {
  //   el.setAttribute('href', MINI_APP_FEED_PATH);
  // }
  afterFeedPaint(initMetaPixel);
  const scheduleAnalytics = window.requestIdleCallback
    ? (fn) => window.requestIdleCallback(fn, { timeout: 2500 })
    : (fn) => window.setTimeout(fn, 1200);
  scheduleAnalytics(() => {
    initMiniAppAnalytics().then((ok) => {
      if (!ok) return;
      const path = location.pathname || "";
      if (/create\.html/i.test(path) || /\/telegram\/create\/?$/i.test(path)) {
        logMiniAppScreen("telegram_create_listing");
      } else if (/chat\.html/i.test(path)) {
        logMiniAppScreen("telegram_group_chat");
      } else if (!/listing\.html/i.test(path)) {
        logMiniAppScreen("telegram_feed");
      }
    });
  });
  return true;
}

Object.assign(window.UyDosh, {
  isMiniApp,
  isInsideTelegramHost,
  websiteAuthMessage,
  mountWebsiteLoginPanel,
  openWebsiteLoginSheet,
  isTelegramMobile,
  isTelegramDesktop,
  listingPageUrl,
  chatPageUrl,
  profilePageUrl,
  miniAppBackTargetFromUrl,
  feedPageUrl,
  createPageUrl,
  bindMiniAppInternalNav,
  initTelegramMiniApp,
  mountBirthYearWheel,
  bindMiniAppHapticFeedback,
  redirectFromMiniAppStartParam,
  mountMiniAppHeader,
  mountAllMiniAppHeaders,
  mountMiniAppTabbar,
  refreshMiniAppTabbarUnread,
  miniAppHeaderHtml,
  MINI_APP_ACCOUNT_PATH,
  MINI_APP_GROUPS_PATH,
  MINI_APP_FAVORITES_PATH,
  MINI_APP_CREATE_PATH,
  MINI_APP_CHATS_PATH,
  MINI_APP_HOSTELS_PATH,
  MINI_APP_HOSTEL_CREATE_PATH,
  MINI_APP_PROFILE_PATH,
  maybeShowProfileNudge,
  dismissProfileNudge,
  maybeShowProfileMenuBadge,
  maybeShowJoinRequestNavBadge,
  hideJoinRequestNavBadge,
  hideProfileMenuBadge,
  isProfileEmpty,
  isProfileFullyPopulated,
  initMiniAppAnalytics,
  logMiniAppEvent,
  logMiniAppScreen,
  MINI_APP_FEED_PATH,
  showMiniAppSessionRevokedScreen,
  showToast: showMiniAppToast,
  hideToast: hideMiniAppToast,
});

/** Shared branded loading state; the label remains available to screen readers. */
UyDosh.loadingMarkup = function(label = UyDosh.t('feed.loading')) {
  return `<span class="uydosh-loading" role="status" aria-label="${UyDosh.escapeHtml(label)}"><span class="loading-spinner" aria-hidden="true"></span></span>`;
};
