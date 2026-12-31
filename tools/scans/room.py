#!/usr/bin/env python3
"""Pack the two pictures only the room uses into src/51h-room-pictures.js.

    python3 tools/scans/room.py --raw <folder outside the repo>      (needs numpy and Pillow with WebP)

garden: the view through the window, a crop of the Poly Haven panorama garden_nook (CC0), graded to
the evening the game's sun comes from. globe: a school globe drawn here from Natural Earth's country
outlines (public domain). Both are listed in docs/SCANS.md.
"""
import argparse, base64, io, json, os, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'src', '51h-room-pictures.js')
SRC = {
    'garden_nook.png': 'https://cdn.polyhaven.com/asset_img/primary/garden_nook.png?height=1000',
    'countries-110m.json': 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json',
}


def fetch(folder, name):
    p = os.path.join(folder, name)
    if not os.path.exists(p):
        r = urllib.request.Request(SRC[name], headers={'User-Agent': 'texture-build'})
        open(p, 'wb').write(urllib.request.urlopen(r, timeout=120).read())
    return p


def garden(folder):
    im = Image.open(fetch(folder, 'garden_nook.png')).convert('RGB')
    w, h = im.size
    im = im.crop((int(w * .40), int(h * .08), int(w * .78), int(h * .74))).resize((512, 444), Image.LANCZOS)
    a = (np.asarray(im.filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32) / 255) ** 2.2
    y = np.linspace(0, 1, a.shape[0])[:, None]
    grey = a.mean(-1, keepdims=True)
    a = grey + (a - grey) * .75                                  # haze takes colour out of the distance
    a = a * np.array([1.18, .96, .70], np.float32) + np.array([.10, .062, .028], np.float32) * (1 - y)[..., None]
    a = a / a.max() * 1.25
    return Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8))


def globe(folder):
    t = json.load(open(fetch(folder, 'countries-110m.json')))
    sx, sy = t['transform']['scale']
    tx, ty = t['transform']['translate']
    arcs = []
    for a in t['arcs']:
        x = y = 0
        pts = []
        for dx, dy in a:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)
    W, H, k = 512, 256, 4
    im = Image.new('RGB', (W * k, H * k), (126, 164, 166))
    d = ImageDraw.Draw(im)
    for g in range(-180, 181, 15):
        d.line([((g + 180) / 360 * W * k, 0), ((g + 180) / 360 * W * k, H * k)], fill=(108, 146, 150), width=2)
    for g in range(-75, 90, 15):
        d.line([(0, (90 - g) / 180 * H * k), (W * k, (90 - g) / 180 * H * k)], fill=(108, 146, 150), width=2 if g else 4)
    inks = [(214, 188, 122), (196, 132, 104), (164, 176, 116), (222, 206, 164), (186, 148, 150), (206, 164, 92)]
    for i, c in enumerate(t['objects']['countries']['geometries']):
        polys = [c['arcs']] if c['type'] == 'Polygon' else c.get('arcs', [])
        for poly in polys:
            ring = []
            for a in poly[0]:
                ring += arcs[a] if a >= 0 else arcs[~a][::-1]
            if max(p[0] for p in ring) - min(p[0] for p in ring) > 300:
                ring = [(p[0] - 360 if p[0] > 0 else p[0], p[1]) for p in ring]
            q = [((x + 180) / 360 * W * k, (90 - y) / 180 * H * k) for x, y in ring]
            d.polygon(q, fill=(226, 222, 206) if min(p[1] for p in ring) < -65 else inks[(i * 7) % 6], outline=(104, 78, 56))
    return im.resize((W, H), Image.LANCZOS)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--raw', required=True)
    ap.add_argument('--preview')
    a = ap.parse_args()
    os.makedirs(a.raw, exist_ok=True)
    out = []
    for name, im, q in (('garden', garden(a.raw), 62), ('globe', globe(a.raw), 74)):
        b = io.BytesIO()
        im.save(b, 'WEBP', quality=q, method=6)
        print(f'{name} {im.size[0]}x{im.size[1]} {len(b.getvalue()) / 1024:.1f} KB')
        if a.preview:
            im.save(os.path.join(a.preview, name + '.png'))
        out.append(f"  HW.scans.src.{name} = {{ cm: null, d: 'data:image/webp;base64,{base64.b64encode(b.getvalue()).decode()}' }};")
    open(OUT, 'w').write('// 51h-room-pictures.js - the garden outside the window (a CC0 photograph) and the map on the globe,\n'
                         '// packed by tools/scans/room.py; sources in docs/SCANS.md. Decoded with the other scans at boot.\n'
                         '// Do not edit by hand.\n(function (HW) {\n' + '\n'.join(out) + '\n})(window.HW);\n')


main()
