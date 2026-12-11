/* Member console extras: the same selector wheels as the home page, with the bots you own locked into the
   crowd on top, a membership card, and the two-factor panel. Loaded after console.js. */
(function () {
  if (!window.BH) return;
  const $ = id => document.getElementById(id);
  const pick = (id, el) => { const hb = BH.hordeBuilder; if (!hb) return; if (hb.list().includes(id)) hb.remove(id); else hb.add([id], el); };
  let wheels = null;
  function mount() { if ($('wheels') && BH.mountWheels) wheels = BH.mountWheels($('wheels'), BH.openCard, { onPick: pick }); }
  mount();
  document.addEventListener('bh-horde-change', () => { if (wheels && wheels.syncPicks) wheels.syncPicks(); loyalty(); });
  document.addEventListener('bh-catalog', () => { BH.enrichProfiles && BH.enrichProfiles(); mount(); });
  document.addEventListener('bh-owned', loyalty);
  function loyalty() {
    const row = $('loyaltyRow'); if (!row || !BH.hordeBuilder) return;
    // Ken, Dec 11: tiers count only the new bots picked for this order, never bots already owned.
    const own = BH.hordeBuilder.owned().length, n = BH.hordeBuilder.list().length;
    const pct = n >= 10 ? 30 : n >= 5 ? 20 : n >= 3 ? 10 : 0;
    row.innerHTML = `<span>You own <b>${own}</b> bot${own === 1 ? '' : 's'}</span><span>${n} new in this order</span>` +
      [[3, 10], [5, 20], [10, 30]].map(([k, p]) => `<span class="${pct === p ? 'on' : ''}">${k}+ bots · ${p}% off</span>`).join('');
  }
  function memCard() {
    const M = BH.member || {};
    const el = $('memBody'); if (!el) return;
    document.querySelectorAll('[data-mem-tag]').forEach(t => { t.textContent = M.isSeller ? 'Seller' : M.isMember ? 'Member' : 'Not a member'; t.classList.toggle('on', !!M.isMember); });
    const mp = document.querySelector('#membership .mem-price'); if (mp) mp.textContent = M.isSeller ? '$12/mo · Seller' : M.isMember ? '$4/mo' : '$4/mo or $12/mo to sell';
    el.innerHTML = M.isSeller
      ? `<p><b>You’re a Seller.</b> Everything in Membership (free updates on every bot you own, an extra 10% off) plus selling your own bots at 75%.</p><button type="button" class="btn ghost small" data-member-portal>Manage or cancel</button>
         <p class="fine">If your Seller membership ends, your listings are hidden and new uploads stop. Earnings you already made are still paid out.</p>`
      : M.isMember
      ? `<p><b>You’re a member.</b> Every bot you own can take each new revision for free, plus 10% off every purchase.</p>
         <p>Want to sell your own bots? <b>Seller membership is $12/month</b> and includes everything above. Upgrading changes your current plan in place; Stripe charges only the prorated difference for this month.</p>
         <button type="button" class="btn small pink" data-upd-upgrade>Upgrade to Seller · $12/month</button> <button type="button" class="btn ghost small" data-member-portal>Manage or cancel</button>`
      : `<p>Unlimited updates on every bot you own. As BotHorde improves each bot’s skills, rules and docs, your bots get smarter. Members also get access to exclusive members-only bots.</p>
         <button type="button" class="btn small pink" data-upd-join>Join for $4/month</button> <button type="button" class="btn small" data-upd-join data-plan="seller">Become a Seller · $12/month</button> <a class="fine" href="membership.html">How it works</a>`;
  }
  document.addEventListener('bh-member', memCard);
  memCard();
  const wait = setInterval(() => {      // console.js signs in first; then wire 2FA
    const sb = BH.sb && BH.sb();
    if (!sb || !$('whoami') || $('whoami').textContent === '…') return;
    clearInterval(wait);
    BH.mfaPanel(sb, $('mfaPanel'));
    if (BH.member && BH.member.reload) BH.member.reload();
    if (BH.hordeBuilder && BH.hordeBuilder.reloadOwned) BH.hordeBuilder.reloadOwned();
  }, 300);
})();
