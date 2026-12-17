// BotHorde purchase receipt email (Ken, Dec 17 2026: "Make sure when people make purchases they get an email").
// Sent through Resend. Needs the function secret RESEND_API_KEY (and a verified bothorde.com sending domain in Resend).
// Optional RESEND_FROM (default "BotHorde <orders@bothorde.com>"). With no key it does nothing and logs once.
// Exactly-once: purchases.receipt_sent_at is claimed with a conditional UPDATE before sending (Stripe retries never double-send),
// and Resend gets an Idempotency-Key per purchase. A failed send clears the claim and is logged; it never fails the purchase.
// deno-lint-ignore-file no-explicit-any
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const money = (c: number) => "$" + (Math.max(0, c) / 100).toFixed(2);
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Chicago" });

export function receiptConfigured(): boolean { return !!Deno.env.get("RESEND_API_KEY"); }

export async function sendReceipt(admin: any, o: { userId: string; purchaseId: string; sessionKey: string; amountCents: number; membershipUntil?: string | null }): Promise<string> {
  const key = Deno.env.get("RESEND_API_KEY") ?? "";
  if (!key) { console.warn("receipt email skipped: RESEND_API_KEY not set", o.purchaseId); return "no_key"; }
  const claim = await admin.from("purchases").update({ receipt_sent_at: new Date().toISOString() }).eq("id", o.purchaseId).is("receipt_sent_at", null).select("id");
  if (claim.error) { console.error("receipt claim failed", o.purchaseId, claim.error.message); return "claim_failed"; }
  if (!claim.data?.length) return "already_sent";
  const unclaim = async () => { await admin.from("purchases").update({ receipt_sent_at: null }).eq("id", o.purchaseId); };
  try {
    const { data: u } = await admin.auth.admin.getUserById(o.userId);
    const to = u?.user?.email;
    if (!to) { await unclaim(); return "no_email"; }
    // What was bought: every paid row of this checkout (main row + bots included with a pack or built horde).
    const { data: rows } = await admin.from("purchases").select("bot_id, pack_id, horde_id, custom_horde_id, included_with_purchase_id")
      .eq("user_id", o.userId).eq("stripe_session_id", o.sessionKey).eq("status", "paid");
    const r = (rows ?? []) as any[];
    const botIds = [...new Set(r.map((x) => x.bot_id).filter(Boolean))];
    const names: string[] = [];
    const main = r.find((x) => !x.included_with_purchase_id) ?? {};
    if (main.pack_id) { const { data } = await admin.from("packs").select("name").eq("id", main.pack_id).maybeSingle(); if (data?.name) names.push(data.name + " (pack)"); }
    if (main.horde_id) { const { data } = await admin.from("hordes").select("name").eq("id", main.horde_id).maybeSingle(); if (data?.name) names.push(data.name); }
    if (botIds.length) { const { data } = await admin.from("bots").select("name").in("id", botIds); for (const b of (data ?? []) as any[]) names.push(String(b.name).replace(/:\s*Historical Portrayal\s*$/i, "")); }
    if (!names.length) names.push("Your BotHorde bots");
    const total = o.amountCents > 0 ? money(o.amountCents) : "Free";
    const mem = o.membershipUntil ? "Your purchase includes BotHorde membership through " + day(o.membershipUntil) + ". While your membership is active you can download every bot you own." : "";
    const html = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#1b1b2b">' +
      '<h2 style="margin:0 0 12px">Thanks for your BotHorde purchase!</h2>' +
      '<p>Here is your receipt.</p><ul>' + names.map((n) => "<li>" + esc(n) + "</li>").join("") + "</ul>" +
      "<p><b>Total:</b> " + esc(total) + "</p>" + (mem ? "<p>" + esc(mem) + "</p>" : "") +
      '<p><a href="https://bothorde.com/console.html" style="display:inline-block;background:#ff3d9a;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Go to My horde to download</a></p>' +
      '<p style="font-size:12px;color:#666">All sales are final for digital bot downloads. Duplicate charges, broken downloads or files that don\'t match the listing: reply to this email or write to help@bothorde.com within 5 days. Cancel membership any time from the Menu on bothorde.com.</p>' +
      '<p style="font-size:12px;color:#666">Order reference: ' + esc(o.purchaseId.slice(0, 8)) + "</p></div>";
    const text = "Thanks for your BotHorde purchase!\n\n" + names.map((n) => "- " + n).join("\n") + "\n\nTotal: " + total + "\n" + (mem ? "\n" + mem + "\n" : "") +
      "\nDownload: https://bothorde.com/console.html\n\nAll sales are final for digital bot downloads. Problems? help@bothorde.com within 5 days.\nOrder reference: " + o.purchaseId.slice(0, 8) + "\n";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": "bh-receipt-" + o.purchaseId },
      body: JSON.stringify({ from: Deno.env.get("RESEND_FROM") || "BotHorde <orders@bothorde.com>", to: [to], reply_to: "help@bothorde.com", subject: "Your BotHorde purchase receipt", html, text }),
    });
    if (!res.ok) { console.error("receipt send failed", o.purchaseId, res.status, (await res.text()).slice(0, 200)); await unclaim(); return "send_failed"; }
    return "sent";
  } catch (e) { console.error("receipt error", o.purchaseId, (e as Error).message); await unclaim(); return "error"; }
}
