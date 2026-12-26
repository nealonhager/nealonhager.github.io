// Everything 2D, drawn at the same tiny resolution as the 3D view.
const INK = '#f6f1dd', ORANGE = '#ff7a3c', DIM = '#a9a491', SHADOW = '#101018';
class Hud {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.sprites = new Map(); this.icons = new Map(); this.ask = key => key;      // ask(key, button): the one to show, set by the game
    this.hits = []; }
  text(s, x, y, { c = INK, k = 1, a = 0, shadow = true } = {}) {   // a: 0 left, .5 centre, 1 right
    const parts = String(s).split(/\[([^\]]+)\]/), wide = parts.map((p, i) => i & 1 ? this.icon(p).width + 1 : p.length * 6); x = Math.round(x - a * (wide.reduce((p, q) => p + q) - 1) * k); y = Math.round(y);      // every other part is an [icon]
    const put = (col, ox, oy) => { let X = x; parts.forEach((p, n) => { if (!(n & 1)) { p = p.toUpperCase(); for (let i = 0; i < p.length; i++) this.g.drawImage(this.sprite(p[i], col, k), X + i * 6 * k + ox, y + oy); } else if (!ox && !oy) { const c = this.icon(p); this.g.drawImage(c, X, y - 2 * k, c.width * k, c.height * k); } X += wide[n] * k; }); };
    if (shadow) { put(SHADOW, k, k); put(SHADOW, 0, k); } put(c, 0, 0);
  }
  icon(name) { let c = this.icons.get(name); if (!c) this.icons.set(name, c = drawIcon(name)); return c; }
  sprite(ch, col, k) {
    const id = ch + col + k; let s = this.sprites.get(id);
    if (!s) { s = document.createElement('canvas'); s.width = 5 * k; s.height = 7 * k; const g = s.getContext('2d'); g.fillStyle = col; glyph(ch, (x, y) => g.fillRect(x * k, y * k, k, k)); this.sprites.set(id, s); }
    return s;
  }
  box(x, y, w, h, c) { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  panel(x, y, w, h) { this.box(x, y, w, h, 'rgba(14,14,22,.78)'); this.box(x, y, w, 1, '#ffffff44'); this.box(x, y + h - 1, w, 1, '#00000088'); }

  makeMap(world) {
    this.big = world.big ? world : null; if (this.big) return world.atlas(this); const HALF = this.half = world.half, m = this.map = document.createElement('canvas'), S = world.map.paper ?? 256, k = S / (HALF * 2); this.fine = S > 256; m.width = m.height = S; const g = m.getContext('2d'), d = g.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {  // map is drawn with +x to the left, matching the heading
      const wx = HALF - (x + .5) / k, wz = HALF - (y + .5) / k, h = world.terrain(wx, wz), i = (y * S + x) * 4;
      const c = world.map.colour(world, wx, wz, h); d.data.set([...c, 255], i);
    }
    g.putImageData(d, 0, 0); this.mapK = k;
    for (const r of world.roads) { for (let i = 0; i < r.n; i++) { g.fillStyle = SURF[r.surf[i]].hard ? '#e9e4d4' : r.surf[i] === 'snow' ? '#7f8aa6' : { ice: '#f4fbff', dirt: '#ffd9a8', piste: '#8a5a2c', regolith: '#ffd34d' }[r.surf[i]] ?? '#e0ae6a'; g.fillRect(Math.round((HALF - r.x[i]) * k) - 1, Math.round((HALF - r.z[i]) * k) - 1, 2, 2); } }
  }
  // The small map has north at the top, or with this.turn the way the car faces. at(dx, dz): metres from the car to a place on the screen.
  mapView(x, y, s, car, k) {
    const a = this.turn ? car.yaw : 0, S = Math.sin(a), C = Math.cos(a), X = x + s / 2, Y = y + s / 2, g = this.g;
    return { at: (dx, dz) => [X - (dx * C - dz * S) * k, Y - (dx * S + dz * C) * k],
      paper: (c, px, py) => { if (!a) return g.drawImage(c, Math.round(X - px), Math.round(Y - py)); g.save(); g.translate(X, Y); g.rotate(a); g.imageSmoothingEnabled = true; g.drawImage(c, -px, -py); g.restore(); },      // px, py: where the car is on it
      north: () => { if (this.turn) this.text('N', X + S * (s / 2 - 5) - 2, Y - C * (s / 2 - 5) - 3, { c: ORANGE }); }, arrow: a - car.yaw };
  }
  minimap(x, y, s, car, target, dots = []) {
    if (this.big) return this.big.minimap(this, x, y, s, car, target); const HALF = this.half, g = this.g, k = this.mapK, cx = (HALF - car.x) * k, cy = (HALF - car.z) * k, v = this.mapView(x, y, s, car, k);
    this.box(x - 1, y - 1, s + 2, s + 2, SHADOW); g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip(); g.fillStyle = '#204662'; g.fillRect(x, y, s, s);
    v.paper(this.map, cx, cy); v.north();
    if (target) { const [X, Y] = v.at(target.x - car.x, target.z - car.z), tx = clamp(X, x + 2, x + s - 3), ty = clamp(Y, y + 2, y + s - 3); this.box(tx - 2, ty - 2, 5, 5, SHADOW); this.box(tx - 1, ty - 1, 3, 3, ORANGE); }
    for (const [X, Z, c] of dots) { const [px, py] = v.at(X - car.x, Z - car.z); this.box(px - 2, py - 2, 4, 4, SHADOW); this.box(px - 1, py - 1, 2, 2, c); }
    g.translate(x + s / 2, y + s / 2); g.rotate(v.arrow); g.fillStyle = SHADOW; g.beginPath(); g.moveTo(0, -6); g.lineTo(5, 5); g.lineTo(-5, 5); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -4); g.lineTo(3, 3); g.lineTo(-3, 3); g.fill(); g.restore();
  }
  // The whole island, with stage starts, the current stage's route and checkpoints, and you.
  fullMap(W, H, world, car, st, blink, dots = []) {
    if (this.big) return this.big.fullMap(this, W, H, car, st, blink); const HALF = this.half, g = this.g, s = Math.min(W - 16, H - 32), x = Math.round((W - s) / 2), y = 16, k = s / (HALF * 2), at = (r, i) => [x + (HALF - r.x[i]) * k, y + (HALF - r.z[i]) * k];
    this.box(0, 0, W, H, 'rgba(8,8,14,.82)'); this.box(x - 1, y - 1, s + 2, s + 2, SHADOW); g.imageSmoothingEnabled = !!this.fine; g.drawImage(this.map, x, y, s, s); g.imageSmoothingEnabled = false; if (this.fine) { for (const r of world.roads) for (let i = 0; i < r.n; i += 4) { const [X, Y] = at(r, i); this.box(X - .5, Y - .5, 1, 1, '#fff3cf'); } if (world.map.credit) this.text(world.map.credit, x + 3, y + s - 10); }
    const live = st && st.phase !== 'done' ? st.s : null;
    if (live) { const r = live.road, end = live.cps[live.cps.length - 1]; for (let i = live.start, n = 0; n < r.n; n++) { const [X, Y] = at(r, i); this.box(X - 1, Y - 1, 2, 2, ORANGE); if (i === end) break; i = r.wrap(i + 1); }
      live.cps.forEach((i, n) => { const [X, Y] = at(r, i), next = n === st.cp; this.box(X - 3, Y - 3, 6, 6, SHADOW); this.box(X - 2, Y - 2, 4, 4, n < st.cp ? '#9fe08a' : next && blink ? '#fff' : '#ffd34d'); }); }
    else world.stages.forEach((q, n) => { const [X, Y] = at(q.road, q.start); this.box(X - 5, Y - 5, 10, 11, SHADOW); this.box(X - 4, Y - 4, 8, 9, ORANGE); this.text(n + 1, X - 2, Y - 3, { c: SHADOW, shadow: false }); });
    for (const [X, Z, c] of dots) { const px = x + (HALF - X) * k, py = y + (HALF - Z) * k; this.box(px - 3, py - 3, 6, 6, SHADOW); this.box(px - 2, py - 2, 4, 4, c); }
    const cx = clamp(x + (HALF - car.x) * k, x + 3, x + s - 3), cy = clamp(y + (HALF - car.z) * k, y + 3, y + s - 3);
    g.save(); g.translate(cx, cy); g.rotate(-car.yaw); for (const [c, q] of [[SHADOW, 2], [blink ? '#fff' : '#63c7e8', 0]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -6 - q); g.lineTo(4 + q, 4 + q); g.lineTo(-4 - q, 4 + q); g.fill(); } g.restore();
    this.text(live ? live.name : world.map.name, W / 2, 5, { a: .5, c: ORANGE }); this.text(W < 300 ? 'TAP TO CLOSE' : `${this.ask('[m]', 8)} CLOSE`, W / 2, H - 11, { a: .5, c: DIM });
    const room = x - 14; if (!live && room > 90) world.stages.forEach((q, n) => { this.text(n + 1, 8, 22 + n * 24, { c: ORANGE }); this.text(q.name, 20, 22 + n * 24); this.text(`${(q.len / 1000).toFixed(1)} KM`, 20, 32 + n * 24, { c: DIM }); });
  }
  // The words around the star map. put(direction): where on the screen something in the sky is, or null.
  starMap(W, H, title, when, facing, foot, put) {
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].forEach((n, i) => { const a = -i * Math.PI / 4, p = put([Math.sin(a), -.035, Math.cos(a)]); if (p && p[1] > 34 && p[1] < H - 24) this.text(n, p[0], p[1], { a: .5, c: i % 2 ? DIM : ORANGE }); });
    const fw = facing.length * 6 + 9, fy = W < 300 ? 31 : 3; this.panel(3, 3, Math.max(title.length, when.length) * 6 + 10, 27); this.text(title, 8, 8, { c: ORANGE }); this.text(when, 8, 19); this.panel(W - 3 - fw, fy, fw, 16); this.text(facing, W - 8, fy + 5, { a: 1 }); this.box(0, H - 15, W, 15, 'rgba(14,14,22,.78)'); this.text(foot, W / 2, H - 11, { a: .5, c: DIM });
  }
  tacho(x, y, t, speed, reverse, unit) {
    const g = this.g, R = 34, f = clamp(t.rpm / (t.redline * 1.05), 0, 1), n = 26, a0 = Math.PI * .75, span = Math.PI * 1.25;
    for (let i = 0; i < n; i++) {
      const a = a0 + span * i / (n - 1), on = i / n < f, red = i / n > .88, X = Math.round(x + Math.cos(a) * R), Y = Math.round(y + Math.sin(a) * R);
      this.box(X - 2, Y - 2, 5, 5, SHADOW); this.box(X - 1, Y - 1, 3, 3, on ? (red ? (t.limiter ? '#fff' : '#ff3b2e') : i / n > .7 ? ORANGE : INK) : red ? '#6b2a26' : '#4a4a50');
    }
    const gear = reverse ? 'R' : t.gear < 1 ? 'N' : t.gear;
    this.text(gear, x + 1, y - 17, { k: 3, a: .5, c: t.shifting ? DIM : INK }); this.text(Math.round(speed), x + 27, y + 11, { k: 2, a: 1 }); this.text(unit, x + 27, y + 28, { a: 1, c: DIM });
    if (t.boost > .02 || this.hadBoost === t.redline) { this.hadBoost = t.redline; this.box(x - 27, y + 38, 55, 4, SHADOW); this.box(x - 26, y + 39, clamp(t.boost / 1.6, 0, 1) * 53, 2, '#63c7e8'); }
  }
  arrow(cx, y, note, left) {                                 // pace note pictogram, 22 px square
    const g = this.g, s = left ? -1 : 1, plot = (col, w) => { g.strokeStyle = g.fillStyle = col; g.lineWidth = w; g.beginPath();
      if (note.jump) { g.moveTo(cx - 10, y + 18); g.quadraticCurveTo(cx, y - 2, cx + 10, y + 18); g.stroke(); return; }
      const bend = [2.9, 1.9, 1.5, 1.15, .85, .6, .38][note.grade], pts = [[cx - s * 5, y + 21], [cx - s * 5, y + 13]]; let a = -Math.PI / 2, x = cx - s * 5, yy = y + 13; for (let i = 0; i < 7; i++) { a += s * bend / 7; x += Math.cos(a) * 2.6; yy += Math.sin(a) * 2.6; pts.push([x, yy]); }
      pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); g.beginPath(); for (const [d, r] of [[0, 6], [2.4, 5], [-2.4, 5]]) g.lineTo(x + Math.cos(a + d) * r, yy + Math.sin(a + d) * r); g.fill(); };
    plot(SHADOW, 7); plot(['#ff3b2e', '#ff3b2e', '#ff6a3a', '#ffb13c', '#ffe066', '#c9ec7a', '#9fe08a'][note.jump ? 3 : note.grade], 4);
  }
  menu(title, items, sel, W, H, foot, left) {
    const w = 226, rh = clamp(Math.floor((H - 58) / items.length), 10, 14), up = (rh - 8) >> 1, h = items.length * rh + 50, x = left ?? Math.round((W - w) / 2), y = Math.max(2, Math.round((H - h) / 2)); this.hits = [];
    this.panel(x, y, w, h); this.text(title, x + 12, y + 10, { k: 2, c: ORANGE });
    items.forEach((it, i) => { const Y = y + 32 + i * rh, on = i === sel; if (on) this.box(x + 5, Y - up, w - 10, rh - 1, ORANGE); this.text(it.label, x + 12, Y, { c: on ? SHADOW : INK, shadow: !on }); if (it.bar !== undefined) { const bx = x + 104, bw = 74; this.box(bx, Y + 1, bw, 5, on ? '#5a2410' : '#3a3a44'); this.box(bx, Y + 1, clamp(it.bar, 0, 1) * bw, 5, on ? INK : ORANGE); if (it.mark !== undefined) this.box(bx + it.mark * bw, Y, 1, 7, on ? SHADOW : DIM); this.box(bx + clamp(it.bar, 0, 1) * bw - 1, Y - 1, 3, 9, on ? SHADOW : INK); }
      if (it.value) this.text(it.value, x + w - 12, Y, { a: 1, c: on ? SHADOW : DIM, shadow: !on }); this.hits.push({ x: x + 5, y: Y - up, w: w - 10, h: rh, i, vx: x + w - 12 - (it.value?.length ?? 0) * 6, vw: (it.value?.length ?? 0) * 6, ...(it.bar !== undefined ? { bx: x + 104, bw: 74 } : {}) }); });
    this.text(foot, x + w / 2, y + h - 12, { a: .5, c: DIM });
  }
  // A graph of lines, each a list of shares (0 to 1, a little over is fine): [values, colour]. dot: [x, y] or null.
  graph(x, y, w, h, title, foot, lines, dot) {
    this.panel(x, y, w, h); this.text(title, x + 5, y + 5, { c: ORANGE }); this.text(foot, x + w / 2, y + h - 10, { a: .5, c: DIM }); const X = x + 6, Y = y + 17, B = w - 12, A = h - 31, at = v => Math.round(Y + A - 1 - clamp(v / 1.1, 0, 1) * (A - 1));
    this.box(X, Y, B, A, '#0c0d12'); for (const q of [.25, .5, .75, 1]) this.box(X, at(q), B, 1, '#2a2a36'); for (const q of [.25, .5, .75]) this.box(Math.round(X + q * B), Y, 1, A, '#2a2a36');
    for (const [v, c] of lines) { let was = null; for (let i = 0; i < B; i++) { const t = i / (B - 1) * (v.length - 1), k = Math.min(v.length - 2, Math.floor(t)), p = at(lerp(v[k], v[k + 1], t - k)); this.box(X + i, Math.min(p, was ?? p), 1, Math.abs(p - (was ?? p)) + 1, c); was = p; } }
    if (dot) this.box(Math.round(X + dot[0] * (B - 1)) - 2, at(dot[1]) - 2, 5, 5, '#fff');
  }
  // The test bench: [label, now, last time, real, good (true, false or null)].
  bench(name, rows, at, W, H, foot) {
    const w = 300, h = 66 + rows.length * 13, x = Math.round((W - w) / 2), y = Math.max(2, Math.round((H - h) / 2)), show = v => v === null || v === undefined ? '-' : `${v}`; this.panel(x, y, w, h); this.text(name, x + 12, y + 10, { k: 2, c: ORANGE });
    [['NOW', 188], ['LAST', 238], ['REAL', 288]].forEach(([t, q]) => this.text(t, x + q, y + 32, { a: 1, c: DIM }));
    rows.forEach(([l, now, last, real, ok], i) => { const Y = y + 45 + i * 13; this.text(l, x + 12, Y); this.text(at < 1 ? '...' : show(now), x + 188, Y, { a: 1, c: ok === null ? INK : ok ? '#9fe08a' : ORANGE }); this.text(show(last), x + 238, Y, { a: 1, c: DIM }); this.text(show(real), x + 288, Y, { a: 1, c: DIM }); });
    if (at < 1) { this.box(x + 12, y + h - 14, w - 24, 5, '#3a3a44'); this.box(x + 12, y + h - 14, (w - 24) * at, 5, ORANGE); } else this.text(foot, W / 2, y + h - 14, { a: .5, c: DIM });
  }
  picker(name, engine, blurb, count, W, H, acts, skins, cur, paint, tip) {           // vehicle showroom: arrows left and right, name below
    const y = H - 74; this.panel(8, y, W - 16, 66); this.text(name, W / 2, y + 9, { k: name.length * 12 > W - 30 ? 1 : 2, a: .5, c: ORANGE }); this.text(engine, W / 2, y + 28, { a: .5 }); if (blurb.length * 6 < W - 24) this.text(blurb, W / 2, y + 40, { a: .5, c: DIM });
    this.text(tip || (W < 300 ? 'TAP HERE TO DRIVE' : '[enter] OR [lmb] DRIVE   [up] REV   [down] PAINT'), W / 2, y + 53, { a: .5 }); this.text(count, W / 2, 8, { a: .5, c: DIM }); const m = Math.round((H - 74) / 2); this.text('<', 12, m - 14, { k: 4 }); this.text('>', W - 32, m - 14, { k: 4 });
    const n = skins.length, sw = 20, sx = Math.round(W / 2 - n * sw / 2), sy = y - 19; this.text(`PAINT: ${skins[cur].name}`, W / 2, sy - 11, { a: .5 });
    skins.forEach((k, i) => { const X = sx + i * sw, c = k.art.find(a => !['no', 'rust'].includes(a[0]))?.[1] ?? (k.c2 ? typeof k.c2 === 'string' ? k.c2 : css(k.c2) : k.rim ? css(k.rim) : css(k.col)); this.box(X, sy, sw - 3, 14, i === cur ? '#fff' : SHADOW); this.box(X + 2, sy + 2, sw - 7, 10, css(k.col)); this.box(X + 2, sy + 8, sw - 7, 4, c); });
    return [...skins.map((k, i) => ({ x: sx + i * sw - 1, y: sy - 2, w: sw, h: 18, act: () => paint(i) })), { x: 0, y: 0, w: W * .3, h: y, act: acts[0] }, { x: W * .7, y: 0, w: W * .3, h: y, act: acts[1] }, { x: 8, y, w: W - 16, h: 66, act: acts[2] }];
  }
}
const clock = t => { const c = Math.floor(t * 100 + 1e-6); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
