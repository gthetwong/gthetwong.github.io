// PROTOTYPE — shared halftone renderer (the "keeper" from round 1).
//
// Mental model: split the screen into a rotated grid; in each cell, read how
// dark the source is there and draw a dot sized by that darkness. That's how
// print halftone works. Extras: the cursor is a small lens (shared/cursor.ts),
// `push` shoves dots away from params.mouse (used for one-off jolts), "ripples" travel
// outward as rings, and an optional second ink layer at another angle (offset
// slightly) fakes risograph misregistration.
// `process: true` = full-colour CMYK, like a magazine: the photo is split into
// cyan / magenta / yellow / black, each printed as its own dot screen at its own
// angle (15° / 75° / 0° / 45° — spread apart so the grids don't beat into
// moiré), and the four are multiplied onto the paper like overprinted ink.
// Needs a colour source; a B&W photo only ever lands on the black plate.
// `sketch: true` = pen-and-ink drawing instead of dots: contour lines from edge
// detection (Sobel) + cross-hatching for tone, one ink. Overrides process/dual.
// `fill: true` (+ setFill(canvas) from shared/regions.ts) adds colour: flat
// areas of the photo's averaged colour, outlined in ink, hatched on top.
//
// Source can be an <img>, a <video> (webcam) or a <canvas> (live-drawn text).

import { COVER_GLSL, photoFocus } from './photo';
import { createCursor, LENS_GLSL } from './cursor';

export type Source = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;
type RGB = [number, number, number];

export interface Params {
  cell: number;        // dot spacing, CSS px
  angle: number;       // screen angle, radians
  push: number;        // radial push strength, CSS px (one-off jolts; the cursor itself is a lens)
  mouse: [number, number]; // push origin, client coords (CSS px)
  level: number;       // 0..1 audio level → dots swell
  time: number;        // seconds
  paper: RGB; ink: RGB; accent: RGB;
  invert: boolean;     // dots represent LIGHT areas (for dark paper)
  mirror: boolean;     // flip source horizontally (webcam)
  dual: number;        // 0..1 second ink layer strength
  ink2: RGB; angle2: number; offset2: [number, number]; // CSS px
  focus: [number, number]; // crop focal point, 0..1 from top-left (see photo.ts)
  sketch: boolean;
  fill: boolean;
  draw: number;
  vecInk: boolean;     // sketch only: ink is drawn elsewhere (SVG, vectorize.ts) → shader paints washes only        // sketch only: 0..1 draw-in progress (1 = finished drawing)       // sketch only: flat averaged-colour areas under the ink (needs setFill)     // pen-and-ink mode (contours + hatching) instead of dots
  lens: boolean;       // cursor magnifier (+ accent tint near it) on/off
  tooth: number;       // 0..1 paper tooth: ink spreads unevenly → ragged dot edges
  process: boolean;    // CMYK four-colour mode (ink / ink2 / dual ignored)
  rippleHeat: number;  // how much a ripple tints dots with the accent colour
  ripplePush: number;  // how far a ripple shoves dots, CSS px
}

export const MAX_RIPPLES = 12;

const frag = `
precision highp float;
uniform sampler2D uTex; uniform vec2 uRes; uniform vec2 uImg; uniform vec2 uMouse; uniform vec2 uOff2; uniform vec2 uFocus;
uniform float uCell; uniform float uAngle; uniform float uAngle2; uniform float uPush; uniform float uScale;
uniform float uTime; uniform float uLevel; uniform float uDual; uniform float uMirror; uniform float uInvert;
uniform float uRipHeat; uniform float uRipPush; uniform float uProcess; uniform float uTooth; uniform float uSketch; uniform float uDraw; uniform float uVecInk; uniform float uFillOn; uniform sampler2D uFill;
uniform vec3 uPaper; uniform vec3 uInk; uniform vec3 uInk2; uniform vec3 uAcc;
uniform vec3 uRip[${MAX_RIPPLES}];
varying vec2 vUv;

${COVER_GLSL}
${LENS_GLSL}


// Value noise (smooth random field) for paper tooth. Set once per pixel in
// main(); every plate shares it, because it's the same paper under each ink.
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float gTooth = 0.;

vec3 rgbAt(vec2 px){
  vec2 uv = px / uRes; if (uMirror > .5) uv.x = 1. - uv.x;
  return texture2D(uTex, cover(uv)).rgb;
}

// How much ink a plate wants at px, 0..1.
//  ch < 0: single-ink mode — darkness (or lightness, if inverted)
//  ch 0..3: CMYK separation, "full grey replacement": black takes all the
//  shared darkness, C/M/Y only carry the colour left over. Keeps neutrals clean.
//  The textbook formula divides the leftovers by (1 - k) to rescale them; in
//  shadows that's dividing by ~0, which blows JPEG noise up into colour blotches.
//  Skipping the rescale keeps shadows clean at the cost of slightly duller darks.
float inkAt(vec2 px, float ch){
  vec3 c = rgbAt(px);
  if (ch < 0.) { float l = dot(c, vec3(.299,.587,.114)); return uInvert > .5 ? l : 1. - l; }
  float k = 1. - max(c.r, max(c.g, c.b));
  if (ch > 2.5) return k;
  vec3 cmy = 1. - c - k;
  return ch < .5 ? cmy.x : ch < 1.5 ? cmy.y : cmy.z;
}

// one ink layer: returns dot coverage 0..1, writes "heat" (cursor/ripple energy)
float layer(vec2 px, float ang, vec2 off, float ch, out float heat){
  mat2 R = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  mat2 Ri = mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
  vec2 g = R * (px + off);
  vec2 cell = floor(g / uCell) * uCell + uCell * .5;
  vec2 cpx = Ri * cell - off;               // cell centre back in screen px

  vec2 toM = cpx - uMouse; float dm = length(toM);
  float s2 = uScale * uScale;
  vec2 push = normalize(toM + 1e-4) * uPush * exp(-dm * dm / (18000. * s2));
  heat = exp(-dm * dm / (9000. * s2)) * step(1., uPush);
  float lh; vec2 src = lens(cpx, lh); heat = max(heat, lh);

  float boost = 0.;
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec3 r = uRip[i]; float age = uTime - r.z;
    if (age < 0. || age > 2.5) continue;
    vec2 d = cpx - r.xy; float dist = length(d);
    float w = exp(-pow((dist - age * 900. * uScale) / (36. * uScale), 2.)) * (1. - age / 2.5);
    push += normalize(d + 1e-4) * w * uRipPush * uScale;
    boost += w;
  }
  heat = clamp(heat + boost * uRipHeat, 0., 1.);

  float amt = inkAt(src - push, ch);
  // process: radius ∝ sqrt(coverage), so dot AREA matches the ink amount (colour
  // balance depends on it); r ≈ .7·cell is where neighbouring dots meet.
  float rad = (ch < 0. ? amt * .62 : sqrt(amt) * .7) * uCell * (1. + uLevel * .5 + boost * .35);
  // tooth: wobble the dot's edge by the paper noise (only matters near the edge)
  rad += gTooth * uCell * .18;
  return 1. - smoothstep(rad - .9, rad + .9, length(g - cell));
}

// ---- sketch mode ---------------------------------------------------------
vec3 fillAt(vec2 px){ return texture2D(uFill, cover(px / uRes)).rgb; }
// How much ink the photo wants at px (0 paper … 1 solid), via the lens.
float darkAt(vec2 px){ float h; return inkAt(lens(px, h), -1.); }

// One family of parallel hatch lines at angle ang, sp apart, w thick.
// Each line wobbles a little along its length (noise keyed to the line's index)
// so it reads as drawn by hand rather than ruled.
float hatch(vec2 px, float ang, float sp, float w){
  vec2 r = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * px;
  float line = floor(r.y / sp);
  float wob = (vnoise(vec2(r.x / (60. * uScale), line * 7.3)) - .5) * sp * .45;
  float d = abs(fract((r.y + wob) / sp) - .5) * sp;      // distance to the line's centre
  return 1. - smoothstep(w * .5 - .5, w * .5 + .5, d);
}

vec3 sketch(vec2 px){
  if (uVecInk > .5) { // the lines live in an SVG on top; just the (blooming) wash
    if (uFillOn < .5) return uPaper;
    vec3 f = fillAt(px), q = floor(f * 255. + .5);
    float tA = .25 + .35 * hash(q.rg + q.b * .37);
    vec2 rp = mat2(.8, -.6, .6, .8) * px;
    float soak = (vnoise(rp / (16. * uScale)) * .6 + vnoise(mat2(.8, .6, -.6, .8) * px / (5.3 * uScale)) * .4 - .5) * .16;
    return mix(uPaper, f, .62 * smoothstep(0., .12, uDraw - tA - soak));
  }
  // contours: Sobel operator = brightness gradient from the 8 neighbours.
  // Sampled 2px apart so hair/fabric noise doesn't turn into scribble.
  float s = 1.4 * uScale;
  float tl = darkAt(px + vec2(-s, s)), t = darkAt(px + vec2(0., s)), tr = darkAt(px + vec2(s, s));
  float l  = darkAt(px + vec2(-s, 0.)),                               r  = darkAt(px + vec2(s, 0.));
  float bl = darkAt(px + vec2(-s, -s)), b = darkAt(px + vec2(0., -s)), br = darkAt(px + vec2(s, -s));
  float gx = (tr + 2. * r + br) - (tl + 2. * l + bl);
  float gy = (tl + 2. * t + tr) - (bl + 2. * b + br);
  float edge = smoothstep(.45, 1.1, length(vec2(gx, gy)));

  // ---- draw-in (uDraw 0→1): built up the way it'd be painted, not wiped ----
  //  0 → .5   linework grows in organic patches (a noise field = "when the pen
  //           gets here"; big blobs + smaller wiggle, so it spreads unevenly)
  //  .25→ .75 colour areas bloom one by one (each area's own random moment,
  //           soaking in from a ragged edge, like a wash taking to paper)
  //  .55→ 1   hatching, light layers first, building the shadows up
  // At uDraw = 1 every term is fully on, so the static image is unchanged.
  float grow = vnoise(px / (90. * uScale)) * .65 + vnoise(px / (18. * uScale)) * .35;
  float lineOn = smoothstep(grow - .03, grow + .03, uDraw * 2.1 - .05);
  float hOn = (grow - .5) * .1; // hatch bands also creep in unevenly

  // tone: each darker band adds another hatch direction (like a drafter would)
  // (levels first: push light tones to paper so highlights stay unhatched)
  float tone = smoothstep(.2, .95, darkAt(px));
  float sp = uCell * 1.7, w = .9 * uScale;
  float hch = hatch(px, .785, sp, w) * smoothstep(.3, .38, tone)           // 45°
    * smoothstep(0., .08, uDraw - .55 - hOn);
  hch = max(hch, hatch(px, -.785, sp, w) * smoothstep(.55, .62, tone)      // 135°
    * smoothstep(0., .08, uDraw - .65 - hOn));
  hch = max(hch, hatch(px, 0., sp, w) * smoothstep(.75, .8, tone)          // horizontal
    * smoothstep(0., .08, uDraw - .75 - hOn));
  hch = max(hch, hatch(px, .785, sp * .5, w) * smoothstep(.9, .95, tone)   // dense, for near-black
    * smoothstep(0., .08, uDraw - .85 - hOn));
  edge *= lineOn;

  float ink = max(edge, hch * .85);
  ink = clamp(ink * (1. + gTooth * .6), 0., 1.); // uneven pressure / paper tooth
  if (uFillOn < .5) return mix(uPaper, uInk, ink);

  // colour areas: the fill texture is already flat per area (see regions.ts),
  // so an area's outline is simply wherever the fill colour changes. Compare
  // the 4 neighbours ~1px away; any difference = a boundary → ink line.
  vec2 o = vec2(1.1 * uScale, 0.);
  vec3 f = fillAt(px);
  float dif = max(max(length(fillAt(px + o.xy) - fillAt(px - o.xy)), length(fillAt(px + o.yx) - fillAt(px - o.yx))), 0.);
  float outline = smoothstep(.05, .14, dif) * lineOn;
  // each area's bloom moment: a hash of its (flat) colour = a stable random
  // number per area, no extra data needed
  // (round, don't floor: 128/255 can come back as 127.9999 on some texels)
  vec3 q = floor(f * 255. + .5);
  float tA = .25 + .35 * hash(q.rg + q.b * .37);
  // ragged wet edge. Value noise has a square grid that shows when you
  // threshold it, so: two scales, each on a rotated grid, to break the squares
  vec2 rp = mat2(.8, -.6, .6, .8) * px;
  float soak = (vnoise(rp / (16. * uScale)) * .6 + vnoise(mat2(.8, .6, -.6, .8) * px / (5.3 * uScale)) * .4 - .5) * .16;
  float washOn = smoothstep(0., .12, uDraw - tA - soak);
  // the wash already carries the value, so the hatching only needs to add
  // texture: lighter, and contours softened so the outlines lead
  float lines = max(outline * .9, max(edge, hch)); // photo contours keep the features
  lines = clamp(lines * (1. + gTooth * .6), 0., 1.);
  vec3 wash = mix(uPaper, f, .62 * washOn); // watercolour-ish: the paper lifts every area a little
  return mix(wash, uInk, lines);
}

void main(){
  vec2 px = vUv * uRes;
  // two octaves: fibre-scale (~1.5px) + clump-scale (~5px), centred on 0
  gTooth = ((vnoise(px / (1.5 * uScale)) * .6 + vnoise(px / (5. * uScale)) * .4) - .5) * 2. * uTooth;
  vec3 paper = uPaper, ink = uInk, acc = uAcc; float dual = uDual;

  float hA, hB;
  if (uSketch > .5) { gl_FragColor = vec4(sketch(px), 1.); return; }
  if (uProcess > .5) {
    // process inks (approx. ISO coated), multiplied: each absorbs its own light
    float c = layer(px, .2618, vec2(0.), 0., hA);   // 15°
    float m = layer(px, 1.309, vec2(0.), 1., hB);   // 75°
    float y = layer(px, 0.,    vec2(0.), 2., hB);   // 0° (yellow: least visible, worst angle)
    float k = layer(px, .7854, vec2(0.), 3., hB);   // 45° (black: most visible, best angle)
    vec3 col = paper;
    col *= mix(vec3(1.), vec3(0., .63, .91), c);
    col *= mix(vec3(1.), vec3(.89, 0., .5), m);
    col *= mix(vec3(1.), vec3(1., .93, 0.), y);
    col *= mix(vec3(1.), vec3(.14, .12, .13), k);
    gl_FragColor = vec4(col, 1.); return;
  }
  float a = layer(px, uAngle, vec2(0.), -1., hA);
  vec3 col = mix(paper, mix(ink, acc, hA * .9), a);
  if (dual > 0.) {
    float b = layer(px, uAngle2, uOff2, -1., hB);
    col *= mix(vec3(1.), uInk2, b * dual);      // multiply, like overprinting ink
  }
  gl_FragColor = vec4(col, 1.);
}`;

const hex = (h: string): RGB => {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
};
export { hex };

export function createHalftone(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl')!;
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
  const locs = new Map<string, WebGLUniformLocation | null>();
  const u = (n: string) => { if (!locs.has(n)) locs.set(n, gl.getUniformLocation(prog, n)); return locs.get(n)!; };

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255]));

  // second texture (unit 1): the colour-areas fill for sketch mode. Units let
  // a shader read several textures at once; the photo stays on unit 0, so the
  // upload code (which always works on unit 0) doesn't need to change.
  const fillTex = gl.createTexture(); let hasFill = false;
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fillTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255]));
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(u('uTex'), 0); gl.uniform1i(u('uFill'), 1);
  const setFill = (c: HTMLCanvasElement | null) => {
    hasFill = !!c; if (!c) return;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fillTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c);
    gl.activeTexture(gl.TEXTURE0);
  };

  let source: Source | null = null;
  let live = false; // re-upload every frame (video / live canvas)
  const size = (s: Source): [number, number] =>
    s instanceof HTMLVideoElement ? [s.videoWidth, s.videoHeight]
      : s instanceof HTMLImageElement ? [s.naturalWidth, s.naturalHeight] : [s.width, s.height];
  const upload = () => {
    if (!source) return;
    if (source instanceof HTMLVideoElement && source.readyState < 2) return;
    const [w, h] = size(source); if (!w || !h) return;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    gl.uniform2f(u('uImg'), w, h);
  };

  const resize = () => {
    const r = canvas.getBoundingClientRect(); const dpr = Math.min(devicePixelRatio, 1.75);
    canvas.width = Math.max(1, r.width * dpr); canvas.height = Math.max(1, r.height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize(); addEventListener('resize', resize);

  // client (CSS) coords → canvas device px, y flipped (GL origin is bottom-left)
  const toPx = (cx: number, cy: number): [number, number] => {
    const r = canvas.getBoundingClientRect(); const s = canvas.width / r.width;
    return [(cx - r.left) * s, (r.height - (cy - r.top)) * s];
  };

  const ripples = new Float32Array(MAX_RIPPLES * 3).fill(-999);
  let ripIdx = 0;
  const ripple = (clientX: number, clientY: number, time: number) => {
    const [x, y] = toPx(clientX, clientY);
    ripples.set([x, y, time], ripIdx * 3); ripIdx = (ripIdx + 1) % MAX_RIPPLES;
  };

  const p: Params = {
    cell: 5, angle: .26, push: 0, mouse: [-9999, -9999], level: 0, time: 0,
    paper: hex('#f2f0eb'), ink: hex('#111111'), accent: hex('#ff3b00'),
    invert: false, mirror: false, dual: 0, ink2: hex('#0078bf'), angle2: 1.31, offset2: [0, 0],
    process: false, tooth: 0, lens: true, sketch: false, fill: false, draw: 1, vecInk: false, rippleHeat: .45, ripplePush: 18, focus: photoFocus(),
  };

  // cursor lens: follows the pointer over this canvas (lag + springy in/out)
  const cursor = createCursor(); cursor.attach(canvas);

  const render = () => {
    if (live) upload();
    cursor.update();
    const s = canvas.width / canvas.clientWidth;
    const [mx, my] = toPx(p.mouse[0], p.mouse[1]);
    gl.uniform2f(u('uRes'), canvas.width, canvas.height);
    gl.uniform2f(u('uMouse'), mx, my);
    const [lx, ly] = toPx(cursor.x, cursor.y);
    gl.uniform2f(u('uLensPos'), lx, ly); gl.uniform1f(u('uLensAmt'), p.lens ? cursor.amt : 0);
    gl.uniform1f(u('uLensRad'), cursor.radius * s); gl.uniform1f(u('uLensStr'), cursor.strength);
    gl.uniform2f(u('uOff2'), p.offset2[0] * s, p.offset2[1] * s);
    gl.uniform1f(u('uCell'), p.cell * s); gl.uniform1f(u('uPush'), p.push * s); gl.uniform1f(u('uScale'), s);
    gl.uniform1f(u('uAngle'), p.angle); gl.uniform1f(u('uAngle2'), p.angle2);
    gl.uniform1f(u('uTime'), p.time); gl.uniform1f(u('uLevel'), p.level); gl.uniform1f(u('uDual'), p.dual);
    gl.uniform1f(u('uProcess'), p.process ? 1 : 0); gl.uniform1f(u('uTooth'), p.tooth);
    gl.uniform1f(u('uSketch'), p.sketch ? 1 : 0); gl.uniform1f(u('uDraw'), p.draw); gl.uniform1f(u('uVecInk'), p.vecInk ? 1 : 0); gl.uniform1f(u('uFillOn'), p.fill && hasFill ? 1 : 0);
    gl.uniform1f(u('uMirror'), p.mirror ? 1 : 0); gl.uniform1f(u('uInvert'), p.invert ? 1 : 0);
    gl.uniform3fv(u('uPaper'), p.paper); gl.uniform3fv(u('uInk'), p.ink);
    gl.uniform3fv(u('uInk2'), p.ink2); gl.uniform3fv(u('uAcc'), p.accent);
    gl.uniform2f(u('uFocus'), p.focus[0], p.focus[1]);

    gl.uniform1f(u('uRipHeat'), p.rippleHeat); gl.uniform1f(u('uRipPush'), p.ripplePush);
    gl.uniform3fv(u('uRip[0]'), ripples);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    params: p, cursor,
    setSource(s: Source, isLive = false) {
      source = s; live = isLive;
      if (s instanceof HTMLImageElement && !s.complete) s.addEventListener('load', upload, { once: true });
      else upload();
    },
    refresh: upload, // call after redrawing a non-live canvas source
    setFill,         // colour-areas canvas for sketch + fill (shared/regions.ts)
    ripple, render, resize,
  };
}
