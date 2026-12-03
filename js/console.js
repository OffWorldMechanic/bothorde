/* Member console preview. Sample data only. Never stores passwords or files. */
(function () {
  BH.layout('console');

  /* Swap these paths when Art delivers bothorde-console-art.zip
     (pack covers, new-revision badge, Designer badge, empty-deck illustration). */
  BH.CONSOLE_ART = BH.CONSOLE_ART || {
    ready: true,
    packs: {
      garage: 'assets/console/pack-garage.jpg',
      business: 'assets/console/pack-business.jpg',
      'home-life': 'assets/console/pack-home-life.jpg',
      builder: 'assets/console/pack-builder.jpg',
      history: 'assets/console/pack-history.jpg',
      study: 'assets/console/pack-study.jpg'
    },
    badgeRevision: 'assets/console/badge-revision-256.png',
    badgeRevisionSrcset: 'assets/console/badge-revision-64.png 64w, assets/console/badge-revision-256.png 256w',
    badgeDesigner: 'assets/console/badge-designer-256.png',
    badgeDesignerSrcset: 'assets/console/badge-designer-64.png 64w, assets/console/badge-designer-256.png 256w',
    emptyDeck: 'assets/console/empty-deck.jpg'
  };

  const PACK_ORDER = ['garage', 'business', 'home-life', 'builder', 'history', 'study'];

  /* Owned revision vs latest catalog revision. Preview fingerprints only. */
  const DECK = [
    {
      id: 'king-guardian',
      have: '1.0',
      latest: '1.0',
      log: [
        { rev: '1.0', note: 'First release of the Garage Guardian.', sha: '7c3a1f90e2b64d18a5c09e41b8d27f6c3a91d0e4b5f8c2a176e4d9b0c3a1f902' }
      ]
    },
    {
      id: 'import-mechanic',
      have: '1.0',
      latest: '1.1',
      log: [
        { rev: '1.1', note: 'Adds import title and duty checklist updates.', sha: 'b19e4c82d0a73f5e6c1a9082d4b7e3c5f0a1628d9e4b7c3a1f9052d8e6c4b719' },
        { rev: '1.0', note: 'First release.', sha: '41a0d8e3c5b72f19e6a4c0d8b3f7152a9e6c4d0b8a1f3927c5e0d4b8a6c1f341' }
      ]
    },
    {
      id: 'chef-bot',
      have: '1.2',
      latest: '1.2',
      log: [
        { rev: '1.2', note: 'Weeknight meal plans and pantry substitutions.', sha: 'e6c4b719a0d8f3e25c1a9082b4d7e3c5f0a1628d9e4b7c3a1f9052d8e6c4b0a2' },
        { rev: '1.0', note: 'First release.', sha: '9f2b7c10d4e6a831c5b0a492e7d3f618a0c4b9e2d7f1053a8c6b4d0e9a217f39' }
      ]
    },
    {
      id: 'dungeon-master',
      have: '1.0',
      latest: '1.3',
      log: [
        { rev: '1.3', note: 'New encounter tables and session recap prompts.', sha: 'c5a0e18d29b47f36e1c9082a4d7b3e5f0a1628d9e4b7c3a1f9052d8e6c4b71c5' },
        { rev: '1.1', note: 'Shorter one-shot outline.', sha: '0a8d3c51e6b7942f1c0a835d7e4b26c9a1f0d8e3c5b7942a16e0c4b8d3f71520' },
        { rev: '1.0', note: 'First release.', sha: 'd4e6a8319f2b7c10c5b0a492e7d3f618a0c4b9e2d7f1053a8c6b4d0e9a217f3d' }
      ]
    },
    {
      id: 'phonics',
      have: '1.0',
      latest: '1.0',
      log: [
        { rev: '1.0', note: 'First release of the reading tutor.', sha: 'a1f3927c5e0d4b8a6c1f3410d8e3c5b72f19e6a4c0d8b3f7152a9e6c4d0b8a41' }
      ]
    }
  ];

  const PURCHASES = [
    { id: 'king-guardian', kind: 'bot', when: 'Preview · confirmed sample', price: 5 },
    { id: 'import-mechanic', kind: 'bot', when: 'Preview · confirmed sample', price: 2 },
    { id: 'chef-bot', kind: 'bot', when: 'Preview · confirmed sample', price: 2 },
    { id: 'dungeon-master', kind: 'bot', when: 'Preview · confirmed sample', price: 2 },
    { id: 'phonics', kind: 'bot', when: 'Preview · confirmed sample', price: 2 },
    { id: 'garage', kind: 'pack', when: 'Preview · confirmed sample', price: 13 },
    { id: 'home-life', kind: 'pack', when: 'Preview · confirmed sample', price: 13 }
  ];

  const OWNED_PACKS = ['garage', 'home-life'];

  const LISTINGS = [
    { id: 'chef-bot', rev: '1.2', status: 'Live', sha: 'e6c4b719a0d8f3e25c1a9082b4d7e3c5f0a1628d9e4b7c3a1f9052d8e6c4b0a2' },
    { id: 'pending-demo', name: 'Trail Cook', rev: '1.0', status: 'In review', sha: '12ab34cd56ef7890a1b2c3d4e5f60718293a4b5c6d7e8f9012ab34cd56ef7890' }
  ];

  const BUY_BOTS = ['taxes-helper', 'small-business', 'resume-coach'];

  function shortSha(full) {
    return (full || '').slice(0, 12);
  }

  function shaRow(full, label) {
    const short = shortSha(full);
    return `<span class="sha-row">
      <code class="sha" title="Preview SHA-256: ${BH.esc(full)}">sha256:${BH.esc(short)}…</code>
      <button type="button" class="btn ghost tiny sha-copy" data-sha="${BH.esc(full)}" data-label="${BH.esc(label || 'fingerprint')}">Copy</button>
    </span>`;
  }

  function logFor(item) {
    return (item.log || []).map(row => `<li>
      <strong>r${BH.esc(row.rev)}</strong> — ${BH.esc(row.note)}
      ${shaRow(row.sha, item.id + ' r' + row.rev)}
    </li>`).join('');
  }

  function artSlot(kind, fallback) {
    const src = BH.safeImg(BH.CONSOLE_ART[kind] || "");
    return `<span class="art-slot ${kind === 'badgeDesigner' || kind === 'badgeRevision' ? 'badge-slot' : ''}" data-art="${BH.esc(kind)}" data-src="${src ? BH.esc(src) : ''}">${fallback || ''}</span>`;
  }

  function packCover(h) {
    const src = BH.safeImg((BH.CONSOLE_ART.packs && BH.CONSOLE_ART.packs[h.id]) || '');
    return `<div class="pack-cover" data-src="${BH.esc(src)}">
      <span class="pack-cover-fallback">${BH.esc((h.name || '').replace(/ Horde$/, ''))}</span>
    </div>`;
  }

  function showNote(id, text) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    el.textContent = text;
  }

  function tryArt() {
    if (!BH.CONSOLE_ART.ready) return;
    const artMap = {
      emptyDeck: { src: BH.safeImg(BH.CONSOLE_ART.emptyDeck || "") },
      badgeRevision: {
        src: BH.safeImg(BH.CONSOLE_ART.badgeRevision || ""),
        srcset: BH.CONSOLE_ART.badgeRevisionSrcset,
        sizes: '28px'
      },
      badgeDesigner: {
        src: BH.safeImg(BH.CONSOLE_ART.badgeDesigner || ""),
        srcset: BH.CONSOLE_ART.badgeDesignerSrcset,
        sizes: '40px'
      }
    };
    document.querySelectorAll('[data-art]').forEach(el => {
      const a = artMap[el.getAttribute('data-art')];
      if (!a || !a.src) return;
      el.setAttribute('data-src', a.src);
      if (a.srcset) el.setAttribute('data-srcset', a.srcset);
      if (a.sizes) el.setAttribute('data-sizes', a.sizes);
    });
    document.querySelectorAll('[data-src]').forEach(slot => {
      const src = BH.safeImg(slot.getAttribute('data-src') || '');
      if (!src) return;
      const img = new Image();
      img.alt = '';
      const srcset = (slot.getAttribute('data-srcset') || '').split(',').map(part => {
        const bits = part.trim().split(/\s+/);
        const u = BH.safeImg(bits[0] || '');
        return u ? u + (bits[1] ? ' ' + bits[1] : '') : '';
      }).filter(Boolean).join(', ');
      const sizes = slot.getAttribute('data-sizes');
      if (srcset) img.srcset = srcset;
      if (sizes) img.sizes = sizes;
      const wide = slot.classList.contains('pack-cover') || slot.id === 'emptyDeck' || slot.getAttribute('data-art') === 'emptyDeck';
      img.width = wide ? 1200 : 64;
      img.height = wide ? 675 : 64;
      img.onload = () => {
        if (slot.querySelector(':scope > img')) return;
        slot.classList.add('has-art');
        slot.prepend(img);
      };
      img.src = src;
    });
  }

  const empty = document.getElementById('emptyDeck');
  const grid = document.getElementById('deckGrid');
  const showEmpty = location.hash === '#empty';

  if (empty && showEmpty) empty.hidden = false;

  if (grid && !showEmpty) {
    grid.innerHTML = DECK.map(item => {
      const b = BH.byId(item.id);
      if (!b) return '';
      const newer = item.have !== item.latest;
      const current = (item.log || []).find(r => r.rev === item.have) || item.log[0];
      return `<article class="deck-item${newer ? ' has-update' : ''}">
        <div class="deck-art">${BH.robot(b, 'deck' + b.id)}</div>
        <div class="deck-body">
          <h3>${BH.esc(b.name)} ${newer ? `<span class="rev-badge" data-art="badgeRevision" data-src="${BH.esc(BH.CONSOLE_ART.badgeRevision || '')}" data-srcset="${BH.esc(BH.CONSOLE_ART.badgeRevisionSrcset || '')}" data-sizes="28px">New revision</span>` : ''}</h3>
          <p class="rev-line">You have <strong>r${BH.esc(item.have)}</strong>${newer ? ` · latest is <strong>r${BH.esc(item.latest)}</strong>` : ' · you’re on the latest'}</p>
          ${current ? shaRow(current.sha, b.name + ' r' + item.have) : ''}
          <div class="deck-actions">
            <button type="button" class="btn small ghost" data-zip="bot" data-id="${BH.esc(b.id)}">Download zip</button>
            ${newer ? `<button type="button" class="btn small pink" data-update="${BH.esc(b.id)}" data-rev="${BH.esc(item.latest)}">Update to r${BH.esc(item.latest)}</button>` : ''}
          </div>
          <details class="changelog">
            <summary>Changelog</summary>
            <ul>${logFor(item)}</ul>
          </details>
        </div>
      </article>`;
    }).join('');
  } else if (grid && showEmpty) {
    grid.innerHTML = '';
    if (empty) empty.hidden = false;
  }

  const packGrid = document.getElementById('packGrid');
  if (packGrid && BH.HORDES) {
    packGrid.innerHTML = PACK_ORDER.map(id => {
      const h = BH.HORDES.find(x => x.id === id);
      if (!h) return '';
      const owned = OWNED_PACKS.indexOf(h.id) !== -1;
      const g = BH.byId(h.guardian);
      const n = 1 + (h.specialists ? h.specialists.length : 0);
      return `<article class="pack-card${owned ? ' owned' : ''}">
        ${packCover(h)}
        <div class="pack-body">
          <h3>${BH.esc(h.name)}</h3>
          <p class="fine">${BH.esc(h.blurb || '')}</p>
          <p class="fine">${n} bots${g ? ' · starts with ' + BH.esc(g.name) : ''}${owned ? ' · In your deck' : ''}</p>
          <div class="deck-actions">
            ${owned
              ? `<button type="button" class="btn small ghost" data-zip="pack" data-id="${BH.esc(h.id)}">Download pack zip</button>`
              : `<button type="button" class="btn small" data-buy="pack" data-id="${BH.esc(h.id)}">Buy pack</button>`}
          </div>
        </div>
      </article>`;
    }).join('');
  }

  const buyGrid = document.getElementById('buyGrid');
  if (buyGrid) {
    const bots = BUY_BOTS.map(id => BH.byId(id)).filter(Boolean);
    buyGrid.innerHTML = bots.map(b => `<article class="buy-card">
      <div class="deck-art">${BH.robot(b, 'buy' + b.id)}</div>
      <h3>${BH.esc(b.name)}</h3>
      <p class="fine">${b.cat === 'guardian' ? 'Guardian' : 'Specialist'} · ${BH.money(b.price)}</p>
      <button type="button" class="btn small" data-buy="bot" data-id="${BH.esc(b.id)}">Buy</button>
    </article>`).join('');
  }

  const purchases = document.getElementById('purchaseList');
  if (purchases) {
    purchases.innerHTML = PURCHASES.map(p => {
      const name = p.kind === 'pack'
        ? ((BH.HORDES.find(h => h.id === p.id) || {}).name || p.id)
        : ((BH.byId(p.id) || {}).name || p.id);
      return `<li><span>${BH.esc(name)}</span><span class="fine">${BH.esc(p.when)}</span><span>${BH.money(p.price)}</span></li>`;
    }).join('');
  }

  const listings = document.getElementById('listingList');
  if (listings) {
    listings.innerHTML = LISTINGS.map(row => {
      const name = row.name || ((BH.byId(row.id) || {}).name || row.id);
      return `<li>
        <strong>${BH.esc(name)}</strong>
        <span class="fine">r${BH.esc(row.rev)} · ${BH.esc(row.status)}</span>
        ${shaRow(row.sha, name + ' r' + row.rev)}
      </li>`;
    }).join('');
  }

  tryArt();

  const DL_NOTE = 'In the live store, this is a short-lived download link for buyers only. This preview does not include the zip.';
  const BUY_NOTE = 'Secure checkout by Stripe. A purchase only shows in My Deck after our server confirms payment. This preview did not charge a card.';
  const UPD_NOTE = 'When the store is live, an update is a signed, short-lived download of the new revision. Nothing was downloaded in this preview.';

  document.addEventListener('click', ev => {
    const copy = ev.target.closest('[data-sha]');
    if (copy) {
      const sha = copy.getAttribute('data-sha') || '';
      const done = () => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(sha).then(done).catch(() => { showNote('deckNote', 'Could not copy. Select the fingerprint instead.'); });
      } else {
        showNote('deckNote', 'Copy is not available in this browser. Select the fingerprint instead.');
      }
      return;
    }
    const zip = ev.target.closest('[data-zip]');
    if (zip) {
      showNote(zip.getAttribute('data-zip') === 'pack' ? 'packNote' : 'deckNote', DL_NOTE);
      return;
    }
    const upd = ev.target.closest('[data-update]');
    if (upd) {
      showNote('deckNote', UPD_NOTE);
      return;
    }
    const buy = ev.target.closest('[data-buy]');
    if (buy) {
      showNote(buy.getAttribute('data-buy') === 'pack' ? 'packNote' : 'buyNote', BUY_NOTE);
    }
  });

  document.querySelectorAll('.pw-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.getAttribute('data-pw'));
      if (!input) return;
      const showPw = input.type === 'password';
      input.type = showPw ? 'text' : 'password';
      btn.setAttribute('aria-pressed', showPw ? 'true' : 'false');
      btn.textContent = showPw ? 'Hide' : 'Show';
    });
  });

  const pw = document.getElementById('form-pw');
  if (pw) pw.addEventListener('submit', ev => {
    ev.preventDefault();
    const cur = document.getElementById('pw-current');
    const neu = document.getElementById('pw-new');
    const noteEl = document.getElementById('pw-note');
    if (cur) cur.value = '';
    if (neu) neu.value = '';
    if (noteEl) noteEl.hidden = false;
  });

  const up = document.getElementById('form-upload');
  if (up) up.addEventListener('submit', ev => {
    ev.preventDefault();
    const zip = document.getElementById('up-zip');
    const icon = document.getElementById('up-icon');
    const name = document.getElementById('up-name');
    const notes = document.getElementById('up-notes');
    const noteEl = document.getElementById('up-note');
    if (zip) zip.value = '';
    if (icon) icon.value = '';
    if (name) name.value = '';
    if (notes) notes.value = '';
    if (noteEl) {
      noteEl.hidden = false;
      noteEl.textContent = 'Preview: nothing was uploaded. Every upload and every new revision is reviewed and scanned before it lists.';
    }
  });
})();
