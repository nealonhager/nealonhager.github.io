// Northern lights now and then: one night in ten has them, and you see them where there is a lot of snow around. (Frozen North has its own every night, in its sky in js/maps.js.)
const AURORA = { chance: .1, snow: .5, keep: .35, fade: 12 };      // odds per night; share of the land around that has to be white, to begin and to go on; seconds to come and go
const RINGS = [[0, 0]]; for (const r of [70, 160, 280]) for (let i = 0; i < 8; i++) RINGS.push([Math.sin(i * .785 + r) * r, Math.cos(i * .785 + r) * r]);
// How much of the land around x, z is snow or ice, 0 to 1.
const snowAround = (w, x, z) => RINGS.filter(([a, b]) => /snow|ice/.test(w.natural(x + a, z + b, w.terrain(x + a, z + b)))).length / RINGS.length;
class Aurora {
  constructor() { this.enter(); }
  enter() { this.day = null; this.lucky = this.snowy = false; this.a = this.look = 0; }
  // day: number of the day, dark: 0 to 1. The draw is once a night, so driving in and out of the snow does not change it.
  step(dt, w, x, z, day, dark) {
    if (day !== this.day) { this.day = day; this.lucky = Math.random() < AURORA.chance; }
    if (this.lucky && dark > .5 && (this.look -= dt) <= 0) { this.look = 1; this.snowy = snowAround(w, x, z) >= (this.snowy ? AURORA.keep : AURORA.snow); }
    this.a = clamp(this.a + (this.lucky && this.snowy ? dt : -dt) / AURORA.fade, 0, 1);
    this.now = smooth(0, 1, this.a) * smooth(.5, 1, dark);
  }
  // The same sky with the lights in it, and fewer clouds in front of them.
  sky(s) { return this.now > s.aurora ? { ...s, aurora: this.now, cloud: lerp(s.cloud, Math.min(s.cloud, .3), this.now) } : s; }
}
