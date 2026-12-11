/* Member console, backed by Supabase. Requires a signed-in session; every query lists its
   columns and is limited by Row Level Security to the signed-in user's own rows.
   Downloads go through the `download` edge function (JWT checked, ownership checked, 60 s link). */
(function () {
  BH.layout('console');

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
  const BUY_BOTS = ['taxes-helper', 'small-business', 'resume-coach'];
  const MIN = BH.MIN_PASSWORD || 10;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const $ = id => document.getElementById(id);
  const sb = BH.sb();
  const state = { user: null, profile: null, owned: [], revs: {}, purchases: [], hordes: {}, botsById: {}, myBots: [], myRevs: {} };

  function showNote(id, text) { const el = $(id); if (!el) return; el.hidden = !text; el.textContent = text || ''; }
  function status(text) { showNote('consoleStatus', text); }
  const cents = n => BH.money((Number(n) || 0) / 100);
  const dateOf = s => { try { return new Date(s).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); } catch (e) { return ''; } };

  /* ---------- art helpers (unchanged look) ---------- */
  function packCover(h) {
    const src = BH.safeImg((BH.CONSOLE_ART.packs && BH.CONSOLE_ART.packs[h.id]) || '');
    return `<div class="pack-cover" data-src="${BH.esc(src)}"><span class="pack-cover-fallback">${BH.esc((h.name || '').replace(/ Horde$/, ''))}</span></div>`;
  }
  function tryArt() {
    if (!BH.CONSOLE_ART.ready) return;
    const artMap = {
      emptyDeck: { src: BH.safeImg(BH.CONSOLE_ART.emptyDeck || '') },
      badgeRevision: { src: BH.safeImg(BH.CONSOLE_ART.badgeRevision || ''), srcset: BH.CONSOLE_ART.badgeRevisionSrcset, sizes: '28px' },
      badgeDesigner: { src: BH.safeImg(BH.CONSOLE_ART.badgeDesigner || ''), srcset: BH.CONSOLE_ART.badgeDesignerSrcset, sizes: '40px' }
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
      if (!src || slot.querySelector(':scope > img')) return;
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
      const wide = slot.classList.contains('pack-cover') || slot.getAttribute('data-art') === 'emptyDeck';
      img.width = wide ? 1200 : 64;
      img.height = wide ? 675 : 64;
      img.onload = () => { if (slot.querySelector(':scope > img')) return; slot.classList.add('has-art'); slot.prepend(img); };
      img.src = src;
    });
  }

  /* A display object for robot art: the static sample entry if the slug matches, else the DB row. */
  function artBot(row) {
    const known = BH.byId(row.slug);
    if (known) return known;
    return { id: row.slug, name: row.name, role: row.tier === 'guardian' ? 'king' : 'fun', fig: row.tier === 'guardian' ? 'king' : 'helper',
      rarity: 'common', cat: row.tier === 'guardian' ? 'guardian' : 'bots', icon_path: BH.iconUrl(row.icon_path) ? row.icon_path : null,
      art: { c1: '#ff2d95', c2: '#7a1fff', eye: '#19e3ff' } };
  }
  const lastDl = id => { try { return Number(localStorage.getItem('bh_dl_' + id)) || 0; } catch (e) { return 0; } };
  const setLastDl = (id, v) => { try { localStorage.setItem('bh_dl_' + id, String(v)); } catch (e) {} };
  /* Display-only: show the release label (e.g. r1.0.6) instead of the database revision counter (e.g. r3).
     The label comes from the revision's changelog ("Security review-7 cleared (r1.0.6, ...)"), else from the
     static catalog entry for that bot (js/listings.js, Security-cleared hashes). Falls back to r<counter>. */
  const relLabel = (rev, botId) => {
    const m = rev && typeof rev.changelog === 'string' ? rev.changelog.match(/\(r(\d+\.\d+\.\d+)[,)]/) : null;
    if (m) return 'r' + m[1];
    const slug = ((state.botsById[botId] || {}).slug) || '';
    const st = (BH.STATIC_BOTS || BH.BOTS || []).find(b => b.id === slug);
    if (st && /^\d+\.\d+\.\d+$/.test(st.revision || '') && rev && (state.revs[botId] || [])[0] === rev) return 'r' + st.revision;
    return rev ? 'r' + rev.version : '';
  };
  const relLabelForVersion = (botId, v) => relLabel((state.revs[botId] || []).find(r => r.version === v) || { version: v, changelog: null }, botId);

  /* ---------- data ---------- */
  async function q(promise) {
    const { data, error } = await promise;
    if (error) throw error;
    return data || [];
  }

  async function loadAll() {
    const uid = state.user.id;
    const [profiles, ownedRows, purchases] = await Promise.all([
      q(sb.from('profiles').select('id,display_name,is_designer,designer_requested,designer_name,portfolio_url').eq('id', uid).limit(1)),
      q(sb.from('owned_bots').select('bot_id')),
      q(sb.from('purchases').select('id,bot_id,horde_id,pack_id,status,amount_cents,created_at,free_with_purchase_id,included_with_purchase_id').eq('user_id', uid).order('created_at', { ascending: false }).limit(200))
    ]);
    state.profile = profiles[0] || null;
    state.purchases = purchases;
    const ownedIds = [...new Set(ownedRows.map(r => r.bot_id).filter(id => UUID.test(id || '')))];
    const purchaseBotIds = purchases.map(p => p.bot_id).filter(id => UUID.test(id || ''));
    const hordeIds = [...new Set(purchases.map(p => p.horde_id).filter(id => UUID.test(id || '')))];
    const botIds = [...new Set(ownedIds.concat(purchaseBotIds))];

    const [bots, revs, hordes, mine] = await Promise.all([
      botIds.length ? q(sb.from('bots').select('id,slug,name,description,tier,price_cents,icon_path,designer_name,status').in('id', botIds)) : [],
      ownedIds.length ? q(sb.from('bot_revisions').select('id,bot_id,version,changelog,status,created_at').in('bot_id', ownedIds).eq('status', 'approved').order('version', { ascending: false })) : [],
      hordeIds.length ? q(sb.from('hordes').select('id,slug,name').in('id', hordeIds)) : [],
      state.profile && state.profile.is_designer
        ? q(sb.from('bots').select('id,slug,name,tier,price_cents,status,created_at').eq('designer_id', uid).order('created_at', { ascending: false }).limit(100))
        : []
    ]);
    bots.forEach(b => { state.botsById[b.id] = b; });
    state.owned = ownedIds.map(id => state.botsById[id]).filter(Boolean);
    state.revs = {};
    revs.forEach(r => { (state.revs[r.bot_id] = state.revs[r.bot_id] || []).push(r); });
    hordes.forEach(h => { state.hordes[h.id] = h; });
    state.packs = {};
    try { (await q(sb.from('packs').select('id,slug,name'))).forEach(p => { state.packs[p.id] = p; }); } catch (e) { /* pack names fall back */ }
    state.myBots = mine;
    state.myRevs = {};
    if (mine.length) {
      const myRevs = await q(sb.from('bot_revisions').select('id,bot_id,version,changelog,status,created_at').in('bot_id', mine.map(b => b.id)).order('version', { ascending: false }));
      myRevs.forEach(r => { (state.myRevs[r.bot_id] = state.myRevs[r.bot_id] || []).push(r); });
    }
  }

  /* ---------- render ---------- */
  function renderDeck() {
    const grid = $('deckGrid'), empty = $('emptyDeck');
    if (!state.owned.length) { grid.innerHTML = ''; empty.hidden = false; if ($('deckHordeBar')) $('deckHordeBar').hidden = true; return; }
    empty.hidden = true;
    grid.innerHTML = state.owned.map(row => {
      const revs = state.revs[row.id] || [];
      const latest = revs[0];
      const had = lastDl(row.id);
      const newer = latest && had && latest.version > had;
      const art = artBot(row);
      const tr = art && art.trade ? art.trade : '';
      return `<article class="deck-item${newer ? ' has-update' : ''}">
        <div class="deck-art">${BH.robot(art, 'deck' + row.slug)}</div>
        <div class="deck-body">
          <h3>${BH.esc(BH.shortName ? BH.shortName(row.name) : row.name)} ${newer ? `<span class="rev-badge" data-art="badgeRevision">New revision</span>` : ''}</h3>
          ${tr ? `<p class="fine st-trade">${BH.esc(tr)}</p>` : ''}
          <p class="rev-line">${latest ? `Latest is <strong>${BH.esc(relLabel(latest, row.id))}</strong>${had ? ` · you last downloaded ${BH.esc(relLabelForVersion(row.id, had))}` : ''}` : 'No download available yet. We’ll email you when it’s ready.'}</p>
          <p class="fine dl-sha" data-sha-for="${BH.esc(row.id)}" hidden></p>
          <div class="deck-actions">
            ${latest ? `<button type="button" class="btn small${newer ? ' pink' : ''}" data-dl="${BH.esc(row.id)}">Download</button>` : ''}
          </div>
          ${revs.length ? `<details class="changelog"><summary>Changelog</summary><ul>${revs.map(r => `<li><strong>${BH.esc(relLabel(r, row.id))}</strong> — ${BH.esc(r.changelog || 'No notes.')} <span class="fine">${BH.esc(dateOf(r.created_at))}</span></li>`).join('')}</ul></details>` : ''}
        </div>
      </article>`;
    }).join('');
    const bar = $('deckHordeBar');
    if (bar) bar.hidden = !state.owned.some(row => (state.revs[row.id] || [])[0]);
    if (BH.hrow && grid.children.length) BH.hrow(grid, 'your deck');
  }

  function renderPacks() {
    const packGrid = $('packGrid');
    if (!packGrid) return;
    const packs = BH.PACKS || [];
    const sec = document.getElementById('bundles');
    if (!packs.length) { if (sec) sec.hidden = true; return; }
    if (sec) sec.hidden = false;
    const ownedSlugs = new Set((state.purchases || [])
      .filter(p => p.status === 'paid' && p.pack_id && state.packs && state.packs[p.pack_id])
      .map(p => state.packs[p.pack_id].slug));
    packGrid.innerHTML = packs.map(p => {
      const known = (p.members || []).map(id => BH.byId(id)).filter(Boolean);
    if (BH.hrow) BH.hrow(packGrid, 'packs');
      const faces = known.map(b => `<span class="pack-face" title="${BH.esc(b.name)}">${BH.robot(b, 'pkc' + b.id)}</span>`).join('');
      const owned = ownedSlugs.has(p.id);
      const buy = owned ? '' : `<button class="btn small" type="button" data-buy-pack="${BH.esc(p.id)}">Buy ${BH.esc(BH.money(p.price))}</button>`;
      return `<article class="pack-card${owned ? ' owned' : ''}" id="pack-${BH.esc(p.id)}">
        <div class="pack-faces">${faces}</div>
        <div class="pack-body">
          <h3>${BH.esc(p.name)}</h3>
          <p class="fine">${BH.esc(p.blurb || '')}</p>
          <p class="fine">${known.length} bots${owned ? ' · In your deck (download each bot above)' : ''}</p>
          <p class="pack-price"><span class="pack-deal">${BH.esc(BH.money(p.price))}</span> <s class="pack-was">was ${BH.esc(BH.money(p.was))}</s> <span class="fine">25% off</span></p>
          <div class="deck-actions">${buy}</div>
          ${owned ? '' : '<p class="fine sale-final">All sales are final. Bots are instant digital downloads. Problem with a purchase? Contact BotHorde within 5 days.</p>'}
        </div>
      </article>`;
    }).join('');
  }

  function renderBuy() {
    const buyGrid = $('buyGrid');
    if (!buyGrid) return;
    buyGrid.innerHTML = BH.BOTS.map(b => `<article class="buy-card">
      <div class="deck-art">${BH.robot(b, 'buy' + b.id)}</div>
      <h3>${BH.esc(BH.shortName ? BH.shortName(b.name) : b.name)}</h3>
      ${b.trade ? `<p class="fine st-trade">${BH.esc(b.trade)}</p>` : ''}
      <p class="fine">${b.cat === 'guardian' ? 'Guardian' : 'Horde Member'} · ${BH.money(b.price)}</p>
      ${b.cat === 'guardian' ? '<p class="fine deal-note"><b>Deal:</b> get any regular bot free with your Guardian</p>' : ''}
      ${BH.checkoutBtn(b, true)}
    </article>`).join('');
    if (BH.hrow) BH.hrow(buyGrid, 'bots');
  }

  function renderPurchases() {
    const list = $('purchaseList');
    $('purchaseEmpty').hidden = state.purchases.length > 0;
    const label = { paid: 'Paid', pending: 'Pending', refunded: 'Refunded', failed: 'Failed' };
    list.innerHTML = state.purchases.map(p => {
      const name = p.bot_id ? ((state.botsById[p.bot_id] || {}).name || 'Bot') : p.pack_id ? (((state.packs || {})[p.pack_id] || {}).name || 'Group pack') : ((state.hordes[p.horde_id] || {}).name || 'Horde pack');
      const free = !!p.free_with_purchase_id;
      const incl = !!p.included_with_purchase_id;
      return `<li><span>${BH.esc(name)}${free ? ' <span class="fine">(free with your Guardian)</span>' : ''}${incl ? ' <span class="fine">(included in your pack)</span>' : ''}</span><span class="fine">${BH.esc(dateOf(p.created_at))} · ${BH.esc(label[p.status] || '')}</span><span>${free ? 'Free' : incl ? 'Included' : cents(p.amount_cents)}</span></li>`;
    }).join('');
  }

  function renderDesigner() {
    const p = state.profile || {};
    $('designerTools').hidden = !p.is_designer;
    $('designerRequest').hidden = !!p.is_designer;
    if (!p.is_designer) {
      if (p.designer_requested) {
        $('designerRequestText').textContent = 'Your designer request is in. BotHorde will email you after review.';
        $('form-designer-request').hidden = true;
      } else {
        $('dr-name').value = p.designer_name || '';
        $('dr-url').value = p.portfolio_url || '';
      }
      return;
    }
    $('designerNameLine').textContent = p.designer_name ? 'Listed as ' + p.designer_name : '';
    const statusLabel = { draft: 'Draft', in_review: 'In review', approved: 'Live', rejected: 'Needs changes' };
    $('listingEmpty').hidden = state.myBots.length > 0;
    $('listingList').innerHTML = state.myBots.map(b => {
      const r = (state.myRevs[b.id] || [])[0];
      return `<li><strong>${BH.esc(b.name)}</strong>
        <span class="fine">${r ? 'r' + BH.esc(r.version) + ' · ' + BH.esc(statusLabel[r.status] || r.status) + ' · ' : ''}listing ${BH.esc(statusLabel[b.status] || b.status)}</span></li>`;
    }).join('');
    const sel = $('up-bot');
    sel.innerHTML = '<option value="new">A new bot</option>' + state.myBots.map(b => `<option value="${BH.esc(b.id)}">New revision of ${BH.esc(b.name)}</option>`).join('');
  }

  function renderAll() {
    renderDeck(); renderPacks(); renderBuy(); renderPurchases(); renderDesigner(); tryArt();
  }

  /* ---------- actions ---------- */
  const DL_ERRORS = {
    slow_down: 'Too many downloads in the last hour. Please try again in about 10 minutes.',
    not_owned: 'This bot isn’t in your deck yet. If you just paid, wait a minute and refresh.',
    sign_in_required: 'Your session has ended. Please sign in again.',
    no_approved_revision: 'This bot doesn’t have a download ready yet.',
    file_missing: 'The file is being updated. Please try again shortly, or email help@bothorde.com.',
    not_found: 'This bot is no longer available. Email help@bothorde.com and we’ll make it right.',
    no_longer_available: 'This bot is no longer available. Email help@bothorde.com and we’ll make it right.'
  };

  async function download(btn) {
    const id = btn.getAttribute('data-dl');
    if (!UUID.test(id || '')) return;
    btn.disabled = true;
    showNote('deckNote', 'Preparing a secure download link…');
    try {
      const { data, error } = await sb.functions.invoke('download', { body: { bot_id: id } });
      if (error) {
        let code = '';
        try { const body = await error.context.json(); code = body && body.error; } catch (e) {}
        showNote('deckNote', DL_ERRORS[code] || 'Download failed. Please try again, or email help@bothorde.com.');
        return;
      }
      const url = data && typeof data.url === 'string' ? data.url : '';
      if (url.indexOf(BH.SB_URL + '/storage/v1/object/sign/bot-zips/') !== 0) { showNote('deckNote', 'Download failed. Please try again.'); return; }
      if (Number.isInteger(data.version)) setLastDl(id, data.version);
      const shaEl = document.querySelector(`[data-sha-for="${id}"]`);
      if (shaEl && /^[0-9a-f]{64}$/.test(data.sha256 || '')) { shaEl.hidden = false; shaEl.textContent = 'SHA-256 of ' + relLabelForVersion(id, data.version) + ': ' + data.sha256; }
      showNote('deckNote', 'Your download is starting. The link works for 60 seconds; click Download again any time for a new one.');
      location.assign(url);
    } catch (e) {
      showNote('deckNote', BH.authMessage(e));
    } finally { btn.disabled = false; }
  }

  function downloadableOwned() {
    return (state.owned || []).filter(row => (state.revs[row.id] || [])[0]);
  }

  async function requestSigned(id) {
    const { data, error } = await sb.functions.invoke('download', { body: { bot_id: id } });
    if (error) {
      let code = '';
      try { const body = await error.context.json(); code = body && body.error; } catch (e) {}
      const err = new Error(DL_ERRORS[code] || code || 'download_failed');
      err.code = code;
      throw err;
    }
    const url = data && typeof data.url === 'string' ? data.url : '';
    if (url.indexOf(BH.SB_URL + '/storage/v1/object/sign/bot-zips/') !== 0) {
      const err = new Error('bad_url');
      err.code = 'bad_url';
      throw err;
    }
    return data;
  }

  async function fetchBytes(url) {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) {
      const err = new Error('fetch_' + res.status);
      err.code = 'fetch_failed';
      throw err;
    }
    return new Uint8Array(await res.arrayBuffer());
  }

  function saveBlob(bytes, filename) {
    const blob = new Blob([bytes], { type: 'application/zip' });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(href); } catch (e) {} }, 4000);
  }

  function setHordeProgress(text) {
    const prog = $('hordeProgress');
    if (!prog) return;
    prog.hidden = !text;
    prog.textContent = text || '';
  }

  async function downloadHorde(btn) {
    const HZ = window.BHHordeZip;
    const bots = downloadableOwned();
    if (!bots.length) { showNote('deckNote', 'None of your bots have a download ready yet.'); return; }
    if (!HZ || !window.fflate) { showNote('deckNote', 'Download tools failed to load. Please refresh, or email help@bothorde.com.'); return; }
    btn.disabled = true;
    setHordeProgress('Downloading 0 of ' + bots.length + '…');
    showNote('deckNote', 'Preparing your horde…');
    try {
      const items = bots.map(row => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        versionLabel: relLabel((state.revs[row.id] || [])[0], row.id)
      }));
      const result = await HZ.collectAndZip(items, async function (bot) {
        const signed = await requestSigned(bot.id);
        const bytes = await fetchBytes(signed.url);
        if (Number.isInteger(signed.version)) setLastDl(bot.id, signed.version);
        const shaEl = document.querySelector('[data-sha-for="' + bot.id + '"]');
        if (shaEl && /^[0-9a-f]{64}$/.test(signed.sha256 || '')) {
          shaEl.hidden = false;
          shaEl.textContent = 'SHA-256 of ' + relLabelForVersion(bot.id, signed.version) + ': ' + signed.sha256;
        }
        return { name: HZ.fileNameFor({ name: bot.name, slug: bot.slug, versionLabel: bot.versionLabel || relLabelForVersion(bot.id, signed.version) }), data: bytes };
      }, function (p) {
        if (p.phase === 'download') setHordeProgress('Downloading ' + p.done + ' of ' + p.total);
        else if (p.phase === 'pack') setHordeProgress('Packing ' + p.done + ' of ' + p.total);
      });
      if (!result.zip) {
        const names = result.failed.map(f => f.name).join(', ');
        showNote('deckNote', names ? ('Could not download your horde. These bots failed: ' + names + '.') : 'Could not download your horde. Please try again, or email help@bothorde.com.');
        setHordeProgress('');
        return;
      }
      saveBlob(result.zip, 'BotHorde-My-Horde.zip');
      if (result.failed.length) {
        const names = result.failed.map(f => f.name).join(', ');
        setHordeProgress('Saved ' + result.files.length + ' of ' + bots.length + '. Missing: ' + names);
        showNote('deckNote', 'Your horde zip is starting, but these bots could not be included: ' + names + '. Try Download on each one, or email help@bothorde.com.');
      } else {
        setHordeProgress('Saved all ' + result.files.length + ' bots.');
        showNote('deckNote', 'Your horde zip is starting (' + result.files.length + ' bots).');
      }
    } catch (e) {
      showNote('deckNote', BH.authMessage(e));
    } finally { btn.disabled = false; }
  }

  const BUY_NOTE = 'A purchase only shows in My Deck after our server confirms payment with Stripe.';

  document.addEventListener('click', ev => {
    const horde = ev.target.closest('[data-dl-horde]');
    if (horde) { downloadHorde(horde); return; }
    const dl = ev.target.closest('[data-dl]');
    if (dl) { download(dl); return; }
    const buy = ev.target.closest('[data-buy]');
    if (buy) showNote(buy.getAttribute('data-buy') === 'pack' ? 'packNote' : 'buyNote', BUY_NOTE);
  });

  document.querySelectorAll('.pw-toggle').forEach(btn => btn.addEventListener('click', () => {
    const input = $(btn.getAttribute('data-pw')); if (!input) return;
    const showPw = input.type === 'password';
    input.type = showPw ? 'text' : 'password';
    btn.setAttribute('aria-pressed', showPw ? 'true' : 'false');
    btn.textContent = showPw ? 'Hide' : 'Show';
  }));

  $('form-pw').addEventListener('submit', async ev => {
    ev.preventDefault();
    const a = $('pw-new'), b = $('pw-new2'), btn = ev.currentTarget.querySelector('button[type=submit]');
    if (a.value.length < MIN) { showNote('pw-note', 'Your password needs at least ' + MIN + ' characters.'); return; }
    if (a.value !== b.value) { showNote('pw-note', 'The two passwords don’t match.'); return; }
    btn.disabled = true;
    try {
      const { error } = await sb.auth.updateUser({ password: a.value });
      showNote('pw-note', error ? BH.authMessage(error) : 'Password updated.');
    } catch (e) { showNote('pw-note', BH.authMessage(e)); }
    finally { a.value = ''; b.value = ''; btn.disabled = false; }
  });

  $('signOut').addEventListener('click', async () => {
    try { await sb.auth.signOut(); } catch (e) {}
    location.replace('login.html?msg=signedout');
  });

  $('form-designer-request').addEventListener('submit', async ev => {
    ev.preventDefault();
    const name = $('dr-name').value.trim().slice(0, 60), url = $('dr-url').value.trim();
    if (!name) { showNote('dr-note', 'Please enter the designer name to show on your listings.'); return; }
    if (url && !/^https?:\/\/[^\s]{3,295}$/i.test(url)) { showNote('dr-note', 'Please enter a full web address starting with https://, or leave it blank.'); return; }
    const btn = ev.currentTarget.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      const { error } = await sb.from('profiles').update({ designer_name: name, portfolio_url: url || null, designer_requested: true }).eq('id', state.user.id);
      if (error) { showNote('dr-note', 'We couldn’t save your request. Please try again.'); return; }
      state.profile = Object.assign({}, state.profile, { designer_name: name, portfolio_url: url || null, designer_requested: true });
      renderDesigner();
    } catch (e) { showNote('dr-note', BH.authMessage(e)); }
    finally { btn.disabled = false; }
  });

  const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'bot';
  const rand = () => Math.random().toString(36).slice(2, 8).replace(/[^a-z0-9]/g, 'x');

  $('form-upload').addEventListener('submit', async ev => {
    ev.preventDefault();
    const form = ev.currentTarget, btn = form.querySelector('button[type=submit]');
    const uid = state.user.id, which = $('up-bot').value;
    const name = $('up-name').value.trim(), notes = $('up-notes').value.trim().slice(0, 500);
    const zip = $('up-zip').files[0], icon = $('up-icon').files[0];
    const existing = which !== 'new' ? state.myBots.find(b => b.id === which) : null;
    if (!existing && !name) { showNote('up-note', 'Please give your bot a name.'); return; }
    if (!zip || !/\.zip$/i.test(zip.name) || zip.size > 10 * 1024 * 1024) { showNote('up-note', 'Please choose a .zip file up to 10 MB.'); return; }
    const iconExt = icon ? ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' })[icon.type] : null;
    if (icon && (!iconExt || icon.size > 2 * 1024 * 1024)) { showNote('up-note', 'The icon must be a PNG, JPG or WebP up to 2 MB.'); return; }
    btn.disabled = true; showNote('up-note', 'Uploading…');
    try {
      const slug = existing ? existing.slug : slugify(name) + '-' + rand();
      const version = existing ? (((state.myRevs[existing.id] || [])[0] || {}).version || 0) + 1 : 1;
      const stem = `${slug}-v${version}-${Date.now()}`;
      const zipPath = `${uid}/${stem}.zip`;
      const up = await sb.storage.from('designer-uploads').upload(zipPath, zip, { contentType: 'application/zip', upsert: false });
      if (up.error) throw Object.assign(new Error('upload'), { step: 'zip', inner: up.error });
      if (icon) {
        const ic = await sb.storage.from('designer-icons').upload(`${uid}/${stem}.${iconExt}`, icon, { contentType: icon.type, upsert: false });
        if (ic.error) throw Object.assign(new Error('upload'), { step: 'icon', inner: ic.error });
      }
      let botId = existing && existing.id;
      if (!botId) {
        const p = state.profile || {};
        const ins = await sb.from('bots').insert({
          slug, name: name.slice(0, 80), description: notes || null, category: 'bots', tier: 'specialist', price_cents: 200,
          designer_id: uid, designer_name: (p.designer_name || p.display_name || '').slice(0, 60) || null, status: 'draft'
        }).select('id').single();
        if (ins.error) throw Object.assign(new Error('db'), { step: 'bot', inner: ins.error });
        botId = ins.data.id;
      }
      const rev = await sb.from('bot_revisions').insert({ bot_id: botId, version, changelog: notes || null, storage_path: zipPath, status: 'draft' }).select('id').single();
      if (rev.error) throw Object.assign(new Error('db'), { step: 'revision', inner: rev.error });
      await sb.from('bot_revisions').update({ status: 'in_review' }).eq('id', rev.data.id);
      if (!existing) await sb.from('bots').update({ status: 'in_review' }).eq('id', botId);
      form.reset();
      showNote('up-note', 'Sent to review. BotHorde scans and reviews every upload before it lists, and will email you.');
      await loadAll(); renderDesigner();
    } catch (e) {
      const m = String((e.inner && e.inner.message) || e.message || '').toLowerCase();
      showNote('up-note', /row-level|policy|unauthorized|403/.test(m)
        ? 'Upload refused. Designer access may not be active yet, or you’ve reached the upload limit. Email help@bothorde.com.'
        : /exists|duplicate/.test(m) ? 'A file with that name already exists. Please try again.'
        : 'Upload failed. Please try again, or email help@bothorde.com.');
    } finally { btn.disabled = false; }
  });

  /* ---------- start ---------- */
  async function start() {
    const hp = new URLSearchParams((location.hash || '').replace(/^#/, ''));
    if (hp.get('error') || hp.get('error_code')) { location.replace('login.html?msg=expired'); return; }
    if (!sb) { status('The console is temporarily unavailable. Please refresh, or email help@bothorde.com.'); return; }
    let session = null;
    try { session = (await sb.auth.getSession()).data.session; } catch (e) {}
    if (!session) { location.replace('login.html?msg=signin'); return; }
    /* Confirm the session with Supabase Auth (not just local storage) before showing anything. */
    try {
      const { data: u, error } = await sb.auth.getUser();
      if (error || !u || !u.user) {
        const transient = error && (/fetch|network/i.test(String(error.message || '')) || Number(error.status) >= 500);
        if (transient) { status('We couldn’t reach the server. Check your connection and refresh.'); return; }
        try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {}
        location.replace('login.html?msg=signin'); return;
      }
      session = Object.assign({}, session, { user: u.user });
    } catch (e) { status('We couldn’t reach the server. Check your connection and refresh.'); return; }
    /* Two-factor: once a user has turned it on, this session must be AAL2 before anything shows. */
    if (BH.mfaGate) { try { await BH.mfaGate(sb); } catch (e) { status('We couldn’t check two-factor. Please refresh.'); return; } }
    state.user = session.user;
    const email = state.user.email || '';
    $('whoami').textContent = email; $('acctEmail').textContent = email;
    sb.auth.onAuthStateChange((event, s) => { if (event === 'SIGNED_OUT' || !s) location.replace('login.html?msg=signin'); });
    $('consoleGrid').hidden = false; $('consoleNav').hidden = false;
    try {
      await loadAll();
      status('');
    } catch (e) {
      status('Some of your data couldn’t load. Please refresh, or email help@bothorde.com.');
    }
    renderAll();
    const target = location.hash && /^#[a-z]+$/.test(location.hash) ? document.querySelector(location.hash) : null;
    if (target) target.scrollIntoView();
  }
  start();
})();
