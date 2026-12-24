// The Proving Ground: flat, empty and measured, for getting a car right. Everything is in real metres here.
{
const inBox = (x, z, x0, z0, x1, z1) => x > x0 && x < x1 && z > z0 && z < z1;
// Kickers on the big pan, driven towards +z: [x, z of the lip, height, length].
const KICKERS = [[210, -120, 1.2, 9], [350, -120, 2.5, 14], [490, -120, 4, 24]];
const ring = (cx, cz, r, n = 16) => Array.from({ length: n }, (_, i) => [cx + Math.sin(i / n * 6.2832) * r, cz + Math.cos(i / n * 6.2832) * r]);
MAPS.push({
  id: 'proving', at: [42.57, -83.69, 'Milford, Michigan'], half: 1216, name: 'Proving Ground', blurb: 'Flat, empty and measured. F2 sets up the car', sky: 0, skies: skies({}, {}, { lights: 1 }), knock: 'cone', fans: false, weather: { clear: 1 },
  height: () => 20,
  roads: [
    { name: 'Handling Circuit', closed: true, half: 6.5, pts: [[-900, -700], [-500, -760], [-250, -620], [-300, -400], [-520, -330], [-480, -150], [-250, -60], [-260, 180], [-480, 260], [-700, 120], [-800, 330], [-620, 520], [-760, 700], [-980, 560], [-1000, 100], [-960, -350]] },
    { name: 'Drag Strip', half: 9, pts: [[950, -1000], [950, -500], [950, 0], [950, 500], [950, 1000]] },
    { name: 'Skid Pad', closed: true, half: 7, pts: ring(350, -650, 60) },
    { name: 'Rally Loop', closed: true, half: 5, pts: [[50, 250], [350, 200], [650, 260], [720, 500], [640, 780], [350, 850], [40, 780], [-60, 520]] },
  ],
  surf: r => r.id === 3 ? 'gravel' : 'tarmac',
  after(w, h, x, z) { for (const [X, Z, H, L] of KICKERS) { const f = (z - Z + L) / L, e = Math.abs(x - X); if (f > 0 && f <= 1 && e < 13) h += H * f * f * (1 - smooth(8, 13, e)); } return h; },
  ground: { tarmac: 'concrete', pavement: 'stripes' },
  natural: (w, x, z) => KICKERS.some(([X, Z, , L]) => inBox(x, z, X - 10, Z - L - 1, X + 10, Z + 1)) ? 'pavement' : inBox(x, z, 130, -350, 570, 60) ? 'tarmac' : inBox(x, z, 200, 380, 500, 660) ? 'gravel' : inBox(x, z, 610, -430, 860, -200) ? 'snow' : inBox(x, z, 610, -180, 860, 60) ? 'ice' : 'grass',
  forest: () => 0, marks: [],
  colour(w, x, z) { return { tarmac: [92, 92, 100], pavement: [228, 87, 46], gravel: [160, 134, 100], snow: [226, 232, 240], ice: [170, 206, 224], grass: [104, 134, 72] }[this.natural(w, x, z)]; },
  stages: [['Handling Circuit', 0, 6, 4, 'Fast, slow, and everything between'], ['Standing Km', 1, [950 / G, -900 / G], [950 / G, 100 / G], 'Flat out from a standstill'], ['Rally Loop', 3, 6, 4, 'Gravel and crests']],
  props(w, k) { plant(w, k, { step: 26, chance: (x, z) => this.natural(w, x, z) !== 'grass' || inBox(x, z, 80, -900, 900, 100) ? 0 : .16, kind: () => 0, size: 6, vary: 4, gap: 9 }); },
});
}
