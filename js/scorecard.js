/* BotHorde Scorecard Tester (Dec 17, 2026). Seller Dashboard only (console.html#scorecard).
   Ken: "They don't need access to the tool. Developers can drop a file in there and get a skills ranking. So it's fair."
   A seller drops a bot .zip; the "scorecard" edge function scores it on the server (Guardian Designer's scorecard 2.0 rules: Metrics 3.0 for Generation 3 files, 2.0/2.1 for older ones) and
   returns only the public scorecard. Shown to active paid Sellers and the admin; the server checks again. Everything from the zip
   is rendered with textContent (no innerHTML), so nothing in an uploaded file can run on this page. */
(function () {
  const box = document.getElementById('scorecard');
  if (!box || !window.BH) return;
  const sb = BH.sb && BH.sb();
  const drop = document.getElementById('scDrop'), input = document.getElementById('scFile');
  const note = document.getElementById('scNote'), out = document.getElementById('scResult');
  const ADMIN = '4320720d-3934-413b-9a52-d42f6801df24';
  const MAX = 10 * 1024 * 1024;
  let busy = false;

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; }
  function say(t, bad) { note.hidden = !t; note.textContent = t || ''; note.classList.toggle('bad', !!bad); }

  async function isSellerOrAdmin(session) {
    if (session.user && session.user.id === ADMIN) return true;
    try { const { data, error } = await sb.rpc('my_seller_active'); if (!error && data === true) return true; } catch (e) {}
    try { const { data } = await sb.rpc('my_seller_listings'); if (data && data.is_seller === true) return true; } catch (e) {}
    return false;
  }
  async function gate() {
    if (!sb) { box.hidden = true; return; }
    const { data } = await sb.auth.getSession();
    box.hidden = !(data && data.session && await isSellerOrAdmin(data.session));
    if (!box.hidden && location.hash === '#scorecard') box.scrollIntoView({ block: 'start' });
  }

  function pick() { if (!busy) input.click(); }
  drop.addEventListener('click', pick);
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); if (!busy) drop.classList.add('over'); }));
  ['dragleave', 'dragend'].forEach(t => drop.addEventListener(t, () => drop.classList.remove('over')));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) score(f); });
  input.addEventListener('change', () => { const f = input.files && input.files[0]; input.value = ''; if (f) score(f); });
  out.addEventListener('click', e => { if (e.target.closest('[data-sc-again]')) { out.replaceChildren(); say(''); drop.hidden = false; drop.focus(); } });

  async function score(file) {
    if (busy) return;
    if (!/\.zip$/i.test(file.name)) { say('Please choose a .zip file (your bot zip).', true); return; }
    if (file.size > MAX) { say('That zip is ' + (file.size / 1048576).toFixed(1) + ' MB. The limit is 10 MB.', true); return; }
    const { data: sess } = await sb.auth.getSession();
    const tok = sess && sess.session && sess.session.access_token;
    if (!tok) { say('Please sign in again to use the Scorecard Tester.', true); return; }
    busy = true; drop.classList.add('busy'); drop.setAttribute('aria-busy', 'true'); out.replaceChildren();
    const load = el('div', 'sc-loading'); load.append(el('span', 'sc-spin'), el('span', null, 'Scoring ' + file.name + '… this takes a few seconds.'));
    out.append(load); say('');
    try {
      const fd = new FormData(); fd.append('file', file, file.name);
      const r = await fetch(BH.SB_URL + '/functions/v1/scorecard', { method: 'POST', headers: { apikey: BH.SB_KEY, Authorization: 'Bearer ' + tok }, body: fd });
      let j = {}; try { j = await r.json(); } catch (e) {}
      out.replaceChildren();
      if (r.status === 401) return say('Please sign in again to use the Scorecard Tester.', true);
      if (r.status === 403) { box.hidden = true; return say('The Scorecard Tester is for Sellers with an active paid Seller membership.', true); }
      if (r.status === 413) return say('That zip is too large. The limit is 10 MB.', true);
      if (r.status === 429) return say('You’ve scored a lot of zips in a short time. Please wait a few minutes and try again.', true);
      if (!r.ok || !j.verdict) throw new Error(j.error || 'error');
      render(j);
      drop.hidden = true;
    } catch (err) {
      out.replaceChildren();
      say('Couldn’t score that zip. Please try again, or email help@bothorde.com.', true);
    } finally { busy = false; drop.classList.remove('busy'); drop.removeAttribute('aria-busy'); }
  }

  const VERDICT = { PASS: ['PASS', 'ok'], NEEDS_REVIEW: ['NEEDS REVIEW', 'warn'], REJECTED: ['REJECTED', 'bad'], ERROR: ['ERROR', 'bad'] };
  function render(j) {
    const card = el('section', 'sc-card');
    const v = VERDICT[j.verdict] || VERDICT.ERROR;
    const s = j.scorecard;
    const head = el('header', 'sc-head');
    const id = el('div', 'sc-id');
    id.append(el('h4', 'sc-name', s ? s.name : (j.file && j.file.name) || 'Your zip'));
    const meta = [];
    if (s) { meta.push(s.version, s.kind, 'metrics ' + s.metrics_version); }
    if (j.file) meta.push(j.file.name);
    id.append(el('p', 'sc-meta fine', meta.filter(Boolean).join(' · ')));
    const chips = el('p', 'sc-chips');
    if (s) {
      chips.append(el('span', 'sc-rarity sc-r-' + String(s.rarity).toLowerCase().replace(/[^a-z]/g, ''), s.rarity));
      chips.append(el('span', 'sc-chip', 'Class: ' + s.class));
      chips.append(el('span', 'sc-chip' + (s.horde_ready ? ' sc-horde' : ''), s.badge));
    }
    chips.append(el('span', 'sc-verdict sc-' + v[1], v[0]));
    id.append(chips);
    head.append(id);
    if (s) {
      const ov = el('div', 'sc-overall');
      ov.append(el('span', 'sc-ov-num', Number(s.overall).toFixed(1)), el('span', 'sc-ov-of', '/ 100'), el('span', 'sc-ov-lab', 'Overall'));
      head.append(ov);
    }
    card.append(head);

    if (s) {
      const bars = el('div', 'sc-bars');
      bars.append(el('h5', null, 'Skills ranking'));
      for (const b of s.bars) {
        const row = el('div', 'sc-bar');
        const val = Math.max(0, Math.min(100, Number(b.score) || 0));
        row.append(el('span', 'sc-bar-lab', b.label));
        const track = el('span', 'sc-track'); const fill = el('span', 'sc-fill'); fill.style.width = val + '%'; track.append(fill);
        track.setAttribute('role', 'img'); track.setAttribute('aria-label', b.label + ' ' + val.toFixed(1) + ' out of 100');
        row.append(track, el('span', 'sc-bar-val', val.toFixed(1)));
        bars.append(row);
      }
      card.append(bars);
      card.append(el('p', 'fine sc-counts', s.skills_total + ' skills · ' + s.unique_skills + ' of its own · ' + s.trade_skills + ' trade skills'));
    }

    const st = el('div', 'sc-stage');
    st.append(el('h5', null, 'Safety and structure check'));
    const s1 = j.stage1 || {};
    const s1v = VERDICT[s1.status] || VERDICT.ERROR;
    const line = el('p', 'sc-s1'); line.append(el('span', 'sc-verdict sc-' + s1v[1], s1v[0]));
    if (s1.counts) line.append(el('span', 'fine', ' ' + s1.counts.block + ' blocking · ' + s1.counts.review + ' to review'));
    if (s1.art_check) line.append(el('span', 'fine', ' · art check ' + s1.art_check));
    st.append(line);
    const items = [];
    for (const q of s1.quick_reject || []) items.push({ sev: 'block', msg: q.message, file: q.file, line: null, fix: null });
    for (const f of s1.findings || []) items.push({ sev: f.severity, msg: f.message, file: f.file, line: f.line, fix: f.fix });
    if (items.length) {
      const ul = el('ul', 'sc-findings');
      for (const it of items) {
        const li = el('li', 'sc-f sc-f-' + (it.sev === 'block' ? 'block' : 'review'));
        li.append(el('span', 'sc-tag', it.sev === 'block' ? 'Blocker' : 'Review'), el('span', null, ' ' + it.msg));
        if (it.file) li.append(el('span', 'fine sc-where', ' ' + it.file + (it.line ? ':' + it.line : '')));
        if (it.fix) li.append(el('span', 'fine sc-fix', ' Fix: ' + it.fix));
        ul.append(li);
      }
      st.append(ul);
    } else st.append(el('p', 'fine', 'No blockers or review items found.'));
    if (s1.top_folder) st.append(el('p', 'fine', 'Your files sit inside one folder (' + s1.top_folder + '); they were scored as if at the top. Zip the folder’s contents instead.'));
    if ((s1.art_fixes || []).length) {
      st.append(el('p', 'sc-sub', 'Art to fix'));
      const ul = el('ul', 'sc-tips'); for (const a of s1.art_fixes) ul.append(el('li', null, a)); st.append(ul);
    }
    card.append(st);

    if (s) {
      const tips = el('div', 'sc-tipsbox');
      tips.append(el('h5', null, 'How to grow'));
      const flags = (s.review_flags || []).concat(s.notes || []);
      if (flags.length) { const ul = el('ul', 'sc-flags'); for (const f of flags) ul.append(el('li', null, f)); tips.append(ul); }
      const low = s.bars.slice().sort((a, b) => a.score - b.score).slice(0, 3);
      const ul = el('ul', 'sc-tips');
      for (const b of low) {
        const li = el('li'); li.append(el('b', null, b.label + ' (' + Number(b.score).toFixed(1) + '): '), el('span', null, b.tip));
        if (b.focus) li.append(el('span', 'fine', ' Start with: ' + b.focus + '.'));
        ul.append(li);
      }
      tips.append(ul);
      card.append(tips);
    }
    card.append(el('p', 'fine sc-notice', (j.notice || '') + ' A high score is not approval; every bot is reviewed by BotHorde before it can be listed. Your zip was scored and not kept.'));
    const again = el('button', 'btn small pink', 'Test another zip'); again.type = 'button'; again.setAttribute('data-sc-again', '');
    const p = el('p', 'sc-again'); p.append(again); card.append(p);
    out.append(card);
    card.setAttribute('tabindex', '-1'); card.focus({ preventScroll: true }); card.scrollIntoView({ block: 'nearest' });
  }

  if (sb) sb.auth.onAuthStateChange(() => gate());
  gate();
})();
