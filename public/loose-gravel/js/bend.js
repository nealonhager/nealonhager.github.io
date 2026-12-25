// Bend, Oregon, one to one: every street inside the city limits and the Cascade Lakes Highway up to Mt Bachelor. Too big to build in one go,
// so this world makes itself in 128 m tiles as you get near them. The data is js/bend-data.js, made by map-data/build-city.mjs. +x is west, +z is north.
const TILE = 128, TC = 32;                                  // metres, and 4 m cells, per tile
function inflate64(s) {                                     // raw deflate, base64 -> bytes. Small and synchronous
  const a = Uint8Array.from(atob(s), c => c.charCodeAt(0)); let o = new Uint8Array(a.length * 5), n = 0, p = 0, bb = 0, bn = 0;
  const bits = k => { while (bn < k) { bb |= a[p++] << bn; bn += 8; } const v = bb & (1 << k) - 1; bb >>>= k; bn -= k; return v; };
  const table = L => { const c = new Uint16Array(16), f = new Uint16Array(16), y = new Uint16Array(L.length); for (const l of L) c[l]++; c[0] = 0; for (let i = 1; i < 16; i++) f[i] = f[i - 1] + c[i - 1]; L.forEach((l, i) => { if (l) y[f[l]++] = i; }); return { c, y }; };
  const sym = t => { let code = 0, first = 0, i = 0; for (let l = 1; l < 16; l++) { if (!bn) { bb = a[p++]; bn = 8; } code |= bb & 1; bb >>>= 1; bn--; const c = t.c[l]; if (code - c < first) return t.y[i + code - first]; i += c; first = first + c << 1; code <<= 1; } throw Error('bad data'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const room = k => { if (n + k > o.length) { const q = new Uint8Array(o.length * 2 + k); q.set(o); o = q; } };
  for (let last = 0; !last;) {
    last = bits(1); const type = bits(2); if (!type) { bb = bn = 0; const l = a[p] | a[p + 1] << 8; p += 4; room(l); o.set(a.subarray(p, p + l), n); p += l; n += l; continue; }
    let lt, dt; if (type === 1) { lt = table([...Array(144).fill(8), ...Array(112).fill(9), ...Array(24).fill(7), ...Array(8).fill(8)]); dt = table(Array(30).fill(5)); }
    else { const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, cl = Array(19).fill(0); for (let i = 0; i < hc; i++) cl[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3); const ct = table(cl), L = []; while (L.length < hl + hd) { const s = sym(ct); if (s < 16) L.push(s); else { const v = s === 16 ? L.at(-1) : 0; for (let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); r--;) L.push(v); } } lt = table(L.slice(0, hl)); dt = table(L.slice(hl)); }
    for (;;) { let s = sym(lt); if (s < 256) { room(1); o[n++] = s; continue; } if (s === 256) break; s -= 257; const l = LB[s] + bits(LE[s]), q = sym(dt), d = DB[q] + bits(DE[q]); room(l); for (let i = 0; i < l; i++, n++) o[n] = o[n - d]; }
  }
  return o.subarray(0, n);
}
class Reader { constructor(s) { this.a = inflate64(s); this.p = 0; } u() { let v = 0, k = 1, b; do { b = this.a[this.p++]; v += (b & 127) * k; k *= 128; } while (b > 127); return v; } s() { const v = this.u(); return v & 1 ? -(v + 1) / 2 : v / 2; } }

// Vince Genna Stadium in metres from home plate: the outfield wall and the fences along the lines. What it looks like is in js/bend-landmarks.js.
const GENNA = { x: -14069, z: -194, y: 1130.5, wall: [[97.2, -13.5], [97.2, 67], [90.3, 76], [76.8, 88.5], [58.8, 96.3], [40.8, 99.3], [8, 99.3], [-23.7, 99.3]], net: [[97.2, -13.5], [46, -13.5]], foul: [[-14.4, 46], [-14.4, 78]] };
// The sculptures on the roundabouts, and buildings that do not look like any other: [what, x, z].
const BEND_ART = [['phoenix', -11468, 1292], ['hdspiral', -10497, 266], ['redsides', -12176, 302], ['lodestar', -12681, -504], ['orb', -9623, 964], ['bigears', -11494, 326], ['grizzly', -14512, 1217], ['logger', -12283, -496], ['planter', -11775, -468], ['yakaya', -12352, -218], ['compass', -11132, -714], ['milkyway', -9585, 2538], ['soundgarden', -11339, -752], ['earthsong', -10421, 2127], ['sunrise', -9474, 1543], ['gardengate', -11473, 1921], ['buckaroo', -12049, 1936], ['workforce', -14829, 3469], ['evolution', -15296, 722], ['kickoff', -16432, 5156], ['gilded', -12660, -2851], ['ghost', -13240, 122]];
const BEND_LOOKS = [['museum', -12655.5, 1149.5], ['tower', -12827, 1529], ['church', -13090, 1241.5], ['brewery', -12240.5, 210.5], ['pavilion', -12109, 354.5], ['glenskull', -14426.5, -692], ['fieldhouse', -13995.5, -227.5]];
const BEND_SHOPS = [];      // [icon, x, z, name, face], filled in by js/bend-shops.js
const spotted = (l, x, z, r) => l.find(p => Math.hypot(p[1] - x, p[2] - z) < r)?.[0];
const isle = g => Math.min(g.r - 1, 22);       // the kerb of a roundabout's island
const within = (L, x, z) => { let c = false; for (const p of L) for (let i = 0; i + 3 < p.length; i += 2) if ((p[i + 1] > z) !== (p[i + 3] > z) && x < p[i] + (p[i + 2] - p[i]) * (z - p[i + 1]) / (p[i + 3] - p[i + 1])) c = !c; return c; };
class BigWorld extends World {
  constructor(map) { super(map, true); this.setup(); }
  setup() {
    this.big = true; const D = this.data = this.map.data; this.half = this.map.half; this.gn = this.half * 2 / CELL + 1; this.gravity = 9.81; this.level = null; this.roads = []; this.tiles = new Map(); this.near = null; this.R = rng(5);
    this.solid = new Map(); this.bumps = new Map(); this.trees = this.rocks = this.houses = this.fans = this.items = []; this.loose = []; this.gates = []; this.light = null;
    const grid = (g, bilinear) => { const r = new Reader(g.d), v = new Int32Array(g.w * g.h), w = g.w; for (let j = 0, k = 0; j < g.h; j++) for (let i = 0; i < w; i++, k++) { const a = i ? v[k - 1] : j ? v[k - w] : 0; v[k] = r.s() + (bilinear && i && j ? a + v[k - w] - v[k - w - 1] : a); } return v; };
    this.dem = grid(D.dem, true); this.far = grid(D.far, false);
    this.readSignals(); this.readRoads(); this.readAreas(); this.readBuildings(); this.levelWater(); this.levelRoads(); this.bin();
    for (const r of this.roads) { r.notes = r.route ? this.paceNotes(r) : null; }
    this.makeStages(); this.signs();
  }
  // ---- bare land, from the elevation grid ------------------------------------
  land(x, z) {
    const g = this.data.dem, u = clamp((x - g.x) / g.step, 0, g.w - 1.001), v = clamp((z - g.z) / g.step, 0, g.h - 1.001), i = u | 0, j = v | 0, k = j * g.w + i, h = this.dem; let a = u - i, b = v - j;
    return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + g.w] * (1 - a) + h[k + g.w + 1] * a) * b) / g.q;
  }
  distant(x, z) { const g = this.data.far, u = clamp((x - g.x) / g.step, 0, g.w - 1.001), v = clamp((z - g.z) / g.step, 0, g.h - 1.001), i = u | 0, j = v | 0, k = j * g.w + i, h = this.far, a = u - i, b = v - j; return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + g.w] * (1 - a) + h[k + g.w + 1] * a) * b) / g.q; }

  // ---- streets ----------------------------------------------------------------
  readRoads() {
    const D = this.data, r = new Reader(D.roads), n = r.u(), joints = new Map(); this.joints = joints;
    for (let id = 0; id < n; id++) {
      const k = r.u(), f = r.u(), name = D.names[r.u()], m = r.u(), P = []; let x = 0, z = 0, half = 4, sub = name; const marks = [];
      for (let i = 0; i < m; i++) { x += r.s(); z += r.s(); const b = r.u(); if (b & 2) { half = r.u() / 10; sub = D.names[r.u()]; marks.push([i, half, sub]); } P.push([x / 5, z / 5, b & 1]); }
      const closed = !!(f & 1), acc = [0]; for (let i = 1; i < m; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const L = acc[m - 1], c = Math.max(3, Math.round(L / 4)), cnt = c + (closed ? 0 : 1), step = L / c, X = new Array(cnt), Z = new Array(cnt), bridge = new Uint8Array(cnt), names = []; let mi = 0, wide = 0;
      const wides = []; for (let i = 0, j = 0; i < cnt; i++) {
        const s = i * step; while (j < m - 2 && acc[j + 1] <= s) j++; const t = clamp((s - acc[j]) / (acc[j + 1] - acc[j] || 1), 0, 1); X[i] = lerp(P[j][0], P[j + 1][0], t); Z[i] = lerp(P[j][1], P[j + 1][1], t); bridge[i] = P[j][2];
        while (mi < marks.length && acc[marks[mi][0]] <= s + step / 2) { names.push([i, marks[mi][2]]); wide = marks[mi][1]; mi++; } wides.push(wide);
      }
      const route = f & 8 ? name : null, road = { id, name, k, route, closed, one: !!(f & 2), ring: !!(f & 16), n: cnt, step, length: L, x: X, z: Z, bridge, names, half: route ? wides.slice().sort((a, b) => a - b)[cnt >> 1] : wides[0], jumps: [], wrap: closed ? i => (i % cnt + cnt) % cnt : i => i < 0 ? 0 : i >= cnt ? cnt - 1 : i };
      for (let i = 0; i < m - (closed ? 1 : 0); i++) { const key = Math.round(P[i][0] * 5) * 262144 + Math.round(P[i][1] * 5), s = road.wrap(Math.round(acc[i] / step)); (joints.get(key) ?? joints.set(key, []).get(key)).push([road, s]); }
      // Round the corners off, a little for streets and more where the clock is running.
      for (let pass = 0; pass < (route ? 14 : 5); pass++) { let px = X[road.wrap(-1)], pz = Z[road.wrap(-1)]; for (let i = 0; i < cnt; i++) { const j = road.wrap(i + 1), ox = X[i], oz = Z[i]; if (closed || i && i < cnt - 1) { X[i] = (px + 2 * ox + X[j]) / 4; Z[i] = (pz + 2 * oz + Z[j]) / 4; } px = ox; pz = oz; } }
      this.roads.push(road);
    }
    // Roundabouts are round, and a stage that uses one goes round it too: smoothing its corners must not take it over the island.
    for (const g of this.rings) {
      const by = this.roads.filter(r => r.ring && Math.hypot(r.x[r.n >> 1] - g.x, r.z[r.n >> 1] - g.z) < g.r + 9); g.half = by.length ? Math.max(...by.map(r => r.half)) : 3.4; const C = g.r + g.half;
      for (const r of this.roads) if (r.ring || r.route) for (let pass = 0; pass < (r.route ? 12 : 1); pass++) { let px = 0, pz = 0; for (let i = 0; i < r.n; i++) {
        const dx = r.x[i] - g.x, dz = r.z[i] - g.z, d = Math.hypot(dx, dz), ox = r.x[i], oz = r.z[i], a = r.wrap(i - 1), b = r.wrap(i + 1); if (d > C + 14 || d < .1) { px = ox; pz = oz; continue; }
        if (r.ring) { if (Math.abs(d - C) < C * .4) { r.x[i] = g.x + dx / d * C; r.z[i] = g.z + dz / d * C; } continue; }
        if (pass && a !== i && b !== i) { r.x[i] = (px + 2 * ox + r.x[b]) / 4; r.z[i] = (pz + 2 * oz + r.z[b]) / 4; } px = ox; pz = oz;
        const X = r.x[i] - g.x, Z = r.z[i] - g.z, e = Math.hypot(X, Z); if (e < C) { r.x[i] = g.x + X / e * C; r.z[i] = g.z + Z / e * C; }
      } }
    }
    for (const [k, l] of joints) if (l.length < 2) joints.delete(k);
    for (const l of joints.values()) for (const [r, i] of l) (r.links ??= []).push([i, l]);
    // Streets that end on another one follow it if its corner was rounded off.
    for (const l of joints.values()) { const main = l.find(([r]) => r.route) ?? l.find(([r]) => r.ring) ?? l.reduce((a, b) => a[0].k <= b[0].k ? a : b), [m, mi] = main, tx = m.x[mi], tz = m.z[mi]; for (const [r, i] of l) { if (r === m) continue; const dx = tx - r.x[i], dz = tz - r.z[i]; if (Math.hypot(dx, dz) > 14) continue; for (let q = -6; q <= 6; q++) { const j = i + q; if (!r.closed && (j < 0 || j >= r.n)) continue; const w = 1 - Math.abs(q) / 7, c = r.wrap(j); r.x[c] += dx * w; r.z[c] += dz * w; } } }
    for (const r of this.roads) { r.tx = new Array(r.n); r.tz = new Array(r.n); for (let i = 0; i < r.n; i++) { const a = r.wrap(i - 1), b = r.wrap(i + 1), dx = r.x[b] - r.x[a], dz = r.z[b] - r.z[a], l = Math.hypot(dx, dz) || 1; r.tx[i] = dx / l; r.tz[i] = dz / l; }
      r.curv = new Array(r.n); for (let i = 0; i < r.n; i++) { const a = r.wrap(i - 2), b = r.wrap(i + 2); r.curv[i] = wrapAngle(Math.atan2(r.tx[b], r.tz[b]) - Math.atan2(r.tx[a], r.tz[a])) / (4 * r.step); } }
  }
  readSignals() { const r = new Reader(this.data.signals); this.sig = []; this.rings = []; for (let i = r.u(); i--;) this.sig.push([r.s() / 2, r.s() / 2, r.u()]); for (let i = r.u(); i--;) this.rings.push({ x: r.s() / 2, z: r.s() / 2, r: r.u() / 2 }); this.rings = this.rings.filter(g => g.r > 4); }
  readAreas() {
    const r = new Reader(this.data.areas), poly = () => { const n = r.u(), p = new Float32Array(n * 2); let x = 0, z = 0; for (let i = 0; i < n; i++) { x += r.s(); z += r.s(); p[i * 2] = x / 2; p[i * 2 + 1] = z / 2; } return p; };
    this.areas = []; for (let i = r.u(); i--;) { const k = r.u(), L = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let j = r.u(); j--;) { const p = poly(); L.push(p); for (let q = 0; q < p.length; q += 2) { x0 = Math.min(x0, p[q]); x1 = Math.max(x1, p[q]); z0 = Math.min(z0, p[q + 1]); z1 = Math.max(z1, p[q + 1]); } } this.areas.push({ k, L, x0, x1, z0, z1 }); }
    for (const p of this.map.pads) for (const [x0, z0, x1, z1] of p.paved) this.areas.push({ k: 4, L: [[x0, z0, x1, z0, x1, z1, x0, z1, x0, z0]], x0, z0, x1, z1 });
    this.lines = []; for (let i = r.u(); i--;) { const k = r.u(); this.lines.push({ k, p: poly() }); }
    this.limits = []; for (let i = r.u(); i--;) this.limits.push(poly()); this.limits.sort((a, b) => b.length - a.length);
    // Even 4 m samples along canals, rails and lifts.
    this.rails = []; this.flow = []; this.lifts = []; for (const { k, p } of this.lines) { const o = []; let left = 0; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz) || 1; for (let s = left; s < l; s += 4) o.push([p[i] + dx * s / l, p[i + 1] + dz * s / l, dx / l, dz / l]); left = (4 - (l - left) % 4) % 4; } if (k === 1 || k > 3) this.flow.push({ k, wide: k === 1 ? 3.6 : k === 4 ? 3 : 0, p: o }); else if (k === 2) this.rails.push(o); else this.lifts.push(p); }
  }
  inLimits(x, z) { const p = this.limits[0]; let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }
  readBuildings() { const r = new Reader(this.data.buildings); this.blds = []; let x = 0, z = 0; for (let i = r.u(); i--;) { x += r.s(); z += r.s(); const w = r.u() / 2, d = r.u() / 2, yaw = r.u() / 127.9 * Math.PI, t = r.u(); this.blds.push({ x: x / 2, z: z / 2, w, d, yaw, k: t >> 4, lv: t & 15, id: this.blds.length }); } }
  // ---- water -------------------------------------------------------------------
  // Still water is level. Running water only ever goes down: the lowest land across the stream, evened out so that it never climbs.
  levelWater() {
    const put = (m, x, z, v) => { const k = Math.floor((x + this.half) / TILE) * 4096 + Math.floor((z + this.half) / TILE), l = m.get(k); if (l) l.push(v); else m.set(k, [v]); }; this.binF = new Map(); this.binW = new Map();
    const even = (y, w) => y.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - w); k <= Math.min(y.length - 1, i + w); k++) { s += y[k]; n++; } return s / n; });
    for (const f of this.flow) {
      const w = f.k === 5 ? 9 : 5, cut = f.k === 1 ? 1.3 : f.k === 4 ? .7 : .2, raw = even(f.p.map(([x, z, a, b]) => Math.min(...[-w, 0, w].map(o => this.land(x + b * o, z - a * o))) - cut), 3), n = raw.length, dn = raw.slice(), up = raw.slice();
      for (let i = 1; i < n; i++) dn[i] = Math.min(dn[i], dn[i - 1]); for (let i = n - 1; i--;) up[i] = Math.max(up[i], up[i + 1]);
      even(dn.map((v, i) => (v + up[i]) / 2), 4).forEach((y, i) => { const p = f.p[i]; p[4] = y; p[5] = f.wide; put(this.binF, p[0], p[1], p); });
    }
    const T0 = v => Math.floor((v + this.half) / TILE);
    for (const a of this.areas) if (a.k === 1) {
      const y = []; let run = 0; for (const p of a.L) for (let i = 0; i < p.length; i += 2) y.push(this.land(p[i], p[i + 1])); a.y = y.sort((p, q) => p - q)[Math.floor(y.length * .2)] - .3;
      for (let i = T0(a.x0); i <= T0(a.x1); i++) for (let j = T0(a.z0); j <= T0(a.z1); j++) for (const p of this.binF.get(i * 4096 + j) ?? []) if (p[0] > a.x0 && p[0] < a.x1 && p[1] > a.z0 && p[1] < a.z1 && within(a.L, p[0], p[1])) run++;
      a.runs = run > 2; for (let i = T0(a.x0 - 13); i <= T0(a.x1 + 13); i++) for (let j = T0(a.z0 - 13); j <= T0(a.z1 + 13); j++) { const k = i * 4096 + j, l = this.binW.get(k); if (l) l.push(a); else this.binW.set(k, [a]); }
    }
  }
  // For each corner of the 4 m grid: how far inside the water it is (less than nothing: on the bank), and how high the water stands. null: a dry tile.
  water(t) {
    if (t.w !== undefined) return t.w; const M = 12, N = 33, F = []; let W = null; const put = (k, d, y) => { W ??= { d: new Float32Array(N * N).fill(-M), y: new Float32Array(N * N) }; if (d > W.d[k]) { W.d[k] = d; W.y[k] = y; } };
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of this.binF.get((t.i + a) * 4096 + t.j + b) ?? []) F.push(p);
    for (const a of this.binW.get(t.i * 4096 + t.j) ?? []) {
      const best = new Float32Array(N * N).fill(M * M), X = Array.from({ length: N }, () => []);
      for (const l of a.L) for (let i = 0; i + 3 < l.length; i += 2) {
        const x0 = l[i] - t.x0, z0 = l[i + 1] - t.z0 - .013, x1 = l[i + 2] - t.x0, z1 = l[i + 3] - t.z0 - .013, lo = Math.min(z0, z1), hi = Math.max(z0, z1); if (hi < -M || lo > TILE + M) continue;
        for (let q = Math.max(0, Math.ceil(lo / 4)); q <= Math.min(32, Math.floor(hi / 4)); q++) if ((z0 > q * 4) !== (z1 > q * 4)) X[q].push(x0 + (x1 - x0) * (q * 4 - z0) / (z1 - z0));
        const xl = Math.min(x0, x1), xh = Math.max(x0, x1), ux = x1 - x0, uz = z1 - z0, uu = ux * ux + uz * uz || 1; if (xh < -M || xl > TILE + M) continue;
        for (let q = Math.max(0, Math.ceil((lo - M) / 4)); q <= Math.min(32, (hi + M) / 4); q++) for (let p = Math.max(0, Math.ceil((xl - M) / 4)); p <= Math.min(32, (xh + M) / 4); p++) { const s = clamp(((p * 4 - x0) * ux + (q * 4 - z0) * uz) / uu, 0, 1), d = (p * 4 - x0 - ux * s) ** 2 + (q * 4 - z0 - uz * s) ** 2; if (d < best[q * N + p]) best[q * N + p] = d; }
      }
      for (let q = 0; q < N; q++) { X[q].sort((u, v) => u - v); for (let p = 0, i = 0; p < N; p++) { while (i < X[q].length && X[q][i] <= p * 4) i++; const k = q * N + p, d = Math.sqrt(best[k]) * (i & 1 ? 1 : -1); if (d <= -M) continue; let y = a.y; if (a.runs) { let bd = 1e9; const x = t.x0 + p * 4, z = t.z0 + q * 4; for (const f of F) { const e = (f[0] - x) ** 2 + (f[1] - z) ** 2; if (e < bd) { bd = e; y = f[4]; } } } put(k, d, y); } }
    }
    for (const f of F) if (f[5]) { const x = f[0] - t.x0, z = f[1] - t.z0, r = f[5] + M; for (let q = Math.max(0, Math.ceil((z - r) / 4)); q <= Math.min(32, (z + r) / 4); q++) for (let p = Math.max(0, Math.ceil((x - r) / 4)); p <= Math.min(32, (x + r) / 4); p++) { const dx = p * 4 - x, dz = q * 4 - z, s = clamp(dx * f[2] + dz * f[3], -2.1, 2.1), d = f[5] - Math.hypot(dx - s * f[2], dz - s * f[3]); if (d > -M) put(q * N + p, d, f[4]); } }
    return t.w = W;
  }
  // The height of the water here, if there is any within reach. far: how far up the bank still counts.
  waterAt(x, z, far = 0) { const t = this.tileAt(x, z), W = this.water(t); if (!W) return null; const k = Math.round((z - t.z0) / 4) * 33 + Math.round((x - t.x0) / 4); return W.d[k] > -far ? { y: W.y[k], d: W.d[k] } : null; }
  wet(x, z, h) { const w = this.waterAt(x, z, 4); return !!w && (w.y > 1750 ? w.d > 0 : h < w.y - .3); }
  // Heights: streets follow the land, meet at junctions, and are lifted over whatever they bridge.
  levelRoads() {
    const cell = (x, z) => Math.floor(x / 12) * 65536 + Math.floor(z / 12), under = new Map();
    const meet = n => { for (let pass = 0; pass < n; pass++) for (const l of this.joints.values()) { const m = l.reduce((s, [r, i]) => s + r.y[i], 0) / l.length; for (const [r, i] of l) { const d = m - r.y[i], w = clamp(Math.round(Math.abs(d) / .03 / r.step), 9, 30); if (Math.abs(d) < .02) continue; for (let q = -w; q <= w; q++) { const j = i + q; if (!r.closed && (j < 0 || j >= r.n)) continue; r.y[r.wrap(j)] += d * (1 - Math.abs(q) / (w + 1)); } } } };
    for (const r of this.roads) {
      let y = r.x.map((x, i) => this.land(x, r.z[i])); const w = r.k === 0 ? 9 : r.route || r.k < 4 ? 4 : 2; for (let pass = 0; pass < 2; pass++) { const o = y; y = o.map((_, i) => { let s = 0; for (let k = -w; k <= w; k++) s += o[r.wrap(i + k)]; return s / (2 * w + 1); }); } r.y = y;
      for (let i = 0; i < r.n;) { if (!r.bridge[i]) { i++; continue; } let j = i; while (j < r.n && r.bridge[j]) j++; const a = y[r.wrap(i - 1)], b = y[r.wrap(j)]; for (let k = i; k < j; k++) y[k] = lerp(a, b, (k - i + 1) / (j - i + 1)); i = j; }
    }
    meet(2);
    const put = (x, z, o) => { const k = cell(x, z); (under.get(k) ?? under.set(k, []).get(k)).push(o); };
    for (const r of this.roads) for (let i = 0; i < r.n; i++) if (!r.bridge[i]) put(r.x[i], r.z[i], [r, i]); for (const l of this.rails) for (const p of l) put(p[0], p[1], [null, 0, this.land(p[0], p[1]), p]);
    const up = new Map(), todo = [], raise = (r, i, d) => { let a = up.get(r); if (!a) up.set(r, a = new Float32Array(r.n)); if (d > a[i] + .01) { a[i] = d; todo.push([r, i]); } };
    for (const r of this.roads) for (let i = 0; i < r.n;) {
      if (!r.bridge[i]) { i++; continue; } let j = i, need = 0; while (j < r.n && r.bridge[j]) j++;
      for (let k = i; k < j; k++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [q, qi, qy, p] of under.get(cell(r.x[k] + a * 12, r.z[k] + b * 12)) ?? []) {
        if (q === r && Math.abs(qi - k) < 40 || q && Math.min(k - i, j - 1 - k) < 1) continue; const ux = q ? q.x[qi] : p[0], uz = q ? q.z[qi] : p[1], c = q ? Math.abs(q.tx[qi] * r.tx[k] + q.tz[qi] * r.tz[k]) : Math.abs(p[2] * r.tx[k] + p[3] * r.tz[k]); if (c < .8 && Math.hypot(ux - r.x[k], uz - r.z[k]) < r.half + 3) need = Math.max(need, (q ? q.y[qi] : qy) + 6.6 - r.y[k]);
      }
      for (let k = i; k < j; k++) { const w = this.waterAt(r.x[k], r.z[k], 2); if (w) need = Math.max(need, w.y + (w.d > 4.5 ? 2.6 : 1.4) - r.y[k]); }
      if (need > 0) for (let k = i - 5; k < j + 5; k++) if (r.closed || k >= 0 && k < r.n) raise(r, r.wrap(k), need); i = j;
    }
    const decks = new Map(); for (const r of this.roads) for (let i = 0; i < r.n; i++) if (r.bridge[i]) { const k = cell(r.x[i], r.z[i]); (decks.get(k) ?? decks.set(k, []).get(k)).push([r, i]); }
    for (const l of decks.values()) for (const [r, i] of l) if (!up.get(r)?.[i]) { raise(r, i, .02); }
    while (todo.length) { const [r, i] = todo.pop(), d = up.get(r)[i], s = r.k < 4 ? .042 : .07, n = d - s * r.step; if (n > .02) for (const j of [i - 1, i + 1]) if (r.closed || j >= 0 && j < r.n) raise(r, r.wrap(j), n); for (const [li, l] of r.links ?? []) if (li === i) for (const [q, qi] of l) if (q !== r) raise(q, qi, d);
      // Bridges side by side stand equally high.
      if (r.bridge[i]) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [q, qi] of decks.get(cell(r.x[i] + a * 12, r.z[i] + b * 12)) ?? []) if (q !== r && Math.abs(q.tx[qi] * r.tx[i] + q.tz[qi] * r.tz[i]) > .9 && Math.hypot(q.x[qi] - r.x[i], q.z[qi] - r.z[i]) < q.half + r.half + 3 && Math.abs((q.x[qi] - r.x[i]) * r.tx[i] + (q.z[qi] - r.z[i]) * r.tz[i]) < 2.2) raise(q, qi, r.y[i] + d - q.y[qi] - .25); }
    for (const [r, a] of up) for (let pass = 0; pass < (r.k < 4 ? 60 : 36); pass++) { let p = a[r.wrap(-1)]; for (let i = 0; i < r.n; i++) { const o = a[i]; a[i] = (p + 2 * o + a[r.wrap(i + 1)]) / 4; p = o; } }
    for (const [r, a] of up) for (let i = 0; i < r.n; i++) r.y[i] += a[i];
    const calm = () => { for (const r of this.roads) for (let pass = 0; pass < 3; pass++) { const o = r.y.slice(); for (let i = 1; i < r.n - 1; i++) r.y[i] = (o[i - 1] + 2 * o[i] + o[i + 1]) / 4; } };
    meet(3); calm(); meet(2);
    // A roundabout is one flat, gently tilted plate, and everything that comes into it runs on to that plate.
    for (const g of this.rings) {
      const C = g.r + g.half, on = [], all = []; for (const r of this.roads) for (let i = 0; i < r.n; i++) { const d = Math.hypot(r.x[i] - g.x, r.z[i] - g.z); if (d > C + 45 || r.bridge[i]) continue; all.push([r, i, d]); if (Math.abs(d - C) < 3) on.push([r.x[i] - g.x, r.z[i] - g.z, r.y[i]]); } if (on.length < 5) continue;
      const m = on.map(p => p[2]).sort((a, b) => a - b)[on.length >> 1]; let sx = 0, sz = 0, n = 0; for (const [x, z, y] of on) if (Math.abs(y - m) < 3) { sx += x * (y - m); sz += z * (y - m); n++; } let a = 2 * sx / n / C / C, b = 2 * sz / n / C / C; const s = Math.hypot(a, b); if (s > .035) { a *= .035 / s; b *= .035 / s; }
      Object.assign(g, { y: m, a, b }); for (const [r, i, d] of all) { const y = m + a * (r.x[i] - g.x) + b * (r.z[i] - g.z), e = y - r.y[i]; if (Math.abs(e) > 4) continue; let k = 1 - smooth(C + 7, C + 45, d); for (const o of this.rings) if (o !== g) k *= smooth(o.r + o.half + 5, o.r + o.half + 16, Math.hypot(r.x[i] - o.x, r.z[i] - o.z)); r.y[i] += e * k; }
    }
    for (const r of this.roads) {
      r.hump = r.y.map((h, i) => Math.max(1e-4, (2 * h - r.y[r.wrap(i - 3)] - r.y[r.wrap(i + 3)]) / (9 * r.step * r.step))); r.surf = r.y.map((h, i) => this.map.surf(r, i, h)); }
  }
  // Which street samples, rails, canals, areas and buildings belong to which tile.
  bin() {
    const put = (m, i, j, v) => { const k = i * 4096 + j; const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); }, T0 = v => Math.floor((v + this.half) / TILE); this.binR = new Map(); this.binA = new Map(); this.binB = new Map(); this.binT = new Map();
    for (const r of this.roads) for (let i = 0; i < r.n; i++) put(this.binR, T0(r.x[i]), T0(r.z[i]), r.id * 16384 + i);
    this.rails.forEach(l => l.forEach((p, i) => put(this.binT, T0(p[0]), T0(p[1]), [l, i])));
    for (const a of this.areas) for (let i = T0(a.x0); i <= T0(a.x1); i++) for (let j = T0(a.z0); j <= T0(a.z1); j++) put(this.binA, i, j, a);
    for (const b of this.blds) { const r = Math.hypot(b.w, b.d) / 2; for (let i = T0(b.x - r); i <= T0(b.x + r); i++) for (let j = T0(b.z - r); j <= T0(b.z + r); j++) put(this.binB, i, j, b); }
  }
  tile(i, j) { const k = i * 4096 + j; let t = this.tiles.get(k); if (!t) { if (this.tiles.size > 900) this.forget(i, j); this.tiles.set(k, t = { i, j, x0: i * TILE - this.half, z0: j * TILE - this.half }); } return t; }
  forget(i, j) { for (const [k, t] of this.tiles) if (Math.hypot(t.i - i, t.j - j) > 12) this.tiles.delete(k); }
  tileAt(x, z) { return this.tile(Math.floor((x + this.half) / TILE), Math.floor((z + this.half) / TILE)); }
  // The three nearest streets for each 8 m cell on the ground (t.s, first three layers of 256), and three more up on bridges: a parkway has a deck each way, side by side, and ramps besides.
  streets(t) {
    if (t.s) return t; const s = new Int32Array(1536).fill(-1), e = new Float32Array(1536).fill(1e9);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const v of this.binR.get((t.i + a) * 4096 + t.j + c) ?? []) {
      const r = this.roads[v >> 14 | 0], i = v & 16383, x = r.x[i] - t.x0, z = r.z[i] - t.z0; if (x < -52 || z < -52 || x > TILE + 52 || z > TILE + 52) continue; const br = r.bridge[i], o = br ? 768 : 0, max = br ? 400 : 2400, R = br ? 20 : 48, i0 = Math.max(0, Math.floor((x - R) / 8)), i1 = Math.min(15, Math.floor((x + R) / 8)), j0 = Math.max(0, Math.floor((z - R) / 8)), j1 = Math.min(15, Math.floor((z + R) / 8));
      for (let p = i0; p <= i1; p++) for (let q = j0; q <= j1; q++) {
        const d = Math.max(0, Math.hypot((p + .5) * 8 - x, (q + .5) * 8 - z) - r.half * .7) ** 2, k = o + q * 16 + p; if (d >= max || d >= e[k + 512]) continue;
        let n = 0; while (n < 2 && (s[k + n * 256] < 0 || s[k + n * 256] >> 14 !== v >> 14)) n++; if (e[k + n * 256] <= d) continue;      // its own place if it has one already, or else the last
        while (n && e[k + n * 256 - 256] > d) { s[k + n * 256] = s[k + n * 256 - 256]; e[k + n * 256] = e[k + n * 256 - 256]; n--; } s[k + n * 256] = v; e[k + n * 256] = d;
      }
    }
    t.s = s; t.b = s.subarray(768, 1024); return t;
  }
  probe(v, x, z, max) {
    const r = this.roads[v >> 14], c = v & 16383; let bi = c, bd = Infinity; for (let k = -4; k <= 4; k++) { const i = r.wrap(c + k), d = (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    const dx = x - r.x[bi], dz = z - r.z[bi], s = dx * r.tx[bi] + dz * r.tz[bi], off = dx * r.tz[bi] - dz * r.tx[bi], over = Math.hypot(Math.max(0, Math.abs(s) - r.step), off); if (over > max) return null; const j = r.wrap(bi + Math.sign(s)), t = Math.min(1, Math.abs(s) / r.step); return { road: r, i: bi, s, off, dist: over, y: lerp(r.y[bi], r.y[j], t), surf: r.surf[bi] };
  }
  // layer 0: only what lies on the ground. Otherwise the bridge, if you are up on it (this.level is the height of the car).
  roadAt(x, z, max = 48, layer = 1) {
    const t = this.streets(this.tileAt(x, z)), k = Math.floor((z - t.z0) / 8) * 16 + Math.floor((x - t.x0) / 8), on = []; if (!(k >= 0 && k < 256)) return null;
    const rank = p => p.dist - p.road.half - (p.road.route && p.dist < p.road.half ? 9 : 0), best = l => { let b = null; for (const p of l) if (!b || rank(p) < rank(b)) b = p; return b; };
    for (let n = 0; n < 768; n += 256) { const v = t.s[k + n], p = v < 0 ? null : this.probe(v, x, z, max); if (p && !(p.road.bridge[p.i] && (!layer || this.level !== null && this.level < p.y - 2.6))) on.push(p); }      // the end of a bridge is still over your head
    const q = best(on); if (!layer || t.b[k] < 0) return this.join(q, on);
    const up = []; for (let n = 768; n < 1536; n += 256) { const v = t.s[k + n], p = v < 0 ? null : this.probe(v, x, z, max); if (p && p.road.bridge[p.i]) up.push(p); }
    const b = best(up), high = b && (this.level === null || this.level > b.y - 2.6); if (!b) return q ? this.join(q, on) : this.probe(t.b[k], x, z, max); if (!q) return high ? this.join(b, up) : null;
    if (Math.abs(b.y - q.y) < 1.5) { for (const p of up) { const i = on.findIndex(o => o.road === p.road); if (i < 0) on.push(p); else if (p.dist < on[i].dist) on[i] = p; } return this.join(best(on), on); }
    return !high || b.dist > b.road.half + .6 && q.dist < b.dist ? this.join(q, on) : this.join(b, up);
  }
  // Where streets run into each other the ground is between them, by how far you are on to each: no kerb down the middle of a junction.
  join(p, l) {
    if (l.length < 2 || !p) return p; let y = 0, n = 0; for (const o of l) { const d = Math.abs(o.y - p.y), a = (1 - smooth(o.road.half - 1.2, o.road.half + 1.4, o.dist)) * (o === p ? 1 : 1 - smooth(.9, 1.5, d)); y += o.y * a; n += a; } if (n > 0) p.y = y / n; return p;
  }
  // Does another street carry on past the edge of this one, at the same height? Then there is no railing between them.
  beside(r, x, z, y) { return this.over(x, z, 0, 12, p => p.road !== r && p.dist < p.road.half + .5 && Math.abs(p.y - y) < 2.4); }
  over(x, z, from, max, ok) { const t = this.streets(this.tileAt(x, z)), k = Math.floor((z - t.z0) / 8) * 16 + Math.floor((x - t.x0) / 8); for (let n = from; n < 1536; n += 256) { const v = t.s[k + n], p = v < 0 ? null : this.probe(v, x, z, max); if (p && ok(p)) return true; } return false; }
  under(x, z, m) { return this.over(x, z, 768, 30, p => p.dist < p.road.half + m); }      // is there a bridge overhead?
  nearRoad(r, x, z, d) { const q = this.roadAt(x, z, Math.min(48, d)); return !!q && q.road === r; }

  // ---- the ground ----------------------------------------------------------------
  // What covers each 4 m cell: 0 wild, 1 water, 2 park, 3 wood, 4 parking, 5 pitch, 6 canal. (34 x 34, one cell of margin on the low side)
  cover(t) {
    if (t.c) return t.c; const N = 34, c = new Uint8Array(N * N);
    for (const a of this.binA.get(t.i * 4096 + t.j) ?? []) for (let q = 0; q < N; q++) {
      const z = t.z0 + (q - .5) * 4 + .01, X = []; if (z < a.z0 || z > a.z1) continue; for (const p of a.L) for (let i = 0; i + 3 < p.length; i += 2) if ((p[i + 1] > z) !== (p[i + 3] > z)) X.push(p[i] + (p[i + 2] - p[i]) * (z - p[i + 1]) / (p[i + 3] - p[i + 1]));
      X.sort((u, v) => u - v); for (let i = 0; i + 1 < X.length; i += 2) for (let s = Math.max(0, Math.ceil((X[i] - t.x0) / 4 + .5)); s <= Math.min(N - 1, Math.floor((X[i + 1] - t.x0) / 4 + .5)); s++) c[q * N + s] = a.k;
    }
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of this.binF.get((t.i + a) * 4096 + t.j + b) ?? []) { if (!p[5]) continue; const x = (p[0] - t.x0) / 4 + .5, z = (p[1] - t.z0) / 4 + .5; for (let q = Math.max(0, Math.ceil(z - 1)); q <= Math.min(N - 1, z + 1); q++) for (let s = Math.max(0, Math.ceil(x - 1)); s <= Math.min(N - 1, x + 1); s++) c[q * N + s] = 6; }
    return t.c = c;
  }
  coverAt(x, z) { const t = this.tileAt(x, z); return this.cover(t)[(Math.floor((z - t.z0) / 4) + 1) * 34 + Math.floor((x - t.x0) / 4) + 1]; }
  heights(t) {
    if (t.h) return t.h; const h = new Float32Array(33 * 33), c = this.cover(t), W = this.water(t), isles = this.isles(t); this.streets(t);
    for (let q = 0; q < 33; q++) for (let p = 0; p < 33; p++) {
      const x = t.x0 + p * 4, z = t.z0 + q * 4; let y = this.land(x, z); const d = W ? W.d[q * 33 + p] : -12, wet = d > -4, r = this.roadAt(x, z, 30, 0);
      if (!wet) y += (noise(x / 9, z / 9) - .5) * (r ? smooth(r.road.half + 3, 30, r.dist) : 1) * (c[(q + 1) * 34 + p + 1] ? .25 : .9); for (const p of this.map.pads) y = lerp(y, p.y, 1 - smooth(0, 10, Math.hypot(Math.max(0, p.x0 - x, x - p.x1), Math.max(0, p.z0 - z, z - p.z1)))); if (r) y = lerp(y, r.y - .16, 1 - smooth(r.road.half + 2.6, r.road.half + 13, r.dist)); for (const g of isles) { const e = Math.hypot(x - g.x, z - g.z), s = isle(g); if (e < s) y = g.y + g.a * (x - g.x) + g.b * (z - g.z) - .05 + .55 * clamp((s - e) / (s * .55), 0, 1); }
      // The bed falls away from the shore and the bank rises from it, so that the edge of the water is where the two cross.
      if (d > -12) { const l = W.y[q * 33 + p], on = r ? r.dist - r.road.half : 99; if (l > 1750 && d > 0) y = l; else if (d > 0) { if (on > 1.6) y = Math.min(y, l - .15 - Math.min(1.6, d * .35)); } else { if (on > 4.2) y = Math.max(y, l - .15 + Math.min(.75, -d * .35)); if (on > 13) y = Math.min(y, l + .6 - d); } }
      h[q * 33 + p] = y;
    }
    // Nothing may poke up through a street, whichever street decided the height of the ground here.
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const v of this.binR.get((t.i + a) * 4096 + t.j + b) ?? []) { const r = this.roads[v >> 14], i = v & 16383; if (r.bridge[i]) continue; const x = r.x[i] - t.x0, z = r.z[i] - t.z0, R = r.half + 6.5; if (x < -R || z < -R || x > TILE + R || z > TILE + R) continue; for (let q = Math.max(0, Math.ceil((z - R) / 4)); q <= Math.min(32, (z + R) / 4); q++) for (let p = Math.max(0, Math.ceil((x - R) / 4)); p <= Math.min(32, (x + R) / 4); p++) { const d = Math.hypot(p * 4 - x, q * 4 - z); if (d < R) h[q * 33 + p] = Math.min(h[q * 33 + p], r.y[i] - .15 + Math.max(0, d - r.half - 4.2) * .6); } }
    return t.h = h;
  }
  isles(t) { return t.g ??= this.rings.filter(g => g.y && Math.abs(g.x - t.x0 - 64) < 110 && Math.abs(g.z - t.z0 - 64) < 110); }
  // The road round a roundabout is all one plate, also where the map leaves a gap between the streets it is made of. null: not on one.
  plate(x, z) { for (const g of this.isles(this.tileAt(x, z))) { const dx = x - g.x, dz = z - g.z, y = g.y + g.a * dx + g.b * dz; if (Math.abs(Math.hypot(dx, dz) - g.r - g.half) < g.half + .3 && (this.level === null || Math.abs(this.level - y) < 2.6)) return y; } return null; }
  ground(x, z) { const y = this.plate(x, z); return y === null ? super.ground(x, z) : { h: y, surf: this.map.surf(this.roads[0], 0, y), road: true }; }
  hAt(i, j) { const a = clamp(i, 0, this.gn - 2), b = clamp(j, 0, this.gn - 2), t = this.tile(a >> 5, b >> 5); return this.heights(t)[(b & 31) * 33 + (a & 31)]; }
  terrain(x, z) {
    const u = clamp((x + this.half) / CELL, 0, this.gn - 2.001), v = clamp((z + this.half) / CELL, 0, this.gn - 2.001), i = u | 0, j = v | 0, a = u - i, b = v - j, h = this.heights(this.tile(i >> 5, j >> 5)), k = (j & 31) * 33 + (i & 31);
    return a + b < 1 ? h[k] + (h[k + 1] - h[k]) * a + (h[k + 33] - h[k]) * b : h[k + 34] + (h[k + 33] - h[k + 34]) * (1 - a) + (h[k + 1] - h[k + 34]) * (1 - b);
  }
  forest(x, z) { return this.map.forest(x, z, this); }
  // 2 between shops, 1 between houses, 0 out of town.
  town(x, z) { const t = this.tileAt(x, z); if (t.town === undefined) { let a = 0, b = 0; for (const q of this.binB.get(t.i * 4096 + t.j) ?? []) if (q.k > 2) a += Math.min(1500, q.w * q.d); else b += q.w * q.d; t.town = a > 700 && a > b * .8 ? 2 : a + b > 250 ? 1 : 0; } return t.town; }
  streetName(x, z) { const q = this.roadAt(x, z, 14); if (!q) return ''; let s = q.road.name; for (const [i, n] of q.road.names) if (i <= q.i) s = n; return s; }

  // ---- what stands there, made tile by tile ----------------------------------------
  things(t) {
    if (t.p) return t.p; const o = t.p = { trees: [], rocks: [], items: [], solid: new Map(), bumps: [] }, R = rng(t.i * 7919 + t.j * 104729), key = (x, z) => Math.floor(x / 16) * 4096 + Math.floor(z / 16);
    const mine = (x, z) => x >= t.x0 && x < t.x0 + TILE && z >= t.z0 && z < t.z0 + TILE, cell = (k, s) => { const l = o.solid.get(k); if (l) l.push(s); else o.solid.set(k, [s]); };
    const block = (x, z, hw, hd, yaw, h, lo) => { const s = Math.sin(yaw), c = Math.cos(yaw), q = { x, z, hw, hd, s, c, r: Math.hypot(hw, hd), h, kind: 'house' }, ex = Math.abs(c) * hw + Math.abs(s) * hd, ez = Math.abs(s) * hw + Math.abs(c) * hd; if (lo !== undefined) q.lo = lo; for (let i = Math.floor(Math.max(x - ex, t.x0) / 16); i <= Math.floor(Math.min(x + ex, t.x0 + TILE - .01) / 16); i++) for (let j = Math.floor(Math.max(z - ez, t.z0) / 16); j <= Math.floor(Math.min(z + ez, t.z0 + TILE - .01) / 16); j++) cell(i * 4096 + j, q); };
    const solid = (x, z, r, kind, h, pole) => { if (mine(x, z)) cell(key(x, z), { x, z, r, kind, h, pole }); };      // pole: the item to knock over
    const spots = [], free = (x, z, m, pier) => { const q = this.roadAt(x, z, 30, 0); return (!q || q.dist > q.road.half + m) && (pier || !this.under(x, z, m)); }, clear = (x, z, m) => spots.every(s => { const dx = x - s.x, dz = z - s.z; return Math.max(Math.abs(dx * s.c - dz * s.s) - s.w, Math.abs(dx * s.s + dz * s.c) - s.d) > m; });
    const item = (n, x, z, yaw, q = {}) => { if (!mine(x, z)) return; const it = { t: n, x, z, yaw, y: this.terrain(x, z), ...q }; o.items.push(it); return it; };
    for (const b of this.binB.get(t.i * 4096 + t.j) ?? []) {
      if (b.off === undefined) { b.off = this.map.pads.some(p => Math.hypot(b.x - p.gone[0], b.z - p.gone[1]) < 3) ? 1 : 0; const s = Math.sin(b.yaw), c = Math.cos(b.yaw); const hit = () => [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]].some(([p, q]) => !free(b.x + c * p * b.w / 2 + s * q * b.d / 2, b.z - s * p * b.w / 2 + c * q * b.d / 2, 1.2)); for (let n = 0; n < 4 && hit(); n++) { b.w *= .82; b.d *= .82; if (n === 3) b.off = 1; } if (Math.min(b.w, b.d) < 2.4) b.off = 1; b.h = b.k === 0 ? 2.9 * Math.min(3, b.lv) : b.k === 1 ? 2.6 : b.k === 6 ? 5 : 1.2 + 3.5 * b.lv; }
      if (b.off) continue; spots.push({ x: b.x, z: b.z, w: b.w / 2, d: b.d / 2, s: Math.sin(b.yaw), c: Math.cos(b.yaw) }); block(b.x, b.z, b.w / 2, b.d / 2, b.yaw, b.h + 2);
      if (mine(b.x, b.z)) { const q = this.roadAt(b.x, b.z, 48, 0), cs = Math.cos(b.yaw), sn = Math.sin(b.yaw); let lo = 1e9; for (const [p, r] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) lo = Math.min(lo, this.terrain(b.x + cs * p * b.w / 2 + sn * r * b.d / 2, b.z - sn * p * b.w / 2 + cs * r * b.d / 2)); let y = this.terrain(b.x, b.z); y = Math.max(lo, Math.min(y, lo + 1.5)); let face = 0; if (q) { const dx = b.x + -q.off * q.road.tz[q.i] - b.x, dz = q.off * q.road.tx[q.i], f = dx * sn + dz * cs, l = dx * cs - dz * sn; face = Math.abs(f) > Math.abs(l) ? f > 0 ? 0 : 2 : l > 0 ? 1 : 3; }
        const look = this.map.dress(this, b); o.items.push({ t: ['bhouse', 'bshed', 'bflats', 'bshop', 'bworks', 'bschool', 'bvideo'][b.k], ...look, x: b.x, z: b.z, y, yaw: b.yaw, w: b.w, d: b.d, h: b.h, lv: b.lv, tint: hash2(b.id, 7), seed: b.id, face: look.face ?? face, snow: y > 1700 }); }
    }
    this.map.furnish(this, t, { R, o, mine, block, solid, item, free, clear, spots });
    // Trees and rocks on a jittered grid.
    const c = this.cover(t); for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
      const x = t.x0 + (a + R()) * 8, z = t.z0 + (b + R()) * 8, p = R(), kind = R(), big = R(), cv = c[(Math.floor((z - t.z0) / 4) + 1) * 34 + Math.floor((x - t.x0) / 4) + 1], h = this.terrain(x, z), [chance, k, size] = this.map.flora(this, x, z, h, cv, kind);
      if (p < chance) { if (!free(x, z, 2.2) || !clear(x, z, 1.6) || this.slope(x, z) > 1) continue; o.trees.push({ x, z, y: h - .25, s: size * (.72 + big * .55), kind: k }); if (k !== 8) solid(x, z, .42, 'tree'); }
      else if (p > .985 && cv !== 1 && cv !== 4 && cv !== 5 && cv !== 6) { const s = .4 + big * big * 1.5; if (!free(x, z, 3 + s) || !clear(x, z, s + 1)) continue; o.rocks.push({ x, z, y: h, s, yaw: big * 6, snowy: h > 1700 }); if (s > .75) { const q = { x, z, r: s * .85, kind: 'rock', bump: s * .8 }; cell(key(x, z), q); } o.bumps.push({ x, z, y: h, r: s, top: s * .8 }); }
    }
    return o;
  }
  *solidsNear(x, z) { const a = Math.floor(x / 16), b = Math.floor(z / 16); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.things(this.tileAt((a + i + .5) * 16, (b + j + .5) * 16)).solid.get((a + i) * 4096 + b + j); if (l) yield* l; } }
  bumpsNear(x, z, max) { const out = [], seen = new Set(); for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) { const t = this.tileAt(x + a, z + b); if (seen.has(t)) continue; seen.add(t); for (const o of this.things(t).bumps) if (o.top <= max && Math.hypot(o.x - x, o.z - z) < o.r + 4) out.push(o); } return out; }
  local(ci, cj) { return this.things(this.tile(ci, cj)); }

  // Knock-over things live near the car only on stages; signs at the city limits and stage arches stay put.
  signs() {
    this.stages.forEach((s, k) => { const r = s.road; this.gates.push({ road: r, i: s.start, start: true, k }, { road: r, i: s.cps.at(-1), start: false, k }); });
    for (const r of this.roads) if (r.route) for (const m of r.notes) if (m.grade <= 2 && r.k < 5) { const out = m.left ? -1 : 1, len = m.b - m.a; for (let k = 0; k < 3; k++) { const i = r.wrap(m.a + Math.round(len * (.35 + k * .2))), off = out * (r.half + 2.4), x = r.x[i] + r.tz[i] * off, z = r.z[i] - r.tx[i] * off, q = this.roadAt(x, z, 40, 0); if (q && q.dist < q.road.half + .8) continue; this.loose.push({ kind: 'chev', x, z, y: this.terrain(x, z), yaw: Math.atan2(r.tx[i], r.tz[i]) + (m.left ? 0 : Math.PI), home: null }); } }
    for (const o of this.loose) o.home = { x: o.x, y: o.y, z: o.z, yaw: o.yaw };
    this.entry = []; for (const r of this.roads) if (r.k < 3 || r.k === 4) { let was = null; for (let i = 0; i < r.n; i += 6) { const now = this.inLimits(r.x[i], r.z[i]); if (was !== null && now !== was) this.entry.push([r, i, now]); was = now; } }
  }
  // The real skyline from where you are: look outward along each bearing and keep the highest thing at three ranges.
  skyline(m, x, y, z) {
    const n = 240, R = 600, bands = this.map.bands ?? [[900, 4500, 1.22], [4500, 16000, 1.3], [16000, 95000, 1.5]], tops = bands.map(() => []);
    for (let i = 0; i < n; i++) { const a = i * 6.28319 / n, s = Math.sin(a), c = Math.cos(a); bands.forEach(([d0, d1, k], b) => { let e = -.2, H = 0; for (let d = d0 * (1 + .1 * (i % 2)); d < d1; d *= k ** .25) { const X = x + s * d, Z = z + c * d, D = this.data.dem, h = Math.abs(X) < -D.x - 40 && Math.abs(Z) < -D.z - 40 ? this.land(X, Z) + (d < 9000 && this.forest(X, Z) > .4 ? 12 : 0) : this.distant(X, Z), t = (h - y - d * d / 1.5e7) / d; if (t > e) { e = t; H = h; } } tops[b].push([e, H]); }); }
    const f = (i, t) => { const a = i * 6.28319 / n; return [Math.sin(a) * R, t * R, Math.cos(a) * R]; };
    for (let b = bands.length; b--;) for (let i = 0; i < n; i++) { const [e0, h0] = tops[b][i], [e1, h1] = tops[b][(i + 1) % n], h = (h0 + h1) / 2, snow = smooth(...(this.map.snowline ?? [1750, 2250]), h), k = .84 + .22 * hash2(i, b), base = this.map.ranges ? this.map.ranges[b] : b === 2 ? [74, 92, 124] : b === 1 ? [62, 82, 92] : [60, 78, 66], face = .8 + .26 * smooth(-.004, .004, e1 - e0), lo = b ? -.12 : -.3, top = base.map((v, q) => lerp(v, [240, 244, 252][q], snow) * k * (snow > .1 ? face : 1)), line = Math.max(lo, (1900 - y) / Math.max(1, (h - y)) * (e0 + e1) / 2), c1 = f(i + 1, 0), c0 = f(i, 0); void c1; void c0;
      if (snow > .25 && b) { const s0 = Math.max(lo, lerp(lo, e0, .45 + .3 * hash2(i, 5))), s1 = Math.max(lo, lerp(lo, e1, .45 + .3 * hash2(i + 1 === n ? 0 : i + 1, 5))); m.quad(f(i, e0), f(i + 1, e1), f(i + 1, s1), f(i, s0), T.white, top); m.quad(f(i, s0), f(i + 1, s1), f(i + 1, lo), f(i, lo), T.white, tone(base, k)); } else m.quad(f(i, e0), f(i + 1, e1), f(i + 1, lo), f(i, lo), T.white, top); void line; }
  }
}
Object.assign(BigWorld.prototype, {
  // The lie of the land under a wheel: the street's own slope, not that of the bank beside it.
  skin(x, z) { const y = this.plate(x, z); if (y !== null) return y; const q = this.roadAt(x, z, 16); return q && q.dist < q.road.half + 1.2 ? q.y : this.terrain(x, z); },
  makeStages() {
    this.stages = this.map.stages.map(([name, route, a, b, blurb]) => { const r = this.roads.find(r => r.route === route), start = Math.round(a * (r.n - 1)), len = Math.round(b * (r.n - 1)) - start, m = len * r.step, k = Math.max(4, Math.round(m / (m > 12000 ? 800 : 300))), cps = []; for (let i = 1; i <= k; i++) cps.push(start + Math.round(len * i / k)); return { name, blurb, road: r, start, cps, len: m }; });
  },
  nextNote(r, i, dir) { r.notes ??= this.paceNotes(r); return World.prototype.nextNote.call(this, r, i, dir); },
  walled(x, z, y, pad) { for (const o of this.solidsNear(x, z)) if (o.kind === 'house' && o.lo === undefined) { const dx = x - o.x, dz = z - o.z, d = o.hw ? Math.hypot(Math.max(0, Math.abs(dx * o.c - dz * o.s) - o.hw), Math.max(0, Math.abs(dx * o.s + dz * o.c) - o.hd)) : Math.hypot(dx, dz) - o.r; if (d < pad && y < this.terrain(o.x, o.z) + (o.h ?? 7)) return true; } return false; },
  // Asphalt for one chunk. Bigger streets are painted over smaller ones where they cross.
  paintRoads(m, ci, cj) {
    const n = (.42 + .68 * SUN[1]) * 255, g = [n, n, n], look = {}, t = this.tile(ci, cj), S = this.water(t);
    if (S) { const h = this.heights(t); for (let q = 0; q < 32; q++) for (let p = 0; p < 32; p++) {      // the water itself: flat, and paler where it runs fast
      const k = q * 33 + p, K = [k + 33, k + 34, k + 1, k], y = K.map(i => S.y[i]); if (Math.max(...K.map(i => S.d[i])) < -3.9 || Math.min(...K.map(i => S.d[i])) <= -12 || y[0] > 1750 || K.every((i, e) => h[i] > y[e])) continue;
      const x = t.x0 + p * 4, z = t.z0 + q * 4, fast = (Math.max(...y) - Math.min(...y)) / 4, c = K.map((i, e) => { const f = 1.02 - .16 * smooth(1, 14, S.d[i]) + .22 * (noise((x + (e === 1 || e === 2 ? 4 : 0)) / 34, (z + (e < 2 ? 4 : 0)) / 34) - .5); return [n * f, n * f, n * f]; }), u = p % 8 / 8, v = q % 8 / 8; m.quad([x, y[0], z + 4], [x + 4, y[1], z + 4], [x + 4, y[2], z], [x, y[3], z], fast > .025 ? T.river : T.calm, g, [u, v + .125, u + .125, v + .125, u + .125, v, u, v], c);
    } }
    for (const G of this.isles(t)) { const N = 40, on = (a, d) => { const x = Math.cos(a) * d, z = Math.sin(a) * d; return [G.x + x, G.y + G.a * x + G.b * z + .012, G.z + z]; }; for (let i = 0; i < N; i++) { const a = i * 6.28319 / N, b = a + 6.28319 / N, x = G.x + Math.cos(a) * G.r, z = G.z + Math.sin(a) * G.r; if (x >= t.x0 && x < t.x0 + TILE && z >= t.z0 && z < t.z0 + TILE) m.quad(on(b, G.r + G.half * 2), on(a, G.r + G.half * 2), on(a, G.r - .6), on(b, G.r - .6), T.street, g, [.3, 0, .3, 1, .7, 1, .7, 0]); } }
    for (const v of this.binR.get(ci * 4096 + cj) ?? []) {
      const r = this.roads[v >> 14], i = v & 16383, j = r.wrap(i + 1); if (j === i) continue; const layer = look[this.map.look(r, i)] ??= T[this.map.look(r, i)], W = r.half, lift = .015 + (r.route ? .085 : (6 - r.k) * .011) + r.id % 5 * .002, v0 = i % 3 / 3, v1 = v0 + 1 / 3, e0 = r.closed || i ? 1 : .96, br = r.bridge[i];
      const at = (q, o, dy) => [r.x[q] + r.tz[q] * o, r.y[q] + lift + dy, r.z[q] - r.tx[q] * o], edge = (q, o) => [r.x[q] + r.tz[q] * o, r.z[q] - r.tx[q] * o];
      m.quad(at(j, W, 0), at(j, 0, .05), at(i, 0, .05), at(i, W * e0, 0), layer, g, [0, v1, .5, v1, .5, v0, 0, v0]); m.quad(at(j, 0, .05), at(j, -W, 0), at(i, -W * e0, 0), at(i, 0, .05), layer, g, [.5, v1, 1, v1, 1, v0, .5, v0]);
      if (br) continue; const snow = r.surf[i] === 'snow', town = r.k > 3 && r.y[i] < 1300, sl = snow ? T.snow : town ? T.kerb : r.y[i] < 1230 ? T.concrete : T.gravel, d = snow ? 235 : town ? 215 : 150; for (const e of [1, -1]) if (this.beside(r, ...edge(i, (W + .9) * e), r.y[i]) || this.beside(r, ...edge(j, (W + .9) * e), r.y[j])) continue; else if (town && this.town(r.x[i], r.z[i])) { const q = [at(j, W * e, 0), at(j, W * e, .13), at(j, (W + 1.9) * e, .13), at(j, (W + 2.7) * e, -.4 - lift)], p = [at(i, W * e, 0), at(i, W * e, .13), at(i, (W + 1.9) * e, .13), at(i, (W + 2.7) * e, -.4 - lift)]; for (let s = 0; s < 3; s++) m.quad(q[s], q[s + 1], p[s + 1], p[s], T.kerb, grey([150, 225, 190][s]), [0, v1, .4, v1, .4, v0, 0, v0]); } else m.quad(at(j, W * e, 0), at(j, (W + 1.4) * e, -.4 - lift), at(i, (W + 1.4) * e, -.4 - lift), at(i, W * e, 0), sl, [d, d, d], [.1, v1, .3, v1, .3, v0, .1, v0]);
    }
  },
  // ---- maps on paper: an atlas of everything, and a close one that follows the car ----------------
  atlas() {
    const G = this.data.dem, K = 1 / 25, W = Math.round(-G.x * 2 * K), H = Math.round(-G.z * 2 * K), c = document.createElement('canvas'), s = document.createElement('canvas'), n = 3; this.paper = { c, K, W, H }; c.width = W; c.height = H; s.width = Math.ceil(W / n); s.height = Math.ceil(H / n); const g = c.getContext('2d'), q = s.getContext('2d'), d = q.createImageData(s.width, s.height);
    for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) { const X = -G.x - (x + .5) * n / K, Z = -G.z - (y + .5) * n / K, h = this.land(X, Z), l = clamp(1 + (this.land(X + 60, Z - 60) - h) * -.012, .62, 1.35), f = this.map.forest(X, Z), b = h > 1700 ? [214, 222, 234] : f > .45 ? [58, 82, 56] : this.map.paper ?? [136, 126, 94]; d.data.set([...b.map(v => clamp(v * l, 0, 255)), 255], (y * s.width + x) * 4); }
    q.putImageData(d, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(s, 0, 0, W, H); const px = (x, z) => [(-G.x - x) * K, (-G.z - z) * K];
    for (const a of this.areas) if (a.k === 1 || a.k === 2) { g.fillStyle = a.k === 1 ? '#3f86b4' : '#5f8f4e'; g.beginPath(); for (const p of a.L) for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](...px(p[i], p[i + 1])); g.fill('evenodd'); }
    g.strokeStyle = '#3f86b4'; g.lineWidth = 1; g.beginPath(); for (const f of this.flow) if (f.wide) f.p.forEach((p, i) => { if (i % 4 === 0) g[i ? 'lineTo' : 'moveTo'](...px(p[0], p[1])); }); g.stroke();
    for (const [lo, hi, col, w] of [[5, 6, '#b9b29c', 1], [3, 4, '#d8d0b8', 1.3], [0, 2, '#fff3cf', 2.4]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (const r of this.roads) if (r.k >= lo && r.k <= hi) for (let i = 0; i < r.n; i += 3) g[i ? 'lineTo' : 'moveTo'](...px(r.x[i], r.z[i])); g.stroke(); }
    g.strokeStyle = '#d06040'; g.lineWidth = 1.5; g.setLineDash([6, 5]); g.beginPath(); { const p = this.limits[0]; for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](...px(p[i], p[i + 1])); } g.stroke(); this.zoom = 1; this.nearMap = null;
  },
  minimap(hud, x, y, s, car, target) {
    const S = 160, K = 1 / 9, g = hud.g; let q = this.nearMap; if (!q) { const c = document.createElement('canvas'); c.width = c.height = S; q = this.nearMap = { c, g: c.getContext('2d'), x: 1e9, z: 1e9 }; q.d = q.g.createImageData(S, S); }
    if (Math.hypot(car.x - q.x, car.z - q.z) > 300) {
      q.x = car.x; q.z = car.z; const D = new Uint32Array(q.d.data.buffer), T0 = v => Math.floor((v + this.half) / TILE), R = S / 2 / K, far = car.y > 1650 ? 0xffc8beb4 : 0xff4a6660; D.fill(far); const plot = (a, b, c, w) => { const X = Math.round(S / 2 + (q.x - a) * K), Y = Math.round(S / 2 + (q.z - b) * K); for (let i = 0; i < w; i++) for (let j = 0; j < w; j++) if (X + i >= 0 && X + i < S && Y + j >= 0 && Y + j < S) D[(Y + j) * S + X + i] = c; }, big = [];
      for (let i = T0(q.x - R); i <= T0(q.x + R); i++) for (let j = T0(q.z - R); j <= T0(q.z + R); j++) { const k = i * 4096 + j; if (this.water(this.tile(i, j))) { const c = this.cover(this.tile(i, j)); for (let a = 1; a < 33; a += 2) for (let b = 1; b < 33; b += 2) if (c[a * 34 + b] === 1 || c[a * 34 + b] === 6) plot(i * TILE - this.half + b * 4, j * TILE - this.half + a * 4, 0xffb4863f, 2); } for (const v of this.binR.get(k) ?? []) { const r = this.roads[v >> 14], n = v & 16383; if (r.k < 5) big.push(r, n); else plot(r.x[n], r.z[n], 0xffa8b4bc, 1); } }
      for (let i = 0; i < big.length; i += 2) { const r = big[i], n = big[i + 1]; plot(r.x[n], r.z[n], r.k < 3 ? 0xffcff3ff : 0xffb8d0d8, r.k < 3 ? 2 : 1); } q.g.putImageData(q.d, 0, 0);
    }
    hud.box(x - 1, y - 1, s + 2, s + 2, SHADOW); g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip(); const ox = Math.round(x + s / 2 - S / 2 - (q.x - car.x) * K), oy = Math.round(y + s / 2 - S / 2 - (q.z - car.z) * K); g.drawImage(q.c, ox, oy);
    if (target) { const tx = clamp(x + s / 2 + (car.x - target.x) * K, x + 2, x + s - 3), ty = clamp(y + s / 2 + (car.z - target.z) * K, y + 2, y + s - 3); hud.box(tx - 2, ty - 2, 5, 5, SHADOW); hud.box(tx - 1, ty - 1, 3, 3, ORANGE); }
    g.translate(x + s / 2, y + s / 2); g.rotate(-car.yaw); for (const [c, k] of [[SHADOW, 2], ['#fff', 0]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -4 - k); g.lineTo(3 + k, 3 + k); g.lineTo(-3 - k, 3 + k); g.fill(); } g.restore();
  },
  fullMap(hud, W, H, car, st, blink) {
    const g = hud.g, p = this.paper, G = this.data.dem, w = W - 12, h = H - 32, fit = Math.min(w / p.W, h / p.H), s = this.zoom ? [0, .42, 1][this.zoom] : fit, px = (x, z) => [(-G.x - x) * p.K, (-G.z - z) * p.K], [ax, ay] = px(car.x, car.z), vw = Math.min(p.W, w / s), vh = Math.min(p.H, h / s), sx = clamp(ax - vw / 2, 0, p.W - vw), sy = clamp(ay - vh / 2, 0, p.H - vh), dw = vw * s, dh = vh * s, X0 = Math.round((W - dw) / 2), Y0 = Math.round(16 + (h - dh) / 2), at = (x, z) => { const [a, b] = px(x, z); return [X0 + (a - sx) * s, Y0 + (b - sy) * s]; }, on = ([a, b]) => a > X0 + 4 && a < X0 + dw - 4 && b > Y0 + 4 && b < Y0 + dh - 4;
    hud.box(0, 0, W, H, 'rgba(8,8,14,.88)'); hud.box(X0 - 1, Y0 - 1, dw + 2, dh + 2, SHADOW); g.imageSmoothingEnabled = true; g.drawImage(p.c, sx, sy, vw, vh, X0, Y0, dw, dh); g.imageSmoothingEnabled = false;
    const live = st && st.phase !== 'done' ? st.s : null; if (live) { const r = live.road; for (let i = live.start; i <= live.cps.at(-1); i += 4) { const q = at(r.x[i], r.z[i]); if (on(q)) hud.box(q[0] - 1, q[1] - 1, 2, 2, ORANGE); } live.cps.forEach((i, n) => { const q = at(r.x[i], r.z[i]); if (on(q) && (n === st.cp || live.cps.length < 30)) { hud.box(q[0] - 3, q[1] - 3, 6, 6, SHADOW); hud.box(q[0] - 2, q[1] - 2, 4, 4, n < st.cp ? '#9fe08a' : n === st.cp && blink ? '#fff' : '#ffd34d'); } }); }
    else { if (this.zoom) for (const [n, x, z] of this.map.places) { const q = at(x, z); if (on(q)) { hud.box(q[0] - 1, q[1] - 1, 3, 3, '#63c7e8'); if (this.zoom === 2) hud.text(n, q[0], q[1] - 10, { a: .5 }); } } this.stages.forEach((k, n) => { const [X, Y] = at(k.road.x[k.start], k.road.z[k.start]); if (!on([X, Y])) return; hud.box(X - 5, Y - 5, 10, 11, SHADOW); hud.box(X - 4, Y - 4, 8, 9, ORANGE); hud.text(n + 1, X - 2, Y - 3, { c: SHADOW, shadow: false }); }); }
    const [cx, cy] = at(car.x, car.z); g.save(); g.translate(cx, cy); g.rotate(-car.yaw); for (const [c, q] of [[SHADOW, 2], [blink ? '#fff' : '#63c7e8', 0]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -6 - q); g.lineTo(4 + q, 4 + q); g.lineTo(-4 - q, 4 + q); g.fill(); } g.restore();
    hud.text(live ? live.name : this.map.name, W / 2, 5, { a: .5, c: ORANGE }); hud.text(this.map.credit, W / 2, Y0 + dh - 9, { a: .5, c: INK }); hud.text(W < 300 ? 'TAP TO CLOSE' : hud.ask('[wheel] OR [up] [down] ZOOM   [m] CLOSE', 8).replace(/^\[[sx]8\]$/, '[dpady] ZOOM   $& CLOSE'), W / 2, H - 11, { a: .5, c: DIM });
  },
});
const makeWorld = map => map.big ? new BigWorld(map) : new World(map);

MAPS.push({
  id: 'bend', at: [BEND.lat, BEND.lon, 'Bend, Oregon'], data: BEND, half: 19200, mx: 80138, mz: 111115, name: 'Bend, Oregon', blurb: 'Real streets, life size, to Mt Bachelor', big: true, sky: 0, jumps: false, fans: false, credit: 'MAP DATA (C) OPENSTREETMAP CONTRIBUTORS',
  skies: skies({ tint: [1.06, 1.03, .97], fog: [.74, .82, .90], zenith: [.16, .40, .78], near: 210, far: 600 }, { tint: [1.14, .82, .66], fog: [.94, .64, .48], zenith: [.26, .28, .54], near: 170, far: 580 }, { tint: [.27, .31, .47], fog: [.06, .08, .15], near: 90, far: 480 }, { cloud: .55 }),
  surf: (r, i, h) => h > 1755 ? 'snow' : 'tarmac',
  natural(w, x, z, h) { const c = w.coverAt(x, z); if (w.wet(x, z, h)) return h > 1700 ? 'ice' : 'river'; if (h > 1610 + 90 * noise(x / 60, z / 60)) return c === 4 ? 'snow' : w.slope(x, z) > 1.1 ? 'rock' : 'snow'; if (c === 4) return 'pavement'; if (c === 2 || c === 5) return 'grass'; if (w.slope(x, z) > .85) return 'rock'; if (c === 3 || this.forest(x, z) > .45) return 'duff'; const t = w.town(x, z); return t === 2 && noise(x / 30 + 5, z / 30) > .47 ? 'pavement' : t === 2 ? noise(x / 18, z / 18) > .5 ? 'grass' : 'scrub' : t === 1 && noise(x / 26, z / 26) > .36 ? 'grass' : 'scrub'; },
  forest: (x, z) => smooth(-8600, -6500, x + 1500 * (noise(z / 700, 3) - .5) + 500 * (noise(x / 160, z / 160) - .5)) * smooth(.24, .42, noise(x / 210 + 70, z / 210) * .6 + noise(x / 60, z / 60 + 20) * .4),      // ponderosa west of town
  ground: { pavement: 'pave' }, tint: { pavement: [1.05, 1.03, .98], grass: [.92, 1.12, .82] }, roadLook: { tarmac: 'street' },
  look: (r, i) => r.surf[i] === 'snow' ? 'snowroad' : r.route === 'Parkway' ? 'lanes' : r.k === 6 || r.k === 5 || r.ring ? 'street' : r.k === 3 ? 'ramp' : r.one ? 'lanes' : 'hwy',
  places: BEND.places, weather: { snow: 3, rain: 2, storm: 2, fog: 1 },
  flora(w, x, z, h, c, r) {
    if (c === 1 || c === 4 || c === 5 || c === 6) return [0, 0, 1]; if (h > 1600) { const lift = w.lifts.some(p => { const dx = p[p.length - 2] - p[0], dz = p[p.length - 1] - p[1], l = dx * dx + dz * dz, t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / l, 0, 1); return Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) < 34 + 26 * noise(x / 90, z / 90); }); const open = noise(x / 130 + 9, z / 130) > .62; return [lift || open ? 0 : .52 * (1 - smooth(2050, 2330, h)), h > 1700 ? 2 : 0, 8.5]; }
    const f = w.forest(x, z); if (c === 2) return [.1, r < .6 ? 0 : r < .8 ? 1 : 3, 9]; if (c === 3 || f > .4) return [.34, 0, 12.5]; const town = x < -6900 && w.binB.has(Math.floor((x + w.half) / TILE) * 4096 + Math.floor((z + w.half) / TILE)); if (town) return [.12, r < .42 ? 0 : r < .62 ? 9 + 1 : r < .93 ? 1 : 3, r < .42 ? 10 : 6]; return [.24, r < .24 ? 10 : r < .3 ? 0 : 8, r < .24 ? 5 : r < .3 ? 9 : 1.6];
  },
  stages: [['Century Drive', 'Mt Bachelor', .055, .215, 'Out of town, past Seventh Mountain'], ['Mt Bachelor climb', 'Mt Bachelor', .004, .996, 'All 33 km, life size, snow at the top'], ['Snow line', 'Mt Bachelor', .72, .996, 'The last nine kilometres to the lodge'], ['Pilot Butte', 'Pilot Butte', .02, .97, 'Round the cinder cone to the summit'], ['Parkway blast', 'Parkway', .02, .97, 'US 97 through the middle of town'], ['Awbrey Butte', 'Awbrey Butte', .02, .98, 'Up and over the west side hill'], ['River City', 'River City', .02, .98, 'Drake Park, downtown and the Old Mill']],
  colour(w, x, z, h) { const c = w.coverAt(x, z); return c === 1 ? [52, 104, 140] : h > 1700 ? [214, 222, 234] : c === 2 ? [96, 134, 72] : this.forest(x, z) > .45 ? [62, 86, 58] : [142, 132, 98]; },
  lit: x => x < -6900,          // street lamps only in town
  // Ground made level for something, and the plain building from the map that it replaces.
  pads: [{ x0: GENNA.x - 36, x1: GENNA.x + 102, z0: GENNA.z - 30, z1: GENNA.z + 104, y: GENNA.y, gone: [-14080.5, -203], paved: [[-14112, -270, -13974, -229], [-14110, -229, -14086, -108]] }],
  art(x, z) { const art = spotted(BEND_ART, x, z, 16); return art && { art }; }, dress(w, b) { const t = spotted(BEND_LOOKS, b.x, b.z, 1); if (t) return { t }; const s = BEND_SHOPS.find(p => Math.abs(p[1] - b.x) < 1 && Math.abs(p[2] - b.z) < 1); return s ? { t: 'biz', base: b.k === 4 ? 'bworks' : 'bshop', biz: [s[0], s[3]], ...(s[4] !== undefined && { face: s[4] }) } : {}; },
  stands(set, w, t, k) {
    set('summitmark', 44.0607, -121.2832, .4, 5, 4); set('bandshell', 44.04714, -121.31818, -2.75, 13, 12); set('totem', 44.0044, -121.6772, 0, 3, 8); set('totem', 43.9797, -121.6880, 1, 3, 8);
    const { o, mine, block, solid, spots } = k, near = (x, z, m) => x > t.x0 - m && x < t.x0 + TILE + m && z > t.z0 - m && z < t.z0 + TILE + m;
    // Footbridges from bank to bank, the power dam at the end of Mirror Pond, and the waves at the whitewater park.
    const wet = (n, x, z, yaw, q) => { if (mine(x, z)) o.items.push({ t: n, x, z, yaw, y: w.waterAt(x, z, 9)?.y ?? w.terrain(x, z), ...q }); }, span = (x0, z0, x1, z1, q) => { const x = (x0 + x1) / 2, z = (z0 + z1) / 2; if (!mine(x, z)) return; const y = w.waterAt(x, z, 9)?.y ?? w.terrain(x, z); wet('footbridge', x, z, Math.atan2(x1 - x0, z1 - z0), { L: Math.hypot(x1 - x0, z1 - z0), up: Math.max(1.5, w.terrain(x0, z0) - y, w.terrain(x1, z1) - y) + .15, ...q }); };
    span(-12681, 1.6, -12731, 10.6, { flags: 1, w: 2, c: [120, 128, 134] }); span(-12309, 1716, -12367, 1672, { arch: 1.4 }); wet('dam', -12881, 1814, Math.atan2(-.64, .76), { L: 34, drop: .8, house: 1 }); wet('waves', -12322, 562, Math.atan2(.61, .79));
    // Vince Genna Stadium.
    if (!near(GENNA.x + 30, GENNA.z + 30, 90)) return; const X = GENNA.x, Z = GENNA.z; spots.push({ x: X + 33, z: Z + 37, w: 69, d: 67, s: 0, c: 1 }); if (mine(X, Z)) o.items.push({ t: 'genna', x: X, z: Z, y: GENNA.y, yaw: 0 });
    const seg = ([x0, z0], [x1, z1], h, thick = .2, side = 0) => { const l = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / l * side, nz = -(x1 - x0) / l * side; block(X + (x0 + x1) / 2 + nx, Z + (z0 + z1) / 2 + nz, thick, l / 2, Math.atan2(x1 - x0, z1 - z0), h); };
    for (let i = 1; i < GENNA.wall.length; i++) seg(GENNA.wall[i - 1], GENNA.wall[i], 3); seg(...GENNA.net, 2); seg(...GENNA.foul, 2); seg([-6, -13.8], [19.4, -13.8], 7, 5.6, 5.6); seg([-17.3, -1.6], [-6, -13.8], 7, 5.6, 5.6); seg([-17.3, 17.6], [-17.3, -1.6], 7, 5.6, 5.6); seg([22, -14.6], [45, -14.6], 3, 2.6, 2.6); seg([-17.8, 43], [-17.8, 20.5], 3, 2.6, 2.6);
    block(X + 18.5, Z - 11.6, 6.5, 1.4, 0, 2); block(X - 12.6, Z + 18.5, 1.4, 6.5, 0, 2); block(X - 30, Z - 31.5, 4, 2.5, 0, 3); for (const [x, z] of [[52, -17], [100, 28], [70, 97], [18, 103], [-20, 62], [-39, 0]]) solid(X + x, Z + z, .4, 'house', 23);
  },
  furnish(w, t, k) {
    const { R, o, mine, item, solid, block, free, clear, spots } = k, D = w.data, here = (x, z, m = 0) => x >= t.x0 - m && x < t.x0 + TILE + m && z >= t.z0 - m && z < t.z0 + TILE + m;
    // Signals and stop signs. The data has them in the middle of the junction, where the post is often on the other street: then it goes to the first free spot past the junction (a stop sign: before it).
    for (const [x, z, stop] of w.sig) if (here(x, z, 24)) { const q = w.roadAt(x, z, 20, 0); if (!q) continue; const r = q.road, tx = r.tx[q.i], tz = r.tz[q.i], yaw = Math.atan2(tx, tz), s = r.half + 1.1, kind = stop ? 'stopsign' : 'signal'; for (const e of stop || r.one ? [-1] : [-1, 1]) for (let d = 0; d <= (stop ? 10 : 18); d += 2) { const m = stop ? e * d : -e * d, px = x + tz * s * e + tx * m, pz = z - tx * s * e + tz * m; if (!free(px, pz, .4) || d && !clear(px, pz, .3)) continue; if (mine(px, pz) && !o.items.some(i => i.t === kind && Math.hypot(i.x - px, i.z - pz) < 3)) solid(px, pz, .16, 'post', undefined, item(kind, px, pz, yaw + (e > 0 ? 0 : Math.PI), { reach: s })); break; } }
    w.rings.forEach((g, i) => { const { x, z, r } = g; if (!here(x, z, 20) || r < 3) return; const s = isle(g), y = g.y ?? w.terrain(x, z); spots.push({ x, z, w: r, d: r, s: 0, c: 1 }); if (mine(x, z)) { o.items.push({ t: 'island', x, z, y, yaw: 0, seed: i, a: g.a || 0, b: g.b || 0, s, art: i % 6, ...this.art?.(x, z) }); } if (here(x, z)) solid(x, z, Math.min(2.2, s * .5), 'house', 4); });
    for (const [x, z] of D.chimneys) { spots.push({ x, z, w: 4, d: 4, s: 0, c: 1 }); item('stack', x, z, 0); solid(x, z, 2, 'house', 60); }
    for (const [r, i, into] of w.entry) if (here(r.x[i], r.z[i], 20)) { const e = into ? -1 : 1, x = r.x[i] + r.tz[i] * e * (r.half + 2.4), z = r.z[i] - r.tx[i] * e * (r.half + 2.4); if (mine(x, z) && free(x, z, 1)) { item('citysign', x, z, Math.atan2(r.tx[i], r.tz[i]), { sign: this.sign }); solid(x, z, .3, 'post'); } }
    const set = (n, lat, lon, yaw, r, h, q) => { const x = -(lon - D.lon) * this.mx, z = (lat - D.lat) * this.mz; if (!here(x, z, 30)) return; spots.push({ x, z, w: r, d: r, s: 0, c: 1 }); item(n, x, z, yaw, q); if (h && here(x, z)) solid(x, z, r * .7, 'house', h); };
    this.stands(set, w, t, k);
    // Rails and lifts.
    for (const [l, i] of w.binT.get(t.i * 4096 + t.j) ?? []) { const p = l[i], q = l[i + 1]; if (q) { const y = (a, b) => { const r = w.roadAt(a, b, 9, 0); return r && r.dist < r.road.half + 1 ? r.y : w.terrain(a, b); }; o.items.push({ t: 'rail', x: p[0], z: p[1], y: y(p[0], p[1]), yaw: Math.atan2(q[0] - p[0], q[1] - p[1]), L: Math.hypot(q[0] - p[0], q[1] - p[1]) + .1, y1: y(q[0], q[1]) }); } }
    for (const p of w.lifts) { const dx = p[p.length - 2] - p[0], dz = p[p.length - 1] - p[1], l = Math.hypot(dx, dz), n = Math.ceil(l / 60); if (!here(p[0] + dx / 2, p[1] + dz / 2, l / 2 + 60)) continue; for (let i = 0; i <= n; i++) { const x = p[0] + dx * i / n, z = p[1] + dz * i / n; if (!mine(x, z)) continue; const nx = p[0] + dx * (i + 1) / n, nz = p[1] + dz * (i + 1) / n; item('pylon2', x, z, Math.atan2(dx, dz), { L: i < n ? l / n : 0, y1: w.terrain(nx, nz), end: i === 0 || i === n }); solid(x, z, i === 0 || i === n ? 2.4 : .5, 'house', 12); } }
    // Along the streets: lamps in town, mailboxes, delineators on the mountain road, bridge rails.
    for (const v of w.binR.get(t.i * 4096 + t.j) ?? []) {
      const r = w.roads[v >> 14], i = v & 16383, at = off => [r.x[i] + r.tz[i] * off, r.z[i] - r.tx[i] * off], yaw = Math.atan2(r.tx[i], r.tz[i]);
      if (r.bridge[i]) { const j = r.wrap(i + 1), open = [], g = r.y[i] - w.terrain(r.x[i], r.z[i]); for (const e of [1, -1]) { const [x, z] = at(e * (r.half + .35)); if (w.beside(r, x, z, r.y[i])) { open.push(e); continue; } block(x, z, .2, r.step / 2 + .2, yaw, 99, r.y[i] - 1.2); } o.items.push({ t: 'deck', x: r.x[i], z: r.z[i], y: r.y[i], yaw: Math.atan2(r.x[j] - r.x[i], r.z[j] - r.z[i]), w: r.half + .5, L: r.step, dy: r.y[j] - r.y[i], open, pier: i % 5 === 2 && g > 3.5 && free(r.x[i], r.z[i], 1.5, true) ? g : 0 }); continue; }
      const h = r.y[i]; if (r.k > 4 ? i % 15 === 7 : i % 11 === 5) { const e = i & 1 ? 1 : -1, [x, z] = at(e * (r.half + 1.7)); if (h < 1300 && this.lit(x) && r.k !== 3 && free(x, z, .8) && clear(x, z, .4)) solid(x, z, .18, 'post', undefined, item('lamp', x, z, yaw + (e > 0 ? 0 : Math.PI), { c: [255, 214, 160], tall: r.k < 5 ? 1 : 0 })); }
      if (h > 1500 && i % 7 === 0 && r.k < 4) for (const e of [1, -1]) { const [x, z] = at(e * (r.half + 1.2)); if (free(x, z, .6)) item('snowpole', x, z, yaw); }
      if (r.k === 5 && i % 9 === 4 && R() < .35 && h < 1300) { const [x, z] = at(r.half + 1.1); if (free(x, z, .5) && clear(x, z, .3)) item('mailbox', x, z, yaw + Math.PI / 2, { tint: R() }); }
    }
    // Parked cars in the lots.
    const c = w.cover(t); for (let q = 1; q < 33; q += 2) for (let p = 1; p < 33; p++) if (c[q * 34 + p] === 4 && c[q * 34 + p + 1] === 4 && R() < .16) { const x = t.x0 + (p - .5) * 4, z = t.z0 + (q - .5) * 4; if (!free(x, z, 3) || !clear(x, z, 3)) continue; const yaw = (R() < .5 ? 0 : Math.PI); item('parked', x, z, yaw, { tint: R(), snow: w.terrain(x, z) > 1650 }); block(x, z, .9, 2.1, yaw, 1.5); }
  },
});
