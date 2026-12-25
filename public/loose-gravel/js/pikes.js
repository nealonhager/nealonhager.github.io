// Pikes Peak, Colorado, one to one: the last 19.99 km of the Pikes Peak Highway, 1,440 m up, as it is raced every June. Tarmac all the way since 2011, and no barriers.
// The data is js/pikes-data.js, made by map-data/build-pikes.mjs. +x is west, +z is north, y is metres above the sea. What the buildings and signs look like is in js/pikes-landmarks.js.
{
const D = PIKES, at = (lat, lon) => [-(lon - D.lon) * D.mx, (lat - D.lat) * D.mz], FT = 3.28084;
// The land every 20 m and the road, unpacked when somebody first goes there.
let kept, spots; const grid = (g, flat) => { const r = new Reader(g.d), v = new Int32Array(g.w * g.h), w = g.w; for (let j = 0, k = 0; j < g.h; j++) for (let i = 0; i < w; i++, k++) { const a = i ? v[k - 1] : j ? v[k - w] : 0; v[k] = r.s() + (!flat && i && j ? a + v[k - w] - v[k - w - 1] : a); } return v; };
const data = () => kept ??= (() => { const r = new Reader(D.road), road = [], p = [0, 0, 0]; for (let n = r.u(); n--;) { for (let i = 0; i < 3; i++) p[i] += r.s(); road.push(p.map(v => v / 10)); } return { dem: grid(D.dem), far: grid(D.far, true), road }; })();
const land = (x, z) => BigWorld.prototype.land.call({ data: D, dem: data().dem }, x, z);
const LAKES = D.lakes.map(({ y, p }) => { const xs = p.filter((_, i) => !(i & 1)), zs = p.filter((_, i) => i & 1); return { y: y - 2, L: [[...p, p[0], p[1]]], x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; });
const lakeAt = (x, z) => { for (const l of LAKES) if (x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1 && within(l.L, x, z)) return l; return null; };
// The car park on the summit: levelled, with the visitor center at its far end.
const LOT = { x: -553, z: -4508, r: 40, y: 4298 };
// Where things are along the road, in metres from the start of the race (mile 7), and what it is called from there on.
const PARTS = [[-9999, 'Crystal Reservoir'], [900, 'Pikes Peak Highway'], [4200, 'Halfway'], [5400, 'Pikes Peak Highway'], [9000, 'Glen Cove'], [10900, 'The W\'s'], [14000, 'Devil\'s Playground'], [16200, 'Bottomless Pit'], [17400, 'Boulder Park'], [19200, 'The Summit']];
const STOPS = [['Crystal Reservoir', 38.92106, -105.02595, 70], ['Halfway Picnic Grounds', 38.90144, -105.06529, 60], ['Glen Cove', 38.87566, -105.07306, 60], ['Devil\'s Playground', 38.86389, -105.068, 60], ['Bottomless Pit', 38.8539, -105.0466, 60], ['Boulder Park', 38.84591, -105.05188, 60], ['The summit', 38.8399, -105.0438, 28], ['The cog railway', 38.8405, -105.0423, 75]];
const S = m => Math.round((D.before + m) / 4);      // metres from the start of the race -> road sample

MAPS.push({
  id: 'hillclimb', at: [D.lat, D.lon, 'Pikes Peak, Colorado'], half: 5120, name: 'Pikes Peak Hill Climb', blurb: 'The real hill climb: 20 km up to 4,300 m', sky: 0, jumps: false, credit: '(C) OPENSTREETMAP',
  skies: skies({ tint: [1.07, 1.04, .98], fog: [.72, .81, .92], zenith: [.10, .30, .70], near: 240, far: 620 }, { tint: [1.16, .82, .66], fog: [.95, .64, .47], zenith: [.20, .22, .50], near: 190, far: 600 }, { tint: [.28, .33, .49], fog: [.06, .08, .16], near: 90, far: 480 }, { cloud: .6 }),
  weather: { storm: 3, snow: 3, fog: 2, rain: 1 }, snowline: [3900, 4700], ranges: [[96, 112, 138]], bands: [[14000, 95000, 1.5]], view: 620, haze: 19000, gap: 500, paper: 716, altitude: true,
  // Rougher than the 20 m grid knows about, most of all where it is steep and high.
  height(x, z) { const h = land(x, z); return h + (fbm(x / 34, z / 34) - .45) * 5 + (noise(x / 9, z / 9) - .5) * lerp(.6, 2.6, smooth(3450, 3800, h)); },
  get roads() { return [{ name: 'Pikes Peak Highway', half: 4.2, pts: data().road.map(p => p.slice(0, 2)) }]; },
  shape(w, r, y) { const p = data().road, n = p.length - 1; for (let i = 0; i < r.n; i++) { const u = i / (r.n - 1) * n, a = Math.min(n - 1, u | 0); y[i] = lerp(p[a][2], p[a + 1][2], u - a); } },
  prepare(w) { w.data = D; w.far = data().far; w.dem = data().dem; for (const k of ['land', 'distant', 'skyline']) w[k] = BigWorld.prototype[k]; w.streetName = (x, z) => { const q = w.roadAt(x, z, 30); return q ? PARTS.findLast(p => q.i >= S(p[0]))?.[1] : ''; }; },
  after(w, h, x, z, q) {
    const d = Math.hypot(x - LOT.x, z - LOT.z), k = q ? smooth(q.road.half + 3, q.road.half + 9, q.dist) : 1; if (d < LOT.r + 45) h = lerp(h, LOT.y - .14, (1 - smooth(LOT.r, LOT.r + 45, d)) * (q ? smooth(q.road.half, q.road.half + 5, q.dist) : 1));
    const l = k && lakeAt(x, z); return l ? lerp(h, l.y - 2.4, k) : h;
  },
  surf: () => 'tarmac', roadLook: { tarmac: 'hwy' }, ground: { river: 'gravel', scrub: 'scrub', pavement: 'pave' }, tint: { rock: [1.14, .9, .78], scrub: [.92, .96, .84], grass: [.9, .98, .8], gravel: [.97, .95, 1.02], pavement: [.72, .72, .76] },
  // Forest to the tree line at about 3,550 m, then tundra, then pink granite, with the last of the snow in the hollows.
  forest: (x, z) => { const h = land(x, z), n = noise(x / 130 + 7, z / 130); return (1 - smooth(3470, 3620, h + (n - .5) * 170)) * smooth(.16, .34, noise(x / 95 + 40, z / 95) * .7 + noise(x / 31, z / 31) * .3); },
  natural(w, x, z, h) {
    if (h < 4100 && lakeAt(x, z)) return 'river'; if (h > 4270 && Math.hypot(x - LOT.x, z - LOT.z) < LOT.r) return 'pavement'; const s = w.slope(x, z), n = noise(x / 46 + 3, z / 46);
    if (h > 3740 && s < .8 && n + noise(x / 15, z / 15) * .35 > lerp(1.08, .92, smooth(3740, 4300, h))) return 'snow'; if (s > .78) return 'rock'; if (this.forest(x, z) > .4) return 'duff';
    const m = noise(x / 27 + 9, z / 27); return h < 3560 ? m > .45 ? 'grass' : 'scrub' : m < smooth(3560, 4150, h) * .8 ? m < .3 ? 'rock' : 'gravel' : 'scrub';
  },
  marks: [], get places() { return spots ??= STOPS.map(([n, a, b, r]) => { const [x, z] = at(a, b); let q = [x, z], bd = 1e12; for (const p of n === 'The cog railway' ? [] : data().road) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; q = p; } } return [n, q[0], q[1], r]; }); },
  stages: [['Race to the Clouds', 0, S(0), S(D.race), 'All 19.99 km, start line to summit'], ['Lower section', 0, S(260), S(9330), 'Fast and wooded, up to Glen Cove'], ['Middle section', 0, S(9400), S(14160), 'The W\'s: hairpins above the trees'], ['Upper section', 0, S(14230), S(D.race), 'Bottomless Pit, Boulder Park, summit']],
  colour(w, x, z, h) { const k = this.natural(w, x, z, h), l = clamp(1 + (w.terrain(x + 14, z - 14) - h) * -.035, .5, 1.45); return ({ river: [56, 108, 146], snow: [226, 232, 242], rock: [156, 126, 108], gravel: [160, 136, 118], pavement: [150, 150, 154], duff: [54, 78, 52], grass: [112, 124, 78] }[k] ?? [128, 128, 92]).map(v => v * l); },
  // The whole mountain as you see it from kilometres away, the road on it, and the country round it: coarse, plain triangles, drawn small and close (Gfx.vista).
  vista(w) {
    const m = new Mesh(330000), E = 5100, n = 201, st = 2 * E / (n - 1), WOOD = [52, 76, 50], ROCK = [150, 124, 108];
    const put = (a, b, c, d, ...cols) => { for (const T3 of [[0, 1, 2], [1, 3, 2]]) { const [p, q, r] = T3.map(i => [a, b, c, d][i]); const N = norm3(cross(r.map((v, i) => v - p[i]), q.map((v, i) => v - p[i]))), l = .42 + .68 * Math.max(0, dot(N, SUN)); [p, q, r].forEach((v, i) => m.v(v, 0, 0, (cols[T3[i]] ?? cols[0]).map(c => c * l), T.white)); } };
    const near = {}, g = [], tint = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * st - E, z = j * st - E, h = w.terrain(x, z), kind = this.natural(w, x, z, h), base = near[kind] ??= kind === 'river' ? [56, 108, 146] : farGround(this, kind), f = kind === 'river' ? 0 : clamp(w.forest(x, z) * 1.1, 0, 1); g.push([x, h - 8, z]); tint.push(base.map((v, q) => lerp(v, WOOD[q], f))); }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const at = [0, 1, n, n + 1].map(o => j * n + i + o); put(...at.map(k => g[k]), ...at.map(k => tint[k])); }
    // Beyond the map: squares of 250 m out to 10 km, then 500 m. The colours run into each other, and far out into that of the skyline behind.
    const FAR = 21000, MID = 10000, DEEP = [96, 112, 138], CITY = [150, 142, 104], join = (x, z) => { const a = clamp(x, -E, E), b = clamp(z, -E, E); return (land(a, b) - w.distant(a, b)) * (1 - smooth(0, 1800, box2(x, z) - E)); };      // the two surveys do not quite agree where they meet
    const spot = (x, z) => {
      const o = box2(x, z), rough = smooth(E, E + 700, o) * (1 - smooth(MID - 600, MID, o)), y = o < E ? land(x, z) - 60 : w.distant(x, z) + join(x, z) - 8 + (noise(x / 420, z / 420) - .5) * 90 * rough, h = y + (noise(x / 640 + 5, z / 640) - .5) * 420 + (noise(x / 1900, z / 1900 + 8) - .5) * 300;
      const c = CITY.map((v, i) => lerp(lerp(v, WOOD[i] * (.86 + .3 * noise(x / 900 + 3, z / 900)), smooth(2130, 2420, h)), ROCK[i], smooth(3480, 3820, h))), d = Math.hypot(x, z); return [[x, y - (x * x + z * z) / 1.5e7, z], c.map((v, i) => lerp(v, DEEP[i], .85 * smooth(9000, FAR - 1000, d)))];
    };
    for (const [F, from, to] of [[250, E - 250, MID], [500, MID, FAR]]) {
      const N = to / F, V = 2 * N + 1, P = []; for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) P.push(box2(i * F, j * F) < from - 2 * F ? null : spot(i * F, j * F));
      for (let j = 0; j < V - 1; j++) for (let i = 0; i < V - 1; i++) { if (box2((i + .5 - N) * F, (j + .5 - N) * F) < from) continue; const q = [0, 1, V, V + 1].map(o => P[j * V + i + o]); put(...q.map(p => p[0]), ...q.map(p => p[1])); }
    }
    const r = w.roads[0], W = r.half + 1, at = (i, e) => [r.x[i] + r.tz[i] * e * W, r.y[i] - 1.5, r.z[i] - r.tx[i] * e * W]; for (let i = 0; i + 4 < r.n; i += 4) m.quad(at(i + 4, 1), at(i + 4, -1), at(i, -1), at(i, 1), T.white, [92, 92, 98]);
    return m;
  },
  props(w, k) {
    const R = k.R, r = w.roads[0], C = 32, near = new Map();      // 32 m squares close enough to the road to be worth filling, and how far from it
    for (let i = 0; i < r.n; i += 6) { const a = Math.floor(r.x[i] / C), b = Math.floor(r.z[i] / C); for (let p = -13; p <= 13; p++) for (let q = -13; q <= 13; q++) { const d = Math.hypot(p, q), key = (a + p + 512) * 1024 + b + q + 512; if (d <= 13 && !(near.get(key) <= d)) near.set(key, d); } }
    const E = w.half - 60, put = (n, fn) => { for (const [key, d] of near) { const x0 = ((key >> 10) - 512) * C, z0 = ((key & 1023) - 512) * C; for (let i = n(d); i > 0; i--) { if (i < 1 && R() > i) break; const x = x0 + R() * C, z = z0 + R() * C; if (Math.abs(x) < E && Math.abs(z) < E) fn(x, z, w.terrain(x, z), d); } } };
    const face = (p, e) => p.yaw + (e > 0 ? -1.5708 : 1.5708), side = (m, e, off) => { const i = S(m), p = k.at(r, i, e * (r.half + off)); return { ...p, i }; };
    // Buildings. b: half width and half depth of what you can hit.
    const build = (t, x, z, yaw, b, h, o = {}) => { k.item(t, x, z, yaw, { r: Math.hypot(...b), ...o }); k.block(x, z, ...b, yaw, h); };
    build('summithouse', -614, -4511, Math.PI / 2, [31, 11], 9, { y: LOT.y }); build('lodge', 1995, -540, r1(w, 1995, -540), [11, 7.5], 9); build('giftshop', -2090, 4494, r1(w, -2090, 4494), [8, 5], 6);
    { const x = -573, z = -4478; k.item('summitsign', x, z, Math.PI * .75, { r: 5, y: LOT.y }); k.block(x, z, 3.4, .5, Math.PI * .75, 3); }
    // The cog railway comes up the other side and ends next to the summit house.
    const c = D.cog, y = c.map(([x, z], i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 1); j <= Math.min(c.length - 1, i + 1); j++) { s += w.terrain(...c[j]); n++; } return s / n + .35; }); const top = c[0], last = Math.hypot(top[0] - LOT.x, top[1] - LOT.z) < Math.hypot(c.at(-1)[0] - LOT.x, c.at(-1)[1] - LOT.z) ? 1 : -1;
    for (let i = 0; i + 1 < c.length; i++) { const [a, b] = c[i], [p, q] = c[i + 1]; k.item('cograil', a, b, Math.atan2(p - a, q - b), { y: y[i], y1: y[i + 1], L: Math.hypot(p - a, q - b) + .1, r: 3 }); }
    { const i = last > 0 ? 3 : c.length - 4, [a, b] = c[i], [p, q] = c[i + last], yaw = Math.atan2(p - a, q - b), L = Math.hypot(p - a, q - b); k.item('cogtrain', a, b, yaw, { y: y[i], tilt: (y[i + last] - y[i]) / L, r: 12 }); k.block(a, b, 1.5, 11, yaw, 4); }
    // Water, in squares of 8 m, one item for each chunk of the world.
    for (const l of LAKES) { const by = new Map(); for (let x = Math.floor(l.x0 / 8) * 8; x < l.x1; x += 8) for (let z = Math.floor(l.z0 / 8) * 8; z < l.z1; z += 8) { let wet = false; for (let a = 0; a < 3 && !wet; a++) for (let b = 0; b < 3; b++) if (within(l.L, x + a * 4, z + b * 4)) { wet = true; break; } if (!wet) continue; const key = Math.floor(x / 128) * 999 + Math.floor(z / 128); (by.get(key) ?? by.set(key, []).get(key)).push([x, z]); } for (const cells of by.values()) k.item('lake', cells[0][0] + 4, cells[0][1] + 4, 0, { y: l.y, cells }); }
    // Signs: the height at the places everyone knows, and a post at every mile. The race starts at mile 7.
    for (const [n, x, z] of this.places) { if (/cog|summit/.test(n)) continue; const i = w.closest(r, x, z), e = i % 2 ? 1 : -1; for (const s of [e, -e]) { const p = k.at(r, i, s * (r.half + 4)); if (!k.free(p.x, p.z, 2.6) || !k.clear(p.x, p.z, 1)) continue; k.item('heightsign', p.x, p.z, p.yaw + Math.PI, { name: n.toUpperCase(), ft: `${Math.round(r.y[i] * FT / 10) * 10} FT`, r: 2 }); k.block(p.x, p.z, 1.6, .2, p.yaw, 3); break; } }
    for (let m = 7; m < 19.4; m++) { const p = side((m - 7) * 1609.34 + 30, -1, 1.7); if (k.free(p.x, p.z, .8)) { k.item('milepost', p.x, p.z, p.yaw + Math.PI, { n: m }); k.solid(p.x, p.z, .15, 'post'); } }
    // Trees up to the tree line: tall below, small and bent where it ends. Aspens low down.
    put(d => d < 7 ? 8 : 4.5, (x, z, h) => {
      const f = w.forest(x, z), g = smooth(3300, 3600, h); if (R() > .04 * (1 - g) + f * .9 || h > 3640 || !k.free(x, z, 2.8) || w.slope(x, z) > .95 || !k.clear(x, z, 2) || lakeAt(x, z)) return;
      const t = R(), kind = h < 3150 && noise(x / 60, z / 60 + 5) > .62 ? t < .7 ? 3 : 1 : g > .6 && t < .22 ? 7 : 0; w.trees.push({ x, z, y: h - .25, s: lerp(10, 4.2, g) * (.75 + R() * .5) * (kind ? .72 : 1), kind }); k.solid(x, z, .42, 'tree');
    });
    // Granite: a few boulders among the trees, fields of them above.
    put(d => d < 5 ? 5 : 2.4, (x, z, h) => {
      const up = smooth(3450, 3900, h), patch = noise(x / 70 + 20, z / 70); if (R() > .08 + up * smooth(.38, .7, patch) * 1.1) return; const s = .5 + R() ** 2 * (1.2 + 2.6 * up); if (!k.free(x, z, 3 + s) || !k.clear(x, z, s + 1) || lakeAt(x, z) || Math.hypot(x - LOT.x, z - LOT.z) < LOT.r + 6) return;
      w.rocks.push({ x, z, y: h, s, yaw: R() * 6, snowy: false }); if (s > .75) k.solid(x, z, s * .85, 'rock');
    });
  },
  // Which trees, rocks and buildings belong to which chunk: there are too many to go through all of them for each.
  late(w) { const size = CHUNK * CELL, bins = new Map(), none = { trees: [], rocks: [], items: [] }; for (const t of ['trees', 'rocks', 'items']) for (const o of w[t]) { const key = Math.floor((o.x + w.half) / size) * 4096 + Math.floor((o.z + w.half) / size); let b = bins.get(key); if (!b) bins.set(key, b = { trees: [], rocks: [], items: [] }); b[t].push(o); } w.local = (i, j) => bins.get(i * 4096 + j) ?? none; },
});
// The way a building has to face to look at the road.
function r1(w, x, z) { const r = w.roads[0], i = w.closest(r, x, z); return Math.atan2(r.x[i] - x, r.z[i] - z); }
}
