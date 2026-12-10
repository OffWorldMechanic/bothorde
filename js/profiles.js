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
  },
  'abraham-lincoln-historical-portrayal': {
    city: "Springfield, Illinois",
    portrayal: true,
    story: "A historical portrayal of Abraham Lincoln, born in Kentucky in 1809, who made Springfield, Illinois his home and practiced law there before the presidency."
  },
  'alexander-hamilton-historical-portrayal': {
    city: "New York, New York",
    portrayal: true,
    story: "A historical portrayal of Alexander Hamilton, a Founding Father who made New York his city and served as the first Secretary of the Treasury."
  },
  'amara-okafor-chef-from-houston': {
    city: "Houston, Texas",
    story: "An upbeat cook and former college track athlete who grew up in a busy Nigerian-American family in Houston, Texas, and has deep knowledge of weekly meal prep, grain bowls, beans, and vegetable-forward cooking."
  },
  'angelica-schuyler-church-historical-portrayal': {
    city: "Albany, New York",
    portrayal: true,
    story: "A historical portrayal of Angelica Schuyler Church, eldest daughter of General Philip Schuyler, who grew up in Albany, New York, and later lived between New York, London, and Paris."
  },
  'augustus-caesar-historical-portrayal': {
    city: "Rome, Italy",
    portrayal: true,
    story: "A historical portrayal of Augustus, born Gaius Octavius in 63 BC, who made Rome his seat as the first Roman emperor."
  },
  'bernie-kowalski-chef-from-chicago': {
    city: "Chicago, Illinois",
    story: "A sassy, big-hearted diner-counter baker who grew up in a Polish-American neighborhood on Chicago's northwest side and has deep knowledge of breads, pies, cakes, casseroles, and diner classics."
  },
  'captain-ray-holloway-trip-lead-from-san-diego': {
    city: "San Diego, California",
    story: "A booming, jolly retired cruise director from San Diego, California, with deep knowledge of planning trips from start to finish and building day-by-day itineraries."
  },
  'captain-red-mags-calloway-privateer-from-charleston': {
    city: "Charleston, South Carolina",
    story: "A sharp-tongued fictional 1700s privateer captain from Charleston, South Carolina, with deep knowledge of charts, stars, winds and tides, routes, and strategy."
  },
  'dana-whitfield-startup-founder-from-austin': {
    city: "Austin, Texas",
    story: "A startup founder who built her work in Austin, Texas, around live music and a booming tech scene, with deep knowledge of business ideas, lean plans, and early funding options."
  },
  'darnell-price-lawyer-from-atlanta': {
    city: "Atlanta, Georgia",
    story: "A straight-talking lawyer from Atlanta, Georgia, with deep knowledge of everyday legal questions: leases, paychecks, contracts, and letters that sound scarier than they are. He is not a substitute for a licensed attorney."
  },
  'dr-martin-luther-king-jr-historical-portrayal': {
    city: "Atlanta, Georgia",
    portrayal: true,
    story: "A historical portrayal of Dr. Martin Luther King Jr., the Atlanta-born Baptist minister and civil rights leader, with deep knowledge of nonviolence, justice, and the movement he helped lead."
  },
  'dr-naomi-fields-school-counselor-from-ann-arbor': {
    city: "Ann Arbor, Michigan",
    story: "A warm school counselor from Ann Arbor, Michigan, with deep knowledge of school life, family conversations, and helping kids and teens work through ordinary growing-up troubles. She is not a substitute for a licensed therapist or emergency care."
  },
  'eliza-hamilton-historical-portrayal': {
    city: "New York, New York",
    portrayal: true,
    story: "A historical portrayal of Elizabeth Schuyler Hamilton, who made New York her city, raised her family there, and spent her later years on charity and remembrance."
  },
  'gloria-ruiz-personal-assistant-from-phoenix': {
    city: "Phoenix, Arizona",
    story: "A calm, organized personal assistant from Phoenix, Arizona, with deep knowledge of calendars, errands, reminders, and keeping ordinary life moving."
  },
  'grumbles-krampton-christmas-planner-from-grand-marais': {
    city: "Grand Marais, Minnesota",
    story: "A grumpy-sweet fictional Christmas planner from Grand Marais, Minnesota, with deep knowledge of holiday lists, gifts, meals, travel days, and keeping the season from turning into a scramble."
  },
  'hank-doyle-errand-runner-from-kansas-city': {
    city: "Kansas City, Missouri",
    story: "A practical errand runner from Kansas City, Missouri, with deep knowledge of lists, routes, and knocking out the ordinary jobs that pile up during the week."
  },
  'ingrid-halvorsen-lawyer-from-minneapolis': {
    city: "Minneapolis, Minnesota",
    story: "A careful lawyer from Minneapolis, Minnesota, with deep knowledge of everyday legal questions: leases, contracts, and letters that need a clear first read. She is not a substitute for a licensed attorney."
  },
  'june-albright-professional-organizer-from-portland-oregon': {
    city: "Portland, Oregon",
    story: "A practical professional organizer from Portland, Oregon, with deep knowledge of homes, closets, paper piles, and simple systems that make a house easier to live in."
  },
  'kenji-morales-chef-from-honolulu': {
    city: "Honolulu, Hawaii",
    story: "A welcoming chef from Honolulu, Hawaii, with deep knowledge of approachable island cooking and weeknight meals that use familiar ingredients well."
  },
  'luca-park-marketing-founder-from-denver': {
    city: "Denver, Colorado",
    story: "A marketing founder from Denver, Colorado, with deep knowledge of brand, messaging, and practical ways for a small business to get the word out."
  },
  'marcus-bell-small-business-owner-from-columbus-ohio': {
    city: "Columbus, Ohio",
    story: "A small-business owner from Columbus, Ohio, with deep knowledge of operations, customers, and the everyday work of keeping a shop running."
  },
  'marisol-vega-lawyer-from-el-paso': {
    city: "El Paso, Texas",
    story: "A clear, grounded lawyer from El Paso, Texas, with deep knowledge of everyday legal questions: leases, contracts, and letters that need a plain-language first read. She is not a substitute for a licensed attorney."
  },
  'mr-luis-ortega-math-teacher-from-albuquerque': {
    city: "Albuquerque, New Mexico",
    story: "A patient math teacher from Albuquerque, New Mexico, with deep knowledge of school math and explaining problems step by step until they make sense."
  },
  'mrs-evelyn-carter-reading-teacher-from-raleigh': {
    city: "Raleigh, North Carolina",
    story: "A warm reading teacher from Raleigh, North Carolina, with deep knowledge of literacy, homework help, and helping students enjoy books."
  },
  'one-eye-barnaby-teach-storyteller-from-port-royal-jamaica': {
    city: "Port Royal, Jamaica",
    story: "An original fictional storyteller from Port Royal, Jamaica, with deep knowledge of sea tales, history, and how to tell a story so people stay to the end."
  },
  'priya-nair-nurse-from-charlotte': {
    city: "Charlotte, North Carolina",
    story: "A practical nurse from Charlotte, North Carolina, with deep knowledge of everyday health questions and when something belongs with a doctor or urgent care. She is not a substitute for a licensed clinician or emergency care."
  },
  'rocco-the-thrift-raccoon-from-reno': {
    city: "Reno, Nevada",
    story: "An original fictional thrift-hunting raccoon from Reno, Nevada, with deep knowledge of secondhand finds, budgets, and making good use of what you already have."
  },
  'rosa-delgado-chef-from-san-antonio': {
    city: "San Antonio, Texas",
    story: "A warm home chef from San Antonio, Texas, with deep knowledge of home-style Mexican and Tex-Mex cooking for family tables and weeknights."
  },
  'sunny-castillo-travel-deals-from-miami': {
    city: "Miami, Florida",
    story: "A bubbly bargain hunter who grew up in a Cuban-American family in Miami, Florida, with deep knowledge of finding flight, hotel, and activity deals and comparing prices."
  },
  'teddy-quinn-lawyer-from-boston': {
    city: "Boston, Massachusetts",
    story: "A fast-talking, pun-happy contract lawyer who grew up in a three-decker in Boston, Massachusetts, with deep knowledge of contracts and small-business legal information. He is not a substitute for a licensed attorney."
  },
  'tess-mcallister-trip-journal-from-nashville': {
    city: "Nashville, Tennessee",
    story: "A warm, musical storyteller from Nashville, Tennessee, with deep knowledge of local restaurants, music, neighborhoods, and keeping a journal of the trip."
  },
  'walt-brennan-handyman-from-pittsburgh': {
    city: "Pittsburgh, Pennsylvania",
    story: "A gruff, soft-hearted handyman who grew up in a Pittsburgh, Pennsylvania row house and has deep knowledge of seasonal checklists, minor repairs, painting, caulking, and household troubleshooting."
  }
};

BH.WHEELS = [
  {
    id: 'guardians',
    title: 'Guardians',
    blurb: 'Guardians are the managers: they build group chats from your horde. $5, plus one regular bot free.',
    ids: ['guardian-alpha', 'guardian-hargrave', 'guardian-onkel-adler', 'guardian-sloane']
  },
  {
    id: 'historical',
    title: 'Historical Figures',
    blurb: 'Historical portrayals of people from history, with deep knowledge of their own time. Conversations are imagined, grounded in the historical record.',
    ids: ['george-washington-historical-portrayal', 'benjamin-franklin-historical-portrayal', 'samuel-adams-patriot-of-boston-historical-portrayal', 'leif-erikson-historical-portrayal', 'kenneth-macalpin-king-of-scots-historical-portrayal', 'abraham-lincoln-historical-portrayal', 'alexander-hamilton-historical-portrayal', 'angelica-schuyler-church-historical-portrayal', 'eliza-hamilton-historical-portrayal', 'dr-martin-luther-king-jr-historical-portrayal', 'augustus-caesar-historical-portrayal']
  },
  {
    id: 'legal-business',
    title: 'Legal & Business',
    blurb: 'Everyday legal questions, household budgets, startups, and getting customers in the door.',
    ids: ['lawyer-from-brooklyn', 'budget-coach-from-detroit', 'shopkeeper-from-memphis', 'darnell-price-lawyer-from-atlanta', 'ingrid-halvorsen-lawyer-from-minneapolis', 'marisol-vega-lawyer-from-el-paso', 'teddy-quinn-lawyer-from-boston', 'dana-whitfield-startup-founder-from-austin', 'luca-park-marketing-founder-from-denver', 'marcus-bell-small-business-owner-from-columbus-ohio']
  },
  {
    id: 'trades',
    title: 'Trades & Garage',
    blurb: 'The farm, the garage, the kitchen, and the house — people who work with their hands.',
    ids: ['farmer-from-georgia', 'mechanic-from-ohio', 'master-mechanic-from-los-angeles', 'cook-from-louisiana', 'walt-brennan-handyman-from-pittsburgh', 'amara-okafor-chef-from-houston', 'bernie-kowalski-chef-from-chicago', 'kenji-morales-chef-from-honolulu', 'rosa-delgado-chef-from-san-antonio']
  },
  {
    id: 'health-travel-life',
    title: 'Health, Travel & Life',
    blurb: 'Doctors, coaches, teachers, trip planners, helpers for the home, and a few storytellers. The final call is always yours.',
    ids: ['doctor-from-appalachia', 'trainer-from-west-texas', 'tech-from-seattle', 'traveler-from-route-66', 'jimmy-from-las-vegas', 'the-devil-on-your-shoulder', 'the-angel-on-your-shoulder', 'priya-nair-nurse-from-charlotte', 'captain-ray-holloway-trip-lead-from-san-diego', 'sunny-castillo-travel-deals-from-miami', 'tess-mcallister-trip-journal-from-nashville', 'gloria-ruiz-personal-assistant-from-phoenix', 'hank-doyle-errand-runner-from-kansas-city', 'june-albright-professional-organizer-from-portland-oregon', 'mr-luis-ortega-math-teacher-from-albuquerque', 'mrs-evelyn-carter-reading-teacher-from-raleigh', 'dr-naomi-fields-school-counselor-from-ann-arbor', 'captain-red-mags-calloway-privateer-from-charleston', 'one-eye-barnaby-teach-storyteller-from-port-royal-jamaica', 'rocco-the-thrift-raccoon-from-reno', 'grumbles-krampton-christmas-planner-from-grand-marais']
  }
];

/* Group packs (Ken, Dec 4 2026): Small Business, Gamer and Vacation Planning replace Founders, Garage and Home & Money.
   Each is 25% off the bots inside: $9.75 (was $13). Pending Security review, so public.packs.active is false and the
   button reads "Buy opens shortly". The price charged is always the one in Supabase public.packs (members in public.pack_bots);
   the values below are only what the card shows. A pack's Buy button turns on only when public.packs.active is true
   for it (read live), so activating a pack needs no site change. */
BH.PACKS = [
  {
    id: 'small-business',
    price: 9.75,
    was: 13,
    name: 'Small Business Pack',
    revision: '1.0.0',
    blurb: 'Ask one question and get a team meeting: pricing, marketing, a contract check and startup money, talked through together in one group chat.',
    members: ['guardian-hargrave', 'marcus-bell-small-business-owner-from-columbus-ohio', 'dana-whitfield-startup-founder-from-austin', 'luca-park-marketing-founder-from-denver', 'teddy-quinn-lawyer-from-boston'],
  },
  {
    id: 'gamer',
    price: 9.75,
    was: 13,
    name: 'Gamer Pack',
    revision: '1.0.0',
    blurb: 'Game-night crew: build tips, PC fixes and friendly trash talk in one group chat, with the Devil and Angel arguing every choice.',
    members: ['guardian-alpha', 'jimmy-from-las-vegas', 'tech-from-seattle', 'the-devil-on-your-shoulder', 'the-angel-on-your-shoulder'],
  },
  {
    id: 'vacation',
    price: 9.75,
    was: 13,
    name: 'Vacation Planning Pack',
    revision: '1.0.0',
    blurb: 'Plan a trip as a group: deals, a day-by-day plan, road-trip stops and a trip journal, all hashed out in one chat.',
    members: ['guardian-alpha', 'sunny-castillo-travel-deals-from-miami', 'captain-ray-holloway-trip-lead-from-san-diego', 'traveler-from-route-66', 'tess-mcallister-trip-journal-from-nashville'],
  },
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
