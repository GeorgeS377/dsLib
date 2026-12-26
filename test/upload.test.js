// Cover image storage, and the crop rectangle that can come with it.
//
// The coordinates arrive in hidden fields written by the cropper, so they are
// untrusted input like any other: these tests pin what happens when they are
// malformed, stale, or describe a rectangle off the edge of the image.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { Jimp } from 'jimp';
import {
  imageDimensions,
  parseCropFields,
  storeBrandIcon,
  storeCoverImage,
} from '../src/lib/upload.js';

let uploadDir;
before(() => { uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dslib-upload-')); });
after(() => { fs.rmSync(uploadDir, { recursive: true, force: true }); });

const jpeg = async ({ width = 800, height = 1200 } = {}) =>
  new Jimp({ width, height, color: 0x3366ccff }).getBuffer('image/jpeg', { quality: 80 });

const store = (buffer, crop) =>
  storeCoverImage(buffer, { uploadDir, maxBytes: 5_000_000, crop });

const stored = async (result) =>
  Jimp.read(path.join(uploadDir, 'covers', result.coverPath));

describe('parseCropFields', () => {
  it('reads four coordinates', () => {
    assert.deepEqual(
      parseCropFields({ crop_x: '10', crop_y: '20', crop_w: '30', crop_h: '45' }),
      { x: 10, y: 20, width: 30, height: 45 },
    );
  });

  it('floors fractional coordinates', () => {
    assert.deepEqual(
      parseCropFields({ crop_x: '10.9', crop_y: '0.4', crop_w: '30.7', crop_h: '45.2' }),
      { x: 10, y: 0, width: 30, height: 45 },
    );
  });

  it('reads empty fields as no crop, which is what a scripting-off form sends', () => {
    // The hidden inputs are always submitted; with no script to fill them they
    // arrive empty. Number('') is 0, which is finite — the zero-size check is
    // what stops that reading as a crop of nothing.
    assert.equal(parseCropFields({ crop_x: '', crop_y: '', crop_w: '', crop_h: '' }), null);
  });

  it('returns null when any coordinate is missing, negative, zero-sized or not a number', () => {
    for (const body of [
      {},
      { crop_x: '0', crop_y: '0', crop_w: '10' },
      { crop_x: '-5', crop_y: '0', crop_w: '10', crop_h: '10' },
      { crop_x: '0', crop_y: '0', crop_w: '0', crop_h: '10' },
      { crop_x: 'abc', crop_y: '0', crop_w: '10', crop_h: '10' },
      { crop_x: '0', crop_y: '0', crop_w: '10', crop_h: 'Infinity' },
    ]) {
      assert.equal(parseCropFields(body), null, JSON.stringify(body));
    }
  });
});

describe('storeCoverImage with a crop', () => {
  it('stores only the cropped rectangle, keeping its proportions', async () => {
    // 400x600 out of 800x1200 is 2:3, and below DISPLAY_MAX_WIDTH, so the
    // stored image is the crop at its own size rather than a resize of it.
    const result = await store(await jpeg(), { x: 100, y: 200, width: 400, height: 600 });
    assert.equal(result.ok, true);
    const image = await stored(result);
    assert.equal(image.width, 400);
    assert.equal(image.height, 600);
  });

  it('clamps a rectangle that hangs over the edge', async () => {
    const result = await store(await jpeg({ width: 400, height: 600 }), {
      x: 300, y: 500, width: 400, height: 400,
    });
    assert.equal(result.ok, true);
    const image = await stored(result);
    assert.equal(image.width, 100);
    assert.equal(image.height, 100);
  });

  it('ignores a rectangle that lies entirely outside the image', async () => {
    const result = await store(await jpeg({ width: 400, height: 600 }), {
      x: 5000, y: 5000, width: 100, height: 100,
    });
    assert.equal(result.ok, true);
    const image = await stored(result);
    assert.equal(image.width, 400, 'the whole image should have been kept');
  });

  it('stores the whole image when no crop is given', async () => {
    const result = await store(await jpeg({ width: 400, height: 600 }));
    assert.equal(result.ok, true);
    const image = await stored(result);
    assert.equal(image.width, 400);
  });

  it('still refuses a non-image even when a crop is given', async () => {
    const result = await store(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), {
      x: 0, y: 0, width: 10, height: 10,
    });
    assert.deepEqual(result, { ok: false, reason: 'unsupported_type' });
  });
});

// 40 × 60 pixels, one lossy and one lossless — the two ways a WebP is written.
const WEBP_LOSSY = Buffer.from(
  'UklGRk4AAABXRUJQVlA4IEIAAACwAwCdASooADwAPrVaqE+nJSOiIqgA4BaJZwDS2oAAFRpjHD4MwAD+7L2P9qbFVPO7/oU+zhoDvv43jKS9qEAAAAA=',
  'base64',
);
const WEBP_LOSSLESS = Buffer.from(
  'UklGRiQAAABXRUJQVlA4TBcAAAAvJ8AOAAdQrVIUtP8BICH8Xy9G9D9VAQA=',
  'base64',
);

describe('WebP uploads', () => {
  // The forms have always offered WebP; until this was fixed every one of them
  // was refused as unreadable.
  it('stores a WebP cover, lossy or lossless', async () => {
    for (const buffer of [WEBP_LOSSY, WEBP_LOSSLESS]) {
      const result = await store(buffer);
      assert.equal(result.ok, true, result.reason);
      const image = await stored(result);
      assert.deepEqual([image.width, image.height], [40, 60]);
    }
  });

  it('stores a WebP library icon', async () => {
    const result = await storeBrandIcon(WEBP_LOSSY, { uploadDir, maxBytes: 5_000_000 });
    assert.equal(result.ok, true, result.reason);
  });
});

describe('images that claim to be enormous', () => {
  // A PNG whose header says 30,000 × 30,000. Everything after the header is
  // missing, so if this ever reached the decoder it would be 'unreadable':
  // 'too_many_pixels' is the proof that it was refused from the header alone.
  const bomb = Buffer.alloc(64);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).copy(bomb);
  bomb.write('IHDR', 12, 'latin1');
  bomb.writeUInt32BE(30_000, 16);
  bomb.writeUInt32BE(30_000, 20);

  it('are refused before anything is decoded', async () => {
    assert.deepEqual(await store(bomb), { ok: false, reason: 'too_many_pixels' });
    assert.deepEqual(
      await storeBrandIcon(bomb, { uploadDir, maxBytes: 5_000_000 }),
      { ok: false, reason: 'too_many_pixels' },
    );
  });

  it('reads the size of every accepted format from its header', async () => {
    const png = await new Jimp({ width: 31, height: 47 }).getBuffer('image/png');
    assert.deepEqual(imageDimensions(png), { width: 31, height: 47 });
    assert.deepEqual(imageDimensions(await jpeg({ width: 80, height: 120 })), { width: 80, height: 120 });
    assert.deepEqual(imageDimensions(WEBP_LOSSY), { width: 40, height: 60 });
    assert.deepEqual(imageDimensions(WEBP_LOSSLESS), { width: 40, height: 60 });
  });

  it('calls a file cut off inside its header unreadable, rather than throwing', async () => {
    const cut = (await jpeg()).subarray(0, 40);
    assert.equal(imageDimensions(cut), null);
    assert.deepEqual(await store(cut), { ok: false, reason: 'unreadable' });
  });
});
