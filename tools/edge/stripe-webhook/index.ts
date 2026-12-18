// v17 (Dec 17, Ken): "membership ended" email (cancel-email.ts via Resend) on customer.subscription.deleted,
//   once per subscription; never blocks or fails the webhook response.
// v16 (Dec 17, Ken): the free month needs $5.00+ ACTUALLY PAID (amount_total, after the member 10%), not the list price.
// v15 (Dec 17, Ken): a paid checkout of $5.00+ (list price, before the member 10%) includes one free month of membership
//   (public.bh_grant_included_month: 30 days from the checkout, never shortens an existing one), and every paid purchase gets a
//   receipt email (receipt.ts via Resend, exactly once per purchase; skipped with a log line until RESEND_API_KEY is set).
// v13 (Dec 10): Guardian free-bot grant removed.
// v12 (Dec 10): owner-level comped Seller membership is never overwritten; owner's own sales never create seller earnings or transfers.
// v11 (Dec 10): Seller membership ($12/mo): memberships.plan set from the subscription price (1200 = seller, 400 = member).
// v10 (Dec 10): 7-day payout hold (seller_earnings.due_at); transfers only from the scheduled sweep; won dispute restores a canceled earning.
// v9 (Dec 10): member marketplace - seller_earnings ledger (75% of net) + Stripe Connect transfers; account.updated
//   (Connect endpoint, optional STRIPE_CONNECT_WEBHOOK_SECRET) syncs seller_accounts and releases pending payouts.
// v8 (Dec 10): bot/pack sessions may be paid at the member-discounted price quoted by create-checkout.
// BotHorde "stripe-webhook"  -- WRITTEN, NOT DEPLOYED. Deploy only after Ken connects the BotHorde Stripe SANDBOX
// and Security re-reviews.
//
// DEPLOY WITH verify_jwt = false (Stripe cannot send a Supabase JWT). Authenticity comes ONLY from the Stripe signature.
// Secrets (set by Ken, never in code or git):
//   STRIPE_SECRET_KEY      - sk_test_... until Ken OKs live mode
//   STRIPE_WEBHOOK_SECRET  - whsec_... of THIS endpoint
//   ALLOW_LIVE             - leave unset; live events/keys are refused unless exactly "yes"
// Stripe events to subscribe the endpoint to:
//   checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed,
//   charge.refunded, charge.dispute.created, charge.dispute.closed
//   + membership: customer.subscription.created/updated/deleted, invoice.payment_failed, invoice.paid
//
// Rules:
//  - raw body + constructEventAsync signature check; anything unsigned/invalid -> 400, nothing touched
//  - grant access only when payment_status === "paid"
//  - user + item come from server-set client_reference_id / metadata (set by create-checkout), never from the browser
//  - amount_total (and currency) must equal the DATABASE price, else NO access is granted (logged for manual review)
//  - idempotent: one MAIN row per stripe_session_id (partial unique index); a replayed "paid" never resurrects a refunded purchase
//  - (Guardian free-bot deal removed Dec 10; legacy free_with_purchase_id rows, if any, are still revoked with their session.)
//    Refunds / lost disputes set every row of the session to refunded, so the free bot is revoked too.
//  - Packs: metadata.pack_id (set by create-checkout) -> MAIN row with pack_id, plus one $0 paid row per bot in the pack
//    (public.pack_bots) linked by included_with_purchase_id. Idempotent per (pack purchase, bot). Refunds / lost disputes
//    revoke the pack row and every included bot (same stripe_session_id).
//  - Build your horde: metadata.custom_horde_id (set by create-checkout) -> MAIN row with custom_horde_id (public.custom_hordes
//    holds the server-computed price and bot list), plus one $0 paid row per bot linked by included_with_purchase_id, exactly
//    like packs. Idempotent per (horde purchase, bot). Refunds / lost disputes revoke the horde row and every included bot.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import Stripe from "npm:stripe@17.4.0";
import { recordEarning, reverseForSession, restoreForSession, syncAccount, releaseForSeller } from "./payouts.ts";
import { sendReceipt, receiptConfigured } from "./receipt.ts";
import { sendMembershipEnded } from "./cancel-email.ts";
console.log("bh-webhook boot: receipt email " + (receiptConfigured() ? "configured" : "NOT configured (RESEND_API_KEY missing)"));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  httpClient: Stripe.createFetchHttpClient(), apiVersion: "2024-11-20.acacia" as Stripe.LatestApiVersion,
});
const cryptoProvider = Stripe.createSubtleCryptoProvider();
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const ok = (body: unknown = { received: true }) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
const fail = (status: number, error: string) => new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json" } });

async function fulfil(s: Stripe.Checkout.Session): Promise<Response> {
  if (s.payment_status !== "paid") return ok({ ignored: "not_paid_yet" });   // async methods: wait for async_payment_succeeded
  if (s.mode === "subscription") return await membershipFromSession(s);
  if (s.mode !== "payment") return ok({ ignored: "not_payment_mode" });

  const userId = s.client_reference_id ?? "";
  const m = s.metadata ?? {};
  const botId = m.bot_id ?? null, hordeId = m.horde_id ?? null, packId = m.pack_id ?? null;
  const customHordeId = m.custom_horde_id ?? null;
  if (!UUID.test(userId) || m.user_id !== userId || [botId, hordeId, packId, customHordeId].filter((x) => x !== null).length !== 1 ||
      (botId && !UUID.test(botId)) || (hordeId && !UUID.test(hordeId)) || (packId && !UUID.test(packId)) ||
      (customHordeId && !UUID.test(customHordeId))) {
    console.error("REVIEW: checkout session with bad identity/metadata", s.id);
    return ok({ ignored: "bad_metadata" });
  }

  // Price check against the database, not the session metadata.
  const q = botId
    ? await admin.from("bots").select("price_cents").eq("id", botId).maybeSingle()
    : packId
    ? await admin.from("packs").select("price_cents").eq("id", packId).maybeSingle()   // pack price from the database
    : customHordeId
    ? await admin.from("custom_hordes").select("price_cents, user_id").eq("id", customHordeId).maybeSingle()   // built-horde price, computed by create-checkout
    : await admin.from("hordes").select("price_cents").eq("id", hordeId!).maybeSingle();
  let dbPrice = q.data?.price_cents;
  if (customHordeId && !q.error && q.data && (q.data as { user_id?: string }).user_id !== userId) {
    console.error("REVIEW: built horde belongs to another user, NO access granted", s.id);
    return ok({ ignored: "horde_user_mismatch" });
  }
  // MEMBER 10% (Dec 10): create-checkout saves the price it charged in public.checkout_quotes (metadata.quote_id,
  // server-set). The paid amount may equal that quote (bot, pack and horde sessions).
  const quoteId = m.quote_id ?? null;
  if (quoteId && UUID.test(quoteId) && typeof dbPrice === "number" && s.amount_total !== dbPrice) {
    const qt = await admin.from("checkout_quotes").select("expected_cents, user_id").eq("id", quoteId).maybeSingle();
    if (qt.error) return fail(500, "db_error");
    if (qt.data && qt.data.user_id === userId && qt.data.expected_cents === s.amount_total && typeof s.amount_total === "number" && s.amount_total < dbPrice) {
      dbPrice = qt.data.expected_cents;
    }
  }
  if (q.error) return fail(500, "db_error");                                  // let Stripe retry
  if (typeof dbPrice !== "number" || s.amount_total !== dbPrice || s.currency !== "usd") {
    console.error("REVIEW: amount mismatch, NO access granted", s.id, { paid: s.amount_total, db: dbPrice, cur: s.currency });
    return ok({ ignored: "amount_mismatch" });                                // 200: retries cannot fix it; needs a human (refund or fix)
  }

  // MAIN row of this session only (free_with_purchase_id is null). The Guardian deal adds a second,
  // $0 row for the free bot that shares this stripe_session_id, so every lookup here must skip it.
  const existing = await admin.from("purchases").select("id, status").eq("stripe_session_id", s.id).is("free_with_purchase_id", null).is("included_with_purchase_id", null).maybeSingle();
  if (existing.error) return fail(500, "db_error");
  if (existing.data?.status === "refunded") return ok({ ignored: "already_refunded" });   // never resurrect

  let mainId: string;
  if (existing.data) {
    // Replay of a paid event: refresh the main row (same values).
    const { error } = await admin.from("purchases")
      .update({ user_id: userId, bot_id: botId, horde_id: hordeId, pack_id: packId, custom_horde_id: customHordeId, status: "paid", amount_cents: s.amount_total })
      .eq("id", existing.data.id).neq("status", "refunded");
    if (error) return mainWriteError(s.id, error);
    mainId = existing.data.id;
  } else {
    const ins = await admin.from("purchases").insert({
      user_id: userId, bot_id: botId, horde_id: hordeId, pack_id: packId, custom_horde_id: customHordeId, stripe_session_id: s.id, status: "paid", amount_cents: s.amount_total,
    }).select("id").single();
    if (ins.error || !ins.data) {
      if (ins.error?.code === "23505") {
        // Concurrent delivery of the same event? Re-read the main row.
        const again = await admin.from("purchases").select("id, status").eq("stripe_session_id", s.id).is("free_with_purchase_id", null).is("included_with_purchase_id", null).maybeSingle();
        if (again.error) return fail(500, "db_error");
        if (again.data) {
          if (again.data.status === "refunded") return ok({ ignored: "already_refunded" });
          return await grantExtras(s, userId, botId, packId, again.data.id, customHordeId);
        }
      }
      return mainWriteError(s.id, ins.error ?? { message: "insert returned no row" });
    }
    mainId = ins.data.id;
  }
  return await grantExtras(s, userId, botId, packId, mainId, customHordeId);
}

// Pack bots for pack purchases; built-horde bots for built hordes (exactly one item per session).
async function grantExtras(s: Stripe.Checkout.Session, userId: string, botId: string | null, packId: string | null, mainId: string, customHordeId: string | null = null): Promise<Response> {
  if (customHordeId) return await grantIncludedBots(s, userId, mainId, async () => {
    const ch = await admin.from("custom_hordes").select("bot_slugs").eq("id", customHordeId).maybeSingle();
    return { error: ch.error, slugs: (ch.data?.bot_slugs ?? []) as string[] };
  }, "horde");
  if (packId) return await grantPackBots(s, userId, packId, mainId);
  return ok();
}

// PACKS: grant every bot in the pack as a $0 paid row linked to the pack purchase (included_with_purchase_id).
// Idempotent: purchases_one_included_bot is unique on (included_with_purchase_id, bot_id). A bot the buyer already
// owns from another paid purchase is skipped (purchases_one_paid_bot), since they already have it.
async function grantPackBots(s: Stripe.Checkout.Session, userId: string, packId: string, mainId: string): Promise<Response> {
  return await grantIncludedBots(s, userId, mainId, async () => {
    const items = await admin.from("pack_bots").select("bot_slug").eq("pack_id", packId);
    return { error: items.error, slugs: (items.data ?? []).map((r: { bot_slug: string }) => r.bot_slug) };
  }, "pack");
}

// PACKS and BUILT HORDES: grant every bot as a $0 paid row linked to the main purchase (included_with_purchase_id).
// Idempotent: purchases_one_included_bot is unique on (included_with_purchase_id, bot_id). A bot the buyer already
// owns from another paid purchase is skipped (purchases_one_paid_bot), since they already have it.
async function grantIncludedBots(
  s: Stripe.Checkout.Session, userId: string, mainId: string,
  loadSlugs: () => Promise<{ error: unknown; slugs: string[] }>, kind: "pack" | "horde",
): Promise<Response> {
  const parent = await admin.from("purchases").select("status").eq("id", mainId).maybeSingle();
  if (parent.error) return fail(500, "db_error");
  if (parent.data?.status !== "paid") return ok({ [kind]: `skipped_${kind}_not_paid` });

  const items = await loadSlugs();
  if (items.error) return fail(500, "db_error");
  const slugs = items.slugs;
  if (!slugs.length) {
    console.error(`REVIEW: paid ${kind} has no bots listed`, s.id);
    return ok({ [kind]: "no_bots" });
  }
  const bots = await admin.from("bots").select("id, slug").in("slug", slugs);
  if (bots.error) return fail(500, "db_error");
  const bySlug = new Map<string, string>((bots.data ?? []).map((b: { id: string; slug: string }) => [b.slug, b.id]));

  const have = await admin.from("purchases").select("bot_id").eq("included_with_purchase_id", mainId);
  if (have.error) return fail(500, "db_error");
  const granted = new Set<string>((have.data ?? []).map((r: { bot_id: string }) => r.bot_id));

  const result: Record<string, string> = {};
  let retry = false;
  for (const slug of slugs) {
    const botId = bySlug.get(slug);
    if (!botId) { result[slug] = "bot_missing"; console.error(`REVIEW: ${kind} bot not in bots table, not granted`, s.id, slug); continue; }
    if (granted.has(botId)) { result[slug] = "already_granted"; continue; }
    const { error } = await admin.from("purchases").insert({
      user_id: userId, bot_id: botId, horde_id: null, stripe_session_id: s.id, status: "paid", amount_cents: 0,
      included_with_purchase_id: mainId,
    });
    if (!error) { result[slug] = "granted"; continue; }
    if (error.code === "23505") {
      const again = await admin.from("purchases").select("id").eq("included_with_purchase_id", mainId).eq("bot_id", botId).limit(1);
      if (again.data?.length) { result[slug] = "already_granted"; continue; }
      result[slug] = "already_owned";
      console.error(`REVIEW: ${kind} bot already owned by buyer, no ${kind} row added`, s.id, slug);
      continue;
    }
    retry = true;
    result[slug] = "write_failed";
    console.error(`${kind} bot grant failed`, s.id, slug, error.message);
  }
  if (retry) return fail(500, "db_error");                         // Stripe retries; grants above are idempotent
  return ok({ [kind]: result });
}

function mainWriteError(sessionId: string, error: { code?: string; message: string }): Response {
  // Second paid checkout for the same item hits purchases_one_paid_bot / _horde. Do not 500 (Stripe would retry);
  // log it so Ken can refund the duplicate, and acknowledge the event.
  if (error.code === "23505") {
    console.error("REVIEW: duplicate paid purchase, refund needed", sessionId, error.message);
    return ok({ ignored: "already_owned_refund" });
  }
  console.error("purchase write failed", sessionId, error.message);
  return fail(500, "db_error");
}

// (The Guardian free-bot deal ended Dec 10: any free_bot_id left in old session metadata is ignored; no free row is ever granted.)


// ---------- AFTER A PAID ONE-TIME CHECKOUT: free month (if $5+) + receipt email. Never fails the webhook. ----------
const INCLUDED_MONTH_MIN_CENTS = 500;
async function afterPaid(s: Stripe.Checkout.Session): Promise<void> {
  if (s.mode !== "payment" || s.payment_status !== "paid") return;
  const userId = s.client_reference_id ?? "";
  if (!UUID.test(userId)) return;
  const { data: main } = await admin.from("purchases").select("id, amount_cents, status, user_id").eq("stripe_session_id", s.id)
    .is("free_with_purchase_id", null).is("included_with_purchase_id", null).maybeSingle();
  if (!main || main.status !== "paid" || main.user_id !== userId) return;     // ignored / mismatched sessions get nothing
  const paidCents = typeof s.amount_total === "number" ? s.amount_total : (main.amount_cents ?? 0);   // v16: what was actually paid
  let until: string | null = null;
  if (paidCents >= INCLUDED_MONTH_MIN_CENTS) {
    const { data, error } = await admin.rpc("bh_grant_included_month", { p_uid: userId, p_from: new Date(s.created * 1000).toISOString() });
    if (error) console.error("REVIEW: included month grant failed", s.id, error.message); else until = (data as string | null) ?? null;
  }
  await sendReceipt(admin, { userId, purchaseId: main.id, sessionKey: s.id, amountCents: main.amount_cents ?? s.amount_total ?? 0, membershipUntil: until });
}

// ---------- MEMBERSHIP ($4/month subscription, created by the "membership" function) ----------
type SubLike = Stripe.Subscription & { current_period_end?: number };
function periodEnd(sub: SubLike): string | null {
  const t = sub.current_period_end ?? (sub.items?.data?.[0] as unknown as { current_period_end?: number })?.current_period_end;
  return typeof t === "number" ? new Date(t * 1000).toISOString() : null;
}
async function saveSub(userId: string, sub: SubLike, endedEvent = false): Promise<Response> {
  // Owner-level complimentary membership (memberships.comped) is never overwritten by Stripe subscription events.
  const { data: cur } = await admin.from("memberships").select("comped, status, stripe_subscription_id").eq("user_id", userId).maybeSingle();
  if (cur?.comped === true) return ok({ ignored: "comped_membership" });
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null;
  const { error } = await admin.from("memberships").upsert({
    user_id: userId, stripe_customer_id: customer, stripe_subscription_id: sub.id, status: sub.status,
    plan: sub.items?.data?.[0]?.price?.unit_amount === 1200 ? "seller" : "member",   // $12 = Seller membership, $4 = regular
    current_period_end: periodEnd(sub), cancel_at_period_end: !!sub.cancel_at_period_end, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) { console.error("membership upsert failed", sub.id, error.message); return fail(500, "db_error"); }
  // v17: "membership ended" email, only when this subscription actually ends (was not already canceled) and it is the
  // subscription on the member's row (a stale deleted event for an older subscription sends nothing).
  if (endedEvent && sub.status === "canceled" && cur?.status !== "canceled" && (!cur?.stripe_subscription_id || cur.stripe_subscription_id === sub.id)) {
    try { await sendMembershipEnded(admin, { userId, plan: sub.items?.data?.[0]?.price?.unit_amount === 1200 ? "seller" : "member", subscriptionId: sub.id }); }
    catch (e) { console.error("membership-ended email error", sub.id, (e as Error).message); }
  }
  return ok({ membership: sub.status });
}
async function membershipFromSession(s: Stripe.Checkout.Session): Promise<Response> {
  const userId = s.client_reference_id ?? "";
  if (!UUID.test(userId) || s.metadata?.user_id !== userId || s.metadata?.kind !== "membership") {
    console.error("REVIEW: subscription session with bad metadata", s.id); return ok({ ignored: "bad_metadata" });
  }
  const subId = typeof s.subscription === "string" ? s.subscription : s.subscription?.id;
  if (!subId) return ok({ ignored: "no_subscription" });
  const sub = await stripe.subscriptions.retrieve(subId);
  const amt = sub.items?.data?.[0]?.price?.unit_amount;
  if ((amt !== 400 && amt !== 1200) || sub.currency !== "usd") {
    console.error("REVIEW: membership price mismatch", s.id); return ok({ ignored: "amount_mismatch" });
  }
  return await saveSub(userId, sub as SubLike);
}
async function membershipFromSub(subOrId: string | Stripe.Subscription | null | undefined, endedEvent = false): Promise<Response> {
  const id = typeof subOrId === "string" ? subOrId : subOrId?.id;
  if (!id) return ok({ ignored: "no_subscription" });
  const sub = await stripe.subscriptions.retrieve(id) as SubLike;      // fresh state, never trust event ordering
  let userId = sub.metadata?.user_id ?? "";
  if (!UUID.test(userId)) {
    const { data } = await admin.from("memberships").select("user_id").eq("stripe_subscription_id", id).maybeSingle();
    userId = data?.user_id ?? "";
  }
  if (!UUID.test(userId) || sub.metadata?.kind !== "membership") return ok({ ignored: "not_a_membership" });
  return await saveSub(userId, sub, endedEvent);
}

// charge / dispute events carry a payment_intent, not a session id: map back through Stripe.
async function sessionIdForPaymentIntent(pi: string | Stripe.PaymentIntent | null): Promise<string | null> {
  const id = typeof pi === "string" ? pi : pi?.id;
  if (!id) return null;
  const list = await stripe.checkout.sessions.list({ payment_intent: id, limit: 1 });
  return list.data[0]?.id ?? null;
}
async function setStatus(sessionId: string | null, status: "refunded" | "paid" | "failed", onlyFrom?: string[]): Promise<Response> {
  if (!sessionId) return ok({ ignored: "no_session" });
  let q = admin.from("purchases").update({ status }).eq("stripe_session_id", sessionId);
  if (onlyFrom) q = q.in("status", onlyFrom);
  const { error } = await q;
  if (error) return fail(500, "db_error");
  return ok();
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return fail(405, "method_not_allowed");
  const sig = req.headers.get("stripe-signature");
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const connectSecret = Deno.env.get("STRIPE_CONNECT_WEBHOOK_SECRET") ?? "";   // optional: Connect ("connected accounts") endpoint
  if (!sig || !secret) return fail(400, "unsigned");

  const body = await req.text();                                              // RAW body, byte for byte
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, sig, secret, undefined, cryptoProvider);
  } catch {
    if (!connectSecret) return fail(400, "bad_signature");
    try { event = await stripe.webhooks.constructEventAsync(body, sig, connectSecret, undefined, cryptoProvider); }
    catch { return fail(400, "bad_signature"); }
  }

  if (event.livemode && Deno.env.get("ALLOW_LIVE") !== "yes") return ok({ ignored: "live_mode_not_enabled" });

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
      {
        const cs = event.data.object as Stripe.Checkout.Session;
        const res = await fulfil(cs);
        if (res.status === 200) {
          try { await recordEarning(admin, stripe, cs); } catch (e) { console.error("seller earning error", cs.id, (e as Error).message); }
          try { await afterPaid(cs); } catch (e) { console.error("after-paid error", cs.id, (e as Error).message); }
        }
        return res;
      }
      case "checkout.session.async_payment_failed":
        return await setStatus((event.data.object as Stripe.Checkout.Session).id, "failed", ["pending"]);
      case "charge.refunded": {
        const c = event.data.object as Stripe.Charge;
        if (!c.refunded) return ok({ ignored: "partial_refund" });            // full refunds revoke access; partial ones are a manual call
        const rs = await sessionIdForPaymentIntent(c.payment_intent);
        const rr = await setStatus(rs, "refunded");
        if (rs) await reverseForSession(admin, stripe, rs);
        return rr;
      }
      case "charge.dispute.created": {
        const ds = await sessionIdForPaymentIntent((event.data.object as Stripe.Dispute).payment_intent);
        const dr = await setStatus(ds, "refunded", ["paid"]);
        if (ds) await reverseForSession(admin, stripe, ds);
        return dr;
      }
      case "account.updated": {
        const uid = await syncAccount(admin, event.data.object as Stripe.Account);
        if (uid) await releaseForSeller(admin, stripe, uid);
        return ok();
      }
      case "charge.dispute.closed": {
        const d = event.data.object as Stripe.Dispute;
        if (d.status !== "won") return ok();                                  // lost/other: stays revoked
        const ws = await sessionIdForPaymentIntent(d.payment_intent);
        const wr = await setStatus(ws, "paid", ["refunded"]);
        if (ws) await restoreForSession(admin, ws);                           // seller's held earning becomes payable again
        return wr;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
        return await membershipFromSub(event.data.object as Stripe.Subscription);
      case "customer.subscription.deleted":
        return await membershipFromSub(event.data.object as Stripe.Subscription, true);
      case "invoice.payment_failed":
      case "invoice.paid":
        return await membershipFromSub((event.data.object as Stripe.Invoice).subscription as string | null);
      default:
        return ok({ ignored: event.type });
    }
  } catch (e) {
    console.error("webhook handler error", event.id, (e as Error).message);
    return fail(500, "handler_error");                                        // Stripe retries with backoff
  }
});
