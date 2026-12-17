/* BotHorde <-> Supabase. Public settings only: the publishable key is designed to ship in
   browser code; every table is protected by Row Level Security. No secret key ever lives here.
   Requires js/vendor/supabase-js-2.119.2.min.js (self-hosted, pinned) loaded first. */
(function () {
  window.BH = window.BH || {};
  BH.SB_URL = 'https://zfejbroayaodtutktvvz.supabase.co';
  BH.SB_KEY = 'sb_publishable_3P50yY6h0tGxpL4oITNbiA_SKyWQ2FF';
  BH.SITE_URL = 'https://bothorde.com';
  BH.MIN_PASSWORD = 10;

  /* Turnstile hook: when bot protection is switched on, set BH.getCaptchaToken to a function
     returning the widget token (or a Promise of it). Until then it returns undefined and
     nothing is required. */
  BH.getCaptchaToken = BH.getCaptchaToken || function () { return undefined; };
  BH.captchaOpts = async function () {
    let t;
    try { t = await BH.getCaptchaToken(); } catch (e) { t = undefined; }
    return t ? { captchaToken: t } : {};
  };

  let client = null;
  BH.sb = function () {
    if (client) return client;
    if (!window.supabase || typeof window.supabase.createClient !== 'function') return null;
    client = window.supabase.createClient(BH.SB_URL, BH.SB_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' }
    });
    return client;
  };

  /* Plain-language messages for Supabase Auth / API errors. Never echoes raw server text into HTML. */
  BH.authMessage = function (err) {
    if (!err) return '';
    const m = String(err.message || err.msg || err.error_description || err).toLowerCase();
    const code = String(err.code || err.error_code || '').toLowerCase();
    const status = Number(err.status || 0);
    if (code === 'over_email_send_rate_limit' || /email rate limit|rate limit exceeded|over_email_send_rate_limit/.test(m))
      return 'We’ve sent too many emails in the last hour. Please wait a little while and try again.';
    if (status === 429 || /rate limit|too many requests/.test(m) || code === 'over_request_rate_limit')
      return 'Too many tries in a short time. Please wait a minute and try again.';
    if (code === 'invalid_credentials' || /invalid login credentials/.test(m)) return 'Email or password is incorrect.';
    if (code === 'email_not_confirmed' || /email not confirmed/.test(m)) return 'Please confirm your email first. Check your inbox (and spam folder) for the link we sent.';
    if (/bh_email_taken|database error saving new user|database error updating user/.test(m)) return 'An account already exists for this email address (or a version of it). Please sign in, or reset your password.';
    if (code === 'user_already_exists' || /already registered|already exists/.test(m)) return 'That email already has an account. Try signing in, or reset your password.';
    if (code === 'weak_password' || /password should|weak password|password is too short/.test(m)) return 'That password is too weak. Use at least ' + BH.MIN_PASSWORD + ' characters and avoid common passwords.';
    if (code === 'same_password' || /should be different/.test(m)) return 'Your new password must be different from the old one.';
    if (code === 'email_address_invalid' || /invalid.*email|email.*invalid/.test(m)) return 'Please enter a valid email address.';
    if (code === 'email_address_not_authorized' || /not authorized/.test(m))
      return 'We can’t send email to that address just yet. Please try again later, or email help@bothorde.com.';
    if (/error sending|sending (confirmation|recovery|magic)/.test(m))
      return 'We couldn’t send the email right now. Please try again in a little while, or email help@bothorde.com.';
    if (code === 'signup_disabled' || /signups not allowed/.test(m)) return 'New accounts are paused right now. Please try again later.';
    if (/captcha/.test(m)) return 'Please complete the “I’m human” check and try again.';
    if (code === 'otp_expired' || /expired|invalid.*(token|link)/.test(m)) return 'That link has expired or was already used. Please request a new one.';
    if (code === 'session_not_found' || /jwt|session/.test(m)) return 'Your session has ended. Please sign in again.';
    if (/failed to fetch|network|load failed/.test(m)) return 'We couldn’t reach the server. Check your connection and try again.';
    return 'Something went wrong. Please try again, or email help@bothorde.com.';
  };
})();
