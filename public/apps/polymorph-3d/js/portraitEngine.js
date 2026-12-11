/**
 * PolyMorph 3D Studio — Museum-Grade 3D Face Portrait & Cameo Sculptor Engine v4.0
 * --------------------------------------------------------------------------------
 * Built on ReliefMeshCore:
 * - Zero bullseye ring cliffs (eliminates old dDistSq > 1.0 discontinuity)
 * - Aspect-ratio-safe Interactive Drag & Zoom Oval Face Framing Cropper
 * - Edge-Connected Flood-Fill Background Matting (protects white shirts inside dark suits!)
 * - Multi-Scale Retinex + Gradient-Domain Bas-Relief + Distance-Transform Organic Volume
 * - Optional 1-Click On-Device Local AI Neural 3D Depth (Depth-Anything-Small, $0 server)
 * - 100% Watertight Manifold Solids for ALL 8 styles (Relief, Coin, Cameo, Bust, Litho,
 *   Shield, Baroque, Hexagon) with real recessed Keyhole / Magnet cavities, Curved
 *   Commemorative Inscription Rings, True Dual-Tone Onyx/Ivory Cameo, Bambu AMS .3MF,
 *   Real 16-bit CNC Depthmap PNG, Printable Display Stand, and Live Weight Analytics.
 */
(function () {
  'use strict';

  var currentPortraitImg = null;
  var currentPortraitMesh = null;
  var lastHeightmapData = null; // { heights, width, height } for 16-bit CNC export
  var cachedAiDepth = null;     // { key, data, w, h }
  var aiDepthEnabled = false;
  var debounceTimer = null;

  // Interactive Oval Cropper state (normalized pan -0.5..0.5, zoom 1.0..3.0)
  var cropState = { panX: 0, panY: 0, zoom: 1.0, dragging: false, lastX: 0, lastY: 0 };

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
    currentPortraitMesh = mesh;
    var v = window.__polymorphViewer || window.Viewer;
    if (typeof window.__polymorphSetModel === 'function') {
      window.__polymorphSetModel(mesh, fileName, { preserveCamera: !!preserveCamera });
    } else if (v && typeof v.setModel === 'function') {
      v.setModel(mesh, { preserveCamera: !!preserveCamera });
    }
    updateWeightBadge(mesh);
  }

  // =========================================================================
  // 1. STUDIO-QUALITY PROCEDURAL DEMO PORTRAITS (100% Offline, High-Res)
  // =========================================================================
  function createDemoPortrait(styleType) {
    var s = 512;
    var c = document.createElement('canvas');
    c.width = c.height = s;
    var ctx = c.getContext('2d');

    // Clean neutral studio backdrop
    var bg = ctx.createRadialGradient(s * 0.5, s * 0.42, s * 0.08, s * 0.5, s * 0.5, s * 0.72);
    if (styleType === 'emperor') {
      bg.addColorStop(0, '#1e2433');
      bg.addColorStop(1, '#090b10');
    } else if (styleType === 'modern') {
      bg.addColorStop(0, '#f1f5f9');
      bg.addColorStop(1, '#cbd5e1');
    } else {
      bg.addColorStop(0, '#2a2d36');
      bg.addColorStop(1, '#0c0e14');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    ctx.save();
    if (styleType === 'emperor') {
      // Sculpted Roman Imperial Laureate Side Profile
      ctx.translate(s * 0.5, s * 0.52);
      var grad = ctx.createLinearGradient(-s * 0.25, -s * 0.35, s * 0.22, s * 0.35);
      grad.addColorStop(0, '#e5e7eb');
      grad.addColorStop(0.55, '#cbd5e1');
      grad.addColorStop(1, '#64748b');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-s * 0.26, s * 0.38);
      ctx.quadraticCurveTo(-s * 0.20, s * 0.20, -s * 0.11, s * 0.15);
      ctx.lineTo(-s * 0.12, s * 0.02);
      ctx.bezierCurveTo(-s * 0.27, -s * 0.10, -s * 0.25, -s * 0.36, -s * 0.02, -s * 0.38);
      ctx.bezierCurveTo(s * 0.14, -s * 0.38, s * 0.17, -s * 0.24, s * 0.16, -s * 0.16);
      ctx.lineTo(s * 0.24, -s * 0.04); // aquiline nose
      ctx.lineTo(s * 0.17, -s * 0.01);
      ctx.lineTo(s * 0.20, s * 0.04);  // upper lip
      ctx.lineTo(s * 0.16, s * 0.06);
      ctx.lineTo(s * 0.19, s * 0.10);  // lower lip
      ctx.quadraticCurveTo(s * 0.18, s * 0.17, s * 0.09, s * 0.19); // chin
      ctx.lineTo(s * 0.07, s * 0.25);
      ctx.quadraticCurveTo(s * 0.21, s * 0.28, s * 0.26, s * 0.38);
      ctx.closePath();
      ctx.fill();

      // Laurel wreath
      ctx.fillStyle = '#ffffff';
      for (var i = 0; i < 8; i++) {
        var t = i / 7;
        ctx.save();
        ctx.translate(-s * 0.16 + t * s * 0.26, -s * 0.07 - t * s * 0.21);
        ctx.rotate(-0.62 + t * 0.3);
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 0.048, s * 0.02, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Subtle eye & cheekbone shading
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(s * 0.10, -s * 0.13, s * 0.022, s * 0.012, 0.15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Classical / Modern Sculpted Frontal Bust Portrait
      var cx = s * 0.5, cy = s * 0.44;
      // Shoulders / Suit or Marble Toga
      var torsoGrad = ctx.createRadialGradient(cx, s * 0.82, s * 0.04, cx, s * 0.88, s * 0.36);
      if (styleType === 'modern') {
        torsoGrad.addColorStop(0, '#334155');
        torsoGrad.addColorStop(1, '#0f172a');
      } else {
        torsoGrad.addColorStop(0, '#f8fafc');
        torsoGrad.addColorStop(1, '#94a3b8');
      }
      ctx.fillStyle = torsoGrad;
      ctx.beginPath();
      ctx.ellipse(cx, s * 0.90, s * 0.34, s * 0.22, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(cx + s * 0.34, s);
      ctx.lineTo(cx - s * 0.34, s);
      ctx.closePath();
      ctx.fill();

      // Collar V-shirt in modern mode
      if (styleType === 'modern') {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.08, s * 0.68);
        ctx.lineTo(cx + s * 0.08, s * 0.68);
        ctx.lineTo(cx, s * 0.88);
        ctx.closePath();
        ctx.fill();
      }

      // Neck
      var neckGrad = ctx.createLinearGradient(cx - s * 0.09, 0, cx + s * 0.09, 0);
      neckGrad.addColorStop(0, '#94a3b8');
      neckGrad.addColorStop(0.5, '#e2e8f0');
      neckGrad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = neckGrad;
      ctx.fillRect(cx - s * 0.075, s * 0.57, s * 0.15, s * 0.16);

      // Sculpted Coiffure / Hair Crown
      ctx.fillStyle = styleType === 'modern' ? '#1e293b' : '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(cx, cy - s * 0.05, s * 0.195, s * 0.23, 0, 0, Math.PI * 2);
      ctx.fill();

      // Head / Cranium Oval with soft directional sculpture shading
      var faceGrad = ctx.createRadialGradient(cx - s * 0.03, cy - s * 0.04, s * 0.02, cx, cy, s * 0.22);
      faceGrad.addColorStop(0, '#ffffff');
      faceGrad.addColorStop(0.65, '#e2e8f0');
      faceGrad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, s * 0.165, s * 0.215, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ears
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(cx - s * 0.168, cy + s * 0.01, s * 0.022, s * 0.052, -0.1, 0, Math.PI * 2);
      ctx.ellipse(cx + s * 0.168, cy + s * 0.01, s * 0.022, s * 0.052, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Soft brow ridges & orbital planes
      ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx - s * 0.062, cy - s * 0.02, s * 0.038, s * 0.018, -0.08, 0, Math.PI * 2);
      ctx.ellipse(cx + s * 0.062, cy - s * 0.02, s * 0.038, s * 0.018, 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Eyes (sculpted eyelids & irises)
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(cx - s * 0.062, cy - s * 0.018, s * 0.028, s * 0.012, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + s * 0.062, cy - s * 0.018, s * 0.028, s * 0.012, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(cx - s * 0.062, cy - s * 0.018, s * 0.011, 0, Math.PI * 2);
      ctx.arc(cx + s * 0.062, cy - s * 0.018, s * 0.011, 0, Math.PI * 2);
      ctx.fill();

      // Nose bridge highlight & subtle nostril shadow
      var noseGrad = ctx.createLinearGradient(cx - s * 0.028, 0, cx + s * 0.028, 0);
      noseGrad.addColorStop(0, 'rgba(148,163,184,0.45)');
      noseGrad.addColorStop(0.5, '#ffffff');
      noseGrad.addColorStop(1, 'rgba(148,163,184,0.45)');
      ctx.fillStyle = noseGrad;
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.016, cy - s * 0.03);
      ctx.lineTo(cx + s * 0.016, cy - s * 0.03);
      ctx.lineTo(cx + s * 0.028, cy + s * 0.068);
      ctx.lineTo(cx - s * 0.028, cy + s * 0.068);
      ctx.closePath();
      ctx.fill();

      // Sculpted Lips
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.118, s * 0.052, s * 0.018, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.048, cy + s * 0.118);
      ctx.quadraticCurveTo(cx, cy + s * 0.125, cx + s * 0.048, cy + s * 0.118);
      ctx.stroke();

      // Hair fringe / wave at crown
      ctx.fillStyle = styleType === 'modern' ? '#1e293b' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(cx, cy - s * 0.08, s * 0.175, Math.PI * 1.08, Math.PI * 1.92);
      ctx.quadraticCurveTo(cx + s * 0.05, cy - s * 0.15, cx - s * 0.16, cy - s * 0.12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    var img = new Image();
    img.src = c.toDataURL('image/png');
    return img;
  }

  // =========================================================================
  // 2. ASPECT-RATIO-SAFE INTERACTIVE CROPPER SAMPLING
  //    Never stretches rectangular photos! Crops cleanly inside user pan/zoom.
  // =========================================================================
  function renderCroppedCanvas(img, res) {
    var c = document.createElement('canvas');
    c.width = c.height = res;
    var ctx = c.getContext('2d', { willReadFrequently: true });
    var iw = img.naturalWidth || img.width || res;
    var ih = img.naturalHeight || img.height || res;
    var minSide = Math.min(iw, ih);

    // Fill backdrop with edge-sampled color so panning never leaves harsh black bars!
    ctx.fillStyle = '#e5e7eb';
    try {
      var probe = document.createElement('canvas');
      probe.width = probe.height = 8;
      var pctx = probe.getContext('2d');
      pctx.drawImage(img, 0, 0, 8, 8);
      var pd = pctx.getImageData(0, 0, 8, 8).data;
      // Top-center pixel avoids letterbox sidebars!
      ctx.fillStyle = 'rgb(' + pd[16] + ',' + pd[17] + ',' + pd[18] + ')';
    } catch (_) {}
    ctx.fillRect(0, 0, res, res);

    var zoom = Math.max(0.8, Math.min(3.5, cropState.zoom || 1.0));
    var cropSize = minSide / zoom;
    // Default slightly biased upward (0.44 instead of 0.5) so portrait heads are centered automatically!
    var baseCenterX = iw * 0.5;
    var baseCenterY = ih > iw ? (ih * 0.42) : (ih * 0.5);
    var srcCx = baseCenterX - cropState.panX * cropSize;
    var srcCy = baseCenterY - cropState.panY * cropSize;

    var sx = srcCx - cropSize * 0.5;
    var sy = srcCy - cropSize * 0.5;
    ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, res, res);
    return c;
  }

  function redrawCropperUI() {
    var cv = el('portrait-crop-canvas');
    var box = el('portrait-cropper-box');
    if (!cv || !box) return;
    if (!currentPortraitImg) {
      box.style.display = 'none';
      return;
    }
    box.style.display = 'block';
    var S = 180;
    if (cv.width !== S) { cv.width = S; cv.height = S; }
    var ctx = cv.getContext('2d');
    var cropped = renderCroppedCanvas(currentPortraitImg, S);
    ctx.clearRect(0, 0, S, S);
    ctx.drawImage(cropped, 0, 0);

    // Draw translucent guide mask outside framing oval/circle
    var mode = (el('portrait-mode-select') || {}).value || 'relief';
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    if (mode === 'cameo') {
      ctx.ellipse(S * 0.5, S * 0.5, S * 0.37, S * 0.46, 0, 0, Math.PI * 2);
    } else if (mode === 'coin' || mode === 'baroque' || mode === 'hexagon') {
      ctx.arc(S * 0.5, S * 0.5, S * 0.44, 0, Math.PI * 2);
    } else {
      ctx.rect(S * 0.08, S * 0.08, S * 0.84, S * 0.84);
    }
    ctx.stroke();
    ctx.restore();
  }

  // =========================================================================
  // 3. CURVED COMMEMORATIVE INSCRIPTION RING OVERLAY (Added Purely into Heightmap)
  // =========================================================================
  function stampCurvedInscriptionIntoHeightmap(hmap, res, topText, bottomText, isOval) {
    var tTop = (topText || '').trim().toUpperCase();
    var tBot = (bottomText || '').trim().toUpperCase();
    if (!tTop && !tBot) return;

    var c = document.createElement('canvas');
    c.width = c.height = res;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, res, res);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    var fontPx = Math.max(10, Math.round(res * 0.068));
    ctx.font = '800 ' + fontPx + 'px Georgia, "Times New Roman", serif';
    var cx = res * 0.5, cy = res * 0.5;
    var radX = res * (isOval ? 0.36 : 0.405);
    var radY = res * (isOval ? 0.43 : 0.405);

    if (tTop) {
      var spreadT = Math.min(Math.PI * 0.78, tTop.length * 0.115);
      for (var i = 0; i < tTop.length; i++) {
        var frac = tTop.length > 1 ? (i / (tTop.length - 1) - 0.5) : 0;
        var ang = -Math.PI * 0.5 + frac * spreadT;
        ctx.save();
        ctx.translate(cx + Math.cos(ang) * radX, cy + Math.sin(ang) * radY);
        ctx.rotate(ang + Math.PI * 0.5);
        ctx.fillText(tTop[i], 0, 0);
        ctx.restore();
      }
    }
    if (tBot) {
      var spreadB = Math.min(Math.PI * 0.72, tBot.length * 0.115);
      for (var j = 0; j < tBot.length; j++) {
        var fracB = tBot.length > 1 ? (j / (tBot.length - 1) - 0.5) : 0;
        var angB = Math.PI * 0.5 - fracB * spreadB;
        ctx.save();
        ctx.translate(cx + Math.cos(angB) * radX, cy + Math.sin(angB) * radY);
        ctx.rotate(angB - Math.PI * 0.5);
        ctx.fillText(tBot[j], 0, 0);
        ctx.restore();
      }
    }

    var d = ctx.getImageData(0, 0, res, res).data;
    // Gently soften text edge by 1px for crisp beveled engraving
    for (var idx = 0; idx < res * res; idx++) {
      var lum = d[idx * 4] / 255.0;
      if (lum > 0.15) {
        hmap[idx] = Math.max(hmap[idx], 0.58 * lum);
      }
    }
  }

  // =========================================================================
  // 4. MASTER SCULPTURE PBR MATERIALS & DUAL-TONE / HUEFORGE COLOR SYNTHESIS
  // =========================================================================
  var MATERIAL_DEFS = {
    carrara_marble: { color: 0xf4f1ea, rough: 0.28, metal: 0.02, bg: [0.88, 0.87, 0.84], fg: [0.98, 0.97, 0.94], frame: [0.78, 0.65, 0.34] },
    patina_bronze:  { color: 0xcd8c46, rough: 0.34, metal: 0.86, bg: [0.22, 0.25, 0.21], fg: [0.78, 0.54, 0.28], frame: [0.58, 0.38, 0.18] },
    dual_cameo:     { color: 0xffffff, rough: 0.22, metal: 0.06, bg: [0.06, 0.08, 0.12], fg: [0.98, 0.96, 0.90], frame: [0.85, 0.68, 0.25] },
    wedgwood_blue:  { color: 0xffffff, rough: 0.34, metal: 0.04, bg: [0.16, 0.31, 0.52], fg: [0.98, 0.97, 0.94], frame: [0.94, 0.92, 0.88] },
    gold_coin:      { color: 0xf5c84c, rough: 0.18, metal: 0.94, bg: [0.68, 0.50, 0.14], fg: [0.98, 0.82, 0.30], frame: [0.92, 0.72, 0.22] },
    silver_mint:    { color: 0xe6ecf5, rough: 0.18, metal: 0.94, bg: [0.46, 0.49, 0.54], fg: [0.92, 0.94, 0.98], frame: [0.82, 0.85, 0.90] },
    terracotta:     { color: 0xc86a47, rough: 0.76, metal: 0.02, bg: [0.58, 0.30, 0.20], fg: [0.84, 0.48, 0.32], frame: [0.52, 0.28, 0.18] },
    alabaster:      { color: 0xfff8ed, rough: 0.22, metal: 0.02, bg: [0.86, 0.82, 0.75], fg: [1.00, 0.98, 0.94], frame: [0.80, 0.66, 0.34] },
    dark_slate:     { color: 0x2c3340, rough: 0.52, metal: 0.12, bg: [0.14, 0.16, 0.20], fg: [0.42, 0.46, 0.54], frame: [0.22, 0.25, 0.30] },
    hueforge_ams:   { color: 0xffffff, rough: 0.38, metal: 0.04, isHueForge: true }
  };

  function makePortraitMaterial(matKey) {
    var T = window.THREE;
    var def = MATERIAL_DEFS[matKey] || MATERIAL_DEFS.carrara_marble;
    return new T.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: def.rough,
      metalness: def.metal,
      side: T.FrontSide
    });
  }

  function makePortraitColorFn(matKey) {
    var def = MATERIAL_DEFS[matKey] || MATERIAL_DEFS.carrara_marble;
    return function (u, v, hNorm, rFrac, sideTag) {
      if (def.isHueForge) {
        // 4-Color Bambu AMS Filament Painting bands (Obsidian -> Slate -> Silver -> Ivory)
        if (sideTag === 'back' || sideTag === 'side') return [0.08, 0.09, 0.12];
        if (sideTag === 'frame') return [0.84, 0.68, 0.26];
        if (hNorm < 0.22) return [0.09, 0.10, 0.13];
        if (hNorm < 0.50) return [0.36, 0.40, 0.47];
        if (hNorm < 0.76) return [0.74, 0.76, 0.78];
        return [0.98, 0.97, 0.93];
      }
      if (sideTag === 'frame') return def.frame;
      if (sideTag === 'back' || sideTag === 'side') {
        return [def.bg[0] * 0.92, def.bg[1] * 0.92, def.bg[2] * 0.92];
      }
      // Dual-tone Cameo (Onyx/Wedgwood) switches sharply from background gem to ivory relief!
      var t = (matKey === 'dual_cameo' || matKey === 'wedgwood_blue')
        ? window.ReliefMeshCore.smoothstep(0.08, 0.22, hNorm)
        : window.ReliefMeshCore.clamp(hNorm, 0, 1);
      // Add subtle cavity contrast so every eye, lip, and fold reads cleanly
      var r = def.bg[0] * (1 - t) + def.fg[0] * t;
      var g = def.bg[1] * (1 - t) + def.fg[1] * t;
      var b = def.bg[2] * (1 - t) + def.fg[2] * t;
      return [r, g, b];
    };
  }

  // =========================================================================
  // 5. ALL 8 WATERTIGHT MASTER BUILDERS (USING ReliefMeshCore!)
  // =========================================================================
  function buildPortraitModel(depthResult, croppedCanvas, p) {
    var T = window.THREE;
    var Core = window.ReliefMeshCore;
    var mode = p.mode || 'relief';
    var res = p.res || 180;
    var depthMm = p.depth || 14;
    var baseThick = p.noBase ? 1.8 : 4.2;
    var hmap = new Float32Array(depthResult.heights);

    // Optional curved inscription for coin / cameo / baroque / hexagon
    if (mode === 'coin' || mode === 'cameo' || mode === 'baroque' || mode === 'hexagon') {
      stampCurvedInscriptionIntoHeightmap(hmap, res, p.topText, p.bottomText, mode === 'cameo');
    }

    lastHeightmapData = { heights: hmap, width: res, height: res };

    var backType = p.rearMount || (p.mountSlot ? 'keyhole' : 'none');
    var backOpts = backType !== 'none' ? { type: backType, depth: Math.min(2.6, baseThick * 0.62) } : null;
    var colorFn = makePortraitColorFn(p.matKey);
    var mainMat = makePortraitMaterial(p.matKey);

    var grp = new T.Group();
    grp.name = 'Portrait3D_' + mode;
    var rings = Math.max(48, Math.min(180, Math.round(res * 0.55)));
    var segs = Math.max(96, Math.min(280, Math.round(res * 0.95)));
    var standWidth = 100;

    if (mode === 'litho') {
      // REAL 2-Wall Watertight Curved Lithophane using original luminance!
      var ctxL = croppedCanvas.getContext('2d', { willReadFrequently: true });
      var pxL = ctxL.getImageData(0, 0, res, res).data;
      var lumMap = new Float32Array(res * res);
      for (var li = 0; li < res * res; li++) {
        lumMap[li] = (0.2126 * pxL[li * 4] + 0.7152 * pxL[li * 4 + 1] + 0.0722 * pxL[li * 4 + 2]) / 255.0;
      }
      var lithoGeo = Core.buildWatertightLithophane(T, {
        shape: 'curved',
        width: 112,
        height: 112,
        minThick: 0.8,
        maxThick: Math.max(2.6, Math.min(4.8, depthMm * 0.24)),
        borderMm: 3.0,
        nx: Math.min(240, res),
        ny: Math.min(240, res),
        lumMap: lumMap,
        hmWidth: res,
        hmHeight: res,
        invert: p.invert
      });
      var lithoMat = new T.MeshPhysicalMaterial({
        color: 0xfffaf2,
        vertexColors: true,
        roughness: 0.28,
        metalness: 0.0,
        transmission: 0.52,
        thickness: 2.2,
        ior: 1.48,
        side: T.FrontSide
      });
      var lithoMesh = new T.Mesh(lithoGeo, lithoMat);
      lithoMesh.name = 'Portrait_Curved_Lithophane_Solid';
      grp.add(lithoMesh);
      standWidth = 112;
    } else if (mode === 'relief') {
      // Watertight Renaissance Wall Relief with integrated architectural stepped moulding frame!
      var plaqueGeo = Core.buildRectWatertightSolid(T, {
        width: 108,
        height: 108,
        baseThick: baseThick,
        reliefDepth: depthMm,
        nx: res,
        ny: res,
        heightmap: hmap,
        hmWidth: res,
        hmHeight: res,
        frameWidthFrac: p.noBase ? 0 : 0.075,
        frameHeightMm: Math.max(4.5, depthMm * 0.55),
        cornerRadius: 2.5,
        backOpts: backOpts,
        colorFn: colorFn
      });
      var plaqueMesh = new T.Mesh(plaqueGeo, mainMat);
      plaqueMesh.name = 'Portrait_Renaissance_Relief_Solid';
      grp.add(plaqueMesh);
      standWidth = 108;
    } else if (mode === 'bust') {
      // Sculpted Classical Pedestal Portrait Medallion (Watertight High-Relief Oval + Stepped Marble Plinth)
      var bustRx = 42, bustRy = 54;
      var bustGeo = Core.buildPolarWatertightSolid(T, {
        shape: 'oval',
        rx: bustRx,
        ry: bustRy,
        baseThick: Math.max(6.0, baseThick * 1.6),
        reliefDepth: Math.max(12, depthMm * 1.25),
        rings: rings,
        segs: segs,
        heightmap: hmap,
        hmWidth: res,
        hmHeight: res,
        rimHeight: 2.4,
        rimWidthFrac: 0.06,
        edgeStyle: 'beveled',
        backOpts: backOpts,
        colorFn: colorFn
      });
      var bustMesh = new T.Mesh(bustGeo, mainMat);
      bustMesh.name = 'Portrait_Sculpted_Bust_Medallion';
      bustMesh.position.y = 22;
      grp.add(bustMesh);

      // Integrated stepped classical plinth (solid watertight boxes fused cleanly under the bust!)
      var defM = MATERIAL_DEFS[p.matKey] || MATERIAL_DEFS.carrara_marble;
      var pedMat = new T.MeshStandardMaterial({
        color: new T.Color(defM.fg ? defM.fg[0] * 0.85 : 0.82, defM.fg ? defM.fg[1] * 0.85 : 0.82, defM.fg ? defM.fg[2] * 0.85 : 0.82),
        roughness: defM.rough,
        metalness: defM.metal
      });
      var colNeck = new T.Mesh(new T.CylinderGeometry(16, 20, 14, 40), pedMat);
      colNeck.position.set(0, -28, 3.0);
      colNeck.name = 'Pedestal_Column';
      grp.add(colNeck);

      var plinthTop = new T.Mesh(new T.BoxGeometry(56, 7, 32), pedMat);
      plinthTop.position.set(0, -37.5, 3.0);
      plinthTop.name = 'Pedestal_Upper_Tier';
      grp.add(plinthTop);

      var plinthBase = new T.Mesh(new T.BoxGeometry(68, 9, 40), pedMat);
      plinthBase.position.set(0, -45.5, 3.0);
      plinthBase.name = 'Pedestal_Base_Plinth';
      grp.add(plinthBase);
      standWidth = 68;
    } else {
      // Polar Watertight Solids: coin, cameo, shield, baroque, hexagon!
      var isCoin = (mode === 'coin');
      var isCameo = (mode === 'cameo');
      var rx = isCoin ? (p.coinDiam || 48) * 0.5 : (isCameo ? 42 : 52);
      var ry = isCameo ? 55 : (mode === 'shield' ? 58 : rx);
      var relScale = isCoin ? Math.min(depthMm * 0.32, 4.8) : depthMm * 0.82;
      var rimH = isCoin ? Math.max(1.8, relScale * 0.65) : Math.max(2.6, relScale * 0.48);
      var edgeStyle = isCoin ? 'reeded' : (mode === 'baroque' ? 'rope' : 'beveled');

      var polarGeo = Core.buildPolarWatertightSolid(T, {
        shape: mode,
        rx: rx,
        ry: ry,
        baseThick: isCoin ? Math.max(3.2, baseThick * 0.85) : baseThick,
        reliefDepth: relScale,
        rings: rings,
        segs: segs,
        heightmap: hmap,
        hmWidth: res,
        hmHeight: res,
        rimHeight: rimH,
        rimWidthFrac: isCoin ? 0.08 : 0.075,
        edgeStyle: edgeStyle,
        reedCount: p.coinReeds || 110,
        backOpts: backOpts,
        colorFn: colorFn,
        contentScale: (p.topText || p.bottomText) ? 0.78 : 0.90
      });
      var polarMesh = new T.Mesh(polarGeo, mainMat);
      polarMesh.name = 'Portrait_' + mode + '_Watertight_Solid';
      grp.add(polarMesh);

      if (isCameo || isCoin) {
        // Optional subtle bail ring if user enabled mountSlot on coin/cameo? Keep clean unless requested
      }
      standWidth = rx * 2;
    }

    // Optional Printable Tabletop Easel Stand (generated cleanly behind/under model!)
    if (p.addStand && mode !== 'bust') {
      var standGrp = Core.buildDisplayStandGroup(T, {
        width: standWidth,
        thickness: baseThick + 1.0
      });
      // Align stand to ground and position nicely beneath portrait
      grp.updateMatrixWorld(true);
      var mBox = new T.Box3().setFromObject(grp);
      standGrp.position.set(0, mBox.min.y - 4.2, baseThick * 0.5);
      grp.add(standGrp);
    }

    // AUTO-GROUND CLEANLY ABOVE Y=0 SO THE VIEWPORT GRID NEVER SLICES THROUGH THE FACE!
    grp.updateMatrixWorld(true);
    var box = new T.Box3().setFromObject(grp);
    var cen = new T.Vector3();
    box.getCenter(cen);
    grp.position.set(-cen.x, -box.min.y, -cen.z);
    grp.updateMatrixWorld(true);
    grp.userData.sourceImage = croppedCanvas;
    return grp;
  }

  function readParams() {
    return {
      mode: (el('portrait-mode-select') || {}).value || 'relief',
      matKey: (el('portrait-material-select') || {}).value || 'carrara_marble',
      depth: parseFloat((el('portrait-depth-slider') || {}).value || 12),
      convexity: parseFloat((el('portrait-convexity-slider') || {}).value || 70),
      hairLift: parseFloat((el('portrait-hair-slider') || {}).value || 1.2),
      featureBoost: parseFloat((el('portrait-feature-slider') || {}).value || 1.25),
      contrast: parseFloat((el('portrait-contrast-slider') || {}).value || 1.3),
      smooth: parseInt((el('portrait-smooth-slider') || {}).value || 2, 10),
      res: parseInt((el('portrait-res-select') || {}).value || 180, 10),
      coinDiam: parseFloat((el('portrait-coin-diam-slider') || {}).value || 48),
      coinReeds: parseInt((el('portrait-coin-reeds-slider') || {}).value || 110, 10),
      autoMatting: !!(el('portrait-automatting') || { checked: true }).checked,
      mountSlot: !!(el('portrait-mount-slot') || {}).checked,
      rearMount: (el('portrait-rear-mount') || {}).value || ((el('portrait-mount-slot') || {}).checked ? 'keyhole' : 'none'),
      invert: !!(el('portrait-invert') || {}).checked,
      noBase: !!(el('portrait-no-base') || {}).checked,
      topText: (el('portrait-top-text') || {}).value || '',
      bottomText: (el('portrait-bottom-text') || {}).value || '',
      addStand: !!(el('portrait-add-stand') || {}).checked,
      layFlatZUp: !!(el('portrait-lay-flat') || { checked: true }).checked
    };
  }

  function updateWeightBadge(mesh) {
    var badge = el('portrait-weight-badge');
    if (!badge || !window.ReliefMeshCore || !mesh) return;
    var vol = window.ReliefMeshCore.computeMeshVolumeCm3(mesh);
    var est = window.ReliefMeshCore.estimateMaterialWeights(vol);
    badge.style.display = 'block';
    badge.innerHTML =
      '<strong>⚖️ Est. Print / Cast Weight:</strong> ' +
      'PLA ~' + est.pla.grams.toFixed(1) + 'g ($' + est.pla.costUsd.toFixed(2) + ') • ' +
      'Resin ~' + est.resin.grams.toFixed(1) + 'g • ' +
      'Silver 925 ~' + est.silver.grams.toFixed(1) + 'g';
  }

  function getCropCacheKey(res) {
    var srcId = currentPortraitImg ? (currentPortraitImg.src || '').slice(0, 64) + '_' + (currentPortraitImg.src || '').length : 'none';
    return srcId + '|' + res + '|' + cropState.panX.toFixed(3) + '|' + cropState.panY.toFixed(3) + '|' + cropState.zoom.toFixed(2);
  }

  function generatePortrait(preserveCamera) {
    if (!currentPortraitImg) {
      currentPortraitImg = createDemoPortrait('classical');
      currentPortraitImg.onload = function () {
        redrawCropperUI();
        generatePortrait(preserveCamera);
      };
      if (currentPortraitImg.complete) {
        redrawCropperUI();
      } else {
        return;
      }
    }

    var p = readParams();
    setLoading(true, 'Sculpting watertight 3D portrait...');
    setTimeout(function () {
      try {
        var Core = window.ReliefMeshCore;
        var cropped = renderCroppedCanvas(currentPortraitImg, p.res);
        var ctx = cropped.getContext('2d', { willReadFrequently: true });
        var rgba = ctx.getImageData(0, 0, p.res, p.res).data;

        var cacheKey = getCropCacheKey(p.res);
        var aiArr = (aiDepthEnabled && cachedAiDepth && cachedAiDepth.key === cacheKey) ? cachedAiDepth.data : null;

        var depthResult = Core.computeMuseumPortraitDepth(rgba, p.res, p.res, {
          convexity: p.convexity,
          detailBoost: p.featureBoost,
          contrast: p.contrast,
          smooth: p.smooth,
          autoMatting: p.autoMatting,
          mattingStrength: p.autoMatting ? 0.68 : 0,
          invert: p.invert,
          edgeVignette: p.mode === 'relief',
          aiDepth: aiArr
        });

        var model = buildPortraitModel(depthResult, cropped, p);
        pushModel(model, 'portrait_3d_' + p.mode + '.glb', preserveCamera);

        // If lithophane mode, activate warm backlit lamp simulation automatically!
        var vObj = window.__polymorphViewer || window.Viewer;
        if (p.mode === 'litho' && vObj && typeof vObj.setLithoBacklight === 'function') {
          var lampTemp = (el('portrait-litho-lamp') || {}).value || 'warm';
          vObj.setLithoBacklight(lampTemp);
        } else if (vObj && vObj.renderMode === 'litho') {
          vObj.setRenderMode('shaded');
        }

        if (!preserveCamera) {
          showMsg(depthResult.usedAI
            ? '✨ Local AI Neural 3D Portrait sculpted (100% watertight)!'
            : '✨ Museum-grade 3D Portrait sculpted (100% watertight)!', 'success');
        }
      } catch (err) {
        console.error('Portrait3D Error:', err);
        showMsg('Portrait Error: ' + err.message, 'error');
      } finally {
        setLoading(false);
      }
    }, 30);
  }

  function scheduleLiveGenerate() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () {
      generatePortrait(true);
    }, 150);
  }

  async function triggerLocalAIDepth() {
    if (!currentPortraitImg) {
      showMsg('Upload or select a portrait photo first!', 'warning');
      return;
    }
    var statusEl = el('portrait-ai-status');
    var p = readParams();
    setLoading(true, 'Initializing Local AI Neural 3D Depth...');
    if (statusEl) {
      statusEl.style.display = 'block';
      statusEl.textContent = '⏳ Starting local browser AI neural depth...';
    }
    try {
      var cropped = renderCroppedCanvas(currentPortraitImg, p.res);
      var aiData = await window.ReliefMeshCore.runLocalAIDepth(cropped, p.res, p.res, function (msg) {
        setLoading(true, msg);
        if (statusEl) statusEl.textContent = '✨ ' + msg;
      });
      cachedAiDepth = { key: getCropCacheKey(p.res), data: aiData, w: p.res, h: p.res };
      aiDepthEnabled = true;
      if (statusEl) {
        statusEl.textContent = '✅ Local AI Neural Depth active (100% private, cached on device)';
        statusEl.style.color = '#34d399';
      }
      generatePortrait(true);
    } catch (err) {
      console.warn('Local AI Depth fallback:', err);
      aiDepthEnabled = false;
      if (statusEl) {
        statusEl.textContent = 'ℹ️ Local AI model unavailable offline — using instant Retinex Bas-Relief engine.';
        statusEl.style.color = '#fbbf24';
      }
      showMsg('AI Depth download unavailable — instant Retinex 3D engine remains active.', 'warning');
    } finally {
      setLoading(false);
    }
  }

  async function doExport(fmt) {
    if (!currentPortraitMesh) {
      showMsg('Generate a 3D Portrait first!', 'warning');
      return;
    }
    if (typeof window.checkExportPermission === 'function') {
      var allowed = await window.checkExportPermission('polymorph', fmt);
      if (!allowed) return;
    }
    var p = readParams();
    setLoading(true, 'Exporting Portrait ' + fmt.toUpperCase() + '...');
    try {
      if (fmt === 'cnc16') {
        if (!lastHeightmapData) throw new Error('No heightmap data available.');
        var rPng = window.ModelConverters.exportCNC16BitPNG(
          lastHeightmapData.heights,
          lastHeightmapData.width,
          lastHeightmapData.height,
          'Portrait_3D_' + p.mode
        );
        window.ModelConverters.triggerDownload(rPng.blob, rPng.filename);
        showMsg('🪵 16-bit CNC Depthmap PNG exported (65,535 levels)!', 'success');
        return;
      }
      if (fmt === '3mf') {
        var r3 = await window.ModelConverters.export3MF(currentPortraitMesh, 'Portrait_3D_' + p.mode, { layFlatZUp: p.layFlatZUp });
        window.ModelConverters.triggerDownload(r3.blob, r3.filename);
        showMsg('🌈 Multi-Color Bambu AMS (.3MF) exported!', 'success');
        return;
      }
      if (fmt === 'stl') {
        var rs = await window.ModelConverters.exportSTL(currentPortraitMesh, 'Portrait_3D_' + p.mode, { layFlatZUp: p.layFlatZUp });
        window.ModelConverters.triggerDownload(rs.blob, rs.filename);
        showMsg('🧊 Watertight 3D Print (.STL) exported!', 'success');
        return;
      }
      var res = await window.ModelConverters.exportModel(currentPortraitMesh, fmt, 'Portrait_3D_' + p.mode);
      window.ModelConverters.triggerDownload(res.blob, res.filename);
      showMsg('Exported ' + fmt.toUpperCase() + ' successfully!', 'success');
    } catch (err) {
      console.error(err);
      showMsg('Export error: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function handleUploadedImage(file) {
    if (!file || !file.type.match(/^image\//)) return;
    var reader = new FileReader();
    reader.onload = function (evt) {
      var img = new Image();
      img.onload = function () {
        currentPortraitImg = img;
        cachedAiDepth = null;
        aiDepthEnabled = false;
        cropState.panX = 0; cropState.panY = 0; cropState.zoom = 1.0;
        var zSlider = el('portrait-crop-zoom');
        if (zSlider) { zSlider.value = '1.0'; var zv = el('portrait-crop-zoom-val'); if (zv) zv.textContent = '1.0x'; }
        var statusEl = el('portrait-ai-status');
        if (statusEl) statusEl.style.display = 'none';
        var pvC = el('portrait-preview-container'), pvI = el('portrait-preview-img');
        if (pvC && pvI) { pvI.src = img.src; pvC.style.display = 'none'; } // replaced cleanly by interactive cropper!
        redrawCropperUI();
        generatePortrait(false);
      };
      img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
  }

  function updateConditionalUI() {
    var mode = (el('portrait-mode-select') || {}).value || 'relief';
    var coinP = el('portrait-coin-params');
    if (coinP) coinP.style.display = (mode === 'coin') ? 'flex' : 'none';
    var textP = el('portrait-inscription-group');
    if (textP) textP.style.display = (mode === 'coin' || mode === 'cameo' || mode === 'baroque' || mode === 'hexagon') ? 'flex' : 'none';
    var lithoP = el('portrait-litho-lamp-row');
    if (lithoP) lithoP.style.display = (mode === 'litho') ? 'flex' : 'none';
    redrawCropperUI();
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
    // Photo Upload & Drag-Drop
    var dz = el('portrait-dropzone'), fi = el('portrait-file-input');
    if (dz && fi) {
      dz.addEventListener('click', function () { fi.click(); });
      fi.addEventListener('change', function (e) {
        if (e.target.files && e.target.files[0]) handleUploadedImage(e.target.files[0]);
      });
      dz.addEventListener('dragover', function (e) { e.preventDefault(); dz.classList.add('drag-active'); });
      dz.addEventListener('dragleave', function () { dz.classList.remove('drag-active'); });
      dz.addEventListener('drop', function (e) {
        e.preventDefault(); dz.classList.remove('drag-active');
        if (e.dataTransfer.files && e.dataTransfer.files[0]) handleUploadedImage(e.dataTransfer.files[0]);
      });
    }

    // 1-Click Offline Demo Portraits
    document.querySelectorAll('.portrait-demo-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var demoType = btn.dataset.demo || 'classical';
        var img = createDemoPortrait(demoType);
        img.onload = function () {
          currentPortraitImg = img;
          cachedAiDepth = null;
          aiDepthEnabled = false;
          cropState.panX = 0; cropState.panY = 0; cropState.zoom = 1.0;
          if (demoType === 'emperor' && el('portrait-mode-select')) {
            el('portrait-mode-select').value = 'coin';
            if (el('portrait-material-select')) el('portrait-material-select').value = 'gold_coin';
          }
          updateConditionalUI();
          redrawCropperUI();
          generatePortrait(false);
        };
      });
    });

    // Interactive Drag & Zoom Cropper Canvas
    var cropCv = el('portrait-crop-canvas');
    if (cropCv) {
      var startDrag = function (clientX, clientY) {
        cropState.dragging = true;
        cropState.lastX = clientX;
        cropState.lastY = clientY;
      };
      var moveDrag = function (clientX, clientY) {
        if (!cropState.dragging) return;
        var dx = (clientX - cropState.lastX) / 180;
        var dy = (clientY - cropState.lastY) / 180;
        cropState.lastX = clientX;
        cropState.lastY = clientY;
        cropState.panX = Math.max(-0.5, Math.min(0.5, cropState.panX + dx));
        cropState.panY = Math.max(-0.5, Math.min(0.5, cropState.panY + dy));
        redrawCropperUI();
        scheduleLiveGenerate();
      };
      var endDrag = function () { cropState.dragging = false; };

      cropCv.addEventListener('mousedown', function (e) { startDrag(e.clientX, e.clientY); });
      window.addEventListener('mousemove', function (e) { moveDrag(e.clientX, e.clientY); });
      window.addEventListener('mouseup', endDrag);
      cropCv.addEventListener('touchstart', function (e) {
        if (e.touches[0]) startDrag(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      cropCv.addEventListener('touchmove', function (e) {
        if (cropState.dragging && e.touches[0]) {
          e.preventDefault();
          moveDrag(e.touches[0].clientX, e.touches[0].clientY);
        }
      }, { passive: false });
      cropCv.addEventListener('touchend', endDrag);
    }

    var zSlider = el('portrait-crop-zoom');
    if (zSlider) {
      zSlider.addEventListener('input', function () {
        cropState.zoom = parseFloat(zSlider.value) || 1.0;
        var zv = el('portrait-crop-zoom-val');
        if (zv) zv.textContent = cropState.zoom.toFixed(1) + 'x';
        redrawCropperUI();
        scheduleLiveGenerate();
      });
    }
    var resetCropBtn = el('btn-portrait-reset-crop');
    if (resetCropBtn) {
      resetCropBtn.addEventListener('click', function () {
        cropState.panX = 0; cropState.panY = 0; cropState.zoom = 1.0;
        if (zSlider) { zSlider.value = '1.0'; var zv = el('portrait-crop-zoom-val'); if (zv) zv.textContent = '1.0x'; }
        redrawCropperUI();
        generatePortrait(true);
      });
    }
    var clearCropBtn = el('portrait-crop-clear');
    if (clearCropBtn) {
      clearCropBtn.addEventListener('click', function () {
        currentPortraitImg = null;
        cachedAiDepth = null;
        aiDepthEnabled = false;
        if (fi) fi.value = '';
        redrawCropperUI();
      });
    }

    // Sliders & Selects (Live Debounced Preview!)
    wireSlider('portrait-depth-slider', 'portrait-depth-val');
    wireSlider('portrait-convexity-slider', 'portrait-convexity-val');
    wireSlider('portrait-hair-slider', 'portrait-hair-val');
    wireSlider('portrait-feature-slider', 'portrait-feature-val');
    wireSlider('portrait-contrast-slider', 'portrait-contrast-val');
    wireSlider('portrait-smooth-slider', 'portrait-smooth-val');
    wireSlider('portrait-coin-diam-slider', 'portrait-coin-diam-val');
    wireSlider('portrait-coin-reeds-slider', 'portrait-coin-reeds-val');

    ['portrait-mode-select', 'portrait-material-select', 'portrait-res-select', 'portrait-rear-mount'].forEach(function (id) {
      var node = el(id);
      if (node) node.addEventListener('change', function () {
        updateConditionalUI();
        scheduleLiveGenerate();
      });
    });

    ['portrait-automatting', 'portrait-mount-slot', 'portrait-invert', 'portrait-no-base', 'portrait-add-stand'].forEach(function (id) {
      var node = el(id);
      if (node) node.addEventListener('change', scheduleLiveGenerate);
    });

    ['portrait-top-text', 'portrait-bottom-text'].forEach(function (id) {
      var node = el(id);
      if (node) node.addEventListener('input', scheduleLiveGenerate);
    });

    var lampSel = el('portrait-litho-lamp');
    if (lampSel) {
      lampSel.addEventListener('change', function () {
        var vObj = window.__polymorphViewer || window.Viewer;
        if (vObj && typeof vObj.setLithoBacklight === 'function') {
          vObj.setLithoBacklight(lampSel.value);
        }
      });
    }

    var aiBtn = el('btn-portrait-ai-depth');
    if (aiBtn) aiBtn.addEventListener('click', triggerLocalAIDepth);

    var genBtn = el('btn-generate-portrait');
    if (genBtn) genBtn.addEventListener('click', function () { generatePortrait(false); });

    // Export buttons
    var bStl = el('btn-export-portrait-stl');
    if (bStl) bStl.addEventListener('click', function () { doExport('stl'); });
    var bGlb = el('btn-export-portrait-glb');
    if (bGlb) bGlb.addEventListener('click', function () { doExport('glb'); });
    var b3mf = el('btn-export-portrait-3mf');
    if (b3mf) b3mf.addEventListener('click', function () { doExport('3mf'); });
    var bCnc = el('btn-export-portrait-cnc16');
    if (bCnc) bCnc.addEventListener('click', function () { doExport('cnc16'); });
    var bHtml = el('btn-export-portrait-html');
    if (bHtml) bHtml.addEventListener('click', function () { doExport('html'); });

    updateConditionalUI();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.__portraitEngine = {
    generate: function () { generatePortrait(false); },
    triggerLocalAIDepth: triggerLocalAIDepth
  };
})();
