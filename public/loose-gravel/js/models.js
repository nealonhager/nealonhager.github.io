// Turns the world into meshes, and builds the car.
const SUN = norm3([.5, .75, -.35]);

function buildChunk(w, ci, cj) {
  const m = new Mesh(9000), h = w.h, HALF = w.half, GN = w.gn, own = w.local ? w.local(ci, cj) : w, x0 = ci * CHUNK * CELL - HALF, z0 = cj * CHUNK * CELL - HALF, x1 = x0 + CHUNK * CELL, z1 = z0 + CHUNK * CELL;
  const inside = o => o.x >= x0 && o.x < x1 && o.z >= z0 && o.z < z1, H = w.hAt ? (i, j) => w.hAt(i, j) : (i, j) => h[clamp(j, 0, GN - 1) * GN + clamp(i, 0, GN - 1)];
  const light = [], S = CHUNK + 1;
  for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) {
    const i = ci * CHUNK + a, j = cj * CHUNK + b, n = norm3([H(i - 1, j) - H(i + 1, j), 2 * CELL, H(i, j - 1) - H(i, j + 1)]);
    light.push(.42 + .68 * Math.max(0, dot(n, SUN)));
  }
  const map = w.map, L = {}, trees = TREES(), island = map.id === 'island'; for (const k in SURF) L[k] = T[map.ground?.[k] ?? k] ?? T.grass;
  for (let b = 0; b < CHUNK; b++) for (let a = 0; a < CHUNK; a++) {
    const i = ci * CHUNK + a, j = cj * CHUNK + b; if (i >= GN - 1 || j >= GN - 1) continue;
    const x = x0 + a * CELL, z = z0 + b * CELL, h0 = H(i, j), h1 = H(i + 1, j), h2 = H(i, j + 1), h3 = H(i + 1, j + 1);
    if (Math.max(h0, h1, h2, h3) < -1.5) continue;           // under the sea
    const kind = w.natural(x + 2, z + 2, (h0 + h3) / 2);
    const col = (px, pz, k) => {
      const l = light[k] * 255; const e = map.tint?.[kind]; if (kind !== 'grass') return e ? e.map(v => v * l) : [l, l, l];
      const f = w.forest(px, pz), n = noise(px / 70 + 3, pz / 70), dry = clamp(n * 1.5 - .35 + (px > 150 ? .2 : 0), 0, 1) * (1 - f);
      const c = [l * lerp(.78, 1.42, dry) * (1 - .1 * f), l * lerp(1.0, 1.08, dry) * (1 - .12 * f), l * lerp(.88, .82, dry)]; return e ? c.map((v, i) => v * e[i]) : c;
    };
    const k = b * S + a, c = [col(x, z, k), col(x + 4, z, k + 1), col(x, z + 4, k + S), col(x + 4, z + 4, k + S + 1)];
    const P = [[x, h0, z], [x + 4, h1, z], [x, h2, z + 4], [x + 4, h3, z + 4]], u = (a & 1) * .5, v = (b & 1) * .5, U = [[u, v], [u + .5, v], [u, v + .5], [u + .5, v + .5]];
    if (map.strata && kind === 'rock') P.forEach((p, i) => { const s = map.id === 'egypt' ? 8 : 22; U[i] = [(p[0] + p[2]) / s, -p[1] / s]; });          // layers of rock run level
    for (const q of [0, 1, 2, 1, 3, 2]) m.v(P[q], U[q][0], U[q][1], c[q], L[kind]);
  }
  const road0 = m.n; if (w.paintRoads) w.paintRoads(m, ci, cj); else for (const r of w.roads) for (let i = 0; i < (r.closed ? r.n : r.n - 1); i++) {
    if (!inside({ x: r.x[i], z: r.z[i] })) continue;
    const j = r.wrap(i + 1), layer = T[map.roadLook?.[r.surf[i]] ?? (r.surf[i] === 'snow' ? 'snowroad' : r.surf[i])], lift = .03 - r.id * .02, W = r.half;
    const at = (q, off, dy) => [r.x[q] + r.tz[q] * off, r.y[q] + lift + dy, r.z[q] - r.tx[q] * off], n = .42 + .68 * SUN[1], g = (map.roadTint?.[r.surf[i]] ?? [1, 1, 1]).map(v => v * n * 255), v0 = (i % 2) * .5, v1 = v0 + .5;
    m.quad(at(j, W, 0), at(j, 0, .05), at(i, 0, .05), at(i, W, 0), layer, g, [0, v1, .5, v1, .5, v0, 0, v0]);
    m.quad(at(j, 0, .05), at(j, -W, 0), at(i, -W, 0), at(i, 0, .05), layer, g, [.5, v1, 1, v1, 1, v0, .5, v0]);
    const sl = map.shoulder ? T[map.shoulder] : r.surf[i] === 'snow' ? T.snow : map.id === 'tokyo' ? T.pave : T.gravel, d = r.surf[i] === 'snow' ? 235 : 165;
    if (map.kerb) { const k = r.kerb[i], c = k ? [n * 255, n * 255, n * 255] : [n * 150, n * 150, n * 158]; for (const e of [1, -1]) m.quad(at(j, W * e, 0), at(j, (W + map.kerb) * e, k ? .04 : -.06), at(i, (W + map.kerb) * e, k ? .04 : -.06), at(i, W * e, 0), k ? T.curb : T.concrete, c, [0, 1, 1, 1, 1, 0, 0, 0]); }
    else for (const e of [1, -1]) m.quad(at(j, W * e, 0), at(j, (W + 1.5) * e, -.5), at(i, (W + 1.5) * e, -.5), at(i, W * e, 0), sl, [d, d, d], [.1, v1, .3, v1, .3, v0, .1, v0]);
  }
  m.skin = [road0, m.n];
  for (const t of own.trees) if (inside(t)) {
    const [l, fat, tall] = trees[t.kind], hw = t.s * fat, H = t.s * tall, a = t.x * 3.7, k = 205 + (t.z * 13 % 50 + 50) % 50;
    for (const [q, s] of [[a, 1], [a + 1.047, .93], [a + 2.094, .97]]) { const c = Math.cos(q) * hw, d = Math.sin(q) * hw; m.quad([t.x - c, t.y + H, t.z - d], [t.x + c, t.y + H, t.z + d], [t.x + c, t.y, t.z + d], [t.x - c, t.y, t.z - d], l, [k * s, k * s, k * s]); }
    const b = TRUNKS[t.kind]; if (b) { const r = hw * .105, y = t.y + H * b[1], C = [0, 1, 2, 3].map(i => [t.x + Math.cos(a + i * 1.571) * r, t.z + Math.sin(a + i * 1.571) * r]); C.forEach((p, i) => { const n = C[(i + 1) % 4], q = k / 255 * [1, .82, .7, .9][i]; m.quad([p[0], y, p[1]], [n[0], y, n[1]], [n[0], t.y - .4, n[1]], [p[0], t.y - .4, p[1]], T.bark, b[0].map(v => v * q * 1.15), [0, 0, .5, 0, .5, 1, 0, 1]); }); }     // a solid trunk, so it holds up from close by
  }
  for (const o of own.rocks) if (inside(o)) {
    const M = Mat.trs(o.x, o.y - o.s * .25, o.z, o.yaw, 0, 0, o.s), ring = [[1, 0], [.3, .95], [-.8, .6], [-.9, -.5], [.2, -1]].map(([a, b], i) => xform(M, [a, .1, b])), top = xform(M, [.1, 1.05, 0]), l = o.snowy === 'red' ? L.rock : o.snowy === 'moon' ? T.moon : o.snowy ? T.snow : T.rock;
    ring.forEach((p, i) => { const q = 150 + i * 22; m.tri(p, ring[(i + 1) % 5], top, l, [q, q, q]); });
  }
  for (const o of w.houses) if (inside(o)) {
    const M = Mat.trs(o.x, o.y, o.z, o.yaw), W = o.w / 2, D = o.d / 2, y = o.h, r = y + o.w * .34, q = (a, b, c) => xform(M, [a, b, c]);
    const barn = o.type === 'barn', wl = barn ? T.barn : T.wall, tint = barn ? [255, 255, 255] : [[255, 250, 240], [255, 226, 180], [240, 196, 180], [205, 224, 236]][o.tint * 4 | 0], s = k => tint.map(v => v * k), fl = y > 4 && !barn ? 2 : 1;
    const wall = (a, b, k, n) => m.quad(q(a[0], y, a[1]), q(b[0], y, b[1]), q(b[0], -1.2, b[1]), q(a[0], -1.2, a[1]), wl, s(k), [0, 0, n, 0, n, fl, 0, fl]), nd = Math.round(o.d / 3), nw = Math.round(o.w / 3);
    wall([-W, D], [-W, -D], .72, nd); wall([W, -D], [W, D], .95, nd); wall([-W, -D], [W, -D], .82, nw); wall([W, D], [-W, D], .88, nw);
    for (const e of [-1, 1]) { m.tri(q(-W, y, D * e), q(W, y, D * e), q(0, r, D * e), barn ? T.barn : T.white, s(.8), [0, .5, 1, .5, .5, 0]); m.quad(q(0, r + .1, -D - .5), q(0, r + .1, D + .5), q((W + .6) * e, y - .25, D + .5), q((W + .6) * e, y - .25, -D - .5), T.roof, e > 0 ? [250, 250, 250] : [190, 190, 200], [0, 0, 3, 0, 3, 1.5, 0, 1.5]); }
    if (!barn) m.box(-W * .5, y, -D * .4, -W * .5 + .8, r + .7, -D * .4 + .8, T.rock, [230, 170, 150], M);
  }
  if (!w.life) for (const f of w.fans) if (inside(f)) { const a = f.t * 6.28, c = Math.cos(a) * .8, s = Math.sin(a) * .8, H = 1.75; fanQuad(m, [f.x - c, f.y + H, f.z - s], [f.x + c, f.y + H, f.z + s], [f.x + c, f.y, f.z + s], [f.x - c, f.y, f.z - s], f.t * 7919); }
  for (const g of w.gates) {
    const r = g.road, i = g.i; if (!inside({ x: r.x[i], z: r.z[i] })) continue;
    const M = Mat.trs(r.x[i], r.y[i], r.z[i], Math.atan2(r.tx[i], r.tz[i])), W = r.half + (map.gateOut ?? 1), q = (a, b, c) => xform(M, [a, b, c]), l = g.start ? T.start : T.finish;
    for (const e of [-1, 1]) m.box(e * W - .2, -1, -.2, e * W + .2, 5.4, .2, T.stripes, [255, 255, 255], M);
    m.quad(q(W, 5.6, -.16), q(-W, 5.6, -.16), q(-W, 4.0, -.16), q(W, 4.0, -.16), l); m.quad(q(-W, 5.6, .16), q(W, 5.6, .16), q(W, 4.0, .16), q(-W, 4.0, .16), l);
  }
  buildItems(m, own, inside);
  if (w.light && inside(w.light)) {
    const o = w.light, ring = (y, r) => Array.from({ length: 9 }, (_, i) => [o.x + Math.cos(i * Math.PI / 4) * r, o.y + y, o.z + Math.sin(i * Math.PI / 4) * r]);
    const cyl = (y0, r0, y1, r1, l, c, v) => { const a = ring(y0, r0), b = ring(y1, r1); for (let i = 0; i < 8; i++) { const k = c * (.7 + .3 * Math.cos(i * .785 - 1)); m.quad(b[i], b[i + 1], a[i + 1], a[i], l, [k, k, k], [0, 0, 1, 0, 1, v, 0, v]); } };
    cyl(-2, 3, 20, 1.9, T.stripes, 255, 3); cyl(20, 2.6, 20.6, 2.6, T.white, 60, 1); cyl(20.6, 1.3, 23, 1.3, T.lamp, 255, 1); cyl(23, 2, 25, .1, T.stripes, 200, .4);
  }
  return m;
}

function buildCar(l) {
  const m = new Mesh(400), n = new Mesh(60), acc = hexRgb(l.c3), roofc = l.col, W = .86, R = .66, g = k => [k, k, k], glass = [38, 52, 68];
  // Side outline: [z, y], tail to nose along the belt line.
  const belt = [[-1.95, .30], [-1.62, .36], [-.9, .34], [.8, .32], [1.75, .17], [1.98, .05]], sill = -.32;
  for (const e of [1, -1]) {
    const c = e > 0 ? 250 : 205;
    for (let i = 0; i < belt.length - 1; i++) { const [a, y0] = belt[i], [b, y1] = belt[i + 1], u = z => (z + 2) / 4; m.quad([W * e, y0, a], [W * e, y1, b], [W * e, sill, b], [W * e, sill, a], e > 0 ? T.sideL : T.sideR, g(c), [u(a), (.36 - y0) / .68, u(b), (.36 - y1) / .68, u(b), 1, u(a), 1]); }
    m.quad([W * e, .33, -1.55], [R * e, .80, -1.12], [R * e, .80, .16], [W * e, .32, .82], T.white, glass);
    m.quad([(W + .002) * e, .34, -.36], [(R + .012) * e, .81, -.36], [(R + .012) * e, .81, -.28], [(W + .002) * e, .34, -.28], T.white, tone(roofc, .95));
    for (const z of [-1.3, 1.25]) m.quad([(W + .07) * e, .1, z - .46], [(W + .07) * e, .1, z + .46], [W * e, .2, z + .42], [W * e, .2, z - .42], T.white, acc);
    mirror(n, W * e, .34, .5, acc);
  }
  n.quad([W, .32, .8], [-W, .32, .8], [-W, .17, 1.75], [W, .17, 1.75], T.hood, g(255), [0, 1, 1, 1, 1, .2, 0, .2]); n.quad([W, .17, 1.75], [-W, .17, 1.75], [-W, .05, 1.98], [W, .05, 1.98], T.hood, g(235), [0, .2, 1, .2, 1, 0, 0, 0]);
  m.quad([R, .80, .16], [-R, .80, .16], [-W, .32, .82], [W, .32, .82], T.white, [58, 80, 100]);
  m.quad([R, .80, -1.12], [-R, .80, -1.12], [-R, .80, .16], [R, .80, .16], T.roof2, g(255), [0, 1, 1, 1, 1, 0, 0, 0]);
  m.quad([W, .36, -1.62], [-W, .36, -1.62], [-R, .80, -1.12], [R, .80, -1.12], T.white, [34, 46, 60]);
  m.quad([W, .30, -1.95], [-W, .30, -1.95], [-W, .36, -1.62], [W, .36, -1.62], T.white, tone(l.col, .94));
  m.quad([W, .30, -1.95], [-W, .30, -1.95], [-W, sill, -1.95], [W, sill, -1.95], T.rear2, g(235)); m.quad([-W, .12, 1.98], [W, .12, 1.98], [W, sill, 1.98], [-W, sill, 1.98], T.front2, g(255));
  m.quad([W, sill, -1.95], [W, sill, 1.98], [-W, sill, 1.98], [-W, sill, -1.95], T.white, g(30));
  m.box(-.8, .72, -1.98, .8, .77, -1.62, T.white, acc); for (const x of [-.7, .7]) m.box(x - .03, .3, -1.85, x + .03, .73, -1.72, T.white, g(40));
  m.box(-.16, .80, -.5, .16, .9, -.15, T.white, g(60));      // roof scoop
  for (const e of [1, -1]) for (const z of [-1.3, 1.25]) m.quad([e * .8, -.33, z - .5], [e * .8, -.33, z + .5], [e * .8, -.62, z + .42], [e * .8, -.62, z - .42], T.white, [150, 30, 24]); // mud flaps
  const brake = new Mesh(12); for (const e of [1, -1]) brake.quad([e * .82, .18, -1.965], [e * .42, .18, -1.965], [e * .42, .04, -1.965], [e * .82, .04, -1.965], T.brake);
  return { body: m, nose: n, brake, geo: { W, R, roof: .8, cowl: .32, belt: .33, fb: .82, ft: .16, rt: -1.12, rb: -1.55 } };
}

const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function mirror(m, x, y, z, c) { const e = Math.sign(x), a = Math.min(x, x + e * .18), b = Math.max(x, x + e * .18); m.box(a, y, z, b, y + .13, z + .12, T.white, c); m.quad([b - .015, y + .115, z - .004], [a + .015, y + .115, z - .004], [a + .015, y + .015, z - .004], [b - .015, y + .015, z - .004], T.white, [120, 146, 164]); }
const grey = k => [k, k, k], tone = (c, k) => c.map(v => v * k);
function buildWheel(r, w, rim, layer) {
  const m = new Mesh(150), n = r > .28 ? 10 : 8, P = (i, x) => [x, Math.cos(i * 2 * Math.PI / n + .3) * r, Math.sin(i * 2 * Math.PI / n + .3) * r], uv = j => { const [, y, z] = P(j, 0); return [.5 + z / r * .49, .5 + y / r * .49]; };
  for (let i = 0; i < n; i++) { m.quad(P(i, w), P(i + 1, w), P(i + 1, -w), P(i, -w), T.white, grey(i % 2 ? 44 : 64)); for (const x of layer === T.spokes ? [0] : [w, -w]) m.tri(P(i, x), P(i + 1, x), [x, 0, 0], layer, rim, [...uv(i), ...uv(i + 1), .5, .5]); }
  return m;
}
// A square bar from p to q: frames, forks, arms and legs.
function limb(m, p, q, t, col, layer = T.white, t2 = t) {
  const d = norm3(q.map((v, i) => v - p[i])), s = norm3(cross(d, Math.abs(d[1]) > .9 ? [0, 0, 1] : [0, 1, 0])), u = cross(s, d);
  const ring = (o, k) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => o.map((v, i) => v + s[i] * a * k + u[i] * b * k)), A = ring(p, t), B = ring(q, t2);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, n = u[1] * [1, 0, -1, 0][i] + s[1] * [0, -1, 0, 1][i]; m.quad(A[i], A[j], B[j], B[i], layer, tone(col, .8 + .22 * n)); }
  m.quad(...A, layer, tone(col, .7)); m.quad(...B, layer, tone(col, .9));
}
function helmet(m, x, y, z, col, r = .15) {
  const ring = (dy, k) => Array.from({ length: 7 }, (_, i) => [x + Math.sin(i * Math.PI / 3) * r * k, y + dy, z + Math.cos(i * Math.PI / 3) * r * k * 1.15]), R = [ring(-r, .7), ring(-r * .3, 1), ring(r * .45, .95), ring(r, .4)];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) m.quad(R[j + 1][i], R[j + 1][i + 1], R[j][i + 1], R[j][i], T.white, j === 1 && (i === 0 || i === 5) ? [30, 36, 48] : tone(col, .66 + j * .17));
  m.quad(R[3][0], R[3][1], R[3][3], R[3][4], T.white, col);
}
function rider(m, { hip, neck, hand, foot, knee, suit, helm, wide = .17 }) {
  limb(m, hip, neck, .15, suit, T.white, .17); helmet(m, 0, neck[1] + .2, neck[2] + .06, helm);
  for (const e of [1, -1]) {
    const sh = [e * .2, neck[1] - .04, neck[2]], h = [e * hand[0], hand[1], hand[2]], el = [e * (hand[0] + .06), (sh[1] + h[1]) / 2 - .05, (sh[2] + h[2]) / 2 - .06]; limb(m, sh, el, .065, tone(suit, .92)); limb(m, el, h, .055, tone(suit, .85)); limb(m, h, [h[0], h[1] - .02, h[2] + .07], .05, grey(40));
    const k = [e * wide, knee[1], knee[2]], f = [e * (wide - .02), foot[1], foot[2]]; limb(m, [e * .1, hip[1], hip[2]], k, .085, tone(suit, .8)); limb(m, k, f, .07, tone(suit, .72)); limb(m, f, [f[0], f[1] - .02, f[2] + .18], .055, grey(36));
  }
}

const SHAPES = {
  rally(v, l) { const o = buildCar(l); return { ...o, rim: l.rim ?? [240, 240, 240], hood: [0, .72, .55], eye: [.34, .62, -.38], lamp: [.58, -.03, 2] }; },
  car(v, l) {
    const m = new Mesh(500), n = new Mesh(60), brake = new Mesh(24), c = v.c, W = c.w, L = c.len, up = y => y - (c.cg - .55), sill = up(-.33), [rb, rt, ft, fb] = l.cab, hood = up(l.hood), roof = up(l.roof), nose = up(l.nose), tail = up(l.tail), deck = up(l.tail + (l.round ? .14 : .03)), R = W * .76, col = l.col, glass = [38, 52, 68], NW = W * (l.round ? .8 : .92);
    const outline = [[-L, tail, W * .95], [rb, deck, W], [fb, hood, W], [L * .82, lerp(hood, nose, .6), W], [L, nose, NW]];
    for (const e of [1, -1]) {
      const k = e > 0 ? 1 : .82;
      for (let i = 0; i < 4; i++) { const [a, y0, w0] = outline[i], [b, y1, w1] = outline[i + 1], u = z => .5 + z / L * .5; m.quad([w0 * e, y0, a], [w1 * e, y1, b], [w1 * e, sill, b], [w0 * e, sill, a], e > 0 ? T.sideL : T.sideR, grey(255 * k), [u(a), 0, u(b), 0, u(b), 1, u(a), 1]); }
      m.quad([W * e, deck, rb], [R * e, roof, rt], [R * e, roof, ft], [W * e, hood, fb], T.white, glass);
      const pillar = (z0, z1) => m.quad([(W + .004) * e, lerp(deck, hood, .5), z0], [(R + .014) * e, roof + .01, z1], [(R + .014) * e, roof + .01, z1 + .09], [(W + .004) * e, lerp(deck, hood, .5), z0 + .09], T.white, tone(col, k * .9)); pillar((rb + fb) / 2 - (l.doors ? .1 : .35), (rt + ft) / 2 - (l.doors ? .05 : .2)); if (l.doors && rb < -1.4) pillar(rb + .45, Math.max(rt + .1, rb + .5));
      for (const [z, r] of [[c.a, c.r[0]], [-c.b, c.r[1]]]) { const y0 = r - c.cg, q = (r + .075), pts = Array.from({ length: 7 }, (_, i) => [(W + .006) * e, y0 + Math.sin(i * Math.PI / 6) * q, z + Math.cos(i * Math.PI / 6) * q]); for (let i = 0; i < 6; i++) m.tri(pts[i], pts[i + 1], [(W + .006) * e, y0, z], T.white, [16, 16, 20]); }
      m.quad([e * NW * .96, nose + .015, L + .01], [e * NW * .55, nose + .015, L + .01], [e * NW * .55, nose - .1, L + .02], [e * NW * .96, nose - .1, L + .02], T.lamp);
      m.quad([e * W * .92, tail - .04, -L - .01], [e * W * .5, tail - .04, -L - .01], [e * W * .5, tail - .17, -L - .01], [e * W * .92, tail - .17, -L - .01], T.white, [120, 22, 18]);
      brake.quad([e * W * .92, tail - .04, -L - .02], [e * W * .5, tail - .04, -L - .02], [e * W * .5, tail - .17, -L - .02], [e * W * .92, tail - .17, -L - .02], T.brake);
      mirror(n, W * e, hood + .02, fb - .32, col);
      if (l.vents) m.quad([e * (W + .008), deck - .06, rb + .35], [e * (W + .008), deck - .1, rb + .85], [e * (W + .008), deck - .3, rb + .72], [e * (W + .008), deck - .3, rb + .35], T.white, [20, 20, 24]);
      limb(m, [e * W * .45, sill + .05, -L + .05], [e * W * .45, sill + .05, -L - .07], .045, grey(150));
    }
    const strip = (q, a, b, k, layer, va = 1, vb = 0, c2 = [255, 255, 255]) => q.quad([a[2], a[1], a[0]], [-a[2], a[1], a[0]], [-b[2], b[1], b[0]], [b[2], b[1], b[0]], layer, tone(c2, k), [0, va, 1, va, 1, vb, 0, vb]);
    const rf = [ft, roof, R], rr = [rt, roof, R], fbq = [fb, hood, W], rbq = [rb, deck, W];
    strip(n, fbq, outline[3], 1, T.hood, 1, .25); strip(n, outline[3], outline[4], .93, T.hood, .25, 0); strip(m, rf, fbq, 1, T.white, 0, 0, [70, 94, 114]); strip(m, rr, rf, 1.04, T.roof2); strip(m, rbq, rr, 1, T.white, 0, 0, [36, 48, 62]); strip(m, outline[0], rbq, .96, T.hood, .6, .4);
    m.quad([W * .95, tail, -L], [-W * .95, tail, -L], [-W * .95, sill, -L], [W * .95, sill, -L], T.white, tone(col, .74)); m.quad([-.26, tail - .06, -L - .012], [.26, tail - .06, -L - .012], [.26, tail - .18, -L - .012], [-.26, tail - .18, -L - .012], T.white, [226, 214, 150]); m.quad([W * .9, sill + .16, -L - .008], [-W * .9, sill + .16, -L - .008], [-W * .9, sill, -L - .008], [W * .9, sill, -L - .008], T.white, grey(34));
    m.quad([NW, nose, L], [-NW, nose, L], [-NW, sill, L], [NW, sill, L], T.white, tone(col, .88)); m.quad([NW * .5, nose - .02, L + .012], [-NW * .5, nose - .02, L + .012], [-NW * .5, nose - .13, L + .012], [NW * .5, nose - .13, L + .012], T.grille); m.quad([NW * .85, sill + .14, L + .012], [-NW * .85, sill + .14, L + .012], [-NW * .85, sill + .02, L + .012], [NW * .85, sill + .02, L + .012], T.white, grey(28));
    m.quad([W, sill, -L], [W, sill, L], [-W, sill, L], [-W, sill, -L], T.white, grey(26));
    if (l.wing) { m.box(-W * .9, tail + l.wing, -L - .05, W * .9, tail + l.wing + .05, -L + .3, T.white, col); for (const x of [-W * .7, W * .7]) m.box(x - .03, tail, -L + .06, x + .03, tail + l.wing, -L + .2, T.white, grey(40)); }
    if (l.lip) m.box(-R, roof - .02, rt - .26, R, roof + .03, rt + .02, T.white, col); if (l.duck) m.quad([W * .85, deck + .16, rb - .2], [-W * .85, deck + .16, rb - .2], [-W * .85, deck - .02, rb + .25], [W * .85, deck - .02, rb + .25], T.white, tone(col, .9));
    if (l.scoop) n.box(-.24, hood - .05, fb + .3, .24, hood + .08, fb + .75, T.white, tone(v.look.stripe ? [40, 40, 44] : col, .85));
    if (l.rack) { for (const x of [-R * .8, R * .8]) m.box(x - .025, roof, rt + .1, x + .025, roof + .08, ft - .1, T.white, grey(50)); m.box(-.5, roof + .08, rt + .25, .5, roof + .26, ft - .3, T.bale, [220, 190, 160]); }
    return { body: m, nose: n, brake, geo: { W, R, roof, cowl: hood, belt: lerp(deck, hood, .5), fb, ft, rt, rb }, rim: l.rim ?? [236, 236, 236], hood: [0, hood + .42, fb - .1], eye: [.34, lerp(hood, roof, .68), lerp(rt, ft, .55)], lamp: [NW * .755, nose - .04, L + .03] };
  },
  rod(v, l) {
    const m = new Mesh(400), n = new Mesh(300), brake = new Mesh(24), c = l.col, k = v.c.cg;
    n.box(-.42, .2 - k, 0, .42, .62 - k, 2, T.white, c); n.quad([.42, .625 - k, 0], [-.42, .625 - k, 0], [-.42, .625 - k, 2], [.42, .625 - k, 2], T.hood, grey(255), [0, 1, 1, 1, 1, 0, 0, 0]); m.box(-.62, .3 - k, -1.75, .62, .95 - k, .2, T.white, tone(c, .9)); for (const e of [1, -1]) m.quad([e * .625, .95 - k, -1.75], [e * .625, .95 - k, .2], [e * .625, .3 - k, .2], [e * .625, .3 - k, -1.75], e > 0 ? T.sideL : T.sideR); m.box(-.5, .95 - k, -1.3, .5, 1.34 - k, -.05, T.white, [44, 58, 72]); m.box(-.55, 1.32 - k, -1.36, .55, 1.4 - k, .02, T.white, c); for (const x of [-.5, .5]) for (const z of [-1.3, -.05]) m.box(x - .04, .95 - k, z - .04, x + .04, 1.34 - k, z + .04, T.white, c);
    n.box(-.3, .6 - k, .45, .3, .86 - k, 1.5, T.white, grey(120)); n.box(-.2, .86 - k, .6, .2, 1.1 - k, 1.35, T.grille, [255, 255, 255]); n.box(-.24, 1.1 - k, .7, .24, 1.26 - k, 1.2, T.white, [220, 60, 44]);
    for (const e of [1, -1]) { for (let i = 0; i < 4; i++) limb(n, [e * .3, .66 - k, .6 + i * .24], [e * .66, .5 - k, .4 + i * .24], .045, [206, 200, 190]); limb(m, [e * .66, .46 - k, 1.1], [e * .7, .36 - k, -.4], .06, [190, 186, 178]); limb(n, [e * .3, .34 - k, 1.75], [e * .8, .34 - k, 1.75], .035, grey(130)); n.quad([e * .5, .84 - k, 2.02], [e * .32, .84 - k, 2.02], [e * .32, .66 - k, 2.02], [e * .5, .66 - k, 2.02], T.lamp); brake.quad([e * .58, .86 - k, -1.77], [e * .36, .86 - k, -1.77], [e * .36, .72 - k, -1.77], [e * .58, .72 - k, -1.77], T.brake); limb(m, [e * .3, .3 - k, -1.75], [e * .3, .22 - k, -2.7], .03, grey(110)); n.quad([e * .43, .56 - k, 2], [e * .43, .56 - k, .3], [e * .43, .4 - k, .1], [e * .43, .28 - k, 2], T.white, tone(c, 1.25)); }
    n.quad([.34, .6 - k, 2.02], [-.34, .6 - k, 2.02], [-.34, .24 - k, 2.02], [.34, .24 - k, 2.02], T.grille);
    return { body: m, nose: n, brake, geo: { W: .62, R: .52, roof: 1.44 - k, cowl: .96 - k, belt: .97 - k, fb: .06, ft: -.18, rt: -1.3, rb: -1.5 }, rim: l.rim ?? [240, 240, 240], hood: [0, 1.45 - k, .2], eye: [.2, 1.31 - k, -.82], lamp: [.41, .75 - k, 2.03], widths: [.07, .2], bareWheels: 1 };
  },
  formula(v, l) {
    const m = new Mesh(500), brake = new Mesh(12), W = l.col, R = l.c2, B = l.c3, k = v.c.cg;
    limb(m, [0, .36 - k, .2], [0, .26 - k, 2.2], .26, W, T.white, .1); m.box(-.36, .1 - k, -1.2, .36, .5 - k, .5, T.white, W); m.box(-.78, .1 - k, -1.1, .78, .42 - k, .25, T.white, R); m.box(-.7, .42 - k, -.6, .7, .47 - k, .15, T.white, tone(R, .9)); limb(m, [0, .72 - k, -.5], [0, .42 - k, -1.75], .2, W, T.white, .1); m.box(-.12, .86 - k, -.72, .12, 1.02 - k, -.4, T.white, B); m.box(-.25, .5 - k, -.12, .25, .53 - k, .5, T.white, grey(24));
    m.box(-.9, .07 - k, 1.95, .9, .12 - k, 2.35, T.white, B); for (const x of [-.9, .9]) { m.box(x - .02, .05 - k, 1.9, x + .02, .3 - k, 2.38, T.white, R); m.box(x * .62 - .02, .3 - k, -2.2, x * .62 + .02, .98 - k, -1.75, T.white, R); } m.box(-.55, .84 - k, -2.18, .55, .9 - k, -1.82, T.white, B); m.box(-.55, .66 - k, -2.12, .55, .7 - k, -1.86, T.white, W);
    for (const e of [1, -1]) for (const z of [1.6, -1.35]) { limb(m, [e * .15, .4 - k, z - .12], [e * .82, .36 - k, z], .022, grey(40)); limb(m, [e * .15, .2 - k, z + .15], [e * .82, .26 - k, z], .022, grey(40)); }
    for (const e of [1, -1]) { m.box(e * .3 - .06, .3 - k, 1.5, e * .3 + .06, .4 - k, 1.62, T.white, grey(30)); m.quad([e * .3 - .05, .39 - k, 1.63], [e * .3 + .05, .39 - k, 1.63], [e * .3 + .05, .31 - k, 1.63], [e * .3 - .05, .31 - k, 1.63], T.lamp); }   // endurance-race lamp pods
    brake.quad([.07, .34 - k, -1.95], [-.07, .34 - k, -1.95], [-.07, .18 - k, -1.95], [.07, .18 - k, -1.95], T.brake); const rd = new Mesh(100); helmet(rd, 0, .76 - k, -.02, l.helm ?? [250, 206, 40]);
    return { body: m, brake, rider: rd, rim: grey(150), hood: [0, .95 - k, -.1], eye: [0, .86 - k, -.12], lamp: [.3, .35 - k, 1.64], widths: [.16, .2], openWheels: 1 };
  },
  truck(v, l) {
    const m = new Mesh(700), n = new Mesh(200), brake = new Mesh(24), c = l.col, k = v.c.cg, W = 1.2, chrome = [204, 208, 216];
    m.box(-.45, .55 - k, -3.4, .45, .85 - k, 3.2, T.white, grey(48)); m.box(-W, .9 - k, -.9, W, 2.9 - k, .95, T.white, c); for (const e of [1, -1]) m.quad([e * (W + .005), 2.9 - k, -.9], [e * (W + .005), 2.9 - k, .95], [e * (W + .005), .9 - k, .95], [e * (W + .005), .9 - k, -.9], e > 0 ? T.sideL : T.sideR, grey(e > 0 ? 245 : 200)); m.box(-W, 2.9 - k, -.9, W, 3.45 - k, .3, T.white, c); m.quad([W, 2.9 - k, .95], [-W, 2.9 - k, .95], [-W, 3.45 - k, .3], [W, 3.45 - k, .3], T.white, tone(c, 1.05));
    n.box(-.72, .9 - k, .95, .72, 1.95 - k, 3.3, T.white, c); n.quad([.72, 1.955 - k, .95], [-.72, 1.955 - k, .95], [-.72, 1.955 - k, 3.3], [.72, 1.955 - k, 3.3], T.hood, grey(255), [0, 1, 1, 1, 1, 0, 0, 0]); for (const e of [1, -1]) n.quad([e * .725, 1.95 - k, .95], [e * .725, 1.95 - k, 3.3], [e * .725, 1.25 - k, 3.3], [e * .725, 1.25 - k, .95], e > 0 ? T.sideL : T.sideR, grey(e > 0 ? 240 : 200)); m.quad([.6, 1.88 - k, 3.32], [-.6, 1.88 - k, 3.32], [-.6, .95 - k, 3.32], [.6, .95 - k, 3.32], T.grille, [255, 255, 255]); m.box(-W, .5 - k, 3.15, W, .85 - k, 3.45, T.white, chrome);
    m.quad([W - .1, 2.8 - k, .97], [-W + .1, 2.8 - k, .97], [-W + .1, 2.02 - k, .97], [W - .1, 2.02 - k, .97], T.white, [60, 84, 104]);
    for (const e of [1, -1]) {
      n.box(e > 0 ? .72 : -W, 1.05 - k, 1.7, e > 0 ? W : -.72, 1.25 - k, 3.1, T.white, c); m.quad([e * (W + .01), 2.75 - k, .85], [e * (W + .01), 2.75 - k, .05], [e * (W + .01), 2 - k, .05], [e * (W + .01), 2 - k, .85], T.white, [44, 60, 76]); limb(m, [e * 1.05, .9 - k, -1.05], [e * 1.05, 3.9 - k, -1.05], .085, chrome); limb(m, [e * 1.05, .75 - k, .8], [e * 1.05, .75 - k, -.7], .24, chrome);
      m.quad([e * 1.16, 1.2 - k, 3.12], [e * .8, 1.2 - k, 3.12], [e * .8, .98 - k, 3.12], [e * 1.16, .98 - k, 3.12], T.lamp); m.quad([e * 1.18, 1.05 - k, -3.45], [e * .5, 1.05 - k, -3.45], [e * .5, .45 - k, -3.5], [e * 1.18, .45 - k, -3.5], T.white, grey(30)); brake.quad([e * .9, .9 - k, -3.47], [e * .55, .9 - k, -3.47], [e * .55, .74 - k, -3.47], [e * .9, .74 - k, -3.47], T.brake); n.box(e > 0 ? W : -W - .3, 2 - k, .8, e > 0 ? W + .3 : -W, 2.6 - k, .92, T.white, chrome); n.quad([e * (W + .02), 2.57 - k, .796], [e * (W + .28), 2.57 - k, .796], [e * (W + .28), 2.03 - k, .796], [e * (W + .02), 2.03 - k, .796], T.white, [120, 146, 164]); m.box(e > 0 ? .55 : -1.18, 1.1 - k, -3.3, e > 0 ? 1.18 : -.55, 1.16 - k, -1.35, T.white, grey(44));
    }
    m.box(-.45, .85 - k, -2.7, .45, 1 - k, -1.8, T.white, grey(34)); for (let i = -2; i < 3; i++) m.box(i * .42 - .06, 3.45 - k, .1, i * .42 + .06, 3.53 - k, .24, T.lamp, [255, 190, 90]);
    n.box(-.05, 1.95 - k, 3.12, .05, 2.03 - k, 3.24, T.white, chrome);
    return { body: m, nose: n, brake, geo: { W: 1.16, R: 1.12, roof: 2.86 - k, cowl: 2.0 - k, belt: 2 - k, fb: .93, ft: .85, rt: -.9, rb: -.9 }, rim: l.rim ?? [226, 226, 232], hood: [0, 2.5 - k, 1.1], eye: [.5, 2.5 - k, -.05], lamp: [.98, 1.09 - k, 3.4], widths: [.15, .26], axles: [[2.3, 1], [-1.6, 0], [-2.72, 0]] };
  },
  pickup(v, l) {
    const m = new Mesh(1400), n = new Mesh(300), brake = new Mesh(24), c = l.col, k = v.c.cg, y = q => q - k, W = .97, R = .79, Z = 2.86, bk = -.98, dark = grey(30), trim = grey(46), glass = [38, 52, 68], wide = (q, z0, y0, w0, z1, y1, w1, layer, col, va = 0, vb = 1) => q.quad([w0, y(y0), z0], [-w0, y(y0), z0], [-w1, y(y1), z1], [w1, y(y1), z1], layer, col, [0, va, 1, va, 1, vb, 0, vb]);
    const line = [[-Z, 1.3, .95], [bk, 1.33, W], [1.12, 1.33, W], [2.3, 1.3, W], [Z, 1.22, .93]], sill = .62;
    for (const e of [1, -1]) {
      const s = e > 0 ? 1 : .82, u = z => .5 + z / Z * .5, x = e * (W + .004);
      for (let i = 0; i < 4; i++) { const [a, y0, w0] = line[i], [b, y1, w1] = line[i + 1]; m.quad([w0 * e, y(y0), a], [w1 * e, y(y1), b], [w1 * e, y(sill), b], [w0 * e, y(sill), a], e > 0 ? T.sideL : T.sideR, grey(255 * s), [u(a), 0, u(b), 0, u(b), 1, u(a), 1]); }
      m.quad([W * e, y(1.33), bk], [R * e, y(1.96), -.84], [R * e, y(1.96), .42], [W * e, y(1.33), 1.12], T.white, glass);
      for (const [z0, z1] of [[bk, -.86], [.0, -.04]]) m.quad([x, y(1.33), z0], [(R + .012) * e, y(1.965), z1], [(R + .012) * e, y(1.965), z1 + .1], [x, y(1.33), z0 + .12], T.white, tone(c, s * .9));
      for (const [z, r] of [[v.c.a, v.c.r[0]], [-v.c.b, v.c.r[1]]]) {                 // wheel arches, with the wide black flares
        const P = (i, q, X) => { const a = i * Math.PI / 6; return [X, y(Math.max(sill - .06, r + Math.sin(a) * q)), z + Math.cos(a) * q]; }, r0 = r + .1, r1 = r + .21;
        for (let i = 0; i < 6; i++) { m.tri(P(i, r0, e * (W + .006)), P(i + 1, r0, e * (W + .006)), [e * (W + .006), y(sill - .06), z], T.white, [14, 14, 18]); m.quad(P(i, r1, e * (W + .01)), P(i + 1, r1, e * (W + .01)), P(i + 1, r0, e * (W + .15)), P(i, r0, e * (W + .15)), T.white, grey((i % 2 ? 48 : 56) * s)); m.quad(P(i, r0, e * (W + .15)), P(i + 1, r0, e * (W + .15)), P(i + 1, r0 - .05, e * (W + .1)), P(i, r0 - .05, e * (W + .1)), T.white, grey(26)); }
      }
      m.box(Math.min(e * .86, e * 1.06), y(.5), -1.02, Math.max(e * .86, e * 1.06), y(.56), 1.16, T.white, trim);                    // side steps
      m.quad([e * .95, y(1.24), -Z - .012], [e * .72, y(1.24), -Z - .012], [e * .72, y(.94), -Z - .012], [e * .95, y(.94), -Z - .012], T.white, [120, 22, 18]); brake.quad([e * .94, y(1.23), -Z - .02], [e * .74, y(1.23), -Z - .02], [e * .74, y(.96), -Z - .02], [e * .94, y(.96), -Z - .02], T.brake);
      mirror(n, W * e, y(1.36), .74, trim); limb(m, [e * .5, y(.52), -Z + .3], [e * .5, y(.5), -Z - .12], .075, grey(120)); m.box(e * .5 - .035, y(.6), Z + .12, e * .5 + .035, y(.72), Z + .2, T.white, [214, 60, 36]);
      m.box(Math.min(e * .97, e * .87), y(.9), -Z + .02, Math.max(e * .97, e * .87), y(1.34), bk, T.white, tone(c, .8)); m.box(Math.min(e * .98, e * .86), y(1.32), -Z + .02, Math.max(e * .98, e * .86), y(1.36), bk, T.white, trim);     // bed walls and rail caps
      n.quad([e * .5, y(1.35), 1.5], [e * .5, y(1.35), 2.2], [e * .74, y(1.325), 2.1], [e * .74, y(1.34), 1.5], T.white, dark);
    }
    wide(n, 1.12, 1.33, W, 2.3, 1.3, W, T.hood, grey(255), 1, .3); wide(n, 2.3, 1.3, W, Z, 1.22, .93, T.hood, grey(238), .3, 0); wide(m, .42, 1.96, R, 1.12, 1.33, W, T.white, [70, 94, 114]); wide(m, -.84, 1.96, R, .42, 1.96, R, T.roof2, grey(255), 1, 0); wide(m, bk, 1.33, W, -.84, 1.96, R, T.white, [36, 48, 62], 1, 0); wide(m, bk, .9, W, bk, 1.33, W, T.white, tone(c, .7));
    n.quad([.36, y(1.335), 1.3], [-.36, y(1.335), 1.3], [-.33, y(1.41), 1.62], [.33, y(1.41), 1.62], T.white, tone(c, 1.08)); n.quad([.33, y(1.41), 1.62], [-.33, y(1.41), 1.62], [-.28, y(1.31), 2.36], [.28, y(1.31), 2.36], T.white, tone(c, .96)); for (const e of [1, -1]) n.tri([e * .36, y(1.335), 1.3], [e * .33, y(1.41), 1.62], [e * .28, y(1.3), 2.36], T.white, tone(c, .8)); n.quad([.24, y(1.412), 1.7], [-.24, y(1.412), 1.7], [-.2, y(1.36), 2.06], [.2, y(1.36), 2.06], T.white, dark);     // power dome
    m.quad([-.93, y(1.22), Z], [.93, y(1.22), Z], [.93, y(.8), Z + .03], [-.93, y(.8), Z + .03], T.front2); m.box(-.98, y(.58), Z - .12, .98, y(.8), Z + .13, T.white, trim); m.quad([.45, y(.58), Z + .12], [-.45, y(.58), Z + .12], [-.4, y(.36), Z - .2], [.4, y(.36), Z - .2], T.white, grey(150));
    m.quad([.95, y(1.3), -Z], [-.95, y(1.3), -Z], [-.95, y(.82), -Z], [.95, y(.82), -Z], T.rear2); m.box(-.95, y(.82), -Z, .95, y(1.3), -Z + .06, T.white, tone(c, .7)); m.quad([.95, y(1.3), -Z - .004], [-.95, y(1.3), -Z - .004], [-.95, y(.82), -Z - .004], [.95, y(.82), -Z - .004], T.rear2); m.box(-.96, y(.58), -Z - .12, .96, y(.8), -Z + .1, T.white, trim);
    m.quad([.9, y(.93), bk], [-.9, y(.93), bk], [-.9, y(.93), -Z + .05], [.9, y(.93), -Z + .05], T.white, dark); limb(m, [.36, y(.96), -1.75], [.36, y(1.24), -1.75], .4, grey(34)); limb(m, [.36, y(1.24), -1.75], [.36, y(1.26), -1.75], .2, l.rim ?? grey(110)); m.box(-.6, y(.93), -1.5, -.25, y(1.4), -1.32, T.white, [186, 44, 34]); m.box(-.78, y(.93), -2.6, -.15, y(1.2), -1.8, T.white, grey(74));     // spare wheel, fuel can, toolbox
    m.quad([W, y(sill), -Z], [W, y(sill), Z], [-W, y(sill), Z], [-W, y(sill), -Z], T.white, grey(24)); for (const z of [v.c.a, -v.c.b]) limb(m, [.85, y(v.c.r[0]), z], [-.85, y(v.c.r[0]), z], .06, grey(60));
    for (const e of [1, -1]) for (const z of [v.c.a, -v.c.b]) limb(m, [e * .66, y(.5), z + .12], [e * .6, y(1), z + .05], .045, [210, 120, 40]);              // long-travel dampers
    return { body: m, nose: n, brake, geo: { W, R, roof: y(1.96), cowl: y(1.35), belt: y(1.33), fb: 1.12, ft: .42, rt: -.84, rb: bk }, rim: l.rim ?? [92, 94, 100], hood: [0, y(1.8), 1], eye: [.4, y(1.75), .1], lamp: [.79, y(1.04), Z + .06], widths: [.17, .17] };
  },
  toilet(v, l) {
    const m = new Mesh(500), bars = new Mesh(40), brake = new Mesh(12), k = v.c.cg, w = l.col, b = (x0, y0, z0, x1, y1, z1, c, l = T.white) => m.box(x0, y0 - k, z0, x1, y1 - k, z1, l, c);
    b(-.42, .14, -.78, .42, .2, .8, l.c2 ?? [190, 60, 48]); b(-.14, .2, -.2, .14, .42, .16, w); limb(m, [0, .38 - k, -.04], [0, .58 - k, .02], .17, w, T.white, .25); b(-.25, .57, -.25, .25, .61, .3, tone(w, .94)); b(-.27, .55, -.55, .27, 1.02, -.3, w); b(-.29, 1.02, -.57, .29, 1.07, -.28, tone(w, .97)); b(.27, .9, -.44, .33, .94, -.32, [206, 210, 216]); b(-.24, .62, -.31, .24, 1, -.27, tone(w, .86));
    limb(m, [0, .2 - k, .66], [0, .86 - k, .5], .025, grey(70)); limb(bars, [-.24, 0, 0], [.24, 0, 0], .025, grey(40)); limb(m, [-.36, .2 - k, -.45], [-.36, 1.1 - k, -.45], .015, grey(120)); limb(m, [-.42, .98 - k, -.45], [-.3, .98 - k, -.45], .07, [252, 252, 252]); b(-.16, .2, -.78, .16, .42, -.58, grey(90), T.grille); limb(m, [.2, .3 - k, -.7], [.22, .4 - k, -.98], .05, [150, 130, 110], T.white, .075);
    for (const x of [-.3, .3]) m.quad([x + .06, .3 - k, .81], [x - .06, .3 - k, .81], [x - .06, .2 - k, .81], [x + .06, .2 - k, .81], T.lamp); brake.quad([.1, .9 - k, -.56], [-.1, .9 - k, -.56], [-.1, .8 - k, -.56], [.1, .8 - k, -.56], T.brake);
    const rd = new Mesh(400); rider(rd, { hip: [0, .72 - k, -.02], neck: [0, 1.2 - k, 0], hand: [.2, .9 - k, .47], knee: [0, .74 - k, .4], foot: [0, .26 - k, .46], suit: l.suit ?? [92, 128, 176], helm: l.helm ?? [236, 120, 40] });
    return { body: m, bars, barAt: [0, .86 - k, .5], brake, rider: rd, rim: grey(220), hood: [0, 1 - k, .55], eye: [0, 1.22 - k, -.12], lamp: [.3, .25 - k, .83], widths: [.06, .06], openWheels: 1 };
  },
  dirt: (v, l) => bike(v, l, { seat: .92, tank: [.86, 1.06], bars: [.36, 1.2, .42], fork: [.38, 1.12], pegs: .42, neck: [1.52, .12], hip: [1.0, -.16], knee: [.78, .22], fender: 1, suit: [40, 84, 168], helm: [240, 196, 30], pipe: [.62, .75] }),
  sport: (v, l) => bike(v, l, { seat: .86, tank: [.8, 1.0], bars: [.25, .92, .42], fork: [.42, .92], pegs: .42, neck: [1.24, .24], hip: [.96, -.28], knee: [.76, .16], fairing: 1, suit: [28, 30, 38], helm: [40, 190, 110], pipe: [.5, .78] }),
  cruiser: (v, l) => bike(v, l, { seat: .7, tank: [.72, .92], bars: [.42, 1.1, .3], fork: [.44, 1.02], pegs: .34, neck: [1.32, -.2], hip: [.8, -.28], knee: [.7, .26], bags: 1, suit: [62, 44, 34], helm: [28, 28, 32], pipe: [.32, .34] }),
};
function bike(v, l, o) {
  const m = new Mesh(700), bars = new Mesh(80), lid = new Mesh(24), brake = new Mesh(12), c = l.col, c2 = l.c2 ?? c, k = v.c.cg, { a, b: rear, r } = v.c, y = q => q - k, metal = grey(136), dark = grey(42);
  for (const e of [1, -1]) {
    limb(m, [e * .1, y(r[0]), a], [e * .1, y(o.fork[1]), o.fork[0]], .03, o.fender ? [226, 190, 80] : metal); limb(m, [e * .1, y(r[1]), -rear], [e * .09, y(r[1] + .12), -.08], .035, metal); limb(m, [e * .08, y(o.seat - .05), -.4], [e * .1, y(r[1] + .03), -rear], .025, dark); limb(m, [e * .06, y(o.fork[1] - .1), o.fork[0]], [e * .1, y(.42), .16], .03, dark);
    limb(bars, [e * .02, -.02, -.04], [e * o.bars[0], 0, -.1], .02, dark); limb(m, [e * .1, y(o.pegs), .04], [e * .2, y(o.pegs), .04], .02, metal);
  }
  m.box(-.13, y(.34), -.22, .13, y(o.tank[0] - .04), .26, T.grille, [235, 235, 240]); limb(m, [0, y(o.tank[0] + .06), -.14], [0, y(o.tank[1] - .06), .3], .12, c, T.white, .14); limb(m, [0, y(o.seat), -.12], [0, y(o.seat + (o.bags ? .02 : .07)), -.66], .1, grey(30), T.white, .08);
  limb(m, [.13, y(.4), .2], [.17, y(o.pipe[0] - .05), -.3], .035, [186, 160, 120]); limb(m, [.17, y(o.pipe[0]), -.3], [.18, y(o.pipe[1]), -.84], .055, grey(196));
  m.quad([.09, y(o.fork[1] - .03), o.fork[0] + .09], [-.09, y(o.fork[1] - .03), o.fork[0] + .09], [-.09, y(o.fork[1] - .19), o.fork[0] + .12], [.09, y(o.fork[1] - .19), o.fork[0] + .12], T.lamp);
  const tz = o.fender ? -.95 : -.8, ty = o.seat + (o.fender ? .1 : .04); brake.quad([.08, y(ty), tz - .01], [-.08, y(ty), tz - .01], [-.08, y(ty - .09), tz - .01], [.08, y(ty - .09), tz - .01], T.brake); m.box(-.08, y(ty - .11), tz, .08, y(ty + .01), tz + .3, T.white, c);
  if (o.fender) { limb(m, [0, y(r[0] * 2 + .13), a + .3], [0, y(r[0] * 2 + .2), a - .4], .09, c); m.box(-.12, y(1.02), .36, .12, y(1.24), .42, T.white, [246, 246, 246]); m.quad([-.12, y(1.24), .424], [.12, y(1.24), .424], [.12, y(1.02), .424], [-.12, y(1.02), .424], T.hood); for (const e of [1, -1]) m.quad([e * .15, y(1.0), .34], [e * .14, y(.98), -.02], [e * .16, y(.7), .06], [e * .18, y(.72), .36], T.white, c); }
  if (o.fairing) { for (const e of [1, -1]) { m.quad([e * .2, y(.98), .3], [e * .08, y(.94), .8], [e * .12, y(.62), .62], [e * .2, y(.4), .28], e > 0 ? T.sideL : T.sideR, grey(e > 0 ? 255 : 205), [.6, 0, 1, .1, .95, .7, .6, 1]); m.quad([e * .2, y(.98), .3], [e * .2, y(.4), .28], [e * .16, y(.3), -.2], [e * .16, y(.62), -.12], e > 0 ? T.sideL : T.sideR, grey(e > 0 ? 240 : 190), [.6, 0, .6, 1, .1, 1, .15, .5]); } lid.quad([.2, y(.98), .3], [-.2, y(.98), .3], [-.08, y(.94), .8], [.08, y(.94), .8], T.white, tone(c, 1.05)); lid.quad([.15, y(1.0), .4], [-.15, y(1.0), .4], [-.1, y(1.14), .32], [.1, y(1.14), .32], T.white, [90, 120, 140]); m.quad([.08, y(.94), .8], [-.08, y(.94), .8], [-.12, y(.62), .62], [.12, y(.62), .62], T.white, tone(c, .85)); m.quad([.08, y(.91), .795], [-.08, y(.91), .795], [-.095, y(.79), .727], [.095, y(.79), .727], T.lamp); }
  if (o.bags) { for (const e of [1, -1]) m.box(e > 0 ? .14 : -.32, y(.42), -.95, e > 0 ? .32 : -.14, y(.74), -.42, T.white, [70, 48, 34]); limb(m, [0, y(r[1] * 2 + .06), -rear - .22], [0, y(r[1] * 2 + .1), -rear + .3], .1, c2); limb(m, [0, y(r[0] * 2 + .03), a - .16], [0, y(r[0] * 2 + .03), a + .16], .08, c2); limb(m, [.17, y(.28), .1], [.19, y(.3), -.95], .05, grey(210)); }
  const rd = new Mesh(400); rider(rd, { hip: [0, y(o.hip[0]), o.hip[1]], neck: [0, y(o.neck[0]), o.neck[1]], hand: [o.bars[0] - .03, y(o.bars[1] + .02), o.bars[2] - .1], knee: [0, y(o.knee[0]), o.knee[1]], foot: [0, y(o.pegs + .03), .02], suit: l.suit ?? o.suit, helm: l.helm ?? o.helm });
  return { lamp: o.fairing ? [0, y(.85), .82] : [0, y(o.fork[1] - .11), o.fork[0] + .13], body: m, lid, bars, barAt: [0, y(o.bars[1]), o.bars[2]], grip: o.bars[0], brake, rider: rd, rim: l.rim ?? [235, 235, 235], hood: [0, y(o.bars[1] + .2), .2], eye: [0, y(o.bars[1] + (o.fairing ? .44 : .37)), o.bars[2] - .62], widths: o.fender ? [.045, .06] : [.06, .085], spokes: !o.fairing, openWheels: 1, bike: 1 };
}
function buildVehicle(v, skin) {
  const l = { ...v.look, ...skin }, o = SHAPES[v.shape](v, l), w = o.widths ?? [.12, .12], L = o.spokes ? T.spokes : T.wheel; o.wheelF = buildWheel(v.c.r[0], w[0], o.rim, L); o.wheelR = buildWheel(v.c.r[1], w[1], o.rim, L); o.cab = buildCabin(v, l, o); return o;
}

function buildLoose() {
  const bale = new Mesh(40), chev = new Mesh(24), post = new Mesh(12), jump = new Mesh(24);
  bale.box(-.5, 0, -.9, .5, .95, .9, T.bale);
  const sign = (m, l, w, y0, y1) => { m.quad([w, y1, -.05], [-w, y1, -.05], [-w, y0, -.05], [w, y0, -.05], l); m.quad([w, y1, .05], [-w, y1, .05], [-w, y0, .05], [w, y0, .05], l, [215, 215, 215]); m.box(-.06, 0, -.04, .06, y0, .04, T.white, [120, 116, 110]); };
  sign(chev, T.chev, .75, .55, 1.6); sign(jump, T.jump, .55, .8, 1.9);
  post.quad([.07, 1.5, 0], [-.07, 1.5, 0], [-.07, 0, 0], [.07, 0, 0], T.post); post.quad([0, 1.5, .07], [0, 1.5, -.07], [0, 0, -.07], [0, 0, .07], T.post, [205, 205, 205]);
  const make = f => { const m = new Mesh(120); f(new Kit(m, 0, 0, 0, 0)); return m; };
  const cone = make(k => { k.box(-.3, 0, -.3, .3, .06, .3, T.white, [236, 90, 30]); k.cyl(.06, .22, .4, .13, T.white, [240, 96, 34]); k.cyl(.4, .13, .56, .09, T.white, [246, 246, 240]); k.cyl(.56, .09, .8, .03, T.white, [240, 96, 34]); });
  const barrel = make(k => { k.cyl(0, .34, .5, .44, T.logs, [255, 230, 200], { v: .5 }); k.cyl(.5, .44, 1, .34, T.logs, [255, 230, 200], { v: .5, top: [150, 110, 80] }); k.cyl(.22, .42, .3, .43, T.white, grey(80)); k.cyl(.7, .43, .78, .42, T.white, grey(80)); });
  const tumble = make(k => { for (let i = 0; i < 4; i++) { const a = i * .785, c = Math.cos(a) * .6, s = Math.sin(a) * .6; k.quad([-c, 1.1, -s], [c, 1.1, s], [c, 0, s], [-c, 0, -s], T.bush, [255, 216, 150]); } });
  const snowman = make(k => { const w = [250, 252, 255]; for (const [y, r] of [[.5, .55], [1.25, .4], [1.8, .28]]) { k.cyl(y - r, r * .5, y, r, T.white, w); k.cyl(y, r, y + r, r * .5, T.white, w, { top: w }); } k.bar([0, 1.82, .26], [0, 1.78, .62], .06, [240, 130, 40], T.white, .01); for (const x of [-.1, .1]) k.box(x - .03, 1.9, .24, x + .03, 1.97, .3, T.white, grey(30)); k.box(-.32, 1.5, -.32, .32, 1.6, .32, T.white, [214, 50, 50]); k.cyl(2.05, .34, 2.09, .34, T.white, grey(40), { top: grey(40) }); k.cyl(2.09, .22, 2.42, .22, T.white, grey(40), { top: grey(50) }); });
  const canister = make(k => { k.cyl(0, .34, 1.1, .34, T.hull, [255, 220, 120], { v: .6, top: grey(200) }); k.cyl(1.1, .12, 1.25, .12, T.white, grey(90), { top: grey(90) }); });
  return { bale, chev, post, jump, cone, barrel, tumble, snowman, canister };
}

function buildWater() {
  const m = new Mesh(6 * 64 * 64), n = 32, s = 26;
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) m.quad([i * s, 0, j * s], [(i + 1) * s, 0, j * s], [(i + 1) * s, 0, (j + 1) * s], [i * s, 0, (j + 1) * s], T.water, [255, 255, 255], [0, 0, 2, 0, 2, 2, 0, 2]);
  return m;
}
