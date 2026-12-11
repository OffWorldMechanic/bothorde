(function () { if (window.BH && BH.layout) BH.layout('membership');
  if (/canceled=1/.test(location.search)) { const n = document.getElementById('memNote'); if (n) { n.hidden = false; n.textContent = 'Checkout canceled. You were not charged.'; } }
  document.addEventListener('bh-member', e => {
    const d = e.detail || {}; if (!d.member) return;
    const b = document.querySelector('[data-upd-join]:not([data-plan])'); if (b) b.outerHTML = '<a class="btn" href="console.html#membership">You’re a member · manage</a>';
    const s = document.querySelector('[data-upd-join][data-plan="seller"]');
    if (s) s.outerHTML = d.seller ? '<a class="btn" href="console.html#sell">You’re a Seller · open your sell tab</a>' : '<button type="button" class="btn pink" data-upd-upgrade>Upgrade to Seller (prorated)</button>';
  });
})();
