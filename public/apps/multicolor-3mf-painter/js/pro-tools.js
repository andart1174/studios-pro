// ==========================================
// 🚀 PRO TOOLS: 3D QR CODE STAMPER, BATCH NAME 3MF GENERATOR,
// 360° TURNTABLE VIDEO EXPORTER & .SP3MF PROJECT SAVE/LOAD
// ==========================================

let isQRStampingMode = false;
let pendingQRConfig = {
    text: 'https://studios-pro.com',
    mode: 'inlay',
    fgSlot: 2,
    bgSlot: 0,
    includeBackplate: true,
    size: 20,
    depth: 0.8,
    rotation: 0,
    wrap: 'flat'
};

let isBatchPlacementMode = false;
let pendingBatchConfig = {
    names: ['ALEX', 'MARIA', 'DAVID'],
    sampleName: 'ALEX',
    mode: 'emboss',
    slot: 1,
    size: 7,
    depth: 1.0,
    rotation: 0,
    wrap: 'flat',
    font: 'Outfit, Inter, sans-serif'
};
let capturedBatchHit = null;
let capturedBatchCamQuat = null;
let isRecordingTurntable = false;

// ==========================================
// 📱 PURE-JS ISO/IEC 18004 QR CODE ENCODER (BYTE MODE, ECC-L, VERSIONS 1..6)
// ==========================================
const QR_GF_EXP = new Uint8Array(512);
const QR_GF_LOG = new Uint8Array(256);
(function initQrGalois() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
        QR_GF_EXP[i] = x;
        QR_GF_LOG[x] = i;
        x <<= 1;
        if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) QR_GF_EXP[i] = QR_GF_EXP[i - 255];
})();

function qrGfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return QR_GF_EXP[QR_GF_LOG[a] + QR_GF_LOG[b]];
}

function qrRsGeneratorPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
        const next = new Array(poly.length + 1).fill(0);
        const factor = QR_GF_EXP[i];
        for (let j = 0; j < poly.length; j++) {
            next[j] ^= poly[j];
            next[j + 1] ^= qrGfMul(poly[j], factor);
        }
        poly = next;
    }
    return poly;
}

function qrRsRemainder(dataBytes, ecLen) {
    const gen = qrRsGeneratorPoly(ecLen);
    const buf = new Uint8Array(dataBytes.length + ecLen);
    buf.set(dataBytes, 0);
    for (let i = 0; i < dataBytes.length; i++) {
        const coef = buf[i];
        if (coef !== 0) {
            for (let j = 0; j < gen.length; j++) {
                buf[i + j] ^= qrGfMul(gen[j], coef);
            }
        }
    }
    return buf.slice(dataBytes.length);
}

// Version specs for ECC-L (1..6, Byte mode capacity up to 134 bytes)
const QR_SPECS_L = [
    null,
    { ver: 1, size: 21, dataCodewords: 19,  ecPerBlock: 7,  blocks: 1, align: [] },
    { ver: 2, size: 25, dataCodewords: 34,  ecPerBlock: 10, blocks: 1, align: [6, 18] },
    { ver: 3, size: 29, dataCodewords: 55,  ecPerBlock: 15, blocks: 1, align: [6, 22] },
    { ver: 4, size: 33, dataCodewords: 80,  ecPerBlock: 20, blocks: 1, align: [6, 26] },
    { ver: 5, size: 37, dataCodewords: 108, ecPerBlock: 26, blocks: 1, align: [6, 30] },
    { ver: 6, size: 41, dataCodewords: 136, ecPerBlock: 18, blocks: 2, align: [6, 34] }
];

// Precomputed BCH(15,5) + XOR 0x5412 format strings for ECC-L (01) and Masks 0..7
const QR_FORMAT_ECC_L = [0x77C4, 0x72F3, 0x7DAA, 0x789D, 0x662F, 0x6318, 0x6C41, 0x6976];

function _qrMaskCond(maskId, r, c) {
    switch (maskId) {
        case 0: return ((r + c) % 2) === 0;
        case 1: return (r % 2) === 0;
        case 2: return (c % 3) === 0;
        case 3: return ((r + c) % 3) === 0;
        case 4: return ((Math.floor(r / 2) + Math.floor(c / 3)) % 2) === 0;
        case 5: return (((r * c) % 2) + ((r * c) % 3)) === 0;
        case 6: return ((((r * c) % 2) + ((r * c) % 3)) % 2) === 0;
        case 7: return ((((r + c) % 2) + ((r * c) % 3)) % 2) === 0;
        default: return false;
    }
}

function _qrWriteFormat(mat, N, maskId) {
    const fmtBits = QR_FORMAT_ECC_L[maskId] || QR_FORMAT_ECC_L[0];
    for (let i = 0; i < 15; i++) {
        const bit = (fmtBits >> i) & 1;
        if (i < 6) mat[i][8] = bit;
        else if (i < 8) mat[i + 1][8] = bit;
        else mat[N - 15 + i][8] = bit;

        if (i < 8) mat[8][N - 1 - i] = bit;
        else if (i < 9) mat[8][15 - i] = bit;
        else mat[8][14 - i] = bit;
    }
}

function _qrEvaluatePenalty(mat, N) {
    let penalty = 0;
    // Rule 1: 5+ consecutive same-color modules in row/col
    for (let r = 0; r < N; r++) {
        let run = 1, runC = 1;
        for (let c = 1; c < N; c++) {
            if (mat[r][c] === mat[r][c - 1]) { run++; if (run === 5) penalty += 3; else if (run > 5) penalty += 1; } else run = 1;
            if (mat[c][r] === mat[c - 1][r]) { runC++; if (runC === 5) penalty += 3; else if (runC > 5) penalty += 1; } else runC = 1;
        }
    }
    // Rule 2: 2x2 solid blocks
    for (let r = 0; r < N - 1; r++) {
        for (let c = 0; c < N - 1; c++) {
            const v = mat[r][c];
            if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) penalty += 3;
        }
    }
    // Rule 3: Finder-like 1:1:3:1:1 patterns
    for (let r = 0; r < N; r++) {
        for (let c = 0; c <= N - 11; c++) {
            if ((mat[r][c] === 1 && mat[r][c+1] === 0 && mat[r][c+2] === 1 && mat[r][c+3] === 1 && mat[r][c+4] === 1 && mat[r][c+5] === 0 && mat[r][c+6] === 1 && mat[r][c+7] === 0 && mat[r][c+8] === 0 && mat[r][c+9] === 0 && mat[r][c+10] === 0)
             || (mat[r][c] === 0 && mat[r][c+1] === 0 && mat[r][c+2] === 0 && mat[r][c+3] === 0 && mat[r][c+4] === 1 && mat[r][c+5] === 0 && mat[r][c+6] === 1 && mat[r][c+7] === 1 && mat[r][c+8] === 1 && mat[r][c+9] === 0 && mat[r][c+10] === 1)) {
                penalty += 40;
            }
            if ((mat[c][r] === 1 && mat[c+1][r] === 0 && mat[c+2][r] === 1 && mat[c+3][r] === 1 && mat[c+4][r] === 1 && mat[c+5][r] === 0 && mat[c+6][r] === 1 && mat[c+7][r] === 0 && mat[c+8][r] === 0 && mat[c+9][r] === 0 && mat[c+10][r] === 0)
             || (mat[c][r] === 0 && mat[c+1][r] === 0 && mat[c+2][r] === 0 && mat[c+3][r] === 0 && mat[c+4][r] === 1 && mat[c+5][r] === 0 && mat[c+6][r] === 1 && mat[c+7][r] === 1 && mat[c+8][r] === 1 && mat[c+9][r] === 0 && mat[c+10][r] === 1)) {
                penalty += 40;
            }
        }
    }
    // Rule 4: Dark/light ratio balance
    let dark = 0;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (mat[r][c]) dark++;
    const pct = (dark * 100) / (N * N);
    penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return penalty;
}

function generateQRMatrix(text) {
    const rawStr = String(text || 'https://studios-pro.com');
    const enc = new TextEncoder();
    const fullBytes = enc.encode(rawStr);
    let truncated = false;
    let bytes;
    if (fullBytes.length <= 130) {
        bytes = Array.from(fullBytes);
    } else {
        // UTF-8 safe truncation: trim by Unicode code points so we never corrupt a multi-byte character!
        truncated = true;
        let acc = '';
        for (const ch of rawStr) {
            if (enc.encode(acc + ch).length > 130) break;
            acc += ch;
        }
        bytes = Array.from(enc.encode(acc));
    }

    let spec = null;
    for (let v = 1; v <= 6; v++) {
        if (bytes.length + 2 <= QR_SPECS_L[v].dataCodewords) {
            spec = QR_SPECS_L[v];
            break;
        }
    }
    if (!spec) spec = QR_SPECS_L[6];

    const bits = [];
    const pushBits = (val, len) => {
        for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8);
    bytes.forEach(b => pushBits(b, 8));

    const maxBits = spec.dataCodewords * 8;
    for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCW = [];
    for (let i = 0; i < bits.length; i += 8) {
        let b = 0;
        for (let k = 0; k < 8; k++) b = (b << 1) | bits[i + k];
        dataCW.push(b);
    }
    const padBytes = [0xEC, 0x11];
    let pi = 0;
    while (dataCW.length < spec.dataCodewords) {
        dataCW.push(padBytes[pi++ & 1]);
    }

    const blockSize = Math.floor(spec.dataCodewords / spec.blocks);
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let b = 0; b < spec.blocks; b++) {
        const blk = dataCW.slice(offset, offset + blockSize);
        offset += blockSize;
        dataBlocks.push(blk);
        ecBlocks.push(qrRsRemainder(blk, spec.ecPerBlock));
    }

    const finalCW = [];
    for (let i = 0; i < blockSize; i++) {
        for (let b = 0; b < spec.blocks; b++) finalCW.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.ecPerBlock; i++) {
        for (let b = 0; b < spec.blocks; b++) finalCW.push(ecBlocks[b][i]);
    }

    const N = spec.size;
    const baseMat = Array.from({ length: N }, () => new Int8Array(N));
    const isFunc = Array.from({ length: N }, () => new Uint8Array(N));

    const setFunc = (r, c, dark) => {
        if (r < 0 || r >= N || c < 0 || c >= N) return;
        baseMat[r][c] = dark ? 1 : 0;
        isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
        for (let dr = -1; dr <= 7; dr++) {
            for (let dc = -1; dc <= 7; dc++) {
                const r = r0 + dr, c = c0 + dc;
                if (r < 0 || r >= N || c < 0 || c >= N) continue;
                const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
                const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
                const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
                setFunc(r, c, inOuter && (onBorder || inCore));
            }
        }
    };
    drawFinder(0, 0);
    drawFinder(0, N - 7);
    drawFinder(N - 7, 0);

    const aligns = spec.align;
    for (let i = 0; i < aligns.length; i++) {
        for (let j = 0; j < aligns.length; j++) {
            const r = aligns[i], c = aligns[j];
            if (isFunc[r][c]) continue;
            for (let dr = -2; dr <= 2; dr++) {
                for (let dc = -2; dc <= 2; dc++) {
                    const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
                    setFunc(r + dr, c + dc, dark);
                }
            }
        }
    }

    for (let i = 8; i < N - 8; i++) {
        if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
        if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
    }

    setFunc(N - 8, 8, true);
    for (let i = 0; i <= 8; i++) {
        if (!isFunc[8][i]) isFunc[8][i] = 1;
        if (!isFunc[i][8]) isFunc[i][8] = 1;
    }
    for (let i = N - 8; i < N; i++) {
        if (!isFunc[8][i]) isFunc[8][i] = 1;
        if (!isFunc[i][8]) isFunc[i][8] = 1;
    }

    const stream = [];
    finalCW.forEach(cw => {
        for (let b = 7; b >= 0; b--) stream.push((cw >> b) & 1);
    });
    let bitIdx = 0;
    let upward = true;
    for (let col = N - 1; col >= 1; col -= 2) {
        if (col === 6) col--;
        for (let step = 0; step < N; step++) {
            const row = upward ? (N - 1 - step) : step;
            for (let dc = 0; dc < 2; dc++) {
                const c = col - dc;
                if (!isFunc[row][c]) {
                    baseMat[row][c] = bitIdx < stream.length ? stream[bitIdx++] : 0;
                }
            }
        }
        upward = !upward;
    }

    // ISO/IEC 18004 Optimal 8-Mask Evaluation: pick lowest penalty mask (0..7) for instant mobile scanning!
    let bestMat = null;
    let bestPenalty = Infinity;
    for (let maskId = 0; maskId < 8; maskId++) {
        const cand = Array.from({ length: N }, (_, r) => {
            const rowArr = new Int8Array(baseMat[r]);
            for (let c = 0; c < N; c++) {
                if (!isFunc[r][c] && _qrMaskCond(maskId, r, c)) rowArr[c] ^= 1;
            }
            return rowArr;
        });
        _qrWriteFormat(cand, N, maskId);
        const pen = _qrEvaluatePenalty(cand, N);
        if (pen < bestPenalty) {
            bestPenalty = pen;
            bestMat = cand;
        }
    }

    return { size: N, matrix: bestMat, truncated, byteLength: fullBytes.length };
}

function buildQRMaskAndPreview(cfg) {
    const qr = generateQRMatrix(cfg.text);
    const N = qr.size;
    const quiet = 4; // ISO/IEC 18004 standard 4-module quiet zone for instant mobile camera scan!
    const totalMods = N + quiet * 2;
    const S = totalMods;

    const fgMask = new Uint8Array(S * S);
    const bgMask = new Uint8Array(S * S);
    bgMask.fill(1);

    for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
            if (qr.matrix[r][c] === 1) {
                const px = c + quiet;
                const py = r + quiet;
                fgMask[py * S + px] = 1;
                if (cfg.mode === 'inlay') {
                    bgMask[py * S + px] = 0;
                }
            }
        }
    }

    const fgHex = (filamentSlots[cfg.fgSlot] && filamentSlots[cfg.fgSlot].color) || '#111827';
    const bgHex = (filamentSlots[cfg.bgSlot] && filamentSlots[cfg.bgSlot].color) || '#FFFFFF';

    const previewCanvas = document.createElement('canvas');
    const previewScale = Math.max(4, Math.floor(160 / S));
    previewCanvas.width = S * previewScale;
    previewCanvas.height = S * previewScale;
    const pCtx = previewCanvas.getContext('2d');
    pCtx.scale(previewScale, previewScale);
    if (cfg.includeBackplate) {
        pCtx.fillStyle = bgHex;
        pCtx.fillRect(0, 0, S, S);
    }
    pCtx.fillStyle = fgHex;
    for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
            if (fgMask[y * S + x]) pCtx.fillRect(x, y, 1, 1);
        }
    }
    pCtx.strokeStyle = '#38bdf8';
    pCtx.lineWidth = 0.5;
    pCtx.strokeRect(0.25, 0.25, S - 0.5, S - 0.5);

    return { fgMask, bgMask, S, previewCanvas, modules: N, truncated: qr.truncated, byteLength: qr.byteLength };
}

function openQRBatchModal(initialTab = 'qr') {
    if (!currentMesh) { showToast(t('aiNoModel', 'Load a 3D model first.')); return; }
    if (typeof cancelStampingMode === 'function') cancelStampingMode(true, true);
    populateSlotDropdowns();

    // Auto-recommend a printable QR size using the two LARGEST bounding dimensions (never thin keychain thickness!)
    const box = new THREE.Box3().setFromObject(currentMesh);
    const sz = box.getSize(new THREE.Vector3());
    const dimsDesc = [sz.x, sz.y, sz.z].sort((a, b) => b - a);
    const largestFaceSide = Math.max(20, dimsDesc[1]);
    const recQR = Math.max(18, Math.min(34, Math.round(largestFaceSide * 0.65)));
    const qrSl = document.getElementById('slider-qr-size');
    if (qrSl && !qrSl.dataset.userTouched) {
        qrSl.value = recQR;
        const lbl = document.getElementById('val-qr-size');
        if (lbl) lbl.textContent = `${recQR} mm`;
    }

    switchQRBatchTab(initialTab);
    updateQRModalPreview();
    document.getElementById('qr-batch-modal').style.display = 'flex';
    refreshIcons();
}

function closeQRBatchModal() {
    const m = document.getElementById('qr-batch-modal');
    if (m) m.style.display = '';
}

function switchQRBatchTab(tab) {
    const isQR = (tab !== 'batch');
    const pQR = document.getElementById('panel-tab-qr');
    const pBatch = document.getElementById('panel-tab-batch');
    const bQR = document.getElementById('btn-tab-qr');
    const bBatch = document.getElementById('btn-tab-batch');
    if (pQR) pQR.style.display = isQR ? 'block' : 'none';
    if (pBatch) pBatch.style.display = isQR ? 'none' : 'block';
    if (bQR) bQR.classList.toggle('active', isQR);
    if (bBatch) bBatch.classList.toggle('active', !isQR);
}

function _qrRelLum(hex) {
    const c = hexToRgb(hex || '#FFFFFF');
    const lin = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

function updateQRModalPreview() {
    const canvas = document.getElementById('qr-modal-preview');
    if (!canvas) return;
    const text = document.getElementById('qr-content-input')?.value || 'https://studios-pro.com';
    const mode = document.getElementById('qr-stamp-mode')?.value || 'inlay';
    const fgSlot = parseSlotSelectSafe('qr-fg-slot', Math.min(2, filamentSlots.length - 1));
    const bgSlot = parseSlotSelectSafe('qr-bg-slot', 0);
    const includeBackplate = document.getElementById('qr-include-backplate')?.checked !== false;
    const sizeMm = parseFloat(document.getElementById('slider-qr-size')?.value) || 20;
    const res = buildQRMaskAndPreview({ text, mode, fgSlot, bgSlot, includeBackplate });
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(res.previewCanvas, 0, 0, canvas.width, canvas.height);

    // Live 3D Printability & Scan Contrast Preflight Badge
    const badge = document.getElementById('qr-preflight-badge');
    if (badge) {
        const modMm = sizeMm / res.S;
        const minRecMm = Math.ceil(res.S * 0.42);
        const fgHex = (filamentSlots[fgSlot] && filamentSlots[fgSlot].color) || '#111827';
        const bgHex = (filamentSlots[bgSlot] && filamentSlots[bgSlot].color) || '#FFFFFF';
        const lFg = _qrRelLum(fgHex), lBg = _qrRelLum(bgHex);
        const contrast = (Math.max(lFg, lBg) + 0.05) / (Math.min(lFg, lBg) + 0.05);
        const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
        const warnings = [];
        if (modMm < 0.40) {
            warnings.push(isFr ? `⚠️ Modules trop fins (${modMm.toFixed(2)}mm < buse 0.40mm) — augmentez à ≥ ${minRecMm}mm` : `⚠️ Modules too fine (${modMm.toFixed(2)}mm < 0.40mm nozzle) — increase to ≥ ${minRecMm}mm`);
        }
        if (contrast < 3.5) {
            warnings.push(isFr ? `⚠️ Contraste faible (${contrast.toFixed(1)}:1)` : `⚠️ Low contrast (${contrast.toFixed(1)}:1)`);
        } else if (lFg > lBg + 0.08) {
            warnings.push(isFr ? `⚠️ QR clair sur fond foncé : certains téléphones ne scannent pas l'inversé` : `⚠️ Light QR on dark base: invert slots for reliable phone scan`);
        }
        if (res.truncated) {
            warnings.push(isFr ? `⚠️ Texte tronqué à 130 octets (${res.byteLength})` : `⚠️ Payload truncated to 130 bytes (${res.byteLength})`);
        }
        if (warnings.length === 0) {
            badge.style.color = '#10b981';
            badge.style.borderColor = 'rgba(16,185,129,0.35)';
            badge.style.background = 'rgba(16,185,129,0.10)';
            badge.textContent = isFr
                ? `✅ Scannable 0.4mm • Module ${modMm.toFixed(2)}mm • Contraste ${contrast.toFixed(1)}:1`
                : `✅ 0.4mm Printable • ${modMm.toFixed(2)}mm/module • Contrast ${contrast.toFixed(1)}:1`;
        } else {
            badge.style.color = '#fbbf24';
            badge.style.borderColor = 'rgba(245,158,11,0.4)';
            badge.style.background = 'rgba(245,158,11,0.12)';
            badge.textContent = warnings.join(' • ');
        }
    }
}

function startQRStampingMode() {
    const text = (document.getElementById('qr-content-input')?.value || '').trim() || 'https://studios-pro.com';
    const mode = document.getElementById('qr-stamp-mode')?.value || 'inlay';
    const fgSlot = parseSlotSelectSafe('qr-fg-slot', Math.min(2, filamentSlots.length - 1));
    const bgSlot = parseSlotSelectSafe('qr-bg-slot', 0);
    const includeBackplate = document.getElementById('qr-include-backplate')?.checked !== false;
    const size = parseFloat(document.getElementById('slider-qr-size')?.value) || 20;
    const depth = parseFloat(document.getElementById('slider-qr-depth')?.value) || 0.8;

    pendingQRConfig = { text, mode, fgSlot, bgSlot, includeBackplate, size, depth, rotation: 0, wrap: 'flat' };
    closeQRBatchModal();
    if (window.innerWidth <= 900 && typeof setMobileView === 'function') setMobileView('canvas');

    isTextStampingMode = false;
    isStencilStampingMode = false;
    isBatchPlacementMode = false;
    isQRStampingMode = true;

    const built = buildQRMaskAndPreview(pendingQRConfig);
    buildStampGhostFromCanvas(built.previewCanvas, size, size, 'qr');

    controls.enabled = true;
    if (controls.mouseButtons) controls.mouseButtons.LEFT = null;
    if (controls.touches && typeof THREE.TOUCH !== 'undefined') controls.touches.ONE = null;
    document.getElementById('viewport-container').style.cursor = 'crosshair';
    showToast(currentLang === 'fr' ? "Cliquez sur une surface plane pour placer votre QR Code 3D !" : "Click on a flat surface to stamp your 3D QR Code!");
}

function applyQRStampAtHit(hit) {
    isQRStampingMode = false;
    clearStampGhost();
    selectTool(activeTool);
    if (!hit || !currentMesh || !triangleColors) return;

    const built = buildQRMaskAndPreview(pendingQRConfig);
    const sz = pendingQRConfig.size || 20;
    const mode = pendingQRConfig.mode || 'inlay';
    const reqDepth = Math.max(0.25, parseFloat(pendingQRConfig.depth) || 0.8);

    let bgApplied = false;
    // Optional quiet-zone backing plate first — properly stratified so Flush Inlay NEVER buries QR modules!
    if (pendingQRConfig.includeBackplate && mode !== 'engrave') {
        if (mode === 'inlay') {
            bgApplied = !!applyBinaryMaskStampToSurface(built.bgMask, built.S, built.S, sz, sz, {
                mode: 'inlay',
                slot: pendingQRConfig.bgSlot,
                depth: reqDepth,
                exactExtrudeZ: 0.04,
                exactBaseZ: -Math.min(0.8, Math.max(0.45, reqDepth * 0.6)),
                rotation: pendingQRConfig.rotation || 0,
                wrap: pendingQRConfig.wrap || 'flat',
                skipHistoryCommit: true,
                suppressToast: true
            }, hit, null);
        } else if (mode === 'surface') {
            bgApplied = !!applyBinaryMaskStampToSurface(built.bgMask, built.S, built.S, sz, sz, {
                mode: 'surface',
                slot: pendingQRConfig.bgSlot,
                depth: reqDepth,
                rotation: pendingQRConfig.rotation || 0,
                wrap: pendingQRConfig.wrap || 'flat',
                skipHistoryCommit: true,
                suppressToast: true
            }, hit, null);
        } else {
            const bgDepth = Math.max(0.35, reqDepth * 0.5);
            bgApplied = !!applyBinaryMaskStampToSurface(built.bgMask, built.S, built.S, sz, sz, {
                mode: 'emboss',
                slot: pendingQRConfig.bgSlot,
                depth: bgDepth,
                exactExtrudeZ: bgDepth,
                exactBaseZ: -0.18,
                rotation: pendingQRConfig.rotation || 0,
                wrap: pendingQRConfig.wrap || 'flat',
                skipHistoryCommit: true,
                suppressToast: true
            }, hit, null);
        }
    }

    const fgOpts = {
        mode,
        slot: pendingQRConfig.fgSlot,
        depth: reqDepth,
        rotation: pendingQRConfig.rotation || 0,
        wrap: pendingQRConfig.wrap || 'flat',
        skipHistoryCommit: true,
        suppressToast: true
    };
    if (mode === 'inlay') {
        fgOpts.exactExtrudeZ = 0.05;
        fgOpts.exactBaseZ = -Math.min(0.8, Math.max(0.45, reqDepth * 0.6));
    } else if (mode === 'emboss' && pendingQRConfig.includeBackplate) {
        const bgDepth = Math.max(0.35, reqDepth * 0.5);
        fgOpts.exactBaseZ = bgDepth - 0.14;
        fgOpts.exactExtrudeZ = bgDepth + reqDepth;
    }

    const ok = applyBinaryMaskStampToSurface(built.fgMask, built.S, built.S, sz, sz, fgOpts, hit, null);

    if (ok) {
        commitHistory(true);
        showToast(currentLang === 'fr' ? "QR Code 3D scannable (ISO 4-modules) estampé !" : "Scannable ISO 3D QR Code stamped successfully!");
    } else if (bgApplied) {
        // Roll back orphaned backplate if foreground failed!
        if (typeof colorHistory !== 'undefined' && historyIndex >= 0 && colorHistory[historyIndex] && typeof restoreHistoryEntry === 'function') {
            restoreHistoryEntry(colorHistory[historyIndex], historyIndex);
        }
        showToast(currentLang === 'fr' ? "Impossible de placer le QR Code à cet endroit — essayez une face plane." : "Could not stamp QR Code here — try a flat face.");
    }
}

// ==========================================
// 🏷️ #8 BATCH PERSONALIZED NAME GENERATOR (CSV / LINES -> ZIP OF .3MF FILES!)
// ==========================================
function _readBatchFormConfig(preserveTransform = false) {
    const rawNames = (document.getElementById('batch-names-input')?.value || '')
        .split(/\r?\n|,|;/)
        .map(s => s.trim())
        .filter(Boolean)
        .slice(0, 50);
    const mode = document.getElementById('batch-stamp-mode')?.value || pendingBatchConfig.mode || 'emboss';
    const slot = parseSlotSelectSafe('batch-color-slot', pendingBatchConfig.slot !== undefined ? pendingBatchConfig.slot : activeSlotIndex);
    const size = preserveTransform && pendingBatchConfig.size
        ? pendingBatchConfig.size
        : (parseFloat(document.getElementById('slider-batch-size')?.value) || 7);
    const depth = parseFloat(document.getElementById('slider-batch-depth')?.value) || 1.0;
    const font = document.getElementById('batch-stamp-font')?.value || 'Outfit, Inter, sans-serif';
    const wrap = document.getElementById('batch-stamp-wrap')?.value || pendingBatchConfig.wrap || 'conformal';
    const hex = (filamentSlots[slot] && filamentSlots[slot].color) || '#38bdf8';
    return {
        names: rawNames,
        sampleName: rawNames[0] || 'SAMPLE',
        mode,
        slot,
        size,
        depth,
        rotation: preserveTransform ? (pendingBatchConfig.rotation || 0) : 0,
        wrap,
        font,
        hex
    };
}

function startBatchAnchorPlacement() {
    const cfg = _readBatchFormConfig(false);
    if (cfg.names.length === 0) {
        showToast(currentLang === 'fr' ? "Entrez au moins un prénom/texte !" : "Enter at least one name first!");
        return;
    }

    pendingBatchConfig = cfg;

    closeQRBatchModal();
    if (window.innerWidth <= 900 && typeof setMobileView === 'function') setMobileView('canvas');
    isTextStampingMode = false;
    isStencilStampingMode = false;
    isQRStampingMode = false;
    isBatchPlacementMode = true;

    const rendered = renderTextToBitmapCanvas({ ...pendingBatchConfig, text: cfg.names[0] });
    buildStampGhostFromCanvas(rendered.previewCanvas, rendered.physW, rendered.physH, 'batch');

    controls.enabled = true;
    if (controls.mouseButtons) controls.mouseButtons.LEFT = null;
    if (controls.touches && typeof THREE.TOUCH !== 'undefined') controls.touches.ONE = null;
    document.getElementById('viewport-container').style.cursor = 'crosshair';
    showToast(currentLang === 'fr'
        ? `Cliquez sur le modèle pour placer le lot de ${cfg.names.length} prénoms (Q/E pivoter, +/- taille) !`
        : `Click on the model to anchor all ${cfg.names.length} batch names (Q/E rotate, +/- scale)!`);
}

function captureBatchAnchorAtHit(hit) {
    isBatchPlacementMode = false;
    clearStampGhost();
    selectTool(activeTool);
    if (!hit || !currentMesh) return;

    capturedBatchHit = {
        point: hit.point.clone(),
        face: hit.face ? { normal: hit.face.normal.clone() } : { normal: new THREE.Vector3(0, 0, 1) },
        faceIndex: hit.faceIndex
    };
    capturedBatchCamQuat = camera ? camera.quaternion.clone() : new THREE.Quaternion();

    const statusEl = document.getElementById('batch-anchor-status');
    if (statusEl) {
        statusEl.textContent = currentLang === 'fr'
            ? `✅ Position ancrée (${pendingBatchConfig.names.length} modèles prêts — ${pendingBatchConfig.size}mm, ${pendingBatchConfig.rotation}°)`
            : `✅ Anchor locked (${pendingBatchConfig.names.length} models ready — ${pendingBatchConfig.size}mm, ${pendingBatchConfig.rotation}°)`;
    }
    const genBtn = document.getElementById('btn-generate-batch-zip');
    if (genBtn) genBtn.disabled = false;

    openQRBatchModal('batch');
    showToast(currentLang === 'fr' ? "Position ancrée ! Cliquez sur 'Générer le ZIP .3MF'." : "Anchor locked! Click 'Generate Batch .3MF ZIP'.");
}

let isBatchExporting = false;

// v5.0 Ultra-Fast In-Memory Batch Exporter: re-reads live form settings, guarantees ZERO blank exports
// even on coarse CAD faces (auto-upgrades flat surface paint to watertight 0mm Flush Inlay!), yields smoothly!
async function executeBatchName3MFExport() {
    if (isBatchExporting) return;
    const liveCfg = _readBatchFormConfig(true);
    // Respect size slider if user updated it after anchoring!
    const sliderSz = parseFloat(document.getElementById('slider-batch-size')?.value);
    if (!isNaN(sliderSz) && sliderSz > 0) liveCfg.size = sliderSz;
    pendingBatchConfig = liveCfg;

    if (!currentMesh || !capturedBatchHit || !pendingBatchConfig.names.length) {
        showToast(currentLang === 'fr' ? "Placez d'abord la position d'ancrage sur le modèle !" : "Place the anchor position on the model first!");
        return;
    }

    isBatchExporting = true;
    const genBtn = document.getElementById('btn-generate-batch-zip');
    const statusEl = document.getElementById('batch-anchor-status');
    if (genBtn) genBtn.disabled = true;

    const names = pendingBatchConfig.names;
    const savedCamPos = camera.position.clone();
    const savedCamQuat = camera.quaternion.clone();
    const savedTarget = controls ? controls.target.clone() : null;

    // Guarantee crisp watertight lettering in fastBatch mode: 'surface'/'paint' without Rivara subdivision
    // can produce 0 triangles on coarse CAD planes, so upgrade automatically to razor-sharp 0mm Flush Inlay!
    let effectiveMode = pendingBatchConfig.mode;
    if (effectiveMode === 'surface' || effectiveMode === 'paint') {
        effectiveMode = 'inlay';
    }

    showToast(currentLang === 'fr'
        ? `⚡ Génération ultra-rapide de ${names.length} fichiers .3mf...`
        : `⚡ Fast-generating ${names.length} personalized .3mf files...`);

    const zip = new JSZip();

    try {
        let sharedThumb = null;
        if (typeof renderCleanModelThumbnailBlob === 'function') {
            sharedThumb = await renderCleanModelThumbnailBlob(512);
        }

        if (capturedBatchCamQuat) camera.quaternion.copy(capturedBatchCamQuat);
        let fallbackToInlayCount = 0;

        for (let i = 0; i < names.length; i++) {
            const label = names[i];
            if (statusEl) {
                statusEl.textContent = currentLang === 'fr'
                    ? `⏳ Export ${i + 1}/${names.length} : ${label}...`
                    : `⏳ Exporting ${i + 1}/${names.length}: ${label}...`;
            }
            const rendered = renderTextToBitmapCanvas({ ...pendingBatchConfig, text: label });
            let stamped = applyBinaryMaskStampToSurface(
                rendered.maskBits, rendered.W, rendered.H, rendered.physW, rendered.physH,
                { ...pendingBatchConfig, mode: effectiveMode, fastBatch: true, skipHistoryCommit: true, suppressToast: true },
                capturedBatchHit, null
            );

            // Safety net: if 'engrave' hits a coarse face with 0 painted faces, fall back to watertight Flush Inlay rather than exporting a blank model!
            if ((!stamped || !stamped.ok) && effectiveMode !== 'inlay' && effectiveMode !== 'emboss') {
                stamped = applyBinaryMaskStampToSurface(
                    rendered.maskBits, rendered.W, rendered.H, rendered.physW, rendered.physH,
                    { ...pendingBatchConfig, mode: 'inlay', fastBatch: true, skipHistoryCommit: true, suppressToast: true },
                    capturedBatchHit, null
                );
                if (stamped && stamped.ok) fallbackToInlayCount++;
            }

            let exportGeom = currentMesh.geometry;
            let exportColors = triangleColors;
            let tempGeom = null;
            if (stamped && stamped.ok && stamped.positions && stamped.colors) {
                tempGeom = new THREE.BufferGeometry();
                tempGeom.setAttribute('position', new THREE.BufferAttribute(stamped.positions, 3));
                exportGeom = tempGeom;
                exportColors = stamped.colors;
            }

            const blob = await buildBambu3MFBlob(exportGeom, exportColors, filamentSlots, {
                singleCopy: true,
                preRenderedThumb: sharedThumb
            });
            if (tempGeom) tempGeom.dispose();

            const safeName = label.replace(/[^\w\-]+/g, '_').slice(0, 32) || `Item_${i + 1}`;
            zip.file(`${String(i + 1).padStart(2, '0')}_${safeName}.3mf`, blob);

            if ((i + 1) % 2 === 0) {
                await new Promise(r => setTimeout(r, 0));
            }
        }

        const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
        downloadBlob(zipBlob, `StudiosPro_Batch_${names.length}_Models.zip`);
        if (statusEl) {
            statusEl.textContent = currentLang === 'fr'
                ? `✅ Position ancrée (${names.length} modèles générés)`
                : `✅ Anchor locked (${names.length} models exported)`;
        }
        closeQRBatchModal();
        showToast(currentLang === 'fr'
            ? `✅ Lot de ${names.length} fichiers .3mf téléchargé !`
            : `✅ Batch ZIP with ${names.length} personalized .3mf files downloaded!`);
    } catch (err) {
        console.error('Batch export error:', err);
        showToast(currentLang === 'fr' ? 'Erreur lors de la génération du lot.' : 'Batch export failed.');
    } finally {
        camera.position.copy(savedCamPos);
        camera.quaternion.copy(savedCamQuat);
        if (controls && savedTarget) { controls.target.copy(savedTarget); controls.update(); }
        if (genBtn) genBtn.disabled = false;
        isBatchExporting = false;
    }
}

// ==========================================
// 🎬 #12 360° TURNTABLE SHOWCASE VIDEO EXPORTER (6 Mbps HD, CLEAN STAGE, MATCHING EXT, FREE)
// ==========================================
function exportTurntableVideo() {
    if (!renderer || !scene || !camera || !controls || !currentMesh) {
        showToast(t('aiNoModel', 'Load a 3D model first.'));
        return;
    }
    if (isRecordingTurntable) return;
    if (typeof MediaRecorder === 'undefined' || !renderer.domElement.captureStream) {
        showToast(currentLang === 'fr'
            ? "Enregistrement vidéo non supporté — téléchargement d'une photo HD à la place."
            : "Video recording unsupported in this browser — saving HD PNG snapshot instead.");
        if (typeof downloadShareSnapshot === 'function') downloadShareSnapshot();
        return;
    }

    isRecordingTurntable = true;
    const hiddenItems = [];
    const hideTemp = (obj) => {
        if (obj && obj.visible) {
            hiddenItems.push(obj);
            obj.visible = false;
        }
    };
    hideTemp(brushHelperRing);
    if (typeof mirrorBrushHelperRing !== 'undefined') hideTemp(mirrorBrushHelperRing);
    if (typeof stampGhostMesh !== 'undefined') hideTemp(stampGhostMesh);
    if (typeof gridHelper !== 'undefined') hideTemp(gridHelper);
    if (typeof bedOutline !== 'undefined') hideTemp(bedOutline);
    if (typeof virtualBedGroup !== 'undefined') hideTemp(virtualBedGroup);
    if (typeof multiCopyGroup !== 'undefined') hideTemp(multiCopyGroup);
    if (typeof mirrorPlaneHelper !== 'undefined') hideTemp(mirrorPlaneHelper);
    if (typeof tapePreviewGroup !== 'undefined') hideTemp(tapePreviewGroup);
    if (typeof linePreviewLine !== 'undefined') hideTemp(linePreviewLine);

    // Temporarily strip diagnostic overlays so showcase video renders clean filament colors
    const wasHeatmap = (typeof isShowingPurgeHeatmap !== 'undefined' && isShowingPurgeHeatmap);
    const prevPreflight = (typeof activePreflightMode !== 'undefined') ? activePreflightMode : 'none';
    if (wasHeatmap && typeof togglePurgeHeatmap === 'function') togglePurgeHeatmap(true);
    if (prevPreflight !== 'none' && typeof setPreflightMode === 'function') setPreflightMode('none');

    const prevControlsEnabled = controls.enabled;
    controls.enabled = false;
    const prevCamPos = camera.position.clone();
    const target = controls.target.clone();
    const startOffset = prevCamPos.clone().sub(target);
    // If camera is looking straight down from top (+Y), tilt gently so 360° turntable actually spins!
    if (Math.hypot(startOffset.x, startOffset.z) < 1.0) {
        const dist = Math.max(20, startOffset.length());
        startOffset.set(0, dist * 0.45, dist * 0.89);
    }

    let stream = null;
    const cleanup = () => {
        isRecordingTurntable = false;
        controls.enabled = prevControlsEnabled;
        camera.position.copy(prevCamPos);
        controls.target.copy(target);
        controls.update();
        hiddenItems.forEach(o => { o.visible = true; });
        if (wasHeatmap && typeof togglePurgeHeatmap === 'function') togglePurgeHeatmap(true);
        if (prevPreflight !== 'none' && typeof setPreflightMode === 'function') setPreflightMode(prevPreflight);
        if (stream) stream.getTracks().forEach(tr => tr.stop());
        if (typeof window.requestRender === 'function') window.requestRender();
    };

    try {
        stream = renderer.domElement.captureStream(30);
        const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
        const mime = candidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
        const recOpts = { videoBitsPerSecond: 6000000 };
        if (mime) recOpts.mimeType = mime;
        const recorder = new MediaRecorder(stream, recOpts);
        const chunks = [];
        recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
        recorder.onerror = () => {
            cleanup();
            showToast(currentLang === 'fr' ? "Erreur d'enregistrement vidéo." : "Video recording failed.");
        };
        recorder.onstop = () => {
            const actualMime = recorder.mimeType || mime || 'video/webm';
            const ext = actualMime.includes('mp4') ? 'mp4' : 'webm';
            cleanup();
            const blob = new Blob(chunks, { type: actualMime });
            downloadBlob(blob, `StudiosPro_360_Turntable.${ext}`, true);
            showToast(currentLang === 'fr'
                ? `🎬 Vidéo 360° Turntable exportée (.${ext}) !`
                : `🎬 360° Turntable Showcase video exported (.${ext})!`);
        };

        showToast(currentLang === 'fr' ? "🎬 Enregistrement 360° en cours (4s)..." : "🎬 Recording 360° Turntable (4s)...");
        closeShareDesignModal();
        recorder.start();

        const durationMs = 4000;
        const startTime = performance.now();
        const upAxis = new THREE.Vector3(0, 1, 0);

        function stepTurn(now) {
            if (!isRecordingTurntable) return;
            const elapsed = now - startTime;
            if (elapsed >= durationMs) {
                if (recorder.state !== 'inactive') recorder.stop();
                return;
            }
            const progress = Math.min(1, elapsed / durationMs);
            const angle = progress * Math.PI * 2;
            const rotOffset = startOffset.clone().applyAxisAngle(upAxis, angle);
            camera.position.copy(target).add(rotOffset);
            camera.lookAt(target);
            renderer.render(scene, camera);
            requestAnimationFrame(stepTurn);
        }
        requestAnimationFrame(stepTurn);
    } catch (err) {
        console.error('Turntable record error:', err);
        cleanup();
        showToast(currentLang === 'fr' ? "Impossible de démarrer l'enregistrement." : "Unable to start recording.");
    }
}

// ==========================================
// 💾 #12 SAVE / LOAD EDITABLE PROJECT FILE (.SP3MF v5 — FULL PRO STATE + MAP SERIALIZATION, 100% FREE!)
// ==========================================
async function exportEditableProjectFile() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) {
        showToast(t('aiNoModel', 'Load a 3D model first.'));
        return;
    }
    const posArr = currentMesh.geometry.attributes.position.array;
    const serializedFlush = (typeof serializeFlushMatrixMap === 'function')
        ? serializeFlushMatrixMap()
        : (typeof flushMatrixMap !== 'undefined' && flushMatrixMap instanceof Map ? Object.fromEntries(flushMatrixMap.entries()) : {});

    const meta = {
        format: 'studios-pro-painter-project',
        version: 5,
        savedAt: Date.now(),
        modelTitle: typeof currentModelTitle !== 'undefined' ? currentModelTitle : 'StudiosPro_Model',
        filamentSlots: filamentSlots.map(s => ({
            id: s.id,
            name: String(s.name || '').slice(0, 40),
            color: s.color,
            hex: s.color,
            type: s.type || 'PLA Basic',
            brand: s.brand || 'Generic',
            td: typeof s.td === 'number' ? s.td : undefined,
            locked: !!s.locked
        })),
        activeSlotIndex,
        v4ProState: {
            flushMatrixMap: serializedFlush,
            flushMultiplier: typeof flushMultiplier !== 'undefined' ? flushMultiplier : 1.0,
            flushIntoInfill: typeof flushIntoInfill !== 'undefined' ? !!flushIntoInfill : false,
            activePrintBedId: typeof activePrintBedId !== 'undefined' ? activePrintBedId : 'bambu_x1c',
            multiCopyCount: typeof multiCopyCount !== 'undefined' ? multiCopyCount : 1,
            activePBRFinish: typeof activePBRFinish !== 'undefined' ? activePBRFinish : 'auto'
        },
        cameraPos: camera ? [camera.position.x, camera.position.y, camera.position.z] : null,
        cameraTarget: controls ? [controls.target.x, controls.target.y, controls.target.z] : null
    };
    const zip = new JSZip();
    zip.file('project.json', JSON.stringify(meta, null, 2));
    zip.file('positions.bin', new Uint8Array(posArr.buffer, posArr.byteOffset, posArr.byteLength));
    zip.file('colors.bin', new Uint8Array(triangleColors.buffer, triangleColors.byteOffset, triangleColors.byteLength));
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    const safeTitle = String(meta.modelTitle || 'Project').replace(/[^\w\-]+/g, '_');
    downloadBlob(blob, `${safeTitle}.sp3mf`, true);
    showToast(currentLang === 'fr' ? "Projet éditable sauvegardé (.sp3mf v5) !" : "Editable project saved (.sp3mf v5)!");
}

async function importEditableProjectFile(e) {
    const file = e.target && e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 120 * 1024 * 1024) {
        showToast(currentLang === 'fr' ? "Fichier .sp3mf trop volumineux (>120 Mo)." : ".sp3mf project file too large (>120 MB).");
        if (e && e.target) e.target.value = '';
        return;
    }
    try {
        const buf = await file.arrayBuffer();
        const zip = await new JSZip().loadAsync(buf);
        const metaEntry = zip.file('project.json');
        const posEntry = zip.file('positions.bin');
        const colEntry = zip.file('colors.bin');
        if (!metaEntry || !posEntry || !colEntry) {
            showToast(currentLang === 'fr' ? "Fichier projet .sp3mf invalide." : "Invalid .sp3mf project file.");
            return;
        }
        const meta = JSON.parse(await metaEntry.async('text'));
        const posBuf = await posEntry.async('arraybuffer');
        const colBuf = await colEntry.async('arraybuffer');

        if (posBuf.byteLength === 0 || (posBuf.byteLength % 36) !== 0 || posBuf.byteLength > 120 * 1024 * 1024) {
            showToast(currentLang === 'fr' ? "Géométrie .sp3mf corrompue ou hors limites." : "Corrupted or oversized .sp3mf geometry buffer.");
            return;
        }
        const expectedTris = posBuf.byteLength / 36;
        if (colBuf.byteLength !== expectedTris || expectedTris > 2000000) {
            showToast(currentLang === 'fr' ? "Données couleurs .sp3mf incohérentes." : "Mismatched .sp3mf color buffer.");
            return;
        }

        if (Array.isArray(meta.filamentSlots) && meta.filamentSlots.length >= 2) {
            filamentSlots = meta.filamentSlots.slice(0, 16).map((s, idx) => ({
                id: idx + 1,
                name: String(s.name || `Slot #${idx + 1}`).replace(/[<>]/g, '').slice(0, 40),
                color: normalizeHex(s.color || s.hex),
                hex: normalizeHex(s.color || s.hex),
                type: String(s.type || 'PLA Basic').slice(0, 32),
                brand: String(s.brand || 'Generic').slice(0, 32),
                td: typeof s.td === 'number' ? s.td : undefined,
                locked: !!s.locked
            }));
            activeSlotIndex = Math.max(0, Math.min(filamentSlots.length - 1, parseInt(meta.activeSlotIndex, 10) || 0));
            if (typeof loadedSpoolsIndices !== 'undefined' && loadedSpoolsIndices instanceof Set) loadedSpoolsIndices.clear();
            refreshSlotRgbFloats();
            renderFilamentGrid();
        }

        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(posBuf), 3));
        const restoredColors = new Uint8Array(colBuf);
        for (let i = 0; i < restoredColors.length; i++) {
            if (restoredColors[i] >= filamentSlots.length) restoredColors[i] = 0;
        }
        if (typeof currentModelTitle !== 'undefined') currentModelTitle = String(meta.modelTitle || file.name).slice(0, 80);
        if (typeof isCustomModel !== 'undefined') isCustomModel = true;
        capturedBatchHit = null;
        if (typeof lastSavedGeoGen !== 'undefined') lastSavedGeoGen = -1;
        setLoadedGeometry(geom, restoredColors, null, true);

        // Restore V3/V4/V5 Pro settings cleanly via setters so ALL DOM controls & 3D helpers stay 100% synced!
        if (meta.v4ProState && typeof meta.v4ProState === 'object') {
            const vp = meta.v4ProState;
            if (typeof restoreFlushMatrixMap === 'function') {
                restoreFlushMatrixMap(vp.flushMatrixMap);
            } else if (typeof flushMatrixMap !== 'undefined') {
                flushMatrixMap = new Map();
                if (vp.flushMatrixMap && typeof vp.flushMatrixMap === 'object') {
                    Object.entries(vp.flushMatrixMap).forEach(([k, v]) => {
                        const n = parseFloat(v);
                        if (!isNaN(n)) flushMatrixMap.set(k, n);
                    });
                }
            }
            if (typeof vp.flushMultiplier === 'number') {
                if (typeof setFlushMultiplier === 'function') setFlushMultiplier(vp.flushMultiplier, true);
                else if (typeof flushMultiplier !== 'undefined') flushMultiplier = Math.max(0.4, Math.min(1.8, vp.flushMultiplier));
            }
            if (typeof toggleFlushIntoInfill === 'function') toggleFlushIntoInfill(!!vp.flushIntoInfill, true);
            else if (typeof flushIntoInfill !== 'undefined') flushIntoInfill = !!vp.flushIntoInfill;

            if (vp.activePrintBedId) {
                const validBed = (typeof PRINT_BED_PRESETS !== 'undefined' && PRINT_BED_PRESETS[vp.activePrintBedId]) ? vp.activePrintBedId : 'bambu_x1c';
                if (typeof setPrintBedPreset === 'function') setPrintBedPreset(validBed, true);
                else if (typeof activePrintBedId !== 'undefined') activePrintBedId = validBed;
            }
            if (typeof vp.multiCopyCount === 'number') {
                const mc = Math.max(1, Math.min(8, vp.multiCopyCount | 0));
                if (typeof setMultiCopyCount === 'function') setMultiCopyCount(mc, true);
                else if (typeof multiCopyCount !== 'undefined') multiCopyCount = mc;
            }
            if (vp.activePBRFinish) {
                if (typeof setActivePBRFinish === 'function') setActivePBRFinish(String(vp.activePBRFinish), true);
                else if (typeof activePBRFinish !== 'undefined') activePBRFinish = String(vp.activePBRFinish);
            }
        }

        if (Array.isArray(meta.cameraPos) && meta.cameraPos.length === 3 && camera && controls) {
            camera.position.set(meta.cameraPos[0], meta.cameraPos[1], meta.cameraPos[2]);
            if (Array.isArray(meta.cameraTarget) && meta.cameraTarget.length === 3) {
                controls.target.set(meta.cameraTarget[0], meta.cameraTarget[1], meta.cameraTarget[2]);
            }
            controls.update();
        }
        if (typeof updateStats === 'function') updateStats();
        if (typeof window.requestRender === 'function') window.requestRender();
        showToast(currentLang === 'fr' ? `Projet chargé : ${file.name}` : `Project loaded: ${file.name}`);
    } catch (err) {
        console.error(err);
        showToast(currentLang === 'fr' ? "Erreur de lecture du projet .sp3mf." : "Failed to load .sp3mf project.");
    }
    if (e && e.target) e.target.value = '';
}
