(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.ModiPixPixels = api;
  }
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  function createImageData(width, height) {
    return {
      data: new Uint8ClampedArray(width * height * 4),
      width: width,
      height: height,
    };
  }

  function clone(image) {
    return {
      data: new Uint8ClampedArray(image.data),
      width: image.width,
      height: image.height,
    };
  }

  function luminance(r, g, b) {
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function applyBrightness(image, delta) {
    const add = (delta / 100) * 255;
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] += add;
      d[i + 1] += add;
      d[i + 2] += add;
    }
    return image;
  }

  function applyContrast(image, amount) {
    const c = (amount / 100) * 255;
    const factor = (259 * (c + 255)) / (255 * (259 - c));
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = factor * (d[i] - 128) + 128;
      d[i + 1] = factor * (d[i + 1] - 128) + 128;
      d[i + 2] = factor * (d[i + 2] - 128) + 128;
    }
    return image;
  }

  function applySaturation(image, amount) {
    const s = 1 + amount / 100;
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      const gray = luminance(d[i], d[i + 1], d[i + 2]);
      d[i] = gray + (d[i] - gray) * s;
      d[i + 1] = gray + (d[i + 1] - gray) * s;
      d[i + 2] = gray + (d[i + 2] - gray) * s;
    }
    return image;
  }

  function applyGrayscale(image) {
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = luminance(d[i], d[i + 1], d[i + 2]);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    }
    return image;
  }

  function applySepia(image) {
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      d[i] = 0.393 * r + 0.769 * g + 0.189 * b;
      d[i + 1] = 0.349 * r + 0.686 * g + 0.168 * b;
      d[i + 2] = 0.272 * r + 0.534 * g + 0.131 * b;
    }
    return image;
  }

  function applyInvert(image) {
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 255 - d[i];
      d[i + 1] = 255 - d[i + 1];
      d[i + 2] = 255 - d[i + 2];
    }
    return image;
  }

  function applyHueRotate(image, degrees) {
    const a = (degrees * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const m = [
      0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
      0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283,
      0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
    ];
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      d[i] = m[0] * r + m[1] * g + m[2] * b;
      d[i + 1] = m[3] * r + m[4] * g + m[5] * b;
      d[i + 2] = m[6] * r + m[7] * g + m[8] * b;
    }
    return image;
  }

  function applyGamma(image, gamma) {
    if (gamma <= 0) return image;
    const inv = 1 / gamma;
    const table = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) {
      table[i] = 255 * Math.pow(i / 255, inv);
    }
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = table[d[i]];
      d[i + 1] = table[d[i + 1]];
      d[i + 2] = table[d[i + 2]];
    }
    return image;
  }

  function boxBlur(image, radius) {
    const r = Math.round(radius);
    if (r < 1) return clone(image);
    const { data, width, height } = image;
    const tmp = new Uint8ClampedArray(data.length);
    const out = new Uint8ClampedArray(data.length);
    const windowSize = 2 * r + 1;
    for (let y = 0; y < height; y++) {
      let sumR = 0, sumG = 0, sumB = 0, sumA = 0;
      const row = y * width;
      for (let x = -r; x <= r; x++) {
        const xi = Math.min(width - 1, Math.max(0, x));
        const idx = (row + xi) * 4;
        sumR += data[idx]; sumG += data[idx + 1]; sumB += data[idx + 2]; sumA += data[idx + 3];
      }
      for (let x = 0; x < width; x++) {
        const o = (row + x) * 4;
        tmp[o] = sumR / windowSize;
        tmp[o + 1] = sumG / windowSize;
        tmp[o + 2] = sumB / windowSize;
        tmp[o + 3] = sumA / windowSize;
        const xAdd = Math.min(width - 1, x + r + 1);
        const xSub = Math.max(0, x - r);
        const iAdd = (row + xAdd) * 4;
        const iSub = (row + xSub) * 4;
        sumR += data[iAdd] - data[iSub];
        sumG += data[iAdd + 1] - data[iSub + 1];
        sumB += data[iAdd + 2] - data[iSub + 2];
        sumA += data[iAdd + 3] - data[iSub + 3];
      }
    }
    for (let x = 0; x < width; x++) {
      let sumR = 0, sumG = 0, sumB = 0, sumA = 0;
      for (let y = -r; y <= r; y++) {
        const yi = Math.min(height - 1, Math.max(0, y));
        const idx = (yi * width + x) * 4;
        sumR += tmp[idx]; sumG += tmp[idx + 1]; sumB += tmp[idx + 2]; sumA += tmp[idx + 3];
      }
      for (let y = 0; y < height; y++) {
        const o = (y * width + x) * 4;
        out[o] = sumR / windowSize;
        out[o + 1] = sumG / windowSize;
        out[o + 2] = sumB / windowSize;
        out[o + 3] = sumA / windowSize;
        const yAdd = Math.min(height - 1, y + r + 1);
        const ySub = Math.max(0, y - r);
        const iAdd = (yAdd * width + x) * 4;
        const iSub = (ySub * width + x) * 4;
        sumR += tmp[iAdd] - tmp[iSub];
        sumG += tmp[iAdd + 1] - tmp[iSub + 1];
        sumB += tmp[iAdd + 2] - tmp[iSub + 2];
        sumA += tmp[iAdd + 3] - tmp[iSub + 3];
      }
    }
    return { data: out, width: width, height: height };
  }

  function convolve3(image, kernel, divisor, bias) {
    const { data, width, height } = image;
    const out = clone(image);
    const d = divisor || 1;
    const b = bias || 0;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let r = 0, g = 0, bl = 0;
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const w = kernel[(ky + 1) * 3 + (kx + 1)];
            const idx = ((y + ky) * width + (x + kx)) * 4;
            r += data[idx] * w;
            g += data[idx + 1] * w;
            bl += data[idx + 2] * w;
          }
        }
        const o = (y * width + x) * 4;
        out.data[o] = r / d + b;
        out.data[o + 1] = g / d + b;
        out.data[o + 2] = bl / d + b;
      }
    }
    return out;
  }

  function sharpen(image, amount) {
    const a = Math.max(0, amount);
    if (a === 0) return clone(image);
    const kernel = [0, -a, 0, -a, 1 + 4 * a, -a, 0, -a, 0];
    return convolve3(image, kernel, 1, 0);
  }

  function vignette(image, strength) {
    const s = Math.min(1, Math.max(0, strength));
    if (s === 0) return clone(image);
    const { data, width, height } = image;
    const cx = (width - 1) / 2;
    const cy = (height - 1) / 2;
    const maxD = Math.sqrt(cx * cx + cy * cy) || 1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const dx = (x - cx) / maxD;
        const dy = (y - cy) / maxD;
        const f = 1 - s * (dx * dx + dy * dy);
        const o = (y * width + x) * 4;
        data[o] *= f;
        data[o + 1] *= f;
        data[o + 2] *= f;
      }
    }
    return image;
  }

  function resize(image, newWidth, newHeight) {
    const nw = Math.max(1, Math.round(newWidth));
    const nh = Math.max(1, Math.round(newHeight));
    const { data, width, height } = image;
    const out = createImageData(nw, nh);
    const sx = width / nw;
    const sy = height / nh;
    for (let y = 0; y < nh; y++) {
      let fy = (y + 0.5) * sy - 0.5;
      let y0 = Math.floor(fy);
      let wy = fy - y0;
      if (fy < 0) { y0 = 0; wy = 0; }
      const y1 = Math.min(height - 1, y0 + 1);
      y0 = Math.min(height - 1, Math.max(0, y0));
      for (let x = 0; x < nw; x++) {
        let fx = (x + 0.5) * sx - 0.5;
        let x0 = Math.floor(fx);
        let wx = fx - x0;
        if (fx < 0) { x0 = 0; wx = 0; }
        const x1 = Math.min(width - 1, x0 + 1);
        x0 = Math.min(width - 1, Math.max(0, x0));
        const i00 = (y0 * width + x0) * 4;
        const i10 = (y0 * width + x1) * 4;
        const i01 = (y1 * width + x0) * 4;
        const i11 = (y1 * width + x1) * 4;
        const o = (y * nw + x) * 4;
        for (let c = 0; c < 4; c++) {
          const top = data[i00 + c] * (1 - wx) + data[i10 + c] * wx;
          const bottom = data[i01 + c] * (1 - wx) + data[i11 + c] * wx;
          out.data[o + c] = top * (1 - wy) + bottom * wy;
        }
      }
    }
    return out;
  }

  function flipHorizontal(image) {
    const { data, width, height } = image;
    const out = clone(image);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const src = (y * width + (width - 1 - x)) * 4;
        const dst = (y * width + x) * 4;
        out.data[dst] = data[src];
        out.data[dst + 1] = data[src + 1];
        out.data[dst + 2] = data[src + 2];
        out.data[dst + 3] = data[src + 3];
      }
    }
    return out;
  }

  function flipVertical(image) {
    const { data, width, height } = image;
    const out = clone(image);
    for (let y = 0; y < height; y++) {
      const srcRow = (height - 1 - y) * width * 4;
      const dstRow = y * width * 4;
      out.data.set(data.subarray(srcRow, srcRow + width * 4), dstRow);
    }
    return out;
  }

  function applyPipeline(image, steps) {
    let out = clone(image);
    for (const step of steps) {
      out = step(out);
    }
    return out;
  }

  function rotate90(image, times) {
    let t = ((times % 4) + 4) % 4;
    let out = image;
    while (t-- > 0) {
      const { data, width, height } = out;
      const rotated = createImageData(height, width);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const src = (y * width + x) * 4;
          const nx = height - 1 - y;
          const ny = x;
          const dst = (ny * height + nx) * 4;
          rotated.data[dst] = data[src];
          rotated.data[dst + 1] = data[src + 1];
          rotated.data[dst + 2] = data[src + 2];
          rotated.data[dst + 3] = data[src + 3];
        }
      }
      out = rotated;
    }
    return out === image ? clone(image) : out;
  }

  return {
    createImageData: createImageData,
    clone: clone,
    applyBrightness: applyBrightness,
    applyContrast: applyContrast,
    applySaturation: applySaturation,
    applyGrayscale: applyGrayscale,
    applySepia: applySepia,
    applyInvert: applyInvert,
    applyHueRotate: applyHueRotate,
    applyGamma: applyGamma,
    boxBlur: boxBlur,
    sharpen: sharpen,
    vignette: vignette,
    convolve3: convolve3,
    applyPipeline: applyPipeline,
    resize: resize,
    flipHorizontal: flipHorizontal,
    flipVertical: flipVertical,
    rotate90: rotate90,
  };
});
