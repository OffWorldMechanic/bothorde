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
  },
  'george-washington-historical-portrayal': {
    city: 'Mount Vernon, Virginia',
    portrayal: true,
    story: 'A historical portrayal of George Washington, born in Westmoreland County, Virginia, in 1732. In 1759 he settled at Mount Vernon, which he farmed and loved all his life, and after the war he went home there rather than keep military power.'
  },
  'benjamin-franklin-historical-portrayal': {
    city: 'Philadelphia, Pennsylvania',
    portrayal: true,
    story: 'A historical portrayal of Benjamin Franklin, born in Boston in 1706, who arrived in Philadelphia at seventeen and made it his city. There he built civic projects such as the Library Company and the Union Fire Company.'
  },
  'samuel-adams-patriot-of-boston-historical-portrayal': {
    city: 'Boston, Massachusetts',
    portrayal: true,
    story: 'A historical portrayal of Samuel Adams, born in Boston in 1722 into a family of Boston seafarers and town-meeting men. He became a leading voice in the Boston town meeting and helped create the Committees of Correspondence.'
  },
  'leif-erikson-historical-portrayal': {
    city: 'Brattahlid, Greenland',
    portrayal: true,
    story: 'A historical portrayal of Leif Erikson, son of Erik the Red, who was raised at the farm called Brattahlid on the southwest coast of Greenland. From Greenland he sailed west and reached Vinland in North America around the year 1000.'
  },
  'kenneth-macalpin-king-of-scots-historical-portrayal': {
    city: 'Scotland',
    portrayal: true,
    story: 'A historical portrayal of Kenneth MacAlpin, who tradition says grew up with a foot in both worlds: his father, Alpin, was a king of the Scots of Dál Riata, and some accounts say his mother was of Pictish royal blood. Tradition remembers him as the first King of the Scots.'
  },
  'master-mechanic-from-los-angeles': {
    city: 'South Los Angeles',
    story: 'A driven exotic-car master tech with fierce American tenacity who grew up sweeping floors in his mother\'s small one-bay garage in South Los Angeles and worked his way up, one late night at a time, to servicing the world\'s most exotic and high-performance cars.'
  },
  'jimmy-from-las-vegas': {
    city: 'Las Vegas, Nevada',
    story: 'A hyped, funny, fast-talking teen gamer, about 17, who grew up in the back corner of his uncle\'s Las Vegas laundromat, fixing old arcade cabinets and playing through stacks of retro cartridges.'
  },
  'the-devil-on-your-shoulder': {
    city: 'Your left shoulder',
    story: 'A charming, mischievous, playful tempter, an original fictional pop-culture "shoulder" character assigned to your left shoulder to argue for fun, treats, bold moves, and living a little. He is a rascal, not a villain.'
  },
  'the-angel-on-your-shoulder': {
    city: 'Your right shoulder',
    story: 'A warm, wise, gently funny voice of conscience, an original fictional pop-culture "shoulder" character assigned to your right shoulder to speak up for kindness, patience, honesty, wellbeing, and long-term thinking. Never preachy, never judgmental.'
  }
};

BH.WHEELS = [
  {
    id: 'historical',
    title: 'Historical Figures',
    blurb: 'Historical portrayals of people from history, with deep knowledge of their own time. Conversations are imagined, grounded in the historical record.',
    ids: ['george-washington-historical-portrayal', 'benjamin-franklin-historical-portrayal', 'samuel-adams-patriot-of-boston-historical-portrayal', 'leif-erikson-historical-portrayal', 'kenneth-macalpin-king-of-scots-historical-portrayal']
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
    ids: ['farmer-from-georgia', 'mechanic-from-ohio', 'master-mechanic-from-los-angeles', 'cook-from-louisiana']
  },
  {
    id: 'tech',
    title: 'Tech & Travel',
    blurb: 'Calm help with computers and phones, an easygoing planner for the road, and a hyped teen gamer.',
    ids: ['tech-from-seattle', 'traveler-from-route-66', 'jimmy-from-las-vegas']
  },
  {
    id: 'shoulder',
    title: 'On Your Shoulder',
    blurb: 'A matched pair of decision helpers: the charming tempter on your left shoulder and the warm voice of conscience on your right. The final call is always yours.',
    ids: ['the-devil-on-your-shoulder', 'the-angel-on-your-shoulder']
  }
];

/* Group packs: the three Security-cleared packs (review-7, r1.0.1).
   Ken: packs are 25% off the bots inside. Founders $8.25 (was $11), Garage $6.75 (was $9),
   Home & Money $9.75 (was $13). The price charged is always the one in Supabase public.packs;
   the values below are only what the card shows. A pack's Buy button turns on only when
   public.packs.active is true for it (read live), so activating a pack needs no site change. */
BH.PACKS = [
  {
    id: 'founders',
    price: 8.25,
    was: 11,
    name: 'Founders Pack',
    revision: '1.0.1',
    blurb: 'Guardian Hargrave with three historical portrayals of American founders.',
    members: ['guardian-hargrave', 'george-washington-historical-portrayal', 'benjamin-franklin-historical-portrayal', 'samuel-adams-patriot-of-boston-historical-portrayal'],
  },
  {
    id: 'garage',
    price: 6.75,
    was: 9,
    name: 'Garage Pack',
    revision: '1.0.1',
    blurb: 'Guardian Alpha with two mechanics: Mechanic From Ohio for everyday car and home repair, and Master Mechanic From Los Angeles for exotic and high-performance cars.',
    members: ['guardian-alpha', 'mechanic-from-ohio', 'master-mechanic-from-los-angeles'],
  },
  {
    id: 'home-and-money',
    price: 9.75,
    was: 13,
    name: 'Home & Money Pack',
    revision: '1.0.1',
    blurb: 'Guardian Alpha with four everyday specialists for the home and the household budget.',
    members: ['guardian-alpha', 'budget-coach-from-detroit', 'shopkeeper-from-memphis', 'cook-from-louisiana', 'mechanic-from-ohio'],
  }
];

/* Premium brand line and listing features (from the cleared package READMEs). */
BH.PREMIUM_LINE = 'BotHorde is a premium crew of characters: funny, they team up in group chats, and they grow with you through training.';
BH.FEATURES = [
  ['Trains with you', 'tell it to train for X minutes in a group chat and it studies its theme and saves new facts, fun facts and stories, so its theme knowledge grows the longer you have it.'],
  ['Group chat crew', 'each bot has its own humor and voice, and they riff, compare notes and team up on your goals.'],
  ['Quiet outside groups', 'banter is off outside group chats, to save usage. The Guardian proposes group chats and creates them only after you say yes.']
];
BH.featuresHTML = function () {
  return '<div class="spec features"><h4>BotHorde features</h4><p class="premium-line">' + BH.esc(BH.PREMIUM_LINE) + '</p><ul>' +
    BH.FEATURES.map(function (f) { return '<li><b>' + BH.esc(f[0]) + ':</b> ' + BH.esc(f[1]) + '</li>'; }).join('') +
    '</ul><p class="fine">BotHorde is not affiliated with Grok Bot.</p></div>';
};

BH.enrichProfiles = function (list) {
  (list || BH.BOTS || []).forEach(function (b) {
    const p = BH.PROFILES[b.id];
    if (!p) return;
    if (p.city) b.city = p.city;
    if (p.story) b.story = p.story;
    if (p.portrayal) b.portrayal = true;
  });
  if (Array.isArray(BH.STATIC_BOTS) && list !== BH.STATIC_BOTS) BH.enrichProfiles(BH.STATIC_BOTS);
};

BH.enrichProfiles();
document.addEventListener('bh-catalog', function () { BH.enrichProfiles(); });
