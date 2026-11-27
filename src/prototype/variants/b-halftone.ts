// PROTOTYPE — Variant B "Halftone"
// Editorial / Swiss. Paper-white, huge grotesk type, strict grid. The portrait is
// re-rendered as a WebGL halftone whose dots get pushed by the cursor and
// coarsen as you scroll. Lenis smooth scroll + GSAP ScrollTrigger; Web Audio
// "ticks" on hover give the list a tactile feel.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { COVER_GLSL, photoFocus, photoUrl } from '../shared/photo';

gsap.registerPlugin(ScrollTrigger);

export const name = 'Halftone — editorial, portrait as dots';

const css = `
.ht { --ink: #111; --paper: #f2f0eb; --acc: #ff3b00; background: var(--paper); color: var(--ink);
  font-family: 'Inter Tight', sans-serif; }
.ht header { position: fixed; top: 0; left: 0; right: 0; z-index: 5; display: grid; grid-template-columns: repeat(4, 1fr);
  padding: 16px clamp(16px, 2.5vw, 32px); font-size: 13px; font-weight: 500; mix-blend-mode: difference; color: #fff; }
.ht header span:last-child { text-align: right; }
.ht .hero { position: relative; height: 100vh; min-height: 560px; overflow: hidden; }
.ht .hero canvas { position: absolute; right: 0; top: 0; width: 62%; height: 100%; }
.ht .hero h1 { position: absolute; left: clamp(12px, 2vw, 28px); bottom: 2vw; margin: 0;
  font-weight: 900; font-size: 17.5vw; line-height: .78; letter-spacing: -.06em; text-transform: uppercase; }
.ht .hero h1 .line { display: block; overflow: hidden; }
.ht .hero h1 .ch { display: inline-block; }
.ht .hero .role { position: absolute; left: clamp(16px, 2.5vw, 32px); top: 22vh; max-width: 22ch;
  font-size: clamp(18px, 1.8vw, 26px); font-weight: 300; line-height: 1.2; }
.ht .hero .role b { font-weight: 800; color: var(--acc); }
.ht section { padding: 16vh clamp(16px, 2.5vw, 32px); }
.ht .statement { font-size: clamp(32px, 5.4vw, 92px); font-weight: 300; line-height: 1.02; letter-spacing: -.035em; max-width: 18ch; }
.ht .statement em { font-style: normal; font-weight: 800; }
.ht .statement .w { display: inline-block; opacity: .12; }
.ht .label { font-size: 13px; font-weight: 500; text-transform: uppercase; letter-spacing: .04em; margin-bottom: 4vh;
  display: flex; justify-content: space-between; border-top: 1px solid var(--ink); padding-top: 10px; }
.ht ul { list-style: none; margin: 0; padding: 0; }
.ht li { display: grid; grid-template-columns: 4ch 1fr auto; align-items: baseline; gap: 2vw; padding: 2.2vh 0;
  border-bottom: 1px solid #1112; font-size: clamp(26px, 4vw, 64px); font-weight: 800; letter-spacing: -.04em;
  cursor: pointer; transition: color .25s, padding .4s cubic-bezier(.2,.8,.2,1); }
.ht li small { font-size: 13px; font-weight: 500; letter-spacing: 0; }
.ht li:hover { color: var(--acc); padding-left: 2vw; }
.ht .marquee { overflow: hidden; white-space: nowrap; font-weight: 900; font-size: 22vw; letter-spacing: -.06em;
  line-height: .9; padding: 0; text-transform: uppercase; }
.ht .marquee span { display: inline-block; padding-right: .3em; }
.ht footer { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; padding: 4vh clamp(16px, 2.5vw, 32px) 12vh;
  font-size: 13px; font-weight: 500; }
.ht footer a { color: inherit; }
@media (max-width: 720px) {
  .ht .hero canvas { width: 100%; opacity: .6; }
  .ht header, .ht footer { grid-template-columns: 1fr 1fr; }
}
`;

const frag = `
precision highp float;
uniform sampler2D uTex; uniform vec2 uRes; uniform vec2 uImg; uniform vec2 uMouse; uniform vec2 uFocus;
uniform float uCell; uniform float uTime; uniform float uPush;
varying vec2 vUv;
${COVER_GLSL}
void main(){
  vec2 px = vUv * uRes;
  // rotate the dot grid 15deg like a real screen
  float a = .26; mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
  vec2 g = R * px;
  vec2 cell = floor(g / uCell) * uCell + uCell * .5;
  mat2 Ri = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec2 cpx = Ri * cell;
  // cursor lens: dots near the pointer get pushed outward
  vec2 toM = cpx - uMouse; float dm = length(toM);
  vec2 push = normalize(toM + 1e-4) * uPush * exp(-dm * dm / 18000.);
  vec2 sampleUv = cover((cpx - push) / uRes);
  float lum = dot(texture2D(uTex, sampleUv).rgb, vec3(.299,.587,.114));
  float r = (1. - lum) * uCell * .62;
  float d = length(g - cell);
  float dotMask = 1. - smoothstep(r - .9, r + .9, d);
  vec3 paper = vec3(.949,.941,.922), ink = vec3(.067);
  vec3 acc = vec3(1., .231, 0.);
  vec3 col = mix(paper, mix(ink, acc, exp(-dm * dm / 9000.) * .9), dotMask);
  gl_FragColor = vec4(col, 1.);
}`;

function tick(ctx: AudioContext, pitch: number) {
  const o = ctx.createOscillator(); const g = ctx.createGain(); const t = ctx.currentTime;
  o.type = 'square'; o.frequency.setValueAtTime(pitch, t); o.frequency.exponentialRampToValueAtTime(pitch / 4, t + .05);
  g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .06);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .07);
}

export function mount(root: HTMLElement) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  const splitChars = (s: string) => [...s].map((c) => `<span class="ch">${c}</span>`).join('');
  const statement = 'There are <em>beautiful</em> things and <em>functional</em> things. The best things are <em>both.</em>';
  const words = statement.replace(/(<em>.*?<\/em>|[^\s]+)/g, '<span class="w">$1</span>');
  const projects = [
    ['01', 'Sound Field', 'WebGL × Web Audio'], ['02', 'Halftone Mirror', 'Camera × Shaders'],
    ['03', 'Type Instrument', 'Web MIDI'], ['04', 'Gravity Grid', 'Device Motion'], ['05', 'Notes', 'Writing'],
  ];

  root.innerHTML = `
  <div class="ht">
    <header><span>Graham Wong</span><span>Developer × Designer</span><span>Playground</span><span>Contact</span></header>
    <div class="hero">
      <canvas></canvas>
      <p class="role">Building things at the intersection of <b>technology</b> and <b>design</b>.</p>
      <h1><span class="line">${splitChars('Graham')}</span><span class="line">${splitChars('Wong')}</span></h1>
    </div>
    <section><p class="statement">${words}</p></section>
    <section>
      <div class="label"><span>Playground</span><span>(${projects.length})</span></div>
      <ul>${projects.map(([n, t, k]) => `<li><small>${n}</small><span>${t}</span><small>${k}</small></li>`).join('')}</ul>
    </section>
    <div class="marquee"><span>Say hello —</span><span>Say hello —</span><span>Say hello —</span></div>
    <footer><span>© ${new Date().getFullYear()}</span><a href="#">GitHub</a><a href="#">LinkedIn</a><a href="#">Email</a></footer>
  </div>`;

  // ---- smooth scroll --------------------------------------------------------
  const lenis = new Lenis({ lerp: .09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  // ---- motion ---------------------------------------------------------------
  gsap.from('.ht h1 .ch', { yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: .045, delay: .2 });
  gsap.from('.ht .role', { opacity: 0, y: 20, duration: 1, delay: .9 });
  gsap.to('.ht .statement .w', { opacity: 1, stagger: .1, ease: 'none',
    scrollTrigger: { trigger: '.ht .statement', start: 'top 80%', end: 'bottom 45%', scrub: true } });
  gsap.from('.ht li', { yPercent: 40, opacity: 0, stagger: .07, duration: 1, ease: 'expo.out',
    scrollTrigger: { trigger: '.ht ul', start: 'top 85%' } });
  gsap.to('.ht .marquee', { xPercent: -45, ease: 'none',
    scrollTrigger: { trigger: '.ht .marquee', start: 'top bottom', end: 'bottom top', scrub: true } });

  // ---- hover ticks ----------------------------------------------------------
  let actx: AudioContext | null = null;
  root.querySelectorAll('.ht li').forEach((li, i) => li.addEventListener('pointerenter', () => {
    actx ??= new AudioContext();
    tick(actx, 1400 + i * 180);
  }));

  // ---- halftone portrait ----------------------------------------------------
  const canvas = root.querySelector('.hero canvas') as HTMLCanvasElement;
  const gl = canvas.getContext('webgl')!;
  const prog = gl.createProgram()!;
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); };
  sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 vUv; void main(){ vUv = p*.5+.5; gl_Position = vec4(p,0,1); }');
  sh(gl.FRAGMENT_SHADER, frag);
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(prog, n);

  const img = new Image(); img.src = photoUrl();
  img.onload = () => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform2f(U('uImg'), img.width, img.height);
    const [fx, fy] = photoFocus(); gl.uniform2f(U('uFocus'), fx, fy);
    gsap.from(state, { cell: 60, duration: 2.2, ease: 'expo.out' });
  };

  const state = { cell: 9, push: 0 };
  const mouse = { x: -999, y: -999 }, target = { x: -999, y: -999 };
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect(); const dpr = canvas.width / r.width;
    target.x = (e.clientX - r.left) * dpr; target.y = (r.height - (e.clientY - r.top)) * dpr;
    if (mouse.x < -900) { mouse.x = target.x; mouse.y = target.y; }
    gsap.to(state, { push: 60, duration: .4, overwrite: 'auto' });
  });
  canvas.addEventListener('pointerleave', () => gsap.to(state, { push: 0, duration: 1.2, ease: 'elastic.out(1,.4)', overwrite: 'auto' }));
  ScrollTrigger.create({ trigger: '.ht .hero', start: 'top top', end: 'bottom top', scrub: true,
    onUpdate: (s) => { state.cell = 9 + s.progress * 40; } });

  const resize = () => { const r = canvas.getBoundingClientRect(); const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = r.width * dpr; canvas.height = r.height * dpr; gl.viewport(0, 0, canvas.width, canvas.height); };
  resize(); addEventListener('resize', resize);

  const loop = () => {
    mouse.x += (target.x - mouse.x) * .12; mouse.y += (target.y - mouse.y) * .12;
    const dpr = canvas.width / canvas.clientWidth;
    gl.uniform2f(U('uRes'), canvas.width, canvas.height);
    gl.uniform2f(U('uMouse'), mouse.x, mouse.y);
    gl.uniform1f(U('uCell'), state.cell * dpr);
    gl.uniform1f(U('uPush'), state.push * dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(loop);
  };
  loop();
}
