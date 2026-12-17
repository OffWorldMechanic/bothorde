// TEMPORARY BotHorde release uploader (Dec 17, 2026 flagship v2.1). Delete after the release.
// Accepts a raw zip body and stores it in the PRIVATE bot-zips bucket, only at an allowlisted release path,
// only with the one-time upload token (sha256 below). Never overwrites an existing object.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const TOKEN_SHA = "154e5f220b4de0917d91a3403428cc334f88d2f8f5154bb44623912685d79973";
const ALLOWED = new Set([
  "guardian-sloane/r2.3.0/BotHorde-Guardian-Sloane-v1.3.zip",
  "rocco-the-thrift-raccoon-from-reno/r2.2.0/BotHorde-Guardian-Rocco-v1.2.zip",
  "george-washington-historical-portrayal/r2.2.0/BotHorde-Guardian-Washington-v1.2.zip",
  "farmer-from-georgia/r2.2.0/BotHorde-Guardian-Clyde-v1.2.zip",
  "trainer-from-west-texas/r2.2.0/BotHorde-Guardian-Shelby-v1.2.zip",
  "amara-okafor-chef-from-houston/r2.2.0/BotHorde-Guardian-Amara-v1.2.zip",
  "jimmy-from-las-vegas/r2.2.0/BotHorde-Guardian-Jimmy-v1.2.zip",
  "guardian-onkel-adler/r2.2.0/BotHorde-Guardian-Onkel-Adler-v1.2.zip",
  "developer-starter/v1.2/BotHorde-Guardian-Template-v1.2.zip",
  "developer-starter/v1.2/bothorde-scorecard-v1.1.zip",
  "developer-starter/v1.2/DEVELOPER-TIPS.md",
]);
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha256 = async (d: Uint8Array | string) => hex(await crypto.subtle.digest("SHA-256", (typeof d === "string" ? new TextEncoder().encode(d) : d) as unknown as ArrayBuffer));
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (s: number, b: unknown) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const t = req.headers.get("x-upload-token") ?? "";
  if (t.length < 32 || (await sha256(t)) !== TOKEN_SHA) return json(401, { error: "unauthorized" });
  const url = new URL(req.url);
  const path = url.searchParams.get("path") ?? "";
  if (!ALLOWED.has(path)) return json(400, { error: "bad_path" });
  if (url.searchParams.get("check") === "1") {
    const { data } = await admin.storage.from("bot-zips").download(path);
    if (!data) return json(404, { error: "missing" });
    const b = new Uint8Array(await data.arrayBuffer());
    return json(200, { path, size: b.length, sha256: await sha256(b) });
  }
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length < 10 || bytes.length > 10 * 1024 * 1024) return json(413, { error: "bad_size" });
  const type = path.endsWith(".md") ? "text/markdown" : "application/zip";
  if (!path.endsWith(".md") && !(bytes[0] === 0x50 && bytes[1] === 0x4b)) return json(400, { error: "not_zip" });
  const { error } = await admin.storage.from("bot-zips").upload(path, bytes, { contentType: type, upsert: false });
  if (error) return json(409, { error: "upload_failed", message: String(error.message).slice(0, 200) });
  return json(200, { path, size: bytes.length, sha256: await sha256(bytes) });
});
