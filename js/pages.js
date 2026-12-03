/* BotHorde content pages: layout + small static widgets. No network calls, no data collection. */
(function () {
  const page = document.body.getAttribute('data-page') || '';
  if (document.getElementById('hdr')) BH.layout(page);
  const $ = id => document.getElementById(id);
  const clampInt = (v, lo, hi) => { v = parseInt(v, 10); return isNaN(v) ? lo : Math.max(lo, Math.min(hi, v)); };

  /* Build-your-horde price calculator (pricing.html). Uses BH.CATS prices only. */
  const slots = $('slots');
  if (slots) {
    const G = BH.CATS.guardian.price, S = BH.CATS.bots.price, MAX = BH.MAX_SPECIALISTS;
    const pool = ['import-mechanic', 'finance-bot', 'chef-bot', 'coder-bot', 'roman-empire'].map(BH.byId).filter(Boolean);
    let n = 3;
    const out = $('hzCount'), rc = $('receipt');
    function guardian() { const r = document.querySelector('input[name=gpick]:checked'); return BH.byId(r && r.value === 'queen-guardian' ? 'queen-guardian' : 'king-guardian'); }
    function draw() {
      const g = guardian(), picks = pool.slice(0, n);
      slots.innerHTML = [g].concat(picks).map((b, i) => `<div class="slot on${i === 0 ? ' g' : ''}"><img src="${BH.esc(BH.safeImg((b.img || '').replace('assets/bots/', 'assets/bots/t/')) || BH.safeImg(b.img) || BH.iconUrl(b.icon_path))}" alt="${BH.esc(b.name)}" width="120" height="120" loading="lazy" decoding="async"></div>`).join('') +
        Array.from({ length: MAX - n }, () => '<div class="slot">open slot</div>').join('');
      out.textContent = n + (n === 1 ? ' specialist' : ' specialists') + ' + Guardian';
      const total = G + n * S;
      rc.innerHTML = `<h3>Your horde</h3>
        <div class="ln"><span>${BH.esc(g.name)}</span><span>${BH.money(G)}</span></div>
        ${picks.map(b => `<div class="ln"><span>${BH.esc(b.name)}</span><span>${BH.money(S)}</span></div>`).join('')}
        <div class="ln tot"><span>Total</span><span>${BH.money(total)}</span></div>
        <p class="fine">Example only. Specialists shown are samples; you pick your own. Prices are the standard BotHorde prices; a Designer can set a different price on their own bot. The store opens soon.</p>`;
    }
    $('hzMinus').onclick = () => { n = clampInt(n - 1, 0, MAX); draw(); };
    $('hzPlus').onclick = () => { n = clampInt(n + 1, 0, MAX); draw(); };
    document.querySelectorAll('input[name=gpick]').forEach(r => r.onchange = draw);
    draw();
  }

  /* Designer earnings calculator (designers.html). Pure math, nothing is saved or sent. */
  const ep = $('earnPrice');
  if (ep) {
    const es = $('earnSales'), big = $('earnBig'), line = $('earnLine');
    function calc() {
      const p = clampInt(ep.value, 1, 20), s = clampInt(es.value, 0, 1000);
      $('earnPriceV').textContent = BH.money(p); $('earnSalesV').textContent = s.toLocaleString('en-US');
      const gross = p * s, you = gross * 0.75;
      big.textContent = '$' + you.toLocaleString('en-US', { minimumFractionDigits: you % 1 ? 2 : 0, maximumFractionDigits: 2 });
      line.textContent = `${s.toLocaleString('en-US')} sales × ${BH.money(p)} = ${BH.money(gross)} in sales. You keep 75%, BotHorde keeps 25%.`;
    }
    ep.oninput = es.oninput = calc; calc();
  }

  /* 404: suggest search from the path, escaped and length-limited */
  const lostQ = $('lostQ');
  if (lostQ) {
    const words = decodeURIComponent(location.pathname).replace(/\.html?$/i, '').split(/[^a-z0-9]+/i).filter(w => w && w.length < 30).slice(-3).join(' ');
    if (words) { lostQ.hidden = false; const a = lostQ.querySelector('a'); a.href = 'index.html?q=' + encodeURIComponent(words) + '#explore'; a.textContent = 'Search the horde for “' + words + '”'; }
  }

  /* Launch countdown. Target: Dec 4, 2026 00:00 America/Chicago (CST = UTC-6). Uses textContent only. */
  (function () {
    const els = document.querySelectorAll("[data-launch-count]");
    if (!els.length) return;
    const START = Date.parse("2026-12-04T06:00:00.000Z");
    function tick() {
      const ms = START - Date.now();
      let text;
      if (ms <= 0) text = "Now live";
      else {
        const s = Math.floor(ms / 1000);
        const d = Math.floor(s / 86400);
        const h = Math.floor((s % 86400) / 3600);
        const m = Math.max(1, Math.floor((s % 3600) / 60));
        if (d >= 1) text = d + " day" + (d === 1 ? "" : "s") + " left";
        else if (h >= 1) text = h + " hour" + (h === 1 ? "" : "s") + " left";
        else text = m + " minute" + (m === 1 ? "" : "s") + " left";
      }
      els.forEach(el => { el.textContent = text; });
      if (ms > 0) setTimeout(tick, ms > 3600000 ? 60000 : 1000);
    }
    tick();
  })();


  /* Gentle home-hero depth: scroll + pointer parallax.
     Off when the user prefers reduced motion. Pointer shift is desktop-only (no tilt on touch). */
  (function () {
    const hero = document.querySelector('.hero2');
    if (!hero) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    let px = 0, py = 0, sy = 0, raf = 0;
    function apply() {
      raf = 0;
      if (reduce.matches) {
        hero.style.removeProperty('--hx');
        hero.style.removeProperty('--hy');
        hero.style.removeProperty('--hs');
        return;
      }
      hero.style.setProperty('--hx', px.toFixed(1) + 'px');
      hero.style.setProperty('--hy', (sy + py).toFixed(1) + 'px');
      hero.style.setProperty('--hs', (sy * 0.3).toFixed(1) + 'px');
    }
    function tick() { if (!raf) raf = requestAnimationFrame(apply); }
    function onScroll() {
      const r = hero.getBoundingClientRect();
      sy = Math.max(-72, Math.min(72, -r.top * 0.12));
      tick();
    }
    function onMove(e) {
      if (!fine.matches) return;
      const r = hero.getBoundingClientRect();
      if (!r.width || !r.height) return;
      px = ((e.clientX - r.left) / r.width - 0.5) * 16;
      py = ((e.clientY - r.top) / r.height - 0.5) * 10;
      tick();
    }
    function onLeave() { px = 0; py = 0; tick(); }
    function bind() {
      window.removeEventListener('scroll', onScroll);
      hero.removeEventListener('pointermove', onMove);
      hero.removeEventListener('pointerleave', onLeave);
      if (reduce.matches) { apply(); return; }
      window.addEventListener('scroll', onScroll, { passive: true });
      if (fine.matches) {
        hero.addEventListener('pointermove', onMove);
        hero.addEventListener('pointerleave', onLeave);
      }
      onScroll();
    }
    if (reduce.addEventListener) reduce.addEventListener('change', bind);
    if (fine.addEventListener) fine.addEventListener('change', bind);
    bind();
  })();

})();
