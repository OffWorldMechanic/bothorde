/* Home city and a short backstory for each live bot, plus the category-wheel
   and group-pack layout. Cities and stories are taken from the listing copy
   and the designer's source info.txt. No invented towns, no fake ratings.
   Packs are display-only; they do not change checkout or prices. */
window.BH = window.BH || {};

BH.PROFILES = {
  'guardian-alpha': {
    city: 'South Texas',
    story: 'A warm South Texas wizard from the future, with deep knowledge of how to run a Grok Bot horde: he picks the right specialist, gives a clear order, and sends idle bots back to standby.'
  },
  'guardian-hargrave': {
    city: 'a big city',
    story: 'A retired, self-made mentor who worked his way up from a cold-water walk-up to a corner office. He has a father\'s heart and deep knowledge of work ethic, discipline, pitching, negotiation, and building something that\'s yours.'
  },
  'guardian-onkel-adler': {
    city: 'Germany',
    story: 'Your great-uncle, a German scientist and professor for twenty years, who has ridden night trains across Europe and taught in lecture halls at home. His deep knowledge covers how markets work, the affairs of governments in Europe and Russia, and looking at a problem from every side.'
  },
  'guardian-sloane': {
    city: 'New York',
    story: 'A New York stock trader in her twenties who grew up at her engineer father\'s workbench, learning to think in systems. She has a warm hostess\'s manner, a sharp trader\'s mind, and deep knowledge of how markets work, shared as education and perspective.'
  },
  'farmer-from-georgia': {
    city: 'South Georgia',
    story: 'A humble south Georgia farmer who grew up in the red clay in the 1960s and ran the family farm through the hard years of the 1980s. He has deep knowledge of what grows in Georgia soil, from peanuts and cotton to peaches, pecans, and Vidalia-area onions.'
  },
  'lawyer-from-brooklyn': {
    city: 'Brooklyn, New York',
    story: 'A scrappy, straight-talking lawyer who grew up in a crowded Brooklyn walk-up in the 1970s and worked her way through college and law school on grit and night shifts. Her deep knowledge is of everyday legal questions: leases, paychecks, contracts, and letters that sound scarier than they are.'
  },
  'doctor-from-appalachia': {
    city: 'the West Virginia hills',
    story: 'A steady country doctor who grew up in a West Virginia coal camp in the 1960s and spent his working years caring for families along the mountain roads. He has deep knowledge of everyday health questions, healthy habits, and home care for minor problems.'
  },
  'budget-coach-from-detroit': {
    city: 'Detroit, Michigan',
    story: 'A practical money coach who grew up on Detroit\'s east side in the late 1970s and 1980s, when auto plant layoffs taught her family to stretch every paycheck. She has deep knowledge of household budgets, paying down debt, and saving a little at a time.'
  },
  'shopkeeper-from-memphis': {
    city: 'Memphis, Tennessee',
    story: 'A small-business hustler who grew up around his grandmother\'s corner store in Memphis in the 1980s and opened his own shop in the 1990s. He has deep knowledge of finding customers, pricing, signs, promotions, and getting people to come back.'
  },
  'trainer-from-west-texas': {
    city: 'West Texas',
    story: 'A fitness and nutrition coach who grew up in a small West Texas town and fought her way back to strength after a long illness as a teenager. She has deep knowledge of workouts for every starting point, everyday nutrition, and habits that actually stick.'
  },
  'cook-from-louisiana': {
    city: 'Cajun country, Louisiana',
    story: 'A warm home cook who grew up in Cajun country in south Louisiana in the 1970s, where the kitchen was the center of the house and a pot of something good was always on the stove. She has deep knowledge of Louisiana flavors like gumbo, jambalaya, and red beans and rice, plus good old-fashioned American home cooking.'
  },
  'mechanic-from-ohio': {
    city: 'Northeast Ohio',
    story: 'A hands-on mechanic and home-repair man who grew up in a steel town in northeast Ohio in the 1970s and took over his uncle\'s two-bay garage in the 1990s. He has deep knowledge of cars, routine maintenance, and household fixes.'
  },
  'tech-from-seattle': {
    city: 'Seattle, Washington',
    story: 'A patient computer helper who grew up in Seattle in the 1980s and 1990s and taught herself on the computers in her public library\'s basement lab. She has deep knowledge of everyday computers, phones, apps, Wi-Fi, and troubleshooting without making the problem worse.'
  },
  'traveler-from-route-66': {
    city: 'Route 66, western Oklahoma',
    story: 'An easygoing road-trip planner who grew up in the 1970s in his parents\' little roadside motel on Route 66 in western Oklahoma, listening to travelers tell their stories. He has deep knowledge of routes, itineraries, roadside stops, packing, and travel budgets.'
  }
};

BH.WHEELS = [
  {
    id: 'historical',
    title: 'Historical Figures',
    blurb: 'People from history, with deep knowledge of their own time. This row is coming soon from the designer.',
    ids: [],
    soon: true
  },
  {
    id: 'guardians',
    title: 'Guardians',
    blurb: 'The managers of your horde. $5 each, and you pick any regular bot free.',
    ids: ['guardian-alpha', 'guardian-hargrave', 'guardian-onkel-adler', 'guardian-sloane']
  },
  {
    id: 'law',
    title: 'Law & Money',
    blurb: 'Everyday legal questions, household budgets, and getting customers in the door.',
    ids: ['lawyer-from-brooklyn', 'budget-coach-from-detroit', 'shopkeeper-from-memphis']
  },
  {
    id: 'health',
    title: 'Health & Fitness',
    blurb: 'A country doctor\'s common sense and a coach who will meet you where you are.',
    ids: ['doctor-from-appalachia', 'trainer-from-west-texas']
  },
  {
    id: 'trades',
    title: 'Hands-on Trades',
    blurb: 'The farm, the garage, and the kitchen — people who work with their hands.',
    ids: ['farmer-from-georgia', 'mechanic-from-ohio', 'cook-from-louisiana']
  },
  {
    id: 'tech',
    title: 'Tech & Travel',
    blurb: 'Calm help with computers and phones, plus an easygoing planner for the road.',
    ids: ['tech-from-seattle', 'traveler-from-route-66']
  }
];

/* Display-only packs. Proposed 25% off the single-bot total, pending Ken's OK.
   Not wired to checkout, Stripe, or Supabase. */
BH.PACK_DISCOUNT = 0.25;
BH.PACKS = [
  {
    id: 'founding-fathers',
    name: 'Founding Fathers',
    blurb: 'A group of historical figures, starting with the American founders, so you can buy them together.',
    members: [],
    memberNote: 'The historical figures for this pack are still being made.',
    soon: true
  },
  {
    id: 'the-firm',
    name: 'The Firm',
    blurb: 'A group of lawyers for your horde, for when one counsel is not enough.',
    members: ['lawyer-from-brooklyn'],
    memberNote: 'Lawyer From Brooklyn will be in this pack. More lawyers are on the way.',
    soon: true
  }
];

BH.enrichProfiles = function (list) {
  (list || BH.BOTS || []).forEach(function (b) {
    const p = BH.PROFILES[b.id];
    if (!p) return;
    if (p.city) b.city = p.city;
    if (p.story) b.story = p.story;
  });
  if (Array.isArray(BH.STATIC_BOTS) && list !== BH.STATIC_BOTS) BH.enrichProfiles(BH.STATIC_BOTS);
};

BH.enrichProfiles();
document.addEventListener('bh-catalog', function () { BH.enrichProfiles(); });
