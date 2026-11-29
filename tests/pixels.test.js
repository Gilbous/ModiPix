"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const P = require("../src/pixels.js");

function makeImage(width, height, fill) {
  const img = P.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      const px = fill(x, y);
      img.data[o] = px[0];
      img.data[o + 1] = px[1];
      img.data[o + 2] = px[2];
      img.data[o + 3] = px.length > 3 ? px[3] : 255;
    }
  }
  return img;
}

function pixel(img, x, y) {
  const o = (y * img.width + x) * 4;
  return [img.data[o], img.data[o + 1], img.data[o + 2], img.data[o + 3]];
}

test("createImageData has correct size and opaque-less buffer", () => {
  const img = P.createImageData(3, 2);
  assert.equal(img.width, 3);
  assert.equal(img.height, 2);
  assert.equal(img.data.length, 3 * 2 * 4);
});

test("clone is independent from source", () => {
  const img = makeImage(2, 2, () => [10, 20, 30]);
  const copy = P.clone(img);
  copy.data[0] = 200;
  assert.equal(img.data[0], 10);
  assert.equal(copy.data[0], 200);
});

test("brightness shifts all channels and clamps at 255", () => {
  const img = makeImage(1, 1, () => [100, 250, 10]);
  P.applyBrightness(img, 100);
  assert.deepEqual(pixel(img, 0, 0).slice(0, 3), [255, 255, 255]);
  const img2 = makeImage(1, 1, () => [100, 100, 100]);
  P.applyBrightness(img2, -100);
  assert.deepEqual(pixel(img2, 0, 0).slice(0, 3), [0, 0, 0]);
});

test("contrast 0 is identity, positive increases distance from mid gray", () => {
  const img = makeImage(2, 1, (x) => (x === 0 ? [100, 100, 100] : [200, 200, 200]));
  const before = pixel(img, 0, 0)[0];
  const after = pixel(img, 1, 0)[0];
  const copy = P.clone(img);
  P.applyContrast(copy, 0);
  assert.deepEqual(pixel(copy, 0, 0), pixel(img, 0, 0));
  P.applyContrast(img, 100);
  assert.ok(pixel(img, 0, 0)[0] < before);
  assert.ok(pixel(img, 1, 0)[0] > after);
});

test("saturation -100 gives grayscale, 0 is identity", () => {
  const img = makeImage(1, 1, () => [200, 100, 50]);
  P.applySaturation(img, -100);
  const [r, g, b] = pixel(img, 0, 0);
  assert.ok(Math.abs(r - g) <= 1 && Math.abs(g - b) <= 1);
  const img2 = makeImage(1, 1, () => [200, 100, 50]);
  const orig = pixel(img2, 0, 0);
  P.applySaturation(img2, 0);
  assert.deepEqual(pixel(img2, 0, 0), orig);
});

test("grayscale produces r == g == b", () => {
  const img = makeImage(2, 2, (x, y) => [x * 200, y * 200, 77]);
  P.applyGrayscale(img);
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      const [r, g, b] = pixel(img, x, y);
      assert.equal(r, g);
      assert.equal(g, b);
    }
  }
});

test("sepia applies the sepia matrix and keeps alpha", () => {
  const img = makeImage(1, 1, () => [200, 100, 50, 128]);
  P.applySepia(img);
  const [r, g, b, a] = pixel(img, 0, 0);
  assert.ok(Math.abs(r - 165) <= 1);
  assert.ok(Math.abs(g - 147) <= 1);
  assert.ok(Math.abs(b - 114) <= 1);
  assert.ok(r > g && g > b);
  assert.equal(a, 128);
});

test("invert negates channels but keeps alpha", () => {
  const img = makeImage(1, 1, () => [0, 128, 255, 200]);
  P.applyInvert(img);
  assert.deepEqual(pixel(img, 0, 0), [255, 127, 0, 200]);
});

test("hue rotate by 0 is identity, by 360 is identity", () => {
  const img = makeImage(1, 1, () => [12, 200, 99]);
  const orig = pixel(img, 0, 0);
  P.applyHueRotate(img, 0);
  assert.deepEqual(pixel(img, 0, 0), orig);
  P.applyHueRotate(img, 360);
  const after = pixel(img, 0, 0);
  assert.ok(Math.abs(after[0] - orig[0]) <= 1);
  assert.ok(Math.abs(after[1] - orig[1]) <= 1);
  assert.ok(Math.abs(after[2] - orig[2]) <= 1);
});

test("gamma 1 is identity, gamma 2 brightens mid gray", () => {
  const img = makeImage(1, 1, () => [128, 128, 128]);
  const copy = P.clone(img);
  P.applyGamma(copy, 1);
  assert.deepEqual(pixel(copy, 0, 0).slice(0, 3), [128, 128, 128]);
  P.applyGamma(img, 2);
  assert.ok(pixel(img, 0, 0)[0] > 128);
});

test("boxBlur spreads a bright center over its neighborhood", () => {
  const img = makeImage(5, 5, (x, y) => (x === 2 && y === 2 ? [255, 0, 0] : [0, 0, 0]));
  const out = P.boxBlur(img, 1);
  const center = pixel(out, 2, 2);
  const near = pixel(out, 1, 1);
  const corner = pixel(out, 0, 0);
  assert.ok(Math.abs(center[0] - 255 / 9) <= 1);
  assert.ok(near[0] > 0);
  assert.equal(corner[0], 0);
  assert.ok(center[0] > corner[0]);
});

test("boxBlur with radius 0 returns an equal copy", () => {
  const img = makeImage(2, 2, () => [5, 6, 7]);
  const out = P.boxBlur(img, 0);
  assert.deepEqual(pixel(out, 0, 0), pixel(img, 0, 0));
});

test("sharpen increases contrast at a step edge", () => {
  const img = makeImage(5, 1, (x) => (x < 2 ? [0, 0, 0] : [255, 255, 255]));
  const before = pixel(img, 2, 0)[0];
  const out = P.sharpen(img, 1);
  assert.ok(pixel(out, 2, 0)[0] >= before);
  const flat = makeImage(3, 3, () => [100, 100, 100]);
  const flatOut = P.sharpen(flat, 1);
  assert.ok(Math.abs(pixel(flatOut, 1, 1)[0] - 100) <= 1);
});

test("vignette darkens corners more than center", () => {
  const img = makeImage(9, 9, () => [200, 200, 200]);
  P.vignette(img, 0.8);
  const center = pixel(img, 4, 4)[0];
  const corner = pixel(img, 0, 0)[0];
  assert.ok(corner < center);
  assert.equal(pixel(img, 4, 4)[0], 200);
});

test("resize halves dimensions and samples correctly", () => {
  const img = makeImage(4, 4, (x, y) => (x < 2 ? [255, 0, 0] : [0, 0, 255]));
  const out = P.resize(img, 2, 2);
  assert.equal(out.width, 2);
  assert.equal(out.height, 2);
  const left = pixel(out, 0, 0);
  const right = pixel(out, 1, 0);
  assert.ok(left[0] > left[2]);
  assert.ok(right[2] > right[0]);
});

test("resize to same size is identity", () => {
  const img = makeImage(2, 2, (x, y) => [x * 100, y * 100, 33]);
  const out = P.resize(img, 2, 2);
  assert.deepEqual(pixel(out, 1, 1), pixel(img, 1, 1));
});

test("flipHorizontal mirrors pixels", () => {
  const img = makeImage(3, 1, (x) => [x * 80, 0, 0]);
  const out = P.flipHorizontal(img);
  assert.deepEqual(pixel(out, 0, 0), pixel(img, 2, 0));
  assert.deepEqual(pixel(out, 2, 0), pixel(img, 0, 0));
});

test("flipVertical mirrors rows", () => {
  const img = makeImage(1, 3, (x, y) => [0, y * 80, 0]);
  const out = P.flipVertical(img);
  assert.deepEqual(pixel(out, 0, 0), pixel(img, 0, 2));
});

test("rotate90 four times returns to original, once swaps dimensions", () => {
  const img = makeImage(2, 3, (x, y) => [x * 100, y * 60, 7]);
  const once = P.rotate90(img, 1);
  assert.equal(once.width, 3);
  assert.equal(once.height, 2);
  const four = P.rotate90(img, 4);
  assert.equal(four.width, 2);
  assert.equal(four.height, 3);
  assert.deepEqual(pixel(four, 1, 2), pixel(img, 1, 2));
});

test("rotate90 clockwise maps top-left to top-right", () => {
  const img = makeImage(2, 2, (x, y) => [x * 255, y * 255, 0]);
  const out = P.rotate90(img, 1);
  assert.deepEqual(pixel(out, 1, 0).slice(0, 2), pixel(img, 0, 0).slice(0, 2));
});

test("applyPipeline chains steps that mutate or replace the image", () => {
  const img = makeImage(4, 4, () => [100, 100, 100]);
  const out = P.applyPipeline(img, [
    (im) => P.applyBrightness(im, 50),
    (im) => P.boxBlur(im, 1),
    (im) => P.applyInvert(im),
  ]);
  assert.equal(img.data[0], 100);
  assert.ok(Math.abs(out.data[0] - 27) <= 1, "brightness then invert, got " + out.data[0]);
});

test("index.html references existing local scripts and styles", () => {
  const root = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const refs = [];
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (/^https?:/.test(m[1])) continue;
    refs.push(m[1]);
  }
  assert.ok(refs.length >= 3);
  for (const ref of refs) {
    assert.ok(fs.existsSync(path.join(root, ref)), "missing file: " + ref);
  }
});
