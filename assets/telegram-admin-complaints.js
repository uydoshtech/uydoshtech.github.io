/* Admin complaint queue (the shared complaint table is also used by iOS). */
(function () {
  const PAGE_SIZE = 20;
  const STATUSES = ["pending", "resolved", "dismissed"];
  const tr = (key) => UyDosh.t("admin.complaints." + key);
  function validId(id) {
    return /^[1-9]\d*$/.test(String(id ?? ""));
  }
  function username(account) {
    const stored = String(account?.telegram_username ?? "").trim();
    return (stored || String(account?.profile?.telegram ?? "").trim())
      .replace(/^https?:\/\/t\.me\//i, "").replace(/^@+/, "");
  }
  function categoryName(category) {
    const lang = UyDosh.getLang();
    return category?.["name_" + lang] || category?.name_ru || category?.name_en || category?.name_uz || tr("unknown");
  }
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = String(text);
    return node;
  }
  function openTelegram(handle) {
    const url = "https://t.me/" + encodeURIComponent(handle);
    const tg = window.Telegram?.WebApp;
    if (tg?.openTelegramLink) tg.openTelegramLink(url);
    else if (tg?.openLink) tg.openLink(url);
    else window.open(url, "_blank", "noopener,noreferrer");
  }
  function accountRow(label, account, fallbackId) {
    const row = element("div", "admin-complaint-person");
    const handle = username(account);
    const id = account?.id ?? fallbackId;
    const name = String(account?.profile?.name ?? "").trim();
    row.append(element("span", "admin-complaint-label", label));
    const displayName = [name, validId(id) ? "ID " + id : ""].filter(Boolean).join(" · ") || tr("unknown");
    if (validId(id)) {
      const profile = element("a", "admin-complaint-link", displayName);
      profile.href = "/telegram/profile.html?" + new URLSearchParams({ user: String(id), back: "/telegram/admin-complaints.html" });
      row.append(profile);
    } else row.append(element("span", "", displayName));
    if (/^[A-Za-z0-9_]{1,64}$/.test(handle)) {
      const link = element("button", "admin-complaint-link", "@" + handle);
      link.type = "button";
      link.addEventListener("click", () => openTelegram(handle));
      row.append(link);
    }
    return row;
  }

  function start() {
    const root = document.querySelector("[data-admin-complaints]");
    if (!root) return;
    try { UyDosh.initTelegramMiniApp(); } catch (e) { console.error("Admin complaints startup", e); }
    UyDosh.applyI18n?.();
    const back = window.Telegram?.WebApp?.BackButton;
    if (UyDosh.isMiniApp?.() && back) {
      back.onClick(() => { location.href = "/telegram/admin.html"; });
      back.show();
    }
    const toolbar = root.querySelector("[data-complaint-toolbar]");
    const filter = root.querySelector("[data-complaint-filter]");
    const refresh = root.querySelector("[data-complaint-refresh]");
    const total = root.querySelector("[data-complaint-total]");
    const status = root.querySelector("[data-complaint-status]");
    const list = root.querySelector("[data-complaint-list]");
    const more = root.querySelector("[data-complaint-more]");
    let rows = [], count = 0, page = 0, busy = false, allowed = false, exhausted = false;
    const setStatus = (message) => {
      status.hidden = !message;
      status.textContent = message || "";
    };
    function setBusy(value) {
      busy = value;
      filter.disabled = refresh.disabled = more.disabled = value;
      for (const control of list.querySelectorAll("select, button[data-save-status]")) control.disabled = value;
    }
    function card(report) {
      const item = element("article", "admin-card admin-complaint-card");
      const header = element("div", "admin-complaint-heading");
      const label = element("div", "");
      label.append(element("small", "admin-complaint-label", "#" + report.id));
      label.append(element("strong", "", categoryName(report.category)));
      const state = STATUSES.includes(report.status) ? report.status : null;
      const badge = element("span", "admin-complaint-badge", state ? tr(state) : tr("unknown"));
      if (state) badge.dataset.status = state;
      header.append(label, badge);
      item.append(header);

      const date = new Date(report.created_at);
      if (!Number.isNaN(date.getTime())) {
        item.append(element("small", "admin-complaint-label",
          new Intl.DateTimeFormat(UyDosh.getLang(), {
            dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tashkent",
          }).format(date)));
      }

      const listing = element("div", "admin-complaint-person");
      listing.append(element("span", "admin-complaint-label", tr("listing")));
      const listingId = report.listing?.id ?? report.listing_id;
      const listingText = ["#" + listingId, report.listing?.title].filter(Boolean).join(" · ");
      if (validId(listingId)) {
        const a = element("a", "admin-complaint-link", listingText);
        a.href = "/listing.html?" + new URLSearchParams({ id: String(listingId), mini: "1", back: "/telegram/admin-complaints.html" });
        listing.append(a);
      } else listing.append(element("span", "", tr("unknown")));
      item.append(listing);
      item.append(accountRow(tr("complainant"), report.complainant, report.complainant_id));
      item.append(accountRow(tr("owner"), report.listing?.user, report.listing?.user_id));
      const comment = element("div", "admin-complaint-person");
      comment.append(element("span", "admin-complaint-label", tr("comment")));
      comment.append(element("p", "admin-complaint-comment", String(report.text ?? "").trim() || tr("noComment")));
      item.append(comment);

      const actions = element("div", "admin-complaint-actions");
      const select = element("select", "admin-search");
      select.setAttribute("aria-label", tr("status"));
      for (const value of STATUSES) {
        const option = element("option", "", tr(value));
        option.value = value;
        option.selected = value === state;
        select.append(option);
      }
      const save = element("button", "", tr("save"));
      save.type = "button";
      save.dataset.saveStatus = "";
      save.disabled = !state || !validId(report.id) || select.value === state;
      select.addEventListener("change", () => { save.disabled = busy || select.value === state; });
      save.addEventListener("click", async () => {
        if (busy || select.value === state || !STATUSES.includes(select.value)) return;
        setBusy(true);
        setStatus("");
        try {
          await fetchJsonAuth("/admin/complaints/" + report.id + "/status", {
            method: "PATCH", body: { status: select.value },
          });
          setBusy(false);
          await load(true);
        } catch {
          setBusy(false);
          render();
          setStatus(tr("saveError"));
        }
      });
      actions.append(select, save);
      item.append(actions);
      return item;
    }

    function render() {
      list.replaceChildren(...rows.map(card));
      list.hidden = rows.length === 0;
      total.hidden = false;
      total.textContent = tr("total").replace("{count}", String(count));
      more.hidden = exhausted || rows.length >= count || rows.length === 0;
    }

    async function load(reset) {
      if (busy || !allowed) return;
      setBusy(true);
      if (reset) {
        rows = []; page = 0; count = 0; exhausted = false;
        list.hidden = more.hidden = total.hidden = true;
        list.replaceChildren();
      }
      setStatus(UyDosh.t("mini.LoadingLabel"));
      try {
        const result = await fetchJsonAuth("/admin/complaints", {
          params: { page: page + 1, limit: PAGE_SIZE, status: filter.value === "all" ? undefined : filter.value },
        });
        if (!Array.isArray(result?.complaints) || !Number.isFinite(Number(result.total))) throw new Error("Invalid complaint response");
        exhausted = result.complaints.length < PAGE_SIZE;
        rows = rows.concat(result.complaints);
        count = Number(result.total);
        page++;
        setStatus(rows.length ? "" : tr("empty"));
      } catch (error) {
        if (error.status === 401 || error.status === 403) {
          allowed = false;
          toolbar.hidden = true;
          rows = []; count = 0;
          list.replaceChildren();
          list.hidden = total.hidden = more.hidden = true;
          setStatus(UyDosh.t("admin.denied"));
          setBusy(false);
          return;
        }
        setStatus(tr("loadError"));
      }
      setBusy(false);
      render();
    }

    filter.addEventListener("change", () => load(true));
    refresh.addEventListener("click", () => load(true));
    more.addEventListener("click", () => load(false));
    document.addEventListener("uydosh:langchange", () => { if (allowed && !busy) render(); });
    (async () => {
      try { allowed = Boolean(await UyDosh.ensureTelegramMiniAppSession()) && Boolean(UyDosh.isAdmin?.()); }
      catch { allowed = false; }
      if (!allowed) { setStatus(UyDosh.t("admin.denied")); return; }
      toolbar.hidden = false;
      await load(true);
    })();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
