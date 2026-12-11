/* Bot search (Ken, t290u): a small search bar right under the horde pedestal. While there is text in it, the matching bots
   show on ONE wheel row (same ring, marble pedestals, animated icons and labels as the category wheels); clearing it brings the
   normal wheels back. Used on the home page and the member console (anywhere #hordeBuilder sits above #wheels).
   Visibility: the search only reads BH.BOTS (already filtered by the database: members-only bots are never in the list for
   visitors who are not active members) and BH.MEMBER_BOTS; as a second guard, members-only bots are skipped unless the signed-in
   visitor is an active member. */
(function () {
  if (!window.BH || !BH.initRing) return;
  const hb = document.getElementById('hordeBuilder'), main = document.getElementById('wheels');
  if (!hb || !main || document.getElementById('botSearch')) return;
  const esc = s => BH.esc(String(s == null ? '' : s));
  const memberWheels = document.getElementById('memberSection');

  const sec = document.createElement('section');
  sec.className = 'bsr'; sec.id = 'botSearch'; sec.setAttribute('role', 'search'); sec.setAttribute('aria-label', 'Search bots');
  sec.innerHTML = `<form class="bsr-form" onsubmit="return false" autocomplete="off">
      <svg class="bsr-ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>
      <label class="sr" for="bsrQ">Search bots</label>
      <input id="bsrQ" class="bsr-q" type="text" inputmode="search" enterkeyhint="search" placeholder="Search bots..." maxlength="60" autocapitalize="off" autocorrect="off" spellcheck="false">
      <button class="bsr-x" type="button" aria-label="Clear search" hidden>&times;</button>
    </form>
    <p class="bsr-status" id="bsrStatus" role="status" aria-live="polite" hidden></p>
    <div class="wheels search-wheels" id="searchWheels" hidden></div>`;
  hb.parentNode.insertBefore(sec, hb.nextSibling);
  const q = sec.querySelector('#bsrQ'), xb = sec.querySelector('.bsr-x'), status = sec.querySelector('#bsrStatus'), wroot = sec.querySelector('#searchWheels');

  const isMemberVisitor = () => !!(BH.member && BH.member.ready && BH.member.isMember);
  const wheelNames = id => (BH.WHEELS || []).filter(w => (w.ids || []).indexOf(id) >= 0).map(w => w.title);
  const catName = b => (BH.CATS && BH.CATS[b.cat] && BH.CATS[b.cat].name) || '';
  const FIELDS = ['name', 'id', 'desc', 'tagline', 'description', 'specialty', 'trade', 'topic', 'role', 'class', 'city', 'author', 'story', 'category', 'blurb', 'rarityTier'];
  function haystack(b) {
    const parts = FIELDS.map(k => b[k]).filter(v => typeof v === 'string');
    ['tags', 'keywords'].forEach(k => { if (Array.isArray(b[k])) parts.push(b[k].join(' ')); else if (typeof b[k] === 'string') parts.push(b[k]); });
    parts.push(String(b.id || '').replace(/-/g, ' '), catName(b), wheelNames(b.id).join(' '), b.member ? 'member bot seller' : '');
    return parts.join(' \n ').toLowerCase();
  }
  function search(text) {
    const terms = text.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const pool = [], seen = new Set();
    (BH.BOTS || []).forEach(b => { if (b && !seen.has(b.id)) { seen.add(b.id); pool.push(b); } });
    if (BH.MEMBER_BOTS && BH.MEMBER_BOTS.forEach) BH.MEMBER_BOTS.forEach(b => { if (b && !seen.has(b.id)) { seen.add(b.id); pool.push(b); } });
    const phrase = terms.join(' '), out = [];
    pool.forEach(b => {
      if (b.soon || (b.membersOnly && !isMemberVisitor())) return;
      const h = haystack(b);
      if (!terms.every(t => h.indexOf(t) >= 0)) return;
      const nm = String(b.name || '').toLowerCase();
      out.push({ b, rank: nm.indexOf(phrase) === 0 ? 0 : nm.indexOf(phrase) >= 0 ? 1 : terms.every(t => nm.indexOf(t) >= 0) ? 2 : 3, i: out.length });
    });
    return out.sort((x, y) => x.rank - y.rank || x.i - y.i).map(o => o.b);
  }

  const isMem = id => !!(BH.MEMBER_BOTS && BH.MEMBER_BOTS.get && BH.MEMBER_BOTS.get(id));
  const open = id => { if (isMem(id) && BH.openMemberListing) BH.openMemberListing(id); else BH.openCard(id); };
  const pick = (id, el) => {
    if (isMem(id)) { if (BH.openMemberListing) BH.openMemberListing(id); return; }
    const h = BH.hordeBuilder; if (!h) return;
    if (h.list().includes(id)) h.remove(id); else h.add([id], el);
  };
  function syncPicks() {
    const on = new Set(BH.hordeBuilder && BH.hordeBuilder.list ? BH.hordeBuilder.list() : []);
    wroot.querySelectorAll('.ring3d .item[data-bot-id]').forEach(el => {
      const p = on.has(el.dataset.botId); el.classList.toggle('picked', p);
      const pb = el.querySelector('.pick-btn'); if (pb) pb.setAttribute('aria-pressed', p ? 'true' : 'false');
    });
  }

  let inst = null, lastKey = '';
  function ensureRow() {
    if (inst) return;
    const row = document.createElement('section');
    row.className = 'wheel-row search-row'; row.setAttribute('aria-labelledby', 'wh-search');
    row.innerHTML = `<h3 class="wheel-label" id="wh-search">Search results</h3>
      <div class="stage-wrap"><div class="stage" tabindex="0" aria-label="Search results: rotating ring of bots. Drag or swipe sideways to spin; tap a figure to check it into your horde; the small i opens its card."><div class="floor"></div><div class="ring3d"></div></div></div>`;
    wroot.appendChild(row);
    inst = BH.initRing(row.querySelector('.stage'), [], open, { soon: false, caption: 'Search results', pick: true, onPick: pick, fit: true });
  }
  function setMode(on) {
    main.classList.toggle('bsr-hide', on); main.hidden = on;
    if (memberWheels) { memberWheels.classList.toggle('bsr-hide', on); if (on) memberWheels.setAttribute('data-bsr', '1'); }
    wroot.hidden = !on;
  }
  function run() {
    const text = q.value.trim();
    xb.hidden = !q.value.length;
    if (!text) { lastKey = ''; status.hidden = true; status.textContent = ''; setMode(false); if (memberWheels) memberWheels.removeAttribute('data-bsr'); return; }
    const res = search(text), key = text.toLowerCase() + '|' + res.map(b => b.id).join(',');
    status.hidden = false;
    if (!res.length) {
      status.className = 'bsr-status none';
      status.innerHTML = `No bots match &ldquo;${esc(text)}&rdquo;. Try a different word, or <button type="button" class="bsr-link">clear the search</button>.`;
      setMode(false); lastKey = key; return;
    }
    status.className = 'bsr-status';
    status.textContent = res.length + (res.length === 1 ? ' result' : ' results') + ' for \u201c' + text + '\u201d';
    setMode(true); ensureRow();
    if (key !== lastKey) { lastKey = key; inst.set(res); requestAnimationFrame(syncPicks); }
  }
  let t = 0;
  q.addEventListener('input', () => { xb.hidden = !q.value.length; clearTimeout(t); t = setTimeout(run, 120); });
  q.addEventListener('keydown', e => { if (e.key === 'Escape' && q.value) { e.preventDefault(); clear(); } });
  function clear() { q.value = ''; run(); q.focus(); }
  xb.addEventListener('click', clear);
  status.addEventListener('click', e => { if (e.target.closest('.bsr-link')) clear(); });
  document.addEventListener('bh-horde-change', syncPicks);
  document.addEventListener('bh-catalog', () => { if (q.value.trim()) { lastKey = ''; run(); } });
  document.addEventListener('bh-rated', () => { if (inst && q.value.trim()) inst.redraw(); });
  q.addEventListener('focus', () => { if (q.value.trim()) { lastKey = ''; run(); } });   /* picks up member bots / sign-in that arrived after the last search */
  BH.botSearch = { search, run, clear };
})();
