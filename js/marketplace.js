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
  const TRADES = ['Chef', 'Baker', 'Lawyer', 'Mechanic', 'Home Repair', 'Doctor', 'Nurse', 'Fitness', 'Counselor', 'Math', 'Science', 'Reading', 'Storyteller', 'Money', 'Budgeting', 'Small Business', 'Sales', 'Marketing', 'Travel', 'Organizing', 'Schedules', 'Tech Help', 'Gaming', 'Fun', 'Holidays', 'Other'];
  const TERMS = `<ul class="mk-terms fine">
      <li><b>Seller membership.</b> Selling needs an active Seller membership ($12/month, includes the $4 Membership). If it lapses, your listings are hidden and new uploads stop until you rejoin. Earnings you already made are still paid out.</li>
      <li><b>75/25 split.</b> You get 75% of each sale after Stripe fees and taxes. BotHorde keeps 25%.</li>
      <li><b>Payouts.</b> Seller earnings are paid out 7 days after each sale, to your Stripe payout account once it is set up. Earnings from a sale that is disputed or charged back are reversed.</li>
      <li><b>13+ only.</b> You must be 13 or older to sell (under 18 needs a parent or guardian to set up payouts).</li>
      <li><b>No fake ratings or reviews.</b> No paying for, trading or writing your own ratings.</li>
      <li><b>All sales are final.</b> Buyers get an instant digital download. If something is wrong with a purchase, buyers contact BotHorde within 5 days of purchase so we can make it right.</li>
      <li><b>BotHorde may reject or remove</b> any bot, for any reason, before or after it lists.</li>
      <li><b>X Verified Sellers.</b> Verify the X account you own with “Verify with X”, and your bots show a ✓ @handle badge that links to your X profile, so buyers know who made them.</li>
      <li><b>Seller logo.</b> Any logo you upload is reviewed by BotHorde first and must be yours to use. Until it is approved a placeholder shows.</li>
      <li><b>Ratings are real.</b> Only buyers who own a bot can rate it, once each. Never ask for, buy or fake ratings; we remove bots and accounts that do.</li>
      <li>Every upload is scanned for safety and art, then reviewed by BotHorde before it can sell. Price $0.50 to $200.</li></ul>`;

  /* ---------- member console ---------- */
  const sell = $('sellBody');
  async function paintSell() {
    if (!sell) return;
    const sb = BH.sb && BH.sb(); if (!sb) return;
    const M = BH.member || {};
    const { data: u } = await sb.auth.getUser(); const user = u && u.user; if (!user) return;
    const [subs, earns, acct, logo, lim] = await Promise.all([
      sb.from('member_submissions').select('id,bot_name,price_cents,status,member_summary,art_verdict,av_verdict,card_path,notes,created_at').order('created_at', { ascending: false }).limit(50),
      sb.from('seller_earnings').select('id,gross_cents,fee_cents,tax_cents,net_cents,seller_cents,status,created_at').order('created_at', { ascending: false }).limit(100),
      sb.from('seller_accounts').select('details_submitted,payouts_enabled,transfers_active').maybeSingle(),
      sb.from('seller_logos').select('status,approved_path,notes').maybeSingle(),
      sb.rpc('my_seller_listings').then(r => r.data || {}, () => ({}))]);
    // Ken, Dec 16: one upload waiting at a time, and at most 10 bots listed per seller account (the server enforces both).
    const CAP = lim.listing_cap, listedN = Number(lim.listed_count || 0), pendingZip = lim.pending_zip === true;
    const capFull = CAP != null && listedN >= CAP;
    const capLine = CAP != null ? `<p class="fine mk-cap"><b>${listedN} of ${CAP}</b> bots listed. Each seller account can list up to ${CAP} bots for sale.</p>` : '';
    const dropMsg = pendingZip ? '<p class="auth-note mk-wait"><b>One upload at a time.</b> Your last bot is waiting for its scan or BotHorde review. You can send the next one as soon as it’s decided.</p>'
      : capFull ? `<p class="auth-note mk-wait"><b>You’ve reached the ${CAP}-bot limit.</b> Each seller account can list up to ${CAP} bots. Ask BotHorde to take one down if you want to list a new one.</p>` : '';
    const list = (subs.data || []).map(s => `<li class="mk-sub">${card(s.card_path)}<div><b>${esc(s.bot_name)}</b> · ${cents(s.price_cents)}
        <br><span class="mk-st mk-${esc(s.status)}">${esc(STATUS[s.status] || s.status)}</span>${['pass', 'needs_review'].includes(s.status) ? ' <span class="fine">' + (s.av_verdict === 'CLEAN' ? 'Virus scan passed.' : 'Virus scan runs within about 15 minutes.') + '</span>' : ''}
        ${s.member_summary ? `<p class="fine">${esc(s.member_summary)}</p>` : ''}${s.notes ? `<p class="fine"><b>BotHorde:</b> ${esc(s.notes)}</p>` : ''}</div></li>`).join('');
    const E = earns.data || [];
    const lapsed = !M.isSeller && ((subs.data || []).some(s => s.status === 'listed') || E.length > 0);
    const pend = E.filter(e => ['pending_payout', 'transferring', 'failed'].includes(e.status)).reduce((a, e) => a + e.seller_cents, 0);
    const paid = E.filter(e => e.status === 'transferred').reduce((a, e) => a + e.seller_cents, 0);
    const A = acct.data;
    const payout = !A && !M.isSeller ? `<p class="fine">Payout setup opens once you have a Seller membership ($12/month).</p>` : !A ? `<p class="fine">Set up a Stripe payout account so your 75% is sent to your bank automatically.</p><button type="button" class="btn small" data-mk-payouts>Set up payouts</button>`
      : A.transfers_active ? `<p class="fine"><b>Payouts are on.</b> Sales are sent to your Stripe account automatically.</p><button type="button" class="btn ghost small" data-mk-dash>Open payout dashboard</button>`
      : `<p class="fine">Your payout account isn’t finished yet. Sales stay pending until it is.</p><button type="button" class="btn small" data-mk-payouts>Finish payout setup</button> <button type="button" class="btn ghost small" data-mk-refresh>Check again</button>`;
    const L = logo.data || {}, me = { author: 'You', logoPath: L.approved_path || '' };
    const logoBlock = `<article class="des-block"><h3>Your seller logo</h3>
          <div class="mk-logo-row">${BH.logoHTML ? BH.logoHTML(me) : ''}<div class="fine">${L.status === 'pending' ? 'New logo waiting for BotHorde review.' : L.status === 'rejected' ? 'Your last logo wasn’t accepted' + (L.notes ? ': ' + esc(L.notes) : '') + '.' : L.approved_path ? 'Showing on your listings and stat cards.' : 'A placeholder shows until your logo is approved.'}</div></div>
          ${M.isSeller ? `<form id="mkLogoForm" novalidate><label for="mk-logo">Logo (PNG, JPG or WebP, square works best; we resize it to 256×256)</label><input id="mk-logo" type="file" accept="image/png,image/jpeg,image/webp">
          <p class="fine">Your logo is shown with your bots. It must be yours to use: no fake ratings or badges, no copied brands, nothing for under-13s to be unsafe. BotHorde reviews every logo and may reject it.</p>
          <p class="auth-note" id="mkLogoNote" hidden role="status"></p><button class="btn small" type="submit">Send logo for review</button></form>` : '<p class="fine">Seller members can add a logo.</p>'}</article>`;
    sell.innerHTML = `
      <div class="designer-menus">
        <article class="des-block">
          <h3>Drop box</h3>
          ${M.isSeller ? capLine + dropMsg : ''}
          ${M.isSeller && !dropMsg ? `<form id="mkForm" novalidate>
            <label for="mk-name">Bot name</label><input id="mk-name" maxlength="80" required autocomplete="off">
            <label for="mk-desc">Description</label><textarea id="mk-desc" rows="3" maxlength="2000"></textarea>
            <label for="mk-trade">Category (what the bot does)</label><select id="mk-trade">${TRADES.map(t => `<option${t === 'Other' ? ' selected' : ''}>${t}</option>`).join('')}</select>
            <label for="mk-price">Asking price (USD)</label><input id="mk-price" type="number" min="0.50" max="200" step="0.01" placeholder="4.99" required>
            <label for="mk-zip">Bot zip (up to 10 MB)</label><input id="mk-zip" type="file" accept=".zip,application/zip" required>
            <p class="fine"><a href="BOTHORDE-MEMBER-BOT-REQUIREMENTS.txt" download>Download the bot requirements</a> before you zip.</p>
            ${TERMS}
            <label class="mk-agree"><input type="checkbox" id="mk-agree"> I’m 13 or older and I agree to these terms.</label>
            <p class="auth-note" id="mkNote" hidden role="status"></p>
            <button class="btn small pink" type="submit">Submit for scan</button></form>`
          : M.isSeller ? '' : `<p>Selling bots needs a <b>Seller membership ($12/month)</b>. It includes everything in the $4 Membership (free updates on bots you own, extra 10% off) plus uploading and selling your own bots. BotHorde scans and reviews every bot before it sells.</p>
             ${M.isMember ? '<button type="button" class="btn small pink" data-upd-upgrade>Upgrade to Seller · $12/month</button>' : '<button type="button" class="btn small pink" data-upd-join data-plan="seller">Become a Seller · $12/month</button>'}
             ${lapsed ? '<p class="fine"><b>Your listings are hidden while you are not a Seller member.</b> They go live again as soon as you rejoin. Earnings you already made are still paid out.</p>' : ''} <a class="fine" href="BOTHORDE-MEMBER-BOT-REQUIREMENTS.txt" download>Bot requirements</a>${TERMS}`}
        </article>
        ${logoBlock}
        <article class="des-block"><h3>My submissions</h3>${list ? `<ul class="mk-list">${list}</ul>` : '<p class="fine">No submissions yet.</p>'}</article>
        <article class="des-block" id="payouts"><h3>Sales and payouts</h3>
          <p><span class="fine">Pending payout</span><br><span class="mem-price">${cents(pend)}</span></p>
          <p class="fine">Paid out so far: ${cents(paid)} · ${E.length} sale${E.length === 1 ? '' : 's'}</p>
          ${E.length ? `<div class="mk-tw"><table class="mk-tbl"><tr><th>Date</th><th>Sale</th><th>Fees+tax</th><th>You get</th><th>Status</th></tr>${E.slice(0, 20).map(e => `<tr><td>${esc(new Date(e.created_at).toLocaleDateString())}</td><td>${cents(e.gross_cents)}</td><td>${cents(e.fee_cents + e.tax_cents)}</td><td><b>${cents(e.seller_cents)}</b></td><td>${esc(EARN[e.status] || e.status)}</td></tr>`).join('')}</table></div>` : ''}
          ${payout}<p class="auth-note" id="mkPayNote" hidden role="status"></p></article>
      </div>`;
    const f = $('mkForm'); if (f) f.addEventListener('submit', ev => { ev.preventDefault(); submit(sb, user); });
    const lf = $('mkLogoForm'); if (lf) lf.addEventListener('submit', ev => { ev.preventDefault(); sendLogo(sb, user); });
    document.dispatchEvent(new Event('bh-sell-painted'));
  }
  function note(id, msg, bad) { const n = $(id); if (!n) return; n.hidden = !msg; n.textContent = msg || ''; n.classList.toggle('bad', !!bad); }
  /* Resize any picture to a 256x256 square (centre crop) in the browser, keep it small, upload to the private pending bucket, then ask for review. */
  async function sendLogo(sb, user) {
    const file = $('mk-logo').files[0], say = (t, bad) => note('mkLogoNote', t, bad);
    if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) return say('Choose a PNG, JPG or WebP picture.', 1);
    if (file.size > 5 * 1024 * 1024) return say('That picture is over 5 MB. Choose a smaller one.', 1);
    const btn = $('mkLogoForm').querySelector('button'); btn.disabled = true; say('Resizing…');
    try {
      const bmp = await createImageBitmap(file), s = Math.min(bmp.width, bmp.height), c = document.createElement('canvas'); c.width = c.height = 256;
      c.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 256, 256);
      let blob = await new Promise(r => c.toBlob(r, 'image/png')), ext = 'png';
      if (blob && blob.size > 250000) { blob = await new Promise(r => c.toBlob(r, 'image/webp', 0.85)); ext = 'webp'; }
      if (!blob || blob.size > 290000) throw new Error('big');
      const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8).padEnd(6, '0')}.${ext}`, path = `${user.id}/${name}`;
      const up = await sb.storage.from('seller-logos-pending').upload(path, blob, { contentType: blob.type, upsert: false });
      if (up.error) throw new Error('up');
      await fn({ action: 'logo_submit', path });
      say('Sent. BotHorde will review your logo.'); setTimeout(paintSell, 800);
    } catch (e) {
      if (e && e.message === 'logo_pending') say('Your last logo is still waiting for BotHorde review. You can send a new one once it’s decided.', 1);
      else if (e && e.message === 'mfa_code_required') say('Please sign out and back in with your 2FA code, then try again.', 1);
      else if (e && e.message === 'logo_rejected') say('That picture didn’t pass the safety check. Try a plain PNG, JPG or WebP.', 1);
      else say('Couldn’t send your logo. Only active members can add one.', 1);
    }
    btn.disabled = false;
  }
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
    const ins = await sb.from('member_submissions').insert({ id, user_id: user.id, bot_name: name, description: desc || null, price_cents: price, trade: ($('mk-trade').value || 'Other').slice(0, 40),
      file_path: path, file_name: fname, file_bytes: file.size, terms_accepted_at: new Date().toISOString() });
    btn.disabled = false;
    if (ins.error) {
      const em = String(ins.error.message || '');
      sb.storage.from('member-submissions').remove([path]).catch(() => {});
      if (/one_pending_zip/.test(em)) return note('mkNote', 'You already have a bot waiting for review. Send the next one once it’s decided.', 1);
      if (/listing_limit/.test(em)) return note('mkNote', 'You’ve reached the 10-bot limit for one seller account.', 1);
      if (/x_verification_required/.test(em)) return note('mkNote', 'Selling needs a verified X account. Use “Verify with X” under Account first.', 1);
      if (/twofa_required/.test(em)) return note('mkNote', 'Selling needs two-factor sign-in. Turn it on under Account first.', 1);
      if (/mfa_code_required/.test(em)) return note('mkNote', 'Please sign out and back in with your 2FA code, then upload again.', 1);
      return note('mkNote', 'We couldn’t save your submission (limit 10 a day). Try again later.', 1);
    }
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
  async function paintLogos() {
    const el = $('adminLogos'); if (!el) return;
    let r; try { r = await fn({ action: 'admin_logo_queue' }); } catch (e) { return; }
    el.innerHTML = (r.items || []).length ? '<h2>Seller logos waiting</h2>' + r.items.map(i => `<article class="des-block mk-logoq" data-uid="${esc(i.user_id)}">
      ${i.url ? `<img src="${esc(i.url)}" alt="Logo from ${esc(i.seller_name)}">` : ''}<div><b>${esc(i.seller_name)}</b><span class="fine"> ${i.has_current ? '(replaces their current logo)' : '(first logo)'}</span><br>
      <input class="mk-lnote" maxlength="500" placeholder="Note to member (optional)"><br>
      <button type="button" class="btn small pink" data-mk-logo="approve">Approve</button> <button type="button" class="btn ghost small" data-mk-logo="reject">Reject</button> <span class="fine mk-lres"></span></div></article>`).join('') : '';
  }
  if ($('adminLogos')) {
    paintLogos();
    $('adminLogos').addEventListener('click', async ev => {
      const b = ev.target.closest('[data-mk-logo]'); if (!b) return; const art = b.closest('.mk-logoq'); b.disabled = true;
      try { await fn({ action: 'admin_logo_decide', user_id: art.dataset.uid, decision: b.dataset.mkLogo, notes: art.querySelector('.mk-lnote').value.trim() || null }); art.querySelector('.mk-lres').textContent = b.dataset.mkLogo === 'approve' ? 'Approved.' : 'Rejected.'; setTimeout(paintLogos, 900); }
      catch (e) { art.querySelector('.mk-lres').textContent = 'Couldn’t do that.'; b.disabled = false; }
    });
  }
  /* Approve all clean (Ken, Dec 16): lists every zip that passed the scan (not "needs review") and approves every waiting logo. */
  const bulk = $('adminBulk');
  if (bulk) bulk.addEventListener('click', async () => {
    const out = $('adminBulkNote');
    if (!confirm('Approve every clean bot zip and every waiting logo now?')) return;
    bulk.disabled = true; out.hidden = false; out.textContent = 'Approving…';
    try {
      const r = await fn({ action: 'admin_approve_clean' });
      out.textContent = `Listed ${r.zips_listed} bot${r.zips_listed === 1 ? '' : 's'}, approved ${r.logos_approved} logo${r.logos_approved === 1 ? '' : 's'}.` +
        ((r.skipped || []).length ? ' Skipped: ' + r.skipped.map(x => x.name + ' (' + x.why + ')').join('; ') : '');
      paintLogos(); paintQueue($('adminAll') && $('adminAll').checked ? 'all' : 'queue');
    } catch (e) { out.textContent = 'Couldn’t approve right now.'; }
    bulk.disabled = false;
  });
  /* Ken, Dec 15: show the level each upload reached or stopped at. Upload check -> Virus scan (ClamAV, GitHub Action) -> Policy scan -> Ken. */
  function stages(s) {
    const missing = /file missing/.test(s.notes || '') || s.av_detail === 'file missing';
    const pol = s.scan_verdict, av = s.av_verdict, polBlocked = pol === 'BLOCKED', avBad = av === 'INFECTED';
    const st = [];
    st.push(missing ? ['bad', 'Upload check ✗', 'file missing'] : ['ok', 'Upload check ✓']);
    st.push(avBad ? ['bad', 'Virus scan ✗', s.av_detail || 'flagged'] : av === 'CLEAN' ? ['ok', 'Virus scan ✓'] : av === 'ERROR' ? ['warn', 'Virus scan ⚠', (s.av_detail || 'error') + ', retries hourly']
      : polBlocked || missing ? ['skip', 'Virus scan –', 'skipped'] : ['wait', 'Virus scan …', 'runs every 15 min']);
    st.push(polBlocked ? ['bad', 'Policy scan ✗', ((rep => (rep.findings || []).map(f => f.message || f.msg).filter(Boolean).slice(0, 2).join('; '))(s.scan_report || {})) || 'blocked']
      : pol === 'PASS' || pol === 'PRECHECK_OK' ? ['ok', 'Policy scan ✓'] : pol === 'NEEDS_REVIEW' ? ['warn', 'Policy scan ⚠', 'needs a closer look'] : ['wait', 'Policy scan …', 'waiting']);
    const done = s.status === 'listed' ? ['ok', 'Listed'] : s.status === 'rejected' ? ['bad', 'Rejected by Ken'] : s.status === 'blocked' ? ['bad', 'Stopped'] :
      av === 'CLEAN' && (pol === 'PASS' || pol === 'PRECHECK_OK' || pol === 'NEEDS_REVIEW') ? ['ok', 'Waiting for Ken'] : ['wait', 'Waiting for Ken', 'after both scans'];
    st.push(done);
    return '<p class="mk-stages">' + st.map(x => '<span class="mk-stage mk-stage-' + x[0] + '"' + (x[2] ? ' title="' + esc(x[2]) + '"' : '') + '>' + esc(x[1]) + (x[2] && x[0] !== 'ok' ? ' <small>(' + esc(x[2]) + ')</small>' : '') + '</span>').join(' → ') + '</p>';
  }
  async function paintQueue(which) {
    if (!token()) { q.innerHTML = '<p>Please <a href="login.html">sign in</a>.</p>'; return; }
    let r; try { r = await fn({ action: 'admin_queue', which }); } catch (e) { q.innerHTML = '<p>This page is for BotHorde admins only.</p>'; return; }
    const items = r.items || [];
    q.innerHTML = items.length ? items.map(s => {
      const rep = s.scan_report || {}, gate = (s.art_verdict === 'PASS' || (!s.art_verdict && s.scan_verdict === 'PRECHECK_OK')) && s.price_cents >= 25 && s.price_cents <= 20000 && ['pass', 'needs_review'].includes(s.status) && s.av_verdict === 'CLEAN';
      const finds = (rep.findings || []).slice(0, 12).map(f => `<li>${esc(f.severity || f.level || '')} ${esc(f.message || f.msg || f.rule || JSON.stringify(f))}</li>`).join('');
      return `<article class="des-block mk-q" data-id="${esc(s.id)}">${card(s.card_path)}<div>
        <h3>${esc(s.bot_name)} <span class="fine">${cents(s.price_cents)} · by ${esc(s.seller_name || 'member')}</span></h3>
        <p><span class="mk-st mk-${esc(s.status)}">${esc(STATUS[s.status] || s.status)}</span> · scan <b>${esc(s.scan_verdict || '-')}</b> · art <b>${esc(s.art_verdict || '-')}</b> · ${esc(s.file_name || '')} (${Math.round((s.file_bytes || 0) / 1024)} KB)</p>
        ${stages(s)}
        ${s.description ? `<p class="fine">${esc(s.description)}</p>` : ''}${s.member_summary ? `<p class="fine"><b>Summary:</b> ${esc(s.member_summary)}</p>` : ''}
        ${finds ? `<details><summary>Findings</summary><ul class="fine">${finds}</ul></details>` : ''}
        <details><summary>Full report</summary><pre class="mk-pre">${esc(JSON.stringify(rep, null, 2)).slice(0, 20000)}</pre></details>
        ${s.zip_url ? `<p><a class="fine" href="${esc(s.zip_url)}" rel="noopener">Download zip</a></p>` : ''}
        ${['pass', 'needs_review', 'blocked'].includes(s.status) ? `<label class="fine">Note to member<input class="mk-notes" maxlength="2000"></label>
        <button type="button" class="btn small pink" data-mk-dec="approve" ${gate ? '' : 'disabled title="Needs virus scan clean, art PASS, scan pass/needs review and a $0.25-$200 price"'}>Approve and list</button>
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

  /* ---------- public member-bot listings (also on the home wheels) ---------- */
  const g = $('mktGrid');
  if (g) (async () => {
    const r = await fetch(BH.SB_URL + '/rest/v1/member_listings?select=*&order=listed_at.desc&limit=200', { headers: Object.assign({ apikey: BH.SB_KEY, Accept: 'application/json' }, token() ? { Authorization: 'Bearer ' + token() } : {}), credentials: 'omit', cache: 'no-store' });
    const rows = r.ok ? await r.json() : [];
    if (BH.ratingsReady) await BH.ratingsReady;
    const fx = $('mktSearch');
    if (fx && rows.length) { fx.hidden = false; fx.querySelector('input').addEventListener('input', ev => {
      const t = ev.target.value.trim().toLowerCase().replace(/^@/, ''), x = /^@/.test(ev.target.value.trim());
      let shown = 0;
      g.querySelectorAll('.mk-item').forEach((el, i) => { const b = rows[i] || {};
        const hit = !t || String(b.x_handle || '').toLowerCase().includes(t) || (!x && [b.name, b.seller_name, b.trade, b.description].some(v => String(v || '').toLowerCase().includes(t)));
        el.hidden = !hit; if (hit) shown++; });
      const n = $('mktSearchN'); if (n) n.textContent = t ? shown + ' match' + (shown === 1 ? '' : 'es') : '';
    }); }
    g.innerHTML = rows.length ? rows.map(b => { const o = { id: b.slug, dbId: b.bot_id, author: b.seller_name, logoPath: b.logo_path };
      return `<article class="des-block mk-item">${b.card_path ? card(b.card_path) : ''}
      <h3>${esc(b.name)}</h3><p class="mk-seller">${BH.logoHTML ? BH.logoHTML(o, 'small') : ''}<span class="fine">by ${esc(b.seller_name || 'a BotHorde member')}${b.trade ? ' · ' + esc(b.trade) : ''}</span></p>
      ${b.x_handle && BH.xBadgeHTML ? `<p class="fine">${BH.xBadgeHTML(b.x_handle, b.x_blue === true)}</p>` : ''}
      <p>${BH.starsLine ? BH.starsLine(o) : ''}</p>
      ${b.description ? `<p class="fine">${esc(b.description)}</p>` : ''}
      <p><span class="price big">${cents(b.price_cents)}</span> <button class="btn small pink" type="button" data-buy-bot="${esc(b.bot_id)}" data-buy-slug="${esc(b.slug)}">Buy</button></p></article>`; }).join('')
      : '<p class="fine">No member bots for sale yet. Members can submit theirs from the <a href="console.html#sell">member page</a>.</p>';
  })();
})();
