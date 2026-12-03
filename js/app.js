/* BotHorde prototype — shared UI. Everything here is MOCKED with localStorage; no real auth or payments. */
(function () {
  const LS = {
    get: (k, d) => { try { const v = localStorage.getItem('bh_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => localStorage.setItem('bh_' + k, JSON.stringify(v))
  };
  BH.LS = LS;
  BH.user = () => LS.get('user', null);
  BH.isMember = () => !!LS.get('member', false);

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
    <div class="proto-bar">PROTOTYPE · local preview · sample data only · no real accounts or payments</div>
    <header class="site"><div class="wrap">
      <a class="logo" href="index.html" aria-label="BotHorde home">Bot<span>Horde</span></a>
      <button class="menu-btn" aria-label="Menu" aria-expanded="false" id="menuBtn">☰</button>
      <nav class="main" id="mainNav">
        ${link('index.html', 'Browse', 'home')}
        <a href="index.html#explore" class="nav-search" id="navSearch" aria-label="Search bots">🔍 Search</a>
        ${link('index.html#how', 'How it works', 'how')}
        ${link('designers.html', 'Designers', 'designers')}
        ${u ? link('dashboard.html', 'Dashboard', 'dash') + link('sell.html', 'Sell a bot', 'sell') : link('sell.html', 'Sell a bot', 'sell')}
        ${u ? `<a href="#" id="signOut">Sign out</a>` : link('signin.html', 'Sign in / Join', 'signin', 'cta')}
      </nav></div></header>`;
    document.getElementById('ftr').outerHTML = `
    <footer class="site"><div class="wrap">
      <div class="f-brand"><a class="logo" href="index.html" style="font-size:24px">Bot<span>Horde</span></a>
        <p>The marketplace for Grok Bot bot files. Browsing is free. A BotHorde membership (${BH.money(BH.MEMBERSHIP.price)}/mo) is needed to buy, sell and trade.</p>
        <p class="fine">Bots by Ken Fox Customs. All bots shown are sample data. Placeholder checkout and accounts in this preview.</p></div>
      <nav class="f-links" aria-label="Footer"><b>Trust</b>
        <a href="terms.html">Terms of Service</a><a href="privacy.html">Privacy Policy</a><a href="seller-terms.html">Seller Terms</a><a href="seller-terms.html#review">How bots are reviewed</a></nav>
      <nav class="f-links" aria-label="Explore"><b>Explore</b>
        <a href="index.html#explore">Browse bots</a><a href="index.html#how">How it works</a><a href="sell.html">Sell a bot</a><a href="designers.html">Become a Designer</a><a href="signin.html#join">Join</a></nav>
    </div></footer>`;
    const mb = document.getElementById('menuBtn'), nav = document.getElementById('mainNav');
    mb.onclick = () => { const o = nav.classList.toggle('open'); mb.setAttribute('aria-expanded', o); };
    const so = document.getElementById('signOut');
    if (so) so.onclick = e => { e.preventDefault(); localStorage.removeItem('bh_user'); location.href = 'index.html'; };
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
    const row = r.mine ? `<div class="stars-row done" aria-label="Your rating">${[1,2,3,4,5].map(i => `<span class="${i <= r.mine ? 'on' : ''}">★</span>`).join('')}</div><span class="fine">You rated ${r.mine}★. One rating per account per file; it can't be changed.</span>`
      : `<div class="stars-row pick" role="group" aria-label="Rate this file">${[5,4,3,2,1].map(i => `<button type="button" data-star="${i}" aria-label="Rate ${i} star${i > 1 ? 's' : ''}">★</button>`).join('')}</div><span class="fine">${u ? 'Tap a star to rate. Stars only, no text, one rating per account.' : 'Sign in to rate. Stars only, one rating per account.'}</span>`;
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
    const owned = (LS.get('owned', [])).includes(b.id);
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
            <a class="btn pink" href="checkout.html?bot=${b.id}">${owned ? 'Download again' : 'Buy ' + BH.money(b.price)}</a></div>
          <p class="fine">Browsing is free. Buying needs a ${BH.money(BH.MEMBERSHIP.price)}/mo BotHorde membership. SAMPLE DATA — placeholder listing.</p>
        </div>
      </div>`;
    if (!d.open) d.showModal();
    requestAnimationFrame(() => d.querySelector('.tcard').classList.add('in'));
    d.querySelectorAll('[data-star]').forEach(btn => btn.onclick = () => {
      const r = BH.rate(b.id, +btn.dataset.star);
      if (r === 'signin') { BH.toast('Sign in to rate (one rating per account)'); return; }
      if (r === 'already') { BH.toast('You already rated this file'); return; }
      BH.toast('Thanks! You rated ' + btn.dataset.star + '★'); BH.openCard(b.id); document.dispatchEvent(new Event('bh-rated'));
    });
  };
})();
