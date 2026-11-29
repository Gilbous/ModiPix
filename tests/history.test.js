"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const History = require("../src/history.js");

test("push sets present and enables no undo initially", () => {
  const h = new History(5);
  assert.equal(h.canUndo(), false);
  assert.equal(h.canRedo(), false);
  h.push("a");
  assert.equal(h.present, "a");
  assert.equal(h.canUndo(), false);
});

test("undo/redo walk through states", () => {
  const h = new History(10);
  h.push("a");
  h.push("b");
  h.push("c");
  assert.equal(h.canUndo(), true);
  assert.equal(h.undo(), "b");
  assert.equal(h.undo(), "a");
  assert.equal(h.canUndo(), false);
  assert.equal(h.undo(), null);
  assert.equal(h.redo(), "b");
  assert.equal(h.redo(), "c");
  assert.equal(h.canRedo(), false);
  assert.equal(h.redo(), null);
});

test("push after undo clears the redo stack", () => {
  const h = new History(10);
  h.push("a");
  h.push("b");
  h.undo();
  h.push("c");
  assert.equal(h.canRedo(), false);
  assert.equal(h.present, "c");
  assert.equal(h.redo(), null);
});

test("limit drops the oldest states", () => {
  const h = new History(2);
  h.push("a");
  h.push("b");
  h.push("c");
  h.push("d");
  assert.equal(h.present, "d");
  assert.equal(h.past.length, 2);
  assert.equal(h.undo(), "c");
  assert.equal(h.undo(), "b");
  assert.equal(h.undo(), null);
});

test("reset clears everything", () => {
  const h = new History(5);
  h.push("a");
  h.push("b");
  h.reset("x");
  assert.equal(h.present, "x");
  assert.equal(h.canUndo(), false);
  assert.equal(h.canRedo(), false);
});
