// The co-driver in the passenger seat, and the iPad they hold: it plays your own videos from a folder on this computer, on a very small screen.
const VIDEO_FILE = /\.(mp4|m4v|webm|mkv|mov|ogv)$/i;
// Works like the radio (js/radio.js), subfolders and all, only in order instead of shuffled, and with a picture.
class Tablet extends Radio {
  constructor(store, o) {
    super(store, { key: 'ipad', files: VIDEO_FILE, noun: 'videos', startIn: 'videos', wake: 'Press [,] for the iPad', shuffle: false, el: Object.assign(document.createElement('video'), { playsInline: true, disableRemotePlayback: true }), ...o });
    this.el.addEventListener('loadeddata', () => { if (this.url && !this.el.videoWidth) this.broken(); });          // sound but no picture: a codec the browser does not have
    this.c = document.createElement('canvas'); this.c.width = 128; this.c.height = 96; this.g = this.c.getContext('2d'); this.shown = 0; this.logo = { x: 40, y: 30, u: 21, v: 16, c: 0 };
  }
  get playing() { return this.on && !!this.url; }
  get tall() { return this.playing && this.el.videoHeight > this.el.videoWidth * 1.1; }
  // Draw the current picture into the texture, 15 times a second at most. Alpha 250 makes it shine in the dark.
  show(gfx, now) {
    const dt = now - this.shown; if (dt >= 0 && dt < 1 / 15) return; this.shown = now; const g = this.g, e = this.el; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#04040a'; g.fillRect(0, 0, 128, 96);
    if (this.playing) { if (e.readyState >= 2 && e.videoWidth) { const t = this.tall, W = t ? 96 : 128, H = t ? 128 : 96, k = Math.min(W / e.videoWidth, H / e.videoHeight), w = e.videoWidth * k, h = e.videoHeight * k; g.save(); g.translate(64, 48); if (t) g.rotate(-Math.PI / 2); g.drawImage(e, -w / 2, -h / 2, w, h); g.restore(); } }
    else { const l = this.logo, s = clamp(dt, 0, .1); l.x += l.u * s; l.y += l.v * s; for (const [p, v, a, b] of [['x', 'u', 21, 107], ['y', 'v', 11, 85]]) if (l[p] < a || l[p] > b) { l[p] = clamp(l[p], a, b); l[v] *= -1; l.c++; } word(g, 'DVD', l.x, l.y, 2, ['#ff5a4a', '#ffd34d', '#4ad070', '#52c8e0', '#c080ff'][l.c % 5]); }
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = 'rgba(0,0,0,.98)'; g.fillRect(0, 0, 128, 96); gfx.picture('ipad', this.c);
  }
}

const MATE = { skin: [214, 164, 128], shirt: [226, 110, 44], sleeve: [214, 98, 38], jeans: [54, 70, 106], hair: [72, 46, 30], shoe: [232, 230, 222] };
// Built once. body: from the hips, head: from the middle of the head, pad: from the middle of the screen, all facing forwards (the screen faces back).
function buildMate() {
  const { skin, shirt, jeans, hair, shoe } = MATE, body = new Mesh(400), head = new Mesh(500), jaw = new Mesh(12), pad = new Mesh(80), W = T.white;
  limb(body, [0, .02, .13], [0, .28, .1], .125, shirt, W, .14); limb(body, [0, .28, .1], [0, .43, .08], .14, shirt, W, .1); limb(body, [.17, .39, .09], [-.17, .39, .09], .06, tone(shirt, .96)); limb(body, [0, .4, .09], [0, .52, .1], .045, tone(skin, .9));
  body.quad([.05, .33, .245], [-.05, .33, .245], [-.05, .23, .262], [.05, .23, .262], W, [250, 244, 228]); limb(body, [.13, .45, .09], [-.1, .04, .25], .02, [30, 30, 36]);
  for (const e of [1, -1]) { limb(body, [e * .08, .07, .14], [e * .11, .1, .53], .08, jeans, W, .062); limb(body, [e * .11, .1, .53], [e * .1, -.27, .62], .058, tone(jeans, .9), W, .045); body.box(e * .1 - .045, -.32, .56, e * .1 + .045, -.25, .76, W, shoe); }
  head.box(-.072, -.1, -.085, .072, .07, .082, W, skin); head.box(-.05, -.122, -.02, .05, -.1, .078, W, tone(skin, .92)); head.box(-.014, -.03, .08, .014, .008, .104, W, tone(skin, 1.05));
  head.box(-.08, .05, -.098, .08, .115, .09, W, hair); head.box(-.08, -.06, -.1, .08, .06, -.05, W, hair); head.box(-.062, .062, .07, .05, .1, .108, W, tone(hair, 1.25));
  const front = (m, x0, y0, x1, y1, z, c) => m.quad([x1, y1, z], [x0, y1, z], [x0, y0, z], [x1, y0, z], W, c);
  for (const e of [1, -1]) { const x = e * .034; front(head, x - .018, .002, x + .018, .028, .084, [250, 250, 246]); front(head, x - .007, .003, x + .007, .019, .086, [36, 30, 30]); front(head, x - .021, .034, x + .021, .043, .086, hair); head.box(e * .088 - .016, -.045, -.035, e * .088 + .016, .035, .035, W, [34, 34, 40]); }
  limb(head, [.09, .02, 0], [.07, .125, 0], .011, [48, 48, 56]); limb(head, [.07, .125, 0], [-.07, .125, 0], .011, [48, 48, 56]); limb(head, [-.07, .125, 0], [-.09, .02, 0], .011, [48, 48, 56]); limb(head, [.095, -.03, .02], [.045, -.082, .112], .005, [48, 48, 56]); head.box(.028, -.092, .1, .052, -.072, .12, W, [30, 30, 34]);
  front(head, -.026, -.066, .026, -.058, .084, [132, 66, 58]); front(jaw, -.024, -.085, .024, -.054, .087, [74, 24, 28]); front(jaw, -.018, -.06, .018, -.054, .089, [246, 244, 236]);
  pad.box(-.145, -.112, 0, .145, .112, .012, W, [196, 198, 206]); front(pad, -.143, -.11, .143, .11, -.001, [16, 16, 20]); pad.quad([.13, .0975, -.003], [-.13, .0975, -.003], [-.13, -.0975, -.003], [.13, -.0975, -.003], T.ipad, grey(255), [0, 0, 1, 0, 1, .75, 0, .75]);
  return { body, head, jaw, pad };
}
// Draws both, in the vehicle's own space. at: { hip, eye } from the cabin. q: { dt, time, lean, shake, talk, stare }. up: 0 the iPad is in their lap, 1 they hold it out for you to see.
class Mate {
  constructor(gfx) { this.gfx = gfx; this.m = Object.fromEntries(Object.entries(buildMate()).map(([k, m]) => [k, gfx.upload(m)])); Object.assign(this, { up: 0, turn: 0, yaw: 0, nod: 0, seen: 0, lean: 0 }); }
  draw(dyn, at, tv, q) {
    const { gfx, m } = this, k = damp(6, q.dt), [hx, hy, hz] = at.hip, E = at.eye; this.up = lerp(this.up, tv.playing ? 1 : 0, k); this.turn = lerp(this.turn, tv.tall ? 1 : 0, k); this.lean = lerp(this.lean, clamp(q.lean, -.16, .16), damp(5, q.dt)); tv.show(gfx, q.time);
    const L = this.lean, B = Mat.trs(hx, hy, hz, 0, 0, L), u = this.up, jig = f => (Math.sin(q.time * f) * .5 + Math.sin(q.time * f * 1.7 + 2) * .5) * (.0025 + q.shake * .02);
    const hi = [clamp(E[0] - .45, hx - .02, hx + .58), E[1] - .14, E[2] + .62], lo = [hx, hy + .235, hz + .47], p = lo.map((v, i) => lerp(v, hi[i], u) + jig(7 + i * 2.3) - (i ? 0 : L * .3)), P = Mat.trs(...p, lerp(0, -.5, u), lerp(-.85, -.16, u), this.turn * Math.PI / 2 + L * .5);
    gfx.draw(m.body, B); gfx.draw(m.pad, P);
    // Watches the screen; looks at you when talking now and then, and when you stare.
    this.seen = q.stare ? this.seen + q.dt : 0; const H = xform(B, [0, .59, .11]), you = this.seen > .7 || q.talk && Math.sin(q.time * 1.3) > .1, to = you ? E : p, d = to.map((v, i) => v - H[i]), a = damp(7, q.dt); this.yaw = lerp(this.yaw, clamp(Math.atan2(d[0], d[2]), -1.35, 1.35), a); this.nod = lerp(this.nod, clamp(Math.atan2(d[1], Math.hypot(d[0], d[2])), -.6, .3), a);
    const M = Mat.trs(...H, this.yaw, this.nod + jig(5), L * .6); gfx.draw(m.head, M); if (q.talk && Math.sin(q.time * 23) + Math.sin(q.time * 15) > -.3) gfx.draw(m.jaw, M);
    // Arms: one hand on each side in their lap; held out, both go under the bottom edge, so that no arm crosses the picture.
    const across = lerp(.142, .11, this.turn), under = lerp(.112, .145, this.turn), c = Math.cos(this.turn * Math.PI / 2), s = Math.sin(this.turn * Math.PI / 2);
    for (const e of [1, -1]) { const X = e * lerp(across, .06, u) - .03 * u, Y = lerp(-.03, -under - .005, u), h = xform(P, [X * c + Y * s, Y * c - X * s, .004]), S = xform(B, [e * .2, .385, .09]), el = S.map((v, i) => (v + h[i]) / 2 + [e * .05, -.09 - .06 * u, -.02][i]); limb(dyn, S, el, .05, MATE.sleeve, T.white, .042); limb(dyn, el, h, .034, MATE.skin, T.white, .026); dyn.box(h[0] - .02, h[1] - .03, h[2] - .022, h[0] + .02, h[1] + .03, h[2] + .022, T.white, tone(MATE.skin, 1.04)); }
  }
}
