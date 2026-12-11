/* BotHorde cryptex wheels (Art, Dec 10 2026). Each wheel's flat floor becomes a brushed-brass cryptex drum:
   an ornate top end cap (scrollwork, engraved rings, BotHorde medallion) and a rim of lettered rings with
   bevelled lips over a scrollwork base band. Drawn on one small 2D canvas per wheel, only when the ring
   turns (ring.js calls BH.drum from its render), capped at 30 fps on phones. Textures are painted once.
   Purely visual: pointer-events none, the bots, their order and tap-to-open are untouched. */
(function () {
  if (!window.BH) return;
  const M = Math, TAU = M.PI * 2, d = document;
  const lite = matchMedia('(max-width:760px), (pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
  const DPR = M.min(window.devicePixelRatio || 1, lite ? 1.25 : 2);
  const MIN_DT = lite ? 33 : 15;
  const state = new WeakMap();
  const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  d.documentElement.classList.add('bh-cx');

  function brushed(g, w, h, seed, a) {
    let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < h * 1.5; i++) { g.fillStyle = r() < .5 ? `rgba(255,240,200,${a * r()})` : `rgba(40,20,5,${a * r()})`; g.fillRect(0, r() * h, w, .6 + r()); }
  }
  /* top end cap: square texture, drawn rotated and squashed into the floor ellipse */
  function capTex(n) {
    const c = d.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), R = n / 2;
    g.translate(R, R);
    const disc = (r, fill) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = fill; g.fill(); };
    const rg = (r0, r1, stops) => { const x = g.createRadialGradient(0, 0, r0, 0, 0, r1); stops.forEach(s => x.addColorStop(s[0], s[1])); return x; };
    disc(R, rg(R * .86, R, [[0, '#6b4518'], [.5, '#e9c27a'], [1, '#5a3a14']]));            // bevelled outer lip
    disc(R * .9, '#8a5f28');
    disc(R * .88, rg(0, R * .88, [[0, '#c9974c'], [.7, '#a87635'], [1, '#7a5222']]));
    /* lettered ring */
    g.save(); g.font = `700 ${M.round(R * .085)}px Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 26; i++) { g.save(); g.rotate(i / 26 * TAU); g.fillStyle = 'rgba(255,236,190,.55)'; g.fillText(LET[i], 0, -R * .79 + 1); g.fillStyle = '#3a2408'; g.fillText(LET[i], 0, -R * .79); g.restore(); }
    g.restore();
    const groove = (r, w) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.lineWidth = w; g.strokeStyle = '#3a2408'; g.stroke(); g.beginPath(); g.arc(0, 0, r + w, 0, TAU); g.lineWidth = w * .6; g.strokeStyle = 'rgba(255,230,170,.45)'; g.stroke(); };
    groove(R * .86, R * .012); groove(R * .72, R * .012); groove(R * .46, R * .01);
    /* scrollwork band between .48 and .70: repeating engraved spirals and leaves */
    g.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      g.save(); g.rotate(i / 18 * TAU);
      const y = -R * .59, s = R * .1;
      for (const [col, off, lw] of [['rgba(255,232,180,.5)', 1.2, R * .012], ['#3b2509', 0, R * .014]]) {
        g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
        for (let k = 0; k <= 30; k++) { const t = k / 30 * TAU * 1.25, rr = s * (1 - k / 34); g.lineTo(M.cos(t) * rr * .9 - s * .35, y + M.sin(t) * rr * .6 + off); }
        g.stroke();
        g.beginPath(); g.moveTo(-s * .35 + s * .9, y + off); g.quadraticCurveTo(s * 1.1, y - s * .7 + off, s * 1.9, y - s * .1 + off); g.stroke();
      }
      g.restore();
    }
    /* centre medallion */
    disc(R * .44, rg(0, R * .44, [[0, '#d9aa5c'], [.8, '#b07a35'], [1, '#6d4818']]));
    brushed(g, 0, 0, 1, 0);
    g.save(); g.font = `700 ${M.round(R * .17)}px Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,238,190,.5)'; g.fillText('BotHorde', 0, 2); g.fillStyle = '#3a2408'; g.fillText('BotHorde', 0, 0); g.restore();
    /* radial brushing */
    g.globalCompositeOperation = 'soft-light';
    for (let i = 0; i < 260; i++) { const r = R * (.05 + .93 * ((i * 0.618) % 1)); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.lineWidth = 1; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.18)'; g.stroke(); }
    return c;
  }
  /* rim: one strip per band, 2pi*a long; bands rotate at their own rates like cryptex rings */
  const BANDS = [[0, .12, 0, 'lip'], [.12, .40, 1, 'let'], [.40, .46, 0, 'sep'], [.46, .74, -.65, 'let'], [.74, 1, .35, 'scroll']];
  function rimTex(w, h) {
    const c = d.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    BANDS.forEach((b, bi) => {
      const y0 = M.round(b[0] * h), y1 = M.round(b[1] * h), bh = y1 - y0;
      const lg = g.createLinearGradient(0, y0, 0, y1);
      if (b[3] === 'lip' || b[3] === 'sep') { lg.addColorStop(0, '#fff0b8'); lg.addColorStop(.5, '#c8913f'); lg.addColorStop(1, '#4a2e0e'); }
      else if (b[3] === 'let') { lg.addColorStop(0, '#8c5b22'); lg.addColorStop(.18, '#d9a650'); lg.addColorStop(.6, '#a36f2c'); lg.addColorStop(1, '#4f3210'); }
      else { lg.addColorStop(0, '#6e4517'); lg.addColorStop(.3, '#b98540'); lg.addColorStop(1, '#3c250b'); }
      g.fillStyle = lg; g.fillRect(0, y0, w, bh);
      g.save(); g.beginPath(); g.rect(0, y0, w, bh); g.clip(); g.translate(0, y0); brushed(g, w, bh, 11 + bi, .22); g.restore();
      if (b[3] === 'let') {
        const n = 26 * M.max(1, M.round(w / (bh * 26 * 1.1))), cw = w / n;
        g.font = `700 ${M.round(bh * .62)}px Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let i = 0; i < n; i++) {
          const x = (i + .5) * cw, ym = y0 + bh / 2;
          g.fillStyle = 'rgba(255,236,190,.45)'; g.fillText(LET[(i + bi * 7) % 26], x, ym + 1);
          g.fillStyle = '#2e1c06'; g.fillText(LET[(i + bi * 7) % 26], x, ym);
          g.fillStyle = 'rgba(40,22,5,.6)'; g.fillRect(i * cw, y0 + bh * .1, 1, bh * .8);
        }
      } else if (b[3] === 'scroll') {
        const n = M.max(8, M.round(w / (bh * 2.2))), cw = w / n; g.lineCap = 'round';
        for (let i = 0; i < n; i++) {
          for (const [col, off] of [['rgba(255,232,180,.5)', 1], ['#341f07', 0]]) {
            g.strokeStyle = col; g.lineWidth = M.max(1, bh * .09); g.beginPath();
            const cx = i * cw + cw * .3, cy = y0 + bh * .5 + off;
            for (let k = 0; k <= 24; k++) { const t = k / 24 * TAU * 1.2, rr = bh * .32 * (1 - k / 28); g.lineTo(cx + M.cos(t) * rr, cy + M.sin(t) * rr); }
            g.quadraticCurveTo(cx + cw * .5, cy - bh * .4, cx + cw, cy); g.stroke();
          }
        }
      }
    });
    return c;
  }

  function setup(stage) {
    const floor = stage.querySelector('.floor'); if (!floor) return null;
    const cv = d.createElement('canvas'); cv.className = 'bh-drum'; cv.setAttribute('aria-hidden', 'true');
    stage.insertBefore(cv, stage.querySelector('.ring3d'));
    const st = { cv, g: cv.getContext('2d'), floor, last: 0, t: 0, angle: 0, ok: false };
    if ('ResizeObserver' in window) new ResizeObserver(() => { st.ok = false; draw(st); }).observe(stage);
    state.set(stage, st); return st;
  }
  function measure(st) {
    const s = st.cv.parentElement.getBoundingClientRect(), f = st.floor.getBoundingClientRect();
    if (!f.width) return false;
    const a = f.width / 2, b = f.height / 2, rh = M.max(14, M.min(34, a * .075)), pad = 4;
    st.a = a; st.b = b; st.rh = rh; st.pad = pad;
    st.ox = f.left - s.left - pad; st.oy = f.top - s.top - pad;
    st.W = f.width + pad * 2; st.H = f.height + rh + pad * 2;
    /* phones: the drum is wider than the screen, so the canvas only covers the part inside the stage */
    const vl = M.max(st.ox, -8), vr = M.min(st.ox + st.W, s.width + 8);
    st.cut = vl - st.ox; st.CW = M.max(1, vr - vl);
    const cv = st.cv; cv.width = M.round(st.CW * DPR); cv.height = M.round(st.H * DPR);
    cv.style.cssText = `left:${vl}px;top:${st.oy}px;width:${st.CW}px;height:${st.H}px`;
    st.cap = capTex(M.min(1024, M.round(a * 2 * DPR)));
    st.rimW = M.min(4096, M.round(TAU * a * DPR * .6)); st.rim = rimTex(st.rimW, M.round(rh * DPR));
    st.ok = true; return true;
  }
  function draw(st) {
    if (!st.ok && !measure(st)) return;
    const g = st.g, a = st.a, b = st.b, rh = st.rh, cx = st.pad + a, cy = st.pad + b, ang = st.angle * M.PI / 180;
    g.setTransform(DPR, 0, 0, DPR, -st.cut * DPR, 0); g.clearRect(st.cut, 0, st.CW, st.H);
    /* rim: vertical slices of each band, foreshortened toward the edges */
    const N = lite ? 26 : 56, rim = st.rim, RW = st.rimW, RH = rim.height;
    for (let j = 0; j < N; j++) {
      const t0 = -M.PI / 2 + M.PI * j / N, t1 = -M.PI / 2 + M.PI * (j + 1) / N;   // even in angle: fine slices at the curved edges
      const x0 = a * M.sin(t0), x1 = a * M.sin(t1);
      if (cx + x1 < st.cut || cx + x0 > st.cut + st.CW) continue;
      const yTop = cy + b * M.cos((t0 + t1) / 2);
      for (let k = 0; k < BANDS.length; k++) {
        const bd = BANDS[k]; if (!bd[2]) continue;   // still bands are drawn as bevel strokes below
        const sy = bd[0] * RH, sh = (bd[1] - bd[0]) * RH;
        let u = ((t0 - ang * bd[2]) / TAU) % 1; if (u < 0) u += 1;
        const sw = M.max(1, (t1 - t0) / TAU * RW);
        let sx = u * RW; if (sx + sw > RW) sx = RW - sw;
        g.drawImage(rim, sx, sy, sw, sh, cx + x0 - .4, yTop + bd[0] * rh, x1 - x0 + .8, (bd[1] - bd[0]) * rh + .5);
      }
    }
    BANDS.forEach(bd => {
      if (bd[2]) return;
      const h = (bd[1] - bd[0]) * rh, ym = cy + (bd[0] + bd[1]) / 2 * rh;
      g.beginPath(); g.ellipse(cx, ym, a, b, 0, 0, M.PI); g.lineWidth = h; g.strokeStyle = '#b07c38'; g.stroke();
      g.beginPath(); g.ellipse(cx, ym - h * .3, a, b, 0, 0, M.PI); g.lineWidth = M.max(.8, h * .3); g.strokeStyle = 'rgba(255,240,190,.8)'; g.stroke();
      g.beginPath(); g.ellipse(cx, ym + h * .4, a, b, 0, 0, M.PI); g.lineWidth = M.max(.6, h * .2); g.strokeStyle = 'rgba(50,28,6,.85)'; g.stroke();
    });
    /* cylinder lighting on the rim */
    g.save(); g.beginPath(); g.ellipse(cx, cy, a, b, 0, 0, M.PI); g.lineTo(cx - a, cy + rh); g.ellipse(cx, cy + rh, a, b, 0, M.PI, 0, true); g.closePath();
    const lg = g.createLinearGradient(cx - a, 0, cx + a, 0);
    lg.addColorStop(0, 'rgba(0,0,0,.78)'); lg.addColorStop(.18, 'rgba(0,0,0,.2)'); lg.addColorStop(.36, 'rgba(255,236,190,.22)'); lg.addColorStop(.46, 'rgba(255,255,255,.05)'); lg.addColorStop(.75, 'rgba(0,0,0,.25)'); lg.addColorStop(1, 'rgba(0,0,0,.82)');
    g.fillStyle = lg; g.fill(); g.restore();
    /* top end cap */
    g.save(); g.translate(cx, cy); g.scale(1, b / a); g.rotate(-ang);
    g.drawImage(st.cap, -a, -a, a * 2, a * 2); g.restore();
    g.save(); g.beginPath(); g.ellipse(cx, cy, a, b, 0, 0, TAU);
    const cl = g.createLinearGradient(cx - a, cy - b, cx + a * .6, cy + b);
    cl.addColorStop(0, 'rgba(255,240,200,.18)'); cl.addColorStop(.4, 'rgba(20,10,30,.22)'); cl.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = cl; g.fill();
    g.lineWidth = 1.2; g.strokeStyle = 'rgba(255,236,180,.75)'; g.stroke(); g.restore();
    /* contact shadow under the drum */
    g.save(); g.globalCompositeOperation = 'destination-over'; g.beginPath(); g.ellipse(cx, cy + rh + 1, a * .98, b * .9, 0, 0, M.PI); g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.45)'; g.stroke(); g.restore();
  }
  BH.drum = function (stage, angle) {
    let st = state.get(stage); if (st === undefined) st = setup(stage) || null, st || state.set(stage, null);
    if (!st) return;
    st.angle = angle;
    const now = performance.now(), fast = M.abs(angle - (st.pa || 0)) > 1.2; st.pa = angle;
    if (now - st.last < (fast ? MIN_DT : MIN_DT * 2)) { if (!st.t) st.t = setTimeout(() => { st.t = 0; st.last = performance.now(); draw(st); }, MIN_DT); return; }
    st.last = now; draw(st);
  };
  /* loaded with defer: wheels built before this file ran get their drum now (still wheels never call render again) */
  const late = () => d.querySelectorAll('.stage').forEach(s => { if (!state.has(s) && s.querySelector('.floor')) BH.drum(s, 0); });
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', late); else late();
})();
