// v10 (Dec 17, Ken): every download needs an ACTIVE membership (paid monthly, the owner's comped row, or the free month
//   included with a $5+ purchase: memberships.included_until). Lapsed owners keep their purchases on record; a new
//   qualifying purchase or paying monthly unlocks them again.
// v9 (Dec 17): sellers can make the newest revision free for past buyers (bots.revisions_free); then no membership is needed to move up.
// v7 (Dec 10): serves the owner's chosen revision; the newest needs an active membership or a new purchase.
// BotHorde "download" v2 (live). Ownership check -> 60-second signed URL from the PRIVATE bot-zips bucket.
// verify_jwt = true. Service-role key comes from the built-in function env; it is never in code or git.
// Security re-check (Dec 3): approved to deploy. Unknown bot_id returns 404, not a FK 500.
// Rate-limit: insert the audit row first, then count, so parallel requests cannot all slip under the limit.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const ORIGIN = "https://bothorde.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HOURLY_LIMIT = 200; // was 30; raised so a 40-bot horde (plus one retry and a few single downloads) fits in one hour
const URL_TTL_SECONDS = 60;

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

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json(401, { error: "sign_in_required" });

  let input: { bot_id?: string; version?: number };
  try {
    const raw = await req.text();
    if (raw.length > 1024) return json(413, { error: "too_large" });
    input = JSON.parse(raw);
  } catch { return json(400, { error: "bad_json" }); }
  const botId = input.bot_id;
  if (typeof botId !== "string" || !UUID.test(botId)) return json(400, { error: "bad_bot_id" });
  const wantVersion = Number.isInteger(input.version) && (input.version as number) > 0 ? (input.version as number) : null;

  // Who is calling? Validated by Supabase Auth, not by trusting the token's contents.
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } }, auth: { persistSession: false },
  });
  const { data: u, error: uerr } = await userClient.auth.getUser();
  if (uerr || !u?.user) return json(401, { error: "sign_in_required" });
  const uid = u.user.id;

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Look the bot up BEFORE writing the audit row, so an unknown id is 404, not a foreign-key 500.
  const { data: botRow } = await admin.from("bots").select("status, revisions_free").eq("id", botId).maybeSingle();
  if (!botRow) return json(404, { error: "not_found" });
  if (botRow.status !== "approved") return json(404, { error: "no_longer_available" });

  // Throttle (and audit trail): INSERT FIRST, then count.
  const { data: logRow, error: lerr } = await admin.from("download_log").insert({ user_id: uid, bot_id: botId }).select("id").single();
  if (lerr || !logRow) return json(500, { error: "try_again" });
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from("download_log").select("id", { count: "exact", head: true }).eq("user_id", uid).gte("created_at", since);
  if ((count ?? 0) > HOURLY_LIMIT) {
    await admin.from("download_log").delete().eq("id", logRow.id);
    return json(429, { error: "slow_down", retry_after_seconds: 600 });
  }

  // Ownership: a paid purchase of the bot, or of a horde that contains it
  let owns = false;
  const direct = await admin.from("purchases").select("id").eq("user_id", uid).eq("status", "paid").eq("bot_id", botId).limit(1);
  if (direct.data?.length) owns = true;
  if (!owns) {
    const { data: hordes } = await admin.from("horde_items").select("horde_id").eq("bot_id", botId);
    const ids = (hordes ?? []).map((h) => h.horde_id);
    if (ids.length) {
      const viaHorde = await admin.from("purchases").select("id").eq("user_id", uid).eq("status", "paid").in("horde_id", ids).limit(1);
      if (viaHorde.data?.length) owns = true;
    }
  }
  if (!owns) return json(403, { error: "not_owned" });

  // MEMBERSHIP GATE (v10): one check, used for access and for moving to the newest revision.
  const { data: mem } = await admin.from("memberships").select("status, current_period_end, included_until").eq("user_id", uid).maybeSingle();
  const member = !!mem && ((["active", "trialing"].includes(mem.status) && (!mem.current_period_end || new Date(mem.current_period_end).getTime() > Date.now()))
    || (!!mem.included_until && new Date(mem.included_until).getTime() > Date.now()));
  if (!member) { await admin.from("download_log").delete().eq("id", logRow.id); return json(403, { error: "membership_required" }); }

  // REVISION CHOICE (v7, membership): serve the revision this owner is on (public.owned_bot_revisions).
  // New purchases start on the newest (DB trigger). Owners with no row yet (older purchases) start on the newest.
  // Asking for the newest when you are on an older one needs an active membership (then you move to it).
  const { data: latestRows } = await admin.from("bot_revisions").select("version").eq("bot_id", botId).eq("status", "approved").order("version", { ascending: false }).limit(1);
  const latestV = latestRows?.[0]?.version as number | undefined;
  if (!latestV) return json(404, { error: "no_approved_revision" });
  const { data: mine } = await admin.from("owned_bot_revisions").select("version").eq("user_id", uid).eq("bot_id", botId).maybeSingle();
  let serveV: number = mine?.version ?? latestV;
  if (!mine) await admin.from("owned_bot_revisions").upsert({ user_id: uid, bot_id: botId, version: latestV }, { onConflict: "user_id,bot_id", ignoreDuplicates: true });
  if (wantVersion && wantVersion !== serveV) {
    if (wantVersion !== latestV) return json(403, { error: "revision_not_available" });   // current or newest only, nothing in between
    if (!member && botRow.revisions_free !== true) return json(403, { error: "membership_required" });
    await admin.from("owned_bot_revisions").update({ version: latestV, updated_at: new Date().toISOString() }).eq("user_id", uid).eq("bot_id", botId);
    serveV = latestV;
  }

  // Only APPROVED revisions are ever served, and only from bot-zips
  const { data: revs } = await admin.from("bot_revisions").select("id, version, sha256, storage_path").eq("bot_id", botId).eq("status", "approved").eq("version", serveV).limit(1);
  const rev = revs?.[0];
  if (!rev) return json(404, { error: "no_approved_revision" });

  const { data: signed, error: serr } = await admin.storage.from("bot-zips").createSignedUrl(rev.storage_path, URL_TTL_SECONDS, { download: `bothorde-${botId.slice(0, 8)}-v${rev.version}.zip` });
  if (serr || !signed?.signedUrl) return json(404, { error: "file_missing" });

  await admin.from("download_log").update({ revision_id: rev.id }).eq("id", logRow.id);
  return json(200, { url: signed.signedUrl, version: rev.version, sha256: rev.sha256, expires_in: URL_TTL_SECONDS });
});
