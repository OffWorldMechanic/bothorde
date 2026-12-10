(function () { if (window.BH && BH.layout) BH.layout('membership');
  if (/canceled=1/.test(location.search)) { const n = document.getElementById('memNote'); if (n) { n.hidden = false; n.textContent = 'Checkout canceled. You were not charged.'; } }
  document.addEventListener('bh-member', e => { if (e.detail && e.detail.member) { const b = document.querySelector('[data-upd-join]'); if (b) { b.outerHTML = '<a class="btn" href="console.html#membership">You’re a member · manage</a>'; } } });
})();
