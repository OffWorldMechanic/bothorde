/* Seller dashboard "My listings": every bot the signed-in seller designed, with price + members-only saved together,
   and real sold-to-date counts (per version when more than one version has sold).
   Data: public.my_seller_listings() (RLS-safe, own bots only). Save: public.set_my_bot_price(bot, cents, members_only),
   which re-checks on the server: own bot, active Seller, live listing, $0.50-$200. Nothing here is trusted by the server. */
(function () {
  if (!window.BH) return;
  const $ = id => document.getElementById(id);
  const esc = s => BH.esc(String(s == null ? '' : s));
  const cents = c => '$' + (Number(c || 0) / 100).toFixed(2);
  const sell = $('sellBody');
  if (!sell) return;
  const ERR = { bad_price: 'Price must be $0.50 to $200.', sellers_only: 'Selling needs an active Seller membership.', not_your_bot: 'That bot isn’t yours.',
    not_live: 'Only live listings can be changed.', sign_in_required: 'Please sign in again.', bad_rev_price: 'Revision price must be $0.50 up to the bot’s price.' };
  const verLabel = (v, cl) => { const m = typeof cl === 'string' ? cl.match(/\(r(\d+\.\d+\.\d+)[,)]/) : null; return v == null ? 'older' : m ? 'r' + m[1] : 'Revision ' + v; };
  const thumb = l => { const k = (BH.byId && BH.byId(l.slug)) || (BH.STATIC_BOTS || []).find(b => b.id === l.slug); const src = (k && k.img) ? k.img.replace('-512.webp', '-256.webp') : (BH.iconUrl && BH.iconUrl(l.icon_path)) || ''; return src ? `<img src="${esc(src)}" alt="" width="64" height="64" loading="lazy" decoding="async">` : '<span></span>'; };
  let data = null, busy = false;

  function soldHTML(l) {
    const vs = (l.versions || []).filter(v => v.sold > 0);
    let h = `<b>${l.sold_total}</b> sold to date`;
    if (l.sold_in_bundles > 0) h += ` <span class="fine">(${l.sold_in_bundles} in bundles)</span>`;
    if (vs.length > 1) h += `<span class="sl-vers">By version: ${vs.map(v => `${esc(verLabel(v.version, v.changelog))} × ${v.sold}`).join(' · ')}</span>`;
    return h;
  }
  function card(l, canEdit) {
    const live = l.status === 'approved', dis = !canEdit || !live ? ' disabled' : '';
    const kind = l.category === 'marketplace' ? 'Marketplace bot' : 'Bot';
    const changed = l.price_cents !== l.default_price_cents;
    return `<li class="sl-card" data-bot="${esc(l.bot_id)}" data-name="${esc((l.name || '').toLowerCase())}">
      ${thumb(l)}
      <div><span class="sl-name">${esc(l.name)}</span><span class="sl-meta">${esc(kind)} · ${live ? 'Live' : esc(l.status)} · now ${cents(l.price_cents)}${l.members_only ? ' · <b>Members only</b>' : ''}</span></div>
      <form class="sl-form" novalidate>
        <label>Price (USD)
          <span class="sl-price"><input type="number" name="price" min="0.50" max="200" step="0.01" inputmode="decimal" value="${(l.price_cents / 100).toFixed(2)}"${dis} aria-label="Price in dollars for ${esc(l.name)}">
          <span class="fine">default ${cents(l.default_price_cents)}</span></span></label>
        <label class="sl-mo"><input type="checkbox" name="mo"${l.members_only ? ' checked' : ''}${dis}> Members only <span class="fine">(only active members can see and buy it)</span></label>
        <label class="sl-mo"><input type="checkbox" name="revfree"${l.revisions_free ? ' checked' : ''}${dis}> Revisions free for past buyers <span class="fine">(check it to run a free-update sale; uncheck to charge again)</span></label>
        <label class="sl-rev"${l.revisions_free ? ' hidden' : ''}>Newest revision price for past buyers (USD)
          <span class="sl-price"><input type="number" name="revprice" min="0.50" max="200" step="0.01" inputmode="decimal" placeholder="${(l.price_cents / 100).toFixed(2)}" value="${l.revision_price_cents ? (l.revision_price_cents / 100).toFixed(2) : ''}"${dis} aria-label="Newest revision price for ${esc(l.name)}">
          <span class="fine">blank = full price · members always update free</span></span></label>
        <div class="sl-btns"><button type="submit" class="btn small"${dis}>Save</button>${changed ? `<button type="button" class="btn ghost small" data-sl-reset="${(l.default_price_cents / 100).toFixed(2)}"${dis}>Reset to ${cents(l.default_price_cents)}</button>` : ''}</div>
        <p class="sl-msg" role="status" aria-live="polite"></p>
      </form>
      <p class="sl-sold">${soldHTML(l)}</p>
    </li>`;
  }
  function paint() {
    let box = $('slWrap');
    if (!box) { box = document.createElement('article'); box.id = 'slWrap'; box.className = 'des-block sl-wrap'; sell.insertBefore(box, sell.firstChild); }
    const L = data.listings || [], canEdit = data.is_seller === true;
    const total = L.reduce((a, l) => a + l.sold_total, 0);
    box.innerHTML = `<h3>My listings</h3>
      <p class="fine sl-sum">${L.length} bot${L.length === 1 ? '' : 's'} · ${total} sold to date${data.owner ? ' · Owner account: never billed, never lapses; your sales settle to BotHorde directly.' : ''}</p>
      ${canEdit ? '<p class="fine">Prices are $0.50 to $200. Horde discounts (3+ bots 10% off, 5+ 20%, 10+ 30%) and the member 10% are taken off your price at checkout. Counts only include real paid sales.</p>' : '<p class="fine"><b>Your listings are hidden while you are not a Seller member.</b> Rejoin to edit prices.</p>'}
      <div class="sl-tools"><input type="search" id="slFind" placeholder="Find a bot" aria-label="Find a bot">
        <span class="sl-nav" id="slNav"><button type="button" class="btn ghost small" data-sl-scroll="-1" aria-label="Scroll listings left" aria-controls="slGrid">◀</button><button type="button" class="btn ghost small" data-sl-scroll="1" aria-label="Scroll listings right" aria-controls="slGrid">▶</button></span></div>
      <p class="sl-hint">Swipe or use ◀ ▶ to scroll through your bots left to right.</p>
      <ul class="sl-grid" id="slGrid" tabindex="0" aria-label="My listings, scroll left to right">${L.map(l => card(l, canEdit)).join('')}</ul>`;
    const f = $('slFind');
    const g = $('slGrid'), nav = $('slNav');
    const syncNav = () => { if (!g || !nav) return; const over = g.scrollWidth > g.clientWidth + 2; nav.hidden = !over;
      const [pl, pr] = nav.querySelectorAll('button'); pl.disabled = g.scrollLeft <= 2; pr.disabled = g.scrollLeft + g.clientWidth >= g.scrollWidth - 2; };
    f.addEventListener('input', () => { const q = f.value.trim().toLowerCase(); box.querySelectorAll('.sl-card').forEach(c => { c.hidden = !!q && c.getAttribute('data-name').indexOf(q) < 0; }); if (g) g.scrollLeft = 0; syncNav(); });
    if (g) { g.addEventListener('scroll', syncNav, { passive: true }); window.addEventListener('resize', syncNav); requestAnimationFrame(syncNav); }
    // owner accounts have no payouts to set up
    if (data.owner) {
      const p = $('payouts');
      if (p) { p.querySelectorAll('[data-mk-payouts],[data-mk-dash],[data-mk-refresh]').forEach(b => b.remove()); p.querySelectorAll('p.fine').forEach(x => { if (/payout account|Payouts are on|Payout setup/i.test(x.textContent)) x.remove(); }); }
    }
  }
  async function load() {
    const sb = BH.sb && BH.sb(); if (!sb || busy) return;
    busy = true;
    try {
      const { data: d, error } = await sb.rpc('my_seller_listings');
      if (error || !d) return;
      if (!(d.listings || []).length) { const b = $('slWrap'); if (b) b.remove(); return; }
      data = d; paint();
    } catch (e) { /* dashboard still works without the list */ } finally { busy = false; }
  }
  sell.addEventListener('click', e => {
    const sc = e.target.closest('[data-sl-scroll]');
    if (sc) { const g = $('slGrid'); if (!g) return; const c = g.querySelector('.sl-card:not([hidden])'); const step = c ? c.getBoundingClientRect().width + 14 : 300;
      const n = Math.max(1, Math.floor(g.clientWidth / step)); const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      g.scrollBy({ left: (+sc.getAttribute('data-sl-scroll')) * step * n, behavior: reduce ? 'auto' : 'smooth' }); return; }
    const r = e.target.closest('[data-sl-reset]'); if (!r) return;
    const f = r.closest('form'); f.elements.price.value = r.getAttribute('data-sl-reset');
    f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true }));
  });
  sell.addEventListener('change', e => {   // show the revision price only while revisions are paid
    const t = e.target; if (!t || t.name !== 'revfree') return;
    const rv = t.closest('.sl-form').querySelector('.sl-rev'); if (rv) rv.hidden = t.checked;
  });
  sell.addEventListener('submit', async e => {
    const f = e.target.closest('.sl-form'); if (!f) return;
    e.preventDefault();
    const li = f.closest('.sl-card'), msg = f.querySelector('.sl-msg'), btn = f.querySelector('button[type=submit]');
    const price = Math.round(parseFloat(f.elements.price.value) * 100), mo = f.elements.mo.checked;
    const revFree = f.elements.revfree.checked, rv = f.elements.revprice.value.trim(), revPrice = rv ? Math.round(parseFloat(rv) * 100) : null;
    const say = (t, cls) => { msg.textContent = t; msg.className = 'sl-msg ' + (cls || ''); };
    if (!(price >= 50 && price <= 20000)) return say('Price must be $0.50 to $200.', 'bad');
    if (!revFree && revPrice !== null && !(revPrice >= 50 && revPrice <= price)) return say('Revision price must be $0.50 up to the bot’s price.', 'bad');
    btn.disabled = true; say('Saving…');
    const sb = BH.sb && BH.sb();
    try {
      const { data: r, error } = await sb.rpc('set_my_bot_price', { p_bot_id: li.getAttribute('data-bot'), p_price_cents: price, p_members_only: mo });
      if (error || !r || !r.ok) { say(ERR[(error && error.message || '').trim()] || 'Couldn’t save. Please try again.', 'bad'); btn.disabled = false; return; }
      const rp = await sb.rpc('set_my_bot_revision_pricing', { p_bot_id: li.getAttribute('data-bot'), p_free: revFree, p_price_cents: revFree ? null : revPrice });
      if (rp.error || !rp.data || !rp.data.ok) { say(ERR[(rp.error && rp.error.message || '').trim()] || 'Price saved, but the revision setting didn’t. Please try again.', 'bad'); btn.disabled = false; return; }
      try { sessionStorage.removeItem('bh_catalog_v4m'); sessionStorage.removeItem('bh_catalog_v4a'); } catch (x) {}
      const l = (data.listings || []).find(x => x.bot_id === li.getAttribute('data-bot'));
      if (l) { l.price_cents = r.price_cents; l.default_price_cents = r.default_price_cents; l.members_only = r.members_only; l.revisions_free = rp.data.revisions_free; l.revision_price_cents = rp.data.revision_price_cents; li.outerHTML = card(l, true); const n = document.querySelector('.sl-card[data-bot="' + l.bot_id + '"] .sl-msg'); if (n) { n.textContent = 'Saved.'; n.className = 'sl-msg ok'; } }
    } catch (x) { say('Couldn’t save. Please try again.', 'bad'); btn.disabled = false; }
  });
  document.addEventListener('bh-sell-painted', load);
  if (sell.children.length > 1 || (sell.firstElementChild && !/Loading/.test(sell.textContent))) load();
})();
