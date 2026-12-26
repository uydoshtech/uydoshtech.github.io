// Part of listing.html's detail-page script, split out of the former single
// ~2900-line assets/listing-detail.js for maintainability (that file is the
// highest-churn file in the site). Loaded as a plain classic <script defer>
// alongside the other listing-detail-*.js files and assets/listing-detail.js
// itself — they all share one global scope (like separate inline <script>
// blocks would), so functions defined here are called directly by the other
// modules and by listing-detail.js's render()/load(). See listing-detail.js
// for the overall module map.
//
// This file: photo gallery carousel (autoplay, scroll-snap sync, dots/counter) and photo sorting.
      const GALLERY_AUTO_MS = 3000;
      const GALLERY_AUTO_RESUME_MS = 5000;
      let galleryAutoplayTimer = null;
      let galleryAutoplayResumeTimer = null;
      let galleryScrollRaf = null;
      const galleryReduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

      function stopGalleryAutoplay() {
        if (galleryAutoplayTimer) {
          clearInterval(galleryAutoplayTimer);
          galleryAutoplayTimer = null;
        }
        if (galleryAutoplayResumeTimer) {
          clearTimeout(galleryAutoplayResumeTimer);
          galleryAutoplayResumeTimer = null;
        }
      }

      function startGalleryAutoplay() {
        stopGalleryAutoplay();
        if (state.photos.length <= 1 || galleryReduceMotion) return;
        galleryAutoplayTimer = window.setInterval(() => {
          scrollGalleryTo((state.photoIdx + 1) % state.photos.length);
        }, GALLERY_AUTO_MS);
      }

      function pauseGalleryAutoplay(resumeAfterMs = GALLERY_AUTO_RESUME_MS) {
        stopGalleryAutoplay();
        if (state.photos.length <= 1 || galleryReduceMotion) return;
        galleryAutoplayResumeTimer = window.setTimeout(startGalleryAutoplay, resumeAfterMs);
      }

      function syncGalleryDots() {
        for (const dot of rootEl.querySelectorAll('[data-gallery-dot]')) {
          const i = Number(dot.getAttribute('data-gallery-dot'));
          dot.setAttribute('aria-current', String(i === state.photoIdx));
        }
      }

      function syncGalleryCounter() {
        const counterEl = rootEl.querySelector('.gallery .counter');
        if (counterEl) counterEl.textContent = `${state.photoIdx + 1} / ${state.photos.length}`;
      }

      function galleryScrollLeftForIndex(track, index) {
        const width = track.clientWidth;
        if (width > 0) return Math.round(width * index);
        const slide = track.querySelector(`[data-gallery-slide="${index}"]`);
        return slide?.offsetLeft ?? 0;
      }

      function scrollGalleryTo(i, { smooth = true, instant = false } = {}) {
        if (state.photos.length === 0) return;
        const n = state.photos.length;
        const nextIdx = ((i % n) + n) % n;
        const track = rootEl.querySelector('[data-gallery-track]');
        if (!track?.querySelector(`[data-gallery-slide="${nextIdx}"]`)) return;
        state.photoIdx = nextIdx;
        const left = galleryScrollLeftForIndex(track, nextIdx);
        const useInstant = instant || galleryReduceMotion || !smooth;
        if (useInstant) {
          track.scrollLeft = left;
        } else {
          try {
            track.scrollTo({ left, behavior: 'smooth' });
          } catch {
            track.scrollLeft = left;
          }
        }
        syncGalleryDots();
        syncGalleryCounter();
      }

      function syncGalleryFromScroll() {
        const track = rootEl.querySelector('[data-gallery-track]');
        if (!track) return;
        const slides = [...track.querySelectorAll('[data-gallery-slide]')];
        if (slides.length === 0) return;
        const scrollLeft = track.scrollLeft;
        const width = track.clientWidth;
        let best = 0;
        let bestDist = Infinity;
        for (const [index, slide] of slides.entries()) {
          const targetLeft = width > 0 ? width * index : slide.offsetLeft;
          const dist = Math.abs(targetLeft - scrollLeft);
          if (dist < bestDist) {
            bestDist = dist;
            best = index;
          }
        }
        if (best === state.photoIdx) return;
        state.photoIdx = best;
        syncGalleryDots();
        syncGalleryCounter();
      }

      function sortedPhotos(listing) {
        const source = window.UyDosh?.listingPhotos?.(listing);
        const photos = Array.isArray(source)
          ? [...source]
          : Array.isArray(listing?.photos) ? [...listing.photos] : [];
        photos.sort((a, b) => {
          if (a.is_primary && !b.is_primary) return -1;
          if (!a.is_primary && b.is_primary) return 1;
          return (a.photo_order ?? 0) - (b.photo_order ?? 0);
        });
        return photos;
      }
      function buildGalleryHtml() {
        if (state.photos.length === 0) {
          const placeholderSrc = UyDosh.noPhotoPlaceholderImageUrl(state.listing);
          const mainHtml = placeholderSrc
            ? `<img class="gallery-placeholder-img" src="${UyDosh.escapeHtml(placeholderSrc)}" alt="" />`
            : `<div style="display: grid; place-items: center; width: 100%; height: 100%; color: var(--muted); font-weight: 700; letter-spacing: 0.12em;">UyDosh</div>`;
          return `
            <div class="gallery" aria-label="UyDosh">
              <div class="main">
                ${mainHtml}
              </div>
              ${shareButtonHtml()}
              ${adminDeleteButtonHtml()}
              ${favoriteButtonHtml()}
              ${reportButtonHtml()}
            </div>
          `;
        }
        const multi = state.photos.length > 1;
        const counter = multi
          ? `<div class="counter">${state.photoIdx + 1} / ${state.photos.length}</div>` : '';
        const dots = multi ? `
          <div class="gallery-dots" role="tablist" aria-label="${UyDosh.escapeHtml(UyDosh.t('detail.gallery.dots'))}">
            ${state.photos.map((_, i) => `
              <button
                type="button"
                class="gallery-dot"
                role="tab"
                data-gallery-dot="${i}"
                aria-label="${UyDosh.escapeHtml(UyDosh.t('detail.gallery.photo'))} ${i + 1} / ${state.photos.length}"
                aria-current="${i === state.photoIdx ? 'true' : 'false'}"
              ></button>
            `).join('')}
          </div>
        ` : '';

        return `
          <div class="gallery" data-gallery>
            <div class="gallery-viewport">
              <div class="gallery-track" data-gallery-track tabindex="0" aria-roledescription="carousel">
                ${state.photos.map((p, i) => `
                  <div class="gallery-slide" data-gallery-slide="${i}" aria-roledescription="slide" aria-label="${UyDosh.escapeHtml(UyDosh.t('detail.gallery.photo'))} ${i + 1} / ${state.photos.length}">
                    <img
                      class="gallery-slide-bg"
                      aria-hidden="true"
                      ${i === 0 ? '' : 'loading="lazy" '}
                      src="${UyDosh.escapeHtml(UyDosh.photoUrl(p))}"
                      alt=""
                      draggable="false"
                    />
                    <div class="gallery-slide-scrim" aria-hidden="true"></div>
                    <img
                      class="gallery-slide-fg"
                      ${i === 0 ? '' : 'loading="lazy" '}
                      src="${UyDosh.escapeHtml(UyDosh.photoUrl(p))}"
                      alt="${UyDosh.escapeHtml(state.listing?.title || '')}"
                      draggable="false"
                    />
                  </div>
                `).join('')}
              </div>
              ${counter}
            </div>
            ${shareButtonHtml()}
            ${adminDeleteButtonHtml()}
            ${favoriteButtonHtml()}
            ${reportButtonHtml()}
            ${dots}
          </div>
        `;
      }

      function bindGallery() {
        stopGalleryAutoplay();
        const track = rootEl.querySelector('[data-gallery-track]');
        if (!track || state.photos.length === 0) return;

        // Ignore pause and open triggers briefly after mount — iOS/Telegram can
        // deliver a ghost tap on the gallery when opening detail from a feed card.
        const ignoreUntilMs = Date.now() + 700;
        const maybePauseAutoplay = () => {
          if (Date.now() < ignoreUntilMs) return;
          pauseGalleryAutoplay();
        };

        let photoPointer = null;
        track.addEventListener('pointerdown', (event) => {
          photoPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
          maybePauseAutoplay();
        });
        track.addEventListener('pointerup', (event) => {
          if (!photoPointer || photoPointer.id !== event.pointerId) return;
          const moved = Math.abs(event.clientX - photoPointer.x) > 8
            || Math.abs(event.clientY - photoPointer.y) > 8;
          photoPointer = null;
          if (moved || Date.now() < ignoreUntilMs) return;
          if (event.target.closest('button')) return;
          openGalleryFullscreen(state.photoIdx);
        });
        track.addEventListener('pointercancel', () => {
          photoPointer = null;
        });
        track.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openGalleryFullscreen(state.photoIdx);
          }
        });

        if (state.photos.length <= 1) return;

        track.addEventListener('scroll', () => {
          if (galleryScrollRaf) return;
          galleryScrollRaf = requestAnimationFrame(() => {
            galleryScrollRaf = null;
            syncGalleryFromScroll();
          });
        }, { passive: true });

        track.addEventListener('touchstart', maybePauseAutoplay, { passive: true });
        track.addEventListener('wheel', maybePauseAutoplay, { passive: true });
        track.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') maybePauseAutoplay();
        });

        for (const dot of rootEl.querySelectorAll('[data-gallery-dot]')) {
          dot.addEventListener('click', () => {
            const i = Number(dot.getAttribute('data-gallery-dot'));
            if (Number.isNaN(i)) return;
            scrollGalleryTo(i);
            pauseGalleryAutoplay();
          });
        }

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            scrollGalleryTo(state.photoIdx, { instant: true });
            startGalleryAutoplay();
          });
        });
      }

      function showPhoto(i) {
        scrollGalleryTo(i);
        pauseGalleryAutoplay();
      }

      let galleryFullscreenEl = null;
      let galleryFullscreenIndex = 0;
      let galleryFullscreenPointer = null;
      let galleryFullscreenDidSwipe = false;
      let galleryFullscreenReturnFocus = null;
      let galleryFullscreenScrollY = 0;
      const GALLERY_FULLSCREEN_SWIPE_PX = 40;

      function galleryFullscreenPhotoUrl(index) {
        const photo = state.photos[index];
        return photo ? UyDosh.photoUrl(photo) : '';
      }

      function ensureGalleryFullscreen() {
        if (galleryFullscreenEl) return galleryFullscreenEl;
        const el = document.createElement('div');
        el.id = 'gallery-fullscreen';
        el.className = 'gallery-fullscreen';
        el.hidden = true;
        el.setAttribute('aria-hidden', 'true');
        el.innerHTML = `
          <button type="button" class="gallery-fullscreen-close" data-gallery-fullscreen-close></button>
          <button type="button" class="gallery-fullscreen-nav gallery-fullscreen-prev" data-gallery-fullscreen-prev></button>
          <img class="gallery-fullscreen-img" alt="" draggable="false" />
          <button type="button" class="gallery-fullscreen-nav gallery-fullscreen-next" data-gallery-fullscreen-next></button>
          <div class="gallery-fullscreen-counter" data-gallery-fullscreen-counter></div>
        `;
        document.body.appendChild(el);
        el.querySelector('[data-gallery-fullscreen-close]').addEventListener('click', closeGalleryFullscreen);
        el.querySelector('[data-gallery-fullscreen-prev]').addEventListener('click', () => showGalleryFullscreenPhoto(galleryFullscreenIndex - 1));
        el.querySelector('[data-gallery-fullscreen-next]').addEventListener('click', () => showGalleryFullscreenPhoto(galleryFullscreenIndex + 1));
        el.addEventListener('click', (event) => {
          if (galleryFullscreenDidSwipe) {
            galleryFullscreenDidSwipe = false;
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          if (event.target === el) closeGalleryFullscreen();
        });
        const finishGalleryFullscreenSwipe = (event) => {
          if (!galleryFullscreenPointer || galleryFullscreenPointer.id !== event.pointerId) return;
          const dx = event.clientX - galleryFullscreenPointer.x;
          const dy = event.clientY - galleryFullscreenPointer.y;
          galleryFullscreenPointer = null;
          if (state.photos.length <= 1) return;
          if (Math.abs(dx) < GALLERY_FULLSCREEN_SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.15) return;
          galleryFullscreenDidSwipe = true;
          showGalleryFullscreenPhoto(galleryFullscreenIndex + (dx < 0 ? 1 : -1));
        };
        el.addEventListener('pointerdown', (event) => {
          if (event.target.closest('button')) return;
          galleryFullscreenPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
          galleryFullscreenDidSwipe = false;
          try { el.setPointerCapture(event.pointerId); } catch { /* ignore */ }
        });
        el.addEventListener('pointerup', finishGalleryFullscreenSwipe);
        el.addEventListener('pointercancel', () => {
          galleryFullscreenPointer = null;
        });
        galleryFullscreenEl = el;
        return el;
      }

      function syncGalleryFullscreenChrome() {
        const el = galleryFullscreenEl;
        if (!el) return;
        const lang = UyDosh.getLang();
        const closeBtn = el.querySelector('[data-gallery-fullscreen-close]');
        const prevBtn = el.querySelector('[data-gallery-fullscreen-prev]');
        const nextBtn = el.querySelector('[data-gallery-fullscreen-next]');
        const counter = el.querySelector('[data-gallery-fullscreen-counter]');
        const img = el.querySelector('.gallery-fullscreen-img');
        const multi = state.photos.length > 1;
        closeBtn.setAttribute('aria-label', UyDosh.t('detail.gallery.close', lang));
        closeBtn.innerHTML = '<span aria-hidden="true">×</span>';
        prevBtn.hidden = !multi;
        nextBtn.hidden = !multi;
        prevBtn.setAttribute('aria-label', UyDosh.t('detail.gallery.prev', lang));
        nextBtn.setAttribute('aria-label', UyDosh.t('detail.gallery.next', lang));
        prevBtn.innerHTML = UyDosh.iconChrome('chevronLeft');
        nextBtn.innerHTML = UyDosh.iconChrome('chevronRight');
        counter.hidden = !multi;
        counter.textContent = `${galleryFullscreenIndex + 1} / ${state.photos.length}`;
        img.src = galleryFullscreenPhotoUrl(galleryFullscreenIndex);
        img.alt = state.listing?.title || UyDosh.t('detail.gallery.photo', lang);
        el.setAttribute('aria-label', UyDosh.t('detail.gallery.open', lang));
      }

      function showGalleryFullscreenPhoto(index) {
        if (state.photos.length === 0) return;
        const n = state.photos.length;
        galleryFullscreenIndex = ((index % n) + n) % n;
        state.photoIdx = galleryFullscreenIndex;
        scrollGalleryTo(galleryFullscreenIndex, { instant: true });
        syncGalleryFullscreenChrome();
      }

      function onGalleryFullscreenKeydown(event) {
        if (!galleryFullscreenEl || galleryFullscreenEl.hidden) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          closeGalleryFullscreen();
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          showGalleryFullscreenPhoto(galleryFullscreenIndex - 1);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          showGalleryFullscreenPhoto(galleryFullscreenIndex + 1);
        }
      }

      function openGalleryFullscreen(index) {
        if (state.photos.length === 0) return;
        const el = ensureGalleryFullscreen();
        galleryFullscreenReturnFocus = document.activeElement;
        galleryFullscreenScrollY = window.scrollY;
        stopGalleryAutoplay();
        el.hidden = false;
        el.setAttribute('aria-hidden', 'false');
        document.body.classList.add('gallery-fullscreen-open');
        showGalleryFullscreenPhoto(index);
        requestAnimationFrame(() => el.classList.add('is-open'));
        document.addEventListener('keydown', onGalleryFullscreenKeydown);
        el.querySelector('[data-gallery-fullscreen-close]')?.focus();
      }

      function closeGalleryFullscreen() {
        if (!galleryFullscreenEl || galleryFullscreenEl.hidden) return;
        galleryFullscreenEl.classList.remove('is-open');
        galleryFullscreenEl.setAttribute('aria-hidden', 'true');
        galleryFullscreenEl.hidden = true;
        document.body.classList.remove('gallery-fullscreen-open');
        document.removeEventListener('keydown', onGalleryFullscreenKeydown);
        window.scrollTo(0, galleryFullscreenScrollY);
        if (state.photos.length > 1) pauseGalleryAutoplay();
        if (galleryFullscreenReturnFocus && typeof galleryFullscreenReturnFocus.focus === 'function') {
          galleryFullscreenReturnFocus.focus();
        }
        galleryFullscreenReturnFocus = null;
      }

      function closeGalleryFullscreenIfOpen() {
        if (!galleryFullscreenEl || galleryFullscreenEl.hidden) return false;
        closeGalleryFullscreen();
        return true;
      }

