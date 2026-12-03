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
      Object.keys(fields).forEach(k => { const i = document.createElement('input'); i.name = k; i.value = fields[k]; f.appendChild(i); });
      document.body.appendChild(f); f.submit(); setTimeout(() => f.remove(), 3000);
    }
  };
  BH.earlyForm = function (el, opts) {
    opts = opts || {}; const id = 'ea' + Math.random().toString(36).slice(2, 7);
    el.innerHTML = `<form class="ea-form" novalidate><label class="sr" for="${id}">Email address</label>
      <div class="ea-row"><input id="${id}" type="email" name="email" required autocomplete="email" placeholder="you@example.com"><button class="btn pink" type="submit">${opts.cta || 'Get early access'}</button></div>
      <p class="fine ea-note">${opts.note || 'One email when the store opens. No spam, unsubscribe any time.'} <a href="privacy.html">Privacy</a></p>
      <p class="ea-ok" role="status" hidden>✅ You're on the list. We'll email you when the BotHorde store opens.</p></form>`;
    const f = el.querySelector('form'), ok = el.querySelector('.ea-ok'), row = el.querySelector('.ea-row');
    f.onsubmit = e => {
      e.preventDefault(); const em = f.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { BH.toast('Please enter a valid email'); f.email.focus(); return; }
      BH.waitlistAdd(Object.assign({ email: em, source: opts.source || 'site' }, opts.extra ? opts.extra() : {}));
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

  BH.layout = function (page) {
    const u = BH.user();
    const link = (href, label, key, cls) => `<a href="${href}"${page === key ? ' aria-current="page"' : ''}${cls ? ' class="' + cls + '"' : ''}>${label}</a>`;
    document.getElementById('hdr').outerHTML = `
    <div class="proto-bar">Early access preview: sample bots, store opens soon · <a href="index.html#early">Get early access</a></div>
    <header class="site"><div class="wrap">
      <a class="logo" href="index.html" aria-label="BotHorde home">Bot<span>Horde</span></a>
      <button class="menu-btn" aria-label="Menu" aria-expanded="false" id="menuBtn">☰</button>
      <nav class="main" id="mainNav">
        ${link('index.html', 'Browse', 'home')}
        <a href="index.html#explore" class="nav-search" id="navSearch" aria-label="Search bots">🔍 Search</a>
        ${link('index.html#how', 'How it works', 'how')}
        ${link('designers.html', 'Designers', 'designers')}
        ${link('sell.html', 'Sell a bot', 'sell')}
        <a href="index.html#early" class="cta" id="navEarly">Get early access</a>
      </nav></div></header>`;
    document.getElementById('ftr').outerHTML = `
    <footer class="site"><div class="wrap">
      <div class="f-brand"><a class="logo" href="index.html" style="font-size:24px">Bot<span>Horde</span></a>
        <p>BotHorde is the marketplace for Grok Bot bot files. Browsing is free. The store opens soon.</p>
        <p class="fine">Early access preview: the bots shown are sample bots by Ken Fox Customs. Accounts and checkout open at launch.</p>
        <p class="hashtag"><b>#BotHorde</b> · Follow the horde: search <b>#BotHorde</b> on X, Instagram, TikTok and YouTube</p></div>
      <nav class="f-links" aria-label="Footer"><b>Trust</b>
        <a href="terms.html">Terms of Service</a><a href="privacy.html">Privacy Policy</a><a href="seller-terms.html">Seller Terms</a><a href="seller-terms.html#review">How bots are reviewed</a></nav>
      <nav class="f-links" aria-label="Explore"><b>Explore</b>
        <a href="index.html#explore">Browse bots</a><a href="index.html#how">How it works</a><a href="sell.html">Sell a bot</a><a href="designers.html">Become a Designer</a><a href="index.html#early">Get early access</a></nav>
    </div></footer>`;
    const mb = document.getElementById('menuBtn'), nav = document.getElementById('mainNav');
    mb.onclick = () => { const o = nav.classList.toggle('open'); mb.setAttribute('aria-expanded', o); };
    const ne = document.getElementById('navEarly');
    if (ne) ne.onclick = e => { const t = document.getElementById('early'); if (t) { e.preventDefault(); nav.classList.remove('open'); t.scrollIntoView({ behavior: 'smooth' }); history.replaceState(null, '', '#early'); } };
  };

  /* collectible card (shared by grid + modal) */
  BH.gem = b => `<span class="gem g-${b.rarity}" title="${b.rarity}"><i></i></span>`;
  BH.tcard = (b, uid, attrs) => `<div class="tcard r-${b.rarity}" style="--tc:${BH.tc(b)}" ${attrs || ''}>
    <div class="tc-in">
      <div class="tc-top"><b class="tc-name">${b.name}</b>${BH.gem(b)}</div>
      <div class="tc-art">${BH.robot(b, uid + b.id)}<span class="sample">SAMPLE</span></div>
      <div class="tc-type"><span>${BH.ROLES[b.role]} · ${b.rarity}</span><span class="rt">★ ${BH.ratingOf(b).avg.toFixed(1)} <small>(${BH.ratingOf(b).n})</small></span></div>
      <p class="tc-desc">${b.desc}</p>
      <div class="stats">${BH.stats(b).map(([n, v]) => `<div class="stat"><span>${n}</span><div class="bar"><i style="--v:${v}"></i></div><em>${v}</em></div>`).join('')}</div>
      <div class="tc-foot"><span class="price">${BH.money(b.price)}</span>${BH.badge(true)}</div>
    </div><span class="holo"></span></div>`;
  BH.cardHTML = b => BH.tcard(b, 'c', `role="button" tabindex="0" data-id="${b.id}" aria-label="Open ${b.name}"`);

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
    const r = BH.ratingOf(b), u = BH.user();
    const row = r.mine ? `<div class="stars-row done" aria-label="Your rating">${[1,2,3,4,5].map(i => `<span class="${i <= r.mine ? 'on' : ''}">★</span>`).join('')}</div><span class="fine">You rated ${r.mine}★. Ratings can't be changed once given.</span>`
      : `<div class="stars-row pick" role="group" aria-label="Rate this file">${[5,4,3,2,1].map(i => `<button type="button" data-star="${i}" aria-label="Rate ${i} star${i > 1 ? 's' : ''}">★</button>`).join('')}</div><span class="fine">Tap a star to rate. Stars only, no text. Preview: saved in this browser; real ratings are one per account once the store opens.</span>`;
    return `<div class="rate"><div><b class="avg">★ ${r.avg.toFixed(1)}</b> <span class="fine">${r.n} ratings${b.sample ? ' (sample)' : ''}</span></div>${row}</div>`;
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
        ${BH.tcard(b, 'm', 'aria-label="' + b.name + ' card"')}
        <div class="bc-side">
          <span class="cat-tag ${b.cat === 'guardian' ? 'g' : ''}">${BH.CATS[b.cat].name}</span>
          <h3>${b.name}</h3>
          <div class="by">${BH.badge(false, true)}</div>
          <p>${b.desc}</p>
          ${ratingBox(b)}
          <ul class="incl"><li>Goes into your deck: download the zip right away or any time later</li><li>Give it to your Guardian to set this bot up</li><li>Its own memory and skills; shares your one computer</li></ul>
          <div class="bc-foot"><span class="price big">${BH.money(b.price)}</span>
            <a class="btn pink" href="index.html#early" data-early>Get early access</a>
            <button class="btn ghost" type="button" data-share="${b.id}">↗ Share</button></div>
          <p class="fine">The store opens soon. Join early access and we'll email you when ${b.name} can go in your deck. Sample bot, preview listing. #BotHorde</p>
        </div>
      </div>`;
    if (!d.open) d.showModal();
    try { const u = new URL(location.href); if (u.searchParams.get('bot') !== b.id) { u.searchParams.set('bot', b.id); history.replaceState(null, '', u); } } catch (e) {}
    d.onclose = () => { try { const u = new URL(location.href); if (u.searchParams.has('bot')) { u.searchParams.delete('bot'); history.replaceState(null, '', u); } } catch (e) {} };
    d.querySelector('[data-share]').onclick = () => BH.share(b.id);
    d.querySelector('[data-early]').onclick = e => { const t = document.getElementById('early'); if (t) { e.preventDefault(); d.close(); t.scrollIntoView({ behavior: 'smooth' }); } };
    requestAnimationFrame(() => d.querySelector('.tcard').classList.add('in'));
    d.querySelectorAll('[data-star]').forEach(btn => btn.onclick = () => {
      const r = BH.rate(b.id, +btn.dataset.star);
      if (r === 'signin') { BH.toast('Sign in to rate (one rating per account)'); return; }
      if (r === 'already') { BH.toast('You already rated this file'); return; }
      BH.toast('Thanks! You rated ' + btn.dataset.star + '★'); BH.openCard(b.id); document.dispatchEvent(new Event('bh-rated'));
    });
  };
})();
