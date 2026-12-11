/* BotHorde steampunk background (Art, Dec 10 2026). Replaces the galaxy background.
   One fixed layer behind every page: a portrait crop on phones, a wide crop on desktop (background-size: cover, never stretched).
   A second, very slow drifting haze layer adds depth. No canvas, no per-frame JS: CSS transforms only.
   Paused when the tab is hidden; prefers-reduced-motion shows a still background. */
(function () {
  if (window.__bhSpace) return; window.__bhSpace = 1;
  const d = document;
  d.documentElement.classList.add('bh-space-on');
  const put = () => {
    if (d.querySelector('.bh-bg')) return;
    const bg = d.createElement('div'); bg.className = 'bh-bg'; bg.setAttribute('aria-hidden', 'true');
    const hz = d.createElement('div'); hz.className = 'bh-haze'; bg.appendChild(hz);
    d.body.insertBefore(bg, d.body.firstChild);
  };
  if (d.body) put(); else d.addEventListener('DOMContentLoaded', put);
})();
