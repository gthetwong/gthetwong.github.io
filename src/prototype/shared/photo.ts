// PROTOTYPE — which image the halftone variants use, and where to crop it.
// ?photo=<name> picks public/photos/<name>.jpg (names come from `npm run photos`);
// no param → DEFAULT_PHOTO. The dev switcher cycles through the manifest ([ / ]).
//
// Cropping: every variant "cover"-fits the photo (fill the canvas, crop the
// overflow) — like CSS object-fit: cover. Centred cropping cuts heads off tall
// photos on wide screens, so each photo gets a focal point, and the crop window
// slides to put it centred across and a third of the way down (rule of thirds),
// clamped so we never sample outside the image.
export const DEFAULT_PHOTO = 'portrait';
// Colour version of the same shot. K swaps to it only in the Process palette
// (CMYK needs colour to separate; the drawing theme stays B&W otherwise).
export const COLOUR_PHOTO = 'img-1583';

// Focal points, 0..1 from the TOP-LEFT of the photo. Tune live with ?focus=x,y
const FOCUS: Record<string, [number, number]> = {
  portrait: [.54, .3], // face
  'img-1583': [.58, .31], // face (same shot, colour)
};

export function photoName(): string {
  return new URLSearchParams(location.search).get('photo') ?? DEFAULT_PHOTO;
}

export function photoUrl(): string {
  return `/photos/${encodeURIComponent(photoName())}.jpg`;
}

export function photoFocus(): [number, number] {
  const q = new URLSearchParams(location.search).get('focus')?.split(',').map(Number);
  if (q?.length === 2 && q.every((n) => n >= 0 && n <= 1)) return [q[0], q[1]];
  return FOCUS[photoName()] ?? [.5, .4]; // unknown photo: slightly above centre
}

export async function photoList(): Promise<string[]> {
  try { return await (await fetch('/photos/manifest.json')).json(); } catch { return []; }
}

// GLSL version of the crop. Needs uniforms uRes (canvas px), uImg (image px) and
// uFocus (from photoFocus()). Textures are uploaded with FLIP_Y, so v=1 is the
// TOP of the photo — hence 1 - focus.y and the 2/3 anchor (2/3 up = 1/3 down).
export const COVER_GLSL = `
vec2 cover(vec2 uv){
  float rs = uRes.x/uRes.y, ri = uImg.x/uImg.y;
  vec2 s = rs > ri ? vec2(1., ri/rs) : vec2(rs/ri, 1.);   // visible fraction per axis
  vec2 f = vec2(uFocus.x, 1. - uFocus.y);
  vec2 o = clamp(f - s * vec2(.5, 2./3.), vec2(0.), vec2(1.) - s);
  return o + uv * s;
}`;

/** Same crop on the CPU (top-left origin), for drawImage: returns [sx, sy, sw, sh]. */
export function coverWindow(imgW: number, imgH: number, viewW: number, viewH: number, focus = photoFocus()) {
  const rv = viewW / viewH, ri = imgW / imgH;
  const cw = rv > ri ? imgW : imgH * rv, ch = rv > ri ? imgW / rv : imgH;
  const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);
  return [clamp(focus[0] * imgW - cw / 2, imgW - cw), clamp(focus[1] * imgH - ch / 3, imgH - ch), cw, ch] as const;
}
