// The driver: how tense they are, and what comes out of their mouth: whoops, gasps, grunts, screams. The sounds are in js/driver.js.

// Hands out clips so that nothing comes back soon: always one of the half that has been quiet longest. One deck is shared by everybody who draws from it.
class Deck {
  constructor() { this.used = {}; this.n = 0; }
  pick(list) { const l = list.map(k => [this.used[k] ?? -Math.random(), k]).sort((a, b) => a[0] - b[0]), k = l[Math.random() * Math.ceil(l.length / 2) | 0][1]; this.used[k] = ++this.n; return k; }
}
const DECK = new Deck(), numbered = (name, n) => Array.from({ length: n }, (_, i) => `${name} ${i + 1}`);

class Nerves {
  static SAY = {
    gasp: numbered('Gasp', 6), grunt: numbered('Grunt', 6), wince: ['Wince 1', 'Grunt 2', 'Grunt 3', 'Grunt 5'], relief: numbered('Relief', 6), angry: [...numbered('Curse', 8), ...numbered('Mild', 7)], shift: [...numbered('Shift', 6), ...numbered('Shift raw', 2)],
    whoop: numbered('Whoop', 12), stoked: [...numbered('Stoked', 8), ...numbered('Stoked raw', 3)], win: numbered('Win', 3), rush: numbered('Rush', 6), speed: [...numbered('Speed', 10), ...numbered('Speed raw', 3)],
  };
  // What the same things sound like with the blood up: screamed.
  static HOT = {
    gasp: [...numbered('Fear', 6), ...numbered('Fear raw', 3)], relief: numbered('Saved', 4), angry: [...numbered('Rage', 8), ...numbered('Rage raw', 6), ...numbered('Argh', 4)], shift: [...numbered('Missed', 5), ...numbered('Missed raw', 3), 'Argh 1', 'Argh 2'],
  };
  // play(key, gain, rate) starts a clip and returns its length in seconds, or 0. busy(): the co-driver is talking.
  constructor(play, busy) { Object.assign(this, { play, busy, tense: 0, next: null, until: 0, calm: 0, rest: {}, time: 0, clean: false, off: 0, slide: 0, fast: 0, quick: 0, racing: false, flying: false, whooped: false, mutter: 30 }); }
  jolt(v) { this.tense = Math.min(1, this.tense + v); }
  // Blood up: above 75 mph, or from 45 in a race. fast lags behind the speed, so it still counts just after a crash.
  get hot() { return this.fast > (this.racing ? 20 : 33); }
  // Has the word, or is about to: the co-driver leaves it to them.
  get holding() { return this.time < this.until || !!this.next; }
  // why rests for about that many seconds after it has come up, and for a third of that when the dice (chance) say no: this is asked on every frame, so
  // without it a small chance would come true within moments. big: also when something has only just been said.
  may(why, rest, chance, big) {
    if (this.time < (this.rest[why] || 0) || !big && this.time < this.calm) return false; const yes = Math.random() < chance;
    this.rest[why] = this.time + rest * (yes ? .8 + Math.random() * .5 : .33); return yes;
  }
  speak(what, hot = this.hot) { const l = hot && Nerves.HOT[what] || Nerves.SAY[what], n = this.play(DECK.pick(this.clean ? l.filter(k => !/Curse|raw/.test(k)) : l), hot ? 1.7 : 1.35, .96 + Math.random() * .08); this.until = this.time + n + (n && .25); this.calm = this.until + (n && 8); return n > 0; }
  // At once, whatever the co-driver is saying: a gasp or a grunt is not something you plan.
  blurt(why, rest, what, chance = 1, big = false) { return this.time >= this.until && this.may(why, rest, chance, big) && this.speak(what); }
  // In a moment, once the co-driver has finished; forgotten if that takes too long.
  later(why, rest, what, delay, chance = 1, big = false) { if (this.may(why, rest, chance, big)) this.next = { what, hot: this.hot, at: this.time + delay, end: this.time + delay + 3 }; }
  finish(good) { this.next = null; this.later('end', 0, good ? 'win' : 'angry', 1.8, 1, true); }
  wrecked() { this.next = null; this.fast = 99; this.jolt(1); this.later('crash', 9, 'angry', .7, 1, true); }
  splash() { this.jolt(.6); this.next = null; this.blurt('splash', 1, 'gasp', 1, true); this.later('wet', 9, 'angry', 1.8, 1, true); }
  scare() { this.jolt(.6); this.blurt('near', 30, 'gasp', 1, true); }
  // A gear change that went wrong, from Gearbox below.
  botched() { this.blurt('shift', 14, 'shift', 1, true); }
  // hit: speed into something, landed: seconds in the air, gap: metres to the nearest solid thing.
  step(dt, { speed, slide, air, hit, landed, gap, racing, road, night, quiet }) {
    this.time += dt; this.racing = racing; const t = this.time; this.fast = Math.max(speed, this.fast - 14 * dt);
    const want = clamp(clamp((speed - 14) / 40, 0, 1) * .55 + (racing ? .18 : 0) + slide * .3 + (night ? .06 : 0) + (air > .3 ? .3 : 0), 0, 1); this.tense += (want - this.tense) * (1 - Math.exp(-dt * (want > this.tense ? .5 : .09)));
    if (quiet) { this.next = null; this.flying = this.whooped = false; this.slide = 0; return; }
    if (hit > 5.5) { this.jolt(.5); this.whooped = false; this.next = null; this.blurt('hit', 3, 'grunt', 1, true); this.later('crash', 9, 'angry', 1.3, .85, true); } else if (hit > 2.2) { this.jolt(.2); this.blurt('knock', 10, 'wince', .6); }
    // Off the ground: a whoop, and if it was a big one some more joy after the landing. Then they are used to it for half a minute.
    if (air > .55 && speed > 12 && !this.flying) { this.flying = true; this.jolt(.25); this.whooped = this.blurt('air', 28, 'whoop', 1, true); }
    if (landed) { if (landed > 1.1 && this.whooped && !hit) this.later('big', 0, 'stoked', .7, .55, true); else if (landed > 1) this.blurt('land', 35, 'grunt', .6); this.whooped = false; }
    if (!air) this.flying = false;
    if (gap < .8 && speed > 19 && !hit) { this.jolt(1.5 * dt); if (this.blurt('near', 30, 'gasp', .6)) this.later('close', 45, 'relief', 1, .35, true); }
    // A big slide: joy or relief when it was caught, neither when it ended in a spin.
    if (slide > .55 && speed > 15 && !air) this.slide += dt; else if (this.slide && slide < .3) { if (this.slide > .8 && speed > 12 && !hit) this.later('caught', 50, Math.random() < .5 ? 'relief' : 'whoop', .3, .5); this.slide = 0; }
    if (speed < 2.5 && this.fast > 11 && !hit && slide > .1) { this.fast = 0; this.later('spun', 12, 'angry', .5, .9); }
    // Flat out, from 130 mph: screaming for joy, and the faster the more often.
    this.quick = speed > 58 && !air ? this.quick + dt : 0; if (this.quick > 1.5) this.blurt('speed', clamp(50 - (speed - 58) * .8, 22, 50), 'speed');
    this.off = !road && speed > 9 && !air ? this.off + dt : 0; if (racing && this.off > 1.2) this.later('off', 35, 'angry', .2, .7);
    if (racing && this.tense > .5 && (this.mutter -= dt) < 0) { this.mutter = 60 + Math.random() * 40; this.later('rush', 20, 'rush', 0); }
    const n = this.next; if (n && t >= n.at) { if (t > n.end) this.next = null; else if (!this.busy() && t >= this.until) { this.next = null; this.speak(n.what, n.hot); } }
  }
}

// Notices gear changes that went wrong: a lower gear that the engine refuses because it would over-rev, a higher one so early that it bogs down,
// and sitting on the limiter with a gear left to go to. The first two only after your own hand was on the lever.
class Gearbox {
  constructor() { this.ask = null; this.pinned = 0; }
  shift(d, t) { this.ask = t.gear > 0 && !t.shifting && (d > 0 ? t.gear < t.gears : t.gear > 1) ? { d, from: t.gear, age: 0, took: false } : null; }
  // t: engine telemetry. True once for every mistake.
  step(dt, t, { gas, speed, air, own }) {
    const top = t.redline || 1, q = this.ask; let bad = false;
    this.pinned = own && !air && gas > .6 && speed > 6 && !t.shifting && t.gear > 0 && t.gear < t.gears && (t.limiter || t.rpm > top * .985) ? this.pinned + dt : Math.max(0, this.pinned - 3 * dt);
    if (this.pinned > .9) { this.pinned = 0; bad = true; }
    if (q) {
      q.age += dt; if (t.shifting || t.gear !== q.from) q.took = true;
      if (!q.took && q.age > .15) { this.ask = null; if (q.d < 0 && speed > 4) bad = true; }
      else if (q.took && !t.shifting) { q.done = (q.done || 0) + dt; if (q.done > .3) { this.ask = null; if (q.d > 0 && gas > .6 && speed > 3 && !air && t.rpm < t.idle + .2 * (top - t.idle)) bad = true; } } else if (q.age > 3) this.ask = null;
    }
    return bad;
  }
}
