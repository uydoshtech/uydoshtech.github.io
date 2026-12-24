UyDosh.initTelegramMiniApp();

const loadingEl = document.getElementById('loading');
const emptyEl = document.getElementById('chats-empty');
const emptyTextEl = document.getElementById('chats-empty-text');
const listEl = document.getElementById('chats-list');

const CLOCK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8"></circle><path d="M12 8v5l3 2"></path></svg>';

function previewText(conversation, lang) {
  const raw = String(conversation.last_message_content || '');
  if (!raw) return UyDosh.t('account.groupChatPreview', lang);
  if (raw.startsWith('[[uydosh:listing_share]]')) return UyDosh.t('chat.listingCard', lang);
  return raw;
}

function conversationHasMessages(conversation) {
  const lastAt = String(conversation?.last_message_at || '').trim();
  if (lastAt) return true;
  return Boolean(String(conversation?.last_message_content || '').trim());
}

function conversationAt(conversation) {
  const raw = conversation.last_message_at || conversation.updated_at || conversation.created_at;
  const t = raw ? new Date(raw).getTime() : 0;
  return Number.isFinite(t) ? t : 0;
}

function dayKey(ms) {
  const d = new Date(ms || Date.now());
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDayLabel(ms, lang) {
  const locale = lang === 'en' ? 'en-US' : lang === 'uz' ? 'uz-UZ' : 'ru-RU';
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms || Date.now()));
}

function formatTime(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function stationsCountText(n, lang) {
  if (lang === 'ru') return `${n} станций`;
  if (lang === 'uz') return `${n} stansiya`;
  return n === 1 ? '1 station' : `${n} stations`;
}

function listingIdOf(conversation) {
  const id = Number(conversation?.listing_id ?? conversation?.listing?.id);
  return Number.isFinite(id) && id > 0 ? id : 0;
}

function isListingBacked(conversation) {
  return listingIdOf(conversation) > 0
    || conversation.conversation_type === 'listing_group'
    || conversation.context_type === 'listing';
}

function isCommunityEvent(conversation) {
  return conversation?.context_type === 'community_event';
}

function typeClass(conversation) {
  const typeId = Number(conversation.listing_type_id);
  if (isCommunityEvent(conversation)) return 'inbox-type-event';
  if (typeId === 3) return 'inbox-type-group';
  if (typeId === 2) return 'inbox-type-seek';
  return 'inbox-type-housing';
}

function typeIcon(conversation) {
  const typeId = Number(conversation.listing_type_id);
  if (isCommunityEvent(conversation)) return UyDosh.iconChrome('users');
  if (typeId === 3) return UyDosh.filterListingTypeIcon(3);
  if (typeId === 2) return UyDosh.iconChrome('users');
  return UyDosh.iconChrome('house');
}

function metroLabel(conversation, lang) {
  const search = Array.isArray(conversation.search_subway_stations)
    ? conversation.search_subway_stations
    : [];
  if (search.length > 1) return stationsCountText(search.length, lang);
  const st = search[0] || {
    name_uz: conversation.subway_station_name_uz,
    name_ru: conversation.subway_station_name_ru,
    name_en: conversation.subway_station_name_en,
  };
  return UyDosh.localized(st, lang) || '';
}

function districtLabel(conversation, lang) {
  return UyDosh.localized({
    name_uz: conversation.location_name_uz,
    name_ru: conversation.location_name_ru,
    name_en: conversation.location_name_en,
    short_name_uz: conversation.location_short_name_uz,
    short_name_ru: conversation.location_short_name_ru,
    short_name_en: conversation.location_short_name_en,
  }, lang) || '';
}

function priceLabel(conversation, lang) {
  return UyDosh.formatPrice({ price: conversation.listing_price }, lang);
}

function memberInitial(name) {
  const ch = Array.from(String(name || '').trim())[0] || '';
  return ch.toUpperCase();
}

function memberPersonId(person) {
  const id = Number(person?.user_id);
  return Number.isFinite(id) && id > 0 ? id : 0;
}

function memberAvatarUrl(person) {
  return String(person?.avatar_url || '').trim();
}

function memberPersonName(person) {
  return String(person?.name || '').trim().toLowerCase();
}

function isSameInboxPerson(a, b) {
  const aId = memberPersonId(a);
  const bId = memberPersonId(b);
  if (aId && bId) return aId === bId;
  const aUrl = memberAvatarUrl(a);
  const bUrl = memberAvatarUrl(b);
  if (aUrl && bUrl && aUrl === bUrl) return true;
  const aName = memberPersonName(a);
  const bName = memberPersonName(b);
  return Boolean(aName && bName && aName === bName);
}

function rememberInboxPerson(people, person) {
  if (!person) return;
  if (!memberPersonId(person) && !memberAvatarUrl(person) && !memberPersonName(person)) return;
  const existing = people.find((row) => isSameInboxPerson(row, person));
  if (!existing) {
    people.push(person);
    return;
  }
  if (!memberPersonId(existing) && memberPersonId(person)) existing.user_id = person.user_id;
  if (!memberAvatarUrl(existing) && memberAvatarUrl(person)) existing.avatar_url = person.avatar_url;
  if (!memberPersonName(existing) && memberPersonName(person)) existing.name = person.name;
}

/** Faces on the inbox card. Four fit beside the title; beyond that, show three and a +N. */
function memberAvatarsHtml(conversations) {
  const people = [];
  for (const c of conversations) {
    const members = Array.isArray(c.members) ? c.members : [];
    for (const member of members) rememberInboxPerson(people, member);
    if (!members.length && (c.other_user_id || c.other_user_avatar || c.other_user_name)) {
      rememberInboxPerson(people, {
        user_id: c.other_user_id,
        avatar_url: c.other_user_avatar,
        name: c.other_user_name,
      });
    }
  }
  if (!people.length) return '';
  const maxFaces = people.length > 4 ? 3 : people.length;
  const shown = people.slice(0, maxFaces);
  const extra = people.length - shown.length;
  const faces = shown.map((person) => {
    const url = person?.avatar_url;
    if (url) {
      return `<img src="${UyDosh.escapeHtml(url)}" alt="" referrerpolicy="no-referrer" onerror="this.remove();" />`;
    }
    return `<span class="inbox-avatar-fallback">${UyDosh.escapeHtml(memberInitial(person?.name))}</span>`;
  }).join('');
  const more = extra > 0
    ? `<span class="inbox-avatar-fallback inbox-avatar-more">+${extra}</span>`
    : '';
  return `${faces}${more}`;
}

function chatAvatarHtml(conversation, isGroup) {
  if (isGroup) {
    const members = Array.isArray(conversation.members) ? conversation.members : [];
    const senderId = Number(conversation.last_message_sender_id);
    const lastSender = Number.isFinite(senderId) && senderId > 0
      ? members.find((m) => Number(m.user_id) === senderId)
      : null;
    const img = lastSender
      ? lastSender.avatar_url
      : (conversation.other_user_avatar || members.find((m) => m.avatar_url)?.avatar_url);
    if (img) {
      return `<img src="${UyDosh.escapeHtml(img)}" alt="" referrerpolicy="no-referrer" onerror="this.remove();" />`;
    }
    return UyDosh.iconChrome('users');
  }
  if (conversation.other_user_avatar) {
    return `<img src="${UyDosh.escapeHtml(conversation.other_user_avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.remove();" />`;
  }
  return UyDosh.iconChrome('person');
}

function nestedChatHtml(conversation, lang) {
  const preview = UyDosh.escapeHtml(previewText(conversation, lang));
  const unread = Number(conversation.unread_count) || 0;
  const href = UyDosh.escapeHtml(UyDosh.chatPageUrl(conversation.id, { backTo: UyDosh.MINI_APP_CHATS_PATH }));
  const isGroup = conversation.conversation_type === 'listing_group';
  const when = formatTime(conversationAt(conversation));
  const title = isGroup
    ? UyDosh.t('chat.inboxListingChat', lang)
    : (conversation.other_user_name || UyDosh.t('chat.inboxPersonal', lang));
  const kind = isGroup ? '' : UyDosh.t('chat.inboxPersonal', lang);
  const avatar = isGroup
    ? UyDosh.iconChrome('users')
    : chatAvatarHtml(conversation, false);
  return `
    <a class="inbox-chat ${isGroup ? 'inbox-chat-group' : 'inbox-chat-direct'}" href="${href}">
      <div class="inbox-chat-avatar" aria-hidden="true">${avatar}</div>
      <div class="inbox-chat-body">
        <div class="inbox-chat-head">
          <div class="inbox-chat-title">${UyDosh.escapeHtml(title)}</div>
          ${kind ? `<span class="inbox-chat-kind">${UyDosh.escapeHtml(kind)}</span>` : ''}
        </div>
        <div class="inbox-chat-preview">${preview}</div>
        ${when ? `<div class="inbox-chat-time">${CLOCK_ICON}<span>${when}</span></div>` : ''}
      </div>
      ${unread > 0 ? `<span class="inbox-unread">${unread}</span>` : ''}
      <span class="inbox-chat-go" aria-hidden="true">${UyDosh.iconChrome('chevronRight')}</span>
    </a>`;
}

function groupUnreadCount(conversations) {
  return conversations.reduce((sum, conversation) => sum + (Number(conversation.unread_count) || 0), 0);
}

function listingCardHtml(group, lang) {
  const sample = group.conversations[0];
  const title = UyDosh.escapeHtml(sample.listing_title || UyDosh.t('chat.title', lang));
  const metro = UyDosh.escapeHtml(metroLabel(sample, lang));
  const district = UyDosh.escapeHtml(districtLabel(sample, lang));
  const price = priceLabel(sample, lang);
  const expanded = group.conversations.length === 1;
  const avatars = memberAvatarsHtml(group.conversations);
  const metroLine = Number(sample.subway_station_line || sample.listing_subway_line_id) || null;
  const unread = groupUnreadCount(group.conversations);
  const unreadHtml = unread > 0
    ? `<span class="inbox-unread" aria-label="${unread}">${unread > 99 ? '99+' : unread}</span>`
    : '';
  return `
    <article class="inbox-card" data-expanded="${expanded ? 'true' : 'false'}">
      <button type="button" class="inbox-card-head" data-inbox-toggle aria-expanded="${expanded ? 'true' : 'false'}">
        <div class="inbox-card-top">
          <span class="inbox-type ${typeClass(sample)}" aria-hidden="true">${typeIcon(sample)}</span>
          <span class="inbox-card-title">${title}</span>
          ${avatars ? `<span class="inbox-avatars" aria-hidden="true">${avatars}</span>` : ''}
        </div>
        ${metro ? `<div class="inbox-meta-row">${UyDosh.iconMetro(metroLine)}<span>${metro}</span></div>` : ''}
        ${district ? `<div class="inbox-meta-row">${UyDosh.iconPin()}<span>${district}</span></div>` : ''}
        <div class="inbox-price-row">
          ${price ? `<span>${UyDosh.escapeHtml(price)}</span>` : ''}
          ${unreadHtml}
          <span class="inbox-toggle" aria-hidden="true">
            <span class="inbox-chevron-up">${UyDosh.iconChrome('chevronUp')}</span>
            <span class="inbox-chevron-down">${UyDosh.iconChrome('chevronDown')}</span>
          </span>
        </div>
      </button>
      <div class="inbox-chats">
        ${group.conversations.map((c) => nestedChatHtml(c, lang)).join('')}
      </div>
    </article>`;
}

function directCardHtml(conversation, lang) {
  const title = UyDosh.escapeHtml(conversation.other_user_name || UyDosh.t('chat.inboxTitle', lang));
  const preview = UyDosh.escapeHtml(previewText(conversation, lang));
  const unread = Number(conversation.unread_count) || 0;
  const href = UyDosh.escapeHtml(UyDosh.chatPageUrl(conversation.id, { backTo: UyDosh.MINI_APP_CHATS_PATH }));
  const when = formatTime(conversationAt(conversation));
  return `
    <article class="inbox-card">
      <a class="inbox-direct" href="${href}">
        <div class="inbox-chat-avatar" aria-hidden="true">${chatAvatarHtml(conversation, false)}</div>
        <div class="inbox-direct-body">
          <div class="inbox-direct-title">${title}</div>
          <div class="inbox-direct-preview">${preview}</div>
          ${when ? `<div class="inbox-chat-time">${CLOCK_ICON}<span>${when}</span></div>` : ''}
        </div>
        ${unread > 0 ? `<span class="inbox-unread">${unread}</span>` : ''}
      </a>
    </article>`;
}

function buildTiles(conversations) {
  const groups = new Map();
  const tiles = [];
  conversations.forEach((conversation, index) => {
    if (!isListingBacked(conversation)) {
      tiles.push({
        kind: 'direct',
        at: conversationAt(conversation),
        conversation,
      });
      return;
    }
    const key = listingIdOf(conversation) || `g-${conversation.id || index}`;
    const existing = groups.get(key);
    if (existing) {
      existing.conversations.push(conversation);
      existing.at = Math.max(existing.at, conversationAt(conversation));
      return;
    }
    const group = {
      kind: 'listing',
      at: conversationAt(conversation),
      conversations: [conversation],
    };
    groups.set(key, group);
    tiles.push(group);
  });
  for (const group of groups.values()) {
    group.conversations.sort((a, b) => conversationAt(b) - conversationAt(a));
  }
  tiles.sort((a, b) => b.at - a.at);
  return tiles;
}

function inboxHtml(conversations, lang) {
  const tiles = buildTiles(conversations);
  const parts = [];
  let lastDay = '';
  for (const tile of tiles) {
    const day = dayKey(tile.at);
    if (day !== lastDay) {
      lastDay = day;
      parts.push(`<div class="inbox-day"><span>${UyDosh.escapeHtml(formatDayLabel(tile.at, lang))}</span></div>`);
    }
    parts.push(tile.kind === 'listing' ? listingCardHtml(tile, lang) : directCardHtml(tile.conversation, lang));
  }
  return parts.join('');
}

function showEmpty() {
  loadingEl.hidden = true;
  listEl.hidden = true;
  emptyEl.hidden = false;
  emptyTextEl.dataset.i18n = 'chat.inboxEmpty';
    emptyTextEl.textContent = UyDosh.t('chat.inboxEmpty');
}

function showList(html) {
  loadingEl.hidden = true;
  emptyEl.hidden = true;
  listEl.hidden = false;
  listEl.innerHTML = html;
  if (typeof UyDosh.hydrateIcons === 'function') UyDosh.hydrateIcons(listEl);
}

function bindToggles() {
  listEl.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-inbox-toggle]');
    if (!btn || !listEl.contains(btn)) return;
    const card = btn.closest('.inbox-card');
    if (!card) return;
    const open = card.getAttribute('data-expanded') !== 'true';
    card.setAttribute('data-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
}

const invitesEl = document.getElementById('landlord-invites');
let landlordInvites = [], inviteBusy = false, inviteLoading = false, invitesReady = false;
function renderLandlordInvites(error = '') {
  const e = UyDosh.escapeHtml;
  const t = key => UyDosh.t('chat.invite.' + key);
  invitesEl.hidden = !landlordInvites.length && !error;
  const errorHtml = error
    ? `<p class="landlord-invite-error" role="status">${e(error)}</p><button type="button" class="wizard-btn wizard-btn-next" data-invite-retry>${e(t('retry'))}</button>`
    : '';
  invitesEl.innerHTML = errorHtml + UyDosh.landlordInviteCardsHtml(landlordInvites, {
    busy: inviteBusy,
    backTo: UyDosh.MINI_APP_CHATS_PATH,
  });
  invitesEl.querySelector('[data-invite-retry]')?.addEventListener('click', refreshLandlordInvites);
  UyDosh.bindLandlordInviteCards(invitesEl, {
    getInvite: (id) => landlordInvites.find(item => Number(item.invite_id) === id),
    isBusy: () => inviteBusy,
    setBusy: (value) => { inviteBusy = value; },
    rerender: () => renderLandlordInvites(),
    removeInvite: (id) => {
      landlordInvites = landlordInvites.filter(item => Number(item.invite_id) !== id);
    },
    onAccepted: (response) => {
      location.href = UyDosh.chatPageUrl(response.conversation_id, { backTo: '/telegram/chats.html' });
    },
    onError: async () => {
      await refreshLandlordInvites();
      renderLandlordInvites(t('error'));
    },
    after: () => refreshLandlordInvites(),
  });
}
async function refreshLandlordInvites() {
  if (!invitesReady || inviteBusy || inviteLoading || document.hidden) return;
  inviteLoading = true;
  try {
    const response = await UyDosh.fetchPendingLandlordInvites();
    if (!inviteBusy) {
      landlordInvites = Array.isArray(response.data) ? response.data : [];
      renderLandlordInvites();
      UyDosh.refreshMiniAppTabbarUnread?.();
    }
  } catch { if (!inviteBusy) renderLandlordInvites(UyDosh.t('chat.invite.error')); }
  finally { inviteLoading = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshLandlordInvites(); });
window.addEventListener('pageshow', refreshLandlordInvites);
setInterval(refreshLandlordInvites, 30000);

async function boot() {
  UyDosh.applyI18n();
  let conversations;
  document.addEventListener('uydosh:langchange', () => {
    UyDosh.applyI18n();
    if (conversations) showList(inboxHtml(conversations, UyDosh.getLang()));
    renderLandlordInvites();
  });
  document.addEventListener('uydosh:currencychange', () => {
    if (conversations) showList(inboxHtml(conversations, UyDosh.getLang()));
  });
  bindToggles();
  const sessionReady = await UyDosh.ensureTelegramMiniAppSession();
  if (!sessionReady) {
    showEmpty();
    emptyTextEl.dataset.i18n = UyDosh.websiteAuthMessage ? 'web.authNeeded' : 'create.errorAuth';
    emptyTextEl.textContent = UyDosh.websiteAuthMessage ? UyDosh.websiteAuthMessage() : UyDosh.t('create.errorAuth');
    UyDosh.mountWebsiteLoginPanel?.(emptyEl);
    return;
  }
  invitesReady = true;
  refreshLandlordInvites();
  try {
    const data = await UyDosh.fetchUserConversations({ page: 1, limit: 50 });
    const list = (data?.data?.conversations || data?.conversations || [])
      .filter(conversationHasMessages);
    if (!Array.isArray(list) || !list.length) {
      showEmpty();
      return;
    }
    conversations = list;
    showList(inboxHtml(list, UyDosh.getLang()));
  } catch (err) {
    console.error('Failed to load chats', err);
    showEmpty();
    emptyTextEl.dataset.i18n = 'feed.error';
    emptyTextEl.textContent = UyDosh.t('feed.error');
  }
}

boot();
