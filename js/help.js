/* BotHorde Help pop-up (Dec 17, Ken): the Help button in the header opens this. Two tabs: Shoppers and Sellers/Developers.
   Loaded on first click by js/app.js (no inline script; CSP script-src 'self'). */
(function () {
  window.BH = window.BH || {};
  const SHOP = [
    ['Browse the bots', 'Spin the rolling wheels on the home page. Tap a bot to see its card: what it does, its home city, price and stars. The ⓘ button opens the full stat card.'],
    ['Build a horde', 'Tap bots to check them into your horde on the marble bleacher. The more new bots in one order, the bigger the discount: 3+ bots 10% off, 5+ 20%, 10+ 30%. Bots you already own are never charged again.'],
    ['Packs', 'Group packs (like the Small Business or Gamer pack) bundle themed bots for one low price, with a free bonus bot. Some hidden groups unlock an extra 10% off. Have fun finding them.'],
    ['Membership', 'Membership gives free updates for every bot you own and an extra 10% off every purchase. Seller membership adds uploading and selling your own bots.'],
    ['Downloads', 'After you pay, go to My horde. Each bot you own has a Download button for its zip. Install it through your Guardian bot. See the Install guide for the steps.'],
    ['Updates', 'When a bot gets a newer revision you’ll see “New rev”. Members update free. Otherwise you can buy the newest revision, or take it free when the seller runs a free-update sale.'],
    ['Cancel membership', 'Go to My horde and press “Manage or cancel”. It opens your secure Stripe page where one click cancels. You keep access until the end of the time you already paid for.'],
    ['Need help?', 'Email <a href="mailto:help@bothorde.com">help@bothorde.com</a>. All sales are final, except duplicate charges, broken downloads or files that don’t match the listing. Tell us within 5 days.']
  ];
  const DEV = [
    ['Become a seller', 'Sign in, then get a Seller membership from My horde. Asking for designer access is approved right away.'],
    ['Your seller logo', 'Upload a square PNG, JPG or WebP in the Seller Dashboard. It’s safety-checked when you send it, then BotHorde approves it. One logo can wait for review at a time.'],
    ['Upload your bot zip', 'Read the bot requirements file, zip your bot (up to 10 MB), set a price ($0.50 to $200) and submit it in the Seller Dashboard drop box. One zip can wait for review at a time.'],
    ['Safety scanning', 'Every zip is scanned the moment you upload it. Unsafe files are blocked and deleted, and you’ll see why. Clean zips go straight to BotHorde’s review queue.'],
    ['10-listing limit', 'Each seller account can have up to 10 bots listed for sale at once. Your dashboard shows how many you have.'],
    ['Revision pricing', 'In My listings, every bot has a “Revisions free for past buyers” box. Leave it unchecked to charge past buyers for the newest revision (set a price, or leave it blank for full price). Check it to run a free-update sale. Uncheck it whenever you want to charge again. Members always update free.'],
    ['Getting paid', 'You get 75% of each sale after Stripe fees and taxes. Set up payouts in the Seller Dashboard; earnings are paid 7 days after each sale.'],
    ['Developer starter kit', 'Start from Pyotr, the gentleman Russian farmer: the free Generation 3 (v2.0) starter template with the 2-hop Conscience Tree and the developer guide. It is free and not for sale, and downloads are for sellers with an active paid Seller membership. Sign in and open the <a href="developer-starter.html">developer starter kit</a>, also linked in the Seller Dashboard.'],
    ['Scorecard Tester', 'Test and score your bot .zip in the <a href="console.html#scorecard">Scorecard Tester</a> inside your Seller Dashboard (signed-in Sellers only). Drop your zip and see its safety and structure check, skills ranking, rarity and class. It is scored on BotHorde’s servers with the same rules as the official stat cards; there is nothing to download, and your zip is not kept.'],
    ['Rules', 'No fake ratings or copied brands, and you must be 13 or older. Read the <a href="seller-terms.html">Seller Terms</a>.']
  ];
  const list = rows => rows.map(([h, p]) => `<details class="hp-item"><summary>${h}</summary><p>${p}</p></details>`).join('');
  let wrap = null, lastFocus = null;
  function close() { if (!wrap) return; wrap.hidden = true; document.body.classList.remove('hp-open'); if (lastFocus) lastFocus.focus(); }
  function tab(name) {
    wrap.querySelectorAll('[data-hp-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.hpTab === name)));
    wrap.querySelectorAll('[data-hp-panel]').forEach(p => { p.hidden = p.dataset.hpPanel !== name; });
    try { localStorage.setItem('bh_help_tab', name); } catch (e) {}
  }
  BH.openHelp = function (which) {
    lastFocus = document.activeElement;
    if (!wrap) {
      wrap = document.createElement('div'); wrap.className = 'hp-wrap'; wrap.id = 'helpPop';
      wrap.innerHTML = `<div class="hp" role="dialog" aria-modal="true" aria-labelledby="hpT">
        <div class="hp-top"><h2 id="hpT">BotHorde help</h2><button type="button" class="hp-x" data-hp-close aria-label="Close help">×</button></div>
        <div class="hp-tabs" role="tablist"><button type="button" role="tab" data-hp-tab="shop" aria-controls="hpShop">Shoppers</button><button type="button" role="tab" data-hp-tab="dev" aria-controls="hpDev">Sellers / Developers</button></div>
        <div class="hp-body"><div id="hpShop" role="tabpanel" data-hp-panel="shop">${list(SHOP)}</div><div id="hpDev" role="tabpanel" data-hp-panel="dev" hidden>${list(DEV)}</div></div>
        <p class="hp-foot fine">More: <a href="install.html">Install guide</a> · <a href="faq.html">FAQ</a> · <a href="membership.html">Membership</a> · <a href="mailto:help@bothorde.com">help@bothorde.com</a></p></div>`;
      wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-hp-close]')) close(); const t = e.target.closest('[data-hp-tab]'); if (t) tab(t.dataset.hpTab); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && wrap && !wrap.hidden) close(); });
      document.body.appendChild(wrap);
    }
    let t = which; if (!t) { try { t = localStorage.getItem('bh_help_tab'); } catch (e) {} }
    tab(t === 'dev' ? 'dev' : 'shop');
    wrap.hidden = false; document.body.classList.add('hp-open');
    const x = wrap.querySelector('.hp-x'); if (x) x.focus();
  };
})();
