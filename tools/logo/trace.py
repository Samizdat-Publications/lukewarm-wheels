"""trace.py - turns the logo pictures in tools/logo/assets/*.png into the path-only SVGs beside them.

    pip install numpy scipy opencv-python-headless scikit-image
    python3 tools/logo/trace.py [logo-loop] [mark-loop] [logo-woven-3a]    (--out DIR: write there instead)
    python3 tools/logo/install.py                                          then puts them where they are used

A picture is laid on its own cream, enlarged, and sorted into the flat colours listed below. Each colour is one path, drawn
darkest first and reaching a little way under its later neighbours, so no gap or foreign hairline shows between two.
The cream border is not traced: it is the dark outline grown by an even width.
"""
import pathlib, re, sys
import cv2, numpy as np
from scipy import ndimage as nd
from skimage.measure import find_contours
from skimage.segmentation import watershed
import outline

HERE = pathlib.Path(__file__).resolve().parent; A = HERE / 'assets'
UP = 5                                                  # traced at five times the picture's size
CREAM = (253, 244, 225)
INK = '14152d'
TRACK = [INK, '8f260f', 'c43c1e', 'ee6428', 'fb7d2a', 'ff9d4f', 'ffbd85', '2a4378', '3f62a0', '6f9bd6']      # and the blue clips
CAR = [INK, '4a4e5c', '85888f', 'b4b7bd', 'e6e8ec', '8f260f', 'c43c1e', 'ee6428', 'fb7d2a']
LUKE = [INK, '7a4715', 'bd8643', 'f9e6b9', 'fff9e6']
WHEELS = [INK, '962c17', 'f18a0b', 'fdc81d', 'fbe395']
# border: the cream's width in picture pixels; close: slits narrower than twice this fill with cream. where: outlines
# in picture pixels, the colours each may hold, and the smallest patch kept there (square pixels); the rest is track.
# cream: points in pale places that the dark outline closes off from the border
SET = {
    'logo-loop': dict(border=7.0, close=7, cream=[(260, 362), (420, 336), (470, 124)], where=[
        ([(0, 312), (95, 292), (118, 278), (155, 276), (200, 266.5), (222, 262.5), (240, 257), (262, 254), (290, 250), (318, 247), (370, 240), (385, 236), (430, 231),
          (440, 230), (468, 226.5), (505, 222), (525, 221), (634, 221), (632, 105), (520, 112), (482, 127), (462, 139), (412, 135), (405, 118), (100, 155), (60, 140), (0, 140)], LUKE, 22),
        ([(0, 312), (95, 292), (118, 278), (155, 276), (200, 266.5), (222, 262.5), (240, 257), (262, 254), (290, 250), (318, 247), (370, 240), (385, 236), (430, 231),
          (440, 230), (468, 226.5), (505, 222), (525, 221), (570, 221), (558, 295), (535, 309), (490, 322), (440, 334), (330, 356), (220, 379), (124, 388), (100, 330)], WHEELS, 22),
        ([(622, 58), (665, 58), (680, 85), (697, 120), (696, 150), (680, 160), (660, 158), (645, 130), (635, 95), (622, 85)], CAR, 1.5)]),
    'mark-loop': dict(border=7.5, close=5, where=[
        ([(255, 45), (315, 45), (350, 115), (352, 150), (335, 165), (300, 140), (275, 105), (255, 92)], CAR, 2)]),
    'logo-woven-3a': dict(border=7.0, close=6, cream=[(236, 372), (291, 362)], where=[
        ([(60, 305), (100, 291), (140, 284), (200, 281), (262, 274), (330, 266), (350, 262), (420, 255), (485, 249), (525, 246), (560, 241), (642, 236), (642, 138), (480, 150),
          (405, 160), (400, 172), (330, 176), (310, 178), (250, 186), (205, 188), (130, 178), (88, 178)], [INK, 'c99a55', 'f0dba8', 'fff6dc'], 22),
        ([(60, 305), (100, 291), (140, 284), (200, 281), (262, 274), (330, 266), (350, 262), (420, 255), (485, 249), (525, 246), (560, 241), (642, 236), (625, 300), (620, 335),
          (600, 350), (545, 358), (480, 365), (380, 378), (290, 385), (240, 395), (140, 410), (122, 390), (120, 320)], [INK, 'd8622a', 'd97d14', 'f3a51a', 'fcc42a', 'ffe07a'], 22),
        ([(335, 100), (385, 35), (480, 30), (535, 45), (535, 70), (490, 105), (440, 138), (400, 170), (340, 170)], CAR + ['1d5a1c', '3f9a2c', '7cc653', 'ffbd85', 'fbe395'], 2)]),
}
disc = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(round(r)) + 1,) * 2)
lab = lambda rgb: cv2.cvtColor((np.asarray(rgb, np.float32) / 255).reshape(1, -1, 3) if np.ndim(rgb) == 2 else np.asarray(rgb, np.float32) / 255, cv2.COLOR_RGB2LAB)

def soft(mask, sigma):
    """A mask with its stair steps and small shakes taken out."""
    return cv2.GaussianBlur(mask.astype(np.float32), (0, 0), sigma) > .5

def path(mask, small, tol=.17, blur=.35):
    """The mask's outlines as smooth curves, in picture pixels (outline.py does the fitting). small: the least area."""
    f = cv2.copyMakeBorder(cv2.GaussianBlur(mask.astype(np.float32), (0, 0), UP * blur), 1, 1, 1, 1, cv2.BORDER_CONSTANT)
    out = []
    for c in find_contours(f, .5):
        x, y = (c[:, 1] - .5) / UP, (c[:, 0] - .5) / UP
        if abs(np.dot(x[:-1], y[1:]) - np.dot(x[1:], y[:-1])) / 2 >= small: out.append(outline.ring(np.column_stack([x, y]), tol))
    return ''.join(out)

def picture(name):
    o = SET[name]; im = cv2.cvtColor(cv2.imread(str(A / f'{name}.png'), cv2.IMREAD_UNCHANGED), cv2.COLOR_BGRA2RGBA)
    pad = 12; im = cv2.copyMakeBorder(im, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
    rgb = np.where(im[..., 3:] > 0, im[..., :3], np.uint8(CREAM)); H, W = rgb.shape[:2]
    # the cutout's rim is ragged: everything pale that touches the outside is border, and becomes plain cream
    L = lab(rgb); pale = (L[..., 0] > 78) & (np.abs(L[..., 1]) < 12) & (L[..., 2] < 24) | (im[..., 3] == 0)
    n, _ = nd.label(pale); ids = set(np.unique(n[im[..., 3] == 0]))
    for x, y in o.get('cream', []): ids |= set(np.unique(n[y + pad - 2:y + pad + 3, x + pad - 2:x + pad + 3]))
    rim = np.isin(n, list(ids - {0}))
    rgb = rgb.copy(); rgb[rim] = CREAM
    calm = rgb
    for _ in range(2): calm = cv2.bilateralFilter(calm, 5, 16, 1.6)
    enlarge = lambda a: lab(np.clip(cv2.resize(a, None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC), 0, 255))
    Lb = enlarge(calm); still = calm                    # still: the track's long blends with the grain taken out
    for _ in range(4): still = cv2.bilateralFilter(still, 13, 13, 5)
    Ls = enlarge(still)
    # the drawing's own shape: all that is not border, cut half way between the cream and what meets it
    cream = np.sqrt(((Lb - lab(np.array([CREAM]))[0, 0]) ** 2).sum(-1)) < 38; n, k = nd.label(cream)
    core = cv2.resize(cv2.erode(rim.astype(np.uint8), np.ones((3, 3), np.uint8)), None, fx=UP, fy=UP, interpolation=cv2.INTER_NEAREST) > 0
    body = ~np.isin(n, list(set(np.unique(n[core])) - {0})); n, k = nd.label(body); size = np.bincount(n.ravel()); size[0] = 0; body = (size > 40 * UP * UP)[n]
    body = soft(body, UP * 1.1)
    # calm places take the nearest colour; an edge belongs where the picture changes fastest (a watershed), so the
    # colours a soft edge passes through on its way never turn into slivers of their own
    zones = [(np.ones(body.shape, bool), TRACK, 10)]
    for pts, cols, crumb in o['where']: z = np.zeros(body.shape, np.uint8); cv2.fillPoly(z, [np.round((np.array(pts) + pad) * UP).astype(np.int32)], 1); zones.append((z > 0, cols, crumb))
    names = sorted({c for z in zones for c in z[1]}, key=lambda c: lab(np.array([[int(c[i:i + 2], 16) for i in (0, 2, 4)]]))[0, 0, 0])
    mid = lab(np.array([[int(c[i:i + 2], 16) for i in (0, 2, 4)] for c in names]))[0]
    grad = np.sqrt(sum(cv2.Sobel(Lb[..., k], cv2.CV_32F, *d, ksize=3, scale=UP / 8) ** 2 for k in range(3) for d in ((1, 0), (0, 1))))
    low = (grad < 9) | (grad <= cv2.erode(grad, disc(UP * .5)) + .6) & (grad < 22)
    seg = np.zeros(body.shape, np.int32); free = np.ones(body.shape, bool)
    for z, cols, crumb in zones[::-1]:
        z = z & free; free &= ~z; look = Ls if cols is TRACK else Lb; fine = crumb < 5; best = np.full(body.shape, 1e9, np.float32); near = np.zeros(body.shape, np.int32)
        for i, c in enumerate(names):
            if c in cols: e = ((look - mid[i]) ** 2).sum(-1); m = z & (e < best); near[m] = i; best[m] = e[m]
        seed = np.zeros(body.shape, np.int32)
        for i in range(len(names)):
            n, k = nd.label((near == i) & low & z); size = np.bincount(n.ravel(), minlength=k + 1); size[0] = 0; seed[(size > min(crumb, 1.2) * UP * UP * .9)[n]] = i + 1
        part = np.where(z, near, -1) if fine else watershed(grad, seed, mask=z) - 1     # the car is too small for edges: every pixel counts
        for _ in range(2):                              # crumbs join what is around them
            bad = z & (part < 0)
            for i in range(len(names)): n, k = nd.label(part == i); size = np.bincount(n.ravel(), minlength=k + 1); size[0] = 1 << 30; bad |= (size < crumb * UP * UP)[n]
            j = nd.distance_transform_edt(bad | ~z, return_distances=False, return_indices=True); part = np.where(z, part[tuple(j)], part)
        seg[z] = part[z]
    # the lettering never touches the cream: a pale speck along the outline is the picture's own soft edge
    edge = body & (cv2.erode(body.astype(np.uint8), disc(UP * 2)) == 0) & np.any([z for z, _, crumb in zones if crumb > 12] or [~body], axis=0)
    seg[edge & (mid[seg][..., 0] > 60)] = names.index(INK)
    # calm every boundary together, so neighbours still share it
    words = np.any([z for z, _, crumb in zones if crumb > 12] or [~body], axis=0); small = np.any([z for z, _, crumb in zones if crumb < 5], axis=0); calmed = []
    for sigma in (.9, 1.25, .3):
        vote = np.full(body.shape, -1, np.float32); out = seg.copy()
        for i in range(len(mid)): v = cv2.GaussianBlur((seg == i).astype(np.float32), (0, 0), UP * sigma); m = v > vote; out[m] = i; vote[m] = v[m]
        calmed.append(out)
    seg = np.where(small, calmed[2], np.where(words, calmed[1], calmed[0]))
    drip = np.zeros(body.shape, bool)                   # and no drips left in the lettering
    for i in range(len(mid)):
        if names[i] != INK: n, k = nd.label(seg == i); size = np.bincount(n.ravel(), minlength=k + 1); size[0] = 1 << 30; drip |= (size < 30 * UP * UP)[n]
    drip &= words & ~small; j = nd.distance_transform_edt(drip, return_distances=False, return_indices=True); seg = seg[tuple(j)]
    order = np.argsort(mid[:, 0]); col = ['#' + c for c in names]
    border = cv2.dilate(body.astype(np.uint8), disc(UP * o['border'])); border = cv2.morphologyEx(cv2.copyMakeBorder(border, 200, 200, 200, 200, cv2.BORDER_CONSTANT), cv2.MORPH_CLOSE, disc(UP * o['close']))[200:-200, 200:-200]
    n, k = nd.label(border == 0); size = np.bincount(n.ravel(), minlength=k + 1); border[(size < 500 * UP * UP)[n]] = 1      # no pinholes
    layers = [('#%02x%02x%02x' % CREAM, path(soft(border, UP * 1.5), 30)), (col[order[0]], path(body, 8))]
    for i in order[1:]:
        m = (seg == i) & body
        rank = np.empty(len(mid), int); rank[order] = range(len(mid)); up = rank[seg] > rank[i]
        m |= cv2.dilate(m.astype(np.uint8), disc(UP * .7)).astype(bool) & up & body
        d = path(m, *((.6, .12, .2) if names[i] in CAR[1:5] else (2.5,)))
        if d: layers.append((col[i], d))
    ys, xs = np.where(border); x0, y0, x1, y1 = (round(v / UP, 1) for v in (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    box = (x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2)
    if name.startswith('mark'): s = max(box[2:]); box = (box[0] - (s - box[2]) / 2, box[1] - (s - box[3]) / 2, s, s)
    return ('<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Lukewarm Wheels" viewBox="%s">' % ' '.join('%g' % round(v, 1) for v in box)
            + ''.join(f'<path fill="{c}" d="{d}"/>' for c, d in layers) + '</svg>')

if __name__ == '__main__':
    args = sys.argv[1:]; out = A
    if '--out' in args: i = args.index('--out'); out = pathlib.Path(args[i + 1]); del args[i:i + 2]
    for n in args or SET: s = picture(n); (out / f'{n}.svg').write_text(s, encoding='utf-8', newline='\n'); print(n, f'{len(s):,} bytes,', s.count('<path'), 'paths,', re.search('viewBox="([^"]+)', s).group(1))
