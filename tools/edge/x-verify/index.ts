// BotHorde "x-verify" v1 (Dec 17, 2026). verify_jwt = false: X sends the browser back here with no Supabase JWT, so the
// POST actions check the user's JWT themselves. Proves a member owns an X account with OAuth 2.0 (PKCE, confidential client).
//   GET  ?code&state             X callback: swaps the code, reads users/me, stores x_user_id / handle / blue check, revokes the token
//   POST {action:"config"}       public: is X set up yet, and which seller switches are on
//   POST {action:"status"}       signed in: my X verification
//   POST {action:"start"}        signed in: returns the x.com authorize URL
//   POST {action:"unlink"}       signed in: removes my X verification
//   POST {action:"admin_settings", set?}  admin: read or change require_x_to_sell / require_blue_check / require_2fa_to_sell
// Dormant until the secrets X_CLIENT_ID and X_CLIENT_SECRET exist: "start" answers not_configured, and require_x_to_sell can't be
// turned on. Only this function (service role) writes public.x_verifications; tokens are never stored.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const ORIGIN = "https://bothorde.com";
const BACK = ORIGIN + "/console.html";
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const REDIRECT = SB_URL.replace(/\/$/, "") + "/functions/v1/x-verify";
const admin = createClient(SB_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CID = () => Deno.env.get("X_CLIENT_ID") ?? "";
const CSECRET = () => Deno.env.get("X_CLIENT_SECRET") ?? "";
const ready = () => !!CID() && !!CSECRET();
const SETTINGS = ["require_x_to_sell", "require_blue_check", "require_2fa_to_sell"];
const cors = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin",
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const back = (result: string) => new Response(null, { status: 302, headers: { Location: BACK + "?x=" + result + "#account", "Cache-Control": "no-store" } });
const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rand = (n: number) => b64url(crypto.getRandomValues(new Uint8Array(n)));

async function userFrom(req: Request) {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  if (!jwt || jwt.split(".").length !== 3) return null;
  const { data } = await admin.auth.getUser(jwt);
  return data?.user ?? null;
}
async function readSettings() {
  const { data } = await admin.from("site_settings").select("key, value").in("key", SETTINGS);
  const o: Record<string, boolean> = {};
  for (const k of SETTINGS) o[k] = (data ?? []).some((r: { key: string; value: boolean }) => r.key === k && r.value === true);
  o.require_x_to_sell = o.require_x_to_sell && ready();     // stays off while X isn't set up
  return o;
}
const basic = () => "Basic " + btoa(CID() + ":" + CSECRET());

async function callback(url: URL) {
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(state)) return back("error");
  // single use: take the state row out first
  const { data: st } = await admin.from("x_oauth_states").delete().eq("state", state).select("user_id, verifier, created_at").maybeSingle();
  if (!st || Date.now() - new Date(st.created_at).getTime() > 15 * 60e3) return back("expired");
  if (url.searchParams.get("error") || !code) return back("cancel");
  if (!ready()) return back("soon");
  const tr = await fetch("https://api.x.com/2/oauth2/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: basic() },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIRECT, code_verifier: st.verifier, client_id: CID() }),
  });
  const tok = await tr.json().catch(() => ({}));
  if (!tr.ok || !tok.access_token) { console.error("x token", tr.status, JSON.stringify(tok).slice(0, 200)); return back("error"); }
  const mr = await fetch("https://api.x.com/2/users/me?user.fields=verified,verified_type,username", { headers: { Authorization: "Bearer " + tok.access_token } });
  const me = await mr.json().catch(() => ({}));
  // the token was only needed for users/me; revoke it right away (best effort)
  fetch("https://api.x.com/2/oauth2/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: basic() },
    body: new URLSearchParams({ token: tok.access_token, token_type_hint: "access_token", client_id: CID() }) }).catch(() => {});
  const d = me?.data;
  if (!mr.ok || !d?.id || !d?.username) { console.error("x users/me", mr.status, JSON.stringify(me).slice(0, 200)); return back("error"); }
  const xid = String(d.id), handle = String(d.username).slice(0, 50);
  const vtype = typeof d.verified_type === "string" ? d.verified_type.slice(0, 30) : null;
  const blue = d.verified === true || (!!vtype && vtype !== "none");
  // one BotHorde account per X account
  const { data: other } = await admin.from("x_verifications").select("user_id").eq("x_user_id", xid).maybeSingle();
  if (other && other.user_id !== st.user_id) return back("taken");
  const { error } = await admin.from("x_verifications").upsert({ user_id: st.user_id, x_user_id: xid, x_handle: handle, is_blue_verified: blue, verified_type: vtype, verified_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) { console.error("x save", error.message); return back(/duplicate|unique/i.test(error.message) ? "taken" : "error"); }
  return back("ok");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const url = new URL(req.url);
  try {
    if (req.method === "GET") return url.searchParams.has("state") ? await callback(url) : back("error");
    if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
    let b: Record<string, unknown>;
    try { const raw = await req.text(); if (raw.length > 5000) return json(413, { error: "too_large" }); b = JSON.parse(raw); } catch { return json(400, { error: "bad_json" }); }
    const action = String(b.action ?? "");
    if (action === "config") return json(200, { configured: ready(), settings: await readSettings() });
    const user = await userFrom(req);
    if (!user) return json(401, { error: "sign_in_required" });
    if (action === "status") {
      const { data } = await admin.from("x_verifications").select("x_handle, is_blue_verified, verified_type, verified_at").eq("user_id", user.id).maybeSingle();
      return json(200, { configured: ready(), verified: data ?? null, settings: await readSettings() });
    }
    if (action === "start") {
      if (!ready()) return json(503, { error: "not_configured" });
      const old = new Date(Date.now() - 15 * 60e3).toISOString();
      await admin.from("x_oauth_states").delete().lt("created_at", old);
      const { count } = await admin.from("x_oauth_states").select("state", { count: "exact", head: true }).eq("user_id", user.id);
      if ((count ?? 0) >= 5) return json(429, { error: "slow_down" });
      const state = rand(32), verifier = rand(48);
      const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
      const { error } = await admin.from("x_oauth_states").insert({ state, user_id: user.id, verifier });
      if (error) return json(500, { error: "db_error" });
      const q = new URLSearchParams({ response_type: "code", client_id: CID(), redirect_uri: REDIRECT, scope: "users.read tweet.read",
        state, code_challenge: challenge, code_challenge_method: "S256" });
      return json(200, { url: "https://x.com/i/oauth2/authorize?" + q.toString() });
    }
    if (action === "unlink") {
      await admin.from("x_verifications").delete().eq("user_id", user.id);
      return json(200, { ok: true });
    }
    if (action === "admin_settings") {
      const { data: isAdm } = await admin.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
      if (!isAdm) return json(403, { error: "forbidden" });
      const set = (b.set && typeof b.set === "object") ? b.set as Record<string, unknown> : {};
      for (const k of SETTINGS) {
        if (typeof set[k] !== "boolean") continue;
        if (k === "require_x_to_sell" && set[k] === true && !ready()) return json(409, { error: "x_not_configured" });
        const { error } = await admin.from("site_settings").upsert({ key: k, value: set[k], updated_at: new Date().toISOString() }, { onConflict: "key" });
        if (error) return json(500, { error: "db_error" });
      }
      const { data: raw } = await admin.from("site_settings").select("key, value").in("key", SETTINGS);
      return json(200, { configured: ready(), settings: await readSettings(), stored: raw ?? [], redirect_uri: REDIRECT });
    }
    return json(400, { error: "bad_action" });
  } catch (e) {
    console.error("x-verify error", (e as Error).message);
    return req.method === "GET" ? back("error") : json(500, { error: "server_error" });
  }
});
