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
    const pool = BH.BOTS.filter(b => b.cat !== 'guardian');
    let n = 3;
    const out = $('hzCount'), rc = $('receipt');
    function guardian() { const r = document.querySelector('input[name=gpick]:checked'); return (r && BH.byId(r.value)) || BH.BOTS.find(b => b.cat === 'guardian'); }
    function draw() {
      n = Math.min(n, pool.length);
      const g = guardian(), picks = pool.slice(0, n);
      slots.innerHTML = [g].concat(picks).map((b, i) => `<div class="slot on${i === 0 ? ' g' : ''}">${BH.art && BH.art(b) ? BH.statueImg(b, '120px') : `<img src="${BH.esc(BH.safeImg((b.img || '').indexOf('assets/real/') === 0 ? (b.img || '').replace('-512.webp', '-256.webp') : (b.img || '').replace('assets/bots/', 'assets/bots/t/')) || BH.safeImg(b.img) || BH.iconUrl(b.icon_path))}" alt="${BH.esc(b.name)}" width="120" height="120" loading="lazy" decoding="async">`}</div>`).join('') +
        Array.from({ length: MAX - n }, () => '<div class="slot">open slot</div>').join('');
      out.textContent = n + (n === 1 ? ' specialist' : ' specialists') + ' + Guardian';
      const total = G + n * S;
      if (!g) return;
      rc.innerHTML = `<h3>Your horde</h3>
        <div class="ln"><span>${BH.esc(g.name)}</span><span>${BH.money(G)}</span></div>
        ${picks.map(b => `<div class="ln"><span>${BH.esc(b.name)}</span><span>${BH.money(S)}</span></div>`).join('')}
        <div class="ln tot"><span>Total</span><span>${BH.money(total)}</span></div>
        <p class="fine">Example only. You pick your own specialists. Prices are the standard BotHorde prices; a Designer can set a different price on their own bot. The store is open. Browse. Purchases through Stripe.</p>`;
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

})();
