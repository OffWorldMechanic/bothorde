#!/usr/bin/env python3
"""BotHorde upload virus scan (runs in GitHub Actions, .github/workflows/virus-scan.yml; no bot usage).

1. Asks the marketplace edge function for member zips that passed the policy prescan but have no virus verdict yet
   (worker_av_claim). Nothing waiting -> exits in a second, no ClamAV download.
2. Downloads them (10 MB cap each) and scans them with the official ClamAV Docker image (signatures refreshed with
   freshclam first; archives are opened; encrypted zips count as a finding because they can't be checked).
3. Reports CLEAN / INFECTED / ERROR per file (worker_av_report). INFECTED uploads are blocked and deleted server-side.
Secrets come from the environment only: BH_WORKER_TOKEN (sha256 in public.worker_tokens) and BH_ANON_JWT (public anon JWT).
"""
import json, os, re, subprocess, sys, tempfile, urllib.request

FN = "https://zfejbroayaodtutktvvz.supabase.co/functions/v1/marketplace"
IMAGE = "clamav/clamav:stable"
MAX_ZIP = 10 * 1024 * 1024


def call(body):
    req = urllib.request.Request(FN, data=json.dumps(body).encode(), method="POST", headers={
        "Authorization": "Bearer " + os.environ["BH_ANON_JWT"], "x-worker-token": os.environ["BH_WORKER_TOKEN"],
        "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        return {"http_error": e.code, "body": e.read()[:200].decode("utf-8", "replace")}


def report(item_id, verdict, detail, engine):
    r = call({"action": "worker_av_report", "id": item_id, "verdict": verdict, "detail": detail, "engine": engine})
    print(f"{item_id}: {verdict} {detail or ''} -> {r}")


def clamscan(d):
    """Scan every /scan/<uuid>.zip in folder d. Returns (engine, exit code, {uuid: (verdict, detail)})."""
    os.chmod(d, 0o755)
    for f in os.listdir(d):
        os.chmod(os.path.join(d, f), 0o644)
    script = ("freshclam --stdout --quiet >/dev/null 2>&1 || echo 'freshclam failed, using bundled signatures' >&2; "
              "clamscan --version; clamscan --no-summary --scan-archive=yes --alert-encrypted-archive=yes "
              "--max-filesize=50M --max-scansize=200M --max-recursion=16 /scan/*.zip")
    p = subprocess.run(["docker", "run", "--rm", "-v", d + ":/scan:ro", "--entrypoint", "sh", IMAGE, "-c", script],
                       capture_output=True, text=True, timeout=1500)
    out = p.stdout.splitlines()
    engine = (out[0].strip() if out and out[0].startswith("ClamAV") else "ClamAV")[:120]
    print(engine, "exit", p.returncode)
    if p.stderr.strip():
        print(p.stderr.strip()[-1500:])
    res = {}
    for line in out[1:]:
        m = re.match(r"^/scan/([0-9a-f-]{36})\.zip: (.*)$", line.strip())
        if not m:
            continue
        fid, tail = m.group(1), m.group(2)
        if tail == "OK":
            res.setdefault(fid, ("CLEAN", None))
        elif tail.endswith(" FOUND"):
            res[fid] = ("INFECTED", tail[:-6].strip()[:200])
        elif tail.endswith(" ERROR"):
            if res.get(fid, ("",))[0] != "INFECTED":
                res[fid] = ("ERROR", tail[:200])
    return engine, p.returncode, res


def selftest():
    """Scan a harmless EICAR test zip and a clean zip without touching Supabase (workflow_dispatch selftest)."""
    import zipfile
    eicar = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"
    with tempfile.TemporaryDirectory(prefix="bh-av-test-") as d:
        bad, good = "00000000-0000-0000-0000-00000000000b", "00000000-0000-0000-0000-00000000000c"
        with zipfile.ZipFile(os.path.join(d, bad + ".zip"), "w") as z: z.writestr("eicar.txt", eicar)
        with zipfile.ZipFile(os.path.join(d, good + ".zip"), "w") as z: z.writestr("README.md", "# A clean BotHorde test bot\n")
        engine, rc, res = clamscan(d)
        print("selftest:", engine, rc, res)
        ok = res.get(bad, ("",))[0] == "INFECTED" and res.get(good, ("",))[0] == "CLEAN"
        print("SELFTEST", "PASS" if ok else "FAIL")
        return 0 if ok else 1


def main():
    if not os.environ.get("BH_WORKER_TOKEN") or not os.environ.get("BH_ANON_JWT"):
        print("secrets BH_WORKER_TOKEN / BH_ANON_JWT are not set"); return 1
    got = call({"action": "worker_av_claim", "limit": 20})
    items = got.get("items")
    if items is None:
        print("claim failed:", got); return 1
    if not items:
        print("nothing waiting for a virus scan"); return 0
    with tempfile.TemporaryDirectory(prefix="bh-av-") as d:
        files = {}
        for it in items:
            p = os.path.join(d, it["id"] + ".zip")
            try:
                with urllib.request.urlopen(it["download_url"], timeout=120) as r:
                    data = r.read(MAX_ZIP + 1)
            except Exception as e:  # noqa: BLE001
                report(it["id"], "ERROR", "download failed", None); continue
            if len(data) > MAX_ZIP:
                report(it["id"], "ERROR", "file over 10 MB", None); continue
            open(p, "wb").write(data)
            files[it["id"]] = p
        if not files:
            return 0
        engine, rc, res = clamscan(d)
        for fid in files:
            verdict, detail = res.get(fid, ("ERROR", "no scan result"))
            if rc not in (0, 1) and verdict == "CLEAN":
                verdict, detail = "ERROR", "scanner exit %d" % rc
            report(fid, verdict, detail, engine)
    return 0


if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else main())
