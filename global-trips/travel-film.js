/* TravelFilm 20261213-r1. Public-photo presentation only; no storage or network API. */
(() => {
  'use strict';

  function mount({ viewport, host, onSelect = () => {} }) {
    if (!viewport || !host) {
      throw new Error('TravelFilm requires viewport and host');
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const abort = new AbortController();
    const listen = (node, type, fn, options = {}) => {
      node.addEventListener(type, fn, { ...options, signal: abort.signal });
    };
    let frames = [];
    let key = null;
    let index = 0;
    let drag = null;
    let scrub = null;
    let edgeFrame = 0;
    let suppressUntil = 0;
    let suppressStripUntil = 0;

    const track = document.createElement('span');
    track.className = 'tf-track';
    track.setAttribute('aria-hidden', 'true');
    viewport.classList.add('tf-viewport');
    viewport.append(track);
    host.classList.add('tf-film');
    const label = document.createElement('p');
    label.className = 'tf-label';
    label.textContent = '轻拨照片，或按住胶片选片';
    const strip = document.createElement('div');
    strip.className = 'tf-strip';
    strip.setAttribute('aria-label', '当天照片胶片');
    const rail = document.createElement('div');
    rail.className = 'tf-rail';
    strip.append(rail);
    const caption = document.createElement('p');
    caption.className = 'tf-caption';
    caption.setAttribute('aria-live', 'polite');
    caption.setAttribute('aria-atomic', 'true');
    host.append(label, strip, caption);

    function move(position, animate = false) {
      track.style.transition = animate && !reduced.matches
        ? 'transform 240ms cubic-bezier(.2,.75,.25,1)' : 'none';
      track.style.transform = `translate3d(${-position * 100}%,0,0)`;
    }

    function select(next, animate = true, notify = true) {
      if (!frames.length) return;
      const previous = index;
      index = Math.max(0, Math.min(frames.length - 1, next));
      move(index, animate);
      const frame = frames[index];
      viewport.classList.toggle('tf-portrait', !!track.children[index]?.classList.contains('tf-portrait'));
      caption.textContent = `${String(index + 1).padStart(2, '0')} / ${String(frames.length).padStart(2, '0')} · ${frame.caption || frame.alt || ''}`;
      viewport.setAttribute('aria-label', `查看原图：${frame.alt || frame.caption || ''}；左右方向键切换照片`);
      [...rail.children].forEach((button, i) => {
        button.setAttribute('aria-pressed', String(i === index));
        button.tabIndex = i === index ? 0 : -1;
      });
      const current = rail.children[index];
      if (current && !scrub?.active) {
        const left = current.offsetLeft;
        const right = left + current.offsetWidth;
        if (left < strip.scrollLeft) strip.scrollLeft = left;
        else if (right > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = right - strip.clientWidth;
      }
      host.dataset.index = String(index);
      host.dataset.count = String(frames.length);
      if (notify && index !== previous) onSelect(index);
    }

    function cancelDrag() {
      const held = drag;
      drag = null;
      viewport.classList.remove('tf-dragging');
      if (held && viewport.hasPointerCapture(held.id)) viewport.releasePointerCapture(held.id);
    }

    function cancelScrub() {
      const held = scrub;
      scrub = null;
      cancelAnimationFrame(edgeFrame);
      edgeFrame = 0;
      strip.classList.remove('tf-scrubbing');
      if (held && strip.hasPointerCapture(held.id)) strip.releasePointerCapture(held.id);
    }

    function update(next) {
      const changed = key !== next.key || frames.length !== next.frames.length || frames.some((frame, i) => {
        const incoming = next.frames[i];
        return frame.src !== incoming?.src || frame.caption !== incoming?.caption || frame.alt !== incoming?.alt
          || frame.fit !== incoming?.fit || frame.position !== incoming?.position || frame.scale !== incoming?.scale;
      });
      if (changed) {
        cancelDrag();
        cancelScrub();
        key = next.key;
        frames = next.frames.slice();
        track.replaceChildren();
        rail.replaceChildren();
        frames.forEach((frame, i) => {
          const frameElement = document.createElement('span');
          frameElement.className = 'tf-frame';
          const image = new Image();
          // Full-height portraits need a different crop from panoramic frames.
          image.addEventListener('load', () => {
            if (frameElement.parentNode !== track || image.naturalWidth >= image.naturalHeight) return;
            frameElement.classList.add('tf-portrait');
            if (i === index) viewport.classList.add('tf-portrait');
            const backdrop = image.cloneNode();
            backdrop.className = 'tf-backdrop';
            frameElement.prepend(backdrop);
          }, { once: true });
          image.src = frame.src;
          image.alt = '';
          image.draggable = false;
          image.decoding = 'async';
          image.style.objectFit = frame.fit || 'contain';
          image.style.objectPosition = frame.position || 'center';
          image.style.transform = `scale(${frame.scale || 1})`;
          frameElement.append(image);
          track.append(frameElement);
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'tf-thumb';
          button.dataset.filmIndex = String(i);
          button.setAttribute('aria-label', `第 ${i + 1} 张：${frame.caption || frame.alt || ''}`);
          const thumb = new Image();
          thumb.src = frame.src;
          thumb.alt = '';
          thumb.draggable = false;
          thumb.decoding = 'async';
          button.append(thumb);
          rail.append(button);
        });
      }
      if (changed || index !== next.index) select(next.index, !changed, false);
    }

    function keyboard(event) {
      if (event.altKey || event.ctrlKey || event.metaKey || !frames.length) return;
      let next;
      switch (event.key) {
        case 'ArrowLeft': next = index - 1; break;
        case 'ArrowRight': next = index + 1; break;
        case 'Home': next = 0; break;
        case 'End': next = frames.length - 1; break;
        default: return;
      }
      event.preventDefault();
      cancelDrag();
      cancelScrub();
      select(next);
      if (rail.contains(event.target)) rail.children[index]?.focus({ preventScroll: true });
    }

    function startDrag(event) {
      if (!event.isPrimary || event.button !== 0) return;
      suppressUntil = 0;
      if (frames.length < 2) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, active: false, vertical: false };
    }

    function followDrag(event) {
      if (!drag || drag.id !== event.pointerId || drag.vertical) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.active) {
        if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
          drag.vertical = true;
          return;
        }
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        drag.active = true;
        viewport.setPointerCapture(event.pointerId);
        viewport.classList.add('tf-dragging');
      }
      event.preventDefault();
      drag.dx = dx;
      const width = Math.max(1, viewport.clientWidth);
      const position = index - dx / width;
      const limited = Math.max(0, Math.min(frames.length - 1, position));
      move(limited + (position - limited) * .18);
    }

    function releaseDrag(event) {
      // Touch starts with implicit capture on the frame; transferring it to the
      // viewport emits a bubbling loss event from that child, not a cancelled drag.
      if (event.type === 'lostpointercapture' && event.target !== viewport) return;
      if (!drag || drag.id !== event.pointerId) return;
      const held = drag;
      const turn = event.type === 'pointerup' && held.active && Math.abs(held.dx) > Math.max(25, viewport.clientWidth * .09);
      if (held.active) suppressUntil = performance.now() + 450;
      cancelDrag();
      select(index + (turn ? -Math.sign(held.dx) : 0), true, Boolean(turn));
    }

    function selectAtPointer(clientX) {
      const rect = strip.getBoundingClientRect();
      const position = Math.max(0, Math.min(rect.width, clientX - rect.left)) + strip.scrollLeft;
      let nearest = 0;
      let distance = Infinity;
      [...rail.children].forEach((button, i) => {
        const delta = Math.abs(button.offsetLeft + button.offsetWidth / 2 - position);
        if (delta < distance) { distance = delta; nearest = i; }
      });
      if (nearest !== index) select(nearest, false);
    }

    // Holding the pointer near either end advances a long strip without releasing it.
    function advanceEdge() {
      edgeFrame = 0;
      if (!scrub?.active) return;
      const rect = strip.getBoundingClientRect();
      const x = scrub.currentX - rect.left;
      const zone = Math.min(42, rect.width / 5);
      const speed = x < zone ? -Math.min(1, (zone - x) / zone) * 12
        : x > rect.width - zone ? Math.min(1, (x - rect.width + zone) / zone) * 12 : 0;
      if (speed) {
        strip.scrollLeft += speed;
        selectAtPointer(scrub.currentX);
      }
      edgeFrame = requestAnimationFrame(advanceEdge);
    }

    function startScrub(event) {
      if (!event.isPrimary || event.button !== 0) return;
      suppressStripUntil = 0;
      if (frames.length < 2) return;
      scrub = { id: event.pointerId, x: event.clientX, y: event.clientY, currentX: event.clientX, active: false, vertical: false };
    }

    function followScrub(event) {
      if (!scrub || scrub.id !== event.pointerId || scrub.vertical) return;
      const dx = event.clientX - scrub.x;
      const dy = event.clientY - scrub.y;
      if (!scrub.active) {
        if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
          scrub.vertical = true;
          return;
        }
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        scrub.active = true;
        strip.setPointerCapture(event.pointerId);
        strip.classList.add('tf-scrubbing');
        edgeFrame = requestAnimationFrame(advanceEdge);
      }
      event.preventDefault();
      scrub.currentX = event.clientX;
      selectAtPointer(event.clientX);
    }

    function releaseScrub(event) {
      if (event.type === 'lostpointercapture' && event.target !== strip) return;
      if (!scrub || scrub.id !== event.pointerId) return;
      if (scrub.active) suppressStripUntil = performance.now() + 450;
      cancelScrub();
    }

    listen(rail, 'click', event => {
      const button = event.target.closest('[data-film-index]');
      if (button) select(Number(button.dataset.filmIndex));
    });
    listen(viewport, 'keydown', keyboard);
    listen(rail, 'keydown', keyboard);
    listen(viewport, 'dragstart', event => event.preventDefault());
    listen(strip, 'dragstart', event => event.preventDefault());
    listen(viewport, 'pointerdown', startDrag);
    listen(viewport, 'pointermove', followDrag);
    listen(strip, 'pointerdown', startScrub);
    listen(strip, 'pointermove', followScrub);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
      listen(viewport, type, releaseDrag);
      listen(strip, type, releaseScrub);
    });
    // Taps still reach the original image button and its existing lightbox.
    listen(viewport, 'click', event => {
      if (event.detail && performance.now() < suppressUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, { capture: true });
    listen(strip, 'click', event => {
      if (event.detail && performance.now() < suppressStripUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, { capture: true });
    listen(reduced, 'change', () => move(index));

    return {
      update,
      select,
      destroy() {
        cancelDrag();
        cancelScrub();
        abort.abort();
        track.remove();
        host.replaceChildren();
        host.classList.remove('tf-film');
        viewport.classList.remove('tf-viewport');
      }
    };
  }

  window.TravelFilm = Object.freeze({ mount, version: '20261213-r1' });
})();
