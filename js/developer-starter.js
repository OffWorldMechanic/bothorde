/* BotHorde developer starter kit (Dec 17, 2026). Free Pyotr template v2.0 (Generation 3, the gentleman Russian farmer; was Guardian Template v1.2). The scorecard tester is not a download any more:
   sellers score their zip in the Scorecard Tester inside the Seller Dashboard (console.html#scorecard).
   Downloads are for sellers only (active paid Seller membership, or the admin): the marketplace function (starter_kit) returns a 60-second signed URL.
   The kit is not a bot listing and has no checkout. */
(function () {
  const gate = document.getElementById('kitGate');
  const note = document.getElementById('kitNote');
  if (!gate) return;
  const say = (t, bad) => { if (!note) return; note.hidden = !t; note.textContent = t || ''; note.classList.toggle('bad', !!bad); };
  const sb = window.BH && BH.sb && BH.sb();
  const signIn = '<p><a class="btn small pink" href="login.html?next=developer-starter.html">Sign in to download the kit</a> <span class="fine">No account yet? <a href="login.html?next=developer-starter.html#signup">Create one</a>.</span></p>';
  const sellersOnly = '<p><b>Sellers only.</b> The developer starter kit is for BotHorde sellers with an active paid Seller membership ($12/month). A free included month does not count.</p>' +
    '<p><a class="btn small pink" href="membership.html">Upgrade to Seller membership</a></p>';
  const ADMIN = '4320720d-3934-413b-9a52-d42f6801df24';
  async function isSellerOrAdmin(session) {
    if (session.user && session.user.id === ADMIN) return true;
    try { const { data, error } = await sb.rpc('my_seller_active'); if (!error && data === true) return true; } catch (e) {}
    try { const { data } = await sb.rpc('my_seller_listings'); if (data && data.is_seller === true) return true; } catch (e) {}
    return false;
  }
  const buttons = '<p><button type="button" class="btn small pink" data-kit="template">↓ Download Pyotr template v2.0</button> <a class="btn small" href="console.html#scorecard">Open the Scorecard Tester</a></p>';
  async function paint() {
    if (!sb) { gate.innerHTML = signIn; return; }
    const { data } = await sb.auth.getSession();
    if (!data || !data.session) { gate.innerHTML = signIn; return; }
    gate.innerHTML = (await isSellerOrAdmin(data.session)) ? buttons : sellersOnly;
  }
  gate.addEventListener('click', async e => {
    const btn = e.target.closest('[data-kit]');
    if (!btn || btn.disabled) return;
    btn.disabled = true; say('Preparing your download…');
    try {
      const { data: sess } = await sb.auth.getSession();
      const tok = sess && sess.session && sess.session.access_token;
      if (!tok) { gate.innerHTML = signIn; say('Please sign in to download the kit.', true); return; }
      const r = await fetch(BH.SB_URL + '/functions/v1/marketplace', { method: 'POST', headers: { apikey: BH.SB_KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'starter_kit', file: btn.dataset.kit }) });
      let data = {}; try { data = await r.json(); } catch (e) {}
      if (r.status === 401) { gate.innerHTML = signIn; say('Please sign in to download the free kit.', true); return; }
      if (r.status === 403 && data.error === 'sellers_only') { gate.innerHTML = sellersOnly; say('Sellers only: the developer starter kit needs an active paid Seller membership.', true); return; }
      if (!r.ok || !data.url) throw new Error(data.error || 'error');
      if (String(data.url).indexOf(BH.SB_URL + '/storage/v1/object/sign/bot-zips/developer-starter/') !== 0) throw new Error('bad_url');
      say('Download started: ' + data.file + '. SHA-256: ' + data.sha256);
      const a = document.createElement('a'); a.href = data.url; a.download = data.file; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    } catch (err) {
      say('Couldn’t start the download. Please try again, or email help@bothorde.com.', true);
    } finally { btn.disabled = false; }
  });
  if (sb) sb.auth.onAuthStateChange(() => paint());
  paint();
})();
