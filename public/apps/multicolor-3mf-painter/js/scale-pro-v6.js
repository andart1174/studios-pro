// =========================================================================
// STUDIOS-PRO MULTICOLOR 3MF PAINTER — V6.0 REAL-SCALE & PRO STUDIO SUITE
// 1) Precision X/Y/Z Scale Studio (mm / cm / in, %, Uniform Lock, Unit Convert, Overflow Banner)
// 2) Live 3D CAD Bounding-Box Dimensions + PEI Bed Ruler (0..256mm)
// 3) 1:1 Real-World Scale Reference Props (Coin 23mm, Cube 20mm, Soda Can 115mm, Smartphone 147mm)
// 4) 2-Point Laser Caliper Measure Tool (Click A -> B = exact mm + ΔX/ΔY/ΔZ)
// 5) A/B Palette Variant Snapshots (1-Click Compare Multiple Color Schemes)
// 6) 0.4mm Nozzle Guard on 3D Brush Ring + 4 Studio Lighting Presets
// 7) Watertight Flat Base Trimmer (Exact Plane Clip + Earcut Bottom Cap, 0 Open Edges)
// 8) 1-Click Watertight Keychain Loop Builder (Auto-Top or Click-to-Place)
// =========================================================================

let v6OrigDimsMm = null;
let v6ScaleUnit = 'mm';       // 'mm' | 'cm' | 'in'
let v6LockAspect = true;
let v6AlertDismissed = false;
let v6ShowDimensions = false;
let v6ActiveProp = 'none';    // 'none' | 'coin' | 'cube' | 'can' | 'phone'
let v6LightPreset = 'studio'; // 'studio' | 'warm' | 'relief' | 'silk'

let isV6MeasureMode = false;
let v6MeasurePtA = null;
let v6MeasurePtB = null;

let isV6KeychainPlaceMode = false;
let v6TrimPreviewMm = 0;

// Three.js visual helper groups (strictly visual guides — NEVER exported to 3MF/STL/GLB/AR!)
let v6DimLinesGroup = null;
let v6BedRulerGroup = null;
let v6PropGroup = null;
let v6MeasureGroup = null;
let v6TrimPlaneMesh = null;

let v6DimAnchors = []; // [{ worldPos: Vector3, text: string, color: string }]
let v6PropAnchor = null;
let v6MeasureMidAnchor = null;

// A/B Palette Variant Snapshots
let v6PaletteVariants = []; // [{ id, label, slots: [...] }]
let v6ActiveVariantId = null;

// Slider live preview factor (avoids rebuilding BVH/topology on every pixel drag!)
let _v6SliderPreviewRatio = null;

function _v6IsFr() {
    return typeof currentLang !== 'undefined' && currentLang === 'fr';
}

function _v6UnitFactor() {
    if (v6ScaleUnit === 'cm') return 10;
    if (v6ScaleUnit === 'in') return 25.4;
    return 1;
}

function _v6FormatVal(mmVal) {
    const v = mmVal / _v6UnitFactor();
    if (v6ScaleUnit === 'in') return v.toFixed(2);
    if (v6ScaleUnit === 'cm') return v.toFixed(2);
    return v.toFixed(1);
}

function _v6DisposeGroup(grp) {
    if (!grp) return;
    grp.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
            if (Array.isArray(o.material)) {
                o.material.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
            } else {
                if (o.material.map) o.material.map.dispose();
                o.material.dispose();
            }
        }
    });
    if (grp.parent) grp.parent.remove(grp);
}

function _v6GetModelBounds() {
    if (!currentMesh || !currentMesh.geometry) return null;
    currentMesh.geometry.computeBoundingBox();
    const box = currentMesh.geometry.boundingBox.clone();
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    return { box, size, center };
}

// =========================================================================
// LIFECYCLE & HELPER VISIBILITY (Thumbnails, Snapshots, Mockups, Time-Lapse)
// =========================================================================

let _v6SavedHelperVis = null;

function setV6HelpersVisible(visible) {
    const groups = [v6DimLinesGroup, v6BedRulerGroup, v6PropGroup, v6MeasureGroup, v6TrimPlaneMesh];
    const overlay = document.getElementById('v6-overlay-labels');
    if (!visible) {
        _v6SavedHelperVis = groups.map((g) => (g ? g.visible : false));
        groups.forEach((g) => { if (g) g.visible = false; });
        if (overlay) overlay.style.visibility = 'hidden';
    } else if (_v6SavedHelperVis) {
        groups.forEach((g, i) => { if (g) g.visible = !!_v6SavedHelperVis[i]; });
        _v6SavedHelperVis = null;
        if (overlay) overlay.style.visibility = 'visible';
    }
}

function onV6ModelLoaded(sizeVec) {
    if (sizeVec) {
        v6OrigDimsMm = { x: sizeVec.x, y: sizeVec.y, z: sizeVec.z };
    } else {
        const b = _v6GetModelBounds();
        v6OrigDimsMm = b ? { x: b.size.x, y: b.size.y, z: b.size.z } : null;
    }
    v6AlertDismissed = false;
    v6MeasurePtA = null;
    v6MeasurePtB = null;
    setV6TrimPreview(0);
    cancelV6InteractiveModes(true);
    v6PaletteVariants = [];
    v6ActiveVariantId = null;
    renderV6PaletteVariants();
    refreshScaleProUI(true);
}

function cancelV6InteractiveModes(silent = false) {
    let didCancel = false;
    if (isV6MeasureMode) {
        isV6MeasureMode = false;
        didCancel = true;
        const b = document.getElementById('btn-v6-measure');
        if (b) b.classList.remove('active');
        const b2 = document.getElementById('btn-v6-measure-panel');
        if (b2) b2.classList.remove('active');
        const bar = document.getElementById('v6-measure-bar');
        if (bar) bar.style.display = 'none';
        clearV6MeasurementVisuals();
    }
    if (isV6KeychainPlaceMode) {
        isV6KeychainPlaceMode = false;
        didCancel = true;
        const kb = document.getElementById('btn-v6-keychain-click');
        if (kb) kb.classList.remove('active');
        const banner = document.getElementById('v6-keychain-banner');
        if (banner) banner.style.display = 'none';
    }
    const vp = document.getElementById('viewport-container');
    if (vp) vp.classList.remove('v6-crosshair-mode');
    if (didCancel && !silent && typeof showToast === 'function') {
        showToast(_v6IsFr() ? 'Mode outil annulé.' : 'Tool mode cancelled.');
    }
    return didCancel;
}

// =========================================================================
// 1. REAL-SCALE STUDIO: EXACT X/Y/Z MM/CM/IN + % + PRESETS + OVERFLOW BANNER
// =========================================================================

function openV6ScaleStudio() {
    if (typeof switchInspectorTab === 'function') switchInspectorTab('plate');
    const card = document.getElementById('v6-scale-studio-card');
    if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        card.classList.remove('v6-pulse-highlight');
        void card.offsetWidth;
        card.classList.add('v6-pulse-highlight');
    }
    refreshScaleProUI(false);
}

function setV6ScaleUnit(unit) {
    if (!['mm', 'cm', 'in'].includes(unit)) return;
    v6ScaleUnit = unit;
    document.querySelectorAll('.v6-unit-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.unit === v6ScaleUnit);
    });
    refreshScaleProUI(true);
}

function toggleV6AspectLock() {
    v6LockAspect = !v6LockAspect;
    const btn = document.getElementById('btn-v6-lock-aspect');
    if (btn) {
        btn.classList.toggle('active', v6LockAspect);
        btn.innerHTML = v6LockAspect
            ? (_v6IsFr() ? '🔒 Proportionnel' : '🔒 Uniform')
            : (_v6IsFr() ? '🔓 Libre X/Y/Z' : '🔓 Free X/Y/Z');
    }
}

function applyV6DimensionInput(axis) {
    const b = _v6GetModelBounds();
    if (!b) return;
    // Note: In Three.js scene, X = Width (bed X), Z = Depth (bed Y), Y = Height (print Z)!
    const idMap = { x: 'inp-v6-dim-x', z: 'inp-v6-dim-d', y: 'inp-v6-dim-h' };
    const el = document.getElementById(idMap[axis]);
    if (!el) return;
    const raw = parseFloat(el.value);
    if (!Number.isFinite(raw) || raw <= 0) {
        refreshScaleProUI(false);
        return;
    }
    const targetMm = Math.max(1.0, Math.min(2000, raw * _v6UnitFactor()));
    const curMm = Math.max(0.001, b.size[axis]);
    const ratio = targetMm / curMm;
    if (Math.abs(ratio - 1.0) < 0.0005) return;

    if (v6LockAspect) {
        scaleModelAxes(ratio, ratio, ratio);
    } else {
        const fx = axis === 'x' ? ratio : 1;
        const fy = axis === 'y' ? ratio : 1;
        const fz = axis === 'z' ? ratio : 1;
        scaleModelAxes(fx, fy, fz);
    }
}

function onV6ScaleSliderPreview(pctVal) {
    const pct = Math.max(5, Math.min(400, parseFloat(pctVal) || 100));
    const lbl = document.getElementById('val-v6-scale-pct');
    if (lbl) lbl.textContent = `${Math.round(pct)}%`;
    const b = _v6GetModelBounds();
    if (!b || !v6OrigDimsMm || !currentMesh) return;
    const curRatio = b.size.y / Math.max(0.001, v6OrigDimsMm.y);
    const targetRatio = pct / 100;
    const rel = targetRatio / Math.max(0.0001, curRatio);
    _v6SliderPreviewRatio = rel;
    currentMesh.scale.set(rel, rel, rel);
    const ix = document.getElementById('inp-v6-dim-x');
    const id = document.getElementById('inp-v6-dim-d');
    const ih = document.getElementById('inp-v6-dim-h');
    if (ix) ix.value = _v6FormatVal(b.size.x * rel);
    if (id) id.value = _v6FormatVal(b.size.z * rel);
    if (ih) ih.value = _v6FormatVal(b.size.y * rel);
    if (typeof window.requestRender === 'function') window.requestRender();
}

function onV6ScaleSliderCommit(pctVal) {
    if (!currentMesh) return;
    currentMesh.scale.set(1, 1, 1);
    const rel = _v6SliderPreviewRatio;
    _v6SliderPreviewRatio = null;
    if (rel && Number.isFinite(rel) && rel > 0.001 && Math.abs(rel - 1.0) > 0.002) {
        scaleModelAxes(rel, rel, rel);
    } else {
        refreshScaleProUI(false);
    }
}

function scaleModelToTargetMaxMm(targetMm) {
    const b = _v6GetModelBounds();
    if (!b || !targetMm || targetMm <= 0) return;
    const curMax = Math.max(b.size.x, b.size.y, b.size.z, 0.001);
    const factor = targetMm / curMax;
    if (Math.abs(factor - 1.0) < 0.002) return;
    scaleModelAxes(factor, factor, factor);
}

function resetV6OriginalScale() {
    const b = _v6GetModelBounds();
    if (!b || !v6OrigDimsMm) return;
    const fx = v6OrigDimsMm.x / Math.max(0.001, b.size.x);
    const fy = v6OrigDimsMm.y / Math.max(0.001, b.size.y);
    const fz = v6OrigDimsMm.z / Math.max(0.001, b.size.z);
    if (Math.abs(fx - 1) < 0.002 && Math.abs(fy - 1) < 0.002 && Math.abs(fz - 1) < 0.002) {
        showToast(_v6IsFr() ? 'Déjà à 100% de la taille d’origine.' : 'Already at 100% original size.');
        return;
    }
    scaleModelAxes(fx, fy, fz);
}

function dismissV6ScaleAlert() {
    v6AlertDismissed = true;
    const el = document.getElementById('v6-scale-alert-banner');
    if (el) el.style.display = 'none';
}

function updateV6ScaleAlertBanner() {
    const banner = document.getElementById('v6-scale-alert-banner');
    const txtEl = document.getElementById('v6-scale-alert-text');
    const btnDiv = document.getElementById('btn-v6-alert-unit');
    if (!banner || !txtEl) return;
    const b = _v6GetModelBounds();
    if (!b || v6AlertDismissed) {
        banner.style.display = 'none';
        return;
    }
    const bed = (typeof getActivePrintBedDims === 'function')
        ? getActivePrintBedDims()
        : { w: 256, d: 256, h: 256 };
    const maxDim = Math.max(b.size.x, b.size.y, b.size.z);
    const tooBig = (b.size.x > bed.w - 1) || (b.size.z > bed.d - 1) || (b.size.y > bed.h + 0.5);
    const tooSmall = maxDim < 10;

    if (!tooBig && !tooSmall) {
        banner.style.display = 'none';
        return;
    }

    const isFr = _v6IsFr();
    banner.style.display = 'flex';
    banner.classList.toggle('is-tiny', tooSmall && !tooBig);

    if (tooBig) {
        txtEl.textContent = isFr
            ? `Modèle trop grand (${b.size.x.toFixed(0)}×${b.size.z.toFixed(0)}×${b.size.y.toFixed(0)} mm) — dépasse ${bed.w}×${bed.d} mm !`
            : `Model too large (${b.size.x.toFixed(0)}×${b.size.z.toFixed(0)}×${b.size.y.toFixed(0)} mm) — exceeds ${bed.w}×${bed.d} mm bed!`;
        if (btnDiv) {
            btnDiv.textContent = '÷10';
            btnDiv.onclick = () => scaleModel(0.1);
        }
    } else {
        txtEl.textContent = isFr
            ? `Modèle minuscule (${b.size.x.toFixed(1)}×${b.size.z.toFixed(1)}×${b.size.y.toFixed(1)} mm) — trop petit pour imprimer !`
            : `Tiny model (${b.size.x.toFixed(1)}×${b.size.z.toFixed(1)}×${b.size.y.toFixed(1)} mm) — too small to print!`;
        if (btnDiv) {
            btnDiv.textContent = '×25.4 (in→mm)';
            btnDiv.onclick = () => scaleModel(25.4);
        }
    }
}

function refreshScaleProUI(rebuildVisuals = false) {
    const b = _v6GetModelBounds();
    if (b) {
        if (!v6OrigDimsMm) v6OrigDimsMm = { x: b.size.x, y: b.size.y, z: b.size.z };
        const ix = document.getElementById('inp-v6-dim-x');
        const id = document.getElementById('inp-v6-dim-d');
        const ih = document.getElementById('inp-v6-dim-h');
        if (ix && document.activeElement !== ix) ix.value = _v6FormatVal(b.size.x);
        if (id && document.activeElement !== id) id.value = _v6FormatVal(b.size.z);
        if (ih && document.activeElement !== ih) ih.value = _v6FormatVal(b.size.y);

        document.querySelectorAll('.v6-unit-tag').forEach((el) => { el.textContent = v6ScaleUnit; });

        const pct = Math.round((b.size.y / Math.max(0.001, v6OrigDimsMm.y)) * 100);
        const sl = document.getElementById('slider-v6-scale-pct');
        const lbl = document.getElementById('val-v6-scale-pct');
        if (sl && !_v6SliderPreviewRatio) sl.value = Math.max(5, Math.min(400, pct));
        if (lbl && !_v6SliderPreviewRatio) lbl.textContent = `${pct}%`;

        // Update bed occupancy meter (shows exact % of active build plate!)
        const bed = (typeof getActivePrintBedDims === 'function')
            ? getActivePrintBedDims()
            : { w: 256, d: 256, h: 256 };
        const occPct = Math.round(Math.max(b.size.x / bed.w, b.size.z / bed.d, b.size.y / bed.h) * 100);
        const occEl = document.getElementById('v6-bed-occupancy-badge');
        if (occEl) {
            const over = occPct > 100;
            occEl.className = 'v6-bed-occ ' + (over ? 'over' : (occPct < 10 ? 'tiny' : 'ok'));
            occEl.textContent = _v6IsFr()
                ? (over ? `⚠️ ${occPct}% du plateau (${bed.w}×${bed.d} mm)` : `✅ Occupe ${occPct}% du plateau (${bed.w}×${bed.d} mm)`)
                : (over ? `⚠️ ${occPct}% of ${bed.w}×${bed.d} mm bed` : `✅ Fits ${occPct}% of ${bed.w}×${bed.d} mm bed`);
        }

        // Update Flat Base Trim slider max to 35% of model height
        const trimSl = document.getElementById('slider-v6-base-trim');
        if (trimSl) {
            const maxTrim = Math.max(1, Math.min(25, +(b.size.y * 0.35).toFixed(1)));
            trimSl.max = maxTrim;
            if (parseFloat(trimSl.value) > maxTrim) trimSl.value = maxTrim;
        }
    }

    // Sync lock button label
    const lockBtn = document.getElementById('btn-v6-lock-aspect');
    if (lockBtn) {
        lockBtn.classList.toggle('active', v6LockAspect);
        lockBtn.innerHTML = v6LockAspect
            ? (_v6IsFr() ? '🔒 Proportionnel' : '🔒 Uniform')
            : (_v6IsFr() ? '🔓 Libre X/Y/Z' : '🔓 Free X/Y/Z');
    }

    // Sync top HUD button labels
    const dimBtn = document.getElementById('btn-v6-dims');
    if (dimBtn) dimBtn.classList.toggle('active', v6ShowDimensions);
    const dimLbl = document.getElementById('hud-v6-dims');
    if (dimLbl) dimLbl.innerHTML = `${_v6IsFr() ? 'Cotes 3D: ' : '3D Dims: '}<strong>${v6ShowDimensions ? 'ON' : 'OFF'}</strong>`;

    const propBtn = document.getElementById('btn-v6-prop');
    if (propBtn) propBtn.classList.toggle('active', v6ActiveProp !== 'none');
    const propLbl = document.getElementById('hud-v6-prop');
    const propShortMap = {
        none: 'OFF',
        coin: '🪙 1€',
        cube: '🧱 20mm',
        can: '🥫 330ml',
        phone: '📱 Phone'
    };
    if (propLbl) propLbl.innerHTML = `${_v6IsFr() ? 'Réf 1:1: ' : '1:1 Ref: '}<strong>${propShortMap[v6ActiveProp] || 'OFF'}</strong>`;

    document.querySelectorAll('.v6-prop-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.prop === v6ActiveProp);
    });

    const lightLbl = document.getElementById('hud-v6-light');
    const lightNames = _v6IsFr()
        ? { studio: 'Studio', warm: 'Chaud', relief: 'Relief', silk: 'Silk' }
        : { studio: 'Studio', warm: 'Warm', relief: 'Relief', silk: 'Silk' };
    if (lightLbl) lightLbl.innerHTML = `${_v6IsFr() ? 'Lumière: ' : 'Light: '}<strong>${lightNames[v6LightPreset] || 'Studio'}</strong>`;
    document.querySelectorAll('.v6-light-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.light === v6LightPreset);
    });

    updateV6ScaleAlertBanner();
    if (rebuildVisuals) {
        rebuildV6DimensionOverlay();
        rebuildV6ScaleProp();
    }
    updateV6ProjectedOverlays();
}

// =========================================================================
// 2. LIVE 3D CAD BOUNDING-BOX DIMENSIONS + PEI BED RULER
// =========================================================================

function toggleV6Dimensions() {
    v6ShowDimensions = !v6ShowDimensions;
    rebuildV6DimensionOverlay();
    refreshScaleProUI(false);
    if (typeof window.requestRender === 'function') window.requestRender();
}

function rebuildV6DimensionOverlay() {
    _v6DisposeGroup(v6DimLinesGroup);
    v6DimLinesGroup = null;
    _v6DisposeGroup(v6BedRulerGroup);
    v6BedRulerGroup = null;
    v6DimAnchors = [];

    if (!v6ShowDimensions || !scene) {
        updateV6ProjectedOverlays();
        return;
    }

    const b = _v6GetModelBounds();
    if (!b) return;
    const { box, size } = b;
    const maxDim = Math.max(size.x, size.y, size.z, 10);
    const pad = Math.max(4, Math.min(22, maxDim * 0.08));
    const tick = Math.max(1.8, Math.min(8, maxDim * 0.032));

    v6DimLinesGroup = new THREE.Group();
    v6DimLinesGroup.name = 'v6_cad_dimensions';

    const addDimLine = (p1, p2, tickDir, hex, labelText) => {
        const pts = [
            p1, p2,
            p1.clone().addScaledVector(tickDir, -tick), p1.clone().addScaledVector(tickDir, tick),
            p2.clone().addScaledVector(tickDir, -tick), p2.clone().addScaledVector(tickDir, tick)
        ];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: 0.95, depthTest: false });
        const seg = new THREE.LineSegments(geo, mat);
        seg.renderOrder = 950;
        v6DimLinesGroup.add(seg);

        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        v6DimAnchors.push({ worldPos: mid, text: labelText, color: hex });
    };

    const yFloor = Math.max(0.15, box.min.y + 0.15);
    // Width X (Cyan)
    addDimLine(
        new THREE.Vector3(box.min.x, yFloor, box.max.z + pad),
        new THREE.Vector3(box.max.x, yFloor, box.max.z + pad),
        new THREE.Vector3(0, 0, 1),
        '#38bdf8',
        `X: ${_v6FormatVal(size.x)} ${v6ScaleUnit}`
    );
    // Depth Z -> Print Bed Y (Amber)
    addDimLine(
        new THREE.Vector3(box.max.x + pad, yFloor, box.min.z),
        new THREE.Vector3(box.max.x + pad, yFloor, box.max.z),
        new THREE.Vector3(1, 0, 0),
        '#fbbf24',
        `Y: ${_v6FormatVal(size.z)} ${v6ScaleUnit}`
    );
    // Height Y -> Print Z (Emerald)
    addDimLine(
        new THREE.Vector3(box.max.x + pad, box.min.y, box.max.z + pad),
        new THREE.Vector3(box.max.x + pad, box.max.y, box.max.z + pad),
        new THREE.Vector3(1, 0, 0),
        '#34d399',
        `Z: ${_v6FormatVal(size.y)} ${v6ScaleUnit}`
    );

    scene.add(v6DimLinesGroup);

    // PEI Bed Ruler Ticks (every 50mm along front & left edges of the active print bed!)
    const bed = (typeof getActivePrintBedDims === 'function')
        ? getActivePrintBedDims()
        : { w: 256, d: 256, h: 256 };
    v6BedRulerGroup = new THREE.Group();
    const rulerPts = [];
    const hw = bed.w * 0.5, hd = bed.d * 0.5;
    for (let xMm = 0; xMm <= bed.w; xMm += 10) {
        const x = -hw + xMm;
        const isMajor = (xMm % 50 === 0) || xMm === bed.w;
        const len = isMajor ? 5.5 : 2.5;
        rulerPts.push(new THREE.Vector3(x, 0.08, hd), new THREE.Vector3(x, 0.08, hd + len));
        if (isMajor && (xMm === 0 || xMm === 50 || xMm === 100 || xMm === 150 || xMm === 200 || xMm === bed.w)) {
            v6DimAnchors.push({
                worldPos: new THREE.Vector3(x, 0.1, hd + 10),
                text: `${xMm}`,
                color: '#94a3b8',
                isTick: true
            });
        }
    }
    const rGeo = new THREE.BufferGeometry().setFromPoints(rulerPts);
    const rMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 });
    v6BedRulerGroup.add(new THREE.LineSegments(rGeo, rMat));
    scene.add(v6BedRulerGroup);

    updateV6ProjectedOverlays();
    if (typeof window.requestRender === 'function') window.requestRender();
}

// =========================================================================
// 3. 1:1 REAL-WORLD SCALE REFERENCE PROPS (Coin, Cube, Soda Can, Phone)
// =========================================================================

function setV6ScaleProp(propId) {
    v6ActiveProp = ['none', 'coin', 'cube', 'can', 'phone'].includes(propId) ? propId : 'none';
    rebuildV6ScaleProp();
    refreshScaleProUI(false);
    if (typeof window.requestRender === 'function') window.requestRender();
}

function cycleV6ScaleProp() {
    const order = ['none', 'can', 'coin', 'phone', 'cube'];
    const next = order[(order.indexOf(v6ActiveProp) + 1) % order.length];
    setV6ScaleProp(next);
}

function _buildCubeFaceTexture(letter, bgHex) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 118, 118);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 68px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 64, 58);
    ctx.font = '700 18px Inter, sans-serif';
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.fillText('20 mm', 64, 104);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
}

function rebuildV6ScaleProp() {
    _v6DisposeGroup(v6PropGroup);
    v6PropGroup = null;
    v6PropAnchor = null;

    if (v6ActiveProp === 'none' || !scene) {
        updateV6ProjectedOverlays();
        return;
    }

    const b = _v6GetModelBounds();
    const modelMaxX = b ? b.box.max.x : 30;
    const modelSpanX = b ? b.size.x : 60;
    const gap = Math.max(12, Math.min(30, modelSpanX * 0.16));

    v6PropGroup = new THREE.Group();
    v6PropGroup.name = 'v6_real_scale_prop';
    let halfW = 15;
    let propH = 20;
    let label = '';

    if (v6ActiveProp === 'coin') {
        // Real 1 Euro Coin: Ø 23.25 mm × 2.33 mm (bi-metallic gold outer + silver center)
        halfW = 11.65;
        propH = 2.4;
        const outer = new THREE.Mesh(
            new THREE.CylinderGeometry(11.625, 11.625, 2.33, 40),
            new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.82 })
        );
        outer.position.y = 1.165;
        const inner = new THREE.Mesh(
            new THREE.CylinderGeometry(8.1, 8.1, 2.42, 36),
            new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.24, metalness: 0.85 })
        );
        inner.position.y = 1.21;
        v6PropGroup.add(outer, inner);
        label = _v6IsFr() ? '🪙 Pièce 1€ (Ø 23.2 mm)' : '🪙 1€ Coin (Ø 23.2 mm)';
    } else if (v6ActiveProp === 'cube') {
        // Classic 20×20×20 mm 3D Printer Calibration Cube
        halfW = 10;
        propH = 20;
        const mats = [
            new THREE.MeshStandardMaterial({ map: _buildCubeFaceTexture('X', '#38bdf8'), roughness: 0.4 }),
            new THREE.MeshStandardMaterial({ map: _buildCubeFaceTexture('X', '#38bdf8'), roughness: 0.4 }),
            new THREE.MeshStandardMaterial({ map: _buildCubeFaceTexture('Z', '#34d399'), roughness: 0.4 }),
            new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }),
            new THREE.MeshStandardMaterial({ map: _buildCubeFaceTexture('Y', '#fbbf24'), roughness: 0.4 }),
            new THREE.MeshStandardMaterial({ map: _buildCubeFaceTexture('Y', '#fbbf24'), roughness: 0.4 })
        ];
        const cube = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), mats);
        cube.position.y = 10;
        v6PropGroup.add(cube);
        label = _v6IsFr() ? '🧱 Cube Calib. (20×20×20 mm)' : '🧱 Calib. Cube (20×20×20 mm)';
    } else if (v6ActiveProp === 'can') {
        // Real 330ml Aluminum Soda Can: Ø 66 mm × 115 mm
        halfW = 33;
        propH = 115;
        const aluMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe4, roughness: 0.22, metalness: 0.88 });
        const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.30, metalness: 0.55 });
        const baseCone = new THREE.Mesh(new THREE.CylinderGeometry(33, 27, 8, 40), aluMat);
        baseCone.position.y = 4;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(33, 33, 94, 40), redMat);
        body.position.y = 55;
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(33.25, 33.25, 16, 40), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.25 }));
        stripe.position.y = 58;
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(27, 33, 11, 40), aluMat);
        neck.position.y = 107.5;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(26.2, 1.2, 10, 36), aluMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 113.5;
        const tab = new THREE.Mesh(new THREE.BoxGeometry(10, 1.2, 16), aluMat);
        tab.position.set(0, 114.2, -3);
        v6PropGroup.add(baseCone, body, stripe, neck, rim, tab);
        label = _v6IsFr() ? '🥫 Canette 330ml (66×115 mm)' : '🥫 330ml Soda Can (66×115 mm)';
    } else if (v6ActiveProp === 'phone') {
        // Real Smartphone: 71.5 × 147.6 × 7.8 mm standing upright
        halfW = 35.75;
        propH = 147.6;
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.26, metalness: 0.82 });
        const screenMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.14, metalness: 0.35 });
        const chassis = new THREE.Mesh(new THREE.BoxGeometry(71.5, 147.6, 7.8), frameMat);
        chassis.position.y = 73.8;
        const screen = new THREE.Mesh(new THREE.BoxGeometry(66.5, 141.5, 0.6), screenMat);
        screen.position.set(0, 73.8, 3.85);
        const camIsland = new THREE.Mesh(new THREE.BoxGeometry(24, 24, 2.2), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.7 }));
        camIsland.position.set(-16, 128, -4.5);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(46, 2.4, 26), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, transparent: true, opacity: 0.65 }));
        foot.position.y = 1.2;
        v6PropGroup.add(chassis, screen, camIsland, foot);
        label = _v6IsFr() ? '📱 Smartphone (71×147 mm)' : '📱 Smartphone (71×147 mm)';
    }

    const posX = modelMaxX + gap + halfW;
    v6PropGroup.position.set(posX, 0, 0);
    v6PropGroup.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(v6PropGroup);

    v6PropAnchor = {
        worldPos: new THREE.Vector3(posX, propH + Math.max(6, propH * 0.08), 0),
        text: label
    };
    updateV6ProjectedOverlays();
    if (typeof window.requestRender === 'function') window.requestRender();
}

// =========================================================================
// 4. 2-POINT LASER CALIPER MEASURE TOOL
// =========================================================================

function toggleV6MeasureMode() {
    if (isV6MeasureMode) {
        cancelV6InteractiveModes(true);
        return;
    }
    cancelV6InteractiveModes(true);
    isV6MeasureMode = true;
    v6MeasurePtA = null;
    v6MeasurePtB = null;
    clearV6MeasurementVisuals();
    const b1 = document.getElementById('btn-v6-measure');
    if (b1) b1.classList.add('active');
    const b2 = document.getElementById('btn-v6-measure-panel');
    if (b2) b2.classList.add('active');
    const vp = document.getElementById('viewport-container');
    if (vp) vp.classList.add('v6-crosshair-mode');
    updateV6MeasureBarUI();
    showToast(_v6IsFr()
        ? '📐 Pied à coulisse actif : cliquez 2 points sur le modèle pour mesurer en mm !'
        : '📐 Laser Caliper ON: click any 2 points on the model to measure in mm!');
}

function clearV6MeasurementVisuals() {
    _v6DisposeGroup(v6MeasureGroup);
    v6MeasureGroup = null;
    v6MeasureMidAnchor = null;
    updateV6ProjectedOverlays();
    if (typeof window.requestRender === 'function') window.requestRender();
}

function clearV6MeasurementPoints() {
    v6MeasurePtA = null;
    v6MeasurePtB = null;
    clearV6MeasurementVisuals();
    updateV6MeasureBarUI();
}

function updateV6MeasureBarUI() {
    const bar = document.getElementById('v6-measure-bar');
    const txt = document.getElementById('v6-measure-text');
    if (!bar || !txt) return;
    if (!isV6MeasureMode) {
        bar.style.display = 'none';
        return;
    }
    bar.style.display = 'flex';
    const isFr = _v6IsFr();
    if (!v6MeasurePtA) {
        txt.innerHTML = isFr ? 'Cliquez le <strong>Point A</strong> sur le modèle' : 'Click <strong>Point A</strong> on the model';
    } else if (!v6MeasurePtB) {
        txt.innerHTML = isFr ? 'Point A fixé • Cliquez le <strong>Point B</strong>' : 'Point A set • Click <strong>Point B</strong>';
    } else {
        const dist = v6MeasurePtA.distanceTo(v6MeasurePtB);
        const dx = Math.abs(v6MeasurePtB.x - v6MeasurePtA.x);
        const dy = Math.abs(v6MeasurePtB.z - v6MeasurePtA.z);
        const dz = Math.abs(v6MeasurePtB.y - v6MeasurePtA.y);
        txt.innerHTML = `<strong style="color:#34d399;">${_v6FormatVal(dist)} ${v6ScaleUnit}</strong> <span style="opacity:.82;font-size:0.71rem;">(ΔX:${_v6FormatVal(dx)} ΔY:${_v6FormatVal(dy)} ΔZ:${_v6FormatVal(dz)})</span>`;
    }
}

function rebuildV6MeasureVisuals() {
    clearV6MeasurementVisuals();
    if (!scene || !v6MeasurePtA) return;
    const b = _v6GetModelBounds();
    const maxDim = b ? Math.max(b.size.x, b.size.y, b.size.z, 10) : 80;
    const dotR = Math.max(0.7, Math.min(3.5, maxDim * 0.014));

    v6MeasureGroup = new THREE.Group();
    const dotGeo = new THREE.SphereGeometry(dotR, 16, 12);
    const dotMatA = new THREE.MeshBasicMaterial({ color: 0x34d399, depthTest: false });
    const mA = new THREE.Mesh(dotGeo, dotMatA);
    mA.position.copy(v6MeasurePtA);
    mA.renderOrder = 1002;
    v6MeasureGroup.add(mA);

    if (v6MeasurePtB) {
        const dotMatB = new THREE.MeshBasicMaterial({ color: 0x38bdf8, depthTest: false });
        const mB = new THREE.Mesh(dotGeo, dotMatB);
        mB.position.copy(v6MeasurePtB);
        mB.renderOrder = 1002;
        v6MeasureGroup.add(mB);

        const lineGeo = new THREE.BufferGeometry().setFromPoints([v6MeasurePtA, v6MeasurePtB]);
        const lineMat = new THREE.LineBasicMaterial({ color: 0x34d399, depthTest: false });
        const line = new THREE.Line(lineGeo, lineMat);
        line.renderOrder = 1001;
        v6MeasureGroup.add(line);

        const dist = v6MeasurePtA.distanceTo(v6MeasurePtB);
        v6MeasureMidAnchor = {
            worldPos: v6MeasurePtA.clone().add(v6MeasurePtB).multiplyScalar(0.5),
            text: `📏 ${_v6FormatVal(dist)} ${v6ScaleUnit}`
        };
    }

    scene.add(v6MeasureGroup);
    updateV6ProjectedOverlays();
    if (typeof window.requestRender === 'function') window.requestRender();
}

// Unified pointer click hook for V6 Measure & Keychain click-to-place modes
function handleV6ViewportClick(hit) {
    if (!isV6MeasureMode && !isV6KeychainPlaceMode) return false;
    if (!hit || !hit.point) {
        showToast(_v6IsFr() ? 'Cliquez directement sur le modèle 3D (Échap pour annuler).' : 'Click directly on the 3D model (Esc to cancel).');
        return true;
    }

    if (isV6MeasureMode) {
        if (!v6MeasurePtA || (v6MeasurePtA && v6MeasurePtB)) {
            v6MeasurePtA = hit.point.clone();
            v6MeasurePtB = null;
        } else {
            v6MeasurePtB = hit.point.clone();
        }
        rebuildV6MeasureVisuals();
        updateV6MeasureBarUI();
        return true;
    }

    if (isV6KeychainPlaceMode) {
        const normal = hit.face ? hit.face.normal.clone().normalize() : new THREE.Vector3(0, 1, 0);
        addKeychainLoopAtPoint(hit.point.clone(), normal);
        cancelV6InteractiveModes(true);
        return true;
    }
    return false;
}

// =========================================================================
// PROJECTED 2D LABELS OVER 3D VIEWPORT (Dimensions + Prop + Caliper Distance)
// =========================================================================

const _v6ProjTmp = new THREE.Vector3();

function updateV6ProjectedOverlays() {
    const container = document.getElementById('v6-overlay-labels');
    if (!container || !camera || !renderer) return;

    const items = [];
    if (v6ShowDimensions && v6DimAnchors.length) {
        v6DimAnchors.forEach((a) => items.push({ pos: a.worldPos, text: a.text, color: a.color, cls: a.isTick ? 'v6-tick-lbl' : 'v6-dim-lbl' }));
    }
    if (v6PropAnchor) {
        items.push({ pos: v6PropAnchor.worldPos, text: v6PropAnchor.text, color: '#e2e8f0', cls: 'v6-prop-lbl' });
    }
    if (v6MeasureMidAnchor) {
        items.push({ pos: v6MeasureMidAnchor.worldPos, text: v6MeasureMidAnchor.text, color: '#34d399', cls: 'v6-measure-lbl' });
    }

    if (!items.length) {
        if (container.childElementCount > 0) container.innerHTML = '';
        return;
    }

    const rect = renderer.domElement.getBoundingClientRect();
    const w = rect.width || 1, h = rect.height || 1;
    let html = '';
    for (let i = 0; i < items.length; i++) {
        const it = items[i];
        _v6ProjTmp.copy(it.pos).project(camera);
        if (_v6ProjTmp.z > 1 || _v6ProjTmp.z < -1) continue;
        const sx = (_v6ProjTmp.x * 0.5 + 0.5) * w;
        const sy = (-_v6ProjTmp.y * 0.5 + 0.5) * h;
        if (sx < -40 || sx > w + 40 || sy < -30 || sy > h + 30) continue;
        html += `<div class="${it.cls}" style="left:${sx.toFixed(1)}px;top:${sy.toFixed(1)}px;border-color:${it.color};color:${it.color};">${it.text}</div>`;
    }
    container.innerHTML = html;
}

// =========================================================================
// 5. A/B PALETTE VARIANT SNAPSHOTS (Instant Color Scheme Switching!)
// =========================================================================

function saveV6PaletteVariant() {
    if (typeof filamentSlots === 'undefined' || !filamentSlots.length) return;
    if (v6PaletteVariants.length >= 6) {
        showToast(_v6IsFr() ? 'Maximum 6 variantes A/B atteintes (supprimez-en une).' : 'Max 6 A/B variants reached (delete one first).');
        return;
    }
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    const usedLabels = new Set(v6PaletteVariants.map((v) => v.label));
    const label = letters.find((l) => !usedLabels.has(l)) || `V${v6PaletteVariants.length + 1}`;
    const snap = {
        id: `var_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label,
        slots: filamentSlots.map((s) => ({ ...s }))
    };
    v6PaletteVariants.push(snap);
    v6ActiveVariantId = snap.id;
    renderV6PaletteVariants();
    showToast(_v6IsFr() ? `🎭 Variante ${label} sauvegardée ! Modifiez vos couleurs puis comparez en 1 clic.` : `🎭 Variant ${label} saved! Change colors & compare in 1 click.`);
}

function applyV6PaletteVariant(id) {
    const v = v6PaletteVariants.find((x) => x.id === id);
    if (!v || typeof filamentSlots === 'undefined') return;
    // Preserve exact slot count while applying saved variant colors cleanly!
    const next = v.slots.map((s) => ({ ...s }));
    while (next.length < filamentSlots.length) {
        next.push({ ...filamentSlots[next.length] });
    }
    filamentSlots = next;
    if (activeSlotIndex >= filamentSlots.length) activeSlotIndex = 0;
    v6ActiveVariantId = v.id;
    if (typeof refreshSlotRgbFloats === 'function') refreshSlotRgbFloats();
    if (typeof renderFilamentGrid === 'function') renderFilamentGrid();
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors(undefined, undefined, true);
    if (typeof updateStats === 'function') updateStats();
    if (typeof commitHistory === 'function') commitHistory(false);
    renderV6PaletteVariants();
    showToast(_v6IsFr() ? `🎭 Variante ${v.label} appliquée !` : `🎭 Variant ${v.label} applied!`);
}

function deleteV6PaletteVariant(id, ev) {
    if (ev) { ev.stopPropagation(); ev.preventDefault(); }
    v6PaletteVariants = v6PaletteVariants.filter((v) => v.id !== id);
    if (v6ActiveVariantId === id) v6ActiveVariantId = null;
    renderV6PaletteVariants();
}

function renderV6PaletteVariants() {
    const wrap = document.getElementById('v6-palette-variants-list');
    if (!wrap) return;
    if (!v6PaletteVariants.length) {
        wrap.innerHTML = `<span style="font-size:0.68rem;color:#64748b;">${_v6IsFr() ? 'Cliquez "+ Variante" pour comparer 2–6 schémas de couleurs.' : 'Click "+ Save" to compare 2–6 color schemes instantly.'}</span>`;
        return;
    }
    wrap.innerHTML = v6PaletteVariants.map((v) => {
        const dots = v.slots.slice(0, 4).map((s) => `<span class="v6-var-dot" style="background:${s.color};"></span>`).join('');
        const act = v.id === v6ActiveVariantId ? ' active' : '';
        return `<button type="button" class="v6-var-pill${act}" onclick="applyV6PaletteVariant('${v.id}')">` +
            `<strong>${v.label}</strong><span class="v6-var-dots">${dots}</span>` +
            `<span class="v6-var-del" onclick="deleteV6PaletteVariant('${v.id}', event)" title="Delete">×</span></button>`;
    }).join('');
}

// =========================================================================
// 6. STUDIO LIGHTING PRESETS (Studio / Warm / Relief / Silk)
// =========================================================================

function setV6LightingPreset(presetId) {
    v6LightPreset = ['studio', 'warm', 'relief', 'silk'].includes(presetId) ? presetId : 'studio';
    const b = _v6GetModelBounds();
    const center = b ? b.center : new THREE.Vector3(0, 30, 0);
    const radius = b ? Math.max(40, b.size.length() * 0.65) : 70;

    if (typeof ambientLight !== 'undefined' && ambientLight && typeof dirLight1 !== 'undefined' && dirLight1 && typeof dirLight2 !== 'undefined' && dirLight2) {
        if (v6LightPreset === 'studio') {
            ambientLight.color.setHex(0xffffff); ambientLight.intensity = 0.62;
            if (typeof hemiLight !== 'undefined' && hemiLight) { hemiLight.color.setHex(0xe0f2fe); hemiLight.groundColor.setHex(0x0f172a); hemiLight.intensity = 0.35; }
            dirLight1.color.setHex(0xffffff); dirLight1.intensity = 0.85;
            dirLight1.position.set(center.x + radius * 1.15, center.y + radius * 1.85, center.z + radius * 1.35);
            dirLight2.color.setHex(0x93c5fd); dirLight2.intensity = 0.42;
            dirLight2.position.set(-radius, radius * 0.5, -radius * 0.85);
        } else if (v6LightPreset === 'warm') {
            ambientLight.color.setHex(0xfff7ed); ambientLight.intensity = 0.56;
            if (typeof hemiLight !== 'undefined' && hemiLight) { hemiLight.color.setHex(0xffedd5); hemiLight.groundColor.setHex(0x1c1917); hemiLight.intensity = 0.40; }
            dirLight1.color.setHex(0xffe4b5); dirLight1.intensity = 0.98;
            dirLight1.position.set(center.x + radius * 1.3, center.y + radius * 1.6, center.z + radius * 1.2);
            dirLight2.color.setHex(0xbae6fd); dirLight2.intensity = 0.34;
            dirLight2.position.set(-radius * 1.1, radius * 0.6, -radius * 0.7);
        } else if (v6LightPreset === 'relief') {
            // Raking side light makes embossed/engraved relief & sculpt creases pop dramatically!
            ambientLight.color.setHex(0xffffff); ambientLight.intensity = 0.32;
            if (typeof hemiLight !== 'undefined' && hemiLight) { hemiLight.color.setHex(0xe2e8f0); hemiLight.groundColor.setHex(0x090d16); hemiLight.intensity = 0.22; }
            dirLight1.color.setHex(0xffffff); dirLight1.intensity = 1.28;
            dirLight1.position.set(center.x + radius * 2.1, center.y + radius * 0.55, center.z + radius * 0.45);
            dirLight2.color.setHex(0x38bdf8); dirLight2.intensity = 0.48;
            dirLight2.position.set(-radius * 1.5, radius * 0.9, -radius * 1.2);
        } else if (v6LightPreset === 'silk') {
            // Dual high-contrast specular showcase for PLA Silk & Metallic filaments!
            ambientLight.color.setHex(0xf8fafc); ambientLight.intensity = 0.48;
            if (typeof hemiLight !== 'undefined' && hemiLight) { hemiLight.color.setHex(0xffffff); hemiLight.groundColor.setHex(0x1e293b); hemiLight.intensity = 0.52; }
            dirLight1.color.setHex(0xfffbeb); dirLight1.intensity = 1.15;
            dirLight1.position.set(center.x + radius * 1.0, center.y + radius * 2.0, center.z + radius * 1.5);
            dirLight2.color.setHex(0x38bdf8); dirLight2.intensity = 0.85;
            dirLight2.position.set(center.x - radius * 1.3, center.y + radius * 1.1, center.z - radius * 1.4);
        }
        if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
    }
    refreshScaleProUI(false);
    if (typeof window.requestRender === 'function') window.requestRender();
}

function cycleV6LightingPreset() {
    const order = ['studio', 'warm', 'relief', 'silk'];
    setV6LightingPreset(order[(order.indexOf(v6LightPreset) + 1) % order.length]);
}

// =========================================================================
// 7. WATERTIGHT FLAT BASE TRIMMER (Exact Plane Clip + Earcut Bottom Cap, 0 Open Edges!)
// =========================================================================

function setV6TrimPreview(mmVal) {
    v6TrimPreviewMm = Math.max(0, parseFloat(mmVal) || 0);
    const lbl = document.getElementById('val-v6-base-trim');
    if (lbl) lbl.textContent = `${v6TrimPreviewMm.toFixed(1)} mm`;

    if (v6TrimPlaneMesh) {
        if (v6TrimPlaneMesh.geometry) v6TrimPlaneMesh.geometry.dispose();
        if (v6TrimPlaneMesh.material) v6TrimPlaneMesh.material.dispose();
        if (v6TrimPlaneMesh.parent) v6TrimPlaneMesh.parent.remove(v6TrimPlaneMesh);
        v6TrimPlaneMesh = null;
    }

    if (v6TrimPreviewMm > 0.05 && scene) {
        const b = _v6GetModelBounds();
        if (b) {
            const w = Math.max(20, b.size.x * 1.25);
            const d = Math.max(20, b.size.z * 1.25);
            const geo = new THREE.PlaneGeometry(w, d);
            geo.rotateX(-Math.PI / 2);
            const mat = new THREE.MeshBasicMaterial({
                color: 0xf43f5e,
                transparent: true,
                opacity: 0.32,
                side: THREE.DoubleSide,
                depthWrite: false
            });
            v6TrimPlaneMesh = new THREE.Mesh(geo, mat);
            v6TrimPlaneMesh.position.set(b.center.x, b.box.min.y + v6TrimPreviewMm, b.center.z);
            v6TrimPlaneMesh.renderOrder = 940;
            scene.add(v6TrimPlaneMesh);
        }
    }
    if (typeof window.requestRender === 'function') window.requestRender();
}

// Helper: trace closed 2D loops from directed cut segments and triangulate with Earcut (ShapeUtils)
function _buildFlatCapTrianglesXZ(segments, cutY) {
    if (!segments.length) return [];
    const quant = (v) => Math.round(v * 2000); // 0.5 µm tolerance
    const ptKey = (x, z) => `${quant(x)},${quant(z)}`;
    const adj = new Map();
    for (let i = 0; i < segments.length; i++) {
        const [x0, z0, x1, z1] = segments[i];
        const k0 = ptKey(x0, z0), k1 = ptKey(x1, z1);
        if (k0 === k1) continue;
        if (!adj.has(k0)) adj.set(k0, []);
        adj.get(k0).push({ x0, z0, x1, z1, k1, used: false });
    }

    const loops = [];
    for (const [, edgeList] of adj.entries()) {
        for (let i = 0; i < edgeList.length; i++) {
            const startEdge = edgeList[i];
            if (startEdge.used) continue;
            const pts = [];
            let cur = startEdge;
            let guard = 0;
            const startKey = ptKey(startEdge.x0, startEdge.z0);
            while (cur && !cur.used && guard < 100000) {
                cur.used = true;
                pts.push(new THREE.Vector2(cur.x0, cur.z0));
                if (cur.k1 === startKey) break;
                const nextList = adj.get(cur.k1);
                let nextEdge = null;
                if (nextList) {
                    for (let j = 0; j < nextList.length; j++) {
                        if (!nextList[j].used) { nextEdge = nextList[j]; break; }
                    }
                }
                cur = nextEdge;
                guard++;
            }
            if (pts.length >= 3) {
                let area = 0;
                for (let k = 0; k < pts.length; k++) {
                    const a = pts[k], b = pts[(k + 1) % pts.length];
                    area += (a.x * b.y - b.x * a.y) * 0.5;
                }
                if (Math.abs(area) > 1e-4) {
                    loops.push({ pts, area });
                }
            }
        }
    }

    if (!loops.length) return [];

    // Point-in-polygon test in 2D (X, Z) to group holes cleanly inside outer contours!
    const pointInPoly = (pt, poly) => {
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
            const intersect = ((yi > pt.y) !== (yj > pt.y)) && (pt.x < (xj - xi) * (pt.y - yi) / ((yj - yi) || 1e-12) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    };

    // Sort largest absolute area first -> determine outer contours vs holes by nesting depth
    loops.sort((a, b) => Math.abs(b.area) - Math.abs(a.area));
    const depth = new Int32Array(loops.length);
    const parent = new Int32Array(loops.length).fill(-1);
    for (let i = 0; i < loops.length; i++) {
        for (let j = i - 1; j >= 0; j--) {
            if (pointInPoly(loops[i].pts[0], loops[j].pts)) {
                depth[i] = depth[j] + 1;
                parent[i] = j;
                break;
            }
        }
    }

    const capTris = [];
    for (let i = 0; i < loops.length; i++) {
        if (depth[i] % 2 !== 0) continue; // Only triangulate outer shells (even depth), attaching direct odd-depth holes!
        let contour = loops[i].pts.slice();
        if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse(); // CCW in 2D (x, z)
        const holes = [];
        for (let j = 0; j < loops.length; j++) {
            if (parent[j] === i) {
                let hPts = loops[j].pts.slice();
                if (!THREE.ShapeUtils.isClockWise(hPts)) hPts.reverse();
                holes.push(hPts);
            }
        }
        const allPts = contour.slice();
        holes.forEach((h) => h.forEach((p) => allPts.push(p)));
        const faces = THREE.ShapeUtils.triangulateShape(contour, holes);
        for (let f = 0; f < faces.length; f++) {
            const [ia, ib, ic] = faces[f];
            const A = allPts[ia], B = allPts[ib], C = allPts[ic];
            // Check cross product so cap normal points strictly DOWNWARD (-Y: outward bottom of print!)
            // For (A.x, cutY, A.y), (B.x, cutY, B.y), (C.x, cutY, C.y): ny = (bz-az)*(cx-ax) - (bx-ax)*(cz-az)
            const ny = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y);
            if (ny <= 0) {
                capTris.push(A.x, cutY, A.y, B.x, cutY, B.y, C.x, cutY, C.y);
            } else {
                capTris.push(A.x, cutY, A.y, C.x, cutY, C.y, B.x, cutY, B.y);
            }
        }
    }
    return capTris;
}

function applyV6FlatBaseTrim() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;
    const sl = document.getElementById('slider-v6-base-trim');
    const trimMm = parseFloat(sl ? sl.value : v6TrimPreviewMm) || 0;
    if (trimMm <= 0.05) {
        showToast(_v6IsFr() ? 'Choisissez une hauteur de coupe > 0.1 mm.' : 'Select a cut height > 0.1 mm.');
        return;
    }

    const geom = currentMesh.geometry;
    geom.computeBoundingBox();
    const box = geom.boundingBox;
    const sizeY = box.max.y - box.min.y;
    if (trimMm >= sizeY * 0.75) {
        showToast(_v6IsFr() ? 'Hauteur de coupe trop élevée par rapport au modèle !' : 'Trim height too high relative to model!');
        return;
    }

    let cutY = box.min.y + trimMm;
    const pos = geom.attributes.position.array;
    const faceCount = (pos.length / 9) | 0;

    // Micro-perturbation (< 1 µm) if any mesh vertex sits directly on cutY (prevents degenerate/coplanar split edges)
    for (let attempt = 0; attempt < 4; attempt++) {
        let nearVertex = false;
        for (let i = 1; i < pos.length; i += 3) {
            if (Math.abs(pos[i] - cutY) < 1e-4) { nearVertex = true; break; }
        }
        if (!nearVertex) break;
        cutY += 0.00073;
    }

    const outPos = [];
    const outCols = [];
    const cutSegments = [];
    const capSlotVotes = new Map();

    // Deterministic endpoint ordering ensures shared edges compute bit-identical intersection coordinates!
    const lerpPt = (ax, ay, az, bx, by, bz) => {
        if (ay > by) {
            const tx = ax, ty = ay, tz = az;
            ax = bx; ay = by; az = bz;
            bx = tx; by = ty; bz = tz;
        }
        const t = (cutY - ay) / ((by - ay) || 1e-12);
        return [ax + (bx - ax) * t, cutY, az + (bz - az) * t];
    };

    const pushTri = (a, b, c, col) => {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const cx = uy * vz - uz * vy;
        const cy = uz * vx - ux * vz;
        const cz = ux * vy - uy * vx;
        if (cx * cx + cy * cy + cz * cz < 1e-12) return;
        outPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        outCols.push(col);
    };

    for (let f = 0; f < faceCount; f++) {
        const p = f * 9;
        const v = [
            [pos[p],     pos[p + 1], pos[p + 2]],
            [pos[p + 3], pos[p + 4], pos[p + 5]],
            [pos[p + 6], pos[p + 7], pos[p + 8]]
        ];
        const col = triangleColors[f] || 0;
        const above = [v[0][1] >= cutY, v[1][1] >= cutY, v[2][1] >= cutY];
        const nAbove = (above[0] ? 1 : 0) + (above[1] ? 1 : 0) + (above[2] ? 1 : 0);

        if (nAbove === 3) {
            pushTri(v[0], v[1], v[2], col);
        } else if (nAbove === 1) {
            const idx = above[0] ? 0 : (above[1] ? 1 : 2);
            const A = v[idx], B = v[(idx + 1) % 3], C = v[(idx + 2) % 3];
            const P1 = lerpPt(A[0], A[1], A[2], B[0], B[1], B[2]);
            const P2 = lerpPt(A[0], A[1], A[2], C[0], C[1], C[2]);
            pushTri(A, P1, P2, col);
            cutSegments.push([P1[0], P1[2], P2[0], P2[2]]);
            capSlotVotes.set(col, (capSlotVotes.get(col) || 0) + 1);
        } else if (nAbove === 2) {
            const idxBelow = !above[0] ? 0 : (!above[1] ? 1 : 2);
            const B = v[idxBelow], C = v[(idxBelow + 1) % 3], A = v[(idxBelow + 2) % 3];
            // Original winding is (A, B, C) -> above edge is C -> A
            const P1 = lerpPt(A[0], A[1], A[2], B[0], B[1], B[2]);
            const P2 = lerpPt(C[0], C[1], C[2], B[0], B[1], B[2]);
            pushTri(A, P1, C, col);
            pushTri(P1, P2, C, col);
            cutSegments.push([P1[0], P1[2], P2[0], P2[2]]);
            capSlotVotes.set(col, (capSlotVotes.get(col) || 0) + 1);
        }
    }

    if (outPos.length < 9) {
        showToast(_v6IsFr() ? 'Aucune géométrie restante au-dessus de la coupe.' : 'No geometry left above cut plane.');
        return;
    }

    // Determine dominant border color slot for the flat bottom cap
    let capSlot = 0, maxVotes = -1;
    for (const [slIdx, cnt] of capSlotVotes.entries()) {
        if (cnt > maxVotes) { maxVotes = cnt; capSlot = slIdx; }
    }

    // Close the bottom cap watertight (0 open edges!)
    const capCoords = _buildFlatCapTrianglesXZ(cutSegments, cutY);
    for (let i = 0; i < capCoords.length; i += 9) {
        outPos.push(
            capCoords[i], capCoords[i + 1], capCoords[i + 2],
            capCoords[i + 3], capCoords[i + 4], capCoords[i + 5],
            capCoords[i + 6], capCoords[i + 7], capCoords[i + 8]
        );
        outCols.push(capSlot);
    }

    _v6ReplaceActiveMeshGeometry(new Float32Array(outPos), new Uint8Array(outCols));
    if (sl) sl.value = 0;
    setV6TrimPreview(0);
    showToast(_v6IsFr()
        ? `✂️ Base aplanie (-${trimMm.toFixed(1)} mm) — fond 100% plat et étanche !`
        : `✂️ Flat base trimmed (-${trimMm.toFixed(1)} mm) — 100% flat & watertight!`);
}

// =========================================================================
// 8. 1-CLICK WATERTIGHT KEYCHAIN LOOP BUILDER (Auto-Top or Click-to-Place)
// =========================================================================

function toggleV6KeychainClickMode() {
    if (isV6KeychainPlaceMode) {
        cancelV6InteractiveModes(true);
        return;
    }
    cancelV6InteractiveModes(true);
    isV6KeychainPlaceMode = true;
    const kb = document.getElementById('btn-v6-keychain-click');
    if (kb) kb.classList.add('active');
    const banner = document.getElementById('v6-keychain-banner');
    if (banner) banner.style.display = 'flex';
    const vp = document.getElementById('viewport-container');
    if (vp) vp.classList.add('v6-crosshair-mode');
    showToast(_v6IsFr()
        ? '🔑 Cliquez sur le bord du modèle où souder l’anneau porte-clé !'
        : '🔑 Click any edge of the model to weld the keychain loop!');
}

function addV6KeychainLoopAutoTop() {
    const b = _v6GetModelBounds();
    if (!b || !currentMesh) return;
    // Find exact topmost vertex of the model so the ring welds cleanly right into the top crown!
    const pos = currentMesh.geometry.attributes.position.array;
    let bestY = -Infinity, sumX = 0, sumZ = 0, cnt = 0;
    const topBand = b.box.max.y - Math.max(0.8, b.size.y * 0.02);
    for (let i = 0; i < pos.length; i += 3) {
        if (pos[i + 1] >= topBand) {
            sumX += pos[i];
            sumZ += pos[i + 2];
            cnt++;
            if (pos[i + 1] > bestY) bestY = pos[i + 1];
        }
    }
    const anchor = cnt > 0
        ? new THREE.Vector3(sumX / cnt, bestY, sumZ / cnt)
        : new THREE.Vector3(b.center.x, b.box.max.y, b.center.z);
    addKeychainLoopAtPoint(anchor, new THREE.Vector3(0, 1, 0));
}

function addKeychainLoopAtPoint(worldPoint, outwardNormal) {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;
    const holeMm = parseFloat(document.getElementById('select-v6-keychain-hole')?.value || '5') || 5;
    const tubeR = Math.max(1.3, holeMm * 0.34); // Sturdy printable wall ~1.7–2.1mm radius (3.4–4.2mm thick!)
    const majorR = holeMm * 0.5 + tubeR;

    const torusRaw = new THREE.TorusGeometry(majorR, tubeR, 14, 32);
    const torus = torusRaw.index ? torusRaw.toNonIndexed() : torusRaw;
    if (torusRaw !== torus) torusRaw.dispose();

    // Place center so the bottom of the ring embeds cleanly ~1.4mm into the surface (rock-solid print bond!)
    const n = outwardNormal.clone().normalize();
    const localPt = currentMesh.worldToLocal(worldPoint.clone());
    const embedDist = Math.max(0.8, majorR - tubeR * 0.55);
    const center = localPt.addScaledVector(n, embedDist);

    // Orient ring plane nicely (hole facing front Z if placed on top, or perpendicular to side normal)
    const quat = new THREE.Quaternion();
    if (Math.abs(n.y) < 0.85) {
        const up = new THREE.Vector3(0, 1, 0);
        const side = new THREE.Vector3().crossVectors(up, n).normalize();
        const basis = new THREE.Matrix4().makeBasis(n, up, side);
        quat.setFromRotationMatrix(basis);
    }
    const mat4 = new THREE.Matrix4().compose(center, quat, new THREE.Vector3(1, 1, 1));
    torus.applyMatrix4(mat4);

    const basePos = currentMesh.geometry.attributes.position.array;
    const ringPos = torus.attributes.position.array;
    const ringFaces = (ringPos.length / 9) | 0;
    const ringSlot = (typeof activeSlotIndex === 'number' && activeSlotIndex >= 0) ? activeSlotIndex : 0;

    const mergedPos = new Float32Array(basePos.length + ringPos.length);
    mergedPos.set(basePos, 0);
    mergedPos.set(ringPos, basePos.length);

    const mergedCols = new Uint8Array(triangleColors.length + ringFaces);
    mergedCols.set(triangleColors, 0);
    mergedCols.fill(ringSlot, triangleColors.length);

    torus.dispose();
    _v6ReplaceActiveMeshGeometry(mergedPos, mergedCols);
    showToast(_v6IsFr()
        ? `🔑 Anneau porte-clé (Ø ${holeMm} mm) soudé au modèle dans le Slot #${ringSlot + 1} !`
        : `🔑 Keychain loop (Ø ${holeMm} mm) welded onto model in Slot #${ringSlot + 1}!`);
}

// Clean shared geometry swap helper (maintains BVH, topology, colors, PBR, multi-copy, shadow & Undo!)
function _v6ReplaceActiveMeshGeometry(newPosFloat32, newColorsUint8) {
    if (!currentMesh) return;
    const oldGeom = currentMesh.geometry;
    const nextGeom = new THREE.BufferGeometry();
    nextGeom.setAttribute('position', new THREE.BufferAttribute(newPosFloat32, 3));
    if (typeof alignGeometryToBed === 'function') alignGeometryToBed(nextGeom);
    nextGeom.computeVertexNormals();

    const vertCount = newPosFloat32.length / 3;
    const colArr = new Float32Array(vertCount * 3);
    const pbrArr = new Float32Array(vertCount * 2);
    nextGeom.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    nextGeom.setAttribute('aPbrProps', new THREE.BufferAttribute(pbrArr, 2));

    if (nextGeom.computeBoundsTree) nextGeom.computeBoundsTree();
    currentMesh.geometry = nextGeom;
    triangleColors = newColorsUint8;

    if (oldGeom) {
        if (oldGeom.disposeBoundsTree) oldGeom.disposeBoundsTree();
        oldGeom.dispose();
    }

    if (typeof syncMultiCopyGeometries === 'function') syncMultiCopyGeometries(nextGeom);
    if (typeof SpatialGrid === 'function') spatialGrid = new SpatialGrid(nextGeom, 32);
    if (typeof buildMeshTopology === 'function') meshTopology = buildMeshTopology(nextGeom);
    if (typeof precomputeGeometryMetrics === 'function') precomputeGeometryMetrics(nextGeom);
    if (typeof currentGeoGen !== 'undefined') currentGeoGen++;
    if (typeof aoScores !== 'undefined') aoScores = null;
    if (typeof wallThicknessScores !== 'undefined') wallThicknessScores = null;
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors(undefined, undefined, true);
    if (typeof updateShadowCameraForMesh === 'function') updateShadowCameraForMesh(nextGeom);
    if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
    if (typeof updateVirtualPrintBedVisual === 'function') updateVirtualPrintBedVisual();
    if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
    if (typeof updateLayerScrubberBounds === 'function') updateLayerScrubberBounds();
    if (typeof updateStats === 'function') updateStats();
    refreshScaleProUI(true);
    if (typeof commitHistory === 'function') commitHistory(true);
    if (typeof window.requestRender === 'function') window.requestRender();
}
