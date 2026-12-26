// Builds a world from an entry in js/maps.js: terrain, roads, stages, pace notes and props. No rendering in here.
const CELL = 4;                                             // 4 m height grid; a world is map.half metres from the middle to each edge
const CHUNK = 32;                                           // cells per chunk side (128 m)
const SURF = {                                              // hard: tyres squeal instead of digging in
  tarmac: { mu: 1.1, drag: .10, squeal: 1, hard: 1, name: 'TARMAC' },
  pavement: { mu: 1.05, drag: .14, squeal: .9, hard: 1, name: 'CITY' },
  cobble: { mu: 1.02, drag: .14, squeal: .5, hard: 1, name: 'COBBLES' },
  gravel: { mu: .88, drag: .22, squeal: .1, name: 'GRAVEL', dust: [168, 140, 104] },
  dirt:   { mu: .88, drag: .22, squeal: .1, name: 'RED DIRT', dust: [196, 112, 72] },
  piste:  { mu: .84, drag: .26, squeal: 0, name: 'PISTE', dust: [220, 190, 130] },
  snow:   { mu: .68, drag: .25, squeal: 0, name: 'SNOW', dust: [232, 238, 248] },
  ice:    { mu: .46, drag: .08, squeal: 0, name: 'ICE', dust: [220, 236, 246] },
  trap:   { mu: .62, drag: 3.4, squeal: 0, name: 'GRAVEL TRAP', dust: [206, 184, 140] },
  grass:  { mu: .72, drag: .9, squeal: 0, name: 'GRASS', dust: [112, 104, 66] },
  sand:   { mu: .6, drag: 1.7, squeal: 0, name: 'SAND', dust: [214, 192, 140] },
  dune:   { mu: .66, drag: 1.1, squeal: 0, name: 'DUNES', dust: [222, 192, 130] },
  redsand: { mu: .7, drag: .8, squeal: 0, name: 'DESERT', dust: [200, 118, 76] },
  rock:   { mu: .70, drag: .5, squeal: .2, name: 'ROCK', dust: [130, 126, 120] },
  regolith: { mu: 2.1, drag: .2, squeal: 0, name: 'MOON ROAD', dust: [170, 170, 176] },      // extra bite makes up for the low gravity
  duff:   { mu: .74, drag: .8, squeal: 0, name: 'FOREST FLOOR', dust: [150, 124, 90] },
  scrub:  { mu: .72, drag: .75, squeal: 0, name: 'HIGH DESERT', dust: [178, 156, 120] },
  golden: { mu: .74, drag: .8, squeal: 0, name: 'DRY GRASS', dust: [206, 180, 120] },
  river:  { mu: .4, drag: 3, squeal: 0, name: 'WATER', dust: [200, 220, 230] },
  moondust: { mu: 1.8, drag: .5, squeal: 0, name: 'MOON DUST', dust: [150, 150, 156] },
};

function spline(p, closed) {
  const out = [], n = p.length, at = i => closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 60; k++) {
      const t = k / 60;
      out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
  }
  out.push(closed ? out[0] : p[n - 1]);
  // resample evenly, about 4 m apart
  const acc = [0]; for (let i = 1; i < out.length; i++) acc.push(acc[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  const L = acc.at(-1), m = Math.round(L / 4), res = [];
  for (let i = 0, j = 0; i < m + (closed ? 0 : 1); i++) {
    const s = i * L / m; while (j < acc.length - 2 && acc[j + 1] < s) j++;
    const t = (s - acc[j]) / (acc[j + 1] - acc[j] || 1);
    res.push([lerp(out[j][0], out[j + 1][0], t), lerp(out[j][1], out[j + 1][1], t)]);
  }
  return { pts: res, step: L / m, length: L };
}

class World {
  constructor(map = MAPS[0], lazy) {
    this.map = map; this.half = map.half ?? 1248; this.gn = this.half * 2 / CELL + 1; if (lazy) return; this.gravity = map.gravity ?? 9.81; this.roads = [];
    this.near = new Map();                                  // 8 m cell -> [road, sample, dist2]
    map.roads.forEach((d, r) => this.addRoad(d, r)); if (this.decks) this.skin = (x, z) => { const q = this.roadAt(x, z, 14), O = q?.road.over; return O && Math.abs(q.i - O.at) <= O.n + 1 ? q.y : this.terrain(x, z); };      // on a bridge the ground is its deck
    map.prepare?.(this);
    this.buildTerrain();
    this.makeStages();
    this.placeProps();
  }

  // ---- roads ----------------------------------------------------------------
  addRoad(def, id) {
    const { pts, step, length } = spline(def.pts, def.closed), n = pts.length;
    const wrap = i => def.closed ? (i + n) % n : clamp(i, 0, n - 1);
    const road = { id, name: def.name, closed: !!def.closed, half: def.half, n, step, length, wrap, x: pts.map(p => p[0]), z: pts.map(p => p[1]) };
    road.tx = []; road.tz = [];
    for (let i = 0; i < n; i++) {
      const a = wrap(i - 1), b = wrap(i + 1), dx = road.x[b] - road.x[a], dz = road.z[b] - road.z[a], l = Math.hypot(dx, dz);
      road.tx.push(dx / l); road.tz.push(dz / l);
    }
    road.curv = road.x.map((_, i) => {                      // signed, positive = left when driving forwards
      const a = wrap(i - 2), b = wrap(i + 2), h = wrapAngle(Math.atan2(road.tx[b], road.tz[b]) - Math.atan2(road.tx[a], road.tz[a]));
      return h / (4 * step);
    });
    let y = road.x.map((x, i) => Math.max(5, this.map.height(x, road.z[i])));
    const blur = w => { const o = y; y = o.map((_, i) => { let s = 0; for (let k = -w; k <= w; k++) s += o[wrap(i + k)]; return s / (2 * w + 1); }); };
    blur(10);
    const g = (this.map.grade ?? .115) * step;                                  // steepest gradient
    const top = this.map.fill && y.map(v => -v), ease = y => { for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n * 2; i++) y[i % n] = Math.min(y[i % n], (i % n === 0 && !def.closed) ? Infinity : y[wrap(i % n - 1)] + g);
      for (let i = n * 2; i-- > 0;) y[i % n] = Math.min(y[i % n], (i % n === n - 1 && !def.closed) ? Infinity : y[wrap(i % n + 1)] + g);
    } }; ease(y); if (top) { ease(top); y = y.map((v, i) => (v - top[i]) / 2); }      // fill: raise the hollows as much as the crests are cut, instead of only cutting
    blur(6); blur(4); if (this.map.calm) blur(this.map.calm);
    road.surf = y.map((h, i) => this.map.surf(road, i, h));
    // Crests on straight, loose sections: these are the jumps.
    road.jumps = [];
    let last = -60;
    for (let i = 30; i < n - 30 && this.map.jumps !== false; i++) {
      if (i - last < 95 || SURF[road.surf[i]].hard || road.surf[i] === 'ice') continue;
      let k = 0; for (let j = -7; j <= (this.map.run ?? (this.map.id === 'island' ? 14 : 24)); j++) k = Math.max(k, Math.abs(road.curv[wrap(i + j)]));
      if (k > (this.map.straight ?? .0075)) continue;
      last = i; road.jumps.push(i);
      for (let j = -9; j <= 9; j++) y[wrap(i + j)] += 1.55 * (this.map.hop ?? 1) * Math.exp(-((j * step / 9.5) ** 2));
    }
    road.y = y; this.map.shape?.(this, road, y); road.jumps.sort((a, b) => a - b);
    if (!def.closed) for (const end of [0, n - 1]) {          // junctions: meet the older road at its own height
      const q0 = this.roadAt(road.x[end], road.z[end], 40); if (!q0) continue;
      let hold = q0.y;
      for (let k = 0; k < 40; k++) {
        const i = end ? n - 1 - k : k, q = this.roadAt(road.x[i], road.z[i], 14);
        if (q) hold = q.y;
        y[i] = lerp(y[i], hold, 1 - smooth(10, 130, k * step));
      }
    }
    road.y = y; road.hump = y.map((h, i) => Math.max(1e-4, (2 * h - y[wrap(i - 3)] - y[wrap(i + 3)]) / (9 * step * step)));      // how sharply the road falls away
    this.roads.push(road); const O = road.over, up = i => O && Math.min(Math.abs(i - O.at), n - Math.abs(i - O.at)) <= O.n;      // the deck of a bridge over the same road has a map of its own, see roadAt
    for (let i = 0; i < n; i++) {
      const near = up(i) ? this.decks ??= new Map() : this.near, wide = up(i) ? 2 : 6;
      const cx = Math.floor(road.x[i] / 8), cz = Math.floor(road.z[i] / 8);
      for (let a = -wide; a <= wide; a++) for (let b = -wide; b <= wide; b++) {
        const d = ((cx + a + .5) * 8 - road.x[i]) ** 2 + ((cz + b + .5) * 8 - road.z[i]) ** 2, key = (cx + a) * 4096 + cz + b, o = near.get(key);
        if (!o) near.set(key, [id, i, d]);
        else { if (this.map.circuit?.street && Math.abs(i - o[1]) > 12 && d < (o[4] ?? 1e9)) { o[3] = i; o[4] = d; }      // the other leg of a hairpin: which one is nearer depends on where in the cell you are
          if (d < o[2]) { if (this.map.circuit?.street && Math.abs(i - o[1]) > 12) { o[3] = o[1]; o[4] = o[2]; } o[0] = id; o[1] = i; o[2] = d; } }
      }
    }
    road.notes = this.paceNotes(road);
  }
  // Nearest road: sample index, signed offset (positive = left of the road direction), height.
  // Where a bridge carries it over itself, this.level (how high you are) decides.
  roadAt(x, z, max = 48) {
    if (this.decks && max > 0) { const q = this.roadIn(this.decks, x, z, max); if (q && this.level > q.y - 2.6 && q.dist < q.road.half + 1.5) return q; }
    return this.roadIn(this.near, x, z, max);
  }
  roadIn(near, x, z, max) {
    const c = near.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)); if (!c) return null;
    const r = this.roads[c[0]]; let bi = 0, bd = Infinity;
    for (let k = -4; k <= 4; k++) { const i = r.wrap(c[1] + k), d = (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    if (c[3] !== undefined) for (let k = -4; k <= 4; k++) { const i = r.wrap(c[3] + k), d = (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    const dx = x - r.x[bi], dz = z - r.z[bi], s = dx * r.tx[bi] + dz * r.tz[bi], off = dx * r.tz[bi] - dz * r.tx[bi];
    const over = Math.hypot(Math.max(0, Math.abs(s) - r.step), off); if (over > max) return null;
    const j = r.wrap(bi + Math.sign(s)), t = Math.min(1, Math.abs(s) / r.step);
    return { road: r, i: bi, s, off, dist: over, y: lerp(r.y[bi], r.y[j], t), surf: r.surf[bi] };
  }
  nearRoad(r, x, z, d) { for (let i = 0; i < r.n; i += 3) if ((r.x[i] - x) ** 2 + (r.z[i] - z) ** 2 < d * d) return true; return false; }
  paceNotes(r) {
    const notes = [], n = r.n;
    for (let i = 0; i < n;) {
      const k = r.curv[i];
      if (Math.abs(k) < .0085) { i++; continue; }
      let j = i, peak = 0, turn = 0;
      while (j < n && r.curv[j] * k > 0 && Math.abs(r.curv[j]) > .0065) { peak = Math.max(peak, Math.abs(r.curv[j])); turn += Math.abs(r.curv[j]) * r.step; j++; }
      const R = 1 / peak, grade = R < 17 ? 1 : R < 26 ? 2 : R < 38 ? 3 : R < 56 ? 4 : R < 82 ? 5 : 6;
      if (turn > .2) notes.push({ a: i, b: j, left: k > 0, grade: turn > 2.1 && R < 26 ? 0 : grade, long: (j - i) * r.step > 85 });
      i = j + 1;
    }
    for (const i of r.jumps) notes.push({ a: i, b: i, jump: true });
    return notes.sort((a, b) => a.a - b.a);
  }
  closest(r, x, z) { let b = 0, bd = 1e12; for (let i = 0; i < r.n; i++) { const d = (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; }
  // The next note ahead of road sample i, driving in direction dir.
  nextNote(r, i, dir) {
    let best = null, bd = 1e9;
    for (const m of r.notes) {
      let d = ((dir > 0 ? m.a : m.b) - i) * dir; if (r.closed) d = (d + r.n) % r.n;
      if (d >= 0 && d < bd) { bd = d; best = m; }
    }
    return best && bd * r.step < 260 ? { note: best, dist: bd * r.step, left: best.left === (dir > 0) } : null;
  }

  // ---- terrain ----------------------------------------------------------------
  buildTerrain() {
    const GN = this.gn, HALF = this.half; this.h = new Float32Array(GN * GN);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF; let h = this.map.height(x, z);
      const q = this.roadAt(x, z, 36);
      if (q) h = lerp(h, q.y - .14, 1 - smooth(q.road.half + 4.5, q.road.half + 24, q.dist));
      this.h[j * GN + i] = this.map.after ? this.map.after(this, h, x, z, this.roadAt(x, z, 47)) : h;
    }
  }
  terrain(x, z) {
    const GN = this.gn, HALF = this.half, u = clamp((x + HALF) / CELL, 0, GN - 1.001), v = clamp((z + HALF) / CELL, 0, GN - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GN + i, h = this.h;
    return a + b < 1 ? h[k] + (h[k + 1] - h[k]) * a + (h[k + GN] - h[k]) * b
      : h[k + GN + 1] + (h[k + GN] - h[k + GN + 1]) * (1 - a) + (h[k + 1] - h[k + GN + 1]) * (1 - b);
  }
  // What a wheel touches: height and surface.
  ground(x, z) {
    let h = this.terrain(x, z); const q = this.roadAt(x, z, this.brim ? 16 : 8);
    if (q) {
      const e = Math.abs(q.off) - q.road.half, b = q.road.brim?.[q.off > 0 ? 1 : -1][q.i] ?? 0;      // brim: how far the road's own level goes on past its edge, up to a wall with a drop behind it
      if (e < b + 1.4 && q.dist < q.road.half + b + 1.4) h = lerp(h, q.y, 1 - smooth(b, b + 1.4, e));
      const k = this.map.kerb ?? .3;      // kerbs count as road
      if (e < k && q.dist < q.road.half + k) return { h, surf: q.surf, road: true };
    }
    return { h, surf: this.natural(x, z, h), road: false };
  }
  slope(x, z) { return Math.hypot(this.terrain(x + 3, z) - this.terrain(x - 3, z), this.terrain(x, z + 3) - this.terrain(x, z - 3)) / 6; }
  natural(x, z, h) { return this.map.natural(this, x, z, h); }
  forest(x, z) { return this.map.forest(x, z); }

  // ---- stages ----------------------------------------------------------------
  makeStages() {
    const S = (name, road, from, to, blurb) => {
      const r = this.roads[road], len = r.closed ? ((to - from + r.n) % r.n || r.n) : to - from, k = Math.max(4, Math.round(len * r.step / (this.map.gap ?? 260))), cps = [];
      for (let i = 1; i <= k; i++) cps.push(r.wrap(from + Math.round(len * i / k)));
      const m = len * r.step;
      return { name, blurb, road: r, start: from, cps, len: m };
    };
    const spot = (v, road) => Array.isArray(v) ? this.closest(this.roads[road], v[0] * G, v[1] * G) : v < 0 ? this.roads[road].n + v : v;       // a place near the road, or a sample number (negative: from the end)
    this.stages = this.map.stages.map(([name, road, from, to, blurb]) => S(name, road, spot(from, road), spot(to, road), blurb));
  }

  // ---- props ----------------------------------------------------------------
  placeProps() {
    const R = rng(1997);
    this.trees = []; this.rocks = []; this.houses = []; this.loose = []; this.fans = []; this.gates = []; this.items = []; this.light = null;
    this.solid = new Map();
    const free = (x, z, m) => { const q = this.roadAt(x, z, 40); return !q || q.dist > q.road.half + m; };
    const cell = (i, j, o) => { const k = i * 4096 + j; (this.solid.get(k) ?? this.solid.set(k, []).get(k)).push(o); };
    const solid = (x, z, r, kind, h, pole) => cell(Math.floor(x / 16), Math.floor(z / 16), { x, z, r, kind, h, pole });      // pole: the item to knock over
    // A box: half width across, half depth along yaw, height.
    const block = (x, z, hw, hd, yaw, h) => { const s = Math.sin(yaw), c = Math.cos(yaw), o = { x, z, hw, hd, s, c, r: Math.hypot(hw, hd), h, kind: 'house' }, ex = Math.abs(c) * hw + Math.abs(s) * hd, ez = Math.abs(s) * hw + Math.abs(c) * hd; for (let i = Math.floor((x - ex) / 16); i <= Math.floor((x + ex) / 16); i++) for (let j = Math.floor((z - ez) / 16); j <= Math.floor((z + ez) / 16); j++) cell(i, j, o); };
    const spots = new Map(), clear = (x, z, m) => { const a = Math.floor(x / 48), b = Math.floor(z / 48); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of spots.get((a + i) * 999 + b + j) ?? []) if (Math.hypot(o.x - x, o.z - z) < m + o.r) return false; return true; };
    const item = (t, x, z, yaw, o = {}) => { const q = { t, x, z, yaw, y: this.terrain(x, z), ...o }; this.items.push(q); if (o.r) { const k = Math.floor(x / 48) * 999 + Math.floor(z / 48); (spots.get(k) ?? spots.set(k, []).get(k)).push(q); } return q; };
    const at = (r, i, off) => { i = r.wrap(i); return { x: r.x[i] + r.tz[i] * off, z: r.z[i] - r.tx[i] * off, yaw: Math.atan2(r.tx[i], r.tz[i]) }; };
    const clearHouse = (x, z, m) => this.houses.every(h => Math.hypot(h.x - x, h.z - z) > m + Math.max(h.w, h.d) * .75);

    const house = (road, i, side, back, type) => {
      const w = type === 'barn' ? 9 : 6 + R() * 3, d = type === 'barn' ? 14 : 6 + R() * 2.5, t = (road.half + back + w / 2) * side;
      const x = road.x[i] + road.tz[i] * t, z = road.z[i] - road.tx[i] * t;
      if (!free(x, z, w / 2 + 2.2) || !clearHouse(x, z, 7) || this.terrain(x, z) < 2.8) return;
      const yaw = Math.atan2(road.tx[i], road.tz[i]);
      this.houses.push({ x, z, y: Math.min(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => this.terrain(x + a * d / 2, z + b * d / 2))), w, d, h: type === 'barn' ? 5 : 3.2 + (R() < .4 ? 2.8 : 0), yaw, type, tint: R() });
      const rr = Math.min(w, d) / 2, sx = Math.sin(yaw), cz = Math.cos(yaw);
      for (let s = -(d / 2 - rr); s <= d / 2 - rr + .01; s += Math.max(1, (d - 2 * rr) / 3)) solid(x + sx * s, z + cz * s, rr * 1.04, 'house');
    };
    const kit = { R, free, solid, block, clear, clearHouse, house, item, at }; this.map.props(this, kit);
    // Things you can knock over.
    const loose = (kind, r, i, off, yaw = 0) => {
      const x = r.x[i] + r.tz[i] * off, z = r.z[i] - r.tx[i] * off; if (!free(x, z, .5)) return;
      this.loose.push({ kind, x, z, y: this.ground(x, z).h, yaw: Math.atan2(r.tx[i], r.tz[i]) + yaw, home: null });
    };
    for (const r of this.map.bare ? [] : this.roads) {      // bare: nothing loose along the roads
      for (const m of r.notes) {
        if (m.jump) { for (const e of [-1, 1]) loose('jump', r, r.wrap(m.a - 14), e * (r.half + 1.5), 0); continue; }
        if (m.grade > 3) continue;
        const out = m.left ? -1 : 1, len = m.b - m.a;
        for (let k = 0; k < 4; k++) { const i = r.wrap(m.a + Math.round(len * (.3 + k * .17))); loose(SURF[r.surf[i]].hard ? 'bale' : 'chev', r, i, out * (r.half + 2.1), m.left ? 0 : Math.PI); }
      }
      if (this.map.knock) for (let i = 17; i < r.n - 10; i += 31) for (let q = 0; q < 1 + i % 3; q++) loose(this.map.knock, r, i + q, (i & 1 ? 1 : -1) * (r.half + 1.2 + q * .5));
      for (let i = 0; i < r.n; i += 9) if (r.surf[i] === 'snow') for (const e of [-1, 1]) loose('post', r, i, e * (r.half + 1.1));
    }
    this.stages.forEach((s, k) => {
      const r = s.road, a = s.start, b = s.cps.at(-1);
      this.gates.push({ road: r, i: a, start: true, k }); if (b !== a) this.gates.push({ road: r, i: b, start: false, k });
      if (this.map.fans !== false) for (const i of [a, b]) for (let q = 0; q < 14; q++) {
        const e = q & 1 ? 1 : -1, j = r.wrap(i + Math.round((R() - .5) * 9)), off = e * (r.half + 2.6 + R() * 3.5), x = r.x[j] + r.tz[j] * off, z = r.z[j] - r.tx[j] * off;
        if (free(x, z, 2) && clearHouse(x, z, 1) && clear(x, z, .5)) this.fans.push({ x, z, y: this.terrain(x, z), t: R(), k: R() * 3 | 0 });
      }
    });
    // Rocks can also be driven over, by something with the wheels for it: their height, and which solid belongs to them.
    this.bumps = new Map(); for (const o of this.rocks) { const i = Math.floor(o.x / 16), j = Math.floor(o.z / 16), k = i * 4096 + j, top = o.s * .8, s = this.solid.get(k)?.find(q => q.kind === 'rock' && q.x === o.x && q.z === o.z); if (s) s.bump = top; (this.bumps.get(k) ?? this.bumps.set(k, []).get(k)).push({ x: o.x, z: o.z, y: o.y, r: o.s, top }); }
    for (const g of this.gates) for (const e of [-1, 1]) { const r = g.road; const o = e * (r.half + (this.map.gateOut ?? 1)); solid(r.x[g.i] + r.tz[g.i] * o, r.z[g.i] - r.tx[g.i] * o, .3, 'post'); }
    this.map.late?.(this, kit);
    for (const o of this.loose) o.home = { x: o.x, y: o.y, z: o.z, yaw: o.yaw };
  }
  // Is there a building within pad metres of this point, at least as tall as y?
  walled(x, z, y, pad) {
    for (const o of this.solidsNear(x, z)) if (o.kind === 'house') { const dx = x - o.x, dz = z - o.z, d = o.hw ? Math.hypot(Math.max(0, Math.abs(dx * o.c - dz * o.s) - o.hw), Math.max(0, Math.abs(dx * o.s + dz * o.c) - o.hd)) : Math.hypot(dx, dz) - o.r; if (d < pad && y < this.terrain(o.x, o.z) + (o.h ?? 7)) return true; }
    return false;
  }
  bumpsNear(x, z, max) { const a = Math.floor(x / 16), b = Math.floor(z / 16), out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of this.bumps.get((a + i) * 4096 + b + j) ?? []) if (o.top <= max && Math.hypot(o.x - x, o.z - z) < o.r + 4) out.push(o); return out; }
  *solidsNear(x, z) {
    const a = Math.floor(x / 16), b = Math.floor(z / 16);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.solid.get((a + i) * 4096 + b + j); if (l) yield* l; }
  }
}
