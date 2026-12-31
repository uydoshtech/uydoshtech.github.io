// UyDosh Web — network layer: JSON fetch helpers, Telegram initData/session
// persistence, listings/amenities/locations CRUD, photo upload + resize, and
// the lazy Yandex Maps module loader.
// Depends on uydosh-core.js (API_BASE). Load after it.

async function fetchJson(path, params, { cache } = {}) {
  const url = new URL(`${API_BASE}${path}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null) continue;
      url.searchParams.set(k, String(v));
    }
  }
  if (path === "/listings" && window.uydoshFirstFeed) {
    const early = window.uydoshFirstFeed;
    delete window.uydoshFirstFeed;
    if (early.url === url.toString() && Date.now() - early.started < 15000) {
      const data = await early.data;
      if (Array.isArray(data?.listings)) return data;
    }
  }
  const res = await fetch(url.toString(), {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: cache || "default",
  });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// Small, per-WebView cache. Never cache failures or share private data across users.
const GROUP_CACHE_KEY = 'uydosh_group_data_v1';
const groupDataPending = new Map();
let groupDataEpoch = 0;
let groupDataMemory = null;
function clearGroupDataCache() {
  groupDataEpoch++;
  groupDataPending.clear();
  groupDataMemory = {};
  try { sessionStorage.removeItem(GROUP_CACHE_KEY); } catch { /* memory-only mode */ }
}
// A page restored from the back-forward cache keeps the JS heap from before
// the profile save. That save cleared sessionStorage in the other page, so
// drop the restored memory copy and read storage again on the next fetch.
function discardRestoredGroupDataMemory() {
  groupDataPending.clear();
  groupDataMemory = null;
}
function groupDataEntries() {
  if (!groupDataMemory) {
    try { groupDataMemory = JSON.parse(sessionStorage.getItem(GROUP_CACHE_KEY) || '{}'); } catch { groupDataMemory = {}; }
    if (!groupDataMemory || typeof groupDataMemory !== 'object' || Array.isArray(groupDataMemory)) groupDataMemory = {};
  }
  return groupDataMemory;
}
function persistGroupData() {
  const entries = Object.entries(groupDataEntries()).filter(([, entry]) => Date.now() - entry.time < 300000)
    .sort((a, b) => b[1].time - a[1].time).slice(0, 60);
  groupDataMemory = Object.fromEntries(entries);
  try { sessionStorage.setItem(GROUP_CACHE_KEY, JSON.stringify(groupDataMemory)); } catch { /* quota/storage unavailable: keep memory cache */ }
}
function rememberGroupData(resource, value) {
  const user = getSessionUserId();
  const token = getSessionToken();
  if (!user || !token) return;
  const key = JSON.stringify([API_BASE, user, getLang(), resource]);
  groupDataEntries()[key] = { time: Date.now(), value: JSON.parse(JSON.stringify(value)) };
  persistGroupData();
}
function cachedGroupData(resource, load, { onUpdate, onError, staleWhileRevalidate = true, fresh = false } = {}) {
  const user = getSessionUserId();
  const token = getSessionToken();
  if (!user || !token) return load();
  const key = JSON.stringify([API_BASE, user, getLang(), resource]);
  const entries = groupDataEntries();
  const cached = entries[key];
  const age = cached ? Date.now() - cached.time : Infinity;
  const clone = value => JSON.parse(JSON.stringify(value));
  if (!fresh && age >= 0 && age < 45000) return Promise.resolve(clone(cached.value));
  // A request started before the profile save must not satisfy a fresh read.
  if (fresh) groupDataPending.delete(key);
  let pending = groupDataPending.get(key);
  if (!pending) {
    const epoch = groupDataEpoch;
    pending = Promise.resolve().then(load).then(value => {
      if (epoch !== groupDataEpoch || user !== getSessionUserId() || token !== getSessionToken()) {
        throw Object.assign(new Error('Superseded cache request'), { superseded: true });
      }
      groupDataEntries()[key] = { time: Date.now(), value: clone(value) };
      persistGroupData();
      return value;
    }).catch(error => {
      if (epoch !== groupDataEpoch || user !== getSessionUserId() || token !== getSessionToken()) {
        throw Object.assign(new Error('Superseded cache request'), { superseded: true });
      }
      if ([401, 403, 404].includes(error.status)) clearGroupDataCache();
      throw error;
    }).finally(() => {
      if (groupDataPending.get(key) === pending) groupDataPending.delete(key);
    });
    groupDataPending.set(key, pending);
  }
  if (!fresh && staleWhileRevalidate && age >= 0 && age < 300000) {
    pending.then(value => onUpdate?.(clone(value)), error => onError?.(error)).catch(() => {});
    return Promise.resolve(clone(cached.value));
  }
  return pending.then(clone);
}

const SESSION_STORAGE_KEY = "uydosh_session_token";
if (typeof window !== "undefined") {
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    discardRestoredGroupDataMemory();
  });
}
const TG_INIT_DATA_KEY = "uydosh_tg_init_data";
const TG_INIT_DATA_MAX_AGE_SEC = 86400;

function readPersistedTelegramInitData() {
  try {
    return String(sessionStorage.getItem(TG_INIT_DATA_KEY) ?? "").trim();
  } catch {
    return "";
  }
}

function persistTelegramInitData(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return;
  try {
    sessionStorage.setItem(TG_INIT_DATA_KEY, value);
  } catch {
    /* ignore */
  }
}

function clearPersistedTelegramInitData() {
  try {
    sessionStorage.removeItem(TG_INIT_DATA_KEY);
  } catch {
    /* ignore */
  }
}

/** Parse auth_date from initData; returns null when hash/auth_date are missing. */
function parseTelegramInitDataAuthDate(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return null;
  try {
    const params = new URLSearchParams(value);
    if (!params.get("hash")?.trim()) return null;
    const authDate = Number(params.get("auth_date"));
    if (!Number.isFinite(authDate) || authDate <= 0) return null;
    return authDate;
  } catch {
    return null;
  }
}

/** Client-side freshness check (matches backend maxAgeSec). */
function isTelegramInitDataUsable(
  raw,
  { nowSec = Math.floor(Date.now() / 1000) } = {},
) {
  const value = String(raw ?? "").trim();
  if (!value || value.length < 20) return false;
  const authDate = parseTelegramInitDataAuthDate(value);
  if (authDate == null) return false;
  return nowSec - authDate <= TG_INIT_DATA_MAX_AGE_SEC;
}

/** initData from Telegram WebApp, persisted for multi-page in-app navigation. */
function getTelegramInitData() {
  const fresh = String(window.Telegram?.WebApp?.initData ?? "").trim();
  const cached = readPersistedTelegramInitData();
  const freshOk = isTelegramInitDataUsable(fresh);
  const cachedOk = isTelegramInitDataUsable(cached);

  if (freshOk) {
    persistTelegramInitData(fresh);
    return fresh;
  }
  if (cachedOk) return cached;
  if (cached && !cachedOk) clearPersistedTelegramInitData();
  return "";
}

function clearTelegramInitData() {
  clearPersistedTelegramInitData();
}

// --- Single active Mini App instance per Telegram user -------------------
// See backend TelegramMiniAppSessionService: exactly one `instance_id` may be
// "active" per Telegram user at a time. On launch we mint one, register it
// via `startTelegramMiniAppSession`, then keep it alive with a ~10s
// heartbeat. Opening the Mini App again elsewhere (or on the initial launch
// racing this one) revokes whichever instance loses — see
// `onMiniAppSessionRevoked` (wired up in uydosh-mini-app.js) for how the
// loser reacts.

const MINI_APP_INSTANCE_ID_KEY = "uydosh_mini_app_instance_id";
const MINI_APP_HEARTBEAT_INTERVAL_MS = 10_000;
const MINI_APP_SOCKET_IO_SRC = "https://cdn.socket.io/4.7.5/socket.io.min.js";

function generateMiniAppInstanceId() {
  try {
    if (typeof crypto?.randomUUID === "function") return crypto.randomUUID();
  } catch {
    /* ignore */
  }
  return `mai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Stable id for this Mini App launch (tab/WebView), minted once and cached
 * for the rest of this browsing session — NOT shared across separate
 * launches, which is exactly the point: each launch races to become the
 * single "active" instance for its Telegram user (see
 * `startTelegramMiniAppSession`).
 */
function getOrCreateMiniAppInstanceId() {
  try {
    const existing = sessionStorage.getItem(MINI_APP_INSTANCE_ID_KEY);
    if (existing) return existing;
  } catch {
    /* ignore */
  }
  const id = generateMiniAppInstanceId();
  try {
    sessionStorage.setItem(MINI_APP_INSTANCE_ID_KEY, id);
  } catch {
    /* ignore */
  }
  return id;
}

let _miniAppSessionRevokedHandler = null;
let _miniAppHeartbeatTimer = null;
let _miniAppSocket = null;
let _miniAppSessionRevoked = false;

/**
 * Registers the callback invoked (at most once) when this instance's session
 * is revoked — either by an explicit `session_revoked` socket push or a 409
 * from the heartbeat. See `handleMiniAppSessionRevoked` in uydosh-mini-app.js
 * for the actual blocking-screen UI. `details` (when known) describes the
 * device/session that took over — see `describeTelegramMiniAppDevice`
 * server-side — as `{ device?: string, startedAt?: string }`.
 */
function onMiniAppSessionRevoked(handler) {
  _miniAppSessionRevokedHandler =
    typeof handler === "function" ? handler : null;
}

function _triggerMiniAppSessionRevoked(reason, details = null) {
  if (_miniAppSessionRevoked) return;
  _miniAppSessionRevoked = true;
  clearGroupDataCache();
  stopMiniAppHeartbeatLoop();
  if (_miniAppSocket) {
    try {
      _miniAppSocket.disconnect();
    } catch {
      /* ignore */
    }
    _miniAppSocket = null;
  }
  _miniAppSessionRevokedHandler?.(reason, details || {});
}

/** True once this tab's Mini App instance has been superseded by another one. */
function isMiniAppSessionRevoked() {
  return _miniAppSessionRevoked;
}

let _socketIoClientPromise = null;

/** Lazy-loads the Socket.IO client from CDN — only Mini App pages need it. */
function loadSocketIoClient() {
  if (window.io) return Promise.resolve(window.io);
  if (_socketIoClientPromise) return _socketIoClientPromise;
  _socketIoClientPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = MINI_APP_SOCKET_IO_SRC;
    script.async = true;
    script.onload = () => {
      if (window.io) resolve(window.io);
      else {
        _socketIoClientPromise = null;
        reject(new Error("socket.io client missing after load"));
      }
    };
    script.onerror = () => {
      _socketIoClientPromise = null;
      reject(new Error("Failed to load socket.io client"));
    };
    document.head.appendChild(script);
  });
  return _socketIoClientPromise;
}

/**
 * Connects to the backend's Mini App realtime channel for an immediate
 * `session_revoked` push (see TelegramMiniAppRealtimeService server-side) —
 * the ~10s heartbeat is the fallback for whenever this socket is dropped
 * (backgrounded tab, flaky network). Best-effort: never throws.
 */
async function connectMiniAppSessionSocket(instanceId) {
  try {
    const io = await loadSocketIoClient();
    if (_miniAppSocket) {
      try {
        _miniAppSocket.disconnect();
      } catch {
        /* ignore */
      }
    }
    _miniAppSocket = io(API_BASE, {
      path: "/telegram-mini-app/socket.io",
      transports: ["websocket", "polling"],
      auth: { instanceId },
      reconnection: true,
    });
    _miniAppSocket.on("connect", () => ensureFriendSocketAuth());
    _miniAppSocket.on("friend_location", (payload) =>
      dispatchFriendLocation("upsert", payload),
    );
    _miniAppSocket.on("friend_location_removed", (payload) =>
      dispatchFriendLocation("remove", payload),
    );
    _miniAppSocket.on("session_revoked", (payload) =>
      _triggerMiniAppSessionRevoked("socket", payload),
    );
  } catch (err) {
    console.warn("[UyDosh] Mini App realtime connect failed", err);
  }
}

function startMiniAppHeartbeatLoop() {
  if (_miniAppHeartbeatTimer) return;
  _miniAppHeartbeatTimer = setInterval(
    sendTelegramMiniAppHeartbeat,
    MINI_APP_HEARTBEAT_INTERVAL_MS,
  );
}

function stopMiniAppHeartbeatLoop() {
  if (_miniAppHeartbeatTimer) {
    clearInterval(_miniAppHeartbeatTimer);
    _miniAppHeartbeatTimer = null;
  }
}

/**
 * POST /app/telegram-mini-app-session/heartbeat — keeps this instance marked
 * alive. A 409 `{ code: 'SESSION_REVOKED' }` means a different instance has
 * taken over for this Telegram user; any other failure (network hiccup,
 * transient 5xx) is ignored so a flaky connection doesn't tear down a still
 * legitimately-active session.
 */
async function sendTelegramMiniAppHeartbeat() {
  if (_miniAppSessionRevoked) return;
  const initData = getTelegramInitData();
  if (!initData) return;
  const instanceId = getOrCreateMiniAppInstanceId();
  try {
    const res = await fetch(
      `${API_BASE}/app/telegram-mini-app-session/heartbeat`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ init_data: initData, instance_id: instanceId }),
      },
    );
    if (res.status === 409) {
      let payload = null;
      try {
        payload = await res.json();
      } catch {
        /* ignore */
      }
      if (payload?.code === "SESSION_REVOKED") {
        _triggerMiniAppSessionRevoked("heartbeat", payload);
      }
    }
  } catch (err) {
    console.warn("[UyDosh] Mini App heartbeat failed", err);
  }
}

/**
 * POST /app/telegram-mini-app-session/start — registers this launch's
 * instance id as the single active one for the current Telegram user,
 * revoking any other instance previously active for them. Call once on
 * startup (see `initTelegramMiniApp`). Best-effort: swallows failures (no
 * Telegram identity yet, offline) since it must never block app startup —
 * "important" API calls independently re-check instance validity server-side.
 */
async function startTelegramMiniAppSession() {
  const initData = getTelegramInitData();
  if (!initData) return false;
  const instanceId = getOrCreateMiniAppInstanceId();
  // Telegram's own `platform` (e.g. `ios`, `android`, `tdesktop`, `web`) is a
  // much more reliable device signal than sniffing the User-Agent, which the
  // backend also has as a fallback (see describeTelegramMiniAppDevice) — used
  // to label this session for display if it ever supersedes another instance.
  const platform = window.Telegram?.WebApp?.platform || undefined;
  try {
    const res = await fetch(`${API_BASE}/app/telegram-mini-app-session/start`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        init_data: initData,
        instance_id: instanceId,
        platform,
      }),
    });
    if (!res.ok) return false;
    connectMiniAppSessionSocket(instanceId);
    startMiniAppHeartbeatLoop();
    return true;
  } catch (err) {
    console.warn("[UyDosh] Failed to start Mini App session", err);
    return false;
  }
}

function getSessionToken() {
  try {
    return sessionStorage.getItem(SESSION_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function setSessionToken(token) {
  if (token !== getSessionToken()) clearGroupDataCache();
  try {
    if (token) sessionStorage.setItem(SESSION_STORAGE_KEY, token);
    else sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  if (token) UyDosh.hydratePriceDisplayCurrency?.();
}

const SESSION_USER_ID_KEY = "uydosh_session_user_id";

/** The app-side numeric user id behind the current session token (see `setSessionUserId`), used to detect e.g. listing ownership without a dedicated "whoami" round trip. */
function getSessionUserId() {
  try {
    const raw = sessionStorage.getItem(SESSION_USER_ID_KEY);
    const id = raw ? Number(raw) : NaN;
    return Number.isFinite(id) ? id : null;
  } catch {
    return null;
  }
}

function setSessionUserId(id) {
  if (Number(id) !== Number(getSessionUserId())) clearGroupDataCache();
  try {
    if (id != null && Number.isFinite(Number(id))) {
      sessionStorage.setItem(SESSION_USER_ID_KEY, String(Number(id)));
    } else {
      sessionStorage.removeItem(SESSION_USER_ID_KEY);
    }
  } catch {
    /* ignore */
  }
}

const SESSION_USER_ROLE_KEY = "uydosh_session_user_role";

/** The app-side `users.role` behind the current session (see `setSessionUserRole`) —
 * used client-side only for UI gating (e.g. showing the admin "Edit" button below);
 * every admin-only endpoint re-checks the role itself from verified initData, so this
 * is never trusted as the actual authorization boundary. */
function getSessionUserRole() {
  try {
    return sessionStorage.getItem(SESSION_USER_ROLE_KEY) || null;
  } catch {
    return null;
  }
}

function setSessionUserRole(role) {
  try {
    if (typeof role === "string" && role)
      sessionStorage.setItem(SESSION_USER_ROLE_KEY, role);
    else sessionStorage.removeItem(SESSION_USER_ROLE_KEY);
  } catch {
    /* ignore */
  }
}

/** Client-side-only convenience for gating admin UI — see `getSessionUserRole` above. */
function isAdmin() {
  return getSessionUserRole() === "admin";
}

/** Managers and moderators can use staff screens, but not secret admin data. */
function isModerationStaff() {
  const role = getSessionUserRole();
  return role === "admin" || role === "manager" || role === "moderator";
}

async function fetchJsonAuth(path, { method = "GET", body, params } = {}) {
  const token = getSessionToken();
  if (!token) {
    const err = new Error("Not authenticated");
    err.status = 401;
    throw err;
  }
  const url = new URL(`${API_BASE}${path}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null) continue;
      url.searchParams.set(k, String(v));
    }
  }
  const headers = {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
  };
  const init = { method, headers };
  if (body != null) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  const res = await fetch(url.toString(), init);
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  // Recording a view races the compatibility panel's member/profile requests.
  // It changes only the view counter, so leave those requests intact.
  const isView = method === 'POST' && /^\/listings\/[^/]+\/record-view$/.test(path);
  if (!isView && method !== 'GET' && /^\/(listings|profiles)(?:\/|$)/.test(path)) clearGroupDataCache();
  return payload;
}

/**
 * Single in-flight `POST /users/telegram-webapp-auth` shared by every caller
 * (see `authenticateTelegramMiniApp`). Page startup fires several independent
 * fire-and-forget tasks (profile badge/nudge, favorites checks, …) that each
 * try to authenticate; without this they'd race and, for a brand-new user,
 * trip the backend's unique-constraint fallback on the silent profile create.
 */
let telegramMiniAppAuthInFlight = null;

/** Authenticate via Telegram Mini App initData; stores session token on success.
 * Concurrent calls share one request instead of each hitting the backend. */
function authenticateTelegramMiniApp() {
  if (!telegramMiniAppAuthInFlight) {
    telegramMiniAppAuthInFlight = doAuthenticateTelegramMiniApp().finally(
      () => {
        telegramMiniAppAuthInFlight = null;
      },
    );
  }
  return telegramMiniAppAuthInFlight;
}

async function doAuthenticateTelegramMiniApp() {
  const initData = getTelegramInitData();
  if (!initData) {
    const err = new Error("Telegram initData missing");
    err.status = 401;
    throw err;
  }
  const res = await fetch(`${API_BASE}/users/telegram-webapp-auth`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ init_data: initData }),
  });
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    if (res.status === 401) clearTelegramInitData();
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  if (payload?.sessionToken) setSessionToken(payload.sessionToken);
  if (payload?.user?.id != null) setSessionUserId(payload.user.id);
  setSessionUserRole(payload?.user?.role ?? null);
  if (payload?.showProfileOnboarding && typeof showProfileOnboarding === "function") {
    void showProfileOnboarding(Number(payload.user.id), payload.profile)
      .catch(() => console.warn("Profile onboarding unavailable"));
  }
  return payload;
}

/**
 * Ensures a session token is available for endpoints that only accept the generic
 * Bearer-token auth (e.g. `/favorites/*`, shared with the mobile app) rather than a
 * dedicated `init_data`-verifying endpoint. Authenticates via Telegram initData on
 * first use and caches the resulting session token for the rest of the tab's session.
 * Returns false when there's no usable Telegram identity to authenticate with.
 */
async function ensureTelegramMiniAppSession() {
  if (getSessionToken()) {
    if (!getSessionUserId()) {
      try {
        const me = await fetchJsonAuth("/users/me");
        if (me?.id != null) setSessionUserId(me.id);
        if (me?.role) setSessionUserRole(me.role);
      } catch (err) {
        console.warn("[UyDosh] Could not restore session user", err);
      }
    }
    void syncFriendLocationBroadcast();
    return Boolean(getSessionToken());
  }
  if (!getTelegramInitData()) return false;
  try {
    await authenticateTelegramMiniApp();
    const ready = Boolean(getSessionToken());
    if (ready) void syncFriendLocationBroadcast();
    return ready;
  } catch {
    return false;
  }
}

/** Whether the current Mini App user has favorited a listing (reuses the shared favorites API). */
function checkListingFavorited(listingId) {
  return fetchJsonAuth(`/favorites/check/${encodeURIComponent(listingId)}`);
}

/** Toggle favorite status for a listing (reuses the shared favorites API). */
function toggleListingFavorite(listingId) {
  return fetchJsonAuth(`/favorites/toggle/${encodeURIComponent(listingId)}`, {
    method: "PUT",
  });
}

/** List the current Mini App user's favorited listings (reuses the shared favorites API). */
function fetchFavoriteListings({ page = 1, limit = 100 } = {}) {
  return fetchJsonAuth("/favorites", { params: { page, limit } });
}

/**
 * Whether the current Mini App user's linked Telegram identity matches the original
 * poster of a scraped listing (still owned by the import service account) and can
 * therefore claim it. Returns `{ eligible: boolean }`.
 */
function checkListingClaimEligibility(listingId) {
  return fetchJsonAuth(
    `/listings/${encodeURIComponent(listingId)}/claim-eligibility`,
  );
}

/** Claim a scraped listing that matches the current user's Telegram identity. */
function claimListing(listingId) {
  return fetchJsonAuth(`/listings/${encodeURIComponent(listingId)}/claim`, {
    method: "POST",
  });
}

/**
 * Records the Mini App user's device location, verified server-side via initData (no
 * session required). Fire-and-forget: swallows failures since it's called from a
 * best-effort background flow (see autoRequestUserLocation in yandex-map.js) and must
 * never surface an error to the user.
 *
 * @param {string} [contactRaw] Optional raw `response` string from a successful
 *   `Telegram.WebApp.requestContact()` share (see `requestTelegramContactShare`),
 *   verified independently server-side and stored on this same location row.
 */
async function reportTelegramMiniAppLocation(latitude, longitude, contactRaw) {
  const initData = getTelegramInitData();
  if (!initData) return false;
  try {
    const body = {
      init_data: initData,
      instance_id: getOrCreateMiniAppInstanceId(),
      latitude,
      longitude,
    };
    if (contactRaw) body.contact = contactRaw;
    const res = await fetch(`${API_BASE}/app/telegram-mini-app-location`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch (err) {
    console.warn("[UyDosh] Failed to report Mini App location", err);
    return false;
  }
}

/**
 * Wraps `Telegram.WebApp.requestContact()` (native "share phone number" consent popup)
 * in a Promise. Resolves with the raw, signable `response` string (never `responseUnsafe`
 * — see Telegram docs) on share, or `null` if the user cancels/declines or the method is
 * unavailable (e.g. desktop client, old app version).
 */
function requestTelegramContactShare() {
  const tg = window.Telegram?.WebApp;
  if (typeof tg?.requestContact !== "function") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      tg.requestContact((success, response) => {
        resolve(
          success && response?.status === "sent" ? response.response : null,
        );
      });
    } catch (err) {
      console.warn("[UyDosh] requestContact failed", err);
      resolve(null);
    }
  });
}

/**
 * Reads the phone number out of a raw contact-share `response` string (see
 * `requestTelegramContactShare`). The string is a query string (structurally identical
 * to initData) with a JSON-encoded `contact` field, e.g. `contact=<json>&auth_date=...
 * &hash=...` — NOT bare JSON, so it must be parsed as a query string first.
 */
function phoneNumberFromContactShareResponse(contactRaw) {
  if (!contactRaw) return "";
  try {
    const contactJson = new URLSearchParams(contactRaw).get("contact");
    if (!contactJson) return "";
    const parsed = JSON.parse(contactJson);
    return typeof parsed?.phone_number === "string"
      ? parsed.phone_number.trim()
      : "";
  } catch {
    return "";
  }
}

/** Persists the account's phone number (e.g. shared via `requestTelegramContactShare`). */
function updateMyPhoneNumber(phoneNumber) {
  return fetchJsonAuth("/users/me/phone-number", {
    method: "PATCH",
    body: { phone_number: phoneNumber },
  });
}

/** Complaint reasons for reporting a listing (public, shared with mobile app). */
function fetchComplaintCategories() {
  return fetchJson("/complaint-categories");
}

/** Submit a complaint about a listing (reuses the shared complaints API, same as mobile app). */
function createComplaint({ listingId, categoryId, text }) {
  const body = {
    listing_id: Number(listingId),
    category_id: Number(categoryId),
  };
  const trimmedText = String(text ?? "").trim();
  if (trimmedText) body.text = trimmedText;
  return fetchJsonAuth("/complaints", { method: "POST", body });
}

/** Complaint count for a listing (public, no auth) — drives the listing detail page's complaints warning button. */
function fetchListingComplaintsCount(listingId) {
  return fetchJson("/complaints/counts-by-listing", { listing_id: listingId });
}

/**
 * Complaints for a listing, including each complainant's name/avatar (public, no
 * auth — same `GET /complaints` endpoint the mobile app falls back to). Used to
 * render the "grouped by user" complaints sheet.
 */
function fetchListingComplaints(listingId, { limit = 100 } = {}) {
  return fetchJson("/complaints", { listing_id: listingId, limit });
}

function fetchSubwayStationsByLine(lineId, lang = getLang()) {
  return fetchJson(`/subway-stations/line/${encodeURIComponent(lineId)}`, {
    language: lang,
  });
}

/** All Tashkent metro stations (every line) — used by the mini app map's metro layer. */
function fetchSubwayStations(lang = getLang()) {
  return fetchJson("/subway-stations", { language: lang });
}

function fetchLocations({ page = 1, limit = 200, language = getLang() } = {}) {
  return fetchJson("/locations", { page, limit, language });
}

/**
 * Id → {id, name, short_name} lookups for districts/subway stations, cached per language.
 * Warmed by the feed map (see `warmLocationSubwayCaches`) as soon as it opens, so that by the
 * time the user taps a pin the map-pin tooltip (`mapPinTooltipCardHtml` in uydosh-core.js) can
 * resolve the district/metro-station name synchronously from the pin's own `location_id`/
 * `subway_station_id` — both already present on the lightweight `/listings/map` pin payload —
 * instead of waiting on a full `GET /listings/:id` round trip just to display two short labels.
 * The full listing fetch still happens (for photos/description/etc) and still "corrects" the
 * tooltip once it lands, but the visible pop-in most people notice (location/metro appearing a
 * beat after the price/photo) goes away for pins whose lookups are already cached.
 */
const locationsByIdCache = new Map();
const locationsLoadPromiseByLang = new Map();
const subwayStationsByIdCache = new Map();
const subwayStationsLoadPromiseByLang = new Map();

function loadLocationsLookup(lang = getLang()) {
  if (locationsByIdCache.has(lang))
    return Promise.resolve(locationsByIdCache.get(lang));
  let promise = locationsLoadPromiseByLang.get(lang);
  if (!promise) {
    promise = fetchLocations({ page: 1, limit: 200, language: lang })
      .then((data) => {
        const byId = new Map();
        for (const loc of Array.isArray(data?.locations)
          ? data.locations
          : []) {
          const id = Number(loc?.id);
          if (id > 0) byId.set(id, loc);
        }
        locationsByIdCache.set(lang, byId);
        return byId;
      })
      .finally(() => locationsLoadPromiseByLang.delete(lang));
    locationsLoadPromiseByLang.set(lang, promise);
  }
  return promise;
}

function loadSubwayStationsLookup(lang = getLang()) {
  if (subwayStationsByIdCache.has(lang))
    return Promise.resolve(subwayStationsByIdCache.get(lang));
  let promise = subwayStationsLoadPromiseByLang.get(lang);
  if (!promise) {
    promise = fetchSubwayStations(lang)
      .then((stations) => {
        const byId = new Map();
        for (const station of Array.isArray(stations) ? stations : []) {
          const id = Number(station?.id);
          if (id > 0) byId.set(id, station);
        }
        subwayStationsByIdCache.set(lang, byId);
        return byId;
      })
      .finally(() => subwayStationsLoadPromiseByLang.delete(lang));
    subwayStationsLoadPromiseByLang.set(lang, promise);
  }
  return promise;
}

/** Best-effort — pins simply fall back to the per-listing fetch if this hasn't landed yet. */
function warmLocationSubwayCaches(lang = getLang()) {
  return Promise.all([
    loadLocationsLookup(lang).catch(() => null),
    loadSubwayStationsLookup(lang).catch(() => null),
  ]);
}

function getCachedLocationById(locationId, lang = getLang()) {
  const id = Number(locationId);
  if (!(id > 0)) return null;
  return locationsByIdCache.get(lang)?.get(id) ?? null;
}

function getCachedSubwayStationById(stationId, lang = getLang()) {
  const id = Number(stationId);
  if (!(id > 0)) return null;
  return subwayStationsByIdCache.get(lang)?.get(id) ?? null;
}

function fetchAmenitiesOrdered() {
  return fetchJson("/amenities/ordered");
}

/**
 * Server-side kill switch for the Gemini "improve description"/"translate" UI (admin
 * toggle) — mirrors the mobile app's `ClientGeminiListingUiConfig`. Best-effort: any
 * failure (network, etc.) defaults to visible, same as the mobile client.
 */
function fetchGeminiListingUiHidden() {
  return fetchJson("/app/settings/gemini-listing-ui-hidden")
    .then((data) => data?.hidden === true)
    .catch(() => false);
}

/**
 * "Improve with AI" for the create/edit listing description field — the same Gemini-backed
 * endpoint the mobile app's `GeminiService.enhanceListingDescription` calls
 * (`POST /gemini/improve-listing`), a same-language clarity/grammar pass only. Requires an
 * authenticated session (see `fetchJsonAuth`); rejects with `err.status`/`err.payload.code`
 * set so the caller can distinguish auth (401), quota (403 `gemini_quota_exceeded`), and
 * feature-disabled (403 `gemini_listing_ui_disabled`) cases.
 */
function translateListingDescription(text, targetLanguageCode) {
  return fetchJsonAuth("/app/gemini/translate-listing", {
    method: "POST",
    body: { text, targetLanguageCode },
  });
}

function saveDescriptionTranslation(listingId, targetLanguageCode, translatedText) {
  return fetchJsonAuth(`/listings/${encodeURIComponent(listingId)}/description-translations`, {
    method: "POST",
    body: { targetLanguageCode, translatedText },
  });
}

function improveListingDescription(text) {
  return fetchJsonAuth("/app/gemini/improve-listing", {
    method: "POST",
    body: { text },
  });
}

/**
 * Uploads a recorded description dictation clip for Whisper transcription — the same
 * endpoint the mobile app's `DescriptionDictationService` calls
 * (`POST /openai/transcribe-description`, multipart field `audio`). `blob` is a
 * browser-recorded `Blob` (see `MediaRecorder` in telegram-create.js); `filename` should
 * carry an extension matching `blob.type` (e.g. `.m4a`/`.webm`) purely for readability —
 * the server trusts `blob.type` (sent as the part's Content-Type) for the actual format.
 * Requires an authenticated session; rejects with `err.status` set (401 unauthenticated,
 * 503 not configured) so the caller can show the right message. Deliberately bypasses
 * `fetchJsonAuth`, which always JSON-encodes the body — this needs a real multipart
 * `FormData` request instead (the browser sets the correct boundary automatically as long
 * as `Content-Type` isn't set manually).
 */
async function transcribeDescriptionAudio(blob, filename, language) {
  const token = getSessionToken();
  if (!token) {
    const err = new Error("Not authenticated");
    err.status = 401;
    throw err;
  }
  const form = new FormData();
  form.append("audio", blob, filename);
  if (language) form.append("language", language);
  const res = await fetch(`${API_BASE}/app/openai/transcribe-description`, {
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    body: form,
  });
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

function createListing(body) {
  return fetchJsonAuth("/listings", { method: "POST", body });
}

/**
 * Reverse-geocodes coordinates into a human-readable address via the backend's
 * Yandex Geocoder proxy — used by the create-listing wizard's "Use current
 * location" address button. Requires a session token (see
 * `ensureTelegramMiniAppSession`/`authenticateTelegramMiniApp`). Resolves to
 * `{ addressText }`.
 */
function fetchReverseGeocodeAddress(latitude, longitude, lang = getLang()) {
  return fetchJsonAuth("/app/geosuggest/reverse", {
    params: { latitude, longitude, lang },
  });
}

/**
 * Address autocomplete hints via the backend's Yandex Geosuggest proxy — used
 * by the create-listing wizard's address field (see `bindAddressAutocomplete`
 * in telegram-create.js). `sessionToken` should be one random id per typing
 * session (Yandex billing groups a session's requests together). Resolves to
 * the raw upstream `{ results: [...] }` body — see `parseGeosuggestResults`.
 */
function fetchGeosuggest({
  text,
  sessionToken,
  lang = getLang(),
  results = 6,
}) {
  return fetchJsonAuth("/app/geosuggest/suggest", {
    params: { text, sessiontoken: sessionToken, lang, results },
  });
}

/**
 * Forward-geocodes a free-text address into coordinates via the backend's
 * Yandex Geocoder proxy — used by the roommate-needed create-listing
 * wizard's address field (see `resolveAddressLocation` in
 * telegram-create.js) to resolve `{ latitude, longitude }` once the author
 * picks/finishes typing an address, which in turn drives the "nearest metro
 * stations" suggestions there. Resolves to `{ latitude, longitude,
 * addressText }` (coordinates null on failure).
 */
function fetchGeocodeAddress({ text, lang = getLang() }) {
  return fetchJsonAuth("/app/geosuggest/geocode", { params: { text, lang } });
}

/**
 * Shared error-response handling for the Telegram Mini App `init_data`-verifying
 * endpoints below: clears a stale/expired initData on 401, and — since these are
 * all "important" requests gated on `instance_id` (see TelegramMiniAppSessionService
 * server-side) — triggers the blocking "session revoked" UI on a 409 `SESSION_REVOKED`
 * so the user isn't just shown a raw error for an action that can never succeed again
 * on this instance.
 */
function _handleMiniAppApiErrorPayload(res, payload) {
  if (res.status === 401) clearTelegramInitData();
  if (res.status === 409 && payload?.code === "SESSION_REVOKED") {
    _triggerMiniAppSessionRevoked("api");
  }
}

/** Create a listing from the Telegram Mini App (verify initData on submit). */
async function createListingFromTelegramMiniApp(listing) {
  const initData = getTelegramInitData();
  if (!initData && getSessionToken()) {
    return createListing(listing);
  }
  if (!initData) {
    const err = new Error("Telegram initData missing");
    err.status = 401;
    throw err;
  }
  const res = await fetch(`${API_BASE}/listings/telegram-miniapp`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      init_data: initData,
      instance_id: getOrCreateMiniAppInstanceId(),
      listing,
    }),
  });
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    _handleMiniAppApiErrorPayload(res, payload);
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  if (payload?.sessionToken) setSessionToken(payload.sessionToken);
  return payload;
}

/**
 * Create an App Clip room-scan session for a listing the caller owns.
 * Returns { scanSessionId, invocationUrl, expiresAt }; the invocation URL
 * launches the UyDosh App Clip via Telegram.WebApp.openLink().
 */
async function createListingScanSession(listingId) {
  const initData = getTelegramInitData();
  if (!initData) {
    const err = new Error("Telegram initData missing");
    err.status = 401;
    throw err;
  }
  const res = await fetch(
    `${API_BASE}/listings/${encodeURIComponent(listingId)}/scan-sessions`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ init_data: initData }),
    },
  );
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    _handleMiniAppApiErrorPayload(res, payload);
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

/**
 * Poll an App Clip room-scan session (public, token-authorized). Returns
 * { scanSessionId, listingId, status, roomScanGlbUrl?, ... }.
 */
async function fetchScanSession(scanSessionId) {
  const res = await fetch(
    `${API_BASE}/scan-sessions/${encodeURIComponent(scanSessionId)}`,
    {
      headers: { Accept: "application/json" },
    },
  );
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

/**
 * Update a listing from the Telegram Mini App (verify initData on submit).
 * Only the listing's own owner (resolved from initData) may edit it.
 */
async function updateListingFromTelegramMiniApp(listingId, listing) {
  const initData = getTelegramInitData();
  if (!initData) {
    const err = new Error("Telegram initData missing");
    err.status = 401;
    throw err;
  }
  const res = await fetch(
    `${API_BASE}/listings/telegram-miniapp/${encodeURIComponent(listingId)}`,
    {
      method: "PUT",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        init_data: initData,
        instance_id: getOrCreateMiniAppInstanceId(),
        listing,
      }),
    },
  );
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    _handleMiniAppApiErrorPayload(res, payload);
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

/**
 * Admin-only: fetch any listing (not just the caller's own) for editing, formatted the
 * same way as `fetchMyTelegramMiniAppListings` so it can be dropped straight into
 * `hydrateFormFromListing` on the create/edit page — mirrors `updateListingFromTelegramMiniApp`
 * above, just a GET. Only ever called after `isAdmin()` passes client-side; the backend
 * re-checks the admin role itself against verified initData either way.
 */
async function fetchListingForAdminEditFromTelegramMiniApp(listingId) {
  const initData = getTelegramInitData();
  if (!initData) {
    const err = new Error("Telegram initData missing");
    err.status = 401;
    throw err;
  }
  const res = await fetch(
    `${API_BASE}/listings/telegram-miniapp/${encodeURIComponent(listingId)}/for-admin-edit?${new URLSearchParams(
      {
        init_data: initData,
        instance_id: getOrCreateMiniAppInstanceId(),
      },
    )}`,
    { headers: { Accept: "application/json" } },
  );
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    _handleMiniAppApiErrorPayload(res, payload);
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

/**
 * Admin-only: repoint a listing to a different UyDosh account, identified by the
 * corrected owner's Telegram @username or phone number rather than a raw numeric user
 * id. Pass exactly one of `ownerTelegramUsername`/`ownerPhoneNumber`.
 */
async function reassignListingOwnerFromTelegramMiniApp(
  listingId,
  { ownerTelegramUsername, ownerPhoneNumber } = {},
) {
  const initData = getTelegramInitData();
  if (!initData) {
    const err = new Error("Telegram initData missing");
    err.status = 401;
    throw err;
  }
  const res = await fetch(
    `${API_BASE}/listings/telegram-miniapp/${encodeURIComponent(listingId)}/reassign-owner`,
    {
      method: "PUT",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        init_data: initData,
        instance_id: getOrCreateMiniAppInstanceId(),
        ...(ownerTelegramUsername ? { ownerTelegramUsername } : {}),
        ...(ownerPhoneNumber ? { ownerPhoneNumber } : {}),
      }),
    },
  );
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    _handleMiniAppApiErrorPayload(res, payload);
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

/** List the current Telegram Mini App user's own listings (verified initData). */
async function fetchMyTelegramMiniAppListings() {
  const initData = getTelegramInitData();
  if (!initData && getSessionToken()) {
    const userId = getSessionUserId();
    if (!userId) {
      const err = new Error("Session user missing");
      err.status = 401;
      throw err;
    }
    const payload = await fetchJson(`/listings/user/${encodeURIComponent(userId)}`);
    const listings = Array.isArray(payload) ? payload : payload?.listings;
    return { listings: Array.isArray(listings) ? listings : [] };
  }
  if (!initData) {
    const err = new Error("Telegram initData missing");
    err.status = 401;
    throw err;
  }
  const res = await fetch(
    `${API_BASE}/listings/telegram-miniapp/mine?${new URLSearchParams({
      init_data: initData,
      instance_id: getOrCreateMiniAppInstanceId(),
    })}`,
    { headers: { Accept: "application/json" } },
  );
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    _handleMiniAppApiErrorPayload(res, payload);
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

/**
 * Toggle a listing's active/inactive (visibility) status from the Telegram Mini App
 * (verify initData on submit). Only the listing's own owner may toggle it.
 */
async function toggleListingActiveFromTelegramMiniApp(listingId) {
  const initData = getTelegramInitData();
  if (!initData) {
    const err = new Error("Telegram initData missing");
    err.status = 401;
    throw err;
  }
  const res = await fetch(
    `${API_BASE}/listings/telegram-miniapp/${encodeURIComponent(listingId)}/toggle-active`,
    {
      method: "PATCH",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        init_data: initData,
        instance_id: getOrCreateMiniAppInstanceId(),
      }),
    },
  );
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    _handleMiniAppApiErrorPayload(res, payload);
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

/**
 * Free weekly "renew publication" bump from the Telegram Mini App (verify
 * initData on submit). Only the listing's own owner may renew it. On a 429
 * cooldown response, `err.payload.nextRenewalAt` (ISO string) tells the
 * caller when renewal becomes available again.
 */
async function renewListingFromTelegramMiniApp(listingId) {
  const initData = getTelegramInitData();
  if (!initData && getSessionToken()) {
    return fetchJsonAuth(`/listings/${encodeURIComponent(listingId)}/renew`, {
      method: "PATCH",
    });
  }
  if (!initData) {
    const err = new Error("Telegram initData missing");
    err.status = 401;
    throw err;
  }
  const res = await fetch(
    `${API_BASE}/listings/telegram-miniapp/${encodeURIComponent(listingId)}/renew`,
    {
      method: "PATCH",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        init_data: initData,
        instance_id: getOrCreateMiniAppInstanceId(),
      }),
    },
  );
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    _handleMiniAppApiErrorPayload(res, payload);
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

/**
 * Delete a listing from the Telegram Mini App (verify initData on submit).
 * The listing's owner may delete it, and an admin may delete any listing.
 */
async function deleteListingFromTelegramMiniApp(listingId) {
  const initData = getTelegramInitData();
  if (!initData) {
    const err = new Error("Telegram initData missing");
    err.status = 401;
    throw err;
  }
  const res = await fetch(
    `${API_BASE}/listings/telegram-miniapp/${encodeURIComponent(listingId)}`,
    {
      method: "DELETE",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        init_data: initData,
        instance_id: getOrCreateMiniAppInstanceId(),
      }),
    },
  );
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    _handleMiniAppApiErrorPayload(res, payload);
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

function createProfile(body) {
  return fetchJsonAuth("/profiles", { method: "POST", body });
}

/** Current (or any) user's profile — public endpoint, no session required. */
function fetchProfile(userId, options = {}) {
  const path = `/profiles/${encodeURIComponent(userId)}`;
  // Group compatibility reads this. A normal browser cache would keep showing
  // the pet preference from before the save.
  return cachedGroupData(path, () => fetchJson(path, undefined, { cache: "no-store" }), options);
}

function checkIfFollowing(userId) {
  return fetchJsonAuth(`/follows/check/${encodeURIComponent(userId)}`);
}

function toggleFollow(userId) {
  return fetchJsonAuth(`/follows/toggle/${encodeURIComponent(userId)}`, { method: "PUT" });
}

function fetchFollowing(userId, { page = 1, limit = 50 } = {}) {
  return fetchJsonAuth(`/follows/following/${encodeURIComponent(userId)}`, {
    params: { page, limit },
  });
}

function fetchFollowers(userId, { page = 1, limit = 50 } = {}) {
  return fetchJsonAuth(`/follows/followers/${encodeURIComponent(userId)}`, {
    params: { page, limit },
  });
}

function fetchDiscoverableUsers({ page = 1, limit = 20, q = "" } = {}) {
  const params = { page, limit };
  const query = String(q || "").trim();
  if (query) params.q = query;
  return fetchJsonAuth("/follows/discover", { params });
}

/**
 * Partial profile update (only the fields set are changed). Note: per the
 * backend's update handler, `university_id: 0` clears the university —
 * `null`/`undefined` are both treated as "leave unchanged", not "clear".
 */
function updateProfile(userId, body) {
  const path = `/profiles/${encodeURIComponent(userId)}`;
  return fetchJsonAuth(path, {
    method: "PUT",
    body,
  }).then((payload) => {
    const profile = payload?.profile;
    if (profile && typeof profile === "object") rememberGroupData(path, profile);
    return payload;
  });
}

/** Full university list (for pickers) — public, localized by `lang`. */
function fetchUniversitiesAll(lang = getLang()) {
  return fetchJson("/universities/all", { language: lang });
}

/**
 * Full region list (for pickers) — public, localized by `lang`. Regions are
 * a short static list (Uzbekistan's ~14 provinces/republic/capital), so one
 * generously-sized page covers all of them; no need for a paginated UI.
 */
function fetchRegionsAll(lang = getLang()) {
  return fetchJson("/regions", { language: lang, limit: 100 });
}

// Regions are static reference data (1h server cache) — memoize per id so the
// 1-on-1 compatibility breakdown (see uydosh-profile-match.js) doesn't refetch
// the same region twice when both profiles share it.
const _regionCache = new Map();

/** Single region by id (for the compatibility breakdown's "region" row) — public. */
function fetchRegion(id) {
  const key = Number(id);
  if (!Number.isFinite(key)) return Promise.resolve(null);
  if (_regionCache.has(key)) return _regionCache.get(key);
  const promise = fetchJson(`/regions/${encodeURIComponent(key)}`).catch(
    (err) => {
      _regionCache.delete(key);
      throw err;
    },
  );
  _regionCache.set(key, promise);
  return promise;
}

function uploadListingPhoto(listingId, imageData, { isPrimary = false } = {}) {
  return fetchJsonAuth(`/listings/${encodeURIComponent(listingId)}/photos`, {
    method: "POST",
    body: { imageData, isPrimary },
  });
}

/** Delete a listing photo (used when editing an existing listing). */
function deleteListingPhoto(listingId, photoId) {
  return fetchJsonAuth(
    `/listings/${encodeURIComponent(listingId)}/photos/${encodeURIComponent(photoId)}`,
    {
      method: "DELETE",
    },
  );
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () =>
      reject(reader.error || new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

/**
 * Loads an image file into a bitmap, respecting EXIF orientation where the
 * browser supports it (createImageBitmap with imageOrientation), falling
 * back to a plain <img> element otherwise.
 */
async function loadImageSource(file) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // fall through to <img> based loading below
    }
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to decode image"));
      img.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Resizes/compresses a picked photo before it is base64-encoded for upload.
 * Full-resolution phone camera photos (often 3-8MB) blow past the backend's
 * 2MB JSON body limit once base64-encoded (~33% overhead) — this keeps the
 * mini app's uploads working the same way the native app's photo cropper
 * does (downscale + re-encode as JPEG).
 */
async function resizeImageFileForUpload(
  file,
  {
    maxDimension = 1600,
    quality = 0.85,
    minQuality = 0.5,
    targetBytes = 1.4 * 1024 * 1024,
  } = {},
) {
  const source = await loadImageSource(file);
  const sourceWidth = source.width || source.naturalWidth;
  const sourceHeight = source.height || source.naturalHeight;
  const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sourceWidth * scale));
  canvas.height = Math.max(1, Math.round(sourceHeight * scale));
  const ctx = canvas.getContext("2d");
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  if (typeof source.close === "function") source.close();

  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  let currentQuality = quality;
  while (dataUrl.length > targetBytes * 1.37 && currentQuality > minQuality) {
    currentQuality = Math.max(minQuality, currentQuality - 0.15);
    dataUrl = canvas.toDataURL("image/jpeg", currentQuality);
  }
  return dataUrl;
}

function fetchListings({
  page = 1,
  limit = 20,
  listingTypeId,
  listingTypeIds,
  housingStatus,
  gender,
  roomsNumber,
  minRoomsNumber,
  withPhoto,
  has3dTour,
  subwayLineId,
  subwayStationId,
  minPrice,
  maxPrice,
  locationId,
  locationIds,
  subwayStationIds,
  searchArea,
  createdWithinDays,
  sortBy,
  sortOrder,
} = {}) {
  const params = { page, limit, isActive: "true" };
  if (searchArea) {
    params.searchLatitude = searchArea.latitude;
    params.searchLongitude = searchArea.longitude;
    params.searchRadiusKm = searchArea.radiusKm;
  }
  if (locationIds?.length) params.locationIds = locationIds.join(",");
  if (subwayStationIds?.length) params.subwayStationIds = subwayStationIds.join(",");
  if (listingTypeIds) params.listingTypeIds = listingTypeIds;
  else if (listingTypeId) params.listingTypeId = listingTypeId;
  if (housingStatus) params.housingStatus = housingStatus;
  if (gender) params.gender = gender;
  if (minRoomsNumber) params.minRoomsNumber = minRoomsNumber;
  else if (roomsNumber) params.roomsNumber = roomsNumber;
  if (withPhoto != null) params.withPhoto = String(withPhoto);
  if (has3dTour != null) params.has3dTour = String(has3dTour);
  if (subwayStationId) params.subwayStationId = subwayStationId;
  if (minPrice != null) params.minPrice = minPrice;
  if (maxPrice != null) params.maxPrice = maxPrice;
  if (subwayLineId) params.subwayLineId = subwayLineId;
  if (locationId) params.locationId = locationId;
  if (createdWithinDays != null) params.createdWithinDays = createdWithinDays;
  // Only 'price' is supported server-side today (see getAllListings in
  // uydosh_backend's listingController.ts) — an unset sortBy leaves the feed
  // on its default featured-then-recent order.
  if (sortBy) params.sortBy = sortBy;
  if (sortOrder) params.sortOrder = sortOrder;
  return fetchJson("/listings", params);
}

/** Public hostel catalogue. Availability is returned with each hostel unit. */
function fetchHostels({ districtId, gender } = {}) {
  return fetchJson("/hostels", { district_id: districtId, gender });
}
function fetchHostel(id) {
  return fetchJson(`/hostels/${encodeURIComponent(id)}`);
}

/** Paginated user list used by the Mini App admin screen. Same endpoint as the app. */
function fetchAdminUsers({ pageNumber = 1, pageSize = 20, includeActivity = false, includeProfileSummary = false } = {}) {
  return fetchJsonAuth("/users", {
    params: {
      pageNumber, pageSize,
      includeActivity: includeActivity ? 1 : undefined,
      includeProfileSummary: includeProfileSummary ? 1 : undefined,
    },
  });
}

/** Telegram visitors who have reported a device location. Admin only. */
function fetchAdminTelegramLocationUsers({ q, page = 1, limit = 30 } = {}) {
  return fetchJsonAuth("/admin/telegram-mini-app-locations/users", {
    params: { q, page, limit },
  });
}

/** Location trail for one Telegram user id. Admin only. */
function fetchAdminTelegramLocationHistory(
  telegramUserId,
  { page = 1, limit = 1000, dedupPrecision } = {},
) {
  return fetchJsonAuth(
    `/admin/telegram-mini-app-locations/users/${encodeURIComponent(telegramUserId)}/history`,
    { params: { page, limit, dedupPrecision } },
  );
}

function deleteAdminTelegramLocationHistory(telegramUserId) {
  return fetchJsonAuth(
    `/admin/telegram-mini-app-locations/users/${encodeURIComponent(telegramUserId)}/history`,
    { method: "DELETE" },
  );
}
function fetchHostelForAdminEdit(id) {
  return fetchJsonAuth(`/admin/hostels/${encodeURIComponent(id)}`);
}
function requestHostelPlace(id, { hostelUnitId, message } = {}) {
  return fetchJsonAuth(`/hostels/${encodeURIComponent(id)}/requests`, {
    method: "POST",
    body: { hostel_unit_id: hostelUnitId, message },
  });
}
function createHostel(hostel) {
  return fetchJsonAuth("/admin/hostels", { method: "POST", body: hostel });
}
function updateHostel(hostelId, hostel) {
  return fetchJsonAuth(`/admin/hostels/${encodeURIComponent(hostelId)}`, {
    method: "PATCH",
    body: hostel,
  });
}
function uploadHostelPhoto(hostelId, imageData, { isPrimary = false } = {}) {
  return fetchJsonAuth(
    `/admin/hostels/${encodeURIComponent(hostelId)}/photos`,
    {
      method: "POST",
      body: { imageData, isPrimary },
    },
  );
}

/**
 * Fetches listing detail, attaching the Mini App session's Bearer token when one is
 * already available (harmless for the public site — the endpoint's
 * `optionalAuthenticateToken` middleware just resolves the viewer's identity when
 * present). This lets an owner view their own not-yet-approved listing from "My
 * Listings" and lets the page detect ownership (see `getSessionUserId`) without a
 * separate request.
 */
async function fetchListing(id) {
  const token = getSessionToken();
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const lang = typeof getLang === "function" ? getLang() : "uz";
  const url = new URL(`${API_BASE}/listings/${encodeURIComponent(id)}`);
  url.searchParams.set("language", lang);
  const res = await fetch(url.toString(), { headers });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const listing = await res.json();
  // Keep the request language even if the viewer switches while the GET is in flight.
  if (listing && "group_compatibility_report" in listing) {
    listing.group_compatibility_report_language = lang;
  }
  return listing;
}

/** View count for a listing — only the listing's own owner may read this (reuses the shared, Bearer-authenticated endpoint the mobile app uses). */
function fetchListingViewCount(listingId) {
  return fetchJsonAuth(`/listings/${encodeURIComponent(listingId)}/view-count`);
}

/**
 * Record a view when a non-owner opens a listing (reuses the shared
 * `/listings/:id/record-view` API — same one the mobile app uses, and
 * a no-op server-side if the viewer turns out to be the owner). Best-effort:
 * a failure here shouldn't block or error out the detail page.
 */
function recordListingView(listingId) {
  return fetchJsonAuth(
    `/listings/${encodeURIComponent(listingId)}/record-view`,
    { method: "POST" },
  );
}

function listingGroupPath(listingId, suffix) {
  return `/listings/${encodeURIComponent(listingId)}/group${suffix}`;
}

function fetchGroupShortlistCount(groupId, options = {}) {
  const path = listingGroupPath(groupId, '/shortlist/count');
  return cachedGroupData(path, () => fetchJsonAuth(path), options);
}
function fetchGroupShortlist(groupId, page = 1, { limit = 50, ...options } = {}) {
  const path = listingGroupPath(groupId, '/shortlist');
  const language = getLang();
  return cachedGroupData(`${path}?page=${page}&limit=${limit}&language=${language}`, () => fetchJsonAuth(path, {
    params: { page, limit, language },
  }), { ...options, staleWhileRevalidate: page === 1 });
}
function checkGroupShortlist(groupId, listingId) {
  return fetchJsonAuth(listingGroupPath(groupId, `/shortlist/check/${encodeURIComponent(listingId)}`));
}
function toggleGroupShortlist(groupId, listingId) {
  return fetchJsonAuth(listingGroupPath(groupId, `/shortlist/toggle/${encodeURIComponent(listingId)}`), { method: "PUT" });
}
function removeGroupShortlist(groupId, listingId) {
  return fetchJsonAuth(listingGroupPath(groupId, `/shortlist/${encodeURIComponent(listingId)}`), { method: "DELETE" });
}
function requestGroupShortlistRating(groupId, listingId, { userIds = [] } = {}) {
  const body = { language: getLang() };
  if (userIds.length) body.user_ids = userIds;
  return fetchJsonAuth(listingGroupPath(groupId, `/shortlist/${encodeURIComponent(listingId)}/rating-request`), {
    method: "POST",
    body,
  });
}
function rateGroupShortlist(groupId, listingId, { stars, reasons = [], categoryRatings = {}, verdict = null } = {}) {
  return fetchJsonAuth(listingGroupPath(groupId, `/shortlist/${encodeURIComponent(listingId)}/rating`), {
    method: "PUT",
    body: {
      stars,
      reasons,
      category_ratings: categoryRatings,
      verdict,
      language: getLang(),
    },
  });
}

function createListingGroupJoinRequest(listingId, { message } = {}) {
  const body = {};
  const trimmed =
    typeof message === "string" ? message.trim().slice(0, 500) : "";
  if (trimmed) body.message = trimmed;
  return fetchJsonAuth(listingGroupPath(listingId, "/join-requests"), {
    method: "POST",
    body,
  });
}

function fetchListingGroupJoinRequests(listingId) {
  return fetchJsonAuth(listingGroupPath(listingId, "/join-requests"));
}

function approveListingGroupJoinRequest(listingId, requestId) {
  return fetchJsonAuth(
    listingGroupPath(
      listingId,
      `/join-requests/${encodeURIComponent(requestId)}/approve`,
    ),
    { method: "POST" },
  );
}

function rejectListingGroupJoinRequest(listingId, requestId) {
  return fetchJsonAuth(
    listingGroupPath(
      listingId,
      `/join-requests/${encodeURIComponent(requestId)}/reject`,
    ),
    { method: "POST" },
  );
}

function withdrawListingGroupJoinRequest(listingId) {
  return fetchJsonAuth(listingGroupPath(listingId, "/join-requests/mine"), {
    method: "DELETE",
  });
}

function fetchListingGroupMembers(listingId, options = {}) {
  const path = listingGroupPath(listingId, '/members');
  return cachedGroupData(path, () => fetchJson(path).then(payload => Array.isArray(payload?.data) ? payload.data : []), options);
}

function leaveListingGroup(listingId, { reason } = {}) {
  const body = {};
  const trimmed = typeof reason === "string" ? reason.trim().slice(0, 160) : "";
  if (trimmed) body.reason = trimmed;
  return fetchJsonAuth(listingGroupPath(listingId, "/members/me"), {
    method: "DELETE",
    body,
  });
}

function removeListingGroupMember(listingId, memberUserId, { reason } = {}) {
  const body = {};
  const trimmed = typeof reason === "string" ? reason.trim().slice(0, 160) : "";
  if (trimmed) body.reason = trimmed;
  return fetchJsonAuth(
    listingGroupPath(listingId, `/members/${encodeURIComponent(memberUserId)}`),
    { method: "DELETE", body },
  );
}

/** Active group memberships vs `group_forming_max_active_memberships`. */
function fetchMyGroupMembershipLimit() {
  return fetchJsonAuth("/listings/group-forming/membership-limit");
}

function fetchMyShortlistGroup() {
  return fetchJsonAuth("/listings/group-forming/shortlist-group");
}

function createListingConversation(listingId, ownerUserId) {
  return fetchJsonAuth("/conversations", {
    method: "POST",
    body: {
      listing_id: Number(listingId),
      participant_id: Number(ownerUserId),
    },
  });
}

function createConciergeConversation() {
  return fetchJsonAuth("/conversations", {
    method: "POST",
    body: { context_type: "concierge" },
  });
}

function createDirectConversation(participantId) {
  return fetchJsonAuth("/conversations", {
    method: "POST",
    body: {
      context_type: "direct",
      participant_id: Number(participantId),
    },
  });
}

function fetchUserConversations({ page = 1, limit = 50 } = {}) {
  return fetchJsonAuth("/conversations", { params: { page, limit } });
}

function fetchConversation(conversationId) {
  return fetchJsonAuth(`/conversations/${encodeURIComponent(conversationId)}`);
}

function fetchConversationMembers(conversationId) {
  return fetchJsonAuth(
    `/conversations/${encodeURIComponent(conversationId)}/members`,
  );
}

function fetchConversationMessages(
  conversationId,
  { page = 1, limit = 50 } = {},
) {
  return fetchJsonAuth(
    `/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      params: { page, limit },
    },
  );
}

function sendConversationMessage(
  conversationId,
  content,
  { messageType = "text", replyToMessageId } = {},
) {
  const text =
    typeof content === "string"
      ? content.trim()
      : String(content?.content ?? "").trim();
  const body = { content: text, message_type: messageType };
  const replyId = Number(replyToMessageId);
  if (Number.isFinite(replyId) && replyId > 0)
    body.reply_to_message_id = replyId;
  return fetchJsonAuth(
    `/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "POST",
      body,
    },
  );
}

function markConversationRead(conversationId) {
  return fetchJsonAuth(
    `/conversations/${encodeURIComponent(conversationId)}/read`,
    {
      method: "PUT",
    },
  );
}

function fetchUnreadMessageCount() {
  return fetchJsonAuth("/messages/unread-count");
}

function fetchListingsForMap({
  page = 1,
  limit = 300,
  listingTypeId,
  listingTypeIds,
  housingStatus,
  gender,
  roomsNumber,
  minRoomsNumber,
  withPhoto,
  has3dTour,
  subwayLineId,
  subwayStationId,
  minPrice,
  maxPrice,
  locationId,
  locationIds,
  subwayStationIds,
  searchArea,
  createdWithinDays,
} = {}) {
  const params = { page, limit, isActive: "true" };
  if (searchArea) {
    params.searchLatitude = searchArea.latitude;
    params.searchLongitude = searchArea.longitude;
    params.searchRadiusKm = searchArea.radiusKm;
  }
  if (locationIds?.length) params.locationIds = locationIds.join(",");
  if (subwayStationIds?.length) params.subwayStationIds = subwayStationIds.join(",");
  if (listingTypeIds) params.listingTypeIds = listingTypeIds;
  else if (listingTypeId) params.listingTypeId = listingTypeId;
  if (housingStatus) params.housingStatus = housingStatus;
  if (gender) params.gender = gender;
  if (minRoomsNumber) params.minRoomsNumber = minRoomsNumber;
  else if (roomsNumber) params.roomsNumber = roomsNumber;
  if (withPhoto != null) params.withPhoto = String(withPhoto);
  if (has3dTour != null) params.has3dTour = String(has3dTour);
  if (subwayStationId) params.subwayStationId = subwayStationId;
  if (minPrice != null) params.minPrice = minPrice;
  if (maxPrice != null) params.maxPrice = maxPrice;
  if (subwayLineId) params.subwayLineId = subwayLineId;
  if (locationId) params.locationId = locationId;
  if (createdWithinDays != null) params.createdWithinDays = createdWithinDays;
  return fetchJson("/listings/map", params);
}

const ASSET_CACHE_VERSION = window.UYDOSH_BUILD?.id || "20261224-user-location";
const classicScriptLoads = new Map();

function assetScriptUrl(fileName) {
  const core = document.querySelector('script[src*="uydosh-core.js"]');
  const base = core?.src
    ? core.src.replace(/uydosh-core\.js.*$/, "")
    : "/assets/";
  const file = String(fileName || "").replace(/^\/?assets\//, "").replace(/^\//, "");
  return `${base}${file}?v=${ASSET_CACHE_VERSION}`;
}

/** Load a classic (non-module) script once. Later callers share the same promise. */
function loadClassicScript(fileName) {
  const src = assetScriptUrl(fileName);
  const key = src.split("?")[0];
  const pending = classicScriptLoads.get(key);
  if (pending) return pending;
  const promise = new Promise((resolve, reject) => {
    const existing = [...document.scripts].find((el) => (el.src || "").split("?")[0] === key);
    if (existing?.dataset?.uydoshLoaded === "1") {
      resolve();
      return;
    }
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${fileName}`)), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => {
      script.dataset.uydoshLoaded = "1";
      resolve();
    };
    script.onerror = () => {
      classicScriptLoads.delete(key);
      reject(new Error(`Failed to load ${fileName}`));
    };
    document.head.appendChild(script);
  });
  classicScriptLoads.set(key, promise);
  return promise;
}

let yandexMapModulePromise = null;

function resetYandexMaps({ hard = false } = {}) {
  yandexMapModulePromise = null;
  if (window.UyDoshMap?.resetYandexMapsLoader) {
    window.UyDoshMap.resetYandexMapsLoader();
  }
  if (!hard) return;
  for (const el of document.querySelectorAll('script[src*="yandex-map.js"]')) {
    el.remove();
  }
  try {
    delete window.UyDoshMap;
  } catch {
    window.UyDoshMap = undefined;
  }
}

function reflowActiveMaps() {
  if (!window.UyDoshMap?.reflowAllMaps) return;
  requestAnimationFrame(() => {
    window.UyDoshMap.reflowAllMaps();
    requestAnimationFrame(() => window.UyDoshMap.reflowAllMaps());
  });
}

function withTimeout(promise, ms, message = "Timed out") {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

async function waitForElementLayout(el, { maxFrames = 24 } = {}) {
  if (!el) return;
  for (let i = 0; i < maxFrames; i += 1) {
    if (el.offsetWidth > 0 && el.offsetHeight > 0) return;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

/** Lazy-load /assets/yandex-map.js (Yandex Maps JS API helpers). */
const FRIEND_LOCATION_INTERVAL_MS = 15000;
const friendLocationHandlers = new Set();
let friendBroadcastWanted = false;
let friendBroadcastPaused = false;
let friendBroadcastTimer = null;
let friendBroadcastLifecycle = false;
let friendBroadcastTick = null;

function dispatchFriendLocation(event, payload) {
  const friend = payload && typeof payload === "object" ? payload : null;
  for (const handler of friendLocationHandlers) {
    try {
      handler(event, friend);
    } catch (err) {
      console.error("[UyDosh] friend location handler failed", err);
    }
  }
}

function onFriendLiveLocation(handler) {
  friendLocationHandlers.add(handler);
  ensureFriendSocketAuth();
  return () => friendLocationHandlers.delete(handler);
}

function ensureFriendSocketAuth() {
  const token = getSessionToken();
  if (!token || !_miniAppSocket?.connected) return;
  _miniAppSocket.emit("friend_locations_subscribe", { token });
}

// Scope pending reads to a session and invalidate on writes, including stop-sharing.
let friendSettingsRead;
let friendSettingsRevision = 0;
function fetchFriendLocationSettings() {
  const token = getSessionToken();
  if (token && friendSettingsRead?.token === token && friendSettingsRead.until > Date.now()) {
    return friendSettingsRead.promise;
  }
  const read = { token, until: Infinity };
  read.promise = fetchJsonAuth("/follows/live-location/settings").then(value => {
    read.until = Date.now() + 5000;
    return value;
  }, error => {
    if (friendSettingsRead === read) friendSettingsRead = null;
    throw error;
  });
  friendSettingsRead = read;
  return read.promise;
}

async function updateFriendLocationSettings(body) {
  friendSettingsRevision++;
  friendSettingsRead = null;
  try {
    return await fetchJsonAuth("/follows/live-location/settings", { method: "PUT", body });
  } finally {
    friendSettingsRevision++;
    friendSettingsRead = null;
  }
}

function publishFriendLiveLocation(latitude, longitude) {
  return fetchJsonAuth("/follows/live-location", {
    method: "POST",
    body: { latitude, longitude },
  });
}

function clearFriendLiveLocation() {
  return fetchJsonAuth("/follows/live-location", { method: "DELETE" });
}

function fetchFriendLiveLocations(filter) {
  return fetchJsonAuth("/follows/live-locations", {
    params: filter ? { filter } : undefined,
  });
}

function notifyFriendLocationSettings(detail) {
  document.dispatchEvent(new CustomEvent("uydosh:friend-location-settings", { detail }));
}

function notifySelfLocation(latitude, longitude, updatedAt) {
  document.dispatchEvent(new CustomEvent("uydosh:friend-location-self", {
    detail: {
      latitude,
      longitude,
      updatedAt: updatedAt || new Date().toISOString(),
    },
  }));
}

function readMiniAppLocation() {
  return new Promise((resolve, reject) => {
    const manager = window.Telegram?.WebApp?.LocationManager;
    const inMiniApp = typeof isMiniApp === "function" && isMiniApp();
    const finish = (data, deniedError) => {
      const latitude = Number(data?.latitude);
      const longitude = Number(data?.longitude);
      if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
        resolve({ latitude, longitude });
        return;
      }
      reject(new Error(deniedError));
    };
    const fromTelegram = () => {
      if (!manager?.isLocationAvailable) {
        reject(new Error("location_unavailable"));
        return;
      }
      manager.getLocation((data) => finish(data, "location_denied"));
    };
    if (manager && typeof manager.getLocation === "function" && (inMiniApp || manager.isLocationAvailable)) {
      if (manager.isInited) fromTelegram();
      else if (typeof manager.init === "function") manager.init(() => fromTelegram());
      else reject(new Error("location_manager_missing"));
      return;
    }
    if (inMiniApp) {
      reject(new Error("location_manager_missing"));
      return;
    }
    if (!navigator.geolocation) {
      reject(new Error("location_unavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => finish(position?.coords, "location_denied"),
      () => reject(new Error("location_denied")),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 },
    );
  });
}

function haltFriendBroadcastLoop() {
  friendBroadcastWanted = false;
  if (friendBroadcastTimer) {
    clearInterval(friendBroadcastTimer);
    friendBroadcastTimer = null;
  }
}

function pauseFriendBroadcast() {
  friendBroadcastPaused = true;
  if (friendBroadcastTimer) {
    clearInterval(friendBroadcastTimer);
    friendBroadcastTimer = null;
  }
}

function beginFriendBroadcastLoop() {
  friendBroadcastWanted = true;
  friendBroadcastPaused = false;
  if (document.visibilityState === "hidden") {
    friendBroadcastPaused = true;
    return;
  }
  if (friendBroadcastTimer) return;
  const tick = () => {
    friendBroadcastTick = publishCurrentFriendLocation();
  };
  tick();
  friendBroadcastTimer = setInterval(tick, FRIEND_LOCATION_INTERVAL_MS);
}

function resumeFriendBroadcast() {
  if (!friendBroadcastWanted) return;
  friendBroadcastPaused = false;
  beginFriendBroadcastLoop();
}

async function publishCurrentFriendLocation() {
  if (!friendBroadcastWanted || friendBroadcastPaused) return;
  let position;
  try {
    position = await readMiniAppLocation();
  } catch (err) {
    const reason = String(err?.message || "");
    if (
      reason === "location_denied" ||
      reason === "location_unavailable" ||
      reason === "location_manager_missing"
    ) {
      await stopFriendLocationSharing({ permission: true });
    }
    return;
  }
  try {
    const result = await publishFriendLiveLocation(position.latitude, position.longitude);
    notifySelfLocation(position.latitude, position.longitude, result?.updatedAt);
  } catch (err) {
    if (err?.status === 409 || err?.payload?.error === "sharing_disabled") {
      haltFriendBroadcastLoop();
      notifyFriendLocationSettings({ enabled: false, audience: "mutual" });
    }
  }
}

function installFriendBroadcastLifecycle() {
  if (friendBroadcastLifecycle) return;
  friendBroadcastLifecycle = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") pauseFriendBroadcast();
    else resumeFriendBroadcast();
  });
  window.addEventListener("pagehide", () => {
    if (!friendBroadcastWanted) return;
    const token = getSessionToken();
    if (!token) return;
    fetch(`${API_BASE}/follows/live-location`, {
      method: "DELETE",
      keepalive: true,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    }).catch(() => {});
  });
  const tg = window.Telegram?.WebApp;
  if (typeof tg?.onEvent === "function") {
    tg.onEvent("deactivated", () => pauseFriendBroadcast());
    tg.onEvent("activated", () => resumeFriendBroadcast());
  }
}

let broadcastSync;
function syncFriendLocationBroadcast() {
  const token = getSessionToken();
  if (token && broadcastSync?.token === token && broadcastSync.version === friendSettingsRevision) return broadcastSync.promise;
  const sync = { token, version: friendSettingsRevision };
  broadcastSync = sync;
  sync.promise = applyFriendLocationSettings(sync).finally(() => {
    if (broadcastSync === sync) broadcastSync = null;
  });
  return sync.promise;
}
async function applyFriendLocationSettings(sync) {
  installFriendBroadcastLifecycle();
  ensureFriendSocketAuth();
  if (!getSessionToken()) return null;
  try {
    const settings = await fetchFriendLocationSettings();
    if (sync.version !== friendSettingsRevision || getSessionToken() !== sync.token) return null;
    const normalized = {
      enabled: settings?.enabled === true,
      audience: settings?.audience === "following" ? "following" : "mutual",
    };
    if (normalized.enabled) beginFriendBroadcastLoop();
    else haltFriendBroadcastLoop();
    notifyFriendLocationSettings(normalized);
    return normalized;
  } catch (err) {
    console.warn("[UyDosh] friend location sync failed", err);
    return null;
  }
}

async function enableFriendLocationSharing(audience) {
  installFriendBroadcastLifecycle();
  const position = await readMiniAppLocation();
  const settings = await updateFriendLocationSettings({
    enabled: true,
    audience: audience === "following" ? "following" : "mutual",
  });
  notifyFriendLocationSettings(settings);
  beginFriendBroadcastLoop();
  const published = await publishFriendLiveLocation(position.latitude, position.longitude);
  notifySelfLocation(position.latitude, position.longitude, published?.updatedAt);
  return settings;
}

async function stopFriendLocationSharing(extra) {
  friendSettingsRevision++;
  friendSettingsRead = null;
  haltFriendBroadcastLoop();
  let settings = { enabled: false, audience: "mutual" };
  try {
    if (getSessionToken()) {
      const current = await fetchFriendLocationSettings().catch(() => null);
      settings = await updateFriendLocationSettings({
        enabled: false,
        audience: current?.audience,
      });
    }
  } catch (err) {
    console.warn("[UyDosh] failed to stop friend location sharing", err);
  }
  const detail = { ...settings, enabled: false, ...(extra || {}) };
  notifyFriendLocationSettings(detail);
  return detail;
}

function loadYandexMapModule() {
  if (window.UyDoshMap) return Promise.resolve(window.UyDoshMap);
  if (yandexMapModulePromise) return yandexMapModulePromise;
  yandexMapModulePromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = assetScriptUrl("yandex-map.js");
    script.async = true;
    script.onload = () => {
      if (window.UyDoshMap) resolve(window.UyDoshMap);
      else {
        yandexMapModulePromise = null;
        reject(new Error("UyDoshMap module missing"));
      }
    };
    script.onerror = () => {
      yandexMapModulePromise = null;
      reject(new Error("Failed to load UyDoshMap module"));
    };
    document.head.appendChild(script);
  });
  return yandexMapModulePromise;
}

Object.assign(window.UyDosh, {
  fetchListings,
  fetchHostels,
  fetchHostel,
  fetchHostelForAdminEdit,
  requestHostelPlace,
  createHostel,
  updateHostel,
  uploadHostelPhoto,
  fetchListing,
  fetchListingViewCount,
  recordListingView,
  createListingGroupJoinRequest,
  fetchListingGroupJoinRequests,
  fetchGroupShortlist,
  fetchGroupShortlistCount,
  checkGroupShortlist,
  toggleGroupShortlist,
  removeGroupShortlist,
  rateGroupShortlist,
  requestGroupShortlistRating,
  approveListingGroupJoinRequest,
  rejectListingGroupJoinRequest,
  withdrawListingGroupJoinRequest,
  fetchListingGroupMembers,
  leaveListingGroup,
  removeListingGroupMember,
  fetchMyGroupMembershipLimit,
  fetchMyShortlistGroup,
  createListingConversation,
  createConciergeConversation,
  createDirectConversation,
  fetchUserConversations,
  fetchConversation,
  fetchConversationMembers,
  fetchConversationMessages,
  sendConversationMessage,
  markConversationRead,
  fetchUnreadMessageCount,
  fetchListingsForMap,
  fetchSubwayStationsByLine,
  fetchSubwayStations,
  fetchLocations,
  warmLocationSubwayCaches,
  getCachedLocationById,
  getCachedSubwayStationById,
  fetchAmenitiesOrdered,
  fetchGeminiListingUiHidden,
  improveListingDescription,
  translateListingDescription,
  saveDescriptionTranslation,
  transcribeDescriptionAudio,
  createListing,
  fetchReverseGeocodeAddress,
  fetchGeosuggest,
  fetchGeocodeAddress,
  createListingFromTelegramMiniApp,
  updateListingFromTelegramMiniApp,
  fetchListingForAdminEditFromTelegramMiniApp,
  reassignListingOwnerFromTelegramMiniApp,
  fetchMyTelegramMiniAppListings,
  toggleListingActiveFromTelegramMiniApp,
  renewListingFromTelegramMiniApp,
  deleteListingFromTelegramMiniApp,
  createProfile,
  fetchProfile,
  checkIfFollowing,
  toggleFollow,
  fetchFollowing,
  fetchFollowers,
  fetchDiscoverableUsers,
  fetchFriendLocationSettings,
  updateFriendLocationSettings,
  publishFriendLiveLocation,
  clearFriendLiveLocation,
  fetchFriendLiveLocations,
  onFriendLiveLocation,
  syncFriendLocationBroadcast,
  enableFriendLocationSharing,
  stopFriendLocationSharing,
  updateProfile,
  fetchUniversitiesAll,
  fetchRegionsAll,
  fetchRegion,
  uploadListingPhoto,
  deleteListingPhoto,
  readFileAsDataUrl,
  resizeImageFileForUpload,
  authenticateTelegramMiniApp,
  ensureTelegramMiniAppSession,
  checkListingFavorited,
  toggleListingFavorite,
  fetchFavoriteListings,
  checkListingClaimEligibility,
  claimListing,
  createListingScanSession,
  fetchScanSession,
  fetchComplaintCategories,
  createComplaint,
  fetchListingComplaintsCount,
  fetchListingComplaints,
  reportTelegramMiniAppLocation,
  requestTelegramContactShare,
  phoneNumberFromContactShareResponse,
  updateMyPhoneNumber,
  getTelegramInitData,
  clearTelegramInitData,
  isTelegramInitDataUsable,
  getOrCreateMiniAppInstanceId,
  startTelegramMiniAppSession,
  onMiniAppSessionRevoked,
  isMiniAppSessionRevoked,
  getSessionToken,
  setSessionToken,
  getSessionUserId,
  setSessionUserId,
  getSessionUserRole,
  isAdmin,
  isModerationStaff,
  fetchAdminUsers,
  fetchUserActivity(id, section, before, body) {
    return fetchJsonAuth(`/admin/users/${id}/activity/${section}`, {
      method: body ? "POST" : "GET", body, params: { before },
    });
  },
  fetchAdminTelegramLocationUsers,
  fetchAdminTelegramLocationHistory,
  deleteAdminTelegramLocationHistory,
  loadYandexMapModule,
  loadClassicScript,
  assetScriptUrl,
  resetYandexMaps,
  reflowActiveMaps,
  withTimeout,
  waitForElementLayout,
});

UyDosh.groupHomeRequest = (groupId, suffix = '', body) => fetchJsonAuth(
  listingGroupPath(groupId, '/home' + suffix), body === undefined ? {} : { method: 'POST', body },
);

UyDosh.inviteGroupLandlord = (groupId, listingId) => fetchJsonAuth(listingGroupPath(groupId, `/shortlist/${encodeURIComponent(listingId)}/landlord-invites`), { method: 'POST' });
UyDosh.cancelGroupLandlordInvite = (groupId, inviteId) => fetchJsonAuth(listingGroupPath(groupId, `/landlord-invites/${encodeURIComponent(inviteId)}`), { method: 'DELETE' });

UyDosh.fetchPendingLandlordInvites = () => fetchJsonAuth('/conversations/pending-landlord-invites');
UyDosh.respondToLandlordInvite = (groupId, inviteId, accept) => fetchJsonAuth(listingGroupPath(groupId, `/landlord-invites/${encodeURIComponent(inviteId)}/${accept ? 'accept' : 'decline'}`), { method: 'POST' });

UyDosh.rateChatListing = (messageId, { stars, reasons, categoryRatings, verdict }) => fetchJsonAuth(`/messages/${encodeURIComponent(messageId)}/listing-rating`, { method: 'POST', body: { stars, reasons, category_ratings: categoryRatings, verdict } });

// The public feed stays readable without a session. A session is attached when one
// exists so the response can say whether this viewer is going.
UyDosh.cityRadarAdmin = (path, options) => fetchJsonAuth(`/admin/city-radar${path}`, options);
UyDosh.cityRadarPublic = async (path = "", params = {}) => {
  const url = new URL(`${API_BASE}/events${path}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== "" && value != null) url.searchParams.set(key, String(value));
  });
  const headers = { Accept: "application/json" };
  const token = getSessionToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { cache: "no-store", headers });
  if (!response.ok) { const error = new Error(`HTTP ${response.status}`); error.status = response.status; throw error; }
  return response.json();
};
UyDosh.cityRadarGoing = (id, going) => fetchJsonAuth(`/events/${encodeURIComponent(id)}/going`, {
  method: "POST",
  body: { going: going === true },
});

UyDosh.communityEventPublic = (id) => fetchJson(`/community-events/${encodeURIComponent(id)}`, {
  language: typeof getLang === "function" ? getLang() : "ru",
});
UyDosh.communityEvent = (path, options) => fetchJsonAuth(`/community-events${path}`, options);

async function fetchMyPriceDisplayCurrency() {
  const data = await fetchJsonAuth("/users/me/price-display-currency");
  const raw = data?.price_display_currency;
  return raw === "national" || raw === "usd" ? raw : null;
}

async function saveMyPriceDisplayCurrency(currency) {
  const value = currency === "national" || currency === "usd" ? currency : null;
  return fetchJsonAuth("/users/me/price-display-currency", {
    method: "PATCH",
    body: { price_display_currency: value },
  });
}

async function hydratePriceDisplayCurrency() {
  if (!getSessionToken() || typeof UyDosh.setPriceDisplayCurrency !== "function") return;
  try {
    const slug = await fetchMyPriceDisplayCurrency();
    if (slug) UyDosh.setPriceDisplayCurrency(slug);
  } catch {
    /* Keep the local preference when the account value cannot be loaded. */
  }
}

UyDosh.fetchMyPriceDisplayCurrency = fetchMyPriceDisplayCurrency;
UyDosh.saveMyPriceDisplayCurrency = saveMyPriceDisplayCurrency;
UyDosh.hydratePriceDisplayCurrency = hydratePriceDisplayCurrency;
hydratePriceDisplayCurrency();

function reportWebsiteAppOpened() {
  try {
    if (sessionStorage.getItem("uydosh_app_opened") === "1") return;
    sessionStorage.setItem("uydosh_app_opened", "1");
  } catch {
    /* still try to report once for this page */
  }
  if (typeof getTelegramInitData === "function" && getTelegramInitData()) return;
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-UyDosh-Client": "website",
  };
  const token = getSessionToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  fetch(`${API_BASE}/app/analytics/events`, {
    method: "POST",
    headers,
    body: JSON.stringify({ event_name: "app_opened", client: "website" }),
    keepalive: true,
  }).catch(() => {});
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", reportWebsiteAppOpened, { once: true });
} else {
  reportWebsiteAppOpened();
}
