// tools/media.mjs - cuts the footage from tools/film.mjs (media/raw/*.mp4)
// into what the landing page and the README use:
//
//   site/media/<clip>.mp4 + .jpg   1280 px H.264 clips and their posters (the landing page)
//   site/media/hero.mp4 + .jpg     the hero reel: several cuts joined with crossfades, up to 1600 px
//   site/media/og.jpg              1200x630 social card
//   site/media/progress/NN.jpg     the milestone frames from docs/progress, 640 px
//   showcase/film.mp4 + poster.jpg the film for the shelf at samizdatpublications.com (12 s, hard cuts) and its
//                                  first frame; named by "media" in showcase.json
//   docs/media/*.gif               README GIFs, 560-720 px, 12 fps, one palette per clip
//   docs/media/still-*.jpg         README stills, up to 1600 px
//
//   node tools/media.mjs [site|hero|showcase|gif|stills|og|progress ...]   (default: all)
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// the npm package's ffmpeg, or the machine's own
const ffmpeg = await import('ffmpeg-static').then((m) => m.default, () => 'ffmpeg');
if (spawnSync(ffmpeg, ['-version']).error) { console.error('no ffmpeg: run npm install first'); process.exit(1); }
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'media', 'raw'), SITE = path.join(ROOT, 'site', 'media'), DOCS = path.join(ROOT, 'docs', 'media');
for (const d of [SITE, DOCS, path.join(SITE, 'progress')]) fs.mkdirSync(d, { recursive: true });
const run = (args) => execFileSync(ffmpeg, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
const raw = (n) => path.join(RAW, n + '.mp4');
const mb = (f) => (fs.statSync(f).size / 1e6).toFixed(2) + ' MB';
const want = process.argv.slice(2);
const doing = (k) => !want.length || want.includes(k);

// ------------------------------------------------------------ the cuts (seconds into each raw clip)
// Director clips differ from take to take: look at the raw footage and set these again after filming.
// site clips: [name, [[raw clip, start, duration], ...joined], [poster: raw clip, at]]
const CLIPS = [
  ['crossing', [['crossing', 0.1, 2.5], ['crossing', 4.4, 4.65]], ['crossing', 7.5]],
  ['crashhud', [['crashhud', 0, 9.05]], ['crashhud', 8.75]],
  ['onboard', [['onboard', 0, 8]], ['onboard', 4.1]],
  ['leap', [['jumpcam', 5.3, 1.8], ['leap', 0, 3.6], ['jumpcam', 0, 1.55]], ['jumpcam', 5.6]],
  ['race', [['race', 0, 7.5]], ['race', 3.4]],
  ['forces', [['forces', 0, 8]], ['forces', 1.6]],
  ['kitchen', [['kitchenchase', 0, 9.6]], ['kitchenchase', 7]],
  ['builder', [['builder', 0, 11]], ['builder', 9.5]],
  ['lanes', [['lanes', 0, 8]], ['lanes', 5]],
  ['showroom', [['showroom', 0, 9]], ['showroom', 3.2]],
];
// hero reel: [raw clip, start, duration]
const HERO = [['crossing', 0.15, 2.6], ['crossing', 4.6, 4.3], ['onboard', 0.4, 3.6], ['jumpcam', 5.3, 1.8], ['kitchenchase', 5.3, 4.3], ['leap', 0, 3.6]];
// the shelf film: three scenes, strongest first: [raw clip, start, duration, speed]. The claw holds the car for two
// seconds before it lets go, which is long in slow motion, so that part runs faster
const SHOWCASE = [['showcar', 0.3, 0.9], ['showcar', 1.2, 3.4, 2.4], ['showcar', 4.6, 1.35], ['showcrash', 0.15, 2.75], ['showkitchen', 0, 4.8]];
// README GIFs: [name, raw clip, start, duration, width]
const GIFS = [
  ['hero', 'crossing', 5, 4, 720], ['crash', 'crashhud', 4, 5, 560], ['onboard', 'onboard', 0.4, 4, 560],
  ['jump', 'jumpcam', 5.3, 1.8, 560], ['kitchen', 'kitchenchase', 5.4, 4, 560], ['race', 'race', 1.6, 4, 560], ['builder', 'builder', 0.4, 7, 520],
];
// README stills: [name, raw clip, at]
const STILLS = [['crossing', 'crossing', 7.5], ['leap', 'jumpcam', 5.6], ['race', 'race', 3.4], ['kitchen', 'kitchenchase', 7], ['forces', 'forces', 1.6], ['showroom', 'showroom', 3.2], ['builder', 'builder', 10], ['title', 'title', 2.5]];

if (doing('site')) for (const [n, cuts, [still, at]] of CLIPS) {
  const gone = [...cuts.map((c) => c[0]), still].find((c) => !fs.existsSync(raw(c)));
  if (gone) { console.warn('missing', gone); continue; }
  const out = path.join(SITE, n + '.mp4');
  run([...cuts.flatMap(([c, ss, t]) => ['-ss', String(ss), '-t', String(t), '-i', raw(c)]),
    '-filter_complex', cuts.map((c, i) => `[${i}:v]scale=1280:-2:flags=lanczos,setsar=1,setpts=PTS-STARTPTS[v${i}];`).join('') + cuts.map((c, i) => `[v${i}]`).join('') + `concat=n=${cuts.length}:v=1:a=0[out]`,
    '-map', '[out]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24',
    '-maxrate', '2400k', '-bufsize', '4800k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  run(['-ss', String(at), '-i', raw(still), '-frames:v', '1', '-vf', 'scale=1280:-2:flags=lanczos', '-q:v', '4', path.join(SITE, n + '.jpg')]);
  console.log('site', n, mb(out));
}

if (doing('showcase')) {
  const dir = path.join(ROOT, 'showcase'), out = path.join(dir, 'film.mp4');
  fs.mkdirSync(dir, { recursive: true });
  run([...SHOWCASE.flatMap(([c, ss, t]) => ['-ss', String(ss), '-t', String(t), '-i', raw(c)]),
    '-filter_complex', SHOWCASE.map((c, i) => `[${i}:v]setpts=(PTS-STARTPTS)/${c[3] || 1},fps=30,setsar=1[v${i}];`).join('') + SHOWCASE.map((c, i) => `[v${i}]`).join('') + `concat=n=${SHOWCASE.length}:v=1:a=0[out]`,
    '-map', '[out]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  run(['-ss', String(SHOWCASE[0][1]), '-i', raw(SHOWCASE[0][0]), '-frames:v', '1', '-q:v', '2', path.join(dir, 'poster.jpg')]);
  console.log('showcase', mb(out));
}

if (doing('hero')) {
  const inputs = [], parts = [], fade = 0.45;
  HERO.forEach(([n, ss, t], i) => { inputs.push('-ss', String(ss), '-t', String(t), '-i', raw(n)); parts.push(`[${i}:v]scale=min(1600\\,iw):-2:flags=lanczos,fps=30,settb=AVTB,setpts=PTS-STARTPTS[v${i}]`); });
  let last = 'v0', off = HERO[0][2] - fade;
  for (let i = 1; i < HERO.length; i++) {
    const o = i === HERO.length - 1 ? 'out' : 'x' + i;
    parts.push(`[${last}][v${i}]xfade=transition=fade:duration=${fade}:offset=${off.toFixed(3)}[${o}]`);
    last = o; off += HERO[i][2] - fade;
  }
  const out = path.join(SITE, 'hero.mp4');
  run([...inputs, '-filter_complex', parts.join(';'), '-map', '[out]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-maxrate', '3000k', '-bufsize', '6000k',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  run(['-ss', String(HERO[0][1] + 0.6), '-i', raw(HERO[0][0]), '-frames:v', '1', '-vf', 'scale=min(1600\\,iw):-2:flags=lanczos', '-q:v', '3', path.join(SITE, 'hero.jpg')]);
  console.log('hero', mb(out));
}

if (doing('gif')) for (const [n, src, ss, t, w] of GIFS) {
  if (!fs.existsSync(raw(src))) { console.warn('missing', src); continue; }
  const out = path.join(DOCS, n + '.gif');
  run(['-ss', String(ss), '-t', String(t), '-i', raw(src), '-vf',
    `fps=12,scale=${w}:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle`, out]);
  console.log('gif', n, mb(out));
}

if (doing('stills')) for (const [n, src, at] of STILLS) {
  if (!fs.existsSync(raw(src))) { console.warn('missing', src); continue; }
  run(['-ss', String(at), '-i', raw(src), '-frames:v', '1', '-q:v', '3', path.join(DOCS, 'still-' + n + '.jpg')]);
  console.log('still', n);
}

if (doing('og')) {
  run(['-i', path.join(ROOT, 'docs', 'progress', '31-track-logo.jpg'), '-vf', 'scale=1200:-2:flags=lanczos,crop=1200:630:0:0', '-q:v', '3', path.join(SITE, 'og.jpg')]);
  console.log('og');
}

if (doing('progress')) {
  const dir = path.join(ROOT, 'docs', 'progress');
  for (const f of fs.readdirSync(dir).filter((f) => /^\d\d-.*\.(png|jpg)$/.test(f))) {
    run(['-i', path.join(dir, f), '-vf', 'scale=640:-2:flags=lanczos', '-q:v', '4', path.join(SITE, 'progress', f.slice(0, 2) + '.jpg')]);
  }
  console.log('progress frames');
}
