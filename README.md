# BotHorde site prototype (local preview only)
Plain HTML/CSS/JS, no build step, no libraries. Run: `python3 -m http.server 8080` here, open http://localhost:8080/
Everything is MOCKED (localStorage): sign-in, membership, purchases, ratings, listings, dashboard layout. No real auth or payments.

- All bot data: `js/data.js` (10 sample bots). Set `img` + `imgMode` ('statue' | 'billboard' | 'medallion') to show a 2D image; `img: null` falls back to procedural SVG figures in `js/robot.js`.
- Art assets: `assets/bots/*.jpg` (512px), `assets/badge/` (Ken Fox Customs emblem), `assets/hero-1280.jpg` + `hero-900.jpg` (source art is 1280px wide, not upscaled).
- Pages: index, signin, dashboard, sell, checkout, terms, privacy, seller-terms (legal pages are drafts).
- Not published anywhere. No GitHub repo created.
