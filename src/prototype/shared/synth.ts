// PROTOTYPE — shared keyboard synth (the other round-1 "keeper").
//
// Mental model: Web Audio is a graph of nodes patched together like guitar
// pedals. Here:  voices → master gain → compressor → analyser → speakers.
// Browsers keep audio suspended until a click/keypress, so `ensure()` must be
// called from inside a user gesture.

export const DORIAN = [0, 2, 3, 5, 7, 9, 10];
export const PENTATONIC = [0, 3, 5, 7, 10];

/** scale degree (can be negative / > 7) → frequency in Hz */
export function degreeToHz(degree: number, scale = DORIAN, root = 146.83 /* D3 */) {
  const n = scale.length;
  const oct = Math.floor(degree / n);
  return root * Math.pow(2, (scale[((degree % n) + n) % n] + 12 * oct) / 12);
}
/** a–z → scale degree, so anything typed lands in key */
export const letterDegree = (ch: string) => ch.toLowerCase().charCodeAt(0) - 97;

export interface PluckOpts {
  vel?: number;    // 0..1
  index?: number;  // FM index: ~0.3 soft … ~8 metallic
  decay?: number;  // seconds
  dest?: AudioNode;
}

export function createSynth() {
  let ctx: AudioContext | null = null;
  let master: GainNode, analyser: AnalyserNode;
  const wave = new Float32Array(1024);

  const ensure = () => {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain(); master.gain.value = .6;
      analyser = ctx.createAnalyser(); analyser.fftSize = 2048;
      master.connect(ctx.createDynamicsCompressor()).connect(analyser).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };

  // Two-operator FM: a modulator wobbles the carrier's frequency. The wobble
  // amount decays fast → bright attack that mellows, which reads as "plucked".
  const pluck = (freq: number, o: PluckOpts = {}) => {
    if (!ctx) return;
    const { vel = 1, index = 3, decay = 1.6, dest = master } = o;
    const t = ctx.currentTime;
    const car = ctx.createOscillator(); car.frequency.value = freq;
    const mod = ctx.createOscillator(); mod.frequency.value = freq * 2;
    const amt = ctx.createGain();
    amt.gain.setValueAtTime(freq * index * vel, t); amt.gain.exponentialRampToValueAtTime(1, t + decay * .4);
    mod.connect(amt).connect(car.frequency);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(.3 * vel, t + .005);
    env.gain.exponentialRampToValueAtTime(.0001, t + decay);
    car.connect(env).connect(dest);
    car.start(t); mod.start(t); car.stop(t + decay + .1); mod.stop(t + decay + .1);
  };

  // Short burst of filtered noise — percussive "click/thunk" (typewriter keys etc.)
  const noise = (o: { freq?: number; q?: number; dur?: number; vel?: number; type?: BiquadFilterType } = {}) => {
    if (!ctx) return;
    const { freq = 3000, q = 1, dur = .05, vel = .5, type = 'bandpass' } = o;
    const t = ctx.currentTime;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(f).connect(g).connect(master); src.start(t);
  };

  /** RMS loudness, 0..~0.5 */
  const level = () => {
    if (!ctx) return 0;
    analyser.getFloatTimeDomainData(wave);
    let s = 0; for (const v of wave) s += v * v; return Math.sqrt(s / wave.length);
  };

  return {
    ensure, pluck, noise, level,
    get ctx() { return ctx; },
    get master() { return master; },
  };
}
