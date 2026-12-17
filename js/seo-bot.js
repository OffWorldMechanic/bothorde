/* Static bot product pages (/bots/<id>.html), Dec 17 2026.
   Starts the existing animated statue icon (still figure stays as the fallback), and keeps the shown
   price and Buy button in step with the live catalog so the page always matches checkout. */
(function () {
  if (!window.BH) return;
  const art = document.querySelector('.seo-art');
  const start = () => { if (art && typeof BH.animWatch === 'function') BH.animWatch(art); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  const slug = document.body.getAttribute('data-bot') || '';
  function syncPrice() {
    const b = BH.byId && BH.byId(slug);
    if (!b || typeof b.price !== 'number' || !isFinite(b.price)) return;
    const m = BH.money(b.price);
    const p = document.querySelector('.seo-price .price'); if (p) p.textContent = m;
    const mem = document.querySelector('.seo-price .fine'); if (mem) mem.textContent = 'one-time purchase · digital download · members pay 10% less (' + BH.money(Math.round(b.price * 90) / 100) + ')';
    const btn = document.querySelector('[data-buy-slug="' + slug + '"]'); if (btn && /^Buy/.test(btn.textContent)) btn.textContent = 'Buy ' + m;
  }
  document.addEventListener('bh-catalog', syncPrice);
  if (BH.catalogSource === 'live') syncPrice();
})();
