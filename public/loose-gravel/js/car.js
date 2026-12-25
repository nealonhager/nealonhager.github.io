// Chassis: four sprung corners on the terrain, a two-axle tyre model, and drive force from the engine simulation.
const LATERAL = 1.6;      // cornering grip relative to drive and brake grip: more than real, so the car goes where it points

// How firmly the dampers hold the springs back as they push out again, relative to going in. Gentle when settling, firm when thrown:
// that is what keeps a car from flying further off a crest than a thrown stone, and from hopping after a landing. See test/reality.mjs.
const rebound = v => 2 + 3 * smooth(.1, .8, -v);

// The most the front wheels turn, in radians, at a speed in m/s: just past what the tyres can use there, so that the whole travel of the stick does something.
const lockAt = v => .6 * (Math.min(.6, .145 + 51 / Math.max(1, v * v)) / .6) ** TUNE.calm;

// What the engine simulation is told during a burnout: clutch in play, tyres that let go, nothing pushing back. null otherwise.
const burnCtl = (car, input, v) => car.burn ? [1, 0, 0, v, 0, car.grip * .3, SURF[car.surf].squeal] : null;

class Car {
  constructor(world, vehicle = VEHICLES[8]) { this.w = world; this.setVehicle(vehicle); this.reset(0, 0, 0); }
  setVehicle(v) { this.v = v; this.c = { ...v.c, track: v.c.bike ? .1 : v.c.w - .08, inertia: v.c.a * v.c.b * 1.077 * (v.c.heft || 1) }; }
  reset(x, z, yaw) {
    const c0 = this.c;
    Object.assign(this, { x, z, yaw, y: this.w.ground(x, z).h + c0.cg, vx: 0, vy: 0, vz: 0, r: 0, pitch: 0, roll: 0, vp: 0, vr: 0,
      steer: 0, fwd: 0, left: 0, air: 0, airTime: 0, landed: 0, hit: 0, slide: 0, surf: 'gravel', onRoad: true, load: 1, grip: 1, ext: 0, reverse: false, spin: 0, spinRear: 0, wheelspin: 0, burn: false, lean: 0, push: 0, wheels: [] });
    const g = this.w.ground.bind(this.w), s = Math.sin(yaw), c = Math.cos(yaw);
    const f = g(x + s * 1.3, z + c * 1.3).h, b = g(x - s * 1.3, z - c * 1.3).h, l = g(x + c * .8, z - s * .8).h, r = g(x - c * .8, z + s * .8).h;
    this.pitch = Math.atan2(f - b, 2.6); this.roll = Math.atan2(l - r, 1.6); if (c0.bike) this.roll = 0; this.y = (f + b) / 2 + c0.cg;
  }
  get speed() { return Math.hypot(this.vx, this.vz); }

  // input: { gas, brake, steer (-1..1, + = left), hand }. tel: engine telemetry.
  step(dt, input, tel) {
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw), car = this.c, { a, b, track } = car, G = (this.w.gravity ?? 9.81) * TUNE.gravity;
    let vF = this.vx * S + this.vz * C, vL = this.vx * C - this.vz * S; this.w.level = this.y;      // which side of a bridge you are on
    const land = this.w.skin ? (x, z) => this.w.skin(x, z) : (x, z) => this.w.terrain(x, z);

    // Steering: quick at low speed, calmer at high speed, with some automatic opposite lock.
    const sp = Math.abs(vF), lock = lockAt(sp) * TUNE.steer * car.steer;
    const drift = vF > 5 ? Math.atan2(vL, vF) : 0;
    const want = clamp(input.steer * lock + Math.sign(drift) * clamp(Math.abs(drift) - .09, 0, .6) * .95 * TUNE.help, -.8, .8);
    this.steer += clamp(want - this.steer, -4.6 * TUNE.quick * dt, 4.6 * TUNE.quick * dt);

    // Suspension.
    // Downforce, in m/s2, grows with the square of speed. The springs are set up to carry it, so the car sits level at any speed, and it presses the tyres down.
    const aero = this.aero = (car.down || 0) * this.speed ** 2, W = G + aero, sag = car.sag / TUNE.stiff, k = W / sag, d = 2 * .42 * Math.sqrt(k), long = car.travel;      // travel: long-travel suspension, with dampers that soak up a landing and hardly give any of it back
    let N = 0, Nf = 0, Nr = 0, mp = 0, mr = 0, nx = 0, nz = 0, mu = 0, bite = 0, drag = 0, touching = 0, road = 0;
    const counts = {}, rocks = car.climb && this.w.bumpsNear ? this.w.bumpsNear(this.x, this.z, car.climb) : [];
    this.wheels = [];
    for (let i = 0; i < 4; i++) {
      const lz = i < 2 ? a : -b, lx = i & 1 ? -track : track;
      const px = this.x + S * lz + C * lx, pz = this.z + C * lz - S * lx, g = this.w.ground(px, pz); let kick = 0;
      for (const o of rocks) {                                 // up and over: the rock is a smooth hump, and throws the wheel up as fast as it rises
        const dx = px - o.x, dz = pz - o.z, l = Math.hypot(dx, dz), q = l / o.r, y = o.y + o.top * (.5 + .5 * Math.cos(Math.PI * q)); if (q >= 1 || y <= g.h) continue;
        g.h = y; kick = Math.max(0, -o.top * .5 * Math.PI / o.r * Math.sin(Math.PI * q) * (this.vx * dx + this.vz * dz) / (l || 1));
      }
      const cy = this.y + Math.sin(this.pitch) * lz + Math.sin(this.roll) * lx, vy = this.vy + this.vp * lz + this.vr * lx;
      const gx = (land(px + 1, pz) - land(px - 1, pz)) / 2, gz = (land(px, pz + 1) - land(px, pz - 1)) / 2;
      const climb = this.vx * gx + this.vz * gz + kick;               // how fast the ground rises under this wheel
      const c = g.h + car.cg + sag - cy; let f = 0;
      if (c > 0) {
        const v = clamp(climb - vy, -6, 9);
        if (long) { f = Math.max(0, k * c + d * (v > 0 ? 1.7 : (rebound(v) + .6) * (car.damp || 1)) * v); if (c > long) f += (c - long) * (v > 0 ? 420 : 40); }
        else { f = Math.max(0, k * c + d * (v > 0 ? 1 : rebound(v) * (car.damp || 1)) * v); if (c > .3) f += (c - .3) * (v > 0 ? 420 : 20); }      // the bump stop swallows a hard landing too
        f = Math.min(f, kick ? 160 : 95) / 4; touching++;
        const nl = Math.hypot(gx, 1, gz); nx -= f * gx / nl; nz -= f * gz / nl;
      }
      N += f; if (i < 2) Nf += f; else Nr += f;
      const arm = kick ? .15 : 1; mp += f * lz * arm; mr += f * lx * arm;            // a rock lifts the truck more than it tips it
      const s = SURF[g.surf], sm = s.mu * (this.w.wx?.grip(s) ?? 1); bite += sm / 4; mu += sm / 4 * car.grip * TUNE.grip * (s.hard ? 1 : car.loose * TUNE.loose); drag += s.drag / 4 * (s.hard ? 1 : car.float || 1); road += g.road ? 1 : 0; counts[g.surf] = (counts[g.surf] || 0) + 1;
      this.wheels.push({ x: px, z: pz, h: g.h, surf: g.surf, load: f, drop: clamp(c, long ? -.2 : -.12, long || .3) });
    }
    this.surf = Object.keys(counts).reduce((p, q) => counts[q] > counts[p] ? q : p); this.onRoad = road >= 2;
    this.load = N / G; this.grip = mu * clamp(this.load, 0, 1.35 * W / G);
    const grounded = touching > 0;
    // Handbrake and full gas, standing or nearly: the front brakes hold the car while the engine spins the back wheels.
    this.burn = grounded && !!input.hand && input.gas > .5 && input.brake < .1 && !this.reverse && Math.hypot(vF, vL) < (this.burn ? 9 : 5);
    if (!grounded) { this.air += dt; } else { if (this.air > .28) { this.landed = this.air; } this.air = 0; }

    // Along the car: engine force through its wheels, brakes, rolling and air drag.
    const dir = this.reverse ? -1 : 1, spin = tel.wheel - Math.abs(vF);
    let drive = 0, brake = 0;
    if (grounded) {
      drive = clamp(tel.force > 0 ? tel.force * TUNE.power * (car.power || 1) : tel.force, -mu * N * 1.1, mu * N * 1.3) * dir; if (car.vmax && drive * dir > 0) drive *= clamp((car.vmax / 3.6 - Math.abs(vF)) / 1.5, 0, 1);      // a speed limiter
      const cap = Math.min(13, mu * 10.5) * TUNE.brake * (car.brake || 1) * clamp(N / G, 0, 1.2 * W / G);
      brake = input.brake * cap * .8 + (input.hand ? mu * Nr * .8 : 0);
    }
    const res = (grounded ? drag : 0) + tel.drag * (car.drag ?? 1) * (this.tow ?? 1) * vF * vF;
    let slow = (brake + res) * dt; slow = Math.min(slow, Math.abs(vF + drive * dt)) / dt * Math.sign(vF || 1);
    const spd = Math.max(3.2, Math.abs(vF)), sg = this.burn ? 1 : clamp(vF / 3.2, -1, 1);        // turned wheels only steer a car that rolls

    // Across the car: slip-angle tyres, sharing grip with drive and brake.
    const curve = s => Math.sin(1.45 * Math.atan(s * (4.6 + 4.2 * bite)));
    const cut = u => Math.sqrt(Math.max(.18, 1 - u * u)), use = Math.abs(drive) / Math.max(.5, mu * N);
    const wheelspin = clamp((Math.abs(tel.slip) - .15) * 1.1, 0, .5) * (input.gas > .1 ? 1 : 0);
    const sF = Math.atan2(vL + this.r * a, spd) * 1 - this.steer * sg, sR = Math.atan2(vL - this.r * b, spd);
    // Bumps only take away half of the cornering grip while most wheels are down.
    if (touching > 2) { const t = (W / Math.max(N, .1) + 1) / 2, e = clamp(t, .75, 1.6); Nf *= e; Nr *= e; }
    if (car.bike && G < 6) Nf = Math.max(Nf, .3 * N);          // on the moon the front wheel hardly touches: steer by leaning instead
    const fF = -mu * LATERAL * 1.2 * Nf * curve(sF) * cut(clamp(use * .4 + input.brake * .5, 0, 1));
    const fR = -mu * LATERAL * 1.16 * clamp(1 - (TUNE.slide - 1) * .22 - (car.tail || 0), .3, 1.4) * Nr * curve(sR) * cut(clamp(use * .72 + input.brake * .42, 0, 1)) * (1 - wheelspin) * (input.hand ? .4 : 1);

    let aF = drive - slow - fF * Math.sin(this.steer) * .55, aL = fF * Math.cos(this.steer) + fR;
    this.vx += (S * aF + C * aL + nx) * dt; this.vz += (C * aF - S * aL + nz) * dt; this.vy += (N - W) * dt;
    this.r += ((fF * a * Math.cos(this.steer) - fR * b) / car.inertia - this.r * (grounded ? (input.hand ? .5 : 1.5) : .1)) * dt;
    if (this.burn) {                                              // the tail swings round the front wheels when you steer: donuts
      let f = this.vx * S + this.vz * C, l = this.vx * C - this.vz * S; this.r += (input.steer * 2.5 * TUNE.steer * this.wheelspin - this.r) * damp(3.2, dt);
      f -= clamp(f, -9 * mu * dt, 9 * mu * dt); l += clamp(-this.r * a - l, -14 * dt, 14 * dt); this.vx = S * f + C * l; this.vz = C * f - S * l; aF = 2.2 * this.wheelspin;
    }
    // Keep big slides catchable: past about 25 degrees the nose is pulled back towards the direction of travel.
    if (grounded && vF > 3) this.r += Math.sign(drift) * clamp(Math.abs(drift) - .42, 0, .6) * (input.hand ? 3 : 11) * TUNE.help * dt;
    if (this.w.wx) { const [ax, ay, az] = this.w.wx.push(this, this.y - this.w.terrain(this.x, this.z)); this.vx += ax * dt; this.vy += ay * dt; this.vz += az * dt; }      // wind, js/weather.js
    // The engine simulation knows about drive, brakes and air; tell it about everything else.
    const nF = this.vx * S + this.vz * C;
    this.ext += ((nF - vF) / dt * dir - tel.force - this.ext) * damp(12, dt);

    // Body motion: springs, plus squat, dive and lean. Forward is +pitch (nose up), left side up is +roll.
    const h = Math.min(car.cg, .7) * .55, heavy = car.bike ? 1.35 : car.inertia * .77, wide = car.bike ? .62 : car.w * car.w * .84;      // a long, wide body takes more to tip than a small one
    this.push += (aF - this.push) * damp(6, dt);
    this.vp += ((mp + aF * h * (grounded ? 1 : 0)) / heavy - (grounded ? 1.5 : .15) * this.vp) * dt;
    this.vr += ((mr + aL * h * (grounded ? 1 : 0)) / wide - (grounded ? 2 : .3) * this.vr) * dt;
    if (!grounded) this.vp += (Math.atan2(this.vy, Math.max(8, sp)) * .7 - this.pitch) * 2.2 * dt;
    this.pitch = clamp(this.pitch + this.vp * dt, -1, 1); this.roll = clamp(this.roll + this.vr * dt, -.95, .95);
    if (car.bike) { this.roll = this.vr = 0; this.lean += (clamp(Math.atan(this.r * vF / G) * .9, -.85, .85) - this.lean) * damp(9, dt); }
    if (Math.abs(this.pitch) >= 1) this.vp = 0; if (Math.abs(this.roll) >= .95) this.vr = 0;

    this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt; this.yaw += this.r * dt;
    const low = Math.min(...this.wheels.map(w => w.h)), mid = this.w.ground(this.x, this.z).h + .2;
    if (this.y < mid) { this.y = mid; if (this.vy < 0) { if (this.vy < -1) { this.vp *= .3; this.vr *= .3; } this.vy = 0; } }      // flat on its belly: that stops the see-sawing too
    if (this.y < low) this.y = low;
    this.collide();

    this.fwd = this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); this.left = this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw);
    this.slide = grounded ? clamp((Math.abs(this.left) - .9) / 6, 0, 1) : 0;
    this.spin += this.fwd * dt; this.spinRear += (input.hand && !this.burn ? 0 : tel.wheel * dir) * dt;
    this.wheelspin = !grounded ? 0 : this.burn ? clamp((spin - .3) / 2.5, 0, 1) : clamp((spin - 1) / 8, 0, 1);
    if (this.speed < .12 && input.gas < .02) { this.vx *= .8; this.vz *= .8; this.r *= .8; }
  }
  collide() {
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw);
    for (const o of this.w.solidsNear(this.x, this.z)) {
      if (o.bump <= this.c.climb || o.pole?.gone) continue;
      if (Math.hypot(o.x - this.x, o.z - this.z) > o.r + this.c.len + 1.2) continue;
      const { len, w: half, inertia } = this.c, reach = Math.max(.2, len - half * .8);
      for (const lz of len > 3 ? [reach, reach / 2, 0, -reach / 2, -reach] : [reach, 0, -reach]) {
        const px = this.x + S * lz, pz = this.z + C * lz; let nx = px - o.x, nz = pz - o.z, pen;
        if (o.hw) {                                                // a box: push out through the nearest face or corner
          const l = nx * o.c - nz * o.s, f = nx * o.s + nz * o.c; let dl = l - clamp(l, -o.hw, o.hw), df = f - clamp(f, -o.hd, o.hd), d = Math.hypot(dl, df);
          if (d > 0) { dl /= d; df /= d; pen = half - d; } else { const el = o.hw - Math.abs(l), ef = o.hd - Math.abs(f); if (el < ef) { dl = Math.sign(l) || 1; df = 0; pen = el + half; } else { dl = 0; df = Math.sign(f) || 1; pen = ef + half; } }
          nx = dl * o.c + df * o.s; nz = -dl * o.s + df * o.c;
        } else { const l = Math.hypot(nx, nz) || .01; pen = o.r + half - l; nx /= l; nz /= l; }
        if (pen <= 0 || this.y < o.lo || this.y - this.w.terrain(o.x, o.z) > (o.h ?? 5)) continue;
        if (o.pole) {                                              // street furniture gives way if you are going fast enough; a light vehicle feels it more
          const v = this.speed, lost = Math.min(5, 2 * (.9 / half) ** 2); if (v > lost + 2.5) { const k = 1 - lost / v; (this.felled ??= []).push({ o: o.pole, vx: this.vx, vz: this.vz }); o.pole.gone = true; this.vx *= k; this.vz *= k; this.r += clamp(lz * (C * nx - S * nz) * lost / inertia, -.5, .5); break; }
        }
        this.x += nx * pen; this.z += nz * pen;
        const arm = lz * (C * nx - S * nz), vn = (this.vx + this.r * lz * C) * nx + (this.vz - this.r * lz * S) * nz;
        if (vn < 0) {
          const j = -1.25 * vn / (1 + arm * arm / inertia);
          this.vx += nx * j; this.vz += nz * j; this.r = clamp(this.r + arm * j / inertia, -3.5, 3.5);
          this.hit = Math.max(this.hit, -vn);
        }
      }
    }
  }
}

// Follows a road: used by the "let it drive itself" key and by the tests.
class Autopilot {
  constructor(world) { this.w = world; }
  input(car, road, dir, tel, pace = 1, slowAtEnd = false, lane = 0, lead = null) {      // lane: metres to the left of the middle; lead: what is in front, from Life.before
    const q = this.w.roadAt(car.x, car.z, 48); let i = q && q.road === road ? q.i : this.last ?? 0; this.last = i;
    const v = Math.max(0, car.fwd), n = Math.round((5 + v * .42) / road.step), t = road.wrap(i + n * dir);
    const e = wrapAngle(Math.atan2(road.x[t] + road.tz[t] * lane - car.x, road.z[t] - road.tx[t] * lane - car.z) - car.yaw);
    let vmax = 60;
    for (let k = 0; k < 40; k++) {
      const j = road.wrap(i + k * dir); let mu = SURF[road.surf[j]].mu * (this.w.wx?.grip(SURF[road.surf[j]]) ?? 1) * (this.w.gravity ?? 9.81) / 9.81, g = car.c.grip * TUNE.grip * (SURF[road.surf[j]].hard ? 1 : car.c.loose * TUNE.loose), A = mu * g * LATERAL * 6.3 * pace, vc = Math.sqrt(A / Math.max(.002, Math.abs(road.curv[j]) - A * .8 * (car.c.down || 0) / 9.81));
      if (this.w.map && this.w.map.id !== 'island') vc = Math.min(vc, Math.sqrt(2.1 * this.w.gravity / road.hump[j]));      // no flying into bends
      vmax = Math.min(vmax, Math.sqrt(vc * vc + 2 * Math.min(1.2, mu * g) * 4.8 * pace * Math.max(0, k * road.step - v * .15)));
    }
    if (slowAtEnd && !road.closed) vmax = Math.min(vmax, Math.sqrt(49 + 5 * Math.max(0, (dir > 0 ? road.n - 1 - i : i) * road.step - 12)));   // a junction is coming
    if (lead) vmax = Math.min(vmax, Math.sqrt(Math.max(0, lead[1]) ** 2 + 8 * Math.max(0, lead[0] - 3)));
    return { steer: clamp(e * 2.4 - car.r * .12, -1, 1), gas: v < vmax ? clamp((vmax - v) * .4, .15, 1) : 0, brake: v > vmax + 1.5 ? clamp((v - vmax) * .22, 0, 1) : 0, hand: false };
  }
}
