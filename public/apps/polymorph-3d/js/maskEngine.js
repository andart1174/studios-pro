/**
 * PolyMorph 3D Studio — Ergonomic Dual-Wall Watertight 3D Mask & Cosplay Studio Engine v2.0
 * -----------------------------------------------------------------------------------------
 * Powered by MaskSculptCore (100% watertight dual-wall solid shells 1.5–6.5mm, real biometric
 * IPD eye cutouts, seamless Kitsune fox ears & muzzle, hollow wearable Cyber respirator,
 * integrated temple strap slots, 1-Click 2-Piece Cosplay Split, Printer Bed Fit Checker,
 * and Translucent Head Fit-Check Mannequin stripped cleanly on every export!).
 */
(function () {
  'use strict';

  var currentDisplayGroup = null;
  var currentExportGroup = null;
  var lastMaskMeta = null;
  var rebuildTimer = null;

  var MATERIAL_PRESETS = {
    kitsune_porcelain: {
      label: 'Kitsune Porcelain + Vermilion Red',
      bodyRgb: [0.97, 0.95, 0.91],
      accentRgb: [0.86, 0.12, 0.12],
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.72
    },
    porcelain: {
      label: 'Venetian Glazed Porcelain + 24K Gold',
      bodyRgb: [0.96, 0.97, 0.99],
      accentRgb: [0.85, 0.69, 0.22],
      roughness: 0.24,
      metalness: 0.06,
      clearcoat: 0.70
    },
    gold: {
      label: 'Gilded 24K Gold Leaf + Champagne',
      bodyRgb: [0.83, 0.68, 0.22],
      accentRgb: [0.99, 0.94, 0.72],
      roughness: 0.20,
      metalness: 0.88,
      clearcoat: 0.35
    },
    obsidian: {
      label: 'Polished Obsidian Black + Crimson',
      bodyRgb: [0.10, 0.12, 0.18],
      accentRgb: [0.88, 0.11, 0.28],
      roughness: 0.16,
      metalness: 0.72,
      clearcoat: 0.65
    },
    cyber: {
      label: 'Stealth Carbon + Neon Cyber Cyan',
      bodyRgb: [0.12, 0.16, 0.22],
      accentRgb: [0.00, 0.94, 1.00],
      roughness: 0.24,
      metalness: 0.62,
      clearcoat: 0.30
    },
    wood: {
      label: 'Aged Carved Mahogany + Antique Gold',
      bodyRgb: [0.43, 0.21, 0.09],
      accentRgb: [0.84, 0.65, 0.28],
      roughness: 0.68,
      metalness: 0.04,
      clearcoat: 0.08
    },
    crimson: {
      label: 'Samurai Crimson Lacquer + Brass',
      bodyRgb: [0.60, 0.10, 0.11],
      accentRgb: [0.88, 0.62, 0.16],
      roughness: 0.22,
      metalness: 0.28,
      clearcoat: 0.68
    },
    pearl: {
      label: 'Iridescent Mother-of-Pearl + Violet',
      bodyRgb: [0.91, 0.89, 0.96],
      accentRgb: [0.65, 0.54, 0.98],
      roughness: 0.16,
      metalness: 0.24,
      clearcoat: 0.88
    }
  };

  function el(id) { return document.getElementById(id); }

  function showMsg(msg, type) {
    if (typeof window.showToast === 'function') window.showToast(msg, type || 'info');
    else if (typeof showToast === 'function') showToast(msg, type || 'info');
    else console.log('[Mask]', msg);
  }

  function setLoading(on, txt) {
    var ov = el('loading-overlay'), lb = el('loading-text');
    if (!ov) return;
    if (on && lb) lb.textContent = txt || 'Sculpting Dual-Wall Watertight 3D Mask...';
    ov.classList.toggle('visible', !!on);
  }

  function pushModel(displayGrp, exportGrp, name, preserveCamera) {
    currentDisplayGroup = displayGrp;
    currentExportGroup = exportGrp;
    if (typeof window.__polymorphSetModel === 'function') {
      window.__polymorphSetModel(displayGrp, name, { preserveCamera: !!preserveCamera });
      return;
    }
    var v = window.__polymorphViewer || window.Viewer;
    if (v && typeof v.setModel === 'function') {
      v.setModel(displayGrp, { preserveCamera: !!preserveCamera });
      return;
    }
    document.dispatchEvent(new CustomEvent('mask3dReady', { detail: { mesh: displayGrp, name: name } }));
  }

  function buildDisplayStand(T, dims) {
    var standGrp = new T.Group();
    standGrp.name = 'Mask_Museum_Display_Stand';
    var mat = new T.MeshStandardMaterial({
      color: 0x181c28,
      roughness: 0.35,
      metalness: 0.45
    });
    var baseR = Math.max(38, dims.x * 0.32);
    var baseH = 9;
    var postH = Math.max(40, dims.y * 0.48);

    var base = new T.Mesh(new T.CylinderGeometry(baseR * 0.92, baseR, baseH, 32), mat);
    base.position.set(0, baseH * 0.5, -dims.z * 0.25);
    base.castShadow = true; base.receiveShadow = true;
    standGrp.add(base);

    var post = new T.Mesh(new T.CylinderGeometry(5.5, 7.5, postH, 20), mat);
    post.position.set(0, baseH + postH * 0.5 - 1, -dims.z * 0.25);
    post.castShadow = true; post.receiveShadow = true;
    standGrp.add(post);

    var cradle = new T.Mesh(new T.CylinderGeometry(16, 8, 12, 20), mat);
    cradle.position.set(0, baseH + postH + 4, -dims.z * 0.12);
    cradle.rotation.x = Math.PI * 0.35;
    standGrp.add(cradle);

    return standGrp;
  }

  function buildMaskAssembly(p) {
    var T = window.THREE;
    var MCore = window.MaskSculptCore;
    if (!T || !MCore) throw new Error('MaskSculptCore or THREE not loaded');

    var matPreset = MATERIAL_PRESETS[p.materialStyle] || MATERIAL_PRESETS.kitsune_porcelain;

    var res = MCore.buildWatertightMask(T, {
      type: p.type,
      width: p.width,
      depth: p.depth,
      wall: p.wall,
      ipd: p.ipd,
      noseClearance: p.noseClearance,
      eyeStyle: p.eyeStyle,
      strapSlots: p.strapSlots,
      splitCosplay: p.splitCosplay,
      pattern: p.pattern,
      bodyRgb: matPreset.bodyRgb,
      accentRgb: matPreset.accentRgb,
      gridRes: 92
    });

    var maskMat;
    if (T.MeshPhysicalMaterial) {
      maskMat = new T.MeshPhysicalMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: matPreset.roughness,
        metalness: matPreset.metalness,
        clearcoat: matPreset.clearcoat || 0.25,
        clearcoatRoughness: 0.18
      });
    } else {
      maskMat = new T.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: matPreset.roughness,
        metalness: matPreset.metalness
      });
    }

    // Separate CLEAN exportable printable group (NEVER contains preview head mannequin!)
    var exportGrp = new T.Group();
    exportGrp.name = 'Mask_3D_' + p.type + (p.splitCosplay ? '_2PieceSplit' : '_Watertight');

    var totalVolCm3 = 0;
    res.geometries.forEach(function (gItem) {
      var mesh = new T.Mesh(gItem.geometry, maskMat);
      mesh.name = gItem.name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      exportGrp.add(mesh);

      if (window.ReliefMeshCore && window.ReliefMeshCore.computeMeshVolumeCm3) {
        totalVolCm3 += window.ReliefMeshCore.computeMeshVolumeCm3(gItem.geometry);
      }
    });

    // Center & ground exportGrp cleanly
    exportGrp.updateMatrixWorld(true);
    var box = new T.Box3().setFromObject(exportGrp);
    var cen = new T.Vector3();
    box.getCenter(cen);
    var shiftX = -cen.x;
    var shiftY = -box.min.y + (p.includeStand ? 22 : 0);
    var shiftZ = -cen.z;

    exportGrp.children.forEach(function (ch) {
      ch.position.x += shiftX;
      ch.position.y += shiftY;
      ch.position.z += shiftZ;
    });

    if (p.includeStand) {
      var stand = buildDisplayStand(T, res.dims);
      exportGrp.add(stand);
    }
    exportGrp.updateMatrixWorld(true);

    // Build viewport display group (exportGrp + optional translucent Head Fit-Check Mannequin)
    var displayGrp = new T.Group();
    displayGrp.name = exportGrp.name;
    displayGrp.add(exportGrp);

    if (p.showMannequin && !p.splitCosplay) {
      var man = MCore.buildHeadFitMannequin(T, {
        width: p.width,
        depth: p.depth,
        ipd: p.ipd
      });
      man.position.set(shiftX, shiftY, shiftZ);
      displayGrp.add(man);
    }

    displayGrp.updateMatrixWorld(true);
    exportGrp.userData.isMaskModel = true;
    displayGrp.userData.isMaskModel = true;
    displayGrp.userData.exportCleanGroup = exportGrp;

    lastMaskMeta = {
      dims: res.dims,
      printerFit: res.printerFit,
      volumeCm3: totalVolCm3,
      ipdMm: res.ipdMm,
      wallMm: res.wallMm,
      splitCosplay: p.splitCosplay
    };

    updateFitDashboardUI(lastMaskMeta);
    return { displayGrp: displayGrp, exportGrp: exportGrp };
  }

  function updateFitDashboardUI(meta) {
    var card = el('mask-fit-card');
    if (!card || !meta) return;
    var d = meta.dims;
    var fit = meta.printerFit;
    var estPlaG = Math.max(8, Math.round(meta.volumeCm3 * 1.24 * 0.55));
    var badge = function (ok, label) {
      var bg = ok ? 'rgba(34,197,94,0.16)' : 'rgba(245,158,11,0.14)';
      var col = ok ? '#4ade80' : '#fbbf24';
      var icon = ok ? '✓' : '✂️';
      return '<span style="background:' + bg + ';color:' + col + ';padding:2px 5px;border-radius:4px;font-size:0.63rem;font-weight:700;">' + icon + ' ' + label + '</span>';
    };

    card.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<span style="font-weight:700;color:#c4b5fd;font-size:0.72rem;">🖨️ Biometric Fit &amp; Print Bed</span>' +
        '<span style="font-size:0.65rem;color:#38bdf8;font-weight:600;">Dual-Wall ' + meta.wallMm.toFixed(1) + 'mm</span>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;font-size:0.67rem;margin-bottom:5px;">' +
        '<div style="background:rgba(0,0,0,0.28);padding:4px;border-radius:4px;text-align:center;"><div style="color:#94a3b8;font-size:0.59rem;">W × H × D</div><strong>' + Math.round(d.x) + '×' + Math.round(d.y) + '×' + Math.round(d.z) + '</strong></div>' +
        '<div style="background:rgba(0,0,0,0.28);padding:4px;border-radius:4px;text-align:center;"><div style="color:#94a3b8;font-size:0.59rem;">Eye IPD</div><strong style="color:#38bdf8;">' + Math.round(meta.ipdMm) + 'mm</strong></div>' +
        '<div style="background:rgba(0,0,0,0.28);padding:4px;border-radius:4px;text-align:center;"><div style="color:#94a3b8;font-size:0.59rem;">Est. PLA</div><strong style="color:#4ade80;">~' + estPlaG + 'g</strong></div>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;">' +
        badge(fit.fitsA1Mini180, '180mm A1 Mini') +
        badge(fit.fitsEnder220, '220mm Ender') +
        badge(fit.fitsBambu256, '256mm P1S') +
      '</div>' +
      (!fit.fitsA1Mini180 && !meta.splitCosplay
        ? '<div style="font-size:0.63rem;color:#fbbf24;margin-top:4px;">💡 Tip: Enable <b>2-Piece Cosplay Split</b> to fit 180mm mini printers!</div>'
        : '');
  }

  function readParams() {
    var type = (el('mask-type-select') || {}).value || 'animal';
    return {
      type: type,
      width: parseFloat((el('mask-width-slider') || {}).value || 155),
      depth: parseFloat((el('mask-depth-slider') || {}).value || 55),
      wall: parseFloat((el('mask-wall-slider') || {}).value || 3.0),
      ipd: parseFloat((el('mask-ipd-slider') || {}).value || 63),
      noseClearance: parseFloat((el('mask-nose-slider') || {}).value || 8),
      eyeStyle: (el('mask-eye-select') || {}).value || 'cat',
      pattern: (el('mask-pattern-select') || {}).value || 'auto',
      materialStyle: (el('mask-mat-select') || {}).value || 'kitsune_porcelain',
      strapSlots: !!(el('mask-strap-toggle') || { checked: true }).checked,
      showMannequin: !!(el('mask-mannequin-toggle') || {}).checked,
      splitCosplay: !!(el('mask-split-toggle') || {}).checked,
      includeStand: !!(el('mask-stand-toggle') || {}).checked
    };
  }

  function generateMask(preserveCamera) {
    setLoading(true, 'Sculpting Dual-Wall Watertight 3D Mask...');
    setTimeout(function () {
      try {
        var p = readParams();
        var built = buildMaskAssembly(p);
        pushModel(built.displayGrp, built.exportGrp, 'mask_' + p.type, preserveCamera);
        if (!preserveCamera) {
          showMsg('Dual-Wall Watertight 3D Mask (' + p.wall.toFixed(1) + 'mm shell) sculpted!', 'success');
        }
      } catch (err) {
        console.error('[MaskEngine]', err);
        showMsg('Mask Error: ' + err.message, 'error');
      } finally {
        setLoading(false);
      }
    }, 25);
  }

  function scheduleGenerate(preserveCamera) {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(function () {
      generateMask(preserveCamera !== false);
    }, 140);
  }

  async function doExport(fmt) {
    // STRICTLY export the clean printable group (NEVER the preview Head Fit-Check Mannequin!)
    var target = currentExportGroup || currentDisplayGroup;
    if (!target) { showMsg('Please generate a 3D Mask first!', 'warning'); return; }
    var p = readParams();
    setLoading(true, 'Exporting ' + fmt.toUpperCase() + '...');
    try {
      if (fmt === '3mf' && window.ModelConverters && ModelConverters.export3MF) {
        var r3 = await ModelConverters.export3MF(target, 'Mask_' + p.type + '_DualWall');
        ModelConverters.triggerDownload(r3.blob, r3.filename);
        showMsg('Watertight Multi-Color .3MF exported (Mannequin excluded)!', 'success');
        return;
      }
      var r = await ModelConverters.exportModel(target, fmt, 'mask_' + p.type + '_watertight');
      ModelConverters.triggerDownload(r.blob, r.filename);
      showMsg('Exported ' + fmt.toUpperCase() + ' successfully!', 'success');
    } catch (e) {
      console.error('[MaskExport]', e);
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

  function init() {
    wireSlider('mask-width-slider', 'mask-width-val');
    wireSlider('mask-depth-slider', 'mask-depth-val');
    wireSlider('mask-wall-slider', 'mask-wall-val');
    wireSlider('mask-ipd-slider', 'mask-ipd-val');
    wireSlider('mask-nose-slider', 'mask-nose-val');

    // Smart ergonomic default eye/finish pairing when switching mask archetypes
    var typeSel = el('mask-type-select');
    if (typeSel) {
      typeSel.addEventListener('change', function () {
        var eyeSel = el('mask-eye-select');
        var matSel = el('mask-mat-select');
        if (typeSel.value === 'animal') {
          if (eyeSel) eyeSel.value = 'cat';
          if (matSel) matSel.value = 'kitsune_porcelain';
        } else if (typeSel.value === 'venetian') {
          if (eyeSel) eyeSel.value = 'almond';
          if (matSel) matSel.value = 'porcelain';
        } else if (typeSel.value === 'hero') {
          if (eyeSel) eyeSel.value = 'hero';
          if (matSel) matSel.value = 'obsidian';
        } else if (typeSel.value === 'oni') {
          if (matSel) matSel.value = 'crimson';
        } else if (typeSel.value === 'cyber') {
          if (matSel) matSel.value = 'cyber';
        } else if (typeSel.value === 'plague') {
          if (eyeSel) eyeSel.value = 'almond';
          if (matSel) matSel.value = 'obsidian';
        } else if (typeSel.value === 'tribal') {
          if (eyeSel) eyeSel.value = 'slit';
          if (matSel) matSel.value = 'wood';
        }
        generateMask(false);
      });
    }

    [
      'mask-eye-select', 'mask-pattern-select', 'mask-mat-select',
      'mask-strap-toggle', 'mask-mannequin-toggle', 'mask-split-toggle', 'mask-stand-toggle'
    ].forEach(function (id) {
      var node = el(id);
      if (node) node.addEventListener('change', function () { scheduleGenerate(false); });
    });

    var gb = el('btn-generate-mask');
    if (gb) gb.addEventListener('click', function () { generateMask(false); });

    var estl = el('btn-export-mask-stl');
    if (estl) estl.addEventListener('click', function () { doExport('stl'); });
    var eglb = el('btn-export-mask-glb');
    if (eglb) eglb.addEventListener('click', function () { doExport('glb'); });
    var e3mf = el('btn-export-mask-3mf');
    if (e3mf) e3mf.addEventListener('click', function () { doExport('3mf'); });
    var ehtml = el('btn-export-mask-html');
    if (ehtml) ehtml.addEventListener('click', function () { doExport('html'); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.__maskEngine = {
    generate: function () { generateMask(false); },
    getLastMeta: function () { return lastMaskMeta; },
    getCleanExportGroup: function () { return currentExportGroup; }
  };
})();
