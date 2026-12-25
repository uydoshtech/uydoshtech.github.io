try {
  UyDosh.initTelegramMiniApp();
} catch (error) {
  // Shared chrome below must still be usable if an optional page capability
  // fails during bootstrap.
  console.error("UyDosh Mini App startup failed on admin", error);
}
const adminHeader = document.querySelector("[data-uydosh-mini-app-header]");
if (adminHeader && !adminHeader.dataset.uydoshHeaderMounted) {
  UyDosh.mountMiniAppHeader?.(adminHeader);
}
// Admin is a root tab: make its shared footer explicit as well. This also
// recovers safely if a preceding optional startup concern finishes late.
UyDosh.mountMiniAppTabbar?.();
// Admin is a root destination in the bottom navigation, not a nested page.
// Keep Telegram's native Close control here; nested hostel pages enable Back.
window.Telegram?.WebApp?.BackButton?.hide();
const access = document.getElementById("admin-access"),
  tools = document.getElementById("admin-tools");
// Server endpoints remain the source of truth for staff authorization; don't
// block navigation if Telegram's background session request stalls.
access.hidden = true;
tools.hidden = false;
for (const slot of document.querySelectorAll("[data-admin-icon]")) {
  const icon = UyDosh.iconChrome?.(slot.getAttribute("data-admin-icon"));
  if (icon) slot.innerHTML = icon;
}
for (const toggle of document.querySelectorAll("[data-admin-category-toggle]")) {
  toggle.addEventListener("click", () => {
    const card = toggle.closest("[data-admin-category]");
    if (!card) return;
    const open = card.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
}
if (location.hash === "#admin-stats") {
  const card = document.getElementById("admin-stats");
  const toggle = card?.querySelector("[data-admin-category-toggle]");
  if (card && toggle) {
    card.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
  }
}
UyDosh.ensureTelegramMiniAppSession().then(() => {
  const admin = Boolean(UyDosh.isAdmin?.());
  for (const el of document.querySelectorAll("[data-admin-only]")) {
    el.hidden = !admin;
  }
});

const clicks = document.getElementById("telegram-clicks");
if (clicks) {
  const stats = clicks.querySelector(".click-stats");
  const log = clicks.querySelector(".click-log");
  const load = clicks.querySelector(".click-load");
  const clock = () => new Intl.DateTimeFormat(UyDosh.getLang(), {
    timeZone: "Asia/Tashkent", dateStyle: "short", timeStyle: "medium",
  });
  let before;
  async function showClicks(reset) {
    if (load.disabled) return;
    load.disabled = true;
    if (reset) {
      before = undefined;
      log.replaceChildren();
    }
    stats.textContent = UyDosh.t("mini.LoadingLabel");
    try {
      if (!await UyDosh.ensureTelegramMiniAppSession()) throw new Error();
      const { summary, items, more } = await fetchJsonAuth("/admin/telegram-clicks", { params: { before } });
      stats.textContent = `${UyDosh.t("mini.TotalClicks")} ${summary.total} · ${UyDosh.t("mini.UsersLabel")} ${summary.users} · ${UyDosh.t("mini.GuestClicks")} ${summary.guests}`;
      for (const row of items) {
        const item = document.createElement("article");
        const name = document.createElement("strong");
        name.textContent = row.was_guest ? UyDosh.t("mini.Guest") : row.user_id == null ? UyDosh.t("mini.AccountDeleted") :
          [row.name, "ID " + row.user_id].filter(Boolean).join(" · ");
        const time = document.createElement("small");
        time.textContent = clock().format(new Date(row.clicked_at)) + ` ${UyDosh.t("mini.TashkentLabel")} · ` + row.platform;
        const listing = document.createElement("div");
        listing.textContent = ["№ " + row.listing_id, row.title, `${UyDosh.t("mini.OwnerID")} ` + row.owner_id].filter(Boolean).join(" · ");
        item.append(name, time, listing);
        log.append(item);
      }
      before = more ? items[items.length - 1].id : undefined;
      load.dataset.i18n = more ? "mini.ShowMore" : "mini.Refresh";
      load.textContent = more ? UyDosh.t("mini.ShowMore") : UyDosh.t("mini.Refresh");
    } catch (error) {
      stats.textContent = error.status === 403 ? UyDosh.t("mini.AdminsOnly") : UyDosh.t("mini.CouldNotLoadLog");
      load.textContent = UyDosh.t("mini.Retry");
    } finally {
      load.disabled = false;
    }
  }
  clicks.querySelector("button").addEventListener("click", () => {
    if (clicks.classList.contains("is-open")) void showClicks(true);
  });
  document.addEventListener("uydosh:langchange", () => {
    if (clicks.classList.contains("is-open")) void showClicks(true);
  });
  load.addEventListener("click", () => showClicks(!before));
}

const stats = document.getElementById("admin-stats");
if (stats) {
  const status = stats.querySelector(".admin-stats-status");
  const result = stats.querySelector(".admin-stats-result");
  const buttons = [...stats.querySelectorAll("[data-stats-period]")];
  const plainDigest = (html) => String(html || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?b>/gi, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
  async function requestStats(period) {
    if (buttons.some((button) => button.disabled)) return;
    for (const button of buttons) button.disabled = true;
    result.hidden = true;
    status.textContent = UyDosh.t("mini.StatsBuilding");
    try {
      if (!await UyDosh.ensureTelegramMiniAppSession()) throw new Error();
      const payload = await fetchJsonAuth("/admin/analytics-digest", {
        method: "POST",
        body: { period },
      });
      result.textContent = plainDigest(payload.text);
      result.hidden = !payload.text;
      status.textContent = payload.sent
        ? UyDosh.t("mini.StatsSent")
        : UyDosh.t("mini.StatsBuiltNotSent");
    } catch (error) {
      status.textContent = error.status === 403 ? UyDosh.t("mini.AdminsOnly") : UyDosh.t("mini.StatsFailed");
    } finally {
      for (const button of buttons) button.disabled = false;
    }
  }
  for (const button of buttons) {
    button.addEventListener("click", () => requestStats(button.getAttribute("data-stats-period")));
  }
}
