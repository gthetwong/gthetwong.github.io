// PROTOTYPE — Variant C "Instrument"
// Minimal brutalist, monospace, no WebGL. The name *is* a keyboard: hover a
// letter or type on your keyboard to play it. An oscilloscope draws the live
// waveform (AnalyserNode). Plug in a MIDI controller (Web MIDI) and it plays too.
// MediaRecorder lets visitors download what they played.
import gsap from 'gsap';

export const name = 'Instrument — the name is playable';

const css = `
.ins { position: fixed; inset: 0; background: #e8e6e1; color: #141414; font-family: 'JetBrains Mono', monospace;
  display: grid; grid-template-rows: auto 1fr auto; overflow: hidden; }
.ins .bar { display: grid; grid-template-columns: repeat(3, 1fr); padding: 14px clamp(16px, 2vw, 28px);
  font-size: 12px; text-transform: uppercase; letter-spacing: .06em; border-bottom: 1px solid #141414; }
.ins .bar > :nth-child(2) { text-align: center; } .ins .bar > :last-child { text-align: right; }
.ins .bar button { all: unset; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
.ins .bar .rec[data-on="1"] { color: #ff3b00; }
.ins .stage { position: relative; display: grid; place-items: center; }
.ins canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.ins .name { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 0 .02em;
  font-weight: 700; font-size: clamp(56px, 13vw, 230px); line-height: 1; letter-spacing: -.06em; user-select: none; }
.ins .k { display: inline-block; cursor: pointer; padding: 0 .03em; transform-origin: 50% 100%; }
.ins .k.sp { width: .4em; }
.ins .k:hover { color: #ff3b00; }
.ins .hint { position: absolute; bottom: 4vh; left: 0; right: 0; text-align: center; font-size: 12px; opacity: .55; }
.ins .score { position: absolute; top: 3vh; left: clamp(16px, 2vw, 28px); right: clamp(16px, 2vw, 28px);
  font-size: 12px; letter-spacing: .3em; white-space: nowrap; overflow: hidden; opacity: .6; }
.ins .foot { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; border-top: 1px solid #141414; font-size: 12px; }
.ins .foot > * { padding: 14px clamp(16px, 2vw, 28px); border-right: 1px solid #141414; color: inherit; text-decoration: none; }
.ins .foot > *:last-child { border-right: 0; }
.ins .foot a:hover { background: #141414; color: #e8e6e1; }
@media (max-width: 720px) { .ins .foot { grid-template-columns: 1fr 1fr; } .ins .foot > :first-child { grid-column: 1 / -1; border-right: 0; border-bottom: 1px solid #141414; } }
`;

// Map letters to a D dorian-ish scale so anything typed sounds intentional
const SCALE = [0, 2, 3, 5, 7, 9, 10];
const noteFor = (ch: string) => {
  const i = ch.toLowerCase().charCodeAt(0) - 97;
  const n = SCALE[((i % 7) + 7) % 7] + 12 * Math.floor(Math.max(i, 0) / 7);
  return 146.83 * Math.pow(2, n / 12);
};

export function mount(root: HTMLElement) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  const letters = [...'GRAHAM WONG'].map((c) =>
    c === ' ' ? `<span class="k sp"></span>` : `<span class="k" data-c="${c}">${c}</span>`).join('');

  root.innerHTML = `
  <div class="ins">
    <div class="bar"><span>Graham Wong — dev/design</span><span class="midi">midi: —</span>
      <span><button class="rec">● rec</button></span></div>
    <div class="stage"><canvas></canvas><div class="score"></div>
      <div class="name">${letters}</div>
      <div class="hint">hover the letters · or just type</div></div>
    <div class="foot"><span>Beautiful + functional. Usually both.</span>
      <a href="#">github ↗</a><a href="#">linkedin ↗</a><a href="#">email ↗</a></div>
  </div>`;

  const ctx = new AudioContext();
  const out = ctx.createGain(); out.gain.value = .6;
  const comp = ctx.createDynamicsCompressor();
  const analyser = ctx.createAnalyser(); analyser.fftSize = 2048;
  const recDest = ctx.createMediaStreamDestination();
  out.connect(comp).connect(analyser).connect(ctx.destination);
  comp.connect(recDest);

  const play = (freq: number, vel = 1) => {
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    // two-op FM-ish pluck: modulator into carrier frequency
    const car = ctx.createOscillator(); car.type = 'sine'; car.frequency.value = freq;
    const mod = ctx.createOscillator(); mod.frequency.value = freq * 2;
    const modAmt = ctx.createGain(); modAmt.gain.setValueAtTime(freq * 3 * vel, t);
    modAmt.gain.exponentialRampToValueAtTime(1, t + .6);
    mod.connect(modAmt).connect(car.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.3 * vel, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6);
    car.connect(g).connect(out); car.start(t); mod.start(t); car.stop(t + 1.7); mod.stop(t + 1.7);
  };

  const score = root.querySelector('.score')!;
  const keys = [...root.querySelectorAll<HTMLElement>('.k[data-c]')];
  const hit = (ch: string, vel = 1) => {
    play(noteFor(ch), vel);
    score.textContent = (score.textContent + ch.toUpperCase()).slice(-90);
    keys.filter((k) => k.dataset.c === ch.toUpperCase()).forEach((k) => {
      gsap.fromTo(k, { scaleY: .55, scaleX: 1.25 }, { scaleY: 1, scaleX: 1, duration: .9, ease: 'elastic.out(1.2,.3)', overwrite: true });
    });
  };
  keys.forEach((k) => k.addEventListener('pointerenter', () => hit(k.dataset.c!, .8)));
  addEventListener('keydown', (e) => { if (/^[a-z]$/i.test(e.key) && !e.repeat && !e.metaKey && !e.ctrlKey) hit(e.key); });

  gsap.from(keys, { yPercent: 120, opacity: 0, stagger: .04, duration: 1, ease: 'expo.out' });

  // ---- Web MIDI ------------------------------------------------------------
  const midiEl = root.querySelector('.midi')!;
  if ('requestMIDIAccess' in navigator) {
    navigator.requestMIDIAccess().then((access) => {
      const bind = () => {
        const ins = [...access.inputs.values()];
        midiEl.textContent = ins.length ? `midi: ${ins[0].name}` : 'midi: plug one in';
        ins.forEach((i) => (i.onmidimessage = (m) => {
          const [st, note, vel] = m.data!;
          if ((st & 0xf0) === 0x90 && vel > 0) {
            play(440 * Math.pow(2, (note - 69) / 12), vel / 127);
            const k = keys[note % keys.length]; hit(k.dataset.c!, 0); // animate only
          }
        }));
      };
      bind(); access.onstatechange = bind;
    }).catch(() => (midiEl.textContent = 'midi: blocked'));
  } else midiEl.textContent = 'midi: unsupported';

  // ---- record --------------------------------------------------------------
  const recBtn = root.querySelector<HTMLButtonElement>('.rec')!;
  let rec: MediaRecorder | null = null;
  recBtn.addEventListener('click', () => {
    if (rec) { rec.stop(); return; }
    const chunks: Blob[] = [];
    rec = new MediaRecorder(recDest.stream);
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(chunks, { type: rec!.mimeType }));
      a.download = 'graham-wong-jam.webm'; a.click();
      rec = null; recBtn.dataset.on = '0'; recBtn.textContent = '● rec';
    };
    rec.start(); recBtn.dataset.on = '1'; recBtn.textContent = '■ stop + download';
  });

  // ---- oscilloscope ----------------------------------------------------------
  const canvas = root.querySelector('canvas')!; const c2 = canvas.getContext('2d')!;
  const buf = new Float32Array(analyser.fftSize);
  const resize = () => { const d = devicePixelRatio; canvas.width = canvas.clientWidth * d; canvas.height = canvas.clientHeight * d; };
  resize(); addEventListener('resize', resize);
  const loop = () => {
    analyser.getFloatTimeDomainData(buf);
    const { width: w, height: h } = canvas;
    c2.clearRect(0, 0, w, h);
    c2.lineWidth = 1.5 * devicePixelRatio; c2.strokeStyle = '#ff3b00'; c2.beginPath();
    for (let i = 0; i < buf.length; i++) {
      const x = (i / (buf.length - 1)) * w, y = h * .72 + buf[i] * h * .35;
      i ? c2.lineTo(x, y) : c2.moveTo(x, y);
    }
    c2.stroke();
    requestAnimationFrame(loop);
  };
  loop();
}
