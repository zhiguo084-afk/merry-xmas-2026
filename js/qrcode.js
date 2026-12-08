(function (global) {
  'use strict';

  var XmasApp = (global.XmasApp = global.XmasApp || {});

  // ISO/IEC 18004 Error Correction Level L (01), Versions 1..15
  // [totalDataCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
  var VERSION_SPECS = [
    null,
    [19, 7, 1, 19, 0, 0],
    [34, 10, 1, 34, 0, 0],
    [55, 15, 1, 55, 0, 0],
    [80, 20, 1, 80, 0, 0],
    [108, 26, 1, 108, 0, 0],
    [136, 18, 2, 68, 0, 0],
    [156, 20, 2, 78, 0, 0],
    [194, 24, 2, 97, 0, 0],
    [232, 30, 2, 116, 0, 0],
    [274, 18, 2, 68, 2, 69],
    [324, 20, 4, 81, 0, 0],
    [370, 24, 2, 92, 2, 93],
    [428, 26, 4, 107, 0, 0],
    [461, 30, 3, 115, 1, 116],
    [523, 22, 5, 87, 1, 88]
  ];

  var ALIGNMENT_CENTERS = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58],
    [6, 34, 62],
    [6, 26, 46, 66],
    [6, 26, 48, 70]
  ];

  // GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
  var GF_EXP = new Uint8Array(512);
  var GF_LOG = new Uint8Array(256);
  (function initGF() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) {
      GF_EXP[j] = GF_EXP[j - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    var poly = new Uint8Array([1]);
    for (var i = 0; i < degree; i++) {
      var next = new Uint8Array(poly.length + 1);
      var root = GF_EXP[i];
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], root);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, ecCount) {
    var gen = rsGeneratorPoly(ecCount);
    var rem = new Uint8Array(ecCount);
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ rem[0];
      for (var j = 0; j < ecCount - 1; j++) {
        rem[j] = rem[j + 1];
      }
      rem[ecCount - 1] = 0;
      if (factor !== 0) {
        for (var k = 0; k < ecCount; k++) {
          rem[k] ^= gfMul(gen[k + 1], factor);
        }
      }
    }
    return rem;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      if (code < 0x80) {
        out.push(code);
      } else if (code < 0x800) {
        out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
        var next = str.charCodeAt(++i);
        var cp = 0x10000 + (((code & 0x3ff) << 10) | (next & 0x3ff));
        out.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f)
        );
      } else {
        out.push(
          0xe0 | (code >> 12),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
      }
    }
    return new Uint8Array(out);
  }

  function pickVersion(byteLen) {
    for (var v = 1; v <= 15; v++) {
      var totalData = VERSION_SPECS[v][0];
      var headerBits = v <= 9 ? 12 : 20;
      var maxBytes = Math.floor((totalData * 8 - headerBits) / 8);
      if (byteLen <= maxBytes) return v;
    }
    return -1;
  }

  function appendBits(bitBuf, value, length) {
    for (var i = length - 1; i >= 0; i--) {
      bitBuf.push((value >>> i) & 1);
    }
  }

  function buildCodewords(bytes, version) {
    var spec = VERSION_SPECS[version];
    var totalData = spec[0];
    var ecPerBlock = spec[1];
    var g1Blocks = spec[2];
    var g1Data = spec[3];
    var g2Blocks = spec[4];
    var g2Data = spec[5];

    var bits = [];
    // Byte mode indicator: 0100
    appendBits(bits, 0x4, 4);
    appendBits(bits, bytes.length, version <= 9 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) {
      appendBits(bits, bytes[i], 8);
    }

    var totalDataBits = totalData * 8;
    var terminator = Math.min(4, totalDataBits - bits.length);
    for (var t = 0; t < terminator; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    var dataCodewords = new Uint8Array(totalData);
    var byteIdx = 0;
    for (var b = 0; b < bits.length; b += 8) {
      var val = 0;
      for (var k = 0; k < 8; k++) {
        val = (val << 1) | bits[b + k];
      }
      dataCodewords[byteIdx++] = val;
    }
    var padToggle = 0;
    while (byteIdx < totalData) {
      dataCodewords[byteIdx++] = padToggle === 0 ? 0xec : 0x11;
      padToggle ^= 1;
    }

    var dataBlocks = [];
    var ecBlocks = [];
    var offset = 0;
    var bIdx;
    for (bIdx = 0; bIdx < g1Blocks; bIdx++) {
      var block1 = dataCodewords.subarray(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(block1);
      ecBlocks.push(rsComputeRemainder(block1, ecPerBlock));
    }
    for (bIdx = 0; bIdx < g2Blocks; bIdx++) {
      var block2 = dataCodewords.subarray(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(block2);
      ecBlocks.push(rsComputeRemainder(block2, ecPerBlock));
    }

    var result = [];
    var maxDataLen = Math.max(g1Data, g2Data);
    for (var d = 0; d < maxDataLen; d++) {
      for (bIdx = 0; bIdx < dataBlocks.length; bIdx++) {
        if (d < dataBlocks[bIdx].length) {
          result.push(dataBlocks[bIdx][d]);
        }
      }
    }
    for (var e = 0; e < ecPerBlock; e++) {
      for (bIdx = 0; bIdx < ecBlocks.length; bIdx++) {
        result.push(ecBlocks[bIdx][e]);
      }
    }
    return new Uint8Array(result);
  }

  function createMatrix(size) {
    var m = new Array(size);
    for (var r = 0; r < size; r++) {
      m[r] = new Uint8Array(size);
    }
    return m;
  }

  function cloneMatrix(src) {
    var size = src.length;
    var dst = new Array(size);
    for (var r = 0; r < size; r++) {
      dst[r] = new Uint8Array(src[r]);
    }
    return dst;
  }

  function setFunc(modules, isFunc, r, c, dark) {
    if (r < 0 || c < 0 || r >= modules.length || c >= modules.length) return;
    modules[r][c] = dark ? 1 : 0;
    isFunc[r][c] = 1;
  }

  function drawFinder(modules, isFunc, top, left) {
    for (var dr = -1; dr <= 7; dr++) {
      for (var dc = -1; dc <= 7; dc++) {
        var r = top + dr;
        var c = left + dc;
        if (r < 0 || c < 0 || r >= modules.length || c >= modules.length) continue;
        var dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        var dark = dist !== 2 && dist !== 4;
        setFunc(modules, isFunc, r, c, dark);
      }
    }
  }

  function drawAlignment(modules, isFunc, cr, cc) {
    for (var dr = -2; dr <= 2; dr++) {
      for (var dc = -2; dc <= 2; dc++) {
        var dist = Math.max(Math.abs(dr), Math.abs(dc));
        setFunc(modules, isFunc, cr + dr, cc + dc, dist !== 1);
      }
    }
  }

  function computeFormatBits(mask) {
    // EC Level L = 01
    var data = (1 << 3) | (mask & 7);
    var rem = data;
    for (var i = 0; i < 10; i++) {
      rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function drawFormatBits(modules, isFunc, mask) {
    var size = modules.length;
    var bits = computeFormatBits(mask);

    // Copy 1: around top-left finder
    for (var i = 0; i <= 5; i++) {
      setFunc(modules, isFunc, 8, i, (bits >>> (14 - i)) & 1);
    }
    setFunc(modules, isFunc, 8, 7, (bits >>> 8) & 1);
    setFunc(modules, isFunc, 8, 8, (bits >>> 7) & 1);
    setFunc(modules, isFunc, 7, 8, (bits >>> 6) & 1);
    for (var j = 5; j >= 0; j--) {
      setFunc(modules, isFunc, j, 8, (bits >>> j) & 1);
    }

    // Copy 2: bottom-left & top-right
    for (var k = 0; k < 7; k++) {
      setFunc(modules, isFunc, size - 1 - k, 8, (bits >>> (14 - k)) & 1);
    }
    for (var m = 0; m < 8; m++) {
      setFunc(modules, isFunc, 8, size - 8 + m, (bits >>> (7 - m)) & 1);
    }
    // Dark module
    setFunc(modules, isFunc, size - 8, 8, 1);
  }

  function drawVersionBits(modules, isFunc, version) {
    if (version < 7) return;
    var size = modules.length;
    var rem = version;
    for (var i = 0; i < 12; i++) {
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    }
    var bits = (version << 12) | rem;
    for (var k = 0; k < 18; k++) {
      var bit = (bits >>> k) & 1;
      var a = Math.floor(k / 3);
      var b = size - 11 + (k % 3);
      setFunc(modules, isFunc, b, a, bit);
      setFunc(modules, isFunc, a, b, bit);
    }
  }

  function maskBit(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
      case 6: return (((r * c) % 2 + (r * c) % 3) % 2) === 0;
      case 7: return (((r + c) % 2 + (r * c) % 3) % 2) === 0;
      default: return false;
    }
  }

  function computePenalty(modules) {
    var size = modules.length;
    var penalty = 0;
    var r, c;

    // Rule 1: runs of 5+ same color in rows and cols
    for (r = 0; r < size; r++) {
      var runColor = modules[r][0];
      var runLen = 1;
      for (c = 1; c < size; c++) {
        if (modules[r][c] === runColor) {
          runLen++;
          if (runLen === 5) penalty += 3;
          else if (runLen > 5) penalty += 1;
        } else {
          runColor = modules[r][c];
          runLen = 1;
        }
      }
    }
    for (c = 0; c < size; c++) {
      var colColor = modules[0][c];
      var colLen = 1;
      for (r = 1; r < size; r++) {
        if (modules[r][c] === colColor) {
          colLen++;
          if (colLen === 5) penalty += 3;
          else if (colLen > 5) penalty += 1;
        } else {
          colColor = modules[r][c];
          colLen = 1;
        }
      }
    }

    // Rule 2: 2x2 blocks of same color
    for (r = 0; r < size - 1; r++) {
      for (c = 0; c < size - 1; c++) {
        var v = modules[r][c];
        if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }

    // Rule 3: finder-like patterns 10111010000 or 00001011101
    for (r = 0; r < size; r++) {
      for (c = 0; c <= size - 11; c++) {
        var row = modules[r];
        if (
          (row[c] === 1 && row[c + 1] === 0 && row[c + 2] === 1 && row[c + 3] === 1 &&
            row[c + 4] === 1 && row[c + 5] === 0 && row[c + 6] === 1 && row[c + 7] === 0 &&
            row[c + 8] === 0 && row[c + 9] === 0 && row[c + 10] === 0) ||
          (row[c] === 0 && row[c + 1] === 0 && row[c + 2] === 0 && row[c + 3] === 0 &&
            row[c + 4] === 1 && row[c + 5] === 0 && row[c + 6] === 1 && row[c + 7] === 1 &&
            row[c + 8] === 1 && row[c + 9] === 0 && row[c + 10] === 1)
        ) {
          penalty += 40;
        }
      }
    }
    for (c = 0; c < size; c++) {
      for (r = 0; r <= size - 11; r++) {
        if (
          (modules[r][c] === 1 && modules[r + 1][c] === 0 && modules[r + 2][c] === 1 && modules[r + 3][c] === 1 &&
            modules[r + 4][c] === 1 && modules[r + 5][c] === 0 && modules[r + 6][c] === 1 && modules[r + 7][c] === 0 &&
            modules[r + 8][c] === 0 && modules[r + 9][c] === 0 && modules[r + 10][c] === 0) ||
          (modules[r][c] === 0 && modules[r + 1][c] === 0 && modules[r + 2][c] === 0 && modules[r + 3][c] === 0 &&
            modules[r + 4][c] === 1 && modules[r + 5][c] === 0 && modules[r + 6][c] === 1 && modules[r + 7][c] === 1 &&
            modules[r + 8][c] === 1 && modules[r + 9][c] === 0 && modules[r + 10][c] === 1)
        ) {
          penalty += 40;
        }
      }
    }

    // Rule 4: dark ratio balance
    var darkCount = 0;
    for (r = 0; r < size; r++) {
      for (c = 0; c < size; c++) {
        if (modules[r][c]) darkCount++;
      }
    }
    var total = size * size;
    var k = Math.floor(Math.abs(darkCount * 20 - total * 10) / total);
    penalty += k * 10;

    return penalty;
  }

  function encode(text) {
    var safeText = String(text || '');
    var bytes = utf8Bytes(safeText);
    var version = pickVersion(bytes.length);

    // Graceful fallback if URL exceeds Version 15 capacity (520 bytes)
    if (version === -1) {
      var fallback = safeText.split('?')[0].split('#')[0];
      bytes = utf8Bytes(fallback);
      version = pickVersion(bytes.length);
      if (version === -1) {
        bytes = bytes.subarray(0, 500);
        version = 15;
      }
    }

    var size = 17 + version * 4;
    var baseModules = createMatrix(size);
    var isFunc = createMatrix(size);

    // 1. Finder patterns
    drawFinder(baseModules, isFunc, 0, 0);
    drawFinder(baseModules, isFunc, 0, size - 7);
    drawFinder(baseModules, isFunc, size - 7, 0);

    // 2. Timing patterns
    for (var i = 8; i < size - 8; i++) {
      setFunc(baseModules, isFunc, 6, i, i % 2 === 0);
      setFunc(baseModules, isFunc, i, 6, i % 2 === 0);
    }

    // 3. Alignment patterns
    var centers = ALIGNMENT_CENTERS[version];
    for (var a = 0; a < centers.length; a++) {
      for (var b = 0; b < centers.length; b++) {
        var cr = centers[a];
        var cc = centers[b];
        if (
          (cr <= 8 && cc <= 8) ||
          (cr <= 8 && cc >= size - 9) ||
          (cr >= size - 9 && cc <= 8)
        ) {
          continue;
        }
        drawAlignment(baseModules, isFunc, cr, cc);
      }
    }

    // 4. Reserve format & version areas
    drawFormatBits(baseModules, isFunc, 0);
    drawVersionBits(baseModules, isFunc, version);

    // 5. Place data + EC bits in zigzag order
    var codewords = buildCodewords(bytes, version);
    var bitIndex = 0;
    var totalBits = codewords.length * 8;
    var upward = true;

    for (var col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (var step = 0; step < size; step++) {
        var row = upward ? size - 1 - step : step;
        for (var dx = 0; dx < 2; dx++) {
          var c = col - dx;
          if (!isFunc[row][c]) {
            var bit = 0;
            if (bitIndex < totalBits) {
              bit = (codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1;
              bitIndex++;
            }
            baseModules[row][c] = bit;
          }
        }
      }
      upward = !upward;
    }

    // 6. Pick optimal mask 0..7
    var bestMask = 0;
    var bestPenalty = Infinity;
    var bestModules = null;

    for (var mask = 0; mask < 8; mask++) {
      var candidate = cloneMatrix(baseModules);
      for (var r = 0; r < size; r++) {
        for (var c2 = 0; c2 < size; c2++) {
          if (!isFunc[r][c2] && maskBit(mask, r, c2)) {
            candidate[r][c2] ^= 1;
          }
        }
      }
      drawFormatBits(candidate, isFunc, mask);
      var penalty = computePenalty(candidate);
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestMask = mask;
        bestModules = candidate;
      }
    }

    var boolModules = new Array(size);
    for (var r2 = 0; r2 < size; r2++) {
      boolModules[r2] = new Array(size);
      for (var c3 = 0; c3 < size; c3++) {
        boolModules[r2][c3] = bestModules[r2][c3] === 1;
      }
    }

    return {
      version: version,
      mask: bestMask,
      size: size,
      modules: boolModules
    };
  }

  function drawToCanvas(canvas, text, options) {
    var opts = options || {};
    var margin = typeof opts.margin === 'number' ? opts.margin : 2;
    var darkColor = opts.darkColor || '#081822';
    var lightColor = opts.lightColor || '#fffdf7';
    var qr = encode(text);
    var totalModules = qr.size + margin * 2;
    var targetSize = opts.size || canvas.width || 160;

    if (canvas.width !== targetSize || canvas.height !== targetSize) {
      canvas.width = targetSize;
      canvas.height = targetSize;
    }

    var ctx = canvas.getContext('2d');
    ctx.fillStyle = lightColor;
    ctx.fillRect(0, 0, targetSize, targetSize);

    var cell = targetSize / totalModules;
    ctx.fillStyle = darkColor;

    for (var r = 0; r < qr.size; r++) {
      for (var c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          var x = Math.floor((c + margin) * cell);
          var y = Math.floor((r + margin) * cell);
          var x2 = Math.ceil((c + margin + 1) * cell);
          var y2 = Math.ceil((r + margin + 1) * cell);
          ctx.fillRect(x, y, Math.max(1, x2 - x), Math.max(1, y2 - y));
        }
      }
    }
    return qr;
  }

  XmasApp.QRCode = {
    encode: encode,
    drawToCanvas: drawToCanvas
  };
})(typeof window !== 'undefined' ? window : globalThis);
