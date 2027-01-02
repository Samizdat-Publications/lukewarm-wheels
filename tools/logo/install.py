#!/usr/bin/env python3
"""install.py - installs one of the vectorized track-integrated logos from tools/logo/assets/
into every place the logo is kept in the repository:

    python3 tools/logo/install.py                       # installs 'loop' (default)
    python3 tools/logo/install.py --variant woven-3a    # installs 'woven-3a' alternate

Targets updated in place:
  src/50b-logo.js                 inline SVGs for DOM + Canvas (hub sticker, box art)
  index.html                      boot loading card logo + data-URI favicon
  src/73-title.js                 blister-card mini sticker aspect-ratio
  site/logo.svg, site/mark.svg    landing page assets
  site/index.html                 landing page hero <img> intrinsic width/height
"""
import argparse, pathlib, re, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parents[2]
ASSETS = pathlib.Path(__file__).resolve().parent / 'assets'

VARIANTS = {
    'loop':     ('logo-loop.svg', 'mark-loop.svg'),
    'woven-3a': ('logo-woven-3a.svg', 'mark-loop.svg'),
}

def viewbox_dims(svg):
    m = re.search(r'viewBox="([^"]+)"', svg)
    if not m:
        raise SystemExit('SVG missing viewBox')
    parts = [float(x) for x in re.split(r'[\s,]+', m.group(1).strip())]
    return parts[2], parts[3]

def swap(path, *pairs):
    f = ROOT / path
    t = f.read_text(encoding='utf-8')
    for rx, new in pairs:
        t, n = re.subn(rx, lambda m: m.group(1) + new + m.group(2), t, count=1, flags=re.S)
        if n != 1:
            raise SystemExit(f'{path}: expected 1 match for {rx}, got {n}')
    f.write_text(t, encoding='utf-8', newline='\n')
    print(f'wrote {path}')

def main():
    ap = argparse.ArgumentParser(description='Install a Lukewarm Wheels logo variant across the repo.')
    ap.add_argument('--variant', choices=VARIANTS.keys(), default='loop', help='Logo variant to install (default: loop)')
    args = ap.parse_args()

    full_file, mark_file = VARIANTS[args.variant]
    full = (ASSETS / full_file).read_text(encoding='utf-8').strip()
    square = (ASSETS / mark_file).read_text(encoding='utf-8').strip()
    fw, fh = viewbox_dims(full)
    ar = fw / fh
    print(f'installing variant "{args.variant}": full={int(fw)}x{int(fh)} (aspect {ar:.3f}, {len(full):,} bytes), mark={len(square):,} bytes')

    own = lambda s, p: re.sub(r'(\bid="|url\(#)', lambda m: m.group(1) + p, s)
    swap(
        'src/50b-logo.js',
        (r'(  // SRC\n).*?(  // /SRC\n)', f"  const SRC = {{\n    full: '{full}',\n    mark: '{square}',\n  }};\n"),
    )
    icon = 'data:image/svg+xml,' + urllib.parse.quote(
        square.replace(' role="img" aria-label="Lukewarm Wheels"', '').replace('"', "'"),
        safe=" '=:/(),;-.",
    )
    swap(
        'index.html',
        (r'(<link rel="icon" href=")[^"]*(">)', icon),
        (r'(<div id="boot".*?<div class="logo">).*?(</div>)', own(full, 'boot-')),
    )
    swap(
        'src/73-title.js',
        (r'(#title \.pack \.mini \{[^}]*aspect-ratio:\s*)[\d.]+(;)', f'{ar:.3f}'),
    )
    swap(
        'site/index.html',
        (r'(<h1 class="logo"><img src="logo\.svg" alt="Lukewarm Wheels" )width="\d+" height="\d+("></h1>)', f'width="{int(round(fw))}" height="{int(round(fh))}'),
    )
    for n, s in (('logo', full), ('mark', square)):
        (ROOT / 'site' / f'{n}.svg').write_text(s + '\n', encoding='utf-8', newline='\n')
        print(f'wrote site/{n}.svg')

if __name__ == '__main__':
    main()
