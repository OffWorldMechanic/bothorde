/* Member bot wheels (home page). Approved member bots are read live from Supabase (view member_listings), ordered by a
   weighted rating then newest, and split into wheels of CAP bots. Same ring, pedestal, animation and stars as the
   official wheels. Empty = the whole section stays hidden.
   Categories later: group by listing.trade before chunking (see groupListings). */
(function () {
  if (!window.BH) return;
  const CAP = 12;                                   // bots per member wheel (the official wheels hold 4 to 21; 12 stays readable on a 390px phone)
  const LOGO_BASE = BH.SB_URL + '/storage/v1/object/public/seller-logos/';
  const LOGO_RE = /^[a-z0-9]{16}\.(png|jpg|webp)$/, SUB_RE = /^[0-9a-f-]{36}$/;
  const FILE_OK = new Set(['icon.png', 'icon-512.png', 'icon-1024.png', 'icon-animated.webp', 'card.png']);
  BH.MEMBER_BOTS = new Map();
  const esc = s => BH.esc(String(s == null ? '' : s));
  const pub = (sub, f) => BH.ICON_BASE + sub + '/' + f;
  BH.logoUrl = p => (typeof p === 'string' && LOGO_RE.test(p)) ? LOGO_BASE + p : '';
  BH.logoHTML = (b, cls) => {
    const u = BH.logoUrl(b.logoPath);
    return u ? `<img class="sl-logo ${cls || ''}" src="${esc(u)}" alt="${esc(b.author)} logo" width="64" height="64" loading="lazy" decoding="async">`
             : `<span class="sl-logo ph ${cls || ''}" role="img" aria-label="Seller logo placeholder">${esc((b.author || '?').trim().charAt(0).toUpperCase() || '?')}</span>`;
  };

  function toBot(r) {
    if (!r || !SUB_RE.test(r.sub_id || '') || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.slug || '')) return null;
    const files = (Array.isArray(r.art_files) ? r.art_files : []).filter(f => FILE_OK.has(f));
    const has = f => files.includes(f), sub = r.sub_id;
    const b = {
      id: r.slug, dbId: r.bot_id, name: String(r.name || '').slice(0, 80), desc: String(r.description || '').slice(0, 2000),
      price: r.price_cents / 100, author: String(r.seller_name || 'a BotHorde member').slice(0, 60), trade: r.trade || '',
      rarity: 'common', cat: 'bots', member: true, logoPath: r.logo_path || '', xHandle: typeof r.x_handle === 'string' ? r.x_handle : '', xBlue: r.x_blue === true, sub, listedAt: r.listed_at || '',
      cardUrl: r.card_path ? BH.iconUrl(r.card_path) : '', hasIcon: has('icon.png')
    };
    b.memberFig = uid => {
      const still = has('icon.png') ? pub(sub, has('icon-512.png') ? 'icon-512.png' : 'icon.png') : b.cardUrl;
      const set = (has('icon-512.png') && has('icon-1024.png') && !matchMedia('(max-width:760px)').matches) ? ` srcset="${esc(pub(sub, 'icon-512.png'))} 512w, ${esc(pub(sub, 'icon-1024.png'))} 1024w" sizes="340px"` : '';
      const anim = has('icon-animated.webp') ? ` data-animp="${esc(pub(sub, 'icon-animated.webp'))}"` : '';
      const ped = `assets/layers/pedestal-512.webp?v=${BH.ASSET_V}`;
      return `<span class="bh-stack"><img class="bh-ped" src="${ped}" width="512" height="512" alt="" aria-hidden="true" decoding="async">${BH.starsLayer ? BH.starsLayer(b) : ''}` +
        `<span class="bh-fw bh-mfw${b.hasIcon ? '' : ' bh-mcard'}"${anim}><img class="bh-fig-img" src="${esc(still)}"${set} width="512" height="512" alt="${esc(b.name)}" decoding="async" draggable="false"></span></span>`;
    };
    return b;
  }
  /* one place to change when wheels are grouped by category: return [{ id, title, bots }] */
  function groupListings(bots) {
    const out = [];
    for (let i = 0; i < bots.length; i += CAP) {
      const n = out.length + 1;
      out.push({ id: 'member-' + n, title: n === 1 ? 'Member bots' : 'Member bots · ' + n, bots: bots.slice(i, i + CAP) });
    }
    return out;
  }
  function order(bots) {
    return bots.slice().sort((a, b) => (BH.ratingScore ? BH.ratingScore(b) - BH.ratingScore(a) : 0) || String(b.listedAt).localeCompare(String(a.listedAt)));
  }

  const root = document.getElementById('memberWheels');
  let list = [], mounted = [], sig = '';
  function mount() {
    if (!root || !BH.initRing) return;
    const sorted = order(list), s = sorted.map(b => b.id).join(',');
    if (s === sig && mounted.length) { mounted.forEach(m => m.inst.redraw()); return; }   // same order: only restyle (stars)
    sig = s; root.innerHTML = ''; mounted = [];
    const sec = document.getElementById('memberSection'); if (sec) sec.hidden = !sorted.length;
    groupListings(sorted).forEach((w, idx) => {
      const row = document.createElement('section');
      row.className = 'wheel-row mwheel'; row.id = 'wheel-' + w.id; row.setAttribute('aria-labelledby', 'wh-' + w.id);
      row.innerHTML = `<h3 class="wheel-label" id="wh-${w.id}">${esc(w.title)}</h3>
        <div class="stage-wrap"><div class="stage" tabindex="0" aria-label="${esc(w.title)}: rotating ring of member bots. Drag or swipe sideways to spin; tap a bot to open its listing."><div class="floor"></div><div class="ring3d"></div></div></div>`;
      root.appendChild(row);
      mounted.push({ w, inst: BH.initRing(row.querySelector('.stage'), w.bots, id => BH.openMemberListing(id), { pick: true, onPick: id => BH.openMemberListing(id), caption: w.title, start: (idx + 5) * 22 }) });
    });
  }
  async function load() {
    try {
      const r = await fetch(BH.SB_URL + '/rest/v1/member_listings?select=*&limit=500', { headers: Object.assign({ apikey: BH.SB_KEY, Accept: 'application/json' }, BH.authToken && BH.authToken() ? { Authorization: 'Bearer ' + BH.authToken() } : {}), credentials: 'omit', cache: 'no-store' });
      const rows = r.ok ? await r.json() : [];
      list = (Array.isArray(rows) ? rows : []).map(toBot).filter(Boolean);
      BH.MEMBER_BOTS = new Map(list.map(b => [b.id, b]));
      mount();
      const want = new URLSearchParams(location.search).get('bot');
      if (want && BH.MEMBER_BOTS.has(want) && !document.getElementById('memberbot')) BH.openMemberListing(want);
    } catch (e) { /* section stays hidden */ }
  }
  document.addEventListener('bh-rated', () => { if (list.length) mount(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && list.length) load(); });
  if (root && BH.initRing) load();
  BH.reloadMemberBots = load;

  /* The listing: stat card (with the seller's logo beside/over it), price, Buy, seller, stars and the owner's rate control. */
  BH.openMemberListing = function (id) {
    const b = BH.MEMBER_BOTS.get(id); if (!b) return;
    let d = document.getElementById('memberbot');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'memberbot'; d.className = 'botcard';
      d.addEventListener('click', e => { if (e.target === d) d.close(); });
      document.body.appendChild(d);
    }
    d.innerHTML = `<button class="bc-x" aria-label="Close" data-bc-close>✕</button>
      <div class="bc-body">
        <div class="bc-left">${b.cardUrl ? `<figure class="bc-stat mk-cardfig"><img class="bh-card" src="${esc(b.cardUrl)}" width="750" height="1106" alt="${esc(b.name)} stat card" decoding="async">${BH.logoHTML(b, 'on-card')}</figure>` : ''}</div>
        <div class="bc-side">
          <span class="cat-tag">Member bot</span>${b.trade ? ` <span class="cat-tag trade-tag">${esc(b.trade)}</span>` : ''}
          <h3>${esc(b.name)}</h3>
          <p class="mk-seller">${BH.logoHTML(b, 'small')}<span>Sold by <b>${esc(b.author)}</b></span>${BH.sellerXHTML && BH.sellerXHTML(b) ? ' ' + BH.sellerXHTML(b) : ''}</p>
          ${(b.desc || '').split(/\n\n+/).map(p => p.trim()).filter(Boolean).map(p => `<p class="bc-pitch">${esc(p)}</p>`).join('')}
          <p class="req-note">${BH.grokBadge ? BH.grokBadge('requires') + ' ' + BH.grokBadge('works') : ''}</p>
          <div class="bc-foot"><span class="price big">${BH.money(b.price)}</span>${BH.checkoutBtn ? BH.checkoutBtn(Object.assign({}, b, { buyable: true, cat: 'bots' })) : ''}</div>
          <p class="fine">Members save an extra 10%.</p>
          ${BH.ratingBoxHTML ? BH.ratingBoxHTML(b) : ''}
          <p class="fine sale-final">All sales are final. Bots are instant digital downloads. Problem with a purchase? Contact BotHorde within 5 days. Scanned and reviewed by BotHorde before listing; a scan is not a guarantee of safety.</p>
        </div></div>`;
    if (!d.open) d.showModal();
    try { const u = new URL(location.href); u.searchParams.set('bot', b.id); history.replaceState(null, '', u); } catch (e) {}
    d.onclose = () => { try { const u = new URL(location.href); u.searchParams.delete('bot'); history.replaceState(null, '', u); } catch (e) {} };
  };
})();
