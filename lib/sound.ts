/**
 * Son — entièrement synthétisé (Web Audio), aucun fichier.
 *
 *  - une nappe grave qui respire : deux oscillateurs désaccordés, un souffle
 *    de bruit filtré, un filtre passe-bas lentement modulé ; la vitesse du
 *    scroll l'ouvre ;
 *  - des « tics » d'interface au survol, un « toc » au clic.
 *
 * Coupé par défaut ; ne démarre qu'après un geste de la personne (bouton).
 */

type Listener = (on: boolean) => void;

class Sound {
  enabled = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private listeners = new Set<Listener>();
  private lastTick = 0;

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private build() {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // nappe
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    filter.Q.value = 0.7;
    const pad = ctx.createGain();
    pad.gain.value = 0.32;
    filter.connect(pad).connect(master);
    [55, 55.4, 82.4].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 2 ? "sine" : "sawtooth";
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = i === 2 ? 0.5 : 0.18;
      o.connect(g).connect(filter);
      o.start();
    });
    // souffle : bruit rose approximé, très filtré
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0;
    for (let i = 0; i < len; i++) {
      b0 = 0.98 * b0 + 0.02 * (Math.random() * 2 - 1);
      d[i] = b0 * 3;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = "bandpass";
    nf.frequency.value = 900;
    nf.Q.value = 0.4;
    const ng = ctx.createGain();
    ng.gain.value = 0.05;
    noise.connect(nf).connect(ng).connect(master);
    noise.start();
    // respiration lente du filtre
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lg = ctx.createGain();
    lg.gain.value = 160;
    lfo.connect(lg).connect(filter.frequency);
    lfo.start();

    this.ctx = ctx;
    this.master = master;
    this.filter = filter;
  }

  toggle() {
    this.set(!this.enabled);
  }

  set(on: boolean) {
    if (on && !this.ctx) this.build();
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    if (on) ctx.resume();
    this.enabled = on;
    const t = ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(on ? 0.22 : 0, t, on ? 0.8 : 0.25);
    try {
      localStorage.setItem("noyau-sound", on ? "1" : "0");
    } catch {}
    this.listeners.forEach((fn) => fn(on));
  }

  /** la vitesse du scroll ouvre le filtre de la nappe */
  velocity(v: number) {
    if (!this.enabled || !this.ctx || !this.filter) return;
    this.filter.frequency.setTargetAtTime(420 + v * 1400, this.ctx.currentTime, 0.15);
  }

  private blip(freq: number, dur: number, vol: number, type: OscillatorType = "sine") {
    if (!this.enabled || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  tick() {
    const now = performance.now();
    if (now - this.lastTick < 60) return;
    this.lastTick = now;
    this.blip(2400 + Math.random() * 300, 0.035, 0.05);
  }

  click() {
    this.blip(180, 0.18, 0.35, "triangle");
  }

  /** souffle bref : retournement d'une carte, transition */
  whoosh() {
    if (!this.enabled || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(2600, t + 0.3);
    f.frequency.exponentialRampToValueAtTime(500, t + 0.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }
}

export const sound = typeof window !== "undefined" ? new Sound() : (null as unknown as Sound);
