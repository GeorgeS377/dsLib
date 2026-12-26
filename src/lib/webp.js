// Reading WebP, as a Jimp format.
//
// Only reading: covers are always stored as JPEG and icons as PNG, so nothing
// here ever needs to write one.
//
// Jimp has a WebP package of its own, but it finds its decoder by fetching a
// file: URL, which works in a browser and not in Node. This is the same decoder
// (libwebp, compiled to WebAssembly) handed over as bytes read from disk — so
// there is still no native module to compile on the server.
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import decode, { init } from '@jsquash/webp/decode.js';

const require = createRequire(import.meta.url);

// The decoder returns its pixels in a browser ImageData, which Node does not
// have. It only ever constructs one and hands it back.
globalThis.ImageData ??= class ImageData {
  constructor(data, width, height) {
    this.data = data;
    this.width = width;
    this.height = height;
  }
};

let ready;

/** Compile the decoder once, the first time somebody uploads a WebP. */
function prepare() {
  ready ??= fs
    .readFile(require.resolve('@jsquash/webp/codec/dec/webp_dec.wasm'))
    .then((bytes) => WebAssembly.compile(bytes))
    .then((module) => init(module));
  return ready;
}

/** The format plugin, in the shape createJimp() expects. */
export default function webp() {
  return {
    mime: 'image/webp',
    encode() {
      throw new Error('Writing WebP is not supported; covers are stored as JPEG.');
    },
    async decode(buffer) {
      await prepare();
      const { data, width, height } = await decode(buffer);
      return { data: Buffer.from(data.buffer, data.byteOffset, data.byteLength), width, height };
    },
  };
}
