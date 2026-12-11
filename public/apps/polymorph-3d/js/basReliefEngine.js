/**
 * PolyMorph 3D Studio — Royal Mint Numismatic Bas-Relief & Dual-Sided Coin Engine v4.0
 * ------------------------------------------------------------------------------------
 * Built on ReliefMeshCore:
 * - 100% Watertight Manifold Solids for Circle, Octagon, Heraldic Shield & Rectangular Ingot/Plaque
 *   (Eliminates the open perimeter crack, oval plaque back, and 72 floating gold reed boxes!)
 * - Strict Separation of Pure 32-bit Physical Heightmap vs PBR Cavity Oxidation Patina
 * - 10 Crisp Sculptural Vector Numismatic Emblems (ZERO OS Emojis!) + SDF Domed Inflation
 * - Custom Photo Upload powered by Museum Retinex Bas-Relief Depth
 * - TRUE Dual-Sided Coins (Obverse + Reverse Dedication / Secondary Emblem / Scannable 3D QR Code!)
 * - Real Physical Reeded/Milled & Rope-Twist Manifold Coin Edges
 * - Printable Snap-Fit Tabletop Easel Stand + Live Precious Metal Weight Calculator
 * - True Multi-Color Bambu AMS (.3MF), Watertight (.STL Z-Up), 16-bit CNC PNG, .GLB, Standalone HTML.
 */
(function () {
  'use strict';

  var currentBasReliefMesh = null;
  var customUploadedImg = null;
  var lastHeightmapData = null;
  var debounceTimer = null;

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
    currentBasReliefMesh = mesh;
    var v = window.__polymorphViewer || window.Viewer;
    if (typeof window.__polymorphSetModel === 'function') {
      window.__polymorphSetModel(mesh, fileName, { preserveCamera: !!preserveCamera });
    } else if (v && typeof v.setModel === 'function') {
      v.setModel(mesh, { preserveCamera: !!preserveCamera });
    }
    updateWeightBadge(mesh);
  }

  // =========================================================================
  // 1. NUMISMATIC PBR PATINA PALETTES (Cavity Oxidation vs Polished Highs!)
  // =========================================================================
  var PATINA_DEFS = {
    gold:      { hex: 0xf4c44e, rough: 0.18, metal: 0.94, low: [0.56, 0.40, 0.11], high: [0.99, 0.84, 0.34], rim: [0.95, 0.76, 0.24] },
    silver:    { hex: 0xdce4ee, rough: 0.19, metal: 0.94, low: [0.34, 0.37, 0.42], high: [0.94, 0.96, 0.99], rim: [0.86, 0.89, 0.94] },
    bronze:    { hex: 0xb97b42, rough: 0.34, metal: 0.86, low: [0.22, 0.15, 0.09], high: [0.80, 0.54, 0.28], rim: [0.68, 0.45, 0.22] },
    verdigris: { hex: 0x5da08c, rough: 0.50, metal: 0.58, low: [0.16, 0.42, 0.38], high: [0.76, 0.56, 0.32], rim: [0.64, 0.48, 0.28] },
    titanium:  { hex: 0x9099a6, rough: 0.26, metal: 0.90, low: [0.28, 0.31, 0.36], high: [0.78, 0.82, 0.88], rim: [0.68, 0.72, 0.78] },
    bicolor:   { hex: 0xf4c44e, rough: 0.18, metal: 0.94, low: [0.58, 0.62, 0.68], high: [0.98, 0.82, 0.30], rim: [0.96, 0.78, 0.25], isBicolor: true }
  };

  // =========================================================================
  // 2. PURE PHYSICAL HEIGHTMAP SYNTHESIZER (ZERO DROP SHADOWS, ZERO BOWL WARP!)
  // =========================================================================
  function drawCurvedTextPure(ctx, text, cx, cy, R, isTop, fontPx) {
    var clean = (text || '').trim().toUpperCase();
    if (!clean) return;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, fontPx * 0.06);
    ctx.font = '800 ' + fontPx + 'px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    var totalSpread = Math.min(Math.PI * 0.74, clean.length * 0.108);
    for (var i = 0; i < clean.length; i++) {
      var frac = clean.length > 1 ? (i / (clean.length - 1) - 0.5) : 0;
      var ang = isTop ? (-Math.PI * 0.5 + frac * totalSpread) : (Math.PI * 0.5 - frac * totalSpread);
      ctx.save();
      ctx.translate(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
      ctx.rotate(ang + (isTop ? Math.PI * 0.5 : -Math.PI * 0.5));
      ctx.strokeText(clean[i], 0, 0);
      ctx.fillText(clean[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBorderMotifPure(ctx, borderStyle, cx, cy, R, isPlaque) {
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    if (isPlaque) {
      var pad = R * 0.12;
      ctx.lineWidth = R * 0.032;
      ctx.strokeRect(cx - R + pad, cy - R * 0.74 + pad, (R - pad) * 2, (R * 0.74 - pad) * 2);
      ctx.restore();
      return;
    }

    // Inner beaded pearl ring (authentic Royal Mint denticles!)
    var dentR = R * 0.875;
    if (borderStyle === 'meander') {
      // Greek Key Meander geometric fretwork blocks around perimeter
      var segs = 36;
      ctx.lineWidth = R * 0.022;
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.90, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.81, 0, Math.PI * 2); ctx.stroke();
      for (var k = 0; k < segs; k++) {
        var a0 = (k / segs) * Math.PI * 2;
        var a1 = ((k + 0.55) / segs) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a0) * R * 0.81, cy + Math.sin(a0) * R * 0.81);
        ctx.lineTo(cx + Math.cos(a0) * R * 0.87, cy + Math.sin(a0) * R * 0.87);
        ctx.lineTo(cx + Math.cos(a1) * R * 0.87, cy + Math.sin(a1) * R * 0.87);
        ctx.lineTo(cx + Math.cos(a1) * R * 0.84, cy + Math.sin(a1) * R * 0.84);
        ctx.stroke();
      }
    } else if (borderStyle === 'wreath') {
      // Sculpted Victory Laurel Wreath flanking left & right arcs
      for (var side = -1; side <= 1; side += 2) {
        for (var l = 0; l < 13; l++) {
          var t = l / 12;
          var ang = (side > 0 ? -0.34 : Math.PI + 0.34) + side * t * (Math.PI * 0.68);
          var lx = cx + Math.cos(ang) * R * 0.84;
          var ly = cy + Math.sin(ang) * R * 0.84;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(ang + side * 0.45);
          ctx.beginPath();
          ctx.ellipse(0, 0, R * 0.055, R * 0.022, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    } else {
      // Classic numismatic beaded pearl ring
      var pearls = 64;
      for (var p = 0; p < pearls; p++) {
        var pa = (p / pearls) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(pa) * dentR, cy + Math.sin(pa) * dentR, R * 0.015, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function synthesizeObverseHeightmap(p, S) {
    var Core = window.ReliefMeshCore;
    var cx = S * 0.5, cy = S * 0.5, R = S * 0.47;
    var isPlaque = (p.shape === 'plaque');

    // Layer 1: Center Emblem OR Custom Photo Heightmap
    var centerHmap = new Float32Array(S * S);
    if (customUploadedImg) {
      var photoC = document.createElement('canvas');
      photoC.width = photoC.height = S;
      var pCtx = photoC.getContext('2d', { willReadFrequently: true });
      var iw = customUploadedImg.naturalWidth || customUploadedImg.width || S;
      var ih = customUploadedImg.naturalHeight || customUploadedImg.height || S;
      var minS = Math.min(iw, ih);
      var sx = (iw - minS) * 0.5;
      var sy = ih > iw ? Math.max(0, ih * 0.42 - minS * 0.5) : 0;
      pCtx.fillStyle = '#000000';
      pCtx.fillRect(0, 0, S, S);
      var pad = Math.round(S * 0.16);
      pCtx.drawImage(customUploadedImg, sx, sy, minS, minS, pad, pad, S - pad * 2, S - pad * 2);
      var rgba = pCtx.getImageData(0, 0, S, S).data;
      var depthRes = Core.computeMuseumPortraitDepth(rgba, S, S, {
        convexity: 68,
        detailBoost: 1.35,
        contrast: 1.35,
        smooth: 2,
        autoMatting: true,
        mattingStrength: 0.62
      });
      // Circular clip photo cleanly inside text track radius
      for (var y = 0; y < S; y++) {
        for (var x = 0; x < S; x++) {
          var rn = Math.hypot(x - cx, y - cy) / (R * 0.64);
          var fade = Core.smoothstep(1.0, 0.84, rn);
          centerHmap[y * S + x] = depthRes.heights[y * S + x] * fade;
        }
      }
    } else {
      // Crisp Vector Emblem -> Exact 2D Euclidean SDF Domed Relief!
      var embC = document.createElement('canvas');
      embC.width = embC.height = S;
      var eCtx = embC.getContext('2d', { willReadFrequently: true });
      eCtx.fillStyle = '#000000';
      eCtx.fillRect(0, 0, S, S);
      Core.drawSculpturalEmblem(eCtx, p.preset || 'eagle', cx, cy, R * 0.62);
      var eData = eCtx.getImageData(0, 0, S, S).data;
      var eMask = new Float32Array(S * S);
      var eGray = new Float32Array(S * S);
      for (var i = 0; i < S * S; i++) {
        var g = eData[i * 4] / 255.0;
        eGray[i] = g;
        eMask[i] = g > 0.35 ? 1.0 : 0.0;
      }
      var sdfEmb = Core.buildSDFBevelHeightmap(eMask, S, S, {
        profile: 'domed',
        bevelPx: Math.max(4, S * 0.028)
      });
      for (var j = 0; j < S * S; j++) {
        // Blend SDF dome with carved internal details (like lion facial grooves!)
        centerHmap[j] = sdfEmb[j] * (0.45 + 0.55 * eGray[j]);
      }
    }

    // Layer 2: Border Motif + Curved Numismatic Mottos -> Crisp Chiseled SDF!
    var txtC = document.createElement('canvas');
    txtC.width = txtC.height = S;
    var tCtx = txtC.getContext('2d', { willReadFrequently: true });
    tCtx.fillStyle = '#000000';
    tCtx.fillRect(0, 0, S, S);
    drawBorderMotifPure(tCtx, p.border || 'beveled', cx, cy, R, isPlaque);
    var fontPx = Math.max(14, Math.round(S * 0.064));
    var textRad = R * (p.border === 'meander' ? 0.72 : 0.76);
    if (isPlaque) {
      tCtx.fillStyle = '#ffffff';
      tCtx.font = '800 ' + fontPx + 'px Georgia, serif';
      tCtx.textAlign = 'center';
      tCtx.textBaseline = 'middle';
      if (p.topText) tCtx.fillText(p.topText.toUpperCase(), cx, S * 0.19);
      if (p.bottomText) tCtx.fillText(p.bottomText.toUpperCase(), cx, S * 0.81);
    } else {
      drawCurvedTextPure(tCtx, p.topText, cx, cy, textRad, true, fontPx);
      drawCurvedTextPure(tCtx, p.bottomText, cx, cy, textRad, false, fontPx);
    }

    var tData = tCtx.getImageData(0, 0, S, S).data;
    var tMask = new Float32Array(S * S);
    for (var ti = 0; ti < S * S; ti++) tMask[ti] = (tData[ti * 4] / 255.0) > 0.35 ? 1.0 : 0.0;
    var sdfTxt = Core.buildSDFBevelHeightmap(tMask, S, S, {
      profile: 'chisel',
      bevelPx: Math.max(2.5, S * 0.012)
    });

    // Combine pure layers (zero shadows, zero lighting distortion!)
    var out = new Float32Array(S * S);
    for (var k = 0; k < S * S; k++) {
      out[k] = Math.max(centerHmap[k], sdfTxt[k] * 0.78);
    }
    return Core.bilateralFilterFast(out, S, S, 1.4, 0.22, 1);
  }

  function synthesizeReverseOptions(p, S) {
    var Core = window.ReliefMeshCore;
    var revMode = p.reverseMode || 'flat';
    if (revMode === 'flat') return null;
    if (revMode === 'magnet_8') return { type: 'magnet_8', depth: Math.min(2.8, p.thickness * 0.65) };

    var revHmap = new Float32Array(S * S);
    var cx = S * 0.5, cy = S * 0.5, R = S * 0.45;

    if (revMode === 'qr') {
      // REAL PHYSICAL 3D SCANNABLE QR CODE RELIEF ON THE REVERSE SIDE!
      var qrUrl = (p.qrText || 'https://studios-pro.com').trim();
      var qrRaw = Core.generateQRHeightmap(qrUrl, Math.round(S * 0.56));
      var qS = Math.round(S * 0.56);
      var qOff = Math.floor((S - qS) * 0.5);
      for (var y = 0; y < qS; y++) {
        for (var x = 0; x < qS; x++) {
          if (qrRaw[y * qS + x] > 0.5) {
            revHmap[(y + qOff) * S + (x + qOff)] = 0.88;
          }
        }
      }
      // Subtle ring around QR code
      var ringC = document.createElement('canvas');
      ringC.width = ringC.height = S;
      var rCtx = ringC.getContext('2d');
      rCtx.fillStyle = '#000000';
      rCtx.fillRect(0, 0, S, S);
      drawCurvedTextPure(rCtx, p.reverseText || 'SCAN ME • VERIFIED', cx, cy, R * 0.83, true, Math.round(S * 0.056));
      var rData = rCtx.getImageData(0, 0, S, S).data;
      for (var ri = 0; ri < S * S; ri++) {
        var rv = rData[ri * 4] / 255.0;
        if (rv > 0.3) revHmap[ri] = Math.max(revHmap[ri], 0.72 * rv);
      }
      return { type: 'relief', heightmap: revHmap, width: S, height: S, reliefDepth: Math.min(1.6, p.reliefDepth * 0.65), rimFade: true };
    }

    // Dedication OR Secondary Emblem Reverse Face!
    var c = document.createElement('canvas');
    c.width = c.height = S;
    var ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, S, S);

    if (revMode === 'emblem') {
      Core.drawSculpturalEmblem(ctx, p.reverseEmblem || 'compass', cx, cy, R * 0.58);
      drawCurvedTextPure(ctx, p.reverseText || 'EDITION LIMITEE • 2026', cx, cy, R * 0.78, true, Math.round(S * 0.058));
    } else {
      // Dedication engraved reverse plaque
      drawBorderMotifPure(ctx, 'wreath', cx, cy, R, false);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var lines = (p.reverseText || 'ROYAL MINT\nEDITION\n2026').split('\n').filter(Boolean);
      var fpx = Math.round(S * (lines.length <= 2 ? 0.105 : 0.082));
      ctx.font = '800 ' + fpx + 'px Georgia, serif';
      var lh = fpx * 1.3;
      var sy = cy - ((lines.length - 1) * lh) * 0.5;
      lines.forEach(function (ln, idx) { ctx.fillText(ln.trim().toUpperCase(), cx, sy + idx * lh); });
    }
    var d = ctx.getImageData(0, 0, S, S).data;
    var m = new Float32Array(S * S);
    for (var i = 0; i < S * S; i++) m[i] = (d[i * 4] / 255.0) > 0.35 ? 1.0 : 0.0;
    revHmap = Core.buildSDFBevelHeightmap(m, S, S, { profile: 'domed', bevelPx: Math.max(3, S * 0.018) });

    return { type: 'relief', heightmap: revHmap, width: S, height: S, reliefDepth: Math.min(2.2, p.reliefDepth * 0.78), rimFade: true };
  }

  // =========================================================================
  // 3. BUILD 100% WATERTIGHT MEDALLION OBJECT
  // =========================================================================
  function buildBasReliefObject(p) {
    var T = window.THREE;
    var Core = window.ReliefMeshCore;
    var shape = p.shape || 'circle';
    var diam = p.diam || 60;
    var radius = diam * 0.5;
    var thickness = Math.max(2.0, p.thickness || 4.5);
    var reliefDepth = Math.max(0.6, p.reliefDepth || 3.0);
    var patinaKey = p.patina || 'gold';
    var patDef = PATINA_DEFS[patinaKey] || PATINA_DEFS.gold;

    var S = 384;
    var hmap = synthesizeObverseHeightmap(p, S);
    lastHeightmapData = { heights: hmap, width: S, height: S };
    var backOpts = synthesizeReverseOptions(p, S);

    // PBR Cavity / Elevation Patina Vertex Color Function (Drives BOTH viewport look AND Multi-Color .3MF!)
    var colorFn = function (u, v, hNorm, rFrac, sideTag) {
      if (patDef.isBicolor) {
        // Bi-Metal Euro-style Coin: Silver inner field, 24K Gold outer ring & raised emblem!
        if (sideTag === 'side' || rFrac > 0.85 || hNorm > 0.25) return patDef.high;
        return patDef.low;
      }
      if (sideTag === 'side') return patDef.rim;
      if (sideTag === 'frame' || rFrac > 0.90) return patDef.rim;
      var t = Core.smoothstep(0.04, 0.78, hNorm);
      return [
        patDef.low[0] * (1 - t) + patDef.high[0] * t,
        patDef.low[1] * (1 - t) + patDef.high[1] * t,
        patDef.low[2] * (1 - t) + patDef.high[2] * t
      ];
    };

    var coinMat = new T.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: patDef.rough,
      metalness: patDef.metal,
      side: T.FrontSide
    });
    var accentMat = new T.MeshStandardMaterial({
      color: patDef.hex,
      roughness: patDef.rough,
      metalness: patDef.metal
    });

    var grp = new T.Group();
    grp.name = 'BasRelief_Coin_' + shape;

    var geo;
    var rx = radius;
    var ry = (shape === 'shield') ? radius * 1.12 : radius;

    if (shape === 'plaque') {
      var pW = diam;
      var pH = diam * 0.74;
      geo = Core.buildRectWatertightSolid(T, {
        width: pW,
        height: pH,
        baseThick: thickness,
        reliefDepth: reliefDepth,
        nx: 200,
        ny: 150,
        heightmap: hmap,
        hmWidth: S,
        hmHeight: S,
        frameWidthFrac: 0.065,
        frameHeightMm: Math.max(1.4, reliefDepth * 0.75),
        cornerRadius: 3.0,
        backOpts: backOpts,
        colorFn: colorFn
      });
      rx = pW * 0.5;
      ry = pH * 0.5;
    } else {
      var edgeStyle = (p.border === 'reeded') ? 'reeded' : (p.border === 'wreath' ? 'rope' : 'beveled');
      geo = Core.buildPolarWatertightSolid(T, {
        shape: shape,
        rx: rx,
        ry: ry,
        baseThick: thickness,
        reliefDepth: reliefDepth,
        rings: 112,
        segs: 200,
        heightmap: hmap,
        hmWidth: S,
        hmHeight: S,
        rimHeight: Math.max(1.2, reliefDepth * 0.72),
        rimWidthFrac: 0.085,
        edgeStyle: edgeStyle,
        reedCount: 110,
        backOpts: backOpts,
        colorFn: colorFn,
        contentScale: 0.90
      });
    }

    var coinMesh = new T.Mesh(geo, coinMat);
    coinMesh.name = 'Sculpted_Medallion_Watertight_Solid';
    grp.add(coinMesh);

    if (p.hasBail) {
      grp.add(Core.buildFusedBailAssembly(T, {
        shape: shape === 'plaque' ? 'rect' : shape,
        rx: rx,
        ry: ry,
        baseThick: thickness,
        material: accentMat
      }));
    }

    if (p.addStand) {
      var stand = Core.buildDisplayStandGroup(T, { width: diam, thickness: thickness + reliefDepth * 0.5 });
      grp.updateMatrixWorld(true);
      var bS = new T.Box3().setFromObject(grp);
      stand.position.set(0, bS.min.y - 4.2, thickness * 0.5);
      grp.add(stand);
    }

    // Auto-ground cleanly at Y = 0
    grp.updateMatrixWorld(true);
    var box = new T.Box3().setFromObject(grp);
    var cen = new T.Vector3();
    box.getCenter(cen);
    grp.position.set(-cen.x, -box.min.y, -cen.z);
    grp.updateMatrixWorld(true);
    return grp;
  }

  function updateWeightBadge(mesh) {
    var badge = el('relief-weight-badge');
    if (!badge || !window.ReliefMeshCore || !mesh) return;
    var vol = window.ReliefMeshCore.computeMeshVolumeCm3(mesh);
    var est = window.ReliefMeshCore.estimateMaterialWeights(vol);
    badge.style.display = 'block';
    badge.innerHTML =
      '<strong>⚖️ Mint Weight (' + vol.toFixed(2) + ' cm³):</strong> ' +
      'PLA ~' + est.pla.grams.toFixed(1) + 'g • ' +
      'Silver 925 ~' + est.silver.grams.toFixed(1) + 'g • ' +
      '18K Gold ~' + est.gold18k.grams.toFixed(1) + 'g';
  }

  function readParams() {
    return {
      shape: (el('relief-shape-select') || {}).value || 'circle',
      preset: (el('relief-preset-select') || {}).value || 'eagle',
      border: (el('relief-border-select') || {}).value || 'beveled',
      patina: (el('relief-patina-select') || {}).value || 'gold',
      diam: parseFloat((el('relief-diam-slider') || {}).value || 60),
      thickness: parseFloat((el('relief-thick-slider') || {}).value || 4.5),
      reliefDepth: parseFloat((el('relief-depth-slider') || {}).value || 3.0),
      hasBail: !!(el('relief-bail-toggle') || {}).checked,
      addStand: !!(el('relief-stand-toggle') || {}).checked,
      topText: (el('relief-top-text') || {}).value || 'LIBERTAS • INVICTA',
      bottomText: (el('relief-bottom-text') || {}).value || 'MMXXVI • POLYMORPH',
      reverseMode: (el('relief-reverse-mode') || {}).value || 'flat',
      reverseEmblem: (el('relief-reverse-emblem') || {}).value || 'compass',
      reverseText: (el('relief-reverse-text') || {}).value || 'ROYAL MINT\nEDITION\n2026',
      qrText: (el('relief-qr-text') || {}).value || 'https://studios-pro.com',
      layFlatZUp: !!(el('relief-lay-flat') || { checked: true }).checked
    };
  }

  function generateBasRelief(preserveCamera) {
    setLoading(true, 'Minting watertight 3D medallion...');
    setTimeout(function () {
      try {
        var p = readParams();
        var model = buildBasReliefObject(p);
        pushModel(model, 'medallion_' + p.shape + '_' + (customUploadedImg ? 'custom' : p.preset) + '.glb', preserveCamera);
        if (!preserveCamera) {
          showMsg('🪙 Watertight Numismatic 3D Medallion minted!', 'success');
        }
      } catch (err) {
        console.error('BasRelief Error:', err);
        showMsg('Error: ' + err.message, 'error');
      } finally {
        setLoading(false);
      }
    }, 30);
  }

  function scheduleLiveGenerate() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () { generateBasRelief(true); }, 150);
  }

  function updateReverseUI() {
    var mode = (el('relief-reverse-mode') || {}).value || 'flat';
    var qrRow = el('relief-qr-row');
    var revTextRow = el('relief-reverse-text-row');
    var revEmbRow = el('relief-reverse-emblem-row');
    if (qrRow) qrRow.style.display = (mode === 'qr') ? 'block' : 'none';
    if (revTextRow) revTextRow.style.display = (mode === 'dedication' || mode === 'emblem' || mode === 'qr') ? 'block' : 'none';
    if (revEmbRow) revEmbRow.style.display = (mode === 'emblem') ? 'block' : 'none';
  }

  async function doExport(fmt) {
    if (!currentBasReliefMesh) { showMsg('Please generate a medallion first!', 'warning'); return; }
    if (typeof window.checkExportPermission === 'function') {
      var allowed = await window.checkExportPermission('polymorph', fmt);
      if (!allowed) return;
    }
    var p = readParams();
    setLoading(true, 'Exporting ' + fmt.toUpperCase() + '...');
    try {
      if (fmt === 'cnc16') {
        if (!lastHeightmapData) throw new Error('No heightmap data available.');
        var rp = window.ModelConverters.exportCNC16BitPNG(lastHeightmapData.heights, lastHeightmapData.width, lastHeightmapData.height, 'Medallion_' + p.preset);
        window.ModelConverters.triggerDownload(rp.blob, rp.filename);
        showMsg('🪵 16-bit CNC Depthmap PNG exported!', 'success');
        return;
      }
      if (fmt === '3mf') {
        var r3 = await window.ModelConverters.export3MF(currentBasReliefMesh, 'BasRelief_Medallion', { layFlatZUp: p.layFlatZUp });
        window.ModelConverters.triggerDownload(r3.blob, r3.filename);
        showMsg('🌈 Multi-Color Bambu AMS (.3MF) exported!', 'success');
        return;
      }
      if (fmt === 'stl') {
        var rs = await window.ModelConverters.exportSTL(currentBasReliefMesh, 'bas_relief_medallion', { layFlatZUp: p.layFlatZUp });
        window.ModelConverters.triggerDownload(rs.blob, rs.filename);
        showMsg('🧊 Watertight Medallion (.STL) exported!', 'success');
        return;
      }
      var r = await window.ModelConverters.exportModel(currentBasReliefMesh, fmt, 'bas_relief_medallion');
      window.ModelConverters.triggerDownload(r.blob, r.filename);
      showMsg('Exported ' + fmt.toUpperCase() + ' successfully!', 'success');
    } catch (e) {
      console.error(e);
      showMsg('Export error: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function handleFile(file) {
    if (!file || !file.type.match(/^image\//)) return;
    var reader = new FileReader();
    reader.onload = function (evt) {
      var img = new Image();
      img.onload = function () {
        customUploadedImg = img;
        var pvC = el('relief-preview-container'), pvI = el('relief-preview-img');
        if (pvC && pvI) { pvI.src = img.src; pvC.style.display = 'block'; }
        generateBasRelief(false);
      };
      img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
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
    wireSlider('relief-diam-slider', 'relief-diam-val');
    wireSlider('relief-thick-slider', 'relief-thick-val');
    wireSlider('relief-depth-slider', 'basrelief-depth-val');

    ['relief-shape-select', 'relief-preset-select', 'relief-border-select', 'relief-patina-select', 'relief-reverse-mode', 'relief-reverse-emblem'].forEach(function (id) {
      var n = el(id);
      if (n) n.addEventListener('change', function () {
        updateReverseUI();
        scheduleLiveGenerate();
      });
    });

    ['relief-bail-toggle', 'relief-stand-toggle'].forEach(function (id) {
      var n = el(id);
      if (n) n.addEventListener('change', scheduleLiveGenerate);
    });

    ['relief-top-text', 'relief-bottom-text', 'relief-reverse-text', 'relief-qr-text'].forEach(function (id) {
      var n = el(id);
      if (n) n.addEventListener('input', scheduleLiveGenerate);
    });

    var dropz = el('relief-dropzone'), finput = el('relief-file-input');
    if (dropz && finput) {
      dropz.addEventListener('click', function () { finput.click(); });
      finput.addEventListener('change', function (e) { if (e.target.files[0]) handleFile(e.target.files[0]); });
      dropz.addEventListener('dragover', function (e) { e.preventDefault(); dropz.classList.add('drag-active'); });
      dropz.addEventListener('dragleave', function () { dropz.classList.remove('drag-active'); });
      dropz.addEventListener('drop', function (e) {
        e.preventDefault(); dropz.classList.remove('drag-active');
        if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
      });
    }

    var clr = el('relief-preview-clear');
    if (clr) {
      clr.addEventListener('click', function (e) {
        e.stopPropagation();
        customUploadedImg = null;
        if (finput) finput.value = '';
        var pvC = el('relief-preview-container');
        if (pvC) pvC.style.display = 'none';
        generateBasRelief(true);
      });
    }

    var gb = el('btn-generate-relief');
    if (gb) gb.addEventListener('click', function () { generateBasRelief(false); });

    var estl = el('btn-export-relief-stl');
    if (estl) estl.addEventListener('click', function () { doExport('stl'); });
    var eglb = el('btn-export-relief-glb');
    if (eglb) eglb.addEventListener('click', function () { doExport('glb'); });
    var e3mf = el('btn-export-relief-3mf');
    if (e3mf) e3mf.addEventListener('click', function () { doExport('3mf'); });
    var ecnc = el('btn-export-relief-cnc16');
    if (ecnc) ecnc.addEventListener('click', function () { doExport('cnc16'); });
    var ehtml = el('btn-export-relief-html');
    if (ehtml) ehtml.addEventListener('click', function () { doExport('html'); });

    updateReverseUI();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.__basReliefEngine = { generate: function () { generateBasRelief(false); } };
})();
