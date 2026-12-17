// v11 (Dec 17): virus scan stage. A GitHub Action (.github/workflows/virus-scan.yml, ClamAV, no bot usage) claims pre-checked zips with
// worker_av_claim and reports CLEAN / INFECTED / ERROR with worker_av_report; INFECTED is blocked and the file deleted. Approving (one or
// "Approve all clean") now needs av_verdict CLEAN. Sale gate also honours the admin switches in public.site_settings: require a verified X
// account (only while the X app secrets exist), optional blue check, optional 2FA. Seller actions need the 2FA code (aal2) when 2FA is on.
// v10 (Dec 17): a clean submission-time prescan now lands straight in Ken's queue (status pass, scan PRECHECK_OK; Ken's eyes are the
// art check when no box worker ran). Sale gate adds the 10-listing cap (admin exempt). One pending logo at a time.
// New admin action admin_approve_clean: approves every clean queued zip and every pending (already pre-scanned) logo in one go.
// v9 (Dec 12): submission-time safety scan. logo_submit checks the real image bytes (PNG/JPG/WebP structure, size,
// hidden script/archive payloads) before a logo becomes pending; worker_prescan (DB trigger on member_submissions
// insert + periodic sweep) checks bot zips right after upload and marks bad ones blocked + deletes the file.
// v8 (Dec 10): owner-level comped Seller account gets no Connect setup; sweep skips owner earnings.
// BotHorde "marketplace" v1 (Dec 10). verify_jwt = true (callers send a user JWT, or the anon JWT + worker token).
// Member bot marketplace: box scan worker, Ken's approval queue, seller payouts (Stripe Connect Express).
//   Worker (header x-worker-token; sha256 in public.worker_tokens):  worker_claim, worker_report, connect_probe, payouts_sweep
//   Admin (signed-in user listed in public.admins):                  admin_queue, admin_decide
//   Member (signed in):                                              payouts_status, payouts_setup, payouts_dashboard
// Uploads and the member's own lists go straight through Supabase with RLS (member_submissions, storage member-submissions).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import Stripe from "npm:stripe@17.4.0";
import { unzipSync } from "npm:fflate@0.8.2";
import { isOwnerSeller, releaseForSeller, syncAccount, tryTransfer } from "./payouts.ts";
import { scanBotZip, scanLogo } from "./scan.ts";

const ORIGIN = "https://bothorde.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cors = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin",
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(SB_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { httpClient: Stripe.createFetchHttpClient(), apiVersion: "2024-11-20.acacia" as Stripe.LatestApiVersion });
const now = () => new Date().toISOString();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha256 = async (data: Uint8Array | string) => hex(await crypto.subtle.digest("SHA-256", (typeof data === "string" ? new TextEncoder().encode(data) : data) as unknown as ArrayBuffer));
const isSeller = async (uid: string) => {
  const { data } = await admin.from("memberships").select("status, current_period_end, plan").eq("user_id", uid).maybeSingle();
  return !!data && data.plan === "seller" && ["active", "trialing"].includes(data.status) && (!data.current_period_end || new Date(data.current_period_end).getTime() > Date.now());
};
const LISTING_CAP = 10;   // Ken, Dec 16: max 10 bots listed for sale per seller account (Ken's admin account exempt)
const isAdminUser = async (uid: string) => { const { data } = await admin.from("admins").select("user_id").eq("user_id", uid).maybeSingle(); return !!data; };
const VERDICTS: Record<string, string> = { PASS: "pass", NEEDS_REVIEW: "needs_review", BLOCKED: "blocked" };
const X_READY = () => !!Deno.env.get("X_CLIENT_ID") && !!Deno.env.get("X_CLIENT_SECRET");
async function settings() {
  const { data } = await admin.from("site_settings").select("key, value");
  const m = new Map((data ?? []).map((r: { key: string; value: boolean }) => [r.key, r.value === true]));
  return { requireX: m.get("require_x_to_sell") === true && X_READY(), requireBlue: m.get("require_blue_check") === true, require2fa: m.get("require_2fa_to_sell") === true };
}
async function hasVerifiedFactor(uid: string) {
  const { data } = await admin.auth.admin.getUserById(uid);
  return (data?.user?.factors ?? []).some((f: { status: string }) => f.status === "verified");
}
// Seller actions: when the user turned 2FA on, the session must have used the code (aal2).
function jwtAal(req: Request) {
  try { const p = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "").split(".")[1].replace(/-/g, "+").replace(/_/g, "/"); return String(JSON.parse(atob(p + "===".slice((p.length + 3) % 4))).aal ?? ""); } catch { return ""; }
}
const mfaOk = (user: { factors?: { status: string }[] }, req: Request) => !(user.factors ?? []).some((f) => f.status === "verified") || jwtAal(req) === "aal2";

async function isWorker(req: Request) {
  const t = req.headers.get("x-worker-token") ?? "";
  if (t.length < 32 || t.length > 200) return false;
  const { data } = await admin.from("worker_tokens").select("token_sha256").eq("token_sha256", await sha256(t)).maybeSingle();
  return !!data;
}
async function userFrom(req: Request) {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  if (!jwt) return null;
  const { data } = await admin.auth.getUser(jwt);
  return data?.user ?? null;
}
function slugify(name: string, id: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || "bot";
  return `${base}-${id.slice(0, 8)}`;
}

// ---------- worker ----------
async function workerClaim() {
  // stuck scans (worker died) go back in the queue after 30 minutes
  await admin.from("member_submissions").update({ status: "submitted", updated_at: now() })
    .eq("status", "scanning").lt("updated_at", new Date(Date.now() - 30 * 60e3).toISOString());
  for (let i = 0; i < 3; i++) {
    const { data: next } = await admin.from("member_submissions").select("id").eq("status", "submitted").order("created_at").limit(1).maybeSingle();
    if (!next) return json(200, { item: null });
    const { data: got } = await admin.from("member_submissions").update({ status: "scanning", updated_at: now() })
      .eq("id", next.id).eq("status", "submitted").select("id, user_id, bot_name, price_cents, file_path, file_name").maybeSingle();
    if (!got) continue;
    const { data: su, error } = await admin.storage.from("member-submissions").createSignedUrl(got.file_path, 600);
    if (error || !su) {
      await admin.from("member_submissions").update({ status: "needs_review", member_summary: "We couldn't find your uploaded file. Please upload it again.", notes: "file missing", updated_at: now() }).eq("id", got.id);
      continue;
    }
    return json(200, { item: { ...got, download_url: su.signedUrl } });
  }
  return json(200, { item: null });
}
async function workerReport(b: Record<string, unknown>) {
  const id = String(b.id ?? "");
  if (!UUID.test(id)) return json(400, { error: "bad_id" });
  const verdict = String(b.verdict ?? "");
  const status = VERDICTS[verdict] ?? "needs_review";             // scanner error -> human review
  const report = (b.report && typeof b.report === "object") ? b.report as Record<string, unknown> : { error: String(b.error ?? "scan_error") };
  let cardPath: string | null = null;
  if (typeof b.card_b64 === "string" && b.card_b64.length > 100 && b.card_b64.length < 2_700_000) {
    const bytes = Uint8Array.from(atob(b.card_b64), (c) => c.charCodeAt(0));
    if (bytes[0] === 0x89 && bytes[1] === 0x50) {                    // PNG
      cardPath = `${id}/card.png`;
      const { error } = await admin.storage.from("bot-icons").upload(cardPath, bytes, { contentType: "image/png", upsert: true });
      if (error) { console.error("card upload", error.message); cardPath = null; }
    }
  }
  const up = (report.upload && typeof report.upload === "object") ? report.upload as Record<string, unknown> : {};
  const upSha = typeof up.sha256 === "string" && /^[0-9a-f]{64}$/.test(up.sha256) ? up.sha256 : null;
  const art = typeof report.art_check === "string" ? report.art_check : null;
  const summary = typeof report.summary_for_member === "string" ? report.summary_for_member.slice(0, 2000)
    : "We couldn't finish the automatic check. BotHorde will review it by hand.";
  const { data, error } = await admin.from("member_submissions").update({
    status, scan_verdict: VERDICTS[verdict] ? verdict : "ERROR", scan_report: report, art_verdict: art, member_summary: summary,
    card_path: cardPath, sha256: upSha,
    scanned_at: now(), updated_at: now(),
  }).eq("id", id).eq("status", "scanning").select("id, status").maybeSingle();
  if (error) return json(500, { error: "db_error" });
  if (!data) return json(409, { error: "not_scanning" });
  return json(200, { ok: true, status: data.status, card_path: cardPath });
}

// ---------- virus scan (GitHub Action with ClamAV) ----------
async function workerAvClaim(b: Record<string, unknown>) {
  const lim = Math.min(Math.max(Number(b.limit ?? 10) || 10, 1), 20);
  const retry = new Date(Date.now() - 60 * 60e3).toISOString();
  const { data } = await admin.from("member_submissions").select("id, file_path, file_bytes, av_verdict, av_scanned_at")
    .in("status", ["pass", "needs_review"]).or(`av_verdict.is.null,and(av_verdict.eq.ERROR,av_scanned_at.lt.${retry})`)
    .order("created_at").limit(lim);
  const items = [];
  for (const r of data ?? []) {
    const { data: su } = await admin.storage.from("member-submissions").createSignedUrl(r.file_path, 900);
    if (su) items.push({ id: r.id, file_bytes: r.file_bytes, download_url: su.signedUrl });
    else await admin.from("member_submissions").update({ av_verdict: "ERROR", av_detail: "file missing", av_scanned_at: now(), updated_at: now() }).eq("id", r.id);
  }
  return json(200, { items });
}
async function workerAvReport(b: Record<string, unknown>) {
  const id = String(b.id ?? "");
  if (!UUID.test(id)) return json(400, { error: "bad_id" });
  const verdict = ["CLEAN", "INFECTED", "ERROR"].includes(String(b.verdict)) ? String(b.verdict) : "ERROR";
  const detail = typeof b.detail === "string" ? b.detail.slice(0, 500) : null;
  const engine = typeof b.engine === "string" ? b.engine.slice(0, 120) : null;
  const upd: Record<string, unknown> = { av_verdict: verdict, av_detail: detail, av_engine: engine, av_scanned_at: now(), updated_at: now() };
  if (verdict === "INFECTED") {
    upd.status = "blocked";
    upd.member_summary = ("Our virus scan flagged your upload" + (detail ? " (" + detail + ")" : "") + ". It was removed. Please check your files and upload a clean zip.").slice(0, 2000);
  }
  const { data, error } = await admin.from("member_submissions").update(upd).eq("id", id).in("status", ["pass", "needs_review"]).select("id, status, file_path").maybeSingle();
  if (error) return json(500, { error: "db_error" });
  if (!data) return json(409, { error: "not_waiting" });
  if (verdict === "INFECTED") await admin.storage.from("member-submissions").remove([data.file_path]);
  return json(200, { ok: true, status: data.status });
}

// ---------- admin ----------
async function adminQueue(b: Record<string, unknown>) {
  const which = b.which === "all" ? ["pass", "needs_review", "blocked", "rejected", "listed", "submitted", "scanning"] : ["pass", "needs_review"];
  const { data, error } = await admin.from("member_submissions")
    .select("id, user_id, bot_name, description, price_cents, file_path, file_name, file_bytes, status, scan_verdict, art_verdict, member_summary, card_path, scan_report, notes, bot_id, created_at, scanned_at, reviewed_at, av_verdict, av_detail, av_engine, av_scanned_at")
    .in("status", which).order("created_at", { ascending: true }).limit(100);
  if (error) return json(500, { error: "db_error" });
  const ids = [...new Set((data ?? []).map((r) => r.user_id))];
  const { data: profs } = ids.length ? await admin.from("profiles").select("id, display_name, designer_name").in("id", ids) : { data: [] };
  const names = new Map((profs ?? []).map((p: { id: string; display_name: string | null; designer_name: string | null }) => [p.id, p.designer_name || p.display_name || ""]));
  const out = [];
  for (const r of data ?? []) {
    const { data: s } = await admin.storage.from("member-submissions").createSignedUrl(r.file_path, 900);
    out.push({ ...r, file_path: undefined, seller_name: names.get(r.user_id) || "", zip_url: s?.signedUrl ?? null });
  }
  return json(200, { items: out });
}
async function adminDecide(b: Record<string, unknown>, reviewer: string) {
  const id = String(b.id ?? "");
  const decision = String(b.decision ?? "");
  const notes = typeof b.notes === "string" ? b.notes.slice(0, 2000) : null;
  if (!UUID.test(id) || !["approve", "reject"].includes(decision)) return json(400, { error: "bad_request" });
  const { data: sub } = await admin.from("member_submissions").select("*").eq("id", id).maybeSingle();
  if (!sub) return json(404, { error: "not_found" });
  if (decision === "reject") {
    if (sub.status === "listed") return json(409, { error: "already_listed" });
    await admin.from("member_submissions").update({ status: "rejected", notes, reviewed_at: now(), reviewed_by: reviewer, updated_at: now() }).eq("id", id);
    return json(200, { ok: true, status: "rejected" });
  }
  // SALE GATE: Ken approves (this call) + art PASS + scan pass/needs_review + price $0.25-$200
  const blockers: string[] = [];
  if (!(await isSeller(sub.user_id))) blockers.push("seller membership is not active");
  if (!["pass", "needs_review"].includes(sub.status)) blockers.push(`status is ${sub.status}`);
  if (!(sub.art_verdict === "PASS" || (sub.art_verdict == null && sub.scan_verdict === "PRECHECK_OK"))) blockers.push("art check is not PASS");
  if (!(await isAdminUser(sub.user_id))) {
    const { count: listed } = await admin.from("bots").select("id", { count: "exact", head: true }).eq("designer_id", sub.user_id).eq("status", "approved").eq("is_test", false);
    if ((listed ?? 0) >= LISTING_CAP) blockers.push(`seller already has ${LISTING_CAP} bots listed (the limit)`);
  }
  if (!(sub.price_cents >= 25 && sub.price_cents <= 20000)) blockers.push("price must be $0.25-$200");
  if (sub.av_verdict !== "CLEAN") blockers.push(sub.av_verdict === "INFECTED" ? "virus scan found a problem" : "virus scan has not passed yet");
  if (!(await isAdminUser(sub.user_id))) {
    const st = await settings();
    if (st.requireX) {
      const { data: xv } = await admin.from("x_verifications").select("is_blue_verified").eq("user_id", sub.user_id).maybeSingle();
      if (!xv) blockers.push("seller has not verified an X account");
      else if (st.requireBlue && !xv.is_blue_verified) blockers.push("seller's X account has no blue check");
    }
    if (st.require2fa && !(await hasVerifiedFactor(sub.user_id))) blockers.push("seller has not turned on 2FA");
  }
  if (blockers.length) return json(409, { error: "sale_gate", blockers });
  const { data: claim } = await admin.from("member_submissions").update({ status: "approved", notes, reviewed_at: now(), reviewed_by: reviewer, updated_at: now() })
    .eq("id", id).in("status", ["pass", "needs_review"]).select("id").maybeSingle();
  if (!claim) return json(409, { error: "changed_try_again" });
  const back = async (msg: string) => { await admin.from("member_submissions").update({ status: sub.status, updated_at: now() }).eq("id", id); return json(500, { error: msg }); };

  const { data: file, error: derr } = await admin.storage.from("member-submissions").download(sub.file_path);
  if (derr || !file) return await back("zip_missing");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const sum = await sha256(bytes);
  const fname = (sub.file_name && /^[A-Za-z0-9._-]{1,100}\.zip$/.test(sub.file_name)) ? sub.file_name : "bot.zip";
  const zipPath = `marketplace/${id}/${fname}`;
  const { error: uerr } = await admin.storage.from("bot-zips").upload(zipPath, bytes, { contentType: "application/zip", upsert: true });
  if (uerr) return await back("zip_copy_failed");
  // Icon art from the zip (names per the requirements file). Only these files are read; each is checked and copied to the public icons bucket.
  const ART: Record<string, { max: number; kind: "png" | "webp" }> = {
    "icon.png": { max: 204800, kind: "png" }, "icon-512.png": { max: 358400, kind: "png" },
    "icon-1024.png": { max: 1228800, kind: "png" }, "icon-animated.webp": { max: 1048576, kind: "webp" },
  };
  const artFiles: string[] = [];
  try {
    const found = unzipSync(bytes, { filter: (f) => { const n = f.name.split("/").pop() ?? ""; return f.name.split("/").length <= 2 && !!ART[n] && f.originalSize <= ART[n].max; } });
    for (const [full, data] of Object.entries(found)) {
      const n = full.split("/").pop() ?? ""; const spec = ART[n];
      const okMagic = spec.kind === "png" ? (data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47)
        : (data[0] === 0x52 && data[1] === 0x49 && data[8] === 0x57 && data[9] === 0x45);
      if (!spec || !okMagic || artFiles.includes(n)) continue;
      const { error: ae } = await admin.storage.from("bot-icons").upload(`${id}/${n}`, data, { contentType: spec.kind === "png" ? "image/png" : "image/webp", upsert: true });
      if (!ae) artFiles.push(n);
    }
  } catch (e) { console.error("art extract", (e as Error).message); }
  const { data: prof } = await admin.from("profiles").select("display_name, designer_name").eq("id", sub.user_id).maybeSingle();
  const seller = (prof?.designer_name || prof?.display_name || "BotHorde member").slice(0, 60);
  const { data: bot, error: berr } = await admin.from("bots").insert({
    slug: slugify(sub.bot_name, id), name: sub.bot_name, description: sub.description, category: "marketplace", tier: "specialist",
    price_cents: sub.price_cents, designer_id: sub.user_id, designer_name: seller, icon_path: artFiles.includes("icon.png") ? `${id}/icon.png` : sub.card_path, status: "approved", is_test: false,
  }).select("id, slug").single();
  if (berr || !bot) { console.error("bot insert", berr?.message); return await back("listing_failed"); }
  const { error: rerr } = await admin.from("bot_revisions").insert({
    bot_id: bot.id, version: 1, sha256: sum, storage_path: zipPath, status: "approved", changelog: "Member listing", release_notes: "First release.",
  });
  if (rerr) { await admin.from("bots").delete().eq("id", bot.id); return await back("listing_failed"); }
  await admin.from("member_submissions").update({ status: "listed", bot_id: bot.id, sha256: sum, art_files: artFiles, updated_at: now() }).eq("id", id);
  return json(200, { ok: true, status: "listed", bot_id: bot.id, slug: bot.slug });
}

// ---------- seller logos ----------
async function logoSubmit(uid: string, b: Record<string, unknown>) {
  const path = String(b.path ?? "");
  if (!new RegExp(`^${uid}/[0-9]{10,14}-[a-z0-9]{6}\\.(png|jpg|webp)$`).test(path)) return json(400, { error: "bad_path" });
  if (!(await isSeller(uid))) return json(403, { error: "sellers_only" });
  const { data: file, error: derr } = await admin.storage.from("seller-logos-pending").download(path);
  if (derr || !file) return json(404, { error: "file_missing" });
  const { data: cur } = await admin.from("seller_logos").select("status, pending_path").eq("user_id", uid).maybeSingle();
  if (cur?.status === "pending" && cur.pending_path && cur.pending_path !== path) {          // one pending logo at a time
    await admin.storage.from("seller-logos-pending").remove([path]);
    return json(409, { error: "logo_pending" });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const scan = scanLogo(bytes);
  if (!scan.ok) {
    await admin.storage.from("seller-logos-pending").remove([path]);          // bad file never sits in storage or reaches Ken's logo queue
    return json(400, { error: "logo_rejected", reasons: scan.reasons.slice(0, 5) });
  }
  // store it back under the verified type and a clean extension (client MIME / extension are never trusted)
  const clean = path.replace(/\.(png|jpg|webp)$/, "." + scan.ext);
  const { error: rerr } = await admin.storage.from("seller-logos-pending").upload(clean, bytes, { contentType: scan.mime, upsert: true });
  if (rerr) return json(500, { error: "db_error" });
  if (clean !== path) await admin.storage.from("seller-logos-pending").remove([path]);
  const { error } = await admin.from("seller_logos").upsert({ user_id: uid, pending_path: clean, pending_at: now(), status: "pending", notes: null, updated_at: now() }, { onConflict: "user_id" });
  if (error) return json(500, { error: "db_error" });
  return json(200, { ok: true });
}

// ---------- submission-time zip scan (called by the DB trigger / sweep with the worker token) ----------
async function prescanOne(sub: { id: string; file_path: string }) {
  const { data: file, error } = await admin.storage.from("member-submissions").download(sub.file_path);
  if (error || !file) return "missing";
  const bytes = new Uint8Array(await file.arrayBuffer());
  const scan = scanBotZip(bytes);
  if (scan.ok) {
    await admin.from("member_submissions").update({ status: "pass", scan_verdict: "PRECHECK_OK", scanned_at: now(), updated_at: now(),
      member_summary: "Passed the automatic safety check. Waiting for BotHorde review." }).eq("id", sub.id).eq("status", "submitted");
    return "ok";
  }
  const why = scan.reasons.slice(0, 4).join("; ").slice(0, 600);
  const { data: upd } = await admin.from("member_submissions").update({
    status: "blocked", scan_verdict: "BLOCKED", scanned_at: now(), updated_at: now(),
    member_summary: ("Your upload did not pass the automatic safety check at submission: " + why + ". Please fix it and upload again.").slice(0, 2000),
    scan_report: { verdict: "BLOCKED", stage: "submission_prescan", findings: scan.reasons.map((m) => ({ severity: "block", message: m })), ...scan.info },
  }).eq("id", sub.id).eq("status", "submitted").select("id").maybeSingle();
  if (upd) await admin.storage.from("member-submissions").remove([sub.file_path]);   // bad file does not stay in storage
  return "blocked";
}
async function workerPrescan(b: Record<string, unknown>) {
  const out: Record<string, string> = {};
  if (typeof b.id === "string" && UUID.test(b.id)) {
    const { data: sub } = await admin.from("member_submissions").select("id, file_path").eq("id", b.id).eq("status", "submitted").maybeSingle();
    if (sub) out[sub.id] = await prescanOne(sub);
    return json(200, { result: out });
  }
  // sweep: anything still 'submitted' and not pre-checked (trigger call missed); give the trigger 20 s first
  const { data: rows } = await admin.from("member_submissions").select("id, file_path").eq("status", "submitted").is("scan_verdict", null)
    .lt("created_at", new Date(Date.now() - 20e3).toISOString()).order("created_at").limit(10);
  for (const r of rows ?? []) out[r.id] = await prescanOne(r);
  return json(200, { result: out });
}

async function adminLogoQueue() {
  const { data } = await admin.from("seller_logos").select("user_id, pending_path, pending_at, approved_path").eq("status", "pending").order("pending_at").limit(50);
  const out = [];
  for (const r of data ?? []) {
    const { data: s } = await admin.storage.from("seller-logos-pending").createSignedUrl(r.pending_path, 900);
    const { data: pf } = await admin.from("profiles").select("display_name, designer_name").eq("id", r.user_id).maybeSingle();
    out.push({ user_id: r.user_id, seller_name: pf?.designer_name || pf?.display_name || "member", pending_at: r.pending_at, url: s?.signedUrl ?? null, has_current: !!r.approved_path });
  }
  return json(200, { items: out });
}
async function adminLogoDecide(b: Record<string, unknown>) {
  const uid = String(b.user_id ?? "");
  if (!UUID.test(uid) || !["approve", "reject"].includes(String(b.decision))) return json(400, { error: "bad_request" });
  const notes = typeof b.notes === "string" ? b.notes.slice(0, 500) : null;
  const { data: row } = await admin.from("seller_logos").select("*").eq("user_id", uid).eq("status", "pending").maybeSingle();
  if (!row) return json(404, { error: "not_pending" });
  if (b.decision === "reject") {
    await admin.from("seller_logos").update({ status: "rejected", notes, updated_at: now() }).eq("user_id", uid);
    return json(200, { ok: true, status: "rejected" });
  }
  const { data: file, error } = await admin.storage.from("seller-logos-pending").download(row.pending_path);
  if (error || !file) return json(500, { error: "file_missing" });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ls = scanLogo(bytes);
  if (!ls.ok) return json(400, { error: "bad_image", reasons: ls.reasons.slice(0, 5) });
  const png = ls.ext === "png", jpg = ls.ext === "jpg";
  const ext = ls.ext!;
  const name = `${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}.${ext}`;         // new name each time = no stale cache
  const { error: ue } = await admin.storage.from("seller-logos").upload(name, bytes, { contentType: png ? "image/png" : jpg ? "image/jpeg" : "image/webp", upsert: false });
  if (ue) return json(500, { error: "copy_failed" });
  const old = row.approved_path;
  await admin.from("seller_logos").update({ status: "approved", approved_path: name, notes, updated_at: now() }).eq("user_id", uid);
  if (old) await admin.storage.from("seller-logos").remove([old]);
  return json(200, { ok: true, status: "approved", logo: name });
}

// Approve all clean: zips that passed the scan (status pass, scan PASS or PRECHECK_OK) and every pending logo
// (logos are scanned at upload and again at approval). needs_review / blocked items are never mass-approved.
async function adminApproveClean(reviewer: string) {
  const res = { zips_listed: 0, logos_approved: 0, skipped: [] as { name: string; why: string }[] };
  const { data: subs } = await admin.from("member_submissions").select("id, bot_name").eq("status", "pass").in("scan_verdict", ["PASS", "PRECHECK_OK"]).eq("av_verdict", "CLEAN").order("created_at").limit(25);
  for (const s of subs ?? []) {
    const r = await adminDecide({ id: s.id, decision: "approve" }, reviewer);
    const j = await r.json().catch(() => ({}));
    if (r.status === 200) res.zips_listed++;
    else res.skipped.push({ name: s.bot_name, why: (j.blockers ?? [j.error ?? "error"]).join(", ") });
  }
  const { data: logos } = await admin.from("seller_logos").select("user_id").eq("status", "pending").limit(25);
  for (const l of logos ?? []) {
    const r = await adminLogoDecide({ user_id: l.user_id, decision: "approve" });
    const j = await r.json().catch(() => ({}));
    if (r.status === 200) res.logos_approved++; else res.skipped.push({ name: "logo", why: j.error ?? "error" });
  }
  return json(200, res);
}

// Take a member's logo down (files and row). Admin only.
async function adminLogoRemove(b: Record<string, unknown>) {
  const uid = String(b.user_id ?? "");
  if (!UUID.test(uid)) return json(400, { error: "bad_request" });
  const { data: row } = await admin.from("seller_logos").select("pending_path, approved_path").eq("user_id", uid).maybeSingle();
  if (!row) return json(404, { error: "not_found" });
  if (row.pending_path) await admin.storage.from("seller-logos-pending").remove([row.pending_path]);
  if (row.approved_path) await admin.storage.from("seller-logos").remove([row.approved_path]);
  await admin.from("seller_logos").delete().eq("user_id", uid);
  return json(200, { ok: true });
}

// Remove a submission and its listing (only when nobody has bought it). Files are removed from storage too.
async function adminDelete(b: Record<string, unknown>) {
  const id = String(b.id ?? "");
  if (!UUID.test(id)) return json(400, { error: "bad_id" });
  const { data: sub } = await admin.from("member_submissions").select("id, file_path, file_name, card_path, bot_id, art_files").eq("id", id).maybeSingle();
  if (!sub) return json(404, { error: "not_found" });
  if (sub.bot_id) {
    const { count } = await admin.from("purchases").select("id", { count: "exact", head: true }).eq("bot_id", sub.bot_id);
    if (count) return json(409, { error: "has_purchases" });
    const { data: revs } = await admin.from("bot_revisions").select("storage_path").eq("bot_id", sub.bot_id);
    const paths = (revs ?? []).map((r: { storage_path: string }) => r.storage_path);
    if (paths.length) await admin.storage.from("bot-zips").remove(paths);
    await admin.from("bot_revisions").delete().eq("bot_id", sub.bot_id);
    await admin.from("bots").delete().eq("id", sub.bot_id);
  }
  await admin.storage.from("member-submissions").remove([sub.file_path]);
  if (sub.card_path) await admin.storage.from("bot-icons").remove([sub.card_path]);
  if (Array.isArray(sub.art_files) && sub.art_files.length) await admin.storage.from("bot-icons").remove(sub.art_files.map((n: string) => `${id}/${n}`));
  await admin.from("member_submissions").delete().eq("id", id);
  return json(200, { ok: true, deleted: id });
}

// ---------- payouts (Stripe Connect Express, platform pays fees + owns losses) ----------
async function payoutsStatus(uid: string) {
  const { data: sa } = await admin.from("seller_accounts").select("stripe_account_id").eq("user_id", uid).maybeSingle();
  if (!sa) return json(200, { connected: false });
  const a = await stripe.accounts.retrieve(sa.stripe_account_id);
  await syncAccount(admin, a);
  let released = 0;
  if (a.capabilities?.transfers === "active") released = await releaseForSeller(admin, stripe, uid);
  return json(200, { connected: true, details_submitted: a.details_submitted, payouts_enabled: a.payouts_enabled, transfers_active: a.capabilities?.transfers === "active", released });
}
async function payoutsSetup(uid: string, email: string | undefined) {
  if (await isOwnerSeller(admin, uid)) return json(409, { error: "owner_no_payouts" });   // owner account settles to the platform; no Connect account needed
  if (!(await isSeller(uid))) return json(403, { error: "sellers_only" });   // onboarding needs an active Seller membership (already-owed earnings are still paid)
  let { data: sa } = await admin.from("seller_accounts").select("stripe_account_id").eq("user_id", uid).maybeSingle();
  if (!sa) {
    try {
      const a = await stripe.accounts.create({
        controller: { fees: { payer: "application" }, losses: { payments: "application" }, stripe_dashboard: { type: "express" } },
        capabilities: { transfers: { requested: true } }, country: "US", email, business_type: "individual",
        metadata: { bothorde_user_id: uid },
      }, { idempotencyKey: `bh-seller-acct-${uid}` });
      const { error } = await admin.from("seller_accounts").insert({ user_id: uid, stripe_account_id: a.id });
      if (error) return json(500, { error: "db_error" });
      sa = { stripe_account_id: a.id };
    } catch (e) {
      console.error("connect account create", (e as Error).message);
      return json(503, { error: "payouts_unavailable", detail: /connect/i.test((e as Error).message) ? "connect_not_enabled" : "stripe_error" });
    }
  }
  const link = await stripe.accountLinks.create({
    account: sa.stripe_account_id, type: "account_onboarding",
    refresh_url: `${ORIGIN}/console.html?payouts=retry#payouts`, return_url: `${ORIGIN}/console.html?payouts=done#payouts`,
  });
  return json(200, { url: link.url });
}
async function payoutsDashboard(uid: string) {
  const { data: sa } = await admin.from("seller_accounts").select("stripe_account_id").eq("user_id", uid).maybeSingle();
  if (!sa) return json(404, { error: "not_connected" });
  const l = await stripe.accounts.createLoginLink(sa.stripe_account_id);
  return json(200, { url: l.url });
}

// v16 (Dec 17): Generation 3 v2.1. starter_kit serves the free Pyotr developer template (BotHorde-Template-Bot-v2.1.zip, 1-Hop Field Card, v2.1 etiquette).
// v15 (Dec 17): Generation 3. starter_kit serves the free Pyotr developer template (BotHorde-Template-Bot-v2.0.zip, Metrics 3.0,
// 2-hop Conscience Tree). Still sellers + admin only, still no scorecard download.
// v14 (Dec 17): the scorecard tester zip is no longer downloadable (Ken: sellers score their zip in the Seller Dashboard Scorecard Tester,
// the separate "scorecard" edge function, and never get the tool). starter_kit serves the Guardian Template only; file=scorecard is bad_file (400).
// v13 (Dec 17): starter_kit is for sellers only: an active paid Seller membership (plan 'seller'; a free included month is plan 'member' and never counts) or the admin (Ken).
// v12 (Dec 17): starter_kit. Any signed-in user gets 60-second signed URLs for the FREE developer starter kit
// (Guardian Template v1.2 + scorecard tester 1.1) in the private bot-zips bucket under developer-starter/. Not a bot listing: no checkout.
const STARTER: Record<string, { path: string; name: string; sha256: string }> = {
  template: { path: "developer-starter/v2.1/BotHorde-Template-Bot-v2.1.zip", name: "BotHorde-Template-Bot-v2.1.zip", sha256: "468ebcb98b06f19e47a6a4cf192911d3225d2b92afac86ee15d9f4a3e86f75be" },
};
async function starterKit(uid: string, b: Record<string, unknown>) {
  const allowed = uid === "4320720d-3934-413b-9a52-d42f6801df24" || (await isAdminUser(uid)) || (await isSeller(uid));
  if (!allowed) return json(403, { error: "sellers_only" });
  const f = STARTER[String(b.file ?? "")];
  if (!f) return json(400, { error: "bad_file" });
  const { data: signed, error } = await admin.storage.from("bot-zips").createSignedUrl(f.path, 60, { download: f.name });
  if (error || !signed?.signedUrl) return json(404, { error: "file_missing" });
  return json(200, { url: signed.signedUrl, file: f.name, sha256: f.sha256, expires_in: 60 });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  let b: Record<string, unknown>;
  try { const raw = await req.text(); if (raw.length > 3_000_000) return json(413, { error: "too_large" }); b = JSON.parse(raw); }
  catch { return json(400, { error: "bad_json" }); }
  const action = String(b.action ?? "");
  try {
    if (action.startsWith("worker_") || action === "connect_probe" || action === "payouts_sweep") {
      if (!(await isWorker(req))) return json(401, { error: "unauthorized" });
      if (action === "worker_prescan") return await workerPrescan(b);
      if (action === "worker_claim") return await workerClaim();
      if (action === "worker_av_claim") return await workerAvClaim(b);
      if (action === "worker_av_report") return await workerAvReport(b);
      if (action === "worker_report") return await workerReport(b);
      if (action === "connect_probe") {
        try { await stripe.accounts.list({ limit: 1 }); return json(200, { connect: "enabled" }); }
        catch (e) { return json(200, { connect: "not_enabled", message: String((e as Error).message).slice(0, 300) }); }
      }
      if (action === "payouts_sweep") {
        // Only earnings whose 7-day hold is over. dry_run = report what would be sent, change nothing (used for tests).
        const dry = b.dry_run === true;
        const { data } = await admin.from("seller_earnings").select("id").in("status", ["pending_payout", "failed"]).lte("due_at", now()).order("due_at").limit(100);
        const r: Record<string, number> = {};
        for (const e of data ?? []) { const k = await tryTransfer(admin, stripe, e.id, dry); r[k] = (r[k] ?? 0) + 1; }
        return json(200, { result: r, dry_run: dry });
      }
      return json(400, { error: "bad_action" });
    }
    const user = await userFrom(req);
    if (!user) return json(401, { error: "sign_in_required" });
    if (action.startsWith("admin_")) {
      const { data: isAdm } = await admin.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
      if (!isAdm) return json(403, { error: "forbidden" });
      if (action === "admin_queue") return await adminQueue(b);
      if (action === "admin_decide") return await adminDecide(b, user.id);
      if (action === "admin_delete") return await adminDelete(b);
      if (action === "admin_logo_remove") return await adminLogoRemove(b);
      if (action === "admin_logo_queue") return await adminLogoQueue();
      if (action === "admin_logo_decide") return await adminLogoDecide(b);
      if (action === "admin_approve_clean") return await adminApproveClean(user.id);
      return json(400, { error: "bad_action" });
    }
    if (["logo_submit", "payouts_setup", "payouts_dashboard"].includes(action) && !mfaOk(user, req)) return json(403, { error: "mfa_code_required" });
    if (action === "logo_submit") return await logoSubmit(user.id, b);
    if (action === "payouts_status") return await payoutsStatus(user.id);
    if (action === "payouts_setup") return await payoutsSetup(user.id, user.email ?? undefined);
    if (action === "payouts_dashboard") return await payoutsDashboard(user.id);
    if (action === "starter_kit") return await starterKit(user.id, b);
    return json(400, { error: "bad_action" });
  } catch (e) {
    console.error("marketplace error", action, (e as Error).message);
    return json(500, { error: "server_error" });
  }
});
