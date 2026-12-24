// Runs the firing-order simulation in an AudioWorklet and passes controls / telemetry back and forth.
// engineCore is self-contained: its source text is also sent to the audio thread.
function engineCore(module) {
  const imp = {};
  for (const i of WebAssembly.Module.imports(module)) (imp[i.module] ??= {})[i.name] = () => 0;
  const x = new WebAssembly.Instance(module, imp).exports;
  x._initialize?.();
  return {
    msg(m) {
      if (m.ctl) x.fo_control(...m.ctl);
      if (m.load) { x.fo_gears(0); (m.box || []).forEach(r => x.fo_gears(r)); x.fo_load(...m.load); }
      if (m.shift) x.fo_shift(m.shift);
      if ('auto' in m) x.fo_auto(m.auto);
      if ('tc' in m) x.fo_tc(m.tc);
      if ('mic' in m) x.fo_mic(m.mic);
      if ('volume' in m) x.fo_volume(m.volume);
    },
    render(n) { const p = x.fo_render(n); return new Float32Array(x.memory.buffer, p, n * 2); },
    tel() { const p = x.fo_telemetry(); return Array.from(new Float64Array(x.memory.buffer, p, 18)); },
  };
}

function workletMain() {
  registerProcessor('firing-order', class extends AudioWorkletProcessor {
    constructor(o) {
      super();
      this.core = engineCore(o.processorOptions.module); this.k = 0;
      this.port.onmessage = e => this.core.msg(e.data);
    }
    process(_, [out]) {
      const n = out[0].length, b = this.core.render(n);
      for (let i = 0; i < n; i++) { out[0][i] = b[2 * i]; out[1][i] = b[2 * i + 1]; }
      if ((this.k = (this.k + 1) % 3) === 0) this.port.postMessage(this.core.tel());
      return true;
    }
  });
}

const TEL = ['rpm', 'redline', 'gear', 'boost', 'throttle', 'wheel', 'slip', 'force', 'drag', 'limiter', 'shifting',
  'launch', 'auto', 'tc', 'gears', 'idle', 'vel', 'grip'];

class EngineSound {
  constructor() {
    this.t = Object.fromEntries(TEL.map(k => [k, 0])); this.t.redline = 8000; this.t.idle = 1000; this.t.auto = 1; this.t.gears = 6;
    this.module = new WebAssembly.Module(Uint8Array.from(atob(FO_WASM), c => c.charCodeAt(0)));
    this.mode = 'off'; this.index = 0; this.acc = 0;
  }
  read(a) { TEL.forEach((k, i) => { this.t[k] = a[i]; }); }
  async start(ctx, dest) {
    if (ctx) try {
      const code = `${engineCore}\n(${workletMain})()`;
      const load = async url => { await ctx.audioWorklet.addModule(url); };
      try { await load(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))); }
      catch { await load('data:text/javascript;charset=utf-8,' + encodeURIComponent(code)); }
      const node = new AudioWorkletNode(ctx, 'firing-order', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { module: this.module } });
      node.port.onmessage = e => this.read(e.data);
      node.connect(dest); this.port = node.port; this.mode = 'worklet';
      return;
    } catch (e) { console.warn('AudioWorklet unavailable, using the main thread', e); }
    this.core = engineCore(this.module);
    if (ctx?.createScriptProcessor) {
      const n = ctx.createScriptProcessor(1024, 0, 2);
      n.onaudioprocess = e => {
        const L = e.outputBuffer.getChannelData(0), R = e.outputBuffer.getChannelData(1), b = this.core.render(L.length);
        for (let i = 0; i < L.length; i++) { L[i] = b[2 * i]; R[i] = b[2 * i + 1]; }
        this.read(this.core.tel());
      };
      n.connect(dest); this.node = n; this.mode = 'script';
    } else this.mode = 'pump';
  }
  send(m) { this.port ? this.port.postMessage(m) : this.core?.msg(m); }
  // box: a gearbox of its own, engine turns per metre (radians) for each gear; without it the one that came with the engine
  load(i, warm, box) {
    this.index = (i + FO_ENGINES.length) % FO_ENGINES.length;
    const e = FO_ENGINES[this.index];
    this.send({ load: [e.id, ...e.cal, warm ? 1 : 0], box });
  }
  // Silent mode: nothing is pulling samples, so step the simulation by hand (tests, no audio device).
  pump(dt) {
    if (this.mode !== 'pump') return;
    this.acc += dt * 48000;
    while (this.acc >= 128) { this.core.render(128); this.acc -= 128; }
    this.read(this.core.tel());
  }
}
