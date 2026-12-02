// ==========================================
// 📦 EXPORT ENGINE: BAMBU/ORCA/PRUSA 3MF, STL, SPLIT SLABS, MURAL DOVETAIL & HTML 3D
// ==========================================
let _isExportRunning = false;
let _toastHideTimer = null;

function openExportModal() {
    closeAllModals();
    if (typeof flushPending3DMeshIfDirty === 'function') flushPending3DMeshIfDirty();
    if (typeof renderPreflightScorecard === 'function') renderPreflightScorecard();
    const modal = document.getElementById('export-modal');
    if (modal) modal.style.display = 'flex';
}

function closeAllModals() {
    if (typeof stopLiveCameraTDStream === 'function') stopLiveCameraTDStream();
    ['export-modal', 'slicer-modal', 'share-modal', 'camera-td-modal', 'spool-rack-modal', 'mockup-modal', 'timelapse-modal', 'cost-modal', 'local-payment-modal'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });
}

function setExportQuality(q) {
    config.exportQuality = q;
    ['standard', 'hd', 'ultra'].forEach(k => {
        const el = document.getElementById(`q-pill-${k}`);
        if (el) el.classList.toggle('active', k === q);
    });
}

async function executeExport(format) {
    if (_isExportRunning) return false;
    _isExportRunning = true;
    const pBox = document.getElementById('export-progress-box');
    const pBar = document.getElementById('export-progress-bar');
    const pText = document.getElementById('export-status-text');

    try {
        if (typeof flushPending3DMeshIfDirty === 'function') flushPending3DMeshIfDirty();
        const chkQ = document.getElementById('chk-export-quantize');
        const chkF = document.getElementById('chk-export-frame');
        const chkA = document.getElementById('chk-export-adaptive');
        const profSel = document.getElementById('select-slicer-profile');
        const murConnSel = document.getElementById('select-mural-connector');
        if (chkQ) config.exportQuantize = chkQ.checked;
        if (chkF) config.exportIncludeFrame = chkF.checked;
        if (chkA) config.adaptiveMesh = chkA.checked;
        if (profSel) config.slicerProfile = profSel.value;
        if (murConnSel) config.muralConnector = murConnSel.value;

        if (pBox) pBox.style.display = 'block';
        if (pBar) pBar.style.width = '22%';
        if (pText) pText.innerText = currentLang === 'fr' ? 'Échantillonnage CAD Haute-Définition...' : 'High-Definition CAD Resampling...';
        await new Promise(r => setTimeout(r, 40));

        const options = {
            quality: config.exportQuality,
            quantize: config.exportQuantize,
            includeFrame: config.exportIncludeFrame,
            adaptiveMesh: config.adaptiveMesh,
            slicerProfile: config.slicerProfile || 'bambu_ams',
            muralConnector: config.muralConnector || 'dovetail'
        };

        if (format === 'stl') {
            if (pBar) pBar.style.width = '62%';
            if (pText) pText.innerText = currentLang === 'fr' ? 'Génération du STL binaire étanche (Worker)...' : 'Building watertight binary STL (Worker)...';
            await new Promise(r => setTimeout(r, 30));
            const blob = await generateBinarySTLAsync(options);
            if (!blob || blob.size < 84) throw new Error('Empty STL geometry');
            downloadFileDirect(blob, `StudiosPro_Filament_Painting_${Date.now()}.stl`);
        } else if (format === '3mf') {
            if (pBar) pBar.style.width = '60%';
            if (pText) pText.innerText = currentLang === 'fr' ? 'Injection Bambu/Orca AMS + Auto-Swap G-Code + DEFLATE...' : 'Injecting Bambu/Orca AMS + Auto-Swap G-Code + DEFLATE...';
            await new Promise(r => setTimeout(r, 50));
            const blob = await generate3MFPackage(options);
            if (!blob || blob.size < 64) throw new Error('Empty 3MF package');
            downloadFileDirect(blob, `StudiosPro_Filament_Painting_${Date.now()}.3mf`);
        } else if (format === 'stl_split') {
            if (pBar) pBar.style.width = '60%';
            if (pText) pText.innerText = currentLang === 'fr' ? 'Découpe des solides étanches par filament...' : 'Slicing watertight per-filament STLs...';
            await new Promise(r => setTimeout(r, 50));
            const blob = await generateSplitLayerSTLsZip(options);
            if (!blob || blob.size < 64) throw new Error('Empty Split ZIP');
            downloadFileDirect(blob, `StudiosPro_Split_Layers_${Date.now()}.zip`);
        } else if (format === 'mural_zip') {
            const gridN = parseInt(document.getElementById('select-mural-grid')?.value, 10) || 2;
            if (pBar) pBar.style.width = '55%';
            if (pText) pText.innerText = currentLang === 'fr' ? `Création Mural ${gridN}×${gridN} (.3MF + connecteurs)...` : `Building ${gridN}×${gridN} Multi-Color .3MF Wall Mural...`;
            await new Promise(r => setTimeout(r, 50));
            const blob = await generateWallMuralZip({ ...options, gridN });
            if (!blob || blob.size < 64) throw new Error('Empty Mural ZIP');
            downloadFileDirect(blob, `StudiosPro_Wall_Mural_${gridN}x${gridN}_3MF_${Date.now()}.zip`);
        } else if (format === 'triptych_zip') {
            if (pBar) pBar.style.width = '55%';
            if (pText) pText.innerText = currentLang === 'fr' ? 'Création Triptyque 3 Panneaux (.3MF ZIP)...' : 'Building 3-Panel Wall Triptych (.3MF ZIP)...';
            await new Promise(r => setTimeout(r, 50));
            const blob = await generateWallTriptychZip(options);
            if (!blob || blob.size < 64) throw new Error('Empty Triptych ZIP');
            downloadFileDirect(blob, `StudiosPro_Wall_Triptych_3Panels_3MF_${Date.now()}.zip`);
        } else if (format === 'html_3d') {
            if (pBar) pBar.style.width = '65%';
            if (pText) pText.innerText = currentLang === 'fr' ? 'Compilation de la visionneuse 3D HTML autonome...' : 'Packaging standalone interactive 3D HTML showcase...';
            await new Promise(r => setTimeout(r, 40));
            const ok = await exportStandaloneHTML3DInternal();
            if (!ok) throw new Error('HTML 3D export failed');
        } else if (format === 'led_box') {
            if (pBar) pBar.style.width = '70%';
            if (pText) pText.innerText = currentLang === 'fr' ? 'Création du boîtier Lightbox LED USB-C + Cadre...' : 'Building Snap-Fit USB-C LED Lightbox Housing...';
            await new Promise(r => setTimeout(r, 40));
            const ok = exportLedLightboxHousingInternal();
            if (!ok) throw new Error('LED Box export failed');
        } else if (format === 'snap_frame') {
            if (pBar) pBar.style.width = '72%';
            if (pText) pText.innerText = currentLang === 'fr' ? 'Génération du cadre décoratif clipsable (.STL)...' : 'Building Snap-On Decorative Frame Rail (.STL)...';
            await new Promise(r => setTimeout(r, 40));
            const ok = exportSnapOnFrameRailInternal();
            if (!ok) throw new Error('Snap-On Frame export failed');
        } else if (format === 'creator_pack') {
            if (pBar) pBar.style.width = '50%';
            if (pText) pText.innerText = currentLang === 'fr' ? 'Assemblage du Pack Créateur MakerWorld / Printables...' : 'Packaging MakerWorld / Printables Creator Pack...';
            await new Promise(r => setTimeout(r, 40));
            const ok = await exportMakerWorldPublishingPackInternal();
            if (!ok) throw new Error('Creator Pack export failed');
        } else {
            return false;
        }

        if (pBar) pBar.style.width = '100%';
        if (pText) pText.innerText = currentLang === 'fr' ? 'Exportation terminée !' : 'Export Complete!';
        await new Promise(r => setTimeout(r, 260));

        closeAllModals();
        showToast(format === 'mural_zip'
            ? (translations[currentLang]?.toastMuralExported || 'Wall Mural ZIP exported!')
            : (format === 'triptych_zip'
                ? (translations[currentLang]?.toastTriptychExported || '🖼️ 3-Panel Wall Triptych (.3MF ZIP) exported!')
                : (translations[currentLang]?.toastExportSuccess || 'Export complete!')));
        return true;
    } catch (err) {
        console.error('Export failed:', err);
        showToast(currentLang === 'fr' ? '⚠️ Erreur lors de l’exportation.' : '⚠️ Export error occurred.');
        return false;
    } finally {
        _isExportRunning = false;
        if (pBox) pBox.style.display = 'none';
    }
}

// ==========================================
// 🧱 UNIFIED ULTRA-HD WATERTIGHT SOLID GENERATOR (100% PARITY WITH 3D PREVIEW + Z-UP!)
// ==========================================
// Real Male + Female Blind Underside Dovetail & Flush Rear Magnet Mural Interlocks
// - Guaranteed outward CCW normals on BOTH East & South dovetails via buildQuadPrismTris!
// - True FDM clearance compensating discrete heightfield grid slope!
// - Flush embedded rear magnet pockets (ZERO protruding 6.7mm collision & ZERO front punch-through!)
function getMuralDovetailTabZ(baseZ) {
    return Math.min(Math.max(0.48, baseZ * 0.50), 0.96);
}

function computeMuralFemaleDovetailDepthMm(x, y, w, h, baseZ, tileCrop, connectorType, gridPitchMm = 0.40) {
    if (!tileCrop || !connectorType || connectorType === 'none') return 0.0;
    const { rowTile, colTile } = tileCrop;
    const gridCols = tileCrop.gridCols || tileCrop.gridN || 1;
    const gridRows = tileCrop.gridRows || tileCrop.gridN || 1;
    const hw = w * 0.5, hh = h * 0.5;

    if (connectorType === 'magnets') {
        // Flush rear Ø6.3mm × 2.12mm neodymium magnet pockets along shared interior edges (6.5mm inward)
        // Pairs match across adjacent tiles with ZERO edge collision and >= 0.36mm front skin!
        const magR = 3.18;
        const pocketZ = Math.min(2.12, Math.max(0.48, baseZ - 0.36));
        const inset = 6.5;
        const hitsEdgeMag = (mx, my) => ((x - mx) * (x - mx) + (y - my) * (y - my)) <= (magR * magR);
        const yOff = h >= 50 ? [-h * 0.25, h * 0.25] : [0];
        const xOff = w >= 50 ? [-w * 0.25, w * 0.25] : [0];
        if (colTile > 0) { for (const cy of yOff) if (hitsEdgeMag(-hw + inset, cy)) return pocketZ; }
        if (colTile < gridCols - 1) { for (const cy of yOff) if (hitsEdgeMag(hw - inset, cy)) return pocketZ; }
        if (rowTile > 0) { for (const cx of xOff) if (hitsEdgeMag(cx, hh - inset)) return pocketZ; }
        if (rowTile < gridRows - 1) { for (const cx of xOff) if (hitsEdgeMag(cx, -hh + inset)) return pocketZ; }
        return 0.0;
    }

    if (connectorType !== 'dovetail') return 0.0;
    // Prevent corner pocket cross-overlap on tiny tiles
    const useSingleCenter = (w < 44 || h < 44);
    const clearXY = 0.38 + Math.min(0.65, gridPitchMm * 0.45); // compensates heightfield cell ramp!
    const tabNeckHalf = 4.4 * 0.5 + clearXY;
    const tabHeadHalf = 7.2 * 0.5 + clearXY;
    const tabDepth = 4.2 + clearXY;
    const pocketZ = Math.min(baseZ - 0.44, getMuralDovetailTabZ(baseZ) + 0.18);
    if (pocketZ <= 0.24) return 0.0;

    const yPositions = useSingleCenter ? [0] : [-h * 0.24, h * 0.24];
    const xPositions = useSingleCenter ? [0] : [-w * 0.24, w * 0.24];

    // West interior edge (-X, colTile > 0): receives East male dovetails of neighbor (colTile - 1)
    if (colTile > 0) {
        const u = x - (-hw);
        if (u >= -0.05 && u <= tabDepth) {
            const frac = Math.max(0, Math.min(1, u / 4.2));
            const halfW = tabNeckHalf + (tabHeadHalf - tabNeckHalf) * frac;
            for (const ty of yPositions) {
                if (Math.abs(y - ty) <= halfW) return pocketZ;
            }
        }
    }

    // North interior edge (+Y, rowTile > 0): receives South male dovetails of neighbor (rowTile - 1)
    if (rowTile > 0) {
        const v = hh - y;
        if (v >= -0.05 && v <= tabDepth) {
            const frac = Math.max(0, Math.min(1, v / 4.2));
            const halfW = tabNeckHalf + (tabHeadHalf - tabNeckHalf) * frac;
            for (const tx of xPositions) {
                if (Math.abs(x - tx) <= halfW) return pocketZ;
            }
        }
    }
    return 0.0;
}

function buildInterlockingMuralConnectors(w, h, baseZ, tileCrop, connectorType) {
    if (!tileCrop || connectorType !== 'dovetail') return [];
    // Never emit floating external connectors on non-rectangular shapes
    if (config.outlineShape && config.outlineShape !== 'rect') return [];
    const { rowTile, colTile } = tileCrop;
    const gridCols = tileCrop.gridCols || tileCrop.gridN || 1;
    const gridRows = tileCrop.gridRows || tileCrop.gridN || 1;
    const tris = [];
    const hw = w * 0.5, hh = h * 0.5;
    const tabZ = getMuralDovetailTabZ(baseZ);
    const useSingleCenter = (w < 44 || h < 44);
    const yPositions = useSingleCenter ? [0] : [-h * 0.24, h * 0.24];
    const xPositions = useSingleCenter ? [0] : [-w * 0.24, w * 0.24];

    // Exact neck width 4.4mm AT tile edge (u = 0) with straight 0.6mm internal anchor stem!
    const neckH = 2.2, headH = 3.6, tabDepth = 4.2;
    if (colTile < gridCols - 1) {
        yPositions.forEach(ty => {
            // Straight internal anchor stem inside East edge
            tris.push(...createBoxTris(hw - 0.6, hw + 0.05, ty - neckH, ty + neckH, 0, tabZ));
            // Flaring East dovetail tongue (guaranteed CCW outward normals via buildQuadPrismTris!)
            tris.push(...buildQuadPrismTris(
                [hw, ty - neckH],
                [hw + tabDepth, ty - headH],
                [hw + tabDepth, ty + headH],
                [hw, ty + neckH],
                0, tabZ
            ));
        });
    }
    if (rowTile < gridRows - 1) {
        xPositions.forEach(tx => {
            // Straight internal anchor stem inside South edge
            tris.push(...createBoxTris(tx - neckH, tx + neckH, -hh - 0.05, -hh + 0.6, 0, tabZ));
            // Flaring South dovetail tongue (CCW: top-left -> bottom-left -> bottom-right -> top-right -> ZERO inside-out normals!)
            tris.push(...buildQuadPrismTris(
                [tx - neckH, -hh],
                [tx - headH, -hh - tabDepth],
                [tx + headH, -hh - tabDepth],
                [tx + neckH, -hh],
                0, tabZ
            ));
        });
    }
    return tris;
}

function buildWatertightReliefData(options = {}) {
    if (!sourceImage && (!processedCanvas.width || !processedCanvas.height)) return null;

    // Respect Export Quality pills properly (standard=220, hd=360, ultra=480)
    let maxRes = options.quality === 'standard' ? 220 : (options.quality === 'ultra' ? 480 : 360);
    if (options.tileCrop) {
        maxRes = options.quality === 'ultra' ? 256 : (options.quality === 'hd' ? 208 : 168);
    }
    if (activeQRStamp && !options.tileCrop) {
        maxRes = Math.max(maxRes, 288);
    }

    const gridCols = options.tileCrop ? (options.tileCrop.gridCols || options.tileCrop.gridN || 1) : 1;
    const gridRows = options.tileCrop ? (options.tileCrop.gridRows || options.tileCrop.gridN || 1) : 1;
    const w = Math.max(20, (config.width || 140) / gridCols);
    const h = Math.max(20, (config.height || 140) / gridRows);
    const plaqueAspect = h / w;

    // Symmetric resolution clamping (prevents memory explosion on tall/portrait images!)
    let targetCols, targetRows;
    if (w >= h) {
        targetCols = maxRes;
        targetRows = Math.max(64, Math.min(maxRes, Math.round(maxRes * plaqueAspect)));
    } else {
        targetRows = maxRes;
        targetCols = Math.max(64, Math.min(maxRes, Math.round(maxRes / plaqueAspect)));
    }

    const expCanvas = document.createElement('canvas');
    expCanvas.width = targetCols;
    expCanvas.height = targetRows;
    const ctx = expCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (processedCanvas && processedCanvas.width > 0) {
        if (options.tileCrop) {
            const { rowTile, colTile } = options.tileCrop;
            const sw = processedCanvas.width / gridCols;
            const sh = processedCanvas.height / gridRows;
            ctx.drawImage(processedCanvas, colTile * sw, rowTile * sh, sw, sh, 0, 0, targetCols, targetRows);
        } else {
            ctx.drawImage(processedCanvas, 0, 0, targetCols, targetRows);
        }
    } else if (sourceImage) {
        ctx.drawImage(sourceImage, 0, 0, targetCols, targetRows);
    }

    // REMOVED redundant double Gaussian blur so exports stay razor-sharp like the 3D preview!
    const imgData = ctx.getImageData(0, 0, targetCols, targetRows);
    const data = imgData.data;

    const cols = targetCols;
    const rows = targetRows;
    const baseZ = typeof getEffectiveRearBaseZ === 'function' ? getEffectiveRearBaseZ(options) : Math.max(0.20, config.baseThickness || 0.60);
    const maxReliefZ = typeof getEffectiveMaxReliefZ === 'function' ? getEffectiveMaxReliefZ(options) : Math.max(baseZ + 0.4, config.maxRelief || 2.4);
    const layerH = Math.max(0.04, config.layerHeight || 0.08);
    const N = cols * rows;
    const gridPitchMm = Math.max(w / Math.max(1, cols - 1), h / Math.max(1, rows - 1));

    const positions = new Float32Array(N * 2 * 3);
    const reliefHeights = new Float32Array(N);
    const botHeights = new Float32Array(N);
    const baseLumGrid = new Float32Array(N);

    const parsedFilaments = filaments.map((f, idx) => {
        const { startZ } = (typeof getSlotStartZAndLayer === 'function')
            ? getSlotStartZAndLayer(idx, options)
            : { startZ: idx === 0 ? 0 : (baseZ + f.startPct * (maxReliefZ - baseZ)) };
        return {
            idx,
            color: f.color,
            rgb: hexToRgb(f.color),
            startPct: idx === 0 ? 0 : f.startPct,
            td: f.td || 3.0,
            startZ
        };
    });
    const baseRgbCache = parsedFilaments[0] ? parsedFilaments[0].rgb : [17, 24, 39];
    const ditherPct = config.opticalDithering !== undefined ? config.opticalDithering : 20;
    // Nozzle-aware Bayer block size eliminates unprintable <0.4mm single-pixel AMS dots in Save-Poop mode!
    const nozzleDitherBlock = (config.savePoopMode !== false)
        ? Math.max(1, Math.round(((config.nozzleSize || 0.4) * 1.15) / Math.max(0.1, gridPitchMm)))
        : 1;

    // Optional Color-Match Stratified O(1) LUT
    const colorMatchLUT = (config.colorMode === 'stratified' && config.colorMatchStratified && typeof OpticalCore !== 'undefined')
        ? OpticalCore.buildOpticalStackLUT(baseZ, maxReliefZ, filaments, (config.tdOpticalBlend !== undefined ? config.tdOpticalBlend : 65) / 100, config.opticalModel || 'kubelka_munk', {
            quantizePlanes: config.quantizeOpticalPlanes !== false,
            firstLayerHeight: config.firstLayerHeight || 0.20,
            layerHeight: layerH
        }, 128)
        : null;

    // Include removeCanvasBg & cameo_dome in background RGB computation (fixes die-cut export!)
    const needBg = (config.bgMode === 'flatten_bg' || config.bgMode === 'cameo_dome' || (config.sculpturalDome && config.sculpturalDome > 0) || config.removeCanvasBg);
    const cachedBgRgb = needBg
        ? computeBorderBackgroundRGB(colorDataBuffer || data, (colorDataBuffer && processedCanvas.width) ? processedCanvas.width : cols, (colorDataBuffer && processedCanvas.height) ? processedCanvas.height : rows)
        : [0, 0, 0];

    const globalColOff = options.tileCrop ? (options.tileCrop.colTile * (cols - 1)) : 0;
    const globalRowOff = options.tileCrop ? (options.tileCrop.rowTile * (rows - 1)) : 0;

    function getBestFilamentIndex(r, g, b, zVal, vertIdx) {
        let vc = 0, vr = 0;
        if (vertIdx !== undefined) {
            vc = vertIdx % cols;
            vr = Math.floor(vertIdx / cols);
            const gNormX = options.tileCrop
                ? (options.tileCrop.colTile + (vc / Math.max(1, cols - 1))) / gridCols
                : (vc / Math.max(1, cols - 1));
            const gNormY = options.tileCrop
                ? (options.tileCrop.rowTile + (vr / Math.max(1, rows - 1))) / gridRows
                : (vr / Math.max(1, rows - 1));
            const vnx = gNormX * 2.0 - 1.0;
            const vny = 1.0 - gNormY * 2.0;
            if (isOutsideOutlineShape(vnx, vny, config.outlineShape)) return 0;

            const qrSample = sampleActiveQRStamp(gNormX, gNormY);
            if (qrSample !== null) {
                return qrSample ? 0 : Math.max(0, parsedFilaments.length - 1);
            }
            const waveSample = sampleActiveSoundwave(gNormX, gNormY);
            if (waveSample !== null) {
                return (waveSample === true || waveSample === 1) ? Math.max(0, parsedFilaments.length - 1) : 0;
            }
            if (filamentSlotBuffer && processedCanvas && processedCanvas.width > 0) {
                const origC = Math.min(processedCanvas.width - 1, Math.round(gNormX * (processedCanvas.width - 1)));
                const origR = Math.min(processedCanvas.height - 1, Math.round(gNormY * (processedCanvas.height - 1)));
                const pIdx = origR * processedCanvas.width + origC;
                if (filamentSlotBuffer[pIdx] !== 255 && filamentSlotBuffer[pIdx] < parsedFilaments.length) {
                    return filamentSlotBuffer[pIdx];
                }
            }
        }
        if (config.colorMode === 'chromatic') {
            return findClosestFilamentWithDither(r, g, b, globalColOff + vc, globalRowOff + vr, parsedFilaments, ditherPct, nozzleDitherBlock);
        } else {
            let fIdx = 0;
            for (let k = 1; k < parsedFilaments.length; k++) {
                if (zVal >= parsedFilaments[k].startZ - 1e-4) fIdx = k;
            }
            return fIdx;
        }
    }

    const sharpAmt = (config.detailSharpness || 0) * 0.032;
    const activeTopo = options.tileCrop ? 'flat' : (config.topography || 'flat');
    const reliefSpan = maxReliefZ - baseZ;

    // Pass 0: Pre-populate baseLumGrid from single consistent source (fixes detailSharpness gamma offset bug!)
    for (let r = 0; r < rows; r++) {
        const gNormY = options.tileCrop
            ? (options.tileCrop.rowTile + (r / Math.max(1, rows - 1))) / gridRows
            : (r / Math.max(1, rows - 1));
        for (let c = 0; c < cols; c++) {
            const topIdx = r * cols + c;
            const imgIdx = topIdx * 4;
            let lum = (0.299 * data[imgIdx] + 0.587 * data[imgIdx + 1] + 0.114 * data[imgIdx + 2]) / 255.0;
            if (processedCanvas && processedCanvas.width > 0 && heightDataBuffer) {
                const gNormX = options.tileCrop
                    ? (options.tileCrop.colTile + (c / Math.max(1, cols - 1))) / gridCols
                    : (c / Math.max(1, cols - 1));
                const origC = Math.min(processedCanvas.width - 1, Math.round(gNormX * (processedCanvas.width - 1)));
                const origR = Math.min(processedCanvas.height - 1, Math.round(gNormY * (processedCanvas.height - 1)));
                const pIdx = origR * processedCanvas.width + origC;
                if (heightDataBuffer.length > pIdx && Number.isFinite(heightDataBuffer[pIdx])) lum = heightDataBuffer[pIdx];
            }
            baseLumGrid[topIdx] = lum;
        }
    }

    // Pass 1: Unified height computation (100% parity with engine-3d.js & OpticalCore!)
    for (let r = 0; r < rows; r++) {
        const y = h * 0.5 - (r / Math.max(1, rows - 1)) * h;
        const gNormY = options.tileCrop
            ? (options.tileCrop.rowTile + (r / Math.max(1, rows - 1))) / gridRows
            : (r / Math.max(1, rows - 1));
        const ny = 1.0 - gNormY * 2.0;

        for (let c = 0; c < cols; c++) {
            const x = -w * 0.5 + (c / Math.max(1, cols - 1)) * w;
            const gNormX = options.tileCrop
                ? (options.tileCrop.colTile + (c / Math.max(1, cols - 1))) / gridCols
                : (c / Math.max(1, cols - 1));
            const nx = gNormX * 2.0 - 1.0;
            const outsideShape = isOutsideOutlineShape(nx, ny, config.outlineShape);

            const topIdx = r * cols + c;
            const imgIdx = topIdx * 4;
            const red = data[imgIdx], green = data[imgIdx + 1], blue = data[imgIdx + 2];

            let lum = baseLumGrid[topIdx];
            let userFilSlot = null;
            let userZDelta = 0;
            let origPIdx = -1;

            if (processedCanvas && processedCanvas.width > 0) {
                const origC = Math.min(processedCanvas.width - 1, Math.round(gNormX * (processedCanvas.width - 1)));
                const origR = Math.min(processedCanvas.height - 1, Math.round(gNormY * (processedCanvas.height - 1)));
                origPIdx = origR * processedCanvas.width + origC;
                if (filamentSlotBuffer && filamentSlotBuffer[origPIdx] !== 255 && filamentSlotBuffer[origPIdx] < parsedFilaments.length) {
                    userFilSlot = filamentSlotBuffer[origPIdx];
                }
                if (customZDeltaBuffer && customZDeltaBuffer[origPIdx] !== 0) {
                    userZDelta = customZDeltaBuffer[origPIdx];
                }
            }

            // Sharpen strictly against baseLumGrid (ZERO gamma offset!)
            if (sharpAmt > 0.001 && userFilSlot === null) {
                const rUp = Math.max(0, r - 1), rDn = Math.min(rows - 1, r + 1);
                const cLt = Math.max(0, c - 1), cRt = Math.min(cols - 1, c + 1);
                const avgN = (baseLumGrid[rUp * cols + c] + baseLumGrid[rDn * cols + c] + baseLumGrid[r * cols + cLt] + baseLumGrid[r * cols + cRt]) * 0.25;
                lum = Math.max(0, Math.min(1, lum + (lum - avgN) * sharpAmt * 3.5));
            }

            // Optional Color-Match Stratified height override (separates iso-luminant Red/Blue cleanly!)
            if (colorMatchLUT && userFilSlot === null) {
                lum = OpticalCore.solveColorMatchHeightForPixel(red, green, blue, lum, colorMatchLUT, 0.14);
            }

            if (config.bgMode === 'vignette' && userFilSlot === null) {
                const rSq = nx * nx + ny * ny;
                lum *= Math.max(0.08, 1.0 - rSq * 0.42);
            } else if (config.bgMode === 'flatten_bg' && userFilSlot === null) {
                const dBg = Math.sqrt(colorDistSq(red, green, blue, cachedBgRgb[0], cachedBgRgb[1], cachedBgRgb[2]));
                if (dBg < 55) lum *= (dBg / 55) * 0.35;
            } else if (config.bgMode === 'cameo_dome') {
                lum = computeSculpturalBasReliefZ(lum, nx, ny, red, green, blue, cachedBgRgb, Math.max(45, config.sculpturalDome || 45));
            }

            if (config.sculpturalDome > 0 && config.bgMode !== 'cameo_dome') {
                lum = computeSculpturalBasReliefZ(lum, nx, ny, red, green, blue, cachedBgRgb, config.sculpturalDome);
            }

            if (config.smartCutoutActive && config.smartCutoutMode === 'flatten' && smartCutoutMask && origPIdx >= 0 && smartCutoutMask[origPIdx] === 1) {
                lum = 0.0;
            }

            let z;
            if (config.colorMode === 'cmyw') {
                const ch = OpticalCore.computeCMYWChannels(red, green, blue);
                z = OpticalCore.computeLithophaneZ(ch.lum, baseZ, reliefSpan);
            } else if (config.colorMode === 'luminance') {
                // FIXED: True inverted backlit Monochrome Lithophane geometry (dark = thick, bright = thin!)
                z = OpticalCore.computeLithophaneZ(lum, baseZ, reliefSpan);
            } else {
                z = baseZ + lum * reliefSpan;
            }

            // Auto Silk/Gold Accent Bevel Layer — matches 3D preview thresholds exactly (Stratified mode)!
            if (config.autoSilkBevel && config.colorMode === 'stratified' && userFilSlot === null && r > 0 && r < rows - 1 && c > 0 && c < cols - 1) {
                const gx = Math.abs(baseLumGrid[topIdx + 1] - baseLumGrid[topIdx - 1]);
                const gy = Math.abs(baseLumGrid[topIdx + cols] - baseLumGrid[topIdx - cols]);
                const grad = Math.hypot(gx, gy);
                if (grad > 0.24 && lum > 0.62) {
                    z = Math.max(z, maxReliefZ - layerH);
                }
            }

            if (userFilSlot !== null && (config.colorMode === 'stratified' || isDrawingTemplateActive)) {
                const filStartZ = parsedFilaments[userFilSlot].startZ || (baseZ + parsedFilaments[userFilSlot].startPct * reliefSpan);
                z = Math.min(maxReliefZ, Math.max(baseZ, filStartZ) + (userFilSlot > 0 ? Math.max(0.16, layerH * 2) : 0.0));
            }
            if (userZDelta !== 0) {
                z += userZDelta;
            }

            const waveSample = sampleActiveSoundwave(gNormX, gNormY);
            if (waveSample !== null && !outsideShape) {
                z = (waveSample === true || waveSample === 1) ? maxReliefZ : Math.max(baseZ, maxReliefZ - Math.max(0.24, layerH * 3));
            }

            const qrSample = sampleActiveQRStamp(gNormX, gNormY);
            if (qrSample !== null && !outsideShape) {
                if (config.colorMode === 'stratified') {
                    z = qrSample ? baseZ : maxReliefZ;
                } else {
                    z = qrSample ? maxReliefZ : Math.max(baseZ, maxReliefZ - Math.max(0.24, layerH * 3));
                }
            }

            const minZClamp = Math.max(0.44, baseZ * 0.5);
            if (options.quantize || (config.layerQuantizeStep && config.layerQuantizeStep > 0)) {
                const qStep = (config.layerQuantizeStep && config.layerQuantizeStep > 0) ? config.layerQuantizeStep : layerH;
                z = quantizeHeightToSlicerLayer(z, qStep, minZClamp, maxReliefZ + 0.64);
            } else {
                z = Math.max(minZClamp, Math.min(maxReliefZ + 0.64, z));
            }

            // Parity with 3D preview (no razor-thin 0.55*baseZ perimeter chamfer drop!)
            if (outsideShape) z = baseZ;
            reliefHeights[topIdx] = z;
            if (options.tileCrop) {
                const femalePocket = computeMuralFemaleDovetailDepthMm(x, y, w, h, baseZ, options.tileCrop, options.muralConnector, gridPitchMm);
                const rearMount = options.tileCrop.isTriptych ? computeRearCavityDepthMm(x, y, z, w, h, baseZ, origPIdx) : 0.0;
                botHeights[topIdx] = Math.min(Math.max(0, z - 0.44), Math.max(femalePocket, rearMount));
            } else {
                botHeights[topIdx] = computeRearCavityDepthMm(x, y, z, w, h, baseZ, origPIdx);
            }
        }
    }

    // Pass 1.5: Anti-spike clamp + guaranteed post-clamp cavity skin >= 0.44mm!
    if (config.bilateralEdgeLock) {
        const tmpZ = new Float32Array(reliefHeights);
        for (let r = 1; r < rows - 1; r++) {
            for (let c = 1; c < cols - 1; c++) {
                const idx = r * cols + c;
                const zc = tmpZ[idx];
                const nAvg = (tmpZ[idx - 1] + tmpZ[idx + 1] + tmpZ[idx - cols] + tmpZ[idx + cols]) * 0.25;
                const maxDiff = Math.max(
                    Math.abs(zc - tmpZ[idx - 1]), Math.abs(zc - tmpZ[idx + 1]),
                    Math.abs(zc - tmpZ[idx - cols]), Math.abs(zc - tmpZ[idx + cols])
                );
                if (maxDiff > 0.72 && Math.abs(zc - nAvg) > 0.45) {
                    reliefHeights[idx] = nAvg + (zc - nAvg) * 0.52;
                }
                if (botHeights[idx] > reliefHeights[idx] - 0.44) {
                    botHeights[idx] = Math.max(0, reliefHeights[idx] - 0.44);
                }
            }
        }
    }

    // Pass 1.8: Write Z-UP Export Coordinates (arc / half_cyl / cylinder stand upright at Z = 0!)
    for (let r = 0; r < rows; r++) {
        const y = h * 0.5 - (r / Math.max(1, rows - 1)) * h;
        for (let c = 0; c < cols; c++) {
            const x = -w * 0.5 + (c / Math.max(1, cols - 1)) * w;
            const topIdx = r * cols + c;
            const z = reliefHeights[topIdx];
            const botZ = botHeights[topIdx];
            const [tx, ty, tz] = applyTopographyVertex(x, y, z, w, h, activeTopo, true);
            positions[topIdx * 3] = tx;
            positions[topIdx * 3 + 1] = ty;
            positions[topIdx * 3 + 2] = tz;

            const [bx, by, bz] = applyTopographyVertex(x, y, botZ, w, h, activeTopo, true);
            const botIdx = N + topIdx;
            positions[botIdx * 3] = bx;
            positions[botIdx * 3 + 1] = by;
            positions[botIdx * 3 + 2] = bz;
        }
    }

    const isClosedCyl = (activeTopo === 'cylinder' && !options.tileCrop);

    // Determine active die-cut cells vs removed canvas / drilled through-holes
    const cellCols = cols - 1;
    const cellRows = rows - 1;
    const activeCells = new Uint8Array(cellCols * cellRows);
    let activeCellCount = 0;
    const procW = (processedCanvas && processedCanvas.width > 0) ? processedCanvas.width : cols;
    const procH = (processedCanvas && processedCanvas.height > 0) ? processedCanvas.height : rows;

    for (let r = 0; r < cellRows; r++) {
        const gCenterY = options.tileCrop
            ? (options.tileCrop.rowTile + ((r + 0.5) / Math.max(1, cellRows))) / gridRows
            : ((r + 0.5) / Math.max(1, cellRows));
        const origR = Math.min(procH - 1, Math.round(gCenterY * (procH - 1)));
        for (let c = 0; c < cellCols; c++) {
            const gCenterX = options.tileCrop
                ? (options.tileCrop.colTile + ((c + 0.5) / Math.max(1, cellCols))) / gridCols
                : ((c + 0.5) / Math.max(1, cellCols));
            const origC = Math.min(procW - 1, Math.round(gCenterX * (procW - 1)));
            if (!isPixelCutoutVoid(origC, origR, procW, procH, cachedBgRgb, baseRgbCache)) {
                activeCells[r * cellCols + c] = 1;
                activeCellCount++;
            }
        }
    }

    if (activeCellCount === 0) {
        activeCells.fill(1);
        activeCellCount = cellCols * cellRows;
    }

    const cellFil1 = new Uint8Array(cellCols * cellRows);
    const cellFil2 = new Uint8Array(cellCols * cellRows);

    for (let r = 0; r < cellRows; r++) {
        const rowOff = r * cellCols;
        const gCenterY = options.tileCrop
            ? (options.tileCrop.rowTile + ((r + 0.5) / Math.max(1, cellRows))) / gridRows
            : ((r + 0.5) / Math.max(1, cellRows));
        for (let c = 0; c < cellCols; c++) {
            if (activeCells[rowOff + c] === 0) continue;

            const wrapEast = isClosedCyl && (c === cellCols - 1);
            const tl = r * cols + c;
            const tr = wrapEast ? (r * cols) : (tl + 1);
            const bl = (r + 1) * cols + c;
            const br = wrapEast ? ((r + 1) * cols) : (bl + 1);

            const gCenterX = options.tileCrop
                ? (options.tileCrop.colTile + ((c + 0.5) / Math.max(1, cellCols))) / gridCols
                : ((c + 0.5) / Math.max(1, cellCols));
            const qrCell = sampleActiveQRStamp(gCenterX, gCenterY);
            const waveCell = sampleActiveSoundwave(gCenterX, gCenterY);

            let filIdx1, filIdx2;
            if (qrCell !== null) {
                const qrFil = qrCell ? 0 : Math.max(0, parsedFilaments.length - 1);
                filIdx1 = qrFil;
                filIdx2 = qrFil;
            } else if (waveCell !== null) {
                const waveFil = (waveCell === true || waveCell === 1) ? Math.max(0, parsedFilaments.length - 1) : 0;
                filIdx1 = waveFil;
                filIdx2 = waveFil;
            } else {
                const pIdx1 = tl * 4;
                const pIdx2 = br * 4;
                const maxZ1 = Math.max(reliefHeights[tl], reliefHeights[bl], reliefHeights[tr]);
                const maxZ2 = Math.max(reliefHeights[tr], reliefHeights[bl], reliefHeights[br]);

                filIdx1 = getBestFilamentIndex(data[pIdx1], data[pIdx1 + 1], data[pIdx1 + 2], maxZ1, tl);
                filIdx2 = getBestFilamentIndex(data[pIdx2], data[pIdx2 + 1], data[pIdx2 + 2], maxZ2, br);
            }

            cellFil1[rowOff + c] = filIdx1;
            cellFil2[rowOff + c] = filIdx2;
        }
    }

    const useAdaptive = (options.adaptiveMesh !== undefined ? !!options.adaptiveMesh : (config.adaptiveMesh !== false))
        && !options.preserveGridForSplit && activeTopo === 'flat' && !isClosedCyl;

    let indices;
    let triangleFilamentIdx;
    let totalTriangles = 0;
    let triOffset = 0;

    if (useAdaptive) {
        // Identify coplanar, constant-filament interior vertices along each horizontal row
        // Because row r is shared exclusively by row-band (r-1) and row-band (r), keeping every
        // activity transition, Z bend, and filament boundary guarantees zero T-junctions.
        const keepV = new Uint8Array(rows * cols);
        keepV.fill(1);
        const MAX_RUN = 16;

        for (let r = 0; r < rows; r++) {
            const vBase = r * cols;
            let keptSince = 0;
            for (let c = 1; c < cellCols; c++) {
                if ((c - keptSince) >= MAX_RUN) { keptSince = c; continue; }

                const upL = r > 0 ? activeCells[(r - 1) * cellCols + (c - 1)] : 0;
                const upR = r > 0 ? activeCells[(r - 1) * cellCols + c] : 0;
                const dnL = r < cellRows ? activeCells[r * cellCols + (c - 1)] : 0;
                const dnR = r < cellRows ? activeCells[r * cellCols + c] : 0;
                if (upL !== upR || dnL !== dnR || (upL === 0 && dnL === 0)) {
                    keptSince = c; continue;
                }

                if (upL === 1) {
                    const iUL = (r - 1) * cellCols + (c - 1);
                    const iUR = iUL + 1;
                    if (cellFil1[iUL] !== cellFil2[iUL] || cellFil2[iUL] !== cellFil1[iUR] || cellFil1[iUR] !== cellFil2[iUR]) {
                        keptSince = c; continue;
                    }
                }
                if (dnL === 1) {
                    const iDL = r * cellCols + (c - 1);
                    const iDR = iDL + 1;
                    if (cellFil1[iDL] !== cellFil2[iDL] || cellFil2[iDL] !== cellFil1[iDR] || cellFil1[iDR] !== cellFil2[iDR]) {
                        keptSince = c; continue;
                    }
                }

                const tS = positions[(vBase + keptSince) * 3 + 2];
                const tL = positions[(vBase + c - 1) * 3 + 2];
                const tM = positions[(vBase + c) * 3 + 2];
                const tR = positions[(vBase + c + 1) * 3 + 2];
                const bS = positions[(N + vBase + keptSince) * 3 + 2];
                const bL = positions[(N + vBase + c - 1) * 3 + 2];
                const bM = positions[(N + vBase + c) * 3 + 2];
                const bR = positions[(N + vBase + c + 1) * 3 + 2];

                if (Math.abs(tM - tL) > 0.004 || Math.abs(tR - tM) > 0.004 || Math.abs(tM - tS) > 0.008 || Math.abs(tR - tS) > 0.008 ||
                    Math.abs(bM - bL) > 0.004 || Math.abs(bR - bM) > 0.004 || Math.abs(bM - bS) > 0.008 || Math.abs(bR - bS) > 0.008) {
                    keptSince = c; continue;
                }

                keepV[vBase + c] = 0;
            }
        }

        const maxTris = activeCellCount * 12;
        const idxBuf = new Uint32Array(maxTris * 3);
        const filBuf = new Uint8Array(maxTris);
        const pushAdapTri = (v0, v1, v2, fIdx) => {
            idxBuf[triOffset * 3] = v0;
            idxBuf[triOffset * 3 + 1] = v1;
            idxBuf[triOffset * 3 + 2] = v2;
            filBuf[triOffset] = fIdx;
            triOffset++;
        };

        const upperCols = [];
        const lowerCols = [];

        for (let r = 0; r < cellRows; r++) {
            const rowOff = r * cellCols;
            const rTop = r * cols;
            const rBot = (r + 1) * cols;
            let c = 0;

            while (c < cellCols) {
                if (activeCells[rowOff + c] === 0) { c++; continue; }
                const cStart = c;
                while (c < cellCols && activeCells[rowOff + c] === 1) c++;
                const cEnd = c;

                upperCols.length = 0;
                lowerCols.length = 0;
                for (let k = cStart; k <= cEnd; k++) {
                    if (keepV[rTop + k]) upperCols.push(k);
                    if (keepV[rBot + k]) lowerCols.push(k);
                }

                // Zip upperCols & lowerCols horizontally into manifold triangles
                const keepBaseSlot0 = (config.savePoopMode !== false && config.colorMode === 'chromatic');
                let ui = 0, li = 0;
                const uLen = upperCols.length, lLen = lowerCols.length;
                while (ui < uLen - 1 || li < lLen - 1) {
                    const cU = upperCols[ui];
                    const cL = lowerCols[li];
                    if (ui < uLen - 1 && li < lLen - 1 && cU === cL && upperCols[ui + 1] === cU + 1 && lowerCols[li + 1] === cL + 1) {
                        const tl = rTop + cU, tr = tl + 1, bl = rBot + cU, br = bl + 1;
                        const filIdx1 = cellFil1[rowOff + cU], filIdx2 = cellFil2[rowOff + cU];
                        const botFil = (config.removeCanvasBg && !keepBaseSlot0) ? filIdx1 : 0;
                        pushAdapTri(tl, bl, tr, filIdx1);
                        pushAdapTri(tr, bl, br, filIdx2);
                        pushAdapTri(N + tl, N + tr, N + bl, botFil);
                        pushAdapTri(N + tr, N + br, N + bl, botFil);
                        ui++; li++;
                    } else if (ui < uLen - 1 && (li >= lLen - 1 || upperCols[ui + 1] <= lowerCols[li + 1])) {
                        const c1 = upperCols[ui + 1];
                        const sCol = Math.min(cEnd - 1, Math.max(cStart, cU));
                        const f = cellFil1[rowOff + sCol];
                        const botF = (config.removeCanvasBg && !keepBaseSlot0) ? f : 0;
                        pushAdapTri(rTop + cU, rBot + cL, rTop + c1, f);
                        pushAdapTri(N + rTop + cU, N + rTop + c1, N + rBot + cL, botF);
                        ui++;
                    } else {
                        const c1 = lowerCols[li + 1];
                        const sCol = Math.min(cEnd - 1, Math.max(cStart, cL));
                        const f = cellFil2[rowOff + sCol];
                        const botF = (config.removeCanvasBg && !keepBaseSlot0) ? f : 0;
                        pushAdapTri(rTop + cU, rBot + cL, rBot + c1, f);
                        pushAdapTri(N + rTop + cU, N + rBot + c1, N + rBot + cL, botF);
                        li++;
                    }
                }

                // North walls along coalesced upperCols segments
                for (let k = 0; k < uLen - 1; k++) {
                    const c0 = upperCols[k], c1 = upperCols[k + 1];
                    if (r === 0 || activeCells[(r - 1) * cellCols + c0] === 0) {
                        const f = keepBaseSlot0 ? 0 : cellFil1[rowOff + c0];
                        pushAdapTri(rTop + c0, rTop + c1, N + rTop + c0, f);
                        pushAdapTri(rTop + c1, N + rTop + c1, N + rTop + c0, f);
                    }
                }
                // South walls along coalesced lowerCols segments
                for (let k = 0; k < lLen - 1; k++) {
                    const c0 = lowerCols[k], c1 = lowerCols[k + 1];
                    if (r === cellRows - 1 || activeCells[(r + 1) * cellCols + c0] === 0) {
                        const f = keepBaseSlot0 ? 0 : cellFil2[rowOff + c0];
                        pushAdapTri(rBot + c0, N + rBot + c0, rBot + c1, f);
                        pushAdapTri(rBot + c1, N + rBot + c0, N + rBot + c1, f);
                    }
                }
                // West wall at cStart & East wall at cEnd
                {
                    const fW = keepBaseSlot0 ? 0 : cellFil1[rowOff + cStart];
                    pushAdapTri(rTop + cStart, N + rTop + cStart, rBot + cStart, fW);
                    pushAdapTri(rBot + cStart, N + rTop + cStart, N + rBot + cStart, fW);
                    const fE = keepBaseSlot0 ? 0 : cellFil2[rowOff + cEnd - 1];
                    pushAdapTri(rTop + cEnd, rBot + cEnd, N + rTop + cEnd, fE);
                    pushAdapTri(rBot + cEnd, N + rBot + cEnd, N + rTop + cEnd, fE);
                }
            }
        }

        totalTriangles = triOffset;
        indices = idxBuf.slice(0, totalTriangles * 3);
        triangleFilamentIdx = filBuf.slice(0, totalTriangles);
    } else {
        for (let r = 0; r < cellRows; r++) {
            const rowOff = r * cellCols;
            for (let c = 0; c < cellCols; c++) {
                if (activeCells[rowOff + c] === 0) continue;
                totalTriangles += 4;
                if (r === 0 || activeCells[(r - 1) * cellCols + c] === 0) totalTriangles += 2;
                if (r === cellRows - 1 || activeCells[(r + 1) * cellCols + c] === 0) totalTriangles += 2;
                const westClosed = isClosedCyl && c === 0 && activeCells[rowOff + (cellCols - 1)] === 1;
                const eastClosed = isClosedCyl && c === cellCols - 1 && activeCells[rowOff] === 1;
                if (!westClosed && (c === 0 || activeCells[rowOff + (c - 1)] === 0)) totalTriangles += 2;
                if (!eastClosed && (c === cellCols - 1 || activeCells[rowOff + (c + 1)] === 0)) totalTriangles += 2;
            }
        }

        indices = new Uint32Array(totalTriangles * 3);
        triangleFilamentIdx = new Uint8Array(totalTriangles);

        function pushTri(v0, v1, v2, fIdx) {
            indices[triOffset * 3] = v0;
            indices[triOffset * 3 + 1] = v1;
            indices[triOffset * 3 + 2] = v2;
            triangleFilamentIdx[triOffset] = fIdx;
            triOffset++;
        }

        for (let r = 0; r < cellRows; r++) {
            const rowOff = r * cellCols;
            for (let c = 0; c < cellCols; c++) {
                if (activeCells[rowOff + c] === 0) continue;

                const wrapEast = isClosedCyl && (c === cellCols - 1);
                const tl = r * cols + c;
                const tr = wrapEast ? (r * cols) : (tl + 1);
                const bl = (r + 1) * cols + c;
                const br = wrapEast ? ((r + 1) * cols) : (bl + 1);

                const b_tl = N + tl;
                const b_tr = N + tr;
                const b_bl = N + bl;
                const b_br = N + br;

                const filIdx1 = cellFil1[rowOff + c];
                const filIdx2 = cellFil2[rowOff + c];

                // 1. Top surface (+Z)
                pushTri(tl, bl, tr, filIdx1);
                pushTri(tr, bl, br, filIdx2);

                // 2. Bottom surface (-Z) — Solid Slot 0 Baseplate in Save-Poop mode (cuts AMS purges 50-70%!)
                const botFil = (config.removeCanvasBg && config.savePoopMode === false) ? filIdx1 : 0;
                pushTri(b_tl, b_tr, b_bl, botFil);
                pushTri(b_tr, b_br, b_bl, botFil);

                // 3. North boundary wall (+Y)
                const wallFil1 = (config.colorMode === 'chromatic' && config.savePoopMode !== false) ? 0 : filIdx1;
                const wallFil2 = (config.colorMode === 'chromatic' && config.savePoopMode !== false) ? 0 : filIdx2;
                if (r === 0 || activeCells[(r - 1) * cellCols + c] === 0) {
                    pushTri(tl, tr, b_tl, wallFil1);
                    pushTri(tr, b_tr, b_tl, wallFil1);
                }
                // 4. South boundary wall (-Y)
                if (r === cellRows - 1 || activeCells[(r + 1) * cellCols + c] === 0) {
                    pushTri(bl, b_bl, br, wallFil2);
                    pushTri(br, b_bl, b_br, wallFil2);
                }
                // 5. West boundary wall (-X)
                const westClosed = isClosedCyl && c === 0 && activeCells[rowOff + (cellCols - 1)] === 1;
                if (!westClosed && (c === 0 || activeCells[rowOff + (c - 1)] === 0)) {
                    pushTri(tl, b_tl, bl, wallFil1);
                    pushTri(bl, b_tl, b_bl, wallFil1);
                }
                // 6. East boundary wall (+X)
                const eastClosed = isClosedCyl && c === cellCols - 1 && activeCells[rowOff] === 1;
                if (!eastClosed && (c === cellCols - 1 || activeCells[rowOff + (c + 1)] === 0)) {
                    pushTri(tr, br, b_tr, wallFil2);
                    pushTri(br, b_br, b_tr, wallFil2);
                }
            }
        }
    }

    // Decoupled includeMounting: Keyhole retaining lips, Eyelet & Desk Stand are NEVER dropped when Outer Frame is unchecked!
    const cad = buildFrameAndMountingTriangles(w, h, baseZ, maxReliefZ, {
        includeFrame: !!options.includeFrame,
        includeMounting: options.includeMounting !== false,
        tileCrop: options.tileCrop,
        previewMode: false
    });
    let frameTriangles = cad.attachedCombined ? [...cad.attachedCombined] : [...cad.combined];
    const standTriangles = cad.standTriangles ? [...cad.standTriangles] : [];
    if (options.tileCrop && options.muralConnector && options.muralConnector !== 'none') {
        const connTris = buildInterlockingMuralConnectors(w, h, baseZ, options.tileCrop, options.muralConnector);
        if (connTris.length > 0) frameTriangles = [...frameTriangles, ...connTris];
    }

    // Release temporary export canvas backing store (prevents Safari OOM on mural batch exports!)
    expCanvas.width = 0; expCanvas.height = 0;

    return {
        positions,
        indices,
        triangleFilamentIdx,
        vertCount: N * 2,
        triCount: totalTriangles,
        frameTriangles,
        standTriangles,
        allExtraTriangles: standTriangles.length ? [...frameTriangles, ...standTriangles] : frameTriangles,
        rawRgba: data,
        baseZ,
        maxReliefZ,
        reliefHeights,
        botHeights,
        splitMeta: { activeCells, cellFil1, cellFil2, cellRows, cellCols, cols, rows, N, isClosedCyl, w, h, activeTopo }
    };
}

function createArchiveZip() {
    if (typeof JSZip !== 'undefined') return new JSZip();
    if (typeof MinimalStoreZip !== 'undefined') return new MinimalStoreZip();
    throw new Error('ZIP library unavailable');
}

function writeStlTriangleToDataView(view, offset, ax, ay, az, bx, by, bz, cx, cy, cz) {
    const abx = bx - ax, aby = by - ay, abz = bz - az;
    const acx = cx - ax, acy = cy - ay, acz = cz - az;
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-12) {
        nx /= len; ny /= len; nz /= len;
    } else {
        nx = 0; ny = 0; nz = 1;
    }
    view.setFloat32(offset, nx, true);
    view.setFloat32(offset + 4, ny, true);
    view.setFloat32(offset + 8, nz, true);
    view.setFloat32(offset + 12, ax, true);
    view.setFloat32(offset + 16, ay, true);
    view.setFloat32(offset + 20, az, true);
    view.setFloat32(offset + 24, bx, true);
    view.setFloat32(offset + 28, by, true);
    view.setFloat32(offset + 32, bz, true);
    view.setFloat32(offset + 36, cx, true);
    view.setFloat32(offset + 40, cy, true);
    view.setFloat32(offset + 44, cz, true);
    view.setUint16(offset + 48, 0, true);
}

// ==========================================
// 💾 BINARY STL EXPORT (SYNC + WEB WORKER ASYNC)
// ==========================================
function packBinaryStlLocal(solidData) {
    const { positions, indices, triCount } = solidData;
    const extraList = solidData.allExtraTriangles || solidData.frameTriangles || [];
    const extraTris = extraList.length;
    const finalTriCount = triCount + extraTris;

    const buffer = new ArrayBuffer(84 + finalTriCount * 50);
    const view = new DataView(buffer);

    const headerStr = "Studios-Pro 3D Ultra-HD Watertight Filament Painting";
    for (let i = 0; i < headerStr.length; i++) view.setUint8(i, headerStr.charCodeAt(i));
    view.setUint32(80, finalTriCount, true);

    let offset = 84;
    for (let f = 0; f < triCount; f++) {
        const iA = indices[f * 3] * 3;
        const iB = indices[f * 3 + 1] * 3;
        const iC = indices[f * 3 + 2] * 3;
        writeStlTriangleToDataView(
            view, offset,
            positions[iA], positions[iA + 1], positions[iA + 2],
            positions[iB], positions[iB + 1], positions[iB + 2],
            positions[iC], positions[iC + 1], positions[iC + 2]
        );
        offset += 50;
    }

    for (let fi = 0; fi < extraTris; fi++) {
        const tri = extraList[fi];
        writeStlTriangleToDataView(
            view, offset,
            tri[0][0], tri[0][1], tri[0][2],
            tri[1][0], tri[1][1], tri[1][2],
            tri[2][0], tri[2][1], tri[2][2]
        );
        offset += 50;
    }
    return buffer;
}

let _stlWorkerInstance = null;
let _stlWorkerJobId = 0;
async function generateBinarySTLAsync(options = {}) {
    const solidData = buildWatertightReliefData(options);
    if (!solidData) return new Blob();

    const canUseWorker = (typeof Worker !== 'undefined') &&
        (typeof location === 'undefined' || location.protocol !== 'file:');

    if (!canUseWorker) {
        return new Blob([packBinaryStlLocal(solidData)], { type: 'application/octet-stream' });
    }

    const { positions, indices, triCount } = solidData;
    const extraList = solidData.allExtraTriangles || solidData.frameTriangles || [];
    const frameCount = extraList.length;
    const frameFlat = new Float32Array(frameCount * 9);
    for (let i = 0; i < frameCount; i++) {
        const tri = extraList[i];
        const k = i * 9;
        frameFlat[k] = tri[0][0]; frameFlat[k + 1] = tri[0][1]; frameFlat[k + 2] = tri[0][2];
        frameFlat[k + 3] = tri[1][0]; frameFlat[k + 4] = tri[1][1]; frameFlat[k + 5] = tri[1][2];
        frameFlat[k + 6] = tri[2][0]; frameFlat[k + 7] = tri[2][1]; frameFlat[k + 8] = tri[2][2];
    }

    return await new Promise((resolve) => {
        let settled = false;
        const finishFallback = () => {
            if (settled) return;
            settled = true;
            resolve(new Blob([packBinaryStlLocal(solidData)], { type: 'application/octet-stream' }));
        };
        try {
            if (!_stlWorkerInstance) _stlWorkerInstance = new Worker('workers/stl-worker.js');
            const workerRef = _stlWorkerInstance;
            const jobId = ++_stlWorkerJobId;

            const cleanup = () => {
                clearTimeout(timer);
                try {
                    workerRef.removeEventListener('message', onMsg);
                    workerRef.removeEventListener('error', onErr);
                } catch (_) {}
            };

            const timer = setTimeout(() => {
                cleanup();
                try { workerRef.terminate(); } catch (_) {}
                if (_stlWorkerInstance === workerRef) _stlWorkerInstance = null;
                finishFallback();
            }, 25000);

            const onMsg = (e) => {
                if (!e || !e.data || e.data.id !== jobId) return;
                cleanup();
                if (settled) return;
                settled = true;
                if (e.data.ok && e.data.buffer) {
                    resolve(new Blob([e.data.buffer], { type: 'application/octet-stream' }));
                } else {
                    resolve(new Blob([packBinaryStlLocal(solidData)], { type: 'application/octet-stream' }));
                }
            };
            const onErr = () => {
                cleanup();
                try { workerRef.terminate(); } catch (_) {}
                if (_stlWorkerInstance === workerRef) _stlWorkerInstance = null;
                finishFallback();
            };

            workerRef.addEventListener('message', onMsg);
            workerRef.addEventListener('error', onErr);
            const posCopy = new Float32Array(positions);
            const idxCopy = new Uint32Array(indices);
            workerRef.postMessage({
                type: 'PACK_STL',
                id: jobId,
                headerStr: 'Studios-Pro 3D Ultra-HD Watertight Filament Painting',
                triCount,
                frameCount,
                positions: posCopy,
                indices: idxCopy,
                frameFlat
            }, [posCopy.buffer, idxCopy.buffer, frameFlat.buffer]);
        } catch (_) {
            finishFallback();
        }
    });
}

// ==========================================
// 🎁 UNIVERSAL MULTI-SLICER .3MF (BAMBU STUDIO / ORCASLICER / PRUSASLICER / CURA + 4-SLAB CMYW)
// ==========================================
// 4-bit triangle paint_color / mmu_segmentation hex codes supporting up to 16 AMS/MMU extruders
const BAMBU_PAINT_COLOR_CODES = ['', '8', '0C', '1C', '2C', '3C', '4C', '5C', '6C', '7C', '8C', '9C', 'AC', 'BC', 'CC', 'DC'];

function renderCompact3MFThumbnailBase64(maxPx = 512) {
    try {
        if (!renderer || !scene || !camera) return null;
        const prevBedVis = (typeof printBedGroup !== 'undefined' && printBedGroup) ? printBedGroup.visible : null;
        const prevCrossVis = (typeof crossSectionLineMesh !== 'undefined' && crossSectionLineMesh) ? crossSectionLineMesh.visible : null;
        const prevLaserVis = (typeof swapLaserPlaneMesh !== 'undefined' && swapLaserPlaneMesh) ? swapLaserPlaneMesh.visible : null;
        try {
            if (typeof printBedGroup !== 'undefined' && printBedGroup) printBedGroup.visible = false;
            if (typeof crossSectionLineMesh !== 'undefined' && crossSectionLineMesh) crossSectionLineMesh.visible = false;
            if (typeof swapLaserPlaneMesh !== 'undefined' && swapLaserPlaneMesh) swapLaserPlaneMesh.visible = false;
            renderer.render(scene, camera);
            const src = renderer.domElement;
            if (!src || src.width < 16 || src.height < 16) return null;
            const scale = Math.min(1, maxPx / Math.max(src.width, src.height));
            const tw = Math.max(64, Math.round(src.width * scale));
            const th = Math.max(64, Math.round(src.height * scale));
            const thumbCvs = document.createElement('canvas');
            thumbCvs.width = tw;
            thumbCvs.height = th;
            const tctx = thumbCvs.getContext('2d');
            tctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, tw, th);
            const out = thumbCvs.toDataURL('image/png').replace(/^data:image\/png;base64,/, '');
            thumbCvs.width = 0; thumbCvs.height = 0;
            return out;
        } finally {
            if (typeof printBedGroup !== 'undefined' && printBedGroup && prevBedVis !== null) printBedGroup.visible = prevBedVis;
            if (typeof crossSectionLineMesh !== 'undefined' && crossSectionLineMesh && prevCrossVis !== null) crossSectionLineMesh.visible = prevCrossVis;
            if (typeof swapLaserPlaneMesh !== 'undefined' && swapLaserPlaneMesh && prevLaserVis !== null) swapLaserPlaneMesh.visible = prevLaserVis;
            renderer.render(scene, camera);
        }
    } catch (_) {
        return null;
    }
}

function buildUniversalLayerSwapEvents(slicerProfile, options = {}) {
    const events = [];
    const activeTopo = (options.tileCrop) ? 'flat' : (config.topography || 'flat');
    const isFlat = (activeTopo === 'flat');
    const isManualM600 = (slicerProfile === 'manual_m600' || slicerProfile === 'cura_pause');
    const isFourBayAms = (slicerProfile === 'bambu_ams' || slicerProfile === 'bambu_ams_lite');
    const lh = Math.max(0.04, Number(config.layerHeight) || 0.08);

    // Emit exact flat-Z filament swaps ONLY for flat Stratified/HueForge prints (curved lamps or multi-part CMYW/Chromatic do not use flat-Z swaps!)
    if (isFlat && config.colorMode === 'stratified') {
        for (let idx = 1; idx < filaments.length; idx++) {
            const slotMeta = getSlotStartZAndLayer(idx, options);
            const fil = filaments[idx];
            const hex = (fil.color || '#ffffff').slice(0, 7).toUpperCase();
            const safeName = window.safeEscapeHtml ? window.safeEscapeHtml(fil.name || `Slot ${idx + 1}`) : (fil.name || `Slot ${idx + 1}`);
            const triggerZ = Number((slotMeta.triggerTopZ !== undefined ? slotMeta.triggerTopZ : slotMeta.startZ).toFixed(2));
            const startZ = Number(slotMeta.startZ.toFixed(2));
            const startLayer = slotMeta.startLayer;

            // Automatic 4-Bay AMS spool-swap pause (M400 U1) for 5..16 color stacks!
            if (isFourBayAms && idx >= 4) {
                const amsBay = (idx % 4) + 1;
                const prevSlotIdx = idx - 4;
                const pauseZ = Number(Math.max(config.firstLayerHeight || 0.20, triggerZ - lh).toFixed(2));
                events.push({
                    topZ: pauseZ,
                    type: 1,
                    extruder: 1,
                    color: hex,
                    gcode: 'M400 U1',
                    extra: `PAUSE: Swap AMS Bay A${amsBay} (Remove Slot #${prevSlotIdx + 1}, Load Slot #${idx + 1}: ${safeName})`
                });
            }

            if (isManualM600) {
                const pauseCmd = (slicerProfile === 'cura_pause') ? 'M0' : 'M600';
                events.push({
                    topZ: triggerZ,
                    startZ,
                    startLayer,
                    type: 3,
                    extruder: 1,
                    color: hex,
                    gcode: pauseCmd,
                    extra: `${pauseCmd} ; Swap to Slot ${idx + 1}: ${safeName} (Layer #${startLayer} @ ${startZ.toFixed(2)}mm)`
                });
            } else {
                const extruderNum = isFourBayAms ? ((idx % 4) + 1) : (idx + 1);
                events.push({
                    topZ: triggerZ,
                    startZ,
                    startLayer,
                    type: 2,
                    extruder: extruderNum,
                    color: hex,
                    gcode: 'tool_change',
                    extra: `AMS Slot ${idx + 1}: ${safeName} (Layer #${startLayer} @ ${startZ.toFixed(2)}mm)`
                });
            }
        }
    }

    // Exact NFC Pocket roof layer pause (pocket floor=0, ceiling=0.64mm -> pause at roof layer right before closing!)
    if (config.nfcPocket && isFlat) {
        const nfcRoofLayer = heightToLayerNumber(0.64, true) + 1;
        const firstH = Math.max(0.08, Number(config.firstLayerHeight) || 0.20);
        const nfcPauseZ = Number((firstH + Math.max(0, nfcRoofLayer - 2) * lh).toFixed(2));
        const pauseGcode = (slicerProfile === 'cura_pause') ? 'M0' : ((slicerProfile === 'prusa_mmu3' || slicerProfile === 'prusa_mmu') ? 'M601' : 'M400 U1');
        events.push({
            topZ: nfcPauseZ,
            startZ: nfcPauseZ,
            startLayer: nfcRoofLayer,
            type: 1,
            extruder: 1,
            color: '',
            gcode: pauseGcode,
            extra: `PAUSE (Layer #${nfcRoofLayer}): Insert 25mm NFC Tag into rear pocket`
        });
    }

    events.sort((a, b) => (a.topZ - b.topZ) || (a.type - b.type));
    return events;
}

function buildBambuCustomGcodePerLayerXML(slicerProfile, options = {}) {
    const events = buildUniversalLayerSwapEvents(slicerProfile, options);
    const lines = [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<custom_gcodes_per_layer>',
        ' <plate>',
        '  <plate_info id="1"/>'
    ];
    for (const ev of events) {
        lines.push(`  <layer top_z="${ev.topZ.toFixed(2)}" type="${ev.type}" extruder="${ev.extruder}" color="${ev.color}" extra="${ev.extra}" gcode="${ev.gcode}"/>`);
    }
    lines.push(' </plate>');
    lines.push('</custom_gcodes_per_layer>');
    return lines.join('\n');
}

function buildPrusaCustomGcodePerPrintZXML(slicerProfile, options = {}) {
    const events = buildUniversalLayerSwapEvents(slicerProfile, options);
    const lines = [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<custom_gcodes_per_print_z>',
        '  <mode value="SingleExtruder"/>'
    ];
    for (const ev of events) {
        // PrusaSlicer type: 1=ColorChange (M600), 2=PausePrint (M601), 3=CustomGcode, 4=ToolChange
        const prusaType = (ev.type === 1) ? 2 : (ev.type === 2 ? 4 : 1);
        const prusaGcode = (ev.type === 1) ? 'M601' : (ev.type === 2 ? '' : 'M600');
        lines.push(`  <code print_z="${ev.topZ.toFixed(2)}" type="${prusaType}" extruder="${ev.extruder}" color="${ev.color}" extra="${ev.extra}" gcode="${prusaGcode}"/>`);
    }
    lines.push('</custom_gcodes_per_print_z>');
    return lines.join('\n');
}

function buildPrusaSlic3rConfigINI(options = {}) {
    const lh = (Number(config.layerHeight) || 0.08).toFixed(2);
    const flh = (Number(config.firstLayerHeight) || 0.20).toFixed(2);
    const noz = (Number(config.nozzleSize) || 0.40).toFixed(2);
    const colsHex = filaments.map(f => (f.color || '#ffffff').slice(0, 7).toUpperCase()).join(';');
    const types = filaments.map(() => 'PLA').join(';');
    return [
        '; generated by Studios-Pro Optical Forge v5.0',
        `layer_height = ${lh}`,
        `first_layer_height = ${flh}`,
        `nozzle_diameter = ${noz}`,
        'fill_density = 100%',
        'fill_pattern = rectilinear',
        'perimeters = 1',
        'top_solid_layers = 0',
        'bottom_solid_layers = 1',
        `extruder_colour = ${colsHex}`,
        `filament_colour = ${colsHex}`,
        `filament_type = ${types}`,
        `wipe_tower = ${(config.colorMode === 'chromatic' || config.colorMode === 'cmyw') ? 1 : 0}`,
        ''
    ].join('\n');
}

function buildCuraPauseGuideText(options = {}) {
    const events = buildUniversalLayerSwapEvents('cura_pause', options);
    const lines = [
        '============================================================',
        'ULTIMAKER CURA — PAUSE AT HEIGHT / FILAMENT CHANGE GUIDE',
        '============================================================',
        'In Cura: Extensions -> Post Processing -> Modify G-Code -> Add a script -> Pause at height',
        'Settings: Method = M0 (or Filament Change M600), Infill = 100% Lines/Rectilinear, Walls = 1',
        `Layer Height: ${(config.layerHeight || 0.08).toFixed(2)}mm | First Layer: ${(config.firstLayerHeight || 0.20).toFixed(2)}mm`,
        ''
    ];
    if (events.length === 0) {
        lines.push('No flat-Z pauses needed (Chromatic / Curved / CMYW multi-body mode).');
    } else {
        events.forEach((ev, i) => {
            lines.push(`${i + 1}. Layer #${ev.startLayer || heightToLayerNumber(ev.topZ)} (Z = ${ev.topZ.toFixed(2)} mm) -> ${ev.gcode} | ${ev.extra}`);
        });
    }
    return lines.join('\n');
}

// Helper: weld triangle list into an indexed 3MF <object> XML block (watertight manifold)
function buildWelded3MFObjectXML(objectId, objectName, triList, colorGroupId = 100, colorIndex = 0) {
    const weldMap = new Map();
    const vertChunks = [];
    const triChunks = [];
    let vCount = 0;
    const weldVert = (pt) => {
        const xS = pt[0].toFixed(3), yS = pt[1].toFixed(3), zS = pt[2].toFixed(3);
        const key = `${xS},${yS},${zS}`;
        let idx = weldMap.get(key);
        if (idx === undefined) {
            idx = vCount++;
            weldMap.set(key, idx);
            vertChunks.push(`<vertex x="${xS}" y="${yS}" z="${zS}"/>\n`);
        }
        return idx;
    };
    for (let i = 0; i < triList.length; i++) {
        const tri = triList[i];
        const a = weldVert(tri[0]), b = weldVert(tri[1]), c = weldVert(tri[2]);
        if (a !== b && b !== c && a !== c) {
            triChunks.push(`<triangle v1="${a}" v2="${b}" v3="${c}" pid="${colorGroupId}" p1="${colorIndex}"/>\n`);
        }
    }
    if (triChunks.length === 0) return '';
    return `
    <object id="${objectId}" name="${objectName}" type="model">
      <mesh>
<vertices>
${vertChunks.join('')}
</vertices>
<triangles>
${triChunks.join('')}
</triangles>
      </mesh>
    </object>`;
}

// TRUE 4-SLAB INTERLOCKED PHYSICAL CMYW LITHOPHANE BUILDER (Cyan + Magenta + Yellow + White Relief)
function buildCMYWFourSlabTriangles(solidData) {
    const { rawRgba, reliefHeights, botHeights, splitMeta, baseZ, maxReliefZ } = solidData;
    const { activeCells, cellRows, cellCols, cols, rows, isClosedCyl, w, h, activeTopo } = splitMeta;
    const N = cols * rows;
    const zC = new Float32Array(N);
    const zM = new Float32Array(N);
    const zY = new Float32Array(N);
    const zW = new Float32Array(N);

    const layerH = Math.max(0.04, Number(config.layerHeight) || 0.08);
    const effBaseZ = Math.max(0.40, Number(baseZ) || 0.60);
    const effMaxZ = Math.max(effBaseZ + 0.64, Number(maxReliefZ) || 2.40);

    for (let v = 0; v < N; v++) {
        const r = rawRgba ? rawRgba[v * 4] : 255;
        const g = rawRgba ? rawRgba[v * 4 + 1] : 255;
        const b = rawRgba ? rawRgba[v * 4 + 2] : 255;
        const slabs = (typeof OpticalCore !== 'undefined' && typeof OpticalCore.computeCMYWSlabThicknesses === 'function')
            ? OpticalCore.computeCMYWSlabThicknesses(r, g, b, effBaseZ, effMaxZ, layerH)
            : { tC: 0.24, tM: 0.24, tY: 0.24, tW: Math.max(0.48, (reliefHeights[v] || effMaxZ) - 0.72) };
        const tC = Number.isFinite(slabs.tC) ? slabs.tC : (Number.isFinite(slabs.tCyan) ? slabs.tCyan : 0.16);
        const tM = Number.isFinite(slabs.tM) ? slabs.tM : (Number.isFinite(slabs.tMagenta) ? slabs.tMagenta : 0.16);
        const tY = Number.isFinite(slabs.tY) ? slabs.tY : (Number.isFinite(slabs.tYellow) ? slabs.tYellow : 0.16);
        const b0 = Number.isFinite(botHeights[v]) ? botHeights[v] : 0;
        const topTotal = Math.max(b0 + 0.64, Number.isFinite(reliefHeights[v]) ? reliefHeights[v] : effMaxZ);
        const cTop = Math.min(topTotal - 0.32, b0 + Math.max(0.08, tC));
        const mTop = Math.min(topTotal - 0.24, cTop + Math.max(0.08, tM));
        const yTop = Math.min(topTotal - 0.16, mTop + Math.max(0.08, tY));
        zC[v] = cTop;
        zM[v] = mTop;
        zY[v] = yTop;
        zW[v] = Math.max(yTop + 0.16, topTotal);
    }

    const ptAt = (r, c, z) => {
        const x = -w * 0.5 + (c / Math.max(1, cols - 1)) * w;
        const y = h * 0.5 - (r / Math.max(1, rows - 1)) * h;
        return applyTopographyVertex(x, y, z, w, h, activeTopo, true);
    };

    const buildSlabTris = (botArr, topArr) => {
        const tris = [];
        const pushQuad = (a, b, c, d) => { tris.push([a, b, c]); tris.push([a, c, d]); };
        for (let r = 0; r < cellRows; r++) {
            for (let c = 0; c < cellCols; c++) {
                const ci = r * cellCols + c;
                if (!activeCells[ci]) continue;
                const cNext = (isClosedCyl && c === cellCols - 1) ? 0 : (c + 1);
                const tl = r * cols + c, tr = r * cols + cNext, bl = (r + 1) * cols + c, br = (r + 1) * cols + cNext;
                const tTL = ptAt(r, c, topArr[tl]), tTR = ptAt(r, cNext, topArr[tr]);
                const tBL = ptAt(r + 1, c, topArr[bl]), tBR = ptAt(r + 1, cNext, topArr[br]);
                const bTL = ptAt(r, c, botArr[tl]), bTR = ptAt(r, cNext, botArr[tr]);
                const bBL = ptAt(r + 1, c, botArr[bl]), bBR = ptAt(r + 1, cNext, botArr[br]);

                tris.push([tTL, tBL, tTR], [tTR, tBL, tBR]);
                tris.push([bTL, bTR, bBL], [bTR, bBR, bBL]);

                if (r === 0 || !activeCells[(r - 1) * cellCols + c]) pushQuad(tTL, tTR, bTR, bTL);
                if (r === cellRows - 1 || !activeCells[(r + 1) * cellCols + c]) pushQuad(tBL, bBL, bBR, tBR);
                const cPrevCell = (c === 0) ? (isClosedCyl ? cellCols - 1 : -1) : (c - 1);
                const cNextCell = (c === cellCols - 1) ? (isClosedCyl ? 0 : -1) : (c + 1);
                if (cPrevCell < 0 || !activeCells[r * cellCols + cPrevCell]) pushQuad(tTL, bTL, bBL, tBL);
                if (cNextCell < 0 || !activeCells[r * cellCols + cNextCell]) pushQuad(tTR, tBR, bBR, bTR);
            }
        }
        return tris;
    };

    return [
        { id: 2, extruder: 1, colorIdx: 0, name: 'CMYW_1_Cyan_Slab', tris: buildSlabTris(botHeights, zC) },
        { id: 3, extruder: 2, colorIdx: Math.min(1, filaments.length - 1), name: 'CMYW_2_Magenta_Slab', tris: buildSlabTris(zC, zM) },
        { id: 4, extruder: 3, colorIdx: Math.min(2, filaments.length - 1), name: 'CMYW_3_Yellow_Slab', tris: buildSlabTris(zM, zY) },
        { id: 5, extruder: 4, colorIdx: Math.min(3, filaments.length - 1), name: 'CMYW_4_White_Relief', tris: buildSlabTris(zY, zW) }
    ];
}

async function generate3MFPackage(options = {}) {
    const solidData = buildWatertightReliefData(options);
    if (!solidData) return new Blob();

    const { positions, indices, triangleFilamentIdx, vertCount, triCount, frameTriangles, standTriangles } = solidData;
    const zip = createArchiveZip();
    const slicerProfile = options.slicerProfile || config.slicerProfile || 'bambu_ams';
    const isChromaticPaint = (config.colorMode === 'chromatic');
    const isCMYWFourSlab = (config.colorMode === 'cmyw' && filaments.length >= 4);

    const objName = options.tileCrop
        ? (options.tileCrop.isTriptych
            ? `Triptych_Panel_${options.tileCrop.colTile + 1}`
            : `Mural_Tile_R${options.tileCrop.rowTile + 1}_C${options.tileCrop.colTile + 1}`)
        : `Filament_Painting_Relief`;

    const thumbB64 = renderCompact3MFThumbnailBase64(512);

    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
  <Default Extension="config" ContentType="application/vnd.bambulab.bambustudio.config+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="txt" ContentType="text/plain"/>
  <Default Extension="png" ContentType="image/png"/>
</Types>`);

    const thumbRelLine = thumbB64
        ? '\n  <Relationship Target="/Metadata/thumbnail.png" Id="rel1" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>'
        : '';
    zip.folder('_rels').file('.rels', `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>${thumbRelLine}
</Relationships>`);

    // Color group uses id="100" so it NEVER collides with Assembly object id="1"!
    const COLOR_GROUP_ID = 100;
    const colorChunks = [`<m:colorgroup id="${COLOR_GROUP_ID}">\n`];
    filaments.forEach(fil => {
        const hexColor = (fil.color || '#ffffff').slice(0, 7).toUpperCase();
        colorChunks.push(`  <m:color color="${hexColor}" />\n`);
    });
    colorChunks.push('</m:colorgroup>');

    let bodyObjectsXML = '';
    const assemblyComponentIds = [];
    const partMetaLines = [];
    let nextObjectId = 2;

    if (isCMYWFourSlab) {
        const slabs = buildCMYWFourSlabTriangles(solidData);
        for (const slab of slabs) {
            const slabId = nextObjectId++;
            const xml = buildWelded3MFObjectXML(slabId, slab.name, slab.tris, COLOR_GROUP_ID, slab.colorIdx);
            if (xml) {
                bodyObjectsXML += xml;
                assemblyComponentIds.push(slabId);
                partMetaLines.push(`    <part id="${slabId}" subtype="normal_part"><metadata key="name" value="${slab.name}"/><metadata key="extruder" value="${slab.extruder}"/></part>`);
            }
        }
    } else {
        const reliefObjId = nextObjectId++;
        const vertRemap = new Int32Array(vertCount);
        vertRemap.fill(-1);
        const vertChunks = [];
        let compactCount = 0;

        function mapVert(oldIdx) {
            let mapped = vertRemap[oldIdx];
            if (mapped === -1) {
                mapped = compactCount++;
                vertRemap[oldIdx] = mapped;
                const p = oldIdx * 3;
                vertChunks.push(`<vertex x="${positions[p].toFixed(3)}" y="${positions[p + 1].toFixed(3)}" z="${positions[p + 2].toFixed(3)}"/>\n`);
            }
            return mapped;
        }

        const triChunks = new Array(triCount);
        for (let f = 0; f < triCount; f++) {
            const v1 = mapVert(indices[f * 3]);
            const v2 = mapVert(indices[f * 3 + 1]);
            const v3 = mapVert(indices[f * 3 + 2]);
            const filIdx = triangleFilamentIdx[f];
            const paintCode = (isChromaticPaint && filIdx > 0 && BAMBU_PAINT_COLOR_CODES[filIdx]) ? BAMBU_PAINT_COLOR_CODES[filIdx] : '';
            if (paintCode) {
                triChunks[f] = `<triangle v1="${v1}" v2="${v2}" v3="${v3}" pid="${COLOR_GROUP_ID}" p1="${filIdx}" paint_color="${paintCode}" slic3rpe:mmu_segmentation="${paintCode}"/>\n`;
            } else {
                triChunks[f] = `<triangle v1="${v1}" v2="${v2}" v3="${v3}" pid="${COLOR_GROUP_ID}" p1="${filIdx}"/>\n`;
            }
        }

        bodyObjectsXML += `
    <object id="${reliefObjId}" name="${objName}" type="model">
      <mesh>
<vertices>
${vertChunks.join('')}
</vertices>
<triangles>
${triChunks.join('')}
</triangles>
      </mesh>
    </object>`;
        assemblyComponentIds.push(reliefObjId);
        partMetaLines.push(`    <part id="${reliefObjId}" subtype="normal_part"><metadata key="name" value="${objName}"/><metadata key="extruder" value="1"/></part>`);
    }

    // Weld Outer_Frame_Mounting vertices via spatial hash -> 100% watertight manifold 3MF object!
    if (frameTriangles && frameTriangles.length > 0) {
        const frameObjId = nextObjectId++;
        const frameXml = buildWelded3MFObjectXML(frameObjId, 'Outer_Frame_Mounting', frameTriangles, COLOR_GROUP_ID, 0);
        if (frameXml) {
            bodyObjectsXML += frameXml;
            assemblyComponentIds.push(frameObjId);
            partMetaLines.push(`    <part id="${frameObjId}" subtype="normal_part"><metadata key="name" value="Outer_Frame_Mounting"/><metadata key="extruder" value="1"/></part>`);
        }
    }

    // Separate build-plate object for 2-Piece 75deg Desk Easel Stand (never glued to relief assembly!)
    let standObjectXML = '';
    let standObjId = null;
    if (standTriangles && standTriangles.length > 0) {
        standObjId = nextObjectId++;
        standObjectXML = buildWelded3MFObjectXML(standObjId, 'Desk_Easel_Stand_75deg', standTriangles, COLOR_GROUP_ID, 0);
        if (!standObjectXML) standObjId = null;
    }

    const useAssembly = assemblyComponentIds.length > 1;
    const rootObjId = useAssembly ? 1 : assemblyComponentIds[0];
    const assemblyXML = useAssembly ? `
    <object id="1" name="${objName}_Assembly" type="model">
      <components>
${assemblyComponentIds.map(cid => `        <component objectid="${cid}"/>`).join('\n')}
      </components>
    </object>` : '';

    const buildItemsArr = [`<item objectid="${rootObjId}"/>`];
    if (standObjId !== null) buildItemsArr.push(`<item objectid="${standObjId}"/>`);

    const modelXML = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US"
  xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"
  xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02"
  xmlns:BambuStudio="http://schemas.bambulab.com/package/2021"
  xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06">
  <metadata name="BambuStudio:3mfVersion">1</metadata>
  <metadata name="Title">StudiosPro_3D_Filament_Painting</metadata>
  <metadata name="Application">Studios-Pro Optical Forge v5.0</metadata>
  <resources>
    ${colorChunks.join('')}${bodyObjectsXML}${standObjectXML}${assemblyXML}
  </resources>
  <build>
    ${buildItemsArr.join('\n    ')}
  </build>
</model>`;

    zip.folder('3D').file('3dmodel.model', modelXML);

    // Bambu Studio / OrcaSlicer complete native project_settings.config
    const nozStr = String((Number(config.nozzleSize) || 0.40).toFixed(2));
    const projectSettingsObj = {
        from: 'project',
        version: '1.9.0.0',
        filament_colour: filaments.map(f => (f.color || '#ffffff').slice(0, 7).toUpperCase()),
        filament_type: filaments.map(() => 'PLA'),
        filament_vendor: filaments.map(f => (f.name || 'Studios-Pro').split(' ')[0]),
        nozzle_diameter: [nozStr],
        layer_height: String((Number(config.layerHeight) || 0.08).toFixed(2)),
        initial_layer_print_height: String((Number(config.firstLayerHeight) || 0.20).toFixed(2)),
        sparse_infill_density: '100%',
        sparse_infill_pattern: 'rectilinear',
        wall_loops: '1',
        top_shell_layers: '0',
        bottom_shell_layers: '1',
        enable_prime_tower: (isChromaticPaint || isCMYWFourSlab) ? '1' : '0'
    };
    const metaDir = zip.folder('Metadata');
    metaDir.file('project_settings.config', JSON.stringify(projectSettingsObj, null, 2));

    // Universal Multi-Slicer Layer-Swap Files (Bambu Studio, OrcaSlicer, PrusaSlicer, Ultimaker Cura!)
    const bambuLayerXml = buildBambuCustomGcodePerLayerXML(slicerProfile, options);
    metaDir.file('custom_gcode_per_layer.xml', bambuLayerXml);
    metaDir.file('Prusa_Slicer_custom_gcode_per_print_z.xml', buildPrusaCustomGcodePerPrintZXML(slicerProfile, options));
    metaDir.file('Slic3r_PE.config', buildPrusaSlic3rConfigINI(options));
    metaDir.file('Cura_PauseAtHeight_Guide.txt', buildCuraPauseGuideText(options));

    const filamentMetadataLines = filaments.map((fil, idx) => {
        const { startZ, startLayer } = getSlotStartZAndLayer(idx, options);
        return `    <metadata key="studios_pro_slot_${idx + 1}" value="${(fil.color || '#ffffff').slice(0, 7).toUpperCase()} | ${startZ.toFixed(2)}mm | L${startLayer} | TD ${(fil.td || 2.0).toFixed(1)}mm"/>`;
    }).join('\n');

    const standObjectConfig = (standObjId !== null) ? `
  <object id="${standObjId}">
    <metadata key="name" value="Desk_Easel_Stand_75deg"/>
    <metadata key="extruder" value="1"/>
    <part id="${standObjId}" subtype="normal_part"><metadata key="name" value="Desk_Easel_Stand_75deg"/><metadata key="extruder" value="1"/></part>
  </object>` : '';

    const standInstanceConfig = (standObjId !== null) ? `
    <model_instance>
      <metadata key="object_id" value="${standObjId}"/>
      <metadata key="instance_id" value="0"/>
    </model_instance>` : '';

    const modelSettingsConfig = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="${rootObjId}">
    <metadata key="name" value="${objName}"/>
    <metadata key="extruder" value="1"/>
${filamentMetadataLines}
${partMetaLines.join('\n')}
  </object>${standObjectConfig}
  <plate>
    <metadata key="plater_id" value="1"/>
    <metadata key="plater_name" value="Plate 1"/>
    <metadata key="thumbnail_file" value="Metadata/plate_1.png"/>
    <model_instance>
      <metadata key="object_id" value="${rootObjId}"/>
      <metadata key="instance_id" value="0"/>
    </model_instance>${standInstanceConfig}
  </plate>
</config>`;
    metaDir.file('model_settings.config', modelSettingsConfig);

    const sliceInfoConfig = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <header>
    <metadata key="major_version" value="1"/>
    <metadata key="minor_version" value="9"/>
  </header>
  <plate>
    <metadata key="index" value="1"/>
  </plate>
</config>`;
    metaDir.file('slice_info.config', sliceInfoConfig);

    if (thumbB64) {
        metaDir.file('thumbnail.png', thumbB64, { base64: true });
        metaDir.file('plate_1.png', thumbB64, { base64: true });
    }

    return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

// ==========================================
// 🗂️ SPLIT LAYER STLS ZIP ARCHIVE (STRATIFIED Z-SLABS + CMYW 4-SLAB + SAVE-POOP CHROMATIC + STAND)
// ==========================================
function packTriListToStlBuffer(tris, headerTitle) {
    if (!tris || tris.length === 0) return null;
    const buffer = new ArrayBuffer(84 + tris.length * 50);
    const view = new DataView(buffer);
    for (let i = 0; i < headerTitle.length && i < 80; i++) view.setUint8(i, headerTitle.charCodeAt(i) & 0x7F);
    view.setUint32(80, tris.length, true);
    let offset = 84;
    for (let i = 0; i < tris.length; i++) {
        const t = tris[i];
        writeStlTriangleToDataView(view, offset, t[0][0], t[0][1], t[0][2], t[1][0], t[1][1], t[1][2], t[2][0], t[2][1], t[2][2]);
        offset += 50;
    }
    return buffer;
}

function buildHorizontalSlabStlBuffer(solidData, zLow, zHigh, extraTris, headerTitle) {
    const { reliefHeights, botHeights, splitMeta } = solidData;
    const { activeCells, cellRows, cellCols, cols, rows, isClosedCyl, w, h, activeTopo } = splitMeta;
    const tris = [];
    const pushQuadIfNonDegenerate = (a, b, c, d) => {
        const d1 = Math.hypot(a[0] - d[0], a[1] - d[1], a[2] - d[2]);
        const d2 = Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]);
        if (d1 < 0.004 && d2 < 0.004) return;
        tris.push([a, b, c]);
        tris.push([a, c, d]);
    };
    const ptAt = (r, c, z) => {
        const x = -w * 0.5 + (c / Math.max(1, cols - 1)) * w;
        const y = h * 0.5 - (r / Math.max(1, rows - 1)) * h;
        return applyTopographyVertex(x, y, z, w, h, activeTopo, true);
    };

    const slabActive = new Uint8Array(cellRows * cellCols);
    for (let r = 0; r < cellRows; r++) {
        for (let c = 0; c < cellCols; c++) {
            const ci = r * cellCols + c;
            if (!activeCells[ci]) continue;
            const tl = r * cols + c;
            const tr = (isClosedCyl && c === cellCols - 1) ? (r * cols) : (tl + 1);
            const bl = tl + cols;
            const br = (isClosedCyl && c === cellCols - 1) ? ((r + 1) * cols) : (bl + 1);
            const maxCellZ = Math.max(reliefHeights[tl], reliefHeights[tr], reliefHeights[bl], reliefHeights[br]);
            if (maxCellZ > zLow + 0.005) slabActive[ci] = 1;
        }
    }

    const clampTop = (vIdx) => Math.max(zLow, Math.min(zHigh, reliefHeights[vIdx]));
    const clampBot = (vIdx) => Math.max(zLow, Math.min(zHigh, botHeights[vIdx]));

    for (let r = 0; r < cellRows; r++) {
        for (let c = 0; c < cellCols; c++) {
            const ci = r * cellCols + c;
            if (!slabActive[ci]) continue;
            const cNext = (isClosedCyl && c === cellCols - 1) ? 0 : (c + 1);
            const tl = r * cols + c, tr = r * cols + cNext, bl = (r + 1) * cols + c, br = (r + 1) * cols + cNext;

            const tTL = ptAt(r, c, clampTop(tl)), tTR = ptAt(r, cNext, clampTop(tr));
            const tBL = ptAt(r + 1, c, clampTop(bl)), tBR = ptAt(r + 1, cNext, clampTop(br));
            const bTL = ptAt(r, c, clampBot(tl)), bTR = ptAt(r, cNext, clampBot(tr));
            const bBL = ptAt(r + 1, c, clampBot(bl)), bBR = ptAt(r + 1, cNext, clampBot(br));

            tris.push([tTL, tBL, tTR], [tTR, tBL, tBR]);
            tris.push([bTL, bTR, bBL], [bTR, bBR, bBL]);

            if (r === 0 || !slabActive[(r - 1) * cellCols + c]) pushQuadIfNonDegenerate(tTL, tTR, bTR, bTL);
            if (r === cellRows - 1 || !slabActive[(r + 1) * cellCols + c]) pushQuadIfNonDegenerate(tBL, bBL, bBR, tBR);
            // Fix closed-cylinder cutout walls: wrap neighbor column modulo cellCols!
            const cPrevCell = (c === 0) ? (isClosedCyl ? cellCols - 1 : -1) : (c - 1);
            const cNextCell = (c === cellCols - 1) ? (isClosedCyl ? 0 : -1) : (c + 1);
            if (cPrevCell < 0 || !slabActive[r * cellCols + cPrevCell]) pushQuadIfNonDegenerate(tTL, bTL, bBL, tBL);
            if (cNextCell < 0 || !slabActive[r * cellCols + cNextCell]) pushQuadIfNonDegenerate(tTR, tBR, bBR, bTR);
        }
    }

    if (extraTris && extraTris.length) {
        for (let i = 0; i < extraTris.length; i++) tris.push(extraTris[i]);
    }
    return packTriListToStlBuffer(tris, headerTitle);
}

async function generateSplitLayerSTLsZip(options = {}) {
    const zip = createArchiveZip();
    const solidData = buildWatertightReliefData({ ...options, preserveGridForSplit: true });
    if (!solidData) return new Blob();

    const { positions, frameTriangles, standTriangles, splitMeta, baseZ, maxReliefZ, reliefHeights, botHeights } = solidData;

    if (config.colorMode === 'cmyw' && filaments.length >= 4) {
        // TRUE 4-SLAB CMYW SPLIT STLs (Interlocked Cyan + Magenta + Yellow + White Relief!)
        const slabs = buildCMYWFourSlabTriangles(solidData);
        slabs.forEach((slab, idx) => {
            const extra = (idx === 0 && options.includeFrame) ? frameTriangles : [];
            const allTris = extra.length ? [...slab.tris, ...extra] : slab.tris;
            const buf = packTriListToStlBuffer(allTris, `Studios-Pro ${slab.name}`);
            if (buf) zip.file(`${slab.name}.stl`, buf);
        });
    } else if (config.colorMode === 'stratified') {
        // TRUE HORIZONTAL Z-SLAB SLICING with ZERO off-by-1 error (exact startZ of each slot!)
        for (let idx = 0; idx < filaments.length; idx++) {
            const fil = filaments[idx];
            const zLow = (idx === 0) ? 0.0 : getSlotStartZAndLayer(idx, options).startZ;
            const zHigh = (idx + 1 < filaments.length) ? getSlotStartZAndLayer(idx + 1, options).startZ : (maxReliefZ + 0.70);
            const extra = (idx === 0 && options.includeFrame) ? frameTriangles : [];
            const buf = buildHorizontalSlabStlBuffer(solidData, zLow, zHigh, extra, `Studios-Pro Z-Slab ${idx + 1} ${fil.name}`);
            if (buf) {
                const safeName = fil.name.replace(/[^a-zA-Z0-9]/g, '_');
                zip.file(`Slot_${idx + 1}_${safeName}_(${zLow.toFixed(2)}-${Math.min(maxReliefZ, zHigh).toFixed(2)}mm).stl`, buf);
            }
        }
    } else {
        // CHROMATIC MODE: Save-Poop Solid Slot-0 Baseplate (0..baseZ) + Relief Color Columns (baseZ..topZ) -> 50-70% less AMS poop!
        const savePoopBase = (config.colorMode === 'chromatic' && config.savePoopMode !== false && baseZ >= 0.40);
        if (savePoopBase) {
            // Slot 0 gets unified baseplate (0..baseZ) PLUS any Slot-0 top relief columns
            const baseExtra = options.includeFrame ? frameTriangles : [];
            const baseBuf = buildHorizontalSlabStlBuffer(solidData, 0.0, baseZ, baseExtra, `Studios-Pro Slot 1 Solid Baseplate`);
            if (baseBuf) {
                const safeBase = (filaments[0]?.name || 'Base').replace(/[^a-zA-Z0-9]/g, '_');
                zip.file(`Slot_1_${safeBase}_Solid_Baseplate.stl`, baseBuf);
            }
            const { activeCells, cellFil1, cellFil2, cellRows, cellCols, cols, rows, isClosedCyl, w, h, activeTopo } = splitMeta;
            const ptAt = (r, c, z) => {
                const x = -w * 0.5 + (c / Math.max(1, cols - 1)) * w;
                const y = h * 0.5 - (r / Math.max(1, rows - 1)) * h;
                return applyTopographyVertex(x, y, z, w, h, activeTopo, true);
            };
            const perFilTris = Array.from({ length: filaments.length }, () => []);
            const emitTri = (fi, a, b, c) => { if (fi >= 0 && fi < perFilTris.length) perFilTris[fi].push([a, b, c]); };
            const emitQuad = (fi, a, b, c, d) => { emitTri(fi, a, b, c); emitTri(fi, c, b, d); };
            for (let r = 0; r < cellRows; r++) {
                const rowOff = r * cellCols;
                for (let c = 0; c < cellCols; c++) {
                    const cellIdx = rowOff + c;
                    if (activeCells[cellIdx] === 0) continue;
                    const cNext = (isClosedCyl && c === cellCols - 1) ? 0 : (c + 1);
                    const tl = r * cols + c, tr = r * cols + cNext, bl = (r + 1) * cols + c, br = (r + 1) * cols + cNext;
                    const maxZ = Math.max(reliefHeights[tl], reliefHeights[tr], reliefHeights[bl], reliefHeights[br]);
                    if (maxZ <= baseZ + 0.005) continue;
                    const tTL = ptAt(r, c, Math.max(baseZ, reliefHeights[tl])), tTR = ptAt(r, cNext, Math.max(baseZ, reliefHeights[tr]));
                    const tBL = ptAt(r + 1, c, Math.max(baseZ, reliefHeights[bl])), tBR = ptAt(r + 1, cNext, Math.max(baseZ, reliefHeights[br]));
                    const bTL = ptAt(r, c, baseZ), bTR = ptAt(r, cNext, baseZ);
                    const bBL = ptAt(r + 1, c, baseZ), bBR = ptAt(r + 1, cNext, baseZ);
                    const f1 = cellFil1[cellIdx], f2 = cellFil2[cellIdx];

                    emitTri(f1, tTL, tBL, tTR);
                    emitTri(f1, bTL, bTR, bBL);
                    const nFil = (r > 0 && activeCells[(r - 1) * cellCols + c] === 1) ? cellFil2[(r - 1) * cellCols + c] : 255;
                    if (nFil !== f1) emitQuad(f1, tTL, tTR, bTL, bTR);
                    const wc = c > 0 ? c - 1 : (isClosedCyl ? cellCols - 1 : -1);
                    const wFil = (wc >= 0 && activeCells[rowOff + wc] === 1) ? cellFil2[rowOff + wc] : 255;
                    if (wFil !== f1) emitQuad(f1, tTL, bTL, tBL, bBL);
                    if (f2 !== f1) emitQuad(f1, tBL, bBL, tTR, bTR);

                    emitTri(f2, tTR, tBL, tBR);
                    emitTri(f2, bTR, bBR, bBL);
                    const sFil = (r < cellRows - 1 && activeCells[(r + 1) * cellCols + c] === 1) ? cellFil1[(r + 1) * cellCols + c] : 255;
                    if (sFil !== f2) emitQuad(f2, tBL, bBL, tBR, bBR);
                    const ec = c < cellCols - 1 ? c + 1 : (isClosedCyl ? 0 : -1);
                    const eFil = (ec >= 0 && activeCells[rowOff + ec] === 1) ? cellFil1[rowOff + ec] : 255;
                    if (eFil !== f2) emitQuad(f2, tTR, tBR, bTR, bBR);
                    if (f1 !== f2) emitQuad(f2, tTR, bTR, tBL, bBL);
                }
            }
            for (let filIdx = 0; filIdx < filaments.length; filIdx++) {
                const fil = filaments[filIdx];
                const buf = packTriListToStlBuffer(perFilTris[filIdx], `Studios-Pro Slot ${filIdx + 1} Top Relief - ${fil.name}`);
                if (buf) {
                    const safeName = fil.name.replace(/[^a-zA-Z0-9]/g, '_');
                    zip.file(`Slot_${filIdx + 1}_${safeName}_Relief.stl`, buf);
                }
            }
        } else {
            const { activeCells, cellFil1, cellFil2, cellRows, cellCols, cols, N, isClosedCyl } = splitMeta;
            const perFilamentTris = Array.from({ length: filaments.length }, () => []);
            const emitTri = (fIdx, a, b, c) => {
                if (fIdx >= 0 && fIdx < perFilamentTris.length) perFilamentTris[fIdx].push(a, b, c);
            };
            const emitQuad = (fIdx, a, b, c, d) => { emitTri(fIdx, a, b, c); emitTri(fIdx, c, b, d); };

            for (let r = 0; r < cellRows; r++) {
                const rowOff = r * cellCols;
                for (let c = 0; c < cellCols; c++) {
                    const cellIdx = rowOff + c;
                    if (activeCells[cellIdx] === 0) continue;
                    const wrapEast = isClosedCyl && (c === cellCols - 1);
                    const tl = r * cols + c;
                    const tr = wrapEast ? (r * cols) : (tl + 1);
                    const bl = (r + 1) * cols + c;
                    const br = wrapEast ? ((r + 1) * cols) : (bl + 1);
                    const b_tl = N + tl, b_tr = N + tr, b_bl = N + bl, b_br = N + br;
                    const f1 = cellFil1[cellIdx], f2 = cellFil2[cellIdx];

                    emitTri(f1, tl, bl, tr);
                    emitTri(f1, b_tl, b_tr, b_bl);
                    const nFil = (r > 0 && activeCells[(r - 1) * cellCols + c] === 1) ? cellFil2[(r - 1) * cellCols + c] : 255;
                    if (nFil !== f1) { emitTri(f1, tl, tr, b_tl); emitTri(f1, tr, b_tr, b_tl); }
                    const wc = c > 0 ? c - 1 : (isClosedCyl ? cellCols - 1 : -1);
                    const wFil = (wc >= 0 && activeCells[rowOff + wc] === 1) ? cellFil2[rowOff + wc] : 255;
                    if (wFil !== f1) emitQuad(f1, tl, b_tl, bl, b_bl);
                    if (f2 !== f1) emitQuad(f1, bl, b_bl, tr, b_tr);

                    emitTri(f2, tr, bl, br);
                    emitTri(f2, b_tr, b_br, b_bl);
                    const sFil = (r < cellRows - 1 && activeCells[(r + 1) * cellCols + c] === 1) ? cellFil1[(r + 1) * cellCols + c] : 255;
                    if (sFil !== f2) emitQuad(f2, bl, b_bl, br, b_br);
                    const ec = c < cellCols - 1 ? c + 1 : (isClosedCyl ? 0 : -1);
                    const eFil = (ec >= 0 && activeCells[rowOff + ec] === 1) ? cellFil1[rowOff + ec] : 255;
                    if (eFil !== f2) emitQuad(f2, tr, br, b_tr, b_br);
                    if (f1 !== f2) emitQuad(f2, tr, b_tr, bl, b_bl);
                }
            }

            for (let filIdx = 0; filIdx < filaments.length; filIdx++) {
                const fil = filaments[filIdx];
                const vertIdxList = perFilamentTris[filIdx];
                const extraFrame = (filIdx === 0 && options.includeFrame) ? frameTriangles : [];
                const triCountFil = Math.floor((vertIdxList ? vertIdxList.length : 0) / 3);
                const totalFilTris = triCountFil + extraFrame.length;
                if (totalFilTris === 0) continue;

                const buffer = new ArrayBuffer(84 + totalFilTris * 50);
                const view = new DataView(buffer);
                const headerStr = `Studios-Pro Slot ${filIdx + 1} - ${fil.name}`;
                for (let i = 0; i < headerStr.length && i < 80; i++) view.setUint8(i, headerStr.charCodeAt(i) & 0x7F);
                view.setUint32(80, totalFilTris, true);

                let offset = 84;
                for (let i = 0; i < triCountFil; i++) {
                    const iA = vertIdxList[i * 3] * 3, iB = vertIdxList[i * 3 + 1] * 3, iC = vertIdxList[i * 3 + 2] * 3;
                    writeStlTriangleToDataView(view, offset, positions[iA], positions[iA + 1], positions[iA + 2], positions[iB], positions[iB + 1], positions[iB + 2], positions[iC], positions[iC + 1], positions[iC + 2]);
                    offset += 50;
                }
                for (let i = 0; i < extraFrame.length; i++) {
                    const t = extraFrame[i];
                    writeStlTriangleToDataView(view, offset, t[0][0], t[0][1], t[0][2], t[1][0], t[1][1], t[1][2], t[2][0], t[2][1], t[2][2]);
                    offset += 50;
                }
                const safeName = fil.name.replace(/[^a-zA-Z0-9]/g, '_');
                zip.file(`Slot_${filIdx + 1}_${safeName}.stl`, buffer);
            }
        }
    }

    if (standTriangles && standTriangles.length > 0) {
        const standBuf = packTriListToStlBuffer(standTriangles, 'Studios-Pro 2-Piece 75deg Desk Easel Stand');
        if (standBuf) zip.file('Desk_Easel_Stand_75deg.stl', standBuf);
    }

    zip.file('README_Slicer_Settings.txt', generateSlicerScriptText());
    return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

// ==========================================
// 🧩 MULTI-TILE XL WALL MURAL SPLITTER (INTERLOCKING DOVETAIL / FLUSH REAR MAGNETS + DEFLATE)
// ==========================================
async function generateWallMuralZip(options = {}) {
    const zip = createArchiveZip();
    const gridN = Math.max(2, Math.min(4, options.gridN || 2));
    const tileW = (config.width / gridN).toFixed(1);
    const tileH = (config.height / gridN).toFixed(1);
    const effMaxZ = (typeof getEffectiveMaxReliefZ === 'function' ? getEffectiveMaxReliefZ(options) : config.maxRelief).toFixed(2);
    const connMode = options.muralConnector || config.muralConnector || 'dovetail';

    for (let r = 0; r < gridN; r++) {
        for (let c = 0; c < gridN; c++) {
            const tile3MFBlob = await generate3MFPackage({
                ...options,
                includeFrame: false,
                muralConnector: connMode,
                tileCrop: { rowTile: r, colTile: c, gridN }
            });
            const arrayBuf = await tile3MFBlob.arrayBuffer();
            zip.file(`Tile_Row${r + 1}_Col${c + 1}_(${tileW}x${tileH}mm).3mf`, arrayBuf);
        }
    }

    let guide = `============================================================\n`;
    guide += `STUDIOS-PRO XL MULTI-TILE WALL MURAL ASSEMBLY GUIDE (${gridN}x${gridN})\n`;
    guide += `============================================================\n`;
    guide += `Format               : Universal Multi-Slicer .3MF Packages (Bambu/Orca/Prusa/Cura)\n`;
    guide += `Interlock Connector  : ${connMode.toUpperCase()} (0.20mm Fit Tolerance, Seamless Global Bayer Dithering)\n`;
    guide += `Total Wall Mural Size: ${config.width} mm x ${config.height} mm\n`;
    guide += `Individual Tile Size : ${tileW} mm x ${tileH} mm x ${effMaxZ} mm\n`;
    guide += `Total Tiles to Print : ${gridN * gridN} Multi-Color .3MF Tiles\n\n`;
    guide += `WALL LAYOUT MATRIX (Top-to-Bottom, Left-to-Right):\n`;
    for (let r = 0; r < gridN; r++) {
        let rowStr = `  `;
        for (let c = 0; c < gridN; c++) {
            rowStr += `[ Tile_Row${r + 1}_Col${c + 1}_(${tileW}x${tileH}mm).3mf ]  `;
        }
        guide += rowStr + `\n`;
    }
    guide += `\n` + generateSlicerScriptText();
    zip.file('README_Mural_Assembly_Guide.txt', guide);

    return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

// ==========================================
// 📐 1:1 PRINTABLE WALL-MOUNTING DRILL TEMPLATE SVG (EXACT MILLIMETERS!)
// ==========================================
function generateWallDrillTemplateSVG(options = {}) {
    const isTriptych = !!options.isTriptych || !!config.triptychPreview;
    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    const gapMm = Math.max(10, Math.min(40, Number(config.triptychGapMm) || 20));
    const borderW = (config.frameStyle && config.frameStyle !== 'none')
        ? (config.frameStyle === 'thin' ? 2.5 : (config.frameStyle === 'deep' ? 8.0 : 5.0))
        : 0;
    const panelCount = isTriptych ? 3 : 1;
    const panelW = isTriptych ? (config.width / 3) : config.width;
    const panelH = config.height;
    const totalW = isTriptych ? (config.width + borderW * 6 + gapMm * 2) : (config.width + borderW * 2);
    const totalH = config.height + borderW * 2 + (config.mounting === 'hole' ? 12 : 0);
    const margin = 15;
    const svgW = Number((totalW + margin * 2).toFixed(1));
    const svgH = Number((totalH + margin * 2 + 18).toFixed(1));

    const keyYFromCenter = (typeof getSafeKeyholeY === 'function')
        ? getSafeKeyholeY(panelW, panelH, isTriptych ? 'rect' : (config.outlineShape || 'rect'))
        : (panelH * 0.34);

    let panelsSvg = '';
    for (let p = 0; p < panelCount; p++) {
        const px = margin + borderW + p * (panelW + borderW * 2 + gapMm);
        const py = margin + borderW + (config.mounting === 'hole' ? 10 : 0);
        const cx = px + panelW * 0.5;
        const cy = py + panelH * 0.5;

        // Outer plaque outline
        panelsSvg += `  <rect x="${(px - borderW).toFixed(2)}" y="${(py - borderW).toFixed(2)}" width="${(panelW + borderW * 2).toFixed(2)}" height="${(panelH + borderW * 2).toFixed(2)}" fill="none" stroke="#0f172a" stroke-width="0.6" stroke-dasharray="4 3"/>\n`;
        const panelLbl = isTriptych
            ? `${isFr ? 'PANNEAU' : 'PANEL'} ${p + 1} (${panelW.toFixed(1)}×${panelH.toFixed(1)}mm)`
            : `PLAQUE (${panelW.toFixed(1)}×${panelH.toFixed(1)}mm)`;
        panelsSvg += `  <text x="${cx.toFixed(2)}" y="${(py + panelH - 8).toFixed(2)}" text-anchor="middle" font-family="sans-serif" font-size="5" fill="#475569">${panelLbl}</text>\n`;

        // Keyhole / Eyelet drill crosshair
        const drillX = cx;
        const drillY = (config.mounting === 'hole')
            ? (py - borderW - 4.0)
            : (cy - keyYFromCenter - 4.5); // Top of keyhole slot where screw head rests!
        panelsSvg += `  <circle cx="${drillX.toFixed(2)}" cy="${drillY.toFixed(2)}" r="2.2" fill="none" stroke="#dc2626" stroke-width="0.6"/>\n`;
        panelsSvg += `  <line x1="${(drillX - 7).toFixed(2)}" y1="${drillY.toFixed(2)}" x2="${(drillX + 7).toFixed(2)}" y2="${drillY.toFixed(2)}" stroke="#dc2626" stroke-width="0.5"/>\n`;
        panelsSvg += `  <line x1="${drillX.toFixed(2)}" y1="${(drillY - 7).toFixed(2)}" x2="${drillX.toFixed(2)}" y2="${(drillY + 7).toFixed(2)}" stroke="#dc2626" stroke-width="0.5"/>\n`;
        panelsSvg += `  <text x="${drillX.toFixed(2)}" y="${(drillY + 9).toFixed(2)}" text-anchor="middle" font-family="sans-serif" font-size="3.8" font-weight="bold" fill="#dc2626">${isFr ? 'CENTRE PERÇAGE / CLOU' : 'DRILL / NAIL CENTER'}</text>\n`;
    }

    // 50mm exact calibration verification bar at bottom
    const calY = svgH - 12;
    const hdrTxt = isFr
        ? 'STUDIOS-PRO GABARIT DE PERÇAGE 1:1 — IMPRIMER À 100 % TAILLE RÉELLE (SANS ÉCHELLE)'
        : 'STUDIOS-PRO 1:1 WALL DRILL TEMPLATE — PRINT AT 100% ACTUAL SIZE (NO SCALING)';
    const calTxt = isFr
        ? 'VÉRIFICATION ÉCHELLE : CETTE BARRE DOIT MESURER EXACTEMENT 50,0 mm'
        : 'VERIFY SCALE: THIS BAR MUST MEASURE EXACTLY 50.0 mm';
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}mm" height="${svgH}mm" viewBox="0 0 ${svgW} ${svgH}">
  <rect x="0" y="0" width="${svgW}" height="${svgH}" fill="#ffffff"/>
  <text x="${margin}" y="9" font-family="sans-serif" font-size="4.8" font-weight="bold" fill="#0f172a">${hdrTxt}</text>
${panelsSvg}
  <line x1="${margin}" y1="${calY}" x2="${(margin + 50).toFixed(1)}" y2="${calY}" stroke="#0284c7" stroke-width="1.2"/>
  <line x1="${margin}" y1="${calY - 3}" x2="${margin}" y2="${calY + 3}" stroke="#0284c7" stroke-width="0.8"/>
  <line x1="${(margin + 50).toFixed(1)}" y1="${calY - 3}" x2="${(margin + 50).toFixed(1)}" y2="${calY + 3}" stroke="#0284c7" stroke-width="0.8"/>
  <text x="${(margin + 54).toFixed(1)}" y="${(calY + 1.5).toFixed(1)}" font-family="sans-serif" font-size="3.8" fill="#0284c7">${calTxt}</text>
</svg>`;
}

function downloadWallDrillTemplateSVG() {
    const svg = generateWallDrillTemplateSVG();
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    downloadFileDirect(blob, `StudiosPro_Wall_Drill_Template_1to1_${Date.now()}.svg`);
    showToast(currentLang === 'fr' ? '📐 Gabarit de perçage 1:1 (.svg) téléchargé !' : '📐 1:1 Wall Drill Template (.svg) downloaded!');
}

// ==========================================
// 💡 AUTO-SIZED SNAP-FIT USB-C LED LIGHTBOX HOUSING + FRONT BEZEL STL
// ==========================================
function generateLedLightboxBoxSTL(options = {}) {
    const w = Math.max(40, Number(options.width || config.width) || 140);
    const h = Math.max(40, Number(options.height || config.height) || 140);
    const clearance = 0.40;
    const innerW = w + clearance;
    const innerH = h + clearance;
    const wall = 3.0;
    const outerW = innerW + wall * 2;
    const outerH = innerH + wall * 2;
    const backThick = 2.4;
    const boxDepth = 28.0;
    const ledgeInset = 3.2;
    const plaqueThick = Math.max(2.0, (typeof getEffectiveMaxReliefZ === 'function' ? getEffectiveMaxReliefZ(options) : (config.maxRelief || 2.8)) + 0.5);
    const ledgeTopZ = boxDepth - plaqueThick;
    const tris = [];

    const pushBox = (x0, x1, y0, y1, z0, z1) => {
        if (x1 <= x0 + 0.01 || y1 <= y0 + 0.01 || z1 <= z0 + 0.01) return;
        if (typeof buildQuadPrismTris === 'function') {
            const p = buildQuadPrismTris([x0, y0], [x1, y0], [x1, y1], [x0, y1], z0, z1);
            for (let i = 0; i < p.length; i++) tris.push(p[i]);
        } else {
            const q = (a, b, c, d) => { tris.push([a, b, c]); tris.push([a, c, d]); };
            q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
            q([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]);
            q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
            q([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]);
            q([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]);
            q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]);
        }
    };

    const ox = outerW * 0.5, oy = outerH * 0.5;
    const ix = innerW * 0.5, iy = innerH * 0.5;

    // 1. Solid Rear Light-Diffuser Floor (Z = 0 .. backThick)
    pushBox(-ox, ox, -oy, oy, 0, backThick);

    // 2. Left, Right & Top Perimeter Walls (Z = backThick .. boxDepth)
    pushBox(-ox, -ix, -oy, oy, backThick, boxDepth);
    pushBox(ix, ox, -oy, oy, backThick, boxDepth);
    pushBox(-ix, ix, iy, oy, backThick, boxDepth);

    // 3. Bottom Wall with Centered USB-C Cable Notch (11mm wide x 6.5mm tall above backThick!)
    const usbHalfW = 5.5;
    const usbTopZ = backThick + 6.5;
    pushBox(-ix, -usbHalfW, -oy, -iy, backThick, boxDepth);
    pushBox(usbHalfW, ix, -oy, -iy, backThick, boxDepth);
    pushBox(-usbHalfW, usbHalfW, -oy, -iy, usbTopZ, boxDepth);

    // 4. Internal Plaque Seating Ledge (4 strips at Z = ledgeTopZ - 2.4 .. ledgeTopZ)
    const lx = ix - ledgeInset, ly = iy - ledgeInset;
    const lBot = Math.max(backThick, ledgeTopZ - 2.4);
    pushBox(-ix, -lx, -iy, iy, lBot, ledgeTopZ);
    pushBox(lx, ix, -iy, iy, lBot, ledgeTopZ);
    pushBox(-lx, lx, ly, iy, lBot, ledgeTopZ);
    pushBox(-lx, lx, -iy, -ly, lBot, ledgeTopZ);

    // 5. Companion Snap-Fit Front Retaining Bezel positioned cleanly next to the box (+X offset)
    const bezelXShift = outerW + 14.0;
    const bzH = 3.2;
    const bzInnerX = ix - 2.2, bzInnerY = iy - 2.2;
    pushBox(bezelXShift - ox, bezelXShift - bzInnerX, -oy, oy, 0, bzH);
    pushBox(bezelXShift + bzInnerX, bezelXShift + ox, -oy, oy, 0, bzH);
    pushBox(bezelXShift - bzInnerX, bezelXShift + bzInnerX, bzInnerY, oy, 0, bzH);
    pushBox(bezelXShift - bzInnerX, bezelXShift + bzInnerX, -oy, -bzInnerY, 0, bzH);

    const buf = packTriListToStlBuffer(tris, `Studios-Pro LED Lightbox Housing ${w}x${h}mm`);
    return new Blob([buf], { type: 'application/octet-stream' });
}

function exportLedLightboxHousingInternal() {
    const blob = generateLedLightboxBoxSTL();
    downloadFileDirect(blob, `StudiosPro_LED_Lightbox_Box_${config.width}x${config.height}mm.stl`);
    showToast(currentLang === 'fr'
        ? '💡 Boîtier Lightbox LED USB-C + Cadre Clip (.stl) téléchargé !'
        : '💡 Auto-Sized USB-C LED Lightbox Housing + Bezel (.stl) downloaded!');
    return true;
}

function exportLedLightboxHousing() {
    return exportLedLightboxHousingInternal();
}

// ==========================================
// 🧩 v6.0 SNAP-ON DECORATIVE FRAME RAIL (.STL — PRINTS FACE-DOWN, ZERO SUPPORTS, ZERO AMS SWAPS!)
// ==========================================
function generateSnapOnFrameRailSTL(options = {}) {
    const w = Math.max(40, Number(options.width || config.width) || 140);
    const h = Math.max(40, Number(options.height || config.height) || 140);
    const plaqueZ = Math.max(1.6, (typeof getEffectiveMaxReliefZ === 'function' ? getEffectiveMaxReliefZ(options) : (config.maxRelief || 2.4)));
    const clearance = 0.25; // 0.25mm per side FDM press/snap fit clearance
    const wallW = 6.5;
    const lipInset = 2.4;
    const lipH = 1.8;
    const totalH = Math.round((lipH + plaqueZ + 1.2) * 100) / 100;

    const ix = w * 0.5 + clearance;
    const iy = h * 0.5 + clearance;
    const ox = ix + wallW;
    const oy = iy + wallW;
    const wx = Math.max(4, ix - lipInset);
    const wy = Math.max(4, iy - lipInset);

    const tris = [];
    const pushBox = (x0, x1, y0, y1, z0, z1) => {
        if (x1 <= x0 + 0.01 || y1 <= y0 + 0.01 || z1 <= z0 + 0.01) return;
        if (typeof buildQuadPrismTris === 'function') {
            const p = buildQuadPrismTris([x0, y0], [x1, y0], [x1, y1], [x0, y1], z0, z1);
            for (let i = 0; i < p.length; i++) tris.push(p[i]);
        } else {
            const q = (a, b, c, d) => { tris.push([a, b, c]); tris.push([a, c, d]); };
            q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
            q([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]);
            q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
            q([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]);
            q([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]);
            q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]);
        }
    };

    // 1. Full-height perimeter frame rails (prints face-down at Z=0 -> crisp PEI front finish, 0 supports!)
    pushBox(-ox, -ix, -oy, oy, 0, totalH);
    pushBox(ix, ox, -oy, oy, 0, totalH);
    pushBox(-ix, ix, iy, oy, 0, totalH);
    pushBox(-ix, ix, -oy, -iy, 0, totalH);

    // 2. Front decorative retaining lip (Z = 0 .. lipH) framing the plaque perimeter cleanly
    pushBox(-ix, -wx, -iy, iy, 0, lipH);
    pushBox(wx, ix, -iy, iy, 0, lipH);
    pushBox(-wx, wx, wy, iy, 0, lipH);
    pushBox(-wx, wx, -iy, -wy, 0, lipH);

    // 3. Four subtle rear snap-detent retention ribs (0.35mm inward press-fit catch)
    const nibSpan = Math.min(18, Math.max(8, Math.min(w, h) * 0.14));
    const nibZ0 = Math.max(lipH + 0.4, totalH - 0.9);
    const nibZ1 = totalH - 0.15;
    pushBox(-ix, -ix + 0.35, -nibSpan * 0.5, nibSpan * 0.5, nibZ0, nibZ1);
    pushBox(ix - 0.35, ix, -nibSpan * 0.5, nibSpan * 0.5, nibZ0, nibZ1);
    pushBox(-nibSpan * 0.5, nibSpan * 0.5, iy - 0.35, iy, nibZ0, nibZ1);
    pushBox(-nibSpan * 0.5, nibSpan * 0.5, -iy, -iy + 0.35, nibZ0, nibZ1);

    const buf = packTriListToStlBuffer(tris, `Studios-Pro Snap-On Frame Rail ${w}x${h}mm`);
    return new Blob([buf], { type: 'application/octet-stream' });
}

function exportSnapOnFrameRailInternal() {
    const blob = generateSnapOnFrameRailSTL();
    downloadFileDirect(blob, `StudiosPro_SnapOn_Frame_${config.width}x${config.height}mm.stl`);
    showToast(currentLang === 'fr'
        ? '🧩 Cadre décoratif clipsable (.stl) téléchargé — imprimez-le face vers le bas sans support !'
        : '🧩 Snap-On Decorative Frame Rail (.stl) downloaded — print face-down with 0 supports!');
    return true;
}

// ==========================================
// ✅ PRE-EXPORT PRINTABILITY PREFLIGHT SCORECARD (6 MATHEMATICAL CHECKS)
// ==========================================
function runPrintabilityPreflight() {
    const isFr = currentLang === 'fr';
    const checks = [];
    const baseZ = typeof getEffectiveRearBaseZ === 'function' ? getEffectiveRearBaseZ() : (config.baseThickness || 0.8);
    const maxZ = typeof getEffectiveMaxReliefZ === 'function' ? getEffectiveMaxReliefZ() : (config.maxRelief || 2.8);
    const metrics = typeof computePrintMetrics === 'function' ? computePrintMetrics() : { totalGrams: 0, flushGrams: 0, timeStr: '—', totalLayers: 0 };

    // 1. Structural Wall / Rear Cavity Skin Thickness
    const minCavitySkin = (config.mounting === 'keyhole')
        ? (baseZ - 2.56)
        : (config.mounting === 'magnets_8'
            ? (baseZ - 3.12)
            : ((config.mounting === 'magnets_6' || config.mounting === 'magnets_10' || config.mounting === 'magnets')
                ? (baseZ - 2.12)
                : (config.nfcPocket ? (baseZ - 0.64) : baseZ)));
    const skinOk = minCavitySkin >= 0.44;
    checks.push({
        id: 'skin',
        status: skinOk ? 'pass' : 'warn',
        label: isFr ? 'Épaisseur plancher / cavités' : 'Rear Floor & Cavity Skin',
        detail: `${minCavitySkin.toFixed(2)} mm (min 0.44 mm)`
    });

    // 2. Print Bed Fit (curved / stand / eyelet / 90deg aware)
    const bedCheck = (typeof evaluateActivePrintBedFit === 'function') ? evaluateActivePrintBedFit() : { fits: true, label: `${config.width}×${config.height}mm` };
    checks.push({
        id: 'bed',
        status: bedCheck.fits ? 'pass' : 'fail',
        label: isFr ? 'Compatibilité Plateau 3D' : 'Print Bed Clearance',
        detail: bedCheck.detail || bedCheck.label || `${config.width}×${config.height}mm`
    });

    // 3. Nozzle Feature Detail
    const noz = Number(config.nozzleSize) || 0.40;
    const mmPerPx = (config.width || 140) / Math.max(1, (processedCanvas && processedCanvas.width) || 300);
    checks.push({
        id: 'nozzle',
        status: (noz <= 0.40) ? 'pass' : 'warn',
        label: isFr ? 'Résolution Buse' : 'Nozzle Detail Match',
        detail: `Ø${noz.toFixed(2)}mm (${mmPerPx.toFixed(2)} mm/px)`
    });

    // 4. AMS Waste / Swap Efficiency
    const flushG = Number(metrics.flushGrams || 0);
    const flushOk = flushG <= 45;
    checks.push({
        id: 'ams',
        status: flushOk ? 'pass' : 'warn',
        label: isFr ? 'Purge AMS & Temps Est.' : 'AMS Flush & Print Time',
        detail: `~${metrics.totalGrams}g${flushG > 0 ? ` (+${flushG}g purge)` : ''} • ${metrics.timeStr}`
    });

    // 5. QR Code Scannability (if active)
    if (activeQRStamp && activeQRStamp.matrix && activeQRStamp.matrix.length > 0) {
        const modMm = (config.width * (activeQRStamp.sizePct || 0.25)) / activeQRStamp.matrix.length;
        const qrOk = modMm >= Math.max(0.42, noz * 1.05);
        checks.push({
            id: 'qr',
            status: qrOk ? 'pass' : 'warn',
            label: isFr ? 'Lisibilité QR 3D' : '3D QR Code Module Size',
            detail: `${modMm.toFixed(2)} mm/module (min ${Math.max(0.42, noz * 1.05).toFixed(2)}mm)`
        });
    } else {
        checks.push({
            id: 'relief',
            status: (maxZ - baseZ >= 0.40) ? 'pass' : 'warn',
            label: isFr ? 'Amplitude Relief Optique' : 'Optical Relief Span',
            detail: `${(maxZ - baseZ).toFixed(2)} mm (${metrics.totalLayers} ${isFr ? 'couches' : 'layers'})`
        });
    }

    // 6. Layer Math & Color Accuracy
    const hasAutoWarn = (config.colorMode === 'stratified' && filaments.length > 4 && (config.slicerProfile === 'bambu_ams' || config.slicerProfile === 'bambu_ams_lite'));
    checks.push({
        id: 'slicer',
        status: 'pass',
        label: isFr ? 'Profil Slicer & Swaps' : 'Slicer Swap Injection',
        detail: hasAutoWarn
            ? (isFr ? `Auto-Pause M400 U1 (${filaments.length} bobines / 4 baies)` : `Auto M400 U1 Bay-Swap (${filaments.length} spools / 4 bays)`)
            : `${(config.slicerProfile || 'bambu_ams').toUpperCase()} • ${filaments.length} ${isFr ? 'bobines' : 'spools'}`
    });

    return checks;
}

function renderPreflightScorecard() {
    const el = document.getElementById('preflight-scorecard-list');
    if (!el) return;
    const checks = runPrintabilityPreflight();
    const icons = { pass: '✅', warn: '⚠️', fail: '❌' };
    const colors = { pass: '#10b981', warn: '#f59e0b', fail: '#ef4444' };
    el.innerHTML = checks.map(c => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border-radius:8px;background:rgba(15,23,42,0.55);border:1px solid ${colors[c.status]}33;font-size:0.74rem;">
            <span style="color:#e2e8f0;font-weight:600;">${icons[c.status]} ${window.safeEscapeHtml(c.label)}</span>
            <span style="color:${colors[c.status]};font-family:monospace;text-align:right;">${window.safeEscapeHtml(c.detail)}</span>
        </div>
    `).join('');
}

// ==========================================
// 🚀 1-CLICK MAKERWORLD / PRINTABLES CREATOR PUBLISHING PACK (.ZIP)
// ==========================================
async function exportMakerWorldPublishingPackInternal() {
    try {
        showToast(currentLang === 'fr' ? '🚀 Génération du Pack Créateur MakerWorld / Printables...' : '🚀 Building MakerWorld / Printables Publishing Pack...');
        if (typeof flushPending3DMeshIfDirty === 'function') flushPending3DMeshIfDirty();
        const zip = createArchiveZip();
        const metrics = computePrintMetrics();
        const effMaxZ = (typeof getEffectiveMaxReliefZ === 'function' ? getEffectiveMaxReliefZ() : config.maxRelief).toFixed(2);

        // 1. Native Multi-Slicer .3mf (honors user quality, slicerProfile, quantize, adaptiveMesh & ALL mountings!)
        const qChk = document.getElementById('chk-export-quantize');
        const aChk = document.getElementById('chk-export-adaptive');
        const fChk = document.getElementById('chk-export-frame');
        const blob3mf = await generate3MFPackage({
            quality: config.exportQuality || 'hd',
            includeFrame: fChk ? fChk.checked : true,
            quantize: qChk ? qChk.checked : true,
            adaptiveMesh: aChk ? aChk.checked : true,
            slicerProfile: config.slicerProfile || 'bambu_ams'
        });
        zip.file(`01_Print_Ready_${config.width}x${config.height}mm.3mf`, await blob3mf.arrayBuffer());

        // 2. 4K Recipe Card PNG
        const recipeBlob = await renderRecipeCardToBlob();
        if (recipeBlob) zip.file('02_Slicer_Recipe_Card_4K.png', await recipeBlob.arrayBuffer());

        // 3. Clean 4K Gallery Mockups (Wall + Desk + Etsy Hero)
        const mockupScenes = ['wall_gallery', 'desk_easel', 'etsy_card'];
        for (let i = 0; i < mockupScenes.length; i++) {
            const mBlob = await renderStudioMockupToBlob(mockupScenes[i]);
            if (mBlob) zip.file(`0${i + 3}_Mockup_${mockupScenes[i]}.png`, await mBlob.arrayBuffer());
        }

        // 4. 1:1 Wall Mounting Drill Template SVG (when flat & wall mounted)
        if (!config.topography || config.topography === 'flat') {
            zip.file('06_Wall_Mounting_Drill_Template_1to1.svg', generateWallDrillTemplateSVG());
        }

        // 5. Ready-to-Paste Bilingual MakerWorld / Printables / Etsy Description Markdown
        const stackLines = filaments.map((f, idx) => {
            const { startLayer, startZ } = getSlotStartZAndLayer(idx);
            return `- **Slot #${idx + 1}**: ${f.name} (\`${f.color.toUpperCase()}\`, TD ${Number(f.td || 2.5).toFixed(1)}mm) — Start at **Layer #${startLayer}** (${startZ.toFixed(2)}mm)`;
        }).join('\n');

        const amsPlan = (typeof computeFourSlotAmsPlan === 'function') ? computeFourSlotAmsPlan(metrics.perSlot || []) : { active: false, swaps: [] };
        const amsMdBlock = (amsPlan.active && amsPlan.swaps.length > 0)
            ? `\n## 🔁 4-Slot AMS / AMS Lite Spool-Reuse Schedule (${amsPlan.totalColors} Colors on 1× 4-Bay AMS)\n` +
              amsPlan.swaps.map(sw => `- **AMS Bay #${sw.amsBay}**: Auto \`M400 U1\` pause before **Layer #${sw.neededAtLayer}** → swap **${sw.fromName}** to **${sw.toName}** (safe window: L#${sw.windowStartLayer}–L#${sw.windowEndLayer})`).join('\n') + '\n'
            : '';

        const mdDesc = `# 3D Multi-Color Filament Painting (${config.width} × ${config.height} mm)

> Generated with **Studios-Pro Optical Forge v6.0** — Universal Multi-Slicer Ready (Bambu Studio, OrcaSlicer, PrusaSlicer & Cura).

## Print Settings (CRITICAL)
- **Dimensions**: ${config.width} × ${config.height} × ${effMaxZ} mm
- **Infill**: **100% Rectilinear** (required for accurate optical light transmission)
- **Layer Height**: **${(config.layerHeight || 0.08).toFixed(2)} mm** (First Layer: **${(config.firstLayerHeight || 0.20).toFixed(2)} mm**)
- **Walls / Perimeters**: 1
- **Estimated Weight & Time**: ~${metrics.totalGrams}g • ${metrics.timeStr} (${metrics.totalLayers} layers)

## Filament Swap Instructions (AMS / MMU / Manual M600)
${stackLines}
${amsMdBlock}
---

## Paramètres d'Impression (FR)
- **Dimensions** : ${config.width} × ${config.height} × ${effMaxZ} mm | **Remplissage** : **100% Rectiligne**
- **Hauteur de couche** : **${(config.layerHeight || 0.08).toFixed(2)} mm** (1ère couche : **${(config.firstLayerHeight || 0.20).toFixed(2)} mm**)
- Ouvrez directement le fichier \`.3mf\` dans **Bambu Studio / OrcaSlicer / PrusaSlicer** — les changements de filament par couche sont pré-configurés.
`;
        zip.file('Description_MakerWorld_Printables.md', mdDesc);

        const outZip = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
        downloadFileDirect(outZip, `StudiosPro_Creator_Publish_Pack_${config.width}x${config.height}mm.zip`);
        showToast(currentLang === 'fr' ? '🎉 Pack Créateur MakerWorld / Printables (.zip) téléchargé !' : '🎉 MakerWorld / Printables Publishing Pack (.zip) downloaded!');
        return true;
    } catch (err) {
        console.error('Creator Publish Pack error:', err);
        showToast(currentLang === 'fr' ? '⚠️ Erreur lors de la génération du pack.' : '⚠️ Failed to build creator pack.');
        return false;
    }
}

async function exportMakerWorldPublishingPack() {
    return await exportMakerWorldPublishingPackInternal();
}

// ==========================================
// 🖌️ BRIDGE: SEND 3D RELIEF TO MULTICOLOR 3MF PAINTER
// ==========================================
async function sendModelToMultiColorPainter() {
    try {
        showToast(currentLang === 'fr' ? '🖌️ Préparation du transfert vers Peinture 3MF Multicouleur...' : '🖌️ Preparing handoff to MultiColor 3MF Painter...');
        await new Promise(r => setTimeout(r, 20));
        const fChk = document.getElementById('chk-export-frame');
        const stlBlob = await generateBinarySTLAsync({
            quality: 'standard',
            includeFrame: fChk ? fChk.checked : true,
            quantize: true,
            adaptiveMesh: true
        });
        const arrayBuf = await stlBlob.arrayBuffer();
        const filename = `Filament_Painting_${config.width}x${config.height}mm.stl`;

        // Store compact STL + active filament palette in localStorage so MultiColor 3MF Painter auto-loads it on open!
        let storedHandoff = false;
        try {
            const b64 = typedArrayToBase64(new Uint8Array(arrayBuf));
            if (b64 && b64.length < 4600000) {
                localStorage.setItem('studiospro_handoff_3mf_painter', JSON.stringify({
                    ts: Date.now(),
                    filename,
                    stlBase64: b64,
                    palette: filaments.map(f => ({ name: f.name, color: f.color, td: f.td }))
                }));
                storedHandoff = true;
            }
        } catch (_) {}

        const painterUrl = `/apps/multicolor-3mf-painter/?handoff=filament-painting&lang=${currentLang || 'en'}`;
        const win = window.open(painterUrl, '_blank', 'noopener');
        if (!win || !storedHandoff) {
            // Popup blocked OR STL > 4.6MB localStorage cap: download ready STL cleanly so user can drop it straight in!
            downloadFileDirect(stlBlob, filename);
            showToast(!win
                ? (currentLang === 'fr' ? '📥 STL prêt téléchargé (pop-up bloqué) — ouvrez Peinture 3MF Multicouleur !' : '📥 Ready STL downloaded (popup blocked) — open MultiColor 3MF Painter!')
                : (currentLang === 'fr' ? '📥 Modèle HD téléchargé (.stl) + Peinture 3MF Multicouleur ouvert — glissez le STL dedans !' : '📥 HD STL downloaded + MultiColor 3MF Painter opened — drop the STL right in!'));
        } else {
            showToast(currentLang === 'fr' ? '✅ Ouvert dans Peinture 3MF Multicouleur avec votre palette !' : '✅ Opened in MultiColor 3MF Painter with your model & palette!');
        }
        return true;
    } catch (err) {
        console.error('Handoff to MultiColor Painter failed:', err);
        showToast(currentLang === 'fr' ? '⚠️ Transfert impossible.' : '⚠️ Handoff failed.');
        return false;
    }
}

// ==========================================
// 🖼️ 3-PANEL WALL TRIPTYCH GENERATOR (3 SEPARATE FRAMED .3MF PANELS + 1:1 DRILL SVG + GUIDE)
// ==========================================
async function generateWallTriptychZip(options = {}) {
    const zip = createArchiveZip();
    const panelNames = ['Left', 'Center', 'Right'];
    const gapMm = Math.max(10, Math.min(40, Number(config.triptychGapMm) || 20));
    const panelW = (config.width / 3).toFixed(1);
    const panelH = Number(config.height || 140).toFixed(1);
    const effMaxZ = (typeof getEffectiveMaxReliefZ === 'function' ? getEffectiveMaxReliefZ(options) : config.maxRelief).toFixed(2);
    const totalWallW = (Number(config.width || 140) + gapMm * 2).toFixed(1);

    for (let col = 0; col < 3; col++) {
        const panelBlob = await generate3MFPackage({
            ...options,
            includeFrame: options.includeFrame !== false,
            muralConnector: 'none',
            tileCrop: { rowTile: 0, colTile: col, gridCols: 3, gridRows: 1, gridN: 3, isTriptych: true }
        });
        const ab = await panelBlob.arrayBuffer();
        zip.file(`Triptych_Panel_${col + 1}_${panelNames[col]}_(${panelW}x${panelH}mm).3mf`, ab);
    }

    zip.file('Wall_Mounting_Drill_Template_1to1.svg', generateWallDrillTemplateSVG({ isTriptych: true }));

    let guide = `============================================================\n`;
    guide += `STUDIOS-PRO 3-PANEL GALLERY WALL TRIPTYCH GUIDE\n`;
    guide += `============================================================\n`;
    guide += `Format                 : 3 Separate Multi-Color .3MF Panels (Bambu/Orca/Prusa/Cura)\n`;
    guide += `Individual Panel Size  : ${panelW} mm x ${panelH} mm x ${effMaxZ} mm\n`;
    guide += `Recommended Wall Gap   : ${gapMm} mm between adjacent panels\n`;
    guide += `Total Mounted Wall Span: ${totalWallW} mm wide x ${panelH} mm tall\n`;
    guide += `Outer Frame Style      : ${(config.frameStyle || 'none').toUpperCase()}\n`;
    guide += `1:1 Wall Drill SVG     : Included (Wall_Mounting_Drill_Template_1to1.svg)\n\n`;
    guide += `WALL HANGING LAYOUT (Left -> Right):\n`;
    guide += `  [ Panel 1: Left ] <-- ${gapMm}mm gap --> [ Panel 2: Center ] <-- ${gapMm}mm gap --> [ Panel 3: Right ]\n\n`;
    guide += generateSlicerScriptText();
    zip.file('README_Triptych_Hanging_Guide.txt', guide);

    return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

function downloadFileDirect(blob, filename) {
    const a = document.createElement('a');
    a.dataset.bypassed = 'true';
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(a.href);
    }, 1500);
}

// ==========================================
// 🌐 VIRAL SHARE & WATERMARKED SNAPSHOT
// ==========================================
function openShareModal() {
    closeAllModals();
    if (typeof flushPending3DMeshIfDirty === 'function') flushPending3DMeshIfDirty();
    if (!renderer || !scene || !camera) return;

    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    const imgEl = document.getElementById('share-snapshot-img');
    if (imgEl) imgEl.src = dataUrl;

    // Emoji-safe truncation via Array.from() + encode colorMode, frameStyle, mounting, tdBlend, dither, firstLayer!
    const palParam = filaments
        .map(f => `${(f.color || '#ffffff').slice(0, 7)}:${Number(f.startPct || 0).toFixed(2)}:${Number(f.td || 3.0).toFixed(1)}:${encodeURIComponent(Array.from(f.name || 'Spool').slice(0, 24).join(''))}`)
        .join(',');
    const shareQuery = new URLSearchParams({
        ref: 'filament-painting',
        lang: currentLang || 'en',
        w: String(config.width),
        h: String(config.height),
        z: String(config.maxRelief),
        lh: String(config.layerHeight),
        flh: String(config.firstLayerHeight || 0.20),
        base: String(config.baseThickness),
        topo: String(config.topography || 'flat'),
        shape: String(config.outlineShape || 'rect'),
        cm: String(config.colorMode || 'chromatic'),
        frame: String(config.frameStyle || 'none'),
        mnt: String(config.mounting || 'none'),
        td: String(config.tdOpticalBlend !== undefined ? config.tdOpticalBlend : 65),
        dith: String(config.opticalDithering || 0),
        pal: palParam
    });
    const shareUrl = `https://studios-pro.com/?${shareQuery.toString()}`;
    const urlInput = document.getElementById('share-input-url');
    if (urlInput) urlInput.value = shareUrl;

    const redditTitle = currentLang === 'fr'
        ? "Regardez ce tableau 3D de filaments généré dans mon navigateur avec Studios-Pro !"
        : "Check out this 3D Filament Painting made in my browser with Studios-Pro!";
    const rEl = document.getElementById('share-link-reddit');
    const wEl = document.getElementById('share-link-whatsapp');
    const tEl = document.getElementById('share-link-twitter');
    if (rEl) rEl.href = `https://www.reddit.com/submit?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(redditTitle)}`;
    if (wEl) wEl.href = `https://api.whatsapp.com/send?text=${encodeURIComponent(redditTitle + ' ' + shareUrl)}`;
    if (tEl) tEl.href = `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(redditTitle)}`;

    const modal = document.getElementById('share-modal');
    if (modal) modal.style.display = 'flex';
}

function downloadShareSnapshot() {
    if (typeof flushPending3DMeshIfDirty === 'function') flushPending3DMeshIfDirty();
    if (!renderer || !scene || !camera) return;
    try {
        renderer.render(scene, camera);
        const tempCanvas = document.createElement('canvas');
        const srcCanvas = renderer.domElement;
        tempCanvas.width = srcCanvas.width;
        tempCanvas.height = srcCanvas.height;
        const ctx = tempCanvas.getContext('2d');
        ctx.drawImage(srcCanvas, 0, 0);

        const barHeight = Math.max(40, Math.round(tempCanvas.height * 0.07));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fillRect(0, tempCanvas.height - barHeight, tempCanvas.width, barHeight);

        const maxHalfW = Math.max(80, Math.floor(tempCanvas.width * 0.44));
        ctx.fillStyle = '#38bdf8';
        ctx.font = `bold ${Math.round(barHeight * 0.40)}px sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('Studios-Pro.com', 18, tempCanvas.height - barHeight / 2, maxHalfW);

        ctx.fillStyle = '#f8fafc';
        ctx.font = `${Math.round(barHeight * 0.34)}px sans-serif`;
        ctx.textAlign = 'right';
        ctx.fillText(currentLang === 'fr' ? 'Peinture Filament 3D' : '3D Filament Painting Studio', tempCanvas.width - 18, tempCanvas.height - barHeight / 2, maxHalfW);

        tempCanvas.toBlob(blob => {
            tempCanvas.width = 0; tempCanvas.height = 0;
            if (blob) {
                downloadFileDirect(blob, 'StudiosPro_Filament_Painting_Design.png');
                showToast(translations[currentLang].toastSnapshotSaved);
            }
        }, 'image/png');
    } catch (e) {
        console.error(e);
    }
}

// ==========================================
// 🎴 FEATURE 7: 4K PRINT RECIPE CARD & STUDIO MOCKUP GENERATOR (PNG)
// ==========================================
function drawRoundedRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
}

function renderRecipeCardToBlob() {
    return new Promise((resolve) => {
        if (!renderer || !scene || !camera) { resolve(null); return; }
        try {
            if (typeof flushPending3DMeshIfDirty === 'function') flushPending3DMeshIfDirty();
            // Capture clean studio render (without print bed or cross-section lines!)
            const hero3d = captureTransparent3DArtworkCanvas(1600, { resetStudioCamera: false });
            const W = 2560;
            const H = 1440;
            const scaleF = W / 1920; // Crisp 2560x1440 QHD/4K layout with exact proportional typography!
            const cardCanvas = document.createElement('canvas');
            cardCanvas.width = W;
            cardCanvas.height = H;
            const ctx = cardCanvas.getContext('2d');
            ctx.scale(scaleF, scaleF);

            const LW = 1920, LH = 1080;
            const isFr = currentLang === 'fr';
            const effBaseZ = (typeof getEffectiveRearBaseZ === 'function' ? getEffectiveRearBaseZ() : config.baseThickness);
            const effMaxZ = (typeof getEffectiveMaxReliefZ === 'function' ? getEffectiveMaxReliefZ() : config.maxRelief);
            const isFlat = (!config.topography || config.topography === 'flat');

            // 1. Studio Dark Slate Gradient Background
            const bgGrad = ctx.createLinearGradient(0, 0, LW, LH);
            bgGrad.addColorStop(0, '#070b14');
            bgGrad.addColorStop(0.5, '#0f172a');
            bgGrad.addColorStop(1, '#090d16');
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, LW, LH);

            ctx.strokeStyle = 'rgba(56, 189, 248, 0.04)';
            ctx.lineWidth = 1;
            for (let gx = 0; gx < LW; gx += 48) {
                ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, LH); ctx.stroke();
            }
            for (let gy = 0; gy < LH; gy += 48) {
                ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(LW, gy); ctx.stroke();
            }

            // 2. Left Showcase Frame
            const leftX = 48, leftY = 48, leftW = 980, leftH = 984;
            drawRoundedRectPath(ctx, leftX, leftY, leftW, leftH, 24);
            const showcaseGrad = ctx.createRadialGradient(leftX + leftW * 0.5, leftY + leftH * 0.46, 60, leftX + leftW * 0.5, leftY + leftH * 0.5, leftW * 0.7);
            showcaseGrad.addColorStop(0, '#1e293b');
            showcaseGrad.addColorStop(1, '#090d16');
            ctx.fillStyle = showcaseGrad;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
            ctx.stroke();

            // Draw clean 3D studio render WITH outer drop shadow BEFORE clip (shadow visible!)
            const renderSrc = hero3d || renderer.domElement;
            if (renderSrc && renderSrc.width > 0 && renderSrc.height > 0) {
                const pad = 44;
                const availW = leftW - pad * 2;
                const availH = leftH - pad * 2 - 40;
                const scale = Math.min(availW / renderSrc.width, availH / renderSrc.height);
                const drawW = renderSrc.width * scale;
                const drawH = renderSrc.height * scale;
                const dx = leftX + (leftW - drawW) / 2;
                const dy = leftY + 34 + (availH - drawH) / 2;

                ctx.save();
                ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
                ctx.shadowBlur = 36;
                ctx.shadowOffsetY = 18;
                ctx.drawImage(renderSrc, dx, dy, drawW, drawH);
                ctx.restore();
            }

            // Top-left Studio Badge
            drawRoundedRectPath(ctx, leftX + 24, leftY + 22, 375, 40, 10);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 14px Inter, sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(isFr ? '🎨 APERÇU STUDIO 3D • OPTICAL FORGE v5' : '🎨 3D STUDIO RENDER • OPTICAL FORGE v5', leftX + 38, leftY + 42, 348);

            // Picture-in-Picture (PiP) 2D Map
            if (processedCanvas && processedCanvas.width > 0 && processedCanvas.height > 0) {
                const pipMax = 195;
                const pAspect = processedCanvas.height / processedCanvas.width;
                const pipW = pAspect > 1 ? Math.round(pipMax / pAspect) : pipMax;
                const pipH = pAspect > 1 ? pipMax : Math.round(pipMax * pAspect);
                const pipX = leftX + 26;
                const pipY = leftY + leftH - pipH - 32;

                ctx.save();
                drawRoundedRectPath(ctx, pipX - 6, pipY - 28, pipW + 12, pipH + 34, 12);
                ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
                ctx.lineWidth = 1.8;
                ctx.stroke();

                ctx.fillStyle = '#e2e8f0';
                ctx.font = 'bold 11px Inter, sans-serif';
                ctx.fillText(isFr ? 'CARTE 2D SOURCE' : '2D SOURCE MAP', pipX + 4, pipY - 12, pipW);
                ctx.drawImage(processedCanvas, pipX, pipY, pipW, pipH);
                ctx.restore();
            }

            // Bottom-Right Feature Pills
            const modeLabel = config.colorMode === 'chromatic'
                ? (isFr ? 'Chromatique' : 'Chromatic')
                : (config.colorMode === 'cmyw'
                    ? 'CMYW 4-Slab'
                    : (config.colorMode === 'luminance'
                        ? (isFr ? 'Lithophanie' : 'Lithophane')
                        : (isFr ? 'Stratifié K-M' : 'Stratified K-M')));
            const activeTags = [
                modeLabel,
                `${(config.topography || 'flat').toUpperCase()}`,
                config.sculpturalDome > 0 ? `2.5D ${config.sculpturalDome}%` : null,
                config.nfcPocket ? 'NFC 25mm' : null,
                activeSoundwave ? '3D Wave' : null
            ].filter(Boolean);

            let tagX = leftX + leftW - 24;
            const tagY = leftY + leftH - 36;
            ctx.font = 'bold 13px Inter, sans-serif';
            for (let i = activeTags.length - 1; i >= 0; i--) {
                const tText = activeTags[i];
                const tw = ctx.measureText(tText).width + 24;
                tagX -= tw;
                drawRoundedRectPath(ctx, tagX, tagY - 16, tw, 32, 8);
                ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
                ctx.lineWidth = 1.2;
                ctx.stroke();
                ctx.fillStyle = '#38bdf8';
                ctx.textAlign = 'center';
                ctx.fillText(tText, tagX + tw / 2, tagY, tw - 8);
                tagX -= 10;
            }

            // 3. Right Technical Recipe Sheet Panel
            const rightX = 1056, rightY = 48, rightW = 816, rightH = 984;
            drawRoundedRectPath(ctx, rightX, rightY, rightW, rightH, 24);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.textAlign = 'left';
            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 14px Inter, sans-serif';
            ctx.fillText(isFr ? 'STUDIOS-PRO.COM • FICHE RECETTE D\'IMPRESSION 3D MULTI-COULEURS' : 'STUDIOS-PRO.COM • 3D FILAMENT PAINTING RECIPE CARD', rightX + 34, rightY + 40, rightW - 68);

            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 26px Inter, sans-serif';
            ctx.fillText(isFr ? 'Paramètres Slicer & Couches AMS / M600' : 'Slicer Recipe & AMS / M600 Filament Stack', rightX + 34, rightY + 74, rightW - 68);

            const metrics = computePrintMetrics();
            const firstH = (config.firstLayerHeight || 0.20).toFixed(2);
            const curSym = (typeof getCurrencySymbol === 'function') ? getCurrencySymbol() : '$';
            const kpis = [
                {
                    label: isFr ? 'DIMENSIONS PLAQUE' : 'PLAQUE DIMENSIONS',
                    val: `${config.width} × ${config.height} mm`,
                    sub: `Z Max: ${effMaxZ.toFixed(2)}mm (Base ${effBaseZ.toFixed(2)}mm)`
                },
                {
                    label: isFr ? 'HAUTEUR DE COUCHE' : 'LAYER HEIGHT',
                    val: `${config.layerHeight.toFixed(2)} mm`,
                    sub: isFr ? `1ère: ${firstH}mm • ${metrics.totalLayers} couches` : `1st: ${firstH}mm • ${metrics.totalLayers} layers`
                },
                {
                    label: isFr ? 'POIDS & BOBINE EST.' : 'EST. WEIGHT & SPOOL',
                    val: `~${metrics.weightG}g (${metrics.totalMeters}m)`,
                    sub: `${isFr ? 'Coût' : 'Cost'}: ${curSym}${(metrics.costDisplay !== undefined ? metrics.costDisplay : metrics.costUsd).toFixed(2)}`
                },
                {
                    label: isFr ? 'TEMPS D\'IMPRESSION' : 'EST. PRINT TIME',
                    val: metrics.timeStr,
                    sub: `${filaments.length} ${isFr ? 'Bobines' : 'Spools'}${metrics.flushGrams ? ` • +${metrics.flushGrams}g ${isFr ? 'purge' : 'flush'}` : ''}`
                }
            ];

            const kpiW = 180, kpiH = 88, kpiGap = 10;
            kpis.forEach((k, idx) => {
                const kx = rightX + 34 + idx * (kpiW + kpiGap);
                const ky = rightY + 104;
                drawRoundedRectPath(ctx, kx, ky, kpiW, kpiH, 12);
                ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
                ctx.lineWidth = 1.2;
                ctx.stroke();

                ctx.fillStyle = '#94a3b8';
                ctx.font = 'bold 10px Inter, sans-serif';
                ctx.fillText(k.label, kx + 12, ky + 20, kpiW - 20);

                ctx.fillStyle = '#f8fafc';
                ctx.font = 'bold 18px Inter, sans-serif';
                ctx.fillText(k.val, kx + 12, ky + 48, kpiW - 20);

                ctx.fillStyle = '#38bdf8';
                ctx.font = '11px Inter, sans-serif';
                ctx.fillText(k.sub, kx + 12, ky + 72, kpiW - 20);
            });

            // Visual Layer Equalizer Bar
            const eqX = rightX + 34, eqY = rightY + 210, eqW = rightW - 68, eqH = 24;
            drawRoundedRectPath(ctx, eqX, eqY, eqW, eqH, 8);
            ctx.save();
            ctx.clip();
            filaments.forEach((fil, idx) => {
                const startPct = fil.startPct;
                const endPct = (idx < filaments.length - 1) ? filaments[idx + 1].startPct : 1.0;
                const segX = eqX + startPct * eqW;
                const segW = Math.max(4, (endPct - startPct) * eqW);
                ctx.fillStyle = fil.color;
                ctx.fillRect(segX, eqY, segW + 1, eqH);
            });
            ctx.restore();
            drawRoundedRectPath(ctx, eqX, eqY, eqW, eqH, 8);
            ctx.strokeStyle = 'rgba(255,255,255,0.28)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Filament Stack Table (auto-scales cleanly up to 16 spools!)
            const tableTop = rightY + 252;
            ctx.fillStyle = '#94a3b8';
            ctx.font = 'bold 12px Inter, sans-serif';
            ctx.fillText('SLOT', rightX + 42, tableTop);
            ctx.fillText(isFr ? 'FILAMENT & HEX' : 'FILAMENT & HEX', rightX + 120, tableTop);
            ctx.fillText('TD (mm)', rightX + 430, tableTop);
            ctx.fillText(isFr ? 'COUCHE DÉBUT' : 'START LAYER', rightX + 530, tableTop);
            ctx.fillText(isFr ? 'HAUTEUR Z' : 'Z HEIGHT', rightX + 685, tableTop);

            const rowH = Math.min(60, Math.max(28, Math.floor(495 / Math.max(1, filaments.length))));
            const compactRows = filaments.length > 8;
            filaments.forEach((fil, idx) => {
                const ry = tableTop + 16 + idx * rowH;
                drawRoundedRectPath(ctx, rightX + 34, ry, rightW - 68, rowH - 5, 8);
                ctx.fillStyle = idx % 2 === 0 ? 'rgba(30, 41, 59, 0.65)' : 'rgba(15, 23, 42, 0.65)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
                ctx.lineWidth = 1;
                ctx.stroke();

                const stSlot = (metrics.perSlot && metrics.perSlot[idx]) || {};
                const slotMeta = getSlotStartZAndLayer(idx);
                const startZVal = stSlot.startZ !== undefined ? stSlot.startZ : slotMeta.startZ;
                const startLayer = stSlot.startLayer || slotMeta.startLayer;
                const slotMass = stSlot.grams !== undefined ? ` • ~${stSlot.grams}g` : '';
                const midY = ry + (rowH - 5) / 2;

                ctx.fillStyle = '#38bdf8';
                ctx.font = `bold ${compactRows ? 12 : 14}px Inter, sans-serif`;
                ctx.fillText(`#${idx + 1}`, rightX + 44, midY);

                const swSz = compactRows ? 18 : 24;
                drawRoundedRectPath(ctx, rightX + 86, midY - swSz / 2, swSz, swSz, 5);
                ctx.fillStyle = fil.color;
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.2;
                ctx.stroke();

                ctx.fillStyle = '#f8fafc';
                ctx.font = `bold ${compactRows ? 12 : 14}px Inter, sans-serif`;
                if (compactRows) {
                    ctx.fillText(`${fil.name} (${fil.color.toUpperCase()}${slotMass})`, rightX + 116, midY, 304);
                } else {
                    ctx.fillText(`${fil.name}`, rightX + 122, midY - 6, 296);
                    ctx.fillStyle = '#94a3b8';
                    ctx.font = '11px monospace';
                    ctx.fillText(`${fil.color.toUpperCase()}${slotMass}`, rightX + 122, midY + 11, 296);
                }

                ctx.fillStyle = '#e2e8f0';
                ctx.font = `bold ${compactRows ? 12 : 13}px Inter, sans-serif`;
                ctx.fillText(`${(fil.td || 3.0).toFixed(1)} mm`, rightX + 430, midY, 85);

                ctx.fillStyle = '#a855f7';
                ctx.font = `bold ${compactRows ? 12 : 13}px Inter, sans-serif`;
                const layerText = (!isFlat || config.colorMode === 'chromatic' || config.colorMode === 'cmyw')
                    ? `AMS/MMU #${idx + 1}`
                    : (idx === 0 ? (isFr ? 'Couche #1' : 'Layer #1') : `${isFr ? 'Couche' : 'Layer'} #${startLayer}`);
                ctx.fillText(layerText, rightX + 530, midY, 145);

                ctx.fillStyle = '#10b981';
                ctx.font = `bold ${compactRows ? 12 : 13}px Inter, sans-serif`;
                ctx.fillText((!isFlat || config.colorMode === 'chromatic' || config.colorMode === 'cmyw') ? 'Multi-Body' : `${startZVal.toFixed(2)} mm`, rightX + 685, midY, 85);
            });

            // Footer Box + Scannable QR
            const footY = rightY + rightH - 188;
            const footW = rightW - 68;
            const footH = 156;
            drawRoundedRectPath(ctx, rightX + 34, footY, footW, footH, 14);
            ctx.fillStyle = 'rgba(8, 14, 28, 0.9)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            const maxNoteW = footW - 168;
            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 13px Inter, sans-serif';
            ctx.fillText(isFr ? '📌 INSTRUCTIONS BAMBU / ORCA / PRUSA / CURA' : '📌 UNIVERSAL SLICER CHECKLIST (BAMBU / ORCA / PRUSA / CURA)', rightX + 52, footY + 28, maxNoteW);

            ctx.fillStyle = '#cbd5e1';
            ctx.font = '13px Inter, sans-serif';
            const amsPlan = (typeof computeFourSlotAmsPlan === 'function') ? computeFourSlotAmsPlan(metrics.perSlot || []) : { active: false, swaps: [] };
            const amsSummary = (amsPlan.active && amsPlan.swaps.length > 0)
                ? amsPlan.swaps.map(s => `A${s.amsBay}→#${s.toSlot}(L${s.windowStartLayer})`).join(', ')
                : null;
            const line3 = !isFlat
                ? (isFr ? '3. Lampe courbée : Imprimez debout (axe vertical) avec bordure 6mm.' : '3. Curved Lamp: Print upright on Z-axis with 6mm outer brim.')
                : (config.colorMode === 'cmyw'
                    ? (isFr ? '3. CMYW 4-Corps : Assignez C/M/Y/W aux extrudeurs 1..4 dans le .3MF.' : '3. 4-Slab CMYW: Assign C/M/Y/W to Extruders 1..4 in .3MF.')
                    : (isFr ? '3. Mono-buse : Pauses M600/M0 pré-injectées aux couches Z exactes.' : '3. Single-Extruder: Exact Z M600/M0 pauses pre-injected in .3MF.'));
            const line4 = amsSummary
                ? (isFr ? `4. 4-Baies AMS (${filaments.length}c) : Auto-Pause M400 U1 (${amsSummary})` : `4. 4-Bay AMS (${filaments.length}c): Auto M400 U1 Pause (${amsSummary})`)
                : (isFr ? '4. Bambu / Orca / Prusa : Ouvrez le .3MF (couleurs & swaps prêts).' : '4. Bambu / Orca / Prusa: Open .3MF (slots & layer swaps auto-loaded).');

            const notes = isFr ? [
                '1. Remplissage : 100% Rectiligne obligatoire pour la transmission TD.',
                `2. Couche : ${config.layerHeight.toFixed(2)} mm | 1ère couche : ${firstH} mm | Parois : 1.`,
                line3,
                line4
            ] : [
                '1. Infill Density: 100% Rectilinear (Mandatory for optical TD physics).',
                `2. Layer Height: ${config.layerHeight.toFixed(2)} mm | First Layer: ${firstH} mm | Walls: 1.`,
                line3,
                line4
            ];
            notes.forEach((line, lIdx) => {
                ctx.fillText(line, rightX + 52, footY + 56 + lIdx * 24, maxNoteW);
            });

            // Scannable mini QR badge
            const qrMatrix = (activeQRStamp && activeQRStamp.matrix)
                ? activeQRStamp.matrix
                : (typeof generateRealQRCodeMatrix === 'function' ? generateRealQRCodeMatrix('https://studios-pro.com') : null);
            if (qrMatrix && qrMatrix.length > 0) {
                const N = qrMatrix.length;
                const qBoxSize = 124;
                const qx = rightX + 34 + footW - qBoxSize - 16;
                const qy = footY + 16;
                drawRoundedRectPath(ctx, qx, qy, qBoxSize, qBoxSize, 8);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                const quiet = 3;
                const modPx = qBoxSize / (N + quiet * 2);
                ctx.fillStyle = '#000000';
                for (let r = 0; r < N; r++) {
                    for (let c = 0; c < N; c++) {
                        if (qrMatrix[r][c]) {
                            ctx.fillRect(qx + (c + quiet) * modPx, qy + (r + quiet) * modPx, Math.ceil(modPx), Math.ceil(modPx));
                        }
                    }
                }
            }

            if (hero3d && hero3d !== renderer.domElement) { hero3d.width = 0; hero3d.height = 0; }
            cardCanvas.toBlob(blob => {
                cardCanvas.width = 0; cardCanvas.height = 0;
                resolve(blob || null);
            }, 'image/png');
        } catch (err) {
            console.error('Recipe card generation error:', err);
            resolve(null);
        }
    });
}

async function downloadRecipeCardPNG() {
    showToast(currentLang === 'fr' ? '🎨 Rendu Fiche Recette 4K...' : '🎨 Rendering 4K Print Recipe Card...');
    await new Promise(r => setTimeout(r, 25));
    const blob = await renderRecipeCardToBlob();
    if (!blob) return false;
    downloadFileDirect(blob, `StudiosPro_Recipe_Card_4K_${Date.now()}.png`);
    showToast(translations[currentLang].toastRecipeSaved);
    return true;
}

// ==========================================
// 🖼️ ULTRA-HD 4K MODEL-ONLY PNG EXPORT (PURE ARTWORK OR CLEAN 3D RENDER)
// ==========================================
async function downloadModelOnlyPNG(mode = 'auto') {
    try {
        if (typeof flushPending3DMeshIfDirty === 'function') flushPending3DMeshIfDirty();
        const targetMode = (mode === 'auto') ? (centerViewMode === '2d' ? '2d' : '3d') : mode;

        if (targetMode === '2d' || !renderer || !scene || !camera) {
            if (!colorDataBuffer || !processedCanvas.width || !processedCanvas.height) return false;
            const srcW = processedCanvas.width;
            const srcH = processedCanvas.height;

            const rawCanvas = document.createElement('canvas');
            rawCanvas.width = srcW;
            rawCanvas.height = srcH;
            const rCtx = rawCanvas.getContext('2d');
            const imgData = rCtx.createImageData(srcW, srcH);
            const data = imgData.data;

            const parsedFilaments = filaments.map(f => ({
                rgb: hexToRgb(f.color),
                startPct: f.startPct,
                td: f.td || 3.0
            }));
            const sortedFilaments = (typeof prepareSortedFilamentsForTD === 'function')
                ? prepareSortedFilamentsForTD(filaments)
                : parsedFilaments.slice().sort((a, b) => a.startPct - b.startPct);

            const snapFactor = ((config.boundarySharpness !== undefined ? config.boundarySharpness : config.colorSnap) ?? 78) / 100.0;
            const ditherPct = config.opticalDithering || 0;
            const tdBlendStrength = (config.tdOpticalBlend !== undefined ? config.tdOpticalBlend : 65) / 100.0;
            const baseZ = typeof getEffectiveRearBaseZ === 'function' ? getEffectiveRearBaseZ() : config.baseThickness;
            const maxReliefZ = typeof getEffectiveMaxReliefZ === 'function' ? getEffectiveMaxReliefZ() : config.maxRelief;
            const reliefSpan = Math.max(0.08, maxReliefZ - baseZ);
            const hasHeightOffset = (typeof customZDeltaBuffer !== 'undefined' && customZDeltaBuffer && customZDeltaBuffer.length === srcW * srcH);
            const useColorMatchLUT = (config.colorMode === 'stratified' && config.colorMatchStratified && typeof OpticalCore !== 'undefined');
            const opticalLUT = useColorMatchLUT
                ? OpticalCore.buildOpticalStackLUT(baseZ, maxReliefZ, sortedFilaments, tdBlendStrength, config.opticalModel || 'kubelka_munk', {
                    firstLayerHeight: config.firstLayerHeight || 0.20,
                    layerHeight: config.layerHeight || 0.08,
                    quantizePlanes: true
                }, 192)
                : null;

            const cachedBgRgb = computeBorderBackgroundRGB(colorDataBuffer, srcW, srcH);
            const baseRgbCache = (parsedFilaments[0] && parsedFilaments[0].rgb) ? parsedFilaments[0].rgb : [20, 20, 24];

            for (let pIdx = 0; pIdx < srcW * srcH; pIdx++) {
                const i = pIdx * 4;
                const colIdx = pIdx % srcW;
                const rowIdx = (pIdx / srcW) | 0;

                if (isPixelCutoutVoid(colIdx, rowIdx, srcW, srcH, cachedBgRgb, baseRgbCache)) {
                    data[i] = 0; data[i + 1] = 0; data[i + 2] = 0; data[i + 3] = 0;
                    continue;
                }

                const r = colorDataBuffer[i];
                const g = colorDataBuffer[i + 1];
                const b = colorDataBuffer[i + 2];

                const userSlot = (filamentSlotBuffer && filamentSlotBuffer.length === srcW * srcH)
                    ? filamentSlotBuffer[pIdx]
                    : 255;

                if (userSlot !== 255 && parsedFilaments[userSlot]) {
                    const filRgb = parsedFilaments[userSlot].rgb;
                    data[i] = filRgb[0]; data[i + 1] = filRgb[1]; data[i + 2] = filRgb[2]; data[i + 3] = 255;
                } else {
                    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255.0;
                    const zDelta = hasHeightOffset ? customZDeltaBuffer[pIdx] : 0;
                    if (config.colorMode === 'luminance') {
                        const v = Math.round(lum * 255);
                        data[i] = v; data[i + 1] = v; data[i + 2] = v; data[i + 3] = 255;
                    } else if (config.colorMode === 'cmyw' && typeof computeCMYWBacklitColor === 'function') {
                        const kelvinHex = config.lightboxKelvin === 2700 ? 0xffd2a1 : (config.lightboxKelvin === 6500 ? 0xf0f8ff : 0xfff4e0);
                        const [cR, cG, cB] = computeCMYWBacklitColor(r, g, b, Math.max(0.2, (1.0 - lum) * reliefSpan), maxReliefZ, kelvinHex);
                        data[i] = cR; data[i + 1] = cG; data[i + 2] = cB; data[i + 3] = 255;
                    } else if (config.colorMode === 'stratified') {
                        let dLum = lum;
                        if (ditherPct > 0 && typeof BAYER_8X8 !== 'undefined') {
                            const bayer = ((BAYER_8X8[((rowIdx & 7) << 3) | (colIdx & 7)] / 64.0) - 0.5) * (ditherPct / 100.0) * 0.14;
                            dLum = Math.max(0, Math.min(1, lum + bayer));
                        }
                        if (opticalLUT && OpticalCore.solveColorMatchEntryForPixel) {
                            const match = OpticalCore.solveColorMatchEntryForPixel(r, g, b, dLum, opticalLUT, 0.14);
                            data[i] = match.rgb[0]; data[i + 1] = match.rgb[1]; data[i + 2] = match.rgb[2]; data[i + 3] = 255;
                        } else {
                            const zVal = Math.max(baseZ, Math.min(maxReliefZ, baseZ + dLum * reliefSpan + zDelta));
                            const [tdR, tdG, tdB] = computeBeerLambertTDColor(
                                dLum, zVal, baseZ, maxReliefZ, sortedFilaments, tdBlendStrength, true
                            );
                            data[i] = tdR; data[i + 1] = tdG; data[i + 2] = tdB; data[i + 3] = 255;
                        }
                    } else {
                        const bestFilIdx = findClosestFilamentWithDither(r, g, b, colIdx, rowIdx, parsedFilaments, ditherPct);
                        const filRgb = parsedFilaments[bestFilIdx].rgb;
                        let outR = Math.round(r * (1 - snapFactor) + filRgb[0] * snapFactor);
                        let outG = Math.round(g * (1 - snapFactor) + filRgb[1] * snapFactor);
                        let outB = Math.round(b * (1 - snapFactor) + filRgb[2] * snapFactor);
                        if (tdBlendStrength > 0.02 && bestFilIdx > 0) {
                            const dz = Math.max(0.06, lum * reliefSpan);
                            const tdMm = Math.max(0.4, parsedFilaments[bestFilIdx].td || 3.0);
                            const transmission = Math.exp(-4.605 * (dz / tdMm));
                            const baseInfluence = Math.min(0.40, transmission * tdBlendStrength * 0.45);
                            const baseRgb = parsedFilaments[0].rgb;
                            outR = Math.round(outR * (1 - baseInfluence) + baseRgb[0] * baseInfluence);
                            outG = Math.round(outG * (1 - baseInfluence) + baseRgb[1] * baseInfluence);
                            outB = Math.round(outB * (1 - baseInfluence) + baseRgb[2] * baseInfluence);
                        }
                        data[i] = Math.max(0, Math.min(255, outR));
                        data[i + 1] = Math.max(0, Math.min(255, outG));
                        data[i + 2] = Math.max(0, Math.min(255, outB));
                        data[i + 3] = 255;
                    }
                }
            }
            rCtx.putImageData(imgData, 0, 0);

            let minX = srcW, minY = srcH, maxX = 0, maxY = 0, foundSolid = false;
            for (let y = 0; y < srcH; y++) {
                for (let x = 0; x < srcW; x++) {
                    if (data[(y * srcW + x) * 4 + 3] > 10) {
                        if (x < minX) minX = x; if (x > maxX) maxX = x;
                        if (y < minY) minY = y; if (y > maxY) maxY = y;
                        foundSolid = true;
                    }
                }
            }
            const padPx = foundSolid ? 6 : 0;
            const cx0 = foundSolid ? Math.max(0, minX - padPx) : 0;
            const cy0 = foundSolid ? Math.max(0, minY - padPx) : 0;
            const cw = foundSolid ? Math.min(srcW - cx0, (maxX - minX + 1) + padPx * 2) : srcW;
            const ch = foundSolid ? Math.min(srcH - cy0, (maxY - minY + 1) + padPx * 2) : srcH;

            const ultraMax = 2400;
            const aspect = cw / Math.max(1, ch);
            const outW = aspect >= 1 ? ultraMax : Math.round(ultraMax * aspect);
            const outH = aspect >= 1 ? Math.round(ultraMax / aspect) : ultraMax;

            const ultraCanvas = document.createElement('canvas');
            ultraCanvas.width = outW;
            ultraCanvas.height = outH;
            const uCtx = ultraCanvas.getContext('2d');
            // Smooth bilinear upscaling for organic photos (avoid jagged 7x7 stairsteps!), crisp for CAD Draw mode
            uCtx.imageSmoothingEnabled = (studioMode === 'photo');
            if (uCtx.imageSmoothingEnabled) uCtx.imageSmoothingQuality = 'high';
            uCtx.drawImage(rawCanvas, cx0, cy0, cw, ch, 0, 0, outW, outH);
            rawCanvas.width = 0; rawCanvas.height = 0;

            return await new Promise((resolve) => {
                ultraCanvas.toBlob(blob => {
                    ultraCanvas.width = 0; ultraCanvas.height = 0;
                    if (blob) {
                        downloadFileDirect(blob, `StudiosPro_Artwork_Ultra4K_${Date.now()}.png`);
                        showToast(translations[currentLang].toastModelOnlyPNGSaved);
                        resolve(true);
                    } else {
                        resolve(false);
                    }
                }, 'image/png');
            });
        } else {
            // Pure 3D Sculpted Model Render at Ultra-HD 4K Transparent Resolution (clean studio framing, zero bed/HUD clutter!)
            const finalCanvas = captureTransparent3DArtworkCanvas(2400, { resetStudioCamera: true });
            if (!finalCanvas) return false;
            return await new Promise((resolve) => {
                finalCanvas.toBlob(blob => {
                    finalCanvas.width = 0; finalCanvas.height = 0;
                    if (blob) {
                        downloadFileDirect(blob, `StudiosPro_3DModel_Ultra4K_${Date.now()}.png`);
                        showToast(translations[currentLang].toastModelOnlyPNGSaved);
                        resolve(true);
                    } else {
                        resolve(false);
                    }
                }, 'image/png');
            });
        }
    } catch (err) {
        console.error('Model-only PNG export error:', err);
        return false;
    }
}

function copyShareLink() {
    const input = document.getElementById('share-input-url');
    if (!input) return;
    const onCopied = () => {
        const btn = document.getElementById('txt-copy-share-link');
        if (btn) {
            btn.innerText = currentLang === 'fr' ? '✓ Copié !' : '✓ Copied!';
            setTimeout(() => btn.innerText = translations[currentLang].btnCopyLink, 2000);
        }
        showToast(translations[currentLang].toastCopied);
    };
    const fallbackCopy = () => {
        try {
            input.focus();
            input.select();
            input.setSelectionRange(0, input.value.length);
            document.execCommand('copy');
            onCopied();
        } catch (_) {}
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(input.value).then(onCopied).catch(fallbackCopy);
    } else {
        fallbackCopy();
    }
}

function openSlicerModal() {
    closeAllModals();
    updateSlicerTable();
    document.getElementById('slicer-modal').style.display = 'flex';
}

function showToast(text) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    const txtEl = document.getElementById('toast-text');
    if (txtEl) txtEl.innerText = text;
    toast.classList.add('show');
    if (_toastHideTimer) clearTimeout(_toastHideTimer);
    _toastHideTimer = setTimeout(() => {
        toast.classList.remove('show');
        _toastHideTimer = null;
    }, 3400);
}

// ==========================================
// 📏 TD CALIBRATION STEP-WEDGE v2 STL GENERATOR (20-STEP LOGARITHMIC 0.08..5.00mm + EMBOSSED ORIENTATION TAB!)
// ==========================================
// 20 integer multiples of 0.08mm for sub-0.5mm black/opaque precision AND high-TD white/silk accuracy!
const CALIBRATION_WEDGE_V2_STEPS_MM = [
    0.08, 0.16, 0.24, 0.32, 0.40, 0.48, 0.64, 0.80, 0.96, 1.12,
    1.28, 1.52, 1.76, 2.00, 2.40, 2.80, 3.20, 3.76, 4.40, 5.04
];

function generateCalibrationWedgeSTL(options = {}) {
    const customHeights = Array.isArray(options.heightsMm) && options.heightsMm.length >= 5
        ? options.heightsMm
        : (options.legacyLinear
            ? Array.from({ length: Math.max(5, Math.min(20, options.steps || 15)) }, (_, k) => Number(((k + 1) * (options.stepMm || 0.20)).toFixed(4)))
            : CALIBRATION_WEDGE_V2_STEPS_MM);
    const steps = customHeights.length;
    const stepW = options.stepWidthMm || 8.0; // 20 x 8mm = 160mm (fits Bambu A1 Mini 180mm bed cleanly!)
    const barDepthY = options.barDepthMm || 28.0;
    const totalW = steps * stepW;
    const xStart = -totalW * 0.5;
    const y0 = -barDepthY * 0.5;
    const y1 = barDepthY * 0.5;

    const tris = [];
    const pushRawTri = (a, b, c) => tris.push([a, b, c]);
    const pushQuad = (a, b, c, d) => {
        tris.push([a, b, c]);
        tris.push([a, c, d]);
    };

    const hAt = (k) => Number(customHeights[k].toFixed(4));

    for (let k = 0; k < steps; k++) {
        const x0 = xStart + k * stepW;
        const x1 = x0 + stepW;
        const hk = hAt(k);
        const hPrev = k > 0 ? hAt(k - 1) : 0;

        pushQuad([x0, y0, hk], [x1, y0, hk], [x1, y1, hk], [x0, y1, hk]);
        pushQuad([x0, y1, 0], [x1, y1, 0], [x1, y0, 0], [x0, y0, 0]);

        if (k === 0) {
            pushQuad([x0, y1, 0], [x0, y0, 0], [x0, y0, hk], [x0, y1, hk]);
            pushQuad([x0, y0, 0], [x1, y0, 0], [x1, y0, hk], [x0, y0, hk]);
            pushQuad([x1, y1, 0], [x0, y1, 0], [x0, y1, hk], [x1, y1, hk]);
        } else {
            pushQuad([x0, y1, hPrev], [x0, y0, hPrev], [x0, y0, hk], [x0, y1, hk]);
            const fB0 = [x0, y0, 0], fM0 = [x0, y0, hPrev], fT0 = [x0, y0, hk];
            const fB1 = [x1, y0, 0], fT1 = [x1, y0, hk];
            pushRawTri(fB0, fB1, fM0);
            pushRawTri(fM0, fB1, fT0);
            pushRawTri(fT0, fB1, fT1);

            const bB0 = [x0, y1, 0], bM0 = [x0, y1, hPrev], bT0 = [x0, y1, hk];
            const bB1 = [x1, y1, 0], bT1 = [x1, y1, hk];
            pushRawTri(bB1, bB0, bM0);
            pushRawTri(bB1, bM0, bT0);
            pushRawTri(bB1, bT0, bT1);
        }

        if (k === steps - 1) {
            pushQuad([x1, y0, 0], [x1, y1, 0], [x1, y1, hk], [x1, y0, hk]);
        }
    }

    // Add unmistakable tactile THIN-END orientation triangle tab on left (-X) + milestone pips (+Y)
    // Overlap 0.40mm into the main wedge body so slicers fuse them into one rock-solid single part!
    if (typeof buildQuadPrismTris === 'function') {
        const thinTab = buildQuadPrismTris(
            [xStart - 5.0, -4.0], [xStart + 0.4, -7.0], [xStart + 0.4, 7.0], [xStart - 5.0, 4.0],
            0.0, Math.max(0.48, hAt(0))
        );
        for (let i = 0; i < thinTab.length; i++) tris.push(thinTab[i]);

        // Raised milestone pips along the back edge (+Y)
        const pipIndices = [4, 9, 13, 16, steps - 1].filter(idx => idx < steps);
        for (const pIdx of pipIndices) {
            const px = xStart + (pIdx + 0.5) * stepW;
            const pip = buildQuadPrismTris(
                [px - 1.2, y1 - 0.4], [px + 1.2, y1 - 0.4], [px + 1.2, y1 + 2.8], [px - 1.2, y1 + 2.8],
                0.0, Math.max(0.48, Math.min(2.0, hAt(pIdx)))
            );
            for (let i = 0; i < pip.length; i++) tris.push(pip[i]);
        }
    }

    const buf = packTriListToStlBuffer(tris, `Studios-Pro TD Wedge (${steps} steps ${hAt(0)}-${hAt(steps - 1)}mm)`);
    return new Blob([buf], { type: 'application/octet-stream' });
}

function downloadCalibrationWedgeSTL() {
    const mode = document.getElementById('select-cam-td-wedge-mode')?.value || 'v2_20';
    const isLegacy = (mode === 'legacy_15');
    const blob = generateCalibrationWedgeSTL(isLegacy ? { legacyLinear: true, steps: 15, stepMm: 0.20 } : {});
    const fname = isLegacy
        ? 'StudiosPro_TD_Calibration_Wedge_15Step_0.20-3.00mm.stl'
        : 'StudiosPro_TD_Calibration_Wedge_v2_20Step_0.08-5.04mm.stl';
    downloadFileDirect(blob, fname);
    showToast(translations[currentLang]?.toastTdWedgeExported || 'TD Calibration Wedge STL downloaded!');
}

// ==========================================
// 💾 PROJECT FILE SAVE / LOAD (.spfp JSON v3 — FULL BUFFER + UI STATE PARITY)
// ==========================================
function typedArrayToBase64(typedArr) {
    if (!typedArr) return null;
    const u8 = new Uint8Array(typedArr.buffer, typedArr.byteOffset, typedArr.byteLength);
    let bin = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < u8.length; i += CHUNK) {
        bin += String.fromCharCode.apply(null, u8.subarray(i, Math.min(u8.length, i + CHUNK)));
    }
    return btoa(bin);
}

function base64ToUint8Array(b64) {
    if (!b64) return null;
    const bin = atob(b64);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
}

function serializeProjectToSPFP() {
    let sourceDataUrl = null;
    try {
        if (sourceImage && typeof syncSourceCanvasFromImage === 'function') {
            syncSourceCanvasFromImage(sourceImage);
            sourceDataUrl = sourceCanvas.toDataURL('image/png');
        } else if (processedCanvas && processedCanvas.width > 0) {
            sourceDataUrl = processedCanvas.toDataURL('image/png');
        }
    } catch (_) {}

    const serializedQR = activeQRStamp
        ? {
            ...activeQRStamp,
            matrix: Array.isArray(activeQRStamp.matrix) ? activeQRStamp.matrix.map(row => Array.from(row)) : null
        }
        : null;

    let nightRevealDataUrl = null;
    try {
        if (typeof nightRevealImage !== 'undefined' && nightRevealImage && nightRevealImage.width > 0) {
            const nc = document.createElement('canvas');
            const nScale = Math.min(1, 1024 / Math.max(nightRevealImage.width, nightRevealImage.height));
            nc.width = Math.max(1, Math.round(nightRevealImage.width * nScale));
            nc.height = Math.max(1, Math.round(nightRevealImage.height * nScale));
            nc.getContext('2d').drawImage(nightRevealImage, 0, 0, nc.width, nc.height);
            nightRevealDataUrl = nc.toDataURL('image/png');
            nc.width = 0; nc.height = 0;
        }
    } catch (_) {}

    return JSON.stringify({
        app: 'studios-pro-filament-painting',
        version: 3,
        savedAt: new Date().toISOString(),
        config: { ...config },
        filaments: filaments.map(f => ({ ...f })),
        activeFilamentSlot,
        studioMode,
        isDrawingTemplateActive,
        isCanvasUserEdited,
        editorSymmetryMode,
        isLightbox: !!isLightbox,
        isColorMapMode: !!isColorMapMode,
        activeQRStamp: serializedQR,
        activeSoundwave: activeSoundwave ? { ...activeSoundwave, bars: [...activeSoundwave.bars] } : null,
        customAudioBars: customAudioBars ? [...customAudioBars] : null,
        sourceImageDataUrl: sourceDataUrl,
        nightRevealDataUrl,
        bufWidth: processedCanvas ? processedCanvas.width : 0,
        bufHeight: processedCanvas ? processedCanvas.height : 0,
        buffers: {
            colorDataB64: typedArrayToBase64(colorDataBuffer),
            heightDataB64: typedArrayToBase64(heightDataBuffer),
            filamentSlotB64: typedArrayToBase64(filamentSlotBuffer),
            customZDeltaB64: typedArrayToBase64(customZDeltaBuffer),
            cutoutMaskB64: typedArrayToBase64(cutoutMaskBuffer),
            userEditMaskB64: typedArrayToBase64(userEditMaskBuffer)
        }
    });
}

function exportProjectSPFP() {
    const jsonStr = serializeProjectToSPFP();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    downloadFileDirect(blob, `StudiosPro_Project_${Date.now()}.spfp`);
    showToast(translations[currentLang].toastProjectSaved);
}

async function loadProjectFromSPFPJson(jsonTextOrObj) {
    const data = typeof jsonTextOrObj === 'string' ? JSON.parse(jsonTextOrObj) : jsonTextOrObj;
    if (!data || data.app !== 'studios-pro-filament-painting') {
        throw new Error('Invalid project file');
    }

    // Safe schema merge: only merge known config keys & prevent prototype pollution
    if (data.config && typeof data.config === 'object') {
        for (const k of Object.keys(data.config)) {
            if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
            if (Object.prototype.hasOwnProperty.call(config, k)) {
                config[k] = data.config[k];
            }
        }
    }
    if (Array.isArray(data.filaments) && data.filaments.length >= 2) {
        filaments = data.filaments.slice(0, 16).map((f, idx) => ({
            id: f.id || `slot_${idx}`,
            name: String(f.name || `Spool #${idx + 1}`).slice(0, 64),
            color: (typeof normalizeSpoolHex === 'function' ? normalizeSpoolHex(f.color) : f.color) || '#ffffff',
            td: Math.max(0.2, Math.min(20.0, Number(f.td) || 2.5)),
            startPct: Math.max(0, Math.min(1, Number(f.startPct) || 0)),
            finish: f.finish || 'basic'
        }));
    }
    if (typeof data.activeFilamentSlot === 'number') {
        activeFilamentSlot = Math.max(0, Math.min(filaments.length - 1, data.activeFilamentSlot));
    }
    if (data.studioMode === 'photo' || data.studioMode === 'draw') studioMode = data.studioMode;
    isDrawingTemplateActive = !!data.isDrawingTemplateActive;
    isCanvasUserEdited = !!data.isCanvasUserEdited;
    editorSymmetryMode = data.editorSymmetryMode || 'none';
    if (typeof data.isLightbox === 'boolean') isLightbox = data.isLightbox;
    if (typeof data.isColorMapMode === 'boolean') isColorMapMode = data.isColorMapMode;

    if (data.activeQRStamp && Array.isArray(data.activeQRStamp.matrix)) {
        const restoredMat = data.activeQRStamp.matrix.map(row => {
            if (Array.isArray(row)) return new Uint8Array(row);
            if (row && typeof row === 'object') {
                const keys = Object.keys(row).map(Number).filter(n => !isNaN(n)).sort((a, b) => a - b);
                const u8 = new Uint8Array(keys.length);
                keys.forEach((k, i) => { u8[i] = row[k] ? 1 : 0; });
                return u8;
            }
            return new Uint8Array(0);
        });
        activeQRStamp = { ...data.activeQRStamp, matrix: restoredMat };
    } else {
        activeQRStamp = null;
    }

    activeSoundwave = data.activeSoundwave || null;
    customAudioBars = data.customAudioBars || null;

    if (data.sourceImageDataUrl) {
        await new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                sourceImage = img;
                if (typeof _uploadRequestSeq !== 'undefined') _uploadRequestSeq++;
                if (typeof _cachedOriented !== 'undefined' && _cachedOriented) _cachedOriented.img = null;
                if (typeof _filteredBaseCache !== 'undefined' && _filteredBaseCache) _filteredBaseCache.key = '';
                if (typeof syncSourceCanvasFromImage === 'function') syncSourceCanvasFromImage(img);
                const thumb = document.getElementById('source-thumb-preview');
                if (thumb) thumb.src = data.sourceImageDataUrl;
                const bar = document.getElementById('source-preview-bar');
                if (bar) bar.style.display = 'flex';
                resolve();
            };
            img.onerror = () => resolve();
            img.src = data.sourceImageDataUrl;
        });
    }

    if (data.nightRevealDataUrl) {
        await new Promise((resolve) => {
            const nImg = new Image();
            nImg.onload = () => {
                if (typeof nightRevealImage !== 'undefined') nightRevealImage = nImg;
                const clrBtn = document.getElementById('btn-clear-dual-reveal');
                if (clrBtn) clrBtn.style.display = 'inline-flex';
                const st = document.getElementById('dual-reveal-status');
                if (st) st.innerText = '✓ Loaded';
                resolve();
            };
            nImg.onerror = () => resolve();
            nImg.src = data.nightRevealDataUrl;
        });
    } else if (typeof clearNightRevealImage === 'function') {
        nightRevealImage = null;
        nightRevealLumBuffer = null;
    }

    const bw = data.bufWidth || 0;
    const bh = data.bufHeight || 0;
    const bufs = data.buffers || {};
    if (bw > 0 && bh > 0 && processedCanvas) {
        processedCanvas.width = bw;
        processedCanvas.height = bh;
        bufferWidth = bw;
        bufferHeight = bh;
        const pxCount = bw * bh;

        const cU8 = base64ToUint8Array(bufs.colorDataB64);
        const hU8 = base64ToUint8Array(bufs.heightDataB64);
        const fU8 = base64ToUint8Array(bufs.filamentSlotB64);
        const zU8 = base64ToUint8Array(bufs.customZDeltaB64);
        const cutU8 = base64ToUint8Array(bufs.cutoutMaskB64);
        const uU8 = base64ToUint8Array(bufs.userEditMaskB64);

        colorDataBuffer = (cU8 && cU8.byteLength === pxCount * 4)
            ? new Uint8ClampedArray(cU8.buffer, cU8.byteOffset, cU8.byteLength)
            : new Uint8ClampedArray(pxCount * 4);
        if (hU8 && hU8.byteLength === pxCount * 4) {
            heightDataBuffer = new Float32Array(hU8.buffer.slice(hU8.byteOffset, hU8.byteOffset + hU8.byteLength));
        } else {
            heightDataBuffer = new Float32Array(pxCount);
            for (let p = 0; p < pxCount; p++) {
                const i4 = p * 4;
                heightDataBuffer[p] = (0.2126 * colorDataBuffer[i4] + 0.7152 * colorDataBuffer[i4 + 1] + 0.0722 * colorDataBuffer[i4 + 2]) / 255.0;
            }
        }
        filamentSlotBuffer = (fU8 && fU8.byteLength === pxCount)
            ? new Uint8Array(fU8.buffer, fU8.byteOffset, fU8.byteLength)
            : (new Uint8Array(pxCount)).fill(255);
        if (zU8 && zU8.byteLength === pxCount * 4) {
            customZDeltaBuffer = new Float32Array(zU8.buffer.slice(zU8.byteOffset, zU8.byteOffset + zU8.byteLength));
        } else {
            customZDeltaBuffer = new Float32Array(pxCount);
        }
        cutoutMaskBuffer = (cutU8 && cutU8.byteLength === pxCount)
            ? new Uint8Array(cutU8.buffer, cutU8.byteOffset, cutU8.byteLength)
            : new Uint8Array(pxCount);
        userEditMaskBuffer = (uU8 && uU8.byteLength === pxCount)
            ? new Uint8Array(uU8.buffer, uU8.byteOffset, uU8.byteLength)
            : new Uint8Array(pxCount);

        lastProcessedMeta = {
            w: bw,
            h: bh,
            rot: config.rotation || 0,
            flipX: config.flipX,
            flipY: config.flipY
        };
        if (typeof syncProcessedCanvasFromBuffer === 'function') syncProcessedCanvasFromBuffer();
        if (typeof rebuildBgExteriorVoidMask === 'function') rebuildBgExteriorVoidMask(bw, bh);
        if (config.smartCutoutActive && typeof computeSmartAISubjectMask === 'function') computeSmartAISubjectMask(bw, bh);
    } else if (sourceImage) {
        processSourceImage(false, true);
    }

    if (typeof rebuildNightRevealBuffer === 'function' && typeof nightRevealImage !== 'undefined' && nightRevealImage) {
        rebuildNightRevealBuffer(processedCanvas?.width || bw, processedCanvas?.height || bh);
    }
    if (typeof rebuildBacksideSignatureMask === 'function') rebuildBacksideSignatureMask();
    if (typeof syncSmartCutoutUI === 'function') syncSmartCutoutUI();
    if (typeof syncCropSlidersUI === 'function') syncCropSlidersUI();

    const btnPhoto = document.getElementById('btn-studio-photo');
    const btnDraw = document.getElementById('btn-studio-draw');
    const subPhoto = document.getElementById('subpanel-photo-src');
    const subDrawTpl = document.getElementById('subpanel-draw-tpl');
    const subStray = document.getElementById('subpanel-stray-cleaner');
    const subOrient = document.getElementById('subpanel-orientation');
    if (btnPhoto) btnPhoto.classList.toggle('active', studioMode === 'photo');
    if (btnDraw) btnDraw.classList.toggle('active', studioMode === 'draw');
    if (subPhoto) subPhoto.style.display = studioMode === 'photo' ? 'block' : 'none';
    if (subDrawTpl) subDrawTpl.style.display = studioMode === 'draw' ? 'block' : 'none';
    if (subStray) subStray.style.display = studioMode === 'photo' ? 'block' : 'none';
    if (subOrient) subOrient.style.display = studioMode === 'photo' ? 'block' : 'none';

    const symSel = document.getElementById('select-editor-symmetry');
    if (symSel) symSel.value = editorSymmetryMode;
    const btnClearQr = document.getElementById('btn-clear-qr');
    if (btnClearQr) btnClearQr.style.display = activeQRStamp ? 'inline-flex' : 'none';
    const btnClearWave = document.getElementById('btn-clear-wave');
    if (btnClearWave) btnClearWave.style.display = activeSoundwave ? 'inline-flex' : 'none';
    ['btn-toggle-colormap', 'btn-colormap'].forEach(id => {
        const b = document.getElementById(id); if (b) b.classList.toggle('active', !!isColorMapMode);
    });
    if (typeof applyLightingPreset === 'function') {
        applyLightingPreset(isLightbox ? 'lightbox' : (config.lightingPreset || 'gallery'), true);
    }

    if (typeof syncAllControlsFromConfig === 'function') syncAllControlsFromConfig();
    if (typeof resetEditHistory === 'function') resetEditHistory();
    renderFilamentStackUI();
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    generate3DReliefMesh();
    updateSlicerTable();
    if (centerViewMode === '2d') render2DEditorPreview();
    showToast(translations[currentLang].toastProjectLoaded);
    return true;
}

function handleProjectFileImport(event) {
    const file = event && event.target && event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
        try {
            await loadProjectFromSPFPJson(ev.target.result);
        } catch (err) {
            console.error('SPFP load error:', err);
            showToast(translations[currentLang].toastProjectError);
        } finally {
            if (event.target) event.target.value = '';
        }
    };
    reader.readAsText(file);
}

// ==========================================
// 📱 PREVIEW ON WALL (AR): OPTIMIZED COMPACT BINARY .GLB WRITER (~1.2MB vs 15.6MB)
// ==========================================
function buildDownsampledReliefForAR(g, maxGridVerts = 28000) {
    const ud = g.userData;
    const gCols = ud && ud.gridCols;
    const gRows = ud && ud.gridRows;
    if (!gCols || !gRows || (gCols * gRows <= maxGridVerts)) return null;

    const srcPos = g.attributes.position.array;
    const srcNorm = g.attributes.normal ? g.attributes.normal.array : null;
    const srcCol = g.attributes.color ? g.attributes.color.array : null;
    const srcActive = ud.activeCells;
    const srcCellCols = ud.cellCols || (gCols - 1);
    const srcCellRows = ud.cellRows || (gRows - 1);
    const isClosedCyl = !!ud.isClosedCyl || (config.topography === 'cylinder');
    const origN = gCols * gRows;

    const stride = Math.max(2, Math.ceil(Math.sqrt((gCols * gRows) / maxGridVerts)));
    const sColIndices = [];
    for (let c = 0; c < gCols; c += stride) sColIndices.push(c);
    if (sColIndices[sColIndices.length - 1] !== gCols - 1) sColIndices.push(gCols - 1);

    const sRowIndices = [];
    for (let r = 0; r < gRows; r += stride) sRowIndices.push(r);
    if (sRowIndices[sRowIndices.length - 1] !== gRows - 1) sRowIndices.push(gRows - 1);

    const cols = sColIndices.length;
    const rows = sRowIndices.length;
    const N = cols * rows;

    const pos = new Float32Array(N * 2 * 3);
    const norm = new Float32Array(N * 2 * 3);
    const col = new Float32Array(N * 2 * 3);

    for (let r = 0; r < rows; r++) {
        const sr = sRowIndices[r];
        for (let c = 0; c < cols; c++) {
            const sc = sColIndices[c];
            const dstTop = r * cols + c;
            const dstBot = N + dstTop;
            const srcTop = sr * gCols + sc;
            const srcBot = origN + srcTop;

            const dt3 = dstTop * 3, db3 = dstBot * 3;
            const st3 = srcTop * 3, sb3 = srcBot * 3;

            pos[dt3] = srcPos[st3]; pos[dt3 + 1] = srcPos[st3 + 1]; pos[dt3 + 2] = srcPos[st3 + 2];
            pos[db3] = srcPos[sb3]; pos[db3 + 1] = srcPos[sb3 + 1]; pos[db3 + 2] = srcPos[sb3 + 2];

            if (srcNorm) {
                norm[dt3] = srcNorm[st3]; norm[dt3 + 1] = srcNorm[st3 + 1]; norm[dt3 + 2] = srcNorm[st3 + 2];
                norm[db3] = srcNorm[sb3]; norm[db3 + 1] = srcNorm[sb3 + 1]; norm[db3 + 2] = srcNorm[sb3 + 2];
            } else {
                norm[dt3] = 0; norm[dt3 + 1] = 0; norm[dt3 + 2] = 1;
                norm[db3] = 0; norm[db3 + 1] = 0; norm[db3 + 2] = -1;
            }

            if (srcCol) {
                col[dt3] = srcCol[st3]; col[dt3 + 1] = srcCol[st3 + 1]; col[dt3 + 2] = srcCol[st3 + 2];
                col[db3] = srcCol[sb3]; col[db3 + 1] = srcCol[sb3 + 1]; col[db3 + 2] = srcCol[sb3 + 2];
            } else {
                col[dt3] = 0.95; col[dt3 + 1] = 0.96; col[dt3 + 2] = 0.98;
                col[db3] = 0.72; col[db3 + 1] = 0.73; col[db3 + 2] = 0.76;
            }
        }
    }

    const cellCols = cols - 1;
    const cellRows = rows - 1;
    const active = new Uint8Array(cellCols * cellRows);
    for (let r = 0; r < cellRows; r++) {
        const srMid = Math.min(srcCellRows - 1, Math.floor((sRowIndices[r] + sRowIndices[r + 1]) * 0.5));
        for (let c = 0; c < cellCols; c++) {
            const c0 = sColIndices[c];
            const c1 = (c + 1 < cols) ? sColIndices[c + 1] : srcCellCols - 1;
            const scMid = Math.min(srcCellCols - 1, Math.floor((c0 + c1) * 0.5));
            // Respect Triptych gaps & cutout holes: if any sampled sub-column is inactive, mark gap cleanly!
            let cellOn = srcActive ? srcActive[srMid * srcCellCols + scMid] : 1;
            if (cellOn && srcActive && config.triptychPreview) {
                const scA = Math.min(srcCellCols - 1, c0);
                const scB = Math.min(srcCellCols - 1, c1);
                if (!srcActive[srMid * srcCellCols + scA] || !srcActive[srMid * srcCellCols + scB]) cellOn = 0;
            }
            active[r * cellCols + c] = cellOn;
        }
    }

    const idx = [];
    for (let r = 0; r < cellRows; r++) {
        const rowOff = r * cellCols;
        for (let c = 0; c < cellCols; c++) {
            if (!active[rowOff + c]) continue;
            const wrapEast = isClosedCyl && (c === cellCols - 1);
            const tl = r * cols + c;
            const tr = wrapEast ? (r * cols) : (tl + 1);
            const bl = (r + 1) * cols + c;
            const br = wrapEast ? ((r + 1) * cols) : (bl + 1);
            idx.push(tl, bl, tr, tr, bl, br);

            const b_tl = N + tl, b_tr = N + tr, b_bl = N + bl, b_br = N + br;
            idx.push(b_tl, b_tr, b_bl, b_tr, b_br, b_bl);

            if (r === 0 || !active[(r - 1) * cellCols + c]) idx.push(tl, tr, b_tl, tr, b_tr, b_tl);
            if (r === cellRows - 1 || !active[(r + 1) * cellCols + c]) idx.push(bl, b_bl, br, br, b_bl, b_br);
            const cPrev = (c === 0) ? (isClosedCyl ? cellCols - 1 : -1) : (c - 1);
            const cNext = (c === cellCols - 1) ? (isClosedCyl ? 0 : -1) : (c + 1);
            if (cPrev < 0 || !active[rowOff + cPrev]) idx.push(tl, b_tl, bl, bl, b_tl, b_bl);
            if (cNext < 0 || !active[rowOff + cNext]) idx.push(tr, br, b_tr, br, b_br, b_tr);
        }
    }

    return {
        pos: pos,
        norm: norm,
        col: col,
        idx: new Uint32Array(idx),
        defaultColor: [0.95, 0.96, 0.98]
    };
}

function packTriListToARMesh(tris, defaultColor) {
    if (!tris || tris.length === 0) return null;
    const vCount = tris.length * 3;
    const pos = new Float32Array(vCount * 3);
    const norm = new Float32Array(vCount * 3);
    for (let i = 0; i < tris.length; i++) {
        const t = tris[i];
        const ax = t[0][0], ay = t[0][1], az = t[0][2];
        const bx = t[1][0], by = t[1][1], bz = t[1][2];
        const cx = t[2][0], cy = t[2][1], cz = t[2][2];
        let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
        let ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
        let nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        const base = i * 9;
        pos[base] = ax; pos[base + 1] = ay; pos[base + 2] = az;
        pos[base + 3] = bx; pos[base + 4] = by; pos[base + 5] = bz;
        pos[base + 6] = cx; pos[base + 7] = cy; pos[base + 8] = cz;
        for (let k = 0; k < 3; k++) {
            norm[base + k * 3] = nx; norm[base + k * 3 + 1] = ny; norm[base + k * 3 + 2] = nz;
        }
    }
    return { pos, norm, col: null, idx: null, defaultColor };
}

function generateWallARGlbBuffer() {
    const hadDiag = isOverhangWarning || isZebraExposure || isNozzleInspectMode || isDeltaEHeatmap;
    const prevO = isOverhangWarning, prevZ = isZebraExposure, prevN = isNozzleInspectMode, prevD = isDeltaEHeatmap;
    if (hadDiag) {
        isOverhangWarning = false; isZebraExposure = false; isNozzleInspectMode = false; isDeltaEHeatmap = false;
        generate3DReliefMesh();
    } else if (!reliefMesh || !reliefMesh.geometry) {
        generate3DReliefMesh();
    }

    const SCALE_M = 0.001;
    const meshesToPack = [];
    const baseRgb0 = hexToRgb((filaments[0] && filaments[0].color) ? filaments[0].color : '#111827');
    const isLinearVertexColor = !!(renderer && renderer.outputEncoding === THREE.sRGBEncoding);

    if (reliefMesh && reliefMesh.geometry) {
        const g = reliefMesh.geometry;
        const compactAR = buildDownsampledReliefForAR(g, 28000);
        if (compactAR) {
            meshesToPack.push(compactAR);
        } else {
            meshesToPack.push({
                pos: g.attributes.position.array,
                norm: g.attributes.normal ? g.attributes.normal.array : null,
                col: g.attributes.color ? g.attributes.color.array : null,
                idx: g.index ? g.index.array : null,
                defaultColor: [0.95, 0.96, 0.98]
            });
        }
    }
    // Include outer frame / hanging eyelet ONLY (NEVER detached desk stand floating on wall!)
    if (frameMesh && frameMesh.geometry && (config.frameStyle !== 'none' || config.mounting === 'hole' || config.mounting === 'keyhole')) {
        const fg = frameMesh.geometry;
        const attachedTris = fg.userData && fg.userData.attachedOnlyTris;
        const defCol = isLinearVertexColor
            ? [SRGB_TO_LIN_LUT[baseRgb0[0]], SRGB_TO_LIN_LUT[baseRgb0[1]], SRGB_TO_LIN_LUT[baseRgb0[2]]]
            : [baseRgb0[0] / 255, baseRgb0[1] / 255, baseRgb0[2] / 255];
        if (attachedTris && attachedTris.length > 0) {
            const packed = packTriListToARMesh(attachedTris, defCol);
            if (packed) meshesToPack.push(packed);
        } else if (fg.attributes && fg.attributes.position && fg.attributes.position.count > 0 && config.mounting !== 'stand') {
            meshesToPack.push({
                pos: fg.attributes.position.array,
                norm: fg.attributes.normal ? fg.attributes.normal.array : null,
                col: null,
                idx: fg.index ? fg.index.array : null,
                defaultColor: defCol
            });
        }
    }

    if (hadDiag) {
        isOverhangWarning = prevO; isZebraExposure = prevZ; isNozzleInspectMode = prevN; isDeltaEHeatmap = prevD;
        generate3DReliefMesh();
    }

    if (meshesToPack.length === 0) return null;

    let totalVerts = 0;
    let totalIndices = 0;
    meshesToPack.forEach(m => {
        const vCount = Math.floor(m.pos.length / 3);
        totalVerts += vCount;
        totalIndices += m.idx ? m.idx.length : vCount;
    });

    const useUint16 = (totalVerts <= 65535);
    const outPos = new Float32Array(totalVerts * 3);
    const outNorm = new Float32Array(totalVerts * 3);
    const outCol = new Uint8Array(totalVerts * 4);
    const outIdx = useUint16 ? new Uint16Array(totalIndices) : new Uint32Array(totalIndices);

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    let vOff = 0;
    let iOff = 0;

    for (const m of meshesToPack) {
        const vCount = Math.floor(m.pos.length / 3);
        for (let v = 0; v < vCount; v++) {
            const p = v * 3;
            const d3 = (vOff + v) * 3;
            const d4 = (vOff + v) * 4;
            const x = m.pos[p] * SCALE_M;
            const y = m.pos[p + 1] * SCALE_M;
            const z = m.pos[p + 2] * SCALE_M;
            outPos[d3] = x; outPos[d3 + 1] = y; outPos[d3 + 2] = z;
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
            if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;

            if (m.norm) {
                outNorm[d3] = m.norm[p]; outNorm[d3 + 1] = m.norm[p + 1]; outNorm[d3 + 2] = m.norm[p + 2];
            } else {
                outNorm[d3] = 0; outNorm[d3 + 1] = 0; outNorm[d3 + 2] = 1;
            }

            // glTF 2.0 COLOR_0 MUST be LINEAR RGB! If geometry already stores linear (sRGBEncoding), keep as-is; otherwise convert!
            const rRaw = m.col ? m.col[p] : m.defaultColor[0];
            const gRaw = m.col ? m.col[p + 1] : m.defaultColor[1];
            const bRaw = m.col ? m.col[p + 2] : m.defaultColor[2];
            const rLin = isLinearVertexColor ? rRaw : SRGB_TO_LIN_LUT[Math.max(0, Math.min(255, Math.round(rRaw * 255)))];
            const gLin = isLinearVertexColor ? gRaw : SRGB_TO_LIN_LUT[Math.max(0, Math.min(255, Math.round(gRaw * 255)))];
            const bLin = isLinearVertexColor ? bRaw : SRGB_TO_LIN_LUT[Math.max(0, Math.min(255, Math.round(bRaw * 255)))];

            outCol[d4] = Math.max(0, Math.min(255, Math.round(rLin * 255)));
            outCol[d4 + 1] = Math.max(0, Math.min(255, Math.round(gLin * 255)));
            outCol[d4 + 2] = Math.max(0, Math.min(255, Math.round(bLin * 255)));
            outCol[d4 + 3] = 255;
        }
        if (m.idx) {
            for (let k = 0; k < m.idx.length; k++) outIdx[iOff++] = vOff + m.idx[k];
        } else {
            for (let k = 0; k < vCount; k++) outIdx[iOff++] = vOff + k;
        }
        vOff += vCount;
    }

    // Seat curved floor lamps cleanly on Y = 0 plane so they never sink halfway through the AR floor!
    const isFlat = (!config.topography || config.topography === 'flat');
    if (!isFlat && isFinite(minY) && Math.abs(minY) > 1e-5) {
        for (let v = 0; v < totalVerts; v++) outPos[v * 3 + 1] -= minY;
        maxY -= minY;
        minY = 0;
    }

    const posByteLen = outPos.byteLength;
    const normByteLen = outNorm.byteLength;
    const colByteLen = outCol.byteLength;
    const idxByteLen = outIdx.byteLength;
    const rawBinLen = posByteLen + normByteLen + colByteLen + idxByteLen;
    const binPad = (4 - (rawBinLen % 4)) % 4;
    const binLen = rawBinLen + binPad;

    const gltfJson = {
        asset: { version: '2.0', generator: 'Studios-Pro Optical Forge v5.0' },
        scene: 0,
        scenes: [{ nodes: [0] }],
        nodes: [{ mesh: 0, name: 'FilamentPaintingAR' }],
        materials: [{
            name: 'FilamentPLA',
            pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.44 },
            doubleSided: true
        }],
        meshes: [{
            name: 'FilamentPaintingRelief',
            primitives: [{
                attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 },
                indices: 3,
                material: 0
            }]
        }],
        buffers: [{ byteLength: binLen }],
        bufferViews: [
            { buffer: 0, byteOffset: 0, byteLength: posByteLen, target: 34962 },
            { buffer: 0, byteOffset: posByteLen, byteLength: normByteLen, target: 34962 },
            { buffer: 0, byteOffset: posByteLen + normByteLen, byteLength: colByteLen, target: 34962 },
            { buffer: 0, byteOffset: posByteLen + normByteLen + colByteLen, byteLength: idxByteLen, target: 34963 }
        ],
        accessors: [
            { bufferView: 0, componentType: 5126, count: totalVerts, type: 'VEC3', min: [minX, minY, minZ], max: [maxX, maxY, maxZ] },
            { bufferView: 1, componentType: 5126, count: totalVerts, type: 'VEC3' },
            { bufferView: 2, componentType: 5121, normalized: true, count: totalVerts, type: 'VEC4' },
            { bufferView: 3, componentType: useUint16 ? 5123 : 5125, count: totalIndices, type: 'SCALAR' }
        ]
    };

    const jsonBytes = new TextEncoder().encode(JSON.stringify(gltfJson));
    const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
    const jsonChunkLen = jsonBytes.length + jsonPad;
    const totalGlbLen = 12 + 8 + jsonChunkLen + 8 + binLen;

    const glbBuf = new ArrayBuffer(totalGlbLen);
    const dv = new DataView(glbBuf);
    const outU8 = new Uint8Array(glbBuf);

    dv.setUint32(0, 0x46546C67, true);
    dv.setUint32(4, 2, true);
    dv.setUint32(8, totalGlbLen, true);

    dv.setUint32(12, jsonChunkLen, true);
    dv.setUint32(16, 0x4E4F534A, true);
    outU8.set(jsonBytes, 20);
    for (let i = 0; i < jsonPad; i++) outU8[20 + jsonBytes.length + i] = 0x20;

    const binHeaderOff = 20 + jsonChunkLen;
    dv.setUint32(binHeaderOff, binLen, true);
    dv.setUint32(binHeaderOff + 4, 0x004E4942, true);
    let binOff = binHeaderOff + 8;
    outU8.set(new Uint8Array(outPos.buffer), binOff); binOff += posByteLen;
    outU8.set(new Uint8Array(outNorm.buffer), binOff); binOff += normByteLen;
    outU8.set(new Uint8Array(outCol.buffer), binOff); binOff += colByteLen;
    outU8.set(new Uint8Array(outIdx.buffer), binOff);

    return glbBuf;
}

function openWallARPreview() {
    if (typeof flushPending3DMeshIfDirty === 'function') flushPending3DMeshIfDirty();
    const glbBuffer = generateWallARGlbBuffer();
    if (!glbBuffer) {
        showToast(currentLang === 'fr' ? '⚠️ Moteur 3D indisponible pour la prévisualisation AR.' : '⚠️ 3D engine unavailable for AR preview.');
        return null;
    }

    const topo = config.topography || 'flat';
    const isFlat = (topo === 'flat');
    const borderW = (isFlat && config.frameStyle !== 'none') ? (config.frameStyle === 'thin' ? 2.5 : (config.frameStyle === 'deep' ? 8.0 : 5.0)) : 0;
    const wMm = Number(config.width) || 140;
    const hMm = Number(config.height) || 140;
    const effMaxZ = (typeof getEffectiveMaxReliefZ === 'function' ? getEffectiveMaxReliefZ() : (config.maxRelief || 2.4));
    const triptychExtraW = (isFlat && config.triptychPreview) ? (Math.max(10, Math.min(40, Number(config.triptychGapMm) || 20)) * 2 + borderW * 4) : 0;

    let dimsMm;
    if (isFlat) {
        dimsMm = {
            x: Math.round((wMm + triptychExtraW + borderW * 2) * 10) / 10,
            y: Math.round((hMm + borderW * 2) * 10) / 10,
            z: Math.round((effMaxZ + (config.frameStyle === 'deep' ? 3 : 0)) * 10) / 10
        };
    } else if (topo === 'arc') {
        const theta = Math.PI * 0.44;
        const R = wMm / theta;
        dimsMm = {
            x: Math.round((2 * (R + effMaxZ) * Math.sin(theta * 0.5)) * 10) / 10,
            y: Math.round(hMm * 10) / 10,
            z: Math.round(((R + effMaxZ) * (1 - Math.cos(theta * 0.5)) + effMaxZ) * 10) / 10
        };
    } else if (topo === 'half_cyl') {
        const R = wMm / Math.PI;
        dimsMm = {
            x: Math.round((2 * (R + effMaxZ)) * 10) / 10,
            y: Math.round(hMm * 10) / 10,
            z: Math.round((R + effMaxZ) * 10) / 10
        };
    } else {
        const D = (wMm / Math.PI) + effMaxZ * 2;
        dimsMm = { x: Math.round(D * 10) / 10, y: Math.round(hMm * 10) / 10, z: Math.round(D * 10) / 10 };
    }

    const arPlacement = isFlat ? 'wall' : 'floor';

    // Route strictly through official StudiosProAR external contract (SEALED AR Viewer untouched!)
    if (typeof window !== 'undefined' && window.StudiosProAR && typeof window.StudiosProAR.sendModel === 'function') {
        window.StudiosProAR.sendModel({
            modelData: glbBuffer,
            extension: 'glb',
            isBinary: true,
            name: 'StudiosPro_Filament_Painting.glb',
            placement: arPlacement,
            autoScale: 'fixed',
            dimensionsMm: dimsMm,
            sourceStudio: 'filament-painting-studio'
        });
        showToast(translations[currentLang]?.toastARLaunched || 'AR Preview launched!');
        return glbBuffer;
    }

    const inIframe = (typeof window !== 'undefined' && window.parent && window.parent !== window);
    if (inIframe) {
        const arPayload = {
            type: 'OPEN_AR_VIEWER',
            payload: {
                transferId: 'fp_' + Date.now().toString(36),
                modelData: glbBuffer,
                extension: 'glb',
                isBinary: true,
                name: 'StudiosPro_Filament_Painting.glb',
                placement: arPlacement,
                autoScale: 'fixed',
                dimensionsMm: dimsMm,
                sourceStudio: 'filament-painting-studio'
            }
        };
        try { window.parent.postMessage(arPayload, '*'); } catch (_) {}
        showToast(translations[currentLang]?.toastARLaunched || 'AR Preview launched!');
    } else {
        downloadFileDirect(new Blob([glbBuffer], { type: 'model/gltf-binary' }), `StudiosPro_Filament_Painting_${Date.now()}.glb`);
        showToast(translations[currentLang]?.toastARStandalone || 'GLB downloaded!');
    }
    return glbBuffer;
}

// ==========================================
// 🖼️ 4K STUDIO GALLERY MOCKUP RENDERER (WALL / DESK EASEL / LED LIGHTBOX / ETSY 4:5 CARD)
// ==========================================
function openMockupModal() {
    closeAllModals();
    if (typeof flushPending3DMeshIfDirty === 'function') flushPending3DMeshIfDirty();
    const m = document.getElementById('mockup-modal');
    if (m) m.style.display = 'flex';
}

function captureTransparent3DArtworkCanvas(sizePx = 1800, opts = {}) {
    if (!renderer || !scene || !camera) return null;
    const glCanvas = renderer.domElement;
    const prevPixelRatio = renderer.getPixelRatio ? renderer.getPixelRatio() : 1;
    const prevBufW = Math.max(320, Math.round((glCanvas.width || 800) / Math.max(1, prevPixelRatio)));
    const prevBufH = Math.max(240, Math.round((glCanvas.height || 600) / Math.max(1, prevPixelRatio)));
    const prevClearAlpha = renderer.getClearAlpha ? renderer.getClearAlpha() : 1;
    const prevBg = scene.background;
    const prevAspect = camera.aspect;
    const prevCamPos = camera.position.clone();
    const prevTarget = controls ? controls.target.clone() : new THREE.Vector3();

    // Suppress print bed, cross-section line, swap laser plane, diagnostics & handle backlit cleanly inside try/finally!
    const prevBedVis = (typeof printBedGroup !== 'undefined' && printBedGroup) ? printBedGroup.visible : null;
    const prevCrossVis = (typeof crossSectionLineMesh !== 'undefined' && crossSectionLineMesh) ? crossSectionLineMesh.visible : null;
    const prevLaserVis = (typeof swapLaserPlaneMesh !== 'undefined' && swapLaserPlaneMesh) ? swapLaserPlaneMesh.visible : null;
    const prevLightbox = isLightbox;
    const prevLightingPreset = config.lightingPreset || 'gallery';
    const hadDiag = isOverhangWarning || isZebraExposure || isNozzleInspectMode || isDeltaEHeatmap;
    const prevO = isOverhangWarning, prevZ = isZebraExposure, prevN = isNozzleInspectMode, prevD = isDeltaEHeatmap;
    let switchedBacklit = false;

    try {
        if (typeof printBedGroup !== 'undefined' && printBedGroup) printBedGroup.visible = false;
        if (typeof crossSectionLineMesh !== 'undefined' && crossSectionLineMesh) crossSectionLineMesh.visible = false;
        if (typeof swapLaserPlaneMesh !== 'undefined' && swapLaserPlaneMesh) swapLaserPlaneMesh.visible = false;
        if (hadDiag) {
            isOverhangWarning = false; isZebraExposure = false; isNozzleInspectMode = false; isDeltaEHeatmap = false;
            generate3DReliefMesh();
        }
        if (opts.forceBacklit && !isLightbox) {
            switchedBacklit = true;
            // Do NOT pre-set isLightbox = true! Let applyLightingPreset detect prevBacklit !== isLightbox so backlit colors rebuild!
            if (typeof applyLightingPreset === 'function') applyLightingPreset('lightbox', true);
            else { isLightbox = true; generate3DReliefMesh(); }
        }

        // Fit full bounding box cleanly into 1:1 square frame so wide panoramas/triptychs are NEVER chopped!
        if (opts.resetStudioCamera !== false && reliefMesh) {
            const box = new THREE.Box3().setFromObject(reliefMesh);
            if (frameMesh && frameMesh.visible && config.mounting !== 'stand') box.expandByObject(frameMesh);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);
            const maxDim = Math.max(size.x, size.y, size.z, 20);
            const fovRad = (camera.fov || 45) * Math.PI / 180;
            const dist = (maxDim * 0.56) / Math.tan(fovRad * 0.5) + size.z * 0.6;
            const isFlat = (!config.topography || config.topography === 'flat');
            if (isFlat) {
                camera.position.set(center.x, center.y - maxDim * 0.08, center.z + dist);
            } else {
                camera.position.set(center.x, center.y + maxDim * 0.14, center.z + dist * 1.05);
            }
            camera.lookAt(center);
        }

        camera.aspect = 1.0;
        camera.updateProjectionMatrix();
        scene.background = null;
        renderer.setPixelRatio(1);
        renderer.setSize(sizePx, sizePx, false);
        renderer.setClearColor(0x000000, 0);
        renderer.render(scene, camera);

        const tmp = document.createElement('canvas');
        tmp.width = sizePx; tmp.height = sizePx;
        const tCtx = tmp.getContext('2d');
        tCtx.drawImage(glCanvas, 0, 0, glCanvas.width, glCanvas.height, 0, 0, sizePx, sizePx);

        // Tight auto-crop around visible non-transparent pixels
        const px = tCtx.getImageData(0, 0, sizePx, sizePx).data;
        let minX = sizePx, minY = sizePx, maxX = 0, maxY = 0, found = false;
        for (let y = 0; y < sizePx; y += 3) {
            for (let x = 0; x < sizePx; x += 3) {
                if (px[(y * sizePx + x) * 4 + 3] > 14) {
                    if (x < minX) minX = x; if (x > maxX) maxX = x;
                    if (y < minY) minY = y; if (y > maxY) maxY = y;
                    found = true;
                }
            }
        }
        if (!found) return tmp;
        const pad = 24;
        const cx = Math.max(0, minX - pad), cy = Math.max(0, minY - pad);
        const cw = Math.min(sizePx - cx, (maxX - minX) + pad * 2);
        const ch = Math.min(sizePx - cy, (maxY - minY) + pad * 2);
        const cropped = document.createElement('canvas');
        cropped.width = cw; cropped.height = ch;
        cropped.getContext('2d').drawImage(tmp, cx, cy, cw, ch, 0, 0, cw, ch);
        tmp.width = 0; tmp.height = 0;
        return cropped;
    } finally {
        if (typeof printBedGroup !== 'undefined' && printBedGroup && prevBedVis !== null) printBedGroup.visible = prevBedVis;
        if (typeof crossSectionLineMesh !== 'undefined' && crossSectionLineMesh && prevCrossVis !== null) crossSectionLineMesh.visible = prevCrossVis;
        if (typeof swapLaserPlaneMesh !== 'undefined' && swapLaserPlaneMesh && prevLaserVis !== null) swapLaserPlaneMesh.visible = prevLaserVis;
        if (switchedBacklit) {
            if (typeof applyLightingPreset === 'function') applyLightingPreset(prevLightingPreset, true);
            else { isLightbox = prevLightbox; generate3DReliefMesh(); }
        }
        if (hadDiag) {
            isOverhangWarning = prevO; isZebraExposure = prevZ; isNozzleInspectMode = prevN; isDeltaEHeatmap = prevD;
            generate3DReliefMesh();
        }
        camera.position.copy(prevCamPos);
        if (controls) { controls.target.copy(prevTarget); controls.update(); }
        scene.background = prevBg;
        camera.aspect = prevAspect;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(prevPixelRatio);
        const cont = document.getElementById('viewport-container');
        const restoreW = (cont && cont.clientWidth > 0) ? cont.clientWidth : prevBufW;
        const restoreH = (cont && cont.clientHeight > 0) ? cont.clientHeight : prevBufH;
        renderer.setSize(restoreW, restoreH, false);
        renderer.setClearColor(isLightbox ? 0x020306 : 0x06090e, prevClearAlpha);
        renderer.render(scene, camera);
    }
}

function renderStudioMockupToBlob(sceneType = 'wall_gallery') {
    return new Promise((resolve) => {
        try {
            const validScenes = ['wall_gallery', 'desk_easel', 'led_lightbox', 'etsy_card'];
            const activeScene = validScenes.includes(sceneType) ? sceneType : 'wall_gallery';
            const hero = captureTransparent3DArtworkCanvas(2000, {
                resetStudioCamera: true,
                forceBacklit: (activeScene === 'led_lightbox')
            }) || processedCanvas;
            if (!hero || !hero.width) { resolve(null); return; }

            const isEtsy = (activeScene === 'etsy_card');
            // True 4K / High-Res Print-Ready Mockups (3840x2160 Gallery / 2400x3000 Etsy 4:5)
            const W = isEtsy ? 2400 : 3840;
            const H = isEtsy ? 3000 : 2160;
            const cvs = document.createElement('canvas');
            cvs.width = W; cvs.height = H;
            const ctx = cvs.getContext('2d');
            const scaleF = isEtsy ? (W / 2000) : (W / 2560);
            ctx.scale(scaleF, scaleF);
            const LW = isEtsy ? 2000 : 2560;
            const LH = isEtsy ? 2500 : 1440;
            const isFr = currentLang === 'fr';
            const metrics = computePrintMetrics();

            if (activeScene === 'wall_gallery') {
                const wall = ctx.createLinearGradient(0, 0, LW, LH);
                wall.addColorStop(0, '#f3f1ec');
                wall.addColorStop(0.55, '#e7e2d9');
                wall.addColorStop(1, '#d8d1c5');
                ctx.fillStyle = wall;
                ctx.fillRect(0, 0, LW, LH);

                const sun = ctx.createRadialGradient(LW * 0.18, LH * 0.12, 80, LW * 0.35, LH * 0.35, LW * 0.85);
                sun.addColorStop(0, 'rgba(255, 250, 238, 0.72)');
                sun.addColorStop(1, 'rgba(255, 250, 238, 0.0)');
                ctx.fillStyle = sun;
                ctx.fillRect(0, 0, LW, LH);

                ctx.fillStyle = '#d4cab8';
                ctx.fillRect(0, LH * 0.86, LW, 12);
                ctx.fillStyle = '#c8baa2';
                ctx.fillRect(0, LH * 0.86 + 12, LW, LH * 0.14);

                const maxH = LH * 0.66, maxW = LW * 0.56;
                const sc = Math.min(maxW / hero.width, maxH / hero.height);
                const dw = hero.width * sc, dh = hero.height * sc;
                const dx = (LW - dw) * 0.5, dy = (LH * 0.84 - dh) * 0.48;

                ctx.save();
                ctx.shadowColor = 'rgba(20, 18, 15, 0.42)';
                ctx.shadowBlur = 65;
                ctx.shadowOffsetX = 28;
                ctx.shadowOffsetY = 38;
                ctx.drawImage(hero, dx, dy, dw, dh);
                ctx.restore();
            } else if (activeScene === 'desk_easel') {
                const bg = ctx.createRadialGradient(LW * 0.5, LH * 0.35, 100, LW * 0.5, LH * 0.45, LW * 0.75);
                bg.addColorStop(0, '#273142');
                bg.addColorStop(1, '#0d131f');
                ctx.fillStyle = bg;
                ctx.fillRect(0, 0, LW, LH);

                const deskGrad = ctx.createLinearGradient(0, LH * 0.72, 0, LH);
                deskGrad.addColorStop(0, '#6e472b');
                deskGrad.addColorStop(0.18, '#53341d');
                deskGrad.addColorStop(1, '#2d1a0d');
                ctx.fillStyle = deskGrad;
                ctx.fillRect(0, LH * 0.72, LW, LH * 0.28);

                const maxH = LH * 0.62, maxW = LW * 0.52;
                const sc = Math.min(maxW / hero.width, maxH / hero.height);
                const dw = hero.width * sc, dh = hero.height * sc;
                const dx = (LW - dw) * 0.5, dy = LH * 0.76 - dh;

                ctx.fillStyle = '#8b5a2b';
                ctx.beginPath(); ctx.moveTo(LW * 0.5 - dw * 0.34, LH * 0.80); ctx.lineTo(LW * 0.5 - dw * 0.26, LH * 0.80); ctx.lineTo(LW * 0.5 - 16, dy - 35); ctx.lineTo(LW * 0.5 - 38, dy - 35); ctx.closePath(); ctx.fill();
                ctx.beginPath(); ctx.moveTo(LW * 0.5 + dw * 0.34, LH * 0.80); ctx.lineTo(LW * 0.5 + dw * 0.26, LH * 0.80); ctx.lineTo(LW * 0.5 + 16, dy - 35); ctx.lineTo(LW * 0.5 + 38, dy - 35); ctx.closePath(); ctx.fill();

                ctx.save();
                ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
                ctx.shadowBlur = 55;
                ctx.shadowOffsetY = 26;
                ctx.drawImage(hero, dx, dy, dw, dh);
                ctx.restore();

                ctx.fillStyle = '#9c6634';
                ctx.fillRect(dx - 24, dy + dh - 10, dw + 48, 22);
            } else if (activeScene === 'led_lightbox') {
                ctx.fillStyle = '#03060c';
                ctx.fillRect(0, 0, LW, LH);
                const maxH = LH * 0.68, maxW = LW * 0.58;
                const sc = Math.min(maxW / hero.width, maxH / hero.height);
                const dw = hero.width * sc, dh = hero.height * sc;
                const dx = (LW - dw) * 0.5, dy = (LH - dh) * 0.48;

                const halo = ctx.createRadialGradient(LW * 0.5, LH * 0.48, Math.min(dw, dh) * 0.15, LW * 0.5, LH * 0.48, Math.max(dw, dh) * 0.82);
                const kHex = config.lightboxKelvin === 2700 ? 'rgba(255,196,120,0.44)' : (config.lightboxKelvin === 6500 ? 'rgba(180,225,255,0.40)' : 'rgba(255,244,218,0.42)');
                halo.addColorStop(0, kHex);
                halo.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = halo;
                ctx.fillRect(0, 0, LW, LH);

                ctx.save();
                ctx.shadowColor = kHex;
                ctx.shadowBlur = 95;
                ctx.drawImage(hero, dx, dy, dw, dh);
                ctx.restore();
            } else {
                const bg = ctx.createLinearGradient(0, 0, LW, LH);
                bg.addColorStop(0, '#090e1a');
                bg.addColorStop(0.5, '#131d33');
                bg.addColorStop(1, '#090d16');
                ctx.fillStyle = bg;
                ctx.fillRect(0, 0, LW, LH);

                ctx.fillStyle = '#38bdf8';
                ctx.font = '800 34px Outfit, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(isFr ? 'TABLEAU 3D MULTI-COULEURS • PRÊT À IMPRIMER' : '3D MULTI-COLOR FILAMENT PAINTING • PRINT READY', LW * 0.5, 110, LW - 120);
                ctx.fillStyle = '#ffffff';
                ctx.font = '800 66px Outfit, sans-serif';
                ctx.fillText(`${config.width} × ${config.height} mm  •  ${filaments.length} ${isFr ? 'Couleurs' : 'Colors'}`, LW * 0.5, 195, LW - 120);

                const maxH = 1520, maxW = 1660;
                const sc = Math.min(maxW / hero.width, maxH / hero.height);
                const dw = hero.width * sc, dh = hero.height * sc;
                const dx = (LW - dw) * 0.5, dy = 260 + (maxH - dh) * 0.5;
                ctx.save();
                ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
                ctx.shadowBlur = 70;
                ctx.shadowOffsetY = 30;
                ctx.drawImage(hero, dx, dy, dw, dh);
                ctx.restore();

                const footY = 1920;
                drawRoundedRectPath(ctx, 110, footY, LW - 220, 440, 32);
                ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
                ctx.lineWidth = 3;
                ctx.stroke();

                const visibleSwatches = filaments.slice(0, 8);
                const swGap = 20;
                const swW = Math.min(280, Math.floor((LW - 340 - swGap * Math.max(0, visibleSwatches.length - 1)) / Math.max(1, visibleSwatches.length)));
                const totalSwW = swW * visibleSwatches.length + swGap * Math.max(0, visibleSwatches.length - 1);
                let sx = (LW - totalSwW) * 0.5;
                visibleSwatches.forEach((f, idx) => {
                    const { startLayer } = getSlotStartZAndLayer(idx);
                    drawRoundedRectPath(ctx, sx, footY + 46, swW, 110, 18);
                    ctx.fillStyle = f.color;
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
                    ctx.lineWidth = 3;
                    ctx.stroke();
                    ctx.fillStyle = '#f8fafc';
                    ctx.font = '700 24px Inter, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText(`L#${startLayer} • TD ${f.td}mm`, sx + swW * 0.5, footY + 195, swW);
                    ctx.fillStyle = '#94a3b8';
                    ctx.font = '600 21px Inter, sans-serif';
                    ctx.fillText(f.name.slice(0, 18), sx + swW * 0.5, footY + 230, swW);
                    sx += swW + swGap;
                });

                ctx.fillStyle = '#38bdf8';
                ctx.font = '700 30px Inter, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(`${config.layerHeight.toFixed(2)}mm Layer • 100% Infill • ~${metrics.totalGrams}g • ${metrics.timeStr} • Bambu / Orca / Prusa / Cura`, LW * 0.5, footY + 345, LW - 260);
            }

            // Respect Pro commercial status: watermark ONLY on Free accounts!
            if (!isEtsy && !window.isPremiumUser) {
                ctx.fillStyle = activeScene === 'wall_gallery' ? 'rgba(15, 23, 42, 0.55)' : 'rgba(248, 250, 252, 0.65)';
                ctx.font = '700 24px Outfit, sans-serif';
                ctx.textAlign = 'right';
                ctx.fillText(`Studios-Pro.com • ${config.width}×${config.height}mm • ${filaments.length} Filaments`, LW - 48, LH - 36);
            }

            if (hero && hero !== processedCanvas) { hero.width = 0; hero.height = 0; }
            cvs.toBlob(blob => {
                cvs.width = 0; cvs.height = 0;
                resolve(blob || null);
            }, 'image/png');
        } catch (err) {
            console.error('Mockup export error:', err);
            resolve(null);
        }
    });
}

async function downloadStudioMockupPNG(sceneType = 'wall_gallery') {
    showToast(currentLang === 'fr' ? '🖼️ Rendu Mockup 4K Studio en cours...' : '🖼️ Rendering 4K Studio Mockup...');
    await new Promise(r => setTimeout(r, 25));
    const blob = await renderStudioMockupToBlob(sceneType);
    if (!blob) return false;
    downloadFileDirect(blob, `StudiosPro_Mockup_4K_${sceneType}_${Date.now()}.png`);
    showToast(currentLang === 'fr' ? '🖼️ Mockup 4K Studio téléchargé !' : '🖼️ 4K Studio Mockup downloaded!');
    return true;
}

// ==========================================
// 🌐 STANDALONE INTERACTIVE 3D HTML EXPORT (LIT SHADER + XSS SAFE + PINCH ZOOM + ON-DEMAND)
// ==========================================
function buildStandaloneHTML3DString() {
    const hadDiag = isOverhangWarning || isZebraExposure || isNozzleInspectMode || isDeltaEHeatmap;
    const prevO = isOverhangWarning, prevZ = isZebraExposure, prevN = isNozzleInspectMode, prevD = isDeltaEHeatmap;
    if (hadDiag) {
        isOverhangWarning = false; isZebraExposure = false; isNozzleInspectMode = false; isDeltaEHeatmap = false;
        if (typeof THREE !== 'undefined') generate3DReliefMesh();
    } else if ((!reliefMesh || !reliefMesh.geometry) && typeof THREE !== 'undefined') {
        generate3DReliefMesh();
    }

    const g = reliefMesh && reliefMesh.geometry ? reliefMesh.geometry : null;
    const isLinearVertexColor = !!(renderer && renderer.outputEncoding === THREE.sRGBEncoding);
    let compact = null;

    if (g) {
        compact = buildDownsampledReliefForAR(g, 14000) || {
            pos: g.attributes.position.array,
            norm: g.attributes.normal ? g.attributes.normal.array : null,
            col: g.attributes.color ? g.attributes.color.array : null,
            idx: g.index ? g.index.array : null
        };
    } else {
        const solid = buildWatertightReliefData({ quality: 'standard', includeFrame: false, quantize: false, adaptiveMesh: true });
        if (!solid || !solid.positions || !solid.indices) {
            if (hadDiag) { isOverhangWarning = prevO; isZebraExposure = prevZ; isNozzleInspectMode = prevN; isDeltaEHeatmap = prevD; }
            return null;
        }
        const vCount = solid.vertCount;
        const col = new Float32Array(vCount * 3);
        const norm = new Float32Array(vCount * 3);
        const pal = filaments.map(f => hexToRgb(f.color));
        const baseRgb = pal[0] || [20, 24, 34];
        for (let v = 0; v < vCount; v++) {
            col[v * 3] = baseRgb[0] / 255; col[v * 3 + 1] = baseRgb[1] / 255; col[v * 3 + 2] = baseRgb[2] / 255;
            norm[v * 3 + 2] = 1;
        }
        for (let t = 0; t < solid.triCount; t++) {
            const rgb = pal[solid.triangleFilamentIdx[t]] || baseRgb;
            for (let k = 0; k < 3; k++) {
                const vi = solid.indices[t * 3 + k];
                col[vi * 3] = rgb[0] / 255; col[vi * 3 + 1] = rgb[1] / 255; col[vi * 3 + 2] = rgb[2] / 255;
            }
        }
        compact = { pos: solid.positions, norm, col, idx: solid.indices };
    }

    if (hadDiag) {
        isOverhangWarning = prevO; isZebraExposure = prevZ; isNozzleInspectMode = prevN; isDeltaEHeatmap = prevD;
        if (typeof THREE !== 'undefined') generate3DReliefMesh();
    }

    const posRounded = Array.from(compact.pos, v => Math.round(v * 100) / 100);
    const normBytes = compact.norm
        ? Array.from(compact.norm, v => Math.max(-127, Math.min(127, Math.round(v * 127))))
        : Array.from({ length: posRounded.length }, (_, i) => (i % 3 === 2 ? 127 : 0));
    const colBytes = compact.col
        ? Array.from(compact.col, v => {
            const srgb = isLinearVertexColor && typeof OpticalCore !== 'undefined'
                ? OpticalCore.linearToSrgb255(v)
                : Math.round(v * 255);
            return Math.max(0, Math.min(255, srgb));
        })
        : [];
    const idxArr = compact.idx ? Array.from(compact.idx) : [];
    const metrics = computePrintMetrics();
    const effMaxZ = Number((typeof getEffectiveMaxReliefZ === 'function' ? getEffectiveMaxReliefZ() : config.maxRelief).toFixed(2));
    const recipeRows = filaments.map((f, idx) => {
        const { startZ, startLayer } = getSlotStartZAndLayer(idx);
        return { slot: idx + 1, name: f.name, color: f.color, td: f.td, layer: startLayer, z: startZ };
    });

    // Strict XSS-proof JSON embedding: escape <, >, &, /, U+2028, U+2029 so script breakout is IMPOSSIBLE!
    const payloadJson = JSON.stringify({
        width: config.width,
        height: config.height,
        maxRelief: effMaxZ,
        layerHeight: config.layerHeight,
        totalLayers: metrics.totalLayers,
        grams: metrics.totalGrams,
        timeStr: metrics.timeStr,
        recipe: recipeRows,
        pos: posRounded,
        norm: normBytes,
        col: colBytes,
        idx: idxArr
    }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

    const isFrHtml = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    const htmlLang = isFrHtml ? 'fr' : 'en';
    const htmlTitle = isFrHtml ? 'Studios-Pro — Aperçu 3D Interactif Peinture Filament' : 'Studios-Pro 3D Filament Painting Interactive Showcase';
    const htmlHint = isFrHtml ? 'Glissez pour pivoter • Pincez/Molette pour zoomer • 100 % WebGL Hors-Ligne' : 'Drag to orbit • Pinch/Scroll to zoom • 100% Offline Lit WebGL';
    const htmlH1 = isFrHtml ? 'Aperçu 3D Studios-Pro' : 'Studios-Pro 3D Showcase';
    const htmlCta = isFrHtml ? 'Créez le Vôtre Gratuitement sur Studios-Pro' : 'Create Yours Free on Studios-Pro';
    const lblLayer = isFrHtml ? 'Couche' : 'Layer';
    const lblLayers = isFrHtml ? 'couches' : 'layers';

    return `<!DOCTYPE html>
<html lang="${htmlLang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${htmlTitle}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
body{background:#06090e;color:#f8fafc;height:100dvh;display:flex;overflow:hidden}
#stage{flex:1;position:relative;cursor:grab;touch-action:none}
#stage:active{cursor:grabbing}
canvas{width:100%;height:100%;display:block;touch-action:none}
#panel{width:310px;background:#0f172a;border-left:1px solid rgba(255,255,255,.1);padding:20px;overflow-y:auto;display:flex;flex-direction:column;gap:14px}
h1{font-size:1.05rem;color:#38bdf8}
.meta{font-size:.82rem;color:#94a3b8;line-height:1.5}
.row{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.04);padding:8px 10px;border-radius:8px;font-size:.8rem}
.dot{width:18px;height:18px;border-radius:5px;border:1px solid rgba(255,255,255,.35);flex-shrink:0}
.hint{position:absolute;bottom:14px;left:16px;background:rgba(15,23,42,.82);padding:7px 14px;border-radius:20px;font-size:.76rem;color:#cbd5e1;border:1px solid rgba(255,255,255,.1);pointer-events:none}
@media(max-width:760px){body{flex-direction:column}#panel{width:100%;height:38dvh;border-left:none;border-top:1px solid rgba(255,255,255,.1)}}
</style>
</head>
<body>
<div id="stage"><canvas id="gl"></canvas><div class="hint">${htmlHint}</div></div>
<aside id="panel">
<h1>${htmlH1}</h1>
<div class="meta" id="meta"></div>
<div id="recipe" style="display:flex;flex-direction:column;gap:8px;"></div>
<a href="https://studios-pro.com/?ref=filament-painting-studio" target="_blank" rel="noopener" style="margin-top:auto;text-align:center;background:#0284c7;color:#fff;padding:10px;border-radius:10px;text-decoration:none;font-weight:700;font-size:.85rem;">${htmlCta}</a>
</aside>
<script>
const DATA=${payloadJson};
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
document.getElementById('meta').innerHTML='<strong>'+esc(DATA.width)+' × '+esc(DATA.height)+' × '+esc(DATA.maxRelief)+' mm</strong><br>${lblLayer}: '+esc(DATA.layerHeight)+'mm • '+esc(DATA.totalLayers)+' ${lblLayers} • ~'+esc(DATA.grams)+'g ('+esc(DATA.timeStr)+')';
const rec=document.getElementById('recipe');
DATA.recipe.forEach(r=>{const d=document.createElement('div');d.className='row';const col=/^#[0-9a-f]{6}$/i.test(r.color||'')?r.color:'#38bdf8';d.innerHTML='<span class="dot" style="background:'+col+'"></span><div style="flex:1"><strong>#'+esc(r.slot)+' '+esc(r.name)+'</strong><br><span style="color:#94a3b8;font-size:.72rem">${lblLayer} #'+esc(r.layer)+' ('+Number(r.z||0).toFixed(2)+'mm) • TD '+esc(r.td)+'mm</span></div>';rec.appendChild(d);});
const canvas=document.getElementById('gl'),gl=canvas.getContext('webgl',{antialias:true});
if(gl){
  const vs='attribute vec3 p;attribute vec3 n;attribute vec3 c;uniform mat4 mvp;uniform mat3 nmat;varying vec3 vc;varying vec3 vn;void main(){vc=c;vn=normalize(nmat*n);gl_Position=mvp*vec4(p,1.0);}';
  const fs='precision mediump float;varying vec3 vc;varying vec3 vn;void main(){vec3 N=normalize(gl_FrontFacing?vn:-vn);vec3 L1=normalize(vec3(0.48,0.62,0.78));vec3 L2=normalize(vec3(-0.55,-0.25,0.45));float d1=max(dot(N,L1),0.0);float d2=max(dot(N,L2),0.0)*0.32;vec3 H=normalize(L1+vec3(0.0,0.0,1.0));float spec=pow(max(dot(N,H),0.0),28.0)*0.16;vec3 lit=vc*(0.36+0.68*d1+d2)+vec3(spec);gl_FragColor=vec4(clamp(lit,0.0,1.0),1.0);}';
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o;};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
  const pb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,pb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(DATA.pos),gl.STATIC_DRAW);
  const pl=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(pl);gl.vertexAttribPointer(pl,3,gl.FLOAT,false,0,0);
  const nb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.bufferData(gl.ARRAY_BUFFER,new Int8Array(DATA.norm),gl.STATIC_DRAW);
  const nl=gl.getAttribLocation(pr,'n');gl.enableVertexAttribArray(nl);gl.vertexAttribPointer(nl,3,gl.BYTE,true,0,0);
  const cb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,cb);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(DATA.col),gl.STATIC_DRAW);
  const cl=gl.getAttribLocation(pr,'c');gl.enableVertexAttribArray(cl);gl.vertexAttribPointer(cl,3,gl.UNSIGNED_BYTE,true,0,0);
  const use32=DATA.pos.length/3>65535&&gl.getExtension('OES_element_index_uint');
  const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,use32?new Uint32Array(DATA.idx):new Uint16Array(DATA.idx),gl.STATIC_DRAW);
  const uMvp=gl.getUniformLocation(pr,'mvp'),uNmat=gl.getUniformLocation(pr,'nmat');
  let rotX=-0.35,rotY=0.35,dist=Math.max(DATA.width,DATA.height)*1.85,dirty=true;
  const ptrs=new Map();let prevPinch=0;
  const req=()=>{if(!dirty){dirty=true;requestAnimationFrame(draw);}};
  canvas.addEventListener('pointerdown',e=>{ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture&&canvas.setPointerCapture(e.pointerId);});
  const endP=e=>{ptrs.delete(e.pointerId);prevPinch=0;};
  window.addEventListener('pointerup',endP);window.addEventListener('pointercancel',endP);
  window.addEventListener('pointermove',e=>{
    if(!ptrs.has(e.pointerId))return;
    const prev=ptrs.get(e.pointerId);
    if(ptrs.size===1){rotY+=(e.clientX-prev.x)*0.008;rotX=Math.max(-1.4,Math.min(1.4,rotX+(e.clientY-prev.y)*0.008));req();}
    ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(ptrs.size===2){const a=[...ptrs.values()];const d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(prevPinch>0&&d>0){dist=Math.max(40,Math.min(1400,dist*(prevPinch/d)));req();}prevPinch=d;}
  });
  canvas.addEventListener('wheel',e=>{e.preventDefault();dist=Math.max(40,Math.min(1400,dist*(e.deltaY>0?1.08:0.92)));req();},{passive:false});
  window.addEventListener('resize',req);
  const mul=(a,b)=>{const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)o[i*4+j]=a[j]*b[i*4]+a[4+j]*b[i*4+1]+a[8+j]*b[i*4+2]+a[12+j]*b[i*4+3];return o;};
  const draw=()=>{
    dirty=false;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    const r=canvas.getBoundingClientRect();const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.clearColor(0.024,0.035,0.055,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const f=1/Math.tan(0.35),asp=w/h,n=1,fa=2600;
    const P=new Float32Array([f/asp,0,0,0, 0,f,0,0, 0,0,(fa+n)/(n-fa),-1, 0,0,(2*fa*n)/(n-fa),0]);
    const T=new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,-dist,1]);
    const cx=Math.cos(rotX),sx=Math.sin(rotX),cy=Math.cos(rotY),sy=Math.sin(rotY);
    const RX=new Float32Array([1,0,0,0, 0,cx,sx,0, 0,-sx,cx,0, 0,0,0,1]);
    const RY=new Float32Array([cy,0,-sy,0, 0,1,0,0, sy,0,cy,0, 0,0,0,1]);
    const R=mul(RX,RY);
    const N3=new Float32Array([R[0],R[1],R[2], R[4],R[5],R[6], R[8],R[9],R[10]]);
    gl.uniformMatrix3fv(uNmat,false,N3);
    gl.uniformMatrix4fv(uMvp,false,mul(P,mul(T,R)));
    gl.drawElements(gl.TRIANGLES,DATA.idx.length,use32?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,0);
  };
  draw();
}
</script>
</body>
</html>`;
}

async function exportStandaloneHTML3DInternal() {
    try {
        if (typeof flushPending3DMeshIfDirty === 'function') flushPending3DMeshIfDirty();
        const htmlStr = buildStandaloneHTML3DString();
        if (!htmlStr) return false;
        const blob = new Blob([htmlStr], { type: 'text/html;charset=utf-8' });
        downloadFileDirect(blob, `StudiosPro_Interactive_3D_Showcase_${Date.now()}.html`);
        showToast(currentLang === 'fr' ? '🌐 Fichier 3D HTML interactif autonome téléchargé !' : '🌐 Standalone Interactive 3D HTML exported!');
        return true;
    } catch (err) {
        console.error('Standalone HTML 3D export error:', err);
        return false;
    }
}

async function downloadStandaloneHTML3D() {
    return await exportStandaloneHTML3DInternal();
}

// ==========================================
// 🎬 1-CLICK LAYER-BUILD TIME-LAPSE REEL GENERATOR (9:16 TIKTOK/REELS & 1:1 ETSY MP4/WEBM)
// ==========================================
let _isRecordingTimelapse = false;
let _cancelTimelapseFlag = false;

function openTimelapseModal() {
    closeAllModals();
    if (typeof flushPending3DMeshIfDirty === 'function') flushPending3DMeshIfDirty();
    const modal = document.getElementById('timelapse-modal');
    if (modal) modal.style.display = 'flex';
}

function cancelTimelapseRecording() {
    if (_isRecordingTimelapse) {
        _cancelTimelapseFlag = true;
        showToast(currentLang === 'fr' ? '⏹️ Annulation de la vidéo Time-Lapse...' : '⏹️ Cancelling Time-Lapse recording...');
    }
}

async function recordLayerBuildTimelapse(aspectMode = '9:16') {
    if (_isRecordingTimelapse) return;
    if (typeof flushPending3DMeshIfDirty === 'function') flushPending3DMeshIfDirty();
    if (!renderer || !scene || !camera || !controls) {
        showToast(currentLang === 'fr' ? 'Moteur 3D requis pour la vidéo.' : '3D engine required for video export.');
        return;
    }
    if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
        showToast(currentLang === 'fr' ? 'Votre navigateur ne supporte pas l’enregistrement vidéo.' : 'Your browser does not support video MediaRecorder.');
        return;
    }

    _isRecordingTimelapse = true;
    _cancelTimelapseFlag = false;
    const isFr = currentLang === 'fr';
    const isMorphMode = (aspectMode === '9:16_morph');
    const pBox = document.getElementById('timelapse-progress-box');
    const pBar = document.getElementById('timelapse-progress-bar');
    const pText = document.getElementById('timelapse-status-text');
    if (pBox) pBox.style.display = 'block';
    if (pBar) pBar.style.width = '5%';
    if (pText) pText.innerText = isFr ? 'Préparation du rendu Time-Lapse...' : 'Preparing Time-Lapse video render...';

    const savedPos = camera.position.clone();
    const savedTarget = controls.target.clone();
    const savedMaxDist = controls.maxDistance;
    const savedCtrlEnabled = controls.enabled;
    const savedAz = config.rakingLightAngle;
    const savedEl = config.rakingLightElevation;
    const savedLayer = currentSimLayer;
    const wasSimActive = isSlicerSimulationActive;
    const wasCrossActive = config.crossSectionActive;
    const prevBedVis = (typeof printBedGroup !== 'undefined' && printBedGroup) ? printBedGroup.visible : null;
    const prevCrossVis = (typeof crossSectionLineMesh !== 'undefined' && crossSectionLineMesh) ? crossSectionLineMesh.visible : null;
    const prevLaserVis = (typeof swapLaserPlaneMesh !== 'undefined' && swapLaserPlaneMesh) ? swapLaserPlaneMesh.visible : null;
    const hadDiag = isOverhangWarning || isZebraExposure || isNozzleInspectMode || isDeltaEHeatmap;
    const prevO = isOverhangWarning, prevZ = isZebraExposure, prevN = isNozzleInspectMode, prevD = isDeltaEHeatmap;

    let stream = null;
    let recorder = null;
    const compCvs = document.createElement('canvas');

    try {
        controls.enabled = false;
        if (hadDiag) {
            isOverhangWarning = false; isZebraExposure = false; isNozzleInspectMode = false; isDeltaEHeatmap = false;
            generate3DReliefMesh();
        }
        if (wasCrossActive && crossSectionClipPlane) crossSectionClipPlane.constant = 10000;
        if (typeof printBedGroup !== 'undefined' && printBedGroup) printBedGroup.visible = false;
        if (typeof crossSectionLineMesh !== 'undefined' && crossSectionLineMesh) crossSectionLineMesh.visible = false;
        if (typeof swapLaserPlaneMesh !== 'undefined' && swapLaserPlaneMesh) swapLaserPlaneMesh.visible = false;

        const isVertical = (aspectMode === '9:16' || isMorphMode);
        const outW = isVertical ? 720 : 960;
        const outH = isVertical ? 1280 : 960;
        compCvs.width = outW;
        compCvs.height = outH;
        const ctx = compCvs.getContext('2d');

        // Detect Safari/iOS MP4 vs Chrome/Firefox WebM cleanly & match file extension!
        const mimeCandidates = [
            'video/webm;codecs=vp9',
            'video/webm;codecs=vp8',
            'video/webm',
            'video/mp4;codecs=avc1.42E01E',
            'video/mp4'
        ];
        const mimeType = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
        const isMp4 = mimeType.includes('mp4');
        const ext = isMp4 ? 'mp4' : 'webm';

        stream = compCvs.captureStream(30);
        recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 4500000 } : { videoBitsPerSecond: 4500000 });
        const chunks = [];
        recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
        const recDonePromise = new Promise((resolve) => {
            recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || (isMp4 ? 'video/mp4' : 'video/webm') }));
        });

        const totalLayers = getTotalLayerCount(true);
        const metrics = computePrintMetrics();
        const effMaxZ = (typeof getEffectiveMaxReliefZ === 'function' ? getEffectiveMaxReliefZ() : config.maxRelief).toFixed(2);
        const isFreeUser = !window.isPremiumUser;
        const isFlat = (!config.topography || config.topography === 'flat');
        const wMm = Math.max(40, config.width || 140);
        const hMm = Math.max(40, config.height || 140);
        const baseRadius = Math.max(wMm, hMm) * 1.95;
        controls.maxDistance = Math.max(savedMaxDist || 1200, baseRadius * 2.5);

        const swapSchedule = filaments.map((f, idx) => {
            const { startLayer, startZ } = getSlotStartZAndLayer(idx);
            return { idx, name: f.name, color: f.color, startLayer, startZ };
        });

        recorder.start();
        const totalFrames = 195;
        const buildEndFrame = 120;
        const orbitEndFrame = 175;

        for (let frame = 0; frame < totalFrames; frame++) {
            if (_cancelTimelapseFlag) break;
            const prog = frame / (totalFrames - 1);
            let activeLayer = totalLayers;
            let activeFil = swapSchedule[swapSchedule.length - 1];

            if (isMorphMode && isFlat && reliefMesh) {
                // Viral Photo -> 3D Extrude Morph animation!
                if (frame === 0) resetSlicerSimulation();
                if (frame <= buildEndFrame) {
                    const t = frame / buildEndFrame;
                    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
                    const zScale = 0.03 + ease * 0.97;
                    reliefMesh.scale.set(1, 1, zScale);
                    if (frameMesh) frameMesh.scale.set(1, 1, zScale);
                    activeLayer = Math.max(1, Math.min(totalLayers, Math.round(1 + ease * (totalLayers - 1))));
                    activeFil = swapSchedule[Math.min(swapSchedule.length - 1, Math.floor(ease * swapSchedule.length))];
                    const tiltY = -baseRadius * 0.58 * ease;
                    const ang = Math.sin(ease * Math.PI) * 0.34;
                    camera.position.set(Math.sin(ang) * baseRadius * 0.45, tiltY, Math.cos(ang) * baseRadius * (1.05 - ease * 0.13));
                    camera.lookAt(0, 0, 1.2 * zScale);
                    config.rakingLightAngle = Math.round((savedAz + ease * 110) % 360);
                    config.rakingLightElevation = Math.round(52 - ease * 26);
                    updateRakingLightPosition();
                } else {
                    reliefMesh.scale.set(1, 1, 1);
                    if (frameMesh) frameMesh.scale.set(1, 1, 1);
                    const t = (frame - buildEndFrame) / Math.max(1, totalFrames - 1 - buildEndFrame);
                    const ang = Math.sin(t * Math.PI * 1.5) * 0.30;
                    camera.position.set(Math.sin(ang) * baseRadius * 0.42, -baseRadius * (0.52 - t * 0.28), Math.cos(ang) * baseRadius * 0.96);
                    camera.lookAt(0, 0, 1.2);
                }
            } else if (frame <= buildEndFrame) {
                const t = frame / buildEndFrame;
                activeLayer = Math.max(1, Math.min(totalLayers, Math.round(1 + t * (totalLayers - 1))));
                updateSlicerSimulation(activeLayer);
                if (isFlat) {
                    for (let k = swapSchedule.length - 1; k >= 0; k--) {
                        if (activeLayer >= swapSchedule[k].startLayer) { activeFil = swapSchedule[k]; break; }
                    }
                } else {
                    activeFil = swapSchedule[Math.min(swapSchedule.length - 1, Math.floor(t * swapSchedule.length))];
                }
                const ang = -0.32 + t * 0.64;
                if (isFlat) {
                    camera.position.set(Math.sin(ang) * baseRadius * 0.48, -baseRadius * 0.56, Math.cos(ang) * baseRadius * 0.92);
                    camera.lookAt(0, 0, 1.2);
                } else {
                    // Curved lamps stand upright on Y-axis: orbit horizontally so lamp is never seen from underneath!
                    const orbitAng = t * Math.PI * 1.4;
                    camera.position.set(Math.sin(orbitAng) * baseRadius * 0.85, baseRadius * 0.16, Math.cos(orbitAng) * baseRadius * 0.85);
                    camera.lookAt(0, 0, 0);
                }
            } else if (frame <= orbitEndFrame) {
                if (frame === buildEndFrame + 1) resetSlicerSimulation();
                const t = (frame - buildEndFrame) / (orbitEndFrame - buildEndFrame);
                if (isFlat) {
                    const ang = 0.32 - Math.sin(t * Math.PI) * 0.68;
                    camera.position.set(Math.sin(ang) * baseRadius * 0.45, -baseRadius * (0.56 - t * 0.36), Math.cos(ang) * baseRadius * 0.96);
                    camera.lookAt(0, 0, 1.2);
                } else {
                    const orbitAng = Math.PI * 1.4 + t * Math.PI * 0.6;
                    camera.position.set(Math.sin(orbitAng) * baseRadius * 0.85, baseRadius * 0.12, Math.cos(orbitAng) * baseRadius * 0.85);
                    camera.lookAt(0, 0, 0);
                }
                config.rakingLightAngle = Math.round((savedAz + t * 140) % 360);
                config.rakingLightElevation = 28;
                updateRakingLightPosition();
            } else {
                if (isFlat) {
                    camera.position.set(0, -baseRadius * 0.22, baseRadius * 0.98);
                    camera.lookAt(0, 0, 1.2);
                } else {
                    camera.position.set(0, baseRadius * 0.12, baseRadius * 0.88);
                    camera.lookAt(0, 0, 0);
                }
            }

            renderer.render(scene, camera);

            const grad = ctx.createLinearGradient(0, 0, 0, outH);
            grad.addColorStop(0, '#070b14');
            grad.addColorStop(0.5, '#0c1324');
            grad.addColorStop(1, '#050810');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, outW, outH);

            const glCvs = renderer.domElement;
            const stagePad = isVertical ? 36 : 42;
            const stageTop = isVertical ? 150 : 92;
            const stageBot = isVertical ? 230 : 120;
            const availW = outW - stagePad * 2;
            const availH = outH - stageTop - stageBot;
            const scale = Math.min(availW / Math.max(1, glCvs.width), availH / Math.max(1, glCvs.height));
            const dw = glCvs.width * scale;
            const dh = glCvs.height * scale;
            ctx.drawImage(glCvs, (outW - dw) * 0.5, stageTop + (availH - dh) * 0.5, dw, dh);

            ctx.fillStyle = '#38bdf8';
            ctx.font = '800 26px Outfit, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(isFr ? 'PEINTURE FILAMENT 3D' : '3D FILAMENT PAINTING', outW * 0.5, isVertical ? 68 : 44);

            const pillW = Math.min(outW - 72, 520);
            const pillH = 44;
            const pillX = (outW - pillW) * 0.5;
            const pillY = isVertical ? 90 : 58;
            drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 22);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.fillStyle = activeFil ? activeFil.color : '#38bdf8';
            ctx.beginPath();
            ctx.arc(pillX + 24, pillY + pillH * 0.5, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.fillStyle = '#f8fafc';
            ctx.font = '700 18px Inter, system-ui, sans-serif';
            ctx.textAlign = 'left';
            const statusStr = frame <= buildEndFrame
                ? `${isFr ? 'Couche' : 'Layer'} ${activeLayer}/${totalLayers}  •  ${(activeFil?.name || '').slice(0, 24)}`
                : `${isFr ? 'Relief 3D Complet' : 'Complete 3D Relief'}  •  ${config.width}×${config.height}mm (${metrics.totalGrams}g)`;
            ctx.fillText(statusStr, pillX + 44, pillY + pillH * 0.5 + 6, pillW - 56);

            const swY = outH - (isVertical ? 148 : 88);
            const swGap = 8;
            const swSize = Math.min(46, Math.max(16, Math.floor((outW - 110) / Math.max(1, filaments.length)) - swGap));
            const totalSwW = filaments.length * (swSize + swGap) - swGap;
            let sx = (outW - totalSwW) * 0.5;
            filaments.forEach((f, idx) => {
                drawRoundedRectPath(ctx, sx, swY, swSize, 22, 6);
                ctx.fillStyle = f.color;
                ctx.fill();
                ctx.strokeStyle = (activeFil && activeFil.idx === idx && frame <= buildEndFrame) ? '#38bdf8' : 'rgba(255,255,255,0.35)';
                ctx.lineWidth = (activeFil && activeFil.idx === idx && frame <= buildEndFrame) ? 3 : 1;
                ctx.stroke();
                sx += swSize + swGap;
            });

            ctx.textAlign = 'center';
            ctx.fillStyle = '#94a3b8';
            ctx.font = '600 16px Inter, system-ui, sans-serif';
            ctx.fillText(`${config.width}×${config.height}×${effMaxZ}mm  •  ${config.layerHeight}mm  •  ${filaments.length} ${isFr ? 'Bobines' : 'Spools'}`, outW * 0.5, outH - (isVertical ? 94 : 44), outW - 40);

            if (isFreeUser) {
                ctx.fillStyle = '#38bdf8';
                ctx.font = '700 18px Outfit, system-ui, sans-serif';
                ctx.fillText(isFr ? 'Créé avec Studios-Pro.com' : 'Created with Studios-Pro.com', outW * 0.5, outH - (isVertical ? 48 : 18));
            }

            if (pBar) pBar.style.width = `${Math.round(8 + prog * 88)}%`;
            if (pText && frame % 12 === 0) {
                pText.innerText = isFr
                    ? `Enregistrement Time-Lapse (${Math.round(prog * 100)}%)...`
                    : `Recording Time-Lapse Reel (${Math.round(prog * 100)}%)...`;
            }
            await new Promise(r => setTimeout(r, 33));
        }

        if (recorder && recorder.state !== 'inactive') recorder.stop();
        const videoBlob = await recDonePromise;
        if (_cancelTimelapseFlag) {
            showToast(isFr ? 'Time-Lapse annulé.' : 'Time-Lapse cancelled.');
        } else if (videoBlob && videoBlob.size > 1000) {
            const tag = isVertical ? '9x16_Reels' : '1x1_Square';
            downloadFileDirect(videoBlob, `StudiosPro_LayerBuild_${tag}_${Date.now()}.${ext}`);
            showToast(isFr
                ? `🎬 Vidéo Time-Lapse (.${ext}) téléchargée ! Prête pour TikTok / Reels / Etsy.`
                : `🎬 Layer-Build Time-Lapse (.${ext}) downloaded! Ready for TikTok / Reels / Etsy.`);
            closeAllModals();
        } else {
            throw new Error('Empty recording');
        }
    } catch (err) {
        console.error('Time-lapse recording failed:', err);
        showToast(isFr ? '⚠️ Erreur lors de la génération vidéo.' : '⚠️ Time-lapse recording error.');
    } finally {
        if (recorder && recorder.state !== 'inactive') { try { recorder.stop(); } catch (_) {} }
        if (stream) { try { stream.getTracks().forEach(t => t.stop()); } catch (_) {} }
        compCvs.width = 0; compCvs.height = 0;
        controls.enabled = savedCtrlEnabled;
        controls.maxDistance = savedMaxDist;
        camera.position.copy(savedPos);
        controls.target.copy(savedTarget);
        controls.update();
        config.rakingLightAngle = savedAz;
        config.rakingLightElevation = savedEl;
        updateRakingLightPosition();
        if (reliefMesh) reliefMesh.scale.set(1, 1, 1);
        if (frameMesh) frameMesh.scale.set(1, 1, 1);
        if (hadDiag) {
            isOverhangWarning = prevO; isZebraExposure = prevZ; isNozzleInspectMode = prevN; isDeltaEHeatmap = prevD;
            generate3DReliefMesh();
        }
        if (wasSimActive) updateSlicerSimulation(savedLayer);
        else resetSlicerSimulation();
        if (wasCrossActive && typeof syncCrossSectionCutaway === 'function') syncCrossSectionCutaway();
        if (typeof printBedGroup !== 'undefined' && printBedGroup && prevBedVis !== null) printBedGroup.visible = prevBedVis;
        if (typeof crossSectionLineMesh !== 'undefined' && crossSectionLineMesh && prevCrossVis !== null) crossSectionLineMesh.visible = prevCrossVis;
        if (typeof swapLaserPlaneMesh !== 'undefined' && swapLaserPlaneMesh && prevLaserVis !== null) swapLaserPlaneMesh.visible = prevLaserVis;
        renderer.render(scene, camera);
        _isRecordingTimelapse = false;
        _cancelTimelapseFlag = false;
        if (pBox) pBox.style.display = 'none';
    }
}

