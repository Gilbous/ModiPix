"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

class FakeImageData {
  constructor(data, width, height) {
    this.data = data;
    this.width = width;
    this.height = height;
  }
}
globalThis.ImageData = FakeImageData;

class FakeImage {
  constructor() {
    this.naturalWidth = 4;
    this.naturalHeight = 4;
    this.onload = null;
    this.onerror = null;
  }
  set src(v) {
    setTimeout(() => {
      if (this.onload) this.onload();
    }, 0);
  }
  get src() {
    return "";
  }
}
globalThis.Image = FakeImage;

URL.createObjectURL = () => "blob:fake";
URL.revokeObjectURL = () => {};

class FakeBlob {
  constructor(parts, opts) {
    this.parts = parts;
    this.type = opts && opts.type;
  }
  arrayBuffer() {
    return Promise.resolve(this.parts[0]);
  }
}
globalThis.Blob = FakeBlob;

const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...args) => realSetTimeout(fn, Math.min(ms || 0, 50), ...args);

globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
globalThis.ResizeObserver = class {
  constructor(cb) {
    this.cb = cb;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
};
if (!globalThis.localStorage) {
  globalThis.localStorage = {
    _m: {},
    getItem(k) {
      return Object.prototype.hasOwnProperty.call(this._m, k) ? this._m[k] : null;
    },
    setItem(k, v) {
      this._m[k] = String(v);
    },
  };
}

const winListeners = {};
globalThis.addEventListener = (type, fn) => {
  (winListeners[type] = winListeners[type] || []).push(fn);
};
globalThis.window = globalThis;

const P = require("../src/pixels.js");
globalThis.ModiPixPixels = P;
globalThis.ModiPixHistory = require("../src/history.js");
globalThis.ModiPixCm = require("../src/cm.js");
globalThis.ModiPixMetadata = require("../src/metadata.js");

const elements = {};
const docListeners = {};
const createdAnchors = [];
const createdCanvases = [];

function fire(el, type, ev) {
  const e = ev || {};
  e.type = type;
  if (!e.preventDefault) e.preventDefault = () => {};
  if (!e.stopPropagation) e.stopPropagation = () => {};
  for (const fn of el._listeners[type] || []) fn(e);
}

function makeCanvasCtx(canvas) {
  const ctx = {
    canvas: canvas,
    _img: null,
    getImageData(x, y, w, h) {
      if (ctx._img && ctx._img.width === w && ctx._img.height === h) {
        return new FakeImageData(new Uint8ClampedArray(ctx._img.data), w, h);
      }
      return new FakeImageData(new Uint8ClampedArray(w * h * 4), w, h);
    },
    putImageData(img) {
      if (!(img instanceof FakeImageData)) {
        throw new TypeError("The provided value is not of type 'ImageData'");
      }
      ctx._img = { data: new Uint8ClampedArray(img.data), width: img.width, height: img.height };
    },
    drawImage(src, ...args) {
      if (src instanceof FakeImage) {
        const sw = src.naturalWidth;
        const sh = src.naturalHeight;
        const img = { width: sw, height: sh, data: new Uint8ClampedArray(sw * sh * 4) };
        for (let i = 0; i < sw * sh; i++) {
          img.data[i * 4] = 100;
          img.data[i * 4 + 1] = 100;
          img.data[i * 4 + 2] = 100;
          img.data[i * 4 + 3] = 255;
        }
        const dw = args[2] !== undefined ? args[2] : sw;
        const dh = args[3] !== undefined ? args[3] : sh;
        ctx._img = dw === sw && dh === sh ? img : P.resize(img, dw, dh);
        return;
      }
      const s = src.getContext("2d")._img;
      if (!s) {
        ctx._img = null;
        return;
      }
      let sx = 0;
      let sy = 0;
      let sw = s.width;
      let sh = s.height;
      let dw = sw;
      let dh = sh;
      if (args.length === 5) {
        dw = args[2];
        dh = args[3];
      } else if (args.length === 9) {
        sx = args[0];
        sy = args[1];
        sw = args[2];
        sh = args[3];
        dw = args[6];
        dh = args[7];
      }
      let region = s;
      if (sx !== 0 || sy !== 0 || sw !== s.width || sh !== s.height) {
        region = { width: sw, height: sh, data: new Uint8ClampedArray(sw * sh * 4) };
        for (let y = 0; y < sh; y++) {
          for (let x = 0; x < sw; x++) {
            const so = ((sy + y) * s.width + (sx + x)) * 4;
            const oo = (y * sw + x) * 4;
            for (let k = 0; k < 4; k++) region.data[oo + k] = s.data[so + k];
          }
        }
      }
      ctx._img = dw === region.width && dh === region.height ? region : P.resize(region, dw, dh);
    },
    clearRect() {},
    translate() {},
    rotate() {},
    scale() {},
  };
  return ctx;
}

function makeEl(tag, id) {
  const el = {
    tagName: String(tag).toUpperCase(),
    id: id || "",
    children: [],
    style: {},
    dataset: {},
    className: "",
    classList: {
      _s: new Set(),
      add(c) {
        this._s.add(c);
      },
      remove(c) {
        this._s.delete(c);
      },
      toggle(c, force) {
        const on = force === undefined ? !this._s.has(c) : Boolean(force);
        if (on) this._s.add(c);
        else this._s.delete(c);
        return on;
      },
      contains(c) {
        return this._s.has(c);
      },
    },
    _listeners: {},
    addEventListener(type, fn) {
      (this._listeners[type] = this._listeners[type] || []).push(fn);
    },
    removeEventListener() {},
    dispatchEvent(ev) {
      fire(el, ev.type, ev);
      return true;
    },
    appendChild(c) {
      this.children.push(c);
      return c;
    },
    remove() {},
    click() {
      fire(el, "click", {});
    },
    clientWidth: 800,
    clientHeight: 600,
    hidden: false,
    value: "",
    checked: false,
    disabled: false,
    textContent: "",
    files: null,
  };
  if (tag === "canvas") {
    let w = 300;
    let h = 150;
    const ctx = makeCanvasCtx(el);
    el.getContext = () => ctx;
    Object.defineProperty(el, "width", {
      get() {
        return w;
      },
      set(v) {
        w = v;
        ctx._img = null;
      },
    });
    Object.defineProperty(el, "height", {
      get() {
        return h;
      },
      set(v) {
        h = v;
        ctx._img = null;
      },
    });
    el.toBlob = (cb, type) => {
      el.__toBlobCanvas = true;
      cb(new FakeBlob([new Uint8Array(8).buffer], { type: type || "image/png" }));
    };
  }
  return el;
}

globalThis.document = {
  __els: elements,
  getElementById(id) {
    if (!elements[id]) {
      elements[id] = makeEl(id.indexOf("canvas-") === 0 ? "canvas" : "div", id);
    }
    return elements[id];
  },
  createElement(tag) {
    const el = makeEl(tag);
    if (tag === "a") {
      createdAnchors.push(el);
      el.click = () => {
        el.__clicked = true;
      };
    }
    if (tag === "canvas") createdCanvases.push(el);
    return el;
  },
  querySelectorAll() {
    return [];
  },
  addEventListener(type, fn) {
    (docListeners[type] = docListeners[type] || []).push(fn);
  },
  body: makeEl("body"),
};

require("../src/app.js");

const $ = (id) => elements[id];
const tick = () => new Promise((r) => setTimeout(r, 25));

test("image renders immediately after load, without any window resize", async () => {
  const fileInput = $("file-input");
  fileInput.files = [{ type: "image/png" }];
  fire(fileInput, "change");
  await tick();
  await tick();
  assert.equal($("canvas-wrap").hidden, false);
  const cur = $("canvas-current");
  const img = cur.getContext("2d")._img;
  assert.ok(img, "canvas-current must contain pixels right after load");
  assert.ok(cur.width > 0 && cur.height > 0, "display canvas has a real size");
  assert.equal(img.data[0], 100);
  assert.ok($("dims").textContent.indexOf("px") !== -1, "dims label filled: " + $("dims").textContent);
});

test("filters repaint the canvas in real time, in memory only", async () => {
  const rows = $("filter-list").children;
  const brightness = rows[0].children[1];
  assert.equal(brightness.type, "range");
  brightness.value = "50";
  fire(brightness, "input");
  await tick();
  let img = $("canvas-current").getContext("2d")._img;
  assert.ok(Math.abs(img.data[0] - 228) <= 1, "brightness +50 applied, pixel=" + img.data[0]);

  let invertRow = null;
  for (const row of $("filter-list").children) {
    if (row.children[0] && row.children[0].textContent === "Négatif") {
      invertRow = row;
      break;
    }
  }
  assert.ok(invertRow, "found the Négatif toggle");
  const checkbox = invertRow.children[1];
  checkbox.checked = true;
  fire(checkbox, "change");
  await tick();
  img = $("canvas-current").getContext("2d")._img;
  assert.ok(Math.abs(img.data[0] - 27) <= 1, "invert applied on top, pixel=" + img.data[0]);
});

test("L/H link preserves proportions when only one field changes", async () => {
  const w = $("resize-w");
  const h = $("resize-h");
  w.value = "8";
  fire(w, "input");
  assert.equal(Number(h.value), 8);
  fire($("link-ratio"), "click");
  w.value = "10";
  fire(w, "input");
  assert.equal(Number(h.value), 8);
  fire($("link-ratio"), "click");
  h.value = "6";
  fire(h, "input");
  assert.equal(Number(w.value), 6);
});

test("cm crop prepares a locked frame and applies the exact target size", async () => {
  $("crop-dpi").value = "300";
  $("crop-wcm").value = "10";
  $("crop-hcm").value = "15";
  fire($("crop-toggle"), "click");
  await tick();
  assert.equal($("crop-overlay").hidden, false);
  assert.ok($("dims").textContent.indexOf("@ 300 dpi") !== -1, "dims updated without window resize: " + $("dims").textContent);
  assert.ok($("crop-info").textContent.indexOf("cadre") !== -1);

  $("export-format").value = "image/png";
  fire($("export-btn"), "click");
  await tick();
  const exported = createdCanvases.filter((c) => c.__toBlobCanvas).pop();
  assert.ok(exported, "export produced from a canvas");
  assert.equal(exported.width, 1181);
  assert.equal(exported.height, 1772);
  const anchor = createdAnchors[createdAnchors.length - 1];
  assert.ok(anchor && anchor.__clicked, "download triggered");
  assert.ok(anchor.download.endsWith(".png"), anchor.download);

  fire($("crop-apply"), "click");
  await tick();
  assert.equal($("crop-overlay").hidden, true);
  assert.equal(Number($("resize-w").value), 1181);
  assert.equal(Number($("resize-h").value), 1772);
});

test("zoom changes the displayed size in real time", async () => {
  const before = $("canvas-current").width;
  const z = $("zoom");
  z.value = "200";
  fire(z, "input");
  await tick();
  const after = $("canvas-current").width;
  assert.ok(after > before, "zoom 100%->200%: " + before + "px -> " + after + "px");
});
