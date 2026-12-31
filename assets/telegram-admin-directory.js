/**
 * Admin directory screens for the Mini App: moderation users, user activity and
 * Telegram location reports. Pages share this script and pick a mode from
 * `[data-admin-directory]`.
 */
(function () {
  const USERS_PAGE_SIZE = 20;
  const LOCATIONS_PAGE_SIZE = 30;
  const HISTORY_LIMIT = 1000;
  const DEDUP_OPTIONS = [2, 3, 4, 5, 6];
  const WEEKDAY_COLORS = {
    1: "#1E88E5",
    2: "#43A047",
    3: "#E53935",
    4: "#8E24AA",
    5: "#FB8C00",
    6: "#00ACC1",
    0: "#D81B60",
  };

  function text(key) {
    return typeof t === "function" ? t(key) : key;
  }

  function fill(key, value, token = "count") {
    return text(key).replaceAll(`{${token}}`, String(value));
  }

  function parsedDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatDatePart(value) {
    const date = parsedDate(value);
    if (!date) return "";
    return date.toLocaleDateString(localeTag(), {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function formatTimePart(value) {
    const date = parsedDate(value);
    if (!date) return "";
    return date.toLocaleTimeString(localeTag(), {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  }

  function formatWhenTime(value) {
    const date = parsedDate(value);
    if (!date) return "";
    return date.toLocaleString(localeTag(), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function stampPart(iconHtml, label) {
    const part = document.createElement("span");
    part.className = "admin-card-stamp-part";
    part.innerHTML = iconHtml || "";
    const labelEl = document.createElement("span");
    labelEl.textContent = label;
    part.appendChild(labelEl);
    return part;
  }

  function roleLabel(role) {
    if (!role) return text("admin.users.unspecified");
    const key = `admin.role.${role}`;
    const label = text(key);
    return label === key ? role : label;
  }

  function telegramHandle(user) {
    return String(user.telegramUsername || user.telegram_username || "")
      .trim()
      .replace(/^@/, "");
  }

  function userTitle(user) {
    const username = telegramHandle(user);
    if (username) return `@${username}`;
    if (user.email) return String(user.email);
    return text("admin.users.unspecified");
  }

  function userBotBlocked(user) {
    return user?.botBlocked === true || user?.telegram_bot_blocked_at != null;
  }

  function botBlockedBadge(user) {
    if (!userBotBlocked(user)) return null;
    const label = text("account.follows.botBlocked");
    const badge = document.createElement("span");
    badge.className = "admin-bot-blocked";
    badge.title = label;
    badge.setAttribute("aria-label", label);
    badge.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 9.5a5.5 5.5 0 0 1 9.4-3.9"></path><path d="M18 10.2V11c0 2.2.7 3.4 1.5 4.5H8.2"></path><path d="M10 18.5a2 2 0 0 0 4 0"></path><path d="M4 4l16 16"></path></svg>';
    return badge;
  }

  function openTelegramChat(handle) {
    const clean = String(handle || "").trim().replace(/^@/, "");
    if (!clean) return;
    const url = `https://t.me/${encodeURIComponent(clean)}`;
    const tg = window.Telegram?.WebApp;
    if (typeof tg?.openTelegramLink === "function") tg.openTelegramLink(url);
    else if (typeof tg?.openLink === "function") tg.openLink(url);
    else window.open(url, "_blank", "noopener,noreferrer");
  }

  function showStatus(status, message, { error = false, retry = null } = {}) {
    status.hidden = false;
    if (message === text("admin.loading")) status.innerHTML = UyDosh.loadingMarkup(message);
    else status.textContent = message;
    const button = status.querySelector("button");
    if (button) button.remove();
    if (retry) {
      const action = document.createElement("button");
      action.type = "button";
      action.className = "admin-retry";
      action.textContent = text("admin.retry");
      action.addEventListener("click", retry);
      status.appendChild(document.createElement("br"));
      status.appendChild(action);
    }
    status.classList.toggle("error", error);
  }

  function bindLoadMore(list, loadMore) {
    const sentinel = document.createElement("div");
    sentinel.hidden = true;
    list.after(sentinel);
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadMore();
    });
    observer.observe(sentinel);
    return {
      setHasMore(hasMore) {
        sentinel.hidden = !hasMore;
      },
    };
  }

  async function startUsers(root) {
    const status = root.querySelector("[data-admin-status]");
    const list = root.querySelector("[data-admin-list]");
    let page = 1;
    let loading = false;
    let hasMore = true;
    const pager = bindLoadMore(list, () => load(true));

    async function load(more) {
      if (loading || (more && !hasMore)) return;
      loading = true;
      if (!more) {
        page = 1;
        list.replaceChildren();
        showStatus(status, text("admin.loading"));
      }
      try {
        const users = await UyDosh.fetchAdminUsers({
          pageNumber: more ? page + 1 : 1,
          pageSize: USERS_PAGE_SIZE,
          includeActivity: UyDosh.isAdmin?.() === true,
          includeProfileSummary: UyDosh.isAdmin?.() === true,
        });
        const rows = Array.isArray(users) ? users : [];
        page = more ? page + 1 : 1;
        hasMore = rows.length >= USERS_PAGE_SIZE;
        for (const user of rows) {
          list.append(userCard(user));
        }
        list.hidden = list.childElementCount === 0;
        if (list.childElementCount === 0) {
          showStatus(status, text("admin.users.empty"));
        } else {
          status.hidden = true;
        }
        pager.setHasMore(hasMore);
      } catch {
        if (list.childElementCount === 0) {
          showStatus(status, text("admin.users.error"), {
            error: true,
            retry: () => load(false),
          });
        }
        hasMore = false;
        pager.setHasMore(false);
      } finally {
        loading = false;
      }
    }

    document.addEventListener("uydosh:langchange", () => load(false));
    load(false);
  }

  const ACTIVITY_LABELS = {
"system":["Система","System","Tizim"],
"activity":["Активность","Activity","Faollik"],
"openTelegram":["Открыть в Telegram","Open in Telegram","Telegramda ochish"],
"works":["Работает","Works","Ishlaydi"],
"notWorking":["Не работает","Not working","Ishlamaydi"],
"studies":["Учится","Studies","O‘qiydi"],
"notStudying":["Не учится","Not studying","O‘qimaydi"],
"birthYear":["Год рождения","Birth year","Tug‘ilgan yili"],
"favorites":["Избранное · жильё","Saved housing","Saqlangan uylar"],
"dialogs":["Диалоги с отправленными сообщениями","Chats with sent messages","Xabar yuborilgan suhbatlar"],
"messages":["Отправлено","Sent","Yuborilgan"],
"cardMessages":["Сообщения","Messages","Xabarlar"],
"cardFavorites":["Избранное","Favorites","Sevimlilar"],
"last":["Последнее сообщение","Last sent","Oxirgi xabar"],
"review":["Переписка · новые сверху","Chat · newest first","Suhbat · yangilari tepada"],
"more":["Показать ещё","Show more","Yana"],
"empty":["Нет данных","No data","Ma’lumot yo‘q"],
"error":["Не удалось загрузить. Повторить","Failed to load. Retry","Yuklanmadi. Qayta urinish"],
"locked":["Текст сообщений недоступен","Message access disabled","Xabarlarni o‘qish cheklangan"],
"back":["Назад","Back","Orqaga"],
"invalidUser":["Некорректный ID пользователя","Invalid user ID","Noto‘g‘ri foydalanuvchi ID"]
};
  function activityLabel(key) {
    const index = ["ru", "en", "uz"].indexOf(getLang());
    return ACTIVITY_LABELS[key][Math.max(index, 0)];
  }

  function returnToUsers() {
    // Preserve the loaded directory and scroll position when visiting from it.
    if (document.referrer && history.length > 1) {
      const from = new URL(document.referrer);
      if (from.origin === location.origin && from.pathname === "/telegram/admin-users.html") {
        history.back();
        return;
      }
    }
    location.replace("/telegram/admin-users.html");
  }

  function startActivity(root) {
    const label = activityLabel;
    const rawUserId = new URLSearchParams(location.search).get("user") || "";
    const userId = Number(rawUserId);
    const heading = root.querySelector("[data-activity-title]");
    const status = root.querySelector("[data-admin-status]");
    const content = root.querySelector("[data-admin-list]");
    const back = root.querySelector("[data-activity-back]");
    if (!/^[0-9]+$/.test(rawUserId) || !Number.isSafeInteger(userId) || userId <= 0) {
      showStatus(status, label("invalidUser"), { error: true });
      return returnToUsers;
    }
    status.hidden = true;
    content.hidden = false;
    let currentSection = "summary";
    const goBack = () => {
      if (currentSection !== "summary") history.back();
      else returnToUsers();
    };
    back.onclick = goBack;
    history.replaceState({ activitySection: "summary" }, "");
    function openSection(section, body) {
      // The review reason and conversation stay in memory, never in the URL or history.
      history.pushState({ activitySection: section }, "");
      page(section, body);
    }
    window.addEventListener("popstate", (event) => {
      const target = event.state?.activitySection;
      // Never replay an audited review request using browser Forward.
      const section = target === "favorites" ? "favorites"
        : target === "dialogs" || target === "review" ? "dialogs" : "summary";
      page(section);
    });
    function add(parent, tag, value, action) {
      const el = document.createElement(tag);
      el.textContent = value;
      if (action) {
        if (tag === "button") el.type = "button";
        el.onclick = action;
      }
      parent.append(el);
      return el;
    }
    function summaryAction(parent, key, count, icon) {
      const button = add(parent, "button", "", () => openSection(key));
      button.className = "activity-summary-action";
      const symbol = add(button, "span", "");
      symbol.className = "activity-summary-icon";
      symbol.setAttribute("aria-hidden", "true");
      symbol.innerHTML = UyDosh.iconChrome?.(icon) || "";
      add(button, "span", label(key)).className = "activity-summary-label";
      add(button, "span", String(count)).className = "activity-summary-count";
      const chevron = add(button, "span", "");
      chevron.className = "activity-summary-chevron";
      chevron.setAttribute("aria-hidden", "true");
      chevron.innerHTML = UyDosh.iconChrome?.("chevronRight") || "›";
    }
    function summaryStat(parent, key, value) {
      const row = add(parent, "div", "");
      add(row, "dt", label(key));
      add(row, "dd", String(value));
    }
    const date = value => value ? [formatDatePart(value), formatTimePart(value)].join(" ") : "—";
    let allowed = false;
    function page(section, body) {
      currentSection = section;
      heading.textContent = "ID " + userId + " · " + label(section === "summary" ? "activity" : section);
      content.replaceChildren();
      window.scrollTo(0, 0);
      const list = add(content, "div", "");
      const more = add(content, "button", "", () => load());
      let before;
      async function load() {
        more.disabled = true;
        more.textContent = text("admin.loading");
        try {
          const data = await UyDosh.fetchUserActivity(userId, section, before, body);
          if (!list.isConnected) return;
          more.hidden = true;
          if (section === "summary") {
            allowed = data.canRead === true;
            summaryAction(list, "favorites", data.favorites, "heartOutline");
            summaryAction(list, "dialogs", data.dialogs, "chatBubbles");
            // Statistics are read-only label/value pairs, not navigation items.
            const stats = add(list, "dl", "");
            stats.className = "activity-summary-stats";
            summaryStat(stats, "messages", data.messages);
            summaryStat(stats, "last", date(data.last));
            return;
          }
          if (!before && section === "dialogs" && !allowed) {
            add(list, "p", label("locked")).className = "activity-note";
          }
          if (!before && !data.rows.length) add(list, "p", label("empty")).className = "activity-note";
          for (const row of data.rows) {
            const stamp = date(row.created_at);
            if (section === "favorites") {
              const link = add(list, "a", row.title || "#" + row.listing_id);
              link.href = UyDosh.listingPageUrl(row.listing_id);
              add(link, "small", [row["name_" + getLang()], row.price != null ? "$" + row.price : "", stamp].filter(Boolean).join(" · "));
            } else if (section === "dialogs") {
              const item = add(
                list,
                allowed ? "button" : "p",
                "#" + row.conversation_id + " · " + label("messages") + " " + row.messages + (allowed ? " ›" : ""),
                allowed ? () => openSection("review", {
                  conversation: row.conversation_id,
                  // The existing server records this in its audit log. Do not
                  // invent a human-entered justification for a direct review.
                  reason: "Direct admin review (no manual reason supplied)",
                }) : undefined,
              );
              if (!allowed) item.className = "activity-note";
              add(item, "small", stamp);
            } else {
              const message = add(list, "p", row.content || "[" + row.message_type + "]");
              const system = row.message_type === "system";
              const channel = row.bridge_direction === "telegram_to_app" ? "Telegram → UyDosh"
                : row.bridge_direction === "app_to_telegram" ? "UyDosh → Telegram" : "UyDosh";
              message.className = "activity-message" + (!system && Number(row.sender_id) === userId ? " sent" : "");
              const source = system ? label("system") : channel + " · ID " + row.sender_id;
              add(message, "small", source + " · " + stamp);
            }
          }
          before = data.next;
          more.hidden = !before;
          more.textContent = label("more");
        } catch {
          more.hidden = false;
          more.textContent = label("error");
        } finally { more.disabled = false; }
      }
      load();
    }
    page("summary");
    return goBack;
  }

  function userActivityBadges(user) {
    if (!UyDosh.isAdmin?.()) return null;
    const badges = document.createElement("span");
    badges.className = "admin-card-activity";
    for (const [value, key, kind] of [
      [user.sentMessagesCount, "cardMessages", "messages"],
      [user.favoritesCount, "cardFavorites", "favorites"],
    ]) {
      const count = Number(value);
      if (!Number.isSafeInteger(count) || count <= 0) continue;
      const badge = document.createElement("span");
      badge.className = "admin-activity-badge is-" + kind;
      badge.textContent = `${activityLabel(key)} · ${count}`;
      badges.append(badge);
    }
    return badges.childElementCount ? badges : null;
  }

  function userCardIcon(name) {
    const icon = document.createElement("span");
    icon.className = "admin-user-card-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = name === "activity"
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h5l3-8 4 16 3-8h5"/></svg>'
      : UyDosh.iconChrome(name);
    return icon;
  }

  const ZODIAC_GLYPHS = {
    aries: "♈", taurus: "♉", gemini: "♊", cancer: "♋", leo: "♌", virgo: "♍",
    libra: "♎", scorpio: "♏", sagittarius: "♐", capricorn: "♑", aquarius: "♒", pisces: "♓",
  };

  function userProfileSummary(user) {
    const profile = user.profileSummary;
    if (UyDosh.isAdmin?.() !== true || !profile || typeof profile !== "object") return null;
    const summary = document.createElement("span");
    summary.className = "admin-card-profile-summary";
    function trait(icon, label, negative = false, title = "") {
      const item = document.createElement("span");
      item.className = "admin-card-trait" + (negative ? " is-negative" : "");
      if (title) item.title = title;
      const caption = document.createElement("span");
      caption.textContent = label;
      item.append(icon, caption);
      summary.append(item);
    }
    if (typeof profile.employed === "boolean") {
      trait(userCardIcon("briefcase"), activityLabel(profile.employed ? "works" : "notWorking"), !profile.employed);
    }
    if (typeof profile.is_student === "boolean") {
      trait(userCardIcon("graduationCap"), activityLabel(profile.is_student ? "studies" : "notStudying"), !profile.is_student);
    }
    if (Number.isInteger(profile.birth_year) && profile.birth_year >= 1900 && profile.birth_year <= 2100) {
      trait(userCardIcon("cake"), String(profile.birth_year), false, activityLabel("birthYear"));
    }
    if (typeof profile.zodiac_sign === "string" && Object.prototype.hasOwnProperty.call(ZODIAC_GLYPHS, profile.zodiac_sign)) {
      const glyph = document.createElement("span");
      glyph.className = "admin-card-trait-zodiac";
      glyph.setAttribute("aria-hidden", "true");
      glyph.textContent = ZODIAC_GLYPHS[profile.zodiac_sign] + "\uFE0E";
      trait(glyph, text("profile.zodiac." + profile.zodiac_sign));
    }
    return summary.childElementCount ? summary : null;
  }

  function userCardAction(label, icon, href, kind) {
    const link = document.createElement("a");
    link.className = "admin-user-card-action is-" + kind;
    link.href = href;
    const caption = document.createElement("span");
    caption.textContent = label;
    link.append(userCardIcon(icon), caption);
    return link;
  }

  function userCard(user) {
    const handle = telegramHandle(user);
    const card = document.createElement("article");
    card.className = "admin-card admin-user-card";
    // The Telegram tap target and internal navigation links are siblings, not
    // nested interactive elements: opening one must never trigger another.
    const main = document.createElement(handle ? "button" : "div");
    main.className = "admin-user-card-main";
    if (handle) {
      main.type = "button";
      main.title = activityLabel("openTelegram");
      main.addEventListener("click", () => openTelegramChat(handle));
    }
    const blockedBadge = botBlockedBadge(user);
    const title = document.createElement("span");
    title.className = "admin-card-title";
    if (user.isOnline) {
      const dot = document.createElement("span");
      dot.className = "admin-online";
      dot.title = text("admin.users.online");
      title.appendChild(dot);
    }
    const name = document.createElement("b");
    name.textContent = `ID ${user.id} · ${userTitle(user)}`;
    title.appendChild(name);
    if (blockedBadge) title.appendChild(blockedBadge);
    if (handle) {
      const telegramIcon = userCardIcon("paperPlane");
      telegramIcon.classList.add("admin-user-card-telegram");
      title.appendChild(telegramIcon);
      const hint = document.createElement("span");
      hint.className = "admin-user-card-sr-only";
      hint.textContent = activityLabel("openTelegram");
      title.appendChild(hint);
    }
    main.appendChild(title);
    const meta = document.createElement("span");
    meta.className = "admin-card-meta";
    const role = document.createElement("span");
    role.textContent = roleLabel(user.role);
    meta.appendChild(role);
    const when = user.lastActiveAt || user.created_at;
    const dateLabel = formatDatePart(when);
    const timeLabel = formatTimePart(when);
    if (dateLabel || timeLabel) {
      const stamp = document.createElement("span");
      stamp.className = "admin-card-stamp";
      if (dateLabel) stamp.appendChild(stampPart(UyDosh.iconCalendar?.() || "", dateLabel));
      if (timeLabel) stamp.appendChild(stampPart(UyDosh.iconClock?.() || "", timeLabel));
      meta.appendChild(stamp);
    }
    main.appendChild(meta);
    const profileSummary = userProfileSummary(user);
    if (profileSummary) main.append(profileSummary);
    const activityBadges = userActivityBadges(user);
    if (activityBadges) main.append(activityBadges);

    const actions = document.createElement("div");
    actions.className = "admin-user-card-actions";
    actions.append(userCardAction(
      text("profile.title"), "person",
      UyDosh.profilePageUrl(user.id, { backTo: "/telegram/admin-users.html" }), "profile"
    ));
    if (UyDosh.isAdmin?.()) {
      actions.append(userCardAction(
        activityLabel("activity"), "activity",
        "/telegram/admin-user-activity.html?user=" + encodeURIComponent(user.id), "activity"
      ));
    }
    card.append(main, actions);
    return card;
  }

  async function startLocations(root) {
    const params = new URLSearchParams(location.search);
    const telegramUserId = params.get("user");
    if (telegramUserId && /^[0-9]{1,20}$/.test(telegramUserId)) {
      return startHistory(root, telegramUserId);
    }
    const status = root.querySelector("[data-admin-status]");
    const list = root.querySelector("[data-admin-list]");
    const search = root.querySelector("[data-admin-search]");
    search.hidden = false;
    let page = 1;
    let loading = false;
    let hasMore = true;
    let query = "";
    let timer = 0;
    const pager = bindLoadMore(list, () => load(true));

    search.addEventListener("input", () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        query = search.value.trim();
        load(false);
      }, 350);
    });

    async function load(more) {
      if (loading || (more && !hasMore)) return;
      loading = true;
      if (!more) {
        page = 1;
        list.replaceChildren();
        showStatus(status, text("admin.loading"));
      }
      try {
        const payload = await UyDosh.fetchAdminTelegramLocationUsers({
          q: query || undefined,
          page: more ? page + 1 : 1,
          limit: LOCATIONS_PAGE_SIZE,
        });
        const rows = Array.isArray(payload?.users) ? payload.users : [];
        page = Number(payload?.page) || (more ? page + 1 : 1);
        const total = Number(payload?.total) || 0;
        hasMore = page * LOCATIONS_PAGE_SIZE < total;
        for (const user of rows) list.appendChild(locationCard(user));
        list.hidden = list.childElementCount === 0;
        if (list.childElementCount === 0) {
          showStatus(status, text("admin.locations.empty"));
        } else {
          status.hidden = true;
        }
        pager.setHasMore(hasMore);
      } catch {
        if (list.childElementCount === 0) {
          showStatus(status, text("admin.locations.error"), {
            error: true,
            retry: () => load(false),
          });
        }
        hasMore = false;
        pager.setHasMore(false);
      } finally {
        loading = false;
      }
    }

    document.addEventListener("uydosh:langchange", () => load(false));
    load(false);
  }

  function locationInitials(username, id) {
    const source = username || String(id);
    const chars = Array.from(source).filter((ch) => /[\p{L}\p{N}]/u.test(ch));
    return (chars.slice(0, 2).join("") || "?").toLocaleUpperCase("ru");
  }

  function locationAvatar(username, id) {
    const avatar = document.createElement("span");
    avatar.className = "admin-card-avatar";
    avatar.setAttribute("aria-hidden", "true");
    const letters = document.createElement("span");
    letters.textContent = locationInitials(username, id);
    avatar.appendChild(letters);
    const url = typeof UyDosh?.telegramAvatarUrl === "function" ? UyDosh.telegramAvatarUrl(username) : "";
    if (url) {
      const img = document.createElement("img");
      img.alt = "";
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      img.src = url;
      img.addEventListener("error", () => img.remove());
      avatar.appendChild(img);
    }
    return avatar;
  }

  function locationCard(user) {
    const id = String(user.telegramUserId ?? "");
    const username = String(user.telegramUsername || "").trim().replace(/^@/, "");
    const card = document.createElement("a");
    card.className = "admin-card admin-card-row";
    card.href = `/telegram/admin-locations.html?user=${encodeURIComponent(id)}`;
    card.appendChild(locationAvatar(username, id));
    const body = document.createElement("div");
    body.className = "admin-card-body";
    const title = document.createElement("div");
    title.className = "admin-card-title";
    const name = document.createElement("b");
    name.textContent = username ? `@${username}` : `#${id}`;
    title.appendChild(name);
    if (user.phoneNumber) {
      const phone = document.createElement("span");
      phone.className = "admin-phone";
      phone.textContent = "☎";
      phone.setAttribute("aria-hidden", "true");
      title.appendChild(phone);
    }
    const when = document.createElement("span");
    when.className = "admin-card-side";
    when.textContent = formatWhenTime(user.lastSeenAt);
    title.appendChild(when);
    body.appendChild(title);
    const meta = document.createElement("div");
    meta.className = "admin-card-meta";
    meta.textContent = fill("admin.locations.pings", user.pingCount ?? 0);
    body.appendChild(meta);
    card.appendChild(body);
    return card;
  }

  function localeTag() {
    const lang = typeof getLang === "function" ? getLang() : "ru";
    return lang === "en" ? "en" : lang === "uz" ? "uz" : "ru";
  }

  function formatDedupDistance(precision) {
    const meters = 111320 / 10 ** precision;
    if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
    if (meters >= 10) return `${Math.round(meters)} m`;
    return `${meters.toFixed(1)} m`;
  }

  function zoomForSpan(latSpan, lonSpan) {
    const span = Math.max(Math.abs(latSpan), Math.abs(lonSpan));
    const thresholds = [0.0008, 0.0015, 0.003, 0.006, 0.012, 0.025, 0.05, 0.1, 0.2, 0.4, 0.8, 1.6];
    let zoom = 17;
    for (const threshold of thresholds) {
      if (span <= threshold) return zoom;
      zoom -= 1;
    }
    return zoom;
  }

  function computeDayGroups(points) {
    const groupIndexForPoint = [];
    const colorForPoint = [];
    const dayNumberForPoint = [];
    const chronologicalGroups = [];
    let currentKey = "";
    for (let i = 0; i < points.length; i += 1) {
      const createdAt = new Date(points[i].createdAt);
      const key = `${createdAt.getFullYear()}-${createdAt.getMonth()}-${createdAt.getDate()}`;
      if (key !== currentKey) {
        chronologicalGroups.push([]);
        currentKey = key;
      }
      const groupIndex = chronologicalGroups.length - 1;
      chronologicalGroups[groupIndex].push(i);
      groupIndexForPoint[i] = groupIndex;
      colorForPoint[i] = WEEKDAY_COLORS[createdAt.getDay()] || WEEKDAY_COLORS[1];
      dayNumberForPoint[i] = chronologicalGroups[groupIndex].length;
    }
    return { groupIndexForPoint, colorForPoint, chronologicalGroups, dayNumberForPoint };
  }

  function pointTimeLabel(point) {
    const locale = localeTag();
    const start = new Date(point.createdAt);
    const end = new Date(point.lastSeenAt || point.createdAt);
    const datePart = start.toLocaleString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    if (Number(point.repeatCount) > 1 && !Number.isNaN(end.getTime())) {
      const endTime = end.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
      return `${datePart} – ${endTime}`;
    }
    return datePart;
  }

  async function startHistory(root, telegramUserId) {
    const status = root.querySelector("[data-admin-status]");
    const list = root.querySelector("[data-admin-list]");
    const title = root.querySelector("h1");
    const shell = root.querySelector("[data-admin-history]");
    list.hidden = true;
    document.body.classList.add("admin-history-open");

    const view = {
      history: [],
      groups: computeDayGroups([]),
      total: 0,
      dedup: 4,
      selected: null,
      expanded: null,
      loading: false,
      map: null,
      ymaps: null,
      badgeLayout: null,
    };

    shell.hidden = false;
    shell.replaceChildren();
    const summary = document.createElement("div");
    summary.className = "admin-history-summary";
    const count = document.createElement("span");
    const tools = document.createElement("div");
    tools.className = "admin-history-tools";
    const dedupButton = document.createElement("button");
    dedupButton.type = "button";
    dedupButton.className = "admin-dedup";
    const dedupMenu = document.createElement("div");
    dedupMenu.className = "admin-dedup-menu";
    dedupMenu.hidden = true;
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "admin-history-delete";
    deleteButton.setAttribute("aria-label", text("admin.locations.delete"));
    deleteButton.innerHTML =
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16"></path><path d="M9 7V5h6v2"></path><path d="M8 7l1 13h6l1-13"></path></svg>';
    tools.append(dedupButton, dedupMenu, deleteButton);
    summary.append(count, tools);
    const mapEl = document.createElement("div");
    mapEl.className = "admin-history-map";
    const timeline = document.createElement("div");
    timeline.className = "admin-history-list";
    shell.append(summary, mapEl, timeline);

    function visibleIndices() {
      const groups = view.groups.chronologicalGroups;
      if (view.expanded == null || view.expanded >= groups.length) return [];
      return groups[view.expanded];
    }

    function paintDedup() {
      dedupButton.textContent = fill(
        "admin.locations.merge",
        formatDedupDistance(view.dedup),
        "distance",
      );
      dedupMenu.replaceChildren();
      for (const option of DEDUP_OPTIONS) {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "admin-dedup-option";
        item.textContent = `${option === view.dedup ? "✓ " : ""}${formatDedupDistance(option)}`;
        item.addEventListener("click", () => {
          dedupMenu.hidden = true;
          if (option === view.dedup) return;
          view.dedup = option;
          load();
        });
        dedupMenu.appendChild(item);
      }
    }

    document.addEventListener("uydosh:langchange", renderTimeline);
    function renderTimeline() {
      timeline.replaceChildren();
      const groups = view.groups.chronologicalGroups;
      for (let i = groups.length - 1; i >= 0; i -= 1) {
        const pointIndices = groups[i];
        const latest = view.history[pointIndices[pointIndices.length - 1]];
        const color = view.groups.colorForPoint[pointIndices[0]];
        const expanded = view.expanded === i;
        const section = document.createElement("section");
        section.className = "admin-day";
        const header = document.createElement("button");
        header.type = "button";
        header.className = "admin-day-header";
        const dot = document.createElement("span");
        dot.className = "admin-day-dot";
        dot.style.background = color;
        const label = document.createElement("b");
        label.textContent = new Date(latest.createdAt).toLocaleDateString(localeTag(), {
          weekday: "long",
          day: "numeric",
          month: "short",
          year: "numeric",
        });
        const amount = document.createElement("span");
        amount.textContent = `(${pointIndices.length})`;
        const rule = document.createElement("span");
        rule.className = "admin-day-rule";
        const chevron = document.createElement("span");
        chevron.className = "admin-day-chevron";
        chevron.textContent = expanded ? "▴" : "▾";
        header.append(dot, label, amount, rule, chevron);
        header.addEventListener("click", () => {
          if (expanded) view.expanded = null;
          else {
            view.expanded = i;
            view.selected = pointIndices[pointIndices.length - 1];
          }
          renderTimeline();
          drawMap(true);
        });
        section.appendChild(header);
        if (expanded) {
          const points = document.createElement("div");
          points.className = "admin-day-points";
          for (const index of pointIndices.slice().reverse()) {
            points.appendChild(pointRow(index));
          }
          section.appendChild(points);
        }
        timeline.appendChild(section);
      }
      const selectedRow = timeline.querySelector(".admin-point.is-selected");
      selectedRow?.scrollIntoView({ block: "nearest" });
    }

    function pointRow(index) {
      const point = view.history[index];
      const selected = view.selected === index;
      const row = document.createElement("button");
      row.type = "button";
      row.className = `admin-point${selected ? " is-selected" : ""}`;
      const badge = document.createElement("span");
      badge.className = "admin-point-num";
      badge.textContent = String(view.groups.dayNumberForPoint[index]);
      const body = document.createElement("span");
      body.className = "admin-point-body";
      const when = document.createElement("b");
      when.textContent = pointTimeLabel(point);
      const coords = document.createElement("small");
      coords.textContent = `${Number(point.latitude).toFixed(6)}, ${Number(point.longitude).toFixed(6)}`;
      body.append(when, coords);
      row.append(badge, body);
      if (Number(point.repeatCount) > 1) {
        const repeats = document.createElement("span");
        repeats.className = "admin-point-repeat";
        repeats.textContent = `×${point.repeatCount}`;
        row.appendChild(repeats);
      }
      if (point.phoneNumber) {
        const phone = document.createElement("span");
        phone.className = "admin-phone";
        phone.textContent = "☎";
        phone.setAttribute("aria-hidden", "true");
        row.appendChild(phone);
      }
      row.addEventListener("click", () => {
        view.selected = index;
        renderTimeline();
        drawMap(false, { fit: false });
        focusSelected();
      });
      return row;
    }

    async function ensureMap() {
      if (view.map) return true;
      const module = await UyDosh.loadYandexMapModule();
      view.ymaps = await module.loadYandexScript(typeof getLang === "function" ? getLang() : "ru");
      view.map = new view.ymaps.Map(
        mapEl,
        { center: [41.31139, 69.27972], zoom: 12, controls: ["zoomControl"] },
        { suppressMapOpenBlock: true },
      );
      view.badgeLayout = view.ymaps.templateLayoutFactory.createClass(
        '<div class="admin-map-badge"></div>',
        {
          build() {
            view.badgeLayout.superclass.build.call(this);
            const el = this.getElement()?.firstChild;
            const props = this.getData().properties;
            if (!el || !props) return;
            el.textContent = props.get("label") || "";
            el.style.background = props.get("color") || WEEKDAY_COLORS[1];
            el.classList.toggle("is-selected", Boolean(props.get("selected")));
          },
        },
      );
      return true;
    }

    function drawMap(animate, { fit = true } = {}) {
      const indices = visibleIndices();
      if (!view.map) return;
      view.map.geoObjects.removeAll();
      if (indices.length > 1) {
        const color = view.groups.colorForPoint[indices[0]];
        view.map.geoObjects.add(
          new view.ymaps.Polyline(
            indices.map((index) => [view.history[index].latitude, view.history[index].longitude]),
            {},
            { strokeColor: `${color}cc`, strokeWidth: 3 },
          ),
        );
      }
      for (const index of indices) {
        const point = view.history[index];
        const selected = view.selected === index;
        const placemark = new view.ymaps.Placemark(
          [point.latitude, point.longitude],
          {
            label: String(view.groups.dayNumberForPoint[index]),
            color: view.groups.colorForPoint[index],
            selected,
          },
          {
            iconLayout: view.badgeLayout,
            iconOffset: [-16, -16],
            iconShape: { type: "Circle", coordinates: [16, 16], radius: 18 },
            zIndex: selected ? 1000 : index,
          },
        );
        placemark.events.add("click", () => {
          view.selected = index;
          renderTimeline();
          drawMap(false, { fit: false });
          focusSelected();
        });
        view.map.geoObjects.add(placemark);
      }
      if (fit) fitVisible(Boolean(animate) && indices.length > 0);
    }

    function fitVisible(animate) {
      const indices = visibleIndices();
      if (!view.map || !indices.length) return;
      let minLat = Infinity;
      let maxLat = -Infinity;
      let minLon = Infinity;
      let maxLon = -Infinity;
      for (const index of indices) {
        const point = view.history[index];
        minLat = Math.min(minLat, point.latitude);
        maxLat = Math.max(maxLat, point.latitude);
        minLon = Math.min(minLon, point.longitude);
        maxLon = Math.max(maxLon, point.longitude);
      }
      const zoom = Math.min(18, Math.max(12, zoomForSpan(maxLat - minLat, maxLon - minLon)));
      view.map.setCenter([(minLat + maxLat) / 2, (minLon + maxLon) / 2], zoom, {
        duration: animate ? 300 : 0,
      });
    }

    function focusSelected() {
      const point = view.history[view.selected];
      if (!view.map || !point) return;
      view.map.setCenter([point.latitude, point.longitude], 15, { duration: 300 });
    }

    async function load() {
      if (view.loading) return;
      view.loading = true;
      const first = view.history.length === 0;
      if (first) showStatus(status, text("admin.loading"));
      paintDedup();
      dedupButton.disabled = true;
      try {
        const payload = await UyDosh.fetchAdminTelegramLocationHistory(telegramUserId, {
          page: 1,
          limit: HISTORY_LIMIT,
          dedupPrecision: view.dedup,
        });
        view.history = Array.isArray(payload?.history) ? payload.history : [];
        view.total = Number(payload?.total) || view.history.length;
        view.groups = computeDayGroups(view.history);
        const groupCount = view.groups.chronologicalGroups.length;
        view.expanded = groupCount ? groupCount - 1 : null;
        view.selected = view.history.length ? view.history.length - 1 : null;
        const username = String(payload?.telegramUsername || "").trim().replace(/^@/, "");
        if (title) {
          title.replaceChildren();
          if (username) {
            const userLink = document.createElement("button");
            userLink.type = "button";
            userLink.className = "admin-history-user";
            userLink.textContent = `@${username}`;
            userLink.addEventListener("click", () => openTelegramChat(username));
            title.appendChild(userLink);
          } else {
            title.textContent = `#${telegramUserId}`;
          }
        }
        count.textContent = fill("admin.locations.pings", view.total);
        deleteButton.hidden = view.history.length === 0;
        if (!view.history.length) {
          shell.hidden = true;
          showStatus(status, text("admin.locations.historyEmpty"));
          return;
        }
        status.hidden = true;
        shell.hidden = false;
        renderTimeline();
        try {
          await ensureMap();
          requestAnimationFrame(() => {
            try {
              view.map.container.fitToViewport();
            } catch {
              /* The map still draws if the container already has a size. */
            }
            drawMap(false);
          });
        } catch {
          mapEl.textContent = text("admin.locations.error");
        }
      } catch {
        if (first) {
          shell.hidden = true;
          showStatus(status, text("admin.locations.error"), { error: true, retry: load });
        }
      } finally {
        view.loading = false;
        dedupButton.disabled = false;
        paintDedup();
      }
    }

    dedupButton.addEventListener("click", () => {
      dedupMenu.hidden = !dedupMenu.hidden;
    });
    document.addEventListener("click", (event) => {
      if (!tools.contains(event.target)) dedupMenu.hidden = true;
    });
    deleteButton.addEventListener("click", () => confirmDelete());

    function confirmDelete() {
      const dialog = document.createElement("div");
      dialog.className = "admin-dialog";
      dialog.innerHTML = `<div class="admin-dialog-card" role="alertdialog"><b></b><p></p><div class="admin-dialog-actions"><button type="button" data-cancel></button><button type="button" data-confirm></button></div></div>`;
      dialog.querySelector("b").textContent = text("admin.locations.deleteTitle");
      dialog.querySelector("p").textContent = text("admin.locations.deleteBody");
      dialog.querySelector("[data-cancel]").textContent = text("admin.locations.cancel");
      const confirm = dialog.querySelector("[data-confirm]");
      confirm.textContent = text("admin.locations.deleteAction");
      dialog.querySelector("[data-cancel]").addEventListener("click", () => dialog.remove());
      confirm.addEventListener("click", async () => {
        confirm.disabled = true;
        try {
          await UyDosh.deleteAdminTelegramLocationHistory(telegramUserId);
          location.href = "/telegram/admin-locations.html";
        } catch {
          confirm.disabled = false;
          dialog.querySelector("p").textContent = text("admin.locations.error");
        }
      });
      document.body.appendChild(dialog);
    }

    paintDedup();
    load();
  }

  function bindTelegramBack(fallback) {
    if (!UyDosh.isMiniApp?.()) return;
    const back = window.Telegram?.WebApp?.BackButton;
    if (!back) return;
    if (!window.__uydoshAdminBackBound) {
      window.__uydoshAdminBackBound = true;
      back.onClick(() => {
        UyDosh.haptic?.light?.();
        if (typeof fallback === "function") fallback();
        else location.href = fallback;
      });
    }
    back.show();
    setTimeout(() => back.show(), 200);
  }

  async function start() {
    const root = document.querySelector("[data-admin-directory]");
    if (!root || !window.UyDosh) return;
    try {
      UyDosh.initTelegramMiniApp();
    } catch (error) {
      console.error("UyDosh Mini App startup failed on admin directory", error);
    }
    const historyUser = new URLSearchParams(location.search).get("user");
    const onHistory =
      root.dataset.adminDirectory === "locations" &&
      historyUser &&
      /^[0-9]{1,20}$/.test(historyUser);
    const onActivity = root.dataset.adminDirectory === "activity";
    let activityBack = returnToUsers;
    if (onActivity) {
      const back = root.querySelector("[data-activity-back]");
      back.textContent = "← " + activityLabel("back");
      back.hidden = UyDosh.isInsideTelegramHost?.() === true;
      back.onclick = () => activityBack();
      root.querySelector("[data-activity-title]").textContent = activityLabel("activity");
    }
    bindTelegramBack(onActivity ? () => activityBack() : onHistory ? "/telegram/admin-locations.html" : "/telegram/");
    UyDosh.applyI18n?.();
    const status = root.querySelector("[data-admin-status]");
    let allowed = false;
    try {
      const sessionReady = Boolean(await UyDosh.ensureTelegramMiniAppSession());
      allowed = sessionReady && (
        (onActivity || root.dataset.adminDirectory === "locations")
          ? Boolean(UyDosh.isAdmin?.())
          : Boolean(UyDosh.isModerationStaff?.() || UyDosh.isAdmin?.())
      );
    } catch {
      allowed = false;
    }
    if (!allowed) {
      showStatus(
        status,
        text(onActivity || root.dataset.adminDirectory === "locations" ? "admin.denied" : "admin.staffDenied"),
      );
      return;
    }
    if (onActivity) activityBack = startActivity(root);
    else if (root.dataset.adminDirectory === "users") startUsers(root);
    else startLocations(root);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
