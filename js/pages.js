/* BotHorde content pages: layout + small static widgets. No network calls, no data collection. */
(function () {
  const page = document.body.getAttribute('data-page') || '';
  if (document.getElementById('hdr')) BH.layout(page);
  const $ = id => document.getElementById(id);
  const clampInt = (v, lo, hi) => { v = parseInt(v, 10); return isNaN(v) ? lo : Math.max(lo, Math.min(hi, v)); };

  /* Price-your-horde calculator (pricing.html). Counts only the new bots in this order.
     Horde discounts: 3+ bots 10% off, 5+ 20% off, 10+ 30% off; optional $4/month member extra 10% off
     (same math as js/horde-builder.js and create-checkout). No separate Guardian tier. */
  const slots = $('slots');
  if (slots) {
    const MAX = 12, SHOW = 6;
    const pool = () => BH.BOTS.filter(b => b.cat !== 'guardian' && !b.membersOnly);
    let n = 3;
    const out = $('hzCount'), rc = $('receipt'), memBox = $('hzMember');
    const cents = b => Math.round((Number(b && b.price) || 2) * 100);
    const money = c => '$' + (c / 100).toFixed(2).replace(/\.00$/, '');
    const tierPct = k => k >= 10 ? 30 : k >= 5 ? 20 : k >= 3 ? 10 : 0;
    function draw() {
      const list = pool();
      n = Math.max(1, Math.min(n, MAX, list.length || MAX));
      const picks = list.slice(0, n);
      const shown = picks.slice(0, SHOW);
      slots.innerHTML = shown.map(b => `<div class="slot on">${BH.art && BH.art(b) ? BH.statueImg(b, '120px') : `<img src="${BH.esc(BH.safeImg((b.img || '').indexOf('assets/real/') === 0 ? (b.img || '').replace('-512.webp', '-256.webp') : (b.img || '').replace('assets/bots/', 'assets/bots/t/')) || BH.safeImg(b.img) || BH.iconUrl(b.icon_path))}" alt="${BH.esc(b.name)}" width="120" height="120" loading="lazy" decoding="async">`}</div>`).join('') +
        (n > SHOW ? `<div class="slot on more">+${n - SHOW} more</div>` : '') +
        (n <= SHOW ? Array.from({ length: SHOW - n }, () => '<div class="slot">open slot</div>').join('') : '');
      out.textContent = n + (n === 1 ? ' bot' : ' bots');
      const was = picks.reduce((t, b) => t + cents(b), 0);
      const pct = tierPct(n);
      const afterTier = Math.round(was * (100 - pct) / 100);
      const isMember = !!(memBox && memBox.checked);
      const total = isMember ? Math.floor(afterTier * 0.9 + 0.5 + 1e-9) : afterTier;
      rc.innerHTML = `<h3>Your horde</h3>
        ${picks.map(b => `<div class="ln"><span>${BH.esc(b.name)}</span><span>${money(cents(b))}</span></div>`).join('')}
        <div class="ln"><span>Subtotal (${n} new bot${n === 1 ? '' : 's'})</span><span>${money(was)}</span></div>
        ${pct ? `<div class="ln"><span>Horde discount (${pct}% off)</span><span>−${money(was - afterTier)}</span></div>` : ''}
        ${isMember ? `<div class="ln"><span>Member extra 10% off</span><span>−${money(afterTier - total)}</span></div>` : ''}
        <div class="ln tot"><span>Total</span><span>${money(total)}</span></div>
        <p class="fine">Example only, using standard-price bots from the catalog. You pick your own bots, and a Designer can set a different price on their own bot. Horde discounts count only the new bots in the current order. The store is open. Purchases through Stripe.</p>`;
    }
    $('hzMinus').onclick = () => { n = clampInt(n - 1, 1, MAX); draw(); };
    $('hzPlus').onclick = () => { n = clampInt(n + 1, 1, MAX); draw(); };
    if (memBox) memBox.onchange = draw;
    document.addEventListener('bh-catalog', draw);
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
