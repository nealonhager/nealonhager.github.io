// Getting a car right: its own setup sliders, and a test bench that measures it (faster than real time, on an endless flat track) next to the real thing.

// What can be set per vehicle: [name in c, label, lowest, highest, step, how to show it, hint]. Changes go straight into v.c; STOCK keeps the figures from js/vehicles.js.
const pc = v => `${Math.round(v * 100)}%`;
const SETUP = [
  ['grip', 'Grip', .4, 2.5, .05, pc, 'Tyre grip on everything'], ['loose', 'Loose grip', .4, 2.2, .05, pc, 'Extra factor off tarmac'],
  ['down', 'Downforce', 0, .006, .0002, v => `${(v * 55.56 ** 2 / 9.81).toFixed(2)} G`, 'Extra weight on the tyres at 200 km/h'], ['tail', 'Loose tail', -.3, .4, .02, v => v.toFixed(2), 'Below 0 the back holds on, above 0 it slides'],
  ['power', 'Power', .4, 5, .1, pc, 'Push from the engine'], ['brake', 'Brakes', .4, 2.5, .05, pc, 'Stopping force'],
  ['drag', 'Air drag', .1, 2, .05, pc, 'Less: higher top speed'], ['steer', 'Steering lock', .5, 1.6, .05, pc, 'How far the wheels turn'], ['heft', 'Turning weight', .5, 2.5, .05, pc, 'More: slower to turn in, slower to spin'],
  ['sag', 'Spring travel', .04, .3, .01, v => `${Math.round(v * 100)} CM`, 'Less is stiffer'], ['damp', 'Rebound damping', .3, 2.5, .05, pc, 'Less floats and hops, more sticks down'],
];
const SETUP_DEFAULT = { grip: 1, loose: 1, down: 0, tail: 0, power: 1, drag: 1, brake: 1, steer: 1, heft: 1, sag: .12, damp: 1 };
const STOCK = new Map(VEHICLES.map(v => [v.name, { ...v.c }]));
const setupGet = (v, k) => v.c[k] ?? SETUP_DEFAULT[k], setupStock = (v, k) => STOCK.get(v.name)[k] ?? SETUP_DEFAULT[k];
// Only what differs from stock, which is what gets saved and copied.
const setupDiff = v => Object.fromEntries(SETUP.map(q => q[0]).filter(k => Math.abs(setupGet(v, k) - setupStock(v, k)) > 1e-6).map(k => [k, setupGet(v, k)]));
function setupPut(v, set) { for (const [k, , lo, hi, step] of SETUP) if (Number.isFinite(set?.[k])) v.c[k] = +clamp(Math.round(set[k] / step) * step, lo, hi).toFixed(4); }
function setupReset(v) { for (const [k] of SETUP) { const s = STOCK.get(v.name)[k]; if (s === undefined) delete v.c[k]; else v.c[k] = s; } }

// Typical road-test figures for a real vehicle of each kind (rounded, from general knowledge, not one exact model):
// 0-100 km/h in s, top speed in km/h, 100-0 km/h in m, cornering in g at 60 and at 200 km/h.
const REAL = {
  'Big Block Coupe': [5.2, 250, 42, .9, .9], 'Blown Hot Rod': [3, 260, 45, .85, .85], 'Mid-engine Exotic': [3.4, 325, 33, 1.05, 1.1], 'Wedge Supercar': [3.2, 325, 32, 1.1, 1.2], 'Grand Tourer': [3.8, 320, 35, 1, 1],
  'Grand Prix Car': [2.5, 340, 18, 1.8, 3.6], 'Rear-engine Classic': [5.5, 260, 38, .95, .95], 'Turbo Coupe': [5, 265, 37, .95, .95], 'Rally Hatch': [4.5, 215, 40, .95, .95], 'Hot Hatch': [7, 225, 38, .9, .9],
  'Rally Saloon': [5.2, 245, 37, .92, .92], 'Rotary Coupe': [6.2, 235, 38, .92, .92], 'Cruiser': [5.5, 175, 45, .75, null], 'Superbike': [3.1, 295, 38, 1.2, 1.2], 'Dirt Bike': [5.5, 125, 45, .8, null],
  'Semi Truck': [60, 105, 65, .35, null], 'Motorised Toilet': [null, 40, null, null, null], 'Diesel Estate': [10.5, 195, 39, .85, null], 'Ford Raptor R': [3.9, 180, 46, .72, null],
};

const flatTrack = (surf = 'tarmac', top = () => 0) => ({ gravity: 9.81, ground: (x, z) => ({ h: top(x, z), surf, road: true }), terrain: top, solidsNear: () => [] });
const BENCH_DT = 1 / 120;
let benchEngine = null;
// The run itself, in small bites (it yields how far along it is) so the game can keep drawing.
function* benchRun(v, surf = 'tarmac') {
  const e = benchEngine ??= (() => { const e = new EngineSound(); e.start(null); return e; })(), idx = FO_ENGINES.findIndex(q => q.name === v.engine), rest = v.c.cg, none = { steer: 0, gas: 0, brake: 0, hand: false }, out = {}; let n = 0;
  const fresh = (w, kmh = 0) => { const c = new Car(w, v); c.fwd = c.vz = kmh / 3.6; return c; }, coast = { force: 0, drag: 0, wheel: 0, slip: 0 };
  const free = (c, i) => { coast.wheel = Math.abs(c.fwd); c.step(BENCH_DT, { ...none, ...i }, coast); };
  // Flat out from standing, until it stops gaining.
  let c = fresh(flatTrack(surf)), t = 0, top = 0, mark = 0; out.to100 = null; e.load(idx, true, v.c.box); e.send({ auto: 1, tc: 1 });
  for (; t < 60; t += BENCH_DT) {
    e.send({ ctl: [1, 0, 0, Math.max(0, c.fwd), c.ext, c.grip, 0] }); e.pump(BENCH_DT); c.step(BENCH_DT, { ...none, gas: 1 }, e.t); top = Math.max(top, c.fwd);
    if (out.to100 === null && c.fwd > 27.78) out.to100 = +t.toFixed(1); if (++n % 480 === 0) { if (t > 8 && top - mark < .25) break; mark = top; } if (n % 12 === 0) yield Math.min(.8, t / 50);
  }
  out.top = Math.round(top * 3.6);
  // Full brakes from 100.
  c = fresh(flatTrack(surf), 100); for (t = 0; c.fwd > .3 && t < 12; t += BENCH_DT) free(c, { brake: 1 }); out.stop = top < 27.78 ? null : +c.z.toFixed(1); yield .84;
  // Steady cornering at a held speed, the steering eased on until it turns no tighter.
  for (const kmh of [60, 200]) {
    if (top * 3.6 < kmh + 5) { out['g' + kmh] = null; continue; } c = fresh(flatTrack(surf), kmh); let best = 0; const way = [];
    for (t = 0; t < 5; t += BENCH_DT) { free(c, { steer: Math.min(1, t / 3) }); const k = kmh / 3.6 / Math.max(1, c.speed); c.vx *= k; c.vz *= k; way.push(Math.atan2(c.vx, c.vz)); if (way.length > 60) best = Math.max(best, Math.abs(wrapAngle(way.at(-1) - way.at(-61))) * 2 * kmh / 3.6 / 9.81); } out['g' + kmh] = +best.toFixed(2); yield .9;
  }
  // Over a 1.55 m crest at 90 km/h, next to a stone sliding over it: how high above the ground does each fly? The springs may add their own travel, no more.
  { const V = 25, hill = (x, z) => 1.55 * Math.exp(-(((z - 60) / 9.5) ** 2)); c = fresh(flatTrack(surf, hill), 90); let fly = 0, stone = 0, y = 0, vy = 0, z = 0;
    for (t = 0; t < 5.6; t += BENCH_DT) { free(c); c.vz = V; if (c.z > 40) fly = Math.max(fly, c.y - rest - hill(0, c.z)); z += V * BENCH_DT; vy -= 9.81 * BENCH_DT; y += vy * BENCH_DT; const h = hill(0, z); if (y <= h) { y = h; vy = Math.max(vy, (hill(0, z + .05) - hill(0, z - .05)) * 10 * V); } else stone = Math.max(stone, y - h); }
    out.fly = +fly.toFixed(2); out.stone = +stone.toFixed(2); } yield .95;
  // Off a 2.5 m kicker at 94 km/h: how far does it bounce back up after landing?
  { const ramp = (x, z) => z > 20 && z < 32.5 ? 2.5 * ((z - 20) / 12.5) ** 2 : 0; c = fresh(flatTrack(surf, ramp), 93.6); let down = false, back = 0; for (t = 0; t < 6; t += BENCH_DT) { free(c); if (c.landed && c.z > 36) down = true; if (down && c.vy > 0) back = Math.max(back, c.y - rest); } out.bounce = +back.toFixed(2); } yield .98;
  // Let go from half a metre up: how long until it sits still?
  c = fresh(flatTrack(surf)); c.y += .5 + c.c.sag; let touch = 0, calm = 0; for (t = 0; t < 4; t += BENCH_DT) { free(c); if (!touch && c.wheels[0].load > 0) touch = t; if (touch && Math.abs(c.y - rest) > .01) calm = t - touch; } out.settle = +calm.toFixed(2);
  return out;
}
function bench(v, surf) { const run = benchRun(v, surf); for (;;) { const r = run.next(); if (r.done) return r.value; } }
// The result as lines: [label, measured, real or null, how to judge it]. Cornering is stronger than real on purpose (LATERAL in js/car.js), so it is not marked.
function benchRows(v, o, mph) {
  const R = REAL[v.name] ?? [], u = x => x === null || x === undefined ? null : Math.round(mph ? x / 1.609 : x);
  return [['0-100 KM/H, S', o.to100, R[0], 'near'], [`TOP SPEED, ${mph ? 'MPH' : 'KM/H'}`, u(o.top), u(R[1]), 'near'], ['100-0 KM/H, M', o.stop, R[2], 'near'], ['CORNERING AT 60, G', o.g60, R[3], ''], ['CORNERING AT 200, G', o.g200, R[4], ''],
    ['FLIGHT OFF A CREST, M', o.fly, o.stone, 'fly'], ['BOUNCE ON LANDING, M', o.bounce, .1, 'less'], ['SETTLES IN, S', o.settle, 1, 'less']];
}
const benchOk = ([, a, b, how], v) => !how || a === null || a === undefined || b === null || b === undefined ? null : how === 'near' ? Math.abs(a - b) <= b * .15 : how === 'fly' ? a <= b + v.c.sag + .12 : a <= b;
