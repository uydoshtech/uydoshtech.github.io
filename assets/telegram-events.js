(() => {
  const R = CityRadarUI,
    $ = (id) => document.getElementById(id);
  const detail = /\/event\.html$/.test(location.pathname);
  let offset = 0,
    next = null,
    generation = 0,
    data = null;
  let filters = { category: "" };
  let view = "list";
  let loading = false;
  let mapGeneration = 0;
  const geoCache = new Map();
  let admin = false;
  let deleting = false;
  UyDosh.initTelegramMiniApp?.();
  if (detail) {
    const back = window.Telegram?.WebApp?.BackButton;
    back?.show();
    back?.onClick(() => {
    UyDosh.haptic.light();
      location.href = "/telegram/events.html";
    });
  }
  function labels() {
    document.querySelectorAll("[data-radar-label]").forEach((el) => {
      el.textContent = R.t(el.dataset.radarLabel);
    });
    if (!detail) {
      $("event-categories").replaceChildren(
        ...["", ...R.categories].map((value) => {
          const button = R.node(
            "button",
            value ? R.category(value) : R.t("all"),
          );
          const icon = R.categoryIcon(value);
          if (icon) R.actionIcon(button, icon);
          button.dataset.category = value;
          button.type = "button";
          button.setAttribute(
            "aria-pressed",
            String(filters.category === value),
          );
          button.addEventListener("click", () => {
            centerCategory(button);
            if (filters.category === value) return;
            filters = { category: value };
            offset = 0;
            for (const chip of $("event-categories").children) {
              chip.setAttribute("aria-pressed", String(chip === button));
            }
            load();
          });
          return button;
        }),
      );
      fitCategoryScrollEnd();
      const selected = $("event-categories").querySelector("[aria-pressed='true']");
      if (selected) centerCategory(selected, false);
    }
  }
  let categoryScrollFrame = 0;
  function fitCategoryScrollEnd() {
    const bar = $("event-categories");
    const last = bar?.querySelector("button:last-child");
    if (!bar || !last) return;
    const width = document.documentElement.clientWidth || bar.clientWidth;
    const end = Math.max(0, Math.round((width - last.offsetWidth) / 2));
    bar.style.paddingRight = `${end}px`;
  }
  function syncCategoryRewind() {
    const bar = $("event-categories");
    const button = $("event-categories-rewind");
    if (!bar || !button) return;
    const max = Math.max(0, bar.scrollWidth - bar.clientWidth);
    button.hidden = max < 8 || max - bar.scrollLeft > 8;
  }
  function scrollCategoriesTo(target, smooth = true) {
    const bar = $("event-categories");
    if (!bar) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const max = Math.max(0, bar.scrollWidth - bar.clientWidth);
    const next = Math.min(max, Math.max(0, target));
    cancelAnimationFrame(categoryScrollFrame);
    if (!smooth || reduce || Math.abs(bar.scrollLeft - next) < 1) {
      bar.scrollLeft = next;
      syncCategoryRewind();
      return;
    }
    const start = bar.scrollLeft;
    const change = next - start;
    const duration = 460;
    const started = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      bar.scrollLeft = start + change * eased;
      syncCategoryRewind();
      if (t < 1) categoryScrollFrame = requestAnimationFrame(step);
    };
    categoryScrollFrame = requestAnimationFrame(step);
  }
  function centerCategory(button, smooth = true) {
    const bar = $("event-categories");
    if (!bar || !button) return;
    const target = button.offsetLeft - (bar.clientWidth - button.offsetWidth) / 2;
    scrollCategoriesTo(target, smooth);
  }
  function render() {
    const cards = detail ? [R.card(data, true, { going: true })] : data.events.map((e) => R.card(e, false, { going: true }));
    $("radar-list").replaceChildren(...cards);
    if (detail && admin) {
      const remove = R.node("button", R.t("deleteEvent"), "radar-delete-event");
      R.actionIcon(remove, "trash");
      remove.type = "button";
      remove.disabled = deleting;
      remove.addEventListener("click", async () => {
        if (deleting || !data || !window.confirm(R.t("confirmDelete"))) return;
        deleting = true;
        remove.disabled = true;
        let left = false;
        try {
          const id = String(data.id);
          const current = await UyDosh.cityRadarAdmin(`/events/${encodeURIComponent(id)}`);
          await UyDosh.cityRadarAdmin(`/events/${encodeURIComponent(id)}/withdraw`, {
            method: "POST",
            body: { expected_revision: current.event.revision, reason: "Administrator removed event from its public detail page." },
          });
          generation++;
          left = true;
          location.assign("/telegram/events.html");
        } catch (error) {
          $("radar-status").textContent = R.error(error);
        } finally {
          if (!left) {
            deleting = false;
            remove.disabled = false;
          }
        }
      });
      cards[0]?.querySelector(".radar-card-body")?.append(remove);
    }
    if (!detail && !data.events.length) {
      const box = R.node("div", null, "radar-empty");
      const icon = R.node("span", null, "radar-empty-icon");
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = UyDosh.iconChrome?.("sparkles") || "";
      box.append(
        icon,
        R.node("p", R.t("emptyTitle"), "radar-empty-title"),
        R.node("p", R.t("empty"), "radar-empty-text"),
      );
      $("radar-status").replaceChildren(box);
    } else {
      $("radar-status").textContent = "";
    }
    if (!detail && data?.events?.length) R.localizeFeed($("radar-list"));
    if (!detail && view === "map") renderEventMap();
  }
  function eventHref(event) {
    const id = String(event.id);
    return event.source_kind === "community"
      ? `/telegram/gathering.html?id=${encodeURIComponent(id.replace(/^community:/, ""))}`
      : `/telegram/event.html?id=${encodeURIComponent(id)}`;
  }
  async function geocodeWithYmaps(query, lang) {
    try {
      const mapModule = window.UyDoshMap || await UyDosh.loadYandexMapModule();
      const ymaps = await mapModule.loadYandexScript(lang);
      const found = await ymaps?.geocode?.(query, { results: 1 });
      const coordinates = found?.geoObjects?.get?.(0)?.geometry?.getCoordinates?.();
      if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
      return R.eventMapPoint(coordinates[0], coordinates[1]);
    } catch {
      return null;
    }
  }
  async function geocodeVenue(query, preferApi) {
    if (geoCache.has(query)) return geoCache.get(query);
    const lang = typeof getLang === "function" ? getLang() : "ru";
    const pending = (async () => {
      const candidates = R.eventGeocodeCandidates(query);
      if (preferApi) {
        for (const candidate of candidates) {
          try {
            const result = await UyDosh.fetchGeocodeAddress?.({ text: candidate, lang });
            const point = R.eventMapPoint(result?.latitude, result?.longitude);
            if (point) return point;
          } catch { /* The next wording, then the map script, can still place it. */ }
        }
      }
      for (const candidate of candidates) {
        const point = await geocodeWithYmaps(candidate, lang);
        if (point) return point;
      }
      return null;
    })();
    geoCache.set(query, pending);
    try {
      const point = await pending;
      geoCache.set(query, point);
      return point;
    } catch {
      geoCache.delete(query);
      return null;
    }
  }
  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[ch]));
  }
  function eventPhotoSrc(photoUrl) {
    if (!/^\/(?:events|community-events)\/\d+\/photo$/.test(String(photoUrl || ""))) return "";
    return `${String(UyDosh.API_BASE || "https://api.uydosh.com").replace(/\/$/, "")}${photoUrl}`;
  }
  function eventPinWhen(startsAt) {
    const date = new Date(startsAt);
    if (!startsAt || Number.isNaN(date.getTime())) return "";
    const lang = typeof getLang === "function" ? getLang() : "ru";
    const options = { timeZone: "Asia/Tashkent" };
    const day = new Intl.DateTimeFormat(lang, { ...options, day: "numeric", month: "long" }).format(date);
    const clock = new Intl.DateTimeFormat(lang, { ...options, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
    return `${day}, ${clock}`;
  }
  function eventPinCardHtml(pin) {
    const photo = eventPhotoSrc(pin.photo_url);
    const when = eventPinWhen(pin.starts_at);
    const venue = String(pin.venue || "").trim();
    const meta = [
      when ? `<span>${UyDosh.iconClock?.() || ""}<span>${escapeHtml(when)}</span></span>` : "",
      venue ? `<span>${UyDosh.iconPin?.() || ""}<span>${escapeHtml(venue)}</span></span>` : "",
    ].filter(Boolean).join("");
    const thumb = photo
      ? `<div class="map-pin-tooltip-photo"><img alt="" src="${escapeHtml(photo)}"></div>`
      : `<div class="map-pin-tooltip-photo"></div>`;
    return `<div class="map-pin-tooltip-card">
      <button type="button" class="map-pin-tooltip-close" data-map-tooltip-close aria-label="${escapeHtml(UyDosh.t?.("map.tooltip.close") || "Закрыть")}">×</button>
      <a class="map-pin-tooltip-link" href="${escapeHtml(pin.href || "")}">
        ${thumb}
        <div class="map-pin-tooltip-body">
          <div class="map-pin-tooltip-title">${escapeHtml(pin.title || "")}</div>
          ${meta ? `<div class="map-pin-tooltip-meta">${meta}</div>` : ""}
        </div>
      </a>
    </div>`;
  }
  function hideEventPinTooltip() {
    const tooltip = $("event-map-tooltip");
    if (!tooltip) return;
    tooltip.hidden = true;
    tooltip.replaceChildren();
  }
  function showEventPinTooltip(pinOrPins) {
    const tooltip = $("event-map-tooltip");
    const pins = (Array.isArray(pinOrPins) ? pinOrPins : [pinOrPins]).filter((pin) => pin?.href);
    if (!tooltip || !pins.length) return;
    UyDosh.haptic?.selection?.();
    const slides = pins.map((pin) => `<div class="map-pin-carousel-slide">${eventPinCardHtml(pin)}</div>`).join("");
    const dots = pins.length > 1 && pins.length <= 8
      ? `<div class="map-pin-carousel-dots">${pins.map((_, index) => `<span class="map-pin-carousel-dot" data-carousel-dot="${index}" aria-current="${index === 0 ? "true" : "false"}"></span>`).join("")}</div>`
      : "";
    tooltip.innerHTML = `<div class="map-pin-carousel${pins.length === 1 ? " map-pin-carousel--single" : ""}">
      <div class="map-pin-carousel-track" data-map-carousel-track>${slides}</div>
      ${dots}
    </div>`;
    tooltip.hidden = false;
    for (const button of tooltip.querySelectorAll("[data-map-tooltip-close]")) {
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        hideEventPinTooltip();
      });
    }
    const track = tooltip.querySelector("[data-map-carousel-track]");
    track?.addEventListener("scroll", () => {
      const slide = track.querySelector(".map-pin-carousel-slide");
      if (!slide) return;
      const index = Math.round(track.scrollLeft / Math.max(slide.offsetWidth + 10, 1));
      for (const dot of tooltip.querySelectorAll("[data-carousel-dot]")) {
        dot.setAttribute("aria-current", Number(dot.dataset.carouselDot) === index ? "true" : "false");
      }
    }, { passive: true });
  }
  function showMapStatus(mode, message) {
    const status = $("event-map-status");
    if (!status) return;
    status.classList.remove("map-loading");
    status.removeAttribute("aria-label");
    if (mode === "hide") {
      status.hidden = true;
      status.replaceChildren();
      return;
    }
    status.hidden = false;
    if (mode === "loading") {
      status.classList.add("map-loading");
      status.setAttribute("aria-label", UyDosh.t?.("map.loading") || R.t("loading"));
      status.innerHTML = `<span class="loading-spinner map-loading-spinner" aria-hidden="true"></span>`;
      return;
    }
    status.textContent = message || "";
  }
  const eventPinImages = new Map();
  const eventPinIconCache = new Map();
  const EVENT_PIN_CANVAS = 40;
  const EVENT_PIN_CENTER = 18;
  const CATEGORY_PIN_COLOR = {
    general_events: ["#f87171", "#b91c1c"],
    tech_and_startups: ["#60a5fa", "#1d4ed8"],
    board_games_and_social: ["#c084fc", "#7e22ce"],
    outdoor_and_travel: ["#2dd4bf", "#0f766e"],
    cinema_and_entertainment: ["#f472b6", "#be185d"],
    education_and_volunteering: ["#fbbf24", "#b45309"],
    sports_and_fitness: ["#a3e635", "#4d7c0f"],
    nightlife_and_parties: ["#8b5cf6", "#6d28d9"],
  };
  function eventCategoryGlyphName(category) {
    return R.categoryIcon(category) || "mapPin";
  }
  function eventPinColors(category) {
    return CATEGORY_PIN_COLOR[category] || ["#c084fc", "#7e22ce"];
  }
  function eventGlyphUrl(name, color) {
    const raw = UyDosh.iconChrome?.(name) || UyDosh.iconChrome?.("mapPin") || "";
    if (!raw) return "";
    const svg = raw
      .replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" ')
      .replace(/currentColor/g, color);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  function warmEventPinIcons() {
    const jobs = R.categories.map((category) => {
      const name = eventCategoryGlyphName(category);
      const color = eventPinColors(category)[1];
      return { key: `${name}:${color}`, url: eventGlyphUrl(name, color) };
    });
    return Promise.all(jobs.map(({ key, url }) => {
      if (eventPinImages.has(key) || !url) return Promise.resolve();
      return new Promise((resolve) => {
        const image = new Image();
        image.onload = () => {
          eventPinImages.set(key, image);
          resolve();
        };
        image.onerror = () => resolve();
        image.src = url;
      });
    }));
  }
  function eventMapPinIcon(category, count) {
    const total = Math.max(1, Number(count) || 1);
    const name = eventCategoryGlyphName(category);
    const [ring, glyphColor] = eventPinColors(category);
    const key = `${name}:${glyphColor}:${total > 9 ? "9+" : total}`;
    const cached = eventPinIconCache.get(key);
    if (cached) return cached;
    const canvas = document.createElement("canvas");
    canvas.width = EVENT_PIN_CANVAS;
    canvas.height = EVENT_PIN_CANVAS;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.beginPath();
    ctx.arc(EVENT_PIN_CENTER, EVENT_PIN_CENTER, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ring;
    ctx.stroke();
    const glyph = eventPinImages.get(`${name}:${glyphColor}`);
    if (glyph) {
      const glyphSize = 16;
      ctx.drawImage(glyph, EVENT_PIN_CENTER - glyphSize / 2, EVENT_PIN_CENTER - glyphSize / 2, glyphSize, glyphSize);
    }
    if (total > 1) {
      const badgeX = EVENT_PIN_CENTER + 10;
      const badgeY = EVENT_PIN_CENTER + 10;
      const label = total > 9 ? "9+" : String(total);
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, 8, 0, Math.PI * 2);
      ctx.fillStyle = glyphColor;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 9px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, badgeX, badgeY + 0.5);
    }
    let href = "";
    try { href = canvas.toDataURL("image/png"); } catch { return null; }
    const icon = {
      href,
      size: [EVENT_PIN_CANVAS, EVENT_PIN_CANVAS],
      offset: [-EVENT_PIN_CENTER, -EVENT_PIN_CENTER],
    };
    if (glyph) eventPinIconCache.set(key, icon);
    return icon;
  }
  UyDosh.eventMapPinIcon = eventMapPinIcon;
  async function renderEventMap() {
    const panel = $("event-map-panel");
    const canvas = $("event-map");
    if (!panel || !canvas || view !== "map") return;
    const ticket = ++mapGeneration;
    const events = data?.events || [];
    const iconsReady = warmEventPinIcons();
    showMapStatus("loading");
    const queries = events
      .map((event) => ({ event, query: R.eventMapQuery(event) }))
      .filter((item) => item.query);
    const unique = [...new Set(queries.map((item) => item.query))];
    let preferApi = false;
    try { preferApi = Boolean(await UyDosh.ensureTelegramMiniAppSession?.()); } catch { /* anonymous geocoding */ }
    if (ticket !== mapGeneration || view !== "map") return;
    const points = new Map();
    let cursor = 0;
    async function worker() {
      while (cursor < unique.length) {
        if (ticket !== mapGeneration) return;
        const query = unique[cursor++];
        points.set(query, await geocodeVenue(query, preferApi));
      }
    }
    await Promise.all([...Array.from({ length: Math.min(4, unique.length) }, worker), iconsReady]);
    if (ticket !== mapGeneration || view !== "map") return;
    const EVENT_COUNT_ICON = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="5" width="16" height="15" rx="2" stroke="currentColor" stroke-width="2"></rect>
      <path d="M8 3.5V7M16 3.5V7M4 10h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path>
    </svg>`;
    const pins = [];
    for (const item of queries) {
      const point = points.get(item.query);
      if (!point) continue;
      pins.push({
        id: pins.length + 1,
        ...point,
        href: eventHref(item.event),
        title: item.event.title,
        venue: item.event.venue,
        starts_at: item.event.starts_at,
        photo_url: item.event.photo_url,
        eventPin: true,
        eventCategory: item.event.category,
      });
    }
    hideEventPinTooltip();
    try {
      const mapModule = window.UyDoshMap || await UyDosh.loadYandexMapModule();
      if (ticket !== mapGeneration || view !== "map") return;
      const map = await mapModule.renderPinsMap(canvas, {
        pins,
        lang: typeof getLang === "function" ? getLang() : "ru",
        showLayerControls: false,
        resultsCountIconSvg: EVENT_COUNT_ICON,
        onPinClick: showEventPinTooltip,
        onMapClick: hideEventPinTooltip,
        isStale: () => ticket !== mapGeneration || view !== "map",
      });
      if (ticket !== mapGeneration) return;
      if (map && pins.length) showMapStatus("hide");
      else showMapStatus("message", events.length ? R.t("mapMissing") : R.t("empty"));
    } catch {
      if (ticket !== mapGeneration) return;
      showMapStatus("message", R.t("mapMissing"));
    }
    scheduleEventMapHeight();
  }
  let mapHeightFrame = 0;
  function syncEventMapHeight() {
    const panel = $("event-map-panel");
    if (!panel || view !== "map" || panel.hidden) return;
    const viewportHeight = window.visualViewport?.height || window.innerHeight;
    const top = panel.getBoundingClientRect().top;
    if (!Number.isFinite(viewportHeight) || !Number.isFinite(top)) return;
    const insetBottom = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue("--uydosh-tg-inset-bottom"),
    ) || 0;
    const tabbar = document.querySelector(".mini-app-tabbar");
    const categories = $("event-categories");
    const categoriesTop = categories?.getBoundingClientRect().top;
    const tabbarTop = tabbar
      ? tabbar.getBoundingClientRect().top
      : viewportHeight - Math.max(0, insetBottom);
    const parentBottom = panel.parentElement?.getBoundingClientRect().bottom;
    const chromeTop = categoriesTop > 0 ? categoriesTop : tabbarTop;
    const limit = Math.min(chromeTop - 8, Number.isFinite(parentBottom) ? parentBottom : viewportHeight);
    const available = Math.floor(limit - top);
    if (!Number.isFinite(available) || available < 160) return;
    panel.style.height = `${available}px`;
    const canvas = $("event-map");
    if (canvas && typeof UyDoshMap?.reflowMap === "function") UyDoshMap.reflowMap(canvas);
  }
  function scheduleEventMapHeight() {
    if (mapHeightFrame) cancelAnimationFrame(mapHeightFrame);
    mapHeightFrame = requestAnimationFrame(() => {
      mapHeightFrame = 0;
      syncEventMapHeight();
    });
  }
  window.addEventListener("resize", scheduleEventMapHeight, { passive: true });
  window.visualViewport?.addEventListener("resize", scheduleEventMapHeight, { passive: true });
  function setEventView(next) {
    view = next === "map" ? "map" : "list";
    try { localStorage.setItem("uydosh_tg_events_view", view); } catch { /* private mode */ }
    document.body.classList.toggle("view-map", view === "map");
    document.querySelector("main.radar-feed")?.classList.toggle("view-map", view === "map");
    for (const tab of document.querySelectorAll("[data-event-view]")) {
      tab.setAttribute("aria-selected", String(tab.dataset.eventView === view));
    }
    const mapOn = view === "map";
    if ($("radar-list")) $("radar-list").hidden = mapOn;
    const panel = $("event-map-panel");
    if (panel) {
      panel.hidden = !mapOn;
      if (!mapOn) panel.style.height = "";
    }
    if (!mapOn) {
      hideEventPinTooltip();
      maybeLoadMore();
      return;
    }
    scheduleEventMapHeight();
    if (data) renderEventMap();
    else showMapStatus("loading");
  }
  async function load() {
    const ticket = ++generation;
    if (offset === 0 || detail) {
      data = null;
      $("radar-list").replaceChildren();
    }
    $("radar-retry").hidden = true;
    if (!detail && offset > 0) showMoreLoading(true);
    else {
      showMoreLoading(false);
      R.loading($("radar-status"));
      if (!detail && view === "map") showMapStatus("loading");
    }
    loading = true;
    try {
      try { await UyDosh.ensureTelegramMiniAppSession?.(); } catch { /* The public feed still loads. */ }
      const id = new URLSearchParams(location.search).get("id");
      if (detail && !/^[1-9]\d*$/.test(id || ""))
        throw Object.assign(new Error(), { status: 404 });
      const params = {
        ...filters,
        offset,
        limit: 20,
        language: typeof getLang === "function" ? getLang() : "ru",
      };
      let result;
      try {
        result = await UyDosh.cityRadarPublic(detail ? "/" + id : "", params);
      } catch (error) {
        if (error.status !== 400) throw error;
        const withoutLanguage = { ...params };
        delete withoutLanguage.language;
        result = await UyDosh.cityRadarPublic(detail ? "/" + id : "", withoutLanguage);
      }
      if (ticket !== generation) return;
      data =
        !detail && offset > 0 && data
          ? {
              ...result,
              events: [
                ...new Map(
                  [...data.events, ...result.events].map((event) => [
                    String(event.id),
                    event,
                  ]),
                ).values(),
              ],
            }
          : result;
      next = result.next_offset;
      render();
    } catch (error) {
      if (ticket !== generation) return;
      $("radar-status").textContent = R.t(
        error.status === 503
          ? "unavailable"
          : error.status === 404
            ? "missing"
            : "error",
      );
      $("radar-retry").hidden = error.status === 404;
      if (!detail && view === "map") showMapStatus("hide");
    } finally {
      if (ticket === generation) {
        loading = false;
        showMoreLoading(false);
        if (!detail && view === "list") {
          const schedule = window.requestAnimationFrame || ((fn) => fn());
          schedule(() => {
            if (ticket === generation) maybeLoadMore();
          });
        }
      }
    }
  }
  function showMoreLoading(on) {
    const more = $("radar-more");
    if (!more) return;
    more.hidden = !on;
    if (on) R.loading(more);
    else more.replaceChildren();
  }
  function loadMore() {
    if (detail || view !== "list" || loading || next == null) return;
    offset = next;
    load();
  }
  function maybeLoadMore() {
    if (detail || view !== "list" || loading || next == null) return;
    const sentinel = $("radar-sentinel");
    const rect = sentinel?.getBoundingClientRect?.();
    const height = window.innerHeight || 0;
    if (!rect || rect.top > height + 240) return;
    loadMore();
  }
  if (!detail) {
    if (typeof IntersectionObserver === "function") {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore();
      }, { root: null, rootMargin: "240px 0px", threshold: 0 });
      const sentinel = $("radar-sentinel");
      if (sentinel) observer.observe(sentinel);
    }
    $("event-view-tabs")?.addEventListener("click", (event) => {
      const tab = event.target.closest("[data-event-view]");
      if (!tab || tab.getAttribute("aria-selected") === "true") return;
      setEventView(tab.dataset.eventView);
    });
    try {
      view = localStorage.getItem("uydosh_tg_events_view") === "map" ? "map" : "list";
    } catch { view = "list"; }
    if (view === "map") setEventView("map");
  }
  $("radar-retry").addEventListener("click", load);
  document.addEventListener("uydosh:langchange", () => {
    labels();
    offset = 0;
    data = null;
    load();
  });
  labels();
  if (!detail) {
    const categoryBar = $("event-categories");
    const rewind = $("event-categories-rewind");
    categoryBar?.addEventListener("scroll", syncCategoryRewind, { passive: true });
    rewind?.addEventListener("click", () => scrollCategoriesTo(0));
    syncCategoryRewind();
  }
  if (!detail && typeof ResizeObserver === "function") {
    const categoryBar = $("event-categories");
    if (categoryBar) {
      let frame = 0;
      new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          fitCategoryScrollEnd();
          const selected = categoryBar.querySelector("[aria-pressed='true']");
          if (selected) centerCategory(selected, false);
        });
      }).observe(categoryBar);
    }
  }
  load();
  if (detail) {
    (async () => {
      try {
        admin = Boolean(await UyDosh.ensureTelegramMiniAppSession?.()) && Boolean(UyDosh.isAdmin?.());
        if (admin && data) render();
      } catch { admin = false; }
    })();
  }
})();
