// a robot player: real clock, real key presses and clicks. node play.mjs <set> <seconds> <seed> [mobile]
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { chromium, ROOT } from './setup.mjs';
const [set, secs, seed, mob] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5] === 'mobile'];
const V = process.env.LOOK_VENDOR, TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm' };
let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(mob ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 0.5 } : { viewport: { width: 960, height: 540 }, deviceScaleFactor: 0.4 });
const bad = new Map(), log = []; const note = (m) => { const k = m.slice(0, 260); if (!bad.has(k)) bad.set(k, log.slice(-5).join(' > ')); };
p.on('pageerror', (e) => note('PAGE ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join('|')));
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/Failed to load|GPU stall|GL Driver|AudioContext/.test(m.text())) note(m.type() + ' ' + m.text()); });
await p.route('**/*', async (route) => { const u = new URL(route.request().url()); let f = null;
  if (u.hostname === 'localhost') f = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  else if (!V) return route.continue();
  else if (u.hostname === 'cdn.jsdelivr.net') f = path.join(V, 'node_modules', u.pathname.replace(/^\/npm\//, '').replace(/@\d[^/]*/, ''));
  else if (/fonts\./.test(u.hostname)) { const c = path.join(V, 'fonts', createHash('sha1').update(u.href).digest('hex')); return fs.existsSync(c) ? route.fulfill({ status: 200, contentType: /css2?$/.test(u.pathname) ? 'text/css' : 'font/woff2', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(c) }) : route.abort(); }
  if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); });
await p.addInitScript(() => { try { localStorage.setItem('hw.quality', 'low'); localStorage.setItem('hw.seenTitle', '1'); } catch (e) {} const w = setInterval(() => { if (!(window.HW && HW.render && HW.render.composer && HW.sim)) return; clearInterval(w); const real = HW.render.render.bind(HW.render); let i = 0; HW.render.render = (dt, st) => { if (i++ % 15 === 0) real(dt, st); }; }, 30); });
await p.goto('http://localhost:8765/#s.' + set);
await p.waitForFunction(() => window.HW && HW.sim && HW.cam && HW.cam.controls && document.getElementById('boot').classList.contains('gone'), null, { timeout: 90000 });
const KEYS = ['a', 'a', 'a', ' ', 'b', 'b', 's', 'r', 'f', 'f', 'g', 'c', 'm', 'n', 'v', 'Escape', 'Enter', '1', '2', '3', '4', '5', 'h', 'p', 'd', 't', 'x', 'o', '?', 'Tab', 'ArrowRight', 'ArrowLeft', 'Shift'];
const end = Date.now() + secs * 1000; let n = 0, stuck = {};
while (Date.now() < end) { n++;
  const k = rnd();
  try {
    if (k < 0.5 && !mob) { const key = pick(KEYS); log.push('key ' + key); if (key === 'Shift') { await p.keyboard.down('Shift'); await p.waitForTimeout(500); await p.keyboard.up('Shift'); } else await p.keyboard.press(key); }
    else if (k < 0.85) { const t = await p.evaluate(([q, stay]) => { const e = [...document.querySelectorAll('button,select,summary,input[type=checkbox]')].filter((x) => { const c = x.getBoundingClientRect(); return c.width > 3 && c.height > 3 && c.top >= 0 && c.left >= 0 && c.bottom <= innerHeight && c.right <= innerWidth && !x.disabled && !new RegExp(stay).test((x.id + ' ' + x.className + ' ' + x.textContent + (x.title || '')).toLowerCase()); }); if (!e.length) return null; const x = e[Math.floor(q * e.length)], c = x.getBoundingClientRect(), y = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
        return { x: c.left + c.width / 2, y: c.top + c.height / 2, t: (x.id || x.className || '') + ':' + x.textContent.trim().slice(0, 24), rect: [c.left|0, c.top|0, c.width|0, c.height|0].join(), over: y && !x.contains(y) && !y.contains(x) ? (y.id || y.className || y.tagName) + '' : '' }; }, [rnd(), 'download|share|copy link|full ?screen|new tab' + (process.env.ROAM ? '' : '|title-go|pack|set-pick|featured|builder|^ build|title-')]);
      if (t) { log.push('click ' + t.t); if (t.over) stuck['COVERED ' + t.t + ' by ' + t.over + ' @' + t.rect] = (stuck['COVERED ' + t.t + ' by ' + t.over + ' @' + t.rect] || 0) + 1; if (mob) await p.touchscreen.tap(t.x, t.y); else await p.mouse.click(t.x, t.y); } }
    else if (k < 0.93 && !mob) { log.push('drag'); const x = 300 + rnd() * 300, y = 150 + rnd() * 200; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + rnd() * 300 - 150, y + rnd() * 120 - 60, { steps: 4 }); await p.mouse.up(); await p.mouse.wheel(0, rnd() * 800 - 400); }
    else { log.push('wait'); await p.waitForTimeout(900); }
  } catch (e) { if (!/navigation/.test(e.message)) note('ROBOT ' + e.message.split('\n')[0]); }
  await p.waitForTimeout(25);
  if (n % 5 === 0) { const q = await p.evaluate(() => { const o = []; const s = HW.sim; for (const c of s.cars) for (const v of ['x', 'y', 'z']) if (!Number.isFinite(c.pos[v]) || Math.abs(c.pos[v]) > 2000) o.push('BADPOS ' + c.name + ' ' + c.mode + ' ' + c.pos[v]); const k = HW.cam.camera.position; if (![k.x, k.y, k.z].every(Number.isFinite)) o.push('BADCAM'); if (k.y < 0) o.push('CAM UNDER FLOOR'); return o; }).catch((e) => ['EVAL ' + e.message.split('\n')[0]]); q.filter((m) => !/^EVAL.*(undefined \(reading 'cars'\)|navigation)/.test(m)).forEach(note); } }
const st = await p.evaluate(() => ({ set: HW.sim.layout.id || location.hash, t: +HW.sim.time.toFixed(1), modes: HW.sim.cars.map((c) => c.mode).join(','), cam: HW.cam.mode, paused: HW.main.paused })).catch((e) => e.message);
console.log(`== ${set} seed ${seed}${mob ? ' mobile' : ''}: ${n} actions`, JSON.stringify(st)); for (const [m, w] of bad) console.log('  !', m, '\n      after:', w); for (const [m, c] of Object.entries(stuck)) if (c > 1) console.log('  ~', c + 'x', m);
await b.close();
