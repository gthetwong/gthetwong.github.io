// PROTOTYPE — Variant K "Drawing"
// J's layout (uncropped photo as a plate) dressed as an engineering drawing:
// sheet border with zone markers, dimension lines on the print, a parts list,
// notes, and a title block. (A numbered callout on the face was tried and cut:
// too strange for humans.)
// Set in D-DIN — DIN being the German standards institute, i.e. the typeface
// of technical drawings. Press T to compare against Inter Tight + JetBrains Mono.
// Palettes borrowed from real drawing reproduction: plain ink, whiteprint
// (diazo: blue-violet on cream), blueprint (white on Prussian blue), process (CMYK). (Cut: riso — too close to whiteprint.)
// SCROLL: three full-screen sheets, all in one palette (tried: a different
// reproduction per sheet — ink → whiteprint → blueprint; cut, the colour change
// didn't mean anything). Paged, not free-scrolling: on desktop the page never
// scrolls on its own — wheel / swipe / arrow keys are *intents*, and each intent
// plays one curated move: Lenis eases the page to the next sheet's top edge
// (1s, ease-in-out), input locked until it lands. Nothing else animates.
// (Tried and cut: View Transitions API wipe / copier-light / fade over the
// scroll — see git history. The plain controlled scroll reads calmer.)
// C is an easter egg: swaps the whole site to the next palette (a quick
// View Transitions crossfade — snapshot old page, apply new colours, fade in).
// (Tried and cut: copy "degradation" per sheet — skew, grain, contrast. Hurt legibility.)
// Quiet on purpose: no audio. Copy is DRAFT placeholder.
//
// Micro labels (class .ml, M toggles them): live readouts (local time, viewport,
// DPR, cursor zone), ruler ticks on the sheet border, crop marks on the print,
// the halftone's real screen ruling in LPI, and numbered section indexes.
// (Cut: measured cap-height/baseline guides + type spec on the name — see git.)
// The rule that keeps it from
// being noise: every label states something true about the page.
//
// Fonts: D-DIN © 2017 Datto Inc., SIL Open Font License 1.1 — files served
// unmodified from /public/fonts/d-din (OFL.txt alongside). See CREDITS.md.
import gsap from 'gsap';
import Lenis from 'lenis';
import { createHalftone, hex } from '../shared/halftone';
import { COLOUR_PHOTO, photoName } from '../shared/photo';
import { paintAreas } from '../shared/regions';
import { inkPlan, mountInk } from '../shared/vectorize';

export const name = 'Drawing — J as a technical drawing, D-DIN';

const ff = (family: string, file: string, weight: number) =>
  `@font-face { font-family: '${family}'; src: url('/fonts/d-din/${file}') format('opentype'); font-weight: ${weight}; font-display: swap; }`;

const css = `
@property --paper { syntax: '<color>'; inherits: true; initial-value: #f2f0eb; }
@property --ink   { syntax: '<color>'; inherits: true; initial-value: #161616; }
@property --acc   { syntax: '<color>'; inherits: true; initial-value: #ff3b00; }
${ff('D-DIN', 'D-DIN.otf', 400)} ${ff('D-DIN', 'D-DIN-Bold.otf', 700)}
${ff('D-DIN Condensed', 'D-DINCondensed.otf', 400)} ${ff('D-DIN Condensed', 'D-DINCondensed-Bold.otf', 700)}
${ff('D-DIN Exp', 'D-DINExp.otf', 400)} ${ff('D-DIN Exp', 'D-DINExp-Bold.otf', 700)}

.kd { --ink: #161616; --paper: #f2f0eb; --acc: #ff3b00;
  --soft: color-mix(in srgb, var(--ink) 60%, transparent); --hair: color-mix(in srgb, var(--ink) 15%, transparent);

  --display: 'D-DIN Condensed', sans-serif; --text: 'D-DIN', sans-serif; --label: 'D-DIN Exp', sans-serif;
  --pad: clamp(16px, 3vw, 44px); --ar: .5635;
  position: relative; min-height: 100svh; background: var(--paper); color: var(--ink); font-family: var(--text);
  display: grid; grid-template-columns: auto 1fr; gap: clamp(24px, 4.5vw, 88px);
  padding: calc(var(--pad) + 14px) calc(var(--pad) + 14px) var(--pad); box-sizing: border-box; }
/* ---- paper texture (P toggles) -------------------------------------------
   Procedural, so nothing to license: SVG feTurbulence (Perlin-style noise)
   used as a MASK over a layer painted in the current ink colour. So the grain
   is dark specks on light paper and chalky light specks on blueprint, with no
   per-palette images. Two layers, like real paper:
     ::before  mottling: big soft cloudy patches (uneven pulp density)
     ::after   tooth: fine grain + faint horizontal fibres
   Fixed + pointer-events:none: sits over everything (the plate included),
   never moves, never blocks clicks. */
.kd::before, .kd::after { content: ''; position: fixed; inset: 0; z-index: 6; pointer-events: none;
  background: var(--ink); transition: opacity .4s; }
.kd::before { opacity: .05;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='900' height='900'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.006' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.2 0 0 0 -.9'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23m)'/%3E%3C/svg%3E") 0 0 / 900px 900px; }
.kd::after { opacity: .16;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.4 0 0 0 -1.15'/%3E%3C/filter%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.003 .45' numOctaves='2' seed='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3 0 0 0 -1.75'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3Crect width='100%25' height='100%25' filter='url(%23f)' opacity='.3'/%3E%3C/svg%3E") 0 0 / 320px 320px; }
.kd[data-paper=off]::before, .kd[data-paper=off]::after { opacity: 0; }
.kd[data-font=inter] { --display: 'Inter Tight', sans-serif; --text: 'Inter Tight', sans-serif; --label: 'JetBrains Mono', monospace; }

/* labels: the small caps-and-tracking voice of drawing annotations */
.kd .lb { font: 400 10.5px/1.3 var(--label); letter-spacing: .1em; text-transform: uppercase; }

/* ---- sheet border + zone markers -------------------------------------- */
.kd .frame { position: fixed; z-index: 3; inset: 10px; pointer-events: none; }
/* the border is four 1px edges (not a CSS border) so the intro can draw them as one pen loop */
.kd .edge { position: absolute; background: var(--ink); }
.kd .edge.t { left: 0; right: 0; top: 0; height: 1px; transform-origin: left; }
.kd .edge.r { top: 0; bottom: 0; right: 0; width: 1px; transform-origin: top; }
.kd .edge.b { left: 0; right: 0; bottom: 0; height: 1px; transform-origin: right; }
.kd .edge.l { top: 0; bottom: 0; left: 0; width: 1px; transform-origin: bottom; }
.kd .frame .inner { position: absolute; inset: 14px; border: 1px solid var(--hair); }
/* the plotter's pen: an accent nib that rides the leading edge while drawing */
.kd .nib { position: absolute; left: 0; top: 0; width: 5px; height: 5px; margin: -2px 0 0 -2px; border-radius: 50%;
  background: var(--acc); opacity: 0; }
/* the halftone's raster pass: a thin line at the bottom of what's been scanned so far */
.kd .scan { position: absolute; left: 0; right: 0; top: 0; height: 1px; background: var(--acc); opacity: 0; pointer-events: none; }
/* CAD crosshair: full-span hairlines through the pointer + a square pick box.
   Replaces the cursor lens here (its magnify + accent tint read as a screen
   effect, not drafting). Overshoots the plate by 6px (short of the caption + dimension text). */
/* vector ink for drawn figures (shared/vectorize.ts): real strokes over the wash */
.kd .ink { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; pointer-events: none; overflow: visible; display: none; }
.kd .ink.on { display: block; }
.kd .ink path { fill: none; stroke: var(--ink); stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1 1; stroke-opacity: .92; }
.kd .xh, .kd .xv, .kd .pick { position: absolute; left: 0; top: 0; z-index: 1; pointer-events: none; opacity: 0; transition: opacity .15s; }
.kd .xh { left: -6px; right: -6px; height: 1px; background: color-mix(in srgb, var(--ink) 70%, transparent); }
.kd .xv { top: -6px; bottom: -6px; width: 1px; background: color-mix(in srgb, var(--ink) 70%, transparent); }
.kd .pick { width: 9px; height: 9px; margin: -4px 0 0 -4px; border: 1px solid var(--ink); background: var(--paper); box-sizing: border-box; }
.kd .print.aim .xh, .kd .print.aim .xv, .kd .print.aim .pick { opacity: 1; }
.kd .print.aim canvas { cursor: none; }
.kd .zones { position: absolute; display: flex; justify-content: space-around; color: var(--soft); }
.kd .zones.t, .kd .zones.b { left: 14px; right: 14px; height: 14px; align-items: center; }
.kd .zones.t { top: 0; } .kd .zones.b { bottom: 0; }
.kd .zones.l, .kd .zones.r { top: 14px; bottom: 14px; width: 14px; flex-direction: column; align-items: center; }
.kd .zones.l { left: 0; } .kd .zones.r { right: 0; }
.kd .zones span { font-size: 9px; }

/* ---- the plate, with dimension lines ------------------------------------ */
.kd figure { margin: 0; align-self: start; position: sticky; top: calc(var(--pad) + 14px); padding: 30px 0 0 34px; }
.kd .print { position: relative; aspect-ratio: var(--ar);
  height: min(calc(100svh - var(--pad) * 2 - 92px), calc(50vw / var(--ar))); }
.kd canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: crosshair; }
.kd .dim { position: absolute; color: var(--ink); }
.kd .dim svg { position: absolute; overflow: visible; }
.kd .dim .v { position: absolute; background: var(--paper); padding: 0 6px; }
.kd .dim.h { left: 34px; right: 0; top: 0; height: 24px; }
.kd .dim.h svg { inset: 0; width: 100%; height: 100%; }
.kd .dim.h .v { left: 50%; top: 4px; transform: translateX(-50%); }
.kd .dim.y { left: 0; top: 30px; bottom: 26px; width: 26px; }
.kd .dim.y svg { inset: 0; width: 100%; height: 100%; }
.kd .dim.y .v { top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-90deg); white-space: nowrap; }
.kd figcaption { display: flex; justify-content: space-between; gap: 12px; margin-top: 10px; color: var(--soft);
  width: 0; min-width: 100%; } /* never wider than the print (long photo names used to stretch the figure) */
.kd figcaption > span:first-child { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.kd figcaption .xy { font-variant-numeric: tabular-nums; }

/* ---- text column --------------------------------------------------------- */
.kd .text { display: flex; flex-direction: column; justify-content: space-between; gap: 28px;
  min-height: calc(100svh - var(--pad) * 2 - 14px); padding-bottom: 44px; box-sizing: border-box; }
.kd .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 48px; }
/* header = 2 columns: name + status readouts (left, wraps within its column) | nav (right).
   Keeps the readouts from running underneath the links. */
.kd .top .who { flex: 1; min-width: 0; }
.kd .top nav { display: flex; gap: 22px; }
.kd .top span, .kd .top button, .kd figcaption span { white-space: nowrap; }
.kd .top button { all: unset; cursor: pointer; border-bottom: 1px solid currentColor; }
.kd h1 { font: 700 clamp(64px, 10vw, 188px)/.84 var(--display); text-transform: uppercase; letter-spacing: -.01em; margin: 0; }
.kd[data-font=inter] h1 { font-weight: 800; letter-spacing: -.05em; font-size: clamp(56px, 7.6vw, 140px); }
.kd h1 .w { display: block; overflow: hidden; padding-bottom: .06em; margin-bottom: -.06em; }
.kd h1 .w span { display: inline-block; }
.kd .intro { max-width: 34ch; font: 400 clamp(17px, 1.45vw, 22px)/1.35 var(--text); margin: 22px 0 0; }

.kd table { width: 100%; border-collapse: collapse; }
.kd th, .kd td { text-align: left; padding: 7px 10px 7px 0; border-bottom: 1px solid var(--hair); vertical-align: top; }
.kd th { color: var(--soft); font-weight: 400; border-bottom: 1px solid var(--ink); }
.kd td { font: 400 15px/1.3 var(--text); }
.kd td.n { width: 34px; color: var(--acc); font: 700 11px/1.9 var(--label); }
.kd td.s { text-align: right; padding-right: 0; color: var(--soft); white-space: nowrap; }
.kd th:last-child { text-align: right; padding-right: 0; }

.kd .bottom { display: grid; grid-template-columns: 1fr minmax(280px, 46%); gap: 24px; align-items: end; }
.kd .notes ol { margin: 6px 0 0; padding-left: 1.4em; }
.kd .notes li { margin: 3px 0; }
.kd .tb { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid var(--ink); }
.kd .tb > div { padding: 5px 8px 6px; border-right: 1px solid var(--hair); border-bottom: 1px solid var(--hair); }
.kd .tb > div:nth-child(3n + 1):not(.title) { border-left: 0; }
.kd .tb .title { grid-column: span 3; border-bottom: 1px solid var(--ink); }
.kd .tb small { display: block; color: var(--soft); font-size: 8.5px; }
.kd .tb b { font: 400 13px var(--text); text-transform: none; letter-spacing: 0; }
.kd .tb .title b { font: 700 20px var(--display); text-transform: uppercase; letter-spacing: .02em; }

/* ---- micro labels ---------------------------------------------------------- */
.kd[data-labels=min] .ml { display: none !important; }
.kd .ml { color: var(--soft); }
.kd .mx { font: 400 8.5px/1.2 var(--label); letter-spacing: .12em; text-transform: uppercase; color: var(--soft); }

/* ruler ticks on the frame band: minor every 1/40, major at zone boundaries */
.kd .ticks { position: absolute; pointer-events: none; color: var(--ink); }
.kd .ticks.t, .kd .ticks.b { left: 14px; right: 14px; height: 14px; }
.kd .ticks.t { top: 0; } .kd .ticks.b { bottom: 0; }
.kd .ticks.l, .kd .ticks.r { top: 14px; bottom: 14px; width: 14px; }
.kd .ticks.l { left: 0; } .kd .ticks.r { right: 0; }
.kd .ticks.t { background: linear-gradient(90deg, currentColor 1px, transparent 1px) bottom left / calc(100% / 40) 4px repeat-x,
  linear-gradient(90deg, currentColor 1px, transparent 1px) bottom left / calc(100% / 8) 8px repeat-x; }
.kd .ticks.b { background: linear-gradient(90deg, currentColor 1px, transparent 1px) top left / calc(100% / 40) 4px repeat-x,
  linear-gradient(90deg, currentColor 1px, transparent 1px) top left / calc(100% / 8) 8px repeat-x; }
.kd .ticks.l { background: linear-gradient(180deg, currentColor 1px, transparent 1px) top right / 4px calc(100% / 20) repeat-y,
  linear-gradient(180deg, currentColor 1px, transparent 1px) top right / 8px calc(100% / 4) repeat-y; }
.kd .ticks.r { background: linear-gradient(180deg, currentColor 1px, transparent 1px) top left / 4px calc(100% / 20) repeat-y,
  linear-gradient(180deg, currentColor 1px, transparent 1px) top left / 8px calc(100% / 4) repeat-y; }
.kd .ticks { opacity: .55; }
/* registration targets at the sheet corners */
.kd .reg { position: absolute; width: 14px; height: 14px; color: var(--ink); }
.kd .reg::before, .kd .reg::after { content: ''; position: absolute; background: currentColor; }
.kd .reg::before { left: 50%; top: 0; bottom: 0; width: 1px; } .kd .reg::after { top: 50%; left: 0; right: 0; height: 1px; }
.kd .reg i { position: absolute; inset: 3px; border: 1px solid currentColor; border-radius: 50%; }
.kd .reg.tl { left: 0; top: 0; } .kd .reg.tr { right: 0; top: 0; } .kd .reg.bl { left: 0; bottom: 0; } .kd .reg.br { right: 0; bottom: 0; }

/* crop marks just outside the print's corners */
.kd .crop { position: absolute; width: 10px; height: 10px; border: 0 solid var(--ink); pointer-events: none; }
.kd .crop.tl { left: -14px; top: -14px; border-right-width: 1px; border-bottom-width: 1px; }
.kd .crop.tr { right: -14px; top: -14px; border-left-width: 1px; border-bottom-width: 1px; }
.kd .crop.bl { left: -14px; bottom: -14px; border-right-width: 1px; border-top-width: 1px; }
.kd .crop.br { right: -14px; bottom: -14px; border-left-width: 1px; border-top-width: 1px; }

/* status line under the top bar */
.kd .status { display: flex; gap: 6px 18px; flex-wrap: wrap; margin-top: 8px; font-variant-numeric: tabular-nums; }
.kd .status b { font-weight: 400; color: var(--ink); }
.kd .top sup { font-size: 7.5px; margin-left: 2px; color: var(--soft); vertical-align: 5px; }

/* section indexes: "(02) PARTS LIST ——— 4 ITEMS" */
.kd .idx { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.kd .idx::after { content: ''; flex: 1; height: 1px; background: var(--hair); order: 1; }
.kd .idx .r { order: 2; }

.kd .hwrap { position: relative; }
.kd tbody tr { transition: background .2s; }
.kd tbody tr:hover { background: color-mix(in srgb, var(--ink) 4%, transparent); }
.kd tbody tr:hover td.s::after { content: ' ↗'; color: var(--acc); }

/* palettes: JS sets only --ink/--paper/--acc (set once; C swaps them); everything else derives */
/* print control strip: the inks in use + ink tints, like the colour bar on a press sheet */
.kd .bar { display: inline-flex; vertical-align: -1px; margin-left: 6px; border: 1px solid var(--hair); }
.kd .bar i { width: 9px; height: 9px; display: block; }

/* sheets 2 + 3 (each fills the viewport so paging lands cleanly) */
.kd .sheet + .sheet { min-height: calc(100svh - var(--pad) - 14px); }
.kd .col { display: flex; flex-direction: column; }
.kd .sheet + .sheet { border-top: 1px solid var(--ink); padding-top: 28px; }
.kd h2 { font: 700 clamp(48px, 6.4vw, 120px)/.86 var(--display); text-transform: uppercase; margin: 0; letter-spacing: -.005em; }
.kd[data-font=inter] h2 { font-weight: 800; letter-spacing: -.05em; }
.kd .lede { max-width: 38ch; font: 400 clamp(17px, 1.35vw, 21px)/1.4 var(--text); margin: 18px 0 0; }
.kd .details { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0; border-top: 1px solid var(--ink); }
.kd .detail { padding: 14px 16px 18px 0; border-bottom: 1px solid var(--hair); }
.kd .detail:nth-child(odd) { border-right: 1px solid var(--hair); }
.kd .detail:nth-child(even) { padding-left: 16px; }
.kd .detail h3 { font: 700 22px/1.1 var(--display); text-transform: uppercase; margin: 6px 0 6px; letter-spacing: .01em; }
.kd .detail p { margin: 0; font: 400 15px/1.4 var(--text); max-width: 34ch; }
.kd .detail .lb { display: flex; justify-content: space-between; color: var(--soft); }
.kd .detail .lb b { color: var(--acc); font-weight: 700; }
.kd .mail { font: 700 clamp(28px, 3vw, 46px)/1 var(--display); text-transform: uppercase; color: var(--ink); text-decoration: none;
  border-bottom: 2px solid var(--acc); }

::view-transition-old(root), ::view-transition-new(root) { mix-blend-mode: normal; } /* C: default crossfade */

@media (max-width: 860px) {
  .kd figure { position: relative; top: 0; }
  .kd .details { grid-template-columns: 1fr; }
  .kd .detail:nth-child(odd) { border-right: 0; } .kd .detail:nth-child(even) { padding-left: 0; }
  .kd { grid-template-columns: 1fr; }
  .kd .print { height: auto; width: 100%; }
  .kd .text { min-height: 0; }
  .kd .bottom { grid-template-columns: 1fr; }
  .kd .zones, .kd .ticks, .kd .reg { display: none; }
  .kd .top { flex-direction: column; gap: 8px; }
  .kd figcaption { flex-wrap: wrap; gap: 4px 12px; }
}
`;

const zones = (n: number, labels: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => `<span class="lb">${labels(i)}</span>`).join('');

// arrowheads via SVG markers; percentages keep the lines fluid
const dimSvg = (horizontal: boolean) => `
<svg aria-hidden="true">
  <defs><marker id="ar${horizontal ? 'h' : 'v'}" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
    <path d="M0 1.5 L10 5 L0 8.5 z" fill="currentColor"/></marker></defs>
  ${horizontal
    ? `<line x1="0" y1="12" x2="100%" y2="12" stroke="currentColor" marker-start="url(#arh)" marker-end="url(#arh)"/>
       <line x1="0.5" y1="4" x2="0.5" y2="24" stroke="currentColor"/><line x1="100%" y1="4" x2="100%" y2="24" stroke="currentColor"/>`
    : `<line x1="13" y1="0" x2="13" y2="100%" stroke="currentColor" marker-start="url(#arv)" marker-end="url(#arv)"/>
       <line x1="4" y1="0.5" x2="26" y2="0.5" stroke="currentColor"/><line x1="4" y1="100%" x2="26" y2="100%" stroke="currentColor"/>`}
</svg>`;

export function mount(root: HTMLElement) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
  root.innerHTML = `
  <div class="kd">
    <div class="frame">
      <i class="edge t"></i><i class="edge r"></i><i class="edge b"></i><i class="edge l"></i><div class="inner"></div><i class="nib"></i>
      <div class="zones t">${zones(8, (i) => String(i + 1))}</div><div class="zones b">${zones(8, (i) => String(i + 1))}</div>
      <div class="zones l">${zones(4, (i) => 'ABCD'[i])}</div><div class="zones r">${zones(4, (i) => 'ABCD'[i])}</div>
      <div class="ticks t ml"></div><div class="ticks b ml"></div><div class="ticks l ml"></div><div class="ticks r ml"></div>
      <div class="reg tl ml"><i></i></div><div class="reg tr ml"><i></i></div><div class="reg bl ml"><i></i></div><div class="reg br ml"><i></i></div>
    </div>

    <figure>
      <div class="dim h lb">${dimSvg(true)}<span class="v wv">—</span></div>
      <div class="dim y lb">${dimSvg(false)}<span class="v hv">—</span></div>
      <div class="print"><canvas></canvas><svg class="ink" preserveAspectRatio="none" aria-hidden="true"></svg><i class="scan"></i><i class="xh"></i><i class="xv"></i><i class="pick"></i>
        <i class="crop tl ml"></i><i class="crop tr ml"></i><i class="crop bl ml"></i><i class="crop br ml"></i>
      </div>
      <figcaption class="lb"><span>Fig. <span class="fno">1</span> — <span class="fn">${photoName()}</span> · <span class="lpi">halftone</span></span><span class="xy">X ———— Y ————</span></figcaption>
    </figure>

    <div class="col">
    <section class="text sheet s1">
      <div>
        <div class="top lb"><div class="who"><span>Graham Wong</span>
        <div class="status mx ml"><span>Local <b class="clock">--:--:--</b></span><span>VP <b class="vp">—</b></span>
          <span>DPR <b class="dpr">—</b></span><span>Cursor <b class="zone">—</b></span><span>Labels <b>M</b></span><span>Paper <b class="ppr">On</b> P</span><span>Sheet <b class="sheetno">1/3</b></span><span>Repro <b class="pal">Ink</b></span>
          <span>Inks<span class="bar"><i style="background:var(--paper)"></i><i style="background:var(--ink)"></i><i style="background:color-mix(in srgb,var(--ink) 75%,var(--paper))"></i><i style="background:color-mix(in srgb,var(--ink) 50%,var(--paper))"></i><i style="background:color-mix(in srgb,var(--ink) 25%,var(--paper))"></i><i style="background:var(--acc)"></i><span class="cmy"><i style="background:#00a0e8"></i><i style="background:#e4007f"></i><i style="background:#ffee00"></i></span></span></span></div></div>
          <nav><span>Projects<sup class="ml">03</sup></span><span>Drawings<sup class="ml">00</sup></span><button class="font">Type: D-DIN</button></nav></div>
      </div>
      <div>
        <div class="idx mx ml"><span>(00) Ident</span><span class="r">Sheet 1 / 3</span></div>
        <div class="hwrap">
          <h1><span class="w"><span>Graham</span></span><span class="w"><span>Wong</span></span></h1>
        </div>
        <p class="intro">I lead engineering teams and draw a lot of boxes with arrows. This is where I make things that aren't boxes.</p>
      </div>
      <div>
        <div class="idx mx ml"><span>(01) Parts list</span><span class="r">4 items</span></div>
        <table>
          <thead class="lb"><tr><th>Item</th><th>Description</th><th>Status</th></tr></thead>
          <tbody>
            <tr><td class="n">1</td><td>Subject. Tech lead, occasional designer</td><td class="s lb">In service</td></tr>
            <tr><td class="n">2</td><td>Sound field</td><td class="s lb">2026</td></tr>
            <tr><td class="n">3</td><td>Playable name</td><td class="s lb">2026</td></tr>
            <tr><td class="n">4</td><td>Halftone mirror</td><td class="s lb">Pending</td></tr>
          </tbody>
        </table>
      </div>
      <div class="bottom lb">
        <div class="notes"><span class="mx ml">(02) </span>Notes
          <ol><li>All dimensions in pixels.</li><li>Not currently looking. Happy to talk shop.</li><li>Do not scale drawing.</li></ol>
        </div>
        <div class="tb">
          <div class="title"><small>Title <span class="ml">· (03)</span></small><b>Graham Wong</b></div>
          <div><small>Drawn</small><b>G. Wong</b></div><div><small>Date</small><b>${today}</b></div><div><small>Rev</small><b>A</b></div>
          <div><small>Scale</small><b>1:1</b></div><div><small>Sheet</small><b>1 of 3</b></div><div><small>Units</small><b>px</b></div>
        </div>
      </div>
    </section>

    <section class="text sheet s2">
      <div>
        <div class="idx mx ml"><span>(04) Projects</span><span class="r">Sheet 2 / 3</span></div>
        <h2>Details</h2>
        <p class="lede">Small experiments in sound, light and type. Most of them are useless. That's the point.</p>
      </div>
      <div class="details">
        <div class="detail"><div class="lb mx"><b>Detail A</b><span>2026 · Web Audio</span></div><h3>Sound field</h3><p>A topographic map that hums. Move right to open the filter.</p></div>
        <div class="detail"><div class="lb mx"><b>Detail B</b><span>2026 · FM synthesis</span></div><h3>Playable name</h3><p>Every letter is a note, in key.</p></div>
        <div class="detail"><div class="lb mx"><b>Detail C</b><span>2026 · WebGL</span></div><h3>Score</h3><p>A photograph read as sheet music, left to right.</p></div>
        <div class="detail"><div class="lb mx"><b>Detail D</b><span>pending</span></div><h3>Halftone mirror</h3><p>Your camera, in dots. Nothing leaves the browser.</p></div>
      </div>
      <div class="idx mx ml"><span>(05) Drawings</span><span class="r">pre-2016 · scanning in progress</span></div>
    </section>

    <section class="text sheet s3">
      <div>
        <div class="idx mx ml"><span>(06) Correspondence</span><span class="r">Sheet 3 / 3</span></div>
        <h2>Say hello</h2>
        <p class="lede">Not currently looking. Happy to talk shop, trade notes on diagrams, or hear about something odd you're building.</p>
        <p style="margin-top:28px"><a class="mail" href="#">hello@ —</a></p>
      </div>
      <div>
        <div class="idx mx ml"><span>(07) Revisions</span><span class="r">2 entries</span></div>
        <table>
          <thead class="lb"><tr><th>Rev</th><th>Description</th><th>Date</th></tr></thead>
          <tbody>
            <tr><td class="n">A</td><td>Original site. "Developer | Designer."</td><td class="s lb">2016</td></tr>
            <tr><td class="n">B</td><td>Redrawn from scratch</td><td class="s lb">${today.slice(0, 4)}</td></tr>
          </tbody>
        </table>
      </div>
    </section>
    </div>
  </div>`;

  const el = root.querySelector<HTMLElement>('.kd')!;
  const $ = (q: string) => el.querySelector<HTMLElement>(q)!;
  const canvas = el.querySelector('canvas')!;
  const print = el.querySelector<HTMLElement>('.print')!;
  const xyEl = el.querySelector('.xy')!;

  // ---- halftone (same as J: uncropped, fine screen, cursor lens) -------------
  const ht = createHalftone(canvas);
  const CELL = 3.5; ht.params.cell = CELL;
  ht.params.lens = false; // the crosshair (below) replaces the lens on this variant
  const TOOTH = .35; ht.params.tooth = TOOTH; // ink soaks into paper fibres: ragged dot edges
  // ---- figures: each sheet has its own photo (Fig. 1 / 2 / 3) ------------------
  // The plate is sticky (desktop), so paging to a sheet re-prints it with that
  // sheet's figure: the raster pass + dot resolve from the intro, replayed.
  // mono = used by the one-ink palettes (they only read brightness), colour =
  // used by Process (CMYK). A colour photo can serve as both.
  const FIGS = [
    { mono: photoName(), colour: COLOUR_PHOTO, sketch: false }, // 1 Ident (?photo= overrides)
    { mono: photoName(), colour: COLOUR_PHOTO, sketch: false }, // 2 Details: TODO photo 2 (old drawing on the desk?)
    { mono: 'img-3145',  colour: 'img-3145', sketch: false }, // 3 Say hello
    // sketch: true = painterly pen-and-ink + vector draw-in (tried on Fig. 3 in a06de9f;
    // lost facial detail on a portrait — kept for object/line-art figures, see docs/painterly-filter.md)
  ];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const imgs = new Map<string, HTMLImageElement>();
  const getImg = (name: string) => {
    if (!imgs.has(name)) { const im = new Image(); im.src = `/photos/${encodeURIComponent(name)}.jpg`; imgs.set(name, im); }
    return imgs.get(name)!;
  };
  FIGS.forEach((f) => { getImg(f.mono); getImg(f.colour); }); // preload: no wait when paging
  // Colour areas for sketch figures (F toggles): computed once per photo, off
  // the critical path (a beat after load) so paging to the sheet doesn't hitch.
  let fillOn = true;
  const painted = new Map<string, ReturnType<typeof paintAreas>>();
  const paintedFor = (name: string) => {
    const im = getImg(name);
    if (!painted.has(name) && im.complete && im.naturalWidth) painted.set(name, paintAreas(im));
    return painted.get(name) ?? null;
  };
  const fillFor = (name: string) => paintedFor(name)?.canvas ?? null;
  // the drawn figure's linework: vectorised once, mounted into the SVG on demand
  const inkSvg = el.querySelector<SVGSVGElement>('.ink')!;
  let ink: ReturnType<typeof mountInk> | null = null, inkName = '';
  const inkFor = (name: string) => {
    if (inkName !== name) { const p = paintedFor(name); if (!p) return null; ink = mountInk(inkSvg, inkPlan(p)); inkName = name; }
    return ink;
  };
  FIGS.filter((f) => f.sketch).forEach((f) =>
    getImg(f.colour).decode().then(() => setTimeout(() => fillFor(f.colour), 600)).catch(() => {}));
  let img = getImg(FIGS[0].mono);
  // Show a photo on the plate: canvas ratio, dimension lines, caption, texture.
  // Synchronous on purpose, so a view transition snapshot sees the new plate.
  const usePhoto = (im: HTMLImageElement, label: string) => {
    img = im;
    el.style.setProperty('--ar', String(im.naturalWidth / im.naturalHeight));
    $('.wv').textContent = String(im.naturalWidth); $('.hv').textContent = String(im.naturalHeight);
    $('.fn').textContent = label;
    ht.resize(); ht.setSource(im);
  };
  // Raster pass: reveal the canvas top→bottom behind a thin scan line.
  const scan = $('.scan'); let rasT: gsap.core.Tween | undefined;
  const rasterPass = (duration: number, delay = 0) => {
    rasT?.kill(); const ras = { p: 0 };
    canvas.style.clipPath = 'inset(0 0 100% 0)';
    rasT = gsap.to(ras, { p: 1, duration, delay, ease: 'power1.inOut',
      onStart: () => { scan.style.opacity = '1'; },
      onUpdate: () => {
        canvas.style.clipPath = `inset(0 0 ${(1 - ras.p) * 100}% 0)`;
        scan.style.transform = `translateY(${ras.p * print.clientHeight}px)`;
      },
      onComplete: () => { canvas.style.clipPath = ''; gsap.to(scan, { opacity: 0, duration: .3 }); } });
  };
  // Put sheet k's figure on the plate (for the current palette). `reprint`
  // replays the print-in; otherwise it swaps instantly (palette crossfade, load).
  // caption spec: what the plate is made of
  const spec = () => { $('.lpi').textContent = ht.params.sketch
    ? 'pen + hatch · 45° / 135°' : `halftone ${Math.round(96 / CELL)} LPI @ 15°`; };
  let shown = '';
  const showFig = (k: number, reprint: boolean) => {
    const cmyk = 'cmyk' in PALETTES[offset], fig = FIGS[k];
    const name = cmyk ? fig.colour : fig.mono, key = `${name}|${cmyk}`, im = getImg(name);
    if (key === shown) return;
    if (!im.complete || !im.naturalWidth) { // not loaded yet: show it when it lands
      im.addEventListener('load', () => { if (current === k) showFig(k, false); }, { once: true }); return;
    }
    shown = key;
    ht.params.sketch = fig.sketch; spec();
    if (fig.sketch) ht.setFill(fillFor(fig.colour));
    const pen = fig.sketch ? inkFor(fig.colour) : null;
    ht.params.vecInk = !!pen; inkSvg.classList.toggle('on', !!pen);
    if (pen && !(reprint && !reduce)) pen.show();
    usePhoto(im, cmyk && !fig.sketch ? `${name} · 4-colour` : name);
    if (reprint && !reduce) {
      if (fig.sketch) {
        // drawings are drawn, not printed: pen outlines (longest first) → washes
        // bloom → hatching band by band. Pen: vectorize.ts; washes: sketch() shader.
        rasT?.kill(); canvas.style.clipPath = '';
        pen?.play();
        gsap.fromTo(ht.params, { draw: 0 }, { draw: 1, duration: 3.4, ease: 'power1.inOut', delay: .3, overwrite: 'auto' });
      } else {
        ht.params.draw = 1;
        rasterPass(1.1, .1);
        gsap.fromTo(ht.params, { cell: 24 }, { cell: CELL, duration: 1.5, ease: 'expo.out', overwrite: 'auto' });
      }
    }
  };
  new ResizeObserver(() => ht.resize()).observe(print);

  // ---- cursor readout, in photo pixels (like a CAD status bar) ----------------
  // + the crosshair: no lag or easing on purpose — CAD cursors are exact.
  const pad = (n: number) => String(Math.round(n)).padStart(4, '0');
  const [xh, xv, pick] = ['.xh', '.xv', '.pick'].map((q) => $(q));
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    xyEl.textContent = `X ${pad(x / r.width * img.naturalWidth)}  Y ${pad(y / r.height * img.naturalHeight)}`;
    if (e.pointerType !== 'mouse') return; // no hover on touch: skip the crosshair
    print.classList.add('aim');
    xh.style.transform = `translateY(${y}px)`; xv.style.transform = `translateX(${x}px)`;
    pick.style.transform = `translate(${x}px, ${y}px)`;
  });
  canvas.addEventListener('pointerleave', () => { xyEl.textContent = 'X ———— Y ————'; print.classList.remove('aim'); });

  // ---- type toggle (T) for comparison ------------------------------------------
  const fontBtn = el.querySelector<HTMLElement>('.font')!;
  const toggleFont = () => {
    const inter = el.dataset.font !== 'inter';
    if (inter) el.dataset.font = 'inter'; else delete el.dataset.font;
    fontBtn.textContent = `Type: ${inter ? 'Inter' : 'D-DIN'}`;
  };
  fontBtn.addEventListener('click', toggleFont);
  addEventListener('keydown', (e) => { if (e.key === 't' && !e.metaKey && !e.ctrlKey) toggleFont(); });

  // ---- colour areas under sketch figures (F) -----------------------------------
  addEventListener('keydown', (e) => {
    if (e.key !== 'f' || e.metaKey || e.ctrlKey) return;
    fillOn = !fillOn; applySheet(current);
  });

  // ---- paper texture (P) -------------------------------------------------------
  addEventListener('keydown', (e) => {
    if (e.key !== 'p' || e.metaKey || e.ctrlKey) return;
    const off = el.dataset.paper !== 'off';
    if (off) el.dataset.paper = 'off'; else delete el.dataset.paper;
    $('.ppr').textContent = off ? 'Off' : 'On'; ht.params.tooth = off ? 0 : TOOTH;
  });

  // ---- palettes (C) -----------------------------------------------------------
  // CSS handles the page; the halftone needs the same colours as shader uniforms.
  // Blueprint is a negative (light lines on dark), so the halftone inverts: dots
  // then represent light, not dark.
  // Process = full-colour CMYK (needs a colour photo; B&W only prints black).
  const PALETTES = [
    { key: 'ink',        label: 'Ink',        paper: '#f2f0eb', ink: '#161616', acc: '#ff3b00', invert: false, dual: 0 },
    { key: 'whiteprint', label: 'Whiteprint', paper: '#eee8d8', ink: '#2e3a8f', acc: '#e0412b', invert: false, dual: 0 },
    { key: 'blueprint',  label: 'Blueprint',  paper: '#173a7a', ink: '#eaf0fa', acc: '#ffcf3a', invert: true,  dual: 0 },
    { key: 'process',    label: 'Process',    paper: '#f4f2ee', ink: '#1a1a1a', acc: '#e4007f', invert: false, dual: 0, cmyk: true },
  ] as const;

  // ---- sheets: one palette for the whole site, paged by choreographed transitions
  let offset = 0;        // easter egg: C swaps the palette
  let current = 0;       // sheet whose state is applied
  let busy = false;
  const sheets = [...el.querySelectorAll<HTMLElement>('.sheet')];

  // Apply a sheet's state instantly (no animation — the transition animates it).
  // Palette is site-wide now; only the sheet number depends on k.
  const applySheet = (k: number, reprint = false) => {
    const pal = PALETTES[offset];
    el.style.setProperty('--paper', pal.paper); el.style.setProperty('--ink', pal.ink); el.style.setProperty('--acc', pal.acc);
    Object.assign(ht.params, { paper: hex(pal.paper), ink: hex(pal.ink), accent: hex(pal.acc), invert: pal.invert, dual: pal.dual, process: 'cmyk' in pal });
    ht.params.fill = fillOn && !pal.invert; // blueprint stays one-colour linework
    showFig(k, reprint); $('.fno').textContent = String(k + 1);
    $('.pal').textContent = pal.label; $('.sheetno').textContent = `${k + 1}/${sheets.length}`;
    $('.bar .cmy').style.display = 'cmyk' in pal ? 'contents' : 'none';
    ht.render(); // make sure the canvas shows the new state before the snapshot reveals it
  };

  // ---- paging: a smooth, controlled scroll to sheet k -------------------------
  const DUR = 1000;
  const easeFn = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // easeInOutCubic
  const sheetY = (k: number) => k === 0 ? 0 : sheets[k].getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).paddingTop) || 0);
  const paged = () => innerWidth > 860; // phones: sheets are taller than the screen, so free scroll

  const goTo = (k: number) => new Promise<void>((done) => {
    busy = true; current = k; applySheet(k, true);
    // lock: ignore user scroll while it runs; force: run even though Lenis is stopped
    lenis.scrollTo(sheetY(k), { duration: DUR / 1000, easing: easeFn, lock: true, force: true,
      onComplete: () => { busy = false; done(); } });
  });

  // Phones: free scrolling. Active sheet = the one crossing the middle of the
  // screen (just updates the sheet-number label). No locked paging here:
  // locking for 1s made fast touch scrolls lag behind.
  const checkSheet = () => {
    if (busy || paged()) return;
    let k = 0;
    sheets.forEach((sh, i) => { if (sh.getBoundingClientRect().top < innerHeight * .5) k = i; });
    if (k !== current) { current = k; applySheet(k, true); }
  };
  addEventListener('keydown', (e) => {
    if (e.key !== 'c' || e.metaKey || e.ctrlKey || busy) return;
    offset = (offset + 1) % PALETTES.length;
    if (document.startViewTransition) {
      const vt = document.startViewTransition(() => applySheet(current));
      // pressing C again mid-crossfade skips this one: expected, not an error
      vt.ready.catch(() => {}); vt.finished.catch(() => {});
    }
    else applySheet(current);
  });

  // smooth scrolling (Lenis), driven from the render loop below
  const lenis = new Lenis({ lerp: .09 });
  applySheet(0);

  // ---- paged input (desktop): eat native scrolling, turn input into intents ---
  // Lenis is kept stopped so it ignores the wheel; we only drive it with
  // scrollTo(..., { force: true }). overflow:hidden also removes the scrollbar.
  const setMode = () => {
    if (paged()) { lenis.stop(); document.documentElement.style.overflow = 'hidden'; window.scrollTo(0, sheetY(current)); }
    else { document.documentElement.style.overflow = ''; lenis.start(); }
  };
  setMode(); addEventListener('resize', setMode);

  const step = (dir: 1 | -1) => {
    const k = current + dir;
    if (!busy && k >= 0 && k < sheets.length) goTo(k);
  };
  // Trackpads send a long tail of momentum events after one flick. Treat a
  // burst of wheel events as ONE gesture: a new gesture needs a 160ms gap.
  let lastWheel = 0, gestureUsed = false;
  addEventListener('wheel', (e) => {
    if (!paged()) return;
    e.preventDefault();
    const now = performance.now();
    if (now - lastWheel > 160) gestureUsed = false;
    lastWheel = now;
    if (gestureUsed || busy || Math.abs(e.deltaY) < 4) return;
    gestureUsed = true; step(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (!paged()) return;
    if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); step(1); }
    if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); step(-1); }
  });
  let touchY = 0;
  addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', (e) => { if (paged()) e.preventDefault(); }, { passive: false });
  addEventListener('touchend', (e) => {
    if (!paged()) return;
    const dy = touchY - e.changedTouches[0].clientY;
    if (Math.abs(dy) > 40) step(dy > 0 ? 1 : -1);
  });

  // ---- micro labels -----------------------------------------------------------
  // Live readouts. Everything shown is real: local clock, viewport, DPR, and
  // which drawing zone (A–D × 1–8, same grid as the border) the cursor is in.
  const tick = () => { $('.clock').textContent = new Date().toLocaleTimeString('en-GB', { hour12: false }); };
  tick(); setInterval(tick, 1000);
  const onResize = () => {
    $('.vp').textContent = `${innerWidth}×${innerHeight}`;
    $('.dpr').textContent = devicePixelRatio.toFixed(1);
    // halftone screen ruling: dots per inch of CSS space (CSS defines 96px = 1in)
    spec();
  };
  addEventListener('pointermove', (e) => {
    const f = el.querySelector('.frame')!.getBoundingClientRect();
    const c = Math.min(8, Math.max(1, Math.floor((e.clientX - f.left) / f.width * 8) + 1));
    const r = 'ABCD'[Math.min(3, Math.max(0, Math.floor((e.clientY - f.top) / f.height * 4)))];
    $('.zone').textContent = `${r}${c}`;
  });

  document.fonts.ready.then(onResize); addEventListener('resize', onResize);

  addEventListener('keydown', (e) => {
    if (e.key !== 'm' || e.metaKey || e.ctrlKey) return;
    if (el.dataset.labels === 'min') delete el.dataset.labels; else el.dataset.labels = 'min';
  });

  // ---- intro: the sheet is PLOTTED, like a pen plotter drawing it ---------------
  // 1. the pen traces the border in one continuous loop (accent nib at the tip)
  // 2. zone numbers + ruler ticks run along each edge; registration marks spin in
  // 3. the plate gets a raster pass top→bottom while the dots resolve
  // 4. dimension lines extend from their centre out to the arrowheads
  // 5. text blocks are swept left→right, in reading order, as they come into view
  //    (IntersectionObserver), so sheets 2/3 draw themselves the first time you
  //    arrive. Drawn once — revisiting doesn't redraw.
  // Everything is clip-path (or transform) only: no layout shift, and if a
  // browser can't animate it the content is simply there.
  const SHOW = 'inset(0% 0% 0% 0%)';
  const LTR = 'inset(0% 100% 0% 0%)', TTB = 'inset(0% 0% 100% 0%)', RTL = 'inset(0% 0% 0% 100%)', BTT = 'inset(100% 0% 0% 0%)';
  const FROM_MID_X = 'inset(0% 50% 0% 50%)', FROM_MID_Y = 'inset(50% 0% 50% 0%)', DIAG = 'inset(0% 100% 100% 0%)';
  const reveal = (t: gsap.TweenTarget, from: string, vars: gsap.TweenVars = {}) =>
    gsap.fromTo(t, { clipPath: from }, { clipPath: SHOW, duration: .7, ease: 'power2.inOut', clearProps: 'clipPath', ...vars });

  gsap.from(ht.params, { cell: 30, duration: 2.4, ease: 'expo.out' });
  gsap.from('.kd h1 .w span', { yPercent: 105, duration: 1.3, ease: 'expo.out', stagger: .08, delay: .5 });

  if (!reduce) {
    // 1. border loop. penLoop() draws any box's four .edge elements as ONE
    //    pen stroke: a single tween over the perimeter distance; each edge fills
    //    as the pen passes it, and the .nib sits at the current point.
    const penLoop = (box: HTMLElement, vars: gsap.TweenVars) => {
      const nib = box.querySelector<HTMLElement>(':scope > .nib')!;
      const edges = ['t', 'r', 'b', 'l'].map((c) => box.querySelector<HTMLElement>(`:scope > .edge.${c}`)!);
      gsap.set(edges, { scale: 0 });
      const pen = { d: 0 };
      return gsap.to(pen, {
        d: 1, ease: 'power1.inOut', ...vars,
        onStart: () => { nib.style.opacity = '1'; },
        onUpdate: () => {
          const W = box.clientWidth, H = box.clientHeight, P = 2 * (W + H);
          let d = pen.d * P;
          [W, H, W, H].forEach((len, i) => {
            const f = Math.min(1, Math.max(0, d / len)); d -= len;
            gsap.set(edges[i], i % 2 ? { scaleY: f, scaleX: 1 } : { scaleX: f, scaleY: 1 });
          });
          // nib along the loop: top L→R, right T→B, bottom R→L, left B→T
          let q = pen.d * P, x = 0, y = 0;
          if (q < W) x = q; else if ((q -= W) < H) { x = W; y = q; }
          else if ((q -= H) < W) { x = W - q; y = H; } else { q -= W; y = H - q; }
          nib.style.transform = `translate(${x}px, ${y}px)`;
        },
        onComplete: () => { gsap.to(nib, { opacity: 0, duration: .3 }); gsap.set(edges, { clearProps: 'transform' }); },
      });
    };
    penLoop($('.frame'), { duration: 1.6 });
    // 2. annotations follow the pen round: each edge's zones/ticks run the same direction
    const along: [string, string][] = [['t', LTR], ['r', TTB], ['b', RTL], ['l', BTT]];
    along.forEach(([c, from], i) => reveal(`.kd .zones.${c}, .kd .ticks.${c}`, from, { duration: .6, delay: .35 + i * .4 }));
    gsap.from('.kd .frame .inner', { opacity: 0, duration: .6, delay: 1.4 });
    gsap.from('.kd .reg', { scale: 0, rotation: -90, duration: .6, ease: 'back.out(2)', stagger: .4, delay: .2 });

    // 3. raster pass over the plate (dots resolve via the cell tween above)
    rasterPass(1.8, .3);

    // 4. dimension lines, crop marks, caption
    reveal('.kd .dim.h', FROM_MID_X, { duration: .8, delay: 1.1, ease: 'power3.out' });
    reveal('.kd .dim.y', FROM_MID_Y, { duration: .8, delay: 1.25, ease: 'power3.out' });
    gsap.from('.kd .crop', { scale: 0, duration: .4, ease: 'power2.out', stagger: .08, delay: 1.9 });
    reveal('.kd figcaption', LTR, { duration: .9, delay: 2 });

    // 5. text blocks, swept in as they enter the viewport
    const blocks = [...el.querySelectorAll<HTMLElement>(
      '.top, .status, .idx, h2, .intro, .lede, .detail, p:has(.mail), tr, .notes, .tb')];
    const fromOf = (b: HTMLElement) => b.matches('.tb') ? DIAG : LTR;
    blocks.forEach((b) => gsap.set(b, { clipPath: fromOf(b) }));
    const born = performance.now();
    const io = new IntersectionObserver((entries) => {
      const hits = entries.filter((e) => e.isIntersecting).map((e) => e.target as HTMLElement)
        .sort((a, b) => blocks.indexOf(a) - blocks.indexOf(b)); // reading order, not callback order
      // the first batch waits for the border pen to get going
      const wait = Math.max(0, .6 - (performance.now() - born) / 1000);
      hits.forEach((b, i) => { io.unobserve(b); reveal(b, fromOf(b), { delay: wait + i * .07 }); });
    }); // any pixel visible → draw (a margin here can strand blocks near a sheet's bottom edge)
    blocks.forEach((b) => io.observe(b));
  }

  const t0 = performance.now();
  const loop = (now: number) => {
    lenis.raf(now);
    checkSheet();
    ht.params.time = (performance.now() - t0) / 1000; ht.render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
