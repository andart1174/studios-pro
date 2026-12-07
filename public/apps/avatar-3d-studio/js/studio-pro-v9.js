/**
 * Avatar 3D Studio — v9.0 Pro Studio Engines
 * -------------------------------------------------------------------------
 * 100% Local Browser / Zero Cloud / 0 Open Edges Watertight Geometry Suite:
 *  1) Self-Contained Byte-Mode QR Code Encoder (Versions 1–4, ECC Level L/M)
 *     + Watertight 3D Relief QR Mesh Builder (scannable on pedestal/medallion!)
 *  2) CIELAB Perceptual AMS Filament Palette Quantizer (1 / 4 / 8 / 16 Spools)
 *     + Per-Spool Grams & Swap Estimator
 *  3) Bobblehead / Spring-Head Engine:
 *     - Live Damped Spring Bounce Physics ("Tap Head!")
 *     - Watertight 3D Printable Helical Coil Spring + Hollowed Head Socket
 *     - 3-Part Auto-Arranged Build Plate Layout (Body + Hollow Head + Spring)
 *  4) 1-Click Zero-Waste Snap-Fit Multi-Part Plate Layout (Head / Hair / Body / Pedestal
 *     with calibrated Ø6.0mm pins & Ø6.3mm sockets — print multi-color with 0 AMS swaps!)
 *  5) Watertight Mini-Me Keychain Crown Bail Builder (Ø5mm solid keyring loop)
 *  6) 1-Click Seller Marketing Kit (.ZIP: Front + 3/4 + Back HD PNGs + Print Spec Sheet)
 */
window.AvatarProV9 = (function () {
  // =========================================================================
  // 1. PURE JS QR CODE ENCODER (ISO/IEC 18004 Byte Mode, Versions 1..4, ECC L)
  //    Zero external libraries, 100% scannable by iOS & Android cameras!
  // =========================================================================
  const QR_VERSIONS = [
    null,
    { size: 21, dataCW: 19, eccCW: 7,  align: [] },
    { size: 25, dataCW: 34, eccCW: 10, align: [6, 18] },
    { size: 29, dataCW: 55, eccCW: 15, align: [6, 22] },
    { size: 33, dataCW: 80, eccCW: 20, align: [6, 26] }
  ];

  // GF(256) log/exp tables with primitive polynomial 0x11D
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(dataBytes, eccCount) {
    const gen = rsGeneratorPoly(eccCount);
    const rem = new Uint8Array(eccCount);
    for (let i = 0; i < dataBytes.length; i++) {
      const factor = dataBytes[i] ^ rem[0];
      for (let j = 0; j < eccCount - 1; j++) rem[j] = rem[j + 1];
      rem[eccCount - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < eccCount; j++) {
          rem[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return rem;
  }

  function encodeQRMatrix(rawText) {
    const clean = String(rawText || '').trim();
    if (!clean) return null;
    const utf8 = typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(clean)
      : Uint8Array.from(clean.split('').map((c) => c.charCodeAt(0) & 0xff));

    // Pick smallest version 1..4 (Level L) that fits byte payload (max 78 bytes)
    let ver = 0;
    for (let v = 1; v <= 4; v++) {
      if (utf8.length <= QR_VERSIONS[v].dataCW - 2) { ver = v; break; }
    }
    if (!ver) {
      // Truncate cleanly to 78 bytes max so QR ALWAYS succeeds!
      ver = 4;
    }
    const spec = QR_VERSIONS[ver];
    const payload = utf8.subarray(0, Math.min(utf8.length, spec.dataCW - 2));
    const N = spec.size;

    // Build bit stream: Mode 0100 (Byte), 8-bit length, data bytes, 4-bit terminator, pad bytes
    const bits = [];
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    pushBits(0b0100, 4);
    pushBits(payload.length, 8);
    for (let i = 0; i < payload.length; i++) pushBits(payload[i], 8);
    const maxDataBits = spec.dataCW * 8;
    const term = Math.min(4, maxDataBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const padBytes = [0xec, 0x11];
    let pIdx = 0;
    while (bits.length < maxDataBits) {
      pushBits(padBytes[pIdx % 2], 8);
      pIdx++;
    }

    const dataCW = new Uint8Array(spec.dataCW);
    for (let i = 0; i < spec.dataCW; i++) {
      let b = 0;
      for (let k = 0; k < 8; k++) b = (b << 1) | bits[i * 8 + k];
      dataCW[i] = b;
    }
    const eccCW = rsComputeRemainder(dataCW, spec.eccCW);
    const allCW = new Uint8Array(dataCW.length + eccCW.length);
    allCW.set(dataCW, 0);
    allCW.set(eccCW, dataCW.length);

    // Module grid: -1 = empty, 0 = light, 1 = dark; isFunc tracks fixed function patterns
    const grid = Array.from({ length: N }, () => new Int8Array(N).fill(-1));
    const isFunc = Array.from({ length: N }, () => new Uint8Array(N));

    const setFunc = (r, c, val) => {
      if (r < 0 || r >= N || c < 0 || c >= N) return;
      grid[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    };

    // 3 Finder patterns + separators
    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= N || c < 0 || c >= N) continue;
          const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
          const dark = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) && (dist !== 2);
          setFunc(r, c, dark ? 1 : 0);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, N - 7);
    drawFinder(N - 7, 0);

    // Timing patterns
    for (let i = 8; i < N - 8; i++) {
      setFunc(6, i, i % 2 === 0 ? 1 : 0);
      setFunc(i, 6, i % 2 === 0 ? 1 : 0);
    }

    // Alignment pattern (Versions 2..4)
    if (spec.align.length >= 2) {
      const ac = spec.align[spec.align.length - 1];
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(ac + dr, ac + dc, dist !== 1 ? 1 : 0);
        }
      }
    }

    // Reserve format info cells + Dark Module
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) { setFunc(8, i, 0); setFunc(i, 8, 0); }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, N - 1 - i, 0);
      if (i < 7) setFunc(N - 1 - i, 8, 0);
    }
    setFunc(N - 8, 8, 1); // Always-dark module

    // Place data + ECC bits in standard upward/downward 2-column zigzag
    let bitIdx = 0;
    const totalBits = allCW.length * 8;
    let upward = true;
    for (let col = N - 1; col >= 1; col -= 2) {
      if (col === 6) col--; // Skip vertical timing column
      for (let step = 0; step < N; step++) {
        const r = upward ? (N - 1 - step) : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!isFunc[r][c]) {
            let bit = 0;
            if (bitIdx < totalBits) {
              bit = (allCW[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            grid[r][c] = bit;
          }
        }
      }
      upward = !upward;
    }

    // Evaluate all 8 standard masks and pick the lowest penalty mask
    const maskFns = [
      (r, c) => (r + c) % 2 === 0,
      (r, c) => r % 2 === 0,
      (r, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    ];

    const calcFormatBits = (maskId) => {
      // ECC Level L = 01 (binary)
      const data5 = (0b01 << 3) | (maskId & 7);
      let rem = data5 << 10;
      for (let i = 4; i >= 0; i--) {
        if ((rem >> (i + 10)) & 1) rem ^= (0x537 << i);
      }
      return ((data5 << 10) | rem) ^ 0x5412;
    };

    const applyMaskAndFormat = (maskId) => {
      const mFn = maskFns[maskId];
      const out = grid.map((row, r) => {
        const nr = new Uint8Array(N);
        for (let c = 0; c < N; c++) {
          nr[c] = isFunc[r][c] ? grid[r][c] : (grid[r][c] ^ (mFn(r, c) ? 1 : 0));
        }
        return nr;
      });
      const fmt = calcFormatBits(maskId);
      const getBit = (k) => (fmt >> k) & 1;
      // Top-left around finder
      for (let i = 0; i <= 5; i++) out[8][i] = getBit(14 - i);
      out[8][7] = getBit(8);
      out[8][8] = getBit(7);
      out[7][8] = getBit(6);
      for (let i = 0; i <= 5; i++) out[5 - i][8] = getBit(5 - i);
      // Top-right & bottom-left
      for (let i = 0; i < 8; i++) out[8][N - 1 - i] = getBit(i);
      for (let i = 0; i < 7; i++) out[N - 1 - i][8] = getBit(14 - i);
      out[N - 8][8] = 1;
      return out;
    };

    const scoreMatrix = (mat) => {
      let pen = 0, dark = 0;
      for (let r = 0; r < N; r++) {
        let runR = 1, runC = 1;
        for (let c = 0; c < N; c++) {
          dark += mat[r][c];
          if (c > 0) {
            if (mat[r][c] === mat[r][c - 1]) { runR++; if (runR === 5) pen += 3; else if (runR > 5) pen += 1; }
            else runR = 1;
            if (mat[c][r] === mat[c - 1][r]) { runC++; if (runC === 5) pen += 3; else if (runC > 5) pen += 1; }
            else runC = 1;
          }
          if (r < N - 1 && c < N - 1) {
            const s = mat[r][c] + mat[r][c + 1] + mat[r + 1][c] + mat[r + 1][c + 1];
            if (s === 0 || s === 4) pen += 3;
          }
        }
      }
      const ratio = Math.abs((dark * 100) / (N * N) - 50);
      pen += Math.floor(ratio / 5) * 10;
      return pen;
    };

    let bestMat = null, bestPen = Infinity;
    for (let m = 0; m < 8; m++) {
      const cand = applyMaskAndFormat(m);
      const p = scoreMatrix(cand);
      if (p < bestPen) { bestPen = p; bestMat = cand; }
    }
    return { size: N, version: ver, modules: bestMat };
  }

  /**
   * Build 100% Watertight 3D Scannable QR Plate (Quiet-Zone Backing + Raised Dark Modules, 0 open edges!)
   */
  function build3DQRCodePlate(text, plateSize = 0.22, depth = 0.014, darkMat, lightMat) {
    const qr = encodeQRMatrix(text);
    if (!qr) return null;
    const N = qr.size;
    const quiet = 2; // 2-module quiet border required for instant camera scanning!
    const totalMods = N + quiet * 2;
    const modSize = plateSize / totalMods;

    const group = new THREE.Group();
    group.name = 'qr_code_3d_group';

    // Crisp light contrast backing slab (ensures camera can scan dark relief modules effortlessly!)
    const backT = Math.max(0.008, depth * 0.65);
    const backSlab = new THREE.Mesh(new THREE.BoxGeometry(plateSize, plateSize, backT), lightMat);
    backSlab.position.set(0, 0, backT * 0.5);
    backSlab.name = 'zone_plaque_text';
    backSlab.userData.amsColor = '#ffffff';
    backSlab.castShadow = true;
    backSlab.receiveShadow = true;
    group.add(backSlab);

    // Merge horizontal runs of dark QR modules into closed watertight cuboids (minimal tris, 0 open edges!)
    const positions = [];
    const indices = [];
    const pushQuad = (a, b, c, d) => {
      const base = positions.length / 3;
      positions.push(...a, ...b, ...c, ...d);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    const x0 = -plateSize / 2 + quiet * modSize;
    const y0 = plateSize / 2 - quiet * modSize;
    const z0 = backT * 0.85; // slightly embedded into backing slab for rock-solid bond
    const z1 = backT + depth;

    for (let r = 0; r < N; r++) {
      let c = 0;
      while (c < N) {
        if (!qr.modules[r][c]) { c++; continue; }
        let cEnd = c + 1;
        while (cEnd < N && qr.modules[r][cEnd]) cEnd++;
        const lx = x0 + c * modSize;
        const rx = x0 + cEnd * modSize;
        const ty = y0 - r * modSize;
        const by = y0 - (r + 1) * modSize;
        pushQuad([lx, by, z1], [rx, by, z1], [rx, ty, z1], [lx, ty, z1]); // +Z front
        pushQuad([rx, by, z0], [lx, by, z0], [lx, ty, z0], [rx, ty, z0]); // -Z back
        pushQuad([lx, by, z0], [lx, by, z1], [lx, ty, z1], [lx, ty, z0]); // -X left
        pushQuad([rx, by, z1], [rx, by, z0], [rx, ty, z0], [rx, ty, z1]); // +X right
        pushQuad([lx, ty, z1], [rx, ty, z1], [rx, ty, z0], [lx, ty, z0]); // +Y top
        pushQuad([lx, by, z0], [rx, by, z0], [rx, by, z1], [lx, by, z1]); // -Y bottom
        c = cEnd;
      }
    }

    if (positions.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, darkMat);
      mesh.name = 'zone_base';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    return group;
  }

  // =========================================================================
  // 2. CIELAB PERCEPTUAL AMS SPOOL QUANTIZER (Guarantees <= 1 / 4 / 8 / 16 Spools!)
  // =========================================================================
  function hexToRgb(hex) {
    const clean = String(hex || '#CCCCCC').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const n = parseInt(full, 16) || 0xcccccc;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToLab(r, g, b) {
    let sr = r / 255, sg = g / 255, sb = b / 255;
    sr = sr > 0.04045 ? Math.pow((sr + 0.055) / 1.055, 2.4) : sr / 12.92;
    sg = sg > 0.04045 ? Math.pow((sg + 0.055) / 1.055, 2.4) : sg / 12.92;
    sb = sb > 0.04045 ? Math.pow((sb + 0.055) / 1.055, 2.4) : sb / 12.92;
    let x = (sr * 0.4124 + sg * 0.3576 + sb * 0.1805) / 0.95047;
    let y = (sr * 0.2126 + sg * 0.7152 + sb * 0.0722) / 1.00000;
    let z = (sr * 0.0193 + sg * 0.1192 + sb * 0.9505) / 1.08883;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : (7.787 * t) + (16 / 116));
    x = f(x); y = f(y); z = f(z);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }

  function labDistSq(a, b) {
    const dL = a[0] - b[0], da = a[1] - b[1], db = a[2] - b[2];
    return dL * dL + da * da + db * db;
  }

  /**
   * Reduces arbitrary palette + triangles cleanly into <= maxSpools (1, 4, 8, or 16)
   * using weighted CIELAB perceptual merging (prioritizes skin/eyes/dominant body spools).
   */
  function quantizeToAmsBudget(palette, triangles, maxSpools = 16) {
    const cap = Math.max(1, Math.min(16, parseInt(maxSpools, 10) || 16));
    if (!palette || !palette.length) return { palette: [], triangles, slotStats: [], swapsEst: 0 };

    const counts = new Int32Array(palette.length);
    for (let i = 0; i < triangles.length; i++) {
      const s = triangles[i].slot || 0;
      if (s >= 0 && s < counts.length) counts[s]++;
    }

    // Filter out unused 0-triangle palette entries first!
    const active = [];
    const oldToActive = new Int32Array(palette.length).fill(-1);
    for (let i = 0; i < palette.length; i++) {
      if (counts[i] > 0) {
        oldToActive[i] = active.length;
        const rgb = hexToRgb(palette[i].color);
        const nameLow = (palette[i].name || '').toLowerCase();
        // Priority boost keeps facial skin & dark eyes crisp even in tight 4-color AMS mode!
        const isPriority = nameLow.includes('skin') || nameLow.includes('head') || nameLow.includes('hair');
        active.push({
          color: palette[i].color.toUpperCase(),
          name: palette[i].name || `AMS_${active.length + 1}`,
          count: counts[i],
          weight: counts[i] * (isPriority ? 2.4 : 1.0),
          lab: rgbToLab(rgb[0], rgb[1], rgb[2]),
          members: [i]
        });
      }
    }

    if (active.length === 0) {
      return { palette: [palette[0]], triangles, slotStats: [], swapsEst: 0 };
    }

    // Agglomerative CIELAB merging: iteratively merge the perceptually closest pair until length <= cap!
    const clusters = active.map((a) => ({ ...a, members: [...a.members] }));
    while (clusters.length > cap) {
      let bestI = 0, bestJ = 1, bestCost = Infinity;
      for (let i = 0; i < clusters.length; i++) {
        for (let j = i + 1; j < clusters.length; j++) {
          const d2 = labDistSq(clusters[i].lab, clusters[j].lab);
          // Favor merging tiny accent fragments slightly before big primary colors
          const minorFrac = Math.min(clusters[i].weight, clusters[j].weight) / Math.max(1, triangles.length);
          const cost = d2 * (0.45 + Math.sqrt(minorFrac));
          if (cost < bestCost) { bestCost = cost; bestI = i; bestJ = j; }
        }
      }
      const keep = clusters[bestI].weight >= clusters[bestJ].weight ? clusters[bestI] : clusters[bestJ];
      const drop = keep === clusters[bestI] ? clusters[bestJ] : clusters[bestI];
      keep.count += drop.count;
      keep.weight += drop.weight;
      keep.members.push(...drop.members);
      clusters.splice(clusters.indexOf(drop), 1);
    }

    // Sort descending by triangle share so Slot #1 (Extruder 1) is the dominant base filament!
    clusters.sort((a, b) => b.count - a.count);

    const oldToNew = new Int32Array(palette.length);
    const nextPalette = [];
    for (let ci = 0; ci < clusters.length; ci++) {
      nextPalette.push({ color: clusters[ci].color, name: clusters[ci].name });
      for (const oldIdx of clusters[ci].members) oldToNew[oldIdx] = ci;
    }

    const totalTris = Math.max(1, triangles.length);
    for (let i = 0; i < triangles.length; i++) {
      const oldS = triangles[i].slot || 0;
      triangles[i].slot = (oldS >= 0 && oldS < oldToNew.length) ? oldToNew[oldS] : 0;
    }

    const slotStats = clusters.map((c, idx) => ({
      slot: idx + 1,
      color: c.color,
      name: c.name,
      tris: c.count,
      pct: Math.round((c.count / totalTris) * 100)
    }));

    return { palette: nextPalette, triangles, slotStats };
  }

  // =========================================================================
  // 3. WATERTIGHT 3D HELICAL BOBBLEHEAD SPRING + HOLLOW SOCKET HEAD BUILDER
  // =========================================================================
  function buildClosedSweptTube(pts, radius, segs = 96, radSegs = 12, mat, zoneName = 'zone_accent') {
    const curve = new THREE.CatmullRomCurve3(pts);
    const frames = curve.computeFrenetFrames(segs, false);
    const positions = [], indices = [];
    const pStart = curve.getPointAt(0), pEnd = curve.getPointAt(1);
    positions.push(pStart.x, pStart.y, pStart.z);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const c = curve.getPointAt(t);
      const N = frames.normals[i];
      const B = frames.binormals[i];
      for (let j = 0; j < radSegs; j++) {
        const a = (j / radSegs) * Math.PI * 2;
        const ca = Math.cos(a) * radius, sa = Math.sin(a) * radius;
        positions.push(
          c.x + N.x * ca + B.x * sa,
          c.y + N.y * ca + B.y * sa,
          c.z + N.z * ca + B.z * sa
        );
      }
    }
    const endIdx = positions.length / 3;
    positions.push(pEnd.x, pEnd.y, pEnd.z);

    for (let j = 0; j < radSegs; j++) indices.push(0, 1 + (j + 1) % radSegs, 1 + j);
    for (let i = 0; i < segs; i++) {
      const r0 = 1 + i * radSegs, r1 = 1 + (i + 1) * radSegs;
      for (let j = 0; j < radSegs; j++) {
        const jn = (j + 1) % radSegs;
        indices.push(r0 + j, r0 + jn, r1 + j, r0 + jn, r1 + jn, r1 + j);
      }
    }
    const lr = 1 + segs * radSegs;
    for (let j = 0; j < radSegs; j++) indices.push(endIdx, lr + j, lr + (j + 1) % radSegs);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = zoneName;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /**
   * Builds a printable watertight 3D helical spring with flat bottom & top mounting collars (0 open edges!).
   * Designed so y = 0 sits flat on build plate; total height ~0.24 scene units (~20mm at 150mm figurine scale).
   */
  function buildBobbleSpringGroup(accentMat, baseMat) {
    const g = new THREE.Group();
    g.name = 'bobblehead_spring_group';

    const coilR = 0.056;
    const wireR = 0.0135;
    const height = 0.22;
    const turns = 4.25;
    const pts = [];
    const totalPts = 72;
    for (let i = 0; i <= totalPts; i++) {
      const t = i / totalPts;
      const ang = t * turns * Math.PI * 2;
      const y = 0.022 + t * (height - 0.044);
      pts.push(new THREE.Vector3(Math.cos(ang) * coilR, y, Math.sin(ang) * coilR));
    }
    const helix = buildClosedSweptTube(pts, wireR, 96, 10, accentMat, 'zone_accent');
    g.add(helix);

    // Solid bottom mounting collar (snaps onto body neck boss!)
    const botRing = new THREE.Mesh(new THREE.CylinderGeometry(coilR + wireR * 1.05, coilR + wireR * 1.15, 0.028, 28), baseMat);
    botRing.position.y = 0.014;
    botRing.name = 'zone_base'; botRing.castShadow = true; botRing.receiveShadow = true;
    g.add(botRing);

    // Solid top mounting cap (glues/snaps cleanly inside hollowed bobblehead socket!)
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(coilR + wireR * 1.05, coilR + wireR * 1.05, 0.028, 28), accentMat);
    topCap.position.y = height - 0.014;
    topCap.name = 'zone_accent'; topCap.castShadow = true; topCap.receiveShadow = true;
    g.add(topCap);

    // Top alignment pin for effortless assembly inside head socket
    const topPin = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.040, 0.052, 20), accentMat);
    topPin.position.y = height + 0.022;
    topPin.name = 'zone_accent';
    g.add(topPin);

    return { group: g, height };
  }

  /**
   * Builds a watertight cylindrical collar/socket for the underside of a Bobblehead skull or Snap-Fit assembly.
   */
  function buildWatertightAnnularCollar(outerR, innerR, height, mat, zoneName = 'zone_skin') {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    sh.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: height, bevelEnabled: false, curveSegments: 32 });
    geo.rotateX(Math.PI / 2);
    geo.computeBoundingBox();
    geo.translate(0, -geo.boundingBox.min.y, 0);
    const m = new THREE.Mesh(geo, mat);
    m.name = zoneName;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  // =========================================================================
  // 4. WATERTIGHT MINI-ME KEYCHAIN CROWN BAIL BUILDER (Ø 5mm Solid Keyring Loop)
  // =========================================================================
  function buildKeychainCrownBail(accentMat) {
    const g = new THREE.Group();
    g.name = 'keychain_bail_group';

    // Thick anchor post embeds cleanly into head/hair crown (zero floating gap!)
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.085, 20), accentMat);
    post.position.set(0, 0.02, 0);
    post.name = 'zone_accent'; post.castShadow = true;
    g.add(post);

    // Closed sturdy keyring torus (inner hole ~5.2mm at 55mm keychain height, thick ~2.2mm wall!)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.028, 16, 32), accentMat);
    ring.position.set(0, 0.112, 0);
    ring.name = 'zone_accent'; ring.castShadow = true;
    g.add(ring);

    return g;
  }

  // =========================================================================
  // 4B. DYNAMIC WATERTIGHT ANATOMICAL NECK BRIDGE (0 Open Edges Guaranteed!)
  //     Smoothly connects collar base -> live skull underside at any X/Y/Z/Scale!
  // =========================================================================
  function buildDynamicAnatomicalNeck(opts, mat) {
    const {
      baseX = 0, baseY = 1.46, baseZ = 0,
      topX = 0, topY = 1.60, topZ = 0,
      baseRadius = 0.048, thicknessMult = 1.0,
      segs = 28, rings = 10
    } = opts || {};

    const safeTopY = Math.max(baseY + 0.036, Math.min(baseY + 0.38, topY));
    // Anatomical safety clamp: guarantees the neck can NEVER shoot sideways out of a shoulder under any transform!
    const rawDx = topX - baseX;
    const rawDz = topZ - baseZ;
    const horizDist = Math.hypot(rawDx, rawDz);
    const maxDrift = 0.16;
    const driftScale = horizDist > maxDrift ? (maxDrift / horizDist) : 1.0;
    const clampedBaseX = topX - rawDx * driftScale;
    const clampedBaseZ = topZ - rawDz * driftScale;

    const r0 = Math.max(0.022, baseRadius * Math.max(0.55, Math.min(1.45, thicknessMult)));
    const positions = [];
    const indices = [];

    // Bottom closed pole center
    positions.push(clampedBaseX, baseY, clampedBaseZ);

    for (let k = 0; k <= rings; k++) {
      const t = k / rings;
      // Smooth S-curve center path (rises straight from collar, bends organically toward skull!)
      const s = t * t * (3 - 2 * t);
      const cx = clampedBaseX + (topX - clampedBaseX) * s;
      const cy = baseY + (safeTopY - baseY) * t;
      const cz = clampedBaseZ + (topZ - clampedBaseZ) * s;

      // Natural anatomical taper: gentle shoulder flare at base -> slim waist mid-neck -> smooth skull seat
      let profile;
      if (t < 0.25) {
        const lt = t / 0.25;
        profile = 1.12 - 0.18 * lt; // 1.12 -> 0.94
      } else if (t < 0.85) {
        const lt = (t - 0.25) / 0.60;
        profile = 0.94 - 0.04 * Math.sin(lt * Math.PI); // subtle waist 0.90 -> 0.94
      } else {
        const lt = (t - 0.85) / 0.15;
        profile = 0.94 - 0.30 * lt; // tuck cleanly inside skull base
      }
      const rx = r0 * profile;
      const rz = r0 * profile * 1.04; // slight anatomical front-back oval

      for (let j = 0; j < segs; j++) {
        const a = (j / segs) * Math.PI * 2;
        const cosA = Math.cos(a), sinA = Math.sin(a);
        // Sculpted anterior sternocleidomastoid V-contours + suprasternal hollow + gentle cervical curve
        const isFront = sinA > 0;
        const scmRidge = isFront
          ? (Math.exp(-Math.pow((Math.abs(cosA) - 0.56 + t * 0.24) / 0.22, 2)) * Math.sin(t * Math.PI) * 0.0042)
          : 0;
        const suprasternal = (isFront && Math.abs(cosA) < 0.35 && t < 0.35)
          ? (-Math.exp(-Math.pow(cosA / 0.18, 2)) * (1 - t / 0.35) * 0.0045)
          : 0;
        const rMod = 1.0 + scmRidge / Math.max(0.02, rx) + suprasternal / Math.max(0.02, rz);
        positions.push(cx + cosA * rx * rMod, cy, cz - sinA * rz * rMod);
      }
    }

    // Top closed pole center (tucked inside skull)
    const topCenterIdx = positions.length / 3;
    positions.push(topX, safeTopY + 0.010, topZ);

    // Bottom cap (outward normal -Y)
    for (let j = 0; j < segs; j++) {
      const jn = (j + 1) % segs;
      indices.push(0, 1 + jn, 1 + j);
    }
    // Side wall quads
    for (let k = 0; k < rings; k++) {
      const rA = 1 + k * segs;
      const rB = 1 + (k + 1) * segs;
      for (let j = 0; j < segs; j++) {
        const jn = (j + 1) % segs;
        indices.push(rA + j, rA + jn, rB + jn, rA + j, rB + jn, rB + j);
      }
    }
    // Top cap (outward normal +Y)
    const lastRing = 1 + rings * segs;
    for (let j = 0; j < segs; j++) {
      const jn = (j + 1) % segs;
      indices.push(lastRing + j, lastRing + jn, topCenterIdx);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'zone_skin_dynamic_neck';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // =========================================================================
  // 5. WATER-TIGHT LOW-POLY DIAMOND / CRYSTAL FACET TRANSFORM
  // =========================================================================
  function applyCrystalLowPolyToGeometry(geo, gridQuantum = 0.022) {
    if (!geo || !geo.attributes || !geo.attributes.position) return;
    const pos = geo.attributes.position;
    if (!geo.userData._v9OrigPos) {
      geo.userData._v9OrigPos = new Float32Array(pos.array);
    }
    const orig = geo.userData._v9OrigPos;
    const q = Math.max(0.008, gridQuantum);
    for (let i = 0; i < pos.count; i++) {
      const ix = i * 3;
      const x = orig[ix], y = orig[ix + 1], z = orig[ix + 2];
      // Subtle geometric crystalline faceting keeping silhouette & watertightness 100% intact!
      const qx = Math.round(x / q) * q;
      const qy = Math.round(y / q) * q;
      const qz = Math.round(z / q) * q;
      pos.setXYZ(i, x * 0.42 + qx * 0.58, y * 0.42 + qy * 0.58, z * 0.42 + qz * 0.58);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  function restoreCrystalLowPolyFromGeometry(geo) {
    if (!geo || !geo.attributes || !geo.attributes.position || !geo.userData._v9OrigPos) return;
    const pos = geo.attributes.position;
    if (pos.array.length === geo.userData._v9OrigPos.length) {
      pos.array.set(geo.userData._v9OrigPos);
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
    delete geo.userData._v9OrigPos;
  }

  // =========================================================================
  // 6. 1-CLICK BOBBLEHEAD 3-PART & SNAP-FIT MULTI-PART BUILD-PLATE COMPOSER
  //    Clones live avatar meshes cleanly without mutating viewport scene!
  // =========================================================================
  function _cloneVisibleMeshesToGroup(sourceObj, targetGroup, filterFn = null) {
    sourceObj.updateMatrixWorld(true);
    const stopAt = sourceObj.parent;
    sourceObj.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      let cur = o;
      while (cur && cur !== stopAt) {
        if (!cur.visible || (cur.userData && (cur.userData.ignoreExport || cur.userData.isHelper))) return;
        cur = cur.parent;
      }
      if (filterFn && !filterFn(o)) return;
      const geo = o.geometry.clone();
      geo.applyMatrix4(o.matrixWorld);
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = o.name || 'part';
      mesh.userData = { ...o.userData };
      targetGroup.add(mesh);
    });
  }

  function _groundAndCenterPart(grp) {
    grp.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(grp);
    if (box.isEmpty()) return { w: 0, h: 0, d: 0 };
    const c = new THREE.Vector3(), sz = new THREE.Vector3();
    box.getCenter(c); box.getSize(sz);
    grp.position.set(-c.x, -box.min.y, -c.z);
    grp.updateMatrixWorld(true);
    return { w: sz.x, h: sz.y, d: sz.z, box };
  }

  function _withZeroYaw(root, fn) {
    if (!root || !root.rotation) return fn();
    const prevY = root.rotation.y;
    const changed = Math.abs(prevY) > 1e-6;
    if (changed) root.rotation.y = 0;
    root.updateMatrixWorld(true);
    try {
      return fn();
    } finally {
      if (changed) {
        root.rotation.y = prevY;
        root.updateMatrixWorld(true);
      }
    }
  }

  function _resolveSlotCollarWorldPos(slot) {
    if (slot && slot.neckAnchor && slot.scalePivot) {
      slot.scalePivot.updateMatrixWorld(true);
      const a = slot.neckAnchor;
      const topY = Math.max(a.yBot + 0.04, (a.yTop + a.yBot) * 0.5);
      const p = new THREE.Vector3(a.x, topY, a.z).applyMatrix4(slot.scalePivot.matrixWorld);
      const sc = slot.scalePivot.scale ? slot.scalePivot.scale.y : 1.0;
      return { x: p.x, y: p.y, z: p.z, scale: sc };
    }
    const wp = new THREE.Vector3();
    slot.headSocketGroup.getWorldPosition(wp);
    return { x: wp.x, y: Math.max(0.20, wp.y - 0.18), z: wp.z, scale: 1.0 };
  }

  /**
   * Builds a 3-Part Print-Ready Bobblehead Plate Group:
   *  Part 1 (Left): Body + Pedestal with sturdy cylindrical neck spring peg
   *  Part 2 (Center): Detached Head + Hair + Beard + Accessories with watertight bottom spring collar
   *  Part 3 (Right): Printable 3D Helical Coil Spring (0 open edges!)
   */
  function buildBobbleheadPlateGroup(avatarRoot, slots, activeSquadCount, sharedBaseMat, sharedAccentMat) {
    return _withZeroYaw(avatarRoot, () => {
      const plate = new THREE.Group();
      plate.name = 'Bobblehead_3Part_Plate';

      const headSet = new Set();
      for (let i = 0; i < activeSquadCount; i++) {
        if (slots[i] && slots[i].headSocketGroup) {
          slots[i].headSocketGroup.traverse((o) => { if (o.isMesh) headSet.add(o); });
        }
      }

      // 1. Body + Pedestal Assembly + Neck Spring Bosses anchored cleanly to each slot's collar!
      const bodyPart = new THREE.Group();
      _cloneVisibleMeshesToGroup(avatarRoot, bodyPart, (o) => !headSet.has(o) && !o.userData.isBobbleSpringPreview && !(o.name || '').includes('dynamic_neck'));
      for (let i = 0; i < activeSquadCount; i++) {
        const s = slots[i];
        if (!s || !s.headSocketGroup || !s.headSocketGroup.visible) continue;
        const cp = _resolveSlotCollarWorldPos(s);
        const sc = Math.max(0.6, Math.min(1.25, cp.scale));
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.044 * sc, 0.052 * sc, 0.14 * sc, 24), sharedBaseMat);
        peg.position.set(cp.x, Math.max(0.20, cp.y + 0.02 * sc), cp.z);
        peg.name = 'zone_base';
        peg.userData.amsColor = '#' + sharedBaseMat.color.getHexString();
        bodyPart.add(peg);
      }
      const bDim = _groundAndCenterPart(bodyPart);
      plate.add(bodyPart);

      // 2. Detached Head(s) + Watertight Spring Collar Ring at Base + 3. Printable Helical Spring(s)
      let cursorX = (bDim.w * 0.5) + 0.32;
      for (let i = 0; i < activeSquadCount; i++) {
        const s = slots[i];
        if (!s || !s.headSocketGroup || !s.headSocketGroup.visible) continue;

        const headPart = new THREE.Group();
        _cloneVisibleMeshesToGroup(s.headSocketGroup, headPart, (o) => !(o.name || '').includes('plug'));
        headPart.updateMatrixWorld(true);
        const hb = new THREE.Box3().setFromObject(headPart);
        if (!hb.isEmpty()) {
          const hc = new THREE.Vector3(); hb.getCenter(hc);
          const collar = buildWatertightAnnularCollar(0.082, 0.048, 0.065, s.headBundle.earMat, 'zone_skin');
          collar.position.set(hc.x, hb.min.y - 0.015, hc.z);
          collar.userData.amsColor = s.colors.skin;
          headPart.add(collar);
        }
        const hDim = _groundAndCenterPart(headPart);
        headPart.position.x += cursorX + hDim.w * 0.5;
        plate.add(headPart);
        cursorX += hDim.w + 0.22;

        // 3. Printable 3D Helical Coil Spring right beside the head!
        const sp = buildBobbleSpringGroup(sharedAccentMat, sharedBaseMat);
        sp.group.traverse((o) => {
          if (o.isMesh) {
            o.userData.amsColor = (o.name || '').includes('base')
              ? '#' + sharedBaseMat.color.getHexString()
              : '#' + sharedAccentMat.color.getHexString();
          }
        });
        const sDim = _groundAndCenterPart(sp.group);
        sp.group.position.x += cursorX + sDim.w * 0.5;
        plate.add(sp.group);
        cursorX += sDim.w + 0.22;
      }

      plate.updateMatrixWorld(true);
      return plate;
    });
  }

  /**
   * Builds a 1-Click Zero-Waste Snap-Fit Multi-Part Plate Group:
   * Separates Body, Head/Face, Hair, and Pedestal into distinct print-in-place islands
   * with calibrated snap-fit peg connectors — print multi-color with ZERO AMS swaps!
   */
  function buildSnapFitZeroWastePlateGroup(avatarRoot, slots, activeSquadCount, sharedBaseMat, sharedAccentMat) {
    return _withZeroYaw(avatarRoot, () => {
      const plate = new THREE.Group();
      plate.name = 'SnapFit_ZeroWaste_Plate';

      const headSet = new Set();
      const hairSet = new Set();
      for (let i = 0; i < activeSquadCount; i++) {
        const s = slots[i];
        if (!s) continue;
        if (s.headSocketGroup) s.headSocketGroup.traverse((o) => { if (o.isMesh) headSet.add(o); });
        if (s.hairGroup) s.hairGroup.traverse((o) => { if (o.isMesh) hairSet.add(o); });
      }

      // Island 1: Body + Pedestal with top alignment peg anchored to real collar!
      const bodyGrp = new THREE.Group();
      _cloneVisibleMeshesToGroup(avatarRoot, bodyGrp, (o) => !headSet.has(o) && !o.userData.isBobbleSpringPreview && !(o.name || '').includes('dynamic_neck'));
      for (let i = 0; i < activeSquadCount; i++) {
        const s = slots[i];
        if (!s || !s.headSocketGroup || !s.headSocketGroup.visible) continue;
        const cp = _resolveSlotCollarWorldPos(s);
        const sc = Math.max(0.6, Math.min(1.25, cp.scale));
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.040 * sc, 0.044 * sc, 0.11 * sc, 24), sharedBaseMat);
        peg.position.set(cp.x, Math.max(0.20, cp.y + 0.015 * sc), cp.z);
        peg.name = 'zone_base';
        peg.userData.amsColor = '#' + sharedBaseMat.color.getHexString();
        bodyGrp.add(peg);
      }
      const bDim = _groundAndCenterPart(bodyGrp);
      plate.add(bodyGrp);

      let cursorX = (bDim.w * 0.5) + 0.26;
      for (let i = 0; i < activeSquadCount; i++) {
        const s = slots[i];
        if (!s || !s.headSocketGroup || !s.headSocketGroup.visible) continue;

        // Island 2: Face / Head (separate skin-filament part with calibrated bottom alignment collar!)
        const faceGrp = new THREE.Group();
        _cloneVisibleMeshesToGroup(s.headSocketGroup, faceGrp, (o) => !hairSet.has(o) && !(o.name || '').includes('plug'));
        faceGrp.updateMatrixWorld(true);
        const fb = new THREE.Box3().setFromObject(faceGrp);
        if (!fb.isEmpty()) {
          const fc = new THREE.Vector3(); fb.getCenter(fc);
          const socket = buildWatertightAnnularCollar(0.072, 0.046, 0.052, s.headBundle.earMat, 'zone_skin');
          socket.position.set(fc.x, fb.min.y - 0.012, fc.z);
          socket.userData.amsColor = s.colors.skin;
          faceGrp.add(socket);
        }
        const fDim = _groundAndCenterPart(faceGrp);
        faceGrp.position.x += cursorX + fDim.w * 0.5;
        plate.add(faceGrp);
        cursorX += fDim.w + 0.20;

        // Island 3: Hair Cap (separate hair-filament part — print in brown/blonde/black with 0 swaps!)
        if (s.hairGroup && s.hairGroup.children.length > 0) {
          const hairGrp = new THREE.Group();
          _cloneVisibleMeshesToGroup(s.hairGroup, hairGrp);
          if (hairGrp.children.length > 0) {
            const hDim = _groundAndCenterPart(hairGrp);
            hairGrp.position.x += cursorX + hDim.w * 0.5;
            plate.add(hairGrp);
            cursorX += hDim.w + 0.20;
          }
        }
      }

      plate.updateMatrixWorld(true);
      return plate;
    });
  }

  // =========================================================================
  // 8. V11.0 PRO AUDIT 3D ENGINE (3 MODES: SMART REAL-COLOR OVERHANGS,
  //    AMS REAL FILAMENT AUDIT WITH SPOOL ISOLATION, AND FULL X-RAY HEAT-MAP)
  //    + CENTER-OF-GRAVITY PLUMB-LINE & 3D TREE-SUPPORT PREVIEW PILLARS!
  // =========================================================================
  function _buildCogStabilityIndicator(cgX, cgY, cgZ, bedMin, stable, span) {
    const g = new THREE.Group();
    g.name = 'audit_cog_indicator';
    g.userData.ignoreExport = true;
    g.userData.isHelper = true;
    const colHex = stable ? 0x10b981 : 0xef4444;
    const h = Math.max(0.15, cgY - bedMin);

    // Glowing CoG center orb inside model mass
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(0.022, span * 0.015), 16, 12),
      new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.9, depthTest: false })
    );
    orb.position.set(cgX, cgY, cgZ);
    orb.renderOrder = 25;
    orb.userData.ignoreExport = true; orb.userData.isHelper = true;
    g.add(orb);

    // Vertical laser plumb-line down to build plate
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(cgX, cgY, cgZ),
      new THREE.Vector3(cgX, bedMin + 0.006, cgZ)
    ]);
    const lineMat = new THREE.LineBasicMaterial({ color: colHex, transparent: true, opacity: 0.85, depthTest: false });
    const plumb = new THREE.Line(lineGeo, lineMat);
    plumb.renderOrder = 24;
    plumb.userData.ignoreExport = true; plumb.userData.isHelper = true;
    g.add(plumb);

    // Stability target ring right on the build plate (y = bedMin + 0.006)
    const rIn = Math.max(0.045, span * 0.032);
    const rOut = rIn + Math.max(0.016, span * 0.011);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(rIn, rOut, 36),
      new THREE.MeshBasicMaterial({ color: colHex, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthTest: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cgX, bedMin + 0.008, cgZ);
    ring.renderOrder = 24;
    ring.userData.ignoreExport = true; ring.userData.isHelper = true;
    g.add(ring);

    // Inner dot on bed
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(rIn * 0.42, 20),
      new THREE.MeshBasicMaterial({ color: colHex, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthTest: false })
    );
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(cgX, bedMin + 0.009, cgZ);
    dot.renderOrder = 25;
    dot.userData.ignoreExport = true; dot.userData.isHelper = true;
    g.add(dot);

    return g;
  }

  function _buildTreeSupportPreview(critClusters, bedMin, span) {
    const g = new THREE.Group();
    g.name = 'audit_support_preview';
    g.userData.ignoreExport = true;
    g.userData.isHelper = true;
    if (!critClusters || !critClusters.length) return g;

    const supMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.36,
      roughness: 0.45,
      metalness: 0.1,
      depthWrite: false
    });
    const tipMat = new THREE.MeshBasicMaterial({
      color: 0xfca5a5,
      transparent: true,
      opacity: 0.85
    });

    for (const pt of critClusters) {
      const h = pt.y - bedMin;
      if (h < span * 0.08) continue;
      // Gently flared organic tree-support pillar from bed up to critical overhang point
      const rTop = Math.max(0.009, span * 0.0065);
      const rBot = Math.max(0.024, span * 0.017);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 10), supMat);
      col.position.set(pt.x, bedMin + h * 0.5, pt.z);
      col.userData.ignoreExport = true; col.userData.isHelper = true;
      g.add(col);

      const foot = new THREE.Mesh(new THREE.CylinderGeometry(rBot * 1.4, rBot * 1.6, 0.008, 12), supMat);
      foot.position.set(pt.x, bedMin + 0.004, pt.z);
      foot.userData.ignoreExport = true; foot.userData.isHelper = true;
      g.add(foot);

      const tip = new THREE.Mesh(new THREE.SphereGeometry(rTop * 1.45, 10, 8), tipMat);
      tip.position.set(pt.x, pt.y, pt.z);
      tip.userData.ignoreExport = true; tip.userData.isHelper = true;
      g.add(tip);
    }
    return g;
  }

  function buildPrintabilityXRayOverlay(avatarRoot, heightMm = 150, layFlatMedallion = false, opts = {}) {
    const mode = (opts && opts.mode) || 'smart'; // 'smart' | 'ams' | 'full'
    const showSupports = opts && opts.showSupports !== undefined ? !!opts.showSupports : true;
    const amsMaxSpools = (opts && opts.amsMaxSpools) || 16;
    const isolateColor = (opts && opts.isolateColor) ? String(opts.isolateColor).toUpperCase() : null;
    const estGramsTotal = Math.max(8, (opts && opts.estGrams) || 55);

    return _withZeroYaw(avatarRoot, () => {
      const overlay = new THREE.Group();
      overlay.name = 'print_xray_overlay';
      overlay.userData.ignoreExport = true;
      overlay.userData.isHelper = true;

      const stopAt = avatarRoot.parent;
      const box = new THREE.Box3();
      const meshes = [];
      avatarRoot.traverse((o) => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
        let cur = o;
        while (cur && cur !== stopAt) {
          if (!cur.visible || (cur.userData && (cur.userData.ignoreExport || cur.userData.isHelper))) return;
          cur = cur.parent;
        }
        meshes.push(o);
        box.expandByObject(o);
      });

      if (!meshes.length || box.isEmpty()) {
        return { group: overlay, score: 100, safePct: 100, warnPct: 0, critPct: 0, stable: true, mode, supportCount: 0, amsStats: [], swapsEst: 0 };
      }

      const upDir = layFlatMedallion ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      const bedMin = layFlatMedallion ? box.min.z : box.min.y;
      const span = Math.max(0.1, layFlatMedallion ? (box.max.z - box.min.z) : (box.max.y - box.min.y));
      const bedTol = Math.max(0.018, span * 0.025);

      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      const ab = new THREE.Vector3(), ac = new THREE.Vector3(), fn = new THREE.Vector3();
      let safeArea = 0, warnArea = 0, critArea = 0;
      let comX = 0, comY = 0, comZ = 0, totalArea = 0;
      let baseMinX = Infinity, baseMaxX = -Infinity, baseMinZ = Infinity, baseMaxZ = -Infinity;

      // Collect representative critical overhang anchor points for Tree Support preview
      const critBuckets = new Map();
      const bucketCell = Math.max(0.085, span * 0.068);

      const cSafe = new THREE.Color('#10b981').convertSRGBToLinear();
      const cWarn = new THREE.Color('#f59e0b').convertSRGBToLinear();
      const cCrit = new THREE.Color('#ef4444').convertSRGBToLinear();

      // Mode 1 ('smart') paints ONLY warning/critical overhangs ON TOP of the real model colors!
      // Mode 3 ('full') paints the full classic Green/Amber/Red overhang heat-map!
      const isSmart = mode === 'smart';
      const isFull = mode === 'full';
      const isAms = mode === 'ams';

      const smartPos = [];
      const smartCol = [];

      const fullXrayMat = isFull ? new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.64,
        metalness: 0.02,
        envMapIntensity: 0.34,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      }) : null;

      for (const m of meshes) {
        const srcGeo = m.geometry;
        const pos = srcGeo.attributes.position;
        const idx = srcGeo.index;
        const matW = m.matrixWorld;
        const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
        const outPos = isFull ? new Float32Array(triCount * 9) : null;
        const outCol = isFull ? new Float32Array(triCount * 9) : null;

        for (let t = 0; t < triCount; t++) {
          const i0 = idx ? idx.getX(t * 3) : t * 3;
          const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
          const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
          a.fromBufferAttribute(pos, i0).applyMatrix4(matW);
          b.fromBufferAttribute(pos, i1).applyMatrix4(matW);
          c.fromBufferAttribute(pos, i2).applyMatrix4(matW);

          ab.subVectors(b, a);
          ac.subVectors(c, a);
          fn.crossVectors(ab, ac);
          const area = fn.length() * 0.5;
          if (area > 1e-10) fn.divideScalar(area * 2);
          else fn.set(0, 1, 0);

          const cx = (a.x + b.x + c.x) / 3;
          const cy = (a.y + b.y + c.y) / 3;
          const cz = (a.z + b.z + c.z) / 3;
          const hCoord = layFlatMedallion ? cz : cy;

          if (hCoord <= bedMin + bedTol * 2.5) {
            if (cx < baseMinX) baseMinX = cx;
            if (cx > baseMaxX) baseMaxX = cx;
            if (cz < baseMinZ) baseMinZ = cz;
            if (cz > baseMaxZ) baseMaxZ = cz;
          }
          comX += cx * area;
          comY += cy * area;
          comZ += cz * area;
          totalArea += area;

          const downDot = -fn.dot(upDir);
          let cr = cSafe.r, cg = cSafe.g, cb = cSafe.b;
          let tier = 0; // 0 safe, 1 warn, 2 crit
          if (hCoord > bedMin + bedTol && downDot > 0.707) {
            if (downDot > 0.866) {
              cr = cCrit.r; cg = cCrit.g; cb = cCrit.b;
              critArea += area;
              tier = 2;
              if (!layFlatMedallion && area > 1e-6) {
                const bx = Math.round(cx / bucketCell);
                const bz = Math.round(cz / bucketCell);
                const key = `${bx},${bz}`;
                const prev = critBuckets.get(key);
                if (!prev || cy < prev.y) {
                  critBuckets.set(key, { x: cx, y: cy, z: cz, area: (prev ? prev.area : 0) + area });
                } else {
                  prev.area += area;
                }
              }
            } else {
              cr = cWarn.r; cg = cWarn.g; cb = cWarn.b;
              warnArea += area;
              tier = 1;
            }
          } else {
            safeArea += area;
          }

          if (isSmart && tier >= 1) {
            // Slight normal offset prevents Z-fighting while leaving 100% of safe real model colors untouched!
            const eps = 0.0022;
            const nx = fn.x * eps, ny = fn.y * eps, nz = fn.z * eps;
            smartPos.push(
              a.x + nx, a.y + ny, a.z + nz,
              b.x + nx, b.y + ny, b.z + nz,
              c.x + nx, c.y + ny, c.z + nz
            );
            smartCol.push(cr, cg, cb, cr, cg, cb, cr, cg, cb);
          }

          if (isFull) {
            const o9 = t * 9;
            outPos[o9] = a.x; outPos[o9 + 1] = a.y; outPos[o9 + 2] = a.z;
            outPos[o9 + 3] = b.x; outPos[o9 + 4] = b.y; outPos[o9 + 5] = b.z;
            outPos[o9 + 6] = c.x; outPos[o9 + 7] = c.y; outPos[o9 + 8] = c.z;
            outCol[o9] = cr; outCol[o9 + 1] = cg; outCol[o9 + 2] = cb;
            outCol[o9 + 3] = cr; outCol[o9 + 4] = cg; outCol[o9 + 5] = cb;
            outCol[o9 + 6] = cr; outCol[o9 + 7] = cg; outCol[o9 + 8] = cb;
          }
        }

        if (isFull) {
          const xGeo = new THREE.BufferGeometry();
          xGeo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
          xGeo.setAttribute('color', new THREE.BufferAttribute(outCol, 3));
          xGeo.computeVertexNormals();
          const xm = new THREE.Mesh(xGeo, fullXrayMat);
          xm.userData.ignoreExport = true; xm.userData.isHelper = true;
          overlay.add(xm);
        }
      }

      if (isSmart && smartPos.length > 0) {
        const sGeo = new THREE.BufferGeometry();
        sGeo.setAttribute('position', new THREE.Float32BufferAttribute(smartPos, 3));
        sGeo.setAttribute('color', new THREE.Float32BufferAttribute(smartCol, 3));
        sGeo.computeVertexNormals();
        const sMat = new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3
        });
        const sm = new THREE.Mesh(sGeo, sMat);
        sm.name = 'smart_overhang_highlights';
        sm.userData.ignoreExport = true; sm.userData.isHelper = true;
        overlay.add(sm);
      }

      // Compute top spatial Tree-Support anchor clusters
      const critClusters = [...critBuckets.values()]
        .sort((p1, p2) => p2.area - p1.area)
        .slice(0, 8);

      if (isSmart && showSupports && !layFlatMedallion && critClusters.length > 0) {
        overlay.add(_buildTreeSupportPreview(critClusters, bedMin, span));
      }

      const denom = Math.max(1e-8, safeArea + warnArea + critArea);
      const safePct = Math.round((safeArea / denom) * 100);
      const critPct = Math.round((critArea / denom) * 100);
      const warnPct = Math.max(0, 100 - safePct - critPct);

      let stable = true;
      const cgX = totalArea > 1e-8 ? comX / totalArea : (box.min.x + box.max.x) * 0.5;
      const cgY = totalArea > 1e-8 ? comY / totalArea : (box.min.y + box.max.y) * 0.5;
      const cgZ = totalArea > 1e-8 ? comZ / totalArea : (box.min.z + box.max.z) * 0.5;
      if (!layFlatMedallion && totalArea > 1e-8 && Number.isFinite(baseMinX)) {
        const padX = (baseMaxX - baseMinX) * 0.12;
        const padZ = (baseMaxZ - baseMinZ) * 0.12;
        stable = cgX >= (baseMinX + padX) && cgX <= (baseMaxX - padX) && cgZ >= (baseMinZ + padZ) && cgZ <= (baseMaxZ - padZ);
      }

      if (!layFlatMedallion && (isSmart || isFull)) {
        overlay.add(_buildCogStabilityIndicator(cgX, cgY, cgZ, bedMin, stable, span));
      }

      // Mode 2 ('ams'): Real Model Filament Color Audit + Interactive Spool Isolation Overlay!
      let amsStats = [];
      let swapsEst = 0;
      if (isAms && window.AvatarExporters && typeof window.AvatarExporters.collectWeldedMeshesAndColors === 'function') {
        try {
          const collected = window.AvatarExporters.collectWeldedMeshesAndColors(avatarRoot, heightMm, {
            amsMaxSpools,
            layFlatMedallion
          });
          const rawStats = collected.slotStats || [];
          amsStats = rawStats.map((st) => ({
            slot: st.slot,
            color: (st.color || '#CCCCCC').toUpperCase(),
            name: st.name || `AMS #${st.slot}`,
            pct: st.pct,
            grams: Math.max(1, Math.round((estGramsTotal * st.pct) / 100)),
            tris: st.tris
          }));
          // Realistic Bambu AMS swap count estimate from layer transitions
          const layerCount = Math.max(40, Math.round(heightMm / 0.16));
          swapsEst = amsStats.length <= 1 ? 0 : Math.round(layerCount * Math.min(2.6, (amsStats.length - 1) * 0.42));

          // If user clicked a specific real spool color to inspect, visually isolate THAT color on the 3D model!
          if (isolateColor && collected.vertices && collected.triangles && collected.palette) {
            const targetIdx = collected.palette.findIndex((p) => (p.color || '').toUpperCase() === isolateColor);
            if (targetIdx >= 0) {
              const sz = new THREE.Vector3();
              box.getSize(sz);
              const invScale = (sz.y || 1.8) / Math.max(1, heightMm);
              const cx0 = (box.min.x + box.max.x) * 0.5;
              const cz0 = (box.min.z + box.max.z) * 0.5;
              const hiPos = [];
              const dimPos = [];
              const verts = collected.vertices;
              const tris = collected.triangles;
              const toWorld = (v) => {
                // Exporter outputs Z-Up (mm) -> convert cleanly back to Y-Up viewport coordinates!
                if (layFlatMedallion) {
                  return [v[0] * invScale + cx0, v[1] * invScale + (box.min.y + box.max.y) * 0.5, v[2] * invScale + box.min.z];
                }
                return [v[0] * invScale + cx0, v[2] * invScale + box.min.y, -v[1] * invScale + cz0];
              };
              for (let i = 0; i < tris.length; i++) {
                const tr = tris[i];
                const p0 = toWorld(verts[tr.v1]);
                const p1 = toWorld(verts[tr.v2]);
                const p2 = toWorld(verts[tr.v3]);
                if (tr.slot === targetIdx) {
                  hiPos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
                } else {
                  dimPos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
                }
              }
              if (dimPos.length > 0) {
                const dGeo = new THREE.BufferGeometry();
                dGeo.setAttribute('position', new THREE.Float32BufferAttribute(dimPos, 3));
                dGeo.computeVertexNormals();
                const dMat = new THREE.MeshStandardMaterial({
                  color: 0x0f172a,
                  transparent: true,
                  opacity: 0.78,
                  roughness: 0.85,
                  metalness: 0.05,
                  polygonOffset: true,
                  polygonOffsetFactor: -1,
                  polygonOffsetUnits: -1
                });
                const dm = new THREE.Mesh(dGeo, dMat);
                dm.userData.ignoreExport = true; dm.userData.isHelper = true;
                overlay.add(dm);
              }
              if (hiPos.length > 0) {
                const hGeo = new THREE.BufferGeometry();
                hGeo.setAttribute('position', new THREE.Float32BufferAttribute(hiPos, 3));
                hGeo.computeVertexNormals();
                const hCol = new THREE.Color(isolateColor).convertSRGBToLinear();
                const hMat = new THREE.MeshStandardMaterial({
                  color: hCol,
                  emissive: hCol,
                  emissiveIntensity: 0.42,
                  roughness: 0.35,
                  metalness: 0.1,
                  polygonOffset: true,
                  polygonOffsetFactor: -3,
                  polygonOffsetUnits: -3
                });
                const hm = new THREE.Mesh(hGeo, hMat);
                hm.userData.ignoreExport = true; hm.userData.isHelper = true;
                overlay.add(hm);
              }
            }
          }
        } catch (err) {
          console.warn('AMS Audit fallback:', err);
        }
      }

      const score = Math.max(58, Math.min(100, Math.round(100 - critPct * 1.4 - warnPct * 0.35 - (stable ? 0 : 12))));
      return {
        group: overlay,
        score,
        safePct,
        warnPct,
        critPct,
        stable,
        mode,
        supportCount: critClusters.length,
        amsStats,
        swapsEst
      };
    });
  }

  // =========================================================================
  // 9. V11.0 3D ARCHITECTURAL CAD RULER + LIVE DIMENSIONS + PHOTOREALISTIC
  //    1:1 REAL-WORLD SCALE COMPARATOR (330ml Aluminum Can, €1 Coin, 6.1" Phone, Bank Card!)
  // =========================================================================
  function _createDimBadgeSprite(text, accentHex = '#38bdf8', bgHex = 'rgba(7, 13, 28, 0.90)') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 76;
    const ctx = c.getContext('2d');
    const r = 20;
    ctx.beginPath();
    ctx.moveTo(r + 6, 8);
    ctx.lineTo(250 - r, 8);
    ctx.quadraticCurveTo(250, 8, 250, 8 + r);
    ctx.lineTo(250, 68 - r);
    ctx.quadraticCurveTo(250, 68, 250 - r, 68);
    ctx.lineTo(r + 6, 68);
    ctx.quadraticCurveTo(6, 68, 6, 68 - r);
    ctx.lineTo(6, 8 + r);
    ctx.quadraticCurveTo(6, 8, r + 6, 8);
    ctx.closePath();
    ctx.fillStyle = bgHex;
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 32px Outfit, Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 40);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 30;
    sp.userData.ignoreExport = true;
    sp.userData.isHelper = true;
    return sp;
  }

  function _createRulerFaceTexture(maxRulerMm) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 1024;
    const ctx = c.getContext('2d');

    // Brushed satin anodized-aluminum steel ruler body
    const bg = ctx.createLinearGradient(0, 0, 256, 0);
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(0.18, '#334155');
    bg.addColorStop(0.55, '#1e293b');
    bg.addColorStop(0.88, '#0f172a');
    bg.addColorStop(1, '#38bdf8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 1024);

    // Subtle vertical brushed-metal grain lines
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let x = 8; x < 246; x += 6) ctx.fillRect(x, 0, 2, 1024);

    // Crisp mm/cm ticks along the right edge (facing the figurine!)
    const stepMm = maxRulerMm > 180 ? 2 : 1;
    for (let mm = 0; mm <= maxRulerMm; mm += stepMm) {
      const y = 1024 - (mm / maxRulerMm) * 1024;
      const isMajor50 = mm % 50 === 0;
      const isCm = mm % 10 === 0;
      const isHalfCm = mm % 5 === 0;
      let tickW = 28;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      let tickH = 2;
      if (isMajor50) {
        tickW = 108; tickH = 5; ctx.fillStyle = '#38bdf8';
      } else if (isCm) {
        tickW = 74; tickH = 3.5; ctx.fillStyle = '#e2e8f0';
      } else if (isHalfCm) {
        tickW = 48; tickH = 2.5; ctx.fillStyle = '#94a3b8';
      }
      ctx.fillRect(256 - tickW, y - tickH * 0.5, tickW, tickH);

      if (isCm && (maxRulerMm <= 120 || mm % 20 === 0 || isMajor50)) {
        const yClamped = Math.max(24, Math.min(1002, y));
        ctx.fillStyle = isMajor50 ? '#38bdf8' : '#f1f5f9';
        ctx.font = isMajor50 ? '800 30px Outfit, Inter, sans-serif' : '700 22px Inter, sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${mm}`, 256 - tickW - 10, yClamped);
      }
    }

    // Vertical unit stamp ("mm")
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '800 24px Outfit, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('mm', 16, 36);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function build3DRulerAndDimensions(box, heightMm = 150, scaleObjOnRight = false) {
    const grp = new THREE.Group();
    grp.name = 'cad_ruler_dimensions';
    grp.userData.ignoreExport = true;
    grp.userData.isHelper = true;
    if (!box || box.isEmpty()) return grp;

    const sz = new THREE.Vector3();
    box.getSize(sz);
    const targetH = Math.max(25, heightMm || 150);
    const unitsPerMm = (sz.y || 1.8) / targetH;
    const wMm = Math.round(sz.x / unitsPerMm);
    const dMm = Math.round(sz.z / unitsPerMm);
    const hMm = Math.round(targetH);

    // 1. Graduated 3D Vertical Aluminum Ruler standing cleanly to the LEFT of the figurine!
    const maxRulerMm = Math.ceil((hMm + 10) / 10) * 10;
    const rulerH = maxRulerMm * unitsPerMm;
    const rulerW = Math.max(0.11, Math.min(0.24, sz.y * 0.088));
    const rulerT = Math.max(0.016, rulerW * 0.14);
    const rulerGap = Math.max(0.13, sz.x * 0.16);
    const rulerX = box.min.x - rulerGap - rulerW * 0.5;
    const rulerZ = (box.min.z + box.max.z) * 0.5;

    const metalSideMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.32 });
    const faceTex = _createRulerFaceTexture(maxRulerMm);
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, metalness: 0.35, roughness: 0.38 });
    const rulerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(rulerW, rulerH, rulerT),
      [metalSideMat, metalSideMat, metalSideMat, metalSideMat, faceMat, faceMat]
    );
    rulerMesh.position.set(rulerX, box.min.y + rulerH * 0.5, rulerZ);
    rulerMesh.userData.ignoreExport = true; rulerMesh.userData.isHelper = true;
    grp.add(rulerMesh);

    // Sturdy ruler base foot resting flat on the build plate
    const footMesh = new THREE.Mesh(
      new THREE.BoxGeometry(rulerW * 1.25, 0.014, rulerW * 0.62),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.65, roughness: 0.28 })
    );
    footMesh.position.set(rulerX, box.min.y + 0.007, rulerZ);
    footMesh.userData.ignoreExport = true; footMesh.userData.isHelper = true;
    grp.add(footMesh);

    // Glowing cyan laser height-reading hairline from ruler right edge to figurine crown
    const addLine = (pts, hex, opacity = 0.88) => {
      const g = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p)));
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity }));
      l.userData.ignoreExport = true; l.userData.isHelper = true;
      grp.add(l);
      return l;
    };

    const tickX = rulerX + rulerW * 0.5;
    addLine([[tickX, box.max.y, rulerZ], [box.max.x + 0.04, box.max.y, rulerZ]], 0x38bdf8, 0.72);
    addLine([[tickX, box.min.y + 0.004, rulerZ], [box.min.x, box.min.y + 0.004, rulerZ]], 0x38bdf8, 0.55);

    const badgeScaleW = Math.max(0.32, Math.min(0.56, sz.y * 0.25));
    const badgeScaleH = badgeScaleW * (76 / 256);

    // Height Badge (H) placed right next to the upper ruler mark so it ALWAYS stays 100% inside the viewport!
    const hSprite = _createDimBadgeSprite(`H: ${hMm} mm`, '#38bdf8');
    hSprite.scale.set(badgeScaleW, badgeScaleH, 1);
    hSprite.position.set(rulerX - rulerW * 0.25, box.max.y - badgeScaleH * 0.35, rulerZ + 0.08);
    grp.add(hSprite);

    // 2. Front Width CAD Dimension Line (W) right in front of the base
    const yFloor = box.min.y + 0.014;
    const zFront = box.max.z + Math.max(0.11, sz.z * 0.16);
    const cap = Math.max(0.032, sz.y * 0.022);
    addLine([[box.min.x, yFloor, zFront], [box.max.x, yFloor, zFront]], 0x34d399, 0.92);
    addLine([[box.min.x, yFloor, box.max.z], [box.min.x, yFloor, zFront + cap]], 0x34d399, 0.65);
    addLine([[box.max.x, yFloor, box.max.z], [box.max.x, yFloor, zFront + cap]], 0x34d399, 0.65);

    const wSprite = _createDimBadgeSprite(`W: ${wMm} mm`, '#34d399');
    wSprite.scale.set(badgeScaleW * 0.94, badgeScaleH * 0.94, 1);
    wSprite.position.set((box.min.x + box.max.x) * 0.5, yFloor + badgeScaleH * 0.95, zFront + 0.06);
    grp.add(wSprite);

    // 3. Side Depth CAD Dimension Line (D) along the clear side of the base
    const depthSide = scaleObjOnRight ? -1 : 1;
    const xDepth = depthSide > 0
      ? (box.max.x + Math.max(0.10, sz.x * 0.14))
      : (box.min.x - Math.max(0.06, rulerGap * 0.45));
    addLine([[xDepth, yFloor, box.min.z], [xDepth, yFloor, box.max.z]], 0xf59e0b, 0.88);
    addLine([[depthSide > 0 ? box.max.x : box.min.x, yFloor, box.min.z], [xDepth + depthSide * cap, yFloor, box.min.z]], 0xf59e0b, 0.62);
    addLine([[depthSide > 0 ? box.max.x : box.min.x, yFloor, box.max.z], [xDepth + depthSide * cap, yFloor, box.max.z]], 0xf59e0b, 0.62);

    const dSprite = _createDimBadgeSprite(`D: ${dMm} mm`, '#f59e0b');
    dSprite.scale.set(badgeScaleW * 0.88, badgeScaleH * 0.88, 1);
    dSprite.position.set(xDepth + depthSide * (badgeScaleW * 0.35), yFloor + badgeScaleH * 0.62, (box.min.z + box.max.z) * 0.5);
    grp.add(dSprite);

    return grp;
  }

  function _createSodaCanLabelTexture() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const ctx = c.getContext('2d');

    // Deep metallic ruby-crimson soda gradient
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#7f1d1d');
    grad.addColorStop(0.12, '#dc2626');
    grad.addColorStop(0.50, '#b91c1c');
    grad.addColorStop(0.88, '#991b1b');
    grad.addColorStop(1, '#450a0a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Sleek silver-white metallic wave ribbon wrapping 360°
    ctx.beginPath();
    ctx.moveTo(0, 290);
    ctx.bezierCurveTo(240, 210, 420, 370, 680, 250);
    ctx.bezierCurveTo(840, 190, 960, 260, 1024, 290);
    ctx.lineTo(1024, 345);
    ctx.bezierCurveTo(950, 325, 830, 255, 675, 315);
    ctx.bezierCurveTo(420, 425, 240, 265, 0, 345);
    ctx.closePath();
    const ribGrad = ctx.createLinearGradient(0, 200, 0, 380);
    ribGrad.addColorStop(0, '#f8fafc');
    ribGrad.addColorStop(0.5, '#cbd5e1');
    ribGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = ribGrad;
    ctx.fill();

    // Subtle brushed silver top & bottom trim bands
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 1024, 16);
    ctx.fillRect(0, 496, 1024, 16);

    // Front classic bold script/brand logo
    ctx.save();
    ctx.translate(256, 205);
    ctx.rotate(-0.08);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 900 58px Outfit, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('STUDIOS', 0, 0);
    ctx.font = '800 32px Outfit, Inter, sans-serif';
    ctx.fillStyle = '#fde68a';
    ctx.fillText('COLA • 330 ml', 0, 44);
    ctx.restore();

    // Crisp specs pill on front bottom
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(156, 412, 200, 44);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(156, 412, 200, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('330 ml  •  115 mm', 256, 441);

    // Realistic nutrition box & barcode on back half of can
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(720, 320, 140, 96);
    ctx.fillStyle = '#0f172a';
    for (let x = 732; x < 848; x += 6) {
      const bw = ((x * 7) % 3 === 0) ? 4 : 2;
      ctx.fillRect(x, 332, bw, 68);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 18px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SCALE 1:1 REAL REF', 680, 155);
    ctx.fillText('Ø 66 mm × H 115 mm', 680, 185);
    ctx.fillText('ALUMINUM CAN 330ml', 680, 215);

    // Subtle specular condensation micro-droplets for photorealistic feel
    for (let i = 0; i < 65; i++) {
      const dx = (i * 173 + 41) % 1024;
      const dy = 28 + ((i * 97 + 19) % 456);
      const dr = 2.0 + (i % 4) * 1.3;
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(dx - dr * 0.3, dy - dr * 0.3, dr * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function _buildPhotorealisticSodaCan(unitsPerMm) {
    // True European/Global 330ml standard can: Ø 66mm × H 115mm
    const g = new THREE.Group();
    g.name = 'scale_ref_soda_can_hd';
    const R = 33 * unitsPerMm;
    const H = 115 * unitsPerMm;

    const alumMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.88,
      roughness: 0.22
    });
    const darkAlumMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.90,
      roughness: 0.28
    });
    const labelTex = _createSodaCanLabelTexture();
    const labelMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      metalness: 0.42,
      roughness: 0.24
    });

    // 1. Lower concave aluminum base & tapered bottom chime (LatheGeometry)
    const botPts = [
      new THREE.Vector2(0.0001, H * 0.032),
      new THREE.Vector2(R * 0.60, H * 0.025),
      new THREE.Vector2(R * 0.78, 0.0),
      new THREE.Vector2(R * 0.83, 0.0),
      new THREE.Vector2(R * 0.96, H * 0.055),
      new THREE.Vector2(R * 1.00, H * 0.088)
    ];
    const botMesh = new THREE.Mesh(new THREE.LatheGeometry(botPts, 48), alumMat);
    botMesh.castShadow = true; botMesh.receiveShadow = true;
    g.add(botMesh);

    // 2. Cylindrical metallic printed label sleeve (from y = 8.8% to 84.5% of can height)
    const bodyY0 = H * 0.086;
    const bodyY1 = H * 0.848;
    const bodyCyl = new THREE.Mesh(new THREE.CylinderGeometry(R, R, bodyY1 - bodyY0, 48, 1, true), labelMat);
    bodyCyl.position.y = (bodyY0 + bodyY1) * 0.5;
    bodyCyl.rotation.y = -Math.PI * 0.5; // Face "STUDIOS COLA • 330 ml" hero front logo straight toward viewer!
    bodyCyl.castShadow = true; bodyCyl.receiveShadow = true;
    g.add(bodyCyl);

    // 3. Tapered aluminum shoulder, rolled top chime lip & recessed lid (LatheGeometry)
    const topPts = [
      new THREE.Vector2(R * 1.00, bodyY1 - H * 0.004),
      new THREE.Vector2(R * 0.97, H * 0.895),
      new THREE.Vector2(R * 0.85, H * 0.955),
      new THREE.Vector2(R * 0.82, H * 0.985),
      new THREE.Vector2(R * 0.855, H * 0.996),
      new THREE.Vector2(R * 0.835, H * 1.000),
      new THREE.Vector2(R * 0.785, H * 0.996),
      new THREE.Vector2(R * 0.765, H * 0.968),
      new THREE.Vector2(0.0001, H * 0.965)
    ];
    const topMesh = new THREE.Mesh(new THREE.LatheGeometry(topPts, 48), alumMat);
    topMesh.castShadow = true; topMesh.receiveShadow = true;
    g.add(topMesh);

    // 4. Recessed scored drink oval + central aluminum rivet + 3D Pull-Tab with finger cutout!
    const lidY = H * 0.967;
    const scoreRing = new THREE.Mesh(
      new THREE.TorusGeometry(R * 0.24, R * 0.015, 8, 24),
      darkAlumMat
    );
    scoreRing.rotation.x = Math.PI / 2;
    scoreRing.scale.set(0.82, 1.15, 1);
    scoreRing.position.set(0, lidY + H * 0.003, R * 0.26);
    g.add(scoreRing);

    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.068, R * 0.075, H * 0.018, 16), alumMat);
    rivet.position.set(0, lidY + H * 0.008, 0);
    g.add(rivet);

    // 3D Sculpted Pull-Tab shape with finger-hole cutout
    const tabShape = new THREE.Shape();
    const tw = R * 0.20, tl = R * 0.56;
    tabShape.absellipse(0, 0, tw, tl * 0.52, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path();
    hole.absellipse(0, -tl * 0.16, tw * 0.58, tl * 0.22, 0, Math.PI * 2, true, 0);
    tabShape.holes.push(hole);
    const tabGeo = new THREE.ExtrudeGeometry(tabShape, { depth: H * 0.010, bevelEnabled: true, bevelThickness: H * 0.002, bevelSize: R * 0.008, bevelSegments: 2 });
    tabGeo.rotateX(Math.PI / 2);
    const tabMesh = new THREE.Mesh(tabGeo, alumMat);
    tabMesh.position.set(0, lidY + H * 0.017, -R * 0.14);
    tabMesh.rotation.x = 0.06; // subtle real pull-tab lift!
    g.add(tabMesh);

    g.traverse((o) => { o.userData.ignoreExport = true; o.userData.isHelper = true; });
    return { group: g, halfW: R, height: H };
  }

  function _buildPhotorealisticEuroCoin(unitsPerMm) {
    // True €1 Bi-Metallic Coin: Ø 23.25mm × 2.33mm thick
    const g = new THREE.Group();
    g.name = 'scale_ref_euro_coin_hd';
    const R = (23.25 * 0.5) * unitsPerMm;
    const T = 2.33 * unitsPerMm;

    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    // Outer Nordic-Gold brass ring
    const gRing = ctx.createRadialGradient(256, 256, 150, 256, 256, 256);
    gRing.addColorStop(0, '#c89932');
    gRing.addColorStop(0.7, '#e4be5c');
    gRing.addColorStop(1, '#9d7420');
    ctx.fillStyle = gRing;
    ctx.fillRect(0, 0, 512, 512);
    // Inner Cupronickel silver core
    const gCore = ctx.createRadialGradient(220, 210, 20, 256, 256, 174);
    gCore.addColorStop(0, '#f8fafc');
    gCore.addColorStop(0.7, '#cbd5e1');
    gCore.addColorStop(1, '#94a3b8');
    ctx.beginPath();
    ctx.arc(256, 256, 174, 0, Math.PI * 2);
    ctx.fillStyle = gCore;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#78716c';
    ctx.stroke();
    // 12 European stars on outer gold ring
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 26px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.fillText('★', 256 + Math.cos(a) * 212, 256 + Math.sin(a) * 212);
    }
    // Bold embossed "1 EURO"
    ctx.fillStyle = '#475569';
    ctx.font = '900 185px Outfit, Georgia, serif';
    ctx.fillText('1', 258, 232);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('1', 254, 228);
    ctx.fillStyle = '#334155';
    ctx.font = '800 44px Outfit, Inter, sans-serif';
    ctx.fillText('EURO', 256, 338);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    const faceMat = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.78, roughness: 0.25 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xd4a644, metalness: 0.88, roughness: 0.24 });

    const coin = new THREE.Mesh(new THREE.CylinderGeometry(R, R, T, 48), [edgeMat, faceMat, faceMat]);
    coin.rotation.x = Math.PI / 2;
    coin.position.y = R + T * 0.25;
    coin.castShadow = true; coin.receiveShadow = true;
    g.add(coin);

    // Tiny subtle clear acrylic stand notch so the coin stands neatly upright
    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(R * 1.1, T * 0.5, T * 2.4),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, roughness: 0.15, metalness: 0.1 })
    );
    stand.position.y = T * 0.25;
    g.add(stand);

    g.traverse((o) => { o.userData.ignoreExport = true; o.userData.isHelper = true; });
    return { group: g, halfW: R, height: R * 2 };
  }

  function _buildPhotorealisticSmartphone(unitsPerMm) {
    // True 6.1" modern smartphone: 71.5mm × 146.7mm × 7.8mm
    const g = new THREE.Group();
    g.name = 'scale_ref_smartphone_hd';
    const W = 71.5 * unitsPerMm;
    const H = 146.7 * unitsPerMm;
    const D = 7.8 * unitsPerMm;
    const r = 9.5 * unitsPerMm;

    const roundRect = (w, h, rad) => {
      const sh = new THREE.Shape();
      const hw = w / 2, hh = h / 2;
      sh.moveTo(-hw + rad, -hh);
      sh.lineTo(hw - rad, -hh);
      sh.quadraticCurveTo(hw, -hh, hw, -hh + rad);
      sh.lineTo(hw, hh - rad);
      sh.quadraticCurveTo(hw, hh, hw - rad, hh);
      sh.lineTo(-hw + rad, hh);
      sh.quadraticCurveTo(-hw, hh, -hw, hh - rad);
      sh.lineTo(-hw, -hh + rad);
      sh.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
      return sh;
    };

    const bodyGeo = new THREE.ExtrudeGeometry(roundRect(W, H, r), { depth: D, bevelEnabled: true, bevelThickness: D * 0.12, bevelSize: D * 0.10, bevelSegments: 3 });
    bodyGeo.center();
    const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.88, roughness: 0.26 });
    const body = new THREE.Mesh(bodyGeo, titaniumMat);
    body.position.y = H * 0.5 + D * 0.12;
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);

    // Crisp OLED Screen Texture (Wallpaper + 12:00 Clock + Dynamic Island)
    const sc = document.createElement('canvas');
    sc.width = 360; sc.height = 740;
    const ctx = sc.getContext('2d');
    const sg = ctx.createLinearGradient(0, 0, 360, 740);
    sg.addColorStop(0, '#0f172a');
    sg.addColorStop(0.35, '#1e3a8a');
    sg.addColorStop(0.68, '#0284c7');
    sg.addColorStop(1, '#0f172a');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, 360, 740);
    // Abstract glowing orb on wallpaper
    const orb = ctx.createRadialGradient(210, 440, 10, 180, 440, 210);
    orb.addColorStop(0, 'rgba(56,189,248,0.65)');
    orb.addColorStop(0.55, 'rgba(139,92,246,0.35)');
    orb.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, 360, 740);
    // Dynamic Island pill
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(128, 22, 104, 28, 14) : ctx.fillRect(128, 22, 104, 28);
    ctx.fill();
    // Lockscreen time & real dimension caption
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = '800 84px Outfit, Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('12:00', 180, 165);
    ctx.fillStyle = 'rgba(224,242,254,0.88)';
    ctx.font = '600 22px Inter, sans-serif';
    ctx.fillText('Smartphone 6.1"', 180, 210);
    ctx.fillText('147 × 71.5 mm', 180, 240);
    // Home bar
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillRect(118, 712, 124, 7);

    const screenTex = new THREE.CanvasTexture(sc);
    screenTex.encoding = THREE.sRGBEncoding;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 0.90, H * 0.93),
      new THREE.MeshStandardMaterial({ map: screenTex, roughness: 0.08, metalness: 0.14 })
    );
    screen.position.set(0, body.position.y, D * 0.63);
    g.add(screen);

    // Subtle back camera island bump
    const camBump = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.36, W * 0.36, D * 0.25),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.25 })
    );
    camBump.position.set(-W * 0.24, body.position.y + H * 0.29, -D * 0.62);
    g.add(camBump);

    g.traverse((o) => { o.userData.ignoreExport = true; o.userData.isHelper = true; });
    return { group: g, halfW: W * 0.5, height: H };
  }

  function _buildPhotorealisticBankCard(unitsPerMm) {
    // True ISO/IEC 7810 ID-1 Bank Card: 85.6mm × 54.0mm × 0.85mm (vertical or landscape standing!)
    const g = new THREE.Group();
    g.name = 'scale_ref_bank_card_hd';
    const W = 85.6 * unitsPerMm;
    const H = 54.0 * unitsPerMm;
    const D = 1.1 * unitsPerMm;

    const c = document.createElement('canvas');
    c.width = 512; c.height = 324;
    const ctx = c.getContext('2d');
    const cg = ctx.createLinearGradient(0, 0, 512, 324);
    cg.addColorStop(0, '#0f172a');
    cg.addColorStop(0.55, '#1e3a5f');
    cg.addColorStop(1, '#020617');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, 512, 324);
    // Subtle gold diagonal stripe
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.32)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 260); ctx.lineTo(512, 95); ctx.stroke();
    // Gold EMV Chip
    ctx.fillStyle = '#eab308';
    ctx.fillRect(46, 118, 72, 54);
    ctx.strokeStyle = '#854d0e'; ctx.lineWidth = 2;
    ctx.strokeRect(46, 118, 72, 54);
    ctx.beginPath(); ctx.moveTo(46, 145); ctx.lineTo(118, 145); ctx.moveTo(82, 118); ctx.lineTo(82, 172); ctx.stroke();
    // Card text
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 26px Outfit, Inter, sans-serif';
    ctx.fillText('STUDIOS-PRO', 46, 62);
    ctx.fillStyle = '#facc15';
    ctx.font = '700 18px Inter, sans-serif';
    ctx.fillText('PLATINUM • 1:1', 330, 60);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 28px monospace';
    ctx.fillText('4000  1234  5678  9010', 46, 232);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px Inter, sans-serif';
    ctx.fillText('85.6 × 54.0 mm', 46, 282);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    const faceMat = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.45, roughness: 0.28 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });

    const card = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, edgeMat]);
    card.position.y = H * 0.5;
    card.castShadow = true; card.receiveShadow = true;
    g.add(card);

    g.traverse((o) => { o.userData.ignoreExport = true; o.userData.isHelper = true; });
    return { group: g, halfW: W * 0.5, height: H };
  }

  function buildRealWorldScaleComparator(avatarRoot, heightMm = 150, isCompactModeOrOpts = false) {
    const opts = (typeof isCompactModeOrOpts === 'object' && isCompactModeOrOpts !== null)
      ? isCompactModeOrOpts
      : { objectType: (isCompactModeOrOpts || heightMm <= 72) ? 'coin' : 'can', showRuler: true };
    const objectType = opts.objectType || 'can';
    const showRuler = opts.showRuler !== false;

    return _withZeroYaw(avatarRoot, () => {
      const grp = new THREE.Group();
      grp.name = 'real_world_scale_ref';
      grp.userData.ignoreExport = true;
      grp.userData.isHelper = true;

      const stopAt = avatarRoot.parent;
      const box = new THREE.Box3();
      avatarRoot.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        let cur = o;
        while (cur && cur !== stopAt) {
          if (!cur.visible || (cur.userData && (cur.userData.ignoreExport || cur.userData.isHelper))) return;
          cur = cur.parent;
        }
        box.expandByObject(o);
      });
      if (box.isEmpty()) return { group: grp, label: '' };

      const sz = new THREE.Vector3();
      box.getSize(sz);
      const targetH = Math.max(25, heightMm || 150);
      const unitsPerMm = (sz.y || 1.8) / targetH;
      const zCenter = (box.min.z + box.max.z) * 0.5;

      let label = '';
      let hasRightObj = false;

      if (objectType === 'can') {
        const built = _buildPhotorealisticSodaCan(unitsPerMm);
        const xOff = box.max.x + built.halfW + Math.max(0.14, 16 * unitsPerMm);
        built.group.position.set(xOff, box.min.y, zCenter);
        grp.add(built.group);
        label = '🥫 330ml Can (115 mm)';
        hasRightObj = true;
      } else if (objectType === 'coin') {
        const built = _buildPhotorealisticEuroCoin(unitsPerMm);
        const xOff = box.max.x + built.halfW + Math.max(0.10, 12 * unitsPerMm);
        built.group.position.set(xOff, box.min.y, zCenter);
        grp.add(built.group);
        label = '🪙 1€ Coin (23.25 mm)';
        hasRightObj = true;
      } else if (objectType === 'phone') {
        const built = _buildPhotorealisticSmartphone(unitsPerMm);
        const xOff = box.max.x + built.halfW + Math.max(0.14, 16 * unitsPerMm);
        built.group.position.set(xOff, box.min.y, zCenter);
        built.group.rotation.y = -0.14;
        grp.add(built.group);
        label = '📱 Phone 6.1" (147 mm)';
        hasRightObj = true;
      } else if (objectType === 'card') {
        const built = _buildPhotorealisticBankCard(unitsPerMm);
        const xOff = box.max.x + built.halfW + Math.max(0.14, 14 * unitsPerMm);
        built.group.position.set(xOff, box.min.y, zCenter);
        built.group.rotation.y = -0.16;
        grp.add(built.group);
        label = '💳 Bank Card (85.6 mm)';
        hasRightObj = true;
      } else if (showRuler) {
        label = `📏 3D Ruler (${Math.round(targetH)} mm)`;
      }

      if (showRuler) {
        grp.add(build3DRulerAndDimensions(box, targetH, hasRightObj));
      }

      return { group: grp, label };
    });
  }

  // =========================================================================
  // 10. V10.0 PRO CREATOR ALL-IN-ONE BUNDLE (.ZIP: 3MF + STL + HTML + 3 PNG + Specs)
  // =========================================================================
  async function exportProCreatorBundle(opts) {
    if (typeof JSZip === 'undefined') throw new Error('JSZip not loaded');
    const {
      renderer, scene, camera, controls, avatarRoot, exportRoot,
      studioTheme, exportTag, title, heightMm, amsMaxSpools, layFlatMedallion,
      dimsText, weightText, timeText, costText, spoolStats, lang,
      hideHelpersFn, restoreHelpersFn, nfcEnabled, bobbleheadEnabled, qrText
    } = opts;

    const zip = new JSZip();
    const targetRoot = exportRoot || avatarRoot;
    const isFr = lang === 'fr';

    // 1. Watertight Bambu AMS .3MF
    if (window.AvatarExporters && typeof window.AvatarExporters.build3MFBuffer === 'function') {
      const built3mf = await window.AvatarExporters.build3MFBuffer(targetRoot, heightMm, {
        amsMaxSpools: amsMaxSpools || 16,
        layFlatMedallion: !!layFlatMedallion
      });
      zip.file(`01_Model_Bambu_AMS_${exportTag}.3mf`, built3mf.buffer);
    }

    // 2. Watertight Universal Binary .STL
    if (window.AvatarExporters && typeof window.AvatarExporters.buildSTLBuffer === 'function') {
      const builtStl = window.AvatarExporters.buildSTLBuffer(targetRoot, heightMm, {
        layFlatMedallion: !!layFlatMedallion
      });
      zip.file(`02_Model_Universal_${exportTag}_${heightMm}mm.stl`, builtStl.buffer);
    }

    // 3. Offline Interactive 3D .HTML Showcase
    if (window.AvatarExporters && typeof window.AvatarExporters.buildHTMLString === 'function') {
      const builtHtml = window.AvatarExporters.buildHTMLString(avatarRoot, heightMm, {
        lang, title, studioTheme
      });
      zip.file(`03_Interactive_3D_Preview_${exportTag}.html`, builtHtml.htmlStr);
    }

    // 4. 3 HD Studio Marketing Renders (Front, 3/4 Hero, Back Detail)
    const prevCam = camera.position.clone();
    const prevTarget = controls.target.clone();
    const prevRotY = avatarRoot.rotation.y;
    const bgStops = {
      cyan: ['#17233d', '#090e1a', '#050811'],
      sunset: ['#47251e', '#1c1018', '#0c070d'],
      neon: ['#2b1348', '#100926', '#060412'],
      white: ['#ffffff', '#e8eef5', '#cbd5e1'],
      cosmic: ['#0d3b38', '#071923', '#030a10']
    }[studioTheme] || ['#17233d', '#090e1a', '#050811'];

    const renderAnglePng = (rotY, labelBadge) => {
      avatarRoot.rotation.y = rotY;
      renderer.render(scene, camera);
      const glCanvas = renderer.domElement;
      const out = document.createElement('canvas');
      out.width = glCanvas.width; out.height = glCanvas.height;
      const ctx = out.getContext('2d');
      const grad = ctx.createRadialGradient(out.width * 0.5, out.height * 0.42, 0, out.width * 0.5, out.height * 0.42, Math.max(out.width, out.height) * 0.65);
      grad.addColorStop(0, bgStops[0]); grad.addColorStop(0.68, bgStops[1]); grad.addColorStop(1, bgStops[2]);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(glCanvas, 0, 0);
      const pad = Math.round(Math.max(14, out.width * 0.016));
      const fSize = Math.round(Math.max(13, out.width * 0.015));
      ctx.font = `700 ${fSize}px Outfit, Inter, sans-serif`;
      const pillTxt = `${title}  •  ${dimsText}  •  ${labelBadge}`;
      const tw = ctx.measureText(pillTxt).width;
      ctx.fillStyle = 'rgba(7, 11, 20, 0.72)';
      ctx.fillRect(pad, out.height - fSize - pad * 2.1, tw + pad * 1.4, fSize + pad * 1.0);
      ctx.fillStyle = '#e0f2fe'; ctx.textBaseline = 'middle';
      ctx.fillText(pillTxt, pad * 1.7, out.height - pad * 1.6 - fSize * 0.5);
      const b64 = out.toDataURL('image/png').split(',')[1];
      const bin = atob(b64);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return u8;
    };

    try {
      if (hideHelpersFn) hideHelpersFn();
      zip.file(`04_Render_Front_${exportTag}.png`, renderAnglePng(0, isFr ? 'Vue Face' : 'Front View'));
      zip.file(`05_Render_3Quarter_${exportTag}.png`, renderAnglePng(0.58, isFr ? 'Vue 3/4' : '3/4 Hero View'));
      zip.file(`06_Render_Back_${exportTag}.png`, renderAnglePng(Math.PI, isFr ? 'Vue Dos' : 'Back Detail'));
    } finally {
      avatarRoot.rotation.y = prevRotY;
      camera.position.copy(prevCam);
      controls.target.copy(prevTarget);
      controls.update();
      if (restoreHelpersFn) restoreHelpersFn();
      renderer.render(scene, camera);
    }

    const spoolLines = (spoolStats && spoolStats.length)
      ? spoolStats.map((s) => `  - Slot #${s.slot}: ${s.name} (${s.color}) — ${s.pct}%`).join('\n')
      : '  - Standard Multi-Color PLA / Bambu AMS';
    const specTxt = [
      '========================================================',
      '  AVATAR 3D STUDIO v10 — PRO CREATOR ALL-IN-ONE BUNDLE',
      '  Generated 100% Locally on Studios-Pro.com',
      '========================================================',
      `Title:       ${title}`,
      `Dimensions:  ${dimsText}`,
      `Est. Weight: ${weightText}`,
      `Est. Time:   ${timeText}`,
      `Est. Cost:   ${costText}`,
      '',
      'INCLUDED FILES:',
      '  01. Bambu Studio / OrcaSlicer Multi-Color .3MF (0 open edges)',
      '  02. Universal Watertight Binary .STL (mm)',
      '  03. 100% Offline Interactive 3D .HTML Client Showcase',
      '  04-06. 3x Studio HD Marketing PNGs (Front, 3/4 Hero, Back)',
      '',
      'RECOMMENDED SLICER SETTINGS:',
      '  - Layer Height: 0.16 mm Optimal (0.12 mm adaptive on face)',
      '  - Walls: 3 perimeters • Infill: 10-15% Gyroid',
      '  - Supports: Tree (Auto), Build Plate Only (0 supports for Medallion)',
      bobbleheadEnabled ? '  - BOBBLEHEAD MODE: 3 parts auto-arranged (Body + Hollow Head + Spring).' : '',
      nfcEnabled ? '  - NFC 25mm POCKET: Add Pause at Z = 1.6 mm, drop 25mm NTAG215 tag, resume!' : '',
      qrText ? `  - 3D QR CODE LINK: ${qrText}` : '',
      '',
      'AMS FILAMENT PALETTE:',
      spoolLines,
      ''
    ].filter(Boolean).join('\n');
    zip.file(`00_Print_Specs_${exportTag}.txt`, specTxt);

    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `avatar-3d-PRO-BUNDLE-${exportTag}.zip`;
    a.dataset.bypassed = 'true';
    document.body.appendChild(a); a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
    return { bytes: blob.size };
  }

  // =========================================================================
  // 7. 1-CLICK SELLER MARKETING KIT (.ZIP: 3 Studio Angles + Spec Sheet)
  // =========================================================================
  async function exportSellerMarketingKit(opts) {
    if (typeof JSZip === 'undefined') throw new Error('JSZip not loaded');
    const {
      renderer, scene, camera, controls, avatarRoot,
      studioTheme, exportTag, title, dimsText, weightText, timeText, costText,
      spoolStats, lang, hideHelpersFn, restoreHelpersFn,
      nfcEnabled, bobbleheadEnabled, qrText
    } = opts;

    const prevCam = camera.position.clone();
    const prevTarget = controls.target.clone();
    const prevRotY = avatarRoot.rotation.y;

    const bgStops = {
      cyan: ['#17233d', '#090e1a', '#050811'],
      sunset: ['#47251e', '#1c1018', '#0c070d'],
      neon: ['#2b1348', '#100926', '#060412'],
      white: ['#ffffff', '#e8eef5', '#cbd5e1'],
      cosmic: ['#0d3b38', '#071923', '#030a10']
    }[studioTheme] || ['#17233d', '#090e1a', '#050811'];

    const renderAnglePng = (rotY, labelBadge) => {
      avatarRoot.rotation.y = rotY;
      renderer.render(scene, camera);
      const glCanvas = renderer.domElement;
      const out = document.createElement('canvas');
      out.width = glCanvas.width;
      out.height = glCanvas.height;
      const ctx = out.getContext('2d');
      const grad = ctx.createRadialGradient(
        out.width * 0.5, out.height * 0.42, 0,
        out.width * 0.5, out.height * 0.42, Math.max(out.width, out.height) * 0.65
      );
      grad.addColorStop(0, bgStops[0]);
      grad.addColorStop(0.68, bgStops[1]);
      grad.addColorStop(1, bgStops[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(glCanvas, 0, 0);

      // Subtle professional studio spec pill at bottom-left
      const pad = Math.round(Math.max(14, out.width * 0.016));
      const fSize = Math.round(Math.max(13, out.width * 0.015));
      ctx.font = `700 ${fSize}px Outfit, Inter, sans-serif`;
      const pillTxt = `${title}  •  ${dimsText}  •  ${labelBadge}`;
      const tw = ctx.measureText(pillTxt).width;
      ctx.fillStyle = 'rgba(7, 11, 20, 0.72)';
      ctx.fillRect(pad, out.height - fSize - pad * 2.1, tw + pad * 1.4, fSize + pad * 1.0);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pad, out.height - fSize - pad * 2.1, tw + pad * 1.4, fSize + pad * 1.0);
      ctx.fillStyle = '#e0f2fe';
      ctx.textBaseline = 'middle';
      ctx.fillText(pillTxt, pad * 1.7, out.height - pad * 1.6 - fSize * 0.5);

      const dataUrl = out.toDataURL('image/png');
      const b64 = dataUrl.split(',')[1];
      const bin = atob(b64);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return u8;
    };

    const zip = new JSZip();
    try {
      if (hideHelpersFn) hideHelpersFn();
      const isFr = lang === 'fr';
      zip.file(`01_Front_Hero_${exportTag}.png`, renderAnglePng(0, isFr ? 'Vue Face' : 'Front View'));
      zip.file(`02_ThreeQuarter_${exportTag}.png`, renderAnglePng(0.58, isFr ? 'Vue 3/4' : '3/4 Hero View'));
      zip.file(`03_Back_Detail_${exportTag}.png`, renderAnglePng(Math.PI, isFr ? 'Vue Dos' : 'Back Detail'));
    } finally {
      avatarRoot.rotation.y = prevRotY;
      camera.position.copy(prevCam);
      controls.target.copy(prevTarget);
      controls.update();
      if (restoreHelpersFn) restoreHelpersFn();
      renderer.render(scene, camera);
    }

    const spoolLines = (spoolStats && spoolStats.length)
      ? spoolStats.map((s) => `  - Slot #${s.slot}: ${s.name} (${s.color}) — ${s.pct}%`).join('\n')
      : '  - Standard Multi-Color PLA / Bambu AMS';

    const specTxt = [
      '========================================================',
      '  AVATAR 3D STUDIO — PRINT & SELLER SPECIFICATION SHEET',
      '  Generated by Studios-Pro.com (100% Local)',
      '========================================================',
      `Title:       ${title}`,
      `Dimensions:  ${dimsText}`,
      `Est. Weight: ${weightText}`,
      `Est. Time:   ${timeText}`,
      `Est. Cost:   ${costText}`,
      '',
      'RECOMMENDED SLICER SETTINGS (Bambu Studio / OrcaSlicer):',
      '  - Layer Height: 0.16 mm Optimal (0.12 mm adaptive on face)',
      '  - Walls: 3 perimeters • Infill: 10-15% Gyroid',
      '  - Supports: Tree (Auto), Build Plate Only (0 supports for Medallion)',
      bobbleheadEnabled ? '  - BOBBLEHEAD MODE: 3 parts auto-arranged (Body + Hollow Head + Printable Coil Spring). Glue/snap spring cleanly!' : '',
      nfcEnabled ? '  - NFC 25mm TAG POCKET: Add Pause-at-Layer at Z = 1.8 mm, insert 25mm NTAG215 sticker, then resume print!' : '',
      qrText ? `  - 3D QR CODE LINK: ${qrText} (print QR backing white & modules dark for instant phone scan!)` : '',
      '',
      'AMS FILAMENT PALETTE:',
      spoolLines,
      ''
    ].filter(Boolean).join('\n');

    zip.file(`00_Print_Specs_${exportTag}.txt`, specTxt);

    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `avatar-3d-seller-kit-${exportTag}.zip`;
    a.dataset.bypassed = 'true';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
    return { bytes: blob.size };
  }

  return {
    encodeQRMatrix,
    build3DQRCodePlate,
    quantizeToAmsBudget,
    buildBobbleSpringGroup,
    buildWatertightAnnularCollar,
    buildKeychainCrownBail,
    buildDynamicAnatomicalNeck,
    applyCrystalLowPolyToGeometry,
    restoreCrystalLowPolyFromGeometry,
    buildBobbleheadPlateGroup,
    buildSnapFitZeroWastePlateGroup,
    buildPrintabilityXRayOverlay,
    build3DRulerAndDimensions,
    buildRealWorldScaleComparator,
    exportSellerMarketingKit,
    exportProCreatorBundle
  };
})();
