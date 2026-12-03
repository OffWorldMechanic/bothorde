# BotHorde site (static HTML/CSS/JS, GitHub Pages)
Plain HTML/CSS/JS, no build step, no libraries. Local: `python3 -m http.server 8080`, open http://localhost:8080/
Live: https://bothorde.com (GitHub Pages, `main` branch of OffWorldMechanic/bothorde).

Status: **early access preview.** Bots shown are sample data; accounts, checkout and seller upload are not connected yet.
Ratings, the dashboard preview and the sell form are stored in the visitor's browser (localStorage) only.

## TODO (needs Ken): connect the early access list
`js/data.js` -> `BH.EARLY_ACCESS_URL = ''`. At launch prep no BotHorde newsletter existed in Beehiiv (only "Mystery Creations").
Until a BotHorde subscribe form exists and its public POST URL is pasted into that one line, sign-ups are ONLY saved in the
visitor's own browser (`localStorage.bh_waitlist`) and **nobody receives them**. No API keys ever go in client code.
The form POSTs `email`, `referring_site`, `utm_source`, `utm_medium`, `utm_campaign` to that URL via a hidden iframe.

## Pieces
- Bot data: `js/data.js` (10 sample bots). Art: `assets/bots/*.jpg` (512px), `assets/bots/t/*.jpg` (240px, used by the lite ring on phones).
- Shared UI, early-access form, share (Web Share API + copy fallback): `js/app.js`. Ring: `js/ring.js` (lite mode on phones, pauses off-screen).
- Share links: `index.html?bot=<id>` opens that bot's card. utm_* params are kept (first touch) and sent with sign-ups.
- Share image `assets/share-preview-1200x630.jpg`, tab icons `favicon.ico`/`favicon-*.png`, `apple-touch-icon.png`, `site.webmanifest` (from Art), teaser `assets/bothorde-teaser.mp4` (compressed, plays muted when scrolled into view; poster only on reduced-motion).
- Pages: index, designers, sell, signin (early access), checkout (early access), dashboard (preview, noindex), terms, privacy, seller-terms (drafts).
