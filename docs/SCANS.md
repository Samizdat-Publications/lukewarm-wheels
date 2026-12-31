# Photographed materials

Since the photorealism pass (2026-12-31) the floor, rug, leather, dark wood, cloth, plastic wear and
the room that gloss reflects come from photographs and scans. All of them are CC0 (public domain):
no credit is required, and it is given here anyway.

| In the game (`HW.scans`) | Source | Site |
|---|---|---|
| `oak` floor boards | oak_veneer_01 | polyhaven.com |
| `pile`, `pileH` rug wool and its relief | Carpet012 | ambientcg.com |
| `leather`, `leatherH` sofa | brown_leather | polyhaven.com |
| `walnut` bookcase and dark furniture | Wood066 | ambientcg.com |
| `wool` cloth | poly_wool_herringbone | polyhaven.com |
| `scratchAlong` scratches that run one way | Scratches004 | ambientcg.com |
| `scratchAny` scratches in every direction | Scratches003 | ambientcg.com |
| `prints` handprints | Fingerprints002 | ambientcg.com |
| `dust` dust, lint and crumbs | SurfaceImperfections013 | ambientcg.com |
| `roomLo`, `roomHi` the reflected room | photo_studio_loft_hall | polyhaven.com |

Two more pictures are used only by the room. They live in `src/51h-room-pictures.js` (about 28 KB) and
are made by `python3 tools/scans/room.py --raw <folder outside the repo>`:

| In the room | Source | Site |
|---|---|---|
| the garden through the window | garden_nook (CC0) | polyhaven.com |
| the globe on the bookcase | country outlines, 1:110m (public domain) | naturalearthdata.com |

`python3 tools/scans/build.py --raw <folder outside the repo>` downloads the sources, crops them, makes
them repeat without a join, and writes `src/50a-scan-assets.js` (about 1.8 MB of text, decoded once
at boot). `src/50a-scans.js` hands them out: see the notes at its top. To add one, add it to `main()`
in the build script and to this table. Keep the total under about 2.5 MB.

Relief is stored as a grey height map and turned into a normal map while loading: a normal map is
three times the size and lossy compression ruins it.
