/**
 * Avatar 3D Studio — v12.0 AMS Engineering Lab (Cross-Pollinated from MultiColor 3MF Painter)
 *  - Shared Commercial Filament Spool Rack (studios_pro_my_spool_rack_v1) + 1-Click CIELAB Spool Matcher
 *  - Exact Midpoint Z-Layer Slicer Telemetry (Layer Masks, Swaps, Flush Purge Grams, Etsy Profit)
 *  - Interactive Live Z-Slice Cross-Section Scrubber + Z-Swap Spectrum Visualizer
 *  - 1-Click BVH-Style Crevice AO Wash & Non-Destructive Per-Triangle Paint Overlay (100% Watertight .3MF Ready)
 */
window.AvatarAmsLab = (function () {
  const SPOOL_RACK_KEY = 'studios_pro_my_spool_rack_v1';

  const CATALOG_RAW = [
    ['Bambu Lab', 'PLA Basic Black', '#10141c', 0.6],
    ['Bambu Lab', 'PLA Basic Jade White', '#f8fafc', 5.0],
    ['Bambu Lab', 'PLA Basic Gray', '#8b929a', 2.0],
    ['Bambu Lab', 'PLA Basic Light Gray', '#cbd5e1', 3.5],
    ['Bambu Lab', 'PLA Basic Blue Gray', '#5b6778', 3.0],
    ['Bambu Lab', 'PLA Basic Silver', '#a6a9aa', 2.5],
    ['Bambu Lab', 'PLA Basic Red', '#c12e1f', 4.0],
    ['Bambu Lab', 'PLA Basic Maroon Red', '#7b1d26', 2.2],
    ['Bambu Lab', 'PLA Basic Magenta', '#ec008c', 3.0],
    ['Bambu Lab', 'PLA Basic Pink', '#f55a74', 4.5],
    ['Bambu Lab', 'PLA Basic Orange', '#ff6a13', 5.0],
    ['Bambu Lab', 'PLA Basic Sunflower Yellow', '#fec600', 6.0],
    ['Bambu Lab', 'PLA Basic Gold', '#e4bd68', 3.5],
    ['Bambu Lab', 'PLA Basic Bronze', '#847d48', 2.0],
    ['Bambu Lab', 'PLA Basic Brown', '#9d432c', 2.0],
    ['Bambu Lab', 'PLA Basic Cocoa Brown', '#6f5034', 1.2],
    ['Bambu Lab', 'PLA Basic Beige', '#f7e6de', 5.5],
    ['Bambu Lab', 'PLA Basic Bambu Green', '#00ae42', 4.0],
    ['Bambu Lab', 'PLA Basic Cyan', '#0086d6', 4.0],
    ['Bambu Lab', 'PLA Basic Blue', '#0a2989', 4.0],
    ['Bambu Lab', 'PLA Basic Cobalt Blue', '#0056b8', 3.6],
    ['Bambu Lab', 'PLA Basic Purple', '#5e43b7', 2.5],
    ['Bambu Matte', 'Matte Charcoal', '#0e1116', 0.6],
    ['Bambu Matte', 'Matte Ivory White', '#ffffff', 4.0],
    ['Bambu Matte', 'Matte Ash Gray', '#9b9ea0', 1.5],
    ['Bambu Matte', 'Matte Scarlet Red', '#de4343', 3.0],
    ['Bambu Matte', 'Matte Dark Red', '#992222', 1.6],
    ['Bambu Matte', 'Matte Sakura Pink', '#e8afc2', 3.5],
    ['Bambu Matte', 'Matte Mandarin Orange', '#f99963', 3.0],
    ['Bambu Matte', 'Matte Terracotta', '#b15533', 1.8],
    ['Bambu Matte', 'Matte Desert Tan', '#e8dbb7', 3.5],
    ['Bambu Matte', 'Matte Latte Brown', '#d3b7a7', 2.2],
    ['Bambu Matte', 'Matte Dark Brown', '#4d3324', 0.9],
    ['Bambu Matte', 'Matte Lemon Yellow', '#f7d959', 4.0],
    ['Bambu Matte', 'Matte Grass Green', '#61c680', 3.0],
    ['Bambu Matte', 'Matte Dark Green', '#2e5d40', 1.2],
    ['Bambu Matte', 'Matte Ice Blue', '#a3d8e1', 3.5],
    ['Bambu Matte', 'Matte Marine Blue', '#0078bf', 2.5],
    ['Bambu Matte', 'Matte Midnight Navy', '#162844', 1.0],
    ['Bambu Matte', 'Matte Lilac Purple', '#ae96d4', 3.0],
    ['Bambu Matte', 'Matte Caramel', '#bc7a44', 2.0],
    ['Bambu Silk', 'Silk Gold', '#f4a925', 3.5],
    ['Bambu Silk', 'Silk Silver', '#c8ccd0', 2.8],
    ['Bambu Silk', 'Silk Copper', '#b86843', 2.2],
    ['Bambu Silk', 'Silk Rose Gold', '#e09f97', 3.0],
    ['Bambu Silk', 'Silk Candy Red', '#d61c38', 3.2],
    ['Bambu Silk', 'Silk Blue', '#1d66c2', 3.4],
    ['Bambu Silk', 'Silk Green', '#2ca85c', 3.5],
    ['Bambu Silk', 'Silk White', '#f5f6f8', 4.5],
    ['Bambu Metal', 'Iridium Gold Metallic', '#b39b84', 1.8],
    ['Bambu Metal', 'Iron Gray Metallic', '#43403d', 0.9],
    ['Bambu Metal', 'Cobalt Blue Metallic', '#39699e', 1.6],
    ['Bambu CMYK', 'CMYK Lithophane Cyan', '#0096d6', 5.5],
    ['Bambu CMYK', 'CMYK Lithophane Magenta', '#e5007d', 5.0],
    ['Bambu CMYK', 'CMYK Lithophane Yellow', '#ffe600', 7.5],
    ['Bambu CMYK', 'CMYK Lithophane White', '#ffffff', 5.0],
    ['Polymaker', 'PolyTerra Charcoal Black', '#14171a', 0.4],
    ['Polymaker', 'PolyTerra Cotton White', '#f3f4f6', 3.5],
    ['Polymaker', 'PolyTerra Peanut', '#c29263', 2.0],
    ['Polymaker', 'PolyTerra Earth Brown', '#7c4d32', 1.1],
    ['Polymaker', 'PolyTerra Pastel Peach', '#f7b29c', 3.8],
    ['Polymaker', 'Panchroma Matte Army Beige', '#c7b89c', 2.4],
    ['Polymaker', 'PolyLite Metallic Gold', '#d4a64a', 2.6],
    ['Sunlu', 'PLA+ Skin Beige', '#e8c4a2', 4.5],
    ['Sunlu', 'PLA+ Coffee Brown', '#5c3a21', 1.2],
    ['Sunlu', 'Silk Gold', '#eab308', 3.2],
    ['eSUN', 'PLA+ Warm White', '#f6efe2', 5.2],
    ['eSUN', 'PLA+ Bone White', '#e8e0cf', 4.2],
    ['eSUN', 'PLA+ Beige', '#dfc5a4', 4.0],
    ['eSUN', 'PLA+ Light Brown', '#b5835a', 2.8],
    ['Prusament', 'PLA Jet Black', '#111215', 0.5],
    ['Prusament', 'PLA Pristine White', '#fafaf8', 5.2],
    ['Prusament', 'PLA Oh My Gold', '#c99b3b', 2.8],
    ['Prusament', 'PLA Viva La Bronze', '#8c673c', 1.8]
  ];

  const SPOOL_CATALOG = CATALOG_RAW.map((it) => {
    const low = it[1].toLowerCase();
    const type = low.includes('silk') ? 'PLA Silk'
      : (low.includes('matte') ? 'PLA Matte'
        : (low.includes('metal') ? 'PLA Metal' : 'PLA Basic'));
    return {
      id: `${it[0]}__${it[1]}`.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
      brand: it[0],
      name: `${it[0]} ${it[1]}`,
      shortName: it[1],
      color: it[2].toUpperCase(),
      hex: it[2].toUpperCase(),
      td: it[3],
      type
    };
  });

  let ownedSpoolIds = new Set();
  let customSpools = [];

  function loadSpoolRack() {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(SPOOL_RACK_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.ownedIds)) {
        ownedSpoolIds = new Set(parsed.ownedIds.map(String));
      }
      if (Array.isArray(parsed.customSpools)) {
        customSpools = parsed.customSpools.filter((s) => s && (s.hex || s.color)).map((s, i) => {
          const hx = /^#[0-9a-f]{6}$/i.test(String(s.hex || s.color)) ? String(s.hex || s.color).toUpperCase() : '#38BDF8';
          return {
            id: String(s.id || `custom_${Date.now()}_${i}`),
            brand: String(s.brand || 'Custom').slice(0, 32),
            name: String(s.name || 'Custom Spool').slice(0, 48),
            shortName: String(s.shortName || s.name || 'Custom Spool').slice(0, 36),
            color: hx,
            hex: hx,
            td: parseFloat(s.td) || 2.0,
            type: String(s.type || 'PLA Basic'),
            isCustom: true
          };
        });
      }
    } catch (_) {}
  }

  function saveSpoolRack() {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(SPOOL_RACK_KEY, JSON.stringify({
        ownedIds: Array.from(ownedSpoolIds),
        customSpools
      }));
    } catch (_) {}
  }

  function getAllSpools() {
    return [...customSpools, ...SPOOL_CATALOG];
  }

  function getOwnedSpools() {
    return getAllSpools().filter((s) => ownedSpoolIds.has(s.id));
  }

  function isSpoolOwned(id) {
    return ownedSpoolIds.has(id);
  }

  function toggleOwnedSpool(id) {
    if (ownedSpoolIds.has(id)) ownedSpoolIds.delete(id);
    else ownedSpoolIds.add(id);
    saveSpoolRack();
    return ownedSpoolIds.has(id);
  }

  function addCustomSpool(brand, name, hex, td = 2.0, type = 'PLA Basic') {
    const cleanHex = /^#[0-9a-f]{6}$/i.test(String(hex)) ? String(hex).toUpperCase() : '#38BDF8';
    const item = {
      id: `custom_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      brand: String(brand || 'Atelier').slice(0, 28),
      name: String(name || 'Custom PLA').slice(0, 44),
      shortName: String(name || 'Custom PLA').slice(0, 34),
      color: cleanHex,
      hex: cleanHex,
      td: Math.max(0.2, Math.min(20, parseFloat(td) || 2.0)),
      type: String(type || 'PLA Basic'),
      isCustom: true
    };
    customSpools.unshift(item);
    ownedSpoolIds.add(item.id);
    saveSpoolRack();
    return item;
  }

  function hexToRgb(hex) {
    const c = (hex || '#CCCCCC').replace('#', '');
    const n = parseInt(c.length === 3 ? c.split('').map((x) => x + x).join('') : c, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToLab(r, g, b) {
    const sr = r / 255, sg = g / 255, sb = b / 255;
    const f = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const lr = f(sr), lg = f(sg), lb = f(sb);
    const x = (lr * 0.4124 + lg * 0.3576 + lb * 0.1805) / 0.95047;
    const y = (lr * 0.2126 + lg * 0.7152 + lb * 0.0722) / 1.00000;
    const z = (lr * 0.0193 + lg * 0.1192 + lb * 0.9505) / 1.08883;
    const g2 = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const fx = g2(x), fy = g2(y), fz = g2(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }

  function labDeltaE(hexA, hexB) {
    const [r1, g1, b1] = hexToRgb(hexA);
    const [r2, g2, b2] = hexToRgb(hexB);
    const [L1, a1, c1] = rgbToLab(r1, g1, b1);
    const [L2, a2, c2] = rgbToLab(r2, g2, b2);
    return Math.hypot(L1 - L2, a1 - a2, c1 - c2);
  }

  function findNearestSpool(targetHex, onlyOwned = false) {
    const pool = onlyOwned && getOwnedSpools().length > 0 ? getOwnedSpools() : getAllSpools();
    let best = pool[0], bestD = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const d = labDeltaE(targetHex, pool[i].hex);
      if (d < bestD) { bestD = d; best = pool[i]; }
    }
    return best ? { spool: best, deltaE: +bestD.toFixed(1) } : null;
  }

  function getFlushGrams(hexA, hexB) {
    if (!hexA || !hexB || hexA.toUpperCase() === hexB.toUpperCase()) return 0;
    const [r1, g1, b1] = hexToRgb(hexA);
    const [r2, g2, b2] = hexToRgb(hexB);
    const l1 = (r1 * 0.299 + g1 * 0.587 + b1 * 0.114) / 255;
    const l2 = (r2 * 0.299 + g2 * 0.587 + b2 * 0.114) / 255;
    // Purging dark -> bright needs ~2.2x more flush volume than bright -> dark
    const lumJump = l2 > l1 ? (l2 - l1) * 1.45 + 0.35 : (l1 - l2) * 0.72 + 0.25;
    const chromaDiff = Math.hypot(r1 - r2, g1 - g2, b1 - b2) / 441.67;
    const mm3 = Math.round(90 + (lumJump * 185 + chromaDiff * 130));
    return (mm3 * 1.24) / 1000;
  }

  /**
   * Exact Midpoint Z-Layer Slicer Telemetry across current avatar mesh triangles
   */
  function analyzeAvatarPrintLayers(avatarRoot, heightMm = 150, opts = {}) {
    if (!avatarRoot || !window.AvatarExporters || typeof window.AvatarExporters.collectWeldedMeshesAndColors !== 'function') {
      return null;
    }
    const layerH = Math.max(0.08, Math.min(0.40, parseFloat(opts.layerHeightMm) || 0.16));
    const collected = window.AvatarExporters.collectWeldedMeshesAndColors(avatarRoot, heightMm, {
      amsMaxSpools: opts.amsMaxSpools || 16,
      layFlatMedallion: !!opts.layFlatMedallion
    });
    const verts = collected.vertices || [];
    const tris = collected.triangles || [];
    const palette = collected.palette || [];
    if (!verts.length || !tris.length) return null;

    let minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < verts.length; i++) {
      const z = verts[i][2];
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const spanMm = Math.max(1.0, maxZ - minZ);
    const layerCount = Math.max(8, Math.min(1800, Math.ceil(spanMm / layerH)));
    const actualLayerH = spanMm / layerCount;

    const layerSlotMasks = new Int32Array(layerCount);
    const slotAreas = new Float32Array(palette.length);
    let totalArea = 0;
    let signedVol6 = 0;

    for (let t = 0; t < tris.length; t++) {
      const tr = tris[t];
      const p0 = verts[tr.v1], p1 = verts[tr.v2], p2 = verts[tr.v3];
      const lo = Math.min(p0[2], p1[2], p2[2]);
      const hi = Math.max(p0[2], p1[2], p2[2]);
      const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
      const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
      const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
      const area = 0.5 * Math.hypot(cx, cy, cz);
      totalArea += area;
      signedVol6 += p0[0] * (p1[1] * p2[2] - p1[2] * p2[1])
                  + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2])
                  + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);

      const s = Math.max(0, Math.min(palette.length - 1, tr.slot || 0));
      slotAreas[s] += area;
      const bit = 1 << Math.min(30, s);
      const l0 = Math.max(0, Math.min(layerCount - 1, Math.ceil((lo - minZ) / actualLayerH - 0.5)));
      const l1 = Math.max(0, Math.min(layerCount - 1, Math.floor((hi - minZ) / actualLayerH - 0.5)));
      if (l0 <= l1) {
        for (let l = l0; l <= l1; l++) layerSlotMasks[l] |= bit;
      } else {
        const midL = Math.max(0, Math.min(layerCount - 1, Math.floor(((lo + hi) * 0.5 - minZ) / actualLayerH)));
        layerSlotMasks[midL] |= bit;
      }
    }

    const cumulativeSwaps = new Uint32Array(layerCount);
    const slotFlushGrams = new Float32Array(palette.length);
    let totalSwaps = 0;
    let purgeGrams = 0;
    let prevSlot = -1;
    let multiColorLayers = 0;

    for (let l = 0; l < layerCount; l++) {
      const mask = layerSlotMasks[l];
      const active = [];
      for (let s = 0; s < palette.length && s < 16; s++) {
        if ((mask & (1 << s)) !== 0) active.push(s);
      }
      if (active.length === 0) {
        cumulativeSwaps[l] = totalSwaps;
        continue;
      }
      if (active.length > 1) multiColorLayers++;

      // Nearest-next swap ordering keeping prevSlot first on layer entry to minimize filament cuts!
      if (prevSlot >= 0 && active.includes(prevSlot)) {
        const idx = active.indexOf(prevSlot);
        active.splice(idx, 1);
        active.unshift(prevSlot);
      }
      for (let i = 0; i < active.length; i++) {
        const cur = active[i];
        if (prevSlot >= 0 && cur !== prevSlot) {
          totalSwaps++;
          const fg = getFlushGrams(palette[prevSlot]?.color, palette[cur]?.color);
          purgeGrams += fg;
          slotFlushGrams[cur] += fg;
        }
        prevSlot = cur;
      }
      cumulativeSwaps[l] = totalSwaps;
    }

    // Physical weight calibration (handles infill + perimeters cleanly whether manifold closed vol or composite multi-shell)
    const closedVolCm3 = Math.abs(signedVol6) / 6000;
    const estVolCm3 = closedVolCm3 > 2.5 ? closedVolCm3 : Math.max(8, (totalArea / 100) * 0.28);
    const partGrams = Math.max(opts.layFlatMedallion ? 7 : 12, Math.round(estVolCm3 * 0.44));
    const usedSlots = [];
    for (let s = 0; s < palette.length; s++) {
      if (slotAreas[s] > 0) {
        const pct = Math.max(1, Math.round((slotAreas[s] / Math.max(1e-6, totalArea)) * 100));
        const spoolMatch = findNearestSpool(palette[s].color, false);
        usedSlots.push({
          idx: s,
          slot: s + 1,
          color: palette[s].color,
          name: palette[s].name || `AMS #${s + 1}`,
          pct,
          partGrams: +((partGrams * (slotAreas[s] / Math.max(1e-6, totalArea)))).toFixed(1),
          purgeGrams: +slotFlushGrams[s].toFixed(1),
          spoolName: spoolMatch ? spoolMatch.spool.name : 'PLA Basic',
          spoolType: spoolMatch ? spoolMatch.spool.type : 'PLA Basic'
        });
      }
    }

    const primeTowerGrams = usedSlots.length > 1 ? +(multiColorLayers * 0.14).toFixed(1) : 0;
    const totalPurgeGrams = +(purgeGrams + primeTowerGrams).toFixed(1);
    const totalGrams = +(partGrams + totalPurgeGrams).toFixed(1);
    const estMinutes = Math.max(18, Math.round((partGrams * 2.25) + (totalSwaps * 1.28) + (primeTowerGrams * 0.8) + heightMm * 0.14));

    return {
      layerCount,
      layerH,
      spanMm,
      minZ,
      maxZ,
      layerSlotMasks,
      cumulativeSwaps,
      totalSwaps,
      multiColorLayers,
      partGrams,
      purgeGrams: +purgeGrams.toFixed(1),
      primeTowerGrams,
      totalPurgeGrams,
      totalGrams,
      estMinutes,
      usedSlots,
      palette,
      openEdges: collected.openEdges || 0,
      trisCount: tris.length
    };
  }

  function computeEtsyCostBreakdown(analysis, opts = {}) {
    if (!analysis) return null;
    const kgPrice = Math.max(8, parseFloat(opts.kgPrice) || 24);
    const kwhPrice = Math.max(0, parseFloat(opts.kwhPrice) || 0.18);
    const packCost = Math.max(0, parseFloat(opts.packCost) || 1.8);
    const feePct = Math.max(0, Math.min(45, parseFloat(opts.feePct) || 12));
    const markup = Math.max(1.5, parseFloat(opts.markup) || 3.2);

    const filCost = (analysis.totalGrams / 1000) * kgPrice;
    const elecCost = ((analysis.estMinutes / 60) * 0.12) * kwhPrice;
    const prodCost = filCost + elecCost + packCost;
    const retail = Math.max(prodCost * markup, (prodCost + 3.0) / Math.max(0.2, 1 - feePct / 100));
    const fees = retail * (feePct / 100);
    const profit = retail - prodCost - fees;

    return {
      filCost: +filCost.toFixed(2),
      elecCost: +elecCost.toFixed(2),
      prodCost: +prodCost.toFixed(2),
      retail: +retail.toFixed(2),
      fees: +fees.toFixed(2),
      profit: +profit.toFixed(2)
    };
  }

  /**
   * Non-destructive 3D Paint / Crevice AO Overlay Renderer on any Mesh
   * Keeps underlying geometry 100% indexed & sealed (0 open edges in .3MF/.STL!), while matching WebGL 1:1.
   */
  function syncPaintOverlayForMesh(mesh) {
    if (!mesh || !mesh.geometry) return;
    const existing = mesh.children ? mesh.children.find((c) => c.userData && c.userData.isPaintOverlay) : null;
    const slots = mesh.userData.triPaintSlots;
    const pal = mesh.userData.triPaintPalette;
    if (!slots || !pal || pal.length <= 1) {
      if (existing) {
        mesh.remove(existing);
        if (existing.geometry) existing.geometry.dispose();
        if (existing.material) existing.material.dispose();
      }
      return;
    }

    const geo = mesh.geometry;
    const pAttr = geo.attributes.position;
    const idxAttr = geo.index;
    const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(pAttr.count / 3);
    const posOut = [];
    const colOut = [];
    const cTmp = new THREE.Color();

    for (let t = 0; t < triCount && t < slots.length; t++) {
      const ps = slots[t];
      if (!ps || ps <= 0 || !pal[ps]) continue;
      cTmp.set(pal[ps]).convertSRGBToLinear();
      const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
      const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;
      posOut.push(
        pAttr.getX(i0), pAttr.getY(i0), pAttr.getZ(i0),
        pAttr.getX(i1), pAttr.getY(i1), pAttr.getZ(i1),
        pAttr.getX(i2), pAttr.getY(i2), pAttr.getZ(i2)
      );
      colOut.push(
        cTmp.r, cTmp.g, cTmp.b,
        cTmp.r, cTmp.g, cTmp.b,
        cTmp.r, cTmp.g, cTmp.b
      );
    }

    if (!posOut.length) {
      if (existing) {
        mesh.remove(existing);
        if (existing.geometry) existing.geometry.dispose();
        if (existing.material) existing.material.dispose();
      }
      return;
    }

    const oGeo = new THREE.BufferGeometry();
    oGeo.setAttribute('position', new THREE.Float32BufferAttribute(posOut, 3));
    oGeo.setAttribute('color', new THREE.Float32BufferAttribute(colOut, 3));
    oGeo.computeVertexNormals();

    if (existing) {
      if (existing.geometry) existing.geometry.dispose();
      existing.geometry = oGeo;
      existing.visible = true;
    } else {
      const oMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.48,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      const ov = new THREE.Mesh(oGeo, oMat);
      ov.name = 'tri_paint_overlay';
      ov.userData.isPaintOverlay = true;
      ov.userData.ignoreExport = true;
      ov.userData.isHelper = true;
      ov.castShadow = false;
      ov.receiveShadow = true;
      mesh.add(ov);
    }
  }

  function registerMeshPaintHex(mesh, hexRaw) {
    const hex = (hexRaw || '#14171C').toUpperCase();
    const geo = mesh.geometry;
    const pAttr = geo.attributes.position;
    const idxAttr = geo.index;
    const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(pAttr.count / 3);
    if (!mesh.userData.triPaintSlots || mesh.userData.triPaintSlots.length !== triCount) {
      mesh.userData.triPaintSlots = new Uint8Array(triCount);
    }
    if (!Array.isArray(mesh.userData.triPaintPalette)) {
      mesh.userData.triPaintPalette = [null];
    }
    let idx = mesh.userData.triPaintPalette.indexOf(hex);
    if (idx <= 0) {
      idx = mesh.userData.triPaintPalette.length;
      if (idx > 250) idx = mesh.userData.triPaintPalette.length - 1;
      else mesh.userData.triPaintPalette.push(hex);
    }
    return idx;
  }

  /**
   * 1-Click Crevice AO Wash on Figurine Costume / Armor / Accessories
   * Evaluates vertex concavity vs vertex-smooth normal + inward cavity score -> paints deep grooves!
   */
  function applyCreviceWashToAvatar(avatarRoot, washHex = '#14171C', sensitivity = 0.44) {
    if (!avatarRoot) return 0;
    let totalPainted = 0;
    const cutoff = Math.max(0.18, 0.78 - sensitivity * 0.65);

    avatarRoot.traverse((mesh) => {
      if (!mesh.isMesh || !mesh.visible || !mesh.geometry) return;
      if (mesh.userData.ignoreExport || mesh.userData.isHelper || mesh.userData.isPaintOverlay) return;
      const nLow = (mesh.name || '').toLowerCase();
      // Preserve human facial identity, eyes & lips untouched; wash suits, capes, pedestals & armor!
      if (nLow.includes('head_face') || nLow.includes('base') || nLow.includes('plaque') || nLow.includes('ear')) return;

      const geo = mesh.geometry;
      const pAttr = geo.attributes.position;
      if (!pAttr) return;
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const nAttr = geo.attributes.normal;
      const idxAttr = geo.index;
      const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(pAttr.count / 3);
      if (triCount < 8) return;

      // Compute smooth centroid & per-triangle sharpness/dihedral concavity relative to neighboring vertices
      geo.computeBoundingBox();
      const box = geo.boundingBox;
      const cx0 = (box.min.x + box.max.x) * 0.5;
      const cy0 = (box.min.y + box.max.y) * 0.5;
      const cz0 = (box.min.z + box.max.z) * 0.5;
      const radMax = Math.max(0.05, box.min.distanceTo(box.max) * 0.5);

      const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
      const ab = new THREE.Vector3(), ac = new THREE.Vector3(), fn = new THREE.Vector3();
      const vn = new THREE.Vector3(), toOut = new THREE.Vector3();

      const washIdx = registerMeshPaintHex(mesh, washHex);
      const slots = mesh.userData.triPaintSlots;
      let meshPainted = 0;

      for (let t = 0; t < triCount; t++) {
        const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
        const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;
        vA.fromBufferAttribute(pAttr, i0);
        vB.fromBufferAttribute(pAttr, i1);
        vC.fromBufferAttribute(pAttr, i2);
        ab.subVectors(vB, vA);
        ac.subVectors(vC, vA);
        fn.crossVectors(ab, ac);
        const fLen = fn.length();
        if (fLen < 1e-8) continue;
        fn.divideScalar(fLen);

        // Compare triangle normal vs averaged smooth vertex normal + inward crease test
        vn.fromBufferAttribute(nAttr, i0)
          .add(new THREE.Vector3().fromBufferAttribute(nAttr, i1))
          .add(new THREE.Vector3().fromBufferAttribute(nAttr, i2))
          .normalize();
        const curV = 1.0 - Math.max(-1, Math.min(1, fn.dot(vn)));
        const mx = (vA.x + vB.x + vC.x) / 3, my = (vA.y + vB.y + vC.y) / 3, mz = (vA.z + vB.z + vC.z) / 3;
        toOut.set(mx - cx0, my - cy0, mz - cz0);
        const radialRatio = toOut.length() / radMax;
        toOut.normalize();
        const inwardFold = Math.max(0, 0.35 - Math.max(-1, fn.dot(toOut)));
        const downCrease = Math.max(0, -fn.y * 0.25);

        const score = (curV * 2.4) + (inwardFold * 1.15) + ((1 - Math.min(1, radialRatio)) * 0.42) + downCrease;
        if (score >= cutoff) {
          slots[t] = washIdx;
          meshPainted++;
        }
      }
      if (meshPainted > 0) {
        totalPainted += meshPainted;
        syncPaintOverlayForMesh(mesh);
      }
    });
    return totalPainted;
  }

  function clearAllPaintOverlays(avatarRoot) {
    if (!avatarRoot) return 0;
    let cleared = 0;
    avatarRoot.traverse((mesh) => {
      if (!mesh.isMesh) return;
      if (mesh.userData && mesh.userData.triPaintSlots) {
        delete mesh.userData.triPaintSlots;
        delete mesh.userData.triPaintPalette;
        cleared++;
      }
      syncPaintOverlayForMesh(mesh);
    });
    return cleared;
  }

  function renderZSwapSpectrum(canvasEl, analysis, sliceRatio = 1.0) {
    if (!canvasEl || !analysis || !analysis.layerCount) return;
    const ctx = canvasEl.getContext('2d');
    const w = canvasEl.width || 24, h = canvasEl.height || 180;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#090e1a';
    ctx.fillRect(0, 0, w, h);
    const palette = analysis.palette || [];
    const masks = analysis.layerSlotMasks || [];
    const N = analysis.layerCount;
    const bands = Math.min(h, N);
    for (let y = 0; y < bands; y++) {
      const lIdx = Math.min(N - 1, Math.floor((y / bands) * N));
      const mask = masks[lIdx] || 1;
      const cols = [];
      for (let s = 0; s < palette.length && s < 16; s++) {
        if ((mask & (1 << s)) !== 0) cols.push(palette[s].color || '#ffffff');
      }
      if (!cols.length) cols.push('#334155');
      const py = h - Math.round(((y + 1) / bands) * h);
      const bh = Math.max(1, Math.ceil(h / bands));
      const sw = w / cols.length;
      cols.forEach((c, ci) => {
        ctx.fillStyle = c;
        ctx.fillRect(ci * sw, py, sw + 0.5, bh);
      });
    }
    const lineY = Math.max(1, Math.min(h - 2, Math.round(h - sliceRatio * h)));
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, lineY - 1, w, 2.5);
  }

  let _slicePlane = null;
  function applyZSliceToAvatar(ratio, avatarRoot, scene, renderer, infoOutEl = null, layerHeightMm = 0.16, targetHeightMm = 150) {
    if (!avatarRoot || !renderer) return;
    const clamped = Math.max(0.02, Math.min(1.0, parseFloat(ratio) || 1.0));
    const enableClip = clamped < 0.999;
    renderer.localClippingEnabled = true;

    const box = new THREE.Box3();
    avatarRoot.traverse((o) => {
      if (o.isMesh && o.visible && !o.userData.ignoreExport && !o.userData.isHelper) box.expandByObject(o);
    });
    if (box.isEmpty()) return;

    if (!_slicePlane) _slicePlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10);
    const curY = box.min.y + (box.max.y - box.min.y) * clamped;
    _slicePlane.constant = curY + 0.004;

    const planes = enableClip ? [_slicePlane] : null;
    avatarRoot.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (o.userData.ignoreExport || o.userData.isHelper) {
        if (!o.userData.isPaintOverlay) return;
      }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (!m) return;
        const wasOn = !!(m.clippingPlanes && m.clippingPlanes.length > 0);
        m.clippingPlanes = planes;
        if (enableClip) m.side = THREE.DoubleSide;
        if (wasOn !== enableClip) m.needsUpdate = true;
      });
    });

    if (infoOutEl) {
      const totL = Math.max(1, Math.round(targetHeightMm / Math.max(0.08, layerHeightMm)));
      const curL = Math.max(1, Math.min(totL, Math.round(totL * clamped)));
      infoOutEl.textContent = enableClip
        ? `Z: ${curL}/${totL} (${(targetHeightMm * clamped).toFixed(0)}mm)`
        : `${totL} c. (${Math.round(targetHeightMm)}mm)`;
    }
    return { active: enableClip, ratio: clamped, worldY: curY };
  }

  return {
    SPOOL_RACK_KEY,
    SPOOL_CATALOG,
    loadSpoolRack,
    saveSpoolRack,
    getAllSpools,
    getOwnedSpools,
    isSpoolOwned,
    toggleOwnedSpool,
    addCustomSpool,
    labDeltaE,
    findNearestSpool,
    getFlushGrams,
    analyzeAvatarPrintLayers,
    computeEtsyCostBreakdown,
    syncPaintOverlayForMesh,
    registerMeshPaintHex,
    applyCreviceWashToAvatar,
    clearAllPaintOverlays,
    renderZSwapSpectrum,
    applyZSliceToAvatar
  };
})();
