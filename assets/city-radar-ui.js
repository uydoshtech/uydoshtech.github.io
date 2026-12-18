/* Shared presentation only: source content is always rendered as text. */
window.CityRadarUI = (() => {
  const categories = [
    "general_events",
    "tech_and_startups",
    "board_games_and_social",
    "outdoor_and_travel",
    "cinema_and_entertainment",
    "education_and_volunteering",
    "sports_and_fitness",
    "nightlife_and_parties",
  ];
  const categoryIcons = {
    "": "list",
    general_events: "mapPin",
    tech_and_startups: "code",
    board_games_and_social: "dice",
    outdoor_and_travel: "foldedMap",
    cinema_and_entertainment: "camera",
    education_and_volunteering: "graduationCap",
    sports_and_fitness: "dumbbell",
    nightlife_and_parties: "discoBall",
  };
  const strings = {
    ru: {
      company: "Собираю компанию",
      deleteEvent: "Удалить мероприятие",
      confirmDelete: "Удалить мероприятие из афиши?",
      eventDeleted: "Мероприятие удалено из афиши.",
      title: "Куда пойдём?",
      more: "Показать ещё",
      details: "Подробнее",
      subtitle: "Куда сходить в Ташкенте",
      category: "Категория",
      from: "С даты",
      to: "По дату",
      apply: "Показать",
      retry: "Повторить",
      previous: "Назад",
      next: "Далее",
      back: "← Афиша",
      all: "Все",
      loading: "Загружаем…",
      emptyTitle: "Скоро будут мероприятия",
      empty: "Афиша уже собирается. Возвращайтесь чуть позже.",
      unavailable: "Афиша пока недоступна. Загляните позже.",
      missing: "Мероприятие больше не доступно.",
      error: "Не удалось загрузить. Попробуйте ещё раз.",
      dates: "Дата окончания должна быть не раньше даты начала.",
      free: "Бесплатно",
      unknown: "Стоимость не указана",
      venue: "Место уточняется",
      source: "Пост в Telegram",
      imGoing: "Я иду",
      notGoing: "Я не иду",
      register: "Регистрация",
      call: "Позвонить",
      map: "Карта",
      mapMissing: "Не удалось показать точку на карте",
      rescheduled: "Дата изменена",
      today: "Сегодня",
      tomorrow: "Завтра",
      past: "Уже прошло",
      ongoing: "Идёт",
      cats: [
        "Городские события",
        "IT и стартапы",
        "Настолки и квизы",
        "Походы и путешествия",
        "Кино и развлечения",
        "Образование",
        "Спорт",
        "Вечеринки и клубы",
      ],
    },
    uz: {
      company: "Birga boramiz",
      deleteEvent: "Tadbirni öçiriş",
      confirmDelete: "Tadbir afişadan öçirilsinmi?",
      eventDeleted: "Tadbir afişadan öçirildi.",
      title: "Qayerga boramiz?",
      more: "Yana körsatiş",
      details: "Batafsil",
      subtitle: "Toşkentda qayerga boriş mumkin",
      category: "Turkum",
      from: "Sanadan",
      to: "Sanagaça",
      apply: "Körsatiş",
      retry: "Qayta uriniş",
      previous: "Orqaga",
      next: "Keyingi",
      back: "← Afişa",
      all: "Barçasi",
      loading: "Yuklanmoqda…",
      emptyTitle: "Tadbirlar tez orada çiqadi",
      empty: "Afişani yiğyapmiz. Birozdan keyin qayting.",
      unavailable: "Afişa hozirça mavjud emas. Keyinroq qayting.",
      missing: "Tadbir endi mavjud emas.",
      error: "Yuklab bölmadi. Qayta urinib köring.",
      dates: "Tugaş sanasi boşlaniş sanasidan oldin bölmasligi kerak.",
      free: "Bepul",
      unknown: "Narx körsatilmagan",
      venue: "Joy aniqlaştirilmoqda",
      source: "Telegram posti",
      imGoing: "Boraman",
      notGoing: "Bormayman",
      register: "Röyxatdan ötiş",
      call: "Qönğiroq",
      map: "Xarita",
      mapMissing: "Nuqtani xaritada körsatib bölmadi",
      rescheduled: "Sana özgardi",
      today: "Bugun",
      tomorrow: "Ertaga",
      past: "Ötib ketdi",
      ongoing: "Davom etmoqda",
      cats: [
        "Şahar tadbirlari",
        "IT va startaplar",
        "Stol öyinlari va viktorinalar",
        "Sayohat va toğ yurişlari",
        "Kino va köngiloçar tadbirlar",
        "Ta’lim",
        "Sport",
        "Bazmlar va klublar",
      ],
    },
    en: {
      company: "Find your people",
      deleteEvent: "Delete event",
      confirmDelete: "Remove this event from the feed?",
      eventDeleted: "Event removed from the feed.",
      title: "Where shall we go?",
      more: "Show more",
      details: "View details",
      subtitle: "Things to do in Tashkent",
      category: "Category",
      from: "From",
      to: "Through",
      apply: "Show events",
      retry: "Retry",
      previous: "Previous",
      next: "Next",
      back: "← Events",
      all: "All",
      loading: "Loading…",
      emptyTitle: "Events are on the way",
      empty: "We’re putting the lineup together. Come back in a bit.",
      unavailable: "Events are currently unavailable. Check back later.",
      missing: "This event is no longer available.",
      error: "Could not load events. Please try again.",
      dates: "End date must not precede start date.",
      free: "Free",
      unknown: "Price not specified",
      venue: "Venue to be confirmed",
      source: "Telegram post",
      imGoing: "I'm going",
      notGoing: "Not going",
      register: "Register",
      call: "Call",
      map: "Map",
      mapMissing: "Couldn't place this event on the map",
      rescheduled: "Date changed",
      today: "Today",
      tomorrow: "Tomorrow",
      past: "Already happened",
      ongoing: "On now",
      cats: [
        "City events",
        "Tech and startups",
        "Board games and quizzes",
        "Outdoors and travel",
        "Cinema and entertainment",
        "Education",
        "Sports",
        "Parties and clubs",
      ],
    },
  };
  const lang = () => (strings[UyDosh.getLang?.()] ? UyDosh.getLang() : "ru");
  const t = (key) => strings[lang()][key];
  function tashkentDayIndex(date) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tashkent", year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(date);
    const value = (type) => Number(parts.find((part) => part.type === type)?.value);
    return Math.floor(Date.UTC(value("year"), value("month") - 1, value("day")) / 86400000);
  }
  function inDays(days) {
    if (lang() === "uz") return `${days} kundan keyin`;
    if (lang() === "en") return `In ${days} day${days === 1 ? "" : "s"}`;
    const mod10 = days % 10;
    const mod100 = days % 100;
    const word = mod10 === 1 && mod100 !== 11
      ? "день"
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? "дня"
        : "дней";
    return `Через ${days} ${word}`;
  }
  function eventCountdown(startsAt, endsAt) {
    const start = new Date(startsAt);
    if (!startsAt || Number.isNaN(start.getTime())) return null;
    const end = endsAt ? new Date(endsAt) : null;
    const today = tashkentDayIndex(new Date());
    const startDay = tashkentDayIndex(start);
    const endDay = end && !Number.isNaN(end.getTime()) ? tashkentDayIndex(end) : startDay;
    if (endDay < today) return { text: t("past"), tone: "past" };
    if (startDay < today) return { text: t("ongoing"), tone: "today" };
    const days = startDay - today;
    if (days === 0) return { text: t("today"), tone: "today" };
    if (days === 1) return { text: t("tomorrow"), tone: "soon" };
    return { text: inDays(days), tone: days <= 2 ? "soon" : "later" };
  }
  function tashkentFields(date) {
    const parts = new Intl.DateTimeFormat(lang(), {
      timeZone: "Asia/Tashkent",
      day: "numeric", month: "long", year: "numeric", weekday: "long",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(date);
    const get = (type) => parts.find((part) => part.type === type)?.value || "";
    return {
      day: get("day"), month: get("month"), year: get("year"), weekday: get("weekday"),
      clock: `${get("hour")}:${get("minute")}`,
      midnight: get("hour") === "00" && get("minute") === "00",
    };
  }
  function eventSchedule(startsAt, endsAt) {
    const start = new Date(startsAt);
    if (!startsAt || Number.isNaN(start.getTime())) return null;
    const end = endsAt ? new Date(endsAt) : null;
    const hasEnd = end && !Number.isNaN(end.getTime()) && tashkentDayIndex(end) > tashkentDayIndex(start);
    const a = tashkentFields(start);
    const thisYear = tashkentFields(new Date()).year;
    if (!hasEnd) {
      const day = a.year === thisYear ? `${a.day} ${a.month}` : `${a.day} ${a.month} ${a.year}`;
      return { date: `${day}, ${a.weekday}`, clock: a.clock };
    }
    const b = tashkentFields(end);
    let date = a.month === b.month && a.year === b.year
      ? `${a.day}–${b.day} ${a.month}`
      : a.year === b.year
        ? `${a.day} ${a.month} — ${b.day} ${b.month}`
        : `${a.day} ${a.month} ${a.year} — ${b.day} ${b.month} ${b.year}`;
    if (a.year !== thisYear && a.year === b.year) date += ` ${a.year}`;
    const closing = b.clock === "23:59" || b.midnight;
    const clock = a.midnight && closing ? "" : closing ? a.clock : `${a.clock}–${b.clock}`;
    return { date, clock };
  }
  function eventGoingCount(event) {
    if (event?.source_kind !== "community") return null;
    const direct = Number(event.going_count);
    if (Number.isFinite(direct) && direct >= 1) return direct;
    const capacity = Number(event.capacity);
    const left = Number(event.spots_left);
    if (Number.isFinite(capacity) && Number.isFinite(left)) return Math.max(1, capacity - left);
    return null;
  }
  function goingText(count) {
    const n = Math.abs(Number(count));
    const code = lang();
    if (code === "en") return n === 1 ? "1 going" : `${n} going`;
    if (code === "uz") return `${n} kişi boradi`;
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `Идёт ${n}`;
    return `Идут ${n}`;
  }
  function eventWhenBadge(countdown) {
    const badge = node("div", null, `radar-event-when radar-event-when--${countdown.tone}`);
    const icon = node("span", null, "radar-meta-icon");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = UyDosh.iconClock?.() || "";
    badge.append(icon, node("span", countdown.text));
    return badge;
  }
  function eventPriceText(price) {
    if (price == null || price.amount == null || price.amount === "") return t("unknown");
    const amount = Number(price.amount);
    if (!Number.isFinite(amount)) return t("unknown");
    if (amount === 0) return t("free");
    const currency = String(price.currency || "").trim().toUpperCase();
    if (currency === "UZS") {
      const whole = Math.round(amount);
      const digits = String(Math.abs(whole)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
      return `${whole < 0 ? "-" : ""}${digits} UZS`;
    }
    return `${new Intl.NumberFormat(lang()).format(amount)}${currency ? ` ${currency}` : ""}`;
  }
  const node = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  const telegramProfile = /(?<![A-Za-z0-9_.])(?:@([A-Za-z][A-Za-z0-9_]{4,31})(?![A-Za-z0-9_])|(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog)\/([A-Za-z][A-Za-z0-9_]{4,31})\/?(?:\?[^\s)]*)?(?:#[^\s)]*)?(?![A-Za-z0-9_/]))/gi;
  function mentionLink(handle) {
    const href = `https://t.me/${encodeURIComponent(handle)}`;
    const link = node("a", `@${handle}`, "radar-telegram-mention");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.addEventListener("click", (event) => {
      const open = window.Telegram?.WebApp?.openTelegramLink;
      if (typeof open !== "function") return;
      event.preventDefault();
      open(href);
    });
    return link;
  }
  function safeHttpUrl(value) {
    try {
      const parsed = new URL(String(value || "").trim());
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) return "";
      return parsed.href;
    } catch {
      return "";
    }
  }
  function textLink(label, href) {
    const link = node("a", label, "radar-telegram-mention");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.addEventListener("click", (event) => {
      const app = window.Telegram?.WebApp;
      if (isTelegramUrl(href) && typeof app?.openTelegramLink === "function") {
        event.preventDefault();
        app.openTelegramLink(href);
        return;
      }
      if (typeof app?.openLink === "function") {
        event.preventDefault();
        app.openLink(href);
      }
    });
    return link;
  }
  function shieldDescriptionLinks(text) {
    const links = [];
    const shielded = String(text || "").replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)|\s+\((https?:\/\/[^)\s]+)\)|https?:\/\/[^\s<>"')]+/g, (full, label, markdownUrl) => {
      const token = `[[LINK_${links.length}]]`;
      if (label && markdownUrl) {
        links.push(`(${markdownUrl})`);
        return `[${label}]${token}`;
      }
      if (full.startsWith("http")) {
        links.push(full);
        return token;
      }
      links.push(full.trim());
      return ` ${token}`;
    });
    return { text: shielded, links };
  }
  function restoreDescriptionLinks(text, links) {
    const restored = String(text || "").replace(/\[\[LINK_(\d+)\]\]/g, (token, index) => links[Number(index)] ?? token);
    const missing = links.filter((link) => link && !restored.includes(link.trim()));
    return missing.length ? `${restored.trim()}\n${missing.map((link) => link.trim()).join("\n")}` : restored;
  }
  const labeledLink = /\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)|(\S{1,80})\s+\((https?:\/\/[^)\s]+)\)/gi;
  const bareLink = /https?:\/\/[^\s<>"')]+/gi;
  function renderDescription(el, text) {
    const source = String(text || "");
    el.replaceChildren();
    let cursor = 0;
    while (cursor < source.length) {
      telegramProfile.lastIndex = cursor;
      labeledLink.lastIndex = cursor;
      bareLink.lastIndex = cursor;
      const mention = telegramProfile.exec(source);
      const label = labeledLink.exec(source);
      const url = bareLink.exec(source);
      const picks = [
        mention && { index: mention.index, kind: "mention", match: mention },
        label && safeHttpUrl(label[2] || label[4]) && { index: label.index, kind: "label", match: label },
        url && safeHttpUrl(url[0].replace(/[),.;:!?]+$/, "")) && { index: url.index, kind: "url", match: url },
      ].filter(Boolean).sort((a, b) => a.index - b.index);
      const next = picks[0];
      if (!next || next.index < cursor) break;
      if (next.index > cursor) el.append(node("span", source.slice(cursor, next.index)));
      if (next.kind === "mention") {
        el.append(mentionLink(next.match[1] || next.match[2]));
        cursor = next.index + next.match[0].length;
      } else if (next.kind === "label") {
        const href = safeHttpUrl(next.match[2] || next.match[4]);
        const caption = (next.match[1] || next.match[3] || "").trim();
        el.append(caption ? textLink(caption, href) : node("span", next.match[0]));
        cursor = next.index + next.match[0].length;
      } else {
        const raw = next.match[0].replace(/[),.;:!?]+$/, "");
        el.append(textLink(raw, safeHttpUrl(raw)));
        cursor = next.index + raw.length;
      }
    }
    if (cursor < source.length) el.append(node("span", source.slice(cursor)));
  }
  const link = (text, url) => {
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) return null;
      const a = node("a", text);
      a.href = parsed.href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      return a;
    } catch {
      return null;
    }
  };
  const category = (value) => t("cats")[categories.indexOf(value)] || value;
  const categoryIcon = (value) => categoryIcons[value] || "";
  const eventLanguages = [
    ["uz", "🇺🇿", "Özbekça"],
    ["ru", "🇷🇺", "Русский"],
    ["en", "🇬🇧", "English"],
  ];
  const eventTextStates = new Map();
  const feedTitleCache = new Map();
  let feedTitleJob = 0;
  function feedTitle(title) {
    const language = eventUiLanguage();
    if (eventTextMatchesLanguage(title, language)) return title;
    return feedTitleCache.get(`${language}\0${title}`) || title;
  }
  function eventTextState(event) {
    const key = `${event.source_kind || "telegram"}:${event.id}`;
    let state = eventTextStates.get(key);
    if (!state) {
      state = {
        title: String(event.title || ""),
        description: String(event.description || ""),
        venue: String(event.venue || "").trim(),
        cache: {},
        selected: "",
        pending: false,
        error: "",
      };
      eventTextStates.set(key, state);
    } else if (!state.selected && !state.pending) {
      state.title = String(event.title || "");
      state.description = String(event.description || "");
      state.venue = String(event.venue || "").trim();
    }
    return state;
  }
  function eventTranslationMessage(key) {
    return typeof window.t === "function" ? window.t(`detail.translation.${key}`) : "";
  }
  function eventUiLanguage() {
    const code = typeof UyDosh.getLang === "function" ? UyDosh.getLang() : "ru";
    return eventLanguages.some(([lang]) => lang === code) ? code : "ru";
  }
  function eventTextMatchesLanguage(text, language) {
    const cyrillic = text.match(/\p{Script=Cyrillic}/gu)?.length ?? 0;
    const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
    const uzbek = /[öğşç]|o['’‘ʻʼ]|g['’‘ʻʼ]|(\b(?:ning|uchun|bilan)\b)/iu.test(text);
    if (cyrillic + latin < 3) return true;
    if (language === "ru") return cyrillic > 0 && cyrillic >= latin;
    if (language === "uz") return latin >= cyrillic && uzbek;
    return latin > cyrillic && !uzbek;
  }
  function splitEventTranslation(text, hasDescription, originalTitle) {
    const translated = String(text || "").trim();
    if (!hasDescription || !translated.includes("\n\n")) return { title: hasDescription ? originalTitle : translated, description: hasDescription ? translated : "" };
    const parts = translated.split(/\n\n/);
    const title = parts.shift().trim() || originalTitle;
    return { title, description: parts.join("\n\n").trim() };
  }
  function addressFromText(text) {
    const lines = String(text || "").split(/\n/);
    const start = lines.findIndex((line) => /адрес\s*:/i.test(line));
    if (start < 0) return "";
    const first = lines[start].replace(/^.*адрес\s*:\s*/i, "").trim();
    const parts = first ? [first] : [];
    for (const line of lines.slice(start + 1)) {
      const trimmed = line.trim();
      if (!trimmed || /^(ориентир|бронир|телефон|вход|все вопросы|регистрац|@)/i.test(trimmed)) break;
      parts.push(trimmed);
    }
    return parts.join(" ").replace(/\s+/g, " ").trim();
  }
  function displayVenue(value) {
    return String(value || "").replace(/,\s*(?:Ташкент|Tashkent|Toshkent|Toşkent)$/i, "").trim();
  }
  async function translateVenue(venue, code) {
    const source = String(venue || "").trim();
    if (!source || eventTextMatchesLanguage(source, code)) return source;
    const result = await UyDosh.translateListingDescription(source, code);
    const text = result?.translatedText;
    return typeof text === "string" && text.trim() ? text.trim() : source;
  }
  function eventMapQuery(event) {
    const raw = addressFromText(event?.description) || String(event?.venue || "").trim();
    if (!raw) return "";
    if (/ташкент|toshkent|tashkent/i.test(raw)) return raw;
    if (/заамин|zaamin|самарканд|samarqand|samarkand|бухар|buxoro|bukhara|хива|xiva|khiva|нукус|nukus|андиж|andijon|andijan|ферган|farg['’ʻ]?ona|fergana|наманган|namangan|карши|qarshi|термез|termiz|термиз|чирчик|chirchiq|навои|navoiy|ургенч|urgench|коканд|qo['’ʻ]?qon|kokand|чарвак|chorvoq|charvak|чимган|chimgan/i.test(raw)) return raw;
    return `${raw}, Ташкент`;
  }
  function eventMapPoint(latitude, longitude) {
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (Math.abs(lat) < 0.01 && Math.abs(lon) < 0.01) return null;
    if (lat < 37 || lat > 46 || lon < 55 || lon > 74) return null;
    return { latitude: lat, longitude: lon };
  }
  function eventGeocodeCandidates(query) {
    const raw = String(query || "").trim();
    if (!raw) return [];
    const looksLikeAddress = (text) => /(?:\bул\.?\b|улиц|просп|пр-т|проезд|махал|р-н|район|ташкент|tashkent|toshkent|\d)/i.test(text);
    const parenthetical = [...raw.matchAll(/\(([^)]{4,160})\)/g)]
      .map((match) => match[1].replace(/\s+/g, " ").trim())
      .filter(looksLikeAddress);
    const stripped = raw.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
    const withoutMode = stripped
      .replace(/(^|[\s,])(?:офлайн|онлайн|online|offline)(?=$|[\s,.])/gi, "$1")
      .replace(/\s+/g, " ")
      .replace(/^[,\s]+|[,\s.]+$/g, "")
      .replace(/,\s*,/g, ",")
      .trim();
    const ordered = [...parenthetical, raw, stripped, withoutMode];
    if (/ташкент|toshkent|tashkent/i.test(raw)) ordered.push("Ташкент");
    const seen = new Set();
    return ordered.filter((item) => {
      const key = item.toLowerCase();
      if (!item || item.length < 2 || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  async function eventCoordinates(query) {
    const candidates = eventGeocodeCandidates(query);
    let session = false;
    try { session = Boolean(await UyDosh.ensureTelegramMiniAppSession?.()); } catch { /* anonymous geocoding */ }
    if (session) {
      for (const candidate of candidates) {
        try {
          const result = await UyDosh.fetchGeocodeAddress?.({ text: candidate, lang: lang() });
          const point = eventMapPoint(result?.latitude, result?.longitude);
          if (point) return point;
        } catch { /* Try the next wording before the map script. */ }
      }
    }
    try {
      const mapModule = window.UyDoshMap || await UyDosh.loadYandexMapModule?.();
      const ymaps = await mapModule?.loadYandexScript(lang());
      for (const candidate of candidates) {
        const found = await ymaps?.geocode?.(candidate, { results: 1 });
        const coordinates = found?.geoObjects?.get?.(0)?.geometry?.getCoordinates?.();
        if (!Array.isArray(coordinates) || coordinates.length < 2) continue;
        const point = eventMapPoint(coordinates[0], coordinates[1]);
        if (point) return point;
      }
    } catch { /* Neither geocoder could place this venue. */ }
    return null;
  }
  async function mountEventMap(canvas, query) {
    const status = (text) => {
      canvas.replaceChildren(node("p", text, "radar-event-map-status"));
    };
    status(t("loading"));
    try {
      const point = await eventCoordinates(query);
      if (!canvas.isConnected) return;
      if (!point) {
        status(t("mapMissing"));
        return;
      }
      const mapModule = window.UyDoshMap || await UyDosh.loadYandexMapModule();
      canvas.replaceChildren();
      await mapModule.renderSinglePinMap(canvas, {
        ...point,
        lang: lang(),
        standardIcon: true,
        zoomControl: true,
      });
      mapModule.reflowMap?.(canvas);
    } catch {
      if (canvas.isConnected) status(t("mapMissing"));
    }
  }
  function eventPhoneNumber(text) {
    const source = String(text || "");
    const localPrefix = /^(?:90|91|93|94|95|97|98|99|33|88|77|50)/;
    for (let i = 0; i < source.length; i++) {
      const start = source[i];
      if (start !== "+" && !/\d/.test(start)) continue;
      if (start !== "+" && i > 0 && /\d/.test(source[i - 1])) continue;
      let digits = "";
      let gap = 0;
      let newlines = 0;
      for (let j = start === "+" ? i + 1 : i; j < source.length; j++) {
        const ch = source[j];
        if (/\d/.test(ch)) {
          digits += ch;
          gap = 0;
          if (digits.length > 15) break;
          continue;
        }
        if (/[\s().-]/.test(ch)) {
          if (ch === "\n" || ch === "\r") newlines += 1;
          gap += 1;
          if (gap > 3 || newlines > 1) break;
          continue;
        }
        break;
      }
      if (start === "+" && digits.length >= 10 && digits.length <= 15) return `+${digits}`;
      if (digits.startsWith("998") && digits.length === 12) return `+${digits}`;
      if (digits.length === 9 && localPrefix.test(digits)) return `+998${digits}`;
    }
    return "";
  }
  function isTelegramUrl(url) {
    try {
      const host = new URL(url).hostname.replace(/^www\./i, "").toLowerCase();
      return (
        host === "t.me" ||
        host.endsWith(".t.me") ||
        host === "telegram.me" ||
        host === "telegram.dog" ||
        host === "telegram.org" ||
        host === "web.telegram.org" ||
        host === "telegra.ph"
      );
    } catch {
      return false;
    }
  }
  function isMapUrl(url) {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
      const path = parsed.pathname.toLowerCase();
      if (host === "maps.google.com" || host === "maps.app.goo.gl" || host.startsWith("2gis.")) return true;
      if ((host === "google.com" || host === "google.ru") && path.startsWith("/maps")) return true;
      if (host.startsWith("maps.yandex.") || host === "yandex.maps") return true;
      return /(?:^|\.)yandex\.[a-z.]+$/.test(host) && (path.startsWith("/maps") || path.startsWith("/navi"));
    } catch {
      return false;
    }
  }
  function isProfileUrl(url) {
    try {
      const host = new URL(url).hostname.replace(/^www\./i, "").toLowerCase();
      return (
        host === "instagram.com" || host.endsWith(".instagram.com") ||
        host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtu.be" ||
        host === "facebook.com" || host.endsWith(".facebook.com") || host === "fb.com" || host === "fb.me" ||
        host === "tiktok.com" || host.endsWith(".tiktok.com") ||
        host === "twitter.com" || host === "x.com" ||
        host === "vk.com" || host.endsWith(".vk.com")
      );
    } catch {
      return false;
    }
  }
  function eventRegistrationUrl(event) {
    const text = `${event?.title || ""}\n${event?.description || ""}`;
    const found = [];
    const add = (value) => {
      const raw = String(value || "").trim().replace(/[),.;:!?]+$/, "");
      if (!raw || isTelegramUrl(raw) || isMapUrl(raw)) return;
      try {
        const parsed = new URL(raw);
        if (!["http:", "https:"].includes(parsed.protocol)) return;
        if (!found.includes(parsed.href)) found.push(parsed.href);
      } catch {
        /* The rest of the text may still contain a website. */
      }
    };
    add(event?.registration_url);
    for (const match of text.match(/https?:\/\/[^\s<>"']+/gi) || []) {
      if (!isProfileUrl(match)) add(match);
    }
    return found[0] || "";
  }
  function actionIcon(element, name) {
    const icon = node('span', null, 'radar-action-icon');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = UyDosh.iconChrome?.(name) || (name === 'trash' ? UyDosh.iconTrash?.() || '' : '');
    element.prepend(icon);
    element.className = `${element.className || ''} radar-icon-action`.trim();
    return element;
  }
  function goingAvatarSources(person) {
    const urls = [];
    const avatar = typeof person?.avatar_url === "string" ? person.avatar_url.trim() : "";
    if (avatar.startsWith("/")) urls.push(UyDosh.photoUrl?.(avatar) || "");
    else if (/^https?:\/\//i.test(avatar)) urls.push(avatar);
    const handle = typeof person?.telegram_username === "string" ? person.telegram_username.trim().replace(/^@+/, "") : "";
    if (handle) urls.push(UyDosh.telegramAvatarUrl?.(handle) || "");
    return urls.filter((url, index) => url && urls.indexOf(url) === index);
  }
  function goingFace(person, zIndex) {
    const face = node("span", null, "radar-going-face");
    face.style.zIndex = String(zIndex);
    const sources = goingAvatarSources(person);
    const paint = (index) => {
      face.replaceChildren();
      const src = sources[index];
      if (!src) {
        face.innerHTML = UyDosh.iconChrome?.("person") || "";
        return;
      }
      const img = node("img");
      img.alt = "";
      img.referrerPolicy = "no-referrer";
      img.src = src;
      img.addEventListener("error", () => paint(index + 1));
      face.append(img);
    };
    paint(0);
    return face;
  }
  function goingFaces(event, countFirst = false) {
    const total = Math.max(0, Number(event.going_count) || 0);
    if (!total) return null;
    const preview = Array.isArray(event.going_preview) ? event.going_preview : [];
    const shown = Math.min(3, total);
    const extra = total - shown;
    const row = node("div", null, "radar-going-faces");
    const stack = node("span", null, "radar-going-stack");
    stack.setAttribute("aria-hidden", "true");
    for (let index = 0; index < shown; index += 1) {
      stack.append(goingFace(preview[index], shown - index + (extra > 0 ? 1 : 0)));
    }
    if (extra > 0) {
      const more = node("span", `+${extra}`, "radar-going-face radar-going-more");
      more.style.zIndex = "0";
      stack.append(more);
    }
    const count = node("span", goingText(total), "radar-going-faces-count");
    if (countFirst) row.append(count, stack);
    else row.append(stack, count);
    return row;
  }
  function goingButton(event, onChange) {
    const button = node("button", null, "radar-going radar-icon-action");
    button.type = "button";
    const icon = node("span", null, "radar-action-icon");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = UyDosh.iconChrome?.("users") || "";
    const label = node("span", t("imGoing"));
    const count = node("span", "0", "radar-going-count");
    button.append(icon, label, count);
    let notify = false;
    const paint = () => {
      const total = Math.max(0, Number(event.going_count) || 0);
      count.textContent = String(total);
      const on = event.viewer_going === true;
      const caption = on ? t("notGoing") : t("imGoing");
      label.textContent = caption;
      button.setAttribute("aria-pressed", on ? "true" : "false");
      button.setAttribute("aria-label", `${caption} · ${total}`);
      if (notify) onChange?.();
    };
    paint();
    notify = true;
    button.addEventListener("click", async (clickEvent) => {
      clickEvent.preventDefault();
      clickEvent.stopPropagation();
      if (button.disabled) return;
      const next = button.getAttribute("aria-pressed") !== "true";
      const previous = {
        going_count: event.going_count,
        viewer_going: event.viewer_going,
        going_preview: event.going_preview,
      };
      button.disabled = true;
      try {
        const ready = await UyDosh.ensureTelegramMiniAppSession?.();
        if (ready === false) return;
        event.viewer_going = next;
        event.going_count = Math.max(0, (Number(previous.going_count) || 0) + (next ? 1 : -1));
        paint();
        const result = await UyDosh.cityRadarGoing(event.id, next);
        event.viewer_going = result?.going === true;
        event.going_count = Number(result?.going_count) || 0;
        if (Array.isArray(result?.going_preview)) event.going_preview = result.going_preview;
        paint();
      } catch {
        event.going_count = previous.going_count;
        event.viewer_going = previous.viewer_going;
        event.going_preview = previous.going_preview;
        paint();
      } finally {
        button.disabled = false;
      }
    });
    return button;
  }
  function card(event, detail = false, options = {}) {
    const el = node("article", null, "radar-card radar-event-card");
    const countdown = eventCountdown(event.starts_at, event.ends_at);
    const when = countdown ? eventWhenBadge(countdown) : null;
    let cover = null;
    if (event.photo_url) {
      try {
        const base = new URL(UyDosh.API_BASE || "https://api.uydosh.com");
        const url = new URL(base.href.replace(/\/$/, "") + event.photo_url);
        // Covers are served by the API with the same visibility checks as events.
        if (
          url.origin === base.origin &&
          /^\/(?:events|community-events)\/\d+\/photo$/.test(event.photo_url)
        ) {
          const img = node("img", null, "radar-cover");
          img.src = url.href;
          img.alt = event.title;
          img.loading = "lazy";
          img.decoding = "async";
          cover = img;
          el.append(img);
        }
      } catch {
        /* Text-only card when a cover is unavailable. */
      }
    }
    if (!detail && event.source_kind === "community") {
      const handle = String(event.owner_telegram_username || "").trim().replace(/^@+/, "");
      const avatar = node("span", null, "radar-event-owner");
      avatar.setAttribute("aria-hidden", "true");
      avatar.innerHTML = UyDosh.iconChrome?.("person") || "";
      const photo = handle && UyDosh.telegramAvatarUrl?.(handle);
      if (photo) {
        const img = node("img");
        img.alt = "";
        img.referrerPolicy = "no-referrer";
        img.src = photo;
        img.addEventListener("error", () => img.remove());
        avatar.append(img);
      }
      el.append(avatar);
    }
    const body = node("div", null, "radar-card-body");
    el.append(body);
    const textState = detail ? eventTextState(event) : null;
    const shown = textState?.selected && textState.cache[textState.selected]
      ? textState.cache[textState.selected]
      : { title: event.title, description: event.description };
    const meta = node("div", null, "radar-event-meta" + (detail ? " is-detail" : ""));
    const tag = node("span", category(event.category), "radar-tag");
    tag.dataset.category = categories.includes(event.category) ? event.category : "general_events";
    const tagIcon = categoryIcon(tag.dataset.category);
    if (tagIcon) actionIcon(tag, tagIcon);
    const metaTop = node("div", null, "radar-event-meta-top");
    const metaLead = node("div", null, "radar-event-meta-lead");
    metaLead.append(tag);
    if (!detail && when) {
      when.className += " is-end";
      if (cover) {
        when.className += " is-overlay";
        el.append(when);
        cover.addEventListener("error", () => {
          cover.hidden = true;
          when.className = when.className.replace(/\s*is-overlay\b/, "");
          metaTop.append(when);
        });
      } else metaTop.append(when);
    } else if (when && cover) {
      when.className += " is-overlay";
      el.append(when);
      cover.addEventListener("error", () => {
        cover.hidden = true;
        when.className = when.className.replace(/\s*is-overlay\b/, "");
        metaLead.prepend(when);
      });
    } else if (when) metaLead.prepend(when);
    metaTop.prepend(metaLead);
    meta.append(metaTop);
    if (event.starts_at) {
      const scheduleInfo = eventSchedule(event.starts_at, event.ends_at);
      const schedule = node("div", null, "radar-event-schedule");
      for (const [label, icon] of [[scheduleInfo.date, UyDosh.iconCalendar?.()], [scheduleInfo.clock, UyDosh.iconClock?.()]]) {
        if (!label) continue;
        const time = node("time", null, "radar-event-time");
        time.dateTime = event.starts_at;
        if (icon) {
          const symbol = node("span", null, "radar-meta-icon");
          symbol.setAttribute("aria-hidden", "true");
          symbol.innerHTML = icon;
          time.append(symbol);
        }
        time.append(node("span", label));
        schedule.append(time);
      }
      meta.append(schedule);
    }
    const going = eventGoingCount(event);
    if (going != null) {
      const row = node("p", null, "radar-event-going");
      const icon = node("span", null, "radar-meta-icon");
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = UyDosh.iconChrome?.("users") || "";
      row.append(icon, node("span", goingText(going)));
      meta.append(row);
    }
    body.append(meta);
    if (event.source_kind === "community") body.append(node("p", t("company"), "radar-company-label"));
    const heading = node(detail ? "h1" : "h2");
    if (detail) heading.textContent = shown.title;
    else {
      const titleLink = node("a", feedTitle(event.title));
      titleLink.dataset.originalTitle = event.title;
      titleLink.href = event.source_kind === "community"
        ? `/telegram/gathering.html?id=${encodeURIComponent(String(event.id).replace(/^community:/, ""))}`
        : `/telegram/event.html?id=${encodeURIComponent(event.id)}`;
      heading.append(titleLink);
    }
    body.append(heading);
    const mapQuery = detail ? eventMapQuery(event) : "";
    let locationNode = null;
    let venueLabel = null;
    if (mapQuery) {
      const panel = node("details", null, "radar-event-map");
      const summary = node("summary");
      const label = node("span", null, "radar-event-map-label");
      if (UyDosh.iconPin) {
        const pin = node("span", null, "radar-location-icon");
        pin.setAttribute("aria-hidden", "true");
        pin.innerHTML = UyDosh.iconPin();
        label.append(pin);
      }
      venueLabel = node("span", displayVenue(event.venue || mapQuery));
      label.append(venueLabel);
      const chevron = node("span", null, "radar-event-map-chevron");
      chevron.setAttribute("aria-hidden", "true");
      chevron.innerHTML = UyDosh.iconChrome?.("chevronDown") || "";
      summary.append(label, chevron);
      const canvas = node("div", null, "radar-event-map-canvas");
      panel.append(summary, canvas);
      panel.addEventListener("toggle", () => {
        if (!panel.open) return;
        if (panel.dataset.loaded === "1") {
          window.UyDoshMap?.reflowMap?.(canvas);
          return;
        }
        panel.dataset.loaded = "1";
        mountEventMap(canvas, mapQuery);
      });
      locationNode = panel;
    } else {
      const venue = node("p", null, "radar-event-venue");
      const venueText = event.venue || t("venue");
      if (event.venue && UyDosh.iconPin) {
        const pin = node("span", null, "radar-location-icon");
        pin.setAttribute("aria-hidden", "true");
        pin.innerHTML = UyDosh.iconPin();
        venue.append(pin);
      }
      venueLabel = node("span", venueText);
      venue.append(venueLabel);
      locationNode = venue;
    }
    if (!detail && locationNode) body.append(locationNode);
    if (event.announcement_status === "rescheduled")
      body.append(node("p", t("rescheduled"), "radar-tag"));
    const spansDays = event.starts_at && event.ends_at
      && tashkentDayIndex(new Date(event.ends_at)) > tashkentDayIndex(new Date(event.starts_at));
    if (detail && event.ends_at && !spansDays)
      body.append(
        node(
          "p",
          "→ " +
            new Intl.DateTimeFormat(lang(), {
              timeZone: "Asia/Tashkent",
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(event.ends_at)),
        ),
      );
    const price = node("strong", null, "radar-event-price radar-price-free");
    const priceIcon = node("span", null, "radar-price-icon");
    priceIcon.setAttribute("aria-hidden", "true");
    priceIcon.innerHTML = UyDosh.iconChrome?.("banknote") || "";
    price.append(priceIcon, node("span", eventPriceText(event.price)));
    if (!detail) body.append(price);
    const description = detail && (event.description || shown.description)
      ? node("p", null, "radar-event-description")
      : null;
    if (description) {
      renderDescription(description, shown.description || "");
      body.append(description);
    }
    const translationStatus = detail ? node("p", "", "radar-event-translation-status") : null;
    if (translationStatus) {
      translationStatus.setAttribute("role", "status");
      translationStatus.hidden = true;
      body.append(translationStatus);
    }
    if (detail) {
      body.append(price);
      if (locationNode) body.append(locationNode);
    }
    if (detail && (event.title || event.description)) {
      const languages = node("div", null, "radar-event-languages");
      languages.setAttribute("role", "group");
      languages.setAttribute("aria-label", eventTranslationMessage("label") || "Language");
      for (const [code, flag, name] of eventLanguages) {
        const button = node("button", flag, "radar-event-language");
        button.type = "button";
        button.dataset.eventLanguage = code;
        button.setAttribute("aria-label", name);
        button.setAttribute("aria-pressed", "false");
        languages.append(button);
      }
      metaTop.append(languages);
      const applyTranslation = () => {
        const current = textState.selected && textState.cache[textState.selected]
          ? textState.cache[textState.selected]
          : { title: textState.title, description: textState.description, venue: textState.venue };
        heading.textContent = current.title;
        if (description) renderDescription(description, current.description);
        if (venueLabel && current.venue) venueLabel.textContent = displayVenue(current.venue);
        heading.setAttribute("aria-busy", String(textState.pending));
        if (description) description.setAttribute("aria-busy", String(textState.pending));
        const active = textState.selected || (textState.pending ? textState.requested : "");
        for (const button of languages.querySelectorAll("button")) {
          button.setAttribute("aria-pressed", String(button.dataset.eventLanguage === active));
          button.disabled = textState.pending && button.dataset.eventLanguage !== active;
        }
        const statusKey = textState.pending ? "loading" : textState.error;
        if (translationStatus) {
          translationStatus.hidden = !statusKey;
          translationStatus.textContent = statusKey ? eventTranslationMessage(statusKey) : "";
        }
      };
      async function translateTo(code) {
        textState.error = "";
        if (textState.cache[code]) {
          textState.selected = code;
          applyTranslation();
          return;
        }
        const sourceText = shieldDescriptionLinks(`${textState.title}\n${textState.description}`).text;
        const needsBody = !eventTextMatchesLanguage(sourceText, code);
        const needsVenue = Boolean(textState.venue) && !eventTextMatchesLanguage(textState.venue, code);
        if (!needsBody) {
          let venue = textState.venue;
          if (needsVenue) {
            try {
              const ready = await UyDosh.ensureTelegramMiniAppSession?.();
              venue = ready ? await translateVenue(textState.venue, code) : textState.venue;
            } catch {
              venue = textState.venue;
            }
          }
          if (!needsVenue || venue !== textState.venue) {
            textState.cache[code] = {
              title: textState.title,
              description: textState.description,
              venue,
            };
          }
          textState.selected = code;
          applyTranslation();
          return;
        }
        textState.pending = true;
        textState.requested = code;
        applyTranslation();
        try {
          if (!await UyDosh.ensureTelegramMiniAppSession?.()) {
            textState.error = "auth";
            return;
          }
          const source = shieldDescriptionLinks(textState.description ? `${textState.title}\n\n${textState.description}` : textState.title);
          const [result, venue] = await Promise.all([
            needsBody ? UyDosh.translateListingDescription(source.text, code) : Promise.resolve(null),
            needsVenue ? translateVenue(textState.venue, code).catch(() => textState.venue) : Promise.resolve(textState.venue),
          ]);
          const translated = needsBody
            ? splitEventTranslation(restoreDescriptionLinks(result?.translatedText, source.links), Boolean(textState.description), textState.title)
            : { title: textState.title, description: textState.description };
          if (needsBody && (typeof result?.translatedText !== "string" || !result.translatedText.trim())) {
            throw new Error("Empty translation");
          }
          textState.cache[code] = { ...translated, venue };
          if (textState.requested === code) textState.selected = code;
        } catch (error) {
          const reason = error.payload?.code;
          textState.error = error.status === 401 ? "auth"
            : reason === "gemini_quota_exceeded" ? "quota"
            : reason === "gemini_listing_ui_disabled" ? "unavailable" : "error";
          if (reason === "gemini_listing_ui_disabled") languages.hidden = true;
        } finally {
          textState.pending = false;
          applyTranslation();
        }
      }
      applyTranslation();
      UyDosh.fetchGeminiListingUiHidden?.().then((hidden) => {
        languages.hidden = hidden === true;
        if (hidden === true) return;
        const uiLang = eventUiLanguage();
        if (textState.autoFor !== uiLang && !textState.pending) {
          textState.autoFor = uiLang;
          translateTo(uiLang);
        }
      });
      languages.addEventListener("click", (clickEvent) => {
        const button = clickEvent.target.closest("[data-event-language]");
        if (!button || textState.pending) return;
        const code = button.dataset.eventLanguage;
        if (textState.selected === code) {
          textState.selected = "";
          textState.error = "";
          applyTranslation();
          return;
        }
        translateTo(code);
      });
    }
    const actions = node("div", null, "radar-actions");
    const showGoing = options.going === true && event.source_kind !== "community";
    if (detail) {
      if (showGoing) {
        const attendance = node("div", null, "radar-attendance");
        let faces = goingFaces(event, true);
        const syncFaces = () => {
          const next = goingFaces(event, true);
          if (faces && next) faces.replaceWith(next);
          else if (faces) faces.remove();
          else if (next) attendance.prepend(next);
          faces = next;
        };
        if (faces) attendance.append(faces);
        attendance.append(goingButton(event, syncFaces));
        actions.append(attendance);
      }
      const phone = eventPhoneNumber(`${event.title || ""}\n${event.description || ""}`);
      if (phone) {
        const call = node("button", t("call"), "radar-call");
        call.type = "button";
        const icon = node("span", null, "radar-action-icon");
        icon.setAttribute("aria-hidden", "true");
        icon.innerHTML = UyDosh.iconPhone?.() || "";
        call.prepend(icon);
        call.className = `${call.className} radar-icon-action`.trim();
        call.addEventListener("click", () => {
          if (typeof UyDosh.openPhoneContact === "function") UyDosh.openPhoneContact(phone);
          else window.open(`tel:${phone}`, "_blank");
        });
        actions.append(call);
      }
      for (const [label, url, icon] of [
        [t("register"), eventRegistrationUrl(event), "checkCircle"],
        [t("source"), event.source_url, "paperPlane"],
      ]) {
        const a = link(label, url);
        if (a) actions.append(actionIcon(a, icon));
      }
      if (actions.children.length) body.append(actions);
    } else {
      if (showGoing) {
        const faces = goingFaces(event);
        if (faces) body.append(faces);
      }
      const chevron = node("span", null, "radar-event-chevron");
      chevron.setAttribute("aria-hidden", "true");
      chevron.innerHTML = UyDosh.iconChrome?.("chevronRight") || "";
      el.append(chevron);
    }
    return el;
  }
  function feedTranslationPayload(titles) {
    return titles.map((title, index) => `${index + 1}. ${String(title).replace(/\s+/g, " ").trim()}`).join("\n\n");
  }
  function splitFeedTranslation(text, count) {
    const translated = String(text || "").replace(/\u241e/g, "\n").trim();
    if (!translated || count < 1) return null;
    const strip = (part) => part.replace(/^\s*\d+[.)]\s+/, "").trim();
    if (count === 1) {
      const only = strip(translated);
      return only ? [only] : null;
    }
    const numbered = [];
    const re = /(?:^|\n)\s*(\d+)[.)]\s+([\s\S]*?)(?=\n\s*\d+[.)]\s+|$)/g;
    for (let match = re.exec(translated); match; match = re.exec(translated)) {
      numbered.push({ n: Number(match[1]), text: match[2].trim() });
    }
    if (numbered.length === count && numbered.every((item, index) => item.n === index + 1 && item.text)) {
      return numbered.map((item) => item.text);
    }
    const paragraphs = translated.split(/\n\s*\n/).map(strip).filter(Boolean);
    if (paragraphs.length === count) return paragraphs;
    const lines = translated.split(/\n/).map(strip).filter(Boolean);
    if (lines.length === count) return lines;
    return null;
  }
  async function localizeFeed(container) {
    if (!container) return;
    const job = ++feedTitleJob;
    const language = eventUiLanguage();
    const links = [...container.querySelectorAll("a[data-original-title]")];
    const needed = [];
    for (const link of links) {
      const original = link.dataset.originalTitle || "";
      link.textContent = feedTitle(original);
      if (!eventTextMatchesLanguage(original, language) && !feedTitleCache.has(`${language}\0${original}`)) needed.push(original);
    }
    const unique = [...new Set(needed)];
    if (!unique.length) return;
    const hidden = await UyDosh.fetchGeminiListingUiHidden?.().catch(() => false);
    if (hidden || job !== feedTitleJob || !container.isConnected) return;
    if (!await UyDosh.ensureTelegramMiniAppSession?.()) return;
    if (job !== feedTitleJob || !container.isConnected) return;
    const apply = () => {
      if (job !== feedTitleJob || !container.isConnected) return false;
      for (const link of container.querySelectorAll("a[data-original-title]")) {
        const translated = feedTitleCache.get(`${language}\0${link.dataset.originalTitle}`);
        if (translated) link.textContent = translated;
      }
      return true;
    };
    for (let start = 0; start < unique.length; start += 20) {
      const chunk = unique.slice(start, start + 20);
      let parts = null;
      try {
        const result = await UyDosh.translateListingDescription(feedTranslationPayload(chunk), language);
        if (!apply()) return;
        parts = splitFeedTranslation(result?.translatedText, chunk.length);
      } catch (error) {
        if (error?.status === 401 || error?.status === 403) return;
        parts = null;
      }
      if (parts) {
        chunk.forEach((original, index) => {
          const translated = parts[index].trim();
          if (translated) feedTitleCache.set(`${language}\0${original}`, translated);
        });
        if (!apply()) return;
        continue;
      }
      for (const original of chunk) {
        if (job !== feedTitleJob || !container.isConnected) return;
        try {
          const result = await UyDosh.translateListingDescription(original, language);
          const translated = String(result?.translatedText || "").trim();
          if (translated) feedTitleCache.set(`${language}\0${original}`, translated);
        } catch (error) {
          if (error?.status === 401 || error?.status === 403) return;
        }
        if (!apply()) return;
      }
    }
  }
  function loading(element) {
    element.innerHTML = UyDosh.loadingMarkup(t('loading'));
  }
  function error(error) {
    const messages = {
      en: {
        401: "Open the Mini App in Telegram and sign in again.",
        403: "Access denied or source permission missing.",
        409: "Data changed or an operation is in progress. Refresh and retry.",
        429: "Too many requests. Try again later.",
        503: "This operation is currently unavailable.",
        fallback: "Check the fields and try again.",
      },
      uz: {
        401: "Mini App’ni Telegramda oçing va qayta kiring.",
        403: "Kiriş yoki manba ruxsati yöq.",
        409: "Ma’lumot özgardi yoki amal davom etmoqda. Röyxatni yangilang.",
        429: "Sörovlar köp. Keyinroq urinib köring.",
        503: "Bu amal hozir mavjud emas.",
        fallback: "Maydonlarni tekşiring va qayta urinib köring.",
      },
    }[lang()];
    if (messages) return messages[error.status] || messages.fallback;
    return (
      {
        401: "Откройте Mini App в Telegram и войдите снова.",
        403: "Нет доступа или необходимого разрешения источника.",
        409: "Данные изменились или операция уже выполняется. Обновите список перед повтором.",
        429: "Лимит запросов. Подождите перед повтором.",
        503: "Операция пока недоступна или отключена на сервере.",
      }[error.status] ||
      "Не удалось выполнить операцию. Проверьте заполненные поля и повторите."
    );
  }
  return { categories, categoryIcon, t, node, link, category, card, error, actionIcon, loading, localizeFeed, eventPhoneNumber, eventMapQuery, eventMapPoint, eventGeocodeCandidates, eventRegistrationUrl };
})();
