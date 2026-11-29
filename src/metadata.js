(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.ModiPixMetadata = api;
  }
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  const CRC_TABLE = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes, start, end) {
    let c = 0xFFFFFFFF;
    for (let i = start; i < end; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function readUint32BE(bytes, pos) {
    return ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>> 0;
  }

  function chunkType(bytes, pos) {
    return String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
  }

  function pngChunk(type, data) {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length, false);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(out, 4, 8 + data.length), false);
    return out;
  }

  function concatBuffers(parts) {
    let total = 0;
    for (const p of parts) total += p.length;
    const out = new Uint8Array(total);
    let offset = 0;
    for (const p of parts) {
      out.set(p, offset);
      offset += p.length;
    }
    return out.buffer;
  }

  const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

  function setPngDpi(buffer, dpi) {
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < 8; i++) {
      if (bytes[i] !== PNG_SIGNATURE[i]) return buffer;
    }
    if (bytes.length < 8 + 25 || chunkType(bytes, 8) !== "IHDR") return buffer;
    const ppm = Math.max(1, Math.round(dpi / 0.0254));
    const phys = new Uint8Array(9);
    const dv = new DataView(phys.buffer);
    dv.setUint32(0, ppm, false);
    dv.setUint32(4, ppm, false);
    phys[8] = 1;
    const ihdrEnd = 8 + 12 + 13;
    const rest = [];
    let pos = ihdrEnd;
    while (pos + 12 <= bytes.length) {
      const len = readUint32BE(bytes, pos);
      const t = chunkType(bytes, pos);
      const end = pos + 12 + len;
      if (end > bytes.length) break;
      if (t !== "pHYs") rest.push(bytes.subarray(pos, end));
      pos = end;
      if (t === "IEND") break;
    }
    const parts = [bytes.subarray(0, ihdrEnd), pngChunk("pHYs", phys)];
    for (const p of rest) parts.push(p);
    return concatBuffers(parts);
  }

  function setJpegDpi(buffer, dpi) {
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) return buffer;
    const out = new Uint8Array(bytes);
    const d = Math.max(1, Math.min(65535, Math.round(dpi)));
    let pos = 2;
    while (pos + 4 <= out.length) {
      if (out[pos] !== 0xFF) {
        pos++;
        continue;
      }
      const marker = out[pos + 1];
      if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD9)) {
        pos += 2;
        continue;
      }
      if (marker === 0xDA || marker === 0xD9) break;
      const len = (out[pos + 2] << 8) | out[pos + 3];
      if (marker === 0xE0 && len >= 16 &&
          out[pos + 4] === 0x4A && out[pos + 5] === 0x46 && out[pos + 6] === 0x49 &&
          out[pos + 7] === 0x46 && out[pos + 8] === 0x00) {
        out[pos + 11] = 1;
        out[pos + 12] = (d >> 8) & 0xFF;
        out[pos + 13] = d & 0xFF;
        out[pos + 14] = (d >> 8) & 0xFF;
        out[pos + 15] = d & 0xFF;
        return out.buffer;
      }
      pos += 2 + len;
    }
    const app0 = new Uint8Array(18);
    app0[0] = 0xFF;
    app0[1] = 0xE0;
    app0[2] = 0x00;
    app0[3] = 0x10;
    app0[4] = 0x4A;
    app0[5] = 0x46;
    app0[6] = 0x49;
    app0[7] = 0x46;
    app0[8] = 0x00;
    app0[9] = 0x01;
    app0[10] = 0x01;
    app0[11] = 1;
    app0[12] = (d >> 8) & 0xFF;
    app0[13] = d & 0xFF;
    app0[14] = (d >> 8) & 0xFF;
    app0[15] = d & 0xFF;
    app0[16] = 0x00;
    app0[17] = 0x00;
    return concatBuffers([out.subarray(0, 2), app0, out.subarray(2)]);
  }

  return { crc32: crc32, setPngDpi: setPngDpi, setJpegDpi: setJpegDpi };
});
