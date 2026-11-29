(function () {
  "use strict";

  const P = window.ModiPixPixels;
  const History = window.ModiPixHistory;
  const CM = window.ModiPixCm;
  const META = window.ModiPixMetadata;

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
    sidebar: document.getElementById("sidebar"),
    resizer: document.getElementById("resizer"),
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
    cropDpi: document.getElementById("crop-dpi"),
    cropWcm: document.getElementById("crop-wcm"),
    cropHcm: document.getElementById("crop-hcm"),
    cropInfo: document.getElementById("crop-info"),
    resizeW: document.getElementById("resize-w"),
    resizeH: document.getElementById("resize-h"),
    resizeApply: document.getElementById("resize-apply"),
    linkRatio: document.getElementById("link-ratio"),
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
    dpi: 96,
    ratioLinked: true,
    cropMode: false,
    crop: null,
    cropFixed: null,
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
    canvas.getContext("2d").putImageData(
      new ImageData(new Uint8ClampedArray(imageData.data), imageData.width, imageData.height),
      0,
      0
    );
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
    const steps = [];
    for (const f of FILTERS) {
      const v = state.params[f.id];
      if (f.type === "toggle") {
        if (v) steps.push((im) => f.apply(im, 1));
      } else if (v !== f.value) {
        steps.push((im) => f.apply(im, v));
      }
    }
    const out = P.applyPipeline(img, steps);
    if (!state.result || state.result.width !== state.work.width || state.result.height !== state.work.height) {
      state.result = document.createElement("canvas");
      state.result.width = state.work.width;
      state.result.height = state.work.height;
    }
    state.result.getContext("2d").putImageData(new ImageData(out.data, out.width, out.height), 0, 0);
    render();
  }

  function updateDims(dpi) {
    if (!state.work) return;
    const cmW = CM.cmFromPx(state.work.width, dpi);
    const cmH = CM.cmFromPx(state.work.height, dpi);
    els.dims.textContent = state.work.width + " × " + state.work.height + " px · " +
      cmW.toFixed(1) + " × " + cmH.toFixed(1) + " cm @ " + dpi + " dpi";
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
    updateDims(state.dpi);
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
      state.dpi = 96;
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
      requestAnimationFrame(() => recompute());
      setTimeout(() => recompute(), 0);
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
    canvas.width = src.height;
    canvas.height = src.width;
    if (clockwise) {
      ctx.translate(canvas.width, 0);
      ctx.rotate(Math.PI / 2);
    } else {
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

  function clampCrop(crop) {
    const W = state.work.width;
    const H = state.work.height;
    let w = state.cropFixed ? state.cropFixed.w : Math.max(10, crop.w);
    let h = state.cropFixed ? state.cropFixed.h : Math.max(10, crop.h);
    w = Math.min(w, W);
    h = Math.min(h, H);
    const x = Math.min(Math.max(0, crop.x), W - w);
    const y = Math.min(Math.max(0, crop.y), H - h);
    return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
  }

  function prepareCropCm() {
    if (!state.work) return;
    const dpi = parseInt(els.cropDpi.value, 10);
    const wcm = parseFloat(els.cropWcm.value);
    const hcm = parseFloat(els.cropHcm.value);
    if (!(dpi > 0) || !(wcm > 0) || !(hcm > 0)) {
      els.cropInfo.textContent = "Renseignez une définition (DPI) et une taille cible L × H en cm.";
      return;
    }
    const t = CM.computeTargetScale(state.work.width, state.work.height, dpi, wcm, hcm);
    state.dpi = dpi;
    state.cropFixed = { w: t.frameW, h: t.frameH };
    geometryOp((src) => resizeCanvas(src, t.width, t.height));
    enterCropMode({
      x: Math.round((t.width - t.frameW) / 2),
      y: Math.round((t.height - t.frameH) / 2),
      w: t.frameW,
      h: t.frameH,
    });
    els.cropInfo.textContent =
      "Image : " + t.width + " × " + t.height + " px = " +
      CM.cmFromPx(t.width, dpi).toFixed(1) + " × " + CM.cmFromPx(t.height, dpi).toFixed(1) + " cm @ " + dpi + " dpi · " +
      "cadre : " + wcm + " × " + hcm + " cm (" + t.frameW + " × " + t.frameH + " px). " +
      "Déplacez le cadre pour recentrer, puis Valider. Seul le contenu du cadre sera exporté.";
  }

  function enterCropMode(crop) {
    if (!state.work || state.cropMode) return;
    state.cropMode = true;
    if (crop) {
      state.crop = clampCrop(crop);
    } else {
      const w = state.work.width;
      const h = state.work.height;
      state.crop = { x: Math.round(w * 0.1), y: Math.round(h * 0.1), w: Math.round(w * 0.8), h: Math.round(h * 0.8) };
    }
    els.cropBox.classList.toggle("fixed", Boolean(state.cropFixed));
    els.cropOverlay.hidden = false;
    els.cropToggle.hidden = true;
    els.cropApply.hidden = false;
    els.cropCancel.hidden = false;
    updateCropOverlay();
  }

  function exitCropMode() {
    state.cropMode = false;
    state.crop = null;
    state.cropFixed = null;
    state.dragging = null;
    els.cropBox.classList.remove("fixed");
    els.cropOverlay.hidden = true;
    els.cropToggle.hidden = false;
    els.cropApply.hidden = true;
    els.cropCancel.hidden = true;
    if (els.cropInfo) els.cropInfo.textContent = "";
  }

  function updateCropOverlay() {
    if (!state.cropMode || !state.crop) return;
    const s = state.scale;
    els.cropBox.style.left = state.crop.x * s + "px";
    els.cropBox.style.top = state.crop.y * s + "px";
    els.cropBox.style.width = state.crop.w * s + "px";
    els.cropBox.style.height = state.crop.h * s + "px";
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
      kind: handle && !state.cropFixed ? "resize" : "move",
      handle: handle || null,
      startX: e.clientX,
      startY: e.clientY,
      orig: Object.assign({}, state.crop),
    };
    e.preventDefault();
    e.stopPropagation();
  }

  function onCropPointerMove(e) {
    if (!state.dragging || !state.crop || !state.work) return;
    const s = state.scale || 1;
    const dx = (e.clientX - state.dragging.startX) / s;
    const dy = (e.clientY - state.dragging.startY) / s;
    const orig = state.dragging.orig;
    let x = orig.x;
    let y = orig.y;
    let w = orig.w;
    let h = orig.h;
    if (state.cropFixed || state.dragging.kind === "move") {
      x = orig.x + dx;
      y = orig.y + dy;
      if (state.cropFixed) {
        w = state.cropFixed.w;
        h = state.cropFixed.h;
      }
    } else {
      let x1 = orig.x;
      let y1 = orig.y;
      let x2 = orig.x + orig.w;
      let y2 = orig.y + orig.h;
      const hd = state.dragging.handle || "";
      if (hd.indexOf("e") !== -1) x2 = orig.x + orig.w + dx;
      if (hd.indexOf("s") !== -1) y2 = orig.y + orig.h + dy;
      if (hd.indexOf("w") !== -1) x1 = orig.x + dx;
      if (hd.indexOf("n") !== -1) y1 = orig.y + dy;
      x = Math.min(x1, x2);
      y = Math.min(y1, y2);
      w = Math.abs(x2 - x1);
      h = Math.abs(y2 - y1);
    }
    state.crop = clampCrop({ x: x, y: y, w: w, h: h });
    updateCropOverlay();
  }

  function onCropPointerUp() {
    state.dragging = null;
  }

  function setupResizer() {
    let resizing = false;
    els.resizer.addEventListener("pointerdown", (e) => {
      resizing = true;
      els.resizer.classList.add("active");
      e.preventDefault();
    });
    window.addEventListener("pointermove", (e) => {
      if (!resizing) return;
      const w = Math.min(560, Math.max(180, e.clientX));
      els.sidebar.style.width = w + "px";
      els.sidebar.style.minWidth = w + "px";
    });
    window.addEventListener("pointerup", () => {
      if (!resizing) return;
      resizing = false;
      els.resizer.classList.remove("active");
      try {
        localStorage.setItem("modipix-sidebar-width", els.sidebar.style.width);
      } catch (err) {}
    });
    try {
      const saved = localStorage.getItem("modipix-sidebar-width");
      if (saved) {
        els.sidebar.style.width = saved;
        els.sidebar.style.minWidth = saved;
      }
    } catch (err) {}
  }

  function setupAutoRender() {
    if (typeof ResizeObserver !== "undefined") {
      let pending = false;
      const ro = new ResizeObserver(() => {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => {
          pending = false;
          render();
        });
      });
      ro.observe(els.stage);
    }
    window.addEventListener("load", () => render());
    window.addEventListener("resize", () => render());
  }

  function currentExportCanvas() {
    if (state.cropMode && state.crop && state.result) {
      const c = clampCrop(state.crop);
      const canvas = document.createElement("canvas");
      canvas.width = c.w;
      canvas.height = c.h;
      canvas.getContext("2d").drawImage(state.result, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h);
      return canvas;
    }
    return state.result;
  }

  function setRatioLinked(on) {
    state.ratioLinked = Boolean(on);
    els.linkRatio.classList.toggle("off", !state.ratioLinked);
    try {
      localStorage.setItem("modipix-link-ratio", state.ratioLinked ? "1" : "0");
    } catch (err) {}
  }

  function setupRatioLink() {
    let saved = true;
    try {
      const v = localStorage.getItem("modipix-link-ratio");
      if (v !== null) saved = v === "1";
    } catch (err) {}
    setRatioLinked(saved);
    els.linkRatio.addEventListener("click", () => setRatioLinked(!state.ratioLinked));
    els.resizeW.addEventListener("input", () => {
      if (!state.ratioLinked || !state.work) return;
      const w = parseFloat(els.resizeW.value);
      if (w > 0) els.resizeH.value = Math.max(1, Math.round((w * state.work.height) / state.work.width));
    });
    els.resizeH.addEventListener("input", () => {
      if (!state.ratioLinked || !state.work) return;
      const h = parseFloat(els.resizeH.value);
      if (h > 0) els.resizeW.value = Math.max(1, Math.round((h * state.work.width) / state.work.height));
    });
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

    els.cropDpi.addEventListener("change", () => {
      updateDims(parseInt(els.cropDpi.value, 10) || state.dpi);
    });

    els.cropToggle.addEventListener("click", prepareCropCm);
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

    els.exportBtn.addEventListener("click", async () => {
      const source = currentExportCanvas();
      if (!source) return;
      const format = els.exportFormat.value;
      const quality = parseInt(els.exportQuality.value, 10) / 100;
      const ext = format === "image/png" ? "png" : format === "image/jpeg" ? "jpg" : "webp";
      const blob = await new Promise((resolve) => source.toBlob(resolve, format, quality));
      if (!blob) return;
      let out = blob;
      if (format === "image/png" || format === "image/jpeg") {
        const buf = await blob.arrayBuffer();
        const fixed = format === "image/png"
          ? META.setPngDpi(buf, state.dpi)
          : META.setJpegDpi(buf, state.dpi);
        out = new Blob([fixed], { type: format });
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(out);
      a.download = "modipix-" + Date.now() + "." + ext;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });

    setupResizer();
    setupRatioLink();
    setupAutoRender();
  }

  buildFilterUI();
  bindEvents();
})();
