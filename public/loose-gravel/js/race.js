// Racing against the computer. Every rival is a Car (js/car.js) like yours, on the same tyres, driven with the same three controls: nothing is faked and nobody waits for you.
// Race runs it all without drawing anything, so test/race.mjs can too. RaceView below draws the cars and the words.

// Who is on the grid: team, its colours, and its two drivers. All made up.
const TEAMS_GP = [
  ['Vermilion', { col: [206, 22, 26], c2: [206, 22, 26], c3: [240, 240, 236], helm: [250, 206, 40] }, 'Bellandi', 'Okafor'],
  ['Nordhavn', { col: [30, 170, 160], c2: [28, 30, 36], c3: [190, 196, 202], helm: [240, 240, 240] }, 'Lindqvist', 'Hartog'],
  ['Kestrel', { col: [28, 40, 92], c2: [28, 40, 92], c3: [236, 190, 40], helm: [214, 40, 36] }, 'Van Aalst', 'Moreno'],
  ['Tangelo', { col: [250, 130, 24], c2: [30, 32, 40], c3: [36, 126, 214], helm: [40, 130, 214] }, 'Prescott', 'Nakano'],
  ['Brackley', { col: [20, 92, 66], c2: [20, 92, 66], c3: [206, 224, 60], helm: [206, 224, 60] }, 'Achterberg', 'Whitlock'],
  ['Azur', { col: [36, 112, 214], c2: [244, 150, 190], c3: [240, 240, 236], helm: [244, 150, 190] }, 'Fournier', 'Delacroix'],
  ['Ironbark', { col: [236, 236, 230], c2: [40, 60, 130], c3: [206, 34, 40], helm: [40, 60, 130] }, 'Mackay', 'Silva'],
  ['Halcyon', { col: [96, 190, 236], c2: [236, 236, 230], c3: [24, 44, 90], helm: [24, 44, 90] }, 'Ostrowski', 'Tan'],
  ['Mamba', { col: [30, 32, 36], c2: [70, 210, 60], c3: [70, 210, 60], helm: [70, 210, 60] }, 'Kovacs', 'Bianco'],
  ['Marigold', { col: [240, 200, 40], c2: [28, 28, 32], c3: [28, 28, 32], helm: [230, 60, 50] }, 'Reyes', 'Ferreira'],
];
const LEVELS = [['Rookie', .38], ['Club', .5], ['Pro', .62], ['Champion', .75]], RACE_LAPS = [1, 2, 3, 5, 8, 12, 20], RACE_CARS = ['Grand Prix', 'Same as mine', 'All sorts'], RACE_FROM = ['The back', 'The middle', 'Pole'];
const MIXED = ['Mid-engine Exotic', 'Wedge Supercar', 'Grand Tourer', 'Rear-engine Classic', 'Turbo Coupe', 'Rally Saloon', 'Rotary Coupe', 'Big Block Coupe', 'Blown Hot Rod', 'Superbike'];

// How hard each engine pushes at full throttle, in m/s2 at every 5 m/s from standing, and its air drag: measured from the simulation with PULL=1 node test/race.mjs.
// The rivals use this in place of a whole engine simulation each.
const PULL = {
  'Big Block Coupe': { drag: 0.000410, f: [4.1, 7.6, 7.2, 6.1, 6.1, 4.6, 4.5, 3.5, 3.6, 3, 2.8, 2.8, 2.4, 2.3, 2.3, 1.4] },
  'Blown Hot Rod': { drag: 0.000785, f: [6.3, 14.4, 14.2, 13.4, 13.8, 10.9, 10.4, 10.2, 7.7, 7.5, 7.6, 7.2, 5.6, 5.8, 5.8, 5.6, 5.3, 3.2] },
  'Mid-engine Exotic': { drag: 0.000321, f: [5.4, 10.4, 9, 8, 6.7, 5.8, 5.1, 4.3, 4.1, 3.5, 3.3, 3, 2.7, 2.7, 2.4, 2.3, 2.3, 1.4] },
  'Wedge Supercar': { drag: 0.000347, f: [5.8, 11.5, 10.1, 9.4, 7.1, 5.9, 5.3, 4.8, 4, 3.9, 3.3, 3.1, 3.1, 2.5, 2.6, 2.5, 2.2, 1.3] },
  'Grand Tourer': { drag: 0.000347, f: [5.2, 10.1, 9.7, 9.9, 7.8, 6.8, 6.3, 5, 5, 4, 4.2, 3.3, 3.4, 3.4, 2.6, 2.8, 2.7, 1.6] },
  'Grand Prix Car': { drag: 0.000824, f: [8.9, 19.1, 19.1, 18.1, 14.4, 14.1, 11.8, 10.6, 10.1, 9, 8.4, 7.7, 7.1, 6.9, 6.2, 6.1, 5.7, 3.4] },
  'Rear-engine Classic': { drag: 0.000292, f: [4.5, 7.8, 6.9, 6.6, 5, 4.2, 4, 3.2, 3.1, 2.8, 2.4, 2.3, 2.2, 1.9, 1.9, 1.8, 1.1] },
  'Turbo Coupe': { drag: 0.000468, f: [3.6, 8.8, 9.5, 7.7, 7.5, 5.6, 6.3, 4.6, 5.2, 4.2, 4.1, 4.2, 3.6, 3.5, 3.4, 3.2, 3.1, 1.9] },
  'Rally Hatch': { drag: 0.001248, f: [4.4, 9.8, 10.1, 9.4, 8.6, 7.8, 7.1, 6.2, 5.9, 5.2, 4.9, 4.6, 4.3, 2.6] },
  'Hot Hatch': { drag: 0.000409, f: [4.1, 6.7, 5.4, 4.1, 3.4, 3.1, 2.5, 2.2, 2, 1.9, 1.6, 1.6, 1.5, 0.9] },
  'Rally Saloon': { drag: 0.000541, f: [3.8, 8.9, 8.9, 6.2, 5.1, 5.2, 3.9, 4.3, 3.2, 3.4, 3, 2.7, 2.8, 2.6, 1.6] },
  'Rotary Coupe': { drag: 0.000447, f: [3.4, 6, 5.1, 5, 3.7, 3.5, 2.8, 2.9, 2.1, 2.2, 2.1, 1.6, 1.7, 1.0] },
  'Cruiser': { drag: 0.001570, f: [3.7, 7.1, 7.9, 5.9, 5.3, 4.6, 4.1, 4, 3.4, 3.4, 2.0] },
  'Superbike': { drag: 0.000765, f: [5.7, 11.3, 11.3, 9.7, 8.7, 7.8, 7, 6.7, 5.6, 5.2, 4.9, 4.4, 4.2, 4.1, 3.7, 3.6, 3.3, 2.0] },
  'Dirt Bike': { drag: 0.004130, f: [1, 2.3, 1, 1.4, 1, 0.8, 0.8, 0.6, 0.4] },
  'Semi Truck': { drag: 0.001412, f: [1.9, 1.6, 1.5, 1.4, 1.1, 1, 0.6] },
  'Motorised Toilet': { drag: 0.123290, f: [1.6, 3, 3.6, 2.2] },
  'Diesel Estate': { drag: 0.000308, f: [2.5, 5.6, 4, 3.1, 2.6, 2, 1.9, 1.6, 1.4, 1.4, 1.2, 1.1, 0.7] },
  'Ford Raptor R': { drag: 0.000785, f: [6.5, 10.4, 12.2, 10.9, 12.1, 10.5, 11.1, 9, 9.3, 7.7, 8.2, 4.9] },
};
const pullAt = (name, v) => { const p = PULL[name] ?? PULL['Grand Prix Car'], q = clamp(v / 5, 0, p.f.length - 1.001), i = q | 0; return lerp(p.f[i], p.f[i + 1], q - i); };

// A way round the track from how far left of the middle it runs at every sample: where that is, which way it points, how sharply it bends and how long each piece is.
function lineOf(r, o) {
  const n = r.n, w = i => (i % n + n) % n, x = Array.from(o, (q, i) => r.x[i] + r.tz[i] * q), z = Array.from(o, (q, i) => r.z[i] - r.tx[i] * q), ds = x.map((_, i) => Math.hypot(x[w(i + 1)] - x[i], z[w(i + 1)] - z[i]));
  const k = x.map((_, i) => { const a = w(i - 2), b = w(i + 2), p = Math.atan2(x[i] - x[a], z[i] - z[a]), q = Math.atan2(x[b] - x[i], z[b] - z[i]); return wrapAngle(q - p) / (Math.hypot(x[b] - x[a], z[b] - z[a]) / 2); });
  return { o, x, z, k, ds, h: x.map((_, i) => Math.atan2(x[w(i + 1)] - x[w(i - 1)], z[w(i + 1)] - z[w(i - 1)])) };
}
// The quickest way round: starts in the middle of the road and pulls itself as straight as the edges allow, first in long strides and then in short ones.
function racingLine(r, margin) {
  const o = new Float64Array(r.n); for (const [h, times] of [[24, 60], [12, 90], [6, 160], [3, 260], [1, 260]]) straighten(r, o, margin - r.half, r.half - margin, h, times);
  return lineOf(r, o);
}
// Between a and b metres left of the middle.
function straighten(r, o, a0, b0, h, times) {
  const n = r.n, X = i => r.x[i] + r.tz[i] * o[i], Z = i => r.z[i] - r.tx[i] * o[i], w = i => (i % n + n) % n;
  for (let t = 0; t < times; t++) for (let i = 0; i < n; i++) {
    const a = w(i - 2 * h), b = w(i - h), c = w(i + h), d = w(i + 2 * h), x = (4 * (X(b) + X(c)) - X(a) - X(d)) / 6, z = (4 * (Z(b) + Z(c)) - Z(a) - Z(d)) / 6;
    o[i] = clamp(o[i] + .8 * ((x - X(i)) * r.tz[i] - (z - Z(i)) * r.tx[i]), a0, b0);
  }
}
// What the tyres, brakes and engine of a vehicle can do at every sample of a road: the sums of js/car.js, worked out beforehand. skill: the share of the grip somebody dares to use.
// Braking and turning share the tyres the way they do there: the brakes can stay on, easing off, well into a bend.
const tailOf = car => clamp(1 - (TUNE.slide - 1) * .22 - (car.tail || 0), .3, 1.4), FORE = LATERAL * 1.2, backOf = car => LATERAL * 1.16 * tailOf(car), gripOf = (car, s, wet) => s.mu * wet * car.grip * TUNE.grip * (s.hard ? 1 : car.loose * TUNE.loose), brakesOf = (car, mu) => Math.min(13, mu * 10.5) * TUNE.brake * (car.brake || 1) * .8;
function limitsOn(r, car, name, skill, wet = 1) {
  const n = r.n, G = 9.81 * TUNE.gravity, w = i => (i % n + n) % n, P = PULL[name] ?? PULL['Grand Prix Car'], air = P.drag * (car.drag ?? 1), fore = FORE, back = backOf(car), side = Math.min(fore, back), top = car.vmax ? car.vmax / 3.6 - .3 : 110, power = TUNE.power * (car.power || 1);
  // How the road bends upwards or falls away, and how steep it is.
  r.ups ??= r.y.map((y, i) => [clamp((r.y[w(i - 3)] + r.y[w(i + 3)] - 2 * y) / (9 * r.step * r.step), -.01, .01), (r.y[w(i + 1)] - r.y[w(i - 1)]) / (2 * r.step)]);
  const mu = Float64Array.from(r.surf, s => gripOf(car, SURF[s], wet)), roll = Float64Array.from(r.surf, (s, i) => SURF[s].drag + r.ups[i][1] * G), lift = Float64Array.from(r.ups, ([dip]) => (car.down || 0) + dip * (dip > 0 ? .5 : 1)), h = Math.min(car.cg, .7) * .55, up = h / car.b, off = h / car.a, long = car.a + car.b, dare = Math.min(1, .35 + .65 * skill);
  let load = 0, lat = 0, slow = 0, m = 0; const feel = (u, i, k) => { m = mu[i]; load = Math.max(.2 * G, G + lift[i] * u * u); lat = u * u * k; slow = roll[i] + air * u * u + lat * .28 * Math.min(.3, k * long + .08 * lat / (m * side * load)); };      // turned wheels hold a car back too
  const left = (grip, on) => { const q = lat / (m * grip * skill * Math.max(.1 * G, on)); return Math.sqrt(Math.max(.0004, 1 - q * q)); };
  return {
    // The fastest it gets round a bend of this curvature.
    bend(i, k) { const a = mu[i] * side * skill, need = k - a * lift[i]; return Math.min(top, need > 1e-6 ? Math.sqrt(Math.max(a * G / need, a * .2 * G / k)) : 110, lift[i] < 0 ? Math.sqrt(3 * G / -lift[i]) : 110); },
    // Braking throws the weight forwards, so the back lets go first; pulling away does the opposite. Both in m/s2, with drag and slope.
    stop(u, i, k) { feel(u, i, k); const all = brakesOf(car, m) * load / G; let b = dare; if (lat > .5) for (let t = 0; t < 4; t++) b = (b + Math.min(dare, left(fore, load + b * all * up) / .5, left(back, load - b * all * off) / .42)) / 2; return b * all + slow; },
    go(u, i, k) { feel(u, i, k); const can = Math.min(pullAt(name, u) * power, m * load * 1.3); let x = can; if (lat > .5) for (let t = 0; t < 4; t++) x = (x + Math.min(can, m * load * Math.min(left(back, load + x * off) / .72, left(fore, load - x * up) / .4))) / 2; return x - slow; },
  };
}
// How much a line asks of the tyres at a sample: how sharply it bends, and a bit more where that changes quickly, for a car takes a moment to follow.
const needAt = (k, i, n) => Math.abs(k[i]) + .2 * Math.abs(k[i + 2 < n ? i + 2 : i + 2 - n] - k[i > 1 ? i - 2 : i - 2 + n]);
// How fast a vehicle can be everywhere on a line: what the bends allow, then no faster than it can brake for the next one (that much is v.top) or accelerate out of the last.
function paceOn(r, line, car, name, skill, wet = 1) {
  const n = r.n, C = limitsOn(r, car, name, skill, wet), k = line.k.map((_, i) => needAt(line.k, i, n)), v = Float64Array.from(k, (q, i) => C.bend(i, q)), G = 9.81 * TUNE.gravity;
  // Nobody can steer in the air: over a crest only so fast that the car comes down where the line still is.
  const strays = (i, u) => { let y = r.y[i], up = u * r.ups[i][1], off = 0; for (let q = 0, j = i; q < 60; q++) { const t = line.ds[j] / u; y += up * t - G * t * t / 2; up -= G * t; off += Math.sin(wrapAngle(line.h[j] - line.h[i])) * line.ds[j]; j = (j + 1) % n; if (y <= r.y[j] + .05) return false; if (Math.abs(off) > .9) return true; } return true; };
  for (let i = 0; i < n; i++) if (v[i] * v[i] * -r.ups[i][0] > .8 * G) for (let q = 0; q < 14 && strays(i, v[i]); q++) v[i] *= .94;
  for (let q = 2 * n; q-- > 0;) { const i = q % n, u = v[(i + 1) % n]; if (v[i] > u) v[i] = Math.min(v[i], Math.sqrt(Math.max(4, u * u + 2 * line.ds[i] * C.stop(u, i, k[i])))); }
  v.top = v.slice();
  for (let q = 0; q < 2 * n; q++) { const i = q % n, j = (i + 1) % n, u = v[i], s = Math.sqrt(Math.max(4, u * u + 2 * line.ds[i] * C.go(u, i, k[i]))); if (s < v[j]) v[j] = s; }
  return v;
}
// The shortest way is not the quickest: this pushes the line a little to either side, one stretch after another, and keeps whatever saves time over the lap for this car.
// Only the part of the lap that changes is timed again: back to where the braking begins, and on to where the speed is the same as before.
function quicken(r, line, [a0, b0], car, name, rounds = 3) {
  const n = r.n, w = i => (i % n + n) % n, C = limitsOn(r, car, name, .9), { o, x, z, k, ds } = line, v = paceOn(r, line, car, name, .9), top = v.top, log = [], keep = (A, i, q) => { log.push(A, i, A[i]); A[i] = q; };
  const reach = [36, 18, 9], size = reach.map(W => new Float64Array(Math.ceil(n / (W >> 1))).fill(.6));
  const attempt = (c, W, d) => {
    log.length = 0; let moved = false; for (let j = 1 - W; j < W; j++) { const i = w(c + j), q = clamp(o[i] + d * (.5 + .5 * Math.cos(Math.PI * j / W)), a0, b0); if (q !== o[i]) { moved = true; keep(o, i, q); keep(x, i, r.x[i] + r.tz[i] * q); keep(z, i, r.z[i] - r.tx[i] * q); } } if (!moved) return false;
    const a = c - W - 2, b = c + W + 2, was = []; for (let q = a; q <= b; q++) { const i = w(q), e = w(q + 1); was.push(ds[i]); keep(ds, i, Math.hypot(x[e] - x[i], z[e] - z[i])); }
    for (let q = a; q <= b; q++) { const i = w(q), e = w(q - 2), f = w(q + 2), X = x[i] - x[e], Z = z[i] - z[e], U = x[f] - x[i], V = z[f] - z[i]; keep(k, i, Math.atan2(U * Z - V * X, U * X + V * Z) / (Math.hypot(x[f] - x[e], z[f] - z[e]) / 2)); }
    let from = b + 2; for (let q = b + 2; q > b - n + 8; q--) { const i = w(q), u = top[w(q + 1)], K = needAt(k, i, n); let s = C.bend(i, K); if (s > u) s = Math.min(s, Math.sqrt(Math.max(4, u * u + 2 * ds[i] * C.stop(u, i, K)))); if (q < a - 2 && Math.abs(s - top[i]) < 1e-4) break; keep(top, i, s); from = q; }
    let gain = 0, u = v[w(from - 1)], u0 = u; for (let q = from - 1; q < from + n - 8; q++) { const i = w(q), j = w(q + 1), s = Math.min(top[j], Math.sqrt(Math.max(4, u * u + 2 * ds[i] * C.go(u, i, needAt(k, i, n))))), s0 = v[j]; gain += 2 * (q >= a && q <= b ? was[q - a] : ds[i]) / (u0 + s0) - 2 * ds[i] / (u + s); if (q > b + 2 && Math.abs(s - s0) < 1e-3) break; keep(v, j, s); u = s; u0 = s0; }
    if (gain > 2e-5) return true; for (let i = log.length; i;) { i -= 3; log[i][log[i + 1]] = log[i + 2]; } return false;
  };
  for (let t = 0; t < rounds; t++) reach.forEach((W, g) => { for (let q = 0; q < size[g].length; q++) { const s = size[g][q]; if (s < .02) continue; size[g][q] = attempt(q * (W >> 1), W, s) || attempt(q * (W >> 1), W, -s) ? s * 1.5 : s * .4; } });
  // Take out the last little kinks: they save time on paper, but no car can follow them.
  straighten(r, o, a0, b0, 1, 10);
  return lineOf(r, o);
}

// For every sample: how far off the next bend is, in samples (0: in it), and which way it goes, 1 left.
function bendsOf(r, line) {
  const n = r.n, off = new Int16Array(n), way = new Int8Array(n); let d = 999, s = 0;
  for (let q = 2 * n; q-- > 0;) { const i = q % n, k = line.k[i]; if (Math.abs(k) > .005) { d = 0; s = Math.sign(k); } else d = Math.min(999, d + 1); off[i] = d; way[i] = s; }
  return { off, way };
}

const LIGHTS = 5;                                             // red lights, one a second; then a moment nobody can predict
class Race {
  // stage: where the start line is. car: yours. cars: one of RACE_CARS. from: one of RACE_FROM.
  constructor(w, stage, car, { laps = 3, rivals = 11, level = 1, cars = 0, from = 0, vehicle, seed = Math.random() * 1e6 | 0 } = {}) {
    const r = this.road = stage.road, R = rng(seed); Object.assign(this, { w, start: stage.start, laps, level, t: 0, n: 0, over: false, first: null, count: 0, R }); 
    const [, skill] = LEVELS[level], mine = [rivals, rivals >> 1, 0][from], pool = TEAMS_GP.flatMap(([team, skin, ...who]) => who.map(name => ({ team, skin, name }))); for (let i = pool.length; i-- > 1;) { const j = R() * (i + 1) | 0;[pool[i], pool[j]] = [pool[j], pool[i]]; }
    const kin = cars === 2 ? (w.map.mountain ? MIXED_DIRT : MIXED).map(n => VEHICLES.find(v => v.name === n)) : [vehicle], guide = cars === 2 ? VEHICLES.find(v => v.name === 'Turbo Coupe') : vehicle;
    // One line for everybody, the quickest for the cars on the grid, and one on either side of the road that leaves room for somebody else: lanes[0] keeps right, lanes[1] left. lanes[2] is the middle of the road, for how fast it goes round when neither can be had.
    const edge = r.half - Math.max(1.4, guide.c.w + .4), first = () => r.straight ??= racingLine(r, r.half - edge).o, [line, ...lanes] = (r.lines ??= {})[guide.name] ??= [[-edge, edge, 3], [-edge, edge * .2, 2], [-edge * .2, edge, 2]].map(([a, b, rounds], k, all) => { const o = first().map(q => clamp(q, a, b)); if (k) { straighten(r, o, a, b, 3, 60); straighten(r, o, a, b, 1, 40); } return quicken(r, lineOf(r, o), [a, b], guide.c, guide.name, rounds); });
    Object.assign(this, { line, lanes: [...lanes, r.middle ??= lineOf(r, new Float64Array(r.n))], edge }); r.line = line; this.paces = new Map(); this.bends = line.bends ??= bendsOf(r, line);
    this.all = Array.from({ length: rivals + 1 }, (_, q) => {
      const me = q === mine, g = gridSlot(r, this.start, q), p = me ? { team: 'You', name: 'You', skin: null } : pool.pop(), v = me ? vehicle : kin[q % kin.length], e = { ...p, me, make: v, slot: g, prog: -g.back / r.step, i: g.i, off: g.off, lap: 1, laps: [], best: null, lapAt: 0, time: null, out: 0, ghost: 0, shift: 0, side: 0, sideT: 0, inp: { steer: 0, gas: 0, brake: 0, hand: false }, spill: 0, lost: false, back: 0, wander: R() * 99, seed: R() * 997 | 0, id: 1000 + q, tow: 1, temper: 1 };
      this.tune(e, me ? skill : clamp(skill * (1.018 - .036 * q / Math.max(1, rivals)) + (R() - .5) * .012, .2, .95)); e.react = .16 + (3 - level) * .03 + R() * (.4 - level * .08);
      e.car = me ? car : new Car(w, v); if (!me) e.car.reset(g.x, g.z, g.yaw); e.was = null; e.kind = RACE_SOUND[v.shape] ?? 'racer'; e.vx = e.vz = e.v = e.acc = 0; return e;
    });
    this.me = this.all[mine]; this.grid = this.all.slice(); this.order = this.all.slice(); this.mine = mine + 1;
  }
  // How well somebody drives: their pace on the line and in the lanes beside it. Worked out again when the road gets wetter or drier. On dirt grip counts for less of a lap, so everybody uses a bit more of it.
  tune(e, skill = e.skill, wet = this.wet()) {
    const v = e.make, loose = !SURF[this.road.surf[this.start]].hard, s = +(loose ? lerp(skill, 1, .2) : skill).toFixed(2), id = v.name + s + '/' + wet; e.skill = skill; e.wet = wet; if (this.paces.size > 160) this.paces.clear();
    if (!this.paces.has(id)) this.paces.set(id, [this.line, ...this.lanes].map(l => paceOn(this.road, l, v.c, v.name, s, wet))); [e.pace, ...e.beside] = this.paces.get(id);
  }
  wet() { return Math.round((this.w.wx?.grip(SURF[this.road.surf[this.start]]) ?? 1) * 40) / 40; }
  get slot() { return this.me.slot; }
  // How far along and beside the road somebody is. A jump to another part of the track does not count: that is a short cut.
  follow(e) {
    const r = this.road, c = e.car, jump = q => { const d = q.i - e.i; return d > r.n / 2 ? d - r.n : d < -r.n / 2 ? d + r.n : d; }; let q = this.w.roadAt(c.x, c.z, 48), d = q && q.road === r ? jump(q) : 1e9;
    if (Math.abs(d) * r.step > 130) {                          // where the track crosses itself, the nearest road is not always the one we are on
      let b = -1, far = (r.half + 6) ** 2; for (let k = -4; k < 12; k++) { const i = r.wrap(e.i + k), l = (r.x[i] - c.x) ** 2 + (r.z[i] - c.z) ** 2; if (l < far) { far = l; b = i; } } if (b < 0) { e.lost = true; return; }
      const dx = c.x - r.x[b], dz = c.z - r.z[b]; q = { i: b, s: dx * r.tx[b] + dz * r.tz[b], off: dx * r.tz[b] - dz * r.tx[b] }; d = jump(q);
    } e.lost = false; e.i = q.i; e.whole = (e.whole ?? Math.round(e.prog)) + d; e.prog = e.whole + clamp(q.s / r.step, -.5, .5); e.off = q.off;
  }
  // One step of the clock, after your own car has moved. go: the lights are out.
  step(dt, go) {
    if (go) this.t += dt; this.n++;
    for (const e of this.all) {
      const c = e.car; this.follow(e); e.ghost = Math.max(0, e.ghost - dt); if ((this.n + e.id) % 4 === 0) this.slipstream(e, dt * 4);
      if (!e.me) {
        if (!go || this.t < e.react) e.inp = { steer: 0, gas: 0, brake: 1, hand: true }; else if ((this.n + e.id) % 4 === 0) e.inp = this.drive(e, dt * 4);
        e.was = { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch, roll: c.roll }; const v = Math.max(0, c.fwd), P = PULL[e.make.name] ?? PULL['Grand Prix Car']; c.tow = e.tow;
        c.step(dt, e.inp, { force: e.inp.gas > .02 ? e.inp.gas * pullAt(e.make.name, v) : -Math.min(1.6, v * .05), drag: P.drag, wheel: v, slip: 0 }); if (c.felled) c.felled.length = 0; c.landed = 0; this.rescue(e, dt, go);
      }
      // What js/life.js wants to know to make its engine heard.
      e.x = c.x; e.y = c.y - c.c.cg; e.z = c.z; e.vx = c.vx; e.vz = c.vz; const was = e.v; e.v = Math.abs(c.fwd); e.acc += ((e.v - was) / dt - e.acc) * .15; e.brake = e.inp.brake > .1;
      if (go && !e.time) this.laps_(e);
    }
    for (let i = 0; i < this.all.length; i++) for (let j = i + 1, a = this.all[i].car; j < this.all.length; j++) { const b = this.all[j].car; if (Math.abs(a.x - b.x) < 9 && Math.abs(a.z - b.z) < 9) this.touch(this.all[i], this.all[j]); }
    if (this.n % 12 === 0) this.rank(); for (const e of this.all) if (!e.me) { e.hit = Math.max((e.hit || 0) * .97, e.car.hit); e.car.hit = 0; }
  }
  laps_(e) {
    if (e.prog < e.lap * this.road.n) return; const l = this.t - e.lapAt; e.laps.push(l); e.last = l; e.fresh = 4; e.lapAt = this.t; if (!e.best || l < e.best) e.best = l; if (!this.quick || l < this.quick.t) this.quick = { t: l, e };
    if (e.lap >= this.laps || this.first) { e.time = this.t; e.place = ++this.count; this.first ??= e; if (e.me) this.over = true; } else e.lap++;      // once somebody has won, everybody stops at the line
    this.rank();
  }
  rank() { this.order.sort((a, b) => (a.time ? a.place : 1e9) - (b.time ? b.place : 1e9) || b.prog - a.prog); this.order.forEach((e, i) => { e.pos = i + 1; }); }
  // Metres from one car to another along the track, the short way round.
  gap(a, b) { const n = this.road.n; let d = (b.prog - a.prog) % n; if (d > n / 2) d -= n; else if (d < -n / 2) d += n; return d * this.road.step; }
  // Behind another car there is less air to push. Worth a few km/h, which is what overtaking is made of.
  slipstream(e, dt) { let t = 1; if (e.car.speed > 25) for (const o of this.all) { if (o === e) continue; const d = this.gap(e, o); if (d > 3 && d < 50 && Math.abs(o.off - e.off) < 2.2) t = Math.min(t, .66 + .34 * smooth(12, 50, d)); } e.tow += (t - e.tow) * damp(3, dt); }

  // ---- how a rival drives --------------------------------------------------------------
  // First the head: which part of the road to be on, and whether somebody is in the way. want: metres left of the middle, or null for the racing line.
  drive(e, dt) {
    const r = this.road, L = this.line, n = r.n, c = e.car, v = Math.max(0, c.fwd), M = Math.max(.3, r.half - c.c.w - .35), at = e.i, soon = L.o[r.wrap(at + Math.round(v * .45 / r.step))], lane = e.lane ?? e.off, craft = smooth(.3, .85, e.skill), bend = this.bends.off[at] * r.step, inside = this.bends.way[at], quick = 1.4 + Math.min(4.4, v * .075);
    if (this.fresh !== this.n && Math.abs(this.wet() - e.wet) > .03) { this.fresh = this.n; this.tune(e); }
    let lo = -M, hi = M, loV = 0, hiV = 0, block = null, chase = null, want = null, cap = 1e9, ahead = 0, beside = false; e.sideT -= dt; const hard = brakesOf(c.c, gripOf(c.c, SURF[r.surf[at]], e.wet)) * .55, drift = o => o.car.vx * r.tz[o.i] - o.car.vz * r.tx[o.i], mine = drift(e); const near = [];
    for (const o of this.all) {
      if (o === e || o.ghost > 0 && o.car.speed > 5) continue; const d = this.gap(e, o), long = c.c.len + o.car.c.len; const vo = o.car.vx * r.tx[o.i] + o.car.vz * r.tz[o.i], shut = v - vo; if (d < -60 || d > 80 + Math.max(0, shut) ** 2 / 2 / hard) continue; const wide = c.c.w + o.car.c.w;
      if (d < -long - 2) { if (!chase || d > chase.d) chase = { o, d, shut }; continue; }
      if (d < long + .6) {                                     // next to us: leave a car's width, where that car will be in a moment
        beside = true; const room = wide + clamp((2 * M - wide) * .2, .3, 1) + (o.me ? .15 : 0), p = o.off + clamp(drift(o) * .25, -1, 1); if (o.off > e.off) { if (p - room < hi) { hi = p - room; hiV = drift(o) * .6; } } else if (p + room > lo) { lo = p + room; loV = drift(o) * .6; }
        if (d > 0 && (Math.abs(o.off - e.off) < wide * .8 || d > long * .55 && bend < v * 1.2 && shut < 3)) { cap = Math.min(cap, vo - .8); ahead = Math.min(ahead, o.acc || 0); } continue;      // half a car behind at the bend: that one is lost, tuck in
      }
      const b = { o, d, free: d - long - (o.me ? .5 : 0), vo, shut, wide }; near.push(b); if (b.free < 7 + Math.max(0, shut) * 2 + v * .12 + Math.max(0, shut) ** 2 / 2 / hard && (!block || d < block.d)) block = b;
    }
    // Whoever is in our path, or will be by the time the line swings over to their side: always be able to slow down in time.
    for (const b of near) if (b.shut > 1 && b.o !== e.going && Math.min(Math.abs(b.o.off - e.off), Math.abs(b.o.off - clamp(L.o[b.o.i], Math.min(lo, hi), hi))) < b.wide + .2) { const q = b.vo + Math.sqrt(2 * hard * Math.max(0, b.free - 1.5) + 4); if (q < cap) { cap = q; ahead = Math.min(0, b.o.acc || 0); } }
    if (block) {
      const { o, free, vo, shut, wide } = block, room = wide + (o.me ? .9 : .7), faster = shut > .4 || v < 12 || vo < e.pace[at] * .9, apart = Math.abs(e.off - o.off), late = free < 4.5 + Math.max(0, shut) * 1.1 + v * .05;
      // Which side? Whichever is nearer, free of others, and on the inside of the next bend: that is where a pass is finished on the brakes.
      const cost = s => { const q = o.off + s * room; if (Math.abs(q) > M + .15 || q > hi || q < lo) return 99; let k = Math.abs(q - lane) * .7 + Math.abs(q - soon) * .4; for (const b of near) if (b.o !== o && b.free < 28 && Math.abs(b.o.off - q) < b.wide + .3) k += 4; if (bend < v * 4) k -= s * inside * 2.2 * craft; return k; };
      if (e.who !== o) e.going = null; if (e.sideT <= 0 || e.who !== o || e.side && cost(e.side) > 50) { const l = cost(1), q = cost(-1); e.side = Math.min(l, q) > 7 ? 0 : l < q ? 1 : -1; e.sideT = 1.6; e.who = o; }
      if (e.side && faster && late) e.going = o; else if (!e.side || e.sideT <= .1) e.going = null; const go = e.side && (e.going === o || apart > wide); if (go) { const q = clamp(o.off + e.side * room, -M, M); if (e.side > 0) { if (q > lo) { lo = q; loV = 0; } } else if (q < hi) { hi = q; hiV = 0; } }
      // Still behind it: close up, but do not run into it. Pulling out in time counts as not being behind it.
      const out = go && Math.sign(e.off - o.off) === e.side && (wide + .3 - apart) / Math.max(.4, (mine - drift(o)) * e.side) < free / Math.max(.5, shut) * .7, space = free - 1.1 - v * .02; if (apart < wide + .3 && !out) ahead = Math.min(ahead, o.acc || 0), cap = Math.min(cap, Math.max(vo < 4 ? 3.5 : 0, vo + (space > 1 ? Math.sqrt(2 * Math.min(4.5, hard) * space) - 1.5 : space * 1.5)));
      else if (apart < wide + .3) cap = Math.min(cap, vo + Math.sqrt(2 * hard * Math.max(0, space) + 9));
    } else if (bend > 90 && v > 30) {                                                      // a long straight: sit in the wake of whoever is ahead
      const b = near.reduce((a, b) => !a || b.d < a.d ? b : a, null); if (b && b.d < 48 && b.shut > -4 && Math.abs(b.o.off - soon) > 1.4) want = b.o.off - Math.sign(b.o.off - soon) * 1.1;
    }
    // Somebody close behind on the way to a bend: one move to the inside, early, and then stay there.
    if (bend > 0 && !e.guarded && !block && want === null && chase && -chase.d < 16 && (chase.shut < -.5 || -chase.d < 10) && bend < v * 4.5 && bend > v * 1.6 && craft > .25 && Math.abs(L.k[at]) < .003) { e.guarded = true; e.guard = this.R() < .25 + craft * .6 ? clamp(soon + inside * 9, -M * .45, M * .45) : null; }
    if (bend === 0) { e.guarded = false; e.guard = null; } if (e.guard != null && want === null) want = e.guard;
    // Nobody is perfect: now and then a bend goes a bit wide. The better they are, the rarer it is.
    if (bend > 0) e.bent = false; else if (!e.bent) { e.bent = true; e.miss = this.R() < .1 * (1 - craft) + .004 ? 1.6 : 0; } e.miss = Math.max(0, (e.miss || 0) - dt); if (e.miss && want === null) want = soon - inside * .9;
    if (this.t < 5 && v < 32) want ??= lane;                                                 // nobody dives for the line off the grid
    // Leave room for whoever is next to us, now and where the line is about to go.
    if (lo > hi) lo = hi = (lo + hi) / 2; lo = clamp(lo, -M, M); hi = clamp(hi, -M, M); if (want !== null) lo = hi = clamp(want, lo, hi);
    const mood = 1 + .02 * (1.05 - e.skill) * Math.sin(e.prog * r.step / 310 + e.wander); return this.pedals(e, dt, [lo, hi, loV, hiV], cap, mood * (e.miss ? .95 : 1) * (e.time ? .72 : 1), beside ? Math.min(quick, 2.6) : quick, ahead);
  }
  // Then hands and feet: round the track on the line, or as near it as the room allows, as fast as the pace allows and no faster than cap.
  // room: how far right and left there is space, in metres left of the middle, and how fast those limits move. quick: how fast to change lanes, in m/s. ahead: how hard the car in front slows down.
  pedals(e, dt, [lo, hi, loV, hiV], cap = 1e9, mood = 1, quick = 3, ahead = 0) {
    const r = this.road, L = this.line, c = e.car, C = c.c, n = r.n, G = 9.81 * TUNE.gravity, sp = c.speed, v = Math.max(0, c.fwd), f = clamp(e.prog - (e.whole ?? e.prog), -.5, .5), here = e.i + f;
    const at = (A, q) => { const i = Math.floor(q), t = q - i, a = A[(i % n + n) % n], b = A[((i + 1) % n + n) % n]; return a + (b - a) * t; }, turn = (A, q) => { const i = Math.floor(q), a = A[(i % n + n) % n]; return a + wrapAngle(A[((i + 1) % n + n) % n] - a) * (q - i); };
    const road = Math.atan2(r.tx[e.i], r.tz[e.i]) + r.curv[e.i] * f * r.step, off = e.off - r.curv[e.i] * (f * r.step) ** 2 / 2, o = at(L.o, here), soon = here + v * .05 / r.step;
    // Which way round: the racing line if there is room for it, now and in a moment, else the one that keeps to our side.
    const o2 = at(L.o, soon + v * .4 / r.step), free = lo < Math.min(o, o2) + .05 && hi > Math.max(o, o2) - .05, way = free ? 0 : lo + hi < 0 ? -1 : 1, B = way ? this.lanes[way > 0 ? 1 : 0] : L, bo = way ? at(B.o, here) : o, T = clamp(bo, lo, hi), kept = T === bo, line = sp * Math.sin(wrapAngle(turn(B.h, here) - road));
    // e.lane is where it means to be, in metres left of the middle, and e.sway how fast that moves sideways. On the racing line both follow it; anywhere else they glide, no quicker than the tyres can follow (stopping a drift may take more of them than starting one). Far from the line, they make for where it will be, not where it is.
    if (e.lane === undefined) { e.lane = clamp(off, -r.half, r.half); e.sway = 0; e.on = false; } let kRef = at(B.k, soon);
    if (free && e.on) { e.lane = o; e.sway = line; } else {
      const kSide = at(r.curv, soon) / (1 - at(r.curv, soon) * clamp(e.lane, -r.half, r.half)), far = kept ? smooth(.4, 1.6, Math.abs(T - e.lane)) : 0, meet = far ? clamp(at(B.o, here + v * .8 / r.step), lo, hi) : 0,
        Tv = kept ? line : clamp(T === lo ? loV : hiV, -1.5, 1.5), hang = gripOf(C, SURF[c.surf], e.wet) * FORE, most = .22 * hang * G, go = (lerp(Tv + Math.sign(T - e.lane) * Math.min(quick, Math.abs(T - e.lane) * 1.8, Math.sqrt(1.4 * most * Math.abs(T - e.lane))), clamp((meet - e.lane) / .8, -quick, quick), far) - e.sway) * 5, firm = go * e.sway < 0 ? .3 * hang * (G + (C.down || 0) * v * v) : most, push = clamp(go, -firm, firm) + (kept ? v * v * (kRef - kSide) * (1 - far) : 0);
      kRef = kSide + push / Math.max(16, v * v); e.sway += push * dt; e.lane += e.sway * dt; e.on = free && Math.abs(e.lane - o) < .12 && Math.abs(e.sway - line) < .5;
    }
    const ref = e.lane;
    const surf = SURF[c.surf], hold = surf.mu * (this.w.wx?.grip(surf) ?? 1), mu = gripOf(C, surf, this.w.wx?.grip(surf) ?? 1), N = c.wheels.length ? c.wheels.reduce((s, q) => s + q.load, 0) : G, Nf = c.wheels.length ? Math.max(.25 * N, c.wheels[0].load + c.wheels[1].load) : N / 2;
    // Sideways: the bend of the line, plus whatever brings the car back onto it. Then the wheel angle at which the front tyres push just that hard.
    const course = sp > 3 ? Math.atan2(c.vx, c.vz) : c.yaw, drift = wrapAngle(course - c.yaw), vlat = sp * Math.sin(wrapAngle(course - road)), vref = e.sway;
    const most = mu * Math.min(FORE, backOf(C)) * Math.max(N, .3 * G), lat = clamp(v * v * kRef + 4 * clamp(ref - off, -2.5, 2.5) + 3.5 * (vref - vlat), -most, most), vL = c.left, spd = Math.max(3.2, v), rate = lat / Math.max(4, v);
    const front = (lat * C.b + c.c.inertia * (9 * (rate - c.r) + 1.5 * c.r)) / (C.a + C.b), share = clamp(front / Math.max(.5, mu * FORE * Nf * .93), -.97, .97), slip = Math.tan(Math.asin(share) / 1.45) / (4.6 + 4.2 * hold);
    const help = v > 5 ? Math.sign(vL) * clamp(Math.abs(Math.atan2(vL, v)) - .09, 0, .6) * .95 * TUNE.help : 0; let steer = clamp((Math.atan2(vL + c.r * C.a, spd) + slip - help) / Math.max(.02, lockAt(v) * TUNE.steer * C.steer), -1, 1);
    const askew = wrapAngle(turn(L.h, here) - c.yaw); if (Math.abs(askew) > .7) steer = Math.sign(askew);
    // Feet.
    const oNow = at(L.o, soon), astray = e.on ? 0 : smooth(.3, 1.6, Math.abs(e.lane - oNow)), slower = e.beside[(way || e.lane - oNow) > 0 ? 1 : 0], topAt = q => { const t = at(e.pace.top, q); return (astray ? lerp(t, Math.min(t, at(slower.top, q), kept ? 1e9 : at(e.beside[2].top, q)), astray) : t) * mood; }, t0 = topAt(soon), t1 = topAt(soon + 1); let top = t0, ff = (t1 * t1 - t0 * t0) / (2 * at(L.ds, soon)); if (Math.abs(e.off) > r.half + 1.6) top = Math.min(top, 26); if (Math.abs(askew) > .7) top = Math.min(top, 9); if (cap < top) { top = cap; ff = Math.min(0, ahead); }
    const push = pullAt(e.make.name, v) * TUNE.power * (C.power || 1), air = (PULL[e.make.name] ?? PULL['Grand Prix Car']).drag * (C.drag ?? 1) * e.tow * v * v + surf.drag, ask = Math.max(Math.abs(v * v * kRef), Math.abs(lat) * .8), spare = (grip, on) => Math.sqrt(Math.max(.0004, 1 - (ask / Math.max(.5, mu * grip * on)) ** 2)), sF = spare(FORE, Nf * (C.a + C.b) / C.b), sR = spare(backOf(C), (N - Nf) * (C.a + C.b) / C.a), acc = ff + 4 * (top - v) + air;
    return { steer, gas: acc > 0 ? clamp(acc / Math.max(.5, push), 0, Math.min(1, mu * N * Math.min(sR / .72, sF / .4) / Math.max(.5, push))) * (Math.abs(drift) > .2 ? .4 : 1) : 0, brake: acc < -.3 ? clamp(-acc / (brakesOf(C, mu) * Math.max(.3, N / G)), 0, Math.min(1, Math.max(.1, Math.min(sF / .5, sR / .42)))) : 0, hand: false };
  }
  // Stuck, getting no further however fast the wheels turn, on its roof or out in the fields: back on the track, clear of the others, as you would with R.
  rescue(e, dt, go) {
    const c = e.car, r = this.road; if (!go || !(e.prog < e.mark + 5 / r.step)) { e.mark = e.prog; e.idle = 0; } else e.idle += dt;
    const bad = go && this.t > 4 && (c.speed < 1.5 || e.idle > 3 || e.lost || Math.abs(e.off) > r.half + 26 || Math.cos(c.yaw - Math.atan2(r.tx[e.i], r.tz[e.i])) < -.3); e.out = bad ? e.out + dt : 0; if (e.out < 2.6 && isFinite(c.x + c.y + c.yaw)) return;
    if (this.all.some(o => o !== e && Math.abs(this.gap(e, o)) < 11 && o.car.speed > 8)) return; this.put(e, 14);
  }
  put(e, v = 0) { const r = this.road, i = e.i, o = this.line.o[i], yaw = Math.atan2(r.tx[i], r.tz[i]); e.car.reset(r.x[i] + r.tz[i] * o, r.z[i] - r.tx[i] * o, yaw); e.car.vx = Math.sin(yaw) * v; e.car.vz = Math.cos(yaw) * v; e.car.fwd = v; e.lane = undefined; e.was = null; e.out = e.idle = 0; e.ghost = 2.5; e.lost = false; e.resets = (e.resets || 0) + 1; }
  // Two cars against each other: three circles along the one, a box for the other.
  touch(p, q) {
    if (p.ghost > 0 || q.ghost > 0) return; const a = p.car, b = q.car, A = a.c, B = b.c, X = a.x - b.x, Z = a.z - b.z, reach = A.len + B.len + 1; if (X * X + Z * Z > reach * reach || Math.abs(a.y - b.y) > 1.6) return;
    const m1 = A.w * A.len, m2 = B.w * B.len, share = m2 / (m1 + m2), S = Math.sin(a.yaw), C = Math.cos(a.yaw), s = Math.sin(b.yaw), k = Math.cos(b.yaw), far = Math.max(.2, A.len - A.w * .8);
    for (const lz of [far, far / 2, 0, -far / 2, -far]) {
      const dx = a.x + S * lz - b.x, dz = a.z + C * lz - b.z, l = dx * k - dz * s, f = dx * s + dz * k; let dl = l - clamp(l, -B.w, B.w), df = f - clamp(f, -B.len, B.len), pen; const d = Math.hypot(dl, df);
      if (d > 0) { dl /= d; df /= d; pen = A.w - d; } else { const x = B.w - Math.abs(l), y = B.len - Math.abs(f); if (x < y) { dl = Math.sign(l) || 1; df = 0; pen = x + A.w; } else { dl = 0; df = Math.sign(f) || 1; pen = y + A.w; } } if (pen <= 0) continue;
      const nx = dl * k + df * s, nz = -dl * s + df * k; a.x += nx * pen * share; a.z += nz * pen * share; b.x -= nx * pen * (1 - share); b.z -= nz * pen * (1 - share);
      const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (vn >= 0) continue; const j = -1.15 * vn / (1 / m1 + 1 / m2), at = dx * nz - dz * nx, spin = .4;
      a.vx += nx * j / m1; a.vz += nz * j / m1; b.vx -= nx * j / m2; b.vz -= nz * j / m2; a.r = clamp(a.r + spin * lz * (C * nx - S * nz) * j / m1 / A.inertia, -3, 3); b.r = clamp(b.r + spin * at * j / m2 / B.inertia, -3, 3); a.hit = Math.max(a.hit, -vn * share); b.hit = Math.max(b.hit, -vn * (1 - share)); this.bumps = (this.bumps || 0) + (vn < -1.5);
    }
  }
  // Seconds behind the winner, or behind whoever leads: measured once home, worked out from the distance until then.
  behind(e) { const a = this.order[0]; if (e === a) return 0; if (e.time && a.time) return e.time - a.time; return Math.max(0, (a.time ? this.laps * this.road.n - e.prog : a.prog - e.prog) * this.road.step / Math.max(18, this.pace ??= this.road.length / (a.best ?? 95)) + (a.time ? this.t - a.time : 0)); }
}
const RACE_SOUND = { formula: 'v10', sport: 'moto', dirt: 'moto', cruiser: 'moto', truck: 'lorry', toilet: 'tractor' };

// ---- what you see of it ---------------------------------------------------------------------
class RaceView {
  constructor(gfx) { this.gfx = gfx; this.kept = new Map(); this.dark = new Mesh(400); this.red = new Mesh(400); }
  // One vehicle in one set of colours. Painted panels belong to your own car, so a rival's are plain in its team colour.
  model(e) {
    const id = e.make.name + e.team; let o = this.kept.get(id); if (o) return o; const l = { ...e.make.look, ...e.skin, c2: e.make.shape === 'rally' ? css(e.skin.c2) : e.skin.c2, c3: e.make.shape === 'rally' ? css(e.skin.c3) : e.skin.c3 }; if (e.make.shape === 'rally') l.c3 = '#' + e.skin.c3.map(v => v.toString(16).padStart(2, '0')).join('');
    o = SHAPES[e.make.shape](e.make, l); const w = o.widths ?? [.12, .12], plain = new Set(['sideL', 'sideR', 'hood', 'roof2', 'front2', 'rear2'].map(n => T[n])); o.wheelF = buildWheel(e.make.c.r[0], w[0], o.rim, o.spokes ? T.spokes : T.wheel); o.wheelR = buildWheel(e.make.c.r[1], w[1], o.rim, o.spokes ? T.spokes : T.wheel);
    for (const k of ['body', 'nose', 'lid', 'bars', 'brake', 'rider', 'wheelF', 'wheelR']) if (o[k]) { const m = o[k]; for (let i = 0; i < m.n; i++) { const b = i * 24 + 20; if (plain.has(m.u[b + 3])) { m.u[b + 3] = T.white; for (let j = 0; j < 3; j++) m.u[b + j] = m.u[b + j] * l.col[j] / 255; } } o[k] = this.gfx.upload(m); }
    this.kept.set(id, o); return o;
  }
  // a: how far we are between two steps of the physics.
  draw(race, cam, sky, a) {
    const g = this.gfx, E = cam.pos, F = g.fwd, { dark, red } = this; dark.n = red.n = 0; const lights = sky.lights;
    for (const e of race.all) {
      if (e.me) continue; const c = e.car, C = c.c, p = {}, q = e.was ?? c; for (const k of ['x', 'y', 'z', 'pitch', 'roll']) p[k] = lerp(q[k], c[k], a); p.yaw = q.yaw + wrapAngle(c.yaw - q.yaw) * a; const dx = p.x - E[0], dz = p.z - E[2], d = Math.hypot(dx, dz); if (d > sky.far + 10 || dx * F[0] + dz * F[2] < -7) continue; if (e.ghost > 0 && Math.floor(race.n / 9) % 2) continue;
      const o = this.model(e); let M = Mat.trs(p.x, p.y, p.z, p.yaw, p.pitch, p.roll); if (C.bike) M = Mat.mul(M, Mat.mul(Mat.trs(0, -C.cg, 0, 0, 0, -c.lean), Mat.trs(0, C.cg, 0)));
      g.draw(o.body, M); for (const k of ['nose', 'lid']) if (o[k]) g.draw(o[k], M); if (d < 160) { if (o.bars) g.draw(o.bars, Mat.mul(M, Mat.trs(...o.barAt, c.steer))); if (o.rider) g.draw(o.rider, M); }
      if (e.brake || lights > .1) { g.lit(e.brake ? 1 : .62); g.draw(o.brake, M); g.lit(1); }
      if (d < 190) { const wheel = (x, z, f) => g.draw(f ? o.wheelF : o.wheelR, Mat.mul(M, Mat.mul(Mat.trs(x, C.r[f ? 0 : 1] - C.cg - C.sag * .3, z, f ? c.steer : 0), Mat.trs(0, 0, 0, 0, -((f ? c.spin : c.spinRear) / C.r[f ? 0 : 1]) % 6.2832)))); if (o.bike) { wheel(0, C.a, true); wheel(0, -C.b, false); } else for (const s of [1, -1]) for (const [z, f] of o.axles ?? [[C.a, 1], [-C.b, 0]]) wheel(s * (C.w - .07), z, !!f); }
      if (d < 150) { const s = Math.sin(p.yaw), k = Math.cos(p.yaw), y = p.y - C.cg + .07, P = (l, f) => [p.x + k * l + s * f, y + Math.sin(p.pitch) * f, p.z - s * l + k * f], W = C.w + .05, L = C.len + .05; dark.quad(P(W, L), P(-W, L), P(-W, -L), P(W, -L), T.white); }
    }
    g.darken(dark, .45);
  }
  // The start lights, hanging from the gantry over the line. n: how many are red.
  lamps(race, n) {
    const r = race.road, i = race.start, y = r.y[i] + 3.15, m = this.red; m.n = 0; for (let k = 0; k < LIGHTS; k++) { const o = (2 - k) * 1.5, x = r.x[i] + r.tz[i] * o - r.tx[i] * .4, z = r.z[i] - r.tx[i] * o - r.tz[i] * .4; m.box(x - .55, y - .15, z - .1, x + .55, y + 1.05, z + .1, T.white, [22, 22, 26]); m.quad([x - .42, y + .87, z - .13], [x + .42, y + .87, z - .13], [x + .42, y + .03, z - .13], [x - .42, y + .03, z - .13], k < n ? T.brake : T.white, k < n ? [255, 255, 255] : [60, 20, 20]); } this.gfx.drawNow(m);
  }
  dots(race) { return race.order.slice().reverse().filter(e => !e.me).map(e => [e.car.x, e.car.z, `rgb(${(e.skin.col.some(v => v > 90) ? e.skin.col : e.skin.c3).join()})`]); }
  hud(hud, race, st, W, H, { inside, ask, best }) {
    const me = race.me, small = W < 300, total = race.all.length, short = n => n.replace('Van ', '').slice(0, 3).toUpperCase(), col = e => e.me ? ORANGE : INK, chip = (e, x, y) => hud.box(x, y, 3, 7, e.me ? ORANGE : `rgb(${e.skin.col.join()})`);
    const gapOf = (e, i) => i === 0 ? race.laps > 1 && !e.time ? `LAP ${Math.min(e.lap, race.laps)}` : e.time ? clock(e.time) : 'LEADER' : e.time && race.first ? `+${race.behind(e).toFixed(1)}` : race.order[0].prog - e.prog >= race.road.n ? `+${Math.floor((race.order[0].prog - e.prog) / race.road.n)} LAP` : `+${race.behind(e).toFixed(1)}`;
    if (st.phase === 'done') {
      const rows = race.order, gap = clamp((H - 64) / rows.length, 8, 11) | 0, h = Math.min(H - 6, 58 + rows.length * gap), w = Math.min(W - 8, 264), x = Math.round((W - w) / 2), y = Math.max(3, Math.round((H - h) / 2)); hud.panel(x, y, w, h); const p = me.place;
      hud.text(p === 1 ? 'YOU WIN!' : `P${p} OF ${total}`, W / 2, y + 7, { k: 2, a: .5, c: { 1: '#ffd34d', 2: '#dfe6f0', 3: '#e0965a' }[p] ?? INK }); hud.text(`STARTED P${race.mine}   BEST LAP ${clock(me.best)}${best ? '  RECORD' : ''}`, W / 2, y + 25, { a: .5, c: DIM });
      rows.forEach((e, i) => { const Y = y + 38 + i * gap; hud.text(i + 1, x + 20, Y, { a: 1, c: DIM }); chip(e, x + 25, Y); hud.text(e.name, x + 32, Y, { c: col(e) }); if (w > 240) hud.text(e.best ? clock(e.best) : '-', x + 178, Y, { a: 1, c: race.quick?.e === e ? '#d58cff' : DIM }); hud.text(gapOf(e, i), x + w - 8, Y, { a: 1, c: col(e) }); });
      if (st.age > 1.5) hud.text(`${ask('[enter]', 2)} TO CARRY ON`, W / 2, y + h - 13, { a: .5, c: ORANGE }); return;
    }
    hud.panel(3, 3, 104, 47); hud.text(`P${me.pos}`, 8, 8, { k: 2, c: me.pos === 1 ? '#ffd34d' : INK }); hud.text(`/${total}`, 8 + 12 * (1 + String(me.pos).length), 15, { c: DIM }); hud.text(`LAP ${Math.min(me.lap, race.laps)}/${race.laps}`, 102, 27, { a: 1 }); hud.text(clock(st.phase === 'run' ? race.t - me.lapAt : 0), 8, 27); if (me.best) hud.text(`BEST ${clock(me.best)}`, 8, 38, { c: DIM });
    if (!small) {                                                  // the order, always with you in it
      const n = Math.min(total, 10), top = Math.min(3, n), a = total <= n ? 0 : clamp(me.pos - 1 - 3, 0, total - n), rows = race.order.map((e, i) => [e, i]).filter(([, i]) => total <= n || i < top || i >= Math.max(top, a + top) && i < Math.max(top, a + top) + n - top), x = W - 98, y = inside ? 68 : 3; hud.panel(x, y, 95, rows.length * 9 + 5);
      rows.forEach(([e, i], k) => { const Y = y + 4 + k * 9; hud.text(i + 1, x + 15, Y, { a: 1, c: DIM }); chip(e, x + 18, Y); hud.text(short(e.name), x + 24, Y, { c: col(e) }); hud.text(gapOf(e, i), x + 91, Y, { a: 1, c: e.me ? ORANGE : DIM }); });
    }
    if (st.phase === 'countdown') { const n = st.lit | 0, s = 15, x = Math.round(W / 2 - LIGHTS * s / 2), y = Math.round(H * .24); hud.panel(x - 4, y - 4, LIGHTS * s + 7, s + 7); for (let i = 0; i < LIGHTS; i++) hud.box(x + i * s, y, s - 1, s - 1, i < n ? '#ff2a1e' : '#3a1614'); hud.text(`P${race.mine} ON THE GRID`, W / 2, y + s + 10, { a: .5 }); }
    if (st.phase === 'run') {
      if (me.fresh > 0) hud.text(`${clock(me.last)}${race.quick?.e === me ? '  FASTEST LAP' : ''}`, W / 2, 54, { a: .5, c: race.quick?.e === me ? '#d58cff' : INK });
      else if (me.lap === race.laps && race.laps > 1 && race.t - me.lapAt < 6) hud.text('LAST LAP', W / 2, 54, { a: .5, c: ORANGE });
      if (me.lost) { hud.text('NO SHORT CUTS', W / 2, H * .3, { k: 2, a: .5, c: ORANGE }); hud.text(`${ask('[r]', 1)} PUTS YOU BACK`, W / 2, H * .3 + 20, { a: .5 }); } else if (me.back > 1.2 && race.n % 80 < 50) hud.text('WRONG WAY', W / 2, H * .3, { k: 2, a: .5, c: '#ff3b2e' });
    }
  }
}
