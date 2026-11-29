"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const CM = require("../src/cm.js");

test("cmFromPx converts pixels to centimeters", () => {
  assert.ok(Math.abs(CM.cmFromPx(300, 300) - 2.54) < 1e-9);
  assert.ok(Math.abs(CM.cmFromPx(96, 96) - 2.54) < 1e-9);
  assert.ok(Math.abs(CM.cmFromPx(600, 300) - 5.08) < 1e-9);
});

test("pxFromCm converts centimeters to pixels", () => {
  assert.ok(Math.abs(CM.pxFromCm(2.54, 300) - 300) < 1e-9);
  assert.equal(CM.pxFromCm(10, 300), 1181.1023622047244);
});

test("computeTargetScale downsamples so the limiting dimension matches the target", () => {
  const t = CM.computeTargetScale(4000, 3000, 300, 10, 15);
  assert.ok(Math.abs(t.curWcm - 33.867) < 0.01);
  assert.ok(Math.abs(t.curHcm - 25.4) < 0.01);
  assert.ok(Math.abs(t.scale - 15 / 25.4) < 1e-9);
  assert.equal(t.height, 1772);
  assert.equal(t.frameH, 1772);
  assert.equal(t.frameW, 1181);
  assert.ok(t.width > t.frameW);
});

test("computeTargetScale upsamples a small image to reach the target", () => {
  const t = CM.computeTargetScale(100, 100, 96, 10, 10);
  assert.ok(t.width >= 378);
  assert.ok(t.height >= 378);
  assert.equal(t.frameW, 378);
  assert.equal(t.frameH, 378);
});

test("computeTargetScale never produces a frame larger than the image", () => {
  const t = CM.computeTargetScale(500, 400, 150, 20, 20);
  assert.ok(t.frameW <= t.width);
  assert.ok(t.frameH <= t.height);
  assert.ok(t.width >= CM.pxFromCm(20, 150) - 1);
  assert.ok(t.height >= CM.pxFromCm(20, 150) - 1);
});
