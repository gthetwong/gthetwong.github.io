# Painterly filter

Turns a photo into a coloured ink drawing. The photo is split into flat areas, and each area is filled with its own average colour. Ink outlines go around the areas, with pen contours and cross-hatching laid over the top.

It mirrors how Graham paints in real life: block in flat areas of averaged colour, then draw over them. It works on any photo you already have.

First used on Fig. 3 of prototype K (`/prototype?variant=K`, sheet 3). Press **F** there to compare it with plain pen-and-ink.

## How it works

The filter runs in two stages. Stage 1 runs once per photo; stage 2 runs every frame.

### 1. Colour areas (CPU, once per photo)

This stage lives in `src/prototype/shared/regions.ts`, in the function `colourAreas(img, opts?)`. It returns a canvas and takes about 150 ms on a ~480 px working copy.

1. **Blur:** a repeated box blur, so skin pores and fabric weave don't become areas of their own.
2. **K-means:** clusters every pixel's colour into N "paints". The distance is weighted by how sensitive the eye is to each channel (R .3, G .59, B .11). Seeding is deterministic, so the same photo always gives the same result.
3. **Majority vote:** each pixel takes the most common paint in its 3×3 neighbourhood, which removes single-pixel speckle.
4. **Connected areas:** a flood fill groups touching pixels of the same paint into areas. Two separate patches of the same paint stay separate areas, each with its own average.
5. **Merge specks:** areas below the minimum size are absorbed by a neighbouring area.
6. **Average:** each area is painted with the mean of its blurred colours.

This can't happen in a shader. Averaging over an area means knowing where the whole area is, which is a global question, and a fragment shader only sees one pixel at a time.

### 2. Ink (GPU, every frame)

This stage lives in `src/prototype/shared/halftone.ts`, in the function `sketch()` inside the fragment shader. The canvas from stage 1 is passed to `ht.setFill(canvas)` and bound as a second texture on unit 1.

- **Area outlines:** the fill is flat inside each area, so an outline is simply wherever neighbouring fill colours differ. The shader compares 4 samples about 1 px apart.
- **Photo contours:** a Sobel edge detector on the photo's brightness. It keeps facial features that the areas flatten out.
- **Cross-hatching:** each darker tone band adds a hatch direction (45°, then 135°, then horizontal, then a dense 45° pass for near-black). Each line wobbles slightly along its length so it looks hand-drawn.
- **Wash:** the fill colour mixed 62% with the paper colour, so the paper lifts every area and the ink reads clearly.
- **Paper tooth:** the page's paper noise varies the ink pressure.

### 3. Drawn-in animation (real pen strokes)

A shader can only fade lines in place; it can't draw them. A drawn line grows from one end and needs to exist as a path, so on K the ink is vectorised. The code is in `src/prototype/shared/vectorize.ts`: `inkPlan(paintAreas(img))` builds the strokes and `mountInk(svg, plan)` draws them.

- **Outlines:** every pixel edge between two areas becomes a unit segment. Segments are chained into polylines, breaking at junctions where three or more areas meet, which is where a hand lifts the pen. Each polyline is then simplified (Ramer–Douglas–Peucker) and smoothed (Chaikin). Longest strokes are drawn first, starting from their upper-left end.
- **Hatching:** for each tone band there's a set of parallel wobbly lines, keeping only the parts inside the band. Each line is one path, drawn in one direction, light band first.
- **Drawing:** each path has `pathLength="1"` and `stroke-dasharray: 1 1`. A dash offset of 1 hides the stroke and 0 shows it; values in between draw it from its first point. Pen speeds and windows are in `INK_TIMING`.
- **Shader:** in this mode (`vecInk: true`) the shader paints only the washes, which bloom area by area.
- **Size and speed:** for the 1499×2000 photo this gives about 85 outline strokes and 500 hatch lines, vectorised in about 40 ms.

## Settings

### Area settings: `PAINTERLY` in `regions.ts`

These are the current tuned values. Change them in `PAINTERLY`, or pass overrides per call with `colourAreas(img, { paints: 20 })`.

| Setting | Value | Effect |
|---|---|---|
| `width` | 480 | Working resolution. Higher gives finer areas but is slower. |
| `paints` | 14 | Number of distinct colours. More gives more colour steps but busier areas. |
| `blurRadius` | 3 | Box blur radius in pixels at the working resolution. |
| `blurPasses` | 2 | Number of blur repeats. More gives bigger, calmer areas. |
| `minArea` | 0.002 | Smallest area kept, as a fraction of the image (0.2%). Smaller areas merge away. |

Tuning history: the first pass used 8 paints, radius 2 and 2 passes, and was too blotchy. Then 10 paints, radius 3 and 3 passes, which was calm but lost colour steps. The current values are 14 paints, radius 3 and 2 passes.

### Ink settings: shader constants in `sketch()`, `halftone.ts`

| Line (approx.) | Constant | Effect |
|---|---|---|
| `float s = 1.4 * uScale` | Contour sample distance | Larger gives smoother, thicker contours. |
| `smoothstep(.45, 1.1, …)` → `edge` | Contour threshold | Raise it for fewer contour lines. |
| `smoothstep(.2, .95, darkAt(px))` → `tone` | Levels | Pushes light tones to paper, so highlights stay unhatched. |
| `sp = uCell * 1.7` | Hatch spacing | Larger gives sparser hatching. |
| `w = .9 * uScale` | Hatch line width | |
| `.38 / .62 / .8 / .95` | Hatch band thresholds | The tone at which each extra hatch direction kicks in. |
| `smoothstep(.05, .14, dif)` → `outline` | Area outline sensitivity | |
| `max(outline * .9, max(edge, hch))` | Line weights | Outlines vs contours vs hatching. Was `.8 / .9 / .45`, which was too faint over colour. |
| `mix(uPaper, f, .62)` | Wash strength | 1 gives full-strength colour; lower is more watercolour. Lighter washes let the ink lead (was .78). |

## Using it elsewhere

```ts
import { createHalftone } from './shared/halftone';
import { colourAreas } from './shared/regions';

const ht = createHalftone(canvas);
ht.setSource(img);                     // the photo
ht.setFill(colourAreas(img));          // or colourAreas(img, { paints: 20 })
Object.assign(ht.params, { sketch: true, fill: true, tooth: .35 });
ht.render();
```

Photos that work best have clear light and shadow and a few big colour masses. Very busy scenes break into many small areas.

## Status (2026-12-05)

- Tried on Fig. 3, the "Say hello" portrait, in commit `a06de9f`. The vector draw-in animates convincingly, but it loses the facial detail that makes a portrait read, so Fig. 3 went back to halftone.
- Kept as a **side project**. It suits subjects with strong, simple shapes: objects, hands and tools, Graham's old technical drawings (line art), or a standalone tool page. Re-enable it on a K figure with `sketch: true` in `FIGS`.

## Possible next steps

- **Export tool / side project page:** drop in any photo, tweak the settings, watch it get drawn, and save a full-resolution PNG (or the SVG linework).
- **More detail for faces:** also trace the photo's own edges (Sobel → threshold → thin → chain) into strokes, not only the area boundaries.
- **Line weight:** taper strokes at each end and vary width with "pressure", like a real pen.
- **Better colour distance:** cluster in a perceptual colour space (OKLab) rather than weighted RGB, so the paints split along differences the eye notices.
- **Edge-preserving blur:** a bilateral or Kuwahara filter keeps boundaries crisp while still smoothing inside areas. Kuwahara on its own already looks painterly.
