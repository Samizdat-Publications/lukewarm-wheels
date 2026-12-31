#!/usr/bin/env python3
"""tools/sfx/stems.py - turns raw ElevenLabs music takes into the game's layered soundtrack.

  python3 tools/sfx/stems.py <folder with lounge.mp3 bass.mp3 drums.mp3 guitar.mp3 brass.mp3
                              perc.mp3 nearMiss.mp3 bank.mp3 bust.mp3 levelUp.mp3 boil.mp3> [--report]

Every take was prompted as a one-chord E minor vamp at 120 BPM, so layers may stack in any
combination. A generator only keeps those promises roughly, so for each stem this finds the real
tempo and beat phase from the onsets, corrects the tempo to exactly 120, reads the key from a
chroma histogram (and transposes a take that came out in another key), then cuts eight bars that
start just before a downbeat, with a short crossfade hidden ahead of the first attack. The loop is written with
half a second of itself wrapped round both ends: an MP3 decoder may add a few milliseconds of
delay, and wrapped audio makes any loop point seamless whatever it adds. Output:
src/63b-music-assets.js (base64 MP3). Needs numpy and ffmpeg.
"""
import base64, json, os, subprocess, sys
import numpy as np

SR, BPM, BARS = 44100, 120.0, 8
BEAT = 60.0 / BPM
LOOP = BARS * 4 * BEAT                      # 16 s
WRAP, LEAD = 0.5, 0.03                      # wrapped audio at both ends; the cut sits 30 ms before the beat
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'src', '63b-music-assets.js')
# name: (loudness target LUFS, high-pass, low-pass, channels, kbps, tonal)
STEMS = {
    'lounge': (-20.0, 150, 12000, 2, 64, True),
    'bass':   (-18.0, 35, 4500, 1, 48, True),
    'drums':  (-16.5, 35, 15000, 1, 64, False),
    'guitar': (-19.0, 150, 13000, 1, 56, True),
    'brass':  (-19.0, 130, 13000, 1, 56, True),
    'perc':   (-21.0, 220, 15000, 1, 56, False),
}
STINGS = {'nearMiss': (0.9, -17), 'bank': (2.2, -17), 'bust': (1.5, -16), 'levelUp': (1.1, -18), 'boil': (2.7, -18)}   # boil: a kettle
NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def run(cmd, data=None):
    p = subprocess.run(cmd, input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if p.returncode:
        raise SystemExit(p.stderr.decode()[-800:])
    return p.stdout, p.stderr.decode()


def load(path, extra=None):
    af = ['-af', extra] if extra else []
    raw, _ = run(['ffmpeg', '-v', 'error', '-i', path, *af, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'])
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def frames(x, n, hop):
    k = 1 + max(0, (len(x) - n) // hop)
    return np.lib.stride_tricks.as_strided(x, (k, n), (x.strides[0] * hop, x.strides[0]))


def onsets(mono, hop=128, n=1024):
    """Half-wave rectified log-spectral flux, one value per hop (2.9 ms)."""
    m = np.abs(np.fft.rfft(frames(np.ascontiguousarray(mono), n, hop) * np.hanning(n), axis=1))
    lm = np.log1p(200 * m / (m.max() + 1e-9))
    f = np.maximum(0, np.diff(lm, axis=0)).sum(1)
    f = np.concatenate([[f[0]], f])
    k = 65
    return np.maximum(0, f - np.convolve(f, np.ones(k) / k, 'same')), hop / SR, n / 2 / SR


def tempo(env, dt):
    """Best (bpm, phase); quarters, eighths and sixteenths all vote."""
    t = np.arange(len(env)) * dt
    best = (-1, BPM, 0)
    for bpm in np.arange(114, 126.01, 0.05):
        b = 60 / bpm
        z = (env * np.exp(-2j * np.pi * t / b)).sum() * 1.0 + 0.0
        z2 = (env * np.exp(-2j * np.pi * t / (b / 2))).sum()
        z4 = (env * np.exp(-2j * np.pi * t / (b / 4))).sum()
        s = abs(z) + 0.8 * abs(z2) + 0.4 * abs(z4)
        if s > best[0]:
            best = (s, bpm, b)
    _, bpm, b = best
    # phase by direct search: the grid offset that collects the most onset energy
    grid = np.arange(0, len(env) * dt - b, b / 2)
    w = np.where(np.arange(len(grid)) % 2 == 0, 1.0, 0.45)
    ph = np.arange(0, b, 0.002)
    sc = [np.dot(np.interp(grid + p, t, env), w) for p in ph]
    return bpm, ph[int(np.argmax(sc))]


def chroma(mono):
    n = 16384
    m = np.abs(np.fft.rfft(frames(np.ascontiguousarray(mono), n, 4096) * np.hanning(n), axis=1)) ** 2
    f = np.fft.rfftfreq(n, 1 / SR)
    ok = (f > 38) & (f < 1400)
    pc = np.round(69 + 12 * np.log2(f[ok] / 440)).astype(int) % 12
    c = np.zeros(12)
    np.add.at(c, pc, np.sqrt(m[:, ok]).sum(0))
    return c / c.sum()


def key_shift(c):
    """Semitones to add so the take sits in E minor (prefers no change unless it is clearly wrong)."""
    want = np.zeros(12)
    for p, w in ((4, 1.0), (11, 0.7), (7, 0.7), (2, 0.55), (9, 0.55), (6, 0.2), (0, 0.15)):
        want[p] = w
    s = [(np.dot(np.roll(c, k), want), k) for k in range(-5, 7)]
    zero = [v for v, k in s if k == 0][0]
    v, k = max(s)
    return (k if v > zero * 1.12 else 0), zero, v


def lufs(path_or_pcm):
    _, err = run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], path_or_pcm)
    j = json.loads(err[err.rindex('{'):err.rindex('}') + 1])
    return float(j['input_i'])


def encode(x, ch, kbps):
    x = np.clip(x, -0.985, 0.985).astype(np.float32)
    out, _ = run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-ac', str(ch), '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-f', 'mp3', '-'], x.tobytes())
    return out


REF = {}                                    # the drums' onsets: every other layer is nudged onto them


def lag(x, ref, dt=128 / SR, reach=0.09):
    """Seconds by which x runs early (negative) or late against the reference onsets."""
    e, _, _ = onsets(x)
    L, n = int(reach / dt), min(len(e), len(ref)) - 2 * int(reach / dt)
    c = [np.dot(ref[L:L + n], e[L + k:L + k + n]) for k in range(-L, L + 1)]
    return (int(np.argmax(c)) - L) * dt


def stem(path, name):
    target, hp, lp, ch, kbps, tonal = STEMS[name]
    x = load(path)
    env, dt, off = onsets(x.mean(1))
    bpm, ph = tempo(env, dt)
    c = chroma(x.mean(1)) if tonal else None
    k, z, v = key_shift(c) if tonal else (0, 0, 0)
    filt = []
    if k:
        r = 2 ** (k / 12)
        filt += [f'aresample={SR}', f'asetrate={SR * r:.3f}', f'aresample={SR}', f'atempo={1 / r:.6f}']
    if abs(bpm - BPM) > 0.02:
        filt.append(f'atempo={BPM / bpm:.6f}')
    filt += [f'highpass=f={hp}', f'highpass=f={hp}', f'lowpass=f={lp}']
    x = load(path, ','.join(filt))
    env, dt, off = onsets(x.mean(1))
    t = np.arange(len(env)) * dt
    # Phase again on the corrected audio, on an EIGHTH-note grid and folded round zero: every take was
    # asked to start on its first beat, and an off-beat guitar would otherwise fool a quarter grid.
    E8 = BEAT / 2
    grid = np.arange(BEAT, len(env) * dt - BEAT, E8)
    p = np.arange(-E8 / 2, E8 / 2, 0.001)
    down = p[int(np.argmax([np.interp(grid + q, t, env).sum() for q in p]))] + 0.018   # flux leads the attack
    loud = np.abs(x.mean(1))
    first = np.argmax(loud > 0.08 * loud.max()) / SR
    if name in ('drums', 'bass'):
        low = load(path, ','.join(filt + ['lowpass=f=110'])).mean(1)
        bt = down + BEAT * np.arange(int(len(x) / SR / BEAT) - 1)
        e = np.array([np.sum(low[max(0, int((q - 0.01) * SR)):int((q + 0.12) * SR)] ** 2) for q in bt])
        print('         low end by beat of the bar:', ' '.join(f'{e[k0::4].mean() / e.max():.2f}' for k0 in range(4)))
    # skip two bars if there is room: the groove has settled by then
    room = len(x) / SR - down - LOOP - 0.1
    start = down + 4 * BEAT * max(0, min(2, int(room // (4 * BEAT)))) - LEAD
    a, L, F = int(max(0, start) * SR), int(round(LOOP * SR)), int(0.024 * SR)
    if REF:
        d = lag(x[a:a + L].mean(1), REF['env'])
        a = max(0, a + int(d * SR))
        nudged = d * 1000
    else:
        REF['env'], nudged = onsets(x[a:a + L].mean(1))[0], 0
    seg = x[a:a + L].copy()
    if len(seg) < L:                              # a short take: close the loop with its own beginning
        seg = np.concatenate([seg, x[a:a + L - len(seg)]])
    tail = x[a + L:a + L + F]
    if len(tail) == F:
        u = np.linspace(0, 1, F)[:, None]
        seg[:F] = seg[:F] * np.sin(u * np.pi / 2) + tail * np.cos(u * np.pi / 2)
    g = 10 ** ((target - lufs(seg.astype(np.float32).tobytes())) / 20)
    seg *= g
    pk = np.abs(seg).max()
    if pk > 0.95:                                 # soft knee instead of a hard clip on drum peaks
        seg = np.where(np.abs(seg) > 0.7, np.sign(seg) * (0.7 + 0.28 * np.tanh((np.abs(seg) - 0.7) / 0.28)), seg)
    W = int(WRAP * SR)
    out = np.concatenate([seg[-W:], seg, seg[:W]])
    mp3 = encode(out, ch, kbps)
    top = '' if c is None else ' '.join(f'{NAMES[i]}{c[i] * 100:.0f}' for i in np.argsort(-c)[:6])
    print(f'{name:7s} bpm {bpm:7.2f}  first {first:5.2f}s  down {down:5.2f}s  start {start:5.2f}s  nudge {nudged:+5.1f} ms  shift {k:+d}  gain {20 * np.log10(g):+5.1f} dB  {len(mp3) // 1024:4d} KB  {top}')
    return mp3, seg


def sting(path, name):
    secs, target = STINGS[name]
    x = load(path, 'silenceremove=start_periods=1:start_threshold=-45dB')
    x = x[:int(secs * SR)]
    n = min(len(x), int(0.12 * SR))
    x[-n:] *= np.linspace(1, 0, n)[:, None]
    pk = np.abs(x).max() or 1
    x *= 10 ** (-3 / 20) / pk
    mp3 = encode(x, 1, 64)
    print(f'{name:9s} {len(x) / SR:4.2f}s {len(mp3) // 1024:3d} KB')
    return mp3


def main():
    src = sys.argv[1]
    b64 = lambda b: base64.b64encode(b).decode()
    stems, mix = {}, None
    for n in sorted(STEMS, key=lambda k: k != 'drums'):     # the drums first: they are the clock
        f = os.path.join(src, n + '.mp3')
        if not os.path.exists(f):
            print('missing', n); continue
        mp3, seg = stem(f, n)
        stems[n] = b64(mp3)
        mix = seg.copy() if mix is None else mix + seg
    stings = {n: b64(sting(os.path.join(src, n + '.mp3'), n)) for n in STINGS if os.path.exists(os.path.join(src, n + '.mp3'))}
    if '--report' in sys.argv and mix is not None:
        open(os.path.join(src, 'fullmix.mp3'), 'wb').write(encode(np.concatenate([mix, mix]) * 0.5, 2, 160))
    js = ['// 63b-music-assets.js - GENERATED by tools/sfx/stems.py from ElevenLabs Music takes. Do not edit.',
          '// Six stems of the soundtrack (8 bars, 120 BPM, one-chord E minor) and four stings, base64 MP3.',
          '// loopStart is the first downbeat; each file carries half a second of itself at both ends.',
          '(function (HW) {', '  HW.musicAssets = {',
          f'    bpm: {BPM:g}, bars: {BARS}, loopStart: {WRAP + LEAD:.3f}, loopLen: {LOOP:g},', '    stems: {']
    js += [f"      {k}: '{v}'," for k, v in stems.items()] + ['    },', '    stings: {'] + [f"      {k}: '{v}'," for k, v in stings.items()] + ['    },', '  };', '})(window.HW);', '']
    open(OUT, 'w').write('\n'.join(js))
    print('wrote', os.path.normpath(OUT), os.path.getsize(OUT) // 1024, 'KB')


main()
