/* BotHorde Admin: Live Site Mode Control (Coming Soon <-> Live Marketplace).
   Standalone Supabase-backed toggle — zero bot usage needed. Strict CSP (no inline JS). */
(function () {
  'use strict';
  if (!window.BH) return;
  const $ = id => document.getElementById(id);
  const esc = s => BH.esc(String(s == null ? '' : s));
  const mount = $('adSiteMode');
  const adminContent = $('adAdminContent');
  if (!mount) return;

  const sb = BH.sb ? BH.sb() : null;

  function fmtTime(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString('en-US', {
        timeZone: 'America/Chicago',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short'
      });
    } catch (e) {
      return String(iso);
    }
  }

  async function fetchSetting() {
    const r = await fetch(
      BH.SB_URL + '/rest/v1/site_settings?key=eq.coming_soon_enabled&select=value,updated_at',
      {
        method: 'GET',
        credentials: 'omit',
        cache: 'no-store',
        headers: { apikey: BH.SB_KEY, Accept: 'application/json' }
      }
    );
    if (!r.ok) throw new Error('status_' + r.status);
    const rows = await r.json();
    if (!Array.isArray(rows) || !rows.length) return { value: true, updated_at: null };
    return { value: rows[0].value !== false, updated_at: rows[0].updated_at || null };
  }

  async function getAccessToken() {
    if (sb) {
      try {
        const { data } = await sb.auth.getSession();
        if (data && data.session && data.session.access_token) return data.session.access_token;
      } catch (e) {}
    }
    try {
      const raw = JSON.parse(localStorage.getItem('sb-zfejbroayaodtutktvvz-auth-token') || 'null');
      return (raw && raw.access_token) || '';
    } catch (e) {
      return '';
    }
  }

  async function checkIsAdmin(token) {
    if (!token) return false;
    const r = await fetch(BH.SB_URL + '/rest/v1/rpc/am_i_admin', {
      method: 'POST',
      credentials: 'omit',
      cache: 'no-store',
      headers: {
        apikey: BH.SB_KEY,
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: '{}'
    });
    if (!r.ok) return false;
    const res = await r.json().catch(() => false);
    return res === true;
  }

  async function saveSetting(nextVal, token) {
    const nowIso = new Date().toISOString();
    const r = await fetch(
      BH.SB_URL + '/rest/v1/site_settings?key=eq.coming_soon_enabled&select=value,updated_at',
      {
        method: 'PATCH',
        credentials: 'omit',
        cache: 'no-store',
        headers: {
          apikey: BH.SB_KEY,
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify({ value: nextVal, updated_at: nowIso })
      }
    );
    const rows = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(rows) || !rows.length) {
      throw new Error('Could not save site mode (HTTP ' + r.status + ').');
    }
    return { value: rows[0].value !== false, updated_at: rows[0].updated_at || nowIso };
  }

  function pillHtml(comingSoon) {
    return comingSoon
      ? '<span class="ad-mode-pill is-soon"><span class="ad-mode-dot" aria-hidden="true"></span>Coming Soon (Grand Opening Jan 2027)</span>'
      : '<span class="ad-mode-pill is-live"><span class="ad-mode-dot" aria-hidden="true"></span>Live Marketplace (Open for Business)</span>';
  }

  function renderSignedOut(setting) {
    if (adminContent) adminContent.hidden = true;
    const statusLine = setting
      ? '<div class="ad-mode-top"><span class="ad-mode-kicker">Current public site mode</span>' + pillHtml(setting.value) + '</div>'
      : '';
    mount.innerHTML =
      '<div class="ad-mode-card ad-mode-auth">' +
        statusLine +
        '<h2 class="ad-mode-title">BotHorde Admin — Sign In Required</h2>' +
        '<p class="ad-mode-desc">Sign in with your BotHorde admin account to switch bothorde.com between the Grand Opening Coming Soon banner and the Live Marketplace, or review submissions and analytics.</p>' +
        '<div class="ad-mode-actions">' +
          '<a class="btn pink ad-mode-btn" href="login.html?next=admin.html&amp;msg=admin">Sign in to Admin &rarr;</a>' +
          '<a class="btn ghost ad-mode-link" href="https://bothorde.com/" target="_blank" rel="noopener">Open bothorde.com &#8599;</a>' +
        '</div>' +
      '</div>';
  }

  function renderNotAdmin(email) {
    if (adminContent) adminContent.hidden = true;
    mount.innerHTML =
      '<div class="ad-mode-card ad-mode-auth">' +
        '<h2 class="ad-mode-title">Admin access only</h2>' +
        '<p class="ad-mode-desc">You are signed in' + (email ? ' as <b>' + esc(email) + '</b>' : '') + ', which is not a BotHorde admin account.</p>' +
        '<div class="ad-mode-actions">' +
          '<a class="btn ghost" href="console.html">Go to Member Console</a>' +
          '<button type="button" class="btn pink" id="adSignOutBtn">Sign out &amp; switch account</button>' +
        '</div>' +
      '</div>';
    const so = $('adSignOutBtn');
    if (so) so.addEventListener('click', doSignOut);
  }

  async function doSignOut() {
    try { if (sb) await sb.auth.signOut(); } catch (e) {}
    try { localStorage.removeItem('sb-zfejbroayaodtutktvvz-auth-token'); } catch (e) {}
    location.replace('login.html?next=admin.html&msg=signedout');
  }

  function renderControl(state, note, isError) {
    if (adminContent) adminContent.hidden = false;
    const isSoon = state.value;
    const desc = isSoon
      ? 'Visitors on bothorde.com currently see the Grand Opening (January 2027) construction screen, flagship preview profiles, and early-access sign-up. Admin &amp; login pages always stay accessible.'
      : 'Visitors on bothorde.com currently see the full live BotHorde marketplace with active checkout buttons, member store, and downloads.';
    const btnText = isSoon
      ? 'Disable Coming Soon — Open Live Site'
      : 'Re-enable Coming Soon Banner';
    const btnClass = isSoon ? 'ad-mode-btn is-open' : 'ad-mode-btn is-lock';
    const updatedLine = state.updated_at
      ? '<p class="fine ad-mode-ts">Last updated: ' + esc(fmtTime(state.updated_at)) + '</p>'
      : '';
    const noteLine = note
      ? '<p class="ad-mode-note ' + (isError ? 'is-err' : 'is-ok') + '" role="status">' + esc(note) + '</p>'
      : '';

    mount.innerHTML =
      '<div class="ad-mode-card ' + (isSoon ? 'state-soon' : 'state-live') + '">' +
        '<div class="ad-mode-top">' +
          '<div><span class="ad-mode-kicker">Standalone Site Switch · Zero Bot Usage</span><h2 class="ad-mode-title">Live Site Mode Control</h2></div>' +
          pillHtml(isSoon) +
        '</div>' +
        '<p class="ad-mode-desc">' + desc + '</p>' +
        '<div class="ad-mode-actions">' +
          '<button type="button" class="btn ' + btnClass + '" id="adModeToggle">' + btnText + '</button>' +
          '<a class="btn ghost ad-mode-link" href="https://bothorde.com/" target="_blank" rel="noopener">Open bothorde.com &#8599;</a>' +
          '<button type="button" class="btn ghost small ad-mode-signout" id="adSignOutBtn">Sign out</button>' +
        '</div>' +
        noteLine +
        updatedLine +
      '</div>';

    const btn = $('adModeToggle');
    if (btn) {
      btn.addEventListener('click', async () => {
        const nextVal = !state.value;
        const promptMsg = nextVal
          ? 'Re-enable the Grand Opening Coming Soon banner on bothorde.com?'
          : 'Disable Coming Soon and open the LIVE BotHorde marketplace to the public right now?';
        if (!confirm(promptMsg)) return;
        btn.disabled = true;
        btn.textContent = nextVal ? 'Enabling Coming Soon…' : 'Opening Live Site…';
        try {
          const freshToken = await getAccessToken();
          if (!freshToken) {
            location.replace('login.html?next=admin.html&msg=admin');
            return;
          }
          const updated = await saveSetting(nextVal, freshToken);
          const msg = updated.value
            ? '✓ Coming Soon banner is now ON. Visitors see the Grand Opening January 2027 screen.'
            : '✓ Site is now LIVE! Visitors see the full BotHorde marketplace.';
          renderControl(updated, msg, false);
        } catch (e) {
          renderControl(state, e.message || 'Could not update site mode. Please try again.', true);
        }
      });
    }
    const so = $('adSignOutBtn');
    if (so) so.addEventListener('click', doSignOut);
  }

  async function init() {
    let setting = null;
    try { setting = await fetchSetting(); } catch (e) { setting = { value: true, updated_at: null }; }

    const token = await getAccessToken();
    if (!token) {
      renderSignedOut(setting);
      return;
    }

    const ok = await checkIsAdmin(token);
    if (!ok) {
      let email = '';
      try {
        if (sb) {
          const { data } = await sb.auth.getUser();
          email = (data && data.user && data.user.email) || '';
        }
      } catch (e) {}
      renderNotAdmin(email);
      return;
    }

    renderControl(setting, '', false);
  }

  init();
})();
