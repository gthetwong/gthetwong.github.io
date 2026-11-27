// PROTOTYPE — Variant G "Score"
// The picture *is* the sheet music. A playhead sweeps the halftone left→right
// in 16 steps; in each column, the brightest dots trigger notes (higher on
// screen = higher pitch). Default source is the portrait; opt in to the webcam
// and your own face plays. Type over the top to improvise.
//
// Sonification mental model: shrink the image to a 16×10 grid of brightness
// values (a tiny offscreen canvas + getImageData) and treat it as a step
// sequencer — columns are time, rows are pitch, brightness is velocity.
import gsap from 'gsap';
import { createHalftone, hex } from '../shared/halftone';
import { createSynth, degreeToHz, letterDegree, PENTATONIC } from '../shared/synth';
import { coverWindow, photoUrl } from '../shared/photo';

export const name = 'Score — the image is the sheet music';

const COLS = 16, ROWS = 10;

const css = `
.sc { position: fixed; inset: 0; background: #0d0d0d; color: #efe9df; overflow: hidden;
  font: 400 12px/1.4 'JetBrains Mono', monospace; letter-spacing: .06em; text-transform: uppercase; }
.sc canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: crosshair; }
.sc .head, .sc .foot { position: absolute; left: 0; right: 0; display: grid; grid-template-columns: 1fr 1fr 1fr;
  padding: 16px clamp(16px, 2.5vw, 32px); pointer-events: none; z-index: 2; }
.sc .head { top: 0; } .sc .foot { bottom: 56px; }
.sc .head > :nth-child(2), .sc .foot > :nth-child(2) { text-align: center; }
.sc .head > :last-child, .sc .foot > :last-child { text-align: right; }
.sc button { all: unset; cursor: pointer; pointer-events: auto; border-bottom: 1px solid currentColor; }
.sc .title { position: absolute; left: clamp(16px, 2.5vw, 32px); bottom: 110px; z-index: 2; pointer-events: none;
  font: 900 clamp(48px, 9vw, 150px)/.85 'Inter Tight', sans-serif; letter-spacing: -.05em; text-transform: uppercase; }
.sc .play { position: absolute; top: 0; bottom: 0; width: 2px; background: #ff3b00; z-index: 1; pointer-events: none;
  box-shadow: 0 0 24px 4px #ff3b0066; }
.sc .steps { position: absolute; left: 0; right: 0; bottom: 40px; height: 6px; display: grid;
  grid-template-columns: repeat(${COLS}, 1fr); gap: 2px; padding: 0 clamp(16px, 2.5vw, 32px); z-index: 2; }
.sc .steps i { background: #efe9df22; }
.sc .steps i.on { background: #ff3b00; }
.sc .gate { position: absolute; inset: 0; z-index: 3; display: grid; place-items: center; background: #0d0d0dcc;
  cursor: pointer; text-align: center; }
.sc .gate b { display: block; font: 300 clamp(22px, 2.4vw, 34px)/1.2 'Inter Tight', sans-serif; letter-spacing: -.01em;
  text-transform: none; margin-bottom: 12px; }
`;

export function mount(root: HTMLElement) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  root.innerHTML = `
  <div class="sc">
    <canvas></canvas>
    <div class="play"></div>
    <div class="head"><span>Graham Wong</span><span>Score No. 1 — for one face</span><span><button class="cam">Use my camera</button></span></div>
    <div class="title">The picture<br>plays itself</div>
    <div class="foot"><span><b class="bpm">96</b> bpm · ↑↓ tempo</span><span>space play/pause · type to improvise</span><span class="src">source: portrait</span></div>
    <div class="steps">${'<i></i>'.repeat(COLS)}</div>
    <div class="gate"><div><b>Bright dots are notes.</b>click or press any key to start</div></div>
  </div>`;

  const el = root.querySelector<HTMLElement>('.sc')!;
  const canvas = el.querySelector('canvas')!;
  const playEl = el.querySelector<HTMLElement>('.play')!;
  const stepEls = [...el.querySelectorAll<HTMLElement>('.steps i')];
  const bpmEl = el.querySelector('.bpm')!, srcEl = el.querySelector('.src')!;

  // ---- halftone (inverted: light dots on dark = an LED score) ---------------
  const ht = createHalftone(canvas);
  Object.assign(ht.params, { paper: hex('#0d0d0d'), ink: hex('#efe9df'), accent: hex('#ff3b00'), invert: true, cell: 13, angle: 0,
    rippleHeat: .12, ripplePush: 10 }); // many notes per second → keep each ripple subtle
  const img = new Image(); img.src = photoUrl();
  let source: HTMLImageElement | HTMLVideoElement = img;
  ht.setSource(img);
  // cursor lens comes from shared/halftone

  // ---- sampling: source → 16×10 brightness grid -------------------------------
  const probe = document.createElement('canvas'); probe.width = COLS; probe.height = ROWS;
  const pctx = probe.getContext('2d', { willReadFrequently: true })!;
  const sample = (): Float32Array => {
    const out = new Float32Array(COLS * ROWS);
    const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
    const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
    if (!sw || !sh) return out;
    // same focal-point "cover" crop the shader uses, so what you see is what plays
    const [sx, sy, cw, ch] = coverWindow(sw, sh, innerWidth, innerHeight, ht.params.focus);
    pctx.save();
    if (ht.params.mirror) { pctx.translate(COLS, 0); pctx.scale(-1, 1); }
    pctx.drawImage(source, sx, sy, cw, ch, 0, 0, COLS, ROWS);
    pctx.restore();
    const d = pctx.getImageData(0, 0, COLS, ROWS).data;
    for (let i = 0; i < COLS * ROWS; i++) out[i] = (d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114) / 255;
    return out;
  };

  // ---- sound ------------------------------------------------------------------
  const synth = createSynth();
  let echo: DelayNode | null = null;
  const bus = () => {
    if (echo || !synth.ctx) return;
    const ctx = synth.ctx;
    echo = ctx.createDelay(1); echo.delayTime.value = .31;
    const fb = ctx.createGain(); fb.gain.value = .35;
    const wet = ctx.createGain(); wet.gain.value = .4;
    echo.connect(fb).connect(echo); echo.connect(wet).connect(synth.master);
  };
  const t0 = performance.now(); const now = () => (performance.now() - t0) / 1000;
  const cellClient = (c: number, r: number): [number, number] => [(c + .5) / COLS * innerWidth, (r + .5) / ROWS * innerHeight];

  // ---- sequencer ----------------------------------------------------------------
  let playing = false, bpm = 96, step = -1, acc = 0, lastT = performance.now();
  const start = () => {
    synth.ensure(); bus(); playing = true;
    gsap.to(el.querySelector('.gate'), { autoAlpha: 0, duration: .6 });
  };
  const tick = () => {
    step = (step + 1) % COLS;
    stepEls.forEach((s, i) => s.classList.toggle('on', i === step));
    const g = sample();
    // notes = cells noticeably brighter than the rest of their column (highlights
    // and edges, not flat white walls); at most 2 per step so it stays musical
    const cells = Array.from({ length: ROWS }, (_, r) => ({ r, v: g[r * COLS + step] }));
    const mean = cells.reduce((s, c) => s + c.v, 0) / ROWS;
    const col = cells.map((c) => ({ ...c, lift: c.v - mean }))
      .filter((c) => c.lift > .1 && c.v > .35).sort((a, b) => b.lift - a.lift).slice(0, 2);
    for (const { r, v, lift } of col) {
      const degree = (ROWS - 1 - r) - 2;                 // top row = highest
      const vel = Math.min(1, .35 + lift * 2.5);
      synth.pluck(degreeToHz(degree, PENTATONIC, 110), { vel: vel * .7, index: .8 + v * 2, decay: 1.2 });
      if (echo) synth.pluck(degreeToHz(degree, PENTATONIC, 110), { vel: vel * .25, index: .5, decay: 1.2, dest: echo });
      const [x, y] = cellClient(step, r); ht.ripple(x, y, now());
    }
  };

  el.querySelector('.gate')!.addEventListener('click', start);
  canvas.addEventListener('click', () => { if (!playing) start(); });

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ') { e.preventDefault(); if (!synth.ctx) start(); else playing = !playing; return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault(); bpm = Math.max(50, Math.min(180, bpm + (e.key === 'ArrowUp' ? 6 : -6))); bpmEl.textContent = String(bpm); return;
    }
    if (!/^[a-z]$/i.test(e.key) || e.repeat) return;
    if (!synth.ctx) start();
    // improvise: same pentatonic, an octave up, ripple from the playhead
    const deg = letterDegree(e.key) % 10;
    synth.pluck(degreeToHz(deg + 3, PENTATONIC, 110), { vel: .9, index: 4, decay: 1.4 });
    const [x, y] = cellClient(Math.max(step, 0), ROWS - 1 - (deg % ROWS)); ht.ripple(x, y, now());
  });

  // ---- webcam (opt-in; frames never leave the page) ---------------------------------
  el.querySelector('.cam')!.addEventListener('click', async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = stream;
      await v.play();
      source = v; ht.setSource(v, true); ht.params.mirror = true; ht.params.focus = [.5, .5];
      srcEl.textContent = 'source: you (stays in your browser)';
      el.querySelector('.cam')!.textContent = 'Camera on';
      gsap.to(el.querySelector('.title'), { autoAlpha: 0, duration: .8 });
      if (!playing) start();
    } catch { srcEl.textContent = 'camera blocked — still the portrait'; }
  });

  // ---- loop ---------------------------------------------------------------------
  const loop = () => {
    const t = performance.now(); const dt = (t - lastT) / 1000; lastT = t;
    const stepDur = 60 / bpm / 4; // 16th notes
    if (playing) { acc += dt; while (acc >= stepDur) { acc -= stepDur; tick(); } }
    const frac = playing ? acc / stepDur : 0;
    playEl.style.transform = `translateX(${((Math.max(step, 0) + frac) / COLS) * innerWidth}px)`;
    ht.params.time = now(); ht.params.level = Math.min(synth.level() * 3, 1);
    ht.render();
    requestAnimationFrame(loop);
  };
  loop();
}
