// Similar searches, geographic price benchmarks, and shared group shortlists.
(function () {
  const D = window.UyDoshDiscovery;
  const e = value => UyDosh.escapeHtml(String(value ?? ''));
  const t = (key, values = {}) => {
    let text = UyDosh.t(`discovery.${key}`);
    for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value));
    return text;
  };
  const money = value => UyDosh.formatPrice({ price: Math.round(value) }, UyDosh.getLang());
  const range = value => value.min === value.max ? money(value.max) : `${money(value.min)}–${money(value.max)}`;
  const detailUrl = (id, group, back) => {
    const params = new URLSearchParams({ id: String(id), mini: '1' });
    if (group) params.set('group', group);
    if (back) params.set('back', back);
    return `/listing.html?${params}`;
  };
  function budgetHtml(group, housing, { showStatus = true } = {}) {
    if (housing?.price_status && housing.price_status !== 'priced') {
      return `<p class="discovery-note">${e(UyDosh.formatPrice(housing, UyDosh.getLang()))}</p>`;
    }
    if (housing?.budget_options?.rates) {
      return UyDosh.budgetLabels(housing, UyDosh.getLang()).map(label => `<p class="discovery-note">${e(label)}</p>`).join('');
    }
    const result = D.budget(group, housing);
    if (housing?.price_basis === 'per_room' || housing?.price_basis === 'unspecified') {
      const key = housing.price_basis === 'per_room' ? 'roomQuote' : 'unclearQuote';
      return `<p class="discovery-note">${e(t(key))}</p>`;
    }
    if (!result) return `<p class="discovery-note">${e(t('budgetUnknown'))}</p>`;
    const shareAmount = `<strong class="discovery-share-amount">${e(range(result.share))}</strong>`;
    const countHtml = `<strong class="discovery-budget-count">${e(result.size)}</strong>`;
    const share = e(t(result.personal ? 'personalRent' : 'share', { amount: '\u0001', count: '\u0002' }))
      .replace('\u0001', shareAmount)
      .replace('\u0002', countHtml);
    const over = result.fit === 'above'
      ? { min: result.share.min - result.perPerson.max, max: result.share.max - result.perPerson.max }
      : null;
    const overHtml = over && over.max > 0
      ? `<span>${e(t('overBudget', { amount: '\u0001' })).replace('\u0001', `<strong class="discovery-over-amount">${e(range(over))}</strong>`)}</span>`
      : '';
    return `<div class="discovery-budget">
      ${showStatus ? `<strong class="budget-${result.fit}">${e(t(result.fit))}</strong>` : ''}
      <span>${share}</span>
      <span>${e(t(result.personal ? 'personalBudget' : 'combined', {
        amount: range(result.personal ? result.perPerson : result.total),
      }))}</span>
      ${overHtml}
    </div>`;
  }
  function areaPricesHtml(listing, similarHref = '') {
    if (listing.budget_options || Number(listing.listing_type_id) === 1 || D.typeCode(listing) === 'group_forming') return '';
    const comparable = Number(listing.listing_type_id) === 5 && !listing.private_room
      && !listing.housing_status && listing.price_basis === 'total'
      && listing.price_status === 'priced' && !listing.price_is_estimate;
    const stats = listing.area_price_stats;
    const rows = [];
    for (const key of ['subway_station', 'location']) {
      const value = stats?.[key];
      if (value?.listing_type_id !== 5 || !(Number(value?.mean) > 0 && Number(value.sample_count) >= 3)) continue;
      // Older servers don't expose the fallback scope. Label those conservatively.
      const scope = value.scope_type;
      const label = scope === 'subway_station' ? t('station')
        : scope === 'subway_line' ? t('metroLine')
        : scope === 'location' || key === 'location' ? t('district') : t('metroArea');
      const name = scope === 'subway_station' && Number(value.scope_id) === Number(listing.subway_station?.id)
        ? UyDosh.localized(listing.subway_station, UyDosh.getLang())
        : scope === 'location' && Number(value.scope_id) === Number(listing.location?.id)
          ? UyDosh.localized(listing.location, UyDosh.getLang()) : '';
      const price = Number(listing.price);
      const difference = comparable && price > 0 ? Math.round((price / Number(value.mean) - 1) * 100) : null;
      const tone = difference == null ? '' : difference > 0 ? 'above' : difference < 0 ? 'below' : 'even';
      const scopeKind = scope === 'location' || (key === 'location' && scope !== 'subway_station' && scope !== 'subway_line')
        ? 'district' : 'metro';
      const amount = `<strong class="discovery-price-amount">${e(money(Number(value.mean)))}</strong>`;
      const mean = e(t('mean', { amount: '\u0001' })).replace('\u0001', amount);
      const comparison = tone === 'above' || tone === 'below'
        ? e(t(tone === 'above' ? 'aboveMean' : 'belowMean', { percent: '\u0001' }))
          .replace('\u0001', `<strong>${Math.abs(difference)}</strong>`)
        : tone === 'even' ? e(t('atMean')) : '';
      rows.push(`<div class="discovery-price-row is-${scopeKind}${tone ? ` is-${tone}` : ''}">
        <strong>${e(label)}${name ? ` · ${e(name)}` : ''}</strong>
        <span>${mean}</span>
        <small>${e(t('sample', { count: value.sample_count }))}</small>
        ${comparison ? `<span class="discovery-price-compare is-${tone}">${comparison}</span>` : ''}
      </div>`);
    }
    const similar = similarHref
      ? `<a class="btn discovery-similar" href="${e(similarHref)}">${e(t('similar'))} →</a>`
      : '';
    return `<section class="map-section map-section-static discovery-section">
      <h2>${e(t('areaPrices'))}</h2>
      ${rows.length ? rows.join('') : `<p class="discovery-note">${e(t('noStats'))}</p>`}
      ${similar}
    </section>`;
  }
  /** "Вариант: 2 / 7": the visible card, not the shortlist size alone. */
  function shortlistHeading(index, itemCount, total) {
    const shownTotal = Number.isInteger(total) && total >= itemCount ? total : itemCount;
    if (!Number.isInteger(shownTotal) || shownTotal < 1) return '';
    if (itemCount < 1) return shownTotal > 1 ? `: 1 / ${shownTotal}` : ': 1';
    const current = Math.min(Math.max(index, 0), itemCount - 1) + 1;
    return shownTotal > 1 ? `: ${current} / ${shownTotal}` : `: ${current}`;
  }
  function isSaveableHousing(listing) {
    const code = D.typeCode(listing);
    const typeId = Number(listing.listing_type_id ?? listing.listing_type?.id);
    return code === 'roommate_needed' || code === 'apartment_rent' || typeId === 2 || typeId === 5;
  }
  function html(listing) {
    const shortlistCount = listing.group_context?.group_shortlist_count;
    const group = D.positiveId(new URLSearchParams(location.search).get('group'));
    const isGroup = D.typeCode(listing) === 'group_forming' || Number(listing.listing_type_id) === 3 || listing.group_context?.is_group_forming;
    return `${isGroup ? '' : areaPricesHtml(listing, D.searchUrl(listing, { group }))}
    ${isGroup && D.canShortlist(listing) ? `<section class="map-section map-section-static discovery-section" id="group-shortlist">
      <div class="discovery-shortlist-head">
        <h2>${e(t('shortlist'))}<span data-shortlist-count>${shortlistHeading(0, Number.isInteger(shortlistCount) && shortlistCount > 0 ? 1 : 0, shortlistCount)}</span></h2>
        <span class="discovery-unrated-badge" data-shortlist-unrated hidden></span>
      </div>
      <a class="btn primary" data-group-housing-search href="${e(D.searchUrl(listing, { group: listing.id, housing: true }))}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false" style="flex-shrink:0"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>${e(t('findHousingShort'))}</a>
      <div data-shortlist-details><div data-shortlist-body></div></div>
    </section>` : ''}
    `;
  }
  function saveSectionHtml(listing) {
    if (!isSaveableHousing(listing)) return '';
    const group = D.positiveId(new URLSearchParams(location.search).get('group'));
    return `<section class="map-section map-section-static discovery-section" data-group-save${group ? ` data-explicit-group="${group}"` : ''}>
      <div data-group-save-identity></div>
      <h2 data-group-save-title hidden></h2><div data-group-save-body role="status">${UyDosh.loadingMarkup(t('loading'))}</div>
    </section>`;
  }
  function errorText(error) {
    return t(error?.status === 401 ? 'auth' : error?.status === 403 ? 'forbidden' : 'error');
  }
  function savedByHtml(user) {
    if (!user?.name) return '';
    const initials = String(user.name).trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0] || '').join('').toUpperCase();
    const avatar = `<span class="discovery-saver-avatar" aria-hidden="true"><span>${e(initials)}</span>${user.avatar_url ? `<img src="${e(UyDosh.photoUrl(user.avatar_url))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove();" />` : ''}</span>`;
    const gender = Number(user.gender);
    const verbKey = UyDosh.getLang() !== 'ru' ? 'savedBy'
      : gender === 2 ? 'savedByFemale'
      : gender === 1 ? 'savedByMale'
      : 'savedBy';
    const label = t(verbKey, { name: '' }).trim();
    return `<small class="discovery-saved-by">${avatar}<span class="discovery-saver-person"><span>${e(label)}</span><span class="discovery-saver-name">${e(user.name)}</span></span></small>`;
  }
  function groupSavePeople(group, members) {
    const landlordId = Number(group?.group_context?.group_progress?.active_landlord_user_id);
    const ownerId = Number(group?.user_id ?? group?.user?.id);
    const rows = (Array.isArray(members) ? members : []).filter(member =>
      member && member.role !== 'landlord_guest' && !(landlordId > 0 && Number(member.user_id) === landlordId));
    rows.sort((a, b) => {
      if (Number(a.user_id) === ownerId) return -1;
      if (Number(b.user_id) === ownerId) return 1;
      return 0;
    });
    return rows;
  }
  function groupSaveAvatarHtml(person, index, total) {
    const name = String(person?.name || '').trim();
    const initial = Array.from(name)[0] || '';
    const url = person?.avatar_url ? UyDosh.photoUrl(person.avatar_url) : '';
    const inner = url
      ? `<img src="${e(url)}" alt="" referrerpolicy="no-referrer" onerror="this.remove();" />`
      : (initial ? e(initial.toUpperCase()) : (UyDosh.iconChrome?.('person') || ''));
    return `<span class="group-avatar-stack-item" style="z-index:${total - index}" title="${e(name)}" aria-hidden="true">${inner}</span>`;
  }
  function groupSaveAvatarStackHtml(people) {
    const rows = Array.isArray(people) ? people : [];
    if (!rows.length) {
      const icon = UyDosh.iconChrome?.('users') || '';
      return icon ? `<span class="group-avatar-stack discovery-group-avatars" aria-hidden="true"><span class="group-avatar-stack-item">${icon}</span></span>` : '';
    }
    const maxShown = rows.length > 4 ? 3 : rows.length;
    const shown = rows.slice(0, maxShown);
    const extra = rows.length - shown.length;
    const total = shown.length + (extra > 0 ? 1 : 0);
    return `<span class="group-avatar-stack discovery-group-avatars" aria-hidden="true">${shown.map((person, index) => groupSaveAvatarHtml(person, index, total)).join('')}${extra > 0 ? `<span class="group-avatar-stack-item group-avatar-stack-more" style="z-index:0">+${extra}</span>` : ''}</span>`;
  }
  function groupSaveHref(groupId, housingListing) {
    const back = typeof UyDosh.listingPageUrl === 'function'
      ? UyDosh.listingPageUrl(housingListing.id)
      : detailUrl(housingListing.id);
    return typeof UyDosh.listingPageUrl === 'function'
      ? UyDosh.listingPageUrl(groupId, { backTo: back })
      : detailUrl(groupId, null, back);
  }
  function groupIdentityHtml(group, people, housingListing) {
    if (!group?.id) return '';
    const lang = UyDosh.getLang();
    const title = String(group.title || '').trim() || UyDosh.t('detail.group.title');
    const count = people.length || Number(group.group_context?.group_member_count) || 0;
    const target = Number(group.group_context?.group_size_target ?? group.group_size_target) || 0;
    const spots = target > 0 && count > 0
      ? UyDosh.t('detail.group.spots').replace('{count}', String(count)).replace('{target}', String(target))
      : (count > 0 ? `${UyDosh.t('account.participants')} · ${count}` : '');
    const location = typeof UyDosh.listingLocationLabel === 'function'
      ? String(UyDosh.listingLocationLabel(group, lang) || '').trim()
      : '';
    const price = UyDosh.formatPrice(group, lang);
    const suffix = price ? UyDosh.priceSuffixText(group, lang, 'card.perPerson') : '';
    const meta = [spots, location, price ? `${price}${suffix ? ` ${suffix}` : ''}` : ''].filter(Boolean).join(' · ');
    const href = groupSaveHref(group.id, housingListing);
    const chevron = UyDosh.iconChrome?.('chevronRight') || '';
    return `<a class="discovery-group-id" href="${e(href)}" aria-label="${e(t('openGroup', { title }))}">
      ${groupSaveAvatarStackHtml(people)}
      <span class="discovery-group-id-text">
        <strong class="discovery-group-id-title">${e(title)}</strong>
        ${meta ? `<span class="discovery-group-id-meta">${e(meta)}</span>` : ''}
      </span>
      ${chevron ? `<span class="discovery-group-id-go" aria-hidden="true">${chevron}</span>` : ''}
    </a>`;
  }
  async function bindSave(listing, section) {
    const body = section.querySelector('[data-group-save-body]');
    let groupId = D.positiveId(section.dataset.explicitGroup);
    if (!groupId) {
      try {
        if (!await UyDosh.ensureTelegramMiniAppSession()) {
          section.remove();
          return;
        }
        const mine = await UyDosh.fetchMyShortlistGroup();
        groupId = D.positiveId(mine?.groupListingId);
      } catch {
        section.remove();
        return;
      }
    }
    if (!groupId) {
      section.remove();
      return;
    }
    let busy = false, group, saved, ratingItem = null, members = [];
    async function loadRatingItem({ fresh = false } = {}) {
      ratingItem = null;
      if (!saved) return;
      for (let page = 1; page <= 5; page += 1) {
        const result = await UyDosh.fetchGroupShortlist(groupId, page, { limit: 50, fresh });
        const rows = Array.isArray(result?.data) ? result.data : [];
        const found = rows.find(row => Number(row.listing_id) === Number(listing.id));
        if (found) {
          ratingItem = found;
          return;
        }
        if (page >= (Number(result?.totalPages) || 1)) return;
      }
    }
    function showVoteStars() {
      return Boolean(saved && ratingItem && currentUserRating(ratingItem)?.stars == null);
    }
    function paint(message = '') {
      if (!section.isConnected) return;
      const identity = section.querySelector('[data-group-save-identity]');
      if (identity) identity.innerHTML = groupIdentityHtml(group, members, listing);
      const heading = section.querySelector('[data-group-save-title]');
      if (heading) {
        const title = message || (saved ? t('saved') : '');
        heading.hidden = !title;
        heading.textContent = title;
      }
      const vote = showVoteStars()
        ? `<div class="discovery-vote-prompt"><span>${e(t('rating.vote'))}</span>${starButtons(0, { interactive: true, listingId: listing.id })}</div>`
        : '';
      body.innerHTML = `${budgetHtml(group, listing)}
        ${vote}
        <button type="button" class="btn ${saved ? 'discovery-shortlist-remove' : 'primary'}" data-save-toggle ${busy ? 'disabled' : ''} aria-pressed="${Boolean(saved)}">${saved ? `<span aria-hidden="true">${UyDosh.iconTrash()}</span>` : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="flex-shrink:0"><path d="M6 3h12v18l-6-4-6 4V3Z"/></svg>`}${e(t(saved ? 'remove' : 'saveForGroup'))}</button>`;
      body.querySelector('[data-save-toggle]').addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        paint();
        try {
          const result = await UyDosh.toggleGroupShortlist(groupId, listing.id);
          saved = result.isShortlisted === true;
          busy = false;
          try { await loadRatingItem({ fresh: true }); } catch { ratingItem = null; }
          paint(t(saved ? 'saved' : 'removed'));
        } catch (error) {
          busy = false;
          // A toggle can succeed even when its response is lost. Re-read before
          // offering another toggle, so a retry cannot silently undo a save.
          body.innerHTML = `<p role="status">${e(errorText(error))}</p><button class="btn" data-save-retry>${e(t('retry'))}</button>`;
          body.querySelector('[data-save-retry]').onclick = () => bindSave(listing, section);
        }
      });
      for (const button of body.querySelectorAll('.discovery-vote-prompt [data-rate-open]')) {
        button.addEventListener('click', () => {
          if (busy || !ratingItem) return;
          openRatingDialog(ratingItem, Number(button.dataset.stars) || 0, async input => {
            const result = await UyDosh.rateGroupShortlist(groupId, listing.id, input);
            if (result?.rating) ratingItem.rating = result.rating;
            paint();
            return result;
          });
        });
      }
    }
    try {
      if (!await UyDosh.ensureTelegramMiniAppSession()) throw { status: 401 };
      const [fetchedGroup, memberRows] = await Promise.all([
        UyDosh.fetchListing(groupId),
        UyDosh.fetchListingGroupMembers(groupId).catch(() => []),
      ]);
      group = fetchedGroup;
      if (!D.canShortlist(group)) throw { status: 403 };
      members = groupSavePeople(group, memberRows);
      const result = await UyDosh.checkGroupShortlist(groupId, listing.id);
      saved = result.isShortlisted === true;
      try { await loadRatingItem(); } catch { ratingItem = null; }
      paint();
    } catch (error) {
      if (!section.isConnected) return;
      body.innerHTML = `<p>${e(errorText(error))}</p><button class="btn" data-save-retry>${e(t('retry'))}</button>`;
      body.querySelector('[data-save-retry]').onclick = () => bindSave(listing, section);
    }
  }
  let shortlistGroupId = 0;
  let refreshShortlist = () => {};
  const RATING_CATEGORIES = [
    ['price', '#34C759'],
    ['location', '#2F80ED'],
    ['condition', '#8E5CF7'],
    ['landlord', '#EB5757'],
  ];
  const RATING_REASONS = ['expensive', 'far', 'badCondition', 'owner', 'space', 'neighborhood'];
  const RATING_REASON_CODES = {
    expensive: 'too_expensive',
    far: 'too_far',
    badCondition: 'bad_condition',
    owner: 'owner_doubts',
    space: 'not_enough_space',
    neighborhood: 'bad_neighborhood',
  };
  function starSvg() {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6 14.7 9l6.7.6-5.1 4.4 1.6 6.6L12 17.2 6.1 20.6 7.7 14 2.6 9.6 9.3 9 12 2.6z"/></svg>`;
  }
  function starButtons(value, { interactive = false, listingId = 0 } = {}) {
    return `<span class="shortlist-stars">${[1, 2, 3, 4, 5].map(star => {
      const filled = Number(value) >= star;
      const label = t('rating.star', { n: star });
      return interactive
        ? `<button type="button" class="shortlist-star${filled ? ' is-on' : ''}" data-rate-open="${listingId}" data-stars="${star}" aria-label="${e(label)}">${starSvg()}</button>`
        : `<span class="shortlist-star${filled ? ' is-on' : ''}" data-stars="${star}" aria-hidden="true">${starSvg()}</span>`;
    }).join('')}</span>`;
  }
  function ratingLabel(stars) {
    if (stars >= 5) return t('rating.excellent');
    if (stars >= 4) return t('rating.good');
    if (stars >= 3) return t('rating.normal');
    if (stars > 0) return t('rating.bad');
    return '';
  }
  function currentUserRating(item) {
    const me = Number(UyDosh.getSessionUserId());
    return (item.rating?.participants || []).find(person => Number(person.user_id) === me) || null;
  }
  const CYRILLIC_NAME_KEY = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
    и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
    с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh',
    ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
  };
  function nameKey(value) {
    const text = String(value).toLowerCase().normalize('NFC').replace(/['’ʼ`]/g, '');
    let latin = '';
    for (const ch of text) {
      let piece = CYRILLIC_NAME_KEY[ch];
      if (piece == null) piece = ch.normalize('NFD').replace(/\p{M}/gu, '');
      if ((piece === 'yu' || piece === 'ya' || piece === 'yo') && latin.endsWith('y')) piece = piece.slice(1);
      latin += piece;
    }
    return latin.replace(/x/g, 'ks').replace(/[^a-z]/g, '');
  }
  function participantNameKeys(participants) {
    const keys = new Set();
    for (const person of participants || []) {
      const name = String(person?.name || '').trim();
      if (!name) continue;
      const full = nameKey(name);
      if (full.length >= 3) keys.add(full);
      for (const part of name.split(/[\s-]+/)) {
        const key = nameKey(part);
        if (key.length >= 3) keys.add(key);
      }
    }
    return keys;
  }
  function emphasizeNames(text, keys) {
    if (!keys.size) return e(text);
    const words = [...text.matchAll(/\p{L}+(?:['’ʼ`-]\p{L}+)*/gu)];
    let html = '';
    let offset = 0;
    for (let i = 0; i < words.length; i++) {
      const max = Math.min(4, words.length - i);
      for (let len = max; len >= 1; len--) {
        const last = words[i + len - 1];
        let joined = true;
        for (let k = i + 1; k < i + len; k++) {
          const gap = text.slice(words[k - 1].index + words[k - 1][0].length, words[k].index);
          if (!/^[\s-]+$/u.test(gap)) {
            joined = false;
            break;
          }
        }
        if (!joined) continue;
        const slice = text.slice(words[i].index, last.index + last[0].length);
        if (!keys.has(nameKey(slice))) continue;
        html += e(text.slice(offset, words[i].index)) + `<strong>${e(slice)}</strong>`;
        offset = last.index + last[0].length;
        i += len - 1;
        break;
      }
    }
    return html + e(text.slice(offset));
  }
  function ratingSummaryHtml(summary, participants) {
    const keys = participantNameKeys(participants);
    return String(summary).split(/(\*\*[^*]+\*\*)/g).map(part => {
      const marked = /^\*\*([^*]+)\*\*$/.exec(part);
      return marked ? `<strong>${e(marked[1])}</strong>` : emphasizeNames(part, keys);
    }).join('');
  }

  function summaryHtml(item) {
    const rating = item.rating || {};
    const summary = rating.summary_language === UyDosh.getLang() && typeof rating.summary === 'string'
      ? rating.summary.trim() : '';
    return summary ? `<p class="shortlist-rating-summary"><strong>${e(t('rating.summary'))}</strong> ${ratingSummaryHtml(summary, rating.participants)}</p>` : '';
  }

  function ratingHtml(item) {
    const rating = item.rating || {};
    const count = Number(rating.count) || 0;
    const average = Number(rating.average);
    const hasRating = count > 0 && Number.isFinite(average);
    const me = Number(UyDosh.getSessionUserId());
    const mine = currentUserRating(item);
    const others = (rating.participants || []).filter(person => Number(person.user_id) !== me);
    const ordered = mine ? [mine, ...others] : (rating.participants || []);
    const unratedOthers = others.filter(person => person.stars == null);
    const askAllCooling = unratedOthers.length > 0 && unratedOthers.every(person => person.asked_at);
    const chips = ordered.map(person => {
      const isMe = Number(person.user_id) === me;
      const name = isMe ? t('rating.you') : (person.name || '');
      const stars = starButtons(person.stars);
      const canAsk = !isMe && person.stars == null;
      const asked = Boolean(person.asked_at);
      const ask = canAsk
        ? `<button type="button" class="shortlist-rating-ask" data-ask-rate="${Number(item.listing_id)}" data-ask-user="${Number(person.user_id)}" ${asked ? 'disabled' : ''}>${e(t(asked ? 'rating.asked' : 'rating.ask'))}</button>`
        : '';
      const initial = Array.from(String(person.name || name).trim())[0] || '?';
      const avatar = `<span class="shortlist-rating-avatar" aria-hidden="true"><span>${e(initial.toUpperCase())}</span>${person.avatar_url ? `<img src="${e(UyDosh.photoUrl(person.avatar_url))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
      const voteTitle = isMe && person.stars == null ? `<span class="shortlist-rating-vote-title">${e(t('rating.vote'))}</span>` : '';
      const inner = `${avatar}<span class="shortlist-rating-person">${e(name)}</span><span class="shortlist-rating-chip-side"><span class="shortlist-rating-score">${voteTitle}${stars}</span>${ask}</span>`;
      return isMe
        ? `<button type="button" class="shortlist-rating-chip" data-rate-open="${Number(item.listing_id)}" data-stars="${Number(person.stars) || 0}">${inner}</button>`
        : person.stars != null
          ? `<button type="button" class="shortlist-rating-chip" data-rate-view="${Number(item.listing_id)}" data-rate-user="${Number(person.user_id)}">${inner}</button>`
          : `<span class="shortlist-rating-chip">${inner}</span>`;
    }).join('');
    const askAll = unratedOthers.length
      ? `<button type="button" class="btn shortlist-rating-ask-all" data-ask-rate="${Number(item.listing_id)}" ${askAllCooling ? 'disabled' : ''}>${e(t(askAllCooling ? 'rating.asked' : 'rating.askAll'))}</button>`
      : '';
    return `<section class="shortlist-rating">
      <p class="shortlist-rating-head">${e(t('rating.group'))} · ${hasRating ? `<span class="shortlist-star is-on">${starSvg()}</span> ${e(average.toFixed(1))} · ${e(t('rating.count', { count }))}` : e(t('rating.none'))}</p>
      ${askAll}
      ${chips ? `<div class="shortlist-rating-chips">${chips}</div>` : ''}
      <div data-rating-summary="${Number(item.listing_id)}" style="display:contents">${summaryHtml(item)}</div>
    </section>`;
  }
  function openRatingDialog(item, initialStars, saveRating = null, participant = null) {
    const readOnly = participant != null;
    const mine = participant || currentUserRating(item);
    const categories = Object.fromEntries(RATING_CATEGORIES.map(([code]) => {
      const saved = Number(mine?.category_ratings?.[code]);
      return [code, saved >= 1 && saved <= 5 ? saved : 0];
    }));
    const reasons = new Set(Array.isArray(mine?.reasons) ? mine.reasons : []);
    let selected = Math.min(5, Math.max(0, Number(initialStars) || Number(mine?.stars) || 0));
    const overlay = document.createElement('div');
    overlay.className = 'shortlist-rating-dialog';
    function average() {
      const picked = Object.values(categories).filter(value => value > 0);
      if (!picked.length) return null;
      return Math.min(5, Math.max(1, Math.round(picked.reduce((sum, value) => sum + value, 0) / picked.length)));
    }
    function paintStars(root, value) {
      for (const button of root.querySelectorAll('[data-star]')) {
        button.classList.toggle('is-on', Number(button.dataset.star) <= value);
      }
    }
    overlay.innerHTML = `<div class="shortlist-rating-sheet" role="dialog" aria-modal="true" aria-labelledby="shortlist-rating-title">
      <div class="shortlist-rating-sheet-head">
        <div>
          <h2 id="shortlist-rating-title">${e(readOnly ? mine.name || t('rating.group') : t('rating.title'))}</h2>
          <p>${e(t(readOnly ? 'rating.readOnly' : 'rating.subtitle'))}</p>${readOnly ? starButtons(mine.stars) : ''}
        </div>
        <button type="button" class="shortlist-rating-close" data-rating-close aria-label="${e(t('rating.close'))}">×</button>
      </div>
      ${RATING_CATEGORIES.map(([code, color]) => `<section class="shortlist-rating-category" style="--rating-accent:${color}">
        <div><strong>${e(t(`rating.${code}`))}</strong><span>${e(t(`rating.${code}Hint`))}</span></div>
        <div class="shortlist-rating-category-score">
          <span data-rating-label="${code}">${e(ratingLabel(categories[code]))}</span>
          <span class="shortlist-stars" data-category="${code}">${[1, 2, 3, 4, 5].map(star => `<button type="button" class="shortlist-star${categories[code] >= star ? ' is-on' : ''}" data-haptic="selection" data-star="${star}" ${readOnly ? 'disabled' : ''} aria-label="${e(t('rating.star', { n: star }))}">${starSvg()}</button>`).join('')}</span>
        </div>
      </section>`).join('')}
      <p class="shortlist-rating-reasons-title">${e(t('rating.reasons'))} <span>(${e(t('rating.optional'))})</span></p>
      <div class="shortlist-rating-reasons">${RATING_REASONS.map(key => {
        const code = RATING_REASON_CODES[key];
        return `<button type="button" class="shortlist-rating-reason${reasons.has(code) ? ' is-on' : ''}" data-haptic="selection" data-reason="${code}" ${readOnly ? 'disabled' : ''}>${e(t(`rating.${key}`))}</button>`;
      }).join('')}</div>
      <p class="shortlist-rating-error" data-rating-error hidden></p>
      ${readOnly ? '' : `<button type="button" class="btn primary shortlist-rating-submit" data-rating-submit ${selected >= 1 ? '' : 'disabled'}>${e(t('rating.submit'))}</button>`}
    </div>`;
    const lockedScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    document.documentElement.classList.add('shortlist-rating-open');
    document.body.style.position = 'fixed';
    document.body.style.top = `-${lockedScrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
    function close() {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('shortlist-rating-open');
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      document.body.style.width = '';
      window.scrollTo(0, lockedScrollY);
    }
    function onKey(event) { if (event.key === 'Escape') close(); }
    overlay.addEventListener('click', async event => {
      if (event.target === overlay || event.target.closest('[data-rating-close]')) { close(); return; }
      if (readOnly) return;
      const star = event.target.closest('[data-star]');
      if (star) {
        const row = star.closest('[data-category]');
        const code = row?.dataset.category;
        if (!code) return;
        categories[code] = Number(star.dataset.star);
        paintStars(row, categories[code]);
        row.parentElement.querySelector(`[data-rating-label="${code}"]`).textContent = ratingLabel(categories[code]);
        const next = average();
        if (next != null) selected = next;
        overlay.querySelector('[data-rating-submit]').disabled = selected < 1;
        return;
      }
      const reason = event.target.closest('[data-reason]');
      if (reason) {
        const code = reason.dataset.reason;
        if (reasons.has(code)) reasons.delete(code); else reasons.add(code);
        reason.classList.toggle('is-on', reasons.has(code));
        return;
      }
      if (!event.target.closest('[data-rating-submit]') || selected < 1) return;
      const submit = overlay.querySelector('[data-rating-submit]');
      const error = overlay.querySelector('[data-rating-error]');
      submit.disabled = true;
      error.hidden = true;
      try {
        const categoryRatings = Object.fromEntries(Object.entries(categories).filter(([, value]) => value > 0));
        const ratingInput = {
          stars: selected,
          reasons: [...reasons],
          categoryRatings,
          verdict: selected >= 5 ? 'yes' : selected >= 3 ? 'maybe' : 'no',
        };
        const result = saveRating ? await saveRating(ratingInput) : await UyDosh.rateGroupShortlist(shortlistGroupId, item.listing_id, ratingInput);
        item.rating = result?.rating || item.rating;
        close();
        if (!saveRating) refreshShortlist(t('rating.updated'));
      } catch (err) {
        submit.disabled = selected < 1;
        error.hidden = false;
        error.textContent = errorText(err);
      }
    });
    overlay.addEventListener('touchmove', event => {
      if (!event.target.closest('.shortlist-rating-sheet')) event.preventDefault();
    }, { passive: false });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
  }
  function bindShortlist(group, details) {
    shortlistGroupId = group.id;
    refreshShortlist = message => paint(message);
    const body = details.querySelector('[data-shortlist-body]');
    let loaded = false, busy = false, page = 0, pages = 1, items = [], activeIndex = 0;
    let shortlistTotal = Number.isInteger(group.group_context?.group_shortlist_count)
      ? group.group_context.group_shortlist_count
      : null;
    let context = group.group_context || {};
    let pendingInvite = context.group_progress?.pending_landlord_invite_id || null;
    let pendingListing = context.group_progress?.pending_landlord_invite_listing_id || null;
    let actionBusy = false, actionListingId = null, actionError = '';
    const discussed = new Set();
    function actionHtml(item) {
      if (!item.listing) return '';
      const progress = context.group_progress;
      const pending = item.pending_landlord_invite_id || (Number(pendingListing) === Number(item.listing_id) ? pendingInvite : null);
      const invite = context.is_owner && !pendingInvite && !items.some(i => i.pending_landlord_invite_id)
        && !progress?.active_landlord_user_id && (progress ? progress.can_invite_landlord : true);
      return `<div class="shortlist-group-actions">
        ${pending ? `<span class="shortlist-invite-pending">${e(t('invitePending'))}</span>${context.is_owner ? `<button class="btn" data-revoke-landlord="${Number(pending)}">${UyDosh.iconChrome('personMinus')}<span>${e(t('revokeInvite'))}</span></button>` : ''}` : invite ? `<button class="btn" data-invite-landlord="${Number(item.listing_id)}">${UyDosh.iconChrome('personPlus')}<span>${e(t('inviteLandlord'))}</span></button>` : ''}
        ${context.group_conversation_id ? `<button type="button" class="btn" data-discuss-housing="${Number(item.listing_id)}" ${actionBusy && actionListingId === Number(item.listing_id) ? 'aria-busy="true"' : ''}>${UyDosh.iconChrome('chatBubble')}<span>${e(t(actionBusy && actionListingId === Number(item.listing_id) ? 'loading' : 'discussHousing'))}</span></button>` : ''}
        ${actionError && actionListingId === Number(item.listing_id) ? `<span role="alert">${e(actionError)}</span>` : ''}
      </div>`;
    }
    const back = detailUrl(group.id) + '#group-shortlist';
    const language = UyDosh.getLang();
    const pendingPages = new Set();
    const current = () => details.isConnected && language === UyDosh.getLang();
    const needsSummary = row => row.rating?.count >= 2 &&
      (!row.rating.summary || row.rating.summary_language !== language);

    // The server generates missing translations asynchronously. Refresh only
    // the affected summary slots, preserving carousel position and open dialogs.
    async function refreshSummaries(pageNumber) {
      if (pendingPages.has(pageNumber)) return;
      pendingPages.add(pageNumber);
      try {
        for (const delay of [3000, 5000, 9000]) {
          await new Promise(resolve => setTimeout(resolve, delay));
          if (!current()) return;
          const waiting = items.filter(row => row.sourcePage === pageNumber && needsSummary(row));
          if (!waiting.length) return;
          const fresh = await UyDosh.fetchGroupShortlist(group.id, pageNumber, { fresh: true });
          if (!current()) return;
          for (const row of waiting) {
            const rating = fresh.data?.find(item => item.listing_id === row.listing_id)?.rating;
            if (!items.includes(row) || !needsSummary(row) || !rating?.summary ||
                rating.summary_language !== language || rating.count !== row.rating.count) continue;
            row.rating.summary = rating.summary;
            row.rating.summary_language = language;
            const slot = body.querySelector(`[data-rating-summary="${Number(row.listing_id)}"]`);
            if (slot) slot.innerHTML = summaryHtml(row);
          }
        }
      } catch (error) {
        if (!error.superseded) console.warn('Failed to refresh rating summaries', error);
      } finally {
        pendingPages.delete(pageNumber);
      }
    }
    function paint(message = '', loading = false) {
      if (!current()) return;
      for (const row of items) {
        if (row.sourcePage && needsSummary(row)) void refreshSummaries(row.sourcePage);
      }
      activeIndex = Math.min(activeIndex, Math.max(0, items.length - 1));
      body.innerHTML = `${loading ? `<p role="status" aria-label="${e(t('loading'))}" aria-busy="true"><span class="loading-spinner loading-spinner-small" aria-hidden="true"></span></p>` : `<p role="status">${e(message)}</p>`}
      ${items.length > 1 ? `<div class="shortlist-carousel-dots" role="tablist" aria-label="${e(t('shortlist'))}">${items.map((_, index) => `<button type="button" class="shortlist-carousel-dot" role="tab" data-shortlist-dot="${index}" aria-label="${index + 1} / ${items.length}" aria-current="${index === activeIndex ? 'true' : 'false'}"></button>`).join('')}</div>` : ''}
      <div class="shortlist-carousel" data-shortlist-carousel tabindex="0" aria-label="${e(t('shortlist'))}">${items.map(item => {
        const listing = item.listing;
        const title = listing ? (listing.title || `#${listing.id}`) : t('unavailable');
        const budget = listing ? D.budget(group, listing) : null;
        const photo = listing ? UyDosh.primaryPhoto(listing) : null;
        const url = listing ? detailUrl(listing.id, group.id, back) : '';
        const area = listing ? UyDosh.listingLocationLabel(listing, UyDosh.getLang()) : '';
        const price = listing ? UyDosh.formatPrice(listing, UyDosh.getLang()) : null;
        return `<article class="discovery-shortlist-item">
          ${photo ? `<a class="discovery-shortlist-photo" href="${e(url)}" aria-label="${e(title)}"><img src="${e(UyDosh.photoUrl(photo))}" alt="" loading="lazy" decoding="async" onerror="this.parentElement.remove();" /></a>` : ''}
          <div class="discovery-shortlist-content">
            ${budget ? `<div class="discovery-shortlist-status"><span class="discovery-budget-pill budget-${e(budget.fit)}">${e(t(budget.fit))}</span></div>` : ''}
            ${listing ? `<div class="discovery-shortlist-title-row">
                <a class="discovery-shortlist-title" href="${e(url)}"><strong>${e(title)}</strong></a>
                ${price ? `<div class="discovery-shortlist-price">${e(price)}<small>${e(UyDosh.priceSuffixText(listing, UyDosh.getLang()))}</small></div>` : ''}
              </div>
              ${area ? `<div class="discovery-shortlist-area"><span aria-hidden="true">${UyDosh.iconPin()}</span>${e(area)}</div>` : ''}
              <div class="discovery-shortlist-budget">${budgetHtml(group, listing, { showStatus: false })}</div>` : `<strong>${e(title)}</strong>`}
            ${ratingHtml(item)}
            ${actionHtml(item)}
            <div class="discovery-shortlist-footer">
              ${savedByHtml(item.saved_by)}
              <button class="btn discovery-shortlist-remove" type="button" data-shortlist-remove="${Number(item.listing_id)}" ${busy ? 'disabled' : ''}><span aria-hidden="true">${UyDosh.iconTrash()}</span>${e(t('removeShort'))}</button>
            </div>
          </div>
        </article>`;
      }).join('')}</div>
      ${loaded && !items.length ? `<p>${e(t('empty'))}</p>` : ''}
      ${!busy && (!loaded || page < pages) ? `<button class="btn" type="button" data-shortlist-more ${busy ? 'disabled' : ''}>${e(t(loaded ? 'more' : 'retry'))}</button>` : ''}`;
      body.querySelectorAll('[data-invite-landlord], [data-revoke-landlord], [data-discuss-housing]').forEach(button => {
        button.disabled = actionBusy;
        button.addEventListener('click', async () => {
          if (actionBusy || busy) return;
          actionBusy = true;
          actionListingId = Number(button.dataset.discussHousing || button.dataset.inviteLandlord) || null;
          actionError = '';
          paint();
          let message = '';
          try {
            if (button.dataset.discussHousing) {
              const id = Number(button.dataset.discussHousing);
              const listing = items.find(item => Number(item.listing_id) === id)?.listing;
              if (!listing) throw new Error('Missing listing');
              if (!discussed.has(id)) {
                let owner = null;
                try { owner = await UyDosh.fetchProfile(listing.user_id); } catch { /* optional author metadata */ }
                const content = '[[uydosh:listing_share]]' + JSON.stringify({
                  v: 1, listing_id: id, title: listing.title || `#${id}`, intro: t('discussIntro'),
                  location: UyDosh.listingLocationLabel(listing, UyDosh.getLang()),
                  metro: UyDosh.localized(listing.subway_station, UyDosh.getLang()),
                  price_label: UyDosh.formatPrice(listing, UyDosh.getLang()),
                  owner_user_id: listing.user_id, owner_name: owner?.name || null, owner_avatar_url: owner?.avatar_url || null,
                });
                try {
                  await UyDosh.sendConversationMessage(context.group_conversation_id, content);
                } catch (error) {
                  // The card already exists: open its chat instead of treating
                  // server-side deduplication as a failed discussion action.
                  if (error?.status !== 409 || error?.payload?.code !== 'LISTING_ALREADY_DISCUSSED') throw error;
                }
                discussed.add(id);
              }
              location.href = UyDosh.chatPageUrl(context.group_conversation_id, { backTo: back });
            } else {
              if (button.dataset.inviteLandlord) {
                const id = Number(button.dataset.inviteLandlord);
                const result = await UyDosh.inviteGroupLandlord(group.id, id);
                pendingInvite = result.invite_id || null;
                pendingListing = id;
                if (!pendingInvite && context.group_progress) context.group_progress.can_invite_landlord = false;
                message = t('inviteSent');
              } else {
                const id = Number(button.dataset.revokeLandlord);
                await UyDosh.cancelGroupLandlordInvite(group.id, id);
                items.forEach(item => { if (Number(item.pending_landlord_invite_id) === id) item.pending_landlord_invite_id = null; });
                pendingInvite = null; pendingListing = null;
                if (context.group_progress) context.group_progress.can_invite_landlord = true;
                message = t('inviteRevoked');
              }
            }
          } catch (error) {
            message = !button.dataset.discussHousing && error?.status === 409 ? t('oneLandlord') : errorText(error);
            actionError = message;
            paint(message);
            // Refresh permission flags after a conflict or an uncertain response.
            try {
              const fresh = await UyDosh.fetchListing(group.id);
              context = fresh.group_context || context;
              pendingInvite = context.group_progress?.pending_landlord_invite_id || null;
              pendingListing = context.group_progress?.pending_landlord_invite_listing_id || null;
            } catch { /* keep the original error visible */ }
          } finally { actionBusy = false; paint(message); }
        });
      });
      const carousel = body.querySelector('[data-shortlist-carousel]');
      const dots = [...body.querySelectorAll('[data-shortlist-dot]')];
      const step = () => carousel.clientWidth + 12;
      function updateControls() {
        const section = details.closest('section');
        const counter = section?.querySelector('[data-shortlist-count]');
        if (counter) counter.textContent = shortlistHeading(activeIndex, items.length, shortlistTotal);
        const voteBadge = section?.querySelector('[data-shortlist-unrated]');
        const visible = items[activeIndex];
        const needsVote = Boolean(visible?.listing && UyDosh.getSessionUserId()) && currentUserRating(visible)?.stars == null;
        if (voteBadge) {
          voteBadge.hidden = !needsVote;
          if (needsVote) voteBadge.textContent = t('rating.notVoted');
        }
        for (const dot of dots) {
          dot.setAttribute('aria-current', Number(dot.dataset.shortlistDot) === activeIndex ? 'true' : 'false');
        }
      }
      function moveTo(index) {
        const targetIndex = Math.max(0, Math.min(items.length - 1, index));
        // The scroll handler owns the visible index. Setting it to the target
        // here made early animation frames switch the indicator back again.
        carousel.scrollTo({ left: targetIndex * step(), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      }
      carousel.scrollLeft = activeIndex * step();
      updateControls();
      carousel.addEventListener('scroll', () => {
        const visibleIndex = Math.max(0, Math.min(items.length - 1, Math.round(carousel.scrollLeft / step())));
        if (visibleIndex === activeIndex) return;
        activeIndex = visibleIndex;
        updateControls();
      }, { passive: true });
      carousel.addEventListener('keydown', event => {
        if (event.target !== carousel) return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault(); moveTo(activeIndex + (event.key === 'ArrowLeft' ? -1 : 1));
        }
      });
      for (const dot of dots) {
        dot.addEventListener('click', () => moveTo(Number(dot.dataset.shortlistDot)));
      }
      body.querySelector('[data-shortlist-more]')?.addEventListener('click', loadMore);
      for (const button of body.querySelectorAll('[data-shortlist-remove]')) {
        button.addEventListener('click', async () => {
          if (busy) return;
          const id = Number(button.dataset.shortlistRemove);
          const row = items.find(candidate => Number(candidate.listing_id) === id);
          const title = row?.listing?.title || (row?.listing?.id ? `#${row.listing.id}` : t('unavailable'));
          const confirmed = typeof confirmTelegramAction === 'function'
            ? await confirmTelegramAction(t('removeConfirm', { title }))
            : window.confirm(t('removeConfirm', { title }));
          if (!confirmed || busy) return;
          busy = true; paint();
          try {
            await UyDosh.removeGroupShortlist(group.id, id);
            // Refetch page one after deletion: offset pagination shifts.
            page = 0; pages = 1; items = []; loaded = false; busy = false;
            await loadMore();
          } catch (error) { busy = false; paint(errorText(error)); }
        });
      }
      for (const button of body.querySelectorAll('[data-rate-open]')) {
        button.addEventListener('click', (event) => {
          const id = Number(button.dataset.rateOpen);
          const row = items.find(candidate => Number(candidate.listing_id) === id);
          const stars = event.target.closest('.shortlist-rating-prompt .shortlist-star[data-stars]')?.dataset.stars ?? button.dataset.stars;
          if (row) openRatingDialog(row, Number(stars) || 0);
        });
      }
      for (const button of body.querySelectorAll('[data-rate-view]')) {
        button.addEventListener('click', () => {
          const row = items.find(candidate => Number(candidate.listing_id) === Number(button.dataset.rateView));
          const person = row?.rating?.participants?.find(candidate => Number(candidate.user_id) === Number(button.dataset.rateUser));
          if (person?.stars != null) openRatingDialog(row, person.stars, null, person);
        });
      }
      for (const button of body.querySelectorAll('[data-ask-rate]')) {
        if (busy) button.disabled = true;
        button.addEventListener('click', () => askForRating(button));
      }
    }
    async function askForRating(button) {
      if (busy || button.disabled) return;
      const listingId = Number(button.dataset.askRate);
      const userId = Number(button.dataset.askUser);
      busy = true;
      paint();
      try {
        const result = await UyDosh.requestGroupShortlistRating(
          shortlistGroupId,
          listingId,
          Number.isInteger(userId) && userId > 0 ? { userIds: [userId] } : {},
        );
        const row = items.find(candidate => Number(candidate.listing_id) === listingId);
        if (row && result?.rating) row.rating = result.rating;
        const asked = Array.isArray(result?.asked_user_ids) ? result.asked_user_ids.length : 0;
        const cooling = Array.isArray(result?.cooling_user_ids) ? result.cooling_user_ids.length : 0;
        busy = false;
        paint(asked > 0 ? t('rating.askSent') : cooling > 0 ? t('rating.askNone') : '');
      } catch (error) {
        busy = false;
        paint(errorText(error));
      }
    }
    let rateLinkOpened = false;
    async function followRateDeepLink() {
      if (rateLinkOpened) return;
      const id = Number(new URLSearchParams(location.search).get('rate'));
      if (!Number.isInteger(id) || id < 1) {
        rateLinkOpened = true;
        return;
      }
      rateLinkOpened = true;
      let guard = 0;
      while (!items.some(item => Number(item.listing_id) === id) && loaded && page < pages && guard < 20) {
        const before = page;
        guard += 1;
        await loadMore();
        if (page === before) break;
      }
      if (!loaded) {
        rateLinkOpened = false;
        return;
      }
      const index = items.findIndex(item => Number(item.listing_id) === id);
      if (index < 0) return;
      activeIndex = index;
      const row = items[index];
      paint();
      if (currentUserRating(row)?.stars == null) openRatingDialog(row, 0);
    }
    async function loadMore() {
      if (busy) return;
      busy = true; paint('', true);
      try {
        if (!await UyDosh.ensureTelegramMiniAppSession()) throw { status: 401 };
        const requestedPage = page + 1;
        const result = await UyDosh.fetchGroupShortlist(group.id, requestedPage, {
          onUpdate: freshResult => {
            if (!current() || busy || actionBusy) return;
            // Offset pages can shift when someone else adds/removes an option.
            // Rebase page one; later pages are fetched again on demand.
            if (requestedPage !== 1) return;
            items = (freshResult.data || []).map(row => ({ ...row, sourcePage: 1 }));
            page = 1;
            pages = Number(freshResult.totalPages) || 0;
            if (Number.isInteger(freshResult.total) && freshResult.total >= 0) shortlistTotal = freshResult.total;
            paint();
          },
          onError: error => {
            if (!details.isConnected || ![401, 403, 404].includes(error.status)) return;
            items = []; page = 0; pages = 0; loaded = true;
            paint(errorText(error));
          },
        });
        if (!current()) return;
        if (Number.isInteger(result.total) && result.total >= 0) shortlistTotal = result.total;
        const fresh = Array.isArray(result.data) ? result.data : [];
        const existing = new Set(items.map(item => item.listing_id));
        items.push(...fresh.filter(item => !existing.has(item.listing_id)).map(row => ({ ...row, sourcePage: requestedPage })));
        page++; pages = Number(result.totalPages) || 0; loaded = true;
        busy = false; paint();
        if (!rateLinkOpened) await followRateDeepLink();
      } catch (error) { busy = false; paint(errorText(error)); }
    }
    loadMore();
    if (location.hash === '#group-shortlist') {
      details.closest('section').scrollIntoView({ block: 'start' });
    }
  }
  function bind(listing) {
    const details = rootEl.querySelector('[data-shortlist-details]');
    if (details) bindShortlist(listing, details);
    const save = rootEl.querySelector('[data-group-save]');
    if (save) bindSave(listing, save);
  }
  window.UyDoshListingDiscovery = { html, bind, saveSectionHtml, areaPricesHtml, budgetHtml, openRatingDialog };
})();
