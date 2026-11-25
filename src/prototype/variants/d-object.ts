// PROTOTYPE — Variant D "Object"
// Immersive but restrained: one noise-deformed 3D form in a warm dark void.
// Scroll (Lenis + ScrollTrigger) moves it through four chapters; cursor
// velocity agitates the surface. Optional hum is spatialised with a PannerNode
// so the sound tracks the object's on-screen position. Page Visibility API
// swaps the tab title when you leave.
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export const name = 'Object — scroll-driven 3D form + spatial audio';

const css = `
.obj { background: #141210; color: #ece7de; font-family: 'Fraunces', serif; }
.obj canvas { position: fixed; inset: 0; width: 100%; height: 100%; display: block; z-index: 0; }
.obj .chrome { position: fixed; inset: 0; z-index: 2; pointer-events: none; padding: clamp(16px, 2.5vw, 32px);
  display: flex; flex-direction: column; justify-content: space-between;
  font: 400 12px/1.4 'JetBrains Mono', monospace; text-transform: uppercase; letter-spacing: .08em; }
.obj .chrome .row { display: flex; justify-content: space-between; }
.obj .chrome button { all: unset; pointer-events: auto; cursor: pointer; }
.obj .chrome .prog { width: 120px; height: 1px; background: #ece7de33; position: relative; align-self: center; }
.obj .chrome .prog i { position: absolute; inset: 0; background: #ece7de; transform-origin: left; transform: scaleX(0); }
.obj .ch { position: relative; z-index: 1; height: 100vh; display: flex; align-items: center; padding: 0 8vw; }
.obj .ch.r { justify-content: flex-end; text-align: right; }
.obj .ch h2 { margin: 0; font-weight: 300; font-size: clamp(48px, 8.5vw, 150px); line-height: .9; letter-spacing: -.03em; }
.obj .ch h2 i { font-style: italic; color: #d9a77a; }
.obj .ch p { font: 300 clamp(15px, 1.2vw, 18px)/1.5 'Inter Tight', sans-serif; max-width: 34ch; opacity: .7; margin-top: 2em; }
.obj .ch a { color: inherit; }
.obj .ch .links { font: 400 13px 'JetBrains Mono', monospace; display: flex; gap: 2em; margin-top: 2em; }
`;

const vert = `
uniform float uTime; uniform float uAmp; uniform float uFreq; uniform float uAgit;
varying vec3 vN; varying vec3 vView; varying float vD;
// Simplex 3D noise — Ian McEwan, Ashima Arts. Copyright (C) 2011 Ashima Arts.
// MIT License. https://github.com/ashima/webgl-noise
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;} vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);} vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){ const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx); vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g;
  vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy); vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i); vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857; vec3 ns=n_*D.wyz-D.xzx; vec4 j=p-49.*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y); vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.)); vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3))); p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3))); }
float disp(vec3 p){ return snoise(p*uFreq + uTime*.25) * (uAmp + uAgit) + snoise(p*uFreq*3. - uTime*.4) * uAgit * .4; }
void main(){
  vec3 p = position + normal * disp(position);
  // finite-difference normal
  float e = .01; vec3 t = normalize(cross(normal, vec3(0.,1.,0.)+1e-3)); vec3 b = cross(normal, t);
  vec3 pt = position + t*e; pt += normal * disp(pt); vec3 pb = position + b*e; pb += normal * disp(pb);
  vec3 n = normalize(cross(pt - p, pb - p));
  vN = normalize(normalMatrix * n);
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vView = -mv.xyz; vD = disp(position);
  gl_Position = projectionMatrix * mv;
}`;

const frag = `
uniform vec3 uA; uniform vec3 uB; uniform float uTime;
varying vec3 vN; varying vec3 vView; varying float vD;
void main(){
  vec3 n = normalize(vN), v = normalize(vView);
  float fres = pow(1. - max(dot(n, v), 0.), 2.5);
  vec3 l = normalize(vec3(.6, .8, .5));
  float diff = max(dot(n, l), 0.);
  float spec = pow(max(dot(reflect(-l, n), v), 0.), 40.);
  // thin-film-ish iridescence driven by view angle + displacement
  vec3 irid = .5 + .5 * cos(6.2831 * (fres * .8 + vD * 1.5 + vec3(0., .33, .67)));
  vec3 base = mix(uA, uB, diff);
  vec3 col = base * (.25 + .75 * diff) + irid * fres * .55 + spec * .6;
  gl_FragColor = vec4(col, 1.);
}`;

export function mount(root: HTMLElement) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  root.innerHTML = `
  <div class="obj">
    <canvas></canvas>
    <div class="chrome">
      <div class="row"><span>Graham Wong</span><button class="snd">Sound: off</button></div>
      <div class="row"><span class="idx">01 / 04</span><span class="prog"><i></i></span></div>
    </div>
    <section class="ch"><div><h2>Graham<br><i>Wong</i></h2><p>Developer and designer. This page is mostly an excuse to play.</p></div></section>
    <section class="ch r"><div><h2>Beautiful<br><i>things</i></h2><p>Interfaces that feel like objects — weight, texture, response.</p></div></section>
    <section class="ch"><div><h2>Functional<br><i>things</i></h2><p>Systems that hold up. Shaders, sound, and the boring parts done properly.</p></div></section>
    <section class="ch r"><div><h2>The best<br>are <i>both</i></h2>
      <div class="links"><a href="#">GitHub</a><a href="#">LinkedIn</a><a href="#">Email</a></div></div></section>
  </div>`;

  // ---- three ------------------------------------------------------------------
  const canvas = root.querySelector('canvas')!;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x141210);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 100); camera.position.z = 6;
  const uniforms = {
    uTime: { value: 0 }, uAmp: { value: .25 }, uFreq: { value: .9 }, uAgit: { value: 0 },
    uA: { value: new THREE.Color('#2a2420') }, uB: { value: new THREE.Color('#d9a77a') },
  };
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 128),
    new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms }));
  mesh.scale.setScalar(.8); mesh.position.x = 1.3;
  scene.add(mesh);

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  };
  resize(); addEventListener('resize', resize);

  // ---- scroll choreography --------------------------------------------------
  const lenis = new Lenis({ lerp: .08 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);

  const tl = gsap.timeline({ scrollTrigger: { trigger: '.obj', start: 'top top', end: 'bottom bottom', scrub: 1.2,
    onUpdate: (s) => {
      (root.querySelector('.prog i') as HTMLElement).style.transform = `scaleX(${s.progress})`;
      root.querySelector('.idx')!.textContent = `0${Math.min(4, 1 + Math.floor(s.progress * 4))} / 04`;
    } } });
  tl.to(mesh.position, { x: 1.9 }, 0)
    .to(uniforms.uAmp, { value: .55 }, 0).to(uniforms.uFreq, { value: 1.6 }, 0)
    .to(mesh.position, { x: -1.6 }, 1).to(uniforms.uAmp, { value: .12 }, 1).to(uniforms.uFreq, { value: 3.2 }, 1)
    .to(uniforms.uB.value, { r: .55, g: .62, b: .7 }, 1)
    .to(mesh.position, { x: 0, z: 1.2 }, 2).to(uniforms.uAmp, { value: .4 }, 2).to(uniforms.uFreq, { value: .7 }, 2)
    .to(uniforms.uB.value, { r: .85, g: .65, b: .48 }, 2);
  gsap.utils.toArray<HTMLElement>('.obj .ch > div').forEach((el) =>
    gsap.from(el.children, { y: 60, opacity: 0, stagger: .1, duration: 1.2, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 75%' } }));

  // ---- cursor agitation -------------------------------------------------------
  let last = { x: 0, y: 0, t: performance.now() }; let vel = 0;
  const look = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => {
    const now = performance.now(); const dt = Math.max(now - last.t, 1);
    vel = Math.min(vel + Math.hypot(e.clientX - last.x, e.clientY - last.y) / dt * .04, .6);
    last = { x: e.clientX, y: e.clientY, t: now };
    look.x = (e.clientX / innerWidth - .5); look.y = (e.clientY / innerHeight - .5);
  });

  // ---- spatial audio -----------------------------------------------------------
  let audio: { ctx: AudioContext; panner: PannerNode; gain: GainNode; osc: OscillatorNode[] } | null = null;
  const sndBtn = root.querySelector<HTMLButtonElement>('.snd')!;
  sndBtn.addEventListener('click', () => {
    if (!audio) {
      const ctx = new AudioContext();
      const panner = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 2 });
      const gain = ctx.createGain(); gain.gain.value = 0;
      const lp = ctx.createBiquadFilter(); lp.frequency.value = 700;
      const osc = [65.4, 98, 130.8, 196.2].map((f, i) => {
        const o = ctx.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = i * 3;
        const g = ctx.createGain(); g.gain.value = .12 / (i + 1); o.connect(g).connect(lp); o.start(); return o;
      });
      lp.connect(gain).connect(panner).connect(ctx.destination);
      audio = { ctx, panner, gain, osc };
    }
    const on = sndBtn.textContent === 'Sound: off';
    audio.gain.gain.setTargetAtTime(on ? .7 : 0, audio.ctx.currentTime, .4);
    sndBtn.textContent = on ? 'Sound: on — use headphones' : 'Sound: off';
  });

  // ---- page visibility -------------------------------------------------------
  const title = document.title;
  document.addEventListener('visibilitychange', () => { document.title = document.hidden ? '↩ come back' : title; });

  // ---- loop -------------------------------------------------------------------
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime();
    vel *= .94;
    uniforms.uTime.value = t;
    uniforms.uAgit.value += (vel - uniforms.uAgit.value) * .1;
    mesh.rotation.y += .002 + vel * .02;
    mesh.rotation.x += (look.y * .5 - mesh.rotation.x) * .03;
    camera.position.x += (look.x * .6 - camera.position.x) * .04;
    camera.lookAt(0, 0, 0);
    if (audio) {
      const { ctx, panner, osc } = audio;
      panner.positionX.setTargetAtTime(mesh.position.x * 2, ctx.currentTime, .1);
      panner.positionZ.setTargetAtTime(-2 + mesh.position.z, ctx.currentTime, .1);
      osc.forEach((o, i) => o.detune.setTargetAtTime(i * 3 + uniforms.uAgit.value * 120 * (i % 2 ? 1 : -1), ctx.currentTime, .05));
    }
    renderer.render(scene, camera);
  });
}
