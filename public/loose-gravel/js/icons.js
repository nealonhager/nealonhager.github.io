// Little pictures of keys, mouse and controller buttons. Any text on the HUD can hold one: '[enter] TO START'.
// A name that is not listed here becomes a keycap with that name on it. Controller buttons: s0..s17 PlayStation, x0..x17 Xbox (numbers as in js/pad.js).
const ICON_H = 12;                                          // the 7 px letters start 2 px down
const ICON_ART = {
  enter: ['........#', '........#', '..#.....#', '.##.....#', '#########', '.##......', '..#......'], space: ['', '', '', '#...........#', '#...........#', '#############'], '`': ['', '#...', '.#..', '..#.'],
  up: ['..#..', '.###.', '#####', '..#..', '..#..', '..#..'], down: ['', '..#..', '..#..', '..#..', '#####', '.###.', '..#..'], left: ['', '..#...', '.##...', '######', '.##...', '..#...'], right: ['', '...#..', '...##.', '######', '...##.', '...#..'],
  s0: ['#.....#', '.#...#.', '..#.#..', '...#...', '..#.#..', '.#...#.', '#.....#'], s1: ['..###..', '.#...#.', '#.....#', '#.....#', '#.....#', '.#...#.', '..###..'], s2: ['', '.#####.', '.#...#.', '.#...#.', '.#...#.', '.#####.'], s3: ['...#...', '..#.#..', '..#.#..', '.#...#.', '.#...#.', '#######'],
  view: ['', '####...', '#..#...', '#.#####', '###...#', '..#...#', '..#####'], menu: ['', '.#####.', '', '.#####.', '', '.#####.'],
};
const ICON_INK = { s0: '#8fb4ff', s1: '#ff7468', s2: '#f59ad0', s3: '#6fe0b4', x0: '#86dc64', x1: '#ff6a5a', x2: '#6cb2ff', x3: '#ffd34d' };
const ICON_LABEL = { x0: 'A', x1: 'B', x2: 'X', x3: 'Y', s4: 'L1', s5: 'R1', s6: 'L2', s7: 'R2', x4: 'LB', x5: 'RB', x6: 'LT', x7: 'RT', ls: 'L', rs: 'R' };

function drawIcon(name) {                                   // a canvas, ICON_H tall
  const c = document.createElement('canvas'), edge = '#101018', face = '#f6f1dd', side = '#a9a491', hot = '#ff7a3c'; let g;
  const size = w => { c.width = w; c.height = ICON_H; g = c.getContext('2d'); }, box = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const art = (rows, x, y, col) => rows.forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') box(x + i, y + j, 1, 1, col); })), word = (s, x, y, col) => [...s].forEach((ch, i) => glyph(ch, (a, b) => box(x + i * 6 + a, y + b, 1, 1, col)));
  const disc = (col, inset = 0) => { (inset ? [3, 2, 1, 0, 0, 0, 0, 1, 2, 3] : [4, 2, 1, 1, 0, 0, 0, 0, 1, 1, 2, 4]).forEach((q, j) => box(q + inset, j + inset, 12 - 2 * (q + inset), 1, col)); };
  const label = ICON_LABEL[name], pad = /^[sx]\d/.test(name), n = +name.slice(1);
  if (name === 'arrows') {                                  // the four keys as they sit on the keyboard
    size(19); for (const [x, y, a] of [[6, 0, ['.#.', '###']], [0, 5, ['.#', '##', '.#']], [6, 5, ['###', '.#.']], [12, 5, ['#.', '##', '#.']]]) { box(x, y, 7, 6, edge); box(x + 1, y + 1, 5, 4, face); art(a, x + (a[0].length === 2 ? 3 : 2) - (x === 0 ? 1 : 0), y + (a.length === 3 ? 1 : 2), edge); }
  } else if (/^(mouse|lmb|rmb|mmb|wheel)$/.test(name)) {
    size(11); box(2, 0, 7, 12, edge); box(1, 1, 9, 10, edge); box(0, 3, 11, 6, edge); box(3, 1, 5, 10, face); box(2, 2, 7, 8, face); box(1, 4, 9, 4, face);
    if (name === 'lmb') { box(3, 1, 2, 4, hot); box(2, 2, 3, 3, hot); box(1, 4, 1, 1, hot); } if (name === 'rmb') { box(6, 1, 2, 4, hot); box(6, 2, 3, 3, hot); box(9, 4, 1, 1, hot); }
    box(1, 5, 9, 1, edge); box(5, 1, 1, 4, edge); if (name === 'mmb' || name === 'wheel') { box(4, 1, 3, 5, edge); box(5, 2, 1, 3, hot); }
  } else if (name.startsWith('dpad')) {                     // dpad, dpadx, dpady, dpaddown: the arms that count are orange
    size(12); const on = { dpad: 'udlr', dpadx: 'lr', dpady: 'ud', dpaddown: 'd' }[name]; box(3, 0, 6, 12, edge); box(0, 3, 12, 6, edge); box(4, 1, 4, 10, face); box(1, 4, 10, 4, face);
    for (const [k, x, y, w, h] of [['u', 4, 1, 4, 3], ['d', 4, 8, 4, 3], ['l', 1, 4, 3, 4], ['r', 8, 4, 3, 4]]) if (on.includes(k)) box(x, y, w, h, hot);
  } else if (name === 'ls' || name === 'rs') { size(12); disc(edge); disc(face, 1); word(label, 4, 2, edge); }
  else if (pad && n < 4) { size(12); disc('#8a8778'); disc('#22222c', 1); if (label) word(label, 4, 2, ICON_INK[name]); else art(ICON_ART[name], 3, 2, ICON_INK[name]); }
  else if (pad && n < 8) {                                  // shoulder buttons are flat, triggers have a rounded top
    size(17); const t = n > 5 ? 3 : 1; box(t, 0, 17 - 2 * t, 1, edge); box(t > 1 ? 1 : 0, 1, t > 1 ? 15 : 17, 10, edge); box(0, 3, 17, 8, edge); box(1, 11, 15, 1, edge); box(t > 1 ? 2 : 1, 1, t > 1 ? 13 : 15, 9, face); box(1, 3, 15, 7, face); box(1, 10, 15, 1, side); word(label, 3, 2, edge);
  } else if (name === 'x8' || name === 'x9') { size(12); disc('#8a8778'); disc('#22222c', 1); art(ICON_ART[name === 'x8' ? 'view' : 'menu'], 3, 2, face); }
  else if (name === 's9') { size(11); box(1, 0, 9, 12, edge); box(0, 1, 11, 10, edge); box(1, 1, 9, 10, face); art(ICON_ART.menu, 2, 3, edge); }
  else if (name === 's8') { size(19); box(1, 0, 17, 12, edge); box(0, 1, 19, 10, edge); box(1, 1, 17, 10, face); box(9, 7, 1, 4, side); box(1, 7, 17, 1, side); }
  else {                                                    // a keycap
    const a = ICON_ART[name], s = name.toUpperCase(), w = a ? Math.max(...a.map(r => r.length)) : s.length * 6 - 1; size(w + 6); box(1, 0, w + 4, 12, edge); box(0, 1, w + 6, 10, edge); box(1, 1, w + 4, 9, face); box(1, 10, w + 4, 1, side);
    if (a) a.forEach((r, j) => art([r], 3, 2 + j, edge)); else word(s, 3, 2, edge);
  }
  return c;
}
