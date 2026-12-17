#!/usr/bin/env python3
"""Flagship 8 update, Dec 17 2026 (metrics 2.1, Art v2 art). Same outputs/encoding as tools/build-v1-art.py.
Inputs: handoff zips (card.png, icons) and Art's guardian-v2 art zips (animated webm/webp)."""
import io, json, os, zipfile
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = '/workspace/review9-work/WEBSITE-HANDOFF-v2.1-flagship/zips'
ART = '/workspace/bothorde-art/guardian-v2'
M = {'Sloane': ('guardian-sloane', 'v1.3'), 'Rocco': ('rocco-the-thrift-raccoon-from-reno', 'v1.2'),
     'Washington': ('george-washington-historical-portrayal', 'v1.2'), 'Clyde': ('farmer-from-georgia', 'v1.2'),
     'Shelby': ('trainer-from-west-texas', 'v1.2'), 'Amara': ('amara-okafor-chef-from-houston', 'v1.2'),
     'Jimmy': ('jimmy-from-las-vegas', 'v1.2'), 'Onkel-Adler': ('guardian-onkel-adler', 'v1.2')}
A = lambda *p: os.path.join(ROOT, 'assets', *p)
ped512 = Image.open(A('layers/pedestal-512.webp')).convert('RGBA')
peds = {512: ped512, 1024: ped512.resize((1024, 1024), Image.LANCZOS), 256: Image.open(A('layers/pedestal-256.webp')).convert('RGBA')}
def wp(im, path, q=90): im.save(path, 'WEBP', quality=q, alpha_quality=100, method=6, exact=False)
meta_changed = []
s = open(os.path.join(ROOT, 'js/art-v1.js')).read()
for name, (bid, v) in M.items():
    with zipfile.ZipFile(os.path.join(H, f'BotHorde-Guardian-{name}-{v}.zip')) as z:
        card = Image.open(io.BytesIO(z.read('card.png'))).convert('RGB')
        i512 = Image.open(io.BytesIO(z.read('icon-512.png'))).convert('RGBA')
        i1024 = Image.open(io.BytesIO(z.read('icon-1024.png'))).convert('RGBA')
        anim_webp = z.read('icon-animated.webp')
        gp = {k: z.read([n for n in z.namelist() if n.startswith('art/group-pose/') and n.endswith(k)][0]) for k in ('.webp', '.webm', '-poster.png', '.json')}
    assert card.size == (750, 1106), (name, card.size)
    wp(card, A('card', f'{bid}-750.webp'), 84)
    wp(card.resize((375, 553), Image.LANCZOS), A('card', f'{bid}-375.webp'), 84)
    for sz, fig in ((256, i1024.resize((256, 256), Image.LANCZOS)), (512, i512), (1024, i1024)):
        wp(fig, A('fig', f'{bid}-{sz}.webp'))
        st = peds[sz].copy(); st.alpha_composite(fig); wp(st, A('real', f'{bid}-{sz}.webp'))
    with zipfile.ZipFile(os.path.join(ART, f'BotHorde-Guardian-{name}-v2.0-art.zip')) as a:
        g = lambda suf: a.read([n for n in a.namelist() if n.endswith(suf) and 'group-pose' not in n][0])
        open(A('anim', f'{bid}.webm'), 'wb').write(g('-anim.webm'))
        open(A('anim', f'{bid}-1024.webm'), 'wb').write(g('-anim-1024.webm'))
        assert g('-anim.webp') == anim_webp, (name, 'anim webp differs between art zip and buyer zip')
    open(A('animp', f'{bid}.webp'), 'wb').write(anim_webp)
    for k, dst in (('.webp', f'{bid}.webp'), ('.webm', f'{bid}.webm')):
        if open(A('group', dst), 'rb').read() != gp[k]:
            open(A('group', dst), 'wb').write(gp[k]); meta_changed.append(dst)
    j = json.loads(gp['.json'])
    assert j['canvas'] == [512, 1024] and j['anchor'] == [256, 992]
    print('ok', name, bid, v)
print('group files rewritten:', meta_changed)
