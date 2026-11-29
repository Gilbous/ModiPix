(function () {
  "use strict";

  const P = window.ModiPixPixels;
  const History = window.ModiPixHistory;

  const FILTERS = [
    { id: "brightness", label: "Luminosité", type: "slider", min: -100, max: 100, step: 1, value: 0, apply: (img, v) => P.applyBrightness(img, v), format: (v) => String(v) },
    { id: "contrast", label: "Contraste", type: "slider", min: -100, max: 100, step: 1, value: 0, apply: (img, v) => P.applyContrast(img, v), format: (v) => String(v) },
    { id: "saturation", label: "Saturation", type: "slider", min: -100, max: 100, step: 1, value: 0, apply: (img, v) => P.applySaturation(img, v), format: (v) => String(v) },
    { id: "gamma", label: "Gamma", type: "slider", min: 0.2, max: 3, step: 0.05, value: 1, apply: (img, v) => P.applyGamma(img, v), format: (v) => v.toFixed(2) },
    { id: "hue", label: "Teinte", type: "slider", min: -180, max: 180, step: 1, value: 0, apply: (img, v) => P.applyHueRotate(img, v), format: (v) => v + "°" },
    { id: "blur", label: "Flou", type: "slider", min: 0, max: 10, step: 0.5, value: 0, apply: (img, v) => P.boxBlur(img, v), format: (v) => v.toFixed(1) },
    { id: "sharpen", label: "Netteté", type: "slider", min: 0, max: 3, step: 0.1, value: 0, apply: (img, v) => P.sharpen(img, v), format: (v) => v.toFixed(1) },
    { id: "vignette", label: "Vignettage", type: "slider", min: 0, max: 1, step: 0.05, value: 0, apply: (img, v) => P.vignette(img, v), format: (v) => v.toFixed(2) },
    { id: "grayscale", label: "N&B", type: "toggle", value: false, apply: (img) => P.applyGrayscale(img), format: (v) => (v ? "oui" : "non") },
    { id: "sepia", label: "Sépia", type: "toggle", value: false, apply: (img) => P.applySepia(img), format: (v) => (v ? "oui" : "non") },
    { id: "invert", label: "Négatif", type: "toggle", value: false, apply: (img) => P.applyInvert(img), format: (v) => (v ? "oui" : "non") },
  ];

  const els = {
    fileInput: document.getElementById("file-input"),
    filterList: document.getElementById("filter-list"),
    resetFilters: document.getElementById("reset-filters"),
    filtersSection: document.getElementById("filters-section"),
    geometrySection: document.getElementById("geometry-section"),
    exportSection: document.getElementById("export-section"),
    historySection: document.getElementById("history-section"),
    cropToggle: document.getElementById("crop-toggle"),
    cropApply: document.getElementById("crop-apply"),
    cropCancel: document.getElementById("crop-cancel"),
    resizeW: document.getElementById("resize-w"),
    resizeH: document.getElementById("resize-h"),
    resizeApply: document.getElementById("resize-apply"),
    exportFormat: document.getElementById("export-format"),
    exportQuality: document.getElementById("export-quality"),
    qualityRow: document.getElementById("quality-row"),
    exportBtn: document.getElementById("export-btn"),
    undo: document.getElementById("undo"),
    redo: document.getElementById("redo"),
    stage: document.getElementById("stage"),
    dropZone: document.getElementById("drop-zone"),
    wrap: document.getElementById("canvas-wrap"),
    originalCanvas: document.getElementById("canvas-original"),
    currentCanvas: document.getElementById("canvas-current"),
    compareTop: document.getElementById("compare-top"),
    cropOverlay: document.getElementById("crop-overlay"),
    cropBox: document.getElementById("crop-box"),
    zoom: document.getElementById("zoom"),
    zoomValue: document.getElementById("zoom-value"),
    compareMode: document.getElementById("compare-mode"),
    compareSlider: document.getElementById("compare-slider"),
    dims: document.getElementById("dims"),
    toolbar: document.getElementById("toolbar"),
  };

  const state = {
    source: null,
    work: null,
    result: null,
    params: defaultParams(),
    history: new History(20),
    zoom: 1,
    scale: 1,
    compare: false,
    cropMode: false,
    crop: null,
    dragging: null,
  };

  function defaultParams() {
    const params = {};
    for (const f of FILTERS) params[f.id] = f.value;
    return params;
  }

  function buildFilterUI() {
    for (const f of FILTERS) {
      const row = document.createElement("div");
      row.className = "filter-row" + (f.type === "toggle" ? " toggle" : "");
      const label = document.createElement("label");
      label.textContent = f.label;
      const input = document.createElement("input");
      const value = document.createElement("span");
      value.className = "value";
      if (f.type === "toggle") {
        input.type = "checkbox";
        input.checked = Boolean(state.params[f.id]);
        input.addEventListener("change", () => {
          state.params[f.id] = input.checked;
          scheduleRecompute();
          pushHistory();
          updateHistoryButtons();
        });
        row.appendChild(label);
        row.appendChild(input);
      } else {
        input.type = "range";
        input.min = f.min;
        input.max = f.max;
        input.step = f.step;
        input.value = f.value;
        value.textContent = f.format(f.value);
        input.addEventListener("input", () => {
          state.params[f.id] = parseFloat(input.value);
          value.textContent = f.format(state.params[f.id]);
          scheduleRecompute();
        });
        input.addEventListener("change", () => {
          pushHistory();
          updateHistoryButtons();
        });
        row.appendChild(label);
        row.appendChild(input);
        row.appendChild(value);
      }
      f.input = input;
      f.valueEl = value;
      els.filterList.appendChild(row);
    }
  }

  function syncFilterUI() {
    for (const f of FILTERS) {
      if (f.type === "toggle") {
        f.input.checked = Boolean(state.params[f.id]);
      } else {
        f.input.value = state.params[f.id];
        f.valueEl.textContent = f.format(state.params[f.id]);
      }
    }
  }

  function snapshot(canvas) {
    return canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
  }

  function restoreCanvas(imageData) {
    const canvas = document.createElement("canvas");
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    canvas.getContext("2d").putImageData(imageData, 0, 0);
    return canvas;
  }

  function cloneCanvas(src) {
    const canvas = document.createElement("canvas");
    canvas.width = src.width;
    canvas.height = src.height;
    canvas.getContext("2d").drawImage(src, 0, 0);
    return canvas;
  }

  function pushHistory() {
    if (!state.work) return;
    state.history.push({ image: snapshot(state.work), params: Object.assign({}, state.params) });
  }

  function applyState(s) {
    state.work = restoreCanvas(s.image);
    state.params = Object.assign({}, s.params);
    syncFilterUI();
    els.resizeW.value = state.work.width;
    els.resizeH.value = state.work.height;
    recompute();
  }

  function updateHistoryButtons() {
    els.undo.disabled = !state.history.canUndo();
    els.redo.disabled = !state.history.canRedo();
  }

  let rafPending = false;
  function scheduleRecompute() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      recompute();
    });
  }

  function recompute() {
    if (!state.work) return;
    const img = snapshot(state.work);
    const out = P.clone(img);
    for (const f of FILTERS) {
      const v = state.params[f.id];
      if (f.type === "toggle") {
        if (v) f.apply(out, 1);
      } else if (v !== f.value) {
        f.apply(out, v);
      }
    }
    if (!state.result || state.result.width !== state.work.width || state.result.height !== state.work.height) {
      state.result = document.createElement("canvas");
      state.result.width = state.work.width;
      state.result.height = state.work.height;
    }
    state.result.getContext("2d").putImageData(out, 0, 0);
    render();
  }

  function render() {
    if (!state.work) return;
    const availW = Math.max(50, els.stage.clientWidth - 24);
    const availH = Math.max(50, els.stage.clientHeight - 70);
    const fit = Math.min(availW / state.work.width, availH / state.work.height);
    const scale = fit * state.zoom;
    state.scale = scale;
    const dispW = Math.max(1, Math.round(state.work.width * scale));
    const dispH = Math.max(1, Math.round(state.work.height * scale));
    els.wrap.style.width = dispW + "px";
    els.wrap.style.height = dispH + "px";
    for (const c of [els.originalCanvas, els.currentCanvas]) {
      c.width = dispW;
      c.height = dispH;
      c.style.width = dispW + "px";
      c.style.height = dispH + "px";
    }
    const octx = els.originalCanvas.getContext("2d");
    octx.clearRect(0, 0, dispW, dispH);
    if (state.source) octx.drawImage(state.source, 0, 0, dispW, dispH);
    const cctx = els.currentCanvas.getContext("2d");
    cctx.clearRect(0, 0, dispW, dispH);
    cctx.drawImage(state.result, 0, 0, dispW, dispH);
    els.dims.textContent = state.work.width + " × " + state.work.height + " px";
    updateCropOverlay();
  }

  function loadFile(file) {
    if (!file || !file.type || file.type.indexOf("image/") !== 0) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext("2d").drawImage(img, 0, 0);
      state.source = canvas;
      state.work = cloneCanvas(canvas);
      state.result = null;
      state.params = defaultParams();
      state.history = new History(20);
      state.zoom = 1;
      els.zoom.value = "100";
      els.zoomValue.textContent = "100%";
      state.compare = false;
      els.compareMode.checked = false;
      els.compareSlider.hidden = true;
      exitCropMode();
      syncFilterUI();
      els.resizeW.value = state.work.width;
      els.resizeH.value = state.work.height;
      pushHistory();
      els.dropZone.hidden = true;
      els.wrap.hidden = false;
      els.toolbar.hidden = false;
      els.filtersSection.hidden = false;
      els.geometrySection.hidden = false;
      els.exportSection.hidden = false;
      els.historySection.hidden = false;
      recompute();
      updateHistoryButtons();
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }

  function geometryOp(fn) {
    if (!state.work) return;
    pushHistory();
    state.work = fn(state.work);
    els.resizeW.value = state.work.width;
    els.resizeH.value = state.work.height;
    recompute();
    updateHistoryButtons();
  }

  function rotateCanvas(src, clockwise) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (clockwise) {
      canvas.width = src.height;
      canvas.height = src.width;
      ctx.translate(canvas.width, 0);
      ctx.rotate(Math.PI / 2);
    } else {
      canvas.width = src.height;
      canvas.height = src.width;
      ctx.translate(0, canvas.height);
      ctx.rotate(-Math.PI / 2);
    }
    ctx.drawImage(src, 0, 0);
    return canvas;
  }

  function flipCanvas(src, horizontal) {
    const canvas = document.createElement("canvas");
    canvas.width = src.width;
    canvas.height = src.height;
    const ctx = canvas.getContext("2d");
    if (horizontal) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(0, canvas.height);
      ctx.scale(1, -1);
    }
    ctx.drawImage(src, 0, 0);
    return canvas;
  }

  function resizeCanvas(src, w, h) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(src, 0, 0, w, h);
    return canvas;
  }

  function enterCropMode() {
    if (!state.work || state.cropMode) return;
    state.cropMode = true;
    const w = state.work.width;
    const h = state.work.height;
    const cw = Math.round(w * 0.8);
    const ch = Math.round(h * 0.8);
    state.crop = { x: Math.round((w - cw) / 2), y: Math.round((h - ch) / 2), w: cw, h: ch };
    els.cropOverlay.hidden = false;
    els.cropToggle.hidden = true;
    els.cropApply.hidden = false;
    els.cropCancel.hidden = false;
    updateCropOverlay();
  }

  function exitCropMode() {
    state.cropMode = false;
    state.crop = null;
    state.dragging = null;
    els.cropOverlay.hidden = true;
    els.cropToggle.hidden = false;
    els.cropApply.hidden = true;
    els.cropCancel.hidden = true;
  }

  function updateCropOverlay() {
    if (!state.cropMode || !state.crop) return;
    const s = state.scale;
    els.cropBox.style.left = state.crop.x * s + "px";
    els.cropBox.style.top = state.crop.y * s + "px";
    els.cropBox.style.width = state.crop.w * s + "px";
    els.cropBox.style.height = state.crop.h * s + "px";
  }

  function clampCrop(crop) {
    const W = state.work.width;
    const H = state.work.height;
    let x = Math.min(Math.max(0, crop.x), W - 10);
    let y = Math.min(Math.max(0, crop.y), H - 10);
    let w = Math.min(Math.max(10, crop.w), W - x);
    let h = Math.min(Math.max(10, crop.h), H - y);
    return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
  }

  function applyCrop() {
    if (!state.cropMode || !state.crop) return;
    const c = clampCrop(state.crop);
    geometryOp((src) => {
      const canvas = document.createElement("canvas");
      canvas.width = c.w;
      canvas.height = c.h;
      canvas.getContext("2d").drawImage(src, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h);
      return canvas;
    });
    exitCropMode();
  }

  function onCropPointerDown(e) {
    if (!state.cropMode) return;
    const handle = e.target && e.target.dataset ? e.target.dataset.handle : null;
    state.dragging = {
      kind: handle ? "resize" : "move",
      handle: handle || null,
      startX: e.clientX,
      startY: e.clientY,
      orig: Object.assign({}, state.crop),
    };
    e.preventDefault();
    e.stopPropagation();
  }

  function onCropPointerMove(e) {
    if (!state.dragging || !state.crop) return;
    const s = state.scale || 1;
    const dx = (e.clientX - state.dragging.startX) / s;
    const dy = (e.clientY - state.dragging.startY) / s;
    const orig = state.dragging.orig;
    let x1 = orig.x;
    let y1 = orig.y;
    let x2 = orig.x + orig.w;
    let y2 = orig.y + orig.h;
    if (state.dragging.kind === "move") {
      x1 += dx;
      y1 += dy;
      x2 += dx;
      y2 += dy;
    } else {
      const h = state.dragging.handle;
      if (h.indexOf("e") !== -1) x2 = orig.x + orig.w + dx;
      if (h.indexOf("s") !== -1) y2 = orig.y + orig.h + dy;
      if (h.indexOf("w") !== -1) x1 = orig.x + dx;
      if (h.indexOf("n") !== -1) y1 = orig.y + dy;
    }
    const W = state.work.width;
    const H = state.work.height;
    x1 = Math.min(Math.max(0, x1), W - 10);
    y1 = Math.min(Math.max(0, y1), H - 10);
    x2 = Math.min(Math.max(x1 + 10, x2), W);
    y2 = Math.min(Math.max(y1 + 10, y2), H);
    state.crop = { x: Math.round(x1), y: Math.round(y1), w: Math.round(x2 - x1), h: Math.round(y2 - y1) };
    updateCropOverlay();
  }

  function onCropPointerUp() {
    state.dragging = null;
  }

  function bindEvents() {
    els.fileInput.addEventListener("change", () => {
      if (els.fileInput.files && els.fileInput.files[0]) loadFile(els.fileInput.files[0]);
      els.fileInput.value = "";
    });

    els.stage.addEventListener("dragover", (e) => {
      e.preventDefault();
      els.dropZone.classList.add("drag");
    });
    els.stage.addEventListener("dragleave", () => {
      els.dropZone.classList.remove("drag");
    });
    els.stage.addEventListener("drop", (e) => {
      e.preventDefault();
      els.dropZone.classList.remove("drag");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        loadFile(e.dataTransfer.files[0]);
      }
    });

    document.addEventListener("paste", (e) => {
      const items = e.clipboardData ? e.clipboardData.items : [];
      for (const item of items) {
        if (item.type && item.type.indexOf("image/") === 0) {
          const file = item.getAsFile();
          if (file) loadFile(file);
          break;
        }
      }
    });

    els.resetFilters.addEventListener("click", () => {
      if (!state.work) return;
      state.params = defaultParams();
      syncFilterUI();
      pushHistory();
      updateHistoryButtons();
      recompute();
    });

    document.querySelectorAll("[data-geometry]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.getAttribute("data-geometry");
        if (action === "rotate-left") geometryOp((src) => rotateCanvas(src, false));
        else if (action === "rotate-right") geometryOp((src) => rotateCanvas(src, true));
        else if (action === "flip-h") geometryOp((src) => flipCanvas(src, true));
        else if (action === "flip-v") geometryOp((src) => flipCanvas(src, false));
      });
    });

    els.cropToggle.addEventListener("click", enterCropMode);
    els.cropCancel.addEventListener("click", exitCropMode);
    els.cropApply.addEventListener("click", applyCrop);
    els.cropBox.addEventListener("pointerdown", onCropPointerDown);
    els.cropOverlay.addEventListener("pointerdown", onCropPointerDown);
    window.addEventListener("pointermove", onCropPointerMove);
    window.addEventListener("pointerup", onCropPointerUp);

    els.resizeApply.addEventListener("click", () => {
      if (!state.work) return;
      let w = parseInt(els.resizeW.value, 10);
      let h = parseInt(els.resizeH.value, 10);
      if (!w || w < 1) w = Math.max(1, Math.round((state.work.width * h) / state.work.height)) || state.work.width;
      if (!h || h < 1) h = Math.max(1, Math.round((state.work.height * w) / state.work.width));
      geometryOp((src) => resizeCanvas(src, w, h));
    });

    els.undo.addEventListener("click", () => {
      const s = state.history.undo();
      if (s) {
        applyState(s);
        updateHistoryButtons();
      }
    });

    els.redo.addEventListener("click", () => {
      const s = state.history.redo();
      if (s) {
        applyState(s);
        updateHistoryButtons();
      }
    });

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        els.undo.click();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) {
        e.preventDefault();
        els.redo.click();
      }
    });

    els.zoom.addEventListener("input", () => {
      state.zoom = parseFloat(els.zoom.value) / 100;
      els.zoomValue.textContent = els.zoom.value + "%";
      render();
    });

    els.wrap.addEventListener("wheel", (e) => {
      e.preventDefault();
      const next = Math.min(400, Math.max(10, parseInt(els.zoom.value, 10) + (e.deltaY < 0 ? 10 : -10)));
      els.zoom.value = String(next);
      els.zoom.dispatchEvent(new Event("input"));
    }, { passive: false });

    els.compareMode.addEventListener("change", () => {
      state.compare = els.compareMode.checked;
      els.compareSlider.hidden = !state.compare;
      if (!state.compare) {
        els.compareTop.style.clipPath = "none";
      } else {
        els.compareSlider.dispatchEvent(new Event("input"));
      }
    });

    els.compareSlider.addEventListener("input", () => {
      const pct = parseInt(els.compareSlider.value, 10) / 10;
      els.compareTop.style.clipPath = "inset(0 " + (100 - pct) + "% 0 0)";
    });

    els.exportFormat.addEventListener("change", () => {
      const lossy = els.exportFormat.value !== "image/png";
      els.qualityRow.style.visibility = lossy ? "visible" : "hidden";
    });

    els.exportBtn.addEventListener("click", () => {
      if (!state.result) return;
      const format = els.exportFormat.value;
      const quality = parseInt(els.exportQuality.value, 10) / 100;
      const ext = format === "image/png" ? "png" : format === "image/jpeg" ? "jpg" : "webp";
      state.result.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "modipix-" + Date.now() + "." + ext;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }, format, quality);
    });

    window.addEventListener("resize", () => render());
  }

  buildFilterUI();
  bindEvents();
})();
