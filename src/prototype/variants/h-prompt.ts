// PROTOTYPE — Variant H "Prompt"
// The keyboard is the navigation. The page is one enormous line of type,
// drawn into an offscreen canvas and then rendered *as halftone* — so the
// letters are made of dots, with a small lens under the cursor. Type a word, press Enter:
// known words are commands (about, play, hello, me, help). Every key is a note.
// Copy is DRAFT placeholder.
import gsap from 'gsap';
import { createHalftone, hex } from '../shared/halftone';
import { createSynth, degreeToHz, letterDegree } from '../shared/synth';
import { photoUrl } from '../shared/photo';

export const name = 'Prompt — type words to navigate';

const css = `
.hp { position: fixed; inset: 0; background: #f2f0eb; color: #111; overflow: hidden; font-family: 'Inter Tight', sans-serif; }
.hp canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.hp .bar { position: absolute; left: 0; right: 0; display: flex; justify-content: space-between; z-index: 2;
  padding: 16px clamp(16px, 2.5vw, 32px); font: 400 12px 'JetBrains Mono', monospace; letter-spacing: .04em; }
.hp .bar.top { top: 0; } .hp .bar.bottom { bottom: 52px; align-items: flex-end; }
.hp .bar b { font-weight: 700; }
.hp .try span { cursor: pointer; border-bottom: 1px dotted currentColor; margin-left: .6em; }
.hp .try span:hover { color: #ff3b00; }
.hp .reply { position: absolute; left: 50%; top: 74%; transform: translateX(-50%); width: min(560px, 90vw); z-index: 2;
  text-align: center; font-size: clamp(16px, 1.4vw, 20px); line-height: 1.45; font-weight: 300; min-height: 3em; }
.hp .reply:not(:empty) { background: #f2f0ebe6; padding: 10px 16px; }
.hp .bar > span { background: #f2f0ebe6; padding: 2px 4px; }
.hp .reply a { color: inherit; }
.hp .reply ul { list-style: none; padding: 0; margin: 0; font: 400 13px 'JetBrains Mono', monospace; }
.hp .reply li { padding: 4px 0; }
`;

type Cmd = { big: string; reply: string; run?: () => void };

export function mount(root: HTMLElement) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  root.innerHTML = `
  <div class="hp">
    <canvas></canvas>
    <div class="bar top"><span>Graham Wong</span><span class="snd">sound starts when you type</span></div>
    <div class="reply"></div>
    <div class="bar bottom"><span>&gt; type a word, press <b>enter</b> · <b>esc</b> resets</span>
      <span class="try">try:<span>about</span><span>play</span><span>hello</span><span>me</span><span>help</span></span></div>
  </div>`;

  const el = root.querySelector<HTMLElement>('.hp')!;
  const canvas = el.querySelector('canvas')!;
  const replyEl = el.querySelector<HTMLElement>('.reply')!;
  const sndEl = el.querySelector('.snd')!;

  // ---- offscreen type canvas → halftone source --------------------------------
  const type = document.createElement('canvas');
  const tctx = type.getContext('2d')!;
  let shown = 'graham wong', editing = false, caretOn = true;
  let caretX = innerWidth / 2, caretY = innerHeight / 2; // client px, for ripples

  const drawType = () => {
    type.width = innerWidth; type.height = innerHeight;
    tctx.fillStyle = '#fff'; tctx.fillRect(0, 0, type.width, type.height);
    const label = shown || ' ';
    tctx.font = `900 100px 'Inter Tight'`;
    const w100 = Math.max(tctx.measureText(label).width, 1);
    const size = Math.min(innerHeight * .42, (innerWidth * .9 / w100) * 100);
    tctx.font = `900 ${size}px 'Inter Tight'`;
    tctx.textBaseline = 'alphabetic'; tctx.textAlign = 'left';
    const w = tctx.measureText(label).width;
    const x = (innerWidth - w) / 2, y = innerHeight * .5 + size * .34;
    tctx.fillStyle = '#000';
    (tctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${-size * .04}px`;
    tctx.fillText(label, x, y);
    caretX = x + w + size * .04; caretY = y - size * .35;
    if (editing && caretOn) tctx.fillRect(caretX, y - size * .74, size * .07, size * .78);
    ht.refresh();
  };

  const ht = createHalftone(canvas);
  // square grid (0°): at 15° vertical strokes stair-step and read as italic
  Object.assign(ht.params, { cell: 8, angle: 0 });
  ht.setSource(type);
  document.fonts.ready.then(drawType);
  addEventListener('resize', drawType);
  setInterval(() => { if (editing) { caretOn = !caretOn; drawType(); } }, 530);

  // cursor lens comes from shared/halftone; `push` is only used for the "nope" jolt below

  // intro: dots start huge and resolve into the name
  gsap.from(ht.params, { cell: 70, duration: 2.4, ease: 'expo.out' });

  // ---- sound ------------------------------------------------------------------
  const synth = createSynth();
  const t0 = performance.now(); const now = () => (performance.now() - t0) / 1000;
  const note = (ch: string, vel = .7) => synth.pluck(degreeToHz(letterDegree(ch)), { vel, index: 2.5, decay: 1.2 });
  const arpeggio = (word: string) => [...word.replace(/[^a-z]/gi, '')].forEach((c, i) =>
    setTimeout(() => synth.pluck(degreeToHz(letterDegree(c) % 14 + 7), { vel: .5, index: 1.5, decay: 1.5 }), i * 55));
  const nope = () => { synth.pluck(233.08, { vel: .6, index: 6, decay: .5 }); setTimeout(() => synth.pluck(220, { vel: .6, index: 6, decay: .9 }), 120); };

  // ---- commands -------------------------------------------------------------------
  const img = new Image(); img.src = photoUrl();
  let meTimer = 0;
  const cmds: Record<string, Cmd> = {
    about: { big: 'boxes & arrows', reply: 'Tech lead. I draw a lot of diagrams at work. This is where I make things that aren\'t diagrams.' },
    play: { big: 'experiments', reply: `<ul><li>sound field — the ground hums back</li><li>playable name — you've been using it</li><li>score — a picture that plays itself</li><li>halftone mirror — soon</li></ul>` },
    hello: { big: 'hello', reply: '', run: () => {
      const a = ['hello', 'your-new-domain.com'].join('@'); // PLACEHOLDER; assembled at runtime so scrapers miss it
      replyEl.innerHTML = `<a href="mailto:${a}">${a}</a><br><small>Not currently looking. Happy to talk shop.</small>`;
    } },
    me: { big: '', reply: 'Hi. That\'s me. Back in a few seconds.', run: () => {
      ht.setSource(img); clearTimeout(meTimer);
      meTimer = window.setTimeout(() => { ht.setSource(type); shown = 'graham wong'; drawType(); }, 6000);
    } },
    help: { big: 'help', reply: '<ul><li>about · play · hello · me · help</li><li>any letter plays a note · esc resets</li></ul>' },
  };

  const say = (html: string) => {
    replyEl.innerHTML = html;
    gsap.fromTo(replyEl, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .6, ease: 'expo.out' });
  };

  const submit = (word: string) => {
    editing = false;
    const cmd = cmds[word.trim().toLowerCase()];
    if (!cmd) {
      shown = '?'; drawType(); nope(); say(`hm. no "${word.trim()}" here. try <b>help</b>.`);
      gsap.fromTo(ht.params, { push: 120 }, { push: 0, duration: .9, ease: 'elastic.out(1,.3)' });
      ht.params.mouse = [caretX, caretY];
      return;
    }
    arpeggio(word);
    shown = cmd.big; drawType(); say(cmd.reply); cmd.run?.();
    gsap.fromTo(ht.params, { cell: 26 }, { cell: 8, duration: 1.2, ease: 'expo.out' });
    for (let i = 0; i < 4; i++) ht.ripple(innerWidth * (.2 + i * .2), innerHeight * .5, now() + i * .06);
  };

  let buffer = '';
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const k = e.key;
    if (k === 'Escape') { buffer = ''; editing = false; shown = 'graham wong'; replyEl.innerHTML = ''; ht.setSource(type); drawType(); return; }
    if (k === 'Enter') { if (buffer) submit(buffer); buffer = ''; return; }
    if (k === 'Backspace') { buffer = buffer.slice(0, -1); shown = buffer; editing = true; drawType(); synth.noise({ freq: 400, dur: .05, vel: .3 }); return; }
    if (k.length !== 1 || buffer.length > 22) return;
    e.preventDefault();
    synth.ensure(); sndEl.textContent = 'sound on';
    if (!editing) { buffer = ''; replyEl.innerHTML = ''; ht.setSource(type); }
    editing = true; caretOn = true; buffer += k; shown = buffer; drawType();
    if (/[a-z]/i.test(k)) note(k); else synth.noise({ freq: 2500, dur: .03, vel: .25 });
    ht.ripple(caretX, caretY, now());
  });

  // clickable suggestions (also work as the gesture that unlocks audio)
  el.querySelectorAll<HTMLElement>('.try span').forEach((s) => s.addEventListener('click', () => {
    synth.ensure(); sndEl.textContent = 'sound on';
    const w = s.textContent!; shown = ''; editing = true;
    [...w].forEach((c, i) => setTimeout(() => {
      shown += c; drawType(); note(c, .5); ht.ripple(caretX, caretY, now());
      if (i === w.length - 1) setTimeout(() => submit(w), 250);
    }, i * 90));
  }));

  // ---- loop ---------------------------------------------------------------------
  const loop = () => {
    ht.params.time = now(); ht.params.level = Math.min(synth.level() * 4, 1);
    ht.render();
    requestAnimationFrame(loop);
  };
  loop();
}
