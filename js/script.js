/* =============================================================
   Scott's Apps — render & interactions
   ============================================================= */

const GRID = document.getElementById('grid');
const THEME_TOGGLE = document.getElementById('theme-toggle');
const ROOT = document.documentElement;

const ICON_SUN = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`;

const ICON_MOON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

const ICON_COLLAPSE = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>`;

const ICON_OPEN = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9"/></svg>`;

// Lightbox chrome
const ICON_ZOOM = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35M11 8v6M8 11h6"/></svg>`;
const ICON_LB_CLOSE = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
const ICON_CHEVRON_L = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`;
const ICON_CHEVRON_R = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`;

/* -------------------------- Theme -------------------------- */

function applyTheme(theme) {
  ROOT.setAttribute('data-theme', theme);
  THEME_TOGGLE.innerHTML = theme === 'dark' ? ICON_SUN : ICON_MOON;
  THEME_TOGGLE.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  // Storage can be unavailable on locked-down or private file:// contexts.
  // The theme should still apply even when remembering it is not possible.
  try {
    localStorage.setItem('theme', theme);
  } catch (err) {}
}

function initTheme() {
  // The theme is applied before first paint by the inline bootstrap in
  // index.html (so there's no flash). Mirror that resolved value into the
  // toggle icon, aria-label, and storage.
  const current = ROOT.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  applyTheme(current);
}

THEME_TOGGLE.addEventListener('click', () => {
  const next = ROOT.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(next);
});

/* -------------------------- Data --------------------------- */

function loadWebsites() {
  if (!Array.isArray(window.WEBSITES)) {
    throw new Error('websites.js is missing or does not define window.WEBSITES as an array.');
  }
  return window.WEBSITES;
}

function normalizeWebsites(sites) {
  const ids = new Set();
  return sites.map((entry, index) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`Website entry ${index + 1} is not an object.`);
    }
    const id = String(entry.id || '').trim();
    if (!id || id === '.' || id === '..' || /[\\/]/.test(id)) {
      throw new Error(`Website entry ${index + 1} has an invalid id.`);
    }
    const idKey = id.toLowerCase();
    if (ids.has(idKey)) throw new Error(`Duplicate website id: ${id}.`);
    ids.add(idKey);
    if (entry.screenshots !== undefined &&
        (!Number.isInteger(entry.screenshots) || entry.screenshots < 0 || entry.screenshots > 250)) {
      throw new Error(`Website entry ${index + 1} has an invalid screenshot count.`);
    }
    return {
      ...entry,
      id,
      name: String(entry.name || 'Untitled app'),
      shortDescription: String(entry.shortDescription || ''),
      fullDescription: typeof entry.fullDescription === 'string' ? entry.fullDescription : '',
      link: String(entry.link || ''),
    };
  });
}

// Candidate extensions, tried in order. First one that loads wins.
const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif', 'bmp'];

function imageExists(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

// Probes `<base>.<ext>` for each known extension; resolves to the first URL
// that loads, or null if none do.
async function findImage(base) {
  for (const ext of IMAGE_EXTS) {
    const url = `${base}.${ext}`;
    if (await imageExists(url)) return url;
  }
  return null;
}

async function detectScreenshots(slug, max = 250) {
  const found = [];
  for (let i = 1; i <= max; i++) {
    const url = await findImage(`images/${slug}/${i}`);
    if (!url) break;
    found.push(url);
  }
  return found;
}

async function getScreenshots(site) {
  if (Number.isInteger(site.screenshots) && site.screenshots > 0) {
    const urls = await Promise.all(
      Array.from({ length: site.screenshots }, (_, i) =>
        findImage(`images/${encodeURIComponent(String(site.id || ''))}/${i + 1}`)
      )
    );
    return urls.filter(Boolean);
  }
  return await detectScreenshots(encodeURIComponent(String(site.id || '')));
}

/* ------------------------ Rendering ------------------------ */

function escapeHtml(str = '') {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(value) {
  const href = String(value || '').trim();
  if (!href) return '#';
  try {
    const url = new URL(href, window.location.href);
    return ['http:', 'https:', 'file:'].includes(url.protocol) ? href : '#';
  } catch (err) {
    return '#';
  }
}

function createPanel(site, screenshots, iconUrl, index) {
  const name = String(site.name || 'Untitled app');
  const shortDescription = String(site.shortDescription || '');
  const link = safeHref(site.link);
  const fullDescription = typeof site.fullDescription === 'string' ? site.fullDescription : '';
  const panel = document.createElement('article');
  panel.className = 'panel';
  panel.dataset.slug = String(site.id || '');
  panel.dataset.name = name;
  panel.style.animationDelay = `${Math.min(index * 60, 400)}ms`;
  panel.setAttribute('tabindex', '0');
  panel.setAttribute('role', 'button');
  panel.setAttribute('aria-expanded', 'false');
  panel.setAttribute('aria-label', `${name}. Click to expand.`);

  const iconInner = iconUrl
    ? `<img class="panel__icon" src="${escapeHtml(iconUrl)}" alt="">`
    : `<div class="panel__icon panel__icon--fallback">${escapeHtml(name.charAt(0).toUpperCase())}</div>`;

  const screenshotsHtml = screenshots.length
    ? `<div class="screenshots-block">
         <p class="screenshots__label">Preview</p>
         <div class="screenshots" role="region" aria-label="Screenshots">
           ${screenshots.map((s, i) => `<button class="screenshot" type="button" data-index="${i}" aria-label="View ${escapeHtml(name)} screenshot ${i + 1} full screen"><img class="screenshot__img" src="${escapeHtml(s)}" alt="${escapeHtml(name)} screenshot ${i + 1}" draggable="false" decoding="async"><span class="screenshot__zoom" aria-hidden="true">${ICON_ZOOM}</span></button>`).join('')}
         </div>
       </div>`
    : '';

  // A second copy of the short description, shown only in the mobile expanded
  // layout below the header (above the preview). The header copy is hidden when
  // expanded on mobile; on desktop this copy stays hidden. See components.css.
  const expandedDescriptionHtml = shortDescription
    ? `<p class="panel__description panel__description--expanded">${escapeHtml(shortDescription)}</p>`
    : '';

  // Open button rendered inside the title block. Hidden by default; the mobile
  // expanded layout reveals it under the title (where the short description sat)
  // and hides the bottom .panel__actions copy instead.
  const headerOpenHtml = `<a class="panel__open panel__open--header" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">Open ${ICON_OPEN}</a>`;

  // fullDescription is pre-escaped, safe HTML written by editor.pyw: all text
  // is HTML-escaped there and only <strong>/<em>/<u>/<s> tags are emitted, so it
  // is injected as-is (not re-escaped) to render formatting. Exact whitespace
  // (spaces/tabs/newlines) is preserved by `white-space: pre-wrap` in the CSS.
  const fullDescriptionHtml = fullDescription
    ? `<p class="panel__full-description">${fullDescription}</p>`
    : '';

  panel.innerHTML = `
    <button class="panel__close" aria-label="Collapse panel" type="button">${ICON_COLLAPSE}</button>
    <div class="panel__header">
      <div class="panel__icon-wrap">${iconInner}</div>
      <div class="panel__title-block">
        <h2 class="panel__name">${escapeHtml(name)}</h2>
        <p class="panel__description">${escapeHtml(shortDescription)}</p>
        ${headerOpenHtml}
      </div>
    </div>
    <div class="panel__expanded-content">
      <div class="panel__expanded-inner">
        ${expandedDescriptionHtml}
        ${screenshotsHtml}
        ${fullDescriptionHtml}
        <div class="panel__actions">
          <a class="panel__open" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">
            Open
            ${ICON_OPEN}
          </a>
        </div>
      </div>
    </div>
  `;

  // Click logic
  panel.addEventListener('click', (e) => {
    // Open button → let link fire, do not toggle
    if (e.target.closest('.panel__open')) return;

    // Screenshot → open the full-screen viewer at that image
    const shot = e.target.closest('.screenshot');
    if (shot) {
      openLightbox(screenshots, Number(shot.dataset.index) || 0, shot);
      return;
    }

    // Close button → collapse
    if (e.target.closest('.panel__close')) {
      collapsePanel(panel);
      return;
    }

    // Click within an already-expanded panel → ignore
    if (panel.classList.contains('panel--expanded')) return;

    expandPanel(panel);
  });

  // Keyboard: Enter / Space
  panel.addEventListener('keydown', (e) => {
    if (panel.classList.contains('panel--expanded')) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      expandPanel(panel);
    }
  });

  return panel;
}

const REDUCE_MOTION_QUERY = window.matchMedia('(prefers-reduced-motion: reduce)');
function prefersReducedMotion() { return REDUCE_MOTION_QUERY.matches; }
function isMobileLayout() { return window.matchMedia('(max-width: 640px)').matches; }

/* ------------------- Expand / collapse motion ------------------- */
// One JS loop drives the whole transition from a single clock: every card's
// position and size, the growing/shrinking header, the content fade, the grid's
// height and the page scroll. Nothing runs on a separate CSS timer, so the
// pieces can't drift apart, and the scroll never gets clamped (and snapped) by
// the browser because the page height is set in the same frame.
//
// Technique (FLIP): record every card's on-screen box, apply the new state,
// measure the final layout, then lift the cards out of the grid (absolute
// positioning) and tween each one from its old box to its new box. When the
// tween ends the inline styles are removed and the real grid layout — which is
// identical to the last frame — takes over with no jump. A new click mid-flight
// starts again from wherever the cards currently are.

// Resting gap between an expanded panel's top edge and the top of the viewport.
const TOP_GAP = 12;
const EXPAND_MS = 560;
const COLLAPSE_MS = 460;
// Mirrors --ease-out (css/variables.css): a long, soft deceleration.
const EXPAND_EASE = cubicBezier(0.22, 1, 0.36, 1);
const FADE_EASE = cubicBezier(0.33, 0, 0.2, 1);

// Evaluate a CSS cubic-bezier(x1,y1,x2,y2) as eased-y = f(progress-x), inverting
// x(t) with a few Newton-Raphson steps. (Hoisted, so the consts above can call it.)
function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const xAt = (t) => ((ax * t + bx) * t + cx) * t;
  const yAt = (t) => ((ay * t + by) * t + cy) * t;
  const dxAt = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const dx = xAt(t) - x;
      if (Math.abs(dx) < 1e-4) break;
      const slope = dxAt(t);
      if (Math.abs(slope) < 1e-6) break;
      t -= dx / slope;
    }
    return yAt(t);
  };
}

const lerp = (a, b, e) => a + (b - a) * e;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

const MOTION = {
  raf: 0, running: false, userScrolled: false,
  items: [], ghosts: [], swaps: [],
  gridFrom: 0, gridTo: 0, startY: 0, targetY: 0, t0: 0, duration: 0,
};

// The user taking hold of the page (wheel / touch / scroll keys) hands scrolling
// back to them for the rest of the transition.
function releaseScroll() { if (MOTION.running) MOTION.userScrolled = true; }
window.addEventListener('wheel', releaseScroll, { passive: true });
window.addEventListener('touchstart', releaseScroll, { passive: true });
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) releaseScroll();
});

function panelParts(panel) {
  return {
    icon: panel.querySelector('.panel__icon-wrap'),
    name: panel.querySelector('.panel__name'),
    letter: panel.querySelector('.panel__icon--fallback'),
    inner: panel.querySelector('.panel__expanded-inner'),
    // Elements that may appear/disappear in the title block between states
    // (mobile swaps the short description for an Open button).
    swaps: [...panel.querySelectorAll('.panel__title-block > .panel__description:not(.panel__ghost), .panel__title-block > .panel__open--header:not(.panel__ghost)')],
  };
}

// Snapshot of how a panel looks right now — mid-animation values included.
function capturePanel(panel, gridRect) {
  const r = panel.getBoundingClientRect();
  const parts = panelParts(panel);
  const cs = getComputedStyle(panel);
  const innerShown = parts.inner && parts.inner.getClientRects().length > 0;
  const inlineOpacity = parts.inner ? parts.inner.style.opacity : '';
  return {
    x: r.left - gridRect.left,
    y: r.top - gridRect.top,
    w: r.width,
    h: r.height,
    pad: parseFloat(cs.paddingTop),
    icon: parts.icon ? parts.icon.getBoundingClientRect().width : 0,
    name: parts.name ? parseFloat(getComputedStyle(parts.name).fontSize) : 0,
    letter: parts.letter ? parseFloat(getComputedStyle(parts.letter).fontSize) : 0,
    innerW: innerShown ? parts.inner.getBoundingClientRect().width : 0,
    opacity: !innerShown ? 0 : inlineOpacity === '' ? 1 : parseFloat(inlineOpacity),
    swaps: parts.swaps.map((el) => ({
      el,
      shown: el.getClientRects().length > 0,
      left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth,
      opacity: el.style.opacity === '' ? 1 : parseFloat(el.style.opacity),
    })),
  };
}

// Put everything back into normal grid flow and drop every inline style the
// loop wrote. Safe to call at any time.
function clearMotion() {
  cancelAnimationFrame(MOTION.raf);
  MOTION.raf = 0;
  MOTION.running = false;
  MOTION.items.forEach(({ panel, anim }) => {
    if (anim) anim.cancel();
    const parts = panelParts(panel);
    ['transform', 'width', 'height', 'padding'].forEach((p) => panel.style.removeProperty(p));
    if (parts.icon) { parts.icon.style.removeProperty('width'); parts.icon.style.removeProperty('height'); }
    if (parts.name) parts.name.style.removeProperty('font-size');
    if (parts.letter) parts.letter.style.removeProperty('font-size');
    if (parts.inner) ['width', 'opacity', 'transform'].forEach((p) => parts.inner.style.removeProperty(p));
    parts.swaps.forEach((el) => el.style.removeProperty('opacity'));
    panel.classList.remove('panel--leaving');
  });
  MOTION.ghosts.forEach((g) => g.remove());
  MOTION.items = [];
  MOTION.ghosts = [];
  MOTION.swaps = [];
  GRID.style.removeProperty('height');
  // Commit the cleared styles while transitions are still suppressed, so the
  // cards' own transform transition can't animate away the removed offsets.
  // Read a style-only property: anything needing layout here would measure the
  // grid while its cards are still out of flow and clamp the page scroll.
  if (GRID.classList.contains('grid--animating')) {
    getComputedStyle(GRID.firstElementChild || GRID).opacity;
    GRID.classList.remove('grid--animating');
  }
}

function markExpanded(panel) {
  panel.classList.add('panel--expanded');
  panel.setAttribute('role', 'region');
  panel.removeAttribute('aria-expanded');
  panel.setAttribute('aria-label', `${panel.dataset.name} details`);
}

function markCollapsed(panel) {
  panel.classList.remove('panel--expanded');
  panel.setAttribute('role', 'button');
  panel.setAttribute('aria-expanded', 'false');
  panel.setAttribute('aria-label', `${panel.dataset.name}. Click to expand.`);
  // Return focus to the card when collapsing from a control that's about to be
  // hidden (close button / links), so keyboard focus isn't dropped to <body>.
  if (document.activeElement && panel.contains(document.activeElement) && document.activeElement !== panel) {
    panel.focus({ preventScroll: true });
  }
}

function expandPanel(panel) { setExpanded(panel); }
function collapsePanel(panel) {
  if (panel.classList.contains('panel--expanded')) setExpanded(null);
}

// Where the page should come to rest once the new layout is in place.
//  - Expanding on mobile: the panel's top eases to TOP_GAP below the viewport
//    top, the same resting place wherever the tile started.
//  - Expanding on desktop: scroll only as far as needed to show the panel
//    (top-aligned if it's taller than the viewport).
//  - Collapsing: the tile stays anchored where it is on screen; if its top had
//    been scrolled away, it settles about a third of the way down instead.
function restingScroll(target, leaving, first, last, gridRect, docHeight, startY) {
  const vh = window.innerHeight;
  const gridDocTop = gridRect.top + startY;
  let y = startY;
  if (target) {
    const top = gridDocTop + last.get(target).y;
    const bottom = top + last.get(target).h;
    if (isMobileLayout()) y = top - TOP_GAP;
    else if (top < startY + TOP_GAP) y = top - TOP_GAP;
    else if (bottom > startY + vh - TOP_GAP) y = Math.min(bottom - vh + TOP_GAP, top - TOP_GAP);
  } else if (leaving) {
    const f = first.get(leaving), l = last.get(leaving);
    const onScreenTop = gridRect.top + f.y;
    y = onScreenTop >= 0 ? startY + (l.y - f.y) : gridDocTop + l.y - vh * 0.3;
  }
  return Math.max(0, Math.min(y, docHeight - vh));
}

function setExpanded(target) {
  const current = GRID.querySelector('.panel--expanded');
  if (current === target) return;
  const panels = [...GRID.querySelectorAll('.panel')];

  // FIRST — how everything looks this instant (possibly mid-animation).
  const startY = window.scrollY;
  const gridRectFirst = GRID.getBoundingClientRect();
  const first = new Map(panels.map((p) => [p, capturePanel(p, gridRectFirst)]));
  const leavingInner = current ? first.get(current).innerW : 0;
  // Hold the page at its current height while the new layout is measured, or a
  // shorter layout would make the browser clamp (snap) the scroll position.
  const docHeightFirst = document.documentElement.scrollHeight;
  document.body.style.minHeight = `${docHeightFirst}px`;
  clearMotion();
  // The load-in rise must never replay once a card has been re-laid out.
  panels.forEach((p) => p.classList.add('panel--entered'));

  // Apply the new state.
  if (current) markCollapsed(current);
  if (target) markExpanded(target);

  // LAST — the settled layout, measured with transitions and hover lifts off.
  GRID.classList.add('grid--measuring');
  const gridRect = GRID.getBoundingClientRect();
  const last = new Map(panels.map((p) => [p, capturePanel(p, gridRect)]));
  const docHeight = docHeightFirst - gridRectFirst.height + gridRect.height;
  GRID.classList.remove('grid--measuring');

  const targetY = restingScroll(target, current, first, last, gridRect, docHeight, startY);

  if (prefersReducedMotion()) {
    document.body.style.removeProperty('min-height');
    window.scrollTo({ top: targetY, left: 0, behavior: 'instant' });
    return;
  }

  // Lift the cards out of flow, each pinned at its FIRST box.
  const growing = !!target;
  MOTION.duration = growing ? EXPAND_MS : COLLAPSE_MS;
  MOTION.gridFrom = gridRectFirst.height;
  MOTION.gridTo = gridRect.height;
  MOTION.startY = startY;
  MOTION.targetY = targetY;
  MOTION.userScrolled = false;
  MOTION.items = panels.map((panel) => {
    const f = first.get(panel), l = last.get(panel);
    const role = panel === target ? 'enter' : panel === current ? 'leave' : 'shift';
    return { panel, parts: panelParts(panel), f, l, role };
  });

  GRID.classList.add('grid--animating');
  if (current) current.classList.add('panel--leaving');
  MOTION.items.forEach((item) => {
    const { panel, parts, f, l, role } = item;
    // Content is laid out once at its settled width and revealed by the card's
    // growing edges, so text never re-wraps mid-motion.
    if (role === 'enter' && parts.inner) parts.inner.style.width = `${l.innerW}px`;
    if (role === 'leave' && parts.inner) parts.inner.style.width = `${leavingInner}px`;
    item.headerMorph = f.pad !== l.pad || f.icon !== l.icon || f.name !== l.name;
    if (role !== 'shift') ghostSwaps(item);
    // Cards that only change place glide on the compositor (Web Animations):
    // no per-frame script or style work for them. Cards that change size are
    // painted by the frame loop.
    item.glide = role === 'shift' && Math.abs(f.w - l.w) < 0.5 && Math.abs(f.h - l.h) < 0.5 &&
      typeof panel.animate === 'function';
    if (item.glide) {
      panel.style.width = `${l.w}px`;
      panel.style.height = `${l.h}px`;
      panel.style.transform = `translate3d(${l.x}px, ${l.y}px, 0)`;
      if (Math.abs(f.x - l.x) >= 0.5 || Math.abs(f.y - l.y) >= 0.5) {
        item.anim = panel.animate([
          { transform: `translate3d(${f.x}px, ${f.y}px, 0)` },
          { transform: `translate3d(${l.x}px, ${l.y}px, 0)` },
        ], { duration: MOTION.duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      }
    } else {
      paintItem(item, 0, 0);
    }
  });
  GRID.style.height = `${MOTION.gridFrom}px`;
  document.body.style.removeProperty('min-height');

  // One start time for the compositor glides and the frame loop, both on the
  // document timeline (the same clock as requestAnimationFrame timestamps).
  const t0 = document.timeline && document.timeline.currentTime != null
    ? document.timeline.currentTime
    : performance.now();
  MOTION.items.forEach((item) => { if (item.anim) item.anim.startTime = t0; });
  MOTION.running = true;
  MOTION.t0 = t0;
  MOTION.raf = requestAnimationFrame(stepMotion);
}

// A title-block element that's visible before but not after (or vice versa)
// can't be tweened in layout, so the outgoing one is cloned in place and faded
// out while the incoming one fades in.
function ghostSwaps(item) {
  item.f.swaps.forEach((before, i) => {
    const after = item.l.swaps[i];
    if (before.shown && !after.shown) {
      const ghost = before.el.cloneNode(true);
      ghost.classList.add('panel__ghost');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.setAttribute('tabindex', '-1');
      ghost.style.left = `${before.left}px`;
      ghost.style.top = `${before.top}px`;
      ghost.style.width = `${before.width}px`;
      before.el.parentNode.appendChild(ghost);
      MOTION.ghosts.push(ghost);
      MOTION.swaps.push({ el: ghost, from: before.opacity, to: 0, delay: 0, span: 0.2 });
    } else if (!before.shown && after.shown) {
      MOTION.swaps.push({ el: before.el, from: 0, to: 1, delay: 0.1, span: 0.4 });
    }
  });
}

function paintItem(item, e, t) {
  const { panel, parts, f, l, role } = item;
  panel.style.transform = `translate3d(${lerp(f.x, l.x, e)}px, ${lerp(f.y, l.y, e)}px, 0)`;
  panel.style.width = `${lerp(f.w, l.w, e)}px`;
  panel.style.height = `${lerp(f.h, l.h, e)}px`;

  if (item.headerMorph) {
    panel.style.padding = `${lerp(f.pad, l.pad, e)}px`;
    if (parts.icon) {
      const size = `${lerp(f.icon, l.icon, e)}px`;
      parts.icon.style.width = size;
      parts.icon.style.height = size;
    }
    if (parts.name) parts.name.style.fontSize = `${lerp(f.name, l.name, e)}px`;
    if (parts.letter) parts.letter.style.fontSize = `${lerp(f.letter, l.letter, e)}px`;
  }

  if (role === 'enter' && parts.inner) {
    // Fade in once the card has opened a little; settle upward into place.
    const delay = f.opacity > 0 ? 0 : 0.05;
    const p = FADE_EASE(clamp01((t - delay) / 0.4));
    parts.inner.style.opacity = String(lerp(f.opacity, 1, p));
    parts.inner.style.transform = `translate3d(0, ${(1 - e) * 14}px, 0)`;
  } else if (role === 'leave' && parts.inner) {
    // Fade out quickly, before the edges close over it.
    const p = FADE_EASE(clamp01(t / 0.3));
    parts.inner.style.opacity = String(lerp(f.opacity, 0, p));
    parts.inner.style.transform = `translate3d(0, ${-e * 10}px, 0)`;
  }
}

function stepMotion(now) {
  const t = clamp01((now - MOTION.t0) / MOTION.duration);
  const e = EXPAND_EASE(t);

  GRID.style.height = `${lerp(MOTION.gridFrom, MOTION.gridTo, e)}px`;
  MOTION.items.forEach((item) => { if (!item.glide) paintItem(item, e, t); });
  MOTION.swaps.forEach((s) => {
    s.el.style.opacity = String(lerp(s.from, s.to, FADE_EASE(clamp01((t - s.delay) / s.span))));
  });

  if (!MOTION.userScrolled) {
    // Page height was just set above, so this target is always reachable —
    // the browser never clamps the scroll on us.
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const y = Math.min(lerp(MOTION.startY, MOTION.targetY, e), maxY);
    window.scrollTo({ top: y, left: 0, behavior: 'instant' });
  }

  if (t < 1) {
    MOTION.raf = requestAnimationFrame(stepMotion);
    return;
  }
  const settleY = MOTION.userScrolled ? null : MOTION.targetY;
  clearMotion();
  if (settleY !== null) window.scrollTo({ top: settleY, left: 0, behavior: 'instant' });
}

// A resize or rotation mid-transition invalidates the measured boxes: jump to
// the settled layout.
window.addEventListener('resize', () => {
  if (MOTION.running) clearMotion();
});

/* ------------------------- Globals ------------------------- */

// Esc closes expanded panel (the lightbox owns the keyboard while it's open)
document.addEventListener('keydown', (e) => {
  if (lightboxIsOpen()) return;
  if (e.key === 'Escape') {
    document.querySelectorAll('.panel--expanded').forEach(collapsePanel);
  }
});

// Click outside any panel closes (ignored while the lightbox sits above it)
document.addEventListener('click', (e) => {
  if (lightboxIsOpen()) return;
  if (!e.target.closest('.panel')) {
    document.querySelectorAll('.panel--expanded').forEach(collapsePanel);
  }
});

/* ------------------------ Lightbox ------------------------- */
// Full-screen screenshot viewer. A single pointer-gesture engine drives touch,
// pen and mouse alike: swipe to page, pinch / double-tap / wheel to zoom, drag
// to pan, drag up or down to dismiss. The tapped thumbnail morphs into the
// viewer and flies back into its tile on close. The phone's back button closes
// it. No libraries and no network — works straight from file://.

const PAGE = document.querySelector('.page');
const LB_MAX_SCALE = 4;
const LB_GAP = 20;       // px between slides — keep in sync with .lightbox__track gap
const LB_ANIM_MS = 340;  // keep in sync with the .is-animating transitions in components.css
const LB_TAP_MS = 260;   // double-tap window

const LB = {
  el: null, backdrop: null, stage: null, track: null, rail: null,
  title: null, counter: null, prev: null, next: null, built: false,
  open: false, closing: false, historyPushed: false,
  urls: [], index: 0, trigger: null, panel: null,
  // Zoom state of the current slide: translate (x, y) then scale about centre.
  scale: 1, x: 0, y: 0,
  pointers: new Map(), mode: 'idle', pointerType: 'touch',
  startX: 0, startY: 0, startTime: 0, moved: false,
  base: null, vx: 0, vy: 0, lastX: 0, lastY: 0, lastT: 0,
  lastTap: { t: 0, x: 0, y: 0 }, tapTimer: 0,
  wheelAcc: 0, wheelLock: 0, hiddenThumb: null,
};

function lbClamp(v, min, max) { return v < min ? min : v > max ? max : v; }
function lightboxIsOpen() { return LB.open; }
function lbCurrentImg() {
  const slide = LB.track && LB.track.children[LB.index];
  return slide ? slide.querySelector('img') : null;
}
function lbThumb(i) {
  return LB.panel ? LB.panel.querySelectorAll('.screenshot__img')[i] || null : null;
}

// Toggle a short-lived transition class. Live gestures stay 1:1; releases,
// snaps and programmatic moves ease.
function lbAnimate(el, on) {
  if (el) el.classList.toggle('is-animating', !!on && !prefersReducedMotion());
}

function buildLightbox() {
  if (LB.built) return;
  const el = document.createElement('div');
  el.className = 'lightbox';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Screenshot viewer');
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `
    <div class="lightbox__backdrop"></div>
    <div class="lightbox__bar">
      <div class="lightbox__heading">
        <span class="lightbox__title"></span>
        <span class="lightbox__counter" aria-live="polite"></span>
      </div>
      <button class="lightbox__btn lightbox__close" type="button" aria-label="Close viewer">${ICON_LB_CLOSE}</button>
    </div>
    <div class="lightbox__stage">
      <div class="lightbox__track"></div>
    </div>
    <button class="lightbox__btn lightbox__nav lightbox__nav--prev" type="button" aria-label="Previous screenshot">${ICON_CHEVRON_L}</button>
    <button class="lightbox__btn lightbox__nav lightbox__nav--next" type="button" aria-label="Next screenshot">${ICON_CHEVRON_R}</button>
    <div class="lightbox__rail" role="group" aria-label="All screenshots"></div>`;
  document.body.appendChild(el);

  LB.el = el;
  LB.backdrop = el.querySelector('.lightbox__backdrop');
  LB.stage = el.querySelector('.lightbox__stage');
  LB.track = el.querySelector('.lightbox__track');
  LB.rail = el.querySelector('.lightbox__rail');
  LB.title = el.querySelector('.lightbox__title');
  LB.counter = el.querySelector('.lightbox__counter');
  LB.prev = el.querySelector('.lightbox__nav--prev');
  LB.next = el.querySelector('.lightbox__nav--next');

  el.querySelector('.lightbox__close').addEventListener('click', () => closeLightbox());
  LB.prev.addEventListener('click', () => goTo(LB.index - 1, true));
  LB.next.addEventListener('click', () => goTo(LB.index + 1, true));
  LB.rail.addEventListener('click', (e) => {
    const thumb = e.target.closest('.lightbox__thumb');
    if (thumb) goTo(Number(thumb.dataset.index) || 0, true);
  });

  LB.stage.addEventListener('pointerdown', onLbPointerDown);
  LB.stage.addEventListener('pointermove', onLbPointerMove);
  LB.stage.addEventListener('pointerup', onLbPointerUp);
  LB.stage.addEventListener('pointercancel', onLbPointerUp);
  LB.stage.addEventListener('lostpointercapture', (e) => {
    if (LB.pointers.has(e.pointerId)) onLbPointerUp(e);
  });
  LB.stage.addEventListener('wheel', onLbWheel, { passive: false });
  // Safari fires its own gesture events for pinch; the pointer engine owns it.
  LB.stage.addEventListener('gesturestart', (e) => e.preventDefault());

  window.addEventListener('popstate', () => {
    if (!LB.historyPushed) return;
    LB.historyPushed = false;
    closeLightbox({ fromHistory: true });
  });

  LB.built = true;
}

function openLightbox(urls, index, trigger) {
  if (!Array.isArray(urls) || urls.length === 0 || LB.open) return;
  buildLightbox();

  LB.urls = urls;
  LB.index = lbClamp(index | 0, 0, urls.length - 1);
  LB.trigger = trigger || null;
  LB.panel = trigger ? trigger.closest('.panel') : null;
  LB.open = true;
  LB.closing = false;
  LB.pointers.clear();
  LB.mode = 'idle';
  LB.lastTap.t = 0;
  LB.scale = 1; LB.x = 0; LB.y = 0;

  const name = LB.panel ? LB.panel.dataset.name || '' : '';
  LB.title.textContent = name;
  LB.track.innerHTML = urls.map((u, i) =>
    `<div class="lightbox__slide"><img class="lightbox__img" src="${escapeHtml(u)}" alt="${escapeHtml(name)} screenshot ${i + 1}" draggable="false" decoding="async"></div>`
  ).join('');
  LB.rail.innerHTML = urls.map((u, i) =>
    `<button class="lightbox__thumb" type="button" data-index="${i}" aria-label="Show screenshot ${i + 1}"><img src="${escapeHtml(u)}" alt="" draggable="false"></button>`
  ).join('');
  LB.el.classList.toggle('lightbox--single', urls.length <= 1);

  lockBackground(true);
  LB.backdrop.style.opacity = '';
  LB.el.style.removeProperty('--lb-chrome');
  LB.el.classList.remove('lightbox--closing', 'lightbox--zoomed');
  LB.el.classList.add('lightbox--open');
  LB.el.setAttribute('aria-hidden', 'false');
  setTrack(0, false);
  updateLbChrome(false);

  // Let the phone's back button close the viewer instead of leaving the page.
  try {
    history.pushState({ lightbox: true }, '');
    LB.historyPushed = true;
  } catch (err) {
    LB.historyPushed = false;
  }

  document.addEventListener('keydown', onLbKeydown, true);
  LB.el.querySelector('.lightbox__close').focus({ preventScroll: true });

  morphIn();
}

// Opening move: the full-size image starts exactly where the thumbnail sits and
// grows into place. Falls back to a soft fade if the thumbnail can't be measured.
function morphIn() {
  const img = lbCurrentImg();
  const thumb = lbThumb(LB.index);
  if (!img) return;
  const run = () => {
    if (!LB.open || LB.closing || lbCurrentImg() !== img) return;
    const from = thumb && thumbVisibleRect(thumb);
    const to = img.getBoundingClientRect();
    if (prefersReducedMotion() || !from || !to.width) {
      img.classList.add('lightbox__img--fade-in');
      return;
    }
    lbAnimate(img, false);
    img.style.transform = flipTransform(from, to);
    hideThumb(thumb);
    img.getBoundingClientRect(); // commit the start frame
    requestAnimationFrame(() => {
      lbAnimate(img, true);
      img.style.transform = '';
      window.setTimeout(() => {
        if (LB.open && !LB.closing) showThumb();
      }, LB_ANIM_MS);
    });
  };
  if (img.complete && img.naturalWidth) run();
  else if (img.decode) img.decode().then(run, run);
  else img.addEventListener('load', run, { once: true });
}

function closeLightbox(opts = {}) {
  if (!LB.open || LB.closing) return;
  LB.closing = true;
  window.clearTimeout(LB.tapTimer);

  if (LB.historyPushed && !opts.fromHistory) {
    LB.historyPushed = false;
    try { history.back(); } catch (err) {}
  }

  const img = lbCurrentImg();
  const thumb = lbThumb(LB.index);
  if (thumb) revealThumbInStrip(thumb);
  const from = thumb && thumbVisibleRect(thumb);

  lbAnimate(LB.backdrop, true);
  LB.backdrop.style.opacity = '';
  LB.el.style.removeProperty('--lb-chrome');
  LB.el.classList.add('lightbox--closing');

  if (img && !prefersReducedMotion()) {
    // Measure the untransformed layout box, then fly from wherever the image is
    // now (mid-drag, zoomed, or at rest) into the thumbnail's tile.
    const current = img.style.transform;
    lbAnimate(img, false);
    img.style.transform = '';
    const to = img.getBoundingClientRect();
    img.style.transform = current;
    img.getBoundingClientRect();
    lbAnimate(img, true);
    if (from && to.width) {
      hideThumb(thumb);
      img.style.transform = flipTransform(from, to);
    } else {
      img.classList.add('lightbox__img--fade-out');
    }
  }

  window.setTimeout(finishClose, prefersReducedMotion() ? 0 : LB_ANIM_MS);
}

function finishClose() {
  LB.el.classList.remove('lightbox--open', 'lightbox--closing', 'lightbox--zoomed');
  LB.el.setAttribute('aria-hidden', 'true');
  lbAnimate(LB.backdrop, false);
  LB.track.innerHTML = '';
  LB.rail.innerHTML = '';
  LB.track.style.transform = '';
  lockBackground(false);
  showThumb();
  document.removeEventListener('keydown', onLbKeydown, true);
  LB.pointers.clear();
  LB.mode = 'idle';
  LB.open = false;
  LB.closing = false;

  const trigger = LB.trigger;
  LB.trigger = null;
  LB.panel = null;
  if (trigger && typeof trigger.focus === 'function') trigger.focus({ preventScroll: true });
}

function flipTransform(from, to) {
  const dx = (from.left + from.width / 2) - (to.left + to.width / 2);
  const dy = (from.top + from.height / 2) - (to.top + to.height / 2);
  return `translate3d(${dx}px, ${dy}px, 0) scale(${from.width / to.width})`;
}

// The thumbnail's rect, or null when it's scrolled out of view (then a morph
// would fly to somewhere the eye can't follow).
function thumbVisibleRect(thumb) {
  const r = thumb.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return null;
  return r;
}

// Before flying back, bring the matching tile into view in the panel's strip.
function revealThumbInStrip(thumb) {
  const strip = thumb.closest('.screenshots');
  if (!strip) return;
  const s = strip.getBoundingClientRect();
  const t = thumb.getBoundingClientRect();
  if (t.left >= s.left && t.right <= s.right) return;
  const delta = (t.left + t.width / 2) - (s.left + s.width / 2);
  strip.scrollTo({ left: strip.scrollLeft + delta, behavior: 'instant' });
}

function hideThumb(thumb) {
  showThumb();
  const tile = thumb.closest('.screenshot') || thumb;
  tile.classList.add('screenshot--in-viewer');
  LB.hiddenThumb = tile;
}
function showThumb() {
  if (LB.hiddenThumb) LB.hiddenThumb.classList.remove('screenshot--in-viewer');
  LB.hiddenThumb = null;
}

// Lock the page behind the viewer: no background scroll, and inert so keyboard
// focus + screen readers stay inside the dialog. Pad for the lost scrollbar so
// the layout doesn't jump on desktop.
function lockBackground(on) {
  if (on) {
    const sbw = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (sbw > 0) document.body.style.paddingRight = sbw + 'px';
    if (PAGE) PAGE.inert = true;
  } else {
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
    if (PAGE) PAGE.inert = false;
  }
}

/* ---- paging ---- */

function setTrack(offset, animate) {
  const w = LB.stage.clientWidth;
  lbAnimate(LB.track, animate);
  LB.track.style.transform = `translate3d(${-LB.index * (w + LB_GAP) + offset}px, 0, 0)`;
}

function goTo(i, animate) {
  const next = lbClamp(i, 0, LB.urls.length - 1);
  if (next !== LB.index) resetZoom(animate);
  LB.index = next;
  setTrack(0, animate);
  updateLbChrome(animate);
}

function updateLbChrome(animate) {
  const total = LB.urls.length;
  LB.counter.textContent = `${LB.index + 1} of ${total}`;
  LB.prev.disabled = LB.index <= 0;
  LB.next.disabled = LB.index >= total - 1;

  let active = null;
  LB.rail.querySelectorAll('.lightbox__thumb').forEach((t, i) => {
    const on = i === LB.index;
    t.classList.toggle('is-active', on);
    if (on) { t.setAttribute('aria-current', 'true'); active = t; }
    else t.removeAttribute('aria-current');
  });
  if (active) {
    // Centre the active thumbnail without scrollIntoView (which could also
    // scroll the locked page underneath).
    const left = active.offsetLeft - (LB.rail.clientWidth - active.offsetWidth) / 2;
    LB.rail.scrollTo({ left, behavior: animate && !prefersReducedMotion() ? 'smooth' : 'instant' });
  }
}

/* ---- zoom + pan ---- */

function applyZoom(animate) {
  const img = lbCurrentImg();
  if (!img) return;
  lbAnimate(img, animate);
  img.style.transform = LB.scale === 1 && LB.x === 0 && LB.y === 0
    ? ''
    : `translate3d(${LB.x}px, ${LB.y}px, 0) scale(${LB.scale})`;
  LB.el.classList.toggle('lightbox--zoomed', LB.scale > 1.01);
}

function resetZoom(animate) {
  LB.scale = 1; LB.x = 0; LB.y = 0;
  applyZoom(animate);
}

// Layout centre of the current image (its centre with no transform applied).
function imgCenter() {
  const img = lbCurrentImg();
  const r = img.getBoundingClientRect();
  return { x: r.left + r.width / 2 - LB.x, y: r.top + r.height / 2 - LB.y };
}

// How far the zoomed image may travel before an edge pulls away from the stage.
function panLimits(scale) {
  const img = lbCurrentImg();
  return {
    x: Math.max(0, (img.clientWidth * scale - LB.stage.clientWidth) / 2),
    y: Math.max(0, (img.clientHeight * scale - LB.stage.clientHeight) / 2),
  };
}

// Past a limit, movement is damped so the edge feels elastic, not a wall.
function rubber(v, limit) {
  if (v > limit) return limit + (v - limit) * 0.3;
  if (v < -limit) return -limit + (v + limit) * 0.3;
  return v;
}

// Zoom to `scale` keeping the image point under (px, py) fixed on screen.
function zoomAbout(scale, px, py, center) {
  const c = center || imgCenter();
  const qx = (px - c.x - LB.x) / LB.scale;
  const qy = (py - c.y - LB.y) / LB.scale;
  LB.scale = scale;
  LB.x = px - c.x - scale * qx;
  LB.y = py - c.y - scale * qy;
}

function clampPan() {
  const lim = panLimits(LB.scale);
  LB.x = lbClamp(LB.x, -lim.x, lim.x);
  LB.y = lbClamp(LB.y, -lim.y, lim.y);
}

/* ---- gestures ---- */

function trackVelocity(x, y) {
  const now = performance.now();
  const dt = now - LB.lastT;
  if (dt > 0) {
    LB.vx = 0.7 * ((x - LB.lastX) / dt) + 0.3 * LB.vx;
    LB.vy = 0.7 * ((y - LB.lastY) / dt) + 0.3 * LB.vy;
  }
  LB.lastX = x; LB.lastY = y; LB.lastT = now;
}

function beginPinch() {
  const [a, b] = [...LB.pointers.values()];
  const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
  const center = imgCenter();
  LB.mode = 'pinch';
  LB.moved = true;
  LB.base = {
    dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
    scale: LB.scale, center,
    qx: (cx - center.x - LB.x) / LB.scale,
    qy: (cy - center.y - LB.y) / LB.scale,
  };
  // A pinch that starts mid-swipe or mid-dismiss settles those first.
  setTrack(0, true);
  restoreFromDismiss(true);
  applyZoom(false);
}

function beginPan(x, y) {
  LB.mode = 'pan';
  LB.base = { x: LB.x, y: LB.y, px: x, py: y };
}

function onLbPointerDown(e) {
  if (!LB.open || LB.closing || !lbCurrentImg()) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  try { LB.stage.setPointerCapture(e.pointerId); } catch (err) {}
  LB.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  LB.pointerType = e.pointerType;

  // A new touch interrupts any settle animation where it stands.
  lbAnimate(LB.track, false);
  lbAnimate(lbCurrentImg(), false);

  if (LB.pointers.size === 2) {
    window.clearTimeout(LB.tapTimer);
    beginPinch();
  } else if (LB.pointers.size === 1) {
    LB.startX = LB.lastX = e.clientX;
    LB.startY = LB.lastY = e.clientY;
    LB.startTime = LB.lastT = performance.now();
    LB.vx = LB.vy = 0;
    LB.moved = false;
    if (LB.scale > 1.01) beginPan(e.clientX, e.clientY);
    else LB.mode = 'pending';
  }
  e.preventDefault();
}

function onLbPointerMove(e) {
  if (!LB.pointers.has(e.pointerId)) return;
  LB.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const dx = e.clientX - LB.startX;
  const dy = e.clientY - LB.startY;

  if (LB.mode === 'pinch' && LB.pointers.size >= 2) {
    const [a, b] = [...LB.pointers.values()];
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    let s = LB.base.scale * (Math.hypot(a.x - b.x, a.y - b.y) / LB.base.dist);
    if (s > LB_MAX_SCALE) s = LB_MAX_SCALE + (s - LB_MAX_SCALE) * 0.25;
    if (s < 1) s = 1 - (1 - s) * 0.5;
    LB.scale = s;
    LB.x = cx - LB.base.center.x - s * LB.base.qx;
    LB.y = cy - LB.base.center.y - s * LB.base.qy;
    applyZoom(false);
    return;
  }

  trackVelocity(e.clientX, e.clientY);

  if (LB.mode === 'pending') {
    if (Math.hypot(dx, dy) < 8) return;
    LB.moved = true;
    window.clearTimeout(LB.tapTimer);
    LB.mode = Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'dismiss';
  }

  if (LB.mode === 'swipe') {
    const atStart = LB.index === 0 && dx > 0;
    const atEnd = LB.index === LB.urls.length - 1 && dx < 0;
    setTrack(atStart || atEnd ? dx * 0.3 : dx, false);
  } else if (LB.mode === 'dismiss') {
    const progress = Math.min(1, Math.abs(dy) / (window.innerHeight * 0.5));
    const img = lbCurrentImg();
    img.style.transform = `translate3d(${dx * 0.5}px, ${dy}px, 0) scale(${1 - progress * 0.3})`;
    LB.backdrop.style.opacity = String(1 - progress * 0.9);
    LB.el.style.setProperty('--lb-chrome', String(Math.max(0, 1 - progress * 3)));
  } else if (LB.mode === 'pan') {
    if (Math.hypot(dx, dy) > 6) LB.moved = true;
    const lim = panLimits(LB.scale);
    LB.x = rubber(LB.base.x + (e.clientX - LB.base.px), lim.x);
    LB.y = rubber(LB.base.y + (e.clientY - LB.base.py), lim.y);
    applyZoom(false);
  }
}

function restoreFromDismiss(animate) {
  lbAnimate(LB.backdrop, animate);
  LB.backdrop.style.opacity = '';
  LB.el.style.removeProperty('--lb-chrome');
}

function onLbPointerUp(e) {
  if (!LB.pointers.has(e.pointerId)) return;
  LB.pointers.delete(e.pointerId);
  try { LB.stage.releasePointerCapture(e.pointerId); } catch (err) {}
  const cancelled = e.type !== 'pointerup';
  const mode = LB.mode;

  if (mode === 'pinch') {
    if (LB.pointers.size >= 2) return;
    // Settle: back inside 1×–max, edges pulled flush.
    const target = lbClamp(LB.scale, 1, LB_MAX_SCALE);
    if (target <= 1.01) {
      resetZoom(true);
    } else {
      const p = LB.pointers.size === 1
        ? [...LB.pointers.values()][0]
        : { x: e.clientX, y: e.clientY };
      if (target !== LB.scale) zoomAbout(target, p.x, p.y, LB.base.center);
      clampPan();
      applyZoom(true);
    }
    if (LB.pointers.size === 1 && LB.scale > 1.01) {
      const p = [...LB.pointers.values()][0];
      LB.startX = p.x; LB.startY = p.y;
      beginPan(p.x, p.y);
    } else {
      LB.mode = LB.pointers.size ? 'settled' : 'idle';
    }
    return;
  }

  if (LB.pointers.size > 0) return;
  LB.mode = 'idle';
  const dx = e.clientX - LB.startX;
  const dy = e.clientY - LB.startY;

  if (mode === 'swipe') {
    const w = LB.stage.clientWidth;
    let next = LB.index;
    if (!cancelled && (dx < -w * 0.18 || LB.vx < -0.35)) next += 1;
    else if (!cancelled && (dx > w * 0.18 || LB.vx > 0.35)) next -= 1;
    goTo(next, true);
    return;
  }

  if (mode === 'dismiss') {
    if (!cancelled && (Math.abs(dy) > window.innerHeight * 0.12 || Math.abs(LB.vy) > 0.5)) {
      closeLightbox();
    } else {
      applyZoom(true);
      restoreFromDismiss(true);
    }
    return;
  }

  if (mode === 'pan') {
    // Carry a little momentum, then settle inside the edges.
    if (!cancelled && performance.now() - LB.lastT < 60) {
      LB.x += LB.vx * 140;
      LB.y += LB.vy * 140;
    }
    clampPan();
    applyZoom(true);
  }

  // Tap / double-tap: a quick press that didn't travel.
  if (cancelled || LB.moved || performance.now() - LB.startTime > 350) return;
  const now = performance.now();
  const x = e.clientX, y = e.clientY;
  if (now - LB.lastTap.t < LB_TAP_MS && Math.hypot(x - LB.lastTap.x, y - LB.lastTap.y) < 40) {
    window.clearTimeout(LB.tapTimer);
    LB.lastTap.t = 0;
    if (LB.scale > 1.01) {
      resetZoom(true);
    } else {
      zoomAbout(2.5, x, y);
      clampPan();
      applyZoom(true);
    }
    return;
  }
  LB.lastTap = { t: now, x, y };
  // A single tap outside the picture closes; wait out the double-tap window.
  window.clearTimeout(LB.tapTimer);
  LB.tapTimer = window.setTimeout(() => {
    const r = lbCurrentImg() && lbCurrentImg().getBoundingClientRect();
    const onImage = r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    if (!onImage && LB.scale <= 1.01) closeLightbox();
  }, LB.pointerType === 'mouse' ? 0 : LB_TAP_MS);
}

function onLbWheel(e) {
  if (!lbCurrentImg() || LB.closing) return;
  e.preventDefault();
  // Horizontal trackpad swipe pages while un-zoomed.
  if (LB.scale <= 1.01 && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
    LB.wheelAcc += e.deltaX;
    const now = performance.now();
    if (Math.abs(LB.wheelAcc) > 60 && now - LB.wheelLock > 450) {
      goTo(LB.index + Math.sign(LB.wheelAcc), true);
      LB.wheelLock = now;
      LB.wheelAcc = 0;
    }
    return;
  }
  const target = lbClamp(LB.scale * Math.exp(-e.deltaY * 0.0022), 1, LB_MAX_SCALE);
  if (target <= 1.001) {
    resetZoom(false);
    return;
  }
  zoomAbout(target, e.clientX, e.clientY);
  clampPan();
  applyZoom(false);
}

function onLbKeydown(e) {
  if (!LB.open || LB.closing) return;
  const cx = LB.stage.getBoundingClientRect();
  const midX = cx.left + cx.width / 2, midY = cx.top + cx.height / 2;
  switch (e.key) {
    case 'Escape': e.preventDefault(); closeLightbox(); break;
    case 'ArrowLeft': e.preventDefault(); goTo(LB.index - 1, true); break;
    case 'ArrowRight': e.preventDefault(); goTo(LB.index + 1, true); break;
    case '+': case '=':
      e.preventDefault();
      zoomAbout(Math.min(LB_MAX_SCALE, LB.scale * 1.4), midX, midY);
      clampPan(); applyZoom(true);
      break;
    case '-': case '_': {
      e.preventDefault();
      const t = LB.scale / 1.4;
      if (t <= 1.001) { resetZoom(true); break; }
      zoomAbout(t, midX, midY);
      clampPan(); applyZoom(true);
      break;
    }
    case '0': e.preventDefault(); resetZoom(true); break;
  }
}

// Keep the active slide aligned and un-zoomed across viewport resize / rotation.
window.addEventListener('resize', () => {
  if (!LB.open || LB.closing) return;
  resetZoom(false);
  setTrack(0, false);
  updateLbChrome(false);
});

/* --------------------------- Boot -------------------------- */

async function render() {
  let sites;
  try {
    sites = normalizeWebsites(loadWebsites());
  } catch (err) {
    GRID.innerHTML = `<p style="color: var(--text-secondary); grid-column: 1 / -1;">Could not load websites.js — ${escapeHtml(err.message)}</p>`;
    return;
  }

  if (!Array.isArray(sites) || sites.length === 0) {
    GRID.innerHTML = `<p style="color: var(--text-secondary); grid-column: 1 / -1;">No apps yet. Add some to <code>websites.js</code>.</p>`;
    return;
  }

  let items;
  try {
    items = await Promise.all(
      sites.map(async (site) => {
        const [iconUrl, screenshots] = await Promise.all([
          findImage(`images/${encodeURIComponent(site.id)}/icon`),
          getScreenshots(site),
        ]);
        return { site, iconUrl, screenshots };
      })
    );
  } catch (err) {
    GRID.innerHTML = `<p style="color: var(--text-secondary); grid-column: 1 / -1;">Could not load app images — ${escapeHtml(err.message)}</p>`;
    return;
  }

  const frag = document.createDocumentFragment();
  items.forEach(({ site, iconUrl, screenshots }, i) => {
    frag.appendChild(createPanel(site, screenshots, iconUrl, i));
  });
  GRID.appendChild(frag);
}

initTheme();
render();
