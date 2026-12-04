/* Animated icons for wheels and the horde crowd.
   Art: drop a file in assets/anim/ named exactly after the bot slug, then add one line to BH.ANIM_ICONS.
   Preferred: assets/anim/<slug>.webp  (animated WebP, transparent).
   Also accepted: assets/anim/<slug>.webm or .mp4 (muted, looping, playsinline; still icon is the poster).
   If a slug is missing from the map, the still statue (assets/real/<slug>-512.webp or -256.webp) is used.
   Phone-friendly: videos lazy-load and only play when visible / near the front of a wheel.
   prefers-reduced-motion always uses the still. */
(function () {
  if (!window.BH) return;
  BH.ASSET_V = BH.ASSET_V || '202612041125';
  /* slug -> path under the site root. Add entries when Art's files land. */
  BH.ANIM_ICONS = {
    /* 'guardian-alpha': 'assets/anim/guardian-alpha.webp', */
  };

  const ANIM_RE = /^assets\/anim\/[A-Za-z0-9._-]+\.(webp|webm|mp4)$/;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  BH.animFor = function (slug) {
    const p = BH.ANIM_ICONS && BH.ANIM_ICONS[slug];
    if (typeof p !== 'string' || p.indexOf('..') !== -1 || !ANIM_RE.test(p)) return null;
    const v = BH.ASSET_V ? ((p.indexOf('?') >= 0 ? '&' : '?') + 'v=' + BH.ASSET_V) : '';
    return { src: p + v, kind: /\.(webm|mp4)$/i.test(p) ? 'video' : 'img' };
  };

  BH.figureHTML = function (bot, opts) {
    opts = opts || {};
    const still = BH.safeImg(bot.img) || BH.iconUrl(bot.icon_path) || '';
    const alt = BH.esc((bot.name || 'Bot').replace(' (Preview)', ''));
    const anim = (!reduce.matches && still && typeof BH.animFor === 'function') ? BH.animFor(bot.id) : null;
    if (anim && anim.kind === 'video') {
      return `<video class="bh-fig-media" muted loop playsinline preload="none" poster="${BH.esc(still)}" data-anim-src="${BH.esc(anim.src)}" aria-label="${alt}"></video>`;
    }
    if (anim && anim.kind === 'img') {
      return `<img class="bh-fig-media" src="${BH.esc(anim.src)}" alt="${alt}" width="256" height="256" decoding="async" loading="lazy">`;
    }
    if (opts.plain && still) {
      return `<img class="bh-fig-media" src="${BH.esc(still)}" alt="${alt}" width="256" height="256" decoding="async" loading="lazy">`;
    }
    return BH.robot(bot, opts.uid);
  };

  /* Play/pause looping videos only when they are on screen (and, for wheels, near the front). */
  let io;
  function ensureIO() {
    if (io || !('IntersectionObserver' in window)) return io;
    io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        const v = en.target;
        const src = v.getAttribute('data-anim-src');
        if (!src) return;
        if (en.isIntersecting && v.dataset.animOff !== '1') {
          if (v.getAttribute('src') !== src) v.src = src;
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      });
    }, { rootMargin: '80px', threshold: 0.15 });
    return io;
  }
  BH.animWatch = function (root) {
    const box = root || document;
    const obs = ensureIO();
    if (!obs) return;
    box.querySelectorAll('video.bh-fig-media[data-anim-src]').forEach(v => obs.observe(v));
  };
  BH.animFront = function (el, on) {
    if (!el) return;
    el.querySelectorAll('video.bh-fig-media').forEach(v => {
      v.dataset.animOff = on ? '' : '1';
      const src = v.getAttribute('data-anim-src');
      if (on && src) {
        if (v.getAttribute('src') !== src) v.src = src;
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  };
})();
