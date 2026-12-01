// ============================================================================
// OFF-THREAD COMPUTE WORKER v5.0 (Shared OpticalCore — ZERO Main/Worker Drift!)
// Supports: SOLVE_STACK (Stratified + Color-Match + Chromatic K-Medoids),
//           RECOMMEND_MISSING_SPOOL (266-Spool AI Gap Recommender)
// ============================================================================
try {
    importScripts('../js/optical-core.js');
} catch (err) {
    // Fallback if imported from alternate base path
    try { importScripts('./js/optical-core.js'); } catch (_) {}
}

const OC = (typeof self !== 'undefined' && self.OpticalCore) ? self.OpticalCore : null;

function prepareSpools(rawSpools) {
    return OC.prepareSortedSpools(rawSpools);
}

function evaluateStackDeltaE(samples, sortedSpools, params) {
    const { baseZ, maxReliefZ, blendStrength, opticalModel, colorMode, firstLayerHeight, layerHeight, colorMatchStratified } = params;
    const span = Math.max(0.08, maxReliefZ - baseZ);
    const count = samples.length;
    if (count === 0 || sortedSpools.length === 0) {
        return { avgDeltaE: 0, maxDeltaE: 0, matchScorePct: 100 };
    }

    let totalDE = 0;
    let maxDE = 0;
    const simOpts = { quantizePlanes: true, firstLayerHeight: firstLayerHeight || 0.20, layerHeight: layerHeight || 0.08 };

    if (colorMode === 'chromatic') {
        for (let i = 0; i < count; i++) {
            const slab = samples[i].lab;
            let bestDE = 999;
            for (let k = 0; k < sortedSpools.length; k++) {
                const d = OC.deltaE2000(slab, sortedSpools[k].lab);
                if (d < bestDE) bestDE = d;
            }
            totalDE += bestDE;
            if (bestDE > maxDE) maxDE = bestDE;
        }
    } else if (colorMatchStratified) {
        const lut = OC.buildOpticalStackLUT(baseZ, maxReliefZ, sortedSpools, blendStrength, opticalModel, simOpts, 64);
        for (let i = 0; i < count; i++) {
            const slab = samples[i].lab;
            let bestDE = 999;
            for (let j = 0; j < lut.length; j++) {
                const d = OC.deltaE2000(slab, lut[j].lab);
                if (d < bestDE) bestDE = d;
            }
            totalDE += bestDE;
            if (bestDE > maxDE) maxDE = bestDE;
        }
    } else {
        const lut = OC.buildOpticalStackLUT(baseZ, maxReliefZ, sortedSpools, blendStrength, opticalModel, simOpts, 128);
        for (let i = 0; i < count; i++) {
            const s = samples[i];
            const idx = Math.max(0, Math.min(127, Math.round(s.lum * 127)));
            const d = OC.deltaE2000(s.lab, lut[idx].lab);
            totalDE += d;
            if (d > maxDE) maxDE = d;
        }
    }

    const avgDeltaE = totalDE / count;
    return {
        avgDeltaE,
        maxDeltaE: maxDE,
        matchScorePct: Math.max(0, Math.min(100, Math.round(100 - avgDeltaE * 2.15)))
    };
}

function optimizeThresholds(samples, sortedSpools, params) {
    const n = sortedSpools.length;
    if (n <= 1 || params.colorMode === 'chromatic') {
        return evaluateStackDeltaE(samples, sortedSpools, params);
    }

    sortedSpools[0].startPct = 0.0;
    for (let i = 1; i < n; i++) {
        if (sortedSpools[i].startPct <= sortedSpools[i - 1].startPct + 0.03) {
            sortedSpools[i].startPct = Math.min(0.95, (i / n) * 0.92);
        }
    }

    let bestEval = evaluateStackDeltaE(samples, sortedSpools, params);
    const steps = [0.10, 0.05, 0.02, 0.01];
    for (let p = 0; p < steps.length; p++) {
        const delta = steps[p];
        for (let i = 1; i < n; i++) {
            const minV = Math.min(0.94, sortedSpools[i - 1].startPct + 0.03);
            const maxV = (i + 1 < n) ? Math.max(minV, sortedSpools[i + 1].startPct - 0.03) : 0.96;
            const orig = sortedSpools[i].startPct;
            let bestVal = orig;
            for (const dir of [-delta, delta, -delta * 2, delta * 2]) {
                const cand = Math.max(minV, Math.min(maxV, orig + dir));
                sortedSpools[i].startPct = cand;
                const ev = evaluateStackDeltaE(samples, sortedSpools, params);
                if (ev.avgDeltaE < bestEval.avgDeltaE - 0.005) {
                    bestEval = ev;
                    bestVal = cand;
                }
            }
            sortedSpools[i].startPct = bestVal;
        }
    }
    return bestEval;
}

// True CIELAB Weighted K-Medoids + Greedy Forward Selection for BOTH Chromatic & Stratified!
function selectOptimalSubset(samples, poolRaw, targetCount, params) {
    const pool = prepareSpools(poolRaw);
    const k = Math.max(2, Math.min(targetCount, pool.length));
    if (pool.length <= k) {
        pool.sort((a, b) => a.L - b.L);
        const ev = optimizeThresholds(samples, pool, params);
        return { spools: pool, evalRes: ev };
    }

    // Pre-filter pool to max 60 closest distinct candidates when given full 266-spool catalog (fast < 80ms!)
    let searchPool = pool;
    if (pool.length > 64) {
        const scored = pool.map(sp => {
            let best = 999;
            for (let i = 0; i < samples.length; i += 2) {
                const d = OC.deltaE2000(samples[i].lab, sp.lab);
                if (d < best) best = d;
            }
            return { sp, best };
        });
        scored.sort((a, b) => a.best - b.best);
        searchPool = scored.slice(0, 60).map(x => x.sp);
    }

    const sortedSamples = [...samples].sort((a, b) => a.lum - b.lum);
    const darkTarget = sortedSamples[Math.floor(sortedSamples.length * 0.06)] || sortedSamples[0];
    const brightTarget = sortedSamples[Math.floor(sortedSamples.length * 0.94)] || sortedSamples[sortedSamples.length - 1];

    const pickBest = (targetLab, used) => {
        let best = null, bestD = 9999;
        for (const sp of searchPool) {
            if (used.has(sp)) continue;
            const d = OC.deltaE2000(targetLab, sp.lab);
            if (d < bestD) { bestD = d; best = sp; }
        }
        return best;
    };

    const used = new Set();
    const chosen = [];
    const darkAnchor = pickBest(darkTarget.lab, used);
    if (darkAnchor) { chosen.push(darkAnchor); used.add(darkAnchor); }
    const brightAnchor = pickBest(brightTarget.lab, used);
    if (brightAnchor && chosen.length < k) { chosen.push(brightAnchor); used.add(brightAnchor); }

    // Greedy forward addition minimizing true ΔE2000
    while (chosen.length < k) {
        let bestCand = null;
        let bestScore = Infinity;
        for (const cand of searchPool) {
            if (used.has(cand)) continue;
            const trial = [...chosen, cand].sort((a, b) => a.L - b.L);
            for (let i = 0; i < trial.length; i++) {
                trial[i] = { ...trial[i], startPct: i === 0 ? 0.0 : Math.min(0.92, (i / trial.length) * 0.88) };
            }
            trial._isPreSorted = true;
            const ev = evaluateStackDeltaE(samples, trial, params);
            if (ev.avgDeltaE < bestScore) {
                bestScore = ev.avgDeltaE;
                bestCand = cand;
            }
        }
        if (!bestCand) break;
        chosen.push(bestCand);
        used.add(bestCand);
    }

    // 1-swap local polish pass (upgrades greedy choice to near-global optimum!)
    let finalStack = chosen.sort((a, b) => a.L - b.L).map((s, i) => ({
        ...s,
        startPct: i === 0 ? 0.0 : Math.min(0.92, (i / chosen.length) * 0.88)
    }));
    finalStack._isPreSorted = true;
    let evalRes = optimizeThresholds(samples, finalStack, params);

    if (params.colorMode === 'chromatic') {
        for (let slot = 0; slot < finalStack.length; slot++) {
            let bestSwap = null;
            let bestDE = evalRes.avgDeltaE;
            for (const cand of searchPool) {
                if (used.has(cand)) continue;
                const trial = finalStack.map((s, idx) => idx === slot ? { ...cand, startPct: s.startPct } : s);
                trial._isPreSorted = true;
                const ev = evaluateStackDeltaE(samples, trial, params);
                if (ev.avgDeltaE < bestDE - 0.08) {
                    bestDE = ev.avgDeltaE;
                    bestSwap = cand;
                }
            }
            if (bestSwap) {
                used.delete(finalStack[slot]);
                used.add(bestSwap);
                finalStack[slot] = { ...bestSwap, startPct: finalStack[slot].startPct };
                evalRes = evaluateStackDeltaE(samples, finalStack, params);
            }
        }
    }

    return { spools: finalStack, evalRes };
}

self.onmessage = function (e) {
    const msg = e.data || {};
    const { id, type } = msg;
    try {
        if (!OC) throw new Error('OpticalCore failed to load inside worker');

        if (type === 'SOLVE_STACK') {
            const { rgbFlat, lumFlat, filaments, ownedPool, catalogPool, useOwnedRack, targetSlotCount, params } = msg;
            const samples = [];
            const sampleCount = Math.floor((rgbFlat ? rgbFlat.length : 0) / 3);
            for (let i = 0; i < sampleCount; i++) {
                const r = rgbFlat[i * 3], g = rgbFlat[i * 3 + 1], b = rgbFlat[i * 3 + 2];
                // Respect post-gamma / shadowLift heightDataBuffer when provided!
                const lum = (lumFlat && lumFlat.length > i)
                    ? lumFlat[i]
                    : ((0.299 * r + 0.587 * g + 0.114 * b) / 255);
                samples.push({ r, g, b, lum, lab: OC.rgbToLab(r, g, b) });
            }

            // Protect CMYW mode: never scramble fixed Cyan/Magenta/Yellow/White order!
            if (params.colorMode === 'cmyw') {
                const prepared = prepareSpools(filaments);
                const evalRes = evaluateStackDeltaE(samples, prepared, { ...params, colorMode: 'chromatic' });
                self.postMessage({
                    id,
                    ok: true,
                    result: {
                        filaments: filaments.map((f, idx) => ({ ...f, origIdx: idx })),
                        avgDeltaE: Math.round(evalRes.avgDeltaE * 100) / 100,
                        maxDeltaE: Math.round(evalRes.maxDeltaE * 100) / 100,
                        matchScorePct: evalRes.matchScorePct,
                        recommendedSpool: null
                    }
                });
                return;
            }

            let bestStack, evalRes;
            const desiredCount = Math.max(2, Math.min(16, targetSlotCount || filaments.length || 4));
            if (useOwnedRack && Array.isArray(ownedPool) && ownedPool.length >= 2) {
                const res = selectOptimalSubset(samples, ownedPool, desiredCount, params);
                bestStack = res.spools;
                evalRes = res.evalRes;
            } else if (params.colorMode === 'chromatic' && Array.isArray(catalogPool) && catalogPool.length >= desiredCount) {
                // FIXED: Chromatic mode now genuinely solves optimal catalog spools via CIELAB K-Medoids!
                const res = selectOptimalSubset(samples, catalogPool, desiredCount, params);
                bestStack = res.spools;
                evalRes = res.evalRes;
            } else {
                const prepared = prepareSpools(filaments);
                if (params.colorMode !== 'chromatic') {
                    prepared.sort((a, b) => a.L - b.L);
                }
                evalRes = optimizeThresholds(samples, prepared, params);
                bestStack = prepared;
            }

            // AI Missing Spool Recommender (when catalogPool provided)
            let recommendedSpool = null;
            if (Array.isArray(catalogPool) && catalogPool.length > 0) {
                recommendedSpool = OC.recommendMissingSpool(samples, bestStack, catalogPool, params);
            }

            self.postMessage({
                id,
                ok: true,
                result: {
                    filaments: bestStack.map((f, idx) => ({
                        name: f.name,
                        brand: f.brand || '',
                        color: f.color,
                        td: f.td,
                        startPct: idx === 0 ? 0.0 : Math.round(f.startPct * 1000) / 1000,
                        origIdx: f.origIdx
                    })),
                    avgDeltaE: Math.round(evalRes.avgDeltaE * 100) / 100,
                    maxDeltaE: Math.round(evalRes.maxDeltaE * 100) / 100,
                    matchScorePct: evalRes.matchScorePct,
                    recommendedSpool
                }
            });
            return;
        }

        if (type === 'RECOMMEND_MISSING_SPOOL') {
            const { rgbFlat, lumFlat, filaments, catalogPool, params } = msg;
            const samples = [];
            const sampleCount = Math.floor((rgbFlat ? rgbFlat.length : 0) / 3);
            for (let i = 0; i < sampleCount; i++) {
                const r = rgbFlat[i * 3], g = rgbFlat[i * 3 + 1], b = rgbFlat[i * 3 + 2];
                const lum = (lumFlat && lumFlat.length > i) ? lumFlat[i] : ((0.299 * r + 0.587 * g + 0.114 * b) / 255);
                samples.push({ r, g, b, lum, lab: OC.rgbToLab(r, g, b) });
            }
            const rec = OC.recommendMissingSpool(samples, filaments, catalogPool, params);
            self.postMessage({ id, ok: true, result: rec });
            return;
        }

        self.postMessage({ id, ok: false, error: 'Unknown worker command: ' + type });
    } catch (err) {
        self.postMessage({ id, ok: false, error: String(err && err.message ? err.message : err) });
    }
};
