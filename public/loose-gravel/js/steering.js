// How steering feels: from the stick to the front wheels, and how that compares with a real car. The sliders are STEERING in js/vehicles.js, 1 = standard.
// Stick travel (-1 to 1) to steering: a dead zone, then a curve that is gentle in the middle and still reaches full lock.
const CENTRE = .6, stickSteer = x => { const dead = .06 * TUNE.dead, a = Math.abs(x); return a <= dead ? 0 : Math.sign(x) * Math.min(1, (a - dead) / (1 - dead)) ** (1 + CENTRE * TUNE.centre); };
const stickRate = () => 6 * TUNE.hands;                          // full travels per second

// Held on a flat road at a steady speed: how hard does it corner, m/s2? steer: what the car is given, 0 to 1; or a function of time.
function cornerAt(v, kmh, steer, T = 1.3, trace) {
  const c = new Car(flatTrack(), v), V = kmh / 3.6, tel = { force: 0, drag: 0, wheel: V, slip: 0 }, way = []; c.fwd = c.vz = V; let last = 0;
  for (let t = 0; t < T; t += BENCH_DT) {
    c.step(BENCH_DT, { steer: typeof steer === 'function' ? steer(t) : steer, gas: 0, brake: 0, hand: false }, tel); const k = V / Math.max(1, c.speed); c.vx *= k; c.vz *= k;
    way.push(Math.atan2(c.vx, c.vz)); const n = Math.min(12, way.length - 1); if (n) last = wrapAngle(way.at(-1) - way.at(-1 - n)) / n / BENCH_DT * V; trace?.push(last);
  }
  return last;
}
// Both graphs: [game, real] as shares of what the tyres can do. Real: a quarter turn of the steering wheel for a full stick, 15:1 steering, a normal amount
// of understeer (2 degrees per g), hands that take .15 s and a car that takes about as long again to lean into it.
let steerCache = {};
function steerGraphs(v, kmh) {
  const id = JSON.stringify([v.name, kmh, TUNE, v.c]); if (steerCache.id === id) return steerCache;
  const V = kmh / 3.6, L = v.c.a + v.c.b, lim = (REAL[v.name]?.[3] ?? .9) * 9.81, N = 20, real = u => Math.tanh(V * V * u * Math.PI / 2 / 15 / (L + .00356 * V * V) / lim);
  let most = 0; const { calm, steer } = TUNE; try { TUNE.calm = 0; TUNE.steer = 1; for (let i = 2; i <= 14; i++) most = Math.max(most, cornerAt(v, kmh, i / 14)); } finally { TUNE.calm = calm; TUNE.steer = steer; }
  const hold = [], holdReal = []; for (let i = 0; i <= N; i++) { hold.push(Math.max(0, cornerAt(v, kmh, stickSteer(i / N))) / most); holdReal.push(real(i / N)); }
  // A sudden half stick, and what follows in the first second.
  const trace = [], goal = stickSteer(.5), end = hold[N / 2] || 1; cornerAt(v, kmh, t => Math.min(goal, t * stickRate()), 1, trace); let y = 0; const turn = [], turnReal = [];
  trace.forEach((g, i) => { y += (Math.min(1, i * BENCH_DT / .15) - y) * BENCH_DT / .15; if (i % 6 === 0) { turn.push(g / most / end); turnReal.push(y); } });
  return steerCache = { id, hold, holdReal, turn, turnReal, most };
}
