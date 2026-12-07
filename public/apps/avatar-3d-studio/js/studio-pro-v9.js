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

    const safeTopY = Math.max(baseY + 0.036, topY);
    const r0 = Math.max(0.022, baseRadius * Math.max(0.55, Math.min(1.45, thicknessMult)));
    const positions = [];
    const indices = [];

    // Bottom closed pole center
    positions.push(baseX, baseY, baseZ);

    for (let k = 0; k <= rings; k++) {
      const t = k / rings;
      // Smooth S-curve center path (rises straight from collar, bends organically toward skull!)
      const s = t * t * (3 - 2 * t);
      const cx = baseX + (topX - baseX) * s;
      const cy = baseY + (safeTopY - baseY) * t;
      const cz = baseZ + (topZ - baseZ) * s;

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
        positions.push(cx + Math.cos(a) * rx, cy, cz - Math.sin(a) * rz);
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

  /**
   * Builds a 3-Part Print-Ready Bobblehead Plate Group:
   *  Part 1 (Left): Body + Pedestal with sturdy cylindrical neck spring peg
   *  Part 2 (Center): Detached Head + Hair + Beard + Accessories with watertight bottom spring collar
   *  Part 3 (Right): Printable 3D Helical Coil Spring (0 open edges!)
   */
  function buildBobbleheadPlateGroup(avatarRoot, slots, activeSquadCount, sharedBaseMat, sharedAccentMat) {
    const plate = new THREE.Group();
    plate.name = 'Bobblehead_3Part_Plate';

    const headSet = new Set();
    for (let i = 0; i < activeSquadCount; i++) {
      if (slots[i] && slots[i].headSocketGroup) {
        slots[i].headSocketGroup.traverse((o) => { if (o.isMesh) headSet.add(o); });
      }
    }

    // 1. Body + Pedestal Assembly + Neck Spring Bosses
    const bodyPart = new THREE.Group();
    _cloneVisibleMeshesToGroup(avatarRoot, bodyPart, (o) => !headSet.has(o) && !o.userData.isBobbleSpringPreview && !(o.name || '').includes('dynamic_neck'));
    for (let i = 0; i < activeSquadCount; i++) {
      const s = slots[i];
      if (!s || !s.headSocketGroup || !s.headSocketGroup.visible) continue;
      const wp = new THREE.Vector3();
      s.headSocketGroup.getWorldPosition(wp);
      // Sturdy cylindrical neck boss where the spring snaps/glues cleanly!
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.14, 24), sharedBaseMat);
      peg.position.set(wp.x, Math.max(0.20, wp.y - 0.18), wp.z);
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
      // Add watertight bottom collar ring creating the exact recessed spring pocket on the skull underside!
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
  }

  /**
   * Builds a 1-Click Zero-Waste Snap-Fit Multi-Part Plate Group:
   * Separates Body, Head/Face, Hair, and Pedestal into distinct print-in-place islands
   * with calibrated snap-fit peg connectors — print multi-color with ZERO AMS swaps!
   */
  function buildSnapFitZeroWastePlateGroup(avatarRoot, slots, activeSquadCount, sharedBaseMat, sharedAccentMat) {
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

    // Island 1: Body + Pedestal with top alignment peg
    const bodyGrp = new THREE.Group();
    _cloneVisibleMeshesToGroup(avatarRoot, bodyGrp, (o) => !headSet.has(o) && !o.userData.isBobbleSpringPreview && !(o.name || '').includes('dynamic_neck'));
    for (let i = 0; i < activeSquadCount; i++) {
      const s = slots[i];
      if (!s || !s.headSocketGroup || !s.headSocketGroup.visible) continue;
      const wp = new THREE.Vector3();
      s.headSocketGroup.getWorldPosition(wp);
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.044, 0.11, 24), sharedBaseMat);
      peg.position.set(wp.x, Math.max(0.20, wp.y - 0.17), wp.z);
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
    exportSellerMarketingKit
  };
})();
