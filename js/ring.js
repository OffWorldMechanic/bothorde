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

/* Mark every wheel figure the signed-in buyer already owns (an OWNED pill, no check-mark, tap shows a notice). */
BH.markOwned = function (scope) {
  (scope || document).querySelectorAll('.ring3d .item[data-bot-id]').forEach(el => {
    const o = !!(BH.isOwned && BH.isOwned(el.dataset.botId));
    const nr = o && !!(BH.hasNewRev && BH.hasNewRev(el.dataset.botId));
    el.classList.toggle('owned', o);
    el.classList.toggle('newrev', nr);
  });
};
document.addEventListener('bh-owned', () => BH.markOwned());
document.addEventListener('bh-revs', () => BH.markOwned());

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
  const thumb = b => b;   /* v1 art: srcset picks 512 or 1024 itself (no 256 downgrade, so phones stay crisp) */
  let bots = [], items = [], step = 60, slots = [];
  let angle = opts.start || 0, vel = reduce ? 0 : -420, dragging = false, lastX = 0, lastT = 0, moved = 0, idleAt = 0, R = 300, front = -1;
  let auto = reduce ? 0 : 7; // deg / second
  const soonRow = !!opts.soon;
  const pickMode = !!opts.pick;   // stacked category wheels: tap a figure to check it into the horde above

  function caption(b) {
    if (!b) return;
    const name = (b.soon || soonRow) ? (opts.caption ? opts.caption + ' · coming soon' : 'Coming soon') : (n => String(n).replace(' (Preview)', '').replace(/:\s*Historical Portrayal\s*$/i, '').replace(/,.*$/, '').trim())(b.name);
    const price = (b.soon || soonRow) ? '' : ' · ' + BH.money(b.price);
    if (nowName) nowName.textContent = name + price;
    if (nowCity) nowCity.textContent = (b.soon || soonRow) ? '' : (b.city || '');
  }

  function build(list) {
    bots = list; ring.innerHTML = ''; front = -1;
    /* Ken wants each category wheel to look like the original single wheel, which carried all 16 bots packed
       around the ring. A small category (2-5 bots) is repeated evenly around the ring so it is just as full. */
    /* Each bot appears once. Small rows keep the original tight arc (step uses max(n,6)), and are not padded with repeats. */
    slots = list.slice();
    step = 360 / Math.max(slots.length, 6);
    /* Search results (opts.fit): a short row sits centred in front and stays put instead of drifting round the back. */
    if (opts.fit) { const few = slots.length <= 5; auto = (reduce || few) ? 0 : 7; if (few) angle = -((slots.length - 1) / 2) * step; }
    dirty = true; items = slots.map(b => {
      // Pick-mode wheels: a plain div holding two sibling buttons (the figure = check into horde, the small i = open card).
      const el = document.createElement(pickMode ? 'div' : 'button');
      el.className = 'item' + (b.soon ? ' soon-item' : '') + ((BH.hasFig && BH.hasFig(b)) ? ' stacked' : '');
      if (!b.soon) el.dataset.botId = b.id;
      el.style.setProperty('--tc', BH.tc(b));
      const nm = BH.esc((n => String(n).replace(' (Preview)', '').replace(/:\s*Historical Portrayal\s*$/i, '').replace(/,.*$/, '').trim())(b.name));
      // Wheel labels: drop the historical-portrayal suffix (cards keep it). If a name has a comma, use the short form before it so titles like "Kenneth MacAlpin, King of Scots" fit without an ellipsis.
      // Phone/desktop wheel labels use the short form, and drop the "Guardian " prefix (the wheel title already says Guardians).
      const shortNm = nm;
      const label = b.soon
        ? 'Coming soon'
        : b.member ? `${nm}, ${BH.money(b.price)}${b.author ? ', by ' + BH.esc(b.author) : ''} — open listing`
        : (pickMode ? `${nm}, ${BH.money(b.price)} — tap to check it into your horde` : `${nm}${b.city ? ', from ' + BH.esc(b.city) : ''}, ${BH.money(b.price)} — open bot card`);
      el.setAttribute('aria-label', label);
      if (b.soon) el.setAttribute('aria-disabled', 'true');
      const priceBit = b.soon ? '' : `<b class="lbl-price">${BH.money(b.price)}</b>`;
      const gem = (b.soon || b.member) ? '' : BH.gem(b);
      const extras = (pickMode && !b.soon) ? `<span class="pick-check" aria-hidden="true">✓</span><span class="own-pill" aria-hidden="true"><img class="own-word" src="assets/layers/owned-badge-512.webp?v=${BH.ASSET_V || ''}" srcset="assets/layers/owned-badge-512.webp?v=${BH.ASSET_V || ''} 512w, assets/layers/owned-badge-1024.webp?v=${BH.ASSET_V || ''} 1024w" sizes="(max-width:760px) 180px, 260px" width="512" height="233" alt="" decoding="async" draggable="false"><span class="own-new">New rev</span></span>` : '';
      const uid = 'r' + b.id + '-' + Math.random().toString(36).slice(2, 7);
      const fig = b.memberFig ? b.memberFig(uid) : (typeof BH.figureHTML === 'function') ? BH.figureHTML(thumb(b), { uid, mode: 'wheel' }) : BH.robot(thumb(b), uid);
      const tile = `<span class="tile">${fig}${pickMode ? '' : gem}${extras}</span><span class="lbl"><span class="lbl-name">${shortNm}</span>${b.trade && !b.soon ? `<span class="lbl-trade">${BH.esc(b.trade)}</span>` : ''}${priceBit}</span>`;
      if (pickMode && !b.soon) {
        el.innerHTML = `<button type="button" class="pick-btn" aria-pressed="false" aria-label="${nm}, ${BH.money(b.price)} — tap to check it into your horde">${tile}</button><button type="button" class="info-btn" data-info="${BH.esc(b.id)}" aria-label="Open ${nm} card" title="Open card">i</button>`;
        el.querySelector('.pick-btn').addEventListener('click', () => {
          if (moved > 6) return;
          /* Already in the buyer's deck: say so right here (toast), instead of silently doing nothing. */
          if (BH.isOwned && BH.isOwned(b.id) && !b.member && !(BH.canBuyRev && BH.canBuyRev(b.id))) { if (BH.ownedNotice) BH.ownedNotice(b); return; }
          if (opts.onPick) opts.onPick(b.id, el);
        });
        el.querySelector('.info-btn').addEventListener('click', e => { e.stopPropagation(); if (moved > 6) return; onOpen(b.id); });
      } else {
        el.innerHTML = tile;
        el.addEventListener('click', () => {
          if (moved > 6) return;
          if (b.soon || soonRow) { if (BH.toast) BH.toast('This group is coming soon.'); return; }
          onOpen(b.id);
        });
      }
      el.style.setProperty('--st', String(Math.min(items.length, 8)));
      ring.appendChild(el); return el;
    });
    /* Polish: name labels live in a flat layer over the stage, not inside the 3D ring, so they stay upright and unclipped. */
    if (stage.closest('.wheels')) {
      let lay = stage.querySelector('.lbl-layer');
      if (!lay) { lay = document.createElement('div'); lay.className = 'lbl-layer'; lay.setAttribute('aria-hidden', 'true'); stage.appendChild(lay); }
      lay.innerHTML = '';
      items.forEach(el => {
        const l = el.querySelector('.lbl'); if (!l) return;
        const ph = document.createElement('span'); ph.className = 'lbl lbl-ph'; ph.setAttribute('aria-hidden', 'true');
        ph.innerHTML = l.innerHTML; ph.style.visibility = 'hidden';
        l.parentNode.insertBefore(ph, l); l.parentNode.removeChild(l);
        lay.appendChild(l); el._lbl = l; el._ph = ph;
        l.style.setProperty('--isz', getComputedStyle(el).getPropertyValue('--isz') || '130px');
        if (el.classList.contains('stacked')) l.classList.add('lbl-stacked');
      });
    }
    if (!list.length && nowName) { nowName.textContent = 'No bots match your search'; if (nowCity) nowCity.textContent = ''; }
    size();
    if (BH.markOwned) BH.markOwned(ring);
    render();
    if (typeof BH.animWatch === 'function') BH.animWatch(ring);
    /* Show the ring only once its stills are decoded, so no figure ever pops in as an empty/blank square mid-spin. */
    const pend = [...ring.querySelectorAll('img.bh-fig-img,img.bh-ped')].filter(i => !(i.complete && i.naturalWidth));
    if (pend.length && 'decode' in HTMLImageElement.prototype) {
      ring.classList.add('pre');
      const done = () => ring.classList.remove('pre');
      Promise.race([Promise.all(pend.map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 2500))]).then(done, done);
    }
  }
  let ZK = 1;
  function size() {
    const w = stage.clientWidth;
    const mobile = matchMedia('(max-width:760px)').matches;
    R = Math.max(150, Math.min(360, w * 0.33));
    let isz = Math.max(92, Math.min(150, R * 0.44));
    isz *= 1.3;   /* Ken: animated wheel bots 30% bigger (category + member wheels, phone + desktop) */
    /* Ken (t104u): the original wheel he wants is the one from before the 1.5× phone enlargement (8599df9). */
    if (mobile && !pickMode) { R *= 1.3; isz *= 1.3; }   /* tightened Dec 10: was 1.5, side bots were cut off */
    /* Crowded rows (Health, Travel & Life has 13) overlap names on a 390px phone unless the ring is a little wider. */
    const n = (slots && slots.length) ? slots.length : 6;
    if (mobile && n > 8) {
      const need = (isz * 1.15) / (Math.sin((360 / n) * Math.PI / 180) * 1.25);
      R = Math.max(R, Math.min(190, need));
    }
    stage.style.setProperty('--isz', isz + 'px');
    /* Sharpness (Dec 12): the wheel sits under CSS perspective, where the browser rasterizes each item at its layout size and then magnifies it
       (translateZ + scale: x1.3 on phones, up to x1.6 on wide desktops), which looked soft. Each item is laid out ZK times bigger (CSS zoom, so
       borders, labels and badges grow with it) and drawn at scale / ZK, so the texture is as large as what is shown. */
    const persp = parseFloat(getComputedStyle(stage).perspective) || 1100;
    ZK = stage.closest('.wheels') ? Math.min(1.9, Math.max(1, Math.round(1.1 * persp / Math.max(persp - R, persp * 0.45) * 20) / 20)) : 1;
    stage.style.setProperty('--zk', String(ZK)); dirty = true;
    stage.style.setProperty('--floor', Math.round(R * 2.15) + 'px');
  }
  size(); addEventListener('resize', size);

  let lastA = NaN;
  function render() {
    if (angle === lastA && !dirty) return; lastA = angle; dirty = false;
    stage.style.setProperty('--wa', angle.toFixed(2) + 'deg');
    let best = -2, bi = -1;
    items.forEach((el, i) => {
      const th = angle + i * step, r = th * Math.PI / 180, c = Math.cos(r), depth = (c + 1) / 2;
      el.style.transform = `translate3d(${(Math.sin(r) * R * (mobile390 ? 1.0 : 1.25) / ZK).toFixed(1)}px,0,${(c * R / ZK).toFixed(1)}px) rotateY(${(-Math.sin(r) * 26).toFixed(1)}deg) scale(${((0.8 + 0.28 * depth) / ZK).toFixed(3)})`;
      if (pickMode && mobile390) { if (c > best) { best = c; bi = i; } }
      el.style.setProperty('--ry', (Math.sin(r) * 26).toFixed(1) + 'deg');   /* counter-rotate the name label so it stays upright */
      el.style.opacity = (0.12 + 0.88 * Math.pow(depth, 1.35)).toFixed(2);   /* clean depth falloff toward the sides */
      if (!lite) el.style.filter = c < 0 ? `brightness(${(0.55 + 0.45 * depth).toFixed(2)})` : 'none';
      el.style.pointerEvents = c < -0.25 ? 'none' : 'auto';
      el.classList.toggle('ib-off', c < 0.45);
      el.tabIndex = c > 0.5 ? 0 : -1;
      if (pickMode) { el.classList.toggle('back', c < 0.15); el.classList.toggle('side', c < 0.72); }
      const near = c > 0.6;
      if (el.dataset.animNear !== (near ? '1' : '0')) {
        el.dataset.animNear = near ? '1' : '0';
        if (typeof BH.animFront === 'function') BH.animFront(el, near);
      }
      if (c > best) { best = c; bi = i; }
    });
    if (stage.closest('.wheels')) placeLabels();
    if (bi !== front && bi >= 0) { front = bi; caption(slots[bi]); }
    // Phones: only the front bot shows its name/trade/price label, so two-line labels can never overlap (Ken, t204u).
    if (pickMode && mobile390 && bi >= 0 && (bi !== lbFront || items.some(el => !el.dataset.lb))) {
      lbFront = bi;
      items.forEach((el, i) => { el.classList.toggle('lb-hide', i !== bi); el.dataset.lb = i === bi ? 'c' : 's'; });
    }
  }
  function placeLabels() {
    const sr = stage.getBoundingClientRect();
    items.forEach(el => {
      const l = el._lbl, ph = el._ph; if (!l || !ph) return;
      const r = ph.getBoundingClientRect();
      const x = r.left + r.width / 2 - sr.left, y = r.top + r.height / 2 - sr.top;
      l.style.left = x.toFixed(1) + 'px'; l.style.top = y.toFixed(1) + 'px';
      l.style.opacity = el.style.opacity || '1';
      l.classList.toggle('lb-off', el.classList.contains('side') || el.classList.contains('lb-hide'));
      l.classList.toggle('lb-picked', el.classList.contains('picked'));
      const z = Math.round(parseFloat(el.style.zIndex) || 0); if (l._z !== z) { l.style.zIndex = String(z); l._z = z; }
    });
  }
  let lbFront = -1;
  let moving = false, settleT = 0;
  var mobile390 = matchMedia('(max-width:760px)').matches;
  let last = performance.now();
  function tick(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (!dragging) {
      angle += vel * dt; vel *= Math.pow(0.04, dt);
      if (Math.abs(vel) < 2) vel = 0;
      if (visible && t > idleAt && auto && !document.hidden && !document.querySelector('dialog[open]')) angle += auto * dt;
    }
    const mv = dragging || Math.abs(vel) >= 2;
    if (mv !== moving) {
      moving = mv; clearTimeout(settleT);
      if (mv) { if (typeof BH.animHold === 'function') BH.animHold(ring, true); }
      else settleT = setTimeout(() => { if (!moving && typeof BH.animHold === 'function') BH.animHold(ring, false); }, 450);
    }
    if (visible && !document.documentElement.classList.contains('bh-modal-open')) render(); requestAnimationFrame(tick);
  }
  const bump = () => { idleAt = performance.now() + 3500; };

  /* A finger tap on a phone jitters 5-12px, so a drag only starts after a real slop distance (touch 14px, mouse 5px).
     Below that the wheel does not turn and the tap counts as a tap (checks the bot / opens the card). */
  let startX = 0, slop = 5, panning = false, down = false;
  stage.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    dragging = true; down = true; panning = false; moved = 0; slop = e.pointerType === 'mouse' ? 5 : 14;
    startX = lastX = e.clientX; lastT = performance.now(); vel = 0; bump();
  });
  addEventListener('pointermove', e => {
    if (!dragging || !down) return;
    if (!panning) { if (Math.abs(e.clientX - startX) < slop) return; panning = true; moved = 99; lastX = e.clientX; lastT = performance.now(); stage.classList.add('drag'); return; }
    const dx = e.clientX - lastX, n_ = performance.now(), dt = Math.max(1, n_ - lastT) / 1000;
    lastX = e.clientX; lastT = n_;
    const dA = dx * 0.35; angle += dA; vel = dA / dt * 0.8; bump();
  });
  const end = () => { if (!down) return; down = false; dragging = false; stage.classList.remove('drag'); bump(); const was = panning; panning = false; setTimeout(() => { moved = 0; }, was ? 80 : 0); };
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
  /* Modern steampunk wheel: slim engraved gear-tooth track under the ring, turned by --wa (synced to the wheel rotation). */
  if (!stage.querySelector('.wheel-track')) { const tr = document.createElement('i'); tr.className = 'wheel-track'; tr.setAttribute('aria-hidden', 'true'); stage.appendChild(tr); }
  /* Steampunk entrance: once per wheel per page load, when it scrolls into view. Pedestals rise into place with a small puff of steam. */
  if (!reduce && 'IntersectionObserver' in window) {
    stage.classList.add('bh-pre');
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); stage.classList.remove('bh-pre'); stage.classList.add('bh-rise'); setTimeout(() => stage.classList.remove('bh-rise'), 1600); } }, { threshold: 0.25 });
    io.observe(stage);
    setTimeout(() => { if (stage.classList.contains('bh-pre')) { io.disconnect(); stage.classList.remove('bh-pre'); } }, 6000);
  }
  build(initial); requestAnimationFrame(tick);
  return { set(list) { vel = reduce ? 0 : -200; angle = 0; build(list); bump(); } , redraw() { build(bots); } };
};

/* Stacked category wheels (Ken, t103u/t104u): each row is the original single wheel at its original
   (pre-1.5× phone) size, frameless figure icons, a small category label, no per-row controls.
   Tap a figure = check it into the horde above; the small "i" opens the bot card. */
BH.mountWheels = function (root, onOpen, opts) {
  if (!root) return { redraw() {}, rings: [] };
  opts = opts || {};
  root.innerHTML = '';
  const rings = [];
  (BH.WHEELS || []).forEach((w, idx) => {
    const bots = (w.soon || !(w.ids || []).length)
      ? BH.soonPlaceholders(6, w.id)
      : w.ids.map(id => BH.byId(id)).filter(Boolean);
    const soon = !!(w.soon || !bots.length || bots.every(b => b.soon));
    const row = document.createElement('section');
    row.className = 'wheel-row' + (soon ? ' soon' : '') + (w.id === 'guardians' ? ' gwheel' : '');
    row.id = 'wheel-' + w.id;
    row.setAttribute('aria-labelledby', 'wh-' + w.id);
    row.innerHTML = `<h3 class="wheel-label" id="wh-${BH.esc(w.id)}">${BH.esc(w.title)}${soon ? ' <span class="soon-tag">Coming soon</span>' : ''}</h3>${w.id === 'guardians' ? `<p class="gwheel-line">${BH.esc(w.blurb)}</p>` : ''}
      <div class="stage-wrap">
        <div class="stage" tabindex="0" aria-label="${BH.esc(w.title)}: rotating ring of bots. Drag or swipe sideways to spin${soon ? '. This row is coming soon' : '; tap a figure to check it into your horde; the small i opens its card'}.">
          <div class="floor"></div>
          <div class="ring3d"></div>
        </div>
      </div>`;
    root.appendChild(row);
    const stage = row.querySelector('.stage');
    /* Stagger the idle spin so stacked rows don't turn in lockstep. */
    const inst = BH.initRing(stage, bots, onOpen, { soon: soon, caption: w.title, start: idx * 22, pick: !soon, onPick: opts.onPick });
    rings.push({ wheel: w, inst: inst, row: row });
  });
  const api = {
    rings: rings,
    redraw() { rings.forEach(r => r.inst.redraw()); api.syncPicks(); },
    /* Mirror the horde builder's selection as check marks on every copy of each figure. */
    syncPicks() {
      const inHorde = new Set(BH.hordeBuilder && BH.hordeBuilder.list ? BH.hordeBuilder.list() : []);
      root.querySelectorAll('.ring3d .item[data-bot-id]').forEach(el => {
        const on = inHorde.has(el.dataset.botId);
        el.classList.toggle('picked', on);
        const pb = el.querySelector('.pick-btn');
        if (pb) pb.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
  };
  api.syncPicks();
  return api;
};

BH.mountPacks = function (root) {
  if (!root) return;
  const packs = BH.PACKS || [];
  const anyOpen = packs.some(p => BH.packActive && BH.packActive[p.id] === true);
  root.innerHTML = `<header class="packs-head">
      <h2 class="tag" id="ph-packs">Group packs</h2>
      <p class="sub">Every group pack is just <b>$7</b>: 5 on-theme bots that team up together, plus <b>1 free bonus bot of your choice</b> (6 bots for $7). Buy 2 or 3 packs in one order and each pack gets its own free bonus bot.${anyOpen ? '' : ' Pack buying opens shortly.'}</p>
    </header>
    <div class="pack-grid" id="packRow">${packs.map(p => {
      const known = (p.members || []).map(id => BH.byId(id)).filter(Boolean);
      const faces = known.map(b => `<span class="pack-face" title="${BH.esc((n => String(n).replace(' (Preview)', '').replace(/:\s*Historical Portrayal\s*$/i, '').replace(/,.*$/, '').trim())(b.name))}">${(typeof BH.figureHTML === 'function') ? BH.figureHTML(b, { uid: 'pk' + b.id, mode: 'wheel', small: true }) : BH.robot(b, 'pk' + b.id)}</span>`).join('');
      const names = known.map(b => BH.esc((n => String(n).replace(' (Preview)', '').replace(/:\s*Historical Portrayal\s*$/i, '').replace(/,.*$/, '').trim())(b.name))).join(' · ');
      const open = !!(BH.packActive && BH.packActive[p.id] === true);
      const wasC = known.reduce((t, b) => t + Math.round((Number(b.price) || 2) * 100), 0);
      const price = `<p class="pack-price"><span class="pack-deal">${BH.esc(BH.money(p.price))}</span> ${wasC > p.price * 100 ? `<s class="pack-was">was ${BH.esc(BH.money(wasC / 100))}</s>` : ''} <span class="fine">for all ${known.length} bots</span></p><p class="pack-bonus"><b>＋ 1 free bonus bot of your choice</b> <span class="fine">(6 bots for ${BH.esc(BH.money(p.price))})</span></p>`;
      const buy = open
        ? `<button class="btn" type="button" data-buy-pack="${BH.esc(p.id)}">Buy ${known.length} bots · ${BH.esc(BH.money(p.price))}</button>`
        : `<button class="btn checkout-soon" type="button" disabled aria-disabled="true">Buy opens shortly</button>`;
      return `<article class="pack-card${open ? '' : ' soon'}" id="pack-${BH.esc(p.id)}">
        <div class="pack-faces">${faces}</div>
        <div class="pack-body">
          <h3>${BH.esc(p.name)}</h3>
          <p class="pack-blurb">${BH.esc(p.blurb)}</p>
          <p class="pack-members"><b>In this pack (${known.length} bots):</b> ${names}</p>
          ${price}
          <div class="pack-actions">${buy}</div>
          <p class="fine sale-final">All sales are final. Bots are instant digital downloads. Problem with a purchase? Contact BotHorde within 5 days.</p>
        </div>
      </article>`;
    }).join('')}</div>`;
  if (BH.hrow) BH.hrow(root.querySelector('#packRow'), 'packs');
};
