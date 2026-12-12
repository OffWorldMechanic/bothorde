/* Layered, animated statue icons (Art, Dec 4 2026): figure-only stills + alpha WebM loops, with a shared pedestal and stars layer.
   Layers share one 512 canvas: pedestal, then stars, then figure (feet on y=418). Halve every value for the 256 files.
   Files, named by site bot id:  assets/fig/<id>-512.webp / -256.webp   (figure only, transparent; also the poster/fallback)
                                 assets/anim/<id>.webm                  (VP9 + alpha, 2 s, 24 fps, seamless loop)
                                 assets/layers/pedestal-512|256.webp, stars-512|256.webp
   Bots not in BH.FIG_IDS keep their existing single image (pedestal baked in).
                                 assets/animp/<id>.webp                 (animated WebP + alpha, 256 px, 12 fps, loops; made by tools/make-anim-webp.sh)
   Chrome/Android/Firefox play the alpha WebM in a <video>. Safari / iOS cannot show alpha WebM, so they get the animated WebP in an <img>
   (no shadow filters on animated layers, a static shadow instead, to keep iPhones smooth). The still stays as the fallback if either fails.
   Reduced-motion and data-saver users get the still figure only.
   Videos are created on demand, only while a figure is near the front of a wheel and on screen, with a global cap, then removed. */
(function () {
  if (!window.BH) return;
  BH.ASSET_V = BH.ASSET_V || '202612121156';
  BH.FIG_IDS = ["abraham-lincoln-historical-portrayal", "alexander-hamilton-historical-portrayal", "amara-okafor-chef-from-houston", "angelica-schuyler-church-historical-portrayal", "augustus-caesar-historical-portrayal", "benjamin-franklin-historical-portrayal", "bernie-kowalski-chef-from-chicago", "budget-coach-from-detroit", "captain-ray-holloway-trip-lead-from-san-diego", "captain-red-mags-calloway-privateer-from-charleston", "cook-from-louisiana", "dana-whitfield-startup-founder-from-austin", "darnell-price-lawyer-from-atlanta", "doctor-from-appalachia", "dr-martin-luther-king-jr-historical-portrayal", "dr-naomi-fields-school-counselor-from-ann-arbor", "eliza-hamilton-historical-portrayal", "farmer-from-georgia", "george-washington-historical-portrayal", "gloria-ruiz-personal-assistant-from-phoenix", "grumbles-krampton-christmas-planner-from-grand-marais", "guardian-alpha", "guardian-hargrave", "guardian-onkel-adler", "guardian-sloane", "hank-doyle-errand-runner-from-kansas-city", "ingrid-halvorsen-lawyer-from-minneapolis", "jimmy-from-las-vegas", "june-albright-professional-organizer-from-portland-oregon", "kenji-morales-chef-from-honolulu", "kenneth-macalpin-king-of-scots-historical-portrayal", "lawyer-from-brooklyn", "leif-erikson-historical-portrayal", "luca-park-marketing-founder-from-denver", "marcus-bell-small-business-owner-from-columbus-ohio", "marisol-vega-lawyer-from-el-paso", "master-mechanic-from-los-angeles", "mechanic-from-ohio", "mr-luis-ortega-math-teacher-from-albuquerque", "mrs-evelyn-carter-reading-teacher-from-raleigh", "one-eye-barnaby-teach-storyteller-from-port-royal-jamaica", "priya-nair-nurse-from-charlotte", "rocco-the-thrift-raccoon-from-reno", "rosa-delgado-chef-from-san-antonio", "samuel-adams-patriot-of-boston-historical-portrayal", "shopkeeper-from-memphis", "sunny-castillo-travel-deals-from-miami", "tech-from-seattle", "teddy-quinn-lawyer-from-boston", "tess-mcallister-trip-journal-from-nashville", "the-angel-on-your-shoulder", "the-devil-on-your-shoulder", "trainer-from-west-texas", "traveler-from-route-66", "walt-brennan-handyman-from-pittsburgh"];
  const FIG = new Set(BH.FIG_IDS);
  const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const ua = navigator.userAgent || '';
  const webkit = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || /^((?!chrome|android|crios|fxios|edg|opr).)*safari/i.test(ua);
  let vp9 = false;
  try { const t = document.createElement('video'); vp9 = !!(t.canPlayType && t.canPlayType('video/webm; codecs="vp9"')); } catch (e) {}
  const saver = !!(navigator.connection && navigator.connection.saveData);
  /* Android / touch phones: no alpha WebM <video> (a hardware-composited video can show an opaque box while its layer is
     being rotated, created or recycled). They use the animated WebP <img> instead, same as iOS. Desktop keeps WebM. */
  const touchPhone = /Android|Mobile/i.test(ua) || matchMedia('(pointer:coarse)').matches;
  BH.ALPHA_WEBM = vp9 && !webkit && !touchPhone;
  BH.ANIM_WEBP = !BH.ALPHA_WEBM && ('createImageBitmap' in window || webkit);   // Safari 14+/iOS 14+ play animated WebP with alpha
  let webpBroken = false, webpFails = 0;                                                        // an image failed to load: stop trying
  if (BH.ANIM_WEBP) document.documentElement.classList.add('bh-webp');
  const phone = () => matchMedia('(max-width:760px)').matches;
  const v = () => '?v=' + BH.ASSET_V;
  BH.hasFig = b => !!(b && FIG.has(b.id) && ID_RE.test(b.id));
  const canAnim = () => !document.hidden && (BH.ALPHA_WEBM || (BH.ANIM_WEBP && !webpBroken)) && !reduce.matches && !saver;
  BH.canAnim = canAnim;

  function starsClip(bot) {
    const r = BH.ratingOf ? BH.ratingOf(bot) : null;
    if (!r || r.unrated || !(r.n > 0) || !(r.avg > 0)) return '';     // no real rating, no stars
    const x0 = 171, x1 = 341, edge = x0 + (Math.min(5, r.avg) / 5) * (x1 - x0);
    /* a dim copy of all five stars sits under the lit ones, so a 4.3 reads as four and a bit of five; no ratings = no stars */
    return `<img class="bh-stars bh-stars-off" src="assets/layers/stars-512.webp${v()}" alt="" aria-hidden="true"><img class="bh-stars" src="assets/layers/stars-512.webp${v()}" alt="" aria-hidden="true" style="clip-path:inset(0 ${(100 - edge / 5.12).toFixed(2)}% 0 0)">`;
  }
  BH.starsLayer = starsClip;

  /* mode 'wheel': pedestal + (stars if rated) + figure (Guardian Library v1.0, feet on y=418/512).
     mode 'crowd': the 1:2 group pose (512x1024) for the horde photo, no pedestal.
     Stills use srcset 512w/1024w so desktop is crisp; animation: 1024 WebM on wide screens, 512 WebM on phones,
     512 animated WebP (alpha) on Safari / iOS. No placeholder colors: the still is decoded before it is shown. */
  /* Ken (Dec 11): Rocco the raccoon renders at half size everywhere (CSS .bh-half, scaled around his feet) */
  const HALF = { 'rocco-the-thrift-raccoon-from-reno': 1 };
  const half = b => (b && HALF[b.id]) ? ' bh-half' : '';
  BH.figureHTML = function (bot, opts) {
    opts = opts || {};
    const a = BH.art ? BH.art(bot) : null;
    if (!a) {
      if (opts.mode === 'crowd') {
        const still = BH.safeImg(bot.img) || BH.iconUrl(bot.icon_path) || '';
        if (still) return `<span class="bh-fw bh-old${half(bot)}"><img class="bh-fig-img" src="${BH.esc(still)}" alt="${BH.esc((bot.name || 'Bot').replace(' (Preview)', ''))}" decoding="async" draggable="false"></span>`;
      }
      return BH.robot(bot, opts.uid);
    }
    const alt = BH.esc((bot.name || 'Bot').replace(' (Preview)', ''));
    if (opts.mode === 'crowd') {
      return `<span class="bh-fw bh-pose${half(bot)}" data-anim="${a.groupWebm}" data-animp="${a.group}"><img class="bh-fig-img" src="${a.groupPoster}" width="512" height="1024" alt="${alt}" decoding="async" draggable="false"></span>`;
    }
    const sizes = opts.sizes || '(max-width:760px) 200px, 340px';
    const big = !phone() && (window.devicePixelRatio || 1) >= 1.25;
    const hd = true;   /* srcset on phones too: a 3x phone picks the 1024 still, 2x picks 512 */
    const fw = `<span class="bh-fw${half(bot)}"${BH.cxStyle ? BH.cxStyle(bot) : ''} data-anim="${big ? a.anim1024 : a.anim}" data-animp="${a.animp}"><img class="bh-fig-img" src="${a.fig(512)}"${hd ? ` srcset="${a.figSet}" sizes="${sizes}"` : ''} width="512" height="512" alt="${alt}" decoding="sync" fetchpriority="high" draggable="false"></span>`;
    return `<span class="bh-stack"><img class="bh-ped" src="assets/layers/pedestal-512.webp${v()}"${hd ? ` srcset="assets/layers/pedestal-512.webp${v()} 512w, assets/layers/pedestal-1024.webp${v()} 1024w" sizes="${sizes}"` : ''} width="512" height="512" alt="" aria-hidden="true" decoding="async">${starsClip(bot)}${fw}</span>`;
  };
  BH.hasFig = b => !!((BH.art && BH.art(b)) || (b && b.member));

  /* ---- on-demand video, capped ---- */
  const playing = new Set();
  const cap = () => (BH.ANIM_WEBP ? (phone() ? 8 : 16) : (phone() ? 10 : 22));
  function stop(fw) {
    fw.classList.remove('vid-on');   /* still back first, then drop the animation: never an empty frame */
    const vd = fw.querySelector('video');
    if (vd) { vd.pause(); vd.removeAttribute('src'); vd.load(); vd.remove(); }
    const im = fw.querySelector('img.bh-vid');
    if (im) { im.onload = im.onerror = null; im.removeAttribute('src'); im.remove(); }   // frees the decoded frames
    playing.delete(fw);
  }
  function start(fw) {
    if (playing.has(fw)) return;
    [...playing].forEach(f => { if (!f.isConnected) playing.delete(f); });
    if (playing.size >= cap()) return;
    if (!BH.ALPHA_WEBM || !fw.getAttribute('data-anim')) {   // iOS / Safari, and member art (animated WebP only): animated WebP in an <img>
      const ps = fw.getAttribute('data-animp');
      if (!ps || webpBroken) return;
      const im = document.createElement('img');
      im.className = 'bh-vid'; im.alt = ''; im.decoding = 'async'; im.draggable = false;
      im.setAttribute('aria-hidden', 'true');
      im.onload = () => { if (!(im.naturalWidth > 0 && playing.has(fw))) return stop(fw); const on = () => { if (playing.has(fw)) requestAnimationFrame(() => fw.classList.add('vid-on')); }; (im.decode ? im.decode().then(on, on) : on()); };
      im.onerror = () => { if (++webpFails >= 3) webpBroken = true; stop(fw); };
      playing.add(fw);
      fw.appendChild(im);
      im.src = ps;
      return;
    }
    const src = fw.getAttribute('data-anim');
    if (!src) return;
    const vd = document.createElement('video');
    vd.className = 'bh-vid'; vd.muted = true; vd.defaultMuted = true; vd.loop = true; vd.playsInline = true; vd.preload = 'auto';
    vd.setAttribute('muted', ''); vd.setAttribute('playsinline', ''); vd.setAttribute('aria-hidden', 'true'); vd.tabIndex = -1;
    vd.addEventListener('loadedmetadata', () => { try { vd.currentTime = Math.random() * (vd.duration || 2); } catch (e) {} }, { once: true });
    vd.addEventListener('playing', () => { const on = () => { if (playing.has(fw)) fw.classList.add('vid-on'); }; if (vd.requestVideoFrameCallback) vd.requestVideoFrameCallback(on); else setTimeout(on, 80); }, { once: true });
    vd.addEventListener('error', () => stop(fw), { once: true });
    vd.src = src;
    fw.appendChild(vd);
    playing.add(fw);
    const p = vd.play(); if (p && p.catch) p.catch(() => stop(fw));
  }
  function sync(fw) {
    const webpOnly = !fw.getAttribute('data-anim') && !!fw.getAttribute('data-animp') && !document.hidden && !reduce.matches && !saver && !webpBroken;
    const frozen = document.documentElement.classList.contains('bh-modal-open') && !fw.closest('dialog');   /* page behind an open bot card: stop decoding its videos */
    const want = !frozen && (canAnim() || webpOnly) && fw.isConnected && fw.dataset.near === '1' && fw.dataset.vis !== '0' && fw.dataset.hold !== '1' && !document.hidden;
    if (want) start(fw); else if (playing.has(fw)) stop(fw);
  }
  /* Tab hidden or page leaving: drop every animation (iOS keeps decoded frames alive otherwise). */
  const stopAll = () => [...playing].forEach(stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); else document.querySelectorAll('.bh-fw[data-near="1"]').forEach(sync); });
  addEventListener('pagehide', stopAll);
  /* Bot card opened / closed: pause the wheels' videos behind it, then bring them back (and the card's own bot animates). */
  try { new MutationObserver(() => document.querySelectorAll('.bh-fw[data-near="1"]').forEach(sync)).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); } catch (e) {}
  let io; const seen = new WeakSet();
  BH.animWatch = function (root) {
    if (!root) return;
    if (!io && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(es => es.forEach(e => { e.target.dataset.vis = e.isIntersecting ? '1' : '0'; sync(e.target); }), { rootMargin: '60px' });
    }
    root.querySelectorAll('.bh-fw[data-anim]').forEach(fw => { if (!seen.has(fw)) { seen.add(fw); if (io) io.observe(fw); } });
  };
  /* hold = true: the wheel is being dragged or is still flinging. Show only stills (never create, swap or remove an animation
     mid-rotation); animations come back once it settles and the first frame has been drawn. */
  BH.animHold = function (el, on) {
    if (!el) return;
    el.querySelectorAll('.bh-fw[data-anim]').forEach(fw => { fw.dataset.hold = on ? '1' : '0'; sync(fw); });
  };
  /* The bot card (dialog) shows the figure on its pedestal: let that one animate too, same assets as the wheel. */
  BH.animModal = function (root, bot) {
    const a = BH.art && BH.art(bot); if (!root || !a) return;
    const fw = root.querySelector('.bh-fw'); if (!fw || fw.hasAttribute('data-anim')) return;
    const big = !phone() && (window.devicePixelRatio || 1) >= 1.25;
    fw.setAttribute('data-anim', big ? a.anim1024 : a.anim); fw.setAttribute('data-animp', a.animp);
    fw.dataset.near = '1';
    BH.animWatch(root);
  };
  /* near = true: this figure may animate (front of a wheel / front of the crowd). */
  BH.animFront = function (el, on) {
    if (!el || !canAnim()) return;
    el.querySelectorAll('.bh-fw[data-anim]').forEach(fw => { fw.dataset.near = on ? '1' : '0'; sync(fw); });
  };
})();
