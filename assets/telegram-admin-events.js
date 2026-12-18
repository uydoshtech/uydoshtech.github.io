(() => {
  const R = CityRadarUI,
    $ = (id) => document.getElementById(id),
    api = UyDosh.cityRadarAdmin;
  const back = window.Telegram?.WebApp?.BackButton;
  back?.show();
  back?.onClick(() => {
    UyDosh.haptic.light();
    location.href = "/telegram/admin.html";
  });
  let section = "sources",
    offset = 0,
    generation = 0,
    busy = false,
    sourceRows = [];
  const statuses = () => ({
    pending: UyDosh.t("mini.PendingReview"),
    approved: UyDosh.t("mini.Allowed"),
    denied: UyDosh.t("mini.Denied"),
    accessible: UyDosh.t("mini.Accessible"),
    unavailable: UyDosh.t("mini.Unavailable"),
    needs_review: UyDosh.t("mini.InReview"),
    accepted: UyDosh.t("mini.AcceptedLabel"),
    rejected: UyDosh.t("mini.RejectedLabel"),
    duplicate: UyDosh.t("mini.Duplicate"),
    published: UyDosh.t("mini.Published"),
    withdrawn: UyDosh.t("mini.Withdrawn"),
    scheduled: UyDosh.t("mini.Scheduled"),
    rescheduled: UyDosh.t("mini.Rescheduled"),
    cancelled: UyDosh.t("mini.Cancelled"),
    unknown: UyDosh.t("mini.Unknown"),
  });
  const PARSE_LIMIT = 10;
  function postsLabel(count) {
    const mod10 = count % 10;
    const mod100 = count % 100;
    const word =
      mod10 === 1 && mod100 !== 11
        ? UyDosh.t("mini.post")
        : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
          ? UyDosh.t("mini.posts")
          : UyDosh.t("mini.postsLabel");
    return `${count} ${word}`;
  }
  async function parseSource(source) {
    if (busy) return;
    busy = true;
    note(`${UyDosh.t("mini.Reading")} ${postsLabel(PARSE_LIMIT)} @${source.handle}…`);
    try {
      const result = await api(`/sources/${source.id}/collect`, {
        method: "POST",
        body: { expected_revision: source.revision, limit: PARSE_LIMIT },
      });
      if (Number.isInteger(result?.revision)) source.revision = result.revision;
      note(
        `@${source.handle}${UyDosh.t("mini.Received")} ${postsLabel(result?.received ?? 0)}${UyDosh.t("mini.New")} ${result?.changed ?? 0}.`,
      );
    } catch (e) {
      note(e.payload?.error || e.payload?.result?.code || e.message || R.error(e));
    } finally {
      busy = false;
    }
  }
  // Telegram allows one event-channel read about every 30 seconds. A second
  // collect in that window is rejected, so the all-channels run walks the
  // list and waits out that pause instead of firing every channel at once.
  const TELEGRAM_GAP_MS = 31000;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function errorText(error) {
    return error?.payload?.error || error?.payload?.result?.code || error?.message || "";
  }
  function telegramBusy(error) {
    const message = error?.payload?.error || "";
    return message === "Telegram is cooling down" || message === "Telegram collector is busy";
  }
  function rememberRevision(source, revision) {
    if (!Number.isInteger(revision)) return;
    source.revision = revision;
    const shown = sourceRows.find((row) => row.id === source.id);
    if (shown && shown !== source) shown.revision = revision;
  }
  async function listAllSources() {
    const all = [];
    for (let pageOffset = 0; ; pageOffset += 100) {
      const result = await api("/sources", { params: { limit: 100, offset: pageOffset } });
      const batch = result.sources || [];
      all.push(...batch);
      if (batch.length < 100) return all;
    }
  }
  function readyToParse(source) {
    if (!source.enabled || source.collection_permission !== "approved") return false;
    return !(source.next_poll_at && new Date(source.next_poll_at).getTime() > Date.now());
  }
  async function collectSource(source) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return {
          result: await api(`/sources/${source.id}/collect`, {
            method: "POST",
            body: { expected_revision: source.revision, limit: PARSE_LIMIT },
          }),
        };
      } catch (error) {
        if (!telegramBusy(error) || attempt === 2) return { error };
        note(`${UyDosh.t("mini.TelegramBusyRetrying")}${source.handle} ${UyDosh.t("mini.in30Seconds")}`);
        await sleep(TELEGRAM_GAP_MS);
      }
    }
    return { error: new Error("Telegram is cooling down") };
  }
  async function parseAllSources() {
    if (busy || section !== "sources") return;
    const parseAllButton = $("radar-parse-all");
    busy = true;
    if (parseAllButton) parseAllButton.disabled = true;
    let read = 0;
    let received = 0;
    let changed = 0;
    let skipped = 0;
    let failed = 0;
    try {
      note(UyDosh.t("mini.CollectingChannels"));
      const sources = await listAllSources();
      const ready = sources.filter(readyToParse);
      skipped = sources.length - ready.length;
      if (!ready.length) {
        note(
          sources.length
            ? UyDosh.t("mini.NoChannelsToReadAllAreDisabledUnauthor")
            : UyDosh.t("mini.NoChannels"),
        );
        return;
      }
      for (let index = 0; index < ready.length; index++) {
        const source = ready[index];
        note(
          `${UyDosh.t("mini.Channel")} ${index + 1} ${UyDosh.t("mini.of")} ${ready.length}${UyDosh.t("mini.ReadingLabel")} ${postsLabel(PARSE_LIMIT)} @${source.handle}…`,
        );
        const outcome = await collectSource(source);
        if (outcome.error) {
          const message = outcome.error.payload?.error || "";
          if (
            outcome.error.status === 401 ||
            outcome.error.status === 403 ||
            message === "Event collection is disabled" ||
            telegramBusy(outcome.error)
          ) {
            throw outcome.error;
          }
          if (outcome.error.status === 409 || message === "Source is cooling down") skipped++;
          else failed++;
          continue;
        }
        const result = outcome.result;
        if (result?.ok === false) {
          failed++;
          continue;
        }
        read++;
        received += result?.received ?? 0;
        changed += result?.changed ?? 0;
        rememberRevision(source, result?.revision);
      }
      const summary = [
        `${UyDosh.t("mini.DoneRead")} ${read} ${UyDosh.t("mini.of")} ${ready.length}.`,
        `${UyDosh.t("mini.ReceivedLabel")} ${postsLabel(received)}${UyDosh.t("mini.New")} ${changed}.`,
      ];
      if (skipped) summary.push(`${UyDosh.t("mini.Skipped")} ${skipped}.`);
      if (failed) summary.push(`${UyDosh.t("mini.Errors")} ${failed}.`);
      note(summary.join(" "));
    } catch (error) {
      note(errorText(error) || R.error(error));
    } finally {
      busy = false;
      if (parseAllButton) parseAllButton.disabled = false;
    }
  }
  const button = (label, fn) => {
    const b = R.node("button", label);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  };
  const note = (text) => {
    $("radar-status").textContent = text;
  };
  function field(form, label, value, options) {
    const wrap = R.node("label", label),
      el = R.node(options ? "select" : "textarea");
    if (options)
      options.forEach((v) => {
        const o = R.node("option", statuses()[v] || R.category(v));
        o.value = v;
        el.append(o);
      });
    el.value = value ?? "";
    wrap.append(el);
    form.append(wrap);
    return el;
  }
  let refreshEditor;
  function editor(title) {
    ++generation;
    const panel = R.node("section", null, "radar-card");
    panel.append(
      R.node("h2", title),
      button(UyDosh.t("mini.Close"), () => {
        ++generation;
        $("radar-editor").replaceChildren();
      }),
    );
    $("radar-editor").replaceChildren(panel);
    panel.scrollIntoView?.({ behavior: "smooth", block: "start" });
    return panel;
  }
  function audit(panel, history) {
    if (!history?.length) return;
    const details = R.node("details");
    details.append(R.node("summary", UyDosh.t("mini.ChangeHistory")));
    for (const row of history)
      details.append(R.node("pre", JSON.stringify(row, null, 2)));
    panel.append(details);
  }
  async function read(fn) {
    const ticket = ++generation;
    try {
      const data = await fn();
      if (ticket === generation) return data;
    } catch (e) {
      if (ticket === generation) note(R.error(e));
    }
    return null;
  }
  async function mutate(path, body, method = "POST") {
    if (busy) return;
    busy = true;
    const controls = [
      ...document.querySelectorAll(
        "#radar-admin button, #radar-admin input, #radar-admin select, #radar-admin textarea",
      ),
    ].map((el) => [el, el.disabled]);
    controls.forEach(([el]) => {
      el.disabled = true;
    });
    note(UyDosh.t("mini.Saving"));
    try {
      await api(path, { method, body });
      $("radar-editor").replaceChildren();
      await load();
      note(UyDosh.t("mini.ChangesSavedLabel"));
    } catch (e) {
      note(R.error(e));
      if (e.status === 409) {
        $(
          "radar-editor",
        ).replaceChildren(); /* A fresh list is required before another mutation. */
      }
    } finally {
      busy = false;
      controls.forEach(([el, disabled]) => {
        if (el.isConnected) el.disabled = disabled;
      });
    }
  }
  function reason(form) {
    const el = field(form, UyDosh.t("mini.ReasonRequired"), "");
    el.required = true;
    el.maxLength = 2000;
    return el;
  }
  function submit(form, label, fn) {
    const b = R.node("button", label);
    b.type = "submit";
    form.append(b);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (form.reportValidity()) fn();
    });
  }
  function sourceEditor(s) {
    refreshEditor = () => sourceEditor(s);
    const panel = editor("@" + s.handle),
      form = R.node("form", null, "radar-form");
    panel.append(
      R.node("p", `${UyDosh.t("mini.Revision")} ${s.revision}. ${R.category(s.category)}`),
      form,
    );
    const access = field(form, UyDosh.t("mini.Availability"), s.access_status, [
      "pending",
      "accessible",
      "unavailable",
    ]);
    const accessEvidence = field(
      form,
      UyDosh.t("mini.AvailabilityEvidence"),
      s.access_evidence,
    );
    const collection = field(
      form,
      UyDosh.t("mini.ContentCollectionPermission"),
      s.collection_permission,
      ["pending", "approved", "denied"],
    );
    const evidence = field(
      form,
      UyDosh.t("mini.CollectionPermissionEvidence"),
      s.permission_evidence,
    );
    const ai = field(form, UyDosh.t("mini.AIProcessingPermission"), s.ai_permission, [
      "pending",
      "approved",
      "denied",
    ]);
    const aiEvidence = field(
      form,
      UyDosh.t("mini.AIPermissionEvidence"),
      s.ai_permission_evidence,
    );
    const enabledWrap = R.node("label", UyDosh.t("mini.SourceEnabled")),
      enabled = R.node("input");
    enabled.type = "checkbox";
    enabled.checked = s.enabled;
    enabledWrap.append(enabled);
    form.append(enabledWrap);
    submit(form, UyDosh.t("mini.SaveReview"), () => {
      if (
        (access.value === "accessible" && !accessEvidence.value.trim()) ||
        (collection.value === "approved" && !evidence.value.trim()) ||
        (ai.value === "approved" && !aiEvidence.value.trim()) ||
        (enabled.checked &&
          (access.value !== "accessible" || collection.value !== "approved"))
      ) {
        note(
          UyDosh.t("mini.ProvideProofForPermissionsEnablingRequ"),
        );
        return;
      }
      mutate(
        `/sources/${s.id}/review`,
        {
          expected_revision: s.revision,
          enabled: enabled.checked,
          access_status: access.value,
          access_evidence: accessEvidence.value.trim() || null,
          collection_permission: collection.value,
          permission_evidence: evidence.value.trim() || null,
          ai_permission: ai.value,
          ai_permission_evidence: aiEvidence.value.trim() || null,
        },
        "PATCH",
      );
    });
    panel.append(button(`${UyDosh.t("mini.Fetch")} ${postsLabel(PARSE_LIMIT)}`, () => parseSource(s)));
    panel.append(
      R.node("h3", UyDosh.t("mini.PublicationPermission")),
      R.node(
        "p",
        UyDosh.t("mini.SavingPermissionsDoesNotStartCollectio"),
      ),
    );
    const publication = R.node("form", null, "radar-form");
    panel.append(publication);
    const permission = field(
        publication,
        UyDosh.t("mini.Publication"),
        s.publication_permission,
        ["pending", "approved", "denied"],
      ),
      proof = field(
        publication,
        UyDosh.t("mini.PublicationPermissionEvidence"),
        s.publication_evidence,
      ),
      why = reason(publication);
    submit(publication, UyDosh.t("mini.SavePublicationPermission"), () => {
      if (permission.value === "approved" && !proof.value.trim()) {
        note(UyDosh.t("mini.ProvideProofOfPermission"));
        return;
      }
      mutate(
        `/sources/${s.id}/publication-permission`,
        {
          expected_revision: s.revision,
          permission: permission.value,
          evidence: proof.value.trim() || null,
          reason: why.value.trim(),
        },
        "PATCH",
      );
    });
    if (s.last_error)
      panel.append(R.node("p", `${UyDosh.t("mini.LastError")} ` + s.last_error));
    panel.append(
      R.node(
        "p",
        `${UyDosh.t("mini.LastCheck")} ${s.access_checked_at || UyDosh.t("mini.notPerformed")} · ${s.access_check_result || "—"}`,
      ),
    );
  }
  async function draftEditor(id, cached) {
    const d = cached || await read(() => api(`/drafts/${encodeURIComponent(id)}`));
    if (!d) return;
    refreshEditor = () => draftEditor(id, d);
    const panel = editor(d.event.title);
    panel.append(
      R.node(
        "p",
        `#${d.id} · ${statuses()[d.status]} · @${d.source.handle} · ${UyDosh.t("mini.revision")} ${d.revision}`,
      ),
    );
    panel.append(R.card(d.event, true));
    const original = R.node("details");
    original.append(
      R.node("summary", UyDosh.t("mini.OriginalMessage")),
      R.node("pre", d.text),
    );
    panel.append(original);
    const blockers = {
      INVALID_OR_UNGROUNDED_EVENT: UyDosh.t("mini.FieldsUnsupportedBySourceText"),
      STALE_MESSAGE_REVISION: UyDosh.t("mini.SourcePostChanged"),
      SOURCE_PERMISSION_REQUIRED: UyDosh.t("mini.SourcePermissionsRequired"),
      START_TIME_REQUIRED: UyDosh.t("mini.TimeMissing"),
      EVENT_IN_PAST: UyDosh.t("mini.EventHasEnded"),
      VENUE_REQUIRED: UyDosh.t("mini.VenueMissing"),
      EVENT_CANCELLED: UyDosh.t("mini.EventCancelled"),
      ANNOUNCEMENT_STATUS_UNKNOWN: UyDosh.t("mini.UnknownEventStatus"),
    };
    panel.append(
      R.node(
        "p",
        d.verification.canAccept
          ? UyDosh.t("mini.MatchesTheSourceTextTheEventHasNotBeen")
          : d.verification.blockers.map((b) => blockers[b] || b).join(" · "),
      ),
    );
    if (d.duplicate_of)
      panel.append(
        button(UyDosh.t("mini.OpenPrimaryDraft") + d.duplicate_of, () =>
          draftEditor(d.duplicate_of),
        ),
      );
    const quick = R.node("div", null, "radar-actions");
    if (d.status === "needs_review" && d.verification.canAccept)
      quick.append(
        button(UyDosh.t("mini.Approve"), () =>
          mutate(
            `/drafts/${d.id}/review`,
            {
              expected_revision: d.revision,
              decision: "accepted",
              reason: UyDosh.t("mini.AdminApprovedTheEventAfterReview"),
            },
            "PATCH",
          ),
        ),
      );
    if (d.status === "needs_review")
      quick.append(
        button(UyDosh.t("mini.Reject"), () =>
          mutate(
            `/drafts/${d.id}/review`,
            {
              expected_revision: d.revision,
              decision: "rejected",
              reason:
                UyDosh.t("mini.AdminRejectedTheEventAfterReview"),
            },
            "PATCH",
          ),
        ),
      );
    panel.append(quick);
    const editing = R.node("details");
    editing.append(R.node("summary", UyDosh.t("mini.EditFieldsAndEvidence")));
    const form = R.node("form", null, "radar-form");
    editing.append(form);
    panel.append(editing);
    const title = field(form, UyDosh.t("mini.Name"), d.event.title);
    title.required = true;
    title.maxLength = 200;
    const category = field(form, UyDosh.t("mini.Category"), d.event.category, R.categories);
    const announcement = field(
      form,
      UyDosh.t("mini.AnnouncementStatus"),
      d.event.announcement_status,
      ["scheduled", "rescheduled", "cancelled", "unknown"],
    );
    function dateField(label, value) {
      const wrap = R.node("label", label),
        input = R.node("input");
      input.type = "datetime-local";
      input.step = "1";
      input.value = value ? value.replace(/\+05:00$/, "") : "";
      wrap.append(input);
      form.append(wrap);
      return input;
    }
    const start = dateField(UyDosh.t("mini.StartTashkentTime"), d.event.starts_at);
    const end = dateField(
      UyDosh.t("mini.EndTashkentTimeOptional"),
      d.event.ends_at,
    );
    const timestamp = (input) =>
      input.value
        ? input.value + (input.value.length === 16 ? ":00" : "") + "+05:00"
        : null;
    const venue = field(form, UyDosh.t("mini.Venue"), d.event.venue),
      amount = field(
        form,
        UyDosh.t("mini.PriceLeaveBlankIfUnknown"),
        d.event.price?.amount,
      ),
      currency = field(form, UyDosh.t("mini.Currency"), d.event.price?.currency || "UZS", [
        "UZS",
        "USD",
      ]);
    const registration = field(
      form,
      UyDosh.t("mini.RegistrationLink"),
      d.event.registration_url,
    );
    const quotes = {};
    for (const [key, label] of Object.entries({
      title: UyDosh.t("mini.name"),
      date: UyDosh.t("mini.date"),
      venue: UyDosh.t("mini.venue"),
      price: UyDosh.t("mini.price"),
    }))
      quotes[key] = field(
        form,
        `${UyDosh.t("mini.ExactQuote")} ` + label,
        d.event.evidence[key],
      );
    quotes.title.required = true;
    const decision = field(
      form,
      UyDosh.t("mini.Decision"),
      d.status === "duplicate" ? "needs_review" : d.status,
      ["needs_review", "accepted", "rejected"],
    );
    const why = reason(form);
    submit(form, UyDosh.t("mini.SaveDecision"), () => {
      const event = {
        title: title.value.trim(),
        category: category.value,
        announcement_status: announcement.value,
        timezone: "Asia/Tashkent",
        starts_at: timestamp(start),
        ends_at: timestamp(end),
        venue: venue.value.trim() || null,
        price:
          amount.value.trim() === ""
            ? null
            : { amount: Number(amount.value), currency: currency.value },
        registration_url: registration.value.trim() || null,
        evidence: Object.fromEntries(
          Object.entries(quotes).map(([k, v]) => [k, v.value.trim() || null]),
        ),
      };
      if (
        (event.price &&
          (!Number.isFinite(event.price.amount) || event.price.amount < 0)) ||
        [event.starts_at, event.ends_at].some(
          (v) =>
            v && (!v.endsWith("+05:00") || !Number.isFinite(Date.parse(v))),
        )
      ) {
        note(UyDosh.t("mini.CheckPriceAndDatesUseTimeZone0500"));
        return;
      }
      mutate(
        `/drafts/${d.id}/review`,
        {
          expected_revision: d.revision,
          decision: decision.value,
          reason: why.value.trim(),
          event,
        },
        "PATCH",
      );
    });
    panel.append(
      button(UyDosh.t("mini.FindPotentialDuplicates"), async () => {
        const result = await read(() => api(`/drafts/${d.id}/duplicates`));
        if (!result || !panel.isConnected) return;
        const matches = R.node("section");
        panel.append(matches);
        matches.append(R.node("h3", UyDosh.t("mini.PotentialDuplicates")));
        if (!result.candidates.length)
          matches.append(R.node("p", UyDosh.t("mini.NoMatches")));
        if (result.truncated)
          matches.append(R.node("p", UyDosh.t("mini.ShowingOnlySomeMatches")));
        for (const c of result.candidates) {
          const f = R.node("form", null, "radar-form");
          f.append(
            R.node(
              "p",
              `#${c.id}: ${c.event.title} · ${c.event.starts_at} · ${c.event.venue}`,
            ),
          );
          matches.append(f);
          if (c.mergeable) {
            const r = reason(f);
            submit(f, UyDosh.t("mini.LinkAsDuplicate") + c.id, () =>
              mutate(
                `/drafts/${d.id}/review`,
                {
                  expected_revision: d.revision,
                  decision: "duplicate",
                  duplicate_of: c.id,
                  target_expected_revision: c.revision,
                  reason: r.value.trim(),
                },
                "PATCH",
              ),
            );
          } else
            f.append(
              R.node(
                "p",
                `${UyDosh.t("mini.CannotLink")} ` + (c.reasons || []).join(", "),
              ),
            );
        }
      }),
    );
    if (d.status === "accepted" && d.verification.canAccept) {
      const f = R.node("form", null, "radar-form");
      panel.append(
        R.node("h3", UyDosh.t("mini.FirstPublication")),
        R.node(
          "p",
          UyDosh.t("mini.TheSavedVersionWillBePublishedSaveChan"),
        ),
        f,
      );
      const r = reason(f);
      submit(f, UyDosh.t("mini.PublishSavedDraft"), () =>
        mutate(`/drafts/${d.id}/publish`, {
          expected_draft_revision: d.revision,
          expected_event_revision: 0,
          reason: r.value.trim(),
        }),
      );
    }
    audit(panel, d.history);
  }
  async function publicationEditor(id, cached) {
    const detail = cached || await read(() => api(`/events/${encodeURIComponent(id)}`));
    if (!detail) return;
    refreshEditor = () => publicationEditor(id, detail);
    const e = detail.event;
    const panel = editor(e.event.title);
    panel.append(
      R.node(
        "p",
        `${statuses()[e.status]} · ${e.visible ? UyDosh.t("mini.VisibleToUsers") : UyDosh.t("mini.HiddenFromUsers")} · ${UyDosh.t("mini.revision")} ${e.revision}`,
      ),
      button(UyDosh.t("mini.OpenDraft"), () => draftEditor(e.draft_id)),
    );
    const withdraw = R.node("form", null, "radar-form");
    panel.append(withdraw);
    const why = reason(withdraw);
    submit(withdraw, UyDosh.t("mini.Withdraw"), () =>
      mutate(`/events/${e.id}/withdraw`, {
        expected_revision: e.revision,
        reason: why.value.trim(),
      }),
    );
    panel.append(
      button(UyDosh.t("mini.PrepareUpdate"), async () => {
        const d = await read(() => api(`/drafts/${e.draft_id}`));
        if (!d || !panel.isConnected) return;
        const f = R.node("form", null, "radar-form");
        panel.append(f);
        f.append(R.card({ ...d.event, id: e.id }, true));
        if (d.status !== "accepted" || !d.verification.canAccept) {
          f.append(R.node("p", UyDosh.t("mini.AcceptTheLatestDraftFirst")));
          return;
        }
        const r = reason(f);
        submit(f, UyDosh.t("mini.PublishThisVersion"), () =>
          mutate(`/drafts/${d.id}/publish`, {
            expected_draft_revision: d.revision,
            expected_event_revision: e.revision,
            reason: r.value.trim(),
          }),
        );
      }),
    );
    audit(panel, detail.history);
  }
  async function load() {
    if (busy) return;
    const ticket = ++generation;
    $("radar-parse-all-wrap").hidden = section !== "sources";
    R.loading($("radar-status"));
    $("radar-list").replaceChildren();
    $("radar-editor").replaceChildren();
    $("radar-prev").disabled = true;
    $("radar-next").disabled = true;
    document
      .querySelectorAll("[data-section]")
      .forEach((b) =>
        b.setAttribute("aria-current", String(b.dataset.section === section)),
      );
    $("draft-filter-label").hidden = section !== "drafts";
    try {
      const result = await api("/" + section, {
        params: {
          limit: 20,
          offset,
          ...(section === "drafts" ? { status: $("draft-filter").value } : {}),
        },
      });
      if (ticket !== generation) return;
      const rows = result[section];
      if (section === "sources") sourceRows = rows;
      for (const row of rows) {
        const card = R.node("article", null, "radar-card");
        card.append(
          R.node(
            "h2",
            section === "sources" ? "@" + row.handle : row.event.title,
          ),
        );
        card.append(
          R.node(
            "p",
            section === "sources"
              ? `${R.category(row.category)} · ${row.enabled ? UyDosh.t("mini.Enabled") : UyDosh.t("mini.Disabled")} · ${statuses()[row.collection_permission]}`
              : `#${row.id} · ${statuses()[row.status]}${section === "events" ? " · " + (row.visible ? UyDosh.t("mini.Visible") : UyDosh.t("mini.Hidden")) : ""}`,
          ),
        );
        const actions = R.node("div", null, "radar-actions");
        actions.append(
          button(UyDosh.t("mini.Open"), () =>
            section === "sources"
              ? sourceEditor(row)
              : section === "drafts"
                ? draftEditor(row.id)
                : publicationEditor(row.id),
          ),
        );
        if (section === "sources") {
          actions.append(button(`${UyDosh.t("mini.Fetch")} ${postsLabel(PARSE_LIMIT)}`, () => parseSource(row)));
        }
        card.append(actions);
        $("radar-list").append(card);
      }
      note(rows.length ? "" : UyDosh.t("mini.NoEntriesYet"));
      $("radar-page").textContent = String(offset / 20 + 1);
      $("radar-prev").disabled = offset === 0;
      $("radar-next").disabled = rows.length < 20;
    } catch (e) {
      if (ticket === generation) note(R.error(e));
    }
  }
  document.querySelectorAll("[data-section]").forEach((b) =>
    b.addEventListener("click", () => {
      if (busy) return;
      section = b.dataset.section;
      offset = 0;
      load();
    }),
  );
  $("draft-filter").addEventListener("change", () => {
    if (busy) return;
    offset = 0;
    load();
  });
  $("radar-parse-all").addEventListener("click", parseAllSources);
  $("radar-prev").addEventListener("click", () => {
    if (busy) return;
    offset = Math.max(0, offset - 20);
    load();
  });
  $("radar-next").addEventListener("click", () => {
    if (busy) return;
    offset += 20;
    load();
  });
  (async () => {
    try {
      UyDosh.initTelegramMiniApp?.();
      if (!(await UyDosh.ensureTelegramMiniAppSession()) || !UyDosh.isAdmin()) {
        note(UyDosh.t("mini.AdminsOnlyOpenTheMiniAppInTelegram"));
        return;
      }
      document.addEventListener("uydosh:langchange", async () => {
        if (busy) return;
        const panel = $("radar-editor");
        const restore = panel.childElementCount && refreshEditor;
        const fields = () => Array.from(panel.querySelectorAll("textarea, select, input"));
        const values = fields().map(el => [el.value, el.checked]);
        await load();
        if (!restore || panel.childElementCount) return;
        await restore();
        fields().forEach((el, i) => {
          if (!values[i]) return;
          el.value = values[i][0];
          if (el.type === "checkbox") el.checked = values[i][1];
        });
      });
      $("radar-admin").hidden = false;
      await load();
    } catch (e) {
      note(R.error(e));
    }
  })();
})();
