/* Login / sign-up / forgot-password UI. Prototype only: forms never send or store
   credentials. A valid-looking submit opens the preview console. */
(function () {
  BH.layout('login');
  BH.mountGrokBadges && BH.mountGrokBadges();

  const views = {
    signin: { title: 'Sign in', lead: 'Use your BotHorde email. Real accounts open with the store.', panel: 'signin' },
    signup: { title: 'Create an account', lead: 'Sign-up is for ages 13 and up. Real accounts open with the store.', panel: 'signup' },
    designer: { title: 'Become a Designer', lead: 'Create an account to list bots you made. Sign-up is for ages 13 and up. This preview does not create a real account.', panel: 'signup', next: 'console.html#designer' },
    forgot: { title: 'Forgot password', lead: 'Enter the email on your account. This preview does not send email.', panel: 'forgot' }
  };

  function show(name) {
    const known = views[name] ? name : 'signin';
    const panel = views[known].panel || known;
    ['signin', 'signup', 'forgot'].forEach(k => {
      const el = document.getElementById('view-' + k);
      if (el) el.hidden = k !== panel;
    });
    const meta = views[known];
    const t = document.getElementById('authTitle');
    const l = document.getElementById('authLead');
    if (t) t.textContent = meta.title;
    if (l) l.textContent = meta.lead;
    document.title = meta.title + ' — BotHorde';
    const note = document.getElementById('designerNote');
    if (note) note.hidden = known !== 'designer';
    const hash = known === 'signin' ? '' : '#' + known;
    if (location.hash.replace('#', '') !== (hash ? known : '') ) {
      history.replaceState(null, '', 'login.html' + hash);
    }
    const first = document.querySelector('#view-' + panel + ' input');
    if (first) first.focus();
  }

  function currentFromHash() {
    const h = (location.hash || '').replace('#', '');
    return views[h] ? h : 'signin';
  }

  show(currentFromHash());
  addEventListener('hashchange', () => show(currentFromHash()));

  document.querySelectorAll('[data-auth-view]').forEach(btn => {
    btn.addEventListener('click', () => show(btn.getAttribute('data-auth-view')));
  });

  document.querySelectorAll('.pw-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.getAttribute('data-pw'));
      if (!input) return;
      const showPw = input.type === 'password';
      input.type = showPw ? 'text' : 'password';
      btn.setAttribute('aria-pressed', showPw ? 'true' : 'false');
      btn.textContent = showPw ? 'Hide' : 'Show';
    });
  });

  function goConsole(next) {
    location.assign(next || 'console.html');
  }

  const si = document.getElementById('form-signin');
  if (si) si.addEventListener('submit', ev => {
    ev.preventDefault();
    const email = document.getElementById('si-email');
    const pass = document.getElementById('si-password');
    const err = document.getElementById('si-error');
    const ok = email && email.validity.valid && pass && pass.value.length >= 12;
    if (err) err.hidden = !!ok;
    if (pass) pass.value = '';
    if (ok) goConsole();
  });

  const su = document.getElementById('form-signup');
  if (su) su.addEventListener('submit', ev => {
    ev.preventDefault();
    const email = document.getElementById('su-email');
    const p1 = document.getElementById('su-password');
    const p2 = document.getElementById('su-password2');
    const age = document.getElementById('su-age');
    const err = document.getElementById('su-error');
    const match = p1 && p2 && p1.value.length >= 12 && p1.value === p2.value;
    const ok = email && email.validity.valid && match && age && age.checked;
    if (err) err.hidden = !!ok;
    if (p1) p1.value = '';
    if (p2) p2.value = '';
    if (ok) {
      const next = (views[currentFromHash()] || {}).next;
      goConsole(next);
    }
  });

  const fp = document.getElementById('form-forgot');
  if (fp) fp.addEventListener('submit', ev => {
    ev.preventDefault();
    const email = document.getElementById('fp-email');
    const note = document.getElementById('fp-note');
    if (email && email.validity.valid && note) note.hidden = false;
  });
})();
