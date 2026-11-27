// PROTOTYPE — Variant J "Plate"
// The photo is never cropped: it's shown whole, like a print on a gallery wall
// or a plate in a book. Trick: size the canvas to the photo's own aspect ratio
// (CSS aspect-ratio, from naturalWidth/Height), so the shader's "cover" fit
// has nothing to crop. Works for any ?photo=, tall or wide.
// Home-page candidate: quiet on purpose — no typing/audio here (that's saved
// for a projects section). Copy is DRAFT placeholder.
import gsap from 'gsap';
import { createHalftone } from '../shared/halftone';
import { photoName, photoUrl } from '../shared/photo';

export const name = 'Plate — the whole photo, uncropped';

const css = `
.jp { --pad: clamp(16px, 2.5vw, 36px); --ar: .5635; min-height: 100svh; background: #f2f0eb; color: #111;
  font-family: 'Inter Tight', sans-serif; display: grid; grid-template-columns: auto 1fr;
  gap: clamp(24px, 5vw, 96px); padding: var(--pad); box-sizing: border-box; }
/* the print: as tall as the viewport allows, never wider than ~58vw; height follows the ratio */
.jp figure { margin: 0; align-self: start; display: flex; flex-direction: column; gap: 10px;
  width: min(58vw, calc((100svh - var(--pad) * 2 - 28px) * var(--ar))); }
.jp .print { aspect-ratio: var(--ar); width: 100%; position: relative; }
.jp canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.jp figcaption { display: flex; justify-content: space-between; font: 400 11px 'JetBrains Mono', monospace;
  letter-spacing: .04em; color: #111a; }
.jp .text { display: flex; flex-direction: column; justify-content: space-between; min-height: calc(100svh - var(--pad) * 2);
  padding-bottom: 56px; box-sizing: border-box; }
.jp .top { display: flex; justify-content: space-between; font: 400 12px 'JetBrains Mono', monospace; letter-spacing: .04em; }
.jp .top .snd { color: #111a; }
.jp h1 { font-weight: 800; font-size: clamp(56px, 8.4vw, 150px); line-height: .86; letter-spacing: -.055em; margin: 0; }
.jp h1 .w { display: block; overflow: hidden; padding-bottom: .12em; margin-bottom: -.12em; } /* room for the g's descender inside the reveal mask */
.jp h1 .w span { display: inline-block; }
.jp .intro { max-width: 30ch; font-weight: 300; font-size: clamp(18px, 1.55vw, 24px); line-height: 1.3; margin: 28px 0 0; }
.jp .list { list-style: none; padding: 0; margin: 0; font: 400 13px 'JetBrains Mono', monospace; border-top: 1px solid #111; }
.jp .list li { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #1113; }
.jp .list li span:last-child { color: #111a; }
.jp .hint { font: 400 11px 'JetBrains Mono', monospace; color: #111a; margin-top: 14px; }
@media (max-width: 800px) {
  .jp { grid-template-columns: 1fr; }
  .jp figure { width: 100%; }
  .jp .text { min-height: 0; gap: 40px; }
}
`;

export function mount(root: HTMLElement) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  root.innerHTML = `
  <div class="jp">
    <figure>
      <div class="print"><canvas></canvas></div>
      <figcaption><span>Pl. 1 — ${photoName()}</span><span class="dims"></span></figcaption>
    </figure>
    <div class="text">
      <div class="top"><span>Graham Wong</span><span>Projects</span></div>
      <div>
        <h1><span class="w"><span>Graham</span></span><span class="w"><span>Wong</span></span></h1>
        <p class="intro">I lead engineering teams and draw a lot of boxes with arrows. This is where I make things that aren't boxes.</p>
      </div>
      <div>
        <ul class="list">
          <li><span>Sound field</span><span>2026</span></li>
          <li><span>Playable name</span><span>2026</span></li>
          <li><span>Halftone mirror</span><span>soon</span></li>
        </ul>
        <div class="hint">not currently looking · happy to talk shop</div>
      </div>
    </div>
  </div>`;

  const el = root.querySelector<HTMLElement>('.jp')!;
  const canvas = el.querySelector('canvas')!;

  const ht = createHalftone(canvas); // cursor lens by default
  // finer screen than elsewhere: the print is small, so 5px dots read as pixelated
  ht.params.cell = 3.5;
  const img = new Image(); img.src = photoUrl();
  img.onload = () => {
    // the whole point: canvas ratio = photo ratio → cover() crops nothing
    el.style.setProperty('--ar', String(img.naturalWidth / img.naturalHeight));
    el.querySelector('.dims')!.textContent = `${img.naturalWidth} × ${img.naturalHeight}`;
    requestAnimationFrame(() => { ht.resize(); ht.setSource(img); });
  };
  new ResizeObserver(() => ht.resize()).observe(canvas);

  gsap.from(ht.params, { cell: 30, duration: 2.4, ease: 'expo.out' });
  gsap.from('.jp h1 .w span', { yPercent: 105, duration: 1.3, ease: 'expo.out', stagger: .08, delay: .2 });
  gsap.from('.jp .intro, .jp .list li, .jp .hint', { opacity: 0, y: 14, duration: .9, stagger: .06, delay: .7 });

  const t0 = performance.now();
  const loop = () => {
    ht.params.time = (performance.now() - t0) / 1000;
    ht.render();
    requestAnimationFrame(loop);
  };
  loop();
}
