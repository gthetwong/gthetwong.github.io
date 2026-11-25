// PROTOTYPE — Variant E "Hybrid"
// B's editorial frame + C's playable name + A's sound field, sharing ONE audio
// system. Architecture (the interview answer, literally):
//   content (DOM)  ──┐
//   visuals (2 WebGL canvases) ◄── shared state: time, mouse, scroll, audio level, ripples
//   sound (one AudioContext graph) ──┘
// Copy is DRAFT placeholder — Graham should rewrite in their own voice.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export const name = 'Hybrid — B frame, C playable name, A sound field';

const css = `
.hy { --ink: #111; --paper: #f2f0eb; --acc: #ff3b00; background: var(--paper); color: var(--ink);
  font-family: 'Inter Tight', sans-serif; }
.hy header { position: fixed; top: 0; left: 0; right: 0; z-index: 5; display: grid; grid-template-columns: repeat(4, 1fr);
  padding: 16px clamp(16px, 2.5vw, 32px); font-size: 13px; font-weight: 500; mix-blend-mode: difference; color: #fff; }
.hy header > :last-child { text-align: right; }
.hy header button { all: unset; cursor: pointer; }
.hy header button::before { content: ''; display: inline-block; width: 7px; height: 7px; border-radius: 50%;
  border: 1px solid currentColor; margin-right: 8px; vertical-align: 1px; }
.hy header button[data-on="1"]::before { background: currentColor; }

/* hero: halftone portrait + playable name */
.hy .hero { position: relative; height: 100vh; min-height: 560px; overflow: hidden; }
.hy .hero canvas { position: absolute; right: 0; top: 0; width: 62%; height: 100%; }
.hy .hero .intro { position: absolute; left: clamp(16px, 2.5vw, 32px); top: 22vh; max-width: 24ch;
  font-size: clamp(18px, 1.8vw, 26px); font-weight: 300; line-height: 1.2; }
.hy .hero .hint { display: block; margin-top: 1.2em; font: 400 12px 'JetBrains Mono', monospace; opacity: .55; }
.hy .hero h1 { position: absolute; left: clamp(12px, 2vw, 28px); bottom: 2vw; margin: 0; z-index: 2;
  font-weight: 900; font-size: 17.5vw; line-height: .78; letter-spacing: -.06em; text-transform: uppercase; user-select: none; }
.hy .hero h1 .line { display: block; overflow: hidden; padding-top: .06em; }
.hy .hero h1 .k { display: inline-block; cursor: pointer; transform-origin: 50% 100%; transition: color .2s; }
.hy .hero h1 .k:hover { color: var(--acc); }

.hy section.txt { padding: 18vh clamp(16px, 2.5vw, 32px); }
.hy .statement { font-size: clamp(32px, 5vw, 84px); font-weight: 300; line-height: 1.04; letter-spacing: -.035em; max-width: 19ch; margin: 0; }
.hy .statement .w { display: inline-block; opacity: .12; }
.hy .statement em { font-style: normal; font-weight: 800; }

/* playground: pinned sound field */
.hy .pg { position: relative; height: 220vh; background: #0b0b0c; color: #e9e6df; }
.hy .pg .pin { position: sticky; top: 0; height: 100vh; overflow: hidden; cursor: crosshair; }
.hy .pg canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.hy .pg .ui { position: absolute; inset: 0; pointer-events: none; padding: 64px clamp(16px, 2.5vw, 32px) clamp(16px, 2.5vw, 32px);
  display: grid; grid-template-rows: auto 1fr auto; font: 400 12px 'JetBrains Mono', monospace;
  text-transform: uppercase; letter-spacing: .08em; }
.hy .pg .ui .row { display: flex; justify-content: space-between; opacity: .7; }
.hy .pg h2 { align-self: center; margin: 0; font: italic 400 clamp(44px, 8vw, 140px)/.92 'Instrument Serif', serif;
  letter-spacing: -.02em; text-transform: none; mix-blend-mode: difference; }

/* the "knob": a crosshair with live readouts, like a synth's XY pad */
.hy .xh { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity .6s;
  font: 400 11px 'JetBrains Mono', monospace; letter-spacing: .06em; color: #e9e6df; }
.hy .pin:hover .xh { opacity: 1; }
.hy .xh i { position: absolute; background: #e9e6df40; }
.hy .xh .v { top: 0; bottom: 0; width: 1px; }
.hy .xh .h { left: 0; right: 0; height: 1px; }
.hy .xh span { position: absolute; padding: 4px 6px; background: #0b0b0ccc; white-space: nowrap; }
.hy .xh .lx { bottom: 64px; transform: translateX(8px); }
.hy .xh .ly { left: clamp(16px, 2.5vw, 32px); transform: translateY(-120%); }
.hy .xh b { display: inline-block; height: 2px; vertical-align: middle; margin-left: 8px; background: #ff3b00; }

/* index of experiments */
.hy .label { font-size: 13px; font-weight: 500; text-transform: uppercase; letter-spacing: .04em; margin-bottom: 4vh;
  display: flex; justify-content: space-between; border-top: 1px solid var(--ink); padding-top: 10px; }
.hy ul { list-style: none; margin: 0; padding: 0; }
.hy li { display: grid; grid-template-columns: 4ch 1fr auto; align-items: baseline; gap: 2vw; padding: 2.2vh 0;
  border-bottom: 1px solid #1112; font-size: clamp(26px, 4vw, 64px); font-weight: 800; letter-spacing: -.04em;
  cursor: pointer; transition: color .25s, padding .4s cubic-bezier(.2,.8,.2,1); }
.hy li small { font-size: 13px; font-weight: 500; letter-spacing: 0; }
.hy li small.live { color: var(--acc); }
.hy li:hover { color: var(--acc); padding-left: 2vw; }
.hy footer { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; padding: 10vh clamp(16px, 2.5vw, 32px) 12vh;
  font-size: 13px; font-weight: 500; border-top: 1px solid var(--ink); margin: 0 clamp(16px, 2.5vw, 32px); padding-left: 0; padding-right: 0; }
.hy footer a { color: inherit; }
@media (max-width: 720px) {
  .hy .hero canvas { width: 100%; opacity: .55; }
  .hy header, .hy footer { grid-template-columns: 1fr 1fr; }
}
`;

// ---------------------------------------------------------------------------
// Shared tiny WebGL helper: compile a fullscreen-triangle program.
// (A fragment shader runs once per pixel; uniforms are the JS → GPU bridge.)
function fullscreen(canvas: HTMLCanvasElement, frag: string) {
  const gl = canvas.getContext('webgl')!;
  gl.getExtension('OES_standard_derivatives');
  const prog = gl.createProgram()!;
  const add = (type: number, src: string) => {
    const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  };
  add(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 vUv; void main(){ vUv = p*.5+.5; gl_Position = vec4(p,0,1); }');
  add(gl.FRAGMENT_SHADER, frag);
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const resize = () => {
    const r = canvas.getBoundingClientRect(); const dpr = Math.min(devicePixelRatio, 1.75);
    canvas.width = r.width * dpr; canvas.height = r.height * dpr; gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize(); addEventListener('resize', resize);
  return { gl, u, draw: () => gl.drawArrays(gl.TRIANGLES, 0, 3) };
}

// Halftone: grid the screen, size each dot by how dark the photo is there.
// Plus: cursor pushes dots away, and note "ripples" travel outward as rings.
const halftoneFrag = `
precision highp float;
uniform sampler2D uTex; uniform vec2 uRes; uniform vec2 uImg; uniform vec2 uMouse;
uniform float uCell; uniform float uPush; uniform float uScale; uniform float uTime; uniform float uLevel;
uniform vec3 uRip[6];
varying vec2 vUv;
vec2 cover(vec2 uv){ float rs = uRes.x/uRes.y, ri = uImg.x/uImg.y;
  vec2 s = rs > ri ? vec2(1., ri/rs) : vec2(rs/ri, 1.); return (uv - .5) * s + .5; }
void main(){
  vec2 px = vUv * uRes;
  float a = .26;
  mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a)); mat2 Ri = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec2 g = R * px;
  vec2 cell = floor(g / uCell) * uCell + uCell * .5;
  vec2 cpx = Ri * cell;

  vec2 toM = cpx - uMouse; float dm = length(toM);
  vec2 push = normalize(toM + 1e-4) * uPush * exp(-dm * dm / (18000. * uScale * uScale));

  // ripples: a gaussian ring expanding from where each note was played
  float boost = 0.;
  for (int i = 0; i < 6; i++) {
    vec3 r = uRip[i]; float age = uTime - r.z;
    if (age < 0. || age > 2.5) continue;
    vec2 d = cpx - r.xy; float dist = length(d);
    float ring = age * 900. * uScale;
    float w = exp(-pow((dist - ring) / (36. * uScale), 2.)) * (1. - age / 2.5);
    push += normalize(d + 1e-4) * w * 18. * uScale;
    boost += w;
  }

  float lum = dot(texture2D(uTex, cover((cpx - push) / uRes)).rgb, vec3(.299,.587,.114));
  float r = (1. - lum) * uCell * .62 * (1. + uLevel * .5 + boost * .35);
  float d = length(g - cell);
  float dotMask = 1. - smoothstep(r - .9, r + .9, d);
  vec3 paper = vec3(.949,.941,.922), ink = vec3(.067), acc = vec3(1., .231, 0.);
  float heat = clamp(exp(-dm * dm / (9000. * uScale * uScale)) + boost * .45, 0., 1.);
  gl_FragColor = vec4(mix(paper, mix(ink, acc, heat * .9), dotMask), 1.);
}`;

// Contour field: noise → draw a line wherever it crosses evenly spaced levels
// (exactly how a topographic map works). Audio bands warp it.
const contourFrag = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform vec3 uBands;
uniform float uCut; // 0..1 filter cutoff  → line count, crispness, brightness
uniform float uFm;  // 0..1 FM depth       → high-frequency grit + warmer colour
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.02; a*=.5; } return v; }
void main(){
  vec2 uv = (gl_FragCoord.xy - .5*uRes) / uRes.y;
  vec2 m = (uMouse - .5) * vec2(uRes.x/uRes.y, 1.);
  float t = uTime * .05; float d = length(uv - m);
  vec2 q = vec2(fbm(uv*1.4 + t), fbm(uv*1.4 - t + 3.1));
  float f = fbm(uv*1.2 + q*(1.2 + uBands.x*1.8) + .25/(d+.35));
  // FM depth = metallic overtones → fine, fast grit layered on the terrain
  f += (fbm(uv*9. + uTime*.6) - .5) * uFm * .06;
  // cutoff: closed filter = few, soft, dim lines; open = many, crisp, bright
  float bands = 8. + uCut*22. + uBands.y*10.;
  float c = abs(fract(f*bands) - .5); float w = fwidth(f*bands);
  float line = 1. - smoothstep(0., w*(1.2 + (1. - uCut)*7.), c);
  float glow = exp(-d*3.) * (.35 + uBands.z*1.5);
  vec3 ink = mix(vec3(.914,.902,.875), vec3(1.,.55,.3), uFm*.6);
  vec3 col = vec3(.043,.043,.047) + ink * line * (.12 + .25*uCut + glow) + vec3(1.,.36,.12)*glow*line*(.4 + uFm);
  col += (hash(gl_FragCoord.xy + uTime) - .5) * .03;
  gl_FragColor = vec4(col, 1.);
}`;

// ---------------------------------------------------------------------------
// Sound: ONE graph for the whole page.
//   plucks (hero) ───────────────────────────────┐
//   plucks (field) ─┐                             │
//   drone ──────────┴→ field filter → field gain ─┴→ master → analyser → speakers
//                       (cursor X)    └→ delay ──┘
// In the sound field, plucks share the drone's filter, so one cursor "knob"
// shapes everything you hear there. Cursor Y sets FM depth (timbre), not pitch,
// so typed notes always stay in key.
// Browsers keep an AudioContext suspended until a click/keypress, so we only
// create it on a real gesture.
function createSound() {
  const s = {
    ctx: null as AudioContext | null,
    master: null as GainNode | null,
    analyser: null as AnalyserNode | null,
    droneGain: null as GainNode | null,
    droneFilter: null as BiquadFilterNode | null,
    on: false,
    inField: false, // route plucks through the field filter?
    fm: 3,          // FM index: ~0.3 soft/woody … ~8 metallic/bell
    freq: new Uint8Array(256),
    wave: new Float32Array(1024),
  };
  const init = () => {
    const ctx = new AudioContext();
    const master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    const analyser = ctx.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = .82;
    master.connect(comp).connect(analyser).connect(ctx.destination);

    // drone for the playground section (silent until that section is in view)
    const droneFilter = ctx.createBiquadFilter(); droneFilter.type = 'lowpass'; droneFilter.frequency.value = 800; droneFilter.Q.value = 6;
    const droneGain = ctx.createGain(); droneGain.gain.value = 0;
    const delay = ctx.createDelay(2); delay.delayTime.value = .42;
    const fb = ctx.createGain(); fb.gain.value = .45; delay.connect(fb).connect(delay);
    droneFilter.connect(droneGain); droneGain.connect(master); droneGain.connect(delay); delay.connect(master);
    [1, 1.5, 2, 3].forEach((m, i) => {
      const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sawtooth';
      o.frequency.value = 73.42 * m; o.detune.value = (i - 1.5) * 7; // D2 — same key as the letters
      const g = ctx.createGain(); g.gain.value = .08 / (i + 1); o.connect(g).connect(droneFilter); o.start();
    });
    Object.assign(s, { ctx, master, analyser, droneGain, droneFilter });
  };
  const set = (on: boolean) => {
    if (on && !s.ctx) init();
    if (s.ctx?.state === 'suspended') s.ctx.resume();
    s.on = on;
    s.master?.gain.setTargetAtTime(on ? .6 : 0, s.ctx!.currentTime, .15);
  };
  // FM pluck: a modulator wobbles the carrier's pitch, decaying → bright attack, soft tail
  const pluck = (freq: number, vel = 1) => {
    const { ctx, master, droneFilter } = s; if (!ctx || !master || !droneFilter || !s.on) return;
    const t = ctx.currentTime;
    const dest = s.inField ? droneFilter : master;
    const index = s.inField ? s.fm : 3;
    const car = ctx.createOscillator(); car.frequency.value = freq;
    const mod = ctx.createOscillator(); mod.frequency.value = freq * 2;
    const modAmt = ctx.createGain(); modAmt.gain.setValueAtTime(freq * index * vel, t);
    modAmt.gain.exponentialRampToValueAtTime(1, t + .6);
    mod.connect(modAmt).connect(car.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.3 * vel, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6);
    car.connect(g).connect(dest); car.start(t); mod.start(t); car.stop(t + 1.7); mod.stop(t + 1.7);
  };
  // Analysis → numbers the visuals can use
  const level = () => {
    if (!s.analyser) return 0;
    s.analyser.getFloatTimeDomainData(s.wave);
    let sum = 0; for (const v of s.wave) sum += v * v; return Math.sqrt(sum / s.wave.length);
  };
  const bands = (): [number, number, number] => {
    if (!s.analyser) return [0, 0, 0];
    s.analyser.getByteFrequencyData(s.freq);
    const avg = (a: number, b: number) => { let x = 0; for (let i = a; i < b; i++) x += s.freq[i]; return x / (b - a) / 255; };
    return [avg(1, 6), avg(6, 40), avg(40, 120)];
  };
  return { s, set, pluck, level, bands };
}

// D dorian, so anything typed sounds intentional
const SCALE = [0, 2, 3, 5, 7, 9, 10];
const noteFor = (ch: string) => {
  const i = ch.toLowerCase().charCodeAt(0) - 97;
  return 146.83 * Math.pow(2, (SCALE[i % 7] + 12 * Math.floor(i / 7)) / 12);
};

export function mount(root: HTMLElement) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  const keysHtml = (w: string) => [...w].map((c) => `<span class="k" data-c="${c}">${c}</span>`).join('');
  const statement = 'Small experiments in sound, light and type. Most of them are <em>useless.</em> That\'s the <em>point.</em>';
  const words = statement.replace(/(<em>.*?<\/em>|[^\s]+)/g, '<span class="w">$1</span>');
  const items = [
    ['01', 'Playable Name', 'live — top of page', true], ['02', 'Sound Field', 'live — above', true],
    ['03', 'Halftone Mirror', 'camera, soon', false], ['04', 'Gravity Grid', 'device motion, soon', false],
  ] as const;

  root.innerHTML = `
  <div class="hy">
    <header><span>Graham Wong</span><span>Experiments</span><button class="snd" data-on="0">Sound off</button><span>Say hello</span></header>
    <div class="hero">
      <canvas class="ht"></canvas>
      <p class="intro">I lead engineering teams and draw a lot of boxes with arrows. This is where I make things that aren't boxes.
        <span class="hint">↳ type anything, or click a letter. it plays.</span></p>
      <h1><span class="line">${keysHtml('Graham')}</span><span class="line">${keysHtml('Wong')}</span></h1>
    </div>
    <section class="txt"><p class="statement">${words}</p></section>
    <section class="pg"><div class="pin"><canvas class="ct"></canvas>
      <div class="ui"><div class="row"><span>02 — Sound field</span><span class="meter">— — —</span></div>
        <h2>Move slowly.<br>It's listening.</h2>
        <div class="row"><span>x → filter · y → timbre</span><span>type to play</span></div></div>
      <div class="xh" aria-hidden="true"><i class="v"></i><i class="h"></i>
        <span class="lx"></span><span class="ly"></span></div></div></section>
    <section class="txt">
      <div class="label"><span>Experiments</span><span>(${items.length})</span></div>
      <ul>${items.map(([n, t, k, live]) => `<li><small>${n}</small><span>${t}</span><small class="${live ? 'live' : ''}">${k}</small></li>`).join('')}</ul>
    </section>
    <footer><span>Not currently looking.<br>Still happy to talk shop.</span><a href="#">GitHub</a><a href="#">LinkedIn</a><span class="mail">Email: type <b>hello</b></span></footer>
  </div>`;

  const sound = createSound();
  const sndBtn = root.querySelector<HTMLButtonElement>('.snd')!;
  const setSound = (on: boolean) => { sound.set(on); sndBtn.dataset.on = on ? '1' : '0'; sndBtn.textContent = on ? 'Sound on' : 'Sound off'; };
  sndBtn.addEventListener('click', () => setSound(!sound.s.on));

  // ---- smooth scroll + reveals ------------------------------------------------
  const lenis = new Lenis({ lerp: .09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  gsap.from('.hy h1 .k', { yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: .045, delay: .2 });
  gsap.from('.hy .intro', { opacity: 0, y: 20, duration: 1, delay: .9 });
  gsap.to('.hy .statement .w', { opacity: 1, stagger: .1, ease: 'none',
    scrollTrigger: { trigger: '.hy .statement', start: 'top 80%', end: 'bottom 45%', scrub: true } });
  gsap.from('.hy li', { yPercent: 40, opacity: 0, stagger: .07, duration: 1, ease: 'expo.out',
    scrollTrigger: { trigger: '.hy ul', start: 'top 85%' } });

  // ---- halftone hero --------------------------------------------------------
  const htCanvas = root.querySelector<HTMLCanvasElement>('canvas.ht')!;
  const ht = fullscreen(htCanvas, halftoneFrag);
  const img = new Image();
  img.onload = () => {
    const { gl } = ht; gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform2f(ht.u('uImg'), img.width, img.height);
    gsap.from(htState, { cell: 60, duration: 2.2, ease: 'expo.out' });
  };
  img.src = '/graham.jpg';
  const htState = { cell: 9, push: 0 };
  const hm = { x: -9999, y: -9999, tx: -9999, ty: -9999 };
  const toCanvasPx = (cx: number, cy: number) => {
    const r = htCanvas.getBoundingClientRect(); const dpr = htCanvas.width / r.width;
    return { x: (cx - r.left) * dpr, y: (r.height - (cy - r.top)) * dpr };
  };
  htCanvas.addEventListener('pointermove', (e) => {
    const p = toCanvasPx(e.clientX, e.clientY); hm.tx = p.x; hm.ty = p.y;
    if (hm.x < -9000) { hm.x = p.x; hm.y = p.y; }
    gsap.to(htState, { push: 60, duration: .4, overwrite: 'auto' });
  });
  htCanvas.addEventListener('pointerleave', () => gsap.to(htState, { push: 0, duration: 1.2, ease: 'elastic.out(1,.4)', overwrite: 'auto' }));
  ScrollTrigger.create({ trigger: '.hy .hero', start: 'top top', end: 'bottom top', scrub: true,
    onUpdate: (s) => { htState.cell = 9 + s.progress * 40; } });

  // ripple ring buffer: [x, y, startTime] in canvas px
  const ripples = new Float32Array(6 * 3).fill(-999);
  let ripIdx = 0;
  const t0 = performance.now(); const now = () => (performance.now() - t0) / 1000;

  // ---- playable letters -------------------------------------------------------
  const keys = [...root.querySelectorAll<HTMLElement>('.hy h1 .k')];
  const hit = (ch: string, vel = 1) => {
    sound.pluck(noteFor(ch), vel);
    keys.filter((k) => k.dataset.c!.toLowerCase() === ch.toLowerCase()).forEach((k) => {
      gsap.fromTo(k, { scaleY: .6, scaleX: 1.2 }, { scaleY: 1, scaleX: 1, duration: .9, ease: 'elastic.out(1.2,.3)', overwrite: true });
      const r = k.getBoundingClientRect(); const p = toCanvasPx(r.left + r.width / 2, r.top + r.height / 2);
      ripples.set([p.x, p.y, now()], ripIdx * 3); ripIdx = (ripIdx + 1) % 6;
    });
  };
  keys.forEach((k) => {
    k.addEventListener('pointerenter', () => hit(k.dataset.c!, .7));     // plays once sound is on
    k.addEventListener('click', () => { if (!sound.s.on) setSound(true); hit(k.dataset.c!); }); // gesture → may start sound
  });
  addEventListener('keydown', (e) => {
    if (!/^[a-z]$/i.test(e.key) || e.repeat || e.metaKey || e.ctrlKey) return;
    if (!sound.s.on) setSound(true);
    hit(e.key);
    typed = (typed + e.key.toLowerCase()).slice(-5);
    if (typed === 'hello') revealEmail();
  });
  // Anti-scraper contact: the address only exists after a human types "hello".
  // PLACEHOLDER parts — swap in the real address once the new domain exists.
  let typed = '';
  const revealEmail = () => {
    const mail = root.querySelector<HTMLElement>('.hy .mail')!;
    if (mail.querySelector('a')) return;
    const addr = ['hello', 'your-new-domain.com'].join('@');
    mail.innerHTML = `<a href="mailto:${addr}">${addr}</a>`;
    gsap.fromTo(mail, { color: '#ff3b00' }, { color: '#111', duration: 2.5, ease: 'power2.out' });
    lenis.scrollTo('.hy footer', { duration: 1.6 });
  };

  // ---- playground sound field ---------------------------------------------------
  const ctCanvas = root.querySelector<HTMLCanvasElement>('canvas.ct')!;
  const ct = fullscreen(ctCanvas, contourFrag);
  const meter = root.querySelector('.meter')!;
  const q = (sel: string) => root.querySelector<HTMLElement>(`.hy .xh ${sel}`)!;
  const xhV = q('.v'), xhH = q('.h'), xhX = q('.lx'), xhY = q('.ly');
  const pm = { x: .5, y: .5, tx: .5, ty: .5 };
  ctCanvas.parentElement!.addEventListener('pointermove', (e) => { pm.tx = e.clientX / innerWidth; pm.ty = 1 - e.clientY / innerHeight; });
  let pgActive = false;
  ScrollTrigger.create({ trigger: '.hy .pg', start: 'top 60%', end: 'bottom 40%',
    onToggle: (s) => {
      pgActive = s.isActive;
      sound.s.inField = s.isActive;
      const { ctx, droneGain } = sound.s;
      if (ctx && droneGain) droneGain.gain.setTargetAtTime(s.isActive ? 1 : 0, ctx.currentTime, .8);
    } });

  // ---- one loop drives everything -----------------------------------------------
  const loop = () => {
    const t = now();
    const level = sound.level();

    // hero (skip GPU work when scrolled out of view)
    if (htCanvas.getBoundingClientRect().bottom > 0) {
      hm.x += (hm.tx - hm.x) * .12; hm.y += (hm.ty - hm.y) * .12;
      const scale = htCanvas.width / htCanvas.clientWidth; const { gl, u } = ht;
      gl.uniform2f(u('uRes'), htCanvas.width, htCanvas.height);
      gl.uniform2f(u('uMouse'), hm.x, hm.y);
      gl.uniform1f(u('uCell'), htState.cell * scale);
      gl.uniform1f(u('uPush'), htState.push * scale);
      gl.uniform1f(u('uScale'), scale);
      gl.uniform1f(u('uTime'), t);
      gl.uniform1f(u('uLevel'), Math.min(level * 4, 1));
      gl.uniform3fv(u('uRip[0]'), ripples);
      ht.draw();
    }

    // playground
    const pr = ctCanvas.getBoundingClientRect();
    if (pr.bottom > 0 && pr.top < innerHeight) {
      pm.x += (pm.tx - pm.x) * .06; pm.y += (pm.ty - pm.y) * .06;
      let b = sound.bands();
      if (!sound.s.on) b = [.3 + .2 * Math.sin(t * .4), .2 + .1 * Math.sin(t * .23), .1];
      // the knob: X → cutoff (exponential, since pitch perception is logarithmic), Y → FM index
      const cutoff = 120 * Math.pow(2, pm.x * 6.5); // ~120 Hz … ~11 kHz
      sound.s.fm = .3 + pm.y * 7.7;
      const { ctx, droneFilter } = sound.s;
      if (ctx && droneFilter && pgActive) droneFilter.frequency.setTargetAtTime(cutoff, ctx.currentTime, .05);
      meter.textContent = sound.s.on ? b.map((x) => x.toFixed(2)).join('  ') : 'sound off';
      xhV.style.transform = `translateX(${pm.x * innerWidth}px)`;
      xhH.style.transform = `translateY(${(1 - pm.y) * innerHeight}px)`;
      xhX.style.left = `${pm.x * innerWidth}px`;
      xhX.style.transform = pm.x > .8 ? 'translateX(calc(-100% - 8px))' : 'translateX(8px)'; // flip near right edge
      xhY.style.top = `${(1 - pm.y) * innerHeight}px`;
      const hz = cutoff >= 1000 ? `${(cutoff / 1000).toFixed(1)} kHz` : `${Math.round(cutoff)} Hz`;
      xhX.innerHTML = `cutoff ${hz}<b style="width:${8 + pm.x * 40}px"></b>`;
      xhY.innerHTML = `fm ×${sound.s.fm.toFixed(1)}<b style="width:${8 + pm.y * 40}px"></b>`;
      const { gl, u } = ct;
      gl.uniform2f(u('uRes'), ctCanvas.width, ctCanvas.height);
      gl.uniform1f(u('uTime'), t);
      gl.uniform2f(u('uMouse'), pm.x, pm.y);
      gl.uniform3f(u('uBands'), b[0], b[1], b[2]);
      gl.uniform1f(u('uCut'), pm.x);
      gl.uniform1f(u('uFm'), pm.y);
      ct.draw();
    }
    requestAnimationFrame(loop);
  };
  loop();
}
