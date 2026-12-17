/* BotHorde deals: ONE pricing formula shared by the browser (js/horde-builder.js) and the create-checkout Edge Function.
   This exact file is deployed with create-checkout. tools/test-deals.js fails if the two copies differ.
   All money is whole US cents; every step rounds half up with integer math so both sides always agree to the cent.
   Ken, Dec 12: group packs are $7 for 5 themed bots plus 1 free bonus bot; hidden Easter egg groups give extra off.
   Standing rule (Dec 11): horde tiers (3+ 10%, 5+ 20%, 10+ 30%) count ONLY the new bots in the order, never owned bots. */
(function (root) {
  'use strict';
  var PACK_CENTS = 700;          // a completed group pack
  var FREE_CREDIT_CAP = 200;     // a free bonus pick is worth at most a standard $2 bot (never distorts pricier bots)
  var EGG_PCT_EACH = 10;         // each unlocked hidden Easter egg: extra 10% off
  var MIN_CENTS = 50;            // Stripe minimum
  var PACKS = [
    { id: 'small-business', name: 'Small Business Pack', short: 'Small Business',
      members: ['guardian-hargrave', 'marcus-bell-small-business-owner-from-columbus-ohio', 'dana-whitfield-startup-founder-from-austin', 'luca-park-marketing-founder-from-denver', 'teddy-quinn-lawyer-from-boston'] },
    { id: 'gamer', name: 'Gamer Pack', short: 'Gamer',
      members: ['jimmy-from-las-vegas', 'tech-from-seattle', 'the-devil-on-your-shoulder', 'the-angel-on-your-shoulder', 'one-eye-barnaby-teach-storyteller-from-port-royal-jamaica'] },
    { id: 'vacation', name: 'Vacation Planning Pack', short: 'Vacation',
      members: ['sunny-castillo-travel-deals-from-miami', 'captain-ray-holloway-trip-lead-from-san-diego', 'traveler-from-route-66', 'tess-mcallister-trip-journal-from-nashville', 'captain-red-mags-calloway-privateer-from-charleston'] }
  ];
  var EGGS = [
    { id: 'presidents', name: 'Past Presidents', short: 'Past Presidents',
      members: ['george-washington-historical-portrayal', 'abraham-lincoln-historical-portrayal'] },
    { id: 'schuyler', name: 'Hamilton & Schuyler', short: 'Hamilton & Schuyler',
      members: ['alexander-hamilton-historical-portrayal', 'eliza-hamilton-historical-portrayal', 'angelica-schuyler-church-historical-portrayal'] }
  ];
  /* Hidden Easter egg #3 (Ken, Dec 12): a SIGNED-IN account whose new bots are EXACTLY George Washington + Rocco (nothing else) gets them free. */
  var FREE_EGG = { id: 'free-gw-rocco', name: 'George Washington + Rocco', members: ['george-washington-historical-portrayal', 'rocco-the-thrift-raccoon-from-reno'] };
  function isFreeEgg(slugs, signedIn) {
    if (signedIn !== true || !slugs || slugs.length !== FREE_EGG.members.length) return false;
    return FREE_EGG.members.every(function (m) { return has(slugs, m); }) && slugs.every(function (x) { return has(FREE_EGG.members, x); });
  }
  /* Ken, Dec 17: a checkout earns the included free month of membership only when the amount ACTUALLY PAID
     (after the member 10%) is $5.00 or more. Same rule decides whether a non-member may check out. */
  var FREE_MONTH_MIN_PAID_CENTS = 500;
  function earnsFreeMonth(paidCents) { return typeof paidCents === 'number' && isFinite(paidCents) && paidCents >= FREE_MONTH_MIN_PAID_CENTS; }
  function tierPct(n) { return n >= 10 ? 30 : n >= 5 ? 20 : n >= 3 ? 10 : 0; }
  function pctOff(cents, pct) { return Math.floor((cents * (100 - pct) + 50) / 100); }   // half up
  function has(set, s) { return set.indexOf(s) >= 0; }
  /* Which groups are fully present once owned bots and the new bots are counted together (used for the bleacher badges and the Easter egg discount). */
  function groupsPresent(list, slugs) {
    return list.filter(function (g) { return g.members.every(function (m) { return has(slugs, m); }); });
  }
  /* input: { items: [{ slug, cents }]  (the NEW bots only), owned: [slug], isMember: bool, signedIn: bool }  */
  function compute(input) {
    var items = [], seen = [];
    (input.items || []).forEach(function (it) {
      if (it && typeof it.slug === 'string' && !has(seen, it.slug)) { seen.push(it.slug); items.push({ slug: it.slug, cents: Math.max(0, Math.floor(it.cents)) }); }
    });
    var owned = (input.owned || []).filter(function (s) { return typeof s === 'string'; });
    var n = items.length, list = 0;
    items.forEach(function (it) { list += it.cents; });
    var pct = tierPct(n);
    var normal = pctOff(list, pct);                                   // the plain horde-tier price
    // Completed visible packs: all 5 bots are among the NEW bots (packs never share a bot, so none is counted twice).
    var packs = PACKS.filter(function (p) { return p.members.every(function (m) { return has(seen, m); }); });
    var inPack = [];
    packs.forEach(function (p) { inPack = inPack.concat(p.members); });
    var rest = items.filter(function (it) { return !has(inPack, it.slug); });
    // One free bonus bot per completed pack, taken from the remaining new bots: the one worth the most, credit capped at a standard $2 bot.
    var order = rest.filter(function (it) { return it.cents > 0; }).sort(function (a, b) {
      var ca = Math.min(a.cents, FREE_CREDIT_CAP), cb = Math.min(b.cents, FREE_CREDIT_CAP);
      return cb - ca || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);
    });
    var free = order.slice(0, packs.length).map(function (it) { return { slug: it.slug, credit: Math.min(it.cents, FREE_CREDIT_CAP) }; });
    var credit = 0;
    free.forEach(function (f) { credit += f.credit; });
    var restList = 0;
    rest.forEach(function (it) { restList += it.cents; });
    var packed = packs.length * PACK_CENTS + pctOff(restList - credit, pct);
    var usePacks = packs.length > 0 && packed < normal;               // the buyer always gets the better of the two deals
    var afterDeal = usePacks ? packed : normal;
    var eggs = groupsPresent(EGGS, seen.concat(owned));
    var eggPct = Math.min(30, EGG_PCT_EACH * eggs.length);
    var afterEgg = eggPct ? pctOff(afterDeal, eggPct) : afterDeal;
    var member = !!input.isMember;
    var afterMember = member ? Math.floor((afterEgg * 90 + 50) / 100) : afterEgg;
    var freeEgg = isFreeEgg(seen, input.signedIn === true);
    var total = freeEgg ? 0 : (n > 0 ? Math.max(MIN_CENTS, afterMember) : 0);
    return {
      n: n, listCents: list, tierPct: pct, normalCents: normal,
      packs: usePacks ? packs.map(function (p) { return p.id; }) : [],
      packsFound: packs.map(function (p) { return p.id; }),
      free: usePacks ? free : [], freeSlots: packs.length, freeCredit: usePacks ? credit : 0,
      afterDealCents: afterDeal, dealSaveCents: list - afterDeal, usedPackPrice: usePacks,
      eggs: eggs.map(function (e) { return e.id; }), eggPct: eggPct, eggSaveCents: afterDeal - afterEgg,
      isMember: member, memberSaveCents: afterEgg - afterMember, freeEgg: freeEgg, totalCents: total
    };
  }
  var api = { PACK_CENTS: PACK_CENTS, FREE_CREDIT_CAP: FREE_CREDIT_CAP, EGG_PCT_EACH: EGG_PCT_EACH, PACKS: PACKS, EGGS: EGGS, FREE_EGG: FREE_EGG, isFreeEgg: isFreeEgg, tierPct: tierPct, pctOff: pctOff, groupsPresent: groupsPresent, compute: compute, FREE_MONTH_MIN_PAID_CENTS: FREE_MONTH_MIN_PAID_CENTS, earnsFreeMonth: earnsFreeMonth };
  root.__bhDeals = api;
  if (root.BH) root.BH.deals = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
