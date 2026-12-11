/**
 * PolyMorph 3D Studio — Voxel, True 8mm LEGO® Mosaic, Live Pixel Art Editor & Arcade Lightbox Engine v2.0
 * --------------------------------------------------------------------------------------------------------
 * Powered by VoxelMeshCore (watertight geometry, CIELAB 40-color LEGO palette, K-Means AMS 4/8,
 * Floyd-Steinberg dithering, Greedy Brick Packing BOM, Printable Assembly Guide, & 2-Part Hollow LED Lightbox)
 * + ReliefMeshCore (Edge-Connected BG Matting + Retinex Museum Depth for undistorted photo relief).
 */
(function () {
  'use strict';

  var currentVoxelMesh = null;
  var voxelImgEl = null;
  var lastBomData = null;
  var lastQuantized = null;
  var lastGridDims = { w: 16, h: 16 };
  var rebuildTimer = null;

  // Interactive 16x16 Pixel Art Editor State
  var PIXEL_RES = 16;
  var pixelGrid = new Array(PIXEL_RES * PIXEL_RES).fill(null); // hex string or null (transparent)
  var activeTool = 'paint'; // 'paint' | 'erase' | 'pick'
  var activeBrushColor = '#C91A09'; // LEGO Bright Red
  var mirrorX = false;
  var isDrawing = false;
  var inputSource = 'preset'; // 'preset' | 'editor' | 'photo'

  var EDITOR_SWATCHES = [
    '#C91A09', '#FE8A18', '#F2CD37', '#237841',
    '#0055BF', '#36AEBF', '#3F3691', '#FF698F',
    '#F4F4F4', '#A0A5A9', '#582A12', '#1B2A34'
  ];

  // =========================================================================
  // 1. 8 HANDCRAFTED RETRO 16x16 PIXEL ART SPRITES
  // =========================================================================
  var RETRO_SPRITES = {
    heart: {
      title: 'Retro Ruby Heart',
      pal: { K: '#1B2A34', R: '#C91A09', D: '#720E0F', W: '#F4F4F4', P: '#FF698F' },
      rows: [
        '................',
        '..KKKK....KKKK..',
        '.KRRRRK..KRRRRK.',
        'KRWWRRRKKRRRRRRK',
        'KRWRRRRRRRRRRRDK',
        'KRRRRRRRRRRRRDDK',
        'KRRRRRRRRRRRRDDK',
        '.KRRRRRRRRRRDDK.',
        '..KRRRRRRRRDDK..',
        '...KRRRRRRDDK...',
        '....KRRRRDDK....',
        '.....KRRDDK.....',
        '......KDDK......',
        '.......KK.......',
        '................',
        '................'
      ]
    },
    invader: {
      title: 'Arcade Space Invader',
      pal: { C: '#36AEBF', M: '#FF698F', W: '#F4F4F4', K: '#1B2A34', P: '#3F3691' },
      rows: [
        '................',
        '....CC....CC....',
        '.....CC..CC.....',
        '....CCCCCCCC....',
        '...CCCKCCKCCC...',
        '..CCCCCCCCCCCC..',
        '..CCCMMMMMMCCC..',
        '..C.CCCCCCCC.C..',
        '..C.C......C.C..',
        '....CC....CC....',
        '...CC......CC...',
        '................',
        '....M......M....',
        '.....M....M.....',
        '................',
        '................'
      ]
    },
    sword: {
      title: 'Diamond Pixel Sword',
      pal: { K: '#1B2A34', C: '#36AEBF', L: '#9FC3E9', G: '#F2CD37', B: '#582A12' },
      rows: [
        '............KKKK',
        '...........KLLCK',
        '..........KLLCCK',
        '.........KLLCCK.',
        '........KLLCCK..',
        '.......KLLCCK...',
        '......KLLCCK....',
        '..KK.KLLCCK.....',
        '.KGGKLLCCK......',
        '..KKGGCCK.......',
        '....KGGK........',
        '...KBBGGK.......',
        '..KBBK.KGGK.....',
        '.KGGK...KK......',
        '.KKK............',
        '................'
      ]
    },
    rocket: {
      title: 'Retro Arcade Rocket',
      pal: { K: '#1B2A34', R: '#C91A09', W: '#F4F4F4', C: '#36AEBF', O: '#FE8A18', Y: '#F2CD37' },
      rows: [
        '.......KK.......',
        '......KRRK......',
        '.....KRRRRK.....',
        '....KRWWWWRK....',
        '....KWWCCWWK....',
        '....KWWCCWWK....',
        '....KWWWWWWK....',
        '...KRWWWWWRK....',
        '..KRRWWWWWWRK...',
        '..KRKWWWWWWKRK..',
        '..KK.KRRRRK.KK..',
        '.....KOOOOOK....',
        '......KYYYK.....',
        '.......KYK......',
        '........K.......',
        '................'
      ]
    },
    cat: {
      title: 'Kawaii Pixel Cat',
      pal: { K: '#1B2A34', O: '#FE8A18', T: '#F8BB3D', W: '#F4F4F4', P: '#FF698F' },
      rows: [
        '................',
        '..KK........KK..',
        '.KOOK......KOOK.',
        '.KOPOKKKKKKOPOK.',
        '.KOOOOOOOOOOOOK.',
        '.KOTOOOOOOOOOTK.',
        '.KOOOKOOOOKOOOK.',
        '.KOOWKOOOOKWOOK.',
        '.KOOOOOPPOOOOOK.',
        '..KOOOWWWWWWOK..',
        '..KOOOWWWWWWOK..',
        '...KOOOOOOOOOK..',
        '....KKKKKKKKK...',
        '................',
        '................',
        '................'
      ]
    },
    crown: {
      title: 'Royal 8-Bit Crown',
      pal: { K: '#1B2A34', Y: '#F2CD37', G: '#D6A442', R: '#C91A09', C: '#36AEBF' },
      rows: [
        '................',
        '................',
        '.......KK.......',
        '.KK...KYYK...KK.',
        'KYYK..KYYK..KYYK',
        'KYYK.KYYYYK.KYYK',
        'KYYYKYYYYYYKYYYK',
        'KYYYYRYYYYRYYYYK',
        'KYYYYYYCCYYYYYYK',
        'KGGGGGGGGGGGGGGK',
        '.KYYYYYYYYYYYYK.',
        '.KGGGGGGGGGGGGK.',
        '..KKKKKKKKKKKK..',
        '................',
        '................',
        '................'
      ]
    },
    star: {
      title: 'Super Power Star',
      pal: { K: '#1B2A34', Y: '#F2CD37', O: '#F8BB3D', W: '#F4F4F4' },
      rows: [
        '.......KK.......',
        '......KYYK......',
        '......KYYK......',
        '.....KYYYYK.....',
        '.KKKKYYYYYYKKKK.',
        'KYYYYWYYYYWYYYYK',
        '.KYYYWKYYKWYYYK.',
        '..KYYYKYYKYYYK..',
        '...KYYYYYYYYK...',
        '...KYYYYYYYYK...',
        '..KYYYYOYYYYYK..',
        '..KYYYO..OYYYK..',
        '.KYYYO....OYYYK.',
        '.KKKK......KKKK.',
        '................',
        '................'
      ]
    },
    creeper: {
      title: 'Pixel Block Face',
      pal: { K: '#1B2A34', G: '#237841', L: '#BBE90B', D: '#184632' },
      rows: [
        'GLLGGGLGGLGLLGGG',
        'LLGGLGGGGGGLLGGL',
        'GGGLGLLGGGLGLLGG',
        'GLKKKKGGGGKKKKLG',
        'GGKKKKLGGKKKKKGG',
        'LGKKKKGGLKKKKKLG',
        'GGKKKKGGGGKKKKGG',
        'GGLGGGKKKKGGGLGG',
        'LLGGKKKKKKKKGGLL',
        'GGLLKKKKKKKKLLGG',
        'GGLGKKKKKKKKGLGG',
        'GGLLKKKKKKKKLLGG',
        'LLGGKKGGGGKKGGLL',
        'GGLGKKLGGKKKGLGG',
        'GGLLGGGGGGGGLLGG',
        'LGGGLGLLGGLGGLGG'
      ]
    }
  };

  function el(id) { return document.getElementById(id); }

  function showMsg(msg, type) {
    if (typeof window.showToast === 'function') window.showToast(msg, type || 'info');
    else if (typeof showToast === 'function') showToast(msg, type || 'info');
    else console.log('[Voxel]', msg);
  }

  function setLoading(on, txt) {
    var ov = el('loading-overlay'), lb = el('loading-text');
    if (!ov) return;
    if (on && lb) lb.textContent = txt || 'Building Watertight Voxel & LEGO Matrix...';
    ov.classList.toggle('visible', !!on);
  }

  function pushModel(mesh, name, preserveCamera) {
    currentVoxelMesh = mesh;
    if (typeof window.__polymorphSetModel === 'function') {
      window.__polymorphSetModel(mesh, name, { preserveCamera: !!preserveCamera });
      return;
    }
    var v = window.__polymorphViewer || window.Viewer;
    if (v && typeof v.setModel === 'function') {
      v.setModel(mesh, { preserveCamera: !!preserveCamera });
      return;
    }
    document.dispatchEvent(new CustomEvent('voxel3dReady', { detail: { mesh: mesh, name: name } }));
  }

  function loadSpriteIntoEditor(spriteKey) {
    var sp = RETRO_SPRITES[spriteKey] || RETRO_SPRITES.heart;
    for (var y = 0; y < PIXEL_RES; y++) {
      var row = sp.rows[y] || '................';
      for (var x = 0; x < PIXEL_RES; x++) {
        var ch = row[x] || '.';
        pixelGrid[y * PIXEL_RES + x] = sp.pal[ch] || null;
      }
    }
    renderPixelCanvas();
  }

  function renderPixelCanvas() {
    var cvs = el('voxel-pixel-canvas');
    if (!cvs) return;
    var ctx = cvs.getContext('2d');
    var cell = cvs.width / PIXEL_RES;
    ctx.clearRect(0, 0, cvs.width, cvs.height);

    // Checkerboard transparency backdrop
    for (var y = 0; y < PIXEL_RES; y++) {
      for (var x = 0; x < PIXEL_RES; x++) {
        ctx.fillStyle = ((x + y) % 2 === 0) ? '#141926' : '#1b2234';
        ctx.fillRect(x * cell, y * cell, cell, cell);
        var col = pixelGrid[y * PIXEL_RES + x];
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(x * cell + 0.5, y * cell + 0.5, cell - 1, cell - 1);
        }
      }
    }

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 0.75;
    for (var i = 0; i <= PIXEL_RES; i++) {
      ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, cvs.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(cvs.width, i * cell); ctx.stroke();
    }
    if (mirrorX) {
      ctx.strokeStyle = 'rgba(56,189,248,0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cvs.width * 0.5, 0); ctx.lineTo(cvs.width * 0.5, cvs.height); ctx.stroke();
    }
  }

  function applyCanvasPointer(ev) {
    var cvs = el('voxel-pixel-canvas');
    if (!cvs) return;
    var rect = cvs.getBoundingClientRect();
    var px = Math.floor(((ev.clientX - rect.left) / rect.width) * PIXEL_RES);
    var py = Math.floor(((ev.clientY - rect.top) / rect.height) * PIXEL_RES);
    if (px < 0 || px >= PIXEL_RES || py < 0 || py >= PIXEL_RES) return;

    var idx = py * PIXEL_RES + px;
    var eraseNow = activeTool === 'erase' || (ev.buttons === 2);

    if (activeTool === 'pick') {
      if (pixelGrid[idx]) {
        activeBrushColor = pixelGrid[idx];
        activeTool = 'paint';
        updateEditorToolbarUI();
      }
      return;
    }

    var nextColor = eraseNow ? null : activeBrushColor;
    var changed = (pixelGrid[idx] !== nextColor);
    pixelGrid[idx] = nextColor;
    if (mirrorX) {
      var mx = PIXEL_RES - 1 - px;
      var midx = py * PIXEL_RES + mx;
      if (pixelGrid[midx] !== nextColor) changed = true;
      pixelGrid[midx] = nextColor;
    }

    if (changed) {
      inputSource = 'editor';
      voxelImgEl = null;
      var pc = el('voxel-preview-container'), dz = el('voxel-dropzone');
      if (pc) pc.style.display = 'none';
      if (dz) dz.style.display = 'flex';
      renderPixelCanvas();
      scheduleGenerate(true);
    }
  }

  function updateEditorToolbarUI() {
    var swatches = document.querySelectorAll('.voxel-swatch-btn');
    swatches.forEach(function (btn) {
      var match = (btn.dataset.color || '').toLowerCase() === activeBrushColor.toLowerCase();
      btn.style.outline = match ? '2px solid #38bdf8' : '1px solid rgba(255,255,255,0.22)';
      btn.style.transform = match ? 'scale(1.12)' : 'scale(1)';
    });
    ['paint', 'erase', 'pick'].forEach(function (t) {
      var b = el('voxel-tool-' + t);
      if (b) {
        b.style.borderColor = (activeTool === t) ? '#38bdf8' : 'rgba(255,255,255,0.16)';
        b.style.background = (activeTool === t) ? 'rgba(56,189,248,0.22)' : 'rgba(255,255,255,0.04)';
      }
    });
    var mb = el('voxel-tool-mirror');
    if (mb) {
      mb.style.borderColor = mirrorX ? '#38bdf8' : 'rgba(255,255,255,0.16)';
      mb.style.background = mirrorX ? 'rgba(56,189,248,0.22)' : 'rgba(255,255,255,0.04)';
    }
  }

  function hexToRgbaArr(hex) {
    var h = hex.replace('#', '');
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
  }

  // =========================================================================
  // 2. SAMPLE GRID FROM UPLOADED PHOTO OR PIXEL EDITOR (ASPECT-PRESERVING!)
  // =========================================================================
  function sampleInputGrid(p) {
    var targetRes = parseInt(p.res || 28, 10);
    var usePhoto = !!voxelImgEl && inputSource === 'photo';
    var w, h, rgba, activeMask, heightVals = null;

    if (usePhoto) {
      // Preserve natural aspect ratio so portraits are NEVER stretched!
      var natW = voxelImgEl.naturalWidth || voxelImgEl.width || 1;
      var natH = voxelImgEl.naturalHeight || voxelImgEl.height || 1;
      if (natW >= natH) {
        w = targetRes;
        h = Math.max(8, Math.round(targetRes * (natH / natW)));
      } else {
        h = targetRes;
        w = Math.max(8, Math.round(targetRes * (natW / natH)));
      }

      var cvs = document.createElement('canvas');
      cvs.width = w; cvs.height = h;
      var ctx = cvs.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(voxelImgEl, 0, 0, w, h);
      rgba = ctx.getImageData(0, 0, w, h).data;

      activeMask = new Uint8Array(w * h);
      var hasAlpha = false;
      for (var i = 0; i < w * h; i++) {
        if (rgba[i * 4 + 3] < 230) hasAlpha = true;
        activeMask[i] = rgba[i * 4 + 3] > 35 ? 1 : 0;
      }

      // Smart Edge-Connected Background Removal (fixes Foto 1 grey studio backdrop wall!)
      if (p.removeBg && !hasAlpha && window.ReliefMeshCore && window.ReliefMeshCore.segmentSubjectEdgeConnected) {
        var maskF = window.ReliefMeshCore.segmentSubjectEdgeConnected(rgba, w, h, 30);
        var fgCount = 0;
        for (var m = 0; m < w * h; m++) if (maskF[m] > 0.35) fgCount++;
        if (fgCount > w * h * 0.08 && fgCount < w * h * 0.96) {
          for (var m2 = 0; m2 < w * h; m2++) activeMask[m2] = maskF[m2] > 0.35 ? 1 : 0;
        }
      }

      // Retinex Anatomical Depth for Photo 3D Relief (so dark eyes NEVER sink into pits!)
      if (p.relief > 0.05) {
        if (window.ReliefMeshCore && window.ReliefMeshCore.computeMuseumPortraitDepth) {
          var gray = new Float32Array(w * h);
          for (var g = 0; g < w * h; g++) {
            gray[g] = (0.299 * rgba[g * 4] + 0.587 * rgba[g * 4 + 1] + 0.114 * rgba[g * 4 + 2]) / 255;
          }
          var mFloat = new Float32Array(w * h);
          for (var mf = 0; mf < w * h; mf++) mFloat[mf] = activeMask[mf] ? 1.0 : 0.0;
          heightVals = window.ReliefMeshCore.computeMuseumPortraitDepth(gray, mFloat, w, h, {
            domeWeight: 0.45,
            detailWeight: 0.40,
            smoothPasses: 1
          });
        } else {
          heightVals = new Float32Array(w * h);
          for (var h1 = 0; h1 < w * h; h1++) {
            heightVals[h1] = (0.299 * rgba[h1 * 4] + 0.587 * rgba[h1 * 4 + 1] + 0.114 * rgba[h1 * 4 + 2]) / 255;
          }
        }
      }
    } else {
      // Sample cleanly from the 16x16 Pixel Art Editor / Selected Retro Sprite!
      w = PIXEL_RES;
      h = PIXEL_RES;
      rgba = new Uint8ClampedArray(w * h * 4);
      activeMask = new Uint8Array(w * h);
      heightVals = new Float32Array(w * h);
      var anyActive = false;
      for (var k = 0; k < w * h; k++) {
        var hx = pixelGrid[k];
        if (hx) {
          var c4 = hexToRgbaArr(hx);
          rgba[k * 4] = c4[0]; rgba[k * 4 + 1] = c4[1]; rgba[k * 4 + 2] = c4[2]; rgba[k * 4 + 3] = 255;
          activeMask[k] = 1;
          // Higher luminance + interior pixels step slightly higher for crisp 3D pixel relief!
          heightVals[k] = (0.299 * c4[0] + 0.587 * c4[1] + 0.114 * c4[2]) / 255;
          anyActive = true;
        }
      }
      if (!anyActive) {
        // Guard against empty cleared canvas: draw a center pixel so assembly stays valid
        var mid = Math.floor(h / 2) * w + Math.floor(w / 2);
        rgba[mid * 4] = 201; rgba[mid * 4 + 1] = 26; rgba[mid * 4 + 2] = 9; rgba[mid * 4 + 3] = 255;
        activeMask[mid] = 1;
        heightVals[mid] = 0.7;
      }
    }

    return { w: w, h: h, rgba: rgba, activeMask: activeMask, heightVals: heightVals };
  }

  // =========================================================================
  // 3. BUILD WATERTIGHT 3D VOXEL / LEGO / ARCADE LIGHTBOX GROUP
  // =========================================================================
  function buildVoxelModel(p) {
    var T = window.THREE;
    var VCore = window.VoxelMeshCore;
    if (!T || !VCore) throw new Error('VoxelMeshCore or THREE not loaded');

    var sample = sampleInputGrid(p);
    var w = sample.w, h = sample.h;

    // 1. CIELAB Perceptual Color Quantization + Optional Floyd-Steinberg Dithering!
    var quant = VCore.quantizeGridToPalette(
      sample.rgba, sample.activeMask, w, h, p.paletteKey || 'lego_40', !!p.useDither
    );
    lastQuantized = quant;
    lastGridDims = { w: w, h: h };

    // 2. Greedy Brick Packing Optimization (2x4 -> 1x1) & Live BOM!
    var bom = VCore.packBricksGreedy(quant.colorIndices, quant.palette, w, h);
    lastBomData = bom;

    // 3. Build 100% Watertight Non-Overlapping Split-Color Assembly!
    var asm = VCore.buildWatertightVoxelAssembly(T, {
      w: w,
      h: h,
      colorIndices: quant.colorIndices,
      palette: quant.palette,
      heightVals: sample.heightVals,
      style: p.type || 'lego',
      trueLegoScale: !!p.trueLegoScale,
      addStuds: !!p.addStuds,
      addFrame: !!p.addFrame,
      depth: p.depth,
      relief: p.relief,
      targetWidthMm: p.trueLegoScale ? (w * 8.0) : 96
    });

    var grp = new T.Group();
    grp.name = 'Voxel_Watertight_' + (p.type || 'lego');

    var isArcade = (p.type === 'arcade');
    var totalVolCm3 = 0;

    asm.parts.forEach(function (part) {
      var mat;
      var colHex = parseInt(part.hex.replace('#', ''), 16);

      if (part.role === 'housing') {
        mat = new T.MeshStandardMaterial({
          color: 0x151926,
          roughness: 0.62,
          metalness: 0.15
        });
      } else if (part.role === 'base') {
        mat = new T.MeshStandardMaterial({
          color: 0x1c2233,
          roughness: 0.45,
          metalness: 0.12
        });
      } else if (part.role === 'diffuser') {
        // Real backlit glowing arcade LED diffuser look in viewport!
        mat = new T.MeshStandardMaterial({
          color: colHex,
          emissive: colHex,
          emissiveIntensity: 0.55,
          roughness: 0.28,
          metalness: 0.02
        });
      } else {
        // Authentic glossy injection-molded LEGO® ABS plastic with clearcoat!
        if (T.MeshPhysicalMaterial) {
          mat = new T.MeshPhysicalMaterial({
            color: colHex,
            roughness: 0.20,
            metalness: 0.04,
            clearcoat: 0.55,
            clearcoatRoughness: 0.16
          });
        } else {
          mat = new T.MeshStandardMaterial({
            color: colHex,
            roughness: 0.22,
            metalness: 0.05
          });
        }
      }

      var mesh = new T.Mesh(part.geometry, mat);
      mesh.name = part.name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      grp.add(mesh);

      if (window.ReliefMeshCore && window.ReliefMeshCore.computeMeshVolumeCm3) {
        totalVolCm3 += window.ReliefMeshCore.computeMeshVolumeCm3(part.geometry);
      }
    });

    // Optional high-res canvas snapshot stored for SVG/thumbnail helpers
    var snapCanvas = document.createElement('canvas');
    snapCanvas.width = w; snapCanvas.height = h;
    var sCtx = snapCanvas.getContext('2d');
    var sImg = sCtx.createImageData(w, h);
    for (var i = 0; i < w * h; i++) {
      var ci = quant.colorIndices[i];
      if (ci >= 0) {
        var rgb = quant.palette[ci].rgb;
        sImg.data[i * 4] = rgb[0]; sImg.data[i * 4 + 1] = rgb[1]; sImg.data[i * 4 + 2] = rgb[2]; sImg.data[i * 4 + 3] = 255;
      }
    }
    sCtx.putImageData(sImg, 0, 0);
    Object.defineProperty(grp, 'sourceImage', { value: snapCanvas, writable: true, configurable: true, enumerable: false });
    // Note: grp ITSELF is already clean per-color split meshes! No 24x duplicate clones!
    grp.userData.isVoxelModel = true;
    grp.userData.bom = bom;
    grp.userData.assemblyMeta = {
      pitchMm: asm.pitchMm,
      widthMm: asm.totalWidthMm,
      heightMm: asm.totalHeightMm,
      volumeCm3: totalVolCm3
    };

    // Center X/Z and ground at Y=0 cleanly
    grp.updateMatrixWorld(true);
    var box = new T.Box3().setFromObject(grp);
    var cen = new T.Vector3();
    box.getCenter(cen);
    grp.position.x = -cen.x;
    grp.position.z = -cen.z;
    grp.position.y = -box.min.y;
    grp.updateMatrixWorld(true);

    updateBomDashboardUI(bom, asm, totalVolCm3, p);
    return grp;
  }

  function updateBomDashboardUI(bom, asm, volCm3, p) {
    var card = el('voxel-bom-card');
    if (!card) return;
    var savingPct = bom.totalStuds > 0 ? Math.round((1 - bom.totalBricks / bom.totalStuds) * 100) : 0;
    var estPlaG = Math.max(1, Math.round(volCm3 * 1.24 * 0.42)); // ~42% effective FDM infill/shell weight

    var swatchesHtml = bom.usedColors.slice(0, 8).map(function (c) {
      return '<span title="' + c.name + ' (' + c.studs + ' studs)" style="display:inline-flex;align-items:center;gap:3px;background:rgba(255,255,255,0.06);padding:2px 5px;border-radius:4px;font-size:0.65rem;">' +
        '<span style="width:9px;height:9px;border-radius:2px;background:' + c.hex + ';border:1px solid rgba(255,255,255,0.3);display:inline-block;"></span>' +
        c.studs + '</span>';
    }).join('');

    card.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<span style="font-weight:700;color:#fda4af;font-size:0.72rem;">🧱 Live Brick BOM &amp; Print Specs</span>' +
        '<span style="font-size:0.66rem;color:#38bdf8;font-weight:600;">' + (p.trueLegoScale ? 'LEGO® 8.0mm Exact' : asm.pitchMm.toFixed(1) + 'mm Pitch') + '</span>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;font-size:0.68rem;margin-bottom:5px;">' +
        '<div style="background:rgba(0,0,0,0.28);padding:4px;border-radius:4px;text-align:center;"><div style="color:#94a3b8;font-size:0.6rem;">Size (mm)</div><strong>' + Math.round(asm.totalWidthMm) + '×' + Math.round(asm.totalHeightMm) + '</strong></div>' +
        '<div style="background:rgba(0,0,0,0.28);padding:4px;border-radius:4px;text-align:center;"><div style="color:#94a3b8;font-size:0.6rem;">Bricks (-' + savingPct + '%)</div><strong style="color:#4ade80;">' + bom.totalBricks + '</strong></div>' +
        '<div style="background:rgba(0,0,0,0.28);padding:4px;border-radius:4px;text-align:center;"><div style="color:#94a3b8;font-size:0.6rem;">Colors / PLA</div><strong>' + bom.usedColors.length + ' • ~' + estPlaG + 'g</strong></div>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:3px;">' + swatchesHtml + '</div>';
  }

  function readParams() {
    return {
      type: (el('voxel-type-select') || {}).value || 'lego',
      depth: parseFloat((el('voxel-depth-slider') || {}).value || 8.0),
      relief: parseFloat((el('voxel-relief-slider') || {}).value || 2.5),
      textureMode: (el('voxel-texture-select') || {}).value || 'mosaic',
      paletteKey: (el('voxel-palette-select') || {}).value || 'lego_40',
      res: parseInt((el('voxel-res-select') || {}).value || 28, 10),
      addStuds: !!(el('voxel-stud-toggle') || { checked: true }).checked,
      trueLegoScale: !!(el('voxel-true-lego-toggle') || {}).checked,
      useDither: !!(el('voxel-dither-toggle') || {}).checked,
      addFrame: !!(el('voxel-frame-toggle') || {}).checked,
      removeBg: !!(el('voxel-removebg-toggle') || {}).checked,
      layFlat: !!(el('voxel-layflat-toggle') || { checked: true }).checked
    };
  }

  function generateVoxel(preserveCamera) {
    setLoading(true, 'Building Watertight Voxel & LEGO® Matrix...');
    setTimeout(function () {
      try {
        var p = readParams();
        var model = buildVoxelModel(p);
        pushModel(model, 'voxel_' + p.type + (p.trueLegoScale ? '_LEGO8mm' : ''), preserveCamera);
        if (!preserveCamera) {
          showMsg('Watertight 3D Voxel / LEGO® model generated (' + (lastBomData ? lastBomData.usedColors.length : 1) + ' colors)!', 'success');
        }
      } catch (err) {
        console.error('[VoxelEngine]', err);
        showMsg('Voxel Error: ' + err.message, 'error');
      } finally {
        setLoading(false);
      }
    }, 25);
  }

  function scheduleGenerate(preserveCamera) {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(function () {
      generateVoxel(preserveCamera !== false);
    }, 140);
  }

  function handleVoxelImage(file) {
    if (!file || !file.type.startsWith('image/')) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      var img = new Image();
      img.onload = function () {
        voxelImgEl = img;
        inputSource = 'photo';
        var p = el('voxel-preview-img'), c = el('voxel-preview-container'), dz = el('voxel-dropzone');
        if (p) p.src = ev.target.result;
        if (c) c.style.display = 'block';
        if (dz) dz.style.display = 'none';
        generateVoxel(false);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  async function doExport(fmt) {
    if (!currentVoxelMesh) { showMsg('Please generate a Voxel model first!', 'warning'); return; }
    var p = readParams();
    var layFlat = !!p.layFlat;
    setLoading(true, 'Exporting ' + fmt.toUpperCase() + '...');
    try {
      if (fmt === 'guide') {
        if (!lastBomData || !lastQuantized || !window.VoxelMeshCore) {
          showMsg('Generate a Voxel mosaic first to create its Brick Assembly Guide!', 'warning');
          return;
        }
        var title = (inputSource === 'photo') ? 'Photo LEGO Mosaic' : ((RETRO_SPRITES[(el('voxel-preset-select') || {}).value] || {}).title || 'Custom Pixel Art');
        var html = window.VoxelMeshCore.generateAssemblyGuideHTML(
          lastBomData, lastQuantized.colorIndices, lastQuantized.palette, lastGridDims.w, lastGridDims.h, title
        );
        var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        if (window.ModelConverters && ModelConverters.triggerDownload) {
          ModelConverters.triggerDownload(blob, 'LEGO_Brick_Assembly_Guide_BOM.html');
        }
        showMsg('Printable Brick Assembly Guide & BOM exported!', 'success');
        return;
      }

      if (fmt === '3mf' && window.ModelConverters && ModelConverters.export3MF) {
        var r3 = await ModelConverters.export3MF(currentVoxelMesh, 'Voxel_LEGO_AMS_MultiColor', { layFlatZUp: layFlat });
        ModelConverters.triggerDownload(r3.blob, r3.filename);
        showMsg('True Split-Color Bambu AMS .3MF exported!', 'success');
        return;
      }
      if (fmt === 'stl' && window.ModelConverters && ModelConverters.exportSTL) {
        var rs = await ModelConverters.exportSTL(currentVoxelMesh, 'voxel_lego_watertight', { layFlatZUp: layFlat });
        ModelConverters.triggerDownload(rs.blob, rs.filename);
        showMsg('Watertight .STL exported' + (layFlat ? ' (Laid Flat for Zero Supports)!' : '!'), 'success');
        return;
      }
      var r = await ModelConverters.exportModel(currentVoxelMesh, fmt, 'voxel_lego_model');
      ModelConverters.triggerDownload(r.blob, r.filename);
      showMsg('Exported ' + fmt.toUpperCase() + ' successfully!', 'success');
    } catch (e) {
      console.error('[VoxelExport]', e);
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
      scheduleGenerate(true);
    });
    upd();
  }

  function initPixelEditor() {
    var swWrap = el('voxel-swatch-bar');
    if (swWrap) {
      swWrap.innerHTML = '';
      EDITOR_SWATCHES.forEach(function (hex) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'voxel-swatch-btn';
        b.dataset.color = hex;
        b.title = hex;
        b.style.cssText = 'width:18px;height:18px;border-radius:4px;border:none;cursor:pointer;padding:0;background:' + hex + ';transition:transform 0.1s;';
        b.addEventListener('click', function () {
          activeBrushColor = hex;
          activeTool = 'paint';
          updateEditorToolbarUI();
        });
        swWrap.appendChild(b);
      });
    }

    var cvs = el('voxel-pixel-canvas');
    if (cvs) {
      cvs.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      cvs.addEventListener('pointerdown', function (e) {
        isDrawing = true;
        if (cvs.setPointerCapture) try { cvs.setPointerCapture(e.pointerId); } catch (_) {}
        applyCanvasPointer(e);
      });
      cvs.addEventListener('pointermove', function (e) {
        if (isDrawing) applyCanvasPointer(e);
      });
      window.addEventListener('pointerup', function () { isDrawing = false; });
    }

    ['paint', 'erase', 'pick'].forEach(function (t) {
      var b = el('voxel-tool-' + t);
      if (b) b.addEventListener('click', function () { activeTool = t; updateEditorToolbarUI(); });
    });

    var mb = el('voxel-tool-mirror');
    if (mb) {
      mb.addEventListener('click', function () {
        mirrorX = !mirrorX;
        updateEditorToolbarUI();
        renderPixelCanvas();
      });
    }

    var cb = el('voxel-tool-clear');
    if (cb) {
      cb.addEventListener('click', function () {
        pixelGrid.fill(null);
        inputSource = 'editor';
        renderPixelCanvas();
        scheduleGenerate(true);
      });
    }

    loadSpriteIntoEditor((el('voxel-preset-select') || {}).value || 'heart');
    updateEditorToolbarUI();
  }

  function init() {
    initPixelEditor();

    var dz = el('voxel-dropzone'), fi = el('voxel-file-input');
    if (dz && fi) {
      dz.addEventListener('click', function () { fi.click(); });
      ['dragenter', 'dragover'].forEach(function (ev) {
        dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('dragover'); });
      });
      ['dragleave', 'drop'].forEach(function (ev) {
        dz.addEventListener(ev, function (e) {
          e.preventDefault();
          dz.classList.remove('dragover');
          if (ev === 'drop' && e.dataTransfer.files[0]) handleVoxelImage(e.dataTransfer.files[0]);
        });
      });
      fi.addEventListener('change', function () { if (fi.files[0]) handleVoxelImage(fi.files[0]); });
    }

    var clr = el('voxel-preview-clear');
    if (clr) {
      clr.addEventListener('click', function () {
        voxelImgEl = null;
        inputSource = 'preset';
        var c = el('voxel-preview-container'), d = el('voxel-dropzone');
        if (c) c.style.display = 'none';
        if (d) d.style.display = 'flex';
        generateVoxel(false);
      });
    }

    var presetSel = el('voxel-preset-select');
    if (presetSel) {
      presetSel.addEventListener('change', function () {
        voxelImgEl = null;
        inputSource = 'preset';
        var c = el('voxel-preview-container'), d = el('voxel-dropzone');
        if (c) c.style.display = 'none';
        if (d) d.style.display = 'flex';
        loadSpriteIntoEditor(presetSel.value);
        generateVoxel(false);
      });
    }

    wireSlider('voxel-depth-slider', 'voxel-depth-val');
    wireSlider('voxel-relief-slider', 'voxel-relief-val');

    [
      'voxel-type-select', 'voxel-texture-select', 'voxel-palette-select',
      'voxel-res-select', 'voxel-stud-toggle', 'voxel-true-lego-toggle',
      'voxel-dither-toggle', 'voxel-frame-toggle', 'voxel-removebg-toggle'
    ].forEach(function (id) {
      var node = el(id);
      if (node) node.addEventListener('change', function () { scheduleGenerate(false); });
    });

    var gb = el('btn-generate-voxel');
    if (gb) gb.addEventListener('click', function () { generateVoxel(false); });

    var estl = el('btn-export-voxel-stl');
    if (estl) estl.addEventListener('click', function () { doExport('stl'); });
    var eglb = el('btn-export-voxel-glb');
    if (eglb) eglb.addEventListener('click', function () { doExport('glb'); });
    var e3mf = el('btn-export-voxel-3mf');
    if (e3mf) e3mf.addEventListener('click', function () { doExport('3mf'); });
    var ehtml = el('btn-export-voxel-html');
    if (ehtml) ehtml.addEventListener('click', function () { doExport('html'); });
    var eguide = el('btn-export-voxel-guide');
    if (eguide) eguide.addEventListener('click', function () { doExport('guide'); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.__voxelEngine = {
    generate: function () { generateVoxel(false); },
    getLastBOM: function () { return lastBomData; }
  };
})();
