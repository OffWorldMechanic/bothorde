/* Optional two-factor sign-in (TOTP authenticator app) via Supabase Auth MFA.
   BH.mfaGate(sb): once a user has a verified factor, an aal1 session must enter a 6-digit code before the
   console shows anything. BH.mfaPanel(sb, el): enroll (QR + secret), verify, and remove on the account page. */
(function () {
  window.BH = window.BH || {};
  const CODE = /^\d{6}$/;
  const esc = s => (BH.esc ? BH.esc(s) : String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'));

  BH.mfaGate = async function (sb) {
    const { data, error } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (!error && data && data.currentLevel === 'aal2') return true;
    // listFactors reads the user fresh from Supabase Auth, so a stale stored session can't skip the code.
    const { data: f } = await sb.auth.mfa.listFactors();
    const factor = ((f && f.totp) || []).find(x => x.status === 'verified');
    if (!factor) return true;
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.className = 'upd-sheet-wrap'; box.id = 'mfaGate';
      box.innerHTML = `<form class="upd-sheet" id="mfaForm" novalidate><h3>Two-factor sign-in</h3>
        <p>Enter the 6-digit code from your authenticator app.</p>
        <label for="mfaCode">Code</label><input id="mfaCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required>
        <p class="auth-error" id="mfaErr" hidden role="alert"></p>
        <div class="upd-actions"><button class="btn pink" type="submit">Verify</button><button class="btn ghost" type="button" id="mfaOut">Sign out</button></div></form>`;
      document.body.appendChild(box);
      const inp = box.querySelector('#mfaCode'), err = box.querySelector('#mfaErr');
      inp.focus();
      box.querySelector('#mfaOut').onclick = async () => { try { await sb.auth.signOut(); } catch (e) {} location.replace('login.html'); };
      box.querySelector('#mfaForm').addEventListener('submit', async ev => {
        ev.preventDefault();
        const code = inp.value.trim();
        if (!CODE.test(code)) { err.hidden = false; err.textContent = 'Enter the 6 digits from your app.'; return; }
        const { error: e2 } = await sb.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
        if (e2) { err.hidden = false; err.textContent = 'That code didn’t work. Try the newest code.'; inp.value = ''; return; }
        box.remove(); resolve(true);
      });
    });
  };

  BH.mfaPanel = async function (sb, el) {
    if (!el) return;
    async function render(msg) {
      const { data } = await sb.auth.mfa.listFactors();
      const all = (data && data.all) || [];
      const on = all.find(x => x.factor_type === 'totp' && x.status === 'verified');
      all.filter(x => x.factor_type === 'totp' && x.status !== 'verified').forEach(x => sb.auth.mfa.unenroll({ factorId: x.id }).catch(() => {}));
      document.querySelectorAll('[data-2fa-tag]').forEach(t => { t.textContent = on ? '2FA on' : '2FA off'; t.classList.toggle('on', !!on); });
      el.innerHTML = on
        ? `<p><b>On.</b> You’ll enter a code from your authenticator app each time you sign in.</p>
           <button type="button" class="btn ghost small" id="mfaRemove">Turn off two-factor</button>`
        : `<p class="fine">Add a 6-digit code from an authenticator app (Google Authenticator, 1Password, Authy) to every sign-in.</p>
           <button type="button" class="btn small" id="mfaStart">Set up two-factor</button>`;
      if (msg) el.insertAdjacentHTML('beforeend', `<p class="auth-note" role="status">${esc(msg)}</p>`);
      const s = el.querySelector('#mfaStart'); if (s) s.onclick = enroll;
      const r = el.querySelector('#mfaRemove'); if (r) r.onclick = () => remove(on);
    }
    async function enroll() {
      const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator ' + Date.now() });
      if (error || !data) { render('Couldn’t start setup. Please try again.'); return; }
      const qr = String((data.totp && data.totp.qr_code) || '');
      const qrSrc = qr.startsWith('data:image/svg+xml') ? qr : 'data:image/svg+xml;utf-8,' + encodeURIComponent(qr);
      el.innerHTML = `<p>1. Scan this with your authenticator app.</p>
        <img class="twofa-qr" src="${esc(qrSrc)}" alt="QR code for your authenticator app" width="180" height="180">
        <p class="fine">Can’t scan? Enter this key: <span class="twofa-secret" id="mfaSecret">${esc((data.totp && data.totp.secret) || '')}</span></p>
        <form id="mfaVerify" novalidate><label for="mfaNew">2. Enter the 6-digit code it shows</label>
        <input id="mfaNew" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required>
        <p class="auth-error" id="mfaNewErr" hidden role="alert"></p>
        <div class="upd-actions"><button class="btn small pink" type="submit">Turn on</button><button class="btn ghost small" type="button" id="mfaCancel">Cancel</button></div></form>`;
      el.querySelector('#mfaCancel').onclick = async () => { await sb.auth.mfa.unenroll({ factorId: data.id }).catch(() => {}); render(); };
      el.querySelector('#mfaVerify').addEventListener('submit', async ev => {
        ev.preventDefault();
        const code = el.querySelector('#mfaNew').value.trim(), e = el.querySelector('#mfaNewErr');
        if (!CODE.test(code)) { e.hidden = false; e.textContent = 'Enter the 6 digits from your app.'; return; }
        const { error: ve } = await sb.auth.mfa.challengeAndVerify({ factorId: data.id, code });
        if (ve) { e.hidden = false; e.textContent = 'That code didn’t work. Try the newest code.'; return; }
        render('Two-factor is on.');
      });
    }
    async function remove(f) {
      if (!confirm('Turn off two-factor sign-in?')) return;
      const { error } = await sb.auth.mfa.unenroll({ factorId: f.id });
      render(error ? 'Couldn’t turn it off. Sign out and back in with your code, then try again.' : 'Two-factor is off.');
    }
    render();
  };
})();
