// Everything that lives in a world besides you: traffic, people, animals and birds. It only exists around the player: things appear out of sight and are forgotten when far away.
// Life decides and moves (no rendering, so test/life.mjs can run it), Cast draws, LifeSound makes the noise. What each world gets is in LIFE.

// Who is on the road. W, L: half width and half length, m: tonnes, r: wheel radius, at: where the wheels are along the car, slow: share of the usual speed.
// soft: with a rider or an animal. These are never hit: they get out of the way.
const DRIVERS_OF = {
  hatch: { W: .8, L: 1.85, m: 1, r: .3, at: [1.18, -1.15] }, saloon: { W: .88, L: 2.25, m: 1.3, r: .32, at: [1.38, -1.32] }, taxi: { W: .88, L: 2.25, m: 1.3, r: .32, at: [1.38, -1.32] },
  suv: { W: .96, L: 2.3, m: 1.8, r: .37, at: [1.42, -1.38] }, pickup: { W: .98, L: 2.7, m: 1.9, r: .38, at: [1.72, -1.6] }, van: { W: .98, L: 2.5, m: 1.9, r: .34, at: [1.6, -1.55] },
  camper: { W: 1.12, L: 3.2, m: 3, r: .38, at: [2.2, -1.7], slow: .85 }, lorry: { W: 1.2, L: 3.9, m: 6, r: .48, at: [2.75, -2.3], slow: .85 }, bus: { W: 1.25, L: 5, m: 8, r: .48, at: [3.2, -3], slow: .8 },
  tractor: { W: .95, L: 1.7, m: 3, r: .75, at: [1.05, -.7], slow: .5 }, rover: { W: 1.05, L: 1.75, m: .8, r: .45, at: [1.2, 0, -1.2] }, snowmobile: { W: .5, L: 1.4, m: .3, r: 0, at: [], soft: 1, edge: 1 },
  bike: { W: .3, L: .9, m: .1, r: .34, at: [.55, -.52], thin: 1, soft: 1, edge: 1, top: 6.5 }, horse: { W: .4, L: 1.3, m: .5, r: 0, at: [], soft: 1, edge: 1, top: 5 }, cart: { W: .85, L: 2.9, m: 1, r: .55, at: [-1.3], soft: 1, top: 3 }, camel: { W: .4, L: 1.5, m: .6, r: 0, at: [], soft: 1, edge: 1, top: 2.6 },
};
// keep: which side they drive on, 1 left, -1 right. cars: how many within reach where it is busiest, kinds: how common each is. pace(road, sample): metres per second.
// flow and busy (w, x, z, road): 0 to 1, how much traffic and how many people belong here. walk: metres from the edge of the road. herds: [animal, herds, fewest, most, where].
const bySurf = (t, d = 11) => (r, i) => t[r.surf[i]] ?? d, dryLand = (w, x, z) => w.forest(x, z) < .45, woods = (w, x, z) => w.forest(x, z) > .3;
const byStart = (w, x, z) => { const r = w.roads[0], i = w.stages[0].start; return Math.hypot(x - r.x[i], z - r.z[i]) < 260 ? 1 : .2; };      // on a mountain, everybody is at the start
const LIFE = {
  island: { keep: 1, cars: 13, kinds: { hatch: 3, saloon: 2, suv: 2, pickup: 1, van: 2, tractor: 2, camper: 1, bike: 2 }, pace: bySurf({ tarmac: 16, gravel: 12, snow: 8 }), who: 'casual', people: 34, busy: (w, x, z) => z > 1000 && x > 60 && x < 860 ? 1 : .16, walk: 1.5,
    herds: [['sheep', 5, 4, 9, dryLand], ['cow', 2, 3, 5, dryLand], ['deer', 2, 2, 4, woods]], birds: ['gull', 3], soar: ['gull', 6] },
  tokyo: { keep: 1, cars: 34, kinds: { taxi: 5, hatch: 4, saloon: 3, van: 3, lorry: 2, bus: 1, bike: 2 }, pace: r => r.id === 0 ? 20 : r.id === 2 || r.id === 4 ? 13 : 9, flow: (w, x, z) => w.map.city(x, z) ? 1 : .35, who: 'office', people: 78, busy: (w, x, z, r) => !w.map.city(x, z) ? .04 : !r || r.id === 1 || r.id === 3 || r.id === 5 ? 1 : .12, walk: 2.4, late: 1,
    herds: [['deer', 2, 2, 4, (w, x, z) => z < -300]], birds: ['crow', 3], soar: ['crow', 3] },
  realm: { keep: 1, cars: 12, kinds: { horse: 4, cart: 5 }, pace: () => 6, who: 'folk', people: 34, busy: (w, x, z) => z > 1000 || Math.hypot(x, z) < 180 ? 1 : .25, walk: 1.3,
    herds: [['sheep', 4, 4, 8, dryLand], ['horse', 2, 2, 5, dryLand], ['deer', 3, 2, 5, woods]], birds: ['crow', 4], soar: ['crow', 6] },
  canyon: { keep: -1, cars: 15, kinds: { pickup: 4, saloon: 2, suv: 3, camper: 3, lorry: 3, bike: 1 }, pace: bySurf({ tarmac: 23, dirt: 11 }), who: 'casual', people: 16, busy: () => .4, walk: 2,
    herds: [['horse', 3, 3, 7], ['cow', 2, 3, 6], ['dog', 1, 1, 3]], birds: ['crow', 3], soar: ['vulture', 5] },
  egypt: { keep: -1, cars: 14, kinds: { pickup: 4, saloon: 3, van: 1, lorry: 2, bus: 1, camel: 4 }, pace: bySurf({ tarmac: 18, piste: 9 }), who: 'robe', people: 30, busy: (w, x, z, r) => !r || r.id === 3 ? 1 : .5, walk: 2.2,
    herds: [['camel', 4, 3, 6], ['goat', 3, 4, 8]], birds: ['ibis', 4], soar: ['vulture', 4] },
  frozen: { keep: -1, cars: 11, kinds: { pickup: 3, suv: 3, van: 1, saloon: 1, snowmobile: 5 }, pace: bySurf({ snow: 11, ice: 8 }), who: 'parka', people: 28, busy: (w, x, z) => z > 850 ? 1 : .3, walk: 1.8,
    herds: [['reindeer', 5, 4, 9], ['fox', 2, 1, 2]], birds: ['crow', 2], soar: ['crow', 3] },
  moon: { keep: -1, cars: 9, kinds: { rover: 1 }, pace: () => 9, who: 'suit', people: 22, busy: () => .6, walk: 2.6, herds: [] },
  bend: { keep: -1, cars: 46, kinds: { saloon: 4, hatch: 3, suv: 5, pickup: 5, van: 2, lorry: 1, camper: 1, bus: 1, bike: 3 }, pace: (r, i) => r.surf[i] === 'snow' ? 14 : r.ring ? 6.5 : r.route === 'Mt Bachelor' && r.y[i] > 1230 ? 22 : [26, 17, 15, 14, 12.5, 9.5, 6][r.k],
    flow: (w, x, z) => w.town(x, z) ? 1 : .4, likes: r => [1, 1, 1, .6, .8, .28, .05][r.k], who: 'casual', people: 52, busy: (w, x, z, r) => r && (r.k === 0 || r.k === 3) ? 0 : [.03, .3, 1][w.town(x, z)], walk: .85,
    herds: [['deer', 3, 2, 5, (w, x, z) => w.coverAt(x, z) !== 4 && w.town(x, z) < 2], ['goose', 2, 5, 10, (w, x, z) => w.coverAt(x, z) === 2]], birds: ['crow', 3], soar: ['vulture', 4] },
  jumps: { keep: -1, cars: 0, kinds: {}, who: 'casual', people: 40, busy: (w, x, z) => box2(x + 30, z) < 260 ? 1 : .5, walk: 3.4, herds: [], birds: ['crow', 3], soar: ['vulture', 4] },
  gp: { keep: -1, cars: 0, kinds: {}, people: 0, herds: [], birds: ['crow', 3], soar: ['crow', 3] },
  hillclimb: { keep: -1, cars: 9, kinds: { suv: 5, saloon: 3, camper: 2, pickup: 3, van: 1, bike: 1 }, pace: () => 12, who: 'casual', people: 26, busy: (w, x, z) => w.map.places.some(p => Math.hypot(p[1] - x, p[2] - z) < 170) ? 1 : .04, walk: 2.2,
    herds: [['goat', 4, 4, 9, (w, x, z) => w.terrain(x, z) > 3600], ['deer', 3, 2, 5, (w, x, z) => w.terrain(x, z) < 3500]], birds: ['crow', 3], soar: ['vulture', 3] },
  bachelor: { keep: -1, cars: 0, kinds: {}, who: 'parka', people: 30, busy: byStart, walk: 3.4, herds: [['deer', 3, 2, 5, woods]], birds: ['crow', 2], soar: ['crow', 3] },
  helens: { keep: -1, cars: 0, kinds: {}, who: 'casual', people: 30, busy: byStart, walk: 3.4, herds: [['deer', 3, 3, 7, dryLand]], birds: ['crow', 2], soar: ['vulture', 3] },
  pikes: { keep: -1, cars: 0, kinds: {}, who: 'parka', people: 30, busy: byStart, walk: 3.4, herds: [['goat', 3, 3, 7, dryLand], ['deer', 2, 2, 5, woods]], birds: ['crow', 2], soar: ['vulture', 3] },
  fuji: { keep: -1, cars: 0, kinds: {}, who: 'casual', people: 30, busy: byStart, walk: 3.4, herds: [['deer', 2, 2, 4, woods]], birds: ['crow', 2], soar: ['crow', 3] },
  proving: { keep: -1, cars: 0, kinds: {}, people: 0, herds: [], birds: ['crow', 2], soar: null },
};
const BEASTS = { sheep: { v: 5.5, call: 'baa', r: .5 }, goat: { v: 6, call: 'baa', r: .45 }, cow: { v: 5, call: 'moo', r: .8 }, horse: { v: 12, r: .8 }, deer: { v: 13, r: .5 }, reindeer: { v: 11, r: .6 }, camel: { v: 7, r: .9 }, dog: { v: 9, r: .4 }, fox: { v: 9, r: .3 }, goose: { v: 3, r: .3, call: 'honk' } };
const TRAFFIC = [0, .45, 1, 1.8], TRAFFIC_NAMES = ['Off', 'Light', 'Normal', 'Rush hour'];
const pickOf = (o, R = Math.random) => { let n = 0; for (const k in o) n += o[k]; n *= R(); for (const k in o) if ((n -= o[k]) <= 0) return k; };

class Life {
  constructor(world, { traffic = 2, people = 1 } = {}) {
    this.w = world; world.life = this; this.c = LIFE[world.map.id] ?? (world.map.f1 ? LIFE.gp : LIFE.proving); this.traffic = traffic; this.peopled = people; this.time = 0; this.cars = []; this.folk = []; this.herds = []; this.flocks = []; this.events = []; this.gap = 9; this.cheer = 0; this.at = null; this.id = 0; this.shut = null;
    this.join(); this.lights(); this.crowd();
  }
  // ---- the road network ----------------------------------------------------------
  // r.ways: where a road meets others, [sample, [[road, sample], ...]]. Bend's data has them; elsewhere side roads end on older ones.
  join() {
    const w = this.w; if (w.big) { for (const r of w.roads) r.ways = (r.links ?? []).slice().sort((a, b) => a[0] - b[0]); return; }
    for (const r of w.roads) r.ways = [];
    for (const r of w.roads) if (!r.closed) for (const e of [0, r.n - 1]) for (const o of w.roads) { if (o === r) continue; const i = w.closest(o, r.x[e], r.z[e]); if (Math.hypot(o.x[i] - r.x[e], o.z[i] - r.z[e]) > 10) continue; const l = [[r, e], [o, i]]; r.ways.push([e, l]); o.ways.push([i, l]); }
    for (const r of w.roads) r.ways.sort((a, b) => a[0] - b[0]);
  }
  // Traffic signals within 45 m of each other work together: one direction, then the other.
  lights() {
    this.sets = []; this.sigs = new Map(); for (const [x, z, stop] of this.w.sig ?? []) {
      let g = null; if (!stop) { g = this.sets.find(g => Math.hypot(g.x - x, g.z - z) < 45); if (!g) { const q = this.w.roadAt(x, z, 20, 0); this.sets.push(g = { x, z, yaw: q ? Math.atan2(q.road.tx[q.i], q.road.tz[q.i]) : 0, t: hash2(x, z) * 28 }); } }
      const k = Math.floor(x / 16) * 65536 + Math.floor(z / 16); (this.sigs.get(k) ?? this.sigs.set(k, []).get(k)).push({ x, z, g });
    }
  }
  // 0 green, 1 amber, 2 red, for someone driving in this direction.
  light(g, yaw) { const t = (this.time + g.t + (Math.abs(Math.cos(yaw - g.yaw)) > .707 ? 0 : 14)) % 28; return t < 10.5 ? 0 : t < 13 ? 1 : 2; }
  stops(r) {      // signals and stop signs along a road, found when somebody first drives there
    if (r.stops) return r.stops; r.stops = []; if (!this.sigs.size) return r.stops;
    for (let i = 0; i < r.n; i++) { const a = Math.floor(r.x[i] / 16), b = Math.floor(r.z[i] / 16); for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) for (const s of this.sigs.get((a + p) * 65536 + b + q) ?? []) { const d = Math.hypot(s.x - r.x[i], s.z - r.z[i]); if (d > 5) continue; const o = r.stops.find(o => o.s === s); if (!o) r.stops.push({ i, d, s }); else if (d < o.d) { o.i = i; o.d = d; } } }
    return r.stops;
  }
  oneWay(r) { return !!(r.one || r.ring || r.route === 'Parkway'); }
  lane(r, dir, c) {
    const h = r.half, k = this.c.keep * dir, K = DRIVERS_OF[c.kind]; if (K.edge) return k * (h - .5);
    if (this.oneWay(r)) return r.ring || h < 4.4 ? 0 : (c.l ? 1 : -1) * h * .45; return k * h * (h > 6 ? c.l ? .72 : .3 : .5);
  }
  spot(r, s, off = 0) { if (!r.closed) s = clamp(s, 0, r.n - 1.001); const i = Math.floor(s), a = r.wrap(i), b = r.wrap(i + 1), t = s - i; return { x: lerp(r.x[a], r.x[b], t) + lerp(r.tz[a], r.tz[b], t) * off, z: lerp(r.z[a], r.z[b], t) - lerp(r.tx[a], r.tx[b], t) * off, y: lerp(r.y[a], r.y[b], t), i: a, tx: r.tx[a], tz: r.tz[a] }; }
  togo(r, s, dir, at) { const d = (at - s) * dir; return r.closed ? (d % r.n + r.n) % r.n : d; }
  // Where the path is d metres further on, over the next junction if need be.
  ahead(c, d) {
    let { road: r, s, dir } = c, n = d / r.step; const p = c.plan, m = p ? this.togo(r, s, dir, p.at) : 0;
    if (p && m < n) { n = (n - m) * r.step / p.road.step; r = p.road; s = p.i; dir = p.dir; } s += dir * n; const q = this.spot(r, s, this.lane(r, dir, c) + c.sw); q.road = r; q.dir = dir; return q;
  }
  // At the next junction: straight on more often than not, never back the way it came, never up a one-way street.
  plan(c) {
    const { road: r, s, dir } = c; let best = null, bd = 1e9; for (const w of r.ways) { const d = this.togo(r, s, dir, w[0]); if (d > .6 && d < bd && !(r.closed && d > r.n - .6)) { bd = d; best = w; } } c.plan = null; if (!best) return;
    const at = best[0], ix = r.tx[at] * dir, iz = r.tz[at] * dir, go = []; let sum = 0;
    for (const [o, i] of best[1]) for (const d of [1, -1]) {
      if (d < 0 && this.oneWay(o) || o === r && i === at && d !== dir || !o.closed && (d > 0 ? o.n - 1 - i : i) < 2) continue; const j = o.wrap(i + d * 2), cos = (ix * o.tx[j] + iz * o.tz[j]) * d; if (cos < -.55) continue;
      const v = (cos > .85 ? 5 : 1.6) * (this.c.likes ? .15 + this.c.likes(o) : 1) * (r.ring && o === r ? .35 : 1); sum += v; go.push([v, { at, road: o, i, dir: d, cos }]);
    }
    let k = Math.random() * sum; for (const [v, p] of go) if ((k -= v) <= 0) { c.plan = p; break; }
  }

  // ---- who belongs where -----------------------------------------------------------
  // The spectators at the start and finish of every stage. In Bend the world leaves them to us.
  crowd() {
    const w = this.w, add = (x, z, y, road, i) => { const p = this.person(x, z, 'fan'); p.y = y; p.home = [x, z]; p.yaw = p.face = Math.atan2(road.x[i] - x, road.z[i] - z); this.folk.push(p); };
    if (this.c.people && !w.big) for (const f of w.fans) { const q = w.roadAt(f.x, f.z, 40); if (q) add(f.x, f.z, f.y, q.road, q.i); }
  }
  person(x, z, does) { return { id: this.id++, x, z, y: 0, yaw: Math.random() * 6.283, does, v: 0, t: Math.random() * 9, walk: Math.random() * 6, seed: Math.random() * 997 | 0, tall: Math.random() < .14 ? .66 : .94 + Math.random() * .13, hop: 0, dx: 0, dz: 0, cross: 0 }; }
  height(x, z, r, off) {      // what somebody on foot stands on, next to or on a road
    const w = this.w; if (!w.big) return w.ground(x, z).h; const h = w.terrain(x, z); if (!r) return h; const o = Math.abs(off) - r.road.half; if (o < 0) return Math.max(h, r.y + .06); if (o > 2.4) return h; return r.road.k > 3 && w.town(r.road.x[r.i], r.road.z[r.i]) ? r.y + .2 : Math.max(h, r.y - .3 * o);
  }
  standOn(x, z) { const q = this.w.roadAt(x, z, 12, 0); return this.height(x, z, q, q?.off ?? 9); }
  open(x, z, r, all = true) { for (const o of this.w.solidsNear(x, z)) { if (!all && o.kind !== 'house') continue; const dx = x - o.x, dz = z - o.z, d = o.hw ? Math.hypot(Math.max(0, Math.abs(dx * o.c - dz * o.s) - o.hw), Math.max(0, Math.abs(dx * o.s + dz * o.c) - o.hd)) : Math.hypot(dx, dz) - o.r; if (d < r) return false; } return true; }
  dry(x, z, h) { return this.w.big ? !this.w.waterAt(x, z, 2) : !this.w.map.water || h > 2.6; }
  // A place to appear: near..far metres away, where you are heading if you are quick, and not in front of your eyes unless it is far off.
  // own: the share of them on the road you are on yourself, which is the one you see most of.
  place(car, near, far, shy, prime, own = 0) {
    if (Math.random() < own) {
      const q = this.w.roadAt(car.x, car.z, 14, 0); if (q) { const r = q.road, d = prime ? 14 + Math.random() * (far - 14) : lerp(near, far, Math.random()), i = q.i + Math.round(d / r.step) * (Math.random() < .5 ? 1 : -1); if (!r.closed && (i < 0 || i >= r.n)) return null; const j = r.wrap(i), x = r.x[j], z = r.z[j], e = Math.hypot(x - car.x, z - car.z); if (!prime && (e < near * .8 || e < shy && Math.cos(Math.atan2(x - car.x, z - car.z) - this.eye) > .25)) return null; return this.w.big && !this.eager && !this.w.tileAt(x, z).p ? null : [x, z]; }
    }
    const lead = prime ? 0 : clamp(car.speed / 40, 0, .8), a = Math.random() < lead ? Math.atan2(car.vx, car.vz) + (Math.random() - .5) * 1.7 : Math.random() * 6.283, d = prime ? near * .3 + 14 + Math.random() * (far - near * .3 - 14) : lerp(near, far, Math.random()), x = car.x + Math.sin(a) * d, z = car.z + Math.cos(a) * d, H = this.w.half - 60;
    if (Math.abs(x) > H || Math.abs(z) > H) return null; if (!prime && d < shy && Math.cos(a - this.eye) > .25) return null; if (this.w.big && !this.eager && !this.w.tileAt(x, z).p) return null; return [x, z];
  }
  addCar(car, prime) {
    const at = this.place(car, 130, 300, 215, prime, .4); if (!at) return; const w = this.w, q = w.roadAt(at[0], at[1], 46, 0); if (!q || q.road.bridge?.[q.i] || !q.road.ways) return; const r = q.road; if (Math.random() > (this.c.likes?.(r) ?? 1)) return; if (!r.closed && (q.i < 3 || q.i > r.n - 4)) return;
    const kind = pickOf(this.c.kinds); if (kind === 'bike' && r.k < 1 || kind === 'tractor' && r.k < 4) return; if (kind === 'bus' && r.k > 4) return;
    const c = { id: this.id++, kind, K: DRIVERS_OF[kind], seed: Math.random() * 997 | 0, road: r, s: q.i, dir: this.oneWay(r) || Math.random() < .5 ? 1 : -1, l: Math.random() * 2 | 0, sw: 0, swTo: 0, swT: 0, wait: 0, free: 0, horn: 0, brake: false, state: 'go', vx: 0, vz: 0, r: 0, hurt: 0, spin: 0, lost: 0, temper: .85 + Math.random() * .3 };
    const p = this.spot(r, c.s, this.lane(r, c.dir, c)); Object.assign(c, { x: p.x, z: p.z, y: p.y, yaw: Math.atan2(p.tx * c.dir, p.tz * c.dir), pitch: 0 }); if (Math.hypot(c.x - car.x, c.z - car.z) < 24 || this.cars.some(o => Math.hypot(o.x - c.x, o.z - c.z) < o.K.L + c.K.L + 7)) return;
    c.v = this.c.pace(r, q.i) * .8; if (c.K.top) c.v = Math.min(c.v, c.K.top); this.plan(c); this.cars.push(c);
  }
  addFolk(car, prime) {
    const at = this.place(car, 42, 160, 105, prime, .5), w = this.w, C = this.c; if (!at) return; const q = w.roadAt(at[0], at[1], 40, 0); if (!q || q.road.bridge?.[q.i] || Math.random() > C.busy(w, at[0], at[1], q.road)) return; const r = q.road, e = Math.random() < .5 ? 1 : -1;
    if (this.shut && r === this.shut.road) return;
    if (Math.random() < .3) {      // a few of them, talking
      const off = e * (r.half + C.walk + 1.2), p = this.spot(r, q.i, off), n = 2 + Math.random() * 2.6 | 0, h = this.standOn(p.x, p.z); if (!this.open(p.x, p.z, 1.3) || !this.dry(p.x, p.z, h)) return; const o = w.roadAt(p.x, p.z, 30, 0); if (o && o.dist < o.road.half + .8) return;
      for (let i = 0; i < n; i++) { const a = i * 6.283 / n + 1, f = this.person(p.x + Math.sin(a) * .75, p.z + Math.cos(a) * .75, 'talk'); f.home = [f.x, f.z]; f.face = f.yaw = a + Math.PI; f.y = this.standOn(f.x, f.z); this.folk.push(f); } return;
    }
    const off = e * (r.half + C.walk + (Math.random() - .5) * .5), p = this.spot(r, q.i, off), h = this.standOn(p.x, p.z); if (!this.open(p.x, p.z, .5) || !this.dry(p.x, p.z, h)) return;
    const f = this.person(p.x, p.z, 'walk'); Object.assign(f, { road: r, s: q.i, off, dir: Math.random() < .5 ? 1 : -1, y: h, v: 1.15 + Math.random() * .5, look: 0 }); if (Math.random() < .06 && C.who !== 'suit' && C.who !== 'robe') { f.v = 3; f.jog = true; } else if (/casual|parka|folk/.test(C.who) && Math.random() < .16) f.dog = true; f.pace = f.v; this.folk.push(f);
  }
  addHerd(car, prime) {
    const l = this.c.herds.filter(h => this.herds.filter(o => o.kind === h[0]).length < h[1]), h = l[Math.random() * l.length | 0], at = h && this.place(car, 70, 230, 140, prime); if (!at) return; const w = this.w, [kind, , lo, hi, where] = h, [x, z] = at;
    const fit = (x, z, m) => { const y = w.terrain(x, z), q = w.roadAt(x, z, 40, 0); return (!q || q.dist > q.road.half + m) && this.dry(x, z, y) && w.slope(x, z) < .45 && this.open(x, z, 1.2); }; if (!fit(x, z, 10) || where && !where(w, x, z)) return; if (!w.big && box2(x, z) > w.half - 250) return;
    const g = { kind, x, z, all: [] }, n = lo + Math.random() * (hi - lo + 1) | 0; for (let i = 0; i < n * 3 && g.all.length < n; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * (3 + n * 1.3), X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d; if (fit(X, Z, 5) && g.all.every(o => Math.hypot(o.x - X, o.z - Z) > BEASTS[kind].r * 2.2)) g.all.push({ x: X, z: Z, y: w.terrain(X, Z), yaw: Math.random() * 6.283, v: 0, t: Math.random() * 8, walk: 0, to: null, graze: true, seed: Math.random() * 99 | 0, s: i && Math.random() < .2 ? .6 : .92 + Math.random() * .16 }); }
    if (g.all.length) this.herds.push(g);
  }
  addFlock(car, prime) {
    const at = this.place(car, 60, 190, 90, prime); if (!at) return; const [x, z] = at, w = this.w, h = this.standOn(x, z); if (!this.dry(x, z, h) || w.slope(x, z) > .4 || !this.open(x, z, 2)) return; const n = 5 + Math.random() * 9 | 0;
    this.flocks.push({ kind: this.c.birds[0], x, z, y: h, up: 0, t: 0, yaw: 0, turn: (Math.random() - .5) * .5, all: Array.from({ length: n }, () => { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 4.5, X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d; return { dx: Math.sin(a) * d, dz: Math.cos(a) * d, y: this.standOn(X, Z), yaw: Math.random() * 6.283, p: Math.random() * 6.283, lag: Math.random() * .7 }; }) });
  }

  // ---- stages ------------------------------------------------------------------------
  // The road is closed for a stage: no traffic at all, and people come to watch at the bends and the jumps.
  close(st) {
    this.shut = st; this.cars.length = 0; const r = st.road, len = r.closed ? this.togo(r, st.start, 1, st.cps.at(-1)) || r.n : st.cps.at(-1) - st.start; this.folk = this.folk.filter(p => p.does === 'fan' && !p.guest); if (!this.c.people) return;
    const add = (i, off) => { const p = this.spot(r, i, off), w = this.w, h = this.standOn(p.x, p.z), q = w.roadAt(p.x, p.z, 30, 0); if (q && q.dist < q.road.half + 2 || r.bridge?.[p.i] || !this.dry(p.x, p.z, h) || w.slope(p.x, p.z) > .7 || !this.open(p.x, p.z, .6)) return; const f = this.person(p.x, p.z, 'fan'); f.guest = true; f.home = [p.x, p.z]; f.y = h; const c = this.spot(r, i); f.yaw = f.face = Math.atan2(c.x - p.x, c.z - p.z); this.folk.push(f); };
    for (const m of (r.notes ??= this.w.paceNotes(r))) { if (this.folk.length > 260) break; const mid = r.wrap(Math.round((m.a + m.b) / 2)); if (this.togo(r, st.start, 1, mid) > len || !m.jump && m.grade > 4) continue; const n = m.jump ? 6 : 3 + hash2(m.a, r.id) * 6 | 0; for (let k = 0; k < n; k++) add(mid + (Math.random() - .5) * 9, (m.jump ? k & 1 ? 1 : -1 : m.left ? 1 : -1) * (r.half + 3.4 + Math.random() * 3)); }      // on the inside of a bend, where cars do not slide to
    for (let d = 20; d < len && this.folk.length < 340; d += Math.round(26 / r.step)) { const i = r.wrap(Math.round(st.start + d)); if (this.c.busy(this.w, r.x[i], r.z[i], null) < .6 && hash2(i, r.id) > .12) continue; const n = 1 + hash2(r.id, i) * 4 | 0, e = hash2(i, 7) < .5 ? 1 : -1; for (let k = 0; k < n; k++) add(i + (Math.random() - .5) * 5, e * (r.half + 3.2 + Math.random() * 2.5)); }      // and in front of the houses
    if (this.w.big) for (const i of [st.start, st.cps.at(-1)]) for (let k = 0; k < 14; k++) add(i + (Math.random() - .5) * 9, (k & 1 ? 1 : -1) * (r.half + 2.8 + Math.random() * 3));
  }
  reopen() { this.shut = null; }
  // Give a car that has just been put on the road some space.
  room(x, z) { this.cars = this.cars.filter(c => Math.hypot(c.x - x, c.z - z) > 22); }
  say(what, x, z, y, o) { if (this.events.length < 20) this.events.push({ what, x, z, y, ...o }); }

  // ---- moving ------------------------------------------------------------------------
  // eye: which way the camera looks. night: 0 to 1.
  step(dt, car, { eye = car.yaw, night = 0 } = {}) {
    this.time += dt; this.eye = eye; const C = this.c, w = this.w, moved = !this.at || Math.hypot(car.x - this.at[0], car.z - this.at[1]) > 90; this.at = [car.x, car.z]; const level = w.level; if (w.big) w.level = null;
    if (moved) { this.cars.length = this.herds.length = this.flocks.length = 0; this.folk = this.folk.filter(p => p.does === 'fan'); }
    const far = (o, d) => Math.hypot(o.x - car.x, o.z - car.z) > d, many = moved ? 500 : 5, flow = C.flow?.(w, car.x, car.z) ?? 1, late = C.late ? 1 : 1 - night * .45, busy = C.people ? C.busy(w, car.x, car.z, null) : 0; this.bustle = lerp(this.bustle ?? busy, busy, moved ? 1 : damp(.5, dt));
    this.cars = this.cars.filter(c => !c.gone && !far(c, 340)); const want = this.shut ? 0 : C.cars * TRAFFIC[this.traffic] * flow * late; if (this.cars.length > want + 14) { const i = this.cars.findIndex(c => far(c, 160)); if (i >= 0) this.cars.splice(i, 1); } for (let i = 0; i < many && this.cars.length < want; i++) this.addCar(car, moved);
    this.folk = this.folk.filter(p => p.does === 'fan' && !p.guest ? this.peopled : this.peopled && !(p.guest ? !this.shut && far(p, 260) : far(p, 195))); const crowd = this.folk.reduce((n, p) => n + (p.does !== 'fan'), 0), folks = this.peopled ? (C.people || 0) * lerp(.15, 1, this.bustle) * late : 0; for (let i = 0, n = crowd; i < many && n < folks; i++) { const m = this.folk.length; this.addFolk(car, moved); n += this.folk.length - m; }
    this.herds = this.herds.filter(h => this.peopled && !far(h, 290)); this.flocks = this.flocks.filter(f => this.peopled && !far(f, 250)); if (this.peopled) { for (let i = 0; i < (moved ? 40 : 1); i++) if (C.herds.length) this.addHerd(car, moved); for (let i = 0; i < (moved ? 9 : 1); i++) if (C.birds && this.flocks.length < C.birds[1]) this.addFlock(car, moved); }
    this.gap = 9; for (const c of this.cars) this.drive(c, dt, car); this.pile(); this.cheer = 0; for (const p of this.folk) this.live(p, dt, car); for (const h of this.herds) this.roam(h, dt, car); for (const f of this.flocks) this.fly(f, dt, car); if (w.big) w.level = level;
  }
  // Is something in the way? Looks along the path, not along the bonnet, so parked cars round the corner do not count.
  drive(c, dt, car) {
    const K = c.K, near = Math.hypot(c.x - car.x, c.z - car.z); c.horn -= dt; c.free -= dt;
    if (near < 14) { const dx = car.x - c.x, dz = car.z - c.z, S = Math.sin(c.yaw), Q = Math.cos(c.yaw); if (Math.abs(car.y - c.y) < 2.5) this.gap = Math.min(this.gap, Math.hypot(Math.max(0, Math.abs(dx * Q - dz * S) - K.W), Math.max(0, Math.abs(dx * S + dz * Q) - K.L)) - car.c.w); }
    if (c.state === 'wreck') return this.wreck(c, dt); if (c.state === 'hit') return this.tumble(c, dt, car); if (c.state === 'stunned') { c.brake = true; if ((c.stun -= dt) < 0) { c.state = 'go'; c.v = 0; if (near < 60) this.toot(c, .9); } return; }
    if (!c.plan) this.plan(c); const reach = clamp(c.v * c.v / 7 + 9, 12, 60) + K.L; let top = this.c.pace(c.road, c.road.wrap(Math.floor(c.s))) * c.temper * (K.slow ?? 1); if (K.top) top = Math.min(top, K.top * c.temper); let v = top, stop = null;
    if (c.plan && c.plan.cos < .8) { const d = this.togo(c.road, c.s, c.dir, c.plan.at) * c.road.step; v = Math.min(v, Math.sqrt((c.plan.cos > .3 ? 7 : 5) ** 2 + 5 * Math.max(0, d - 5))); }
    for (const o of this.stops(c.road)) { const d = this.togo(c.road, c.s, c.dir, o.i) * c.road.step - 7 - K.L; if (d < 0 || d > reach + 10 || K.soft && !o.s.g) continue; if (!o.s.g) v = Math.min(v, Math.sqrt(5 + 5 * d)); else { const g = this.light(o.s.g, c.yaw); if (g === 2 || g === 1 && d > c.v * 1.2) v = Math.min(v, d < 1 ? 0 : Math.sqrt(5 * (d - .8))); } }
    const by = []; for (const o of this.cars) if (o !== c && Math.abs(o.y - c.y) < 3 && Math.hypot(o.x - c.x, o.z - c.z) < reach + o.K.L + 4) by.push(o); const mine = near < reach + 8 && Math.abs(car.y - c.y) < 3, walkers = near < 230 ? this.folk.filter(p => Math.abs(p.x - c.x) < reach && Math.abs(p.z - c.z) < reach && p.hop <= 0) : [];
    const S = Math.sin(car.yaw), Q = Math.cos(car.yaw), len = Math.max(0, car.c.len - car.c.w); let you = false, queue = false;
    for (let d = Math.min(3, K.L); d < reach && stop === null; d += 2.6) {
      const p = this.ahead(c, d), bend = Math.abs(p.road.curv[p.i]); if (bend > .004) v = Math.min(v, Math.sqrt(3.4 / bend + 4 * d));
      if (mine) for (const e of [-len, 0, len]) if (Math.hypot(car.x + S * e - p.x, car.z + Q * e - p.z) < K.W + car.c.w + .15) { you = true; stop = [d - K.L - car.c.len * .6, Math.max(0, car.vx * p.tx * p.dir + car.vz * p.tz * p.dir)]; break; }
      if (stop === null) for (const o of by) { const f = Math.sin(o.yaw), g = Math.cos(o.yaw), same = f * p.tx * p.dir + g * p.tz * p.dir > .6; if (c.free > 0 && !same || c.id > o.id && Math.hypot(o.x - c.x, o.z - c.z) < 2.5) continue; const dx = p.x - o.x, dz = p.z - o.z, a = clamp(dx * f + dz * g, -o.K.L + o.K.W, o.K.L - o.K.W); if (Math.hypot(dx - f * a, dz - g * a) < K.W + o.K.W + .1) { const along = f * p.tx * p.dir + g * p.tz * p.dir; stop = [d - K.L - .8, Math.max(0, o.v * along)]; queue = along > .6; break; } }
      if (stop === null) for (const o of walkers) if (Math.hypot(o.x - p.x, o.z - p.z) < K.W + .45) { stop = [d - K.L - .6, 0]; break; }
    }
    if (stop) v = Math.min(v, Math.sqrt(stop[1] ** 2 * .9 + 7 * Math.max(0, stop[0] - 1.6)));
    // You are in the way: hoot, and after a while go round. Coming straight at them: hoot and make room.
    c.wait = c.v < .6 && stop ? c.wait + dt : c.v > 2 ? 0 : c.wait; if (you) {
      const head = car.vx * Math.sin(c.yaw) + car.vz * Math.cos(c.yaw); if (head < -6 && near < 46) { c.swTo = Math.sign(this.lane(c.road, c.dir, c) || this.c.keep) * 1.5; c.swT = 1.6; if (c.horn < 0) this.toot(c, 1.1); } else if (c.wait > 1.8 && c.horn < 0) this.toot(c, .35 + Math.random() * .5);
      if (c.wait > 3.4 && c.swT <= 0) { const l = this.lane(c.road, c.dir, c), p = this.spot(c.road, c.s), at = (car.x - p.x) * p.tz - (car.z - p.z) * p.tx, room = K.W + car.c.w + .55, side = Math.sign(l) || this.c.keep * c.dir, own = at + side * room; c.swTo = (Math.abs(own) < c.road.half + 1.2 ? own : at - side * room) - l; c.swT = 5; }      // on its own side, over the verge, if there is room for that
    } else if (c.wait > 5 + c.id % 5 && !queue) { c.free = 3.5; c.wait = 0; }                          // two cars waiting for each other: one of them goes
    if (c.swT > 0) c.swT -= dt; else c.swTo = 0; c.sw += clamp(c.swTo - c.sw, -2.6 * dt, 2.6 * dt);
    c.brake = v < c.v - .6 || c.v < .4; c.v = Math.max(0, c.v + clamp(v - c.v, -8.5 * dt, 2.4 * dt)); if (c.v < .15 && v < .3) c.v = 0;
    // Steer for a point further on. That rounds off junctions and brings a car back that was pushed aside.
    const L = clamp(3 + c.v * .5, 4.2, 13), t = this.ahead(c, L), e = wrapAngle(Math.atan2(t.x - c.x, t.z - c.z) - c.yaw), turn = clamp(c.v * 2 * Math.sin(clamp(e, -1.5, 1.5)) / L, -c.v / 3.6, c.v / 3.6); c.yaw += turn * dt; c.turn = turn; c.x += Math.sin(c.yaw) * c.v * dt; c.z += Math.cos(c.yaw) * c.v * dt; c.spin += c.v * dt;
    const r = c.road, p = this.spot(r, c.s, this.lane(r, c.dir, c) + c.sw), along = ((c.x - p.x) * p.tx + (c.z - p.z) * p.tz) * c.dir, off = Math.abs((c.x - p.x) * p.tz - (c.z - p.z) * p.tx), go = clamp(along, 0, c.v * dt * 1.5 + .3) / r.step;
    if (c.plan && go >= this.togo(r, c.s, c.dir, c.plan.at)) { const q = c.plan; c.road = q.road; c.s = q.i; c.dir = q.dir; c.plan = null; this.plan(c); } else { c.s += go * c.dir; if (r.closed) c.s = (c.s + r.n) % r.n; }
    if (!c.plan && !c.road.closed && (c.dir > 0 ? c.road.n - 1 - c.s : c.s) < 3) { if (near > 90 || this.oneWay(c.road)) c.gone = true; else { c.dir *= -1; this.plan(c); } }      // a dead end: turn round
    c.lost = off > 9 || c.v < .3 ? c.lost + dt : 0; if (c.lost > 22 && near > 70) c.gone = true;
    const f = this.spot(c.road, c.s + c.dir * K.L * .6 / c.road.step), b = this.spot(c.road, c.s - c.dir * K.L * .6 / c.road.step); this.settle(c, (f.y + b.y) / 2, Math.atan2(f.y - b.y, K.L * 1.2), dt, off); if (K.soft) this.shy(c, dt, car);
    c.vx = Math.sin(c.yaw) * c.v; c.vz = Math.cos(c.yaw) * c.v;
  }
  settle(c, y, pitch, dt, off) { if (off > c.road.half + 1.5 && !c.road.bridge?.[c.road.wrap(Math.floor(c.s))]) { y = this.w.terrain(c.x, c.z); pitch = 0; } y += .06; c.y = Math.abs(y - c.y) > 2.5 ? y : c.y + (y - c.y) * damp(14, dt); c.pitch += (pitch - c.pitch) * damp(9, dt); }
  toot(c, long) { if (c.K.soft && c.kind !== 'snowmobile') { if (c.kind === 'bike') this.say('bell', c.x, c.z, c.y); c.horn = 4; return; } c.horn = 3 + Math.random() * 5; this.say('horn', c.x, c.z, c.y, { long, low: c.K.m > 2.5, id: c.id }); }
  // Riders move over to the edge, and beyond it, before you reach them.
  shy(c, dt, car) {
    const dx = c.x - car.x, dz = c.z - car.z, d = Math.hypot(dx, dz); if (d > 40 || Math.abs(c.y - car.y) > 3) return; const k = this.danger(c, car, 1.8, c.K.W); if (k) { const side = Math.sign(this.lane(c.road, c.dir, c) || k); c.swTo = side * (c.K.edge ? 1.8 : c.road.half * .5 + 1.4); c.swT = 1.5; c.sw += clamp(c.swTo - c.sw, -6 * dt, 6 * dt); }
    const p = this.push(c, car, c.K.W + .3, c.K.L * .7); if (p) { c.x += p[0]; c.z += p[1]; }
  }
  // Will you come past within reach in the next t seconds? Which side of you: 1 left, -1 right.
  danger(p, car, t, r) { const dx = p.x - car.x, dz = p.z - car.z, v2 = car.vx * car.vx + car.vz * car.vz; if (v2 < 9) return 0; const k = (dx * car.vx + dz * car.vz) / v2; if (k < -.05 || k > t) return 0; const side = (dx * car.vz - dz * car.vx) / Math.sqrt(v2); return Math.abs(side) < car.c.w + r + .8 ? side < 0 ? -1 : 1 : 0; }
  // Nobody is ever run over: whoever is still where the car is going to be is moved out from under it, sideways.
  push(p, car, r, l = r) { if (Math.abs(p.y - car.y) > 2.4) return null; const S = Math.sin(car.yaw), C = Math.cos(car.yaw), dx = p.x - car.x, dz = p.z - car.z, f = dx * S + dz * C, s = dx * C - dz * S, W = car.c.w + r; if (Math.abs(f) > car.c.len + l || Math.abs(s) > W) return null; const m = (s < 0 ? -W : W) - s; return [C * m, -S * m]; }

  // ---- crashes -------------------------------------------------------------------------
  // Called for every step of the car's physics: you and the traffic, two solid boxes that push each other away.
  touch(car) {
    const c1 = car.c, m1 = c1.w * c1.len * .7, S = Math.sin(car.yaw), C = Math.cos(car.yaw), reach = Math.max(.2, c1.len - c1.w * .8);
    for (const c of this.cars) {
      const K = c.K; if (K.soft || Math.abs(c.x - car.x) > 11 || Math.abs(c.z - car.z) > 11) continue; const tall = K.m > 2.5 ? 3 : 1.5; if (car.y - c1.cg > c.y + tall - .25 || car.y < c.y - 1.2) continue; const s = Math.sin(c.yaw), q = Math.cos(c.yaw);
      for (const lz of c1.len > 3 ? [reach, reach / 2, 0, -reach / 2, -reach] : [reach, 0, -reach]) {
        const dx = car.x + S * lz - c.x, dz = car.z + C * lz - c.z, l = dx * q - dz * s, f = dx * s + dz * q; let dl = l - clamp(l, -K.W, K.W), df = f - clamp(f, -K.L, K.L), pen; const d = Math.hypot(dl, df);
        if (d > 0) { dl /= d; df /= d; pen = c1.w - d; } else { const a = K.W - Math.abs(l), b = K.L - Math.abs(f); if (a < b) { dl = Math.sign(l) || 1; df = 0; pen = a + c1.w; } else { dl = 0; df = Math.sign(f) || 1; pen = b + c1.w; } } if (pen <= 0) continue;
        const nx = dl * q + df * s, nz = -dl * s + df * q, share = K.m / (m1 + K.m); car.x += nx * pen * share; car.z += nz * pen * share; c.x -= nx * pen * (1 - share); c.z -= nz * pen * (1 - share);
        const vn = (car.vx - c.vx) * nx + (car.vz - c.vz) * nz; if (vn >= 0) continue; const j = -1.2 * vn / (1 / m1 + 1 / K.m), arm = lz * (C * nx - S * nz), at = dx * nz - dz * nx;
        car.vx += nx * j / m1; car.vz += nz * j / m1; car.r = clamp(car.r + arm * j / m1 / c1.inertia, -3, 3); car.hit = Math.max(car.hit, -vn * share); if (!(this.struck?.[1] > -vn * share)) this.struck = [c, -vn * share];
        c.vx -= nx * j / K.m; c.vz -= nz * j / K.m; if (c.state !== 'wreck' && (-vn > 1.5 || c.state === 'hit')) { c.r = clamp((c.r || 0) + at * j / K.m / (K.L * K.L), -3.5, 3.5); if (c.state !== 'hit') { c.state = 'hit'; this.say('crash', c.x, c.z, c.y, { v: -vn }); } c.hurt = Math.max(c.hurt, -vn); }
      }
    }
  }
  // Blown up, together with you: into the air, over, and burnt out. It is cleared away when you are back on the road.
  blow(c) { if (c.state === 'wreck') return; c.state = 'wreck'; c.boom = { t: -.14, side: Math.random() < .5 ? 1 : -1 }; c.vx *= .4; c.vz *= .4; c.brake = false; c.plan = null; }
  wreck(c, dt) { const b = c.boom, k = Math.exp(-1.8 * dt), x = c.x + c.vx * dt, z = c.z + c.vz * dt; b.t += dt; c.vx *= k; c.vz *= k; c.yaw += (c.r || 0) * dt; c.r = (c.r || 0) * k; if (this.open(x, z, c.K.W)) { c.x = x; c.z = z; } else c.vx = c.vz = 0; c.v = Math.hypot(c.vx, c.vz); const p = this.spot(c.road, c.s); this.settle(c, p.y, 0, dt, Math.abs((c.x - p.x) * p.tz - (c.z - p.z) * p.tx)); if (b.t > 7) c.gone = true; }
  // Knocked off its line: slides, turns, stops, thinks about it for a moment and carries on.
  tumble(c, dt, car) {
    const S = Math.sin(c.yaw), C = Math.cos(c.yaw); let f = c.vx * S + c.vz * C, l = c.vx * C - c.vz * S; f -= clamp(f, -4.5 * dt, 4.5 * dt); l -= clamp(l, -9 * dt, 9 * dt); c.vx = S * f + C * l; c.vz = C * f - S * l; c.r *= Math.exp(-1.6 * dt); const x = c.x + c.vx * dt, z = c.z + c.vz * dt; c.brake = true;
    if (this.open(x, z, c.K.W)) { c.x = x; c.z = z; } else { c.vx *= -.3; c.vz *= -.3; } c.yaw += c.r * dt; c.v = Math.hypot(c.vx, c.vz); c.spin += f * dt; const p = this.spot(c.road, c.s), off = Math.abs((c.x - p.x) * p.tz - (c.z - p.z) * p.tx), along = ((c.x - p.x) * p.tx + (c.z - p.z) * p.tz) / c.road.step; if (!c.plan || Math.sign(along) !== c.dir || Math.abs(along) < this.togo(c.road, c.s, c.dir, c.plan.at)) c.s += clamp(along, -.6, .6); if (c.road.closed) c.s = (c.s + c.road.n) % c.road.n;
    this.settle(c, this.spot(c.road, c.s).y, 0, dt, off); if (c.v < .4 && Math.abs(c.r) < .3) { c.state = 'stunned'; c.vx = c.vz = c.v = c.r = 0; c.stun = 1.5 + Math.random() * 2 + c.hurt * .15; c.plan = null; if (c.hurt > 13) c.stun = 1e9; }      // too badly hurt to go on
  }
  // Traffic that has been hit hits the next one.
  pile() { for (const a of this.cars) if (a.state === 'hit') for (const b of this.cars) { if (a === b || b.K.soft || Math.abs(a.y - b.y) > 2) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, R = (a.K.W + b.K.W) * .6 + (a.K.L + b.K.L) * .3; if (d > R) continue; const nx = dx / d, nz = dz / d, v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz, k = a.K.m / (a.K.m + b.K.m); b.x += nx * (R - d) * k; b.z += nz * (R - d) * k; a.x -= nx * (R - d) * (1 - k); a.z -= nz * (R - d) * (1 - k); if (v < 1) continue; a.vx -= nx * v * (1 - k); a.vz -= nz * v * (1 - k); b.vx += nx * v * k; b.vz += nz * v * k; if (b.state !== 'hit' && b.state !== 'wreck') { b.state = 'hit'; b.r = Math.random() - .5; this.say('crash', b.x, b.z, b.y, { v }); } b.hurt = Math.max(b.hurt, v); } }

  // ---- people ----------------------------------------------------------------------------
  // hop: still jumping aside. dx, dz: how far they were moved from where they want to be. cross: shaking a fist.
  live(p, dt, car) {
    const near = Math.hypot(p.x - car.x, p.z - car.z); if (near > 210) return; p.t += dt; const moon = this.c.who === 'suit' ? .45 : 1, level = Math.abs(p.y - car.y) < 3;
    if (p.hop > 0) { p.hop -= dt; p.dx += p.hx * dt; p.dz += p.hz * dt; if (p.hop <= 0) p.cross = 2.4; }
    else if (near < 60 && level) { const k = this.danger(p, car, .95, .4); if (k) { const l = car.speed || 1; p.hop = .5 / moon; p.hx = car.vz / l * k * 5.2; p.hz = -car.vx / l * k * 5.2; p.miss ??= near; this.yell(p, 'Scare'); } }
    if (p.miss !== undefined) { if (near < p.miss) p.miss = near; else if (near > p.miss + 2) { if (p.miss < car.c.len + 2.5) this.yell(p, 'Angry'); p.miss = undefined; } }      // it has gone past: how close was that?
    const home = () => { const d = Math.hypot(p.dx, p.dz); if (d < .05 || p.cross > 0) return; const k = Math.min(1, 1.5 * dt / d); p.dx -= p.dx * k; p.dz -= p.dz * k; p.back = Math.atan2(-p.dx, -p.dz); p.walk += dt * 1.5; };
    p.cross -= dt; let x, z, face = p.face, off = 9; p.back = undefined; if (p.hop <= 0) home();
    if (p.does === 'walk') {
      const r = p.road; if (p.hop <= 0 && p.cross <= 0) { p.s += p.dir * p.v * dt / r.step; p.walk += p.v * dt; } if (r.closed) p.s = (p.s + r.n) % r.n; else if (p.s < 1 || p.s > r.n - 2) { p.dir *= -1; p.s = clamp(p.s, 1, r.n - 2); } const q = this.spot(r, p.s, p.off); x = q.x; z = q.z; face = Math.atan2(q.tx * p.dir, q.tz * p.dir); off = p.off;
      if (p.t > p.look) { p.look = p.t + .6; const n = this.spot(r, p.s + p.dir * 1.6 / r.step, p.off); if (r.bridge?.[n.i] || !this.open(n.x, n.z, .3, false) || !this.dry(n.x, n.z, this.w.terrain(n.x, n.z))) p.dir *= -1; }
    } else { [x, z] = p.home; if (p.does === 'fan' && near < 75) { if (near > 2) face = Math.atan2(car.x - p.x, car.z - p.z); if (car.speed > 7) { p.wild = 1.5; } } p.wild = (p.wild || 0) - dt; if (p.wild > 0) this.cheer += clamp(1 - near / 80, 0, 1); }
    if (p.cross > 0) face = Math.atan2(car.x - p.x, car.z - p.z); else if (p.back !== undefined) face = p.back;
    p.x = x + p.dx; p.z = z + p.dz; if (level) { const k = this.push(p, car, .35); if (k) { p.x += k[0]; p.z += k[1]; p.dx += k[0]; p.dz += k[1]; if (car.speed > 2 && p.hop <= 0) { p.hop = .3; p.miss ??= near; const l = Math.hypot(k[0], k[1]) || 1; p.hx = k[0] / l * 4; p.hz = k[1] / l * 4; } } }
    p.yaw += wrapAngle(face - p.yaw) * damp(8, dt); const moving = p.does === 'walk' || p.hop > 0 || Math.hypot(p.dx, p.dz) > .05; if (moving || !p.set) { p.set = 1; const h = p.does === 'walk' && this.w.big && Math.hypot(p.dx, p.dz) < .3 ? this.height(p.x, p.z, { road: p.road, i: p.road.wrap(Math.floor(p.s)), y: this.spot(p.road, p.s).y }, off) : this.standOn(p.x, p.z); p.y += clamp(h - p.y, -6 * dt, 6 * dt); if (Math.abs(h - p.y) > 1.5) p.y = h; }
  }
  // Somebody who had to jump screams, and shouts after the car once it has gone past, if it was really close. One of each at a time, however many jumped.
  yell(p, how) { const r = this.hoarse ??= {}; if (this.time < (r[how] || 0)) return; r[how] = this.time + (how === 'Scare' ? 3 : 5) + Math.random() * 2; this.say('yell', p.x, p.z, p.y, { how }); }
  // ---- animals and birds --------------------------------------------------------------------
  roam(h, dt, car) {
    const B = BEASTS[h.kind], w = this.w; for (const a of h.all) {
      const dx = a.x - car.x, dz = a.z - car.z, d = Math.hypot(dx, dz); if (d > 260) continue; a.t -= dt; const scare = Math.abs(a.y - car.y) < 8 && d < 9 + car.speed * 1.1 && car.speed > 3;
      if (scare && !(a.run > 0)) { if (B.call && Math.random() < .25) this.say(B.call, a.x, a.z, a.y); a.way = Math.atan2(dx, dz) + (Math.random() - .5) * 1.1; } if (scare) a.run = 1.6 + Math.random(); a.run = (a.run || 0) - dt;
      if (a.run > 0) { a.graze = false; a.to = null; a.v += (B.v - a.v) * damp(3, dt); } else {
        if (a.t < 0) { a.t = 4 + Math.random() * 9; if (Math.random() < .5) { const g = Math.random() * 6.283, l = Math.random() * 9; a.to = [h.x + Math.sin(g) * l, h.z + Math.cos(g) * l]; } if (B.call && d < 70 && Math.random() < .12) this.say(B.call, a.x, a.z, a.y); }
        if (a.to && Math.hypot(a.to[0] - a.x, a.to[1] - a.z) < 1) a.to = null; a.way = a.to ? Math.atan2(a.to[0] - a.x, a.to[1] - a.z) : a.yaw; a.v += ((a.to ? .9 : 0) - a.v) * damp(3, dt); a.graze = !a.to;
      }
      if (a.v > .05) {
        a.yaw += clamp(wrapAngle(a.way - a.yaw), -4 * dt, 4 * dt); const x = a.x + Math.sin(a.yaw) * a.v * dt, z = a.z + Math.cos(a.yaw) * a.v * dt, X = x + Math.sin(a.yaw) * 1.5, Z = z + Math.cos(a.yaw) * 1.5; a.walk += a.v * dt;
        if (this.open(X, Z, B.r) && this.dry(X, Z, w.terrain(X, Z)) && w.slope(X, Z) < .9) { a.x = x; a.z = z; } else { a.way = a.yaw + 2 + Math.random(); a.yaw += 1.5 * dt; a.to = null; } a.y = this.standOn(a.x, a.z);
      }
      const k = this.push(a, car, B.r); if (k) { a.x += k[0]; a.z += k[1]; a.run = 1.5; a.way = Math.atan2(k[0], k[1]); }
    }
  }
  fly(f, dt, car) {
    f.t += dt; if (!f.up) { const d = Math.hypot(f.x - car.x, f.z - car.z); if (d < 13 + car.speed * .55 && car.speed > 1.5) { f.up = .01; f.t = 0; f.yaw = Math.atan2(f.x - car.x, f.z - car.z) + (Math.random() - .5); this.say('flap', f.x, f.z, f.y); } return; }
    f.yaw += f.turn * dt; f.up = Math.min(26, f.up + dt * (f.t < .7 ? 3 : 5)); const v = Math.min(11, 3 + f.t * 6); f.x += Math.sin(f.yaw) * v * dt; f.z += Math.cos(f.yaw) * v * dt;
  }
  // For the autopilot: what is in its lane, as [metres, its speed], or null.
  before(car, road, dir) { let best = null; const S = Math.sin(car.yaw), C = Math.cos(car.yaw); for (const c of this.cars) { const dx = c.x - car.x, dz = c.z - car.z, f = dx * S + dz * C, l = dx * C - dz * S; if (f < 0 || f > 60 || Math.abs(l) > c.K.W + car.c.w + .3 + f * .02 || Math.abs(c.y - car.y) > 3) continue; const g = f - c.K.L - car.c.len; if (!best || g < best[0]) best = [g, c.vx * S + c.vz * C]; } return best; }
}

// ---- drawing -------------------------------------------------------------------------------------
const PAINT_OF = { taxi: [[236, 184, 40], [40, 120, 74], [30, 32, 38]], lorry: [[232, 232, 228], [44, 92, 150], [176, 46, 40]], bus: [[60, 130, 120], [214, 90, 50], [226, 224, 214]], camper: [[236, 232, 220]], tractor: [[176, 40, 32], [48, 116, 56]], rover: [[224, 226, 232], [230, 150, 60]], snowmobile: [[210, 50, 40], [40, 90, 190], [240, 180, 40]] };
const ANY_PAINT = [[208, 210, 214], [236, 236, 232], [44, 46, 52], [122, 128, 136], [166, 40, 36], [38, 72, 134], [54, 92, 72], [186, 158, 112], [96, 132, 160]];
const BIRD = { gull: [[236, 238, 242], .55, 1], crow: [[34, 34, 40], .42, 1], vulture: [[48, 38, 34], 1.05, .25], ibis: [[240, 236, 226], .6, .8] };

class Cast {
  constructor(gfx) { this.gfx = gfx; this.kept = new Map(); this.dyn = new Mesh(6000); this.dark = new Mesh(2000); this.glow = new Mesh(600); this.beams = [0, 1, 2, 3].map(() => ({ car: null, k: 0 })); }
  // Real beams for the four cars whose light you see most of; the others get a pale patch on the road. A beam fades in and out, and the patch the other way round. Before anything is drawn.
  lamps(life, cam, sky, dt) {
    const E = cam.pos, F = this.gfx.fwd, held = c => this.beams.some(b => b.car === c), on = c => c.state !== 'wreck' && (!c.K.soft || c.kind === 'snowmobile'), want = sky.lights <= .2 ? [] : life.cars.filter(on).map(c => { const s = Math.sin(c.yaw), q = Math.cos(c.yaw), dx = c.x - E[0], dz = c.z - E[2], X = dx + s * 16, Z = dz + q * 16; return [Math.min(Math.hypot(dx, dz), Math.hypot(X, Z)) - (held(c) ? 10 : 0) + (Math.max(dx * F[0] + dz * F[2], X * F[0] + Z * F[2]) < -6 ? 60 : 0), c]; }).filter(q => q[0] < 95).sort((a, b) => a[0] - b[0]).slice(0, 4).map(q => q[1]), out = [];
    for (const b of this.beams) {
      if (b.car && !life.cars.includes(b.car)) b.car = null; if (!b.car) { b.car = want.find(c => !held(c)) ?? null; b.k = 0; if (!b.car) continue; }
      const c = b.car, { L, m } = c.K, s = Math.sin(c.yaw), q = Math.cos(c.yaw), up = Math.sin(c.pitch), y = m > 2.5 ? .85 : .68, p = (f, h) => [c.x + s * f, c.y + h + up * f, c.z + q * f]; b.k = clamp(b.k + (want.includes(c) ? dt : -dt) * 3, 0, 1); c.beam = b.k; if (b.k <= 0 && !want.includes(c)) { b.car = null; continue; }
      out.push({ at: p(L + .1, y), aim: [s, up - .085, q], power: sky.lights * b.k, back: p(-L - .1, y), red: c.kind === 'snowmobile' ? 0 : sky.lights * b.k * (c.brake ? .8 : .36) });
    } this.gfx.traffic(out);
  }
  keep(k, make) { let m = this.kept.get(k); if (!m) this.kept.set(k, m = this.gfx.upload(make())); return m; }

  // ---- the vehicles. Their own space: x left, y up from the road, z forward.
  body(kind, col) {
    const m = new Mesh(400), K = DRIVERS_OF[kind] ?? { W: .3, L: .5, r: 0, at: [] }, { W, L } = K, k = new Kit(m, 0, 0, 0, 0), glass = [38, 52, 68], dim = grey(28), q = (a, b, c, d, l, c2) => m.quad(a, b, c, d, l, c2);
    const lamps = (y, h = .13, x0 = .92, x1 = .52) => { for (const e of [1, -1]) { q([e * W * x0, y + h, L + .012], [e * W * x1, y + h, L + .012], [e * W * x1, y, L + .012], [e * W * x0, y, L + .012], T.lamp); q([e * W * x0, y + h + .06, -L - .012], [e * W * x1, y + h + .06, -L - .012], [e * W * x1, y, -L - .012], [e * W * x0, y, -L - .012], T.white, [126, 24, 20]); } };
    const arches = () => { for (const z of K.at) for (const e of [1, -1]) { const r = K.r * 1.2; q([e * (W + .006), K.r * 2.05, z - r * .75], [e * (W + .006), K.r * 2.05, z + r * .75], [e * (W + .006), .26, z + r], [e * (W + .006), .26, z - r], T.white, [16, 16, 20]); } };
    // An ordinary car: belt line from tail to nose, glass and a roof on top. panel: a van, painted where the others have glass.
    const shell = ({ belt, roof, nose, tail = belt, cab: [rb, rt, ft, fb], bed, panel }) => {
      const R = W * .8, line = [[-L, tail], [rb, belt], [fb, belt], [L, nose]], sill = .28;
      for (const e of [1, -1]) { const s = e > 0 ? 1 : .8; for (let i = 0; i < 3; i++) { const [a, y0] = line[i], [b, y1] = line[i + 1]; q([W * e, y0, a], [W * e, y1, b], [W * e, sill, b], [W * e, sill, a], T.white, tone(col, .92 * s)); }
        q([W * e, belt, rb], [R * e, roof, rt], [R * e, roof, ft], [W * e, belt, fb], T.white, panel ? tone(col, .98 * s) : glass); const mid = (rt + ft) / 2 - .1; if (panel) q([(W + .005) * e - .02 * e, belt + .04, ft - .75], [(R + .03) * e, roof - .14, ft - .75], [(R + .03) * e, roof - .14, ft - .02], [(W + .005) * e - .02 * e, belt + .04, fb - .12], T.white, glass); else q([(W + .005) * e, belt, mid], [(R + .012) * e, roof, mid], [(R + .012) * e, roof, mid + .1], [(W + .005) * e, belt, mid + .1], T.white, tone(col, .9 * s)); }
      const strip = (a, wa, b, wb, c) => q([wa, a[1], a[0]], [-wa, a[1], a[0]], [-wb, b[1], b[0]], [wb, b[1], b[0]], T.white, c); strip([fb, belt], W, [L, nose], W, tone(col, 1.04)); strip([ft, roof], R, [fb, belt], W, [66, 88, 108]); strip([rt, roof], R, [ft, roof], R, tone(col, 1.08)); strip([rb, belt], W, [rt, roof], R, panel ? tone(col, .86) : [36, 48, 62]); strip([-L, tail], W, [rb, belt], W, bed ? grey(36) : tone(col, 1));
      if (bed) for (const e of [1, -1]) k.box(e > 0 ? W - .1 : -W, belt - .02, -L, e > 0 ? W : -W + .1, belt + .06, rb, T.white, tone(col, .9)); q([W, tail, -L], [-W, tail, -L], [-W, sill, -L], [W, sill, -L], T.white, tone(col, .78)); q([W, nose, L], [-W, nose, L], [-W, sill, L], [W, sill, L], T.white, tone(col, .9)); q([W * .45, nose - .06, L + .008], [-W * .45, nose - .06, L + .008], [-W * .45, nose - .24, L + .008], [W * .45, nose - .24, L + .008], T.white, dim); q([.26, tail - .24, -L - .01], [-.26, tail - .24, -L - .01], [-.26, tail - .36, -L - .01], [.26, tail - .36, -L - .01], T.white, [226, 222, 196]);
      q([W, sill, -L], [W, sill, L], [-W, sill, L], [-W, sill, -L], T.white, grey(22)); for (const s of [1, -1]) k.box(-W * .98, .3, s > 0 ? L - .02 : -L - .07, W * .98, .46, s > 0 ? L + .07 : -L + .02, T.white, grey(52)); lamps(Math.min(nose, tail) - .26); arches(); for (const e of [1, -1]) k.box(e > 0 ? W : -W - .16, belt + .02, fb - .3, e > 0 ? W + .16 : -W, belt + .14, fb - .18, T.white, tone(col, .7));
    };
    const crate = (z0, z1, y0, y1, c, w = W) => k.box(-w, y0, z0, w, y1, z1, T.white, c), pane = (z0, z1, y0, y1, w = W) => { for (const e of [1, -1]) q([e * (w + .01), y1, z0], [e * (w + .01), y1, z1], [e * (w + .01), y0, z1], [e * (w + .01), y0, z0], T.white, glass); }, front = (z, y0, y1, w) => q([w, y1, z], [-w, y1, z], [-w, y0, z], [w, y0, z], T.white, [66, 88, 108]);
    switch (kind) {
      case 'hatch': shell({ belt: .92, roof: 1.46, nose: .8, cab: [-L + .02, -1.5, .1, .85] }); break;
      case 'saloon': shell({ belt: .92, roof: 1.42, nose: .78, tail: .9, cab: [-1.6, -1.05, .1, .85] }); break;
      case 'taxi': shell({ belt: .94, roof: 1.48, nose: .8, tail: .92, cab: [-1.6, -1.1, .15, .85] }); k.box(-.24, 1.48, -.55, .24, 1.64, -.38, T.lamp, [255, 226, 130]); break;
      case 'suv': shell({ belt: 1.1, roof: 1.78, nose: .98, cab: [-L + .02, -2.05, .1, .9] }); for (const e of [1, -1]) k.box(e * W * .66 - .03, 1.78, -1.8, e * W * .66 + .03, 1.86, .1, T.white, grey(46)); break;
      case 'pickup': shell({ belt: 1.12, roof: 1.8, nose: 1.02, cab: [-.75, -.6, .55, 1.2], bed: 1 }); break;
      case 'van': shell({ belt: 1.15, roof: 2.12, nose: .96, cab: [-L + .01, -L + .06, 1.05, 1.75], panel: 1 }); break;
      case 'camper': crate(-L, 1.7, .5, 2.75, col); crate(1.7, L, .45, 1.15, tone(col, .92), W * .9); crate(1.7, 2.35, 1.15, 1.95, tone(col, .92), W * .88); front(2.36, 1.2, 1.88, W * .82); crate(1.4, 2.6, 2, 2.75, tone(col, .97)); pane(-2.4, -1.2, 1.5, 2.2); pane(-.6, .5, 1.5, 2.2); for (const e of [1, -1]) q([e * (W + .012), 1.3, -L], [e * (W + .012), 1.3, 1.7], [e * (W + .012), 1.08, 1.7], [e * (W + .012), 1.08, -L], T.white, [196, 104, 48]); lamps(.72); arches(); break;
      case 'lorry': crate(-L, 1.75, .95, 3.4, grey(226)); crate(-L, L, .55, .9, grey(44), W * .6); crate(1.95, L, .55, 2.65, col, W * .94); front(L + .01, 1.6, 2.45, W * .84); pane(2.6, 3.6, 1.65, 2.4, W * .94); for (const e of [1, -1]) q([e * (W + .01), 2.5, -2.8], [e * (W + .01), 2.5, .8], [e * (W + .01), 1.7, .8], [e * (W + .01), 1.7, -2.8], T.white, col); lamps(.85); arches(); break;
      case 'bus': crate(-L, L, .4, 3, col); pane(-4.6, 4.2, 1.45, 2.45); front(L + .012, 1.3, 2.6, W * .9); for (let z = -3.4; z < 4; z += 1.6) for (const e of [1, -1]) q([e * (W + .015), 2.45, z], [e * (W + .015), 2.45, z + .14], [e * (W + .015), 1.45, z + .14], [e * (W + .015), 1.45, z], T.white, tone(col, .9)); q([.8, 2.94, L + .016], [-.8, 2.94, L + .016], [-.8, 2.7, L + .016], [.8, 2.7, L + .016], T.lamp, [255, 190, 80]); lamps(.65); arches(); break;
      case 'tractor': k.box(-.32, .75, 0, .32, 1.35, L, T.white, col); k.box(-.34, .6, -1.1, .34, 1.1, 0, T.white, grey(50)); for (const [x, z] of [[.55, -1.1], [-.55, -1.1], [.55, .1], [-.55, .1]]) k.bar([x, 1, z], [x, 2.45, z], .05, grey(40)); k.box(-.66, 2.42, -1.2, .66, 2.52, .2, T.white, col); for (const e of [1, -1]) k.box(e > 0 ? .5 : -.95, 1.45, -1.35, e > 0 ? .95 : -.5, 1.55, -.05, T.white, col); k.bar([.2, 1.3, 1], [.2, 2.1, 1], .04, grey(40)); k.box(-.2, 1.1, -.75, .2, 1.8, -.4, T.white, [60, 90, 140]); k.box(-.13, 1.82, -.7, .13, 2.1, -.44, T.white, [222, 176, 146]); lamps(.95, .13, .3, .12); break;
      case 'rover': k.box(-.8, .55, -L, .8, .75, L, T.white, col); k.box(-.6, .75, -1.6, .6, 1.3, -.8, T.white, [210, 170, 80]); for (const e of [1, -1]) { k.box(e * .42 - .24, .75, -.6, e * .42 + .24, 1.4, -.2, T.white, grey(236)); helmet(m, e * .42, 1.62, -.36, [236, 238, 244], .22); k.bar([e * .42, 1, -.2], [e * .42, .9, .5], .12, grey(226)); } k.bar([.6, .75, 1.4], [.6, 2.2, 1.4], .03, grey(180)); k.cyl(2.1, .05, 2.35, .5, T.white, grey(220), { x: .6, z: 1.4, n: 7 }); lamps(.58, .13, .7, .4); break;
      case 'snowmobile': k.box(-.28, .3, -1.2, .28, .62, .5, T.white, grey(40)); k.box(-.36, .35, .2, .36, .85, 1.2, T.white, col); q([.3, .85, .55], [-.3, .85, .55], [-.24, 1.25, .35], [.24, 1.25, .35], T.white, [60, 80, 100]); for (const e of [1, -1]) k.box(e * .42 - .08, .02, .4, e * .42 + .08, .1, 1.5, T.white, grey(60)); rider(m, { hip: [0, .72, -.35], neck: [0, 1.28, -.15], hand: [.3, .98, .4], foot: [0, .32, .15], knee: [0, .72, .1], suit: tone(col, .7), helm: col }); q([.1, .75, 1.21], [-.1, .75, 1.21], [-.1, .62, 1.21], [.1, .62, 1.21], T.lamp); break;
      case 'bike': k.bar([0, .34, -.52], [0, .85, -.16], .025, col); k.bar([0, .34, .55], [0, .95, .4], .025, col); k.bar([0, .82, -.16], [0, .84, .42], .025, col); k.bar([0, .36, -.05], [0, .82, .4], .025, col); k.bar([0, .36, -.05], [0, .34, -.52], .02, col); k.box(-.24, .97, .4, .24, 1.01, .46, T.white, grey(40)); k.box(-.07, .88, -.32, .07, .94, -.05, T.white, grey(30)); rider(m, { hip: [0, .98, -.16], neck: [0, 1.4, .16], hand: [.2, 1.02, .42], foot: [0, .3, .02], knee: [0, .74, .22], suit: col, helm: [236, 236, 230], wide: .11 }); break;
      case 'cart': k.box(-.8, .7, -2.6, .8, .85, -.3, T.white, [120, 84, 52]); for (const e of [1, -1]) { k.box(e * .78 - .04, .85, -2.6, e * .78 + .04, 1.3, -.3, T.white, [136, 98, 60]); k.bar([e * .45, .8, -.3], [e * .4, 1, 2.1], .04, [120, 84, 52]); } k.box(-.7, .85, -2.5, .7, 1.45, -1.1, T.bale); k.box(-.3, .85, -.8, .3, 1.15, -.4, T.white, [120, 84, 52]); k.box(-.22, 1.15, -.75, .22, 1.8, -.45, T.white, col); k.box(-.13, 1.82, -.74, .13, 2.08, -.48, T.white, [222, 176, 146]); k.box(-.22, 2.06, -.82, .22, 2.12, -.4, T.white, [150, 118, 66]); k.bar([0, 1.6, -.5], [0, 1.25, .1], .07, col); break;
      case 'seat': k.box(-.2, 1.5, -.3, .2, 2.1, 0, T.white, col); k.box(-.13, 2.12, -.27, .13, 2.4, -.01, T.white, [206, 160, 128]); k.box(-.16, 2.34, -.3, .16, 2.44, .02, T.white, tone(col, .6)); for (const e of [1, -1]) { k.bar([e * .2, 1.55, -.12], [e * .34, .95, .12], .08, tone(col, .7)); k.bar([e * .22, 2, -.12], [e * .12, 1.65, .4], .06, col); } break;
    }
    return m;
  }
  tail(kind) { return this.keep('tail' + kind, () => { const m = new Mesh(24), { W, L, m: M } = DRIVERS_OF[kind], y = { hatch: .54, saloon: .52, taxi: .54, suv: .72, pickup: .76, van: .7, camper: .72, lorry: .85, bus: .65, rover: .58 }[kind] ?? .95, w = kind === 'tractor' ? .3 : kind === 'rover' ? .7 : .92, h = M > 2.5 ? .24 : .2; for (const e of [1, -1]) m.quad([e * W * w, y + h, -L - .03], [e * W * w * .57, y + h, -L - .03], [e * W * w * .57, y, -L - .03], [e * W * w, y, -L - .03], T.brake); return m; }); }

  // ---- animals. head: up, or down in the grass. One leg is a mesh of its own, used four times.
  beast(kind) {
    return this.kept.get('b:' + kind) ?? (() => {
      const S = { sheep: [.5, .24, .62, .42, [232, 228, 214], [52, 48, 46], .1, .3], goat: [.5, .18, .4, .36, [190, 160, 124], [150, 120, 90], .3, .28], cow: [.75, .36, .78, .7, [236, 232, 224], [60, 44, 38], .3, .42], horse: [.95, .28, .68, .8, [124, 78, 46], [92, 56, 34], .75, .46], deer: [.75, .18, .46, .55, [168, 122, 80], [150, 106, 68], .55, .3], reindeer: [.7, .24, .54, .62, [138, 114, 94], [196, 184, 168], .4, .36], camel: [1.3, .32, .7, .85, [206, 160, 104], [196, 150, 96], .95, .4], dog: [.34, .11, .26, .34, [188, 136, 78], [150, 104, 60], .16, .2], fox: [.24, .1, .22, .32, [236, 238, 242], [226, 228, 234], .08, .2], goose: [.18, .15, .3, .28, [120, 104, 86], [30, 30, 32], .34, .14] }[kind];
      const [leg, w, tall, len, c, h, neck, head] = S, top = leg + tall, two = kind === 'goose', torso = up => { const m = new Mesh(300), k = new Kit(m, 0, 0, 0, 0); k.box(-w, leg - .04, -len, w, top, len, T.white, c); if (kind === 'cow') for (const [x, y, z, s] of [[w, top - .3, .2, .3], [w, top - .34, -.5, .22], [-w, top - .3, -.15, .34], [-w, top - .26, .48, .2]]) k.box(x > 0 ? x - .02 : x - .012, y - s / 2, z - s / 2, x > 0 ? x + .012 : x + .02, y + s, z + s / 2, T.white, h);
        const n0 = [0, top - .12, len - .08], n1 = up ? [0, top + neck, len + neck * .55 + .1] : [0, Math.max(.2, leg * .3), len + .28 + neck * .3]; k.bar(n0, n1, two ? .05 : w * .55, two ? h : c, T.white, two ? .045 : w * .42); const [, y, z] = n1, H = head * .42; k.box(-H * .8, y - H * .7, z - H * .4, H * .8, y + H, z + head, T.white, h); if (kind === 'horse') k.box(-.04, top - .05, len - .3, .04, y + H + .05, z - .02, T.white, [44, 30, 24]);
        if (two) k.box(-.03, y - .03, z + head, .03, y + .02, z + head + .08, T.white, [60, 56, 50]); else for (const e of [1, -1]) k.box(e * H * .75 - .03, y + H * .8, z - .02, e * H * .75 + .03, y + H * 1.5, z + .05, T.white, tone(h, .8)); if (/deer/.test(kind)) for (const e of [1, -1]) { const g = kind === 'deer' ? .32 : .6; k.bar([e * .07, y + H, z], [e * g * .7, y + H + g, z - g * .3], .025, [206, 184, 146]); k.bar([e * g * .4, y + H + g * .55, z - .1], [e * g * .5, y + H + g, z + g * .3], .02, [206, 184, 146]); } if (kind === 'camel') k.bar([0, top - .1, -.1], [0, top + .55, -.05], .32, tone(c, .92), T.white, .12); if (kind === 'fox') k.bar([0, top - .06, -len], [0, top - .12, -len - .4], .07, c); else k.bar([0, top - .06, -len], [0, top - .1 - tall * .55, -len - .1], kind === 'horse' ? .06 : .035, kind === 'horse' ? [44, 30, 24] : c); return m; };
      const l = new Mesh(60), lk = new Kit(l, 0, 0, 0, 0); lk.bar([0, .05, 0], [0, -leg, 0], Math.max(.025, w * (two ? .12 : .26)), two ? [60, 56, 50] : tone(kind === 'sheep' ? h : c, .8), T.white, Math.max(.02, w * .2)); const o = { up: this.gfx.upload(torso(true)), down: this.gfx.upload(torso(false)), leg: this.gfx.upload(l), at: two ? [[w * .5, 0], [-w * .5, 0]] : [[w * .68, len * .8], [-w * .68, -len * .8], [-w * .68, len * .8], [w * .68, -len * .8]], h: leg, w, len, top }; this.kept.set('b:' + kind, o); return o;
    })();
  }
  creature(kind, x, y, z, yaw, walk, v, graze, s = 1, pitch = 0) {
    const g = this.gfx, b = this.beast(kind), swing = Math.min(.75, v * .32), k = 2.4 / b.h, bob = v > 4 ? Math.abs(Math.sin(walk * k * .5)) * b.h * .25 : 0, M = Mat.trs(x, y + bob, z, yaw, pitch, 0, s); g.draw(graze ? b.down : b.up, M);
    b.at.forEach(([a, c], i) => g.draw(b.leg, Mat.mul(M, Mat.trs(a, b.h, c, 0, Math.sin(walk * k + (i & 1 ? (i > 1 ? 3.14 : 0) : i > 1 ? 3.14 : 0)) * swing)))); return M;
  }

  // ---- people. 12 of each kind of clothing.
  dressed(who, n) {
    const id = `p:${who}:${n}`; return this.kept.get(id) ?? (() => {
      const R = rng(n * 37 + who.length * 11), pick = l => l[R() * l.length | 0], skin = pick([[236, 196, 166], [214, 164, 126], [168, 118, 84], [112, 76, 54]]), hair = pick([[38, 28, 24], [84, 56, 36], [170, 130, 76], [120, 116, 112], [28, 26, 28]]);
      const top = pick({ office: [[42, 46, 60], [60, 62, 70], [226, 226, 230], [96, 40, 52], [186, 172, 150]], folk: [[122, 86, 52], [74, 96, 62], [150, 60, 48], [170, 146, 96], [70, 80, 116]], robe: [[238, 232, 218], [208, 190, 156], [86, 118, 150], [120, 60, 52], [232, 228, 224]], parka: [[206, 60, 44], [40, 94, 170], [232, 172, 40], [60, 120, 84], [150, 70, 140]], suit: [[234, 236, 242]], casual: [[206, 64, 52], [54, 108, 168], [232, 180, 58], [90, 144, 92], [236, 234, 226], [66, 68, 80], [214, 120, 150]] }[who]);
      const legs = pick({ office: [[36, 38, 48], [50, 48, 52]], folk: [[84, 66, 48], [64, 58, 52]], robe: [top], parka: [[44, 46, 58], [70, 60, 54]], suit: [[222, 224, 232]], casual: [[52, 70, 108], [44, 46, 54], [150, 132, 100], [90, 92, 98]] }[who]), fat = who === 'suit' ? 1.35 : who === 'parka' ? 1.22 : 1;
      const m = new Mesh(400), k = new Kit(m, 0, 0, 0, 0), b = .2 * fat, d = .12 * fat; k.box(-b, .84, -d, b, 1.46, d, T.white, top); if (who === 'robe') k.bar([0, .95, 0], [0, .1, 0], .2, tone(top, .95), T.white, .27); if (who === 'folk' && n % 2) k.bar([0, .95, 0], [0, .25, 0], .19, legs, T.white, .28);
      if (who === 'suit') { helmet(m, 0, 1.66, 0, [240, 242, 248], .24); k.box(-.2, .9, -.36, .2, 1.55, -.15, T.white, grey(206)); k.box(-.08, 1.15, d, .08, 1.3, d + .05, T.lamp, [120, 220, 255]); } else {
        k.box(-.055, 1.44, -.05, .055, 1.54, .05, T.white, tone(skin, .85)); k.box(-.105, 1.5, -.11, .105, 1.75, .115, T.white, skin); k.box(-.12, 1.68, -.13, .12, 1.8, .1, T.white, hair); k.box(-.12, n % 3 ? 1.6 : 1.42, -.14, .12, 1.72, -.06, T.white, hair);
        if (who === 'parka') { k.box(-.135, 1.66, -.15, .135, 1.83, .135, T.white, tone(top, .75)); k.box(-.05, 1.83, -.05, .05, 1.92, .05, T.white, grey(236)); k.box(-.15, 1.43, -.15, .15, 1.53, .15, T.white, grey(224)); } if (who === 'robe') k.box(-.14, 1.68, -.15, .14, 1.86, .14, T.white, pick([[240, 236, 226], [196, 60, 50], [240, 236, 226]])); if (who === 'folk' && n % 3 === 0) { k.box(-.26, 1.75, -.26, .26, 1.79, .26, T.white, [176, 142, 84]); k.box(-.12, 1.79, -.12, .12, 1.92, .12, T.white, [176, 142, 84]); } if (who === 'casual' && n % 4 === 0) { k.box(-.125, 1.72, -.13, .125, 1.83, .125, T.white, pick([[196, 50, 44], [40, 60, 110], [230, 226, 210]])); k.box(-.1, 1.72, .12, .1, 1.75, .24, T.white, grey(60)); } if (who === 'office' && n % 2) k.box(b + .02, .5, -.2, b + .12, .8, .2, T.white, [60, 44, 36]); if (who === 'casual' && n % 5 === 1) k.box(-.16, 1, -.3, .16, 1.42, -.12, T.white, tone(top, .55));
      }
      const limbs = (len, t, c, end) => { const m = new Mesh(80), k = new Kit(m, 0, 0, 0, 0); k.bar([0, .02, 0], [0, -len, 0], t * fat, c, T.white, t * fat * .85); if (end) k.box(-.05 * fat, -len - .01, -.06, .05 * fat, -len + .07, .16, T.white, end); else k.box(-.045 * fat, -len - .09, -.045, .045 * fat, -len + .01, .045, T.white, who === 'suit' || who === 'parka' ? grey(70) : skin); return this.gfx.upload(m); };
      const o = { body: this.gfx.upload(m), arm: limbs(.5, .052, tone(top, .9)), leg: limbs(.84, .068, legs, who === 'suit' ? grey(190) : grey(38)), b, short: who === 'robe' }; this.kept.set(id, o); return o;
    })();
  }
  human(p, who, time, rain) {
    const g = this.gfx, o = this.dressed(who, p.seed % 12), moon = who === 'suit', wild = p.wild > 0, up = p.hop > 0 ? Math.sin(Math.min(1, p.hop / .5) * 3.14) * (moon ? 1.3 : .5) : wild ? Math.max(0, Math.sin(time * 7 + p.seed)) * (moon ? .7 : .22) : 0;
    const walks = p.hop <= 0 && (p.does === 'walk' && !(p.cross > 0) || p.back !== undefined), step = p.walk * (p.jog ? 2.6 : 4.2), bounce = moon && walks ? Math.abs(Math.sin(step * .35)) * .5 : 0, lean = p.hop > 0 ? .5 : p.jog ? -.12 : 0, M = Mat.trs(p.x, p.y + up + bounce, p.z, p.yaw + (p.does === 'talk' ? Math.sin(time * .7 + p.seed) * .2 : 0), lean, 0, p.tall);
    g.draw(o.body, M); const sw = walks ? Math.sin(step) * (p.jog ? .95 : .52) : 0; if (!o.short) for (const e of [1, -1]) g.draw(o.leg, Mat.mul(M, Mat.trs(e * .1, .86, 0, 0, p.hop > 0 ? e * .7 : sw * e))); else if (walks) for (const e of [1, -1]) g.draw(o.leg, Mat.mul(M, Mat.trs(e * .1, .82, 0, 0, sw * e * .5)));
    const wet = rain && !moon && p.seed % 5 < 3 && !wild && p.hop <= 0 && !(p.cross > 0) && !p.jog; for (const e of [1, -1]) {
      let a = -sw * e * .8, r = 0; if (p.hop > 0) a = 2.5; else if (wild) { a = 2.7 + Math.sin(time * 11 + p.seed + e) * .4; r = e * .3; } else if (p.cross > 0) a = e > 0 ? 2.1 + Math.sin(time * 16) * .35 : .3; else if (wet && e > 0) a = 1.7; else if (p.does === 'talk') a = Math.max(0, Math.sin(time * 1.7 + p.seed * e)) * .9; else if (p.jog) a = 1.1 - sw * e * .7; g.draw(o.arm, Mat.mul(M, Mat.trs(e * (o.b + .05), 1.4, 0, 0, a, r)));
    }
    if (wet) g.draw(this.keep('brolly' + p.seed % 4, () => { const m = new Mesh(80), k = new Kit(m, 0, 0, 0, 0), c = [[190, 44, 44], [40, 42, 52], [50, 96, 150], [226, 226, 230]][p.seed % 4]; k.bar([0, 1.2, .3], [0, 2.15, .15], .015, grey(60)); for (let i = 0; i < 8; i++) { const a = i * .7854, b = a + .7854; k.tri([0, 2.25, .12], [Math.sin(a) * .62, 2, .12 + Math.cos(a) * .62], [Math.sin(b) * .62, 2, .12 + Math.cos(b) * .62], T.white, tone(c, .8 + .25 * (i & 1))); } return m; }), M);
    if (p.dog) this.creature('dog', p.x + Math.cos(p.yaw) * .8 + Math.sin(p.yaw) * .5, p.y, p.z - Math.sin(p.yaw) * .8 + Math.cos(p.yaw) * .5, p.yaw, p.walk, walks ? p.v : 0, false, .8 + p.seed % 5 * .08);
  }

  // One mesh: triangles that flap. Birds are only a handful of pixels.
  bird(m, [c, w, flap], x, y, z, yaw, t, resting) {
    const s = Math.sin(yaw), k = Math.cos(yaw), at = (l, u, f) => [x + k * l + s * f, y + u, z - s * l + k * f], a = Math.sin(t) * w * .55 * flap + (flap < .5 ? w * .22 : 0); if (resting) { m.quad(at(-.08, .2, -.18), at(.08, .2, -.18), at(.08, .26, .14), at(-.08, .26, .14), T.white, c); m.quad(at(.08, .26, .14), at(.08, .2, -.18), at(.04, .06, -.05), at(.04, .06, .1), T.white, tone(c, .8)); m.quad(at(-.08, .26, .14), at(-.08, .2, -.18), at(-.04, .06, -.05), at(-.04, .06, .1), T.white, tone(c, .7)); const p = Math.sin(t * .4) > .3 ? .02 : .34; m.quad(at(-.05, p + .06, .16), at(.05, p + .06, .16), at(.03, p, .3), at(-.03, p, .3), T.white, tone(c, .85)); return; }
    m.tri(at(0, 0, w * .4), at(0, 0, -w * .45), at(w, a, -w * .12), T.white, c); m.tri(at(0, 0, w * .4), at(0, 0, -w * .45), at(-w, a, -w * .12), T.white, tone(c, .85)); m.tri(at(-w * .1, 0, -w * .2), at(w * .1, 0, -w * .2), at(0, 0, w * .6), T.white, tone(c, .92));
  }

  // Where a car that blew up is: up in the air and round, then on its roof. Anything heavy only falls on its side.
  thrown(c, M) {
    const t = Math.max(0, c.boom.t), f = Math.min(1, t / 1.25), { W, m } = c.K, big = m > 2.5, h = ({ hatch: 1.46, saloon: 1.42, taxi: 1.48, suv: 1.8, pickup: 1.8, van: 2.12, camper: 2.75, lorry: 3.4, bus: 3, tractor: 2.5 }[c.kind] ?? 1.6) / 2, up = Math.max(0, 9 * t - 7.2 * t * t) * (big ? .4 : 1) + (big ? (W - h) * f : 0);
    return Mat.mul(Mat.trs(0, up, 0), Mat.mul(M, Mat.mul(Mat.trs(0, h, 0, 0, big ? 0 : f * 6.2832, f * (big ? 1.5708 : 3.1416) * c.boom.side), Mat.trs(0, -h, 0))));
  }
  draw(life, cam, sky, time, { rain = false, wind = [.8, .3] } = {}) {
    const g = this.gfx, w = life.w, { dyn, dark, glow } = this, E = cam.pos, F = g.fwd, seen = (x, z, far, pad) => { const dx = x - E[0], dz = z - E[2]; return dx * dx + dz * dz < far * far && dx * F[0] + dz * F[2] > -pad; }, far = Math.min(sky.far, 420), night = sky.lights > .2; dyn.n = dark.n = glow.n = 0;
    const shade = (x, y, z, yaw, W, L) => { const s = Math.sin(yaw), c = Math.cos(yaw), p = (l, f) => [x + c * l + s * f, y + .05, z - s * l + c * f]; dark.quad(p(W, L), p(-W, L), p(-W, -L), p(W, -L), T.white); }, R = g.right, U = g.upv, puff = (m, x, y, z, s, l, c) => { const q = (a, b) => [x + (R[0] * a + U[0] * b) * s, y + (R[1] * a + U[1] * b) * s, z + (R[2] * a + U[2] * b) * s]; m.quad(q(-1, 1), q(1, 1), q(1, -1), q(-1, -1), l, c); };
    for (const c of life.cars) {
      if (!seen(c.x, c.z, far, 7)) continue; const K = c.K, d = Math.hypot(c.x - E[0], c.z - E[2]), list = PAINT_OF[c.kind] ?? ANY_PAINT, n = c.seed % list.length, burnt = c.state === 'wreck' && c.boom.t > 0; let M = Mat.trs(c.x, c.y, c.z, c.yaw, c.pitch, clamp((c.turn || 0) * c.v * .008, -.05, .05) * (c.kind === 'bike' ? -5 : 1)); if (d < 130) shade(c.x, c.y, c.z, c.yaw, K.W + .06, K.L + .05);
      if (c.kind === 'horse' || c.kind === 'camel') { this.creature(c.kind, c.x, c.y, c.z, c.yaw, c.spin, c.v, false); const h = c.kind === 'camel' ? .5 : 0; g.draw(this.keep('seat' + n, () => this.body('seat', list[n])), Mat.trs(c.x, c.y + h, c.z, c.yaw, c.pitch)); continue; }
      if (c.kind === 'cart') { this.creature('horse', c.x + Math.sin(c.yaw) * 1.6, c.y, c.z + Math.cos(c.yaw) * 1.6, c.yaw, c.spin, c.v, false); }
      if (burnt) { M = this.thrown(c, M); g.tint(sky.tint.map(v => v * .16)); }
      g.draw(this.keep(`${c.kind}:${n}`, () => this.body(c.kind, list[n])), M);
      if (d < 110) for (const z of K.at) { const big = c.kind === 'tractor' && z > 0 ? .55 : 1, rr = K.r * big; for (const e of K.thin ? [0] : [1, -1]) g.draw(this.keep(K.thin ? 'thin' : c.kind === 'cart' ? 'cartwheel' : 'wheel', () => buildWheel(1, K.thin ? .05 : c.kind === 'cart' ? .08 : .3, c.kind === 'cart' ? [150, 108, 66] : grey(214), K.thin || c.kind === 'cart' ? T.spokes : T.wheel)), Mat.mul(M, Mat.trs(e * (K.W - (c.kind === 'cart' ? -.05 : .1)), rr, z, 0, -(c.spin / rr) % 6.2832, 0, rr))); }
      if (burnt) { g.tint(sky.tint); continue; }
      if (!K.soft && (night || c.brake) && d < 260) { g.lit(c.brake ? 1 : .55); g.draw(this.tail(c.kind), M); g.lit(1); }
      if (night && (!K.soft || c.kind === 'snowmobile') && d < 150) { const pale = [255, 236, 190].map(v => v * (1 - (c.beam || 0))), s = Math.sin(c.yaw), q = Math.cos(c.yaw), p = (l, f) => [c.x + q * l + s * f, c.y + .1 + Math.sin(c.pitch) * f, c.z - s * l + q * f]; if (pale[0] > 4) glow.quad(p(2.6, K.L + 14), p(-2.6, K.L + 14), p(-1.5, K.L - .5), p(1.5, K.L - .5), T.puff2, pale); if (d > 20) for (const e of [1, -1]) if ((E[0] - c.x) * s + (E[2] - c.z) * q > 0) { const h = p(e * K.W * .72, K.L + .1); puff(dyn, h[0], c.y + .7, h[2], .16 + d * .0022, T.lamp, [255, 246, 214]); } }
      if (c.hurt > 7 && c.state !== 'go') for (let i = 0; i < 4; i++) { const t = (time * .5 + i / 4) % 1; puff(dyn, c.x + Math.sin(c.yaw) * K.L * .8 + wind[0] * t, c.y + 1 + t * 2.4, c.z + Math.cos(c.yaw) * K.L * .8 + wind[1] * t, .25 + t * .7, t < .5 ? T.puff1 : T.puff0, grey(150)); }
    }
    const who = life.c.who; for (const p of life.folk) { if (!seen(p.x, p.z, Math.min(far, 190), 2)) continue; const d = Math.hypot(p.x - E[0], p.z - E[2]); if (d < 60) shade(p.x, p.y, p.z, p.yaw, .24, .2); this.human(p, who, time, rain); }
    for (const h of life.herds) { const B = this.beast(h.kind); for (const a of h.all) if (seen(a.x, a.z, Math.min(far, 260), 3)) { if (Math.hypot(a.x - E[0], a.z - E[2]) < 70) shade(a.x, a.y, a.z, a.yaw, B.w * a.s, B.len * a.s); this.creature(h.kind, a.x, a.y, a.z, a.yaw, a.walk, a.v, a.graze && Math.sin(time * .3 + a.seed) > -.4, a.s); } }
    for (const f of life.flocks) if (seen(f.x, f.z, 220, 12)) for (const b of f.all) { const k = f.up ? Math.max(0, f.t - b.lag) : 0, wide = 1 + Math.min(1.6, k * .4); this.bird(dyn, BIRD[f.kind], f.x + b.dx * wide, k ? Math.max(b.y, lerp(b.y, f.y + f.up + Math.sin(k * 1.3 + b.p) * 1.2, Math.min(1, k * 1.5))) : b.y, f.z + b.dz * wide, k ? f.yaw : b.yaw, time * (k ? 15 : 5) + b.p, !k); }
    // High up, somebody is always circling.
    if (life.c.soar && life.peopled && sky.night < .7) { const [kind, n] = life.c.soar, cx = Math.round(E[0] / 260), cz = Math.round(E[2] / 260); for (let i = 0; i < n; i++) { const a = time * (kind === 'vulture' ? .16 : .3) * (i & 1 ? 1 : .8) + i * 2.1, r = 26 + i % 3 * 17, x = cx * 260 + Math.sin(a) * r + (i % 2) * 40, z = cz * 260 + Math.cos(a) * r; this.bird(dyn, BIRD[kind], x, w.terrain(clamp(cx * 260, 60 - w.half, w.half - 60), clamp(cz * 260, 60 - w.half, w.half - 60)) + 30 + i * 4 + Math.sin(time * .4 + i) * 3, z, a + 1.571, time * (kind === 'gull' && Math.sin(time * .5 + i) > .2 ? 1.5 : 9) + i, false); } }
    this.smoke(life, seen, puff, time, wind); this.signals(life, seen);
    if (night) { g.tint([1.5, 1.4, 1.1]); g.brighten(glow); g.tint(sky.tint); } g.darken(dark, .5); g.drawNow(dyn);
  }
  // Somebody is at home: smoke from every other chimney.
  smoke(life, seen, puff, time, wind) {
    const w = life.w; if (!life.peopled) return; w.hearths ??= w.big ? [] : [...w.houses.filter(h => h.type !== 'barn').map(h => { const s = Math.sin(h.yaw), c = Math.cos(h.yaw), l = -h.w / 4 + .4, f = -h.d * .2 + .4; return [h.x + c * l + s * f, h.y + h.h + h.w * .34 + .8, h.z - s * l + c * f]; }), ...w.items.filter(o => o.t === 'cottage').map(o => { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), l = -o.w * .3 + .45, f = -o.d * .3 + .45; return [o.x + c * l + s * f, o.y + 4.4 + o.w * .5, o.z - s * l + c * f]; }), ...w.items.filter(o => o.t === 'cabin').map(o => [o.x, o.y + 5.4, o.z])].filter((_, i) => i % 5 < 3);
    for (const [x, y, z] of w.hearths) if (seen(x, z, 170, 4)) for (let i = 0; i < 6; i++) { const t = (time * .14 + i / 6 + hash2(x, z)) % 1; puff(this.dyn, x + wind[0] * t * 5, y + t * 6, z + wind[1] * t * 5, .25 + t * 1.1, t < .3 ? T.puff1 : T.puff0, grey(206)); }
  }
  // The lamps that are lit on the traffic signals, over the dark ones that are part of the scenery.
  signals(life, seen) {
    const w = life.w, E = this.gfx.cam.pos; if (!w.sig) return; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const t = w.tileAt(E[0] + i * TILE, E[2] + j * TILE); if (!t.p) continue; t.lamps ??= t.p.items.filter(o => o.t === 'signal'); for (const o of t.lamps) {
      if (o.gone || !seen(o.x, o.z, 170, 4)) continue; o.set ??= life.sets.reduce((a, b) => Math.hypot(a.x - o.x, a.z - o.z) < Math.hypot(b.x - o.x, b.z - o.z) ? a : b); const n = life.light(o.set, o.yaw), s = Math.sin(o.yaw), c = Math.cos(o.yaw), col = [[70, 230, 130], [255, 180, 50], [255, 50, 40]][n]; for (const x of [0, -o.reach * .55, -o.reach * .9]) { const y = o.y + (x ? 5.9 : 3.4) + .32 - (2 - n) * .34, p = (l, u) => [o.x + c * (x + l) - s * .42, y + u, o.z - s * (x + l) - c * .42]; this.dyn.quad(p(-.13, .13), p(.13, .13), p(.13, -.13), p(-.13, -.13), T.lamp, col); }
    } }
  }
}

// ---- sound -----------------------------------------------------------------------------------------
// Three passing engines, wind in a crowd's lungs, and small one-off noises, all made from oscillators and the game's noise.
// Engines of the others. top: metres per second at the red line in each gear, up and down: rpm where they change. The sound: cyl pulses in every two turns, each ringing at ring Hz for fade seconds,
// uneven: how irregular they are, clack: diesel knock, base: the rpm it is made at, cut: how muffled, vol: how loud. whine: an electric motor instead.
const ENGINES = {
  four: { cyl: 4, idle: 850, red: 6200, up: 3100, down: 1450, top: [13, 24, 36, 48, 62], ring: 125, fade: .007, uneven: .12, clack: .04, base: 2000, cut: 900, vol: 1 }, six: { cyl: 6, idle: 750, red: 5800, up: 2700, down: 1300, top: [14, 25, 37, 51, 66], ring: 105, fade: .007, uneven: .08, clack: .03, base: 1900, cut: 800, vol: 1 },
  eight: { cyl: 8, idle: 650, red: 5200, up: 2300, down: 1150, top: [13, 23, 36, 52], ring: 80, fade: .011, uneven: .45, clack: .03, base: 1600, cut: 750, vol: 1.15 }, diesel: { cyl: 4, idle: 800, red: 4200, up: 2400, down: 1250, top: [9, 17, 27, 39, 50], ring: 95, fade: .009, uneven: .1, clack: .4, base: 1700, cut: 1700, vol: 1.1 },
  heavy: { cyl: 6, idle: 600, red: 2400, up: 1950, down: 1100, top: [4, 6.5, 10, 15, 22, 31], ring: 62, fade: .013, uneven: .14, clack: .5, base: 1200, cut: 1500, vol: 1.6 }, tractor: { cyl: 3, idle: 700, red: 2200, up: 2000, down: 1000, top: [3, 6, 11], ring: 70, fade: .014, uneven: .2, clack: .5, base: 1300, cut: 1500, vol: 1.5 },
  sled: { cyl: 4, idle: 1700, red: 8000, up: 1e9, down: 0, top: [19], ring: 330, fade: .003, uneven: .25, clack: .15, base: 4500, cut: 2600, vol: .9 }, motor: { whine: 1, idle: 0, red: 9000, up: 1e9, down: 0, top: [15], base: 5000, cut: 3000, vol: .6 },
};
// The field in a race (js/race.js): they change up late. top: metres per second at the red line in each gear.
Object.assign(ENGINES, {
  v10: { snap: .05, cyl: 10, idle: 4200, red: 17500, up: 16600, down: 10500, top: [20, 29, 39, 49, 60, 71, 82], ring: 620, fade: .0018, uneven: .07, clack: .05, base: 9000, cut: 4600, vol: 1.6 },
  racer: { snap: .16, cyl: 6, idle: 1000, red: 7400, up: 6900, down: 4000, top: [17, 27, 38, 51, 66, 86], ring: 170, fade: .005, uneven: .16, clack: .04, base: 3500, cut: 1900, vol: 1.15 }, moto: { snap: .08, cyl: 4, idle: 1500, red: 13500, up: 12600, down: 7500, top: [24, 36, 48, 60, 72, 88], ring: 380, fade: .0028, uneven: .08, clack: .06, base: 7000, cut: 3600, vol: 1 },
});
const ENGINE_OF = { v10: 'v10', racer: 'racer', moto: 'moto', hatch: 'four', saloon: 'four', taxi: 'diesel', suv: 'six', pickup: 'eight', van: 'diesel', camper: 'diesel', lorry: 'heavy', bus: 'heavy', tractor: 'tractor', snowmobile: 'sled', rover: 'motor' };
const LOUD = .8;       // of all of them, next to your own
const ROAR = .85;      // the air behind a Grand Prix car
// Two dozen turns of an engine that join up end to end. Played faster or slower, that is any rpm.
function engineLoop(ctx, E) {
  const rate = ctx.sampleRate, turn = Math.round(rate * 120 / E.base), n = turn * 12, b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0), R = rng(E.base + (E.cyl ?? 0)), w = 6.2832 / rate;
  if (E.whine) for (let i = 0; i < n; i++) { const p = i / turn * 6.2832; d[i] = Math.sin(p * 12) * .5 + Math.sin(p * 24) * .35 + Math.sin(p * 71) * .12 + Math.sin(p * 2) * .2; }
  else { const own = Array.from({ length: E.cyl }, () => [1 + (R() - .5) * 2 * E.uneven, (R() - .5) * E.uneven * .35]), len = Math.min(n, Math.round(E.fade * rate * 6)); for (let k = 0; k < 12 * E.cyl; k++) { const [a, late] = own[k % E.cyl], at = Math.round((k + late + (R() - .5) * .03) / E.cyl * turn) + n, v = a * (.93 + R() * .14); for (let i = 0; i < len; i++) { const f = Math.exp(-i / rate / E.fade); d[(at + i) % n] += v * (f * (Math.sin(w * E.ring * i) + .45 * f * Math.sin(w * E.ring * 2.7 * i)) + E.clack * Math.exp(-i / rate / .0016) * (R() * 2 - 1)); } } }
  let m = 0, e = 0; for (const v of d) m += v / n; for (let i = 0; i < n; i++) { d[i] -= m; e += d[i] * d[i] / n; } e = .2 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= e; return b;
}

// Rivals in a race (js/race.js) are heard through the same simulation as your own engine: a worker holds it at a few speeds, listens from the roadside, and each take becomes a loop.
// core: an engineCore from js/engine.js. e: one of FO_ENGINES. Gives { red, idle, takes: [{ rpm, d }] }, from tick-over to the red line.
function engineTakes(core, e) {
  const B = 128, tel = () => core.tel(), run = (n, gas, v, clutch = 0) => { const o = new Float32Array(n * B); let rpm = 0; for (let i = 0; i < n; i++) { core.msg({ ctl: [gas, 0, clutch, v, 0, 4, 0] }); const b = core.render(B); for (let j = 0; j < B; j++) o[i * B + j] = (b[2 * j] + b[2 * j + 1]) / 2; rpm += tel()[0] / n; } return { rpm, d: o }; };
  core.msg({ volume: .85, mic: 0 }); const takes = []; let red = 0, idle = 0;
  const loop = ({ rpm, d }) => { const n = d.length, x = Math.min(4096, n >> 2), o = d.slice(0, n - x); for (let i = 0; i < x; i++) { const a = i / x * 1.5708; o[i] = d[i] * Math.sin(a) + d[n - x + i] * Math.cos(a); } let m = 0, q = 0; for (const y of o) m += y / o.length; for (const y of o) q += (y - m) ** 2 / o.length; q = .2 / Math.sqrt(q || 1); for (let i = 0; i < o.length; i++) o[i] = (o[i] - m) * q; return { rpm, d: o }; };
  // How loud each harmonic of one bank of a real Formula One engine is at the trackside, in dB: the average of five cars passing flat out at Fuji, Interlagos and Silverstone.
  // The simulation keeps its own beat and roughness, but its balance is pulled to that.
  const HOWL = [0, -6, -11, -13, -16, -20, -22, -24, -26, -28, -30, -31, -33, -34, -36, -37];
  const fft = (re, im, sign) => { const N = re.length; for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]];[im[i], im[j]] = [im[j], im[i]]; } } for (let s = 2; s <= N; s *= 2) for (let k = 0; k < s / 2; k++) { const w = sign * 6.283185307 * k / s, c = Math.cos(w), q = Math.sin(w); for (let p = k; p < N; p += s) { const o = p + s / 2, x = re[o] * c - im[o] * q, y = re[o] * q + im[o] * c; re[o] = re[p] - x; im[o] = im[p] - y; re[p] += x; im[p] += y; } } };
  const howl = ({ rpm, d }) => {
    const N = d.length, re = Float64Array.from(d), im = new Float64Array(N); fft(re, im, -1); const f0 = rpm / 120 * 5 * N / 48000, gain = HOWL.map((h, n) => { let e = 0; const c = (n + 1) * f0; for (let i = Math.floor(c - f0 * .07); i <= c + f0 * .07; i++) e += re[i] ** 2 + im[i] ** 2; return h - 10 * Math.log10(e + 1e-9); });
    for (let i = 1; i <= N / 2; i++) { const x = Math.max(0, Math.min(HOWL.length - 1.001, i / f0 - 1)), n = Math.floor(x), g = 10 ** ((gain[n] + (gain[n + 1] - gain[n]) * (x - n)) / 20) * (i < f0 ? (i / f0) ** 1.5 : 1); re[i] *= g; im[i] *= g; if (i < N / 2) { re[N - i] = re[i]; im[N - i] = -im[i]; } }
    re[0] = im[0] = 0; fft(re, im, 1); let q = 0; for (const y of re) q += y * y / N; q = .2 / Math.sqrt(q); return { rpm, d: Float32Array.from(re, y => y * q) };
  };
  const fresh = () => { core.msg({ ctl: [0, 0, 0, 0, 0, 1, 0] }); core.msg({ load: [e.id, ...e.cal, 1] }); core.msg({ auto: 0, tc: 0 }); };
  fresh(); run(150, 0, 0, 1); red = tel()[1]; idle = tel()[15]; takes.push(loop(run(288, 0, 0, 1)));
  for (const share of [.48, .64, .8, .96]) {
    fresh(); const want = red * share; let v = 12; run(30, .4, v); core.msg({ shift: 1 }); run(60, .4, v); core.msg({ shift: 1 }); run(60, .6, v);
    for (let k = 0; k < 14; k++) { v *= Math.min(1.25, Math.max(.8, want / Math.max(200, tel()[0]))); run(16, 1, v); } const t = loop(run(288, 1, v)); takes.push(red > 15000 ? howl(t) : t);
  }
  return { red, idle, takes: takes.sort((a, b) => a.rpm - b.rpm).filter((t, i, l) => !i || t.rpm < red * 1.08 && t.rpm > l[i - 1].rpm * 1.08) };          // no runaways, no doubles
}

class LifeSound {
  constructor(ctx, to, noise) {
    const out = ctx.createGain(); out.connect(to); this.ctx = ctx; this.out = out; this.loops = {}; this.noise = noise; this.next = 0; this.last = 0; const loop = (type, f, q, to = out) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(to); s.start(0, Math.random()); return { b, g }; };
    this.takes = {}; this.shouts = {}; this.engines = [0, 1, 2, 3, 4, 5].map(() => { const p = ctx.createStereoPanner(), g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .4; g.gain.value = 0; f.connect(g).connect(p).connect(out); return { p, g, f, src: null, tyres: loop('bandpass', 900, .6, p), car: null }; }); this.hum = loop('lowpass', 170, .3);
  }
  // Puts another car on one of the voices.
  man(v, c) {
    for (const l of v.src ?? []) l.s.stop(); v.src = null; v.car = c; if (!c) return; v.kind = ENGINE_OF[c.kind]; v.E = ENGINES[v.kind]; v.gear = 0; v.last = c.v; v.load = .4; v.fresh = true; if (!v.E) return; const ctx = this.ctx, take = this.takes[c.make?.engine]; v.real = !!take?.bufs;
    if (v.real) { const E = v.E, k = take.red / E.red; v.E = { ...E, red: take.red * .97, up: E.up * k * .99, down: E.down * k, idle: take.idle, cut: 15000 }; } const bufs = v.real ? take.bufs : [{ rpm: v.E.base, b: this.loops[v.kind] ??= engineLoop(ctx, v.E) }];
    v.src = bufs.map(({ rpm, b }) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(v.f); s.start(0, Math.random() * b.duration); return { s, g, rpm }; }); while (v.gear < v.E.top.length - 1 && c.v / v.E.top[v.gear] * v.E.red > v.E.up) v.gear++;
  }
  // Has the engines of a field recorded. Until they are ready, or without workers, the made-up loops stand in.
  record(names) {
    const jobs = names.filter(n => !this.takes[n]).map(n => { this.takes[n] = {}; return FO_ENGINES.find(e => e.name === n); }).filter(Boolean); if (!jobs.length) return;
    try {
      const w = new Worker(URL.createObjectURL(new Blob([`${engineCore}\n${engineTakes}\nonmessage = m => { const core = engineCore(new WebAssembly.Module(m.data.wasm)); for (const e of m.data.jobs) postMessage({ name: e.name, ...engineTakes(core, e) }); close(); }`], { type: 'text/javascript' })));
      w.onerror = e => console.warn('No recorded engines for the rivals', e.message);
      w.onmessage = ({ data: { name, red, idle, takes } }) => { this.takes[name] = { red, idle, bufs: takes.map(({ rpm, d }) => { const b = this.ctx.createBuffer(1, d.length, 48000); b.copyToChannel(d, 0); return { rpm, b }; }) }; for (const v of this.engines) if (v.car?.make?.engine === name) this.man(v, v.car); };
      w.postMessage({ wasm: Uint8Array.from(atob(FO_WASM), c => c.charCodeAt(0)), jobs });
    } catch (e) { console.warn('No recorded engines for the rivals', e); }
  }
  // The rpm a car drives at. It changes up early, like somebody going shopping.
  revs(v, c, dt) {
    const E = v.E, at = g => c.v / E.top[g] * E.red; v.shift = Math.max(0, (v.shift || 0) - dt); if (!v.shift) { if (v.gear < E.top.length - 1 && at(v.gear) > E.up * (.9 + c.temper * .1)) { v.gear++; v.shift = E.snap ?? .35; } else if (v.gear && at(v.gear) < E.down) { v.gear--; v.shift = E.snap ?? .25; } }
    const pull = clamp((c.v - v.last) / Math.max(dt, .001) * .35, -.4, .7), want = v.shift ? .12 : c.brake ? .15 : clamp(.38 + pull, .15, 1); v.last = c.v; v.load += (want - v.load) * damp(E.snap ? 25 : 9, dt); return Math.max(E.idle, E.snap && !v.gear && !c.brake && c.v > .3 ? E.red * .6 : 0, at(v.gear)) * (1 + (c.seed % 11 - 5) * .008);
  }
  // Hooves: four beats at a walk, two at a trot, and a gallop. gone: how far it has walked, hard: stone or tarmac.
  hoof(o, gone, v, hard, E, right, open, t) {
    const d = Math.hypot(o.x - E[0], o.z - E[2]); if (d > 45 || v < .3) return; const n = Math.floor(gone / (v < 2.4 ? .42 : v < 6.5 ? 1.3 : .95)); if (n === o.hoof) return; const first = o.hoof === undefined; o.hoof = n; if (first || v >= 6.5 && n % 4 === 3) return;
    const k = (1 - d / 45) ** 2 * open * (.8 + Math.random() * .4), pan = ((o.x - E[0]) * right[0] + (o.z - E[2]) * right[2]) / Math.max(4, d); if (hard) this.tone(t, 'triangle', 1000 + (n % 2) * 170 + Math.random() * 90, 560, .045, .16 * k, pan); this.tone(t, 'sine', 190, 80, .075, (hard ? .10 : .22) * k, pan);
  }
  tone(t, type, f0, f1, dur, vol, pan = 0, { cut = 6000, wob = 0, rate = 7 } = {}) { const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); f.type = 'lowpass'; f.frequency.value = cut; p.pan.value = clamp(pan, -1, 1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.03, dur / 4)); g.gain.setValueAtTime(vol, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur); if (wob) { const l = c.createOscillator(), a = c.createGain(); l.frequency.value = rate; a.gain.value = wob; l.connect(a).connect(o.frequency); l.start(t); l.stop(t + dur); } o.connect(f).connect(g).connect(p).connect(this.out); o.start(t); o.stop(t + dur + .02); }
  step(life, cam, right, { on = true, out = 1, night = 0, car, rain = 0, clean = false } = {}) {
    this.clean = clean; const c = this.ctx, t = c.currentTime, set = (p, v, k = .06) => p.setTargetAtTime(v, t, k), E = cam.pos, airless = life.c.who === 'suit' ? .3 : 1, ear = (x, y, z) => { const dx = x - E[0], dz = z - E[2], d = Math.hypot(dx, y - E[1], dz); return [d, (dx * right[0] + dz * right[2]) / Math.max(4, d)]; }, open = (.35 + .65 * out) * airless;
    const dt = clamp(t - this.last, 0, .1); this.last = t; if (on && life.racers) this.record([...new Set(life.racers.map(e => e.make.engine))]); const l = on ? [...life.cars, ...life.racers ?? []].filter(c => ENGINE_OF[c.kind] || c.kind === 'cart').map(c => [Math.hypot(c.x - E[0], c.z - E[2]), c]).filter(q => q[0] < (q[1].make ? 450 : 95)).sort((a, b) => a[0] - b[0]).slice(0, life.racers ? 6 : 4).map(q => q[1]) : [], spare = l.filter(c => !this.engines.some(v => v.car === c));
    for (const v of this.engines) {
      if (v.car && !l.includes(v.car)) { set(v.g.gain, 0); set(v.tyres.g.gain, 0); if (!(v.rest > 0)) v.rest = .25; v.rest -= dt; if (v.rest > 0) continue; this.man(v, null); } v.rest = 0; if (!v.car && spare.length) this.man(v, spare.shift()); const q = v.car; if (!q) continue;
      const [d, pan] = ear(q.x, q.y + 1, q.z), rx = (q.x - E[0]) / d, rz = (q.z - E[2]) / d, away = (q.vx - car.vx) * rx + (q.vz - car.vz) * rz, far = !!q.make, dop = far ? clamp(343 / Math.max(1, 343 + away), .6, 1.7) : clamp(343 / (343 + away * 1.6), .7, 1.4), k = far ? clamp((450 - d) / 130, 0, 1) / (1 + d / 16) : clamp(1.1 - d / 90, 0, 1) ** 2 / (1 + d * .05),
        // A racing car is loudest from behind: the pipes point there, and so does the roar of the air it leaves. From afar the wind tears at it.
        tail = far ? (q.vx * rx + q.vz * rz) / Math.max(8, q.v) : 0, aim = far ? (.8 + .36 * tail) * (1 + (Math.random() - .5) * Math.min(.7, d / 180)) : 1, N = v.E; set(v.p.pan, clamp(pan, -.9, .9));
      if (N) { const r = this.revs(v, q, dt), L = v.src, flut = far ? 1 + (Math.random() - .5) * .014 : 1; let i = 0; while (i < L.length - 2 && r > L[i + 1].rpm) i++; const mix = L.length > 1 ? clamp((r - L[i].rpm) / (L[i + 1].rpm - L[i].rpm), 0, 1) * 1.5708 : 0;
        L.forEach((l, j) => { const x = clamp(r / l.rpm, .02, 4) * dop * flut, g = j === i ? Math.cos(mix) : j === i + 1 ? Math.sin(mix) : 0; if (v.fresh) { l.s.playbackRate.value = x; l.g.gain.value = g; } else { set(l.s.playbackRate, x, far ? .015 : .05); set(l.g.gain, g, .02); } });
        set(v.f.frequency, v.real ? Math.min(20000, N.cut * (.35 + .75 * v.load) * (.4 + .6 * out) / (1 + d / 50)) : N.cut * (.55 + v.load * .9 + r / N.red * .8) * (.4 + .6 * out)); set(v.g.gain, q.stun > 1e8 || q.state === 'wreck' ? 0 : k * aim * N.vol * (.45 + .55 * v.load) * (N.whine ? clamp(q.v / 4, 0, 1) : 1) * open * LOUD); } else set(v.g.gain, 0); v.fresh = false; if (q.state === 'wreck') { set(v.tyres.g.gain, 0); continue; }
      const cart = q.kind === 'cart'; if (v.kind === 'v10') { v.tyres.b.Q.value = .3; set(v.tyres.b.frequency, 1500 * dop / (1 + d / 120)); set(v.tyres.g.gain, k * ROAR * clamp(q.v / 70, 0, 1) ** 1.5 * (.5 + .5 * v.load) * (.5 + .5 * tail) * (1 + (Math.random() - .5) * .5) * open); continue; } v.tyres.b.Q.value = .6; set(v.tyres.b.frequency, cart ? 260 : (500 + q.v * 26) * dop); set(v.tyres.g.gain, k * (cart ? clamp(q.v / 3, 0, 1) * .3 : clamp(q.v / 22, 0, 1) * .34) * open);
    }
    if (on && dt) { for (const c of life.cars) if (c.kind === 'horse' || c.kind === 'cart' || c.kind === 'camel') this.hoof(c, c.spin, c.v, c.kind !== 'camel' && /tarmac|cobble|stone/.test(c.road.surf[c.road.wrap(Math.floor(c.s))]), E, right, open, t); for (const h of life.herds) if (/horse|cow|deer|camel/.test(h.kind)) for (const a of h.all) if (a.v > 2.4) this.hoof(a, a.walk, a.v, false, E, right, open * .6, t); }
    set(this.hum.g.gain, on && life.c.people ? clamp((life.bustle ?? 0) * life.c.people / 80, 0, 1) * .10 * open : 0, .5);
    for (const e of life.events.splice(0)) if (on) this.event(e, ...ear(e.x, e.y + 1, e.z), open, t);
    this.wreck(life, E, right, on, open, t);
    // Birdsong by day, where there is anything for them to sit on.
    if (on && t > this.next) { this.next = t + .5 + Math.random() * 3.4; if (night > .5 || airless < 1 || rain > .4 || life.c.people === 0 || !life.peopled || car.speed > 24 || life.c.who === 'office' && life.bustle > .5) return; const v = .018 * open, pan = Math.random() * 1.6 - .8; const f = 2200 + Math.random() * 1900, n = 2 + Math.random() * 4 | 0; for (let i = 0; i < n; i++) this.tone(t + i * .13, 'sine', f * (1 + Math.random() * .2), f * (.75 + Math.random() * .6), .09, v, pan); }
  }
  // The crashed saucer: a wobbling hum, and a beacon that calls faster the closer you are. Both come from where it lies, and are duller when it is behind you.
  wreck(life, E, right, on, open, t) {
    const map = life.w.map, RANGE = 420; if (this.wreckOf !== map) { this.wreckOf = map; const i = (map.marks ?? []).findIndex(q => q[1] === 'saucer'); this.wreckAt = i < 0 ? null : map.places[i]; this.ping = 0; }
    const at = this.wreckAt, dx = at ? at[1] - E[0] : 0, dz = at ? at[2] - E[2] : 0, d = Math.hypot(dx, dz), k = at && on ? clamp(1 - d / RANGE, 0, 1) ** 1.6 * open : 0; let u = this.ufo; if (!u && !k) return;
    if (!u) {
      const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), l = c.createOscillator(); f.type = 'lowpass'; g.gain.value = 0; l.frequency.value = 2.3; l.start();
      for (const [type, hz, vol, wob] of [['sawtooth', 98, .3, 5], ['sawtooth', 98.9, .3, 5], ['sine', 392, .5, 26]]) { const o = c.createOscillator(), v = c.createGain(), w = c.createGain(); o.type = type; o.frequency.value = hz; v.gain.value = vol; w.gain.value = wob; l.connect(w).connect(o.frequency); o.connect(v).connect(f); o.start(); }
      f.connect(g).connect(p).connect(this.out); u = this.ufo = { f, g, p };
    }
    const set = (q, v) => q.setTargetAtTime(v, t, .06), ahead = (dx * right[2] - dz * right[0]) / Math.max(4, d), pan = clamp((dx * right[0] + dz * right[2]) / Math.max(10, d), -1, 1), cut = lerp(500, 3600, smooth(-.7, .5, ahead));
    set(u.g.gain, .16 * k); set(u.p.pan, pan); set(u.f.frequency, cut);
    if (k && t > this.ping) { this.ping = t + lerp(.35, 2.2, clamp(d / RANGE, 0, 1)); this.tone(t, 'triangle', 1250, 620, .16, .05 + .15 * k, pan, { cut, wob: 40, rate: 18 }); }
  }
  event(e, d, pan, open, t) {
    const k = clamp(1.15 - d / 130, 0, 1) ** 2 * open; if (k < .01) return; const { what } = e;
    if (what === 'horn') { const f = e.low ? 185 : 330 + e.id % 7 * 22; for (const i of [1, 1.26]) this.tone(t, 'sawtooth', f * i, f * i, e.long, .10 * k, pan, { cut: 2400 }); if (e.long < .5) for (const i of [1, 1.26]) this.tone(t + e.long + .12, 'sawtooth', f * i, f * i, e.long * 1.4, .10 * k, pan, { cut: 2400 }); }
    else if (what === 'bell') for (const i of [0, .16]) this.tone(t + i, 'sine', 2100, 2080, .3, .05 * k, pan); else if (what === 'baa') this.tone(t, 'sawtooth', 340 + Math.random() * 120, 290, .7, .05 * k, pan, { cut: 1500, wob: 34, rate: 9 }); else if (what === 'moo') this.tone(t, 'sawtooth', 120, 92, 1.3, .12 * k, pan, { cut: 620, wob: 4, rate: 4 }); else if (what === 'honk') this.tone(t, 'sawtooth', 420, 330, .22, .05 * k, pan, { cut: 1800 });
    else if (what === 'yell') {
      const keys = Object.keys(this.shouts).filter(q => q.startsWith(e.how) && !(this.clean && /raw/.test(q))); if (!keys.length) return; const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
      s.buffer = this.shouts[DECK.pick(keys)]; s.playbackRate.value = .95 + Math.random() * .12; f.type = 'lowpass'; f.frequency.value = lerp(1500, 14000, open) / (1 + d / 60); g.gain.value = 1.1 * k ** .5 * open ** .3; p.pan.value = clamp(pan, -.9, .9); s.connect(f).connect(g).connect(p).connect(this.out); s.start(t);
    } else if (what === 'flap' || what === 'crash') { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), crash = what === 'crash', n = crash ? 1 : 9; s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = crash ? 1400 : 700; b.Q.value = .8; p.pan.value = clamp(pan, -1, 1); g.gain.setValueAtTime(0, t); for (let i = 0; i < n; i++) { g.gain.linearRampToValueAtTime((crash ? clamp(e.v / 14, .1, .7) : .10 * (1 - i / n)) * k, t + i * .075 + .012); g.gain.linearRampToValueAtTime(0.0001, t + i * .075 + (crash ? .5 : .06)); } s.connect(b).connect(g).connect(p).connect(this.out); s.start(t, Math.random()); s.stop(t + 1); }
  }
}
