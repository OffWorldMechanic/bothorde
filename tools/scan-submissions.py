#!/usr/bin/env python3
"""BotHorde member-bot scan worker (runs on the box, by hand; no routine).

Pulls 'submitted' member uploads from the marketplace edge function, runs the BotHorde scanner
(scan_bot_zip.py, ClamAV on the box) in a temp dir with no network, and reports the verdict,
report JSON and stat card back. Nothing secret lives in this file:
  ~/.config/bothorde/scan-worker-token  worker token (only its sha256 is stored in public.worker_tokens)
  ~/.config/bothorde/anon-jwt           project anon JWT (public; the function gateway needs a JWT)
Usage:  python3 tools/scan-submissions.py [--max N] [--scanner /workspace/bothorde-scanner/scan_bot_zip.py]
"""
import argparse, base64, json, os, subprocess, sys, tempfile, urllib.request

FN = "https://zfejbroayaodtutktvvz.supabase.co/functions/v1/marketplace"
CFG = os.path.expanduser("~/.config/bothorde")
MAX_ZIP = 10 * 1024 * 1024
CODES = {0: "PASS", 1: "NEEDS_REVIEW", 2: "BLOCKED"}


def call(body):
    tok = open(os.path.join(CFG, "scan-worker-token")).read().strip()
    anon = open(os.path.join(CFG, "anon-jwt")).read().strip()
    req = urllib.request.Request(FN, data=json.dumps(body).encode(), method="POST", headers={
        "Authorization": "Bearer " + anon, "x-worker-token": tok, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def scan_one(item, scanner):
    with tempfile.TemporaryDirectory(prefix="bh-scan-") as d:
        zp, rp, cp = os.path.join(d, "upload.zip"), os.path.join(d, "report.json"), os.path.join(d, "card.png")
        with urllib.request.urlopen(item["download_url"], timeout=120) as r:
            data = r.read(MAX_ZIP + 1)
        if len(data) > MAX_ZIP:
            return {"id": item["id"], "verdict": "BLOCKED", "report": {"verdict": "BLOCKED", "art_check": "MISSING",
                    "summary_for_member": "Your zip is over 10 MB. Please make it smaller and upload again."}}
        open(zp, "wb").write(data)
        try:
            p = subprocess.run([sys.executable, scanner, zp, "--out", rp, "--card", cp], cwd=d,
                               capture_output=True, text=True, timeout=300)
            code = p.returncode
        except subprocess.TimeoutExpired:
            code = 3
        report = json.load(open(rp)) if os.path.exists(rp) else {"error": "scanner_failed", "exit": code}
        body = {"id": item["id"], "verdict": CODES.get(code, "ERROR"), "report": report}
        if os.path.exists(cp) and os.path.getsize(cp) < 2_000_000:
            body["card_b64"] = base64.b64encode(open(cp, "rb").read()).decode()
        return body


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max", type=int, default=20)
    ap.add_argument("--scanner", default="/workspace/bothorde-scanner/scan_bot_zip.py")
    a = ap.parse_args()
    done = 0
    while done < a.max:
        item = call({"action": "worker_claim"}).get("item")
        if not item:
            break
        try:
            body = scan_one(item, a.scanner)
        except Exception as e:  # report as needs-review, never leave it stuck
            body = {"id": item["id"], "verdict": "ERROR", "report": {"error": str(e)[:300]}}
        res = call({"action": "worker_report", **body})
        print(f'{item["id"]}  {item["bot_name"][:40]!r}  {body["verdict"]} -> {res.get("status", res)}')
        done += 1
    print(f"scanned {done} submission(s)")


if __name__ == "__main__":
    main()
