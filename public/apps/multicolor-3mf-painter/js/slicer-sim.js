// ==========================================
// SLICER SIMULATION, PURGE OPTIMIZER, LAYER SCRUBBER & STATS
// ==========================================

let isShowingPurgeHeatmap = false;
let isColorByNumbersActive = false;
let loadedSpoolsIndices = null; // null = all slots allowed, Set = loaded AMS spools
let layerSlicePlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10000);
let isLayerScrubberActive = false;
let layerSliceRatio = 1.0;

// Web Worker Bridge for off-thread 26-axis orientation & slicer analysis (zero UI freeze!)
let _slicerWorker = null;
let _slicerWorkerSeq = 0;
let _slicerWorkerFailed = false;
let _lastAxisAnalysis = null;
const _slicerWorkerPending = new Map();

function _resolveSlicerWorkerUrl() {
    try {
        const base = window.location.href.endsWith('/') || window.location.pathname.endsWith('.html')
            ? window.location.href
            : (window.location.origin + window.location.pathname + '/');
        return new URL('js/slicer-worker.js', base).href;
    } catch (_) {
        return 'js/slicer-worker.js';
    }
}

function cancelSlicerWorkerJobs() {
    if (_slicerWorkerPending.size > 0) {
        for (const [, entry] of _slicerWorkerPending.entries()) {
            try { entry.resolve(null); } catch (_) {}
        }
        _slicerWorkerPending.clear();
    }
    if (_slicerWorker) {
        try { _slicerWorker.terminate(); } catch (_) {}
        _slicerWorker = null;
    }
}

function _getSlicerWorker() {
    if (_slicerWorkerFailed || typeof Worker === 'undefined') return null;
    if (_slicerWorker) return _slicerWorker;
    try {
        _slicerWorker = new Worker(_resolveSlicerWorkerUrl());
        _slicerWorker.onmessage = (e) => {
            const msg = e.data || {};
            const entry = _slicerWorkerPending.get(msg.id);
            if (!entry) return;
            if (msg.type === 'progress') {
                if (entry.onProgress) entry.onProgress(msg.completed, msg.total);
                return;
            }
            _slicerWorkerPending.delete(msg.id);
            if (msg.type === 'error') entry.reject(new Error(msg.error || 'Worker error'));
            else entry.resolve(msg.result);
        };
        const failAll = (err) => {
            _slicerWorkerFailed = true;
            for (const [, entry] of _slicerWorkerPending.entries()) entry.reject(err);
            _slicerWorkerPending.clear();
            try { if (_slicerWorker) _slicerWorker.terminate(); } catch (_) {}
            _slicerWorker = null;
        };
        _slicerWorker.onerror = failAll;
        _slicerWorker.onmessageerror = failAll;
        return _slicerWorker;
    } catch (_) {
        _slicerWorkerFailed = true;
        return null;
    }
}

function runSlicerWorkerTask(payload, onProgress = null) {
    const worker = _getSlicerWorker();
    if (!worker) return Promise.resolve(null);
    return new Promise((resolve, reject) => {
        const id = ++_slicerWorkerSeq;
        _slicerWorkerPending.set(id, { resolve, reject, onProgress });
        try {
            worker.postMessage({ ...payload, id });
        } catch (err) {
            _slicerWorkerPending.delete(id);
            reject(err);
        }
    });
}

function _getActiveFilamentKgPrice() {
    const el = document.getElementById('cost-filament-kg');
    const val = el ? parseFloat(el.value) : 24;
    return (!isNaN(val) && val > 0) ? val : 24;
}

// Held-Karp exact TSP per-layer minimum-flush sequencing (locks prevSlot first when present — zero phantom extra swaps!)
function _orderLayerSlotsMinFlush(activeSlots, prevSlot, costFn) {
    const k = activeSlots.length;
    if (k <= 1) return activeSlots;
    const startIdx = prevSlot >= 0 ? activeSlots.indexOf(prevSlot) : -1;
    if (k <= 8) {
        const fullMask = (1 << k) - 1;
        const size = (1 << k) * k;
        const dp = new Float64Array(size).fill(Infinity);
        const parent = new Int8Array(size).fill(-1);
        if (startIdx >= 0) {
            dp[((1 << startIdx) * k) + startIdx] = 0;
        } else {
            for (let i = 0; i < k; i++) {
                const initCost = (prevSlot === -1) ? 0 : costFn(prevSlot, activeSlots[i]);
                dp[((1 << i) * k) + i] = initCost;
            }
        }
        for (let mask = 1; mask <= fullMask; mask++) {
            for (let last = 0; last < k; last++) {
                if ((mask & (1 << last)) === 0) continue;
                const cur = dp[mask * k + last];
                if (!isFinite(cur)) continue;
                const rem = fullMask ^ mask;
                for (let nxt = 0; nxt < k; nxt++) {
                    if ((rem & (1 << nxt)) === 0) continue;
                    const nm = mask | (1 << nxt);
                    const cand = cur + costFn(activeSlots[last], activeSlots[nxt]);
                    const idx = nm * k + nxt;
                    if (cand < dp[idx]) {
                        dp[idx] = cand;
                        parent[idx] = last;
                    }
                }
            }
        }
        let bestEnd = 0, bestCost = Infinity;
        for (let i = 0; i < k; i++) {
            const c = dp[fullMask * k + i];
            if (c < bestCost) { bestCost = c; bestEnd = i; }
        }
        const seq = new Array(k);
        let mask = fullMask, cur = bestEnd;
        for (let pos = k - 1; pos >= 0; pos--) {
            seq[pos] = activeSlots[cur];
            const prev = parent[mask * k + cur];
            mask ^= (1 << cur);
            cur = prev;
        }
        return seq;
    }
    const rem = activeSlots.slice();
    const seq = [];
    let curSlot = prevSlot;
    if (curSlot !== -1) {
        const idx = rem.indexOf(curSlot);
        if (idx >= 0) { seq.push(rem.splice(idx, 1)[0]); }
    }
    while (rem.length > 0) {
        let bestI = 0, bestC = Infinity;
        for (let i = 0; i < rem.length; i++) {
            const c = (curSlot === -1) ? 0 : costFn(curSlot, rem[i]);
            if (c < bestC) { bestC = c; bestI = i; }
        }
        curSlot = rem.splice(bestI, 1)[0];
        seq.push(curSlot);
    }
    return seq;
}

function _escHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getFilamentDensityGcm3(rawType) {
    const tStr = String(rawType || 'PLA').toUpperCase();
    if (tStr.includes('PETG')) return 1.27;
    if (tStr.includes('ABS')) return 1.04;
    if (tStr.includes('ASA')) return 1.07;
    if (tStr.includes('TPU')) return 1.21;
    if (tStr.includes('CF') || tStr.includes('CARBON')) return 1.29;
    return 1.24; // Standard PLA
}

function getSlotLum(slotIdx) {
    if (typeof getSlotLuminance01 === 'function') return getSlotLuminance01(slotIdx);
    const slot = filamentSlots && filamentSlots[slotIdx];
    const hex = slot ? slot.color : '#808080';
    const c = new THREE.Color(hex);
    return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

/**
 * Analyze current currentMesh across exact midpoint-plane layers (along viewport upright Y or arbitrary axis),
 * with Held-Karp exact TSP per-layer minimum-flush sequencing, TD-aware purge mass, real Prime Tower,
 * layer-height-scaled print time, and exact per-layer cumulative swap tracking!
 */
function analyzePrintForAxis(nxIn, nyIn, nzIn, layerHeightMm = 0.2) {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return null;
    const geom = currentMesh.geometry;
    const pos = geom.attributes.position;
    if (!pos) return null;
    const nLen = Math.hypot(nxIn, nyIn, nzIn) || 1;
    const nx = nxIn / nLen, ny = nyIn / nLen, nz = nzIn / nLen;

    const triCount = Math.floor(pos.count / 3);
    const triProjMin = new Float32Array(triCount);
    const triProjMax = new Float32Array(triCount);
    let minH = Infinity, maxH = -Infinity;

    const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pC = new THREE.Vector3();
    const ab = new THREE.Vector3(), ac = new THREE.Vector3(), cr = new THREE.Vector3();

    const slotTris = new Int32Array(filamentSlots.length);
    const slotArea = new Float32Array(filamentSlots.length);
    let totalArea = 0;
    let signedVol6 = 0;

    for (let t = 0; t < triCount; t++) {
        const i3 = t * 3;
        pA.fromBufferAttribute(pos, i3);
        pB.fromBufferAttribute(pos, i3 + 1);
        pC.fromBufferAttribute(pos, i3 + 2);

        const hA = pA.x * nx + pA.y * ny + pA.z * nz;
        const hB = pB.x * nx + pB.y * ny + pB.z * nz;
        const hC = pC.x * nx + pC.y * ny + pC.z * nz;
        const lo = Math.min(hA, hB, hC);
        const hi = Math.max(hA, hB, hC);
        triProjMin[t] = lo;
        triProjMax[t] = hi;
        if (lo < minH) minH = lo;
        if (hi > maxH) maxH = hi;

        ab.subVectors(pB, pA);
        ac.subVectors(pC, pA);
        cr.crossVectors(ab, ac);
        const a = 0.5 * cr.length();
        totalArea += a;

        signedVol6 += pA.x * (pB.y * pC.z - pB.z * pC.y)
                    + pA.y * (pB.z * pC.x - pB.x * pC.z)
                    + pA.z * (pB.x * pC.y - pB.y * pC.x);

        const s = Math.max(0, Math.min(filamentSlots.length - 1, triangleColors[t] || 0));
        slotTris[s]++;
        slotArea[s] += a;
    }

    const spanMm = Math.max(0.2, maxH - minH);
    const safeLayerH = Math.max(0.08, Math.min(2.0, layerHeightMm));
    const layerCount = Math.max(1, Math.min(2500, Math.ceil(spanMm / safeLayerH)));
    const actualLayerH = spanMm / layerCount;

    const layerSlotMasks = new Int32Array(layerCount);
    const layerUniqueColors = new Uint8Array(layerCount);
    const cumulativeSwaps = new Uint32Array(layerCount);

    // Exact midpoint-plane slicing (z_l = minH + (l + 0.5) * actualLayerH) — eliminates false adjacent-layer boundary swaps!
    for (let t = 0; t < triCount; t++) {
        const s = Math.max(0, Math.min(filamentSlots.length - 1, triangleColors[t] || 0));
        const bit = 1 << Math.min(30, s);
        const l0 = Math.max(0, Math.min(layerCount - 1, Math.ceil((triProjMin[t] - minH) / actualLayerH - 0.5)));
        const l1 = Math.max(0, Math.min(layerCount - 1, Math.floor((triProjMax[t] - minH) / actualLayerH - 0.5)));
        if (l0 <= l1) {
            for (let l = l0; l <= l1; l++) layerSlotMasks[l] |= bit;
        } else {
            const midL = Math.max(0, Math.min(layerCount - 1, Math.floor(((triProjMin[t] + triProjMax[t]) * 0.5 - minH) / actualLayerH)));
            layerSlotMasks[midL] |= bit;
        }
    }

    // Precompute flush-gram lookup table for instant TSP inner loop
    const nSlots = filamentSlots.length;
    const flushCostMatrix = new Float32Array(nSlots * nSlots);
    for (let a = 0; a < nSlots; a++) {
        for (let b = 0; b < nSlots; b++) {
            flushCostMatrix[a * nSlots + b] = (a === b) ? 0 : getSwapFlushGrams(a, b);
        }
    }
    const costFn = (a, b) => flushCostMatrix[a * nSlots + b] || 0;

    let totalSwaps = 0;
    let purgeGrams = 0;
    let prevActiveSlot = -1;
    let multiColorLayers = 0;
    let lastMultiColorLayer = -1;
    let lastSwapLayer = -1;
    const layerSwapCounts = new Uint8Array(layerCount);
    const highContrastPairs = new Map();
    const slotOrderVotes = new Float32Array(nSlots);

    for (let l = 0; l < layerCount; l++) {
        const mask = layerSlotMasks[l];
        if (mask === 0) {
            cumulativeSwaps[l] = totalSwaps;
            continue;
        }

        const activeSlots = [];
        for (let s = 0; s < Math.min(31, nSlots); s++) {
            if ((mask & (1 << s)) !== 0) activeSlots.push(s);
        }
        layerUniqueColors[l] = activeSlots.length;
        if (activeSlots.length > 1) {
            multiColorLayers++;
            lastMultiColorLayer = l;
        }

        let swapsThisLayer = 0;
        if (activeSlots.length === 1) {
            if (prevActiveSlot !== -1 && prevActiveSlot !== activeSlots[0]) {
                swapsThisLayer = 1;
                purgeGrams += costFn(prevActiveSlot, activeSlots[0]);
            }
            prevActiveSlot = activeSlots[0];
        } else if (activeSlots.length > 1) {
            // Held-Karp exact TSP per-layer minimum-flush sequencing!
            const ordered = _orderLayerSlotsMinFlush(activeSlots, prevActiveSlot, costFn);
            if (prevActiveSlot !== -1 && prevActiveSlot !== ordered[0]) {
                swapsThisLayer += 1;
                purgeGrams += costFn(prevActiveSlot, ordered[0]);
            }
            for (let k = 0; k < ordered.length - 1; k++) {
                swapsThisLayer += 1;
                purgeGrams += costFn(ordered[k], ordered[k + 1]);
                slotOrderVotes[ordered[k]] += (ordered.length - k);
            }
            prevActiveSlot = ordered[ordered.length - 1];

            for (let i = 0; i < activeSlots.length; i++) {
                for (let j = i + 1; j < activeSlots.length; j++) {
                    const a = activeSlots[i], b = activeSlots[j];
                    const lumDiff = Math.abs(getSlotLum(a) - getSlotLum(b));
                    if (lumDiff >= 0.45) {
                        const dark = getSlotLum(a) < getSlotLum(b) ? a : b;
                        const light = dark === a ? b : a;
                        const key = `${dark}-${light}`;
                        highContrastPairs.set(key, (highContrastPairs.get(key) || 0) + 1);
                    }
                }
            }
        }
        if (swapsThisLayer > 0) lastSwapLayer = l;
        layerSwapCounts[l] = Math.min(255, swapsThisLayer);
        totalSwaps += swapsThisLayer;
        cumulativeSwaps[l] = totalSwaps;
    }

    const closedVolMm3 = Math.abs(signedVol6) / 6.0;
    const shellVolMm3 = totalArea * 0.96;
    let printedVolCm3;
    if (closedVolMm3 > totalArea * 0.15) {
        const effectiveShell = Math.min(closedVolMm3, shellVolMm3);
        const effectiveInfill = Math.max(0, closedVolMm3 - effectiveShell) * 0.15;
        printedVolCm3 = (effectiveShell + effectiveInfill) / 1000.0;
    } else {
        printedVolCm3 = (totalArea * 0.85) / 1000.0;
    }

    let weightedDensity = 1.24;
    if (totalArea > 1e-4) {
        let densSum = 0;
        for (let s = 0; s < nSlots; s++) {
            if (slotArea[s] > 0) densSum += (slotArea[s] / totalArea) * getFilamentDensityGcm3(filamentSlots[s]?.type);
        }
        if (densSum > 0.5) weightedDensity = densSum;
    }
    const partGrams = Math.max(0.2, printedVolCm3 * weightedDensity);

    const usedSlots = [];
    for (let s = 0; s < nSlots; s++) {
        if (slotTris[s] > 0) usedSlots.push(s);
    }

    // Real Prime Tower mass: built up to lastSwapLayer (covers BOTH multi-color layers AND pure horizontal Z-band swaps!)
    const towerTopLayer = Math.max(lastMultiColorLayer, lastSwapLayer);
    const primeTowerHeightMm = (usedSlots.length > 1 && totalSwaps > 0 && towerTopLayer >= 0)
        ? (towerTopLayer + 1) * actualLayerH : 0;
    const primeTowerGrams = primeTowerHeightMm > 0
        ? +(Math.max(1.2, primeTowerHeightMm * 0.24 * (weightedDensity / 1.24))).toFixed(1)
        : 0;

    const warnings = [];
    highContrastPairs.forEach((sharedLayers, key) => {
        if (sharedLayers >= 4) {
            const [dIdx, lIdx] = key.split('-').map(Number);
            warnings.push({
                darkSlot: dIdx,
                lightSlot: lIdx,
                sharedLayers,
                extraWasteG: +(sharedLayers * Math.max(0.2, costFn(dIdx, lIdx) - 0.30)).toFixed(1)
            });
        }
    });
    warnings.sort((a, b) => b.sharedLayers - a.sharedLayers);

    // Layer-height-scaled print time (finer 0.08mm layers take proportionally longer than 0.28mm!)
    const lhTimeScale = Math.pow(0.2 / safeLayerH, 0.65);
    const swapTimeMin = totalSwaps * 1.35;
    const primeTowerMin = primeTowerGrams * 1.2;
    const basePrintMin = partGrams * 1.8 * lhTimeScale;
    const totalMinutes = Math.round(basePrintMin + swapTimeMin + primeTowerMin);

    // Global optimal filament sequence (lightest/most-early voted -> darkest) for Bambu project_settings.config
    const filamentSequence = usedSlots.slice().sort((a, b) => {
        const lumDiff = getSlotLum(b) - getSlotLum(a);
        return Math.abs(lumDiff) > 0.08 ? lumDiff : (slotOrderVotes[b] - slotOrderVotes[a]);
    });

    const resultObj = {
        spanMm,
        layerCount,
        actualLayerH,
        multiColorLayers,
        lastMultiColorLayer,
        lastSwapLayer,
        totalSwaps,
        purgeGrams: +purgeGrams.toFixed(1),
        primeTowerGrams,
        primeTowerMin,
        partGrams: +partGrams.toFixed(1),
        totalGrams: +(partGrams + purgeGrams + primeTowerGrams).toFixed(1),
        volumeCm3: +(closedVolMm3 / 1000.0).toFixed(2),
        totalMinutes,
        usedSlots,
        filamentSequence,
        slotTris,
        slotArea,
        totalArea,
        layerSlotMasks,
        layerUniqueColors,
        layerSwapCounts,
        cumulativeSwaps,
        minH,
        maxH,
        warnings
    };
    if (nx === 0 && ny === 1 && nz === 0) _lastAxisAnalysis = resultObj;
    return resultObj;
}

function getSwapFlushGrams(fromSlot, toSlot) {
    if (typeof getFlushVolumeMm3 === 'function') {
        const mm3 = getFlushVolumeMm3(fromSlot, toSlot);
        const dens = getFilamentDensityGcm3(filamentSlots[toSlot]?.type);
        return Math.max(0.05, (mm3 / 1000.0) * dens);
    }
    const lumFrom = getSlotLum(fromSlot);
    const lumTo = getSlotLum(toSlot);
    if (lumFrom < 0.25 && lumTo > 0.65) return 0.92;
    if (lumFrom < lumTo - 0.35) return 0.72;
    if (Math.abs(lumFrom - lumTo) < 0.15) return 0.34;
    return 0.48;
}

function formatDurationMinutes(mins) {
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function updateStats() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;
    const geom = currentMesh.geometry;
    geom.computeBoundingBox();
    const size = new THREE.Vector3();
    geom.boundingBox.getSize(size);
    const triCount = triangleColors.length;

    const usedSet = new Set();
    for (let i = 0; i < triCount; i++) usedSet.add(triangleColors[i]);

    const elTris = document.getElementById('stat-tris');
    const elColors = document.getElementById('stat-colors');
    const elDims = document.getElementById('stat-dims');
    if (elTris) elTris.textContent = triCount.toLocaleString();
    if (elColors) elColors.textContent = `${usedSet.size} / ${filamentSlots.length}`;
    if (elDims) elDims.textContent = `${size.x.toFixed(1)}×${size.y.toFixed(1)}×${size.z.toFixed(1)} mm`;

    const elSwaps = document.getElementById('stat-swaps');
    const layerH = parseFloat(document.getElementById('purge-layer-height')?.value || '0.2') || 0.2;
    const analysis = analyzePrintForAxis(0, 1, 0, layerH);
    const kgPrice = _getActiveFilamentKgPrice();
    if (analysis) {
        if (elSwaps) {
            const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
            const wasteG = +(analysis.purgeGrams + (analysis.primeTowerGrams || 0)).toFixed(1);
            elSwaps.textContent = isFr
                ? `${analysis.totalSwaps} chang. (~${wasteG}g)`
                : `${analysis.totalSwaps} swaps (~${wasteG}g)`;
        }
        if (typeof renderZSwapSpectrumBar === 'function') renderZSwapSpectrumBar(analysis);
        if (typeof slotUsageStats !== 'undefined') {
            const totalA = Math.max(1e-4, analysis.totalArea || 1);
            const rawPcts = filamentSlots.map((_, s) => ((analysis.slotArea[s] || 0) / totalA) * 100);
            const floorPcts = rawPcts.map(p => Math.floor(p));
            let rem = 100 - floorPcts.reduce((a, b) => a + b, 0);
            const order = rawPcts.map((p, idx) => ({ idx, frac: p - floorPcts[idx], hasTris: (analysis.slotTris[idx] || 0) > 0 }))
                .filter(o => o.hasTris)
                .sort((a, b) => b.frac - a.frac);
            for (let k = 0; k < order.length && rem > 0; k++) {
                floorPcts[order[k].idx]++;
                rem--;
            }
            slotUsageStats = filamentSlots.map((_, s) => {
                const areaFrac = (analysis.slotArea[s] || 0) / totalA;
                const grams = +(analysis.partGrams * areaFrac).toFixed(1);
                const costUsd = +((grams / 1000) * kgPrice).toFixed(2);
                const pct = (analysis.slotTris[s] || 0) > 0 ? Math.max(0, floorPcts[s]) : 0;
                return { grams, costUsd, pct, tris: analysis.slotTris[s] || 0 };
            });
            if (typeof renderSlotUsageBar === 'function') renderSlotUsageBar();
            const cards = document.querySelectorAll('#filament-grid .filament-slot');
            cards.forEach((card, idx) => {
                const u = slotUsageStats[idx];
                let pill = card.querySelector('.slot-usage-pill');
                if (u && u.tris > 0) {
                    const txt = `${u.grams.toFixed(1)}g (${u.pct}%)`;
                    if (pill) {
                        pill.textContent = txt;
                    } else {
                        const dark = typeof isColorDark === 'function' ? isColorDark(filamentSlots[idx].color) : true;
                        pill = document.createElement('span');
                        pill.className = 'slot-usage-pill';
                        pill.style.cssText = `color:${dark ? 'rgba(255,255,255,0.88)' : 'rgba(15,23,42,0.85)'};background:${dark ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.55)'};`;
                        pill.textContent = txt;
                        card.appendChild(pill);
                    }
                } else if (pill) {
                    pill.remove();
                }
            });
        }
        if (typeof updateCostCalculatorUI === 'function') updateCostCalculatorUI(analysis);
        if (typeof updateMultiCopySavingsUI === 'function') updateMultiCopySavingsUI(analysis);
    }

    if (isLayerScrubberActive) {
        updateLayerScrubberBounds();
    }
    if (typeof refreshScaleProUI === 'function') {
        refreshScaleProUI(false);
    }
}

function adaptBrushToModel(modelSizeVec) {
    if (!modelSizeVec) return;
    const maxDim = Math.max(modelSizeVec.x, modelSizeVec.y, modelSizeVec.z, 1);
    const ideal = Math.max(0.5, Math.min(25, Math.round(maxDim * 0.06 * 10) / 10));
    const slider = document.getElementById('slider-brush-size');
    if (slider) {
        slider.min = Math.max(0.1, +(maxDim * 0.008).toFixed(2));
        slider.max = Math.max(15, Math.round(maxDim * 0.45));
        slider.step = Math.max(0.1, +(maxDim * 0.004).toFixed(2));
        slider.value = ideal;
    }
    if (typeof setBrushRadius === 'function') {
        setBrushRadius(ideal);
    } else {
        const label = document.getElementById('val-brush-size');
        if (label) label.textContent = `${ideal.toFixed(1)} mm`;
    }
}

function scaleModelAxes(fx, fy, fz, silent = false) {
    if (!currentMesh || !currentMesh.geometry) return;
    if (!Number.isFinite(fx) || !Number.isFinite(fy) || !Number.isFinite(fz) || fx <= 0 || fy <= 0 || fz <= 0) return;
    const geom = currentMesh.geometry;
    if (geom.disposeBoundsTree) geom.disposeBoundsTree();
    geom.setIndex(null);
    geom.scale(fx, fy, fz);
    if (typeof alignGeometryToBed === 'function') alignGeometryToBed(geom);
    else geom.computeBoundingBox();
    geom.computeVertexNormals();
    if (typeof geom.computeBoundsTree === 'function') geom.computeBoundsTree();
    if (typeof buildMeshTopology === 'function') meshTopology = buildMeshTopology(geom);
    if (typeof SpatialGrid === 'function') spatialGrid = new SpatialGrid(geom, 32);
    if (typeof precomputeGeometryMetrics === 'function') precomputeGeometryMetrics(geom);
    if (typeof currentGeoGen !== 'undefined') currentGeoGen++;
    if (typeof aoScores !== 'undefined') aoScores = null;
    if (typeof wallThicknessScores !== 'undefined') wallThicknessScores = null;
    if (typeof updateMirrorPlaneHelper === 'function') updateMirrorPlaneHelper();
    if (typeof updateShadowCameraForMesh === 'function') updateShadowCameraForMesh(geom);
    if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
    if (typeof updateVirtualPrintBedVisual === 'function') updateVirtualPrintBedVisual();
    if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
    if (typeof updateLayerScrubberBounds === 'function') updateLayerScrubberBounds();
    if (typeof capturedBatchHit !== 'undefined') {
        capturedBatchHit = null;
        const bBtn = document.getElementById('btn-generate-batch-zip');
        if (bBtn) bBtn.disabled = true;
    }

    const size = new THREE.Vector3();
    geom.boundingBox.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 1);
    if (typeof controls !== 'undefined' && controls) {
        controls.minDistance = Math.max(0.5, maxDim * 0.08);
        controls.maxDistance = Math.max(600, maxDim * 12);
    }
    adaptBrushToModel(size);
    updateStats();
    if (typeof refreshScaleProUI === 'function') refreshScaleProUI(true);
    if (typeof commitHistory === 'function') commitHistory(true);
    if (typeof resetCamera === 'function') resetCamera();
    if (!silent) {
        showToast(`${t('modelScaled', 'Model scaled!')} (${size.x.toFixed(1)}×${size.y.toFixed(1)}×${size.z.toFixed(1)} mm)`);
    }
}

function scaleModel(factor) {
    scaleModelAxes(factor, factor, factor, false);
}

function colorAll(slotIndex) {
    if (!currentMesh || !triangleColors) return;
    const idx = typeof slotIndex === 'number' ? slotIndex : activeSlotIndex;
    triangleColors.fill(idx);
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (typeof commitHistory === 'function') commitHistory(false);
    showToast(`${t('filledAll', 'Filled entire model!')} (Slot #${idx + 1})`);
}

function resetAllColors() {
    colorAll(0);
}

// ==========================================
// PURGE OPTIMIZER MODAL & ALGORITHMS
// ==========================================

function openPurgeOptimizerModal() {
    const modal = document.getElementById('purge-optimizer-modal');
    if (!modal) return;
    refreshPurgeOptimizerReport();
    modal.classList.add('open');
    if (typeof refreshIcons === 'function') refreshIcons();
}

function closePurgeOptimizerModal() {
    const modal = document.getElementById('purge-optimizer-modal');
    if (modal) modal.classList.remove('open');
}

function refreshPurgeOptimizerReport() {
    const layerInput = document.getElementById('purge-layer-height');
    const layerH = layerInput ? parseFloat(layerInput.value) || 0.2 : 0.2;
    const statsGrid = document.getElementById('purge-stats-grid');
    const warnBox = document.getElementById('purge-warning-box');
    const orientNote = document.getElementById('purge-orient-note');

    if (!currentMesh || !currentMesh.geometry) {
        if (statsGrid) statsGrid.innerHTML = `<div class="stat-card">No 3D model loaded</div>`;
        return;
    }

    const report = analyzePrintForAxis(0, 1, 0, layerH);
    if (!report) return;

    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    const kgPrice = _getActiveFilamentKgPrice();
    const costUsd = ((report.totalGrams / 1000) * kgPrice).toFixed(2);
    const totalWasteG = +(report.purgeGrams + (report.primeTowerGrams || 0)).toFixed(1);

    if (statsGrid) {
        statsGrid.innerHTML = `
            <div class="stat-card">
                <div class="stat-card-label">${isFr ? 'Changements AMS (TSP)' : 'AMS Color Swaps (TSP)'}</div>
                <div class="stat-card-value" style="color:${report.totalSwaps > 150 ? '#F97316' : '#38BDF8'}">${report.totalSwaps}</div>
            </div>
            <div class="stat-card">
                <div class="stat-card-label">${isFr ? 'Purge + Tour' : 'Purge + Tower'}</div>
                <div class="stat-card-value" style="color:${totalWasteG > report.partGrams ? '#EF4444' : '#10B981'}">${report.purgeGrams}g <small style="opacity:0.7">+${report.primeTowerGrams || 0}g</small></div>
            </div>
            <div class="stat-card">
                <div class="stat-card-label">${isFr ? 'Durée Estimée' : 'Est. Print Time'}</div>
                <div class="stat-card-value">${formatDurationMinutes(report.totalMinutes)}</div>
            </div>
            <div class="stat-card">
                <div class="stat-card-label">${isFr ? 'Filament Total' : 'Total Material'}</div>
                <div class="stat-card-value">${report.totalGrams} g <small style="opacity:0.7">($${costUsd})</small></div>
            </div>
        `;
    }

    if (warnBox) {
        if (report.warnings.length > 0) {
            const items = report.warnings.slice(0, 3).map((w) => {
                const dName = _escHtml(filamentSlots[w.darkSlot]?.name || `Slot ${w.darkSlot + 1}`);
                const lName = _escHtml(filamentSlots[w.lightSlot]?.name || `Slot ${w.lightSlot + 1}`);
                return isFr
                    ? `• <b>${dName}</b> ↔ <b>${lName}</b> partagent <b>${w.sharedLayers}</b> couches (+${w.extraWasteG}g purge)`
                    : `• <b>${dName}</b> ↔ <b>${lName}</b> share <b>${w.sharedLayers}</b> layers (~+${w.extraWasteG}g flush)`;
            }).join('<br>');
            warnBox.style.display = 'block';
            warnBox.innerHTML = `<strong>${isFr ? '⚠ Alerte Contraste Sombre → Clair :' : '⚠ Dark → Light Flush Alert:'}</strong><br>${items}`;
        } else {
            warnBox.style.display = 'none';
        }
    }

    if (orientNote) {
        const candidates = [
            { label: '+Y (Current)', dir: [0, 1, 0], pre: report },
            { label: '-Y (Upside Down)', dir: [0, -1, 0] },
            { label: '+Z (Front Up)', dir: [0, 0, 1] },
            { label: '-Z (Back Up)', dir: [0, 0, -1] },
            { label: '+X (Right Up)', dir: [1, 0, 0] },
            { label: '-X (Left Up)', dir: [-1, 0, 0] }
        ];
        let best = null;
        for (const c of candidates) {
            const res = c.pre || analyzePrintForAxis(c.dir[0], c.dir[1], c.dir[2], layerH);
            if (res && (!best || res.totalSwaps < best.res.totalSwaps)) {
                best = { label: c.label, res };
            }
        }
        if (best && best.res.totalSwaps < report.totalSwaps - 4) {
            const saving = report.totalSwaps - best.res.totalSwaps;
            orientNote.innerHTML = isFr
                ? `💡 Orientation optimale détectée : <b>${best.label}</b> (économise <b>-${saving}</b> changements !)`
                : `💡 Optimal orientation found: <b>${best.label}</b> (saves <b>-${saving}</b> filament swaps!)`;
        } else {
            orientNote.innerHTML = isFr
                ? `✅ L'orientation actuelle est déjà quasi-optimale (${report.multiColorLayers}/${report.layerCount} couches multicouleurs).`
                : `✅ Current orientation is already optimal (${report.multiColorLayers}/${report.layerCount} multi-color layers).`;
        }
    }
}

function applyBestMinPurgeOrientation() {
    if (!currentMesh || !currentMesh.geometry) return;
    const layerInput = document.getElementById('purge-layer-height');
    const layerH = layerInput ? parseFloat(layerInput.value) || 0.2 : 0.2;

    const candidates = [
        { name: 'Current (+Y)', dir: [0, 1, 0], rx: 0, rz: 0 },
        { name: 'Flip 180° (-Y)', dir: [0, -1, 0], rx: Math.PI, rz: 0 },
        { name: 'Back Flat (+Z Up)', dir: [0, 0, 1], rx: -Math.PI / 2, rz: 0 },
        { name: 'Front Flat (-Z Up)', dir: [0, 0, -1], rx: Math.PI / 2, rz: 0 },
        { name: 'Left Side (+X Up)', dir: [1, 0, 0], rx: 0, rz: Math.PI / 2 },
        { name: 'Right Side (-X Up)', dir: [-1, 0, 0], rx: 0, rz: -Math.PI / 2 }
    ];

    let best = null;
    for (const c of candidates) {
        const res = analyzePrintForAxis(c.dir[0], c.dir[1], c.dir[2], layerH);
        if (res && (!best || res.totalSwaps < best.res.totalSwaps)) {
            best = { ...c, res };
        }
    }

    if (!best || (best.rx === 0 && best.rz === 0)) {
        showToast(t('alreadyBestOrient', 'Current orientation already minimizes swaps!'));
        return;
    }

    const geom = currentMesh.geometry;
    if (best.rx !== 0) geom.rotateX(best.rx);
    if (best.rz !== 0) geom.rotateZ(best.rz);
    if (typeof alignGeometryToBed === 'function') alignGeometryToBed(geom);
    geom.computeVertexNormals();
    geom.computeBoundingBox();
    if (geom.disposeBoundsTree) geom.disposeBoundsTree();
    if (typeof geom.computeBoundsTree === 'function') geom.computeBoundsTree();
    if (typeof buildMeshTopology === 'function') meshTopology = buildMeshTopology(geom);
    if (typeof SpatialGrid === 'function') spatialGrid = new SpatialGrid(geom, 32);
    if (typeof precomputeGeometryMetrics === 'function') precomputeGeometryMetrics(geom);
    if (typeof aoScores !== 'undefined') aoScores = null;
    if (typeof wallThicknessScores !== 'undefined') wallThicknessScores = null;
    if (typeof currentGeoGen !== 'undefined') currentGeoGen++;
    if (typeof updateShadowCameraForMesh === 'function') updateShadowCameraForMesh(geom);
    if (typeof updateVirtualPrintBedVisual === 'function') updateVirtualPrintBedVisual();
    if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
    if (typeof updateMirrorPlaneHelper === 'function') updateMirrorPlaneHelper();
    if (typeof updateLayerScrubberBounds === 'function') updateLayerScrubberBounds();

    if (typeof updateStats === 'function') updateStats();
    if (typeof commitHistory === 'function') commitHistory(true);
    refreshPurgeOptimizerReport();
    if (typeof resetCamera === 'function') resetCamera();
    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    showToast(isFr
        ? `Orientation purges min : ${best.name} (${best.res.totalSwaps} chang.)`
        : `Min-Purge Orientation: ${best.name} (${best.res.totalSwaps} swaps)`);
}

function snapToCleanZBands() {
    executePurgeOptimization('snap-bands');
}

function executePurgeOptimization(mode = 'merge-minor') {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;
    const geom = currentMesh.geometry;
    const pos = geom.attributes.position;
    if (!pos) return;
    const triCount = Math.floor(pos.count / 3);

    let changed = 0;

    if (mode === 'snap-bands') {
        geom.computeBoundingBox();
        const minY = geom.boundingBox.min.y;
        const maxY = geom.boundingBox.max.y;
        const span = Math.max(0.2, maxY - minY);
        const bandHeightMm = Math.max(0.8, span / 24);
        const numBands = Math.max(2, Math.ceil(span / bandHeightMm));
        const bandVotes = Array.from({ length: numBands }, () => new Float32Array(filamentSlots.length));

        const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pC = new THREE.Vector3();
        const ab = new THREE.Vector3(), ac = new THREE.Vector3(), cr = new THREE.Vector3();
        const triBand = new Int32Array(triCount);

        for (let t = 0; t < triCount; t++) {
            const i3 = t * 3;
            pA.fromBufferAttribute(pos, i3);
            pB.fromBufferAttribute(pos, i3 + 1);
            pC.fromBufferAttribute(pos, i3 + 2);
            const cy = (pA.y + pB.y + pC.y) / 3;
            ab.subVectors(pB, pA);
            ac.subVectors(pC, pA);
            cr.crossVectors(ab, ac);
            const area = Math.max(1e-5, 0.5 * cr.length());
            const b = Math.max(0, Math.min(numBands - 1, Math.floor((cy - minY) / bandHeightMm)));
            triBand[t] = b;
            const s = Math.max(0, Math.min(filamentSlots.length - 1, triangleColors[t] || 0));
            bandVotes[b][s] += area;
        }

        const bandWinner = new Int32Array(numBands);
        for (let b = 0; b < numBands; b++) {
            let bestS = 0, bestV = -1;
            for (let s = 0; s < filamentSlots.length; s++) {
                if (bandVotes[b][s] > bestV) { bestV = bandVotes[b][s]; bestS = s; }
            }
            bandWinner[b] = bestS;
        }

        for (let t = 0; t < triCount; t++) {
            const w = bandWinner[triBand[t]];
            if (triangleColors[t] !== w) {
                triangleColors[t] = w;
                changed++;
            }
        }
    } else {
        // FIXED: Uses real meshTopology.faceNeighbors & faceCount!
        if (!meshTopology || meshTopology.faceCount !== triCount) {
            if (typeof buildMeshTopology === 'function') meshTopology = buildMeshTopology(geom);
        }
        const adj = meshTopology ? (meshTopology.faceNeighbors || meshTopology.adj) : null;
        if (adj) {
            const nextColors = new Uint8Array(triangleColors);
            for (let pass = 0; pass < 3; pass++) {
                for (let t = 0; t < triCount; t++) {
                    const nbrs = adj[t];
                    if (!nbrs || nbrs.length < 2) continue;
                    const cur = nextColors[t];
                    let sameCount = 0;
                    const voteMap = new Map();
                    for (let k = 0; k < nbrs.length; k++) {
                        const nc = nextColors[nbrs[k]];
                        if (nc === cur) sameCount++;
                        voteMap.set(nc, (voteMap.get(nc) || 0) + 1);
                    }
                    if (sameCount <= 1 && nbrs.length >= 2) {
                        let bestC = cur, bestN = -1;
                        voteMap.forEach((cnt, col) => {
                            if (col !== cur && cnt > bestN) { bestN = cnt; bestC = col; }
                        });
                        if (bestC !== cur && bestN >= 2) {
                            nextColors[t] = bestC;
                            changed++;
                        }
                    }
                }
            }
            triangleColors.set(nextColors);
        }
    }

    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (changed > 0 && typeof commitHistory === 'function') commitHistory(false);
    refreshPurgeOptimizerReport();

    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    showToast(isFr
        ? `Purge optimisée : ${changed} faces nettoyées`
        : `Purge optimized: ${changed} faces aligned`
    );
}

// ==========================================
// 💸 #4 "AMS SWAP KILLER" — EXPENSIVE SPECKLE INSPECTOR & 1-CLICK FIXER
// ==========================================
let lastExpensiveSpeckles = [];

function scanExpensiveAMSSpeckles() {
    const outEl = document.getElementById('swap-killer-results');
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return [];
    const geom = currentMesh.geometry;
    const pos = geom.attributes.position;
    const triCount = Math.floor(pos.count / 3);
    if (!meshTopology || meshTopology.faceCount !== triCount) {
        meshTopology = buildMeshTopology(geom);
    }
    const adj = meshTopology.faceNeighbors;
    const fcent = meshTopology.faceCenters;

    geom.computeBoundingBox();
    const minY = geom.boundingBox.min.y;
    const spanY = Math.max(0.2, geom.boundingBox.max.y - minY);
    const layerH = parseFloat(document.getElementById('purge-layer-height')?.value || '0.2') || 0.2;
    const layerCount = Math.max(1, Math.min(2500, Math.ceil(spanY / layerH)));
    const actualLH = spanY / layerCount;

    // Count how many faces of each slot occupy each layer
    const layerSlotFaceCount = Array.from({ length: filamentSlots.length }, () => new Int32Array(layerCount));
    const triL0 = new Int32Array(triCount);
    const triL1 = new Int32Array(triCount);

    for (let t = 0; t < triCount; t++) {
        const i3 = t * 3;
        const y0 = pos.getY(i3), y1 = pos.getY(i3 + 1), y2 = pos.getY(i3 + 2);
        const lo = Math.min(y0, y1, y2) - minY;
        const hi = Math.max(y0, y1, y2) - minY;
        let l0 = Math.max(0, Math.min(layerCount - 1, Math.ceil(lo / actualLH - 0.5)));
        let l1 = Math.max(0, Math.min(layerCount - 1, Math.floor(hi / actualLH - 0.5)));
        if (l1 < l0) {
            l0 = l1 = Math.max(0, Math.min(layerCount - 1, Math.floor((lo + hi) * 0.5 / actualLH)));
        }
        triL0[t] = l0; triL1[t] = l1;
        const s = Math.max(0, Math.min(filamentSlots.length - 1, triangleColors[t] || 0));
        for (let l = l0; l <= l1; l++) layerSlotFaceCount[s][l]++;
    }

    // Extract connected same-color patches
    const visited = new Uint8Array(triCount);
    const q = new Int32Array(triCount);
    const maxPatchTris = Math.max(12, Math.min(240, Math.floor(triCount * 0.06)));
    const patches = [];

    for (let start = 0; start < triCount; start++) {
        if (visited[start]) continue;
        const slot = triangleColors[start];
        let head = 0, tail = 0;
        q[tail++] = start;
        visited[start] = 1;
        const tris = [];
        const borderVotes = new Map();
        let cx = 0, cy = 0, cz = 0;

        while (head < tail) {
            const f = q[head++];
            tris.push(f);
            cx += fcent[f * 3]; cy += fcent[f * 3 + 1]; cz += fcent[f * 3 + 2];
            const nbs = adj[f];
            for (let k = 0; k < nbs.length; k++) {
                const nb = nbs[k];
                const nbSlot = triangleColors[nb];
                if (nbSlot === slot) {
                    if (!visited[nb]) { visited[nb] = 1; q[tail++] = nb; }
                } else {
                    borderVotes.set(nbSlot, (borderVotes.get(nbSlot) || 0) + 1);
                }
            }
        }

        if (tris.length > maxPatchTris || borderVotes.size === 0) continue;

        let domSlot = slot, bestV = -1;
        borderVotes.forEach((cnt, s) => { if (cnt > bestV) { bestV = cnt; domSlot = s; } });
        if (domSlot === slot) continue;

        // Compute how many layers ONLY had `slot` because of THIS tiny patch!
        const patchLayerCounts = new Map();
        for (let i = 0; i < tris.length; i++) {
            const t = tris[i];
            for (let l = triL0[t]; l <= triL1[t]; l++) {
                patchLayerCounts.set(l, (patchLayerCounts.get(l) || 0) + 1);
            }
        }
        let swapsSaved = 0;
        patchLayerCounts.forEach((cnt, l) => {
            // Only saves a real AMS swap if removing `slot` from layer `l` actually eliminates `slot` AND `domSlot` is already on layer `l`!
            if (layerSlotFaceCount[slot][l] <= cnt && layerSlotFaceCount[domSlot][l] > 0) {
                swapsSaved++;
            }
        });

        if (swapsSaved > 0 || tris.length <= 8) {
            const estSwaps = Math.max(1, swapsSaved);
            patches.push({
                tris,
                slot,
                domSlot,
                swapsSaved: estSwaps,
                wasteGrams: +(estSwaps * getSwapFlushGrams(slot, domSlot)).toFixed(1),
                center: new THREE.Vector3(cx / tris.length, cy / tris.length, cz / tris.length)
            });
        }
    }

    patches.sort((a, b) => b.swapsSaved - a.swapsSaved || a.tris.length - b.tris.length);
    lastExpensiveSpeckles = patches.slice(0, 8);

    if (outEl) {
        const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
        if (lastExpensiveSpeckles.length === 0) {
            outEl.innerHTML = `<div style="font-size:0.75rem;color:#34d399;padding:8px;background:rgba(16,185,129,0.1);border-radius:8px;">${isFr ? '✅ Aucune micro-tache coûteuse détectée ! Votre peinture est super propre.' : '✅ Zero expensive stray speckles detected! Your paint job is super clean.'}</div>`;
        } else {
            outEl.innerHTML = lastExpensiveSpeckles.map((p, idx) => {
                const sName = _escHtml(filamentSlots[p.slot]?.name || `Slot #${p.slot + 1}`);
                const dName = _escHtml(filamentSlots[p.domSlot]?.name || `Slot #${p.domSlot + 1}`);
                const sCol = _escHtml(filamentSlots[p.slot]?.color || '#fff');
                return `
                    <div class="speckle-card">
                        <div style="display:flex;align-items:center;gap:6px;min-width:0;">
                            <span style="width:10px;height:10px;border-radius:50%;background:${sCol};flex-shrink:0;border:1px solid #fff;"></span>
                            <span style="font-size:0.73rem;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                <b>${p.tris.length} tris</b> (${sName} ➔ ${dName}) • <b style="color:#fbbf24;">-${p.swapsSaved} swaps (~${p.wasteGrams}g)</b>
                            </span>
                        </div>
                        <div style="display:flex;gap:4px;flex-shrink:0;">
                            <button class="btn-secondary" style="padding:2px 6px;font-size:0.68rem;" onclick="focusOnSpecklePatch(${idx})">👁</button>
                            <button class="btn-primary" style="padding:2px 8px;font-size:0.68rem;" onclick="fixSingleSpecklePatch(${idx})">Fix</button>
                        </div>
                    </div>
                `;
            }).join('') + `
                <button class="btn-action emerald-style" style="margin-top:6px;margin-bottom:0;" onclick="fixAllExpensiveSpeckles()">
                    ⚡ ${t('btnSwapKillerFixAll', 'Fix All Expensive Speckles')} (${lastExpensiveSpeckles.length})
                </button>
            `;
        }
    }
    return lastExpensiveSpeckles;
}

function focusOnSpecklePatch(idx) {
    const p = lastExpensiveSpeckles[idx];
    if (!p || !camera || !controls) return;
    closePurgeOptimizerModal();
    controls.target.copy(p.center);
    const dir = camera.position.clone().sub(controls.target).normalize();
    if (dir.lengthSq() < 0.01) dir.set(0.5, 0.4, 0.8).normalize();
    camera.position.copy(p.center).addScaledVector(dir, 24);
    controls.update();
    showToast(currentLang === 'fr'
        ? `Micro-zone localisée (${p.tris.length} tris, -${p.swapsSaved} changements AMS)`
        : `Located expensive speckle (${p.tris.length} tris, -${p.swapsSaved} AMS swaps)`);
}

function fixSingleSpecklePatch(idx) {
    const p = lastExpensiveSpeckles[idx];
    if (!p || !triangleColors) return;
    for (let i = 0; i < p.tris.length; i++) triangleColors[p.tris[i]] = p.domSlot;
    updateMeshVisualColors();
    commitHistory(false);
    refreshPurgeOptimizerReport();
    scanExpensiveAMSSpeckles();
    showToast(currentLang === 'fr' ? `Micro-zone corrigée (-${p.swapsSaved} purges) !` : `Speckle fixed (-${p.swapsSaved} swaps saved)!`);
}

function fixAllExpensiveSpeckles() {
    if (!lastExpensiveSpeckles.length || !triangleColors) return;
    let totalTris = 0;
    lastExpensiveSpeckles.forEach(p => {
        for (let i = 0; i < p.tris.length; i++) {
            triangleColors[p.tris[i]] = p.domSlot;
            totalTris++;
        }
    });
    updateMeshVisualColors();
    commitHistory(false);
    refreshPurgeOptimizerReport();
    scanExpensiveAMSSpeckles();
    showToast(currentLang === 'fr'
        ? `⚡ ${totalTris} triangles parasites nettoyés !`
        : `⚡ Cleaned ${totalTris} expensive speckle triangles!`);
}

// ==========================================
// PURGE HEATMAP OVERLAY
// ==========================================

function togglePurgeHeatmap(silent = false) {
    isShowingPurgeHeatmap = !isShowingPurgeHeatmap;
    const btn = document.getElementById('btn-purge-heatmap');
    if (btn) btn.classList.toggle('active', isShowingPurgeHeatmap);

    if (!currentMesh || !currentMesh.geometry) return;
    if (!isShowingPurgeHeatmap) {
        if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
        if (!silent) showToast(t('heatmapOff', 'Purge Heatmap off'));
        return;
    }

    if (typeof activePreflightMode !== 'undefined' && activePreflightMode !== 'none' && typeof setPreflightMode === 'function') {
        setPreflightMode('none', true);
    }

    const layerH = Math.max(0.08, Math.min(1.0, parseFloat(document.getElementById('purge-layer-height')?.value || '0.2') || 0.2));
    const report = analyzePrintForAxis(0, 1, 0, layerH);
    if (!report) return;

    const geom = currentMesh.geometry;
    const pos = geom.attributes.position;
    const colAttr = geom.attributes.color;
    if (!pos || !colAttr) return;
    const triCount = Math.floor(pos.count / 3);

    const cLow = new THREE.Color('#10B981');  // 1 color = zero swaps
    const cMed = new THREE.Color('#F59E0B');  // 2 colors = moderate
    const cHigh = new THREE.Color('#EF4444'); // 3+ colors = hot purge zone

    for (let t = 0; t < triCount; t++) {
        const i3 = t * 3;
        const cy = (pos.getY(i3) + pos.getY(i3 + 1) + pos.getY(i3 + 2)) / 3;
        const l = Math.max(0, Math.min(report.layerCount - 1, Math.floor((cy - report.minH) / report.actualLayerH)));
        const nColors = report.layerUniqueColors[l] || 1;
        const col = nColors >= 3 ? cHigh : (nColors === 2 ? cMed : cLow);
        for (let v = 0; v < 3; v++) {
            colAttr.setXYZ(i3 + v, col.r, col.g, col.b);
        }
    }
    colAttr.updateRange = { offset: 0, count: -1 };
    colAttr.needsUpdate = true;
    if (typeof requestRender === 'function') requestRender();
    if (!silent) showToast(t('heatmapOn', 'Purge Heatmap: Green=1 color, Amber=2, Red=3+ swaps/layer'));
}

// ==========================================
// INTERACTIVE Z-SLICE LAYER SCRUBBER & v5.0 Z-SWAP SPECTRUM TIMELINE
// ==========================================

function renderZSwapSpectrumBar(analysis) {
    const cvs = document.getElementById('z-swap-spectrum-canvas');
    if (!cvs || !analysis || !analysis.layerUniqueColors) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    const w = cvs.width, h = cvs.height;
    ctx.clearRect(0, 0, w, h);
    const nLayers = analysis.layerCount || 1;
    for (let y = 0; y < h; y++) {
        // Top of bar = top layer (maxY), Bottom = layer 0 (bed)
        const ratio = 1 - y / Math.max(1, h - 1);
        const l = Math.max(0, Math.min(nLayers - 1, Math.floor(ratio * nLayers)));
        const cCount = analysis.layerUniqueColors[l] || 1;
        const swaps = analysis.layerSwapCounts ? analysis.layerSwapCounts[l] : (cCount - 1);
        if (cCount >= 3 || swaps >= 2) ctx.fillStyle = '#EF4444';
        else if (cCount === 2 || swaps === 1) ctx.fillStyle = '#F59E0B';
        else ctx.fillStyle = '#10B981';
        ctx.fillRect(0, y, w, 1);
    }
    // Highlight current slice position
    const curY = Math.round((1 - layerSliceRatio) * (h - 1));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, Math.max(0, curY - 1), w, 2);
}

function killSwapAtCurrentSliceLayer() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;
    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    const geom = currentMesh.geometry;
    geom.computeBoundingBox();
    const minY = geom.boundingBox.min.y;
    const span = Math.max(0.2, geom.boundingBox.max.y - minY);
    const layerH = Math.max(0.08, Math.min(1.0, parseFloat(document.getElementById('purge-layer-height')?.value || '0.2') || 0.2));
    const totalLayers = Math.max(1, Math.min(2500, Math.ceil(span / layerH)));
    const actualLH = span / totalLayers;

    // Pick either the currently sliced layer OR the hottest multi-color peak layer if scrubber is at 100%
    const report = analyzePrintForAxis(0, 1, 0, layerH);
    if (!report) return;
    let targetLayer = Math.max(0, Math.min(totalLayers - 1, Math.floor(layerSliceRatio * totalLayers)));
    if (layerSliceRatio >= 0.99 || (report.layerUniqueColors[targetLayer] || 1) <= 1) {
        let bestL = -1, bestC = 1;
        for (let l = 0; l < report.layerCount; l++) {
            const c = report.layerUniqueColors[l] || 1;
            if (c > bestC) { bestC = c; bestL = l; }
        }
        if (bestL < 0) {
            showToast(isFr ? '✅ Aucune couche multicouleur à simplifier !' : '✅ Zero multi-color swap bands to merge!');
            return;
        }
        targetLayer = bestL;
        setLayerSliceRatio((targetLayer + 0.5) / totalLayers);
        const sl = document.getElementById('layer-scrubber-slider');
        if (sl) sl.value = layerSliceRatio.toFixed(3);
    }

    // Merge ALL unlocked minority faces whose Y-extent intersects [targetLayer-2 .. targetLayer+2]
    // (including tall vertical triangles spanning that slice plane) so clicking Kill visibly eliminates AMS swaps!
    const bandLo = minY + Math.max(0, targetLayer - 2) * actualLH;
    const bandHi = minY + Math.min(totalLayers, targetLayer + 3) * actualLH;
    const pos = geom.attributes.position;
    const triCount = triangleColors.length;
    const bandFaces = [];
    const slotCounts = new Int32Array(filamentSlots.length);

    for (let f = 0; f < triCount; f++) {
        const i3 = f * 3;
        const y0 = pos.getY(i3), y1 = pos.getY(i3 + 1), y2 = pos.getY(i3 + 2);
        const triLo = y0 < y1 ? (y0 < y2 ? y0 : y2) : (y1 < y2 ? y1 : y2);
        const triHi = y0 > y1 ? (y0 > y2 ? y0 : y2) : (y1 > y2 ? y1 : y2);
        if (triHi >= bandLo && triLo <= bandHi) {
            const s = triangleColors[f] || 0;
            bandFaces.push(f);
            if (s < slotCounts.length) slotCounts[s]++;
        }
    }
    if (bandFaces.length === 0) return;

    let domSlot = 0, domCount = -1;
    let minSlot = -1, minCount = Infinity;
    for (let s = 0; s < slotCounts.length; s++) {
        if (slotCounts[s] > domCount) { domCount = slotCounts[s]; domSlot = s; }
        if (slotCounts[s] > 0 && slotCounts[s] < minCount && !(filamentSlots[s] && filamentSlots[s].locked)) {
            minCount = slotCounts[s];
            minSlot = s;
        }
    }
    if (minSlot < 0 || minSlot === domSlot) {
        showToast(isFr ? 'Cette couche est déjà monochrome (ou protégée par verrou).' : 'This layer is already single-color (or slot-locked).');
        return;
    }

    const beforeSwaps = report.totalSwaps;
    let changed = 0;
    for (let i = 0; i < bandFaces.length; i++) {
        const f = bandFaces[i];
        if (triangleColors[f] === minSlot) {
            triangleColors[f] = domSlot;
            changed++;
        }
    }
    let afterReport = analyzePrintForAxis(0, 1, 0, layerH);
    // If that layer had 3+ colors and removing just 1 minority slot left the same swap count, unify remaining unlocked colors in this band
    if (afterReport && afterReport.totalSwaps >= beforeSwaps) {
        for (let i = 0; i < bandFaces.length; i++) {
            const f = bandFaces[i];
            const s = triangleColors[f];
            if (s !== domSlot && !(filamentSlots[s] && filamentSlots[s].locked)) {
                triangleColors[f] = domSlot;
                changed++;
            }
        }
        afterReport = analyzePrintForAxis(0, 1, 0, layerH);
    }
    if (changed > 0) {
        if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
        if (typeof commitHistory === 'function') commitHistory(false);
        const saved = Math.max(0, beforeSwaps - (afterReport ? afterReport.totalSwaps : beforeSwaps));
        showToast(isFr
            ? `⚡ Bande couche #${targetLayer + 1} nettoyée (${changed} faces fusionnées, -${saved} chang. AMS) !`
            : `⚡ Layer #${targetLayer + 1} swap band merged (${changed} faces, -${saved} AMS swaps)!`);
    }
}

function updateLayerScrubberBounds() {
    if (!currentMesh || !currentMesh.geometry) return;
    currentMesh.geometry.computeBoundingBox();
    const minY = currentMesh.geometry.boundingBox.min.y;
    const maxY = currentMesh.geometry.boundingBox.max.y;
    const span = Math.max(0.2, maxY - minY);
    const layerH = Math.max(0.08, Math.min(1.0, parseFloat(document.getElementById('purge-layer-height')?.value || '0.2') || 0.2));
    const totalLayers = Math.max(1, Math.min(2500, Math.ceil(span / layerH)));
    const currentY = minY + span * layerSliceRatio;
    const curLayer = Math.max(1, Math.min(totalLayers, Math.round(totalLayers * layerSliceRatio)));
    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');

    layerSlicePlane.constant = currentY + 0.01;
    const label = document.getElementById('layer-scrubber-label');
    if (label) {
        label.textContent = layerSliceRatio >= 0.999
            ? (isFr ? `${totalLayers} c. (${span.toFixed(0)}mm)` : `${totalLayers}L (${span.toFixed(0)}mm)`)
            : (isFr ? `C.${curLayer}/${totalLayers}` : `L${curLayer}/${totalLayers}`);
        label.title = layerSliceRatio >= 0.999
            ? (isFr ? `Toutes ${totalLayers} couches (${span.toFixed(1)}mm)` : `All ${totalLayers} layers (${span.toFixed(1)}mm)`)
            : (isFr ? `Couche ${curLayer}/${totalLayers} (${(currentY - minY).toFixed(1)}mm)` : `Layer ${curLayer}/${totalLayers} (${(currentY - minY).toFixed(1)}mm)`);
    }
    if (_lastAxisAnalysis) renderZSwapSpectrumBar(_lastAxisAnalysis);
}

function _applyClippingToMultiCopies(planes, toggled) {
    if (typeof multiCopyGroup === 'undefined' || !multiCopyGroup) return;
    multiCopyGroup.traverse((o) => {
        if (o && o.isMesh && o.material) {
            o.material.clippingPlanes = planes;
            if (toggled) o.material.needsUpdate = true;
        }
    });
}

function setLayerSliceRatio(val) {
    const parsed = parseFloat(val);
    if (isNaN(parsed)) return;
    layerSliceRatio = Math.max(0.005, Math.min(1.0, parsed));
    if (!currentMesh || !currentMesh.material) return;

    const enableClip = layerSliceRatio < 0.999;
    const wasEnabled = !!(currentMesh.material.clippingPlanes && currentMesh.material.clippingPlanes.length > 0);
    const toggled = (enableClip !== wasEnabled);
    isLayerScrubberActive = enableClip;
    if (renderer) renderer.localClippingEnabled = true;

    updateLayerScrubberBounds();
    const planes = enableClip ? [layerSlicePlane] : null;
    currentMesh.material.clippingPlanes = planes;
    currentMesh.material.side = THREE.DoubleSide;
    // ONLY recompile WebGL PBR shader when clipping toggles ON <-> OFF (zero stutter while dragging!)
    if (toggled) currentMesh.material.needsUpdate = true;
    _applyClippingToMultiCopies(planes, toggled);
    if (typeof requestRender === 'function') requestRender();
}

function layerScrubberReset() {
    layerSliceRatio = 1.0;
    isLayerScrubberActive = false;
    const slider = document.getElementById('layer-scrubber-slider');
    if (slider) slider.value = 1;
    if (currentMesh && currentMesh.material) {
        const hadClip = !!(currentMesh.material.clippingPlanes && currentMesh.material.clippingPlanes.length > 0);
        currentMesh.material.clippingPlanes = null;
        currentMesh.material.side = THREE.DoubleSide;
        if (hadClip) currentMesh.material.needsUpdate = true;
        _applyClippingToMultiCopies(null, hadClip);
    }
    updateLayerScrubberBounds();
    if (typeof requestRender === 'function') requestRender();
}

// ==========================================
// COLOR BY NUMBERS 3D OVERLAY (CACHED ISLANDS, ZERO 60FPS DOM THRASHING!)
// ==========================================
let cbnDirty = true;
let cbnCachedMarkers = []; // [{ slot, pos: Vector3, el: HTMLElement }]
let lastCbnCamKey = '';

function markCbnDirty() {
    cbnDirty = true;
    if (isColorByNumbersActive) renderColorByNumbersBar();
}

function renderColorByNumbersBar() {
    const bar = document.getElementById('color-by-numbers-bar');
    if (!bar) return;
    if (!isColorByNumbersActive) {
        bar.style.display = 'none';
        return;
    }
    bar.style.display = 'flex';
    bar.innerHTML = filamentSlots.map((slot, s) => `
        <button class="cbn-pill ${s === activeSlotIndex ? 'active' : ''}" onclick="selectSlot(${s}); renderColorByNumbersBar();">
            <span class="cbn-num">#${s + 1}</span>
            <span class="cbn-dot" style="background:${_escHtml(slot.color)};"></span>
            <span>${_escHtml(slot.name)}</span>
        </button>
    `).join('');
}

function clearColorByNumbers() {
    cbnCachedMarkers = [];
    lastCbnCamKey = '';
    const container = document.getElementById('cbn-overlay-container');
    if (container) container.innerHTML = '';
    const bar = document.getElementById('color-by-numbers-bar');
    if (bar) bar.style.display = 'none';
}

function toggleColorByNumbers() {
    isColorByNumbersActive = !isColorByNumbersActive;
    const btn = document.getElementById('btn-cbn');
    if (btn) btn.classList.toggle('active', isColorByNumbersActive);

    if (!isColorByNumbersActive) {
        clearColorByNumbers();
        return;
    }
    cbnDirty = true;
    renderColorByNumbersBar();
    updateColorByNumbersOverlay();
    showToast(t('cbnActive', 'Color-by-Numbers guide enabled'));
}

function rebuildCbnMarkers() {
    const container = document.getElementById('cbn-overlay-container');
    if (!container || !currentMesh || !triangleColors) return;
    container.innerHTML = '';
    cbnCachedMarkers = [];
    const geom = currentMesh.geometry;
    const triCount = triangleColors.length;
    if (!meshTopology || meshTopology.faceCount !== triCount) {
        meshTopology = buildMeshTopology(geom);
    }

    // Place marker at the largest connected island of each used slot (never floating in empty space!)
    const visited = new Uint8Array(triCount);
    const q = new Int32Array(triCount);
    const bestIslandPerSlot = new Map();
    const adj = meshTopology.faceNeighbors;
    const fc = meshTopology.faceCenters;

    for (let f = 0; f < triCount; f++) {
        if (visited[f]) continue;
        const slot = triangleColors[f];
        let head = 0, tail = 0;
        q[tail++] = f;
        visited[f] = 1;
        let sx = 0, sy = 0, sz = 0, cnt = 0;
        while (head < tail) {
            const cur = q[head++];
            sx += fc[cur * 3]; sy += fc[cur * 3 + 1]; sz += fc[cur * 3 + 2]; cnt++;
            const nbs = adj[cur];
            for (let k = 0; k < nbs.length; k++) {
                const nb = nbs[k];
                if (!visited[nb] && triangleColors[nb] === slot) {
                    visited[nb] = 1;
                    q[tail++] = nb;
                }
            }
        }
        const prev = bestIslandPerSlot.get(slot);
        if (!prev || cnt > prev.cnt) {
            bestIslandPerSlot.set(slot, { cnt, pos: new THREE.Vector3(sx / cnt, sy / cnt, sz / cnt) });
        }
    }

    bestIslandPerSlot.forEach((info, s) => {
        const slotObj = filamentSlots[s];
        if (!slotObj) return;
        const el = document.createElement('div');
        el.className = 'cbn-num';
        el.style.borderColor = slotObj.color;
        el.textContent = String(s + 1);
        el.title = `#${s + 1} ${slotObj.name}`;
        el.onclick = () => { selectSlot(s); renderColorByNumbersBar(); };
        container.appendChild(el);
        cbnCachedMarkers.push({ slot: s, pos: info.pos, el });
    });

    cbnDirty = false;
    lastCbnCamKey = '';
}

function updateColorByNumbersOverlay() {
    if (!isColorByNumbersActive || !currentMesh || !camera || !renderer) return;
    if (cbnDirty) rebuildCbnMarkers();
    if (cbnCachedMarkers.length === 0) return;

    const rect = renderer.domElement.getBoundingClientRect();
    const m = camera.matrixWorldInverse.elements;
    const camKey = `${m[0].toFixed(3)},${m[5].toFixed(3)},${m[12].toFixed(2)},${m[13].toFixed(2)},${m[14].toFixed(2)},${Math.round(rect.width)}x${Math.round(rect.height)}`;
    if (camKey === lastCbnCamKey) return;
    lastCbnCamKey = camKey;

    const v = new THREE.Vector3();
    for (let i = 0; i < cbnCachedMarkers.length; i++) {
        const mk = cbnCachedMarkers[i];
        v.copy(mk.pos).applyMatrix4(currentMesh.matrixWorld).project(camera);
        if (v.z > 1 || v.z < -1) {
            mk.el.style.display = 'none';
            continue;
        }
        const x = (v.x * 0.5 + 0.5) * rect.width;
        const y = (-v.y * 0.5 + 0.5) * rect.height;
        mk.el.style.display = 'flex';
        mk.el.style.left = `${x.toFixed(1)}px`;
        mk.el.style.top = `${y.toFixed(1)}px`;
    }
}

// ==========================================
// HEIGHT GRADIENT AUTO-COLOR MODAL (WITH POPULATED DROPDOWNS & LIVE PREVIEW!)
// ==========================================
let heightPreviewRaf = null;

function openHeightColorModal() {
    const modal = document.getElementById('height-color-modal');
    if (!modal) return;
    if (!currentMesh) { showToast(t('aiNoModel', 'Load a 3D model first.')); return; }
    if (typeof populateSlotDropdowns === 'function') populateSlotDropdowns();
    modal.classList.add('open');
    previewHeightGradient();
}

function closeHeightColorModal() {
    if (heightPreviewRaf) cancelAnimationFrame(heightPreviewRaf);
    const modal = document.getElementById('height-color-modal');
    if (modal) modal.classList.remove('open');
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
}

function previewHeightGradient() {
    if (!currentMesh || !currentMesh.geometry) return;
    const ratio = parseFloat(document.getElementById('height-split-ratio')?.value || '0.5');
    const geom = currentMesh.geometry;
    geom.computeBoundingBox();
    const minY = geom.boundingBox.min.y;
    const spanY = Math.max(1e-4, geom.boundingBox.max.y - minY);
    const lbl = document.getElementById('val-height-split');
    if (lbl) lbl.textContent = `${Math.round(ratio * 100)}% (${(spanY * ratio).toFixed(1)} mm)`;

    if (heightPreviewRaf) cancelAnimationFrame(heightPreviewRaf);
    heightPreviewRaf = requestAnimationFrame(() => {
        heightPreviewRaf = null;
        const modal = document.getElementById('height-color-modal');
        if (!modal || !modal.classList.contains('open') || !currentMesh || !currentMesh.geometry) return;
        const curGeom = currentMesh.geometry;
        const bottomRaw = parseInt(document.getElementById('height-bottom-slot')?.value, 10);
        const topRaw = parseInt(document.getElementById('height-top-slot')?.value, 10);
        const bottomSlot = isNaN(bottomRaw) ? 0 : bottomRaw;
        const topSlot = isNaN(topRaw) ? Math.min(1, filamentSlots.length - 1) : topRaw;
        const rgbBot = slotRgbFloats[bottomSlot] || slotRgbFloats[0];
        const rgbTop = slotRgbFloats[topSlot] || slotRgbFloats[0];

        const pos = curGeom.attributes.position;
        const colorAttr = curGeom.attributes.color;
        if (!pos || !colorAttr) return;
        const colArr = colorAttr.array;
        const triCount = Math.floor(pos.count / 3);

        for (let t = 0; t < triCount; t++) {
            const i3 = t * 3;
            const cy = (pos.getY(i3) + pos.getY(i3 + 1) + pos.getY(i3 + 2)) / 3;
            const rel = (cy - minY) / spanY;
            const rgb = rel >= ratio ? rgbTop : rgbBot;
            const base = t * 9;
            colArr[base] = rgb[0]; colArr[base + 1] = rgb[1]; colArr[base + 2] = rgb[2];
            colArr[base + 3] = rgb[0]; colArr[base + 4] = rgb[1]; colArr[base + 5] = rgb[2];
            colArr[base + 6] = rgb[0]; colArr[base + 7] = rgb[1]; colArr[base + 8] = rgb[2];
        }
        colorAttr.updateRange = { offset: 0, count: -1 };
        colorAttr.needsUpdate = true;
        if (typeof requestRender === 'function') requestRender();
    });
}

function applyHeightGradient() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;
    const bottomRaw = parseInt(document.getElementById('height-bottom-slot')?.value, 10);
    const topRaw = parseInt(document.getElementById('height-top-slot')?.value, 10);
    const bottomSlot = Math.max(0, Math.min(filamentSlots.length - 1, isNaN(bottomRaw) ? 0 : bottomRaw));
    const topSlot = Math.max(0, Math.min(filamentSlots.length - 1, isNaN(topRaw) ? Math.min(1, filamentSlots.length - 1) : topRaw));
    const ratio = parseFloat(document.getElementById('height-split-ratio')?.value || '0.5');

    let geom = currentMesh.geometry;
    geom.computeBoundingBox();
    const minY = geom.boundingBox.min.y;
    const spanY = Math.max(1e-4, geom.boundingBox.max.y - minY);
    const cutY = minY + spanY * ratio;

    // LASER-CRISP PLANE CUT: split triangles crossing cutY so horizontal color bands have ZERO sawtooth zig-zags!
    let didCut = false;
    if (typeof splitMeshAlongPlanesBatch === 'function' && ratio > 0.01 && ratio < 0.99) {
        didCut = splitMeshAlongPlanesBatch([{ nx: 0, ny: 1, nz: 0, d: cutY }], true);
        geom = currentMesh.geometry;
    }

    const pos = geom.attributes.position;
    const triCount = Math.floor(pos.count / 3);
    for (let t = 0; t < triCount; t++) {
        const existingSlot = triangleColors[t] || 0;
        if (filamentSlots[existingSlot] && filamentSlots[existingSlot].locked) continue;
        const i3 = t * 3;
        const cy = (pos.getY(i3) + pos.getY(i3 + 1) + pos.getY(i3 + 2)) / 3;
        triangleColors[t] = cy >= cutY ? topSlot : bottomSlot;
    }

    if (heightPreviewRaf) { cancelAnimationFrame(heightPreviewRaf); heightPreviewRaf = null; }
    const modal = document.getElementById('height-color-modal');
    if (modal) modal.classList.remove('open');
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (typeof commitHistory === 'function') commitHistory(didCut);
    showToast(t('heightApplied', 'Height layer split applied!'));
}

// ==========================================
// LOADED SPOOLS FILTER (TRUE PERCEPTUAL CIELAB MATCHING!)
// ==========================================

function openLoadedSpoolsModal() {
    const modal = document.getElementById('loaded-spools-modal');
    const list = document.getElementById('loaded-spools-list');
    if (!modal || !list) return;

    list.innerHTML = filamentSlots.map((slot, i) => {
        const checked = !loadedSpoolsIndices || loadedSpoolsIndices.has(i) ? 'checked' : '';
        return `
            <label style="display:flex;align-items:center;gap:8px;padding:6px;background:rgba(255,255,255,0.04);border-radius:8px;cursor:pointer;">
                <input type="checkbox" class="spool-checkbox" value="${i}" ${checked}>
                <span style="width:14px;height:14px;border-radius:4px;background:${_escHtml(slot.color)};border:1px solid rgba(255,255,255,0.3);"></span>
                <span style="font-size:0.82rem;">${i + 1}. ${_escHtml(slot.name)}</span>
            </label>
        `;
    }).join('');
    modal.classList.add('open');
}

function closeLoadedSpoolsModal() {
    const modal = document.getElementById('loaded-spools-modal');
    if (modal) modal.classList.remove('open');
}

function applyLoadedSpoolsRemap() {
    const boxes = Array.from(document.querySelectorAll('.spool-checkbox'));
    const allowed = boxes.filter(b => b.checked).map(b => parseInt(b.value, 10));
    if (allowed.length === 0) {
        const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
        showToast(isFr ? 'Sélectionnez au moins 1 bobine chargée' : 'Select at least 1 loaded spool');
        return;
    }
    loadedSpoolsIndices = new Set(allowed);

    if (currentMesh && triangleColors) {
        const remap = new Int32Array(filamentSlots.length);
        for (let s = 0; s < filamentSlots.length; s++) {
            if (loadedSpoolsIndices.has(s)) {
                remap[s] = s;
            } else if (typeof findClosestSlotPerceptual === 'function' && slotRgbFloats[s]) {
                // FIXED: Actually uses perceptual CIELAB matching among allowed spools!
                const rgb = slotRgbFloats[s];
                remap[s] = findClosestSlotPerceptual(rgb[0], rgb[1], rgb[2], allowed);
            } else {
                remap[s] = allowed[0];
            }
        }
        for (let t = 0; t < triangleColors.length; t++) {
            triangleColors[t] = remap[triangleColors[t]] ?? allowed[0];
        }
        if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
        if (typeof commitHistory === 'function') commitHistory(false);
    }

    closeLoadedSpoolsModal();
    showToast(translations[currentLang]?.toastSpoolsRemapped || `Remapped colors to ${allowed.length} loaded AMS spools`);
}
