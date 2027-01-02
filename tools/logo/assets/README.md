# Lukewarm Wheels logo

Two versions of the logo and one square mark. Each is a picture with a clear background (`.png`) and a drawing made only of
`<path>` shapes (`.svg`, traced from the picture by `tools/logo/trace.py`). The gaps inside the loop are see-through.

| File | What it is | Drawing size (width / height) | Status |
| :--- | :--- | :--- | :--- |
| `logo-loop` | The track loops, with the car in the loop | 715 x 489 (1.462) | **In use** |
| `logo-woven-3a` | The track weaves a figure of eight | 716 x 499 (1.435) | Ready to swap in |
| `mark-loop` | The loop and the car alone, square | 398 x 398 (1) | **In use** as the tab icon |

## Why `logo-loop`

1. **It is the toy:** the orange U-shaped channel, the blue clips on the outer rail and the silver car sitting in the loop
   are the same parts the sim is built from.
2. **It reads small:** nothing crosses `LUKEWARM`, so the name holds at 52 px on the set cards, on the hub's lid and on the box.
3. **It says what the thing is** at a glance: orange plastic track, one loop, one car.

## Changing a picture

`trace.py` lays the picture on its own cream, sorts it into the flat colours listed at the top of the script and writes one
path per colour, with an even cream border. New colours go in those lists. Then run the installer.

```bash
pip install numpy scipy opencv-python-headless scikit-image
```

```bash
python3 tools/logo/trace.py logo-loop
```

## Switching versions

Run the installer from the repo root. It puts a version into `src/50b-logo.js`, `index.html`, `src/73-title.js`, `site/logo.svg`, `site/mark.svg`, and `site/index.html`:

```bash
python3 tools/logo/install.py --variant loop       # active default (#3, car seated)
python3 tools/logo/install.py --variant woven-3a   # alternate (3A, woven figure-8)
```
