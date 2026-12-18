UyDosh.initTelegramMiniApp();
if (UyDosh.isMiniApp()) {
  const webApp = window.Telegram?.WebApp;
  const goBack = () => {
    UyDosh.haptic?.light?.();
    if (window.history.length > 1) window.history.back();
    else location.href = "/telegram/";
  };
  webApp?.BackButton?.onClick(goBack);
  webApp?.BackButton?.show();
  // Some Telegram WebViews finish applying their header state after `ready`.
  // Reassert visibility after that pass without adding another click handler.
  setTimeout(() => webApp?.BackButton?.show(), 200);
}
const money = (n) =>
  `${UyDosh.formatAmount(n, UyDosh.getLang())} ${UyDosh.t("mini.UZSMonth")}`;
const escape = (v) => UyDosh.escapeHtml(String(v ?? ""));
const hostelPolicyLabel = (policy) => ({
  male: UyDosh.t("mini.MenOnly"),
  female: UyDosh.t("mini.WomenOnly"),
  mixed: UyDosh.t("mini.Mixed"),
}[policy] || "");
function hostelDetailsHtml(hostel) {
  const details = hostel.hostel_details || {};
  const description = hostel[`description_${UyDosh.getLang()}`] || hostel.description_ru || hostel.description_uz || hostel.description_en || "";
  const policy = hostelPolicyLabel(hostel.gender_policy);
  const checkIn = details.check_in_time;
  const checkOut = details.check_out_time;
  const rules = details.rules;
  if (!description && !policy && !checkIn && !checkOut && !rules) return "";
  const stayTimes = checkIn || checkOut
    ? `<div class="hostel-details-row"><span>${UyDosh.t("mini.CheckIn")}${checkIn ? `: <b>${escape(checkIn)}</b>` : ""}</span><span>${UyDosh.t("mini.CheckOut")}${checkOut ? `: <b>${escape(checkOut)}</b>` : ""}</span></div>`
    : "";
  return `<section class="hostel-details"><h2>${UyDosh.t("mini.AboutTheHostel")}</h2>${policy ? `<div class="hostel-details-policy">${UyDosh.t("mini.Accommodation")} <b>${escape(policy)}</b></div>` : ""}${description ? `<p class="hostel-details-description">${escape(description).replace(/\n/g, "<br>")}</p>` : ""}${stayTimes}${rules ? `<div class="hostel-details-rules"><h3>${UyDosh.t("mini.Rules")}</h3><p>${escape(rules).replace(/\n/g, "<br>")}</p></div>` : ""}</section>`;
}
const hostelFilters = [
  { gender: "", label: UyDosh.t("mini.All"), modifier: "all" },
  { gender: "male", label: UyDosh.t("mini.Men"), modifier: "male" },
  { gender: "female", label: UyDosh.t("mini.Women"), modifier: "female" },
  { gender: "mixed", label: UyDosh.t("mini.MixedHostels"), modifier: "mixed" },
];

function selectedHostelFilter() {
  const picker = document.querySelector(".hostel-filter-pill.active");
  return (
    hostelFilters.find((filter) => filter.gender === picker?.dataset.gender) ||
    hostelFilters[0]
  );
}

function applyHostelFilter(filter) {
  document.querySelectorAll(".hostel-filter-pill").forEach((pill) => {
    const active = pill.dataset.gender === filter.gender;
    pill.classList.toggle("active", active);
    pill.setAttribute("aria-pressed", String(active));
  });
}

function photo(hostel) {
  return hostel.photos?.[0]?.photo_url || UyDosh.hostelPlaceholderImageUrl();
}
async function listHostels() {
  const target = document.getElementById("hostels");
  if (!target) return;
  const status = document.getElementById("status");
  status.classList.add("hostels-loading");
  status.innerHTML = `<span class="hostels-loading-spinner" aria-label="${UyDosh.t("mini.Loading")}"></span>`;
  try {
    const gender = selectedHostelFilter().gender;
    const hostels = await UyDosh.fetchHostels({ gender });
    target.innerHTML =
      hostels
        .map((h) => {
          const min = (h.units || [])
            .filter((u) => u.beds_available > 0)
            .map((u) => Number(u.price))
            .sort((a, b) => a - b)[0];
          const beds = (h.units || []).reduce(
            (n, u) => n + Number(u.beds_available || 0),
            0,
          );
          const vacantBadge = beds > 0 ? `<span class="hostel-vacant-badge">${UyDosh.t("mini.Available")}</span>` : "";
          return `<a class="hostel-card" href="/telegram/hostel.html?id=${encodeURIComponent(h.id)}">${vacantBadge}${photo(h) ? `<img src="${escape(photo(h))}" alt="">` : ""}<div class="hostel-card-body"><h2>${escape(h.name)}</h2><div class="hostel-meta">${escape(h.address || UyDosh.t("mini.Tashkent"))} · ${beds} ${UyDosh.t("mini.bedsAvailable")}</div><div class="hostel-price">${min ? `${UyDosh.t("mini.from")} ` + money(min) : UyDosh.t("mini.NoBedsAvailable")}</div></div></a>`;
        })
        .join("") || `<div class="status">${UyDosh.t("mini.NoHostelsFound")}</div>`;
    status.classList.remove("hostels-loading");
    status.textContent = "";
  } catch (e) {
    status.classList.remove("hostels-loading");
    status.textContent = UyDosh.t("mini.CouldNotLoadHostels");
  }
}
async function detailHostel() {
  const root = document.getElementById("hostel-detail");
  if (!root) return;
  const id = new URLSearchParams(location.search).get("id");
  if (!id) {
    root.textContent = UyDosh.t("mini.HostelNotFound");
    return;
  }
  try {
    const h = await UyDosh.fetchHostel(id);
    const units = h.units || [];
    const unitOptions = units.map((unit) => {
      const available = Number(unit.beds_available) > 0;
      return `<label class="hostel-unit${available ? "" : " is-unavailable"}"><div class="hostel-unit-top"><b>${escape(unit.name)}</b><b>${money(unit.price)}</b></div><div class="hostel-meta">${unit.beds_available} ${UyDosh.t("mini.of")} ${unit.beds_total} ${UyDosh.t("mini.beds")} · ${escape(hostelPolicyLabel(unit.gender))}</div><span class="hostel-unit-choice"><input type="radio" name="unit" value="${unit.id}" ${available ? "" : "disabled"}><span>${available ? UyDosh.t("mini.Select") : UyDosh.t("mini.NoBedsAvailable")}</span></span></label>`;
    }).join("");
    root.innerHTML = `${photo(h) ? `<img class="hostel-hero" src="${escape(photo(h))}" alt="">` : ""}<div class="hostel-detail-body"><div class="hostel-detail-title"><h1>${escape(h.name)}</h1><button id="hostel-admin-edit" data-haptic="none" class="hostel-admin-edit" type="button" hidden aria-label="${UyDosh.t("mini.EditHostel")}" title="${UyDosh.t("mini.EditHostel")}">${UyDosh.iconChrome("pencil")}</button></div><div class="hostel-meta">${escape(h.address || UyDosh.t("mini.Tashkent"))}</div><h2>${UyDosh.t("mini.AvailableBeds")}</h2><div class="hostel-units">${unitOptions || `<div class="hostel-no-units">${UyDosh.t("mini.SendARequestAndTheAdminWillCheckAvaila")}</div>`}</div><form id="request" class="hostel-request"><textarea name="message" placeholder="${UyDosh.t("mini.MessageForTheAdminOptional")}"></textarea><button type="submit">${UyDosh.t("mini.RequestABed")}</button></form>${hostelDetailsHtml(h)}</div>`;
    root.querySelectorAll(".hostel-unit").forEach((unitEl) => {
      unitEl.addEventListener("click", () => {
        const input = unitEl.querySelector('input[name="unit"]');
        if (!input || input.disabled) return;
        input.checked = true;
      });
    });
    const edit = document.getElementById("hostel-admin-edit");
    if (edit) {
      let openingHostelEditor = false;
      const openHostelEditor = (event) => {
        if (openingHostelEditor) return;
        openingHostelEditor = true;
        event.preventDefault();
        event.stopPropagation();
        UyDosh.haptic?.light?.();
        window.location.assign(`/telegram/hostel-create.html?id=${encodeURIComponent(h.id)}`);
      };
      // Telegram's iOS WebView can suppress a synthetic `click` after an input
      // received focus. `pointerup` fires at the end of the real tap, before
      // that suppression, while `click` remains a fallback for mouse/keyboard.
      edit.addEventListener("pointerup", openHostelEditor);
      edit.addEventListener("click", openHostelEditor);
    }
    UyDosh.ensureTelegramMiniAppSession().then((ready) => {
      if (ready && UyDosh.isAdmin() && edit) edit.hidden = false;
    });
    document
      .getElementById("request")
      ?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const unit = Number(new FormData(e.currentTarget).get("unit"));
        if (units.some((item) => item.beds_available > 0) && !unit)
          return window.Telegram?.WebApp?.showAlert(UyDosh.t("mini.SelectARoom"));
        try {
          await UyDosh.requestHostelPlace(id, {
            hostelUnitId: unit || null,
            message: new FormData(e.currentTarget).get("message"),
          });
          window.Telegram?.WebApp?.showAlert(UyDosh.t("mini.RequestSent"));
        } catch (_) {
          window.Telegram?.WebApp?.showAlert(
            UyDosh.t("mini.SignInViaTelegramAndTryAgain"),
          );
        }
      });
  } catch (_) {
    root.innerHTML = `<div class="status">${UyDosh.t("mini.CouldNotLoadHostel")}</div>`;
  }
}
function selectHostelFilter(pill) {
  const filter = hostelFilters.find(
    (item) => item.gender === pill.dataset.gender,
  );
  if (!filter || pill.classList.contains("active")) return;
  applyHostelFilter(filter);
  listHostels();
}

document.querySelectorAll(".hostel-filter-pill").forEach((pill) => {
  pill.dataset.haptic = "none"; // This control can activate without a click.
  // The global Mini App zoom guard can cancel the synthetic `click` generated
  // after touchend. Handle pointerup as well, so pill selection remains
  // responsive on every Telegram WebView.
  let handledPointer = false;
  pill.addEventListener("pointerup", (event) => {
    if (event.button !== 0 || event.isPrimary === false) return;
    handledPointer = true;
    UyDosh.haptic.selection();
    selectHostelFilter(pill);
  });
  pill.addEventListener("click", (event) => {
    const alreadyHandled = handledPointer && event.detail > 0;
    handledPointer = false;
    if (alreadyHandled) return;
    UyDosh.haptic.selection();
    selectHostelFilter(pill);
  });
});
document.addEventListener("uydosh:langchange", async () => {
  const message = document.querySelector("#request textarea")?.value;
  const selected = document.querySelector('input[name="unit"]:checked')?.value;
  listHostels();
  await detailHostel();
  const field = document.querySelector("#request textarea");
  if (field && message) field.value = message;
  for (const radio of document.querySelectorAll('input[name="unit"]')) {
    if (!radio.disabled && radio.value === selected) radio.checked = true;
  }
});
listHostels();
detailHostel();
