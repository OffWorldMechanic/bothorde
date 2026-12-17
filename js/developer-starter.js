/* BotHorde developer starter kit (Dec 17, 2026). Free Guardian Template v1.2 + scorecard tester.
   Downloads need a signed-in account: the marketplace function (starter_kit) returns a 60-second signed URL.
   The kit is not a bot listing and has no checkout. */
(function () {
  const gate = document.getElementById('kitGate');
  const note = document.getElementById('kitNote');
  if (!gate) return;
  const say = (t, bad) => { if (!note) return; note.hidden = !t; note.textContent = t || ''; note.classList.toggle('bad', !!bad); };
  const sb = window.BH && BH.sb && BH.sb();
  const signIn = '<p><a class="btn small pink" href="login.html?next=developer-starter.html">Sign in to download the free kit</a> <span class="fine">No account yet? <a href="login.html?next=developer-starter.html#signup">Create one</a>.</span></p>';
  const buttons = '<p><button type="button" class="btn small pink" data-kit="template">↓ Download Guardian Template v1.2</button> ' +
    '<button type="button" class="btn small" data-kit="scorecard">↓ Download scorecard tester 1.1</button></p>';
  async function paint() {
    if (!sb) { gate.innerHTML = signIn; return; }
    const { data } = await sb.auth.getSession();
    gate.innerHTML = data && data.session ? buttons : signIn;
  }
  gate.addEventListener('click', async e => {
    const btn = e.target.closest('[data-kit]');
    if (!btn || btn.disabled) return;
    btn.disabled = true; say('Preparing your download…');
    try {
      const { data: sess } = await sb.auth.getSession();
      const tok = sess && sess.session && sess.session.access_token;
      if (!tok) { gate.innerHTML = signIn; say('Please sign in to download the free kit.', true); return; }
      const r = await fetch(BH.SB_URL + '/functions/v1/marketplace', { method: 'POST', headers: { apikey: BH.SB_KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'starter_kit', file: btn.dataset.kit }) });
      let data = {}; try { data = await r.json(); } catch (e) {}
      if (r.status === 401) { gate.innerHTML = signIn; say('Please sign in to download the free kit.', true); return; }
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
