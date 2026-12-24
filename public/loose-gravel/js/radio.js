// The car radio: plays your own music from a folder on this computer. Every subfolder is a station, and stations keep
// broadcasting while you listen to another one. Files are read straight from disk as they play; nothing is sent anywhere.
const AUDIO_FILE = /\.(mp3|m4a|aac|ogg|oga|opus|flac|wav|webm)$/i;
const fileTitle = n => n.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/^\s*(\d{1,2}-)?\d{1,3}\s*[-.)]\s*|^0\d\s+/, '').trim();
const plain = s => s.normalize('NFKD').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7e]/g, '').replace(/\s+/g, ' ').trim();   // the game's font is ASCII
// Artist and title from inside the file: ID3 (mp3), MP4 atoms (m4a) or Vorbis comments (flac, ogg, opus).
async function readTags(file) {
  const bytes = async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer()), out = {}, dec = (e, b) => new TextDecoder(e).decode(b).replace(/\0+$/, '').split('\0')[0].trim();
  let d = await bytes(0, 262144); const u32 = i => (d[i] << 24 | d[i + 1] << 16 | d[i + 2] << 8 | d[i + 3]) >>> 0, syn = i => d[i] << 21 | d[i + 1] << 14 | d[i + 2] << 7 | d[i + 3], tag = (i, n) => String.fromCharCode(...d.subarray(i, i + n));
  if (tag(0, 3) === 'ID3') {
    const v = d[3], end = 10 + syn(6); if (end > d.length) d = await bytes(0, Math.min(end, 4e6)); let i = 10; if (d[5] & 64) i += v === 4 ? syn(10) : u32(10) + 4;
    while (i + 10 < Math.min(end, d.length)) {
      const old = v === 2, id = tag(i, old ? 3 : 4), n = old ? d[i + 3] << 16 | d[i + 4] << 8 | d[i + 5] : v === 4 ? syn(i + 4) : u32(i + 4), at = i + (old ? 6 : 10); if (!/^[A-Z0-9]{3,4}$/.test(id) || n < 1) break;
      const k = { TIT2: 'title', TT2: 'title', TPE1: 'artist', TP1: 'artist' }[id]; if (k) out[k] = dec(['windows-1252', 'utf-16', 'utf-16be', 'utf-8'][d[at]] ?? 'utf-8', d.subarray(at + 1, at + n)); i = at + n;
    }
  } else if (tag(4, 4) === 'ftyp') {
    for (const part of [0, 1]) { if (part) { if (out.title || file.size <= d.length) break; d = await bytes(Math.max(0, file.size - 1048576), file.size); } for (let i = 0; i < d.length - 24; i++) if (d[i] === 0xa9 && tag(i + 8, 4) === 'data') { const k = { nam: 'title', ART: 'artist' }[tag(i + 1, 3)]; if (k) out[k] ??= dec('utf-8', d.subarray(i + 20, i + 4 + u32(i + 4))); } }
  } else if (/^(fLaC|OggS)/.test(tag(0, 4))) {
    const s = new TextDecoder('latin1').decode(d); for (const k of ['title', 'artist']) { const m = new RegExp(`\\0${k}=`, 'i').exec(s), i = m && m.index + 1; if (m) { const n = d[i - 4] | d[i - 3] << 8 | d[i - 2] << 16; if (n < 500) out[k] = dec('utf-8', d.subarray(i + k.length + 1, i + n)); } }
  }
  return out;
}
class Radio {
  // onTune: called when the station changes, for a burst of static. onTrack: something new is playing.
  constructor(store, { onTune = () => { }, onTrack = () => { }, say = () => { }, key = 'radio', files = AUDIO_FILE, noun = 'music', startIn = 'music', wake = 'Press [j] for the radio', shuffle = true, el = new Audio() } = {}) {
    Object.assign(this, { key, files, noun, startIn, wake, shuffle, el, slot: key === 'radio' ? 'folder' : key, store, onTune, onTrack, say, stations: [], at: 0, on: false, folder: '', count: 0, volume: store.get(key + '-volume', 7), level: 1, title: '', artist: '', busy: false, job: 0, fails: 0, hidden: false });
    this.el.preload = 'auto'; this.el.addEventListener('ended', () => this.skip(1)); this.el.addEventListener('error', () => this.url && this.broken());
    this.el.addEventListener('playing', () => { this.fails = 0; });
    const m = navigator.mediaSession; if (m && key === 'radio') for (const [k, f] of [['nexttrack', () => this.skip(1)], ['previoustrack', () => this.skip(-1)], ['play', () => this.power(true)], ['pause', () => this.power(false)]]) try { m.setActionHandler(k, f); } catch { }
  }
  get station() { return this.stations[this.at]; }
  get ready() { return this.stations.length > 0; }
  // ---- the folder
  async choose() {                                              // call from a click or key press
    if (this.busy) return; let dir = null; if (navigator.userActivation && !navigator.userActivation.isActive) return this.say('Click it, the browser insists');      // chosen with a controller
    if (window.showDirectoryPicker && window.top === window) {
      try { dir = await showDirectoryPicker({ id: this.key, mode: 'read', startIn: this.startIn }); } catch (e) { if (e.name === 'AbortError') return; }
      if (dir) return this.connect(dir);
    }
    // Other browsers, and the hosted copy: an ordinary folder input. It works, but has to be picked again next time.
    const i = Object.assign(document.createElement('input'), { type: 'file', webkitdirectory: true, multiple: true }); i.style.display = 'none'; document.body.append(i);
    i.addEventListener('cancel', () => i.remove()); i.addEventListener('change', () => { const l = [...i.files]; i.remove(); if (l.length) this.load(l[0].webkitRelativePath.split('/')[0], l.filter(f => this.files.test(f.name) && !f.name.startsWith('.')).map(f => ({ path: f.webkitRelativePath.split('/').slice(1), get: async () => f }))); }); i.click();
  }
  async connect(dir) {
    this.busy = true; this.count = 0; const list = [];
    const walk = async (d, path) => { for await (const e of d.values()) { if (list.length >= 20000 || e.name.startsWith('.')) continue; if (e.kind === 'directory') { if (path.length < 8) try { await walk(e, [...path, e.name]); } catch { } } else if (this.files.test(e.name)) { list.push({ path: [...path, e.name], get: () => e.getFile() }); this.count = list.length; } } };
    try { await walk(dir, []); } catch (e) { this.busy = false; return this.say('Cannot read that folder'); } this.busy = false; if (list.length) { this.saved = dir; this.keep(dir); } this.load(dir.name, list);
  }
  load(name, files) {
    if (!files.length) { this.count = this.ready ? this.stations[0].list.length : 0; return this.say(`No ${this.noun} in that folder`); } this.stop(); const by = new Map(); for (const f of files) { const k = f.path.length > 1 ? f.path[0] : name; by.has(k) || by.set(k, []); by.get(k).push(f); }
    this.folder = name; this.count = files.length; this.stations = [...by].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map(([name, list]) => ({ name, list })); if (by.size > 1) this.stations.unshift({ name: `All ${this.noun}`, list: files.slice() });
    for (const s of this.stations) { if (!this.shuffle) s.list.sort((a, b) => a.path.join('/').localeCompare(b.path.join('/'), undefined, { numeric: true })); else for (let i = s.list.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [s.list[i], s.list[j]] = [s.list[j], s.list[i]]; } s.i = 0; }
    this.at = Math.max(0, this.stations.findIndex(s => s.name === this.store.get(this.key + '-station', ''))); this.fails = 0; this.on = true; this.store.set(this.key + '-on', 1); return this.play();
  }
  db(mode, f) { return new Promise((ok, no) => { const r = indexedDB.open('loose-gravel', 1); r.onupgradeneeded = () => r.result.createObjectStore('radio'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('radio', mode), q = f(t.objectStore('radio')); t.oncomplete = () => { r.result.close(); ok(q.result); }; t.onerror = t.onabort = () => no(t.error); }; }); }
  async keep(dir) { try { await this.db('readwrite', s => s.put(dir, this.slot)); } catch { } }
  async recall() { try { this.saved = await this.db('readonly', s => s.get(this.slot)); } catch { } }        // at start-up; asking for permission has to wait for a key press
  // Open the folder from last time. The browser may ask first.
  async restore() {
    const d = this.saved; if (!d || this.ready || this.busy) return false; try { if (await d.queryPermission({ mode: 'read' }) !== 'granted' && await d.requestPermission({ mode: 'read' }) !== 'granted') return false; } catch { return false; }
    await this.connect(d); return this.ready;
  }
  // ---- playing
  async play(from = 0) {
    const s = this.station, job = ++this.job; if (!s || !this.on) return; const f = s.list[s.i]; this.el.pause(); let file; try { file = await f.get(); } catch { if (job === this.job) this.broken(); return; } if (job !== this.job) return;
    this.free(); const name = plain(fileTitle(f.path.at(-1))); this.artist = ''; this.title = name || `Track ${s.i + 1}`; this.url = URL.createObjectURL(file); this.el.src = this.url;
    if (from > 0) { await new Promise(r => { for (const k of ['loadedmetadata', 'error']) this.el.addEventListener(k, r, { once: true }); }); if (job !== this.job || this.el.error) return; const d = this.el.duration; if (d > 0 && from >= d - 1) return this.skip(1); this.el.currentTime = from; }
    this.mix(1); if (!this.hidden) this.start();
    try { const t = await readTags(file); if (job !== this.job) return; const T = plain(t.title || ''), A = plain(t.artist || ''); if (T) { this.title = T; this.artist = A; } } catch { } if (job !== this.job) return;
    this.onTrack(); if (this.key === 'radio') try { navigator.mediaSession.metadata = new MediaMetadata({ title: this.title, artist: this.artist, album: s.name }); } catch { }
  }
  start() { this.el.play().catch(e => { if (e.name === 'NotAllowedError') { this.on = false; this.say(this.wake); } }); }
  broken() { if (++this.fails >= Math.min(12, this.station.list.length)) { this.power(false); return this.say('This browser cannot play these files'); } this.skip(this.way ?? 1); }
  free() { const u = this.url; this.url = null; if (u) { this.el.removeAttribute('src'); URL.revokeObjectURL(u); } }
  stop() { this.job++; this.el.pause(); this.free(); }
  skip(d) { const s = this.station; if (!s) return; this.way = d; this.on = true; s.i = (s.i + d + s.list.length) % s.list.length; return this.play(); }
  leave() { const s = this.station; if (s && this.url && !this.el.error) { s.pos = this.el.currentTime; s.left = performance.now(); } }
  tune(d) {
    if (!this.ready) return; this.leave(); this.at = (this.at + d + this.stations.length) % this.stations.length; const s = this.station; this.store.set(this.key + '-station', s.name); this.on = true; this.store.set(this.key + '-on', 1); this.fails = 0; this.onTune();
    return this.play(s.left ? s.pos + (performance.now() - s.left) / 1000 : 0);           // it carried on without you
  }
  power(on = !this.on) { if (!this.ready) return; this.on = on; this.store.set(this.key + '-on', on ? 1 : 0); if (on) { this.fails = 0; if (this.url) this.start(); else this.play(); } else this.el.pause(); }
  hide(h) { this.hidden = h; if (h) this.el.pause(); else if (this.on && this.url) this.start(); }        // the tab went out of sight, or came back
  setVolume(v) { this.volume = clamp(v, 0, 10); this.store.set(this.key + '-volume', this.volume); }
  // Every frame: level 0 to 1, lowered while the co-driver talks.
  mix(level, main = this.main ?? 1, dt = 0) { this.main = main; this.level = lerp(this.level, level, dt ? 1 - Math.exp(-dt * (level < this.level ? 14 : 4)) : 1); this.el.volume = clamp((this.volume / 10) ** 1.6 * main * this.level, 0, 1); }
}
