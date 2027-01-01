#!/usr/bin/env python3
"""Pack the photographed materials the game uses into src/50a-scan-assets.js.

    python3 tools/scans/build.py --raw <folder>      (needs numpy and Pillow with WebP)

Every source is CC0 (public domain): Poly Haven and ambientCG, listed in docs/SCANS.md. Missing
files are fetched into --raw, which stays out of the repo. Each scan is cropped, made seamless,
evened out and saved as WebP; relief is kept as a height map, because one grey picture is a
third of the size of a normal map and the game can turn it back into one while it loads.
"""
import argparse, base64, io, json, os, re, urllib.request, zipfile
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'src', '50a-scan-assets.js')
UA = {'User-Agent': 'texture-build'}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()


class Raw:
    def __init__(self, folder):
        self.dir = folder
        os.makedirs(folder, exist_ok=True)

    def acg(self, asset, kind):                       # ambientCG: a zip of maps, e.g. Carpet012_2K
        d = os.path.join(self.dir, asset)
        if not os.path.isdir(d):
            zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={asset}-JPG.zip'))).extractall(d)
        return os.path.join(d, f'{asset}-JPG_{kind}.jpg')

    def ph(self, asset, kind, res):                   # Poly Haven: one file per map
        p = os.path.join(self.dir, f'{asset}_{kind}.jpg')
        if not os.path.exists(p):
            files = json.loads(get('https://api.polyhaven.com/files/' + asset))
            open(p, 'wb').write(get(files[kind][res]['jpg']['url']))
        return p

    def hdri(self, asset, res):
        p = os.path.join(self.dir, f'{asset}_{res}.hdr')
        if not os.path.exists(p):
            open(p, 'wb').write(get(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/{res}/{asset}_{res}.hdr'))
        return p


def load(path, mode='RGB'):
    return np.asarray(Image.open(path).convert(mode)).astype(np.float32) / 255


def resize(a, w, h):
    if a.ndim == 2:
        return np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((w, h), Image.LANCZOS))
    return np.stack([resize(a[..., k], w, h) for k in range(a.shape[2])], -1)


def seamless(a, mx, my):
    """Crossfade the far margin of a crop into its near margin, so it repeats without a join."""
    def fade(b, m):
        t = np.linspace(0, 1, m)
        t = (t * t * (3 - 2 * t)).reshape((-1,) + (1,) * (b.ndim - 1))
        body, tail = b[:-m].copy(), b[-m:]
        k = np.sqrt(t * t + (1 - t) ** 2)             # keep the grain's contrast through the fade
        mean = b.mean(0, keepdims=True)
        body[:m] = ((body[:m] - mean) * t + (tail - mean) * (1 - t)) / k + mean
        return body
    if my: a = fade(a, my)
    if mx: a = np.swapaxes(fade(np.swapaxes(a, 0, 1), mx), 0, 1)
    return a


def even(a, sigma):
    """Remove slow light and dark drift (which shows up as tiling) and keep the detail."""
    def low(c):
        h, w = c.shape
        fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
        g = np.exp(-2 * (np.pi * sigma) ** 2 * (fx * fx + fy * fy))
        return np.fft.irfft2(np.fft.rfft2(c) * g, s=(h, w))
    if a.ndim == 2:
        return (a - low(a) + a.mean()).astype(np.float32)
    return np.stack([even(a[..., k], sigma) for k in range(a.shape[2])], -1)


def height(normal, sigma):
    """Integrate a photographed normal map back into relief (least squares, in the frequency domain)."""
    n = normal * 2 - 1
    gx, gy = -n[..., 0] / np.maximum(n[..., 2], .2), n[..., 1] / np.maximum(n[..., 2], .2)
    h, w = gx.shape
    fy, fx = np.fft.fftfreq(h)[:, None] * 2j * np.pi, np.fft.rfftfreq(w)[None] * 2j * np.pi
    d = (np.abs(fx) ** 2 + np.abs(fy) ** 2)
    d[0, 0] = 1
    z = (np.conj(fx) * np.fft.rfft2(gx) + np.conj(fy) * np.fft.rfft2(gy)) / d
    z[0, 0] = 0
    return even(np.fft.irfft2(z, s=(h, w)).astype(np.float32), sigma)


def stretch(a, lo=.3, hi=99.7):
    p, q = np.percentile(a, [lo, hi])
    return np.clip((a - p) / (q - p), 0, 1)


def webp(a, quality):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=quality, method=6)
    return b.getvalue()


def read_hdr(path):
    b = open(path, 'rb').read()
    i = b.index(b'\n\n') + 2
    j = b.index(b'\n', i)
    h, w = map(int, re.match(rb'-Y (\d+) \+X (\d+)', b[i:j]).groups())
    a, k, out = np.frombuffer(b, np.uint8), j + 1, np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        k += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(a[k]); k += 1
                if n > 128:
                    n -= 128; out[y, x:x + n, c] = a[k]; k += 1
                else:
                    out[y, x:x + n, c] = a[k:k + n]; k += n
                x += n
    e = out[..., 3].astype(np.float32)
    return out[..., :3].astype(np.float32) * np.where(e > 0, np.exp2(e - 136), 0)[..., None]


def lum(a):
    return a @ np.array([.2126, .7152, .0722], np.float32)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--raw', required=True)
    ap.add_argument('--preview')
    raw = Raw(ap.parse_args().raw)
    preview = ap.parse_args().preview
    out = {}

    def add(name, a, quality, cm=None):
        b = webp(a, quality)
        out[name] = {'cm': cm, 'd': 'data:image/webp;base64,' + base64.b64encode(b).decode()}
        print(f'{name:12} {a.shape[1]}x{a.shape[0]}  {len(b) / 1024:7.1f} KB')
        if preview:
            os.makedirs(preview, exist_ok=True)
            open(os.path.join(preview, name + '.webp'), 'wb').write(b)

    # oak veneer: 22 px/cm, grain turned to run along u. 91 x 23 cm of it, seamless
    oak = np.swapaxes(load(raw.ph('oak_veneer_01', 'Diffuse', '4k')), 0, 1)
    oak = seamless(oak[700:700 + 512 + 96, 300:300 + 2048 + 200], 200, 96)
    add('oak', even(oak, 420), 74, [91.5, 22.9])

    # loop-pile carpet: brightness only (the rug brings its own colours) and relief. 20 cm square
    n, m = 1024, 120
    crop = (slice(500, 500 + n + m), slice(400, 400 + n + m))
    c = lum(load(raw.acg('Carpet012_2K', 'Color')))[crop]
    ao = load(raw.acg('Carpet012_2K', 'AmbientOcclusion'), 'L')[crop]
    add('pile', stretch(even(seamless(c * (.35 + .65 * ao), m, m), 60), .1, 99.9), 58, [20, 20])
    z = height(load(raw.acg('Carpet012_2K', 'NormalGL')), 24)[crop]
    add('pileH', stretch(even(seamless(z, m, m), 40)), 52, [20, 20])

    # sofa leather: worn colour and creased relief, 40 cm square
    add('leather', resize(even(load(raw.ph('brown_leather', 'Diffuse', '1k')), 160), 768, 768), 72, [40, 40])
    add('leatherH', stretch(height(load(raw.ph('brown_leather', 'nor_gl', '1k')), 14)), 58, [40, 40])

    # varnished dark wood for the bookcase, 40 cm square, grain along u
    add('walnut', resize(even(load(raw.acg('Wood066_1K', 'Color')), 260), 1024, 1024)[:512], 72, [40, 20])

    # wool cloth, 14 cm square
    w = lum(load(raw.ph('poly_wool_herringbone', 'Diffuse', '1k')))[200:200 + 584, 200:200 + 584]
    add('wool', stretch(even(seamless(w, 72, 72), 40), .1, 99.9), 60, [14, 14])

    # what hands and years do to plastic and paint: one grey mask each
    add('scratchAlong', stretch(load(raw.acg('Scratches004_1K', 'Opacity'), 'L'), 1, 99.95)[:512], 60, [16, 8])
    add('scratchAny', stretch(load(raw.acg('Scratches003_1K', 'Opacity'), 'L'), 1, 99.95), 60, [16, 16])
    add('prints', resize(load(raw.acg('Fingerprints002_1K', 'Opacity'), 'L'), 512, 512), 66, [16, 16])
    add('dust', stretch(load(raw.acg('SurfaceImperfections013_1K', 'Opacity'), 'L'), 1, 99.95), 60, [12, 12])

    # the room that gloss reflects: a loft at low sun, windows turned to face our own sun. Two
    # exposures five stops apart rebuild the range; the glare off a sill is held back
    a = np.minimum(read_hdr(raw.hdri('photo_studio_loft_hall', '1k')), 60)
    # three's equirectangular u of our sun (-95, y, 70) is 0.899; the middle window sits at 0.545
    a = np.roll(a, round((.899 - .545) * a.shape[1]), 1)
    enc = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-6) ** (1 / 2.4) - .055)
    add('roomLo', enc(np.clip(a, 0, 1)), 84)
    add('roomHi', enc(np.clip(a / 32, 0, 1)), 86)

    body = ',\n'.join(f"    {k}: {json.dumps(v, separators=(',', ':'))}" for k, v in out.items())
    open(OUT, 'w').write(
        '// 50a-scan-assets.js - photographed materials (all CC0), packed by tools/scans/build.py from the\n'
        '// sources listed in docs/SCANS.md. Do not edit by hand. cm = the size one repeat covers.\n'
        '(function (HW) {\n  HW.scans.src = {\n' + body + ',\n  };\n})(window.HW);\n')
    print('total', round(os.path.getsize(OUT) / 1024), 'KB of script')


main()
