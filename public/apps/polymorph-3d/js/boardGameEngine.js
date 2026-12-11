/**
 * PolyMorph 3D Studio — World-Class Board Game & Polyhedral Dice Studio Engine v4.0
 * ----------------------------------------------------------------------------------
 * Built on DiceGeometryCore + ReliefMeshCore:
 * - Default Showcase: D20 Icosahedron RPG Die in Swirled Marbled Resin with 24K Gold Engraved Numbers!
 * - ALL 8 True Watertight Polyhedral Dice: D4, D4 Crystal/Shard (Anti-Caltrop), D6 (Recessed Pips /
 *   Numerals / Fudge / Custom Words), D8, D10 (Real Planar Pentagonal Trapezohedron), D% Percentile,
 *   D12, D20 (Standard RPG Balanced & MTG Spindown), PLUS Full 7-Piece RPG Set Showcase!
 * - Real Analytical Chamfer (0.0mm Sharp-Edge Resin Master -> 3.0mm Casino Rounded)
 * - Real Physical Inward SDF Engraving (5 RPG Fonts, 6./9. Disambiguation, 12 Nat-20 Icons + PNG Upload)
 * - Real Volumetric Center-of-Mass Fairness Analyzer + 1-Click Auto-Balance Depth Compensation
 * - Optional 1-Click SLA Resin Master Fin Supports (DiceMaker style)
 * - 8 Genuine Procedural PBR Tabletop Materials (Swirled Marbled Resin, Cast Brass Gold, Crimson Dragon
 *   Gemstone, Obsidian Magma, Emissive Neon Glow, Carved Walnut Hardwood, Galaxy Nebula, Ice Crystal)
 * - Real Physics Tumble, Elastic Bounce & Flat-Face Landing Roller with Real Result Readout & History!
 * - Complete Tabletop Ecosystem: 6 Watertight RPG Meeples, 6 Sculpted 3D Catan Biomes w/ 25mm Token Seat,
 *   True 1-inch/2-inch Modular D&D Dungeon Tiles w/ Real Recessed Underside Magnet Pockets, Hexagonal
 *   Magnetic Dice Vault (Box + Lid), and Support-Free Printable Spiral Dice Tower!
 * - True 7-Piece RPG Set (.ZIP), Bambu AMS 2-Color (.3MF), Watertight (.STL), (.GLB), Standalone (HTML).
 */
(function () {
  'use strict';

  var currentBoardGameMesh = null;
  var currentLandingFaces = [];
  var currentRollDieTarget = null;
  var currentRollOffsetY = 0;
  var customLogoImg = null;
  var rollHistory = [];
  var debounceTimer = null;
  var textureCache = {};

  function el(id) { return document.getElementById(id); }
  function showMsg(msg, type) {
    if (typeof window.showToast === 'function') window.showToast(msg, type || 'info');
    else console.log('[BoardGame]', msg);
  }
  function setLoading(on, txt) {
    var ov = el('loading-overlay'), lb = el('loading-text');
    if (!ov) return;
    ov.classList.toggle('visible', !!on);
    if (lb && txt) lb.textContent = txt;
  }

  function pushModel(mesh, name, preserveCamera) {
    currentBoardGameMesh = mesh;
    var v = window.__polymorphViewer || window.Viewer;
    if (typeof window.__polymorphSetModel === 'function') {
      window.__polymorphSetModel(mesh, name, { preserveCamera: !!preserveCamera });
    } else if (v && typeof v.setModel === 'function') {
      v.setModel(mesh, { preserveCamera: !!preserveCamera });
    }
    updateWeightCard(mesh);
  }

  // =========================================================================
  // 1. GENUINE PROCEDURAL PBR MATERIAL GENERATOR (NO FLAT ORANGE PLASTIC!)
  // =========================================================================
  function pseudoNoise2D(x, y) {
    var s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  function smoothNoise(x, y) {
    var ix = Math.floor(x), iy = Math.floor(y);
    var fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    var a = pseudoNoise2D(ix, iy), b = pseudoNoise2D(ix + 1, iy);
    var c = pseudoNoise2D(ix, iy + 1), d = pseudoNoise2D(ix + 1, iy + 1);
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }

  function fbm(x, y) {
    var v = 0, amp = 0.5;
    for (var i = 0; i < 4; i++) {
      v += smoothNoise(x, y) * amp;
      x *= 2.05; y *= 2.05; amp *= 0.5;
    }
    return v;
  }

  function getProceduralTexture(styleKey) {
    if (textureCache[styleKey]) return textureCache[styleKey];
    if (typeof document === 'undefined' || !window.THREE) return null;

    var S = 256;
    var c = document.createElement('canvas');
    c.width = c.height = S;
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(S, S);
    var d = img.data;

    for (var y = 0; y < S; y++) {
      for (var x = 0; x < S; x++) {
        var u = x / S, v = y / S;
        var idx = (y * S + x) * 4;
        var r = 240, g = 240, b = 240;

        if (styleKey === 'marble') {
          // Luxury Swirled Sapphire-Teal & Pearl-Ivory Resin Marble Veins!
          var qx = fbm(u * 3.5, v * 3.5);
          var qy = fbm(u * 3.5 + 5.2, v * 3.5 + 1.3);
          var swirl = Math.sin((u * 4.5 + v * 3.0 + qx * 3.8 + qy * 2.2) * Math.PI);
          var vein = Math.pow(Math.abs(swirl), 0.55);
          var goldWisp = Math.pow(Math.max(0, 1 - Math.abs(swirl) * 6.5), 2.0);
          r = Math.round(135 + 112 * vein + 40 * goldWisp);
          g = Math.round(155 + 95 * vein + 28 * goldWisp);
          b = Math.round(182 + 70 * vein - 25 * goldWisp);
        } else if (styleKey === 'dragon') {
          // Deep Crimson Ruby Swirl with Molten Ember Veins
          var dq = fbm(u * 4.2, v * 4.2);
          var dv = Math.pow(Math.abs(Math.sin((u * 5 + dq * 4.5) * Math.PI)), 0.65);
          r = Math.round(170 + 82 * dv);
          g = Math.round(35 + 75 * dv);
          b = Math.round(45 + 45 * dv);
        } else if (styleKey === 'wood') {
          // Authentic Carved Walnut Hardwood Grain & Rings
          var wn = fbm(u * 3.0, v * 12.0);
          var rings = Math.sin((u * 14 + wn * 2.6) * Math.PI * 2) * 0.5 + 0.5;
          r = Math.round(132 + 78 * rings);
          g = Math.round(92 + 64 * rings);
          b = Math.round(58 + 44 * rings);
        } else if (styleKey === 'galaxy') {
          // Cosmic Nebula Swirls + Shimmering Starlight Specks
          var gn = fbm(u * 4.0, v * 4.0);
          var star = pseudoNoise2D(x * 1.7, y * 1.7) > 0.992 ? 1.0 : 0.0;
          r = Math.round(70 + 135 * gn + 150 * star);
          g = Math.round(55 + 95 * gn * gn + 155 * star);
          b = Math.round(135 + 115 * gn + 120 * star);
        } else if (styleKey === 'obsidian') {
          // Volcanic Obsidian Subtle Sheen Variation
          var on = fbm(u * 5.0, v * 5.0);
          var sheen = Math.round(150 + 95 * on);
          r = sheen; g = sheen; b = Math.min(255, sheen + 14);
        } else {
          // Subtle micro-brushed sheen for Gold / Glow / Ice
          var bn = 0.88 + 0.12 * fbm(u * 8.0, v * 2.0);
          r = g = b = Math.round(255 * bn);
        }

        d[idx] = Math.min(255, Math.max(0, r));
        d[idx + 1] = Math.min(255, Math.max(0, g));
        d[idx + 2] = Math.min(255, Math.max(0, b));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    var tex = new window.THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = window.THREE.RepeatWrapping;
    textureCache[styleKey] = tex;
    return tex;
  }

  var STYLE_PRESETS = {
    marble:   { body: [0.16, 0.34, 0.58], ink: [0.99, 0.82, 0.28], rough: 0.14, metal: 0.10, clearcoat: 0.92, emissive: 0x000000, label: 'Swirled Marbled Resin + 24K Gold Ink' },
    gold:     { body: [0.94, 0.74, 0.24], ink: [0.08, 0.09, 0.14], rough: 0.18, metal: 0.94, clearcoat: 0.25, emissive: 0x000000, label: 'Luxury Cast Brass Gold + Obsidian Ink' },
    dragon:   { body: [0.68, 0.10, 0.15], ink: [0.99, 0.84, 0.32], rough: 0.12, metal: 0.28, clearcoat: 0.95, emissive: 0x1a0304, label: 'Crimson Dragon Gemstone + Gold Ink' },
    obsidian: { body: [0.10, 0.11, 0.16], ink: [1.00, 0.42, 0.08], rough: 0.10, metal: 0.72, clearcoat: 0.88, emissive: 0x000000, label: 'Volcanic Obsidian + Molten Magma Ink' },
    glow:     { body: [0.06, 0.72, 0.56], ink: [0.82, 1.00, 0.96], rough: 0.20, metal: 0.14, clearcoat: 0.70, emissive: 0x064e3b, label: 'Bioluminescent Neon Glow' },
    wood:     { body: [0.56, 0.35, 0.18], ink: [0.96, 0.84, 0.52], rough: 0.64, metal: 0.04, clearcoat: 0.15, emissive: 0x000000, label: 'Carved Walnut Hardwood + Brass Inlay' },
    galaxy:   { body: [0.24, 0.14, 0.48], ink: [0.95, 0.88, 1.00], rough: 0.12, metal: 0.22, clearcoat: 0.96, emissive: 0x100824, label: 'Cosmic Nebula Glitter Resin' },
    ice:      { body: [0.66, 0.88, 0.98], ink: [0.08, 0.18, 0.34], rough: 0.10, metal: 0.08, clearcoat: 0.95, emissive: 0x041a26, label: 'Frosted Glacial Crystal' }
  };

  function makeDieMaterial(styleKey, useCustomColors) {
    var T = window.THREE;
    var def = STYLE_PRESETS[styleKey] || STYLE_PRESETS.marble;
    var tex = getProceduralTexture(styleKey);
    var matOpts = {
      color: 0xffffff,
      vertexColors: true,
      roughness: def.rough,
      metalness: def.metal,
      side: T.FrontSide
    };
    if (tex && !useCustomColors) matOpts.map = tex;
    if (def.emissive) {
      matOpts.emissive = new T.Color(def.emissive);
      matOpts.emissiveIntensity = (styleKey === 'glow') ? 0.55 : 0.25;
    }
    if (def.clearcoat > 0.3 && typeof T.MeshPhysicalMaterial === 'function') {
      matOpts.clearcoat = def.clearcoat;
      matOpts.clearcoatRoughness = 0.12;
      return new T.MeshPhysicalMaterial(matOpts);
    }
    return new T.MeshStandardMaterial(matOpts);
  }

  function resolveBodyAndInkRgb(p) {
    var def = STYLE_PRESETS[p.style] || STYLE_PRESETS.marble;
    if (p.useCustomColors && window.THREE) {
      var cb = new window.THREE.Color(p.customBodyHex || '#2563eb');
      var ci = new window.THREE.Color(p.customInkHex || '#fbbf24');
      return { body: [cb.r, cb.g, cb.b], ink: [ci.r, ci.g, ci.b] };
    }
    return { body: def.body.slice(), ink: def.ink.slice() };
  }

  // =========================================================================
  // 2. SINGLE DIE BUILDER & FULL 7-PIECE RPG SET SHOWCASE BUILDER
  // =========================================================================
  function createSingleDieGroup(type, p) {
    var T = window.THREE;
    var DCore = window.DiceGeometryCore;
    var rgb = resolveBodyAndInkRgb(p);
    var customLabels = (p.customWords && p.customWords.trim())
      ? p.customWords.split(',').map(function (s) { return s.trim(); }).filter(Boolean)
      : null;

    var res = DCore.buildWatertightPolyhedralDie(T, {
      type: type,
      size: p.size,
      inset: p.inset,
      chamfer: p.chamfer,
      fontStyle: p.fontStyle,
      mark69: p.mark69,
      mark69Style: p.mark69Style,
      layout: p.layout,
      d6Mode: p.d6Mode,
      highFaceIcon: p.highFaceIcon,
      customLogoImg: customLogoImg,
      customLabels: customLabels,
      autoBalance: p.autoBalance,
      bodyRgb: rgb.body,
      inkRgb: rgb.ink,
      subdivs: p.subdivs || (type === 'd20' ? 16 : (type === 'd6' ? 22 : 18))
    });

    var mat = makeDieMaterial(p.style, p.useCustomColors);
    var dieMesh = new T.Mesh(res.geometry, mat);
    dieMesh.name = 'Polyhedral_' + type.toUpperCase() + '_Watertight';

    var grp = new T.Group();
    grp.name = 'Die_' + type.toUpperCase();
    grp.add(dieMesh);

    // Optional 1-Click SLA Resin Master Fin Supports (DiceMaker style!)
    if (p.addSlaSupports && !p.forShowcaseSet) {
      var supGrp = DCore.buildSLAResinFinSupports(T, dieMesh, p.size);
      grp.add(supGrp);
    }

    return { group: grp, dieMesh: dieMesh, fairness: res.fairness, landingFaces: res.landingFaces };
  }

  function buildFull7PieceSetShowcase(p) {
    var T = window.THREE;
    var grp = new T.Group();
    grp.name = 'Full_7Piece_RPG_Dice_Set';

    var setTypes = ['d20', 'd12', 'd10', 'd100', 'd8', 'd6', 'd4'];
    var ringR = Math.max(26, p.size * 1.48);
    var setP = Object.assign({}, p, { forShowcaseSet: true, addSlaSupports: false, subdivs: 13 });
    var trayMat = new T.MeshStandardMaterial({ color: 0x161b26, roughness: 0.65, metalness: 0.15 });
    var trimMat = new T.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.22, metalness: 0.90 });

    // Subtle hexagonal velvet display base beneath the 7 dice (optional feel of a luxury set)
    var trayR = ringR + p.size * 0.85;
    var baseDisk = new T.Mesh(new T.CylinderGeometry(trayR, trayR + 1.5, 2.2, 6), trayMat);
    baseDisk.position.y = 1.1;
    baseDisk.name = 'Showcase_Velvet_Hex_Base';
    grp.add(baseDisk);

    var rimRing = new T.Mesh(new T.TorusGeometry(trayR - 0.5, 0.9, 12, 6), trimMat);
    rimRing.rotation.x = Math.PI * 0.5;
    rimRing.rotation.z = Math.PI / 6;
    rimRing.position.y = 2.4;
    rimRing.name = 'Showcase_Gold_Hex_Rim';
    grp.add(rimRing);

    var fairnessSummary = null;
    setTypes.forEach(function (dt, idx) {
      var built = createSingleDieGroup(dt, setP);
      if (idx === 0) fairnessSummary = built.fairness;
      built.group.updateMatrixWorld(true);
      var b = new T.Box3().setFromObject(built.group);
      var px = 0, pz = 0;
      if (idx > 0) {
        var ang = ((idx - 1) / 6) * Math.PI * 2;
        px = Math.cos(ang) * ringR;
        pz = Math.sin(ang) * ringR;
      }
      built.group.position.set(px, 2.2 - b.min.y, pz);
      grp.add(built.group);
    });

    return { group: grp, fairness: fairnessSummary, landingFaces: [] };
  }

  // =========================================================================
  // 3. CLEAN WATERTIGHT MEEPLES (6 SILHOUETTES — FIXES BROKEN DOUBLE-MOVETO!)
  // =========================================================================
  function buildWatertightMeeple(p) {
    var T = window.THREE;
    var size = p.size || 24;
    var variant = p.meepleVariant || 'classic';
    var shape = new T.Shape();

    if (variant === 'king') {
      // Crowned Euro Meeple King (single continuous CCW contour!)
      shape.moveTo(-0.34 * size, -0.46 * size);
      shape.lineTo(-0.08 * size, -0.46 * size);
      shape.lineTo(0, -0.20 * size);
      shape.lineTo(0.08 * size, -0.46 * size);
      shape.lineTo(0.34 * size, -0.46 * size);
      shape.lineTo(0.20 * size, 0.04 * size);
      shape.lineTo(0.42 * size, 0.14 * size);
      shape.lineTo(0.36 * size, 0.30 * size);
      shape.lineTo(0.14 * size, 0.30 * size);
      shape.lineTo(0.20 * size, 0.56 * size); // Crown right peak
      shape.lineTo(0.09 * size, 0.46 * size);
      shape.lineTo(0, 0.64 * size);           // Crown center peak
      shape.lineTo(-0.09 * size, 0.46 * size);
      shape.lineTo(-0.20 * size, 0.56 * size); // Crown left peak
      shape.lineTo(-0.14 * size, 0.30 * size);
      shape.lineTo(-0.36 * size, 0.30 * size);
      shape.lineTo(-0.42 * size, 0.14 * size);
      shape.lineTo(-0.20 * size, 0.04 * size);
      shape.closePath();
    } else if (variant === 'wizard') {
      // Pointed Wizard Hat + Flowing Robe silhouette
      shape.moveTo(-0.38 * size, -0.48 * size);
      shape.lineTo(0.38 * size, -0.48 * size);
      shape.lineTo(0.26 * size, 0.12 * size);
      shape.lineTo(0.42 * size, 0.24 * size);
      shape.lineTo(0.18 * size, 0.28 * size);
      shape.lineTo(0.32 * size, 0.36 * size); // Hat brim R
      shape.lineTo(0.14 * size, 0.40 * size);
      shape.lineTo(0.04 * size, 0.72 * size); // Tall wizard hat peak
      shape.lineTo(-0.14 * size, 0.40 * size);
      shape.lineTo(-0.32 * size, 0.36 * size); // Hat brim L
      shape.lineTo(-0.18 * size, 0.28 * size);
      shape.lineTo(-0.42 * size, 0.24 * size);
      shape.lineTo(-0.26 * size, 0.12 * size);
      shape.closePath();
    } else if (variant === 'knight') {
      // Armored Knight with Raised Shield silhouette
      shape.moveTo(-0.34 * size, -0.46 * size);
      shape.lineTo(-0.08 * size, -0.46 * size);
      shape.lineTo(0, -0.18 * size);
      shape.lineTo(0.08 * size, -0.46 * size);
      shape.lineTo(0.34 * size, -0.46 * size);
      shape.lineTo(0.24 * size, -0.02 * size);
      shape.lineTo(0.46 * size, 0.06 * size);
      shape.lineTo(0.46 * size, 0.34 * size); // Shield top R
      shape.lineTo(0.20 * size, 0.34 * size);
      shape.lineTo(0.16 * size, 0.56 * size); // Helmet crest
      shape.lineTo(0, 0.64 * size);
      shape.lineTo(-0.16 * size, 0.56 * size);
      shape.lineTo(-0.16 * size, 0.32 * size);
      shape.lineTo(-0.42 * size, 0.22 * size);
      shape.lineTo(-0.36 * size, 0.04 * size);
      shape.lineTo(-0.20 * size, 0.08 * size);
      shape.closePath();
    } else if (variant === 'dragon') {
      // Winged Dragon Meeple Token
      shape.moveTo(-0.30 * size, -0.46 * size);
      shape.lineTo(0.30 * size, -0.46 * size);
      shape.lineTo(0.24 * size, -0.10 * size);
      shape.lineTo(0.54 * size, 0.12 * size);
      shape.lineTo(0.48 * size, 0.44 * size); // Right wing tip
      shape.lineTo(0.18 * size, 0.26 * size);
      shape.lineTo(0.12 * size, 0.56 * size); // Horn R
      shape.lineTo(0, 0.46 * size);
      shape.lineTo(-0.12 * size, 0.56 * size); // Horn L
      shape.lineTo(-0.18 * size, 0.26 * size);
      shape.lineTo(-0.48 * size, 0.44 * size); // Left wing tip
      shape.lineTo(-0.54 * size, 0.12 * size);
      shape.lineTo(-0.24 * size, -0.10 * size);
      shape.closePath();
    } else if (variant === 'heart') {
      // Clean Life / Health Token Heart
      var hs = size * 0.48;
      shape.moveTo(0, -hs * 0.92);
      shape.bezierCurveTo(hs * 1.15, -hs * 0.20, hs * 1.05, hs * 0.95, 0, hs * 0.36);
      shape.bezierCurveTo(-hs * 1.05, hs * 0.95, -hs * 1.15, -hs * 0.20, 0, -hs * 0.92);
      shape.closePath();
    } else {
      // Classic Euro Board Game Meeple — SINGLE CONTINUOUS NON-SELF-INTERSECTING LOOP!
      shape.moveTo(-0.34 * size, -0.45 * size);
      shape.lineTo(-0.08 * size, -0.45 * size);
      shape.lineTo(0, -0.16 * size);
      shape.lineTo(0.08 * size, -0.45 * size);
      shape.lineTo(0.34 * size, -0.45 * size);
      shape.lineTo(0.20 * size, 0.06 * size);
      shape.lineTo(0.40 * size, 0.04 * size);
      shape.quadraticCurveTo(0.48 * size, 0.14 * size, 0.42 * size, 0.26 * size);
      shape.lineTo(0.14 * size, 0.34 * size);
      // Smooth continuous head arc (NO second moveTo()!)
      shape.bezierCurveTo(0.24 * size, 0.46 * size, 0.18 * size, 0.64 * size, 0, 0.64 * size);
      shape.bezierCurveTo(-0.18 * size, 0.64 * size, -0.24 * size, 0.46 * size, -0.14 * size, 0.34 * size);
      shape.lineTo(-0.42 * size, 0.26 * size);
      shape.quadraticCurveTo(-0.48 * size, 0.14 * size, -0.40 * size, 0.04 * size);
      shape.lineTo(-0.20 * size, 0.06 * size);
      shape.closePath();
    }

    var bev = Math.min(p.chamfer || 1.2, size * 0.08);
    var extGeo = new T.ExtrudeGeometry(shape, {
      depth: Math.max(4, size * 0.36),
      bevelEnabled: bev > 0.1,
      bevelSize: bev,
      bevelThickness: bev,
      bevelSegments: 4,
      curveSegments: 20
    });
    extGeo.center();
    extGeo.computeVertexNormals();

    var rgb = resolveBodyAndInkRgb(p);
    var mat = new T.MeshStandardMaterial({
      color: new T.Color(rgb.body[0], rgb.body[1], rgb.body[2]),
      roughness: (STYLE_PRESETS[p.style] || STYLE_PRESETS.marble).rough,
      metalness: (STYLE_PRESETS[p.style] || STYLE_PRESETS.marble).metal,
      map: p.useCustomColors ? null : getProceduralTexture(p.style)
    });
    var mesh = new T.Mesh(extGeo, mat);
    mesh.name = 'Watertight_Meeple_' + variant;

    var grp = new T.Group();
    grp.name = 'BoardGame_Meeple_' + variant;
    grp.add(mesh);
    return { group: grp, fairness: null, landingFaces: [] };
  }

  // =========================================================================
  // 4. CATAN-STYLE 3D BIOME HEXAGON TILES (6 SCULPTED BIOMES + 25MM TOKEN SEAT!)
  // =========================================================================
  function buildCatanBiomeHex(p) {
    var T = window.THREE;
    var Core = window.ReliefMeshCore;
    var biome = p.catanBiome || 'ore_mountain';
    var rad = Math.max(24, p.size * 1.8); // Default 22mm -> ~40mm radius (~79mm standard Catan flat-to-flat!)
    var S = 160;
    var hmap = new Float32Array(S * S);

    // Central circular number-token recess radius fraction (standard ~25mm chit seat!)
    var chitR = 0.25;

    for (var y = 0; y < S; y++) {
      var ny = (y / (S - 1)) * 2 - 1;
      for (var x = 0; x < S; x++) {
        var nx = (x / (S - 1)) * 2 - 1;
        var r = Math.hypot(nx, ny);
        var h = 0.12;

        if (biome === 'ore_mountain') {
          // Dramatic alpine ridges & 5 jagged mountain crags surrounding the chit seat
          var n1 = fbm(nx * 3.8 + 4, ny * 3.8 + 2);
          var ring = Math.exp(-Math.pow((r - 0.56) / 0.22, 2));
          var peaks = Math.pow(Math.abs(Math.sin(Math.atan2(ny, nx) * 2.5 + n1 * 2.2)), 1.6);
          h = 0.12 + ring * (0.35 + 0.55 * peaks) * (0.65 + 0.35 * n1);
        } else if (biome === 'lumber_forest') {
          // Dense cluster of conical pine tree canopies around clearing
          h = 0.14 + 0.08 * fbm(nx * 5, ny * 5);
          for (var t = 0; t < 16; t++) {
            var ta = (t / 16) * Math.PI * 2 + (t % 2) * 0.2;
            var tr = (t % 2 === 0) ? 0.50 : 0.72;
            var td = Math.hypot(nx - Math.cos(ta) * tr, ny - Math.sin(ta) * tr);
            var treeH = Math.max(0, 1 - td / 0.14) * (0.58 + (t % 3) * 0.12);
            if (treeH + 0.14 > h) h = treeH + 0.14;
          }
        } else if (biome === 'wheat_field') {
          // Sculpted agricultural furrowed grain rows + gentle rolling hills
          var rows = Math.sin((nx * 18 + Math.sin(ny * 4) * 0.6) * Math.PI) * 0.5 + 0.5;
          var hill = 0.22 + 0.28 * fbm(nx * 2.5 + 1, ny * 2.5 + 3);
          h = hill + rows * 0.16;
        } else if (biome === 'brick_quarry') {
          // Stepped terracotta canyon terraces (classic quarry excavation!)
          var raw = fbm(nx * 3.0 + 7, ny * 3.0 + 1) * 0.85 + Math.max(0, r - 0.2) * 0.3;
          h = Math.floor(raw * 6) / 6 * 0.72 + 0.12;
        } else if (biome === 'pasture_hills') {
          // Soft rolling emerald meadows + meandering stream valley
          var stream = Math.exp(-Math.pow((ny - Math.sin(nx * 3.2) * 0.22) / 0.10, 2));
          h = 0.20 + 0.36 * fbm(nx * 2.4 + 2, ny * 2.4 + 6) - stream * 0.16;
        } else {
          // Desert Oasis: wind-carved sand dunes + sunken oasis basin
          var dune = Math.sin((nx * 5.5 + ny * 3.5 + fbm(nx * 2, ny * 2) * 2.0) * Math.PI) * 0.5 + 0.5;
          h = 0.16 + dune * 0.42;
        }

        // Smooth recessed circular 25mm Number-Chit Seat right in the center!
        if (r < chitR) {
          var seatMix = Core.smoothstep(chitR, chitR - 0.04, r);
          h = h * (1 - seatMix) + 0.04 * seatMix;
        } else if (r < chitR + 0.045) {
          // Crisp low retaining lip around chit seat
          h = Math.max(h, 0.22);
        }

        hmap[y * S + x] = Core.clamp(h, 0, 1);
      }
    }

    // Biome-specific Bambu AMS Multi-Color Palette!
    var biomeColors = {
      ore_mountain:  { low: [0.30, 0.34, 0.40], mid: [0.54, 0.57, 0.62], high: [0.95, 0.96, 0.98] },
      lumber_forest: { low: [0.24, 0.34, 0.18], mid: [0.12, 0.44, 0.22], high: [0.18, 0.62, 0.30] },
      wheat_field:   { low: [0.64, 0.48, 0.16], mid: [0.88, 0.70, 0.22], high: [0.98, 0.86, 0.38] },
      brick_quarry:  { low: [0.46, 0.20, 0.13], mid: [0.74, 0.34, 0.22], high: [0.88, 0.48, 0.32] },
      pasture_hills: { low: [0.22, 0.52, 0.72], mid: [0.34, 0.68, 0.28], high: [0.62, 0.84, 0.42] },
      desert_oasis:  { low: [0.14, 0.56, 0.64], mid: [0.84, 0.70, 0.44], high: [0.96, 0.86, 0.62] }
    }[biome] || { low: [0.3, 0.35, 0.4], mid: [0.55, 0.58, 0.62], high: [0.94, 0.95, 0.98] };

    var colorFn = function (u, v, hNorm, rFrac, sideTag) {
      if (sideTag === 'side' || sideTag === 'back') return [0.18, 0.20, 0.25];
      if (rFrac > 0.91) return [0.24, 0.27, 0.33]; // Clean interlocking hex rim
      if (hNorm < 0.35) {
        var t1 = Core.clamp(hNorm / 0.35, 0, 1);
        return [
          biomeColors.low[0] * (1 - t1) + biomeColors.mid[0] * t1,
          biomeColors.low[1] * (1 - t1) + biomeColors.mid[1] * t1,
          biomeColors.low[2] * (1 - t1) + biomeColors.mid[2] * t1
        ];
      }
      var t2 = Core.clamp((hNorm - 0.35) / 0.65, 0, 1);
      return [
        biomeColors.mid[0] * (1 - t2) + biomeColors.high[0] * t2,
        biomeColors.mid[1] * (1 - t2) + biomeColors.high[1] * t2,
        biomeColors.mid[2] * (1 - t2) + biomeColors.high[2] * t2
      ];
    };

    var hexGeo = Core.buildPolarWatertightSolid(T, {
      shape: 'hexagon',
      rx: rad,
      ry: rad,
      baseThick: 5.5,
      reliefDepth: Math.max(6.0, rad * 0.28),
      rings: 72,
      segs: 120,
      heightmap: hmap,
      hmWidth: S,
      hmHeight: S,
      rimHeight: 1.6,
      rimWidthFrac: 0.06,
      edgeStyle: 'beveled',
      backOpts: { type: 'magnet_8', depth: 2.8 }, // REAL recessed underside magnet pocket!
      colorFn: colorFn,
      contentScale: 0.94
    });

    // Lay horizontally on Y-Up game table!
    hexGeo.rotateX(-Math.PI * 0.5);
    var mat = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.55, metalness: 0.06, side: T.FrontSide });
    var mesh = new T.Mesh(hexGeo, mat);
    mesh.name = 'Catan_3D_Biome_Hex_' + biome;

    var grp = new T.Group();
    grp.name = 'BoardGame_Catan_' + biome;
    grp.add(mesh);
    return { group: grp, fairness: null, landingFaces: [] };
  }

  // =========================================================================
  // 5. MODULAR MAGNETIC DUNGEON FLOOR TILE (TRUE 1-INCH / 2x2 D&D GRID + REAL MAGNET CAVITIES!)
  // =========================================================================
  function buildMagneticDungeonTile(p) {
    var T = window.THREE;
    var Core = window.ReliefMeshCore;
    var floorStyle = p.dungeonStyle || 'flagstone';
    // True D&D scale: 2x2 inches = 50.8mm (scalable via slider!)
    var tileSize = Math.max(25.4, Math.round((p.size / 22) * 50.8 * 10) / 10);
    var S = 140;
    var hmap = new Float32Array(S * S);

    for (var y = 0; y < S; y++) {
      var v = y / (S - 1);
      for (var x = 0; x < S; x++) {
        var u = x / (S - 1);
        var h = 0.5;
        if (floorStyle === 'tavern_wood') {
          // Wooden plank boards with staggered joints & wood grain
          var plankRow = Math.floor(v * 6);
          var vLocal = (v * 6) % 1;
          var uShift = (u * 2 + (plankRow % 2) * 0.5) % 1;
          var grooveV = Math.min(vLocal, 1 - vLocal);
          var grooveU = Math.min(uShift, 1 - uShift);
          var bevel = Core.smoothstep(0.02, 0.09, grooveV) * Core.smoothstep(0.01, 0.04, grooveU);
          h = 0.25 + bevel * (0.58 + 0.14 * fbm(u * 16, v * 4));
        } else if (floorStyle === 'cobblestone') {
          // Irregular rounded medieval cobblestone pavers
          var gx = u * 5, gy = v * 5;
          var row = Math.floor(gy);
          var gxOff = gx + (row % 2) * 0.45;
          var fx = (gxOff % 1) - 0.5, fy = (gy % 1) - 0.5;
          var dome = Math.sqrt(Math.max(0, 1 - (fx * fx + fy * fy) * 3.4));
          h = 0.18 + dome * (0.66 + 0.16 * fbm(u * 10, v * 10));
        } else if (floorStyle === 'cavern_lava') {
          // Cracked basalt rock islands with glowing lava fissures!
          var n = fbm(u * 4.5 + 2, v * 4.5 + 5);
          var crack = Math.abs(Math.sin((u * 3.5 + v * 3.0 + n * 3.2) * Math.PI));
          h = crack < 0.16 ? 0.08 : (0.48 + 0.44 * Core.smoothstep(0.16, 0.32, crack) * (0.7 + 0.3 * n));
        } else {
          // Classic D&D 2x2 Flagstone Dungeon Pavers with chiseled mortar grooves & weathering
          var px = (u * 4) % 1, py = (v * 4) % 1;
          var edge = Math.min(px, 1 - px, py, 1 - py);
          var stone = Core.smoothstep(0.03, 0.11, edge);
          var chip = fbm(u * 12 + 3, v * 12 + 7);
          h = 0.15 + stone * (0.68 + 0.16 * chip);
        }
        hmap[y * S + x] = Core.clamp(h, 0, 1);
      }
    }

    // Build REAL 4-Corner Recessed Neodymium 5.2x2.2mm Magnet Pockets on the back (NOT pegs sticking out!)
    var backMagMap = new Float32Array(S * S);
    var magOff = 0.34;
    var magR = Math.min(0.11, 2.7 / tileSize);
    var corners = [[-magOff, -magOff], [magOff, -magOff], [-magOff, magOff], [magOff, magOff]];

    var colorFn = function (u, v, hNorm, rFrac, sideTag) {
      if (sideTag === 'back') return [0.16, 0.18, 0.22];
      if (floorStyle === 'tavern_wood') return [0.34 + 0.34 * hNorm, 0.21 + 0.22 * hNorm, 0.11 + 0.12 * hNorm];
      if (floorStyle === 'cavern_lava') {
        return hNorm < 0.22 ? [0.98, 0.36, 0.06] : [0.18 + 0.22 * hNorm, 0.19 + 0.22 * hNorm, 0.23 + 0.24 * hNorm];
      }
      var g = 0.22 + 0.44 * hNorm;
      return [g * 0.96, g * 0.98, g * 1.04];
    };

    // Build watertight floor tile with 4 carved magnet sockets directly on the back grid!
    var geo = Core.buildRectWatertightSolid(T, {
      width: tileSize,
      height: tileSize,
      baseThick: 6.2,
      reliefDepth: 2.2,
      nx: 96,
      ny: 96,
      heightmap: hmap,
      hmWidth: S,
      hmHeight: S,
      cornerRadius: 1.0,
      colorFn: colorFn
    });

    // Physically carve the 4 recessed underside 5.2x2.2mm Neodymium Magnet Pockets into the back vertices (z = 0 -> z = +2.3mm inward!)
    var pos = geo.attributes.position;
    var halfW = tileSize * 0.5;
    for (var vi = 0; vi < pos.count; vi++) {
      var pz = pos.getZ(vi);
      if (pz < 0.05) {
        var vx = pos.getX(vi) / tileSize;
        var vy = pos.getY(vi) / tileSize;
        for (var ci = 0; ci < 4; ci++) {
          var dm = Math.hypot(vx - corners[ci][0], vy - corners[ci][1]);
          if (dm < magR) {
            var depth = 2.35 * Core.smoothstep(magR, magR * 0.65, dm);
            pos.setZ(vi, depth);
          }
        }
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.rotateX(-Math.PI * 0.5);

    var mat = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.68, metalness: 0.08, side: T.FrontSide });
    var mesh = new T.Mesh(geo, mat);
    mesh.name = 'Magnetic_Dungeon_Tile_' + floorStyle;

    var grp = new T.Group();
    grp.name = 'BoardGame_DungeonTile_' + floorStyle;
    grp.add(mesh);

    // Optional Clip-On Battlement Wall along back edge
    if (p.addDungeonWall) {
      var wallMat = new T.MeshStandardMaterial({ color: 0x525a68, roughness: 0.72, metalness: 0.08 });
      var wall = new T.Mesh(new T.BoxGeometry(tileSize, tileSize * 0.55, 6.0), wallMat);
      wall.position.set(0, 6.2 + tileSize * 0.275, -halfW + 3.0);
      wall.name = 'Dungeon_Stone_Wall';
      grp.add(wall);
    }

    return { group: grp, fairness: null, landingFaces: [] };
  }

  // =========================================================================
  // 6. HEXAGONAL MAGNETIC DICE VAULT (BOX WITH 7 WELLS + MATCHING LID!)
  // =========================================================================
  function buildHexagonalDiceVault(p) {
    var T = window.THREE;
    var Core = window.ReliefMeshCore;
    var dieSize = Math.max(16, p.size || 22);
    var vaultR = dieSize * 2.55;
    var S = 140;

    // Carve 7 cylindrical dice pockets (1 center + 6 outer ring) + 6 corner magnet sockets!
    var baseHmap = new Float32Array(S * S);
    var wellR = 0.205;
    var ringDist = 0.49;

    for (var y = 0; y < S; y++) {
      var ny = (y / (S - 1)) * 2 - 1;
      for (var x = 0; x < S; x++) {
        var nx = (x / (S - 1)) * 2 - 1;
        var depth = 0; // 0 = solid top wall, 1 = deep pocket!
        // Center well
        var d0 = Math.hypot(nx, ny);
        if (d0 < wellR) depth = Math.max(depth, Core.smoothstep(wellR, wellR - 0.035, d0));
        // 6 outer wells
        for (var k = 0; k < 6; k++) {
          var a = (k / 6) * Math.PI * 2;
          var dk = Math.hypot(nx - Math.cos(a) * ringDist, ny - Math.sin(a) * ringDist);
          if (dk < wellR) depth = Math.max(depth, Core.smoothstep(wellR, wellR - 0.035, dk));
        }
        // 6 corner magnet pockets (small 6mm wells near hex vertices)
        for (var m = 0; m < 6; m++) {
          var ma = (m / 6) * Math.PI * 2 + Math.PI / 6;
          var dm = Math.hypot(nx - Math.cos(ma) * 0.82, ny - Math.sin(ma) * 0.82);
          if (dm < 0.055) depth = Math.max(depth, 0.25 * Core.smoothstep(0.055, 0.03, dm));
        }
        baseHmap[y * S + x] = depth;
      }
    }

    var rgb = resolveBodyAndInkRgb(p);
    var boxColorFn = function (u, v, hNorm) {
      var lining = Core.smoothstep(0.18, 0.55, hNorm);
      return [
        rgb.body[0] * (1 - lining) + 0.14 * lining,
        rgb.body[1] * (1 - lining) + 0.08 * lining,
        rgb.body[2] * (1 - lining) + 0.16 * lining
      ];
    };

    var boxThick = dieSize * 0.92;
    var boxGeo = Core.buildPolarWatertightSolid(T, {
      shape: 'hexagon',
      rx: vaultR,
      ry: vaultR,
      baseThick: boxThick,
      reliefDepth: boxThick * 0.68,
      rings: 64,
      segs: 120,
      heightmap: baseHmap,
      hmWidth: S,
      hmHeight: S,
      engrave: true, // Physically carves all 7 dice wells + 6 magnet pockets!
      edgeStyle: 'beveled',
      colorFn: boxColorFn,
      contentScale: 0.92
    });
    boxGeo.rotateX(-Math.PI * 0.5);

    // Matching Engraved Lid placed cleanly beside the Vault Base (ready for 1-plate 3D printing!)
    var lidHmap = new Float32Array(S * S);
    if (typeof document !== 'undefined') {
      var lc = document.createElement('canvas');
      lc.width = lc.height = S;
      var lctx = lc.getContext('2d');
      lctx.fillStyle = '#000000'; lctx.fillRect(0, 0, S, S);
      window.DiceGeometryCore.drawNat20Icon(lctx, p.highFaceIcon && p.highFaceIcon !== 'none' ? p.highFaceIcon : 'dragon', S * 0.5, S * 0.5, S * 0.34);
      var ld = lctx.getImageData(0, 0, S, S).data;
      for (var li = 0; li < S * S; li++) lidHmap[li] = ld[li * 4] / 255.0;
    }
    var lidColorFn = function (u, v, hNorm) {
      var ink = Core.smoothstep(0.15, 0.45, hNorm);
      return [
        rgb.body[0] * (1 - ink) + rgb.ink[0] * ink,
        rgb.body[1] * (1 - ink) + rgb.ink[1] * ink,
        rgb.body[2] * (1 - ink) + rgb.ink[2] * ink
      ];
    };
    var lidGeo = Core.buildPolarWatertightSolid(T, {
      shape: 'hexagon',
      rx: vaultR,
      ry: vaultR,
      baseThick: 6.5,
      reliefDepth: 1.8,
      rings: 56,
      segs: 120,
      heightmap: lidHmap,
      hmWidth: S,
      hmHeight: S,
      engrave: true,
      rimHeight: 1.2,
      rimWidthFrac: 0.06,
      edgeStyle: 'beveled',
      colorFn: lidColorFn,
      contentScale: 0.88
    });
    lidGeo.rotateX(-Math.PI * 0.5);

    var mat = makeDieMaterial(p.style, p.useCustomColors);
    var boxMesh = new T.Mesh(boxGeo, mat);
    boxMesh.position.x = -vaultR * 1.08;
    boxMesh.name = 'Hex_Dice_Vault_Base_7Wells';

    var lidMesh = new T.Mesh(lidGeo, mat);
    lidMesh.position.x = vaultR * 1.08;
    lidMesh.name = 'Hex_Dice_Vault_Engraved_Lid';

    var grp = new T.Group();
    grp.name = 'BoardGame_Hex_Dice_Vault';
    grp.add(boxMesh);
    grp.add(lidMesh);
    return { group: grp, fairness: null, landingFaces: [] };
  }

  // =========================================================================
  // 7. PRINTABLE SUPPORT-FREE SPIRAL DICE TOWER (3x 42° BAFFLES + CATCH TRAY!)
  // =========================================================================
  function buildSpiralDiceTower(p) {
    var T = window.THREE;
    var dieS = Math.max(16, p.size || 22);
    var shaftW = dieS * 2.5;
    var shaftH = dieS * 5.8;
    var wallT = 4.0;
    var trayD = dieS * 3.0;
    var trayH = dieS * 0.95;

    var rgb = resolveBodyAndInkRgb(p);
    var stoneMat = new T.MeshStandardMaterial({
      color: new T.Color(rgb.body[0], rgb.body[1], rgb.body[2]),
      roughness: 0.58,
      metalness: (STYLE_PRESETS[p.style] || STYLE_PRESETS.marble).metal,
      map: p.useCustomColors ? null : getProceduralTexture(p.style)
    });
    var trimMat = new T.MeshStandardMaterial({
      color: new T.Color(rgb.ink[0], rgb.ink[1], rgb.ink[2]),
      roughness: 0.24,
      metalness: 0.85
    });

    var grp = new T.Group();
    grp.name = 'BoardGame_Spiral_Dice_Tower';

    // Solid bottom floor slab covering tower + front catch tray
    var totalD = shaftW + trayD;
    var floor = new T.Mesh(new T.BoxGeometry(shaftW + wallT * 2, wallT, totalD + wallT), stoneMat);
    floor.position.set(0, wallT * 0.5, trayD * 0.5);
    grp.add(floor);

    // Back wall, Left wall, Right wall of tower shaft
    var backW = new T.Mesh(new T.BoxGeometry(shaftW + wallT * 2, shaftH, wallT), stoneMat);
    backW.position.set(0, wallT + shaftH * 0.5, -shaftW * 0.5);
    grp.add(backW);

    var leftW = new T.Mesh(new T.BoxGeometry(wallT, shaftH, shaftW + wallT), stoneMat);
    leftW.position.set(-(shaftW + wallT) * 0.5, wallT + shaftH * 0.5, 0);
    grp.add(leftW);

    var rightW = new T.Mesh(new T.BoxGeometry(wallT, shaftH, shaftW + wallT), stoneMat);
    rightW.position.set((shaftW + wallT) * 0.5, wallT + shaftH * 0.5, 0);
    grp.add(rightW);

    // Front wall with open bottom exit archway (height = dieS * 1.65)
    var exitH = dieS * 1.75;
    var frontUpperH = shaftH - exitH;
    var frontW = new T.Mesh(new T.BoxGeometry(shaftW + wallT * 2, frontUpperH, wallT), stoneMat);
    frontW.position.set(0, wallT + exitH + frontUpperH * 0.5, shaftW * 0.5);
    grp.add(frontW);

    // 3 Alternating Interior 42° Tumble Baffles (self-supporting at 42° — 0 print supports needed!)
    var bLen = shaftW * 0.68;
    var baffleSpecs = [
      { y: shaftH * 0.78, z: -shaftW * 0.14, rotX: 0.72 },
      { y: shaftH * 0.52, z:  shaftW * 0.14, rotX: -0.72 },
      { y: shaftH * 0.25, z: -shaftW * 0.12, rotX: 0.68 }
    ];
    baffleSpecs.forEach(function (bf, idx) {
      var bMesh = new T.Mesh(new T.BoxGeometry(shaftW, 3.2, bLen), trimMat);
      bMesh.position.set(0, wallT + bf.y, bf.z);
      bMesh.rotation.x = bf.rotX;
      bMesh.name = 'Tower_Tumble_Baffle_' + (idx + 1);
      grp.add(bMesh);
    });

    // Medieval Crenellated Crown Battlements along top of tower!
    var merlonCount = 4;
    var mStep = (shaftW + wallT * 2) / (merlonCount * 2 - 1);
    for (var m = 0; m < merlonCount; m++) {
      var mx = -(shaftW + wallT * 2) * 0.5 + mStep * (m * 2 + 0.5);
      var mFront = new T.Mesh(new T.BoxGeometry(mStep, 6.5, wallT + 1.5), trimMat);
      mFront.position.set(mx, wallT + shaftH + 3.25, shaftW * 0.5);
      grp.add(mFront);
      var mBack = new T.Mesh(new T.BoxGeometry(mStep, 6.5, wallT + 1.5), trimMat);
      mBack.position.set(mx, wallT + shaftH + 3.25, -shaftW * 0.5);
      grp.add(mBack);
    }

    // Front Catch Tray Walls (Left, Right, Front lip)
    var trayLeft = new T.Mesh(new T.BoxGeometry(wallT, trayH, trayD), stoneMat);
    trayLeft.position.set(-(shaftW + wallT) * 0.5, wallT + trayH * 0.5, shaftW * 0.5 + trayD * 0.5);
    grp.add(trayLeft);

    var trayRight = new T.Mesh(new T.BoxGeometry(wallT, trayH, trayD), stoneMat);
    trayRight.position.set((shaftW + wallT) * 0.5, wallT + trayH * 0.5, shaftW * 0.5 + trayD * 0.5);
    grp.add(trayRight);

    var trayFront = new T.Mesh(new T.BoxGeometry(shaftW + wallT * 2, trayH, wallT), trimMat);
    trayFront.position.set(0, wallT + trayH * 0.5, shaftW * 0.5 + trayD);
    grp.add(trayFront);

    return { group: grp, fairness: null, landingFaces: [] };
  }

  // =========================================================================
  // 8. MASTER DISPATCHER, FAIRNESS UI, WEIGHT CARD & REAL PHYSICS ROLLER!
  // =========================================================================
  function buildBoardGameObject(p) {
    var T = window.THREE;
    var type = p.type || 'd20';
    var built;

    if (type === 'rpg_set_7') {
      built = buildFull7PieceSetShowcase(p);
    } else if (type === 'meeple') {
      built = buildWatertightMeeple(p);
    } else if (type === 'catan_hex') {
      built = buildCatanBiomeHex(p);
    } else if (type === 'dungeon_tile') {
      built = buildMagneticDungeonTile(p);
    } else if (type === 'dice_vault') {
      built = buildHexagonalDiceVault(p);
    } else if (type === 'dice_tower') {
      built = buildSpiralDiceTower(p);
    } else {
      // ALL 8 True Polyhedral Dice: d4, d4_shard, d6, d8, d10, d100, d12, d20!
      built = createSingleDieGroup(type, p);
    }

    var grp = built.group;
    // Auto-center XZ and ground cleanly on Y = 0 (viewport grid sits flat beneath the piece!)
    grp.updateMatrixWorld(true);
    var box = new T.Box3().setFromObject(grp);
    var cen = new T.Vector3();
    box.getCenter(cen);
    grp.position.set(-cen.x, -box.min.y, -cen.z);
    grp.updateMatrixWorld(true);

    currentLandingFaces = built.landingFaces || [];
    currentRollDieTarget = built.dieMesh || grp;
    currentRollOffsetY = grp.position.y;
    updateFairnessCard(built.fairness, p.autoBalance);
    return grp;
  }

  function updateFairnessCard(fairness, autoBalanced) {
    var card = el('board-fairness-card');
    if (!card) return;
    if (!fairness) {
      card.style.display = 'none';
      return;
    }
    card.style.display = 'block';
    var badgeCol = fairness.fairnessScore >= 99 ? '#34d399' : (fairness.fairnessScore >= 96 ? '#fbbf24' : '#f87171');
    card.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
      '<span style="font-weight:700;color:' + badgeCol + ';">⚖️ Fairness: ' + fairness.fairnessScore.toFixed(1) + '% (' + fairness.grade + ')</span>' +
      '<span style="font-size:0.66rem;color:#94a3b8;">CoM: ' + fairness.comOffsetMicrons + ' µm</span>' +
      '</div>' +
      '<div style="font-size:0.66rem;color:#cbd5e1;margin-top:2px;">' +
      (autoBalanced ? '✅ Auto-Balance active — equalized carving volume per face!' : 'Volumetric Center-of-Mass audit across engraved faces') +
      '</div>';
  }

  function updateWeightCard(mesh) {
    var card = el('board-weight-card');
    if (!card || !window.ReliefMeshCore || !mesh) return;
    var vol = window.ReliefMeshCore.computeMeshVolumeCm3(mesh);
    var est = window.ReliefMeshCore.estimateMaterialWeights(vol);
    card.style.display = 'block';
    card.innerHTML =
      '<strong>⚖️ Est. Weight (' + vol.toFixed(2) + ' cm³):</strong> ' +
      'PLA ~' + est.pla.grams.toFixed(1) + 'g • ' +
      'Resin ~' + est.resin.grams.toFixed(1) + 'g • ' +
      'Brass ~' + (vol * 8.5).toFixed(1) + 'g';
  }

  /**
   * REAL PHYSICS DICE ROLLER:
   * Picks a fair random landing face, tumbles with 3 elastic bounces, aligns the chosen face
   * DEAD FLAT facing +Y (never buried in the grid!), reads the REAL face label & triggers Crit FX!
   */
  function rollDiceAnimation() {
    if (!currentBoardGameMesh) return;
    var T = window.THREE;
    var targetObj = currentBoardGameMesh;
    var faces = currentLandingFaces;

    // Pick fair random landing face
    var picked = (faces && faces.length > 0) ? faces[Math.floor(Math.random() * faces.length)] : null;
    var startQ = targetObj.quaternion.clone();
    var endQ = new T.Quaternion();

    if (picked && picked.normal) {
      var nVec = new T.Vector3(picked.normal[0], picked.normal[1], picked.normal[2]).normalize();
      var up = new T.Vector3(0, 1, 0);
      endQ.setFromUnitVectors(nVec, up);
      // Random natural yaw spin around vertical Y axis
      var yawQ = new T.Quaternion().setFromAxisAngle(up, Math.random() * Math.PI * 2);
      endQ.premultiply(yawQ);
    } else {
      endQ.setFromEuler(new T.Euler(0, Math.random() * Math.PI * 2, 0));
    }

    var spinAxis = new T.Vector3(Math.random() - 0.5, 0.4, Math.random() - 0.5).normalize();
    var startTime = performance.now();
    var duration = 1100;

    function tick(now) {
      var t = Math.min(1, (now - startTime) / duration);
      var ease = 1 - Math.pow(1 - t, 3);

      // Smooth slerp toward exact flat landing face + decaying multi-turn tumble spin
      var qCur = startQ.clone().slerp(endQ, ease);
      var extraSpin = (1 - ease) * Math.PI * 6;
      var spinQ = new T.Quaternion().setFromAxisAngle(spinAxis, extraSpin);
      targetObj.quaternion.copy(qCur.premultiply(spinQ));

      // Re-ground dynamically so die NEVER slices below Y=0 + realistic 3-bounce elastic arc!
      targetObj.position.y = 0;
      targetObj.updateMatrixWorld(true);
      var box = new T.Box3().setFromObject(targetObj);
      var bounce = Math.abs(Math.sin(t * Math.PI * 3)) * Math.pow(1 - t, 1.5) * 26;
      targetObj.position.y = -box.min.y + bounce;

      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        targetObj.quaternion.copy(endQ);
        targetObj.position.y = 0;
        targetObj.updateMatrixWorld(true);
        var bEnd = new T.Box3().setFromObject(targetObj);
        targetObj.position.y = -bEnd.min.y;

        if (picked) {
          var lbl = picked.label;
          var typeName = ((el('board-type-select') || {}).value || 'd20').toUpperCase();
          rollHistory.unshift(typeName + ':' + lbl);
          if (rollHistory.length > 6) rollHistory.pop();
          var histEl = el('board-roll-history');
          if (histEl) {
            histEl.style.display = 'block';
            var isCrit = picked.isHighFace || lbl === '20';
            var isFail = (lbl === '1');
            histEl.innerHTML =
              '<strong style="color:' + (isCrit ? '#34d399' : (isFail ? '#f87171' : '#fbbf24')) + ';">' +
              '🎲 ' + typeName + ' Rolled: ' + lbl + (isCrit ? ' — NATURAL CRIT! ⚡' : (isFail ? ' — CRITICAL FAIL! 💀' : '')) +
              '</strong><div style="font-size:0.65rem;color:#94a3b8;margin-top:2px;">History: ' + rollHistory.join(' • ') + '</div>';
          }
          showMsg('🎲 ' + typeName + ' Result: ' + lbl + (picked.isHighFace ? ' — CRITICAL HIT! ⚡' : '!'), picked.isHighFace ? 'success' : 'info');
        } else {
          showMsg('🎲 Tabletop piece rolled!', 'success');
        }
      }
    }
    requestAnimationFrame(tick);
  }

  function readParams() {
    return {
      type: (el('board-type-select') || {}).value || 'd20',
      size: parseFloat((el('board-size-slider') || {}).value || 22),
      inset: parseFloat((el('board-inset-slider') || {}).value || 1.2),
      chamfer: parseFloat((el('board-chamfer-slider') || {}).value || 1.4),
      style: (el('board-style-select') || {}).value || 'marble',
      fontStyle: (el('board-font-select') || {}).value || 'serif',
      highFaceIcon: (el('board-high-icon-select') || {}).value || 'none',
      layout: (el('board-layout-select') || {}).value || 'balanced',
      d6Mode: (el('board-d6-mode-select') || {}).value || 'pips',
      customWords: (el('board-custom-words') || {}).value || '',
      mark69: !!(el('board-mark69-toggle') || { checked: true }).checked,
      mark69Style: 'underline',
      autoBalance: !!(el('board-autobalance-toggle') || { checked: true }).checked,
      addSlaSupports: !!(el('board-sla-supports-toggle') || {}).checked,
      useCustomColors: !!(el('board-custom-colors-toggle') || {}).checked,
      customBodyHex: (el('board-body-color') || {}).value || '#2563eb',
      customInkHex: (el('board-ink-color') || {}).value || '#fbbf24',
      meepleVariant: (el('board-meeple-variant') || {}).value || 'classic',
      catanBiome: (el('board-catan-biome') || {}).value || 'ore_mountain',
      dungeonStyle: (el('board-dungeon-style') || {}).value || 'flagstone',
      addDungeonWall: !!(el('board-dungeon-wall-toggle') || {}).checked
    };
  }

  function updateConditionalPanels() {
    var type = (el('board-type-select') || {}).value || 'd20';
    var isDie = ['d4', 'd4_shard', 'd6', 'd8', 'd10', 'd100', 'd12', 'd20', 'rpg_set_7'].indexOf(type) >= 0;
    var dieBox = el('board-dice-pro-options');
    if (dieBox) dieBox.style.display = isDie ? 'flex' : 'none';
    var d6Row = el('board-d6-mode-row');
    if (d6Row) d6Row.style.display = (type === 'd6') ? 'block' : 'none';
    var d20Row = el('board-d20-layout-row');
    if (d20Row) d20Row.style.display = (type === 'd20') ? 'block' : 'none';
    var meepleRow = el('board-meeple-row');
    if (meepleRow) meepleRow.style.display = (type === 'meeple') ? 'block' : 'none';
    var catanRow = el('board-catan-row');
    if (catanRow) catanRow.style.display = (type === 'catan_hex') ? 'block' : 'none';
    var dungRow = el('board-dungeon-row');
    if (dungRow) dungRow.style.display = (type === 'dungeon_tile') ? 'flex' : 'none';
    var logoUpRow = el('board-custom-logo-row');
    if (logoUpRow) logoUpRow.style.display = ((el('board-high-icon-select') || {}).value === 'upload') ? 'block' : 'none';
    var colorRow = el('board-custom-colors-row');
    if (colorRow) colorRow.style.display = !!(el('board-custom-colors-toggle') || {}).checked ? 'grid' : 'none';
  }

  function generateBoardGame(preserveCamera) {
    setLoading(true, 'Fabricating watertight 3D tabletop piece...');
    setTimeout(function () {
      try {
        var p = readParams();
        var model = buildBoardGameObject(p);
        pushModel(model, 'tabletop_' + p.type + '.glb', preserveCamera);
        if (!preserveCamera) {
          showMsg('🎲 Watertight 3D Tabletop Component fabricated!', 'success');
        }
      } catch (err) {
        console.error('BoardGame Error:', err);
        showMsg('Error: ' + err.message, 'error');
      } finally {
        setLoading(false);
      }
    }, 25);
  }

  function scheduleLiveGenerate() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () { generateBoardGame(true); }, 150);
  }

  /**
   * TRUE 7-PIECE RPG POLYHEDRAL DICE SET (.ZIP):
   * 01_D4, 02_D6, 03_D8, 04_D10 (real trapezohedron!), 05_D100_Percentile, 06_D12, 07_D20!
   */
  async function exportFullRPGDiceZip() {
    if (!window.JSZip || !window.ModelConverters) {
      showMsg('JSZip library not available for ZIP export!', 'error');
      return;
    }
    setLoading(true, 'Packaging Complete 7-Piece RPG Dice Set (D4–D20 + D%)...');
    try {
      var zip = new window.JSZip();
      var baseP = readParams();
      var diceSet = [
        { type: 'd4',   file: '01_D4_Tetrahedron.stl' },
        { type: 'd6',   file: '02_D6_Cube.stl' },
        { type: 'd8',   file: '03_D8_Octahedron.stl' },
        { type: 'd10',  file: '04_D10_Trapezohedron.stl' },
        { type: 'd100', file: '05_D100_Percentile.stl' },
        { type: 'd12',  file: '06_D12_Dodecahedron.stl' },
        { type: 'd20',  file: '07_D20_Icosahedron.stl' }
      ];

      for (var i = 0; i < diceSet.length; i++) {
        setLoading(true, 'Exporting ' + diceSet[i].type.toUpperCase() + ' (' + (i + 1) + '/7)...');
        var dp = Object.assign({}, baseP, { type: diceSet[i].type, subdivs: 16 });
        var dMesh = buildBoardGameObject(dp);
        var exp = await window.ModelConverters.exportModel(dMesh, 'stl', diceSet[i].type.toUpperCase());
        zip.file(diceSet[i].file, exp.blob);
      }

      var zipBlob = await zip.generateAsync({ type: 'blob' });
      window.ModelConverters.triggerDownload(zipBlob, 'Full_7Piece_RPG_Polyhedral_Dice_Kit.zip');
      showMsg('📦 Complete 7-Piece Watertight RPG Dice Set (.ZIP) exported!', 'success');
    } catch (e) {
      console.error(e);
      showMsg('ZIP Export error: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function doExport(fmt) {
    if (!currentBoardGameMesh) { showMsg('Please generate a model first!', 'warning'); return; }
    setLoading(true, 'Exporting ' + fmt.toUpperCase() + '...');
    try {
      if (fmt === '3mf' && window.ModelConverters && window.ModelConverters.export3MF) {
        var r3 = await window.ModelConverters.export3MF(currentBoardGameMesh, 'BoardGame_MultiColor');
        window.ModelConverters.triggerDownload(r3.blob, r3.filename);
        showMsg('🌈 Multi-Color Bambu AMS (.3MF) exported!', 'success');
        return;
      }
      var r = await window.ModelConverters.exportModel(currentBoardGameMesh, fmt, 'boardgame_model');
      window.ModelConverters.triggerDownload(r.blob, r.filename);
      showMsg('Exported ' + fmt.toUpperCase() + ' successfully!', 'success');
    } catch (e) {
      console.error(e);
      showMsg('Export error: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function wireSlider(sid, vid) {
    var s = el(sid), v = el(vid);
    if (!s || !v) return;
    function upd() {
      var step = parseFloat(s.step || 1);
      var decimals = step < 1 ? 1 : 0;
      v.textContent = parseFloat(s.value).toFixed(decimals) + (s.dataset.unit || '');
    }
    s.addEventListener('input', function () {
      upd();
      scheduleLiveGenerate();
    });
    upd();
  }

  function init() {
    wireSlider('board-size-slider', 'board-size-val');
    wireSlider('board-inset-slider', 'board-inset-val');
    wireSlider('board-chamfer-slider', 'board-chamfer-val');

    [
      'board-type-select', 'board-style-select', 'board-font-select',
      'board-high-icon-select', 'board-layout-select', 'board-d6-mode-select',
      'board-meeple-variant', 'board-catan-biome', 'board-dungeon-style',
      'board-body-color', 'board-ink-color'
    ].forEach(function (id) {
      var n = el(id);
      if (n) n.addEventListener('change', function () {
        updateConditionalPanels();
        scheduleLiveGenerate();
      });
    });

    [
      'board-mark69-toggle', 'board-autobalance-toggle', 'board-sla-supports-toggle',
      'board-custom-colors-toggle', 'board-dungeon-wall-toggle'
    ].forEach(function (id) {
      var n = el(id);
      if (n) n.addEventListener('change', function () {
        updateConditionalPanels();
        scheduleLiveGenerate();
      });
    });

    var cw = el('board-custom-words');
    if (cw) cw.addEventListener('input', scheduleLiveGenerate);

    // Custom Nat-20 PNG/SVG Logo Upload
    var logoIn = el('board-logo-file-input');
    if (logoIn) {
      logoIn.addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var r = new FileReader();
        r.onload = function (ev) {
          var img = new Image();
          img.onload = function () {
            customLogoImg = img;
            showMsg('✅ Custom High-Face Logo loaded!', 'success');
            generateBoardGame(true);
          };
          img.src = ev.target.result;
        };
        r.readAsDataURL(f);
      });
    }

    var gb = el('btn-generate-board');
    if (gb) gb.addEventListener('click', function () { generateBoardGame(false); });

    var rollBtn = el('btn-roll-dice');
    if (rollBtn) rollBtn.addEventListener('click', rollDiceAnimation);

    var ezip = el('btn-export-board-zip');
    if (ezip) ezip.addEventListener('click', exportFullRPGDiceZip);
    var estl = el('btn-export-board-stl');
    if (estl) estl.addEventListener('click', function () { doExport('stl'); });
    var eglb = el('btn-export-board-glb');
    if (eglb) eglb.addEventListener('click', function () { doExport('glb'); });
    var e3mf = el('btn-export-board-3mf');
    if (e3mf) e3mf.addEventListener('click', function () { doExport('3mf'); });
    var ehtml = el('btn-export-board-html');
    if (ehtml) ehtml.addEventListener('click', function () { doExport('html'); });

    updateConditionalPanels();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.__boardGameEngine = {
    generate: function () { generateBoardGame(false); },
    roll: rollDiceAnimation,
    buildObject: buildBoardGameObject
  };
})();
