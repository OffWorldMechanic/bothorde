/* Draggable / scrollable 3D ring using plain CSS 3D transforms (no libraries, very light).
   Returns { set(bots), redraw() } so a row can swap what is on the ring.
   Each ring is scoped to its own .stage-wrap, so several rows can spin at once. */
BH.soonPlaceholders = function (n, theme) {
  const pal = ['#d4c4a8', '#c4a574', '#e8d5a3', '#9a8a6a', '#f0e6c8', '#b08d57'];
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push({
      id: 'soon-' + theme + '-' + (i + 1),
      name: 'Coming soon',
      price: 0,
      soon: true,
      rarity: 'epic',
      cat: 'bots',
      topic: 'history',
      fig: 'helper',
      role: 'historian',
      art: { c1: pal[i % pal.length], c2: '#3a2a18', eye: '#ffd400' }
    });
  }
  return out;
};

BH.initRing = function (stage, initial, onOpen, opts) {
  opts = opts || {};
  const wrap = stage.closest('.stage-wrap') || stage.parentElement;
  const ring = stage.querySelector('.ring3d');
  const nowName = wrap.querySelector('.now-name') || wrap.querySelector('.now');
  const nowCity = wrap.querySelector('.now-city');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* LITE mode (phones / coarse pointers / low-core devices): smaller 240px images, no per-item filters, render only when something moves */
  const lite = matchMedia('(max-width:760px), (pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
  if (lite) stage.classList.add('lite');
  let visible = true, dirty = true;
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; dirty = true; }, { rootMargin: '120px' }).observe(stage);
  const thumb = b => (lite && b.img) ? Object.assign({}, b, { img: (b.img.indexOf('assets/real/') === 0 ? b.img.replace('-512.webp', '-256.webp') : b.img.replace('assets/bots/', 'assets/bots/t/')) }) : b;
  let bots = [], items = [], step = 60;
  let angle = opts.start || 0, vel = reduce ? 0 : -420, dragging = false, lastX = 0, lastT = 0, moved = 0, idleAt = 0, R = 300, front = -1;
  const auto = reduce ? 0 : 7; // deg / second
  const soonRow = !!opts.soon;

  function caption(b) {
    if (!b) return;
    const name = (b.soon || soonRow) ? (opts.caption ? opts.caption + ' · coming soon' : 'Coming soon') : b.name.replace(' (Preview)', '');
    const price = (b.soon || soonRow) ? '' : ' · ' + BH.money(b.price);
    if (nowName) nowName.textContent = name + price;
    if (nowCity) nowCity.textContent = (b.soon || soonRow) ? '' : (b.city || '');
  }

  function build(list) {
    bots = list; ring.innerHTML = ''; front = -1;
    step = 360 / Math.max(list.length, 1);
    dirty = true; items = list.map(b => {
      const el = document.createElement('button');
      el.className = 'item' + (b.soon ? ' soon-item' : '');
      if (!b.soon) el.dataset.botId = b.id;
      el.style.setProperty('--tc', BH.tc(b));
      const label = b.soon
        ? 'Coming soon'
        : `${BH.esc(b.name)}${b.city ? ', from ' + BH.esc(b.city) : ''}, ${BH.money(b.price)} — open bot card`;
      el.setAttribute('aria-label', label);
      if (b.soon) el.setAttribute('aria-disabled', 'true');
      const priceBit = b.soon ? '' : `<br><b>${BH.money(b.price)}</b>`;
      const gem = b.soon ? '' : BH.gem(b);
      el.innerHTML = `<span class="tile">${BH.robot(thumb(b), 'r' + b.id)}${gem}</span><span class="lbl">${BH.esc(b.name.replace(' (Preview)', ''))}${priceBit}</span>`;
      el.addEventListener('click', () => {
        if (moved > 6) return;
        if (b.soon || soonRow) { if (BH.toast) BH.toast('This group is coming soon.'); return; }
        onOpen(b.id);
      });
      ring.appendChild(el); return el;
    });
    if (!list.length && nowName) { nowName.textContent = 'No bots match your search'; if (nowCity) nowCity.textContent = ''; }
    render();
  }
  function size() {
    const w = stage.clientWidth;
    const mobile = matchMedia('(max-width:760px)').matches;
    R = Math.max(150, Math.min(360, w * 0.33));
    let isz = Math.max(92, Math.min(150, R * 0.44));
    if (mobile) { R *= 1.5; isz *= 1.5; }
    stage.style.setProperty('--isz', isz + 'px');
    stage.style.setProperty('--floor', Math.round(R * 2.15) + 'px');
  }
  size(); addEventListener('resize', size);

  let lastA = NaN;
  function render() {
    if (angle === lastA && !dirty) return; lastA = angle; dirty = false;
    let best = -2, bi = -1;
    items.forEach((el, i) => {
      const th = angle + i * step, r = th * Math.PI / 180, c = Math.cos(r), depth = (c + 1) / 2;
      el.style.transform = `translate3d(${(Math.sin(r) * R * 1.25).toFixed(1)}px,0,${(c * R).toFixed(1)}px) rotateY(${(-Math.sin(r) * 26).toFixed(1)}deg) scale(${(0.8 + 0.28 * depth).toFixed(3)})`;
      el.style.opacity = (0.28 + 0.72 * depth).toFixed(2);
      if (!lite) el.style.filter = c < 0 ? `brightness(${(0.55 + 0.45 * depth).toFixed(2)})` : 'none';
      el.style.pointerEvents = c < -0.25 ? 'none' : 'auto';
      el.tabIndex = c > 0.5 ? 0 : -1;
      if (c > best) { best = c; bi = i; }
    });
    if (bi !== front && bi >= 0) { front = bi; caption(bots[bi]); }
  }
  let last = performance.now();
  function tick(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (!dragging) {
      angle += vel * dt; vel *= Math.pow(0.04, dt);
      if (Math.abs(vel) < 2) vel = 0;
      if (visible && t > idleAt && auto && !document.hidden && !document.querySelector('dialog[open]')) angle += auto * dt;
    }
    if (visible) render(); requestAnimationFrame(tick);
  }
  const bump = () => { idleAt = performance.now() + 3500; };

  stage.addEventListener('pointerdown', e => { dragging = true; moved = 0; lastX = e.clientX; lastT = performance.now(); vel = 0; stage.classList.add('drag'); bump(); });
  addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastX, n_ = performance.now(), dt = Math.max(1, n_ - lastT) / 1000;
    moved += Math.abs(dx); lastX = e.clientX; lastT = n_;
    const dA = dx * 0.35; angle += dA; vel = dA / dt * 0.8; bump();
  });
  const end = () => { if (!dragging) return; dragging = false; stage.classList.remove('drag'); bump(); setTimeout(() => { moved = 0; }, 0); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  stage.addEventListener('wheel', e => {
    const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    /* With stacked rows, let a vertical page-scroll pass through. Sideways swipes still spin the ring. */
    if (!horiz && Math.abs(e.deltaY) >= Math.abs(e.deltaX)) return;
    e.preventDefault();
    const d = horiz ? e.deltaX : e.deltaY;
    vel = Math.max(-260, Math.min(260, vel + d * 0.6)); bump();
  }, { passive: false });
  stage.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') rotateBy(1); else if (e.key === 'ArrowRight') rotateBy(-1); });
  function rotateBy(dir) {
    const target = Math.round((angle + dir * step) / step) * step;
    vel = 0; const from = angle, t0 = performance.now(); dragging = true; bump();
    (function anim(t) { const k = Math.min(1, (t - t0) / 380), e = 1 - Math.pow(1 - k, 3); angle = from + (target - from) * e; if (k < 1) requestAnimationFrame(anim); else dragging = false; })(t0);
  }
  wrap.querySelector('.ring-prev')?.addEventListener('click', () => rotateBy(1));
  wrap.querySelector('.ring-next')?.addEventListener('click', () => rotateBy(-1));
  wrap.querySelector('.ring-open')?.addEventListener('click', () => {
    const b = bots[front];
    if (!b) return;
    if (b.soon || soonRow) { if (BH.toast) BH.toast('This group is coming soon.'); return; }
    onOpen(b.id);
  });
  build(initial); requestAnimationFrame(tick);
  return { set(list) { vel = reduce ? 0 : -200; angle = 0; build(list); bump(); } , redraw() { build(bots); } };
};

BH.mountWheels = function (root, onOpen) {
  if (!root) return { redraw() {}, rings: [] };
  root.innerHTML = '';
  const rings = [];
  (BH.WHEELS || []).forEach((w, idx) => {
    const bots = (w.soon || !(w.ids || []).length)
      ? BH.soonPlaceholders(6, w.id)
      : w.ids.map(id => BH.byId(id)).filter(Boolean);
    const soon = !!(w.soon || !bots.length || bots.every(b => b.soon));
    const row = document.createElement('section');
    row.className = 'wheel-row' + (soon ? ' soon' : '');
    row.id = 'wheel-' + w.id;
    row.setAttribute('aria-labelledby', 'wh-' + w.id);
    const openLbl = soon ? 'Coming soon' : 'View card';
    row.innerHTML = `<header class="wheel-head">
        <h3 id="wh-${BH.esc(w.id)}">${BH.esc(w.title)}</h3>
        ${soon ? '<span class="soon-tag">Coming soon</span>' : ''}
        <p class="wheel-blurb">${BH.esc(w.blurb || '')}</p>
      </header>
      <div class="stage-wrap">
        <div class="stage" tabindex="0" aria-label="${BH.esc(w.title)}: rotating ring of bots. Drag, swipe sideways or use arrow keys to rotate${soon ? '. This row is coming soon' : '; press a figure to open its card'}.">
          <div class="floor"></div>
          <div class="ring3d"></div>
        </div>
        <div class="ring-ctl">
          <button class="btn round ring-prev" type="button" aria-label="Previous in ${BH.esc(w.title)}">◀</button>
          <div class="now" aria-live="polite"><span class="now-name">&nbsp;</span><span class="now-city"></span></div>
          <button class="btn round ring-next" type="button" aria-label="Next in ${BH.esc(w.title)}">▶</button>
          <button class="btn pink small ring-open" type="button"${soon ? ' disabled' : ''}>${openLbl}</button>
        </div>
        <p class="hint">${soon ? 'A taste of the row to come · the figures are placeholders, not for sale' : 'Drag, swipe sideways or use the arrows to spin this row · tap a figure to open its card'}</p>
      </div>`;
    root.appendChild(row);
    const stage = row.querySelector('.stage');
    /* Stagger the idle spin so stacked rows don't turn in lockstep. */
    const inst = BH.initRing(stage, bots, onOpen, { soon: soon, caption: w.title, start: idx * 22 });
    rings.push({ wheel: w, inst: inst, row: row });
  });
  return { redraw() { rings.forEach(r => r.inst.redraw()); }, rings: rings };
};

BH.mountPacks = function (root) {
  if (!root) return;
  const packs = BH.PACKS || [];
  const anyOpen = packs.some(p => BH.packActive && BH.packActive[p.id] === true);
  root.innerHTML = `<header class="packs-head">
      <h2 class="tag" id="ph-packs">Group packs</h2>
      <p class="sub">Group packs bundle a Guardian with the bots that team up with it. Every pack is 25% off the price of the bots inside.${anyOpen ? '' : ' Pack buying opens shortly.'}</p>
    </header>
    <div class="pack-grid">${packs.map(p => {
      const known = (p.members || []).map(id => BH.byId(id)).filter(Boolean);
      const faces = known.map(b => `<span class="pack-face" title="${BH.esc(b.name)}">${BH.robot(b, 'pk' + b.id)}</span>`).join('');
      const names = known.map(b => BH.esc(b.name) + (b.cat === 'guardian' ? ' (Guardian)' : '')).join(' · ');
      const open = !!(BH.packActive && BH.packActive[p.id] === true);
      const price = `<p class="pack-price"><span class="pack-deal">${BH.esc(BH.money(p.price))}</span> <s class="pack-was">was ${BH.esc(BH.money(p.was))}</s> <span class="fine">25% off</span></p>`;
      const buy = open
        ? `<button class="btn" type="button" data-buy-pack="${BH.esc(p.id)}">Buy ${BH.esc(BH.money(p.price))}</button>`
        : `<button class="btn checkout-soon" type="button" disabled aria-disabled="true">Buy opens shortly</button>`;
      return `<article class="pack-card${open ? '' : ' soon'}" id="pack-${BH.esc(p.id)}">
        <div class="pack-faces">${faces}</div>
        <div class="pack-body">
          <h3>${BH.esc(p.name)}</h3>
          <p class="pack-blurb">${BH.esc(p.blurb)}</p>
          <p class="pack-members"><b>In this pack (${known.length} bots):</b> ${names}</p>
          ${price}
          <div class="pack-actions">${buy}</div>
          <p class="fine sale-final">All sales are final. Bots are instant digital downloads.</p>
        </div>
      </article>`;
    }).join('')}</div>`;
};
