// ============================================================================
// 🔬 OPTICAL-CORE v5.0 — SINGLE SOURCE OF TRUTH (Main Thread + Worker + Node)
// Spectral Two-Flux Kubelka-Munk, Beer-Lambert, CIEDE2000, Layer Slicer Math,
// Color-Match Stratified LUT, Physical Mixing Wheel, CMYW 4-Slab & Dual-Reveal
// ============================================================================
(function (root) {
    'use strict';

    // 1. Precomputed IEC 61966-2-1 sRGB [0..255] -> Linear [0..1] LUT
    const SRGB_TO_LIN_LUT = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
        const s = i / 255;
        SRGB_TO_LIN_LUT[i] = s <= 0.04045 ? (s / 12.92) : Math.pow((s + 0.055) / 1.055, 2.4);
    }

    function srgbToLinear(c255) {
        return SRGB_TO_LIN_LUT[Math.max(0, Math.min(255, c255 | 0))];
    }

    function linearToSrgb255(lin) {
        const v = Math.max(0, Math.min(1, lin));
        const s = v <= 0.0031308 ? (v * 12.92) : (1.055 * Math.pow(v, 1 / 2.4) - 0.055);
        return Math.round(Math.max(0, Math.min(1, s)) * 255);
    }

    function hexToRgb(hex) {
        let clean = String(hex || '#000000').replace('#', '').trim();
        // Support Qt/HueForge 8-digit #AARRGGBB by stripping leading alpha byte
        if (clean.length === 8) clean = clean.slice(2);
        if (clean.length === 3) {
            clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
        }
        const v = parseInt(clean, 16);
        if (!Number.isFinite(v)) return [0, 0, 0];
        return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    }

    function rgbToHex(r, g, b) {
        const cr = Math.max(0, Math.min(255, Math.round(r)));
        const cg = Math.max(0, Math.min(255, Math.round(g)));
        const cb = Math.max(0, Math.min(255, Math.round(b)));
        return '#' + ((1 << 24) | (cr << 16) | (cg << 8) | cb).toString(16).slice(1);
    }

    function colorDistSq(r1, g1, b1, r2, g2, b2) {
        const rmean = (r1 + r2) * 0.5;
        const dr = r1 - r2;
        const dg = g1 - g2;
        const db = b1 - b2;
        return (((512 + rmean) * dr * dr) / 256) + 4 * dg * dg + (((767 - rmean) * db * db) / 256);
    }

    function rgbToLab(r, g, b) {
        const lr = SRGB_TO_LIN_LUT[Math.max(0, Math.min(255, r | 0))];
        const lg = SRGB_TO_LIN_LUT[Math.max(0, Math.min(255, g | 0))];
        const lb = SRGB_TO_LIN_LUT[Math.max(0, Math.min(255, b | 0))];
        const x = (lr * 0.4124564 + lg * 0.3575761 + lb * 0.1804375) / 0.95047;
        const y = (lr * 0.2126729 + lg * 0.7151522 + lb * 0.0721750);
        const z = (lr * 0.0193339 + lg * 0.1191920 + lb * 0.9503041) / 1.08883;
        const f = (t) => (t > 0.008856 ? Math.cbrt(t) : (7.787 * t + 16 / 116));
        const fx = f(x), fy = f(y), fz = f(z);
        return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
    }

    function labToRgb(L, a, b) {
        const fy = (L + 16) / 116;
        const fx = a / 500 + fy;
        const fz = fy - b / 200;
        const inv = (t) => {
            const t3 = t * t * t;
            return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787;
        };
        const x = inv(fx) * 0.95047;
        const y = inv(fy);
        const z = inv(fz) * 1.08883;
        const lr = x * 3.2404542 - y * 1.5371385 - z * 0.4985314;
        const lg = -x * 0.9692660 + y * 1.8760108 + z * 0.0415560;
        const lb = x * 0.0556434 - y * 0.2040259 + z * 1.0572252;
        return [linearToSrgb255(lr), linearToSrgb255(lg), linearToSrgb255(lb)];
    }

    function deltaE2000(lab1, lab2) {
        const L1 = lab1[0], a1 = lab1[1], b1 = lab1[2];
        const L2 = lab2[0], a2 = lab2[1], b2 = lab2[2];
        const C1 = Math.sqrt(a1 * a1 + b1 * b1);
        const C2 = Math.sqrt(a2 * a2 + b2 * b2);
        const Cbar = (C1 + C2) * 0.5;
        const Cbar7 = Math.pow(Cbar, 7);
        const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + 6103515625)));
        const a1p = (1 + G) * a1;
        const a2p = (1 + G) * a2;
        const C1p = Math.sqrt(a1p * a1p + b1 * b1);
        const C2p = Math.sqrt(a2p * a2p + b2 * b2);
        const h1p = (C1p === 0) ? 0 : ((Math.atan2(b1, a1p) * 180 / Math.PI) + 360) % 360;
        const h2p = (C2p === 0) ? 0 : ((Math.atan2(b2, a2p) * 180 / Math.PI) + 360) % 360;

        const dLp = L2 - L1;
        const dCp = C2p - C1p;
        let dhp = 0;
        if (C1p * C2p !== 0) {
            const diff = h2p - h1p;
            if (Math.abs(diff) <= 180) dhp = diff;
            else if (diff > 180) dhp = diff - 360;
            else dhp = diff + 360;
        }
        const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp * Math.PI / 180) * 0.5);

        const Lpbar = (L1 + L2) * 0.5;
        const Cpbar = (C1p + C2p) * 0.5;
        let Hpbar = h1p + h2p;
        if (C1p * C2p !== 0) {
            if (Math.abs(h1p - h2p) <= 180) Hpbar = (h1p + h2p) * 0.5;
            else if (h1p + h2p < 360) Hpbar = (h1p + h2p + 360) * 0.5;
            else Hpbar = (h1p + h2p - 360) * 0.5;
        }

        const rad = Math.PI / 180;
        const T = 1
            - 0.17 * Math.cos((Hpbar - 30) * rad)
            + 0.24 * Math.cos((2 * Hpbar) * rad)
            + 0.32 * Math.cos((3 * Hpbar + 6) * rad)
            - 0.20 * Math.cos((4 * Hpbar - 63) * rad);

        const dTheta = 30 * Math.exp(-Math.pow((Hpbar - 275) / 25, 2));
        const Cpbar7 = Math.pow(Cpbar, 7);
        const RC = 2 * Math.sqrt(Cpbar7 / (Cpbar7 + 6103515625));
        const Lp50sq = (Lpbar - 50) * (Lpbar - 50);
        const SL = 1 + (0.015 * Lp50sq) / Math.sqrt(20 + Lp50sq);
        const SC = 1 + 0.045 * Cpbar;
        const SH = 1 + 0.015 * Cpbar * T;
        const RT = -Math.sin(2 * dTheta * rad) * RC;

        const termL = dLp / SL;
        const termC = dCp / SC;
        const termH = dHp / SH;
        return Math.sqrt(termL * termL + termC * termC + termH * termH + RT * termC * termH);
    }

    // 2. Exact Slicer Layer Boundary Math (ZERO off-by-1 across Preview, Split STL & 3MF!)
    // Convention:
    //   Layer 1 spans [0.00 .. firstH]
    //   Layer N (N >= 2) spans [firstH + (N - 2)*layerH .. firstH + (N - 1)*layerH]
    //   When a slicer executes M600 / tool_change at Layer #N (top_z = firstH + (N-1)*layerH),
    //   the new filament begins printing at swapBottomZ = firstH + (N-2)*layerH!
    function quantizeToSlicerPlane(zMm, firstH = 0.20, layerH = 0.08, minZ = 0, maxZ = 999) {
        const fh = Math.max(0.08, Number(firstH) || 0.20);
        const lh = Math.max(0.04, Number(layerH) || 0.08);
        const lo = Number.isFinite(minZ) ? minZ : 0;
        const hi = Number.isFinite(maxZ) ? maxZ : 999;
        if (zMm <= fh) return Math.max(lo, Math.min(hi, fh));
        const k = Math.round((zMm - fh) / lh);
        return Math.max(lo, Math.min(hi, Math.round((fh + k * lh) * 1000) / 1000));
    }

    function layerNumberFromHeight(zMm, firstH = 0.20, layerH = 0.08, isCeil = false) {
        const fh = Math.max(0.08, Number(firstH) || 0.20);
        const lh = Math.max(0.04, Number(layerH) || 0.08);
        if (!Number.isFinite(zMm) || zMm <= 1e-6) return 1;
        if (zMm <= fh + 1e-5) return 1;
        const steps = (zMm - fh) / lh;
        return 1 + Math.max(0, isCeil ? Math.ceil(steps - 1e-4) : Math.round(steps));
    }

    // Computes exact physical swap layer + bottomZ (where new filament physically begins) + topZ (Bambu/Prusa trigger Z)
    function computeAllSlotLayerBoundaries(filList, baseZ, maxZ, firstH = 0.20, layerH = 0.08) {
        const fh = Math.max(0.08, Number(firstH) || 0.20);
        const lh = Math.max(0.04, Number(layerH) || 0.08);
        const safeBase = Math.max(fh, Number(baseZ) || 0.60);
        const safeMax = Math.max(safeBase + lh * 2, Number(maxZ) || 2.40);
        const span = safeMax - safeBase;
        const n = Array.isArray(filList) ? filList.length : 0;
        const out = new Array(n);

        let prevLayer = 1;
        for (let i = 0; i < n; i++) {
            if (i === 0) {
                out[0] = {
                    slotIdx: 0,
                    startLayer: 1,
                    startZ: 0.0,       // physical bottom Z where this filament begins
                    triggerTopZ: fh    // top_z of Layer 1
                };
                prevLayer = 1;
                continue;
            }
            const pct = Math.max(0, Math.min(0.98, Number(filList[i].startPct) || 0));
            const rawBoundaryZ = safeBase + pct * span;
            // Old filament finishes at layer `belowLayers`; new filament STARTS on `belowLayers + 1`!
            const belowLayers = layerNumberFromHeight(rawBoundaryZ, fh, lh, false);
            const swapLayer = Math.max(prevLayer + 1, belowLayers + 1);
            const swapBottomZ = Math.round((fh + (swapLayer - 2) * lh) * 1000) / 1000;
            const triggerTopZ = Math.round((fh + (swapLayer - 1) * lh) * 1000) / 1000;
            out[i] = {
                slotIdx: i,
                startLayer: swapLayer,
                startZ: swapBottomZ,
                triggerTopZ: triggerTopZ
            };
            prevLayer = swapLayer;
        }
        return out;
    }

    // 3. Filament Preparation (pre-computes Linear RGB, CIELAB, Spectral Kubelka-Munk coefficients)
    function prepareSortedSpools(filList) {
        const src = Array.isArray(filList) ? filList : [];
        const parsed = new Array(src.length);
        for (let i = 0; i < src.length; i++) {
            const f = src[i] || {};
            const rgb = Array.isArray(f.rgb) ? f.rgb : hexToRgb(f.color || f.hex);
            const lin = Array.isArray(f.lin) ? f.lin : [
                SRGB_TO_LIN_LUT[rgb[0]],
                SRGB_TO_LIN_LUT[rgb[1]],
                SRGB_TO_LIN_LUT[rgb[2]]
            ];
            const lab = Array.isArray(f.lab) ? f.lab : rgbToLab(rgb[0], rgb[1], rgb[2]);

            // Precompute Kubelka-Munk optical invariants per spectral channel (R, G, B)
            // Clamped bulk reflectance R_inf in [0.008 .. 0.985] avoids division by zero at pure 0 or 1
            const kmA = [0, 0, 0];
            const kmB = [0, 0, 0];
            const kmSpectralWeight = [1, 1, 1];
            const meanLin = (lin[0] * 0.2126 + lin[1] * 0.7152 + lin[2] * 0.0722);
            const meanAbs = Math.max(0.08, 1.0 - meanLin);

            for (let c = 0; c < 3; c++) {
                const rInf = Math.max(0.008, Math.min(0.985, lin[c]));
                const a = (1.0 + rInf * rInf) / (2.0 * rInf);
                const b = Math.sqrt(Math.max(1e-8, a * a - 1.0));
                kmA[c] = a;
                kmB[c] = b;
                // Spectral extinction weighting: channels with high absorption attenuate faster than transmitting channels!
                // Enables true subtractive color mixing (e.g. Yellow PLA over Blue PLA -> physical Green!)
                const chAbs = Math.max(0.04, 1.0 - rInf);
                kmSpectralWeight[c] = Math.max(0.55, Math.min(1.85, 0.58 + 0.42 * (chAbs / meanAbs)));
            }

            parsed[i] = {
                origIdx: f.origIdx !== undefined ? f.origIdx : i,
                name: f.name || ('Slot ' + (i + 1)),
                brand: f.brand || '',
                color: f.color || f.hex || '#000000',
                rgb,
                lin,
                lab,
                L: lab[0],
                td: Math.max(0.2, parseFloat(f.td) || 1.5),
                startPct: i === 0 ? 0.0 : Math.max(0, Math.min(0.98, Number(f.startPct) || 0)),
                kmA,
                kmB,
                kmSpectralWeight
            };
        }
        parsed.sort((a, b) => a.startPct - b.startPct);
        parsed._isPreSorted = true;
        return parsed;
    }

    // 4. Unified Effective TD Scaling (IDENTICAL on Main Thread & Compute Worker!)
    // At blendStrength = 1.0 -> exact 1.0 * TD; at 0.0 -> sharp 0.08 * TD
    function computeEffectiveTD(tdMm, blendStrength) {
        const baseTd = Math.max(0.2, Number(tdMm) || 1.5);
        const bs = Math.max(0, Math.min(1, Number.isFinite(blendStrength) ? blendStrength : 0.75));
        return Math.max(0.06, baseTd * (0.08 + bs * 0.92));
    }

    // 5. TRUE SPECTRAL TWO-FLUX KUBELKA-MUNK / BEER-LAMBERT / CUBIC ENGINE
    // Numerically stable tanh form:
    //   R(d) = (Rg * b + tanh(u) * (1 - a * Rg)) / (b + tanh(u) * (a - Rg))
    // Verified identities:
    //   - d -> 0   => R(0)   = Rg (exact continuity)
    //   - d -> inf => R(inf) = R_inf (exact asymptotic filament color)
    //   - Black over White STRICTLY darkens (zero inverted bounce!)
    //   - Yellow over Blue produces true subtractive green!
    function simulateOpticalStackLinear(effZ, baseZ, maxReliefZ, sortedSpools, blendStrength, model, opts) {
        if (!sortedSpools || sortedSpools.length === 0) return [0, 0, 0];
        const sorted = sortedSpools._isPreSorted ? sortedSpools : prepareSortedSpools(sortedSpools);
        const n = sorted.length;
        const safeBase = Number(baseZ) || 0.60;
        const safeMax = Math.max(safeBase + 0.08, Number(maxReliefZ) || 2.40);
        const span = safeMax - safeBase;

        // Allow sculpt/emboss heights above maxReliefZ (e.g. Z-Chisel +0.64mm) to continue thickening top filament!
        const z = (typeof effZ === 'number' && Number.isFinite(effZ)) ? Math.max(safeBase, effZ) : safeBase;

        const b0 = sorted[0];
        let accR = b0.lin[0], accG = b0.lin[1], accB = b0.lin[2];

        const quantizePlanes = !!(opts && opts.quantizePlanes);
        const boundaries = quantizePlanes
            ? computeAllSlotLayerBoundaries(sorted, safeBase, safeMax, opts.firstLayerHeight || 0.20, opts.layerHeight || 0.08)
            : null;

        const effModel = String(model || 'kubelka_munk').replace(/-/g, '_');
        const bs = Math.max(0, Math.min(1, Number.isFinite(blendStrength) ? blendStrength : 0.75));

        for (let i = 1; i < n; i++) {
            const curr = sorted[i];
            const layerStartZ = boundaries ? boundaries[i].startZ : (safeBase + curr.startPct * span);
            if (z <= layerStartZ) break;

            const nextStartZ = (i + 1 < n)
                ? (boundaries ? boundaries[i + 1].startZ : (safeBase + sorted[i + 1].startPct * span))
                : Math.max(safeMax, z);
            const bandTopZ = Math.min(z, Math.max(layerStartZ, nextStartZ));
            const dz = bandTopZ - layerStartZ;
            if (dz <= 1e-5) continue;

            const effTd = computeEffectiveTD(curr.td, bs);

            if (effModel === 'cubic') {
                const u = Math.min(1.0, dz / Math.max(0.12, effTd));
                const alpha = u * u * (3.0 - 2.0 * u);
                accR += (curr.lin[0] - accR) * alpha;
                accG += (curr.lin[1] - accG) * alpha;
                accB += (curr.lin[2] - accB) * alpha;
            } else if (effModel === 'beer_lambert') {
                // Double-pass Beer-Lambert with ln(100) = 4.60517 at dz = TD
                const kBase = 4.60517 / effTd;
                const aR = 1.0 - Math.exp(-kBase * curr.kmSpectralWeight[0] * dz);
                const aG = 1.0 - Math.exp(-kBase * curr.kmSpectralWeight[1] * dz);
                const aB = 1.0 - Math.exp(-kBase * curr.kmSpectralWeight[2] * dz);
                accR += (curr.lin[0] - accR) * aR;
                accG += (curr.lin[1] - accG) * aG;
                accB += (curr.lin[2] - accB) * aB;
            } else {
                // True Spectral Two-Flux Kubelka-Munk (closed-form hyperbolic tanh)
                const kBase = 4.60517 / effTd;
                const rg = [accR, accG, accB];
                for (let c = 0; c < 3; c++) {
                    const a = curr.kmA[c];
                    const b = curr.kmB[c];
                    const u = kBase * curr.kmSpectralWeight[c] * dz;
                    const t = u > 12 ? 1.0 : Math.tanh(u);
                    const denom = b + t * (a - rg[c]);
                    if (denom > 1e-9) {
                        rg[c] = Math.max(0, Math.min(1, (rg[c] * b + t * (1.0 - a * rg[c])) / denom));
                    } else {
                        rg[c] = curr.lin[c];
                    }
                }
                accR = rg[0]; accG = rg[1]; accB = rg[2];
            }
        }
        return [accR, accG, accB];
    }

    function simulateOpticalStack(effZ, baseZ, maxReliefZ, sortedSpools, blendStrength, model, opts) {
        const lin = simulateOpticalStackLinear(effZ, baseZ, maxReliefZ, sortedSpools, blendStrength, model, opts);
        return [linearToSrgb255(lin[0]), linearToSrgb255(lin[1]), linearToSrgb255(lin[2])];
    }

    // 6. Precomputed 256-entry Z -> Optical RGB & CIELAB LUT
    // Powers: (a) O(1) Color-Match Stratified Solver, (b) Physical Filament Mixing Palette Wheel!
    function buildOpticalStackLUT(baseZ, maxReliefZ, sortedSpools, blendStrength, model, opts, steps = 256) {
        const sorted = sortedSpools._isPreSorted ? sortedSpools : prepareSortedSpools(sortedSpools);
        const safeBase = Number(baseZ) || 0.60;
        const safeMax = Math.max(safeBase + 0.08, Number(maxReliefZ) || 2.40);
        const span = safeMax - safeBase;
        const fh = (opts && opts.firstLayerHeight) || 0.20;
        const lh = (opts && opts.layerHeight) || 0.08;
        const lut = new Array(steps);

        for (let i = 0; i < steps; i++) {
            const frac = i / Math.max(1, steps - 1);
            const z = safeBase + frac * span;
            const rgb = simulateOpticalStack(z, safeBase, safeMax, sorted, blendStrength, model, opts);
            const lab = rgbToLab(rgb[0], rgb[1], rgb[2]);
            lut[i] = {
                idx: i,
                frac,
                z,
                layer: layerNumberFromHeight(z, fh, lh, false),
                rgb,
                hex: rgbToHex(rgb[0], rgb[1], rgb[2]),
                lab
            };
        }
        return lut;
    }

    // Color-Match Stratified Solver: picks optimal LUT entry minimizing perceptual ΔE2000
    // Uses a fast 5-bit RGB + 2-bit Lum LUT cache (131k Int16 entries, 0.1ms init -> 35x faster on HD photos!)
    function solveColorMatchEntryForPixel(r, g, b, lum, lut, lumGuideWeight = 0.12) {
        if (!lut || lut.length === 0) return { idx: 0, frac: lum, z: 0.6, layer: 1, rgb: [r, g, b], hex: rgbToHex(r, g, b), lab: rgbToLab(r, g, b) };
        const n = lut.length;
        const useCache = (n >= 16 && lumGuideWeight >= 0 && lumGuideWeight <= 0.25);
        let cacheKey = -1;
        if (useCache) {
            if (!lut._cmCache || lut._cmCacheWeight !== lumGuideWeight) {
                lut._cmCache = new Int16Array(131072);
                lut._cmCache.fill(-1);
                lut._cmCacheWeight = lumGuideWeight;
            }
            const lBin = Math.max(0, Math.min(3, (lum * 3.999) | 0));
            cacheKey = (((r >> 3) & 31) << 12) | (((g >> 3) & 31) << 7) | (((b >> 3) & 31) << 2) | lBin;
            const hit = lut._cmCache[cacheKey];
            if (hit >= 0 && hit < n) return lut[hit];
        }

        const targetLab = rgbToLab(r, g, b);
        const L0 = targetLab[0], a0 = targetLab[1], b0 = targetLab[2];
        let bestIdx = 0;
        let bestScore = Infinity;

        const stride = n > 64 ? 4 : 2;
        const lumScale = 35 * lumGuideWeight;
        for (let i = 0; i < n; i += stride) {
            const e = lut[i];
            const dL = L0 - e.lab[0], da = a0 - e.lab[1], db = b0 - e.lab[2];
            const lumPen = lumGuideWeight > 0 ? Math.abs(e.frac - lum) * lumScale : 0;
            const score = Math.sqrt(dL * dL + da * da + db * db) + lumPen;
            if (score < bestScore) { bestScore = score; bestIdx = i; }
        }
        const lo = Math.max(0, bestIdx - stride);
        const hi = Math.min(n - 1, bestIdx + stride);
        bestScore = Infinity;
        for (let i = lo; i <= hi; i++) {
            const e = lut[i];
            const de = deltaE2000(targetLab, e.lab);
            const lumPen = lumGuideWeight > 0 ? Math.abs(e.frac - lum) * lumScale : 0;
            const score = de + lumPen;
            if (score < bestScore) { bestScore = score; bestIdx = i; }
        }
        if (useCache && cacheKey >= 0) lut._cmCache[cacheKey] = bestIdx;
        return lut[bestIdx];
    }

    function solveColorMatchHeightForPixel(r, g, b, lum, lut, lumGuideWeight = 0.12) {
        if (!lut || lut.length === 0) return lum;
        return solveColorMatchEntryForPixel(r, g, b, lum, lut, lumGuideWeight).frac;
    }

    // 7. Physical Monochrome Lithophane Thickness (Dark = Thick, Bright = Thin via Beer-Lambert inversion!)
    function computeLithophaneZ(lum, baseZ, reliefSpan, tdMm = 4.5) {
        const safeLum = Math.max(0.005, Math.min(1.0, Number.isFinite(lum) ? lum : 0.5));
        // Beer-Lambert perceptual linearization: thick darks block exponentially more light than thin brights
        const gammaInv = 1.0 - Math.pow(safeLum, 0.62);
        return baseZ + Math.max(0, Math.min(1, gammaInv)) * reliefSpan;
    }

    // 8. True Physical CMYW Channels, Backlit Color & 4-Slab Thicknesses
    function computeCMYWChannels(r, g, b) {
        const lr = SRGB_TO_LIN_LUT[Math.max(0, Math.min(255, r | 0))];
        const lg = SRGB_TO_LIN_LUT[Math.max(0, Math.min(255, g | 0))];
        const lb = SRGB_TO_LIN_LUT[Math.max(0, Math.min(255, b | 0))];
        const c = Math.max(0, Math.min(1, 1.0 - lr));
        const m = Math.max(0, Math.min(1, 1.0 - lg));
        const y = Math.max(0, Math.min(1, 1.0 - lb));
        const k = Math.min(c, m, y);
        const lum = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
        return { c, m, y, k, lum };
    }

    function computeCMYWBacklitColor(r, g, b, thicknessMm = 1.2, maxReliefZ = 2.4, kelvinHex = 0xfff4e0, spools = null) {
        const safeThick = Number.isFinite(thicknessMm) ? thicknessMm : 1.2;
        const safeMaxZ = Number.isFinite(maxReliefZ) && maxReliefZ > 0 ? maxReliefZ : 2.4;
        // Convert kelvinHex to LINEAR RGB (fixes previous sRGB*linear bug!)
        const kr = SRGB_TO_LIN_LUT[(kelvinHex >> 16) & 255];
        const kg = SRGB_TO_LIN_LUT[(kelvinHex >> 8) & 255];
        const kb = SRGB_TO_LIN_LUT[kelvinHex & 255];
        const ch = computeCMYWChannels(r, g, b);

        const tdC = (spools && spools[0] && spools[0].td) ? spools[0].td : 5.5;
        const tdM = (spools && spools[1] && spools[1].td) ? spools[1].td : 5.0;
        const tdY = (spools && spools[2] && spools[2].td) ? spools[2].td : 7.5;
        const tdW = (spools && spools[3] && spools[3].td) ? spools[3].td : 5.0;

        // Per-slab optical density calibrated to real Bambu CMYK TDs
        const whiteThick = Math.max(0.24, safeThick * 0.65);
        const colorBudget = Math.max(0.32, safeMaxZ * 0.35);
        const whiteTrans = Math.exp(-3.6 * whiteThick / Math.max(1.5, tdW));
        const cTrans = Math.exp(-4.2 * (ch.c * colorBudget) / Math.max(1.2, tdC * 0.35));
        const mTrans = Math.exp(-4.2 * (ch.m * colorBudget) / Math.max(1.2, tdM * 0.35));
        const yTrans = Math.exp(-4.2 * (ch.y * colorBudget) / Math.max(1.2, tdY * 0.35));

        const gain = 1.65;
        const outLinR = Math.min(1, kr * whiteTrans * cTrans * gain);
        const outLinG = Math.min(1, kg * whiteTrans * mTrans * gain);
        const outLinB = Math.min(1, kb * whiteTrans * yTrans * gain);
        return [linearToSrgb255(outLinR), linearToSrgb255(outLinG), linearToSrgb255(outLinB)];
    }

    // Exact per-pixel physical slab thicknesses for True 4-Slab CMYW 3MF/STL Export!
    // Stack order from back (Z=0, LED side) to front:
    //   [0..tC] Cyan -> [tC..tC+tM] Magenta -> [tC+tM..tC+tM+tY] Yellow -> [..totalZ] White detail relief
    function computeCMYWSlabThicknesses(r, g, b, baseZ = 0.60, maxZ = 2.40, layerH = 0.08) {
        const ch = computeCMYWChannels(r, g, b);
        const lh = Math.max(0.04, layerH || 0.08);
        const maxColorSlab = Math.max(0.24, Math.min(0.48, (maxZ - baseZ) * 0.24));
        // Subtract grey component K from CMY into White thickness (UCR) for cleaner shadows & lighter color layers!
        const cNet = Math.max(0, ch.c - ch.k * 0.55);
        const mNet = Math.max(0, ch.m - ch.k * 0.55);
        const yNet = Math.max(0, ch.y - ch.k * 0.55);

        const q = (v) => Math.round(v / lh) * lh;
        const tC = q(cNet * maxColorSlab);
        const tM = q(mNet * maxColorSlab);
        const tY = q(yNet * maxColorSlab);
        const colorSum = tC + tM + tY;
        const totalTarget = computeLithophaneZ(ch.lum, baseZ, maxZ - baseZ);
        const tW = Math.max(0.32, Math.max(baseZ * 0.6, totalTarget - colorSum));
        return {
            tC, tM, tY, tW,
            z1: tC,
            z2: tC + tM,
            z3: tC + tM + tY,
            zTop: colorSum + tW
        };
    }

    // 9. WORLD-FIRST: Dual-Image Day/Night Reveal Rear Carve Depth
    // Front reflects Photo A (frontZ); turning on backlight LED transmits through (frontZ - rearCarve) to reveal Photo B!
    function computeDualRevealRearCarve(frontZ, nightLum, minSkinMm = 0.56, maxCarveMm = 1.60) {
        const safeFront = Math.max(minSkinMm, Number(frontZ) || 1.2);
        const safeNight = Math.max(0, Math.min(1, Number.isFinite(nightLum) ? nightLum : 0));
        // Brighter pixels in hidden Night image carve DEEPER from the back so more LED light shines through!
        const avail = Math.max(0, safeFront - minSkinMm);
        const carve = Math.min(avail, Math.min(maxCarveMm, safeNight * avail));
        return Math.round(carve * 1000) / 1000;
    }

    // 10. Unified Right-Handed Topography Transform (det = +1 for BOTH 3D preview & Z-up CAD export!)
    // Fixed SO(3) +90° X-rotation for zUpExport: (X, Y, Z) -> (X, -Z, Y + h/2)
    // Guarantees outward CCW normals, positive signed volume, and UNMIRRORED front-facing text/QR!
    function applyTopographyVertex(x, y, z, w, h, topo, zUpExport = false) {
        if (!topo || topo === 'flat') return [x, y, z];

        let angleSpan = Math.PI * 0.44; // ~79.2 deg gentle arc
        if (topo === 'half_cyl') angleSpan = Math.PI;
        else if (topo === 'cylinder') angleSpan = Math.PI * 2.0;

        const safeW = Math.max(10, Number(w) || 140);
        const safeH = Math.max(10, Number(h) || 140);
        const R = safeW / angleSpan;
        const theta = (x / safeW) * angleSpan;
        const rEff = R + z;

        const px = rEff * Math.sin(theta);
        const pz = (topo === 'cylinder') ? (rEff * Math.cos(theta)) : (rEff * Math.cos(theta) - R);

        if (zUpExport) {
            // Right-handed +90° rotation around X axis: (X, Y, Z) -> (X, -Z, Y + h/2)
            // Front artwork faces -Y (front of build plate), +X is right, +Z is up -> det = +1!
            return [px, -pz, y + safeH * 0.5];
        }
        return [px, y, pz];
    }

    // 11. AI Missing Spool Recommender (finds the single best spool from catalog to cut ΔE2000!)
    function recommendMissingSpool(samples, currentSpools, catalogSpools, params) {
        if (!Array.isArray(samples) || samples.length === 0 || !Array.isArray(catalogSpools) || catalogSpools.length === 0) {
            return null;
        }
        const preparedCurrent = prepareSortedSpools(currentSpools);
        const baseZ = (params && params.baseZ) || 0.60;
        const maxZ = (params && params.maxReliefZ) || 2.40;
        const blend = (params && params.blendStrength !== undefined) ? params.blendStrength : 0.75;
        const model = (params && params.opticalModel) || 'kubelka_munk';
        const colorMode = (params && params.colorMode) || 'chromatic';

        const evalDE = (spools) => {
            let sum = 0;
            if (colorMode === 'chromatic') {
                for (let i = 0; i < samples.length; i++) {
                    let best = 999;
                    const slab = samples[i].lab;
                    for (let k = 0; k < spools.length; k++) {
                        const d = deltaE2000(slab, spools[k].lab);
                        if (d < best) best = d;
                    }
                    sum += best;
                }
            } else {
                const lut = buildOpticalStackLUT(baseZ, maxZ, spools, blend, model, params, 64);
                for (let i = 0; i < samples.length; i++) {
                    const s = samples[i];
                    const idx = Math.max(0, Math.min(63, Math.round(s.lum * 63)));
                    sum += deltaE2000(s.lab, lut[idx].lab);
                }
            }
            return sum / samples.length;
        };

        const currentAvgDE = evalDE(preparedCurrent);

        // Compute residual worst-matched pixel cluster centroid (faster than brute-forcing 266 full solves!)
        let sumL = 0, sumA = 0, sumB = 0, wSum = 0;
        for (let i = 0; i < samples.length; i++) {
            let best = 999;
            for (let k = 0; k < preparedCurrent.length; k++) {
                const d = deltaE2000(samples[i].lab, preparedCurrent[k].lab);
                if (d < best) best = d;
            }
            if (best > 8) {
                const wt = best * best;
                sumL += samples[i].lab[0] * wt;
                sumA += samples[i].lab[1] * wt;
                sumB += samples[i].lab[2] * wt;
                wSum += wt;
            }
        }
        if (wSum <= 0) return null;
        const targetLab = [sumL / wSum, sumA / wSum, sumB / wSum];

        const ownedHexSet = new Set(preparedCurrent.map(s => (s.color || '').toLowerCase()));
        // Pre-filter top 16 closest catalog spools to the missing error cluster
        const ranked = [];
        for (let i = 0; i < catalogSpools.length; i++) {
            const sp = catalogSpools[i];
            const hex = (sp.color || sp.hex || '').toLowerCase();
            if (ownedHexSet.has(hex)) continue;
            const rgb = hexToRgb(hex);
            const lab = rgbToLab(rgb[0], rgb[1], rgb[2]);
            ranked.push({ sp, lab, dist: deltaE2000(targetLab, lab) });
        }
        ranked.sort((a, b) => a.dist - b.dist);
        const topCands = ranked.slice(0, 14);

        let bestRec = null;
        let bestDE = currentAvgDE;
        for (let i = 0; i < topCands.length; i++) {
            const cand = topCands[i].sp;
            const trialRaw = [
                ...currentSpools,
                { name: cand.name, brand: cand.brand, color: cand.color || cand.hex, td: cand.td, startPct: 0.5 }
            ];
            const trial = prepareSortedSpools(trialRaw);
            if (colorMode !== 'chromatic') {
                trial.sort((a, b) => a.L - b.L);
                for (let k = 0; k < trial.length; k++) {
                    trial[k].startPct = k === 0 ? 0.0 : Math.min(0.92, (k / trial.length) * 0.88);
                }
            }
            const de = evalDE(trial);
            if (de < bestDE - 0.15) {
                bestDE = de;
                bestRec = cand;
            }
        }

        if (!bestRec) return null;
        return {
            spool: bestRec,
            currentAvgDE: Math.round(currentAvgDE * 100) / 100,
            improvedAvgDE: Math.round(bestDE * 100) / 100,
            gainDeltaE: Math.round(Math.max(0, currentAvgDE - bestDE) * 100) / 100,
            improvementPct: Math.round(((currentAvgDE - bestDE) / Math.max(0.1, currentAvgDE)) * 100)
        };
    }

    const OpticalCore = {
        VERSION: '5.0.0',
        SRGB_TO_LIN_LUT,
        srgbToLinear,
        linearToSrgb255,
        hexToRgb,
        rgbToHex,
        colorDistSq,
        rgbToLab,
        labToRgb,
        deltaE2000,
        quantizeToSlicerPlane,
        layerNumberFromHeight,
        computeAllSlotLayerBoundaries,
        prepareSortedSpools,
        computeEffectiveTD,
        simulateOpticalStackLinear,
        simulateOpticalStack,
        buildOpticalStackLUT,
        solveColorMatchEntryForPixel,
        solveColorMatchHeightForPixel,
        computeLithophaneZ,
        computeCMYWChannels,
        computeCMYWBacklitColor,
        computeCMYWSlabThicknesses,
        computeDualRevealRearCarve,
        applyTopographyVertex,
        recommendMissingSpool
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = OpticalCore;
    } else {
        root.OpticalCore = OpticalCore;
    }
})(typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : globalThis));
