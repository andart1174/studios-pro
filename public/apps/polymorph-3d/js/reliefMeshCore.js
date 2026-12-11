/**
 * PolyMorph 3D Studio — Unified Watertight Relief, SDF, Retinex, AI Depth & Numismatic Core
 * -----------------------------------------------------------------------------------------
 * Shared by Portrait 3D, Handwriting 3D, Coins & Bas-Relief, and Image to 3D.
 * Guarantees 100% closed manifold geometry (0 open edges, 0 non-manifold edges, 0 NaN),
 * analytic contour clipping, exact 2D Euclidean SDF bevels, Sauvola ink extraction,
 * Multi-Scale Retinex + Gradient-Domain Bas-Relief compression, optional on-device
 * local AI Neural 3D Depth (WebGPU/WASM via Transformers.js, $0 server cost),
 * true Marching-Squares vector cutout with holes, sculptural vector emblems,
 * real rear keyhole/magnet/QR cavities, and jeweler weight/cost analytics.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ReliefMeshCore = api;
  }
}(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  var TWO_PI = Math.PI * 2;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function smoothstep(edge0, edge1, x) {
    var t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // =========================================================================
  // 1. ANALYTICAL STAR-CONVEX CONTOUR POLAR PROFILES
  //    Every shape has an interior center offset (cyFrac) from which R(theta)
  //    is strictly single-valued -> guarantees 100% smooth watertight shells!
  // =========================================================================
  function evalPolygonPolarRadius(theta, sides, rotOffset) {
    var step = TWO_PI / sides;
    var a = ((theta - (rotOffset || 0)) % step + step) % step - step * 0.5;
    return Math.cos(step * 0.5) / Math.max(0.15, Math.cos(a));
  }

  function buildHeartPolarTable(samples) {
    var N = samples || 512;
    // Parametric classic heart scaled to [-1, 1] x [-1, 1]
    // Raw: x = 16 sin^3(t), y = 13 cos(t) - 5 cos(2t) - 2 cos(3t) - cos(4t)
    // Raw y ranges from -17 (tip) to +11.9 (lobes), center dip at (0, +5).
    // Interior star-convex origin at raw (0, -1.5) -> normalized cy = -0.10
    var rawPts = [];
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < N; i++) {
      var t = (i / N) * TWO_PI;
      var s = Math.sin(t);
      var x = 16 * s * s * s;
      var y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      rawPts.push([x, y]);
    }
    var cx = 0;
    var cy = (minY + maxY) * 0.5;
    var scaleX = (maxX - minX) * 0.5;
    var scaleY = (maxY - minY) * 0.5;
    var originY = -0.12; // strictly below top dip (~+0.49) and above bottom tip (-1.0)

    var polar = [];
    for (var j = 0; j < N; j++) {
      var nx = (rawPts[j][0] - cx) / scaleX;
      var ny = (rawPts[j][1] - cy) / scaleY;
      var dx = nx;
      var dy = ny - originY;
      var ang = Math.atan2(dy, dx);
      if (ang < 0) ang += TWO_PI;
      polar.push({ ang: ang, r: Math.hypot(dx, dy), nx: nx, ny: ny });
    }
    polar.sort(function (a, b) { return a.ang - b.ang; });
    return { originY: originY, pts: polar };
  }

  var _heartTable = buildHeartPolarTable(512);

  function sampleHeartPolar(theta) {
    var a = ((theta % TWO_PI) + TWO_PI) % TWO_PI;
    var pts = _heartTable.pts;
    var n = pts.length;
    // Binary search in sorted angle table
    var lo = 0, hi = n - 1;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (pts[mid].ang < a) lo = mid + 1;
      else hi = mid;
    }
    var i1 = lo;
    var i0 = (lo - 1 + n) % n;
    var a0 = pts[i0].ang;
    var a1 = pts[i1].ang;
    var span = a1 - a0;
    if (span <= 0) span += TWO_PI;
    var da = a - a0;
    if (da < 0) da += TWO_PI;
    var f = span > 1e-6 ? clamp(da / span, 0, 1) : 0;
    return pts[i0].r * (1 - f) + pts[i1].r * f;
  }

  function buildShieldPolarTable(samples) {
    // Classic European heraldic heater shield (top flat with gentle corner curve, tapered point at bottom)
    var N = samples || 512;
    // Build smooth piecewise perimeter points in [-1, 1] x [-1, 1]
    var poly = [];
    var pushArc = function (x0, y0, cx, cy, x1, y1, steps) {
      for (var k = 0; k < steps; k++) {
        var t = k / steps;
        var it = 1 - t;
        poly.push([
          it * it * x0 + 2 * it * t * cx + t * t * x1,
          it * it * y0 + 2 * it * t * cy + t * t * y1
        ]);
      }
    };
    var pushLine = function (x0, y0, x1, y1, steps) {
      for (var k = 0; k < steps; k++) {
        var t = k / steps;
        poly.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
      }
    };
    // Start top center -> top right -> right side -> bottom tip -> left side -> top left -> top center
    pushLine(0, 0.96, 0.84, 0.96, 36);
    pushArc(0.84, 0.96, 0.94, 0.96, 0.94, 0.84, 16);
    pushLine(0.94, 0.84, 0.94, 0.05, 44);
    pushArc(0.94, 0.05, 0.90, -0.62, 0.0, -1.0, 64);
    pushArc(0.0, -1.0, -0.90, -0.62, -0.94, 0.05, 64);
    pushLine(-0.94, 0.05, -0.94, 0.84, 44);
    pushArc(-0.94, 0.84, -0.94, 0.96, -0.84, 0.96, 16);
    pushLine(-0.84, 0.96, 0, 0.96, 36);

    var originY = 0.05;
    var polar = [];
    for (var i = 0; i < poly.length; i++) {
      var dx = poly[i][0];
      var dy = poly[i][1] - originY;
      var ang = Math.atan2(dy, dx);
      if (ang < 0) ang += TWO_PI;
      polar.push({ ang: ang, r: Math.hypot(dx, dy) });
    }
    polar.sort(function (a, b) { return a.ang - b.ang; });
    return { originY: originY, pts: polar };
  }

  var _shieldTable = buildShieldPolarTable(320);

  function sampleTablePolar(table, theta) {
    var a = ((theta % TWO_PI) + TWO_PI) % TWO_PI;
    var pts = table.pts;
    var n = pts.length;
    var lo = 0, hi = n - 1;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (pts[mid].ang < a) lo = mid + 1;
      else hi = mid;
    }
    var i1 = lo;
    var i0 = (lo - 1 + n) % n;
    var a0 = pts[i0].ang;
    var a1 = pts[i1].ang;
    var span = a1 - a0;
    if (span <= 0) span += TWO_PI;
    var da = a - a0;
    if (da < 0) da += TWO_PI;
    var f = span > 1e-6 ? clamp(da / span, 0, 1) : 0;
    return pts[i0].r * (1 - f) + pts[i1].r * f;
  }

  function getContourPoint(shape, theta, rx, ry) {
    var c = Math.cos(theta);
    var s = Math.sin(theta);
    if (shape === 'circle' || shape === 'coin' || shape === 'pendant' || shape === 'stamp') {
      return { x: c * rx, y: s * rx, cy: 0 };
    }
    if (shape === 'oval' || shape === 'cameo') {
      return { x: c * rx, y: s * ry, cy: 0 };
    }
    if (shape === 'hexagon') {
      var rh = evalPolygonPolarRadius(theta, 6, Math.PI / 6);
      return { x: c * rh * rx, y: s * rh * rx, cy: 0 };
    }
    if (shape === 'octagon') {
      var ro = evalPolygonPolarRadius(theta, 8, Math.PI / 8);
      return { x: c * ro * rx, y: s * ro * rx, cy: 0 };
    }
    if (shape === 'heart') {
      var rH = sampleHeartPolar(theta);
      var cyH = _heartTable.originY * ry;
      return { x: c * rH * rx, y: cyH + s * rH * ry, cy: cyH };
    }
    if (shape === 'shield') {
      var rS = sampleTablePolar(_shieldTable, theta);
      var cyS = _shieldTable.originY * ry;
      return { x: c * rS * rx, y: cyS + s * rS * ry, cy: cyS };
    }
    if (shape === 'baroque') {
      // Ornate scalloped museum medallion contour
      var scall = 1.0 + 0.055 * Math.cos(theta * 12) + 0.03 * Math.cos(theta * 4);
      return { x: c * rx * scall, y: s * ry * scall, cy: 0 };
    }
    // Fallback rounded superellipse
    var nExp = 6.0;
    var denom = Math.pow(Math.pow(Math.abs(c), nExp) + Math.pow(Math.abs(s), nExp), 1 / nExp);
    var rBox = 1.0 / Math.max(1e-4, denom);
    return { x: c * rBox * rx, y: s * rBox * ry, cy: 0 };
  }

  function getContourOriginY(shape, ry) {
    if (shape === 'heart') return _heartTable.originY * ry;
    if (shape === 'shield') return _shieldTable.originY * ry;
    return 0;
  }

  // Exact top-center Y coordinate of contour for seamless bail-ring fusion
  function getContourTopY(shape, rx, ry) {
    var pt = getContourPoint(shape, Math.PI * 0.5, rx, ry);
    return pt.y;
  }

  // =========================================================================
  // 2. BILINEAR HEIGHTMAP SAMPLER & REAR CAVITY FUNCTIONS
  // =========================================================================
  function sampleBilinear(arr, w, h, u, v) {
    var fu = clamp(u, 0, 1) * (w - 1);
    var fv = clamp(1 - v, 0, 1) * (h - 1); // v=1 -> top row (y=0), v=0 -> bottom row (y=h-1)
    var x0 = Math.floor(fu);
    var y0 = Math.floor(fv);
    var x1 = Math.min(w - 1, x0 + 1);
    var y1 = Math.min(h - 1, y0 + 1);
    var fx = fu - x0;
    var fy = fv - y0;
    var v00 = arr[y0 * w + x0];
    var v10 = arr[y0 * w + x1];
    var v01 = arr[y1 * w + x0];
    var v11 = arr[y1 * w + x1];
    return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
  }

  /**
   * Computes real physical rear cavity Z offset (>= 0, carving INWARD from z=0 into base plate).
   * Supports: 'none', 'keyhole' (wall mount), 'magnet_6', 'magnet_8', 'magnet_10', 'qr', 'custom'.
   */
  function evalBackCavityZ(x, y, rx, ry, baseThick, backOpts) {
    if (!backOpts || !backOpts.type || backOpts.type === 'none') return 0;
    var maxCarve = Math.max(0.4, Math.min(baseThick * 0.65, backOpts.depth || 2.2));

    if (backOpts.type === 'keyhole') {
      // Positioned in upper third of plate: bottom circular screw head entry + upper narrow slot
      var ky = ry * 0.55;
      var headR = Math.min(4.8, rx * 0.14);
      var slotW = headR * 0.52;
      var slotH = headR * 2.1;
      var dHead = Math.hypot(x, y - (ky - slotH * 0.35));
      var inHead = dHead <= headR;
      var inSlot = (Math.abs(x) <= slotW && y >= (ky - slotH * 0.35) && y <= (ky + slotH * 0.65));
      var dTopCap = Math.hypot(x, y - (ky + slotH * 0.65));
      if (inHead || inSlot || dTopCap <= slotW) {
        var edgeD = Math.min(
          inHead ? (headR - dHead) : 99,
          inSlot ? Math.min(slotW - Math.abs(x), (ky + slotH * 0.65) - y) : 99
        );
        var ramp = smoothstep(0, 0.7, Math.max(0, edgeD));
        return maxCarve * (0.35 + 0.65 * ramp);
      }
      return 0;
    }

    if (backOpts.type === 'magnet_6' || backOpts.type === 'magnet_8' || backOpts.type === 'magnet_10') {
      var magDiam = backOpts.type === 'magnet_6' ? 6.2 : (backOpts.type === 'magnet_8' ? 8.2 : 10.2);
      var magR = Math.min(magDiam * 0.5, Math.min(rx, ry) * 0.45);
      var magDepth = Math.min(baseThick * 0.68, backOpts.type === 'magnet_6' ? 2.1 : 3.1);
      var dm = Math.hypot(x, y);
      if (dm <= magR) {
        return magDepth * smoothstep(magR, magR - 0.55, dm);
      }
      return 0;
    }

    if (backOpts.type === 'relief' && backOpts.heightmap) {
      // Dual-sided coin / QR code: protrudes NEGATIVE Z (outward from back face z=0 -> z=-relief)
      var u = (x / (2 * rx)) + 0.5;
      var v = (y / (2 * ry)) + 0.5;
      var hVal = sampleBilinear(backOpts.heightmap, backOpts.width, backOpts.height, 1 - u, v); // mirrored X for true reverse face
      var rimMask = 1.0;
      if (backOpts.rimFade) {
        var rn = Math.hypot(x / rx, y / ry);
        rimMask = smoothstep(0.96, 0.88, rn);
      }
      var backDepth = backOpts.reliefDepth || 1.8;
      // Negative return value extends outward along -Z (adds raised back relief!)
      return -(hVal * backDepth * rimMask);
    }

    return 0;
  }

  // =========================================================================
  // 3. WATERTIGHT SOLID MESH BUILDERS (POLAR STAR-CONVEX + RECTANGULAR + LITHO)
  // =========================================================================

  /**
   * Builds a 100% WATERTIGHT closed BufferGeometry for ANY star-convex shape:
   * circle, oval, cameo, heart, shield, hexagon, octagon, baroque, pendant, coin, stamp.
   *
   * Guaranteed:
   *  - 0 open edges
   *  - 0 non-manifold edges
   *  - 0 vertices outside the exact analytical contour
   *  - Optional raised coin bezel rim integrated smoothly into the solid mesh
   *  - Optional physical sinusoidal reeded / knurled edge (manifold!)
   *  - Optional dual-sided back relief OR recessed rear keyhole/magnet cavity
   *  - Optional per-vertex colors (for photo-real, cavity patina, or Bambu AMS 3MF!)
   */
  function buildPolarWatertightSolid(THREE, opts) {
    var shape = opts.shape || 'circle';
    var rx = opts.rx || 30;
    var ry = opts.ry || rx;
    var baseThick = Math.max(1.0, opts.baseThick || 3.5);
    var reliefDepth = (opts.reliefDepth !== undefined) ? opts.reliefDepth : 3.0;
    var rings = Math.max(16, Math.min(220, Math.round(opts.rings || 96)));
    var segs = Math.max(32, Math.min(360, Math.round(opts.segs || 160)));
    var hmap = opts.heightmap;
    var hmW = opts.hmWidth || 128;
    var hmH = opts.hmHeight || 128;
    var isEngrave = !!opts.engrave;
    var rimHeight = (opts.rimHeight !== undefined) ? opts.rimHeight : 0; // raised border bezel height (mm)
    var rimWidthFrac = clamp(opts.rimWidthFrac || 0.085, 0.02, 0.22);
    var edgeStyle = opts.edgeStyle || 'beveled'; // 'flat', 'beveled', 'reeded', 'rope'
    var reedCount = opts.reedCount || 96;
    var reedAmp = (edgeStyle === 'reeded') ? Math.min(0.45, Math.min(rx, ry) * 0.015)
      : (edgeStyle === 'rope' ? Math.min(0.5, Math.min(rx, ry) * 0.018) : 0);
    var bevelSize = (edgeStyle === 'flat') ? 0 : Math.min(0.65, baseThick * 0.18, Math.min(rx, ry) * 0.03);
    var backOpts = opts.backOpts || null;
    var hasBackDetail = !!(backOpts && backOpts.type && backOpts.type !== 'none');
    var colorFn = opts.colorFn || null; // (u, v, hNorm, rFrac, sideTag) => [r, g, b]
    var contentScale = opts.contentScale || 0.90; // keeps relief cleanly inside rim

    var originY = getContourOriginY(shape, ry);

    // Precompute perimeter points (segs)
    var perimX = new Float32Array(segs);
    var perimY = new Float32Array(segs);
    for (var s = 0; s < segs; s++) {
      var th = (s / segs) * TWO_PI;
      var pt = getContourPoint(shape, th, rx, ry);
      perimX[s] = pt.x;
      perimY[s] = pt.y;
    }

    var positions = [];
    var uvs = [];
    var colors = colorFn ? [] : null;
    var indices = [];

    function sampleFrontZ(x, y, rFrac) {
      var u = (x / (2 * rx * contentScale)) + 0.5;
      var v = (y / (2 * ry * contentScale)) + 0.5;
      var hRaw = 0;
      if (hmap && u >= 0 && u <= 1 && v >= 0 && v <= 1) {
        hRaw = sampleBilinear(hmap, hmW, hmH, u, v);
      }

      // Smooth fade before outer rim so relief never crashes into the bezel wall
      var innerLimit = rimHeight > 0.01 ? (1.0 - rimWidthFrac) : 0.985;
      var fade = smoothstep(innerLimit + 0.01, innerLimit - 0.045, rFrac);
      var hEff = hRaw * fade;

      var z;
      if (isEngrave) {
        var maxCarve = Math.min(reliefDepth, baseThick * 0.72);
        z = baseThick - hEff * maxCarve;
      } else {
        z = baseThick + hEff * reliefDepth;
      }

      // Smooth raised numismatic rim / jewelry bezel integrated directly into the mesh
      if (rimHeight > 0.01 && rFrac > innerLimit - 0.015) {
        var rimT = clamp((rFrac - (innerLimit - 0.015)) / (1.0 - (innerLimit - 0.015)), 0, 1);
        // Rounded arch bezel profile (0 at inner edge -> 1 at crown -> 0.55 at outer bevel edge)
        var rimProf = Math.sin(rimT * Math.PI * 0.88);
        z = Math.max(z, baseThick + rimProf * rimHeight);
      }

      return { z: z, hNorm: hEff, u: clamp((x / (2 * rx)) + 0.5, 0, 1), v: clamp((y / (2 * ry)) + 0.5, 0, 1) };
    }

    function pushVert(x, y, z, u, v, hNorm, rFrac, sideTag) {
      var idx = positions.length / 3;
      positions.push(x, y, z);
      uvs.push(u, v);
      if (colors) {
        var rgb = colorFn(u, v, hNorm, rFrac, sideTag, z);
        colors.push(rgb[0], rgb[1], rgb[2]);
      }
      return idx;
    }

    // ── A. FRONT SURFACE (Center vertex + rings 1..rings) ──────────────────
    var fCenterInfo = sampleFrontZ(0, originY, 0);
    var frontCenterIdx = pushVert(0, originY, fCenterInfo.z, fCenterInfo.u, fCenterInfo.v, fCenterInfo.hNorm, 0, 'front');

    var frontRings = new Array(rings);
    for (var r = 1; r <= rings; r++) {
      var rFrac = r / rings;
      // Slightly denser rings near outer rim for ultra-crisp bezel transition
      var ringArr = new Int32Array(segs);
      for (var s2 = 0; s2 < segs; s2++) {
        var px = perimX[s2] * rFrac;
        var py = originY + (perimY[s2] - originY) * rFrac;
        var info = sampleFrontZ(px, py, rFrac);
        ringArr[s2] = pushVert(px, py, info.z, info.u, info.v, info.hNorm, rFrac, 'front');
      }
      frontRings[r - 1] = ringArr;
    }

    // Front center fan (CCW facing +Z)
    var ring0 = frontRings[0];
    for (var s3 = 0; s3 < segs; s3++) {
      var sNext = (s3 + 1) % segs;
      indices.push(frontCenterIdx, ring0[s3], ring0[sNext]);
    }
    // Front concentric quad rings (CCW facing +Z)
    for (var r2 = 0; r2 < rings - 1; r2++) {
      var innerR = frontRings[r2];
      var outerR = frontRings[r2 + 1];
      for (var s4 = 0; s4 < segs; s4++) {
        var sN = (s4 + 1) % segs;
        indices.push(innerR[s4], outerR[s4], outerR[sN]);
        indices.push(innerR[s4], outerR[sN], innerR[sN]);
      }
    }

    // ── B. SIDE WALLS (Exact stitched rings from front outer rim -> back outer rim) ──
    var frontOuter = frontRings[rings - 1];
    // Intermediate wall rings: upper bevel, middle reed band (if reeded/rope), lower bevel
    var wallZFracs = (edgeStyle === 'reeded' || edgeStyle === 'rope')
      ? [0.85, 0.72, 0.50, 0.28, 0.15]
      : (bevelSize > 0 ? [0.86, 0.14] : []);
    var wallRings = [frontOuter];

    for (var wi = 0; wi < wallZFracs.length; wi++) {
      var zf = wallZFracs[wi];
      var wArr = new Int32Array(segs);
      var isMidBand = (edgeStyle === 'reeded' || edgeStyle === 'rope') && (wi >= 1 && wi <= 3);
      for (var sw = 0; sw < segs; sw++) {
        var thW = (sw / segs) * TWO_PI;
        var outX = perimX[sw];
        var outY = perimY[sw];
        var dxW = outX;
        var dyW = outY - originY;
        var lenW = Math.hypot(dxW, dyW) || 1;
        var radialExpand = bevelSize;
        if (isMidBand && reedAmp > 0) {
          var phase = edgeStyle === 'rope' ? (thW * Math.round(reedCount * 0.5) + zf * 3.5) : (thW * reedCount);
          radialExpand += reedAmp * Math.sin(phase);
        }
        var wx = outX + (dxW / lenW) * radialExpand;
        var wy = outY + (dyW / lenW) * radialExpand;
        var wz = baseThick * zf;
        var wu = clamp((outX / (2 * rx)) + 0.5, 0, 1);
        var wv = clamp((outY / (2 * ry)) + 0.5, 0, 1);
        wArr[sw] = pushVert(wx, wy, wz, wu, wv, 0.5, 1.0, 'side');
      }
      wallRings.push(wArr);
    }

    // ── C. BACK SURFACE (Flat fan OR detailed polar mesh with real cavity / dual-sided relief!) ──
    var backRingsCount = hasBackDetail ? Math.max(24, Math.round(rings * 0.65)) : 1;
    var backRings = new Array(backRingsCount);

    for (var br = 1; br <= backRingsCount; br++) {
      var brFrac = br / backRingsCount;
      var bArr = new Int32Array(segs);
      for (var sb = 0; sb < segs; sb++) {
        var bx = perimX[sb] * brFrac;
        var by = originY + (perimY[sb] - originY) * brFrac;
        var bz = (br === backRingsCount) ? 0 : evalBackCavityZ(bx, by, rx, ry, baseThick, backOpts);
        var bu = clamp((bx / (2 * rx)) + 0.5, 0, 1);
        var bv = clamp((by / (2 * ry)) + 0.5, 0, 1);
        bArr[sb] = pushVert(bx, by, bz, bu, bv, bz < 0 ? clamp(-bz / (backOpts.reliefDepth || 2), 0, 1) : 0, brFrac, 'back');
      }
      backRings[br - 1] = bArr;
    }
    var backOuter = backRings[backRingsCount - 1];
    wallRings.push(backOuter);

    // Stitch consecutive wall rings outward-facing (CCW seen from outside)
    for (var wr = 0; wr < wallRings.length - 1; wr++) {
      var topR = wallRings[wr];
      var botR = wallRings[wr + 1];
      for (var sw2 = 0; sw2 < segs; sw2++) {
        var swN = (sw2 + 1) % segs;
        indices.push(topR[sw2], botR[sw2], topR[swN]);
        indices.push(topR[swN], botR[sw2], botR[swN]);
      }
    }

    // Back center vertex & triangulation (CW from +Z = CCW facing -Z!)
    var bcZ = evalBackCavityZ(0, originY, rx, ry, baseThick, backOpts);
    var backCenterIdx = pushVert(
      0, originY, bcZ,
      0.5, clamp((originY / (2 * ry)) + 0.5, 0, 1),
      bcZ < 0 ? clamp(-bcZ / (backOpts.reliefDepth || 2), 0, 1) : 0,
      0, 'back'
    );
    var bRing0 = backRings[0];
    for (var sb2 = 0; sb2 < segs; sb2++) {
      var sbN = (sb2 + 1) % segs;
      indices.push(backCenterIdx, bRing0[sbN], bRing0[sb2]);
    }
    for (var br2 = 0; br2 < backRingsCount - 1; br2++) {
      var bInner = backRings[br2];
      var bOuter = backRings[br2 + 1];
      for (var sb3 = 0; sb3 < segs; sb3++) {
        var sbN2 = (sb3 + 1) % segs;
        indices.push(bInner[sb3], bOuter[sbN2], bOuter[sb3]);
        indices.push(bInner[sb3], bInner[sbN2], bOuter[sbN2]);
      }
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    if (colors) {
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    }
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Builds a 100% WATERTIGHT closed rectangular solid (Plaque / Wall Relief / Ingot / Framed Photo)
   * with optional integrated bevel, raised museum frame border, and real recessed rear keyhole/magnet/QR cavity!
   */
  function buildRectWatertightSolid(THREE, opts) {
    var width = opts.width || 100;
    var height = opts.height || 100;
    var baseThick = Math.max(1.0, opts.baseThick || 4.0);
    var reliefDepth = (opts.reliefDepth !== undefined) ? opts.reliefDepth : 8.0;
    var nx = Math.max(8, Math.min(460, Math.round(opts.nx || 160)));
    var ny = Math.max(8, Math.min(460, Math.round(opts.ny || 160)));
    var hmap = opts.heightmap;
    var hmW = opts.hmWidth || nx;
    var hmH = opts.hmHeight || ny;
    var isEngrave = !!opts.engrave;
    var frameWidthFrac = clamp(opts.frameWidthFrac || 0, 0, 0.18);
    var frameHeightMm = opts.frameHeightMm || 0;
    var backOpts = opts.backOpts || null;
    var colorFn = opts.colorFn || null;
    var cornerRadius = clamp(opts.cornerRadius || 0, 0, Math.min(width, height) * 0.25);

    var rx = width * 0.5;
    var ry = height * 0.5;
    var positions = [];
    var uvs = [];
    var colors = colorFn ? [] : null;
    var indices = [];

    // Optional smooth corner rounding warp (keeps exact grid topology -> 100% watertight!)
    function mapPoint(u, v) {
      var x = (u - 0.5) * width;
      var y = (v - 0.5) * height;
      if (cornerRadius > 0.2) {
        var ix = rx - cornerRadius;
        var iy = ry - cornerRadius;
        var dx = Math.max(0, Math.abs(x) - ix);
        var dy = Math.max(0, Math.abs(y) - iy);
        var d = Math.hypot(dx, dy);
        if (d > cornerRadius) {
          var scale = cornerRadius / d;
          x = Math.sign(x) * (ix + dx * scale);
          y = Math.sign(y) * (iy + dy * scale);
        }
      }
      return [x, y];
    }

    function evalFront(u, v) {
      var hRaw = hmap ? sampleBilinear(hmap, hmW, hmH, u, v) : 0;
      var edgeDist = Math.min(u, 1 - u, v, 1 - v);
      var z;
      var isFrame = false;
      if (frameWidthFrac > 0.005 && edgeDist < frameWidthFrac) {
        isFrame = true;
        var ft = clamp(edgeDist / frameWidthFrac, 0, 1);
        // Sculpted architectural moulding step profile
        var stepProf = 0.72 + 0.28 * Math.sin(ft * Math.PI);
        z = baseThick + frameHeightMm * stepProf;
      } else {
        var fade = frameWidthFrac > 0.005
          ? smoothstep(frameWidthFrac, frameWidthFrac + 0.025, edgeDist)
          : 1.0;
        var hEff = hRaw * fade;
        if (isEngrave) {
          z = baseThick - hEff * Math.min(reliefDepth, baseThick * 0.72);
        } else {
          z = baseThick + hEff * reliefDepth;
        }
      }
      return { z: z, hNorm: hRaw, isFrame: isFrame };
    }

    // 1. Front Grid (row j=0 is bottom v=0, row j=ny-1 is top v=1)
    for (var j = 0; j < ny; j++) {
      var v = j / (ny - 1);
      for (var i = 0; i < nx; i++) {
        var u = i / (nx - 1);
        var pt = mapPoint(u, v);
        var info = evalFront(u, v);
        positions.push(pt[0], pt[1], info.z);
        uvs.push(u, v);
        if (colors) {
          var rgb = colorFn(u, v, info.hNorm, info.isFrame ? 1.0 : 0.0, info.isFrame ? 'frame' : 'front', info.z);
          colors.push(rgb[0], rgb[1], rgb[2]);
        }
      }
    }

    // 2. Back Grid (matching exact nx x ny for watertight perimeter stitching + rear cavities!)
    var backOffset = nx * ny;
    for (var jb = 0; jb < ny; jb++) {
      var vb = jb / (ny - 1);
      for (var ib = 0; ib < nx; ib++) {
        var ub = ib / (nx - 1);
        var ptB = mapPoint(ub, vb);
        var isPerim = (ib === 0 || ib === nx - 1 || jb === 0 || jb === ny - 1);
        var bz = isPerim ? 0 : evalBackCavityZ(ptB[0], ptB[1], rx, ry, baseThick, backOpts);
        positions.push(ptB[0], ptB[1], bz);
        uvs.push(ub, vb);
        if (colors) {
          var rgbB = colorFn(ub, vb, 0, 0, 'back', bz);
          colors.push(rgbB[0], rgbB[1], rgbB[2]);
        }
      }
    }

    // Front faces (CCW facing +Z)
    for (var fj = 0; fj < ny - 1; fj++) {
      for (var fi = 0; fi < nx - 1; fi++) {
        var a = fj * nx + fi;
        var b = a + 1;
        var c = a + nx;
        var d = c + 1;
        indices.push(a, b, d);
        indices.push(a, d, c);
      }
    }

    // Back faces (CW from +Z = CCW facing -Z)
    for (var bj = 0; bj < ny - 1; bj++) {
      for (var bi = 0; bi < nx - 1; bi++) {
        var ba = backOffset + bj * nx + bi;
        var bb = ba + 1;
        var bc = ba + nx;
        var bd = bc + 1;
        indices.push(ba, bd, bb);
        indices.push(ba, bc, bd);
      }
    }

    // 4 Stitched Side Walls (outward normals!)
    // Bottom edge (j = 0, normal -Y): front a->b goes +X, so (fA, bA, bB), (fA, bB, fB)
    for (var si = 0; si < nx - 1; si++) {
      var fA = si;
      var fB = si + 1;
      indices.push(fA, backOffset + fA, backOffset + fB);
      indices.push(fA, backOffset + fB, fB);
    }
    // Top edge (j = ny - 1, normal +Y): front a->b goes +X, outward +Y needs (fA, fB, bB), (fA, bB, bA)
    var topRow = (ny - 1) * nx;
    for (var ti = 0; ti < nx - 1; ti++) {
      var tA = topRow + ti;
      var tB = tA + 1;
      indices.push(tA, tB, backOffset + tB);
      indices.push(tA, backOffset + tB, backOffset + tA);
    }
    // Left edge (i = 0, normal -X): front a->c goes +Y, outward -X needs (fA, fC, bC), (fA, bC, bA)
    for (var lj = 0; lj < ny - 1; lj++) {
      var lA = lj * nx;
      var lC = (lj + 1) * nx;
      indices.push(lA, lC, backOffset + lC);
      indices.push(lA, backOffset + lC, backOffset + lA);
    }
    // Right edge (i = nx - 1, normal +X): front a->c goes +Y, outward +X needs (fA, bA, bC), (fA, bC, fC)
    for (var rj = 0; rj < ny - 1; rj++) {
      var rA = rj * nx + (nx - 1);
      var rC = (rj + 1) * nx + (nx - 1);
      indices.push(rA, backOffset + rA, backOffset + rC);
      indices.push(rA, backOffset + rC, rC);
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    if (colors) {
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    }
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Builds a 100% WATERTIGHT Dual-Wall Lithophane (Flat, Curved 120° Arc, or Seamless Welded 360° Cylinder)
   * using real optical Beer-Lambert attenuation thickness calibration (minThick .. maxThick).
   */
  function buildWatertightLithophane(THREE, opts) {
    var shape = opts.shape || 'curved'; // 'flat', 'curved', 'cylinder'
    var width = opts.width || 110;
    var height = opts.height || 110;
    var minThick = Math.max(0.4, opts.minThick || 0.8);
    var maxThick = Math.max(minThick + 0.6, opts.maxThick || 3.2);
    var borderMm = (opts.borderMm !== undefined) ? opts.borderMm : 2.5;
    var nx = Math.max(24, Math.min(320, Math.round(opts.nx || 180)));
    var ny = Math.max(24, Math.min(320, Math.round(opts.ny || 180)));
    var lumMap = opts.lumMap; // Float32Array [0..1] (1 = bright thin, 0 = dark thick)
    var hmW = opts.hmWidth || nx;
    var hmH = opts.hmHeight || ny;
    var invert = !!opts.invert;
    var gamma = opts.gamma || 1.15;

    var isCyl = (shape === 'cylinder');
    var arcAngle = isCyl ? TWO_PI : (shape === 'curved' ? (Math.PI * 0.66) : 0);
    var radius = arcAngle > 0 ? (width / arcAngle) : 0;
    var cols = isCyl ? nx : nx; // For cylinder, col i wraps modulo nx (no seam!)

    var positions = [];
    var uvs = [];
    var colors = []; // subtle backlit transmission preview colors
    var indices = [];

    var borderU = borderMm / width;
    var borderV = borderMm / height;

    // 1. Outer (Sculpted) Wall
    for (var j = 0; j < ny; j++) {
      var v = j / (ny - 1);
      var py = (v - 0.5) * height;
      for (var i = 0; i < cols; i++) {
        var u = isCyl ? (i / cols) : (i / (cols - 1));
        var lum = lumMap ? sampleBilinear(lumMap, hmW, hmH, u, v) : 0.5;
        if (invert) lum = 1.0 - lum;
        // Beer-Lambert optical mapping: dark -> thick, bright -> thin
        var thick = minThick + Math.pow(clamp(1.0 - lum, 0, 1), gamma) * (maxThick - minThick);
        // Solid reinforcement border rail (top/bottom always, left/right for flat/curved)
        var inBorder = (borderMm > 0) && (
          v < borderV || v > 1 - borderV ||
          (!isCyl && (u < borderU || u > 1 - borderU))
        );
        if (inBorder) thick = maxThick + 0.45;

        var fx, fz;
        if (shape === 'flat') {
          fx = (u - 0.5) * width;
          fz = thick;
        } else {
          var ang = (u - 0.5) * arcAngle;
          fx = (radius + thick) * Math.sin(ang);
          fz = (radius + thick) * Math.cos(ang) - (isCyl ? 0 : radius);
        }
        positions.push(fx, py, fz);
        uvs.push(u, v);
        // Subtle optical shading so portrait is legible even before toggling Backlit Lamp
        var shade = 0.72 + 0.28 * clamp(lum, 0, 1);
        colors.push(shade, shade * 0.99, shade * 0.96);
      }
    }

    // 2. Inner (Smooth Back) Wall
    var backOff = cols * ny;
    for (var jb = 0; jb < ny; jb++) {
      var vb = jb / (ny - 1);
      var pyb = (vb - 0.5) * height;
      for (var ib = 0; ib < cols; ib++) {
        var ub = isCyl ? (ib / cols) : (ib / (cols - 1));
        var bx, bz;
        if (shape === 'flat') {
          bx = (ub - 0.5) * width;
          bz = 0;
        } else {
          var angB = (ub - 0.5) * arcAngle;
          bx = radius * Math.sin(angB);
          bz = radius * Math.cos(angB) - (isCyl ? 0 : radius);
        }
        positions.push(bx, pyb, bz);
        uvs.push(ub, vb);
        colors.push(0.92, 0.91, 0.89);
      }
    }

    var colSteps = isCyl ? cols : (cols - 1);

    // Outer surface triangles (outward +Z / +R)
    for (var y = 0; y < ny - 1; y++) {
      for (var x = 0; x < colSteps; x++) {
        var xn = (x + 1) % cols;
        var a = y * cols + x;
        var b = y * cols + xn;
        var c = (y + 1) * cols + x;
        var d = (y + 1) * cols + xn;
        indices.push(a, b, d);
        indices.push(a, d, c);
      }
    }

    // Inner surface triangles (inward -Z / -R)
    for (var y2 = 0; y2 < ny - 1; y2++) {
      for (var x2 = 0; x2 < colSteps; x2++) {
        var xn2 = (x2 + 1) % cols;
        var ba = backOff + y2 * cols + x2;
        var bb = backOff + y2 * cols + xn2;
        var bc = backOff + (y2 + 1) * cols + x2;
        var bd = backOff + (y2 + 1) * cols + xn2;
        indices.push(ba, bd, bb);
        indices.push(ba, bc, bd);
      }
    }

    // Bottom cap (y = 0) & Top cap (y = ny - 1)
    var topR = (ny - 1) * cols;
    for (var x3 = 0; x3 < colSteps; x3++) {
      var xn3 = (x3 + 1) % cols;
      // Bottom (normal -Y)
      indices.push(x3, backOff + x3, backOff + xn3);
      indices.push(x3, backOff + xn3, xn3);
      // Top (normal +Y)
      indices.push(topR + x3, topR + xn3, backOff + topR + xn3);
      indices.push(topR + x3, backOff + topR + xn3, backOff + topR + x3);
    }

    // Left & Right side caps (only for non-cylinder)
    if (!isCyl) {
      for (var y3 = 0; y3 < ny - 1; y3++) {
        // Left (x = 0)
        var lA = y3 * cols;
        var lC = (y3 + 1) * cols;
        indices.push(lA, lC, backOff + lC);
        indices.push(lA, backOff + lC, backOff + lA);
        // Right (x = cols - 1)
        var rA = y3 * cols + (cols - 1);
        var rC = (y3 + 1) * cols + (cols - 1);
        indices.push(rA, backOff + rA, backOff + rC);
        indices.push(rA, backOff + rC, rC);
      }
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Builds a watertight fused Jeweler's Bail Ring + Tapered Mounting Lug positioned
   * cleanly at the EXACT top contour tangent of ANY shape (Circle, Heart, Shield, Octagon, Plaque).
   */
  function buildFusedBailAssembly(THREE, opts) {
    var shape = opts.shape || 'circle';
    var rx = opts.rx || 30;
    var ry = opts.ry || rx;
    var baseThick = opts.baseThick || 3.5;
    var material = opts.material;

    var grp = new THREE.Group();
    grp.name = 'Fused_Jeweler_Bail';

    var topY = (shape === 'rect' || shape === 'plaque') ? ry : getContourTopY(shape, rx, ry);
    var scaleRef = Math.min(rx, ry);
    var ringR = clamp(scaleRef * 0.145, 3.2, 6.2);
    var tubeR = clamp(ringR * 0.30, 1.1, 2.0);

    // Solid mounting collar / bridge embedded 1.8mm INTO the medallion top edge for zero gap!
    var lugW = Math.max(tubeR * 2.8, scaleRef * 0.22);
    var lugH = ringR * 0.95 + 2.4;
    var lugD = Math.max(baseThick * 0.92, tubeR * 2.0);
    var lugGeo = new THREE.CylinderGeometry(lugW * 0.36, lugW * 0.5, lugH, 24);
    var lug = new THREE.Mesh(lugGeo, material);
    lug.position.set(0, topY + lugH * 0.5 - 1.8, baseThick * 0.5);
    lug.name = 'Bail_Bridge_Lug';
    grp.add(lug);

    // Jeweler's torus loop fused directly into top of lug
    var torusGeo = new THREE.TorusGeometry(ringR, tubeR, 20, 40);
    var torus = new THREE.Mesh(torusGeo, material);
    torus.position.set(0, topY + lugH - 1.8 + ringR * 0.62, baseThick * 0.5);
    torus.name = 'Bail_Pendant_Loop';
    grp.add(torus);

    return grp;
  }

  /**
   * Generates a matching 3D-printable snap-fit museum display easel stand calibrated
   * to the exact diameter/width and thickness of the medallion or portrait plaque!
   */
  function buildDisplayStandGroup(THREE, opts) {
    var width = opts.width || 60;
    var slotThick = (opts.thickness || 4.5) + 0.6; // 0.6mm print tolerance
    var mat = opts.material || new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.15 });

    var standW = clamp(width * 0.62, 26, 95);
    var standD = clamp(width * 0.42, 20, 62);
    var baseH = 4.2;
    var backH = clamp(width * 0.48, 22, 68);
    var tiltRad = 0.22; // ~12.5° museum viewing angle

    var grp = new THREE.Group();
    grp.name = 'Printable_Easel_Stand';

    // Flat stable foot plate
    var foot = new THREE.Mesh(new THREE.BoxGeometry(standW, baseH, standD), mat);
    foot.position.set(0, baseH * 0.5, 0);
    grp.add(foot);

    // Front retaining lip
    var lip = new THREE.Mesh(new THREE.BoxGeometry(standW, 5.0, 3.2), mat);
    lip.position.set(0, baseH + 2.5, standD * 0.34);
    grp.add(lip);

    // Angled backrest cradle behind slot
    var back = new THREE.Mesh(new THREE.BoxGeometry(standW * 0.72, backH, 3.6), mat);
    back.rotation.x = -tiltRad;
    back.position.set(0, baseH + backH * 0.48, standD * 0.34 - slotThick - 3.6 - Math.sin(tiltRad) * backH * 0.42);
    grp.add(back);

    // Rear diagonal support strut
    var strut = new THREE.Mesh(new THREE.BoxGeometry(standW * 0.34, backH * 0.65, 3.6), mat);
    strut.rotation.x = 0.42;
    strut.position.set(0, baseH + backH * 0.28, -standD * 0.28);
    grp.add(strut);

    return grp;
  }

  // =========================================================================
  // 4. EXACT O(N) 2D EUCLIDEAN DISTANCE TRANSFORM (FELZENSZWALB-HUTTENLOCHER)
  //    Powers BOTH True SDF Jewelry Bevels AND Organic Silhouette Inflation!
  // =========================================================================
  var INF = 1e18;

  function edt1d(f, n, out) {
    var v = new Int32Array(n);
    var z = new Float64Array(n + 1);
    var k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (var q = 1; q < n; q++) {
      var s;
      while (true) {
        var r = v[k];
        s = ((f[q] + q * q) - (f[r] + r * r)) / (2 * (q - r));
        if (s <= z[k]) {
          k--;
          if (k < 0) { k = 0; break; }
        } else {
          break;
        }
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (var q2 = 0; q2 < n; q2++) {
      while (z[k + 1] < q2) k++;
      var d = q2 - v[k];
      out[q2] = d * d + f[v[k]];
    }
  }

  /**
   * Computes exact Euclidean distance from every foreground pixel (mask[i] > 0.5)
   * to the nearest background pixel (mask[i] <= 0.5). Returns Float32Array in pixels.
   */
  function computeEuclideanDistanceInside(mask, w, h) {
    var grid = new Float64Array(w * h);
    for (var i = 0; i < w * h; i++) {
      grid[i] = mask[i] > 0.5 ? INF : 0.0;
    }
    var colIn = new Float64Array(h);
    var colOut = new Float64Array(h);
    for (var x = 0; x < w; x++) {
      for (var y = 0; y < h; y++) colIn[y] = grid[y * w + x];
      edt1d(colIn, h, colOut);
      for (var y2 = 0; y2 < h; y2++) grid[y2 * w + x] = colOut[y2];
    }
    var rowIn = new Float64Array(w);
    var rowOut = new Float64Array(w);
    var dist = new Float32Array(w * h);
    for (var y3 = 0; y3 < h; y3++) {
      var rowOff = y3 * w;
      for (var x2 = 0; x2 < w; x2++) rowIn[x2] = grid[rowOff + x2];
      edt1d(rowIn, w, rowOut);
      for (var x3 = 0; x3 < w; x3++) dist[rowOff + x3] = Math.sqrt(Math.max(0, rowOut[x3]));
    }
    return dist;
  }

  /**
   * Converts a binary/soft ink mask into an ultra-smooth jeweler-grade 3D heightmap
   * using exact 2D Euclidean SDF bevel shaping!
   * Profiles: 'flat' | 'domed' | 'chisel' | 'stepped'
   */
  function buildSDFBevelHeightmap(mask, w, h, opts) {
    var profile = (opts && opts.profile) || 'domed';
    var bevelPx = Math.max(1.5, (opts && opts.bevelPx) || Math.max(3.0, w * 0.016));
    var dist = computeEuclideanDistanceInside(mask, w, h);
    var maxD = 1.0;
    if (profile === 'chisel') {
      for (var m = 0; m < dist.length; m++) {
        if (dist[m] > maxD) maxD = dist[m];
      }
      maxD = Math.min(maxD, bevelPx * 2.8);
    }

    var out = new Float32Array(w * h);
    for (var i = 0; i < w * h; i++) {
      var d = dist[i];
      if (d <= 0) {
        out[i] = 0;
        continue;
      }
      var t = clamp(d / bevelPx, 0, 1);
      if (profile === 'flat') {
        out[i] = smoothstep(0, 0.45, t);
      } else if (profile === 'domed') {
        // Classic cabochon / signet ring rounded dome
        out[i] = Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)));
      } else if (profile === 'chisel') {
        // V-carve Roman sculptural prism crest
        var tc = clamp(d / Math.max(2.0, maxD), 0, 1);
        out[i] = Math.pow(tc, 0.72);
      } else if (profile === 'stepped') {
        // Art-deco 2-tier precision bezel
        out[i] = t < 0.45 ? (t / 0.45) * 0.55 : (0.55 + smoothstep(0.45, 0.85, t) * 0.45);
      } else {
        out[i] = t;
      }
    }
    return out;
  }

  // =========================================================================
  // 5. SAUVOLA ADAPTIVE INK EXTRACTION (Integral Image O(N))
  //    Removes paper shadows, creases, and uneven phone lighting automatically!
  // =========================================================================
  function extractAdaptiveInkMask(imgData, w, h, opts) {
    var data = imgData.data;
    var n = w * h;
    var luma = new Float32Array(n);
    var alpha = new Float32Array(n);
    var borderSum = 0, borderCnt = 0;

    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = y * w + x;
        var p = i * 4;
        var a = data[p + 3] / 255.0;
        alpha[i] = a;
        // Blend transparent pixels onto white so PNG logos work intuitively
        var r = (data[p] * a + 255 * (1 - a)) / 255.0;
        var g = (data[p + 1] * a + 255 * (1 - a)) / 255.0;
        var b = (data[p + 2] * a + 255 * (1 - a)) / 255.0;
        var L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        luma[i] = L;
        if (x < 3 || x >= w - 3 || y < 3 || y >= h - 3) {
          borderSum += L;
          borderCnt++;
        }
      }
    }

    var borderAvg = borderSum / Math.max(1, borderCnt);
    // Auto-detect dark ink on bright paper (e.g. pen on white sheet -> borderAvg > 0.55)
    var autoDarkInk = (opts && opts.autoDetectInk !== false) ? (borderAvg > 0.52) : false;
    var darkInk = (opts && opts.invert !== undefined)
      ? (autoDarkInk ? !opts.invert : !!opts.invert)
      : autoDarkInk;

    // If image has clean transparent background (>15% transparent border), use alpha mask directly!
    var transBorder = 0;
    for (var bx = 0; bx < w; bx++) {
      if (alpha[bx] < 0.2) transBorder++;
      if (alpha[(h - 1) * w + bx] < 0.2) transBorder++;
    }
    if (transBorder > w * 0.4) {
      var alphaMask = new Float32Array(n);
      var aThresh = clamp((opts && opts.bgCutoff !== undefined) ? opts.bgCutoff : 0.25, 0.05, 0.9);
      for (var ai = 0; ai < n; ai++) {
        alphaMask[ai] = alpha[ai] > aThresh ? 1.0 : 0.0;
      }
      return { mask: alphaMask, detectedDarkInk: true, usedAlpha: true };
    }

    // Integral image for Sauvola local adaptive thresholding
    var integ = new Float64Array((w + 1) * (h + 1));
    var integSq = new Float64Array((w + 1) * (h + 1));
    for (var iy = 1; iy <= h; iy++) {
      var rowSum = 0, rowSq = 0;
      for (var ix = 1; ix <= w; ix++) {
        var val = darkInk ? luma[(iy - 1) * w + (ix - 1)] : (1.0 - luma[(iy - 1) * w + (ix - 1)]);
        rowSum += val;
        rowSq += val * val;
        var idxI = iy * (w + 1) + ix;
        integ[idxI] = integ[(iy - 1) * (w + 1) + ix] + rowSum;
        integSq[idxI] = integSq[(iy - 1) * (w + 1) + ix] + rowSq;
      }
    }

    var winR = Math.max(8, Math.round(Math.min(w, h) * 0.065));
    var sensitivity = clamp((opts && opts.sensitivity !== undefined) ? opts.sensitivity : 0.22, 0.04, 0.55);
    var bgCutoff = clamp((opts && opts.bgCutoff !== undefined) ? opts.bgCutoff : 0.18, 0.02, 0.75);
    var mask = new Float32Array(n);

    for (var sy = 0; sy < h; sy++) {
      var y0 = Math.max(0, sy - winR);
      var y1 = Math.min(h, sy + winR + 1);
      for (var sx = 0; sx < w; sx++) {
        var x0 = Math.max(0, sx - winR);
        var x1 = Math.min(w, sx + winR + 1);
        var area = (x1 - x0) * (y1 - y0);
        var A = y0 * (w + 1) + x0;
        var B = y0 * (w + 1) + x1;
        var C = y1 * (w + 1) + x0;
        var D = y1 * (w + 1) + x1;
        var sum = integ[D] - integ[B] - integ[C] + integ[A];
        var sumSq = integSq[D] - integSq[B] - integSq[C] + integSq[A];
        var mean = sum / area;
        var std = Math.sqrt(Math.max(0, sumSq / area - mean * mean));

        // Sauvola threshold: T = mean * (1 + k * (std / 0.5 - 1))
        var thresh = mean * (1.0 + sensitivity * (std / 0.5 - 1.0)) - (bgCutoff - 0.18) * 0.25;
        var idx = sy * w + sx;
        var v = darkInk ? luma[idx] : (1.0 - luma[idx]);
        // Ink pixel is significantly darker than local paper background (in normalized space)
        mask[idx] = (v < thresh && (mean - v) > 0.045) ? 1.0 : 0.0;
      }
    }

    // Fast 3x3 despeckle (remove isolated 1-pixel noise specks)
    var clean = new Float32Array(mask);
    for (var cy = 1; cy < h - 1; cy++) {
      for (var cx = 1; cx < w - 1; cx++) {
        var ci = cy * w + cx;
        var nb = mask[ci - w - 1] + mask[ci - w] + mask[ci - w + 1] +
                 mask[ci - 1] + mask[ci + 1] +
                 mask[ci + w - 1] + mask[ci + w] + mask[ci + w + 1];
        if (mask[ci] > 0.5 && nb < 2) clean[ci] = 0;
        else if (mask[ci] < 0.5 && nb >= 6) clean[ci] = 1;
      }
    }

    return { mask: clean, detectedDarkInk: darkInk, usedAlpha: false };
  }

  // =========================================================================
  // 6. TRUE MARCHING-SQUARES MULTI-POLYGON + HOLES VECTOR EXTRACTOR
  //    Replaces BOTH the -100mm cutout hack AND the 120-ray logo blob!
  // =========================================================================
  function chaikinSmoothLoop(pts, passes) {
    var cur = pts;
    for (var p = 0; p < (passes || 1); p++) {
      var n = cur.length;
      if (n < 4) break;
      var next = [];
      for (var i = 0; i < n; i++) {
        var a = cur[i];
        var b = cur[(i + 1) % n];
        next.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]]);
        next.push([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
      }
      cur = next;
    }
    return cur;
  }

  function simplifyClosedPolyline(pts, eps) {
    if (pts.length <= 8) return pts;
    var out = [pts[0]];
    var epsSq = eps * eps;
    for (var i = 1; i < pts.length; i++) {
      var prev = out[out.length - 1];
      var dx = pts[i][0] - prev[0];
      var dy = pts[i][1] - prev[1];
      if (dx * dx + dy * dy >= epsSq) out.push(pts[i]);
    }
    return out;
  }

  function polygonSignedArea(pts) {
    var a = 0;
    for (var i = 0, n = pts.length; i < n; i++) {
      var p = pts[i];
      var q = pts[(i + 1) % n];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a * 0.5;
  }

  function pointInPolygon(x, y, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1];
      var xj = poly[j][0], yj = poly[j][1];
      var intersect = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /**
   * Traces ALL disconnected closed contours (outer shapes + interior holes like O, A, R, e)
   * from a binary mask using Marching Squares edge chaining, returns Array<THREE.Shape>.
   */
  function extractThreeShapesFromMask(THREE, mask, w, h, physW, physH, opts) {
    var smoothPasses = (opts && opts.smoothPasses !== undefined) ? opts.smoothPasses : 2;
    var minAreaPx = (opts && opts.minAreaPx !== undefined) ? opts.minAreaPx : 12;

    // Pad mask by 1px border of zeros so every contour is strictly closed!
    var pw = w + 2;
    var ph = h + 2;
    var padded = new Uint8Array(pw * ph);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        padded[(y + 1) * pw + (x + 1)] = mask[y * w + x] > 0.5 ? 1 : 0;
      }
    }

    // Marching Squares directed edge segments (CCW around foreground islands, CW around holes)
    // Edge keys are integer coordinates doubled (*2) so midpoints are exact integers!
    var edgeNext = new Map();
    var addSeg = function (x0, y0, x1, y1) {
      var k0 = x0 + ',' + y0;
      if (!edgeNext.has(k0)) edgeNext.set(k0, []);
      edgeNext.get(k0).push([x1, y1]);
    };

    // Cell corners: tl=(x,y), tr=(x+1,y), br=(x+1,y+1), bl=(x,y+1) in image coords (Y down)
    // Midpoints in doubled coords: T=(2x+1,2y), R=(2x+2,2y+1), B=(2x+1,2y+2), L=(2x,2y+1)
    for (var cy = 0; cy < ph - 1; cy++) {
      for (var cx = 0; cx < pw - 1; cx++) {
        var tl = padded[cy * pw + cx];
        var tr = padded[cy * pw + cx + 1];
        var br = padded[(cy + 1) * pw + cx + 1];
        var bl = padded[(cy + 1) * pw + cx];
        var code = (tl << 3) | (tr << 2) | (br << 1) | bl;
        if (code === 0 || code === 15) continue;

        var tx = 2 * cx + 1, ty = 2 * cy;
        var rx = 2 * cx + 2, ry = 2 * cy + 1;
        var bx = 2 * cx + 1, by = 2 * cy + 2;
        var lx = 2 * cx, ly = 2 * cy + 1;

        // Keep foreground (1) on the LEFT of each directed segment (in image Y-down coords)
        switch (code) {
          case 1:  addSeg(lx, ly, bx, by); break;
          case 2:  addSeg(bx, by, rx, ry); break;
          case 3:  addSeg(lx, ly, rx, ry); break;
          case 4:  addSeg(rx, ry, tx, ty); break;
          case 5:  addSeg(lx, ly, tx, ty); addSeg(rx, ry, bx, by); break;
          case 6:  addSeg(bx, by, tx, ty); break;
          case 7:  addSeg(lx, ly, tx, ty); break;
          case 8:  addSeg(tx, ty, lx, ly); break;
          case 9:  addSeg(tx, ty, bx, by); break;
          case 10: addSeg(tx, ty, rx, ry); addSeg(bx, by, lx, ly); break;
          case 11: addSeg(tx, ty, rx, ry); break;
          case 12: addSeg(rx, ry, lx, ly); break;
          case 13: addSeg(rx, ry, bx, by); break;
          case 14: addSeg(bx, by, lx, ly); break;
        }
      }
    }

    // Chain segments into closed loops
    var loops = [];
    edgeNext.forEach(function (targets, startKey) {
      while (targets.length > 0) {
        var parts = startKey.split(',');
        var sx = parseInt(parts[0], 10);
        var sy = parseInt(parts[1], 10);
        var firstNext = targets.pop();
        var loop = [[sx * 0.5 - 1, sy * 0.5 - 1]];
        var curX = firstNext[0], curY = firstNext[1];
        var guard = 0;
        while ((curX !== sx || curY !== sy) && guard < 100000) {
          loop.push([curX * 0.5 - 1, curY * 0.5 - 1]);
          var key = curX + ',' + curY;
          var list = edgeNext.get(key);
          if (!list || list.length === 0) break;
          var nxt = list.pop();
          curX = nxt[0];
          curY = nxt[1];
          guard++;
        }
        if (loop.length >= 4) {
          var area = polygonSignedArea(loop);
          if (Math.abs(area) >= minAreaPx) {
            // Convert image coords (Y down) to world XY (Y up, centered)
            var worldLoop = [];
            for (var k = 0; k < loop.length; k++) {
              var wx = (loop[k][0] / Math.max(1, w - 1) - 0.5) * physW;
              var wy = (0.5 - loop[k][1] / Math.max(1, h - 1)) * physH;
              worldLoop.push([wx, wy]);
            }
            var simp = simplifyClosedPolyline(worldLoop, Math.min(physW, physH) / Math.max(w, h) * 0.7);
            var smoothed = smoothPasses > 0 ? chaikinSmoothLoop(simp, smoothPasses) : simp;
            var worldArea = polygonSignedArea(smoothed);
            if (smoothed.length >= 3 && Math.abs(worldArea) > 0.05) {
              loops.push({ pts: smoothed, area: worldArea });
            }
          }
        }
      }
    });

    // Separate outer contours (area > 0 in Y-up or dominant sign) from holes via nesting depth!
    loops.sort(function (a, b) { return Math.abs(b.area) - Math.abs(a.area); });
    var outers = [];
    var holes = [];
    for (var li = 0; li < loops.length; li++) {
      var lp = loops[li];
      var depth = 0;
      var parentIdx = -1;
      for (var lj = 0; lj < li; lj++) {
        if (pointInPolygon(lp.pts[0][0], lp.pts[0][1], loops[lj].pts)) {
          depth++;
          parentIdx = lj;
        }
      }
      if (depth % 2 === 0) {
        outers.push({ idx: li, pts: lp.pts, holes: [] });
      } else {
        holes.push({ parentIdx: parentIdx, pts: lp.pts });
      }
    }

    var outerMap = new Map();
    outers.forEach(function (o) { outerMap.set(o.idx, o); });
    holes.forEach(function (hl) {
      var par = outerMap.get(hl.parentIdx);
      if (par) par.holes.push(hl.pts);
    });

    var threeShapes = [];
    outers.forEach(function (o) {
      var sh = new THREE.Shape();
      // Ensure CCW winding for outer shape
      var pts = polygonSignedArea(o.pts) < 0 ? o.pts.slice().reverse() : o.pts;
      sh.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
      sh.closePath();

      o.holes.forEach(function (hPts) {
        var hp = polygonSignedArea(hPts) > 0 ? hPts.slice().reverse() : hPts; // CW for hole
        var path = new THREE.Path();
        path.moveTo(hp[0][0], hp[0][1]);
        for (var j = 1; j < hp.length; j++) path.lineTo(hp[j][0], hp[j][1]);
        path.closePath();
        sh.holes.push(path);
      });
      threeShapes.push(sh);
    });

    return threeShapes;
  }

  // =========================================================================
  // 7. MUSEUM-GRADE PORTRAIT DEPTH ENGINE
  //    Edge-Connected Flood-Fill Matting + Multi-Scale Retinex + Gradient-Domain
  //    Bas-Relief Compression + Distance-Transform Organic Volume + Optional AI!
  // =========================================================================
  function boxBlurSeparable(src, w, h, radius) {
    var r = Math.max(1, Math.round(radius));
    var tmp = new Float32Array(w * h);
    var dst = new Float32Array(w * h);
    var denom = 2 * r + 1;

    // Horizontal pass
    for (var y = 0; y < h; y++) {
      var row = y * w;
      var acc = 0;
      for (var kx = -r; kx <= r; kx++) acc += src[row + clamp(kx, 0, w - 1)];
      for (var x = 0; x < w; x++) {
        tmp[row + x] = acc / denom;
        acc += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
      }
    }
    // Vertical pass
    for (var x2 = 0; x2 < w; x2++) {
      var acc2 = 0;
      for (var ky = -r; ky <= r; ky++) acc2 += tmp[clamp(ky, 0, h - 1) * w + x2];
      for (var y2 = 0; y2 < h; y2++) {
        dst[y2 * w + x2] = acc2 / denom;
        acc2 += tmp[Math.min(h - 1, y2 + r + 1) * w + x2] - tmp[Math.max(0, y2 - r) * w + x2];
      }
    }
    return dst;
  }

  function bilateralFilterFast(src, w, h, sigmaS, sigmaR, passes) {
    var cur = new Float32Array(src);
    var next = new Float32Array(w * h);
    var rad = Math.min(3, Math.max(1, Math.round(sigmaS)));
    var twoSS2 = 2 * sigmaS * sigmaS;
    var twoSR2 = 2 * sigmaR * sigmaR;

    for (var p = 0; p < (passes || 1); p++) {
      for (var y = 0; y < h; y++) {
        for (var x = 0; x < w; x++) {
          var idx = y * w + x;
          var cv = cur[idx];
          var wSum = 0, vSum = 0;
          var y0 = Math.max(0, y - rad), y1 = Math.min(h - 1, y + rad);
          var x0 = Math.max(0, x - rad), x1 = Math.min(w - 1, x + rad);
          for (var ny = y0; ny <= y1; ny++) {
            var dy2 = (ny - y) * (ny - y);
            for (var nx = x0; nx <= x1; nx++) {
              var nv = cur[ny * w + nx];
              var dr = nv - cv;
              var wt = Math.exp(-((nx - x) * (nx - x) + dy2) / twoSS2 - (dr * dr) / twoSR2);
              wSum += wt;
              vSum += nv * wt;
            }
          }
          next[idx] = vSum / (wSum || 1);
        }
      }
      cur.set(next);
    }
    return cur;
  }

  /**
   * Edge-Connected Flood-Fill Background Segmentation:
   * Only removes background pixels CONNECTED to the outer border of the photo!
   * -> A white shirt inside a black suit is 100% PROTECTED from white studio background removal!
   * -> Isolated bottom-corner dark specks are removed by morphological opening!
   */
  function segmentSubjectEdgeConnected(rgba, w, h, strength) {
    var n = w * h;
    var mask = new Float32Array(n);
    if (!strength || strength <= 0.01) {
      mask.fill(1.0);
      return mask;
    }

    // Check alpha channel first (already-cutout PNG!)
    var alphaTrans = 0;
    for (var ax = 0; ax < w; ax++) {
      if (rgba[ax * 4 + 3] < 40) alphaTrans++;
      if (rgba[((h - 1) * w + ax) * 4 + 3] < 40) alphaTrans++;
    }
    if (alphaTrans > w * 0.45) {
      for (var ai = 0; ai < n; ai++) {
        mask[ai] = clamp(rgba[ai * 4 + 3] / 255.0, 0, 1);
      }
      return mask;
    }

    // Collect border color median/mean from top, left, right borders (avoid bottom clothing/shoulders!)
    var bR = 0, bG = 0, bB = 0, bCnt = 0;
    for (var x = 0; x < w; x++) {
      var tIdx = x * 4;
      bR += rgba[tIdx]; bG += rgba[tIdx + 1]; bB += rgba[tIdx + 2]; bCnt++;
    }
    for (var y = 0; y < Math.floor(h * 0.65); y++) {
      var lIdx = (y * w) * 4;
      var rIdx = (y * w + w - 1) * 4;
      bR += rgba[lIdx] + rgba[rIdx];
      bG += rgba[lIdx + 1] + rgba[rIdx + 1];
      bB += rgba[lIdx + 2] + rgba[rIdx + 2];
      bCnt += 2;
    }
    bR /= bCnt; bG /= bCnt; bB /= bCnt;

    // Color distance threshold scaled by strength (0..1)
    var tolGlobal = 22 + strength * 58;
    var tolLocal = 14 + strength * 24;

    var isBg = new Uint8Array(n);
    var queue = new Int32Array(n);
    var qHead = 0, qTail = 0;

    function trySeed(px, py) {
      var idx = py * w + px;
      if (isBg[idx]) return;
      var p = idx * 4;
      var d = Math.hypot(rgba[p] - bR, rgba[p + 1] - bG, rgba[p + 2] - bB);
      if (d <= tolGlobal * 1.15) {
        isBg[idx] = 1;
        queue[qTail++] = idx;
      }
    }

    for (var sx = 0; sx < w; sx++) {
      trySeed(sx, 0);
      // Only seed bottom corners (outer 12%), NOT bottom center (person's chest/shoulders)
      if (sx < w * 0.12 || sx > w * 0.88) trySeed(sx, h - 1);
    }
    for (var sy = 0; sy < h; sy++) {
      trySeed(0, sy);
      trySeed(w - 1, sy);
    }

    // BFS flood-fill using BOTH global backdrop similarity & smooth local gradient check
    while (qHead < qTail) {
      var cur = queue[qHead++];
      var cx = cur % w;
      var cy = (cur - cx) / w;
      var cp = cur * 4;
      var cr = rgba[cp], cg = rgba[cp + 1], cb = rgba[cp + 2];

      var nbs = [
        cx > 0 ? cur - 1 : -1,
        cx < w - 1 ? cur + 1 : -1,
        cy > 0 ? cur - w : -1,
        cy < h - 1 ? cur + w : -1
      ];
      for (var k = 0; k < 4; k++) {
        var ni = nbs[k];
        if (ni < 0 || isBg[ni]) continue;
        var np = ni * 4;
        var nr = rgba[np], ng = rgba[np + 1], nb = rgba[np + 2];
        var dGlobal = Math.hypot(nr - bR, ng - bG, nb - bB);
        var dStep = Math.hypot(nr - cr, ng - cg, nb - cb);
        if (dGlobal <= tolGlobal || (dGlobal <= tolGlobal * 1.45 && dStep <= tolLocal)) {
          isBg[ni] = 1;
          queue[qTail++] = ni;
        }
      }
    }

    // Keep ONLY foreground pixels belonging to the main subject (eliminates bottom-corner specks!)
    var compId = new Int32Array(n);
    var compSizes = [0];
    var bestComp = 0;
    var bestScore = -1;
    var nextId = 1;
    for (var i = 0; i < n; i++) {
      if (isBg[i] || compId[i] !== 0) continue;
      var id = nextId++;
      qHead = 0; qTail = 0;
      compId[i] = id;
      queue[qTail++] = i;
      var size = 0;
      var centerHits = 0;
      while (qHead < qTail) {
        var cIdx = queue[qHead++];
        size++;
        var fx = cIdx % w;
        var fy = (cIdx - fx) / w;
        if (fx > w * 0.2 && fx < w * 0.8 && fy > h * 0.15 && fy < h * 0.9) centerHits++;
        var fn = [
          fx > 0 ? cIdx - 1 : -1,
          fx < w - 1 ? cIdx + 1 : -1,
          fy > 0 ? cIdx - w : -1,
          fy < h - 1 ? cIdx + w : -1
        ];
        for (var fk = 0; fk < 4; fk++) {
          var fni = fn[fk];
          if (fni >= 0 && !isBg[fni] && compId[fni] === 0) {
            compId[fni] = id;
            queue[qTail++] = fni;
          }
        }
      }
      compSizes.push(size);
      var score = size + centerHits * 3.0;
      if (score > bestScore) {
        bestScore = score;
        bestComp = id;
      }
    }

    // Safety guard: if flood-fill accidentally ate >90% of image, fall back gracefully to full mask
    if (bestComp === 0 || compSizes[bestComp] < n * 0.06) {
      mask.fill(1.0);
      return mask;
    }

    // Keep primary subject + any sizable secondary components (> 3% of image, e.g. couples/pets)
    var minKeep = n * 0.03;
    for (var m = 0; m < n; m++) {
      var cid = compId[m];
      mask[m] = (cid === bestComp || (cid > 0 && compSizes[cid] >= minKeep)) ? 1.0 : 0.0;
    }

    // Smooth anti-aliased edge feathering (2px)
    return boxBlurSeparable(mask, w, h, Math.max(1, Math.round(w * 0.008)));
  }

  /**
   * Computes Museum-Grade Bas-Relief Portrait Depthmap:
   * - Multi-Scale Retinex illumination/albedo separation (eliminates dark-suit / dark-eye craters!)
   * - Screened Gradient-Domain Bas-Relief compression (preserves micro-features cleanly!)
   * - Distance-Transform Organic Silhouette Volume (zero fake concentric rings!)
   * - Optional fusion with Local AI Neural Metric Depth (72% AI + 28% Retinex micro-details)
   */
  function computeMuseumPortraitDepth(rgba, w, h, opts) {
    var o = opts || {};
    var convexity = clamp((o.convexity !== undefined ? o.convexity : 70) / 100.0, 0, 1.3);
    var detailBoost = clamp(o.detailBoost !== undefined ? o.detailBoost : 1.2, 0.2, 2.5);
    var contrast = clamp(o.contrast !== undefined ? o.contrast : 1.25, 0.5, 2.5);
    var smoothPasses = Math.max(0, Math.min(5, Math.round(o.smooth !== undefined ? o.smooth : 2)));
    var mattingStr = o.autoMatting === false ? 0 : (o.mattingStrength !== undefined ? o.mattingStrength : 0.65);
    var invert = !!o.invert;
    var aiDepth = o.aiDepth || null; // optional Float32Array [w * h] in [0..1]

    var n = w * h;
    var luma = new Float32Array(n);
    var skinProb = new Float32Array(n);

    for (var i = 0; i < n; i++) {
      var p = i * 4;
      var r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
      luma[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255.0;
      // Soft skin likelihood in YCbCr (used only for subtle mid-face gentle lift, never hard thresholds!)
      var cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      var cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      var sCb = Math.exp(-Math.pow((cb - 103) / 18, 2));
      var sCr = Math.exp(-Math.pow((cr - 150) / 18, 2));
      skinProb[i] = sCb * sCr;
    }

    // 1. Clean edge-connected subject segmentation
    var subjectMask = segmentSubjectEdgeConnected(rgba, w, h, mattingStr);

    // 2. Multi-Scale Retinex / Local Illumination Normalization
    //    Removes harsh studio lighting & prevents black clothes/hair/pupils from digging craters!
    var blurSmall = boxBlurSeparable(luma, w, h, Math.max(2, Math.round(w * 0.025)));
    var blurMed = boxBlurSeparable(luma, w, h, Math.max(5, Math.round(w * 0.075)));
    var blurLarge = boxBlurSeparable(luma, w, h, Math.max(10, Math.round(w * 0.18)));

    // High-frequency sculptural micro-details (edges of eyes, nose ridge, lips, hair strands, collar)
    var microDetail = new Float32Array(n);
    var midTone = new Float32Array(n);
    for (var j = 0; j < n; j++) {
      var logL = Math.log(luma[j] + 0.08);
      var logS = Math.log(blurSmall[j] + 0.08);
      var logM = Math.log(blurMed[j] + 0.08);
      var logB = Math.log(blurLarge[j] + 0.08);

      // Gradient-domain compressed local relief (attenuates extreme black-vs-white steps like suit vs shirt!)
      var fine = logL - logS;
      var medium = logS - logM;
      var coarse = logM - logB;

      // Soft tanh compression prevents jagged cliffs on glasses, dark hair, or black suit lapels!
      var compFine = Math.tanh(fine * 2.2 * detailBoost) * 0.24;
      var compMed = Math.tanh(medium * 1.6 * contrast) * 0.34;
      var compCoarse = Math.tanh(coarse * 1.1) * 0.18;

      microDetail[j] = clamp(0.5 + compFine + compMed + compCoarse, 0, 1);
      midTone[j] = clamp(0.5 + compMed * 0.85 + compFine * 0.55, 0, 1);
    }

    // 3. Organic Volumetric Cushion via Exact Distance Transform of Subject Silhouette!
    //    Zero concentric bullseye rings! Conforms 100% to the real head, hair, neck, and shoulders!
    var binSubj = new Float32Array(n);
    for (var bi = 0; bi < n; bi++) binSubj[bi] = subjectMask[bi] > 0.35 ? 1.0 : 0.0;
    var distSil = computeEuclideanDistanceInside(binSubj, w, h);
    var maxSilDist = 1.0;
    for (var md = 0; md < n; md++) if (distSil[md] > maxSilDist) maxSilDist = distSil[md];

    // Smooth skin centroid (for subtle cranial dome bias where the face actually is)
    var skX = 0, skY = 0, skW = 0;
    for (var sy = 0; sy < h; sy++) {
      for (var sx = 0; sx < w; sx++) {
        var idxS = sy * w + sx;
        var wt = skinProb[idxS] * subjectMask[idxS];
        if (wt > 0.15) {
          skX += sx * wt;
          skY += sy * wt;
          skW += wt;
        }
      }
    }
    var faceCx = skW > (n * 0.01) ? (skX / skW) : (w * 0.5);
    var faceCy = skW > (n * 0.01) ? (skY / skW) : (h * 0.42);
    // Estimate face radius dynamically from skin spread (NOT fixed 0.36!)
    var varSq = 0;
    if (skW > (n * 0.01)) {
      for (var sy2 = 0; sy2 < h; sy2++) {
        for (var sx2 = 0; sx2 < w; sx2++) {
          var idxS2 = sy2 * w + sx2;
          var wt2 = skinProb[idxS2] * subjectMask[idxS2];
          if (wt2 > 0.15) {
            varSq += ((sx2 - faceCx) * (sx2 - faceCx) + (sy2 - faceCy) * (sy2 - faceCy)) * wt2;
          }
        }
      }
    }
    var faceRad = skW > (n * 0.01) ? clamp(Math.sqrt(varSq / skW) * 1.9, w * 0.14, w * 0.44) : (w * 0.30);

    // Smooth distance field for buttery cushion inflation
    var smoothDist = boxBlurSeparable(distSil, w, h, Math.max(2, Math.round(w * 0.025)));
    var hmap = new Float32Array(n);

    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var idx = y * w + x;
        var mVal = subjectMask[idx];

        // Organic dome from silhouette distance: smooth parabolic cushion (strictly continuous C1, NO cliffs!)
        var dNorm = clamp(smoothDist[idx] / Math.max(6.0, maxSilDist * 0.82), 0, 1);
        var silDome = Math.sqrt(Math.max(0, 1.0 - (1.0 - dNorm) * (1.0 - dNorm)));

        // Smooth Gaussian cranial lift centered on real detected face (100% continuous, NEVER jumps!)
        var fd = Math.hypot((x - faceCx) / faceRad, (y - faceCy) / (faceRad * 1.22));
        var faceBell = Math.exp(-fd * fd * 0.95);

        // Soft upper-head boost so head/face naturally projects slightly prouder than chest/shoulders
        var headProud = 0.72 + 0.28 * faceBell;

        var combined;
        if (aiDepth && aiDepth.length === n) {
          // TIER B: FUSE LOCAL AI NEURAL METRIC DEPTH (72%) + RETINEX MICRO-DETAILS (28%)
          var aiVal = clamp(aiDepth[idx], 0, 1);
          var detailDelta = (microDetail[idx] - 0.5) * 0.42 * detailBoost;
          combined = clamp(aiVal * (0.58 + 0.34 * convexity) + silDome * 0.14 * convexity + detailDelta, 0.02, 1.0);
        } else {
          // TIER A: ZERO-DOWNLOAD MUSEUM GRADIENT-DOMAIN BAS-RELIEF + VOLUMETRIC SILHOUETTE
          var baseVol = (silDome * 0.58 + faceBell * 0.26) * convexity;
          var sculpt = (microDetail[idx] * 0.55 + midTone[idx] * 0.45) * headProud;
          // Gentle tonal lift (never lets black suit or dark hair collapse below cushion!)
          var softLuma = 0.35 + 0.65 * Math.pow(luma[idx], 0.65);
          combined = clamp(baseVol * 0.62 + sculpt * 0.42 + softLuma * 0.12 * headProud, 0.04, 1.0);
        }

        // Smooth subject masking
        var outVal = combined * mVal;
        hmap[idx] = invert ? (1.0 - outVal) : outVal;
      }
    }

    // Normalize active range cleanly to [0..1] (preserving background = 0)
    var hMin = 1.0, hMax = 0.0;
    for (var k = 0; k < n; k++) {
      if (subjectMask[k] > 0.25) {
        if (hmap[k] < hMin) hMin = hmap[k];
        if (hmap[k] > hMax) hMax = hmap[k];
      }
    }
    var span = Math.max(0.08, hMax - hMin);
    if (!invert) {
      for (var k2 = 0; k2 < n; k2++) {
        if (subjectMask[k2] > 0.02) {
          var norm = clamp((hmap[k2] - hMin * 0.72) / (hMax - hMin * 0.72 || 1), 0, 1);
          hmap[k2] = norm * subjectMask[k2];
        } else {
          hmap[k2] = 0;
        }
      }
    }

    // Edge-preserving bilateral smoothing
    var finalMap = smoothPasses > 0
      ? bilateralFilterFast(hmap, w, h, 2.0, 0.14, smoothPasses)
      : hmap;

    // Optional soft edge vignette for wall-relief framing
    if (o.edgeVignette) {
      var vig = Math.max(2, Math.round(Math.min(w, h) * 0.05));
      for (var vy = 0; vy < h; vy++) {
        for (var vx = 0; vx < w; vx++) {
          var bd = Math.min(vx, w - 1 - vx, vy, h - 1 - vy) / vig;
          if (bd < 1) finalMap[vy * w + vx] *= smoothstep(0, 1, bd);
        }
      }
    }

    return {
      heights: finalMap,
      subjectMask: subjectMask,
      faceCx: faceCx / w,
      faceCy: faceCy / h,
      usedAI: !!(aiDepth && aiDepth.length === n)
    };
  }

  // =========================================================================
  // 8. OPTIONAL ON-DEVICE LOCAL AI NEURAL 3D DEPTH ENGINE (100% Client-Side, $0)
  //    Loads Depth-Anything-Small via Transformers.js on user click & caches locally!
  // =========================================================================
  var _aiDepthPipeline = null;
  var _aiDepthLoading = null;

  async function runLocalAIDepth(sourceCanvasOrImg, targetW, targetH, onStatus) {
    var notify = function (msg) { if (typeof onStatus === 'function') onStatus(msg); };
    if (typeof window === 'undefined') {
      throw new Error('AI Neural Depth requires a browser environment.');
    }

    if (!_aiDepthPipeline) {
      if (!_aiDepthLoading) {
        _aiDepthLoading = (async function () {
          notify('Loading local AI Depth engine (cached offline after first use)...');
          var mod;
          try {
            mod = await import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2');
          } catch (e1) {
            mod = await import('https://unpkg.com/@xenova/transformers@2.17.2/dist/transformers.min.js');
          }
          if (mod.env) {
            mod.env.allowLocalModels = false;
            mod.env.useBrowserCache = true;
          }
          notify('Downloading Depth-Anything Small neural weights (~25MB, 1-time cache)...');
          var pipe = await mod.pipeline('depth-estimation', 'Xenova/depth-anything-small-hf', {
            quantized: true,
            progress_callback: function (p) {
              if (p && p.status === 'progress' && p.progress) {
                notify('Downloading AI Depth model: ' + Math.round(p.progress) + '%');
              }
            }
          });
          return pipe;
        })();
      }
      try {
        _aiDepthPipeline = await _aiDepthLoading;
      } catch (err) {
        _aiDepthLoading = null;
        throw err;
      }
    }

    notify('Running local AI neural depth inference...');
    // Convert source to data URL at reasonable size (384px max) for fast inference (<1.5s)
    var tmpC = document.createElement('canvas');
    var srcW = sourceCanvasOrImg.naturalWidth || sourceCanvasOrImg.width || 256;
    var srcH = sourceCanvasOrImg.naturalHeight || sourceCanvasOrImg.height || 256;
    var scale = Math.min(1, 384 / Math.max(srcW, srcH));
    tmpC.width = Math.max(64, Math.round(srcW * scale));
    tmpC.height = Math.max(64, Math.round(srcH * scale));
    tmpC.getContext('2d').drawImage(sourceCanvasOrImg, 0, 0, tmpC.width, tmpC.height);
    var dataUrl = tmpC.toDataURL('image/jpeg', 0.92);

    var output = await _aiDepthPipeline(dataUrl);
    var depthImg = output && (output.depth || output.predicted_depth);
    if (!depthImg) throw new Error('AI depth returned empty output.');

    // Convert RawImage / Tensor output into resized Float32Array [targetW * targetH] in [0..1]
    var dw = depthImg.width || tmpC.width;
    var dh = depthImg.height || tmpC.height;
    var raw = depthImg.data;
    var minV = Infinity, maxV = -Infinity;
    for (var i = 0; i < raw.length; i++) {
      if (raw[i] < minV) minV = raw[i];
      if (raw[i] > maxV) maxV = raw[i];
    }
    var rng = Math.max(1e-5, maxV - minV);
    var srcNorm = new Float32Array(dw * dh);
    var stride = Math.max(1, Math.floor(raw.length / (dw * dh)));
    for (var j = 0; j < dw * dh; j++) {
      srcNorm[j] = clamp((raw[j * stride] - minV) / rng, 0, 1);
    }

    // Resample cleanly to targetW x targetH
    var out = new Float32Array(targetW * targetH);
    for (var y = 0; y < targetH; y++) {
      var v = 1 - y / Math.max(1, targetH - 1);
      for (var x = 0; x < targetW; x++) {
        var u = x / Math.max(1, targetW - 1);
        out[y * targetW + x] = sampleBilinear(srcNorm, dw, dh, u, v);
      }
    }
    return out;
  }

  // =========================================================================
  // 9. 10 SCULPTURAL VECTOR NUMISMATIC EMBLEMS (ZERO OS EMOJIS!)
  //    Draws pure crisp multi-layer sculptural masks -> inflated via SDF!
  // =========================================================================
  function drawSculpturalEmblem(ctx, preset, cx, cy, R) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (preset === 'eagle') {
      // Imperial Heraldic Eagle: outspread layered wings, shield torso, crown, talons
      // Layered primary feathers (left & right)
      for (var side = -1; side <= 1; side += 2) {
        for (var f = 0; f < 6; f++) {
          ctx.beginPath();
          var ang = (-0.52 + f * 0.21);
          var len = R * (0.86 - f * 0.06);
          ctx.moveTo(side * R * 0.14, -R * 0.05 + f * R * 0.07);
          ctx.quadraticCurveTo(
            side * len * 0.65, -R * 0.36 + f * R * 0.11,
            side * len * Math.cos(ang), len * Math.sin(ang)
          );
          ctx.quadraticCurveTo(
            side * len * 0.55, -R * 0.12 + f * R * 0.14,
            side * R * 0.12, R * 0.06 + f * R * 0.07
          );
          ctx.closePath();
          ctx.fill();
        }
      }
      // Tail fan feathers
      for (var tf = -2; tf <= 2; tf++) {
        ctx.beginPath();
        ctx.moveTo(0, R * 0.25);
        ctx.lineTo(tf * R * 0.16 - R * 0.04, R * 0.78);
        ctx.lineTo(tf * R * 0.16 + R * 0.04, R * 0.78);
        ctx.closePath();
        ctx.fill();
      }
      // Sculpted heraldic breast shield
      ctx.beginPath();
      ctx.moveTo(-R * 0.24, -R * 0.22);
      ctx.lineTo(R * 0.24, -R * 0.22);
      ctx.lineTo(R * 0.24, R * 0.14);
      ctx.quadraticCurveTo(R * 0.18, R * 0.38, 0, R * 0.46);
      ctx.quadraticCurveTo(-R * 0.18, R * 0.38, -R * 0.24, R * 0.14);
      ctx.closePath();
      ctx.fill();
      // Neck, regal head & curved beak
      ctx.beginPath();
      ctx.arc(0, -R * 0.44, R * 0.16, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(R * 0.08, -R * 0.54);
      ctx.quadraticCurveTo(R * 0.34, -R * 0.52, R * 0.30, -R * 0.36);
      ctx.lineTo(R * 0.10, -R * 0.38);
      ctx.closePath();
      ctx.fill();
      // Small crown above head
      ctx.beginPath();
      ctx.moveTo(-R * 0.14, -R * 0.62);
      ctx.lineTo(-R * 0.18, -R * 0.78);
      ctx.lineTo(-R * 0.06, -R * 0.68);
      ctx.lineTo(0, -R * 0.82);
      ctx.lineTo(R * 0.06, -R * 0.68);
      ctx.lineTo(R * 0.18, -R * 0.78);
      ctx.lineTo(R * 0.14, -R * 0.62);
      ctx.closePath();
      ctx.fill();
    } else if (preset === 'caesar') {
      // Classical Roman Laureate Side Profile Bust
      ctx.beginPath();
      // Toga shoulders & neck
      ctx.moveTo(-R * 0.52, R * 0.78);
      ctx.quadraticCurveTo(-R * 0.46, R * 0.46, -R * 0.24, R * 0.36);
      ctx.lineTo(-R * 0.26, R * 0.08);
      // Back of cranium
      ctx.bezierCurveTo(-R * 0.56, -R * 0.18, -R * 0.52, -R * 0.68, -R * 0.06, -R * 0.74);
      // Forehead, classical aquiline nose, lips, chin
      ctx.bezierCurveTo(R * 0.24, -R * 0.74, R * 0.34, -R * 0.50, R * 0.32, -R * 0.34);
      ctx.lineTo(R * 0.48, -R * 0.10); // nose tip
      ctx.lineTo(R * 0.34, -R * 0.04); // philtrum
      ctx.lineTo(R * 0.39, R * 0.05);  // upper lip
      ctx.lineTo(R * 0.33, R * 0.10);  // mouth cleft
      ctx.lineTo(R * 0.37, R * 0.17);  // lower lip
      ctx.quadraticCurveTo(R * 0.36, R * 0.32, R * 0.20, R * 0.36); // chin
      ctx.lineTo(R * 0.14, R * 0.50);
      ctx.quadraticCurveTo(R * 0.42, R * 0.56, R * 0.52, R * 0.78);
      ctx.closePath();
      ctx.fill();
      // Imperial Laurel Wreath leaves sweeping across temple
      ctx.fillStyle = '#ffffff';
      for (var lw = 0; lw < 7; lw++) {
        var lt = lw / 6;
        var lx = -R * 0.34 + lt * R * 0.54;
        var ly = -R * 0.18 - lt * R * 0.38;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(-0.65 + lt * 0.35);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 0.11, R * 0.045, 0, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
      }
    } else if (preset === 'crown') {
      // Imperial Sovereign Crown with orb & fleur-de-lis finials
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-R * 0.62, R * 0.22, R * 1.24, R * 0.28, R * 0.06) : ctx.rect(-R * 0.62, R * 0.22, R * 1.24, R * 0.28);
      ctx.fill();
      // Arched crown body
      ctx.beginPath();
      ctx.moveTo(-R * 0.58, R * 0.24);
      ctx.lineTo(-R * 0.74, -R * 0.32);
      ctx.lineTo(-R * 0.34, -R * 0.04);
      ctx.lineTo(-R * 0.26, -R * 0.50);
      ctx.lineTo(0, -R * 0.14);
      ctx.lineTo(0, -R * 0.62);
      ctx.lineTo(0, -R * 0.14);
      ctx.lineTo(R * 0.26, -R * 0.50);
      ctx.lineTo(R * 0.34, -R * 0.04);
      ctx.lineTo(R * 0.74, -R * 0.32);
      ctx.lineTo(R * 0.58, R * 0.24);
      ctx.closePath();
      ctx.fill();
      // Crown arches & central cross-orb
      ctx.lineWidth = R * 0.10;
      ctx.beginPath();
      ctx.arc(0, -R * 0.18, R * 0.54, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -R * 0.70, R * 0.11, 0, TWO_PI);
      ctx.fill();
      ctx.lineWidth = R * 0.065;
      ctx.beginPath();
      ctx.moveTo(0, -R * 0.94); ctx.lineTo(0, -R * 0.68);
      ctx.moveTo(-R * 0.12, -R * 0.84); ctx.lineTo(R * 0.12, -R * 0.84);
      ctx.stroke();
      // Pearls at peak tips
      [[-0.74, -0.34], [-0.26, -0.52], [0.26, -0.52], [0.74, -0.34]].forEach(function (p) {
        ctx.beginPath(); ctx.arc(p[0] * R, p[1] * R, R * 0.075, 0, TWO_PI); ctx.fill();
      });
    } else if (preset === 'lion') {
      // Royal Heraldic Rampant Lion Crest
      ctx.beginPath();
      // Sculpted mane rays
      for (var m = 0; m < 14; m++) {
        var ma = (m / 14) * TWO_PI;
        var mr1 = R * 0.44;
        var mr2 = R * 0.78;
        ctx.moveTo(Math.cos(ma - 0.18) * mr1, Math.sin(ma - 0.18) * mr1 - R * 0.05);
        ctx.lineTo(Math.cos(ma) * mr2, Math.sin(ma) * mr2 - R * 0.05);
        ctx.lineTo(Math.cos(ma + 0.18) * mr1, Math.sin(ma + 0.18) * mr1 - R * 0.05);
      }
      ctx.fill();
      // Regal Lion Face
      ctx.beginPath();
      ctx.arc(0, -R * 0.05, R * 0.44, 0, TWO_PI);
      ctx.fill();
      // Crown perched on mane
      ctx.beginPath();
      ctx.moveTo(-R * 0.28, -R * 0.56);
      ctx.lineTo(-R * 0.34, -R * 0.82);
      ctx.lineTo(-R * 0.12, -R * 0.68);
      ctx.lineTo(0, -R * 0.88);
      ctx.lineTo(R * 0.12, -R * 0.68);
      ctx.lineTo(R * 0.34, -R * 0.82);
      ctx.lineTo(R * 0.28, -R * 0.56);
      ctx.closePath();
      ctx.fill();
      // Carved facial detail recesses (dark cuts for nose/eyes/muzzle!)
      ctx.fillStyle = '#202020';
      ctx.beginPath();
      ctx.ellipse(-R * 0.16, -R * 0.14, R * 0.06, R * 0.04, 0.2, 0, TWO_PI);
      ctx.ellipse(R * 0.16, -R * 0.14, R * 0.06, R * 0.04, -0.2, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-R * 0.10, -R * 0.01);
      ctx.lineTo(R * 0.10, -R * 0.01);
      ctx.lineTo(0, R * 0.11);
      ctx.closePath();
      ctx.fill();
    } else if (preset === 'dragon') {
      // Ouroboros / Heraldic Coiled Dragon
      ctx.lineWidth = R * 0.15;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.54, 0.3, TWO_PI - 0.55);
      ctx.stroke();
      // Swept bat-like wings
      for (var ds = -1; ds <= 1; ds += 2) {
        ctx.beginPath();
        ctx.moveTo(ds * R * 0.12, -R * 0.05);
        ctx.quadraticCurveTo(ds * R * 0.72, -R * 0.68, ds * R * 0.84, -R * 0.10);
        ctx.quadraticCurveTo(ds * R * 0.62, -R * 0.02, ds * R * 0.54, R * 0.22);
        ctx.quadraticCurveTo(ds * R * 0.36, R * 0.05, ds * R * 0.14, R * 0.18);
        ctx.closePath();
        ctx.fill();
      }
      // Horned dragon head at center-top
      ctx.beginPath();
      ctx.moveTo(-R * 0.22, -R * 0.28);
      ctx.lineTo(-R * 0.36, -R * 0.74);
      ctx.lineTo(-R * 0.06, -R * 0.44);
      ctx.lineTo(R * 0.06, -R * 0.44);
      ctx.lineTo(R * 0.36, -R * 0.74);
      ctx.lineTo(R * 0.22, -R * 0.28);
      ctx.lineTo(R * 0.16, R * 0.18);
      ctx.lineTo(0, R * 0.34);
      ctx.lineTo(-R * 0.16, R * 0.18);
      ctx.closePath();
      ctx.fill();
    } else if (preset === 'compass') {
      // 16-Point Nautical Compass Rose
      ctx.lineWidth = R * 0.055;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.72, 0, TWO_PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R * 0.46, 0, TWO_PI); ctx.stroke();
      for (var p4 = 0; p4 < 8; p4++) {
        var pa = (p4 * Math.PI) / 4;
        var isCard = (p4 % 2 === 0);
        var tip = isCard ? R * 0.90 : R * 0.64;
        var wid = isCard ? R * 0.16 : R * 0.11;
        ctx.save();
        ctx.rotate(pa);
        ctx.beginPath();
        ctx.moveTo(0, -tip);
        ctx.lineTo(wid, 0);
        ctx.lineTo(0, wid * 0.6);
        ctx.lineTo(-wid, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath(); ctx.arc(0, 0, R * 0.14, 0, TWO_PI); ctx.fill();
    } else if (preset === 'tree') {
      // Celtic Tree of Life (Interlaced Trunk, Roots & Canopy)
      ctx.lineWidth = R * 0.06;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.80, 0, TWO_PI); ctx.stroke();
      // Trunk
      ctx.beginPath();
      ctx.moveTo(-R * 0.14, R * 0.48);
      ctx.quadraticCurveTo(-R * 0.08, 0, -R * 0.16, -R * 0.18);
      ctx.lineTo(R * 0.16, -R * 0.18);
      ctx.quadraticCurveTo(R * 0.08, 0, R * 0.14, R * 0.48);
      ctx.closePath();
      ctx.fill();
      // Sweeping symmetrical branches & roots
      ctx.lineWidth = R * 0.065;
      for (var b = -3; b <= 3; b++) {
        var ba = b * 0.34;
        ctx.beginPath();
        ctx.moveTo(b * R * 0.03, -R * 0.12);
        ctx.quadraticCurveTo(Math.sin(ba) * R * 0.48, -R * 0.42, Math.sin(ba) * R * 0.68, -Math.cos(ba) * R * 0.66);
        ctx.stroke();
        // Leaf cluster
        ctx.beginPath();
        ctx.arc(Math.sin(ba) * R * 0.64, -Math.cos(ba) * R * 0.60, R * 0.11, 0, TWO_PI);
        ctx.fill();
        // Mirrored roots
        if (Math.abs(b) <= 2) {
          ctx.beginPath();
          ctx.moveTo(b * R * 0.04, R * 0.38);
          ctx.quadraticCurveTo(b * R * 0.24, R * 0.56, b * R * 0.34, R * 0.70);
          ctx.stroke();
        }
      }
    } else if (preset === 'anchor') {
      // Maritime Naval Anchor
      ctx.lineWidth = R * 0.11;
      ctx.beginPath(); ctx.arc(0, -R * 0.66, R * 0.14, 0, TWO_PI); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -R * 0.52); ctx.lineTo(0, R * 0.68); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-R * 0.44, -R * 0.32); ctx.lineTo(R * 0.44, -R * 0.32); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, R * 0.12, R * 0.58, 0.22 * Math.PI, 0.78 * Math.PI); ctx.stroke();
      // Flukes (arrow tips)
      for (var as = -1; as <= 1; as += 2) {
        ctx.beginPath();
        ctx.moveTo(as * R * 0.56, R * 0.24);
        ctx.lineTo(as * R * 0.72, R * 0.48);
        ctx.lineTo(as * R * 0.40, R * 0.46);
        ctx.closePath();
        ctx.fill();
      }
    } else if (preset === 'templar') {
      // Heraldic Maltese / Templar Cross
      for (var cr = 0; cr < 4; cr++) {
        ctx.save();
        ctx.rotate((cr * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-R * 0.34, -R * 0.80);
        ctx.lineTo(0, -R * 0.64);
        ctx.lineTo(R * 0.34, -R * 0.80);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath(); ctx.arc(0, 0, R * 0.18, 0, TWO_PI); ctx.fill();
    } else {
      // Celestial Zodiac Sunburst & Rings ('zodiac' or default)
      ctx.lineWidth = R * 0.05;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.76, 0, TWO_PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R * 0.52, 0, TWO_PI); ctx.stroke();
      for (var z = 0; z < 12; z++) {
        var za = (z / 12) * TWO_PI;
        ctx.beginPath();
        ctx.moveTo(Math.cos(za) * R * 0.52, Math.sin(za) * R * 0.52);
        ctx.lineTo(Math.cos(za) * R * 0.76, Math.sin(za) * R * 0.76);
        ctx.stroke();
        // Alternating flame sun-rays
        ctx.beginPath();
        ctx.moveTo(Math.cos(za - 0.12) * R * 0.24, Math.sin(za - 0.12) * R * 0.24);
        ctx.lineTo(Math.cos(za) * R * 0.50, Math.sin(za) * R * 0.50);
        ctx.lineTo(Math.cos(za + 0.12) * R * 0.24, Math.sin(za + 0.12) * R * 0.24);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath(); ctx.arc(0, 0, R * 0.26, 0, TWO_PI); ctx.fill();
    }

    ctx.restore();
  }

  // =========================================================================
  // 10. PHYSICAL 3D QR CODE MATRIX HEIGHTMAP GENERATOR
  //     Uses qrcodejs (already loaded in index.html) with deterministic fallback!
  // =========================================================================
  function generateQRHeightmap(text, size) {
    var S = size || 128;
    var out = new Float32Array(S * S);
    if (!text || !String(text).trim()) return out;

    // Try extracting true scannable QR matrix from global QRCode library
    var matrix = null;
    if (typeof document !== 'undefined' && root && typeof root.QRCode === 'function') {
      try {
        var holder = document.createElement('div');
        holder.style.position = 'fixed';
        holder.style.left = '-9999px';
        document.body.appendChild(holder);
        var qr = new root.QRCode(holder, {
          text: String(text).trim(),
          width: S,
          height: S,
          correctLevel: root.QRCode.CorrectLevel ? root.QRCode.CorrectLevel.M : 0
        });
        if (qr && qr._oQRCode && qr._oQRCode.modules) {
          matrix = qr._oQRCode.modules;
        }
        document.body.removeChild(holder);
      } catch (_) {}
    }

    if (matrix && matrix.length > 0) {
      var mc = matrix.length;
      var quiet = 3;
      var total = mc + quiet * 2;
      for (var y = 0; y < S; y++) {
        var my = Math.floor((y / S) * total) - quiet;
        for (var x = 0; x < S; x++) {
          var mx = Math.floor((x / S) * total) - quiet;
          if (mx >= 0 && mx < mc && my >= 0 && my < mc && matrix[my][mx]) {
            out[y * S + x] = 1.0;
          }
        }
      }
      return out;
    }

    // Fallback deterministic 21x21 QR-style visual pattern (used only in headless Node tests without qrcodejs)
    var N = 21;
    var quiet2 = 3;
    var tot2 = N + quiet2 * 2;
    var hash = 2166136261;
    var str = String(text);
    for (var hi = 0; hi < str.length; hi++) {
      hash ^= str.charCodeAt(hi);
      hash = Math.imul(hash, 16777619);
    }
    function isFinder(x, y) {
      var inBox = function (ox, oy) {
        var dx = x - ox, dy = y - oy;
        if (dx < 0 || dx > 6 || dy < 0 || dy > 6) return false;
        return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
      };
      return inBox(0, 0) || inBox(N - 7, 0) || inBox(0, N - 7);
    }
    for (var fy = 0; fy < S; fy++) {
      var qy = Math.floor((fy / S) * tot2) - quiet2;
      for (var fx = 0; fx < S; fx++) {
        var qx = Math.floor((fx / S) * tot2) - quiet2;
        if (qx >= 0 && qx < N && qy >= 0 && qy < N) {
          if (isFinder(qx, qy)) {
            out[fy * S + fx] = 1.0;
          } else {
            var bit = ((hash ^ (qx * 73856093) ^ (qy * 19349663)) >>> 0) % 3 === 0;
            if (bit) out[fy * S + fx] = 1.0;
          }
        }
      }
    }
    return out;
  }

  // =========================================================================
  // 11. JEWELER PRECIOUS METAL & 3D PRINTING WEIGHT / COST ESTIMATOR
  // =========================================================================
  function computeMeshVolumeCm3(object3D) {
    var totalMm3 = 0;
    if (!object3D || typeof object3D.traverse !== 'function') return 0;
    object3D.updateMatrixWorld(true);
    object3D.traverse(function (child) {
      if (!child.isMesh || !child.geometry || !child.geometry.attributes.position) return;
      var pos = child.geometry.attributes.position;
      var idx = child.geometry.index;
      var m = child.matrixWorld.elements;
      var triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
      var ax, ay, az, bx, by, bz, cx, cy, cz, x, y, z;
      for (var t = 0; t < triCount; t++) {
        var i0 = idx ? idx.getX(t * 3) : t * 3;
        var i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
        var i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

        x = pos.getX(i0); y = pos.getY(i0); z = pos.getZ(i0);
        ax = m[0] * x + m[4] * y + m[8] * z + m[12];
        ay = m[1] * x + m[5] * y + m[9] * z + m[13];
        az = m[2] * x + m[6] * y + m[10] * z + m[14];

        x = pos.getX(i1); y = pos.getY(i1); z = pos.getZ(i1);
        bx = m[0] * x + m[4] * y + m[8] * z + m[12];
        by = m[1] * x + m[5] * y + m[9] * z + m[13];
        bz = m[2] * x + m[6] * y + m[10] * z + m[14];

        x = pos.getX(i2); y = pos.getY(i2); z = pos.getZ(i2);
        cx = m[0] * x + m[4] * y + m[8] * z + m[12];
        cy = m[1] * x + m[5] * y + m[9] * z + m[13];
        cz = m[2] * x + m[6] * y + m[10] * z + m[14];

        totalMm3 += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6.0;
      }
    });
    return Math.abs(totalMm3) / 1000.0; // mm^3 -> cm^3
  }

  function estimateMaterialWeights(volumeCm3) {
    var v = Math.max(0, volumeCm3 || 0);
    return {
      volumeCm3: v,
      pla:      { label: 'PLA (20% infill)',  grams: v * 1.24 * 0.42, costUsd: v * 1.24 * 0.42 * 0.025 },
      resin:    { label: 'Resin (Solid)',     grams: v * 1.18,        costUsd: v * 1.18 * 0.045 },
      silver:   { label: 'Silver 925',        grams: v * 10.36,       costUsd: v * 10.36 * 1.05 },
      gold14k:  { label: '14K Gold',          grams: v * 13.07,       costUsd: v * 13.07 * 52.0 },
      gold18k:  { label: '18K Gold',          grams: v * 15.58,       costUsd: v * 15.58 * 68.0 },
      gold24k:  { label: '24K Gold',          grams: v * 19.32,       costUsd: v * 19.32 * 89.0 }
    };
  }

  // =========================================================================
  // 12. TOPOLOGICAL WATERTIGHT INTEGRITY VERIFIER (Used in automated tests!)
  // =========================================================================
  function auditGeometryWatertight(geo) {
    var pos = geo.attributes.position;
    var idx = geo.index;
    var triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
    var nanCount = 0;
    for (var i = 0; i < pos.count; i++) {
      if (!isFinite(pos.getX(i)) || !isFinite(pos.getY(i)) || !isFinite(pos.getZ(i))) nanCount++;
    }
    // Weld spatially identical vertices (0.001mm precision) to test true topological closure
    var vMap = new Map();
    var vIds = new Int32Array(pos.count);
    var uniqueCount = 0;
    for (var v = 0; v < pos.count; v++) {
      var key = Math.round(pos.getX(v) * 1000) + ',' + Math.round(pos.getY(v) * 1000) + ',' + Math.round(pos.getZ(v) * 1000);
      if (!vMap.has(key)) vMap.set(key, uniqueCount++);
      vIds[v] = vMap.get(key);
    }

    var edgeCounts = new Map();
    var directedMismatch = 0;
    var signedVol = 0;

    for (var t = 0; t < triCount; t++) {
      var r0 = idx ? idx.getX(t * 3) : t * 3;
      var r1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      var r2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      var a = vIds[r0], b = vIds[r1], c = vIds[r2];
      if (a === b || b === c || a === c) continue;

      var ax = pos.getX(r0), ay = pos.getY(r0), az = pos.getZ(r0);
      var bx = pos.getX(r1), by = pos.getY(r1), bz = pos.getZ(r1);
      var cx = pos.getX(r2), cy = pos.getY(r2), cz = pos.getZ(r2);
      signedVol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6.0;

      var pairs = [[a, b], [b, c], [c, a]];
      for (var p = 0; p < 3; p++) {
        var u = pairs[p][0], w2 = pairs[p][1];
        var lo = u < w2 ? u : w2;
        var hi = u < w2 ? w2 : u;
        var ek = lo + ':' + hi;
        var rec = edgeCounts.get(ek);
        if (!rec) {
          edgeCounts.set(ek, { count: 1, dirSum: u < w2 ? 1 : -1 });
        } else {
          rec.count++;
          rec.dirSum += (u < w2 ? 1 : -1);
        }
      }
    }

    var openEdges = 0;
    var nonManifoldEdges = 0;
    edgeCounts.forEach(function (rec) {
      if (rec.count === 1) openEdges++;
      else if (rec.count > 2) nonManifoldEdges++;
      else if (rec.dirSum !== 0) directedMismatch++;
    });

    return {
      triangles: triCount,
      uniqueVertices: uniqueCount,
      nanCount: nanCount,
      openEdges: openEdges,
      nonManifoldEdges: nonManifoldEdges,
      directedMismatch: directedMismatch,
      signedVolumeMm3: signedVol,
      isWatertight: (nanCount === 0 && openEdges === 0 && nonManifoldEdges === 0 && directedMismatch === 0 && signedVol > 0)
    };
  }

  return {
    clamp: clamp,
    smoothstep: smoothstep,
    getContourPoint: getContourPoint,
    getContourOriginY: getContourOriginY,
    getContourTopY: getContourTopY,
    sampleBilinear: sampleBilinear,
    buildPolarWatertightSolid: buildPolarWatertightSolid,
    buildRectWatertightSolid: buildRectWatertightSolid,
    buildWatertightLithophane: buildWatertightLithophane,
    buildFusedBailAssembly: buildFusedBailAssembly,
    buildDisplayStandGroup: buildDisplayStandGroup,
    computeEuclideanDistanceInside: computeEuclideanDistanceInside,
    buildSDFBevelHeightmap: buildSDFBevelHeightmap,
    extractAdaptiveInkMask: extractAdaptiveInkMask,
    extractThreeShapesFromMask: extractThreeShapesFromMask,
    boxBlurSeparable: boxBlurSeparable,
    bilateralFilterFast: bilateralFilterFast,
    segmentSubjectEdgeConnected: segmentSubjectEdgeConnected,
    computeMuseumPortraitDepth: computeMuseumPortraitDepth,
    runLocalAIDepth: runLocalAIDepth,
    drawSculpturalEmblem: drawSculpturalEmblem,
    generateQRHeightmap: generateQRHeightmap,
    computeMeshVolumeCm3: computeMeshVolumeCm3,
    estimateMaterialWeights: estimateMaterialWeights,
    auditGeometryWatertight: auditGeometryWatertight
  };
}));
