/* Hidden sandbox test checkout. Requires a signed-in, confirmed session. Calls the deployed
   "create-checkout" edge function for the hidden dummy bot "Sandbox Test Guardian" (is_test = true,
   hidden from the public catalog by RLS) and redirects to Stripe Checkout (test mode).
   Remove this file and test-checkout.html after the test. */
(function () {
  const TEST_BOT_ID = '6230693e-4e2c-4492-83d6-5f7dd8a891f7';
  const STRIPE_CHECKOUT = /^https:\/\/checkout\.stripe\.com\//;
  if (window.BH && typeof BH.layout === 'function') BH.layout('test-checkout');
  const sb = window.BH && BH.sb ? BH.sb() : null;
  const status = document.getElementById('tcStatus');
  const btn = document.getElementById('tcBuy');

  const ERRORS = {
    sign_in_required: 'Please sign in first at bothorde.com/login.html, then come back to this page.',
    confirm_your_email_first: 'Please confirm your email first, then try again.',
    not_for_sale: 'The test bot is not set up for checkout. Tell the webmaster.',
    already_owned: 'You already bought the test bot. Open the member console to see it in My Deck.',
    checkout_unavailable: 'Stripe checkout is unavailable right now. Please try again in a minute.'
  };

  function say(msg) { status.textContent = msg; }

  async function init() {
    if (!sb) { say('Could not load the sign-in library. Please reload.'); return; }
    let session = null;
    try { session = (await sb.auth.getSession()).data.session; } catch (e) {}
    if (!session) { say(ERRORS.sign_in_required); return; }
    let user = null;
    try { user = (await sb.auth.getUser()).data.user; } catch (e) {}
    if (!user) { say(ERRORS.sign_in_required); return; }
    if (!user.email_confirmed_at) { say(ERRORS.confirm_your_email_first); return; }
    say('Signed in as ' + (user.email || 'your account') + '. Ready for the test purchase.');
    btn.disabled = false;
  }

  btn.addEventListener('click', async () => {
    btn.disabled = true;
    say('Opening Stripe test checkout…');
    try {
      const { data, error } = await sb.functions.invoke('create-checkout', { body: { bot_id: TEST_BOT_ID } });
      if (error) {
        let code = '';
        try { const body = await error.context.json(); code = body && body.error; } catch (e) {}
        say(ERRORS[code] || 'Could not start checkout. Please try again, or email help@bothorde.com.');
        btn.disabled = false;
        return;
      }
      const url = data && typeof data.url === 'string' ? data.url : '';
      if (!STRIPE_CHECKOUT.test(url)) { say('Could not start checkout. Please try again.'); btn.disabled = false; return; }
      location.assign(url);
    } catch (e) {
      say(BH.authMessage(e));
      btn.disabled = false;
    }
  });

  init();
})();
