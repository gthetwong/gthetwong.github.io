// PROTOTYPE — "colour by area" for the pen-and-ink (sketch) plate.
//
// Goal: split a photo into flat areas and fill each with that area's AVERAGE
// colour (like an illustrator blocking in washes before inking). A shader can't
// do this alone: averaging over an area needs to know where the area is, which
// is a global question. So it's done once per photo on the CPU, into a small
// canvas the shader samples as a second texture.
//
// Pipeline (all on a ~480px-wide copy, so it takes tens of ms):
//  1. blur      — box blur, so skin pores / fabric weave don't become areas
//  2. k-means   — cluster every pixel's colour into K groups ("paints")
//  3. clean-up  — 3×3 majority vote removes single-pixel speckle
//  4. areas     — flood-fill connected pixels of the same cluster → areas
//  5. merge     — tiny areas are absorbed by a neighbouring big one
//  6. average   — each area is painted with the mean of its blurred colours
// The shader then draws an outline wherever neighbouring fill colours differ.

// The tuned look ("painterly"). Tweak here, or pass overrides per call.
export const PAINTERLY = {
  width: 480,      // working resolution (px). Higher = finer areas, slower
  paints: 14,      // k-means clusters: how many distinct "paints" are mixed
  blurRadius: 3,   // box blur radius (px at working res)
  blurPasses: 2,   // blur repeats; 2-3 ≈ Gaussian. More = bigger, calmer areas
  minArea: .002,   // smallest area kept, as a fraction of the image; smaller merge away
};
export type PainterlyOptions = typeof PAINTERLY;

// Everything the painterly plate needs from one pass over the photo:
//  canvas — flat averaged-colour areas (the washes; uploaded as a texture)
//  area   — area id per working pixel (vectorize.ts traces outlines from it)
//  tone   — 0..1 darkness per working pixel, levelled (vectorize.ts hatches it)
export interface Painted { canvas: HTMLCanvasElement; w: number; h: number; area: Int32Array; tone: Float32Array }

export function colourAreas(img: HTMLImageElement, opts: Partial<PainterlyOptions> = {}): HTMLCanvasElement {
  return paintAreas(img, opts).canvas;
}

export function paintAreas(img: HTMLImageElement, opts: Partial<PainterlyOptions> = {}): Painted {
  const { width, paints: K, blurRadius: R, blurPasses, minArea } = { ...PAINTERLY, ...opts };
  const w = width, h = Math.round(width * img.naturalHeight / img.naturalWidth), n = w * h;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;

  // 1. blur: separable box blur, repeated (2-3 passes ≈ a soft Gaussian)
  let rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { rgb[i * 3] = px[i * 4]; rgb[i * 3 + 1] = px[i * 4 + 1]; rgb[i * 3 + 2] = px[i * 4 + 2]; }
  const blur1D = (src: Float32Array, horizontal: boolean) => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, c = 0;
      for (let d = -R; d <= R; d++) {
        const xx = horizontal ? x + d : x, yy = horizontal ? y : y + d;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = (yy * w + xx) * 3; r += src[j]; g += src[j + 1]; b += src[j + 2]; c++;
      }
      const i = (y * w + x) * 3; out[i] = r / c; out[i + 1] = g / c; out[i + 2] = b / c;
    }
    return out;
  };
  for (let pass = 0; pass < blurPasses; pass++) rgb = blur1D(blur1D(rgb, true), false);

  // 2. k-means on a sample of pixels, then assign every pixel to its nearest centre.
  //    Deterministic seeding (evenly spaced pixels) so the result never changes between loads.
  const cent = new Float32Array(K * 3);
  for (let k = 0; k < K; k++) { const i = Math.floor((k + .5) / K * n) * 3; cent.set([rgb[i], rgb[i + 1], rgb[i + 2]], k * 3); }
  const nearest = (i: number) => {
    let best = 0, bd = Infinity;
    for (let k = 0; k < K; k++) {
      const dr = rgb[i] - cent[k * 3], dg = rgb[i + 1] - cent[k * 3 + 1], db = rgb[i + 2] - cent[k * 3 + 2];
      const d = dr * dr * .3 + dg * dg * .59 + db * db * .11; // weight by how much each channel matters to the eye
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  };
  const step = Math.max(1, Math.floor(n / 6000));
  for (let it = 0; it < 10; it++) {
    const sum = new Float64Array(K * 4);
    for (let p = 0; p < n; p += step) {
      const k = nearest(p * 3);
      sum[k * 4] += rgb[p * 3]; sum[k * 4 + 1] += rgb[p * 3 + 1]; sum[k * 4 + 2] += rgb[p * 3 + 2]; sum[k * 4 + 3]++;
    }
    for (let k = 0; k < K; k++) if (sum[k * 4 + 3]) for (let c = 0; c < 3; c++) cent[k * 3 + c] = sum[k * 4 + c] / sum[k * 4 + 3];
  }
  let lab = new Int32Array(n);
  for (let p = 0; p < n; p++) lab[p] = nearest(p * 3);

  // 3. majority vote in each 3×3 neighbourhood (removes isolated pixels)
  const vote = new Int32Array(n); const cnt = new Int32Array(K);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    cnt.fill(0);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy));
      cnt[lab[yy * w + xx]]++;
    }
    let best = lab[y * w + x]; for (let k = 0; k < K; k++) if (cnt[k] > cnt[best]) best = k;
    vote[y * w + x] = best;
  }
  lab = vote;

  // 4. connected areas: flood fill (4-neighbour) over same-cluster pixels
  const area = new Int32Array(n).fill(-1); const sizes: number[] = [];
  const stack = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    if (area[s] >= 0) continue;
    const id = sizes.length; let top = 0, size = 0; stack[top++] = s; area[s] = id;
    while (top) {
      const p = stack[--top]; size++;
      const x = p % w, y = (p - x) / w;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (const q of nb) if (q >= 0 && area[q] < 0 && lab[q] === lab[p]) { area[q] = id; stack[top++] = q; }
    }
    sizes.push(size);
  }

  // 5. merge specks: pixels of tiny areas repeatedly take a big neighbour's area
  const minSize = n * minArea;
  for (let p = 0; p < n; p++) if (sizes[area[p]] < minSize) area[p] = -1;
  for (let pass = 0, left = 1; left && pass < 200; pass++) {
    left = 0; const next = area.slice();
    for (let p = 0; p < n; p++) {
      if (area[p] >= 0) continue;
      const x = p % w, y = (p - x) / w;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      const got = nb.find((q) => q >= 0 && area[q] >= 0);
      if (got !== undefined) next[p] = area[got]; else left++;
    }
    area.set(next);
  }

  // 6. paint each area with its average colour
  const acc = new Float64Array(sizes.length * 4);
  for (let p = 0; p < n; p++) {
    const a = Math.max(0, area[p]);
    acc[a * 4] += rgb[p * 3]; acc[a * 4 + 1] += rgb[p * 3 + 1]; acc[a * 4 + 2] += rgb[p * 3 + 2]; acc[a * 4 + 3]++;
  }
  for (let p = 0; p < n; p++) {
    const a = Math.max(0, area[p]), c = acc[a * 4 + 3] || 1;
    px[p * 4] = acc[a * 4] / c; px[p * 4 + 1] = acc[a * 4 + 1] / c; px[p * 4 + 2] = acc[a * 4 + 2] / c; px[p * 4 + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);

  // tone for hatching: darkness of the blurred photo, with the same levels the
  // shader uses (light tones pushed to paper so highlights stay unhatched)
  const tone = new Float32Array(n);
  for (let p = 0; p < n; p++) {
    const dark = 1 - (rgb[p * 3] * .299 + rgb[p * 3 + 1] * .587 + rgb[p * 3 + 2] * .114) / 255;
    const t = Math.min(1, Math.max(0, (dark - .2) / .75)); tone[p] = t * t * (3 - 2 * t);
  }
  for (let p = 0; p < n; p++) if (area[p] < 0) area[p] = 0;
  return { canvas: cv, w, h, area, tone };
}
