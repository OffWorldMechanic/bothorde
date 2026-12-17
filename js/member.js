/* BotHorde membership + bot updates (signed-in only). Works on the home page and the member console.
   - Owned bots with a newer approved revision get an update arrow above their head in the horde crowd.
   - "Update all" sits on top of the wheels when updates exist. Members move every owned bot to the newest;
     everyone else sees what membership is ($4/mo) with a Join button.
   - Tapping an owned bot opens a sheet: current vs newest revision, what changed, Keep current / Update.
   Enforcement is server-side: public.update_my_bots() needs an active membership; the download function serves
   only the revision you're on. Nothing here can grant an update by itself. */
(function () {
  if (!window.BH) return;
  const PRICE = '$4/month';
  const STRIPE = /^https:\/\/(checkout|billing)\.stripe\.com\//;
  const M = BH.member = { rows: [], isMember: false, isSeller: false, ready: false };
  const SELLER = '$12/month';

  function token() {
    try { const v = JSON.parse(localStorage.getItem('sb-zfejbroayaodtutktvvz-auth-token') || 'null'); return v && typeof v.access_token === 'string' && (!v.expires_at || v.expires_at * 1000 > Date.now() + 5000) ? v.access_token : ''; } catch (e) { return ''; }
  }
  function H(t) { return { apikey: BH.SB_KEY, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', Accept: 'application/json' }; }
  async function rest(path, opts) {
    const t = token(); if (!t) throw Object.assign(new Error('sign_in_required'), { code: 'sign_in_required' });
    const r = await fetch(BH.SB_URL + path, Object.assign({ headers: H(t), credentials: 'omit', cache: 'no-store' }, opts || {}));
    let body = null; try { body = await r.json(); } catch (e) {}
    if (!r.ok) { const m = String((body && (body.message || body.error)) || r.status); throw Object.assign(new Error(m), { code: /membership_required/.test(m) ? 'membership_required' : m }); }
    return body;
  }
  M.call = (action, plan) => rest('/functions/v1/membership', { method: 'POST', body: JSON.stringify(plan ? { action, plan } : { action }) });

  const label = (v, changelog) => { const m = typeof changelog === 'string' ? changelog.match(/\(r(\d+\.\d+\.\d+)[,)]/) : null; return m ? 'r' + m[1] : 'Revision ' + v; };
  const notes = r => r.latest_notes || (r.latest_changelog && !/^security review/i.test(r.latest_changelog) ? r.latest_changelog
    : 'Smarter skills, rules and docs from BotHorde: personality, speech and group-chat skills. Checked by BotHorde Security.');
  const nameOf = slug => (BH.byId && BH.byId(slug) || {}).name || slug;
  const pending = () => M.rows.filter(r => r.latest_version > r.current_version);

  async function load() {
    if (!token() || !BH.SB_URL) return;
    try {
      const [rows, mem, sel] = await Promise.all([
        rest('/rest/v1/my_bot_revisions?select=bot_id,slug,current_version,latest_version,latest_notes,latest_changelog,current_changelog,revisions_free,revision_price_cents'),
        rest('/rest/v1/rpc/my_membership_active', { method: 'POST', body: '{}' }),
        rest('/rest/v1/rpc/my_seller_active', { method: 'POST', body: '{}' }).catch(() => false)
      ]);
      M.rows = Array.isArray(rows) ? rows : []; M.isMember = mem === true; M.isSeller = M.isMember && sel === true; M.ready = true;
      paint();
      document.dispatchEvent(new CustomEvent('bh-member', { detail: { member: M.isMember, seller: M.isSeller } }));
    } catch (e) { /* signed out or offline: show nothing */ }
  }
  M.reload = load;

  /* Revision status for the wheels and cards (Ken, Dec 11): a newer revision is flagged passively ("New rev").
     Non-members get a newer revision only by buying it; members can take it with their membership. Nothing updates by itself. */
  BH.hasNewRev = slug => M.rows.some(r => r.slug === slug && r.latest_version > r.current_version);
  /* Seller revision pricing (Dec 17): a seller can make the newest revision free for past buyers (no membership needed). */
  const freeRev = r => !!r && r.revisions_free === true;
  BH.canBuyRev = slug => !!(BH.isOwned && BH.isOwned(slug)) && !M.isMember && BH.hasNewRev(slug) && !freeRev(M.rows.find(r => r.slug === slug));
  function paint() {
    const ups = pending();
    document.dispatchEvent(new CustomEvent('bh-revs', { detail: { newer: ups.map(r => r.slug), member: M.isMember } }));
    if (BH.hordeBuilder && BH.hordeBuilder.setUpdates) BH.hordeBuilder.setUpdates(ups.map(r => r.slug));
    const wheels = document.getElementById('wheels');
    let bar = document.getElementById('updBar');
    if (!wheels) return;
    if (!ups.length) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'updBar'; bar.className = 'upd-bar'; wheels.parentNode.insertBefore(bar, wheels); }
    bar.innerHTML = `<button type="button" class="upd-all" id="updAll"><span class="upd-ico" aria-hidden="true">&#8593;</span> Update all <span class="upd-n">${ups.length}</span></button>`;
  }

  /* ---------- sheet ---------- */
  function sheet(html) {
    close();
    const d = document.createElement('div');
    d.className = 'upd-sheet-wrap'; d.id = 'updSheet';
    d.innerHTML = `<div class="upd-sheet" role="dialog" aria-modal="true" aria-labelledby="updT">${html}<p class="upd-msg fine" id="updMsg" role="status"></p></div>`;
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-upd-close]')) close(); });
    document.body.appendChild(d);
    const f = d.querySelector('button'); if (f) f.focus();
  }
  function close() { const d = document.getElementById('updSheet'); if (d) d.remove(); }
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  const say = t => { const m = document.getElementById('updMsg'); if (m) m.textContent = t; };

  function joinHTML(lead) {
    return `<h3 id="updT">Get every update with Membership</h3>
      <p>${BH.esc(lead)}</p>
      <p class="upd-price"><b>${PRICE}</b> · unlimited updates for every bot you own · cancel any time</p>
      <p class="fine">As BotHorde improves each bot's skills, rules and docs, your bots get smarter. Without membership you keep the revision you bought.</p>
      <div class="upd-actions"><button type="button" class="btn pink" data-upd-join>Join for ${PRICE}</button><button type="button" class="btn ghost" data-upd-close>Not now</button></div>`;
  }
  function openBot(slug) {
    const r = M.rows.find(x => x.slug === slug);
    if (!r) return;
    const newer = r.latest_version > r.current_version;
    sheet(`<h3 id="updT">${BH.esc(nameOf(slug))}</h3>
      <div class="upd-revs"><div><span class="fine">You have</span><b>${BH.esc(label(r.current_version, r.current_changelog))}</b></div>
      <div><span class="fine">Newest</span><b>${BH.esc(label(r.latest_version, r.latest_changelog))}</b></div></div>
      ${newer ? `<p class="upd-what"><b>What changed:</b> ${BH.esc(notes(r))}</p>` : '<p>You’re on the newest revision.</p>'}
      ${newer && !M.isMember ? (freeRev(r) ? '<p class="fine"><b>Free update:</b> the seller made this revision free for past buyers.</p>' : `<p class="fine">Updates are included with Membership (${PRICE}).</p>`) : ''}
      <div class="upd-actions">${newer ? `<button type="button" class="btn pink" data-upd-one="${BH.esc(r.bot_id)}">Update</button><button type="button" class="btn ghost" data-upd-close>Keep current</button>` : '<button type="button" class="btn ghost" data-upd-close>Close</button>'}</div>`);
  }

  async function update(ids) {
    const allFree = !!ids && ids.length > 0 && ids.every(id => freeRev(M.rows.find(r => r.bot_id === id)));
    if (!M.isMember && !allFree) { sheet(joinHTML(ids ? 'Updating a bot is part of Membership.' : `${pending().length} of your bots have a newer revision.`)); return; }
    say('Updating…');
    try {
      const n = await rest('/rest/v1/rpc/update_my_bots', { method: 'POST', body: JSON.stringify(ids ? { p_bot_ids: ids } : {}) });
      await load();
      sheet(`<h3 id="updT">All set</h3><p>${Number(n) || 0} bot${Number(n) === 1 ? '' : 's'} moved to the newest revision. Download them again from your console to get the new files.</p>
        <div class="upd-actions"><a class="btn pink" href="console.html#deck">Go to my downloads</a><button type="button" class="btn ghost" data-upd-close>Close</button></div>`);
    } catch (e) {
      if (e.code === 'membership_required') { M.isMember = false; sheet(joinHTML('Updating is part of Membership.')); }
      else say('Couldn’t update right now. Please try again.');
    }
  }

  M.join = async function (btn, plan) {
    if (!token()) { location.assign('login.html?msg=signin'); return; }
    if (btn) btn.disabled = true;
    say('Opening secure checkout…');
    try {
      const d = await M.call('checkout', plan === 'seller' ? 'seller' : null);
      if (d && STRIPE.test(d.url || '')) { location.assign(d.url); return; }
      say('Checkout is unavailable right now. Please try again in a minute.');
    } catch (e) {
      const c = String(e.code || e.message);
      const t = c === 'already_member_use_upgrade' ? 'You’re already a member. Use “Upgrade to Seller”.' : c === 'already_member' ? 'You’re already a member.' : c === 'confirm_your_email_first' ? 'Please confirm your email first.' : c === 'sign_in_required' || c === '401' ? 'Please sign in first.' : 'Checkout is unavailable right now. Please try again in a minute.';
      say(t); const n = document.getElementById('memNote'); if (n) { n.hidden = false; n.textContent = t; }
    } finally { if (btn) btn.disabled = false; }
  };
  M.upgrade = async function (btn) {      // $4 member -> Seller: same subscription, price swapped, prorated charge
    if (btn) btn.disabled = true;
    const n = document.getElementById('memNote'), say2 = t => { say(t); if (n) { n.hidden = false; n.textContent = t; } };
    say2('Upgrading…');
    try {
      await M.call('upgrade');
      say2('You’re now a Seller. Stripe charges only the prorated difference for this month. Refreshing…');
      setTimeout(async () => { await load(); location.reload(); }, 3500);
    } catch (e) {
      const c = String(e.code || e.message);
      say2(c === 'already_seller' ? 'You’re already a Seller.' : c === 'no_active_membership' ? 'You need an active membership first.' : 'Couldn’t upgrade right now. Please try again, or email help@bothorde.com.');
      if (btn) btn.disabled = false;
    }
  };
  M.portal = async function (btn) {
    if (btn) btn.disabled = true;
    try { const d = await M.call('portal'); if (d && STRIPE.test(d.url || '')) { location.assign(d.url); return; } }
    catch (e) { const n = document.getElementById('memNote'); if (n) { n.hidden = false; n.textContent = 'Couldn’t open billing right now. Please try again, or email help@bothorde.com.'; } }
    finally { if (btn) btn.disabled = false; }
  };

  document.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('#updAll')) { e.preventDefault(); update(null); return; }
    const one = t.closest('[data-upd-one]'); if (one) { e.preventDefault(); update([one.getAttribute('data-upd-one')]); return; }
    const j = t.closest('[data-upd-join]'); if (j) { e.preventDefault(); M.join(j, j.getAttribute('data-plan')); return; }
    const up = t.closest('[data-upd-upgrade]'); if (up) { e.preventDefault(); M.upgrade(up); return; }
    const p = t.closest('[data-member-portal]'); if (p) { e.preventDefault(); M.portal(p); }
  });
  document.addEventListener('bh-owned-tap', e => openBot(e.detail && e.detail.slug));
  document.addEventListener('bh-owned', () => { if (M.ready) paint(); });
  document.addEventListener('bh-catalog', () => { if (M.ready) paint(); });
  load();
})();
