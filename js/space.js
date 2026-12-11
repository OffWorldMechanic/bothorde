/* BotHorde animated space background (Art, Dec 10 2026). One fixed <canvas> behind the whole site:
   a static starfield, galactic band and faint orbit rings are painted once to an offscreen layer,
   then each frame blits that and draws our solar system: the Sun at the focus, Mercury to Neptune
   (Saturn with its rings) racing along tilted orbits with long glowing comet trails, plus extra
   comet streaks for density. Loops forever. Phones: 30 fps, 1x pixels, fewer trails and stars.
   Paused while the tab is hidden; reduced-motion users get one still frame. */
(function () {
  if (window.__bhSpace) return; window.__bhSpace = 1;
  const d = document, M = Math, TAU = M.PI * 2;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width:760px), (pointer:coarse)').matches;
  const dprRaw = window.devicePixelRatio || 1;
  const low = phone || dprRaw > 2 || (navigator.hardwareConcurrency || 8) <= 4;
  const DPR = low ? .75 : M.min(1.5, dprRaw);   // phones: draw at 3/4 size, the glow upscales cleanly
  const FPS = low ? 30 : 60;
  const cv = d.createElement('canvas');
  cv.className = 'bh-space'; cv.setAttribute('aria-hidden', 'true');
  const ctx = cv.getContext('2d', { alpha: false });
  if (!ctx) return;
  d.documentElement.classList.add('bh-space-on');
  const put = () => { d.body.insertBefore(cv, d.body.firstChild); };
  if (d.body) put(); else d.addEventListener('DOMContentLoaded', put);

  let W = 0, H = 0, stat = null, sun = { x: 0, y: 0 }, orbits = [], rot = 0, scale = 1;
  const COL = ['#b68cff', '#ff4fd8', '#ff8fc8', '#5aa8ff', '#ffffff', '#c86bff', '#7fd0ff', '#ff6fa0'];
  /* name, orbit radius (1 = Neptune), period seconds, size px, color, trail length (radians) */
  const PLANETS = [
    ['Mercury', .085, 9, 2.2, '#d8d0c8', 1.6],
    ['Venus', .13, 14, 3.2, '#ffd9a0', 1.4],
    ['Earth', .18, 19, 3.4, '#6fb6ff', 1.3],
    ['Mars', .24, 26, 2.8, '#ff7a55', 1.2],
    ['Jupiter', .40, 46, 6.0, '#f2c89a', 1.0],
    ['Saturn', .56, 64, 5.0, '#f4dc9c', .95, 1],
    ['Uranus', .76, 88, 4.0, '#9ff0ff', .85],
    ['Neptune', .98, 112, 4.0, '#5c7dff', .8]
  ];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function sprite(r, col) {
    const s = d.createElement('canvas'), n = M.ceil(r * 6 * DPR) * 2; s.width = s.height = n;
    const g = s.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    gr.addColorStop(0, '#fff'); gr.addColorStop(.12, col); gr.addColorStop(.35, col + '55'); gr.addColorStop(1, col + '00');
    g.fillStyle = gr; g.fillRect(0, 0, n, n); return s;
  }

  function layout() {
    const w = M.max(320, innerWidth), h = M.max(innerHeight, (screen && screen.height) || 0, 480);
    if (w === W && stat && M.abs(h - H) < 140) return;   // phones: address-bar show/hide must not rebuild
    W = w; H = h; cv.width = M.round(W * DPR); cv.height = M.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    seed = 7;
    sun = { x: W * (W > 900 ? .70 : .78), y: H * .30 };
    scale = M.hypot(W, H) * .95;          // Neptune's orbit runs well off screen, like the reference sweep
    rot = -0.42;                           // orbit plane tilted diagonally across the frame
    orbits = [];
    PLANETS.forEach((p, i) => orbits.push({ a: p[1] * scale, tilt: .30, w: TAU / p[2], ph: rnd() * TAU, size: p[3], col: p[4], trail: p[5], ring: !!p[6], planet: 1, tc: COL[i % COL.length] }));
    const extra = low ? 9 : 30;          // extra comet trails for the dense "dozens of trails" look
    for (let i = 0; i < extra; i++) {
      const a = (.12 + rnd() * .95) * scale;
      orbits.push({ a, tilt: .18 + rnd() * .3, rotOff: (rnd() - .5) * .5, w: (TAU / (20 + rnd() * 90)) * (rnd() < .2 ? -1 : 1), ph: rnd() * TAU, size: 1 + rnd() * 1.4, col: '#ffffff', trail: .6 + rnd() * 1.2, tc: COL[(rnd() * COL.length) | 0] });
    }
    orbits.forEach(o => { o.sp = sprite(o.planet ? o.size : o.size * .9, o.planet ? o.col : o.tc); o.R = rot + (o.rotOff || 0); o.cR = M.cos(o.R); o.sR = M.sin(o.R); });
    buildStatic();
  }

  /* screen position of an orbit at angle t: circle squashed by tilt (perspective), rotated, around the Sun */
  function pos(o, t) {
    const x = M.cos(t) * o.a, y = M.sin(t) * o.a * o.tilt;
    return [sun.x + x * o.cR - y * o.sR, sun.y + x * o.sR + y * o.cR, M.sin(t)];
  }

  function buildStatic() {
    stat = d.createElement('canvas'); stat.width = cv.width; stat.height = cv.height;
    const g = stat.getContext('2d'); g.scale(DPR, DPR);
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#05030d'); bg.addColorStop(.5, '#0a0618'); bg.addColorStop(1, '#040209');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    /* hazy galactic band, diagonal */
    g.save(); g.translate(W / 2, H / 2); g.rotate(-0.55); g.scale(1, .22);
    const R = M.hypot(W, H) * .6;
    const band = g.createRadialGradient(0, 0, 0, 0, 0, R);
    band.addColorStop(0, 'rgba(170,120,235,.36)'); band.addColorStop(.35, 'rgba(120,75,185,.2)'); band.addColorStop(.7, 'rgba(60,40,110,.07)'); band.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = band; g.fillRect(-R, -R, R * 2, R * 2); g.restore();
    /* dust specks along the band */
    const nStars = low ? 380 : 900;
    for (let i = 0; i < nStars; i++) {
      const inBand = rnd() < .45;
      let x, y;
      if (inBand) { const u = (rnd() - .5) * M.hypot(W, H), v = (rnd() + rnd() + rnd() - 1.5) * H * .12; x = W / 2 + u * M.cos(-0.55) - v * M.sin(-0.55); y = H / 2 + u * M.sin(-0.55) + v * M.cos(-0.55); }
      else { x = rnd() * W; y = rnd() * H; }
      const r = rnd() < .04 ? 1.3 : (.35 + rnd() * .6), a = .25 + rnd() * .7;
      g.fillStyle = rnd() < .15 ? `rgba(255,220,190,${a})` : rnd() < .3 ? `rgba(190,210,255,${a})` : `rgba(255,255,255,${a})`;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    /* faint full orbit rings */
    g.lineWidth = 1;
    orbits.forEach(o => {
      g.strokeStyle = o.planet ? 'rgba(200,170,255,.10)' : 'rgba(200,170,255,.045)';
      g.beginPath(); g.ellipse(sun.x, sun.y, o.a, o.a * o.tilt, o.R, 0, TAU); g.stroke();
    });
    /* white and amber ring markers on some orbits */
    for (let i = 0; i < (low ? 8 : 16); i++) {
      const o = orbits[(rnd() * orbits.length) | 0], p = pos(o, rnd() * TAU);
      g.strokeStyle = rnd() < .5 ? 'rgba(255,190,90,.75)' : 'rgba(255,255,255,.7)'; g.lineWidth = 1.2;
      g.beginPath(); g.arc(p[0], p[1], 3 + rnd() * 2.5, 0, TAU); g.stroke();
    }
    /* the Sun */
    const sg = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, 90);
    sg.addColorStop(0, 'rgba(255,250,230,1)'); sg.addColorStop(.08, 'rgba(255,214,120,.95)'); sg.addColorStop(.25, 'rgba(255,140,60,.35)'); sg.addColorStop(.6, 'rgba(255,80,120,.08)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sg; g.fillRect(sun.x - 90, sun.y - 90, 180, 180);
  }

  const SEG = low ? 7 : 14;
  function frame(now) {
    const t = now / 1000;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(stat, 0, 0);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let k = 0; k < orbits.length; k++) {
      const o = orbits[k], th = o.ph + o.w * t, dir = o.w > 0 ? -1 : 1, len = o.trail, wid = o.planet ? o.size * 1.15 : o.size * .95;
      /* trail: SEG chunks fading from the head backwards */
      let prev = pos(o, th);
      for (let s = 1; s <= SEG; s++) {
        const p = pos(o, th + dir * len * s / SEG), f = 1 - (s - 1) / SEG;
        ctx.strokeStyle = o.tc; ctx.globalAlpha = (o.planet ? .75 : .5) * f * f;
        ctx.lineWidth = M.max(.6, wid * (.35 + .65 * f));
        ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
        prev = p;
      }
      const h = pos(o, th), z = .75 + .35 * (h[2] + 1) / 2, sz = (o.planet ? o.size : o.size * .9) * 6 * z;
      ctx.globalAlpha = 1;
      ctx.drawImage(o.sp, h[0] - sz, h[1] - sz, sz * 2, sz * 2);
      if (o.ring) {
        ctx.strokeStyle = 'rgba(244,220,156,.85)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(h[0], h[1], o.size * 2.6 * z, o.size * .9 * z, -0.35, 0, TAU); ctx.stroke();
      }
    }
    /* a few twinkles */
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  let raf = 0, last = 0;
  const step = 1000 / FPS - 1;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < step) return;
    last = now; frame(now);
  }
  function start() {
    cancelAnimationFrame(raf); raf = 0;
    layout();
    if (reduce.matches) { frame(60000); return; }   // still frame
    if (!d.hidden) raf = requestAnimationFrame(loop);
  }
  d.addEventListener('visibilitychange', () => { if (d.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) start(); });
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const w = W; layout(); if (reduce.matches || w !== W) frame(performance.now()); }, 150); });
  if (reduce.addEventListener) reduce.addEventListener('change', start);
  window.BH_SPACE = { fps: FPS, low: low, orbits: () => orbits.length };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();
