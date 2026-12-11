/* BotHorde member marketplace (Dec 10).
   - console.html #sellBody: members-only drop box, my submissions + status, earnings, payouts (Stripe Connect Express)
   - admin.html #adminQueue: Ken's approval queue (server checks public.admins; this page only shows what the server allows)
   - member-bots.html #mktGrid: approved member bots for sale (category 'marketplace')
   Uploads go straight to the private bucket member-submissions/<user_id>/<submission_id>/<file> with RLS. */
(function () {
  if (!window.BH) return;
  const $ = id => document.getElementById(id);
  const esc = s => BH.esc(String(s == null ? '' : s));
  const cents = c => '$' + (Number(c || 0) / 100).toFixed(2);
  const FN = BH.SB_URL + '/functions/v1/marketplace';
  const MAX = 10 * 1024 * 1024;
  const STATUS = { submitted: 'Waiting for scan', scanning: 'Scanning', pass: 'Scan passed, waiting for BotHorde review', needs_review: 'Needs a closer look by BotHorde',
    blocked: 'Blocked by the scan', approved: 'Approved', rejected: 'Not accepted', listed: 'Listed for sale' };
  const EARN = { pending_payout: 'Pending payout', transferring: 'Paying out', transferred: 'Paid out', failed: 'Pending payout (retrying)', canceled: 'Canceled (refund)', reversed: 'Reversed (refund)' };
  function token() { try { const v = JSON.parse(localStorage.getItem('sb-zfejbroayaodtutktvvz-auth-token') || 'null'); return v && v.access_token || ''; } catch (e) { return ''; } }
  async function fn(body) {
    const r = await fetch(FN, { method: 'POST', headers: { apikey: BH.SB_KEY, Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error(j.error || 'error'), { data: j });
    return j;
  }
  const card = p => p && BH.iconUrl(p) ? `<img class="mk-card" src="${esc(BH.iconUrl(p))}" alt="Stat card" loading="lazy">` : '';
  const TERMS = `<ul class="mk-terms fine">
      <li><b>75/25 split.</b> You get 75% of each sale after Stripe fees and taxes. BotHorde keeps 25%.</li>
      <li><b>Payouts.</b> Your share is recorded as <i>pending payout</i> on every sale and sent to your Stripe payout account once it is set up.</li>
      <li><b>13+ only.</b> You must be 13 or older to sell (under 18 needs a parent or guardian to set up payouts).</li>
      <li><b>No fake ratings or reviews.</b> No paying for, trading or writing your own ratings.</li>
      <li><b>All sales are final.</b> Buyers get an instant digital download.</li>
      <li><b>BotHorde may reject or remove</b> any bot, for any reason, before or after it lists.</li>
      <li>Every upload is scanned for safety and art, then reviewed by BotHorde before it can sell. Price $0.50 to $200.</li></ul>`;

  /* ---------- member console ---------- */
  const sell = $('sellBody');
  async function paintSell() {
    if (!sell) return;
    const sb = BH.sb && BH.sb(); if (!sb) return;
    const M = BH.member || {};
    const { data: u } = await sb.auth.getUser(); const user = u && u.user; if (!user) return;
    const [subs, earns, acct] = await Promise.all([
      sb.from('member_submissions').select('id,bot_name,price_cents,status,member_summary,art_verdict,card_path,notes,created_at').order('created_at', { ascending: false }).limit(50),
      sb.from('seller_earnings').select('id,gross_cents,fee_cents,tax_cents,net_cents,seller_cents,status,created_at').order('created_at', { ascending: false }).limit(100),
      sb.from('seller_accounts').select('details_submitted,payouts_enabled,transfers_active').maybeSingle()]);
    const list = (subs.data || []).map(s => `<li class="mk-sub">${card(s.card_path)}<div><b>${esc(s.bot_name)}</b> · ${cents(s.price_cents)}
        <br><span class="mk-st mk-${esc(s.status)}">${esc(STATUS[s.status] || s.status)}</span>
        ${s.member_summary ? `<p class="fine">${esc(s.member_summary)}</p>` : ''}${s.notes ? `<p class="fine"><b>BotHorde:</b> ${esc(s.notes)}</p>` : ''}</div></li>`).join('');
    const E = earns.data || [];
    const pend = E.filter(e => ['pending_payout', 'transferring', 'failed'].includes(e.status)).reduce((a, e) => a + e.seller_cents, 0);
    const paid = E.filter(e => e.status === 'transferred').reduce((a, e) => a + e.seller_cents, 0);
    const A = acct.data;
    const payout = !A ? `<p class="fine">Set up a Stripe payout account so your 75% is sent to your bank automatically.</p><button type="button" class="btn small" data-mk-payouts>Set up payouts</button>`
      : A.transfers_active ? `<p class="fine"><b>Payouts are on.</b> Sales are sent to your Stripe account automatically.</p><button type="button" class="btn ghost small" data-mk-dash>Open payout dashboard</button>`
      : `<p class="fine">Your payout account isn’t finished yet. Sales stay pending until it is.</p><button type="button" class="btn small" data-mk-payouts>Finish payout setup</button> <button type="button" class="btn ghost small" data-mk-refresh>Check again</button>`;
    sell.innerHTML = `
      <div class="designer-menus">
        <article class="des-block">
          <h3>Drop box</h3>
          ${M.isMember ? `<form id="mkForm" novalidate>
            <label for="mk-name">Bot name</label><input id="mk-name" maxlength="80" required autocomplete="off">
            <label for="mk-desc">Description</label><textarea id="mk-desc" rows="3" maxlength="2000"></textarea>
            <label for="mk-price">Asking price (USD)</label><input id="mk-price" type="number" min="0.50" max="200" step="0.01" placeholder="4.99" required>
            <label for="mk-zip">Bot zip (up to 10 MB)</label><input id="mk-zip" type="file" accept=".zip,application/zip" required>
            <p class="fine"><a href="BOTHORDE-MEMBER-BOT-REQUIREMENTS.txt" download>Download the bot requirements</a> before you zip.</p>
            ${TERMS}
            <label class="mk-agree"><input type="checkbox" id="mk-agree"> I’m 13 or older and I agree to these terms.</label>
            <p class="auth-note" id="mkNote" hidden role="status"></p>
            <button class="btn small pink" type="submit">Submit for scan</button></form>`
          : `<p>Selling bots is a member perk. Members can upload their own bots, and BotHorde scans and reviews them before they sell.</p>
             <button type="button" class="btn small pink" data-upd-join>Join for $4/month</button> <a class="fine" href="BOTHORDE-MEMBER-BOT-REQUIREMENTS.txt" download>Bot requirements</a>${TERMS}`}
        </article>
        <article class="des-block"><h3>My submissions</h3>${list ? `<ul class="mk-list">${list}</ul>` : '<p class="fine">No submissions yet.</p>'}</article>
        <article class="des-block" id="payouts"><h3>Sales and payouts</h3>
          <p><span class="fine">Pending payout</span><br><span class="mem-price">${cents(pend)}</span></p>
          <p class="fine">Paid out so far: ${cents(paid)} · ${E.length} sale${E.length === 1 ? '' : 's'}</p>
          ${E.length ? `<div class="mk-tw"><table class="mk-tbl"><tr><th>Date</th><th>Sale</th><th>Fees+tax</th><th>You get</th><th>Status</th></tr>${E.slice(0, 20).map(e => `<tr><td>${esc(new Date(e.created_at).toLocaleDateString())}</td><td>${cents(e.gross_cents)}</td><td>${cents(e.fee_cents + e.tax_cents)}</td><td><b>${cents(e.seller_cents)}</b></td><td>${esc(EARN[e.status] || e.status)}</td></tr>`).join('')}</table></div>` : ''}
          ${payout}<p class="auth-note" id="mkPayNote" hidden role="status"></p></article>
      </div>`;
    const f = $('mkForm'); if (f) f.addEventListener('submit', ev => { ev.preventDefault(); submit(sb, user); });
  }
  function note(id, msg, bad) { const n = $(id); if (!n) return; n.hidden = !msg; n.textContent = msg || ''; n.classList.toggle('bad', !!bad); }
  async function submit(sb, user) {
    const name = $('mk-name').value.trim(), desc = $('mk-desc').value.trim(), price = Math.round(parseFloat($('mk-price').value) * 100), file = $('mk-zip').files[0];
    if (!name) return note('mkNote', 'Give your bot a name.', 1);
    if (!(price >= 50 && price <= 20000)) return note('mkNote', 'Price must be $0.50 to $200.', 1);
    if (!file || !/\.zip$/i.test(file.name)) return note('mkNote', 'Choose your bot’s .zip file.', 1);
    if (file.size > MAX) return note('mkNote', 'That zip is over 10 MB. Make it smaller and try again.', 1);
    if (!$('mk-agree').checked) return note('mkNote', 'Please agree to the terms first.', 1);
    const btn = $('mkForm').querySelector('button[type=submit]'); btn.disabled = true; note('mkNote', 'Uploading…');
    const id = crypto.randomUUID();
    const fname = (file.name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+/, '').slice(0, 90).replace(/\.zip$/i, '') || 'bot') + '.zip';
    const path = `${user.id}/${id}/${fname}`;
    const up = await sb.storage.from('member-submissions').upload(path, file, { contentType: 'application/zip', upsert: false });
    if (up.error) { btn.disabled = false; return note('mkNote', 'Upload failed. Only active members can upload (zip up to 10 MB).', 1); }
    const ins = await sb.from('member_submissions').insert({ id, user_id: user.id, bot_name: name, description: desc || null, price_cents: price,
      file_path: path, file_name: fname, file_bytes: file.size, terms_accepted_at: new Date().toISOString() });
    btn.disabled = false;
    if (ins.error) return note('mkNote', 'We couldn’t save your submission (limit 10 a day). Try again later.', 1);
    note('mkNote', 'Submitted. Your bot is waiting for its safety scan.');
    setTimeout(paintSell, 800);
  }
  if (sell) {
    document.addEventListener('bh-member', paintSell);
    document.addEventListener('click', async ev => {
      const t = ev.target.closest('[data-mk-payouts],[data-mk-dash],[data-mk-refresh]'); if (!t) return;
      t.disabled = true; note('mkPayNote', 'One moment…');
      try {
        if (t.hasAttribute('data-mk-refresh')) { await fn({ action: 'payouts_status' }); note('mkPayNote', ''); paintSell(); return; }
        const r = await fn({ action: t.hasAttribute('data-mk-dash') ? 'payouts_dashboard' : 'payouts_setup' });
        if (r.url && /^https:\/\/([a-z0-9-]+\.)*stripe\.com\//.test(r.url)) location.assign(r.url);
      } catch (e) { note('mkPayNote', 'Payouts aren’t available right now. Please try again later.', 1); }
      t.disabled = false;
    });
    if (/[?&]payouts=/.test(location.search)) setTimeout(() => fn({ action: 'payouts_status' }).then(paintSell).catch(() => {}), 1500);
    const w = setInterval(() => { const sb = BH.sb && BH.sb(); if (!sb || !$('whoami') || $('whoami').textContent === '…') return; clearInterval(w); paintSell(); }, 400);
  }

  /* ---------- Ken's approval queue ---------- */
  const q = $('adminQueue');
  async function paintQueue(which) {
    if (!token()) { q.innerHTML = '<p>Please <a href="login.html">sign in</a>.</p>'; return; }
    let r; try { r = await fn({ action: 'admin_queue', which }); } catch (e) { q.innerHTML = '<p>This page is for BotHorde admins only.</p>'; return; }
    const items = r.items || [];
    q.innerHTML = items.length ? items.map(s => {
      const rep = s.scan_report || {}, gate = s.art_verdict === 'PASS' && s.price_cents >= 25 && s.price_cents <= 20000 && ['pass', 'needs_review'].includes(s.status);
      const finds = (rep.findings || []).slice(0, 12).map(f => `<li>${esc(f.severity || f.level || '')} ${esc(f.message || f.msg || f.rule || JSON.stringify(f))}</li>`).join('');
      return `<article class="des-block mk-q" data-id="${esc(s.id)}">${card(s.card_path)}<div>
        <h3>${esc(s.bot_name)} <span class="fine">${cents(s.price_cents)} · by ${esc(s.seller_name || 'member')}</span></h3>
        <p><span class="mk-st mk-${esc(s.status)}">${esc(STATUS[s.status] || s.status)}</span> · scan <b>${esc(s.scan_verdict || '-')}</b> · art <b>${esc(s.art_verdict || '-')}</b> · ${esc(s.file_name || '')} (${Math.round((s.file_bytes || 0) / 1024)} KB)</p>
        ${s.description ? `<p class="fine">${esc(s.description)}</p>` : ''}${s.member_summary ? `<p class="fine"><b>Summary:</b> ${esc(s.member_summary)}</p>` : ''}
        ${finds ? `<details><summary>Findings</summary><ul class="fine">${finds}</ul></details>` : ''}
        <details><summary>Full report</summary><pre class="mk-pre">${esc(JSON.stringify(rep, null, 2)).slice(0, 20000)}</pre></details>
        ${s.zip_url ? `<p><a class="fine" href="${esc(s.zip_url)}" rel="noopener">Download zip</a></p>` : ''}
        ${['pass', 'needs_review', 'blocked'].includes(s.status) ? `<label class="fine">Note to member<input class="mk-notes" maxlength="2000"></label>
        <button type="button" class="btn small pink" data-mk-dec="approve" ${gate ? '' : 'disabled title="Needs art PASS, scan pass/needs review and a $0.25-$200 price"'}>Approve and list</button>
        <button type="button" class="btn ghost small" data-mk-dec="reject">Reject</button>` : ''}
        <p class="auth-note" hidden role="status"></p></div></article>`;
    }).join('') : '<p class="fine">Nothing waiting for review.</p>';
  }
  if (q) {
    paintQueue('queue');
    const all = $('adminAll'); if (all) all.addEventListener('change', () => paintQueue(all.checked ? 'all' : 'queue'));
    q.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-mk-dec]'); if (!b) return;
      const art = b.closest('.mk-q'), n = art.querySelector('.auth-note');
      b.disabled = true;
      try {
        const r = await fn({ action: 'admin_decide', id: art.dataset.id, decision: b.dataset.mkDec, notes: art.querySelector('.mk-notes').value.trim() || null });
        n.hidden = false; n.textContent = r.status === 'listed' ? 'Listed for sale.' : 'Rejected.';
        setTimeout(() => paintQueue($('adminAll') && $('adminAll').checked ? 'all' : 'queue'), 900);
      } catch (e) { n.hidden = false; n.textContent = 'Couldn’t do that: ' + ((e.data && e.data.blockers || []).join(', ') || e.message); b.disabled = false; }
    });
  }

  /* ---------- public member-bot listings ---------- */
  const g = $('mktGrid');
  if (g) (async () => {
    const r = await fetch(BH.SB_URL + '/rest/v1/bots?select=id,slug,name,description,price_cents,designer_name,icon_path&status=eq.approved&category=eq.marketplace&order=created_at.desc&limit=200',
      { headers: { apikey: BH.SB_KEY, Accept: 'application/json' }, credentials: 'omit' });
    const rows = r.ok ? await r.json() : [];
    g.innerHTML = rows.length ? rows.map(b => `<article class="des-block mk-item">${card(b.icon_path)}
      <h3>${esc(b.name)}</h3><p class="fine">by ${esc(b.designer_name || 'a BotHorde member')}</p>
      ${b.description ? `<p class="fine">${esc(b.description)}</p>` : ''}
      <p><span class="price big">${cents(b.price_cents)}</span> <button class="btn small pink" type="button" data-mk-buy data-buy-bot="${esc(b.id)}" data-buy-slug="${esc(b.slug)}">Buy</button></p></article>`).join('')
      : '<p class="fine">No member bots for sale yet. Members can submit theirs from the <a href="console.html#sell">member page</a>.</p>';
    g.addEventListener('click', ev => { const b = ev.target.closest('[data-mk-buy]'); if (b && BH.startCheckout) BH.startCheckout(b); });
  })();
})();
