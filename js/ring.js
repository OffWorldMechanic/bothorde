/* Draggable / scrollable 3D ring using plain CSS 3D transforms (no libraries, very light).
   Returns { set(bots) } so search and filters can swap what is on the ring. */
BH.initRing = function (stage, initial, onOpen) {
  const ring = stage.querySelector('.ring3d'), now = document.getElementById('ringNow');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* LITE mode (phones / coarse pointers / low-core devices): smaller 240px images, no per-item filters, render only when something moves */
  const lite = matchMedia('(max-width:760px), (pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
  if (lite) stage.classList.add('lite');
  let visible = true, dirty = true;
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; dirty = true; }, { rootMargin: '120px' }).observe(stage);
  const thumb = b => (lite && b.img) ? Object.assign({}, b, { img: (b.img.indexOf('assets/real/') === 0 ? b.img.replace('-512.webp', '-256.webp') : b.img.replace('assets/bots/', 'assets/bots/t/')) }) : b;
  let bots = [], items = [], step = 60;
  let angle = 0, vel = reduce ? 0 : -420, dragging = false, lastX = 0, lastT = 0, moved = 0, idleAt = 0, R = 300, front = -1;
  const auto = reduce ? 0 : 7; // deg / second

  function build(list) {
    bots = list; ring.innerHTML = ''; front = -1;
    step = 360 / Math.max(list.length, 6);
    dirty = true; items = list.map(b => {
      const el = document.createElement('button');
      el.className = 'item'; el.style.setProperty('--tc', BH.tc(b));
      el.setAttribute('aria-label', `${BH.esc(b.name)}, ${BH.money(b.price)} — open bot card`);
      el.innerHTML = `<span class="tile">${BH.robot(thumb(b), 'r' + b.id)}${BH.gem(b)}</span><span class="lbl">${BH.esc(b.name.replace(' (Preview)', ''))}<br><b>${BH.money(b.price)}</b></span>`;
      el.addEventListener('click', () => { if (moved > 6) return; onOpen(b.id); });
      ring.appendChild(el); return el;
    });
    if (!list.length && now) now.textContent = 'No bots match your search';
    render();
  }
  function size() {
    const w = stage.clientWidth;
    const mobile = matchMedia('(max-width:760px)').matches;
    R = Math.max(150, Math.min(360, w * 0.33));
    let isz = Math.max(92, Math.min(150, R * 0.44));
    if (mobile) { R *= 1.5; isz *= 1.5; }
    stage.style.setProperty('--isz', isz + 'px');
    stage.style.setProperty('--floor', Math.round(R * 2.15) + 'px');
  }
  size(); addEventListener('resize', size);

  let lastA = NaN;
  function render() {
    if (angle === lastA && !dirty) return; lastA = angle; dirty = false;
    let best = -2, bi = -1;
    items.forEach((el, i) => {
      const th = angle + i * step, r = th * Math.PI / 180, c = Math.cos(r), depth = (c + 1) / 2;
      el.style.transform = `translate3d(${(Math.sin(r) * R * 1.25).toFixed(1)}px,0,${(c * R).toFixed(1)}px) rotateY(${(-Math.sin(r) * 26).toFixed(1)}deg) scale(${(0.8 + 0.28 * depth).toFixed(3)})`;
      el.style.opacity = (0.28 + 0.72 * depth).toFixed(2);
      if (!lite) el.style.filter = c < 0 ? `brightness(${(0.55 + 0.45 * depth).toFixed(2)})` : 'none';
      el.style.pointerEvents = c < -0.25 ? 'none' : 'auto';
      el.tabIndex = c > 0.5 ? 0 : -1;
      if (c > best) { best = c; bi = i; }
    });
    if (bi !== front && bi >= 0) { front = bi; const b = bots[bi]; if (now) now.textContent = `${b.name.replace(' (Preview)', '')} · ${BH.money(b.price)}`; }
  }
  let last = performance.now();
  function tick(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (!dragging) {
      angle += vel * dt; vel *= Math.pow(0.04, dt);
      if (Math.abs(vel) < 2) vel = 0;
      if (visible && t > idleAt && auto && !document.hidden && !document.querySelector('dialog[open]')) angle += auto * dt;
    }
    if (visible) render(); requestAnimationFrame(tick);
  }
  const bump = () => { idleAt = performance.now() + 3500; };

  stage.addEventListener('pointerdown', e => { dragging = true; moved = 0; lastX = e.clientX; lastT = performance.now(); vel = 0; stage.classList.add('drag'); bump(); });
  addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastX, n_ = performance.now(), dt = Math.max(1, n_ - lastT) / 1000;
    moved += Math.abs(dx); lastX = e.clientX; lastT = n_;
    const dA = dx * 0.35; angle += dA; vel = dA / dt * 0.8; bump();
  });
  const end = () => { if (!dragging) return; dragging = false; stage.classList.remove('drag'); bump(); setTimeout(() => { moved = 0; }, 0); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  stage.addEventListener('wheel', e => {
    e.preventDefault(); const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    vel = Math.max(-260, Math.min(260, vel + d * 0.6)); bump();
  }, { passive: false });
  stage.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') rotateBy(1); else if (e.key === 'ArrowRight') rotateBy(-1); });
  function rotateBy(dir) {
    const target = Math.round((angle + dir * step) / step) * step;
    vel = 0; const from = angle, t0 = performance.now(); dragging = true; bump();
    (function anim(t) { const k = Math.min(1, (t - t0) / 380), e = 1 - Math.pow(1 - k, 3); angle = from + (target - from) * e; if (k < 1) requestAnimationFrame(anim); else dragging = false; })(t0);
  }
  document.getElementById('ringPrev')?.addEventListener('click', () => rotateBy(1));
  document.getElementById('ringNext')?.addEventListener('click', () => rotateBy(-1));
  document.getElementById('ringOpen')?.addEventListener('click', () => { if (bots[front]) onOpen(bots[front].id); });
  build(initial); requestAnimationFrame(tick);
  return { set(list) { vel = reduce ? 0 : -200; angle = 0; build(list); bump(); } , redraw() { build(bots); } };
};
