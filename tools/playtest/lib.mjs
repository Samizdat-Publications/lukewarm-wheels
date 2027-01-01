// lib.mjs - the physics without a browser: src/00 to 49 in Node. ROOT=<another checkout> compares two versions.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
export const ROOT = process.env.ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
globalThis.window = globalThis;
const require = createRequire(import.meta.url);
const man = JSON.parse(readFileSync(path.join(ROOT, 'src/manifest.json'), 'utf8'));
for (const f of man.scripts) if (+path.basename(f).slice(0, 2) < 50) require(path.join(ROOT, f));
export const HW = globalThis.HW;
if (process.env.CFG) Object.assign(HW.config, JSON.parse(process.env.CFG));
export const R = (await import(pathToFileURL(path.join(ROOT, 'tools/vendor/rapier.mjs')).href)).default;
await R.init();
export function makeSim(set, seed, n = 5, extra = {}) {
  HW.config.set = set; HW.config.seed = seed;
  const bus = HW.makeBus();
  const sim = new HW.Sim({ RAPIER: R, bus, catalog: HW.catalog.slice(0, n), ...extra });
  return sim;
}
export function go(sim) { if (sim.race) sim.race.stage(); else sim.lineUpAll(); }
// as the page opens: booster on, as.cars cars dropped one after another
export function goAuto(sim, n) { if (sim.race) { sim.race.stage(); return; } sim.setSwitch(true); const as = sim.layout.set.autoStart || { cars: 3, every: 0.9 }; let k = 0; for (const c of sim.cars.slice(0, n || as.cars)) sim.queue.push({ car: c, at: 0.8 + as.every * k++ }); }
export const ang = (a, b) => { const c = Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w); return 2 * Math.acos(Math.min(1, c)) * 57.29578; };
export const where = (c) => { const t = c.track; if (!t) return '-'; let p = '?'; for (const [id, pr] of Object.entries(t.pieces || {})) if (c.s >= pr.s0 && c.s <= pr.s1) p = id; return t.id + ':' + p + '@' + c.s.toFixed(1); };
export const pct = (a, p) => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
export const SETS = ['crissCross', 'dropJump', 'loopLeap', 'dragStrip', 'kitchenGP'];
