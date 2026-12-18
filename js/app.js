/* BotHorde prototype — shared UI. Everything here is MOCKED with localStorage; no real auth or payments. */
/* Clickjacking guard (GitHub Pages cannot send frame-ancestors / X-Frame-Options headers).
   If this page is loaded inside someone else's frame, hide it and try to break out to the top window. */
(function () {
  if (window.top === window.self) return;
  var hide = function () { try { document.documentElement.style.setProperty('display', 'none', 'important'); } catch (e) {} };
  hide();
  document.addEventListener('DOMContentLoaded', hide);
  try { window.top.location.replace(window.self.location.href); } catch (e) { /* cross-origin parent: stays hidden */ }
})();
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

  /* Toast: lives in the browser top layer (popover) so it shows ABOVE an open bot card, not hidden behind it.
     opts.href/label adds a tap-able action (e.g. "My Deck"). Always inside the viewport, never off-screen. */
  BH.toast = function (msg, opts) {
    opts = opts || {};
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); try { t.setAttribute('popover', 'manual'); } catch (e) {} document.body.appendChild(t); }
    t.textContent = String(msg || '');
    t.classList.toggle('has-act', !!opts.href);
    if (opts.href && /^[a-z0-9._#\/-]+$/i.test(opts.href)) {
      const a = document.createElement('a'); a.href = opts.href; a.textContent = opts.label || 'Open';
      a.addEventListener('click', () => { const d = document.querySelector('dialog[open]'); if (d) d.close(); t.classList.remove('show'); });
      t.appendChild(a);
    }
    try { if (t.showPopover && !t.matches(':popover-open')) t.showPopover(); } catch (e) {}
    void t.offsetWidth; t.classList.add('show');
    clearTimeout(BH._tt); clearTimeout(BH._tt2);
    BH._tt = setTimeout(() => { t.classList.remove('show'); BH._tt2 = setTimeout(() => { try { if (t.hidePopover && t.matches(':popover-open')) t.hidePopover(); } catch (e) {} }, 320); }, opts.href ? 5200 : 3200);
  };
  /* Ownership: horde-builder.js (signed-in pages) replaces this. Default: nothing is owned. */
  BH.isOwned = BH.isOwned || (() => false);
  BH.ownedNotice = function (b) {
    const nm = String((b && b.name) || 'this bot').replace(/:\s*Historical Portrayal\s*$/i, '').replace(/,.*$/, '').trim();
    BH.toast('You already own ' + nm + '. Open My Deck to download.', { href: 'console.html#deck', label: 'My Deck' });
  };
  /* Busy buttons: show a loading label, ignore repeat taps, and stay locked once Stripe checkout is opening
     (restored on pageshow, so the browser Back button never leaves a dead Buy button). */
  BH.busy = function (btn, label) {
    if (!btn) return () => {};
    if (btn.dataset.busy) return null;
    btn.dataset.busy = '1'; btn._bhLabel = btn.textContent; btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    if (label) btn.textContent = label;
    return () => { delete btn.dataset.busy; btn.removeAttribute('aria-busy'); btn.disabled = false; if (btn._bhLabel != null) btn.textContent = btn._bhLabel; };
  };
  addEventListener('pageshow', e => { if (e.persisted) document.querySelectorAll('[data-busy]').forEach(b => { delete b.dataset.busy; b.removeAttribute('aria-busy'); b.disabled = false; if (b._bhLabel != null) b.textContent = b._bhLabel; }); });
  /* Close buttons / backdrop: delegated, no inline handlers (the CSP on console.html blocks onclick attributes). */
  document.addEventListener('click', e => {
    const x = e.target.closest && e.target.closest('[data-bc-close]');
    if (x) { e.preventDefault(); const d = x.closest('dialog'); if (d) d.close(); }
  });
  /* Search / filter forms never submit (a submit would reload the page and lose the horde selection). */
  document.addEventListener('submit', e => { if (e.target.matches && e.target.matches('#tb,.bsr-form,[data-noop-form]')) e.preventDefault(); }, true);
  /* Modal state: while any dialog is open the page behind it is frozen (animations paused, no scroll chaining),
     so the card's close button answers instantly on phones. */
  (function () {
    const root = document.documentElement;
    const sync = () => root.classList.toggle('bh-modal-open', !!document.querySelector('dialog[open]'));
    try { new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['open'], subtree: true }); } catch (e) {}
    document.addEventListener('close', sync, true); document.addEventListener('cancel', () => setTimeout(sync, 0), true);
    BH.syncModal = sync;
  })();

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
      <a class="logo" href="index.html" aria-label="BotHorde home"><img class="logo-img" src="images/C-wildstyle-512.png?v=202612120845" srcset="images/C-wildstyle-256.png?v=202612120845 256w, images/C-wildstyle-512.png?v=202612120845 512w" sizes="(max-width: 480px) 120px, 170px" width="512" height="259" alt="BotHorde" decoding="async"></a>
      <div class="hdr-actions">
        ${BH.signedIn() ? `<a class="btn-login" href="console.html">My horde</a>` : `<a class="btn-login" href="login.html">Log in</a>`}
        <button type="button" class="help-btn" id="helpBtn" aria-haspopup="dialog" aria-label="Help: how BotHorde works">?<span class="hb-t"> Help</span></button>
        <button class="menu-btn" aria-label="Menu" aria-expanded="false" aria-controls="mainNav" id="menuBtn"><span aria-hidden="true">☰</span> <span class="mb-t">Menu</span></button>
        <nav class="main" id="mainNav" aria-label="Main menu">
          ${BH.signedIn() ? link('console.html', 'My horde', 'console') : link('login.html', 'Log in', 'login')}
          ${link('membership.html', 'Membership', 'membership')}
          ${link('install.html', 'How it works', 'how')}
          ${link('safety.html', 'Safety', 'safety')}
          ${link('faq.html', 'FAQ', 'faq')}
          ${BH.signedIn() ? '<button type="button" class="nav-out nav-cancel" id="navCancel" hidden>Cancel membership</button>' : ''}
          ${BH.signedIn() ? '<button type="button" class="nav-out" id="navOut">Log out</button>' : ''}
        </nav>
      </div></div></header>`;
    document.getElementById('ftr').outerHTML = `
    <footer class="site"><div class="wrap">
      <div class="f-brand"><a class="logo" href="index.html" aria-label="BotHorde home"><img class="logo-img" src="images/C-wildstyle-512.png?v=202612120845" srcset="images/C-wildstyle-256.png?v=202612120845 256w, images/C-wildstyle-512.png?v=202612120845 512w" sizes="170px" width="512" height="259" alt="BotHorde" loading="lazy" decoding="async"></a>
        <p>Accessories Marketplace for your Grok Bot. Accessories that enhance your Grok Bot. The store is open. Browse. Purchases through Stripe.</p>
        <p class="fine disclaimer">BotHorde is an independent accessories marketplace and is not affiliated with or endorsed by xAI, Grok or Grok Bot.</p>
        <p class="hashtag"><b>#BotHorde</b> · Follow the horde on X: <a href="https://x.com/BotHorde" rel="me noopener" target="_blank">@BotHorde</a> · search <b>#BotHorde</b> on Instagram, TikTok and YouTube</p>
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
    /* Signed-in designers/Sellers: "Become a Designer" links become "Seller Dashboard" straight to the seller tools. */
    try {
      if (BH.signedIn() && localStorage.getItem('bh_seller_dash') === '1') document.querySelectorAll('a[href="login.html#designer"]').forEach(a => { a.href = 'console.html#sell'; a.textContent = 'Seller Dashboard'; });
    } catch (e) {}
    /* Help pop-up (Dec 17): js/help.js + css/help.css load on the first click only. */
    const hb = document.getElementById('helpBtn');
    if (hb) hb.onclick = () => {
      if (BH.openHelp) { BH.openHelp(); return; }
      const V = '202612171330';
      if (!document.getElementById('helpCss')) { const l = document.createElement('link'); l.id = 'helpCss'; l.rel = 'stylesheet'; l.href = 'css/help.css?v=' + V; document.head.appendChild(l); }
      const sc = document.createElement('script'); sc.src = 'js/help.js?v=' + V; sc.onload = () => { if (BH.openHelp) BH.openHelp(); }; document.head.appendChild(sc);
    };
    /* Privacy-friendly visit counter (Dec 17): one count per page per browser session, no cookies, no IP kept.
       Skipped for Do Not Track / Global Privacy Control and on the admin page. */
    try {
      const pth = location.pathname.toLowerCase(), k = 'bh_pv' + pth;
      if (page !== 'admin' && navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl && /^\/[a-z0-9-]{0,40}(\.html)?$/.test(pth) && !sessionStorage.getItem(k)) {
        sessionStorage.setItem(k, '1');
        fetch((BH.SB_URL || 'https://zfejbroayaodtutktvvz.supabase.co') + '/rest/v1/rpc/track_view', { method: 'POST', keepalive: true, credentials: 'omit',
          headers: { apikey: BH.SB_KEY || 'sb_publishable_3P50yY6h0tGxpL4oITNbiA_SKyWQ2FF', 'Content-Type': 'application/json' }, body: JSON.stringify({ p_path: pth }) }).catch(() => {});
      }
    } catch (e) {}
    const out = document.getElementById('navOut');
    if (out) out.onclick = async () => {
      try { if (BH.sb && BH.sb.auth) await BH.sb.auth.signOut({ scope: 'local' }); } catch (e) {}
      try { localStorage.removeItem('sb-zfejbroayaodtutktvvz-auth-token'); } catch (e) {}
      try { localStorage.removeItem('bh_seller_dash'); } catch (e) {}
      location.href = 'index.html';
    };
    if (BH.signedIn()) BH.mountCancel();
    BH.mountGrokBadges();
  };
  /* ONE-CLICK CANCEL (Ken, Dec 17): "Cancel membership" sits in the main menu for signed-in members.
     One tap + one confirm stops renewal (membership function, action "cancel"); access stays until the paid month ends.
     A free month that came with a $5+ purchase never renews, so canceling just confirms nothing will be charged. */
  BH.mountCancel = async function () {
    const btn = document.getElementById('navCancel');
    if (!btn) return;
    const tok = (() => { try { const v = JSON.parse(localStorage.getItem('sb-zfejbroayaodtutktvvz-auth-token') || 'null'); return v && typeof v.access_token === 'string' ? v.access_token : ''; } catch (e) { return ''; } })();
    if (!tok || !BH.SB_URL) return;
    const H = { apikey: BH.SB_KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' };
    const day = iso => { try { return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); } catch (e) { return ''; } };
    let info = null;
    try {
      const r = await fetch(BH.SB_URL + '/rest/v1/rpc/my_membership_info', { method: 'POST', headers: H, body: '{}', credentials: 'omit', cache: 'no-store' });
      if (r.ok) info = await r.json();
    } catch (e) { return; }
    if (!info || !info.member || info.comped) return;
    const ends = info.sub_active && info.current_period_end ? info.current_period_end : info.included_until;
    if (info.sub_active && info.cancel_at_period_end) { btn.textContent = 'Membership ends ' + day(ends); btn.disabled = true; btn.hidden = false; return; }
    btn.hidden = false;
    btn.onclick = async () => {
      const msg = info.sub_active
        ? 'Cancel your BotHorde membership? You will not be charged again. You keep access until ' + day(ends) + '.'
        : 'Your free month of membership ends ' + day(ends) + ' and never renews, so you will not be charged. Cancel anyway?';
      if (!window.confirm(msg)) return;
      btn.disabled = true; btn.textContent = 'Canceling…';
      try {
        const r = await fetch(BH.SB_URL + '/functions/v1/membership', { method: 'POST', headers: H, body: JSON.stringify({ action: 'cancel' }), credentials: 'omit', cache: 'no-store' });
        let b = null; try { b = await r.json(); } catch (e) {}
        if (!r.ok || !b || !b.ok) throw new Error((b && b.error) || String(r.status));
        btn.textContent = 'Membership ends ' + day(b.access_until);
        BH.toast('Canceled. You won’t be charged again. Your membership stays active until ' + day(b.access_until) + '.');
      } catch (e) {
        btn.disabled = false; btn.textContent = 'Cancel membership';
        BH.toast('Couldn’t cancel right now. Please try again, or email help@bothorde.com and we’ll cancel it for you.');
      }
    };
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
    slow_down: 'Too many checkout attempts. Please wait about 10 minutes and try again.',
    checkout_not_open: 'Checkout isn’t open yet, so nothing was charged.',
    not_for_sale: 'This bot isn’t available to buy right now.',
    members_only: 'This bot is for members only. Join for $4/month to unlock it.',
    membership_required: 'Every purchase is between members. Add bots until your cart is $5 or more after discounts (that includes a free month of membership), or join for $4/month first.',
    free_bot_deal_ended: 'The free-bot deal has ended. Please refresh the page.',
    already_owned: 'You already own this bot. It’s in your console deck.',
    free_bot_already_owned: 'You already own that free bot. Pick a different one.',
    free_bot_not_eligible: 'That free bot isn’t available right now. Pick a different one.',
    free_bot_requires_guardian: 'That deal is no longer available.',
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
      headers: Object.assign({ apikey: BH.SB_KEY, Accept: 'application/json' }, sessionToken() ? { Authorization: 'Bearer ' + sessionToken() } : {}), credentials: 'omit', cache: 'no-store'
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
    const slug0 = btn.getAttribute('data-buy-slug') || '';
    if (slug0 && BH.isOwned(slug0) && !(BH.canBuyRev && BH.canBuyRev(slug0))) { BH.ownedNotice(BH.byId(slug0)); return; }   // a newer revision may be bought by a non-member   // never start a checkout for a bot already in the deck
    const token = sessionToken();
    if (!token) { location.assign('login.html?msg=signin'); return; }
    const say = typeof onError === 'function' ? onError : msg => BH.toast(msg);
    const done = BH.busy(btn, 'Opening checkout…'); if (!done) return;   // already opening: ignore the second tap
    let opening = false;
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
      if (!res.ok || !STRIPE_CHECKOUT.test(url)) {
        if (body && body.error === 'already_owned' && slug0) { BH.ownedNotice(BH.byId(slug0)); return; }
        say(BUY_ERRORS[body && body.error] || 'Could not start checkout. Please try again.'); return;
      }
      opening = true; location.assign(url);
    } catch (e) { say('Couldn’t reach checkout. Check your connection and try again.'); }
    finally { if (!opening) done(); }
  };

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
    const done = BH.busy(btn, 'Opening checkout…'); if (!done) return;
    let opening = false;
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
      opening = true; location.assign(url);
    } catch (e) { BH.toast('Couldn’t reach checkout. Check your connection and try again.'); }
    finally { if (!opening) done(); }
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
    if (!btn) return;
    ev.preventDefault();
    BH.startCheckout(btn);   /* the Guardian + free bot deal is canceled: every bot goes straight to checkout */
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
      <div class="tc-foot"><span class="price">${BH.money(b.price)}</span>${BH.isKen(b) ? BH.badge(true) : (b.author ? `<span class="fine by-name">by ${BH.esc(b.author)}</span>` : '')}${BH.sellerXHTML ? BH.sellerXHTML(b) : ''}</div>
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
    return typeof BH.ratingBoxHTML === 'function' ? BH.ratingBoxHTML(b) : '<div class="rate"><div><b class="avg">New, not yet rated</b></div></div>';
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
    d.dataset.slug = b.id;
    d.innerHTML = `<button class="bc-x" type="button" aria-label="Close" data-bc-close>✕</button>
      <div class="bc-body">
        <div class="bc-left">${BH.tcard(b, 'm', 'aria-label="' + BH.esc(b.name) + ' card"')}
        ${BH.art && BH.art(b) ? `<figure class="bc-stat">${BH.statCardImg(b, '(max-width:760px) 80vw, 300px')}<figcaption class="fine">Stat card · BotHorde</figcaption>${BH.isKen(b) ? '<p class="design-credit">Design by Ken Fox</p>' : ''}</figure>` : ''}</div>
        <div class="bc-side">
          <span class="cat-tag ${b.cat === 'guardian' ? 'g' : ''}">${BH.esc(BH.CATS[b.cat].name)}</span>${b.membersOnly ? ' <span class="cat-tag mo-tag">Members only</span>' : ''}${b.trade ? ` <span class="cat-tag trade-tag">${BH.esc(b.trade)}</span>` : ''}${b.class ? ` <span class="cat-tag trade-tag">${BH.esc(b.class)}</span>` : ''}${b.rarityTier ? ` <span class="cat-tag trade-tag rt-${BH.esc(String(b.rarityTier).toLowerCase())}">${BH.esc(b.rarityTier)}</span>` : ''}
          <h3>${BH.esc(b.name)}</h3>
          ${b.city ? `<p class="bc-home">Home: ${BH.esc(b.city)}</p>` : ''}
          <div class="by">${BH.isKen(b) ? BH.badge(false, true) : (b.author ? `<span class="fine by-name">by ${BH.esc(b.author)}</span>` : '')}${BH.sellerXHTML && BH.sellerXHTML(b) ? ' ' + BH.sellerXHTML(b) : ''}</div>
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
          ${typeof BH.featuresHTML === 'function' ? BH.featuresHTML() : ''}
          <ul class="incl"><li>Goes into your deck: download the zip right away or any time later</li><li>Install it in your Grok Bot; the guardian program is built into every bot</li><li>Its own memory and skills; shares your one computer</li></ul>
          <div class="bc-foot"><span class="price big">${BH.money(b.price)}</span>
            ${BH.checkoutBtn(b)}
            <button class="btn ghost" type="button" data-share="${BH.esc(b.id)}">↗ Share</button></div>
          <p class="fine sale-final">All sales are final. Bots are instant digital downloads. Problem with a purchase? Contact BotHorde within 5 days.</p>
          <p class="fine">Secure card checkout by Stripe. You'll need a Grok Bot account to use your bots.</p>
        </div>
      </div>`;
    d.querySelectorAll('.tc-art img[sizes]').forEach(i => { i.sizes = '(max-width:760px) 280px, 300px'; });   /* the card's figure is ~260-300px wide: pick 1024 on 3x phones */
    if (!d.open) d.showModal();
    if (BH.syncModal) BH.syncModal();
    if (BH.animModal) BH.animModal(d.querySelector('.tc-art'), b);
    d.scrollTop = 0;
    BH.paintCardOwned();
    try { const u = new URL(location.href); if (u.searchParams.get('bot') !== b.id) { u.searchParams.set('bot', b.id); history.replaceState(null, '', u); } } catch (e) {}
    d.onclose = () => { try { const u = new URL(location.href); if (u.searchParams.has('bot')) { u.searchParams.delete('bot'); history.replaceState(null, '', u); } } catch (e) {} };
    d.querySelector('[data-share]').onclick = () => BH.share(b.id);

    requestAnimationFrame(() => d.querySelector('.tcard').classList.add('in'));
  };

  /* Owned bots: the card never offers Buy / Add to horde for a bot already in the signed-in buyer's deck. */
  BH.paintCardOwned = function () {
    const d = document.getElementById('botcard'); if (!d || !d.open) return;
    const foot = d.querySelector('.bc-foot'); if (!foot) return;
    const slug = d.dataset.slug || ''; if (!slug) return;
    const has = foot.querySelector('[data-owned-open]');
    if (!BH.isOwned(slug)) { if (has) has.remove(); foot.querySelectorAll('[data-rev-note]').forEach(x => x.remove()); return; }
    if (BH.canBuyRev && BH.canBuyRev(slug)) {
      /* Owns an older revision and is not a member: they may buy the new revision (Ken, Dec 11). Keep Buy, add a Download link for the revision they own. */
      if (has) has.remove();
      const buy = foot.querySelector('[data-buy-slug]');
      if (buy && !buy.dataset.busy && !/^Buy new revision/.test(buy.textContent)) buy.textContent = 'Buy new revision';
      if (!foot.querySelector('[data-rev-note]')) {
        const a2 = document.createElement('a'); a2.className = 'btn ghost rev-dl'; a2.href = 'console.html#deck'; a2.setAttribute('data-rev-note', '1');
        a2.textContent = '↓ Download my revision';
        a2.addEventListener('click', () => { d.close(); });
        foot.appendChild(a2);
        const n = document.createElement('p'); n.className = 'fine rev-note'; n.setAttribute('data-rev-note', '2');
        n.textContent = 'You own an earlier revision of this bot. A newer revision is out; buy it to get it, or join Membership for updates.';
        foot.after(n);
      }
      return;
    }
    foot.querySelectorAll('[data-rev-note]').forEach(x => x.remove());
    foot.querySelectorAll('[data-buy-slug],.hb-add').forEach(x => x.remove());
    if (!has) {
      const a = document.createElement('a'); a.className = 'btn owned-btn'; a.href = 'console.html#deck'; a.setAttribute('data-owned-open', '1');
      a.textContent = '✓ In your deck · Download';
      a.addEventListener('click', () => { d.close(); });
      const price = foot.querySelector('.price'); if (price) { price.classList.add('own-struck'); price.after(a); } else foot.prepend(a);
    }
  };
  document.addEventListener('bh-owned', () => BH.paintCardOwned());
  document.addEventListener('bh-revs', () => BH.paintCardOwned());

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
            <p class="fine">Tick the bots to include, up to ${BH.MAX_SPECIALISTS + 1}. All bots share your one computer; idle bots stay dormant until called into a group chat.</p>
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
        if (state[id].length >= BH.MAX_SPECIALISTS) { inp.checked = false; BH.toast('A group chat holds up to 6 bots'); return; }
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
