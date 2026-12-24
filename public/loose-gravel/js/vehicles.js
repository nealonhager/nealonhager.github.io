// One vehicle per engine. Lengths in metres. a / b: axles ahead of / behind the centre of gravity, cg: its height,
// w: half width, len: half length, r: wheel radius [front, rear]. grip: overall, loose: extra factor off tarmac, float: how much soft ground slows it (1 = normal), travel: long-travel suspension, in metres, climb: rocks up to this high are driven over,
// down: downforce, m/s2 of extra weight per (m/s)2, tail: less grip at the back (below 0: more), brake, power, heft (slowness to turn) and damp (rebound damping), drag (air): 1 = normal. vmax: speed limiter, km/h.
// box: its own gearbox, each ratio x final drive / wheel radius (the Raptor's are those of the real ten-speed).
const V = (engine, name, blurb, shape, c, look = {}) => ({ engine, name, blurb, shape, look, c: { a: 1.25, b: 1.3, cg: .55, w: .86, len: 2, r: [.33, .33], sag: .12, grip: 1, loose: 1, steer: 1, cam: 1, ...c } });
const VEHICLES = [
  V('Muscle V8', 'Big Block Coupe', 'Heavy, loud and happy to go sideways', 'car', { a: 1.42, b: 1.4, w: .95, len: 2.4, r: [.35, .36], grip: .95, cam: 1.1 }, { col: [196, 44, 36], stripe: [240, 236, 226], hood: .3, roof: .76, nose: .2, cab: [-1.75, -.95, -.1, .5], tail: .34, scoop: 1 }),
  V('Supercharged V8', 'Blown Hot Rod', 'A drag car that took a wrong turn', 'rod', { a: 1.75, b: 1.2, w: .92, len: 2.3, r: [.3, .46], grip: 1.05, loose: .9, wheelie: .5, cam: 1.1 }, { col: [92, 48, 150] }),
  V('Flat-plane V8', 'Mid-engine Exotic', 'Low, sharp, 9000 rpm', 'car', { a: 1.3, b: 1.3, cg: .48, w: .98, len: 2.2, r: [.33, .35], grip: 1.12, loose: .92, down: .0003 }, { col: [214, 34, 30], hood: .14, roof: .58, nose: -.02, cab: [-1.5, -.45, .25, 1.05], tail: .26, vents: 1 }),
  V('Exotic V10', 'Wedge Supercar', 'All-wheel drive and all angles', 'car', { a: 1.32, b: 1.3, cg: .48, w: 1, len: 2.2, r: [.33, .35], grip: 1.15, loose: .95, down: .0004 }, { col: [150, 196, 40], hood: .1, roof: .54, nose: -.1, cab: [-1.7, -.5, .15, 1.25], tail: .3, wing: .16, vents: 1 }),
  V('Grand Tourer V12', 'Grand Tourer', 'Long bonnet, longer legs', 'car', { a: 1.4, b: 1.35, cg: .52, w: .96, len: 2.35, r: [.35, .36], grip: 1.08, cam: 1.05 }, { col: [30, 62, 104], hood: .24, roof: .66, nose: .1, cab: [-1.85, -1.05, -.2, .4], tail: .3 }),
  V('Grand Prix V10', 'Grand Prix Car', '18,000 rpm. Hates gravel, does it anyway', 'formula', { a: 1.6, b: 1.35, cg: .34, w: .9, len: 2.35, r: [.33, .34], sag: .07, grip: 1.5, loose: .82, steer: .9, down: .0024, brake: 1.6, tail: -.12 }, { col: [232, 232, 226] }),
  V('Air-cooled Flat-six', 'Rear-engine Classic', 'Engine in the back, tail in the hedge', 'car', { a: 1.15, b: 1.12, w: .86, len: 2.05, r: [.32, .33], grip: 1.04, tail: .1 }, { col: [236, 186, 44], hood: .22, roof: .74, nose: .06, cab: [-1.75, -.55, .1, .75], tail: .16, duck: 1, round: 1 }),
  V('Turbo Straight-six', 'Turbo Coupe', 'Wait for it... there it is', 'car', { a: 1.3, b: 1.25, w: .92, len: 2.25, r: [.34, .34], grip: 1.05 }, { col: [226, 226, 232], hood: .26, roof: .72, nose: .1, cab: [-1.65, -.95, -.05, .6], tail: .36, wing: .34 }),
  V('Rally Five-cylinder', 'Rally Hatch', 'The one this island was built for', 'rally', { grip: 1, loose: 1.1 }),
  V('Hot Hatch Four', 'Hot Hatch', 'Small, light, always at 8000 rpm', 'car', { a: 1.2, b: 1.2, w: .82, len: 1.85, r: [.31, .31], grip: 1.02 }, { col: [36, 112, 196], hood: .34, roof: .86, nose: .22, cab: [-1.8, -1.45, .15, .75], tail: .42, lip: 1 }),
  V('Boxer Four Turbo', 'Rally Saloon', 'Blue, gold wheels, off-beat rumble', 'car', { a: 1.27, b: 1.27, w: .88, len: 2.15, r: [.33, .33], grip: 1, loose: 1.1 }, { col: [24, 60, 168], hood: .32, roof: .84, nose: .18, cab: [-1.5, -1.0, .1, .8], tail: .4, wing: .3, scoop: 1, rim: [236, 188, 60], doors: 4 }),
  V('Twin-rotor Rotary', 'Rotary Coupe', 'Light, low and very buzzy', 'car', { a: 1.22, b: 1.22, cg: .5, w: .88, len: 2.1, r: [.32, .32], grip: 1.06, tail: .06 }, { col: [230, 98, 34], hood: .2, roof: .64, nose: .02, cab: [-1.6, -.7, .05, .65], tail: .3, lip: 1 }),
  V('Cruiser V-twin', 'Cruiser', 'No rush. Potato potato potato', 'cruiser', { a: .88, b: .82, cg: .52, w: .3, len: 1.15, r: [.34, .33], bike: 1, damp: 1.5, grip: .95, steer: .9, cam: .8 }, { col: [30, 30, 36] }),
  V('Superbike Four', 'Superbike', '14,000 rpm on two wheels', 'sport', { a: .74, b: .7, cg: .56, w: .27, len: 1.02, r: [.31, .32], bike: 1, damp: 1.6, drag: .6, grip: 1.15, loose: .88, wheelie: 1, cam: .78 }, { col: [28, 150, 84] }),
  V('Two-stroke Dirt Bike', 'Dirt Bike', 'Knobbly tyres, no manners', 'dirt', { a: .76, b: .72, cg: .68, w: .28, len: 1.08, r: [.37, .35], sag: .2, travel: .45, float: .6, bike: 1, grip: .95, loose: 1.65, power: 5, drag: .6, wheelie: 1.3, cam: .78 }, { col: [240, 196, 30] }),
  V('Semi-truck Diesel', 'Semi Truck', 'Seventeen tonnes. Plan ahead', 'truck', { a: 2.3, b: 2, cg: 1.15, w: 1.22, len: 3.5, r: [.52, .52], sag: .1, grip: .95, steer: 1.05, cam: 1.9 }, { col: [176, 38, 34] }),
  V('Fart Engine', 'Motorised Toilet', 'Do not ask. 100 cc of natural gas', 'toilet', { a: .55, b: .55, cg: .42, w: .48, len: .8, r: [.17, .17], sag: .06, grip: 1, damp: 1.5, power: 2.4, drag: .6, cam: .72 }, { col: [240, 240, 236] }),
  V('1.9 TDI', 'Diesel Estate', '1100 km to a tank, one flat-pack wardrobe', 'car', { a: 1.35, b: 1.35, w: .88, len: 2.3, r: [.32, .32], grip: .98, cam: 1.05 }, { col: [104, 116, 122], hood: .32, roof: .88, nose: .18, cab: [-2.2, -1.95, .15, .85], tail: .4, doors: 4, rack: 1 }),
  V('Supercharged V8', 'Ford Raptor R', '720 horsepower and nowhere it cannot go', 'pickup', { a: 1.9, b: 1.8, cg: .82, w: 1.09, len: 2.95, r: [.47, .47], sag: .2, travel: .5, climb: 1.15, float: .6, grip: .88, loose: 1.4, steer: 1.08, power: .75, vmax: 182, cam: 1.36, box: [4.696, 2.985, 2.146, 1.769, 1.52, 1.275, 1, .854, .689, .636].map(r => r * 4.1 / .47) }, { col: [232, 88, 26] }),
];

// The handling menu. 1 = as designed; every vehicle keeps its own character on top.
const TUNING = [
  ['grip', 'Grip', .5, 2.5, 'Overall tyre grip'], ['loose', 'Loose grip', .5, 2.5, 'Extra grip on gravel, snow and grass'], ['power', 'Power', .4, 2.5, 'Push from the engine'], ['brake', 'Brakes', .4, 2, 'Stopping force'],
  ['slide', 'Tail-out', 0, 3, 'Less grip at the back, more sideways'], ['help', 'Slide control', 0, 2, 'Automatic help catching slides'], ['stiff', 'Suspension', .5, 2.2, 'Soft to stiff'], ['gravity', 'Gravity', .5, 2, '100% is real: 9.81 m/s2'],
];
// The steering page, with its graphs in js/steering.js.
const STEERING = [
  ['centre', 'Centre softness', 0, 3, 'Higher: calmer around the middle'], ['dead', 'Dead zone', 0, 3, 'How much stick play is ignored'], ['hands', 'Stick speed', .3, 3, 'How fast it follows the stick'], ['keys', 'Key speed', .3, 3, 'How fast the arrow keys turn in'],
  ['calm', 'Calm at speed', 0, 2, 'Higher: less lock the faster you go'], ['steer', 'Steering lock', .5, 1.8, 'How far the wheels turn'], ['quick', 'Wheel speed', .4, 2.5, 'How fast the front wheels move'],
];
const TUNE = Object.fromEntries([...TUNING, ...STEERING].map(t => [t[0], 1]));
