# Lukewarm Wheels Logo Assets

Both track-integrated logo variants and the matching square favicon/nav mark live here as pure-path SVGs (transparent background, including interior loop holes) alongside their transparent PNG cutouts.

| Asset | Variant | Dimensions (Aspect) | Status |
| :--- | :--- | :--- | :--- |
| `logo-loop.svg` / `.png` | **Loop-de-Loop (#3, car seated in track)** | `720 x 493` (`1.460`) | **Active default** |
| `logo-woven-3a.svg` / `.png` | **Woven Figure-8 Loop (3A)** | `720 x 502` (`1.434`) | Alternate ready to swap |
| `mark-loop.svg` / `.png` | **Loop-de-Loop Square Mark** | `400 x 400` (`1.000`) | **Active favicon & nav icon** |

## Why `logo-loop` Is Wired as the Active Default

1. **Physical track accuracy:** The molded orange U-channel cross-section at the lower left, outer-rail royal-blue snap clips (leaving the inner lane unobstructed), and silver die-cast car firmly planted inside the upper-right loop all match the real toy and the physics engine.
2. **Small-size legibility:** Clean negative space behind `LUKEWARM` keeps the title razor-sharp at 56 px on the title screen's blister cards, on the hub lid sticker, and on the living-room box art.
3. **Instant Hot Wheels cue:** One continuous orange ramp sweeping into a vertical loop communicates *"orange plastic track simulator"* at a glance while letting the deadpan *Lukewarm Wheels* name land.

## Switching Variants

Run the installer from the repo root to wire either variant into `src/50b-logo.js`, `index.html`, `src/73-title.js`, `site/logo.svg`, `site/mark.svg`, and `site/index.html`:

```bash
python3 tools/logo/install.py --variant loop       # active default (#3, car seated)
python3 tools/logo/install.py --variant woven-3a   # alternate (3A, woven figure-8)
```
