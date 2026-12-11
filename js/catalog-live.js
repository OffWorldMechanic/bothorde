/* Live catalog: approved bots from Supabase (publishable key + RLS, explicit columns only).
   Falls back to the static catalog in js/data.js if the request fails, times out, or returns
   nothing, so the site never looks broken. Cached in sessionStorage for 5 minutes so heavy
   traffic does not hammer the free-tier API. Fires 'bh-catalog' when live data replaces the list. */
(function () {
  if (!window.BH || !BH.SB_URL || !BH.SB_KEY || !Array.isArray(BH.BOTS)) return;
  const COLS = 'id,slug,name,description,category,tier,price_cents,designer_name,icon_path';   /* anon may not read members_only (and never sees such rows); signed-in sessions add it */
  /* Signed-in visitors send their session token so the database can show members-only bots to members (RLS decides, never the browser). */
  const TOKEN = (function () { try { const v = JSON.parse(localStorage.getItem('sb-zfejbroayaodtutktvvz-auth-token') || 'null'); return v && typeof v.access_token === 'string' ? v.access_token : ''; } catch (e) { return ''; } })();
  BH.authToken = () => TOKEN;
  const CACHE_KEY = 'bh_catalog_v4' + (TOKEN ? 'm' : 'a'), TTL = 5 * 60 * 1000;
  /* Bots flagged members-only in the database. The static fallback list never shows them (we can't know if the visitor is a member);
     the live list, filtered by the database, adds them back for active members. */
  BH.STATIC_BOTS = (BH.ALL_STATIC_BOTS || BH.BOTS).slice();   // full static data (art, text) for known bots; BH.BOTS itself already excludes members-only ones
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
      price, author, sample: false, membersOnly: row.members_only === true,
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
    /* The database is the source of truth once it answers: no static fill-ins, so a members-only bot the
       visitor may not see can never come back from the static list. */
    BH.BOTS = bots;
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
      const urlFor = tok => BH.SB_URL + '/rest/v1/bots?select=' + COLS + (tok ? ',members_only' : '') + '&status=eq.approved&category=neq.marketplace&order=tier.asc,name.asc&limit=500';
      const go = tok => fetch(urlFor(tok), {
        headers: tok ? { apikey: BH.SB_KEY, Authorization: 'Bearer ' + tok, Accept: 'application/json' } : { apikey: BH.SB_KEY, Accept: 'application/json' },
        signal: ctrl ? ctrl.signal : undefined, credentials: 'omit', cache: 'no-store'
      });
      let res = await go(TOKEN);
      if (!res.ok && TOKEN) res = await go('');            // expired session: fall back to the public catalog
      if (!res.ok) return BH.catalogSource;
      const rows = await res.json();
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), rows: Array.isArray(rows) ? rows : [] })); } catch (e) {}
      apply(rows);
    } catch (e) { /* keep static catalog */ }
    finally { if (timer) clearTimeout(timer); }
    return BH.catalogSource;
  })();
})();
