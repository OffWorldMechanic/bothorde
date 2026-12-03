/* Cloudflare Turnstile ("I'm human" check) for sign-up, sign-in and password reset.
   Explicit render, no inline script. The site key is public by design.
   Works before and after Supabase enforces captcha: if the widget can't load, forms still
   submit without a token (Supabase only rejects that once enforcement is switched on). */
(function () {
  window.BH = window.BH || {};
  const SITE_KEY = '0x4AAAAAAGemtzmVnHUYlBSx';
  const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=bhTurnstileReady';
  let widgetId = null, token = null, waiters = [], failed = false;

  function settle(v) { const w = waiters; waiters = []; w.forEach(fn => fn(v)); }

  window.bhTurnstileReady = function () {
    const el = document.getElementById('captcha');
    if (!el || !window.turnstile) { failed = true; settle(undefined); return; }
    try {
      widgetId = window.turnstile.render(el, {
        sitekey: SITE_KEY,
        theme: 'dark',
        size: 'flexible',
        callback: t => { token = t; failed = false; settle(t); },
        'expired-callback': () => { token = null; },
        'timeout-callback': () => { token = null; },
        'error-callback': () => { token = null; failed = true; settle(undefined); return true; }
      });
      el.hidden = false;
    } catch (e) { failed = true; settle(undefined); }
  };

  /* Returns a fresh token, waits up to 10 s for the widget, or undefined if it isn't available. */
  BH.getCaptchaToken = function () {
    if (token) return token;
    if (failed) return undefined;
    return new Promise(resolve => {
      waiters.push(resolve);
      setTimeout(() => { const i = waiters.indexOf(resolve); if (i !== -1) { waiters.splice(i, 1); resolve(undefined); } }, 10000);
    });
  };
  /* Tokens are single use: reset after every attempt. */
  BH.resetCaptcha = function () {
    token = null;
    if (widgetId !== null && window.turnstile) { try { window.turnstile.reset(widgetId); } catch (e) {} }
  };

  const s = document.createElement('script');
  s.src = SRC; s.async = true; s.defer = true;
  s.onerror = () => { failed = true; settle(undefined); };
  document.head.appendChild(s);
})();
