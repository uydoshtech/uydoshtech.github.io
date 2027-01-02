// Extracted from listing.html's inline <script> block — moved to external,
// deferrable, cacheable files instead of ~2900 lines of JS re-parsed inline on
// every page load. Split (2026-07) from one listing-detail.js monolith into
// this core file plus sibling modules, all loaded as plain classic
// <script defer> tags sharing one global scope:
//
//   listing-detail-gallery.js     photo gallery carousel
//   listing-detail-map.js         amenities/metro/map section
//   listing-detail-roomscan.js    3D room scan tile + fullscreen viewer
//   listing-detail-complaints.js  report button, complaint sheet/list, claim banner
//   listing-detail-actions.js     share button, owner toolbar, favorite button
//   listing-detail-compat.js      lifestyle compatibility tile + group matrix
//   listing-detail-group.js       group-forming join / owner accept
//   listing-detail.js (this file) bootstrap, shared state, render()/load()
//
// This file owns `state`/`rootEl`/`listingId` (read by every module above)
// and `render()`/`load()` (which call into every module above) — see the
// bottom of this file for the actual bootstrap sequence.
// Extracted from listing.html's inline <script> block — moved to an external,
// deferrable, cacheable file (see the <script defer> tag in listing.html)
// instead of ~2400 lines of JS re-parsed inline on every page load.
      document.getElementById('y').textContent = new Date().getFullYear();
      UyDosh.initTelegramMiniApp();

      // Custom back link hidden in Mini App — Telegram BackButton handles navigation.
      // document.querySelector('[data-mini-app-back]')?.addEventListener('click', () => {
      //   if (!UyDosh.isMiniApp()) return;
      //   window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('light');
      // });

      if (UyDosh.isMiniApp()) {
        const webApp = window.Telegram?.WebApp;
        webApp?.MainButton?.hide();
        webApp?.BackButton?.show();
        webApp?.BackButton?.onClick(() => {
          UyDosh.haptic.light();
          // The 3D room scan fullscreen overlay has its own close button but
          // isn't wired into the Telegram header BackButton — without this
          // check, tapping BackButton while it's open would skip past the
          // listing detail screen straight to the feed instead of just
          // closing the overlay.
          if (typeof closeGalleryFullscreenIfOpen === 'function' && closeGalleryFullscreenIfOpen()) return;
          if (typeof closeRoomScanFullscreenIfOpen === 'function' && closeRoomScanFullscreenIfOpen()) return;
          location.href = UyDosh.miniAppBackTargetFromUrl();
        });
      }

      // Owner-only "views" toolbar (see `ownerToolbarHtml`/`loadOwnerViewCount`) needs
      // the viewer's own app user id up front — resolved as a side effect of
      // establishing the Mini App session, which also lets the fetch below carry a
      // Bearer token so an owner can open their own not-yet-approved listing.
      async function ensureViewerIdentity() {
        if (!UyDosh.isMiniApp()) return;
        await UyDosh.ensureTelegramMiniAppSession();
      }

      const detailContactBarEl = document.getElementById('detail-contact-bar');
      // Admin-only "Edit (admin)" FAB — icon-only
      // (see .detail-admin-edit-fab in listing-detail.css). Independent of the
      // contact bar below: shown whenever the viewer is an admin who isn't the
      // owner, regardless of whether the listing has contact info to show there.
      const detailAdminEditFabEl = document.getElementById('detail-admin-edit-fab');
      let adminEditFabBound = false;

      const SHOW_OWNER_DIRECT_CHAT = true;

      async function openOwnerChat(listing, ownerId) {
        try {
          const ready = await UyDosh.ensureTelegramMiniAppSession();
          if (!ready) return;
          const response = await UyDosh.createListingConversation(Number(listing.id), ownerId);
          const conversationId = response?.data?.id;
          if (!conversationId) throw new Error('missing conversation');
          location.href = UyDosh.chatPageUrl(conversationId, {
            backTo: UyDosh.listingPageUrl(listing.id),
          });
        } catch (err) {
          console.error('Failed to open owner chat', err);
          const message = UyDosh.t('detail.contactChatError');
          const tg = window.Telegram?.WebApp;
          if (typeof tg?.showAlert === 'function') tg.showAlert(message);
          else alert(message);
        }
      }

      function hideDetailContactBar() {
        // Also hides the admin-only edit FAB — both need a currently-loaded
        // listing, so every caller here (not-found/error pages, pre-fetch reset)
        // wants both gone together.
        if (detailAdminEditFabEl) detailAdminEditFabEl.hidden = true;
        if (!detailContactBarEl) return;
        detailContactBarEl.hidden = true;
        detailContactBarEl.setAttribute('aria-hidden', 'true');
        detailContactBarEl.innerHTML = '';
        document.documentElement.classList.remove('has-detail-contact', 'has-group-housing-action');
      }

      function updateDetailContactBar(listing, { isOwner = false, isMember = false } = {}) {
        if (!detailContactBarEl || !UyDosh.isMiniApp()) {
          hideDetailContactBar();
          return;
        }
        const groupChat = typeof listingGroupChatCta === 'function' ? listingGroupChatCta(listing) : null;
        const inGroup = isOwner || isMember;
        const contactHandle = UyDosh.listingContactTelegram(listing);
        const viewerHandle = UyDosh.normalizeTelegramUsername(
          window.Telegram?.WebApp?.initDataUnsafe?.user?.username
            || listing?.user?.telegram_username
            || '',
        );
        const ownerContactIsSomeoneElse = Boolean(
          isOwner
          && contactHandle
          && (!viewerHandle || contactHandle.toLowerCase() !== viewerHandle.toLowerCase()),
        );
        if (inGroup && groupChat && !ownerContactIsSomeoneElse) {
          const housingSearch = rootEl.querySelector('[data-group-housing-search]')
            || detailContactBarEl.querySelector('[data-group-housing-search]');
          detailContactBarEl.innerHTML = `
            <div class="detail-contact-bar-inner${housingSearch ? ' detail-contact-bar-inner-row' : ''}">
              <a class="detail-contact-btn detail-contact-btn-group-chat" href="${UyDosh.escapeHtml(groupChat.href)}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true" focusable="false" style="flex-shrink:0"><path d="M4 5h16v11H9l-4 3.5V16H4V5Z"></path></svg>${UyDosh.escapeHtml(groupChat.label)}</a>
            </div>`;
          if (housingSearch) {
            housingSearch.className = 'detail-contact-btn detail-contact-btn-housing';
            detailContactBarEl.querySelector('.detail-contact-bar-inner').prepend(housingSearch);
          }
          document.documentElement.classList.toggle('has-group-housing-action', Boolean(housingSearch));
          detailContactBarEl.hidden = false;
          detailContactBarEl.setAttribute('aria-hidden', 'false');
          document.documentElement.classList.add('has-detail-contact');
          return;
        }
        if (inGroup && !ownerContactIsSomeoneElse) {
          hideDetailContactBar();
          return;
        }
        const handle = contactHandle;
        const postUrl = /^https:\/\/t\.me\/houserentalmeandb\/[1-9]\d*$/.test(listing?.telegram_post_url)
          ? listing.telegram_post_url : '';
        const phone = UyDosh.listingContactPhone(listing);
        const ownerId = Number(listing?.user_id ?? listing?.user?.id);
        const chatUserId = typeof listingAuthorProfileUserId === 'function'
          ? listingAuthorProfileUserId(listing)
          : ownerId;
        // For groups with an available Telegram contact, the direct owner chat
        // duplicates the Telegram CTA. Keep the internal group-member chat above.
        const hasGroupTelegramContact = Boolean(handle)
          && (isGroupFormingListing(listing) || Boolean(listingGroupContext(listing)));
        const canChat = SHOW_OWNER_DIRECT_CHAT
          && !isOwner
          && !hasGroupTelegramContact
          && Number.isFinite(chatUserId)
          && chatUserId > 0;
        if (!handle && !postUrl && !phone && !canChat) {
          hideDetailContactBar();
          return;
        }
        detailContactBarEl.innerHTML = UyDosh.detailContactBarHtml(handle, phone, { chat: canChat, postUrl });
        detailContactBarEl.hidden = false;
        detailContactBarEl.setAttribute('aria-hidden', 'false');
        document.documentElement.classList.add('has-detail-contact');
        const prefillText = handle && !postUrl ? buildListingContactMessage(listing, UyDosh.getLang()) : '';
        UyDosh.bindDetailContactBar(detailContactBarEl, {
          listingId: listing?.id,
          postUrl,
          prefillText,
          onChat: () => openOwnerChat(listing, chatUserId),
        });
        UyDosh.applyI18n(detailContactBarEl);
      }

      function isYalaevApartmentRent(listing) {
        const typeId = Number(listing?.listing_type_id ?? listing?.listing_type?.id);
        const apartmentRent = typeId === Number(UyDosh.LISTING_TYPE_APARTMENT_RENT || 5)
          || listing?.listing_type?.code === 'apartment_rent';
        const handle = String(
          UyDosh.listingContactTelegram(listing) || listing?.user?.telegram_username || '',
        ).replace(/^@+/, '').toLowerCase();
        return apartmentRent && handle === 'laev_al';
      }

      function updateDetailConciergeButton(listing) {
        const existing = document.getElementById('detail-concierge-btn');
        if (!UyDosh.isMiniApp() || !isYalaevApartmentRent(listing)) {
          existing?.remove();
          document.documentElement.classList.remove('has-detail-concierge');
          return;
        }
        const back = `${location.pathname}${location.search}`;
        const href = `/telegram/concierge.html?back=${encodeURIComponent(back)}`;
        const button = existing || document.createElement('a');
        button.id = 'detail-concierge-btn';
        button.className = 'detail-concierge-btn';
        button.href = href;
        button.innerHTML = `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <path d="M10.5 4h3M12 4v3M3 16a9 9 0 0 1 18 0M1.5 16.5h21M2 20h20"/>
          </svg>
          <span data-i18n="concierge.banner">${UyDosh.escapeHtml(UyDosh.t('concierge.banner'))}</span>`;
        if (!existing) document.body.append(button);
        document.documentElement.classList.add('has-detail-concierge');
        UyDosh.applyI18n(button);
      }

      function updateDetailAdminEditFab(listing, { isAdminViewer = false } = {}) {
        if (!detailAdminEditFabEl) return;
        const gallery = rootEl.querySelector('.gallery');
        gallery?.classList.toggle('has-admin-edit', isAdminViewer);
        gallery?.querySelector('[data-gallery-admin-edit]')?.remove();
        if (!isAdminViewer) {
          detailAdminEditFabEl.hidden = true;
          return;
        }
        detailAdminEditFabEl.setAttribute('data-listing-id', String(listing?.id ?? ''));
        detailAdminEditFabEl.hidden = false;
        if (gallery) {
          // Reuse the floating button's icon, accessible label, and handler.
          const editButton = detailAdminEditFabEl.cloneNode(true);
          editButton.removeAttribute('id');
          editButton.className = 'gallery-admin-edit-btn';
          editButton.setAttribute('data-gallery-admin-edit', '');
          gallery.insertBefore(editButton, gallery.querySelector('[data-share-listing]'));
          UyDosh.bindDetailAdminEditFab(editButton, listing?.id);
        }
        if (!adminEditFabBound) {
          adminEditFabBound = true;
          UyDosh.bindDetailAdminEditFab(detailAdminEditFabEl, listing?.id);
        }
      }


      const params = new URLSearchParams(location.search);
      const listingId = params.get('id');

      /** True when this listing was opened from Моё → Группы (`back` is that tab). */
      function openedFromMyGroups() {
        let back = '';
        try {
          back = new URLSearchParams(location.search).get('back') || '';
        } catch {
          /* ignore */
        }
        const groups = UyDosh.MINI_APP_GROUPS_PATH || '/telegram/account.html?tab=groups';
        return back === groups;
      }

      if (listingId && !UyDosh.isMiniApp()) {
        UyDosh.tryOpenListingInApp(listingId);
      }

      const rootEl = document.getElementById('root');

      const state = {
        listing: null,
        photos: [],
        photoIdx: 0,
        mapExpanded: false,
        mapLoaded: false,
        mapLoading: false,
        // Bumped each time `refineMetroStationWalkTimes` runs so a stale
        // in-flight Router lookup from a previous mount can't clobber a
        // newer one — see there for why this only ever runs once per mount.
        metroWalkRefineToken: 0,
        // Station ids whose "draw route" button (see
        // `bindMetroStationRouteButtons`) is currently toggled on — each one
        // gets its own route drawn simultaneously (see `setPinGuideLines`),
        // unlike a radio group where picking one clears the rest.
        activeMetroStationRouteIds: new Set(),
        // `render()` re-runs on language change, so this guards against
        // recording the same page visit as multiple views.
        viewRecorded: false,
        // Guards `maybeAutoOpenRoomScanFullscreen` (listing-detail-roomscan.js) so a
        // `?view=3d` share link only pops the fullscreen 3D viewer once, not again on
        // every language-change re-render.
        roomScan3dAutoOpened: false,
      };


      function renderNotFound() {
        hideDetailContactBar();
        rootEl.innerHTML = `
          <div class="status-page">
            <h2 data-i18n="detail.notFound">${UyDosh.escapeHtml(UyDosh.t('detail.notFound'))}</h2>
            <a class="btn" href="${UyDosh.escapeHtml(UyDosh.feedPageUrl())}" data-i18n="nav.listings">${UyDosh.escapeHtml(UyDosh.t('nav.listings'))}</a>
          </div>
        `;
      }

      function renderError(retry) {
        hideDetailContactBar();
        rootEl.innerHTML = `
          <div class="status-page">
            <h2>${UyDosh.escapeHtml(UyDosh.t('feed.error'))}</h2>
            <button class="btn" id="retry" type="button">${UyDosh.escapeHtml(UyDosh.t('feed.retry'))}</button>
          </div>
        `;
        document.getElementById('retry')?.addEventListener('click', retry);
      }

      let activeGroupTab = new URLSearchParams(location.search).get('view') === '3d' ? 'scan' : 'description';
      // The Groups card links here with #group-shortlist. That section lives
      // inside the housing panel, which stays hidden until this tab is selected.
      // #group-members opens the participants tab (compatibility matrix).
      const pendingRateHousingId = Number(new URLSearchParams(location.search).get('rate'));
      let openHousingTabFromHash = location.hash === '#group-shortlist'
        || (Number.isInteger(pendingRateHousingId) && pendingRateHousingId > 0);
      let openMembersTabFromHash = location.hash === '#group-members';

      function listingTabIconHtml(key) {
        if (key === 'description') return UyDosh.iconArticle();
        if (key === 'area') return UyDosh.iconPin();
        if (key === 'compatibility') return `<span class="icon" aria-hidden="true">${UyDosh.iconChrome('person')}</span>`;
        if (key === 'scan') return UyDosh.iconCube();
        return '';
      }

      function groupTabIconHtml(key) {
        const name = key === 'description' ? 'fileText' : key === 'compatibility' ? 'friends' : key === 'housing' ? 'house' : '';
        return name ? `<span class="icon" aria-hidden="true">${UyDosh.iconChrome(name)}</span>` : '';
      }

      function groupTabsHtml(panels, customLabels = null) {
        if (!Object.hasOwn(panels, activeGroupTab)) activeGroupTab = Object.keys(panels)[0];
        const labels = customLabels || { description: 'detail.group.tabDescription', compatibility: 'detail.group.tabMembers', housing: 'detail.group.tabHousing', home: 'home.title' };
        return `<div class="group-tabs" style="--group-tab-count:${Object.keys(panels).length}" role="tablist" aria-label="${UyDosh.escapeHtml(UyDosh.t(customLabels ? 'detail.tabs.label' : 'detail.group.tabs'))}">
          ${Object.keys(panels).map(key => {
            const icon = customLabels ? listingTabIconHtml(key) : groupTabIconHtml(key);
            return `<button type="button" role="tab" id="group-tab-${key}" data-group-tab="${key}" aria-controls="group-panel-${key}" aria-selected="${activeGroupTab === key}" tabindex="${activeGroupTab === key ? 0 : -1}">${icon}<span>${UyDosh.escapeHtml(UyDosh.t(labels[key]))}</span></button>`;
          }).join('')}
        </div>${Object.entries(panels).map(([key, html]) => `<section class="group-tab-panel${customLabels ? ' listing-tab-panel' : ''}" role="tabpanel" id="group-panel-${key}" aria-labelledby="group-tab-${key}" tabindex="0" ${activeGroupTab === key ? '' : 'hidden'}>${html}</section>`).join('')}`;
      }

      async function openGroupMapByDefault() {
        const panel = rootEl.querySelector('#group-panel-area') || rootEl.querySelector('#group-panel-description');
        const section = panel?.querySelector('[data-map-section]');
        if (!section || panel.hidden || section.dataset.defaultOpened) return;
        section.dataset.defaultOpened = '1';
        try {
          await UyDosh.loadClassicScript('listing-detail-map-view.js');
          if (!section.isConnected) return;
          section.removeEventListener('click', onListingMapIntent);
          delete section.dataset.mapLazy;
          bindMapSection();
          if (panel.hidden) {
            delete section.dataset.defaultOpened;
            return;
          }
          await expandMapSection();
        } catch (err) {
          delete section.dataset.defaultOpened;
          console.error('Failed to open group map', err);
        }
      }

      function bindGroupTabs() {
        const tabs = [...rootEl.querySelectorAll('[data-group-tab]')];
        function select(tab) {
          activeGroupTab = tab.dataset.groupTab;
          for (const item of tabs) {
            const selected = item === tab;
            item.setAttribute('aria-selected', String(selected));
            item.tabIndex = selected ? 0 : -1;
            document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
          }
          openGroupMapByDefault();
          if (activeGroupTab === 'compatibility') {
            const section = rootEl.querySelector('[data-compat-section]');
            const body = section?.querySelector('[data-compat-body]');
            if (body) {
              body.hidden = false;
              section.setAttribute('aria-expanded', 'true');
              section.querySelector('[data-compat-toggle]')?.setAttribute('aria-expanded', 'true');
            }
          }
          UyDosh.reflowActiveMaps?.();
        }
        tabs.forEach((tab, index) => {
          tab.addEventListener('click', () => select(tab));
          tab.addEventListener('keydown', event => {
            const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length
              : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length
              : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null;
            if (next == null) return;
            event.preventDefault();
            select(tabs[next]);
            tabs[next].focus();
          });
        });
      }

      /**
       * Templated posts store "🆔 ID: 1453". The detail heading keeps the
       * icon and the number; the "ID:" label is display-only noise.
       */
      function detailDisplayTitle(raw) {
        const title = String(raw || '').trim();
        const idTitle = title.match(/^((?:\p{Extended_Pictographic}\uFE0F?\s*)*)id\s*[:：]\s*(\d+)\s*$/iu);
        return idTitle ? `${idTitle[1]}${idTitle[2]}` : title;
      }

      function render() {
        stopGalleryAutoplay();
        const l = state.listing;
        if (!l) return;
        const lang = UyDosh.getLang();
        document.documentElement.lang = lang;

        const visibleTitle = detailDisplayTitle(l.title);
        const title = UyDosh.escapeHtml(visibleTitle);
        document.title = `UyDosh — ${visibleTitle || '#' + l.id}`;
        const ogTitle = document.getElementById('og-title');
        const ogDesc = document.getElementById('og-desc');
        const ogImage = document.getElementById('og-image');
        if (ogTitle) ogTitle.setAttribute('content', `UyDosh — ${visibleTitle}`);
        const desc = UyDosh.localizedDescription(l, lang);
        if (ogDesc && desc) ogDesc.setAttribute('content', desc.slice(0, 160));
        const primary = UyDosh.primaryPhoto(l);
        if (ogImage && primary) ogImage.setAttribute('content', UyDosh.photoUrl(primary));

        const price = UyDosh.formatPrice(l, lang);
        const typeName = UyDosh.listingTypeBadgeLabel(l, lang);
        const listingTypeId = l.listing_type_id ?? l.listing_type?.id;
        const typeColor = UyDosh.listingTypeColor(listingTypeId, l.housing_status);
        const locName = UyDosh.localized(l.location, lang);
        const metro = UyDosh.localized(l.subway_station, lang);
        const rooms = Number(l.rooms_number);

        // Price is the headline. The housing status stays the one chip.
        // Rooms sit beside that chip as a beige count pill. Gender and
        // private room stay on the quiet facts line.
        const featuredHtml = UyDosh.isFeatured(l)
          ? `<span class="badge featured">${UyDosh.escapeHtml(UyDosh.t('card.featured'))}</span>`
          : '';
        let typeBadgeHtml = '';
        if (typeName) {
          const typeStyle = typeColor ? ` style="--badge-type-color:${typeColor}"` : '';
          const typeIcon = UyDosh.listingTypeBadgeIcon(l, { pressed: false });
          typeBadgeHtml = `<span class="badge badge-type"${typeStyle}>${typeIcon}${UyDosh.escapeHtml(typeName)}</span>`;
        }
        const roomsCount = Number.isFinite(rooms) && rooms > 0 ? (rooms >= 5 ? '5+' : String(rooms)) : '';
        const roomsLabel = roomsCount
          ? UyDosh.t(rooms >= 5 ? 'filter.rooms.5plus' : `filter.rooms.${roomsCount}`, lang)
          : '';
        const roomsPillHtml = roomsLabel
          ? `<span class="badge badge-rooms">${UyDosh.escapeHtml(roomsLabel)}</span>`
          : '';
        const typeRowHtml = (typeBadgeHtml || roomsPillHtml)
          ? `<div class="listing-type-row">${typeBadgeHtml}${roomsPillHtml}</div>`
          : '';

        let basisText = '';
        if (price && l.price_status !== 'free' && l.housing_status === 'with_apartment') {
          const basisLabel = {
            per_person: 'card.perPerson', estimated_per_person: 'card.estimatedShare',
            per_room: 'card.perRoom', total: 'card.wholeRent',
          }[l.price_basis];
          if (basisLabel) basisText = UyDosh.t(basisLabel, lang);
        } else if (UyDosh.isTotalBudget(l)) {
          basisText = UyDosh.t('card.rate.groupTotal', lang);
        } else if (Number(l.listing_type_id) === 1 && !l.budget_options) {
          basisText = UyDosh.t('card.budgetLabel', lang);
        }
        const priceHtml = price
          ? `<div class="price-block"><span class="price">${price}<small>${UyDosh.escapeHtml(UyDosh.priceSuffixText(l, lang))}</small></span>${basisText ? `<span class="price-basis">${UyDosh.escapeHtml(basisText)}</span>` : ''}</div>`
          : (basisText ? `<div class="price-block"><span class="price-basis">${UyDosh.escapeHtml(basisText)}</span></div>` : '');

        const factBits = [];
        const genderBadge = UyDosh.genderBadgeHtml(l, lang);
        if (genderBadge) factBits.push(genderBadge);
        if (l.private_room) {
          factBits.push(`<span class="fact">${UyDosh.iconLock()}${UyDosh.escapeHtml(UyDosh.t('card.privateRoom'))}</span>`);
        }
        if (l.allows_bargaining && l.price_status === 'priced') {
          factBits.push(`<span class="fact">${UyDosh.escapeHtml(UyDosh.t('card.rate.bargaining', lang))}</span>`);
        }
        const factsHtml = factBits.length
          ? `<div class="fact-line">${factBits.map((bit) => `<span class="fact-chunk">${bit}</span>`).join('')}</div>`
          : '';

        const notes = [];
        for (const label of UyDosh.budgetLabels(l, lang)) {
          notes.push(UyDosh.escapeHtml(label));
        }
        if (UyDosh.isTotalBudget(l) && Number(l.listing_type_id) === 3) {
          const target = Number(l.group_context?.group_size_target ?? l.group_size_target);
          const sizes = Array.from({length: Math.min(20, Math.max(0, target - 1))}, (_, i) => i + 2);
          for (const size of sizes) {
            const amount = UyDosh.formatPrice({ price: Math.floor(Number(l.max_price || l.price) / size), listing_type_id: 3, price_basis: 'total',
              min_price: Number(l.min_price) / size, max_price: Math.floor(Number(l.max_price) / size) }, lang);
            const label = UyDosh.t('card.rate.split', lang).replace('{n}', String(size));
            notes.push(`${UyDosh.escapeHtml(label)} · ${amount} ${UyDosh.escapeHtml(UyDosh.t('card.perPerson', lang))}`);
          }
        }
        const first = UyDosh.firstMonthAmount(l, lang);
        if (first) {
          notes.push(`${UyDosh.escapeHtml(UyDosh.t('card.firstMonth', lang))} ${first}`);
        }
        if (l.price_is_estimate) {
          notes.push(`<span class="price-estimate-note">${UyDosh.escapeHtml(UyDosh.t('card.estimateNote', lang))}</span>`);
        }
        const notesHtml = notes.length
          ? `<div class="fact-notes">${notes.map((note) => `<div>${note}</div>`).join('')}</div>`
          : '';
        const factsBlockHtml = (featuredHtml || priceHtml || typeRowHtml || factsHtml || notesHtml)
          ? `<div class="listing-facts">
              ${featuredHtml}
              ${(priceHtml || typeRowHtml) ? `<div class="listing-facts-head">${typeRowHtml}${priceHtml}</div>` : ''}
              ${factsHtml}
              ${notesHtml}
            </div>`
          : '';

        const amenities = Array.isArray(l.amenities) ? l.amenities : [];
        const addressText = typeof l.address_text === 'string' ? l.address_text.trim() : '';
        const hasMapSection = Boolean(locName || metro || addressText);

        const isMiniApp = UyDosh.isMiniApp();

        const metaRows = [];
        if (!hasMapSection && addressText) metaRows.push([UyDosh.t('detail.address'), addressText]);
        if (!hasMapSection && locName) metaRows.push([UyDosh.t('detail.location'), locName]);
        if (!hasMapSection && metro) metaRows.push([UyDosh.t('detail.metro'), metro]);
        if (l.created_at && !isMiniApp) metaRows.push([UyDosh.t('detail.posted'), UyDosh.formatDate(l.created_at, lang), true]);
        const metaHtml = metaRows.length ? `
          <dl class="meta-grid">
            ${metaRows.map(([k, v, isDate]) => `<dt>${isDate ? UyDosh.iconCalendar() : ''}${UyDosh.escapeHtml(k)}</dt><dd>${UyDosh.escapeHtml(v)}</dd>`).join('')}
          </dl>
        ` : '';

        // Description and "posted"/author info share one card (dividers
        // between them), rendered above the location/metro/map card — see
        // `descHtml` below and its placement in the template.
        const descriptionExtraHtml = desc ? listingDescriptionHtml(l, desc) : '';

        // Move-in date and amenities render directly under the description
        // (inside the same card) rather than trailing after the
        // location/metro card below.
        const moveInExtraHtml = buildMoveInExtraHtml(l, lang);
        const amenitiesExtraHtml = buildAmenitiesExtraHtml(amenities, lang);

        const authorHandle = isMiniApp ? UyDosh.listingContactTelegram(l) : '';
        const authorAvatarUrl = authorHandle ? UyDosh.telegramAvatarUrl(authorHandle) : '';
        // `author_user_id` is the account behind the shown @handle. Listing
        // `user_id` is the UyDosh import account for scraped posts, so it must
        // not be used as the profile link. A poster who typed someone else's
        // contact must not be opened from that handle either.
        const authorUserId = listingAuthorProfileUserId(l);
        const authorProfileHref = isMiniApp && Number.isFinite(authorUserId) && authorUserId > 0
          ? UyDosh.profilePageUrl(authorUserId, { backTo: `${location.pathname}${location.search}` })
          : '';
        const authorHandleHtml = authorProfileHref
          ? `<a class="author-handle" href="${UyDosh.escapeHtml(authorProfileHref)}">@${UyDosh.escapeHtml(authorHandle)}</a>`
          : `@${UyDosh.escapeHtml(authorHandle)}`;
        const authorAvatarInner = authorAvatarUrl
          ? `<img src="${UyDosh.escapeHtml(authorAvatarUrl)}" alt="" referrerpolicy="no-referrer" onerror="this.remove();" />`
          : UyDosh.iconChrome('person');
        const postedExtraHtml = (isMiniApp && (authorHandle || l.created_at)) ? `
          <div class="map-section-extra map-section-posted${authorHandle ? ' map-section-posted--with-avatar' : ''}">
            <dl class="meta-grid">
              ${authorHandle ? `
                <dt>${UyDosh.escapeHtml(UyDosh.t('detail.author'))}</dt>
                <dd>${authorHandleHtml}</dd>
              ` : ''}
              ${l.created_at ? `
                <dt>${UyDosh.iconCalendar()}${UyDosh.escapeHtml(UyDosh.t('detail.posted'))}</dt>
                <dd>${UyDosh.escapeHtml(UyDosh.formatDate(l.created_at, lang))}</dd>
              ` : ''}
            </dl>
            ${authorHandle ? (
              authorProfileHref
                ? `<a class="author-avatar" href="${UyDosh.escapeHtml(authorProfileHref)}" aria-label="${UyDosh.escapeHtml(UyDosh.t('detail.author'))}">${authorAvatarInner}</a>`
                : `<span class="author-avatar" aria-hidden="true">${authorAvatarInner}</span>`
            ) : ''}
          </div>
        ` : '';

        const cardExtraHtml = `${descriptionExtraHtml}${moveInExtraHtml}${amenitiesExtraHtml}${postedExtraHtml}`;
        // Plain (non-collapsible) card, styled like `.map-section` — placed
        // above the location/metro/map card in the template so the reading
        // order is title → description → move-in/amenities → posted/author
        // → location/map.
        const descHtml = cardExtraHtml ? `<div class="map-section map-section-static">${cardExtraHtml}</div>` : '';

        // Owner-only "views" toolbar (see `ownerToolbarHtml`) — the viewer's own
        // user id is only resolvable inside the Mini App (see `ensureViewerIdentity`,
        // called from `load()` before the listing itself is fetched).
        const viewerId = isMiniApp ? UyDosh.getSessionUserId() : null;
        const ownerId = Number(l.user_id ?? l.user?.id);
        const isOwner = viewerId != null && Number.isFinite(ownerId) && ownerId === Number(viewerId);
        const isAdmin = isMiniApp && Boolean(UyDosh.isAdmin?.());
        const mapHtml = buildMapSectionHtml(l, lang);
        const roomScanHtml = typeof buildRoomScanSectionHtml === 'function'
          ? buildRoomScanSectionHtml(l, { isOwner, isAdmin })
          : '';
        state.mapExpanded = false;
        state.mapLoaded = false;
        state.mapLoading = false;
        // Admins get their own floating "Edit (admin)" FAB (see `updateDetailAdminEditFab` below)
        // only when they're not already the owner — owners already have an edit link via
        // `ownerToolbarHtml`'s "..." menu, so this avoids showing two edit entry points.
        const isAdminViewer = isAdmin && !isOwner;

        const isGroupPage = Boolean(listingGroupContext(l)) || Number(listingTypeId) === 3;
        const groupHasApartment = l.housing_status === 'with_apartment';
        if (isGroupPage && openHousingTabFromHash && !groupHasApartment) {
          activeGroupTab = 'housing';
          openHousingTabFromHash = false;
        } else if (isGroupPage && openMembersTabFromHash) {
          activeGroupTab = 'compatibility';
          openMembersTabFromHash = false;
        }
        // Cover is only useful to someone browsing the feed. A group opened
        // from Моё → Группы already knows which listing this is; the photo
        // just pushes the title and actions down. Share moves onto the
        // views / menu row (see ownerToolbarHtml includeShare).
        const hideGroupCover = isGroupPage && openedFromMyGroups();
        const isApartmentRent = Number(listingTypeId) === LISTING_TYPE_APARTMENT_RENT
          || l.listing_type?.code === 'apartment_rent';
        const compatibilityHtml = isApartmentRent || (isGroupPage && !isGroupCompatListing(l))
          ? ''
          : compatibilityTileHtml(l, isOwner);
        const discoveryHtml = groupHasApartment ? '' : UyDoshListingDiscovery.html(l);
        const saveForGroupHtml = UyDoshListingDiscovery.saveSectionHtml?.(l) || '';
        const titleHtml = `<div class="title-row"><h1>${title}</h1></div>`;
        const coverSummaryHtml = `${factsBlockHtml}${isGroupPage ? '' : titleHtml}`;
        const contentHtml = isGroupPage ? groupTabsHtml({
          description: `${titleHtml}${groupSectionHtml(l)}${roomScanHtml}${descHtml}${mapHtml}${metaHtml}`,
          compatibility: `${groupOrganizerHtml(l)}${compatibilityHtml}<p class="group-compat-unavailable discovery-note">${UyDosh.escapeHtml(UyDosh.t('detail.group.compatUnavailable'))}</p>`,
          ...(groupHasApartment ? {} : {
            housing: discoveryHtml || `<p class="discovery-note">${UyDosh.escapeHtml(UyDosh.t('detail.group.housingUnavailable'))}</p>`,
          }),
          ...(listingGroupContext(l)?.group_progress?.phase === 'moved_in' ? { home: UyDoshGroupHome.html() } : {}),
        }) : groupTabsHtml({
          description: `${saveForGroupHtml}${descHtml}${metaHtml}`,
          area: `${mapHtml}${discoveryHtml}`,
          ...(compatibilityHtml ? { compatibility: `${compatibilityHtml}<p class="group-compat-unavailable discovery-note">${UyDosh.escapeHtml(UyDosh.t('compat.notAvailable'))}</p>` } : {}),
          ...(roomScanHtml ? { scan: roomScanHtml } : {}),
        }, { description: 'detail.description', compatibility: 'compat.title', area: 'detail.tabs.area', scan: 'detail.tabs.scan' });

        rootEl.innerHTML = `
          ${ownerToolbarHtml(isOwner, l.id, {
            hasRoomScan: Boolean(l.room_scan_glb_url),
            isAdmin,
            isActive: l.is_active !== false,
            includeShare: hideGroupCover,
          })}
          <div class="layout${isGroupPage ? ' group-layout' : ''}${hideGroupCover ? ' group-layout-compact' : ''}">
            ${hideGroupCover ? '' : `<div class="gallery-col">
              ${buildGalleryHtml()}
              ${coverSummaryHtml}
            </div>`}
            <div class="details">
              ${hideGroupCover ? coverSummaryHtml : ''}
              ${isOwner ? '' : claimBannerHtml()}
              ${contentHtml}
              <div class="cta-row app-cta-row">
                <a class="btn primary" href="uydosh://listing/${encodeURIComponent(l.id)}" data-i18n="detail.openInApp">${UyDosh.escapeHtml(UyDosh.t('detail.openInApp'))}</a>
                <a class="btn" href="${APK_URL}" download="uydosh.apk" data-i18n="detail.downloadApk">${UyDosh.escapeHtml(UyDosh.t('detail.downloadApk'))}</a>
              </div>
              ${complaintsWarningHtml()}
            </div>
          </div>
        `;

        bindGroupTabs();
        UyDoshListingDiscovery.bind(l);
        UyDoshGroupHome.bind(l);
        bindListingDescription(l);
        bindGallery();
        bindMapSection();
        openGroupMapByDefault();
        if (typeof bindRoomScanSection === 'function') bindRoomScanSection();
        bindShareButton(l);
        bindFavoriteButton(l);
        bindReportButton(l);
        bindGroupSection();
        loadGroupMemberAvatars();
        updateDetailContactBar(l, {
          isOwner,
          isMember: Boolean(listingGroupContext(l)?.is_member),
        });
        updateDetailConciergeButton(l);
        updateDetailAdminEditFab(l, { isAdminViewer });
        if (isAdminViewer) bindAdminDeleteListing(l.id);
        if (isOwner) {
          loadOwnerViewCount(l.id);
          bindOwnerMenu(l.id);
        } else {
          loadClaimBanner(l);
          recordNonOwnerView(l.id);
        }
        // Owner *or* admin may start a scan (admin CTA also shows on others' listings).
        if ((isOwner || isAdmin) && typeof bindOwnerAddRoomScan === 'function') {
          bindOwnerAddRoomScan(l.id);
        }
        if (isMiniApp) loadComplaintsWarning(l);
        if (isMiniApp && !isApartmentRent && (!isOwner || isGroupCompatListing(l))) {
          bindCompatibilitySection();
          loadCompatibilityTile(l, isOwner);
        }
        if (isMiniApp) loadGroupJoinRequests();
        mountLandlordInviteBanner(l);
      }

      let landlordInviteCache = [];
      let landlordInviteListingId = 0;
      let landlordInviteBusy = false;
      let landlordInviteRequest = 0;

      function paintLandlordInviteBanner() {
        const existing = document.getElementById('landlord-invite-banner');
        if (!landlordInviteCache.length || typeof UyDosh.landlordInviteCardsHtml !== 'function') {
          existing?.remove();
          return;
        }
        const layout = rootEl.querySelector('.layout');
        if (!layout) return;
        const host = existing || document.createElement('div');
        host.id = 'landlord-invite-banner';
        host.className = 'landlord-invite-banner';
        layout.before(host);
        host.innerHTML = UyDosh.landlordInviteCardsHtml(landlordInviteCache, {
          busy: landlordInviteBusy,
          hideGroupLink: true,
        });
        UyDosh.bindLandlordInviteCards(host, {
          getInvite: (id) => landlordInviteCache.find((item) => Number(item.invite_id) === id),
          isBusy: () => landlordInviteBusy,
          setBusy: (value) => { landlordInviteBusy = value; },
          rerender: () => paintLandlordInviteBanner(),
          removeInvite: (id) => {
            landlordInviteCache = landlordInviteCache.filter((item) => Number(item.invite_id) !== id);
          },
          onAccepted: (response) => {
            location.href = UyDosh.chatPageUrl(response.conversation_id, {
              backTo: UyDosh.listingPageUrl(landlordInviteListingId),
            });
          },
          after: () => { UyDosh.refreshMiniAppTabbarUnread?.(); },
        });
      }

      async function mountLandlordInviteBanner(listing) {
        const id = Number(listing?.id);
        if (!UyDosh.isMiniApp() || !id || typeof UyDosh.fetchPendingLandlordInvites !== 'function') return;
        if (typeof isGroupFormingListing === 'function' && !isGroupFormingListing(listing)) return;
        if (landlordInviteListingId === id && landlordInviteCache.length) paintLandlordInviteBanner();
        const token = ++landlordInviteRequest;
        try {
          const sessionReady = await UyDosh.ensureTelegramMiniAppSession();
          if (!sessionReady || token !== landlordInviteRequest) return;
          const response = await UyDosh.fetchPendingLandlordInvites();
          if (token !== landlordInviteRequest) return;
          const all = Array.isArray(response?.data) ? response.data : [];
          landlordInviteListingId = id;
          landlordInviteCache = all.filter((item) => Number(item.group_listing_id) === id);
          paintLandlordInviteBanner();
        } catch (err) {
          console.error('Failed to load landlord invite banner', err);
        }
      }

      function listingNeedsRoomScanUi(listing) {
        if (!listing) return false;
        if (listing.room_scan_glb_url) return true;
        if (new URLSearchParams(location.search).get('view') === '3d') return true;
        if (!UyDosh.isMiniApp()) return false;
        const viewerId = UyDosh.getSessionUserId();
        const ownerId = Number(listing.user_id ?? listing.user?.id);
        const isOwner = viewerId != null && Number.isFinite(ownerId) && ownerId === Number(viewerId);
        return isOwner || Boolean(UyDosh.isAdmin?.());
      }

      function ensureRoomScanModules() {
        if (typeof buildRoomScanSectionHtml === 'function') return Promise.resolve();
        if (!ensureRoomScanModules.promise) {
          ensureRoomScanModules.promise = Promise.all([
            UyDosh.loadClassicScript('listing-detail-floorplan.js'),
            UyDosh.loadClassicScript('room-scan-clip.js'),
          ]).then(() => UyDosh.loadClassicScript('listing-detail-roomscan.js'));
        }
        return ensureRoomScanModules.promise;
      }

      async function acceptDelegatedListingIfNeeded(listing) {
        if (!listing || !UyDosh.isMiniApp()) return listing;
        if (listing.is_imported || listing.telegram_message_id) return listing;
        const viewerId = UyDosh.getSessionUserId?.();
        const ownerId = Number(listing.user_id ?? listing.user?.id);
        if (viewerId == null || (Number.isFinite(ownerId) && ownerId === Number(viewerId))) return listing;
        if (typeof UyDosh.checkListingClaimEligibility !== 'function' || typeof UyDosh.claimListing !== 'function') {
          return listing;
        }
        try {
          const status = await UyDosh.checkListingClaimEligibility(listing.id);
          if (!status?.eligible) return listing;
          const result = await UyDosh.claimListing(listing.id);
          return result?.listing || await UyDosh.fetchListing(listing.id);
        } catch (err) {
          console.error('Failed to assign delegated listing', err);
          return listing;
        }
      }

      async function load() {
        if (!listingId) { renderNotFound(); return; }
        hideDetailContactBar();
        try {
          await ensureViewerIdentity();
          let data = await UyDosh.fetchListing(listingId);
          data = await acceptDelegatedListingIfNeeded(data);
          state.listing = data;
          state.photos = sortedPhotos(data);
          state.photoIdx = 0;
          if (listingNeedsRoomScanUi(data)) await ensureRoomScanModules();
          render();
          if (UyDosh.isMiniApp()) {
            UyDosh.logMiniAppEvent('listing_viewed', {
              listing_id: Number(listingId),
              source: 'telegram_mini_app',
            });
            UyDosh.logMiniAppScreen('telegram_listing_detail', {
              listing_id: Number(listingId),
            });
          }
        } catch (err) {
          console.error('Failed to load listing', err);
          if (err?.status === 404) renderNotFound();
          else renderError(() => {
            // Branded spinner (same as the initial load) instead of a plain
            // "Loading…" text line while the retry is in flight.
            rootEl.innerHTML = `<div class="detail-loading" role="status" aria-busy="true" aria-live="polite">
              <span class="loading-spinner" aria-hidden="true"></span>
              <p class="detail-loading-label">${UyDosh.escapeHtml(UyDosh.t('detail.loading'))}</p>
            </div>`;
            load();
          });
        }
      }

      // Keyboard arrows for gallery navigation.
      document.addEventListener('keydown', (e) => {
        if (state.photos.length <= 1) return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); showPhoto(state.photoIdx - 1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); showPhoto(state.photoIdx + 1); }
      });

      UyDosh.initLangSwitcher();
      document.addEventListener('uydosh:langchange', () => {
        if (state.listing) {
          render();
        } else {
          UyDosh.applyI18n();
          hideDetailContactBar();
        }
      });
      document.addEventListener('uydosh:currencychange', () => {
        if (state.listing) render();
      });

      load();

      // Returning to this screen (including a back-forward restore that does
      // not set event.persisted) must rebuild compatibility from current
      // profiles. The first pageshow is the load above.
      let compatibilityShown = false;
      window.addEventListener('pageshow', () => {
        if (!compatibilityShown) {
          compatibilityShown = true;
          return;
        }
        if (!state.listing || !UyDosh.isMiniApp?.()) return;
        const previousId = state.listing.id;
        UyDosh.fetchListing(previousId).then((fresh) => {
          if (!fresh || String(fresh.id) !== String(previousId) || String(state.listing?.id) !== String(previousId)) return;
          state.listing = fresh;
          const viewerId = UyDosh.getSessionUserId?.();
          const ownerId = Number(fresh.user_id ?? fresh.user?.id);
          const isOwner = viewerId != null && Number.isFinite(ownerId) && ownerId === Number(viewerId);
          const isGroup = typeof isGroupCompatListing === 'function' && isGroupCompatListing(fresh);
          if (typeof loadCompatibilityTile === 'function' && (isGroup || !isOwner)) {
            loadCompatibilityTile(fresh, isOwner);
          }
        }).catch(() => {});
      });
