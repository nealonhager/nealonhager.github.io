// Weather: what can happen in each world, how it builds up and clears, what it does to the grip, and how it looks.
// sky: grey the light turns to, dim how dark it gets, near/far how far you can see, lights when the headlights come on. wind in m/s.
const WEATHER = {
  clear: { name: 'Clear' },
  rain: { name: 'Rain', say: 'Rain moving in', wet: .8, rain: .55, wind: 2, sky: { grey: [.62, .66, .72], dim: .72, near: 45, far: 270, cloud: .4, lights: .4 } },
  storm: { name: 'Thunderstorm', say: 'Thunderstorm!', wet: 1, rain: 1, wind: 6, bolts: 1, sky: { grey: [.44, .48, .56], dim: .5, near: 35, far: 250, cloud: .5, lights: .7 } },
  fog: { name: 'Fog', say: 'Fog rolling in', wet: .2, sky: { grey: [.78, .80, .82], dim: .86, near: 4, far: 95, cloud: 0, lights: .45 } },
  snow: { name: 'Blizzard', say: 'Blizzard!', white: 1, flakes: 1, wind: 8, sky: { grey: [.84, .88, .95], dim: .88, near: 6, far: 140, cloud: 0, lights: .22 } },
  sand: { name: 'Sandstorm', say: 'Sandstorm!', sand: 1, wind: 12, sky: { grey: [.84, .58, .32], dim: .80, near: 3, far: 100, cloud: 0, lights: .5 } },
  twister: { name: 'Tornado', say: 'Tornado!', wet: .3, rain: .12, wind: 6, twister: 1, sky: { grey: [.52, .57, .52], dim: .62, near: 90, far: 400, cloud: .6, lights: .4 } },
  meteors: { name: 'Meteor shower', say: 'Meteor shower!', meteors: 1 },
};
// How likely each is, per world. A map in js/maps.js can bring its own as `weather`.
const CLIMATE = {
  island: { rain: 3, storm: 2, fog: 2, twister: 1, snow: 1 }, tokyo: { rain: 4, storm: 3, fog: 1, snow: 1 }, realm: { rain: 2, storm: 3, fog: 3, twister: 1 },
  canyon: { sand: 3, storm: 2, twister: 2, rain: 1 }, egypt: { sand: 4, twister: 1, storm: 1 }, frozen: { snow: 4, fog: 2 }, moon: { meteors: 1 },
};
const climateOf = map => map.weather ?? CLIMATE[map.id] ?? ((map.gravity ?? 9.81) < 5 ? CLIMATE.moon : CLIMATE.island);
// Ground and roofs that get wet, or white. The first few shine when wet.
const SHINY_LAYERS = ['street', 'hwy', 'lanes', 'free', 'ramp', 'lot', 'tarmac', 'pave', 'cobble'], GROUND_LAYERS = [...SHINY_LAYERS, 'golden', 'grass', 'rock', 'snow', 'sand', 'gravel', 'snowroad', 'roof', 'thatch', 'stone', 'strata', 'redsand', 'reddirt', 'piste', 'dune', 'blocks', 'adobe', 'barn', 'kerb', 'duff', 'scrub', 'shingle', 'concrete'];

class Weather {
  // host: what the game does when something happens. thunder(delay, loud), thump(loud), shake(v), toast(text), close(kind), burst(x, y, z)
  constructor(host = {}) { this.host = host; this.mode = 'auto'; this.drops = Array.from({ length: 90 }, () => ({ on: false })); this.wipe = 0; this.enter({ id: 'island' }); }
  enter(map, world) { Object.assign(this, { map, world, kind: 'clear', on: false, a: 0, wet: 0, white: 0, left: 40 + Math.random() * 45, time: 0, gust: 1, dir: Math.random() * 6.283, flash: 0, bolt: null, boltAt: 4, bow: 0, twist: null, rocks: [], rockAt: 1, light: null, racing: false }); if (world) world.wx = this; }
  get k() { return WEATHER[this.kind]; }
  // Every kind can be picked by hand, but on an airless moon only rocks fall from the sky.
  choices() { return ['auto', 'clear', ...((this.map.gravity ?? 9.81) < 5 ? ['meteors'] : Object.keys(WEATHER).slice(1))]; }
  label() { return this.mode === 'auto' ? 'Changing' : WEATHER[this.mode].name; }
  choose(d) { const l = this.choices(), i = Math.max(0, l.indexOf(this.mode)); this.mode = l[(i + d + l.length) % l.length]; if (this.mode === 'auto') this.left = Math.min(this.left, 30); }
  pick() { const o = Object.entries(climateOf(this.map)); let n = Math.random() * o.reduce((s, [, w]) => s + w, 0); for (const [k, w] of o) if ((n -= w) < 0) return k; return o[0][0]; }

  // ---- what the tyres and the wind do, asked by js/car.js ------------------------------
  get hard() { return (1 - .2 * this.wet) * (1 - .36 * this.white); }
  get loose() { return (1 - .1 * this.wet) * (1 - .2 * this.white); }
  grip(s) { return s === SURF.ice || s === SURF.snow ? 1 - .06 * this.wet : s.hard ? this.hard : this.loose; }
  // How much longer a stage takes in this, for the medals: measured with the autopilot, see test/weather.mjs.
  slow(s) { return .42 * (1 - this.grip(s)) + ((this.k.sky?.far ?? 999) < 150 ? .02 * this.a : 0); }
  // Push on the car, m/s2: gusts, and whatever a tornado does to you.
  push(car, up) {
    const w = car.speed > 2 ? (this.k.wind || 0) * this.a * this.gust * .11 : 0, o = [Math.sin(this.dir) * w, 0, Math.cos(this.dir) * w], t = this.twist;
    if (t && t.a > .5 && !this.racing) {
      const dx = t.x - car.x, dz = t.z - car.z, d = Math.hypot(dx, dz) || 1; if (d < 48) {
        const f = (1 - d / 48) ** 1.5, inn = 11 * f, round = 15 * f; o[0] += (dx * inn + dz * round) / d; o[2] += (dz * inn - dx * round) / d;
        if (d < 12) { o[1] = up < 11 ? 24 : 6; t.held = (t.held || 0) + 1 / 120; if (t.held > 1.6) { t.held = 0; t.tired = 14; } }
      }
    }
    return o;
  }

  // ---- time passing --------------------------------------------------------------------
  step(dt, car, view) {
    this.time += dt; const t = this.time, want = this.mode === 'auto' ? this.on ? this.kind : null : this.mode === 'clear' ? null : this.mode;
    if (this.mode === 'auto') { this.left -= dt; if (this.left < 0) { if (this.on) { this.on = false; this.left = 80 + Math.random() * 110; } else if (this.kind === 'clear') { this.start(this.pick()); this.left = 65 + Math.random() * 50; } } }
    else { this.on = !!want && want === this.kind; if (want && this.kind === 'clear') this.start(want); }
    this.a = clamp(this.a + (this.on ? dt / 9 : -dt / 10), 0, 1); if (!this.a && !this.on && this.kind !== 'clear') { this.kind = 'clear'; this.twist = null; }
    const k = this.k, a = this.a; this.gust = .7 + .3 * Math.sin(t * .9) + .25 * Math.sin(t * 2.3 + 1);
    const soak = (now, goal, up, down) => goal > now ? Math.min(goal, now + dt / up) : Math.max(goal, now - dt / down);
    const wasWet = this.wet; this.wet = soak(this.wet, (k.wet || 0) * smooth(.2, .8, a), 14, 45); this.white = soak(this.white, (k.white || 0) * smooth(.2, .8, a), 16, 30);
    this.bow = soak(this.bow, wasWet > .25 && this.wet < wasWet && a < .35 ? 1 : 0, 6, 10);           // a rainbow while the road dries
    this.flash = Math.max(0, this.flash - dt * 3.2); if (this.light && (this.light.p -= dt * 2.2) <= 0) this.light = null;
    if (k.bolts && a > .5 && (this.boltAt -= dt) < 0) this.strike(car, view); if (this.bolt && (this.bolt.t += dt) > .34) this.bolt = null; else if (this.bolt && this.bolt.t > .15 && !this.bolt.again) { this.bolt.again = true; this.flash = Math.max(this.flash, .7); }
    if (k.twister) this.spin(dt, car); if (k.meteors || this.rocks.length) this.fall(dt, car);
  }
  start(kind) { this.kind = kind; this.on = true; this.dir = Math.random() * 6.283; this.host.toast?.(WEATHER[kind].say); if (kind === 'twister') this.twist = null; }
  high(x, z) { return this.world.terrain(x, z); }
  strike(car, view) {
    this.boltAt = 2.5 + Math.random() * 6.5; const near = !this.racing && Math.random() < .2, d = near ? 26 + Math.random() * 22 : 70 + Math.random() * 150, y = view + (Math.random() - .5) * (near ? 1.2 : 2), x = car.x + Math.sin(y) * d, z = car.z + Math.cos(y) * d, base = this.high(x, z), top = 120, n = 13, pts = [];
    for (let i = 0; i <= n; i++) { const h = i / n, w = (1 - Math.abs(h * 2 - 1)) * 5 + 4 * h; pts.push([x + (i ? (Math.random() - .5) * w * 2 : 0), base + h * top, z + (i ? (Math.random() - .5) * w * 2 : 0)]); }
    const arms = [4, 7, 9].map(i => { let p = pts[i], l = [p]; for (let j = 0; j < 3; j++) l.push(p = [p[0] + (Math.random() - .5) * 16, p[1] - 4 - Math.random() * 9, p[2] + (Math.random() - .5) * 16]); return l; });
    this.bolt = { t: 0, lines: [pts, ...arms], d }; this.flash = near ? 1.3 : clamp(1.15 - d / 260, .3, 1); this.host.thunder?.(d / 343, near ? 1 : clamp(1.1 - d / 240, .25, .8), near);
    if (near) { this.light = { at: [x, base + 2, z], p: 1.6 }; this.host.burst?.(x, base, z, false); this.host.shake?.(.7); this.host.close?.('bolt'); }
  }
  // The tornado wanders about near the player, leaves timed runs alone, and lets go of you for a while once it has had its fun.
  spin(dt, car) {
    let q = this.twist; if (!q) { const a = car.yaw + (Math.random() - .5) * 1.4; q = this.twist = { x: car.x + Math.sin(a) * 170, z: car.z + Math.cos(a) * 170, a: 0, tired: 0, way: a + 2 }; }
    q.a = this.a; q.tired -= dt; const dx = car.x - q.x, dz = car.z - q.z, d = Math.hypot(dx, dz) || 1, shy = this.racing || q.tired > 0, goal = Math.atan2(dx, dz) + (shy && d < 130 ? 3.1416 : Math.sin(this.time * .23) * .9), v = shy && d < 90 ? 16 : d > 150 ? 15 : 8.5;
    q.way += wrapAngle(goal - q.way) * damp(.8, dt); q.x += Math.sin(q.way) * v * dt; q.z += Math.cos(q.way) * v * dt; q.y = lerp(q.y ?? this.high(q.x, q.z), this.high(q.x, q.z), damp(3, dt));
    if (d > 420) this.twist = null; if (d < 45 && !q.told && !shy) { q.told = true; this.host.close?.('twister'); } else if (d > 90) q.told = false;
    if (q.a > .5) for (const o of this.world.loose || []) { const ox = o.x - q.x, oz = o.z - q.z, r = Math.hypot(ox, oz); if (r < 13) { o.v = [oz * 1.1 - ox * .6, 9 + Math.random() * 7, -ox * 1.1 - oz * .6]; o.w ??= [4, 3]; } }
  }
  fall(dt, car) {
    if (this.k.meteors && this.a > .4 && (this.rockAt -= dt) < 0) {
      this.rockAt = .5 + Math.random() * 1.7; const a = Math.atan2(car.vx, car.vz) * (car.speed > 3 ? 1 : 0) + (car.speed > 3 ? 0 : car.yaw) + (Math.random() - .5) * 2.4, d = (this.racing ? 45 : 18) + Math.random() * 130, x = car.x + car.vx * 1.6 + Math.sin(a) * d, z = car.z + car.vz * 1.6 + Math.cos(a) * d, v = [30 + Math.random() * 20, -75, (Math.random() - .5) * 50];
      this.rocks.push({ x: x - v[0] * 1.6, y: this.high(x, z) + 120, z: z - v[2] * 1.6, v, s: .5 + Math.random() * .9 });
    }
    this.rocks = this.rocks.filter(o => { o.x += o.v[0] * dt; o.y += o.v[1] * dt; o.z += o.v[2] * dt; const h = this.high(o.x, o.z); if (o.y > h) return true;
      const dx = car.x - o.x, dz = car.z - o.z, d = Math.hypot(dx, dz) || 1; this.light = { at: [o.x, h + 1.5, o.z], p: 1.5 }; this.host.burst?.(o.x, h, o.z, true); this.host.thump?.(clamp(1.1 - d / 130, .1, 1)); this.host.shake?.(clamp(.8 - d / 70, 0, .7));
      if (d < 16 && !this.racing) { const f = 1 - d / 16; car.vx += dx / d * 5 * f; car.vz += dz / d * 5 * f; car.vy += 3.5 * f; } if (d < 24) this.host.close?.('meteor'); return false; });
  }

  // ---- how it looks ----------------------------------------------------------------------
  // The sky the game wanted, with the weather laid over it. The greys follow the time of day, so a storm at night is still dark.
  sky(s) {
    const k = this.k.sky, a = this.a, f = this.flash, lum = c => c[0] * .3 + c[1] * .55 + c[2] * .15, o = { ...s, wet: this.wet, white: this.white, bow: this.bow * (1 - s.night) * clamp(s.sun[1] * 3, 0, 1) };
    if (k && a > 0) {
      const day = clamp(lum(s.fog) / .74, .1, 1.05), g = k.grey.map(v => v * day), m = smooth(0, .9, a), hue = lum(k.grey), to = (p, q, n) => p.map((v, i) => lerp(v, q[i], n));
      o.fog = to(s.fog, g, m); o.zenith = to(s.zenith, g.map(v => v * .72), m); o.tint = to(s.tint, k.grey.map(v => lerp(1, v / hue, .7) * lum(s.tint) * k.dim), m); o.sunCol = s.sunCol.map(v => v * (1 - m)); o.near = lerp(s.near, Math.min(s.near, k.near), m); o.far = lerp(s.far, Math.min(s.far, k.far), m); o.cloud = lerp(s.cloud, k.cloud, m); o.aurora = s.aurora * (1 - m * .8); o.night = s.night * (1 - m * .7); o.lights = Math.max(s.lights, k.lights * m);
    }
    if (f > 0) { const b = [.78, .84, 1]; o.fog = o.fog.map((v, i) => v + b[i] * f * .4); o.zenith = o.zenith.map((v, i) => v + b[i] * f * .45); o.tint = o.tint.map((v, i) => v + b[i] * f * .8); }
    return o;
  }
  // Far things, each with its own haze: lightning, the funnel, falling rocks. m: a scratch mesh, px: metres per pixel at one metre.
  far(m, gfx, cam, sky, px) {
    const e = cam.pos, dist = p => Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]), R = gfx.right, U = gfx.upv;
    const line = (p, q, w, layer, c, c2 = c) => { const d = norm3(q.map((v, i) => v - p[i])), n = norm3(cross(d, p.map((v, i) => v - e[i]))), a = Math.max(w, dist(p) * px * w), b = Math.max(w, dist(q) * px * w) * (c2 === c ? 1 : .2); m.quad(p.map((v, i) => v + n[i] * a), q.map((v, i) => v + n[i] * b), q.map((v, i) => v - n[i] * b), p.map((v, i) => v - n[i] * a), layer, c, undefined, [c, c2, c2, c]); };
    m.n = 0; const B = this.bolt; if (B && (B.t < .11 || B.t > .15)) B.lines.forEach((l, j) => { for (let i = 1; i < l.length; i++) line(l[i - 1], l[i], j ? .5 : 1.1, T.white, [226, 234, 255]); });
    if (m.n) { gfx.haze(1e5, 1e6); gfx.tint([1.3, 1.3, 1.3]); gfx.drawNow(m); gfx.tint(sky.tint); m.n = 0; }
    for (const o of this.rocks) { const p = [o.x, o.y, o.z], q = p.map((v, i) => v - o.v[i] * .3); line(p, q, o.s * 1.2, T.lamp, [255, 196, 96], [255, 70, 20]); const s = o.s * 1.3, c = (i, j) => p.map((v, n) => v + (R[n] * i + U[n] * j) * s); m.quad(c(-1, 1), c(1, 1), c(1, -1), c(-1, -1), T.lamp, [255, 240, 190]); }
    if (m.n) { gfx.haze(1e5, 1e6); gfx.drawNow(m); m.n = 0; }
    const q = this.twist; if (q && q.y !== undefined && q.a > .05) {
      const dust = { canyon: [196, 128, 88], egypt: [206, 170, 112] }[this.map.id] ?? [112, 110, 108], t = this.time, N = 150;
      for (let i = 0; i < N; i++) {                                           // puffs on their way round, wider and slower towards the cloud
        const h = ((i + .5) / N) ** 1.25, H = h * 92 * smooth(0, .7, q.a), r = 2.2 + 19 * h * h + 3 * h, a = i * 2.4 + t * (5.2 - 3.4 * h), bx = Math.sin(t * .7 + h * 3.2) * 9 * h, bz = Math.cos(t * .5 + h * 2.6) * 9 * h, s = 2 + 9 * h, p = [q.x + bx + Math.sin(a) * r, q.y + H, q.z + bz + Math.cos(a) * r];
        if (dist(p) < 3 + s) continue; const g = .62 + .26 * Math.sin(a + 1) + .12 * hash2(i, 3), c = (x, y) => p.map((v, n) => v + (R[n] * x + U[n] * y) * s), col = dust.map(v => v * g); m.quad(c(-1, 1), c(1, 1), c(1, -1), c(-1, -1), i % 3 ? T.puff2 : T.puff1, col);
      }
      for (let i = 0; i < 46; i++) { const a = i * 1.7 + t * (3.6 + hash2(i, 5) * 2), r = 4 + hash2(i, 6) * 13, s = 1.3 + hash2(i, 7) * 2.4, p = [q.x + Math.sin(a) * r, q.y + .4 + ((hash2(i, 8) * 9 + t * 3) % 9), q.z + Math.cos(a) * r]; if (dist(p) < 3 + s) continue; const c = (x, y) => p.map((v, n) => v + (R[n] * x + U[n] * y) * s), k = i % 5 ? 1 : .35; m.quad(c(-k, k), c(k, k), c(k, -k), c(-k, -k), i % 5 ? T.puff1 : T.white, i % 5 ? dust : dust.map(v => v * .3)); }
      gfx.haze(sky.near + 60, sky.far + 260); gfx.drawNow(m); m.n = 0;
    }
    gfx.haze(sky.near, sky.far);
  }
  // Rain, flakes and flying sand: a box of streaks that travels with the camera. Each one is at least a pixel wide.
  near(m, gfx, cam, car, px) {
    const k = this.k, a = this.a, e = cam.pos, t = this.time, wx = Math.sin(this.dir) * (k.wind || 0) * this.gust, wz = Math.cos(this.dir) * (k.wind || 0) * this.gust; if (a < .05) return;
    const box = (n, L, fall, len, w, layer, c, sway) => {
      const wrap = v => ((v % L) + L) % L - L / 2; this.fx = (this.fx || 0) + (wx * 1.4 - 0) * (t - (this.ft ?? t)); this.fz = (this.fz || 0) + wz * 1.4 * (t - (this.ft ?? t)); this.ft = t;
      for (let i = 0; i < n; i++) {
        const v = .8 + hash2(i, 4) * .4, x = wrap(hash2(i, 1) * L + this.fx * v + (sway ? Math.sin(t * 2 + i) * sway : 0) - e[0]), y = wrap(hash2(i, 2) * L - t * fall * v - e[1]) * .6, z = wrap(hash2(i, 3) * L + this.fz * v - e[2]), D = Math.hypot(x, y, z); if (D < (sway ? 3 : 1.8) || x * gfx.fwd[0] + y * gfx.fwd[1] + z * gfx.fwd[2] < .5) continue;
        // drawn the way it moves past you: that is what makes it slant towards the windscreen at speed
        const d = [wx * 1.4 - car.vx * .75, -fall * v, wz * 1.4 - car.vz * .75], n3 = norm3(cross(d, [x, y, z])), h = Math.max(w, D * px * .55), p = [e[0] + x, e[1] + y, e[2] + z], q = p.map((o, j) => o + d[j] * len);
        m.quad(p.map((o, j) => o + n3[j] * h), q.map((o, j) => o + n3[j] * h), q.map((o, j) => o - n3[j] * h), p.map((o, j) => o - n3[j] * h), layer, c, [.45, .3, .55, .3, .55, .7, .45, .7]);
      }
    };
    if (k.rain) box(Math.round(620 * k.rain * a), 22, 17, .036, .006, T.puff2, [206, 222, 242]);
    if (k.flakes) box(Math.round(420 * a), 22, 2.6, .012, .028, T.white, [246, 249, 255], .5);
    if (k.sand) { box(Math.round(300 * a), 22, .6, .03, .012, T.puff2, [226, 178, 116], .4); for (let i = 0; i < 26 * a; i++) { const L = 60, wrap = v => ((v % L) + L) % L - L / 2, x = wrap(hash2(i, 11) * L + this.fx * 1.1 - e[0]), z = wrap(hash2(i, 13) * L + this.fz * 1.1 - e[2]), D = Math.hypot(x, z); if (D < 8) continue; const s = 2.5 + hash2(i, 14) * 3, y = this.high(e[0] + x, e[2] + z) + s * .5, R = gfx.right, c = (u, v) => [e[0] + x + R[0] * u * s * 1.8, y + v * s * .8, e[2] + z + R[2] * u * s * 1.8]; m.quad(c(-1, 1), c(1, 1), c(1, -1), c(-1, -1), T.puff0, [214, 158, 98]); } }
  }
  // Drops on the windscreen, and the wipers that take them off again. geo: the glasshouse of js/models.js, in the vehicle's own space.
  screen(m, geo, dt, speed) {
    const k = this.k, rain = Math.max((k.rain || 0), (k.flakes || 0) * .6) * this.a, { W, R, roof, cowl, fb, ft } = geo, H = Math.hypot(roof - cowl, ft - fb), at = (x, y, out = .012) => { const v = y / H; return [x * lerp(1, R / W, v), lerp(cowl, roof, v) + out * .6, lerp(fb, ft, v) + out]; };
    const L = Math.min(W * .86, H * .93), piv = [-W * .78, W * .02], run = rain > .06 || this.wipe % 6.2832 > .12, was = .05 + 1.6 * (.5 - .5 * Math.cos(this.wipe)); if (run) this.wipe += dt * (rain > .7 ? 6.6 : 4.4); else this.wipe = 0; const th = .05 + 1.6 * (.5 - .5 * Math.cos(this.wipe)), lo = Math.min(was, th) - .05, hi = Math.max(was, th) + .05;
    this.drops.forEach((o, i) => {
      if (!o.on) { if (Math.random() < rain * dt * 3.4) Object.assign(o, { on: true, x: (Math.random() * 2 - 1) * W * .97, y: Math.random() * H * .97, s: .006 + Math.random() * .008 }); else return; }
      o.y += dt * (speed * .006 * (o.s * 100) - .01); if (o.y > H || o.y < 0) return void (o.on = false);
      if (run) for (const p of piv) { const dx = o.x - p, r = Math.hypot(dx, o.y), g = Math.atan2(o.y, dx); if (r < L && r > .06 && g > lo && g < hi) return void (o.on = false); }
      const s = o.s, l = s * (1.1 + Math.min(1.6, speed * .04)); m.quad(at(o.x - s, o.y + l), at(o.x + s, o.y + l), at(o.x + s, o.y - l), at(o.x - s, o.y - l), T.white, k.flakes ? [240, 244, 252] : i % 3 ? [184, 204, 220] : [232, 244, 255]);
    });
    if (rain > .02 || run) for (const p of piv) { const c = Math.cos(th), s = Math.sin(th), q = .011, a = (r, e) => at(p + c * r - s * e, s * r + c * e, .02); m.quad(a(.02, q), a(L, q), a(L, -q), a(.02, -q), T.white, [22, 22, 26]); }
  }
}
