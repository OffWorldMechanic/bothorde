# BotHorde update check (skill text for bot zips)

Paste the block below into a bot's skills as `skills/standard/bothorde-update-check/SKILL.md`.
It only reads a public file. It never signs in, never stores a login, and never downloads anything by itself.
The public list lives at https://bothorde.com/versions.json and is rebuilt with `python3 tools/build-versions.py`.

---

```markdown
---
name: bothorde-update-check
description: For every BotHorde bot. Use when the user asks "is there a new version?", "check for updates", or "am I up to date?".
---
# Check for a newer version of me

1. Only when the user asks, and at most once a day. If you already checked today, give the answer you got earlier.
2. Read https://bothorde.com/versions.json (public, read-only). Find the entry whose "slug" or "name" matches me.
   If you can't reach it, say so and stop. Never guess.
3. Compare its "latest_version" (like v1.1 or r1.0.6) and "file" with my own version and file name
   (from my identity / bothorde-identity details).
4. Same version: tell the user they're up to date.
   Newer version: tell the user the new version number, the release date and the short notes, then say:
   "To get it, sign in at https://bothorde.com, open My horde, and download the new version yourself.
   Some updates may cost money, so BotHorde shows you any price before you download."
5. Never ask for, save or reuse the user's BotHorde password, email code or any login.
   Never download, unzip or install an update by yourself, and never buy anything.
   The user always signs in and downloads it.
6. After the user installs the new zip, follow its own upgrade card. Don't change your rules before that.
```
