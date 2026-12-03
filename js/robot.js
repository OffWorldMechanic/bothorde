/* Procedural figurines on a round pedestal. Guardians = chess king / queen. Every other bot = custom robot figure
   (mechanic with wrench, finance with tablet + coin, sales with megaphone, helper with round head + antenna).
   All figures share one height and one pedestal; gold star rating sits on the pedestal. Placeholder art. */
(function () {
  const O = '#14110f';
  const mix = (hex, to, t) => { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
    const f = (sh) => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t);
    return '#' + [16, 8, 0].map(sh => f(sh).toString(16).padStart(2, '0')).join(''); };
  const star = (cx, cy, R) => { let p = []; for (let k = 0; k < 10; k++) { const r = k % 2 ? R * 0.45 : R, a = -Math.PI / 2 + k * Math.PI / 5; p.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1)); } return p.join(' '); };
  BH.starRow = function (rating, id) { /* standalone star row (html/svg-free use) */
    return '';
  };

  function figure(fig, a, G, eyes) {
    const body = `url(#${G}b)`, trim = `url(#${G}t)`, st = `stroke="${O}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"`;
    const eye = a.eye;
    const legs = `<rect x="45" y="80" width="11" height="18" rx="3" fill="${trim}" ${st}/><rect x="64" y="80" width="11" height="18" rx="3" fill="${trim}" ${st}/><rect x="41" y="94" width="19" height="6" rx="3" fill="${body}" ${st}/><rect x="60" y="94" width="19" height="6" rx="3" fill="${body}" ${st}/>`;
    const face = (cy, w) => `<rect x="${60 - w / 2}" y="${cy - 6}" width="${w}" height="13" rx="6" fill="#0d0a09"/><circle cx="${52}" cy="${cy}" r="3.8" fill="${eye}"/><circle cx="${68}" cy="${cy}" r="3.8" fill="${eye}"/>`;
    const arm = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${O}" stroke-width="11" stroke-linecap="round"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="${mix(a.c2, '#ffffff', .15)}" stroke-width="5.5" stroke-linecap="round"/>`;
    if (fig === 'king' || fig === 'queen') {
      const crown = fig === 'king'
        ? `<path d="M57 3h6v6h6v6h-6v6h-6v-6h-6V9h6z" fill="${a.c1}" ${st}/><path d="M43 36l-3-10 10 6 10-12 10 12 10-6-3 10z" fill="${trim}" ${st}/>`
        : `<g fill="${a.c1}" ${st}><circle cx="38" cy="14" r="4.5"/><circle cx="49" cy="8" r="4.5"/><circle cx="60" cy="5" r="4.5"/><circle cx="71" cy="8" r="4.5"/><circle cx="82" cy="14" r="4.5"/></g><path d="M40 36L36 18l11 9 7-14 6 12 6-12 7 14 11-9-4 18z" fill="${trim}" ${st}/>`;
      const sh = fig === 'king' ? 'M47 38h26c0 14 8 24 12 36 3 8 5 16 6 24H29c1-8 3-16 6-24 4-12 12-22 12-36z' : 'M49 38h22c-1 14 8 22 12 36 3 8 5 16 6 24H31c1-8 3-16 6-24 4-14 13-22 12-36z';
      return `${crown}<path d="${sh}" fill="${body}" ${st}/><ellipse cx="60" cy="39" rx="17" ry="5.5" fill="${trim}" ${st}/><rect x="39" y="68" width="42" height="8" rx="4" fill="${trim}" ${st}/><path d="M48 92h24" stroke="${mix(a.c1, '#ffffff', .5)}" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>`;
    }
    let s = '';
    const torso = (x = 41, w = 38) => `<rect x="${x}" y="50" width="${w}" height="34" rx="13" fill="${body}" ${st}/><circle cx="60" cy="67" r="5" fill="${eye}" stroke="${O}" stroke-width="2.4"/>`;
    if (fig === 'helper') {
      s += `${legs}${arm(41, 58, 31, 76)}${arm(79, 58, 89, 76)}${torso()}`;
      s += `<path d="M60 14V8" stroke="${O}" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="7" r="5" fill="${eye}" stroke="${O}" stroke-width="3"/>`;
      s += `<circle cx="60" cy="33" r="20" fill="${body}" ${st}/>${face(34, 30)}<path d="M54 42q6 4 12 0" stroke="${eye}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
      s += `<circle cx="38" cy="34" r="3.5" fill="${trim}" ${st}/><circle cx="82" cy="34" r="3.5" fill="${trim}" ${st}/>`;
    } else if (fig === 'mechanic') {
      s += `${legs}${arm(79, 58, 91, 44)}${arm(41, 58, 31, 76)}${torso(40, 40)}<path d="M46 52l6 20M74 52l-6 20" stroke="${O}" stroke-width="3" opacity=".55"/>`;
      s += `<rect x="43" y="22" width="34" height="27" rx="6" fill="${body}" ${st}/>${face(37, 26)}`;
      s += `<path d="M41 27Q41 8 60 8Q79 8 79 27z" fill="${a.c1}" ${st}/><rect x="37" y="25" width="46" height="6" rx="3" fill="${trim}" ${st}/><circle cx="60" cy="15" r="3.5" fill="#fff6a8" stroke="${O}" stroke-width="2"/>`;
      s += `<g transform="rotate(24 96 40)"><rect x="93" y="24" width="7" height="38" rx="3" fill="#cfd6df" ${st}/><path d="M87 26v-12a4 4 0 0 1 4-4h3v9h4v-9h3a4 4 0 0 1 4 4v12z" fill="#e5eaf1" ${st}/></g>`;
    } else if (fig === 'finance') {
      s += `${legs}${arm(79, 58, 91, 46)}${arm(41, 60, 33, 72)}${torso(40, 40)}<path d="M60 52l-5 7 5 20 5-20z" fill="${a.c1}" ${st}/>`;
      s += `<rect x="42" y="16" width="36" height="32" rx="8" fill="${body}" ${st}/>${face(33, 28)}<circle cx="68" cy="33" r="7.5" fill="none" stroke="${a.c1}" stroke-width="2.6"/><path d="M72 39l5 7" stroke="${a.c1}" stroke-width="2.4"/>`;
      s += `<path d="M60 16V10" stroke="${O}" stroke-width="4" stroke-linecap="round"/><rect x="52" y="7" width="16" height="6" rx="3" fill="${trim}" ${st}/>`;
      s += `<g transform="rotate(-12 28 66)"><rect x="14" y="52" width="24" height="30" rx="4" fill="#1d2330" ${st}/><rect x="18" y="56" width="16" height="20" rx="2" fill="#0b3a2c"/><path d="M20 72v-5M25 72v-9M30 72v-13" stroke="${a.c1}" stroke-width="3" stroke-linecap="round"/></g>`;
      s += `<g><circle cx="98" cy="32" r="10.5" fill="#ffd400" ${st}/><circle cx="98" cy="32" r="7" fill="none" stroke="#c98f00" stroke-width="1.6"/><text x="98" y="36.5" text-anchor="middle" font-family="Impact,Arial Black,sans-serif" font-size="12" fill="#8a5a00">$</text></g>`;
    } else if (fig === 'sales') {
      s += `${legs}${arm(41, 60, 33, 70)}${arm(79, 58, 88, 60)}${torso(40, 40)}<path d="M60 52l-4 6 4 14 4-14z" fill="${a.c1}" ${st}/>`;
      s += `<rect x="42" y="18" width="36" height="31" rx="9" fill="${body}" ${st}/>${face(34, 28)}`;
      s += `<path d="M41 34Q39 12 60 12Q81 12 79 34" fill="none" stroke="${O}" stroke-width="5" stroke-linecap="round"/><path d="M41 34Q39 12 60 12Q81 12 79 34" fill="none" stroke="${trim}" stroke-width="2.4" stroke-linecap="round"/><rect x="36" y="30" width="7" height="12" rx="3" fill="${a.c1}" ${st}/><path d="M38 42q0 8 10 9" stroke="${O}" stroke-width="2.4" fill="none"/>`;
      s += `<g ${st}><path d="M85 52L104 40V70L85 62z" fill="${a.c1}"/><rect x="78" y="53" width="9" height="11" rx="2" fill="#cfd6df"/></g><path d="M108 47q5 8 0 16M112 43q8 12 0 24" stroke="${a.c1}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".9"/>`;
    }
    return s;
  }

  /* Procedural figures are the FALLBACK for bots without an image. New roles map onto the closest drawn figure. */
  const FALLBACK = { truckmech: 'mechanic', chef: 'helper', fitness: 'sales', realtor: 'finance', coder: 'helper' };

  /* IMAGE MODES (bot.img = 2D render or user-uploaded icon):
       'statue'    Art's full statue render (already has its own pedestal); a dynamic gold-star plate sits on its base.
       'billboard' flat image on a framed panel standing on the procedural pedestal.
       'medallion' round image in a glowing rim on the procedural pedestal (good for user icons). */
  function starDefs(G, rating) {
    return [0, 1, 2, 3, 4].map(k => { const f = Math.max(0, Math.min(1, rating - k));
      return `<linearGradient id="${G}s${k}"><stop offset="${f}" stop-color="#ffd400"/><stop offset="${f}" stop-color="#4a3d33"/></linearGradient>`; }).join('');
  }
  function starPolys(G, y, R, gap) {
    return [0, 1, 2, 3, 4].map(k => `<polygon points="${star(60 + (k - 2) * gap, y, R)}" fill="url(#${G}s${k})" stroke="${O}" stroke-width="1.2" stroke-linejoin="round"/>`).join('');
  }
  function imageBot(bot, G, tc, rating, mode) {
    const label = `${BH.esc(bot.name || 'Bot')} figurine, rated ${rating.toFixed(1)} of 5 stars`, img = bot.img;
    if (mode === 'statue') {
      return `<svg viewBox="0 0 120 120" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg"><defs>${starDefs(G, rating)}</defs>
<image href="${img}" x="0" y="0" width="120" height="120" preserveAspectRatio="xMidYMid slice"/>
<rect x="33" y="99" width="54" height="13" rx="6.5" fill="#17120f" stroke="#ffd400" stroke-opacity=".55" stroke-width="1"/>${starPolys(G, 105.6, 5.2, 9.6)}</svg>`;
    }
    const fr = mode === 'medallion'
      ? `<circle cx="60" cy="50" r="42" fill="#0d0a09" stroke="${tc}" stroke-width="4"/><clipPath id="${G}c"><circle cx="60" cy="50" r="38"/></clipPath><image href="${img}" x="18" y="8" width="84" height="84" clip-path="url(#${G}c)" preserveAspectRatio="xMidYMid slice"/><circle cx="60" cy="50" r="38" fill="none" stroke="#14110f" stroke-width="2"/><rect x="54" y="90" width="12" height="12" fill="#2a201b" stroke="${O}" stroke-width="2"/>`
      : `<rect x="16" y="4" width="88" height="88" rx="9" fill="#0d0a09" stroke="${tc}" stroke-width="4"/><image href="${img}" x="20" y="8" width="80" height="80" preserveAspectRatio="xMidYMid slice"/><rect x="38" y="92" width="8" height="10" fill="#2a201b" stroke="${O}" stroke-width="2"/><rect x="74" y="92" width="8" height="10" fill="#2a201b" stroke="${O}" stroke-width="2"/>`;
    return `<svg viewBox="0 0 120 130" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg"><defs>${starDefs(G, rating)}
 <linearGradient id="${G}p" x1="0" x2="1"><stop offset="0" stop-color="#14100e"/><stop offset=".3" stop-color="#4b3b33"/><stop offset=".6" stop-color="#2a201b"/><stop offset="1" stop-color="#0e0b0a"/></linearGradient></defs>
<ellipse cx="60" cy="121" rx="46" ry="6" fill="#000" opacity=".35"/>${fr}
<path d="M18 102v14c0 6 19 9 42 9s42-3 42-9v-14z" fill="url(#${G}p)" stroke="${O}" stroke-width="3"/><ellipse cx="60" cy="102" rx="42" ry="9" fill="#2d2420" stroke="${O}" stroke-width="3"/><ellipse cx="60" cy="102" rx="36" ry="6.2" fill="none" stroke="${tc}" stroke-width="2" opacity=".9"/>${starPolys(G, 112, 7.4, 15.5)}</svg>`;
  }

  BH.robot = function (bot, uid) {
    const a = bot.art || { c1: '#ff7a00', c2: '#1f8bff', eye: '#19e3ff' }, fig = FALLBACK[bot.fig] || bot.fig || 'helper';
    if (bot.img) {
      const G0 = 'f' + String(uid || bot.id || 'x').replace(/\W/g, '');
      const tc0 = (BH.RARITY && BH.RARITY[bot.rarity]) || '#ff7a00';
      const rt0 = BH.ratingOf ? BH.ratingOf(bot).avg : (bot.r || 0);
      return imageBot(bot, G0, tc0, rt0, bot.imgMode || 'statue');
    }
    const G = 'f' + String(uid || bot.id || 'x').replace(/\W/g, '');
    const tc = (BH.RARITY && BH.RARITY[bot.rarity]) || '#ff7a00';
    const rating = BH.ratingOf ? BH.ratingOf(bot).avg : (bot.r || 0);
    const stars = [0, 1, 2, 3, 4].map(k => {
      const f = Math.max(0, Math.min(1, rating - k)), cx = 60 + (k - 2) * 15.5;
      return `<linearGradient id="${G}s${k}"><stop offset="${f}" stop-color="#ffd400"/><stop offset="${f}" stop-color="#4a3d33"/></linearGradient><polygon points="${star(cx, 112, 7.4)}" fill="url(#${G}s${k})" stroke="${O}" stroke-width="1.3" stroke-linejoin="round"/>`;
    }).join('');
    const team = bot.team ? `<g transform="translate(-8 18) scale(.62)" opacity=".95"><g>${figure('helper', a, G, 0)}</g></g><g transform="translate(54 18) scale(.62)" opacity=".95">${figure('helper', a, G, 0)}</g>` : '';
    return `<svg viewBox="0 0 120 130" role="img" aria-label="${BH.esc(bot.name || 'Bot')} figurine, rated ${rating.toFixed(1)} of 5 stars" xmlns="http://www.w3.org/2000/svg">
<defs>
 <linearGradient id="${G}b" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${mix(a.c2, '#000000', .45)}"/><stop offset=".28" stop-color="${mix(a.c1, '#ffffff', .35)}"/><stop offset=".55" stop-color="${a.c1}"/><stop offset="1" stop-color="${mix(a.c2, '#000000', .5)}"/></linearGradient>
 <linearGradient id="${G}t" x1="0" x2="1"><stop offset="0" stop-color="${mix(a.c2, '#000000', .55)}"/><stop offset=".35" stop-color="${mix(a.c2, '#ffffff', .25)}"/><stop offset="1" stop-color="${mix(a.c2, '#000000', .6)}"/></linearGradient>
 <linearGradient id="${G}p" x1="0" x2="1"><stop offset="0" stop-color="#14100e"/><stop offset=".3" stop-color="#4b3b33"/><stop offset=".6" stop-color="#2a201b"/><stop offset="1" stop-color="#0e0b0a"/></linearGradient>
</defs>
<ellipse cx="60" cy="121" rx="46" ry="6" fill="#000" opacity=".35"/>
${team}
${figure(fig, a, G)}
<path d="M18 102v14c0 6 19 9 42 9s42-3 42-9v-14z" fill="url(#${G}p)" stroke="${O}" stroke-width="3"/>
<ellipse cx="60" cy="102" rx="42" ry="9" fill="#2d2420" stroke="${O}" stroke-width="3"/><ellipse cx="60" cy="102" rx="36" ry="6.2" fill="none" stroke="${tc}" stroke-width="2" opacity=".9"/>
${stars}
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
