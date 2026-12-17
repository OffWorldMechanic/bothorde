// BotHorde member marketplace payouts (shared by stripe-webhook and marketplace).
// Ledger: public.seller_earnings, one row per paid member-bot purchase (unique purchase_id).
// Seller gets 75% of net (gross - Stripe fee - tax), rounded down to the cent. BotHorde keeps the rest.
// Stripe Connect, separate charges and transfers: after the charge succeeds, transfer the seller's share to their
// Express account with transfer_group + source_transaction. Idempotency key per earning row, so a retry never pays twice.
// Seller not onboarded yet -> row stays 'pending_payout' and is transferred when their account can take transfers.
import Stripe from "npm:stripe@17.4.0";
// deno-lint-ignore no-explicit-any
type Admin = any;

export const SELLER_SHARE = 0.75;
export const HOLD_DAYS = 7;   // a seller's share becomes payable this many days after the purchase
const DAY = 86_400_000;

// Owner-level (complimentary) Seller account, e.g. Ken's: sales settle to the BotHorde platform account, never to a connected account.
export async function isOwnerSeller(admin: Admin, uid: string): Promise<boolean> {
  const { data } = await admin.from("memberships").select("comped").eq("user_id", uid).maybeSingle();
  return data?.comped === true;
}

export async function recordEarning(admin: Admin, stripe: Stripe, s: Stripe.Checkout.Session): Promise<void> {
  const botId = s.metadata?.bot_id;
  if (s.mode !== "payment" || s.payment_status !== "paid" || !botId) return;
  const { data: bot } = await admin.from("bots").select("id, category, designer_id").eq("id", botId).maybeSingle();
  if (!bot || bot.category !== "marketplace" || !bot.designer_id) return;
  if (await isOwnerSeller(admin, bot.designer_id)) return;   // BotHorde owner's own bots settle to the platform: no ledger row, no Connect transfer
  const { data: pur } = await admin.from("purchases").select("id, created_at").eq("stripe_session_id", s.id).eq("bot_id", botId)
    .is("free_with_purchase_id", null).is("included_with_purchase_id", null).maybeSingle();
  if (!pur) return;
  const { data: have } = await admin.from("seller_earnings").select("id").eq("purchase_id", pur.id).maybeSingle();
  if (have) return;   // already recorded; the hourly sweep sends it once it is due
  const { data: sub } = await admin.from("member_submissions").select("id").eq("bot_id", botId).maybeSingle();

  const gross = s.amount_total ?? 0;
  const tax = s.total_details?.amount_tax ?? 0;
  let fee = 0, chargeId: string | null = null, note: string | null = null, group: string | null = null;
  const piId = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id;
  if (piId) {
    const pi = await stripe.paymentIntents.retrieve(piId, { expand: ["latest_charge.balance_transaction"] });
    group = pi.transfer_group ?? null;
    const ch = pi.latest_charge as Stripe.Charge | null;
    if (ch && typeof ch === "object") {
      chargeId = ch.id;
      const bt = ch.balance_transaction as Stripe.BalanceTransaction | null;
      if (bt && typeof bt === "object") fee = bt.fee;
    }
  }
  if (!fee && gross > 0) { fee = Math.round(gross * 0.029) + 30; note = "fee_estimated"; }  // card fee estimate until Stripe reports it
  const net = Math.max(0, gross - fee - tax);
  const sellerCents = Math.floor(net * SELLER_SHARE);
  const { data: row, error } = await admin.from("seller_earnings").insert({
    seller_id: bot.designer_id, submission_id: sub?.id ?? null, bot_id: botId, purchase_id: pur.id,
    stripe_session_id: s.id, charge_id: chargeId, gross_cents: gross, fee_cents: fee, tax_cents: tax,
    net_cents: net, seller_cents: sellerCents, status: "pending_payout",
    due_at: new Date(new Date(pur.created_at).getTime() + HOLD_DAYS * DAY).toISOString(), transfer_group: group ?? `bh_pur_${pur.id}`, error: note,
  }).select("id").single();
  if (error) { if (!String(error.message).includes("duplicate")) console.error("seller_earnings insert", error.message); return; }
  // no transfer here: the earning is payable HOLD_DAYS after the purchase and the scheduled sweep pays it
}

// Move one earning to the seller's connected account, if they can take transfers. Safe to call any number of times.
export async function tryTransfer(admin: Admin, stripe: Stripe, earningId: string, dryRun = false): Promise<string> {
  const { data: e } = await admin.from("seller_earnings").select("*").eq("id", earningId).maybeSingle();
  if (!e || !["pending_payout", "failed", "transferring"].includes(e.status)) return "skip";
  if (e.seller_cents < 1) return "zero";
  if (await isOwnerSeller(admin, e.seller_id)) return "owner_settles_to_platform";   // never transferred; row is left as-is
  if (!e.due_at || new Date(e.due_at).getTime() > Date.now()) return "not_due";   // 7-day hold
  const { data: acct } = await admin.from("seller_accounts").select("stripe_account_id, transfers_active").eq("user_id", e.seller_id).maybeSingle();
  if (!acct || !acct.transfers_active) return "seller_not_ready";
  // the purchase must still be paid (not refunded / disputed)
  const { data: pur } = await admin.from("purchases").select("status").eq("id", e.purchase_id).maybeSingle();
  if (!pur || pur.status !== "paid") return "purchase_not_paid";
  if (dryRun) return "would_transfer";            // test mode: never touches Stripe or the row
  const { data: claimed } = await admin.from("seller_earnings").update({ status: "transferring", updated_at: new Date().toISOString() })
    .eq("id", e.id).in("status", ["pending_payout", "failed", "transferring"]).select("id");
  if (!claimed?.length) return "skip";
  try {
    const t = await stripe.transfers.create({
      amount: e.seller_cents, currency: "usd", destination: acct.stripe_account_id,
      transfer_group: e.transfer_group ?? undefined, source_transaction: e.charge_id ?? undefined,
      description: "BotHorde member bot sale (75% of net)",
      metadata: { earning_id: e.id, purchase_id: e.purchase_id ?? "", bot_id: e.bot_id ?? "" },
    }, { idempotencyKey: `bh-earning-${e.id}` });
    await admin.from("seller_earnings").update({ status: "transferred", transfer_id: t.id, error: null, updated_at: new Date().toISOString() }).eq("id", e.id);
    return "transferred";
  } catch (err) {
    await admin.from("seller_earnings").update({ status: "failed", error: String((err as Error).message).slice(0, 300), updated_at: new Date().toISOString() }).eq("id", e.id);
    return "failed";
  }
}

export async function releaseForSeller(admin: Admin, stripe: Stripe, sellerId: string): Promise<number> {
  const { data } = await admin.from("seller_earnings").select("id").eq("seller_id", sellerId).in("status", ["pending_payout", "failed"]).lte("due_at", new Date().toISOString()).limit(50);
  let n = 0;
  for (const r of data ?? []) if (await tryTransfer(admin, stripe, r.id) === "transferred") n++;
  return n;
}

// Full refund / lost dispute: cancel unpaid earnings, reverse transferred ones (idempotent).
// A dispute that BotHorde wins: earnings canceled by the dispute (never transferred) become payable again.
export async function restoreForSession(admin: Admin, sessionId: string): Promise<void> {
  await admin.from("seller_earnings").update({ status: "pending_payout", updated_at: new Date().toISOString() })
    .eq("stripe_session_id", sessionId).eq("status", "canceled").is("transfer_id", null);
}

export async function reverseForSession(admin: Admin, stripe: Stripe, sessionId: string): Promise<void> {
  const { data } = await admin.from("seller_earnings").select("id, status, transfer_id, seller_cents").eq("stripe_session_id", sessionId);
  for (const e of data ?? []) {
    if (["pending_payout", "failed"].includes(e.status)) {
      await admin.from("seller_earnings").update({ status: "canceled", updated_at: new Date().toISOString() }).eq("id", e.id).in("status", ["pending_payout", "failed"]);
    } else if (e.status === "transferred" && e.transfer_id) {
      try {
        await stripe.transfers.createReversal(e.transfer_id, { amount: e.seller_cents }, { idempotencyKey: `bh-reverse-${e.id}` });
        await admin.from("seller_earnings").update({ status: "reversed", updated_at: new Date().toISOString() }).eq("id", e.id);
      } catch (err) { console.error("transfer reversal failed", e.id, (err as Error).message); }
    }
  }
}

export async function syncAccount(admin: Admin, a: Stripe.Account): Promise<string | null> {
  const { data } = await admin.from("seller_accounts").update({
    details_submitted: !!a.details_submitted, payouts_enabled: !!a.payouts_enabled,
    transfers_active: a.capabilities?.transfers === "active", updated_at: new Date().toISOString(),
  }).eq("stripe_account_id", a.id).select("user_id").maybeSingle();
  return data?.user_id ?? null;
}
