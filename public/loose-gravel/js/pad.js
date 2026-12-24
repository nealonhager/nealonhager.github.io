// Game controllers: finds the one in use, evens out browser differences, knows which pictures its buttons have, and shakes it.
// Button numbers are the browser's "standard" layout: 0 cross, 1 circle, 2 square, 3 triangle, 4 L1, 5 R1, 6 L2, 7 R2, 8 create, 9 options, 10 L3, 11 R3, 12-15 d-pad, 16 PS, 17 touchpad.
const SONY = /054c|dualsense|dualshock|playstation/i;
class Pad {
  constructor() { this.index = -1; this.id = ''; this.used = false; this.was = []; this.b = []; this.v = []; this.axes = [0, 0, 0, 0]; this.dir = -1; this.dirT = 0; this.shakeT = 0; this.shaking = false; }
  get sony() { return SONY.test(this.id); }
  // The button's picture, for HUD text (js/icons.js).
  name(i) { return `[${this.sony ? 's' : 'x'}${i}]`; }
  // Button values 0..1 and four stick axes, in the standard layout.
  static read(p) {
    const v = p.buttons.map(b => Math.max(b.value || 0, b.pressed && !(b.value > 0) ? 1 : 0)), a = p.axes;
    if (p.mapping === 'standard' || !SONY.test(p.id)) return { v, axes: [0, 1, 2, 3].map(i => a[i] || 0) };
    // A PlayStation controller the browser has no layout for: the order the hardware reports.
    const hat = a[9] === undefined || a[9] > 1.05 ? -1 : Math.round((a[9] + 1) * 3.5), on = (...k) => k.includes(hat) ? 1 : 0;
    return { v: [v[1], v[2], v[0], v[3], v[4], v[5], v[6], v[7], v[8], v[9], v[10], v[11], on(7, 0, 1), on(3, 4, 5), on(5, 6, 7), on(1, 2, 3), v[12], v[13]].map(x => x || 0), axes: [a[0] || 0, a[1] || 0, a[2] || 0, a[5] || 0] };
  }
  // Once a frame. False when there is no controller. `used` turns true when it is touched; the game turns it off again on a key or click.
  poll(now) {
    let list = []; try { list = [...navigator.getGamepads?.() ?? []].filter(p => p?.connected && p.buttons.length >= 10); } catch { }
    const all = list.map(p => ({ p, ...Pad.read(p) })), busy = q => q.v.some(x => x > .3) || q.axes.some(x => Math.abs(x) > .45), mine = all.find(q => q.p.index === this.index);
    const q = mine && busy(mine) ? mine : all.find(busy) ?? mine ?? all[0];
    if (!q) { this.pad = null; this.index = -1; this.was = this.b = []; this.v = []; this.axes = [0, 0, 0, 0]; this.dir = -1; this.used = false; return false; }
    const same = q.p.index === this.index; this.pad = q.p; this.index = q.p.index; this.id = q.p.id; if (busy(q)) this.used = true;
    this.v = q.v; this.axes = q.axes; const b = q.v.map(x => x > .3); this.was = same ? this.b : b.map(() => false); this.b = b;
    // Menus: d-pad or left stick, repeating while held. 0 up, 1 down, 2 left, 3 right.
    const [x, y] = q.axes, d = [12, 13, 14, 15].findIndex(i => b[i]), dir = d >= 0 ? d : Math.max(Math.abs(x), Math.abs(y)) < .55 ? -1 : Math.abs(y) >= Math.abs(x) ? (y < 0 ? 0 : 1) : x < 0 ? 2 : 3;
    this.nav = -1; if (dir !== this.dir) { this.dir = dir; this.dirT = now + 400; this.nav = dir; } else if (dir >= 0 && now >= this.dirT) { this.dirT = now + 110; this.nav = dir; }
    return true;
  }
  hit(i) { return !!this.b[i] && !this.was[i]; }
  // Stick with a dead zone in the middle, and finer control near it.
  stick(i, dead = .1, curve = 1.4) { const a = this.axes[i], m = Math.abs(a); return m <= dead ? 0 : Math.sign(a) * Math.min(1, (m - dead) / (1 - dead)) ** curve; }
  trigger(i) { const x = this.v[i] || 0; return x < .04 ? 0 : Math.min(1, (x - .04) / .92); }
  // low: the heavy motor, high: the light one. Call it every frame; it tops up the motors ten times a second.
  rumble(low, high, now) {
    const m = this.pad?.vibrationActuator; if (!m?.playEffect) return; const on = low > .02 || high > .02;
    if (on ? now < this.shakeT : !this.shaking) return; this.shakeT = now + 100; this.shaking = on;
    try { (on ? m.playEffect('dual-rumble', { startDelay: 0, duration: 180, strongMagnitude: Math.min(1, low), weakMagnitude: Math.min(1, high) }) : m.reset())?.catch?.(() => { }); } catch { }
  }
}
