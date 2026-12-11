/* BotHorde animated space background (Art, Dec 10 2026). Ken's own galaxy image (cleaned of text and app UI, see assets/space-*.webp)
   is the background, fixed behind every page on ONE canvas. It is animated in place and the image stays dominant:
   slow drift + zoom, real twinkling at the image's own bright stars, light pulses sweeping along the glowing trails,
   our solar system (Mercury to Neptune, Saturn with rings) as small glowing bodies sliding along the image's trail paths,
   and a few parallax dust motes. Every motion is periodic, so it loops forever.
   Phones: portrait 600px WebP, 0.75x canvas, 30 fps, fewer stars. Paused when the tab is hidden; reduced motion = still image. */
(function () {
  if (window.__bhSpace) return; window.__bhSpace = 1;
  const d = document, M = Math, TAU = M.PI * 2;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width:760px), (pointer:coarse)').matches;
  const dprRaw = window.devicePixelRatio || 1;
  const low = phone || dprRaw > 2 || (navigator.hardwareConcurrency || 8) <= 4;
  const DPR = low ? .75 : M.min(1.25, dprRaw);
  const FPS = low ? 30 : 60;
  const V = (d.currentScript && /v=(\d+)/.exec(d.currentScript.src) || [0, ''])[1];
  const cv = d.createElement('canvas'); cv.className = 'bh-space'; cv.setAttribute('aria-hidden', 'true');
  const ctx = cv.getContext('2d', { alpha: false });
  if (!ctx) return;
  d.documentElement.classList.add('bh-space-on');
  const put = () => { d.body.insertBefore(cv, d.body.firstChild); };
  if (d.body) put(); else d.addEventListener('DOMContentLoaded', put);

  /* trail paths and bright-star points in the portrait image's own normalised coordinates */
  const PATHS = {"a":[[0.0003,0.5708],[0.0258,0.5772],[0.0518,0.583],[0.0784,0.5879],[0.1067,0.5903],[0.1366,0.5903],[0.1708,0.5925],[0.1966,0.598],[0.2212,0.6051],[0.2453,0.613],[0.2694,0.6209],[0.2934,0.6287],[0.3224,0.6379],[0.3466,0.6454],[0.371,0.6528],[0.3955,0.66],[0.4203,0.6671],[0.4454,0.674],[0.4759,0.6818],[0.5015,0.6881],[0.5272,0.6945],[0.5529,0.7008],[0.5787,0.707],[0.6098,0.7139]],"b":[[-0.0027,0.7794],[0.0236,0.7909],[0.0497,0.8027],[0.076,0.8143],[0.1026,0.8255],[0.1295,0.8364],[0.162,0.8493],[0.1893,0.8598],[0.2168,0.8699],[0.2447,0.8796],[0.2727,0.889],[0.3008,0.8981],[0.3347,0.9089],[0.3631,0.9178],[0.3915,0.9265],[0.4202,0.9349],[0.4491,0.9431],[0.4782,0.9511],[0.5134,0.9602],[0.5431,0.9673],[0.573,0.9741],[0.6029,0.981],[0.6327,0.988],[0.6679,0.997]],"c":[[-0.0073,0.7154],[0.0364,0.7247],[0.0789,0.7354],[0.1204,0.7476],[0.1616,0.7603],[0.2028,0.7733],[0.2532,0.7871],[0.2963,0.7961],[0.3395,0.8045],[0.3812,0.8158],[0.4212,0.8299],[0.4618,0.8426],[0.5127,0.8536],[0.5552,0.8629],[0.5966,0.8742],[0.6374,0.8864],[0.6786,0.8982],[0.7205,0.9088],[0.7717,0.9204],[0.8147,0.9297],[0.8578,0.9389],[0.901,0.948],[0.9441,0.9572],[0.9957,0.9684]],"d":[[0.309,0.3071],[0.3343,0.3203],[0.3608,0.3306],[0.3877,0.3387],[0.4145,0.346],[0.4414,0.353],[0.4734,0.3633],[0.5017,0.3704],[0.532,0.3734],[0.5622,0.3776],[0.5915,0.3862],[0.6209,0.3949],[0.6572,0.4012],[0.6883,0.4041],[0.7193,0.4074],[0.7498,0.4119],[0.7805,0.4161],[0.8116,0.419],[0.8477,0.4244],[0.8763,0.4317],[0.9051,0.4386],[0.9337,0.4463],[0.9622,0.4578],[0.9985,0.4715]],"e":[[-0.017,0.4071],[0.008,0.4185],[0.0343,0.4293],[0.0622,0.4389],[0.0904,0.4481],[0.1159,0.459],[0.1407,0.4771],[0.1592,0.4952],[0.1805,0.5117],[0.2069,0.5235],[0.2361,0.5315],[0.2652,0.5392],[0.301,0.5461],[0.3342,0.5435],[0.3687,0.5372],[0.4002,0.5373],[0.4284,0.5445],[0.456,0.553],[0.4901,0.561],[0.5193,0.5657],[0.5492,0.5686],[0.5793,0.571],[0.608,0.5765],[0.641,0.5874]],"f":[[0.1102,0.4869],[0.142,0.5015],[0.1744,0.5154],[0.2074,0.5287],[0.2412,0.5414],[0.2757,0.5535],[0.3184,0.5667],[0.3548,0.5767],[0.3921,0.5854],[0.4307,0.5917],[0.4698,0.5967],[0.5079,0.6046],[0.5523,0.6183],[0.5899,0.6285],[0.6284,0.6361],[0.6681,0.64],[0.7082,0.642],[0.7479,0.6455],[0.795,0.6511],[0.8342,0.6557],[0.8735,0.6603],[0.9128,0.6652],[0.9523,0.6699],[0.9999,0.6746]]};
  const STARS = [[0.1397,0.3745,24],[0.1409,0.3745,24],[0.2286,0.4722,24],[0.6339,0.6476,23],[0.8626,0.1945,23],[0.8568,0.2357,23],[0.858,0.2357,23],[0.0012,0.4088,23],[0.7356,0.27,23],[0.7298,0.2326,23],[0.7956,0.6125,23],[0.9769,0.3249,23],[0.7564,0.1571,23],[0.0982,0.1876,23],[0.3406,0.582,22],[0.1178,0.1831,22],[0.1351,0.3059,22],[0.5173,0.5584,22],[0.0901,0.1937,22],[0.3591,0.2227,22],[0.0069,0.415,22],[0.4573,0.4241,22],[0.9838,0.1998,22],[0.9838,0.2006,22],[0.3002,0.3105,22],[0.1189,0.4905,22],[0.3002,0.3028,22],[0.5982,0.0969,22],[0.5982,0.0976,22],[0.6928,0.1655,22],[0.7656,0.238,22],[0.3129,0.3105,22],[0.5866,0.5576,22],[0.0751,0.2029,21],[0.0647,0.2044,21],[0.2806,0.3814,21],[0.2818,0.3814,21],[0.4018,0.3982,21],[0.1386,0.1793,21],[0.0127,0.4211,21],[0.3233,0.1854,21],[0.9134,0.2227,21],[0.9307,0.2372,21],[0.7587,0.2555,21],[0.4527,0.4294,21],[0.4711,0.1869,21],[0.3464,0.1876,21],[0.0,0.2174,21],[0.6975,0.2342,21],[0.7483,0.2456,21],[0.3718,0.3913,21],[0.5543,0.1815,21],[0.0439,0.2227,21],[0.6617,0.2464,21],[0.9088,0.2853,21],[0.1467,0.177,20],[0.7448,0.27,20],[0.0266,0.4325,20],[0.6097,0.7117,20],[0.8684,0.2189,20],[0.8072,0.225,20],[0.7564,0.2449,20],[0.1339,0.2639,20],[0.5808,0.2693,20],[0.1709,0.4775,20],[0.3868,0.1739,20],[0.7714,0.222,20],[0.1605,0.4882,20],[0.7171,0.0145,20],[0.7667,0.1251,20],[0.3164,0.1861,20],[0.3176,0.1861,20],[0.7644,0.2227,20],[0.7598,0.2311,20],[0.1236,0.4615,20],[0.7171,0.2571,20],[0.7171,0.2578,20],[0.4145,0.4012,20],[0.4734,0.4241,20],[0.1305,0.2876,20],[0.2575,0.2891,20],[0.9053,0.2029,20],[0.1975,0.2151,20],[0.1986,0.2151,20],[0.2275,0.2159,20],[0.2263,0.2166,20],[0.343,0.2227,20],[0.1536,0.4195,20],[0.0173,0.4256,20],[0.0185,0.4264,20],[0.552,0.4844,20],[0.3753,0.1762,20],[0.7506,0.2784,20],[0.5404,0.3593,20],[0.6351,0.3966,20],[0.1617,0.5088,20],[0.7702,0.2265,20],[0.7702,0.2273,20],[0.1028,0.4371,20],[0.142,0.5011,20],[0.1432,0.5011,20],[0.1559,0.1747,20],[0.4273,0.405,20],[0.0335,0.4127,20],[0.1316,0.4958,20],[0.5139,0.177,19],[0.5012,0.1808,19],[0.2841,0.1937,19],[0.9769,0.1983,19],[0.0335,0.2052,19],[0.2367,0.2059,19],[0.0462,0.2151,19],[0.7875,0.2403,19],[0.3176,0.2654,19],[0.3418,0.27,19],[0.6559,0.5873,19],[0.6443,0.595,19],[0.082,0.1998,19],[0.2309,0.2121,19],[0.8949,0.376,19],[0.6732,0.9497,19],[0.2621,0.1892,19],[0.2425,0.5172,19],[0.2436,0.5172,19],[0.7656,0.1556,19],[0.6085,0.283,19],[0.6085,0.2838,19],[0.9942,0.2906,19],[0.067,0.4622,19],[0.94,0.0397,19],[0.2818,0.1846,19],[0.9988,0.2616,19],[0.1062,0.1892,19],[0.6778,0.2037,19],[0.0543,0.2105,19],[0.2159,0.2128,19],[0.7067,0.2296,19],[0.9988,0.3684,19],[0.1778,0.5156,19],[0.2852,0.5172,19],[0.2864,0.5172,19],[0.7298,0.1602,19],[0.3487,0.1808,19],[0.1605,0.1876,19],[0.1594,0.1884,19],[0.3072,0.1892,19],[0.0416,0.2082,19],[0.8707,0.2082,19],[0.754,0.2243,19],[0.0081,0.2372,19],[0.5935,0.2792,19],[0.9873,0.3562,19],[0.6882,0.9565,19],[0.9238,0.1998,19],[0.8568,0.2067,19],[0.8603,0.2151,19],[0.0242,0.2281,19],[0.1432,0.4462,19],[0.1894,0.4844,19],[0.3291,0.5088,19],[0.7945,0.2075,19],[0.7956,0.2075,19],[0.3684,0.2143,19],[0.3025,0.2616,19],[0.7344,0.2624,19],[0.4527,0.415,19],[0.1848,0.5187,19],[0.9099,0.1495,19],[0.7691,0.2319,19],[0.7702,0.2319,19],[0.7691,0.2326,19],[0.7206,0.2479,19],[0.1316,0.2944,19],[0.5358,0.3707,19],[0.373,0.4813,19],[0.5831,0.566,19],[0.2148,0.2059,18],[0.9769,0.2693,18],[0.276,0.2967,18],[0.0346,0.4401,18],[0.082,0.4714,18],[0.0924,0.1815,18],[0.7159,0.2365,18],[0.3199,0.2769,18],[0.3326,0.296,18],[0.3649,0.3898,18],[0.0346,0.4264,18],[0.254,0.5179,18],[0.3961,0.1724,18],[0.3337,0.193,18],[0.2252,0.2098,18],[0.0208,0.2113,18],[0.6998,0.222,18],[0.0104,0.2227,18],[0.5462,0.2639,18],[0.1293,0.2769,18],[0.9677,0.2799,18],[0.9688,0.2799,18],[0.2737,0.3814,18],[0.0993,0.4805,18],[0.2852,0.524,18],[0.5497,0.8185,18],[0.5497,0.8192,18],[0.0577,0.1983,18],[0.0173,0.2006,18],[0.045,0.2006,18],[0.403,0.2052,18],[0.6848,0.2151,18],[0.6848,0.2159,18],[0.7979,0.2212,18],[0.7806,0.2243,18],[0.7806,0.225,18],[0.7818,0.225,18],[0.6432,0.3951,18],[0.1744,0.5011,18],[0.4827,0.5614,18],[0.8707,0.1548,18],[0.8718,0.1548,18],[0.5727,0.1754,18],[0.1628,0.1823,18],[0.3614,0.1892,18],[0.3649,0.1892,18],[0.2956,0.2082,18],[0.8938,0.2105,18],[0.7263,0.241,18],[0.9654,0.2715,18],[0.9249,0.3463,18],[0.6975,0.3966,18],[0.7333,0.4134,18],[0.2575,0.1991,18],[0.6986,0.2296,18],[0.3326,0.2365,18],[0.724,0.2609,18],[0.3845,0.3944,18],[0.2333,0.5172,18],[0.2517,0.5431,18],[0.5947,0.8558,18],[0.6259,0.1518,18],[0.2714,0.1869,18],[0.4734,0.193,18],[0.7564,0.2189,18],[0.1432,0.2372,18],[0.2898,0.3013,18],[0.3568,0.3143,18],[0.0416,0.431,18],[0.2194,0.4813,18],[0.3822,0.5195,18],[0.3834,0.5195,18],[0.8199,0.1579,18],[0.3707,0.1884,18],[0.3487,0.2395,18],[0.3487,0.2403,18],[0.724,0.2654,18],[0.3406,0.3188,18],[0.1247,0.3669,18],[0.209,0.5271,18],[0.0046,0.1442,18],[0.4203,0.1953,18],[0.4434,0.1983,18],[0.918,0.2166,18]];
  const BODIES = [   /* name, path, period s, offset, size, colour */
    ['Mercury', 'e', 21, .05, 2.2, '#d8d0c8'], ['Venus', 'a', 27, .45, 3.2, '#ffd9a0'], ['Earth', 'c', 33, .15, 3.4, '#6fb6ff'],
    ['Mars', 'f', 24, .6, 2.8, '#ff7a55'], ['Jupiter', 'b', 38, .3, 5.6, '#f2c89a'], ['Saturn', 'd', 30, .75, 4.6, '#f4dc9c', 1],
    ['Uranus', 'a', 44, .9, 3.6, '#9ff0ff'], ['Neptune', 'c', 49, .7, 3.6, '#5c7dff'],
    ['', 'e', 11, .5, 1.6, '#ffffff'], ['', 'b', 13, .1, 1.6, '#ff8fc8'], ['', 'f', 12, .85, 1.5, '#c9a0ff']
  ];
  let img = null, trail = null, rot = false, iw = 1, ih = 1, W = 0, H = 0, tx = null, tc = null, glow = null, bodies = [], stars = [], dust = [];
  const sprite = (n, col) => {
    const s = d.createElement('canvas'); s.width = s.height = n; const g = s.getContext('2d'), r = n / 2, gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, '#fff'); gr.addColorStop(.15, col); gr.addColorStop(.4, col + '55'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, n, n); return s;
  };
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function load() {
    const wide = innerWidth > innerHeight * 1.05 && !phone;
    rot = wide;
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { img = im; iw = im.naturalWidth; ih = im.naturalHeight; buildTrail(); layout(true); start(); };
    im.src = 'assets/space-' + (wide ? 'desktop' : 'phone') + '.webp' + (V ? '?v=' + V : '');
  }
  /* the glowing coloured lines only (saturated, bright), so pulses run along the trails and not over the dark sky */
  function buildTrail() {
    try {
      const c = d.createElement('canvas'); c.width = iw; c.height = ih; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const id = g.getImageData(0, 0, iw, ih), p = id.data;
      for (let i = 0; i < p.length; i += 4) {
        const mx = M.max(p[i], p[i + 1], p[i + 2]), mn = M.min(p[i], p[i + 1], p[i + 2]);
        if (mx - mn > 55 && mx > 105) { p[i + 3] = 255; } else { p[i + 3] = 0; }
      }
      g.putImageData(id, 0, 0); trail = c;
    } catch (e) { trail = null; }
  }

  let ox = 0, oy = 0, sc = 1, DW = 1, DH = 1;
  const U = (u, v) => rot ? [1 - v, u] : [u, v];
  function map(u, v) { const a = U(u, v); return [ox + a[0] * DW, oy + a[1] * DH]; }

  function layout(force) {
    const w = M.max(320, innerWidth), h = M.max(innerHeight, (screen && screen.height) || 0, 480);
    if (!force && w === W && M.abs(h - H) < 140) return;
    W = w; H = h; cv.width = M.round(W * DPR); cv.height = M.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    tx = d.createElement('canvas'); tx.width = M.round(W * DPR * .5); tx.height = M.round(H * DPR * .5); tc = tx.getContext('2d');
    seed = 11; glow = {};
    BODIES.forEach(b => { if (!glow[b[5]]) glow[b[5]] = sprite(64, b[5]); });
    const nS = low ? 90 : 220;
    stars = STARS.slice(0, nS).map(s => ({ u: s[0], v: s[1], b: s[2], w: .5 + rnd() * 1.6, ph: rnd() * TAU }));
    dust = []; for (let i = 0; i < (low ? 26 : 60); i++) dust.push({ x: rnd(), y: rnd(), r: .4 + rnd() * .8, a: .25 + rnd() * .5, z: .5 + rnd() });
    if (!(img && stars)) return;
    drawAt(0);
  }

  function rebuildPaths() {
    bodies = BODIES.map(b => {
      const pts = PATHS[b[1]].map(p => map(p[0], p[1])); const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + M.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      return { pts, cum, len: cum[cum.length - 1], per: b[2], off: b[3], size: b[4], col: b[5], ring: !!b[6], id: b[0] };
    });
  }
  function along(b, p) {
    const L = p * b.len; let i = 1; while (i < b.cum.length - 1 && b.cum[i] < L) i++;
    const t = (L - b.cum[i - 1]) / ((b.cum[i] - b.cum[i - 1]) || 1), a = b.pts[i - 1], c = b.pts[i];
    return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
  }

  function drawAt(t) {
    const cw = cv.width, ch = cv.height, k = DPR;
    /* cover-fit with 7% spare for drift; slow zoom and drift loop forever */
    /* cover-fit, never stretched. Wider than the picture (ultrawide): fit the height and mirror the picture sideways instead of enlarging it */
    const wideMode = W / iw > (H / ih) * 1.15;
    sc = 1.07 * (1 + .012 * M.sin(t * TAU / 120)) * (wideMode ? H / ih : M.max(W / iw, H / ih));
    const dw = iw * sc, dh = ih * sc; DW = dw; DH = dh;
    ox = W / 2 - dw / 2 + M.sin(t * TAU / 90) * M.max(dw - W, dw * .04) * .35; oy = H / 2 - dh / 2 + M.cos(t * TAU / 70) * (dh - H) * .35;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#04020a'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(img, ox, oy, dw, dh);
    if (wideMode) for (let q = -3; q <= 3; q++) {
      if (!q || ox + q * dw > W || ox + q * dw + dw < 0) continue;
      const odd = q & 1;
      ctx.save(); ctx.translate(ox + q * dw + (odd ? dw : 0), oy); if (odd) ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, dw, dh); ctx.restore();
    }
    rebuildPaths();
    ctx.globalCompositeOperation = 'lighter';
    /* light pulses sweeping along the trails (two bands, different speeds) */
    if (trail) {
      const dx = rot ? .82 : .57, dy = rot ? .57 : .82, L = W * dx + H * dy, half = L * .2;
      for (let n = 0; n < 2; n++) {
        const per = n ? 13 : 19, p = ((t / per + n * .43) % 1), sx = (-.25 + p * 1.5) * L;
        tc.setTransform(.5 * k, 0, 0, .5 * k, 0, 0); tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, W, H);
        tc.drawImage(trail, ox, oy, dw, dh);
        tc.globalCompositeOperation = 'destination-in';
        const g = tc.createLinearGradient((sx - half) * dx, (sx - half) * dy, (sx + half) * dx, (sx + half) * dy);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        tc.fillStyle = g; tc.fillRect(0, 0, W, H);
        ctx.globalAlpha = .55; ctx.drawImage(tx, 0, 0, W, H);
      }
    }
    ctx.globalAlpha = 1;
    /* twinkling at the image's own bright stars */
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i], tw = .5 + .5 * M.sin(t * s.w + s.ph); if (tw < .35) continue;
      const p = map(s.u, s.v); if (p[0] < -10 || p[0] > W + 10 || p[1] < -10 || p[1] > H + 10) continue;
      const z = (4 + s.b * .35) * tw; ctx.globalAlpha = .25 + .65 * tw * tw;
      ctx.drawImage(glow['#ffffff'], p[0] - z, p[1] - z, z * 2, z * 2);
    }
    /* our solar system sliding along the trails */
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i], p = (t / b.per + b.off) % 1, fade = M.min(1, p / .07, (1 - p) / .07), TL = .16;
      let prev = along(b, p); const col = b.col;
      ctx.strokeStyle = col; ctx.lineCap = 'round';
      for (let s = 1; s <= 8; s++) {
        const q = p - TL * s / 8; if (q < 0) break; const c = along(b, q), f = 1 - (s - 1) / 8;
        ctx.globalAlpha = .6 * f * f * fade; ctx.lineWidth = M.max(.6, b.size * (.3 + .5 * f)); ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); prev = c;
      }
      const h = along(b, p), z = b.size * 4.5; ctx.globalAlpha = fade;
      ctx.drawImage(glow[col], h[0] - z, h[1] - z, z * 2, z * 2);
      if (b.ring) { ctx.strokeStyle = 'rgba(244,220,156,.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(h[0], h[1], b.size * 2.2, b.size * .8, -.4, 0, TAU); ctx.stroke(); }
    }
    /* parallax dust, drifting faster than the image */
    ctx.globalAlpha = 1; ctx.fillStyle = '#fff';
    for (let i = 0; i < dust.length; i++) {
      const q = dust[i], x = ((q.x + t * .004 * q.z) % 1) * W, y = ((q.y + t * .0025 * q.z) % 1) * H;
      ctx.globalAlpha = q.a * (.6 + .4 * M.sin(t * q.z * 1.7 + i)); ctx.fillRect(x, y, q.r * 1.6, q.r * 1.6);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(3,2,9,.2)'; ctx.fillRect(0, 0, W, H);
  }
  let raf = 0, last = 0, t0 = 0;
  const step = 1000 / FPS - 1;
  function loop(now) { raf = requestAnimationFrame(loop); if (now - last < step) return; last = now; drawAt((now - t0) / 1000 + 0); }
  function start() {
    cancelAnimationFrame(raf); raf = 0; if (!img) return;
    if (reduce.matches) { drawAt(0); return; }
    t0 = performance.now(); if (!d.hidden) raf = requestAnimationFrame(loop);
  }
  d.addEventListener('visibilitychange', () => { if (d.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) start(); });
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const w = W; layout(false); if (reduce.matches && w !== W) drawAt(0); }, 150); });
  if (reduce.addEventListener) reduce.addEventListener('change', start);
  window.BH_SPACE = { fps: FPS, low: low, orbits: () => bodies.length };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', load); else load();
})();
