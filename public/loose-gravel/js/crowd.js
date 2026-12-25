// The crowd: how excited everybody is, and what that sounds like. The jumping itself is in the vertex shader (js/gfx.js), the people are fanQuad in js/grandstand.js.
// Loudness is worked out in real decibels, crowd against engine: from the driver's seat of a Grand Prix car you hardly hear 100,000 people until you lift off.
// What an engine makes on full throttle from the chase camera, dB. In the game every engine is turned to the same level (ENGINE_FS), so the crowd moves instead.
const ENGINE_DB = { 'Grand Prix Car': 126, 'Blown Hot Rod': 118, 'Big Block Coupe': 112, 'Wedge Supercar': 111, 'Mid-engine Exotic': 110, 'Rotary Coupe': 110, 'Rally Hatch': 108, 'Dirt Bike': 108, 'Grand Tourer': 106, 'Rear-engine Classic': 106, 'Superbike': 106, 'Cruiser': 104, 'Semi Truck': 104, 'Turbo Coupe': 102, 'Rally Saloon': 102, 'Ford Raptor R': 102, 'Hot Hatch': 98, 'Motorised Toilet': 94, 'Diesel Estate': 90 };
const ENGINE_FS = -13, CALM = 72, ROARING = 100, SQUEEZE = .5;      // engine level in the game, dBFS; 300 people 15 m away, chatting and going wild, dB; how much of the real difference is kept, so that it fits into a pair of speakers
const CROWD_RMS = .1;                                                // the recordings below all have this level
// Loops of a crowd, a few seconds long: dozens of voices, each a buzz through three resonances like a throat and mouth, saying vowels. kind: 'murmur', 'roar' or 'claps'.
async function crowdLoop(kind, sr = 24000, secs = 7, rest = () => new Promise(r => setTimeout(r))) {
  const n = sr * secs, x = sr >> 1, N = n + x, out = new Float32Array(N), R = rng(kind.length * 77), VOWELS = [[730, 1090, 2440], [530, 1840, 2480], [570, 840, 2410], [660, 1720, 2410], [440, 1020, 2240]], roar = kind === 'roar';
  if (kind === 'claps') for (let c = 0; c < secs * 190; c++) { const at = R() * (N - 900) | 0, f = 800 + R() * 1500, w = 2 * Math.PI * f / sr, r = .965 - R() * .03, g = (.25 + R()) * (R() < .1 ? 2 : 1); let a = 0, b = 0; for (let i = 0; i < 800; i++) { const s = (i < 60 ? R() * 2 - 1 : 0) + 2 * r * Math.cos(w) * a - r * r * b; b = a; a = s; out[at + i] += s * g; } }
  else for (let v = 0, V = roar ? 54 : 40; v < V; v++) {
    const high = R() < .45, f0 = (high ? 205 + R() * 70 : 108 + R() * 55) * (roar ? 1.65 + R() * .5 : 1), g = (.3 + R()) * (roar && R() < .12 ? 1.7 : 1), size = high ? 1.15 : 1, y = [0, 0, 0, 0, 0, 0]; let ph = R(), t = 0, env = 0, want = 0, lift = 1, V0 = VOWELS[0], co = [], breath = 0;
    for (let i = 0; i < N; i++) {
      if (t-- <= 0) { const talk = R() < (roar ? .8 : .62); t = sr * (roar ? .5 + R() * 1.6 : .08 + R() * .17); want = talk ? .4 + R() * .6 : 0; lift = roar ? .92 + R() * .3 : .88 + R() * .26; V0 = VOWELS[roar ? [0, 0, 2, 0, 3][R() * 5 | 0] : R() * 5 | 0]; co = V0.map((f, k) => { const q = Math.exp(-Math.PI * (70 + k * 50) / sr); return [2 * q * Math.cos(2 * Math.PI * f * size / sr), -q * q, (1 - q) * [1, .7, .35][k]]; }); }
      env += (want - env) * (roar ? .0006 : .0022); const f = f0 * lift * (1 + .014 * Math.sin(i / sr * 33 + v)); ph += f / sr; if (ph > 1) ph -= 1; breath = R() * 2 - 1;
      const s = ((1 - 2 * ph) * (roar ? .8 : 1) + breath * (roar ? .75 : .22)) * env; let o = 0; for (let k = 0; k < 3; k++) { const [a, b, c] = co[k], z = s * c + a * y[k * 2] + b * y[k * 2 + 1]; y[k * 2 + 1] = y[k * 2]; y[k * 2] = z; o += z; } out[i] += o * g;
    }
    if (v % 4 === 3) await rest();
  }
  let sum = 0, dc = 0; const d = new Float32Array(n); for (let i = 0; i < n; i++) { const k = i < x ? i / x : 1; d[i] = k < 1 ? out[i] * Math.sqrt(k) + out[n + i] * Math.sqrt(1 - k) : out[i]; dc += d[i]; } dc /= n; for (let i = 0; i < n; i++) sum += (d[i] -= dc) ** 2; const g = CROWD_RMS / Math.sqrt(sum / n); for (let i = 0; i < n; i++) d[i] *= g; return d;
}

class Crowd {
  constructor() { this.joy = .2; this.hot = []; this.spike = 0; this.stands = []; this.level = -99; this.t = 0; this.voices = null; this.next = 3; }
  enter(world) {
    const one = o => o.t === 'tribune' || o.t === 'mob' ? o.people : o.t === 'stand' ? o.L * 3.2 : 0; this.spike = 0; this.last = null; this.gone = 0; this.stands = [];
    for (const o of world.items ?? []) { const n = one(o); if (n) this.stands.push({ x: o.x, y: o.y, z: o.z, n }); } for (const f of world.fans ?? []) this.stands.push({ x: f.x, y: f.y, z: f.z, n: 1 });
  }
  // st: the stage or race going on, if any. eye: where you are listening from.
  step(dt, car, st, eye) {
    this.t += dt; const race = st?.race, me = race?.me, ph = st?.phase; let want = .2;
    if (ph === 'countdown') want = race ? lerp(.35, .9, (st.lit ?? 0) / LIGHTS) : .4; else if (ph === 'run') want = race ? me && race.laps > 1 && me.lap >= race.laps ? .62 : .42 : .32; else if (ph === 'done') { this.gone += dt; want = this.gone < 14 ? race && me?.place > 3 ? .7 : 1 : .4; } if (ph !== 'done') this.gone = 0;
    const k = this.last; if (k && race && k.race === race && ph === 'run') { if (k.ph === 'countdown') this.spike = .9; else if (me.pos !== k.pos && race.t > 4) this.spike = Math.max(this.spike, me.pos < k.pos ? .55 : .3); } if (car.hit > 4) this.spike = Math.max(this.spike, .4); this.last = { race, ph, pos: me?.pos };
    this.spike *= Math.exp(-dt / 2.6); this.joy += (want - this.joy) * Math.min(1, dt * .9);
    // Wherever a car comes past, that part of the crowd gets up: yours, and the nearest of the others.
    const E = eye ?? [car.x, car.y, car.z], hot = [[car.x, car.y, car.z, .5 * clamp(car.speed / 32, 0, 1) + (race ? .12 : 0)]]; if (race) for (const [, c] of race.all.filter(e => !e.me).map(e => [Math.hypot(e.car.x - E[0], e.car.z - E[2]), e.car]).filter(([d]) => d < 260).sort((a, b) => a[0] - b[0])) { if (hot.length > 3) break; if (hot.every(h => Math.hypot(h[0] - c.x, h[2] - c.z) > 22)) hot.push([c.x, c.y, c.z, .45 * clamp(c.speed / 32, 0, 1)]); } this.hot = hot;
  }
  get base() { return clamp(this.joy + this.spike, 0, 1.15); }
  excited(s) { let e = this.base; for (const [x, , z, w] of this.hot) e += w * (1 - smooth(18, 95, Math.hypot(x - s.x, z - s.z))); return clamp(e, 0, 1.2); }
  // What reaches the ear: decibels, how wild it is (0 to 1), and from where (-1 left to 1 right).
  hear(eye, right) {
    let p = 0, wild = 0, side = 0, wide = 0; for (const s of this.stands) { const dx = s.x - eye[0], dz = s.z - eye[2], d2 = dx * dx + dz * dz; if (d2 > 90000) continue; const d = Math.sqrt(d2), e = Math.min(1, this.excited(s)), q = 10 ** ((CALM + (ROARING - CALM) * e) / 10) * s.n / 300 * (15 / Math.max(14, d)) ** 2 * (1 - smooth(200, 300, d)), a = (dx * right[0] + dz * right[2]) / Math.max(14, d); p += q; wild += q * e; side += q * a; wide += q * Math.abs(a); }
    return p < 1 ? { dB: -99, wild: 0, pan: 0 } : { dB: 10 * Math.log10(p), wild: wild / p, pan: side / p };
  }
  // Decibels at the ear -> level in the game, next to an engine that is this loud.
  static mix(dB, vehicle) { return dB < 0 ? -99 : Math.min(-15, ENGINE_FS + (dB - (ENGINE_DB[vehicle] ?? 106)) * SQUEEZE); }

  // ---- sound ---------------------------------------------------------------------------
  async start(ctx, to) {
    this.ctx = ctx; const muffle = this.muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.Q.value = .4; muffle.frequency.value = 9000; muffle.connect(to); const o = {};
    for (const kind of ['murmur', 'roar', 'claps']) { const d = await crowdLoop(kind), b = ctx.createBuffer(1, d.length, 24000); b.copyToChannel(d, 0); const bus = ctx.createGain(); bus.gain.value = 0; bus.connect(muffle);
      const pans = [0, .5].map(at => { const s = ctx.createBufferSource(), p = ctx.createStereoPanner(), g = ctx.createGain(); g.gain.value = .707; s.buffer = b; s.loop = true; s.playbackRate.value = at ? .97 : 1; s.connect(g).connect(p).connect(bus); s.start(0, at * b.duration); return p; }); o[kind] = { bus, pans }; }
    this.voices = o;
  }
  // out: how much of the outside gets in, 0 (windows up) to 1.
  sound(eye, right, vehicle, out, on) {
    const V = this.voices; if (!V) return; const t = this.ctx.currentTime, set = (p, v, k = .12) => p.setTargetAtTime(v, t, k), h = this.hear(eye, right), dB = this.level = Crowd.mix(h.dB, vehicle), g = on && dB > -62 ? 10 ** (dB / 20) / CROWD_RMS * lerp(.32, 1, out) : 0, w = smooth(.25, .8, h.wild);
    set(this.muffle.frequency, lerp(750, 9000, out ** 1.5)); set(V.murmur.bus.gain, g * Math.sqrt(1 - w)); set(V.roar.bus.gain, g * Math.sqrt(w)); set(V.claps.bus.gain, g * .5 * smooth(.3, .75, h.wild)); for (const v of Object.values(V)) v.pans.forEach((p, i) => set(p.pan, clamp(h.pan * .7 + (i ? .55 : -.55), -1, 1)));
    // Now and then somebody whistles, or has brought an air horn.
    if (g > .02 && t > this.next) { this.next = t + .5 + Math.random() * lerp(7, 1.6, h.wild); this.solo(Math.random() < .3 * h.wild, clamp(h.pan + Math.random() * 1.2 - .6, -1, 1), g * CROWD_RMS * (.35 + Math.random() * .6), t + .02); }
  }
  solo(horn, pan, vol, t) {
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner(), long = horn ? .5 + Math.random() * .9 : .25 + Math.random() * .3; p.pan.value = pan; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.setValueAtTime(vol, t + long - .06); g.gain.linearRampToValueAtTime(0, t + long); g.connect(p).connect(this.muffle); const base = horn ? 370 + Math.random() * 90 : 1900 + Math.random() * 700;
    for (const q of horn ? [1, 1.26] : [1]) { const o = c.createOscillator(); o.type = horn ? 'sawtooth' : 'sine'; o.frequency.setValueAtTime(base * q * (horn ? .97 : .8), t); o.frequency.linearRampToValueAtTime(base * q, t + (horn ? .05 : long * .35)); if (!horn) o.frequency.linearRampToValueAtTime(base * (Math.random() < .5 ? 1.35 : .7), t + long); o.connect(g); o.start(t); o.stop(t + long + .02); }
  }
}
