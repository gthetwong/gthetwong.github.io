// PROTOTYPE — real pen strokes for the painterly plate.
//
// Why: a fragment shader colours each pixel independently, so it can only
// FADE lines in place. A drawn line grows from one end, along its length, and
// that needs the line to exist as a path. So the ink is vectorised on the CPU
// (from paintAreas() in regions.ts) and drawn as SVG strokes over the canvas;
// the shader keeps only the colour washes.
//
//  outlines  — boundaries between colour areas, traced into polylines:
//              1. every pixel edge between two different areas = a unit segment
//              2. segments chained into polylines; chains break at junctions
//                 (where 3+ areas meet) — exactly where a hand lifts the pen
//              3. simplified (Ramer–Douglas–Peucker) then smoothed (Chaikin),
//                 so pixel staircases become flowing curves
//  hatching  — for each tone band, parallel lines across the image; the parts
//              that fall inside the band become strokes, with a slight wobble.
//              One path per line, so a line's pieces are drawn in order by one
//              continuous pen movement.
//
// Animation trick: pathLength="1" + stroke-dasharray "1 1": dashoffset 1 hides
// the stroke, 0 shows it, and in between it's drawn from its first point
// onward. Multi-piece paths draw piece after piece (moves cost no length).

import type { Painted } from './regions';

export interface Stroke { d: string; len: number }
export interface InkPlan { w: number; h: number; outlines: Stroke[]; hatches: Stroke[][] }

type Pt = [number, number];

const rdp = (pts: Pt[], eps: number): Pt[] => {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
  let far = 0, fi = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L;
    if (d > far) { far = d; fi = i; }
  }
  if (far <= eps) return [pts[0], pts[pts.length - 1]];
  return [...rdp(pts.slice(0, fi + 1), eps).slice(0, -1), ...rdp(pts.slice(fi), eps)];
};

const chaikin = (pts: Pt[], iters: number): Pt[] => {
  for (let k = 0; k < iters && pts.length > 2; k++) {
    const out: Pt[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      out.push([x0 * .75 + x1 * .25, y0 * .75 + y1 * .25], [x0 * .25 + x1 * .75, y0 * .25 + y1 * .75]);
    }
    out.push(pts[pts.length - 1]); pts = out;
  }
  return pts;
};

const lenOf = (pts: Pt[]) => pts.reduce((s, p, i) => i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);
const toD = (pts: Pt[]) => 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L');

export function traceOutlines({ area, w, h }: Painted, minLen = 10): Stroke[] {
  const W1 = w + 1, NN = W1 * (h + 1);
  const nb = new Int32Array(NN * 4).fill(-1), deg = new Uint8Array(NN);
  const link = (a: number, b: number) => { nb[a * 4 + deg[a]++] = b; nb[b * 4 + deg[b]++] = a; };
  // 1. unit segments on the pixel-corner grid wherever neighbouring areas differ
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (x < w - 1 && area[i] !== area[i + 1]) link(y * W1 + x + 1, (y + 1) * W1 + x + 1);
    if (y < h - 1 && area[i] !== area[i + w]) link((y + 1) * W1 + x, (y + 1) * W1 + x + 1);
  }
  // 2. chain into polylines
  const seen = new Set<number>();
  const ek = (a: number, b: number) => a < b ? a * NN + b : b * NN + a;
  const chains: number[][] = [];
  const walk = (start: number, next: number) => {
    const out = [start]; let prev = start, cur = next; seen.add(ek(start, next));
    for (;;) {
      out.push(cur);
      if (deg[cur] !== 2) break;
      let nxt = -1;
      for (let j = 0; j < 2; j++) { const c = nb[cur * 4 + j]; if (c !== prev && !seen.has(ek(cur, c))) nxt = c; }
      if (nxt < 0) break;
      seen.add(ek(cur, nxt)); prev = cur; cur = nxt;
    }
    chains.push(out);
  };
  for (let v = 0; v < NN; v++) if (deg[v] && deg[v] !== 2)
    for (let j = 0; j < deg[v]; j++) { const c = nb[v * 4 + j]; if (!seen.has(ek(v, c))) walk(v, c); }
  for (let v = 0; v < NN; v++) if (deg[v] === 2)          // closed loops (no junction on them)
    for (let j = 0; j < 2; j++) { const c = nb[v * 4 + j]; if (!seen.has(ek(v, c))) walk(v, c); }
  // 3. simplify + smooth; a hand starts a stroke at its upper-left end
  const out: Stroke[] = [];
  for (const c of chains) {
    let pts: Pt[] = c.map((k) => [k % W1, (k - k % W1) / W1]);
    pts = chaikin(rdp(pts, .9), 2);
    const len = lenOf(pts); if (len < minLen) continue;
    const [a, b] = [pts[0], pts[pts.length - 1]];
    if (b[0] + b[1] * 1.3 < a[0] + a[1] * 1.3) pts.reverse();
    out.push({ d: toD(pts), len });
  }
  return out.sort((a, b) => b.len - a.len); // big shapes first, details last
}

// Hatch bands: [direction (screen, y down), tone threshold, spacing multiplier, phase]
const BANDS: [Pt, number, number, number][] = [
  [[Math.SQRT1_2, -Math.SQRT1_2], .34, 1, 0],    // 45°, bottom-left → top-right
  [[Math.SQRT1_2, Math.SQRT1_2], .585, 1, 0],    // 135°, top-left → bottom-right
  [[1, 0], .775, 1, .5],                          // horizontal, left → right
  [[Math.SQRT1_2, -Math.SQRT1_2], .925, 1, .5],  // dense 45°, between the first set
];

export function hatchStrokes({ tone, w, h }: Painted, spacing = 5.2, seed = 1): Stroke[][] {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return BANDS.map(([u, thr, mul, phase]) => {
    const sp = spacing * mul, nrm: Pt = [-u[1], u[0]];
    const corners: Pt[] = [[0, 0], [w, 0], [0, h], [w, h]];
    const ns = corners.map((c) => c[0] * nrm[0] + c[1] * nrm[1]), ts = corners.map((c) => c[0] * u[0] + c[1] * u[1]);
    const t0 = Math.min(...ts), t1 = Math.max(...ts), lines: Stroke[] = [];
    for (let o = Math.min(...ns) + sp * phase; o <= Math.max(...ns); o += sp) {
      const amp = .35 + rnd() * .5, freq = .02 + rnd() * .03, ph = rnd() * 6.28; // this line's wobble
      const pieces: Pt[][] = []; let run: Pt[] = [];
      for (let t = t0; t <= t1; t += 2) {
        const wob = Math.sin(t * freq + ph) * amp;
        const x = o * nrm[0] + t * u[0] + wob * nrm[0], y = o * nrm[1] + t * u[1] + wob * nrm[1];
        const xi = x | 0, yi = y | 0;
        const inside = xi >= 0 && yi >= 0 && xi < w && yi < h && tone[yi * w + xi] >= thr;
        if (inside) run.push([x, y]);
        else if (run.length) { if (run.length > 2) pieces.push(run); run = []; }
      }
      if (run.length > 2) pieces.push(run);
      if (!pieces.length) continue;
      const len = pieces.reduce((a, p) => a + lenOf(p), 0);
      lines.push({ d: pieces.map((p) => toD(p.filter((_, i) => i % 2 === 0 || i === p.length - 1))).join(''), len });
    }
    return lines;
  });
}

export function inkPlan(p: Painted): InkPlan {
  return { w: p.w, h: p.h, outlines: traceOutlines(p), hatches: hatchStrokes(p) };
}

// ---- drawing: build the SVG once, then a pen timeline -----------------------
// Timing (seconds from start): outlines 0 → ~1.9 (several "in flight" at once,
// each at pen speed, longest first); hatching bands from 2.0, light band first.
export const INK_TIMING = { outlineWindow: 1.5, penSpeed: 420, hatchStart: 2.0, bandGap: .45, bandWindow: .9, hatchSpeed: 700 };

export function mountInk(svg: SVGSVGElement, plan: InkPlan) {
  const T = INK_TIMING;
  svg.setAttribute('viewBox', `0 0 ${plan.w} ${plan.h}`);
  const path = (s: Stroke) => `<path pathLength="1" d="${s.d}"/>`;
  svg.innerHTML = `<g class="ol">${plan.outlines.map(path).join('')}</g>` +
    plan.hatches.map((b, i) => `<g class="hb hb${i}">${b.map(path).join('')}</g>`).join('');
  type Job = { el: SVGPathElement; t0: number; dur: number; p: number };
  const jobs: Job[] = [];
  const els = svg.querySelectorAll<SVGPathElement>('path'); let k = 0;
  const N = plan.outlines.length;
  plan.outlines.forEach((s, i) => jobs.push({ el: els[k++], t0: T.outlineWindow * Math.pow(i / Math.max(1, N), .7),
    dur: Math.min(.9, Math.max(.08, s.len / T.penSpeed)), p: -1 }));
  plan.hatches.forEach((band, b) => band.forEach((s, j) => jobs.push({ el: els[k++],
    t0: T.hatchStart + b * T.bandGap + T.bandWindow * (j / Math.max(1, band.length)),
    dur: Math.min(.4, Math.max(.05, s.len / T.hatchSpeed)), p: -1 })));

  // stroke widths are in viewBox units; keep them constant in CSS px
  const widths = () => {
    const k = plan.w / (svg.clientWidth || plan.w);
    svg.querySelector('.ol')!.setAttribute('stroke-width', String(1.25 * k));
    svg.querySelectorAll('.hb').forEach((g) => g.setAttribute('stroke-width', String(.85 * k)));
  };
  widths(); new ResizeObserver(widths).observe(svg);

  const set = (j: Job, p: number) => { if (p !== j.p) { j.p = p; j.el.style.strokeDashoffset = String(1 - p); } };
  let raf = 0;
  return {
    /** draw everything instantly */
    show() { cancelAnimationFrame(raf); jobs.forEach((j) => set(j, 1)); },
    /** pen timeline from blank */
    play() {
      cancelAnimationFrame(raf); jobs.forEach((j) => set(j, 0));
      const start = performance.now();
      const tick = (now: number) => {
        const t = (now - start) / 1000; let busy = false;
        for (const j of jobs) {
          const q = Math.min(1, Math.max(0, (t - j.t0) / j.dur));
          set(j, q * q * (3 - 2 * q)); // a pen eases in and out of a stroke
          if (q < 1) busy = true;
        }
        if (busy) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    },
    duration: Math.max(...jobs.map((j) => j.t0 + j.dur), 0),
  };
}
