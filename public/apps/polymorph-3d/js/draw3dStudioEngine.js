/**
 * PolyMorph 3D Studio — Draw 3D & 4D Pro Interactive Studio Engine v2.0
 * ---------------------------------------------------------------------
 * Powers #tab-draw-3d with:
 * - Sketch Pad Pro: 25-step Undo/Redo (Ctrl+Z/Y), TRUE Bilateral Mirror (2x), Radial Kaleidoscope (3x..12x),
 *   Smooth Stroke Stabilizer, Filled & Outlined Shapes, Text/Emoji Stamp, Photo Trace Underlay, Multi-Stroke & Multi-Color!
 * - All 23 Watertight Modes powered by Draw3DCore (19 rebuilt + 4 brand-new: Wax Seal, Flexi Toy, DIY 6mm LED Channel, Shadow Lantern!)
 * - Real Live Microphone & MP3/WAV Web Audio FFT Engine + 4D Timeline Scrubber & Freeze-to-STL!
 * - Clean `exportCleanGroup` separation (strips preview LED lights from STL/GLB/3MF/USDZ/AR!)
 * - Automatic 4D animation & microphone cleanup on tab leave!
 */
(function () {
  'use strict';

  var drawCanvas = null;
  var drawCtx = null;
  var isInitialized = false;
  var isDrawing = false;
  var currentTool = 'pen'; // 'pen','line','circle','rect','fill','text','eraser'
  var currentColor = '#00f0ff';
  var currentBrush = 16;
  var fillShapes = true;
  var lastLoadedPreset = 'teddy';
  var strokes = []; // [{ color, points: [{x, y}] }]
  var activeStroke = null;
  var undoStack = []; // [{ imgData, strokesSnapshot }]
  var redoStack = [];
  var dualCanvasA = null;
  var dualCanvasB = null;

  var currentDisplayGroup = null;
  var currentCleanGroup = null;
  var anim4DId = null;
  var is4DPaused = false;
  var manualScrubVal = 0.35; // 0..1 when paused
  var rebuildTimer = null;

  // Live Web Audio FFT state (Mic or Uploaded MP3/WAV)
  var audioCtx = null;
  var analyser = null;
  var freqBins = null;
  var micStream = null;
  var audioElement = null;
  var audioSourceMode = 'synth'; // 'synth' | 'mic' | 'file'

  function el(id) { return document.getElementById(id); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function showMsg(msg, type) {
    if (typeof window.showToast === 'function') window.showToast(msg, type || 'info');
    else if (typeof showToast === 'function') showToast(msg, type || 'info');
    else console.log('[Draw3D]', msg);
  }

  function setLoading(on, txt) {
    var ov = el('loading-overlay'), lb = el('loading-text');
    if (!ov) return;
    if (on && lb) lb.textContent = txt || 'Sculpting Watertight 3D / 4D Model...';
    ov.classList.toggle('visible', !!on);
  }

  function pushModel(displayGrp, cleanGrp, name, preserveCamera) {
    currentDisplayGroup = displayGrp;
    currentCleanGroup = cleanGrp;
    if (typeof window.__polymorphSetModel === 'function') {
      window.__polymorphSetModel(displayGrp, name, { preserveCamera: !!preserveCamera });
      return;
    }
    var v = window.__polymorphViewer || window.Viewer;
    if (v && typeof v.setModel === 'function') {
      v.setModel(displayGrp, { preserveCamera: !!preserveCamera });
    }
  }

  function stop4DAnimation() {
    if (anim4DId) { cancelAnimationFrame(anim4DId); anim4DId = null; }
  }

  function stopLiveAudio() {
    if (micStream) {
      micStream.getTracks().forEach(function (t) { try { t.stop(); } catch (_) {} });
      micStream = null;
    }
    if (audioElement) {
      try { audioElement.pause(); } catch (_) {}
      audioElement = null;
    }
    audioSourceMode = 'synth';
    var micBtn = el('btn-draw3d-mic-toggle');
    if (micBtn) {
      micBtn.textContent = '🎤 Live Mic FFT';
      micBtn.classList.remove('active');
    }
  }

  function start4DAnimation() {
    stop4DAnimation();
    var tickLoop = function () {
      if (currentDisplayGroup && currentDisplayGroup.userData && typeof currentDisplayGroup.userData.tick4D === 'function') {
        if (!is4DPaused) {
          var speed = parseFloat((el('draw3d-4d-speed-slider') || {}).value || 1.0);
          currentDisplayGroup.userData.tick4D(0.016 * speed, false);
        }
      }
      anim4DId = requestAnimationFrame(tickLoop);
    };
    anim4DId = requestAnimationFrame(tickLoop);
  }

  // =========================================================================
  // 1. UNDO / REDO HISTORY STACK (25 STEPS!)
  // =========================================================================
  function cloneStrokes(arr) {
    return arr.map(function (s) {
      return { color: s.color, points: s.points.map(function (p) { return { x: p.x, y: p.y }; }) };
    });
  }

  function pushHistory() {
    if (!drawCanvas || !drawCtx) return;
    undoStack.push({
      imgData: drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height),
      strokes: cloneStrokes(strokes)
    });
    if (undoStack.length > 26) undoStack.shift();
    redoStack = [];
    updateHistoryButtons();
  }

  function doUndo() {
    if (undoStack.length <= 1 || !drawCanvas || !drawCtx) return;
    redoStack.push(undoStack.pop());
    var prev = undoStack[undoStack.length - 1];
    drawCtx.putImageData(prev.imgData, 0, 0);
    strokes = cloneStrokes(prev.strokes);
    updateHistoryButtons();
    scheduleBuild(true);
  }

  function doRedo() {
    if (redoStack.length === 0 || !drawCanvas || !drawCtx) return;
    var next = redoStack.pop();
    undoStack.push(next);
    drawCtx.putImageData(next.imgData, 0, 0);
    strokes = cloneStrokes(next.strokes);
    updateHistoryButtons();
    scheduleBuild(true);
  }

  function updateHistoryButtons() {
    var u = el('btn-draw-undo'), r = el('btn-draw-redo');
    if (u) u.disabled = undoStack.length <= 1;
    if (r) r.disabled = redoStack.length === 0;
  }

  // =========================================================================
  // 2. 12 CURATED PRO SKETCH PRESETS (INCLUDING MULTI-COLOR TEDDY DEFAULT!)
  // =========================================================================
  function drawPresetSketch(canvas, preset) {
    var ctx = canvas.getContext('2d');
    var w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var outStrokes = [];

    if (preset === 'teddy') {
      // Adorable Multi-Color Teddy Bear (Warm Caramel + Cream Belly/Snout + Rosy Pink Ears + Obsidian Eyes!)
      ctx.fillStyle = '#d98a3c';
      // Ears
      ctx.beginPath(); ctx.arc(w * 0.34, h * 0.24, 24, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.66, h * 0.24, 24, 0, Math.PI * 2); ctx.fill();
      // Arms & Legs
      ctx.beginPath(); ctx.arc(w * 0.26, h * 0.56, 22, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.74, h * 0.56, 22, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.36, h * 0.80, 23, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.64, h * 0.80, 23, 0, Math.PI * 2); ctx.fill();
      // Torso & Head
      ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.64, 52, 56, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.37, 44, 0, Math.PI * 2); ctx.fill();
      // Rosy pink inner ears
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.arc(w * 0.34, h * 0.24, 12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.66, h * 0.24, 12, 0, Math.PI * 2); ctx.fill();
      // Warm cream tummy & muzzle
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.66, 29, 32, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.42, 18, 13, 0, 0, Math.PI * 2); ctx.fill();
      // Cute dark eyes & nose
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(w * 0.43, h * 0.34, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.57, h * 0.34, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.40, 7, 5, 0, 0, Math.PI * 2); ctx.fill();

      var ptsT = [];
      for (var ti = 0; ti <= 24; ti++) {
        var ta = (ti / 24) * Math.PI * 2;
        ptsT.push({ x: w * 0.5 + Math.cos(ta) * 60, y: h * 0.5 + Math.sin(ta) * 70 });
      }
      outStrokes.push({ color: '#d98a3c', points: ptsT });
    } else if (preset === 'heart') {
      ctx.fillStyle = '#ff007f';
      ctx.strokeStyle = '#ff007f';
      ctx.lineWidth = 10;
      var ptsH = [];
      ctx.beginPath();
      for (var a = 0; a <= Math.PI * 2; a += 0.08) {
        var hx = 16 * Math.pow(Math.sin(a), 3);
        var hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
        var px = w * 0.5 + hx * 5.8, py = h * 0.48 + hy * 5.8;
        ptsH.push({ x: px, y: py });
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      outStrokes.push({ color: '#ff007f', points: ptsH });
    } else if (preset === 'star') {
      ctx.fillStyle = '#ffd166';
      var ptsS = [];
      ctx.beginPath();
      for (var i = 0; i < 10; i++) {
        var r = (i % 2 === 0) ? 96 : 42;
        var ang = (i / 10) * Math.PI * 2 - Math.PI * 0.5;
        var sx = w * 0.5 + Math.cos(ang) * r, sy = h * 0.52 + Math.sin(ang) * r;
        ptsS.push({ x: sx, y: sy });
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.closePath(); ctx.fill();
      outStrokes.push({ color: '#ffd166', points: ptsS });
    } else if (preset === 'butterfly') {
      // Multi-color symmetrical butterfly
      ctx.fillStyle = '#00f0ff';
      [[-1, -1], [1, -1]].forEach(function (s) {
        ctx.beginPath(); ctx.ellipse(w * 0.5 + s[0] * 48, h * 0.38, 46, 36, s[0] * 0.35, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#a855f7';
      [[-1, 1], [1, 1]].forEach(function (s) {
        ctx.beginPath(); ctx.ellipse(w * 0.5 + s[0] * 38, h * 0.64, 34, 30, -s[0] * 0.3, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.52, 11, 56, 0, 0, Math.PI * 2); ctx.fill();
      outStrokes.push({ color: '#00f0ff', points: [{ x: w * 0.25, y: h * 0.38 }, { x: w * 0.5, y: h * 0.52 }, { x: w * 0.75, y: h * 0.38 }] });
    } else if (preset === 'vase_profile') {
      var prof = [
        { x: w * 0.5 + 34, y: h * 0.90 }, { x: w * 0.5 + 52, y: h * 0.74 },
        { x: w * 0.5 + 72, y: h * 0.52 }, { x: w * 0.5 + 36, y: h * 0.30 },
        { x: w * 0.5 + 48, y: h * 0.14 }
      ];
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(prof[0].x, prof[0].y);
      prof.forEach(function (p) { ctx.lineTo(p.x, p.y); });
      ctx.stroke();
      outStrokes.push({ color: '#ffd166', points: prof });
    } else if (preset === 'crown') {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(w * 0.18, h * 0.74);
      ctx.lineTo(w * 0.14, h * 0.34);
      ctx.lineTo(w * 0.34, h * 0.52);
      ctx.lineTo(w * 0.50, h * 0.24);
      ctx.lineTo(w * 0.66, h * 0.52);
      ctx.lineTo(w * 0.86, h * 0.34);
      ctx.lineTo(w * 0.82, h * 0.74);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e11d48';
      ctx.beginPath(); ctx.arc(w * 0.50, h * 0.58, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#00f0ff';
      ctx.beginPath(); ctx.arc(w * 0.30, h * 0.60, 9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.70, h * 0.60, 9, 0, Math.PI * 2); ctx.fill();
      outStrokes.push({ color: '#f59e0b', points: [{ x: w * 0.18, y: h * 0.74 }, { x: w * 0.5, y: h * 0.24 }, { x: w * 0.82, y: h * 0.74 }] });
    } else if (preset === 'cat') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.56, 68, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w * 0.26, h * 0.44); ctx.lineTo(w * 0.24, h * 0.18); ctx.lineTo(w * 0.44, h * 0.34); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w * 0.74, h * 0.44); ctx.lineTo(w * 0.76, h * 0.18); ctx.lineTo(w * 0.56, h * 0.34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.moveTo(w * 0.30, h * 0.39); ctx.lineTo(w * 0.28, h * 0.25); ctx.lineTo(w * 0.40, h * 0.35); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w * 0.70, h * 0.39); ctx.lineTo(w * 0.72, h * 0.25); ctx.lineTo(w * 0.60, h * 0.35); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(w * 0.40, h * 0.52, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.60, h * 0.52, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.arc(w * 0.50, h * 0.61, 7, 0, Math.PI * 2); ctx.fill();
      outStrokes.push({ color: '#f97316', points: [{ x: w * 0.24, y: h * 0.18 }, { x: w * 0.5, y: h * 0.74 }, { x: w * 0.76, y: h * 0.18 }] });
    } else if (preset === 'mandala') {
      ctx.lineWidth = 8;
      for (var k = 0; k < 8; k++) {
        var ma = (k / 8) * Math.PI * 2;
        ctx.fillStyle = (k % 2 === 0) ? '#00f0ff' : '#a855f7';
        ctx.beginPath();
        ctx.ellipse(w * 0.5 + Math.cos(ma) * 52, h * 0.5 + Math.sin(ma) * 52, 34, 16, ma, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, 28, 0, Math.PI * 2); ctx.fill();
      outStrokes.push({ color: '#00f0ff', points: [{ x: w * 0.5, y: h * 0.18 }, { x: w * 0.82, y: h * 0.5 }, { x: w * 0.5, y: h * 0.82 }, { x: w * 0.18, y: h * 0.5 }] });
    } else if (preset === 'bolt') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(w * 0.56, h * 0.12); ctx.lineTo(w * 0.24, h * 0.54); ctx.lineTo(w * 0.48, h * 0.54);
      ctx.lineTo(w * 0.40, h * 0.88); ctx.lineTo(w * 0.76, h * 0.44); ctx.lineTo(w * 0.52, h * 0.44);
      ctx.closePath(); ctx.fill();
      outStrokes.push({ color: '#facc15', points: [{ x: w * 0.56, y: h * 0.12 }, { x: w * 0.34, y: h * 0.52 }, { x: w * 0.64, y: h * 0.46 }, { x: w * 0.40, y: h * 0.88 }] });
    } else {
      // Spiral (Neon Tube / DNA / LED Channel favorite!)
      ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 12;
      var ptsSp = [];
      ctx.beginPath();
      for (var sa = 0; sa < Math.PI * 5.2; sa += 0.12) {
        var sr = 12 + sa * 5.4;
        var spx = w * 0.5 + Math.cos(sa) * sr, spy = h * 0.5 + Math.sin(sa) * sr;
        ptsSp.push({ x: spx, y: spy });
        if (sa === 0) ctx.moveTo(spx, spy); else ctx.lineTo(spx, spy);
      }
      ctx.stroke();
      outStrokes.push({ color: '#00f0ff', points: ptsSp });
    }
    return outStrokes;
  }

  // =========================================================================
  // 3. PBR MATERIAL FACTORY (WITH PHYSICAL CLEARCOAT & MULTI-COLOR SUPPORT!)
  // =========================================================================
  function createPBRMaterial(colorHex, finish, useVertexColors) {
    var T = window.THREE;
    var baseCol = useVertexColors ? 0xffffff : new T.Color(colorHex || '#00f0ff');
    var opts = { color: baseCol, vertexColors: !!useVertexColors, roughness: 0.26, metalness: 0.12 };

    if (finish === 'gold_24k') { opts.color = useVertexColors ? 0xffffff : 0xfbbf24; opts.roughness = 0.14; opts.metalness = 0.94; }
    else if (finish === 'silver_925') { opts.color = useVertexColors ? 0xffffff : 0xe2e8f0; opts.roughness = 0.12; opts.metalness = 0.94; }
    else if (finish === 'rose_gold') { opts.color = useVertexColors ? 0xffffff : 0xf4a296; opts.roughness = 0.15; opts.metalness = 0.90; }
    else if (finish === 'emerald_gem') { opts.color = 0x059669; opts.vertexColors = false; opts.roughness = 0.08; opts.metalness = 0.15; opts.transparent = true; opts.opacity = 0.88; }
    else if (finish === 'ruby_gem') { opts.color = 0xe11d48; opts.vertexColors = false; opts.roughness = 0.08; opts.metalness = 0.15; opts.transparent = true; opts.opacity = 0.88; }
    else if (finish === 'obsidian_gem') { opts.color = 0x111827; opts.vertexColors = false; opts.roughness = 0.08; opts.metalness = 0.82; }
    else if (finish === 'mylar_silver') { opts.color = 0xf1f5f9; opts.vertexColors = false; opts.roughness = 0.06; opts.metalness = 0.96; }
    else if (finish === 'mylar_gold') { opts.color = 0xf59e0b; opts.vertexColors = false; opts.roughness = 0.07; opts.metalness = 0.94; }
    else if (finish === 'mylar_rosegold') { opts.color = 0xf43f5e; opts.vertexColors = false; opts.roughness = 0.08; opts.metalness = 0.92; }
    else if (finish === 'iridescent') { opts.roughness = 0.10; opts.metalness = 0.85; opts.emissive = new T.Color(0x1e0838); }
    else if (finish === 'neon_glow') { opts.emissive = new T.Color(colorHex || '#00f0ff'); opts.emissiveIntensity = 0.85; opts.roughness = 0.12; opts.metalness = 0.15; }
    else if (finish === 'ceramic') { opts.roughness = 0.18; opts.metalness = 0.04; }
    else if (finish === 'crystal') { opts.roughness = 0.06; opts.metalness = 0.08; opts.transparent = true; opts.opacity = 0.82; }
    else if (finish === 'clay') { opts.roughness = 0.78; opts.metalness = 0.0; }
    else if (finish === 'wood_walnut') { opts.color = 0x5c3720; opts.vertexColors = false; opts.roughness = 0.62; opts.metalness = 0.04; }

    if (T.MeshPhysicalMaterial && (finish === 'glossy' || finish === 'ceramic' || finish === 'crystal')) {
      opts.clearcoat = 0.65;
      opts.clearcoatRoughness = 0.14;
      return new T.MeshPhysicalMaterial(opts);
    }
    return new T.MeshStandardMaterial(opts);
  }

  // =========================================================================
  // 4. MASTER 23-MODE BUILDER
  // =========================================================================
  function updateSubpanels() {
    var mode = (el('draw3d-mode-select') || {}).value || 'inflatable';
    var map = {
      'draw3d-inflatable-params': (mode === 'inflatable' || mode === 'hypermorph_4d' || mode === 'voronoi_lattice' || mode === 'multilayer_topo' || mode === 'sound_wave_4d' || mode === 'stained_glass' || mode === 'flexi_toy'),
      'draw3d-keychain-params': (mode === 'keychain'),
      'draw3d-ring-params': (mode === 'ring_wrap'),
      'draw3d-lithophane-params': (mode === 'lithophane'),
      'draw3d-coin-params': (mode === 'coin_medal'),
      'draw3d-origami-params': (mode === 'origami_crystal'),
      'draw3d-spinner-params': (mode === 'kinetic_spinner'),
      'draw3d-puzzle-params': (mode === 'puzzle_3d'),
      'draw3d-audio-params': (mode === 'sound_wave_4d'),
      'draw3d-cookie-params': (mode === 'cookie_cutter'),
      'draw3d-helix-params': (mode === 'dna_helix'),
      'draw3d-lathe-params': (mode === 'lathe'),
      'draw3d-tube-params': (mode === 'tube' || mode === 'led_channel'),
      'draw3d-4d-params': (mode === 'hypermorph_4d' || mode === 'morph4d_dual' || mode === 'tesseract_4d' || mode === 'sound_wave_4d'),
      'draw3d-dualmorph-params': (mode === 'morph4d_dual'),
      'draw3d-wax-params': (mode === 'wax_seal'),
      'draw3d-flexi-params': (mode === 'flexi_toy'),
      'draw3d-lantern-params': (mode === 'gobo_lantern')
    };
    Object.keys(map).forEach(function (id) {
      var node = el(id);
      if (node) node.style.display = map[id] ? 'block' : 'none';
    });

    var sym = parseInt((el('draw3d-symmetry-select') || {}).value || '1', 10);
    var symLine = el('draw3d-symmetry-line');
    if (symLine) symLine.style.display = (mode === 'lathe' || sym > 1) ? 'block' : 'none';
  }

  function updateSpecsCard(mode, cleanGrp, extra) {
    var card = el('draw3d-specs-card');
    if (!card || !cleanGrp) return;
    var T = window.THREE;
    cleanGrp.updateMatrixWorld(true);
    var box = new T.Box3().setFromObject(cleanGrp);
    var sz = new T.Vector3(); box.getSize(sz);
    var volCm3 = 0;
    cleanGrp.traverse(function (c) {
      if (c.isMesh && c.geometry && window.ReliefMeshCore && window.ReliefMeshCore.computeMeshVolumeCm3) {
        volCm3 += window.ReliefMeshCore.computeMeshVolumeCm3(c.geometry);
      }
    });
    var plaG = Math.max(2, Math.round(volCm3 * 1.24 * 0.45));
    card.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;">' +
        '<span style="font-weight:700;color:#7dd3fc;font-size:0.70rem;">🧊 Watertight 3D/4D Specs</span>' +
        '<span style="font-size:0.62rem;color:#4ade80;font-weight:700;">✓ Print-Ready Manifold</span>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;font-size:0.65rem;">' +
        '<div style="background:rgba(0,0,0,0.28);padding:3px;border-radius:4px;text-align:center;"><div style="color:#94a3b8;font-size:0.57rem;">Size (mm)</div><strong>' + Math.round(sz.x) + '×' + Math.round(sz.y) + '×' + Math.round(sz.z) + '</strong></div>' +
        '<div style="background:rgba(0,0,0,0.28);padding:3px;border-radius:4px;text-align:center;"><div style="color:#94a3b8;font-size:0.57rem;">Est. PLA</div><strong style="color:#4ade80;">~' + plaG + 'g</strong></div>' +
        '<div style="background:rgba(0,0,0,0.28);padding:3px;border-radius:4px;text-align:center;"><div style="color:#94a3b8;font-size:0.57rem;">Mode</div><strong style="color:#c4b5fd;">' + (extra || mode) + '</strong></div>' +
      '</div>';
  }

  function buildDraw3DModel(reframe) {
    var T = window.THREE;
    var Core = window.Draw3DCore;
    if (!T || !Core || !drawCanvas) return;

    stop4DAnimation();
    updateSubpanels();

    var mode = (el('draw3d-mode-select') || {}).value || 'inflatable';
    var finish = (el('draw3d-material-finish') || {}).value || 'glossy';
    var depthMm = parseFloat((el('draw3d-depth-slider') || {}).value || 28);
    var res = parseInt((el('draw3d-res-slider') || {}).value || '110', 10);
    var smooth = parseInt((el('draw3d-smoothness-slider') || {}).value || '3', 10);
    var profile = (el('draw3d-inflation-profile') || {}).value || 'dome';
    var flatBack = !!(el('draw3d-flatback-toggle') || {}).checked;
    var useMultiColor = (el('draw3d-multicolor-toggle') || { checked: true }).checked;

    var cleanGrp = new T.Group();
    cleanGrp.name = 'Draw3D_' + mode;
    var displayGrp = new T.Group();
    displayGrp.name = cleanGrp.name;
    displayGrp.add(cleanGrp);

    var extraLabel = mode;
    var tickFn = null;

    try {
      if (mode === 'inflatable' || mode === 'hypermorph_4d' || mode === 'sound_wave_4d') {
        var inf = Core.buildInflatable(T, drawCanvas, {
          depthMm: depthMm, resolution: Math.min(mode === 'inflatable' ? res : 84, 150),
          smoothness: smooth, profile: profile, flatBack: flatBack, useMultiColor: useMultiColor, color: currentColor
        });
        if (!inf || !inf.geometry) return;
        var matI = createPBRMaterial(currentColor, finish, inf.hasVertexColors);
        var meshI = new T.Mesh(inf.geometry, matI);
        meshI.name = 'Inflatable_Sculpture';
        cleanGrp.add(meshI);

        if (mode === 'hypermorph_4d' || mode === 'sound_wave_4d') {
          var origPos = inf.geometry.attributes.position.array.slice();
          var morphType = (el('draw3d-4d-morph-type') || {}).value || 'pulse';
          var audioPreset = (el('draw3d-audio-preset') || {}).value || 'synthwave';
          var tAcc = 0;

          tickFn = function (dt, forceScrub) {
            if (forceScrub) tAcc = manualScrubVal * Math.PI * 4;
            else tAcc += dt * 3.0;
            var posArr = inf.geometry.attributes.position.array;
            var nV = posArr.length / 3;
            var bass = 0, mid = 0, high = 0;
            if (mode === 'sound_wave_4d' && analyser && freqBins && audioSourceMode !== 'synth') {
              analyser.getByteFrequencyData(freqBins);
              for (var b = 0; b < 8; b++) bass += freqBins[b];
              for (var m = 8; m < 24; m++) mid += freqBins[m];
              for (var h = 24; h < 48; h++) high += freqBins[h];
              bass = (bass / (8 * 255)) * 2.4;
              mid = (mid / (16 * 255)) * 2.2;
              high = (high / (24 * 255)) * 2.0;
            }
            for (var i = 0; i < nV; i++) {
              var i3 = i * 3;
              var ox = origPos[i3], oy = origPos[i3 + 1], oz = origPos[i3 + 2];
              if (mode === 'sound_wave_4d') {
                var rD = Math.hypot(ox, oy);
                var wv;
                if (audioSourceMode !== 'synth' && analyser) {
                  wv = Math.sin(rD * 0.25 - tAcc * 2.2) * (2.0 + bass * 8.0) +
                       Math.cos(ox * 0.22 + tAcc) * (mid * 5.0) +
                       Math.sin(oy * 0.35 - tAcc * 1.6) * (high * 4.0);
                } else if (audioPreset === 'bass_drop') {
                  wv = Math.sin(rD * 0.24 - tAcc * 2.2) * 4.5;
                } else if (audioPreset === 'cyber_cymatics') {
                  wv = Math.sin(ox * 0.28 + tAcc) * Math.cos(oy * 0.28 + tAcc) * 4.2;
                } else {
                  wv = (Math.sin(rD * 0.28 - tAcc * 1.6) + Math.sin(ox * 0.2 + tAcc)) * 2.8;
                }
                posArr[i3] = ox; posArr[i3 + 1] = oy; posArr[i3 + 2] = oz + (oz >= 0 ? wv : -wv * 0.3);
              } else if (morphType === 'cymatic_wave') {
                var d = Math.hypot(ox, oy);
                posArr[i3] = ox; posArr[i3 + 1] = oy;
                posArr[i3 + 2] = oz + Math.sin(d * 0.28 - tAcc * 2) * Math.cos(ox * 0.18 + tAcc) * 4.0;
              } else if (morphType === 'temporal_growth') {
                var gF = 0.25 + 0.75 * ((Math.sin(tAcc * 0.6) + 1) * 0.5);
                posArr[i3] = ox * gF; posArr[i3 + 1] = oy * gF; posArr[i3 + 2] = oz * gF;
              } else if (morphType === 'twist_vortex') {
                var ang = Math.sin(tAcc * 0.8) * (oy / 35) * 0.9;
                var ca = Math.cos(ang), sa = Math.sin(ang);
                posArr[i3] = ox * ca - oz * sa; posArr[i3 + 1] = oy; posArr[i3 + 2] = ox * sa + oz * ca;
              } else {
                var sc = 1.0 + Math.sin(tAcc) * 0.16;
                posArr[i3] = ox * sc; posArr[i3 + 1] = oy * sc; posArr[i3 + 2] = oz * (1.0 + Math.sin(tAcc * 1.4) * 0.25);
              }
            }
            inf.geometry.attributes.position.needsUpdate = true;
            inf.geometry.computeVertexNormals();
          };
          extraLabel = mode === 'sound_wave_4d' ? 'Audio FFT 4D' : '4D Hyper-Morph';
        }
      } else if (mode === 'keychain') {
        var kc = Core.buildKeychain(T, drawCanvas, {
          baseThickness: parseFloat((el('draw3d-keychain-base-slider') || {}).value || 3.0),
          reliefHeight: parseFloat((el('draw3d-keychain-relief-slider') || {}).value || 2.5),
          keychainShape: (el('draw3d-keychain-shape') || {}).value || 'rounded_rect',
          ringStyle: (el('draw3d-keychain-ring-style') || {}).value || 'top_loop',
          color: currentColor
        });
        if (!kc || !kc.baseGeometry) return;
        var baseHex = (el('draw3d-keychain-base-color') || {}).value || '#1e293b';
        var bMesh = new T.Mesh(kc.baseGeometry, createPBRMaterial(baseHex, 'glossy', false));
        bMesh.name = 'Keychain_BasePlate';
        cleanGrp.add(bMesh);
        if (kc.reliefGeometry) {
          var rMesh = new T.Mesh(kc.reliefGeometry, createPBRMaterial(currentColor, finish, useMultiColor));
          rMesh.name = 'Keychain_Relief_MultiColor';
          cleanGrp.add(rMesh);
        }
        extraLabel = '2-Color Keychain';
      } else if (mode === 'ring_wrap') {
        var ringGeo = Core.buildComfortFitRing(T, drawCanvas, {
          ringDiameter: parseFloat((el('draw3d-ring-diam-slider') || {}).value || 18.1),
          bandWidth: parseFloat((el('draw3d-ring-width-slider') || {}).value || 8.0),
          reliefMode: (el('draw3d-ring-relief-mode') || {}).value || 'emboss'
        });
        var ringMat = createPBRMaterial(currentColor, finish === 'glossy' ? 'gold_24k' : finish, false);
        cleanGrp.add(new T.Mesh(ringGeo, ringMat));
        extraLabel = 'Comfort-Fit Ring';
      } else if (mode === 'lithophane') {
        var lithoGeo = Core.buildLithophaneLamp(T, drawCanvas, {
          curveAngle: parseFloat((el('draw3d-litho-arc-slider') || {}).value || 120),
          maxThick: parseFloat((el('draw3d-litho-thick-slider') || {}).value || 3.2)
        });
        var lithoMat = new T.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0x3b2608, emissiveIntensity: 0.25, roughness: 0.55, metalness: 0.02 });
        cleanGrp.add(new T.Mesh(lithoGeo, lithoMat));
        // Preview-only warm LED orb behind shade (strictly excluded from cleanGrp!)
        var bulbPrev = new T.Mesh(new T.SphereGeometry(5, 14, 10), new T.MeshBasicMaterial({ color: 0xffd27d }));
        bulbPrev.position.set(0, 0, -24);
        bulbPrev.userData.isPreviewOnly = true; bulbPrev.userData.isHelper = true;
        displayGrp.add(bulbPrev);
        extraLabel = 'Lithophane Lamp';
      } else if (mode === 'coin_medal') {
        var cm = Core.buildCoinMedal(T, drawCanvas, {
          diameter: parseFloat((el('draw3d-coin-diam-slider') || {}).value || 42),
          reedCount: parseInt((el('draw3d-coin-reeds-slider') || {}).value || '100', 10),
          hasRibbonLoop: !!(el('draw3d-coin-ribbon-toggle') || {}).checked
        });
        var cMat = createPBRMaterial(currentColor, finish === 'glossy' ? 'gold_24k' : finish, false);
        cleanGrp.add(new T.Mesh(cm.coinGeometry, cMat));
        if (cm.loopGeometry) cleanGrp.add(new T.Mesh(cm.loopGeometry, cMat));
        extraLabel = 'Reeded Coin';
      } else if (mode === 'origami_crystal') {
        var oriGeo = Core.buildOrigamiCrystal(T, drawCanvas, {
          depthMm: depthMm,
          facetDetail: parseInt((el('draw3d-origami-facet-slider') || {}).value || '22', 10),
          color: currentColor
        });
        if (!oriGeo) return;
        var flatGeo = oriGeo.toNonIndexed ? oriGeo.toNonIndexed() : oriGeo;
        flatGeo.computeVertexNormals();
        var oMat = createPBRMaterial(currentColor, finish === 'glossy' ? 'emerald_gem' : finish, false);
        oMat.flatShading = true;
        cleanGrp.add(new T.Mesh(flatGeo, oMat));
        extraLabel = 'Low-Poly Crystal';
      } else if (mode === 'cookie_cutter') {
        var cc = Core.buildCookieCutterAndStamp(T, drawCanvas, {
          cutHeight: parseFloat((el('draw3d-cookie-height-slider') || {}).value || 16),
          handleLipWidth: parseFloat((el('draw3d-cookie-lip-slider') || {}).value || 5.0),
          includeStamp: (el('draw3d-cookie-stamp-toggle') || { checked: true }).checked
        });
        if (!cc || !cc.cutterGeometry) return;
        var cutMesh = new T.Mesh(cc.cutterGeometry, createPBRMaterial('#ec4899', 'glossy', false));
        cutMesh.name = 'Cookie_Cutter_Blade';
        cleanGrp.add(cutMesh);
        if (cc.stampGeometry) {
          var stMesh = new T.Mesh(cc.stampGeometry, createPBRMaterial('#38bdf8', 'glossy', false));
          stMesh.name = 'Matching_Clay_Stamp';
          stMesh.position.x = 84; // Place stamp neatly side-by-side on the print bed!
          cleanGrp.add(stMesh);
        }
        extraLabel = 'Cutter + Stamp';
      } else if (mode === 'dna_helix') {
        var dna = Core.buildDNAHelix(T, strokes, {
          turns: parseFloat((el('draw3d-helix-turns-slider') || {}).value || 3.5),
          strands: parseInt((el('draw3d-helix-strands') || {}).value || '2', 10),
          canvasWidth: drawCanvas.width, canvasHeight: drawCanvas.height
        });
        var sColors = [currentColor, '#ff007f'];
        dna.strandGeos.forEach(function (g, i) {
          cleanGrp.add(new T.Mesh(g, createPBRMaterial(sColors[i % 2], finish, false)));
        });
        if (dna.rungGeoA) cleanGrp.add(new T.Mesh(dna.rungGeoA, createPBRMaterial('#ffd166', 'glossy', false)));
        if (dna.rungGeoB) cleanGrp.add(new T.Mesh(dna.rungGeoB, createPBRMaterial('#10b981', 'glossy', false)));
        extraLabel = 'Watertight DNA';
      } else if (mode === 'kinetic_spinner') {
        var sp = Core.buildKineticSpinner(T, drawCanvas, {
          lobes: parseInt((el('draw3d-spinner-lobes') || {}).value || '3', 10)
        });
        if (!sp || !sp.bodyGeometry) return;
        var spMesh = new T.Mesh(sp.bodyGeometry, createPBRMaterial(currentColor, finish, false));
        spMesh.name = 'Kinetic_Spinner_608Bearing';
        cleanGrp.add(spMesh);
        displayGrp.userData.isSpinning = false;
        displayGrp.userData.spinSpeed = 0;
        tickFn = function (dt) {
          if (displayGrp.userData.isSpinning) {
            cleanGrp.rotation.z += displayGrp.userData.spinSpeed * dt;
            displayGrp.userData.spinSpeed *= 0.992;
            if (displayGrp.userData.spinSpeed < 0.05) displayGrp.userData.isSpinning = false;
          }
        };
        extraLabel = '608 Bearing Hole';
      } else if (mode === 'puzzle_3d') {
        var puz = Core.buildJigsawPuzzle(T, drawCanvas, {
          gridN: parseInt((el('draw3d-puzzle-grid') || {}).value || '3', 10),
          depthMm: Math.min(18, Math.max(5, depthMm * 0.35)),
          color: currentColor
        });
        var expl = parseFloat((el('draw3d-puzzle-explode-slider') || {}).value || 0);
        var pMat = createPBRMaterial(currentColor, finish, useMultiColor);
        puz.pieces.forEach(function (pc, i) {
          var pm = new T.Mesh(pc.geometry, pMat);
          pm.name = 'Jigsaw_Piece_' + (i + 1);
          pm.userData.dirX = pc.dirX; pm.userData.dirY = pc.dirY;
          pm.position.set(pc.dirX * (expl / 10), pc.dirY * (expl / 10), 0);
          cleanGrp.add(pm);
        });
        displayGrp.userData.setExplode = function (d) {
          cleanGrp.children.forEach(function (ch) {
            if (ch.userData.dirX !== undefined) {
              ch.position.x = ch.userData.dirX * (d / 10);
              ch.position.y = ch.userData.dirY * (d / 10);
            }
          });
        };
        extraLabel = puz.pieces.length + '-Piece Jigsaw';
      } else if (mode === 'stained_glass') {
        var sg = Core.buildStainedGlass(T, drawCanvas, { color: currentColor });
        if (!sg) return;
        if (sg.leadGeometry) {
          var leadMesh = new T.Mesh(sg.leadGeometry, createPBRMaterial('#1f2937', 'obsidian_gem', false));
          leadMesh.name = 'Tiffany_Lead_Cames';
          cleanGrp.add(leadMesh);
        }
        if (sg.glassGeometry) {
          var gMat = createPBRMaterial(currentColor, 'crystal', true);
          var gMesh = new T.Mesh(sg.glassGeometry, gMat);
          gMesh.name = 'Stained_Glass_Panes';
          cleanGrp.add(gMesh);
        }
        extraLabel = '3D Lead Cames';
      } else if (mode === 'voronoi_lattice') {
        var vGeo = Core.buildVoronoiLattice(T, drawCanvas, { depthMm: Math.min(24, depthMm * 0.65), strutRadius: 2.3, cellCount: 24 });
        if (!vGeo) return;
        cleanGrp.add(new T.Mesh(vGeo, createPBRMaterial(currentColor, finish === 'glossy' ? 'silver_925' : finish, false)));
        extraLabel = 'Solid Voronoi 3D';
      } else if (mode === 'lathe') {
        var lGeo = Core.buildHollowLatheVessel(T, strokes, {
          flutes: parseInt((el('draw3d-lathe-flutes-slider') || {}).value || '0', 10),
          twist: parseFloat((el('draw3d-lathe-twist-slider') || {}).value || '0'),
          wallMm: parseFloat((el('draw3d-lathe-wall-slider') || {}).value || '3.2'),
          canvasWidth: drawCanvas.width, canvasHeight: drawCanvas.height
        });
        cleanGrp.add(new T.Mesh(lGeo, createPBRMaterial(currentColor, finish === 'glossy' ? 'ceramic' : finish, false)));
        extraLabel = 'Hollow Vessel';
      } else if (mode === 'tube') {
        var tb = Core.buildMultiStrokeNeonTubes(T, strokes, {
          tubeRadius: parseFloat((el('draw3d-tuberadius-slider') || {}).value || 3.2),
          profileShape: (el('draw3d-tube-profile') || {}).value || 'round',
          addNeonBacking: !!(el('draw3d-neon-backing-toggle') || {}).checked,
          color: currentColor, canvasWidth: drawCanvas.width, canvasHeight: drawCanvas.height
        });
        tb.tubes.forEach(function (tItem, i) {
          var m = new T.Mesh(tItem.geometry, createPBRMaterial(tItem.color, finish === 'glossy' ? 'neon_glow' : finish, false));
          m.name = 'Neon_Stroke_' + (i + 1);
          cleanGrp.add(m);
        });
        if (tb.backingGeometry) {
          var bk = new T.Mesh(tb.backingGeometry, createPBRMaterial('#ffffff', 'crystal', false));
          bk.name = 'Acrylic_Sign_Backing';
          cleanGrp.add(bk);
        }
        extraLabel = tb.tubes.length + '-Stroke Neon';
      } else if (mode === 'multilayer_topo') {
        var tpGeo = Core.buildMultiLayerTopo(T, drawCanvas, {
          baseHeight: Math.max(3, depthMm * 0.2),
          layerStepHeight: Math.max(4, depthMm * 0.22),
          tiers: 5,
          useCanvasColor: !useMultiColor
        });
        if (!tpGeo) return;
        cleanGrp.add(new T.Mesh(tpGeo, createPBRMaterial('#ffffff', finish, true)));
        extraLabel = '5-Tier Topo';
      } else if (mode === 'morph4d_dual') {
        if (!dualCanvasA) {
          dualCanvasA = document.createElement('canvas'); dualCanvasA.width = drawCanvas.width; dualCanvasA.height = drawCanvas.height;
          drawPresetSketch(dualCanvasA, 'heart');
        }
        if (!dualCanvasB) {
          dualCanvasB = document.createElement('canvas'); dualCanvasB.width = drawCanvas.width; dualCanvasB.height = drawCanvas.height;
          drawPresetSketch(dualCanvasB, 'star');
        }
        var asLoft = !!(el('draw3d-dualmorph-loft-toggle') || {}).checked;
        if (asLoft) {
          var loftGeo = Core.build4DTimeSliceLoftStatue(T, dualCanvasA, dualCanvasB, { statueHeight: 74, twistDeg: 45 });
          cleanGrp.add(new T.Mesh(loftGeo, createPBRMaterial(currentColor, finish, false)));
          extraLabel = '4D Time-Slice Statue';
        } else {
          var dm = Core.buildDualSketchMorph(T, dualCanvasA, dualCanvasB, { depthMm: depthMm });
          if (!dm) return;
          var dmMat = createPBRMaterial('#00f0ff', finish, false);
          var cA = new T.Color('#00f0ff'), cB = new T.Color('#ff007f');
          cleanGrp.add(new T.Mesh(dm.geometry, dmMat));
          var mTime = 0;
          tickFn = function (dt, forceScrub) {
            var fac = forceScrub ? manualScrubVal : ((Math.sin(mTime += dt * 2.2) + 1) * 0.5);
            dm.applyMorphFactor(fac);
            if (dmMat.color) dmMat.color.copy(cA).lerp(cB, fac);
          };
          tickFn(0, is4DPaused);
          extraLabel = '4D Morph A➔B';
        }
      } else if (mode === 'tesseract_4d') {
        var tess = Core.buildSolidTesseract4D(T, { sizeMm: 26, strutRadius: 1.8 });
        var tMat = createPBRMaterial(currentColor, finish === 'glossy' ? 'iridescent' : finish, false);
        var tMesh = new T.Mesh(tess.geometry, tMat);
        tMesh.name = 'Solid_4D_Tesseract_Polytope';
        cleanGrp.add(tMesh);
        var aXW = 0.45, aZW = 0.35;
        tickFn = function (dt, forceScrub) {
          if (forceScrub) { aXW = manualScrubVal * Math.PI * 2; aZW = manualScrubVal * Math.PI * 1.5; }
          else { aXW += dt * 0.75; aZW += dt * 0.55; }
          var nextGeo = tess.rebuildAtAngles(aXW, aZW);
          if (tMesh.geometry && tMesh.geometry.dispose) tMesh.geometry.dispose();
          tMesh.geometry = nextGeo;
        };
        extraLabel = 'Solid 4D Hypercube';
      } else if (mode === 'wax_seal') {
        var ws = Core.buildWaxSealStamp(T, drawCanvas, {
          diameter: parseFloat((el('draw3d-wax-diam-slider') || {}).value || 30)
        });
        cleanGrp.add(new T.Mesh(ws.handleGeometry, createPBRMaterial('#5c3720', 'wood_walnut', false)));
        if (ws.dieGeometry) {
          var dieMesh = new T.Mesh(ws.dieGeometry, createPBRMaterial('#fbbf24', 'gold_24k', false));
          dieMesh.name = 'Brass_Mirrored_Seal_Die';
          cleanGrp.add(dieMesh);
        }
        extraLabel = 'Mirrored Wax Seal';
      } else if (mode === 'flexi_toy') {
        var fl = Core.buildFlexiToy(T, drawCanvas, {
          segments: parseInt((el('draw3d-flexi-segs-slider') || {}).value || '5', 10),
          depthMm: Math.min(20, Math.max(9, depthMm * 0.45)),
          color: currentColor
        });
        if (!fl || !fl.bodyGeometry) return;
        cleanGrp.add(new T.Mesh(fl.bodyGeometry, createPBRMaterial(currentColor, finish, useMultiColor)));
        if (fl.hingeGeometry) cleanGrp.add(new T.Mesh(fl.hingeGeometry, createPBRMaterial('#334155', 'glossy', false)));
        extraLabel = 'Articulated Flexi';
      } else if (mode === 'led_channel') {
        var ch = Core.buildLEDChannelSign(T, strokes, {
          slotWidthMm: 6.0,
          canvasWidth: drawCanvas.width, canvasHeight: drawCanvas.height,
          color: currentColor
        });
        ch.channels.forEach(function (cItem, i) {
          var cm2 = new T.Mesh(cItem.geometry, createPBRMaterial('#1e293b', 'glossy', false));
          cm2.name = 'LED_Channel_6mm_' + (i + 1);
          cleanGrp.add(cm2);
        });
        extraLabel = '6mm LED Channel';
      } else if (mode === 'gobo_lantern') {
        var glGeo = Core.buildShadowLantern(T, drawCanvas, {
          radiusMm: parseFloat((el('draw3d-lantern-rad-slider') || {}).value || 34),
          heightMm: parseFloat((el('draw3d-lantern-height-slider') || {}).value || 78)
        });
        cleanGrp.add(new T.Mesh(glGeo, createPBRMaterial(currentColor, finish === 'glossy' ? 'obsidian_gem' : finish, false)));
        // Warm glowing tea-light orb inside (preview only!)
        var candle = new T.Mesh(new T.SphereGeometry(7, 14, 10), new T.MeshBasicMaterial({ color: 0xffb74d }));
        candle.position.set(0, 14, 0);
        candle.userData.isPreviewOnly = true; candle.userData.isHelper = true;
        displayGrp.add(candle);
        extraLabel = 'Shadow Lantern';
      }

      // Center & ground cleanly
      cleanGrp.updateMatrixWorld(true);
      var b0 = new T.Box3().setFromObject(cleanGrp);
      if (!b0.isEmpty()) {
        var c0 = new T.Vector3(); b0.getCenter(c0);
        cleanGrp.children.forEach(function (ch) {
          ch.position.x -= c0.x; ch.position.y -= b0.min.y; ch.position.z -= c0.z;
        });
      }
      displayGrp.userData.exportCleanGroup = cleanGrp;
      displayGrp.userData.isDraw3DModel = true;
      if (tickFn) {
        displayGrp.userData.is4D = true;
        displayGrp.userData.tick4D = tickFn;
      }

      updateSpecsCard(mode, cleanGrp, extraLabel);
      pushModel(displayGrp, cleanGrp, 'Draw3D_' + mode + '.glb', !reframe);
      if (tickFn) start4DAnimation();
    } catch (err) {
      console.error('[Draw3DStudio]', err);
      showMsg('Draw 3D Error: ' + err.message, 'error');
    }
  }

  function scheduleBuild(preserveCam) {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(function () {
      buildDraw3DModel(!preserveCam);
    }, 135);
  }

  // =========================================================================
  // 5. SKETCH PAD PRO: TRUE BILATERAL MIRROR, RADIAL SYMMETRY, SMOOTH PEN,
  //    FILLED SHAPES, TEXT/EMOJI STAMP, FLOOD FILL & PHOTO TRACE UNDERLAY!
  // =========================================================================
  function getSymmetryPoints(px, py, sym) {
    var cx = drawCanvas.width * 0.5, cy = drawCanvas.height * 0.5;
    var dx = px - cx, dy = py - cy;
    if (sym === 2) {
      // TRUE BILATERAL LEFT-RIGHT MIRROR! (Fixes Bug #1 where 2x rotated 180° upside down!)
      return [{ x: px, y: py }, { x: cx - dx, y: py }];
    }
    var pts = [];
    for (var k = 0; k < sym; k++) {
      var a = (k / sym) * Math.PI * 2;
      pts.push({ x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a) });
    }
    return pts;
  }

  function performFloodFill(startX, startY) {
    var w = drawCanvas.width, h = drawCanvas.height;
    var imgData = drawCtx.getImageData(0, 0, w, h);
    var d = imgData.data;
    var px = clamp(Math.floor(startX), 0, w - 1), py = clamp(Math.floor(startY), 0, h - 1);
    var s0 = (py * w + px) * 4;
    var tr = d[s0], tg = d[s0 + 1], tb = d[s0 + 2], ta = d[s0 + 3];
    var hex = currentColor.replace('#', '');
    var fr = parseInt(hex.slice(0, 2), 16) || 0, fg = parseInt(hex.slice(2, 4), 16) || 0, fb = parseInt(hex.slice(4, 6), 16) || 0;
    if (Math.abs(tr - fr) < 8 && Math.abs(tg - fg) < 8 && Math.abs(tb - fb) < 8 && ta > 245) return;

    var q = new Int32Array(w * h), vis = new Uint8Array(w * h);
    var qh = 0, qt = 0, st = py * w + px;
    vis[st] = 1; q[qt++] = st;
    while (qh < qt) {
      var p = q[qh++], x = p % w, y = (p - x) / w, i4 = p * 4;
      d[i4] = fr; d[i4 + 1] = fg; d[i4 + 2] = fb; d[i4 + 3] = 255;
      var nbs = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (var n = 0; n < 4; n++) {
        var np = nbs[n];
        if (np >= 0 && !vis[np]) {
          var j4 = np * 4;
          if (Math.abs(d[j4] - tr) <= 38 && Math.abs(d[j4 + 1] - tg) <= 38 && Math.abs(d[j4 + 2] - tb) <= 38 && Math.abs(d[j4 + 3] - ta) <= 38) {
            vis[np] = 1; q[qt++] = np;
          }
        }
      }
    }
    drawCtx.putImageData(imgData, 0, 0);
  }

  function wireCanvasInteractions() {
    var lastPt = null, startPt = null, snap = null;

    function getPos(e) {
      var rect = drawCanvas.getBoundingClientRect();
      var cx = e.clientX !== undefined ? e.clientX : (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
      var cy = e.clientY !== undefined ? e.clientY : (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
      return { x: (cx - rect.left) * (drawCanvas.width / rect.width), y: (cy - rect.top) * (drawCanvas.height / rect.height) };
    }

    drawCanvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      var pos = getPos(e);
      var sym = parseInt((el('draw3d-symmetry-select') || {}).value || '1', 10);

      if (currentTool === 'fill') {
        lastLoadedPreset = 'custom';
        performFloodFill(pos.x, pos.y);
        pushHistory();
        scheduleBuild(true);
        return;
      }
      if (currentTool === 'text') {
        lastLoadedPreset = 'custom';
        var txt = (el('draw3d-stamp-text') || {}).value || '★';
        drawCtx.save();
        drawCtx.globalCompositeOperation = 'source-over';
        drawCtx.fillStyle = currentColor;
        drawCtx.font = 'bold ' + Math.max(24, currentBrush * 3.2) + 'px "Segoe UI", Arial, sans-serif';
        drawCtx.textAlign = 'center'; drawCtx.textBaseline = 'middle';
        drawCtx.fillText(txt, pos.x, pos.y);
        drawCtx.restore();
        pushHistory();
        scheduleBuild(true);
        return;
      }

      isDrawing = true;
      lastLoadedPreset = 'custom';
      startPt = pos;
      lastPt = pos;
      snap = drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height);

      if (currentTool !== 'eraser') {
        activeStroke = { color: currentColor, points: [pos] };
        strokes.push(activeStroke);
      } else {
        activeStroke = null;
      }

      drawCtx.lineCap = 'round';
      drawCtx.lineJoin = 'round';
      drawCtx.lineWidth = currentBrush;
      drawCtx.globalCompositeOperation = (currentTool === 'eraser') ? 'destination-out' : 'source-over';
      drawCtx.strokeStyle = currentColor;
      drawCtx.fillStyle = currentColor;

      if (currentTool === 'pen' || currentTool === 'eraser') {
        getSymmetryPoints(pos.x, pos.y, sym).forEach(function (sp) {
          drawCtx.beginPath();
          drawCtx.arc(sp.x, sp.y, currentBrush * 0.5, 0, Math.PI * 2);
          drawCtx.fill();
        });
      }
    });

    drawCanvas.addEventListener('pointermove', function (e) {
      if (!isDrawing) return;
      e.preventDefault();
      var raw = getPos(e);
      // Smooth stroke stabilization for pen!
      var pos = (currentTool === 'pen' && lastPt)
        ? { x: lastPt.x * 0.35 + raw.x * 0.65, y: lastPt.y * 0.35 + raw.y * 0.65 }
        : raw;

      var sym = parseInt((el('draw3d-symmetry-select') || {}).value || '1', 10);

      if (currentTool === 'line' || currentTool === 'circle' || currentTool === 'rect') {
        if (!snap) return;
        drawCtx.putImageData(snap, 0, 0);
        drawCtx.globalCompositeOperation = 'source-over';
        drawCtx.strokeStyle = currentColor;
        drawCtx.fillStyle = currentColor;
        drawCtx.lineWidth = currentBrush;

        var sPts = getSymmetryPoints(startPt.x, startPt.y, sym);
        var ePts = getSymmetryPoints(pos.x, pos.y, sym);
        for (var k = 0; k < sPts.length; k++) {
          var p0 = sPts[k], p1 = ePts[k];
          drawCtx.beginPath();
          if (currentTool === 'line') {
            drawCtx.moveTo(p0.x, p0.y); drawCtx.lineTo(p1.x, p1.y); drawCtx.stroke();
          } else if (currentTool === 'rect') {
            var rx = Math.min(p0.x, p1.x), ry = Math.min(p0.y, p1.y);
            var rw = Math.abs(p1.x - p0.x), rh = Math.abs(p1.y - p0.y);
            if (fillShapes) drawCtx.fillRect(rx, ry, rw, rh);
            else drawCtx.strokeRect(rx, ry, rw, rh);
          } else if (currentTool === 'circle') {
            drawCtx.ellipse((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, Math.max(1, Math.abs(p1.x - p0.x) * 0.5), Math.max(1, Math.abs(p1.y - p0.y) * 0.5), 0, 0, Math.PI * 2);
            if (fillShapes) drawCtx.fill(); else drawCtx.stroke();
          }
        }
        if (activeStroke) activeStroke.points = [startPt, pos];
      } else if (lastPt) {
        var aPts = getSymmetryPoints(lastPt.x, lastPt.y, sym);
        var bPts = getSymmetryPoints(pos.x, pos.y, sym);
        for (var k2 = 0; k2 < aPts.length; k2++) {
          drawCtx.beginPath();
          drawCtx.moveTo(aPts[k2].x, aPts[k2].y);
          drawCtx.lineTo(bPts[k2].x, bPts[k2].y);
          drawCtx.stroke();
        }
        if (activeStroke) activeStroke.points.push(pos);
      }
      lastPt = pos;
    });

    function finishStroke() {
      if (!isDrawing) return;
      isDrawing = false;
      activeStroke = null;
      snap = null;
      pushHistory();
      scheduleBuild(true);
    }

    drawCanvas.addEventListener('pointerup', finishStroke);
    drawCanvas.addEventListener('pointercancel', finishStroke);
    drawCanvas.addEventListener('pointerleave', finishStroke);
  }

  // =========================================================================
  // 6. LIVE MICROPHONE & MP3/WAV AUDIO FFT FOR 4D SOUND WAVE!
  // =========================================================================
  async function toggleLiveMic() {
    var micBtn = el('btn-draw3d-mic-toggle');
    if (audioSourceMode === 'mic') {
      stopLiveAudio();
      showMsg('Live Microphone FFT stopped (switched to Synthwave).', 'info');
      return;
    }
    stopLiveAudio();
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Microphone API unavailable in this browser.');
      }
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      freqBins = new Uint8Array(analyser.frequencyBinCount);
      var src = audioCtx.createMediaStreamSource(micStream);
      src.connect(analyser);
      audioSourceMode = 'mic';
      if (micBtn) { micBtn.textContent = '🔴 Stop Live Mic'; micBtn.classList.add('active'); }
      is4DPaused = false;
      showMsg('🎤 Live Microphone FFT active! Speak or play music to sculpt in 4D!', 'success');
    } catch (e) {
      showMsg('Microphone access declined or unavailable: ' + e.message, 'warning');
    }
  }

  function handleAudioFile(file) {
    if (!file) return;
    stopLiveAudio();
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var url = URL.createObjectURL(file);
      audioElement = new Audio(url);
      audioElement.loop = true;
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      freqBins = new Uint8Array(analyser.frequencyBinCount);
      var src = audioCtx.createMediaElementSource(audioElement);
      src.connect(analyser);
      analyser.connect(audioCtx.destination);
      audioElement.play();
      audioSourceMode = 'file';
      is4DPaused = false;
      showMsg('🎵 Playing "' + file.name + '" — live 4D soundwave sculpting!', 'success');
    } catch (e) {
      showMsg('Audio file error: ' + e.message, 'error');
    }
  }

  // =========================================================================
  // 7. CLEAN EXPORT SUITE (STRICTLY STRIPS PREVIEW LIGHTS!)
  // =========================================================================
  async function doExport(fmt) {
    var target = currentCleanGroup;
    if (!target) {
      buildDraw3DModel(false);
      target = currentCleanGroup;
    }
    if (!target) { showMsg('Draw or select a preset first!', 'warning'); return; }
    var mode = (el('draw3d-mode-select') || {}).value || 'model';
    setLoading(true, 'Exporting Watertight ' + fmt.toUpperCase() + '...');
    try {
      if (fmt === 'html' && window.ModelConverters && ModelConverters.generateStandaloneHTML) {
        var htmlBlob = await ModelConverters.generateStandaloneHTML(target, 'Draw3D_' + mode);
        ModelConverters.triggerDownload(htmlBlob, 'Draw3D_' + mode + '_3D_viewer.html');
        showMsg('Standalone HTML 3D Viewer exported!', 'success');
        return;
      }
      if (fmt === '3mf' && window.ModelConverters && ModelConverters.export3MF) {
        var r3 = await ModelConverters.export3MF(target, 'Draw3D_' + mode);
        ModelConverters.triggerDownload(r3.blob, r3.filename);
        showMsg('Watertight Multi-Color .3MF exported!', 'success');
        return;
      }
      var r = await ModelConverters.exportModel(target, fmt, 'Draw3D_' + mode);
      ModelConverters.triggerDownload(r.blob, r.filename);
      showMsg('Exported Draw3D_' + mode + '.' + fmt + ' successfully!', 'success');
    } catch (e) {
      console.error('[Draw3DExport]', e);
      showMsg('Export error: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function wireSlider(sid, vid, suffix, liveBuild) {
    var s = el(sid), v = el(vid);
    if (!s || !v) return;
    function upd() { v.textContent = s.value + (suffix || s.dataset.unit || ''); }
    s.addEventListener('input', function () {
      upd();
      if (liveBuild !== false) scheduleBuild(true);
    });
    upd();
  }

  function init() {
    drawCanvas = el('draw3d-canvas');
    if (!drawCanvas || isInitialized) return;
    isInitialized = true;
    drawCtx = drawCanvas.getContext('2d');
    wireCanvasInteractions();

    // Tool buttons
    var toolIds = [
      ['btn-draw-tool-pen', 'pen'], ['btn-draw-tool-line', 'line'],
      ['btn-draw-tool-circle', 'circle'], ['btn-draw-tool-rect', 'rect'],
      ['btn-draw-tool-fill', 'fill'], ['btn-draw-tool-text', 'text'],
      ['btn-draw-tool-eraser', 'eraser']
    ];
    function selectTool(t) {
      currentTool = t;
      toolIds.forEach(function (pair) {
        var b = el(pair[0]);
        if (b) b.classList.toggle('active', pair[1] === t);
      });
      var textRow = el('draw3d-text-stamp-row');
      if (textRow) textRow.style.display = (t === 'text') ? 'flex' : 'none';
    }
    toolIds.forEach(function (pair) {
      var b = el(pair[0]);
      if (b) b.addEventListener('click', function () { selectTool(pair[1]); });
    });

    var fillTog = el('draw3d-fill-shapes-toggle');
    if (fillTog) fillTog.addEventListener('change', function () { fillShapes = !!fillTog.checked; });

    var uBtn = el('btn-draw-undo'); if (uBtn) uBtn.addEventListener('click', doUndo);
    var rBtn = el('btn-draw-redo'); if (rBtn) rBtn.addEventListener('click', doRedo);
    window.addEventListener('keydown', function (e) {
      var tab = el('tab-draw-3d');
      if (!tab || tab.style.display === 'none') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); doRedo(); }
    });

    var clrBtn = el('btn-draw-tool-clear');
    if (clrBtn) {
      clrBtn.addEventListener('click', function () {
        drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
        strokes = [];
        pushHistory();
        showMsg('Sketch canvas cleared!', 'info');
      });
    }

    // Photo Trace Underlay Upload & Opacity
    var traceBtn = el('btn-draw3d-trace-upload'), traceInp = el('draw3d-trace-file');
    var traceImg = el('draw3d-trace-img'), traceOp = el('draw3d-trace-opacity');
    if (traceBtn && traceInp) {
      traceBtn.addEventListener('click', function () { traceInp.click(); });
      traceInp.addEventListener('change', function () {
        var f = traceInp.files && traceInp.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function (ev) {
          if (traceImg) { traceImg.src = ev.target.result; traceImg.style.display = 'block'; traceImg.style.opacity = ((traceOp ? traceOp.value : 35) / 100); }
          showMsg('📸 Trace image loaded underneath canvas! Draw right over it!', 'success');
        };
        rd.readAsDataURL(f);
      });
    }
    if (traceOp && traceImg) {
      traceOp.addEventListener('input', function () { traceImg.style.opacity = parseFloat(traceOp.value) / 100; });
    }
    var traceClr = el('btn-draw3d-trace-clear');
    if (traceClr && traceImg) {
      traceClr.addEventListener('click', function () { traceImg.style.display = 'none'; traceImg.src = ''; if (traceInp) traceInp.value = ''; });
    }

    // Color Swatches
    document.querySelectorAll('.draw3d-color-swatch').forEach(function (sw) {
      sw.addEventListener('click', function () {
        document.querySelectorAll('.draw3d-color-swatch').forEach(function (s) { s.classList.remove('active'); s.style.borderColor = 'rgba(255,255,255,0.3)'; });
        sw.classList.add('active'); sw.style.borderColor = '#ffffff';
        currentColor = sw.dataset.color || '#00f0ff';
        if (currentTool === 'eraser') selectTool('pen');
        scheduleBuild(true);
      });
    });

    // Preset Sketch Buttons
    document.querySelectorAll('.draw3d-preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = btn.dataset.preset || 'teddy';
        lastLoadedPreset = p;
        strokes = drawPresetSketch(drawCanvas, p);
        pushHistory();
        buildDraw3DModel(true);
      });
    });

    // Ring US/EU Quick Size Dropdown
    var ringSizeSel = el('draw3d-ring-size-preset');
    if (ringSizeSel) {
      ringSizeSel.addEventListener('change', function () {
        var d = parseFloat(ringSizeSel.value);
        if (Number.isFinite(d)) {
          var sl = el('draw3d-ring-diam-slider'), vl = el('draw3d-ring-diam-val');
          if (sl) sl.value = d;
          if (vl) vl.textContent = d.toFixed(1) + 'mm';
          scheduleBuild(true);
        }
      });
    }

    // Dual-Sketch Morph A / B Capture & Presets
    var capA = el('btn-draw3d-capture-frame-a');
    if (capA) capA.addEventListener('click', function () {
      dualCanvasA = document.createElement('canvas'); dualCanvasA.width = drawCanvas.width; dualCanvasA.height = drawCanvas.height;
      dualCanvasA.getContext('2d').drawImage(drawCanvas, 0, 0);
      showMsg('Frame A captured! Draw Frame B for 4D Morph.', 'success');
      buildDraw3DModel(false);
    });
    var capB = el('btn-draw3d-capture-frame-b');
    if (capB) capB.addEventListener('click', function () {
      dualCanvasB = document.createElement('canvas'); dualCanvasB.width = drawCanvas.width; dualCanvasB.height = drawCanvas.height;
      dualCanvasB.getContext('2d').drawImage(drawCanvas, 0, 0);
      showMsg('Frame B captured! 4D Metamorphosis active!', 'success');
      buildDraw3DModel(false);
    });
    var mp1 = el('btn-draw3d-morph-preset-1');
    if (mp1) mp1.addEventListener('click', function () {
      dualCanvasA = document.createElement('canvas'); dualCanvasA.width = drawCanvas.width; dualCanvasA.height = drawCanvas.height; drawPresetSketch(dualCanvasA, 'heart');
      dualCanvasB = document.createElement('canvas'); dualCanvasB.width = drawCanvas.width; dualCanvasB.height = drawCanvas.height; drawPresetSketch(dualCanvasB, 'star');
      buildDraw3DModel(true);
    });
    var mp2 = el('btn-draw3d-morph-preset-2');
    if (mp2) mp2.addEventListener('click', function () {
      dualCanvasA = document.createElement('canvas'); dualCanvasA.width = drawCanvas.width; dualCanvasA.height = drawCanvas.height; drawPresetSketch(dualCanvasA, 'teddy');
      dualCanvasB = document.createElement('canvas'); dualCanvasB.width = drawCanvas.width; dualCanvasB.height = drawCanvas.height; drawPresetSketch(dualCanvasB, 'butterfly');
      buildDraw3DModel(true);
    });

    // 4D Pause / Freeze & Timeline Scrubber
    var pauseBtn = el('btn-draw3d-4d-pause');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', function () {
        is4DPaused = !is4DPaused;
        pauseBtn.textContent = is4DPaused ? '▶️ Resume 4D Motion' : '❄️ Freeze 4D Frame (For 3D Print)';
        if (is4DPaused) showMsg('❄️ 4D Frame frozen! Ready to export exact pose to .STL / .GLB!', 'success');
      });
    }
    var scrub = el('draw3d-4d-scrub-slider'), scrubVal = el('draw3d-4d-scrub-val');
    if (scrub) {
      scrub.addEventListener('input', function () {
        is4DPaused = true;
        if (pauseBtn) pauseBtn.textContent = '▶️ Resume 4D Motion';
        manualScrubVal = parseFloat(scrub.value) / 100.0;
        if (scrubVal) scrubVal.textContent = scrub.value + '%';
        if (currentDisplayGroup && currentDisplayGroup.userData && typeof currentDisplayGroup.userData.tick4D === 'function') {
          currentDisplayGroup.userData.tick4D(0, true);
        }
      });
    }

    // Live Audio Mic & MP3 Upload
    var micBtn = el('btn-draw3d-mic-toggle');
    if (micBtn) micBtn.addEventListener('click', toggleLiveMic);
    var audBtn = el('btn-draw3d-audio-upload'), audInp = el('draw3d-audio-file');
    if (audBtn && audInp) {
      audBtn.addEventListener('click', function () { audInp.click(); });
      audInp.addEventListener('change', function () { if (audInp.files[0]) handleAudioFile(audInp.files[0]); });
    }

    // Kinetic Spinner Spin Test
    var spinBtn = el('btn-draw3d-spin-test');
    if (spinBtn) {
      spinBtn.addEventListener('click', function () {
        if (currentDisplayGroup && currentDisplayGroup.userData) {
          currentDisplayGroup.userData.isSpinning = true;
          currentDisplayGroup.userData.spinSpeed = 38.0;
          is4DPaused = false;
          start4DAnimation();
          showMsg('🌪️ Kinetic Spinner launched with 608 bearing inertia!', 'info');
        }
      });
    }

    // Live Puzzle Explode Slider (zero rebuild needed!)
    var puzExpl = el('draw3d-puzzle-explode-slider'), puzExplVal = el('draw3d-puzzle-explode-val');
    if (puzExpl) {
      puzExpl.addEventListener('input', function () {
        if (puzExplVal) puzExplVal.textContent = puzExpl.value + 'mm';
        if (currentDisplayGroup && currentDisplayGroup.userData && typeof currentDisplayGroup.userData.setExplode === 'function') {
          currentDisplayGroup.userData.setExplode(parseFloat(puzExpl.value));
        }
      });
    }

    // Brush size slider
    var bSl = el('draw3d-brush-slider'), bVl = el('draw3d-brush-val');
    if (bSl) bSl.addEventListener('input', function () { currentBrush = parseInt(bSl.value, 10); if (bVl) bVl.textContent = currentBrush + 'px'; });

    // Wire all generator sliders with debounced preview!
    wireSlider('draw3d-depth-slider', 'draw3d-depth-val', 'mm');
    wireSlider('draw3d-res-slider', 'draw3d-res-val', '');
    wireSlider('draw3d-smoothness-slider', 'draw3d-smoothness-val', '');
    wireSlider('draw3d-keychain-base-slider', 'draw3d-keychain-base-val', 'mm');
    wireSlider('draw3d-keychain-relief-slider', 'draw3d-keychain-relief-val', 'mm');
    wireSlider('draw3d-ring-diam-slider', 'draw3d-ring-diam-val', 'mm');
    wireSlider('draw3d-ring-width-slider', 'draw3d-ring-width-val', 'mm');
    wireSlider('draw3d-litho-arc-slider', 'draw3d-litho-arc-val', '°');
    wireSlider('draw3d-litho-thick-slider', 'draw3d-litho-thick-val', 'mm');
    wireSlider('draw3d-coin-diam-slider', 'draw3d-coin-diam-val', 'mm');
    wireSlider('draw3d-coin-reeds-slider', 'draw3d-coin-reeds-val', '');
    wireSlider('draw3d-origami-facet-slider', 'draw3d-origami-facet-val', '');
    wireSlider('draw3d-cookie-height-slider', 'draw3d-cookie-height-val', 'mm');
    wireSlider('draw3d-cookie-lip-slider', 'draw3d-cookie-lip-val', 'mm');
    wireSlider('draw3d-helix-turns-slider', 'draw3d-helix-turns-val', 'x');
    wireSlider('draw3d-lathe-flutes-slider', 'draw3d-lathe-flutes-val', '');
    wireSlider('draw3d-lathe-twist-slider', 'draw3d-lathe-twist-val', '');
    wireSlider('draw3d-lathe-wall-slider', 'draw3d-lathe-wall-val', 'mm');
    wireSlider('draw3d-tuberadius-slider', 'draw3d-tuberadius-val', 'mm');
    wireSlider('draw3d-4d-speed-slider', 'draw3d-4d-speed-val', 'x', false);
    wireSlider('draw3d-wax-diam-slider', 'draw3d-wax-diam-val', 'mm');
    wireSlider('draw3d-flexi-segs-slider', 'draw3d-flexi-segs-val', '');
    wireSlider('draw3d-lantern-rad-slider', 'draw3d-lantern-rad-val', 'mm');
    wireSlider('draw3d-lantern-height-slider', 'draw3d-lantern-height-val', 'mm');

    // Mode select & all dropdown/checkbox triggers
    var modeSel = el('draw3d-mode-select');
    if (modeSel) {
      modeSel.addEventListener('change', function () {
        updateSubpanels();
        // Auto-load helpful sketch if switching to lathe/tube/dna/led_channel from an unrelated preset!
        if ((modeSel.value === 'lathe') && lastLoadedPreset !== 'custom' && lastLoadedPreset !== 'vase_profile') {
          lastLoadedPreset = 'vase_profile';
          strokes = drawPresetSketch(drawCanvas, 'vase_profile');
          pushHistory();
        } else if ((modeSel.value === 'tube' || modeSel.value === 'dna_helix' || modeSel.value === 'led_channel') && (strokes.length === 0 || (lastLoadedPreset !== 'custom' && lastLoadedPreset !== 'spiral'))) {
          lastLoadedPreset = 'spiral';
          strokes = drawPresetSketch(drawCanvas, 'spiral');
          pushHistory();
        }
        buildDraw3DModel(true);
      });
    }

    [
      'draw3d-symmetry-select', 'draw3d-inflation-profile', 'draw3d-flatback-toggle', 'draw3d-multicolor-toggle',
      'draw3d-keychain-shape', 'draw3d-keychain-ring-style', 'draw3d-keychain-base-color',
      'draw3d-ring-relief-mode', 'draw3d-coin-ribbon-toggle', 'draw3d-spinner-lobes',
      'draw3d-puzzle-grid', 'draw3d-cookie-stamp-toggle', 'draw3d-helix-strands',
      'draw3d-tube-profile', 'draw3d-neon-backing-toggle', 'draw3d-audio-preset',
      'draw3d-4d-morph-type', 'draw3d-dualmorph-loft-toggle', 'draw3d-material-finish'
    ].forEach(function (id) {
      var n = el(id);
      if (n) n.addEventListener('change', function () { updateSubpanels(); scheduleBuild(false); });
    });

    // Generate & Export Buttons
    var genBtn = el('btn-generate-draw3d');
    if (genBtn) genBtn.addEventListener('click', function () { buildDraw3DModel(true); showMsg('Watertight 3D/4D model generated!', 'success'); });
    var bGlb = el('btn-export-draw3d-glb'); if (bGlb) bGlb.addEventListener('click', function () { doExport('glb'); });
    var bStl = el('btn-export-draw3d-stl'); if (bStl) bStl.addEventListener('click', function () { doExport('stl'); });
    var b3mf = el('btn-export-draw3d-3mf'); if (b3mf) b3mf.addEventListener('click', function () { doExport('3mf'); });
    var bUsdz = el('btn-export-draw3d-usdz'); if (bUsdz) bUsdz.addEventListener('click', function () { doExport('usdz'); });
    var bHtml = el('btn-export-draw3d-html'); if (bHtml) bHtml.addEventListener('click', function () { doExport('html'); });

    // Load Default Multi-Color Teddy Sketch for immediate "WOW"!
    strokes = drawPresetSketch(drawCanvas, 'teddy');
    pushHistory();
    updateSubpanels();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.__draw3dStudio = {
    onTabEnter: function () {
      if (!isInitialized) init();
      buildDraw3DModel(true);
    },
    onTabLeave: function () {
      stop4DAnimation();
      stopLiveAudio();
    },
    generate: function () { buildDraw3DModel(true); },
    getCleanGroup: function () { return currentCleanGroup; }
  };
})();
