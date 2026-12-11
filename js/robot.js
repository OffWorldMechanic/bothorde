/* 3D chess-piece statues on a round pedestal. Used only as a FALLBACK when a bot
   has no Art statue (bot.img). Guardians = king / queen; other bots get a pawn,
   rook, bishop or knight by category, in that bot's palette, with a small
   category emblem. Gold stars sit on the pedestal (empty until a real rating). */
(function () {
  const O = '#14110f';
  /* Never trust bot data in markup: images must be same-site paths or base64 images, colors must be #rrggbb. */
  const okImg = u => (typeof u === 'string' && /^(assets\/[\w\/.-]+\.(jpe?g|png|webp)|data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+\/=]+)$/.test(u)) ? u : '';
  const okHex = (c, d) => (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)) ? c : d;
  const mix = (hex, to, t) => { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
    const f = (sh) => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t);
    return '#' + [16, 8, 0].map(sh => f(sh).toString(16).padStart(2, '0')).join(''); };
  const star = (cx, cy, R) => { let p = []; for (let k = 0; k < 10; k++) { const r = k % 2 ? R * 0.45 : R, a = -Math.PI / 2 + k * Math.PI / 5; p.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1)); } return p.join(' '); };
  BH.starRow = function () { return ''; };

  const PIECE_OF = { history: 'rook', learning: 'bishop', home: 'pawn', work: 'rook', creative: 'bishop', auto: 'knight', fun: 'knight', guardians: 'king' };
  function pieceKind(bot) {
    if (bot.role === 'king' || bot.fig === 'king') return 'king';
    if (bot.role === 'queen' || bot.fig === 'queen') return 'queen';
    if (PIECE_OF[bot.topic]) return PIECE_OF[bot.topic];
    const fig = bot.fig || '';
    if (fig === 'mechanic' || fig === 'truckmech') return 'knight';
    if (fig === 'finance') return 'rook';
    if (fig === 'sales' || fig === 'coder' || fig === 'chef') return 'bishop';
    return 'pawn';
  }

  /* Staunton-style silhouettes, centered at x=60, standing on the pedestal at y=100. */
  function sil(kind) {
    if (kind === 'pawn') return 'M60 8c7.5 0 13.5 6 13.5 13.5S67.5 35 60 35 46.5 29 46.5 21.5 52.5 8 60 8zM44 38c0-3 4-5 16-5s16 2 16 5v4c0 2-4 4-8 5v20c6 2 12 6 14 12 1 3 1 6 1 9H39c0-3 0-6 1-9 2-6 8-10 14-12V47c-4-1-8-3-8-5zM34 90c0-2 6-4 26-4s26 2 26 4v10c0 2-8 4-26 4s-26-2-26-4z';
    if (kind === 'rook') return 'M36 8h10v10h6V8h16v10h6V8h10v18H36V8zM40 26h40v6H40zM42 32h36v46H42zM38 78h44v6H38zM32 88c0-2 6-4 28-4s28 2 28 4v12c0 2-8 4-28 4s-28-2-28-4z';
    if (kind === 'bishop') return 'M60 6c2.4 0 4.4 2 4.4 4.4S62.4 15 60 15s-4.4-2-4.4-4.6S57.6 6 60 6zM60 16c12 8 18 20 16 34-1 8-6 14-10 18l-4-22-2 22c-4-4-9-10-10-18-2-14 4-26 16-34zm-3 10.5c-1 4-1 9 0 14.5h6c1-5.5 1-10.5 0-14.5zM46 70c2-3 7-5 14-5s12 2 14 5c8 3 14 9 15 18 1 4 1 7 1 9H30c0-2 0-5 1-9 1-9 7-15 15-18zM32 94c0-2 6-4 28-4s28 2 28 4v6c0 2-8 4-28 4s-28-2-28-4z';
    if (kind === 'knight') return 'M36 100v-10c0-6 4-10 12-12 1-8 2-16 2-22C42 54 34 44 36 30c2-10 10-18 22-22 4-1 8 0 10 4 1-3 5-6 10-5 4 1 6 5 6 9 0 2-1 4-2 6 9 5 18 14 20 26 1 7-3 12-10 14-3 1-7 0-10-2-2 5-5 10-8 14l5 3c8 3 14 9 15 17v16z';
    if (kind === 'king') return 'M57 2h6v6h6v6h-6v6h-6V14h-6V8h6zM40 22l4-10 8 6 8-10 8 10 8-6 4 10zM38 24h44c0 2-2 5-6 7v8c10 4 18 16 20 32 1 8 1 16 1 21H23c0-5 0-13 1-21 2-16 10-28 20-32v-8c-4-2-6-5-6-7zM32 92c0-2 6-4 28-4s28 2 28 4v8c0 2-8 4-28 4s-28-2-28-4z';
    /* queen */
    return 'M28 20l4-12 8 8 8-14 8 14 8-14 8 14 8-8 4 12zM36 24h48c-1 10 2 16 6 28 3 10 5 20 5 28H25c0-8 2-18 5-28 4-12 7-18 6-28zM32 84c0-2 6-4 28-4s28 2 28 4h-2c0 3-6 6-26 6s-26-3-26-6zM32 92c0-2 6-4 28-4s28 2 28 4v8c0 2-8 4-28 4s-28-2-28-4z';
  }

  function emblem(topic, a) {
    const ink = mix(a.c1, '#000000', .55), hi = mix(a.c1, '#ffffff', .4);
    const st = `fill="${ink}" stroke="${hi}" stroke-width=".7" stroke-linejoin="round"`;
    if (topic === 'history') return `<g transform="translate(60 62)" ${st}><path d="M-7-3.5c0-2 2-3 3.2-3h7.6c1.2 0 3.2 1 3.2 3v7c0 2-2 3-3.2 3h-7.6c-1.2 0-3.2-1-3.2-3z"/><circle cx="-6.2" cy="0" r="2.3"/><circle cx="6.2" cy="0" r="2.3"/></g>`;
    if (topic === 'learning') return `<g transform="translate(60 62)" ${st}><path d="M0-1L-8-4v9l8 3 8-3v-9z"/><path d="M0-1v9" fill="none"/></g>`;
    if (topic === 'home') return `<g transform="translate(60 62)" ${st}><path d="M0-6L8 1v8H3V5H-3v4h-5V1z"/></g>`;
    if (topic === 'work') return `<g transform="translate(60 62)" ${st}><rect x="-6.5" y="-3" width="13" height="9" rx="1.4"/><path d="M-3-3v-2h6v2" fill="none"/></g>`;
    if (topic === 'creative') return `<g transform="translate(60 62)" ${st}><path d="M-5 6l2-9 9-3-3 9z"/><path d="M-5 6c2-1 5 0 6 3" fill="none"/></g>`;
    if (topic === 'auto') return `<g transform="translate(60 62)" ${st}><circle cx="0" cy="0" r="3.2"/><circle cx="0" cy="0" r="6.2" fill="none"/><path d="M0-6.2v-2M0 6.2v2M6.2 0h2M-6.2 0h-2M4.4-4.4l1.4-1.4M-4.4 4.4l-1.4 1.4M4.4 4.4l1.4 1.4M-4.4-4.4l-1.4-1.4" fill="none"/></g>`;
    if (topic === 'fun') return `<g transform="translate(60 62)" ${st}><path d="M0-6.5L6 0 0 6.5-6 0z"/></g>`;
    if (topic === 'guardians' || topic === 'king' || topic === 'queen') return `<g transform="translate(60 64)" ${st}><path d="M0-6L5-2v8H-5V-2z"/></g>`;
    return '';
  }

  function figure(kind, a, G, topic) {
    const d = sil(kind);
    return `<g>
      <clipPath id="${G}clip"><path d="${d}"/></clipPath>
      <path d="${d}" fill="url(#${G}b)" stroke="${O}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="${d}" fill="url(#${G}sh)" opacity=".4"/>
      <path d="${d}" fill="none" stroke="url(#${G}rim)" stroke-width="1.4" stroke-linejoin="round" opacity=".7"/>
      <ellipse cx="48" cy="36" rx="7" ry="18" fill="url(#${G}gloss)" opacity=".75" clip-path="url(#${G}clip)"/>
      ${emblem(topic, a)}
    </g>`;
  }

  function starDefs(G, rating) {
    return [0, 1, 2, 3, 4].map(k => { const f = Math.max(0, Math.min(1, rating - k));
      return `<linearGradient id="${G}s${k}"><stop offset="${f}" stop-color="#ffd400"/><stop offset="${f}" stop-color="#4a3d33"/></linearGradient>`; }).join('');
  }
  function starPolys(G, y, R, gap) {
    return [0, 1, 2, 3, 4].map(k => `<polygon points="${star(60 + (k - 2) * gap, y, R)}" fill="url(#${G}s${k})" stroke="#ffd400" stroke-width="1.15" stroke-linejoin="round"/>`).join('');
  }
  function imageBot(bot, G, tc, rating, mode) {
    const label = `${BH.esc(bot.name || 'Bot')} statue${rating ? ', rated ' + rating.toFixed(1) + ' of 5 stars' : ', new, not yet rated'}`, img = BH.esc(BH.safeImg(bot.img) || BH.iconUrl(bot.icon_path));
    if (mode === 'statue') {
      return `<svg viewBox="0 0 120 120" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg"><defs>${starDefs(G, rating)}</defs>
<image href="${img}" x="0" y="0" width="120" height="120" preserveAspectRatio="xMidYMid slice"/>
<rect x="33" y="99" width="54" height="13" rx="6.5" fill="#17120f" stroke="#ffd400" stroke-opacity=".55" stroke-width="1"/>${starPolys(G, 105.6, 5.2, 9.6)}</svg>`;
    }
    if (mode === 'cutout') {
      /* Real 3D character icons (transparent PNG/WebP) shown whole, no crop, no pedestal. */
      return `<svg viewBox="0 0 120 140" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg"><defs>${starDefs(G, rating)}</defs>
<ellipse cx="60" cy="134" rx="30" ry="4.5" fill="#000" opacity=".45"/>
<image href="${img}" x="2" y="0" width="116" height="128" preserveAspectRatio="xMidYMax meet"/></svg>`;
    }
    const fr = mode === 'medallion'
      ? `<circle cx="60" cy="50" r="42" fill="#0d0a09" stroke="${tc}" stroke-width="4"/><clipPath id="${G}c"><circle cx="60" cy="50" r="38"/></clipPath><image href="${img}" x="18" y="8" width="84" height="84" clip-path="url(#${G}c)" preserveAspectRatio="xMidYMid slice"/><circle cx="60" cy="50" r="38" fill="none" stroke="#14110f" stroke-width="2"/><rect x="54" y="90" width="12" height="12" fill="#2a201b" stroke="${O}" stroke-width="2"/>`
      : `<rect x="16" y="4" width="88" height="88" rx="9" fill="#0d0a09" stroke="${tc}" stroke-width="4"/><image href="${img}" x="20" y="8" width="80" height="80" preserveAspectRatio="xMidYMid slice"/><rect x="38" y="92" width="8" height="10" fill="#2a201b" stroke="${O}" stroke-width="2"/><rect x="74" y="92" width="8" height="10" fill="#2a201b" stroke="${O}" stroke-width="2"/>`;
    return `<svg viewBox="0 0 120 130" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg"><defs>${starDefs(G, rating)}
 <linearGradient id="${G}p" x1="0" x2="1"><stop offset="0" stop-color="#14100e"/><stop offset=".3" stop-color="#4b3b33"/><stop offset=".6" stop-color="#2a201b"/><stop offset="1" stop-color="#0e0b0a"/></linearGradient></defs>
<ellipse cx="60" cy="121" rx="46" ry="6" fill="#000" opacity=".35"/>${fr}
<path d="M18 102v14c0 6 19 9 42 9s42-3 42-9v-14z" fill="url(#${G}p)" stroke="${O}" stroke-width="3"/><ellipse cx="60" cy="102" rx="42" ry="9" fill="#2d2420" stroke="${O}" stroke-width="3"/><ellipse cx="60" cy="102" rx="36" ry="6.2" fill="none" stroke="${tc}" stroke-width="2" opacity=".9"/>${starPolys(G, 112, 7.4, 15.5)}</svg>`;
  }


  /* ONE helper for every bot picture on the site (Guardian Library v1.0 art, Dec 10 2026).
     Any bot whose img is assets/real/<id>-512.webp gets the v1 set: statue (figure on the site pedestal) 256/512/1024,
     figure-only stills, animations, the 1:2 group pose and the stat card. Pages must call these instead of building paths. */
  BH.ASSET_V = BH.ASSET_V || '202612110830';
  const ART_RE = /^assets\/real\/([a-z0-9]+(?:-[a-z0-9]+)*)-(?:256|512|1024)\.webp(?:\?v=\d+)?$/;
  BH.artId = function (b) { if (!b) return ''; const m = ART_RE.exec(String(b.img || '')); return m ? m[1] : ''; };
  const av = () => '?v=' + BH.ASSET_V;
  /* Dec 11 (Ken: bots not centered on the pedestal): measured stance centre of every figure (midpoint between the two shoes, found from the lowest 5% of the opaque pixels; props like bags/tails ignored) vs the pedestal's centre.
     Value = horizontal shift as a fraction of the figure width (+ = right). Applied as --cx on the figure layer. Rocco's is already halved for his 0.5x scale. */
  BH.CX = {"abraham-lincoln-historical-portrayal": 0.017, "alexander-hamilton-historical-portrayal": 0.013, "amara-okafor-chef-from-houston": 0.017, "augustus-caesar-historical-portrayal": 0.029, "benjamin-franklin-historical-portrayal": 0.023, "captain-ray-holloway-trip-lead-from-san-diego": 0.01, "captain-red-mags-calloway-privateer-from-charleston": 0.015, "cook-from-louisiana": 0.023, "darnell-price-lawyer-from-atlanta": 0.019, "eliza-hamilton-historical-portrayal": 0.017, "farmer-from-georgia": 0.027, "george-washington-historical-portrayal": 0.018, "gloria-ruiz-personal-assistant-from-phoenix": 0.017, "guardian-alpha": 0.016, "guardian-hargrave": 0.018, "guardian-onkel-adler": 0.023, "guardian-sloane": 0.024, "jimmy-from-las-vegas": 0.012, "kenji-morales-chef-from-honolulu": -0.017, "kenneth-macalpin-king-of-scots-historical-portrayal": 0.01, "lawyer-from-brooklyn": 0.009, "luca-park-marketing-founder-from-denver": 0.032, "marcus-bell-small-business-owner-from-columbus-ohio": 0.013, "marisol-vega-lawyer-from-el-paso": -0.019, "master-mechanic-from-los-angeles": -0.01, "one-eye-barnaby-teach-storyteller-from-port-royal-jamaica": 0.013, "teddy-quinn-lawyer-from-boston": 0.012, "tess-mcallister-trip-journal-from-nashville": -0.02, "the-devil-on-your-shoulder": 0.013, "traveler-from-route-66": 0.023, "walt-brennan-handyman-from-pittsburgh": 0.019, "sunny-castillo-travel-deals-from-miami": -0.02, "rocco-the-thrift-raccoon-from-reno": 0.01};
  BH.cxStyle = b => { const id = BH.artId ? BH.artId(b) : (b && b.id); const c = id && BH.CX[id]; return c ? ` style="--cx:${(c * 100).toFixed(1)}%"` : ''; };
  BH.art = function (b) {
    const id = BH.artId(b); if (!id) return null;
    const p = (d, f) => 'assets/' + d + '/' + f + av();
    return {
      id,
      statue: s => p('real', id + '-' + s + '.webp'),
      statueSet: p('real', id + '-512.webp') + ' 512w, ' + p('real', id + '-1024.webp') + ' 1024w',
      fig: s => p('fig', id + '-' + s + '.webp'),
      figSet: p('fig', id + '-512.webp') + ' 512w, ' + p('fig', id + '-1024.webp') + ' 1024w',
      anim: p('anim', id + '.webm'), anim1024: p('anim', id + '-1024.webm'), animp: p('animp', id + '.webp'),
      group: p('group', id + '.webp'), groupWebm: p('group', id + '.webm'), groupPoster: p('group', id + '-poster.webp'),
      card: p('card', id + '-750.webp'), cardSet: p('card', id + '-375.webp') + ' 375w, ' + p('card', id + '-750.webp') + ' 750w'
    };
  };
  /* Static statue <img>: square, contain, transparent, crisp (512 on phones, 1024 on HD screens). */
  BH.statueImg = function (b, sizes, cls) {
    const a = BH.art(b); if (!a) return '';
    /* Still figure on the site's new pedestal, with live gold rating stars (if the bot has ratings). One look on every page. */
    const v = '?v=' + (BH.ASSET_V || ''), alt = BH.esc((b.name || 'Bot').replace(' (Preview)', ''));
    const sz = sizes || '(max-width:760px) 160px, 240px';
    return `<span class="bh-stack bh-still${cls ? ' ' + cls : ''}"><img class="bh-ped" src="assets/layers/pedestal-512.webp${v}" srcset="assets/layers/pedestal-512.webp${v} 512w, assets/layers/pedestal-1024.webp${v} 1024w" sizes="${sz}" width="512" height="512" alt="" aria-hidden="true" loading="lazy" decoding="async">${BH.starsLayer ? BH.starsLayer(b) : ''}<span class="bh-fw${a.id === 'rocco-the-thrift-raccoon-from-reno' ? ' bh-half' : ''}"${BH.cxStyle(b)}><img class="bh-fig-img" src="${a.fig(512)}" srcset="${a.figSet}" sizes="${sz}" width="512" height="512" alt="${alt}" loading="lazy" decoding="async" draggable="false"></span></span>`;
  };
  /* Guardian Designer stat card (750x1106), lazy, 375w/750w. */
  BH.statCardImg = function (b, sizes) {
    const a = BH.art(b); if (!a) return '';
    return `<img class="bh-card" src="${a.card}" srcset="${a.cardSet}" sizes="${sizes || '(max-width:760px) 62vw, 260px'}" width="750" height="1106" alt="${BH.esc(b.name || 'Bot')} stat card" loading="lazy" decoding="async">`;
  };
  /* Small zip-file icon with the bot's statue on it, for download rows. */
  BH.zipIcon = function (b) {
    const a = BH.art(b);
    return `<span class="bh-zip" aria-hidden="true"><span class="bh-zip-tab">ZIP</span>${a ? `<img src="${a.fig(256)}" width="256" height="256" alt="" loading="lazy" decoding="async">` : ''}</span>`;
  };

  BH.robot = function (bot, uid) {
    if (BH.artId(bot)) return BH.statueImg(bot, bot.imgSizes);
    const a0 = bot.art || {}, a = { c1: okHex(a0.c1, '#ff7a00'), c2: okHex(a0.c2, '#1f8bff'), eye: okHex(a0.eye, '#19e3ff') };
    const kind = pieceKind(bot);
    const G = 'f' + String(uid || bot.id || 'x').replace(/\W/g, '');
    const tc = okHex(BH.RARITY && Object.prototype.hasOwnProperty.call(BH.RARITY, bot.rarity) ? BH.RARITY[bot.rarity] : '', '#ff7a00');
    const ro = BH.ratingOf ? BH.ratingOf(bot) : { avg: 0, n: 0, unrated: true };
    const rating = ro.unrated || !ro.n ? 0 : ro.avg;
    if (BH.safeImg(bot.img) || (bot.icon_path && BH.iconUrl(bot.icon_path))) return imageBot(bot, G, tc, rating, bot.imgMode || 'statue');
    const soon = !!bot.soon;
    const label = soon ? 'Coming soon placeholder' : `${BH.esc(bot.name || 'Bot')} chess statue, new, not yet rated`;
    return `<svg viewBox="0 0 120 130" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">
<defs>
 <linearGradient id="${G}b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${mix(a.c2, '#000000', .55)}"/><stop offset=".22" stop-color="${mix(a.c1, '#ffffff', .42)}"/><stop offset=".48" stop-color="${a.c1}"/><stop offset=".72" stop-color="${mix(a.c1, a.c2, .35)}"/><stop offset="1" stop-color="${mix(a.c2, '#000000', .6)}"/></linearGradient>
 <linearGradient id="${G}sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".15"/><stop offset=".45" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity=".55"/></linearGradient>
 <linearGradient id="${G}rim" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="${mix(a.eye || '#ffffff', '#ffffff', .7)}"/><stop offset=".45" stop-color="${mix(a.c1, '#ffffff', .2)}" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
 <radialGradient id="${G}gloss" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#ffffff" stop-opacity=".85"/><stop offset=".4" stop-color="#ffffff" stop-opacity=".2"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
 <linearGradient id="${G}p" x1="0" x2="1"><stop offset="0" stop-color="#14100e"/><stop offset=".3" stop-color="#4b3b33"/><stop offset=".6" stop-color="#2a201b"/><stop offset="1" stop-color="#0e0b0a"/></linearGradient>
 ${soon ? '' : starDefs(G, rating)}
</defs>
<ellipse cx="60" cy="121" rx="46" ry="6" fill="#000" opacity=".35"/>
${figure(kind, a, G, bot.topic || bot.role || kind)}
<path d="M18 102v14c0 6 19 9 42 9s42-3 42-9v-14z" fill="url(#${G}p)" stroke="${O}" stroke-width="3"/>
<ellipse cx="60" cy="102" rx="42" ry="9" fill="#2d2420" stroke="${O}" stroke-width="3"/><ellipse cx="60" cy="102" rx="36" ry="6.2" fill="none" stroke="${tc}" stroke-width="2" opacity=".9"/>
${soon ? '' : starPolys(G, 112, 7.4, 15.5)}
</svg>`;
  };
  BH.piece = BH.robot;
})();

/* Ken Fox Customs author badge: uses Art's emblem image (assets/badge). */
BH.badge = function (compact, big) {
  return `<span class="fox-badge${compact ? ' compact' : ''}${big ? ' big' : ''}" title="Author: Ken Fox Customs">
  <img src="assets/badge/ken-fox-customs-badge-256.jpg" alt="Ken Fox Customs emblem" width="40" height="40" loading="lazy" decoding="async">
  <span class="fb-text"><small>Author</small><b>Ken Fox Customs</b></span><i class="fb-check" aria-label="Verified">✓</i></span>`;
};

/* A bot picture that fails to load (flaky mobile network, lazy-load inside a swipe row) is retried once with a fresh URL, so a card never stays a bare alt-text box. */
document.addEventListener('error', function (e) {
  const i = e.target;
  if (!i || i.tagName !== 'IMG' || !i.closest || !i.closest('.bh-stack,.bh-fw,.deck-art') || i.dataset.retry) return;
  i.dataset.retry = '1'; i.loading = 'eager'; i.removeAttribute('srcset');
  i.src = i.src.split('#')[0] + (i.src.indexOf('?') < 0 ? '?' : '&') + 'r=' + Date.now();
}, true);
