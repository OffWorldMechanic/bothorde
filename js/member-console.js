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
    const own = BH.hordeBuilder.owned().length, n = BH.hordeBuilder.list().length, t = own + Math.max(n, 1);
    const pct = t >= 10 ? 30 : t >= 5 ? 20 : t >= 3 ? 10 : 0;
    row.innerHTML = `<span>You own <b>${own}</b> bot${own === 1 ? '' : 's'}</span>` +
      [[3, 10], [5, 20], [10, 30]].map(([k, p]) => `<span class="${pct === p ? 'on' : ''}">${k}+ bots · ${p}% off</span>`).join('');
  }
  function memCard() {
    const M = BH.member || {};
    const el = $('memBody'); if (!el) return;
    document.querySelectorAll('[data-mem-tag]').forEach(t => { t.textContent = M.isMember ? 'Member' : 'Not a member'; t.classList.toggle('on', !!M.isMember); });
    el.innerHTML = M.isMember
      ? `<p><b>You’re a member.</b> Every bot you own can take each new revision for free.</p><button type="button" class="btn ghost small" data-member-portal>Manage or cancel</button>`
      : `<p>Unlimited updates on every bot you own. As BotHorde improves each bot’s skills, rules and docs, your bots get smarter.</p>
         <button type="button" class="btn small pink" data-upd-join>Join for $4/month</button> <a class="fine" href="membership.html">How it works</a>`;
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
