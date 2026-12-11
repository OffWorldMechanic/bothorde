/* BotHorde ratings: live from Supabase. One 1-5 star rating per owner per bot (editable); written only through the
   rate_bot() database function, which checks ownership. No ratings = no stars. Feeds BH.ratingOf (stars on the pedestal). */
(function () {
  if (!window.BH || !BH.SB_URL) return;
  const stats = new Map();           // slug -> { n, avg }
  const mine = new Map(), owned = new Set();   // db id -> stars / owned
  let loadedAt = 0, global = { n: 0, sum: 0 };
  const tok = () => { try { const v = JSON.parse(localStorage.getItem('sb-zfejbroayaodtutktvvz-auth-token') || 'null'); return v && v.access_token || ''; } catch (e) { return ''; } };
  const get = async (path, auth) => {
    const h = { apikey: BH.SB_KEY, Accept: 'application/json' }; if (auth) h.Authorization = 'Bearer ' + auth;
    const r = await fetch(BH.SB_URL + '/rest/v1/' + path, { headers: h, credentials: 'omit', cache: 'no-store' });
    return r.ok ? r.json() : [];
  };
  BH.ratingOf = b => {
    const m = (b && b.dbId && mine.get(b.dbId)) || 0, s = b && stats.get(b.id);
    return s && s.n > 0 ? { avg: s.avg, n: s.n, mine: m, unrated: false } : { avg: 0, n: 0, mine: m, unrated: true };
  };
  BH.canRate = b => !!(b && b.dbId && owned.has(b.dbId));
  /* Weighted (Bayesian) score for ordering: a lone 5-star review can't beat a well-rated bot. */
  BH.ratingScore = b => { const r = BH.ratingOf(b), m = global.n ? global.sum / global.n : 3.5, C = 3; return (C * m + r.avg * r.n) / (C + r.n); };
  async function load() {
    const t = tok();
    const [rows, my, own] = await Promise.all([get('bot_rating_stats?select=slug,n,avg_stars&limit=1000'), t ? get('bot_ratings?select=bot_id,stars', t) : [], t ? get('owned_bots?select=bot_id', t) : []]);
    stats.clear(); global = { n: 0, sum: 0 };
    (Array.isArray(rows) ? rows : []).forEach(r => { stats.set(r.slug, { n: r.n, avg: r.avg_stars }); global.n += r.n; global.sum += r.n * r.avg_stars; });
    mine.clear(); (Array.isArray(my) ? my : []).forEach(r => mine.set(r.bot_id, r.stars));
    owned.clear(); (Array.isArray(own) ? own : []).forEach(r => owned.add(r.bot_id));
    loadedAt = Date.now();
    document.dispatchEvent(new Event('bh-rated'));
  }
  BH.ratingsReady = load().catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - loadedAt > 60000) load().catch(() => {}); });
  document.addEventListener('bh-member', () => { if (Date.now() - loadedAt > 5000) load().catch(() => {}); });

  const find = id => (BH.byId && BH.byId(id)) || (BH.MEMBER_BOTS && BH.MEMBER_BOTS.get(id)) || null;
  /* stars + count line, e.g. ★★★★☆ 4.3 · 12 ratings. Partial fill by gradient. */
  BH.starsLine = b => {
    const r = BH.ratingOf(b);
    if (r.unrated) return '<span class="rt-line rt-none"><span class="rt-stars" style="--p:0%" aria-hidden="true">★★★★★</span> <span class="fine">No ratings yet</span></span>';
    return `<span class="rt-line" aria-label="${r.avg.toFixed(1)} out of 5 stars, ${r.n} rating${r.n === 1 ? '' : 's'}"><span class="rt-stars" style="--p:${(r.avg / 5 * 100).toFixed(1)}%" aria-hidden="true">★★★★★</span> <b>${r.avg.toFixed(1)}</b> <span class="fine">· ${r.n} rating${r.n === 1 ? '' : 's'}</span></span>`;
  };
  BH.ratingBoxHTML = b => {
    const r = BH.ratingOf(b), signed = !!tok(), can = BH.canRate(b);
    let ctl;
    if (!signed) ctl = '<span class="fine">Only owners can rate. <a href="login.html">Sign in</a></span>';
    else if (!can) ctl = '<span class="fine">Only buyers who own this bot can rate it.</span>';
    else ctl = `<div class="stars-row pick" role="group" aria-label="Your rating">${[5, 4, 3, 2, 1].map(i => `<button type="button" data-rstar="${i}" data-rbot="${BH.esc(b.id)}" class="${r.mine && i <= r.mine ? 'mine' : ''}" aria-label="Rate ${i} star${i > 1 ? 's' : ''}">★</button>`).join('')}</div><span class="fine">${r.mine ? `You rated ${r.mine}★. Tap a star to change it.` : 'Tap a star to rate. One rating per bot; you can change it any time.'}</span>`;
    return `<div class="rate" data-rate-for="${BH.esc(b.id)}"><div>${BH.starsLine(b)}</div>${ctl}</div>`;
  };
  document.addEventListener('click', async ev => {
    const btn = ev.target.closest && ev.target.closest('[data-rstar]'); if (!btn) return;
    const b = find(btn.dataset.rbot); if (!b || !b.dbId) return;
    btn.disabled = true;
    try {
      const r = await fetch(BH.SB_URL + '/rest/v1/rpc/rate_bot', { method: 'POST', headers: { apikey: BH.SB_KEY, Authorization: 'Bearer ' + tok(), 'Content-Type': 'application/json' }, body: JSON.stringify({ p_bot_id: b.dbId, p_stars: +btn.dataset.rstar }) });
      if (!r.ok) { BH.toast && BH.toast('Only owners can rate this bot.'); btn.disabled = false; return; }
      await load();
      BH.toast && BH.toast('Thanks! You rated ' + btn.dataset.rstar + '★');
    } catch (e) { BH.toast && BH.toast('Couldn’t save your rating. Try again.'); }
    document.querySelectorAll('[data-rate-for]').forEach(el => { const x = find(el.dataset.rateFor); if (x) el.outerHTML = BH.ratingBoxHTML(x); });
  });
})();
