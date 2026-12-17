#!/usr/bin/env python3
"""Generation 3 (v2.0) release, Dec 17 2026: rebuild the 55 Guardian stat cards from each zip's Metrics 3.0 card.png.
Same outputs/encoding as tools/build-flagship-v2.1.py. Icons, animations and group-pose art are unchanged in v2.0
(byte-identical to the v1.2/v1.3 zips), so Art's v2 figures stay as they are.
Usage: python3 tools/build-gen3-cards.py /path/to/WEBSITE-HANDOFF-gen3/zips"""
import io, json, os, sys, zipfile
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = sys.argv[1]
M = json.load(open(os.path.join(ROOT, 'tools/guardian-v1-map.json')))
def wp(im, path, q=84): im.save(path, 'WEBP', quality=q, alpha_quality=100, method=6, exact=False)
done = []
for f in sorted(os.listdir(H)):
    if not f.startswith('BotHorde-Guardian-') or not f.endswith('-v2.0.zip'):
        continue
    name = f[len('BotHorde-Guardian-'):-len('-v2.0.zip')]
    bid = M[name]
    with zipfile.ZipFile(os.path.join(H, f)) as z:
        card = Image.open(io.BytesIO(z.read('card.png'))).convert('RGB')
    assert card.size == (750, 1106), (name, card.size)
    wp(card, os.path.join(ROOT, 'assets', 'card', f'{bid}-750.webp'))
    wp(card.resize((375, 553), Image.LANCZOS), os.path.join(ROOT, 'assets', 'card', f'{bid}-375.webp'))
    done.append(name)
print(len(done), 'cards rebuilt')
