// PROTOTYPE — Variant A "Signal"
// Minimal type over a fullscreen contour-field shader. Opt-in generative ambient
// score (Web Audio); the analyser's low/mid/high bands drive the shader, and the
// cursor shapes both the sound (filter, detune) and the field.
import gsap from 'gsap';

export const name = 'Signal — generative sound field';

const css = `
.sig { position: fixed; inset: 0; background: #0b0b0c; color: #e9e6df; overflow: hidden;
  font-family: 'JetBrains Mono', monospace; cursor: crosshair; }
.sig canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.sig .ui { position: absolute; inset: 0; pointer-events: none; padding: clamp(16px, 3vw, 40px);
  display: grid; grid-template-rows: auto 1fr auto; }
.sig .top, .sig .bottom { display: flex; justify-content: space-between; font-size: 12px;
  letter-spacing: .08em; text-transform: uppercase; opacity: .7; }
.sig .bottom a { color: inherit; text-decoration: none; pointer-events: auto; margin-left: 2em; }
.sig .bottom a:hover { opacity: 1; text-decoration: underline; }
.sig h1 { align-self: center; margin: 0; font: italic 400 clamp(44px, 9vw, 150px)/.92 'Instrument Serif', serif;
  letter-spacing: -.02em; mix-blend-mode: difference; }
.sig h1 span { display: block; }
.sig h1 .dim { opacity: .35; }
.sig .gate { position: absolute; inset: 0; display: grid; place-items: center; background: #0b0b0c;
  pointer-events: auto; z-index: 2; }
.sig .gate div { text-align: center; }
.sig .gate p { font-size: 12px; letter-spacing: .1em; text-transform: uppercase; opacity: .5; margin: 0 0 24px; }
.sig .gate button { all: unset; cursor: pointer; font-size: 13px; letter-spacing: .1em; text-transform: uppercase;
  padding: 14px 22px; border: 1px solid #e9e6df55; border-radius: 999px; margin: 0 6px; }
.sig .gate button:hover { background: #e9e6df; color: #0b0b0c; }
.sig .meter { font-variant-numeric: tabular-nums; }
`;

const frag = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform vec3 uBands;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.02; a*=.5; } return v; }
void main(){
  vec2 uv = (gl_FragCoord.xy - .5*uRes) / uRes.y;
  vec2 m = (uMouse - .5) * vec2(uRes.x/uRes.y, 1.);
  float t = uTime * .05;
  float d = length(uv - m);
  // domain warp; bass swells the warp, cursor pinches the field
  vec2 q = vec2(fbm(uv*1.4 + t), fbm(uv*1.4 - t + 3.1));
  float f = fbm(uv*1.2 + q*(1.2 + uBands.x*1.8) + .25/(d+.35));
  // contour lines
  float bands = 18. + uBands.y*14.;
  float c = abs(fract(f*bands) - .5);
  float w = fwidth(f*bands);
  float line = 1. - smoothstep(0., w*1.4, c);
  float glow = exp(-d*3.) * (.35 + uBands.z*1.5);
  vec3 ink = vec3(.914,.902,.875);
  vec3 col = vec3(.043,.043,.047) + ink * line * (.22 + glow) + vec3(1.,.36,.12)*glow*line*.8;
  col += (hash(gl_FragCoord.xy + uTime) - .5) * .03; // grain
  gl_FragColor = vec4(col, 1.);
}`;

export function mount(root: HTMLElement) {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);

  root.innerHTML = `
    <div class="sig">
      <canvas></canvas>
      <div class="ui">
        <div class="top"><span>Graham Wong</span><span class="meter">— — —</span></div>
        <h1><span>Beautiful things,</span><span class="dim">functional things.</span><span>The best are both.</span></h1>
        <div class="bottom"><span>Developer / Designer</span>
          <span><a href="#">GitHub</a><a href="#">LinkedIn</a><a href="#">Email</a></span></div>
      </div>
      <div class="gate"><div><p>This page is an instrument</p>
        <button data-sound="1">Enter with sound</button><button data-sound="0">Silent</button></div></div>
    </div>`;

  const el = root.querySelector('.sig') as HTMLElement;
  const canvas = el.querySelector('canvas')!;
  const meter = el.querySelector('.meter')!;
  const gl = canvas.getContext('webgl', { antialias: false })!;
  gl.getExtension('OES_standard_derivatives');

  const prog = gl.createProgram()!;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  };
  sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p,0,1); }');
  sh(gl.FRAGMENT_SHADER, '#extension GL_OES_standard_derivatives : enable\n' + frag);
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const uRes = U('uRes'), uTime = U('uTime'), uMouse = U('uMouse'), uBands = U('uBands');

  const resize = () => {
    const dpr = Math.min(devicePixelRatio, 1.5);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize(); addEventListener('resize', resize);

  const mouse = { x: .5, y: .5 }, target = { x: .5, y: .5 };
  addEventListener('pointermove', (e) => { target.x = e.clientX / innerWidth; target.y = 1 - e.clientY / innerHeight; });

  // ---- audio --------------------------------------------------------------
  let analyser: AnalyserNode | null = null;
  let filter: BiquadFilterNode | null = null;
  let pads: OscillatorNode[] = [];
  let ctx: AudioContext | null = null;
  const freq = new Uint8Array(256);

  function startAudio() {
    ctx = new AudioContext();
    const master = ctx.createGain(); master.gain.value = 0;
    master.gain.linearRampToValueAtTime(.5, ctx.currentTime + 3);
    filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900; filter.Q.value = 6;
    const delay = ctx.createDelay(2); delay.delayTime.value = .42;
    const fb = ctx.createGain(); fb.gain.value = .45;
    delay.connect(fb).connect(delay);
    analyser = ctx.createAnalyser(); analyser.fftSize = 512; analyser.smoothingTimeConstant = .85;
    filter.connect(master); filter.connect(delay); delay.connect(master);
    master.connect(analyser).connect(ctx.destination);

    // drone: detuned saws through the filter, slow LFO on cutoff
    const root = 55; // A1
    pads = [1, 1.5, 2, 3].map((m, i) => {
      const o = ctx!.createOscillator(); o.type = i % 2 ? 'triangle' : 'sawtooth';
      o.frequency.value = root * m; o.detune.value = (i - 1.5) * 7;
      const g = ctx!.createGain(); g.gain.value = .08 / (i + 1);
      o.connect(g).connect(filter!); o.start(); return o;
    });
    const lfo = ctx.createOscillator(); lfo.frequency.value = .07;
    const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 400;
    lfo.connect(lfoAmt).connect(filter.frequency); lfo.start();

    // sparse plucks from A minor pentatonic
    const scale = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
    const pluck = () => {
      if (!ctx) return;
      const n = scale[Math.floor(Math.random() * scale.length)];
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.value = 220 * Math.pow(2, n / 12);
      const g = ctx.createGain(); const t = ctx.currentTime;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .01);
      g.gain.exponentialRampToValueAtTime(.0001, t + 2.5);
      o.connect(g); g.connect(delay); g.connect(master); o.start(t); o.stop(t + 2.6);
      setTimeout(pluck, 900 + Math.random() * 3200);
    };
    setTimeout(pluck, 1500);
  }

  el.querySelector('.gate')!.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return;
    if (b.dataset.sound === '1') startAudio();
    gsap.to('.sig .gate', { autoAlpha: 0, duration: 1.2, ease: 'power2.inOut' });
    gsap.from('.sig h1 span', { yPercent: 60, opacity: 0, stagger: .12, duration: 1.4, ease: 'expo.out', delay: .3 });
  });

  const bands = [0, 0, 0];
  const avg = (a: number, b: number) => { let s = 0; for (let i = a; i < b; i++) s += freq[i]; return s / (b - a) / 255; };
  const t0 = performance.now();
  const loop = () => {
    const t = (performance.now() - t0) / 1000;
    mouse.x += (target.x - mouse.x) * .06; mouse.y += (target.y - mouse.y) * .06;
    if (analyser) {
      analyser.getByteFrequencyData(freq);
      bands[0] = avg(1, 6); bands[1] = avg(6, 40); bands[2] = avg(40, 120);
      if (filter && ctx) filter.frequency.setTargetAtTime(200 + mouse.x * 2400, ctx.currentTime, .1);
      pads.forEach((o, i) => o.detune.setTargetAtTime((i - 1.5) * 7 + (mouse.y - .5) * 30, ctx!.currentTime, .2));
      meter.textContent = bands.map((b) => b.toFixed(2)).join('  ');
    } else {
      bands[0] = .3 + .2 * Math.sin(t * .4); bands[1] = .2 + .1 * Math.sin(t * .23); bands[2] = .1;
    }
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, t);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.uniform3f(uBands, bands[0], bands[1], bands[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(loop);
  };
  loop();
}
