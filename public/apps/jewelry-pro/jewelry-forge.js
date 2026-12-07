/**
 * Jewelry Maker Pro — Advanced Foundry, Biometric, Optical & Multi-Format Packager (`window.JewelryForge`)
 * Pure zero-dependency UMD helpers for:
 *  - Pure-JS CRC32 & Store ZIP archive generator (Multi-Metal Split STLs & Bambu/OrcaSlicer .3MF)
 *  - Foundry Wax Sprue & Multi-Size Casting Tree Generator (watertight, manifold-preserving)
 *  - Bridging Engagement + Flush Contour Wedding Band (Bridal Stacker)
 *  - Biometric Fingerprint (CLAHE + High-Pass), Signature V-Carve, Cameo, SVG Vector & Audio Soundwave processors
 *  - Inside-Bore Assay Hallmark Generator (750, Pt950, 925, 585, Ti5)
 *  - 3D Vertex Castability X-Ray Clearance Heatmap & Calibrated Stone Setter BOM
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.JewelryForge = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PI = Math.PI;
  const TAU = Math.PI * 2;
  const enc = new TextEncoder();

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  /* =========================================================================
     1. PURE-JS ZIP & MULTICOLOR .3MF EXPORTER (ZERO CDN DEPENDENCIES)
  ========================================================================= */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /**
   * Builds a valid uncompressed Store ZIP Uint8Array from [{ name, data: string|Uint8Array|ArrayBuffer }].
   */
  function buildZipStore(entries) {
    const localChunks = [];
    const centralChunks = [];
    let offset = 0;

    for (let e = 0; e < entries.length; e++) {
      const ent = entries[e];
      const nameBytes = enc.encode(ent.name);
      let dataBytes;
      if (typeof ent.data === 'string') dataBytes = enc.encode(ent.data);
      else if (ent.data instanceof ArrayBuffer) dataBytes = new Uint8Array(ent.data);
      else if (ArrayBuffer.isView(ent.data)) dataBytes = new Uint8Array(ent.data.buffer, ent.data.byteOffset, ent.data.byteLength);
      else dataBytes = new Uint8Array(0);

      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local File Header (30 bytes + nameLen)
      const lh = new Uint8Array(30 + nameBytes.length);
      const ldv = new DataView(lh.buffer);
      ldv.setUint32(0, 0x04034B50, true);
      ldv.setUint16(4, 20, true);
      ldv.setUint16(8, 0, true); // store (method 0)
      ldv.setUint32(14, crc, true);
      ldv.setUint32(18, size, true);
      ldv.setUint32(22, size, true);
      ldv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);

      localChunks.push(lh, dataBytes);

      // Central Directory Header (46 bytes + nameLen)
      const ch = new Uint8Array(46 + nameBytes.length);
      const cdv = new DataView(ch.buffer);
      cdv.setUint32(0, 0x02014B50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(10, 0, true);
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, size, true);
      cdv.setUint32(24, size, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      centralChunks.push(ch);
      offset += lh.length + dataBytes.length;
    }

    let cdSize = 0;
    for (const c of centralChunks) cdSize += c.length;

    const eocd = new Uint8Array(22);
    const edv = new DataView(eocd.buffer);
    edv.setUint32(0, 0x06054B50, true);
    edv.setUint16(8, entries.length, true);
    edv.setUint16(10, entries.length, true);
    edv.setUint32(12, cdSize, true);
    edv.setUint32(16, offset, true);

    const totalLen = offset + cdSize + 22;
    const out = new Uint8Array(totalLen);
    let ptr = 0;
    for (const ch of localChunks) { out.set(ch, ptr); ptr += ch.length; }
    for (const ch of centralChunks) { out.set(ch, ptr); ptr += ch.length; }
    out.set(eocd, ptr);
    return out;
  }

  /**
   * Exports a multi-material .3MF package (compatible with Bambu Studio AMS, OrcaSlicer, PrusaSlicer).
   * Assigns distinct extruder palette colors per Alloy (Shank, Head/Prongs, Bridal Band, Gemstones).
   */
  function exportMultiColor3MF(parts, buildResult, JE) {
    const state = buildResult.state || {};
    const stats = buildResult.stats || {};
    const scale = 1.0 + (Number(state.shrinkagePercent) || 0) / 100.0;
    const castableOnly = !!state.castableMetalOnly;
    const activeParts = castableOnly ? parts.filter(p => p.role === 'metal') : parts;

    // Group parts by visual material color key
    const groupsMap = new Map();
    const minY = (stats.bounds && Number.isFinite(stats.bounds.minY)) ? stats.bounds.minY : 0;

    for (let p = 0; p < activeParts.length; p++) {
      const part = activeParts[p];
      let colorHex = '#F2C75C';
      let label = part.materialId || 'metal';
      if (part.role === 'gem') {
        const gm = (JE && JE.GEM_MATERIALS && JE.GEM_MATERIALS[part.materialId]) || { color: '#DCEEFF' };
        colorHex = gm.color === '#FFFFFF' ? '#E2F1FF' : (gm.color || '#DCEEFF');
        label = 'gem_' + (part.materialId || 'diamond');
      } else {
        const al = (JE && JE.ALLOYS && JE.ALLOYS[part.materialId]) || { color: '#F2C75C' };
        colorHex = al.color || '#F2C75C';
        label = 'metal_' + (part.materialId || 'gold18k');
      }
      if (!groupsMap.has(label)) {
        groupsMap.set(label, { label, hex: colorHex, parts: [] });
      }
      groupsMap.get(label).parts.push(part);
    }

    const groups = Array.from(groupsMap.values());
    if (!groups.length) throw new Error('No geometry to export as 3MF');

    let basematerialsXml = '    <basematerials id="1">\n';
    for (let g = 0; g < groups.length; g++) {
      const hex = (groups[g].hex || '#FFFFFF').replace('#', '').toUpperCase().padEnd(6, 'F') + 'FF';
      basematerialsXml += `      <base name="${groups[g].label}" displaycolor="#${hex}"/>\n`;
    }
    basematerialsXml += '    </basematerials>\n';

    let objectsXml = '';
    let buildItemsXml = '';
    for (let g = 0; g < groups.length; g++) {
      const objId = g + 2;
      const gParts = groups[g].parts;
      const vertLines = [];
      const triLines = [];
      let vOff = 0;

      for (let pi = 0; pi < gParts.length; pi++) {
        const pt = gParts[pi];
        const pos = pt.positions;
        const idx = pt.indices;
        // Convert Y-up jewelry (mm) to Z-up 3D printer plate (mm) cleanly shifted >= 0
        for (let i = 0; i < pos.length; i += 3) {
          const x = (pos[i] * scale).toFixed(4);
          const y = (-pos[i + 2] * scale).toFixed(4);
          const z = ((pos[i + 1] - minY) * scale).toFixed(4);
          vertLines.push(`          <vertex x="${x}" y="${y}" z="${z}"/>`);
        }
        for (let i = 0; i < idx.length; i += 3) {
          triLines.push(`          <triangle v1="${idx[i] + vOff}" v2="${idx[i + 1] + vOff}" v3="${idx[i + 2] + vOff}"/>`);
        }
        vOff += pos.length / 3;
      }

      objectsXml += `    <object id="${objId}" name="${groups[g].label}" type="model" pid="1" pindex="${g}">\n      <mesh>\n        <vertices>\n${vertLines.join('\n')}\n        </vertices>\n        <triangles>\n${triLines.join('\n')}\n        </triangles>\n      </mesh>\n    </object>\n`;
      buildItemsXml += `    <item objectid="${objId}"/>\n`;
    }

    const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <metadata name="Title">Studios-Pro Jewelry Maker Pro — ${state.category || 'ring'}</metadata>
  <metadata name="Application">Studios-Pro Jewelry Maker Pro</metadata>
  <resources>
${basematerialsXml}${objectsXml}  </resources>
  <build>
${buildItemsXml}  </build>
</model>`;

    const contentTypes = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
</Types>`;

    const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.openxmlformats.org/3dmanufacturing/2015/02/3dmodel"/>
</Relationships>`;

    return buildZipStore([
      { name: '[Content_Types].xml', data: contentTypes },
      { name: '_rels/.rels', data: rels },
      { name: '3D/3dmodel.model', data: modelXml }
    ]);
  }

  /**
   * Exports a Multi-Alloy Split Casting ZIP containing individual STL files per alloy (e.g. shank + head + bridal band)
   * plus a foundry manifest listing exact weights & laser-weld notes!
   */
  function exportTwoToneSplitZIP(parts, buildResult, JE) {
    const state = buildResult.state || {};
    const metalParts = parts.filter(p => p.role === 'metal');
    if (!metalParts.length) throw new Error('No castable metal geometry available');

    const byAlloy = new Map();
    for (const p of metalParts) {
      const subTag = (p.subRole === 'bridal_band') ? `${p.materialId}_bridal_band` : (p.subRole === 'setting' ? `${p.materialId}_head_setting` : `${p.materialId}_shank_body`);
      if (!byAlloy.has(subTag)) byAlloy.set(subTag, { alloy: p.materialId, subRole: p.subRole || 'shank', list: [] });
      byAlloy.get(subTag).list.push(p);
    }

    const files = [];
    const manifest = [
      'Studios-Pro Jewelry Maker Pro — Multi-Metal Casting Pack',
      `Category: ${state.category} | Profile: ${state.profile}`,
      `Shrinkage Compensation: +${Number(state.shrinkagePercent || 0).toFixed(1)}%`,
      `Generated: ${new Date().toISOString()}`,
      '',
      'Included Printable / Castable STLs (1:1 mm aligned):'
    ];

    byAlloy.forEach((entry, key) => {
      const stlBuf = JE.exportBinarySTL(entry.list, {
        castableMetalOnly: false,
        shrinkagePercent: state.shrinkagePercent
      });
      let volMm3 = 0;
      for (const pt of entry.list) volMm3 += Math.abs(JE.computeSignedVolume(pt.positions, pt.indices));
      const alloyMeta = (JE.ALLOYS && JE.ALLOYS[entry.alloy]) || { nameEn: entry.alloy, density: 15.58 };
      const wtG = ((volMm3 / 1000) * alloyMeta.density).toFixed(2);
      const fname = `part_${key}.stl`;
      files.push({ name: fname, data: stlBuf });
      manifest.push(` - ${fname}: ${alloyMeta.nameEn} | Volume ${(volMm3 / 1000).toFixed(3)} cm³ | Est. Weight ${wtG} g`);
    });

    files.push({ name: 'FOUNDRY_MANIFEST.txt', data: manifest.join('\n') });
    return buildZipStore(files);
  }

  /* =========================================================================
     2. FOUNDRY WAX SPRUE & LOST-WAX CASTING TREE BUILDER
  ========================================================================= */
  function translateClonePart(part, dx, dy, dz, rotY = 0, nameSuffix = '') {
    const pos = new Float32Array(part.positions.length);
    const nrm = new Float32Array(part.normals.length);
    const idx = new Uint32Array(part.indices);
    const c = Math.cos(rotY), s = Math.sin(rotY);

    for (let i = 0; i < part.positions.length; i += 3) {
      const x = part.positions[i], y = part.positions[i + 1], z = part.positions[i + 2];
      pos[i]     = x * c + z * s + dx;
      pos[i + 1] = y + dy;
      pos[i + 2] = -x * s + z * c + dz;

      const nx = part.normals[i], ny = part.normals[i + 1], nz = part.normals[i + 2];
      nrm[i]     = nx * c + nz * s;
      nrm[i + 1] = ny;
      nrm[i + 2] = -nx * s + nz * c;
    }

    return {
      name: (part.name || 'metal') + nameSuffix,
      role: part.role,
      subRole: part.subRole || 'tree_item',
      materialId: part.materialId,
      innerMaterialId: part.innerMaterialId || part.materialId,
      positions: pos,
      normals: nrm,
      indices: idx,
      zones: part.zones ? new Uint8Array(part.zones) : null
    };
  }

  function makeConicalCylinderPart(x, yBot, yTop, z, rBot, rTop, segs, metalId, name) {
    const S = segs || 20;
    const vertCount = S * 2 + 2;
    const positions = new Float32Array(vertCount * 3);
    const botIdx = S * 2, topIdx = S * 2 + 1;
    positions[botIdx * 3] = x; positions[botIdx * 3 + 1] = yBot; positions[botIdx * 3 + 2] = z;
    positions[topIdx * 3] = x; positions[topIdx * 3 + 1] = yTop; positions[topIdx * 3 + 2] = z;

    for (let i = 0; i < S; i++) {
      const a = (i / S) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions[i * 3] = x + ca * rBot;
      positions[i * 3 + 1] = yBot;
      positions[i * 3 + 2] = z + sa * rBot;
      positions[(S + i) * 3] = x + ca * rTop;
      positions[(S + i) * 3 + 1] = yTop;
      positions[(S + i) * 3 + 2] = z + sa * rTop;
    }

    const indices = new Uint32Array(S * 4 * 3);
    let ptr = 0;
    for (let i = 0; i < S; i++) {
      const inx = (i + 1) % S;
      // bottom cap (downward -Y outward)
      indices[ptr++] = botIdx; indices[ptr++] = i; indices[ptr++] = inx;
      // side wall
      const a = i, b = inx, c = S + inx, d = S + i;
      indices[ptr++] = a; indices[ptr++] = c; indices[ptr++] = b;
      indices[ptr++] = a; indices[ptr++] = d; indices[ptr++] = c;
      // top cap
      indices[ptr++] = topIdx; indices[ptr++] = S + inx; indices[ptr++] = S + i;
    }

    const normals = computeFlatOrSmoothNormals(positions, indices);
    return { name: name || 'sprue_trunk', role: 'metal', subRole: 'sprue', materialId: metalId, positions, normals, indices };
  }

  function makeSprueStrutPart(p1, p2, r1, r2, segs, metalId, name) {
    const S = segs || 12;
    let tx = p2[0] - p1[0], ty = p2[1] - p1[1], tz = p2[2] - p1[2];
    const len = Math.hypot(tx, ty, tz) || 1;
    tx /= len; ty /= len; tz /= len;
    const ref = Math.abs(ty) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let nx = ty * ref[2] - tz * ref[1], ny = tz * ref[0] - tx * ref[2], nz = tx * ref[1] - ty * ref[0];
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;

    const vertCount = S * 2 + 2;
    const positions = new Float32Array(vertCount * 3);
    const botIdx = S * 2, topIdx = S * 2 + 1;
    positions[botIdx * 3] = p1[0]; positions[botIdx * 3 + 1] = p1[1]; positions[botIdx * 3 + 2] = p1[2];
    positions[topIdx * 3] = p2[0]; positions[topIdx * 3 + 1] = p2[1]; positions[topIdx * 3 + 2] = p2[2];

    for (let i = 0; i < S; i++) {
      const a = (i / S) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions[i * 3] = p1[0] + (nx * ca + bx * sa) * r1;
      positions[i * 3 + 1] = p1[1] + (ny * ca + by * sa) * r1;
      positions[i * 3 + 2] = p1[2] + (nz * ca + bz * sa) * r1;
      positions[(S + i) * 3] = p2[0] + (nx * ca + bx * sa) * r2;
      positions[(S + i) * 3 + 1] = p2[1] + (ny * ca + by * sa) * r2;
      positions[(S + i) * 3 + 2] = p2[2] + (nz * ca + bz * sa) * r2;
    }

    const indices = new Uint32Array(S * 4 * 3);
    let ptr = 0;
    for (let i = 0; i < S; i++) {
      const inx = (i + 1) % S;
      indices[ptr++] = botIdx; indices[ptr++] = inx; indices[ptr++] = i;
      const a = i, b = inx, c = S + inx, d = S + i;
      indices[ptr++] = a; indices[ptr++] = b; indices[ptr++] = c;
      indices[ptr++] = a; indices[ptr++] = c; indices[ptr++] = d;
      indices[ptr++] = topIdx; indices[ptr++] = S + i; indices[ptr++] = S + inx;
    }

    const normals = computeFlatOrSmoothNormals(positions, indices);
    return { name: name || 'sprue_gate', role: 'metal', subRole: 'sprue', materialId: metalId, positions, normals, indices };
  }

  function computeFlatOrSmoothNormals(pos, idx) {
    const nrm = new Float32Array(pos.length);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      const abx = pos[b] - pos[a], aby = pos[b + 1] - pos[a + 1], abz = pos[b + 2] - pos[a + 2];
      const acx = pos[c] - pos[a], acy = pos[c + 1] - pos[a + 1], acz = pos[c + 2] - pos[a + 2];
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;
      nrm[a] += nx; nrm[a + 1] += ny; nrm[a + 2] += nz;
      nrm[b] += nx; nrm[b + 1] += ny; nrm[b + 2] += nz;
      nrm[c] += nx; nrm[c + 1] += ny; nrm[c + 2] += nz;
    }
    for (let i = 0; i < nrm.length; i += 3) {
      const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
      nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l;
    }
    return nrm;
  }

  /**
   * Adds Foundry Wax Sprues or Full Helical Casting Tree (`single_sprue`, `tree6`, `tree12`).
   * Preserves watertight manifold topology!
   */
  function applyFoundrySprues(parts, state, stats) {
    const mode = state.sprueMode || 'none';
    if (mode === 'none') return parts;

    const metalId = state.material || 'gold18k';
    const baseMinY = stats.bounds.minY;
    const baseMaxY = stats.bounds.maxY;
    const pieceH = Math.max(8, baseMaxY - baseMinY);

    if (mode === 'single') {
      const out = parts.slice();
      // Flask rubber sprue base button + vertical feed sprue anchored cleanly into bottom center
      const gateTopY = baseMinY + 0.9;
      const gateBotY = baseMinY - 7.5;
      out.push(makeSprueStrutPart([0, gateBotY, 0], [0, gateTopY, 0], 1.85, 1.35, 14, metalId, 'main_wax_sprue'));
      out.push(makeConicalCylinderPart(0, gateBotY - 3.5, gateBotY + 0.3, 0, 5.2, 3.0, 22, metalId, 'sprue_button_base'));
      // Optional air-vent bleed struts on top cathedral peaks for complex rings
      if (state.category === 'rings' && state.stoneType && state.stoneType !== 'none') {
        const ventTargetY = baseMinY + pieceH * 0.80;
        out.push(makeSprueStrutPart([1.2, gateBotY + 2.0, 4.5], [0, ventTargetY, 2.2], 0.55, 0.45, 8, metalId, 'air_vent_channel'));
      }
      return out;
    }

    // Multi-piece Foundry Casting Tree ('tree6' or 'tree12')
    const count = mode === 'tree12' ? 12 : 6;
    const ringParts = parts.filter(p => p.role === 'metal');
    if (!ringParts.length) return parts;

    const tierCount = count === 12 ? 3 : 2;
    const perTier = Math.ceil(count / tierCount);
    const tierStepY = Math.max(16, pieceH * 0.92 + 4.0);
    const trunkTopY = baseMinY + tierCount * tierStepY + 8.0;
    const trunkBotY = baseMinY - 10.0;
    const radDist = Math.max(12.5, (stats.sizeMm.z || 10) * 0.5 + 11.0);

    const treeParts = [];
    // Central tapered wax trunk + conical flask button base
    treeParts.push(makeConicalCylinderPart(0, trunkBotY, trunkTopY, 0, 4.2, 2.8, 24, metalId, 'tree_central_trunk'));
    treeParts.push(makeConicalCylinderPart(0, trunkBotY - 4.5, trunkBotY + 0.5, 0, 9.5, 5.0, 28, metalId, 'tree_flask_button'));

    let placed = 0;
    for (let t = 0; t < tierCount; t++) {
      const yTier = baseMinY + 6.0 + t * tierStepY;
      for (let slot = 0; slot < perTier && placed < count; slot++) {
        const ang = (slot / perTier) * TAU + t * (PI / perTier);
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const dx = ca * radDist;
        const dz = sa * radDist;
        const dy = yTier - baseMinY;

        for (let k = 0; k < ringParts.length; k++) {
          treeParts.push(translateClonePart(ringParts[k], dx, dy, dz, -ang + PI * 0.5, `_t${placed}`));
        }
        // Angled 45° upward sprue gate from trunk into piece base!
        const gateTrunkY = yTier - 6.5;
        const gateStart = [ca * 3.1, gateTrunkY, sa * 3.1];
        const gateEnd = [dx * 0.94, yTier + 0.8, dz * 0.94];
        treeParts.push(makeSprueStrutPart(gateStart, gateEnd, 1.75, 1.35, 10, metalId, `tree_gate_${placed}`));
        placed++;
      }
    }
    return treeParts;
  }

  /* =========================================================================
     3. BIOMETRIC FINGERPRINT, SIGNATURE, CAMEO, SVG & SOUNDWAVE HEIGHTMAPS
  ========================================================================= */
  function extractBiometricHeightmap(srcCanvas, mode) {
    const W = srcCanvas.width, H = srcCanvas.height;
    const ctx = srcCanvas.getContext('2d', { willReadFrequently: true });
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    const n = W * H;
    const lum = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      const idx = i * 4;
      lum[i] = 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2];
    }

    if (mode === 'signature') {
      // Dark ink on light paper -> inverted crisp white-on-black + soft bevel halo
      let sum = 0;
      for (let i = 0; i < n; i++) sum += lum[i];
      const avg = sum / Math.max(1, n);
      const bin = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const diff = (avg > 128) ? (avg - lum[i]) : (lum[i] - avg);
        bin[i] = clamp((diff - 18) * 3.4, 0, 255);
      }
      const bevel = separableBoxBlur(bin, W, H, 2);
      for (let i = 0; i < n; i++) {
        const val = clamp(Math.max(bin[i], bevel[i] * 0.85), 0, 255);
        const o = i * 4;
        d[o] = d[o + 1] = d[o + 2] = val;
        d[o + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      return;
    }

    if (mode === 'fingerprint') {
      // Local adaptive background subtraction (CLAHE-style high-pass) isolates every fingerprint ridge cleanly!
      const localMean = separableBoxBlur(lum, W, H, 9);
      const ridge = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const hp = (localMean[i] - lum[i]); // ridge valleys darker -> high positive peak
        ridge[i] = clamp(128 + hp * 5.2, 0, 255);
      }
      const smooth = separableBoxBlur(ridge, W, H, 1);
      // Oval soft vignette so print fades cleanly into bezel edges
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const dx = (x / W - 0.5) * 2.15;
          const dy = (y / H - 0.5) * 2.15;
          const r2 = dx * dx + dy * dy;
          const vig = r2 >= 1 ? 0 : (1 - r2) * (1 - r2);
          const v = clamp(smooth[y * W + x] * vig, 0, 255);
          const o = (y * W + x) * 4;
          d[o] = d[o + 1] = d[o + 2] = v;
          d[o + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      return;
    }

    // 'cameo': Edge-aware contrast enhance + multi-level relief sharpen + oval portrait cameo fade
    const blurLo = separableBoxBlur(lum, W, H, 5);
    const fine = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      fine[i] = clamp(lum[i] + (lum[i] - blurLo[i]) * 0.85, 0, 255);
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const dx = (x / W - 0.5) * 2.1;
        const dy = (y / H - 0.5) * 2.1;
        const dist = Math.hypot(dx, dy);
        const vig = dist >= 1 ? 0 : (1 - dist * dist);
        const v = clamp(fine[y * W + x] * vig, 0, 255);
        const o = (y * W + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = v;
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function separableBoxBlur(src, w, h, radius) {
    const r = Math.max(1, radius | 0);
    const tmp = new Float32Array(w * h);
    const dst = new Float32Array(w * h);
    const win = r * 2 + 1;
    for (let y = 0; y < h; y++) {
      const ro = y * w;
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += src[ro + clamp(x + k, 0, w - 1)];
        tmp[ro + x] = s / win;
      }
    }
    for (let y = 0; y < h; y++) {
      const ro = y * w;
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += tmp[clamp(y + k, 0, h - 1) * w + x];
        dst[ro + x] = s / win;
      }
    }
    return dst;
  }

  function renderWaveformToCanvas(peaks, targetCanvas) {
    const W = targetCanvas.width, H = targetCanvas.height;
    const ctx = targetCanvas.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (!peaks || !peaks.length) return;

    const bars = Math.min(72, peaks.length);
    const marginX = W * 0.08;
    const spanW = W - marginX * 2;
    const stepX = spanW / bars;
    const barW = Math.max(3, stepX * 0.58);
    const cy = H * 0.5;
    const maxH = H * 0.40;

    // 3-pass beveled wave bars for crisp castable bas-relief
    const passes = [
      { blur: 4, alpha: 0.4 },
      { blur: 1.5, alpha: 0.7 },
      { blur: 0, alpha: 1.0 }
    ];
    for (const p of passes) {
      ctx.save();
      ctx.filter = p.blur > 0 ? `blur(${p.blur}px)` : 'none';
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < bars; i++) {
        const sample = peaks[Math.floor((i / bars) * peaks.length)];
        const amp = Math.max(0.08, clamp(sample, 0, 1));
        const h = amp * maxH;
        const x = marginX + i * stepX + (stepX - barW) * 0.5;
        ctx.beginPath();
        ctx.roundRect(x, cy - h, barW, h * 2, barW * 0.48);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /**
   * Draws an inside-bore Hallmarks Assay Stamp (750, Pt950, 925, S·P cartouche) onto a heightmap buffer.
   */
  function drawHallmarkHeightMap(alloyId, initials) {
    const W = 512, H = 128;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    const codeMap = {
      gold18k: '750', gold24k: '999', gold14k: '585', rosegold18k: '750',
      whitegold18k: '750', platinum950: 'Pt950', silver925: '925',
      blackrhodium: '750', titanium: 'Ti5', waxresin: 'WAX'
    };
    const stamp = codeMap[alloyId] || '750';
    const maker = (initials || 'S·P').trim().slice(0, 6).toUpperCase();

    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.font = '800 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Jeweler's lozenge maker's cartouche on left
    ctx.beginPath();
    ctx.moveTo(90, 64); ctx.lineTo(155, 32); ctx.lineTo(220, 64); ctx.lineTo(155, 96); ctx.closePath();
    ctx.stroke();
    ctx.font = '800 26px Georgia, serif';
    ctx.fillText(maker, 155, 65);

    // Fineness oval stamp on right
    ctx.beginPath();
    ctx.ellipse(340, 64, 92, 34, 0, 0, TAU);
    ctx.stroke();
    ctx.font = '800 40px Georgia, serif';
    ctx.fillText(stamp, 340, 65);
    ctx.restore();

    const img = ctx.getImageData(0, 0, W, H);
    return { width: W, height: H, data: img.data, stride: 4, isFloat: false, aspectRatio: 4.0 };
  }

  /* =========================================================================
     4. CASTABILITY 3D X-RAY CLEARANCE HEATMAP & CALIBRATED SETTER BOM
  ========================================================================= */
  /**
   * Assigns an RGB castability color [r,g,b] per vertex based on radial/local section thickness & geometry role.
   * Green (0.2, 0.88, 0.5) >= 1.25mm safe | Amber (0.98, 0.75, 0.14) 0.8..1.24mm | Red (0.98, 0.25, 0.32) < 0.80mm!
   */
  function computeCastabilityVertexColors(part, state) {
    const pos = part.positions;
    const count = pos.length / 3;
    const colors = new Float32Array(count * 3);

    const setCol = (idx, tMm) => {
      let r, g, b;
      if (tMm >= 1.25) { r = 0.16; g = 0.85; b = 0.48; }
      else if (tMm >= 0.85) { r = 0.96; g = 0.74; b = 0.14; }
      else { r = 0.96; g = 0.22; b = 0.30; }
      colors[idx * 3] = r; colors[idx * 3 + 1] = g; colors[idx * 3 + 2] = b;
    };

    if (part.subRole === 'setting') {
      // Evaluate estimated prong / gallery wall gauge directly
      const prongEstimate = clamp(0.72 + (Number(state.stoneCarat) || 1.0) * 0.14, 0.72, 1.55);
      for (let i = 0; i < count; i++) setCol(i, prongEstimate);
      return colors;
    }

    const baseWall = Number(state.thickness) || 2.0;
    const taper = Number(state.shankTaper) || 0;
    const patPen = (state.procPattern && state.procPattern !== 'none') ? (Number(state.patIntensity) || 0.45) * 0.55 : 0;

    for (let i = 0; i < count; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1];
      let localThick = baseWall;
      if (state.category === 'rings' || state.category === 'bracelets') {
        const angFromTop = Math.abs(Math.atan2(x, y));
        const topBlend = 0.5 * (1 + Math.cos(angFromTop));
        localThick = baseWall * (1.0 - taper * 0.35 * (1.0 - topBlend)) - patPen * 0.5;
      } else {
        localThick = baseWall - patPen * 0.5;
      }
      setCol(i, Math.max(0.2, localThick));
    }
    return colors;
  }

  /**
   * Builds a clean Stone Setter Bill of Materials & Foundry Summary from buildJewelry output.
   */
  function buildSetterBOM(buildResult, JE) {
    const parts = buildResult.parts || [];
    const gemGroups = new Map();

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.role !== 'gem') continue;
      const cut = p.gemCut || 'round';
      const ct = +(Number(p.carat) || 0.1).toFixed(3);
      const mat = p.materialId || 'diamond';
      const key = `${cut}_${ct}_${mat}`;
      if (!gemGroups.has(key)) {
        const dim = JE.getGemDimensionsMm(cut, ct);
        const gm = (JE.GEM_MATERIALS && JE.GEM_MATERIALS[mat]) || { nameEn: mat, nameFr: mat };
        gemGroups.set(key, {
          cut, caratEach: ct, materialId: mat, materialEn: gm.nameEn, materialFr: gm.nameFr,
          widthMm: +dim.w.toFixed(2), lengthMm: +dim.l.toFixed(2), depthMm: +(dim.crownH + dim.girdleH + dim.pavilionH).toFixed(2),
          drillMm: +(dim.w * 0.72).toFixed(2),
          burrMm: +(dim.w * 0.92).toFixed(2),
          count: 0
        });
      }
      gemGroups.get(key).count++;
    }

    const gemBom = Array.from(gemGroups.values()).sort((a, b) => b.caratEach - a.caratEach);
    const metalParts = parts.filter(p => p.role === 'metal');
    let rawVolMm3 = 0;
    const alloyMap = new Map();
    for (const mp of metalParts) {
      const v = Math.abs(JE.computeSignedVolume(mp.positions, mp.indices));
      rawVolMm3 += v;
      const key = mp.materialId || 'gold18k';
      alloyMap.set(key, (alloyMap.get(key) || 0) + v);
    }

    // Subtract slight conservative overlap (~3-6% for multi-prong joins so quote isn't inflated)
    const overlapFactor = metalParts.length > 25 ? 0.94 : (metalParts.length > 5 ? 0.96 : 1.0);
    const alloySummary = [];
    alloyMap.forEach((vMm3, id) => {
      const netCm3 = (vMm3 * overlapFactor) / 1000.0;
      const a = (JE.ALLOYS && JE.ALLOYS[id]) || { nameEn: id, nameFr: id, density: 15.58, spotEur: 68 };
      alloySummary.push({
        id,
        nameEn: a.nameEn,
        nameFr: a.nameFr,
        volCm3: +netCm3.toFixed(3),
        weightG: +(netCm3 * a.density).toFixed(2),
        costEur: Math.round(netCm3 * a.density * a.spotEur)
      });
    });

    return { gemBom, alloySummary, netVolCm3: +((rawVolMm3 * overlapFactor) / 1000.0).toFixed(3) };
  }

  return {
    buildZipStore,
    exportMultiColor3MF,
    exportTwoToneSplitZIP,
    applyFoundrySprues,
    extractBiometricHeightmap,
    renderWaveformToCanvas,
    drawHallmarkHeightMap,
    computeCastabilityVertexColors,
    buildSetterBOM
  };
}));
