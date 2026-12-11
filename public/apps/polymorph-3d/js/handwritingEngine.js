/**
 * PolyMorph 3D Studio — Luxury Handwriting, Signature, Voiceprint & Jewelry 3D Sculptor v4.0
 * ------------------------------------------------------------------------------------------
 * Built on ReliefMeshCore:
 * - Zero square sheets poking out behind Round/Heart/Shield/Octagon pendants!
 * - True 100% Watertight Manifold Solids for ALL 9 object shapes
 * - Exact 2D Euclidean SDF Beveling (Domed Cabochon, V-Carve Chiseled, Flat Precision, Stepped)
 * - 5 Input Modes: Typed Typography (auto-scaled!), Live Calligraphic Signature Drawing Pad,
 *   Sauvola Adaptive Ink Scan (auto-removes paper shadows + Photo Portrait mode fallback),
 *   ECG Heartbeat + Name Jewelry, and Live 3-Second Voiceprint / Soundwave Recorder!
 * - True Vector Marching-Squares Cutout with Holes + Auto-Connector Swash Bar (0 stalactites!)
 * - Real Physically Carved Recessed Engraving with optional Oxidized Dark Patina Infill
 * - Wax Seal Stamp with Auto-Mirror, Turned Rosewood Lathe Handle & Live Red Wax Impression Preview
 * - Live Jeweler Weight & Precious Metal Cost Estimator (PLA / Resin / Silver 925 / 14K / 18K / 24K)
 * - True Dual-Color Bambu AMS (.3MF), Watertight (.STL Z-Up), 16-bit CNC PNG, .GLB, Standalone HTML.
 */
(function () {
  'use strict';

  var currentMesh = null;
  var uploadedImg = null;
  var lastHeightmapData = null;
  var activeInputMode = 'text'; // 'text' | 'draw' | 'upload' | 'ecg' | 'voice'
  var voiceWaveBars = null;     // Array of normalized [0..1] amplitude bars
  var mediaRecorder = null;
  var debounceTimer = null;

  // Live Calligraphic Signature Pad state
  var padStrokes = [];          // Array of strokes: [{ pts: [{x, y, w}] }]
  var activeStroke = null;

  function el(id) { return document.getElementById(id); }
  function showMsg(msg, type) {
    if (typeof window.showToast === 'function') window.showToast(msg, type || 'info');
  }
  function setLoading(show, text) {
    var ov = el('loading-overlay'), tx = el('loading-text');
    if (ov) ov.classList.toggle('visible', !!show);
    if (tx && text) tx.textContent = text;
  }

  function pushModel(mesh, fileName, preserveCamera) {
    currentMesh = mesh;
    var v = window.__polymorphViewer || window.Viewer;
    if (typeof window.__polymorphSetModel === 'function') {
      window.__polymorphSetModel(mesh, fileName, { preserveCamera: !!preserveCamera });
    } else if (v && typeof v.setModel === 'function') {
      v.setModel(mesh, { preserveCamera: !!preserveCamera });
    }
    updateJewelerWeightCard(mesh);
  }

  // =========================================================================
  // 1. LUXURY JEWELRY MATERIAL PALETTE (Tuned for HDR Studio Softbox IBL!)
  // =========================================================================
  var MAT_PRESETS = {
    gold:     { hex: 0xf4c44e, rough: 0.16, metal: 0.94, baseHex: 0x161922, fg: [0.97, 0.78, 0.28], bg: [0.76, 0.56, 0.16], dualBg: [0.09, 0.10, 0.14] },
    silver:   { hex: 0xeaf0f6, rough: 0.15, metal: 0.95, baseHex: 0x181c26, fg: [0.93, 0.95, 0.98], bg: [0.68, 0.72, 0.78], dualBg: [0.10, 0.12, 0.17] },
    rosegold: { hex: 0xe6a18c, rough: 0.18, metal: 0.92, baseHex: 0x1c1518, fg: [0.92, 0.64, 0.56], bg: [0.72, 0.45, 0.39], dualBg: [0.12, 0.09, 0.11] },
    gunmetal: { hex: 0x3b4252, rough: 0.28, metal: 0.86, baseHex: 0x0f1218, fg: [0.46, 0.51, 0.60], bg: [0.22, 0.25, 0.31], dualBg: [0.08, 0.09, 0.12] },
    wood:     { hex: 0x6e472b, rough: 0.68, metal: 0.04, baseHex: 0x3b2414, fg: [0.52, 0.33, 0.19], bg: [0.34, 0.20, 0.11], dualBg: [0.22, 0.13, 0.07] },
    bronze:   { hex: 0xc28448, rough: 0.30, metal: 0.88, baseHex: 0x261a10, fg: [0.78, 0.52, 0.27], bg: [0.44, 0.30, 0.16], dualBg: [0.14, 0.11, 0.08] },
    waxred:   { hex: 0xa61c24, rough: 0.34, metal: 0.08, baseHex: 0x630d12, fg: [0.74, 0.13, 0.17], bg: [0.52, 0.08, 0.11], dualBg: [0.40, 0.06, 0.09] },
    marble:   { hex: 0xf4f1ea, rough: 0.26, metal: 0.04, baseHex: 0x22262e, fg: [0.96, 0.94, 0.90], bg: [0.84, 0.82, 0.78], dualBg: [0.14, 0.16, 0.20] }
  };

  function getMatDef(key, customHex) {
    if (key === 'custom' && customHex) {
      var c = new window.THREE.Color(customHex);
      return {
        hex: c.getHex(), rough: 0.24, metal: 0.65, baseHex: 0x161922,
        fg: [c.r, c.g, c.b],
        bg: [c.r * 0.72, c.g * 0.72, c.b * 0.72],
        dualBg: [0.10, 0.11, 0.15]
      };
    }
    return MAT_PRESETS[key] || MAT_PRESETS.gold;
  }

  // =========================================================================
  // 2. HIGH-RESOLUTION (512x512) SOURCE MASK & HEIGHTMAP SYNTHESIS
  //    Supports: Typography (auto-fit!), Live Signature Pad, Sauvola Scan / Photo,
  //    ECG Heartbeat + Name, and Voiceprint Soundwave Bars!
  // =========================================================================
  function renderTextToMaskCanvas(text, fontStyle, S) {
    var c = document.createElement('canvas');
    c.width = c.height = S;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    var raw = (text && text.trim()) ? text.trim() : 'Sophia ♡\n2026';
    var lines = raw.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    if (lines.length === 0) lines = ['Studios-Pro'];

    var familyMap = {
      script: 'italic 700 {PX}px "Brush Script MT", "Segoe Script", "Apple Chancery", Georgia, cursive',
      bold:   '900 {PX}px "Inter", "Arial Black", Impact, sans-serif',
      mono:   '800 {PX}px "JetBrains Mono", "Courier New", monospace',
      serif:  '700 {PX}px "Georgia", "Times New Roman", serif'
    };
    var tpl = familyMap[fontStyle] || familyMap.script;

    // Auto-scale font size proportionally to S so text ALWAYS fills 76% of the medallion cleanly!
    var maxLineW = S * 0.76;
    var maxTotalH = S * 0.64;
    var fontPx = Math.round(S * (lines.length === 1 ? 0.26 : (lines.length === 2 ? 0.19 : 0.14)));

    while (fontPx > 14) {
      ctx.font = tpl.replace('{PX}', fontPx);
      var widest = 0;
      for (var i = 0; i < lines.length; i++) {
        var m = ctx.measureText(lines[i]).width;
        if (m > widest) widest = m;
      }
      var totH = lines.length * fontPx * 1.24;
      if (widest <= maxLineW && totH <= maxTotalH) break;
      fontPx -= 2;
    }

    ctx.font = tpl.replace('{PX}', fontPx);
    // Subtle stroke thickening guarantees thin serif/script hairlines survive 0.4mm 3D print nozzles!
    ctx.lineWidth = Math.max(2, S * 0.008);
    ctx.strokeStyle = '#ffffff';
    ctx.lineJoin = 'round';

    var lineH = fontPx * 1.22;
    var startY = S * 0.5 - ((lines.length - 1) * lineH) * 0.5;
    for (var j = 0; j < lines.length; j++) {
      var y = startY + j * lineH;
      ctx.strokeText(lines[j], S * 0.5, y);
      ctx.fillText(lines[j], S * 0.5, y);
    }
    return c;
  }

  function renderDrawPadToMaskCanvas(S) {
    var c = document.createElement('canvas');
    c.width = c.height = S;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, S, S);

    if (padStrokes.length === 0) {
      // Draw elegant default cursive demo signature if pad is empty!
      ctx.strokeStyle = '#ffffff';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = S * 0.032;
      ctx.beginPath();
      ctx.moveTo(S * 0.18, S * 0.56);
      ctx.bezierCurveTo(S * 0.24, S * 0.26, S * 0.40, S * 0.24, S * 0.36, S * 0.56);
      ctx.bezierCurveTo(S * 0.34, S * 0.72, S * 0.48, S * 0.38, S * 0.56, S * 0.48);
      ctx.bezierCurveTo(S * 0.62, S * 0.56, S * 0.68, S * 0.34, S * 0.78, S * 0.46);
      ctx.stroke();
      // Flourish underline swash
      ctx.lineWidth = S * 0.020;
      ctx.beginPath();
      ctx.moveTo(S * 0.20, S * 0.68);
      ctx.quadraticCurveTo(S * 0.50, S * 0.60, S * 0.82, S * 0.66);
      ctx.stroke();
      return c;
    }

    // Auto-center & normalize drawn signature bounding box to fill 74% of medallion!
    var minX = 1, maxX = 0, minY = 1, maxY = 0;
    padStrokes.forEach(function (st) {
      st.pts.forEach(function (pt) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      });
    });
    var bw = Math.max(0.08, maxX - minX);
    var bh = Math.max(0.08, maxY - minY);
    var scale = (S * 0.74) / Math.max(bw, bh);
    var ox = S * 0.5 - ((minX + maxX) * 0.5) * scale;
    var oy = S * 0.5 - ((minY + maxY) * 0.5) * scale;

    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    padStrokes.forEach(function (st) {
      var pts = st.pts;
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(ox + pts[0].x * scale, oy + pts[0].y * scale, Math.max(3, pts[0].w * S * 0.014), 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      for (var i = 1; i < pts.length; i++) {
        var p0 = pts[i - 1], p1 = pts[i];
        ctx.lineWidth = Math.max(S * 0.016, ((p0.w + p1.w) * 0.5) * S * 0.026);
        ctx.beginPath();
        ctx.moveTo(ox + p0.x * scale, oy + p0.y * scale);
        ctx.lineTo(ox + p1.x * scale, oy + p1.y * scale);
        ctx.stroke();
      }
    });
    return c;
  }

  function renderECGHeartbeatToMaskCanvas(nameText, S) {
    var c = document.createElement('canvas');
    c.width = c.height = S;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    var hasName = !!(nameText && nameText.trim());
    var cy = hasName ? S * 0.40 : S * 0.50;
    var lw = S * 0.028;
    ctx.lineWidth = lw;

    // Authentic P-QRS-T ECG pulse wave + integrated jewel heart!
    ctx.beginPath();
    ctx.moveTo(S * 0.10, cy);
    ctx.lineTo(S * 0.22, cy);
    ctx.quadraticCurveTo(S * 0.25, cy - S * 0.06, S * 0.28, cy);
    ctx.lineTo(S * 0.32, cy);
    ctx.lineTo(S * 0.35, cy + S * 0.07);
    ctx.lineTo(S * 0.40, cy - S * 0.22); // R peak
    ctx.lineTo(S * 0.45, cy + S * 0.14); // S trough
    ctx.lineTo(S * 0.49, cy);
    ctx.lineTo(S * 0.56, cy);
    ctx.stroke();

    // Sculpted Heart symbol embedded in the pulse line
    var hx = S * 0.65, hy = cy - S * 0.01, hs = S * 0.085;
    ctx.beginPath();
    ctx.moveTo(hx, hy + hs * 0.95);
    ctx.bezierCurveTo(hx - hs * 1.4, hy + hs * 0.1, hx - hs * 1.2, hy - hs * 1.15, hx, hy - hs * 0.32);
    ctx.bezierCurveTo(hx + hs * 1.2, hy - hs * 1.15, hx + hs * 1.4, hy + hs * 0.1, hx, hy + hs * 0.95);
    ctx.closePath();
    ctx.fill();

    // Trailing pulse line
    ctx.beginPath();
    ctx.moveTo(S * 0.74, cy);
    ctx.quadraticCurveTo(S * 0.79, cy - S * 0.06, S * 0.83, cy);
    ctx.lineTo(S * 0.90, cy);
    ctx.stroke();

    if (hasName) {
      var label = nameText.trim().split('\n')[0];
      var fpx = Math.round(S * 0.14);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      while (fpx > 16) {
        ctx.font = 'italic 700 ' + fpx + 'px "Brush Script MT", "Segoe Script", Georgia, serif';
        if (ctx.measureText(label).width <= S * 0.72) break;
        fpx -= 2;
      }
      ctx.lineWidth = Math.max(2, S * 0.007);
      ctx.strokeText(label, S * 0.5, S * 0.68);
      ctx.fillText(label, S * 0.5, S * 0.68);
    }
    return c;
  }

  function renderVoiceprintToMaskCanvas(bars, caption, S) {
    var c = document.createElement('canvas');
    c.width = c.height = S;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#ffffff';

    // Default harmonious sample soundwave if user hasn't recorded yet
    var wave = (bars && bars.length >= 12) ? bars : (function () {
      var arr = [];
      for (var i = 0; i < 36; i++) {
        var t = i / 35;
        var env = Math.sin(t * Math.PI);
        var amp = 0.18 + 0.82 * env * Math.abs(Math.sin(i * 0.65) * 0.65 + Math.cos(i * 1.35) * 0.35);
        arr.push(Math.min(1, Math.max(0.12, amp)));
      }
      return arr;
    })();

    var hasCap = !!(caption && caption.trim());
    var cy = hasCap ? S * 0.43 : S * 0.50;
    var maxBarH = S * (hasCap ? 0.42 : 0.54);
    var totalW = S * 0.76;
    var startX = S * 0.12;
    var step = totalW / wave.length;
    var barW = Math.max(3, step * 0.58);

    // Subtle central connector spine for cutout printability
    ctx.fillRect(startX, cy - S * 0.012, totalW, S * 0.024);

    for (var j = 0; j < wave.length; j++) {
      var bh = Math.max(S * 0.05, wave[j] * maxBarH);
      var bx = startX + j * step + (step - barW) * 0.5;
      var by = cy - bh * 0.5;
      var rad = barW * 0.5;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, barW, bh, rad);
      else ctx.rect(bx, by, barW, bh);
      ctx.fill();
    }

    if (hasCap) {
      var lbl = caption.trim().split('\n')[0];
      var fpx = Math.round(S * 0.105);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      while (fpx > 14) {
        ctx.font = '700 ' + fpx + 'px Georgia, serif';
        if (ctx.measureText(lbl).width <= S * 0.72) break;
        fpx -= 2;
      }
      ctx.fillText(lbl, S * 0.5, S * 0.76);
    }
    return c;
  }

  /**
   * Produces a clean [res x res] heightmap Float32Array AND binary mask Float32Array
   * for ANY of the 5 input modes!
   */
  function buildContentHeightmapAndMask(p) {
    var Core = window.ReliefMeshCore;
    var S = Math.max(256, Math.min(512, p.res * 2));
    var mask = new Float32Array(S * S);
    var hmap;
    var isPhotoRelief = false;

    if (activeInputMode === 'upload' && uploadedImg) {
      var uploadType = p.uploadMode || 'ink';
      var c = document.createElement('canvas');
      c.width = c.height = S;
      var ctx = c.getContext('2d', { willReadFrequently: true });
      var iw = uploadedImg.naturalWidth || uploadedImg.width || S;
      var ih = uploadedImg.naturalHeight || uploadedImg.height || S;
      // Aspect-safe centered fit (NEVER squishes the handwriting or photo!)
      var scale = Math.min((S * 0.88) / iw, (S * 0.88) / ih);
      var dw = iw * scale, dh = ih * scale;

      if (uploadType === 'photo') {
        // Portrait / Photo Medallion Mode inside Handwriting 3D -> uses Museum Retinex Depth!
        isPhotoRelief = true;
        var minSide = Math.min(iw, ih);
        var sx = (iw - minSide) * 0.5;
        var sy = ih > iw ? (ih * 0.42 - minSide * 0.5) : 0;
        if (sy < 0) sy = 0;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, S, S);
        ctx.drawImage(uploadedImg, sx, sy, minSide, minSide, 0, 0, S, S);
        var rgbaP = ctx.getImageData(0, 0, S, S).data;
        var resP = Core.computeMuseumPortraitDepth(rgbaP, S, S, {
          convexity: 65,
          detailBoost: p.contrast,
          contrast: p.contrast,
          smooth: Math.max(1, p.smooth),
          autoMatting: true,
          mattingStrength: 0.65,
          invert: p.invert
        });
        hmap = resP.heights;
        for (var pi = 0; pi < S * S; pi++) mask[pi] = hmap[pi] > 0.15 ? 1.0 : 0.0;
      } else {
        // Handwriting / Signature / Logo Ink Scan -> Sauvola Adaptive Local Thresholding!
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, S, S);
        ctx.drawImage(uploadedImg, (S - dw) * 0.5, (S - dh) * 0.5, dw, dh);
        var imgData = ctx.getImageData(0, 0, S, S);
        var inkRes = Core.extractAdaptiveInkMask(imgData, S, S, {
          autoDetectInk: true,
          invert: p.invert,
          bgCutoff: p.bgCutoff,
          sensitivity: Math.max(0.08, Math.min(0.45, 0.22 * p.contrast))
        });
        mask = inkRes.mask;
      }
    } else {
      var srcCanvas;
      if (activeInputMode === 'draw') {
        srcCanvas = renderDrawPadToMaskCanvas(S);
      } else if (activeInputMode === 'ecg') {
        srcCanvas = renderECGHeartbeatToMaskCanvas(p.text, S);
      } else if (activeInputMode === 'voice') {
        srcCanvas = renderVoiceprintToMaskCanvas(voiceWaveBars, p.text, S);
      } else {
        srcCanvas = renderTextToMaskCanvas(p.text, p.fontStyle, S);
      }
      var d = srcCanvas.getContext('2d').getImageData(0, 0, S, S).data;
      for (var i = 0; i < S * S; i++) {
        var v = d[i * 4] / 255.0;
        mask[i] = (p.invert ? (1 - v) : v) > 0.38 ? 1.0 : 0.0;
      }
    }

    // Mirror X automatically when Wax Seal Stamp OR Mirror toggle is checked!
    var doMirror = p.mirror || (p.mode === 'stamp');
    if (doMirror) {
      var mMask = new Float32Array(S * S);
      var mHmap = hmap ? new Float32Array(S * S) : null;
      for (var y = 0; y < S; y++) {
        for (var x = 0; x < S; x++) {
          var srcI = y * S + (S - 1 - x);
          var dstI = y * S + x;
          mMask[dstI] = mask[srcI];
          if (mHmap) mHmap[dstI] = hmap[srcI];
        }
      }
      mask = mMask;
      if (mHmap) hmap = mHmap;
    }

    if (!isPhotoRelief) {
      // Exact 2D Euclidean SDF Beveling -> ZERO jagged pixel teeth!
      var bevelPx = Math.max(2.5, S * (p.bevelProfile === 'flat' ? 0.009 : 0.022));
      hmap = Core.buildSDFBevelHeightmap(mask, S, S, {
        profile: p.bevelProfile || 'domed',
        bevelPx: bevelPx
      });
      if (p.smooth > 0) {
        hmap = Core.bilateralFilterFast(hmap, S, S, 1.5, 0.22, Math.min(3, p.smooth));
      }
    }

    return { hmap: hmap, mask: mask, size: S };
  }

  // =========================================================================
  // 3. WATERTIGHT JEWELRY & OBJECT BUILDER (ALL 9 MODES!)
  // =========================================================================
  function buildHandwritingObject(p) {
    var T = window.THREE;
    var Core = window.ReliefMeshCore;
    var data = buildContentHeightmapAndMask(p);
    var S = data.size;
    var hmap = data.hmap;
    var mask = data.mask;

    lastHeightmapData = { heights: hmap, width: S, height: S };

    var mode = p.mode || 'pendant';
    var objW = p.width || 60;
    var radius = objW * 0.5;
    var baseThick = Math.max(1.6, p.baseThick || 3.0);
    var depthMm = Math.max(0.6, p.depth || 3.0);
    var isEngrave = !!p.engrave;
    var matDef = getMatDef(p.matKey, p.customColor);
    var dualTone = !!p.dualTone || mode === 'plaque' || mode === 'magnet';
    var oxidizedInfill = isEngrave && !!p.patinaInfill;

    var grp = new T.Group();
    grp.name = 'Handwriting3D_' + mode;

    var mainMat = new T.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: matDef.rough,
      metalness: matDef.metal,
      side: T.FrontSide
    });
    var solidAccentMat = new T.MeshStandardMaterial({
      color: matDef.hex,
      roughness: matDef.rough,
      metalness: matDef.metal
    });

    // Vertex color function -> drives BOTH photorealistic dual-tone contrast AND Bambu AMS .3MF!
    var colorFn = function (u, v, hNorm, rFrac, sideTag) {
      if (isEngrave) {
        if (oxidizedInfill && sideTag === 'front' && hNorm > 0.14) {
          // Dark oxidized patina inside carved engraving channels!
          var ox = Core.smoothstep(0.12, 0.35, hNorm);
          return [
            matDef.fg[0] * (1 - ox * 0.82),
            matDef.fg[1] * (1 - ox * 0.82),
            matDef.fg[2] * (1 - ox * 0.82)
          ];
        }
        return matDef.fg;
      }
      if (dualTone) {
        if (sideTag === 'frame' || (rFrac > 0.90 && p.addBorder)) return matDef.fg;
        if (sideTag === 'back' || sideTag === 'side') return matDef.dualBg;
        var lift = Core.smoothstep(0.08, 0.24, hNorm);
        return [
          matDef.dualBg[0] * (1 - lift) + matDef.fg[0] * lift,
          matDef.dualBg[1] * (1 - lift) + matDef.fg[1] * lift,
          matDef.dualBg[2] * (1 - lift) + matDef.fg[2] * lift
        ];
      }
      // Single-metal luxury polish: slight rich shading on flat field, brighter raised strokes
      var t = Core.clamp(hNorm, 0, 1);
      return [
        matDef.bg[0] * (1 - t) + matDef.fg[0] * t,
        matDef.bg[1] * (1 - t) + matDef.fg[1] * t,
        matDef.bg[2] * (1 - t) + matDef.fg[2] * t
      ];
    };

    var rings = Math.max(48, Math.min(160, Math.round(p.res * 0.55)));
    var segs = Math.max(96, Math.min(260, Math.round(p.res * 0.95)));

    // ── MODE A: FREEFORM VECTOR SILHOUETTE CUTOUT (NO STALACTITES, REAL HOLES!) ──
    if (mode === 'cutout') {
      var shapes = Core.extractThreeShapesFromMask(T, mask, S, S, objW, objW, { smoothPasses: 2, minAreaPx: 14 });
      if (shapes.length === 0) {
        // Fallback safety box if empty mask
        var fb = new T.Mesh(new T.BoxGeometry(objW * 0.6, objW * 0.2, depthMm), solidAccentMat);
        fb.name = 'Cutout_Fallback';
        grp.add(fb);
      } else {
        var bev = Math.min(0.85, depthMm * 0.22);
        var extGeo = new T.ExtrudeGeometry(shapes, {
          depth: Math.max(1.2, depthMm),
          bevelEnabled: true,
          bevelThickness: bev,
          bevelSize: bev * 0.75,
          bevelSegments: 4,
          curveSegments: 16
        });
        extGeo.computeVertexNormals();
        var extMesh = new T.Mesh(extGeo, solidAccentMat);
        extMesh.name = 'Vector_Calligraphy_Cutout';
        grp.add(extMesh);

        // Optional structural calligraphic connector bar so disconnected letters / dots print as ONE solid piece!
        if (p.addConnector) {
          extGeo.computeBoundingBox();
          var bb = extGeo.boundingBox;
          var barW = (bb.max.x - bb.min.x) * 0.96;
          var barGeo = new T.BoxGeometry(barW, Math.max(2.2, objW * 0.045), Math.max(1.6, depthMm * 0.65));
          var bar = new T.Mesh(barGeo, solidAccentMat);
          bar.position.set((bb.min.x + bb.max.x) * 0.5, bb.min.y + Math.max(1.1, objW * 0.022), depthMm * 0.32);
          bar.name = 'Structural_Swash_Connector';
          grp.add(bar);
        }

        if (p.addRing) {
          extGeo.computeBoundingBox();
          var b2 = extGeo.boundingBox;
          var bail = Core.buildFusedBailAssembly(T, {
            shape: 'rect',
            rx: (b2.max.x - b2.min.x) * 0.5,
            ry: b2.max.y,
            baseThick: depthMm,
            material: solidAccentMat
          });
          bail.position.x = (b2.min.x + b2.max.x) * 0.5;
          grp.add(bail);
        }
      }

    // ── MODE B: RECTANGULAR PLAQUE / DOG TAG / FRIDGE MAGNET ─────────────────
    } else if (mode === 'plaque' || mode === 'magnet') {
      var rectW = objW;
      var rectH = objW * 0.66;
      var backOptsR = mode === 'magnet' ? { type: 'magnet_8', depth: Math.min(2.8, baseThick * 0.68) } : null;
      var rectGeo = Core.buildRectWatertightSolid(T, {
        width: rectW,
        height: rectH,
        baseThick: Math.max(mode === 'magnet' ? 3.8 : 2.2, baseThick),
        reliefDepth: depthMm,
        nx: Math.min(240, p.res),
        ny: Math.min(180, Math.round(p.res * 0.68)),
        heightmap: hmap,
        hmWidth: S,
        hmHeight: S,
        engrave: isEngrave,
        frameWidthFrac: p.addBorder ? 0.065 : 0,
        frameHeightMm: p.addBorder ? Math.max(1.6, depthMm * 0.85) : 0,
        cornerRadius: mode === 'plaque' ? 3.5 : 4.5,
        backOpts: backOptsR,
        colorFn: colorFn
      });
      var rectMesh = new T.Mesh(rectGeo, mainMat);
      rectMesh.name = 'Handwriting_' + mode + '_Watertight_Solid';
      grp.add(rectMesh);

      if (p.addRing && mode === 'plaque') {
        grp.add(Core.buildFusedBailAssembly(T, {
          shape: 'rect',
          rx: rectW * 0.5,
          ry: rectH * 0.5,
          baseThick: baseThick,
          material: solidAccentMat
        }));
      }

    // ── MODE C: POLAR WATERTIGHT JEWELRY (PENDANT, HEART, SHIELD, OCTAGON, COIN, WAX STAMP) ──
    } else {
      var contourShape = (mode === 'pendant' || mode === 'coin' || mode === 'stamp') ? 'circle' : mode;
      var rx = radius;
      var ry = (mode === 'shield') ? radius * 1.12 : radius;
      var edgeStyle = (mode === 'coin') ? 'reeded' : 'beveled';
      var rimH = p.addBorder ? Math.max(1.2, Math.min(depthMm * 1.05, 3.2)) : 0;

      var bodyGeo = Core.buildPolarWatertightSolid(T, {
        shape: contourShape,
        rx: rx,
        ry: ry,
        baseThick: baseThick,
        reliefDepth: depthMm,
        rings: rings,
        segs: segs,
        heightmap: hmap,
        hmWidth: S,
        hmHeight: S,
        engrave: isEngrave,
        rimHeight: rimH,
        rimWidthFrac: 0.08,
        edgeStyle: edgeStyle,
        reedCount: 96,
        colorFn: colorFn,
        contentScale: (mode === 'heart') ? 0.72 : 0.84
      });
      var bodyMesh = new T.Mesh(bodyGeo, mainMat);
      bodyMesh.name = 'Handwriting_' + mode + '_Watertight_Solid';
      grp.add(bodyMesh);

      // Fused Jeweler Bail Ring (zero gap on Heart, Shield, Octagon, Pendant, Coin!)
      if (p.addRing && mode !== 'stamp') {
        grp.add(Core.buildFusedBailAssembly(T, {
          shape: contourShape,
          rx: rx,
          ry: ry,
          baseThick: baseThick,
          material: solidAccentMat
        }));
      }

      // Wax Seal Stamp: Turned Victorian Rosewood Lathe Handle (tagged to preserve material!)
      if (mode === 'stamp') {
        var lathePts = [
          new T.Vector2(0.01, 0),
          new T.Vector2(radius * 0.34, 0),
          new T.Vector2(radius * 0.32, 6),
          new T.Vector2(radius * 0.22, 13),
          new T.Vector2(radius * 0.28, 22),
          new T.Vector2(radius * 0.44, 38),
          new T.Vector2(radius * 0.46, 48),
          new T.Vector2(radius * 0.34, 56),
          new T.Vector2(0.01, 59)
        ];
        var handleGeo = new T.LatheGeometry(lathePts, 36);
        var handleMat = new T.MeshStandardMaterial({
          color: 0x4a2614,
          roughness: 0.48,
          metalness: 0.06
        });
        var handle = new T.Mesh(handleGeo, handleMat);
        handle.rotation.x = -Math.PI * 0.5;
        handle.position.z = 0.2;
        handle.name = 'Turned_Rosewood_Stamp_Handle';
        handle.userData.preserveMaterial = true;
        grp.add(handle);

        // Optional Live Red Sealing Wax Impression Preview right beside the brass stamp!
        if (p.showWaxPreview) {
          // Un-mirror heightmap so the red wax shows the final READABLE stamped result!
          var unMirrored = new Float32Array(S * S);
          for (var wy = 0; wy < S; wy++) {
            for (var wx = 0; wx < S; wx++) {
              unMirrored[wy * S + wx] = hmap[wy * S + (S - 1 - wx)];
            }
          }
          var waxGeo = Core.buildPolarWatertightSolid(T, {
            shape: 'baroque', // organic poured wax puddle rim!
            rx: rx * 1.12,
            ry: rx * 1.12,
            baseThick: 2.8,
            reliefDepth: Math.min(2.0, depthMm * 0.75),
            rings: Math.min(72, rings),
            segs: Math.min(140, segs),
            heightmap: unMirrored,
            hmWidth: S,
            hmHeight: S,
            engrave: false,
            rimHeight: 1.8,
            rimWidthFrac: 0.14,
            edgeStyle: 'beveled',
            contentScale: 0.76
          });
          var waxMat = new T.MeshPhysicalMaterial({
            color: 0x991620,
            roughness: 0.26,
            metalness: 0.04,
            clearcoat: 0.65,
            clearcoatRoughness: 0.22
          });
          var waxMesh = new T.Mesh(waxGeo, waxMat);
          waxMesh.position.set(rx * 2.45, 0, 0);
          waxMesh.name = 'Live_Wax_Seal_Impression_Preview';
          waxMesh.userData.preserveMaterial = true;
          grp.add(waxMesh);
        }
      }
    }

    // AUTO-GROUND CLEANLY AT Y = 0 (Viewport grid sits beneath the pendant, never cutting it!)
    grp.updateMatrixWorld(true);
    var box = new T.Box3().setFromObject(grp);
    var cen = new T.Vector3();
    box.getCenter(cen);
    grp.position.set(-cen.x, -box.min.y, -cen.z);
    grp.updateMatrixWorld(true);
    return grp;
  }

  // =========================================================================
  // 4. LIVE SIGNATURE CALLIGRAPHY PAD & VOICEPRINT MICROPHONE RECORDER
  // =========================================================================
  function redrawSignaturePad() {
    var cv = el('handwriting-pad-canvas');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var w = cv.width, h = cv.height;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);

    // Subtle calligraphy baseline guide
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.18)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(12, h * 0.68);
    ctx.lineTo(w - 12, h * 0.68);
    ctx.stroke();
    ctx.setLineDash([]);

    if (padStrokes.length === 0) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.font = '12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✍️ Sign or draw directly here (Mouse / Touch / Pencil)', w * 0.5, h * 0.48);
      return;
    }

    ctx.strokeStyle = '#f4c44e';
    ctx.fillStyle = '#f4c44e';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    padStrokes.forEach(function (st) {
      var pts = st.pts;
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0].x * w, pts[0].y * h, pts[0].w * 2.4, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      for (var i = 1; i < pts.length; i++) {
        ctx.lineWidth = Math.max(2.0, ((pts[i - 1].w + pts[i].w) * 0.5) * 3.4);
        ctx.beginPath();
        ctx.moveTo(pts[i - 1].x * w, pts[i - 1].y * h);
        ctx.lineTo(pts[i].x * w, pts[i].y * h);
        ctx.stroke();
      }
    });
  }

  function decodeAudioBufferToBars(audioBuffer, barCount) {
    var ch = audioBuffer.getChannelData(0);
    var N = barCount || 38;
    var blockSize = Math.max(1, Math.floor(ch.length / N));
    var bars = [];
    var peak = 1e-4;
    for (var i = 0; i < N; i++) {
      var sum = 0;
      var start = i * blockSize;
      for (var j = 0; j < blockSize; j++) sum += Math.abs(ch[start + j] || 0);
      var avg = sum / blockSize;
      if (avg > peak) peak = avg;
      bars.push(avg);
    }
    return bars.map(function (v) { return Math.min(1.0, Math.max(0.10, Math.pow(v / peak, 0.72))); });
  }

  async function recordVoiceprint3Sec() {
    var btn = el('btn-hw-record-voice');
    var status = el('hw-voice-status');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showMsg('Microphone access requires HTTPS or a supported browser. You can also upload an MP3/WAV!', 'warning');
      return;
    }
    try {
      var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      var chunks = [];
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = function (e) { if (e.data.size > 0) chunks.push(e.data); };
      mediaRecorder.onstop = async function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        try {
          var blob = new Blob(chunks, { type: 'audio/webm' });
          var arrBuf = await blob.arrayBuffer();
          var actx = new (window.AudioContext || window.webkitAudioContext)();
          var decoded = await actx.decodeAudioData(arrBuf);
          voiceWaveBars = decodeAudioBufferToBars(decoded, 38);
          actx.close();
          if (status) status.textContent = '✅ 3s Voiceprint captured! Sculpting 3D Soundwave...';
          generateHandwriting(false);
        } catch (err) {
          if (status) status.textContent = 'Could not decode audio: ' + err.message;
        }
        if (btn) { btn.disabled = false; btn.textContent = '🎙️ Record 3s Voiceprint'; }
      };
      if (btn) { btn.disabled = true; btn.textContent = '🔴 Recording (3s)... Speak now!'; }
      if (status) status.textContent = '🎙️ Recording your voice for 3 seconds...';
      mediaRecorder.start();
      setTimeout(function () {
        if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop();
      }, 3000);
    } catch (err) {
      showMsg('Microphone permission denied: ' + err.message, 'warning');
      if (btn) { btn.disabled = false; btn.textContent = '🎙️ Record 3s Voiceprint'; }
    }
  }

  // =========================================================================
  // 5. READ PARAMS, JEWELER WEIGHT CARD, GENERATE & EXPORT
  // =========================================================================
  function readParams() {
    return {
      text: (el('handwriting-text-input') || {}).value || 'Sophia ♡\n2026',
      mode: (el('handwriting-mode-select') || {}).value || 'pendant',
      matKey: (el('handwriting-material-select') || {}).value || 'gold',
      customColor: (el('handwriting-custom-color') || {}).value || '#d4af37',
      fontStyle: (el('handwriting-font-select') || {}).value || 'script',
      bevelProfile: (el('handwriting-bevel-select') || {}).value || 'domed',
      uploadMode: (el('handwriting-upload-mode') || {}).value || 'ink',
      depth: parseFloat((el('handwriting-depth-slider') || {}).value || 3.0),
      baseThick: parseFloat((el('handwriting-base-slider') || {}).value || 3.0),
      width: parseFloat((el('handwriting-width-slider') || {}).value || 55),
      contrast: parseFloat((el('handwriting-contrast-slider') || {}).value || 1.4),
      smooth: parseInt((el('handwriting-smooth-slider') || {}).value || 1, 10),
      bgCutoff: parseFloat((el('handwriting-bg-slider') || {}).value || 20) / 100.0,
      res: parseInt((el('handwriting-res-select') || {}).value || 180, 10),
      invert: !!(el('handwriting-invert-toggle') || {}).checked,
      engrave: !!(el('handwriting-engrave-toggle') || {}).checked,
      patinaInfill: !!(el('handwriting-patina-toggle') || { checked: true }).checked,
      dualTone: !!(el('handwriting-dualtone-toggle') || {}).checked,
      addRing: !!(el('handwriting-ring-toggle') || { checked: true }).checked,
      addBorder: !!(el('handwriting-border-toggle') || { checked: true }).checked,
      mirror: !!(el('handwriting-mirror-toggle') || {}).checked,
      addConnector: !!(el('handwriting-connector-toggle') || { checked: true }).checked,
      showWaxPreview: !!(el('handwriting-wax-preview-toggle') || { checked: true }).checked,
      layFlatZUp: !!(el('handwriting-lay-flat') || { checked: true }).checked
    };
  }

  function updateJewelerWeightCard(mesh) {
    var card = el('handwriting-weight-card');
    if (!card || !window.ReliefMeshCore || !mesh) return;
    // Measure only primary metal piece (exclude wax preview if present)
    var vol = window.ReliefMeshCore.computeMeshVolumeCm3(mesh);
    var est = window.ReliefMeshCore.estimateMaterialWeights(vol);
    card.style.display = 'block';
    card.innerHTML =
      '<div style="font-weight:700;color:#fbbf24;margin-bottom:3px;">⚖️ Jeweler &amp; 3D Print Weight Calculator (' + vol.toFixed(2) + ' cm³)</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:3px;font-size:0.68rem;">' +
      '<span>🧵 PLA: <strong>' + est.pla.grams.toFixed(1) + 'g</strong> ($' + est.pla.costUsd.toFixed(2) + ')</span>' +
      '<span>🥈 Silver 925: <strong>' + est.silver.grams.toFixed(1) + 'g</strong> (~$' + Math.round(est.silver.costUsd) + ')</span>' +
      '<span>🥇 14K Gold: <strong>' + est.gold14k.grams.toFixed(1) + 'g</strong> (~$' + Math.round(est.gold14k.costUsd) + ')</span>' +
      '<span>👑 18K Gold: <strong>' + est.gold18k.grams.toFixed(1) + 'g</strong> (~$' + Math.round(est.gold18k.costUsd) + ')</span>' +
      '</div>';
  }

  function generateHandwriting(preserveCamera) {
    var p = readParams();
    setLoading(true, 'Sculpting luxury 3D jewelry...');
    setTimeout(function () {
      try {
        var model = buildHandwritingObject(p);
        pushModel(model, 'handwriting_3d_' + p.mode + '.glb', preserveCamera);
        if (!preserveCamera) {
          showMsg('✨ Luxury watertight 3D jewelry object crafted!', 'success');
        }
      } catch (err) {
        console.error('Handwriting3D Error:', err);
        showMsg('Handwriting Error: ' + err.message, 'error');
      } finally {
        setLoading(false);
      }
    }, 25);
  }

  function scheduleLiveGenerate() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () {
      generateHandwriting(true);
    }, 150);
  }

  function setInputMode(mode) {
    activeInputMode = mode;
    document.querySelectorAll('.hw-source-pill').forEach(function (b) {
      b.classList.toggle('active', b.dataset.hwMode === mode);
    });
    var pText = el('hw-panel-text');
    var pDraw = el('hw-panel-draw');
    var pUpload = el('hw-panel-upload');
    var pVoice = el('hw-panel-voice');
    if (pText) pText.style.display = (mode === 'text' || mode === 'ecg' || mode === 'voice') ? 'block' : 'none';
    if (pDraw) pDraw.style.display = (mode === 'draw') ? 'block' : 'none';
    if (pUpload) pUpload.style.display = (mode === 'upload') ? 'block' : 'none';
    if (pVoice) pVoice.style.display = (mode === 'voice') ? 'block' : 'none';
    if (mode === 'draw') redrawSignaturePad();
    scheduleLiveGenerate();
  }

  function updateConditionalOptions() {
    var mode = (el('handwriting-mode-select') || {}).value || 'pendant';
    var stampRow = el('hw-wax-preview-row');
    if (stampRow) stampRow.style.display = (mode === 'stamp') ? 'flex' : 'none';
    var connRow = el('hw-connector-row');
    if (connRow) connRow.style.display = (mode === 'cutout') ? 'flex' : 'none';
    var matVal = (el('handwriting-material-select') || {}).value || 'gold';
    var customRow = el('handwriting-custom-color-row');
    if (customRow) customRow.style.display = (matVal === 'custom') ? 'flex' : 'none';
  }

  async function doExport(fmt) {
    if (!currentMesh) { showMsg('Generate a Handwriting 3D object first!', 'warning'); return; }
    if (typeof window.checkExportPermission === 'function') {
      var allowed = await window.checkExportPermission('polymorph', fmt);
      if (!allowed) return;
    }
    var p = readParams();
    setLoading(true, 'Exporting ' + fmt.toUpperCase() + '...');
    try {
      if (fmt === 'cnc16') {
        if (!lastHeightmapData) throw new Error('No heightmap data available.');
        var rp = window.ModelConverters.exportCNC16BitPNG(lastHeightmapData.heights, lastHeightmapData.width, lastHeightmapData.height, 'Handwriting_3D_' + p.mode);
        window.ModelConverters.triggerDownload(rp.blob, rp.filename);
        showMsg('🪵 16-bit CNC Depthmap PNG exported!', 'success');
        return;
      }
      if (fmt === '3mf') {
        var r3 = await window.ModelConverters.export3MF(currentMesh, 'Handwriting_3D_' + p.mode, { layFlatZUp: p.layFlatZUp });
        window.ModelConverters.triggerDownload(r3.blob, r3.filename);
        showMsg('🌈 Dual-Color Bambu AMS (.3MF) exported!', 'success');
        return;
      }
      if (fmt === 'stl') {
        var rs = await window.ModelConverters.exportSTL(currentMesh, 'Handwriting_3D_' + p.mode, { layFlatZUp: p.layFlatZUp });
        window.ModelConverters.triggerDownload(rs.blob, rs.filename);
        showMsg('🧊 Watertight 3D Print (.STL) exported!', 'success');
        return;
      }
      var res = await window.ModelConverters.exportModel(currentMesh, fmt, 'Handwriting_3D_' + p.mode);
      window.ModelConverters.triggerDownload(res.blob, res.filename);
      showMsg('Exported ' + fmt.toUpperCase() + ' successfully!', 'success');
    } catch (err) {
      console.error(err);
      showMsg('Export error: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function wireSlider(sliderId, valId) {
    var s = el(sliderId), v = el(valId);
    if (!s) return;
    s.addEventListener('input', function () {
      if (v) v.textContent = s.value + (s.dataset.unit || '');
      scheduleLiveGenerate();
    });
  }

  function init() {
    // Source mode switcher pills
    document.querySelectorAll('.hw-source-pill').forEach(function (btn) {
      btn.addEventListener('click', function () { setInputMode(btn.dataset.hwMode || 'text'); });
    });

    // Live Calligraphic Signature Pad drawing events
    var pad = el('handwriting-pad-canvas');
    if (pad) {
      var getNormPos = function (evt) {
        var rect = pad.getBoundingClientRect();
        var cx = evt.touches ? evt.touches[0].clientX : evt.clientX;
        var cy = evt.touches ? evt.touches[0].clientY : evt.clientY;
        return {
          x: Math.max(0.02, Math.min(0.98, (cx - rect.left) / rect.width)),
          y: Math.max(0.02, Math.min(0.98, (cy - rect.top) / rect.height)),
          t: performance.now()
        };
      };
      var down = function (e) {
        e.preventDefault();
        var pt = getNormPos(e);
        activeStroke = { pts: [{ x: pt.x, y: pt.y, w: 1.15, t: pt.t }] };
        padStrokes.push(activeStroke);
        redrawSignaturePad();
      };
      var move = function (e) {
        if (!activeStroke) return;
        e.preventDefault();
        var pt = getNormPos(e);
        var prev = activeStroke.pts[activeStroke.pts.length - 1];
        var dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
        if (dist < 0.004) return;
        var dt = Math.max(4, pt.t - prev.t);
        var speed = dist / dt;
        // Calligraphic speed-sensitive thickness (slower curves = bolder gold stroke!)
        var width = Math.max(0.55, Math.min(1.65, 1.45 - speed * 260));
        activeStroke.pts.push({ x: pt.x, y: pt.y, w: prev.w * 0.55 + width * 0.45, t: pt.t });
        redrawSignaturePad();
      };
      var up = function () {
        if (!activeStroke) return;
        activeStroke = null;
        scheduleLiveGenerate();
      };
      pad.addEventListener('mousedown', down);
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
      pad.addEventListener('touchstart', down, { passive: false });
      pad.addEventListener('touchmove', move, { passive: false });
      pad.addEventListener('touchend', up);
      redrawSignaturePad();
    }

    var undoBtn = el('btn-hw-pad-undo');
    if (undoBtn) undoBtn.addEventListener('click', function () { padStrokes.pop(); redrawSignaturePad(); scheduleLiveGenerate(); });
    var clearBtn = el('btn-hw-pad-clear');
    if (clearBtn) clearBtn.addEventListener('click', function () { padStrokes = []; redrawSignaturePad(); scheduleLiveGenerate(); });

    // Voiceprint Recorder & Audio Upload
    var recBtn = el('btn-hw-record-voice');
    if (recBtn) recBtn.addEventListener('click', recordVoiceprint3Sec);
    var audioIn = el('hw-audio-file-input');
    if (audioIn) {
      audioIn.addEventListener('change', async function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        try {
          var buf = await f.arrayBuffer();
          var actx = new (window.AudioContext || window.webkitAudioContext)();
          var dec = await actx.decodeAudioData(buf);
          voiceWaveBars = decodeAudioBufferToBars(dec, 38);
          actx.close();
          var st = el('hw-voice-status');
          if (st) st.textContent = '✅ Loaded audio: ' + f.name;
          generateHandwriting(false);
        } catch (err) {
          showMsg('Audio decode error: ' + err.message, 'error');
        }
      });
    }

    // Handwriting Photo Upload
    var dz = el('handwriting-dropzone'), fi = el('handwriting-file-input');
    var handleFile = function (file) {
      if (!file || !file.type.match(/^image\//)) return;
      var reader = new FileReader();
      reader.onload = function (evt) {
        var img = new Image();
        img.onload = function () {
          uploadedImg = img;
          var pvC = el('handwriting-preview-container'), pvI = el('handwriting-preview-img');
          if (pvC && pvI) { pvI.src = img.src; pvC.style.display = 'block'; }
          setInputMode('upload');
          generateHandwriting(false);
        };
        img.src = evt.target.result;
      };
      reader.readAsDataURL(file);
    };
    if (dz && fi) {
      dz.addEventListener('click', function () { fi.click(); });
      fi.addEventListener('change', function (e) { if (e.target.files[0]) handleFile(e.target.files[0]); });
      dz.addEventListener('dragover', function (e) { e.preventDefault(); dz.classList.add('drag-active'); });
      dz.addEventListener('dragleave', function () { dz.classList.remove('drag-active'); });
      dz.addEventListener('drop', function (e) {
        e.preventDefault(); dz.classList.remove('drag-active');
        if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
      });
    }
    var clrImg = el('handwriting-preview-clear');
    if (clrImg) {
      clrImg.addEventListener('click', function (e) {
        e.stopPropagation();
        uploadedImg = null;
        if (fi) fi.value = '';
        var pvC = el('handwriting-preview-container');
        if (pvC) pvC.style.display = 'none';
        setInputMode('text');
      });
    }

    // Sliders & Controls (Live debounced preview!)
    wireSlider('handwriting-depth-slider', 'handwriting-depth-val');
    wireSlider('handwriting-base-slider', 'handwriting-base-val');
    wireSlider('handwriting-width-slider', 'handwriting-width-val');
    wireSlider('handwriting-contrast-slider', 'handwriting-contrast-val');
    wireSlider('handwriting-smooth-slider', 'handwriting-smooth-val');
    wireSlider('handwriting-bg-slider', 'handwriting-bg-val');

    var txt = el('handwriting-text-input');
    if (txt) {
      if (!txt.value) txt.value = 'Sophia ♡\n2026';
      txt.addEventListener('input', scheduleLiveGenerate);
    }

    [
      'handwriting-mode-select', 'handwriting-material-select', 'handwriting-font-select',
      'handwriting-bevel-select', 'handwriting-upload-mode', 'handwriting-res-select',
      'handwriting-custom-color'
    ].forEach(function (id) {
      var n = el(id);
      if (n) n.addEventListener('change', function () {
        updateConditionalOptions();
        scheduleLiveGenerate();
      });
    });

    [
      'handwriting-invert-toggle', 'handwriting-engrave-toggle', 'handwriting-patina-toggle',
      'handwriting-dualtone-toggle', 'handwriting-ring-toggle', 'handwriting-border-toggle',
      'handwriting-mirror-toggle', 'handwriting-connector-toggle', 'handwriting-wax-preview-toggle'
    ].forEach(function (id) {
      var n = el(id);
      if (n) n.addEventListener('change', scheduleLiveGenerate);
    });

    var genBtn = el('btn-generate-handwriting');
    if (genBtn) genBtn.addEventListener('click', function () { generateHandwriting(false); });

    var bStl = el('btn-export-handwriting-stl');
    if (bStl) bStl.addEventListener('click', function () { doExport('stl'); });
    var bGlb = el('btn-export-handwriting-glb');
    if (bGlb) bGlb.addEventListener('click', function () { doExport('glb'); });
    var b3mf = el('btn-export-handwriting-3mf');
    if (b3mf) b3mf.addEventListener('click', function () { doExport('3mf'); });
    var bCnc = el('btn-export-handwriting-cnc16');
    if (bCnc) bCnc.addEventListener('click', function () { doExport('cnc16'); });
    var bHtml = el('btn-export-handwriting-html');
    if (bHtml) bHtml.addEventListener('click', function () { doExport('html'); });

    updateConditionalOptions();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.__handwritingEngine = {
    generate: function () { generateHandwriting(false); }
  };
})();
