(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.ModiPixCm = api;
  }
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  const CM_PER_INCH = 2.54;

  function cmFromPx(px, dpi) {
    return (px / dpi) * CM_PER_INCH;
  }

  function pxFromCm(cm, dpi) {
    return (cm / CM_PER_INCH) * dpi;
  }

  function computeTargetScale(widthPx, heightPx, dpi, targetWcm, targetHcm) {
    const curWcm = cmFromPx(widthPx, dpi);
    const curHcm = cmFromPx(heightPx, dpi);
    const scale = Math.max(targetWcm / curWcm, targetHcm / curHcm);
    const width = Math.max(1, Math.round(widthPx * scale));
    const height = Math.max(1, Math.round(heightPx * scale));
    const frameW = Math.min(width, Math.max(1, Math.round(pxFromCm(targetWcm, dpi))));
    const frameH = Math.min(height, Math.max(1, Math.round(pxFromCm(targetHcm, dpi))));
    return { scale: scale, width: width, height: height, frameW: frameW, frameH: frameH, curWcm: curWcm, curHcm: curHcm };
  }

  return { CM_PER_INCH: CM_PER_INCH, cmFromPx: cmFromPx, pxFromCm: pxFromCm, computeTargetScale: computeTargetScale };
});
