"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const M = require("../src/metadata.js");

function pngChunk(type, data) {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, M.crc32(out, 4, 8 + data.length), false);
  return out;
}

function concat(parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

const PNG_SIG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

function makePng() {
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, 2, false);
  dv.setUint32(4, 2, false);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return concat([PNG_SIG, pngChunk("IHDR", ihdr), pngChunk("IDAT", new Uint8Array([1, 2, 3])), pngChunk("IEND", new Uint8Array(0))]);
}

function pngChunks(bytes) {
  const chunks = [];
  let pos = 8;
  while (pos + 12 <= bytes.length) {
    const len = ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>> 0;
    const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
    chunks.push({ type, start: pos, len, dataStart: pos + 8 });
    pos += 12 + len;
    if (type === "IEND") break;
  }
  return chunks;
}

test("setPngDpi inserts a pHYs chunk right after IHDR", () => {
  const png = makePng();
  const out = new Uint8Array(M.setPngDpi(png.buffer, 300));
  const chunks = pngChunks(out);
  assert.equal(chunks[0].type, "IHDR");
  assert.equal(chunks[1].type, "pHYs");
  const ppm = (out[chunks[1].dataStart] << 24 | out[chunks[1].dataStart + 1] << 16 | out[chunks[1].dataStart + 2] << 8 | out[chunks[1].dataStart + 3]) >>> 0;
  assert.equal(ppm, 11811);
  assert.equal(out[chunks[1].dataStart + 8], 1);
  assert.ok(chunks.some((c) => c.type === "IDAT"));
  assert.equal(chunks[chunks.length - 1].type, "IEND");
});

test("setPngDpi replaces an existing pHYs instead of duplicating it", () => {
  const once = new Uint8Array(M.setPngDpi(makePng().buffer, 300));
  const twice = new Uint8Array(M.setPngDpi(once.buffer, 600));
  const phys = pngChunks(twice).filter((c) => c.type === "pHYs");
  assert.equal(phys.length, 1);
  const ppm = (twice[phys[0].dataStart] << 24 | twice[phys[0].dataStart + 1] << 16 | twice[phys[0].dataStart + 2] << 8 | twice[phys[0].dataStart + 3]) >>> 0;
  assert.equal(ppm, 23622);
});

test("setPngDpi returns non-PNG buffers unchanged", () => {
  const buf = new ArrayBuffer(16);
  assert.equal(M.setPngDpi(buf, 300), buf);
});

test("setJpegDpi patches the density of an existing JFIF APP0 segment", () => {
  const app0 = new Uint8Array(18);
  app0[0] = 0xFF; app0[1] = 0xE0;
  app0[2] = 0x00; app0[3] = 0x10;
  app0.set([0x4A, 0x46, 0x49, 0x46, 0x00], 4);
  app0[9] = 0x01; app0[10] = 0x01;
  app0[11] = 0x00;
  const jpeg = concat([new Uint8Array([0xFF, 0xD8]), app0, new Uint8Array([0xFF, 0xD9])]);
  const out = new Uint8Array(M.setJpegDpi(jpeg.buffer, 300));
  assert.equal(out.length, jpeg.length);
  assert.equal(out[2 + 11], 1);
  assert.equal((out[2 + 12] << 8) | out[2 + 13], 300);
  assert.equal((out[2 + 14] << 8) | out[2 + 15], 300);
});

test("setJpegDpi inserts a JFIF APP0 segment when none exists", () => {
  const jpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xD9]);
  const out = new Uint8Array(M.setJpegDpi(jpeg.buffer, 150));
  assert.equal(out[2], 0xFF);
  assert.equal(out[3], 0xE0);
  assert.equal(String.fromCharCode(out[6], out[7], out[8], out[9], out[10]), "JFIF\0");
  assert.equal(out[13], 1);
  assert.equal((out[14] << 8) | out[15], 150);
  assert.equal(out[out.length - 2], 0xFF);
  assert.equal(out[out.length - 1], 0xD9);
});

test("setJpegDpi returns non-JPEG buffers unchanged", () => {
  const buf = new ArrayBuffer(8);
  assert.equal(M.setJpegDpi(buf, 300), buf);
});

test("crc32 matches the standard check value for '123456789'", () => {
  const data = new Uint8Array([0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39]);
  assert.equal(M.crc32(data, 0, data.length), 0xCBF43926);
});
