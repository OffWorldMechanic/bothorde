/* Sign in, sign up, password reset and new-password, backed by Supabase Auth.
   Passwords go only to Supabase over HTTPS; they are cleared from the form after each try. */
(function () {
  BH.layout('login');
  BH.mountGrokBadges && BH.mountGrokBadges();

  const MIN = BH.MIN_PASSWORD || 10;
  const CONSOLE_URL = BH.SITE_URL + '/console.html';
  const LOGIN_URL = BH.SITE_URL + '/login.html';
  const wasRecovery = /type=recovery/.test(location.hash || '');
  const sb = BH.sb();
  const $ = id => document.getElementById(id);

  const views = {
    signin: { title: 'Sign in', lead: 'Sign in with your BotHorde email and password.', panel: 'signin' },
    signup: { title: 'Create an account', lead: 'Sign-up is for ages 13 and up. We’ll email you a link to confirm your address.', panel: 'signup' },
    designer: { title: 'Become a Designer', lead: 'Create an account to list bots you made. Sign-up is for ages 13 and up.', panel: 'signup' },
    forgot: { title: 'Forgot password', lead: 'Enter the email on your account and we’ll send a reset link.', panel: 'forgot' },
    reset: { title: 'Choose a new password', lead: 'Enter a new password for your account.', panel: 'reset' }
  };
  let recovery = false;

  /* Where to go after sign-in: ?next=sell.html (or console.html) returns there; #designer opens the Designer studio. */
  const NEXT_OK = { 'admin.html': 'admin.html', 'sell.html': 'sell.html', 'console.html': 'console.html', 'designers.html': 'designers.html', 'developer-starter.html': 'developer-starter.html' };
  function dest() {
    const n = new URLSearchParams(location.search).get('next') || '';
    const base = NEXT_OK[n.split('#')[0]] ? n.split('#')[0] : 'console.html';
    if (base !== 'console.html') return base;
    return (location.hash || '') === '#designer' ? 'console.html#designer' : 'console.html';
  }

  function show(name) {
    const known = views[name] ? name : 'signin';
    const panel = views[known].panel;
    ['signin', 'signup', 'forgot', 'reset'].forEach(k => { const el = $('view-' + k); if (el) el.hidden = k !== panel; });
    $('authTitle').textContent = views[known].title;
    $('authLead').textContent = views[known].lead;
    document.title = views[known].title + ' — BotHorde';
    const note = $('designerNote'); if (note) note.hidden = known !== 'designer';
    const cap = $('captcha'); if (cap) cap.classList.toggle('captcha-off', panel === 'reset');
    if (known !== 'reset') {
      const want = known === 'signin' ? '' : '#' + known;
      if ((location.hash || '') !== want && !/access_token|error=/.test(location.hash)) history.replaceState(null, '', 'login.html' + location.search + want);
    }
    const first = document.querySelector('#view-' + panel + ' input:not(.sr)');
    if (first) first.focus();
  }
  function fromHash() { const h = (location.hash || '').replace('#', ''); return views[h] && h !== 'reset' ? h : 'signin'; }

  function setMsg(id, text) { const el = $(id); if (!el) return; el.textContent = text || ''; el.hidden = !text; }
  function status(text) { setMsg('authStatus', text); }
  function busy(form, on) { const b = form.querySelector('button[type=submit]'); if (b) { b.disabled = on; b.setAttribute('aria-busy', on ? 'true' : 'false'); } }
  const validEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 254;

  /* Messages carried over from other pages (e.g. console redirect, expired link) */
  const q = new URLSearchParams(location.search);
  const hashParams = new URLSearchParams((location.hash || '').replace(/^#/, ''));
  if (hashParams.get('error') || hashParams.get('error_code')) {
    status(BH.authMessage({ code: hashParams.get('error_code') || '', message: hashParams.get('error_description') || 'expired' }));
    history.replaceState(null, '', 'login.html');
  } else if (q.get('msg') === 'admin') status('Sign in with your BotHorde admin account to open the Admin screen.');
  else if (q.get('msg') === 'signin') status('Please sign in to open your console.');
  else if (q.get('msg') === 'signedout') status('You’re signed out.');
  else if (q.get('msg') === 'expired') status('That link has expired or was already used. Please request a new one.');

  show(wasRecovery ? 'reset' : fromHash());
  if (wasRecovery) recovery = true;
  addEventListener('hashchange', () => { if (!recovery) show(fromHash()); });
  document.querySelectorAll('[data-auth-view]').forEach(btn => btn.addEventListener('click', () => { status(''); show(btn.getAttribute('data-auth-view')); }));
  document.querySelectorAll('.pw-toggle').forEach(btn => btn.addEventListener('click', () => {
    const input = $(btn.getAttribute('data-pw')); if (!input) return;
    const showPw = input.type === 'password';
    input.type = showPw ? 'text' : 'password';
    btn.setAttribute('aria-pressed', showPw ? 'true' : 'false');
    btn.textContent = showPw ? 'Hide' : 'Show';
  }));

  if (!sb) {
    status('Sign-in is temporarily unavailable. Please refresh the page, or email help@bothorde.com.');
    document.querySelectorAll('.auth-submit').forEach(b => { b.disabled = true; });
    return;
  }

  /* Password-recovery links land here with a recovery session: show the new-password form. */
  sb.auth.onAuthStateChange(event => {
    if (event === 'PASSWORD_RECOVERY') { recovery = true; status(''); show('reset'); }
  });
  /* Already signed in (and not resetting)? Go straight to the console. */
  sb.auth.getSession().then(({ data }) => {
    if (data && data.session && !recovery) {
      setTimeout(() => { if (!recovery) location.replace(dest()); }, 150);
    }
  }).catch(() => {});

  async function withCaptcha(fn) {
    const hint = setTimeout(() => status('Please tick “Verify you are human” below the form to continue.'), 700);
    let opts;
    try { opts = await BH.captchaOpts(); } finally { clearTimeout(hint); status(''); }
    try { return await fn(opts); } finally { BH.resetCaptcha && BH.resetCaptcha(); }
  }

  $('form-signin').addEventListener('submit', async ev => {
    ev.preventDefault();
    const form = ev.currentTarget, email = $('si-email').value.trim(), pass = $('si-password');
    setMsg('si-error', ''); status('');
    if (!validEmail(email)) { setMsg('si-error', 'Please enter a valid email address.'); return; }
    if (!pass.value) { setMsg('si-error', 'Please enter your password.'); return; }
    busy(form, true);
    try {
      const { error } = await withCaptcha(o => sb.auth.signInWithPassword({ email, password: pass.value, options: o }));
      pass.value = '';
      if (error) { setMsg('si-error', BH.authMessage(error)); return; }
      if (BH.mfaGate) { try { await BH.mfaGate(sb); } catch (e) {} }   // 2FA on: ask for the 6-digit code right here
      location.replace(dest());
    } catch (e) { setMsg('si-error', BH.authMessage(e)); }
    finally { pass.value = ''; busy(form, false); }
  });

  $('form-signup').addEventListener('submit', async ev => {
    ev.preventDefault();
    const form = ev.currentTarget, email = $('su-email').value.trim(), p1 = $('su-password'), p2 = $('su-password2'), age = $('su-age');
    setMsg('su-error', ''); status('');
    let problem = '';
    if (!validEmail(email)) problem = 'Please enter a valid email address.';
    else if (p1.value.length < MIN) problem = 'Your password needs at least ' + MIN + ' characters.';
    else if (p1.value.length > 128) problem = 'Your password can be at most 128 characters.';
    else if (p1.value !== p2.value) problem = 'The two passwords don’t match.';
    else if (!age.checked) problem = 'Please confirm you are 13 or older. Sign-up is for ages 13 and up.';
    if (problem) { setMsg('su-error', problem); return; }
    busy(form, true);
    try {
      const { data, error } = await withCaptcha(o => sb.auth.signUp({
        email, password: p1.value,
        options: Object.assign({ emailRedirectTo: CONSOLE_URL, data: { age_13_plus: true } }, o)
      }));
      p1.value = ''; p2.value = '';
      if (error) { setMsg('su-error', BH.authMessage(error)); return; }
      if (data && data.session) { location.replace(dest()); return; }
      form.reset();
      show('signin');
      status('Almost done! We sent a confirmation link to ' + email + '. Open it to finish creating your account (check spam too). The link opens your console.');
    } catch (e) { setMsg('su-error', BH.authMessage(e)); }
    finally { p1.value = ''; p2.value = ''; busy(form, false); }
  });

  $('form-forgot').addEventListener('submit', async ev => {
    ev.preventDefault();
    const form = ev.currentTarget, email = $('fp-email').value.trim();
    setMsg('fp-error', ''); $('fp-note').hidden = true;
    if (!validEmail(email)) { setMsg('fp-error', 'Please enter a valid email address.'); return; }
    busy(form, true);
    try {
      const { error } = await withCaptcha(o => sb.auth.resetPasswordForEmail(email, Object.assign({ redirectTo: LOGIN_URL }, o)));
      if (error) { setMsg('fp-error', BH.authMessage(error)); return; }
      $('fp-note').hidden = false;   /* same message whether or not the account exists */
    } catch (e) { setMsg('fp-error', BH.authMessage(e)); }
    finally { busy(form, false); }
  });

  $('form-reset').addEventListener('submit', async ev => {
    ev.preventDefault();
    const form = ev.currentTarget, p1 = $('rp-password'), p2 = $('rp-password2');
    setMsg('rp-error', '');
    if (p1.value.length < MIN) { setMsg('rp-error', 'Your password needs at least ' + MIN + ' characters.'); return; }
    if (p1.value !== p2.value) { setMsg('rp-error', 'The two passwords don’t match.'); return; }
    busy(form, true);
    try {
      const { error } = await sb.auth.updateUser({ password: p1.value });
      if (error) { setMsg('rp-error', BH.authMessage(error)); return; }
      recovery = false;
      location.replace(dest());
    } catch (e) { setMsg('rp-error', BH.authMessage(e)); }
    finally { p1.value = ''; p2.value = ''; busy(form, false); }
  });
})();
