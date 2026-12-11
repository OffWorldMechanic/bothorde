/* Live catalog: approved bots from Supabase (publishable key + RLS, explicit columns only).
   Falls back to the static catalog in js/data.js if the request fails, times out, or returns
   nothing, so the site never looks broken. Cached in sessionStorage for 5 minutes so heavy
   traffic does not hammer the free-tier API. Fires 'bh-catalog' when live data replaces the list. */
(function () {
  if (!window.BH || !BH.SB_URL || !BH.SB_KEY || !Array.isArray(BH.BOTS)) return;
  const COLS = 'id,slug,name,description,category,tier,price_cents,designer_name,icon_path';
  const CACHE_KEY = 'bh_catalog_v3', TTL = 5 * 60 * 1000;
  BH.STATIC_BOTS = BH.BOTS.slice();
  BH.catalogSource = 'static';

  const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const str = (v, n) => (typeof v === 'string' ? v : '').slice(0, n);

  function toBot(row) {
    if (!row || !UUID.test(row.id || '') || !SLUG.test(row.slug || '') || !row.name) return null;
    const known = BH.STATIC_BOTS.find(b => b.id === row.slug);
    const guardian = row.tier === 'guardian';
    const price = Number.isInteger(row.price_cents) && row.price_cents >= 0 ? row.price_cents / 100 : (guardian ? 5 : 2);
    const author = str(row.designer_name, 60) || 'BotHorde designer';
    const topic = str(row.category, 40).toLowerCase().replace(/[^a-z0-9-]/g, '');
    const base = known ? Object.assign({}, known) : {
      role: guardian ? 'king' : (BH.ROLES[topic] ? topic : 'fun'),
      fig: guardian ? 'king' : 'helper',
      rarity: 'common', img: null, imgMode: 'statue',
      art: { c1: '#ff2d95', c2: '#7a1fff', eye: '#19e3ff' }
    };
    return Object.assign(base, {
      id: row.slug, dbId: row.id, name: str(row.name, 80),
      desc: str(row.description, 2000) || (known ? known.desc : ''),
      cat: guardian ? 'guardian' : 'bots', topic: topic || base.topic,
      price, author, sample: false,
      icon_path: BH.iconUrl(row.icon_path) ? row.icon_path : null,
      img: known ? known.img : null,
      /* Keep buyable:false from the static listing until it is flipped after zip upload + SQL. */
      buyable: !(known && known.buyable === false),
      /* Rows here are status=approved in the database, so they are cleared for sale
         even if the static launch listing is still marked in_review. */
      review: 'approved'
    });
  }

  function apply(rows) {
    const bots = (Array.isArray(rows) ? rows : []).map(toBot).filter(Boolean);
    if (!bots.length) return false;
    /* Live (approved) bots first; real static launch listings fill in any slug the database
       does not have yet. The static list holds only real products, never samples. */
    const seen = new Set(bots.map(b => b.id));
    BH.BOTS = bots.concat(BH.STATIC_BOTS.filter(b => !seen.has(b.id)));
    BH.catalogSource = 'live';
    document.dispatchEvent(new Event('bh-catalog'));
    return true;
  }

  function cached() {
    try {
      const c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (c && Date.now() - c.t < TTL && Array.isArray(c.rows)) return c.rows;
    } catch (e) {}
    return null;
  }

  BH.catalogReady = (async function () {
    const hit = cached();
    if (hit) { apply(hit); return BH.catalogSource; }
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 6000) : 0;
    try {
      const url = BH.SB_URL + '/rest/v1/bots?select=' + COLS + '&status=eq.approved&category=neq.marketplace&order=tier.asc,name.asc&limit=500';
      const res = await fetch(url, {
        headers: { apikey: BH.SB_KEY, Accept: 'application/json' },
        signal: ctrl ? ctrl.signal : undefined, credentials: 'omit', cache: 'no-store'
      });
      if (!res.ok) return BH.catalogSource;
      const rows = await res.json();
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), rows: Array.isArray(rows) ? rows : [] })); } catch (e) {}
      apply(rows);
    } catch (e) { /* keep static catalog */ }
    finally { if (timer) clearTimeout(timer); }
    return BH.catalogSource;
  })();
})();
