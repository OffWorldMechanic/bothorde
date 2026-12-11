/* index.html page script (moved out of the inline <script> so script-src can drop 'unsafe-inline'). */
  BH.layout('home');
  const sellArt = document.getElementById('sellArt'); if (sellArt && BH.byId('farmer-from-georgia')) { sellArt.innerHTML = BH.robot(BH.byId('farmer-from-georgia'), 'sellart'); sellArt.style.cssText = 'width:84px;height:90px;flex:none'; }
  const grid = document.getElementById('grid'), $ = id => document.getElementById(id);
  const SYN = {
    mechanic: 'car cars truck trucks auto vehicle repair fix garage toyota ford engine wrench diesel',
    finance: 'money budget budgets tax taxes bank invest saving savings bills accounting',
    sales: 'sell selling pitch leads closer marketing customers',
    chef: 'food cook cooking kitchen recipe recipes meal meals dinner fast burger',
    fitness: 'gym workout exercise health coach training diet',
    realestate: 'home homes house houses property listing listings realtor rent',
    coder: 'code coding program programming developer software debug website app',
    king: 'guardian manager boss leader', queen: 'guardian manager boss leader',
    historian: 'rome roman empire history aztec mexica egypt viking vikings norse mongol mongols ming china ottoman greek greece maya inca andes britain british samurai japan shogun pharaoh dynasty',
    tutor: 'school tutor teacher math algebra phonics reading science spanish language sat act essay study kids education learn learning',
    home: 'garden pet travel meal prep repair diy home house',
    creative: 'write writing story music photo photography camera',
    fun: 'trivia quiz game dungeons dragons joke jokes dm party',
    history: 'rome roman empire history aztec mexica egypt viking vikings norse mongol mongols ming china ottoman greek greece maya inca andes britain british samurai japan shogun pharaoh dynasty',
    learning: 'school tutor teacher math algebra phonics reading science spanish language sat act essay study kids education learn learning',
    auto: 'car cars truck trucks auto toyota ford diesel mechanic garage',
    work: 'money tax taxes resume job business invest crypto'
  };
  function matches(b, q) {
    if (!q) return true;
    const hay = (b.name + ' ' + b.desc + ' ' + (b.city||'') + ' ' + (b.story||'') + ' ' + (b.knows||'') + ' ' + (b.personality||'') + ' ' + (BH.ROLES[b.role]||'') + ' ' + b.role + ' ' + (b.topic||'') + ' ' + (SYN[b.role]||'') + ' ' + (SYN[b.topic]||'') + ' ' + BH.CATS[b.cat].name + ' ' + b.rarity).toLowerCase();
    return q.split(/\s+/).every(w => hay.includes(w) || (w.endsWith('s') && hay.includes(w.slice(0, -1))));
  }
  function list() {
    const q = $('q').value.trim().toLowerCase(), topic = BH._topic, c = $('cat').value, so = $('sort').value;
    const ids = BH._wheelIds;
    const L = BH.BOTS.filter(b => (c === 'all' || b.cat === c) &&
      (!topic || b.topic === topic) &&
      (!ids || ids.includes(b.id)) &&
      matches(b, q));
    const sorts = { top: (x, y) => BH.BOTS.indexOf(x) - BH.BOTS.indexOf(y), low: (x, y) => x.price - y.price, high: (x, y) => y.price - x.price, az: (x, y) => x.name.localeCompare(y.name) };
    return L.sort(sorts[so]);
  }
  BH.earlyForm($('earlyForm'), { source: 'home' });
  (function () { const v = $('teaser'); if (!v) return; if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) { v.controls = true; return; }
    v.src = 'assets/bothorde-teaser.mp4'; new IntersectionObserver(es => { es[0].isIntersecting ? v.play().catch(() => {}) : v.pause(); }, { threshold: .4 }).observe(v); })();
  BH.enrichProfiles();
  const pickBot = (id, el) => {
    const hb = BH.hordeBuilder; if (!hb) return;
    if (hb.list().includes(id)) hb.remove(id); else hb.add([id], el);
  };
  let wheels = BH.mountWheels($('wheels'), BH.openCard, { onPick: pickBot });
  document.addEventListener('bh-horde-change', () => { if (wheels && wheels.syncPicks) wheels.syncPicks(); });
  BH.mountPacks($('packs'));
  function refresh() {
    const L = list();
    const emptyMsg = (BH._wheelIds && BH._wheelIds.length === 0)
      ? 'This group is coming soon.'
      : 'No bots match. Try a different search.';
    grid.innerHTML = L.length ? L.map(BH.statTile).join('') : '<div class="empty" style="grid-column:1/-1">' + emptyMsg + '</div>';
    $('count').textContent = `Showing ${L.length} of ${BH.BOTS.length} bot${BH.BOTS.length === 1 ? '' : 's'}`;
    BH.observeCards(grid);
  }
  BH.hrow(grid, 'stat cards');
  grid.addEventListener('click', e => { const t = e.target.closest('[data-open]'); if (t) BH.openCard(t.dataset.open); });
  BH.tiltInit(grid);
  refresh(false);
  const chips = [...document.querySelectorAll('#quick .chip')];
  function press(btn) { chips.forEach(c => c.setAttribute('aria-pressed', c === btn)); }
  chips.forEach(c => c.onclick = () => {
    BH._top = !!c.dataset.top; BH._topic = c.dataset.topic || '';
    $('cat').value = c.dataset.cat || 'all';
    if (!c.dataset.top) $('q').value = c.dataset.q || '';
    BH._wheelIds = c.dataset.ids ? c.dataset.ids.split(',') : (c.dataset.wheel ? ((BH.WHEELS || []).find(w => w.id === c.dataset.wheel) || { ids: [] }).ids : null);
    press(c); refresh();
    const target = c.dataset.wheel ? document.getElementById('wheel-' + c.dataset.wheel) : document.getElementById('wheels');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  if ($('navSearch')) $('navSearch').onclick = e => { e.preventDefault(); document.getElementById('explore').scrollIntoView({ behavior: 'smooth' }); setTimeout(() => $('q').focus(), 400); };
  const pq = new URLSearchParams(location.search).get('q');
  const pb = new URLSearchParams(location.search).get('bot');
  if (pb && BH.byId(pb)) setTimeout(() => BH.openCard(pb), 80);
  const ph = new URLSearchParams(location.search).get('horde');
  if (ph) { const el = document.getElementById('explore'); if (el) el.scrollIntoView(); }
  if (pq) { $('q').value = pq; press(null); refresh(); }
  $('q').addEventListener('input', () => { if ($('q').value) { BH._wheelIds = null; press(null); } else { BH._wheelIds = null; $('cat').value = 'all'; press(chips[0]); } });
  let t; $('q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => refresh(), 150); });
  ['cat', 'sort'].forEach(i => $(i).addEventListener('change', () => refresh()));
  document.addEventListener('bh-rated', () => { refresh(); if (wheels) wheels.redraw(); });
  document.addEventListener('bh-catalog', () => { BH.enrichProfiles(); wheels = BH.mountWheels($('wheels'), BH.openCard, { onPick: pickBot }); BH.mountPacks($('packs')); refresh(); if (pb && BH.byId(pb) && !document.getElementById('botcard')) BH.openCard(pb); });
  if (BH.catalogSource === 'live') refresh();
  grid.addEventListener('click', e => { const c = e.target.closest('.tcard'); if (c) BH.openCard(c.dataset.id); });
  grid.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const c = e.target.closest('.tcard'); if (c) { e.preventDefault(); BH.openCard(c.dataset.id); } } });

  /* animated "how it works": Guardian calls specialists into the group chat, then sends them back to sleep (max 6 members) */
  (function () {
    const g = BH.byId('guardian-alpha') || BH.BOTS.find(b => b.cat === 'guardian'), others = BH.BOTS.filter(b => b.cat !== 'guardian');
    const SC = others.map(b => ({ you: 'Can you help me with ' + (b.specialty ? b.specialty.toLowerCase() : b.name) + '?', call: [b.id], bot: 'Calling in ' + b.name + '…' }));
    if (!g) return;
    const mem = $('members'), deck = $('deckGrid'), you = $('flowYou'), bot = $('flowBot'), cnt = $('slotCount');
    if (!mem || !deck || !you || !bot) return;   /* How-it-works demo removed from the home page (Ken, t209u) */
    const thumb = b => BH.safeImg((b.img || '').replace('-512.webp', '-256.webp')) || BH.safeImg(b.img) || BH.iconUrl(b.icon_path);
    const th = b => `<img src="${BH.esc(thumb(b))}" alt="" width="56" height="56" loading="lazy" decoding="async">`;
    deck.innerHTML = others.map(b => `<div class="dk" data-id="${BH.esc(b.id)}" title="${BH.esc(b.name)}">${th(b)}<span>${BH.esc(b.name.replace(' Guardian', ''))}</span></div>`).join('');
    function render(active) {
      const ids = [g.id].concat(active); cnt.textContent = ids.length + ' of 6';
      mem.innerHTML = Array.from({ length: 6 }, (_, i) => { const b = BH.byId(ids[i]); return b ? `<div class="mb on" style="--d:${i * 90}ms">${th(b)}<span>${BH.esc(b.name.replace(' Guardian', ''))}</span></div>` : '<div class="mb empty"><span>open slot</span></div>'; }).join('');
      deck.querySelectorAll('.dk').forEach(d => d.classList.toggle('awake', active.includes(d.dataset.id)));
    }
    let i = 0, timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    function run() {
      const s = SC[i % SC.length]; i++;
      render([]); you.textContent = ''; bot.textContent = ''; you.classList.remove('show'); bot.classList.remove('show');
      later(() => { you.textContent = s.you; you.classList.add('show'); }, 400);
      later(() => { bot.textContent = 'Horde: ' + s.bot; bot.classList.add('show'); render(s.call); }, 1800);
      later(() => { bot.textContent = 'Horde: Done. Sending them back to sleep.'; }, 4800);
      later(() => { render([]); }, 5800);
      later(run, 6600);
    }
    if (!SC.length) { render([]); return; }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { const s = SC[0]; render(s.call); you.textContent = s.you; bot.textContent = 'Horde: ' + s.bot; you.classList.add('show'); bot.classList.add('show'); }
    else { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { if (!timers.length) run(); } else { timers.forEach(clearTimeout); timers = []; } }, { threshold: .2 }); io.observe($('flow')); render([]); }
  })();
