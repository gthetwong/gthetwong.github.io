// photos/originals/*  →  public/photos/*.jpg  +  public/photos/manifest.json
//
// Why this exists: anything in public/ is served byte-for-byte, so a raw phone
// photo ships its EXIF block — GPS coordinates, timestamps, camera serial.
// sharp drops all metadata unless you explicitly ask to keep it
// (`.withMetadata()` / `.keepMetadata()`), so re-encoding *is* the scrub.
//
// Also resizes: the halftone throws most detail away, ~2000px long edge is plenty,
// and git keeps every version of every binary forever.
//
// Usage:  npm run photos            (skips outputs newer than their original)
//         npm run photos -- --force (rebuild everything)
import { readdir, mkdir, stat, writeFile, unlink } from 'node:fs/promises';
import { join, parse } from 'node:path';
import sharp from 'sharp';

const IN = 'photos/originals';
const OUT = 'public/photos';
const LONG_EDGE = 2000;
const QUALITY = 82;
const EXT = /\.(jpe?g|png|webp|tiff?|avif|heic|heif)$/i;
const force = process.argv.includes('--force');

// "IMG 2041 (1).JPG" → "img-2041-1"  (URL-safe, used as ?photo=img-2041-1)
const slug = (name) => parse(name).name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

await mkdir(IN, { recursive: true });
await mkdir(OUT, { recursive: true });

const originals = (await readdir(IN)).filter((f) => EXT.test(f));
if (!originals.length) console.log(`No photos in ${IN}/ yet — drop some in and re-run.`);

const made = new Set();
for (const file of originals) {
  const src = join(IN, file);
  const name = slug(file);
  const dest = join(OUT, `${name}.jpg`);
  made.add(`${name}.jpg`);

  if (!force) {
    const out = await stat(dest).catch(() => null);
    if (out && out.mtimeMs > (await stat(src)).mtimeMs) { console.log(`  skip  ${file}`); continue; }
  }
  try {
    const info = await sharp(src)
      .rotate()                       // bake EXIF orientation into pixels before it's stripped
      .resize(LONG_EDGE, LONG_EDGE, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: QUALITY, mozjpeg: true })
      .toFile(dest);                  // no .withMetadata() → EXIF/GPS/XMP/ICC all dropped
    console.log(`  ok    ${file} → ${dest} (${info.width}×${info.height}, ${(info.size / 1024).toFixed(0)} KB)`);
  } catch (e) {
    made.delete(`${name}.jpg`);
    // prebuilt sharp can't always decode HEIC (licensing); export as JPG from Photos instead
    console.warn(`  fail  ${file}: ${e.message}`);
  }
}

// prune outputs whose original was deleted, so public/ mirrors originals/
for (const f of await readdir(OUT)) {
  if (f.endsWith('.jpg') && !made.has(f)) { await unlink(join(OUT, f)); console.log(`  rm    ${f}`); }
}

const manifest = [...made].sort().map((f) => parse(f).name);
await writeFile(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`${manifest.length} photo(s) in ${OUT}/manifest.json`);
