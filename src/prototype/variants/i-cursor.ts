// PROTOTYPE — Variant I "Cursor lab"
// Workshop for what the pointer does to the halftone. Full-screen portrait,
// keys 1–8 switch style, sliders tune it. Whichever wins gets ported into
// shared/halftone.ts.
//
// Two families of effect, and the distinction is worth being able to explain:
//
//  1. SAMPLE WARPS (push, swirl, wake, lens, pinch, smudge) — the dots stay on
//     their grid; we only change *where in the photo* each dot reads its
//     brightness. Warp the lookup, and the image appears to bend through a
//     fixed screen of dots. Cheap: one texture read per pixel.
//  2. DOT MOVES (scatter) — the dots themselves leave their grid positions.
//     A pixel then has to check neighbouring cells to see if a displaced dot
//     landed on it (here a 7×7 neighbourhood = 49 reads), so displacement is
//     capped at ~3 cells.
//  (+ erase, which changes dot *size* instead of position.)
//
// "Smudge" adds memory: the cursor paints its velocity into a small offscreen
// 2D canvas that fades each frame; the shader reads it as a displacement map.
// That's the cheap cousin of a real fluid sim (which would ping-pong
// framebuffers to advect the field) — and it's usually enough.
import { COVER_GLSL, photoFocus, photoUrl } from '../shared/photo';

export const name = 'Cursor lab — 1–8 switch style';

const MODES = [
  { key: 'push',    note: 'current one. samples toward the cursor → bulge' },
  { key: 'swirl',   note: 'rotates the lookup around the cursor (a twirl)' },
  { key: 'wake',    note: 'swirl that spins with your motion — stirs both sides' },
  { key: 'lens',    note: 'magnifier: zoom the lookup in, keep the dot size' },
  { key: 'pinch',   note: 'inverse push: image sucked toward the cursor' },
  { key: 'smudge',  note: 'drags the image; fades out (velocity trail texture)' },
  { key: 'scatter', note: 'dots physically move off their grid' },
  { key: 'erase',   note: 'dots shrink to paper under the cursor' },
] as const;

const frag = `
precision highp float;
uniform sampler2D uTex; uniform sampler2D uTrail;
uniform vec2 uRes; uniform vec2 uImg; uniform vec2 uFocus; uniform vec2 uMouse; uniform vec2 uVel;
uniform float uCell; uniform float uAmt; uniform float uRad; uniform float uStr; uniform float uMode;
uniform float uTint; uniform float uScale;
varying vec2 vUv;
${COVER_GLSL}

const float ANG = .26;  // 15° screen angle

float lum(vec2 px){ return dot(texture2D(uTex, cover(px / uRes)).rgb, vec3(.299,.587,.114)); }
vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }

// falloff around the cursor: 1 at the cursor → 0 at ~uRad, scaled by activity
float fall(vec2 p){ vec2 d = p - uMouse; return exp(-dot(d, d) / (uRad * uRad)) * uAmt; }

// Family 1: given a dot's centre, where in the photo should it read from?
vec2 warp(vec2 p, out float heat){
  vec2 d = p - uMouse; float r = length(d) + 1e-4; vec2 n = d / r;
  float f = fall(p); heat = f;
  if (uMode < .5)  return p - n * uStr * f;                       // push
  if (uMode < 1.5) return uMouse + rot(d, uStr * .03 * f);        // swirl
  if (uMode < 2.5) {                                              // wake
    // which side of the path is this point on? cross(vel, d) → spin direction
    float side = sign(uVel.x * d.y - uVel.y * d.x);
    float spd = clamp(length(uVel) / (8. * uScale), 0., 2.);
    return uMouse + rot(d, side * spd * uStr * .02 * f);
  }
  if (uMode < 3.5) return uMouse + d * (1. - .7 * f * clamp(uStr / 60., 0., 1.3)); // lens
  if (uMode < 4.5) return p + n * uStr * f;                       // pinch
  if (uMode < 5.5) {                                              // smudge
    vec2 t = texture2D(uTrail, p / uRes).rg * 2. - 1.;
    t = sign(t) * max(abs(t) - .04, 0.);   // dead zone: 8-bit fade never quite hits zero
    heat = clamp(length(t) * 3., 0., 1.);
    return p - t * uStr * 2.5 * uScale;
  }
  return p;                                                       // scatter / erase
}

float disc(vec2 g, vec2 c, float rad){ return 1. - smoothstep(rad - .9, rad + .9, length(g - c)); }

void main(){
  vec2 px = vUv * uRes;
  vec2 g = rot(px, ANG);                    // into grid space
  vec2 cell = floor(g / uCell) * uCell + uCell * .5;
  float a = 0., heat = 0.;

  if (uMode > 5.5 && uMode < 6.5) {
    // Family 2: scatter. Each neighbouring dot is displaced away from the
    // cursor (with a little twist); draw whichever lands on this pixel.
    for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) {
      vec2 c = cell + vec2(float(i), float(j)) * uCell;
      vec2 cpx = rot(c, -ANG);
      vec2 d = cpx - uMouse; float r = length(d) + 1e-4;
      float f = fall(cpx);
      vec2 off = rot(d / r, .6) * min(uStr * f, uCell * 3.);
      vec2 cg = rot(cpx + off, ANG);        // displaced centre, grid space
      float rad = (1. - lum(cpx)) * uCell * .62 * (1. - .35 * f);
      float k = disc(g, cg, rad);
      if (k > a) { a = k; heat = f; }
    }
  } else {
    vec2 cpx = rot(cell, -ANG);
    float h; vec2 s = warp(cpx, h); heat = h;
    float rad = (1. - lum(s)) * uCell * .62;
    if (uMode > 6.5) rad *= 1. - smoothstep(.15, .85, fall(cpx) * clamp(uStr / 40., 0., 1.)); // erase
    a = disc(g, cell, rad);
  }

  vec3 paper = vec3(.949,.941,.922), ink = vec3(.067), acc = vec3(1., .231, 0.);
  gl_FragColor = vec4(mix(paper, mix(ink, acc, heat * .9 * uTint), a), 1.);
}`;

const css = `
.cl { position: fixed; inset: 0; background: #f2f0eb; overflow: hidden; }
.cl canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.cl .panel { position: absolute; top: 16px; left: 16px; z-index: 2; width: 300px; padding: 14px 16px;
  background: #f2f0ebee; color: #111; font: 400 11.5px/1.45 'JetBrains Mono', monospace; border: 1px solid #1111; }
.cl .panel h2 { font: 700 11.5px 'JetBrains Mono', monospace; margin: 0 0 8px; letter-spacing: .06em; text-transform: uppercase; }
.cl .modes { list-style: none; margin: 0 0 12px; padding: 0; }
.cl .modes li { cursor: pointer; padding: 2px 0; opacity: .5; }
.cl .modes li b { display: inline-block; width: 1.6em; }
.cl .modes li.on { opacity: 1; color: #ff3b00; }
.cl .modes li small { display: none; color: #111; opacity: .7; padding-left: 1.6em; }
.cl .modes li.on small { display: block; }
.cl label { display: grid; grid-template-columns: 70px 1fr 34px; align-items: center; gap: 8px; margin: 3px 0; }
.cl input[type=range] { width: 100%; accent-color: #ff3b00; }
.cl .toggles { display: flex; gap: 14px; margin-top: 8px; }
.cl .toggles label { display: flex; gap: 6px; }
.cl .hide { position: absolute; top: 10px; right: 12px; cursor: pointer; opacity: .5; }
.cl .panel.min > :not(.hide):not(h2) { display: none; }
`;

export function mount(root: HTMLElement) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  root.innerHTML = `
  <div class="cl">
    <canvas></canvas>
    <div class="panel">
      <span class="hide">–</span>
      <h2>Cursor styles</h2>
      <ul class="modes">${MODES.map((m, i) => `<li data-i="${i}"><b>${i + 1}</b>${m.key}<small>${m.note}</small></li>`).join('')}</ul>
      <label>radius <input type="range" name="rad" min="30" max="300" value="80"><span></span></label>
      <label>strength <input type="range" name="str" min="0" max="160" value="10"><span></span></label>
      <label>dot size <input type="range" name="cell" min="4" max="24" value="5"><span></span></label>
      <label>lag <input type="range" name="lag" min="0" max="95" value="70"><span></span></label>
      <label>wobble <input type="range" name="wob" min="0" max="90" value="45"><span></span></label>
      <div class="toggles">
        <label><input type="checkbox" name="speed"> speed-driven</label>
        <label><input type="checkbox" name="tint" checked> orange</label>
      </div>
    </div>
  </div>`;
  const el = root.querySelector<HTMLElement>('.cl')!;
  const canvas = el.querySelector('canvas')!;
  const panel = el.querySelector<HTMLElement>('.panel')!;

  // ---- GL boilerplate (fullscreen triangle) --------------------------------
  const gl = canvas.getContext('webgl')!;
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 vUv; void main(){ vUv = p*.5+.5; gl_Position = vec4(p,0,1); }'], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(prog, n);

  const makeTex = (unit: number) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128]));
  };
  makeTex(0); makeTex(1);
  gl.uniform1i(U('uTex'), 0); gl.uniform1i(U('uTrail'), 1);

  const img = new Image(); img.src = photoUrl();
  img.onload = () => {
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.uniform2f(U('uImg'), img.naturalWidth, img.naturalHeight);
  };
  const [fx, fy] = photoFocus(); gl.uniform2f(U('uFocus'), fx, fy);

  let dpr = 1;
  const resize = () => {
    dpr = Math.min(devicePixelRatio, 1.75);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
    trail.width = 256; trail.height = Math.round(256 * innerHeight / innerWidth);
    tctx.fillStyle = 'rgb(128,128,128)'; tctx.fillRect(0, 0, trail.width, trail.height);
  };

  // ---- smudge trail: velocity painted into a fading low-res canvas ----------
  // R = x velocity, G = y velocity, 128 = still. Blurry + low-res on purpose.
  const trail = document.createElement('canvas');
  const tctx = trail.getContext('2d')!;
  resize(); addEventListener('resize', resize);

  // ---- controls ----------------------------------------------------------------
  const ctl = { mode: 3, rad: 80, str: 10, cell: 5, lag: 70, wob: 45, speed: false, tint: true };
  const modeEls = [...el.querySelectorAll<HTMLElement>('.modes li')];
  const setMode = (i: number) => { ctl.mode = i; modeEls.forEach((m, j) => m.classList.toggle('on', j === i)); };
  setMode(3); // lens — the pick, now in shared/cursor.ts
  modeEls.forEach((m) => m.addEventListener('click', () => setMode(Number(m.dataset.i))));
  el.querySelectorAll<HTMLInputElement>('input').forEach((inp) => {
    const out = inp.nextElementSibling as HTMLElement | null;
    const sync = () => {
      const k = inp.name as keyof typeof ctl;
      (ctl as Record<string, number | boolean>)[k] = inp.type === 'checkbox' ? inp.checked : Number(inp.value);
      if (out && inp.type === 'range') out.textContent = inp.value;
    };
    inp.addEventListener('input', sync); sync();
  });
  addEventListener('keydown', (e) => {
    const n = Number(e.key); if (n >= 1 && n <= MODES.length) setMode(n - 1);
    if (e.key === 'h') panel.classList.toggle('min');
  });
  el.querySelector('.hide')!.addEventListener('click', () => panel.classList.toggle('min'));

  // ---- pointer: raw → smoothed position, velocity, and a springy "activity" --
  const raw = { x: innerWidth / 2, y: innerHeight / 2 }, pos = { ...raw }, vel = { x: 0, y: 0 };
  let inside = false, amt = 0, amtV = 0;
  addEventListener('pointermove', (e) => { raw.x = e.clientX; raw.y = e.clientY; inside = !(e.target as HTMLElement).closest('.panel'); });
  document.addEventListener('pointerleave', () => { inside = false; });

  let last = performance.now();
  const loop = () => {
    const t = performance.now(); const dt = Math.min((t - last) / 16.67, 3); last = t;
    // lag = exponential smoothing; higher = floatier cursor
    const k = 1 - Math.pow(ctl.lag / 100, dt);
    const nx = pos.x + (raw.x - pos.x) * k, ny = pos.y + (raw.y - pos.y) * k;
    vel.x += ((nx - pos.x) / dt - vel.x) * .3; vel.y += ((ny - pos.y) / dt - vel.y) * .3;
    pos.x = nx; pos.y = ny;
    const speed = Math.hypot(vel.x, vel.y);

    // activity: a damped spring toward a target, so it overshoots ("wobble")
    // when you arrive or leave — that's what the old GSAP elastic tween did.
    const target = !inside ? 0 : ctl.speed ? Math.min(1, .1 + speed / 18) : 1;
    const stiff = .12, damp = 1 - ctl.wob / 100 * .9;
    amtV += ((target - amt) * stiff - amtV * damp * .5) * dt; amt += amtV * dt;

    // smudge trail: fade toward neutral grey, then stamp current velocity
    if (ctl.mode === 5) {
      tctx.globalAlpha = .045; tctx.fillStyle = 'rgb(128,128,128)'; tctx.fillRect(0, 0, trail.width, trail.height);
      if (inside && speed > .3) {
        const s = trail.width / innerWidth, cx = pos.x * s, cy = pos.y * s, r = ctl.rad * s * 1.1;
        const enc = (v: number) => Math.round(128 + Math.max(-1, Math.min(1, v / 12)) * 127);
        // y flipped: screen down = GL down = negative
        const c = `${enc(vel.x)},${enc(-vel.y)},128`;
        const grad = tctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, `rgba(${c},.9)`); grad.addColorStop(1, `rgba(${c},0)`);
        tctx.globalAlpha = 1; tctx.fillStyle = grad; tctx.beginPath(); tctx.arc(cx, cy, r, 0, Math.PI * 2); tctx.fill();
      }
      gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, trail);
    }

    gl.uniform2f(U('uRes'), canvas.width, canvas.height);
    gl.uniform2f(U('uMouse'), pos.x * dpr, (innerHeight - pos.y) * dpr);
    gl.uniform2f(U('uVel'), vel.x * dpr, -vel.y * dpr);
    gl.uniform1f(U('uCell'), ctl.cell * dpr); gl.uniform1f(U('uRad'), ctl.rad * dpr);
    gl.uniform1f(U('uStr'), ctl.str * dpr * (ctl.mode === 1 || ctl.mode === 2 || ctl.mode === 3 ? 1 / dpr : 1)); // angles/ratios aren't px
    gl.uniform1f(U('uMode'), ctl.mode);
    gl.uniform1f(U('uAmt'), amt); // may dip below 0 on the wobble — that's the bounce
    gl.uniform1f(U('uTint'), ctl.tint ? 1 : 0); gl.uniform1f(U('uScale'), dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(loop);
  };
  loop();
}
