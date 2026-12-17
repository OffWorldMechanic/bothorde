/* BotHorde "Verify with X" (console.html #xPanel) and the admin seller switches (admin.html #adSettings). Dec 17, 2026.
   Talks to the x-verify edge function. X proves the handle with OAuth; this page never sees an X password or token. */
(function () {
  if (!window.BH) return;
  const $ = id => document.getElementById(id);
  const esc = s => BH.esc(String(s == null ? '' : s));
  const FN = BH.SB_URL + '/functions/v1/x-verify';
  function token() { try { const v = JSON.parse(localStorage.getItem('sb-zfejbroayaodtutktvvz-auth-token') || 'null'); return v && v.access_token || ''; } catch (e) { return ''; } }
  async function fn(body) {
    const h = { apikey: BH.SB_KEY, 'Content-Type': 'application/json' }, t = token();
    if (t) h.Authorization = 'Bearer ' + t;
    const r = await fetch(FN, { method: 'POST', headers: h, body: JSON.stringify(body) });
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error(j.error || 'error'), { data: j });
    return j;
  }
  const MSG = { ok: 'Your X account is verified.', taken: 'That X account is already linked to another BotHorde account. One X account per BotHorde account.',
    cancel: 'X verification was cancelled.', expired: 'That X sign-in took too long. Please try again.', soon: 'Verify with X is coming soon.',
    error: 'We couldn’t verify your X account. Please try again.' };

  /* ---------- member console ---------- */
  const xp = $('xPanel');
  async function paintX(msg) {
    if (!xp) return;
    if (!token()) { xp.innerHTML = '<p class="fine">Sign in to verify your X account.</p>'; return; }
    let s; try { s = await fn({ action: 'status' }); } catch (e) { xp.innerHTML = '<p class="fine">Couldn’t load your X verification right now.</p>'; return; }
    const v = s.verified, req = s.settings && s.settings.require_x_to_sell;
    xp.innerHTML = v
      ? `<p><span class="x-badge" title="Verified with X sign-in">✓ Verified on X</span> <a href="https://x.com/${esc(v.x_handle)}" rel="noopener nofollow" target="_blank">@${esc(v.x_handle)}</a>${v.is_blue_verified ? ' <span class="fine">(blue check)</span>' : ''}</p>
         <p class="fine">Shoppers can find your bots by your X handle. Verified ${esc(new Date(v.verified_at).toLocaleDateString())}.</p>
         <button type="button" class="btn ghost small" id="xUnlink">Remove X verification</button>`
      : s.configured
        ? `<p class="fine">Prove you own your X account by signing in on x.com. We only read your handle and check mark; we never post or read your messages.${req ? ' <b>Sellers need a verified X account.</b>' : ''}</p>
           <button type="button" class="btn small" id="xStart">Verify with X</button>`
        : `<p class="fine">Link your X account so shoppers can find your bots by your X handle.</p>
           <button type="button" class="btn small" disabled aria-disabled="true">Verify with X (coming soon)</button>`;
    if (msg) xp.insertAdjacentHTML('beforeend', `<p class="auth-note" role="status">${esc(msg)}</p>`);
    const st = $('xStart'); if (st) st.onclick = async () => {
      st.disabled = true;
      try { const r = await fn({ action: 'start' }); if (r.url && /^https:\/\/(x|twitter)\.com\//.test(r.url)) { location.assign(r.url); return; } paintX(MSG.error); }
      catch (e) { paintX(e.message === 'not_configured' ? MSG.soon : e.message === 'slow_down' ? 'Please wait a few minutes and try again.' : MSG.error); }
    };
    const un = $('xUnlink'); if (un) un.onclick = async () => {
      if (!confirm('Remove your X verification?' + (req ? ' You won’t be able to send new bots for sale until you verify again.' : ''))) return;
      un.disabled = true; try { await fn({ action: 'unlink' }); paintX('X verification removed.'); } catch (e) { paintX('Couldn’t remove it. Please try again.'); }
    };
  }
  if (xp) {
    const res = new URLSearchParams(location.search).get('x');
    const first = res && MSG[res] ? MSG[res] : '';
    if (res) history.replaceState(null, '', location.pathname + location.hash);
    let tries = 0;
    const w = setInterval(() => { if (token() || ++tries > 25) { clearInterval(w); paintX(first); } }, 400);
  }

  /* ---------- admin switches ---------- */
  const as = $('adSettings');
  const LBL = {
    require_x_to_sell: ['Require X verification to sell', 'New uploads and new listings need a verified X account. Can only be turned on once the X app keys are saved in Supabase. Bots already listed stay up.'],
    require_blue_check: ['Require blue check for sellers', 'When X verification is required, the X account must also have a check mark.'],
    require_2fa_to_sell: ['Require 2FA to sell', 'New uploads and new listings need two-factor sign-in turned on.'] };
  async function paintSettings(r, msg) {
    if (!as) return;
    if (!r) { try { r = await fn({ action: 'admin_settings' }); } catch (e) { as.innerHTML = ''; return; } }
    const S = r.settings || {}, stored = new Map((r.stored || []).map(x => [x.key, x.value]));
    as.innerHTML = `<h2>Seller rules</h2>
      <p class="fine">X sign-in: <b>${r.configured ? 'set up' : 'not set up yet (button shows “coming soon”)'}</b>${r.configured ? '' : '. Callback URL for the X app: <code>' + esc(r.redirect_uri || '') + '</code>'}</p>
      ${Object.keys(LBL).map(k => `<label class="ad-switch"><input type="checkbox" data-ad-set="${k}" ${stored.get(k) ? 'checked' : ''} ${k === 'require_x_to_sell' && !r.configured ? 'disabled' : ''}>
        <b>${esc(LBL[k][0])}</b>${k === 'require_x_to_sell' && stored.get(k) && !S[k] ? ' <span class="fine">(on, but paused until X is set up)</span>' : ''}<br><span class="fine">${esc(LBL[k][1])}</span></label>`).join('')}
      ${msg ? `<p class="auth-note" role="status">${esc(msg)}</p>` : ''}`;
  }
  if (as) {
    let tries = 0;
    const w = setInterval(() => { if (token() || ++tries > 25) { clearInterval(w); if (token()) paintSettings(); } }, 400);
    as.addEventListener('change', async ev => {
      const c = ev.target.closest('[data-ad-set]'); if (!c) return;
      c.disabled = true;
      try { const r = await fn({ action: 'admin_settings', set: { [c.dataset.adSet]: c.checked } }); paintSettings(r, 'Saved.'); }
      catch (e) { paintSettings(null, e.message === 'x_not_configured' ? 'Save the X app keys in Supabase first.' : 'Couldn’t save that.'); }
    });
  }
})();
