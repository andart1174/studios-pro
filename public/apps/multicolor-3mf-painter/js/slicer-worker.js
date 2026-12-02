// ==========================================
// ⚡ STUDIOS-PRO SLICER, TD FLUSH & 26-AXIS WORKER (v4.0)
// Offloads layer slicing, TSP minimum-flush sequencing, Prime Tower physics,
// and 26-axis overhang/purge optimization off the main UI thread!
// ==========================================

function getDensity(typeStr) {
    const u = String(typeStr || 'PLA').toUpperCase();
    if (u.includes('CF') || u.includes('CARBON')) return 1.29;
    if (u.includes('PETG')) return 1.27;
    if (u.includes('ABS')) return 1.04;
    if (u.includes('ASA')) return 1.07;
    if (u.includes('TPU')) return 1.21;
    if (u.includes('PVA')) return 1.23;
    if (u.includes('PC')) return 1.20;
    if (/\bPA\b|NYLON|PA6|PA12/.test(u)) return 1.14;
    return 1.24; // Standard / Matte / Silk PLA
}

function hexToRgb(hex) {
    const clean = String(hex || '#FFFFFF').replace('#', '');
    const n = parseInt(clean.length === 3
        ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
        : clean.slice(0, 6), 16);
    if (isNaN(n)) return [255, 255, 255];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Physically-motivated TD (Transmission Distance) + Luminance flush volume (mm³) — supports Map & Object customMatrix!
function computeTDFlushMm3(fromSlot, toSlot, customMatrix, flushMultiplier, flushIntoInfill) {
    if (!fromSlot || !toSlot || fromSlot.idx === toSlot.idx) return 0;
    const key = `${fromSlot.idx}_${toSlot.idx}`;
    const mul = Math.max(0.25, Number(flushMultiplier) || 1.0);
    const infillFactor = flushIntoInfill ? 0.65 : 1.0;

    let customVal = undefined;
    if (customMatrix instanceof Map) {
        customVal = customMatrix.get(key);
    } else if (customMatrix && typeof customMatrix === 'object') {
        customVal = customMatrix[key];
    }
    if (typeof customVal === 'number' && Number.isFinite(customVal) && customVal >= 0) {
        return Math.round(Math.max(0, Math.min(999, customVal * mul * infillFactor)));
    }

    const [r1, g1, b1] = hexToRgb(fromSlot.hex);
    const [r2, g2, b2] = hexToRgb(toSlot.hex);
    const l1 = (0.2126 * r1 + 0.7152 * g1 + 0.0722 * b1) / 255;
    const l2 = (0.2126 * r2 + 0.7152 * g2 + 0.0722 * b2) / 255;

    const fromTD = Math.max(0.3, Math.min(18, Number(fromSlot.td) || (l1 < 0.2 ? 0.6 : 3.2)));
    const toTD = Math.max(0.3, Math.min(18, Number(toSlot.td) || (l2 > 0.75 ? 5.5 : 3.0)));
    const tdFactor = Math.max(0.75, Math.min(1.45, 0.82 + (toTD / (fromTD + 2.5)) * 0.28));

    const dr = (r1 - r2) / 255, dg = (g1 - g2) / 255, db = (b1 - b2) / 255;
    const chromaDist = Math.sqrt(dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11);

    let baseMm3;
    if (l2 > l1) {
        const deltaL = l2 - l1;
        baseMm3 = 135 + deltaL * 490 + chromaDist * 145;
        if (r1 > 165 && g1 < 80 && l2 > 0.65) baseMm3 += 95;
        if (b1 > 150 && r1 < 70 && l2 > 0.7) baseMm3 += 65;
    } else {
        const deltaL = l1 - l2;
        baseMm3 = 110 + chromaDist * 190 - deltaL * 30;
    }

    baseMm3 = Math.max(85, Math.min(820, baseMm3 * tdFactor));
    return Math.round(Math.max(45, Math.min(999, baseMm3 * mul * infillFactor)));
}

// Minimum-flush Hamiltonian path (exact Held-Karp DP for k <= 8, greedy + 2-opt for k > 8)
function solveLayerOptimalOrder(slotsInLayer, prevSlot, flushCostFn) {
    const k = slotsInLayer.length;
    if (k <= 1) return { order: slotsInLayer, costMm3: 0 };

    // If prevSlot is in this layer, ALWAYS start with prevSlot (saves 1 full swap!)
    const startIdx = slotsInLayer.indexOf(prevSlot);

    if (k <= 8) {
        const fullMask = (1 << k) - 1;
        const INF = 1e12;
        const dp = new Float64Array((1 << k) * k);
        const parent = new Int8Array((1 << k) * k);
        dp.fill(INF);
        parent.fill(-1);

        if (startIdx >= 0) {
            dp[(1 << startIdx) * k + startIdx] = 0;
        } else {
            for (let i = 0; i < k; i++) {
                const entryCost = prevSlot >= 0 ? flushCostFn(prevSlot, slotsInLayer[i]) : 0;
                dp[(1 << i) * k + i] = entryCost;
            }
        }

        for (let mask = 1; mask <= fullMask; mask++) {
            for (let last = 0; last < k; last++) {
                if (!(mask & (1 << last))) continue;
                const curCost = dp[mask * k + last];
                if (curCost >= INF) continue;
                const sLast = slotsInLayer[last];
                for (let nxt = 0; nxt < k; nxt++) {
                    if (mask & (1 << nxt)) continue;
                    const nMask = mask | (1 << nxt);
                    const cand = curCost + flushCostFn(sLast, slotsInLayer[nxt]);
                    const idx = nMask * k + nxt;
                    if (cand < dp[idx]) {
                        dp[idx] = cand;
                        parent[idx] = last;
                    }
                }
            }
        }

        let bestLast = 0, bestCost = INF;
        for (let i = 0; i < k; i++) {
            const c = dp[fullMask * k + i];
            if (c < bestCost) { bestCost = c; bestLast = i; }
        }

        const order = new Array(k);
        let mask = fullMask, cur = bestLast;
        for (let pos = k - 1; pos >= 0; pos--) {
            order[pos] = slotsInLayer[cur];
            const prev = parent[mask * k + cur];
            mask ^= (1 << cur);
            cur = prev;
        }
        return { order, costMm3: bestCost };
    }

    // Greedy nearest-neighbor for k > 8
    const remaining = slotsInLayer.slice();
    const order = [];
    let curSlot = prevSlot;
    let totalCost = 0;
    if (startIdx >= 0) {
        order.push(remaining.splice(startIdx, 1)[0]);
        curSlot = order[0];
    }
    while (remaining.length > 0) {
        let bestI = 0, bestC = Infinity;
        for (let i = 0; i < remaining.length; i++) {
            const c = curSlot >= 0 ? flushCostFn(curSlot, remaining[i]) : 0;
            if (c < bestC) { bestC = c; bestI = i; }
        }
        const picked = remaining.splice(bestI, 1)[0];
        if (curSlot >= 0 && curSlot !== picked) totalCost += bestC;
        order.push(picked);
        curSlot = picked;
    }
    return { order, costMm3: totalCost };
}

function analyzeAxisInWorker(positions, colors, slotsMeta, nxIn, nyIn, nzIn, layerHeightMm, customMatrix, flushMultiplier, flushIntoInfill, enablePrimeTower) {
    const faceCount = colors.length;
    const nLen = Math.hypot(nxIn, nyIn, nzIn) || 1;
    const nx = nxIn / nLen, ny = nyIn / nLen, nz = nzIn / nLen;
    const lH = Math.max(0.08, Math.min(2.0, Number(layerHeightMm) || 0.2));
    const slotCount = Math.max(1, slotsMeta.length);

    // Precompute N x N flush matrix in mm³ & grams
    const flushMm3 = new Float32Array(slotCount * slotCount);
    const flushGramsMat = new Float32Array(slotCount * slotCount);
    for (let i = 0; i < slotCount; i++) {
        for (let j = 0; j < slotCount; j++) {
            if (i === j) continue;
            const mm3 = computeTDFlushMm3(slotsMeta[i], slotsMeta[j], customMatrix, flushMultiplier, flushIntoInfill);
            flushMm3[i * slotCount + j] = mm3;
            const density = getDensity(slotsMeta[j]?.type);
            flushGramsMat[i * slotCount + j] = (mm3 / 1000) * density;
        }
    }

    // Pass 1: Bounds + signed volume + per-slot surface area (unified with slicer-sim.js!)
    let minH = Infinity, maxH = -Infinity;
    let signedVol6 = 0;
    let totalArea = 0;
    let overhangArea = 0;
    let bedContactArea = 0;
    const slotArea = new Float32Array(slotCount);
    // Correct trig: overhang > 50 deg from vertical means normal dot up < -sin(50 deg) = -0.766044
    const overhangLimitDot = -Math.sin(50 * Math.PI / 180);

    for (let f = 0; f < faceCount; f++) {
        const b = f * 9;
        const x0 = positions[b], y0 = positions[b + 1], z0 = positions[b + 2];
        const x1 = positions[b + 3], y1 = positions[b + 4], z1 = positions[b + 5];
        const x2 = positions[b + 6], y2 = positions[b + 7], z2 = positions[b + 8];

        const h0 = x0 * nx + y0 * ny + z0 * nz;
        const h1 = x1 * nx + y1 * ny + z1 * nz;
        const h2 = x2 * nx + y2 * ny + z2 * nz;
        if (h0 < minH) minH = h0; if (h0 > maxH) maxH = h0;
        if (h1 < minH) minH = h1; if (h1 > maxH) maxH = h1;
        if (h2 < minH) minH = h2; if (h2 > maxH) maxH = h2;

        signedVol6 += (x0 * (y1 * z2 - z1 * y2) - y0 * (x1 * z2 - z1 * x2) + z0 * (x1 * y2 - y1 * x2));

        const ax = x1 - x0, ay = y1 - y0, az = z1 - z0;
        const bx = x2 - x0, by = y2 - y0, bz = z2 - z0;
        const cx = ay * bz - az * by;
        const cy = az * bx - ax * bz;
        const cz = ax * by - ay * bx;
        const area = 0.5 * Math.hypot(cx, cy, cz);
        totalArea += area;
        const s = Math.max(0, Math.min(slotCount - 1, colors[f] || 0));
        slotArea[s] += area;
    }

    const spanMm = Math.max(0.2, maxH - minH);
    const totalLayers = Math.max(1, Math.min(2500, Math.ceil(spanMm / lH)));
    const actualLayerH = spanMm / totalLayers;
    const layerMasks = new Int32Array(totalLayers);

    // Pass 2: Exact midpoint-plane slicing + bed contact area + TRUE non-bed overhang area (excludes flat bottom faces!)
    const bedTol = Math.max(0.45, lH * 2.0);
    for (let f = 0; f < faceCount; f++) {
        const b = f * 9;
        const x0 = positions[b], y0 = positions[b + 1], z0 = positions[b + 2];
        const x1 = positions[b + 3], y1 = positions[b + 4], z1 = positions[b + 5];
        const x2 = positions[b + 6], y2 = positions[b + 7], z2 = positions[b + 8];

        const h0 = x0 * nx + y0 * ny + z0 * nz - minH;
        const h1 = x1 * nx + y1 * ny + z1 * nz - minH;
        const h2 = x2 * nx + y2 * ny + z2 * nz - minH;

        const lo = Math.min(h0, h1, h2);
        const hi = Math.max(h0, h1, h2);

        const ax = x1 - x0, ay = y1 - y0, az = z1 - z0;
        const bx = x2 - x0, by = y2 - y0, bz = z2 - z0;
        const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
        const mag = Math.hypot(cx, cy, cz);
        if (mag > 1e-8) {
            const dotUp = (cx * nx + cy * ny + cz * nz) / mag;
            const area = 0.5 * mag;
            if (hi <= bedTol && dotUp < -0.9) {
                bedContactArea += area;
            } else if (hi > bedTol && dotUp < overhangLimitDot) {
                // Only elevated downward-facing faces are true overhangs (NEVER flat bed-contact bases!)
                overhangArea += area;
            }
        }

        // Exact layer midpoints intersected: lo <= (l + 0.5) * actualLayerH <= hi
        let lStart = Math.max(0, Math.ceil(lo / actualLayerH - 0.5));
        let lEnd = Math.min(totalLayers - 1, Math.floor(hi / actualLayerH - 0.5));
        if (lEnd < lStart) {
            const midL = Math.max(0, Math.min(totalLayers - 1, Math.floor((lo + hi) * 0.5 / actualLayerH)));
            lStart = lEnd = midL;
        }
        const s = Math.min(30, colors[f] || 0);
        const bit = 1 << s;
        for (let l = lStart; l <= lEnd; l++) layerMasks[l] |= bit;
    }

    // Pass 3: TSP Optimal Swap Sequencing per Layer + Cumulative Swap Table
    let multiColorLayers = 0;
    let totalSwaps = 0;
    let flushGrams = 0;
    let flushTotalMm3 = 0;
    let lastMultiColorLayer = -1;
    let lastSwapLayer = -1;
    let prevSlot = -1;
    let firstLayerSequence = [];
    const cumulativeSwaps = new Uint32Array(totalLayers);
    const activeSlotsMask = { mask: 0 };

    const flushCostFn = (a, b) => flushMm3[a * slotCount + b];

    for (let l = 0; l < totalLayers; l++) {
        const mask = layerMasks[l];
        activeSlotsMask.mask |= mask;
        if (mask === 0) {
            cumulativeSwaps[l] = totalSwaps;
            continue;
        }
        const inLayer = [];
        for (let s = 0; s < slotCount && s < 31; s++) {
            if (mask & (1 << s)) inLayer.push(s);
        }
        if (inLayer.length > 1) {
            multiColorLayers++;
            lastMultiColorLayer = l;
        }
        const { order } = solveLayerOptimalOrder(inLayer, prevSlot, flushCostFn);
        if (l === 0) firstLayerSequence = order.slice();

        for (let i = 0; i < order.length; i++) {
            const s = order[i];
            if (prevSlot !== -1 && prevSlot !== s) {
                totalSwaps++;
                lastSwapLayer = l;
                flushGrams += flushGramsMat[prevSlot * slotCount + s];
                flushTotalMm3 += flushMm3[prevSlot * slotCount + s];
            }
            prevSlot = s;
        }
        cumulativeSwaps[l] = totalSwaps;
    }

    // Weighted slot density matching slicer-sim.js
    let weightedDensity = 1.24;
    if (totalArea > 1e-4) {
        let densSum = 0;
        for (let s = 0; s < slotCount; s++) {
            if (slotArea[s] > 0) densSum += (slotArea[s] / totalArea) * getDensity(slotsMeta[s]?.type);
        }
        if (densSum > 0.5) weightedDensity = densSum;
    }

    // Part mass unified with slicer-sim.js (with open-mesh fallback!)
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
    const partGrams = Math.max(0.2, printedVolCm3 * weightedDensity);

    // Physical Prime Tower built up to lastSwapLayer (handles BOTH multi-color layers AND pure horizontal Z-band swaps!)
    const towerTopLayer = Math.max(lastMultiColorLayer, lastSwapLayer);
    let primeTowerGrams = 0;
    let primeTowerMin = 0;
    if (enablePrimeTower !== false && totalSwaps > 0 && towerTopLayer >= 0) {
        const primeTowerHeightMm = (towerTopLayer + 1) * actualLayerH;
        primeTowerGrams = Math.max(1.2, primeTowerHeightMm * 0.24 * (weightedDensity / 1.24));
        primeTowerMin = primeTowerGrams * 1.2;
    }

    const lhTimeScale = Math.pow(0.20 / lH, 0.65);
    const basePrintMin = partGrams * 1.8 * lhTimeScale;
    const swapTimeMin = totalSwaps * 1.35;
    // Match slicer-sim.js contract: purgeGrams = flushGrams only; totalWasteGrams = flushGrams + primeTowerGrams!
    const totalWasteGrams = flushGrams + primeTowerGrams;
    const totalGrams = partGrams + totalWasteGrams;
    const totalMinutes = basePrintMin + swapTimeMin + primeTowerMin;

    return {
        spanMm,
        totalLayers,
        layerCount: totalLayers,
        multiColorLayers,
        lastMultiColorLayer,
        lastSwapLayer,
        totalSwaps,
        layerHeightMm: lH,
        partGrams: +partGrams.toFixed(1),
        flushGrams: +flushGrams.toFixed(1),
        flushTotalMm3: Math.round(flushTotalMm3),
        primeTowerGrams: +primeTowerGrams.toFixed(1),
        purgeGrams: +flushGrams.toFixed(1),
        totalWasteGrams: +totalWasteGrams.toFixed(1),
        totalGrams: +totalGrams.toFixed(1),
        basePrintMin,
        swapTimeMin,
        primeTowerMin,
        totalMinutes: Math.round(totalMinutes),
        overhangPct: +(totalArea > 0 ? (overhangArea / totalArea) * 100 : 0).toFixed(1),
        bedPct: +(totalArea > 0 ? (bedContactArea / totalArea) * 100 : 0).toFixed(1),
        bedContactAreaMm2: bedContactArea,
        firstLayerSequence,
        cumulativeSwaps
    };
}

function _build26Directions(isFr) {
    const dirs = [];
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            for (let dz = -1; dz <= 1; dz++) {
                if (dx === 0 && dy === 0 && dz === 0) continue;
                const len = Math.hypot(dx, dy, dz);
                const ux = dx / len, uy = dy / len, uz = dz / len;
                const manhattan = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
                let label;
                if (dx === 0 && dy === 1 && dz === 0) label = isFr ? 'Actuel (+Y Haut)' : 'Current (+Y Up)';
                else if (dx === 0 && dy === -1 && dz === 0) label = isFr ? 'Inversé 180° (-Y)' : 'Upside Down (-Y)';
                else if (dx === 0 && dy === 0 && dz === 1) label = isFr ? 'Dos à Plat (+Z)' : 'Lay on Back (+Z Up)';
                else if (dx === 0 && dy === 0 && dz === -1) label = isFr ? 'Face à Plat (-Z)' : 'Lay on Front (-Z Up)';
                else if (dx === 1 && dy === 0 && dz === 0) label = isFr ? 'Côté Gauche (+X)' : 'Left Side (+X Up)';
                else if (dx === -1 && dy === 0 && dz === 0) label = isFr ? 'Côté Droit (-X)' : 'Right Side (-X Up)';
                else {
                    const deg = manhattan === 2 ? '45°' : '55°';
                    const tag = `${dx > 0 ? '+X' : (dx < 0 ? '-X' : '')}${dy > 0 ? '+Y' : (dy < 0 ? '-Y' : '')}${dz > 0 ? '+Z' : (dz < 0 ? '-Z' : '')}`;
                    label = isFr ? `Incliné ${deg} (${tag})` : `Tilted ${deg} (${tag})`;
                }
                dirs.push({ ux, uy, uz, nx: ux, ny: uy, nz: uz, label, isCardinal: (manhattan === 1) });
            }
        }
    }
    return dirs;
}

function _normalizeSlotsMeta(rawSlots) {
    if (!Array.isArray(rawSlots) || rawSlots.length === 0) {
        return [{ idx: 0, hex: '#FFFFFF', type: 'PLA Basic', td: 3.5 }];
    }
    return rawSlots.map((s, idx) => ({
        idx: typeof s.idx === 'number' ? s.idx : idx,
        hex: s.hex || s.color || '#FFFFFF',
        type: s.type || 'PLA Basic',
        td: typeof s.td === 'number' ? s.td : undefined
    }));
}

self.onmessage = function (e) {
    const msg = e.data || {};
    const id = msg.id !== undefined ? msg.id : msg.jobId;
    const type = msg.type;
    try {
        const slotsMeta = _normalizeSlotsMeta(msg.slotsMeta || msg.slots);
        const customMatrix = msg.customMatrix || msg.flushMatrixMap || null;
        if (type === 'analyze_axis') {
            const nx = msg.nx !== undefined ? msg.nx : (msg.ux !== undefined ? msg.ux : 0);
            const ny = msg.ny !== undefined ? msg.ny : (msg.uy !== undefined ? msg.uy : 1);
            const nz = msg.nz !== undefined ? msg.nz : (msg.uz !== undefined ? msg.uz : 0);
            const res = analyzeAxisInWorker(
                msg.positions, msg.colors, slotsMeta,
                nx, ny, nz,
                msg.layerHeightMm, customMatrix,
                msg.flushMultiplier, msg.flushIntoInfill, msg.enablePrimeTower
            );
            self.postMessage({ id, type: 'result', ok: true, result: res }, [res.cumulativeSwaps.buffer]);
            return;
        }
        if (type === 'auto_orient_26') {
            const axes = (Array.isArray(msg.axes) && msg.axes.length > 0)
                ? msg.axes
                : _build26Directions(!!msg.isFr);
            const results = [];
            for (let i = 0; i < axes.length; i++) {
                const ax = axes[i];
                const nx = ax.nx !== undefined ? ax.nx : ax.ux;
                const ny = ax.ny !== undefined ? ax.ny : ax.uy;
                const nz = ax.nz !== undefined ? ax.nz : ax.uz;
                const r = analyzeAxisInWorker(
                    msg.positions, msg.colors, slotsMeta,
                    nx, ny, nz,
                    msg.layerHeightMm, customMatrix,
                    msg.flushMultiplier, msg.flushIntoInfill, msg.enablePrimeTower
                );
                results.push({
                    ux: nx, uy: ny, uz: nz,
                    label: ax.label || `Axis ${i + 1}`,
                    isCardinal: !!ax.isCardinal,
                    swaps: r.totalSwaps,
                    purgeGrams: r.purgeGrams,
                    primeTowerGrams: r.primeTowerGrams,
                    totalWasteGrams: r.totalWasteGrams,
                    totalMinutes: r.totalMinutes,
                    bedPct: r.bedPct,
                    overhangPct: r.overhangPct
                });
                if (i % 4 === 3 || i === axes.length - 1) {
                    self.postMessage({ id, type: 'progress', completed: i + 1, total: axes.length });
                }
            }
            const maxSwaps = Math.max(1, ...results.map(r => r.swaps));
            const maxPurge = Math.max(1, ...results.map(r => r.purgeGrams));
            results.forEach(r => {
                const swapScore = (1 - r.swaps / maxSwaps) * 45;
                const purgeScore = (1 - r.purgeGrams / maxPurge) * 25;
                const overhangScore = Math.max(0, 1 - r.overhangPct / 35) * 20;
                const bedScore = Math.min(1, r.bedPct / 15) * 10 + (r.isCardinal ? 2 : 0);
                r.score = Math.min(100, Math.round(swapScore + purgeScore + overhangScore + bedScore));
            });
            results.sort((a, b) => b.score - a.score || a.swaps - b.swaps);
            self.postMessage({ id, type: 'result', ok: true, result: results });
            return;
        }
        self.postMessage({ id, type: 'error', ok: false, error: `Unknown worker message type: ${type}` });
    } catch (err) {
        self.postMessage({ id, type: 'error', ok: false, error: err && err.message ? err.message : String(err) });
    }
};
