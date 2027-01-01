// node heats.mjs set cars seeds   whole heats, banking at each level 1..3: median score, medals, pots burnt
const { HW, R, goAuto } = await import('./lib.mjs'); const [set, n, N] = [process.argv[2], +process.argv[3], +process.argv[4]]; globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: () => {} };
const med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)]; const out = [];
for (const at of (process.env.AT || '1,2,3').split(',').map(Number)) { const sc = [], bu = [], md = [0, 0, 0, 0];
  for (let sd = 0; sd < N; sd++) { HW.config.set = set; HW.config.seed = 500 + sd; const sim = new HW.Sim({ RAPIER: R, bus: HW.bus, catalog: HW.catalog.slice(0, n) }); HW.heat.init(sim); HW.run.init(sim); goAuto(sim, n); let busts = 0; HW.bus.on('heatBust', () => busts++);
    const f = (s) => { for (let i = 0; i < s * 60; i++) { sim.update(1 / 60); HW.heat.update(1 / 60, sim); HW.run.update(1 / 60); if (HW.run.state === 'run' || HW.run.state === 'running' || HW.run.left > 0) if (HW.heat.level >= at) HW.heat.bank(); if (HW.run.state === 'done') return; } }; f(6); HW.run.start(); f(115); sc.push(HW.run.score); bu.push(HW.run.busts); md[HW.run.medal]++; HW.run.stop(); try { sim.fb.world.free(); } catch (e) {} }
  out.push(`bank@${at} ${med(sc)} (${md.join('/')}) burnt ${med(bu)}`); }
console.log(`${(process.env.TAG || '').padEnd(5)} ${set} ${n} cars | none/bronze/silver/gold |`, out.join(' | '));
