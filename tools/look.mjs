// tools/look.mjs - one still of the game, headless, from any checkout and without a server.
//
//   node tools/look.mjs out.png [--hash s.crissCross] [--secs 4] [--pos x,y,z --target x,y,z]
//        [--w 1280 --h 720] [--cam director|chase|onboard|top|orbit] [--ui] [--title]
//        [--quality high|medium|low] [--eval "js run in the page before the shot"]
//        [--shots "name:px,py,pz:tx,ty,tz;name2:..."]   several cameras from one boot
//        [--mobile]
//
// Files are served straight from this checkout through Playwright's router (http://localhost:8765
// never has to exist), and three.js / Rapier come from LOOK_VENDOR (a folder holding node_modules)
// when it is set, otherwise from the CDN. requestAnimationFrame is frozen after boot: the sim is
// stepped by hand with rendering off, so ten seconds of play cost a second or two even on a
// software GPU. Page errors and console errors are printed: a clean run prints only the files.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n) => args.includes('--' + n);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const out = args[0] && !args[0].startsWith('--') ? args[0] : 'look.png';
const mobile = flag('mobile');
const W = +opt('w', mobile ? 390 : 1280), H = +opt('h', mobile ? 844 : 720), secs = +opt('secs', 4);
const vec = (s) => s.split(',').map(Number);
const VENDOR = process.env.LOOK_VENDOR || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };

// at most LOOK_SLOTS renders at once on this machine: a software GPU thrashes with more
const slots = +(process.env.LOOK_SLOTS || 4);
let slot = null;
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
while (!slot) {
  for (let k = 0; k < slots && !slot; k++) {
    const f = path.join(os.tmpdir(), 'look-slot-' + k);
    try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); slot = f; }
    catch { try { if (!alive(+fs.readFileSync(f, 'utf8'))) fs.unlinkSync(f); } catch { /* another run took it */ } }
  }
  if (!slot) await new Promise((r) => setTimeout(r, 250));
}
process.on('exit', () => { try { fs.unlinkSync(slot); } catch { /* gone */ } });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
let errors = 0;
page.on('pageerror', (e) => { errors++; console.error('PAGE ERROR', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')); });
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) { errors++; console.error('CONSOLE', m.text().slice(0, 1200)); } });
await page.route('**/*', async (route) => {
  const u = new URL(route.request().url());
  let file = null;
  if (u.hostname === 'localhost') file = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  else if (u.hostname === 'cdn.jsdelivr.net' && VENDOR) file = path.join(VENDOR, 'node_modules', u.pathname.replace(/^\/npm\//, '').replace(/@\d[^/]*/, ''));
  else if (/fonts\.(googleapis|gstatic)/.test(u.hostname)) {
    // web fonts: fetched once with curl (it knows the machine's proxy) and cached beside the vendor libs
    if (!VENDOR) return route.continue();
    const f = path.join(VENDOR, 'fonts', createHash('sha1').update(u.href).digest('hex'));
    if (!fs.existsSync(f)) {
      fs.mkdirSync(path.dirname(f), { recursive: true });
      try { fs.writeFileSync(f, execFileSync('curl', ['-sSfL', '-m', '15', '-A', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36', u.href])); } catch { return route.abort(); }
    }
    return route.fulfill({ status: 200, contentType: /css2?$/.test(u.pathname) ? 'text/css' : 'font/woff2', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
  }
  if (!file) return route.continue();
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: 'not found' });
  return route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
});
await page.addInitScript(({ q, title }) => {
  try { localStorage.setItem('hw.quality', q); if (!title) localStorage.setItem('hw.seenTitle', '1'); } catch (e) { /* blocked */ }
  const raf = window.requestAnimationFrame.bind(window);
  window.__freeze = false;
  window.requestAnimationFrame = (cb) => (window.__freeze ? 0 : raf((t) => { if (!window.__freeze) cb(t); }));
  addEventListener('hw:libs-ready', () => { window.__freeze = true; }, true);
}, { q: opt('quality', 'high'), title: flag('title') });
await page.goto('http://localhost:8765/' + (flag('title') && !opt('hash') ? '' : '#' + opt('hash', 's.crissCross')));
await page.waitForFunction(() => window.HW && HW.sim && HW.cam && HW.cam.controls && document.getElementById('boot').classList.contains('gone'), null, { timeout: 60000 });
const ev = opt('eval');
await page.evaluate(({ secs, cam, title, ev }) => {
  if (!title && HW.title && HW.title.close) { try { HW.title.close(); } catch (e) { /* not open */ } }
  document.getElementById('boot').style.display = 'none';
  const real = HW.render.render; HW.render.render = () => {};
  if (cam) HW.ui.setCam ? HW.ui.setCam(cam) : HW.cam.setMode(cam);
  window.__quiet = (s) => { HW.render.render = () => {}; for (let i = Math.round(s * 60); i > 0; i--) HW.main.step(1 / 60); HW.render.render = real; };
  window.__quiet(secs);
  if (ev) (0, eval)(ev);
}, { secs, cam: opt('cam'), title: flag('title'), ev });
if (!flag('ui') && !flag('title')) await page.addStyleTag({ content: '#ui{display:none!important} #title,.title{display:none!important}' });
const shots = opt('shots') ? opt('shots').split(';').filter(Boolean).map((s) => { const [n, p, t] = s.split(':'); return { file: out.replace(/(\.png|\.jpg)?$/, '-' + n + '.png'), pos: vec(p), target: vec(t) }; })
  : [{ file: out, pos: opt('pos') && vec(opt('pos')), target: opt('target') && vec(opt('target')) }];
for (const s of shots) {
  await page.evaluate(({ pos, target }) => {
    const real = HW.render.render;
    if (pos) {
      // a jump cut: the lens racks to the target at once instead of easing there over half a second
      const t = target || [0, 5, 0];
      window.__look(pos, t);
      HW.render.render = () => {};
      HW.cam.focusDist = Math.hypot(pos[0] - t[0], pos[1] - t[1], pos[2] - t[2]);
      for (let i = 0; i < 40; i++) HW.cam.update(1 / 60, HW.sim);
      HW.render.render = real;
    }
    for (let i = 0; i < 2; i++) HW.main.step(1 / 60);
  }, s);
  fs.mkdirSync(path.dirname(path.resolve(s.file)), { recursive: true });
  await page.screenshot({ path: s.file, timeout: 120000 });
  console.log(s.file);
}
await browser.close();
process.exit(errors ? 2 : 0);
