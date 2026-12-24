// The worlds. Each entry gives the shape of the land, the roads, the stages and what stands around; js/world.js does the rest.
// height(x, z): bare land. after(w, h, x, z, q): changes on top of the finished land and roads (q: nearest road within 47 m, or null).
// surf(road, i, h): road surface. natural(w, x, z, h): surface off the road. props(w, k): scenery, k is the kit from World.placeProps.
const ridged = (x, z, s, o = 0) => 1 - Math.abs(2 * noise(x / s + o, z / s + o * .7) - 1);
const box2 = (x, z) => Math.max(Math.abs(x), Math.abs(z));
// The worlds were drawn at 2.5 km across and later grown: G is how much. Road points and most places are still written in the old, small numbers.
const G = 1.42;
// Road points made bigger, with an extra bend in every long gap so that the longer road is not just a straighter one. still(x, z): leave it straight here.
function grow(pts, closed, wig = .13, still = () => false) {
  const P = pts.map(p => [p[0] * G, p[1] * G]), out = []; P.forEach((a, i) => { out.push(a); const b = P[i + 1] ?? (closed ? P[0] : null); if (!b) return; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; if (l < 190 || still(x, z)) return; const k = (i & 1 ? 1 : -1) * wig * (.7 + .6 * hash2(i, pts.length)); out.push([x - dz * k, z + dx * k]); }); return out;
}
// Landmarks: map.marks = [name, item, x, z (old numbers), { yaw, ... }, radius, height of what you can hit]. Each looks for a free, flat spot close by, and is ticked off when you find it.
const placesOf = m => m.marks.map(q => [q[0], ...(Object.hasOwn(q, 'at') ? q.at : [q[2] * G, q[3] * G]), (q[5] ?? 6) + 62]);
function landmarks(w, k) {
  for (const mark of w.map.marks) { const [, t, X, Z, o = {}, r = 6, h = 8] = mark; let best, bs = 1e9; if (o.wet) { let f = 1; while (f < 1.5 && w.terrain(X * G * f, Z * G * f) > -3) f += .005; best = [X * G * f, Z * G * f]; } else for (let i = 0; i < 160; i++) { const a = i * 2.4, d = 4.4 * Math.sqrt(i), x = X * G + Math.cos(a) * d, z = Z * G + Math.sin(a) * d; if (!k.free(x, z, r + 1.5) || w.terrain(x, z) < 2.4 || w.terrain(x, z) > w.map.height(x, z) + 7) continue; const s = d * .02 + w.slope(x, z) * 16; if (s < bs) { bs = s; best = [x, z]; } } if (!best) continue; const [x, z] = mark.at = best; k.item(t, x, z, o.yaw ?? k.R() * 6.28, { ...o, r: r + 2, ...(o.wet ? { y: -.4 } : {}) }); if (h) k.solid(x, z, o.core ?? r * .8, 'house', h); }
}
// Something built across a road: f is how far along it, posts on both sides.
function span(w, k, road, f, t, o = {}, post = .8) { const r = w.roads[road], i = Math.round(r.n * f), p = k.at(r, i, 0); k.item(t, p.x, p.z, p.yaw, { y: r.y[r.wrap(i)], w: r.half + 2, r: r.half + 3, ...o }); for (const e of [1, -1]) { const q = k.at(r, i, e * (r.half + 2.4)); k.solid(q.x, q.z, post, 'house', 9); } }
// Scatter trees on a jittered grid. chance(x, z, h) 0..1, kind(x, z, h, r) index into TREES in js/models.js.
function plant(w, k, { step = 9, chance, kind, size = 6.5, vary = 5, gap = 2.6, steep = .8, low = 3.4 }) {
  const E = w.half - 148; for (let x = -E; x < E; x += step) for (let z = -E; z < E; z += step) {
    const px = x + k.R() * step, pz = z + k.R() * step, r = k.R(), h = w.terrain(px, pz), s = size + k.R() * vary, t = k.R(); if (h < low || r > chance(px, pz, h)) continue;
    if (!k.free(px, pz, gap) || w.slope(px, pz) > steep || !k.clear(px, pz, 2)) continue; w.trees.push({ x: px, z: pz, y: h - .25, s, kind: kind(px, pz, h, t) }); k.solid(px, pz, .42, 'tree');
  }
}
function boulders(w, k, n, snowy = () => false, low = .5, where = () => true) {
  const E = w.half * 2 - 396; n *= (E / 2100) ** 2; for (let i = 0; i < n; i++) { const x = (k.R() - .5) * E, z = (k.R() - .5) * E, h = w.terrain(x, z), s = .5 + k.R() * k.R() * 2.6; if (h < low || !where(x, z) || !k.free(x, z, 3 + s) || !k.clear(x, z, s + 1)) continue; w.rocks.push({ x, z, y: h, s, yaw: k.R() * 6, snowy: snowy(h) }); if (s > .75) k.solid(x, z, s * .85, 'rock'); }
}
// Lamps or poles along a road.
const line = (w, k, r, every, off, t, o = {}, both = false) => { for (let i = 6; i < r.n - 6; i += every) for (const e of both ? [1, -1] : [(i / every | 0) % 2 ? 1 : -1]) { const p = k.at(r, i, e * (r.half + off)); if (k.free(p.x, p.z, off - .6) && k.clear(p.x, p.z, .6)) { const q = k.item(t, p.x, p.z, p.yaw + (e > 0 ? 0 : Math.PI), { ...o }); k.solid(p.x, p.z, .22, 'post', undefined, t === 'lamp' ? q : undefined); } } };
// n things of one kind at random free spots. where(x, z, h) filters.
function sprinkle(w, k, t, n, r, make = () => ({}), where = () => true, solid = r * .8) {
  const E = w.half * 2 - 396; n *= (E / 2100) ** 1.6; for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) { const x = (k.R() - .5) * E, z = (k.R() - .5) * E, h = w.terrain(x, z); if (h < 3 || !where(x, z, h) || !k.free(x, z, r + 2.5) || !k.clear(x, z, r) || w.slope(x, z) > .5) continue; const o = make(x, z, h); k.item(t, x, z, o.yaw ?? k.R() * 6.283, { ...o, r }); if (solid) k.solid(x, z, solid * (o.s ?? 1), solid > 1.6 ? 'house' : 'rock', o.h); i++; }
}
const SUNNY = [.5, .75, -.35], EVENING = [.88, .16, -.34], MOONLIT = [.3, .5, -.6];      // +x is west and +z north
const skies = (day, dusk, night, all = {}) => [
  { name: 'Day', tint: [1.06, 1.03, .96], fog: [.72, .80, .84], zenith: [.22, .46, .74], sun: SUNNY, sunCol: [.5, .46, .32], near: 120, far: 430, night: 0, lights: 0, cloud: 1, aurora: 0, ...all, ...day },
  { name: 'Sunset', tint: [1.12, .80, .66], fog: [.93, .60, .42], zenith: [.28, .24, .46], sun: EVENING, sunCol: [.6, .38, .16], near: 90, far: 400, night: .15, lights: .45, cloud: 1, aurora: 0, ...all, ...dusk },
  { name: 'Night', tint: [.25, .30, .46], fog: [.055, .075, .14], zenith: [.02, .03, .09], sun: MOONLIT, sunCol: [.45, .48, .5], near: 50, far: 330, night: 1, lights: 1, cloud: 1, aurora: 0, ...all, ...night },
];

// at: where on Earth (or the Moon) a world is, latitude, longitude and name. Its night sky is the real one there, js/stars.js.
const MAPS = [
  {
    id: 'island', at: [57.3, -6.2, 'Isle of Skye'], half: 1792, name: 'The Island', blurb: 'Harbour, forest, farms, snowy pass', sky: 0, skies: skies(), water: true, flyer: ['balloon', 4, 95, 0, 200, 700],
    height(x, z) {
      const r = Math.hypot(x, z) / G + (noise(x / 180 + 9, z / 180) - .5) * 110;
      const land = 1 - smooth(950, 1190, r);
      const north = smooth(120, 760, -z / G), ridge = 1 - Math.abs(2 * noise(x / 230 + 5, z / 230 + 3) - 1);
      const hills = fbm(x / 270, z / 270) * 46 + fbm(x / 60 + 40, z / 60) * 7;
      return (4 + hills + north * (48 + 74 * ridge)) * land - 14 * (1 - land);
    },
    roads: [
      { name: 'Island Loop', closed: true, half: 4.2, pts: grow([[0,820],[260,860],[520,780],[700,600],[860,420],[800,200],[880,-20],[780,-260],[600,-420],[520,-640],[260,-760],[60,-680],[-120,-800],[-380,-720],[-450,-620],[-550,-610],[-600,-490],[-710,-520],[-800,-440],[-790,-320],[-880,-210],[-780,-120],[-740,-20],[-840,60],[-770,150],[-860,250],[-740,330],[-770,440],[-640,480],[-600,600],[-480,560],[-440,680],[-400,760],[-180,740]], true) },
      { name: 'Hairpin Pass', half: 3.7, pts: grow([[60,-680],[130,-560],[-50,-500],[150,-400],[-30,-315],[130,-225],[30,-80],[-100,40],[-40,200],[100,320],[20,480],[-60,640],[0,820]]) },
      { name: 'Timber Track', half: 3.5, pts: grow([[-740,-20],[-600,-90],[-480,70],[-340,90],[-250,-40],[-100,40]]) },
      { name: 'Farm Lane', half: 3.7, pts: grow([[-100,40],[80,130],[220,30],[340,80],[430,190],[600,90],[690,210],[800,200]]) },
      { name: "Quarry Road", half: 3.7, pts: grow([[880,-20],[700,-120],[560,-60],[440,-150],[500,-260],[390,-350],[420,-470],[300,-560],[280,-650],[260,-760]]) },
      { name: "Orchard Lane", half: 3.6, pts: grow([[-60,640],[-180,560],[-160,430],[-290,350],[-400,430],[-520,360],[-640,300],[-740,330]]) },
    ],
    surf: (r, i, h) => h > 74 ? 'snow' : r.closed && (r.z[i] > 470 && r.x[i] > -610 || r.x[i] > 994 && r.z[i] > -85) ? 'tarmac' : 'gravel',
    natural(w, x, z, h) {
      const n = (noise(x / 24, z / 24) - .5) * 14;
      if (h < 2.6) return 'sand';
      if (h > 80 + n) return w.slope(x, z) > .95 ? 'rock' : 'snow';
      return w.slope(x, z) > .72 ? 'rock' : 'grass';
    },
    forest: (x, z) => smooth(.42, .6, fbm(x / 210 + 70, z / 210 + 20, 3) / .875 + (x < -213 ? .16 : 0) - (z > 355 && x > -284 ? .13 : 0)),
    marks: [
      ["The wind farm","turbine",520,120,{"n":1},4,30],
      ["Old turbine","turbine",400,300,{"n":2},4,30],
      ["Lakeside camp","camp",-380,240,{},6,0],
      ["The sawmill","sawmill",-560,-20,{},10,6],
      ["Stone circle","stones",-120,-140,{},10,0],
      ["Big digger","digger",560,-180,{},7,7],
      ["Shipwreck","wreck",300,960,{"wet":1,"yaw":0.6},14,0],
      ["Fishing fleet","boats",60,960,{"wet":1,"yaw":1.4},14,0],
      ["Summit cross","cross",-20,-420,{},3,8],
      ["The drive-in","drivein",620,440,{"yaw":2.4},14,12],
    ],
    get places() { return placesOf(this); },
    stages: [['Harbour Sprint', 0, [60, 835], [850, 120], 'Tarmac, fast and flowing'], ['Hairpin Pass', 1, 8, -10, 'Snow at the top, gravel below'], ['Timber Run', 0, [-600, -490], [-400, 760], 'Gravel through the big trees'], ['Island Grand', 0, [-40, 805], [-60, 798], 'The whole loop in one go'], ["Quarry Rattle",4,8,-10,"Up past the diggers, over the back"], ["Orchard Lane",5,8,-10,"Blind crests between the hedges"]],
    colour: (w, x, z, h) => h < .3 ? [32, 70, 98] : h > 80 ? [206, 212, 226] : w.forest(x, z) > .5 ? [52, 78, 50] : [98, 112, 62],
    props(w, k) {
      const R = k.R, loop = w.roads[0];
      for (let i = 0; i < loop.n; i += 3) { const x = loop.x[i], z = loop.z[i]; if (z > 1040 && x > 110 && x < 800) for (const s of [-1, 1]) if (R() < .72) k.house(loop, i, s, 3 + R() * 2.5, 'house'); }
      for (const r of w.roads) for (let i = 20; i < r.n - 20; i += 27) if (r.surf[i] !== 'snow' && w.forest(r.x[i], r.z[i]) < .5 && R() < .5) k.house(r, i, R() < .5 ? -1 : 1, 11 + R() * 10, R() < .55 ? 'barn' : 'house');
      landmarks(w, k); for (let x = -1640; x < 1640; x += 9) for (let z = -1640; z < 1640; z += 9) {
        const px = x + R() * 9, pz = z + R() * 9, f = w.forest(px, pz), pick = R(), kind = R();
        if (pick > .03 + f * .47) continue;
        const h = w.terrain(px, pz);
        if (h < 3.4 || !k.free(px, pz, 2.6) || w.slope(px, pz) > .8 || !k.clearHouse(px, pz, 3) || !k.clear(px, pz, 2)) continue;
        const snowy = h > 72 + kind * 14, s = 6.5 + R() * 5;
        w.trees.push({ x: px, z: pz, y: h - .25, s, kind: snowy ? 2 : f > .45 && kind < .8 || h > 45 ? 0 : px > 150 && kind < .55 ? 3 : 1 });
        k.solid(px, pz, .42, 'tree');
      }
      for (let i = 0; i < 3000; i++) {
        const x = (R() - .5) * 3180, z = (R() - .5) * 3180, h = w.terrain(x, z), s = .5 + R() * R() * 2.6;
        if (h < .5 || !k.free(x, z, 3 + s) || !k.clearHouse(x, z, 3)) continue;
        w.rocks.push({ x, z, y: h, s, yaw: R() * 6, snowy: h > 78 }); if (s > .75) k.solid(x, z, s * .85, 'rock');
      }
    },
    late(w, k) {
      w.light = { x: 667, z: 1320 };
      for (let z = 1640; z > 1000; z -= 4) if (w.terrain(w.light.x, z) > 3) { w.light.z = z - 6; break; }
      w.light.y = w.terrain(w.light.x, w.light.z); k.solid(w.light.x, w.light.z, 3.2, 'house');
    },
  },

  {
    id: 'tokyo', at: [35.68, 139.69, 'Tokyo'], half: 1792, name: 'Neon Tokyo', blurb: 'City streets and a mountain touge', sky: 2, water: true, backdrop: 'tokyo', flyer: ['blimp', 1, 110, 300, 200, 260], knock: 'cone',
    skies: skies({ fog: [.78, .80, .84] }, { fog: [.86, .56, .52], zenith: [.30, .22, .46] }, { tint: [.52, .46, .70], fog: [.17, .09, .24], zenith: [.03, .02, .10], near: 80, far: 400 }), motes: { n: 40, c: [255, 190, 214], fall: .9, s: .05, lit: true },
    height(x, z) {
      const sea = Math.max(smooth(800, 880, z / G), smooth(1090, 1200, box2(x, z) / G));
      const city = 8 + noise(x / 90, z / 90) * .8, m = smooth(-150, -520, z / G) * (14 + 105 * ridged(x, z, 300, 4) + 22 * fbm(x / 90, z / 90));
      return lerp(city + m, -12, sea);
    },
    roads: [
      { name: 'Bay Expressway', closed: true, half: 6.4, pts: grow([[0,700],[300,712],[600,690],[800,600],[870,400],[840,190],[700,70],[480,45],[250,90],[0,60],[-250,20],[-500,60],[-720,150],[-850,330],[-830,540],[-650,670],[-350,710]], true) },
      { name: 'Scramble Street', half: 5, pts: grow([[250,90],[252,170],[250,240],[222,272],[150,278],[70,278],[38,305],[32,380],[30,440],[0,470],[-80,474],[-165,474],[-196,505],[-200,570],[-196,640],[-180,706]], false, 0) },
      { name: 'Akagawa Pass', half: 3.9, pts: grow([[-500,60],[-520,-80],[-440,-180],[-560,-260],[-430,-340],[-570,-420],[-420,-500],[-520,-600],[-380,-700],[-200,-740],[-60,-680],[40,-560],[-60,-460],[80,-380],[-30,-280],[100,-200],[60,-80],[0,60]]) },
      { name: 'Ginza Avenue', half: 5, pts: grow([[480,45],[482,130],[486,200],[515,232],[590,240],[640,244],[668,275],[672,350],[670,420],[640,450],[560,456],[480,456],[450,488],[446,560],[446,630],[440,705]], false, 0) },
      { name: "Irohazaka", half: 4, pts: grow([[700,70],[760,-60],[640,-160],[800,-240],[660,-330],[820,-420],[680,-520],[520,-460],[400,-560],[300,-440],[420,-340],[300,-240],[380,-120],[250,90]]) },
      { name: "Akihabara Street", half: 5, pts: grow([[30,440],[120,440],[200,440],[225,465],[225,540],[250,570],[330,570],[446,560]], false, 0) },
    ],
    grade: .10, surf: () => 'tarmac', jumps: false,
    city: (x, z) => z > -270 && z < 1136 && Math.abs(x) < 1505,
    natural(w, x, z, h) { return h < 2 ? 'sand' : this.city(x, z) ? 'pavement' : w.slope(x, z) > .85 ? 'rock' : 'grass'; },
    forest: (x, z) => z < -284 ? smooth(.36, .56, fbm(x / 150 + 7, z / 150, 3) / .875) : 0,
    ground: { pavement: 'pave' }, tint: { pavement: [.92, .92, 1], grass: [.72, .92, .78] },
    marks: [
      ["The big wheel","ferris",-140,640,{"yaw":1.57},12,26],
      ["Container port","port",560,770,{"yaw":0},22,10],
      ["Giant robot","robot",330,350,{"yaw":0.8},7,22],
      ["Lantern shrine","shrine",-300,-440,{},8,8],
      ["Mountain tea house","cabin2",560,-300,{},7,8],
      ["Golden pavilion","pagoda",-60,-520,{},9,20],
      ["Sky monorail","monorail",-440,300,{"yaw":1.57,"L":180},5,0],
      ["Radio mast","mast",700,-640,{},4,40],
    ],
    get places() { return placesOf(this); },
    stages: [['Bay Blast', 0, [-600, 685], [840, 190], 'Flat out along the water'], ['Neon Streets', 1, 6, -8, 'Right angles between the towers'], ['Midnight Touge', 2, 8, -10, 'Over the mountain and back to town'], ['Expressway Lap', 0, [40, 702], [20, 701], 'One full lap of the city'], ["Irohazaka",4,8,-10,"Forty bends of someone else's mountain"], ["Electric Town",5,5,-6,"Short, bright and very square"]],
    colour(w, x, z, h) { return h < .3 ? [28, 38, 84] : this.city(x, z) ? [70, 66, 92] : h > 70 ? [44, 70, 66] : [50, 84, 66]; },
    props(w, k) {
      const R = k.R, tall = (x, z) => 13 + R() * 17 + 85 * R() ** 1.4 * Math.exp(-(((x - 170) / 430) ** 2 + ((z - 470) / 310) ** 2));
      const tower = (x, z, yaw, W, D, front) => { const h = Math.round(tall(x, z)); k.item('building', x, z, yaw, { w: W, d: D, h, r: Math.max(W, D) * .55, tex: R() * 3 | 0, tint: R(), sign: front ? R() : 0, big: front && R() < .16, seed: R() * 999 | 0 }); k.block(x, z, W / 2, D / 2, yaw, h + 4); };
      k.item('ttower', -85, 284, .4, { r: 34 }); k.block(-85, 284, 13, 13, .4, 90); landmarks(w, k);
      for (const r of [w.roads[1], w.roads[3], w.roads[5], w.roads[0], w.roads[2], w.roads[4]]) for (const e of [1, -1]) for (let i = 5; i < r.n - 5;) {
        const W = 11 + R() * 9, D = 12 + R() * 6, p = k.at(r, i + Math.round(W / 8), e * (r.half + 5.5 + D / 2)); i += Math.ceil((W + 1.5) / 4) + (r.id ? 0 : R() * 4 | 0);
        if (!this.city(p.x, p.z) || p.z > 1100 || !k.free(p.x, p.z, D * .5 + 2.5) || !k.clear(p.x, p.z, W * .52)) continue; tower(p.x, p.z, p.yaw + (e > 0 ? -Math.PI / 2 : Math.PI / 2), D && W, D, true);
      }
      for (let x = -1460; x < 1460; x += 46) for (let z = -240; z < 1090; z += 46) { const W = 22 + R() * 12, D = 22 + R() * 12; if (R() < .1 || !k.free(x, z, 19) || !k.clear(x, z, 19)) continue; tower(x, z, 0, W, D, R() < .3); }
      for (const r of [w.roads[1], w.roads[3], w.roads[5]]) { line(w, k, r, 9, 1.6, 'lamp', { c: [255, 226, 190] }, true); for (let i = 12; i < r.n - 8; i += 13) { const e = R() < .5 ? 1 : -1, p = k.at(r, i, e * (r.half + 3.4)); if (k.free(p.x, p.z, 2)) { k.item('vending', p.x, p.z, p.yaw + (e > 0 ? -1.571 : 1.571), { tint: R() }); k.solid(p.x, p.z, .6, 'post'); } } }
      line(w, k, w.roads[0], 12, 1.3, 'lamp', { c: [255, 180, 110], tall: 1 });
      const t = w.roads[2]; for (const i of [30, t.n >> 1, t.n - 60]) { const p = k.at(t, i, 0); k.item('torii', p.x, p.z, p.yaw, { w: t.half + 1.6 }); for (const e of [1, -1]) { const q = k.at(t, i, e * (t.half + 1.6)); k.solid(q.x, q.z, .4, 'post'); } }
      for (let i = 60, n = 0; i < t.n && n < 3; i += 9) { const p = k.at(t, i, (n & 1 ? -1 : 1) * 30); if (k.free(p.x, p.z, 11) && w.slope(p.x, p.z) < .5 && k.clear(p.x, p.z, 10)) { k.item('pagoda', p.x, p.z, p.yaw, { r: 10 }); k.block(p.x, p.z, 4.6, 4.6, p.yaw, 22); n++; i += 160; } }
      plant(w, k, { step: 9.5, chance: (x, z) => z < -284 ? .05 + .5 * w.forest(x, z) : .05, kind: (x, z, h, r) => h > 60 && r < .7 ? 0 : r < .62 ? 4 : z < -284 ? 0 : 4 }); boulders(w, k, 300, undefined, 14);
    },
  },

  {
    id: 'realm', at: [53.07, -4.08, 'Snowdonia, Wales'], half: 1792, name: 'Dragon Realm', blurb: 'Castles, enchanted woods, a dragon', sky: 0, water: true, backdrop: 'realm', flyer: ['dragon', 2, 62, 0, 0, 260], knock: 'barrel',
    skies: skies({ tint: [1.08, 1.05, .98], fog: [.76, .84, .90], zenith: [.20, .44, .80] }, { fog: [.96, .64, .56], zenith: [.36, .26, .56] }, { tint: [.30, .34, .54], fog: [.07, .10, .20] }), motes: { n: 46, c: [250, 240, 150], fall: -.25, s: .035, lit: true },
    height(x, z) {
      const r = Math.hypot(x, z) / G + (noise(x / 160 + 3, z / 160) - .5) * 100, land = 1 - smooth(970, 1190, r), crag = smooth(150, 420, x / G) * smooth(80, -160, z / G);
      const h = 9 + fbm(x / 250 + 11, z / 250) * 50 + fbm(x / 55, z / 55 + 9) * 6 + crag * (8 + 78 * ridged(x, z, 170, 2)), c = Math.hypot(x, z);
      return lerp(lerp(h, 60, 1 - smooth(105, 290, c)), -14, 1 - land);
    },
    roads: [
      { name: "King's Road", closed: true, half: 4.3, pts: grow([[0,760],[280,700],[520,740],[760,620],[820,380],[700,200],[780,-20],[720,-260],[520,-380],[420,-600],[180,-720],[-80,-640],[-300,-740],[-560,-640],[-700,-440],[-620,-220],[-780,-40],[-820,220],[-680,420],[-520,520],[-460,700],[-220,720]], true) },
      { name: 'Castle Climb', half: 4, pts: grow([[0,760],[40,620],[-90,520],[70,420],[-50,320],[0,220],[0,120],[0,0],[0,-120],[70,-240],[-70,-340],[60,-450],[-20,-550],[-80,-640]], false, .13, (x, z) => Math.abs(z) < 300) },
      { name: 'Enchanted Wood', half: 3.6, pts: grow([[-780,-40],[-640,20],[-520,-60],[-400,60],[-300,180],[-380,300],[-480,400],[-520,520]]) },
      { name: 'Dragon Pass', half: 3.7, pts: grow([[720,-260],[600,-180],[460,-220],[360,-100],[260,-180],[190,-310],[250,-430],[330,-520],[250,-620],[180,-720]]) },
      { name: "Wyrm Coast", half: 3.8, pts: grow([[820,380],[700,440],[560,380],[470,480],[560,590],[420,620],[340,540],[250,600],[280,700]]) },
      { name: "Witch Hollow", half: 3.6, pts: grow([[-300,-740],[-330,-610],[-220,-520],[-340,-430],[-480,-480],[-540,-360],[-420,-290],[-520,-180],[-620,-220]]) },
    ],
    surf: (r, i) => r.id === 1 ? 'cobble' : r.id === 0 && r.z[i] > 795 ? 'cobble' : 'gravel',
    natural: (w, x, z, h) => h < 2.6 ? 'sand' : w.slope(x, z) > .78 ? 'rock' : 'grass',
    forest: (x, z) => x < -340 && z > -370 && z < 680 ? .95 : Math.hypot(x, z) < 200 ? 0 : smooth(.44, .6, fbm(x / 200 + 31, z / 200 + 5, 3) / .875) * (x > 284 && z < 85 ? .25 : 1),
    tint: { rock: [.82, .84, .98] },
    marks: [
      ["The world tree","bigtree",-540,180,{},7,30],
      ["Dragon hoard","hoard",600,-60,{},6,3],
      ["Giant's bones","ribs",560,470,{"w":7,"big":1},6,0],
      ["Witch's hut","hut",-420,-400,{},5,8],
      ["Tournament field","joust",200,560,{},16,0],
      ["The old gods","stones",-120,430,{},10,0],
      ["The sword in the stone","sword",360,-20,{},4,5],
      ["Market square","market",-120,640,{},10,0],
      ["Fallen watchtower","ruin",620,300,{},7,9],
    ],
    get places() { return placesOf(this); },
    stages: [['Storm the Castle', 1, 8, -10, 'Cobbles up, through both gates, and down'], ['Enchanted Wood', 2, 6, -8, 'Mind the mushrooms'], ['Dragon Pass', 3, 6, -8, 'Black rock and jumps'], ["King's Tour", 0, [40, 755], [-30, 752], 'All the way round the realm'], ["Wyrm Coast",4,8,-10,"Watch the sky as well as the road"], ["Witch Hollow",5,8,-10,"Narrow, crooked and probably cursed"]],
    colour: (w, x, z, h) => h < .3 ? [40, 92, 130] : Math.hypot(x, z) < 90 ? [190, 186, 176] : x > 370 && z < 57 && h > 48 ? [96, 92, 112] : w.forest(x, z) > .5 ? [44, 92, 62] : [110, 146, 70],
    props(w, k) {
      const R = k.R, S = 78, y = w.terrain(40, 0), wall = (x, z, L, yaw) => { k.item('cwall', x, z, yaw, { L, y, r: 2 }); k.block(x, z, 1.6, L / 2, yaw, 12); };
      const turret = (x, z, r, h, c = 0) => { k.item('ctower', x, z, 0, { s: r, h, y, c, r: r + 1 }); k.solid(x, z, r, 'house', h + 6); };
      for (const e of [1, -1]) { wall(e * S, 0, 2 * S, 0); for (const f of [1, -1]) { wall(f * (S + 12) / 2, e * S, S - 12, Math.PI / 2); turret(f * S, e * S, 6, 20); turret(f * 12, e * S, 4.2, 17, 1); } k.item('gatehouse', 0, e * S, 0, { y, r: 3 }); }
      k.item('keep', 42, 8, 0, { y, r: 26 }); k.block(42, 8, 17, 21, 0, 40); for (const [x, z, r, h] of [[25, -13, 5, 40], [59, -13, 5, 40], [25, 29, 5, 46], [59, 29, 6.5, 62]]) turret(x, z, r, h, 1);
      for (const [x, z] of [[-30, 34], [-52, 10], [-34, -26], [-54, -40], [-56, 48]]) { k.item('cottage', x, z, R() * .4 + 1.5, { w: 8, d: 10, y, tint: R(), r: 6 }); k.block(x, z, 4, 5, 1.6, 7); }
      for (const r of w.roads) for (let i = 14; i < r.n - 14; i += 11) if (Math.hypot(r.x[i], r.z[i]) > 150 && w.forest(r.x[i], r.z[i]) < .5 && R() < (r.id === 0 && r.z[i] > 740 ? .8 : .2)) { const e = R() < .5 ? 1 : -1, p = k.at(r, i, e * (r.half + 8 + R() * 5)); if (k.free(p.x, p.z, 6) && k.clear(p.x, p.z, 7) && w.slope(p.x, p.z) < .4) { k.item('cottage', p.x, p.z, p.yaw, { w: 7 + R() * 2, d: 8 + R() * 3, tint: R(), r: 6 }); k.block(p.x, p.z, 4.2, 5, p.yaw, 7); } }
      sprinkle(w, k, 'mill', 6, 5, () => ({}), (x, z, h) => h < 45 && w.forest(x, z) < .3 && z > 100, 3.4); sprinkle(w, k, 'wizard', 3, 7, () => ({ h: 34 }), (x, z) => Math.hypot(x, z) > 300, 4);
      sprinkle(w, k, 'stones', 4, 11, () => ({}), (x, z) => w.forest(x, z) < .3 && Math.hypot(x, z) > 260, 0);
      const wood = (x, z) => x < -312 && z > -398 && z < 710; landmarks(w, k); span(w, k, 3, .45, 'ribs', {}, .9); span(w, k, 3, .8, 'ribs', {}, .9); for (const f of [.13, .56]) span(w, k, 0, f, 'aqueduct', { L: 5 }, 1.6); sprinkle(w, k, 'shroom', 190, 2.2, () => ({ s: .7 + R() * 1.7, tint: R() }), wood, .5); sprinkle(w, k, 'crystal', 60, 2, () => ({ s: .7 + R() * 1.4, tint: R() }), (x, z, h) => wood(x, z) || x > 284 && z < 0, .9);
      for (const r of [w.roads[2]]) for (let i = 8; i < r.n - 8; i += 7) { const e = i & 1 ? 1 : -1, p = k.at(r, i, e * (r.half + 3 + R() * 3)); if (k.free(p.x, p.z, 1.8) && k.clear(p.x, p.z, 1.5)) { const s = .6 + R() * 1.2; k.item(R() < .7 ? 'shroom' : 'crystal', p.x, p.z, R() * 6, { s, tint: R(), r: 1.5 }); k.solid(p.x, p.z, .5 * s, 'rock'); } }
      for (let i = 0; i < 12; i++) { const a = i * .698 + .3, d = 430 + (i % 3) * 250, x = Math.cos(a) * d, z = Math.sin(a) * d; k.item('floater', x, z, a, { y: Math.max(w.terrain(x, z), 20) + 42 + i % 4 * 9, s: 9 + i % 3 * 5, r: 0 }); }
      plant(w, k, { chance: (x, z) => .025 + .42 * w.forest(x, z), kind: (x, z, h, r) => x < -312 && z > -398 && z < 710 ? r < .5 ? 0 : r < .75 ? 5 : 1 : x > 312 && z < 28 ? 7 : r < .5 ? 1 : r < .8 ? 0 : 3 }); boulders(w, k, 900);
    },
  },

  {
    id: 'canyon', at: [36.98, -110.1, 'Monument Valley'], half: 1792, name: 'Canyon Country', blurb: 'Buttes, switchbacks, a slot canyon', sky: 1, backdrop: 'canyon', flyer: ['balloon', 8, 75, 0, 100, 760], knock: 'tumble',
    skies: skies({ tint: [1.10, 1.02, .92], fog: [.86, .80, .74], zenith: [.18, .42, .74], near: 170, far: 470 }, { tint: [1.18, .80, .60], fog: [.97, .60, .36], zenith: [.30, .24, .50], near: 130, far: 450 }, { tint: [.30, .30, .46], fog: [.09, .07, .14] }, { cloud: .6 }),
    height(x, z) {
      const c = 1 - smooth(170, 330, Math.abs(x / G + 310)), rim = smooth(-370 + (noise(x / 70, 3) - .5) * 50, lerp(-410, -760, c), z / G + (noise(x / 40, z / 40) - .5) * 10 * (1 - c));
      return 20 + fbm(x / 300 + 3, z / 300) * 20 + fbm(x / 60, z / 60) * 4 + rim * (72 + 8 * noise(x / 90, z / 90)) + smooth(1440, 1660, box2(x, z)) * 105;
    },
    prepare(w) {
      const R = rng(66), all = [[610, 480, 40, 105], [150, 640, 26, 92], [-560, 420, 46, 112], [-330, 180, 34, 96], [330, 20, 40, 88], [-620, 20, 28, 100]]; w.buttes = [];
      for (let k = 0; k < 900 && w.buttes.length < 62; k++) { const [x, z, r, H] = all[k]?.map((v, i) => i < 2 ? v * G : v * 1.15) ?? [(R() - .5) * 2840, R() * 1780 - 450, 9 + R() * R() * 44, 34 + R() * 70]; if (w.roads.every(q => !w.nearRoad(q, x, z, r + 44)) && w.buttes.every(b => Math.hypot(b.x - x, b.z - z) > b.r + r + 50)) w.buttes.push({ x, z, r, H }); }
    },
    after(w, h, x, z, q) {
      const mask = q ? smooth(q.road.half + 7, q.road.half + 26, q.dist) : 1;
      for (const b of w.buttes) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > (b.r + 80) ** 2) continue; const d = Math.hypot(dx, dz) + (noise(x / 11, z / 11) - .5) * 15; h += mask * (30 * (1 - smooth(b.r - 4, b.r + 62, d)) + b.H * (1 - smooth(b.r - 5, b.r + 3, d))); }
      if (q?.road.id === 2) { const t = q.i / q.road.n, d = q.dist + (noise(x / 13, z / 13) - .5) * 5; h += 40 * smooth(q.road.half + 6, q.road.half + 13, d) * (1 - smooth(31, 45, d)) * smooth(.06, .16, t) * (1 - smooth(.84, .94, t)); }
      return h;
    },
    roads: [
      { name: 'Highway 89', closed: true, half: 4.7, pts: grow([[0,780],[350,800],[680,720],[860,480],[820,160],[640,-60],[600,-260],[380,-300],[100,-270],[-160,-300],[-440,-250],[-700,-290],[-880,-120],[-820,200],[-900,460],[-700,680],[-360,740]], true) },
      { name: 'Moqui Switchbacks', half: 3.9, pts: grow([[-440,-250],[-400,-350],[-210,-410],[-225,-475],[-400,-490],[-420,-555],[-215,-585],[-230,-655],[-410,-675],[-430,-760],[-250,-860],[0,-880],[240,-820],[460,-760],[590,-620],[670,-440],[600,-260]]) },
      { name: 'Slot Canyon', half: 3.7, pts: grow([[0,780],[-40,640],[80,540],[20,420],[-90,340],[-20,230],[100,180],[60,60],[-60,-20],[40,-130],[100,-270]]) },
      { name: 'Arches Trail', half: 3.7, pts: grow([[820,160],[690,200],[660,330],[500,300],[390,410],[450,540],[340,660],[350,800]]) },
      { name: "Monument Track", half: 3.8, pts: grow([[-820,200],[-690,240],[-600,130],[-470,170],[-420,300],[-540,400],[-470,520],[-330,480],[-260,600],[-360,740]]) },
      { name: "Dry Wash", half: 3.8, pts: grow([[640,-60],[520,-20],[420,60],[300,60],[380,180],[260,260],[330,350],[390,410]]) },
    ],
    surf: r => r.closed ? 'tarmac' : 'dirt',
    natural: (w, x, z, h) => w.slope(x, z) > .75 ? 'rock' : 'redsand', ground: { redsand: 'redsand', rock: 'strata' }, strata: true, roadLook: { tarmac: 'tarmac', dirt: 'reddirt' }, shoulder: 'redsand',
    forest: () => 0,
    marks: [
      ["Dinosaur Joe","dino",300,840,{"yaw":2.6},6,9],
      ["Wigwam motel","wigwams",-540,790,{},14,8],
      ["Silver mine","headframe",-300,-330,{},7,16],
      ["Crash site","saucer",-640,300,{},8,4],
      ["Old steam engine","loco",480,150,{},8,5],
      ["Ghost town","ghost",180,430,{},16,0],
      ["The rim lookout","camp",100,-820,{},5,0],
      ["World's largest boot","boot",900,300,{},5,8],
      ["Balancing rock","balance",-180,520,{},5,10],
    ],
    get places() { return placesOf(this); },
    stages: [['Highway Run', 0, [-360, 742], [820, 160], 'Long straights between the buttes'], ['Moqui Dugway', 1, 8, -10, 'Switchbacks up the cliff, then the rim'], ['Slot Canyon', 2, 6, -8, 'Walls on both sides'], ['Arches Trail', 3, 6, -8, 'Drive through the arches'], ["Monument Track",4,8,-10,"In and out of the great buttes"], ["Dry Wash",5,8,-10,"Sand, crests and a natural arch"], ["Four Corners Lap",0,[40,782],[-40,778],"The whole highway in one go"]],
    colour: (w, x, z, h) => w.slope(x, z) > .75 ? [126, 58, 40] : h > 85 ? [196, 118, 80] : [186, 104, 66],
    props(w, k) {
      const R = k.R, a = w.roads[3], hw = w.roads[0]; landmarks(w, k); span(w, k, 5, .5, 'arch', { w: 7.8, h: 17 }, 2.4); span(w, k, 4, .35, 'arch', { w: 7.8, h: 19 }, 2.4);
      for (const f of [.2, .42, .63, .84]) { const i = Math.round(a.n * f), p = k.at(a, i, 0); k.item('arch', p.x, p.z, p.yaw, { w: a.half + 4.2, h: 13 + f * 7, r: 11 }); for (const e of [1, -1]) { const q = k.at(a, i, e * (a.half + 4.2 + 2.6)); k.solid(q.x, q.z, 2.4, 'house', 12); } }
      sprinkle(w, k, 'arch', 7, 12, () => ({ w: 6 + R() * 4, h: 12 + R() * 9 }), (x, z) => z > -426, 0); sprinkle(w, k, 'hoodoo', 90, 3, () => ({ s: .7 + R() * 1.1, tint: R() }), undefined, 1.5);
      for (const [f, e] of [[.02, 1], [.3, -1], [.62, 1]]) { const i = Math.round(hw.n * f), p = k.at(hw, i, e * (hw.half + 13)), q = k.at(hw, i + 7, e * (hw.half + 12)); if (k.free(p.x, p.z, 7)) { k.item('diner', p.x, p.z, p.yaw + (e > 0 ? -1.571 : 1.571), { r: 11 }); k.block(p.x, p.z, 3.6, 8, p.yaw, 5); k.item('pumps', q.x, q.z, q.yaw, { r: 5 }); k.solid(q.x, q.z, 1.2, 'post'); k.item('watertower', ...Object.values(k.at(hw, i - 8, e * (hw.half + 18))).slice(0, 2), 0, { r: 4 }); } }
      for (let i = 0; i < hw.n; i += 10) { const p = k.at(hw, i, -(hw.half + 7)); if (k.free(p.x, p.z, 4)) { k.item('pole', p.x, p.z, p.yaw, { span: 40 }); k.solid(p.x, p.z, .25, 'post'); } }
      for (let i = 40; i < hw.n; i += 95) { const e = i % 2 ? 1 : -1, p = k.at(hw, i, e * (hw.half + 11)); if (k.free(p.x, p.z, 6) && k.clear(p.x, p.z, 6)) { k.item('billboard', p.x, p.z, p.yaw, { tint: R(), r: 5 }); k.block(p.x, p.z, 4.5, .4, p.yaw, 8); } }
      plant(w, k, { step: 16, chance: (x, z, h) => .2, kind: (x, z, h, r) => r < .62 ? 6 : 8, size: 1.7, vary: 3.2, steep: .5 }); boulders(w, k, 1500, () => 'red');
    },
  },

  {
    id: 'egypt', at: [29.98, 31.13, 'Giza'], half: 1792, name: "Pharaoh's Sands", blurb: 'Pyramids, temples, a sea of dunes', calm: 11, sky: 0, water: true, backdrop: 'dunes', flyer: ['balloon', 5, 95, 60, 60, 520], knock: 'barrel',
    skies: skies({ tint: [1.14, 1.05, .90], fog: [.93, .86, .70], zenith: [.30, .54, .80], near: 130, far: 440 }, { tint: [1.20, .82, .58], fog: [.98, .66, .36] }, { tint: [.30, .33, .52], fog: [.08, .09, .18] }, { cloud: .25 }), motes: { n: 40, c: [236, 206, 150], fall: .1, wind: 5, s: .03 },
    pyramids: [[128, 185, 128], [483, -85, 90], [-178, -99, 60], [625, 85, 32], [646, 0, 24], [-1080, -900, 46]],
    height(x, z) { const dune = ridged(x + 40 * noise(x / 90, z / 90), z * .55, 150, 6) ** 1.6, nile = smooth(70, 30, Math.abs(x + 1390 + 50 * Math.sin(z / 190))); return lerp(8 + dune * 22 + fbm(x / 280, z / 280) * 18, -7, nile) + smooth(1450, 1660, Math.max(x, Math.abs(z))) * 55; },
    after(w, h, x, z, q) { for (const [a, b, s] of this.pyramids) { const d = box2(x - a, z - b); if (d < s + 30) h = lerp(h, 16, 1 - smooth(s, s + 30, d)); if (d < s) h = 16 + (s - d) * 1.12; } return h; },
    roads: [
      { name: 'Desert Highway', closed: true, half: 4.4, pts: grow([[0,760],[300,700],[560,760],[820,620],[860,340],[720,100],[800,-160],[640,-400],[380,-520],[120,-460],[-140,-560],[-420,-500],[-640,-600],[-780,-380],[-680,-120],[-760,140],[-640,380],[-700,600],[-440,740],[-200,700]], true) },
      { name: 'Valley of the Kings', half: 3.9, pts: grow([[0,760],[-60,620],[60,500],[-20,390],[-150,310],[-190,170],[-250,40],[-240,-110],[-110,-200],[60,-180],[190,-130],[220,-260],[90,-340],[120,-460]]) },
      { name: 'Dune Sea', half: 3.8, pts: grow([[720,100],[610,60],[560,-60],[630,-190],[490,-260],[480,-390],[380,-520]]) },
      { name: 'Oasis Run', half: 3.7, pts: grow([[-760,140],[-620,160],[-500,60],[-420,180],[-480,320],[-340,400],[-300,540],[-380,640],[-440,740]]) },
      { name: "Temple Road", half: 3.8, pts: grow([[-680,-120],[-560,-160],[-480,-280],[-580,-380],[-450,-410],[-360,-360],[-300,-270],[-380,-180],[-330,-60],[-250,40]]) },
      { name: "Caravan Trail", half: 3.8, pts: grow([[860,340],[720,380],[620,300],[500,380],[560,500],[440,560],[340,460],[220,560],[300,700]]) },
    ],
    surf: r => r.closed ? 'tarmac' : 'piste', natural: (w, x, z, h) => this_pyr(x, z) ? 'rock' : 'dune', ground: { dune: 'dune', rock: 'blocks' }, strata: true, roadLook: { tarmac: 'tarmac', piste: 'piste' }, shoulder: 'dune', forest: () => 0,
    marks: [
      ["The colossi","colossus",-420,-320,{"yaw":0.8},8,14],
      ["The dig","dig",300,330,{},9,0],
      ["Bones in the sand","ribs",640,440,{"w":6,"big":1},6,0],
      ["Nile landing","boats",-985,150,{"wet":1,"yaw":0},12,0],
      ["Bazaar","market",-420,620,{},10,0],
      ["Lost aeroplane","plane",560,-250,{},8,3],
      ["Oasis pool","oasis",-520,250,{},10,0],
      ["Broken obelisk","obelisk",30,-300,{},3,12],
    ],
    get places() { return placesOf(this); },
    stages: [['Tomb Raid', 1, 8, -10, 'Round the pyramids'], ['Dune Sea', 2, 6, -8, 'Short, sandy, airborne'], ['Oasis Run', 3, 6, -8, 'Palms, mud houses and tight bends'], ['Desert Highway', 0, [40, 752], [-40, 748], 'One long hot lap'], ["Temple Road",4,8,-10,"Under the pylons at full tilt"], ["Caravan Trail",5,8,-10,"Dunes, camels, more dunes"]],
    colour: (w, x, z, h) => h < .3 ? [44, 104, 128] : this_pyr(x, z) ? [232, 196, 120] : [212 - h, 172 - h * .8, 104],
    props(w, k) {
      const R = k.R, v = w.roads[1], o = w.roads[3], hw = w.roads[0];
      k.item('sphinx', -57, 395, 2.6, { r: 16 }); k.block(-57, 395, 4.5, 14, 2.6, 16); landmarks(w, k); for (const f of [.3, .7]) span(w, k, 4, f, 'pylon', {}, 2);
      for (const f of [.12, .5, .9]) { const i = Math.round(v.n * f), p = k.at(v, i, 0); k.item('pylon', p.x, p.z, p.yaw, { w: v.half + 2, r: 0 }); for (const e of [1, -1]) { const q = k.at(v, i, e * (v.half + 6)); k.block(q.x, q.z, 4, 1.8, p.yaw, 15); } for (let j = 5; j < 24; j += 4) for (const e of [1, -1]) { const q = k.at(v, i + j, e * (v.half + 3.4)); if (k.free(q.x, q.z, 2)) { k.item(j > 20 ? 'obelisk' : 'column', q.x, q.z, q.yaw, { h: 7 + (j % 3), r: 1.4 }); k.solid(q.x, q.z, .95, 'rock', 9); } } }
      for (const r of [o, hw]) for (let i = 12; i < r.n - 12; i += r === o ? 5 : 23) if (R() < .6) { const e = R() < .5 ? 1 : -1, p = k.at(r, i, e * (r.half + 7 + R() * 9)); if (k.free(p.x, p.z, 5.5) && k.clear(p.x, p.z, 6) && w.slope(p.x, p.z) < .4) { const W = 6 + R() * 4, D = 6 + R() * 4, h = 3.4 + (R() * 2 | 0) * 2.6; k.item('mudhouse', p.x, p.z, p.yaw, { w: W, d: D, h, tint: R(), r: 6 }); k.block(p.x, p.z, W / 2, D / 2, p.yaw, h + 1); } }
      sprinkle(w, k, 'camel', 34, 2, () => ({ s: 1 }), undefined, .7); sprinkle(w, k, 'column', 26, 2, () => ({ h: 2 + R() * 6 }), undefined, .9); sprinkle(w, k, 'tent', 16, 4, () => ({ tint: R() }), undefined, 2);
      plant(w, k, { step: 14, chance: (x, z) => x < -1290 ? .55 : x < -370 && z > 0 ? .3 * smooth(.45, .6, noise(x / 60, z / 60)) + .03 : .02, kind: () => 9, size: 6, vary: 4, steep: .5 }); boulders(w, k, 260, () => 'red', 6);
    },
  },

  {
    id: 'frozen', at: [68.9, 27.9, 'Inari, Lapland'], half: 1792, name: 'Frozen North', blurb: 'Northern lights and a road on ice', sky: 2, backdrop: 'peaks', flyer: ['sleigh', 1, 70, 0, 150, 330], knock: 'snowman',
    skies: skies({ tint: [1.0, 1.04, 1.10], fog: [.84, .90, .95], zenith: [.34, .56, .80] }, { tint: [1.02, .80, .86], fog: [.94, .68, .66], zenith: [.30, .30, .58] }, { tint: [.36, .46, .60], fog: [.07, .13, .20], zenith: [.01, .04, .10], near: 70, far: 370, aurora: 1, cloud: .15 }), motes: { n: 110, c: [250, 252, 255], fall: 1.5, s: .035 },
    lake: (x, z) => Math.hypot(x / G, z / G - 150) + (noise(x / 70, z / 70) - .5) * 60,
    height(x, z) { const h = 13 + fbm(x / 240 + 20, z / 240) * 36 + fbm(x / 55, z / 55) * 5 + smooth(-150, -650, z / G) * (20 + 72 * ridged(x, z, 240, 8)) + smooth(1450, 1660, box2(x, z)) * 95; return lerp(5.5, h, smooth(290, 440, this.lake(x, z))); },
    roads: [
      { name: 'Aurora Loop', closed: true, half: 4.2, pts: grow([[0,760],[320,720],[600,780],[820,560],[760,300],[860,60],[720,-180],[760,-420],[540,-560],[300,-480],[80,-620],[-180,-560],[-420,-660],[-660,-500],[-640,-240],[-820,-40],[-740,220],[-840,460],[-620,640],[-320,700]], true) },
      { name: 'Ice Lake', half: 5, pts: grow([[0,760],[40,600],[-60,440],[60,300],[180,180],[60,60],[-100,120],[-220,20],[-300,-120],[-440,-100],[-640,-240]]) },
      { name: 'Fell Climb', half: 3.8, pts: grow([[860,60],[690,40],[560,-80],[440,-20],[360,-140],[460,-260],[340,-340],[180,-280],[60,-380],[140,-480],[80,-620]]) },
      { name: "Reindeer Run", half: 3.8, pts: grow([[760,300],[620,340],[560,460],[660,560],[520,640],[400,560],[300,610],[320,720]]) },
      { name: "Glacier Pass", half: 3.8, pts: grow([[-180,-560],[-210,-440],[-350,-410],[-310,-300],[-450,-270],[-440,-100]]) },
    ],
    surf: (r, i, h) => MAPS.find(m => m.id === 'frozen').lake(r.x[i], r.z[i]) < 300 ? 'ice' : 'snow',
    natural(w, x, z, h) { return this.lake(x, z) < 296 && h < 7 ? 'ice' : w.slope(x, z) > .85 ? 'rock' : 'snow'; }, ground: { ice: 'ice' }, roadLook: { ice: 'iceroad' },
    forest: (x, z) => smooth(.4, .56, fbm(x / 190 + 13, z / 190 + 40, 3) / .875),
    marks: [
      ["The ice palace","icecastle",180,-140,{},14,20],
      ["Longship","longship",-160,250,{},8,4],
      ["Ice fishing village","fishing",90,60,{},14,0],
      ["The great stag","stag",460,520,{},4,8],
      ["Weather station","station",-300,-500,{},8,6],
      ["Snow giants","giants",-560,400,{},9,8],
      ["Santa's workshop","workshop",420,760,{},10,8],
      ["Hot springs","oasis",560,120,{},10,0],
    ],
    get places() { return placesOf(this); },
    stages: [['Lake Crossing', 1, 8, -10, 'Brake early. Earlier than that'], ['Fell Climb', 2, 8, -10, 'Up through the snow pines'], ['Aurora Loop', 0, [40, 755], [-40, 755], 'The long way round'], ["Reindeer Run",3,8,-10,"Through the village woods"], ["Glacier Pass",4,8,-10,"Down through the whale bones to the ice"]],
    colour(w, x, z, h) { return this.lake(x, z) < 296 ? [150, 196, 216] : w.slope(x, z) > .85 ? [96, 104, 122] : w.forest(x, z) > .5 ? [120, 146, 150] : [218, 226, 238]; },
    props(w, k) {
      const R = k.R; landmarks(w, k); for (const f of [.2, .5, .8]) span(w, k, 4, f, 'ribs', { ice: 1 }, .9); for (const r of w.roads) for (let i = 12; i < r.n - 12; i += 8) { const v = r.id === 0 && r.z[i] > 880; if (R() < (v ? .7 : .07)) { const e = R() < .5 ? 1 : -1, p = k.at(r, i, e * (r.half + 8 + R() * 6)); if (k.free(p.x, p.z, 6) && k.clear(p.x, p.z, 7) && w.slope(p.x, p.z) < .4 && this.lake(p.x, p.z) > 330) { k.item('cabin', p.x, p.z, p.yaw + (e > 0 ? -1.571 : 1.571), { w: 7 + R() * 2, d: 7, tint: R(), r: 6 }); k.block(p.x, p.z, 3.8, 4, p.yaw, 6); } } }
      sprinkle(w, k, 'igloo', 14, 4, () => ({}), (x, z) => this.lake(x, z) > 180 && this.lake(x, z) < 380, 2.6); sprinkle(w, k, 'spike', 90, 2.4, () => ({ s: .7 + R() * 1.8, tint: R() }), (x, z) => this.lake(x, z) < 420 || z < -426, 1.1); sprinkle(w, k, 'xmas', 12, 3, () => ({ s: 1 }), (x, z) => z > 640 || this.lake(x, z) > 300 && Math.abs(x) < 710, 1.2);
      line(w, k, w.roads[0], 26, 1.6, 'lamp', { c: [255, 206, 140] });
      plant(w, k, { chance: (x, z) => this.lake(x, z) < 320 ? 0 : .02 + .42 * w.forest(x, z), kind: () => 2 }); boulders(w, k, 600, () => true);
    },
  },

  {
    id: 'moon', at: [.674, 23.473, 'Tranquility Base'], lunar: true, half: 1792, name: 'Moon Base', blurb: 'A third of the gravity, big jumps', sky: 0, gravity: 3.4, backdrop: 'moon', flyer: ['ufo', 4, 45, 0, 0, 620], knock: 'canister', fans: false, hop: .55, grade: .07, calm: 12,
    skies: skies({ tint: [1.06, 1.06, 1.08], fog: [.05, .05, .07], zenith: [.0, .0, .01], sunCol: [.9, .9, .85], near: 260, far: 470, night: 1 }, { name: 'Low sun', tint: [.86, .80, .74], fog: [.05, .045, .06], zenith: [0, 0, .01], sunCol: [.9, .8, .6], near: 220, far: 450, night: 1, lights: .45 }, { name: 'Dark side', tint: [.24, .28, .40], fog: [.015, .02, .04], zenith: [0, 0, .01], sunCol: [.1, .1, .12] }, { cloud: 0 }),
    craters: (() => { const R = rng(1969); return Array.from({ length: 300 }, () => { const r = 9 + R() ** 3 * 105; return [(R() - .5) * 3300, (R() - .5) * 3300, r, r * (.16 + R() * .1)]; }); })(),
    height(x, z) { let h = 24 + fbm(x / 260 + 9, z / 260) * 22 + fbm(x / 40, z / 40) * 2.4; for (const [a, b, r, d] of this.craters) { const dx = x - a, dz = z - b, q = dx * dx + dz * dz; if (q > r * r * 3) continue; const t = Math.sqrt(q) / r; h += t < 1 ? d * (t * t * 1.35 - 1) : d * .35 * (1 - smooth(1, 1.7, t)); } return Math.max(5, h) + smooth(1450, 1660, box2(x, z)) * 80; },
    roads: [
      { name: 'Perimeter Road', closed: true, half: 5, pts: grow([[0,740],[280,780],[540,640],[780,660],[880,400],[740,180],[840,-80],[700,-320],[760,-580],[500,-720],[240,-600],[0,-700],[-260,-620],[-520,-740],[-760,-560],[-700,-300],[-860,-80],[-760,180],[-840,440],[-600,620],[-300,660]], true) },
      { name: 'Crater Run', half: 4.6, pts: grow([[0,740],[0,600],[120,480],[20,340],[-120,260],[-60,110],[100,40],[180,-100],[40,-200],[-60,-330],[40,-460],[0,-700]]) },
      { name: 'Tranquility', half: 4.6, pts: grow([[-760,180],[-620,100],[-480,170],[-380,30],[-250,20],[-160,110],[-60,110]]) },
      { name: "Far Side", half: 4.6, pts: grow([[840,-80],[700,-40],[620,-160],[480,-120],[420,-260],[540,-360],[440,-480],[300,-440],[240,-600]]) },
      { name: "Mare Run", half: 4.6, pts: grow([[540,640],[460,520],[560,400],[430,320],[300,400],[240,280],[360,190],[500,230],[620,150],[740,180]]) },
    ],
    surf: () => 'regolith', natural: (w, x, z) => w.slope(x, z) > .9 ? 'rock' : 'moondust', ground: { moondust: 'moon', rock: 'moon' }, tint: { rock: [.7, .7, .74] }, roadLook: { regolith: 'moonroad' }, shoulder: 'moon', forest: () => 0,
    marks: [
      ["First landing","lander",-200,300,{},5,6],
      ["The monolith","monolith",430,-380,{},2,9],
      ["Crashed freighter","freighter",-560,300,{},14,6],
      ["Lost rover","rover",300,260,{},3,2],
      ["Alien ribs","ribs",-420,-300,{"w":8,"big":1,"ice":1},7,0],
      ["Golf on the Moon","golf",120,-560,{},6,0],
      ["Crystal garden","garden",560,-520,{},10,0],
      ["Listening post","dish",-760,-160,{},6,7],
    ],
    get places() { return placesOf(this); },
    stages: [['Crater Run', 1, 8, -10, 'Big air over small craters'], ['Tranquility Dash', 2, 6, -8, 'One small stage for man'], ['Perimeter Patrol', 0, [40, 742], [-40, 738], 'Once around the base'], ["Far Side",3,8,-10,"Thread the glowing rings"], ["Mare Run",4,8,-10,"Dust, domes and long floaty crests"]],
    colour: (w, x, z, h) => { const v = 92 + h * 1.5 + (w.terrain(x - 6, z) - h) * 7; return [v, v, v + 5]; },
    props(w, k) {
      const R = k.R, r = w.roads[0]; landmarks(w, k); for (const f of [.2, .4, .6, .8]) span(w, k, 3, f, 'hoop', { tint: f }, .7); for (const [n, x, z] of [[0, 120, 640], [1, 210, 610], [2, 160, 560], [3, 250, 680], [4, -330, 500], [5, 560, 200], [6, -520, -420]].map(([n, x, z]) => [n, x * G, z * G])) if (k.free(x, z, 14)) { k.item('dome', x, z, n, { s: 9 + n % 3 * 3, r: 14 }); k.solid(x, z, 9 + n % 3 * 3, 'house', 12); }
      for (const [x, z, s] of [[330, 560, 1], [-160, 540, 1.3], [420, -260, 1]].map(([x, z, s]) => [x * G, z * G, s])) if (k.free(x, z, 9)) { k.item('rocket', x, z, 0, { s, r: 8 }); k.solid(x, z, 3.4 * s, 'house', 30); }
      sprinkle(w, k, 'solar', 60, 4, () => ({ yaw: .6 }), (x, z) => z > -100, 1.4); sprinkle(w, k, 'dish', 9, 5, () => ({}), undefined, 2.2); sprinkle(w, k, 'lander', 6, 5, () => ({}), undefined, 2.4); sprinkle(w, k, 'moonflag', 9, 2, () => ({ tint: R() }), undefined, 0); sprinkle(w, k, 'crystal', 40, 2, () => ({ s: .8 + R() * 1.5, tint: .5 + R() * .5 }), (x, z) => z < -284, .9);
      line(w, k, r, 24, 1.8, 'lamp', { c: [150, 220, 255] }); line(w, k, w.roads[1], 20, 1.8, 'lamp', { c: [150, 220, 255] }); boulders(w, k, 1400, () => 'moon');
    },
  },
];
function this_pyr(x, z) { return MAPS.find(m => m.id === 'egypt').pyramids.some(([a, b, s]) => box2(x - a, z - b) < s); }
