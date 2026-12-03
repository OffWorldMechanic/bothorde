/* BotHorde prototype — SAMPLE DATA ONLY. Replace with real catalog from backend later. */
window.BH = window.BH || {};
/* EARLY ACCESS SIGN-UP. One-line swap: paste the public subscribe/embed form POST URL of the BotHorde newsletter here
   (e.g. a Beehiiv subscribe form). While this is '' the form only saves emails in THIS browser (localStorage 'bh_waitlist'). */
BH.EARLY_ACCESS_URL = '';
BH.SITE = 'https://bothorde.com';
BH.CATS = {
  guardian: { name: 'Guardian Bots', price: 5, blurb: 'The manager bot. Drop it on your main bot and it runs the rest of your horde.' },
  bots:     { name: 'Bots and Bot Teams', price: 2, blurb: 'Specialist bots and ready-made teams for your Guardian to bring in.' }
};
/* ------------------------------------------------------------------------------------------
   THE ONLY PLACE BOT DATA LIVES. All entries are SAMPLE DATA (sample: true).
   Figure art: `fig` picks a procedural SVG figurine (js/robot.js). To swap in Art's statue render,
   set `img: 'assets/bots/<file>.jpg'` (2D image). `imgMode` picks how it is shown:
     'statue'    (default) Art's full statue render, with a live gold-star plate on its base
     'billboard' flat image on a framed panel standing on the procedural pedestal
     'medallion' round image in a glowing rim on the pedestal (good for seller-uploaded icons)
   Set `img: null` to fall back to the procedural SVG figurine. No other code needs to change.
   ------------------------------------------------------------------------------------------ */
BH.BOTS = [
  { id: 'king-guardian',  role: 'king',       fig: 'king',     cat: 'guardian', name: 'King Guardian',  rarity: 'legendary', r: 4.9, n: 312, img: 'assets/bots/king-guardian.jpg', imgMode: 'statue',
    desc: 'The manager bot. Delegates to your other bots instead of doing the work itself.', art: { c1: '#ffd400', c2: '#ff6a00', eye: '#19e3ff' } },
  { id: 'queen-guardian', role: 'queen',      fig: 'queen',    cat: 'guardian', name: 'Queen Guardian', rarity: 'epic',      r: 4.6, n: 141, img: 'assets/bots/queen-guardian.jpg', imgMode: 'statue',
    desc: 'The premium Guardian with smarter routing across a bigger roster.', art: { c1: '#ff2d95', c2: '#7a1fff', eye: '#ffd400' } },
  { id: 'import-mechanic', role: 'mechanic',  fig: 'mechanic', cat: 'bots', name: 'Import Mechanic', rarity: 'rare', r: 4.7, n: 86, img: 'assets/bots/import-mechanic.jpg', imgMode: 'statue',
    desc: 'Troubleshooting for imported cars, from warning lights to maintenance schedules.', art: { c1: '#ff3b30', c2: '#ffd400', eye: '#14110f' } },
  { id: 'truck-mechanic', role: 'mechanic',  fig: 'truckmech', cat: 'bots', name: 'Truck Mechanic', rarity: 'rare', r: 4.5, n: 64, img: 'assets/bots/truck-mechanic.jpg', imgMode: 'statue',
    desc: 'Pickups, diesels, towing and hauling trouble, explained in plain shop talk.', art: { c1: '#2b6bff', c2: '#19e3ff', eye: '#b6ff00' } },
  { id: 'finance-bot',    role: 'finance',    fig: 'finance',  cat: 'bots', name: 'Finance Bot', rarity: 'common', r: 4.4, n: 128, img: 'assets/bots/finance-bot.jpg', imgMode: 'statue',
    desc: 'Budgets, expense tracking and plain-English money explainers.', art: { c1: '#b6ff00', c2: '#00a86b', eye: '#14110f' } },
  { id: 'sales-bot',      role: 'sales',      fig: 'sales',    cat: 'bots', name: 'Sales Bot', rarity: 'common', r: 4.1, n: 77, img: 'assets/bots/sales-bot.jpg', imgMode: 'statue',
    desc: 'Outreach, pitches and follow-ups with a hype-man voice.', art: { c1: '#19e3ff', c2: '#2b6bff', eye: '#ffd400' } },
  { id: 'chef-bot',       role: 'chef',       fig: 'chef',     cat: 'bots', name: 'Chef Bot', rarity: 'common', r: 4.3, n: 95, img: 'assets/bots/chef-bot.jpg', imgMode: 'statue',
    desc: 'Recipes, meal plans and kitchen rescues from whatever is in your fridge.', art: { c1: '#f4ead8', c2: '#ff6a00', eye: '#14110f' } },
  { id: 'fitness-coach',  role: 'fitness',    fig: 'fitness',  cat: 'bots', name: 'Fitness Coach', rarity: 'common', r: 4.2, n: 58, img: 'assets/bots/fitness-coach.jpg', imgMode: 'statue',
    desc: 'Workout plans and motivation with a street-corner swagger.', art: { c1: '#ff7a00', c2: '#ff2d95', eye: '#14110f' } },
  { id: 'real-estate-bot', role: 'realestate', fig: 'realtor', cat: 'bots', name: 'Real Estate Bot', rarity: 'rare', r: 3.9, n: 41, img: 'assets/bots/real-estate-bot.jpg', imgMode: 'statue',
    desc: 'Listings, comps and buyer-or-seller checklists in plain language.', art: { c1: '#a56bff', c2: '#ff2d95', eye: '#b6ff00' } },
  { id: 'coder-bot',      role: 'coder',      fig: 'coder',    cat: 'bots', name: 'Coder Bot', rarity: 'epic', r: 4.8, n: 203, img: 'assets/bots/coder-bot.jpg', imgMode: 'statue',
    desc: 'Explains, reviews and debugs code without the lecture.', art: { c1: '#1f8bff', c2: '#7a1fff', eye: '#b6ff00' } }
].map(b => Object.assign({ author: 'Ken Fox Customs', sample: true, price: BH.CATS[b.cat].price }, b));

BH.RARITY = { common: '#19e3ff', rare: '#b6ff00', epic: '#ff2d95', legendary: '#ffd400' };
BH.MEMBERSHIP = { price: 4 };
BH.tc = b => BH.RARITY[b.rarity] || '#ff2d95';
BH.byId = id => BH.BOTS.find(b => b.id === id);
BH.money = n => '$' + Number(n).toFixed(Number.isInteger(+n) ? 0 : 2);

/* Sample stat bars (placeholder numbers, 0-100). */
BH.STATNAMES = { guardian: ['Command', 'Routing', 'Memory'], bots: ['Know-how', 'Personality', 'Versatility'] };
BH.stats = function (b) {
  let h = 0; for (const ch of b.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const base = { common: 58, rare: 70, epic: 80, legendary: 88 }[b.rarity] || 60;
  return BH.STATNAMES[b.cat].map((n, i) => [n, Math.min(99, base + ((h >> (i * 4)) % 12))]);
};

/* Role figures (Guardians are chess king/queen; everything else is a custom robot figurine) */
BH.ROLES = { king: 'Guardian · King', queen: 'Guardian · Queen', mechanic: 'Mechanic', finance: 'Finance', sales: 'Sales', chef: 'Chef', fitness: 'Fitness', realestate: 'Real Estate', coder: 'Coder' };
/* Ratings: 1-5 stars only, no text. One rating per registered account per file (mock, stored in this browser). */
BH.ratingOf = function (b) {
  if (!b.id) return { avg: b.r || 0, n: 0, mine: 0 };
  const all = JSON.parse(localStorage.getItem('bh_ratings') || '{}'), u = JSON.parse(localStorage.getItem('bh_user') || 'null') || { email: 'guest' };
  const mine = all[u.email] ? all[u.email][b.id] || 0 : 0;
  const n = (b.n || 0) + (mine ? 1 : 0), avg = n ? ((b.r || 0) * (b.n || 0) + mine) / n : 0;
  return { avg: +avg.toFixed(2), n, mine };
};
BH.rate = function (id, stars) {
  const u = JSON.parse(localStorage.getItem('bh_user') || 'null') || { email: 'guest' };
  const all = JSON.parse(localStorage.getItem('bh_ratings') || '{}'); all[u.email] = all[u.email] || {};
  if (all[u.email][id]) return 'already';
  all[u.email][id] = stars; localStorage.setItem('bh_ratings', JSON.stringify(all)); return 'ok';
};
