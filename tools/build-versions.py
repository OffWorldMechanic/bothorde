#!/usr/bin/env python3
"""Regenerate https://bothorde.com/versions.json (public, read-only) from live Supabase data.

Reads the public view public.bot_latest_versions with the publishable key that already ships in js/sb.js (no secrets).
Bots check this file (at most once a day, see docs/update-check-skill.md) to learn when a newer version exists.
Usage:  python3 tools/build-versions.py            (writes versions.json in the repo root; commit + push it)
"""
import datetime, json, os, re, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SB = "https://zfejbroayaodtutktvvz.supabase.co/rest/v1/bot_latest_versions?select=slug,name,version,released_at,sha256,release_notes,changelog,file_name,category&order=slug"
KEY = "sb_publishable_3P50yY6h0tGxpL4oITNbiA_SKyWQ2FF"   # public publishable key (same as js/sb.js)
SITE = "https://bothorde.com"


def label(fname):
    """Version label the bot itself knows, from its zip name: BotHorde-Guardian-Sloane-v1.1.zip -> v1.1, ...-r1.0.6.zip -> r1.0.6."""
    m = re.search(r"-([vr]\d+(?:\.\d+)*)\.zip$", fname or "")
    return m.group(1) if m else None


def main():
    req = urllib.request.Request(SB, headers={"apikey": KEY, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        rows = json.loads(r.read())
    bots = []
    for b in rows:
        slug = b["slug"]
        page = f"{SITE}/bots/{slug}.html" if os.path.exists(os.path.join(ROOT, "bots", slug + ".html")) else None
        bots.append({
            "slug": slug,
            "name": b["name"],
            "latest_version": label(b.get("file_name")) or "r" + str(b["version"]),
            "revision": b["version"],
            "file": b.get("file_name"),
            "released": (b.get("released_at") or "")[:10],
            "sha256": b.get("sha256"),
            "notes": (b.get("release_notes") or b.get("changelog") or "").strip()[:500],
            "url": page or f"{SITE}/console.html#deck",
            "get_update": f"{SITE}/console.html#deck",
        })
    out = {
        "schema": 1,
        "site": "BotHorde",
        "generated": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "how_to_update": "Sign in at https://bothorde.com, open My horde and download the newest version. Bots never download updates themselves and never store logins.",
        "check_at_most": "once a day",
        "bots": bots,
    }
    with open(os.path.join(ROOT, "versions.json"), "w") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print(f"versions.json: {len(bots)} bots")


if __name__ == "__main__":
    main()
