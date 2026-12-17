// v22 (Dec 17, Ken): ALL SALES NEED MEMBERSHIP. Active members may buy anything (cheap one-off bots too). A non-member's
//   checkout must be $5.00 or more; that purchase includes one free month of membership (granted by stripe-webhook).
//   Otherwise -> 403 membership_required (join first). The free-month row (memberships.included_until) counts as membership.
//   The free Easter-egg claim stays open to signed-in accounts and now emails a receipt (receipt.ts, Resend).
// v20 (Dec 12, Ken): GROUP PACKS + EASTER EGGS in built hordes. Price comes from ONE shared formula in bh-deals.js (same file the site runs):
//   each completed visible pack (all 5 bots among the NEW bots) costs $7 and gives 1 free bonus bot (credit capped at a standard $2 bot);
//   the rest gets the normal tier (3+ 10%, 5+ 20%, 10+ 30%, counted on NEW bots only); buyer always gets the better of pack price vs plain tier;
//   hidden Easter egg groups (Past Presidents, Hamilton & Schuyler) unlock when ALL their bots are owned or new: extra 10% each (owned bots count ONLY for the egg);
//   then the member 10%; never below Stripe's 50c. A 1-bot order is allowed only when it unlocks an Easter egg. Marketplace bots are never in hordes, so seller payouts are untouched.
// v23 (Dec 17, Ken): the free GW + Rocco Easter egg claim needs an ACTIVE membership (403 free_egg_membership_required).
//   The $5 rule now looks at the amount ACTUALLY PAID, after the member 10% (deals.earnsFreeMonth): a $5.00 list cart at $4.50 earns no free month,
//   and the included-month line shows whenever the paid amount is $5.00+ (members included).
// v21 (Dec 17, Ken): seller revision pricing. A past buyer on an older revision pays the bot's revision price (bots.revision_price_cents,
//   never above the bot's price) instead of the full price; when the seller made revisions free (bots.revisions_free) there is nothing
//   to buy (409 revision_free: the download/update gives it free).
// v19 (Dec 11, Ken): non-members who own an OLDER revision may buy the newer revision (single bot or built horde).
//   Owning the current latest revision still returns already_owned; members get new revisions through membership.
// v18 (Dec 11 audit): per-account checkout throttle (20 per 10 min) -> 429 slow_down.
// v17 (Dec 11, Ken): horde discounts count ONLY the new bots in this order; bots the buyer already owns never count. A built horde needs 2+ new bots.
// v16 (Dec 10): members-only bots (bots.members_only) can only be bought by an active $4/$12 member (403 members_only).
// v15 (Dec 10): Guardian free-bot deal removed (free_bot_id is refused with free_bot_deal_ended). Every bot is priced on its own; horde tiers and the member 10% stay.
// v14 (Dec 10): built-horde total is clamped to Stripe's 50c minimum so seller-editable low prices never break the loyalty/tier deals.
// v12 (Dec 10): Stripe Checkout shows "All sales final. Report issues within 5 days." with a terms link (custom_text).
// v11 (Dec 10): member marketplace - category "marketplace" bots sell only as single bots (no hordes),
//   carry a transfer_group for seller payouts; member 10% never takes a price under the 50c Stripe minimum.
// v10 (Dec 10): active members get an extra 10% off every purchase (after tiers); price quoted in public.checkout_quotes.
// v8 (Dec 10): loyalty - owned bots count toward horde tiers; a 1-bot horde is allowed when it gets a discount.
// BotHorde "create-checkout"  -- WRITTEN, NOT DEPLOYED. Deploy only after Ken connects the BotHorde Stripe SANDBOX
// and Security re-reviews. verify_jwt = true.
//
// Secrets (set in Supabase dashboard / CLI by Ken, NEVER in code or git):
//   STRIPE_SECRET_KEY  - sk_test_... until Ken OKs live mode
//   ALLOW_LIVE         - leave unset; a sk_live_ key is refused unless this is exactly "yes"
// SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY are injected by the platform.
//
// Request:  POST { "bot_id": "<uuid>" }  or  { "horde_id": "<uuid>" }   (never a price - the price comes from the database)
//           or { "pack_slug": "<slug>" }  -- pack (e.g. "founders"). Price from public.packs; only packs.active = true,
//           and only when every bot in the pack is approved with an approved revision whose file exists in bot-zips.
//           or { "horde": ["<bot slug>", ...] }  -- BUILD YOUR HORDE (buyer-built group, 2..40 bots). Each bot is validated
//           here (approved bot, approved revision, file present in bot-zips); duplicates and bots the buyer already owns are
//           dropped. Price = sum of the bots' database unit prices, minus the tier discount (3+ bots 10%, 5+ 20%, 10+ 30%).
//           The horde is saved in public.custom_hordes and the session carries metadata.custom_horde_id.
// Response: { "url": "https://checkout.stripe.com/..." }
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import Stripe from "npm:stripe@17.4.0";
import { sendReceipt } from "./receipt.ts";
import "./bh-deals.js";   // shared pricing formula (also runs in the browser); sets globalThis.__bhDeals
// deno-lint-ignore no-explicit-any
const deals = (globalThis as any).__bhDeals as { EGGS: { id: string; name: string; members: string[] }[]; FREE_EGG: { members: string[] }; isFreeEgg: (slugs: string[], signedIn: boolean) => boolean; earnsFreeMonth: (paidCents: number) => boolean; compute: (i: { items: { slug: string; cents: number }[]; owned: string[]; isMember: boolean; signedIn?: boolean }) => any };

const ORIGIN = "https://bothorde.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const cors = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  const key = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
  if (!key) return json(503, { error: "checkout_not_configured" });
  if (key.startsWith("sk_live_") && Deno.env.get("ALLOW_LIVE") !== "yes") return json(503, { error: "live_mode_not_enabled" });

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json(401, { error: "sign_in_required" });

  let input: { bot_id?: unknown; horde_id?: unknown; pack_slug?: unknown; free_bot_id?: unknown; horde?: unknown };
  try {
    const raw = await req.text();
    if (raw.length > 4096) return json(413, { error: "too_large" });
    input = JSON.parse(raw);
  } catch { return json(400, { error: "bad_json" }); }
  const botId = typeof input.bot_id === "string" ? input.bot_id : null;
  const hordeId = typeof input.horde_id === "string" ? input.horde_id : null;
  const packSlug = typeof input.pack_slug === "string" ? input.pack_slug : null;
  const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  // BUILD YOUR HORDE: array of bot slugs. Shape is checked here; bots are validated against the database after sign-in.
  let hordeSlugs: string[] | null = null;
  if (input.horde !== undefined && input.horde !== null) {
    if (!Array.isArray(input.horde) || input.horde.length > 40) return json(400, { error: "bad_horde" });
    const seen = new Set<string>();
    for (const x of input.horde) {
      if (typeof x !== "string" || x.length > 60 || !SLUG.test(x)) return json(400, { error: "bad_horde" });
      seen.add(x);
    }
    hordeSlugs = [...seen];
  }
  if ([botId, hordeId, packSlug, hordeSlugs].filter((x) => x !== null).length !== 1) return json(400, { error: "send_exactly_one_of_bot_id_or_horde_id_or_pack_slug_or_horde" });
  if ((botId && !UUID.test(botId)) || (hordeId && !UUID.test(hordeId))) return json(400, { error: "bad_id" });
  if (packSlug !== null && (packSlug.length > 64 || !SLUG.test(packSlug))) return json(400, { error: "bad_pack_slug" });

  // The Guardian "free regular bot" deal ENDED (Ken, Dec 10). Every bot is priced on its own; a stale page that still sends free_bot_id is refused, never charged.
  if (input.free_bot_id !== undefined && input.free_bot_id !== null) return json(400, { error: "free_bot_deal_ended" });

  // Who is buying? Validated by Supabase Auth.
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } }, auth: { persistSession: false },
  });
  const { data: u, error: uerr } = await userClient.auth.getUser();
  if (uerr || !u?.user) return json(401, { error: "sign_in_required" });
  const user = u.user;
  if (!user.email_confirmed_at) return json(403, { error: "confirm_your_email_first" });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // v18 (Dec 11 audit): throttle checkout creation per account (anti-abuse at scale): max 20 quotes per 10 minutes.
  {
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count: recent } = await admin.from("checkout_quotes").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
    if ((recent ?? 0) >= 20) return json(429, { error: "slow_down", retry_after_seconds: 600 });
  }

  // MEMBERSHIP (active $4 Member or $12 Seller, incl. the owner's comped Seller). Needed for members-only bots and the member 10%.
  const { data: memRow, error: memErr } = await admin.from("memberships").select("status, current_period_end, included_until").eq("user_id", user.id).maybeSingle();
  if (memErr) return json(503, { error: "checkout_unavailable" });
  const isMember = !!memRow && ((["active", "trialing"].includes(memRow.status) && (!memRow.current_period_end || new Date(memRow.current_period_end).getTime() > Date.now()))
    || (!!memRow.included_until && new Date(memRow.included_until).getTime() > Date.now()));
  const MIN_NON_MEMBER_CENTS = 500;   // Ken, Dec 14: a $5+ cart includes one free month of membership

  // PRICE FROM THE DATABASE ONLY. Only approved items can be bought.
  let name: string, priceCents: number;
  let isMarketplace = false;
  let packId: string | null = null;
  let customHordeId: string | null = null;
  let hordeFinal: string[] = [];
  let revFree = false, revPrice: number | null = null;   // single-bot revision pricing (v21)
  
  // Ken, Dec 11: "They have to purchase new revision." A non-member who owns an older revision may buy the newest one.
  const ownsOlderRevision = async (id: string): Promise<boolean> => {
    const { data: mine } = await admin.from("owned_bot_revisions").select("version").eq("user_id", user.id).eq("bot_id", id).maybeSingle();
    if (!mine || !Number.isInteger(mine.version)) return false;   // no row = owner is on the newest
    const { data: latestRows } = await admin.from("bot_revisions").select("version").eq("bot_id", id).eq("status", "approved").order("version", { ascending: false }).limit(1);
    const latestV = latestRows?.[0]?.version as number | undefined;
    return typeof latestV === "number" && (mine.version as number) < latestV;
  };
  if (hordeSlugs) {
    if (key.startsWith("sk_test")) return json(403, { error: "checkout_not_open" });   // built hordes are never test items
    if (hordeSlugs.length < 1) return json(400, { error: "horde_too_small" });
    // Ken, Dec 11: horde discounts count ONLY the new bots bought in this order, never bots the buyer already owns.
    const { data: hbots, error: hberr } = await admin.from("bots").select("id, slug, name, price_cents, members_only, revisions_free, revision_price_cents")
      .in("slug", hordeSlugs).eq("status", "approved").eq("is_test", false).neq("category", "marketplace");
    if (hberr) return json(503, { error: "checkout_unavailable" });
    if (!isMember && (hbots ?? []).some((b: { members_only?: boolean }) => b.members_only === true)) return json(403, { error: "members_only" });
    type HB = { id: string; slug: string; name: string; price_cents: number; revisions_free?: boolean; revision_price_cents?: number | null };
    const bySlug = new Map<string, HB>((hbots ?? []).map((b: HB) => [b.slug, b]));
    const { data: hrevs, error: hrerr } = await admin.from("bot_revisions").select("bot_id, storage_path")
      .in("bot_id", (hbots ?? []).map((b: { id: string }) => b.id)).eq("status", "approved");
    if (hrerr) return json(503, { error: "checkout_unavailable" });
    const deliverable = new Set<string>();
    for (const r of (hrevs ?? []) as { bot_id: string; storage_path: string | null }[]) {
      if (!r.storage_path || deliverable.has(r.bot_id)) continue;
      const slash = r.storage_path.lastIndexOf("/");
      const folder = r.storage_path.slice(0, slash), file = r.storage_path.slice(slash + 1);
      const { data: objs } = await admin.storage.from("bot-zips").list(folder, { search: file, limit: 100 });
      if ((objs ?? []).some((o: { name: string }) => o.name === file)) deliverable.add(r.bot_id);
    }


  // Bots the buyer already owns are left out of the horde (and not charged).
    const ids = (hbots ?? []).map((b: { id: string }) => b.id);
    const ownedIds = new Set<string>();
    if (ids.length) {
      const { data: own, error: oerr } = await admin.from("purchases").select("bot_id").eq("user_id", user.id).eq("status", "paid").in("bot_id", ids);
      if (oerr) return json(503, { error: "checkout_unavailable" });
      (own ?? []).forEach((r: { bot_id: string }) => ownedIds.add(r.bot_id));
    }
    const unavailable: string[] = [], alreadyOwned: string[] = [];
    let listCents = 0;
    const dealItems: { slug: string; cents: number }[] = [];
    for (const slug of hordeSlugs) {
      const b = bySlug.get(slug);
      if (!b || !deliverable.has(b.id) || !Number.isInteger(b.price_cents) || b.price_cents <= 0) { unavailable.push(slug); continue; }
      if (ownedIds.has(b.id) && (isMember || b.revisions_free === true || !(await ownsOlderRevision(b.id)))) { alreadyOwned.push(slug); continue; }
      const c = ownedIds.has(b.id) && Number.isInteger(b.revision_price_cents) ? Math.min(b.revision_price_cents as number, b.price_cents) : b.price_cents;
      hordeFinal.push(slug); listCents += c; dealItems.push({ slug, cents: c });
    }
    if (unavailable.length) return json(404, { error: "horde_bots_unavailable", unavailable });
    const n = hordeFinal.length;
    // HIDDEN EASTER EGG #3 (Ken, Dec 12): a signed-in, email-confirmed account (JWT checked above) whose NEW bots are EXACTLY George Washington + Rocco
    // (no other new bot, neither already owned) claims them free: no Stripe, two $0 paid purchase rows, same shape the webhook writes for hordes.
    if (deals.isFreeEgg(hordeFinal, true) && !alreadyOwned.length && hordeFinal.every((sl) => !ownedIds.has(bySlug.get(sl)!.id))) {
      // Ken, Dec 17: claiming the free Easter egg requires an active membership.
      if (!isMember) return json(403, { error: "free_egg_membership_required" });
      const session = `easter_egg_gw_rocco_${user.id}`;
      const [first, second] = deals.FREE_EGG.members.map((sl) => bySlug.get(sl)!);
      const m = await admin.from("purchases").insert({ user_id: user.id, bot_id: first.id, horde_id: null, stripe_session_id: session, status: "paid", amount_cents: 0 }).select("id").single();
      if (m.error || !m.data) return json(m.error?.code === "23505" ? 409 : 503, { error: m.error?.code === "23505" ? "already_owned" : "checkout_unavailable" });
      const inc = await admin.from("purchases").insert({ user_id: user.id, bot_id: second.id, horde_id: null, stripe_session_id: session, status: "paid", amount_cents: 0, included_with_purchase_id: m.data.id });
      if (inc.error) { await admin.from("purchases").delete().eq("id", m.data.id); return json(503, { error: "checkout_unavailable" }); }
      try { await sendReceipt(admin, { userId: user.id, purchaseId: m.data.id, sessionKey: session, amountCents: 0 }); } catch (e) { console.error("egg receipt error", (e as Error).message); }
      return json(200, { ok: true, free_claimed: true, bot_ids: deals.FREE_EGG.members });
    }
    // Easter egg groups count the bots the buyer ALREADY owns plus the new ones (owned bots never count toward tiers or packs).
    const eggSlugs = deals.EGGS.flatMap((e) => e.members);
    const ownedEgg: string[] = [];
    {
      const { data: eb, error: eberr } = await admin.from("bots").select("id, slug").in("slug", eggSlugs).eq("status", "approved");
      if (eberr) return json(503, { error: "checkout_unavailable" });
      const eggIdToSlug = new Map<string, string>((eb ?? []).map((b: { id: string; slug: string }) => [b.id, b.slug]));
      if (eggIdToSlug.size) {
        const eggIds = [...eggIdToSlug.keys()];
        const { data: op, error: operr } = await admin.from("purchases").select("bot_id").eq("user_id", user.id).eq("status", "paid").in("bot_id", eggIds);
        if (operr) return json(503, { error: "checkout_unavailable" });
        (op ?? []).forEach((r: { bot_id: string }) => { const sl = eggIdToSlug.get(r.bot_id); if (sl) ownedEgg.push(sl); });
        // legacy preset hordes the buyer owns (same rule as the owned_bots view)
        const { data: hp, error: hperr } = await admin.from("purchases").select("horde_id").eq("user_id", user.id).eq("status", "paid").not("horde_id", "is", null);
        if (hperr) return json(503, { error: "checkout_unavailable" });
        const hids = (hp ?? []).map((r: { horde_id: string }) => r.horde_id);
        if (hids.length) {
          const { data: hi, error: hierr } = await admin.from("horde_items").select("bot_id").in("horde_id", hids).in("bot_id", eggIds);
          if (hierr) return json(503, { error: "checkout_unavailable" });
          (hi ?? []).forEach((r: { bot_id: string }) => { const sl = eggIdToSlug.get(r.bot_id); if (sl) ownedEgg.push(sl); });
        }
      }
    }
    // ONE formula (bh-deals.js). The member 10% is applied below for every item type, so it is left out here (isMember: false).
    const dl = deals.compute({ items: dealItems, owned: ownedEgg, isMember: false });
    // A built horde needs 2+ new bots (already-owned bots were removed above and never count), unless the one new bot unlocks an Easter egg.
    if (n < 2 && !(n === 1 && dl.eggPct > 0)) return json(400, { error: "horde_too_small", already_owned: alreadyOwned });
    const pct = n === 1 ? dl.eggPct : dl.tierPct;   // custom_hordes.discount_pct is one of 0/10/20/30; the exact price is price_cents
    const total: number = dl.totalCents;            // already >= 50c (editable seller prices never break the deals)
    const { data: ch, error: cherr } = await admin.from("custom_hordes").insert({
      user_id: user.id, bot_slugs: hordeFinal, list_price_cents: listCents, price_cents: total, discount_pct: pct, owned_count: 0,
    }).select("id").single();
    if (cherr || !ch) return json(503, { error: "checkout_unavailable" });
    customHordeId = ch.id;
    const dealBits: string[] = [];
    if (dl.packs.length) dealBits.push(`${dl.packs.length} pack${dl.packs.length === 1 ? "" : "s"} at $7${dl.free.length ? ` + ${dl.free.length} free` : ""}`);
    else if (pct && n > 1) dealBits.push(`${pct}% off`);
    if (dl.eggPct) dealBits.push(`${dl.eggPct}% bonus`);
    name = `Your BotHorde (${n} bot${n === 1 ? "" : "s"}${dealBits.length ? `, ${dealBits.join(", ")}` : ""})`;
    priceCents = total;
  } else if (botId) {
    const { data } = await admin.from("bots").select("name, price_cents, is_test, tier, category, designer_id, members_only, revisions_free, revision_price_cents").eq("id", botId).eq("status", "approved").maybeSingle();
    if (!data) return json(404, { error: "not_for_sale" });
    if (data.members_only === true && !isMember) return json(403, { error: "members_only" });   // members-only bots need an active $4 or $12 membership
    // TEST-KEY GUARD: while Stripe is in test mode, only the hidden test bot can be bought,
    // so nobody can get a real bot free with a test card. Lifted automatically once a live key is set.
    if (key.startsWith("sk_test") && data.is_test !== true) return json(403, { error: "checkout_not_open" });
    // must have an approved revision to deliver
    const { data: rev } = await admin.from("bot_revisions").select("id").eq("bot_id", botId).eq("status", "approved").limit(1);
    if (!rev?.length) return json(404, { error: "not_for_sale" });
    name = data.name; priceCents = data.price_cents; isMarketplace = data.category === "marketplace";
    revFree = data.revisions_free === true;
    revPrice = Number.isInteger(data.revision_price_cents) ? Math.min(data.revision_price_cents as number, data.price_cents) : null;
    if (isMarketplace) {      // listings are only for sale while the seller holds an active Seller membership
      const { data: sm } = await admin.from("memberships").select("status, current_period_end, plan").eq("user_id", data.designer_id).maybeSingle();
      const live = !!sm && sm.plan === "seller" && ["active", "trialing"].includes(sm.status) && (!sm.current_period_end || new Date(sm.current_period_end).getTime() > Date.now());
      if (!live) return json(404, { error: "not_for_sale" });
    }
  } else if (packSlug) {
    // PACKS: price and on/off switch come from public.packs only.
    const { data: pk, error: pkerr } = await admin.from("packs").select("id, name, price_cents, active").eq("slug", packSlug).maybeSingle();
    if (pkerr) return json(503, { error: "checkout_unavailable" });
    if (!pk || pk.active !== true) return json(404, { error: "not_for_sale" });
    if (key.startsWith("sk_test")) return json(403, { error: "checkout_not_open" });   // packs are never test items
    // Every bot in the pack must be deliverable: approved bot, approved revision, file present in bot-zips.
    const { data: items, error: iterr } = await admin.from("pack_bots").select("bot_slug").eq("pack_id", pk.id);
    if (iterr) return json(503, { error: "checkout_unavailable" });
    const slugs = (items ?? []).map((r: { bot_slug: string }) => r.bot_slug);
    if (!slugs.length) return json(404, { error: "not_for_sale" });
    const { data: pbots, error: pberr } = await admin.from("bots").select("id, slug, members_only").in("slug", slugs).eq("status", "approved").eq("is_test", false);
    if (pberr) return json(503, { error: "checkout_unavailable" });
    if (!pbots || pbots.length !== slugs.length) return json(404, { error: "not_for_sale" });
    if (!isMember && pbots.some((b: { members_only?: boolean }) => b.members_only === true)) return json(403, { error: "members_only" });
    const { data: prevs, error: prerr } = await admin.from("bot_revisions").select("bot_id, storage_path").in("bot_id", pbots.map((b: { id: string }) => b.id)).eq("status", "approved");
    if (prerr) return json(503, { error: "checkout_unavailable" });
    const deliverable = new Set<string>();
    for (const r of (prevs ?? []) as { bot_id: string; storage_path: string | null }[]) {
      if (!r.storage_path) continue;
      const slash = r.storage_path.lastIndexOf("/");
      const folder = r.storage_path.slice(0, slash), file = r.storage_path.slice(slash + 1);
      const { data: objs } = await admin.storage.from("bot-zips").list(folder, { search: file, limit: 100 });
      if ((objs ?? []).some((o: { name: string }) => o.name === file)) deliverable.add(r.bot_id);
    }
    if (pbots.some((b: { id: string }) => !deliverable.has(b.id))) return json(404, { error: "not_for_sale" });
    packId = pk.id;
    name = pk.name; priceCents = pk.price_cents;
  } else {
    const { data } = await admin.from("hordes").select("name, price_cents").eq("id", hordeId!).eq("status", "approved").maybeSingle();
    if (!data) return json(404, { error: "not_for_sale" });
    // TEST-KEY GUARD: hordes are never test items, so they are closed while Stripe is in test mode.
    if (key.startsWith("sk_test")) return json(403, { error: "checkout_not_open" });
    name = data.name; priceCents = data.price_cents;
  }
  if (!Number.isInteger(priceCents) || priceCents < 50) return json(409, { error: "price_not_purchasable" }); // Stripe minimum is 50 cents

  // Already owned? (one paid purchase per user per item is also enforced by a unique index)
  if (!customHordeId) {   // built hordes: owned bots were already removed above
    let owned = admin.from("purchases").select("id").eq("user_id", user.id).eq("status", "paid");
    owned = botId ? owned.eq("bot_id", botId) : packId ? owned.eq("pack_id", packId) : owned.eq("horde_id", hordeId!);
    const { data: have } = await owned.limit(1);
    if (have?.length) {
      const revisionPurchase = !!botId && !isMember && await ownsOlderRevision(botId);
      if (!revisionPurchase) return json(409, { error: "already_owned" });
      if (revFree) return json(409, { error: "revision_free" });           // seller made the newest revision free: update instead
      if (revPrice !== null && revPrice >= 50) { priceCents = revPrice; name = `${name} (newest revision)`; }
    }
  }


  const stripe = new Stripe(key, { httpClient: Stripe.createFetchHttpClient(), apiVersion: "2024-11-20.acacia" as Stripe.LatestApiVersion });
  // MEMBER 10% (Ken, Dec 10): active members get an extra 10% off every purchase, after any horde/loyalty tier.
  // Round half-up to the cent. The quoted price is saved in public.checkout_quotes; the webhook accepts it.
  const listForQuote = priceCents;
  if (isMember) {
    priceCents = Math.max(50, Math.floor(priceCents * 0.9 + 0.5 + 1e-9));
    if (priceCents < 50) return json(409, { error: "price_not_purchasable" });
  }
  // v23: every sale is between members, judged on the amount ACTUALLY PAID (after the member 10%). Non-members need $5.00+ paid
  // (it includes a free month) or to join first. Any checkout paid at $5.00+ includes the free month (stripe-webhook grants it).
  if (!isMember && !deals.earnsFreeMonth(priceCents)) return json(403, { error: "membership_required", min_cents: MIN_NON_MEMBER_CENTS });
  const includesMonth = deals.earnsFreeMonth(priceCents);
  const { data: quote, error: qerr } = await admin.from("checkout_quotes").insert({
    user_id: user.id, list_cents: listForQuote, member: isMember, expected_cents: priceCents,
  }).select("id").single();
  if (qerr || !quote) return json(503, { error: "checkout_unavailable" });

  // Server-set identity + item. The webhook trusts ONLY these, never anything the browser sent.
  const quoteId: string = quote.id;
  const metadata: Record<string, string> = { user_id: user.id, price_cents: String(priceCents), quote_id: quoteId };
  if (customHordeId) {
    metadata.custom_horde_id = customHordeId;          // the webhook reads the saved bot list and price from public.custom_hordes
  }
  else if (botId) metadata.bot_id = botId; else if (packId) metadata.pack_id = packId; else metadata.horde_id = hordeId!;
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      client_reference_id: user.id,
      customer_email: user.email ?? undefined,
      metadata,
      payment_intent_data: isMarketplace ? { metadata, transfer_group: `bh_mkt_${quoteId}` } : { metadata },
      // One paid line item at the database price (after any horde tier and member discount).
      line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: priceCents, product_data: { name: name.slice(0, 120), ...(includesMonth ? { description: "Includes 1 free month of BotHorde membership (does not renew)." } : {}) } } }],
      // Short terms line on the Stripe page (no dashboard setting needed; links to our terms).
      custom_text: { submit: { message: "All sales final. Report issues within 5 days. [Terms](https://bothorde.com/terms.html#refunds)" } },
      success_url: `${ORIGIN}/console.html?paid=1`,
      cancel_url: `${ORIGIN}/checkout.html?canceled=1`,
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
    });
    if (!session.url) return json(502, { error: "checkout_unavailable" });
    return json(200, { url: session.url });
  } catch (e) {
    console.error("create-checkout stripe error", (e as Error).message);
    return json(502, { error: "checkout_unavailable" });
  }
});
