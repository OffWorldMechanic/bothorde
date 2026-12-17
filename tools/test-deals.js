/* Run: node tools/test-deals.js [path/to/create-checkout/dir]
   Checks that the browser (js/horde-builder.js) and create-checkout (index.ts) price every scenario to the same cent,
   because BOTH run the very same js/bh-deals.js (the test fails if the deployed copy differs). */
const fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..');
const edgeDir = process.argv[2] || path.join(root, 'tools/edge/create-checkout');
const siteSrc = fs.readFileSync(path.join(root, 'js/bh-deals.js'), 'utf8');
const edgeSrc = fs.readFileSync(path.join(edgeDir, 'bh-deals.js'), 'utf8');
assert.strictEqual(edgeSrc, siteSrc, 'deployed bh-deals.js differs from the site copy');
const edgeTs = fs.readFileSync(path.join(edgeDir, 'index.ts'), 'utf8');
assert(edgeTs.includes('import "./bh-deals.js"'), 'create-checkout must import the shared file');
assert(/deals\.compute\(\{ items: dealItems, owned: ownedEgg, isMember: false \}\)/.test(edgeTs), 'create-checkout uses the shared compute');
const memberLine = (edgeTs.match(/priceCents = Math\.max\(50, Math\.floor\(priceCents \* 0\.9 \+ 0\.5 \+ 1e-9\)\);/) || [])[0];
assert(memberLine, 'member line present in create-checkout');
// the horde-builder side calls the same compute
const hb = fs.readFileSync(path.join(root, 'js/horde-builder.js'), 'utf8');
assert(/BH\.deals\.compute\(\{ items: list\.map/.test(hb), 'horde-builder uses the shared compute');

global.window = {}; const BH = window.BH = {}; global.BH = BH;
delete require.cache[require.resolve(path.join(root, 'js/bh-deals.js'))];
const deals = require(path.join(root, 'js/bh-deals.js'));

/* live DB prices (cents) of the bots used below */
const P = { 'guardian-hargrave': 420, 'marcus-bell-small-business-owner-from-columbus-ohio': 200, 'dana-whitfield-startup-founder-from-austin': 200, 'luca-park-marketing-founder-from-denver': 200, 'teddy-quinn-lawyer-from-boston': 200,
  'jimmy-from-las-vegas': 200, 'tech-from-seattle': 200, 'the-devil-on-your-shoulder': 420, 'the-angel-on-your-shoulder': 420, 'one-eye-barnaby-teach-storyteller-from-port-royal-jamaica': 200,
  'sunny-castillo-travel-deals-from-miami': 200, 'captain-ray-holloway-trip-lead-from-san-diego': 200, 'traveler-from-route-66': 200, 'tess-mcallister-trip-journal-from-nashville': 200, 'captain-red-mags-calloway-privateer-from-charleston': 200,
  'george-washington-historical-portrayal': 300, 'abraham-lincoln-historical-portrayal': 200, 'alexander-hamilton-historical-portrayal': 200, 'eliza-hamilton-historical-portrayal': 200, 'angelica-schuyler-church-historical-portrayal': 100,
  'rocco-the-thrift-raccoon-from-reno': 100, 'farmer-from-georgia': 200, 'lawyer-from-brooklyn': 200, 'cook-from-louisiana': 200, 'guardian-sloane': 500, 'mechanic-from-ohio': 200, 'doctor-from-appalachia': 200 };
const items = slugs => slugs.map(s => { assert(s in P, 'price for ' + s); return { slug: s, cents: P[s] }; });
const pk = id => deals.PACKS.find(p => p.id === id).members;

/* what the browser shows: isMember applied inside compute */
const browser = (slugs, owned, isMember, signedIn) => deals.compute({ items: items(slugs), owned, isMember, signedIn }).totalCents;
/* what create-checkout charges: compute with isMember:false, then its own member line (copied verbatim from index.ts) */
function server(slugs, owned, isMember, signedIn) {
  const d = deals.compute({ items: items(slugs), owned, isMember: false, signedIn: true === signedIn });
  let priceCents = d.totalCents;
  if (d.freeEgg) return 0;                       // free claim: returns before Stripe
  if (isMember) eval(memberLine);
  return priceCents;
}
let n = 0;
function check(label, slugs, owned, isMember, signedIn, expectCents) {
  const b = browser(slugs, owned, isMember, signedIn), s = server(slugs, owned, isMember, signedIn);
  assert.strictEqual(b, s, label + ': browser ' + b + ' vs server ' + s);
  if (expectCents !== undefined) assert.strictEqual(b, expectCents, label + ': expected ' + expectCents + ' got ' + b);
  n++; console.log('ok  ' + label.padEnd(62) + ' $' + (b / 100).toFixed(2));
}
const GW = 'george-washington-historical-portrayal', RO = 'rocco-the-thrift-raccoon-from-reno', LI = 'abraham-lincoln-historical-portrayal';
const HAM = 'alexander-hamilton-historical-portrayal', ELI = 'eliza-hamilton-historical-portrayal', ANG = 'angelica-schuyler-church-historical-portrayal';

check('1 single bot', ['farmer-from-georgia'], [], false, true, 200);
check('2 single bots (no tier)', ['farmer-from-georgia', 'lawyer-from-brooklyn'], [], false, true, 400);
check('3 bots 10% tier', ['farmer-from-georgia', 'lawyer-from-brooklyn', 'cook-from-louisiana'], [], false, true, 540);
check('Small Business pack = $7', pk('small-business'), [], false, true, 700);
check('Gamer pack = $7', pk('gamer'), [], false, true, 700);
check('Vacation pack = $7', pk('vacation'), [], false, true, 700);
check('pack + 1 free bonus bot (6 bots) = $7', pk('vacation').concat(['farmer-from-georgia']), [], false, true, 700);
check('pack + free bonus pick of a Guardian ($5): $2 credit only', pk('vacation').concat(['guardian-sloane']), [], false, true, 700 + Math.floor((300 * 80 + 50) / 100));
check('pack + 2 other bots: 1 free, other 20% off', pk('vacation').concat(['farmer-from-georgia', 'lawyer-from-brooklyn']), [], false, true, 700 + 160);
check('2 packs + 2 free bonus bots (12 bots) = $14', pk('vacation').concat(pk('gamer'), ['farmer-from-georgia', 'lawyer-from-brooklyn']), [], false, true, 1400);
check('3 packs + 3 free bots (18 bots) = $21', pk('vacation').concat(pk('gamer'), pk('small-business'), ['farmer-from-georgia', 'lawyer-from-brooklyn', 'cook-from-louisiana']), [], false, true, 2100);
check('2 packs, only 1 bonus pick yet', pk('vacation').concat(pk('gamer'), ['farmer-from-georgia']), [], false, true, 1400);
check('4 of 5 pack bots = plain 20% tier (not a pack)', pk('vacation').slice(0, 4), [], false, true, Math.floor((800 * 90 + 50) / 100));
check('owned pack bot does not complete a pack', pk('vacation').slice(0, 4).concat(['farmer-from-georgia']), [pk('vacation')[4]], false, true, Math.floor((1000 * 80 + 50) / 100));
check('Presidents egg: own Washington, buy Lincoln', [LI], [GW], false, true, 180);
check('Presidents egg: both new (+tier none, 2 bots)', [GW, LI], [], false, true, 450);
check('Hamilton + Eliza owned, buy Angelica (egg 10%)', [ANG], [HAM, ELI], false, true, 90);
check('Hamilton trio all new (3 bots: 10% tier + 10% egg)', [HAM, ELI, ANG], [], false, true, Math.floor((Math.floor((500 * 90 + 50) / 100) * 90 + 50) / 100));
check('Both eggs at once (20% egg)', [GW, LI, HAM, ELI, ANG], [], false, true, Math.floor((Math.floor((1000 * 80 + 50) / 100) * 80 + 50) / 100));
check('Egg + member stacking', [LI], [GW], true, true, Math.floor((180 * 90 + 50) / 100));
check('Member 10% on a plain 3-bot horde', ['farmer-from-georgia', 'lawyer-from-brooklyn', 'cook-from-louisiana'], [], true, true, Math.floor((540 * 90 + 50) / 100));
check('Member 10% on pack $7', pk('gamer'), [], true, true, 630);
check('Member + 2 eggs + pack never below 50c', pk('gamer'), [GW, LI, HAM, ELI, ANG], true, true);
assert(browser([ANG], [HAM, ELI], true, true) >= 50, '50c floor'); n++;
check('Egg + member on a $1 bot', [ANG], [HAM, ELI], true, true, 81);
assert.strictEqual(deals.compute({ items: [{ slug: ANG, cents: 60 }], owned: [HAM, ELI], isMember: true }).totalCents, 50, 'floors at Stripe 50c'); n++;
/* Easter egg #3: free George Washington + Rocco, signed in, exactly those 2 new bots */
check('signed OUT + GW + Rocco -> normal $4', [GW, RO], [], false, false, 400);
check('signed in + GW + Rocco + 1 other -> normal 3-bot price', [GW, RO, 'farmer-from-georgia'], [], false, true, Math.floor((600 * 90 + 50) / 100));
check('signed in + GW + Rocco ONLY -> $0 free claim (members only, Ken Dec 17)', [GW, RO], [], false, true, 0);
assert(/free_egg_membership_required/.test(edgeTs), 'create-checkout refuses the free Easter egg claim without an active membership');
check('signed in + GW + Rocco ONLY (member) -> $0', [GW, RO], [], true, true, 0);
check('signed in + GW only -> normal', [GW], [], false, true, 300);
check('signed in + Rocco + Lincoln -> normal', [RO, LI], [], false, true, 300);
assert.strictEqual(deals.compute({ items: items([GW, RO]), owned: [], isMember: false, signedIn: true }).freeEgg, true);
assert.strictEqual(deals.compute({ items: items([GW, RO]), owned: [], isMember: false }).freeEgg, false, 'missing signedIn must not be free');
assert.strictEqual(deals.isFreeEgg([GW, RO, GW], true), false);
/* Ken, Dec 17: the included free month needs $5.00+ ACTUALLY PAID (after the member 10%). */
assert.strictEqual(deals.FREE_MONTH_MIN_PAID_CENTS, 500);
assert.strictEqual(deals.earnsFreeMonth(500), true, '$5.00 paid earns the free month');
assert.strictEqual(deals.earnsFreeMonth(499), false);
assert.strictEqual(deals.earnsFreeMonth(450), false, 'a $5.00 list cart paid at $4.50 after the member 10% earns no free month');
assert.strictEqual(deals.earnsFreeMonth(0), false, 'the free Easter egg earns no free month');
assert(/!isMember && !deals\.earnsFreeMonth\(priceCents\)/.test(edgeTs), 'non-member gate uses the paid amount');
assert(edgeTs.indexOf('!deals.earnsFreeMonth(priceCents)') > edgeTs.indexOf(memberLine), 'the $5 check runs after the member 10%');
/* packs are disjoint and every pack bot is in the catalog price list; eggs disjoint from packs */
const all = [].concat(...deals.PACKS.map(p => p.members), ...deals.EGGS.map(e => e.members));
assert.strictEqual(new Set(all).size, all.length, 'no bot belongs to two groups');
deals.PACKS.forEach(p => assert.strictEqual(p.members.length, 5));
console.log('\nALL ' + n + ' scenarios: browser === create-checkout to the cent; shared file identical.');
