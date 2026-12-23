// Part of listing.html's detail-page script, split out of listing-detail.js.
// Group-forming join requests: applicant request/withdraw and owner accept/decline.
// Loaded as a classic <script defer> sharing global scope with listing-detail.js.

      const GROUP_JOIN_PROFILE_ERROR = 'Please complete your profile before joining a group';
      const GROUP_PROFILE_PAGE = '/telegram/profile.html';
      let groupSectionBusy = false;

      function listingGroupContext(listing) {
        const ctx = listing?.group_context;
        return ctx && ctx.is_group_forming ? ctx : null;
      }

      function groupI18n(key, replacements) {
        let text = UyDosh.t(key);
        if (replacements) {
          for (const [name, value] of Object.entries(replacements)) {
            text = text.replace(`{${name}}`, String(value));
          }
        }
        return text;
      }

      function groupActions(ctx) {
        return ctx?.group_progress?.available_actions || [];
      }

      function groupJoinErrorMessage(err) {
        const code = String(err?.payload?.error || err?.message || '');
        if (code.includes(GROUP_JOIN_PROFILE_ERROR) || /complete your profile/i.test(code)) {
          return UyDosh.t('detail.group.profileRequired');
        }
        if (/already full/i.test(code)) return UyDosh.t('detail.group.full');
        if (code === 'GROUP_MEMBERSHIP_LIMIT_REACHED' || /membership/i.test(code)) {
          const limit = Number(err?.payload?.limit);
          if (!Number.isFinite(limit) || limit <= 1) return UyDosh.t('account.groupLimitReached');
          return UyDosh.t('account.groupLimitReachedMany').replace('{count}', String(limit));
        }
        return UyDosh.t('detail.group.error');
      }

      function isGroupJoinProfileError(err) {
        const code = String(err?.payload?.error || err?.message || '');
        return code.includes(GROUP_JOIN_PROFILE_ERROR) || /complete your profile/i.test(code);
      }

      function isGroupFormed(ctx) {
        if (!ctx || ctx.group_forming_status === 'closed') return false;
        if (ctx.group_forming_status === 'full') return true;
        const memberCount = Number(ctx.group_member_count) || 0;
        const target = Number(ctx.group_size_target) || 0;
        if (target > 0 && memberCount >= target) return true;
        return target > 0 && Number(ctx.group_spots_open) <= 0;
      }

      function listingGroupChatCta(listing) {
        const ctx = listingGroupContext(listing);
        if (!UyDosh.isMiniApp() || !ctx) return null;
        const memberCount = Number(ctx.group_member_count) || 0;
        if (memberCount < 2) return null;
        const conversationId = ctx.group_conversation_id;
        const canOpen = Boolean(ctx.group_progress?.can_open_group_chat)
          || groupActions(ctx).includes('open_group_chat');
        if (!conversationId || !canOpen) return null;
        const lang = UyDosh.getLang();
        return {
          href: UyDosh.chatPageUrl(conversationId, {
            backTo: UyDosh.listingPageUrl(listing.id),
          }),
          label: UyDosh.t('detail.group.openChat', lang),
        };
      }

      function groupChatButtonHtml(listing, ctx, lang) {
        // Owner CTA lives in the sticky footer (see updateDetailContactBar) so
        // they don't also get a Telegram-to-self button there.
        if (!ctx || ctx.is_owner) return '';
        const cta = listingGroupChatCta(listing);
        if (!cta) return '';
        return `<a class="btn primary" href="${UyDosh.escapeHtml(cta.href)}" data-group-open-chat>${UyDosh.escapeHtml(cta.label)}</a>`;
      }

      function listingPostedForSomeoneElse(listing) {
        const contact = typeof UyDosh.listingContactTelegram === 'function'
          ? UyDosh.listingContactTelegram(listing)
          : '';
        const owner = UyDosh.normalizeTelegramUsername(listing?.user?.telegram_username || '');
        return Boolean(contact && (!owner || contact.toLowerCase() !== owner.toLowerCase()));
      }

      function listingAuthorProfileUserId(listing) {
        const authorUserId = Number(listing?.author_user_id);
        const ownerId = Number(listing?.user_id ?? listing?.user?.id);
        if (
          listingPostedForSomeoneElse(listing)
          && Number.isFinite(authorUserId)
          && authorUserId === ownerId
        ) {
          return null;
        }
        return Number.isFinite(authorUserId) && authorUserId > 0 ? authorUserId : null;
      }

      function publicGroupMember(listing, member) {
        if (!member || !listingPostedForSomeoneElse(listing)) return member;
        const ownerId = Number(listing?.user_id ?? listing?.user?.id);
        if (Number(member.user_id) !== ownerId) return member;
        const contact = UyDosh.listingContactTelegram(listing);
        const profileUserId = listingAuthorProfileUserId(listing);
        return {
          ...member,
          name: contact,
          avatar_url: UyDosh.telegramAvatarUrl(contact) || null,
          profile_user_id: profileUserId,
        };
      }

      function groupOrganizerHandle(listing) {
        const contact = typeof UyDosh.listingContactTelegram === 'function'
          ? UyDosh.listingContactTelegram(listing)
          : '';
        if (contact) return contact;
        const raw = listingGroupContext(listing)?.organizer_telegram || '';
        return String(raw).trim().replace(/^@+/, '');
      }

      function groupOrganizerHtml(listing) {
        const handle = groupOrganizerHandle(listing);
        if (!handle) return '';
        const href = typeof UyDosh.telegramUserUrl === 'function'
          ? UyDosh.telegramUserUrl(handle)
          : `https://t.me/${encodeURIComponent(handle)}`;
        const icon = UyDosh.iconChrome?.('paperPlane') || '';
        return `<p class="group-organizer"><span class="group-organizer-label">${UyDosh.escapeHtml(UyDosh.t('detail.group.organizer'))}</span> <a class="group-organizer-handle" href="${UyDosh.escapeHtml(href)}" data-group-organizer>${icon}<span>@${UyDosh.escapeHtml(handle)}</span></a></p>`;
      }

      function bindGroupOrganizerLinks() {
        rootEl.querySelectorAll('[data-group-organizer]').forEach((link) => {
          link.addEventListener('click', (event) => {
            const href = link.getAttribute('href');
            const tg = window.Telegram?.WebApp;
            if (!href || typeof tg?.openTelegramLink !== 'function') return;
            event.preventDefault();
            tg.openTelegramLink(href);
          });
        });
      }

      function groupSectionHtml(listing) {
        const ctx = listingGroupContext(listing);
        if (!ctx) return '';
        const pendingCount = Number(ctx.pending_join_request_count) || 0;
        // Organizer inbox only when someone is waiting. Members never see it.
        if (ctx.is_owner && pendingCount <= 0) return '';
        if (ctx.is_member && !ctx.is_owner) return '';
        const lang = UyDosh.getLang();
        const isMiniApp = UyDosh.isMiniApp();
        const memberCount = Number(ctx.group_member_count) || 0;
        const target = Number(ctx.group_size_target) || 0;
        const spots = groupI18n('detail.group.spots', { count: memberCount, target: target || '—' });
        const showSpots = memberCount >= 2;
        const actions = groupActions(ctx);
        const status = ctx.group_forming_status;
        const formed = isGroupFormed(ctx);
        const showOwnerInbox = ctx.is_owner && (!formed || pendingCount > 0);

        let titleKey = 'detail.group.title';
        if (formed) titleKey = 'detail.group.formedTitle';
        else if (ctx.is_owner) titleKey = 'detail.group.requestsTitle';

        const chatCta = groupChatButtonHtml(listing, ctx, lang);

        const pendingWithdraw = (actions.includes('withdraw_join_request') || ctx.my_join_request_status === 'pending')
          ? `<button type="button" class="btn" data-group-withdraw>${UyDosh.escapeHtml(UyDosh.t('detail.group.withdraw', lang))}</button>`
          : '';

        let body = '';
        if (!isMiniApp) {
          body = formed
            ? `<p class="group-section-status">${UyDosh.escapeHtml(UyDosh.t('detail.group.full', lang))}</p>`
            : `<p class="group-section-status">${UyDosh.escapeHtml(UyDosh.t('detail.group.openInApp', lang))}</p>`;
        } else if (status === 'closed') {
          body = `<p class="group-section-status">${UyDosh.escapeHtml(UyDosh.t('detail.group.closed', lang))}</p>`;
        } else if (formed) {
          body = `
            ${chatCta}
            ${pendingWithdraw}
            ${showOwnerInbox ? '<div class="group-requests" data-group-requests></div>' : ''}
          `;
        } else if (ctx.is_owner) {
          body = `
            ${chatCta}
            <div class="group-requests" data-group-requests hidden></div>
          `;
        } else if (ctx.is_member) {
          body = `
            ${chatCta}
            <p class="group-section-status">${UyDosh.escapeHtml(UyDosh.t('detail.group.member', lang))}</p>
          `;
        } else if (actions.includes('withdraw_join_request') || ctx.my_join_request_status === 'pending') {
          body = `
            <p class="group-section-status">${UyDosh.escapeHtml(UyDosh.t('detail.group.pending', lang))}</p>
            <button type="button" class="btn" data-group-withdraw>${UyDosh.escapeHtml(UyDosh.t('detail.group.withdraw', lang))}</button>
          `;
        } else if (actions.includes('request_to_join')) {
          body = `
            <label class="group-message-label" for="group-join-message">${UyDosh.escapeHtml(UyDosh.t('detail.group.messageLabel', lang))}</label>
            <textarea id="group-join-message" class="group-join-message" data-group-message maxlength="500" placeholder="${UyDosh.escapeHtml(UyDosh.t('detail.group.messagePlaceholder', lang))}"></textarea>
            <button type="button" class="btn primary" data-group-join>${UyDosh.escapeHtml(UyDosh.t('detail.group.join', lang))}</button>
          `;
        }

        const pendingHint = ctx.is_owner && pendingCount > 0
          ? `<span class="group-section-pending">${UyDosh.escapeHtml(groupI18n('detail.group.requestsPending', { count: pendingCount }))}</span>`
          : '';

        return `
          <section class="group-section" data-group-section id="group-section"${formed ? ' data-group-formed' : ''}>
            <div class="group-section-head">
              <h2>${UyDosh.escapeHtml(UyDosh.t(titleKey, lang))}</h2>
              <div class="group-section-meta">
                ${showSpots ? `<span class="group-section-spots">${UyDosh.escapeHtml(spots)}</span>` : ''}
                ${pendingHint}
              </div>
            </div>
            <p class="group-section-error" data-group-error hidden></p>
            ${groupOrganizerHtml(listing)}
            ${ctx.is_owner ? '' : '<div class="group-avatar-stack" data-group-avatars hidden></div>'}
            ${body}
          </section>
        `;
      }

      function showGroupError(message, { profileLink = false } = {}) {
        const el = rootEl.querySelector('[data-group-error]');
        if (!el) return;
        if (profileLink) {
          el.innerHTML = `${UyDosh.escapeHtml(message)} <a href="${GROUP_PROFILE_PAGE}">${UyDosh.escapeHtml(UyDosh.t('detail.group.profileLink'))}</a>`;
        } else {
          el.textContent = message;
        }
        el.hidden = !message;
      }

      function groupRequestCardHtml(request, { formed = false } = {}) {
        const name = request.applicant_name || UyDosh.t('complaints.anonymous');
        const note = typeof request.message === 'string' ? request.message.trim() : '';
        const avatar = request.applicant_avatar
          ? `<img src="${UyDosh.escapeHtml(request.applicant_avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.remove();" />`
          : UyDosh.iconChrome?.('person') || '';
        const approveBtn = formed
          ? ''
          : `<button type="button" class="btn primary" data-group-approve>${UyDosh.escapeHtml(UyDosh.t('detail.group.accept'))}</button>`;
        return `
          <article class="group-request-card" data-group-request-id="${UyDosh.escapeHtml(String(request.id))}">
            <span class="group-request-avatar" aria-hidden="true">${avatar}</span>
            <div class="group-request-body">
              <div class="group-request-row">
                <div class="group-request-name">${UyDosh.escapeHtml(name)}</div>
                <div class="group-request-actions">
                  ${approveBtn}
                  <button type="button" class="btn" data-group-reject>${UyDosh.escapeHtml(UyDosh.t('detail.group.decline'))}</button>
                </div>
              </div>
              ${note ? `<p class="group-request-note">${UyDosh.escapeHtml(note)}</p>` : ''}
            </div>
          </article>
        `;
      }

      function renderOwnerJoinRequests(requests) {
        const host = rootEl.querySelector('[data-group-requests]');
        if (!host) return;
        const formed = Boolean(rootEl.querySelector('[data-group-section][data-group-formed]'));
        const rows = Array.isArray(requests) ? requests : [];
        if (!rows.length) {
          host.innerHTML = '';
          host.hidden = true;
          return;
        }
        host.hidden = false;
        host.innerHTML = rows.map((request) => groupRequestCardHtml(request, { formed })).join('');
        for (const card of host.querySelectorAll('[data-group-request-id]')) {
          const requestId = Number(card.getAttribute('data-group-request-id'));
          card.querySelector('[data-group-approve]')?.addEventListener('click', () => {
            handleOwnerJoinDecision(requestId, 'approve', card);
          });
          card.querySelector('[data-group-reject]')?.addEventListener('click', () => {
            handleOwnerJoinDecision(requestId, 'reject', card);
          });
        }
      }

      async function refreshListingGroupSection() {
        const data = await UyDosh.fetchListing(listingId);
        state.listing = data;
        const host = rootEl.querySelector('[data-group-section]');
        const html = groupSectionHtml(data);
        if (host) {
          host.outerHTML = html || '';
        } else if (html) {
          rootEl.querySelector('.title-row')?.insertAdjacentHTML('afterend', html);
        }
        bindGroupSection();
        await Promise.all([loadGroupJoinRequests(), loadGroupMemberAvatars()]);
        if (typeof updateDetailContactBar === 'function') {
          const listing = state.listing;
          const viewerId = UyDosh.getSessionUserId?.();
          const ownerId = Number(listing?.user_id ?? listing?.user?.id);
          const isOwner = viewerId != null && Number.isFinite(ownerId) && ownerId === Number(viewerId);
          updateDetailContactBar(listing, {
            isOwner,
            isMember: Boolean(listingGroupContext(listing)?.is_member),
          });
        }
      }

      async function handleOwnerJoinDecision(requestId, action, card) {
        if (groupSectionBusy || !Number.isFinite(requestId)) return;
        groupSectionBusy = true;
        showGroupError('');
        const approveBtn = card.querySelector('[data-group-approve]');
        const rejectBtn = card.querySelector('[data-group-reject]');
        if (approveBtn) approveBtn.disabled = true;
        if (rejectBtn) rejectBtn.disabled = true;
        try {
          if (action === 'approve') {
            const formed = Boolean(rootEl.querySelector('[data-group-section][data-group-formed]'));
            if (formed) {
              showGroupError(UyDosh.t('detail.group.full'));
              if (approveBtn) approveBtn.disabled = false;
              if (rejectBtn) rejectBtn.disabled = false;
              return;
            }
            await UyDosh.approveListingGroupJoinRequest(listingId, requestId);
            UyDosh.haptic?.success?.();
          } else {
            await UyDosh.rejectListingGroupJoinRequest(listingId, requestId);
            UyDosh.haptic?.light?.();
          }
          await refreshListingGroupSection();
        } catch (err) {
          console.error('Group join decision failed', err);
          showGroupError(groupJoinErrorMessage(err));
          if (approveBtn) approveBtn.disabled = false;
          if (rejectBtn) rejectBtn.disabled = false;
        } finally {
          groupSectionBusy = false;
        }
      }

      async function handleGroupJoin() {
        if (groupSectionBusy) return;
        groupSectionBusy = true;
        showGroupError('');
        const btn = rootEl.querySelector('[data-group-join]');
        const messageEl = rootEl.querySelector('[data-group-message]');
        if (btn) {
          btn.disabled = true;
          btn.textContent = UyDosh.t('detail.group.joining');
        }
        try {
          await UyDosh.createListingGroupJoinRequest(listingId, {
            message: messageEl?.value,
          });
          UyDosh.haptic?.success?.();
          await refreshListingGroupSection();
        } catch (err) {
          console.error('Group join request failed', err);
          showGroupError(groupJoinErrorMessage(err), { profileLink: isGroupJoinProfileError(err) });
          if (btn) {
            btn.disabled = false;
            btn.textContent = UyDosh.t('detail.group.join');
          }
        } finally {
          groupSectionBusy = false;
        }
      }

      async function handleGroupWithdraw() {
        if (groupSectionBusy) return;
        groupSectionBusy = true;
        showGroupError('');
        const btn = rootEl.querySelector('[data-group-withdraw]');
        if (btn) {
          btn.disabled = true;
          btn.textContent = UyDosh.t('detail.group.withdrawing');
        }
        try {
          await UyDosh.withdrawListingGroupJoinRequest(listingId);
          UyDosh.haptic?.light?.();
          await refreshListingGroupSection();
        } catch (err) {
          console.error('Group withdraw failed', err);
          showGroupError(groupJoinErrorMessage(err));
          if (btn) {
            btn.disabled = false;
            btn.textContent = UyDosh.t('detail.group.withdraw');
          }
        } finally {
          groupSectionBusy = false;
        }
      }

      function bindGroupSection() {
        bindGroupOrganizerLinks();
        rootEl.querySelector('[data-group-join]')?.addEventListener('click', () => {
          handleGroupJoin();
        });
        rootEl.querySelector('[data-group-withdraw]')?.addEventListener('click', () => {
          handleGroupWithdraw();
        });
      }

      function groupMemberAvatarHtml(member, index, total) {
        const name = member?.name || '';
        const url = member?.avatar_url || '';
        const z = total - index;
        const inner = url
          ? `<img src="${UyDosh.escapeHtml(url)}" alt="" referrerpolicy="no-referrer" onerror="this.remove();" />`
          : (UyDosh.iconChrome?.('person') || '');
        return `<span class="group-avatar-stack-item" style="z-index:${z}" title="${UyDosh.escapeHtml(name)}" aria-hidden="true">${inner}</span>`;
      }

      function renderGroupMemberAvatars(members) {
        const host = rootEl.querySelector('[data-group-avatars]');
        if (!host) return;
        const rows = Array.isArray(members) ? members : [];
        if (!rows.length) {
          host.hidden = true;
          host.innerHTML = '';
          return;
        }
        const maxShown = 5;
        const shown = rows.slice(0, maxShown);
        const extra = rows.length - shown.length;
        host.hidden = false;
        host.innerHTML = shown.map((member, idx) => groupMemberAvatarHtml(member, idx, shown.length + (extra > 0 ? 1 : 0))).join('')
          + (extra > 0
            ? `<span class="group-avatar-stack-item group-avatar-stack-more" style="z-index:0" aria-hidden="true">+${extra}</span>`
            : '');
      }

      async function loadGroupMemberAvatars() {
        const ctx = listingGroupContext(state.listing);
        if (!ctx?.is_owner) return;
        try {
          const members = await UyDosh.fetchListingGroupMembers(listingId);
          const ownerId = Number(state.listing?.user_id ?? state.listing?.user?.id);
          const rows = Array.isArray(members) ? members.map((member) => publicGroupMember(state.listing, member)) : [];
          rows.sort((a, b) => {
            if (Number(a.user_id) === ownerId) return -1;
            if (Number(b.user_id) === ownerId) return 1;
            return 0;
          });
          renderGroupMemberAvatars(rows);
        } catch (err) {
          console.error('Failed to load group members', err);
        }
      }

      async function loadGroupJoinRequests() {
        const ctx = listingGroupContext(state.listing);
        if (!ctx?.is_owner || !UyDosh.isMiniApp()) return;
        if (isGroupFormed(ctx) && !(Number(ctx.pending_join_request_count) > 0)) return;
        try {
          const payload = await UyDosh.fetchListingGroupJoinRequests(listingId);
          const requests = payload?.data ?? payload?.requests ?? payload;
          renderOwnerJoinRequests(Array.isArray(requests) ? requests : []);
        } catch (err) {
          console.error('Failed to load join requests', err);
          showGroupError(UyDosh.t('detail.group.error'));
        }
        maybeScrollToGroupSection();
      }

      function maybeScrollToGroupSection() {
        const want = new URLSearchParams(location.search).get('group') === 'requests';
        const el = document.getElementById('group-section');
        if (!want || !el) return;
        requestAnimationFrame(() => {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
