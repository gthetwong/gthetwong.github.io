// PROTOTYPE — the cursor "feel" chosen in the cursor lab (variant I, removed;
// see git 9916aae for the 8 styles compared): a LENS.
//
// Two parts:
//  1. createCursor(): pointer → smoothed position (lag) + an "activity" amount
//     driven by a damped spring, so the effect swells in when you arrive and
//     wobbles out when you leave. Framerate-independent via dt.
//  2. LENS_GLSL: a magnifier. For a dot at p, read the photo from a point
//     pulled toward the cursor: mouse + d * (1 - k·falloff). Reading from closer
//     in = the image looks zoomed. Dots stay put; only the lookup moves.

export const CURSOR_DEFAULTS = {
  radius: 80,   // CSS px, Gaussian falloff width
  strength: 10, // lab units: 60 ≈ 70% zoom at the centre, 10 ≈ 12%
  lag: .7,      // 0 = glued to the pointer … .95 = very floaty
  wobble: .45,  // 0 = settles cleanly … .9 = boingy
};

export function createCursor(opts: Partial<typeof CURSOR_DEFAULTS> = {}) {
  const o = { ...CURSOR_DEFAULTS, ...opts };
  const raw = { x: -9999, y: -9999 };
  const c = { x: -9999, y: -9999, amt: 0, ...o };
  let amtV = 0, inside = false, last = performance.now();

  const attach = (el: HTMLElement) => {
    el.addEventListener('pointermove', (e) => {
      raw.x = e.clientX; raw.y = e.clientY; inside = true;
      if (c.x < -9000) { c.x = raw.x; c.y = raw.y; } // first contact: no fly-in from off-screen
    });
    el.addEventListener('pointerleave', () => { inside = false; });
  };

  // call once per frame
  const update = () => {
    const t = performance.now(); const dt = Math.min((t - last) / 16.67, 3); last = t;
    const k = 1 - Math.pow(c.lag, dt);                    // exponential smoothing
    c.x += (raw.x - c.x) * k; c.y += (raw.y - c.y) * k;
    const damp = 1 - c.wobble * .9;                        // spring: stiffness .12
    amtV += ((Number(inside) - c.amt) * .12 - amtV * damp * .5) * dt; c.amt += amtV * dt;
  };

  return Object.assign(c, { attach, update });
}

// Needs: uniform vec2 uLensPos (canvas px); uniform float uLensAmt, uLensRad (canvas px), uLensStr.
// Returns the photo lookup position for a dot centred at p, and writes heat (0..1).
export const LENS_GLSL = `
uniform vec2 uLensPos; uniform float uLensAmt; uniform float uLensRad; uniform float uLensStr;
vec2 lens(vec2 p, out float heat){
  vec2 d = p - uLensPos;
  float f = exp(-dot(d, d) / (uLensRad * uLensRad)) * uLensAmt;
  heat = clamp(f, 0., 1.);
  return uLensPos + d * (1. - .7 * f * clamp(uLensStr / 60., 0., 1.3));
}`;
