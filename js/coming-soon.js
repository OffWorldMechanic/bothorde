/* BotHorde Grand Opening gate (January 2027).
   Loaded synchronously in <head> on every page. Flip COMING_SOON_ENABLED to false to reopen the site.
   Preview: ?preview=bothorde2027 unlocks the full site for this browser tab session; ?preview=off locks it again. */
(function () {
  'use strict';
  const COMING_SOON_ENABLED = true;
  const SB_URL = 'https://zfejbroayaodtutktvvz.supabase.co';
  const SB_KEY = 'sb_publishable_3P50yY6h0tGxpL4oITNbiA_SKyWQ2FF';
  const PREVIEW_KEY = 'bh_preview';
  const INTENT_KEY = 'bh_go_intent';
  const FLAGSHIPS = [
    { slug: 'guardian-sloane', name: 'Guardian Sloane', price: '$5.00', role: 'Stock market & business desk · v2.1', box: [4.0, 44.0, 11.5, 56.0] },
    { slug: 'guardian-onkel-adler', name: 'Guardian Onkel Adler', price: '$5.00', role: 'Calm advisor & European affairs', box: [15.5, 44.5, 13.5, 55.5] },
    { slug: 'george-washington-historical-portrayal', name: 'George Washington', price: '$3.00', role: 'Leadership & the founding era', box: [29.0, 45.5, 13.5, 54.5] },
    { slug: 'rocco-the-thrift-raccoon-from-reno', name: 'Rocco the Thrift Raccoon', price: '$1.00', role: 'Thrift shopping & budgets', box: [42.5, 53.0, 11.0, 47.0] },
    { slug: 'amara-okafor-chef-from-houston', name: 'Amara Okafor, Chef', price: '$2.00', role: 'Meal prep & plant-based cooking', box: [53.5, 51.0, 9.5, 49.0] },
    { slug: 'guardian-tee', name: 'Guardian Tee', price: '$20.00', role: 'Astronomy & night-sky guide · v2.1', box: [63.0, 47.5, 11.0, 52.5] },
    { slug: 'jimmy-from-las-vegas', name: 'Jimmy From Las Vegas', price: '$2.00', role: 'Gaming & walkthroughs', box: [74.0, 48.5, 10.5, 51.5] },
    { slug: 'guardian-lex', name: 'Guardian Lex', price: '$20.00', role: 'Industrial robotics & PLCs · v2.1', box: [84.5, 46.0, 12.0, 54.0] }
  ];
  const root = document.documentElement;
  const path = location.pathname.replace(/\/index\.html$/, '/');
  const isExemptPage = /^\/(admin|login|signin)(\.html)?$/i.test(path);
  if (isExemptPage) {
    root.classList.add('bh-preview-unlocked');
    return;
  }
  const botMatch = path.match(/\/bots\/([a-z0-9-]+)\.html$/);
  const isFlagshipPage = !!(botMatch && FLAGSHIPS.some(b => b.slug === botMatch[1]));

  let preview = false;
  try {
    const p = new URLSearchParams(location.search).get('preview');
    if (p === 'bothorde2027') sessionStorage.setItem(PREVIEW_KEY, '1');
    else if (p === 'off') sessionStorage.removeItem(PREVIEW_KEY);
    preview = sessionStorage.getItem(PREVIEW_KEY) === '1';
  } catch (e) { preview = false; }

  let unlockedByDb = false;
  let ppObserver = null;
  let ppClickBlocker = null;
  const locked = COMING_SOON_ENABLED && !preview;
  if (preview || !COMING_SOON_ENABLED) root.classList.add('bh-preview-unlocked');
  if (locked) root.classList.add(isFlagshipPage ? 'bh-profile-preview' : 'bh-gate-locked');

  function el(tag, attrs, children) {
    const n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(k => {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(c => n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return n;
  }
  const href = slug => '/bots/' + slug + '.html';

  /* ---------- Profile Preview Mode (8 flagship pages) ---------- */
  function lockBuys(scope) {
    if (unlockedByDb) return;
    (scope || document).querySelectorAll('[data-buy-slug], [data-buy-bot]').forEach(b => {
      if (b.dataset.bhOrigText === undefined) b.dataset.bhOrigText = b.textContent;
      if (b.tagName === 'BUTTON') {
        if (b.dataset.bhOrigDisabled === undefined) b.dataset.bhOrigDisabled = b.disabled ? '1' : '0';
        b.disabled = true; b.setAttribute('aria-disabled', 'true');
      }
      if (b.textContent !== 'Coming January 2027') b.textContent = 'Coming January 2027';
      b.classList.add('bh-pp-locked');
    });
    (scope || document).querySelectorAll('a[href*="checkout"]').forEach(a => {
      if (a.dataset.bhOrigHref === undefined) a.dataset.bhOrigHref = a.getAttribute('href') || '';
      a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); a.tabIndex = -1;
    });
  }
  function unlockLiveSite() {
    unlockedByDb = true;
    root.classList.remove('bh-gate-locked', 'bh-profile-preview');
    root.classList.add('bh-preview-unlocked');
    const gate = document.getElementById('bh-coming-soon-gate');
    if (gate) gate.remove();
    if (ppObserver) { try { ppObserver.disconnect(); } catch (e) {} ppObserver = null; }
    if (ppClickBlocker) { document.removeEventListener('click', ppClickBlocker, true); ppClickBlocker = null; }
    const bar = document.querySelector('.bh-pp-bar');
    if (bar) bar.remove();
    document.querySelectorAll('.bh-pp-locked').forEach(b => {
      if (b.dataset.bhOrigText !== undefined) b.textContent = b.dataset.bhOrigText;
      if (b.tagName === 'BUTTON') {
        const wasDisabled = b.dataset.bhOrigDisabled === '1';
        b.disabled = wasDisabled;
        if (!wasDisabled) b.removeAttribute('aria-disabled');
      }
      b.classList.remove('bh-pp-locked');
    });
    document.querySelectorAll('a[data-bh-orig-href]').forEach(a => {
      if (a.dataset.bhOrigHref) a.setAttribute('href', a.dataset.bhOrigHref);
      a.removeAttribute('aria-disabled');
      a.removeAttribute('tabindex');
    });
  }
  function profilePreview() {
    if (unlockedByDb || !document.body || document.querySelector('.bh-pp-bar')) return;
    const bar = el('div', { 'class': 'bh-pp-bar', role: 'status' }, [
      el('span', { text: '\u{1F6A7} Grand Opening \u2014 January 2027 \u00B7 Profile Preview Only' }),
      el('a', { href: '/', text: '\u2190 Back to Grand Opening' })
    ]);
    document.body.insertBefore(bar, document.body.firstChild);
    lockBuys(document);
    ppObserver = new MutationObserver(() => lockBuys(document));
    ppObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
    ppClickBlocker = ev => {
      if (unlockedByDb) return;
      const t = ev.target && ev.target.closest && ev.target.closest('[data-buy-slug], [data-buy-bot], .hb-add');
      if (t) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    };
    document.addEventListener('click', ppClickBlocker, true);
  }
  if (locked && typeof fetch === 'function') {
    fetch(SB_URL + '/rest/v1/site_settings?key=eq.coming_soon_enabled&select=value', {
      method: 'GET',
      credentials: 'omit',
      cache: 'no-store',
      headers: { apikey: SB_KEY, Accept: 'application/json' }
    })
      .then(r => (r.ok ? r.json() : null))
      .then(rows => {
        if (Array.isArray(rows) && rows.length && rows[0].value === false) {
          unlockLiveSite();
        }
      })
      .catch(() => {});
  }

  /* ---------- Grand Opening gate ---------- */
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  let sbPromise = null;
  function getSb() {
    if (!sbPromise) {
      sbPromise = loadScript('/js/vendor/supabase-js-2.119.2.min.js')
        .then(() => loadScript('/js/sb.js'))
        .then(() => (window.BH && BH.sb) ? BH.sb() : null)
        .catch(() => null);
    }
    return sbPromise;
  }
  /* ---------- Cloudflare Turnstile ("I'm human" check) for the Grand Opening sign-up ----------
     Supabase Auth requires a captchaToken. Same public site key and explicit render as js/turnstile.js. */
  const TS_SITE_KEY = '0x4AAAAAAGemtzmVnHUYlBSx';
  const TS_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=bhCsTurnstileReady';
  let tsWidgetId = null, tsToken = null, tsFailed = false, tsWaiters = [];
  function tsSettle(v) { const w = tsWaiters; tsWaiters = []; w.forEach(fn => fn(v)); }
  window.bhCsTurnstileReady = function () {
    const box = document.getElementById('bh-cs-captcha');
    if (!box || !window.turnstile) { tsFailed = true; tsSettle(undefined); return; }
    try {
      tsWidgetId = window.turnstile.render(box, {
        sitekey: TS_SITE_KEY,
        theme: 'dark',
        size: 'flexible',
        callback: t => { tsToken = t; tsFailed = false; tsSettle(t); },
        'expired-callback': () => { tsToken = null; },
        'timeout-callback': () => { tsToken = null; },
        'error-callback': () => { tsToken = null; tsFailed = true; tsSettle(undefined); return true; }
      });
    } catch (e) { tsFailed = true; tsSettle(undefined); }
  };
  function tsLoad(box) {
    if (!box || document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile/"]')) return;
    const s = document.createElement('script');
    s.src = TS_SRC; s.async = true; s.defer = true;
    s.onerror = () => { tsFailed = true; tsSettle(undefined); };
    document.head.appendChild(s);
  }
  /* Resolves with the token, or undefined if the widget failed / timed out. */
  function tsGetToken(ms) {
    if (tsToken) return Promise.resolve(tsToken);
    if (tsFailed) return Promise.resolve(undefined);
    return new Promise(resolve => {
      tsWaiters.push(resolve);
      setTimeout(() => { const i = tsWaiters.indexOf(resolve); if (i !== -1) { tsWaiters.splice(i, 1); resolve(tsToken || undefined); } }, ms);
    });
  }
  /* Tokens are single use: reset after every attempt. */
  function tsReset() {
    tsToken = null;
    if (tsWidgetId !== null && window.turnstile) { try { window.turnstile.reset(tsWidgetId); tsFailed = false; } catch (e) {} }
  }

  const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254;

  function readIntent() { try { return JSON.parse(localStorage.getItem(INTENT_KEY) || 'null'); } catch (e) { return null; } }
  function saveIntent(o) { try { localStorage.setItem(INTENT_KEY, JSON.stringify(o)); } catch (e) {} }

  function buildGate() {
    if (!document.body || document.getElementById('bh-coming-soon-gate')) return;
    const gate = el('div', { id: 'bh-coming-soon-gate', role: 'main' });
    gate.appendChild(el('div', { 'class': 'bh-cs-hazard', 'aria-hidden': 'true' }));
    const wrap = el('div', { 'class': 'bh-cs-wrap' });
    gate.appendChild(wrap);

    wrap.appendChild(el('h1', { 'class': 'bh-cs-title' }, ['Grand Opening \u2014 ', el('b', { text: 'January 2027' })]));
    wrap.appendChild(el('p', { 'class': 'bh-cs-sub', text: 'BotHorde \u2014 Accessories Marketplace for your Grok Bot' }));

    const welcome = el('div', { 'class': 'bh-cs-welcome', id: 'bh-cs-welcome', role: 'status', hidden: '' });
    wrap.appendChild(welcome);

    // Banner with clickable hotspots
    const stage = el('div', { 'class': 'bh-cs-stage' });
    const frame = el('div', { 'class': 'bh-cs-frame' });
    frame.appendChild(el('img', { 'class': 'bh-cs-banner', src: '/assets/grand-opening-jan-2027.jpg?v=20261218e', width: '1280', height: '720', alt: 'BotHorde Grand Opening January 2027: the BotHorde crew in hard hats and safety vests waiting at a construction site under the illuminated BotHorde billboard', fetchpriority: 'high' }));
    frame.appendChild(el('div', { 'class': 'bh-cs-beacon', 'aria-hidden': 'true' }));
    FLAGSHIPS.forEach(b => {
      const a = el('a', { 'class': 'bh-cs-hot', href: href(b.slug), 'aria-label': b.name + ' \u00B7 ' + b.price + ' \u00B7 preview profile' });
      a.style.left = b.box[0] + '%'; a.style.top = b.box[1] + '%'; a.style.width = b.box[2] + '%'; a.style.height = b.box[3] + '%';
      a.appendChild(el('span', { 'class': 'bh-cs-badge' }, [b.name + ' \u00B7 ', el('b', { text: b.price })]));
      frame.appendChild(a);
    });
    stage.appendChild(frame);
    wrap.appendChild(stage);
    wrap.appendChild(el('p', { 'class': 'bh-cs-caption' }, [el('span', { text: '\u{1F449} ' }), 'Click or tap any bot in the crew to preview their profile']));


    // Animated crew
    wrap.appendChild(el('h2', { 'class': 'bh-cs-h2' }, ['Meet the crew \u2014 ', el('span', { text: 'profile previews' })]));
    wrap.appendChild(el('p', { 'class': 'bh-cs-lead', text: 'Take a look around before opening day. Profiles and prices are open for preview; buying and downloads open January 2027.' }));
    const crew = el('div', { 'class': 'bh-cs-crew' });
    /* Safari / iOS (every iPhone browser is WebKit) and touch phones can't show the alpha channel of the
       VP9 alpha WebM crew loops: the transparent backdrop renders as a stretched, opaque smear.
       There, show the animated WebP (alpha) crew loop in the <img> instead (same rule as js/flagship.js). */
    const ua = navigator.userAgent || '';
    const webkit = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || /^((?!chrome|android|crios|fxios|edg|opr).)*safari/i.test(ua);
    let coarse = false;
    try { coarse = /Android|Mobile/i.test(ua) || matchMedia('(pointer:coarse)').matches; } catch (e) {}
    let vp9 = false;
    try { const t = document.createElement('video'); vp9 = !!(t.canPlayType && t.canPlayType('video/webm; codecs="vp9"')); } catch (e) {}
    let reduceMotion = false;
    try { reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    const useWebpLoop = !reduceMotion && (!vp9 || webkit || coarse);
    const useStill = !vp9 || webkit || coarse;
    FLAGSHIPS.forEach(b => {
      const card = el('a', { 'class': 'bh-cs-card', href: href(b.slug) });
      const bay = el('div', { 'class': 'bh-cs-bay' });
      const poster = '/assets/group/' + b.slug + '-poster.webp';
      if (useStill) {
        bay.classList.add('bh-cs-novideo');
        const still = useWebpLoop ? '/assets/group/' + b.slug + '.webp' : poster;
        const im = el('img', { 'class': 'bh-cs-poster', src: still, width: '512', height: '1024', alt: '', decoding: 'async' });
        if (useWebpLoop) im.addEventListener('error', () => { im.src = poster; });
        bay.appendChild(im);
      } else {
        const v = el('video', { autoplay: '', loop: '', muted: '', playsinline: '', preload: 'metadata', poster: poster, width: '512', height: '1024', 'aria-hidden': 'true', tabindex: '-1' });
        v.muted = true;
        v.appendChild(el('source', { src: '/assets/group/' + b.slug + '.webm', type: 'video/webm' }));
        v.addEventListener('error', () => bay.classList.add('bh-cs-novideo'));
        bay.appendChild(v);
        bay.appendChild(el('img', { 'class': 'bh-cs-poster', src: poster, width: '512', height: '1024', alt: '', loading: 'lazy', decoding: 'async' }));
      }
      card.appendChild(bay);
      card.appendChild(el('span', { 'class': 'bh-cs-ver', text: 'v2.1' }));
      card.appendChild(el('h3', { text: b.name }));
      card.appendChild(el('p', { 'class': 'bh-cs-role', text: b.role }));
      card.appendChild(el('span', { 'class': 'bh-cs-price', text: b.price }));
      card.appendChild(el('span', { 'class': 'bh-cs-go', text: 'Preview Profile \u2192' }));
      crew.appendChild(card);
    });
    wrap.appendChild(crew);

    // Developer & creator spotlight
    const dev = el('section', { 'class': 'bh-cs-dev', 'aria-labelledby': 'bh-cs-dev-h' });
    dev.appendChild(el('p', { 'class': 'bh-cs-dev-kicker', text: 'Two-Sided Marketplace \u00B7 Developers & Creators' }));
    dev.appendChild(el('h2', { id: 'bh-cs-dev-h', text: 'Buy Bots. Build Bots. Sell Yours.' }));
    dev.appendChild(el('img', { 'class': 'bh-cs-dev-img', src: '/assets/developer-template-workshop.jpg?v=20261218c', width: '1280', height: '720', loading: 'lazy', decoding: 'async', alt: 'Guardian Sloane, Guardian Onkel Adler and Rocco the Thrift Raccoon customizing a blank mannequin-style template bot on a lit workshop pedestal' }));
    const steps = el('ul', { 'class': 'bh-cs-chips' });
    [
      ['\u{1F9E9}', 'Free Template Bot & Tools', 'Default template + tools for custom personality & skill files.'],
      ['\u{1F6E0}\uFE0F', 'Guided Customization', 'Step-by-step instructions to teach your bot deep knowledge.'],
      ['\u{1F4B5}', 'Name Your Price', 'Sell at any price per config download once it passes BotHorde inspection.'],
      ['\u{1F504}', 'Play Both Sides', 'Collect bots, sell your own, or do both.']
    ].forEach(t => steps.appendChild(el('li', { 'class': 'bh-cs-chip' }, [
      el('span', { 'class': 'bh-cs-chip-ico', 'aria-hidden': 'true', text: t[0] }),
      el('div', {}, [el('h3', { text: t[1] }), el('p', { text: t[2] })])
    ])));
    dev.appendChild(steps);
    const trust = el('ul', { 'class': 'bh-cs-trust', 'aria-label': 'Seller trust requirements' });
    trust.appendChild(el('li', { 'class': 'bh-cs-trust-pill' }, [el('span', { 'class': 'bh-cs-xbadge', 'aria-hidden': 'true', text: '\u2714' }), 'X Blue Badge Verified Sellers']));
    trust.appendChild(el('li', { 'class': 'bh-cs-trust-pill' }, [el('span', { 'aria-hidden': 'true', text: '\u{1F6E1}\uFE0F' }), 'BotHorde Inspected Files']));
    dev.appendChild(trust);
    dev.appendChild(el('p', { 'class': 'bh-cs-trust-note', text: 'Sellers are Blue Badge verified using X\u2019s own OAuth tool \u2014 BotHorde is independent and not affiliated with or endorsed by X or xAI. Every bot also passes BotHorde inspection before it can be listed.' }));
    const devCta = el('button', { type: 'button', 'class': 'bh-cs-dev-cta', text: 'Apply to Become a BotHorde Creator \u2193' });
    devCta.addEventListener('click', () => {
      const c = document.getElementById('bh-cs-creator');
      if (c) { c.checked = true; c.dispatchEvent(new Event('change')); }
      const cardEl = document.querySelector('.bh-cs-signup');
      if (cardEl) cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const em = document.getElementById('bh-cs-email'); if (em) setTimeout(() => em.focus({ preventScroll: true }), 450);
    });
    dev.appendChild(devCta);
    wrap.appendChild(dev);

    // Sign-up card
    const card = el('section', { 'class': 'bh-cs-signup', 'aria-labelledby': 'bh-cs-signup-h' });
    card.appendChild(el('h2', { id: 'bh-cs-signup-h', text: 'Get Early-Bird Discounts or Apply to Be a Creator' }));
    card.appendChild(el('p', { text: 'Enter your email and we\u2019ll send you a sign-in link. Click it to confirm your spot on the Grand Opening list.' }));
    const form = el('form', { id: 'bh-cs-form', novalidate: '' });
    const intents = el('div', { 'class': 'bh-cs-intents' });
    const mk = (id, label, checked) => {
      const i = el('input', { type: 'checkbox', id: id, name: id });
      if (checked) i.checked = true;
      return el('label', { 'for': id }, [i, label]);
    };
    intents.appendChild(mk('bh-cs-discounts', 'Early-Bird Grand Opening Discounts', true));
    intents.appendChild(mk('bh-cs-creator', 'Apply to Become a BotHorde Creator', false));
    form.appendChild(intents);
    const row = el('div', { 'class': 'bh-cs-row' });
    const email = el('input', { type: 'email', id: 'bh-cs-email', name: 'email', autocomplete: 'email', inputmode: 'email', required: '', maxlength: '254', placeholder: 'you@example.com', 'aria-label': 'Email address' });
    const captcha = el('div', { id: 'bh-cs-captcha', 'class': 'bh-cs-captcha', 'aria-label': '“I’m human” check' });
    const btn = el('button', { type: 'submit', text: 'Sign In / Join Early Access' });
    row.appendChild(email); row.appendChild(captcha); row.appendChild(btn);
    form.appendChild(row);
    const msg = el('p', { 'class': 'bh-cs-msg', id: 'bh-cs-msg', role: 'status', hidden: '' });
    form.appendChild(msg);
    form.appendChild(el('p', { 'class': 'bh-cs-fine', text: 'Free to join. We only use your email for BotHorde Grand Opening updates. Ages 13 and up.' }));
    card.appendChild(form);
    wrap.appendChild(card);

    const foot = el('footer', { 'class': 'bh-cs-foot' }, [
      el('p', { text: 'Independent and not affiliated with or endorsed by xAI, Grok, or Grok Bot.' }),
      el('p', { text: '\u00A9 BotHorde \u00B7 bothorde.com' })
    ]);
    wrap.appendChild(foot);
    gate.appendChild(el('div', { 'class': 'bh-cs-hazard', 'aria-hidden': 'true' }));
    document.body.appendChild(gate);
    root.classList.add('bh-gate-ready');

    function say(text, ok) { msg.hidden = false; msg.className = 'bh-cs-msg ' + (ok ? 'ok' : 'err'); msg.textContent = text; }

    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const addr = email.value.trim();
      const discounts = document.getElementById('bh-cs-discounts').checked;
      const creator = document.getElementById('bh-cs-creator').checked;
      if (!validEmail(addr)) { say('Please enter a valid email address.', false); email.focus(); return; }
      if (!discounts && !creator) { say('Please pick at least one: Early-Bird Grand Opening Discounts or Apply to Become a BotHorde Creator.', false); return; }
      btn.disabled = true;
      try {
        const sb = await getSb();
        if (!sb) { say('We couldn\u2019t reach sign-up right now. Please try again in a moment, or email help@bothorde.com.', false); return; }
        const intent = { early_access_discounts: discounts, creator_applicant: creator, signup_source: 'grand_opening_2027' };
        saveIntent(intent);
        const captchaToken = await tsGetToken(8000);
        if (!captchaToken && !tsFailed) { say('Please complete the “I’m human” check above first.', false); return; }
        const options = { shouldCreateUser: true, emailRedirectTo: 'https://bothorde.com/?welcome=grand-opening', data: intent };
        if (captchaToken) options.captchaToken = captchaToken;
        const { error } = await sb.auth.signInWithOtp({ email: addr, options: options });
        if (error) {
          tsReset();
          const m = String((error && (error.message || error.code)) || '');
          if (/captcha/i.test(m) || (error && error.code === 'captcha_failed')) { say('Please complete the “I’m human” check above first.', false); return; }
          say((window.BH && BH.authMessage && BH.authMessage(error)) || 'Something went wrong. Please try again.', false); return;
        }
        tsReset();
        form.reset();
        document.getElementById('bh-cs-discounts').checked = true;
        say('Check your email! We sent a sign-in link to ' + addr + '. Open it to confirm your spot on the Grand Opening list (check spam too).', true);
      } catch (e) {
        tsReset();
        say('Something went wrong. Please try again in a moment.', false);
      } finally { btn.disabled = false; }
    });

    handleReturn(welcome);
    tsLoad(captcha);
  }

  async function handleReturn(welcome) {
    const hash = location.hash || '';
    const search = location.search || '';
    const fromLink = /access_token=|welcome=grand-opening|[?&]code=/.test(hash + search) || !!readIntent();
    if (/error=/.test(hash + search) && /otp_expired|access_denied/.test(hash + search)) {
      welcome.hidden = false;
      welcome.textContent = 'That sign-in link has expired or was already used. Enter your email below to get a fresh one.';
      return;
    }
    if (!fromLink) return;
    const sb = await getSb();
    if (!sb) return;
    let session = null;
    for (let i = 0; i < 10 && !session; i++) {
      try { const r = await sb.auth.getSession(); session = r && r.data && r.data.session; } catch (e) {}
      if (!session) await new Promise(r => setTimeout(r, 300));
    }
    if (!session) return;
    const intent = readIntent();
    let creator = false;
    try {
      const meta = (session.user && session.user.user_metadata) || {};
      if (intent) {
        const upd = {
          early_access_discounts: !!(intent.early_access_discounts || meta.early_access_discounts),
          creator_applicant: !!(intent.creator_applicant || meta.creator_applicant),
          signup_source: meta.signup_source || intent.signup_source || 'grand_opening_2027'
        };
        await sb.auth.updateUser({ data: upd });
        creator = upd.creator_applicant;
      } else {
        creator = !!meta.creator_applicant;
      }
    } catch (e) {}
    try { localStorage.removeItem(INTENT_KEY); } catch (e) {}
    welcome.textContent = '';
    welcome.appendChild(el('strong', { text: 'You\u2019re signed in & on the Grand Opening list!' }));
    welcome.appendChild(document.createTextNode(creator
      ? ' Your interest in becoming a BotHorde Creator is recorded \u2014 Ken\u2019s team will reach out before Grand Opening.'
      : ' We\u2019ll email you about Early-Bird Grand Opening discounts before January 2027.'));
    welcome.hidden = false;
    if (/access_token=|welcome=/.test(hash + search)) {
      try { history.replaceState(null, '', '/'); } catch (e) {}
    }
  }

  function start() {
    if (!locked || unlockedByDb) return;
    if (isFlagshipPage) profilePreview();
    else buildGate();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
