/* Build your horde: a buyer-built group of bots, shown as an animated crowd above the category wheels.
   Ken's tiers (Dec 4 2026): 3+ bots 10% off, 5+ 20% off, 10+ 30% off, on the sum of the bots' unit prices.
   Adding a pack adds its bots one by one; the horde tier then applies to the whole horde (never stacked on the pack's 25%).
   The price shown here is a preview. create-checkout recomputes it server-side from the database and charges that. */
(function () {
  if (!window.BH) return;
  const root = document.getElementById('hordeBuilder');
  if (!root) return;

  const KEY = 'horde_builder_v1';
  const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  const MIN_BUY = 2, MAX_BOTS = 40;
  const TIERS = [{ n: 10, pct: 30 }, { n: 5, pct: 20 }, { n: 3, pct: 10 }];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const STRIPE_CHECKOUT = /^https:\/\/checkout\.stripe\.com\//;

  /* ---------- state ---------- */
  let horde = load();
  let owned = new Set();          // slugs the signed-in buyer already owns
  let ownedShown = [];            // owned bots shown locked in the crowd (signed in)
  let updates = new Set();        // owned slugs with a newer approved revision
  let shownCents = 0, shownTier = 0;
  const nodes = new Map();        // slug -> crowd element

  function load() {
    try {
      const v = JSON.parse(localStorage.getItem('bh_' + KEY) || '[]');
      return Array.isArray(v) ? [...new Set(v.filter(s => typeof s === 'string' && SLUG.test(s)))] : [];
    } catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem('bh_' + KEY, JSON.stringify(horde)); } catch (e) {}
    // Lets the wheels below mirror the selection as check marks.
    document.dispatchEvent(new CustomEvent('bh-horde-change', { detail: { list: horde.slice() } }));
  }

  const botOf = slug => BH.byId(slug);
  BH.isOwned = slug => owned.has(slug);     // used by the wheels, bot cards and checkout buttons
  const isGuardian = b => !!b && b.cat === 'guardian';
  const centsOf = b => Math.round((Number(b && b.price) || (isGuardian(b) ? 5 : 2)) * 100);
  const money = c => BH.money(c / 100);

  function tierPct(n) { const t = TIERS.find(t => n >= t.n); return t ? t.pct : 0; }
  function priceOf(slugs) {
    const list = slugs.map(botOf).filter(Boolean);
    const n = list.length;
    const was = list.reduce((s, b) => s + centsOf(b), 0);
    // Ken, Dec 11: horde discounts count ONLY the new bots bought in this order, never bots the buyer already owns.
    const pct = tierPct(n);
    const afterTier = Math.round(was * (100 - pct) / 100);
    // Member 10% (Ken, Dec 10): extra 10% after the tier, round half-up to the cent (same math as create-checkout).
    const isMember = !!(BH.member && BH.member.ready && BH.member.isMember);
    const total = isMember ? Math.floor(afterTier * 0.9 + 0.5 + 1e-9) : afterTier;
    return { n, was, pct, total, save: was - afterTier, afterTier, isMember, memSave: afterTier - total };
  }
  function nextTierText(n) {
    const next = TIERS.slice().reverse().find(t => t.n > n);
    if (!next) return 'Top tier: 30% off';
    const need = next.n - n;
    return `Add ${need} more bot${need === 1 ? '' : 's'} for ${next.pct}% off`;
  }

  /* ---------- markup ---------- */
  const AV = String(BH.ASSET_V || '202612111045');
  root.innerHTML = `
    <div class="hb-head"><h2 class="tag" id="hb-h">Your horde</h2></div>
    <div class="hb-receipt" id="hbReceipt" hidden>
      <button type="button" class="hb-toggle" id="hbToggle" aria-expanded="false" aria-controls="hbDetails">
        <span class="hb-brief" id="hbBrief"></span><span class="hb-chev" aria-hidden="true">&#9662;</span>
      </button>
      <div class="hb-details" id="hbDetails" hidden>
      <ul class="hb-lines" id="hbLines" aria-label="Bots in your horde"></ul>
      <div class="hb-sum">
        <div class="hb-row" id="hbSubRow"><span>Subtotal</span><b id="hbWas">$0</b></div>
        <div class="hb-row hb-disc" id="hbDisc" hidden><span id="hbTier"></span><b id="hbSave"></b></div>
        <div class="hb-row hb-disc hb-mem" id="hbMem" hidden><span>Member 10% off</span><b id="hbMemSave"></b></div>
        <p class="hb-mem-hint fine" id="hbMemHint" hidden>Members save an extra 10% · <a href="membership.html">$4/month</a></p>
        <div class="hb-row hb-total-row"><span>Total · <span id="hbCount">0 bots</span></span><b class="hb-price" id="hbPrice">$0</b></div>
        <p class="hb-next" id="hbNext">3+ bots 10% off · 5+ bots 20% off · 10+ bots 30% off</p>
      </div>
      </div>
      <div class="hb-actions hb-actions-out">
        <button class="btn hb-buy" type="button" id="hbBuy" disabled>Buy your horde</button>
        <button class="btn hb-clear" type="button" id="hbClear" disabled>Clear horde</button>
      </div>
      <p class="hb-msg fine" id="hbMsg" role="status" aria-live="polite"></p>
      <p class="fine sale-final">All sales are final. Bots are instant digital downloads. Problem with a purchase? Contact BotHorde within 5 days.</p>
    </div>
    <div class="hb-stage" id="hbStage">
      <div class="hb-world" aria-hidden="true">
        <img class="hb-world-img" src="assets/world/horde-world-720.webp?v=${AV}" srcset="assets/world/horde-world-720.webp?v=${AV} 720w, assets/world/horde-world-1280.webp?v=${AV} 1280w" sizes="(max-width: 760px) 100vw, 1100px" width="1280" height="720" alt="" decoding="async">
        <i class="hb-sweep"></i><i class="hb-dust d1"></i><i class="hb-dust d2"></i><i class="hb-dust d3"></i><i class="hb-dust d4"></i><i class="hb-dust d5"></i>
        <img class="hb-mark" src="images/C-wildstyle-256.png?v=${AV}" width="256" height="130" alt="">
        <i class="hb-floor"></i>
      </div>
      <div class="hb-crowd" id="hbCrowd"></div>
      <div class="hb-fog" aria-hidden="true"></div>
      <p class="hb-empty" id="hbEmpty">Tap bots below to build your horde</p>
    </div>`;

  const $ = id => document.getElementById(id);
  const crowd = $('hbCrowd'), stage = $('hbStage');

  /* ---------- crowd layout: overlapping ranks, Guardians bigger, front and center ---------- */
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }
  function guardiansFirst(list) { return list.filter(isGuardian).concat(list.filter(b => !isGuardian(b))); }
  function centerOut(list) {                                  // first items in the middle, then alternate outwards
    const out = []; list.forEach((b, k) => (k % 2 ? out.push(b) : out.unshift(b)));
    return out;
  }
  function layout() {
    const W = stage.clientWidth || 600;
    const mobile = W < 560;
    const bots = ownedShown.filter(s => !horde.includes(s)).concat(horde).map(botOf).filter(Boolean);
    const n = bots.length;
    /* Team-photo layout (Ken, Dec 4): clear rows across the full width, back rows higher and a little smaller,
       each row offset half a slot so every face shows between the heads in front. Bodies may overlap, heads never. */
    /* Marble bleacher (Ken, Dec 11): one wide carved 3-tier marble platform; every bot stands at a random (but stable) spot on a random tier, feet on that tier's top face. */
    const TIERS = [   // bottom (front) tier first; y = feet band as a fraction of the picture height from its top, x = usable span
      { y0: 0.62, y1: 0.72, x0: 0.07, x1: 0.93 },   // front lips measured at ~0.108 / ~0.398 / ~0.738 of the picture height
      { y0: 0.32, y1: 0.385, x0: 0.14, x1: 0.86 },
      { y0: 0.06, y1: 0.10, x0: 0.21, x1: 0.79 }
    ];
    const ASPECT = 2.463;
    const baseSize = 0.6 * (mobile ? 120 : 150);                      /* Ken: horde photo bots 40% smaller */
    const Wb = Math.max(240, Math.min(W - 8, Math.max(mobile ? 300 : 520, n * baseSize * 0.75)));
    const Hb = Wb / ASPECT;
    const uw = TIERS.map(t => (t.x1 - t.x0) * Wb);
    const totalW = uw[0] + uw[1] + uw[2];
    /* how many bots per tier: share by width (largest remainder), then deal the bots out in a stable random order */
    const share = uw.map(w => n * w / totalW), cnt = share.map(Math.floor);
    let left = n - cnt.reduce((a, b) => a + b, 0);
    share.map((s, i) => [s - Math.floor(s), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { cnt[i]++; left--; } });
    const shuffled = bots.slice().sort((a, b) => hash('z' + a.id) - hash('z' + b.id));
    const tierOf = new Map(), perTier = [[], [], []], cap = cnt.slice();
    shuffled.forEach(b => {
      const open = [0, 1, 2].filter(t => cap[t] > 0);
      const t = open[Math.floor(hash('t' + b.id) * open.length) % open.length];
      cap[t]--; perTier[t].push(b);
    });
    const minSlot = Math.min.apply(null, perTier.map((arr, t) => arr.length ? uw[t] / arr.length : 1e9));
    const size = 0.6 * Math.max(64, Math.min(mobile ? 120 : 150, minSlot / 0.5));
    const topPad = 40;                                        // keeps the BotHorde logo (top-left) clear of heads
    const meta = id => (BH.ART_V1 && BH.ART_V1[id]) || { f: [0, 110, 0, 140], h: 40 };
    const scaleOf = t => 1 - t * 0.07;                        // higher tiers are further back, a little smaller
    const lift = size * 2 * (32 / 1024);                      // empty canvas under the feet
    const placed = [];
    perTier.forEach((arr, t) => {
      const T = TIERS[t], m = arr.length, s = scaleOf(t), slot = uw[t] / Math.max(1, m);
      arr.sort((a, b) => hash('x' + a.id) - hash('x' + b.id)).forEach((b, j) => {
        const jit = (hash('j' + b.id) - 0.5) * slot * 0.45;
        const x = (T.x0 * Wb - Wb / 2) + (j + 0.5) * slot + jit;
        const yf = T.y0 + (T.y1 - T.y0) * (0.2 + 0.8 * hash('y' + b.id));
        const feet = 4 + (1 - yf) * Hb;                       // px above the bottom of the crowd box
        placed.push({ b, t, s, x, feet });
      });
    });
    const topEdge = n ? Math.max.apply(null, placed.map(p => p.feet + (992 - meta(p.b.id).h) / 1024 * 2 * size * p.s)) : 0;
    const H = n ? Math.round(topPad + 8 + Math.max(topEdge, Hb + 8)) : Math.round(mobile ? 150 : 190);
    stage.style.setProperty('--hb-size', size + 'px');
    crowd.style.height = H + 'px';
    stage.style.minHeight = H + 'px';
    const animCap = mobile ? 6 : 12;
    let animN = 0;

    crowd.querySelectorAll('.hb-tier,.hb-bleach').forEach(t => t.remove());
    if (n) {
      const img = document.createElement('img'); img.className = 'hb-bleach'; img.setAttribute('aria-hidden', 'true'); img.alt = '';
      img.src = 'assets/layers/marble-bleacher-1280.webp?v=' + (BH.ASSET_V || '');
      img.srcset = 'assets/layers/marble-bleacher-720.webp?v=' + (BH.ASSET_V || '') + ' 720w, assets/layers/marble-bleacher-1280.webp?v=' + (BH.ASSET_V || '') + ' 1280w';
      img.sizes = Wb + 'px'; img.decoding = 'async';
      img.style.cssText = `width:${Wb.toFixed(0)}px;margin-left:${(-Wb / 2).toFixed(1)}px;bottom:4px;z-index:1`;
      crowd.appendChild(img);
    }
    placed.forEach(p => {
      const el = nodes.get(p.b.id); if (!el) return;
      el.style.setProperty('--x', p.x.toFixed(1) + 'px');
      el.style.setProperty('--b', (p.feet - lift * p.s).toFixed(1) + 'px');
      el.style.setProperty('--s', p.s.toFixed(3));
      el.style.setProperty('--bob', (-hash(p.b.id) * 3.2).toFixed(2) + 's');
      el.style.zIndex = String(Math.min(299, 10 + Math.round(p.feet)));   // always above the bleacher (z 1), below the fog (z 300); lower on the steps = nearer = in front   // lower on the steps = nearer = in front
      if (typeof BH.animFront === 'function') BH.animFront(el, animN++ < animCap);
    });
  }

  function figureHTML(b) {
    const fig = (typeof BH.figureHTML === 'function')
      ? BH.figureHTML(b, { uid: 'hb' + b.id, mode: 'crowd' })
      : BH.robot(b, 'hb' + b.id);
    return `<span class="hb-fig">${fig}</span>`;
  }

  function makeNode(b, locked) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'hb-bot' + (isGuardian(b) ? ' guardian' : '') + (locked ? ' owned' : '');
    el.dataset.slug = b.id;
    if (locked) {
      el.setAttribute('data-hb-owned', b.id);
      el.setAttribute('aria-label', b.name + ' (in your horde). Open to see updates');
      el.innerHTML = figureHTML(b) + '<i class="hb-upd" aria-hidden="true" hidden>&#8593;</i><i class="hb-lock" aria-hidden="true"></i>';
    } else {
      el.setAttribute('data-hb-remove', b.id);
      el.setAttribute('aria-label', 'Remove ' + b.name + ' from your horde');
      el.innerHTML = figureHTML(b);
    }
    crowd.appendChild(el);
    nodes.set(b.id, el);
    if (typeof BH.animWatch === 'function') BH.animWatch(el);
    return el;
  }

  /* Fly / hop from the source (the button or wheel figure that was tapped) into the crowd spot. */
  function flyIn(el, from) {
    if (reduce.matches || !from || typeof el.animate !== 'function') {
      el.classList.add('pop'); setTimeout(() => el.classList.remove('pop'), 500); return;
    }
    const a = from.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const dx = (a.left + a.width / 2) - (b.left + b.width / 2);
    const dy = (a.top + a.height / 2) - (b.top + b.height / 2);
    const end = getComputedStyle(el).transform;
    const base = end === 'none' ? '' : end;
    el.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(.35)`, opacity: .2 },
      { transform: `translate(${dx * .45}px, ${dy * .45 - 70}px) scale(.9)`, opacity: 1, offset: .55 },
      { transform: `translate(0, -14px) ${base}`.trim(), offset: .82 },
      { transform: base || 'none' }
    ], { duration: 780, easing: 'cubic-bezier(.2,.8,.25,1)' });
  }

  function flyOut(el, done) {
    if (reduce.matches || typeof el.animate !== 'function') { el.remove(); done && done(); return; }
    const t = getComputedStyle(el).transform;
    const base = t === 'none' ? '' : t;
    const anim = el.animate([
      { transform: base || 'none', opacity: 1 },
      { transform: `translate(0, 40px) scale(.2) rotate(12deg)`, opacity: 0 }
    ], { duration: 380, easing: 'ease-in' });
    anim.onfinish = () => { el.remove(); done && done(); };
  }

  /* ---------- totals ---------- */
  function countUp(el, from, to) {
    if (reduce.matches || from === to) { el.textContent = money(to); return; }
    const t0 = performance.now(), dur = 520;
    (function step(t) {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = money(Math.round(from + (to - from) * e));
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  function renderChips() {
    const ul = $('hbLines');
    ul.innerHTML = horde.map(botOf).filter(Boolean).map(b => {
      const raw = BH.safeImg(b.img) || '';
      const thumb = raw.replace('-512.webp', '-256.webp');
      const nm = (n => String(n).replace(' (Preview)', '').replace(/:\s*Historical Portrayal\s*$/i, '').replace(/,.*$/, '').trim())(b.name);
      const img = (BH.art && BH.art(b)) ? `<span class="hb-chip">${BH.statueImg(b, '40px')}</span>` : (thumb ? `<img src="${BH.esc(thumb)}" alt="" width="40" height="40" decoding="async">` : `<span></span>`);
      return `<li class="hb-line${isGuardian(b) ? ' guardian' : ''}">${img}<span class="hb-line-name">${BH.esc(nm)}</span><b class="hb-line-price">${BH.esc(money(centsOf(b)))}</b><button type="button" data-hb-remove="${BH.esc(b.id)}" aria-label="Remove ${BH.esc(nm)} from your horde">✕</button></li>`;
    }).join('');
  }

  function renderTotals() {
    renderChips();
    const p = priceOf(horde);
    $('hbReceipt').hidden = p.n === 0;
    $('hbCount').textContent = `${p.n} bot${p.n === 1 ? '' : 's'}`;
    const brief = $('hbBrief');
    if (brief) brief.textContent = `${p.n} bot${p.n === 1 ? '' : 's'} · ${money(p.total)}${(p.pct > 0 || p.isMember) ? ` (${[p.pct > 0 ? p.pct + '% off' : '', p.isMember ? 'member 10% off' : ''].filter(Boolean).join(' + ')})` : ''}`;
    countUp($('hbPrice'), shownCents, p.total);
    shownCents = p.total;
    const disc = $('hbDisc'), tier = $('hbTier'), save = $('hbSave'), was = $('hbWas'), sub = $('hbSubRow');
    was.textContent = money(p.was);
    sub.hidden = !(p.save > 0);
    if (p.save > 0) {
      disc.hidden = false;
      tier.textContent = `${p.pct}% horde discount`;
      save.textContent = '−' + money(p.save);
    } else {
      disc.hidden = true;
      tier.textContent = '';
      save.textContent = '';
    }
    shownTier = p.pct;
    const mem = $('hbMem');
    if (mem) { mem.hidden = !(p.isMember && p.memSave > 0); $('hbMemSave').textContent = p.memSave > 0 ? '−' + money(p.memSave) : ''; }
    const hint = $('hbMemHint');
    if (hint) hint.hidden = !(p.n > 0 && !p.isMember);
    $('hbNext').textContent = p.n ? nextTierText(p.n) : '3+ bots 10% off · 5+ bots 20% off · 10+ bots 30% off';
    const note = $('hbNote');
    const only = p.n === 1 && isGuardian(botOf(horde[0]));
    if (note) note.hidden = !only;
    const buy = $('hbBuy');
    const blocked = horde.some(s => { const b = botOf(s); return b && typeof BH.isBuyable === 'function' && !BH.isBuyable(b); });
    buy.disabled = p.n < 1 || blocked;
    buy.textContent = blocked ? 'Opening soon' : (p.n >= MIN_BUY ? `Buy your horde ${money(p.total)}` : (p.n === 1 ? `Buy this bot ${money(p.total)}` : 'Buy your horde'));
    if (blocked) say('Some bots in your horde aren’t for sale yet. You can leave them in the horde, or remove them to check out the rest.');
    $('hbClear').disabled = p.n === 0;
    $('hbEmpty').hidden = p.n > 0 || ownedShown.length > 0;
    root.classList.toggle('has-bots', p.n > 0 || ownedShown.length > 0);
  }

  /* ---------- add / remove ---------- */
  function addBots(slugs, from) {
    const added = [], skippedOwned = [], dup = [];
    slugs.forEach(slug => {
      const b = botOf(slug);
      if (!b || b.soon || !SLUG.test(slug)) return;
      if (horde.includes(slug)) { dup.push(b); return; }
      if (owned.has(slug) && !(BH.canBuyRev && BH.canBuyRev(slug))) { skippedOwned.push(b); return; }
      if (horde.length >= MAX_BOTS) return;
      horde.push(slug);
      const el = makeNode(b);
      added.push({ b, el });
    });
    save(); layout();
    added.forEach(({ el }, i) => setTimeout(() => flyIn(el, from), reduce.matches ? 0 : i * 90));
    renderTotals(); syncButtons();
    const msg = [];
    if (skippedOwned.length) {
      // Visible right where the customer tapped (toast), not only a line near the top of the page.
      if (skippedOwned.length === 1) BH.ownedNotice(skippedOwned[0]);
      else BH.toast(skippedOwned.length + ' of these bots are already in your deck, so they were skipped.', { href: 'console.html#deck', label: 'My Deck' });
    }
    if (!added.length && dup.length && !skippedOwned.length) msg.push(dup.length === 1 ? `${dup[0].name} is already in your horde.` : 'Those bots are already in your horde.');
    say(msg.join(' '));
    return added.length;
  }

  function removeBot(slug) {
    if (ownedShown.includes(slug)) return;          // owned bots stay locked in
    const el = nodes.get(slug);
    horde = horde.filter(s => s !== slug);
    nodes.delete(slug);
    save();
    if (el) flyOut(el, () => layout());
    layout(); renderTotals(); syncButtons();
  }

  function clearHorde() {
    const els = horde.map(s => nodes.get(s)).filter(Boolean);   // only new picks; owned bots stay
    horde.forEach(s => nodes.delete(s));
    horde = []; save();
    els.forEach((el, i) => setTimeout(() => flyOut(el), reduce.matches ? 0 : i * 35));
    setTimeout(() => layout(), reduce.matches ? 0 : els.length * 35 + 400);
    renderTotals(); syncButtons(); say(els.length ? 'Horde cleared. Start again whenever you like.' : '');
  }

  function say(t) {
    const m = $('hbMsg'); m.textContent = t || '';
    // The message line sits in the horde card at the top of the page; on a phone the buyer is usually scrolled down at the wheels.
    if (t && !/^Opening secure checkout/.test(t)) { const r = m.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) BH.toast(t); }
  }

  /* ---------- "Add to horde" buttons on wheels, pack cards and the bot card ---------- */
  function addBtnHTML(attr, id, label, small) {
    const inIt = attr === 'data-hb-add' && horde.includes(id);
    return `<button class="btn ghost hb-add${small ? ' small' : ''}${inIt ? ' in' : ''}" type="button" ${attr}="${BH.esc(id)}">${inIt ? '✓ In your horde' : label}</button>`;
  }

  function decorateWheels() { /* Wheels use tap-to-check now (js/ring.js pick mode); no per-row Add button. */ }

  function frontBotOf(row) {
    // The front figure is the visible ring item nearest the middle of the stage.
    const stageEl = row.querySelector('.stage'); if (!stageEl) return null;
    const mid = stageEl.getBoundingClientRect().left + stageEl.clientWidth / 2;
    let best = null, bd = Infinity;
    row.querySelectorAll('.ring3d .item[data-bot-id]').forEach(it => {
      const r = it.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - mid) + (1 - parseFloat(it.style.opacity || '1')) * 400;
      if (d < bd) { bd = d; best = it; }
    });
    const b = best && botOf(best.dataset.botId);
    return b ? { bot: b, el: best } : null;
  }

  function decoratePacks() {
    document.querySelectorAll('#packs .pack-card').forEach(card => {
      const actions = card.querySelector('.pack-actions');
      if (!actions || actions.querySelector('.hb-add')) return;
      const id = card.id.replace(/^pack-/, '');
      const pack = (BH.PACKS || []).find(p => p.id === id); if (!pack) return;
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn ghost hb-add';
      btn.setAttribute('data-hb-add-pack', id);
      actions.appendChild(btn);
    });
    syncButtons();
  }

  function decorateModal() {
    const foot = document.querySelector('#botcard .bc-foot');
    if (!foot || foot.querySelector('.hb-add')) return;
    const buy = foot.querySelector('[data-buy-slug]');
    const slug = buy ? buy.getAttribute('data-buy-slug') : null;
    if (!slug) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = addBtnHTML('data-hb-add', slug, '＋ Add to horde');
    foot.appendChild(tmp.firstChild);
  }

  function syncButtons() {
    document.querySelectorAll('[data-hb-add]').forEach(btn => {
      const on = horde.includes(btn.getAttribute('data-hb-add'));
      btn.classList.toggle('in', on);
      const t1 = on ? '✓ In your horde' : '＋ Add to horde';
      if (btn.textContent !== t1) btn.textContent = t1;
    });
    document.querySelectorAll('[data-hb-add-pack]').forEach(btn => {
      const pack = (BH.PACKS || []).find(p => p.id === btn.getAttribute('data-hb-add-pack'));
      const all = pack && (pack.members || []).filter(s => botOf(s)).every(s => horde.includes(s) || owned.has(s));
      btn.classList.toggle('in', !!all);
      const t2 = all ? '✓ Pack in your horde' : '＋ Add pack to horde';
      if (btn.textContent !== t2) btn.textContent = t2;
    });
  }

  /* ---------- checkout ---------- */
  function sessionToken() {
    try { const v = JSON.parse(localStorage.getItem('sb-zfejbroayaodtutktvvz-auth-token') || 'null'); return v && typeof v.access_token === 'string' ? v.access_token : ''; } catch (e) { return ''; }
  }
  const ERRORS = {
    sign_in_required: 'Please sign in to buy your horde.',
    confirm_your_email_first: 'Please confirm your email first. Check your inbox for the link we sent.',
    slow_down: 'Too many checkout attempts. Please wait about 10 minutes and try again.',
    checkout_not_open: 'Checkout isn’t open yet, so nothing was charged.',
    not_for_sale: 'One of the bots in your horde isn’t available to buy right now. Remove it and try again.',
    horde_too_small: 'A horde needs at least 2 new bots (or 1 when you already own 2 or more).',
    horde_bots_unavailable: 'Some bots in your horde aren’t available to buy yet. Remove them and try again.',
    checkout_unavailable: 'Checkout is unavailable right now. Please try again in a minute.'
  };
  /* One bot checked: buy it through the normal single-bot Buy button (same flow as the bot cards,
     including the Guardian free-bot picker). create-checkout's horde mode needs 2+ bots. */
  function buySingle(btn) {
    const b = botOf(horde[0]); if (!b) return;
    if (typeof BH.isBuyable === 'function' && !BH.isBuyable(b)) { say('This bot isn’t for sale yet. Opening soon.'); return; }
    const proxy = document.createElement('button');
    proxy.type = 'button'; proxy.hidden = true;
    proxy.setAttribute('data-buy-slug', b.id);
    if (b.cat === 'guardian') proxy.setAttribute('data-buy-guardian', '1');
    if (b.dbId) proxy.setAttribute('data-buy-bot', b.dbId);
    const done = BH.busy(btn, 'Opening secure checkout…'); if (!done) return;
    // startCheckout keeps its own busy flag on the proxy; the real Buy button stays locked until Stripe opens or an error comes back.
    BH.startCheckout(proxy, undefined, msg => { done(); say(msg); }).then(() => { if (!proxy.dataset.busy) done(); });
  }
  async function buyHorde() {
    const btn = $('hbBuy');
    if (horde.some(s => { const b = botOf(s); return b && typeof BH.isBuyable === 'function' && !BH.isBuyable(b); })) {
      say('Some bots in your horde aren’t for sale yet. Remove them to check out, or wait until they open.');
      return;
    }
    if (horde.length === 1) { buySingle(btn); return; }   // one new bot never gets a horde discount (owned bots don't count)
    if (horde.length < MIN_BUY) return;
    const token = sessionToken();
    if (!token) { location.assign('login.html?msg=signin'); return; }
    const done = BH.busy(btn, 'Opening secure checkout…'); if (!done) return;
    say('Opening secure checkout…');
    let opening = false;
    try {
      const res = await fetch(BH.SB_URL + '/functions/v1/create-checkout', {
        method: 'POST',
        headers: { apikey: BH.SB_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ horde: horde.slice() }), credentials: 'omit', cache: 'no-store'
      });
      let body = null; try { body = await res.json(); } catch (e) {}
      if (res.status === 401) { location.assign('login.html?msg=signin'); return; }
      const url = body && typeof body.url === 'string' ? body.url : '';
      if (!res.ok || !STRIPE_CHECKOUT.test(url)) {
        const bad = body && Array.isArray(body.unavailable) ? body.unavailable.map(s => (botOf(s) || {}).name || s) : [];
        say((ERRORS[body && body.error] || 'Could not start checkout. Please try again.') + (bad.length ? ' (' + bad.join(', ') + ')' : ''));
        return;
      }
      opening = true; location.assign(url);
    } catch (e) { say('Couldn’t reach checkout. Check your connection and try again.'); }
    finally { if (!opening) { done(); renderTotals(); } }
  }

  async function loadOwned() {
    const token = sessionToken();
    if (!token) return;
    try {
      const h = { apikey: BH.SB_KEY, Authorization: 'Bearer ' + token, Accept: 'application/json' };
      const [o, b] = await Promise.all([
        fetch(BH.SB_URL + '/rest/v1/owned_bots?select=bot_id', { headers: h, credentials: 'omit', cache: 'no-store' }).then(r => r.ok ? r.json() : []),
        fetch(BH.SB_URL + '/rest/v1/bots?select=id,slug&status=eq.approved&limit=500', { headers: h, credentials: 'omit', cache: 'no-store' }).then(r => r.ok ? r.json() : [])
      ]);
      const slugById = new Map((b || []).map(r => [r.id, r.slug]));
      owned = new Set((o || []).map(r => slugById.get(r.bot_id)).filter(Boolean));
      // Drop bots the buyer already owns from a saved horde.
      const drop = horde.filter(s => owned.has(s) && !(BH.canBuyRev && BH.canBuyRev(s)));
      if (drop.length) { drop.forEach(s => { const el = nodes.get(s); if (el) el.remove(); nodes.delete(s); }); horde = horde.filter(s => !owned.has(s)); save(); }
      showOwned();
      syncButtons();
      document.dispatchEvent(new CustomEvent('bh-owned', { detail: { owned: [...owned] } }));
    } catch (e) { /* leave as is */ }
  }

  /* Owned bots stand in the crowd, locked in. Tap one to see its revision (js/member.js). */
  function showOwned() {
    ownedShown = [...owned].filter(s => botOf(s));
    ownedShown.forEach(s => { if (!nodes.has(s)) makeNode(botOf(s), true); });
    setUpdates(updates);
    layout(); renderTotals();
  }
  function setUpdates(set) {
    updates = new Set(set || []);
    ownedShown.forEach(s => { const el = nodes.get(s); const i = el && el.querySelector('.hb-upd'); if (i) i.hidden = !updates.has(s); if (el) el.classList.toggle('has-upd', updates.has(s)); });
  }

  /* ---------- events ---------- */
  document.addEventListener('click', ev => {
    const t = ev.target;
    const ow = t.closest && t.closest('[data-hb-owned]');
    if (ow) { ev.preventDefault(); document.dispatchEvent(new CustomEvent('bh-owned-tap', { detail: { slug: ow.getAttribute('data-hb-owned') } })); return; }
    const rm = t.closest && t.closest('[data-hb-remove]');
    if (rm) { ev.preventDefault(); removeBot(rm.getAttribute('data-hb-remove')); return; }
    const one = t.closest && t.closest('[data-hb-add]');
    if (one) {
      ev.preventDefault(); ev.stopPropagation();
      const slug = one.getAttribute('data-hb-add');
      if (horde.includes(slug)) { removeBot(slug); return; }
      addBots([slug], one);
      return;
    }
    const front = t.closest && t.closest('[data-hb-add-front]');
    if (front) {
      ev.preventDefault();
      const row = front.closest('.wheel-row');
      const f = row && frontBotOf(row);
      if (!f) { say('Spin the row so a bot is in front, then add it.'); return; }
      if (horde.includes(f.bot.id)) { say(`${f.bot.name} is already in your horde.`); return; }
      addBots([f.bot.id], f.el);
      return;
    }
    const pk = t.closest && t.closest('[data-hb-add-pack]');
    if (pk) {
      ev.preventDefault();
      const pack = (BH.PACKS || []).find(p => p.id === pk.getAttribute('data-hb-add-pack'));
      if (pack) addBots((pack.members || []).slice(), pk.closest('.pack-card'));
      return;
    }
  }, true);
  $('hbClear').addEventListener('click', clearHorde);
  $('hbBuy').addEventListener('click', buyHorde);
  addEventListener('resize', () => layout());

  const mo = new MutationObserver(() => {
    mo.disconnect();
    try { decorateWheels(); decoratePacks(); decorateModal(); } finally { mo.observe(document.body, { childList: true, subtree: true }); }
  });
  mo.observe(document.body, { childList: true, subtree: true });
  document.addEventListener('bh-catalog', () => {
    // Drop saved slugs that no longer exist in the catalog.
    const before = horde.length;
    horde = horde.filter(s => botOf(s));
    if (horde.length !== before) { save(); [...nodes.keys()].forEach(s => { if (!horde.includes(s)) { nodes.get(s).remove(); nodes.delete(s); } }); }
    horde.forEach(s => { if (!nodes.has(s)) makeNode(botOf(s)); });
    if (owned.size) showOwned();
    layout(); renderTotals(); decorateWheels(); decoratePacks(); syncButtons();
  });

  // initial paint (saved horde)
  horde = horde.filter(s => botOf(s));
  horde.forEach(s => makeNode(botOf(s)));
  layout(); renderTotals(); decorateWheels(); decoratePacks(); syncButtons();
  document.addEventListener('bh-member', () => renderTotals());   // member 10% line

  loadOwned();

  BH.hordeBuilder = { add: addBots, remove: removeBot, clear: clearHorde, price: () => priceOf(horde), list: () => horde.slice(),
    owned: () => [...owned], setUpdates, reloadOwned: loadOwned };
  const tg = $('hbToggle');
  if (tg) tg.addEventListener('click', () => {
    const open = tg.getAttribute('aria-expanded') === 'true';
    tg.setAttribute('aria-expanded', String(!open));
    $('hbDetails').hidden = open;
  });
})();
