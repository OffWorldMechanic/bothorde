/* Flagship bot showcase pages, Dec 17 2026.
   The hero <video> plays the alpha WebM. Safari / iOS and touch phones can't reliably show alpha WebM (it can render as an
   opaque box), so there the poster image is swapped for the animated WebP (class flag-webp, see css/flagship.css).
   prefers-reduced-motion always shows the still poster (CSS). No inline script, CSP-safe. */
(function () {
  var heroes = document.querySelectorAll('.flag-hero:not(.flag-hero-legacy)');
  if (!heroes.length) return;
  var ua = navigator.userAgent || '';
  var webkit = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || /^((?!chrome|android|crios|fxios|edg|opr).)*safari/i.test(ua);
  var touchPhone = /Android|Mobile/i.test(ua) || matchMedia('(pointer:coarse)').matches;
  var vp9 = false;
  try { var t = document.createElement('video'); vp9 = !!(t.canPlayType && t.canPlayType('video/webm; codecs="vp9"')); } catch (e) {}
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (vp9 && !webkit && !touchPhone) return;
  for (var i = 0; i < heroes.length; i++) {
    var h = heroes[i], still = h.querySelector('.flag-still'), fb = h.querySelector('.flag-fallback');
    if (!still || !fb) continue;
    if (!reduce) still.src = fb.getAttribute('src');
    h.classList.add('flag-webp');
    var v = h.querySelector('video'); if (v) { try { v.pause(); } catch (e) {} }
  }
})();
