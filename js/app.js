/* BotHorde prototype — shared UI. Everything here is MOCKED with localStorage; no real auth or payments. */
(function () {
  const LS = {
    get: (k, d) => { try { const v = localStorage.getItem('bh_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => localStorage.setItem('bh_' + k, JSON.stringify(v))
  };
  BH.LS = LS;
  BH.user = () => LS.get('user', null);
  BH.isMember = () => !!LS.get('member', false);


  /* keep utm_* campaign params (first touch) so sign-ups can be sorted by platform */
  (function () {
    try { const q = new URLSearchParams(location.search), u = {}; q.forEach((v, k) => { if (/^utm_/.test(k)) u[k] = v.slice(0, 80); });
      if (Object.keys(u).length && !LS.get('utm', null)) LS.set('utm', u); } catch (e) {}
  })();
  BH.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* BH.iconUrl / BH.safeImg live in js/data.js so they exist before robot.js runs. */

  /* Reusable Grok Bot account badge. Swap the mark by changing BH.GROK_LOGO. */
  BH.grokBadge = function (kind) {
    const labels = { works: 'Works with Grok Bot', requires: 'Requires a Grok Bot account' };
    const text = labels[kind] || String(kind || 'Requires a Grok Bot account');
    const src = BH.GROK_LOGO || '';
    const srcset = BH.GROK_LOGO_SRCSET ? ` srcset="${BH.esc(BH.GROK_LOGO_SRCSET)}" sizes="2.25em"` : '';
    const mark = src ? `<img class="gb-mark" src="${BH.esc(src)}"${srcset} alt="" width="36" height="36" decoding="async">` : '';
    return `<span class="gb-badge" data-kind="${BH.esc(kind || 'requires')}" role="img" aria-label="${BH.esc(text)}"><span class="gb-3d">${mark}<span class="gb-shine" aria-hidden="true"></span></span><span class="gb-text">${BH.esc(text)}</span></span>`;
  };
  BH.mountGrokBadges = function (root) {
    (root || document).querySelectorAll('[data-gb-badge]').forEach(el => {
      el.outerHTML = BH.grokBadge(el.getAttribute('data-gb-badge') || 'requires');
    });
  };


  /* EARLY ACCESS: saves locally always; also POSTs to BH.EARLY_ACCESS_URL (hidden iframe, no keys) when it is set */
  BH.joined = () => (LS.get('waitlist', [])).length > 0;
  BH.waitlistAdd = function (rec) {
    rec = Object.assign({ t: new Date().toISOString(), utm: LS.get('utm', {}) }, rec);
    const L = LS.get('waitlist', []); L.push(rec); LS.set('waitlist', L);
    if (BH.EARLY_ACCESS_URL) {
      let fr = document.getElementById('bh_ea_frame');
      if (!fr) { fr = document.createElement('iframe'); fr.name = fr.id = 'bh_ea_frame'; fr.hidden = true; fr.title = 'Early access sign-up'; document.body.appendChild(fr); }
      const f = document.createElement('form'); f.method = 'POST'; f.action = BH.EARLY_ACCESS_URL; f.target = 'bh_ea_frame'; f.hidden = true;
      const fields = { email: rec.email, referring_site: location.href, utm_source: rec.utm.utm_source || rec.source || 'bothorde.com', utm_medium: rec.utm.utm_medium || '', utm_campaign: rec.utm.utm_campaign || '' };
      if (rec.horde) fields.horde = rec.horde;
      if (rec.picks) fields.picks = rec.picks;
      Object.keys(fields).forEach(k => { const i = document.createElement('input'); i.name = k; i.value = fields[k]; f.appendChild(i); });
      document.body.appendChild(f); f.submit(); setTimeout(() => f.remove(), 3000);
    }
  };
  BH.earlyForm = function (el, opts) {
    opts = opts || {}; const id = 'ea' + Math.random().toString(36).slice(2, 7);
    el.innerHTML = `<form class="ea-form" novalidate><label class="sr" for="${id}">Email address</label>
      <div class="ea-row"><input id="${id}" type="email" name="email" required autocomplete="email" placeholder="you@example.com"><button class="btn pink" type="submit">${opts.cta || 'Get updates'}</button></div>
      <p class="fine ea-note">${opts.note || 'Requires a Grok Bot account. For ages 13 and up. Occasional updates, no spam, unsubscribe any time.'} <a href="privacy.html">Privacy</a></p>
      <p class="ea-ok" role="status" hidden>✅ You're on the list. We'll email you with BotHorde updates.</p></form>`;
    const f = el.querySelector('form'), ok = el.querySelector('.ea-ok'), row = el.querySelector('.ea-row');
    f.onsubmit = e => {
      e.preventDefault(); const em = f.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { BH.toast('Please enter a valid email'); f.email.focus(); return; }
      BH.waitlistAdd(Object.assign({ email: em, source: opts.source || 'site' }, BH._hordePick || {}, opts.extra ? opts.extra() : {}));
      row.hidden = true; el.querySelector('.ea-note').hidden = true; ok.hidden = false; if (opts.onDone) opts.onDone();
    };
  };

  /* SHARE: Web Share API with copy-link fallback. Link opens that bot's card on the home page. */
  BH.shareUrl = id => BH.SITE + '/index.html?bot=' + encodeURIComponent(id) + '&utm_source=share&utm_medium=botcard';
  BH.share = async function (id) {
    const b = BH.byId(id); if (!b) return; const url = BH.shareUrl(id);
    const text = `Meet ${b.name} on BotHorde. Build your horde, only wake who you need. #BotHorde`;
    if (navigator.share) { try { await navigator.share({ title: b.name + ' · BotHorde', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text + ' ' + url); BH.toast('Link copied. Paste it anywhere!'); }
    catch (e) { window.prompt('Copy this link:', text + ' ' + url); }
  };

  BH.toast = function (msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(BH._tt); BH._tt = setTimeout(() => t.classList.remove('show'), 2600);
  };

  /* Header hint only (no network): is there a stored Supabase session in this browser? */
  BH.signedIn = function () {
    try { const v = JSON.parse(localStorage.getItem('sb-zfejbroayaodtutktvvz-auth-token') || 'null'); return !!(v && v.access_token); } catch (e) { return false; }
  };
  /* Left-to-right swipe rows (Ken, t200u: prefers sideways scrolling over a long page). Scroll snap + arrow buttons;
     on desktop a vertical mouse wheel / trackpad scroll moves the row sideways until it reaches an end. */
  BH.hrow = function (track, label) {
    if (!track || track.dataset.hrow) return; track.dataset.hrow = '1';
    track.classList.add('hrow');
    const box = document.createElement('div'); box.className = 'hrow-box';
    track.parentNode.insertBefore(box, track); box.appendChild(track);
    const mk = (d, t) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'hrow-btn ' + d; b.setAttribute('aria-label', t + (label ? ' ' + label : '')); b.innerHTML = d === 'prev' ? '‹' : '›'; box.appendChild(b); return b; };
    const prev = mk('prev', 'Scroll left'), next = mk('next', 'Scroll right');
    const stepBy = dir => track.scrollBy({ left: dir * Math.max(200, track.clientWidth * 0.8), behavior: 'smooth' });
    prev.onclick = () => stepBy(-1); next.onclick = () => stepBy(1);
    const upd = () => { prev.disabled = track.scrollLeft < 4; next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4; };
    track.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); setTimeout(upd, 50);
    track.addEventListener('wheel', e => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;                 // trackpad sideways swipe already works
      const atEnd = (e.deltaY > 0 && track.scrollLeft + track.clientWidth >= track.scrollWidth - 2) || (e.deltaY < 0 && track.scrollLeft <= 0);
      if (atEnd) return;                                                    // let the page scroll on
      e.preventDefault(); track.scrollLeft += e.deltaY;
    }, { passive: false });
    track.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); stepBy(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); stepBy(-1); } });
    if (!track.hasAttribute('tabindex')) track.tabIndex = 0;
    BH.hrowUpdate = upd;
  };
  /* Stat-card tile for swipe rows. */
  BH.statTile = b => `<button type="button" class="stat-tile" data-open="${BH.esc(b.id)}" aria-label="Open ${BH.esc(b.name)}">${BH.art && BH.art(b) ? BH.statCardImg(b, '(max-width:760px) 58vw, 240px') : BH.robot(b, 'st' + b.id)}<span class="st-name">${BH.esc(String(b.name).replace(/:\s*Historical Portrayal\s*$/i, '').replace(/,.*$/, ''))}</span>${b.trade ? `<span class="st-trade">${BH.esc(b.trade)}</span>` : ''}<span class="st-price">${BH.money(b.price)}</span></button>`;
  /* Short display name: drops "(Preview)", the ": Historical Portrayal" suffix and anything after a comma. */
  BH.shortName = n => String(n || 'Bot').replace(' (Preview)', '').replace(/:\s*Historical Portrayal\s*$/i, '').replace(/,.*$/, '').trim();
  BH.layout = function (page) {
    const u = BH.user();
    const link = (href, label, key, cls) => `<a href="${href}"${page === key ? ' aria-current="page"' : ''}${cls ? ' class="' + cls + '"' : ''}>${label}</a>`;
    document.getElementById('hdr').outerHTML = `
    <div class="proto-bar"><span class="pb-t">Now open · purchases through Stripe</span> · <a href="index.html#explore">Browse the bots</a></div>
    <header class="site"><div class="wrap">
      <a class="logo" href="index.html" aria-label="BotHorde home"><img class="logo-img" src="images/C-wildstyle-512.png?v=202612101944" srcset="images/C-wildstyle-256.png?v=202612101944 256w, images/C-wildstyle-512.png?v=202612101944 512w" sizes="(max-width: 480px) 120px, 170px" width="512" height="259" alt="BotHorde" decoding="async"></a>
      <div class="hdr-actions">
        ${BH.signedIn() ? `<a class="btn-login" href="console.html">My horde</a>` : `<a class="btn-login" href="login.html">Log in</a>`}
        <button class="menu-btn" aria-label="Menu" aria-expanded="false" aria-controls="mainNav" id="menuBtn"><span aria-hidden="true">☰</span> <span class="mb-t">Menu</span></button>
        <nav class="main" id="mainNav" aria-label="Main menu">
          ${BH.signedIn() ? link('console.html', 'My horde', 'console') : link('login.html', 'Log in', 'login')}
          ${link('membership.html', 'Membership', 'membership')}
          ${link('install.html', 'How it works', 'how')}
          ${link('safety.html', 'Safety', 'safety')}
          ${link('faq.html', 'FAQ', 'faq')}
          ${BH.signedIn() ? '<button type="button" class="nav-out" id="navOut">Log out</button>' : ''}
        </nav>
      </div></div></header>`;
    document.getElementById('ftr').outerHTML = `
    <footer class="site"><div class="wrap">
      <div class="f-brand"><a class="logo" href="index.html" aria-label="BotHorde home"><img class="logo-img" src="images/C-wildstyle-512.png?v=202612101944" srcset="images/C-wildstyle-256.png?v=202612101944 256w, images/C-wildstyle-512.png?v=202612101944 512w" sizes="170px" width="512" height="259" alt="BotHorde" loading="lazy" decoding="async"></a>
        <p>BotHorde is how you harness a horde of bots in Grok Bot. The store is open. Browse. Purchases through Stripe.</p>
        <p class="fine disclaimer">BotHorde is an independent marketplace and is not affiliated with or endorsed by xAI, Grok or Grok Bot.</p>
        <p class="hashtag"><b>#BotHorde</b> · Follow the horde: search <b>#BotHorde</b> on X, Instagram, TikTok and YouTube</p>
        <p class="fine">Questions? <a href="mailto:help@bothorde.com">help@bothorde.com</a></p>
        <p class="fine">For AI agents: <a href="bots.json">bots.json</a> catalog · <a href="llms.txt">llms.txt</a></p></div>
      <nav class="f-links" aria-label="Footer"><b>Trust</b>
        <a href="terms.html">Terms of Service</a><a href="privacy.html">Privacy Policy</a><a href="seller-terms.html">Seller Terms</a><a href="safety.html">How we keep bots safe</a><a href="/.well-known/security.txt">Report a security issue</a></nav>
      <nav class="f-links" aria-label="Help"><b>Help</b>
        <a href="install.html">Install guide</a><a href="faq.html">FAQ</a><a href="pricing.html">Pricing</a><a href="membership.html">Membership</a><a href="member-bots.html">Member bots</a><a href="about.html">About BotHorde</a><a href="mailto:help@bothorde.com">help@bothorde.com</a></nav>
      <nav class="f-links" aria-label="Explore"><b>Explore</b>
        <a href="index.html#explore">Browse bots</a><a href="install.html">How it works</a><a href="sell.html">Sell a bot</a><a href="login.html#designer">Become a Designer</a><a href="login.html">Sign in</a><a href="index.html#early">Get updates</a></nav>
    </div></footer>`;
    const mb = document.getElementById('menuBtn'), nav = document.getElementById('mainNav');
    mb.onclick = () => { const o = nav.classList.toggle('open'); mb.setAttribute('aria-expanded', o); };
    nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
      nav.classList.remove('open');
      mb.setAttribute('aria-expanded', 'false');
    }));
    const close = () => { nav.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); };
    document.addEventListener('click', e => { if (nav.classList.contains('open') && !e.target.closest('.hdr-actions')) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    const out = document.getElementById('navOut');
    if (out) out.onclick = async () => {
      try { if (BH.sb && BH.sb.auth) await BH.sb.auth.signOut({ scope: 'local' }); } catch (e) {}
      try { localStorage.removeItem('sb-zfejbroayaodtutktvvz-auth-token'); } catch (e) {}
      location.href = 'index.html';
    };
    BH.mountGrokBadges();
  };

  /* collectible card (shared by grid + modal) */
  BH.gem = b => `<span class="gem g-${BH.esc(b.rarity)}" title="${BH.esc(b.rarity)}"><i></i></span>`;
  /* Security review gate: listings with review 'in_review' are shown but never purchasable or downloadable. */
  /* Listings are built only from revisions Security cleared (review 'cleared_security').
     A bot still under review is listed, but is not purchasable. */
  BH.inReview = b => !!b && b.review === 'in_review';
  BH.revLabel = b => b && /^\d+\.\d+\.\d+$/.test(b.revision || '') ? 'r' + b.revision : '';
  BH.shaOk = b => !!b && /^[0-9a-f]{64}$/.test(b.sha256 || '');
  BH.revTag = b => BH.revLabel(b) ? '<div class="rev-row"><span class="rev-tag">' + BH.esc(BH.revLabel(b)) + (b.review === 'cleared_security' ? ' · Security cleared' : '') + '</span></div>' : '';
  BH.fileInfo = b => (BH.revLabel(b) || BH.shaOk(b)) ? `<div class="file-info">${BH.zipIcon ? BH.zipIcon(b) : ''}
            ${BH.revLabel(b) ? `<p><b>Revision:</b> ${BH.esc(BH.revLabel(b))}${b.review === 'cleared_security' ? ' <span class="ok-tag">Security cleared</span>' : ''}</p>` : ''}
            ${BH.shaOk(b) ? `<p><b>SHA-256 of the zip:</b></p><code class="sha">${BH.esc(b.sha256)}</code><p class="fine">After you download, compare this fingerprint with your file to confirm it is the reviewed version.</p>` : ''}
          </div>` : '';
  /* Checkout switch. false = every Buy button is a disabled "Checkout opens soon".
     Go-live: live Stripe keys in Supabase, then set BH.CHECKOUT_OPEN = true. The server also
     refuses real (non-test) bots while its Stripe key is a test key (403 checkout_not_open). */
  const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  BH.CHECKOUT_OPEN = true;
  /* buyable:false in bots.json / js/listings.js: shown on the wheels, not for sale yet (waiting on zip upload + DB rows). Flip to true (or delete the flag) in both files after upload + db-after-upload.sql. Default is buyable. */
  BH.isBuyable = b => !!b && b.buyable !== false;
  BH.checkoutBtn = (b, small) => {
    const cls = 'btn' + (small ? ' small' : '');
    const slug = b && typeof b.id === 'string' ? b.id : '';
    if (BH.CHECKOUT_OPEN !== true || !SLUG_RE.test(slug) || !BH.isBuyable(b))
      return '<button class="' + cls + ' checkout-soon" type="button" disabled aria-disabled="true">Opening soon</button>';
    const db = UUID_RE.test(b.dbId || '') ? ' data-buy-bot="' + BH.esc(b.dbId) + '"' : '';
    const gd = b.cat === 'guardian' ? ' data-buy-guardian="1"' : '';
    return '<button class="' + cls + '" type="button" data-buy-slug="' + BH.esc(slug) + '"' + db + gd + '>Buy' + (small ? '' : ' ' + BH.esc(BH.money(b.price))) + '</button>';
  };
  const STRIPE_CHECKOUT = /^https:\/\/checkout\.stripe\.com\//;
  const BUY_ERRORS = {
    sign_in_required: 'Please sign in to buy.',
    confirm_your_email_first: 'Please confirm your email first. Check your inbox for the link we sent.',
    checkout_not_open: 'Checkout isn’t open yet, so nothing was charged.',
    not_for_sale: 'This bot isn’t available to buy right now.',
    already_owned: 'You already own this bot. It’s in your console deck.',
    free_bot_already_owned: 'You already own that free bot. Pick a different one.',
    free_bot_not_eligible: 'That free bot isn’t available right now. Pick a different one.',
    free_bot_requires_guardian: 'The free bot deal is only for Guardians.',
    bad_free_bot_id: 'That free bot isn’t available right now. Pick a different one.',
    checkout_unavailable: 'Checkout is unavailable right now. Please try again in a minute.'
  };
  function sessionToken() {
    try { const v = JSON.parse(localStorage.getItem('sb-zfejbroayaodtutktvvz-auth-token') || 'null'); return v && typeof v.access_token === 'string' ? v.access_token : ''; } catch (e) { return ''; }
  }
  /* Database id for a listing: from the live catalog (dbId) or looked up by slug (public read, RLS). */
  async function resolveBotId(btn) {
    const have = btn.getAttribute('data-buy-bot') || '';
    if (UUID_RE.test(have)) return have;
    const slug = btn.getAttribute('data-buy-slug') || '';
    if (!SLUG_RE.test(slug)) return '';
    const res = await fetch(BH.SB_URL + '/rest/v1/bots?select=id&slug=eq.' + encodeURIComponent(slug) + '&status=eq.approved&limit=1', {
      headers: { apikey: BH.SB_KEY, Accept: 'application/json' }, credentials: 'omit', cache: 'no-store'
    });
    if (!res.ok) return '';
    const rows = await res.json();
    const id = Array.isArray(rows) && rows[0] && rows[0].id;
    if (!UUID_RE.test(id || '')) return '';
    btn.setAttribute('data-buy-bot', id);
    return id;
  }

  /* Same flow as the proven hidden test page: signed-in buyer -> deployed create-checkout -> Stripe Checkout.
     Guardian deal: freeBotId (optional) is the regular bot the buyer picked; the server validates it. */
  BH.startCheckout = async function (btn, freeBotId, onError) {
    if (BH.CHECKOUT_OPEN !== true) return;
    const token = sessionToken();
    if (!token) { location.assign('login.html?msg=signin'); return; }
    const say = typeof onError === 'function' ? onError : msg => BH.toast(msg);
    btn.disabled = true;
    try {
      const botId = await resolveBotId(btn);
      if (!botId) { say(BUY_ERRORS.not_for_sale); return; }
      const payload = { bot_id: botId };
      if (UUID_RE.test(freeBotId || '')) payload.free_bot_id = freeBotId;
      const res = await fetch(BH.SB_URL + '/functions/v1/create-checkout', {
        method: 'POST',
        headers: { apikey: BH.SB_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload), credentials: 'omit', cache: 'no-store'
      });
      let body = null; try { body = await res.json(); } catch (e) {}
      if (res.status === 401) { location.assign('login.html?msg=signin'); return; }
      const url = body && typeof body.url === 'string' ? body.url : '';
      if (!res.ok || !STRIPE_CHECKOUT.test(url)) { say(BUY_ERRORS[body && body.error] || 'Could not start checkout. Please try again.'); return; }
      location.assign(url);
    } catch (e) { say('Couldn’t reach checkout. Check your connection and try again.'); }
    finally { btn.disabled = false; }
  };

  /* Guardian deal picker: choose one free regular bot, then continue to Stripe. Dark theme, native <dialog>. */
  const DEAL_TEXT = 'Deal: get any regular bot free with your Guardian';
  BH.DEAL_TEXT = DEAL_TEXT;
  async function sbGet(path, token) {
    const h = { apikey: BH.SB_KEY, Accept: 'application/json' };
    if (token) h.Authorization = 'Bearer ' + token;
    const res = await fetch(BH.SB_URL + '/rest/v1/' + path, { headers: h, credentials: 'omit', cache: 'no-store' });
    if (!res.ok) throw new Error('http_' + res.status);
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  }
  async function openDealPicker(buyBtn) {
    const token = sessionToken();
    if (!token) { location.assign('login.html?msg=signin'); return; }
    let d = document.getElementById('dealpick');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'dealpick'; d.className = 'botcard dealpick';
      d.addEventListener('click', e => { if (e.target === d) d.close(); });
      document.body.appendChild(d);
    }
    const gName = ((BH.byId(buyBtn.getAttribute('data-buy-slug') || '') || {}).name) || 'your Guardian';
    d.innerHTML = `<button class="bc-x" aria-label="Close" type="button" data-deal-cancel>✕</button>
      <div class="deal-body">
        <p class="eyebrow">Guardian deal</p>
        <h3 id="deal-h">${BH.esc(DEAL_TEXT)}</h3>
        <p class="fine">You’re buying <b>${BH.esc(gName)}</b>. Pick one regular bot to get free. You pay only the Guardian price.</p>
        <label for="deal-free">Your free bot</label>
        <select id="deal-free" disabled><option value="">Loading bots…</option></select>
        <p class="fine deal-msg" role="status" aria-live="polite"></p>
        <div class="deal-actions">
          <button class="btn" type="button" data-deal-go disabled>Continue to checkout</button>
          <button class="btn ghost" type="button" data-deal-cancel>Cancel</button>
        </div>
        <p class="fine sale-final">All sales are final. Bots are instant digital downloads.</p>
      </div>`;
    d.setAttribute('aria-labelledby', 'deal-h');
    // The dialog's buttons carry the Guardian's slug/id so startCheckout buys the Guardian (and disables these buttons).
    const copyBuyAttrs = el => { if (!el) return; for (const a of ['data-buy-slug', 'data-buy-bot']) { const v = buyBtn.getAttribute(a); if (v) el.setAttribute(a, v); } };
    const sel = d.querySelector('#deal-free'), go = d.querySelector('[data-deal-go]'), msg = d.querySelector('.deal-msg');
    d.querySelectorAll('[data-deal-cancel]').forEach(x => x.onclick = () => d.close());
    copyBuyAttrs(go);
    go.onclick = () => {
      const free = sel.value;
      if (!UUID_RE.test(free)) { msg.textContent = 'Pick your free bot first.'; return; }
      msg.textContent = 'Opening secure checkout…';
      BH.startCheckout(go, free, m => { msg.textContent = m; });
    };
    if (!d.open) d.showModal();
    try {
      const guardianId = await resolveBotId(buyBtn);
      const [bots, owned] = await Promise.all([
        sbGet('bots?select=id,slug,name,tier&status=eq.approved&tier=neq.guardian&category=neq.marketplace&order=name.asc&limit=200'),
        sbGet('owned_bots?select=bot_id', token).catch(() => [])
      ]);
      const ownedSet = new Set(owned.map(r => r && r.bot_id));
      const opts = bots.filter(r => r && UUID_RE.test(r.id || '') && r.id !== guardianId && typeof r.name === 'string');
      const avail = opts.filter(r => !ownedSet.has(r.id));
      if (!avail.length) {
        sel.innerHTML = '<option value="">No free bots available</option>';
        msg.textContent = opts.length ? 'You already own every regular bot. You can still buy the Guardian.' : 'The free bot list couldn’t load. You can still buy the Guardian.';
        const skip = document.createElement('button');
        skip.type = 'button'; skip.className = 'btn ghost'; skip.textContent = 'Buy the Guardian without a free bot';
        copyBuyAttrs(skip);
        skip.onclick = () => BH.startCheckout(skip, null, m => { msg.textContent = m; });
        go.replaceWith(skip);
        return;
      }
      sel.innerHTML = '<option value="">Choose your free bot…</option>' + avail.map(r => `<option value="${BH.esc(r.id)}">${BH.esc(r.name.slice(0, 80))}</option>`).join('');
      sel.disabled = false; go.disabled = false;
      sel.onchange = () => { go.disabled = !UUID_RE.test(sel.value); msg.textContent = ''; };
    } catch (e) {
      sel.innerHTML = '<option value="">Couldn’t load bots</option>';
      msg.textContent = 'Couldn’t load the free bot list. Check your connection and try again.';
    }
  }
  /* PACKS: a pack Buy button posts { pack_slug }. The server takes the price from public.packs and refuses
     inactive packs. No free-bot picker for packs (the Guardian free-bot deal is for single Guardian buys). */
  const PACK_ERRORS = Object.assign({}, BUY_ERRORS, {
    not_for_sale: 'This pack isn’t available to buy right now.',
    already_owned: 'You already own this pack. Its bots are in your console deck.'
  });
  BH.startPackCheckout = async function (btn) {
    if (BH.CHECKOUT_OPEN !== true) return;
    const token = sessionToken();
    if (!token) { location.assign('login.html?msg=signin'); return; }
    const slug = btn.getAttribute('data-buy-pack') || '';
    if (!SLUG_RE.test(slug)) return;
    btn.disabled = true;
    try {
      const res = await fetch(BH.SB_URL + '/functions/v1/create-checkout', {
        method: 'POST',
        headers: { apikey: BH.SB_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ pack_slug: slug }), credentials: 'omit', cache: 'no-store'
      });
      let body = null; try { body = await res.json(); } catch (e) {}
      if (res.status === 401) { location.assign('login.html?msg=signin'); return; }
      const url = body && typeof body.url === 'string' ? body.url : '';
      if (!res.ok || !STRIPE_CHECKOUT.test(url)) { BH.toast(PACK_ERRORS[body && body.error] || 'Could not start checkout. Please try again.'); return; }
      location.assign(url);
    } catch (e) { BH.toast('Couldn’t reach checkout. Check your connection and try again.'); }
    finally { btn.disabled = false; }
  };
  document.addEventListener('click', ev => {
    const pb = ev.target.closest && ev.target.closest('[data-buy-pack]');
    if (!pb) return;
    ev.preventDefault();
    BH.startPackCheckout(pb);
  });

  /* PACKS: which packs are open for buying comes live from public.packs.active (public read). */
  BH.loadPackStatus = async function () {
    if (!document.getElementById('packs') || typeof BH.mountPacks !== 'function') return;
    try {
      const res = await fetch(BH.SB_URL + '/rest/v1/packs?select=slug,price_cents,list_price_cents,active', {
        headers: { apikey: BH.SB_KEY, Accept: 'application/json' }, credentials: 'omit', cache: 'no-store'
      });
      if (!res.ok) return;
      const rows = await res.json();
      const active = {};
      (Array.isArray(rows) ? rows : []).forEach(r => {
        if (!r || typeof r.slug !== 'string') return;
        active[r.slug] = r.active === true;
        const p = (BH.PACKS || []).find(x => x.id === r.slug);
        if (p && Number.isInteger(r.price_cents)) { p.price = r.price_cents / 100; if (Number.isInteger(r.list_price_cents)) p.was = r.list_price_cents / 100; }
      });
      BH.packActive = active;
      BH.mountPacks(document.getElementById('packs'));
    } catch (e) { /* packs stay "Buy opens shortly" */ }
  };
  document.addEventListener('DOMContentLoaded', () => BH.loadPackStatus());   // ring.js (mountPacks) loads after app.js

  document.addEventListener('click', ev => {
    const btn = ev.target.closest && ev.target.closest('[data-buy-slug]');
    if (!btn || btn.closest('#dealpick')) return;   // the deal picker's own buttons handle their clicks
    ev.preventDefault();
    if (BH.CHECKOUT_OPEN === true && btn.hasAttribute('data-buy-guardian')) openDealPicker(btn);
    else BH.startCheckout(btn);
  });
  BH.tcard = (b, uid, attrs) => `<div class="tcard r-${BH.esc(b.rarity)}" style="--tc:${BH.esc(BH.tc(b))}" ${attrs || ''}>
    <div class="tc-in">
      <div class="tc-top"><b class="tc-name">${BH.esc(b.name)}</b>${BH.gem(b)}</div>
      <div class="tc-art">${BH.robot(b, uid + b.id)}</div>${BH.revTag(b)}
      <div class="tc-type"><span>${b.portrayal ? '<span class="portrayal-tag">Historical portrayal</span>' : ''}${BH.esc(b.kind || BH.ROLES[b.role] || b.role)}${b.specialty ? '<span class="spec">' + BH.esc(b.specialty) + '</span>' : ''}</span><span class="rt new">New, not yet rated</span></div>
      ${b.city ? `<p class="tc-home">Home: ${BH.esc(b.city)}</p>` : ''}
      ${b.story ? `<p class="tc-story">${BH.esc(b.story)}</p>` : ''}
      <p class="tc-desc">${BH.esc(b.desc || b.short || "")}</p>
      <p class="tc-req">${BH.grokBadge('requires')}</p>
      <div class="tc-foot"><span class="price">${BH.money(b.price)}</span>${BH.isKen(b) ? BH.badge(true) : (b.author ? `<span class="fine by-name">by ${BH.esc(b.author)}</span>` : '')}</div>
    </div><span class="holo"></span></div>`;
  BH.cardHTML = b => BH.tcard(b, 'c', `role="button" tabindex="0" data-id="${BH.esc(b.id)}" aria-label="Open ${BH.esc(b.name)}"`);

  /* tilt + holo shimmer on pointer devices */
  BH.tiltInit = function (root) {
    if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    let raf = 0;
    root.addEventListener('pointermove', e => {
      const c = e.target.closest('.tcard'); if (!c) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { c.classList.add('tilt'); c.style.setProperty('--rx', ((0.5 - y) * 16).toFixed(1) + 'deg'); c.style.setProperty('--ry', ((x - 0.5) * 18).toFixed(1) + 'deg'); c.style.setProperty('--mx', (x * 100).toFixed(0) + '%'); c.style.setProperty('--my', (y * 100).toFixed(0) + '%'); });
    });
    root.addEventListener('pointerout', e => { const c = e.target.closest('.tcard'); if (c && !c.contains(e.relatedTarget)) { c.classList.remove('tilt'); c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); } });
  };
  /* animate stat bars when a card scrolls into view */
  BH.observeCards = function (root) {
    const cards = root.querySelectorAll('.tcard:not(.in)');
    if (!('IntersectionObserver' in window)) { cards.forEach(c => c.classList.add('in')); return; }
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: .25 });
    cards.forEach(c => io.observe(c));
  };

  function ratingBox(b) {
    const r = BH.ratingOf(b);
    const row = r.mine ? `<div class="stars-row done" aria-label="Your rating">${[1,2,3,4,5].map(i => `<span class="${i <= r.mine ? 'on' : ''}">★</span>`).join('')}</div><span class="fine">You rated ${r.mine}★. Ratings can't be changed once given.</span>`
      : `<div class="stars-row pick" role="group" aria-label="Rate this file">${[5,4,3,2,1].map(i => `<button type="button" data-star="${i}" aria-label="Rate ${i} star${i > 1 ? 's' : ''}">★</button>`).join('')}</div><span class="fine">Tap a star to rate. Stars only, no text. Ratings from real buyers will appear here.</span>`;
    return `<div class="rate"><div><b class="avg">New, not yet rated</b></div>${row}</div>`;
  }

  /* bot card modal */
  BH.openCard = function (id) {
    const b = BH.byId(id); if (!b) return;
    let d = document.getElementById('botcard');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'botcard'; d.className = 'botcard';
      d.addEventListener('click', e => { if (e.target === d) d.close(); });
      document.body.appendChild(d); BH.tiltInit(d);
    }
    d.innerHTML = `<button class="bc-x" aria-label="Close" onclick="this.closest('dialog').close()">✕</button>
      <div class="bc-body">
        <div class="bc-left">${BH.tcard(b, 'm', 'aria-label="' + BH.esc(b.name) + ' card"')}
        ${BH.art && BH.art(b) ? `<figure class="bc-stat">${BH.statCardImg(b, '(max-width:760px) 80vw, 300px')}<figcaption class="fine">Stat card · Guardian Library v1.1</figcaption></figure>` : ''}</div>
        <div class="bc-side">
          <span class="cat-tag ${b.cat === 'guardian' ? 'g' : ''}">${BH.esc(BH.CATS[b.cat].name)}</span>${b.trade ? ` <span class="cat-tag trade-tag">${BH.esc(b.trade)}</span>` : ''}${b.class ? ` <span class="cat-tag trade-tag">${BH.esc(b.class)}</span>` : ''}${b.rarityTier ? ` <span class="cat-tag trade-tag rt-${BH.esc(String(b.rarityTier).toLowerCase())}">${BH.esc(b.rarityTier)}</span>` : ''}
          <h3>${BH.esc(b.name)}</h3>
          ${b.city ? `<p class="bc-home">Home: ${BH.esc(b.city)}</p>` : ''}
          <div class="by">${BH.isKen(b) ? BH.badge(false, true) : (b.author ? `<span class="fine by-name">by ${BH.esc(b.author)}</span>` : '')}</div>
          <p class="req-note">${BH.grokBadge('requires')} ${BH.grokBadge('works')}</p>
          ${b.story ? `<p class="bc-story">${BH.esc(b.story)}</p>` : ''}
          ${(b.desc || "").split(/\n\n+/).map(p => p.trim()).filter(Boolean).map(p => `<p class="bc-pitch">${BH.esc(p)}</p>`).join("")}
          ${b.knows ? `<div class="spec"><h4>Knows</h4><p>${BH.esc(b.knows)}</p></div>` : ''}
          ${b.personality ? `<div class="spec"><h4>Personality</h4><p>${BH.esc(b.personality)}</p></div>` : ''}
          ${b.rules && b.rules.length ? `<div class="spec"><h4>House rules</h4><ul>${b.rules.map(r => '<li>' + BH.esc(r) + '</li>').join('')}</ul></div>` : ''}
          <details class="safety"><summary>BotHorde safety baseline</summary>
            <ul>${(BH.SAFETY||[]).map(r => '<li>' + BH.esc(r) + '</li>').join('')}</ul>
            <p class="fine">These apply to every bot, and its house rules sit on top. <a href="seller-terms.html#review">How bots are reviewed</a></p>
          </details>
          ${ratingBox(b)}
          ${BH.fileInfo(b)}
          ${b.cat === 'guardian' ? `<p class="deal-note"><b>Deal:</b> get any regular bot free with your Guardian</p>` : ''}
          ${typeof BH.featuresHTML === 'function' ? BH.featuresHTML() : ''}
          <ul class="incl"><li>Goes into your deck: download the zip right away or any time later</li>${b.cat === 'guardian' ? '<li>A Guardian goes on the main bot on your Grok Bot account</li>' : '<li>A Horde Member is dropped into your Guardian\'s chat, and your Guardian creates it as a regular bot</li>'}<li>Its own memory and skills; shares your one computer</li></ul>
          <div class="bc-foot"><span class="price big">${BH.money(b.price)}</span>
            ${BH.checkoutBtn(b)}
            <button class="btn ghost" type="button" data-share="${BH.esc(b.id)}">↗ Share</button></div>
          <p class="fine sale-final">All sales are final. Bots are instant digital downloads.</p>
          <p class="fine">Secure card checkout by Stripe. You'll need a Grok Bot account to use your bots.</p>
        </div>
      </div>`;
    if (!d.open) d.showModal();
    try { const u = new URL(location.href); if (u.searchParams.get('bot') !== b.id) { u.searchParams.set('bot', b.id); history.replaceState(null, '', u); } } catch (e) {}
    d.onclose = () => { try { const u = new URL(location.href); if (u.searchParams.has('bot')) { u.searchParams.delete('bot'); history.replaceState(null, '', u); } } catch (e) {} };
    d.querySelector('[data-share]').onclick = () => BH.share(b.id);

    requestAnimationFrame(() => d.querySelector('.tcard').classList.add('in'));
    d.querySelectorAll('[data-star]').forEach(btn => btn.onclick = () => {
      const r = BH.rate(b.id, +btn.dataset.star);
      if (r === 'signin') { BH.toast('Sign in to rate (one rating per account)'); return; }
      if (r === 'already') { BH.toast('You already rated this file'); return; }
      BH.toast('Thanks! You rated ' + btn.dataset.star + '★'); BH.openCard(b.id); document.dispatchEvent(new Event('bh-rated'));
    });
  };

  BH.goEarly = function (extra) {
    if (extra) BH._hordePick = extra;
    const t = document.getElementById('early');
    if (t) t.scrollIntoView({ behavior: 'smooth' });
    const note = document.querySelector('#earlyForm .ea-note');
    if (note && extra && extra.horde) {
      const H = (BH.HORDES || []).find(h => h.id === extra.horde);
      const names = (extra.picks || []).map(id => (BH.byId(id) || {}).name).filter(Boolean);
      note.textContent = 'Requires a Grok Bot account. For ages 13 and up. Reserving ' + (H ? H.name : extra.horde) + (names.length ? ' with ' + names.join(', ') : '') + '. One email with updates.';
    }
  };
  BH.renderHordes = function (root) {
    if (!root || !BH.HORDES) return;
    const state = {};
    root.innerHTML = BH.HORDES.map(h => {
      const g = BH.byId(h.guardian); if (!g) return '';
      const specs = h.specialists.map(BH.byId).filter(Boolean);
      const start = specs.slice(0, BH.MAX_SPECIALISTS).map(b => b.id);
      state[h.id] = start.slice();
      const picks = specs.map(b => {
        const on = start.includes(b.id);
        return `<label class="hpick"><input type="checkbox" ${on ? 'checked' : ''} data-h="${BH.esc(h.id)}" data-id="${BH.esc(b.id)}">
          <span class="hp-art">${BH.robot(b, 'h' + h.id + b.id)}</span>
          <span class="hp-meta"><b>${BH.esc(b.name)}</b><em>${BH.money(b.price)}</em></span></label>`;
      }).join('');
      const price = g.price + start.length * BH.CATS.bots.price;
      return `<article class="hcard" data-horde="${BH.esc(h.id)}">
        <header class="hcard-top">
          <div class="hcard-g">${BH.robot(g, 'hg' + h.id)}</div>
          <div><p class="eyebrow">Sample horde</p><h3>${BH.esc(h.name)}</h3><p>${BH.esc(h.blurb)}</p>
            <p class="fine">Guardian included: ${BH.esc(g.name)} (${BH.money(g.price)}). Tick specialists to include, up to ${BH.MAX_SPECIALISTS}. All bots share your one computer; idle bots stay dormant until the Guardian calls them.</p>
          </div>
        </header>
        <fieldset class="hpicks"><legend class="sr">Specialists in ${BH.esc(h.name)}</legend>${picks}</fieldset>
        <div class="hcard-foot">
          <span class="price big" data-price>${BH.money(price)}</span>
          <span class="fine" data-count>${1 + start.length} of 6 in the chat</span>
          <button type="button" class="btn pink" data-go disabled aria-disabled="true">Coming soon</button>
        </div>
      </article>`;
    }).join('');
    function priceOf(id) {
      const h = BH.HORDES.find(x => x.id === id), g = BH.byId(h.guardian);
      return g.price + state[id].length * BH.CATS.bots.price;
    }
    function sync(card) {
      const id = card.dataset.horde, n = state[id].length;
      card.querySelector('[data-price]').textContent = BH.money(priceOf(id));
      card.querySelector('[data-count]').textContent = (1 + n) + ' of 6 in the chat';
    }
    root.addEventListener('change', e => {
      const inp = e.target.closest('input[type=checkbox][data-h]'); if (!inp) return;
      const id = inp.dataset.h, bid = inp.dataset.id;
      if (inp.checked) {
        if (state[id].length >= BH.MAX_SPECIALISTS) { inp.checked = false; BH.toast('A group chat holds 6 members: the Guardian plus up to 5 specialists'); return; }
        if (!state[id].includes(bid)) state[id].push(bid);
      } else state[id] = state[id].filter(x => x !== bid);
      sync(inp.closest('.hcard'));
    });
    root.addEventListener('click', e => {
      const btn = e.target.closest('[data-go]'); if (!btn) return;
      const card = btn.closest('.hcard'), id = card.dataset.horde;
      BH.goEarly({ source: 'horde', horde: id, picks: state[id].join(',') });
    });
  };
})();
