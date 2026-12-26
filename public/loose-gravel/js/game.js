// The game loop and everything that ties the island, the car and the engine simulation together.
{
const $ = id => document.getElementById(id), qs = new URLSearchParams(location.search);
const GOLD = (v, map) => { const p = map === 'island' ? PAR : PARS[map]; return p[v.name] ?? p['Rally Hatch']; };             // seconds, from js/times.js; silver +12 %, bronze +30 %
const CAMS = ['Chase', 'Far', 'Bonnet', 'Cabin'], MIC = [0, 0, 1, 2], VIEWS = [0, 1, 3, 2];     // VIEWS: the order the camera key goes through them
const BLAST = 12, WRECK = 2.4;                                   // hitting something solid faster than this (m/s, straight on) blows the car up; seconds until you are back
const ZOOM = [.75, 1, 1.3, 1.6, 2.1, 2.8, 3.8];                  // chase camera distances for the mouse wheel; 1 is Chase, 1.6 is Far
const ENGINE_OF = VEHICLES.map(v => FO_ENGINES.findIndex(e => e.name === v.engine)), DEFAULT_VEHICLE = VEHICLES.findIndex(v => v.shape === 'rally');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('loose-gravel:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('loose-gravel:' + k, JSON.stringify(v)); } catch { } } };

const DAY = 300, DAWN = [.13, .47, .6];                 // seconds in a whole day and night; where in it a world starts, by its best time of day (0 sunrise, .25 noon, .5 sunset, .75 midnight)
function boot() {
  let mapIndex = Math.max(0, MAPS.findIndex(m => m.id === store.get('map', 'island')));
  const view = $('view'), hudCanvas = $('hud'), gfx = new Gfx(view), hud = new Hud(hudCanvas), car = new Car(makeWorld(MAPS[mapIndex])), veh = () => VEHICLES[S.vehicle], sound = new EngineSound(), pilot = new Autopilot(car.w);
  let world = car.w, SKIES = world.map.skies, horizon = null; hud.makeMap(world); Object.assign(TUNE, Object.fromEntries(Object.entries(store.get('tune', {})).filter(([k, v]) => k in TUNE && Number.isFinite(v)))); 
  const S = { mode: 'title', dial: 0, traffic: clamp(store.get('traffic', 2) | 0, 0, 3), people: store.get('people', 1), rumble: store.get('rumble', 1), tele: store.get('tele', 0), steerAt: 100, windows: store.get('windows', 0), win: store.get('windows', 0), mic: -1, fov: clamp(store.get('fov', 90), 60, 120), tilt: clamp(+store.get('tilt', 0) || 0, -14, 46), rise: store.get('rise', 1), lookK: clamp(+store.get('look', .6) || .6, .2, 1.5), mph: store.get('mph', /^en-(US|GB)/.test(navigator.language) ? 1 : 0), cam: 0, zoom: 1, hush: {}, chatAt: 6, sky: store.get('sky', 3), figures: store.get('figures', 1), gaze: { yaw: 0, pitch: .7, fov: 1.2, drag: null }, clock: DAWN[world.map.sky], days: 0, now: SKIES[world.map.sky], auto: 1, tc: 1, voice: store.get('voice', 1), driver: store.get('driver', 1), mate: store.get('mate', 1), volume: store.get('volume', 8), vehicle: clamp(store.get('vehicle', DEFAULT_VEHICLE) | 0, 0, VEHICLES.length - 1), page: 'main', sel: 0, stage: null, toast: '', toastT: 0, time: 0, shake: 0, pilot: false, wet: 0, boom: null, reach: 0, paints: store.get('paints', {}), best: store.get('best', {}), noteKey: null, dir: 1 };
  const vehMeshes = new Map(), looseMesh = Object.fromEntries(Object.entries(buildLoose()).map(([k, m]) => [k, gfx.upload(m)])), water = gfx.upload(buildWater()), cluster = new Cluster();
  { const saved = store.get('setups', {}); for (const v of VEHICLES) setupPut(v, saved[v.name]); }
  car.setVehicle(veh()); const view3 = new RaceView(gfx), RS = { laps: 2, hill: 1, rivals: 11, level: 1, cars: 0, from: 0, at: 'gp', ...store.get('race', {}) };      // the race menu's settings; laps is a place in RACE_LAPS
  let painted = null; const paintNo = () => { const n = skinsOf(veh()).length, i = S.paints[veh().name] | 0; return i >= 0 && i < n ? i : 0; };           // liveries live in shared textures, repainted on a change
  const setSkin = i => { const n = skinsOf(veh()).length; S.paints[veh().name] = ((i % n) + n) % n; store.set('paints', S.paints); if (S.mode === 'play') toast(skinsOf(veh())[paintNo()].name, 1.8); };
  const vehMesh = () => { const id = `${S.vehicle}:${paintNo()}`; let o = vehMeshes.get(id); if (painted !== id) { painted = id; const k = skinsOf(veh())[paintNo()]; paintSkin(gfx, veh(), k); paintCabin(gfx, veh(), { ...veh().look, ...k }); } if (!o) { o = buildVehicle(veh(), skinsOf(veh())[paintNo()]); { const f = new Float32Array(o.brake.u.buffer, o.brake.u.byteOffset, o.brake.n * 6); let y = 0, z = 0; for (let i = 0; i < f.length; i += 6) { y += f[i + 1]; z += f[i + 2]; } o.tail = [0, y / o.brake.n, z / o.brake.n - .05]; } for (const [q, k] of [...['body', 'nose', 'lid', 'bars', 'brake', 'rider', 'wheelF', 'wheelR'].map(k => [o, k]), [o.cab, 'inner'], [o.cab, 'wheel'], [o.cab, 'stick'], [o.cab, 'notes']]) if (q[k]) q[k] = gfx.upload(q[k]); vehMeshes.set(id, o); } return o; };
  // Best times used to be kept per stage only; they are now per stage and vehicle.
  for (const k of Object.keys(S.best)) if (/^\d+$/.test(k)) { const b = S.best[k], v = VEHICLES.find(v => v.engine === b.engine) ?? VEHICLES[DEFAULT_VEHICLE]; S.best[`${k}:${v.name}`] ??= b; delete S.best[k]; }
  const bestKey = k => `${world.map.id}/2/${k}:${veh().name}`;      // the 2: longer stages than the first edition, so times start afresh
  const dyn = new Mesh(8000), far = new Mesh(1500), chunks = new Map();
  let W = 320, H = 240;
  const resize = () => { const a = innerWidth / Math.max(1, innerHeight); if (a >= 1) { H = 240; W = Math.min(1280, Math.round(240 * a / 2) * 2); } else { W = 240; H = Math.min(1280, Math.round(240 / a / 2) * 2); } for (const c of [view, hudCanvas]) { c.width = W; c.height = H; } };
  addEventListener('resize', resize); resize();
  const toast = (t, s = 2.2) => { S.toast = t; S.toastT = s; };

  // ---- sound effects around the engine ------------------------------------------
  let ctx = null, fx = null, master = null, engineBus = null, radio = null, talking = null; const clips = {};
  async function startAudio() {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000, latencyHint: 'interactive' }); } catch { ctx = null; }
    if (ctx) {
      ctx.resume?.(); master = ctx.createGain(); const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 16; lim.attack.value = .002; lim.release.value = .12; master.connect(lim).connect(ctx.destination); S.out = lim;
      const n = ctx.createBuffer(1, 96000, 48000), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const loop = (type, f, q) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(master); s.start(0, Math.random()); return { b, g }; };
      fx = { noise: n, roll: loop('bandpass', 420, .5), slide: loop('bandpass', 1900, .6), squeal: loop('bandpass', 980, 9), wind: loop('bandpass', 600, .4), rain: loop('highpass', 1500, .3), drum: loop('bandpass', 520, .7), gale: loop('bandpass', 260, 1.1) }; murmur = new LifeSound(ctx, master, n); crowd.start(ctx, master);
    }
    if (ctx) {
      engineBus = ctx.createGain(); fx.glass = ctx.createBiquadFilter(); fx.glass.type = 'lowpass'; fx.glass.Q.value = .5; fx.glass.frequency.value = 22000; engineBus.connect(fx.glass).connect(master);
      radio = ctx.createGain(); radio.connect(master); mouth = ctx.createGain(); mouth.connect(master);                                // the co-driver, clean: no filter, no distortion
      for (const [k, v] of Object.entries(typeof DRIVER === 'object' ? DRIVER : {})) ctx.decodeAudioData(Uint8Array.from(atob(v), c => c.charCodeAt(0)).buffer).then(b => { gasps[k] = tidy(b); }, e => console.warn('driver clip', k, e));
      for (const [k, v] of Object.entries(typeof SHOUTS === 'object' ? SHOUTS : {})) ctx.decodeAudioData(Uint8Array.from(atob(v), c => c.charCodeAt(0)).buffer).then(b => { murmur.shouts[k] = tidy(b); }, e => console.warn('spectator clip', k, e));
      for (const [k, v] of Object.entries(typeof CODRIVER === 'object' ? CODRIVER : {})) ctx.decodeAudioData(Uint8Array.from(atob(v), c => c.charCodeAt(0)).buffer).then(b => { clips[k] = tidy(b); }, e => console.warn('co-driver clip', k, e));
    }
    await sound.start(ctx, engineBus);
    sound.send({ volume: .85 }); sound.load(ENGINE_OF[S.vehicle], false, veh().c.box); sound.send({ auto: S.auto, tc: S.tc }); S.mic = -1; setVolume();
  }
  // ---- the driver's own noises, js/nerves.js. Clearest in the cabin, faint from the chase camera.
  const gasps = {}, DRIVERS = ['Off', 'On', 'No swearing']; let mouth = null; const gearbox = new Gearbox();
  const nerves = new Nerves((key, gain, rate) => {
    const b = gasps[key]; if (!b || !ctx || !S.driver) return 0; const n = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime; n.buffer = b; n.playbackRate.value = rate; g.gain.value = gain; n.connect(g).connect(mouth); n.start();
    { const e = engineBus.gain; if (!(talking?.until > t)) { e.cancelScheduledValues(t); e.setTargetAtTime(gain > 1.5 ? .5 : .72, t, .05); e.setTargetAtTime(1, t + b.duration / rate, .2); } } return b.duration / rate;
  }, () => talking?.until > ctx?.currentTime);
  const setDriver = d => { S.driver = (S.driver + d + 3) % 3; store.set('driver', S.driver); nerves.clean = S.driver === 2; }; nerves.clean = S.driver === 2;
  // How close the bodywork is to the nearest tree, wall or rock.
  function clearance() { let m = 9; if (car.speed > 19 && !car.air) for (const o of world.solidsNear(car.x, car.z)) { if (o.bump <= car.c.climb || car.y - world.terrain(o.x, o.z) > (o.h ?? 5)) continue; if (o.pole?.gone) continue; const dx = car.x - o.x, dz = car.z - o.z; m = Math.min(m, (o.hw ? Math.hypot(Math.max(0, Math.abs(dx * o.c - dz * o.s) - o.hw), Math.max(0, Math.abs(dx * o.s + dz * o.c) - o.hd)) : Math.hypot(dx, dz) - o.r) - car.c.w); } return m; }
  // ---- weather, js/weather.js: it decides, the game makes the noise.
  const later = (delay, f) => ctx && f(ctx.currentTime + delay), rumble = (t, f0, f1, dur, vol) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = fx.noise; s.loop = true; b.type = 'lowpass'; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur * .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03); for (let i = 1; i < 5; i++) g.gain.linearRampToValueAtTime(vol * (1 - i / 5) * (.45 + Math.random() * .75), t + dur * i / 5); g.gain.linearRampToValueAtTime(0, t + dur); s.connect(b).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + .05); };
  const aurora = new Aurora(), weather = new Weather({
    toast: t => toast(t, 2.6), shake: v => { S.shake = Math.max(S.shake, v); },
    thunder: (delay, loud, near) => later(delay, t => { const k = lerp(.6, 1, openness()); if (loud > .6) rumble(t, 5200, 300, .5, loud * .5 * k); rumble(t + .02, near ? 900 : 260, 45, 2.4 + (1 - loud) * 2.2, loud * .95 * k); }),
    thump: loud => later(0, t => { rumble(t, 700, 50, 1.1, loud * .8); }),
    burst: (x, y, z, dirt) => { for (let i = 0; i < 9; i++) flame(x, y + .4, z, .6 + Math.random(), 7, 6, .5); const c = dirt ? [168, 164, 164] : [90, 80, 70]; for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283, v = 3 + Math.random() * 9; parts.push({ x, y: y + .3, z, vx: Math.cos(a) * v, vy: 4 + Math.random() * 9, vz: Math.sin(a) * v, s: .5 + Math.random() * .5, g: 9, grow: 1.4, life: 1 + Math.random() * .8, age: 0, layer: T.puff2, c }); } },
    close: kind => { nerves.scare(); if (S.stage?.phase !== 'run') react('close', 20, ...(kind === 'twister' ? ['Air 5', 'Fast 1'] : ['Air 3', 'Air 4', 'Air 1'])); },
  }); weather.mode = store.get('weather', 'auto'); weather.enter(world.map, world); if (!weather.choices().includes(weather.mode)) weather.mode = 'auto';
  // ---- traffic, people and animals, js/life.js ------------------------------------------
  const cast = new Cast(gfx), awake = () => new Life(world, { traffic: S.traffic, people: S.people }); let life = awake(), murmur = null; const crowd = new Crowd(); crowd.enter(world);
  const setTraffic = d => { S.traffic = (S.traffic + d + TRAFFIC.length) % TRAFFIC.length; store.set('traffic', S.traffic); life.traffic = S.traffic; if (!S.traffic) life.cars.length = 0; }, setPeople = () => { S.people ^= 1; store.set('people', S.people); const st = life.shut; life = awake(); if (st) life.close(st); };
  const setWeather = d => { weather.choose(d); store.set('weather', weather.mode); if (S.mode === 'play') toast('Weather: ' + weather.label(), 1.6); };
  // ---- the car radio, js/radio.js -----------------------------------------------------
  const music = new Radio(store, { say: t => toast(t, 3), onTrack: () => { S.nowT = 6; }, onTune: () => {
    if (!ctx || !fx || ctx.state !== 'running') return; const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; s.buffer = fx.noise; b.type = 'bandpass'; b.Q.value = 1.2; b.frequency.setValueAtTime(900, t); b.frequency.exponentialRampToValueAtTime(3200, t + .3); g.gain.setValueAtTime(.16 * music.volume / 10, t); g.gain.linearRampToValueAtTime(0, t + .35); s.connect(b).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + .4);
  } }); music.recall();
  // ---- the co-driver's iPad, js/ipad.js ------------------------------------------------
  const ipad = new Tablet(store, { say: t => toast(t, 3), onTrack: () => { if (S.mode === 'play') toast('iPad: ' + ipad.title.slice(0, 32), 2.5); } }), mate = new Mate(gfx); ipad.recall();
  async function ipadKey() { if (ipad.busy) return; if (ipad.ready) { ipad.power(); return toast('iPad ' + (ipad.on ? 'on' : 'off'), 1.4); } if (!await ipad.restore() && !ipad.ready && !ipad.busy) { pause(); open('ipad'); } }
  const toRadio = () => { pause(); open('radio'); };
  async function radioKey() { if (music.busy) return; if (music.ready) { music.power(); if (music.on) S.nowT = 6; return toast('Radio ' + (music.on ? 'on' : 'off'), 1.4); } if (!await music.restore() && !music.ready && !music.busy) toRadio(); }
  // Reactions to what just happened. They never talk over a pace note, and not too often.
  // The co-driver's side of it. Each subject rests for a while after it has come up, and only one of the two talks about any one thing: the driver, if they have something to say.
  function react(subject, rest, ...options) {
    const now = performance.now(); if (S.time < (S.hush[subject] || 0) || rest && S.driver && nerves.holding || !S.small && (now < (S.quietUntil || 0) || talking?.until > ctx?.currentTime)) return false;
    S.quietUntil = now + 5000; S.hush[subject] = S.time + rest * (.8 + Math.random() * .5); say(DECK.pick(options)); return true;
  }
  // Small talk, only while exploring.
  function remark(subject, rest, ...options) { if (S.stage || S.time < S.chatAt || !react(subject, rest, ...options)) return; S.small = true; S.chatAt = S.time + 14; }
  const held = {}, lasting = (k, on, dt) => held[k] = on ? (held[k] || 0) + dt : 0;            // seconds something has been going on
  function chatter(dt) {
    const sp = car.speed, loose = !SURF[car.surf].hard, going = lasting('go', sp > 6, dt);
    if (car.air > .65) { if (!S.flight) { S.flight = true; react('air', 45, 'Air 1', 'Air 2', 'Air 3', 'Air 4', 'Air 5', 'Air 6'); } } else if (!car.air) S.flight = false;
    if (S.stage || S.wet || S.boom) return;
    if (lasting('slide', car.slide > .45 && sp > 9 && !car.air, dt) > .9) remark('slide', 50, 'Slide 1', 'Slide 2', 'Slide 3');
    if (lasting('fast', sp > (loose ? 31 : 42), dt) > 1.5) remark('fast', 70, 'Fast 1', 'Fast 2');
    if (lasting('off', !car.onRoad && sp > 7 && !car.air, dt) > 2.5) remark('off', 70, 'Off 1', 'Off 2');
    if (lasting('back', car.reverse && sp > 2, dt) > 2.5) remark('back', 60, 'Reverse 1');
    if (lasting('idle', sp < .5, dt) > 12) remark('idle', 45, 'Idle 1', 'Idle 2');
    if (veh().shape === 'toilet' && going > 4) remark('toilet', 150, 'Toilet 1');
    if (/snow|ice/.test(car.surf) && going > 2) remark('snow', 120, 'Snow 1');
    if (weather.a > .7 && weather.k.sky?.far < 150 && going > 3) remark('fog', 90, 'Night 1'); if (weather.white > .6 && going > 3) remark('snow', 120, 'Snow 1');
    if (S.now.lights > .95 && going > 5) remark('night', 150, 'Night 1');
    if (going > 18 && car.onRoad && car.slide < .2) remark('view', 110, 'View 1', 'View 2', 'View 3');
  }
  const setVolume = () => { if (master) master.gain.value = (S.volume / 10) ** 1.6; };
  const burst = (f, dur, vol, type = 'lowpass') => { if (!ctx) return; const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; s.buffer = fx.noise; b.type = type; b.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur); };
  const beep = (f, dur = .12, vol = .12) => { if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(0, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + .02); };
  // Side windows. Up: the muffled cabin microphone. Down: the full outside sound, opening up as the glass drops. Bikes and other open vehicles never muffle.
  function setWindows() {
    if (vehMesh().openWheels) return toast('No windows on this one'); S.windows ^= 1; store.set('windows', S.windows); toast(`Windows ${S.windows ? 'down' : 'up'}`, 1.4);
    if (ctx && S.mode === 'play' && S.cam === 3) { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(S.windows ? 128 : 112, t + .12); f.type = 'lowpass'; f.frequency.value = 700; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .05); g.gain.setValueAtTime(.07, t + .85); g.gain.linearRampToValueAtTime(0, t + .95); o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + 1); }
  }
  const openness = () => S.cam !== 3 || S.boom || vehMesh().openWheels ? 1 : S.win;             // how much outside sound reaches you, 0 to 1
  function moveWindows(dt) {
    S.win = clamp(S.win + Math.sign(S.windows - S.win) * Math.min(dt / .9, Math.abs(S.windows - S.win)), 0, 1);
    const q = openness(), m = S.cam === 3 ? q > 0 ? 0 : 2 : MIC[S.cam]; if (m !== S.mic) { S.mic = m; sound.send({ mic: m }); }
    if (fx?.glass) fx.glass.frequency.setTargetAtTime(q > 0 && q < 1 ? 650 * 34 ** q : 22000, ctx.currentTime, .03);
  }
  function mixFx() {
    if (!fx) return; const t = ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .04), sp = car.speed, on = S.mode === 'play' && !car.air, out = openness(), inside = lerp(.6, 1, out), hard = SURF[car.surf].hard || car.surf === 'rock';
    set(fx.roll.g.gain, on ? clamp(sp / 38, 0, 1) * (hard ? .05 : .26) * inside : 0); set(fx.roll.b.frequency, 240 + sp * (hard ? 8 : 17));
    const sl = on ? car.burn ? car.wheelspin * .5 : Math.max(car.slide, car.wheelspin * .6) * clamp(sp / 6, .2, 1) : 0; set(fx.slide.g.gain, hard ? sl * .05 : sl * (/snow|ice/.test(car.surf) ? .16 : .34) * inside); set(fx.slide.b.frequency, /snow|ice/.test(car.surf) ? 900 : 1500 + sp * 20);
    set(fx.squeal.g.gain, hard ? sl * .5 * inside : 0); set(fx.squeal.b.frequency, 820 + 260 * car.slide); set(mouth.gain, (S.mode === 'play' ? [.7, .7, .85, 1][S.boom ? 0 : S.cam] : 0) * (talking?.until > t ? .55 : 1)); { const k = weather.k, a = S.mode === 'play' ? weather.a : 0, q = weather.twist, near = q && a ? clamp(1.1 - Math.hypot(q.x - car.x, q.z - car.z) / 170, 0, 1) ** 2 : 0, r = (k.rain || 0) * a; set(fx.rain.g.gain, r * .085 * lerp(.25, 1, out)); set(fx.drum.g.gain, S.cam === 3 ? r * .30 * lerp(1, .5, out) : 0); set(fx.gale.g.gain, ((k.wind || 0) / 12 * a * .30 * weather.gust + near * .9) * lerp(.55, 1, out)); set(fx.gale.b.frequency, 210 + 130 * weather.gust); }
    set(fx.wind.g.gain, S.mode === 'play' ? clamp(sp / 60, 0, 1) ** 2 * .14 * (car.air ? 1.6 : 1) * (S.cam === 3 ? lerp(.5, 1.7, out) : 1) : 0);
  }
  // Cut the silence around a clip and bring it to a common level, so every call lands on time.
  function tidy(b) {
    const d = b.getChannelData(0), n = Math.round(b.sampleRate * .01); let pk = 0; for (const x of d) pk = Math.max(pk, Math.abs(x)); if (!pk) return b;
    let a = 0, z = d.length - 1; while (Math.abs(d[a]) < pk * .03) a++; while (Math.abs(d[z]) < pk * .03) z--;
    a = Math.max(0, a - n); z = Math.min(d.length, z + n * 5); const o = ctx.createBuffer(1, z - a, b.sampleRate), q = o.getChannelData(0), L = z - a;
    for (let i = 0; i < L; i++) q[i] = d[a + i] * .85 / pk * Math.min(1, i / n, (L - i) / n); return o;
  }
  function say(key) {
    S.small = false;                                              // small talk may be cut short, anything else may not
    const b = clips[key]; if (!S.voice || !b || !ctx) return;
    try { talking?.stop(); } catch { }
    const n = talking = ctx.createBufferSource(), t = ctx.currentTime, g = engineBus.gain; n.buffer = b; n.connect(radio); n.start(); n.until = t + b.duration;
    g.cancelScheduledValues(t); g.setTargetAtTime(.42, t, .03); g.setTargetAtTime(1, t + b.duration, .15);   // dip the engine under the call
  }

  // ---- input ----------------------------------------------------------------------
  const keys = new Set(), touch = new Set(); const pad = new Pad(); let steer = 0, padGas = 0, handOff = false;
  const PAD_KEYS = { 1: 'KeyR', 2: 'Enter', 3: 'KeyC', 8: 'KeyM', 9: 'Escape', 12: 'KeyJ', 13: 'KeyB', 14: 'KeyI', 15: 'KeyU', 17: 'KeyM' };       // while driving
  const ask = hud.ask = (key, i) => pad.used ? pad.name(i) : key;                        // the button to show in a prompt
  addEventListener('gamepadconnected', e => { if (e.gamepad.buttons.length >= 10) toast('Controller connected'); });
  // Browsers may keep sound (and the engine runs on it) locked until a real key or click.
  for (const n of ['keydown', 'pointerdown']) addEventListener(n, () => { pad.used = false; if (S.mode === 'play' && ctx?.state === 'suspended') ctx.resume(); }, true);
  const has = (...k) => k.some(x => keys.has(x));
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(Arrow|Page|Space|Tab|Enter|F2|F4)/.test(e.code)) e.preventDefault();
    if (!e.repeat) { keys.add(e.code); press(e.code); } else if (S.mode === 'menu' && /^Arrow/.test(e.code)) press(e.code);
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (/^Page/.test(e.code)) store.set('tilt', S.tilt); }); addEventListener('blur', () => { keys.clear(); touch.clear(); });
  function press(k) {
    if (S.mode === 'play') hudCanvas.style.cursor = 'none';                     // back as soon as the mouse moves
    if (k === 'KeyF') { S.wantFull = true; return toggleFull(); }
    if (S.mode === 'title') { if (/Enter|Space/.test(k)) begin(); return; }
    if (S.mode === 'starting') return;
    if (S.mode === 'menu') {
      if (S.page === 'map' && world.big && /ArrowUp|ArrowDown/.test(k)) return void (world.zoom = clamp(world.zoom + (k === 'ArrowUp' ? 1 : -1), 0, 2));
      if (S.page === 'map') return /KeyM|Escape|KeyP|Enter|Space/.test(k) ? resume() : undefined;
      if (S.page === 'stars') return /Digit8|Escape|KeyP|Enter/.test(k) ? resume() : /KeyL|Digit9/.test(k) ? setFigures() : undefined;
      if (S.page === 'bench') return /Escape|KeyP|Enter|Space/.test(k) ? k === 'Enter' && !S.bench.run ? runBench() : open('setup') : /ArrowLeft|KeyA|ArrowRight|KeyD/.test(k) ? (setVehicle(/Left|KeyA/.test(k) ? -1 : 1), runBench()) : undefined;
      const items = menuItems(), it = items[S.sel];
      if (k === 'F2' || k === 'F4') { const to = k === 'F2' ? 'setup' : 'steering'; return S.page === to ? resume() : open(to); } if (k === 'Escape' || k === 'KeyP') return S.page === 'main' ? resume() : open('main');
      if (S.page === 'vehicle') return pickKey(k);
      if (k === 'ArrowUp' || k === 'KeyW') S.sel = (S.sel + items.length - 1) % items.length; else if (k === 'ArrowDown' || k === 'KeyS') S.sel = (S.sel + 1) % items.length;
      else if (k === 'ArrowLeft' || k === 'KeyA') it.step?.(-1); else if (k === 'ArrowRight' || k === 'KeyD') it.step?.(1); else if (k === 'Enter' || k === 'Space') it.go ? it.go() : it.step(1);
      return;
    }
    const f = { Escape: pause, KeyP: pause, KeyC: () => nextCam(1), KeyM: showMap, Digit7: setMapTurn, Digit8: showStars, Digit9: () => { setFigures(); toast('Constellations ' + (S.figures ? S.now.night > .3 ? 'on' : 'on, seen at night' : 'off')); }, KeyR: () => recover(true), KeyN: () => setSky(1), KeyY: () => setWeather(1), KeyV: () => { setVoice(); toast('Co-driver voice ' + (S.voice ? 'on' : 'off')); },
      KeyX: () => shift(1), KeyE: () => shift(1), KeyZ: () => shift(-1), KeyQ: () => shift(-1), KeyG: () => { S.auto ^= 1; sound.send({ auto: S.auto }); toast(S.auto ? 'Automatic gearbox' : pad.used ? 'Manual: ' + `${pad.name(5)} up, ${pad.name(4)} down` : 'Manual: [lmb] or [x] up, [rmb] or [z] down'); },
      KeyT: () => { S.tc ^= 1; if (!car.burn) sound.send({ tc: S.tc }); toast('Traction control ' + (S.tc ? 'on' : 'off')); }, BracketLeft: () => setVehicle(-1), BracketRight: () => setVehicle(1), KeyL: () => setSkin(paintNo() + 1), KeyK: () => { pause(); showWorlds(); }, KeyB: setWindows, KeyJ: radioKey, Comma: ipadKey, Period: () => ipad.ready ? ipad.skip(1) : ipadKey(), KeyU: () => music.ready ? music.skip(1) : radioKey(), KeyI: () => music.ready ? music.tune(1) : radioKey(), KeyH: () => { pause(); open('handling'); }, F2: () => { pause(); open('setup'); }, F4: () => { pause(); open('steering'); }, Backquote: setTele, KeyO: () => { S.pilot = !S.pilot; S.pilotOn = null; toast('Autopilot ' + (S.pilot ? 'on' : 'off')); },
      Enter: () => { if (S.stage?.phase === 'done') return leaveStage(); const g = gateHere(); if (g !== null && !S.stage) startGate(g); } }[k]; f?.();
  }
  const shift = d => { if (!car.reverse) { gearbox.shift(d, sound.t); sound.send({ shift: d }); } };
  const setCam = i => { S.cam = i % CAMS.length; if (S.cam < 2) S.zoom = S.cam ? 3 : 1; camera.snap = true; };
  const nextCam = d => setCam(VIEWS[(VIEWS.indexOf(S.cam) + d + 4) % 4]);
  // The wheel runs through one line of views: bonnet, cabin, then the chase camera further and further out.
  function zoomCam(d) {
    const i = clamp((S.cam === 2 ? 0 : S.cam === 3 ? 1 : S.zoom + 2) + d, 0, ZOOM.length + 1), was = S.cam; if (i < 2) S.cam = 2 + i; else { S.zoom = i - 2; S.cam = S.zoom >= 3 ? 1 : 0; }
    if (was >= 2 && S.cam < 2) { camera.snap = true; camera.zoom = ZOOM[0] * .6; }
  }
  const setSky = d => { S.sky = (S.sky + d + 4) % 4; store.set('sky', S.sky); if (S.mode === 'play') toast(skyName(), 1.4); }, skyName = () => SKIES[S.sky]?.name ?? '5 min cycle';
  const setLook = v => { S.lookK = clamp(Math.round(v * 20) / 20, .2, 1.5); store.set('look', S.lookK); };
  // How far the chase camera is raised above (or lowered below) its standard angle, in degrees. From the menu it also shows you: out of the cabin.
  const tiltName = () => { const t = Math.round(S.tilt); return t ? (t > 0 ? '+' : '') + t : 'Standard'; }, setTilt = v => { S.tilt = clamp(v, -14, 46); if (S.mode !== 'menu') return; store.set('tilt', S.tilt); if (S.cam >= 2) setCam(0); };
  gfx.wobble = !!store.get('wobble', 1); hud.turn = !!store.get('mapturn', 0);
  const setMapTurn = () => { hud.turn = !hud.turn; store.set('mapturn', hud.turn ? 1 : 0); if (S.mode === 'play') toast(hud.turn ? 'Minimap turns with you' : 'Minimap north up', 1.4); };
  const setFov = v => { S.fov = clamp(v, 60, 120); store.set('fov', S.fov); }, setWobble = () => { gfx.wobble = !gfx.wobble; store.set('wobble', gfx.wobble ? 1 : 0); }, setUnits = () => { S.mph ^= 1; S.dial = 0; store.set('mph', S.mph); }, speed = () => Math.abs(car.fwd) * (S.mph ? 2.23694 : 3.6);
  // Every world has tonight's real stars, js/stars.js, at the time of day the game has got to. A sky that always stays the same is at noon, sunset or midnight; by day the star map shows the coming midnight.
  function starTime() { const day = S.sky === 3 ? S.days + S.clock : [.25, .5, .75][S.sky], q = day % 1; return skyTime(world.map, S.page === 'stars' && S.mode === 'menu' && !world.map.lunar && (q < .52 || q > .98) ? Math.floor(day) + (q > .98 ? 1.75 : .75) : day, new Date()); }
  const starsNow = () => ({ sky: skyMatrix(world.map.at[0], world.map.at[1], starTime(), world.map.lunar), show: [...(S.figures ? ['lines'] : []), 'stars'] });
  const setFigures = () => { S.figures ^= 1; store.set('figures', S.figures); };
  // The star map: look around the whole sky from where you are, without weather, cars and trees in the way.
  function gaze(dt) {
    const q = S.gaze, x = (has('ArrowLeft', 'KeyA') ? 1 : 0) - (has('ArrowRight', 'KeyD') ? 1 : 0) - (pad.used ? pad.stick(0) + pad.stick(2) : 0), y = (has('ArrowUp', 'KeyW') ? 1 : 0) - (has('ArrowDown', 'KeyS') ? 1 : 0) - (pad.used ? pad.stick(1) + pad.stick(3) : 0);
    turnGaze(x * q.fov * dt, y * q.fov * .8 * dt); if (pad.used) zoomGaze((pad.trigger(7) - pad.trigger(6)) * dt * 6);
    const e = [car.x, car.y + 2, car.z], c = Math.cos(q.pitch); return { pos: e, at: [e[0] + Math.sin(q.yaw) * c, e[1] + Math.sin(q.pitch), e[2] + Math.cos(q.yaw) * c], up: [0, 1, 0], fov: q.fov };
  }
  const turnGaze = (x, y) => { const q = S.gaze; q.yaw = wrapAngle(q.yaw + x / Math.max(.25, Math.cos(q.pitch))); q.pitch = clamp(q.pitch + y, 0, 1.5); }, zoomGaze = d => { S.gaze.fov = clamp(S.gaze.fov * .88 ** d, .35, 1.7); };
  function drawStarMap() {
    const q = S.gaze, t = Math.tan(q.fov / 2), d = new Date(starTime() + (world.map.lunar ? 0 : Math.round(world.map.at[1] / 15) * 36e5)), two = n => String(n).padStart(2, '0'), az = (360 - q.yaw * 57.29578) % 360;
    hud.starMap(W, H, `SKY OVER ${world.map.at[2]}`, `${d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })} ${d.getUTCDate()}  ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}${world.map.lunar ? ' UTC' : ''}`, `${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(az / 45) % 8]} ${Math.round(az) % 360}  UP ${Math.round(q.pitch * 57.29578)}`,
      pad.used ? `[ls] LOOK   ${pad.name(7)} ZOOM   ${pad.name(2)} LINES   ${pad.name(1)} BACK` : W < 300 ? 'DRAG TO LOOK AROUND' : '[mouse] DRAG OR [arrows]   [wheel] ZOOM   [9] LINES   [8] BACK', v => { const w = dot(v, gfx.fwd); return w < .05 ? null : [W / 2 + dot(v, gfx.right) / w / t * H / 2, H / 2 - dot(v, gfx.upv) / w / t * H / 2]; });
  }
  // The sky right now: one of the world's three, or a mix of them as the sun and then the moon go over.
  function skyNow() {
    if (SKIES[S.sky]) return SKIES[S.sky];
    const a = S.clock * 6.2832, up = Math.sin(a), ease = (lo, hi, v) => { const f = clamp((v - lo) / (hi - lo), 0, 1); return f * f * (3 - 2 * f); }, [day, dusk, night] = SKIES, d = ease(.1, .42, up), n = ease(-.02, .3, -up), mix = (p, q, f) => Array.isArray(p) ? p.map((v, i) => lerp(v, q[i], f)) : typeof p === 'number' ? lerp(p, q, f) : p, out = {};
    for (const k in dusk) out[k] = d ? mix(dusk[k], day[k], d) : mix(dusk[k], night[k], n);
    const moon = up < -.11, h = moon ? -1 : 1, [ex, , ez] = dusk.sun, l = Math.hypot(ex, ez), c = -Math.cos(a) * h, s = up * h, side = -.4, glow = moon ? ease(.11, .3, -up) : ease(-.11, .02, up);
    out.sun = [ex / l * c - ez / l * side * s, .85 * s, ez / l * c + ex / l * side * s]; out.sunCol = (moon ? night.sunCol : mix(dusk.sunCol, day.sunCol, d)).map(v => v * glow); return out;
  }
  const setRumble = () => { S.rumble ^= 1; store.set('rumble', S.rumble); if (S.rumble) pad.rumble(.6, .6, performance.now()); };
  const setVoice = () => { S.voice = S.voice ? 0 : 1; store.set('voice', S.voice); };
  function setVehicle(d) {
    S.vehicle = (S.vehicle + d + VEHICLES.length) % VEHICLES.length; store.set('vehicle', S.vehicle); if (S.stage) leaveStage();
    const { x, z, yaw } = car; car.setVehicle(veh()); car.reset(x, z, yaw); prev = null; camera.snap = true; skids.length = 0; sound.load(ENGINE_OF[S.vehicle], true, veh().c.box); if (S.mode === 'play') toast(veh().name, 2.6);
  }
  const toggleFull = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await navigator.keyboard?.lock?.(['Escape']).catch(() => { }); } } catch { toast('Fullscreen is blocked here'); } };
  document.addEventListener('fullscreenchange', () => { keys.clear(); resize(); if (!document.fullscreenElement && S.mode === 'play' && !S.wantFull) pause(); S.wantFull = false; });
  for (const b of document.querySelectorAll('#touch b')) {
    const k = b.dataset.k, up = () => { touch.delete(k); b.classList.remove('on'); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (k === 'menu') return S.mode === 'menu' ? resume() : S.mode === 'play' && pause(); try { b.setPointerCapture(e.pointerId); } catch { } touch.add(k); b.classList.add('on'); });
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  }
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') $('touch').style.display = 'block'; });
  const at = e => [e.clientX / innerWidth * W, e.clientY / innerHeight * H];
  const menuHit = e => { const [x, y] = at(e), h = S.mode === 'menu' && hud.hits.find(h => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h); return h ? { ...h, px: x } : null; };
  let drag = null, dragged = false;
  // Hold the middle mouse button to look around; half a second after letting go the camera swings back.
  const look = S.look = { on: false, yaw: 0, pitch: 0, t: 0 }, LOOK_BACK = .5, unlook = () => { if (look.on) { look.on = false; look.t = LOOK_BACK; hudCanvas.style.cursor = 'default'; } };
  const mouseDown = e => { if (e.button === 0) shift(1); if (e.button === 2) shift(-1); if (e.button === 1) { look.on = true; hudCanvas.style.cursor = 'none'; try { hudCanvas.setPointerCapture(e.pointerId); } catch { } } };
  hudCanvas.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });       // no autoscroll
  addEventListener('blur', unlook);
  const slide = x => { const it = menuItems()[drag.i]; if (it?.set) { it.set(clamp((x - drag.bx) / drag.bw, 0, 1)); dragged = true; } };
  hudCanvas.addEventListener('pointerdown', e => {
    dragged = false; if (S.mode === 'menu' && S.page === 'stars') { S.gaze.drag = at(e); dragged = true; try { hudCanvas.setPointerCapture(e.pointerId); } catch { } return; }
    if (S.mode === 'play' && e.pointerType === 'mouse' && S.stage?.phase !== 'done') return mouseDown(e);
    const h = menuHit(e); if (h?.bw && h.px >= h.bx - 5 && h.px <= h.bx + h.bw + 5) { drag = h; S.sel = h.i; try { hudCanvas.setPointerCapture(e.pointerId); } catch { } slide(h.px); }
  });
  for (const n of ['pointerup', 'pointercancel']) hudCanvas.addEventListener(n, () => { drag = S.gaze.drag = null; unlook(); });
  addEventListener('contextmenu', e => e.preventDefault());
  hudCanvas.addEventListener('pointermove', e => {
    if (S.mode === 'play' && e.pointerType === 'mouse') {
      if (e.button >= 0 && S.stage?.phase !== 'done') { if (e.buttons & [1, 4, 2][e.button]) mouseDown(e); else if (e.button === 1) unlook(); }     // a second button while one is held arrives as a move
      if (look.on) { if (!(e.buttons & 4)) return unlook(); const k = 5 / innerHeight; look.yaw = wrapAngle(look.yaw - e.movementX * k); look.pitch = clamp(look.pitch - e.movementY * k, -1.3, 1.3); return; }
    }
    if (S.gaze.drag) { const p = at(e), k = S.gaze.fov / H; turnGaze((p[0] - S.gaze.drag[0]) * k, (p[1] - S.gaze.drag[1]) * k); S.gaze.drag = p; return; }
    if (drag) return slide(at(e)[0]); if (e.pointerType === 'touch') return; const h = menuHit(e); if (h && S.page !== 'vehicle') S.sel = h.i; hudCanvas.style.cursor = h || S.mode === 'title' || S.stage?.phase === 'done' ? 'pointer' : 'default'; });
  hudCanvas.addEventListener('wheel', e => { const now = performance.now(), d = e.deltaY < 0 ? 1 : -1;
    if (S.mode === 'play') { if (now - (S.wheelT || 0) > 250 || S.wheelSum * e.deltaY < 0) S.wheelSum = 0; S.wheelSum = (S.wheelSum || 0) + e.deltaY * (e.deltaMode ? 33 : 1); if (Math.abs(S.wheelSum) >= 50 && now - (S.zoomT || 0) > 80) { zoomCam(-d); S.wheelSum = 0; S.zoomT = now; } S.wheelT = now; return; }
    if (S.mode !== 'menu' || now - (S.wheelT || 0) < 70) return; S.wheelT = now; if (S.page === 'stars') return zoomGaze(d); if (S.page === 'map') return void (world.big && (world.zoom = clamp(world.zoom + d, 0, 2))); if (S.page === 'vehicle') return setVehicle(-d); const h = menuHit(e); if (!h) return; S.sel = h.i; menuItems()[h.i].step?.(d); }, { passive: true });
  hudCanvas.addEventListener('click', e => {
    if (dragged) return void (dragged = false);
    if (S.mode === 'title') return begin();
    if (S.mode === 'menu' && S.page === 'map') return resume();
    if (S.mode === 'play') { if (S.stage?.phase === 'done') leaveStage(); else if (e.pointerType === 'touch' && S.mapAt && at(e).every((v, i) => v > S.mapAt[i] && v < S.mapAt[i] + 54)) showMap(); else if (e.pointerType === 'touch' && !S.stage && e.clientY < innerHeight * .5) { const g = gateHere(); if (g !== null) startGate(g); } return; }
    const h = menuHit(e); if (!h) return; if (h.act) return h.act(); S.sel = h.i; const it = menuItems()[h.i];
    if (it.go) it.go(); else it.step(h.px >= h.vx && h.px < h.vx + h.vw / 2 ? -1 : 1);   // left half of the value goes back
  });
  function readInput(dt) {
    let l = has('ArrowLeft', 'KeyA') || touch.has('left'), r = has('ArrowRight', 'KeyD') || touch.has('right'), want = (l ? 1 : 0) - (r ? 1 : 0), gas = has('ArrowUp', 'KeyW') || touch.has('gas') ? 1 : 0, brake = has('ArrowDown', 'KeyS') || touch.has('brake') ? 1 : 0, hand = has('Space') || touch.has('hand'), analog = false;
    const tilt = has('PageUp') - has('PageDown'); if (tilt && S.mode === 'play' && S.cam < 2) { setTilt(S.tilt + tilt * 30 * dt); toast('Camera angle ' + tiltName(), 1.4); }
    const now = performance.now(), had = pad.used, on = pad.poll(now); padGas = 0;
    if (had && !on && S.mode === 'play') pause();                              // unplugged, or the battery died
    if (on) {
      const ax = stickSteer(pad.axes[0]), hit = i => pad.hit(i); if (ax) want = -ax; analog = pad.used;
      if (S.mode !== 'play') handOff = true; else if (!pad.b[0]) handOff = false;       // the press that chose a menu item is not the handbrake
      padGas = pad.trigger(7); gas = Math.max(gas, padGas); brake = Math.max(brake, pad.trigger(6)); hand ||= pad.b[0] && !handOff;
      if (pad.used && ctx?.state === 'suspended' && S.mode === 'play' && pad.b.some((q, i) => hit(i))) ctx.resume();
      if (S.mode === 'play') {
        const rx = pad.stick(2, .15, 1.8), ry = pad.stick(3, .15, 1.8), back = pad.b[11], q = S.lookK;       // q: how far and how fast the stick turns your head
        if (rx || ry || back) { const f = 1 - Math.exp(-10 * (back ? 1 : Math.min(1, q)) * dt); look.yaw += ((back ? Math.PI : -rx * Math.min(3, 2.2 * q)) - look.yaw) * f; look.pitch += ((back ? 0 : -ry * .7 * q) - look.pitch) * f; look.t = .08; }
        if (hit(5)) shift(1); if (hit(4)) shift(-1);
        for (const i in PAD_KEYS) if (hit(+i)) { press(PAD_KEYS[i]); if (S.mode !== 'play') break; }
      } else if (S.mode === 'title') { if (hit(0) || hit(9)) press('Enter'); }
      else if (S.mode === 'menu') {
        if (S.page === 'stars' && hit(2)) setFigures(); else if (hit(0)) press('Enter'); else if (hit(1) || hit(9) || S.page === 'map' && (hit(8) || hit(17))) press('Escape');
        else if (pad.nav >= 0) press(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'][pad.nav]);
      }
    }
    const rate = analog ? stickRate() : (want === 0 ? 7 : Math.sign(want) !== Math.sign(steer) ? 9 : 3.6) * TUNE.keys; steer += clamp(want - steer, -rate * dt, rate * dt);
    return { steer, gas, brake, hand: !!hand };
  }

  // ---- menu, stages, getting back on the road ---------------------------------------
  function showWorlds() { open('worlds'); const l = MAPS.filter(m => !m.f1), i = l.indexOf(world.map); S.sel = i < 0 ? l.length : i; }
  function showSeason(m) { S.back = S.page; S.half = !m.f1 && S.back === 'race' || m.f1 > 12 ? 1 : 0; open('season'); S.sel = m.f1 ? 1 + (m.f1 - 1) % 12 : 0; }
  function open(page) { S.page = page; S.sel = 0; hud.hits = []; if (page === 'vehicle') { car.vx = car.vz = car.r = 0; ctx?.resume(); } else if (S.mode === 'menu') ctx?.suspend(); }
  function pickKey(k) { if (/ArrowLeft|KeyA/.test(k)) setVehicle(-1); else if (/ArrowRight|KeyD/.test(k)) setVehicle(1); else if (/ArrowDown|KeyS|KeyL/.test(k)) setSkin(paintNo() + 1); else if (/Enter|Space/.test(k)) resume(); }
  const showMap = () => { pause(); open('map'); };
  const showStars = () => { pause(); open('stars'); S.gaze.yaw = car.yaw; S.gaze.pitch = .7; S.gaze.drag = null; };
  // Setting up one car, js/bench.js: sliders that change it for good (until Back to stock), figures while driving, and the test bench.
  const setTele = () => { S.tele ^= 1; store.set('tele', S.tele); if (S.mode === 'play') toast('Telemetry ' + (S.tele ? 'on' : 'off'), 1.4); };
  function saveSetup() { const all = store.get('setups', {}), d = setupDiff(veh()); if (Object.keys(d).length) all[veh().name] = d; else delete all[veh().name]; store.set('setups', all); car.setVehicle(veh()); }
  async function copySetup() {
    const d = setupDiff(veh()), t = `${veh().name}: ${JSON.stringify(d)}`; if (!Object.keys(d).length) return toast('Nothing changed yet', 2.5);
    try { await navigator.clipboard.writeText(t); toast('Copied to the clipboard', 2.5); } catch { console.log(t); toast('No clipboard here: see the console', 3); }
  }
  function runBench() { const b = S.bench ??= { done: {} }; b.name = veh().name; b.last = b.done[b.name]; b.now = null; b.at = 0; b.run = benchRun(veh()); }
  function stepBench() { const b = S.bench, t = performance.now(); if (!b?.run || S.page !== 'bench') return; while (performance.now() - t < 11) { const r = b.run.next(); if (r.done) { b.now = b.done[b.name] = r.value; b.at = 1; b.run = null; return; } b.at = r.value; } }
  function setupItems() {
    const v = veh();
    return [{ label: 'Vehicle', value: `< ${v.name} >`, step: d => setVehicle(d) },
      ...SETUP.map(([k, label, lo, hi, step, show, hint]) => { const put = x => { setupPut(v, { [k]: x }); saveSetup(); }, at = setupGet(v, k); return { label, hint, value: show(at), bar: (at - lo) / (hi - lo), mark: (setupStock(v, k) - lo) / (hi - lo), set: f => put(lo + f * (hi - lo)), step: d => put(at + d * step) }; }),
      { label: 'Telemetry', value: `< ${S.tele ? 'On' : 'Off'} >`, hint: '[`] left of [1] while driving', step: setTele }, { label: 'Test against reality', hint: 'Speed, brakes, grip, jumps', go: () => { open('bench'); runBench(); } },
      { label: 'Copy setup', value: Object.keys(setupDiff(v)).length ? 'Changed' : 'Stock', hint: 'To paste to whoever builds the game', go: copySetup }, { label: 'Back to stock', go: () => { setupReset(v); saveSetup(); } },
      world.map.id === 'proving' ? { label: 'Drive', go: resume } : { label: 'Go to the Proving Ground', go: () => travel(MAPS.findIndex(m => m.id === 'proving')) }, { label: 'Back', go: () => open('main') }];
  }
  // What the car is doing, for the telemetry panel. Also times 0-100 and 100-0 by itself.
  const tele = { vx: 0, vz: 0, lat: 0, lon: 0, peak: 0, peakT: 0, go: null, to100: null, brk: null, stop: null, air: 0, top: 0, lastAir: null, lastTop: null };
  function measure(dt, inp) {
    if (!(dt > 0)) return; const q = tele, S0 = Math.sin(car.yaw), C0 = Math.cos(car.yaw), ax = (car.vx - q.vx) / dt, az = (car.vz - q.vz) / dt, f = 1 - Math.exp(-10 * dt), v = car.fwd; q.vx = car.vx; q.vz = car.vz;
    if (Math.hypot(ax, az) < 150) { q.lon += ((ax * S0 + az * C0) / 9.81 - q.lon) * f; q.lat += ((ax * C0 - az * S0) / 9.81 - q.lat) * f; }
    if (Math.abs(q.lat) > q.peak || (q.peakT -= dt) < 0) { q.peak = Math.abs(q.lat); q.peakT = 4; }
    if (car.speed < .5) q.go = 0; else if (q.go !== null) { q.go += dt; if (inp.gas < .5) q.go = null; else if (v > 27.78) { q.to100 = q.go; q.go = null; } }
    if (inp.brake > .5 && !car.reverse) { if (q.brk === null && q.was > 27.78 && v <= 27.78) q.brk = 0; if (q.brk !== null) { q.brk += car.speed * dt; if (v < .5) { q.stop = q.brk; q.brk = null; } } } else q.brk = null; q.was = v;
    if (car.air) { q.air = car.air; q.top = Math.max(q.top, car.y - car.c.cg - world.terrain(car.x, car.z)); } else if (q.air) { if (q.air > .12) { q.lastAir = q.air; q.lastTop = q.top; } q.air = q.top = 0; }
  }
  function drawTele(y) {
    const q = tele, n = (v, d, u = '') => v === null ? '-' : v.toFixed(d) + u, slip = car.speed > 3 ? Math.atan2(car.left, Math.abs(car.fwd)) * 57.3 : 0;
    const l = [['CORNER G', n(Math.abs(q.lat), 2)], ['PEAK', n(q.peak, 2)], ['GAS/BRAKE G', n(q.lon, 2)], ['WEIGHT', n(car.load * 100, 0, '%')], ['DOWNFORCE G', n((car.aero || 0) / 9.81, 2)], ['SLIDE', n(Math.abs(slip), 0, ' DEG')], ['WHEELSPIN', n(car.wheelspin * 100, 0, '%')], ['0-100', n(q.to100, 1, ' S')], ['100-0', n(q.stop, 0, ' M')], ['LAST AIR', n(q.lastAir, 2, ' S')], ['HEIGHT', n(q.lastTop, 1, ' M')]];
    hud.panel(3, y, 126, l.length * 10 + 7); l.forEach(([a, b], i) => { hud.text(a, 8, y + 4 + i * 10, { c: DIM }); hud.text(b, 124, y + 4 + i * 10, { a: 1 }); });
  }
  // Two graphs next to the steering sliders: beside them on a wide screen, below them on a tall one. The right stick moves the dot.
  function drawSteering() {
    const v = veh(), top = Object.values(REAL[v.name] ?? {})[1] ?? 100, kmh = Math.min(S.steerAt, Math.max(25, Math.floor(top / 25) * 25)), q = steerGraphs(v, kmh), tall = W < 400, x = tall ? 7 : 236, w = tall ? W - 14 : W - 240, h = tall ? 96 : 116, y = tall ? H - 2 * h - 6 : 3, u = Math.abs(pad.axes[2]), i = Math.min(19, Math.floor(u * 20)), GAME = '#ffb13c', TRUE = '#63c7e8', sp = S.mph ? `${Math.round(kmh / 1.609)} MPH` : `${kmh} KM/H`;
    if (tall && H < 420) return;
    hud.graph(x, y, w, h, `STICK TO CORNERING, ${sp}`, 'STICK 0 TO 100%', [[q.holdReal, TRUE], [q.hold, GAME]], u > .04 ? [u, lerp(q.hold[i], q.hold[i + 1], u * 20 - i)] : null);
    hud.graph(x, y + h + 2, w, h, 'AFTER A SUDDEN HALF STICK', '0 TO 1 SECOND', [[q.turnReal, TRUE], [q.turn, GAME]]);
    hud.text('GAME', x + w - 12, y + h - 26, { a: 1, c: GAME }); hud.text('REAL CAR', x + w - 12, y + h - 36, { a: 1, c: TRUE });
  }
  const saveTune = () => store.set('tune', TUNE);
  function menuItems() {
    if (S.page === 'setup') return setupItems(); if (S.page === 'bench') return [];
    const tuner = ([k, label, lo, hi, hint]) => ({ label, hint, value: `${Math.round(TUNE[k] * 100)}%`, bar: (TUNE[k] - lo) / (hi - lo), mark: (1 - lo) / (hi - lo), set: f => { TUNE[k] = Math.round((lo + f * (hi - lo)) * 20) / 20; saveTune(); }, step: d => { TUNE[k] = clamp(Math.round(TUNE[k] * 20 + d) / 20, lo, hi); saveTune(); } });
    if (S.page === 'steering') return [{ label: 'Vehicle', value: `< ${veh().name} >`, step: d => setVehicle(d) }, { label: 'Graphs at', hint: '[rs] moves the dot', value: `< ${S.mph ? Math.round(S.steerAt / 1.609) + ' MPH' : S.steerAt + ' KM/H'} >`, step: d => { S.steerAt = clamp(S.steerAt + d * 25, 25, 250); } }, ...STEERING.map(tuner),
      { label: 'Reset to standard', go: () => { for (const [k] of STEERING) TUNE[k] = 1; saveTune(); } }, { label: 'Try it', go: resume }, { label: 'Back', go: () => open('handling') }];
    if (S.page === 'handling') return [...TUNING.map(tuner), { label: 'Steering', value: STEERING.every(([k]) => TUNE[k] === 1) ? 'Standard' : 'Custom', hint: '[f4] Graphs next to a real car', go: () => open('steering') },
      { label: 'Reset to standard', go: () => { for (const k in TUNE) TUNE[k] = 1; saveTune(); } }, { label: 'Set up this car', value: Object.keys(setupDiff(veh())).length ? 'Changed' : 'Stock', hint: '[f2] This vehicle, with test bench', go: () => open('setup') }, { label: 'Try it', go: resume }, { label: 'Back', go: () => open('main') }];
    if (S.page === 'race') {
      const pick = (k, n) => d => { RS[k] = (RS[k] + d + n) % n; store.set('race', RS); };
      const m = MAPS[venue()], lk = lapsOf(m), n = RACE_LAPS[RS[lk]];
      return [{ label: 'Where', value: `< ${m.name} >`, hint: m.race?.name ?? 'Tarmac, kerbs and gravel traps', go: () => showSeason(m), step: d => { const l = MAPS.filter(q => q.grid); RS.at = l[(l.indexOf(m) + d + l.length) % l.length].id; store.set('race', RS); } },
        { label: 'Cars', value: `< ${(m.race?.cars ?? RACE_CARS)[RS.cars]} >`, hint: [m.race?.field ?? 'Everybody in one, you too', `A whole field of ${veh().name}s`, m.race?.mixed ?? `Road cars, and your ${veh().name}`][RS.cars], step: pick('cars', 3) }, { label: 'Laps', value: `< ${n} >`, hint: `${(m.km * n).toFixed(1)} km`, step: pick(lk, RACE_LAPS.length) },
        { label: 'Rivals', value: `< ${RS.rivals} >`, step: d => { RS.rivals = clamp(RS.rivals + d * 2, 1, 19); store.set('race', RS); } }, { label: 'Difficulty', value: `< ${LEVELS[RS.level][0]} >`, hint: 'How close to the limit they drive', step: pick('level', LEVELS.length) }, { label: 'You start from', value: `< ${RACE_FROM[RS.from]} >`, step: pick('from', 3) },
        { label: 'Start race', go: goRace }, ...(venue() === mapIndex ? [] : [{ label: 'Just drive there', go: () => travel(venue()) }]), { label: 'Back', go: () => open('main') }];
    }
    const row = (m, i) => ({ label: m.name, value: `${i === mapIndex ? 'Here  ' : ''}${m.places ? `${(found[m.id] ?? []).length}/${m.places.length}` : ''}`, hint: m.blurb, go: () => travel(i) });
    // The 2026 season: to go there, or, coming from the race menu, to race there. Twelve rounds at a time, that is what fits.
    if (S.page === 'season') { const race = S.back === 'race', half = S.half; return [{ label: 'Rounds', value: half ? race ? '< 13 to 23, others >' : '< 13 to 23 >' : '< 1 to 12 >', step: () => { S.half = half ? 0 : 1; } }, ...MAPS.map((m, i) => [m, i]).filter(([m]) => m.f1 && (m.f1 > 12) === !!half).map(([m, i]) => ({ ...row(m, i), label: `${m.f1} ${m.name}`, hint: `${m.gp}, ${m.town}, ${m.km.toFixed(2)} km`, ...(race ? { go: () => { RS.at = m.id; store.set('race', RS); open('race'); } } : {}) })), ...(race && half ? MAPS.filter(m => m.grid && !m.f1).map(m => ({ label: m.name, hint: m.race?.name ?? 'Tarmac, kerbs and gravel traps', go: () => { RS.at = m.id; store.set('race', RS); open('race'); } })) : []), { label: 'Back', go: () => open(race ? 'race' : 'worlds') }]; }
    if (S.page === 'worlds') return [...MAPS.map((m, i) => [m, i]).filter(([m]) => !m.f1).map(([m, i]) => row(m, i)), { label: '2026 F1 season', value: world.map.f1 ? 'Here  23 circuits' : '23 circuits', hint: 'All the real circuits, full size', go: () => showSeason(world.map) }, { label: 'Back', go: () => open('main') }];
    if (S.page === 'radio' || S.page === 'ipad') {
      const tv = S.page === 'ipad', r = tv ? ipad : music, cut = (s, n = 21) => s.length > n ? s.slice(0, n - 1).trim() + '.' : s, last = !r.ready && r.saved, name = d => cut(plain(d) || 'Chosen', 17), seat = !!vehMesh().cab.mate;
      return [...(r.busy ? [{ label: tv ? 'Video folder' : 'Music folder', value: `Looking... ${r.count}`, go: () => { } }] : [...(last ? [{ label: 'Play last folder', value: name(r.saved.name), hint: 'The browser may ask to allow it', go: () => r.restore() }] : []),
        { label: `${r.ready || last ? 'Change' : 'Choose'} ${tv ? 'video ' : ''}folder`, value: r.ready ? name(r.folder) : '', hint: r.ready ? `${r.count} ${tv ? 'videos' : 'songs'}. Enter to pick another` : tv ? 'Pick a folder of videos to play' : 'Each subfolder becomes a station', go: () => r.choose() }]),
      ...(r.ready ? [{ label: tv ? 'iPad' : 'Radio', value: `< ${r.on ? 'On' : 'Off'} >`, hint: `${tv ? '[,]' : '[j]'} while driving`, step: () => r.power() }, ...(tv && r.stations.length < 2 ? [] : [{ label: tv ? 'Playlist' : 'Station', value: `< ${cut(plain(r.station.name) || `${tv ? 'List' : 'Station'} ${r.at + 1}`, 17)} >`, hint: `${r.at + 1} of ${r.stations.length}${tv ? '' : '. [i] while driving'}`, step: d => r.tune(d) }]), { label: tv ? 'Video' : 'Song', value: `< ${cut(r.title, 20)} >`, hint: `${tv ? '[.]' : '[u]'} while driving`, step: d => r.skip(d) }] : []),
      { label: tv ? 'iPad volume' : 'Radio volume', value: `${r.volume}`, bar: r.volume / 10, hint: tv ? 'At 0 the radio plays on' : undefined, set: f => r.setVolume(Math.round(f * 10)), step: d => r.setVolume(r.volume + d) },
      ...(tv ? [{ label: 'Co-driver in seat', value: `< ${S.mate ? 'On' : 'Off'} >`, step: () => { S.mate ^= 1; store.set('mate', S.mate); } }, { label: 'Watch from the cabin', hint: seat ? 'Hold [mmb] to look around' : 'No passenger seat in this vehicle', go: () => { setCam(3); resume(); } }] : []), { label: 'Drive', go: resume }, { label: 'Back', go: () => open('main') }];
    }
    if (S.page === 'camera') return [{ label: 'View', value: `< ${CAMS[S.cam]} >`, step: nextCam }, { label: 'Follow angle', value: tiltName(), bar: (S.tilt + 14) / 60, mark: 14 / 60, hint: pad.used ? 'Low to high, chase views only' : '[pgup] [pgdn] while driving', set: f => setTilt(Math.round(f * 30) * 2 - 14), step: d => setTilt(Math.round(S.tilt / 2) * 2 + d * 2) }, { label: 'Auto rise', value: `< ${S.rise ? 'On' : 'Off'} >`, hint: 'Lifts for turns and downhill', step: () => { S.rise ^= 1; store.set('rise', S.rise); } }, { label: 'Field of view', value: `${S.fov}`, bar: (S.fov - 60) / 60, mark: .5, hint: 'Degrees across, 90 is standard', set: f => setFov(60 + Math.round(f * 30) * 2), step: d => setFov(S.fov + d * 2) }, { label: 'Stick look', value: `${Math.round(S.lookK * 100)}%`, bar: (S.lookK - .2) / 1.3, mark: .4 / 1.3, hint: '[rs] 60% is standard', set: f => setLook(.2 + f * 1.3), step: d => setLook(S.lookK + d * .05) }, { label: 'Reset to standard', go: () => { setTilt(0); S.rise = 1; store.set('rise', 1); setFov(90); setLook(.6); } }, { label: 'Back', go: () => open('options') }];
    if (S.page === 'options') return [{ label: 'Fullscreen', value: `< ${document.fullscreenElement ? 'On' : 'Off'} >`, hint: pad.used ? 'No effect? Press [f]' : undefined, step: toggleFull }, { label: 'Gearbox', value: `< ${S.auto ? 'Automatic' : 'Manual'} >`, step: setAuto }, { label: 'Camera', value: CAMS[S.cam], hint: 'View, angle, field of view', go: () => open('camera') }, { label: 'Retro wobble', value: `< ${gfx.wobble ? 'On' : 'Off'} >`, hint: 'Shaky corners, bending textures', step: setWobble }, { label: 'Windows', value: vehMesh().openWheels ? 'None' : `< ${S.windows ? 'Down' : 'Up'} >`, step: setWindows }, { label: 'Sky', value: `< ${skyName()} >`, step: setSky }, { label: 'Constellations', value: `< ${S.figures ? 'On' : 'Off'} >`, hint: '[9] while driving. Star map: [8]', step: setFigures }, { label: 'Weather', value: `< ${weather.label()} >`, hint: '[y] while driving', step: setWeather }, { label: 'Traffic', value: `< ${TRAFFIC_NAMES[S.traffic]} >`, hint: 'Roads are closed during stages', step: setTraffic }, { label: 'People, animals', value: `< ${S.people ? 'On' : 'Off'} >`, step: setPeople }, { label: 'Minimap', value: `< ${hud.turn ? 'Turns with you' : 'North up'} >`, hint: '[7] while driving', step: setMapTurn }, { label: 'Speed in', value: `< ${S.mph ? 'MPH' : 'KM/H'} >`, step: setUnits },
      { label: 'Co-driver', value: `< ${S.voice ? 'On' : 'Off'} >`, step: setVoice }, { label: 'Driver noises', value: `< ${DRIVERS[S.driver]} >`, hint: 'Whoops, gasps and screams', step: setDriver }, { label: 'Volume', value: `${S.volume}`, bar: S.volume / 10, set: f => setVol(Math.round(f * 10)), step: d => setVol(S.volume + d) }, { label: 'Controller rumble', value: `< ${S.rumble ? 'On' : 'Off'} >`, step: setRumble }, { label: 'Back', go: () => open('main') }];
    const best = i => { const b = S.best[bestKey(i)]; return b ? `${clock(b.t)} ${b.m ?? medal(i, b.t)}` : `${(world.stages[i].len / 1000).toFixed(1)} KM`; };
    return [{ label: S.stage ? S.stage.race ? 'Resume race' : 'Resume stage' : 'Free drive', go: resume }, { label: S.stage?.race ? 'New race' : 'Race', value: MAPS[venue()].name, hint: 'Circuit or mountain, against rivals', go: () => { if (world.map.grid) RS.at = world.map.id; open('race'); } }, ...world.stages.map((s, i) => ({ label: s.name, value: best(i), go: () => { startStage(i); resume(); } })),
      ...(S.stage ? [{ label: S.stage.race ? 'Quit race' : 'Quit stage', go: () => { leaveStage(); resume(); } }] : []), { label: 'Back on the road', go: () => { resume(); recover(true); } },
      { label: 'Star map', hint: 'Real stars, tonight. [8] in the car', go: showStars }, { label: 'World', value: world.map.name, go: showWorlds }, { label: 'Vehicle', value: veh().name, go: () => open('vehicle') }, { label: 'Paint', value: `< ${skinsOf(veh())[paintNo()].name} >`, step: d => setSkin(paintNo() + d) }, { label: 'Handling', value: Object.values(TUNE).every(v => v === 1) && !Object.keys(setupDiff(veh())).length ? 'Standard' : 'Custom', go: () => open('handling') }, { label: 'Radio & music folder', value: music.ready ? music.on ? 'On' : 'Off' : '', go: () => open('radio') }, { label: 'iPad & video folder', value: ipad.ready ? ipad.on ? 'On' : 'Off' : '', go: () => open('ipad') }, { label: 'Options', go: () => open('options') }];
  }
  const setVol = v => { S.volume = clamp(v, 0, 10); store.set('volume', S.volume); setVolume(); };
  const setAuto = () => { S.auto ^= 1; sound.send({ auto: S.auto }); };
  const medal = (i, t) => { const g = GOLD(veh(), world.map.id)[i]; return t <= g ? 'GOLD' : t <= g * 1.12 ? 'SILVER' : t <= g * 1.3 ? 'BRONZE' : ''; };
  function pause() { if (S.mode === 'menu') return; S.mode = 'menu'; S.page = 'main'; S.sel = 0; S.toastT = 0; sound.send({ ctl: [0, 0, 1, Math.abs(car.fwd), 0, car.grip, 0] }); mixFx(); setTimeout(() => S.mode === 'menu' && S.page !== 'vehicle' && ctx?.suspend(), 250); }
  function resume() { S.mode = 'play'; ctx?.resume(); keys.clear(); last = performance.now(); }
  async function begin() { if (S.mode !== 'title') return; S.mode = 'starting'; (async () => { if (store.get('radio-on', 0)) await music.restore(); if (store.get('ipad-on', 0)) await ipad.restore(); })(); try { await startAudio(); } catch (e) { console.error(e); } S.mode = 'play'; camera.snap = true; last = performance.now(); toast(W < 300 ? 'Explore, or pick a stage in the menu' : `Explore, or pick a stage with ${ask('[esc]', 9)}`, 5); }
  function place(road, i, dir = 1) {
    world.level = road.y[i] + 1;
    car.reset(road.x[i], road.z[i], Math.atan2(road.tx[i] * dir, road.tz[i] * dir)); prev = null; camera.snap = true; pilot.last = i; S.pilotOn = null; S.wet = 0; S.boom = null; skids.length = 0; steer = 0; life.room(car.x, car.z);
    sound.load(ENGINE_OF[S.vehicle], true, veh().c.box);
  }
  function recover(manual) {
    let q = world.roadAt(car.x, car.z, 48);
    if (!q) { let bd = 1e9; for (const r of world.roads) for (let i = 0; i < r.n; i += 2) { const d = (r.x[i] - car.x) ** 2 + (r.z[i] - car.z) ** 2; if (d < bd) { bd = d; q = { road: r, i }; } } }
    const st = S.stage; let r = q.road, i = q.i, dir = Math.sin(car.yaw) * r.tx[i] + Math.cos(car.yaw) * r.tz[i] >= 0 ? 1 : -1;
    if (st && st.phase === 'countdown') return;
    if (st?.race && !st.race.over) { const e = st.race.me, i = e.i, o = st.race.line.o[i]; place(r = st.s.road, i, 1); car.reset(r.x[i] + r.tz[i] * o, r.z[i] - r.tx[i] * o, car.yaw); e.ghost = 3; e.lost = false; e.lane = undefined; if (manual) toast('Back on the track', 1.2); return; }
    if (st && st.phase === 'run') { dir = 1; if (r !== st.s.road) return place(st.s.road, st.cp ? st.s.cps[st.cp - 1] : st.s.start, 1); }
    place(r, i, dir); if (manual) toast('Back on the road', 1.2);
  }
  // Landmarks: drive up to one and it is ticked off for good.
  const found = store.get('found', {}); let lookT = 0;
  function explore() {
    if ((lookT += 1) % 20 || S.boom || S.stage?.phase === 'countdown') return; const l = world.map.places ?? [], mine = found[world.map.id] ??= [];
    for (const [n, x, z, r] of l) if (!mine.includes(n) && Math.hypot(car.x - x, car.z - z) < r) { mine.push(n); store.set('found', found); beep(988, .09); setTimeout(() => beep(1319, .22), 110); toast(`Found ${n}  ${mine.length}/${l.length}`, 3.4); break; }
  }
  function gateHere() { for (const g of world.gates) if (g.start && Math.hypot(car.x - g.road.x[g.i], car.z - g.road.z[g.i]) < 13 && car.speed < 14) return g.k; return null; }
  function startStage(k) { mendPoles(); const s = world.stages[k]; place(s.road, s.start, 1); life.close(s); for (const o of world.loose) { Object.assign(o, o.home); o.v = null; o.pitch = o.roll = 0; } S.stage = { k, s, phase: 'countdown', t: -3.6, cp: 0, beeped: 4, split: '', splitT: 0, splits: [] }; S.noteKey = null; S.pilot = false; }
  // ---- races, js/race.js -------------------------------------------------------------------
  // Where the next race is, and how many laps count there: a mountain has its own number, because a lap is long.
  const venue = () => { const i = MAPS.findIndex(m => m.grid && m.id === RS.at); return i < 0 ? MAPS.findIndex(m => m.grid) : i; }, lapsOf = m => m.mountain ? 'hill' : 'laps';
  const leaveStage = () => { S.stage = null; car.tow = 1; life.racers = null; }, startGate = k => world.map.grid && !k ? startRace() : startStage(k);
  function goRace() { if (venue() === mapIndex) { startRace(); resume(); } else travel(venue(), startRace); }
  function startRace() {
    const shape = world.map.race?.make ?? 'formula'; if (RS.cars === 0 && veh().shape !== shape) { S.stage = null; setVehicle(VEHICLES.findIndex(v => v.shape === shape) - S.vehicle); } mendPoles();
    const s = world.stages[0], race = new Race(world, s, car, { laps: RACE_LAPS[RS[lapsOf(world.map)]], rivals: RS.rivals, level: RS.level, cars: RS.cars, from: RS.from, vehicle: veh() }), g = race.slot; place(s.road, g.i, 1); car.reset(g.x, g.z, g.yaw); life.close(s); life.racers = race.all.filter(e => !e.me); S.toastT = 0; S.pilot = false; S.noteKey = null;
    S.stage = { k: 0, s: { name: world.map.race?.name ?? 'Grand Prix', road: s.road, start: s.start, cps: [s.start], len: s.len }, race, phase: 'countdown', t: -(LIGHTS + 2 + Math.random() * 1.8), cp: -1, lit: 0, age: 0 }; S.stage.from = S.stage.t;
  }
  function stepRace(st, dt) {
    const race = st.race, e = race.me; st.t += dt; car.tow = race.over ? 1 : e.tow;
    if (st.phase === 'countdown') { const n = clamp(Math.floor(st.t - st.from - .8), 0, LIGHTS); if (n > st.lit) beep(440, .16); st.lit = n; if (st.t >= 0) { st.phase = 'run'; st.lit = 0; beep(1040, .4); say('Go'); toast('GO!', 1); } return; }
    if (st.phase === 'done') { st.age += dt; return; }
    const back = car.vx * st.s.road.tx[e.i] + car.vz * st.s.road.tz[e.i] < -4; e.back = back ? e.back + dt : 0; if (e.fresh > 0) { if (e.fresh === 4) { beep(880, .08); const b = S.best[bestKey('lap')]; if (!b || e.last < b.t) { st.record = true; S.best[bestKey('lap')] = { t: e.last }; store.set('best', S.best); } } e.fresh -= dt; }
    if (race.over) { st.phase = 'done'; beep(1320, .5); nerves.finish(e.place <= 3); say(e.place === 1 ? 'Gold' : 'Finish'); }
  }
  function stepStage(dt) {
    const st = S.stage; if (!st) return; if (st.race) return stepRace(st, dt); if (st.phase === 'done') return;
    st.t += dt; st.splitT -= dt; if (st.phase === 'run') st.slow = (st.slow || 0) + weather.slow(SURF[car.surf]) * dt;
    if (st.phase === 'countdown') { const n = Math.ceil(-st.t); if (n < st.beeped && n <= 3 && n > 0) { st.beeped = n; beep(520); say(String(n)); } if (st.t >= 0) { st.phase = 'run'; beep(1040, .4); say('Go'); toast('GO!', 1); } return; }
    const i = st.s.cps[st.cp], r = st.s.road;
    if (Math.hypot(car.x - r.x[i], car.z - r.z[i]) > r.half + 6) return;
    st.splits.push(st.t); const old = S.best[bestKey(st.k)], d = old?.splits?.[st.cp]; st.split = clock(st.t) + (d ? ` ${st.t < d ? '-' : '+'}${Math.abs(st.t - d).toFixed(2)}` : ''); st.ahead = !d || st.t < d; st.splitT = 3; st.cp++; beep(880, .08);
    if (st.cp === st.s.cps.length) { st.phase = 'done'; st.medal = medal(st.k, st.t / (1 + (st.slow || 0) / st.t)); st.record = !old || st.t < old.t; if (st.record) { S.best[bestKey(st.k)] = { t: st.t, splits: st.splits, ...(st.slow / st.t > .005 && st.medal ? { m: st.medal } : {}) }; store.set('best', S.best); } beep(1320, .5); nerves.finish(!!st.medal); say(st.medal === 'GOLD' ? 'Gold' : st.record ? 'Finish. New best time' : 'Finish'); }
  }
    function paceNote() {
    const q = world.roadAt(car.x, car.z, 14); if (!q) return null; const r = S.stage && S.stage.phase !== 'done' ? S.stage.s.road : q.road; if (q.road !== r) return null;
    const along = car.vx * r.tx[q.i] + car.vz * r.tz[q.i]; if (Math.abs(along) > 2) S.dir = Math.sign(along); if (S.stage?.phase === 'countdown') S.dir = 1;
    const n = world.nextNote(r, q.i, S.dir); if (!n || n.dist > 60 + car.speed * 4.2) return null;
    const key = r.id + ':' + n.note.a; if (S.stage && key !== S.noteKey) { S.noteKey = key; if (S.stage.phase === 'run' && !S.stage.race) say(n.note.jump ? 'Jump' : n.note.grade ? `${n.left ? 'Left' : 'Right'} ${n.note.grade}${n.note.long ? ' long' : ''}` : `Hairpin ${n.left ? 'left' : 'right'}`); }
    return n;
  }

  // ---- simulation ---------------------------------------------------------------------
  let prev = null, last = performance.now(), acc = 0, input = { steer: 0, gas: 0, brake: 0, hand: false }; const parts = [], skids = [], STEP = 1 / 120;
  const camera = { pos: [0, 0, 0], yaw: 0, y: 0, snap: true, fov: 1.05, zoom: 1, tilt: 0, lift: 0, rise: 0, want: 0, wantT: 0 };
  function parkAtStart() { const s = world.stages[0], r = s.road, i = r.wrap(s.start - (r.closed ? 3 : -2)); world.level = r.y[i] + 1; car.reset(r.x[i], r.z[i], Math.atan2(r.tx[i], r.tz[i])); prev = null; camera.snap = true; S.pilotOn = null; pilot.last = i; car.mark2 = car.mark3 = null; }
  parkAtStart();
  function simulate(dt) {
    let inp = readInput(dt); const t = sound.t;
    if (S.pilot) { const q = world.roadAt(car.x, car.z, 48); let k = S.pilotOn;
      if (!k || (q && q.road !== k.road && !world.nearRoad(k.road, car.x, car.z, 30))) { const r = q?.road ?? world.roads[0], i = q?.i ?? 0; k = S.pilotOn = { road: r, dir: Math.sin(car.yaw) * r.tx[i] + Math.cos(car.yaw) * r.tz[i] >= 0 ? 1 : -1 }; }
      if (!k.road.closed && (k.dir > 0 ? pilot.last > k.road.n - 8 : pilot.last < 8) && q?.road !== k.road) S.pilotOn = null;
      if (S.stage?.race) { const e = S.stage.race.me; if ((S.pilotT = (S.pilotT || 0) + 1) % 2 || !e.auto) e.auto = S.stage.race.drive(e, dt * 2); inp = e.auto; } else inp = pilot.input(car, S.stage ? S.stage.s.road : k.road, S.stage ? 1 : k.dir, t, 1, !S.stage, S.stage || !life.cars.length ? 0 : life.c.keep * k.dir * k.road.half * (life.oneWay(k.road) ? 0 : .45), S.stage ? null : life.before(car)); }
    const st = S.stage; weather.racing = !!st && st.phase !== 'done'; if (!S.boom) weather.step(dt, car, S.look.yaw + car.yaw); if (st?.phase === 'countdown') { inp = { ...inp, brake: 1, hand: true }; car.reverse = false; }
    if (S.wet > 0 || S.boom) inp = { steer: 0, gas: 0, brake: 0, hand: false };
    // Holding the brake at a standstill selects reverse, where the pedals swap over.
    if (!car.reverse && inp.brake > .3 && inp.gas < .1 && car.fwd < .6 && !inp.hand && !st?.phase.startsWith('count')) { S.revT = (S.revT || 0) + dt; if (S.revT > .25) car.reverse = true; } else S.revT = 0;
    if (car.reverse && inp.gas > .1 && inp.brake < .1 && car.fwd > -1.2) car.reverse = false;
    if (car.reverse) inp = { ...inp, gas: car.fwd > -11 ? inp.brake * .7 : 0, brake: inp.gas };
    input = inp;
    const v = Math.max(0, car.fwd * (car.reverse ? -1 : 1));
    if (car.burn !== S.burn) { S.burn = car.burn; S.burnT = 0; sound.send({ tc: car.burn ? 0 : S.tc }); } if (car.burn) S.burnT += dt;
    const dip = inp.hand && !car.burn && st?.phase !== 'countdown'; sound.send({ ctl: burnCtl(car, inp, v) ?? [inp.gas, Math.max(inp.brake, dip ? .25 : 0), dip ? 1 : 0, v, clamp(car.ext, -15, 15), car.grip, SURF[car.surf].squeal * (car.air ? 0 : 1)] });
    acc = Math.min(acc + dt, .1);
    while (acc >= STEP) { prev = { x: car.x, y: car.y, z: car.z, yaw: car.yaw, pitch: car.pitch, roll: car.roll }; sound.pump(STEP); car.step(STEP, inp, t); life.touch(car); if (st?.race) { st.race.me.inp = inp; st.race.step(STEP, st.phase !== 'countdown'); } acc -= STEP; }
    if (world.map.edge && Math.max(Math.abs(car.x), Math.abs(car.z)) > world.half - 40) { recover(false); toast('That is as far as this mountain goes', 2.4); }
    if (life.shut && (!st || st.phase === 'done' && !st.race)) life.reopen(); living(dt); if (st?.race) { cheers(st.race); }
    nerves.step(dt, { speed: car.speed, slide: car.burn ? 0 : car.slide, air: car.air, hit: S.boom ? 0 : car.hit, landed: car.landed, gap: car.speed > 19 && !car.air ? Math.min(clearance(), life.gap) : 9, racing: st?.phase === 'run', road: car.onRoad, night: S.now.night > .5, quiet: !!S.boom || !!S.wet });
    if (gearbox.step(dt, sound.t, { gas: inp.gas, speed: car.speed, air: car.air, own: !S.auto && !car.reverse && !car.burn && !inp.hand }) && !S.boom && !S.wet) nerves.botched();
    if (car.hit > BLAST && !S.boom && !S.wet) { const o = life.struck?.[1] > BLAST ? life.struck[0] : null; if (o) life.blow(o); explode(o); }      // and so does the car you hit
    else if (car.hit > 1.2 && !S.boom) { burst(260, .35, clamp(car.hit / 14, .15, 1)); burst(1800, .12, clamp(car.hit / 30, .05, .4)); S.shake = Math.min(1, car.hit / 12); if (car.hit > 5.5) react('crash', 15, 'Crash 1', 'Crash 2', 'Crash 3'); } car.hit = 0; life.struck = null;
    if (car.landed) { burst(130, .28, clamp(car.landed * .9, .2, .9)); S.shake = Math.max(S.shake, clamp(car.landed * .45, .1, .6)); if (car.landed > 1.15) react('land', 60, 'Land 1', 'Land 2'); if (car.landed > .7) toast(`Air ${car.landed.toFixed(1)} s`, 1.4); for (let i = 0; i < 10; i++) dust(car.wheels[i % 4], 1.6); car.landed = 0; }
    S.shake *= Math.exp(-6 * dt); if (S.tele) measure(dt, inp);
    if (S.rumble && pad.used) {                                                // knocks on the heavy motor, tyres and road on the light one
      const s = SURF[car.surf], sp = clamp(car.speed / 30, 0, 1), slip = car.air ? 0 : clamp(Math.max(car.slide, car.wheelspin), 0, 1), road = car.air || s.hard ? 0 : .16 * sp;
      pad.rumble(clamp(S.shake * 1.3, 0, 1) + road * .5, slip * .45 * clamp(car.speed / 5 + (car.burn ? 1 : 0), 0, 1) + road + S.shake * .5, performance.now());
    }
    if ((world.map.water && car.y < -.1 || car.surf === 'river' && !car.air && !car.onRoad) && !S.wet && !S.boom) { S.wet = 1.3; burst(900, .9, .7); toast('SPLASH!', 1.3); react('water', 0, 'Water'); nerves.splash(); for (let i = 0; i < 26; i++) parts.push({ x: car.x, y: Math.max(.2, car.y), z: car.z, vx: (Math.random() - .5) * 9, vy: 3 + Math.random() * 6, vz: (Math.random() - .5) * 9, s: .6, g: 11, life: 1, age: 0, layer: T.spray, c: [255, 255, 255] }); }
    if (S.boom) burn(dt);
    if (S.wet) { car.vx *= .95; car.vz *= .95; if ((S.wet -= dt) <= 0) { S.wet = 0; recover(); } }
    stepStage(dt); explore(); stepLoose(dt); stepPoles(dt); effects(dt); chatter(dt);
  }
  // Dirt from whoever runs wide.
  function cheers(race) { for (const e of race.all) if (!e.me && !e.car.air && Math.hypot(e.x - car.x, e.z - car.z) < 90) { const c = e.car, w = c.wheels[2 + (race.n & 1)]; if (w?.load && (!SURF[w.surf].hard && c.speed > 4 || weather.wet > .35 && c.speed > 12 || c.slide > .4) && Math.random() < .3) dust(w, .8, c); } }
  const living = dt => life.step(dt, car, { eye: gfx.fwd ? Math.atan2(gfx.fwd[0], gfx.fwd[2]) : car.yaw, night: S.now.night });
  // Too fast into something solid: fireball, debris, and the car goes over on its roof before a fresh one appears on the road.
  const flame = (x, y, z, s, up, out, life) => { const a = Math.random() * 6.283, v = out * Math.random(); parts.push({ x, y, z, vx: Math.cos(a) * v, vy: up * (.3 + Math.random()), vz: Math.sin(a) * v, s, g: -1, grow: 2.6, life: life * (.6 + Math.random() * .7), age: 0, layer: T.puff2, fire: true }); };
  function explode(other) {
    
    S.boom = { t: 0, other, side: Math.random() < .5 ? 1 : -1, said: false }; car.vx *= .25; car.vz *= .25; car.r = 0; S.shake = 1.8; toast('WRECKED!', 1.6);
    fireball(car);
  }
  function fireball(car, k = 1) {
    burst(110, 1.9, 1.6); burst(600, .9, .9); burst(3200, .22, .5, 'highpass'); if (ctx) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(28, t + .7); g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + 1); o.connect(g).connect(master); o.start(t); o.stop(t + 1); }
    for (let i = 0; i < 60; i++) flame(car.x + (Math.random() - .5) * 2 * k, car.y + Math.random() * k, car.z + (Math.random() - .5) * 2 * k, .7 + Math.random() * .9, 7, 9, 1.1);
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, v = 4 + Math.random() * 12, hot = Math.random() < .5; parts.push({ x: car.x, y: car.y + .4, z: car.z, vx: Math.cos(a) * v, vy: 5 + Math.random() * 9, vz: Math.sin(a) * v, s: .1 + Math.random() * .16, g: 15, life: 1.3 + Math.random() * .7, age: 0, layer: hot ? T.lamp : T.white, c: hot ? [255, 150, 50] : [40, 38, 40], bounce: true }); }
  }
  function burn(dt) {
    const b = S.boom, M = bodyMatrix(car); b.t += dt; if (Math.random() < dt * 45) flame(M[12] + (Math.random() - .5), M[13] + .2, M[14] + (Math.random() - .5), .45, 3.5, .8, 1);
    const o = b.other; if (o) { if (!b.both && o.boom.t >= 0) { b.both = true; S.shake = 1.8; fireball({ x: o.x, y: o.y + .6, z: o.z }, o.K.L / 2); } if (b.both && Math.random() < dt * 45) { const m = cast.thrown(o, Mat.trs(o.x, o.y, o.z, o.yaw)), h = o.K.m > 2.5 ? 1.4 : .7, q = xform(m, [0, h, (Math.random() - .5) * o.K.L]); flame(q[0], q[1] + .2, q[2], .45 * Math.min(2, o.K.L / 2), 3.5, .8, 1); } }
    if (!b.said && b.t > .75) { b.said = true; const k = ['Boom 1', 'Boom 2', 'Boom 3'].filter(k => k !== S.lastBoom); say(S.lastBoom = k[Math.random() * k.length | 0]); }
    if (b.t > WRECK) { S.boom = null; recover(); nerves.wrecked(); }
  }
  // Lamp posts, signals and stop signs: cut out of the scenery when hit, then they fall on their own.
  const poles = [];
  function stepPoles(dt) {
    for (const { o, vx, vz } of car.felled ?? []) {
      const size = CHUNK * CELL, c = chunks.get(Math.floor((o.x + world.half) / size) * 4096 + Math.floor((o.z + world.half) / size)), at = c?.poles?.get(o), v = Math.hypot(vx, vz), m = new Mesh(300); if (at) gfx.cut(c, at);
      ITEMS[o.t](new Kit(m, 0, 0, 0, 0), o); (S.cut ??= []).push(o); poles.push({ o, mesh: gfx.upload(m), x: o.x, y: o.y + .3, z: o.z, vx: vx * .8, vy: 1.5 + v * .06, vz: vz * .8, way: Math.atan2(vx, vz), tip: .05, w: .8 + v * .05 });
      if (poles.length > 24) { const p = poles.shift(); gfx.free(p.mesh); }
      S.shake = Math.min(1, .25 + v / 60); burst(1900, .3, .5); burst(420, .22, .6); remark('sign', 20, 'Sign 1', 'Sign 2');
      for (let i = 0; i < 12; i++) parts.push({ x: o.x, y: o.y + .4, z: o.z, vx: vx * .5 + (Math.random() - .5) * 7, vy: 2 + Math.random() * 5, vz: vz * .5 + (Math.random() - .5) * 7, s: .07 + Math.random() * .07, g: 13, life: .5 + Math.random() * .5, age: 0, layer: T.lamp, c: [255, 200, 110], bounce: true });
    }
    if (car.felled) car.felled.length = 0; const g = world.gravity / 9.81;
    for (const p of poles) {
      if (p.rest) continue; const G = world.terrain(p.x, p.z); p.vy -= 13 * g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const down = p.y <= G + .12;
      if (down) { p.y = G + .12; p.vy = Math.abs(p.vy) * .25; const k = Math.exp(-3.2 * dt); p.vx *= k; p.vz *= k; }
      p.w += 3.2 * g * Math.sin(p.tip) * dt; p.tip += p.w * dt; if (p.tip > 1.53) { p.tip = 1.53; if (p.w > 1) burst(700, .2, .3); p.w = -Math.abs(p.w) * .18; if (down && Math.hypot(p.vx, p.vz) < .3) p.rest = true; }
    }
  }
  // A new stage starts with every pole back up.
  function mendPoles() { for (const p of poles) gfx.free(p.mesh); poles.length = 0; for (const o of S.cut ?? []) { o.gone = false; const size = CHUNK * CELL, k = Math.floor((o.x + world.half) / size) * 4096 + Math.floor((o.z + world.half) / size), c = chunks.get(k); if (c) { gfx.free(c); chunks.delete(k); } } S.cut = []; }
  function stepLoose(dt) {
    for (const o of world.loose) {
      const dx = o.x - car.x, dz = o.z - car.z;
      if (!o.v && dx * dx + dz * dz < (car.c.len + 1.2) ** 2) {
        const f = Math.abs(dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw)), l = Math.abs(dx * Math.cos(car.yaw) - dz * Math.sin(car.yaw));
        if (f < car.c.len + .45 && l < car.c.w + .5 && car.speed > 1 && car.y - o.y < 2) { const k = o.kind === 'bale' ? .75 : 1.05, sp = car.speed; o.v = [car.vx * k + dx * 1.5, 1.5 + sp * .16, car.vz * k + dz * 1.5]; o.w = [(Math.random() - .5) * sp * .5, (Math.random() - .3) * sp * .5]; if (o.kind === 'bale') { car.vx *= .86; car.vz *= .86; S.shake = .4; } else if (/chev|jump|post/.test(o.kind)) remark('sign', 20, 'Sign 1', 'Sign 2'); burst(o.kind === 'bale' ? 300 : 1500, .16, .4); }
      }
      if (o.v && !o.rest) { o.v[1] -= 13 * world.gravity / 9.81 * dt; o.x += o.v[0] * dt; o.y += o.v[1] * dt; o.z += o.v[2] * dt; o.pitch = (o.pitch || 0) + o.w[0] * dt; o.roll = (o.roll || 0) + o.w[1] * dt; const g = world.terrain(o.x, o.z) + .15; if (o.y < g) { o.y = g; o.v[1] = Math.abs(o.v[1]) * .3; o.v[0] *= .6; o.v[2] *= .6; o.w[0] *= .5; o.w[1] *= .5; if (Math.hypot(...o.v) < .8) { o.v = [0, 0, 0]; o.w = [0, 0]; o.pitch = Math.round((o.pitch || 0) / 1.571) * 1.571 || 1.571; } } }
    }
  }
  function dust(w, power, from = car) {
    const s = SURF[w.surf], c = weather.white > .4 ? SURF.snow.dust : weather.wet > .35 ? [176, 188, 200] : s.dust; if (!c || parts.length > 150) return; const wet = weather.wet > .35 && c !== SURF.snow.dust;       // wet roads throw up spray
    parts.push({ x: w.x + (Math.random() - .5) * .5, y: w.h + .2, z: w.z + (Math.random() - .5) * .5, vx: from.vx * .25 + (Math.random() - .5) * 2, vy: .6 + Math.random() * 1.3 * power, vz: from.vz * .25 + (Math.random() - .5) * 2, s: .5, g: .4, grow: 2.2, life: (.7 + Math.random() * .6) * (wet ? .7 : 1), age: 0, layer: wet ? T.puff1 : T.puff2, c }); }
  function effects(dt) {
    const slip = Math.max(car.slide, car.wheelspin), loud = clamp(car.speed / 30, 0, 1) * .4 + slip;
    if (!car.air) for (const i of [2, 3]) {
      const w = car.wheels[i]; if (!w?.load) continue; if (Math.random() < loud * dt * 55) dust(w, .6 + slip); if (SURF[w.surf].hard && slip > .35 && !car.burn && Math.random() < dt * 30) parts.push({ x: w.x, y: w.h + .2, z: w.z, vx: car.vx * .1, vy: .9, vz: car.vz * .1, s: .4, g: 0, grow: 1.8, life: .8, age: 0, layer: T.puff1, c: [225, 225, 230] });
      if (car.burn && car.wheelspin > .3) {                          // the longer it goes on, the thicker the cloud
        const s = SURF[w.surf], hot = clamp(S.burnT / 1.5, .25, 1); S.shake = Math.max(S.shake, .05); if (parts.length < 240 && Math.random() < dt * 60 * hot) { const c = s.hard ? [214, 214, 222].map(v => v + Math.random() * 30) : s.dust, out = (i === 2 ? -1 : 1) * (.4 + Math.random() * 2.2), back = Math.random() * .9 - .2; parts.push({ x: w.x + (Math.random() - .5) * .4, y: w.h + .25, z: w.z + (Math.random() - .5) * .4, vx: Math.cos(car.yaw) * out - Math.sin(car.yaw) * back, vy: .5 + Math.random() * 1.1, vz: -Math.sin(car.yaw) * out - Math.cos(car.yaw) * back, s: .45, g: -.15, grow: .7 + hot * .4, life: 1 + Math.random() * hot, age: 0, layer: T.puff2, c }); }
      }
      const mark = slip > .14 || input.hand && car.speed > 3 || !SURF[w.surf].hard && w.surf !== 'ice' && car.speed > 4; const p = car['mark' + i];
      if (mark) { if (p && Math.hypot(p.x - w.x, p.z - w.z) > .7) { if (Math.hypot(p.x - w.x, p.z - w.z) < 4) { skids.push([p, { x: w.x, z: w.z, h: w.h }]); if (skids.length > 420) skids.shift(); } car['mark' + i] = { x: w.x, z: w.z, h: w.h }; } else if (!p) car['mark' + i] = { x: w.x, z: w.z, h: w.h }; } else car['mark' + i] = null;
    } else car.mark2 = car.mark3 = null;
    for (let i = parts.length; i--;) { const p = parts[i]; p.age += dt; if (p.age > p.life) { parts.splice(i, 1); continue; } p.vy -= p.g * world.gravity / 9.81 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.bounce) { const h = world.terrain(p.x, p.z) + .1; if (p.y < h && p.vy < 0) { p.y = h; p.vy *= -.4; p.vx *= .6; p.vz *= .6; } } p.s += (p.grow || 0) * dt; }
  }

  // ---- drawing --------------------------------------------------------------------------
  function getChunk(i, j) { const k = i * 4096 + j; let c = chunks.get(k); if (!c) chunks.set(k, c = gfx.upload(buildChunk(world, i, j))); return c; }
  function visibleChunks(x, z, f, far, build) {
    const size = CHUNK * CELL, out = [], HALF = world.half, CN = Math.ceil((world.gn - 1) / CHUNK), at = v => Math.floor((v + HALF) / size), n = Math.ceil((far + 91) / size); let made = 0;
    if (chunks.size > 700) for (const [k, c] of chunks) if (Math.hypot((k >> 12) - at(x), (k & 4095) - at(z)) > n + 3) { gfx.free(c); chunks.delete(k); }
    for (let i = Math.max(0, at(x) - n); i < Math.min(CN, at(x) + n + 1); i++) for (let j = Math.max(0, at(z) - n); j < Math.min(CN, at(z) + n + 1); j++) { const dx = (i + .5) * size - HALF - x, dz = (j + .5) * size - HALF - z, d = Math.hypot(dx, dz); if (d > far + 91) continue; if (f && dx * f[0] + dz * f[2] < -95) { if (d < 200 && made < build && !chunks.has(i * 4096 + j)) { getChunk(i, j); made++; } continue; } out.push([d, i, j]); }
    return out.sort((a, b) => a[0] - b[0]).filter(([d, i, j]) => { if (chunks.has(i * 4096 + j)) return true; if (made >= build) return false; made++; getChunk(i, j); return true; }).map(([, i, j]) => getChunk(i, j));
  }
  // Bikes lean about their tyres, and light things lift the front wheel under power.
  function bodyMatrix(p) {
    const c = car.c, wh = c.wheelie ? clamp((car.push - 3.5) * .055 * c.wheelie, 0, .5) * (car.air ? 0 : 1) : 0; S.wheelieNow = lerp(S.wheelieNow || 0, wh, .12); let M = Mat.trs(p.x, p.y, p.z, p.yaw, p.pitch, p.roll);
    if (S.boom) { const t = S.boom.t, f = Math.min(1, t / 1.25); M = Mat.mul(Mat.trs(0, Math.max(0, 9 * t - 7.2 * t * t) + f * .25, 0), Mat.mul(M, Mat.trs(0, 0, 0, 0, f * 6.2832, f * 3.1416 * S.boom.side))); }
    if (S.wheelieNow > .01) M = Mat.mul(M, Mat.mul(Mat.trs(0, -c.cg, -c.b), Mat.mul(Mat.trs(0, 0, 0, 0, S.wheelieNow), Mat.trs(0, c.cg, c.b))));
    if (c.bike) M = Mat.mul(M, Mat.mul(Mat.trs(0, -c.cg, 0, 0, 0, -car.lean), Mat.trs(0, c.cg, 0))); return M;
  }
  // How many degrees the chase camera should rise by itself. RISE for a turn that comes up in the next 3.5 seconds, or that we are in (the first three quarters
  // of it), to see into it; and downhill as much as the road drops over the next second and a half, up to FALL, or the road would vanish behind the car.
  const RISE = 4, FALL = 8, riseWanted = () => {
    const q = car.speed > 2 && !car.reverse && world.roadAt(car.x, car.z, 14); if (!q) return 0;
    const r = q.road, dir = Math.sin(car.yaw) * r.tx[q.i] + Math.cos(car.yaw) * r.tz[q.i] >= 0 ? 1 : -1, reach = Math.max(18, car.speed * 3.5) / r.step;
    const e = q.i + dir * Math.max(1, Math.round(Math.max(12, car.speed * 1.5) / r.step)), j = r.closed ? r.wrap(e) : clamp(e, 0, r.n - 1), run = (r.closed ? Math.abs(e - q.i) : Math.abs(j - q.i)) * r.step;
    const fall = run ? clamp(Math.atan2(r.y[q.i] - r.y[j], run) * 180 / Math.PI, 0, FALL) : 0;
    return fall + ((r.notes ??= world.paceNotes(r)).some(m => { if (m.jump || m.grade > 5) return false; const len = m.b - m.a; let d = ((dir > 0 ? m.a : m.b) - q.i) * dir; if (r.closed) { d = (d % r.n + r.n) % r.n; if (d > r.n - len) d -= r.n; } return d < reach && d > -len * .75; }) ? RISE : 0);
  };
  function updateCamera(p, dt) {
    const c = camera, S0 = Math.sin(p.yaw), C0 = Math.cos(p.yaw), sp = car.speed, k = v => 1 - Math.exp(-v * dt), sh = () => (Math.random() - .5) * S.shake * .5;
    const size = car.c.cam;
    if (look.on && S.mode !== 'play') unlook(); if (!look.on && S.mode !== 'menu' && (look.t -= dt) <= 0) { look.yaw *= 1 - k(9); look.pitch *= 1 - k(9); if (Math.abs(look.yaw) + Math.abs(look.pitch) < .002) look.yaw = look.pitch = 0; }
    if (S.mode === 'title' || S.mode === 'starting' || S.mode === 'menu' && S.page === 'vehicle') { const q = (S.mode === 'menu' ? 6.6 : 6.4) * (size < 1 ? size * .8 : size), a = S.time * (S.mode === 'menu' ? .5 : .16) + p.yaw + 2.3, x = p.x + Math.sin(a) * q, z = p.z + Math.cos(a) * q; return { pos: [x, Math.max(p.y + 1.5, world.terrain(x, z) + .5), z], at: [p.x, p.y + (S.mode === 'menu' ? .1 - q * .13 : .75), p.z], up: [0, 1, 0], fov: .95 }; }
    if (S.cam >= 2 && !S.boom) {
      const M = bodyMatrix(p), o = vehMesh(), cabin = S.cam === 3, e = cabin ? o.eye.slice() : o.hood, w = cabin && !o.barAt ? [M[4], M[5], M[6]] : [M[4] * .6, 1, M[6] * .6];
      if (cabin) { c.sway = lerp(c.sway || 0, clamp(car.r * sp * .0016, -.022, .022), k(4)); e[0] -= c.sway; e.forEach((v, i) => e[i] = v + sh() * .1); }          // your head leans in corners
      const side = cabin && !o.barAt ? 1.9 : 2.7; look.yaw = clamp(look.yaw, -side, side); const ly = look.yaw, lp = clamp(look.pitch, -.75, .9) - (cabin ? .13 : .005), to = [e[0] + Math.sin(ly) * Math.cos(lp) * 10, e[1] + Math.sin(lp) * 10, e[2] + Math.cos(ly) * Math.cos(lp) * 10], local = cabin && { eye: e, at: to, up: o.barAt ? [0, 1, 2].map(i => M[i * 4] * w[0] + M[i * 4 + 1] * w[1] + M[i * 4 + 2] * w[2]) : [0, 1, 0] };
      return { pos: xform(M, e).map(v => cabin ? v : v + sh() * .3), at: xform(M, to), up: w, local, fov: 1.12 + (cabin ? 0 : clamp(sp / 60, 0, 1) * .18) };
    }
    const vy = sp > 3 && !car.reverse ? Math.atan2(car.vx, car.vz) : p.yaw, want = p.yaw + clamp(wrapAngle(vy - p.yaw), -1, 1) * .55; if (c.snap) { c.yaw = p.yaw; c.y = p.y; c.tilt = S.tilt; c.lift = c.rise = 0; c.snap = false; }
    if (S.mode === 'play') { if ((c.wantT -= dt) <= 0) { c.wantT = .1; c.want = S.rise && !S.boom ? riseWanted() || 0 : 0; } const d = c.want - c.lift, m = 1.6 * Math.max(1, Math.abs(d) / 4) * dt; c.lift += clamp(d, -m, m); c.rise += (c.lift - c.rise) * k(3); }
    c.tilt += (S.tilt - c.tilt) * k(12); const tilt = c.tilt + c.rise;
    c.yaw += wrapAngle(want - c.yaw) * k(6.5); c.y += (p.y - c.y) * k(12); c.zoom += ((S.boom ? Math.max(1.9, ZOOM[S.zoom]) : ZOOM[S.zoom]) - c.zoom) * k(S.boom ? 5 : 9); let D = 5.9 * c.zoom * size + sp * .022, h = 2.05 * c.zoom ** 1.12 * (size < 1 ? .9 : size); const fx = Math.sin(c.yaw + look.yaw), fz = Math.cos(c.yaw + look.yaw), ahead = 2.2 * Math.max(0, 1 - Math.abs(look.yaw) - Math.abs(look.pitch) - Math.max(0, tilt) / 26);        // from high up, aim at the car itself or its tail leaves the screen
    if (look.pitch || tilt) { const r = Math.hypot(D, h), el = clamp(Math.atan2(h, D) + tilt * Math.PI / 180 - look.pitch, -.05, 1.4); D = r * Math.cos(el); h = r * Math.sin(el); }
    // Keep the camera out of buildings: pull it in, and up, when a wall is behind the car.
    let free = D; scan: for (let t = 1; t <= D; t += .25) { const x = p.x - fx * t, z = p.z - fz * t; if (world.walled(x, z, c.y + h * t / D, .7)) { free = Math.max(1, t - .25); break scan; } }
    c.free = Math.min(free / D, (c.free ?? 1) + dt * 1.2); const E = D * c.free, x = p.x - fx * E, z = p.z - fz * E, y = Math.max(c.y + h + (D - E) * .35, world.ground(x, z).h + 1);
    return { pos: [x + sh(), y + sh(), z + sh()], at: [p.x + S0 * ahead, c.y + .85, p.z + C0 * ahead], up: [0, 1, 0], clear: E, fov: 1.02 + clamp(sp / 55, 0, 1) * .24 };
  }
  function render(dt) {
    const a = clamp(acc / STEP, 0, 1), q = prev ?? car, p = { yaw: q.yaw + wrapAngle(car.yaw - q.yaw) * a }; for (const k of ['x', 'y', 'z', 'pitch', 'roll']) p[k] = lerp(q[k], car[k], a);
    if (S.mode !== 'menu') if ((S.clock += dt / DAY) >= 1) { S.clock--; S.days++; } const stars = S.mode === 'menu' && S.page === 'stars', plain = skyNow(); aurora.step(dt, world, car.x, car.z, S.days, plain.night); const sky0 = stars ? { ...aurora.sky(SKIES[2]), cloud: 0, sunCol: [0, 0, 0] } : weather.sky(aurora.sky(plain)), sky = S.now = far_(sky0), cam = stars ? gaze(dt) : updateCamera(p, dt); S.now.stars = starsNow(); if (!stars) { if (S.mode === 'play' || S.mode === 'menu' && S.page !== 'vehicle') cam.fov = 2 * Math.atan(Math.tan(cam.fov / 2) * Math.tan(S.fov * Math.PI / 360)); if (W < H) cam.fov = 2 * Math.atan(Math.tan(cam.fov / 2) * Math.min(1.75, .95 * H / W)); else if (W > 2.4 * H) cam.fov = 2 * Math.atan(Math.tan(cam.fov / 2) * Math.sqrt(2.4 * H / W)); } gfx.begin(cam, sky, S.time); gfx.crowd(S.time, crowd.base, crowd.hot);
    const M = bodyMatrix(p); { const [x, y, z] = vehMesh().lamp, dip = (y + car.c.cg) / 9, o = xform(M, [0, 0, 0]), way = (a, b, c) => xform(M, [a, b, c]).map((v, i) => v - o[i]); gfx.headlights([1, -1].map(e => xform(M, [x * e, y, z])), [1, -1].map(e => way(x ? e * .055 : 0, -dip, 1))); }   // one beam per lamp; a bike's two are the same lamp
    const braking = input.brake > .1 && S.mode === 'play' && !car.reverse, lights = sky.lights; gfx.taillights(xform(M, vehMesh().tail), [-M[8], -M[9] - .3, -M[10]], lights * (braking ? .8 : .36));
    const zap = weather.light, glow = !S.boom ? zap?.p : Math.max(0, 1 - S.boom.t * 1.3) + (.3 + Math.random() * .15) * clamp((WRECK - S.boom.t) * 2, 0, 1), blaze = () => gfx.firelight(S.boom ? [p.x, p.y + 1.5, p.z] : zap.at, glow); if (glow) blaze();
    if (world.skyline) { const q = S.skyAt; if (!q || Math.hypot(q[0] - cam.pos[0], q[1] - cam.pos[1], q[2] - cam.pos[2]) > 160) { const m = new Mesh(4400); world.skyline(m, ...cam.pos); if (horizon) gfx.free(horizon); horizon = gfx.upload(m); S.skyAt = cam.pos.slice(); } }
    const mist = lerp(world.map.id === 'moon' ? .42 : lerp(.62, .5, sky.night), 1, weather.k.sky ? smooth(0, .8, weather.a) * (weather.k.sky.far > 300 ? .5 : 1) : 0); if (horizon) gfx.horizon(horizon, [cam.pos[0], world.skyline ? cam.pos[1] : 0, cam.pos[2]], sky, mist);
    if (stars) return drawHud(); if (vista) gfx.vista(vista, sky, world.skyline ? mist : 1); cast.lamps(life, cam, sky, dt);
    for (const c of visibleChunks(cam.pos[0], cam.pos[2], gfx.fwd, sky.view ?? sky.far, 2)) gfx.draw(c);
    if (world.map.water) gfx.draw(water, Mat.trs(Math.round(cam.pos[0] / 26) * 26, Math.sin(S.time * .8) * .08, Math.round(cam.pos[2] / 26) * 26), [S.time * .03, S.time * .021]);
    for (const o of world.loose) { const dx = o.x - cam.pos[0], dz = o.z - cam.pos[2]; if (dx * dx + dz * dz < 260 * 260 && dx * gfx.fwd[0] + dz * gfx.fwd[2] > -4) gfx.draw(looseMesh[o.kind], Mat.trs(o.x, o.y, o.z, o.yaw, o.pitch || 0, o.roll || 0)); }
    for (const p of poles) { const dx = p.x - cam.pos[0], dz = p.z - cam.pos[2]; if (dx * dx + dz * dz < 200 * 200 && dx * gfx.fwd[0] + dz * gfx.fwd[2] > -12) gfx.draw(p.mesh, Mat.mul(Mat.trs(p.x, p.y, p.z, p.way, p.tip, 0), Mat.trs(0, 0, 0, p.o.yaw - p.way))); }
    if (S.stage?.race) { view3.draw(S.stage.race, cam, sky, a); view3.lamps(S.stage.race, S.stage.lit); }
    cast.draw(life, cam, sky, S.time, { rain: weather.k.rain && weather.a > .5 });
    // Tyre marks: leave out the ones too thin on screen to draw whole, and soften the ones that nearly are.
    const F0 = H / 2 / Math.tan(cam.fov / 2); for (const [lo, hi, k] of [[.7, 1.6, .74], [1.6, 1e9, .52]]) { dyn.n = 0; for (const [m, n] of skids) {
      const dx = n.x - m.x, dz = n.z - m.z, l = Math.hypot(dx, dz) || 1, X = m.x - cam.pos[0], Z = m.z - cam.pos[2], D = Math.hypot(X, Z) || 1, across = Math.abs(dz * X - dx * Z) / l / D, px = .2 * F0 / D * Math.hypot(Math.sqrt(Math.max(0, 1 - across * across)), across * Math.max(.3, cam.pos[1] - m.h) / D); if (px < lo || px >= hi) continue;
      const u = dz / l * .1, v = -dx / l * .1; dyn.quad([m.x + u, m.h + .07, m.z + v], [n.x + u, n.h + .07, n.z + v], [n.x - u, n.h + .07, n.z - v], [m.x - u, m.h + .07, m.z - v], T.white); } gfx.darken(dyn, k); }
    dyn.n = 0; { const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([l, f]) => [l * (car.c.w + .07), f * (car.c.len + .05)]).map(([l, f]) => { const x = p.x + Math.sin(p.yaw) * f + Math.cos(p.yaw) * l, z = p.z + Math.cos(p.yaw) * f - Math.sin(p.yaw) * l; return [x, world.ground(x, z).h + .09, z]; }); if (S.cam < 2 || S.boom) { dyn.quad(...c, T.white); gfx.darken(dyn, .42); dyn.n = 0; } }
    const st = S.stage; if (st && !st.race && st.phase !== 'done') { const r = st.s.road, i = st.s.cps[st.cp], w = r.half + .6; if (Math.hypot(r.x[i] - p.x, r.z[i] - p.z) < 300 && st.cp < st.s.cps.length - 1) for (const e of [1, -1]) { const x = r.x[i] + r.tz[i] * w * e, z = r.z[i] - r.tx[i] * w * e, y = r.y[i]; dyn.box(x - .13, y - .5, z - .13, x + .13, y + 2.6, z + .13, T.post); dyn.quad([x, y + 2.6, z], [x + r.tz[i] * e * -1.3, y + 2.3, z + r.tx[i] * e * 1.3], [x + r.tz[i] * e * -1.3, y + 2, z + r.tx[i] * e * 1.3], [x, y + 1.7, z], T.brake, [255, 200, 90]); } }
    const F = world.map.flyer; if (F) { const [kind, n, up, cx, cz, r] = F, f = flyer(kind), base = world.terrain(cx, cz) + up; for (let i = 0; i < n; i++) {
      const a = S.time * { dragon: .13, sleigh: .09, ufo: .11, blimp: .025, balloon: .008 }[kind] + i * 6.2832 / n + 1, rr = r * (1 - .35 * (i % 2)), M = Mat.trs(cx + Math.sin(a) * rr, base + 9 * Math.sin(a * 3 + i), cz + Math.cos(a) * rr, f.spin ? S.time * f.spin : a + 1.571, 0, kind === 'dragon' ? -.25 : 0, kind === 'dragon' ? 1.5 : 1); gfx.draw(f.body, M);
      if (f.wing) for (const e of [1, -1]) { const flap = Math.sin(S.time * 3.4) * .6 + .1; gfx.draw(f.wing, Mat.mul(M, Mat.mul(e > 0 ? Mat.trs(1.2, .8, 1) : new Float32Array([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -1.2, .8, 1, 1]), Mat.trs(0, 0, 0, 0, 0, flap)))); }
    } }
    weather.far(far, gfx, cam, sky, 1 / F0); weather.near(dyn, gfx, cam, car, 1 / F0);
    const R = gfx.right, U = gfx.upv, Q = world.map.motes; if (Q) for (let i = 0; i < Q.n; i++) {                       // snow, petals, sand, fireflies: a box of specks around the camera
      const L = 24, wrap = v => ((v % L) + L) % L - L / 2, w = Q.wind ?? .6, x = wrap(hash2(i, 1) * L + S.time * w + Math.sin(S.time + i) * .5 - cam.pos[0]), y = wrap(hash2(i, 2) * L - S.time * Q.fall * (.7 + hash2(i, 4) * .6) - cam.pos[1]) * .5 + 1.5, z = wrap(hash2(i, 3) * L + Math.cos(S.time * .8 + i) * .5 - cam.pos[2]); if (Math.hypot(x, y, z) < 1.6) continue;
      const s = Q.s, c = (a, b) => [cam.pos[0] + x + (R[0] * a + U[0] * b) * s, cam.pos[1] + y + (R[1] * a + U[1] * b) * s, cam.pos[2] + z + (R[2] * a + U[2] * b) * s]; dyn.quad(c(-1, 1), c(1, 1), c(1, -1), c(-1, -1), Q.lit ? T.lamp : T.white, Q.c);
    }
    const puffs = fire => { for (const o of parts) { if (!!o.fire !== fire) continue; const s = o.s * .7, D = fire ? 9 : Math.hypot(o.x - cam.pos[0], o.y - cam.pos[1], o.z - cam.pos[2]) - s; if (D < 2.6) continue; const f = Math.max(o.age / o.life, D < 3.6 ? .7 : 0), l = o.layer === T.puff2 ? (f > .66 ? T.puff0 : f > .3 ? T.puff1 : T.puff2) : o.layer, c = (i, j) => [o.x + (R[0] * i + U[0] * j) * s, o.y + (R[1] * i + U[1] * j) * s, o.z + (R[2] * i + U[2] * j) * s]; dyn.quad(c(-1, 1), c(1, 1), c(1, -1), c(-1, -1), l, o.fire ? f < .16 ? [255, 244, 170] : f < .36 ? [255, 176, 48] : f < .55 ? [226, 84, 24] : [62, 56, 56] : o.c); } };
    puffs(false); gfx.drawNow(dyn); if (parts.some(o => o.fire)) { dyn.n = 0; puffs(true); gfx.firelight(cam.pos, 0); gfx.tint([1, 1, 1]); gfx.drawNow(dyn); gfx.tint(sky.tint); if (glow) blaze(); }   // flames make their own light
    const o = vehMesh(), c = car.c, show = S.mode === 'title' || S.mode === 'starting' || (S.mode === 'menu' && S.page === 'vehicle');
    const wheels = (M, front) => {
      const wheel = (x, z, front, drop, steer) => { const R = c.r[front ? 0 : 1], turn = (front ? car.spin : car.spinRear) / R; gfx.draw(front ? o.wheelF : o.wheelR, Mat.mul(M, Mat.mul(Mat.trs(x, R - c.cg + drop, z, steer), Mat.trs(0, 0, 0, 0, -turn % 6.2832)))); };
      const drop = i => c.travel ? (car.wheels[i]?.drop ?? c.sag) - c.sag : clamp(car.wheels[i]?.drop ?? 0, -c.sag, c.sag * 1.4) - c.sag * .6;
      if (o.bike) { wheel(0, c.a, true, drop(0) * .6, car.steer); wheel(0, -c.b, false, drop(2) * .6, 0); }
      else for (const e of [1, -1]) { const x = e * (c.w - .07); for (const [z, f] of o.axles ?? [[c.a, 1], [-c.b, 0]]) if (f || !front) wheel(x, z, !!f, drop((f ? 0 : 2) + (e > 0 ? 0 : 1)), f ? car.steer : 0); }
    };
    if (cam.local) drawCabin(o, cam, sky, wheels, dt); else {
      if (S.boom) gfx.tint(sky.tint.map(v => v * .16));                            // scorched
      gfx.draw(o.body, M); for (const k of ['nose', 'lid']) if (o[k]) gfx.draw(o[k], M); if (o.bars) gfx.draw(o.bars, Mat.mul(M, Mat.trs(...o.barAt, car.steer))); if (o.rider && (S.cam < 2 || show || S.boom)) gfx.draw(o.rider, M);
      if (braking || lights > .1) { gfx.lit(braking ? 1 : .62); gfx.draw(o.brake, M); gfx.lit(1); }
      wheels(M);
    }
    drawHud();
  }
  // The inside view: the vehicle's own cabin, live instruments, and your hands on the wheel (the right one goes for the gear lever).
  function drawCabin(o, cam, sky, wheels, dt) {
    const c = o.cab, t = sound.t, kmh = speed(), night = sky.lights > .3; cluster.mph = S.mph; S.dial = Math.max(S.dial, S.mph ? 120 : 200, Math.ceil(kmh / 40) * 40); const max = Math.ceil(t.redline * 1.08 / 1000) * 1000;
    cluster.draw(c.style, { rpm: Math.round(t.rpm), f: t.rpm / max, n: Math.min(20, max / 1000), red: t.redline / max, v: kmh / S.dial, top: S.dial, kmh: Math.round(kmh), gear: car.reverse ? 'R' : t.gear < 1 ? 'N' : t.gear, shifting: t.shifting, boost: t.boost || 0, hot: t.limiter || t.rpm > t.redline * .95, hand: input.hand, tc: S.tc, night });
    gfx.put('dash', cluster.g, 64, night ? (r, g, b) => Math.max(r, g, b) > 110 : null);
    gfx.inside(cam.local.eye, cam.local.at, cam.local.up, cam.fov, sky.tint.map((v, i) => v * .92 + [.16, .11, .07][i] * sky.lights));
    if (o.openWheels) { gfx.draw(o.body); wheels(gfx.I); } else if (o.bareWheels) wheels(gfx.I, true);
    if (o.nose) gfx.draw(o.nose); gfx.draw(c.inner);
    const W = Mat.mul(c.wheelAt, c.yaw ? Mat.trs(0, 0, 0, car.steer) : Mat.trs(0, 0, 0, 0, 0, clamp(-car.steer * c.turn, -1.7, 1.7))); gfx.draw(c.wheel, W);
    const L = c.lever, K = S.stick ??= { x: 0, z: 0, gear: 0, nudge: 0, t: 0 }; if (L) {
      // An automatic changes gear by itself: the lever stays in drive (or reverse) and both hands stay on the wheel.
      const own = !!S.auto, g = car.reverse ? -1 : own ? 1 : t.gear, [tx, tz] = leverAt(own && L.kind !== 'seq' ? { kind: 'auto' } : L, g, t.gears, t.shifting && g === K.gear); if (g !== K.gear) { K.nudge = g > K.gear ? -1 : 1; K.t = .16; K.gear = g; } K.t -= dt;
      const goal = L.kind === 'seq' ? [0, K.t > 0 && !own ? K.nudge * .06 : 0] : [tx, tz], step = (L.kind === 'auto' ? .35 : 1.15) * dt, to = (k, v, d) => { K[k] += clamp(v - K[k], -d, d); };
      if (Math.abs(goal[0] - K.x) > .002) { if (Math.abs(K.z) > .004) to('z', 0, step); else to('x', goal[0], step); } else to('z', goal[1], step);          // across only through neutral, like the real gate
      const moving = Math.hypot(goal[0] - K.x, goal[1] - K.z) > .004 || K.t > 0; if (!own && (moving || t.shifting && L.kind !== 'auto') && S.mode === 'play') S.reachT = .22;
      const H = L.at[1] - L.foot[1]; gfx.draw(c.stick, new Float32Array([1, 0, 0, 0, K.x / H, 1, K.z / H, 0, 0, 0, 1, 0, ...L.foot, 1]));
    }
    S.reachT = Math.max(0, (S.reachT || 0) - dt); S.reach = lerp(S.reach, S.reachT > 0 && L ? 1 : 0, damp(16, dt));
    dyn.n = 0; if (o.geo && S.win < 1) for (const e of [1, -1]) {                // side glass, sliding down into the doors
      const { W, R, roof, cowl, belt, fb, ft, rt, rb } = o.geo, f = 1 - S.win, a = [e * W, cowl, fb], b = [e * W, belt, rb], q = (l, h) => l.map((v, i) => lerp(v, h[i], f)); dyn.quad(q(a, [e * R, roof, ft]), q(b, [e * R, roof, rt]), b, a, T.glass, [255, 255, 255], [0, 0, 1.6, 0, 1.6, f, 0, f]);
    }
    if (o.geo && !S.boom) weather.screen(dyn, o.geo, S.mode === 'play' ? dt : 0, car.speed);
    if (c.mate && S.mate) mate.draw(dyn, c.mate, ipad, { dt, time: S.time, lean: -car.r * car.speed * .012, shake: S.shake || 0, talk: talking?.until > ctx?.currentTime, stare: look.yaw < -.6 }); else if (c.notes) gfx.draw(c.notes);
    c.hands.forEach((h, i) => {
      let p = xform(W, h.p), d = norm3(xform(W, h.p.map((v, j) => v + h.d[j])).map((v, j) => v - p[j])); if (i && L && S.reach > .02) { p = p.map((v, j) => lerp(v, L.at[j] + [K.x, .012, K.z - .012][j], S.reach)); d = norm3(d.map((v, j) => lerp(v, [1, 0, 0][j], S.reach))); }
      hand(dyn, p, d, c.glove); const e = h.elbow, w = p.map((v, j) => v + (e[j] - v) * .12 - (j === 2 ? .015 : 0)); limb(dyn, p, w, .024, tone(c.glove, .9), T.white, .026); limb(dyn, w, e, .031, c.sleeve, T.white, .05); if (look.yaw || look.pitch) { const s = i ? -1 : 1; limb(dyn, e, [o.eye[0] + s * .2, o.eye[1] - .24, o.eye[2] - .12], .05, c.sleeve, T.white, .07); }
    }); gfx.drawNow(dyn);
  }
  const altitude = () => S.mph ? `${Math.round(car.y * 3.28084 / 10) * 10} FT` : `${Math.round(car.y)} M`;
  function drawHud() {
    const g = hud.g, t = sound.t, st = S.stage; g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
    if (S.mode === 'title' || S.mode === 'starting') {
      const k = W < 300 ? 2 : 4, y = Math.round(H * .13); hud.text('LOOSE', W / 2, y, { k, a: .5 }); hud.text('GRAVEL', W / 2, y + 8.6 * k, { k, a: .5, c: ORANGE });
      if (S.mode === 'starting' || S.time % 1.1 < .75) hud.text(S.mode === 'starting' ? 'STARTING ENGINE...' : pad.used || pad.pad ? `PRESS ${pad.name(0)}` : 'PRESS [enter] OR TAP', W / 2, H - 58, { a: .5 });
      const l = pad.pad ? W < 300 ? [`${pad.name(7)} GAS  ${pad.name(0)} HANDBRAKE`, `${pad.name(9)} MENU  ${pad.name(3)} CAMERA`] : [`[ls] STEER   ${pad.name(7)} GAS   ${pad.name(0)} HANDBRAKE`, `${pad.name(3)} CAMERA   ${pad.name(8)} MAP   ${pad.name(9)} MENU`] : W < 300 ? ['[arrows] DRIVE  [space] HANDBRAKE', '[esc] MENU  [c] CAMERA  [r] RESET'] : ['[arrows] OR [w][a][s][d] DRIVE   [space] HANDBRAKE', '[lmb] SHIFT UP   [rmb] SHIFT DOWN   [m] MAP   [esc] MENU']; l.forEach((s, i) => hud.text(s, W / 2, H - 38 + i * 16, { a: .5, c: INK })); return;
    }
    const inside = S.cam === 3 && !S.boom && !(S.mode === 'menu' && S.page === 'vehicle'), touching = $('touch').style.display === 'block';
    if (S.mode === 'menu' && S.page === 'vehicle') { const v = veh(); hud.hits = hud.picker(v.name, v.engine, v.blurb, `${S.vehicle + 1}/${VEHICLES.length}`, W, H, [() => setVehicle(-1), () => setVehicle(1), resume], skinsOf(v), paintNo(), setSkin, pad.used && `${pad.name(0)} DRIVE   ${pad.name(7)} REV   [dpaddown] PAINT`); return; }
    const dots = st?.race ? view3.dots(st.race) : [], target = st && !st.race && st.phase !== 'done' ? { x: st.s.road.x[st.s.cps[st.cp]], z: st.s.road.z[st.s.cps[st.cp]] } : null, low = touching ? H * .36 : 0, ms = 54;
    if (S.mode === 'menu' && S.page === 'stars') return drawStarMap();
    if (S.mode === 'menu' && S.page === 'map') return hud.fullMap(W, H, world, car, st, S.time % .8 < .5, dots);
    S.mapAt = inside ? [W - ms - 8, 8] : [8, H - ms - 8 - low]; hud.minimap(...S.mapAt, ms, car, target, dots);       // clear of the dashboard
    if (!inside || touching) hud.tacho(W - 44, H - 52 - low, t, speed(), car.reverse, S.mph ? 'MPH' : 'KM/H');
    if (S.loading !== undefined) { hud.box(0, 0, W, H, '#0c0d12'); hud.text(MAPS[S.loading].name, W / 2, H * .4, { k: 2, a: .5, c: ORANGE }); return hud.text('BUILDING...', W / 2, H * .4 + 24, { a: .5 }); }
    if (S.mode === 'menu' && S.page === 'bench') {
      const b = S.bench, v = veh(), last = b.last && benchRows(v, b.last, S.mph); g.fillStyle = 'rgba(8,8,14,.45)'; g.fillRect(0, 0, W, H); hud.hits = [{ x: 0, y: 0, w: W, h: H, i: 0, act: () => open('setup') }];
      return hud.bench(v.name, benchRows(v, b.now ?? {}, S.mph).map((r, i) => [r[0], r[1], last?.[i][1], b.now || i !== 5 ? r[2] : null, benchOk(r, v)]), b.at, W, H, pad.used ? `${pad.name(0)} AGAIN  ${pad.name(1)} BACK  [dpadx] VEHICLE` : '[enter] AGAIN  [esc] BACK  [left][right] VEHICLE');
    }
    if (S.mode === 'menu') { if (S.page !== 'camera') { g.fillStyle = 'rgba(8,8,14,.45)'; g.fillRect(0, 0, W, H); } const items = menuItems(); S.sel = Math.min(S.sel, items.length - 1); hud.menu({ main: 'LOOSE GRAVEL', handling: 'HANDLING', setup: 'CAR SETUP', steering: 'STEERING', options: 'OPTIONS', camera: 'CAMERA', worlds: 'WORLDS', race: 'RACE', season: '2026 SEASON', radio: 'RADIO', ipad: 'IPAD' }[S.page], items, S.sel, W, H, (/radio|ipad|setup/.test(S.page) && S.toastT > 0 ? S.toast : items[S.sel].hint) ?? (W < 300 ? 'TAP TO CHANGE' : S.page === 'main' ? pad.used ? `${pad.name(0)} SELECT   ${pad.name(1)} BACK` : '[lmb] SHIFTS UP   [rmb] SHIFTS DOWN' : pad.used ? '[dpadx] TO CHANGE' : '[mouse] OR [arrows]'), /steering|camera/.test(S.page) && W >= 400 ? 5 : undefined); if (S.page === 'steering') drawSteering(); return; }
    if (st?.race) view3.hud(hud, st.race, st, W, H, { inside, ask, best: st.record });
    else if (st) {
      hud.panel(3, 3, Math.max(100, st.s.name.length * 6 + 11), 45); hud.text(st.s.name, 8, 8); hud.text(clock(Math.max(0, st.t)), 8, 19, { k: 2, c: st.phase === 'done' ? ORANGE : INK }); hud.text(`${st.cp}/${st.s.cps.length}`, 8, 37, { c: DIM }); if (world.map.altitude) hud.text(altitude(), Math.max(100, st.s.name.length * 6 + 11) - 2, 37, { a: 1, c: DIM });
      if (st.splitT > 0 && st.phase === 'run') hud.text(st.split, W / 2, 54, { a: .5, c: st.ahead ? '#9fe08a' : '#ff6a5a' });
      if (st.phase === 'countdown' && st.t > -3) hud.text(Math.ceil(-st.t), W / 2, H * .32, { k: 6, a: .5, c: ORANGE });
      if (st.phase === 'done') { const y = H * .27; hud.panel(W / 2 - 92, y, 184, 78); hud.text(st.medal || 'FINISHED', W / 2, y + 10, { k: 2, a: .5, c: { GOLD: '#ffd34d', SILVER: '#dfe6f0', BRONZE: '#e0965a' }[st.medal] ?? INK }); hud.text(clock(st.t), W / 2, y + 30, { k: 2, a: .5 }); hud.text(st.record ? 'NEW BEST TIME' : `BEST ${clock(S.best[bestKey(st.k)].t)}`, W / 2, y + 50, { a: .5, c: ORANGE }); hud.text(`${ask('[enter]', 2)} TO CARRY ON`, W / 2, y + 63, { a: .5, c: DIM }); }
    } else { hud.text(veh().name, 8, 8); hud.text((world.streetName?.(car.x, car.z) || SURF[car.surf].name) + (weather.white > .4 && !/snow|ice/.test(car.surf) ? ', SNOWY' : weather.wet > .3 ? ', WET' : '') + (world.map.altitude ? `  ${altitude()}` : '') + (S.pilot ? '  AUTOPILOT' : ''), 8, 19, { c: DIM }); }
    if (S.tele) drawTele(52);
    if (st?.phase !== 'done') { const n = paceNote(); if (n) { hud.arrow(W / 2, 8, n.note, n.left); hud.text(n.note.jump ? 'JUMP' : n.note.grade || 'HAIRPIN', W / 2 + 20, 11, { k: n.note.jump || !n.note.grade ? 1 : 2 }); hud.text(Math.max(0, Math.round(n.dist / 10) * 10), W / 2 + 20, 28, { c: DIM }); } }
    if (S.nowT > 0 && music.on && music.ready) {                       // what is on the radio, scrolled if it is long
      const s = music.artist ? `${music.artist} - ${music.title}` : music.title, n = Math.min(s.length, Math.floor((W - 150) / 6), 34), w = n * 6 + 12, over = s.length - n, i = over > 0 ? Math.round(clamp((6 - S.nowT - 1) / 3.6, 0, 1) * over) : 0;
      hud.panel(Math.round(W / 2 - w / 2), 36, w, 27); hud.text(plain(music.station.name).slice(0, n), W / 2, 40, { a: .5, c: ORANGE }); hud.text(s.slice(i, i + n), W / 2, 51, { a: .5 });
    }
    if (S.toastT > 0 && !(st?.race && st.phase === 'done')) hud.text(S.toast, W / 2, H * .3, { a: .5, k: S.toast.length < 7 ? 3 : 1, c: S.toast.length < 7 ? ORANGE : INK });
    else { const gt = gateHere(); if (gt === 0 && !st && world.map.grid) { const n = RACE_LAPS[RS[lapsOf(world.map)]]; hud.text(world.map.race?.name ?? 'GRAND PRIX', W / 2, H * .28, { a: .5, k: 2 }); hud.text(`${n} LAP${n > 1 ? 'S' : ''}   ${RS.rivals} RIVALS   ${LEVELS[RS.level][0]}`, W / 2, H * .28 + 18, { a: .5, c: DIM }); if (S.time % 1 < .7) hud.text(`${ask('[enter]', 2)} TO RACE`, W / 2, H * .28 + 31, { a: .5, c: ORANGE }); } else if (gt !== null && !st) { hud.text(world.stages[gt].name, W / 2, H * .28, { a: .5, k: 2 }); hud.text(world.stages[gt].blurb, W / 2, H * .28 + 18, { a: .5, c: DIM }); if (S.time % 1 < .7) hud.text(`${ask('[enter]', 2)} TO START`, W / 2, H * .28 + 31, { a: .5, c: ORANGE }); } }
    if (car.speed < 1 && car.reverse === false && t.gear === 0 && !S.auto) hud.text(`${ask('[lmb] OR [x]', 5)} FOR FIRST GEAR`, W / 2, H * .62, { a: .5 });
    if (ctx?.state === 'suspended') { hud.text('CLICK OR PRESS A KEY ONCE', W / 2, H * .5, { a: .5, c: ORANGE }); hud.text('THE BROWSER WANTS IT TO START THE ENGINE', W / 2, H * .5 + 12, { a: .5, c: DIM }); }
  }

  const flyers = new Map(), flyer = k => { let f = flyers.get(k); if (!f) { f = FLYERS[k](); f.body = gfx.upload(f.body); if (f.wing) f.wing = gfx.upload(f.wing); flyers.set(k, f); } return f; };
  // On a mountain you see to the horizon: the haze thins out far beyond the land that is drawn in full, and closes in with the weather.
  let vista = null; const far_ = s => { const m = world.map; if (!m.vista) return s; const f = clamp((s.far - 250) / (m.view - 250), 0, 1); return { ...s, view: Math.min(s.far, m.view), far: s.far * (m.haze / s.far) ** f }; };
  function dress() { if (vista) gfx.free(vista); vista = world.map.vista ? gfx.upload(world.map.vista(world)) : null; S.skyAt = null; if (horizon) gfx.free(horizon); horizon = world.map.backdrop ? gfx.upload(buildBackdrop(world.map.backdrop)) : null; visibleChunks(car.x, car.z, null, 300, 99); }
  // Travel to another world: build it, drop the old one, and park at its first stage.
  function loadMap(i) {
    leaveStage(); S.boom = null; S.wet = 0; S.pilot = false; S.noteKey = null; S.flight = false; for (const p of poles) gfx.free(p.mesh); poles.length = 0; S.cut = []; car.felled = null; for (const c of chunks.values()) gfx.free(c); chunks.clear(); parts.length = skids.length = 0; mapIndex = i;
    world = car.w = pilot.w = makeWorld(MAPS[i]); life = awake(); crowd.enter(world); store.set('map', world.map.id); SKIES = world.map.skies; S.clock = DAWN[world.map.sky]; S.days = 0; hud.makeMap(world); aurora.enter(); weather.enter(world.map, world); if (!weather.choices().includes(weather.mode)) weather.mode = 'auto'; parkAtStart(); dress(); S.chatAt = S.time + 4;
  }
  function travel(i, then) { if (S.loading !== undefined) return; if (i === mapIndex) return resume(); S.loading = i; setTimeout(() => { try { loadMap(i); } finally { S.loading = undefined; } resume(); toast(world.map.name, 3); then?.(); }, 60); }
  dress();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, .1); last = now; S.time += dt; S.toastT -= dt; if (S.mode === 'play') S.nowT = (S.nowT || 0) - dt; { const k = S.boom ? .1 : talking?.until > ctx?.currentTime ? .4 : 1, main = (S.volume / 10) ** .8; music.mix(ipad.playing && ipad.volume ? 0 : k, main, dt); ipad.mix(k, main, dt); } S.frames = (S.frames || 0) + 1;
    if (S.mode !== 'menu') crowd.step(dt, car, S.stage, gfx.cam?.pos);
    if (S.mode === 'play') simulate(dt); else { if (S.mode === 'title') living(dt); readInput(0); pad.rumble(0, 0, now); if (S.mode === 'menu') stepBench(); if (S.mode === 'menu' && S.page === 'vehicle') sound.send({ ctl: [Math.max(padGas, has('ArrowUp', 'KeyW') ? 1 : 0), 0, 1, 0, 0, 1, 0] }); }
    moveWindows(dt); if (ctx?.state === 'running') mixFx();
    render(dt); if (ctx?.state === 'running' && gfx.cam) murmur?.step(life, gfx.cam, gfx.right, { on: S.mode === 'play', clean: S.driver === 2, out: openness(), night: S.now.night, car, rain: weather.a * (weather.k.rain || 0) });
    if (ctx?.state === 'running' && gfx.cam) crowd.sound(gfx.cam.pos, gfx.right, veh().name, openness(), S.mode === 'play');
  }
  document.addEventListener('visibilitychange', () => { music.hide(document.hidden); ipad.hide(document.hidden); if (document.hidden && S.mode === 'play') pause(); });
  hudCanvas.focus(); requestAnimationFrame(frame);
  if (qs.has('debug')) window.game = { crowd, aurora, get life() { return life; }, get murmur() { return murmur; }, cast, tele, runBench, travel, pad, input: () => input, ipad, mate, look, weather, setWeather, music, nerves, gasps, get mouth() { return mouth; }, get engineBus() { return engineBus; }, hits: () => hud.hits, S, car, get world() { return world; }, loadMap, sound, gfx, zoomCam, camera, press, startStage, startRace, RS, view3, place, setCam, setVehicle, setSkin, paintNo, open, TUNE, vehMesh, begin, chunks, clips, say, get ctx() { return ctx; } };
}
setTimeout(() => { try { boot(); $('msg').remove(); } catch (e) { console.error(e); $('msg').textContent = 'Could not start: ' + e.message; } }, 30);
}
