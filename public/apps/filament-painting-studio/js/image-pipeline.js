// ==========================================
// 3. IMAGE UPLOAD, SMART CROP, TD OPTICAL PHYSICS & SAMPLE ENGINE
// ==========================================

let _uploadRequestSeq = 0;
let _preserveSharedParamsOnInit = false;
let _cachedOriented = { img: null, rot: -1, flipX: null, flipY: null, canvas: null };
let _filteredBaseCache = { key: '', data: null, w: 0, h: 0 };
let _imgPipelineRafId = 0;
let _cropPipelineRafId = 0;
let _cutoutPipelineRafId = 0;

// Dual-Image Day/Night Reveal secondary image state (WORLD-FIRST feature!)
let nightRevealImage = null;
let nightRevealLumBuffer = null;

// Single Source of Truth delegation to window.OpticalCore (js/optical-core.js)
const SRGB_TO_LIN_LUT = (typeof OpticalCore !== 'undefined') ? OpticalCore.SRGB_TO_LIN_LUT : (() => {
    const t = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
        const s = i / 255;
        t[i] = s <= 0.04045 ? (s / 12.92) : Math.pow((s + 0.055) / 1.055, 2.4);
    }
    return t;
})();

function srgbToLinear(c255) { return OpticalCore.srgbToLinear(c255); }
function linearToSrgb255(lin) { return OpticalCore.linearToSrgb255(lin); }
function hexToRgb(hex) { return OpticalCore.hexToRgb(hex); }
function rgbToHex(r, g, b) { return OpticalCore.rgbToHex(r, g, b); }
function rgbToLab(r, g, b) { return OpticalCore.rgbToLab(r, g, b); }
function deltaE2000(lab1, lab2) { return OpticalCore.deltaE2000(lab1, lab2); }

// ==========================================
// UPLOAD & SMART CROP / ASPECT PRESETS
// ==========================================

function setupDropzone() {
    const dz = document.getElementById('dropzone');
    if (!dz) return;
    dz.addEventListener('dragover', (e) => {
        e.preventDefault();
        dz.classList.add('dragover');
    });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', (e) => {
        e.preventDefault();
        dz.classList.remove('dragover');
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            loadUploadedFile(e.dataTransfer.files[0]);
        }
    });
}

function handleFileSelect(e) {
    const file = e && e.target && e.target.files ? e.target.files[0] : null;
    if (file) loadUploadedFile(file);
    if (e && e.target) e.target.value = ''; // Allow re-uploading same file cleanly
}

function syncSourceCanvasFromImage(img) {
    if (!img) return;
    const natW = img.naturalWidth || img.width || 512;
    const natH = img.naturalHeight || img.height || 512;
    const maxStore = 1024;
    const scale = Math.min(1, maxStore / Math.max(natW, natH));
    sourceCanvas.width = Math.max(1, Math.round(natW * scale));
    sourceCanvas.height = Math.max(1, Math.round(natH * scale));
    const sctx = sourceCanvas.getContext('2d');
    sctx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
    sctx.drawImage(img, 0, 0, sourceCanvas.width, sourceCanvas.height);
}

const ASPECT_PRESETS_MAP = {
    '1:1': { w: 140, h: 140 },
    '4:5': { w: 140, h: 175 },
    '3:4': { w: 135, h: 180 },
    '16:9': { w: 200, h: 112 },
    'a5': { w: 148, h: 210 },
    'a4': { w: 210, h: 297 },
    'a1mini': { w: 172, h: 172 },
    'x1c': { w: 240, h: 240 },
    'polaroid': { w: 110, h: 132 }
};

function applyAspectCropPreset(preset, skipRefresh = false) {
    config.aspectPreset = preset || 'auto';
    if (config.aspectPreset === 'auto' && sourceImage) {
        const isRot90 = ((config.rotation || 0) % 180 !== 0);
        const natW = isRot90 ? (sourceImage.naturalHeight || sourceImage.height || 1) : (sourceImage.naturalWidth || sourceImage.width || 1);
        const natH = isRot90 ? (sourceImage.naturalWidth || sourceImage.width || 1) : (sourceImage.naturalHeight || sourceImage.height || 1);
        const longest = Math.max(120, Math.min(240, Math.max(config.width || 140, config.height || 140)));
        if (natW >= natH) {
            config.width = Math.round(longest);
            config.height = Math.max(50, Math.round(longest * (natH / natW)));
        } else {
            config.height = Math.round(longest);
            config.width = Math.max(50, Math.round(longest * (natW / natH)));
        }
    } else if (ASPECT_PRESETS_MAP[config.aspectPreset]) {
        const p = ASPECT_PRESETS_MAP[config.aspectPreset];
        config.width = p.w;
        config.height = p.h;
    }

    const sel = document.getElementById('select-aspect-preset');
    if (sel) sel.value = config.aspectPreset;
    const inW = document.getElementById('input-width');
    const inH = document.getElementById('input-height');
    if (inW) inW.value = config.width;
    if (inH) inH.value = config.height;
    const polWrap = document.getElementById('polaroid-caption-wrap');
    if (polWrap) polWrap.style.display = (config.aspectPreset === 'polaroid') ? 'block' : 'none';

    if (!skipRefresh) {
        if (!isDrawingTemplateActive && sourceImage) {
            processSourceImage(false, true);
        }
        if (typeof updateEditorCanvasDisplaySize === 'function') updateEditorCanvasDisplaySize();
        if (typeof renderSplitCompareSource === 'function' && isSplitCompareMode) renderSplitCompareSource();
        requestMeshUpdate();
    }
}

function syncCropSlidersUI() {
    const zEl = document.getElementById('slider-crop-zoom');
    const xEl = document.getElementById('slider-crop-panx');
    const yEl = document.getElementById('slider-crop-pany');
    const zoom = Math.max(1.0, Math.min(3.0, Number(config.cropZoom) || 1.0));
    const panX = Math.max(-1.0, Math.min(1.0, Number(config.cropPanX) || 0.0));
    const panY = Math.max(-1.0, Math.min(1.0, Number(config.cropPanY) || 0.0));
    if (zEl) zEl.value = zoom.toFixed(2);
    if (xEl) xEl.value = Math.round(panX * 100);
    if (yEl) yEl.value = Math.round(panY * 100);
    const vz = document.getElementById('val-crop-zoom');
    const vx = document.getElementById('val-crop-panx');
    const vy = document.getElementById('val-crop-pany');
    if (vz) vz.innerText = zoom.toFixed(2) + '×';
    if (vx) vx.innerText = Math.round(panX * 100) + '%';
    if (vy) vy.innerText = Math.round(panY * 100) + '%';
}

function updateCropTransform() {
    const zEl = document.getElementById('slider-crop-zoom');
    const xEl = document.getElementById('slider-crop-panx');
    const yEl = document.getElementById('slider-crop-pany');
    const capEl = document.getElementById('input-polaroid-caption');
    if (zEl) {
        // slider-crop-zoom uses direct float range [1.0 .. 3.0] (step 0.05)
        const rawZ = parseFloat(zEl.value);
        config.cropZoom = Math.max(1.0, Math.min(3.0, Number.isFinite(rawZ) ? rawZ : 1.0));
        const vz = document.getElementById('val-crop-zoom');
        if (vz) vz.innerText = config.cropZoom.toFixed(2) + '×';
    }
    if (xEl) {
        config.cropPanX = Math.max(-1.0, Math.min(1.0, (parseFloat(xEl.value) || 0) / 100));
        const vx = document.getElementById('val-crop-panx');
        if (vx) vx.innerText = Math.round(config.cropPanX * 100) + '%';
    }
    if (yEl) {
        config.cropPanY = Math.max(-1.0, Math.min(1.0, (parseFloat(yEl.value) || 0) / 100));
        const vy = document.getElementById('val-crop-pany');
        if (vy) vy.innerText = Math.round(config.cropPanY * 100) + '%';
    }
    if (capEl) config.polaroidCaption = capEl.value || '';

    if (!isDrawingTemplateActive && sourceImage) {
        if (_cropPipelineRafId) cancelAnimationFrame(_cropPipelineRafId);
        _cropPipelineRafId = requestAnimationFrame(() => {
            _cropPipelineRafId = 0;
            processSourceImage(false, true);
            requestMeshUpdate();
            if (typeof renderSplitCompareSource === 'function' && isSplitCompareMode) renderSplitCompareSource();
        });
    }
}

function resetCropTransform() {
    config.cropZoom = 1.0;
    config.cropPanX = 0.0;
    config.cropPanY = 0.0;
    syncCropSlidersUI();
    if (!isDrawingTemplateActive && sourceImage) {
        processSourceImage(false, true);
        requestMeshUpdate();
        if (typeof renderSplitCompareSource === 'function' && isSplitCompareMode) renderSplitCompareSource();
    }
}

// WORLD-FIRST: Dual-Image Day/Night LED Reveal — loads secondary hidden Backlight Photo B
function loadNightRevealFile(fileOrEvent) {
    const file = (fileOrEvent && fileOrEvent.target && fileOrEvent.target.files)
        ? fileOrEvent.target.files[0]
        : fileOrEvent;
    if (fileOrEvent && fileOrEvent.target) fileOrEvent.target.value = '';
    if (!file || !file.type || !file.type.startsWith('image/')) {
        showToast(translations[currentLang]?.toastInvalidImg || 'Please upload a valid PNG/JPG/WebP image.');
        return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
            nightRevealImage = img;
            config.dualRevealEnabled = true;
            const chkDual = document.getElementById('chk-dual-reveal');
            if (chkDual) chkDual.checked = true;
            rebuildNightRevealBuffer(bufferWidth || processedCanvas.width || 360, bufferHeight || processedCanvas.height || 360);
            const badge = document.getElementById('dual-reveal-status');
            if (badge) {
                badge.style.display = 'inline-flex';
                badge.innerText = currentLang === 'fr' ? '🌙 Révélation Nuit Active' : '🌙 Night Reveal Active';
            }
            const clrBtn = document.getElementById('btn-clear-dual-reveal');
            if (clrBtn) clrBtn.style.display = 'inline-flex';
            requestMeshUpdate(true);
            showToast(currentLang === 'fr'
                ? '🌙 Photo secrète Nuit chargée ! Activez Lightbox LED pour la voir apparaître.'
                : '🌙 Hidden Night Photo loaded! Toggle LED Lightbox to preview the secret reveal.');
        };
        img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
}

function rebuildNightRevealBuffer(w, h) {
    if (!nightRevealImage || !config.dualRevealEnabled || !w || !h) {
        nightRevealLumBuffer = null;
        return;
    }
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    // Center cover-fit preserving natural aspect ratio (ZERO vertical/horizontal stretching!)
    const nw = nightRevealImage.naturalWidth || nightRevealImage.width || 1;
    const nh = nightRevealImage.naturalHeight || nightRevealImage.height || 1;
    const srcRatio = nw / nh;
    const dstRatio = w / h;
    let sx = 0, sy = 0, sw = nw, sh = nh;
    if (srcRatio > dstRatio) {
        sw = nh * dstRatio;
        sx = (nw - sw) * 0.5;
    } else if (srcRatio < dstRatio) {
        sh = nw / dstRatio;
        sy = (nh - sh) * 0.5;
    }
    ctx.drawImage(nightRevealImage, sx, sy, sw, sh, 0, 0, w, h);
    const px = ctx.getImageData(0, 0, w, h).data;
    const out = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
        const i4 = i * 4;
        // High-contrast perceptual luminance for crisp backlit hidden reveal
        const raw = (0.299 * px[i4] + 0.587 * px[i4 + 1] + 0.114 * px[i4 + 2]) / 255.0;
        out[i] = Math.max(0, Math.min(1, (raw - 0.12) / 0.78));
    }
    c.width = 0; c.height = 0;
    nightRevealLumBuffer = out;
}

function clearNightRevealImage() {
    nightRevealImage = null;
    nightRevealLumBuffer = null;
    config.dualRevealEnabled = false;
    const chk = document.getElementById('chk-dual-reveal');
    if (chk) chk.checked = false;
    const badge = document.getElementById('dual-reveal-status');
    if (badge) badge.style.display = 'none';
    const clrBtn = document.getElementById('btn-clear-dual-reveal');
    if (clrBtn) clrBtn.style.display = 'none';
    requestMeshUpdate(true);
    showToast(currentLang === 'fr' ? 'Révélation Nuit désactivée.' : 'Dual-Reveal Night photo cleared.');
}

function loadUploadedFile(file) {
    if (!file || !file.type || !file.type.startsWith('image/')) {
        showToast(translations[currentLang]?.toastInvalidImg || 'Please upload a valid PNG/JPG/WebP image.');
        return;
    }
    const reqSeq = ++_uploadRequestSeq;
    const reader = new FileReader();
    reader.onload = (ev) => {
        if (reqSeq !== _uploadRequestSeq) return;
        const img = new Image();
        img.onload = () => {
            if (reqSeq !== _uploadRequestSeq) return;
            sourceImage = img;
            _cachedOriented.img = null;
            _filteredBaseCache.key = '';
            syncSourceCanvasFromImage(img);
            isDrawingTemplateActive = false;
            studioMode = 'photo';
            savedPhotoStateBackup = null;
            config.rotation = 0;
            config.flipX = false;
            config.flipY = false;
            config.cropZoom = 1.0;
            config.cropPanX = 0.0;
            config.cropPanY = 0.0;
            config.removeCanvasBg = false;
            config.smartCutoutActive = false;
            smartCutoutMask = null;
            syncCropSlidersUI();
            if (typeof syncSmartCutoutUI === 'function') syncSmartCutoutUI();
            editorSymmetryMode = 'none';
            activeQRStamp = null;
            activeSoundwave = null;
            studioOverlays = { texts: [], stamps: [], qr: null, soundwave: null };
            preQRBackup = null;
            preSoundwaveBackup = null;
            preLiveToolBackup = null;
            if (typeof resetEditHistory === 'function') resetEditHistory();
            if (typeof syncRemoveCanvasUI === 'function') syncRemoveCanvasUI();

            const clearQrBtn = document.getElementById('btn-clear-qr');
            const clearWaveBtn = document.getElementById('btn-clear-wave');
            if (clearQrBtn) clearQrBtn.style.display = 'none';
            if (clearWaveBtn) clearWaveBtn.style.display = 'none';
            if (qr3DMesh && scene) {
                scene.remove(qr3DMesh);
                if (qr3DMesh.geometry) qr3DMesh.geometry.dispose();
                if (qr3DMesh.material) {
                    if (qr3DMesh.material.map) qr3DMesh.material.map.dispose();
                    qr3DMesh.material.dispose();
                }
                qr3DMesh = null;
            }

            // Auto-adapt plaque dimensions to match photo aspect ratio when in 'auto' mode
            applyAspectCropPreset(config.aspectPreset || 'auto', true);

            const thumb = document.getElementById('source-thumb-preview');
            if (thumb) thumb.src = ev.target.result;
            const info = document.getElementById('source-img-info');
            if (info) info.innerText = `${img.naturalWidth || img.width} × ${img.naturalHeight || img.height} px • ${config.width}×${config.height}mm`;
            const bar = document.getElementById('source-preview-bar');
            if (bar) bar.style.display = 'flex';

            processSourceImage(false, true);
            if (typeof generateAIPalettesFromImage === 'function') generateAIPalettesFromImage();
            if (typeof applyAIPalette === 'function') applyAIPalette(0);
            else requestMeshUpdate(true);
            if (typeof renderSplitCompareSource === 'function' && isSplitCompareMode) renderSplitCompareSource();
            if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
            showToast(translations[currentLang]?.toastImageLoaded || 'Image loaded & analyzed!');
        };
        img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
}

// ==========================================
// COLOR DISTANCE, BAYER DITHERING & LINEAR OPTICAL ENGINE
// ==========================================

function colorDistSq(r1, g1, b1, r2, g2, b2) {
    return OpticalCore.colorDistSq(r1, g1, b1, r2, g2, b2);
}

function findClosestFilamentIndex(r, g, b, parsedFilaments) {
    let bestIdx = 0;
    let minD = Infinity;
    for (let i = 0; i < parsedFilaments.length; i++) {
        const f = parsedFilaments[i].rgb;
        const d = OpticalCore.colorDistSq(r, g, b, f[0], f[1], f[2]);
        if (d < minD) {
            minD = d;
            bestIdx = i;
        }
    }
    return bestIdx;
}

const BAYER_8X8 = [
     0, 32,  8, 40,  2, 34, 10, 42,
    48, 16, 56, 24, 50, 18, 58, 26,
    12, 44,  4, 36, 14, 46,  6, 38,
    60, 28, 52, 20, 62, 30, 54, 22,
     3, 35, 11, 43,  1, 33,  9, 41,
    51, 19, 59, 27, 49, 17, 57, 25,
    15, 47,  7, 39, 13, 45,  5, 37,
    63, 31, 55, 23, 61, 29, 53, 21
];

// True Chromatic 2-Spool Vector Bayer Dithering (supports nozzle-aware block size to avoid unprintable 1px dots!)
function findClosestFilamentWithDither(r, g, b, x, y, parsedFilaments, ditherPct, blockPx = 1) {
    const n = parsedFilaments.length;
    if (n <= 1) return 0;
    if (!ditherPct || ditherPct <= 0) {
        return findClosestFilamentIndex(r, g, b, parsedFilaments);
    }

    let bestIdx = 0, secondIdx = 1;
    let d1 = Infinity, d2 = Infinity;
    for (let i = 0; i < n; i++) {
        const f = parsedFilaments[i].rgb;
        const d = OpticalCore.colorDistSq(r, g, b, f[0], f[1], f[2]);
        if (d < d1) {
            d2 = d1; secondIdx = bestIdx;
            d1 = d; bestIdx = i;
        } else if (d < d2) {
            d2 = d; secondIdx = i;
        }
    }

    const dist1 = Math.sqrt(d1);
    const dist2 = Math.sqrt(d2);
    const sumD = dist1 + dist2;
    if (sumD < 1e-4) return bestIdx;

    const ratio = dist1 / sumD;
    const strength = Math.min(1.0, ditherPct / 100);
    const bx = blockPx > 1 ? Math.floor(x / blockPx) : x;
    const by = blockPx > 1 ? Math.floor(y / blockPx) : y;
    const threshold = (BAYER_8X8[((by & 7) << 3) | (bx & 7)] + 0.5) / 64.0;
    const mixProb = Math.max(0, Math.min(0.5, (ratio - (0.5 - 0.38 * strength)) / Math.max(0.05, 0.76 * strength)));
    return (threshold < mixProb) ? secondIdx : bestIdx;
}

// Single Source of Truth delegation to OpticalCore
function prepareSortedFilamentsForTD(filList) {
    return OpticalCore.prepareSortedSpools(filList || filaments || []);
}

function computeBeerLambertTDColor(lum, zVal, baseZ, maxReliefZ, parsedFilaments, blendStrength, alreadySorted = false) {
    if (!parsedFilaments || parsedFilaments.length === 0) return [0, 0, 0];
    const sorted = (alreadySorted || parsedFilaments._isPreSorted)
        ? parsedFilaments
        : OpticalCore.prepareSortedSpools(parsedFilaments);
    const span = Math.max(0.08, maxReliefZ - baseZ);
    const effZ = (typeof zVal === 'number' && Number.isFinite(zVal))
        ? Math.max(baseZ, zVal)
        : (baseZ + Math.max(0, Math.min(1, lum)) * span);
    const bStrength = (typeof blendStrength === 'number' && Number.isFinite(blendStrength))
        ? blendStrength
        : ((config.tdOpticalBlend !== undefined ? config.tdOpticalBlend : 65) / 100);
    return OpticalCore.simulateOpticalStack(effZ, baseZ, maxReliefZ, sorted, bStrength, config.opticalModel || 'kubelka_munk', {
        quantizePlanes: !!(config.quantizeOpticalPlanes !== false),
        firstLayerHeight: config.firstLayerHeight || 0.20,
        layerHeight: config.layerHeight || 0.08
    });
}

function computeCMYWChannels(r, g, b) {
    return OpticalCore.computeCMYWChannels(r, g, b);
}

function computeCMYWBacklitColor(r, g, b, thicknessMm = 1.2, maxReliefZ = 2.4, kelvinHex = 0xfff4e0) {
    return OpticalCore.computeCMYWBacklitColor(r, g, b, thicknessMm, maxReliefZ, kelvinHex, filaments);
}

// ==========================================
// CAMERA TD AUTO-CALIBRATOR REGRESSION FITTER v2 ("SNAP & MEASURE TD")
// - Auto-detects reversed click order (thick -> thin) so users never get silent R²=0%
// - Supports optional bare-screen 0.00mm reference (undoes phone HDR tone curve!)
// - Fits exact Beer-Lambert decay I(z) = I_inf + (I_0 - I_inf) * exp(-k * z)
// ==========================================
function computeCameraTDFromSamples(stepLuminances, stepThicknessesMm, bareScreenRefLum = null) {
    if (!Array.isArray(stepLuminances) || stepLuminances.length < 4) {
        return { td: 2.0, k: 2.303, r2: 0, reversed: false, wasReversed: false, a: 0, b: 1, error: 'Insufficient samples' };
    }
    const n = stepLuminances.length;
    const zs = stepThicknessesMm || stepLuminances.map((_, i) => 0.20 * (i + 1));

    // Auto-detect reversed click order using relative threshold (works even on opaque black TD=0.3mm spools!)
    let reversed = false;
    let lums = stepLuminances.slice();
    const minL = Math.min(...lums);
    const maxL = Math.max(...lums);
    const spanL = Math.max(1e-5, maxL - minL);
    const headAvg = (lums[0] + lums[1]) * 0.5;
    const tailAvg = (lums[n - 1] + lums[n - 2]) * 0.5;
    const revThresh = Math.max(0.001, spanL * 0.15);
    if (headAvg < tailAvg - revThresh) {
        lums.reverse();
        reversed = true;
    }

    // Physical HDR-safe normalization:
    // - If bareScreenRefLum is provided, down-weight camera-clipped thin steps (>= 97% of bare white screen)
    // - Only add the (z=0.00, y=1.0) white-screen anchor for near-neutral/translucent spools (maxL / bareScreenRefLum >= 0.78)
    //   because saturated colored filaments (red/orange/blue) attenuate non-transmitting RGB channels immediately at z=0+!
    const hasValidBareRef = (typeof bareScreenRefLum === 'number' && Number.isFinite(bareScreenRefLum) && bareScreenRefLum > maxL * 1.01);
    const useZeroAnchor = hasValidBareRef && (maxL / bareScreenRefLum >= 0.78);
    const refTop = useZeroAnchor ? bareScreenRefLum : maxL;
    const iMin = minL;
    const range = Math.max(1e-4, refTop - iMin);
    const normY = lums.map(v => Math.max(0, Math.min(1.05, (v - iMin) / range)));
    const stepWeights = lums.map(v => (hasValidBareRef && v >= bareScreenRefLum * 0.97) ? 0.15 : 1.0);

    const evalSSE = (k) => {
        let s1 = 0, sx = 0, sxx = 0, sy = 0, sxy = 0;
        for (let i = 0; i < n; i++) {
            const wi = stepWeights[i];
            const x = Math.exp(-k * zs[i]);
            const y = normY[i];
            s1 += wi; sx += wi * x; sxx += wi * x * x; sy += wi * y; sxy += wi * x * y;
        }
        // Weighted anchor at z=0.00 (x=1, y=1) for translucent / white spools where bare screen == I(0+)
        if (useZeroAnchor) {
            const w0 = 1.5;
            s1 += w0; sx += w0; sxx += w0; sy += w0; sxy += w0;
        }
        const det = s1 * sxx - sx * sx;
        if (Math.abs(det) < 1e-10) return { sse: 1e9, a: 0, b: 1 };
        let a = (sxx * sy - sx * sxy) / det;
        let b = (s1 * sxy - sx * sy) / det;
        // Clamp ambient floor a into physical [0, 0.25] so phone highlight clipping cannot explode TD!
        if (a < 0 || a > 0.25) {
            a = Math.max(0, Math.min(0.25, a));
            b = sxx > 1e-10 ? (sxy - a * sx) / sxx : 1.0;
        }
        if (b < 0.05) return { sse: 1e9, a, b };
        let sse = 0;
        for (let i = 0; i < n; i++) {
            const pred = a + b * Math.exp(-k * zs[i]);
            const d = normY[i] - pred;
            sse += stepWeights[i] * d * d;
        }
        if (useZeroAnchor) {
            const d0 = 1.0 - (a + b);
            sse += 1.5 * d0 * d0;
        }
        return { sse, a, b };
    };

    let bestK = 2.3;
    let bestFit = { sse: Infinity, a: 0, b: 1 };
    for (let k = 0.22; k <= 23.0; k += 0.14) {
        const fit = evalSSE(k);
        if (fit.sse < bestFit.sse) { bestFit = fit; bestK = k; }
    }
    let lo = Math.max(0.20, bestK - 0.2), hi = Math.min(24.0, bestK + 0.2);
    for (let iter = 0; iter < 26; iter++) {
        const m1 = lo + (hi - lo) * 0.382;
        const m2 = lo + (hi - lo) * 0.618;
        if (evalSSE(m1).sse < evalSSE(m2).sse) hi = m2;
        else lo = m1;
    }
    bestK = (lo + hi) * 0.5;
    bestFit = evalSSE(bestK);

    // Compute R² strictly against the n measured steps (never inflated by synthetic anchor)
    let meanY = 0;
    for (let i = 0; i < n; i++) meanY += normY[i];
    meanY /= n;
    let sst = 0, sseMeas = 0;
    for (let i = 0; i < n; i++) {
        const d = normY[i] - meanY;
        sst += d * d;
        const pred = bestFit.a + bestFit.b * Math.exp(-bestK * zs[i]);
        const e = normY[i] - pred;
        sseMeas += e * e;
    }
    const r2 = sst > 1e-6 ? Math.max(0, Math.min(1, 1 - sseMeas / sst)) : 0;
    const rawTd = Math.log(100) / bestK;
    const td = Math.round(Math.max(0.2, Math.min(16.0, rawTd)) * 10) / 10;

    return {
        td,
        k: Math.round(bestK * 1000) / 1000,
        r2: Math.round(r2 * 1000) / 1000,
        a: bestFit.a,
        b: bestFit.b,
        i0: refTop,
        iInf: iMin,
        reversed,
        wasReversed: reversed,
        usedBareRef: hasValidBareRef,
        measuredNorm: normY,
        predictedCurve: zs.map(z => Math.max(0, Math.min(1.05, bestFit.a + bestFit.b * Math.exp(-bestK * z))))
    };
}

// ==========================================
// EDGE-PRESERVING FILTERS (BILATERAL, DUAL-POLARITY FINE LINE, MEDIAN DESPECKLE)
// ==========================================

function applyBilateralFilterRGB(data, w, h, radius = 1, sigmaColor = 34) {
    const src = new Uint8ClampedArray(data);
    const inv2SigmaC = 1.0 / (2.0 * sigmaColor * sigmaColor);
    const inv2SigmaS = 1.0 / (2.0 * Math.max(0.8, radius * 0.85) * Math.max(0.8, radius * 0.85));

    // Precompute O(1) color-distance & spatial Gaussian LUTs (replaces millions of Math.exp() calls -> 8x faster!)
    const colorLutSize = 12200; // max dr^2+dg^2+db^2 = 195075 -> >>4 = 12192
    const colorLut = new Float32Array(colorLutSize);
    for (let i = 0; i < colorLutSize; i++) {
        colorLut[i] = Math.exp(-(i * 16) * inv2SigmaC);
    }
    const kDim = radius * 2 + 1;
    const spaceLut = new Float32Array(kDim * kDim);
    for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
            spaceLut[(dy + radius) * kDim + (dx + radius)] = Math.exp(-(dx * dx + dy * dy) * inv2SigmaS);
        }
    }

    for (let y = 0; y < h; y++) {
        const yMin = y - radius < 0 ? 0 : y - radius;
        const yMax = y + radius >= h ? h - 1 : y + radius;
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
            const idx = (rowOff + x) * 4;
            const cR = src[idx], cG = src[idx + 1], cB = src[idx + 2];
            let sumR = 0, sumG = 0, sumB = 0, sumW = 0;

            const xMin = x - radius < 0 ? 0 : x - radius;
            const xMax = x + radius >= w ? w - 1 : x + radius;

            for (let ny = yMin; ny <= yMax; ny++) {
                const sRow = (ny - y + radius) * kDim;
                const nRowOff = ny * w;
                for (let nx = xMin; nx <= xMax; nx++) {
                    const nIdx = (nRowOff + nx) * 4;
                    const dr = src[nIdx] - cR;
                    const dg = src[nIdx + 1] - cG;
                    const db = src[nIdx + 2] - cB;
                    const dBin = (dr * dr + dg * dg + db * db) >> 4;
                    const weight = colorLut[dBin < colorLutSize ? dBin : colorLutSize - 1] * spaceLut[sRow + (nx - x + radius)];
                    sumR += src[nIdx] * weight;
                    sumG += src[nIdx + 1] * weight;
                    sumB += src[nIdx + 2] * weight;
                    sumW += weight;
                }
            }
            if (sumW > 0) {
                const invW = 1.0 / sumW;
                data[idx] = (sumR * invW + 0.5) | 0;
                data[idx + 1] = (sumG * invW + 0.5) | 0;
                data[idx + 2] = (sumB * invW + 0.5) | 0;
            }
        }
    }
}

// Dual-Polarity Fine-Line Enhancer (zero per-pixel allocations + hue-preserving channel boost!)
function applyFineLineBoosterRGB(data, w, h) {
    const src = new Uint8ClampedArray(data);
    for (let y = 1; y < h - 1; y++) {
        const rowOff = y * w;
        for (let x = 1; x < w - 1; x++) {
            const idx = (rowOff + x) * 4;
            const cR = src[idx], cG = src[idx + 1], cB = src[idx + 2];
            const cLum = 0.299 * cR + 0.587 * cG + 0.114 * cB;

            const n1 = (rowOff - w + x) * 4;
            const n2 = (rowOff + w + x) * 4;
            const n3 = idx - 4;
            const n4 = idx + 4;

            const l1 = 0.299 * src[n1] + 0.587 * src[n1 + 1] + 0.114 * src[n1 + 2];
            const l2 = 0.299 * src[n2] + 0.587 * src[n2 + 1] + 0.114 * src[n2 + 2];
            const l3 = 0.299 * src[n3] + 0.587 * src[n3 + 1] + 0.114 * src[n3 + 2];
            const l4 = 0.299 * src[n4] + 0.587 * src[n4 + 1] + 0.114 * src[n4 + 2];

            const avgLum = (l1 + l2 + l3 + l4) * 0.25;
            const avgR = (src[n1] + src[n2] + src[n3] + src[n4]) * 0.25;
            const avgG = (src[n1 + 1] + src[n2 + 1] + src[n3 + 1] + src[n4 + 1]) * 0.25;
            const avgB = (src[n1 + 2] + src[n2 + 2] + src[n3 + 2] + src[n4 + 2]) * 0.25;

            let brightestLum = l1, brightIdx = n1, darkestLum = l1, darkIdx = n1;
            if (l2 > brightestLum) { brightestLum = l2; brightIdx = n2; } else if (l2 < darkestLum) { darkestLum = l2; darkIdx = n2; }
            if (l3 > brightestLum) { brightestLum = l3; brightIdx = n3; } else if (l3 < darkestLum) { darkestLum = l3; darkIdx = n3; }
            if (l4 > brightestLum) { brightestLum = l4; brightIdx = n4; } else if (l4 < darkestLum) { darkestLum = l4; darkIdx = n4; }

            const contrast = cLum - avgLum;
            if (contrast > 24 && (brightestLum - darkestLum) > 28) {
                // Boost around chromatic neighbor average (preserves hue on colored fine lines!)
                const boost = 1.16;
                data[idx] = Math.max(0, Math.min(255, Math.round(avgR + (cR - avgR) * boost)));
                data[idx + 1] = Math.max(0, Math.min(255, Math.round(avgG + (cG - avgG) * boost)));
                data[idx + 2] = Math.max(0, Math.min(255, Math.round(avgB + (cB - avgB) * boost)));
            } else if (contrast < -24 && (brightestLum - darkestLum) > 28) {
                const deepen = 0.86;
                data[idx] = Math.max(0, Math.round(cR * deepen));
                data[idx + 1] = Math.max(0, Math.round(cG * deepen));
                data[idx + 2] = Math.max(0, Math.round(cB * deepen));
            } else if (cLum < 40 && brightestLum - cLum > 95 && darkestLum < 45) {
                data[idx] = Math.min(255, Math.round(cR + (src[brightIdx] - cR) * 0.24));
                data[idx + 1] = Math.min(255, Math.round(cG + (src[brightIdx + 1] - cG) * 0.24));
                data[idx + 2] = Math.min(255, Math.round(cB + (src[brightIdx + 2] - cB) * 0.24));
            } else if (cLum > 210 && cLum - darkestLum > 95 && brightestLum > 205) {
                data[idx] = Math.max(0, Math.round(cR + (src[darkIdx] - cR) * 0.22));
                data[idx + 1] = Math.max(0, Math.round(cG + (src[darkIdx + 1] - cG) * 0.22));
                data[idx + 2] = Math.max(0, Math.round(cB + (src[darkIdx + 2] - cB) * 0.22));
            }
        }
    }
}

// Edge-Preserving Vector-Median Despeckle Filter (Level 1/2/3 distinct + zero per-pixel array churn!)
function applyDespeckleFilterRGB(data, w, h, level = 1) {
    if (!level || level <= 0) return;
    const passes = level >= 3 ? 3 : (level === 2 ? 2 : 1);
    const radius = level >= 2 ? 2 : 1;
    const colorThreshSq = level >= 3 ? (56 * 56) : (level === 2 ? (46 * 46) : (36 * 36));
    const maxK = (2 * radius + 1) * (2 * radius + 1);
    const nR = new Uint8Array(maxK);
    const nG = new Uint8Array(maxK);
    const nB = new Uint8Array(maxK);

    for (let pass = 0; pass < passes; pass++) {
        const src = new Uint8ClampedArray(data);
        for (let y = radius; y < h - radius; y++) {
            for (let x = radius; x < w - radius; x++) {
                const idx = (y * w + x) * 4;
                const cR = src[idx], cG = src[idx + 1], cB = src[idx + 2];

                let similarCount = 0;
                let count = 0;
                for (let dy = -radius; dy <= radius; dy++) {
                    const nyOff = (y + dy) * w;
                    for (let dx = -radius; dx <= radius; dx++) {
                        if (dx === 0 && dy === 0) continue;
                        const nIdx = (nyOff + x + dx) * 4;
                        const r = src[nIdx], g = src[nIdx + 1], b = src[nIdx + 2];
                        const dSq = (r - cR) * (r - cR) + (g - cG) * (g - cG) + (b - cB) * (b - cB);
                        if (dSq < colorThreshSq) similarCount++;
                        nR[count] = r; nG[count] = g; nB[count] = b;
                        count++;
                    }
                }

                if (similarCount < Math.ceil(count * 0.28)) {
                    let bestK = 0, bestSum = Infinity;
                    for (let a = 0; a < count; a++) {
                        let s = 0;
                        const ra = nR[a], ga = nG[a], ba = nB[a];
                        for (let b = 0; b < count; b++) {
                            s += Math.abs(ra - nR[b]) + Math.abs(ga - nG[b]) + Math.abs(ba - nB[b]);
                        }
                        if (s < bestSum) { bestSum = s; bestK = a; }
                    }
                    data[idx] = nR[bestK];
                    data[idx + 1] = nG[bestK];
                    data[idx + 2] = nB[bestK];
                }
            }
        }
    }
}

// REAL Tile-Interpolated Luminance CLAHE (Reveals shadow & highlight texture without shifting hues!)
function applyClaheLuminanceRGB(data, w, h, clipLimit = 2.4, strength = 0.45) {
    if (!data || w < 16 || h < 16 || strength <= 0.01) return;
    const tilesX = 4, tilesY = 4;
    const bins = 64;
    const cdfs = new Array(tilesX * tilesY);

    for (let ty = 0; ty < tilesY; ty++) {
        const y0 = Math.floor((ty * h) / tilesY);
        const y1 = Math.floor(((ty + 1) * h) / tilesY);
        for (let tx = 0; tx < tilesX; tx++) {
            const x0 = Math.floor((tx * w) / tilesX);
            const x1 = Math.floor(((tx + 1) * w) / tilesX);
            const hist = new Uint32Array(bins);
            let total = 0;
            for (let y = y0; y < y1; y++) {
                for (let x = x0; x < x1; x++) {
                    const i4 = (y * w + x) * 4;
                    const lum = (0.299 * data[i4] + 0.587 * data[i4 + 1] + 0.114 * data[i4 + 2]) / 255;
                    const b = Math.max(0, Math.min(bins - 1, Math.floor(lum * bins)));
                    hist[b]++;
                    total++;
                }
            }
            const limit = Math.max(1, Math.floor((total / bins) * clipLimit));
            let excess = 0;
            for (let b = 0; b < bins; b++) {
                if (hist[b] > limit) { excess += hist[b] - limit; hist[b] = limit; }
            }
            const addPerBin = Math.floor(excess / bins);
            for (let b = 0; b < bins; b++) hist[b] += addPerBin;

            const cdf = new Float32Array(bins);
            let acc = 0;
            const normTotal = Math.max(1, total);
            for (let b = 0; b < bins; b++) {
                acc += hist[b];
                cdf[b] = acc / normTotal;
            }
            cdfs[ty * tilesX + tx] = cdf;
        }
    }

    for (let y = 0; y < h; y++) {
        const fy = ((y + 0.5) / h) * tilesY - 0.5;
        const ty0 = Math.max(0, Math.min(tilesY - 1, Math.floor(fy)));
        const ty1 = Math.max(0, Math.min(tilesY - 1, ty0 + 1));
        const wy = Math.max(0, Math.min(1, fy - ty0));
        for (let x = 0; x < w; x++) {
            const fx = ((x + 0.5) / w) * tilesX - 0.5;
            const tx0 = Math.max(0, Math.min(tilesX - 1, Math.floor(fx)));
            const tx1 = Math.max(0, Math.min(tilesX - 1, tx0 + 1));
            const wx = Math.max(0, Math.min(1, fx - tx0));

            const i4 = (y * w + x) * 4;
            const r = data[i4], g = data[i4 + 1], b = data[i4 + 2];
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const bin = Math.max(0, Math.min(bins - 1, Math.floor(lum * bins)));

            const c00 = cdfs[ty0 * tilesX + tx0][bin];
            const c10 = cdfs[ty0 * tilesX + tx1][bin];
            const c01 = cdfs[ty1 * tilesX + tx0][bin];
            const c11 = cdfs[ty1 * tilesX + tx1][bin];
            const eqLum = (c00 * (1 - wx) + c10 * wx) * (1 - wy) + (c01 * (1 - wx) + c11 * wx) * wy;
            const targetLum = lum * (1 - strength) + eqLum * strength;
            const ratio = lum > 0.015 ? Math.max(0.45, Math.min(2.1, targetLum / lum)) : 1.0;

            data[i4] = Math.max(0, Math.min(255, Math.round(r * ratio)));
            data[i4 + 1] = Math.max(0, Math.min(255, Math.round(g * ratio)));
            data[i4 + 2] = Math.max(0, Math.min(255, Math.round(b * ratio)));
        }
    }
}

// REAL Preserve Eyes / Portrait Feature Protection (fixes dead config.preserveEyes checkbox!)
// Protects high-contrast dark pupils + bright specular catchlights from being smoothed/washed out
function applyPreserveEyesProtection(data, origUnfilteredData, w, h) {
    if (!data || !origUnfilteredData || w < 16 || h < 16) return;
    for (let y = 2; y < h - 2; y++) {
        const ny = (y / (h - 1)) * 2 - 1;
        // Portrait & wildlife eyes concentrate in upper-mid central zone [-0.75..+0.45]
        if (ny < -0.82 || ny > 0.55) continue;
        const row = y * w;
        for (let x = 2; x < w - 2; x++) {
            const nx = (x / (w - 1)) * 2 - 1;
            if (Math.abs(nx) > 0.72) continue;
            const idx = (row + x) * 4;
            const oR = origUnfilteredData[idx], oG = origUnfilteredData[idx + 1], oB = origUnfilteredData[idx + 2];
            const oLum = 0.299 * oR + 0.587 * oG + 0.114 * oB;
            // Measure local 5x5 dynamic range (eyes have extreme dark pupil + bright catchlight/sclera contrast!)
            let minL = 255, maxL = 0;
            for (let dy = -2; dy <= 2; dy += 2) {
                for (let dx = -2; dx <= 2; dx += 2) {
                    const ni = ((y + dy) * w + (x + dx)) * 4;
                    const nl = 0.299 * origUnfilteredData[ni] + 0.587 * origUnfilteredData[ni + 1] + 0.114 * origUnfilteredData[ni + 2];
                    if (nl < minL) minL = nl;
                    if (nl > maxL) maxL = nl;
                }
            }
            if ((maxL - minL) > 125 && (oLum < 45 || oLum > 205)) {
                // Blend 75% crisp unfiltered original pixel back to keep pupils & catchlights razor-sharp!
                data[idx] = Math.round(data[idx] * 0.25 + oR * 0.75);
                data[idx + 1] = Math.round(data[idx + 1] * 0.25 + oG * 0.75);
                data[idx + 2] = Math.round(data[idx + 2] * 0.25 + oB * 0.75);
            }
        }
    }
}

// ==========================================
// EXTERIOR FLOOD-FILL BACKGROUND VOID MASK (Prevents punching holes in subject pupils/stripes!)
// ==========================================
function rebuildBgExteriorVoidMask(w, h) {
    if (!colorDataBuffer || !w || !h) {
        bgExteriorVoidMask = null;
        return;
    }
    const N = w * h;
    const mask = new Uint8Array(N);
    const bgRgb = computeBorderBackgroundRGB(colorDataBuffer, w, h);
    const baseRgb = hexToRgb((filaments[0] || { color: '#111827' }).color);

    const isBorderBgLike = (pIdx) => {
        const i4 = pIdx * 4;
        const r = colorDataBuffer[i4], g = colorDataBuffer[i4 + 1], b = colorDataBuffer[i4 + 2];
        const dBg = (r - bgRgb[0]) * (r - bgRgb[0]) + (g - bgRgb[1]) * (g - bgRgb[1]) + (b - bgRgb[2]) * (b - bgRgb[2]);
        if (dBg < 2400) return true;
        const dBase = (r - baseRgb[0]) * (r - baseRgb[0]) + (g - baseRgb[1]) * (g - baseRgb[1]) + (b - baseRgb[2]) * (b - baseRgb[2]);
        if (dBase < 950) return true;
        return false;
    };

    const queue = new Int32Array(N);
    let qHead = 0, qTail = 0;
    const enqueue = (pIdx) => {
        if (mask[pIdx] === 1) return;
        if (!isBorderBgLike(pIdx)) return;
        mask[pIdx] = 1;
        queue[qTail++] = pIdx;
    };

    for (let x = 0; x < w; x++) {
        enqueue(x);
        enqueue((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
        enqueue(y * w);
        enqueue(y * w + (w - 1));
    }

    while (qHead < qTail) {
        const p = queue[qHead++];
        const x = p % w;
        const y = (p - x) / w;
        if (x > 0) enqueue(p - 1);
        if (x < w - 1) enqueue(p + 1);
        if (y > 0) enqueue(p - w);
        if (y < h - 1) enqueue(p + w);
    }

    bgExteriorVoidMask = mask;
}

// ==========================================
// MAIN IMAGE PROCESSING PIPELINE
// ==========================================

function processSourceImage(preserveUserEdits = true, forceFromSource = false) {
    // CRITICAL FIX: Never let photo sliders wipe an active CAD template / drawing canvas!
    if (isDrawingTemplateActive && !forceFromSource) {
        if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
        return;
    }
    if (!sourceImage) return;

    // 1. Preserve user painted/sculpted edits before regenerating base photo
    let savedUserLayer = null;
    if (preserveUserEdits && userEditMaskBuffer && colorDataBuffer && filamentSlotBuffer && bufferWidth > 0 && bufferHeight > 0) {
        let hasAnyUserEdits = false;
        for (let i = 0; i < userEditMaskBuffer.length; i++) {
            if (userEditMaskBuffer[i] === 1) { hasAnyUserEdits = true; break; }
        }
        if (hasAnyUserEdits) {
            savedUserLayer = {
                w: bufferWidth,
                h: bufferHeight,
                mask: new Uint8Array(userEditMaskBuffer),
                color: new Uint8ClampedArray(colorDataBuffer),
                slot: new Uint8Array(filamentSlotBuffer),
                zDelta: customZDeltaBuffer ? new Float32Array(customZDeltaBuffer) : null,
                cutout: cutoutMaskBuffer ? new Uint8Array(cutoutMaskBuffer) : null
            };
        }
    }

    // 2. Compute true aspect-ratio preserved target grid (FIXES PORTRAIT SQUASH!)
    const maxEngineRes = Math.max(160, Math.min(512, config.engineResolution || 360));
    const plaqueW = Math.max(20, config.width || 140);
    const plaqueH = Math.max(20, config.height || 140);
    const plaqueAspect = plaqueH / plaqueW; // H / W

    let targetCols, targetRows;
    if (plaqueW >= plaqueH) {
        targetCols = maxEngineRes;
        targetRows = Math.max(80, Math.min(maxEngineRes, Math.round(maxEngineRes * plaqueAspect)));
    } else {
        targetRows = maxEngineRes;
        targetCols = Math.max(80, Math.min(maxEngineRes, Math.round(maxEngineRes / plaqueAspect)));
    }

    processedCanvas.width = targetCols;
    processedCanvas.height = targetRows;
    const ctx = processedCanvas.getContext('2d', { willReadFrequently: true });

    const isRot90 = ((config.rotation || 0) % 180 !== 0);
    // Use capped sourceCanvas (max 1024px) & cache oriented canvas -> eliminates 48MB/tick iOS Safari OOM!
    const baseSrc = (sourceCanvas && sourceCanvas.width > 0 && sourceCanvas.height > 0) ? sourceCanvas : sourceImage;
    const imgNatW = baseSrc.naturalWidth || baseSrc.width || 1;
    const imgNatH = baseSrc.naturalHeight || baseSrc.height || 1;
    const srcW = isRot90 ? imgNatH : imgNatW;
    const srcH = isRot90 ? imgNatW : imgNatH;

    // 3. Cached oriented offscreen canvas (rebuilt ONLY when image/rotation/flip actually change!)
    if (!_cachedOriented.canvas || _cachedOriented.img !== sourceImage
        || _cachedOriented.rot !== (config.rotation || 0)
        || _cachedOriented.flipX !== !!config.flipX
        || _cachedOriented.flipY !== !!config.flipY
        || _cachedOriented.canvas.width !== srcW || _cachedOriented.canvas.height !== srcH) {
        if (!_cachedOriented.canvas) _cachedOriented.canvas = document.createElement('canvas');
        const oc = _cachedOriented.canvas;
        oc.width = srcW;
        oc.height = srcH;
        const octx = oc.getContext('2d');
        octx.clearRect(0, 0, srcW, srcH);
        octx.save();
        octx.translate(srcW / 2, srcH / 2);
        if (config.flipX || config.flipY) octx.scale(config.flipX ? -1 : 1, config.flipY ? -1 : 1);
        if (config.rotation) octx.rotate((config.rotation * Math.PI) / 180);
        octx.drawImage(baseSrc, -imgNatW / 2, -imgNatH / 2, imgNatW, imgNatH);
        octx.restore();
        _cachedOriented.img = sourceImage;
        _cachedOriented.rot = config.rotation || 0;
        _cachedOriented.flipX = !!config.flipX;
        _cachedOriented.flipY = !!config.flipY;
    }
    const orientedCanvas = _cachedOriented.canvas;

    // 4-5. Cached post-crop & post-filter RGB base buffer!
    // Dragging Brightness, Contrast, Gamma, Shadow Lift, Highlight Cap, Vibrance, Subject Pop or Invert
    // skips Bilateral / CLAHE / Despeckle / Preserve-Eyes completely (< 6ms slider response!)
    const filterCacheKey = [
        _uploadRequestSeq,
        sourceImage.src ? sourceImage.src.length : 0,
        config.rotation || 0,
        config.flipX ? 1 : 0,
        config.flipY ? 1 : 0,
        config.aspectPreset || 'auto',
        (config.cropZoom || 1).toFixed(3),
        (config.cropPanX || 0).toFixed(3),
        (config.cropPanY || 0).toFixed(3),
        config.polaroidCaption || '',
        targetCols,
        targetRows,
        config.claheStrength || 0,
        config.smoothing || 0,
        config.bilateralEdgeLock ? 1 : 0,
        config.boostFineLines ? 1 : 0,
        config.despeckleRadius || 0,
        config.preserveEyes ? 1 : 0
    ].join('|');

    let imgData, data;
    if (!forceFromSource && _filteredBaseCache.key === filterCacheKey && _filteredBaseCache.data && _filteredBaseCache.w === targetCols && _filteredBaseCache.h === targetRows) {
        imgData = ctx.createImageData(targetCols, targetRows);
        imgData.data.set(_filteredBaseCache.data);
        data = imgData.data;
    } else {
        // 4. Smart Crop & Framing (cover-fit + zoom + pan; Polaroid reserves bottom white caption strip)
        const isPolaroid = config.aspectPreset === 'polaroid';
        const photoAreaX = isPolaroid ? Math.round(targetCols * 0.06) : 0;
        const photoAreaY = isPolaroid ? Math.round(targetRows * 0.05) : 0;
        const photoAreaW = isPolaroid ? (targetCols - photoAreaX * 2) : targetCols;
        const photoAreaH = isPolaroid ? Math.round(targetRows * 0.74) : targetRows;

        if (isPolaroid) {
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(0, 0, targetCols, targetRows);
        } else {
            ctx.clearRect(0, 0, targetCols, targetRows);
        }

        const dstRatio = photoAreaW / Math.max(1, photoAreaH);
        const srcRatio = srcW / Math.max(1, srcH);
        const zoom = Math.max(1.0, Math.min(3.0, config.cropZoom || 1.0));
        let cropW = srcW, cropH = srcH;
        if (srcRatio > dstRatio) {
            cropW = srcH * dstRatio;
        } else {
            cropH = srcW / dstRatio;
        }
        cropW /= zoom;
        cropH /= zoom;

        const maxPanX = Math.max(0, (srcW - cropW) * 0.5);
        const maxPanY = Math.max(0, (srcH - cropH) * 0.5);
        const sx = (srcW - cropW) * 0.5 + (config.cropPanX || 0) * maxPanX;
        const sy = (srcH - cropH) * 0.5 + (config.cropPanY || 0) * maxPanY;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(orientedCanvas, sx, sy, cropW, cropH, photoAreaX, photoAreaY, photoAreaW, photoAreaH);

        // Optional Polaroid caption text at bottom
        if (isPolaroid && config.polaroidCaption && config.polaroidCaption.trim()) {
            ctx.save();
            ctx.fillStyle = '#111827';
            const fontPx = Math.max(12, Math.round(targetRows * 0.075));
            ctx.font = `700 ${fontPx}px "Outfit", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(config.polaroidCaption.trim().slice(0, 28), targetCols * 0.5, targetRows * 0.895, targetCols * 0.86);
            ctx.restore();
        }

        // 5. Read pixels & apply EDGE-PRESERVING FILTERS + OPTIONAL CLAHE & REAL PRESERVE EYES
        imgData = ctx.getImageData(0, 0, targetCols, targetRows);
        data = imgData.data;
        const origForEyes = config.preserveEyes ? new Uint8ClampedArray(data) : null;

        if (config.claheStrength && config.claheStrength > 0) {
            applyClaheLuminanceRGB(data, targetCols, targetRows, 2.4, Math.min(1, config.claheStrength / 100));
        }

        if (config.bilateralEdgeLock && config.smoothing > 0) {
            const bRad = config.smoothing >= 4 ? 2 : 1;
            const bSigma = 22 + config.smoothing * 7;
            applyBilateralFilterRGB(data, targetCols, targetRows, bRad, bSigma);
        } else if (config.smoothing > 0) {
            // Safe offscreen Gaussian blur (handles smoothing = 1 too + frees backing store!)
            const tmpBlur = document.createElement('canvas');
            tmpBlur.width = targetCols;
            tmpBlur.height = targetRows;
            const tbCtx = tmpBlur.getContext('2d');
            tbCtx.putImageData(imgData, 0, 0);
            ctx.save();
            ctx.filter = `blur(${(config.smoothing * 0.38).toFixed(2)}px)`;
            ctx.drawImage(tmpBlur, 0, 0);
            ctx.restore();
            tmpBlur.width = 0; tmpBlur.height = 0;
            imgData = ctx.getImageData(0, 0, targetCols, targetRows);
            data = imgData.data;
        }

        if (config.boostFineLines) {
            applyFineLineBoosterRGB(data, targetCols, targetRows);
        }
        if (config.despeckleRadius > 0) {
            applyDespeckleFilterRGB(data, targetCols, targetRows, config.despeckleRadius);
        }
        if (config.preserveEyes && origForEyes) {
            applyPreserveEyesProtection(data, origForEyes, targetCols, targetRows);
        }

        _filteredBaseCache = {
            key: filterCacheKey,
            data: new Uint8ClampedArray(data),
            w: targetCols,
            h: targetRows
        };
    }

    bufferWidth = targetCols;
    bufferHeight = targetRows;
    heightDataBuffer = new Float32Array(targetCols * targetRows);
    colorDataBuffer = new Uint8ClampedArray(targetCols * targetRows * 4);
    filamentSlotBuffer = new Uint8Array(targetCols * targetRows);
    filamentSlotBuffer.fill(255);
    customZDeltaBuffer = new Float32Array(targetCols * targetRows);
    cutoutMaskBuffer = new Uint8Array(targetCols * targetRows);
    userEditMaskBuffer = new Uint8Array(targetCols * targetRows);

    // Invalidate stale transient backups cleanly
    preLiveToolBackup = null;
    editorTextState.hasLivePreview = false;
    editorStampState.hasLivePreview = false;
    editorPatternState.hasLivePreview = false;

    const brightOff = config.brightness * 2.55;
    const contrastF = (259 * (config.contrast + 255)) / (255 * (259 - config.contrast));
    const gammaVal = Math.max(0.35, Math.min(2.5, config.gamma || 1.0));
    const invGamma = 1.0 / gammaVal;
    const minNorm = Math.max(0, Math.min(0.45, (config.shadowLift || 0) / 100));
    const maxNorm = Math.max(minNorm + 0.12, Math.min(1.0, (config.highlightCeiling !== undefined ? config.highlightCeiling : 100) / 100));
    const vibranceF = (config.vibrance || 0) / 100;
    const popFactor = (config.subjectPop || 0) / 100;

    for (let y = 0; y < targetRows; y++) {
        const ny = (y / Math.max(1, targetRows - 1)) * 2 - 1;
        for (let x = 0; x < targetCols; x++) {
            const pIdx = y * targetCols + x;
            const i = pIdx * 4;
            let r = data[i], g = data[i + 1], b = data[i + 2];

            if (Math.abs(popFactor) > 0.01) {
                const nx = (x / Math.max(1, targetCols - 1)) * 2 - 1;
                const centerWeight = Math.max(0, 1.0 - (nx * nx + ny * ny) * 0.65);
                const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
                const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
                const fgWeight = Math.min(1, centerWeight * 0.72 + sat * 0.35);
                const boost = 1.0 + popFactor * (fgWeight - 0.38) * 0.48;
                r = Math.max(0, Math.min(255, r * boost));
                g = Math.max(0, Math.min(255, g * boost));
                b = Math.max(0, Math.min(255, b * boost));
            }

            r = Math.max(0, Math.min(255, contrastF * (r - 128) + 128 + brightOff));
            g = Math.max(0, Math.min(255, contrastF * (g - 128) + 128 + brightOff));
            b = Math.max(0, Math.min(255, contrastF * (b - 128) + 128 + brightOff));

            if (Math.abs(vibranceF) > 0.01) {
                const maxC = Math.max(r, g, b);
                const avgC = (r + g + b) / 3.0;
                const sat = maxC > 0 ? (maxC - Math.min(r, g, b)) / maxC : 0;
                const amt = vibranceF * (1.0 - sat * 0.55) * 1.15;
                r = Math.max(0, Math.min(255, avgC + (r - avgC) * (1 + amt)));
                g = Math.max(0, Math.min(255, avgC + (g - avgC) * (1 + amt)));
                b = Math.max(0, Math.min(255, avgC + (b - avgC) * (1 + amt)));
            }

            if (config.invert) {
                r = 255 - r; g = 255 - g; b = 255 - b;
            }
            const origLum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0;
            let lum = origLum;
            if (Math.abs(gammaVal - 1.0) > 0.01) {
                lum = Math.pow(Math.max(0, Math.min(1, lum)), invGamma);
            }
            if (minNorm > 0.001 || maxNorm < 0.999) {
                const clamped = Math.max(0, Math.min(1, lum));
                const soft = clamped * clamped * (3 - 2 * clamped);
                const curved = clamped * 0.65 + soft * 0.35;
                lum = minNorm + curved * (maxNorm - minNorm);
            }
            lum = Math.max(0, Math.min(1, lum));

            // Apply tone curve consistently to RGB colorDataBuffer too (fixes Gamma/ShadowLift desync in Chromatic & Worker!)
            if (Math.abs(lum - origLum) > 0.003) {
                if (origLum > 0.015) {
                    const scale = Math.max(0.1, Math.min(3.5, lum / origLum));
                    r = Math.max(0, Math.min(255, r * scale));
                    g = Math.max(0, Math.min(255, g * scale));
                    b = Math.max(0, Math.min(255, b * scale));
                } else {
                    const lift = lum * 255;
                    r = Math.max(0, Math.min(255, lift));
                    g = Math.max(0, Math.min(255, lift));
                    b = Math.max(0, Math.min(255, lift));
                }
            }

            heightDataBuffer[pIdx] = lum;
            colorDataBuffer[i] = Math.round(r);
            colorDataBuffer[i + 1] = Math.round(g);
            colorDataBuffer[i + 2] = Math.round(b);
            colorDataBuffer[i + 3] = 255;

            data[i] = colorDataBuffer[i];
            data[i + 1] = colorDataBuffer[i + 1];
            data[i + 2] = colorDataBuffer[i + 2];
            data[i + 3] = 255;
        }
    }

    ctx.putImageData(imgData, 0, 0);

    // 6. Re-apply preserved user edits (nearest-neighbor resample on resolution change)
    if (savedUserLayer) {
        const sw = savedUserLayer.w, sh = savedUserLayer.h;
        for (let y = 0; y < targetRows; y++) {
            const sy2 = Math.min(sh - 1, Math.floor((y / targetRows) * sh));
            for (let x = 0; x < targetCols; x++) {
                const sx2 = Math.min(sw - 1, Math.floor((x / targetCols) * sw));
                const srcP = sy2 * sw + sx2;
                if (savedUserLayer.mask[srcP] === 1) {
                    const dstP = y * targetCols + x;
                    userEditMaskBuffer[dstP] = 1;
                    const s4 = srcP * 4, d4 = dstP * 4;
                    colorDataBuffer[d4] = savedUserLayer.color[s4];
                    colorDataBuffer[d4 + 1] = savedUserLayer.color[s4 + 1];
                    colorDataBuffer[d4 + 2] = savedUserLayer.color[s4 + 2];
                    colorDataBuffer[d4 + 3] = 255;
                    heightDataBuffer[dstP] = (0.299 * colorDataBuffer[d4] + 0.587 * colorDataBuffer[d4 + 1] + 0.114 * colorDataBuffer[d4 + 2]) / 255.0;
                    filamentSlotBuffer[dstP] = savedUserLayer.slot[srcP];
                    if (savedUserLayer.zDelta) customZDeltaBuffer[dstP] = savedUserLayer.zDelta[srcP];
                    if (savedUserLayer.cutout) cutoutMaskBuffer[dstP] = savedUserLayer.cutout[srcP];
                }
            }
        }
        if (typeof syncProcessedCanvasFromBuffer === 'function') syncProcessedCanvasFromBuffer();
    }

    // 7. Re-apply non-destructive overlays (QR, Soundwave) cleanly on top
    if (activeQRStamp && typeof applyActiveQRStampToBuffers === 'function') {
        applyActiveQRStampToBuffers();
    }
    if (activeSoundwave && typeof applyActiveSoundwaveToBuffers === 'function') {
        applyActiveSoundwaveToBuffers();
    }

    // 8. Only build exterior-connected BG void mask when removeCanvasBg is actually enabled!
    if (config.removeCanvasBg && !isDrawingTemplateActive) {
        rebuildBgExteriorVoidMask(targetCols, targetRows);
    } else {
        bgExteriorVoidMask = null;
    }
    if (config.smartCutoutActive && !isDrawingTemplateActive) {
        computeSmartAISubjectMask(targetCols, targetRows);
    } else {
        smartCutoutMask = null;
    }
    if (config.dualRevealEnabled && nightRevealImage) {
        rebuildNightRevealBuffer(targetCols, targetRows);
    }

    lastProcessedMeta = {
        w: targetCols,
        h: targetRows,
        rot: config.rotation || 0,
        flipX: config.flipX,
        flipY: config.flipY
    };

    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') {
        render2DEditorPreview();
    }
}

// ==========================================
// IMAGE PARAMS & TRANSFORMS (rAF-THROTTLED — ZERO SLIDER LAG!)
// ==========================================

function updateImageParams() {
    const bEl = document.getElementById('slider-brightness');
    const cEl = document.getElementById('slider-contrast');
    const sEl = document.getElementById('slider-smoothing');
    const dEl = document.getElementById('slider-dithering');
    const prevBright = config.brightness, prevCont = config.contrast, prevSmooth = config.smoothing;

    if (bEl) config.brightness = parseInt(bEl.value, 10);
    if (cEl) config.contrast = parseInt(cEl.value, 10);
    if (sEl) config.smoothing = parseInt(sEl.value, 10);
    if (dEl) config.opticalDithering = parseInt(dEl.value, 10);

    const vb = document.getElementById('val-brightness');
    const vc = document.getElementById('val-contrast');
    const vs = document.getElementById('val-smoothing');
    const vd = document.getElementById('val-dithering');
    if (vb) vb.innerText = (config.brightness > 0 ? '+' : '') + config.brightness;
    if (vc) vc.innerText = (config.contrast > 0 ? '+' : '') + config.contrast;
    if (vs) vs.innerText = config.smoothing;
    if (vd) vd.innerText = config.opticalDithering + '%';

    const needsImageReprocess = (config.brightness !== prevBright || config.contrast !== prevCont || config.smoothing !== prevSmooth);
    if (_imgPipelineRafId) cancelAnimationFrame(_imgPipelineRafId);
    _imgPipelineRafId = requestAnimationFrame(() => {
        _imgPipelineRafId = 0;
        if (needsImageReprocess) processSourceImage(true, false);
        else if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
        requestMeshUpdate();
    });
}

function rotateImage() {
    if (isDrawingTemplateActive) {
        showToast(currentLang === 'fr' ? 'Rotation photo désactivée en mode Dessin CAD.' : 'Photo rotation is disabled in Draw CAD mode.');
        return;
    }
    if (typeof pushHistoryState === 'function') pushHistoryState();
    config.rotation = ((config.rotation || 0) + 90) % 360;
    if (config.aspectPreset === 'auto') {
        const tmp = config.width;
        config.width = config.height;
        config.height = tmp;
        const inW = document.getElementById('input-width');
        const inH = document.getElementById('input-height');
        if (inW) inW.value = config.width;
        if (inH) inH.value = config.height;
    }
    processSourceImage(false, true);
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
    if (typeof renderSplitCompareSource === 'function' && isSplitCompareMode) renderSplitCompareSource();
    showToast(`${translations[currentLang]?.toastRotated || 'Rotated'}: ${config.rotation}°`);
}

function toggleFlipX() {
    if (isDrawingTemplateActive) return;
    if (typeof pushHistoryState === 'function') pushHistoryState();
    config.flipX = !config.flipX;
    processSourceImage(false, true);
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
    if (typeof renderSplitCompareSource === 'function' && isSplitCompareMode) renderSplitCompareSource();
}

function toggleFlipY() {
    if (isDrawingTemplateActive) return;
    if (typeof pushHistoryState === 'function') pushHistoryState();
    config.flipY = !config.flipY;
    processSourceImage(false, true);
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
    if (typeof renderSplitCompareSource === 'function' && isSplitCompareMode) renderSplitCompareSource();
}

function resetOrientation() {
    if (isDrawingTemplateActive) return;
    if (typeof pushHistoryState === 'function') pushHistoryState();
    const wasRot90 = ((config.rotation || 0) % 180 !== 0);
    config.rotation = 0;
    config.flipX = false;
    config.flipY = false;
    config.cropZoom = 1.0;
    config.cropPanX = 0.0;
    config.cropPanY = 0.0;
    if (wasRot90 && config.aspectPreset === 'auto') {
        const tmp = config.width;
        config.width = config.height;
        config.height = tmp;
        const inW = document.getElementById('input-width');
        const inH = document.getElementById('input-height');
        if (inW) inW.value = config.width;
        if (inH) inH.value = config.height;
    }
    syncCropSlidersUI();
    processSourceImage(false, true);
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
    if (typeof renderSplitCompareSource === 'function' && isSplitCompareMode) renderSplitCompareSource();
}

function updateBgSculptMode() {
    const bgEl = document.getElementById('select-bg-mode');
    if (bgEl) config.bgMode = bgEl.value;
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
}

function toggleInvertColors() {
    if (isDrawingTemplateActive) return;
    config.invert = !config.invert;
    const btn = document.getElementById('btn-invert');
    if (btn) btn.classList.toggle('active', config.invert);
    processSourceImage(true, false);
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
}

function updateTopographyOptions() {
    const topoEl = document.getElementById('select-topography');
    const shapeEl = document.getElementById('select-outline-shape');
    const bgEl = document.getElementById('select-bg-mode');
    const ledChEl = document.getElementById('chk-curved-led-channel');
    if (topoEl) config.topography = topoEl.value;
    if (shapeEl) config.outlineShape = shapeEl.value;
    if (bgEl) config.bgMode = bgEl.value;
    if (ledChEl) config.curvedLedChannel = !!ledChEl.checked;
    const ledWrap = document.getElementById('curved-led-channel-wrap');
    if (ledWrap) ledWrap.style.display = (config.topography && config.topography !== 'flat') ? 'block' : 'none';

    // Reposition backlight dynamically if Lightbox mode is active
    if (typeof applyLightboxKelvinToScene === 'function' && isLightbox) {
        applyLightboxKelvinToScene();
    }
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
    if (typeof updateHUD === 'function') updateHUD();
    if (typeof updateSlicerTable === 'function') updateSlicerTable();
}

function toggleRemoveCanvasBg(forceVal) {
    if (typeof forceVal === 'boolean') {
        config.removeCanvasBg = forceVal;
    } else {
        config.removeCanvasBg = !config.removeCanvasBg;
    }
    if (config.removeCanvasBg && !isDrawingTemplateActive) {
        rebuildBgExteriorVoidMask(bufferWidth, bufferHeight);
    }
    syncRemoveCanvasUI();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
    showToast(config.removeCanvasBg ? (translations[currentLang]?.toastCanvasRemoved || 'Background Removed (Model Only)') : (translations[currentLang]?.toastCanvasRestored || 'Canvas Background Restored'));
}

function syncRemoveCanvasUI() {
    const on = !!config.removeCanvasBg;
    const ids = [
        'btn-top-remove-canvas',
        'btn-hud-remove-canvas',
        'btn-toolbar-remove-canvas',
        'btn-sec1-remove-canvas',
        'btn-subbar-remove-canvas'
    ];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('active', on);
    });
    const chk = document.getElementById('chk-remove-canvas-sec6');
    if (chk) chk.checked = on;
}

// ==========================================
// 3D GEOMETRY SHAPING, DIE-CUT VOIDS, TOPOGRAPHY & SOUNDWAVE SAMPLER
// ==========================================

function isOutsideOutlineShape(nx, ny, shape, aspectRatio = null) {
    if (!shape || shape === 'rect') return false;
    // Aspect-ratio correction so circle/heart/star/hex stay geometrically true on non-square plaques!
    const ar = aspectRatio !== null ? aspectRatio : ((config.width || 140) / Math.max(1, config.height || 140));
    let ax = nx, ay = ny;
    if (ar > 1.001) {
        ax = nx * ar;
    } else if (ar < 0.999) {
        ay = ny / ar;
    }

    if (shape === 'circle') {
        return (ax * ax + ay * ay) > 0.99;
    }
    if (shape === 'oval') {
        return (nx * nx + ny * ny) > 0.98;
    }
    if (shape === 'hexagon') {
        const absX = Math.abs(ax);
        const absY = Math.abs(ay);
        return (absY > 0.92) || (0.866025 * absX + 0.5 * absY > 0.92);
    }
    if (shape === 'heart') {
        const hx = ax * 1.18;
        const hy = ay * 1.18 + 0.14;
        const a = hx * hx + hy * hy - 1.0;
        return (a * a * a - hx * hx * hy * hy * hy) > 0.0;
    }
    if (shape === 'shield') {
        if (ay > 0.94 || ay < -0.96 || Math.abs(ax) > 0.88) return true;
        if (ay < 0.0) {
            const t = (-ay) / 0.96;
            const maxX = 0.88 * Math.pow(Math.max(0, 1.0 - t * t), 0.72);
            return Math.abs(ax) > maxX;
        }
        return false;
    }
    if (shape === 'star') {
        // Crisp 5-pointed geometric star (replaces old 8-petal flower!)
        const r = Math.hypot(ax, ay);
        if (r > 0.98) return true;
        if (r < 0.36) return false;
        const theta = Math.atan2(ay, ax) - Math.PI / 2;
        const sector = (2 * Math.PI) / 5;
        let a = ((theta % sector) + sector) % sector;
        if (a > sector * 0.5) a = sector - a;
        const outerR = 0.96;
        const innerR = 0.41;
        // Exact straight-edge polar equation between (outerR, 0) and (innerR, pi/5)
        const halfSec = sector * 0.5;
        const x1 = outerR, y1 = 0;
        const x2 = innerR * Math.cos(halfSec), y2 = innerR * Math.sin(halfSec);
        const denom = (y2 - y1) * Math.cos(a) - (x2 - x1) * Math.sin(a);
        const edgeR = Math.abs(denom) > 1e-6 ? ((x1 * y2 - y1 * x2) / (-denom)) : outerR;
        return r > Math.abs(edgeR);
    }
    if (shape === 'arch') {
        if (Math.abs(nx) > 0.96 || ny < -0.96) return true;
        if (ny > 0.0) {
            return (nx * nx + ny * ny) > (0.96 * 0.96);
        }
        return false;
    }
    return false;
}

// Canonical per-pixel cutout test: (colIdx, rowIdx, w, h, bgRgb, baseRgbCache)
// Protects active QR/Soundwave areas BEFORE drilled cutouts and Smart AI Cutout!
function isPixelCutoutVoid(colIdx, rowIdx, w, h, bgRgb, baseRgbCache = null) {
    const pIdx = rowIdx * w + colIdx;
    const u = colIdx / Math.max(1, w - 1);
    const v = rowIdx / Math.max(1, h - 1);
    const nx = u * 2.0 - 1.0;
    const ny = 1.0 - v * 2.0;

    if (isOutsideOutlineShape(nx, ny, config.outlineShape)) return true;

    const inQR = activeQRStamp && u >= activeQRStamp.u0 && u <= activeQRStamp.u1 && v >= activeQRStamp.v0 && v <= activeQRStamp.v1;
    const inWave = activeSoundwave && u >= activeSoundwave.u0 && u <= activeSoundwave.u1 && v >= activeSoundwave.v0 && v <= activeSoundwave.v1;
    if (inQR || inWave) return false;

    if (cutoutMaskBuffer && cutoutMaskBuffer[pIdx] === 1) return true;

    // Smart AI Subject Cutout (Die-Cut Silhouette mode — works even on textured/multi-color backgrounds!)
    if (config.smartCutoutActive && config.smartCutoutMode !== 'flatten' && smartCutoutMask && smartCutoutMask.length > pIdx) {
        if (smartCutoutMask[pIdx] === 1) return true;
    }

    if (!config.removeCanvasBg) return false;

    if (filamentSlotBuffer && filamentSlotBuffer[pIdx] === 0) {
        return true;
    }

    // In Draw / CAD Template mode, explicit Slot 0 + dark base marks background void
    if (isDrawingTemplateActive || studioMode === 'draw') {
        if (!colorDataBuffer) return false;
        const i4 = pIdx * 4;
        const r = colorDataBuffer[i4], g = colorDataBuffer[i4 + 1], b = colorDataBuffer[i4 + 2];
        const bRgb = baseRgbCache || hexToRgb((filaments[0] || { color: '#111827' }).color);
        const dBase = (r - bRgb[0]) * (r - bRgb[0]) + (g - bRgb[1]) * (g - bRgb[1]) + (b - bRgb[2]) * (b - bRgb[2]);
        return dBase < 900;
    }

    // In Photo Mode, ONLY cut out exterior-connected background pixels (protects interior eyes/stripes!)
    if (bgExteriorVoidMask && bgExteriorVoidMask.length > pIdx) {
        return bgExteriorVoidMask[pIdx] === 1;
    }

    if (!colorDataBuffer) return false;
    const i4 = pIdx * 4;
    const r = colorDataBuffer[i4], g = colorDataBuffer[i4 + 1], b = colorDataBuffer[i4 + 2];
    const bRgb = baseRgbCache || hexToRgb((filaments[0] || { color: '#111827' }).color);
    const dBase = (r - bRgb[0]) * (r - bRgb[0]) + (g - bRgb[1]) * (g - bRgb[1]) + (b - bRgb[2]) * (b - bRgb[2]);
    if (dBase < 900) return true;
    if (bgRgb) {
        const dBg = (r - bgRgb[0]) * (r - bgRgb[0]) + (g - bgRgb[1]) * (g - bgRgb[1]) + (b - bgRgb[2]) * (b - bgRgb[2]);
        if (dBg < 2200) return true;
    }
    return false;
}

// Single Source of Truth right-handed curved topography transform (det = +1, unmirrored!)
function applyTopographyVertex(x, y, z, w, h, topo, zUpExport = false) {
    return OpticalCore.applyTopographyVertex(x, y, z, w, h, topo, zUpExport);
}

function computeBorderBackgroundRGB(cBuf, w, h) {
    if (!cBuf || w < 2 || h < 2) return [0, 0, 0];
    let rSum = 0, gSum = 0, bSum = 0, cnt = 0;
    const stepX = Math.max(1, Math.floor(w / 24));
    const stepY = Math.max(1, Math.floor(h / 24));
    for (let x = 0; x < w; x += stepX) {
        let i = x * 4; rSum += cBuf[i]; gSum += cBuf[i + 1]; bSum += cBuf[i + 2]; cnt++;
        i = ((h - 1) * w + x) * 4; rSum += cBuf[i]; gSum += cBuf[i + 1]; bSum += cBuf[i + 2]; cnt++;
    }
    for (let y = 0; y < h; y += stepY) {
        let i = (y * w) * 4; rSum += cBuf[i]; gSum += cBuf[i + 1]; bSum += cBuf[i + 2]; cnt++;
        i = (y * w + (w - 1)) * 4; rSum += cBuf[i]; gSum += cBuf[i + 1]; bSum += cBuf[i + 2]; cnt++;
    }
    return cnt > 0 ? [rSum / cnt, gSum / cnt, bSum / cnt] : [0, 0, 0];
}

// Smooth soft-knee 2.5D sculptural dome (no 38% highlight plateau clipping!)
function computeSculpturalBasReliefZ(lum, nx, ny, r, g, b, bgRgb, domePct) {
    const domeStrength = Math.max(0, Math.min(1, (domePct || 0) / 100));
    if (domeStrength <= 0.005) return lum;

    const rSq = nx * nx + ny * ny;
    const centerCushion = Math.max(0, Math.cos(Math.min(1.0, Math.sqrt(rSq * 0.92)) * (Math.PI * 0.5)));
    const distBg = bgRgb ? Math.min(1.0, Math.sqrt(colorDistSq(r, g, b, bgRgb[0], bgRgb[1], bgRgb[2])) / 340.0) : 0.65;
    const fgMask = Math.min(1.0, Math.pow(distBg, 0.72) * 0.70 + centerCushion * 0.45);
    const domeCurve = Math.pow(centerCushion, 0.85) * fgMask;

    // Soft-knee blend keeps top highlights smoothly differentiated instead of flat-clipping
    const boosted = lum * (1.0 - 0.28 * domeStrength) + domeCurve * 0.36 * domeStrength;
    return Math.max(0, Math.min(1.0, boosted / (0.85 + 0.15 * boosted)));
}

// Samples Active 3D Soundwave (supports BOTH discrete rounded bars AND continuous Heartbeat ECG trace!)
function sampleActiveSoundwave(u, v) {
    if (!activeSoundwave || !activeSoundwave.bars || activeSoundwave.bars.length === 0) return null;
    const { u0, u1, v0, v1, bars, style, preset } = activeSoundwave;
    if (u < u0 || u > u1 || v < v0 || v > v1) return null;

    const lu = (u - u0) / Math.max(1e-5, u1 - u0);
    const lv = (v - v0) / Math.max(1e-5, v1 - v0);

    // Rounded pill border mask
    const dx = Math.abs(lu - 0.5) * 2;
    const dy = Math.abs(lv - 0.5) * 2;
    if (dx > 0.96 && dy > 0.75) {
        const cx = (dx - 0.96) / 0.04;
        const cy = (dy - 0.75) / 0.25;
        if (cx * cx + cy * cy > 1.0) return null;
    }

    const innerU = (lu - 0.04) / 0.92;
    if (innerU < 0 || innerU > 1) return false;
    const centerDist = Math.abs(lv - 0.5) * 2;

    if (style === 'heartbeat' || preset === 'heartbeat') {
        // Exact point-to-segment distance along the piecewise linear ECG waveform (crisp diagonal QRS lines, ZERO blocky pillars!)
        const idxF = innerU * (bars.length - 1);
        const i0 = Math.floor(idxF);
        const i1 = Math.min(bars.length - 1, i0 + 1);
        const t = idxF - i0;
        const v0 = 0.56 - (bars[i0] - 0.16) * 0.58;
        const v1 = 0.56 - (bars[i1] - 0.16) * 0.58;
        // Distance from (t, lv) to segment (0, v0)->(1, v1) scaled to uniform aspect ratio
        const du = 1.0 / Math.max(1, bars.length - 1);
        const segDx = du * 3.8; // compensate pill width:height (~3.8:1)
        const segDy = v1 - v0;
        const px = t * segDx;
        const py = lv - v0;
        const lenSq = segDx * segDx + segDy * segDy;
        const proj = lenSq > 1e-8 ? Math.max(0, Math.min(1, (px * segDx + py * segDy) / lenSq)) : 0;
        const dist = Math.hypot(px - proj * segDx, py - proj * segDy);
        return dist <= 0.068;
    }

    const barCount = bars.length;
    const barF = innerU * barCount;
    const barIdx = Math.min(barCount - 1, Math.floor(barF));
    const localBarPos = barF - barIdx;
    if (localBarPos < 0.17 || localBarPos > 0.83) return false;
    const amp = Math.max(0.12, Math.min(0.90, bars[barIdx]));
    return centerDist <= amp;
}

// ==========================================
// BUILT-IN PROCEDURAL SAMPLES (SCALED CLEANLY)
// ==========================================

function drawSampleGraphic(ctxOrCanvas, wOrType, h, type) {
    let ctx = ctxOrCanvas, w = wOrType, hh = h, t = type;
    if (ctxOrCanvas && typeof ctxOrCanvas.getContext === 'function') {
        ctx = ctxOrCanvas.getContext('2d');
        w = ctxOrCanvas.width;
        hh = ctxOrCanvas.height;
        t = wOrType;
    }
    if (!ctx || !w || !hh) return;
    h = hh;
    type = t;
    ctx.clearRect(0, 0, w, h);
    const scale = Math.min(w, h) / 340.0;

    if (type === 'tiger') {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#042f2e');
        bgGrad.addColorStop(0.5, '#064e3b');
        bgGrad.addColorStop(1, '#022c22');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.fillStyle = '#065f46';
        for (let i = 0; i < 6; i++) {
            ctx.beginPath();
            ctx.ellipse((w * 0.1) + i * (w * 0.16), h * 0.15, w * 0.12, h * 0.06, (i % 2 ? 0.5 : -0.5), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        const drawTigerFigure = (cx, cy, s) => {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(s * scale, s * scale);
            ctx.fillStyle = '#f97316';
            ctx.beginPath(); ctx.ellipse(0, 22, 34, 56, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fed7aa';
            ctx.beginPath(); ctx.ellipse(0, 26, 20, 40, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ea580c';
            ctx.beginPath(); ctx.arc(0, -36, 30, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(-22, -56, 10, 0, Math.PI * 2); ctx.arc(22, -56, 10, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.ellipse(-12, -30, 12, 8, 0.2, 0, Math.PI * 2); ctx.ellipse(12, -30, 12, 8, -0.2, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#0a0a0c';
            ctx.lineWidth = 4.5;
            ctx.lineCap = 'round';
            const stripes = [[-22, 0, -6, 6], [22, 0, 6, 6], [-24, 18, -7, 22], [24, 18, 7, 22], [-20, 36, -6, 40], [20, 36, 6, 40], [-14, -52, -5, -45], [14, -52, 5, -45], [0, -60, 0, -48]];
            stripes.forEach(st => { ctx.beginPath(); ctx.moveTo(st[0], st[1]); ctx.lineTo(st[2], st[3]); ctx.stroke(); });
            ctx.fillStyle = '#facc15';
            ctx.beginPath(); ctx.arc(-10, -41, 4.5, 0, Math.PI * 2); ctx.arc(10, -41, 4.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#050507';
            ctx.beginPath(); ctx.arc(-10, -41, 2.2, 0, Math.PI * 2); ctx.arc(10, -41, 2.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath(); ctx.moveTo(-6, -32); ctx.lineTo(6, -32); ctx.lineTo(0, -25); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.0;
            [-1, 1].forEach(dir => {
                ctx.beginPath(); ctx.moveTo(dir * 14, -30); ctx.lineTo(dir * 34, -34); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(dir * 14, -27); ctx.lineTo(dir * 34, -26); ctx.stroke();
            });
            ctx.restore();
        };

        drawTigerFigure(w * 0.5, h * 0.48, 1.35);
        drawTigerFigure(w * 0.25, h * 0.72, 0.72);
        drawTigerFigure(w * 0.75, h * 0.72, 0.72);
    } else if (type === 'cyberpunk') {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#090517');
        grad.addColorStop(0.55, '#4c1d95');
        grad.addColorStop(0.85, '#ec4899');
        grad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        const sunGrad = ctx.createLinearGradient(0, h * 0.16, 0, h * 0.62);
        sunGrad.addColorStop(0, '#fef08a');
        sunGrad.addColorStop(0.5, '#f97316');
        sunGrad.addColorStop(1, '#ec4899');
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.42, w * 0.28, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1e1b4b';
        for (let i = 0; i < 6; i++) {
            const sy = h * 0.44 + i * (h * 0.042);
            ctx.fillRect(w * 0.18, sy, w * 0.64, h * (0.012 + i * 0.003));
        }

        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(0, h * 0.62);
        ctx.lineTo(w * 0.15, h * 0.62); ctx.lineTo(w * 0.15, h * 0.46); ctx.lineTo(w * 0.26, h * 0.46);
        ctx.lineTo(w * 0.26, h * 0.58); ctx.lineTo(w * 0.38, h * 0.58); ctx.lineTo(w * 0.38, h * 0.36);
        ctx.lineTo(w * 0.48, h * 0.36); ctx.lineTo(w * 0.48, h * 0.54); ctx.lineTo(w * 0.62, h * 0.54);
        ctx.lineTo(w * 0.62, h * 0.41); ctx.lineTo(w * 0.74, h * 0.41); ctx.lineTo(w * 0.74, h * 0.60);
        ctx.lineTo(w * 0.86, h * 0.60); ctx.lineTo(w * 0.86, h * 0.50); ctx.lineTo(w, h * 0.50);
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(1.5, 2.5 * scale);
        for (let y = h * 0.72; y < h; y += h * 0.06) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }
    } else if (type === 'cat') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h);
        const rad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.05, w * 0.5, h * 0.5, w * 0.48);
        rad.addColorStop(0, '#f97316');
        rad.addColorStop(0.6, '#7c2d12');
        rad.addColorStop(1, '#0f172a');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#fb923c';
        ctx.beginPath(); ctx.arc(w * 0.5, h * 0.54, w * 0.30, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(w * 0.24, h * 0.42); ctx.lineTo(w * 0.20, h * 0.14); ctx.lineTo(w * 0.42, h * 0.28); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(w * 0.76, h * 0.42); ctx.lineTo(w * 0.80, h * 0.14); ctx.lineTo(w * 0.58, h * 0.28); ctx.closePath(); ctx.fill();

        ctx.fillStyle = '#fef3c7';
        ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.64, w * 0.16, h * 0.12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath(); ctx.ellipse(w * 0.38, h * 0.49, w * 0.065, h * 0.055, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(w * 0.62, h * 0.49, w * 0.065, h * 0.055, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#09090b';
        ctx.beginPath(); ctx.ellipse(w * 0.38, h * 0.49, w * 0.022, h * 0.045, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(w * 0.62, h * 0.49, w * 0.022, h * 0.045, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(w * 0.365, h * 0.47, w * 0.014, 0, Math.PI * 2); ctx.arc(w * 0.605, h * 0.47, w * 0.014, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath(); ctx.moveTo(w * 0.46, h * 0.59); ctx.lineTo(w * 0.54, h * 0.59); ctx.lineTo(w * 0.50, h * 0.64); ctx.closePath(); ctx.fill();
    } else if (type === 'mountain') {
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
        sky.addColorStop(0, '#0f172a');
        sky.addColorStop(0.5, '#1d4ed8');
        sky.addColorStop(1, '#fb923c');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#fef9c3';
        ctx.beginPath(); ctx.arc(w * 0.72, h * 0.25, w * 0.11, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '#1e3a8a';
        ctx.beginPath(); ctx.moveTo(0, h * 0.75); ctx.lineTo(w * 0.28, h * 0.34); ctx.lineTo(w * 0.55, h * 0.62); ctx.lineTo(w * 0.78, h * 0.28); ctx.lineTo(w, h * 0.58); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.moveTo(w * 0.28, h * 0.34); ctx.lineTo(w * 0.20, h * 0.46); ctx.lineTo(w * 0.27, h * 0.44); ctx.lineTo(w * 0.35, h * 0.48); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(w * 0.78, h * 0.28); ctx.lineTo(w * 0.70, h * 0.42); ctx.lineTo(w * 0.79, h * 0.39); ctx.lineTo(w * 0.87, h * 0.43); ctx.closePath(); ctx.fill();

        ctx.fillStyle = '#0c4a6e';
        ctx.fillRect(0, h * 0.72, w, h * 0.28);
        ctx.fillStyle = '#facc15';
        ctx.globalAlpha = 0.45;
        ctx.fillRect(w * 0.62, h * 0.75, w * 0.20, h * 0.03);
        ctx.fillRect(w * 0.65, h * 0.81, w * 0.14, h * 0.025);
        ctx.fillRect(w * 0.68, h * 0.87, w * 0.08, h * 0.02);
        ctx.globalAlpha = 1.0;
    } else if (type === 'mona') {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.05, w * 0.5, h * 0.5, w * 0.6);
        bg.addColorStop(0, '#d97706');
        bg.addColorStop(0.55, '#451a03');
        bg.addColorStop(1, '#09090b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#1c1917';
        ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.92, w * 0.34, h * 0.26, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.44, w * 0.18, h * 0.24, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#292524';
        ctx.beginPath(); ctx.arc(w * 0.5, h * 0.36, w * 0.22, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillRect(w * 0.28, h * 0.35, w * 0.08, h * 0.38);
        ctx.fillRect(w * 0.64, h * 0.35, w * 0.08, h * 0.38);
        ctx.fillStyle = '#1c1917';
        ctx.beginPath(); ctx.arc(w * 0.43, h * 0.41, w * 0.025, 0, Math.PI * 2); ctx.arc(w * 0.57, h * 0.41, w * 0.025, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = Math.max(2, 3 * scale);
        ctx.beginPath(); ctx.arc(w * 0.5, h * 0.50, w * 0.07, 0.2, Math.PI - 0.2); ctx.stroke();
    }
}

function populateSampleThumbnails() {
    ['tiger', 'cyberpunk', 'cat', 'mountain', 'mona'].forEach(t => {
        const c = document.getElementById(`thumb-${t}`);
        if (c) drawSampleGraphic(c.getContext('2d'), c.width, c.height, t);
    });
}

function loadSample(type, opts = {}) {
    const reqSeq = ++_uploadRequestSeq;
    const preserveShared = !!(opts && opts.preserveShared);
    const savedSharedFilaments = preserveShared ? filaments.map(f => ({ ...f })) : null;
    const savedSharedW = preserveShared ? config.width : null;
    const savedSharedH = preserveShared ? config.height : null;

    const offCanvas = document.createElement('canvas');
    offCanvas.width = 420;
    offCanvas.height = 420;
    drawSampleGraphic(offCanvas.getContext('2d'), 420, 420, type);
    const dataUrl = offCanvas.toDataURL('image/png');
    offCanvas.width = 0; offCanvas.height = 0;
    const img = new Image();
    img.onload = () => {
        if (reqSeq !== _uploadRequestSeq) return;
        sourceImage = img;
        _cachedOriented.img = null;
        syncSourceCanvasFromImage(img);
        isDrawingTemplateActive = false;
        studioMode = 'photo';
        savedPhotoStateBackup = null;
        config.rotation = 0;
        config.flipX = false;
        config.flipY = false;
        config.cropZoom = 1.0;
        config.cropPanX = 0.0;
        config.cropPanY = 0.0;
        config.removeCanvasBg = false;
        config.smartCutoutActive = false;
        smartCutoutMask = null;
        syncCropSlidersUI();
        if (typeof syncSmartCutoutUI === 'function') syncSmartCutoutUI();
        activeQRStamp = null;
        activeSoundwave = null;
        studioOverlays = { texts: [], stamps: [], qr: null, soundwave: null };
        if (typeof resetEditHistory === 'function') resetEditHistory();
        if (typeof syncRemoveCanvasUI === 'function') syncRemoveCanvasUI();

        if (preserveShared && savedSharedW && savedSharedH) {
            config.width = savedSharedW;
            config.height = savedSharedH;
        } else if (config.aspectPreset === 'auto') {
            config.width = 140;
            config.height = 140;
        }
        const inW = document.getElementById('input-width');
        const inH = document.getElementById('input-height');
        if (inW) inW.value = config.width;
        if (inH) inH.value = config.height;

        const thumb = document.getElementById('source-thumb-preview');
        if (thumb) thumb.src = dataUrl;
        const info = document.getElementById('source-img-info');
        if (info) info.innerText = `420 × 420 px (Sample: ${type})`;
        const bar = document.getElementById('source-preview-bar');
        if (bar) bar.style.display = 'flex';

        processSourceImage(false, true);
        if (typeof generateAIPalettesFromImage === 'function') generateAIPalettesFromImage();

        if (preserveShared && savedSharedFilaments && savedSharedFilaments.length >= 2) {
            filaments = savedSharedFilaments;
            if (typeof renderFilamentStackUI === 'function') renderFilamentStackUI();
            if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
            requestMeshUpdate(true);
        } else if (type === 'tiger') {
            filaments = [
                { name: 'Black (Base)', color: '#111827', td: 0.6, startPct: 0.00 },
                { name: 'Forest Green', color: '#14532d', td: 1.5, startPct: 0.24 },
                { name: 'Tiger Orange', color: '#ea580c', td: 3.5, startPct: 0.48 },
                { name: 'Warm Yellow', color: '#facc15', td: 4.5, startPct: 0.72 },
                { name: 'Pure White', color: '#ffffff', td: 5.0, startPct: 0.88 }
            ];
            if (typeof renderFilamentStackUI === 'function') renderFilamentStackUI();
            requestMeshUpdate(true);
        } else if (typeof applyAIPalette === 'function') {
            applyAIPalette(0);
            requestMeshUpdate(true);
        } else {
            requestMeshUpdate(true);
        }

        if (typeof renderSplitCompareSource === 'function' && isSplitCompareMode) renderSplitCompareSource();
        if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
        if (typeof opts.onDone === 'function') opts.onDone();
    };
    img.src = dataUrl;
}

// ==========================================
// ✂️ SMART AI SUBJECT CUTOUT (MULTI-CLUSTER LAB + SOBEL EDGE-AWARE SEGMENTATION)
// ==========================================

function computeSmartAISubjectMask(w, h) {
    if (!colorDataBuffer || !w || !h) {
        smartCutoutMask = null;
        return;
    }
    const N = w * h;
    const sens = Math.max(15, Math.min(85, Number(config.smartCutoutSensitivity) || 42));
    // 1. Sample border ring into up to 5 dominant LAB color clusters (handles gradients & textured walls!)
    const borderSamples = [];
    const ring = Math.max(2, Math.min(6, Math.floor(Math.min(w, h) * 0.02)));
    const stepX = Math.max(1, Math.floor(w / 32));
    const stepY = Math.max(1, Math.floor(h / 32));
    const pushBorder = (x, y) => {
        const i4 = (y * w + x) * 4;
        borderSamples.push(rgbToLab(colorDataBuffer[i4], colorDataBuffer[i4 + 1], colorDataBuffer[i4 + 2]));
    };
    for (let x = 0; x < w; x += stepX) {
        pushBorder(x, 0);
        pushBorder(x, Math.min(h - 1, ring));
        pushBorder(x, h - 1);
        pushBorder(x, Math.max(0, h - 1 - ring));
    }
    for (let y = ring; y < h - ring; y += stepY) {
        pushBorder(0, y);
        pushBorder(Math.min(w - 1, ring), y);
        pushBorder(w - 1, y);
        pushBorder(Math.max(0, w - 1 - ring), y);
    }

    // Mini K-means (K = 5) in CIE LAB space on border samples
    const K = Math.min(5, Math.max(1, borderSamples.length));
    const centroids = [];
    for (let k = 0; k < K; k++) {
        const s = borderSamples[Math.floor((k / K) * borderSamples.length)];
        centroids.push([s[0], s[1], s[2]]);
    }
    for (let iter = 0; iter < 5; iter++) {
        const sums = Array.from({ length: K }, () => [0, 0, 0, 0]);
        for (let i = 0; i < borderSamples.length; i++) {
            const p = borderSamples[i];
            let bestK = 0, bestD = Infinity;
            for (let k = 0; k < K; k++) {
                const c = centroids[k];
                const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
                if (d < bestD) { bestD = d; bestK = k; }
            }
            sums[bestK][0] += p[0]; sums[bestK][1] += p[1]; sums[bestK][2] += p[2]; sums[bestK][3]++;
        }
        for (let k = 0; k < K; k++) {
            if (sums[k][3] > 0) {
                centroids[k] = [sums[k][0] / sums[k][3], sums[k][1] / sums[k][3], sums[k][2] / sums[k][3]];
            }
        }
    }

    // 2. Compute luminance + Sobel edge magnitude so flood-fill stops crisply on subject outlines
    const lumBuf = new Float32Array(N);
    for (let p = 0; p < N; p++) {
        const i4 = p * 4;
        lumBuf[p] = 0.299 * colorDataBuffer[i4] + 0.587 * colorDataBuffer[i4 + 1] + 0.114 * colorDataBuffer[i4 + 2];
    }
    const edgeBuf = new Float32Array(N);
    for (let y = 1; y < h - 1; y++) {
        const row = y * w;
        for (let x = 1; x < w - 1; x++) {
            const p = row + x;
            const gx = -lumBuf[p - w - 1] + lumBuf[p - w + 1] - 2 * lumBuf[p - 1] + 2 * lumBuf[p + 1] - lumBuf[p + w - 1] + lumBuf[p + w + 1];
            const gy = -lumBuf[p - w - 1] - 2 * lumBuf[p - w] - lumBuf[p - w + 1] + lumBuf[p + w - 1] + 2 * lumBuf[p + w] + lumBuf[p + w + 1];
            edgeBuf[p] = Math.hypot(gx, gy) * 0.25;
        }
    }

    // 3. Edge-Aware Multi-Cluster LAB Flood Fill from all 4 outer edges
    const bgMask = new Uint8Array(N);
    const attempts = new Uint8Array(N);
    const queue = new Int32Array(N);
    let qHead = 0, qTail = 0;

    // Sensitivity [15..85] maps cleanly to CIE LAB distance threshold [14..52]
    const baseLabThresh = 8.0 + sens * 0.52;
    const edgeStopThresh = 22.0 + (85 - sens) * 0.45;
    const localStepThreshSq = Math.pow(14.0 + sens * 0.42, 2);

    const minDistToBorderClusters = (r, g, b) => {
        const lab = rgbToLab(r, g, b);
        let best = Infinity;
        for (let k = 0; k < K; k++) {
            const c = centroids[k];
            const d = Math.hypot(lab[0] - c[0], lab[1] - c[1], lab[2] - c[2]);
            if (d < best) best = d;
        }
        return best;
    };

    const trySeed = (x, y) => {
        const p = y * w + x;
        if (bgMask[p] || attempts[p] >= 2) return;
        if (userEditMaskBuffer && userEditMaskBuffer[p] === 1) return;
        attempts[p]++;
        const i4 = p * 4;
        if (minDistToBorderClusters(colorDataBuffer[i4], colorDataBuffer[i4 + 1], colorDataBuffer[i4 + 2]) <= baseLabThresh * 1.15) {
            bgMask[p] = 1;
            queue[qTail++] = p;
        }
    };

    for (let x = 0; x < w; x++) { trySeed(x, 0); trySeed(x, h - 1); }
    for (let y = 1; y < h - 1; y++) { trySeed(0, y); trySeed(w - 1, y); }

    const tryStep = (np, pr, pg, pb) => {
        if (bgMask[np] || attempts[np] >= 2) return;
        if (userEditMaskBuffer && userEditMaskBuffer[np] === 1) return;
        const i4 = np * 4;
        const r = colorDataBuffer[i4], g = colorDataBuffer[i4 + 1], b = colorDataBuffer[i4 + 2];
        const localDiffSq = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
        if (edgeBuf[np] > edgeStopThresh && localDiffSq > localStepThreshSq * 0.45) {
            // Do NOT permanently block from smoother side neighbors (only increment attempt!)
            attempts[np]++;
            return;
        }
        attempts[np] = 2;
        const nx = (np % w) / Math.max(1, w - 1) * 2 - 1;
        const ny = ((np / w) | 0) / Math.max(1, h - 1) * 2 - 1;
        const centerDist = Math.hypot(nx, ny);
        const centerFactor = centerDist < 0.55 ? 0.78 : 1.0;

        const labDist = minDistToBorderClusters(r, g, b);
        if (labDist <= baseLabThresh * centerFactor || (localDiffSq <= localStepThreshSq * 0.42 && labDist <= baseLabThresh * 1.32 * centerFactor)) {
            bgMask[np] = 1;
            queue[qTail++] = p_safe(np, N);
        }
    };
    function p_safe(v, maxN) { return v < maxN ? v : 0; }

    while (qHead < qTail) {
        const p = queue[qHead++];
        const x = p % w;
        const y = (p - x) / w;
        const i4 = p * 4;
        const pr = colorDataBuffer[i4], pg = colorDataBuffer[i4 + 1], pb = colorDataBuffer[i4 + 2];
        if (x > 0) tryStep(p - 1, pr, pg, pb);
        if (x < w - 1) tryStep(p + 1, pr, pg, pb);
        if (y > 0) tryStep(p - w, pr, pg, pb);
        if (y < h - 1) tryStep(p + w, pr, pg, pb);
    }

    // 4. Clean 1-pass morphological smoothing (closes single-pixel halo noise along silhouette edge)
    const cleaned = new Uint8Array(bgMask);
    for (let y = 1; y < h - 1; y++) {
        const row = y * w;
        for (let x = 1; x < w - 1; x++) {
            const p = row + x;
            const nSum = bgMask[p - 1] + bgMask[p + 1] + bgMask[p - w] + bgMask[p + w]
                + bgMask[p - w - 1] + bgMask[p - w + 1] + bgMask[p + w - 1] + bgMask[p + w + 1];
            if (bgMask[p] === 1 && nSum <= 2) cleaned[p] = 0;
            else if (bgMask[p] === 0 && nSum >= 7) cleaned[p] = 1;
        }
    }

    // Safety guard: never delete >92% of the image (prevents blank screen on flat solid artwork)
    let bgCount = 0;
    for (let i = 0; i < N; i++) if (cleaned[i] === 1) bgCount++;
    if (bgCount > N * 0.92) {
        cleaned.fill(0);
    }

    smartCutoutMask = cleaned;
}

function syncSmartCutoutUI() {
    const on = !!config.smartCutoutActive;
    const btn = document.getElementById('btn-ai-subject-cutout');
    if (btn) btn.classList.toggle('active', on);
    const wrap = document.getElementById('ai-cutout-controls');
    if (wrap) wrap.style.display = on ? 'block' : 'none';
    const sl = document.getElementById('slider-ai-cutout-sens');
    const vl = document.getElementById('val-ai-cutout-sens');
    if (sl) sl.value = config.smartCutoutSensitivity || 42;
    if (vl) vl.innerText = (config.smartCutoutSensitivity || 42) + '%';
    const sel = document.getElementById('select-ai-cutout-mode');
    if (sel) sel.value = config.smartCutoutMode || 'diecut';
}

function toggleSmartAISubjectCutout(forceVal) {
    config.smartCutoutActive = (typeof forceVal === 'boolean') ? forceVal : !config.smartCutoutActive;
    if (config.smartCutoutActive) {
        computeSmartAISubjectMask(processedCanvas.width || bufferWidth, processedCanvas.height || bufferHeight);
    } else {
        smartCutoutMask = null;
    }
    syncSmartCutoutUI();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
    showToast(config.smartCutoutActive
        ? (currentLang === 'fr' ? '✂️ Détourage IA Sujet activé (ajustez la sensibilité si besoin)' : '✂️ AI Smart Subject Cutout ON (fine-tune sensitivity below)')
        : (currentLang === 'fr' ? 'Détourage IA désactivé' : 'AI Subject Cutout OFF'));
}

function updateSmartCutoutParams() {
    const sl = document.getElementById('slider-ai-cutout-sens');
    const sel = document.getElementById('select-ai-cutout-mode');
    if (sl) config.smartCutoutSensitivity = parseInt(sl.value, 10) || 42;
    if (sel) config.smartCutoutMode = sel.value || 'diecut';
    syncSmartCutoutUI();
    if (config.smartCutoutActive) {
        if (_cutoutPipelineRafId) cancelAnimationFrame(_cutoutPipelineRafId);
        _cutoutPipelineRafId = requestAnimationFrame(() => {
            _cutoutPipelineRafId = 0;
            computeSmartAISubjectMask(processedCanvas.width || bufferWidth, processedCanvas.height || bufferHeight);
            if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
            requestMeshUpdate();
        });
    }
}
