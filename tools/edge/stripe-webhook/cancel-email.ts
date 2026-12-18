// BotHorde "membership ended" email (Ken, Dec 17 2026: "can we have emails work for purchase receipts and cancellations").
// Sent through Resend with the same secret, sender and style as the purchase receipt (receipt.ts), when Stripe reports
// customer.subscription.deleted (the membership has actually ended). The "cancellation scheduled" email is sent separately
// by the membership function at the moment the member cancels.
// Non-blocking: every failure is logged and returned as a string; it never throws, so the webhook response is never affected.
// Resend gets an Idempotency-Key per subscription so Stripe retries of the same event never double-send.
// deno-lint-ignore-file no-explicit-any
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export async function sendMembershipEnded(admin: any, o: { userId: string; plan?: string | null; subscriptionId: string }): Promise<string> {
  try {
    const key = Deno.env.get("RESEND_API_KEY") ?? "";
    if (!key) { console.warn("membership-ended email skipped: RESEND_API_KEY not set", o.subscriptionId); return "no_key"; }
    const { data: u } = await admin.auth.admin.getUserById(o.userId);
    const to = u?.user?.email;
    if (!to) { console.warn("membership-ended email skipped: no email", o.subscriptionId); return "no_email"; }
    const name = o.plan === "seller" ? "BotHorde Seller Membership" : "BotHorde Membership";
    const html = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#1b1b2b">' +
      '<h2 style="margin:0 0 12px">Your ' + esc(name) + ' has ended</h2>' +
      '<p>Your ' + esc(name) + ' has now ended, and no further renewal charges will occur.</p>' +
      '<p>Any bots you purchased individually remain available in your account.</p>' +
      '<p><a href="https://bothorde.com/console.html" style="display:inline-block;background:#ff3d9a;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Go to My horde</a></p>' +
      '<p style="font-size:12px;color:#666">You can rejoin any time at <a href="https://bothorde.com/membership.html">bothorde.com/membership.html</a>. Questions? Reply to this email or write to help@bothorde.com.</p></div>';
    const text = "Your " + name + " has ended\n\nYour " + name + " has now ended, and no further renewal charges will occur.\n\n" +
      "Any bots you purchased individually remain available in your account.\n\nMy horde: https://bothorde.com/console.html\n\n" +
      "You can rejoin any time at https://bothorde.com/membership.html. Questions? help@bothorde.com\n";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": "bh-membership-ended-" + o.subscriptionId },
      body: JSON.stringify({ from: Deno.env.get("RESEND_FROM") || "BotHorde <orders@bothorde.com>", to: [to], reply_to: "help@bothorde.com", subject: "Your " + name + " has ended", html, text }),
    });
    if (!res.ok) { console.error("membership-ended email send failed", o.subscriptionId, res.status, (await res.text()).slice(0, 200)); return "send_failed"; }
    return "sent";
  } catch (e) { console.error("membership-ended email error", o.subscriptionId, (e as Error).message); return "error"; }
}
