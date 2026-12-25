// PlayStation-flavoured WebGL2: tiny framebuffer, jittery vertices, affine textures, 15-bit dithering, 64 px textures.
const LAYERS = ['white', 'grass', 'rock', 'snow', 'sand', 'tarmac', 'gravel', 'snowroad', 'pine', 'oak', 'snowpine', 'autumn', 'sakura', 'magic', 'palm', 'deadtree', 'cactus', 'bush', 'juniper', 'bark', 'wall', 'roof',
  'barn', 'wheel', 'bale', 'chev', 'jump', 'start', 'finish', 'fan0', 'fan1', 'fan2', 'water',
  'puff2', 'puff1', 'puff0', 'shade', 'stripes', 'lamp', 'post', 'brake', 'spray', 'glass', 'grille', 'spokes', ...SCENERY_LAYERS,
  'sideL', 'sideR', 'hood', 'roof2', 'front2', 'rear2', 'dash', 'stack', 'fascia', 'vent', 'ipad'];   // from sideL on: repainted per vehicle, 128 px
const T = Object.fromEntries(LAYERS.map((n, i) => [n, i]));

function makeTextures() {
  const N = 64, out = new Uint8Array(N * N * 4 * LAYERS.length), cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const wn = (x, y, s, o = 0) => {                          // tiling value noise
    const p = N / s, i = Math.floor(x / s), j = Math.floor(y / s), u = x / s - i, v = y / s - j, h = (a, b) => hash2((a % p) + o * 77, (b % p) + o * 31);
    return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
  };
  const px = (name, fn) => { const o = T[name] * N * N * 4; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = fn(x, y), k = o + (y * N + x) * 4; out[k] = c[0]; out[k + 1] = c[1]; out[k + 2] = c[2]; out[k + 3] = c[3] ?? 255; } };
  const draw = (name, fn, glow) => {
    g.clearRect(0, 0, N, N); fn(g); const d = g.getImageData(0, 0, N, N).data;
    px(name, (x, y) => { const k = (y * N + x) * 4, a = d[k + 3] > 120 ? 255 : 0, gl = a && glow?.(x, y, d[k], d[k + 1], d[k + 2]); return [d[k], d[k + 1], d[k + 2], gl ? 250 : a]; });
  };
  const shade = (c, k) => c.map(v => clamp(v * k, 0, 255));
  const grain = (c, amt, big, o) => (x, y) => shade(c, 1 - amt / 2 + amt * (wn(x, y, 2, o) * .55 + wn(x, y, big, o + 1) * .45));
  px('white', () => [255, 255, 255]);
  px('grass', (x, y) => { const c = grain([122, 142, 72], .62, 16, 1)(x, y); return hash2(x, y >> 1) > .93 ? shade(c, 1.35) : c; });
  px('rock', (x, y) => shade([138, 130, 122], .58 + .5 * wn(x, y, 16, 3) + .34 * wn(x, (y * 3) % 64, 8, 4) - (wn(x, y, 4, 9) > .78 ? .22 : 0)));
  px('snow', grain([232, 238, 250], .13, 16, 5)); px('sand', grain([214, 194, 142], .2, 8, 6));
  px('water', (x, y) => { const w = wn(x, y, 16, 8) + .5 * wn(x, y, 8, 7); return w > 1.08 ? [150, 200, 214] : shade([42, 98, 132], .75 + w * .35); });
  const ruts = (c, dark, o) => (x, y) => {                    // u runs across the road
    const u = x / 63, rut = Math.exp(-(((u - .3) / .075) ** 2)) + Math.exp(-(((u - .7) / .075) ** 2)), e = smooth(.5, .36, Math.abs(u - .5));
    const s = wn(x, y, 2, o) * .3 + wn(x, y, 8, o) * .25; return shade(c, (.66 + s) * (1 - dark * rut) * (.8 + .2 * e) * (hash2(x, y + o) > .95 ? 1.22 : 1));
  };
  px('gravel', ruts([188, 156, 114], .17, 10)); px('snowroad', ruts([226, 230, 242], .14, 12));
  px('tarmac', (x, y) => { if (x < 3 || x > 60) return [206, 202, 190]; if ((x === 31 || x === 32) && y < 34) return [214, 208, 190]; return grain([88, 88, 94], .34, 8, 14)(x, y); });

  const pine = (name, c, snow) => draw(name, g => {
    g.fillStyle = '#4a3424'; g.fillRect(29, 52, 6, 12);
    for (let t = 0; t < 6; t++) for (let y = 0; y < 15; y++) {
      const Y = t * 9 + y, w = (3 + t * 3.7) * (y / 15) + 1.5; if (Y > 58) continue;
      for (let x = -Math.ceil(w); x <= w; x++) { if (hash2(x + 90, Y + t) > .86 && Math.abs(x) > w - 3) continue; const k = .55 + .5 * hash2(x + 50, Y) - (x > 0 ? .16 : 0) - y * .012; const col = snow && y < 6 + hash2(x, t) * 5 ? shade([236, 242, 255], .7 + k * .3) : shade(c, k + .22); g.fillStyle = `rgb(${col.map(Math.round)})`; g.fillRect(32 + x, Y, 1, 1); }
    }
  });
  pine('pine', [58, 98, 56]); pine('snowpine', [66, 98, 86], true);
  const oak = (name, c) => draw(name, g => {
    g.fillStyle = '#54402c'; g.fillRect(29, 38, 6, 26); g.fillRect(24, 40, 6, 3); g.fillRect(34, 36, 7, 3);
    const R = rng(c[0]); for (let i = 0; i < 520; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 23, x = 32 + Math.cos(a) * r * 1.12, y = 23 + Math.sin(a) * r * .92, col = shade(c, .62 + .5 * R() - (y - 23) / 85 - (x - 32) / 160); g.fillStyle = `rgb(${col.map(Math.round)})`; g.fillRect(x | 0, y | 0, 3, 3); }
  });
  px('bark', (x, y) => shade([255, 255, 255], .74 + .26 * hash2(x >> 1, y >> 4)));
  oak('oak', [104, 138, 58]); oak('autumn', [206, 122, 48]);

  draw('wall', g => {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const k = 214 + hash2(x, y) * 30 | 0; g.fillStyle = `rgb(${k},${k - 5},${k - 18})`; g.fillRect(x, y, 1, 1); }
    g.fillStyle = '#6d5a48'; g.fillRect(0, 58, 64, 6); g.fillStyle = '#5b4030'; g.fillRect(17, 16, 30, 30); g.fillStyle = '#7fa0b4'; g.fillRect(20, 19, 24, 24); g.fillStyle = '#5b4030'; g.fillRect(31, 19, 2, 24); g.fillRect(20, 30, 24, 2);
  }, (x, y, r, gg, b) => b > r + 20);
  px('roof', (x, y) => shade([196, 92, 66], (y % 8 < 2 ? .62 : .86) + hash2((x + (y >> 3) * 4) >> 3, y >> 3) * .3));
  px('barn', (x, y) => y > 58 ? [92, 84, 80] : shade([166, 62, 48], (x % 8 === 0 ? .6 : .86) + hash2(x >> 3, 1) * .2 + hash2(x, y) * .1));
  px('stripes', (x, y) => shade(y % 32 < 16 ? [222, 60, 48] : [240, 236, 226], .9 + hash2(x, y) * .1));
  px('post', (x, y) => y > 10 && y < 26 ? [232, 60, 40] : [222, 220, 210]);
  px('lamp', () => [255, 240, 190, 250]); px('brake', () => [255, 44, 30, 250]); px('shade', () => [14, 13, 18, 128]);
  for (const [n, a] of [['puff2', 200], ['puff1', 118], ['puff0', 56]]) px(n, (x, y) => { const r = Math.hypot(x - 31.5, y - 31.5) / 32 + wn(x, y, 8, 20) * .35 - .12; return [255, 255, 255, r < 1 ? a * (1 - r * r * .6) : 0]; });
  px('spray', (x, y) => [225, 240, 250, hash2(x >> 2, y >> 2) > .55 && Math.hypot(x - 32, y - 32) < 30 ? 255 : 0]);

  px('glass', (x, y) => y < 2 ? [120, 150, 156, 255] : [196, 222, 232, (x + y) % 40 < 7 ? 58 : (x + y) % 40 > 32 && (x + y) % 40 < 35 ? 44 : 0]); px('vent', (x, y) => x < 3 || x > 60 || y < 4 || y > 59 ? [96, 96, 104] : y % 10 < 5 ? [22, 22, 26] : [52, 52, 58]); px('grille', (x, y) => y % 8 < 3 || x % 16 < 2 ? [26, 26, 30] : [78, 80, 88]);
  px('spokes', (x, y) => { const q = Math.hypot(x - 31.5, y - 31.5), a = Math.atan2(y - 31.5, x - 31.5); return q > 25 ? [26, 26, 28] : q > 21 ? [190, 192, 200] : q < 5 ? [150, 150, 156] : Math.abs(Math.sin(a * 5)) < .16 ? [200, 200, 206] : [0, 0, 0, 0]; });

  sceneryTextures(px, draw, shade, wn);
  const D = '#17171c';
  draw('wheel', g => { g.fillStyle = '#191a1e'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e8e6da'; g.beginPath(); g.arc(32, 32, 20, 0, 7); g.fill(); g.fillStyle = '#4b4d55'; for (let i = 0; i < 5; i++) { const a = i * 1.2566; g.beginPath(); g.arc(32 + Math.cos(a) * 12, 32 + Math.sin(a) * 12, 5, 0, 7); g.fill(); } });
  px('bale', (x, y) => shade([214, 178, 84], .68 + .42 * hash2(x >> 2, y) - (y % 21 < 2 ? .3 : 0)));
  draw('chev', g => { g.fillStyle = '#e23b2a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fbf7ea'; for (const o of [2, 34]) { g.beginPath(); g.moveTo(o + 14, 4); g.lineTo(o + 27, 4); g.lineTo(o + 13, 32); g.lineTo(o + 27, 60); g.lineTo(o + 14, 60); g.lineTo(o, 32); g.fill(); } });
  draw('jump', g => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, 64, 64); g.fillStyle = D; g.fillRect(4, 4, 56, 56); g.fillStyle = '#f2c230'; g.fillRect(7, 7, 50, 50); g.fillStyle = D; g.beginPath(); g.moveTo(32, 12); g.lineTo(52, 34); g.lineTo(39, 34); g.lineTo(39, 52); g.lineTo(25, 52); g.lineTo(25, 34); g.lineTo(12, 34); g.fill(); });
  const banner = (name, text, bg, fg) => draw(name, g => {
    g.fillStyle = bg; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) & 1 ? '#111' : '#f6f4ea'; g.fillRect(i * 4, j < 2 ? j * 4 : 48 + j * 4, 4, 4); }
    g.fillStyle = fg; const w = text.length * 6 - 1, s = 58 / w; for (let i = 0; i < text.length; i++) glyph(text[i], (x, y) => g.fillRect(Math.round(3 + (i * 6 + x) * s), 13 + y * 5, Math.ceil(s * 1.05), 5));
  });
  banner('start', 'START', '#1d7a4b', '#fff8dc'); banner('finish', 'FINISH', '#c8321f', '#fff8dc');
  [['#d8433a', '#2f3e66'], ['#e9b930', '#40352f'], ['#3a8fb0', '#5a5348']].forEach(([a, b], i) => draw('fan' + i, g => { g.fillStyle = b; g.fillRect(24, 38, 7, 26); g.fillRect(33, 38, 7, 26); g.fillStyle = a; g.fillRect(21, 18, 22, 22); g.fillRect(12, 4 + i * 4, 6, 20); g.fillRect(12, 18, 12, 6); g.fillRect(43, 18, 6, 18); g.fillStyle = '#d9a37e'; g.fillRect(26, 6, 12, 12); g.fillRect(12, i * 4, 6, 6); g.fillStyle = b; g.fillRect(25, 3, 14, 5); }));
  return out;
}

// Textures are drawn at 64 px and stored at 128, so liveries and dashboards can have the finer grid.
function double(a) { const n = LAYERS.length, i = new Uint32Array(a.buffer), o = new Uint32Array(128 * 128 * n); for (let l = 0; l < n; l++) for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) o[(l * 128 + y) * 128 + x] = i[(l * 64 + (y >> 1)) * 64 + (x >> 1)]; return new Uint8Array(o.buffer); }

// What a kind of ground looks like from so far away that its texture blurs into one colour. The simple land beyond the whole land is painted with it, so that the two match.
let LAYER_MEAN = null;
const averages = px => { const n = px.length / LAYERS.length; LAYER_MEAN = LAYERS.map((_, l) => { const s = [0, 0, 0]; let k = 0; for (let i = l * n; i < (l + 1) * n; i += 4) if (px[i + 3] > 120) { s[0] += px[i]; s[1] += px[i + 1]; s[2] += px[i + 2]; k++; } return s.map(v => v / (k || 1)); }); return px; };
const farGround = (map, kind) => { const c = LAYER_MEAN?.[T[map.ground?.[kind] ?? kind] ?? T.grass], t = map.tint?.[kind] ?? [1, 1, 1], g = kind === 'grass' ? [1.05, 1.03, .85] : [1, 1, 1]; return c ? c.map((v, i) => v * t[i] * g[i]) : [128, 128, 92]; };
class Mesh {                                                // triangle soup: position, uv, colour + texture layer
  constructor(cap = 600) { this.n = 0; this.grow(cap); }
  grow(cap) { const o = this.u; this.buf = new ArrayBuffer(cap * 24); this.f = new Float32Array(this.buf); this.u = new Uint8Array(this.buf); if (o) this.u.set(o); this.cap = cap; }
  v(p, u, v, c, layer) {
    if (this.n >= this.cap) this.grow(this.cap * 2);
    const k = this.n * 6, b = this.n * 24 + 20, f = this.f, q = this.u; f[k] = p[0]; f[k + 1] = p[1]; f[k + 2] = p[2]; f[k + 3] = u; f[k + 4] = v;
    q[b] = clamp(c[0], 0, 255); q[b + 1] = clamp(c[1], 0, 255); q[b + 2] = clamp(c[2], 0, 255); q[b + 3] = layer; this.n++;
  }
  // Which way each triangle faces, for every corner. Triangles in this.skin (first, end) lie on the ground: they face up, and twice the length says so.
  faces() {
    const n = this.n, f = this.f, o = new Float32Array(n * 3), [s0, s1] = this.skin ?? [0, 0];
    for (let i = 0; i + 2 < n; i += 3) {
      const a = i * 6, X = f[a], Y = f[a + 1], Z = f[a + 2], ux = f[a + 6] - X, uy = f[a + 7] - Y, uz = f[a + 8] - Z, vx = f[a + 12] - X, vy = f[a + 13] - Y, vz = f[a + 14] - Z, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, r = Math.sqrt(x * x + y * y + z * z) || 1, l = i >= s0 && i < s1 && Math.abs(y) > r * .1 ? r * Math.sign(y) / 2 : r;
      for (let k = i * 3; k < i * 3 + 9; k += 3) { o[k] = x / l; o[k + 1] = y / l; o[k + 2] = z / l; }
    }
    return o;
  }
  // corners in order around the quad; uv defaults to the full texture with a at the top left
  quad(a, b, c, d, layer, col = [255, 255, 255], uv = [0, 0, 1, 0, 1, 1, 0, 1], cols) {
    const P = [a, b, c, d]; for (const i of [0, 1, 2, 0, 2, 3]) this.v(P[i], uv[i * 2], uv[i * 2 + 1], cols ? cols[i] : col, layer);
  }
  tri(a, b, c, layer, col = [255, 255, 255], uv = [0, 0, 1, 0, .5, 1]) { [a, b, c].forEach((p, i) => this.v(p, uv[i * 2], uv[i * 2 + 1], col, layer)); }
  box(x0, y0, z0, x1, y1, z1, layer, c = [255, 255, 255], M = null, tile = 1) {
    const q = (x, y, z) => M ? xform(M, [x, y, z]) : [x, y, z], s = k => c.map(v => v * k), U = [0, 0, tile, 0, tile, 1, 0, 1];
    this.quad(q(x0, y1, z0), q(x1, y1, z0), q(x1, y0, z0), q(x0, y0, z0), layer, s(.78), U); this.quad(q(x1, y1, z1), q(x0, y1, z1), q(x0, y0, z1), q(x1, y0, z1), layer, s(.86), U);
    this.quad(q(x0, y1, z1), q(x0, y1, z0), q(x0, y0, z0), q(x0, y0, z1), layer, s(.66), U); this.quad(q(x1, y1, z0), q(x1, y1, z1), q(x1, y0, z1), q(x1, y0, z0), layer, s(.94), U);
    this.quad(q(x0, y1, z0), q(x0, y1, z1), q(x1, y1, z1), q(x1, y1, z0), layer, s(1.05), U);
  }
}

const DITHER = `
const mat4 B=mat4(0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float bayer(vec2 p){ivec2 i=ivec2(p)&3;return (B[i.x][i.y]+.5)/16.;}
vec3 psx(vec3 c,vec2 p){return floor(clamp(c,0.,1.)*31.+bayer(p))/31.;}`;

// Clouds: how much of one there is in this direction. The stars ask too, to hide behind them.
const CLOUDS = `uniform float uTime,uCloud;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float cloud(vec3 d){vec2 q=d.xz/(max(d.y,0.)+.12)*1.6+uTime*.006;float k=n(q)*.55+n(q*2.1)*.3+n(q*4.3)*.15;return floor(smoothstep(.5,.72,k)*4.)/4.*uCloud;}`;
const isLayer = names => { const l = names.map(n => T[n]).filter(n => n !== undefined).sort((a, b) => a - b), runs = []; for (const n of l) if (runs.length && n === runs.at(-1)[1] + 1) runs.at(-1)[1] = n; else runs.push([n, n]); return runs.map(([a, b]) => `vL>${a - .5}&&vL<${b + .5}`).join('||'); };      // GLSL: is this one of these layers?

class Gfx {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw Error('WebGL2 is not available in this browser.');
    this.canvas = canvas; this.wobble = true;      // PlayStation wobble: corners jump to whole pixels and textures bend
    this.main = this.program(`#version 300 es
      in vec3 aPos;in vec2 aUV;in vec4 aCol;in vec3 aFace;uniform mat4 uVP,uM;uniform vec2 uRes,uScroll;uniform vec3 uCam,uSide,uTop;uniform float uWarp,uDeep,uSnap,uBeat,uJoy;uniform vec4 uHot[4];
      out vec3 vT;out vec3 vC;out vec3 vP;flat out float vL;
      void main(){vec4 w=uM*vec4(aPos,1.);vP=w.xyz-uCam;vL=floor(aCol.a*255.+.5);vC=aCol.rgb;
        if(vL>${T.crowd0 - .5}&&vL<${T.cheer0 + SHIRTS.length - .5}){                      // somebody in the crowd: the more there is to see, the more of them jump. Red is who they are
          float e=uJoy,r=aCol.r,s=fract(r*7.31);for(int i=0;i<4;i++)e+=uHot[i].w*smoothstep(95.,18.,distance(vP,uHot[i].xyz));
          float h=max(0.,sin(uBeat*(6.4+2.2*s)+r*44.))*smoothstep(s*.95,s*.95+.22,e);vP.y+=h*.55;if(h>.12&&vL<${T.cheer0 - .5})vL+=${SHIRTS.length}.;vC=vec3(aCol.g);}
        vec4 p=uVP*vec4(vP,1.);          // from the camera, not from the middle of the map: kilometres out, that rounds to more than the gap between two streets
        vec2 g=uRes*.5;if(uSnap>.5&&p.w>.1){vec2 a=p.xy/p.w,b=floor(a*g+.5)/g;p.xy=b*p.w;          // whole-pixel vertices
          // Moving a corner sideways tilts its triangle, so windows would sink into walls and roads into each other. Slide the depth along the triangle's own plane to match.
          vec3 n=mat3(uM)*aFace;float c=dot(n,vP),k=dot(n,uSide*(b.x-a.x)+uTop*(b.y-a.y));
          if(k!=0.){k=abs(c)*2.>abs(k)*p.w?k/c:.5*sign(k)*(c<0.?-1.:1.)/p.w;p.z=min(p.z+uDeep*k*p.w,max(p.z,p.w*.99999));}
          if(dot(aFace,aFace)>2.&&c>0.)p.z=p.w*2.;}                              // road surfaces are never seen from below: the far shoulder must not peek out past the edge
        float k=vL>${T.pine - .5}&&vL<${T.bark + .5}?1.:max(p.w,0.)+uWarp;vT=vec3((aUV+uScroll)*k,k);                // partly affine texture mapping: the smaller uWarp, the more it bends (and it shears badly up close). Trees not at all
        gl_Position=p;}`,
      `#version 300 es
      precision highp float;precision highp sampler2DArray;in vec3 vT;in vec3 vC;in vec3 vP;flat in float vL;
      uniform sampler2DArray uTex;uniform vec3 uTint,uFog,uHead[2],uAim[2],uTail,uTailAim,uAim2[4],uBack[4];uniform vec4 uLamp[4];uniform float uRear[4];uniform int uLamps;uniform vec2 uRange;uniform float uCap,uNight,uRed,uLit,uClear,uWet,uWhite;uniform vec2 uRes;uniform vec4 uFire;out vec4 o;${DITHER}
      void main(){vec2 q0=vT.xy/vT.z,qx=dFdx(q0)*.25,qy=dFdy(q0)*.25;vec4 t=texture(uTex,vec3(q0,vL));
        if((abs(vL-${T.dash}.)<.5||abs(vL-${T.ipad}.)<.5)&&length(qx)*512.>1.15)t=(texture(uTex,vec3(q0+qx+qy,vL))+texture(uTex,vec3(q0+qx-qy,vL))+texture(uTex,vec3(q0-qx+qy,vL))+texture(uTex,vec3(q0-qx-qy,vL)))*.25;   // instruments stay readable when they are drawn small
        if(t.a<bayer(gl_FragCoord.xy))discard;
        float d=length(vP);vec3 l=uTint,b=t.rgb*vC;
        if(uWet+uWhite>0.){                                                // rain darkens the ground and makes tarmac shine; snow settles on whatever faces up
          if(${isLayer(GROUND_LAYERS)}){float up=abs(normalize(cross(dFdx(vP),dFdy(vP))).y),g=dot(t.rgb,vec3(.33));bool y=${isLayer(SHINY_LAYERS)};
            b*=1.-uWet*(y?.42:.26);if(y)b+=uFog*uWet*up*.42*pow(1.-abs(vP.y)/d,3.);b=mix(b,vec3(.90,.93,.98)*(.86+g*.2),smoothstep(.45,.8,up)*smoothstep(0.,.35,uWhite-.65*fract(g*7.)*(1.-uWhite*.75))*.92);}
          else if(vL>${T.pine - .5}&&vL<${T.bark - .5})b=mix(b,vec3(.88,.92,.98)*(.5+dot(t.rgb,vec3(.5))),uWhite*.6*step(.45,t.r+t.g));}
        if(uClear>0.&&vL>${T.pine - .5}&&vL<${T.bark + .5}){                // leaves between the chase camera and the car thin out
          float s=length((gl_FragCoord.xy/uRes-.5)*vec2(uRes.x/uRes.y,1.));if(max(smoothstep(uClear*.75,uClear*1.15,d),smoothstep(.3,.75,s))<bayer(gl_FragCoord.xy))discard;}
        if(uFire.w>0.)l+=vec3(1.,.42,.10)*uFire.w*smoothstep(26.,1.,length(vP-uFire.xyz));
        if(uNight>0.){vec3 h;float q;for(int i=0;i<2;i++){h=vP-uHead[i];q=length(h);float c=dot(h/q,uAim[i]);l+=vec3(1.25,1.12,.82)*uNight*(.3*smoothstep(.80,.97,c)+.42*smoothstep(.975,.994,c))*smoothstep(75.,4.,q);}
          h=vP-uTail;q=length(h);l+=vec3(1.,.07,.03)*uRed*smoothstep(-.1,.7,dot(h/q,uTailAim))*smoothstep(13.,.5,q);
          vec3 e=vec3(0.);for(int i=0;i<uLamps;i++){                       // the cars nearest to you: one beam each, and what their tail lights throw
            h=vP-uLamp[i].xyz;q=length(h);if(q<65.){float c=dot(h/q,uAim2[i]);e+=vec3(1.25,1.12,.82)*uLamp[i].w*(.26*smoothstep(.78,.97,c)+.42*smoothstep(.962,.992,c))*smoothstep(65.,4.,q);}
            h=vP-uBack[i];q=length(h);if(q<13.)e+=vec3(1.,.07,.03)*uRear[i]*smoothstep(-.1,.7,dot(h/q,-uAim2[i]))*smoothstep(13.,.5,q);}
          l+=e/(1.+max(e.r,e.g)*1.1);}                                    // a whole queue of them does not burn the picture out
        bool shines=t.a>.965&&t.a<.995;if(shines)l=mix(vec3(1.),l,.25)*(1.+uNight*.3)*uLit;
        vec3 c=b*l;
        if(uNight>0.&&!shines){float x=max(c.r,max(c.g,c.b));if(x>.75)c*=mix(1.,(.75+.25*(1.-exp((.75-x)*2.)))/x,min(1.,uNight*4.));}      // headlights on snow stay short of plain white
        c=mix(c,uFog,clamp((d-uRange.x)/(uRange.y-uRange.x),0.,uCap));o=vec4(psx(c,gl_FragCoord.xy),1.);}`);
    this.skyP = this.program(`#version 300 es
      void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,.99999,1.);}`,
      `#version 300 es
      precision highp float;uniform vec2 uRes,uFov;uniform vec3 uR,uU,uF,uFog,uZen,uSun,uSunC;uniform float uNight,uAurora,uBow,uReal;out vec4 o;${DITHER}${CLOUDS}
      void main(){vec2 p=(gl_FragCoord.xy/uRes*2.-1.)*uFov;vec3 d=normalize(uF+uR*p.x+uU*p.y);float y=max(d.y,0.);
        vec3 c=mix(uFog,uZen,smoothstep(.02,.55,y));float s=dot(d,uSun);
        c+=uSunC*(smoothstep(.9975,.9985,s)+.35*pow(max(s,0.),24.));
        if(y>.03){float k=cloud(d);
          c=mix(c,mix(uFog,vec3(1.),.55*(1.-uNight)),k*.75*smoothstep(.03,.16,y)*(1.-uNight*.6));
          vec2 a=floor(vec2(atan(d.x,d.z),d.y)*90.);if(uReal<.5&&h(a+floor(a.yx*.31))>.991)c+=uNight*(1.-k)*vec3(.8);}
        if(uBow>0.){float a=(acos(clamp(dot(d,normalize(vec3(-normalize(uSun.xz+1e-4),-.22).xzy)),-1.,1.))-.70)/.05;if(abs(a)<1.)c+=uBow*.30*(1.-a*a)*clamp(vec3(a+.55,1.-abs(a)*1.5,.55-a),0.,1.)*smoothstep(.0,.08,d.y);}
        if(uAurora>0.)for(float i=0.;i<2.;i++){float a=atan(d.x,d.z)+i*1.9,b=.16+i*.15+.08*sin(a*2.+uTime*.05+i)+.04*sin(a*5.-uTime*.11),q=d.y-b;
          float g=smoothstep(-.015,.02,q)*exp(-max(q,0.)*(6.5-i))*(.55+.45*sin(a*38.+3.*sin(a*9.+uTime*.25)))*(.6+.4*sin(a*1.5+uTime*.07+i*2.));c+=uAurora*max(g,0.)*mix(vec3(.10,.85,.42),vec3(.55,.2,.8),clamp(q*3.4,0.,1.));}
        o=vec4(psx(c,gl_FragCoord.xy),1.);}`);
    // Real stars (js/stars.js): points, and lines, at infinity. Drawn right after the sky, so everything else covers them.
    this.starP = this.program(`#version 300 es
      in vec3 aPos;in vec4 aCol;uniform mat3 uSky;uniform vec2 uRes,uFov;uniform vec3 uR,uU,uF;uniform float uFlat;out vec3 vD;flat out vec4 vC;
      void main(){vec3 d=uSky*aPos;float w=dot(d,uF);vec2 p=vec2(dot(d,uR),dot(d,uU))/uFov,g=uRes*.5;vD=d;vC=aCol;gl_PointSize=aCol.a;
        if(uFlat<.5){if(w<.01){gl_Position=vec4(2.,2.,2.,1.);return;}p=(floor(p/w*g)+.5*mod(aCol.a,2.))/g*w;}
        gl_Position=vec4(p,.9999*w,w);}`,
      `#version 300 es
      precision highp float;in vec3 vD;flat in vec4 vC;uniform float uNight;out vec4 o;${CLOUDS}
      void main(){vec3 d=normalize(vD),c=vC.rgb*uNight*smoothstep(-.01,.12,d.y)*(1.-cloud(d));
        if(vC.a>2.5){vec2 q=abs(gl_PointCoord-.5);if(min(q.x,q.y)>.17)discard;if(max(q.x,q.y)>.17)c*=.5;}      // the brightest are little crosses
        o=vec4(floor(c*31.+.5)/31.,1.);}`);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 128, 128, LAYERS.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, double(averages(makeTextures())));
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    this.emptyVao = gl.createVertexArray(); this.I = Mat.trs(0, 0, 0); this.dyn = this.upload(new Mesh(6), gl.DYNAMIC_DRAW);
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aUV'); gl.bindAttribLocation(p, 2, 'aCol'); gl.bindAttribLocation(p, 3, 'aFace'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
    return { p, u };
  }
  upload(m, usage) {
    const gl = this.gl, vao = gl.createVertexArray(), vbo = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, m.u.subarray(0, m.n * 24), usage ?? gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 20);
    const fbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fbo); gl.bufferData(gl.ARRAY_BUFFER, m.faces(), usage ?? gl.STATIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 12, 0);
    return { vao, vbo, fbo, n: m.n, poles: m.poles };
  }
  cut(c, [at, n]) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, c.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, at * 24, new Uint8Array(n * 24)); }
  begin(cam, sky, time) {
    const gl = this.gl, W = this.canvas.width, H = this.canvas.height, asp = W / H; gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    const f = norm3(cam.at.map((v, i) => v - cam.pos[i])), r = norm3(cross(f, cam.up)), u = cross(r, f), t = Math.tan(cam.fov / 2);
    this.fwd = f; this.right = r; this.upv = u; this.cam = cam;
    let p = this.skyP; gl.useProgram(p.p); gl.bindVertexArray(this.emptyVao); gl.depthMask(false);
    gl.uniform2f(p.u.uRes, W, H); gl.uniform2f(p.u.uFov, t * asp, t); gl.uniform3fv(p.u.uR, r); gl.uniform3fv(p.u.uU, u); gl.uniform3fv(p.u.uF, f);
    gl.uniform3fv(p.u.uFog, sky.fog); gl.uniform3fv(p.u.uZen, sky.zenith); gl.uniform3fv(p.u.uSun, norm3(sky.sun)); gl.uniform3fv(p.u.uSunC, sky.sunCol); gl.uniform1f(p.u.uNight, sky.night); gl.uniform1f(p.u.uTime, time); gl.uniform1f(p.u.uCloud, sky.cloud); gl.uniform1f(p.u.uAurora, sky.aurora); gl.uniform1f(p.u.uBow, sky.bow || 0); gl.uniform1f(p.u.uReal, sky.stars ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3); if (sky.stars && sky.night > .02) this.starfield(sky, time, [t * asp, t]); gl.depthMask(true);
    p = this.main; gl.useProgram(p.p);
    this.lens(cam.fov, .25, 700, cam.pos, cam.at, cam.up);
    gl.uniform2f(p.u.uRes, W, H); gl.uniform2f(p.u.uScroll, 0, 0); gl.uniform3fv(p.u.uCam, cam.pos); gl.uniform3fv(p.u.uTint, sky.tint); gl.uniform3fv(p.u.uFog, sky.fog); gl.uniform2f(p.u.uRange, sky.near, sky.far);
    gl.uniform1f(p.u.uCap, 1); gl.uniform1f(p.u.uNight, sky.lights); gl.uniform1f(p.u.uLit, 1); gl.uniform1f(p.u.uWarp, this.wobble ? 60 : 1e6); gl.uniform1f(p.u.uSnap, this.wobble ? 1 : 0); gl.uniform1f(p.u.uWet, sky.wet || 0); gl.uniform1f(p.u.uWhite, sky.white || 0); gl.uniform1f(p.u.uClear, cam.clear || 0); gl.uniform4f(p.u.uFire, 0, 0, 0, 0);
  }
  // sky.stars: { sky: a skyMatrix, show: which parts of starChart.mesh() }
  starfield(sky, time, fov) {
    const gl = this.gl, p = this.starP, u = p.u;
    if (!this.chart) {
      const m = starChart.mesh(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
      [[0, 3, 0], [2, 4, 12]].forEach(([i, n, at]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, at); }); this.chart = { vao, at: m.at };
    }
    gl.useProgram(p.p); gl.bindVertexArray(this.chart.vao); gl.uniformMatrix3fv(u.uSky, false, sky.stars.sky); gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height); gl.uniform2f(u.uFov, ...fov); gl.uniform3fv(u.uR, this.right); gl.uniform3fv(u.uU, this.upv); gl.uniform3fv(u.uF, this.fwd);
    gl.uniform1f(u.uTime, time); gl.uniform1f(u.uCloud, sky.cloud); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (const k of sky.stars.show) { const line = k === 'lines'; gl.uniform1f(u.uNight, k === 'stars' ? sky.night : smooth(.35, .95, sky.night)); gl.uniform1f(u.uFlat, line ? 1 : 0); gl.drawArrays(line ? gl.LINES : gl.POINTS, ...this.chart.at[k]); }
    gl.disable(gl.BLEND);
  }
  lens(fov, near, far, eye, at, up) {
    const gl = this.gl, u = this.main.u, asp = this.canvas.width / this.canvas.height, P = Mat.persp(fov, asp, near, far), L = Mat.look([0, 0, 0], at.map((v, i) => v - eye[i]), up), t = Math.tan(fov / 2); gl.uniformMatrix4fv(u.uVP, false, Mat.mul(P, L));
    gl.uniform3f(u.uSide, L[0] * t * asp, L[4] * t * asp, L[8] * t * asp); gl.uniform3f(u.uTop, L[1] * t, L[5] * t, L[9] * t); gl.uniform1f(u.uDeep, P[14]);
  }
  // Repaint one 128 px layer with a 2D canvas. glow(r, g, b): pixels that shine in the dark.
  paint(layer, fn, glow) {
    if (!this.brush) { const c = document.createElement('canvas'); c.width = c.height = 128; this.brush = c.getContext('2d', { willReadFrequently: true }); }
    const g = this.brush; g.save(); g.clearRect(0, 0, 128, 128); fn(g); g.restore(); this.put(layer, g, 128, glow);
  }
  put(layer, g, h, glow) {
    const gl = this.gl, d = g.getImageData(0, 0, 128, h).data; for (let i = 0; i < d.length; i += 4) d[i + 3] = d[i + 3] < 120 ? 0 : glow?.(d[i], d[i + 1], d[i + 2]) ? 250 : 255;
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, T[layer], 128, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer));
  }
  // Straight from a canvas, without reading it back first. Its own alpha says what shines.
  picture(layer, c) { const gl = this.gl; gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, T[layer], c.width, c.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); }
  // Second pass for the inside view: over the finished world, in the vehicle's own space, with things allowed close to the eye.
  inside(eye, at, up, fov, tint) {
    const gl = this.gl, u = this.main.u; gl.clear(gl.DEPTH_BUFFER_BIT); this.lens(fov, .06, 60, eye, at, up);
    gl.uniform3fv(u.uCam, eye); gl.uniform1f(u.uNight, 0); gl.uniform1f(u.uWet, 0); gl.uniform1f(u.uWhite, 0); gl.uniform1f(u.uWarp, this.wobble ? 1000 : 1e6); gl.uniform3fv(u.uTint, tint);
  }
  // The far horizon: behind everything, k of the way into the fog.
  horizon(m, pos, sky, k) { const gl = this.gl, u = this.main.u; gl.depthMask(false); gl.uniform2f(u.uRange, -k * 1e6, (1 - k) * 1e6); gl.uniform1f(u.uNight, 0); this.draw(m, Mat.trs(...pos)); gl.uniform1f(u.uNight, sky.lights); gl.uniform2f(u.uRange, sky.near, sky.far); gl.depthMask(true); }
  // A coarse mesh of everything out to the horizon. Shrunk towards the eye it looks exactly the same but fits in front of the far plane; the real land is then drawn over it. cap: how far into the haze the farthest land goes. With a skyline behind it that has to be as far as the skyline, or the mountains float.
  vista(m, sky, cap = 1, k = 1 / 30) { const gl = this.gl, u = this.main.u, E = this.cam.pos; gl.uniform2f(u.uRange, sky.near * k, sky.far * k); gl.uniform1f(u.uCap, cap); gl.uniform1f(u.uNight, 0); this.draw(m, Mat.trs(...E.map(v => v * (1 - k)), 0, 0, 0, k)); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(u.uCap, 1); gl.uniform1f(u.uNight, sky.lights); gl.uniform2f(u.uRange, sky.near, sky.far); }
  haze(near, far) { this.gl.uniform2f(this.main.u.uRange, near, far); }
  free(m) { this.gl.deleteVertexArray(m.vao); this.gl.deleteBuffer(m.vbo); this.gl.deleteBuffer(m.fbo); }
  headlights(lamps, aims) { const u = this.main.u; this.gl.uniform3fv(u.uHead, lamps.flatMap(p => p.map((v, i) => v - this.cam.pos[i]))); this.gl.uniform3fv(u.uAim, aims.flatMap(norm3)); }   // two of each, left and right
  taillights(pos, aim, power) { const u = this.main.u; this.gl.uniform3fv(u.uTail, pos.map((v, i) => v - this.cam.pos[i])); this.gl.uniform3fv(u.uTailAim, norm3(aim)); this.gl.uniform1f(u.uRed, power); }
  // Lights of other cars, four at most: { at, aim, power, back, red }.
  traffic(l) { const u = this.main.u, gl = this.gl, E = this.cam.pos, n = Math.min(4, l.length); gl.uniform1i(u.uLamps, n); if (!n) return; l = l.slice(0, 4); gl.uniform4fv(u.uLamp, l.flatMap(o => [...o.at.map((v, i) => v - E[i]), o.power])); gl.uniform3fv(u.uAim2, l.flatMap(o => norm3(o.aim))); gl.uniform3fv(u.uBack, l.flatMap(o => o.back.map((v, i) => v - E[i]))); gl.uniform1fv(u.uRear, l.map(o => o.red)); }
  // The crowd: how excited everybody is, and up to four places where it is worse, [x, y, z, strength].
  crowd(time, joy, hot = []) { const u = this.main.u, E = this.cam.pos, l = []; for (let i = 0; i < 4; i++) { const h = hot[i]; l.push(...(h ? [h[0] - E[0], h[1] - E[1], h[2] - E[2], h[3]] : [0, 0, 0, 0])); } this.gl.uniform1f(u.uBeat, time % 3600); this.gl.uniform1f(u.uJoy, joy); this.gl.uniform4fv(u.uHot, l); }
  firelight(pos, power) { this.gl.uniform4f(this.main.u.uFire, ...pos.map((v, i) => v - this.cam.pos[i]), power); }
  tint(c) { this.gl.uniform3fv(this.main.u.uTint, c); }
  lit(k) { this.gl.uniform1f(this.main.u.uLit, k); }          // brightness of glowing textures
  draw(m, M = this.I, scroll) {
    const gl = this.gl, u = this.main.u; if (!m.n) return; gl.uniformMatrix4fv(u.uM, false, M); if (scroll) gl.uniform2f(u.uScroll, ...scroll);
    gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); if (scroll) gl.uniform2f(u.uScroll, 0, 0);
  }
  // Shadows and tyre marks: whatever is under the mesh, darkened to k.
  darken(mesh, k) { const gl = this.gl; if (!mesh.n) return; gl.enable(gl.BLEND); gl.blendColor(k, k, k, 1); gl.blendFunc(gl.ZERO, gl.CONSTANT_COLOR); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -12); this.drawNow(mesh); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND); }
  // Pools of light: whatever is under the mesh, brighter by as much as the mesh is bright.
  brighten(mesh) { const gl = this.gl; if (!mesh.n) return; gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ONE); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -12); this.drawNow(mesh); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND); }
  drawNow(mesh) {
    const gl = this.gl; if (!mesh.n) return; gl.bindVertexArray(this.dyn.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn.vbo); gl.bufferData(gl.ARRAY_BUFFER, mesh.u.subarray(0, mesh.n * 24), gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn.fbo); gl.bufferData(gl.ARRAY_BUFFER, mesh.faces(), gl.DYNAMIC_DRAW);
    this.dyn.n = mesh.n; this.draw(this.dyn);
  }
}
