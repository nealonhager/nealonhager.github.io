// What stands around the Grand Prix circuit (js/circuit.js), and what its road looks like. Same rules as ITEMS in js/scenery.js: x across, y up from the foot, z along the yaw.
SCENERY_LAYERS.push('track', 'curb', 'garage3');
GROUND_LAYERS.push('track', 'curb'); SHINY_LAYERS.push('track');
{
const paint = sceneryTextures;
sceneryTextures = (px, draw, shade, wn) => {
  paint(px, draw, shade, wn);
  // Dark, with white edges, and darker still where everybody puts their tyres.
  px('track', (x, y) => { if (x < 2 || x > 61) return [226, 224, 216]; const u = x / 63, rub = Math.exp(-(((u - .36) / .09) ** 2)) + Math.exp(-(((u - .64) / .09) ** 2)); return shade([84, 85, 92], (.82 + .16 * wn(x, y, 2, 101) + .2 * wn(x, y, 16, 102)) * (1 - .2 * rub)); });
  px('curb', (x, y) => shade(y < 32 ? [206, 44, 38] : [236, 234, 226], .9 + .14 * wn(x, y, 4, 103)));
  draw('garage3', g => { g.fillStyle = '#d8dade'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#20232c'; g.fillRect(5, 12, 54, 52); g.fillStyle = '#3a4152'; g.fillRect(9, 34, 14, 30); g.fillRect(41, 34, 14, 30); g.fillStyle = '#f4e8b8'; g.fillRect(12, 15, 40, 3); g.fillStyle = '#e4572e'; g.fillRect(0, 5, 64, 4); }, (x, y, r, g, b) => r > 238 && g > 225 && b < 200);
};
const TEAMS = [[206, 30, 34], [30, 60, 140], [250, 130, 30], [40, 130, 90], [236, 236, 232], [40, 150, 200], [240, 196, 40]], STEEL = [168, 172, 178];
Object.assign(ITEMS, {
  // A length of barrier along the item's z. y1: how high the ground is at the other end.
  armco(k, o) {
    const L = o.L + .05, d = o.y1 - o.y, side = (x, y0, y1, c) => k.quad([x, d + y1, L], [x, y1, 0], [x, y0, 0], [x, d + y0, L], T.white, c), top = (y, w, c) => k.quad([w, d + y, L], [-w, d + y, L], [-w, y, 0], [w, y, 0], T.white, c);
    if (o.tyres) { const c = (o.n >> 1) % 3; for (const [y0, y1, q] of [[-.8, .42, grey(40)], [.42, .8, c === 0 ? [214, 46, 40] : c === 1 ? [236, 236, 230] : [40, 80, 170]], [.8, 1.2, grey(48)]]) for (const x of [.45, -.45]) side(x, y0, y1, tone(q, x > 0 ? 1 : .8)); top(1.2, .45, grey(66)); return; }
    for (const x of [.1, -.1]) { side(x, .15, .5, tone(STEEL, x > 0 ? 1 : .8)); side(x, .62, .98, tone(STEEL, x > 0 ? 1.06 : .85)); } k.box(-.08, -.9, -.08, .08, 1, .08, T.white, grey(110)); top(.98, .1, grey(200));
  },
  pitwall(k, o) { k.box(-.25, -.6, 0, .25, 1.1, o.L, T.white, grey(226)); for (const x of [.27, -.27]) k.quad([x, .85, 0], [x, .85, o.L], [x, .35, o.L], [x, .35, 0], T.white, TEAMS[(o.n + 40) % 7]); if (o.n % 2 === 0) { k.bar([-1.6, 0, 8], [-1.6, 2.5, 8], .05, STEEL); k.bar([-1.6, 0, 12], [-1.6, 2.5, 12], .05, STEEL); k.box(-2.3, 2.5, 7.4, -.4, 2.6, 12.6, T.white, TEAMS[(o.n + 40) % 7]); k.box(-1.1, .9, 8.2, -.6, 1.5, 11.8, T.white, grey(40)); } },
  garages(k, o) {
    k.walls(40, 12, -1, 4.4, T.white, grey(214)); for (let i = 0; i < 5; i++) k.quad([-20 + i * 8 + 8, 4.3, 6.03], [-20 + i * 8, 4.3, 6.03], [-20 + i * 8, 0, 6.03], [-20 + i * 8 + 8, 0, 6.03], T.garage3);
    k.box(-20, 4.4, -6, 20, 4.8, 8, T.white, TEAMS[o.n % 7]); k.walls(40, 9, 4.8, 8, T.glassy, [255, 255, 255], 10, 6, 0, -1); k.box(-20.4, 8, -6.4, 20.4, 8.5, 5, T.white, grey(232)); for (const e of [-1, 1]) k.bar([e * 19.6, 4.8, 7.6], [e * 19.6, 8, 4.8], .1, STEEL); for (let x = -19.6; x < 19; x += 4.9) k.bar([x, 5.8, 7.8], [x + 4.9, 5.8, 7.8], .04, STEEL);
  },
  racetower(k) { k.walls(9, 9, -1, 18, T.white, grey(226)); k.walls(9.1, 9.1, 3, 17, T.glassy, [255, 255, 255], 9, 7); k.walls(13, 13, 18, 22.5, T.glassy, [255, 255, 255], 9, 5); k.box(-7, 22.5, -7, 7, 23.4, 7, T.white, [206, 30, 34]); k.lid(13, 13, 18, T.white, grey(180)); k.bar([0, 23, 0], [0, 32, 0], .14, STEEL); k.quad([0, 32, 0], [4.4, 31.8, .4], [4.4, 29.4, .4], [0, 29.6, 0], T.finish); },
  raceTruck(k, o) { const c = hue(TEAMS, o.tint); k.box(-1.3, .9, -7, 1.3, 3.9, 4, T.white, c); k.box(-1.31, 1.9, -7.01, 1.31, 2.5, 4.01, T.white, tone(c, .6)); k.box(-1.2, .5, 4.5, 1.2, 3.1, 7, T.white, tone(c, .9)); k.box(-1.1, 1.8, 6.4, 1.1, 2.8, 7.03, T.white, [40, 52, 68]); for (const z of [-5.6, -4.4, 5.8]) for (const e of [1, -1]) k.box(e * 1.1 - .2, 0, z - .5, e * 1.1 + .2, 1, z + .5, T.white, grey(30)); },
  board(k, o) { for (const x of [-.5, .5]) k.bar([x, -.5, 0], [x, 1, 0], .05, STEEL); k.box(-.75, .9, -.05, .75, 2.1, .05, T.white, grey(240)); const n = o.d / 50; for (let i = 0; i < n; i++) for (const z of [-.06, .06]) k.quad([-.6, 1.95 - i * .36, z], [.6, 1.95 - i * .36, z], [.6, 1.73 - i * .36, z], [-.6, 1.73 - i * .36, z], T.white, [214, 40, 36]); },
  startline(k, o) { const n = 24, w = o.w * 2 / n; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const x = -o.w + i * w, z = -.95 + j * w; k.quad([x + w, .09, z + w], [x, .09, z + w], [x, .09, z], [x + w, .09, z], T.white, (i + j) & 1 ? grey(34) : grey(240)); } },
  slot(k) { const f = (x0, z0, x1, z1) => k.quad([x1, .09, z1], [x0, .09, z1], [x0, .09, z0], [x1, .09, z0], T.white, grey(236)); f(-1.25, 2.6, 1.25, 2.8); f(-1.25, 1.2, -1.07, 2.6); f(1.07, 1.2, 1.25, 2.6); },
});
}
