// The jump park: a world whose roads are shaped for flying. shape() goes along every road and builds the next thing on that road's list wherever there is a straight long enough.
{
// Corners of a course, joined by straights: each corner becomes two points, cut metres either side of it.
function course(C, closed, cut = 46) {
  const out = [], n = C.length, to = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(d, l * .4) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  C.forEach((c, i) => { const a = C[i - 1] ?? (closed && C[n - 1]), b = C[i + 1] ?? (closed && C[0]); if (!a || !b) { out.push(c); return; } out.push(to(c, a, cut), to(c, b, cut)); const l = Math.hypot(b[0] - c[0], b[1] - c[1]); if (l > cut * 4) out.push(to(c, b, l / 2)); });
  return out;
}
// Every kind of jump: its length and its height s metres in. lips: where you leave the ground.
const up = t => t * t * (.55 + .45 * t), ease = t => .5 - .5 * Math.cos(Math.PI * clamp(t, 0, 1));
const JUMPS = {
  table: (h = 2.6) => ({ L: 62, lips: [20], y: s => s < 20 ? h * up(s / 20) : s < 36 ? h : h * (1 - ease((s - 36) / 26)) }),
  double: (h = 2.6) => ({ L: 66, lips: [18], y: s => s < 18 ? h * up(s / 18) : s < 27 ? h * (1 - .8 * ease((s - 18) / 9)) : s < 36 ? h * (.2 + .75 * ease((s - 27) / 9)) : h * .95 * (1 - ease((s - 36) / 30)) }),
  triple: (h = 2) => ({ L: 96, lips: [14, 42, 70], y: s => { const i = Math.min(2, s / 28 | 0), t = s - i * 28; return h * (.8 + i * .25) * (t < 14 ? up(t / 14) : 1 - ease((t - 14) / 12)); } }),
  whoops: (h = .8, n = 6) => ({ L: n * 16, lips: [8], y: s => h * (.5 - .5 * Math.cos(s * Math.PI / 8)) }),
  stepup: (h = 3.4) => ({ L: 104, lips: [18], y: s => s < 18 ? h * .8 * up(s / 18) : s < 26 ? h * (.8 - .3 * ease((s - 18) / 8)) : s < 34 ? h * (.5 + .5 * ease((s - 26) / 8)) : s < 56 ? h : h * (1 - ease((s - 56) / 48)) }),
  drop: (h = 6) => ({ L: 156, lips: [96], y: s => s < 88 ? h * ease(s / 88) : s < 96 ? h + .7 * up((s - 88) / 8) : (h + .7) * (1 - ease((s - 96) / 60)) }),
  mega: (h = 6.5) => ({ L: 176, lips: [52], y: s => s < 52 ? h * up(s / 52) : s < 74 ? h * (1 - .45 * ease((s - 52) / 22)) : s < 92 ? h * (.55 + .4 * ease((s - 74) / 18)) : h * .95 * (1 - ease((s - 92) / 84)) }),
};
// Ramps in the open: [x, z, yaw, half width, length up, height, length down (0: a cliff)]. The landing of a gap is a ramp facing the other way.
const RAMPS = [
  [60, 500, 0, 7, 24, 4.4, 0], [60, 532, Math.PI, 8, 32, 4, 0],                             // over the buses
  [-232, 600, -Math.PI / 2, 10, 60, 9, 0], [-280, 600, Math.PI / 2, 12, 72, 8.4, 0],         // the Big One
  [150, 620, Math.PI / 2, 6, 20, 3, 24], [150, 540, -Math.PI / 2, 6, 20, 3, 24], [-40, 640, Math.PI * .75, 6, 18, 2.6, 22], [-20, 480, Math.PI * .25, 6, 16, 2.2, 20],
];
MAPS.push({
  id: 'jumps', at: [37.2, -113.2, 'Virgin, Utah'], half: 1216, name: 'Ridgeback Jump Park', blurb: 'Tabletops, doubles, whoops and one very big gap', sky: 0, skies: skies({ tint: [1.10, 1.02, .90], fog: [.80, .80, .76] }, {}, { lights: 1 }), backdrop: 'canyon', flyer: ['balloon', 5, 85, 0, 100, 520], knock: 'cone', jumps: false, grade: .13,
  yard: (x, z) => Math.max(1 - smooth(130, 190, Math.hypot(x - 60, z - 560)), (1 - smooth(20, 60, Math.abs(z - 600))) * smooth(-560, -500, x) * (1 - smooth(60, 120, x))),
  height(x, z) {
    const flat = Math.max(this.yard(x, z), 1 - smooth(170, 260, box2(x + 30, z))), peak = 1 - smooth(20, 330, Math.hypot(x - 60, (z + 460) * 1.25));
    const h = 16 + fbm(x / 240 + 7, z / 240) * 22 + fbm(x / 60, z / 60 + 4) * 4 + peak * (56 + 12 * noise(x / 60, z / 60)) + smooth(960, 1180, box2(x, z)) * 90;
    return lerp(h, 22, flat);
  },
  roads: [
    { name: 'Big Air Loop', closed: true, half: 6.2, list: ['table', 'double', 'whoops', 'mega', 'triple', 'stepup', 'table', 'drop', 'double'], pts: course([[0, 850], [420, 890], [840, 760], [640, 500], [900, 300], [940, -100], [760, -300], [860, -620], [540, -800], [200, -740], [-200, -860], [-640, -760], [-900, -500], [-740, -250], [-920, 0], [-840, 300], [-560, 380], [-740, 640], [-440, 860]], true) },
    { name: 'Supercross', closed: true, half: 5.2, list: ['table', 'whoops', 'triple', 'double'], pts: [[-80, -90], [0, -90], [80, -90], [106, -72], [80, -54], [0, -54], [-80, -54], [-106, -36], [-80, -18], [0, -18], [80, -18], [106, 0], [80, 18], [0, 18], [-80, 18], [-106, 36], [-80, 54], [0, 54], [80, 54], [106, 72], [80, 90], [0, 90], [-110, 90], [-150, 70], [-160, 30], [-160, -30], [-150, -70], [-115, -90]] },
    { name: 'Freeride Ridge', half: 5, list: ['stepup', 'drop', 'table', 'drop', 'double'], pts: course([[760, -300], [560, -250], [400, -400], [230, -330], [60, -460], [-120, -330], [-300, -470], [-520, -330], [-740, -250]], false, 40) },
    { name: 'Whoop Valley', half: 5, list: ['whoops', 'triple', 'whoops', 'table'], pts: course([[-560, 380], [-360, 240], [-140, 320], [80, 230], [320, 340], [460, 250], [640, 500]], false, 40) },
    { name: 'Rhythm Road', half: 5, list: ['triple', 'double', 'table', 'whoops'], pts: course([[-920, 0], [-700, 90], [-500, -40], [-320, 40], [-160, 0]], false, 40) },
  ],
  shape(w, road, y) {
    const list = this.roads[road.id].list, near = 34, joins = this.roads.flatMap((r, i) => r.closed || i === road.id ? [] : [r.pts[0], r.pts.at(-1)]), n = road.n, st = road.step, end = road.closed ? n - 8 : n - 24;
    const ok = i => Math.abs(road.curv[road.wrap(i)]) < .0075 && joins.every(p => Math.hypot(p[0] - road.x[road.wrap(i)], p[1] - road.z[road.wrap(i)]) > near);
    let k = 0, miss = 0; for (let i = road.closed ? 14 : 24; i < end;) {
      const J = JUMPS[list[k % list.length]](), m = Math.ceil(J.L / st); let fits = i + m + 4 < end; for (let j = -4; fits && j < m + 5; j++) fits = ok(i + j);
      if (!fits) { i++; if (++miss > 26) { k++; miss = 0; } continue; }
      for (let j = 0; j <= m; j++) y[road.wrap(i + j)] += Math.max(0, J.y(Math.min(J.L, j * st))); for (const s of J.lips) road.jumps.push(road.wrap(i + Math.round(s / st)));
      i += m + 5; k++; miss = 0;
    }
  },
  after(w, h, x, z, q) {
    if (q) { const r = q.road, i = q.i; let low = q.y; for (let k = -1; k <= 1; k++) low = Math.min(low, r.y[r.wrap(i + k)]); h -= (q.y - low + .12) * (1 - smooth(r.half + 2, r.half + 8, q.dist)); }
    let top = 0; for (const [X, Z, a, hw, L, H, D] of RAMPS) { const dx = x - X, dz = z - Z, s = Math.sin(a), c = Math.cos(a), f = dx * s + dz * c + L, e = Math.abs(dx * c - dz * s); if (f < 0 || f > L + Math.max(D, 0) || e > hw + 5) continue; top = Math.max(top, H * (f <= L ? up(f / L) : 1 - ease((f - L) / D)) * (1 - smooth(hw, hw + 5, e))); }
    // the half pipe
    const u = x - 245, v = z - 640; if (Math.abs(v) < 62 && Math.abs(u) < 37) top = Math.max(top, 5.4 * smooth(6, 17, Math.abs(u)) * (1 - smooth(20, 36, Math.abs(u))) * (1 - smooth(48, 60, Math.abs(v))));
    return h + top;
  },
  surf: () => 'dirt', roadLook: { dirt: 'reddirt' }, shoulder: 'reddirt', ground: { dirt: 'reddirt', scrub: 'scrub', rock: 'strata' }, strata: true,
  natural(w, x, z, h) { return w.slope(x, z) > .85 && !this.yard(x, z) ? 'rock' : this.yard(x, z) > .35 || box2(x + 30, z) < 175 ? 'dirt' : noise(x / 50, z / 50) > .62 ? 'grass' : 'scrub'; },
  forest: (x, z) => smooth(.44, .6, fbm(x / 200 + 30, z / 200 + 8, 3) / .875),
  marks: [['Monster on a plinth', 'bigtruck', -330, 0, { yaw: 1.2 }, 8, 8], ['Old quarry', 'digger', 640, 100, {}, 8, 7], ['Gravel works', 'silo', 500, -60, { yaw: .4 }, 12, 14], ['Ridge helipad', 'helipad', 60, -520, {}, 7, 3], ['Scrapped jet', 'plane', -620, -600, {}, 9, 3], ['The practice camp', 'camp', -300, 420, {}, 7, 0], ['Balancing rock', 'balance', 640, -560, {}, 6, 10], ['Forest hideout', 'hut', -700, 120, {}, 6, 8]].map(([n, t, x, z, ...r]) => [n, t, x / G, z / G, ...r]),
  get places() { return [...placesOf(this), ['The Big One', -256, 600, 60], ['Bus stop', 60, 516, 40], ['The half pipe', 245, 640, 34], ['The stadium', 0, 0, 90]]; },
  stages: [['Supercross Lap', 1, 4, 3, 'Six short straights and no rest'], ['Big Air Loop', 0, 6, 4, 'Everything the park has, end to end'], ['Freeride Ridge', 2, 8, -10, 'Up to the ridge, then down in drops'], ['Whoop Valley', 3, 8, -10, 'Keep it light, keep it level'], ['Rhythm Road', 4, 8, -12, 'Find the speed that links them all']],
  weather: { rain: .12, storm: .03, fog: .05, sand: .1 },
  colour(w, x, z) { return this.yard(x, z) > .35 || box2(x + 30, z) < 175 ? [168, 110, 72] : w.slope(x, z) > .85 ? [138, 92, 70] : w.forest(x, z) > .5 ? [70, 88, 54] : [140, 130, 84]; },
  props(w, k) {
    const R = k.R; for (const [x, z, a, L] of [[0, -122, 0, 150], [0, 122, Math.PI, 150], [142, 0, -Math.PI / 2, 110]]) { k.item('stand', x, z, a, { L, r: 40 }); k.block(x - Math.sin(a) * 4, z - Math.cos(a) * 4, L / 2, 4.6, a, 11); }
    for (const [x, z] of [[130, -112], [130, 112], [-185, -112], [-185, 112]]) { k.item('flood', x, z, Math.atan2(-x, -z), { r: 3 }); k.solid(x, z, 1.4, 'house', 23); }
    for (let i = 0; i < 6; i++) { const z = 508 + i * 3.4; k.item('bus', 60, z, Math.PI / 2, { tint: (i * .21) % 1, r: 6 }); k.block(60, z, 1.3, 5.4, Math.PI / 2, 2.9); }
    for (let i = 0; i < 9; i++) { const x = -238 - i * 4.4; if (i % 2) { k.item('bus', x, 600, 0, { tint: i / 9, r: 6 }); k.block(x, 600, 1.3, 5.4, 0, 2.9); } }
    for (const [x, z] of [[290, 575], [-30, 420], [160, 460], [-232, 566]]) { k.item('flood', x, z, Math.atan2(60 - x, 560 - z), { r: 3 }); k.solid(x, z, 1.4, 'house', 23); }
    landmarks(w, k); for (const r of w.roads) { for (const j of r.jumps) for (const e of [1, -1]) { const p = k.at(r, j - 5, e * (r.half + 2.6)); if (k.free(p.x, p.z, 1.6)) { k.item('tyres', p.x, p.z, p.yaw, { n: 3, r: 1.5 }); k.solid(p.x, p.z, .9, 'post'); } } if (r.id !== 1) for (const f of [.24, .5, .77]) span(w, k, r.id, f, 'gantry', { tint: (r.id * .3 + f) % 1 }, .9); }
    for (const f of [.02, .3, .55, .8]) { const r = w.roads[0], e = f < .5 ? 1 : -1, p = k.at(r, Math.round(r.n * f), e * (r.half + 9)); if (k.free(p.x, p.z, 6)) { k.item('stand', p.x, p.z, p.yaw - e * Math.PI / 2, { L: 34, r: 18, x: p.x, z: p.z }); k.block(p.x + Math.sin(p.yaw + e * Math.PI / 2) * 4, p.z + Math.cos(p.yaw + e * Math.PI / 2) * 4, 17, 4.6, p.yaw - e * Math.PI / 2, 11); } }
    const yard = (x, z) => this.yard(x, z) > .02 || box2(x + 30, z) < 215; sprinkle(w, k, 'hoodoo', 40, 3, () => ({ s: .7 + R(), tint: R() }), (x, z) => !yard(x, z), 1.5); sprinkle(w, k, 'billboard', 14, 6, () => ({ tint: R() }), (x, z) => !yard(x, z), 0);
    plant(w, k, { step: 10, chance: (x, z) => yard(x, z) ? 0 : .06 + w.forest(x, z) * .5, kind: (x, z, h, r) => r < .5 ? 0 : r < .75 ? 10 : 1, size: 5.5, vary: 5 }); boulders(w, k, 1100, () => 'red', .5, (x, z) => !yard(x, z));
  },
});
}
