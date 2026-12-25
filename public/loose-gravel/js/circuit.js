// The Grand Prix circuit: a real racing track, with kerbs, gravel traps, barriers, pits and grandstands. The races on it are in js/race.js.
{
// Corners joined by straights: [x, z, radius]. Each corner becomes a true arc, and points go down every few metres so that nothing wobbles on the straights.
function arcs(C) {
  const out = [], n = C.length, line = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(l / 24)); for (let i = 0; i < k; i++) out.push([lerp(a[0], b[0], i / k), lerp(a[1], b[1], i / k)]); }; let first = null, last = null;
  C.forEach((c, i) => {
    const a = C[(i + n - 1) % n], b = C[(i + 1) % n], u = Math.atan2(c[0] - a[0], c[1] - a[1]), t = wrapAngle(Math.atan2(b[0] - c[0], b[1] - c[1]) - u), R = c[2], cut = R * Math.tan(Math.abs(t) / 2), s = Math.sign(t);
    const p = [c[0] - Math.sin(u) * cut, c[1] - Math.cos(u) * cut], m = [p[0] + Math.cos(u) * R * s, p[1] - Math.sin(u) * R * s], k = Math.max(3, Math.round(Math.abs(t) * R / 12)); if (last) line(last, p); else first = p;
    for (let j = 0; j < k; j++) { const q = u + t * j / k; out.push([m[0] - Math.cos(q) * R * s, m[1] + Math.sin(q) * R * s]); } const q = u + t; last = [m[0] - Math.cos(q) * R * s, m[1] + Math.sin(q) * R * s];
  });
  line(last, first); return out;
}
const CORNERS = [[700, 660, 42], [500, 610, 50], [440, 880, 95], [60, 930, 170], [-110, 560, 120], [-420, 470, 75], [-540, 830, 85], [-880, 740, 80], [-900, -330, 26], [-560, -170, 60], [-470, -600, 75], [-130, -680, 60], [-30, -290, 55], [270, -250, 65], [340, -640, 80], [700, -780, 75]];
// Along the main straight, x is constant: 700. The pits are on the right (towards -x), the big stands on the left.
const PIT = 700, inBox = (x, z, x0, z0, x1, z1) => x > x0 && x < x1 && z > z0 && z < z1;
MAPS.push({
  id: 'gp', at: [52.07, -1.02, 'Silverstone, England'], half: 1216, name: 'Grand Prix Circuit', blurb: 'Kerbs, pits and a grid of rivals', sky: 0, skies: skies({}, {}, { lights: 1 }), backdrop: 'peaks', flyer: ['blimp', 1, 90, 200, 100, 300], fans: false, jumps: false, grade: .05, calm: 14,
  weather: { rain: .1, storm: .02, fog: .02 }, kerb: 1.5, bare: true, gateOut: 4.5,
  height(x, z) { const flat = smooth(150, 330, Math.abs(x - PIT)); return 14 + flat * (30 * noise(x / 420 + 3, z / 420 + 8) + 5 * fbm(x / 130, z / 130)) + smooth(1010, 1200, box2(x, z)) * 45; },
  roads: [{ name: 'Grand Prix Circuit', closed: true, half: 7.5, pts: arcs(CORNERS) }],
  surf: () => 'tarmac', roadLook: { tarmac: 'track' }, ground: { trap: 'gravel', tarmac: 'concrete' }, tint: { tarmac: [.62, .62, .66], trap: [1.06, 1, .9] },
  // Which side of the road has a gravel trap: the outside of every bend, from just before it to well after. 1 left, -1 right.
  prepare(w) {
    const r = w.roads[0], n = r.n; r.trap = new Int8Array(n); r.kerb = new Uint8Array(n);
    for (const m of r.notes) { for (let i = m.a - 9; i < m.b + 15; i++) r.trap[r.wrap(i)] = m.left ? -1 : 1; for (let i = m.a - 5; i < m.b + 6; i++) r.kerb[r.wrap(i)] = 1; }
    for (let i = 0; i < n; i++) if (Math.abs(r.x[i] - PIT) < 14 && Math.abs(r.z[i]) < 480) r.trap[i] = 0;
  },
  // The pit lane and the paddock behind it are tarmac too.
  paved: (x, z) => inBox(x, z, 612, -400, 692, 400) || Math.abs(z) < 480 && x > 664 + (Math.abs(z) - 400) * .22 && x < 692 && Math.abs(z) >= 400,
  natural(w, x, z) {
    if (x > 560 && this.paved(x, z)) return 'tarmac'; const q = w.roadAt(x, z, 47); if (!q) return 'grass';
    const e = q.dist - q.road.half; return e > 5 && e < 21 && q.road.trap[q.i] === Math.sign(q.off) ? 'trap' : 'grass';
  },
  forest: (x, z) => smooth(.42, .6, fbm(x / 190 + 12, z / 190 + 31, 3) / .875),
  colour(w, x, z) { return { tarmac: [120, 120, 128], trap: [196, 172, 128], grass: w.forest(x, z) > .5 ? [62, 94, 54] : [104, 136, 72] }[this.natural(w, x, z)]; },
  marks: [['The big wheel', 'ferris', 330, 330, { yaw: 1.2 }, 14, 30], ['Medical helicopter', 'helipad', 560, 200, {}, 8, 3], ['Campers in the wood', 'camp', -330, 60, {}, 8, 0], ['The old windmill', 'turbine', -330, -240, { n: 2 }, 6, 30]].map(([n, t, x, z, ...r]) => [n, t, x / G, z / G, ...r]),
  get places() { return placesOf(this); },
  stages: [['Time Trial', 0, [PIT / G, 0], [PIT / G, 0], 'One lap, just you and the clock']],
  grid: true, km: 7.07,                                                          // there are races here
  props(w, k) {
    const r = w.roads[0], n = r.n, R = k.R, W = r.half, home = i => Math.abs(r.x[i] - PIT) < 14;
    // How far from the middle the barriers stand, on either side. They swing out round the traps and come in again gently.
    for (const e of [1, -1]) {
      let off = Array.from({ length: n }, (_, i) => home(i) && e > 0 && Math.abs(r.z[i]) < 520 ? W + 6 : r.trap[i] === e ? W + 23 : W + 11);
      for (let p = 0; p < 3; p++) off = off.map((_, i) => { let s = 0; for (let j = -4; j <= 4; j++) s += off[r.wrap(i + j)]; return s / 9; });
      const P = []; for (let i = 0; i + 3 <= n; i += 3) { const p = k.at(r, i, e * off[i]), q = w.roadAt(p.x, p.z, 47); P.push({ ...p, i, ok: (!q || q.dist > off[i] - 2.5) && !(e < 0 && home(i) && Math.abs(r.z[i]) < 480) }); }
      P.forEach((a, j) => {
        const b = P[(j + 1) % P.length]; if (!a.ok || !b.ok) return; const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz); if (L < 1 || L > 24) return;
        k.item('armco', a.x, a.z, yaw, { L, y1: w.terrain(b.x, b.z), tyres: r.trap[a.i] === e, n: j }); k.block((a.x + b.x) / 2, (a.z + b.z) / 2, .45, L / 2, yaw, 1.3);
      });
    }
    // Pits: a wall with a gap at either end, garages, and the tower.
    for (let z = -380; z < 380; z += 20) { k.item('pitwall', PIT - 13, z, 0, { L: 20, n: z / 20 }); k.block(PIT - 13, z + 10, .3, 10, 0, 1.4); }
    for (let z = -260; z < 260; z += 40) { k.item('garages', 652, z + 20, Math.PI / 2, { n: (z + 260) / 40, r: 24 }); k.block(646, z + 20, 20, 6, Math.PI / 2, 9); }
    k.item('racetower', 648, 292, Math.PI / 2, { r: 10 }); k.block(648, 292, 6, 6, 0, 26);
    for (let i = 0; i < 9; i++) k.item(i % 3 ? 'raceTruck' : 'tent', 622, -220 + i * 55, Math.PI / 2, { tint: (i * .37) % 1, r: 8 });
    for (let i = 0; i < 9; i++) k.block(622, -220 + i * 55, i % 3 ? 7 : 3, i % 3 ? 1.5 : 3, 0, 3.5);
    // Grandstands: a row along the start, and one wherever there is something to see.
    const stand = (i, e, off, L) => { const p = k.at(r, i, e * off); if (!k.free(p.x, p.z, 16) || !k.clear(p.x, p.z, L * .5)) return; k.item('stand', p.x, p.z, p.yaw - e * Math.PI / 2, { L, r: L / 2 + 4 }); k.block(p.x + Math.sin(p.yaw + e * Math.PI / 2) * 4, p.z + Math.cos(p.yaw + e * Math.PI / 2) * 4, L / 2, 4.6, p.yaw - e * Math.PI / 2, 11); };
    for (let z = -250; z <= 290; z += 54) { const x = PIT + W + 10; k.item('stand', x, z, -Math.PI / 2, { L: 46, r: 26 }); k.block(x + 4, z, 23, 4.6, -Math.PI / 2, 11); }
    for (const m of r.notes) { const i = r.wrap(m.a + Math.round((m.b - m.a) * .4)); if (m.grade <= 5) stand(i, m.left ? -1 : 1, W + 29, 40); }
    for (const [x, z] of [[606, -300], [606, 0], [606, 300], [748, -330], [748, 350]]) { k.item('flood', x, z, x > PIT ? -Math.PI / 2 : Math.PI / 2, { r: 3 }); k.solid(x, z, 1.4, 'house', 23); }
    // Boards that count down to every heavy braking zone.
    for (const m of r.notes) if (m.grade <= 4) for (const d of [150, 100, 50]) { const p = k.at(r, m.a - Math.round(d / r.step), (m.left ? -1 : 1) * (W + 3.4)); k.item('board', p.x, p.z, p.yaw, { d }); }
    // The start line and the grid. The race puts its cars in these boxes, see gridSlot in js/race.js.
    const s = w.stages[0].start, y = i => r.y[r.wrap(i)]; { const p = k.at(r, s, 0); k.item('startline', p.x, p.z, p.yaw, { y: y(s), w: W }); } for (let q = 0; q < 20; q++) { const g = gridSlot(r, s, q); k.item('slot', g.x, g.z, g.yaw, { y: g.y }); }
    for (const f of [.13, .3, .47, .66, .83]) { const i = Math.round(n * f), p = k.at(r, i, 0); k.item('gantry', p.x, p.z, p.yaw, { y: y(i), w: W + 5, r: 12, tint: f }); for (const e of [1, -1]) { const q = k.at(r, i, e * (W + 5.4)); k.solid(q.x, q.z, .9, 'house', 9); } }
    landmarks(w, k);
    const busy = (x, z) => inBox(x, z, 590, -500, 770, 500);
    sprinkle(w, k, 'billboard', 30, 6, () => ({ tint: R() }), (x, z) => !busy(x, z) && k.free(x, z, 27));
    plant(w, k, { step: 11, chance: (x, z) => busy(x, z) ? 0 : .03 + w.forest(x, z) * .6, kind: (x, z, h, t) => t < .7 ? 1 : 0, size: 6.5, vary: 5, gap: 27 });
  },
});
}
// Where the car in this place on the grid stands, 0 is pole: two staggered rows behind the line.
function gridSlot(r, start, q) { const back = (7 + q * 8) / r.step, f = r.wrap(start - Math.floor(back)), t = back % 1, b = r.wrap(f - 1), off = q & 1 ? -3.4 : 3.4, m = (l) => lerp(l[f], l[b], t); return { i: f, back: 7 + q * 8, off, x: m(r.x) + r.tz[f] * off, z: m(r.z) - r.tx[f] * off, y: m(r.y), yaw: Math.atan2(r.tx[f], r.tz[f]) }; }
