// The driver: how tense they are, and the gasps, grunts, breathing and muttering that come out of it. The sounds are in js/driver.js.
class Nerves {
  // play(key, gain, rate) starts a clip and returns its length in seconds, or 0. busy(): the co-driver is talking.
  constructor(play, busy) { Object.assign(this, { play, busy, tense: 0, next: null, until: 0, breathAt: 0, rest: {}, recent: [], time: 0, clean: false, off: 0, slide: 0, fast: 0, flying: false, mutter: 40, puffs: 0, quick: 0 }); }
  static CURSES = ['Curse 1', 'Curse 2', 'Curse 3', 'Curse 4', 'Curse 5', 'Curse 6', 'Curse 7']; static MILD = ['Mild 1', 'Mild 2', 'Mild 3'];
  get curses() { return this.clean ? Nerves.MILD : [...Nerves.CURSES, 'Mild 1', 'Mild 3']; }
  pick(list) { const l = list.filter(k => !this.recent.includes(k)), k = (l.length ? l : list)[Math.random() * (l.length || list.length) | 0]; this.recent = [k, ...this.recent].slice(0, 4); return k; }
  // At once, whatever else is going on: a gasp or a grunt is not something you plan. why rests for a while after it has come up.
  blurt(why, rest, list, chance = 1) { if (this.time < (this.rest[why] || 0) || this.time < this.until || Math.random() > chance) return false; this.rest[why] = this.time + rest; const n = this.play(this.pick(list), 1.35, .96 + Math.random() * .08); this.until = this.time + n + .25; return n > 0; }
  // In a moment, once the co-driver has finished; forgotten if that takes too long.
  later(why, rest, list, delay, chance = 1) { if (this.time < (this.rest[why] || 0) || Math.random() > chance) return; this.rest[why] = this.time + rest; this.next = { list, at: this.time + delay, end: this.time + delay + 3 }; }
  jolt(v) { this.tense = Math.min(1, this.tense + v); }
  // Out of breath: one burst of hard breathing (the clip is four seconds) once the gasp or the grunt is out, and then a good while without.
  puff(rest) { if (this.time < (this.rest.puff || 0)) return; this.rest.puff = this.time + rest; this.puffs = 1; this.breathAt = this.time + .5; }
  finish(good) { this.next = null; this.later('end', 0, good ? ['Relief 1', 'Relief 3'] : this.clean ? ['Mild 1'] : ['Curse 3', 'Curse 5', 'Mild 1'], 1.8); }
  wrecked() { this.next = null; this.jolt(1); this.puff(12); this.later('wreck', 0, this.curses, .7); }
  splash() { this.jolt(.6); this.blurt('splash', 1, ['Gasp 1', 'Gasp 2', 'Gasp 3']); this.later('wet', 5, this.curses, 1.8); }
  // hit: speed into something, landed: seconds in the air, gap: metres to the nearest solid thing.
  step(dt, { speed, slide, air, hit, landed, gap, racing, road, night, quiet }) {
    this.time += dt; const t = this.time; this.fast = Math.max(speed, this.fast - 14 * dt);
    const want = clamp(clamp((speed - 14) / 40, 0, 1) * .55 + (racing ? .18 : 0) + slide * .3 + (night ? .06 : 0) + (air > .3 ? .3 : 0), 0, 1); this.tense += (want - this.tense) * (1 - Math.exp(-dt * (want > this.tense ? .5 : .09)));
    if (quiet) { this.next = null; this.puffs = 0; return; }
    if (hit > 5.5) { this.jolt(.5); this.puff(12); this.blurt('hit', 2, ['Grunt 1', 'Grunt 2', 'Grunt 3']); this.later('crash', 6, this.curses, 1.3, .85); } else if (hit > 2.2) { this.jolt(.2); this.blurt('knock', 4, ['Wince 1', 'Grunt 3', 'Grunt 2'], .7); }
    if (air > .55 && speed > 12 && !this.flying) { this.flying = true; this.jolt(.25); this.blurt('air', 6, ['Gasp 1', 'Gasp 2', 'Gasp 4'], .6); } if (!air) this.flying = false;
    if (landed > .6) { this.blurt('land', 3, ['Grunt 1', 'Grunt 2', 'Grunt 3'], landed > 1 ? 1 : .6); if (landed > 1.3) this.puff(15); if (landed > 1.3) this.later('phew', 12, this.clean ? ['Relief 1', 'Relief 3'] : ['Relief 1', 'Relief 3', 'Curse 6'], 1.2, .6); }
    if (gap < .8 && speed > 19 && !hit) { this.jolt(.3); this.puff(15); if (this.blurt('near', 9, ['Gasp 1', 'Gasp 2', 'Gasp 3', 'Gasp 4'], .8)) this.later('close', 15, ['Relief 1', 'Relief 2', this.clean ? 'Mild 3' : 'Curse 2'], .9, .6); }
    // A big slide: a gasp while it lasts, then either relief or, if it ended in a spin, not.
    if (slide > .55 && speed > 15 && !air) { this.slide += dt; if (this.slide > .3) this.blurt('slide', 11, ['Gasp 1', 'Gasp 3', 'Gasp 4'], .5); } else if (this.slide) { if (this.slide > .8 && speed > 15) this.puff(18); if (this.slide > .5 && speed > 10) this.later('caught', 16, this.clean ? ['Relief 2', 'Relief 1', 'Focus 2'] : ['Relief 2', 'Relief 1', 'Focus 2', 'Curse 1', 'Curse 2', 'Curse 6'], .5, .6); this.slide = 0; }
    if (speed < 2.5 && this.fast > 11 && !hit && slide > .1) { this.fast = 0; this.later('spun', 8, this.curses, .5, .9); }
    // Really fast, for more than a moment: 47 m/s is 105 mph.
    this.quick = speed > 47 ? this.quick + dt : 0; if (this.quick > 1.5) this.puff(30);
    this.off = !road && speed > 9 ? this.off + dt : 0; if (racing && this.off > 1.2) this.later('off', 20, this.curses, .2, .8);
    if (this.tense > .5 && (this.mutter -= dt) < 0) { this.mutter = 35 + Math.random() * 35; this.later('focus', 10, this.clean ? ['Focus 1', 'Focus 2', 'Focus 3'] : ['Focus 1', 'Focus 2', 'Focus 3', 'Curse 2'], 0); }
    const n = this.next; if (n && t >= n.at) { if (t > n.end) this.next = null; else if (!this.busy() && t >= this.until) { this.next = null; this.until = t + this.play(this.pick(n.list), 1.35, .97 + Math.random() * .06) + .4; } }
    // Only when something has set it off (puff, above). One mouth, so never under a word.
    if (this.puffs && t >= this.until && t >= this.breathAt && (!n || n.at - t > 1)) { this.puffs--; const d = this.play('Breath 1', .7 + .5 * this.tense, .9 + this.tense * .2, true); this.breathAt = t + Math.max(.6, d) + .15; }
  }
}
