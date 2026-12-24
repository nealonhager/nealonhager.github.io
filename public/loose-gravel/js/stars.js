// The real night sky over the place a world is in: `at` in its map entry. Stars and figures are js/star-data.js, made by map-data/build-stars.mjs.
// Directions are in the world's own axes: +x west, +y up, +z north.
const RAD = Math.PI / 180;
const spin = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
const skyVec = (ra, dec) => [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];
// Greenwich mean sidereal time in degrees, ms: a Date's number. Meeus, Astronomical Algorithms, 12.4.
const sidereal = ms => { const d = ms / 864e5 + 2440587.5 - 2451545, T = d / 36525; return (((280.46061837 + 360.98564736629 * d + .000387933 * T * T) % 360) + 360) % 360; };
// From J2000, which star lists use, to where the wobble of the Earth's axis has put things since. Meeus, 21.3.
function precess(v, ms) {
  const T = (ms / 864e5 + 2440587.5 - 2451545) / 36525, q = RAD / 3600, th = (2004.3109 * T - .42665 * T * T) * q, c = Math.cos(th), s = Math.sin(th), [x, y, z] = spin(v, (2306.2181 * T + .30188 * T * T) * q);
  return spin([x * c - z * s, y, x * s + z * c], (2306.2181 * T + 1.09468 * T * T) * q);
}
// Equator of the day to the ground at lat, lon.
function overhead(v, lat, lon, ms) { return local(spin(v, -(sidereal(ms) + lon) * RAD), lat); }
const local = ([p, e, r], lat) => { const c = Math.cos(lat * RAD), s = Math.sin(lat * RAD); return [-e, p * c + r * s, r * c - p * s]; };
// The same from the Moon, straight from J2000: which way it is turned, from the IAU report on rotational elements, with the largest wobble only (good to about a fifth of a degree).
function overheadMoon(v, lat, lon, ms) {
  const d = ms / 864e5 + 2440587.5 - 2451545, T = d / 36525, E = (125.045 - .0529921 * d) * RAD, ra = 269.9949 + .0031 * T - 3.8787 * Math.sin(E), dec = 66.5392 + .013 * T + 1.5419 * Math.cos(E), W = 38.3213 + 13.17635815 * d + 3.561 * Math.sin(E);
  const [x, y, z] = spin(v, -(90 + ra) * RAD), c = Math.sin(dec * RAD), s = Math.cos(dec * RAD); return local(spin([x, y * c + z * s, z * c - y * s], -(W + lon) * RAD), lat);
}
// Column-major 3x3 for the shader: J2000 direction in, world direction out.
const skyMatrix = (lat, lon, ms, lunar) => new Float32Array([[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap(v => lunar ? overheadMoon(v, lat, lon, ms) : overhead(precess(v, ms), lat, lon, ms)));
// Where the sun is among the stars, to a fraction of a degree.
function sunVec(ms) { const d = ms / 864e5 + 2440587.5 - 2451545, g = (357.528 + .9856003 * d) * RAD, l = (280.46 + .9856474 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD; return [Math.cos(l), Math.sin(l) * Math.cos(e), Math.sin(l) * Math.sin(e)]; }
// The moment a world has got to. day: days and nights since the game began, .0 at sunrise, .5 at sunset. date: today.
// On Earth that is standard time, with sunrise at 6. A day on the Moon takes a month, so there it counts from the sunrise nearest to today.
const LUNATION = 29.530589 * 864e5;
function skyTime(map, day, date) {
  const [lat, lon] = map.at, t = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()); if (!map.lunar) return t + (6 + 24 * day - Math.round(lon / 15)) * 36e5;
  let rise = t; for (let i = 0; i < 4; i++) { const [w, u] = overheadMoon(sunVec(rise), lat, lon, rise); rise -= Math.atan2(u, -w) / (2 * Math.PI) * LUNATION; } return rise + day * LUNATION;
}

const starChart = {
  // [J2000 direction, magnitude, B-V], brightest first
  get stars() { if (this.list) return this.list; const b = Uint8Array.from(atob(STARS.d), c => c.charCodeAt(0)), d = new DataView(b.buffer), out = []; for (let i = 0; i < b.length; i += 6) out.push([skyVec(d.getUint16(i, true) / 65536 * 360, d.getInt16(i + 2, true) / 32767 * 90), b[i + 4] / 25 - 2, b[i + 5] / 80 - .5]); return this.list = out; },
  // Everything as vertices for Gfx.starfield: direction 3, colour 3, size 1. at: where each part starts, and how many.
  mesh() {
    const o = [], at = {}, put = (v, c, s) => o.push(...v, ...c, s), part = (k, fn) => { const n = o.length / 7; fn(); at[k] = [n, o.length / 7 - n]; }, S = this.stars;
    const HUES = [[-.3, [.66, .78, 1]], [.3, [.95, .97, 1]], [.8, [1, .92, .74]], [1.6, [1, .70, .46]]], hue = bv => { let i = 1; while (i < 3 && bv > HUES[i][0]) i++; const [a, p] = HUES[i - 1], [b, q] = HUES[i], f = clamp((bv - a) / (b - a), 0, 1); return p.map((v, j) => lerp(v, q[j], f)); };
    part('lines', () => { for (const [, , , l] of STARS.figures) for (const s of l) for (let i = 1; i < s.length; i++) {       // each stops a little short of its stars
      const a = S[s[i - 1]][0], b = S[s[i]][0], d = Math.acos(clamp(dot(a, b), -1, 1)) / RAD, g = Math.min(.9, d * .22) / d, c = [.17, .27, .46]; put(norm3(a.map((v, j) => lerp(v, b[j], g))), c, 1); put(norm3(b.map((v, j) => lerp(v, a[j], g))), c, 1); } });
    part('stars', () => { for (const [v, m, bv] of S) put(v, hue(bv).map(q => q * clamp(1.3 - .175 * m, .22, 1)), m < .6 ? 3 : m < 2.2 ? 2 : 1); });
    return { v: new Float32Array(o), at };
  },
};
