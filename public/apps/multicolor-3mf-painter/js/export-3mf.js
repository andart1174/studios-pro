// ==========================================
// 3MF / BAMBU NATIVE / STL / OBJ / WATERTIGHT SPLITTER & AR EXPORT
// ==========================================

class XmlChunkBuilder {
    constructor() {
        this.chunks = [];
    }
    push(str) {
        this.chunks.push(str);
    }
    toString() {
        return this.chunks.join('');
    }
}

function escapeXml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function downloadBlob(blob, filename, bypassPaywall = false) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    if (bypassPaywall) a.dataset.bypassed = 'true';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
    }, 60000);
}

/**
 * Weld duplicated non-indexed BufferGeometry vertices into a clean indexed mesh,
 * convert Three.js Y-up (x, y, z) to CAD Z-up (x, -z, y) with minZ=0 and centered XY,
 * and drop degenerate zero-area triangles.
 */
function weldGeometryAndColors(geom, triColors, convertYUpToZUp = true) {
    const pos = geom.attributes.position;
    const rawTriCount = Math.floor(pos.count / 3);

    const rawCoords = new Float64Array(pos.count * 3);
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const cx = x;
        const cy = convertYUpToZUp ? -z : y;
        const cz = convertYUpToZUp ? y : z;
        rawCoords[i * 3] = cx;
        rawCoords[i * 3 + 1] = cy;
        rawCoords[i * 3 + 2] = cz;
        if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
        if (cz < minZ) minZ = cz; if (cz > maxZ) maxZ = cz;
    }

    const offsetX = convertYUpToZUp ? -((minX + maxX) * 0.5) : 0;
    const offsetY = convertYUpToZUp ? -((minY + maxY) * 0.5) : 0;
    const offsetZ = convertYUpToZUp ? -minZ : 0;

    const vertMap = new Map();
    const vertices = []; // Flat array [x, y, z, ...] or tuples
    const triangles = [];

    const quantize = (v) => {
        const q = Math.round(v * 1000);
        return q === 0 ? 0 : q;
    };

    const getVertexIndex = (px, py, pz) => {
        const qx = quantize(px);
        const qy = quantize(py);
        const qz = quantize(pz);
        const key = `${qx},${qy},${qz}`;
        let idx = vertMap.get(key);
        if (idx === undefined) {
            idx = vertices.length;
            vertices.push([px, py, pz]);
            vertMap.set(key, idx);
        }
        return idx;
    };

    for (let t = 0; t < rawTriCount; t++) {
        const i3 = t * 3;
        const v1 = getVertexIndex(
            rawCoords[i3 * 3] + offsetX,
            rawCoords[i3 * 3 + 1] + offsetY,
            rawCoords[i3 * 3 + 2] + offsetZ
        );
        const v2 = getVertexIndex(
            rawCoords[(i3 + 1) * 3] + offsetX,
            rawCoords[(i3 + 1) * 3 + 1] + offsetY,
            rawCoords[(i3 + 1) * 3 + 2] + offsetZ
        );
        const v3 = getVertexIndex(
            rawCoords[(i3 + 2) * 3] + offsetX,
            rawCoords[(i3 + 2) * 3 + 1] + offsetY,
            rawCoords[(i3 + 2) * 3 + 2] + offsetZ
        );
        if (v1 === v2 || v2 === v3 || v3 === v1) continue;

        const a = vertices[v1], b = vertices[v2], c = vertices[v3];
        const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
        const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
        const nx = aby * acz - abz * acy;
        const ny = abz * acx - abx * acz;
        const nz = abx * acy - aby * acx;
        if (nx * nx + ny * ny + nz * nz < 1e-14) continue;

        const slot = triColors ? (triColors[t] || 0) : 0;
        triangles.push({ v1, v2, v3, slot });
    }

    return {
        vertices,
        triangles,
        bounds: {
            minX: minX + offsetX, maxX: maxX + offsetX,
            minY: minY + offsetY, maxY: maxY + offsetY,
            minZ: minZ + offsetZ, maxZ: maxZ + offsetZ
        }
    };
}

// Clean offscreen 512x512 thumbnail capture (strips grid/bed/copies/heatmap/preflight/Z-slice -> ~40KB crisp PNG!)
async function renderCleanModelThumbnailBlob(size = 512) {
    try {
        if (!renderer || !scene || !camera || !currentMesh) return null;
        const hidden = [];
        const hide = (obj) => { if (obj && obj.visible) { hidden.push(obj); obj.visible = false; } };
        hide(typeof brushHelperRing !== 'undefined' ? brushHelperRing : null);
        hide(typeof mirrorBrushHelperRing !== 'undefined' ? mirrorBrushHelperRing : null);
        hide(typeof gridHelper !== 'undefined' ? gridHelper : null);
        hide(typeof bedOutline !== 'undefined' ? bedOutline : null);
        hide(typeof virtualBedGroup !== 'undefined' ? virtualBedGroup : null);
        hide(typeof multiCopyGroup !== 'undefined' ? multiCopyGroup : null);
        hide(typeof mirrorPlaneHelper !== 'undefined' ? mirrorPlaneHelper : null);
        hide(typeof tapePreviewGroup !== 'undefined' ? tapePreviewGroup : null);
        hide(typeof linePreviewLine !== 'undefined' ? linePreviewLine : null);
        hide(typeof explodedPreviewGroup !== 'undefined' ? explodedPreviewGroup : null);
        if (typeof setV6HelpersVisible === 'function') setV6HelpersVisible(false);

        const prevHeatmap = typeof isShowingPurgeHeatmap !== 'undefined' && isShowingPurgeHeatmap;
        const prevPreflight = typeof activePreflightMode !== 'undefined' ? activePreflightMode : 'none';
        const prevSolo = typeof soloSlotIndex !== 'undefined' ? soloSlotIndex : -1;
        const prevClip = currentMesh.material ? currentMesh.material.clippingPlanes : null;

        let needColorRestore = false;
        if (prevHeatmap || prevPreflight !== 'none' || prevSolo >= 0) {
            if (typeof isShowingPurgeHeatmap !== 'undefined') isShowingPurgeHeatmap = false;
            if (typeof soloSlotIndex !== 'undefined') soloSlotIndex = -1;
            if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors(undefined, undefined, true);
            needColorRestore = true;
        }
        if (currentMesh.material && prevClip) {
            currentMesh.material.clippingPlanes = null;
            currentMesh.material.needsUpdate = true;
        }

        const prevSize = new THREE.Vector2();
        renderer.getSize(prevSize);
        const prevAspect = camera.aspect;
        const prevPR = renderer.getPixelRatio();

        let b64 = null;
        try {
            renderer.setPixelRatio(1);
            renderer.setSize(size, size, false);
            camera.aspect = 1.0;
            camera.updateProjectionMatrix();
            renderer.render(scene, camera);
            const dataUrl = renderer.domElement.toDataURL('image/png');
            const idx = dataUrl.indexOf('base64,');
            b64 = idx >= 0 ? dataUrl.slice(idx + 7) : null;
        } finally {
            renderer.setPixelRatio(prevPR);
            renderer.setSize(prevSize.x, prevSize.y, false);
            camera.aspect = prevAspect;
            camera.updateProjectionMatrix();
            hidden.forEach(o => { o.visible = true; });
            if (typeof setV6HelpersVisible === 'function') setV6HelpersVisible(true);
            if (currentMesh.material && prevClip) {
                currentMesh.material.clippingPlanes = prevClip;
                currentMesh.material.needsUpdate = true;
            }
            if (needColorRestore) {
                if (typeof soloSlotIndex !== 'undefined') soloSlotIndex = prevSolo;
                if (prevHeatmap && typeof togglePurgeHeatmap === 'function') {
                    isShowingPurgeHeatmap = false; togglePurgeHeatmap(true);
                } else if (prevPreflight !== 'none' && typeof setPreflightMode === 'function') {
                    activePreflightMode = 'none'; setPreflightMode(prevPreflight, true);
                } else if (typeof updateMeshVisualColors === 'function') {
                    updateMeshVisualColors(undefined, undefined, true);
                }
            }
            renderer.render(scene, camera);
        }
        return b64;
    } catch (_) {
        return null;
    }
}

function createBinarySTL(triList, vertices) {
    const triCount = triList.length;
    const buffer = new ArrayBuffer(84 + triCount * 50);
    const view = new DataView(buffer);
    const headerStr = 'Studios-Pro MultiColor 3MF Painter Binary STL';
    for (let i = 0; i < Math.min(80, headerStr.length); i++) {
        view.setUint8(i, headerStr.charCodeAt(i));
    }
    view.setUint32(80, triCount, true);

    let offset = 84;
    for (let i = 0; i < triCount; i++) {
        const tri = triList[i];
        const a = vertices[tri.v1];
        const b = vertices[tri.v2];
        const c = vertices[tri.v3];

        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz);
        if (len > 1e-12) { nx /= len; ny /= len; nz /= len; } else { nx = 0; ny = 0; nz = 1; }

        view.setFloat32(offset, nx, true);
        view.setFloat32(offset + 4, ny, true);
        view.setFloat32(offset + 8, nz, true);

        view.setFloat32(offset + 12, a[0], true);
        view.setFloat32(offset + 16, a[1], true);
        view.setFloat32(offset + 20, a[2], true);

        view.setFloat32(offset + 24, b[0], true);
        view.setFloat32(offset + 28, b[1], true);
        view.setFloat32(offset + 32, b[2], true);

        view.setFloat32(offset + 36, c[0], true);
        view.setFloat32(offset + 40, c[1], true);
        view.setFloat32(offset + 44, c[2], true);

        view.setUint16(offset + 48, 0, true);
        offset += 50;
    }
    return new Blob([buffer], { type: 'application/octet-stream' });
}

function openExportModal() {
    const modal = document.getElementById('export-modal');
    if (!modal) return;
    modal.classList.add('open');
    if (typeof refreshIcons === 'function') refreshIcons();
}

function closeExportModal() {
    const modal = document.getElementById('export-modal');
    if (modal) modal.classList.remove('open');
}

// ==========================================
// 1. NATIVE BAMBU STUDIO / ORCASLICER / PRUSASLICER 3MF
// (Unique IDs + paint_color + slic3rpe:mmu_segmentation + Flush Matrix + Multi-Copy Plate)
// ==========================================

function _getExportBedAndOffsets() {
    const bed = (typeof getActivePrintBedDims === 'function')
        ? getActivePrintBedDims()
        : { w: 256, d: 256, printerModel: 'Bambu Lab X1 Carbon' };
    const offsets = (typeof getMultiCopyPlateOffsets === 'function')
        ? getMultiCopyPlateOffsets()
        : [{ x: 0, y: 0 }];
    return {
        bedW: bed.w || 256,
        bedD: bed.d || 256,
        printerModel: bed.printerModel || 'Bambu Lab X1 Carbon',
        offsets: (Array.isArray(offsets) && offsets.length > 0) ? offsets : [{ x: 0, y: 0 }]
    };
}

function _buildProjectSettingsJson(slots, printerModel, analysis = null) {
    const mapSlicerType = (rawType) => {
        const tStr = String(rawType || 'PLA').toUpperCase();
        if (tStr.includes('PETG')) return 'PETG';
        if (tStr.includes('ABS')) return 'ABS';
        if (tStr.includes('ASA')) return 'ASA';
        if (tStr.includes('TPU')) return 'TPU';
        return 'PLA';
    };
    const modelTag = String(printerModel || 'Bambu Lab X1 Carbon').toLowerCase();
    const profileSuffix = modelTag.includes('a1 mini') ? '@BBL A1M'
        : (modelTag.includes('a1') ? '@BBL A1'
        : (modelTag.includes('p1') ? '@BBL P1P' : '@BBL X1C'));

    const mapSettingsId = (rawType) => {
        const tStr = String(rawType || 'PLA').toUpperCase();
        if (tStr.includes('PETG')) return `Generic PETG ${profileSuffix}`;
        if (tStr.includes('ABS')) return `Generic ABS ${profileSuffix}`;
        if (tStr.includes('ASA')) return `Generic ASA ${profileSuffix}`;
        if (tStr.includes('TPU')) return `Generic TPU ${profileSuffix}`;
        if (tStr.includes('SILK')) return `Bambu PLA Silk ${profileSuffix}`;
        if (tStr.includes('MATTE')) return `Bambu PLA Matte ${profileSuffix}`;
        if (tStr.includes('SUPPORT') || tStr.includes('PVA')) return `Bambu Support For PLA ${profileSuffix}`;
        return `Bambu PLA Basic ${profileSuffix}`;
    };

    const n = slots.length;
    const cfg = {
        version: '01.09.03.50',
        from: 'User',
        nozzle_diameter: ['0.4'],
        filament_colour: slots.map(s => (s.color || '#FFFFFF').toUpperCase()),
        filament_type: slots.map(s => mapSlicerType(s.type)),
        filament_settings_id: slots.map(s => mapSettingsId(s.type)),
        filament_vendor: slots.map(s => s.brand || 'Generic'),
        printer_model: printerModel || 'Bambu Lab X1 Carbon',
        enable_prime_tower: '1',
        flush_volumes_vector: Array.from({ length: n * 2 }, () => '140')
    };

    // Export UNSCALED base flush_volumes_matrix so Bambu/Orca apply flush_multiplier & flush_into_infill ONCE (no double-scaling!)
    if (typeof getBambuFlushMatrixFlatArray === 'function') {
        const flatMatrix = getBambuFlushMatrixFlatArray(n, /*unscaledBase=*/true);
        if (Array.isArray(flatMatrix) && flatMatrix.length === n * n) {
            cfg.flush_volumes_matrix = flatMatrix;
        }
    }
    if (typeof getFlushSettingsForSlicer === 'function') {
        const fs = getFlushSettingsForSlicer();
        if (fs) {
            cfg.flush_multiplier = String(fs.multiplier ?? 1.0);
            cfg.flush_into_infill = fs.flushIntoInfill ? '1' : '0';
        }
    }
    return JSON.stringify(cfg, null, 2);
}

// Native PrusaSlicer 2.7/2.8/2.9 MMU3 / XL Config (loads colors, extruder count, nozzle_diameter & wiping volumes automatically!)
function _buildPrusaSlicerConfig(slots) {
    const n = Math.max(1, slots.length);
    const colors = slots.map(s => (s.color || '#FFFFFF').toUpperCase()).join(';');
    const nozzles = Array.from({ length: n }, () => '0.4').join(',');
    const types = slots.map(s => {
        const t = String(s.type || 'PLA').toUpperCase();
        if (t.includes('PETG')) return 'PETG';
        if (t.includes('ABS')) return 'ABS';
        if (t.includes('ASA')) return 'ASA';
        if (t.includes('TPU')) return 'TPU';
        if (t.includes('PVA') || t.includes('SUPPORT')) return 'PVA';
        return 'PLA';
    }).join(';');
    let flatMatrix = '0';
    if (n > 1) {
        flatMatrix = (typeof getBambuFlushMatrixFlatArray === 'function')
            ? getBambuFlushMatrixFlatArray(n, false).join(',')
            : Array.from({ length: n * n }, (_, i) => ((Math.floor(i / n) === (i % n)) ? '0' : '240')).join(',');
    }
    const wipeVec = Array.from({ length: n * 2 }, () => '140').join(',');

    return [
        '; generated by PrusaSlicer 2.8.0+studios-pro on ' + new Date().toISOString().slice(0, 10),
        'printer_technology = FFF',
        `nozzle_diameter = ${nozzles}`,
        `extruder_colour = ${colors}`,
        `filament_colour = ${colors}`,
        `filament_type = ${types}`,
        `wiping_volumes_matrix = ${flatMatrix}`,
        `wiping_volumes_extruders = ${wipeVec}`,
        `wipe_tower = ${n > 1 ? 1 : 0}`,
        `single_extruder_multi_material = ${n > 1 ? 1 : 0}`
    ].join('\n') + '\n';
}

function _makeUuid3MF(seed) {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    const r = (Math.random() * 0xFFFFFFFF) >>> 0;
    const h = (n) => (((n ^ r) >>> 0).toString(16).padStart(8, '0'));
    return `${h(seed * 2654435761)}-${h(seed * 1597334677).slice(0, 4)}-4${h(seed * 3812015801).slice(0, 3)}-a${h(seed * 2246822519).slice(0, 3)}-${h(seed * 3266489917)}${h(seed * 668265263).slice(0, 4)}`;
}

async function buildBambu3MFBlob(geom, triColors, slots, options = {}) {
    const welded = weldGeometryAndColors(geom, triColors, true);
    const activeIndices = [];
    const slotUsed = new Uint8Array(slots.length);
    for (let i = 0; i < welded.triangles.length; i++) {
        const s = welded.triangles[i].slot;
        if (s >= 0 && s < slots.length) slotUsed[s] = 1;
    }
    for (let s = 0; s < slots.length; s++) {
        if (slotUsed[s] || s === 0) activeIndices.push(s);
    }

    const slotToMatIdx = new Map();
    activeIndices.forEach((s, idx) => slotToMatIdx.set(s, idx));

    const plateInfo = _getExportBedAndOffsets();
    const copyOffsets = options.singleCopy ? [{ x: 0, y: 0 }] : plateInfo.offsets;
    const centerX = plateInfo.bedW * 0.5;
    const centerY = plateInfo.bedD * 0.5;

    const objUuid = _makeUuid3MF(101);
    const asmUuid = _makeUuid3MF(202);
    const buildUuid = _makeUuid3MF(303);

    // 1. Sub-model 3D/Objects/object_1.model (3MF Core Spec §4.1.1 compliant: unique basematerials id="10" vs object id="1"!)
    const objXb = new XmlChunkBuilder();
    objXb.push(`<?xml version="1.0" encoding="UTF-8"?>\n`);
    objXb.push(`<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n`);
    objXb.push(`  <metadata name="BambuStudio:3mfVersion">1</metadata>\n`);
    objXb.push(`  <resources>\n`);
    objXb.push(`    <basematerials id="10">\n`);
    for (const s of activeIndices) {
        const slot = slots[s];
        const hex = (slot.color || '#FFFFFF').toUpperCase();
        objXb.push(`      <base name="${escapeXml(slot.name || `Slot ${s + 1}`)}" displaycolor="${hex}FF"/>\n`);
    }
    objXb.push(`    </basematerials>\n`);
    objXb.push(`    <object id="1" p:UUID="${objUuid}" type="model" name="PaintedMesh">\n`);
    objXb.push(`      <mesh>\n        <vertices>\n`);
    for (let i = 0; i < welded.vertices.length; i++) {
        const v = welded.vertices[i];
        objXb.push(`          <vertex x="${v[0].toFixed(4)}" y="${v[1].toFixed(4)}" z="${v[2].toFixed(4)}"/>\n`);
    }
    objXb.push(`        </vertices>\n        <triangles>\n`);
    const maxSlotIdx = Math.max(0, slots.length - 1);
    for (let i = 0; i < welded.triangles.length; i++) {
        const t = welded.triangles[i];
        const safeSlot = Math.max(0, Math.min(maxSlotIdx, t.slot || 0));
        const matIdx = slotToMatIdx.get(safeSlot) ?? 0;
        const code = typeof encodeBambuPaintColor === 'function'
            ? encodeBambuPaintColor(safeSlot)
            : (safeSlot <= 0 ? null : (safeSlot === 1 ? '8' : (safeSlot - 2).toString(16).toUpperCase() + 'C'));
        if (!code) {
            objXb.push(`          <triangle v1="${t.v1}" v2="${t.v2}" v3="${t.v3}" pid="10" p1="${matIdx}"/>\n`);
        } else {
            objXb.push(`          <triangle v1="${t.v1}" v2="${t.v2}" v3="${t.v3}" pid="10" p1="${matIdx}" paint_color="${code}" slic3rpe:mmu_segmentation="${code}"/>\n`);
        }
    }
    objXb.push(`        </triangles>\n      </mesh>\n    </object>\n  </resources>\n  <build/>\n</model>\n`);

    // 2. Root 3D/3dmodel.model referencing /3D/Objects/object_1.model via Production Extension component
    const rootXb = new XmlChunkBuilder();
    rootXb.push(`<?xml version="1.0" encoding="UTF-8"?>\n`);
    rootXb.push(`<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n`);
    rootXb.push(`  <metadata name="Application">BambuStudio-01.09.03.50</metadata>\n`);
    rootXb.push(`  <metadata name="Designer">Studios-Pro MultiColor 3MF Painter v5.0</metadata>\n`);
    rootXb.push(`  <metadata name="BambuStudio:3mfVersion">1</metadata>\n`);
    rootXb.push(`  <metadata name="StudiosPro:UpAxis">Z</metadata>\n`);
    rootXb.push(`  <resources>\n`);
    rootXb.push(`    <basematerials id="10">\n`);
    for (const s of activeIndices) {
        const slot = slots[s];
        const hex = (slot.color || '#FFFFFF').toUpperCase();
        rootXb.push(`      <base name="${escapeXml(slot.name || `Slot ${s + 1}`)}" displaycolor="${hex}FF"/>\n`);
    }
    rootXb.push(`    </basematerials>\n`);
    rootXb.push(`    <object id="2" p:UUID="${asmUuid}" type="model" name="StudiosPro_Painted_Model">\n`);
    rootXb.push(`      <components>\n`);
    rootXb.push(`        <component p:path="/3D/Objects/object_1.model" objectid="1" p:UUID="${_makeUuid3MF(404)}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>\n`);
    rootXb.push(`      </components>\n`);
    rootXb.push(`    </object>\n`);
    rootXb.push(`  </resources>\n`);
    rootXb.push(`  <build p:UUID="${buildUuid}">\n`);
    copyOffsets.forEach((off, idx) => {
        const tx = (centerX + (off.x || 0)).toFixed(4);
        const ty = (centerY + (off.y || 0)).toFixed(4);
        rootXb.push(`    <item objectid="2" p:UUID="${_makeUuid3MF(500 + idx)}" transform="1 0 0 0 1 0 0 0 1 ${tx} ${ty} 0" printable="1"/>\n`);
    });
    rootXb.push(`  </build>\n`);
    rootXb.push(`</model>\n`);

    const instancesXml = copyOffsets.map((_, idx) => `    <model_instance>
      <metadata key="object_id" value="2"/>
      <metadata key="instance_id" value="${idx}"/>
      <metadata key="identify_id" value="${idx + 1}"/>
    </model_instance>`).join('\n');

    const modelSettingsXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="2">
    <metadata key="name" value="StudiosPro_Painted_Model"/>
    <metadata key="extruder" value="1"/>
    <part id="1" subtype="normal_part">
      <metadata key="name" value="PaintedMesh"/>
      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>
      <metadata key="extruder" value="1"/>
    </part>
  </object>
  <plate>
    <metadata key="plater_id" value="1"/>
    <metadata key="plater_name" value="plate_1"/>
    <metadata key="thumbnail_file" value="Metadata/plate_1.png"/>
${instancesXml}
  </plate>
</config>
`;

    const prusaModelConfigXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="2" instances_count="${copyOffsets.length}">
    <metadata type="object" key="name" value="StudiosPro_Painted_Model"/>
    <metadata type="object" key="extruder" value="1"/>
    <volume firstid="0" lastid="${Math.max(0, welded.triangles.length - 1)}">
      <metadata type="volume" key="name" value="PaintedMesh"/>
      <metadata type="volume" key="extruder" value="1"/>
    </volume>
  </object>
</config>
`;

    const curLayerH = parseFloat(document.getElementById('purge-layer-height')?.value || '0.2') || 0.2;
    const analysis = (!options.singleCopy && typeof analyzePrintForAxis === 'function')
        ? analyzePrintForAxis(0, 1, 0, curLayerH) : null;
    const projectConfigJson = _buildProjectSettingsJson(slots, plateInfo.printerModel, analysis);
    const prusaConfigTxt = _buildPrusaSlicerConfig(slots);

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="config" ContentType="text/plain"/>
</Types>`;

    const thumbB64 = (options.preRenderedThumb !== undefined)
        ? options.preRenderedThumb
        : await renderCleanModelThumbnailBlob(512);

    const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
  ${thumbB64 ? '<Relationship Target="/Metadata/plate_1.png" Id="rel-2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>' : ''}
</Relationships>`;

    const modelRelsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/Objects/object_1.model" Id="rel-obj-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`;

    const zip = new JSZip();
    zip.file('[Content_Types].xml', contentTypesXml);
    zip.file('_rels/.rels', relsXml);
    zip.file('3D/_rels/3dmodel.model.rels', modelRelsXml);
    zip.file('3D/3dmodel.model', rootXb.toString());
    zip.file('3D/Objects/object_1.model', objXb.toString());
    zip.file('Metadata/model_settings.config', modelSettingsXml);
    zip.file('Metadata/project_settings.config', projectConfigJson);
    zip.file('Metadata/Slic3r_PE.config', prusaConfigTxt);
    zip.file('Metadata/Slic3r_PE_model.config', prusaModelConfigXml);
    if (thumbB64) {
        zip.file('Metadata/plate_1.png', thumbB64, { base64: true });
    }
    return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

async function exportBambu3MF() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;
    showToast(t('exportingBambu3MF', 'Generating Bambu/Orca/Prusa Native 3MF...'));
    const blob = await buildBambu3MFBlob(currentMesh.geometry, triangleColors, filamentSlots);
    const copies = (typeof multiCopyCount === 'number' && multiCopyCount > 1) ? `_${multiCopyCount}xPlate` : '';
    downloadBlob(blob, `StudiosPro_Bambu_Prusa_Painted${copies}.3mf`);
    closeExportModal();
    showToast(t('exportedBambu3MF', 'Bambu, Orca & Prusa Native .3mf exported!'));
}

// ==========================================
// 2. WELDED MULTI-PART 3MF (SEPARATE OBJECTS PER COLOR + EXTRUDER METADATA)
// ==========================================

async function export3MF() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;
    showToast(t('exportingMulti3MF', 'Generating Multi-Part 3MF...'));
    const welded = weldGeometryAndColors(currentMesh.geometry, triangleColors, true);

    const trisBySlot = new Map();
    for (let i = 0; i < welded.triangles.length; i++) {
        const tri = welded.triangles[i];
        if (!trisBySlot.has(tri.slot)) trisBySlot.set(tri.slot, []);
        trisBySlot.get(tri.slot).push(tri);
    }

    const usedSlots = Array.from(trisBySlot.keys()).sort((a, b) => a - b);
    const xb = new XmlChunkBuilder();
    xb.push(`<?xml version="1.0" encoding="UTF-8"?>\n`);
    xb.push(`<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06">\n`);
    xb.push(`  <metadata name="Application">BambuStudio-01.09.03.50</metadata>\n`);
    xb.push(`  <metadata name="Designer">Studios-Pro MultiColor 3MF Painter v5.0</metadata>\n`);
    xb.push(`  <metadata name="BambuStudio:3mfVersion">1</metadata>\n`);
    xb.push(`  <resources>\n`);
    xb.push(`    <basematerials id="1">\n`);
    usedSlots.forEach((s) => {
        const slot = filamentSlots[s] || { color: '#FFFFFF', name: `Slot ${s + 1}` };
        xb.push(`      <base name="${escapeXml(slot.name || `Slot ${s + 1}`)}" displaycolor="${(slot.color || '#FFFFFF').toUpperCase()}FF"/>\n`);
    });
    xb.push(`    </basematerials>\n`);

    const objectIds = [];
    let openPatchDetected = false;
    usedSlots.forEach((s, matIdx) => {
        const objId = matIdx + 2;
        objectIds.push({ objId, s, name: (filamentSlots[s]?.name || `Color_${s + 1}`).replace(/[^\w\-]/g, '_') });
        const slotName = (filamentSlots[s]?.name || `Color_${s + 1}`).replace(/[^\w\-]/g, '_');
        const triList = trisBySlot.get(s);

        // Quick boundary check so user gets an honest tip if painted surfaces are open sheets
        if (!openPatchDetected && usedSlots.length > 1) {
            const he = new Set();
            for (let k = 0; k < triList.length; k++) {
                he.add(`${triList[k].v1}_${triList[k].v2}`);
                he.add(`${triList[k].v2}_${triList[k].v3}`);
                he.add(`${triList[k].v3}_${triList[k].v1}`);
            }
            for (let k = 0; k < triList.length; k++) {
                const tr = triList[k];
                if (!he.has(`${tr.v2}_${tr.v1}`) || !he.has(`${tr.v3}_${tr.v2}`) || !he.has(`${tr.v1}_${tr.v3}`)) {
                    openPatchDetected = true;
                    break;
                }
            }
        }

        const localVertMap = new Map();
        const localVerts = [];
        const getLocal = (globalV) => {
            let lv = localVertMap.get(globalV);
            if (lv === undefined) {
                lv = localVerts.length;
                localVerts.push(welded.vertices[globalV]);
                localVertMap.set(globalV, lv);
            }
            return lv;
        };

        xb.push(`    <object id="${objId}" type="model" name="Color_${s + 1}_${escapeXml(slotName)}" pid="1" pindex="${matIdx}">\n`);
        xb.push(`      <mesh>\n        <vertices>\n`);
        const mappedTris = triList.map(tr => ({
            v1: getLocal(tr.v1),
            v2: getLocal(tr.v2),
            v3: getLocal(tr.v3)
        }));
        for (let k = 0; k < localVerts.length; k++) {
            const v = localVerts[k];
            xb.push(`          <vertex x="${v[0].toFixed(4)}" y="${v[1].toFixed(4)}" z="${v[2].toFixed(4)}"/>\n`);
        }
        xb.push(`        </vertices>\n        <triangles>\n`);
        for (let k = 0; k < mappedTris.length; k++) {
            const mt = mappedTris[k];
            xb.push(`          <triangle v1="${mt.v1}" v2="${mt.v2}" v3="${mt.v3}" pid="1" p1="${matIdx}"/>\n`);
        }
        xb.push(`        </triangles>\n      </mesh>\n    </object>\n`);
    });

    const assemblyId = usedSlots.length + 10;
    const plateInfo = _getExportBedAndOffsets();
    const centerX = plateInfo.bedW * 0.5;
    const centerY = plateInfo.bedD * 0.5;

    xb.push(`    <object id="${assemblyId}" type="model" name="MultiColor_Assembly">\n      <components>\n`);
    for (const item of objectIds) {
        xb.push(`        <component objectid="${item.objId}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>\n`);
    }
    xb.push(`      </components>\n    </object>\n`);
    xb.push(`  </resources>\n  <build>\n`);
    plateInfo.offsets.forEach((off) => {
        const tx = (centerX + (off.x || 0)).toFixed(4);
        const ty = (centerY + (off.y || 0)).toFixed(4);
        xb.push(`    <item objectid="${assemblyId}" transform="1 0 0 0 1 0 0 0 1 ${tx} ${ty} 0" printable="1"/>\n`);
    });
    xb.push(`  </build>\n</model>\n`);

    const partsCfg = objectIds.map(it => `    <part id="${it.objId}" subtype="normal_part">
      <metadata key="name" value="Color_${it.s + 1}_${escapeXml(it.name)}"/>
      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>
      <metadata key="extruder" value="${it.s + 1}"/>
    </part>`).join('\n');
    const multiInstancesXml = plateInfo.offsets.map((_, idx) => `    <model_instance>
      <metadata key="object_id" value="${assemblyId}"/>
      <metadata key="instance_id" value="${idx}"/>
      <metadata key="identify_id" value="${idx + 1}"/>
    </model_instance>`).join('\n');
    const multiSettingsXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="${assemblyId}">
    <metadata key="name" value="MultiColor_Assembly"/>
    <metadata key="extruder" value="1"/>
${partsCfg}
  </object>
  <plate>
    <metadata key="plater_id" value="1"/>
    <metadata key="plater_name" value="plate_1"/>
    <metadata key="thumbnail_file" value="Metadata/plate_1.png"/>
${multiInstancesXml}
  </plate>
</config>
`;

    const prusaMultiVols = objectIds.map(it => {
        const triCnt = (trisBySlot.get(it.s) || []).length;
        return `  <object id="${it.objId}" instances_count="${plateInfo.offsets.length}">
    <metadata type="object" key="name" value="Color_${it.s + 1}_${escapeXml(it.name)}"/>
    <metadata type="object" key="extruder" value="${it.s + 1}"/>
    <volume firstid="0" lastid="${Math.max(0, triCnt - 1)}">
      <metadata type="volume" key="extruder" value="${it.s + 1}"/>
    </volume>
  </object>`;
    }).join('\n');

    const thumbB64 = await renderCleanModelThumbnailBlob(512);
    const zip = new JSZip();
    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="config" ContentType="text/plain"/></Types>`);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>${thumbB64 ? '<Relationship Target="/Metadata/plate_1.png" Id="rel-2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>' : ''}</Relationships>`);
    zip.file('3D/3dmodel.model', xb.toString());
    zip.file('Metadata/model_settings.config', multiSettingsXml);
    zip.file('Metadata/Slic3r_PE_model.config', `<?xml version="1.0" encoding="UTF-8"?>\n<config>\n${prusaMultiVols}\n</config>\n`);
    zip.file('Metadata/project_settings.config', _buildProjectSettingsJson(filamentSlots, plateInfo.printerModel));
    zip.file('Metadata/Slic3r_PE.config', _buildPrusaSlicerConfig(filamentSlots));
    if (thumbB64) zip.file('Metadata/plate_1.png', thumbB64, { base64: true });

    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    downloadBlob(blob, 'StudiosPro_MultiPart_Color.3mf');
    closeExportModal();
    if (openPatchDetected) {
        showToast(currentLang === 'fr'
            ? "3MF Multi-Pièces exporté ! (Astuce : pour surfaces peintes, préférez 3MF Natif Bambu/Prusa ou Kit Snap-Fit étanche)."
            : "Multi-Part .3mf exported! (Tip: for surface paint, Bambu/Prusa Native 3MF or Snap-Fit Kit is watertight).");
    } else {
        showToast(t('exportedMulti3MF', 'Multi-Part .3mf exported!'));
    }
}

// ==========================================
// 3. WELDED SINGLE-MESH MULTI-MATERIAL 3MF
// ==========================================

async function exportSingleMesh3MF() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;
    showToast(t('exportingSingle3MF', 'Generating Single-Mesh 3MF...'));
    const welded = weldGeometryAndColors(currentMesh.geometry, triangleColors, true);
    const plateInfo = _getExportBedAndOffsets();
    const centerX = plateInfo.bedW * 0.5;
    const centerY = plateInfo.bedD * 0.5;

    const xb = new XmlChunkBuilder();
    xb.push(`<?xml version="1.0" encoding="UTF-8"?>\n`);
    xb.push(`<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06">\n`);
    xb.push(`  <metadata name="Application">PrusaSlicer-2.8.0+studios-pro</metadata>\n`);
    xb.push(`  <metadata name="Designer">Studios-Pro MultiColor 3MF Painter v5.0</metadata>\n`);
    xb.push(`  <metadata name="BambuStudio:3mfVersion">1</metadata>\n`);
    xb.push(`  <resources>\n    <basematerials id="1">\n`);
    filamentSlots.forEach((slot, s) => {
        xb.push(`      <base name="${escapeXml(slot.name || `Slot ${s + 1}`)}" displaycolor="${(slot.color || '#FFFFFF').toUpperCase()}FF"/>\n`);
    });
    xb.push(`    </basematerials>\n    <object id="2" type="model" name="PaintedMesh">\n      <mesh>\n        <vertices>\n`);
    for (let i = 0; i < welded.vertices.length; i++) {
        const v = welded.vertices[i];
        xb.push(`          <vertex x="${v[0].toFixed(4)}" y="${v[1].toFixed(4)}" z="${v[2].toFixed(4)}"/>\n`);
    }
    xb.push(`        </vertices>\n        <triangles>\n`);
    const maxS = Math.max(0, filamentSlots.length - 1);
    for (let i = 0; i < welded.triangles.length; i++) {
        const tr = welded.triangles[i];
        const safeSlot = Math.max(0, Math.min(maxS, tr.slot || 0));
        const code = typeof encodeBambuPaintColor === 'function'
            ? encodeBambuPaintColor(safeSlot)
            : (safeSlot <= 0 ? null : (safeSlot === 1 ? '8' : (safeSlot - 2).toString(16).toUpperCase() + 'C'));
        if (code) {
            xb.push(`          <triangle v1="${tr.v1}" v2="${tr.v2}" v3="${tr.v3}" pid="1" p1="${safeSlot}" paint_color="${code}" slic3rpe:mmu_segmentation="${code}"/>\n`);
        } else {
            xb.push(`          <triangle v1="${tr.v1}" v2="${tr.v2}" v3="${tr.v3}" pid="1" p1="${safeSlot}"/>\n`);
        }
    }
    xb.push(`        </triangles>\n      </mesh>\n    </object>\n  </resources>\n  <build>\n`);
    plateInfo.offsets.forEach((off) => {
        const tx = (centerX + (off.x || 0)).toFixed(4);
        const ty = (centerY + (off.y || 0)).toFixed(4);
        xb.push(`    <item objectid="2" transform="1 0 0 0 1 0 0 0 1 ${tx} ${ty} 0" printable="1"/>\n`);
    });
    xb.push(`  </build>\n</model>\n`);

    const prusaSingleModelCfg = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="2" instances_count="${plateInfo.offsets.length}">
    <metadata type="object" key="name" value="PaintedMesh"/>
    <metadata type="object" key="extruder" value="1"/>
    <volume firstid="0" lastid="${Math.max(0, welded.triangles.length - 1)}">
      <metadata type="volume" key="name" value="PaintedMesh"/>
      <metadata type="volume" key="extruder" value="1"/>
    </volume>
  </object>
</config>
`;
    const thumbB64 = await renderCleanModelThumbnailBlob(512);
    const zip = new JSZip();
    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="config" ContentType="text/plain"/></Types>`);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>${thumbB64 ? '<Relationship Target="/Metadata/plate_1.png" Id="rel-2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>' : ''}</Relationships>`);
    zip.file('3D/3dmodel.model', xb.toString());
    zip.file('Metadata/project_settings.config', _buildProjectSettingsJson(filamentSlots, plateInfo.printerModel));
    zip.file('Metadata/Slic3r_PE.config', _buildPrusaSlicerConfig(filamentSlots));
    zip.file('Metadata/Slic3r_PE_model.config', prusaSingleModelCfg);
    if (thumbB64) zip.file('Metadata/plate_1.png', thumbB64, { base64: true });

    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    downloadBlob(blob, 'StudiosPro_PrusaMMU_SingleMesh.3mf');
    closeExportModal();
    showToast(t('exportedSingle3MF', 'PrusaSlicer MMU / Single-Mesh .3mf exported!'));
}

// ==========================================
// 4. ALIGNED SEPARATE STLs ZIP & OBJ
// ==========================================

async function exportSeparateSTLs() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;
    const welded = weldGeometryAndColors(currentMesh.geometry, triangleColors, true);
    const trisBySlot = new Map();
    for (let i = 0; i < welded.triangles.length; i++) {
        const tr = welded.triangles[i];
        if (!trisBySlot.has(tr.slot)) trisBySlot.set(tr.slot, []);
        trisBySlot.get(tr.slot).push(tr);
    }

    const zip = new JSZip();
    trisBySlot.forEach((triList, s) => {
        const safeName = (filamentSlots[s]?.name || `Slot_${s + 1}`).replace(/[^\w\-]/g, '_');
        const stlBlob = createBinarySTL(triList, welded.vertices);
        zip.file(`Part_${s + 1}_${safeName}.stl`, stlBlob);
    });
    const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    downloadBlob(zipBlob, 'StudiosPro_Aligned_STLs.zip');
    closeExportModal();
    showToast(t('exportedSTLs', 'Aligned STLs ZIP exported!'));
}

async function exportOBJ() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;
    // Standard Wavefront OBJ is Y-up with un-averaged color-seam vertices, real normals (vn), object groups (g) & MTL!
    const welded = weldGeometryAndColors(currentMesh.geometry, triangleColors, false);
    const slotThreeColors = filamentSlots.map(s => new THREE.Color(s.color || '#FFFFFF'));

    const trisBySlot = new Map();
    for (let i = 0; i < welded.triangles.length; i++) {
        const tr = welded.triangles[i];
        if (!trisBySlot.has(tr.slot)) trisBySlot.set(tr.slot, []);
        trisBySlot.get(tr.slot).push(tr);
    }

    const xb = new XmlChunkBuilder();
    xb.push('# Studios-Pro MultiColor 3MF Painter v4.0 OBJ Export (Y-Up + Crisp Seam Vertex RGB + Normals + MTL)\n');
    xb.push('mtllib model.mtl\n');

    let globalVertOffset = 0;
    const sortedSlots = Array.from(trisBySlot.keys()).sort((a, b) => a - b);
    const faceChunks = [];

    for (const s of sortedSlots) {
        const triList = trisBySlot.get(s);
        const col = slotThreeColors[s] || slotThreeColors[0];
        const rStr = col.r.toFixed(4), gStr = col.g.toFixed(4), bStr = col.b.toFixed(4);
        const safeName = (filamentSlots[s]?.name || `Slot_${s + 1}`).replace(/[^\w\-]/g, '_');

        // Weld vertices strictly WITHIN each color slot so seam vertices never average opposing colors!
        const localMap = new Map();
        const localVerts = [];
        const localNorms = [];
        const mappedTris = [];

        const getLocal = (origV) => {
            let lv = localMap.get(origV);
            if (lv === undefined) {
                lv = localVerts.length;
                localVerts.push(welded.vertices[origV]);
                localNorms.push([0, 0, 0]);
                localMap.set(origV, lv);
            }
            return lv;
        };

        for (let i = 0; i < triList.length; i++) {
            const tr = triList[i];
            const i1 = getLocal(tr.v1), i2 = getLocal(tr.v2), i3 = getLocal(tr.v3);
            mappedTris.push([i1, i2, i3]);
            const a = localVerts[i1], b = localVerts[i2], c = localVerts[i3];
            const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
            const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
            const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
            localNorms[i1][0] += nx; localNorms[i1][1] += ny; localNorms[i1][2] += nz;
            localNorms[i2][0] += nx; localNorms[i2][1] += ny; localNorms[i2][2] += nz;
            localNorms[i3][0] += nx; localNorms[i3][1] += ny; localNorms[i3][2] += nz;
        }

        for (let i = 0; i < localVerts.length; i++) {
            const v = localVerts[i];
            xb.push(`v ${v[0].toFixed(4)} ${v[1].toFixed(4)} ${v[2].toFixed(4)} ${rStr} ${gStr} ${bStr}\n`);
        }
        for (let i = 0; i < localNorms.length; i++) {
            const n = localNorms[i];
            const len = Math.hypot(n[0], n[1], n[2]) || 1;
            xb.push(`vn ${(n[0] / len).toFixed(4)} ${(n[1] / len).toFixed(4)} ${(n[2] / len).toFixed(4)}\n`);
        }

        const fBuf = new XmlChunkBuilder();
        fBuf.push(`g Slot_${s + 1}_${safeName}\nusemtl slot_${s + 1}\n`);
        for (let i = 0; i < mappedTris.length; i++) {
            const a = mappedTris[i][0] + globalVertOffset + 1;
            const b = mappedTris[i][1] + globalVertOffset + 1;
            const c = mappedTris[i][2] + globalVertOffset + 1;
            fBuf.push(`f ${a}//${a} ${b}//${b} ${c}//${c}\n`);
        }
        faceChunks.push(fBuf.toString());
        globalVertOffset += localVerts.length;
    }

    for (let i = 0; i < faceChunks.length; i++) xb.push(faceChunks[i]);

    const mtl = filamentSlots.map((slot, s) => {
        const c = new THREE.Color(slot.color || '#FFFFFF');
        const rawPbr = (typeof getSlotPbrValues === 'function') ? getSlotPbrValues(slot) : null;
        const rough = (rawPbr && typeof rawPbr.roughness === 'number') ? rawPbr.roughness : (Array.isArray(rawPbr) ? rawPbr[0] : 0.42);
        const metal = (rawPbr && typeof rawPbr.metalness === 'number') ? rawPbr.metalness : (Array.isArray(rawPbr) ? rawPbr[1] : 0.08);
        const opacity = (rawPbr && typeof rawPbr.opacity === 'number') ? rawPbr.opacity : 1.0;
        const ns = Math.round(Math.max(8, (1 - rough) * 180));
        const ks = (0.2 + metal * 0.7).toFixed(3);
        return `newmtl slot_${s + 1}\nKd ${c.r.toFixed(4)} ${c.g.toFixed(4)} ${c.b.toFixed(4)}\nKa 0.08 0.08 0.08\nKs ${ks} ${ks} ${ks}\nNs ${ns}\nd ${opacity.toFixed(3)}\n`;
    }).join('\n');

    const zip = new JSZip();
    zip.file('model.obj', xb.toString());
    zip.file('model.mtl', mtl);
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    downloadBlob(blob, 'StudiosPro_Color_OBJ.zip');
    closeExportModal();
    showToast(t('exportedOBJ', 'Color OBJ + MTL ZIP exported!'));
}

// ==========================================
// 5. #9 TRUE MECHANICAL SNAP-FIT PART SPLITTER (SOLID BASE CORE + DOWEL PINS + EXPLODED VIEW!)
// ==========================================
let explodedPreviewGroup = null;

function appendCylinderPinToSolid(vertices, triangles, origin, dir, radius, length, slot, segs = 14) {
    const N = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
    const up = Math.abs(N.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const T = new THREE.Vector3().crossVectors(up, N).normalize();
    const B = new THREE.Vector3().crossVectors(N, T).normalize();

    const baseCenterIdx = vertices.length;
    vertices.push([origin[0], origin[1], origin[2]]);
    const tipCenterIdx = vertices.length;
    vertices.push([origin[0] + N.x * length, origin[1] + N.y * length, origin[2] + N.z * length]);

    const baseRing = [];
    const tipRing = [];
    const tipR = radius * 0.88; // Slight chamfered lead-in tip for easy press-fit assembly!
    for (let i = 0; i < segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const rx = T.x * ca + B.x * sa;
        const ry = T.y * ca + B.y * sa;
        const rz = T.z * ca + B.z * sa;
        baseRing.push(vertices.length);
        vertices.push([origin[0] + rx * radius, origin[1] + ry * radius, origin[2] + rz * radius]);
        tipRing.push(vertices.length);
        vertices.push([
            origin[0] + N.x * length + rx * tipR,
            origin[1] + N.y * length + ry * tipR,
            origin[2] + N.z * length + rz * tipR
        ]);
    }

    for (let i = 0; i < segs; i++) {
        const ni = (i + 1) % segs;
        triangles.push({ v1: baseRing[i], v2: baseRing[ni], v3: tipRing[ni], slot });
        triangles.push({ v1: baseRing[i], v2: tipRing[ni], v3: tipRing[i], slot });
        triangles.push({ v1: tipCenterIdx, v2: tipRing[i], v3: tipRing[ni], slot });
        triangles.push({ v1: baseCenterIdx, v2: baseRing[ni], v3: baseRing[i], slot });
    }
}

/**
 * Builds a guaranteed watertight closed 3D solid for targetSlot:
 * - Dominant base slot (Slot 0 / largest region) stays a SOLID RECESSED CORE so pins & secondary shells mount cleanly!
 * - Secondary painted patches become thickened press-fit shells with in-plane tangent clearance & dowel pins!
 */
function buildClosedSolidForSlot(welded, targetSlot, shellMm = 2.0, clearanceMm = 0.18, addPins = true, baseCoreSlot = -1) {
    const patchTris = welded.triangles.filter(t => t.slot === targetSlot);
    if (patchTris.length === 0) return null;

    if (patchTris.length === welded.triangles.length) {
        return {
            vertices: welded.vertices,
            triangles: patchTris,
            boundaryEdges: 0,
            pinCount: 0,
            isClosedOriginal: true
        };
    }

    const vCount = welded.vertices.length;
    const vNormals = new Float64Array(vCount * 3);
    for (let i = 0; i < welded.triangles.length; i++) {
        const tr = welded.triangles[i];
        const a = welded.vertices[tr.v1], b = welded.vertices[tr.v2], c = welded.vertices[tr.v3];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        const verts = [tr.v1, tr.v2, tr.v3];
        for (const vid of verts) {
            vNormals[vid * 3] += nx;
            vNormals[vid * 3 + 1] += ny;
            vNormals[vid * 3 + 2] += nz;
        }
    }
    for (let v = 0; v < vCount; v++) {
        const nx = vNormals[v * 3], ny = vNormals[v * 3 + 1], nz = vNormals[v * 3 + 2];
        const len = Math.hypot(nx, ny, nz) || 1;
        vNormals[v * 3] = nx / len;
        vNormals[v * 3 + 1] = ny / len;
        vNormals[v * 3 + 2] = nz / len;
    }

    const minExtent = Math.max(1.0, Math.min(
        welded.bounds.maxX - welded.bounds.minX,
        welded.bounds.maxY - welded.bounds.minY,
        welded.bounds.maxZ - welded.bounds.minZ
    ));
    const safeShell = Math.max(0.4, Math.min(shellMm, minExtent * 0.25));

    // SOLID BASE CORE MODE: when targetSlot is the main body core, keep the entire manifold solid
    // and recess secondary color patches + receiving dowel pin sockets so SnapShell parts physically fit!
    if (baseCoreSlot >= 0 && targetSlot === baseCoreSlot) {
        const secondaryVerts = new Set();
        const baseVerts = new Set();
        for (let i = 0; i < welded.triangles.length; i++) {
            const tr = welded.triangles[i];
            if (tr.slot === targetSlot) {
                baseVerts.add(tr.v1); baseVerts.add(tr.v2); baseVerts.add(tr.v3);
            } else {
                secondaryVerts.add(tr.v1); secondaryVerts.add(tr.v2); secondaryVerts.add(tr.v3);
            }
        }
        // Compute pin socket sites matching secondary SnapShell dowel pin origins so CoreBase has deep socket dimples!
        const socketSites = [];
        if (addPins) {
            const pinRadius = Math.max(0.7, Math.min(1.6, safeShell * 0.65) - clearanceMm * 0.5);
            const socketRadius = pinRadius + clearanceMm * 1.15;
            const pinLen = Math.max(1.6, Math.min(3.4, safeShell * 1.35));
            const secBySlot = new Map();
            for (let i = 0; i < welded.triangles.length; i++) {
                const tr = welded.triangles[i];
                if (tr.slot !== baseCoreSlot) {
                    if (!secBySlot.has(tr.slot)) secBySlot.set(tr.slot, []);
                    secBySlot.get(tr.slot).push(tr);
                }
            }
            secBySlot.forEach((pTris) => {
                if (pTris.length < 4) return;
                const usedO = [];
                let pCnt = 0;
                const step = Math.max(1, Math.floor(pTris.length / 6));
                for (let i = 0; i < pTris.length && pCnt < 3; i += step) {
                    const vid = pTris[i].v1;
                    if (baseVerts.has(vid)) continue;
                    const p = welded.vertices[vid];
                    const nx = vNormals[vid * 3], ny = vNormals[vid * 3 + 1], nz = vNormals[vid * 3 + 2];
                    const orig = [p[0] - nx * (safeShell * 0.85), p[1] - ny * (safeShell * 0.85), p[2] - nz * (safeShell * 0.85)];
                    if (usedO.some(o => Math.hypot(o[0] - orig[0], o[1] - orig[1], o[2] - orig[2]) < pinRadius * 4.5)) continue;
                    usedO.push(orig);
                    socketSites.push({ p, socketRadius, extraDepth: pinLen + clearanceMm * 0.8 });
                    pCnt++;
                }
            });
        }

        const recessDepth = Math.min(safeShell + clearanceMm * 0.5, minExtent * 0.28);
        const coreVerts = welded.vertices.map((p, vid) => {
            if (!secondaryVerts.has(vid)) return [p[0], p[1], p[2]];
            const nx = vNormals[vid * 3], ny = vNormals[vid * 3 + 1], nz = vNormals[vid * 3 + 2];
            // Interior secondary vertices recess fully; shared border vertices of narrow stripes get slight chamfer recess
            let d = baseVerts.has(vid) ? Math.min(clearanceMm * 0.45, recessDepth * 0.25) : recessDepth;
            if (!baseVerts.has(vid) && socketSites.length > 0) {
                for (let k = 0; k < socketSites.length; k++) {
                    const sc = socketSites[k];
                    const dist = Math.hypot(p[0] - sc.p[0], p[1] - sc.p[1], p[2] - sc.p[2]);
                    if (dist <= sc.socketRadius * 1.4) {
                        const falloff = Math.max(0, 1 - dist / (sc.socketRadius * 1.4));
                        d = Math.min(minExtent * 0.42, Math.max(d, recessDepth + sc.extraDepth * falloff));
                    }
                }
            }
            return [p[0] - nx * d, p[1] - ny * d, p[2] - nz * d];
        });
        let cx = 0, cy = 0, cz = 0;
        const coreTris = welded.triangles.map(tr => {
            const p = coreVerts[tr.v1];
            cx += p[0]; cy += p[1]; cz += p[2];
            return { v1: tr.v1, v2: tr.v2, v3: tr.v3, slot: targetSlot };
        });
        return {
            vertices: coreVerts,
            triangles: coreTris,
            boundaryEdges: 0,
            pinCount: 0,
            socketCount: socketSites.length,
            centroid: [cx / coreTris.length, cy / coreTris.length, cz / coreTris.length],
            isClosedOriginal: true
        };
    }

    // Find directed boundary edges & compute TRUE IN-PLANE inward tangent shrink per boundary vertex!
    const halfEdges = new Set();
    const boundaryEdges = [];
    const boundaryInward = new Map();

    for (let i = 0; i < patchTris.length; i++) {
        const tr = patchTris[i];
        halfEdges.add(`${tr.v1}_${tr.v2}`);
        halfEdges.add(`${tr.v2}_${tr.v3}`);
        halfEdges.add(`${tr.v3}_${tr.v1}`);
    }
    for (let i = 0; i < patchTris.length; i++) {
        const tr = patchTris[i];
        const a = welded.vertices[tr.v1], b = welded.vertices[tr.v2], c = welded.vertices[tr.v3];
        const fNx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
        const fNy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
        const fNz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        const fLen = Math.hypot(fNx, fNy, fNz) || 1;
        const fnx = fNx / fLen, fny = fNy / fLen, fnz = fNz / fLen;

        const pairs = [[tr.v1, tr.v2], [tr.v2, tr.v3], [tr.v3, tr.v1]];
        for (const [u, v] of pairs) {
            if (!halfEdges.has(`${v}_${u}`)) {
                boundaryEdges.push([u, v]);
                const pu = welded.vertices[u], pv = welded.vertices[v];
                const ex = pv[0] - pu[0], ey = pv[1] - pu[1], ez = pv[2] - pu[2];
                const eLen = Math.hypot(ex, ey, ez) || 1;
                const edx = ex / eLen, edy = ey / eLen, edz = ez / eLen;
                const ix = fny * edz - fnz * edy;
                const iy = fnz * edx - fnx * edz;
                const iz = fnx * edy - fny * edx;
                for (const vid of [u, v]) {
                    const acc = boundaryInward.get(vid) || [0, 0, 0];
                    acc[0] += ix; acc[1] += iy; acc[2] += iz;
                    boundaryInward.set(vid, acc);
                }
            }
        }
    }

    if (boundaryEdges.length === 0) {
        const localMap = new Map();
        const compactVerts = [];
        const compactTris = [];
        let cx = 0, cy = 0, cz = 0;
        const getL = (origV) => {
            let idx = localMap.get(origV);
            if (idx === undefined) {
                idx = compactVerts.length;
                compactVerts.push(welded.vertices[origV]);
                localMap.set(origV, idx);
            }
            return idx;
        };
        for (let i = 0; i < patchTris.length; i++) {
            const tr = patchTris[i];
            compactTris.push({ v1: getL(tr.v1), v2: getL(tr.v2), v3: getL(tr.v3), slot: targetSlot });
            const p = welded.vertices[tr.v1];
            cx += p[0]; cy += p[1]; cz += p[2];
        }
        return {
            vertices: compactVerts,
            triangles: compactTris,
            boundaryEdges: 0,
            pinCount: 0,
            centroid: [cx / patchTris.length, cy / patchTris.length, cz / patchTris.length],
            isClosedOriginal: true
        };
    }

    const outMap = new Map();
    const inMap = new Map();
    const outVertices = [];

    const getShrinkVec = (origV) => {
        const acc = boundaryInward.get(origV);
        if (!acc || clearanceMm <= 0) return [0, 0, 0];
        const l = Math.hypot(acc[0], acc[1], acc[2]);
        if (l < 1e-6) return [0, 0, 0];
        const s = clearanceMm * 0.5 / l;
        return [acc[0] * s, acc[1] * s, acc[2] * s];
    };

    const ensureOuter = (origV) => {
        let idx = outMap.get(origV);
        if (idx === undefined) {
            const p = welded.vertices[origV];
            const sv = getShrinkVec(origV);
            idx = outVertices.length;
            outVertices.push([p[0] + sv[0], p[1] + sv[1], p[2] + sv[2]]);
            outMap.set(origV, idx);
        }
        return idx;
    };

    const ensureInner = (origV) => {
        let idx = inMap.get(origV);
        if (idx === undefined) {
            const p = welded.vertices[origV];
            const nx = vNormals[origV * 3], ny = vNormals[origV * 3 + 1], nz = vNormals[origV * 3 + 2];
            const sv = getShrinkVec(origV);
            idx = outVertices.length;
            outVertices.push([
                p[0] + sv[0] - nx * safeShell,
                p[1] + sv[1] - ny * safeShell,
                p[2] + sv[2] - nz * safeShell
            ]);
            inMap.set(origV, idx);
        }
        return idx;
    };

    const outTris = [];
    let cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < patchTris.length; i++) {
        const tr = patchTris[i];
        const oa = ensureOuter(tr.v1), ob = ensureOuter(tr.v2), oc = ensureOuter(tr.v3);
        const ia = ensureInner(tr.v1), ib = ensureInner(tr.v2), ic = ensureInner(tr.v3);
        outTris.push({ v1: oa, v2: ob, v3: oc, slot: targetSlot });
        outTris.push({ v1: ia, v2: ic, v3: ib, slot: targetSlot });
        const pa = welded.vertices[tr.v1];
        cx += pa[0]; cy += pa[1]; cz += pa[2];
    }
    cx /= patchTris.length; cy /= patchTris.length; cz /= patchTris.length;

    for (let i = 0; i < boundaryEdges.length; i++) {
        const [u, v] = boundaryEdges[i];
        const ou = ensureOuter(u), ov = ensureOuter(v);
        const iu = ensureInner(u), iv = ensureInner(v);
        outTris.push({ v1: ou, v2: iu, v3: ov, slot: targetSlot });
        outTris.push({ v1: ov, v2: iu, v3: iv, slot: targetSlot });
    }

    let pinCount = 0;
    if (addPins && targetSlot !== baseCoreSlot && patchTris.length >= 4) {
        const pinRadius = Math.max(0.7, Math.min(1.6, safeShell * 0.65) - clearanceMm * 0.5);
        const pinLen = Math.max(1.6, Math.min(3.4, safeShell * 1.35));
        const usedOrigins = [];
        const step = Math.max(1, Math.floor(patchTris.length / 6));
        for (let i = 0; i < patchTris.length && pinCount < 3; i += step) {
            const tr = patchTris[i];
            const vid = tr.v1;
            if (boundaryInward.has(vid)) continue;
            const p = welded.vertices[vid];
            const nx = vNormals[vid * 3], ny = vNormals[vid * 3 + 1], nz = vNormals[vid * 3 + 2];
            const orig = [p[0] - nx * (safeShell * 0.85), p[1] - ny * (safeShell * 0.85), p[2] - nz * (safeShell * 0.85)];
            const tooClose = usedOrigins.some(o => Math.hypot(o[0] - orig[0], o[1] - orig[1], o[2] - orig[2]) < pinRadius * 4.5);
            if (tooClose) continue;
            usedOrigins.push(orig);
            appendCylinderPinToSolid(outVertices, outTris, orig, [-nx, -ny, -nz], pinRadius, pinLen, targetSlot, 14);
            pinCount++;
        }
    }

    return {
        vertices: outVertices,
        triangles: outTris,
        boundaryEdges: boundaryEdges.length,
        pinCount,
        centroid: [cx, cy, cz],
        isClosedOriginal: false
    };
}

function _findDominantBaseSlot(welded) {
    const counts = new Map();
    for (let i = 0; i < welded.triangles.length; i++) {
        const s = welded.triangles[i].slot;
        counts.set(s, (counts.get(s) || 0) + 1);
    }
    let bestS = 0, bestC = -1;
    counts.forEach((c, s) => { if (c > bestC) { bestC = c; bestS = s; } });
    return bestS;
}

let _explodedCacheKey = '';

function clearExplodedPreview() {
    if (explodedPreviewGroup && scene) {
        explodedPreviewGroup.traverse(c => {
            if (c.geometry) c.geometry.dispose();
            if (c.material) c.material.dispose();
        });
        scene.remove(explodedPreviewGroup);
        explodedPreviewGroup = null;
    }
    _explodedCacheKey = '';
    if (currentMesh) currentMesh.visible = true;
    const sl = document.getElementById('splitter-explode-slider');
    if (sl) sl.value = 0;
    const lbl = document.getElementById('val-splitter-explode');
    if (lbl) lbl.textContent = '0%';
    if (typeof requestRender === 'function') requestRender();
}

function previewExplodedSplit(ratioVal) {
    const ratio = Math.max(0, Math.min(1, parseFloat(ratioVal) || 0));
    const lbl = document.getElementById('val-splitter-explode');
    if (lbl) lbl.textContent = `${Math.round(ratio * 100)}%`;

    if (ratio <= 0.01) {
        clearExplodedPreview();
        return;
    }
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;

    const clearance = parseFloat(document.getElementById('splitter-tolerance')?.value || '0.18');
    const shellMm = parseFloat(document.getElementById('splitter-shell-thickness')?.value || '2.0');
    const addPins = document.getElementById('splitter-include-pins')?.checked !== false;
    const nextCacheKey = `${clearance}_${shellMm}_${addPins}_${currentGeoGen}`;

    if (explodedPreviewGroup && _explodedCacheKey !== nextCacheKey) {
        explodedPreviewGroup.traverse(c => {
            if (c.geometry) c.geometry.dispose();
            if (c.material) c.material.dispose();
        });
        scene.remove(explodedPreviewGroup);
        explodedPreviewGroup = null;
    }

    if (!explodedPreviewGroup) {
        _explodedCacheKey = nextCacheKey;
        const welded = weldGeometryAndColors(currentMesh.geometry, triangleColors, false);
        const usedSet = new Set(welded.triangles.map(t => t.slot));
        const baseCoreSlot = _findDominantBaseSlot(welded);

        const modelCenter = new THREE.Vector3(
            (welded.bounds.minX + welded.bounds.maxX) * 0.5,
            (welded.bounds.minY + welded.bounds.maxY) * 0.5,
            (welded.bounds.minZ + welded.bounds.maxZ) * 0.5
        );
        const maxDim = Math.max(
            welded.bounds.maxX - welded.bounds.minX,
            welded.bounds.maxY - welded.bounds.minY,
            welded.bounds.maxZ - welded.bounds.minZ,
            15
        );

        explodedPreviewGroup = new THREE.Group();
        for (const s of usedSet) {
            const solid = buildClosedSolidForSlot(welded, s, shellMm, clearance, addPins, baseCoreSlot);
            if (!solid || solid.triangles.length === 0) continue;
            const posArr = new Float32Array(solid.triangles.length * 9);
            for (let i = 0; i < solid.triangles.length; i++) {
                const tr = solid.triangles[i];
                const a = solid.vertices[tr.v1], b = solid.vertices[tr.v2], c = solid.vertices[tr.v3];
                const k = i * 9;
                posArr[k] = a[0]; posArr[k + 1] = a[1]; posArr[k + 2] = a[2];
                posArr[k + 3] = b[0]; posArr[k + 4] = b[1]; posArr[k + 5] = b[2];
                posArr[k + 6] = c[0]; posArr[k + 7] = c[1]; posArr[k + 8] = c[2];
            }
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
            g.computeVertexNormals();
            const mat = new THREE.MeshStandardMaterial({
                color: filamentSlots[s]?.color || '#ffffff',
                roughness: 0.45,
                metalness: 0.1,
                side: THREE.DoubleSide
            });
            const m = new THREE.Mesh(g, mat);
            const cVec = solid.centroid ? new THREE.Vector3(solid.centroid[0], solid.centroid[1], solid.centroid[2]) : modelCenter.clone();
            const dir = (s === baseCoreSlot) ? new THREE.Vector3(0, 0, 0) : cVec.sub(modelCenter);
            if (s !== baseCoreSlot && dir.lengthSq() < 0.01) dir.set(Math.cos(s * 2.1), 0.3, Math.sin(s * 2.1));
            if (dir.lengthSq() > 0) dir.normalize();
            m.userData = { explodeDir: dir, explodeDist: maxDim * 0.55 };
            explodedPreviewGroup.add(m);
        }
        scene.add(explodedPreviewGroup);
        currentMesh.visible = false;
    }

    explodedPreviewGroup.children.forEach(m => {
        const d = m.userData.explodeDir;
        const dist = m.userData.explodeDist * ratio;
        m.position.set(d.x * dist, d.y * dist, d.z * dist);
    });
    if (typeof requestRender === 'function') requestRender();
}

function openSplitterModal() {
    const modal = document.getElementById('splitter-modal');
    const summaryEl = document.getElementById('splitter-parts-preview');
    if (!modal) return;
    clearExplodedPreview();

    if (currentMesh && triangleColors && summaryEl) {
        const counts = new Int32Array(filamentSlots.length);
        for (let i = 0; i < triangleColors.length; i++) {
            const sl = triangleColors[i];
            if (sl < counts.length) counts[sl]++;
        }
        const parts = [];
        for (let s = 0; s < filamentSlots.length; s++) {
            if (counts[s] > 0) {
                parts.push(`<span class="stat-pill" style="border-left:3px solid ${escapeXml(filamentSlots[s].color)}">${escapeXml(filamentSlots[s].name)}: ${counts[s]} tris</span>`);
            }
        }
        summaryEl.innerHTML = parts.join(' ');
    }
    modal.classList.add('open');
    if (typeof refreshIcons === 'function') refreshIcons();
}

function closeSplitterModal() {
    clearExplodedPreview();
    const modal = document.getElementById('splitter-modal');
    if (modal) modal.classList.remove('open');
}

async function executeSplitterExport() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return;
    const clearance = parseFloat(document.getElementById('splitter-tolerance')?.value || '0.18');
    const shellMm = parseFloat(document.getElementById('splitter-shell-thickness')?.value || '2.0');
    const addPins = document.getElementById('splitter-include-pins')?.checked !== false;

    showToast(t('splittingParts', 'Generating watertight closed solid parts with alignment pins...'));
    const welded = weldGeometryAndColors(currentMesh.geometry, triangleColors, true);
    const usedSet = new Set(welded.triangles.map(t => t.slot));
    const baseCoreSlot = _findDominantBaseSlot(welded);
    const zip = new JSZip();
    let exportedCount = 0;
    let totalPins = 0;

    for (const s of usedSet) {
        const solid = buildClosedSolidForSlot(welded, s, shellMm, clearance, addPins, baseCoreSlot);
        if (!solid || solid.triangles.length === 0) continue;
        const safeName = (filamentSlots[s]?.name || `Part_${s + 1}`).replace(/[^\w\-]/g, '_');
        const stlBlob = createBinarySTL(solid.triangles, solid.vertices);
        const roleTag = (s === baseCoreSlot) ? 'CoreBase' : 'SnapShell';
        zip.file(`SolidKit_${s + 1}_${roleTag}_${safeName}.stl`, stlBlob);
        exportedCount++;
        totalPins += solid.pinCount || 0;
    }

    const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    downloadBlob(zipBlob, 'StudiosPro_Watertight_SnapFit_Kit.zip');
    closeSplitterModal();
    showToast(currentLang === 'fr'
        ? `${exportedCount} pièces STL étanches exportées (cœur solide + ${totalPins} pions) !`
        : `Exported ${exportedCount} watertight solid STL parts (solid core + ${totalPins} pins)!`);
}

// ==========================================
// 6. COMPACT INDEXED PER-SLOT PBR .GLB EXPORTER & AR BRIDGE (-70% PAYLOAD!)
// ==========================================

/**
 * Builds an ultra-compact indexed THREE.Group split cleanly by color slot:
 * - 65-75% smaller binary .GLB payload than non-indexed COLOR_0 meshes!
 * - True per-slot PBR materials (Silk Gold shines next to Matte Charcoal in Blender, QuickLook & SceneViewer!)
 * - 100% razor-sharp color borders with zero vertex-color interpolation bleed!
 */
function buildCompactPBRModelGroup() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return null;
    const welded = weldGeometryAndColors(currentMesh.geometry, triangleColors, /*convertYUpToZUp=*/false);
    const trisBySlot = new Map();
    for (let i = 0; i < welded.triangles.length; i++) {
        const tr = welded.triangles[i];
        if (!trisBySlot.has(tr.slot)) trisBySlot.set(tr.slot, []);
        trisBySlot.get(tr.slot).push(tr);
    }

    const group = new THREE.Group();
    group.name = 'StudiosPro_Painted_Model';

    const sortedSlots = Array.from(trisBySlot.keys()).sort((a, b) => a - b);
    for (const s of sortedSlots) {
        const triList = trisBySlot.get(s);
        const localMap = new Map();
        const posArr = [];
        const indices = [];

        const getL = (origV) => {
            let lv = localMap.get(origV);
            if (lv === undefined) {
                lv = posArr.length / 3;
                const v = welded.vertices[origV];
                posArr.push(v[0], v[1], v[2]);
                localMap.set(origV, lv);
            }
            return lv;
        };

        for (let i = 0; i < triList.length; i++) {
            const tr = triList[i];
            indices.push(getL(tr.v1), getL(tr.v2), getL(tr.v3));
        }

        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
        g.setIndex(indices);
        g.computeVertexNormals();

        const slotObj = filamentSlots[s] || { color: '#FFFFFF', name: `Slot ${s + 1}`, type: 'PLA Basic' };
        const rawPbr = (typeof getSlotPbrValues === 'function') ? getSlotPbrValues(slotObj) : null;
        const rough = (rawPbr && typeof rawPbr.roughness === 'number') ? rawPbr.roughness : (Array.isArray(rawPbr) ? rawPbr[0] : 0.42);
        const metal = (rawPbr && typeof rawPbr.metalness === 'number') ? rawPbr.metalness : (Array.isArray(rawPbr) ? rawPbr[1] : 0.08);
        const opacity = (rawPbr && typeof rawPbr.opacity === 'number') ? rawPbr.opacity : 1.0;
        const col = new THREE.Color(slotObj.color || '#FFFFFF');
        // glTF 2.0 expects linear RGB in material baseColorFactor
        col.convertSRGBToLinear();

        const mat = new THREE.MeshStandardMaterial({
            name: `Slot_${s + 1}_${String(slotObj.name || 'Filament').replace(/[^\w\-]/g, '_')}`,
            color: col,
            roughness: rough,
            metalness: metal,
            opacity: opacity,
            transparent: opacity < 0.98,
            side: THREE.DoubleSide
        });

        const mesh = new THREE.Mesh(g, mat);
        mesh.name = `ColorPart_${s + 1}`;
        group.add(mesh);
    }

    return group;
}

function _disposeCompactPBRGroup(group) {
    if (!group) return;
    group.traverse(c => {
        if (c.isMesh) {
            if (c.geometry) c.geometry.dispose();
            if (c.material) c.material.dispose();
        }
    });
}

async function exportColoredGLB() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) {
        showToast(t('aiNoModel', 'Load a 3D model first.'));
        return;
    }
    if (typeof THREE.GLTFExporter === 'undefined') {
        showToast(currentLang === 'fr' ? 'GLTFExporter indisponible.' : 'GLTFExporter unavailable.');
        return;
    }
    showToast(currentLang === 'fr' ? 'Génération du fichier .GLB PBR couleur...' : 'Generating colored PBR .GLB file...');
    const group = buildCompactPBRModelGroup();
    if (!group) return;

    // glTF 2.0 §3.4 mandates 1 unit = 1 meter (convert scene mm -> meters cleanly!)
    group.scale.set(0.001, 0.001, 0.001);
    group.updateMatrixWorld(true);

    try {
        const exporter = new THREE.GLTFExporter();
        const arrayBuf = await new Promise((resolve, reject) => {
            try {
                // Three.js r128 GLTFExporter.parse takes 3 args (input, onDone, options); r135+ takes 4 args!
                if (exporter.parse.length >= 4) {
                    exporter.parse(group, (res) => resolve(res), (err) => reject(err), { binary: true });
                } else {
                    exporter.parse(group, (res) => resolve(res), { binary: true });
                }
            } catch (syncErr) {
                reject(syncErr);
            }
        });
        if (!(arrayBuf instanceof ArrayBuffer) || arrayBuf.byteLength < 32) {
            throw new Error('GLTFExporter did not return a valid binary GLB ArrayBuffer');
        }
        const blob = new Blob([arrayBuf], { type: 'model/gltf-binary' });
        const safeTitle = String(typeof currentModelTitle !== 'undefined' ? currentModelTitle : 'StudiosPro_Painted').replace(/[^\w\-]+/g, '_');
        downloadBlob(blob, `${safeTitle}_PBR.glb`);
        closeExportModal();
        showToast(currentLang === 'fr'
            ? `✨ Modèle .GLB PBR exporté (${(blob.size / 1024).toFixed(0)} Ko) !`
            : `✨ Colored PBR .GLB exported (${(blob.size / 1024).toFixed(0)} KB)!`);
    } catch (err) {
        console.error('GLB export error:', err);
        showToast(currentLang === 'fr' ? 'Erreur lors de l\'export .GLB.' : 'Failed to export .GLB file.');
    } finally {
        _disposeCompactPBRGroup(group);
    }
}

async function openARPreview() {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) {
        showToast(t('aiNoModel', 'Load a 3D model first.'));
        return;
    }
    if (!window.StudiosProAR || typeof window.StudiosProAR.exportSceneAndOpenAR !== 'function') {
        showToast(currentLang === 'fr' ? 'Pont AR indisponible' : 'AR Bridge unavailable');
        return;
    }

    // Compact per-slot indexed PBR group: 65-75% smaller AR payload + true Silk/Matte/Metallic finishes in AR!
    const exportGroup = buildCompactPBRModelGroup();
    if (!exportGroup) return;
    window._bypassPaywallForAR = true;
    try {
        showToast(t('launchingAR', 'Preparing 3D painted model for AR Viewer...'));
        await window.StudiosProAR.exportSceneAndOpenAR(exportGroup, {
            name: 'StudiosPro_MultiColor_Creation',
            placement: 'floor',
            unit: 'mm',
            sourceStudio: 'multicolor-3mf-painter'
        });
    } catch (err) {
        console.error('AR export error:', err);
        showToast(currentLang === 'fr' ? 'Erreur lors du lancement AR.' : 'Failed to launch AR preview.');
    } finally {
        setTimeout(() => { window._bypassPaywallForAR = false; }, 800);
        _disposeCompactPBRGroup(exportGroup);
    }
}
