(function (global) {
  'use strict';

  var XmasApp = (global.XmasApp = global.XmasApp || {});

  var BG_VERT = [
    'attribute vec2 aPos;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = aPos * 0.5 + 0.5;',
    '  gl_Position = vec4(aPos, 0.0, 1.0);',
    '}'
  ].join('\n');

  var BG_FRAG = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'varying vec2 vUv;',
    'uniform float uIgniteGlow;',
    'void main() {',
    '  vec2 p = vUv - vec2(0.5, 0.46);',
    '  float dist = length(p * vec2(1.0, 1.15));',
    '  vec3 topCol = vec3(0.012, 0.028, 0.068);',
    '  vec3 midCol = vec3(0.025, 0.072, 0.118);',
    '  vec3 baseCol = mix(midCol, topCol, smoothstep(0.05, 0.92, dist));',
    '  float floorGlow = exp(-pow((vUv.x - 0.5) * 2.5, 2.0)) * exp(-pow((vUv.y - 0.16) * 4.0, 2.0));',
    '  vec3 warmHalo = vec3(0.18, 0.12, 0.045) * floorGlow * (0.25 + 0.75 * uIgniteGlow);',
    '  float crownGlow = exp(-pow((vUv.x - 0.5) * 3.6, 2.0)) * exp(-pow((vUv.y - 0.76) * 3.8, 2.0));',
    '  vec3 topHalo = vec3(0.11, 0.09, 0.035) * crownGlow * uIgniteGlow;',
    '  gl_FragColor = vec4(baseCol + warmHalo + topHalo, 1.0);',
    '}'
  ].join('\n');

  var TREE_VERT = [
    'attribute vec3 aTargetPos;',
    'attribute vec3 aStartPos;',
    'attribute vec3 aColor;',
    'attribute float aSize;',
    'attribute float aPhase;',
    'attribute float aOrder;',
    'attribute float aKind;',
    'uniform mat4 uViewProj;',
    'uniform float uTime;',
    'uniform float uMorph;',
    'uniform float uDpr;',
    'uniform float uStarFlash;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'varying float vFlare;',
    'void main() {',
    '  vec3 pos;',
    '  float alpha = 1.0;',
    '  float sizeMul = 1.0;',
    '  float flare = 0.0;',
    '  if (aKind > 4.5) {',
    '    // Kind 5: 3D falling snow',
    '    float speed = 0.24 + fract(aPhase * 1.37) * 0.28;',
    '    float y = mod(aTargetPos.y - uTime * speed + 3.8, 8.2) - 3.8;',
    '    float swayX = sin(uTime * 0.65 + aPhase) * 0.28;',
    '    float swayZ = cos(uTime * 0.52 + aPhase * 1.3) * 0.24;',
    '    pos = vec3(aTargetPos.x + swayX, y, aTargetPos.z + swayZ);',
    '    alpha = 0.58 + 0.28 * sin(uTime * 1.4 + aPhase);',
    '    sizeMul = 0.92;',
    '  } else {',
    '    float localP = clamp((uMorph * 1.48 - aOrder * 0.48), 0.0, 1.0);',
    '    float easeP = 1.0 - pow(1.0 - localP, 3.0);',
    '    vec3 idleDrift = vec3(',
    '      sin(uTime * 0.35 + aPhase) * 0.22,',
    '      cos(uTime * 0.28 + aPhase * 1.2) * 0.18,',
    '      sin(uTime * 0.31 + aPhase * 0.8) * 0.22',
    '    ) * (1.0 - easeP);',
    '    vec3 blended = mix(aStartPos + idleDrift, aTargetPos, easeP);',
    '    float swirlAngle = (1.0 - easeP) * localP * 8.5;',
    '    float cs = cos(swirlAngle);',
    '    float sn = sin(swirlAngle);',
    '    pos = vec3(blended.x * cs - blended.z * sn, blended.y, blended.x * sn + blended.z * cs);',
    '    // Idle dim stardust before ignition, radiant glow after',
    '    float twinkle = 0.72 + 0.28 * sin(uTime * (2.1 + fract(aPhase) * 2.5) + aPhase * 6.2831);',
    '    alpha = mix(0.28 * twinkle, 0.96, easeP);',
    '    if (aKind < 0.5) {',
    '      // Kind 0: Emerald pine needles',
    '      alpha *= (0.76 + 0.24 * twinkle);',
    '      pos.y += sin(uTime * 1.2 + aPhase) * 0.012 * easeP;',
    '    } else if (aKind < 1.5) {',
    '      // Kind 1: Twin golden spiral ribbons with upward traveling pulse',
    '      float wave = 0.72 + 0.48 * sin(aOrder * 20.0 - uTime * 3.4 + aPhase * 0.5);',
    '      sizeMul = 0.92 + 0.32 * wave;',
    '      alpha *= clamp(wave, 0.45, 1.25);',
    '      flare = 0.45 * easeP;',
    '    } else if (aKind < 2.5) {',
    '      // Kind 2: Ornaments & fairy lights',
    '      float pulse = 0.65 + 0.45 * sin(uTime * 2.8 + aPhase * 6.2831);',
    '      sizeMul = 0.88 + 0.34 * pulse;',
    '      alpha *= (0.68 + 0.42 * pulse);',
    '      flare = 0.72 * easeP;',
    '    } else if (aKind < 3.5) {',
    '      // Kind 3: 3D Top Star of Bethlehem',
    '      float starPulse = 0.86 + 0.26 * sin(uTime * 3.6 + aPhase * 4.0);',
    '      sizeMul = starPulse * (1.0 + uStarFlash * 0.65);',
    '      alpha = mix(0.32, 1.0, easeP) * (1.0 + uStarFlash * 0.45);',
    '      flare = 1.0 * easeP;',
    '    } else {',
    '      // Kind 4: Trunk & golden ground rings',
    '      float ringPulse = 0.68 + 0.32 * sin(uTime * 1.9 - length(aTargetPos.xz) * 2.4 + aPhase);',
    '      alpha *= ringPulse * 0.85;',
    '    }',
    '  }',
    '  vec4 clipPos = uViewProj * vec4(pos, 1.0);',
    '  gl_Position = clipPos;',
    '  float depth = max(clipPos.w, 0.6);',
    '  float pt = (aSize * sizeMul * uDpr * 11.5) / depth;',
    '  gl_PointSize = clamp(pt, 1.2, 84.0);',
    '  vColor = aColor;',
    '  vAlpha = clamp(alpha, 0.0, 1.0);',
    '  vFlare = flare;',
    '}'
  ].join('\n');

  var PARTICLE_FRAG = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'varying float vFlare;',
    'void main() {',
    '  vec2 uv = gl_PointCoord - vec2(0.5);',
    '  float r = length(uv) * 2.0;',
    '  if (r > 1.0) discard;',
    '  float core = exp(-r * r * 7.2);',
    '  float halo = pow(max(0.0, 1.0 - r), 2.3) * 0.62;',
    '  float crossRay = (exp(-abs(uv.x) * 24.0) * exp(-abs(uv.y) * 4.2) + exp(-abs(uv.y) * 24.0) * exp(-abs(uv.x) * 4.2)) * 0.55 * vFlare;',
    '  float intensity = core + halo + crossRay;',
    '  vec3 col = vColor + vec3(0.35, 0.30, 0.20) * core * (0.45 + 0.55 * vFlare);',
    '  gl_FragColor = vec4(col, clamp(intensity * vAlpha, 0.0, 1.0));',
    '}'
  ].join('\n');

  var FW_VERT = [
    'attribute vec3 aPos;',
    'attribute vec3 aColor;',
    'attribute float aSize;',
    'attribute float aAlpha;',
    'uniform mat4 uViewProj;',
    'uniform float uDpr;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'varying float vFlare;',
    'void main() {',
    '  vec4 clipPos = uViewProj * vec4(aPos, 1.0);',
    '  gl_Position = clipPos;',
    '  float depth = max(clipPos.w, 0.6);',
    '  gl_PointSize = clamp((aSize * uDpr * 12.0) / depth, 1.5, 68.0);',
    '  vColor = aColor;',
    '  vAlpha = aAlpha;',
    '  vFlare = 0.85;',
    '}'
  ].join('\n');

  // Lightweight 4x4 matrix math helpers (column-major for WebGL)
  function mat4Perspective(fovRad, aspect, near, far) {
    var f = 1.0 / Math.tan(fovRad * 0.5);
    var nf = 1.0 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, (2 * far * near) * nf, 0
    ]);
  }

  function mat4LookAt(eye, target, up) {
    var zx = eye[0] - target[0];
    var zy = eye[1] - target[1];
    var zz = eye[2] - target[2];
    var zLen = Math.hypot(zx, zy, zz) || 1;
    zx /= zLen; zy /= zLen; zz /= zLen;

    var xx = up[1] * zz - up[2] * zy;
    var xy = up[2] * zx - up[0] * zz;
    var xz = up[0] * zy - up[1] * zx;
    var xLen = Math.hypot(xx, xy, xz) || 1;
    xx /= xLen; xy /= xLen; xz /= xLen;

    var yx = zy * xz - zz * xy;
    var yy = zz * xx - zx * xz;
    var yz = zx * xy - zy * xx;

    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1
    ]);
  }

  function mat4Multiply(a, b) {
    var out = new Float32Array(16);
    for (var col = 0; col < 4; col++) {
      var b0 = b[col * 4];
      var b1 = b[col * 4 + 1];
      var b2 = b[col * 4 + 2];
      var b3 = b[col * 4 + 3];
      out[col * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
      out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
      out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function compileShader(gl, type, src) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      var info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error('Shader compile failed: ' + info);
    }
    return shader;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    var vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    var fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      var info = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error('Program link failed: ' + info);
    }
    return prog;
  }

  function generateTreeParticles() {
    var list = [];

    function pushParticle(tx, ty, tz, r, g, b, size, order, kind) {
      // Starting cosmic sphere coordinates before ignition
      var u = Math.random() * 2 - 1;
      var theta = Math.random() * Math.PI * 2;
      var rad = 3.4 + Math.random() * 4.4;
      var s = Math.sqrt(Math.max(0, 1 - u * u));
      var sx = rad * s * Math.cos(theta);
      var sy = rad * u * 0.85 + 0.2;
      var sz = rad * s * Math.sin(theta);
      list.push(tx, ty, tz, sx, sy, sz, r, g, b, size, Math.random(), order, kind);
    }

    function coneRadiusAt(normH) {
      return Math.pow(1.0 - normH, 0.92) * 1.88 + 0.05;
    }

    var i;

    // 1. Tiered Emerald Pine Foliage (6,200 particles across 8 drooping bough tiers)
    var numTiers = 8;
    var pineCount = 6200;
    for (i = 0; i < pineCount; i++) {
      var tier = Math.floor(Math.pow(Math.random(), 0.78) * numTiers);
      var tierNorm = tier / numTiers;
      var nextTierNorm = (tier + 1) / numTiers;
      var subH = tierNorm + Math.random() * (nextTierNorm - tierNorm) * 1.18;
      subH = Math.min(0.985, subH);

      var branchCount = Math.max(5, Math.round(11 - tier * 0.65));
      var branchIndex = Math.floor(Math.random() * branchCount);
      var branchAngle = (branchIndex / branchCount) * Math.PI * 2 + tier * 0.55;

      // Distance along the branch (bias slightly toward outer lush tips)
      var along = Math.pow(Math.random(), 0.62);
      var maxR = coneRadiusAt(subH) * (0.94 + 0.14 * (1.0 - (subH - tierNorm) * numTiers));
      var rDist = maxR * along;

      // Angular needle spread around each pine bough
      var angleJitter = (Math.random() - 0.5) * (0.48 + (1.0 - along) * 0.55);
      var angle = branchAngle + angleJitter;

      // Drooping bough curve
      var droop = Math.pow(along, 1.6) * (0.28 * (1.0 - tierNorm * 0.55));
      var y = -2.32 + subH * 4.62 - droop + (Math.random() - 0.5) * 0.11;
      var x = Math.cos(angle) * rDist;
      var z = Math.sin(angle) * rDist;

      // Rich layered emerald-pine gradient + warm frost-gold highlights on outer tips
      var cr, cg, cb;
      if (along > 0.88 && Math.random() < 0.24) {
        // Warm golden frost tips
        cr = 0.96; cg = 0.87; cb = 0.56;
      } else {
        var shade = 0.35 + along * 0.55 + Math.random() * 0.16;
        cr = 0.04 + shade * 0.16;
        cg = 0.30 + shade * 0.58;
        cb = 0.16 + shade * 0.32;
      }

      var size = 2.6 + Math.random() * 3.1 + (along > 0.82 ? 0.9 : 0);
      var order = Math.max(0.02, Math.min(0.93, (y + 2.45) / 4.85));
      pushParticle(x, y, z, cr, cg, cb, size, order, 0.0);
    }

    // 2. Twin Spiraling Golden Starlight Ribbons (1,800 particles)
    var ribbonCount = 1800;
    for (i = 0; i < ribbonCount; i++) {
      var strand = i % 2;
      var t = i / ribbonCount;
      var turns = 4.55;
      var theta = t * Math.PI * 2 * turns + strand * Math.PI;
      var baseR = coneRadiusAt(t) + 0.11;
      var ribbonSpreadY = (Math.random() - 0.5) * 0.095;
      var ribbonSpreadR = (Math.random() - 0.5) * 0.07;

      var rx = Math.cos(theta) * (baseR + ribbonSpreadR);
      var rz = Math.sin(theta) * (baseR + ribbonSpreadR);
      var ry = -2.26 + t * 4.52 + ribbonSpreadY;

      var goldMix = Math.random();
      var gr = 1.0;
      var gg = 0.78 + goldMix * 0.18;
      var gb = 0.26 + goldMix * 0.45;
      var gSize = 3.2 + Math.random() * 4.2;
      pushParticle(rx, ry, rz, gr, gg, gb, gSize, Math.min(0.95, t * 0.94 + 0.02), 1.0);
    }

    // 3. Glowing Christmas Ornaments & Fairy Lights (680 particles)
    var ornamentCount = 680;
    for (i = 0; i < ornamentCount; i++) {
      var h = 0.04 + Math.pow(Math.random(), 0.85) * 0.91;
      var a = Math.random() * Math.PI * 2;
      var rad = coneRadiusAt(h) * (0.86 + Math.random() * 0.20);
      var ox = Math.cos(a) * rad;
      var oz = Math.sin(a) * rad;
      var oy = -2.30 + h * 4.58 + (Math.random() - 0.5) * 0.08;

      var pick = Math.random();
      var or, og, ob, oSize;
      if (pick < 0.44) {
        // Ruby festive red
        or = 1.0; og = 0.22; ob = 0.34;
        oSize = 6.2 + Math.random() * 4.8;
      } else if (pick < 0.84) {
        // Warm amber gold
        or = 1.0; og = 0.76; ob = 0.24;
        oSize = 5.6 + Math.random() * 4.5;
      } else {
        // Pearl champagne white
        or = 1.0; og = 0.96; ob = 0.86;
        oSize = 5.0 + Math.random() * 4.0;
      }
      pushParticle(ox, oy, oz, or, og, ob, oSize, Math.min(0.96, h * 0.94 + 0.03), 2.0);
    }

    // 4. 3D Volumetric Top Star — Star of Bethlehem (560 particles)
    var starCenterY = 2.48;
    var starDirs = [
      [0, 1, 0, 0.46], [0, -1, 0, 0.38],
      [1, 0, 0, 0.36], [-1, 0, 0, 0.36],
      [0, 0, 1, 0.36], [0, 0, -1, 0.36],
      [0.65, 0.65, 0, 0.25], [-0.65, 0.65, 0, 0.25],
      [0.65, -0.65, 0, 0.25], [-0.65, -0.65, 0, 0.25],
      [0, 0.65, 0.65, 0.25], [0, 0.65, -0.65, 0.25],
      [0, -0.65, 0.65, 0.25], [0, -0.65, -0.65, 0.25],
      [0.57, 0.57, 0.57, 0.22], [-0.57, 0.57, 0.57, 0.22],
      [0.57, 0.57, -0.57, 0.22], [-0.57, 0.57, -0.57, 0.22]
    ];
    for (i = 0; i < 530; i++) {
      var d = starDirs[i % starDirs.length];
      var frac = Math.pow(Math.random(), 1.35);
      var spread = (1.0 - frac) * 0.055;
      var sx = d[0] * d[3] * frac + (Math.random() - 0.5) * spread;
      var sy = starCenterY + d[1] * d[3] * frac + (Math.random() - 0.5) * spread;
      var sz = d[2] * d[3] * frac + (Math.random() - 0.5) * spread;

      var coreBright = 1.0 - frac * 0.35;
      pushParticle(
        sx, sy, sz,
        1.0,
        0.84 + coreBright * 0.14,
        0.46 + coreBright * 0.44,
        3.5 + (1.0 - frac) * 6.5,
        0.96 + Math.random() * 0.04,
        3.0
      );
    }
    // Central bright corona sprites for the star
    for (i = 0; i < 30; i++) {
      pushParticle(
        (Math.random() - 0.5) * 0.06,
        starCenterY + (Math.random() - 0.5) * 0.06,
        (Math.random() - 0.5) * 0.06,
        1.0, 0.94, 0.72,
        11.0 + Math.random() * 9.0,
        0.985,
        3.0
      );
    }

    // 5. Trunk Core & Golden Stardust Ground Rings (820 particles)
    for (i = 0; i < 160; i++) {
      var ta = Math.random() * Math.PI * 2;
      var tr = 0.05 + Math.random() * 0.18;
      var ty = -2.75 + Math.random() * 0.52;
      pushParticle(
        Math.cos(ta) * tr, ty, Math.sin(ta) * tr,
        0.62, 0.40, 0.18,
        3.2 + Math.random() * 2.2,
        0.01 + Math.random() * 0.05,
        4.0
      );
    }
    for (i = 0; i < 660; i++) {
      var ringIdx = i % 5;
      var ringBaseR = 0.55 + ringIdx * 0.54;
      var ringR = ringBaseR + (Math.random() - 0.5) * 0.24;
      var ra = Math.random() * Math.PI * 2;
      var gx = Math.cos(ra) * ringR;
      var gz = Math.sin(ra) * ringR;
      var gy = -2.74 + (Math.random() - 0.5) * 0.04;
      var fadeOut = Math.max(0.35, 1.0 - ringR / 3.4);
      pushParticle(
        gx, gy, gz,
        0.98 * fadeOut, 0.80 * fadeOut, 0.36 * fadeOut,
        2.6 + Math.random() * 2.8,
        0.01 + (ringR / 3.2) * 0.08,
        4.0
      );
    }

    // 6. 3D Falling Snowflakes (1,150 particles)
    for (i = 0; i < 1150; i++) {
      var snowX = (Math.random() - 0.5) * 9.4;
      var snowY = Math.random() * 8.2 - 3.8;
      var snowZ = (Math.random() - 0.5) * 9.4;
      pushParticle(
        snowX, snowY, snowZ,
        0.86, 0.93, 1.0,
        2.2 + Math.random() * 3.4,
        0.0,
        5.0
      );
    }

    return {
      data: new Float32Array(list),
      count: list.length / 13
    };
  }

  function createTree3D(canvas, callbacks) {
    var cb = callbacks || {};
    var gl = null;
    try {
      gl =
        canvas.getContext('webgl', {
          alpha: false,
          antialias: true,
          preserveDrawingBuffer: true,
          premultipliedAlpha: false
        }) ||
        canvas.getContext('experimental-webgl', {
          alpha: false,
          antialias: true,
          preserveDrawingBuffer: true,
          premultipliedAlpha: false
        });
    } catch (e) {
      gl = null;
    }

    if (!gl) {
      return createFallback2D(canvas, cb);
    }

    var bgProg, treeProg, fwProg;
    try {
      bgProg = createProgram(gl, BG_VERT, BG_FRAG);
      treeProg = createProgram(gl, TREE_VERT, PARTICLE_FRAG);
      fwProg = createProgram(gl, FW_VERT, PARTICLE_FRAG);
    } catch (err) {
      if (global.console && console.warn) {
        console.warn('WebGL shader fallback to 2D:', err);
      }
      return createFallback2D(canvas, cb);
    }

    // Background fullscreen triangle
    var bgBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bgBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    // Static tree + snow particle buffer
    var generated = generateTreeParticles();
    var treeBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, treeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, generated.data, gl.STATIC_DRAW);

    // Dynamic finger starlight fireworks pool (900 particles)
    var MAX_FW = 900;
    var FW_STRIDE = 8; // x, y, z, r, g, b, size, alpha
    var fwGpuData = new Float32Array(MAX_FW * FW_STRIDE);
    var fwPool = [];
    for (var f = 0; f < MAX_FW; f++) {
      fwPool.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        r: 1, g: 0.85, b: 0.4,
        size: 6,
        age: 0,
        life: 1
      });
    }
    var fwCursor = 0;
    var fwBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, fwBuf);
    gl.bufferData(gl.ARRAY_BUFFER, fwGpuData, gl.DYNAMIC_DRAW);

    // Attribute & uniform locations
    var bgLoc = {
      aPos: gl.getAttribLocation(bgProg, 'aPos'),
      uIgniteGlow: gl.getUniformLocation(bgProg, 'uIgniteGlow')
    };
    var treeLoc = {
      aTargetPos: gl.getAttribLocation(treeProg, 'aTargetPos'),
      aStartPos: gl.getAttribLocation(treeProg, 'aStartPos'),
      aColor: gl.getAttribLocation(treeProg, 'aColor'),
      aSize: gl.getAttribLocation(treeProg, 'aSize'),
      aPhase: gl.getAttribLocation(treeProg, 'aPhase'),
      aOrder: gl.getAttribLocation(treeProg, 'aOrder'),
      aKind: gl.getAttribLocation(treeProg, 'aKind'),
      uViewProj: gl.getUniformLocation(treeProg, 'uViewProj'),
      uTime: gl.getUniformLocation(treeProg, 'uTime'),
      uMorph: gl.getUniformLocation(treeProg, 'uMorph'),
      uDpr: gl.getUniformLocation(treeProg, 'uDpr'),
      uStarFlash: gl.getUniformLocation(treeProg, 'uStarFlash')
    };
    var fwLoc = {
      aPos: gl.getAttribLocation(fwProg, 'aPos'),
      aColor: gl.getAttribLocation(fwProg, 'aColor'),
      aSize: gl.getAttribLocation(fwProg, 'aSize'),
      aAlpha: gl.getAttribLocation(fwProg, 'aAlpha'),
      uViewProj: gl.getUniformLocation(fwProg, 'uViewProj'),
      uDpr: gl.getUniformLocation(fwProg, 'uDpr')
    };

    // State
    var width = 1;
    var height = 1;
    var dpr = 1;
    var aspect = 1;
    var fovRad = (44 * Math.PI) / 180;

    var azimuth = 0.25;
    var elevation = 0.08;
    var distance = 8.4;
    var targetDistance = 8.4;
    var velAzimuth = 0;
    var velElevation = 0;
    var lastInteractAt = 0;
    var hasDragged = false;

    var morph = 0;
    var igniting = false;
    var ignited = false;
    var igniteStartAt = 0;
    var igniteDuration = 3.4;
    var starFlash = 0;

    var startTime = performance.now() * 0.001;
    var lastFrameTime = startTime;
    var camEye = [0, 0, 8];
    var camTarget = [0, -0.1, 0];
    var viewProj = new Float32Array(16);

    function computeDefaultDistance() {
      if (aspect < 0.62) return 9.6;
      if (aspect < 0.85) return 8.8;
      if (aspect < 1.15) return 8.0;
      return 7.3;
    }

    function resize() {
      dpr = Math.min(global.devicePixelRatio || 1, 2);
      var rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width || global.innerWidth));
      height = Math.max(1, Math.round(rect.height || global.innerHeight));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      aspect = width / height;
      if (lastInteractAt === 0) {
        distance = computeDefaultDistance();
        targetDistance = distance;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function updateCameraVectors() {
      camTarget[0] = 0;
      camTarget[1] = aspect < 0.85 ? -0.16 : -0.05;
      camTarget[2] = 0;

      var cosEl = Math.cos(elevation);
      camEye[0] = camTarget[0] + Math.sin(azimuth) * cosEl * distance;
      camEye[1] = camTarget[1] + Math.sin(elevation) * distance;
      camEye[2] = camTarget[2] + Math.cos(azimuth) * cosEl * distance;

      var proj = mat4Perspective(fovRad, aspect, 0.2, 60.0);
      var view = mat4LookAt(camEye, camTarget, [0, 1, 0]);
      viewProj = mat4Multiply(proj, view);
    }

    function screenToFocalWorld(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      var nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      var ny = 1 - ((clientY - rect.top) / Math.max(1, rect.height)) * 2;

      // Camera basis vectors
      var fx = camTarget[0] - camEye[0];
      var fy = camTarget[1] - camEye[1];
      var fz = camTarget[2] - camEye[2];
      var fLen = Math.hypot(fx, fy, fz) || 1;
      fx /= fLen; fy /= fLen; fz /= fLen;

      // right = normalize(cross(forward, up(0,1,0)))
      var rx = -fz;
      var ry = 0;
      var rz = fx;
      var rLen = Math.hypot(rx, ry, rz) || 1;
      rx /= rLen; rz /= rLen;

      // camUp = cross(right, forward)
      var ux = ry * fz - rz * fy;
      var uy = rz * fx - rx * fz;
      var uz = rx * fy - ry * fx;

      var planeDist = distance * 0.72;
      var halfH = Math.tan(fovRad * 0.5) * planeDist;
      var halfW = halfH * aspect;

      return [
        camEye[0] + fx * planeDist + rx * (nx * halfW) + ux * (ny * halfH),
        camEye[1] + fy * planeDist + ry * (nx * halfW) + uy * (ny * halfH),
        camEye[2] + fz * planeDist + rz * (nx * halfW) + uz * (ny * halfH)
      ];
    }

    var FW_PALETTE = [
      [1.0, 0.86, 0.42], // warm gold
      [1.0, 0.96, 0.80], // diamond cream
      [1.0, 0.32, 0.42], // festive ruby
      [0.42, 0.95, 0.68] // emerald sparkle
    ];

    function spawnFirework(clientX, clientY, isTrail) {
      var origin = screenToFocalWorld(clientX, clientY);
      var count = isTrail ? 3 : 48;

      for (var i = 0; i < count; i++) {
        var p = fwPool[fwCursor];
        fwCursor = (fwCursor + 1) % MAX_FW;

        var theta = Math.random() * Math.PI * 2;
        var phi = Math.acos(Math.random() * 2 - 1);
        var spd = isTrail
          ? 0.25 + Math.random() * 0.65
          : 0.9 + Math.random() * 2.4;

        var col = FW_PALETTE[
          isTrail
            ? (Math.random() < 0.75 ? 0 : 1)
            : Math.floor(Math.random() * FW_PALETTE.length)
        ];

        p.active = true;
        p.x = origin[0] + (Math.random() - 0.5) * 0.08;
        p.y = origin[1] + (Math.random() - 0.5) * 0.08;
        p.z = origin[2] + (Math.random() - 0.5) * 0.08;
        p.vx = Math.sin(phi) * Math.cos(theta) * spd;
        p.vy = Math.cos(phi) * spd + (isTrail ? 0.15 : 0.45);
        p.vz = Math.sin(phi) * Math.sin(theta) * spd;
        p.r = col[0];
        p.g = col[1];
        p.b = col[2];
        p.size = isTrail ? (3.5 + Math.random() * 3.5) : (5.5 + Math.random() * 6.5);
        p.age = 0;
        p.life = isTrail ? (0.45 + Math.random() * 0.35) : (0.75 + Math.random() * 0.6);
      }

      if (!isTrail && XmasApp.Audio) {
        XmasApp.Audio.playSparkle(clientX / Math.max(1, global.innerWidth));
      }
    }

    function updateFireworks(dt) {
      var activeCount = 0;
      for (var i = 0; i < MAX_FW; i++) {
        var p = fwPool[i];
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          continue;
        }
        var drag = Math.pow(0.24, dt);
        p.vx *= drag;
        p.vy = p.vy * drag - 1.35 * dt;
        p.vz *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        var progress = p.age / p.life;
        var alpha = Math.pow(1.0 - progress, 1.55);
        var idx = activeCount * FW_STRIDE;
        fwGpuData[idx] = p.x;
        fwGpuData[idx + 1] = p.y;
        fwGpuData[idx + 2] = p.z;
        fwGpuData[idx + 3] = p.r;
        fwGpuData[idx + 4] = p.g;
        fwGpuData[idx + 5] = p.b;
        fwGpuData[idx + 6] = p.size * (1.0 - progress * 0.45);
        fwGpuData[idx + 7] = alpha;
        activeCount++;
      }
      return activeCount;
    }

    function renderFrame(nowSec) {
      var dt = Math.min(0.05, Math.max(0.001, nowSec - lastFrameTime));
      lastFrameTime = nowSec;
      var elapsed = nowSec - startTime;

      // Update ignition morph progress
      if (igniting && !ignited) {
        var raw = (nowSec - igniteStartAt) / igniteDuration;
        if (raw >= 1.0) {
          morph = 1.0;
          ignited = true;
          igniting = false;
          starFlash = 1.0;
          if (typeof cb.onIgniteComplete === 'function') {
            cb.onIgniteComplete();
          }
        } else {
          morph = Math.max(0, raw);
          if (raw > 0.85) {
            starFlash = Math.min(1.0, (raw - 0.85) / 0.15);
          }
        }
      } else if (starFlash > 0) {
        starFlash = Math.max(0, starFlash - dt * 0.9);
      }

      // Camera inertia & auto-rotation
      azimuth += velAzimuth;
      elevation += velElevation;
      velAzimuth *= Math.pow(0.04, dt);
      velElevation *= Math.pow(0.04, dt);
      elevation = Math.max(-0.22, Math.min(0.58, elevation));
      distance += (targetDistance - distance) * Math.min(1, dt * 8.5);

      var timeSinceInteract = nowSec - lastInteractAt;
      if (!pointerDown && (lastInteractAt === 0 || timeSinceInteract > 1.4)) {
        var autoRamp = lastInteractAt === 0 ? 1.0 : Math.min(1.0, (timeSinceInteract - 1.4) / 1.0);
        var autoSpeed = (ignited || igniting) ? 0.22 : 0.08;
        azimuth += autoSpeed * autoRamp * dt;
      }

      updateCameraVectors();

      // 1. Background gradient quad
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(bgProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, bgBuf);
      gl.enableVertexAttribArray(bgLoc.aPos);
      gl.vertexAttribPointer(bgLoc.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1f(bgLoc.uIgniteGlow, morph);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 2. Additive glowing 3D tree + snow particles
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);

      gl.useProgram(treeProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, treeBuf);
      var stride = 13 * 4;
      gl.enableVertexAttribArray(treeLoc.aTargetPos);
      gl.vertexAttribPointer(treeLoc.aTargetPos, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(treeLoc.aStartPos);
      gl.vertexAttribPointer(treeLoc.aStartPos, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(treeLoc.aColor);
      gl.vertexAttribPointer(treeLoc.aColor, 3, gl.FLOAT, false, stride, 6 * 4);
      gl.enableVertexAttribArray(treeLoc.aSize);
      gl.vertexAttribPointer(treeLoc.aSize, 1, gl.FLOAT, false, stride, 9 * 4);
      gl.enableVertexAttribArray(treeLoc.aPhase);
      gl.vertexAttribPointer(treeLoc.aPhase, 1, gl.FLOAT, false, stride, 10 * 4);
      gl.enableVertexAttribArray(treeLoc.aOrder);
      gl.vertexAttribPointer(treeLoc.aOrder, 1, gl.FLOAT, false, stride, 11 * 4);
      gl.enableVertexAttribArray(treeLoc.aKind);
      gl.vertexAttribPointer(treeLoc.aKind, 1, gl.FLOAT, false, stride, 12 * 4);

      gl.uniformMatrix4fv(treeLoc.uViewProj, false, viewProj);
      gl.uniform1f(treeLoc.uTime, elapsed);
      gl.uniform1f(treeLoc.uMorph, morph);
      gl.uniform1f(treeLoc.uDpr, dpr);
      gl.uniform1f(treeLoc.uStarFlash, starFlash);
      gl.drawArrays(gl.POINTS, 0, generated.count);

      // 3. Finger starlight fireworks pass
      var activeFw = updateFireworks(dt);
      if (activeFw > 0) {
        gl.useProgram(fwProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, fwBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, fwGpuData.subarray(0, activeFw * FW_STRIDE));
        var fStride = FW_STRIDE * 4;
        gl.enableVertexAttribArray(fwLoc.aPos);
        gl.vertexAttribPointer(fwLoc.aPos, 3, gl.FLOAT, false, fStride, 0);
        gl.enableVertexAttribArray(fwLoc.aColor);
        gl.vertexAttribPointer(fwLoc.aColor, 3, gl.FLOAT, false, fStride, 3 * 4);
        gl.enableVertexAttribArray(fwLoc.aSize);
        gl.vertexAttribPointer(fwLoc.aSize, 1, gl.FLOAT, false, fStride, 6 * 4);
        gl.enableVertexAttribArray(fwLoc.aAlpha);
        gl.vertexAttribPointer(fwLoc.aAlpha, 1, gl.FLOAT, false, fStride, 7 * 4);

        gl.uniformMatrix4fv(fwLoc.uViewProj, false, viewProj);
        gl.uniform1f(fwLoc.uDpr, dpr);
        gl.drawArrays(gl.POINTS, 0, activeFw);
      }
    }

    // Pointer & Multi-Touch interaction handling
    var pointerDown = false;
    var downX = 0;
    var downY = 0;
    var lastX = 0;
    var lastY = 0;
    var downTime = 0;
    var movedDist = 0;
    var pinchStartDist = 0;
    var pinchStartCamDist = 8;
    var trailCounter = 0;

    function onStartDrag(x, y) {
      pointerDown = true;
      downX = lastX = x;
      downY = lastY = y;
      downTime = performance.now();
      movedDist = 0;
      velAzimuth = 0;
      velElevation = 0;
      lastInteractAt = performance.now() * 0.001;
    }

    function onMoveDrag(x, y) {
      if (!pointerDown) return;
      var dx = x - lastX;
      var dy = y - lastY;
      lastX = x;
      lastY = y;
      movedDist += Math.hypot(dx, dy);

      var rotScale = 0.0068;
      velAzimuth = -dx * rotScale;
      velElevation = dy * rotScale * 0.75;
      azimuth += velAzimuth;
      elevation = Math.max(-0.22, Math.min(0.58, elevation + velElevation));
      lastInteractAt = performance.now() * 0.001;

      if (!hasDragged && movedDist > 14) {
        hasDragged = true;
        if (typeof cb.onFirstInteract === 'function') cb.onFirstInteract();
      }

      if (ignited || igniting) {
        trailCounter++;
        if (trailCounter % 2 === 0) {
          spawnFirework(x, y, true);
        }
      }
    }

    function onEndDrag(x, y) {
      if (!pointerDown) return;
      pointerDown = false;
      var dtMs = performance.now() - downTime;
      lastInteractAt = performance.now() * 0.001;
      if (movedDist < 10 && dtMs < 380 && (ignited || igniting)) {
        spawnFirework(x, y, false);
        if (!hasDragged) {
          hasDragged = true;
          if (typeof cb.onFirstInteract === 'function') cb.onFirstInteract();
        }
      }
    }

    // Mouse events
    canvas.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      onStartDrag(e.clientX, e.clientY);
    });
    global.addEventListener('mousemove', function (e) {
      if (pointerDown) onMoveDrag(e.clientX, e.clientY);
    });
    global.addEventListener('mouseup', function (e) {
      if (pointerDown) onEndDrag(e.clientX, e.clientY);
    });

    // Wheel zoom
    canvas.addEventListener(
      'wheel',
      function (e) {
        e.preventDefault();
        targetDistance = Math.max(5.4, Math.min(11.4, targetDistance + e.deltaY * 0.004));
        lastInteractAt = performance.now() * 0.001;
      },
      { passive: false }
    );

    // Touch events (orbit + pinch zoom + tap firework)
    canvas.addEventListener(
      'touchstart',
      function (e) {
        if (e.touches.length === 1) {
          onStartDrag(e.touches[0].clientX, e.touches[0].clientY);
        } else if (e.touches.length === 2) {
          pointerDown = false;
          var dx = e.touches[0].clientX - e.touches[1].clientX;
          var dy = e.touches[0].clientY - e.touches[1].clientY;
          pinchStartDist = Math.hypot(dx, dy) || 1;
          pinchStartCamDist = targetDistance;
          lastInteractAt = performance.now() * 0.001;
        }
      },
      { passive: true }
    );

    canvas.addEventListener(
      'touchmove',
      function (e) {
        if (e.touches.length === 1 && pointerDown) {
          e.preventDefault();
          onMoveDrag(e.touches[0].clientX, e.touches[0].clientY);
        } else if (e.touches.length === 2) {
          e.preventDefault();
          var dx = e.touches[0].clientX - e.touches[1].clientX;
          var dy = e.touches[0].clientY - e.touches[1].clientY;
          var dist = Math.hypot(dx, dy) || 1;
          var ratio = pinchStartDist / dist;
          targetDistance = Math.max(5.4, Math.min(11.4, pinchStartCamDist * ratio));
          lastInteractAt = performance.now() * 0.001;
        }
      },
      { passive: false }
    );

    canvas.addEventListener(
      'touchend',
      function (e) {
        if (pointerDown && e.changedTouches.length > 0) {
          var t = e.changedTouches[0];
          onEndDrag(t.clientX, t.clientY);
        }
      },
      { passive: true }
    );

    global.addEventListener('resize', resize);
    resize();

    var rafId = 0;
    function loop() {
      renderFrame(performance.now() * 0.001);
      rafId = global.requestAnimationFrame(loop);
    }
    rafId = global.requestAnimationFrame(loop);

    return {
      ignite: function () {
        if (igniting || ignited) return;
        igniting = true;
        igniteStartAt = performance.now() * 0.001;
      },
      isIgnited: function () {
        return ignited;
      },
      spawnFirework: spawnFirework,
      captureCanvas: function () {
        renderFrame(performance.now() * 0.001);
        return canvas;
      },
      destroy: function () {
        if (rafId) global.cancelAnimationFrame(rafId);
      }
    };
  }

  // Automatic Canvas 2D software 3D fallback if WebGL is unavailable
  function createFallback2D(canvas, cb) {
    var ctx = canvas.getContext('2d');
    var gen = generateTreeParticles();
    var data = gen.data;
    var count = Math.min(gen.count, 3200);
    var azimuth = 0;
    var morph = 0;
    var igniting = false;
    var ignited = false;
    var igniteStart = 0;

    function resize() {
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      canvas.width = Math.round((global.innerWidth || 390) * dpr);
      canvas.height = Math.round((global.innerHeight || 844) * dpr);
    }

    function draw() {
      var now = performance.now() * 0.001;
      if (igniting && !ignited) {
        morph = Math.min(1, (now - igniteStart) / 3.0);
        if (morph >= 1) {
          ignited = true;
          igniting = false;
          if (typeof cb.onIgniteComplete === 'function') cb.onIgniteComplete();
        }
      }
      azimuth += 0.006;

      var w = canvas.width;
      var h = canvas.height;
      var grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      grad.addColorStop(0, '#071624');
      grad.addColorStop(1, '#030710');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      var cs = Math.cos(azimuth);
      var sn = Math.sin(azimuth);
      var scale = Math.min(w, h) * 0.14;
      ctx.globalCompositeOperation = 'lighter';

      for (var i = 0; i < count; i++) {
        var idx = i * 13;
        var kind = data[idx + 12];
        var p = kind > 4.5 ? 1 : morph;
        var tx = data[idx] * p + data[idx + 3] * (1 - p);
        var ty = data[idx + 1] * p + data[idx + 4] * (1 - p);
        var tz = data[idx + 2] * p + data[idx + 5] * (1 - p);
        var rx = tx * cs - tz * sn;
        var rz = tx * sn + tz * cs;
        var persp = 8.0 / Math.max(1.5, 8.2 - rz);
        var sx = w * 0.5 + rx * scale * persp;
        var sy = h * 0.52 - ty * scale * persp;
        var rad = Math.max(1, data[idx + 9] * 0.25 * persp);
        ctx.fillStyle =
          'rgba(' +
          Math.round(data[idx + 6] * 255) + ',' +
          Math.round(data[idx + 7] * 255) + ',' +
          Math.round(data[idx + 8] * 255) + ',0.75)';
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    global.addEventListener('resize', resize);
    resize();
    function tick() {
      draw();
      global.requestAnimationFrame(tick);
    }
    global.requestAnimationFrame(tick);

    return {
      ignite: function () {
        if (igniting || ignited) return;
        igniting = true;
        igniteStart = performance.now() * 0.001;
      },
      isIgnited: function () { return ignited; },
      spawnFirework: function () {},
      captureCanvas: function () {
        draw();
        return canvas;
      },
      destroy: function () {}
    };
  }

  XmasApp.Tree3D = {
    create: createTree3D
  };
})(typeof window !== 'undefined' ? window : globalThis);
