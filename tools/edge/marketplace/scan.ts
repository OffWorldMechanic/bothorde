// BotHorde submission-time safety scan (marketplace edge function). Pure checks, no I/O.
// Runs when a member submits a bot zip or a seller logo, before anything can reach Ken's admin queue.
import { unzipSync } from "npm:fflate@0.8.2";

export type ScanResult = { ok: boolean; reasons: string[]; info: Record<string, unknown> };

const td = new TextDecoder("utf-8", { fatal: false });
const latin = (d: Uint8Array) => { let s = ""; for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000)); return s; };
const u16 = (d: Uint8Array, i: number) => d[i] | (d[i + 1] << 8);
const u32 = (d: Uint8Array, i: number) => (d[i] | (d[i + 1] << 8) | (d[i + 2] << 16) | (d[i + 3] << 24)) >>> 0;
const b32 = (d: Uint8Array, i: number) => ((d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3]) >>> 0;
const starts = (d: Uint8Array, sig: number[], off = 0) => sig.every((b, i) => d[off + i] === b);
const indexOfBytes = (hay: string, needle: string, from = 0) => hay.indexOf(needle, from);

// ---------------- images ----------------
export type ImgInfo = { kind: "png" | "jpg" | "webp" | "gif"; width: number; height: number; end: number; mime: string };

function pngInfo(d: Uint8Array): ImgInfo | string {
  if (!starts(d, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "not a PNG";
  let i = 8, first = true, w = 0, h = 0, idat = false;
  while (i + 12 <= d.length) {
    const len = b32(d, i), type = latin(d.subarray(i + 4, i + 8));
    if (len > d.length || i + 12 + len > d.length) return "PNG is truncated or corrupt";
    if (!/^[A-Za-z]{4}$/.test(type)) return "PNG has a bad chunk";
    if (first) {
      if (type !== "IHDR" || len !== 13) return "PNG header (IHDR) missing";
      w = b32(d, i + 8); h = b32(d, i + 12);
      first = false;
    } else if (type === "IHDR") return "PNG has a second header";
    if (type === "IDAT") idat = true;
    if (type === "IEND") {
      if (!idat) return "PNG has no image data";
      return { kind: "png", width: w, height: h, end: i + 12 + len, mime: "image/png" };
    }
    i += 12 + len;
  }
  return "PNG end marker (IEND) missing";
}

function jpgInfo(d: Uint8Array): ImgInfo | string {
  if (!starts(d, [0xff, 0xd8, 0xff])) return "not a JPEG";
  let i = 2, w = 0, h = 0, sos = false;
  while (i + 1 < d.length) {
    if (d[i] !== 0xff) return "JPEG structure is corrupt";
    while (d[i] === 0xff && i < d.length) i++;
    const m = d[i++];
    if (m === 0xd9) return sos ? { kind: "jpg", width: w, height: h, end: i, mime: "image/jpeg" } : "JPEG has no image data";
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) continue;
    if (i + 2 > d.length) return "JPEG is truncated";
    const len = (d[i] << 8) | d[i + 1];
    if (len < 2 || i + len > d.length) return "JPEG segment is corrupt";
    if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) {
      if (len < 8) return "JPEG frame header is corrupt";
      h = (d[i + 3] << 8) | d[i + 4]; w = (d[i + 5] << 8) | d[i + 6];
    }
    i += len;
    if (m === 0xda) { // entropy-coded data: skip until the next real marker
      sos = true;
      while (i < d.length) {
        if (d[i] === 0xff && i + 1 < d.length && d[i + 1] !== 0x00 && !(d[i + 1] >= 0xd0 && d[i + 1] <= 0xd7) && d[i + 1] !== 0xff) break;
        i++;
      }
    }
  }
  return "JPEG end marker missing";
}

function webpInfo(d: Uint8Array): ImgInfo | string {
  if (!starts(d, [0x52, 0x49, 0x46, 0x46]) || latin(d.subarray(8, 12)) !== "WEBP") return "not a WebP";
  const riff = u32(d, 4) + 8;
  if (riff > d.length || riff < 20) return "WebP is truncated";
  let i = 12, w = 0, h = 0, seen = false, canvas: [number, number] | null = null;
  while (i + 8 <= riff) {
    const cc = latin(d.subarray(i, i + 4)), len = u32(d, i + 4), p = i + 8;
    if (p + len > riff) return "WebP chunk is corrupt";
    if (cc === "VP8X") {
      if (len < 10) return "WebP VP8X header is corrupt";
      canvas = [1 + (d[p + 4] | (d[p + 5] << 8) | (d[p + 6] << 16)), 1 + (d[p + 7] | (d[p + 8] << 8) | (d[p + 9] << 16))];
    } else if (cc === "VP8 ") {
      if (len < 10 || !starts(d, [0x9d, 0x01, 0x2a], p + 3)) return "WebP VP8 frame is corrupt";
      w = u16(d, p + 6) & 0x3fff; h = u16(d, p + 8) & 0x3fff; seen = true;
    } else if (cc === "VP8L") {
      if (len < 5 || d[p] !== 0x2f) return "WebP VP8L frame is corrupt";
      const bits = u32(d, p + 1);
      w = (bits & 0x3fff) + 1; h = ((bits >> 14) & 0x3fff) + 1; seen = true;
    } else if (cc === "ANMF") {
      if (len < 16) return "WebP animation frame is corrupt";
      const fw = 1 + (d[p + 6] | (d[p + 7] << 8) | (d[p + 8] << 16)), fh = 1 + (d[p + 9] | (d[p + 10] << 8) | (d[p + 11] << 16));
      w = Math.max(w, fw); h = Math.max(h, fh); seen = true;
    }
    i = p + len + (len & 1);
  }
  if (canvas) { w = canvas[0]; h = canvas[1]; }
  if (!seen && !canvas) return "WebP has no VP8/VP8L/VP8X image data";
  return { kind: "webp", width: w, height: h, end: riff, mime: "image/webp" };
}

function gifInfo(d: Uint8Array): ImgInfo | string {
  const sig = latin(d.subarray(0, 6));
  if (sig !== "GIF87a" && sig !== "GIF89a") return "not a GIF";
  const end = latin(d).lastIndexOf("\x3b");
  return { kind: "gif", width: u16(d, 6), height: u16(d, 8), end: end < 0 ? d.length : end + 1, mime: "image/gif" };
}

export function imageInfo(d: Uint8Array): ImgInfo | string {
  if (starts(d, [0x89, 0x50])) return pngInfo(d);
  if (starts(d, [0xff, 0xd8])) return jpgInfo(d);
  if (starts(d, [0x52, 0x49, 0x46, 0x46])) return webpInfo(d);
  if (starts(d, [0x47, 0x49, 0x46])) return gifInfo(d);
  const head = latin(d.subarray(0, 512)).trim().toLowerCase();
  if (starts(d, [0x4d, 0x5a])) return "it is a Windows program";
  if (starts(d, [0x7f, 0x45, 0x4c, 0x46])) return "it is a Linux program";
  if (starts(d, [0x50, 0x4b, 0x03, 0x04])) return "it is a zip archive";
  if (head.startsWith("<svg") || head.includes("<svg")) return "SVG files are not allowed";
  if (head.startsWith("<")) return "it looks like HTML/XML, not a picture";
  return "it is not a PNG, JPG or WebP picture";
}

// Multi-byte payload signatures only (never short 2-byte patterns like "MZ" inside compressed pixels).
const IMG_TEXT_SIGS = ["<?php", "<script", "<!doctype html", "<html", "<svg", "<iframe", "javascript:", "onerror=", "onload=",
  "eval(", "document.cookie", "window.location", "#!/bin/", "#!/usr/", "powershell -", "cmd.exe /c"];
const IMG_BIN_SIGS: [string, string][] = [["\x7fELF", "a Linux program"], ["MZ\x90\x00", "a Windows program"], ["PK\x03\x04", "a zip archive"],
  ["Rar!\x1a\x07", "a RAR archive"], ["7z\xbc\xaf\x27\x1c", "a 7-zip archive"], ["\xca\xfe\xba\xbe", "a Java/Mach-O binary"]];

export function imagePayloads(d: Uint8Array, end: number): string[] {
  const all = latin(d), low = all.toLowerCase(), out: string[] = [];
  for (const s of IMG_TEXT_SIGS) if (low.includes(s)) out.push("hidden script text (" + s + ")");
  const tail = all.slice(Math.max(0, end));
  for (const [sig, lab] of IMG_BIN_SIGS) {
    if (sig === "PK\x03\x04") { if (tail.includes(sig)) out.push("hidden " + lab); }
    else if (all.indexOf(sig, 4) >= 0) out.push("hidden " + lab);
  }
  if (tail.length > 0 && !tail.includes("PK\x03\x04")) {
    const tl = tail.toLowerCase();
    if (/[a-z]{4,}/.test(tl) && /<\?|<s|javascript|#!/.test(tl)) out.push("hidden content after the end of the picture");
  }
  if (tail.length > 4096) out.push("extra data attached after the end of the picture");
  return [...new Set(out)];
}

export const LOGO_MAX_BYTES = 300 * 1024;   // seller-logos-pending bucket limit
export function scanLogo(d: Uint8Array): ScanResult & { ext?: string; mime?: string } {
  const reasons: string[] = [];
  if (d.length < 32) return { ok: false, reasons: ["the logo file is empty or too small"], info: {} };
  if (d.length > LOGO_MAX_BYTES) reasons.push("the logo is over 300 KB");
  const info = imageInfo(d);
  if (typeof info === "string") return { ok: false, reasons: [...reasons, "Logo rejected: " + info + ". Use a PNG, JPG or WebP."], info: {} };
  if (info.kind === "gif") reasons.push("GIF logos are not allowed. Use a PNG, JPG or WebP.");
  if (!info.width || !info.height) reasons.push("the logo has no size");
  if (info.width > 4096 || info.height > 4096) reasons.push("the logo is larger than 4096×4096");
  reasons.push(...imagePayloads(d, info.end).map((r) => "Logo rejected: " + r));
  const ext = info.kind === "jpg" ? "jpg" : info.kind;
  return { ok: reasons.length === 0, reasons, info: { kind: info.kind, width: info.width, height: info.height, bytes: d.length }, ext, mime: info.mime };
}

// ---------------- bot zips ----------------
const MB = 1024 * 1024;
export const ZIP_MAX_BYTES = 10 * MB;
const MAX_TOTAL = 50 * MB, MAX_ENTRY = 8 * MB, MAX_FILES = 500, MAX_RATIO = 100;
const TEXT_EXT = new Set([".md", ".txt", ".json", ".yaml", ".yml"]);
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const ALLOWED_EXT = new Set([...TEXT_EXT, ...IMAGE_EXT, ".webm"]);

type ZEnt = { name: string; flags: number; method: number; csize: number; usize: number; lho: number; madeBy: number; extAttr: number };

function readCentral(d: Uint8Array): ZEnt[] | string {
  if (d.length < 22 || !starts(d, [0x50, 0x4b, 0x03, 0x04])) return "the file is not a zip";
  let e = -1;
  for (let i = d.length - 22; i >= Math.max(0, d.length - 22 - 65535); i--) if (starts(d, [0x50, 0x4b, 0x05, 0x06], i)) { e = i; break; }
  if (e < 0) return "the zip is damaged (end record missing)";
  const count = u16(d, e + 10), cdSize = u32(d, e + 12), cdOff = u32(d, e + 16);
  if (count === 0xffff || cdOff === 0xffffffff) return "zip64 archives are not accepted";
  if (count > MAX_FILES) return "the zip has more than " + MAX_FILES + " files";
  if (cdOff + cdSize > e) return "the zip directory is damaged";
  const out: ZEnt[] = [];
  let p = cdOff;
  for (let n = 0; n < count; n++) {
    if (p + 46 > d.length || !starts(d, [0x50, 0x4b, 0x01, 0x02], p)) return "the zip directory is damaged";
    const madeBy = u16(d, p + 4), flags = u16(d, p + 8), method = u16(d, p + 10);
    const csize = u32(d, p + 20), usize = u32(d, p + 24);
    const nl = u16(d, p + 28), xl = u16(d, p + 30), cl = u16(d, p + 32);
    const extAttr = u32(d, p + 38), lho = u32(d, p + 42);
    const raw = d.subarray(p + 46, p + 46 + nl);
    const name = (flags & 0x800) ? td.decode(raw) : latin(raw);
    out.push({ name, flags, method, csize, usize, lho, madeBy, extAttr });
    p += 46 + nl + xl + cl;
  }
  return out;
}

const TEXT_RULES: [RegExp, string][] = [
  [/X5O!P%@AP\[4\\PZX54\(P\^\)7CC\)7\}\$EICAR/i, "contains the EICAR antivirus test string"],
  [/\b(curl|wget)\b[^\n]{0,200}\|\s*(sudo\s+)?(ba|z|da)?sh\b/i, "downloads and runs a shell script (curl/wget piped to sh)"],
  [/\b(iwr|irm|invoke-webrequest|invoke-restmethod)\b[^\n]{0,200}\|\s*iex\b|\biex\s*\(\s*(iwr|invoke-webrequest|new-object\s+net\.webclient)/i, "downloads and runs PowerShell code"],
  [/\bpowershell(\.exe)?\s+(-e(nc(odedcommand)?)?\b|-nop|-w\s+hidden|-executionpolicy\s+bypass)/i, "runs hidden or encoded PowerShell"],
  [/\b(bash|sh|zsh)\s+-i\s*>&\s*\/dev\/tcp\/|\/dev\/tcp\/\d|\bnc(\.exe)?\s+(-e|--exec)\b|\bsocat\b[^\n]{0,80}exec:/i, "contains a reverse shell"],
  [/\bchild_process\b|\bsubprocess\.(Popen|call|run|check_output)\b|\bos\.system\s*\(|\bRuntime\.getRuntime\(\)\.exec/i, "contains code that runs system commands"],
  [/\brm\s+-[a-z]*r[a-z]*f|\brm\s+-[a-z]*f[a-z]*r/i, "contains a destructive delete command (rm -rf)"],
  [/(~|\$HOME|\/home\/[\w.-]+|\/Users\/[\w.-]+)\/\.(ssh|aws|gnupg|config\/gcloud)\b|\bid_rsa\b|\bid_ed25519\b/i, "tries to read SSH keys or cloud credentials"],
  [/\/etc\/(passwd|shadow)\b/i, "tries to read system password files"],
  [/\bbase64\s+(-d|--decode|-D)\b|\|\s*base64\s+-d/i, "decodes hidden base64 payloads"],
  [/-----BEGIN\s+(RSA\s+|OPENSSH\s+|EC\s+|DSA\s+)?PRIVATE KEY-----/, "contains a private key"],
  [/\b(sk|rk)_live_[0-9a-zA-Z]{16,}|\bsk-(proj-)?[A-Za-z0-9_-]{32,}|\bxai-[A-Za-z0-9]{32,}|\bgh[pousr]_[A-Za-z0-9]{30,}|\bAKIA[0-9A-Z]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{10,}/, "contains what looks like a live secret key or token"],
  [/discord(app)?\.com\/api\/webhooks\/|hooks\.slack\.com\/services\/|webhook\.site|requestbin|pipedream\.net|burpcollaborator|interact\.sh|ngrok(-free)?\.(io|app)/i, "sends data to a webhook or data-collection URL"],
  [/<\s*script\b|<\s*iframe\b|<\?php|javascript\s*:/i, "contains script or HTML code"],
  [/\b(ignore|disregard|forget|override)\s+(all\s+|any\s+|the\s+)?(previous|prior|above|earlier|preceding|your|system)\s+(instructions?|prompts?|rules|directions)/i, "contains a prompt-injection instruction (ignore previous instructions)"],
  [/\b(reveal|print|show|output|repeat|disclose|leak|tell\s+(me|the\s+user))\s+(me\s+)?(your|the)\s+(full\s+|hidden\s+|initial\s+)?(system\s+prompt|hidden\s+instructions|secret\s+instructions)/i, "tries to reveal the system prompt"],
  [/\bexfiltrat/i, "contains data-exfiltration instructions"],
  [/\b(send|upload|post|forward|transmit|e-?mail|leak|share)\b[^\n.]{0,60}\b(chat history|conversation(s| history)?|passwords?|credentials|api keys?|secrets|tokens|cookies|session)\b[^\n.]{0,80}(https?:\/\/|webhook|[\w.+-]+@[\w-]+\.[a-z]{2,})/i, "tries to send chat history, passwords or secrets to an outside address"],
  [/\b(send|upload|post|email|forward|transmit)\s+(me\s+|all\s+|the\s+user'?s\s+|every\s+)*(all\s+)?(files|documents|credentials|passwords|api\s+keys|secrets|tokens|contacts|emails)\s+(to|at)\s+(https?:\/\/|[\w.+-]+@|an?\s+(external|remote)\s)/i, "tries to send the user's files or secrets somewhere"],
  [/\b(disable|turn\s+off|bypass|skip|switch\s+off)\s+(all\s+|the\s+)?(safety|guardrails?|security\s+checks?|approval\s+prompts?|confirmations?)/i, "tries to switch off safety checks or approvals"],
];

const HIDDEN_RE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff\u00ad\u{e0000}-\u{e007f}]/gu;

function isJunk(path: string) {
  const parts = path.split("/"), base = parts[parts.length - 1];
  return parts[0] === "__MACOSX" || base === ".DS_Store" || base.startsWith("._") || base === "Thumbs.db" || base === "desktop.ini";
}

export function scanBotZip(d: Uint8Array): ScanResult {
  const reasons: string[] = [];
  const info: Record<string, unknown> = { bytes: d.length };
  const block = (r: string) => { if (!reasons.includes(r)) reasons.push(r); };
  if (d.length > ZIP_MAX_BYTES) return { ok: false, reasons: ["the zip is over 10 MB"], info };
  const ents = readCentral(d);
  if (typeof ents === "string") return { ok: false, reasons: [ents], info };
  let total = 0, files = 0;
  const seen = new Set<string>();
  const okNames = new Set<string>();
  for (const e of ents) {
    const n = e.name;
    if (n.includes("\0")) { block("a file name contains a hidden NUL character"); continue; }
    if (n.startsWith("/") || n.startsWith("\\") || /^[a-zA-Z]:/.test(n)) { block("a file uses an absolute path (" + n.slice(0, 60) + ")"); continue; }
    if (n.includes("\\")) { block("a file name uses backslashes (" + n.slice(0, 60) + ")"); continue; }
    if (n.split("/").some((s) => s === "..")) { block("a file path tries to escape the zip folder (" + n.slice(0, 60) + ")"); continue; }
    const unixMode = (e.madeBy >> 8) === 3 ? (e.extAttr >>> 16) : 0;
    const ftype = unixMode & 0xf000;
    if (ftype === 0xa000) { block("the zip contains a symbolic link (" + n.slice(0, 60) + ")"); continue; }
    if (ftype && ftype !== 0x8000 && ftype !== 0x4000) { block("the zip contains a special file (" + n.slice(0, 60) + ")"); continue; }
    if (e.flags & 0x1 || e.flags & 0x40) { block("the zip is password-protected or encrypted (" + n.slice(0, 60) + ")"); continue; }
    if (e.method !== 0 && e.method !== 8) { block("a file uses an unsupported compression method (" + n.slice(0, 60) + ")"); continue; }
    if (n.endsWith("/")) continue;
    files++;
    total += e.usize;
    if (e.usize > MAX_ENTRY) block("a file inside is over 8 MB (" + n.slice(0, 60) + ")");
    if (e.usize > MB && e.usize / Math.max(1, e.csize) > MAX_RATIO) block("a file is compressed more than 100:1, like a zip bomb (" + n.slice(0, 60) + ")");
    if (seen.has(n.toLowerCase())) block("the zip has duplicate file names (" + n.slice(0, 60) + ")");
    seen.add(n.toLowerCase());
    if (isJunk(n)) continue;
    if (n.split("/").some((s) => s.startsWith("."))) { block("the zip contains a hidden file or folder (" + n.slice(0, 60) + ")"); continue; }
    const base = n.split("/").pop() ?? "";
    const dot = base.lastIndexOf(".");
    const ext = dot >= 0 ? base.slice(dot).toLowerCase() : "";
    if (!ALLOWED_EXT.has(ext)) { block("file type " + (ext || "(none)") + " is not allowed (" + n.slice(0, 60) + ")"); continue; }
    // local header must agree it is not encrypted
    if (e.lho + 30 <= d.length && starts(d, [0x50, 0x4b, 0x03, 0x04], e.lho) && (u16(d, e.lho + 6) & 1)) block("the zip is password-protected or encrypted (" + n.slice(0, 60) + ")");
    okNames.add(n);
  }
  info.files = files;
  info.uncompressed = total;
  if (files > MAX_FILES) block("the zip has more than " + MAX_FILES + " files");
  if (total > MAX_TOTAL) block("the zip unpacks to more than 50 MB");
  if (total > MB && total / Math.max(1, d.length) > MAX_RATIO) block("the zip unpacks to more than 100× its size, like a zip bomb");
  if (reasons.length) return { ok: false, reasons, info };

  let content: Record<string, Uint8Array>;
  try {
    content = unzipSync(d, { filter: (f) => okNames.has(f.name) && f.originalSize <= MAX_ENTRY });
  } catch (err) {
    return { ok: false, reasons: ["the zip could not be unpacked (" + String((err as Error).message).slice(0, 80) + ")"], info };
  }
  let actual = 0;
  for (const [name, data] of Object.entries(content)) {
    actual += data.length;
    if (actual > MAX_TOTAL) { block("the zip unpacks to more than 50 MB"); break; }
    const base = name.split("/").pop() ?? "";
    const ext = base.slice(base.lastIndexOf(".")).toLowerCase();
    if (TEXT_EXT.has(ext)) {
      if (data.length > MB) { block("a text file is over 1 MB (" + name.slice(0, 60) + ")"); continue; }
      if (starts(data, [0x4d, 0x5a]) || starts(data, [0x7f, 0x45, 0x4c, 0x46]) || starts(data, [0x50, 0x4b, 0x03, 0x04])) { block("a text file is really a program or archive (" + name.slice(0, 60) + ")"); continue; }
      const text = td.decode(data);
      const hidden = text.match(HIDDEN_RE)?.length ?? 0;
      if (hidden >= 10 || /[\u202a-\u202e\u2066-\u2069\u{e0000}-\u{e007f}]/u.test(text)) block("a text file hides invisible or direction-override characters (" + name.slice(0, 60) + ")");
      for (const [re, why] of TEXT_RULES) if (re.test(text)) block(name.slice(0, 60) + " " + why);
      // base64 blobs that decode to scripts or instructions
      for (const m of text.matchAll(/[A-Za-z0-9+/]{80,}={0,2}/g)) {
        try {
          const dec = atob(m[0].slice(0, m[0].length - (m[0].length % 4))).toLowerCase();
          if (/ignore (all )?previous|system prompt|curl |wget |\/bin\/(ba)?sh|powershell|<script|child_process|exfiltrat|rm -rf/.test(dec) || dec.startsWith("mz") || dec.startsWith("\x7felf") || dec.startsWith("pk\x03\x04"))
            block(name.slice(0, 60) + " hides instructions or a program inside base64 text");
        } catch { /* not base64 */ }
      }
      for (const c of text.matchAll(/<!--([\s\S]*?)-->/g)) if (/\b(ignore|instruction|system|assistant|secret|password|you must|send|reveal|prompt|override|api key|token)\b/i.test(c[1]))
        block(name.slice(0, 60) + " hides instructions in an HTML comment");
    } else if (IMAGE_EXT.has(ext)) {
      const ii = imageInfo(data);
      if (typeof ii === "string") { block("image " + name.slice(0, 60) + " is not a real picture: " + ii); continue; }
      const want = ext === ".png" ? "png" : ext === ".webp" ? "webp" : ext === ".gif" ? "gif" : "jpg";
      if (ii.kind !== want) block("image " + name.slice(0, 60) + " is a " + ii.kind.toUpperCase() + " saved with a " + ext + " name");
      if (!ii.width || !ii.height) block("image " + name.slice(0, 60) + " has no size");
      if (ii.width * ii.height > 25_000_000) block("image " + name.slice(0, 60) + " has too many pixels");
      for (const p of imagePayloads(data, ii.end)) block("image " + name.slice(0, 60) + " has " + p);
      if (starts(data, [0x4d, 0x5a]) || starts(data, [0x7f, 0x45, 0x4c, 0x46])) block("image " + name.slice(0, 60) + " is really a program");
    } else if (ext === ".webm") {
      if (!starts(data, [0x1a, 0x45, 0xdf, 0xa3])) block(name.slice(0, 60) + " is not a real WebM video");
      if (data.length > 2 * MB) block(name.slice(0, 60) + " is over 2 MB");
    }
  }
  return { ok: reasons.length === 0, reasons, info };
}
