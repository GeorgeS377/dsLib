// Cover image handling.
//
// Threat model for an image upload, and what answers each part:
//
//   A script disguised as an image   → the bytes are sniffed for a real image
//                                      signature, not trusted by extension or
//                                      by the Content-Type the client claims.
//   An SVG carrying <script>         → SVG is refused outright. It is a
//                                      document format, not a raster image.
//   A decompression bomb             → the pixel count is read from the file's
//                                      own header and refused *before* anything
//                                      is decoded. 107 KB of PNG can claim
//                                      30,000 × 30,000; decoding that first and
//                                      measuring it afterwards hung the server.
//   Metadata leakage (EXIF GPS from  → every image is re-encoded, so the
//   a phone photo of a book cover)      bytes served are never the bytes
//                                      uploaded and no metadata survives.
//   Path traversal via the filename  → the client filename is discarded
//                                      entirely; the stored name is a UUID.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createJimp } from '@jimp/core';
import jpeg from '@jimp/js-jpeg';
import png from '@jimp/js-png';
import * as cropPlugin from '@jimp/plugin-crop';
import * as resizePlugin from '@jimp/plugin-resize';
import webp from './webp.js';

// Built from parts rather than imported whole, for two reasons. The stock
// build leaves WebP out — the forms offered it, the bytes were recognised, and
// every one was then refused as unreadable. And it brings decoders for BMP,
// GIF and TIFF that nothing here accepts, which is parsing code reachable by
// an upload for no benefit.
const Jimp = createJimp({
  formats: [jpeg, png, webp],
  plugins: [cropPlugin.methods, resizePlugin.methods],
});

/** Formats we accept, by their magic bytes. */
const SIGNATURES = [
  { type: 'image/jpeg', extension: 'jpg', bytes: [0xff, 0xd8, 0xff] },
  { type: 'image/png', extension: 'png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  // WebP is 'RIFF' .... 'WEBP'; the middle four bytes are the file size.
  {
    type: 'image/webp',
    extension: 'webp',
    bytes: [0x52, 0x49, 0x46, 0x46],
    offsetBytes: { offset: 8, values: [0x57, 0x45, 0x42, 0x50] },
  },
];

/** Longest edge of the stored display image, and of the grid thumbnail. */
export const DISPLAY_MAX_WIDTH = 600;
export const THUMB_MAX_WIDTH = 240;

/**
 * Refuse anything whose decoded dimensions are absurd for a book cover. Every
 * pixel costs four bytes once decoded, so this is also the memory ceiling:
 * about 120 MB. A 12-megapixel phone photo is well inside it.
 */
const MAX_PIXELS = 30_000_000;

/**
 * Identify an image from its leading bytes.
 * @param {Buffer} buffer
 * @returns {{ type: string, extension: string } | null}
 */
export function sniffImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  for (const signature of SIGNATURES) {
    const matches = signature.bytes.every((byte, index) => buffer[index] === byte);
    if (!matches) continue;

    if (signature.offsetBytes) {
      const { offset, values } = signature.offsetBytes;
      const tailMatches = values.every((byte, index) => buffer[offset + index] === byte);
      if (!tailMatches) continue;
    }

    return { type: signature.type, extension: signature.extension };
  }
  return null;
}

/**
 * Width and height as the file's own header states them, without decoding.
 *
 * This is what makes the pixel ceiling a real one: the check has to happen
 * before the decoder allocates, not after.
 *
 * @param {Buffer} buffer Bytes already recognised by sniffImageType.
 * @returns {{ width: number, height: number } | null} null when the header is
 *   truncated or malformed, which the caller treats as unreadable.
 */
export function imageDimensions(buffer) {
  const sniffed = sniffImageType(buffer);
  if (!sniffed) return null;

  try {
    const size = HEADER_READERS[sniffed.extension](buffer);
    return size && size.width > 0 && size.height > 0 ? size : null;
  } catch {
    // Ran off the end of a truncated header.
    return null;
  }
}

const HEADER_READERS = {
  // IHDR is required to be the first chunk, so its place is fixed.
  png: (buffer) => ({ width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }),

  // JPEG has to be walked: the frame header sits after however many metadata
  // segments the camera wrote.
  jpg: (buffer) => {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) return null;
      const marker = buffer[offset + 1];
      // Padding between segments.
      if (marker === 0xff) {
        offset += 1;
        continue;
      }
      // SOF0–SOF15, minus the three in that range that are something else.
      const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isFrame) {
        return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5) };
      }
      offset += 2 + buffer.readUInt16BE(offset + 2);
    }
    return null;
  },

  // Three flavours of WebP, each keeping its size somewhere different.
  webp: (buffer) => {
    const kind = buffer.toString('latin1', 12, 16);
    if (kind === 'VP8 ') {
      return {
        width: buffer.readUInt16LE(26) & 0x3fff,
        height: buffer.readUInt16LE(28) & 0x3fff,
      };
    }
    if (kind === 'VP8L') {
      const bits = buffer.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    if (kind === 'VP8X') {
      return { width: buffer.readUIntLE(24, 3) + 1, height: buffer.readUIntLE(27, 3) + 1 };
    }
    return null;
  },
};

/**
 * Check a buffer and decode it — the half of the job a cover and an icon share.
 * @returns {Promise<{ ok: true, image: object } | { ok: false, reason: string }>}
 */
async function decodeImage(buffer, maxBytes) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return { ok: false, reason: 'empty' };
  if (buffer.length > maxBytes) return { ok: false, reason: 'too_large' };

  // Check the bytes, not the claimed type. An SVG, a PDF, a zip or a script
  // simply does not match any signature here.
  if (!sniffImageType(buffer)) return { ok: false, reason: 'unsupported_type' };

  const size = imageDimensions(buffer);
  if (!size) return { ok: false, reason: 'unreadable' };
  if (size.width * size.height > MAX_PIXELS) return { ok: false, reason: 'too_many_pixels' };

  try {
    return { ok: true, image: await Jimp.read(buffer) };
  } catch {
    // Well-formed header, corrupt body.
    return { ok: false, reason: 'unreadable' };
  }
}

/**
 * Trim a requested rectangle to the image. A rectangle that overhangs is cut
 * back, and one that misses entirely is dropped: these coordinates come from a
 * hidden field, and a stale or mangled one should not stand between a
 * librarian and a cover.
 * @returns {boolean} whether anything was cropped
 */
function applyCrop(image, rectangle) {
  if (!rectangle) return false;
  const left = Math.min(rectangle.x, image.width);
  const top = Math.min(rectangle.y, image.height);
  const w = Math.min(rectangle.width, image.width - left);
  const h = Math.min(rectangle.height, image.height - top);
  if (w < 1 || h < 1) return false;
  image.crop({ x: left, y: top, w, h });
  return true;
}

/**
 * Read a crop rectangle out of submitted form fields.
 *
 * The four values are written by the cropper into hidden inputs, so they are
 * untrusted like anything else off a form. Anything that is not four usable
 * numbers reads as "no crop asked for" rather than as an error — see
 * storeCoverImage for why that is the right answer here.
 *
 * @returns {{ x: number, y: number, width: number, height: number } | null}
 */
export function parseCropFields(body) {
  const read = (name) => Number(body?.[name]);
  const [x, y, width, height] = ['crop_x', 'crop_y', 'crop_w', 'crop_h'].map(read);

  if (![x, y, width, height].every(Number.isFinite)) return null;
  if (x < 0 || y < 0 || width <= 0 || height <= 0) return null;

  return {
    x: Math.floor(x),
    y: Math.floor(y),
    width: Math.floor(width),
    height: Math.floor(height),
  };
}

/**
 * Validate and store a cover image, writing a display copy and a thumbnail.
 *
 * @param {Buffer} buffer Raw uploaded bytes.
 * @param {object} options
 * @param {string} options.uploadDir Base upload directory (covers/ is created inside).
 * @param {number} options.maxBytes
 * @param {{ x: number, y: number, width: number, height: number }} [options.crop]
 *   Rectangle in source pixels to keep. Omit to store the whole image.
 * @returns {Promise<{ ok: true, coverPath: string, thumbPath: string } | { ok: false, reason: string }>}
 */
export async function storeCoverImage(buffer, { uploadDir, maxBytes, crop }) {
  const decoded = await decodeImage(buffer, maxBytes);
  if (!decoded.ok) return decoded;
  const { image } = decoded;

  // With no usable rectangle the whole image is stored, which is always a
  // defensible thing to do; an error here is not.
  applyCrop(image, crop);

  const coversDir = path.join(uploadDir, 'covers');
  await fs.mkdir(coversDir, { recursive: true, mode: 0o750 });

  // The stored name comes from randomUUID, never from the upload. A filename
  // of '../../etc/passwd' or 'x.php' therefore cannot influence where or what
  // we write.
  const id = crypto.randomUUID();
  const coverName = `${id}.jpg`;
  const thumbName = `${id}-thumb.jpg`;

  try {
    // Re-encoding is what strips EXIF (including GPS coordinates from a phone
    // photo) and guarantees the served bytes are ours, not the uploader's.
    const display = image.clone();
    if (display.width > DISPLAY_MAX_WIDTH) {
      display.resize({ w: DISPLAY_MAX_WIDTH });
    }
    await fs.writeFile(
      path.join(coversDir, coverName),
      await display.getBuffer('image/jpeg', { quality: 82 }),
      { mode: 0o640 },
    );

    // From the display copy, not the original: shrinking a 12-megapixel photo
    // is the slow part, and there is no reason to do it twice.
    const thumb = display.clone();
    if (thumb.width > THUMB_MAX_WIDTH) {
      thumb.resize({ w: THUMB_MAX_WIDTH });
    }
    await fs.writeFile(
      path.join(coversDir, thumbName),
      await thumb.getBuffer('image/jpeg', { quality: 78 }),
      { mode: 0o640 },
    );
  } catch (error) {
    // Do not leave half an upload behind.
    await removeCoverFiles(uploadDir, coverName, thumbName);
    return { ok: false, reason: 'write_failed', error };
  }

  return { ok: true, coverPath: coverName, thumbPath: thumbName };
}

/**
 * Read a cover that is waiting out a rejected form.
 *
 * When the server refuses a book form it re-renders with everything that was
 * typed, but a browser will never re-populate a file input — a page could
 * otherwise preload a file off disk and steal it on submit. So the cover is
 * stored at the moment of rejection and only its filenames come back, in
 * hidden fields.
 *
 * Which means these names arrive from a form and are untrusted like anything
 * else off a browser. isSafeStoredName's UUID shape is what stops one naming
 * a file outside covers/; anything else reads as no pending cover at all.
 *
 * @returns {{ coverPath: string, thumbPath: string } | null}
 */
export function pendingCoverFrom(body) {
  const coverPath = body?.pending_cover;
  const thumbPath = body?.pending_thumb;
  if (!isSafeStoredName(coverPath) || !isSafeStoredName(thumbPath)) return null;
  return { coverPath, thumbPath };
}

/**
 * Delete stored cover files. Each name is checked to be a bare filename, so a
 * value that somehow arrived from elsewhere cannot delete outside the covers
 * directory.
 */
export async function removeCoverFiles(uploadDir, ...names) {
  const coversDir = path.join(uploadDir, 'covers');
  for (const name of names) {
    if (!isSafeStoredName(name)) continue;
    try {
      await fs.unlink(path.join(coversDir, name));
    } catch {
      // Already gone, which is the state we wanted.
    }
  }
}

/*
  The library's own icon.
  ------------------------------------------------------------------------

  Same threat model as a cover, same answers — so the same pipeline, rather
  than a second one that would have to be audited separately. Three
  differences, each for a reason:

    * PNG output at fixed square sizes, because this is a favicon and a mark
      in a bar, both of which are drawn at a known size.
    * With no crop rectangle the image is squared off centre-first. A cover
      may legitimately be any shape; an icon squashed to fit is just wrong,
      and somebody with scripting off never sends a rectangle.
    * Its own name shape, and its own guard. isSafeStoredName is what keeps a
      submitted cover field from naming a file outside covers/; widening it
      to .png would let a cover name an icon and an icon name a cover.
*/

/** Square sizes written for every stored icon: favicon, touch icon, large. */
export const BRAND_ICON_SIZES = [32, 180, 512];

/** The file that backs one stored icon at one size. */
export function brandIconFile(iconName, size) {
  return iconName.replace(/\.png$/, `-${size}.png`);
}

/**
 * Validate and store the library's icon, writing one square PNG per size in
 * BRAND_ICON_SIZES.
 *
 * @param {Buffer} buffer Raw uploaded bytes.
 * @param {object} options
 * @param {string} options.uploadDir Base upload directory (icons/ is created inside).
 * @param {number} options.maxBytes
 * @param {{ x: number, y: number, width: number, height: number }} [options.crop]
 *   Rectangle in source pixels to keep. Omit to square the image off centre.
 * @returns {Promise<{ ok: true, iconName: string } | { ok: false, reason: string }>}
 */
export async function storeBrandIcon(buffer, { uploadDir, maxBytes, crop }) {
  const decoded = await decodeImage(buffer, maxBytes);
  if (!decoded.ok) return decoded;
  const { image } = decoded;

  // A rectangle left with no area falls through to the centre square.
  const squared = applyCrop(image, crop);

  // Centre square: whichever edge is shorter becomes both.
  if (!squared && image.width !== image.height) {
    const edge = Math.min(image.width, image.height);
    image.crop({
      x: Math.floor((image.width - edge) / 2),
      y: Math.floor((image.height - edge) / 2),
      w: edge,
      h: edge,
    });
  }

  const dir = path.join(uploadDir, 'icons');
  await fs.mkdir(dir, { recursive: true, mode: 0o750 });

  const iconName = `${crypto.randomUUID()}.png`;
  const written = [];

  try {
    for (const size of BRAND_ICON_SIZES) {
      const variant = image.clone();
      // Never upscale: a 64px logo blown up to 512 is worse than a small one.
      if (variant.width > size) variant.resize({ w: size, h: size });
      const file = brandIconFile(iconName, size);
      await fs.writeFile(path.join(dir, file), await variant.getBuffer('image/png'), {
        mode: 0o640,
      });
      written.push(file);
    }
  } catch (error) {
    await removeFiles(dir, written);
    return { ok: false, reason: 'write_failed', error };
  }

  return { ok: true, iconName };
}

/** Delete every size of a stored icon. Quiet about files already gone. */
export async function removeBrandIcon(uploadDir, iconName) {
  if (!isSafeIconName(iconName)) return;
  await removeFiles(
    path.join(uploadDir, 'icons'),
    BRAND_ICON_SIZES.map((size) => brandIconFile(iconName, size)),
  );
}

/** Unlink a list of bare filenames inside one directory, ignoring absences. */
async function removeFiles(dir, names) {
  for (const name of names) {
    try {
      await fs.unlink(path.join(dir, name));
    } catch {
      // Already gone, which is the state we wanted.
    }
  }
}

/**
 * A stored icon filename: the UUID form storeBrandIcon writes, and nothing
 * else. The per-size files derive from it, so this is the only shape that
 * ever needs to survive a round trip through the database or a form.
 */
export function isSafeIconName(name) {
  if (typeof name !== 'string' || name.length === 0 || name.length > 100) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/.test(name);
}

/**
 * A stored cover filename: the UUID form this module writes, and nothing
 * else. Rejects separators, traversal and absolute paths.
 */
export function isSafeStoredName(name) {
  if (typeof name !== 'string' || name.length === 0 || name.length > 100) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(-thumb)?\.jpg$/.test(name);
}

// Note: there is no stream-reading helper here. @fastify/multipart is
// registered with attachFieldsToBody: 'keyValues' (see src/app.js), which
// hands the handler a Buffer already capped at limits.fileSize — and, more
// importantly, populates request.body in time for the CSRF preHandler to find
// its token.
