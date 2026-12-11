/**
 * PolyMorph 3D Studio — Architectural Photo in AR, 2.5D Parallax Shadowbox & Virtual Gallery Core v1.0
 * ----------------------------------------------------------------------------------------------------
 * Pure computational geometry, procedural PBR texture, 4K artistic filter & printable frame STL core
 * (100% browser + Node testable; ZERO changes to frozen AR Viewer):
 * - True 1:1 Physical Millimeter Scale (widthCm * 10 mm -> exact 1:1 meters in iOS QuickLook & Android AR!)
 * - Smart AR Placement Hint (`arPlacement`: 'wall' vs 'floor', `arAutoScale`: 'fixed')
 * - 12 Architectural Display Styles w/ true 45-degree mitered moldings, glass, standoffs, LED halo,
 *   brass picture light, true curved acrylic standee, 30mm optical crystal block, mirror-bleed canvas wrap,
 *   full-color die-cut acrylic figurine, wooden polaroid easel, and magnetic wooden poster hanger!
 * - 8 Layouts (Single, Diptych, Triptych, 5-Panel Wave Pentaptych, 2x2 Gallery Wall, 3D Circular,
 *   3D Architectural Arch, 3D Beveled Hexagon — ALL with proper [0..1] UVs & real 3D thickness!)
 * - 2.5D Living Parallax Relief & 3-Layer Floating Acrylic Shadowbox powered by ReliefMeshCore!
 * - 10 Procedural Wood/Brushed-Metal/Marble PBR Finishes + 5 Passe-Partout Colors + 6 Photo Filters
 * - Virtual Interior Room Scale Preview Stage (Living Room w/ 220cm Sofa, Museum Gallery, Brick Loft, Oak Desk)
 *   strictly tagged `isPreviewOnly = true` (stripped on EVERY export & AR launch!)
 * - Bonus: 100% Watertight 3D-Printable Empty Physical Frame (.STL) with rear photo rabbet pocket!
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.PhotoARCore = api;
  }
}(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function setTextureSRGB(THREE, tex) {
    if (!tex) return tex;
    if ('colorSpace' in tex && THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    } else if (THREE.sRGBEncoding) {
      tex.encoding = THREE.sRGBEncoding;
    }
    tex.anisotropy = 16;
    tex.needsUpdate = true;
    return tex;
  }

  function hasDomCanvas() {
    return typeof document !== 'undefined' && typeof document.createElement === 'function';
  }

  // =========================================================================
  // 1. REAL-WORLD PRESETS, FINISHES & PLACEMENT METADATA
  // =========================================================================
  var FLOOR_STYLES = {
    acrylic_stand: true,
    crystal_prism: true,
    polaroid_easel: true,
    die_cut: true
  };

  var FRAME_FINISHES = {
    black:    { name: 'Matte Obsidian Black',     hex: '#16181e', rough: 0.42, metal: 0.14, texType: 'matte' },
    walnut:   { name: 'American Dark Walnut',     hex: '#5a361e', rough: 0.52, metal: 0.04, texType: 'wood', grainDark: '#361d0e', grainLight: '#7a4d2c' },
    wood:     { name: 'American Dark Walnut',     hex: '#5a361e', rough: 0.52, metal: 0.04, texType: 'wood', grainDark: '#361d0e', grainLight: '#7a4d2c' },
    oak:      { name: 'Scandinavian Natural Oak', hex: '#c8a275', rough: 0.58, metal: 0.02, texType: 'wood', grainDark: '#a37b4d', grainLight: '#dfc198' },
    gold:     { name: 'Brushed 24K Luxury Gold',  hex: '#d4af37', rough: 0.24, metal: 0.88, texType: 'brushed', grainDark: '#a6821c', grainLight: '#f3d879' },
    brass:    { name: 'Antique Champagne Brass',  hex: '#b89758', rough: 0.30, metal: 0.82, texType: 'brushed', grainDark: '#8c6f38', grainLight: '#dec287' },
    white:    { name: 'Minimalist Studio White',  hex: '#f4f5f7', rough: 0.34, metal: 0.04, texType: 'matte' },
    silver:   { name: 'Brushed Titanium Silver',  hex: '#cfd4dc', rough: 0.22, metal: 0.90, texType: 'brushed', grainDark: '#9fa6b2', grainLight: '#edf1f7' },
    rosegold: { name: 'Brushed Rose Gold Copper', hex: '#d48c7b', rough: 0.24, metal: 0.86, texType: 'brushed', grainDark: '#a96354', grainLight: '#f0b6a8' },
    marble:   { name: 'Carrara White Marble',     hex: '#edeef0', rough: 0.20, metal: 0.06, texType: 'marble', grainDark: '#b4bac4', grainLight: '#fbfbfc' },
    espresso: { name: 'Smoked Espresso Ash',      hex: '#2b201a', rough: 0.48, metal: 0.06, texType: 'wood', grainDark: '#17100c', grainLight: '#45342a' }
  };

  var MAT_COLORS = {
    cream:    '#f5f1e6',
    white:    '#fafbfd',
    charcoal: '#1e222b',
    sage:     '#dce3da',
    navy:     '#17253b'
  };

  var LED_COLORS = {
    warm:    '#ffcf86',
    daylight:'#f2f7ff',
    cyan:    '#00f0ff',
    gold:    '#ffb830',
    pink:    '#ff3b9a'
  };

  var _texCache = {};

  function getProceduralTexture(THREE, finishKey) {
    if (!hasDomCanvas()) return null;
    var spec = FRAME_FINISHES[finishKey] || FRAME_FINISHES.black;
    if (spec.texType === 'matte') return null;
    var cacheKey = finishKey + '_' + spec.texType;
    if (_texCache[cacheKey]) return _texCache[cacheKey];

    var c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    var ctx = c.getContext('2d');
    ctx.fillStyle = spec.hex;
    ctx.fillRect(0, 0, 256, 256);

    if (spec.texType === 'wood') {
      for (var y = 0; y < 256; y++) {
        var wave = Math.sin(y * 0.14) * 0.5 + Math.sin(y * 0.043 + 1.2) * 0.5;
        ctx.fillStyle = wave > 0 ? spec.grainLight : spec.grainDark;
        ctx.globalAlpha = 0.14 + Math.abs(wave) * 0.18;
        ctx.fillRect(0, y, 256, 2);
      }
      ctx.globalAlpha = 0.12;
      ctx.strokeStyle = spec.grainDark;
      for (var g = 0; g < 18; g++) {
        ctx.beginPath();
        var baseY = g * 15;
        ctx.moveTo(0, baseY);
        ctx.bezierCurveTo(85, baseY + Math.sin(g) * 14, 170, baseY - Math.cos(g) * 14, 256, baseY);
        ctx.stroke();
      }
      ctx.globalAlpha = 1.0;
    } else if (spec.texType === 'brushed') {
      for (var by = 0; by < 256; by += 2) {
        var n = Math.sin(by * 12.9898) * 43758.5453;
        var frac = n - Math.floor(n);
        ctx.fillStyle = frac > 0.5 ? spec.grainLight : spec.grainDark;
        ctx.globalAlpha = 0.08 + frac * 0.14;
        ctx.fillRect(0, by, 256, 1.5);
      }
      ctx.globalAlpha = 1.0;
    } else if (spec.texType === 'marble') {
      ctx.strokeStyle = spec.grainDark;
      for (var v = 0; v < 14; v++) {
        ctx.globalAlpha = 0.18 + (v % 3) * 0.09;
        ctx.lineWidth = 1 + (v % 3) * 1.4;
        ctx.beginPath();
        var sx = (v * 37) % 256;
        ctx.moveTo(sx, 0);
        ctx.bezierCurveTo(sx + 40, 85, sx - 55, 170, (sx + 65) % 256, 256);
        ctx.stroke();
      }
      ctx.globalAlpha = 1.0;
    }

    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    setTextureSRGB(THREE, tex);
    _texCache[cacheKey] = tex;
    return tex;
  }

  function getLinenBumpTexture(THREE) {
    if (!hasDomCanvas()) return null;
    if (_texCache.__linenBump) return _texCache.__linenBump;
    var c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#a2a2a2';
    for (var x = 0; x < 128; x += 4) ctx.fillRect(x, 0, 2, 128);
    ctx.fillStyle = '#5e5e5e';
    for (var y = 0; y < 128; y += 4) ctx.fillRect(0, y, 128, 2);
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    tex.needsUpdate = true;
    _texCache.__linenBump = tex;
    return tex;
  }

  function getBrickWallTexture(THREE) {
    if (!hasDomCanvas()) return null;
    if (_texCache.__brickWall) return _texCache.__brickWall;
    var c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#3b3532'; // mortar
    ctx.fillRect(0, 0, 256, 256);
    var bw = 64, bh = 32;
    for (var row = 0; row < 8; row++) {
      var off = (row % 2) * (bw * 0.5);
      for (var col = -1; col < 5; col++) {
        var tone = ((row * 7 + col * 13) % 5);
        var cols = ['#7a4232', '#894b39', '#6b392b', '#93523f', '#743e2e'];
        ctx.fillStyle = cols[(tone + 5) % 5];
        ctx.fillRect(col * bw + off + 3, row * bh + 3, bw - 6, bh - 6);
      }
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 5);
    setTextureSRGB(THREE, tex);
    _texCache.__brickWall = tex;
    return tex;
  }

  function createFrameMaterial(THREE, finishKey) {
    var spec = FRAME_FINISHES[finishKey] || FRAME_FINISHES.black;
    var mapTex = getProceduralTexture(THREE, finishKey);
    var matOpts = {
      color: mapTex ? 0xffffff : new THREE.Color(spec.hex),
      roughness: spec.rough,
      metalness: spec.metal
    };
    if (mapTex) matOpts.map = mapTex;
    if (THREE.MeshPhysicalMaterial && (finishKey === 'gold' || finishKey === 'marble' || finishKey === 'rosegold')) {
      matOpts.clearcoat = finishKey === 'marble' ? 0.65 : 0.35;
      matOpts.clearcoatRoughness = 0.20;
      return new THREE.MeshPhysicalMaterial(matOpts);
    }
    return new THREE.MeshStandardMaterial(matOpts);
  }

  // =========================================================================
  // 2. NON-DESTRUCTIVE 4K PHOTO PROCESSOR (CROP, ROTATE, FILTERS, GALLERY BLEED)
  // =========================================================================
  function createCuratedSampleCanvas(preset) {
    if (!hasDomCanvas()) return { width: 1024, height: 1280 };
    var c = document.createElement('canvas');
    c.width = 1024; c.height = 1280; // Elegant 4:5 museum portrait ratio
    var ctx = c.getContext('2d');

    if (preset === 'sunset') {
      // Minimalist Golden Horizon Mountain Landscape
      var sky = ctx.createLinearGradient(0, 0, 0, 820);
      sky.addColorStop(0, '#13203b');
      sky.addColorStop(0.45, '#6b3b5b');
      sky.addColorStop(0.82, '#e3814f');
      sky.addColorStop(1, '#f7d59c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1024, 1280);

      // Sun disc
      var sun = ctx.createRadialGradient(512, 560, 10, 512, 560, 165);
      sun.addColorStop(0, '#fff7dc');
      sun.addColorStop(0.55, '#ffd480');
      sun.addColorStop(1, 'rgba(255,180,90,0)');
      ctx.fillStyle = sun;
      ctx.beginPath(); ctx.arc(512, 560, 165, 0, Math.PI * 2); ctx.fill();

      // Layered Alpine Silhouettes
      var layers = [
        { col: '#3a2c4a', pts: [[0,760],[190,600],[380,690],[610,550],[820,660],[1024,590]] },
        { col: '#241e36', pts: [[0,870],[250,690],[490,810],[740,650],[1024,780]] },
        { col: '#131321', pts: [[0,980],[180,860],[440,940],[690,820],[910,920],[1024,870]] }
      ];
      layers.forEach(function (L) {
        ctx.fillStyle = L.col;
        ctx.beginPath();
        ctx.moveTo(0, 1280);
        L.pts.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
        ctx.lineTo(1024, 1280);
        ctx.closePath();
        ctx.fill();
      });

      // Shimmering lake reflection
      var lake = ctx.createLinearGradient(0, 960, 0, 1280);
      lake.addColorStop(0, '#1e2238');
      lake.addColorStop(1, '#0b0e19');
      ctx.fillStyle = lake;
      ctx.fillRect(0, 960, 1024, 320);
      ctx.fillStyle = 'rgba(255,212,128,0.35)';
      for (var r = 0; r < 18; r++) {
        var rw = 160 - r * 7;
        ctx.fillRect(512 - rw * 0.5, 978 + r * 14, rw, 5);
      }
    } else {
      // Bauhaus / Louvre Modernist Gold, Obsidian & Terracotta Fine-Art Masterpiece
      var bg = ctx.createLinearGradient(0, 0, 1024, 1280);
      bg.addColorStop(0, '#f4efe4');
      bg.addColorStop(1, '#e3d9c6');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1024, 1280);

      // Architectural Terracotta Arch
      ctx.fillStyle = '#c45c3c';
      ctx.beginPath();
      ctx.arc(460, 560, 290, Math.PI, 0);
      ctx.lineTo(750, 1080);
      ctx.lineTo(170, 1080);
      ctx.closePath();
      ctx.fill();

      // Deep Navy Overlapping Circle
      ctx.fillStyle = '#192a42';
      ctx.beginPath();
      ctx.arc(620, 480, 210, 0, Math.PI * 2);
      ctx.fill();

      // 24K Gold Foil Crescent & Geometric Accents
      var goldGrad = ctx.createLinearGradient(350, 250, 720, 750);
      goldGrad.addColorStop(0, '#f3d87c');
      goldGrad.addColorStop(0.5, '#d4a634');
      goldGrad.addColorStop(1, '#9e7418');
      ctx.strokeStyle = goldGrad;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.arc(460, 620, 220, -Math.PI * 0.35, Math.PI * 0.85);
      ctx.stroke();

      ctx.fillStyle = goldGrad;
      ctx.beginPath();
      ctx.arc(665, 360, 46, 0, Math.PI * 2);
      ctx.fill();

      // Crisp Obsidian Minimalist Structural Lines
      ctx.fillStyle = '#151820';
      ctx.fillRect(170, 1080, 684, 24);
      ctx.fillRect(720, 560, 16, 520);
      ctx.fillStyle = '#f4efe4';
      ctx.beginPath();
      ctx.arc(440, 860, 92, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  function processPhotoToCanvas(img, opts) {
    var o = opts || {};
    var cropMode = o.cropAspect || 'original'; // 'original', '1:1', '4:5', '3:2', '16:9', '2:3'
    var rotDeg = ((parseInt(o.rotateDeg || 0, 10) % 360) + 360) % 360;
    var filter = o.photoFilter || 'original';
    var bright = clamp(parseFloat(o.brightness || 0), -40, 40);
    var contr = clamp(parseFloat(o.contrast || 0), -40, 40);
    var maxDim = o.maxDim || 1600;

    if (!hasDomCanvas()) {
      var natW = (img && (img.naturalWidth || img.width)) || 1000;
      var natH = (img && (img.naturalHeight || img.height)) || 1000;
      return { width: natW, height: natH, isMock: true };
    }

    var src = img || createCuratedSampleCanvas('bauhaus');
    var sw = src.naturalWidth || src.width || 1024;
    var sh = src.naturalHeight || src.height || 1024;

    // 1. Apply 90-degree rotation onto intermediate canvas
    var rW = (rotDeg === 90 || rotDeg === 270) ? sh : sw;
    var rH = (rotDeg === 90 || rotDeg === 270) ? sw : sh;
    var scale0 = Math.min(1, maxDim / Math.max(rW, rH));
    rW = Math.max(64, Math.round(rW * scale0));
    rH = Math.max(64, Math.round(rH * scale0));

    var rotCvs = document.createElement('canvas');
    rotCvs.width = rW; rotCvs.height = rH;
    var rCtx = rotCvs.getContext('2d');
    rCtx.save();
    rCtx.translate(rW * 0.5, rH * 0.5);
    rCtx.rotate((rotDeg * Math.PI) / 180);
    var drawW = (rotDeg === 90 || rotDeg === 270) ? rH : rW;
    var drawH = (rotDeg === 90 || rotDeg === 270) ? rW : rH;
    rCtx.drawImage(src, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    rCtx.restore();

    // 2. Apply centered aspect-ratio crop
    var targetAspect = rW / rH;
    if (cropMode === '1:1') targetAspect = 1.0;
    else if (cropMode === '4:5') targetAspect = 0.8;
    else if (cropMode === '3:2') targetAspect = 1.5;
    else if (cropMode === '16:9') targetAspect = 16 / 9;
    else if (cropMode === '2:3') targetAspect = 2 / 3;

    var cx0 = 0, cy0 = 0, cw = rW, ch = rH;
    if (cropMode !== 'original') {
      if (rW / rH > targetAspect) {
        cw = Math.round(rH * targetAspect);
        cx0 = Math.floor((rW - cw) * 0.5);
      } else {
        ch = Math.round(rW / targetAspect);
        cy0 = Math.floor((rH - ch) * 0.5);
      }
    }

    var out = document.createElement('canvas');
    out.width = Math.max(64, cw);
    out.height = Math.max(64, ch);
    var oCtx = out.getContext('2d');

    // Compose CSS filter string for hardware-accelerated 4K grading
    var bPct = Math.round(100 + bright);
    var cPct = Math.round(100 + contr);
    var fStr = 'brightness(' + bPct + '%) contrast(' + cPct + '%)';
    if (filter === 'bw') fStr += ' grayscale(100%) contrast(122%)';
    else if (filter === 'vintage') fStr += ' sepia(26%) saturate(112%) contrast(96%)';
    else if (filter === 'golden') fStr += ' sepia(18%) saturate(132%) brightness(104%)';
    else if (filter === 'oil') fStr += ' saturate(135%) contrast(116%)';
    else if (filter === 'watercolor') fStr += ' brightness(110%) contrast(88%) saturate(118%)';

    try { oCtx.filter = fStr; } catch (_) {}
    oCtx.drawImage(rotCvs, cx0, cy0, cw, ch, 0, 0, out.width, out.height);
    try { oCtx.filter = 'none'; } catch (_) {}

    // Subtle analog film vignette for vintage / bw fine-art
    if (filter === 'vintage' || filter === 'bw') {
      var vg = oCtx.createRadialGradient(
        out.width * 0.5, out.height * 0.5, Math.min(out.width, out.height) * 0.34,
        out.width * 0.5, out.height * 0.5, Math.max(out.width, out.height) * 0.72
      );
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.34)');
      oCtx.fillStyle = vg;
      oCtx.fillRect(0, 0, out.width, out.height);
    }

    return out;
  }

  // Creates an authentic gallery-wrap mirrored side texture from a photo edge strip!
  function createEdgeBleedTexture(THREE, srcCanvas, edge) {
    if (!hasDomCanvas() || !srcCanvas || srcCanvas.isMock) return null;
    var w = srcCanvas.width, h = srcCanvas.height;
    var strip = document.createElement('canvas');
    var sW = Math.max(16, Math.round(w * 0.08));
    var sH = Math.max(16, Math.round(h * 0.08));
    var ctx;
    if (edge === 'left' || edge === 'right') {
      strip.width = 64; strip.height = Math.min(512, h);
      ctx = strip.getContext('2d');
      ctx.save();
      if (edge === 'left') {
        ctx.translate(64, 0); ctx.scale(-1, 1);
        ctx.drawImage(srcCanvas, 0, 0, sW, h, 0, 0, 64, strip.height);
      } else {
        ctx.translate(64, 0); ctx.scale(-1, 1);
        ctx.drawImage(srcCanvas, w - sW, 0, sW, h, 0, 0, 64, strip.height);
      }
      ctx.restore();
    } else {
      strip.width = Math.min(512, w); strip.height = 64;
      ctx = strip.getContext('2d');
      ctx.save();
      if (edge === 'top') {
        ctx.translate(0, 64); ctx.scale(1, -1);
        ctx.drawImage(srcCanvas, 0, 0, w, sH, 0, 0, strip.width, 64);
      } else {
        ctx.translate(0, 64); ctx.scale(1, -1);
        ctx.drawImage(srcCanvas, 0, h - sH, w, sH, 0, 0, strip.width, 64);
      }
      ctx.restore();
    }
    var tex = new THREE.CanvasTexture(strip);
    return setTextureSRGB(THREE, tex);
  }

  // =========================================================================
  // 3. 100% WATERTIGHT 45° MITERED PROFILED FRAME MOLDING BUILDER
  //    Sweeps ANY closed 2D cross-section loop seamlessly around a closed 2D path!
  // =========================================================================
  function buildSweptMiteredFrameGeo(THREE, outerContour2D, profileLoop) {
    // outerContour2D: array of { x, y, nx, ny } in CCW order, where (nx,ny) is the mitered outward vector!
    // profileLoop: array of [outOffset, z] in CCW order in the (outward, +Z) cross-section plane!
    var M = outerContour2D.length;
    var P = profileLoop.length;
    var pos = [];
    var uvs = [];
    var idx = [];

    for (var i = 0; i < M; i++) {
      var pt = outerContour2D[i];
      var uCoord = i / M;
      for (var j = 0; j < P; j++) {
        var off = profileLoop[j][0];
        var z = profileLoop[j][1];
        pos.push(pt.x + pt.nx * off, pt.y + pt.ny * off, z);
        uvs.push(uCoord * 4.0, j / P);
      }
    }

    for (var i2 = 0; i2 < M; i2++) {
      var inext = (i2 + 1) % M;
      for (var j2 = 0; j2 < P; j2++) {
        var jnext = (j2 + 1) % P;
        var a = i2 * P + j2;
        var b = inext * P + j2;
        var c = inext * P + jnext;
        var d = i2 * P + jnext;
        idx.push(a, b, c, a, c, d);
      }
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // Helper: computes exact mitered outward normals for any closed CCW 2D polygon!
  function computeMiterContour(pts) {
    var n = pts.length;
    var out = [];
    for (var i = 0; i < n; i++) {
      var prev = pts[(i - 1 + n) % n];
      var cur = pts[i];
      var next = pts[(i + 1) % n];

      var e1x = cur[0] - prev[0], e1y = cur[1] - prev[1];
      var l1 = Math.hypot(e1x, e1y) || 1;
      e1x /= l1; e1y /= l1;
      // Outward right-hand normal of CCW edge is (ey, -ex)
      var n1x = e1y, n1y = -e1x;

      var e2x = next[0] - cur[0], e2y = next[1] - cur[1];
      var l2 = Math.hypot(e2x, e2y) || 1;
      e2x /= l2; e2y /= l2;
      var n2x = e2y, n2y = -e2x;

      var bx = n1x + n2x, by = n1y + n2y;
      var bl = Math.hypot(bx, by) || 1;
      bx /= bl; by /= bl;
      var dot = clamp(bx * n1x + by * n1y, 0.35, 1.0);
      var scale = 1.0 / dot;
      out.push({ x: cur[0], y: cur[1], nx: bx * scale, ny: by * scale });
    }
    return out;
  }

  function makeRectPolygon(hw, hh) {
    return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  }

  function makeCirclePolygon(r, segs) {
    var N = segs || 64;
    var pts = [];
    for (var i = 0; i < N; i++) {
      var a = (i / N) * Math.PI * 2;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return pts;
  }

  function makeHexPolygon(r) {
    var pts = [];
    for (var i = 0; i < 6; i++) {
      var a = (i / 6) * Math.PI * 2 + Math.PI / 6; // pointy top or flat top: PI/6 = pointy top architectural hex!
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return pts;
  }

  function makeArchPolygon(hw, hh, segs) {
    // Flat bottom at -hh, vertical sides up to (hh - hw), semi-circular arch top!
    var archCy = Math.max(0, hh - hw);
    var r = hw;
    var pts = [[-hw, -hh], [hw, -hh]];
    var N = segs || 36;
    for (var i = 0; i <= N; i++) {
      var a = (i / N) * Math.PI; // 0 (right) -> PI (left)
      pts.push([Math.cos(a) * r, archCy + Math.sin(a) * r]);
    }
    return pts;
  }

  function getMoldingProfile(style, borderW, depthMm) {
    var d = depthMm;
    var b = borderW;
    if (style === 'ornate_baroque') {
      // Multi-tiered Louvre Baroque sweeping cove & double-ridge molding (CCW in (out, z) plane!)
      return [
        [0, -d * 0.5],
        [b * 1.35, -d * 0.5],
        [b * 1.35, d * 0.15],
        [b * 1.15, d * 0.55],
        [b * 0.85, d * 0.72],
        [b * 0.55, d * 0.42],
        [b * 0.30, d * 0.52],
        [0.0, d * 0.30],
        [-b * 0.18, d * 0.20],
        [-b * 0.18, -d * 0.12],
        [0, -d * 0.12]
      ];
    }
    if (style === 'floating_shadowbox') {
      // Deep 46mm recessed gallery shadowbox profile
      return [
        [0, -d * 0.5],
        [b * 0.72, -d * 0.5],
        [b * 0.72, d * 0.52],
        [b * 0.12, d * 0.56],
        [0, d * 0.46]
      ];
    }
    // Crisp stepped Architectural Gallery Frame with beveled outer lip & inner rabbet!
    return [
      [0, -d * 0.5],
      [b, -d * 0.5],
      [b, d * 0.38],
      [b * 0.82, d * 0.54],
      [b * 0.15, d * 0.54],
      [0, d * 0.38],
      [-b * 0.16, d * 0.30],
      [-b * 0.16, -d * 0.08],
      [0, -d * 0.08]
    ];
  }

  // Planar polygon mesh with EXACT [0..1] centered UVs (fixes Hexagonal & Arch UV bugs permanently!)
  function buildPlanarUVPolygonGeo(THREE, poly2D, zPos) {
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    poly2D.forEach(function (pt) {
      if (pt[0] < minX) minX = pt[0]; if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] < minY) minY = pt[1]; if (pt[1] > maxY) maxY = pt[1];
    });
    var spanX = Math.max(1e-4, maxX - minX);
    var spanY = Math.max(1e-4, maxY - minY);
    var cx = (minX + maxX) * 0.5;
    var cy = (minY + maxY) * 0.5;

    var pos = [cx, cy, zPos || 0];
    var uvs = [0.5, 0.5];
    var idx = [];
    for (var i = 0; i < poly2D.length; i++) {
      var px = poly2D[i][0], py = poly2D[i][1];
      pos.push(px, py, zPos || 0);
      uvs.push((px - minX) / spanX, (py - minY) / spanY);
    }
    for (var k = 0; k < poly2D.length; k++) {
      var kn = (k + 1) % poly2D.length;
      idx.push(0, 1 + k, 1 + kn);
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // =========================================================================
  // 4. 2.5D LIVING PARALLAX RELIEF MESH & 3-LAYER ACRYLIC SHADOWBOX
  // =========================================================================
  function buildParallaxReliefPhotoGeo(THREE, photoCanvas, wMm, hMm, depthMm) {
    var segX = 56, segY = 56;
    var geo = new THREE.PlaneGeometry(wMm, hMm, segX, segY);
    var pos = geo.attributes.position;

    var hmap = null;
    if (hasDomCanvas() && photoCanvas && !photoCanvas.isMock) {
      var sw = segX + 1, sh = segY + 1;
      var sc = document.createElement('canvas');
      sc.width = sw; sc.height = sh;
      var sCtx = sc.getContext('2d');
      sCtx.drawImage(photoCanvas, 0, 0, sw, sh);
      var rgba = sCtx.getImageData(0, 0, sw, sh).data;

      if (root && root.ReliefMeshCore && root.ReliefMeshCore.computeMuseumPortraitDepth) {
        var dOut = root.ReliefMeshCore.computeMuseumPortraitDepth(rgba, sw, sh, {
          convexity: 70, detailBoost: 1.0, contrast: 1.15, smooth: 2, autoMatting: true, mattingStrength: 0.58
        });
        if (dOut && dOut.heights && dOut.heights.length === sw * sh) hmap = dOut.heights;
      }
      if (!hmap) {
        hmap = new Float32Array(sw * sh);
        for (var k = 0; k < sw * sh; k++) {
          hmap[k] = (0.299 * rgba[k * 4] + 0.587 * rgba[k * 4 + 1] + 0.114 * rgba[k * 4 + 2]) / 255;
        }
      }
    }

    for (var i = 0; i < pos.count; i++) {
      var u = (i % (segX + 1)) / segX;
      var v = Math.floor(i / (segX + 1)) / segY;
      var edgeFade = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      edgeFade = Math.min(1, edgeFade * 3.5);
      var hVal = (hmap && Number.isFinite(hmap[i])) ? hmap[i] : 0.5;
      pos.setZ(i, hVal * depthMm * edgeFade);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  function createSubjectCutoutCanvas(photoCanvas) {
    if (!hasDomCanvas() || !photoCanvas || photoCanvas.isMock) return null;
    var w = Math.min(768, photoCanvas.width);
    var h = Math.min(768, Math.round(w * (photoCanvas.height / photoCanvas.width)));
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var ctx = c.getContext('2d');
    ctx.drawImage(photoCanvas, 0, 0, w, h);
    var imgData = ctx.getImageData(0, 0, w, h);
    var rgba = imgData.data;

    // Check if PNG already has transparency
    var hasAlpha = false;
    for (var i = 0; i < w * h; i++) {
      if (rgba[i * 4 + 3] < 220) { hasAlpha = true; break; }
    }

    if (!hasAlpha && root && root.ReliefMeshCore && root.ReliefMeshCore.segmentSubjectEdgeConnected) {
      var mask = root.ReliefMeshCore.segmentSubjectEdgeConnected(rgba, w, h, 0.62);
      var fg = 0;
      for (var k = 0; k < w * h; k++) if (mask[k] > 0.35) fg++;
      if (fg > w * h * 0.06 && fg < w * h * 0.96) {
        for (var k2 = 0; k2 < w * h; k2++) {
          var m = clamp((mask[k2] - 0.18) / 0.52, 0, 1);
          rgba[k2 * 4 + 3] = Math.round(m * 255);
        }
        ctx.putImageData(imgData, 0, 0);
      }
    }
    return c;
  }

  // =========================================================================
  // 5. ENGRAVED 3D BEVELED 2-LINE MUSEUM PLAQUE (FIXED sRGB!)
  // =========================================================================
  function buildMuseumPlaque(THREE, title, subtitle, matType, widthMm, heightMm) {
    var grp = new THREE.Group();
    grp.name = 'Museum_Brass_Plaque';

    var tex = null;
    if (hasDomCanvas()) {
      var c = document.createElement('canvas');
      c.width = 768; c.height = 192;
      var ctx = c.getContext('2d');
      var grad = ctx.createLinearGradient(0, 0, 768, 192);
      if (matType === 'silver') {
        grad.addColorStop(0, '#c6cbd3'); grad.addColorStop(0.4, '#f1f4f8'); grad.addColorStop(1, '#98a1b0');
      } else if (matType === 'obsidian') {
        grad.addColorStop(0, '#181c26'); grad.addColorStop(0.5, '#262d3d'); grad.addColorStop(1, '#10131a');
      } else {
        grad.addColorStop(0, '#b98916'); grad.addColorStop(0.38, '#f8df7c'); grad.addColorStop(1, '#8c640c');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 768, 192);

      var inkCol = matType === 'obsidian' ? '#f3d87c' : (matType === 'silver' ? '#111827' : '#261802');
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, 744, 168);

      ctx.fillStyle = inkCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 42px Georgia, "Times New Roman", serif';
      ctx.fillText(title || 'PolyMorph Gallery', 384, subtitle ? 76 : 96);
      if (subtitle) {
        ctx.font = 'italic 26px Georgia, "Times New Roman", serif';
        ctx.globalAlpha = 0.82;
        ctx.fillText(subtitle, 384, 128);
        ctx.globalAlpha = 1.0;
      }

      tex = new THREE.CanvasTexture(c);
      setTextureSRGB(THREE, tex);
    }

    var baseCol = matType === 'silver' ? 0xd2d7df : (matType === 'obsidian' ? 0x1a1e28 : 0xd4af37);
    var sideMat = new THREE.MeshStandardMaterial({ color: baseCol, metalness: 0.85, roughness: 0.26 });
    var faceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      metalness: matType === 'obsidian' ? 0.35 : 0.78,
      roughness: 0.25
    });

    // Beveled brass plaque body + 4 corner 3D rivets
    var plate = new THREE.Mesh(new THREE.BoxGeometry(widthMm, heightMm, 4.0), [sideMat, sideMat, sideMat, sideMat, faceMat, sideMat]);
    grp.add(plate);

    var rivetGeo = new THREE.CylinderGeometry(1.8, 1.8, 1.6, 12);
    rivetGeo.rotateX(Math.PI / 2);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {
      var r = new THREE.Mesh(rivetGeo, sideMat);
      r.position.set(s[0] * (widthMm * 0.44), s[1] * (heightMm * 0.34), 2.2);
      grp.add(r);
    });

    return grp;
  }

  // =========================================================================
  // 6. SINGLE PANEL ARCHITECTURAL BUILDER (ALL 12 STYLES + SHAPES!)
  // =========================================================================
  function buildSinglePanel(THREE, photoCanvas, panelW, panelH, opts) {
    var style = opts.style || 'museum_frame';
    var shape = opts.shape || 'single';
    var frameColor = opts.frameColor || 'walnut';
    var matColorKey = opts.matColor || 'cream';
    var matPct = clamp(parseFloat(opts.matMarginPercent !== undefined ? opts.matMarginPercent : 8), 0, 22);
    var finish = opts.surfaceFinish || 'smooth';
    var parallaxMode = opts.parallaxMode || 'none';
    var parallaxDepthMm = clamp(parseFloat(opts.parallaxDepthMm || 12), 4, 24);
    var ledColorKey = opts.ledColor || 'warm';
    var polaroidCaption = opts.polaroidCaption || 'Memories • 2026';

    var sub = new THREE.Group();
    sub.name = 'Panel_' + style + '_' + shape;

    var tex = null;
    if (hasDomCanvas() && photoCanvas && !photoCanvas.isMock) {
      tex = new THREE.CanvasTexture(photoCanvas);
      setTextureSRGB(THREE, tex);
    }

    var photoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: finish === 'glossy_glass' ? 0.08 : (finish === 'matte_fineart' ? 0.88 : (finish === 'canvas_linen' ? 0.72 : 0.32)),
      metalness: finish === 'glossy_glass' ? 0.08 : 0.0
    });
    if (finish === 'canvas_linen' || opts.photoFilter === 'oil') {
      photoMat.bumpMap = getLinenBumpTexture(THREE);
      photoMat.bumpScale = 0.65;
    }

    var frameMat = createFrameMaterial(THREE, frameColor);
    var matHex = MAT_COLORS[matColorKey] || MAT_COLORS.cream;
    var matBoardMat = new THREE.MeshStandardMaterial({ color: matHex, roughness: 0.88, metalness: 0.0 });
    var backMat = new THREE.MeshStandardMaterial({ color: 0x1e2026, roughness: 0.78, metalness: 0.06 });
    var glassMat = new THREE.MeshPhysicalMaterial
      ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, roughness: 0.04, metalness: 0.05, clearcoat: 1.0, depthWrite: false })
      : new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.15, roughness: 0.05, depthWrite: false });

    // --- NON-RECTANGULAR ARCHITECTURAL SHAPES (CIRCULAR / ARCH / HEXAGONAL) — REAL 3D! ---
    if (shape === 'circular' || shape === 'hexagonal' || shape === 'arch') {
      var polyInner, polyMatOuter;
      var borderW = Math.max(16, panelW * 0.055);
      var depthMm = Math.max(24, panelW * 0.07);
      var matPad = (style === 'museum_frame' || style === 'ornate_baroque') ? panelW * (matPct / 100) : 0;

      if (shape === 'circular') {
        var r = panelW * 0.5;
        polyInner = makeCirclePolygon(r, 64);
        polyMatOuter = makeCirclePolygon(r + matPad, 64);
      } else if (shape === 'hexagonal') {
        var rh = panelW * 0.5;
        polyInner = makeHexPolygon(rh);
        polyMatOuter = makeHexPolygon(rh + matPad);
      } else {
        var ahw = panelW * 0.5, ahh = Math.max(panelH * 0.5, panelW * 0.62);
        polyInner = makeArchPolygon(ahw, ahh, 36);
        polyMatOuter = makeArchPolygon(ahw + matPad, ahh + matPad, 36);
      }

      // 1. Photo face with exact [0..1] planar UVs
      var pGeo = buildPlanarUVPolygonGeo(THREE, polyInner, 2.0);
      var pMesh = new THREE.Mesh(pGeo, photoMat);
      pMesh.name = 'Artwork_Photo_Face';
      sub.add(pMesh);

      // 2. Mat board (if any)
      if (matPad > 0.5) {
        var mGeo = buildPlanarUVPolygonGeo(THREE, polyMatOuter, 0.5);
        sub.add(new THREE.Mesh(mGeo, matBoardMat));
      }

      // 3. True 3D Swept Mitered Outer Frame Ring (100% closed watertight!)
      var contour = computeMiterContour(polyMatOuter);
      var prof = getMoldingProfile(style, borderW, depthMm);
      var fGeo = buildSweptMiteredFrameGeo(THREE, contour, prof);
      var fMesh = new THREE.Mesh(fGeo, frameMat);
      fMesh.name = 'Frame_Molding_3D';
      fMesh.castShadow = true; fMesh.receiveShadow = true;
      sub.add(fMesh);

      // 4. Solid Backplate closed cleanly behind frame
      var bGeo = buildPlanarUVPolygonGeo(THREE, polyMatOuter, -depthMm * 0.45);
      backMat.side = THREE.DoubleSide;
      sub.add(new THREE.Mesh(bGeo, backMat));

      // 5. Optional subtle Anti-Glare Glass
      if (style === 'museum_frame' || style === 'ornate_baroque' || style === 'crystal_glass') {
        var gGeo = buildPlanarUVPolygonGeo(THREE, polyMatOuter, depthMm * 0.28);
        sub.add(new THREE.Mesh(gGeo, glassMat));
      }

      return sub;
    }

    // --- RECTANGULAR STYLES (ALL 12 ARCHITECTURAL DISPLAY TYPES!) ---
    if (style === 'acrylic_stand') {
      // TRUE CURVED CYLINDRICAL CRYSTAL ACRYLIC TABLE STANDEE + WEIGHTED METAL DOCK!
      var arcR = panelW * 1.45;
      var thetaLen = clamp(panelW / arcR, 0.35, 1.05);
      var curveSegs = 36;
      var photoArc = new THREE.CylinderGeometry(arcR, arcR, panelH, curveSegs, 1, true, -thetaLen * 0.5, thetaLen);
      // Center arc cleanly around Z=0 facing +Z
      photoArc.translate(0, panelH * 0.5 + 14, -arcR);
      // Flip X UV so image reads left-to-right from +Z camera!
      var uvA = photoArc.attributes.uv;
      for (var ui = 0; ui < uvA.count; ui++) uvA.setX(ui, 1.0 - uvA.getX(ui));
      photoMat.side = THREE.DoubleSide;
      var pArcMesh = new THREE.Mesh(photoArc, photoMat);
      pArcMesh.name = 'Curved_Photo_Arc';
      sub.add(pArcMesh);

      // Front polished crystal acrylic shell (+4mm proud)
      var frontArc = new THREE.CylinderGeometry(arcR + 4.5, arcR + 4.5, panelH + 14, curveSegs, 1, true, -(thetaLen + 0.04) * 0.5, thetaLen + 0.04);
      frontArc.translate(0, panelH * 0.5 + 14, -arcR);
      sub.add(new THREE.Mesh(frontArc, glassMat));

      // Weighted brushed-metal curved dock base sitting flush on Y=0!
      var dock = new THREE.Mesh(new THREE.BoxGeometry(panelW * 0.88, 16, Math.max(58, panelW * 0.22)), frameMat);
      dock.position.set(0, 8, -panelW * 0.06);
      dock.castShadow = true; dock.receiveShadow = true;
      sub.add(dock);
      return sub;
    }

    if (style === 'crystal_prism') {
      // SOLID 32MM THICK LUXURY OPTICAL CRYSTAL PHOTO BLOCK (FREESTANDING DESK ART!)
      var blockD = Math.max(28, panelW * 0.14);
      var crystalMat = THREE.MeshPhysicalMaterial
        ? new THREE.MeshPhysicalMaterial({ color: 0xf4faff, transparent: true, opacity: 0.30, roughness: 0.03, metalness: 0.05, clearcoat: 1.0, depthWrite: false })
        : glassMat;
      var photoBack = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), photoMat);
      photoBack.position.set(0, panelH * 0.5, -blockD * 0.44);
      sub.add(photoBack);

      var rearSolid = new THREE.Mesh(new THREE.BoxGeometry(panelW + 6, panelH + 6, 3.0), backMat);
      rearSolid.position.set(0, panelH * 0.5, -blockD * 0.5);
      sub.add(rearSolid);

      var prism = new THREE.Mesh(new THREE.BoxGeometry(panelW + 8, panelH + 8, blockD), crystalMat);
      prism.position.set(0, panelH * 0.5, 0);
      sub.add(prism);

      // Subtle glowing chamfered base rail for crystal desk reflection
      var trim = new THREE.Mesh(new THREE.BoxGeometry(panelW + 10, 4.0, blockD + 2), frameMat);
      trim.position.set(0, 2.0, 0);
      sub.add(trim);
      return sub;
    }

    if (style === 'crystal_glass') {
      // FRAMELESS FLOATING TEMPERED GLASS + 4 REAL THREADED WALL STANDOFF BOLTS (24mm)
      var pad = Math.max(22, panelW * 0.07);
      var gW = panelW + pad * 2, gH = panelH + pad * 2;
      var pMeshC = new THREE.Mesh(
        parallaxMode === 'relief_25d' ? buildParallaxReliefPhotoGeo(THREE, photoCanvas, panelW, panelH, parallaxDepthMm) : new THREE.PlaneGeometry(panelW, panelH),
        photoMat
      );
      pMeshC.position.set(0, gH * 0.5, 22);
      sub.add(pMeshC);

      var glassPanel = new THREE.Mesh(new THREE.BoxGeometry(gW, gH, 6.0), glassMat);
      glassPanel.position.set(0, gH * 0.5, 26);
      sub.add(glassPanel);

      var boltMat = createFrameMaterial(THREE, frameColor === 'black' ? 'silver' : frameColor);
      var barrelGeo = new THREE.CylinderGeometry(7.5, 7.5, 28, 20);
      barrelGeo.rotateX(Math.PI / 2);
      var capGeo = new THREE.CylinderGeometry(9.0, 9.0, 5.0, 20);
      capGeo.rotateX(Math.PI / 2);
      var bx = gW * 0.5 - pad * 0.55;
      var byTop = gH - pad * 0.55, byBot = pad * 0.55;
      [[-bx, byTop], [bx, byTop], [-bx, byBot], [bx, byBot]].forEach(function (pt) {
        var b = new THREE.Mesh(barrelGeo, boltMat);
        b.position.set(pt[0], pt[1], 14);
        var cap = new THREE.Mesh(capGeo, boltMat);
        cap.position.set(pt[0], pt[1], 30.5);
        sub.add(b, cap);
      });
      return sub;
    }

    if (style === 'canvas_wrap') {
      // TRUE 38MM GALLERY-WRAPPED CANVAS W/ MIRRORED EDGE-BLEED ON ALL 4 SIDES + WOODEN STRETCHER BARS!
      var cDepth = Math.max(32, panelW * 0.085);
      var sideL = createEdgeBleedTexture(THREE, photoCanvas, 'left');
      var sideR = createEdgeBleedTexture(THREE, photoCanvas, 'right');
      var sideT = createEdgeBleedTexture(THREE, photoCanvas, 'top');
      var sideB = createEdgeBleedTexture(THREE, photoCanvas, 'bottom');

      var mkEdgeMat = function (t) {
        return new THREE.MeshStandardMaterial({
          color: t ? 0xffffff : 0x222630,
          map: t || null,
          roughness: 0.72,
          metalness: 0.0
        });
      };
      var mats = [mkEdgeMat(sideR), mkEdgeMat(sideL), mkEdgeMat(sideT), mkEdgeMat(sideB), photoMat, backMat];
      var canvasBox = new THREE.Mesh(new THREE.BoxGeometry(panelW, panelH, cDepth), mats);
      canvasBox.position.set(0, panelH * 0.5, cDepth * 0.5);
      canvasBox.castShadow = true; canvasBox.receiveShadow = true;
      sub.add(canvasBox);

      if (parallaxMode === 'relief_25d') {
        var relMesh = new THREE.Mesh(buildParallaxReliefPhotoGeo(THREE, photoCanvas, panelW, panelH, parallaxDepthMm), photoMat);
        relMesh.position.set(0, panelH * 0.5, cDepth + 0.6);
        sub.add(relMesh);
      }

      // Authentic mitered pine stretcher bars visible on back of canvas!
      var woodMat = createFrameMaterial(THREE, 'oak');
      var sbW = Math.max(22, panelW * 0.06);
      var sTop = new THREE.Mesh(new THREE.BoxGeometry(panelW - 10, sbW, 12), woodMat);
      sTop.position.set(0, panelH - sbW * 0.5 - 5, 4);
      var sBot = new THREE.Mesh(new THREE.BoxGeometry(panelW - 10, sbW, 12), woodMat);
      sBot.position.set(0, sbW * 0.5 + 5, 4);
      var sMid = new THREE.Mesh(new THREE.BoxGeometry(sbW * 0.75, panelH - sbW * 2, 10), woodMat);
      sMid.position.set(0, panelH * 0.5, 4);
      sub.add(sTop, sBot, sMid);
      return sub;
    }

    if (style === 'polaroid_easel') {
      // RETRO INSTANT POLAROID ON 3D WOODEN ARTIST MINI-EASEL!
      var pBorder = Math.max(18, panelW * 0.08);
      var pBottom = Math.max(58, panelW * 0.24);
      var cardW = panelW + pBorder * 2;
      var cardH = panelH + pBorder + pBottom;

      var cardGrp = new THREE.Group();
      var paperMat = new THREE.MeshStandardMaterial({ color: 0xfaf8f2, roughness: 0.75, metalness: 0.0 });
      var cardBody = new THREE.Mesh(new THREE.BoxGeometry(cardW, cardH, 4.5), paperMat);
      cardBody.position.set(0, cardH * 0.5, 0);
      cardGrp.add(cardBody);

      var photoP = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), photoMat);
      photoP.position.set(0, pBottom + panelH * 0.5, 2.5);
      cardGrp.add(photoP);

      // Handwritten-style bottom caption texture
      if (hasDomCanvas() && polaroidCaption) {
        var capC = document.createElement('canvas');
        capC.width = 512; capC.height = 96;
        var capCtx = capC.getContext('2d');
        capCtx.fillStyle = '#faf8f2';
        capCtx.fillRect(0, 0, 512, 96);
        capCtx.fillStyle = '#2b2d35';
        capCtx.font = 'italic 34px "Segoe Script", "Brush Script MT", Georgia, serif';
        capCtx.textAlign = 'center';
        capCtx.textBaseline = 'middle';
        capCtx.fillText(polaroidCaption, 256, 48);
        var capTex = setTextureSRGB(THREE, new THREE.CanvasTexture(capC));
        var capMesh = new THREE.Mesh(new THREE.PlaneGeometry(panelW, pBottom * 0.75), new THREE.MeshStandardMaterial({ map: capTex, roughness: 0.8 }));
        capMesh.position.set(0, pBottom * 0.5, 2.5);
        cardGrp.add(capMesh);
      }

      cardGrp.rotation.x = -0.22; // Graceful 12.6° artist easel tilt
      cardGrp.position.set(0, 26, 22);
      sub.add(cardGrp);

      // Wooden A-frame mini tripod easel
      var easelWood = createFrameMaterial(THREE, frameColor === 'black' ? 'oak' : frameColor);
      var legH = cardH * 1.15;
      var legThick = Math.max(9, panelW * 0.038);
      var legL = new THREE.Mesh(new THREE.BoxGeometry(legThick, legH, legThick), easelWood);
      legL.position.set(-cardW * 0.28, legH * 0.48, 0); legL.rotation.z = -0.16; legL.rotation.x = -0.22;
      var legR = new THREE.Mesh(new THREE.BoxGeometry(legThick, legH, legThick), easelWood);
      legR.position.set(cardW * 0.28, legH * 0.48, 0); legR.rotation.z = 0.16; legR.rotation.x = -0.22;
      var legBack = new THREE.Mesh(new THREE.BoxGeometry(legThick, legH * 0.95, legThick), easelWood);
      legBack.position.set(0, legH * 0.46, -cardH * 0.24); legBack.rotation.x = 0.34;
      var ledge = new THREE.Mesh(new THREE.BoxGeometry(cardW * 0.92, legThick, legThick * 2.2), easelWood);
      ledge.position.set(0, 24, 24);
      sub.add(legL, legR, legBack, ledge);
      return sub;
    }

    if (style === 'die_cut') {
      // FULL-COLOR 3D ACRYLIC CUTOUT STANDEE FIGURINE (AUTOMATIC BG REMOVAL + SLOTTED BASE!)
      var cutoutCvs = createSubjectCutoutCanvas(photoCanvas);
      var cutTex = (hasDomCanvas() && cutoutCvs) ? setTextureSRGB(THREE, new THREE.CanvasTexture(cutoutCvs)) : tex;
      var cutMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: cutTex,
        transparent: true,
        alphaTest: 0.32,
        roughness: 0.16,
        metalness: 0.04,
        side: THREE.DoubleSide
      });

      // Double-sided glossy acrylic figurine + crisp inner 5mm translucent edge stack for real 3D thickness!
      var frontFig = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), cutMat);
      frontFig.position.set(0, panelH * 0.5 + 12, 2.5);
      var backFig = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), cutMat);
      backFig.position.set(0, panelH * 0.5 + 12, -2.5);
      var midCore = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), new THREE.MeshStandardMaterial({
        color: 0xf4f8ff,
        map: cutTex,
        transparent: true,
        alphaTest: 0.35,
        roughness: 0.12,
        side: THREE.DoubleSide
      }));
      midCore.position.set(0, panelH * 0.5 + 12, 0);
      sub.add(frontFig, midCore, backFig);

      // Weighted Slotted Display Base (Walnut / Obsidian / Gold)
      var baseR = Math.max(panelW * 0.42, 65);
      var baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 0.92, baseR, 14, 48), frameMat);
      baseMesh.position.set(0, 7, 0);
      baseMesh.castShadow = true; baseMesh.receiveShadow = true;
      var slotRail = new THREE.Mesh(new THREE.BoxGeometry(panelW * 0.65, 8, 12), frameMat);
      slotRail.position.set(0, 15, 0);
      sub.add(baseMesh, slotRail);
      return sub;
    }

    if (style === 'poster') {
      // MAGNETIC WOODEN POSTER HANGER SCROLL (OAK/WALNUT TOP & BOTTOM RAILS + BRAIDED HANGING CORD!)
      var pPoster = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), photoMat);
      photoMat.side = THREE.DoubleSide;
      pPoster.position.set(0, panelH * 0.5 + 20, 4);
      sub.add(pPoster);

      var railMat = createFrameMaterial(THREE, frameColor === 'black' ? 'oak' : frameColor);
      var railH = Math.max(18, panelW * 0.045);
      var railD = 12;
      var topRail = new THREE.Mesh(new THREE.BoxGeometry(panelW + 14, railH, railD), railMat);
      topRail.position.set(0, panelH + 20, 4);
      var botRail = new THREE.Mesh(new THREE.BoxGeometry(panelW + 14, railH, railD), railMat);
      botRail.position.set(0, 20, 4);
      sub.add(topRail, botRail);

      // Braided Hanging Cord Triangle above top rail
      var cordMat = new THREE.MeshStandardMaterial({ color: 0xc2a886, roughness: 0.9 });
      var cordH = Math.max(45, panelW * 0.14);
      var cordLen = Math.hypot(panelW * 0.34, cordH);
      var cordAng = Math.atan2(panelW * 0.34, cordH);
      var cL = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, cordLen, 8), cordMat);
      cL.position.set(-panelW * 0.17, panelH + 20 + cordH * 0.5, 4); cL.rotation.z = -cordAng;
      var cR = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, cordLen, 8), cordMat);
      cR.position.set(panelW * 0.17, panelH + 20 + cordH * 0.5, 4); cR.rotation.z = cordAng;
      sub.add(cL, cR);
      return sub;
    }

    // --- MUSEUM FRAME, ORNATE BAROQUE, FLOATING SHADOWBOX, NEON HALO & PICTURE LIGHT ---
    var isShadowbox = (style === 'floating_shadowbox' || parallaxMode === 'shadowbox_3layer');
    var matRatio = (style === 'floating_shadowbox') ? Math.max(0.06, matPct / 100) : (matPct / 100);
    var matPad = panelW * matRatio;
    var innerW = panelW + matPad * 2;
    var innerH = panelH + matPad * 2;
    var borderW = Math.max(18, panelW * (style === 'ornate_baroque' ? 0.085 : 0.055));
    var depthMm = isShadowbox ? Math.max(46, panelW * 0.10) : Math.max(28, panelW * 0.068);
    var centerY = (innerH + borderW * 2) * 0.5;

    // 1. TRUE 45° MITERED PROFILED FRAME MOLDING
    var rectPoly = makeRectPolygon(innerW * 0.5, innerH * 0.5);
    var frameContour = computeMiterContour(rectPoly);
    var moldingProf = getMoldingProfile(isShadowbox ? 'floating_shadowbox' : style, borderW, depthMm);
    var moldingGeo = buildSweptMiteredFrameGeo(THREE, frameContour, moldingProf);
    var moldingMesh = new THREE.Mesh(moldingGeo, frameMat);
    moldingMesh.position.set(0, centerY, 0);
    moldingMesh.name = 'Frame_Mitered_Molding';
    moldingMesh.castShadow = true; moldingMesh.receiveShadow = true;
    sub.add(moldingMesh);

    // Optional Inner 24K Gold Fillet Liner on Baroque Frame
    if (style === 'ornate_baroque') {
      var filletMat = createFrameMaterial(THREE, 'gold');
      var filletGeo = buildSweptMiteredFrameGeo(THREE, frameContour, [
        [0, depthMm * 0.12], [6, depthMm * 0.12], [6, depthMm * 0.34], [0, depthMm * 0.34]
      ]);
      var filletMesh = new THREE.Mesh(filletGeo, filletMat);
      filletMesh.position.set(0, centerY, 0);
      sub.add(filletMesh);
    }

    // 2. Solid Kraft Backboard + Authentic Sawtooth Hanger on Back
    var backMesh = new THREE.Mesh(new THREE.BoxGeometry(innerW + borderW * 0.8, innerH + borderW * 0.8, 3.0), backMat);
    backMesh.position.set(0, centerY, -depthMm * 0.44);
    sub.add(backMesh);

    var hangerMat = createFrameMaterial(THREE, 'silver');
    var hanger = new THREE.Mesh(new THREE.BoxGeometry(Math.min(54, innerW * 0.25), 9, 2.5), hangerMat);
    hanger.position.set(0, centerY + innerH * 0.46, -depthMm * 0.48 - 1.5);
    sub.add(hanger);

    // 3. Passe-Partout Mat Board + 45° Beveled Inner Window Accent!
    var photoZ = isShadowbox ? 4.0 : 2.0;
    if (matPad > 0.5) {
      var matZ = isShadowbox ? -depthMm * 0.32 : -1.5;
      var matBoard = new THREE.Mesh(new THREE.BoxGeometry(innerW, innerH, 3.0), matBoardMat);
      matBoard.position.set(0, centerY, matZ);
      sub.add(matBoard);

      // Crisp 45-degree white bevel core window framing the photo!
      var bevelMat = new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: 0.65 });
      var pContour = computeMiterContour(makeRectPolygon(panelW * 0.5, panelH * 0.5));
      var bevelGeo = buildSweptMiteredFrameGeo(THREE, pContour, [
        [0, matZ + 1.4], [3.5, matZ + 1.4], [3.5, matZ + 3.6], [0.8, matZ + 3.6]
      ]);
      var bevelMesh = new THREE.Mesh(bevelGeo, bevelMat);
      bevelMesh.position.set(0, centerY, 0);
      sub.add(bevelMesh);
    }

    // 4. Photo Artwork Layer (Standard Flat, 2.5D Living Parallax Relief, or 3-Layer Acrylic Shadowbox!)
    if (parallaxMode === 'shadowbox_3layer') {
      // Layer 1 (Back): Full softly shaded background canvas
      var bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), new THREE.MeshStandardMaterial({
        color: 0xd8dce4, map: tex, roughness: 0.72
      }));
      bgPlane.position.set(0, centerY, -depthMm * 0.24);
      sub.add(bgPlane);

      // Layer 2 (Middle): Floating frosted optical acrylic depth divider
      var midGlass = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), new THREE.MeshStandardMaterial({
        color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.2, depthWrite: false
      }));
      midGlass.position.set(0, centerY, -depthMm * 0.04);
      sub.add(midGlass);

      // Layer 3 (Front): Foreground Subject cutout floating 16mm forward in true 3D parallax!
      var subjCvs = createSubjectCutoutCanvas(photoCanvas);
      var subjTex = (hasDomCanvas() && subjCvs) ? setTextureSRGB(THREE, new THREE.CanvasTexture(subjCvs)) : tex;
      var subjMat = new THREE.MeshStandardMaterial({
        color: 0xffffff, map: subjTex, transparent: true, alphaTest: 0.28, roughness: 0.24
      });
      var subjMesh = new THREE.Mesh(new THREE.PlaneGeometry(panelW * 1.01, panelH * 1.01), subjMat);
      subjMesh.position.set(0, centerY, depthMm * 0.16);
      subjMesh.name = 'Parallax_Foreground_Subject';
      sub.add(subjMesh);
    } else if (parallaxMode === 'relief_25d') {
      var pRel = new THREE.Mesh(buildParallaxReliefPhotoGeo(THREE, photoCanvas, panelW, panelH, parallaxDepthMm), photoMat);
      pRel.position.set(0, centerY, photoZ);
      pRel.name = 'Parallax_25D_Relief_Photo';
      sub.add(pRel);
    } else {
      // Standard Ultra-HD Photo (or Floating Standoff Block in Shadowbox!)
      if (style === 'floating_shadowbox') {
        var riser = new THREE.Mesh(new THREE.BoxGeometry(panelW * 0.86, panelH * 0.86, depthMm * 0.36), backMat);
        riser.position.set(0, centerY, -depthMm * 0.12);
        sub.add(riser);
        photoZ = depthMm * 0.12;
      }
      var pFlat = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), photoMat);
      pFlat.position.set(0, centerY, photoZ);
      pFlat.name = 'Artwork_Photo_Face';
      sub.add(pFlat);
    }

    // 5. Anti-Glare Museum Front Glass (except when 2.5D relief projects past glass!)
    if (parallaxMode !== 'relief_25d') {
      var glassPlane = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerH), glassMat);
      glassPlane.position.set(0, centerY, depthMm * 0.32);
      sub.add(glassPlane);
    }

    // 6. STYLE SPECIAL: Neon / Ambient LED Backlight Halo Frame!
    if (style === 'neon_halo') {
      var ledHex = LED_COLORS[ledColorKey] || LED_COLORS.warm;
      var haloMat = new THREE.MeshStandardMaterial({
        color: ledHex, emissive: new THREE.Color(ledHex), emissiveIntensity: 1.65, roughness: 0.15
      });
      var haloGeo = buildSweptMiteredFrameGeo(THREE, frameContour, [
        [borderW * 0.6, -depthMm * 0.56],
        [borderW * 1.15, -depthMm * 0.56],
        [borderW * 1.15, -depthMm * 0.36],
        [borderW * 0.6, -depthMm * 0.36]
      ]);
      var haloMesh = new THREE.Mesh(haloGeo, haloMat);
      haloMesh.position.set(0, centerY, 0);
      haloMesh.name = 'LED_Backlight_Halo';
      sub.add(haloMesh);
    }

    // 7. STYLE SPECIAL: Articulated Brushed-Brass Museum Picture Lamp!
    if (style === 'picture_light') {
      var brassMat = createFrameMaterial(THREE, 'gold');
      var lampW = Math.min(innerW * 0.62, 340);
      var lampY = centerY + innerH * 0.5 + borderW + 38;
      var lampZ = 88;
      // Cylindrical shade tube
      var shade = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, lampW, 20), brassMat);
      shade.rotation.z = Math.PI * 0.5;
      shade.position.set(0, lampY, lampZ);
      // Warm emissive LED strip underneath shade
      var bulbMat = new THREE.MeshStandardMaterial({ color: '#fff3d4', emissive: new THREE.Color('#ffd380'), emissiveIntensity: 1.8 });
      var bulb = new THREE.Mesh(new THREE.BoxGeometry(lampW * 0.88, 4, 8), bulbMat);
      bulb.position.set(0, lampY - 9, lampZ - 2);
      // Curved bracket arms connecting back to top of frame
      var armGeo = new THREE.CylinderGeometry(3.2, 3.2, 92, 12);
      armGeo.rotateX(Math.PI * 0.5);
      [-lampW * 0.32, lampW * 0.32].forEach(function (ax) {
        var arm = new THREE.Mesh(armGeo, brassMat);
        arm.position.set(ax, lampY - 4, lampZ * 0.5);
        sub.add(arm);
      });
      var mountPlate = new THREE.Mesh(new THREE.BoxGeometry(lampW * 0.72, 16, 8), brassMat);
      mountPlate.position.set(0, lampY - 4, -depthMm * 0.25);
      sub.add(shade, bulb, mountPlate);
    }

    return sub;
  }

  // =========================================================================
  // 7. MASTER PHOTO IN AR ASSEMBLY BUILDER (ALL 8 LAYOUTS + PLAQUE + TRUE 1:1 MM!)
  // =========================================================================
  function buildPhotoARArtwork(THREE, images, opts) {
    var o = opts || {};
    var style = o.style || 'museum_frame';
    var shape = o.shape || 'single'; // 'single','diptych','triptych','pentaptych','gallery_grid','circular','arch','hexagonal'
    var widthCm = clamp(parseFloat(o.widthCm || 50), 15, 220);
    var gapCm = clamp(parseFloat(o.gapCm !== undefined ? o.gapCm : 4), 1, 15);

    var imgList = Array.isArray(images) ? images.filter(Boolean) : (images ? [images] : []);
    var primaryCanvas = processPhotoToCanvas(imgList[0] || null, o);

    var totalW = widthCm * 10.0; // TRUE 1:1 PHYSICAL MILLIMETERS!!
    var aspect = (primaryCanvas.width || 1000) / Math.max(1, primaryCanvas.height || 1000);
    var photoH = totalW / aspect;
    var gapMm = gapCm * 10.0;

    var grp = new THREE.Group();
    grp.name = 'AR_Photo_' + shape + '_' + style;

    if (shape === 'diptych' || shape === 'triptych' || shape === 'pentaptych') {
      var count = shape === 'diptych' ? 2 : (shape === 'triptych' ? 3 : 5);
      var waveHeights = count === 5 ? [0.58, 0.78, 1.0, 0.78, 0.58] : (count === 3 ? [1.0, 1.0, 1.0] : [1.0, 1.0]);
      // Estimate inner photo width so framed panels fit neatly around totalW with guaranteed non-overlapping gaps!
      var matPctFrac = (style === 'canvas_wrap' || style === 'poster') ? 0 : (clamp(parseFloat(o.matMarginPercent !== undefined ? o.matMarginPercent : 8), 0, 22) / 100);
      var overheadScale = 1 + matPctFrac * 2 + (style === 'canvas_wrap' || style === 'poster' ? 0 : 0.14);
      var panelW = Math.max(45, ((totalW - gapMm * (count - 1)) / count) / overheadScale);
      var panelHBase = Math.max(60, (panelW * count) / aspect);

      var builtPanels = [];
      var totalSpanX = 0;
      for (var i = 0; i < count; i++) {
        var sliceH = panelHBase * waveHeights[i];
        var sliceCvs = primaryCanvas;
        if (hasDomCanvas() && !primaryCanvas.isMock) {
          var sw = Math.max(32, Math.floor(primaryCanvas.width / count));
          var sh = Math.max(32, Math.floor(primaryCanvas.height * waveHeights[i]));
          var sy = Math.floor((primaryCanvas.height - sh) * 0.5);
          sliceCvs = document.createElement('canvas');
          sliceCvs.width = sw; sliceCvs.height = sh;
          sliceCvs.getContext('2d').drawImage(primaryCanvas, i * sw, sy, sw, sh, 0, 0, sw, sh);
        }
        var pGrp = buildSinglePanel(THREE, sliceCvs, panelW, sliceH, Object.assign({}, o, { shape: 'single' }));
        pGrp.updateMatrixWorld(true);
        var pBox = new THREE.Box3().setFromObject(pGrp);
        var pSz = new THREE.Vector3(); pBox.getSize(pSz);
        builtPanels.push({ grp: pGrp, w: pSz.x, h: pSz.y, minY: pBox.min.y });
        totalSpanX += pSz.x;
      }
      totalSpanX += gapMm * (count - 1);
      var maxPanelH = builtPanels.reduce(function (m, bp) { return Math.max(m, bp.h); }, 0);
      var cursorX = -totalSpanX * 0.5;
      builtPanels.forEach(function (bp) {
        bp.grp.position.set(cursorX + bp.w * 0.5, (maxPanelH - bp.h) * 0.5 - bp.minY, 0);
        cursorX += bp.w + gapMm;
        grp.add(bp.grp);
      });
    } else if (shape === 'gallery_grid') {
      // 2x2 CURATED MUSEUM GALLERY WALL — measured outer bounds guarantee ZERO frame collision!
      var matPctG = (style === 'canvas_wrap' || style === 'poster') ? 0 : (clamp(parseFloat(o.matMarginPercent !== undefined ? o.matMarginPercent : 8), 0, 22) / 100);
      var ovG = 1 + matPctG * 2 + (style === 'canvas_wrap' || style === 'poster' ? 0 : 0.14);
      var cellW = Math.max(60, ((totalW - gapMm) * 0.5) / ovG);
      var cellH = cellW / clamp(aspect, 0.75, 1.35);
      var gridCells = [];
      for (var g = 0; g < 4; g++) {
        var gSrc = imgList[g] ? processPhotoToCanvas(imgList[g], o) : primaryCanvas;
        var cellGrp = buildSinglePanel(THREE, gSrc, cellW, cellH, Object.assign({}, o, { shape: 'single' }));
        cellGrp.updateMatrixWorld(true);
        var cBox = new THREE.Box3().setFromObject(cellGrp);
        var cSz = new THREE.Vector3(); cBox.getSize(cSz);
        gridCells.push({ grp: cellGrp, w: cSz.x, h: cSz.y, minY: cBox.min.y });
      }
      var colW = Math.max(gridCells[0].w, gridCells[1].w, gridCells[2].w, gridCells[3].w);
      var rowH = Math.max(gridCells[0].h, gridCells[1].h, gridCells[2].h, gridCells[3].h);
      var coords = [
        [-(colW + gapMm) * 0.5, rowH + gapMm],
        [+(colW + gapMm) * 0.5, rowH + gapMm],
        [-(colW + gapMm) * 0.5, 0],
        [+(colW + gapMm) * 0.5, 0]
      ];
      for (var g2 = 0; g2 < 4; g2++) {
        gridCells[g2].grp.position.set(coords[g2][0], coords[g2][1] - gridCells[g2].minY, 0);
        grp.add(gridCells[g2].grp);
      }
    } else {
      var single = buildSinglePanel(THREE, primaryCanvas, totalW, photoH, o);
      grp.add(single);
    }

    // Center artwork X/Z cleanly & ground bottom edge at Y=0
    grp.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(grp);
    if (!box.isEmpty()) {
      var cen = new THREE.Vector3();
      box.getCenter(cen);
      grp.children.forEach(function (ch) {
        ch.position.x -= cen.x;
        ch.position.y -= box.min.y;
        ch.position.z -= cen.z;
      });
    }

    // Engraved 2-Line 3D Museum Brass / Silver / Obsidian Plaque (physically mounted at lower center!)
    if (o.hasPlaque) {
      grp.updateMatrixWorld(true);
      var aBox = new THREE.Box3().setFromObject(grp);
      var sz = new THREE.Vector3(); aBox.getSize(sz);
      var pW = clamp(sz.x * 0.36, 110, 260);
      var pH = clamp(pW * 0.24, 28, 56);
      var plaque = buildMuseumPlaque(THREE, o.plaqueText || 'PolyMorph Gallery', o.plaqueSubtitle || 'Edition • 2026', o.plaqueMaterial || 'gold', pW, pH);
      // Mounted flush on bottom molding rail (or slightly below with standoff spacers!)
      plaque.position.set(0, pH * 0.42, aBox.max.z + 2.5);
      grp.add(plaque);
    }

    grp.updateMatrixWorld(true);
    var finalBox = new THREE.Box3().setFromObject(grp);
    var finalSize = new THREE.Vector3();
    finalBox.getSize(finalSize);

    // Smart AR Placement & True 1:1 Scale Contract for studiosProBridge.js -> AR Viewer!
    var isFloor = !!FLOOR_STYLES[style];
    var placement = o.placementOverride === 'wall' ? 'wall'
      : (o.placementOverride === 'floor' ? 'floor' : (isFloor ? 'floor' : 'wall'));

    grp.userData.isPhotoARModel = true;
    grp.userData.arPlacement = placement;
    grp.userData.arAutoScale = 'fixed';
    grp.userData.physicalDimsMm = {
      x: Math.round(finalSize.x * 10) / 10,
      y: Math.round(finalSize.y * 10) / 10,
      z: Math.round(finalSize.z * 10) / 10
    };

    return {
      group: grp,
      dimsMm: grp.userData.physicalDimsMm,
      placement: placement,
      aspect: aspect
    };
  }

  // =========================================================================
  // 8. VIRTUAL INTERIOR ROOM SCALE PREVIEW STAGE (100% PREVIEW-ONLY!)
  // =========================================================================
  function buildVirtualRoomStage(THREE, dimsMm, opts) {
    var o = opts || {};
    var roomMode = o.roomPreset || 'living_room'; // 'living_room', 'gallery', 'loft_brick', 'oak_desk', 'none'
    if (roomMode === 'none') return null;

    var wallHex = o.wallColor || '#ece9e1';
    var grp = new THREE.Group();
    grp.name = 'Virtual_Room_Scale_Stage_PreviewOnly';
    grp.userData.isPreviewOnly = true;
    grp.userData.isHelper = true;

    var wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.90, metalness: 0.0 });
    if (roomMode === 'loft_brick') {
      var bTex = getBrickWallTexture(THREE);
      wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: bTex, roughness: 0.88, metalness: 0.04 });
    }
    var floorMat = createFrameMaterial(THREE, roomMode === 'loft_brick' ? 'black' : 'oak');
    var trimMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.65 });

    var artH = dimsMm.y || 500;
    var artZBack = -(dimsMm.z || 35) * 0.5 - 6;

    if (roomMode === 'oak_desk') {
      // Scandinavian Warm Oak Tabletop directly under the artwork (Y=0)!
      var deskTop = new THREE.Mesh(new THREE.BoxGeometry(1500, 36, 720), createFrameMaterial(THREE, 'oak'));
      deskTop.position.set(0, -18, 120);
      deskTop.receiveShadow = true;
      var wallD = new THREE.Mesh(new THREE.BoxGeometry(2200, 1400, 24), wallMat);
      wallD.position.set(0, 680, -240);
      wallD.receiveShadow = true;
      grp.add(deskTop, wallD);
      return grp;
    }

    // Wall-mounted Gallery / Living Room / Brick Loft Stage (compact architectural proportions!)
    var wallW = Math.max(2600, dimsMm.x * 2.1);
    var wallH = 2200;
    // Place floor cleanly so sofa backrest sits ~200mm below artwork bottom (Architectural Digest proportion!)
    var floorY = -960;

    var wallMesh = new THREE.Mesh(new THREE.BoxGeometry(wallW, wallH, 30), wallMat);
    wallMesh.position.set(0, floorY + wallH * 0.5, artZBack - 15);
    wallMesh.receiveShadow = true;
    grp.add(wallMesh);

    var floorMesh = new THREE.Mesh(new THREE.BoxGeometry(wallW, 24, 1150), floorMat);
    floorMesh.position.set(0, floorY - 12, artZBack + 560);
    floorMesh.receiveShadow = true;
    grp.add(floorMesh);

    var baseboard = new THREE.Mesh(new THREE.BoxGeometry(wallW, 95, 16), trimMat);
    baseboard.position.set(0, floorY + 47.5, artZBack + 8);
    grp.add(baseboard);

    if (roomMode === 'living_room') {
      // REAL 2200mm (2.2m) MODERN DESIGNER SOFA FOR INSTANT HUMAN SCALE REFERENCE!
      var sofaMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.88, metalness: 0.02 });
      var pillowMat1 = new THREE.MeshStandardMaterial({ color: 0xc97b5d, roughness: 0.85 });
      var pillowMat2 = new THREE.MeshStandardMaterial({ color: 0xdccbb5, roughness: 0.85 });
      var legMat = createFrameMaterial(THREE, 'walnut');

      var sofaZ = artZBack + 440;
      var sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2200, 230, 840), sofaMat);
      sofaBase.position.set(0, floorY + 235, sofaZ);
      var sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2200, 420, 190), sofaMat);
      sofaBack.position.set(0, floorY + 540, sofaZ - 325);
      // 3 Seat cushions + 2 Armrests
      for (var c = -1; c <= 1; c++) {
        var cush = new THREE.Mesh(new THREE.BoxGeometry(660, 130, 680), sofaMat);
        cush.position.set(c * 675, floorY + 410, sofaZ + 65);
        grp.add(cush);
      }
      [-1035, 1035].forEach(function (ax) {
        var arm = new THREE.Mesh(new THREE.BoxGeometry(140, 380, 840), sofaMat);
        arm.position.set(ax, floorY + 440, sofaZ);
        grp.add(arm);
      });
      // Accent throw pillows
      var p1 = new THREE.Mesh(new THREE.BoxGeometry(360, 320, 110), pillowMat1);
      p1.position.set(-760, floorY + 610, sofaZ - 170); p1.rotation.z = 0.14;
      var p2 = new THREE.Mesh(new THREE.BoxGeometry(340, 300, 105), pillowMat2);
      p2.position.set(760, floorY + 600, sofaZ - 170); p2.rotation.z = -0.12;
      // 4 Tapered walnut legs
      [[-980, -340], [980, -340], [-980, 340], [980, 340]].forEach(function (lp) {
        var leg = new THREE.Mesh(new THREE.CylinderGeometry(24, 15, 125, 12), legMat);
        leg.position.set(lp[0], floorY + 62.5, sofaZ + lp[1]);
        grp.add(leg);
      });
      grp.add(sofaBase, sofaBack, p1, p2);
    }

    return grp;
  }

  // =========================================================================
  // 9. BONUS WORLD-FIRST: 100% WATERTIGHT 3D-PRINTABLE EMPTY PHYSICAL FRAME (.STL)
  //    Uses authentic multi-stepped Gallery / Baroque / Shadowbox molding profile
  //    with a real stepped rear photo rabbet pocket (prints flat on Z=0, zero supports!)
  // =========================================================================
  function buildPrintableFrameSTLGeometry(THREE, opts) {
    var o = opts || {};
    var shape = o.shape || 'single';
    var style = o.style || 'museum_frame';
    var widthMm = clamp(parseFloat(o.widthCm || 20) * 10, 80, 280);
    var aspect = clamp(parseFloat(o.aspect || 0.8), 0.4, 2.5);
    var heightMm = widthMm / aspect;
    var borderW = Math.max(15, widthMm * (style === 'ornate_baroque' ? 0.11 : 0.085));
    var depthMm = Math.max(14, Math.min(26, widthMm * 0.095));

    var poly;
    if (shape === 'circular') poly = makeCirclePolygon(widthMm * 0.5, 64);
    else if (shape === 'hexagonal') poly = makeHexPolygon(widthMm * 0.5);
    else if (shape === 'arch') poly = makeArchPolygon(widthMm * 0.5, Math.max(heightMm * 0.5, widthMm * 0.62), 36);
    else poly = makeRectPolygon(widthMm * 0.5, heightMm * 0.5);

    // Closed CCW sculpted molding profile lying flat on Z=0 back with stepped 4.5mm rear rabbet!
    var rabbetW = Math.min(6.5, borderW * 0.34);
    var rabbetD = Math.min(6.0, depthMm * 0.38);
    var profile;
    if (style === 'ornate_baroque') {
      profile = [
        [rabbetW, 0],
        [borderW, 0],
        [borderW, depthMm * 0.62],
        [borderW * 0.90, depthMm * 0.86],
        [borderW * 0.72, depthMm * 1.00],
        [borderW * 0.54, depthMm * 0.78],
        [borderW * 0.34, depthMm * 0.92],
        [borderW * 0.16, depthMm * 0.66],
        [0, depthMm * 0.74],
        [0, rabbetD],
        [rabbetW, rabbetD]
      ];
    } else {
      // Classic Stepped Architectural Museum Gallery Molding + Chamfered Outer Edge + Rear Rabbet
      profile = [
        [rabbetW, 0],
        [borderW, 0],
        [borderW, depthMm * 0.78],
        [borderW * 0.86, depthMm * 1.00],
        [borderW * 0.42, depthMm * 1.00],
        [borderW * 0.30, depthMm * 0.76],
        [0, depthMm * 0.76],
        [0, rabbetD],
        [rabbetW, rabbetD]
      ];
    }

    var contour = computeMiterContour(poly);
    var geo = buildSweptMiteredFrameGeo(THREE, contour, profile);
    return geo;
  }

  // =========================================================================
  // 10. 100% WATERTIGHT 3D-PRINTABLE FRAMED PHOTO BAS-RELIEF PLAQUE (.STL)
  //     Sculpts the user's ACTUAL uploaded photo in high-detail 3D bas-relief
  //     seamlessly integrated inside a stepped architectural museum frame!
  //     (Single manifold solid: 0 open edges, 0 non-manifold edges, prints flat on Z=0!)
  // =========================================================================
  function buildPrintableReliefPlaqueSTLGeometry(THREE, imgOrCanvas, opts) {
    var o = opts || {};
    var style = o.style || 'museum_frame';
    var photoCvs = (imgOrCanvas && imgOrCanvas.isMock) ? imgOrCanvas : processPhotoToCanvas(imgOrCanvas, o);
    var aspect = (photoCvs.width || 800) / Math.max(1, photoCvs.height || 800);
    var outerW = clamp(parseFloat(o.widthCm || 18) * 10, 90, 220);
    var outerH = clamp(outerW / aspect, 70, 240);

    var nx = clamp(Math.round(o.resolution || 144), 48, 180);
    var ny = clamp(Math.round(nx / clamp(aspect, 0.55, 1.85)), 48, 180);

    var frameFracX = (style === 'ornate_baroque') ? 0.105 : 0.085;
    var frameFracY = frameFracX * (outerW / outerH);
    var matFrac = clamp(parseFloat(o.matMarginPercent !== undefined ? o.matMarginPercent : 6), 0, 14) / 100 * 0.55;
    var innerMinU = frameFracX + matFrac;
    var innerMaxU = 1.0 - innerMinU;
    var innerMinV = frameFracY + matFrac * (outerW / outerH);
    var innerMaxV = 1.0 - innerMinV;

    // Sample grayscale luminance of the photo inside the inner window
    var lum = new Float32Array((nx + 1) * (ny + 1));
    if (hasDomCanvas() && photoCvs && !photoCvs.isMock) {
      var off = document.createElement('canvas');
      off.width = nx + 1; off.height = ny + 1;
      var octx = off.getContext('2d');
      octx.drawImage(photoCvs, 0, 0, nx + 1, ny + 1);
      var rgba = octx.getImageData(0, 0, nx + 1, ny + 1).data;
      for (var k = 0; k < lum.length; k++) {
        var r = rgba[k * 4], g = rgba[k * 4 + 1], b = rgba[k * 4 + 2];
        lum[k] = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0;
      }
    } else {
      for (var j0 = 0; j0 <= ny; j0++) {
        for (var i0 = 0; i0 <= nx; i0++) {
          var uu = i0 / nx - 0.5, vv = j0 / ny - 0.5;
          lum[j0 * (nx + 1) + i0] = clamp(0.85 - Math.hypot(uu, vv) * 1.4, 0.1, 1.0);
        }
      }
    }

    // Gentle 2-pass smoothing + subtle local detail boost so fur/faces sculpt cleanly on FDM/SLA!
    var W1 = nx + 1, H1 = ny + 1;
    var smooth = new Float32Array(lum.length);
    for (var y = 0; y < H1; y++) {
      for (var x = 0; x < W1; x++) {
        var sum = 0, wsum = 0;
        for (var dy = -1; dy <= 1; dy++) {
          var yy = clamp(y + dy, 0, H1 - 1);
          for (var dx = -1; dx <= 1; dx++) {
            var xx = clamp(x + dx, 0, W1 - 1);
            var wt = (dx === 0 && dy === 0) ? 4 : ((dx === 0 || dy === 0) ? 2 : 1);
            sum += lum[yy * W1 + xx] * wt; wsum += wt;
          }
        }
        smooth[y * W1 + x] = sum / wsum;
      }
    }

    var baseZ = 3.2;       // Solid print-bed backing plate
    var matZ = 4.0;        // Raised recessed passe-partout mat plateau
    var reliefDepth = 4.4; // Crisp 3D photo sculptural height
    var framePeakZ = 10.6; // Raised museum gallery molding proud of photo!

    var topZ = new Float32Array(W1 * H1);
    for (var y2 = 0; y2 < H1; y2++) {
      var v = y2 / ny; // 0 = top, 1 = bottom
      for (var x2 = 0; x2 < W1; x2++) {
        var u = x2 / nx;
        // Distance to outer border in normalized frame units [0..1]
        var dfx = Math.min(u, 1.0 - u) / frameFracX;
        var dfy = Math.min(v, 1.0 - v) / frameFracY;
        var df = Math.min(dfx, dfy);

        if (df < 1.0) {
          // Sculpted stepped museum / ornate baroque frame molding!
          var mH;
          if (style === 'ornate_baroque') {
            mH = baseZ + (framePeakZ - baseZ) * (0.58 + 0.30 * Math.sin(df * Math.PI) + 0.14 * Math.sin(df * Math.PI * 3.0));
          } else {
            // Classic stepped architectural gallery frame: outer chamfer + flat gallery crest + inner step
            if (df < 0.18) mH = baseZ + (framePeakZ - baseZ) * (0.62 + 0.38 * (df / 0.18));
            else if (df < 0.62) mH = framePeakZ;
            else if (df < 0.78) mH = framePeakZ - (framePeakZ - (matZ + 2.6)) * ((df - 0.62) / 0.16);
            else mH = matZ + 2.6;
          }
          topZ[y2 * W1 + x2] = mH;
        } else if (u < innerMinU || u > innerMaxU || v < innerMinV || v > innerMaxV) {
          // Crisp passe-partout mat surround with inner bevel down to photo
          topZ[y2 * W1 + x2] = matZ;
        } else {
          // Map photo cleanly inside [innerMin..innerMax] with soft border feather
          var pu = clamp((u - innerMinU) / Math.max(0.01, innerMaxU - innerMinU), 0, 1);
          var pv = clamp((v - innerMinV) / Math.max(0.01, innerMaxV - innerMinV), 0, 1);
          var px = Math.min(nx, Math.round(pu * nx));
          var py = Math.min(ny, Math.round(pv * ny));
          var baseL = smooth[py * W1 + px];
          var detail = clamp((lum[py * W1 + px] - baseL) * 1.35, -0.18, 0.18);
          var hVal = clamp(baseL + detail, 0, 1);
          var edgeDist = Math.min(pu, 1 - pu, pv, 1 - pv);
          var feather = clamp(edgeDist / 0.025, 0, 1);
          topZ[y2 * W1 + x2] = matZ + (0.4 + hVal * reliefDepth) * feather;
        }
      }
    }

    // Build 100% Watertight Dual-Surface Solid (Top Sculpted Surface + Flat Z=0 Back + 4 Stitched Outer Walls)
    var numTop = W1 * H1;
    var pos = new Float32Array(numTop * 2 * 3);
    for (var y3 = 0; y3 < H1; y3++) {
      var wy = (0.5 - y3 / ny) * outerH + outerH * 0.5;
      for (var x3 = 0; x3 < W1; x3++) {
        var wx = (x3 / nx - 0.5) * outerW;
        var vi = y3 * W1 + x3;
        // Front sculpted vertex
        pos[vi * 3] = wx; pos[vi * 3 + 1] = wy; pos[vi * 3 + 2] = topZ[vi];
        // Back flat vertex (Z = 0)
        var bi = numTop + vi;
        pos[bi * 3] = wx; pos[bi * 3 + 1] = wy; pos[bi * 3 + 2] = 0.0;
      }
    }

    var idx = [];
    // Front & back grids (CCW outward!)
    for (var gy = 0; gy < ny; gy++) {
      for (var gx = 0; gx < nx; gx++) {
        var a = gy * W1 + gx, b = a + 1, c = a + W1, d = c + 1;
        // Front (+Z): (a, c, b), (b, c, d)
        idx.push(a, c, b,  b, c, d);
        // Back (-Z): reversed
        var ba = numTop + a, bb = numTop + b, bc = numTop + c, bd = numTop + d;
        idx.push(ba, bb, bc,  bb, bd, bc);
      }
    }
    // 4 Stitched watertight outer perimeter walls
    for (var x4 = 0; x4 < nx; x4++) {
      // Top edge (gy=0, normal +Y)
      var t0 = x4, t1 = x4 + 1;
      idx.push(t0, t1, numTop + t1,  t0, numTop + t1, numTop + t0);
      // Bottom edge (gy=ny, normal -Y)
      var b0 = ny * W1 + x4, b1 = b0 + 1;
      idx.push(b0, numTop + b1, b1,  b0, numTop + b0, numTop + b1);
    }
    for (var y4 = 0; y4 < ny; y4++) {
      // Left edge (gx=0, normal -X)
      var l0 = y4 * W1, l1 = (y4 + 1) * W1;
      idx.push(l0, numTop + l1, l1,  l0, numTop + l0, numTop + l1);
      // Right edge (gx=nx, normal +X)
      var r0 = y4 * W1 + nx, r1 = (y4 + 1) * W1 + nx;
      idx.push(r0, r1, numTop + r1,  r0, numTop + r1, numTop + r0);
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  return {
    FRAME_FINISHES: FRAME_FINISHES,
    MAT_COLORS: MAT_COLORS,
    LED_COLORS: LED_COLORS,
    createCuratedSampleCanvas: createCuratedSampleCanvas,
    processPhotoToCanvas: processPhotoToCanvas,
    buildPhotoARArtwork: buildPhotoARArtwork,
    buildVirtualRoomStage: buildVirtualRoomStage,
    buildPrintableFrameSTLGeometry: buildPrintableFrameSTLGeometry,
    buildPrintableReliefPlaqueSTLGeometry: buildPrintableReliefPlaqueSTLGeometry
  };
}));
