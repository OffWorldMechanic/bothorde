#!/usr/bin/env python3
"""Rebuild only the stat card images from Guardian Library v1.1 buyer zips (card.png). Icons/art unchanged."""
import json, os, zipfile, io
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZIPS = '/workspace/review9-work/WEBSITE-HANDOFF-v1.1/zips'
M = json.load(open(os.path.join(ROOT, 'tools/guardian-v1-map.json')))
for name, bid in M.items():
    with zipfile.ZipFile(os.path.join(ZIPS, f'BotHorde-Guardian-{name}-v1.1.zip')) as z:
        card = Image.open(io.BytesIO(z.read('card.png'))).convert('RGB')
    assert card.size == (750, 1106), (name, card.size)
    for s, im in ((750, card), (375, card.resize((375, 553), Image.LANCZOS))):
        im.save(os.path.join(ROOT, 'assets/card', f'{bid}-{s}.webp'), 'WEBP', quality=84, alpha_quality=100, method=6, exact=False)
print('cards', len(M))
