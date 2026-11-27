// PROTOTYPE — Variant F "Press"
// A two-colour risograph broadsheet. The portrait is printed in two inks
// (fluoro pink + blue) at different screen angles, slightly misregistered —
// the misregistration breathes with the sound. Typing *sets the headline*
// like a typesetter (each key: a clack + a note); Enter sends it to press
// (rumble, inks snap into register). Copy is DRAFT placeholder.
import gsap from 'gsap';
import { createHalftone, hex } from '../shared/halftone';
import { createSynth, degreeToHz, letterDegree } from '../shared/synth';
import { photoUrl } from '../shared/photo';

export const name = 'Press — riso broadsheet, type sets the headline';

const PINK = '#ff48b0', BLUE = '#0078bf', PAPER = '#f3eee3', YELLOW = '#ffe800';

const css = `
.pr { --pink: ${PINK}; --blue: ${BLUE}; --paper: ${PAPER}; --mx: 3px; --my: 2px;
  min-height: 100vh; background: var(--paper); color: var(--blue); font-family: 'Inter Tight', sans-serif;
  padding: 0 clamp(16px, 2.5vw, 32px) 48px; }
.pr .mast { display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; padding: 18px 0 10px;
  border-bottom: 3px double var(--blue); font-size: 12px; text-transform: uppercase; letter-spacing: .08em; }
.pr .mast .t { font: italic 400 clamp(34px, 5vw, 72px)/1 'Bodoni Moda', serif; text-transform: none; letter-spacing: -.01em; }
.pr .mast > :last-child { text-align: right; }
.pr .sub { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--blue);
  font-size: 11px; text-transform: uppercase; letter-spacing: .1em; }

.pr .lead { position: relative; padding: 2vh 0 1vh; border-bottom: 1px solid var(--blue); min-height: 30vh; }
.pr .hl { position: relative; margin: 0; font: 400 clamp(60px, 12vw, 220px)/.86 'Anton', sans-serif;
  text-transform: uppercase; letter-spacing: -.005em; color: var(--blue); word-break: break-word; }
/* misregistered second ink: a pink copy of the headline, multiplied, nudged */
.pr .hl::before { content: attr(data-t); position: absolute; inset: 0; color: var(--pink); mix-blend-mode: multiply;
  transform: translate(var(--mx), var(--my)); pointer-events: none; }
.pr .hl .wd { white-space: nowrap; }
.pr .hl .ch { display: inline-block; }
.pr .hl .caret { display: inline-block; width: .06em; height: .8em; background: var(--pink); margin-left: .04em;
  vertical-align: -.02em; animation: prBlink 1s steps(1) infinite; }
@keyframes prBlink { 50% { opacity: 0; } }
.pr .dek { display: flex; justify-content: space-between; gap: 2em; margin: 1.2vh 0 0; font-size: 13px; }
.pr .dek kbd { font: 500 11px 'JetBrains Mono', monospace; border: 1px solid currentColor; padding: 1px 5px; border-radius: 3px; }

.pr .body { display: grid; grid-template-columns: 7fr 5fr; gap: 0; }
.pr figure { margin: 0; padding: 16px 16px 16px 0; border-right: 1px solid var(--blue); }
.pr figure canvas { width: 100%; height: 72vh; display: block; }
.pr figcaption { font-size: 12px; margin-top: 8px; font-style: italic; }
.pr .briefs { padding: 16px 0 0 16px; display: grid; align-content: start; }
.pr article { padding: 0 0 16px; margin-bottom: 16px; border-bottom: 1px solid var(--blue); }
.pr article h3 { margin: 0 0 6px; font: 400 clamp(24px, 2.4vw, 38px)/.95 'Anton', sans-serif; text-transform: uppercase; }
.pr article p { margin: 0; font-size: 15px; line-height: 1.45; color: #1d2a44; columns: 2; column-gap: 16px; }
.pr article p::first-letter { font: 400 3.1em/.8 'Bodoni Moda', serif; float: left; margin: 4px 6px 0 0; color: var(--pink); }
.pr .stamp { justify-self: start; margin-top: 8px; padding: 6px 10px; border: 2px solid var(--pink); color: var(--pink);
  font: 700 12px 'JetBrains Mono', monospace; text-transform: uppercase; transform: rotate(-4deg); }
@media (max-width: 860px) { .pr .body { grid-template-columns: 1fr; } .pr figure { border-right: 0; padding-right: 0; } .pr .briefs { padding-left: 0; } }
`;

export function mount(root: HTMLElement) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const DEFAULT = 'Small experiments, mostly useless';

  root.innerHTML = `
  <div class="pr">
    <div class="mast"><span>No. 001 · Irregular edition</span><span class="t">The Graham Wong</span><span>${today}</span></div>
    <div class="sub"><span>Price: free</span><span>Printed in two inks, slightly off</span><span class="snd">Sound: press any key</span></div>
    <div class="lead">
      <h1 class="hl" data-t="${DEFAULT}"></h1>
      <p class="dek"><span>Type to set your own headline. <kbd>enter</kbd> sends it to press. <kbd>esc</kbd> to start over.</span>
        <span>Late edition: <b class="ed">0</b> printed</span></p>
    </div>
    <div class="body">
      <figure><canvas></canvas><figcaption>Fig. 1 — The author, caffeinated. Move your cursor to smudge the ink.</figcaption></figure>
      <div class="briefs">
        <article><h3>Local engineer draws boxes, arrows</h3>
          <p>Sources confirm the boxes are mostly rectangles. The arrows, when pressed for comment, pointed elsewhere. Work continues on a diagram explaining the other diagrams.</p></article>
        <article><h3>Sound field now listening</h3>
          <p>A topographic map that hums when you look at it. Residents report the filter opens if you move right. Officials recommend headphones and moving slowly.</p></article>
        <article><h3>Halftone mirror: coming soon</h3>
          <p>Will require your camera. Nothing leaves the browser, the author insists, adding that your face would look excellent in two inks.</p></article>
        <span class="stamp">Not currently looking · happy to talk shop</span>
      </div>
    </div>
  </div>`;

  const el = root.querySelector<HTMLElement>('.pr')!;
  const hl = root.querySelector<HTMLElement>('.hl')!;
  const edCount = root.querySelector('.ed')!;
  const sndLabel = root.querySelector('.snd')!;

  // ---- headline typesetting -------------------------------------------------
  let text = DEFAULT, editing = false, editions = 0;
  const renderHeadline = (animateLast = false) => {
    hl.dataset.t = text;
    // letters are spans (so each can animate) grouped into no-wrap words, so the
    // blue spans wrap at the same points as the pink ::before copy
    const words = text.split(' ').map((w) => `<span class="wd">${[...w].map((c) => `<span class="ch">${c}</span>`).join('')}</span>`);
    hl.innerHTML = words.join(' ') + (editing ? '<span class="caret"></span>' : '');
    // fit: shrink as the headline grows (Anton is ~.42em per glyph)
    const fit = Math.min(220, Math.max(60, (hl.clientWidth / Math.max(text.length, 6)) / .42));
    hl.style.fontSize = `${Math.min(fit, innerWidth * .12)}px`;
    if (animateLast) {
      const last = hl.querySelectorAll('.ch'); const l = last[last.length - 1];
      if (l) gsap.from(l, { yPercent: -35, scale: 1.25, opacity: 0, duration: .35, ease: 'back.out(3)' });
    }
  };
  renderHeadline();
  gsap.from(hl.querySelectorAll('.ch'), { yPercent: 100, opacity: 0, stagger: .025, duration: .9, ease: 'expo.out', delay: .2 });

  // ---- sound ------------------------------------------------------------------
  const synth = createSynth();
  const clack = (pitchy = true, ch = 'a') => {
    synth.noise({ freq: 3500 + Math.random() * 1500, q: 2, dur: .035, vel: .35 });   // type bar strike
    synth.noise({ freq: 180, q: .7, dur: .06, vel: .25, type: 'lowpass' });          // body thunk
    if (pitchy) synth.pluck(degreeToHz(letterDegree(ch)), { vel: .55, index: 1.4, decay: .9 });
  };
  const pressRumble = () => {
    synth.noise({ freq: 140, q: .5, dur: .9, vel: .7, type: 'lowpass' });
    [0, 4, 7, 11].forEach((deg, i) => setTimeout(() => synth.pluck(degreeToHz(deg - 7), { vel: .7, index: 2, decay: 2.4 }), i * 70));
  };

  // ---- riso portrait ------------------------------------------------------------
  const canvas = root.querySelector<HTMLCanvasElement>('figure canvas')!;
  const ht = createHalftone(canvas);
  Object.assign(ht.params, {
    paper: hex(PAPER), ink: hex(PINK), ink2: hex(BLUE), accent: hex(YELLOW),
    cell: 5, angle: .26, angle2: 1.31, dual: 1, offset2: [3, 2],
  });
  const img = new Image(); img.src = photoUrl(); ht.setSource(img);

  const reg = { x: 3, y: 2 }; // misregistration, CSS px
  let mouseVel = 0, last = [0, 0];
  canvas.addEventListener('pointermove', (e) => {
    mouseVel = Math.min(mouseVel + Math.hypot(e.clientX - last[0], e.clientY - last[1]) * .02, 1);
    last = [e.clientX, e.clientY];
  }); // the lens itself lives in shared/halftone (shared/cursor.ts)

  // ---- keys ---------------------------------------------------------------------
  const t0 = performance.now(); const now = () => (performance.now() - t0) / 1000;
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const k = e.key;
    if (!(k.length === 1 || k === 'Backspace' || k === 'Enter' || k === 'Escape')) return;
    synth.ensure(); sndLabel.textContent = 'Sound: on';
    if (k === 'Escape') { editing = false; text = DEFAULT; renderHeadline(); clack(false); return; }
    if (k === 'Enter') {
      if (!editing) return;
      editing = false; editions++; edCount.textContent = String(editions);
      renderHeadline(); pressRumble();
      // inks start way off, then the press pulls them into register
      gsap.fromTo(reg, { x: 26, y: -18 }, { x: 3, y: 2, duration: 1.4, ease: 'elastic.out(1,.35)' });
      gsap.fromTo(hl.querySelectorAll('.ch'), { y: -8 }, { y: 0, stagger: .01, duration: .6, ease: 'bounce.out' });
      const r = canvas.getBoundingClientRect();
      for (let i = 0; i < 5; i++) ht.ripple(r.left + Math.random() * r.width, r.top + Math.random() * r.height, now() + i * .08);
      return;
    }
    if (!editing) { editing = true; text = ''; }
    if (k === 'Backspace') { text = text.slice(0, -1); clack(false); renderHeadline(); return; }
    if (text.length > 48) return;
    text += k; e.preventDefault();
    clack(/[a-z]/i.test(k), k);
    renderHeadline(true);
    // each keystroke nudges the press a little out of register
    reg.x += (Math.random() - .5) * 6; reg.y += (Math.random() - .5) * 6;
    const r = canvas.getBoundingClientRect();
    ht.ripple(r.left + r.width * (.2 + Math.random() * .6), r.top + r.height * (.2 + Math.random() * .6), now());
  });

  // ---- loop ---------------------------------------------------------------------
  const loop = () => {
    const lvl = Math.min(synth.level() * 4, 1);
    mouseVel *= .93;
    // drift back toward rest; sound + cursor speed push the inks apart
    reg.x += (3 - reg.x) * .02; reg.y += (2 - reg.y) * .02;
    const ox = reg.x + lvl * 10 + mouseVel * 8, oy = reg.y - lvl * 6;
    ht.params.offset2 = [ox, oy];
    ht.params.level = lvl; ht.params.time = now();
    el.style.setProperty('--mx', `${(ox * .6).toFixed(2)}px`);
    el.style.setProperty('--my', `${(oy * .6).toFixed(2)}px`);
    ht.render();
    requestAnimationFrame(loop);
  };
  loop();
}
