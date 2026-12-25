// Off-road mountain races: real mountains, their real shape at a little under half size, with a wide dirt course up and back down again.
// The land and the way up come from js/mountain-data.js, made by map-data/build-mountains.mjs. The races are js/race.js, the same as on the Grand Prix circuit.
SURF.cinder = { mu: .74, drag: .8, squeal: 0, name: 'CINDERS', dust: [120, 92, 84] };
SURF.pumice = { mu: .74, drag: .8, squeal: 0, name: 'PUMICE', dust: [176, 168, 156] };
SURF.tundra = { mu: .74, drag: .7, squeal: 0, name: 'TUNDRA', dust: [160, 140, 104] };
SURF.trail = { mu: .88, drag: .22, squeal: .1, name: 'DIRT', dust: [150, 122, 92] };
SURF.ashroad = { mu: .85, drag: .26, squeal: .1, name: 'ASH', dust: [138, 124, 116] };
// Who turns up when everybody brings something else.
const MIXED_DIRT = ['Ford Raptor R', 'Rally Hatch', 'Rally Saloon', 'Ford Raptor R', 'Turbo Coupe', 'Hot Hatch', 'Diesel Estate'];
{
const VIEW = 620, HAZE = 7000;                               // how far whole land is drawn, and how far the simple version behind it can be seen
// A square grid of heights, as build-mountains.mjs packs them: differences from the neighbours before.
const grid = (s, n, q) => { const r = new Reader(s), h = new Float32Array(n * n), a = new Int32Array(n * n); for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { a[k] = r.s() + (i ? a[k - 1] : 0) + (j ? a[k - n] : 0) - (i && j ? a[k - n - 1] : 0); h[k] = a[k] / q; } return h; };
const bend4 = t => { const u = 1 - t; return [u * u * u / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * u * u * u - 6 * u * u + 4) / 6, t * t * t / 6]; };

function mountain(id, o) {
  const P = PEAKS[id], S = P.scale, MZ = 111132, MX = 111320 * Math.cos(P.lat * Math.PI / 180), high = P.course.map((p, i) => i), km = P.course.reduce((s, p, i, l) => { const q = l[(i + 1) % l.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0) / 1000;
  const xz = (lat, lon) => [-(lon - P.lon) * MX * S, (lat - P.lat) * MZ * S], half = 1792; let H = null;
  // Smooth land through the grid, without the corners.
  const land = (x, z) => {
    H ??= grid(P.h, P.n, 5); const n = P.n, u = clamp((x + half) / P.step, 0, n - 1.001), v = clamp((z + half) / P.step, 0, n - 1.001), i = u | 0, j = v | 0, a = bend4(u - i), b = bend4(v - j); let s = 0;
    for (let q = 0; q < 4; q++) { const k = clamp(j + q - 1, 0, n - 1) * n; let r = 0; for (let p = 0; p < 4; p++) r += a[p] * H[k + clamp(i + p - 1, 0, n - 1)]; s += b[q] * r; } return s;
  };
  const metres = h => h / S + P.low, G1 = v => v / G;
  const map = {
    id, mountain: true, km, at: [P.lat, P.lon, o.where], half, sky: 0, grid: true, jumps: true, hop: .5, grade: .2, calm: 14, fill: true, straight: .0045, run: 34, view: VIEW, haze: HAZE, edge: true,
    skies: skies({ fog: [.70, .80, .88] }, { fog: [.93, .66, .52] }, { fog: [.06, .08, .15] }, { near: 260, far: VIEW }), fans: true, ...o, land, metres, xz,
    height: (x, z) => land(x, z) + (noise(x / 34, z / 34) - .5) * 2.6 + (noise(x / 13 + 7, z / 13) - .5) * .7,
    roads: [{ name: o.name, closed: true, half: 7, pts: P.course }],
    // Long, low waves in the straights, so that nothing on wheels sits still.
    shape(w, r, y) { for (let i = 0; i < r.n; i++) { const d = Math.min(i, r.n - i) * r.step, calm = Math.min(1, Math.abs(r.curv[i]) / .005); y[i] += .1 * Math.sin(i * 2 * Math.PI / 8) * (1 - calm) * smooth(230, 300, d) * smooth(.45, .6, noise(i / 45, 3)); } },
    marks: o.marks.map(([n, t, lat, lon, ...q]) => { const [x, z] = xz(lat, lon); return [n, t, G1(x), G1(z), ...q]; }),
    get places() { return placesOf(this); },
    forest(x, z) { return this.woods(metres(land(x, z)), x, z); },
    colour(w, x, z, h) { const k = clamp(.8 + (w.terrain(x + 7, z) - w.terrain(x - 7, z)) / 14 * -.55 + (w.terrain(x, z - 7) - w.terrain(x, z + 7)) / 14 * -.55, .3, 1.25), n = w.natural(x, z, h); return (n !== 'snow' && w.forest(x, z) > .3 ? [58, 84, 54] : this.paint[n]).map(v => clamp(v * k, 0, 255)); },
  };
  const top = high.reduce((a, i) => land(...P.course[i]) > land(...P.course[a]) ? i : a, 0), T0 = P.course[top].map(G1), S0 = P.start.map(G1);
  map.top = P.course[top];
  map.stages = [['Time Trial', 0, S0, S0, 'One lap, just you and the mountain'], [o.up?.[0] ?? 'The Climb', 0, S0, T0, o.up?.[1] ?? 'From the start to the top'], [o.down?.[0] ?? 'The Descent', 0, T0, S0, o.down?.[1] ?? 'All the way back down. Mind the brakes']];
  const { props } = o;
  map.props = function (w, k) {
    const r = w.roads[0], n = r.n, s = w.stages[0].start, R = k.R, W = r.half, y = i => r.y[r.wrap(i)];
    const p0 = k.at(r, s, 0); k.item('startline', p0.x, p0.z, p0.yaw, { y: y(s), w: W });
    // Spectators, service tents and trucks along the start.
    for (const [b, e, L] of [[-16, 1, 34], [-5, 1, 34], [8, -1, 34]]) { const p = k.at(r, s + b, e * (W + 9)); k.item('stand', p.x, p.z, p.yaw - e * Math.PI / 2, { L, r: 19 }); k.block(p.x + Math.sin(p.yaw + e * Math.PI / 2) * 4, p.z + Math.cos(p.yaw + e * Math.PI / 2) * 4, L / 2, 4.6, p.yaw - e * Math.PI / 2, 11); }
    for (let i = 0; i < 8; i++) { const p = k.at(r, s - 4 - i * 5, -(W + 12 + (i % 2) * 7)); if (!k.free(p.x, p.z, 7) || !k.clear(p.x, p.z, 6)) continue; k.item(i % 3 ? 'tent' : 'raceTruck', p.x, p.z, p.yaw, { tint: (i * .37) % 1, r: 7 }); k.block(p.x, p.z, i % 3 ? 3 : 1.5, i % 3 ? 3 : 7, p.yaw, 3.5); }
    for (const b of [-22, 12]) for (const e of [1, -1]) { const p = k.at(r, s + b, e * (W + 5)); k.item('flood', p.x, p.z, p.yaw - e * Math.PI / 2, { r: 2 }); k.solid(p.x, p.z, 1.2, 'house', 23); }
    // Marker poles show the way, closer together where it bends.
    for (let i = 3; i < n; i += 3) if (i % 12 === 3 || Math.abs(r.curv[i]) > .012) for (const e of [1, -1]) { const p = k.at(r, i, e * (W + 1.3)); if (k.free(p.x, p.z, .7)) k.item('snowpole', p.x, p.z, p.yaw); }
    for (const m of r.notes) if (!m.jump && m.grade <= 3) for (const d of [100, 50]) { const p = k.at(r, m.a - Math.round(d / r.step), (m.left ? -1 : 1) * (W + 2.6)); if (k.free(p.x, p.z, 1)) k.item('board', p.x, p.z, p.yaw, { d }); }
    if (!this.ownGantries) for (const f of [.17, .36, .63, .84]) span(w, k, 0, f, 'gantry', { tint: f }, .9);
    props?.call(this, w, k); landmarks(w, k);
    const swath = this.lines ?? [], cut = (x, z) => swath.some(([a, b, c, d]) => { const dx = c - a, dz = d - b, t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a - dx * t, z - b - dz * t) < 15 + 14 * noise(x / 60, z / 60); });
    plant(w, k, { step: 9.5, gap: 5, steep: .95, chance: (x, z) => { const f = w.forest(x, z); return f && !cut(x, z) ? f * .62 : 0; }, kind: (x, z, h, t) => this.tree(metres(h), t), size: 5, vary: 4.5 });
    boulders(w, k, this.stones ?? 1400, h => metres(h) > this.snow, .5, (x, z) => k.free(x, z, 7));
  };
  // The mountain from a distance, and the country round it: coarse, plain triangles, drawn small and close so that they fit into view (Gfx.vista).
  map.vista = function (w) {
    const m = new Mesh(210000), n = 113, st = 2 * half / (n - 1), at = (i, j) => { const x = i * st - half, z = j * st - half; return [x, w.terrain(clamp(x, -half + 1, half - 1), clamp(z, -half + 1, half - 1)) - 5, z]; };
    const near = {}, look = k => near[k] ??= farGround(this, k), put = (a, b, c, d, cols) => { const V = [a, b, c, d], f = (i, j, k) => { const p = V[i], q = V[j], r = V[k], N = norm3(cross([r[0] - p[0], r[1] - p[1], r[2] - p[2]], [q[0] - p[0], q[1] - p[1], q[2] - p[2]])), l = .42 + .68 * Math.max(0, dot(N, SUN)); for (const o of [i, j, k]) m.v(V[o], 0, 0, cols[o].map(x => x * l), T.white); }; f(0, 1, 2); f(1, 3, 2); };
    const g = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g.push(at(i, j));
    const hue = g.map(([x, , z]) => { const h = w.terrain(x, z), kind = w.natural(x, z, h), f = kind === 'snow' ? w.forest(x, z) * .6 : w.forest(x, z), wood = metres(h) > this.snow - 250 ? [96, 118, 104] : [50, 76, 50]; return look(kind).map((v, q) => lerp(v, wood[q], clamp(f * 1.2, 0, 1))); });
    const four = (l, k, n) => [l[k], l[k + 1], l[k + n], l[k + n + 1]]; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) put(...four(g, j * n + i, n), four(hue, j * n + i, n));
    const F = grid(P.far, P.farN, 1), N = P.farN, s2 = P.farStep, E = (N - 1) / 2 * s2, q = (i, j) => [i * s2 - E, F[j * N + i] - (Math.max(Math.abs(i * s2 - E), Math.abs(j * s2 - E)) < half + s2 ? 9 : 0), j * s2 - E];
    const pts = [], cols = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = q(i, j), c = this.far(metres(p[1]) + (hash2(i, j) - .5) * 160), k = Object.keys(PAINT).find(k => PAINT[k] === c); pts.push(p); cols.push(k ? look(k) : c); }
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = pts[j * N + i], x = a[0] + s2 / 2, z = a[2] + s2 / 2; if (Math.abs(x) < half - s2 && Math.abs(z) < half - s2) continue; put(...four(pts, j * N + i, N), four(cols, j * N + i, N)); }
    return m;
  };
  MAPS.push(map);
}
// How far up the trees thin out, between two heights, with clearings.
const wooded = (lo, hi, c = 0) => (m, x, z) => clamp(1 - smooth(lo, hi, m + 160 * (noise(x / 70, z / 70) - .5)), 0, 1) * smooth(.3 + c, .5 + c, fbm(x / 170 + 12, z / 170 + 31, 3) / .875);
const TRUCKS = { cars: ['Trophy trucks', 'Same as mine', 'All sorts'], make: 'pickup', field: 'Raptors for everybody, you too', mixed: 'Trucks, rally cars and one brave estate' };
const PAINT = { snow: [228, 234, 246], rock: [122, 116, 112], duff: [128, 108, 78], grass: [112, 128, 74], tundra: [150, 134, 92], cinder: [104, 72, 66], pumice: [160, 152, 142] };

mountain('bachelor', {
  name: 'Mt Bachelor', where: 'Mt Bachelor, Oregon', blurb: 'Off-road race: forest, lava and summit snow', race: { name: 'Bachelor Scramble', ...TRUCKS }, up: ['Summit or Bust', 'From West Village into the snow'], down: ['Outback Descent', 'Down the back side, into the trees'],
  weather: { snow: 3, fog: 1, storm: 1 }, snow: 2380, paint: PAINT, stones: 1500, woods: wooded(2150, 2480, -.08), knock: undefined, ground: { cinder: 'gravel' }, tint: { cinder: [.74, .56, .5], rock: [.86, .82, .82] }, roadLook: { trail: 'gravel' }, roadTint: { trail: [.86, .74, .66] }, shoulder: 'duff',
  surf(r, i, h) { return this.metres(h) > 2400 ? 'snow' : 'trail'; },
  natural(w, x, z, h) { const m = this.metres(h) + 170 * (noise(x / 50, z / 50) - .5); return w.slope(x, z) > .8 ? 'rock' : m > 2380 ? 'snow' : m > 2230 ? 'cinder' : 'duff'; },
  far: m => m > 2500 ? PAINT.snow : m > 2200 ? PAINT.rock : m > 1500 ? [58, 82, 56] : [128, 124, 84], tree: (m, t) => m > 2180 + t * 120 ? 2 : 0,
  marks: [['Mt Bachelor summit', 'summitmark', 43.9793, -121.6885, {}, 5, 3], ['West Village lodge', 'cabin2', 44.0040, -121.6800, {}, 9, 6], ['Sunrise Lodge', 'cottage', 43.9930, -121.6605, { w: 10, d: 12, h: 4, tint: .3 }, 8, 7], ['Dutchman Flat', 'camp', 44.0004, -121.6646, {}, 7, 0], ['Tumalo Mountain', 'cross', 44.0108, -121.6395, {}, 4, 8], ['The cinder cone', 'station', 44.0005, -121.6852, {}, 8, 6], ['Ski patrol helipad', 'helipad', 43.9905, -121.6990, {}, 7, 3]],
  props(w, k) {      // the real chairlifts
    this.lines = [[43.9857, -121.6729, 43.9776, -121.6859], [43.9923, -121.6624, 43.985, -121.6721], [44.002, -121.6788, 43.9904, -121.686], [43.9996, -121.7172, 43.9844, -121.6948], [44.0013, -121.7069, 43.989, -121.6873], [44.0003, -121.6673, 43.9881, -121.6803], [44.0029, -121.6805, 43.9933, -121.6867], [43.9907, -121.658, 43.9851, -121.6675], [43.9847, -121.6498, 43.9784, -121.6738]].map(([a, b, c, d]) => [...this.xz(a, b), ...this.xz(c, d)]);
    for (const [ax, az, bx, bz] of this.lines) {
      const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), n = Math.ceil(l / 46), at = []; for (let i = 0; i <= n; i++) for (const s of [0, 9, -9, 16, -16, 22, -22]) { const t = i / n * l + s, x = ax + dx * t / l, z = az + dz * t / l; if (t >= 0 && t <= l && k.free(x, z, 4) && k.clear(x, z, 2)) { at.push([x, z]); break; } }
      at.forEach(([x, z], i) => { const q = at[i + 1]; k.item('pylon2', x, z, Math.atan2(dx, dz), { L: q ? Math.hypot(q[0] - x, q[1] - z) : 0, y1: q ? w.terrain(...q) : w.terrain(x, z), end: i === 0 || i === at.length - 1, r: 1 }); k.solid(x, z, .45, 'post', 12); });
    }
  },
});
mountain('helens', {
  name: 'Mount St. Helens', where: 'Mount St. Helens, Washington', blurb: 'Off-road race: into the crater, round the lava dome', race: { name: 'Crater Run 1980', ...TRUCKS }, up: ['Into the Crater', 'Up the pumice plain and in through the breach'], down: ['The Breach', 'Out of the crater, down the ash'],
  weather: { fog: 2, rain: 2, snow: 1 }, snow: 2150, paint: PAINT, stones: 2600, woods: (m, x, z) => (z < -200 ? 1 : .1) * wooded(1250, 1500, .02)(m, x, z), ground: { pumice: 'gravel', cinder: 'gravel' }, tint: { pumice: [.84, .88, .96], rock: [.94, .84, .8], cinder: [.7, .62, .6] }, roadLook: { ashroad: 'gravel' }, roadTint: { ashroad: [.7, .7, .74] }, shoulder: 'gravel',
  surf: () => 'ashroad',
  natural(w, x, z, h) { const m = this.metres(h) + 200 * (noise(x / 60, z / 60) - .5); return w.slope(x, z) > .72 ? 'rock' : m > 2150 ? 'snow' : m < 1350 && noise(x / 45 + 5, z / 45) > .55 ? 'grass' : m > 1750 ? 'cinder' : 'pumice'; },
  far: m => m > 2250 ? PAINT.snow : m > 1650 ? PAINT.pumice : [56, 82, 58], tree: (m, t) => t < .25 ? 7 : 0,
  marks: [['The true summit', 'summitmark', 46.1912, -122.1944, {}, 5, 3], ['Dome watch station', 'station', 46.2050, -122.1880, {}, 8, 6], ['Pumice Plain camp', 'camp', 46.2380, -122.1800, {}, 7, 0], ['Scientists\' helipad', 'helipad', 46.2290, -122.1800, {}, 7, 3], ['Blast zone survivor', 'bigtree', 46.2430, -122.1500, {}, 7, 30], ['Radio mast', 'mast', 46.2460, -122.2100, {}, 6, 40]],
  props(w, k) { sprinkle(w, k, 'hoodoo', 26, 3, () => ({ s: .6 + k.R() * .8, tint: k.R() }), (x, z, h) => this.metres(h) > 1500, 1.5); },
});
mountain('pikes', {
  name: 'Pikes Peak', where: 'Pikes Peak, Colorado', blurb: 'Off-road race: tundra switchbacks to the clouds', race: { name: 'Race to the Clouds', ...TRUCKS }, up: ['To the Clouds', 'Along the ridge, above the trees, to the top'], down: ['Brake Check', 'The rangers would like a word with your discs'],
  weather: { storm: 3, snow: 1, fog: 1 }, snow: 4240, paint: PAINT, stones: 3000, woods: wooded(3420, 3640, .02), ground: { tundra: 'scrub' }, tint: { rock: [1.12, .92, .84] }, roadLook: { dirt: 'reddirt' }, shoulder: 'scrub',
  surf: () => 'dirt',
  natural(w, x, z, h) { const m = this.metres(h); return w.slope(x, z) > .66 + .2 * noise(x / 20, z / 20) ? 'rock' : m > 4050 && noise(x / 38, z / 38) > .7 ? 'snow' : m < 3560 ? 'duff' : 'tundra'; },
  far: m => m > 4150 ? PAINT.snow : m > 3600 ? PAINT.tundra : m > 2300 ? [62, 84, 58] : [152, 142, 96], tree: () => 0,
  marks: [['Summit House', 'cabin2', 38.8405, -105.0438, {}, 9, 6], ['Cog railway engine', 'loco', 38.8425, -105.0415, {}, 8, 5], ['Glen Cove', 'cottage', 38.8755, -105.0755, { w: 10, d: 12, h: 4, tint: .7 }, 8, 7], ['Devil\'s Playground', 'balance', 38.8640, -105.0690, {}, 6, 10], ['The old gold mine', 'headframe', 38.8680, -105.0450, {}, 7, 16], ['Storm watch', 'station', 38.8560, -105.0620, {}, 8, 6]],
});
mountain('fuji', {
  name: 'Mount Fuji', where: 'Mount Fuji', blurb: 'Off-road race: red cinders, torii and the crater', race: { name: 'Fuji Cinder Cup', ...TRUCKS }, up: ['Goraiko', 'Fifth station to the crater before sunrise'], down: ['Sunabashiri', 'The great sand run, all the way down'],
  weather: { fog: 3, storm: 1, snow: 1 }, snow: 3450, paint: { ...PAINT, rock: [96, 78, 76] }, stones: 1800, woods: wooded(2380, 2640, -.1), ground: { cinder: 'gravel' }, tint: { cinder: [.68, .42, .38], rock: [.76, .62, .6], grass: [1, 1, .9] }, roadLook: { ashroad: 'gravel' }, roadTint: { ashroad: [.62, .44, .42] }, shoulder: 'gravel', ownGantries: true,
  surf(r, i, h) { return this.metres(h) > 3560 ? 'snow' : 'ashroad'; },
  natural(w, x, z, h) { const m = this.metres(h) + 260 * (noise(x / 44, z / 44) - .5); return w.slope(x, z) > .92 ? 'rock' : m > 3450 ? 'snow' : m > 2450 ? 'cinder' : 'grass'; },
  far: m => m > 3300 ? PAINT.snow : m > 2450 ? PAINT.cinder : m > 1100 ? [54, 82, 58] : [104, 128, 84], tree: (m, t) => t < .7 ? 0 : 3,
  marks: [['The crater shrine', 'shrine', 35.3655, 138.7330, {}, 9, 9], ['Kengamine weather station', 'station', 35.3606, 138.7274, {}, 8, 6], ['Fifth Station', 'market', 35.3965, 138.7335, {}, 10, 0], ['Eighth Station hut', 'cottage', 35.3725, 138.7385, { w: 8, d: 12, h: 3.4, tint: .5 }, 8, 6], ['Forest pagoda', 'pagoda', 35.3985, 138.7180, {}, 8, 22]],
  props(w, k) { for (const f of [.12, .25, .38, .6, .74, .88]) span(w, k, 0, f, 'torii', { w: w.roads[0].half + 2.4 }, .5); },
});
}
