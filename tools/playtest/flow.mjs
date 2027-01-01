// plays every mode from start to finish with the clock turned by hand. node flow.mjs <set> <soakSeconds> <seed> [mobile]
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
await p.addInitScript(() => { try { localStorage.setItem('hw.quality', 'low'); localStorage.setItem('hw.seenTitle', '1'); } catch (e) {} 
  window.__raf = requestAnimationFrame.bind(window); });
await p.goto('http://localhost:8765/#s.' + set);
await p.waitForFunction(() => window.HW && HW.sim && HW.cam && HW.cam.controls && document.getElementById('boot').classList.contains('gone'), null, { timeout: 90000 });
const out = await p.evaluate(async ([secs, seed]) => {
  const O = [], say = (m) => O.push(m), fail = (m) => O.push('FAIL ' + m), ok = (c, m) => (c ? say('ok ' + m) : fail(m));
  const sim = HW.sim, M = HW.main; HW.render.render = () => {}; const step0 = M.step; M.step = () => {}; 
  const vis = (e) => e && !e.hidden && e.getBoundingClientRect().width > 2;
  const go = async (s, each) => { let bad = null; for (let i = 0; i < s * 60; i++) { try { step0(1 / 60); } catch (e) { if (!bad) { bad = e; fail('step threw ' + e.message + ' ' + (e.stack || '').split('\n')[1]); } } if (each && each(i) === false) break; if (i % 600 === 599) await new Promise((r) => setTimeout(r, 0)); } };
  const key = (k, o) => document.getElementById('stage').dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o)));
  const ev = {}; for (const t of ['derail', 'runEnd', 'heatBank', 'heatBust', 'raceDone', 'raceChampion', 'raceGo', 'lap', 'jump', 'nearMiss', 'retrieve']) HW.bus.on(t, () => { ev[t] = (ev[t] || 0) + 1; });
  if (HW.title.isOpen) HW.title.close();
  await go(4);
  if (!sim.race) {
    for (let i = 0; i < 3; i++) key('a'); await go(3);
    ok(HW.run.start(), 'heat starts'); let banks = 0;
    await go(110, () => { if (HW.run.state === 'done') return false; if (HW.heat.level >= 2 && HW.heat.bank()) banks++; });
    ok(HW.run.state === 'done', 'heat ends by itself: ' + HW.run.state + ' score ' + HW.run.score + ' banks ' + banks + ' busts ' + HW.run.busts + ' medal ' + HW.run.medal);
    await go(3); const card = [...document.querySelectorAll('#ui *')].filter((e) => /again/i.test(e.textContent) && e.tagName === 'BUTTON' && vis(e)); ok(card.length, 'results card has Again');
    if (card.length) { card[0].click(); await go(1); ok(HW.run.state !== 'done', 'Again restarts: ' + HW.run.state); }
    await go(12); HW.ui.reset(); let back = 0; await go(12, (i) => { if (i > 30 && sim.cars.some((c) => c.mode === 'track')) { back = i / 60; return false; } }); ok(back, 'cars come back after reset in a heat: ' + back.toFixed(1) + ' s'); HW.run.stop(); await go(1);
  } else {
    const R = sim.race; let t = [], wins = {};
    R.auto = true;
    for (let k = 0; k < 8; k++) { const n = R.history.length; const t0 = sim.time; await go(1); if (R.current[1]) HW.uiRace.pick(R.current[1].car); HW.uiRace.armed = true; await go(40, () => R.history.length === n); if (R.history.length === n) { fail('race stuck in ' + R.state + ' after ' + (sim.time - t0).toFixed(1)); break; } const E = R.last.entries; t.push(E.map((r) => (r.time ? r.time.toFixed(2) : r.dnf)).join('/')); const w = E.filter((r) => r.time).sort((a, b) => a.time - b.time)[0]; if (w) wins[w.name] = (wins[w.name] || 0) + 1; }
    say('races ' + t.join(' | ')); say('wins ' + JSON.stringify(wins)); ok(HW.uiRace.tiles.every((x) => /\d/.test(x.el.textContent)), 'tiles filled');
    R.knockout(); HW.uiRace.armed = true; await go(160, () => !(R.tourney && R.tourney.champion)); ok(R.tourney && R.tourney.champion, 'knockout crowns ' + (R.tourney && R.tourney.champion && R.tourney.champion.name)); await go(10);
  }
  // replay
  await go(6); key('r'); await go(1); const was = HW.replay.active; ok(was, 'replay opens'); await go(20); if (HW.replay.active) { key('r'); await go(1); } ok(!HW.replay.active && !M.paused, 'replay closes, world runs: ' + M.paused);
  if (!sim.race) { HW.replay.lastCrash = { t: sim.time, pos: { x: 0, y: 5, z: 0 }, r: 22 }; HW.ui.reset(); await go(4); key('r'); await go(1); ok(HW.replay.active, 'replay opens soon after a reset'); if (HW.replay.active) { key('r'); await go(1); } await go(4); }
  // photo
  key('p'); await go(0.5); key('f'); const T0 = sim.time; await go(1); ok(sim.time === T0, 'photo freeze stops time'); key('Escape'); await go(0.5); if (HW.photo.on) { HW.photo.toggle(false); fail('Esc left photo on'); } await go(0.5); ok(sim.time > T0, 'time runs after photo');
  // showroom mid play
  HW.showroom.open(); const T1 = sim.time; await go(1); HW.showroom.close(); await go(0.5); ok(sim.time > T1 && !M.paused, 'showroom lets go');
  // trophies up, pot burnt
  if (HW.heat && !sim.race) { HW.heat.pot = 900; await go(0.1); HW.trophies.earn && HW.trophies.earn('cheese'); await go(0.2); HW.heat.bust(); await go(0.1); ok(HW.heat.pot < 60 && document.getElementById('heat').classList.contains('burnt'), 'pot burnt, and the card shows it, with a trophy up'); }
  // every camera
  for (const m of ['orbit', 'chase', 'onboard', 'top', 'director']) { HW.ui.setCam(m); await go(3); const c = HW.cam.camera.position; if (![c.x, c.y, c.z].every(Number.isFinite) || c.y < 1) fail('camera ' + m + ' at ' + [c.x, c.y, c.z]); }
  // long soak
  const info = () => { let n = 0; HW.render.scene.traverse(() => n++); return n + ' objects, ' + document.querySelectorAll('*').length + ' nodes'; };
  const a = info(), still = new Map(), stuck = {}, last = new Map(); let jumpMax = 0, jumpWho = '';
  for (let i = 0; i < 5 && !sim.race; i++) { const c = sim.cars[i]; if (c && c.mode === 'parked') HW.ui.addCar(); await go(0.8); } if (!sim.switchOn && !sim.race) sim.setSwitch(true);
  await go(secs, (i) => { if (i % 30) return; for (const c of sim.cars) { const q = [c.pos.x, c.pos.y, c.pos.z]; if (!q.every(Number.isFinite)) fail('NaN ' + c.name); const L = last.get(c); if (L && c.mode !== 'parked' && !c.held && Math.hypot(q[0] - L[0], q[1] - L[1], q[2] - L[2]) < 0.05) { still.set(c, (still.get(c) || 0) + 0.5); if (still.get(c) === 8) stuck[c.mode] = (stuck[c.mode] || 0) + 1; } else still.set(c, 0); last.set(c, q); } if (sim.battery && sim.battery.flat) say('battery flat'); });
  say('soak ' + secs + ' s: still for 8 s ' + JSON.stringify(stuck) + ' | before ' + a + ' | after ' + info()); say('events ' + JSON.stringify(ev)); say('modes ' + sim.cars.map((c) => c.mode).join());
  return O;
}, [secs, seed]).catch((e) => ['FAIL evaluate ' + e.message.split('\n')[0]]);
console.log('== ' + set + (mob ? ' mobile' : '')); for (const l of out) console.log('  ' + l); for (const [m] of bad) console.log('  !', m);
await b.close();
