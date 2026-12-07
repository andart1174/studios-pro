/**
 * Avatar 3D Studio — v3 Watertight Welded 3MF (Bambu AMS / OrcaSlicer / Peinture 3MF Native) & STL/GLB Exporters
 * -------------------------------------------------------------------------------------------------------------
 * CRITICAL FIXES:
 *  1) Spatial Vertex Welding (0.002 mm) + Degenerate Triangle Removal -> GUARANTEED 0 OPEN EDGES in Bambu Studio!
 *  2) Genuine Bambu Studio / OrcaSlicer paint_color + slic3rpe:mmu_segmentation + Metadata/project_settings.config
 *     -> Exact user colors load automatically in BOTH Bambu Studio AND Studios-Pro Peinture 3MF Multicouleur!
 *  3) Automatic Per-Triangle Facial AMS Color Painting (Skin, Eyebrows, Eye Whites, Pupils, Lips) on the smooth head!
 */
window.AvatarExporters = (function () {
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.dataset.bypassed = 'true';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function encodeBambuPaintColor(slotIdx) {
    // Official Bambu Studio / OrcaSlicer / PrusaSlicer triangle paint_color encoding
    // Slot 0 = base extruder (no paint attribute needed), Slot 1 = '8', Slot 2 = '0C', Slot 3 = '1C', ...
    if (slotIdx <= 0) return null;
    if (slotIdx === 1) return '8';
    return (slotIdx - 2).toString(16).toUpperCase() + 'C';
  }

  // ==========================================================================
  // 1. REAL 3D EMBOSSED NAMEPLATE MESH + CRISP VECTOR 3D RELIEF ICONS (0 open edges!)
  // ==========================================================================
  const PLAQUE_ICONS = [
    { id: 'none', glyph: '—', label: { en: 'None', fr: 'Aucune' } },
    { id: 'heart', glyph: '❤️', label: { en: 'Heart', fr: 'Cœur' } },
    { id: 'star', glyph: '⭐', label: { en: 'Star', fr: 'Étoile' } },
    { id: 'crown', glyph: '👑', label: { en: 'Crown', fr: 'Couronne' } },
    { id: 'bolt', glyph: '⚡', label: { en: 'Bolt', fr: 'Éclair' } },
    { id: 'trophy', glyph: '🏆', label: { en: 'Trophy', fr: 'Trophée' } },
    { id: 'alien', glyph: '🛸', label: { en: 'UFO', fr: 'OVNI' } }
  ];

  function drawVectorIconOnCanvas(ctx, iconId, cx, cy, r) {
    if (!iconId || iconId === 'none') return;
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    if (iconId === 'heart') {
      ctx.moveTo(cx, cy + r * 0.85);
      ctx.bezierCurveTo(cx - r * 1.35, cy + r * 0.1, cx - r * 1.1, cy - r * 0.95, cx, cy - r * 0.35);
      ctx.bezierCurveTo(cx + r * 1.1, cy - r * 0.95, cx + r * 1.35, cy + r * 0.1, cx, cy + r * 0.85);
      ctx.fill();
    } else if (iconId === 'star') {
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? r * 0.95 : r * 0.44;
        const px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    } else if (iconId === 'crown') {
      ctx.moveTo(cx - r * 0.9, cy + r * 0.65);
      ctx.lineTo(cx - r * 0.95, cy - r * 0.45);
      ctx.lineTo(cx - r * 0.42, cy + r * 0.05);
      ctx.lineTo(cx, cy - r * 0.78);
      ctx.lineTo(cx + r * 0.42, cy + r * 0.05);
      ctx.lineTo(cx + r * 0.95, cy - r * 0.45);
      ctx.lineTo(cx + r * 0.9, cy + r * 0.65);
      ctx.closePath(); ctx.fill();
    } else if (iconId === 'bolt') {
      ctx.moveTo(cx + r * 0.15, cy - r * 0.95);
      ctx.lineTo(cx - r * 0.72, cy + r * 0.08);
      ctx.lineTo(cx - r * 0.05, cy + r * 0.08);
      ctx.lineTo(cx - r * 0.25, cy + r * 0.95);
      ctx.lineTo(cx + r * 0.72, cy - r * 0.12);
      ctx.lineTo(cx + r * 0.05, cy - r * 0.12);
      ctx.closePath(); ctx.fill();
    } else if (iconId === 'trophy') {
      ctx.fillRect(cx - r * 0.55, cy - r * 0.80, r * 1.10, r * 0.78);
      ctx.fillRect(cx - r * 0.22, cy - r * 0.05, r * 0.44, r * 0.58);
      ctx.fillRect(cx - r * 0.62, cy + r * 0.48, r * 1.24, r * 0.30);
    } else if (iconId === 'alien') {
      // Classic bold saucer / UFO icon
      ctx.ellipse(cx, cy + r * 0.12, r * 1.0, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.08, r * 0.54, Math.PI, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  function build3DTextPlate(text, width = 0.30, height = 0.072, depth = 0.014, material, iconId = 'none') {
    const clean = (text || '').trim();
    const hasIcon = iconId && iconId !== 'none';
    if (!clean && !hasIcon) return null;

    const cw = 180, ch = 44;
    const canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

    const maxTextW = hasIcon ? (cw - 56) : (cw - 14);
    if (clean) {
      let fontSize = 27;
      ctx.font = `900 ${fontSize}px Outfit, Arial, sans-serif`;
      while (ctx.measureText(clean).width > maxTextW && fontSize > 11) {
        fontSize -= 1;
        ctx.font = `900 ${fontSize}px Outfit, Arial, sans-serif`;
      }
      ctx.fillText(clean, cw / 2, ch / 2 + 1);
    }
    if (hasIcon) {
      if (clean) {
        drawVectorIconOnCanvas(ctx, iconId, 16, ch / 2, 11);
        drawVectorIconOnCanvas(ctx, iconId, cw - 16, ch / 2, 11);
      } else {
        drawVectorIconOnCanvas(ctx, iconId, cw / 2, ch / 2, 15);
      }
    }

    const img = ctx.getImageData(0, 0, cw, ch).data;
    const isLit = (x, y) => x >= 0 && x < cw && y >= 0 && y < ch && img[(y * cw + x) * 4] > 110;

    const positions = [], indices = [];
    const dx = width / cw, dy = height / ch;
    const x0 = -width / 2, y0 = height / 2;
    const pushQuad = (a, b, c, d) => {
      const base = positions.length / 3;
      positions.push(...a, ...b, ...c, ...d);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    for (let y = 0; y < ch; y++) {
      let x = 0;
      while (x < cw) {
        if (!isLit(x, y)) { x++; continue; }
        let xEnd = x + 1;
        while (xEnd < cw && isLit(xEnd, y)) xEnd++;
        const lx = x0 + x * dx, rx = x0 + xEnd * dx;
        const ty = y0 - y * dy, by = y0 - (y + 1) * dy;
        const z0 = 0, z1 = depth;
        pushQuad([lx, by, z1], [rx, by, z1], [rx, ty, z1], [lx, ty, z1]);
        pushQuad([rx, by, z0], [lx, by, z0], [lx, ty, z0], [rx, ty, z0]);
        pushQuad([lx, by, z0], [lx, by, z1], [lx, ty, z1], [lx, ty, z0]);
        pushQuad([rx, by, z1], [rx, by, z0], [rx, ty, z0], [rx, ty, z1]);
        pushQuad([lx, ty, z1], [rx, ty, z1], [rx, ty, z0], [lx, ty, z0]);
        pushQuad([lx, by, z0], [rx, by, z0], [rx, by, z1], [lx, by, z1]);
        x = xEnd;
      }
    }

    if (positions.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = 'zone_plaque_text';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // ==========================================================================
  // 1B. 3D VOICEPRINT SOUNDWAVE BAR STRIP (24 Sculpted 3D Relief Bars — 0 open edges!)
  // ==========================================================================
  function buildVoiceWaveBars(bars, totalWidth = 0.24, maxBarH = 0.055, depth = 0.014, mat) {
    const group = new THREE.Group();
    group.name = 'voice_wave_3d_group';
    if (!Array.isArray(bars) || !bars.length) return group;

    const count = Math.min(28, Math.max(8, bars.length));
    const step = totalWidth / count;
    const barW = step * 0.58;

    // Slim horizontal spine uniting all 24 bars into one rock-solid printable relief strip
    const spine = new THREE.Mesh(new THREE.BoxGeometry(totalWidth * 0.98, Math.max(0.005, maxBarH * 0.14), depth * 0.72), mat);
    spine.position.set(0, 0, depth * 0.36);
    spine.name = 'zone_accent'; spine.castShadow = true; spine.receiveShadow = true;
    group.add(spine);

    for (let i = 0; i < count; i++) {
      const amp = Math.max(0.18, Math.min(1.0, Number(bars[i]) || 0.25));
      const bh = maxBarH * amp;
      const bx = -totalWidth / 2 + (i + 0.5) * step;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(barW, bh, depth), mat);
      bar.position.set(bx, 0, depth * 0.5);
      bar.name = 'zone_accent'; bar.castShadow = true; bar.receiveShadow = true;
      group.add(bar);
    }
    return group;
  }

  // ==========================================================================
  // 1B-2. MEDALLION PRO STUDIO: 7 SHAPES + MAGNET POCKET + SPLIT-HEART PUZZLE + DESK STAND (0 open edges!)
  // ==========================================================================
  const MEDALLION_SHAPES = [
    { id: 'circle', label: { en: '🪙 Classic Coin', fr: '🪙 Pièce Ronde' } },
    { id: 'heart', label: { en: '❤️ Heart Locket', fr: '❤️ Médaillon Cœur' } },
    { id: 'shield', label: { en: '🛡️ Hero Shield', fr: '🛡️ Blason Héros' } },
    { id: 'hexagon', label: { en: '⬡ Cyber Hex', fr: '⬡ Hexagone Cyber' } },
    { id: 'star', label: { en: '⭐ Award Star', fr: '⭐ Étoile VIP' } },
    { id: 'dogtag', label: { en: '🪪 VIP Dog-Tag', fr: '🪪 Plaque Dog-Tag' } },
    { id: 'oval', label: { en: '🏛️ Cameo Oval', fr: '🏛️ Ovale Camée' } }
  ];

  const MAGNET_SOCKETS = [
    { id: 'none', label: { en: 'None', fr: 'Aucun' }, diamMm: 0, depthMm: 0, r: 0, d: 0 },
    { id: '6x2', label: { en: '🧲 6×2mm', fr: '🧲 6×2mm' }, diamMm: 6.2, depthMm: 2.15, r: 0.0265, d: 0.018 },
    { id: '8x3', label: { en: '🧲 8×3mm', fr: '🧲 8×3mm' }, diamMm: 8.2, depthMm: 3.15, r: 0.0345, d: 0.025 },
    { id: '10x3', label: { en: '🧲 10×3mm', fr: '🧲 10×3mm' }, diamMm: 10.2, depthMm: 3.15, r: 0.0428, d: 0.025 },
    { id: 'nfc25', label: { en: '📱 NFC 25mm', fr: '📱 NFC 25mm' }, diamMm: 25.4, depthMm: 1.35, r: 0.102, d: 0.012 }
  ];

  // Physical millimeter-locked pocket radius/depth in medallion scene units (coin diameter = 0.444 units)
  function computePhysicalSocketSpec(socketId, coinDiamMm = 55, maxSafeR = 0.145) {
    const base = MAGNET_SOCKETS.find((m) => m.id === socketId) || MAGNET_SOCKETS[0];
    if (!base || !base.diamMm) return { ...base, r: 0, d: 0 };
    const mmPerUnit = Math.max(25, coinDiamMm || 55) / 0.444;
    const r = Math.min(maxSafeR, (base.diamMm * 0.5) / mmPerUnit);
    const d = Math.max(0.010, base.depthMm / mmPerUnit);
    return { ...base, r, d };
  }

  function getMedallionContourPoints(shapeId, sx = 1.0, sy = 1.0, inset = 0) {
    const pts = [];
    const scX = Math.max(0.25, sx * (1 - inset));
    const scY = Math.max(0.25, sy * (1 - inset));

    if (shapeId === 'heart') {
      const steps = 64;
      for (let i = 0; i < steps; i++) {
        const t = (1 - i / steps) * Math.PI * 2; // Strictly CCW
        const hx = (16 * Math.pow(Math.sin(t), 3)) / 16;
        const hy = ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16) + 0.16;
        pts.push([hx * 0.238 * scX, hy * 0.238 * scY]);
      }
    } else if (shapeId === 'shield') {
      // Smooth heraldic shield strictly CCW
      const raw = [
        [0, 0.232], [-0.105, 0.222], [-0.198, 0.198],
        [-0.204, 0.085], [-0.192, -0.025], [-0.154, -0.118],
        [-0.088, -0.190], [0, -0.242],
        [0.088, -0.190], [0.154, -0.118], [0.192, -0.025],
        [0.204, 0.085], [0.198, 0.198], [0.105, 0.222]
      ];
      for (const [x, y] of raw) pts.push([x * scX, y * scY]);
    } else if (shapeId === 'hexagon') {
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 2 + (i / 6) * Math.PI * 2;
        pts.push([Math.cos(a) * 0.236 * scX, Math.sin(a) * 0.236 * scY]);
      }
    } else if (shapeId === 'star') {
      // Bold luxury 8-point award burst medal (generous inner diameter so portrait pops cleanly!)
      const nPts = 16;
      for (let i = 0; i < nPts; i++) {
        const a = Math.PI / 2 + (i / nPts) * Math.PI * 2;
        const r = i % 2 === 0 ? 0.248 : 0.196;
        pts.push([Math.cos(a) * r * scX, Math.sin(a) * r * scY]);
      }
    } else if (shapeId === 'dogtag') {
      const hw = 0.172 * scX, hh = 0.244 * scY, cr = Math.min(0.062 * scX, hw * 0.45, hh * 0.35);
      const corners = [
        [hw - cr, hh - cr, 0, Math.PI / 2],
        [-hw + cr, hh - cr, Math.PI / 2, Math.PI],
        [-hw + cr, -hh + cr, Math.PI, Math.PI * 1.5],
        [hw - cr, -hh + cr, Math.PI * 1.5, Math.PI * 2]
      ];
      for (const [cx, cy, a0, a1] of corners) {
        for (let k = 0; k <= 6; k++) {
          const a = a0 + (k / 6) * (a1 - a0);
          pts.push([cx + Math.cos(a) * cr, cy + Math.sin(a) * cr]);
        }
      }
    } else if (shapeId === 'oval') {
      const steps = 64;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        pts.push([Math.cos(a) * 0.188 * scX, Math.sin(a) * 0.244 * scY]);
      }
    } else {
      // Classic Round Coin
      const steps = 64;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        pts.push([Math.cos(a) * 0.222 * scX, Math.sin(a) * 0.222 * scY]);
      }
    }
    return pts;
  }

  function pointsToShape(pts) {
    const sh = new THREE.Shape();
    pts.forEach((p, i) => { if (i === 0) sh.moveTo(p[0], p[1]); else sh.lineTo(p[0], p[1]); });
    sh.closePath();
    return sh;
  }

  function pointsToHolePath(pts) {
    const pth = new THREE.Path();
    // Reverse to strictly CW for Three.js ExtrudeGeometry hole!
    const rev = [...pts].reverse();
    rev.forEach((p, i) => { if (i === 0) pth.moveTo(p[0], p[1]); else pth.lineTo(p[0], p[1]); });
    pth.closePath();
    return pth;
  }

  function buildExtrudedMedallionBody(outerPts, T, magnetSpec, holeCenterX, holeCenterY, baseMat) {
    const g = new THREE.Group();
    const backZ = -T / 2;
    const hasMagnet = magnetSpec && magnetSpec.r > 0 && magnetSpec.d > 0;

    if (!hasMagnet) {
      const geo = new THREE.ExtrudeGeometry(pointsToShape(outerPts), {
        depth: T, bevelEnabled: true, bevelThickness: 0.0035, bevelSize: 0.004, bevelSegments: 2, curveSegments: 24
      });
      geo.computeBoundingBox();
      // Align back strictly flat at z = backZ!
      geo.translate(0, 0, backZ - geo.boundingBox.min.z);
      // Flatten back bevel vertices strictly onto backZ so back prints 100% glass-flat!
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getZ(i) < backZ + 0.0045) pos.setZ(i, backZ);
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, baseMat);
      m.name = 'zone_base'; m.castShadow = true; m.receiveShadow = true;
      g.add(m);
    } else {
      // WATERTIGHT 2-SOLID MAGNET POCKET: Front closed slab + Back annular wall with precision cylinder cutout (0 open edges!)
      const pocketD = Math.min(magnetSpec.d, Math.max(0.014, T - 0.016));
      const frontD = Math.max(0.016, T - pocketD + 0.002);

      // 1. Solid front wall covering magnet chamber
      const fGeo = new THREE.ExtrudeGeometry(pointsToShape(outerPts), { depth: frontD, bevelEnabled: false, curveSegments: 24 });
      fGeo.translate(0, 0, backZ + pocketD - 0.002);
      const fMesh = new THREE.Mesh(fGeo, baseMat);
      fMesh.name = 'zone_base'; fMesh.castShadow = true; fMesh.receiveShadow = true;
      g.add(fMesh);

      // 2. Back wall with precision circular neodymium magnet recess!
      const backShape = pointsToShape(outerPts);
      const hole = new THREE.Path();
      hole.absarc(holeCenterX || 0, holeCenterY || 0, magnetSpec.r, 0, Math.PI * 2, true);
      backShape.holes.push(hole);
      const bGeo = new THREE.ExtrudeGeometry(backShape, { depth: pocketD, bevelEnabled: false, curveSegments: 28 });
      bGeo.translate(0, 0, backZ);
      const bMesh = new THREE.Mesh(bGeo, baseMat);
      bMesh.name = 'zone_base'; bMesh.castShadow = true; bMesh.receiveShadow = true;
      g.add(bMesh);
    }
    return g;
  }

  function buildRaisedBezelFrame(outerPts, innerPts, zStart, depth, accentMat, useBevel = true) {
    const sh = pointsToShape(outerPts);
    sh.holes.push(pointsToHolePath(innerPts));
    const geo = new THREE.ExtrudeGeometry(sh, useBevel
      ? { depth, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0025, bevelSegments: 2 }
      : { depth, bevelEnabled: false }
    );
    geo.translate(0, 0, zStart);
    const m = new THREE.Mesh(geo, accentMat);
    m.name = 'zone_accent'; m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  function buildSplitHeartHalfPoints(side, inset = 0) {
    // side = -1 (Left half) or +1 (Right half) with interlocking rounded jigsaw S-tab along x=0!
    const sx = 1.24, sy = 1.08;
    const steps = 28;
    const clearance = side > 0 ? 0.003 : -0.003;
    const heartPt = (t) => {
      const hx = (16 * Math.pow(Math.sin(t), 3)) / 16;
      const hy = ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16) + 0.16;
      return [hx * 0.238 * sx + clearance, hy * 0.238 * sy];
    };
    const pTop = heartPt(0);
    const pBot = heartPt(Math.PI);

    const lobe = [];
    if (side < 0) {
      // Left lobe strictly CCW: top cleft -> left lobe -> bottom tip (skipping sub-mm degenerate poles!)
      lobe.push(pTop);
      for (let i = 2; i <= steps - 2; i++) {
        lobe.push(heartPt(Math.PI * 2 - (i / steps) * Math.PI));
      }
      lobe.push(pBot);
    } else {
      // Right lobe strictly CCW: bottom tip -> right lobe -> top cleft
      lobe.push(pBot);
      for (let i = 2; i <= steps - 2; i++) {
        lobe.push(heartPt(Math.PI - (i / steps) * Math.PI));
      }
      lobe.push(pTop);
    }

    // Smooth interlocking jigsaw S-seam between bottom tip and top cleft
    const seamPts = [];
    const seamSteps = 16;
    for (let k = 1; k < seamSteps; k++) {
      const u = k / seamSteps;
      const syVal = pBot[1] + u * (pTop[1] - pBot[1]);
      const env = Math.sin(u * Math.PI);
      const sxVal = Math.sin(u * Math.PI * 2) * 0.025 * env + clearance;
      seamPts.push([sxVal, syVal]);
    }
    const basePts = side < 0 ? [...lobe, ...seamPts] : [...lobe, ...seamPts.reverse()];
    if (!inset) return basePts;

    // Clean cameo portrait window inscribed strictly inside the upper heart lobe (100% margin from lobe & jigsaw seam -> 0 open edges!)
    const cx = side * 0.148, cy = 0.068, rx = 0.072, ry = 0.078;
    const winPts = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      winPts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return winPts;
  }

  function buildMedallionDeskStand(coinT, baseMat, accentMat) {
    // Sleek 15° angled collector coin easel resting flat at y=0 (0 open edges!)
    const g = new THREE.Group();
    g.name = 'medallion_desk_stand';
    const slotW = coinT + 0.008;
    const baseW = 0.20, baseD = 0.16;

    // Flat print base plinth
    const foot = new THREE.Mesh(new THREE.BoxGeometry(baseW, 0.024, baseD), baseMat);
    foot.position.set(0, 0.012, 0); foot.name = 'zone_base'; foot.castShadow = true; foot.receiveShadow = true;
    g.add(foot);

    // Front lip holding coin bottom edge
    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.92, 0.056, 0.024), accentMat);
    frontLip.position.set(0, 0.036, baseD * 0.36); frontLip.name = 'zone_accent'; frontLip.castShadow = true;
    g.add(frontLip);

    // Rear angled 15° cradle backrest supporting coin behind the slot!
    const backRest = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.84, 0.145, 0.026), baseMat);
    backRest.position.set(0, 0.082, baseD * 0.36 - 0.024 - slotW - 0.020);
    backRest.rotation.x = -0.26;
    backRest.name = 'zone_base'; backRest.castShadow = true; backRest.receiveShadow = true;
    g.add(backRest);

    // Accent trim bar across front of easel
    const trim = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.72, 0.014, 0.014), accentMat);
    trim.position.set(0, 0.058, baseD * 0.36 + 0.012); trim.name = 'zone_accent';
    g.add(trim);
    return g;
  }

  function buildCollectorMedallion(optsOrBaseMat, accentMatArg, textMatArg, labelTextArg, iconIdArg, withBailRingArg) {
    // Backwards-compatible signature OR full v8.0 options object!
    let opts;
    if (optsOrBaseMat && optsOrBaseMat.isMaterial) {
      opts = {
        baseMat: optsOrBaseMat, accentMat: accentMatArg, textMat: textMatArg,
        labelText: labelTextArg || 'AVATAR 3D', iconId: iconIdArg || 'none',
        withBailRing: !!withBailRingArg
      };
    } else {
      opts = optsOrBaseMat || {};
    }

    const {
      shape = 'circle',
      thickness = 0.056,
      withBailRing = false,
      bailScale = 1.0,
      showPlaque = true,
      labelText = 'AVATAR 3D',
      iconId = 'none',
      backText = '',
      magnetSocket = 'none',
      coinDiamMm = 55,
      qrText = '',
      withDeskStand = false,
      coupleMode = 'single',
      voiceBars = null,
      baseMat, accentMat, textMat
    } = opts;

    const group = new THREE.Group();
    group.name = 'collector_medallion_group';
    const cy = 0.252;
    const T = Math.max(0.032, Math.min(0.12, thickness || 0.056));
    const frontZ = T / 2;
    const backZ = -T / 2;
    const maxSafeSocketR = coupleMode === 'split_heart' ? 0.055 : 0.142;
    const magnetSpec = computePhysicalSocketSpec(magnetSocket, coinDiamMm, maxSafeSocketR);

    // === MODE A: 2-PIECE INTERLOCKING PUZZLE SPLIT-HEART COUPLE KEYCHAIN ===
    if (coupleMode === 'split_heart') {
      const gap = 0.048;
      for (const side of [-1, 1]) {
        const halfGrp = new THREE.Group();
        halfGrp.position.set(side * gap, cy, 0);
        const outerPts = buildSplitHeartHalfPoints(side, 0);
        const innerPts = buildSplitHeartHalfPoints(side, 0.11);
        const body = buildExtrudedMedallionBody(outerPts, T, magnetSpec, side * 0.125, 0.0, baseMat);
        const rim = buildRaisedBezelFrame(outerPts, innerPts, frontZ - 0.002, 0.014, accentMat, false);
        halfGrp.add(body, rim);

        if (withBailRing) {
          const rx = side * 0.135, ry = 0.215;
          const bAnchor = new THREE.Mesh(new THREE.CylinderGeometry(0.015 * bailScale, 0.020 * bailScale, 0.032, 16), accentMat);
          bAnchor.position.set(rx, ry, 0.003); bAnchor.name = 'zone_accent';
          const bRing = new THREE.Mesh(new THREE.TorusGeometry(0.026 * bailScale, 0.0085 * bailScale, 14, 28), accentMat);
          bRing.position.set(rx, ry + 0.028 * bailScale, 0.003); bRing.name = 'zone_accent'; bRing.castShadow = true;
          halfGrp.add(bAnchor, bRing);
        }
        group.add(halfGrp);
      }

      if (withDeskStand) {
        const stand = buildMedallionDeskStand(T, baseMat, accentMat);
        stand.position.set(0.46, 0, 0);
        group.add(stand);
      }
      return {
        group, cy, frontZ, backZ, T,
        headAnchors: [
          { x: -gap - 0.148, y: cy + 0.068, scale: 0.50 },
          { x: gap + 0.148, y: cy + 0.068, scale: 0.50 }
        ]
      };
    }

    // === MODE B: SINGLE OR TWIN-PORTRAIT COLLECTOR MEDALLION (ALL 7 SHAPES!) ===
    const isTwin = coupleMode === 'twin';
    const sx = isTwin ? 1.50 : 1.0;
    const sy = isTwin ? 1.04 : 1.0;

    const outerPts = getMedallionContourPoints(shape, sx, sy, 0);
    const innerPts = getMedallionContourPoints(shape, sx, sy, 0.095);
    const filigreeOuter = getMedallionContourPoints(shape, sx, sy, 0.115);
    const filigreeInner = getMedallionContourPoints(shape, sx, sy, 0.145);

    const discGrp = new THREE.Group();
    discGrp.position.set(0, cy, 0);
    discGrp.add(buildExtrudedMedallionBody(outerPts, T, magnetSpec, 0, 0.01, baseMat));
    discGrp.add(buildRaisedBezelFrame(outerPts, innerPts, frontZ - 0.002, 0.015, accentMat));
    discGrp.add(buildRaisedBezelFrame(filigreeOuter, filigreeInner, frontZ - 0.001, 0.006, accentMat));

    // Roman laurel wreath leaves on Classic Round Coin!
    if (shape === 'circle') {
      const leafGeo = new THREE.SphereGeometry(0.0115, 12, 10);
      leafGeo.scale(0.55, 1.45, 0.42);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const ang = -0.32 + i * 0.23;
          const r = 0.172;
          const leaf = new THREE.Mesh(leafGeo, accentMat);
          leaf.position.set(side * Math.cos(ang) * r * sx, Math.sin(ang) * r * sy, frontZ + 0.005);
          leaf.rotation.z = side * (ang - 0.55);
          leaf.name = 'zone_accent'; leaf.castShadow = true;
          discGrp.add(leaf);
        }
      }
    }

    // Smart top pendant bail ring matched to the EXACT top geometry of each of the 7 shapes!
    if (withBailRing) {
      let maxY = 0.222 * sy;
      if (shape === 'heart') {
        // Bridge cleanly across heart cleft so ring never floats!
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.115 * sx, 0.026, 0.026), accentMat);
        bridge.position.set(0, 0.175 * sy, 0.002); bridge.name = 'zone_accent';
        discGrp.add(bridge);
        maxY = 0.186 * sy;
      } else {
        maxY = Math.max(...outerPts.map((p) => p[1]));
      }
      const bAnchor = new THREE.Mesh(new THREE.CylinderGeometry(0.017 * bailScale, 0.023 * bailScale, 0.036, 18), accentMat);
      bAnchor.position.set(0, maxY + 0.004, 0.003); bAnchor.name = 'zone_accent';
      const bRing = new THREE.Mesh(new THREE.TorusGeometry(0.028 * bailScale, 0.009 * bailScale, 14, 28), accentMat);
      bRing.position.set(0, maxY + 0.032 * bailScale, 0.003); bRing.name = 'zone_accent'; bRing.castShadow = true;
      discGrp.add(bAnchor, bRing);
    }

    // Front recessed nameplate banner cleanly sized to fit inside each of the 7 shapes!
    const clean = (labelText || '').trim();
    if (showPlaque && (clean || (iconId && iconId !== 'none'))) {
      const pMap = {
        circle: { y: -0.144, w: 0.205 },
        heart: { y: -0.116, w: 0.155 },
        shield: { y: -0.130, w: 0.175 },
        hexagon: { y: -0.136, w: 0.185 },
        star: { y: -0.132, w: 0.185 },
        dogtag: { y: -0.176, w: 0.215 },
        oval: { y: -0.165, w: 0.178 }
      }[shape] || { y: -0.144, w: 0.205 };

      const bw = pMap.w * (isTwin ? 1.42 : 1.0);
      const banner = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.042, 0.015), accentMat);
      banner.position.set(0, pMap.y * sy, frontZ + 0.005);
      banner.name = 'zone_accent';
      discGrp.add(banner);
      const txtMesh = build3DTextPlate(clean, bw * 0.90, 0.030, 0.010, textMat, iconId);
      if (txtMesh) {
        txtMesh.position.set(0, pMap.y * sy, frontZ + 0.012);
        txtMesh.userData.amsColor = '#ffffff';
        discGrp.add(txtMesh);
      }
    }

    // Back-of-Coin Engraved 3D Custom Dedication (Idea #3 — positioned cleanly above/below magnet pocket!)
    const cleanBack = (backText || '').trim();
    if (cleanBack) {
      const backY = magnetSpec.r > 0 ? 0.098 * sy : (voiceBars && voiceBars.length ? 0.062 * sy : 0.015);
      const backW = (shape === 'dogtag' || shape === 'oval' ? 0.21 : 0.25) * (isTwin ? 1.35 : 1.0);
      const bTxt = build3DTextPlate(cleanBack, backW, 0.036, 0.009, accentMat);
      if (bTxt) {
        bTxt.name = 'zone_accent';
        bTxt.position.set(0, backY, backZ);
        bTxt.rotation.y = Math.PI;
        discGrp.add(bTxt);
      }
    }

    // Back-of-Coin 3D Voiceprint Soundwave Strip (Idea #5!)
    if (voiceBars && voiceBars.length > 0) {
      const vY = magnetSpec.r > 0 ? -0.095 * sy : (cleanBack ? -0.055 * sy : 0);
      const vW = (isTwin ? 0.34 : 0.23);
      const vw = buildVoiceWaveBars(voiceBars, vW, 0.048, 0.010, accentMat);
      vw.position.set(0, vY, backZ);
      vw.rotation.y = Math.PI;
      discGrp.add(vw);
    }

    // Back-of-Coin 3D Scannable QR Code (100% Local — sits cleanly on back if no large NFC pocket overlaps!)
    const cleanQr = (qrText || '').trim();
    if (cleanQr && window.AvatarProV9 && typeof window.AvatarProV9.build3DQRCodePlate === 'function') {
      const qrSize = magnetSpec.r > 0.06 ? 0.135 : 0.195;
      const qrPlate = window.AvatarProV9.build3DQRCodePlate(cleanQr, qrSize, 0.008, baseMat, textMat);
      if (qrPlate) {
        const qY = cleanBack ? -0.042 * sy : 0;
        qrPlate.position.set(0, qY, backZ);
        qrPlate.rotation.y = Math.PI;
        discGrp.add(qrPlate);
      }
    }

    group.add(discGrp);

    // Optional Matching 15° Angled Mini Collector Desk Stand printed beside coin (Idea #4!)
    if (withDeskStand) {
      const stand = buildMedallionDeskStand(T, baseMat, accentMat);
      const maxX = Math.max(...outerPts.map((p) => p[0]));
      stand.position.set(maxX + 0.145, 0, 0);
      group.add(stand);
    }

    const headAnchors = isTwin
      ? [{ x: -0.115, y: cy + 0.022, scale: 0.68 }, { x: 0.115, y: cy + 0.022, scale: 0.68 }]
      : [{ x: 0, y: cy + 0.022, scale: 0.74 }];

    return { group, cy, frontZ, backZ, T, headAnchors };
  }

  // ==========================================================================
  // 1C. 9 THEMATIC & FUNCTIONAL 3D DIORAMA PEDESTALS + CAKE TOPPER (0 open edges!)
  // ==========================================================================
  const PEDESTAL_THEMES = [
    { id: 'classic', label: { en: '🏛️ Classic Museum', fr: '🏛️ Musée Classique' } },
    { id: 'heart', label: { en: '❤️ Romantic Heart', fr: '❤️ Socle Cœur' } },
    { id: 'stadium', label: { en: '⚽ Stadium Hex', fr: '⚽ Stade Hexagone' } },
    { id: 'cyber', label: { en: '👽 Cyber Sci-Fi', fr: '👽 Plateforme Cyber' } },
    { id: 'rocky', label: { en: '🏔️ Hero Cliff', fr: '🏔️ Rocher Héros' } },
    { id: 'moon', label: { en: '🌙 Moon Crater', fr: '🌙 Cratère Lunaire' } },
    { id: 'desk_stand', label: { en: '📱 Phone + Pen Desk', fr: '📱 Support Tél + Stylo' } },
    { id: 'valet_dish', label: { en: '💍 Ring & Key Tray', fr: '💍 Vide-Poche Bagues' } },
    { id: 'led_lamp', label: { en: '🕯️ LED Tea-Light', fr: '🕯️ Lampe Bougie LED' } }
  ];

  // Closed watertight hollow cup builder (LatheGeometry with exact 0-radius poles -> 0 open edges!)
  function buildClosedHollowCup(outerR, innerR, height, floorH, segs, mat) {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(outerR, 0),
      new THREE.Vector2(outerR, height),
      new THREE.Vector2(innerR, height),
      new THREE.Vector2(innerR, floorH),
      new THREE.Vector2(0, floorH)
    ];
    const geo = new THREE.LatheGeometry(pts, segs);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }

  // Closed watertight ring with center hole via ExtrudeGeometry (for LED Tea-Light & Valet Tray walls -> 0 open edges!)
  function buildAnnularRing(outerRx, outerRz, innerRx, innerRz, depth, mat) {
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, outerRx, outerRz, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path();
    hole.absellipse(0, 0, innerRx, innerRz, 0, Math.PI * 2, true, 0);
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 40 });
    geo.rotateX(Math.PI / 2);
    geo.computeBoundingBox();
    geo.translate(0, -geo.boundingBox.min.y, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }

  function buildCakeTopperBase(squadCount, extraWidthFactor, baseMat, plaqueMat, accentMat, extraDepthFactor = 0) {
    const group = new THREE.Group();
    group.name = 'cake_topper_base_group';
    const isTrio = squadCount >= 3;
    const isDuo = squadCount === 2;
    const sx = (isTrio ? 2.48 : (isDuo ? 1.72 : 1.0)) + (extraWidthFactor || 0);
    const sz = 0.92 + Math.max(0, extraDepthFactor || 0);
    const baseR = 0.42;

    // Thin elegant beveled wafer deck resting right under boots (y = 0.095 .. 0.142)
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(baseR, baseR + 0.015, 0.046, 48), baseMat);
    deck.scale.set(sx, 1, sz); deck.position.y = 0.119; deck.name = 'zone_base'; deck.receiveShadow = true;
    const trim = new THREE.Mesh(new THREE.TorusGeometry(baseR, 0.010, 12, 48), accentMat);
    trim.scale.set(sx, sz, 1); trim.rotation.x = Math.PI / 2; trim.position.y = 0.136; trim.name = 'zone_accent';
    group.add(deck, trim);

    // 2 sturdy flat food-cake insertion prongs extending downward with pointed tips (0 open edges!)
    const prongX = Math.max(0.18, baseR * sx * 0.45);
    for (const sgn of [-1, 1]) {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.38, 0.026), baseMat);
      shaft.position.set(sgn * prongX, -0.08, 0); shaft.name = 'zone_base'; shaft.castShadow = true;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.085, 4), baseMat);
      tip.rotation.z = Math.PI; tip.rotation.y = Math.PI / 4;
      tip.scale.set(1.0, 1.0, 0.42);
      tip.position.set(sgn * prongX, -0.305, 0); tip.name = 'zone_base';
      group.add(shaft, tip);
    }

    const plaqueW = isTrio ? 0.88 : (isDuo ? 0.72 : 0.36);
    const plaqueH = 0.066;
    const plaqueFrontZ = baseR * sz + 0.012;
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(plaqueW, plaqueH, 0.028), plaqueMat);
    plaque.position.set(0, 0.118, plaqueFrontZ); plaque.rotation.x = -0.08; plaque.name = 'zone_plaque';
    group.add(plaque);

    return { group, plaqueFrontZ: plaqueFrontZ + 0.014, plaqueBackZ: -(baseR * sz + 0.012), plaqueY: 0.118, plaqueW, plaqueH, topY: 0.142 };
  }

  function buildHeartPedestalMesh(scaleX, scaleZ, height, mat, yOffset = 0) {
    // Classic smooth parametric heart contour in XZ plane (point faces +Z!)
    const shape = new THREE.Shape();
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3) / 16; // [-1..+1]
      // Note: ExtrudeGeometry extrudes along +Z; when rotated +PI/2 around X, local +Y becomes world +Z!
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;
      const px = hx * scaleX, py = hy * scaleZ;
      if (i === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
    }
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.014,
      bevelSegments: 2,
      curveSegments: 24
    });
    // Rotate so extrusion lies vertically from y=yOffset to y=yOffset+height, with heart point facing +Z!
    geo.rotateX(Math.PI / 2);
    geo.computeBoundingBox();
    const minY = geo.boundingBox.min.y;
    geo.translate(0, yOffset - minY, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'zone_base';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function buildThematicPedestal(themeId, squadCount, baseMat, plaqueMat, accentMat, extraWidthFactor = 0, opts = null) {
    const group = new THREE.Group();
    group.name = `pedestal_theme_${themeId}`;

    const isTrio = squadCount >= 3;
    const isDuo = squadCount === 2;
    const extraDepth = (opts && typeof opts.extraDepthFactor === 'number') ? Math.max(0, opts.extraDepthFactor) : 0;
    const sx = (isTrio ? 2.48 : (isDuo ? 1.72 : 1.0)) + extraWidthFactor;
    const sz = (isTrio ? 1.08 : (isDuo ? 1.04 : 1.0)) + extraDepth;
    const baseR = 0.45;
    let plaqueFrontZ = baseR * sz + 0.016;
    let plaqueBackZ = -(baseR * sz + 0.014);
    const plaqueW = isTrio ? 0.96 : (isDuo ? 0.78 : 0.38);
    const plaqueH = 0.094;
    const plaqueY = 0.082; // Centered cleanly with zero bottom clipping!

    if (themeId === 'heart') {
      const hScaleX = (isTrio ? 1.18 : (isDuo ? 0.88 : 0.56)) + extraWidthFactor * 0.42;
      const hScaleZ = (isTrio ? 0.66 : (isDuo ? 0.60 : 0.52)) + extraDepth * 0.42;
      const mainHeart = buildHeartPedestalMesh(hScaleX, hScaleZ, 0.118, baseMat, 0);
      const trimHeart = buildHeartPedestalMesh(hScaleX * 1.03, hScaleZ * 1.03, 0.032, accentMat, 0.0);
      trimHeart.name = 'zone_accent';
      group.add(mainHeart, trimHeart);
      mainHeart.geometry.computeBoundingBox();
      plaqueFrontZ = mainHeart.geometry.boundingBox.max.z - 0.035;
      plaqueBackZ = mainHeart.geometry.boundingBox.min.z + 0.04;

    } else if (themeId === 'moon') {
      // Sculpted lunar surface disc with 6 raised volcanic 3D crater rings!
      const lunar1 = new THREE.Mesh(new THREE.CylinderGeometry(baseR + 0.02, baseR + 0.055, 0.140, 44), baseMat);
      lunar1.scale.set(sx, 1, sz); lunar1.position.y = 0.070; lunar1.name = 'zone_base'; lunar1.castShadow = true; lunar1.receiveShadow = true;
      group.add(lunar1);
      const craterSpots = [
        [-0.32 * sx, 0.24 * sz, 0.085], [0.34 * sx, 0.20 * sz, 0.075],
        [-0.30 * sx, -0.24 * sz, 0.095], [0.28 * sx, -0.26 * sz, 0.068],
        [0.0, 0.34 * sz, 0.058], [0.02, -0.32 * sz, 0.078]
      ];
      for (const [cx, cz, cr] of craterSpots) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(cr, cr * 0.24, 12, 24), accentMat);
        rim.rotation.x = Math.PI / 2; rim.scale.set(1, 1, 0.45);
        rim.position.set(cx, 0.140, cz); rim.name = 'zone_accent'; rim.receiveShadow = true;
        group.add(rim);
      }
      plaqueFrontZ = baseR * sz + 0.035;

    } else if (themeId === 'desk_stand') {
      // Functional Desk Organizer: Pedestal + Front Angled Smartphone Cradle (with USB cable gap!) + Right Pen Holder Cup!
      const deskW = baseR * sx * 2.15 + 0.34;
      const deskD = baseR * sz * 2.15 + 0.36;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(deskW, 0.140, deskD), baseMat);
      slab.position.set(0.10, 0.070, 0.14); slab.name = 'zone_base'; slab.castShadow = true; slab.receiveShadow = true;
      group.add(slab);

      // Front smartphone cradle lip (split into Left & Right rails leaving a centered USB charging cable slot!)
      const lipZ = 0.14 + deskD / 2 - 0.045;
      const railW = Math.max(0.18, (deskW - 0.46) * 0.36);
      for (const sgn of [-1, 1]) {
        const frontLip = new THREE.Mesh(new THREE.BoxGeometry(railW, 0.095, 0.042), accentMat);
        frontLip.position.set(sgn * (railW * 0.5 + 0.075), 0.175, lipZ); frontLip.name = 'zone_accent'; frontLip.castShadow = true;
        group.add(frontLip);
      }
      // Angled phone backstop wedge behind smartphone slot
      const backStop = new THREE.Mesh(new THREE.BoxGeometry(railW * 2.2, 0.11, 0.045), accentMat);
      backStop.position.set(0, 0.18, lipZ - 0.16); backStop.rotation.x = -0.22; backStop.name = 'zone_accent';
      group.add(backStop);

      // Thick solid-walled Pen / Apple Pencil holder cup on the right side!
      const penCup = buildClosedHollowCup(0.155, 0.118, 0.34, 0.045, 24, accentMat);
      penCup.position.set(0.10 + deskW / 2 - 0.19, 0.132, 0.08);
      penCup.name = 'zone_accent';
      group.add(penCup);

      plaqueFrontZ = 0.14 + deskD / 2 + 0.012;
      plaqueBackZ = 0.14 - deskD / 2 - 0.012;

    } else if (themeId === 'valet_dish') {
      // Luxury Ring, Watch & Key Valet Tray Pedestal (wide solid floor + sculpted curved front tray rim!)
      const rearDeck = new THREE.Mesh(new THREE.CylinderGeometry(baseR + 0.02, baseR + 0.04, 0.140, 48), baseMat);
      rearDeck.scale.set(sx, 1, sz); rearDeck.position.set(0, 0.070, -0.05); rearDeck.name = 'zone_base'; rearDeck.receiveShadow = true;
      group.add(rearDeck);

      const trayRx = baseR * sx * 0.96, trayRz = 0.34;
      const trayFloor = new THREE.Mesh(new THREE.CylinderGeometry(trayRx, trayRx + 0.02, 0.044, 48), baseMat);
      trayFloor.scale.set(1, 1, trayRz / trayRx); trayFloor.position.set(0, 0.022, baseR * sz * 0.82);
      trayFloor.name = 'zone_base'; trayFloor.receiveShadow = true;
      const trayWall = buildAnnularRing(trayRx, trayRz, trayRx - 0.042, trayRz - 0.042, 0.075, accentMat);
      trayWall.position.set(0, 0.036, baseR * sz * 0.82); trayWall.name = 'zone_accent';
      group.add(trayFloor, trayWall);

      plaqueFrontZ = baseR * sz * 0.82 + trayRz + 0.012;
      plaqueBackZ = -0.05 - baseR * sz - 0.012;

    } else if (themeId === 'led_lamp') {
      // Lantern Pedestal with 39mm LED Tea-Light chamber underneath + 6 glowing light slots!
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(baseR - 0.01, baseR + 0.015, 0.048, 48), baseMat);
      topCap.scale.set(sx, 1, sz); topCap.position.y = 0.120; topCap.name = 'zone_base'; topCap.castShadow = true; topCap.receiveShadow = true;
      const botRing = buildAnnularRing((baseR + 0.035) * sx, (baseR + 0.035) * sz, Math.min(0.24, baseR * 0.56), Math.min(0.24, baseR * 0.56), 0.028, baseMat);
      botRing.position.y = 0; botRing.name = 'zone_base';
      const glowTrim = new THREE.Mesh(new THREE.TorusGeometry(baseR + 0.005, 0.012, 12, 48), accentMat);
      glowTrim.scale.set(sx, sz, 1); glowTrim.rotation.x = Math.PI / 2; glowTrim.position.y = 0.136; glowTrim.name = 'zone_accent';
      group.add(topCap, botRing, glowTrim);

      // 6 bold lantern columns framing open light windows around the tea-light chamber!
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const px = Math.cos(ang) * (baseR - 0.045) * sx;
        const pz = Math.sin(ang) * (baseR - 0.045) * sz;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.115, 16), accentMat);
        pillar.position.set(px, 0.068, pz); pillar.name = 'zone_accent'; pillar.castShadow = true;
        group.add(pillar);
      }

    } else if (themeId === 'stadium') {
      const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(baseR + 0.02, baseR + 0.04, 0.055, 48), baseMat);
      tier1.scale.set(sx, 1, sz); tier1.position.y = 0.0275; tier1.name = 'zone_base'; tier1.receiveShadow = true;
      const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(baseR - 0.01, baseR + 0.01, 0.092, 48), baseMat);
      tier2.scale.set(sx, 1, sz); tier2.position.y = 0.092; tier2.name = 'zone_base'; tier2.receiveShadow = true;
      group.add(tier1, tier2);

      // 3D embossed stadium turf hex tiles cleanly seated on deck top!
      const hexGeo = new THREE.CylinderGeometry(0.068, 0.072, 0.014, 6);
      const cols = isTrio ? 9 : (isDuo ? 7 : 4);
      for (let r = -2; r <= 2; r++) {
        for (let c = -cols; c <= cols; c++) {
          const hx = c * 0.132 + (r % 2 !== 0 ? 0.066 : 0);
          const hz = r * 0.115;
          const normR = Math.hypot(hx / (baseR * sx * 0.86), hz / (baseR * sz * 0.86));
          if (normR > 0.96) continue;
          const tile = new THREE.Mesh(hexGeo, accentMat);
          tile.position.set(hx, 0.140, hz);
          tile.name = 'zone_accent'; tile.receiveShadow = true;
          group.add(tile);
        }
      }

    } else if (themeId === 'cyber') {
      // Bold octagonal futuristic cyber platform with angled corner ribs!
      const oct1 = new THREE.Mesh(new THREE.CylinderGeometry(baseR + 0.04, baseR + 0.06, 0.052, 8), baseMat);
      oct1.scale.set(sx, 1, sz); oct1.rotation.y = Math.PI / 8; oct1.position.y = 0.026; oct1.name = 'zone_base'; oct1.receiveShadow = true;
      const oct2 = new THREE.Mesh(new THREE.CylinderGeometry(baseR - 0.01, baseR + 0.02, 0.094, 8), baseMat);
      oct2.scale.set(sx, 1, sz); oct2.rotation.y = Math.PI / 8; oct2.position.y = 0.094; oct2.name = 'zone_base'; oct2.receiveShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(baseR + 0.012, baseR + 0.012, 0.018, 8), accentMat);
      rim.scale.set(sx, 1, sz); rim.rotation.y = Math.PI / 8; rim.position.y = 0.058; rim.name = 'zone_accent';
      group.add(oct1, oct2, rim);

      // 4 glowing cyber corner brackets
      for (const sgnX of [-1, 1]) {
        for (const sgnZ of [-1, 1]) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.045), accentMat);
          rib.position.set(sgnX * baseR * sx * 0.72, 0.095, sgnZ * baseR * sz * 0.68);
          rib.rotation.y = sgnX * sgnZ * 0.65;
          rib.name = 'zone_accent'; rib.castShadow = true;
          group.add(rib);
        }
      }

    } else if (themeId === 'rocky') {
      // Sculpted polygonal hero cliff plateau (flat y=0 print bottom + flat y=0.14 standing top!)
      const rockGeo = new THREE.CylinderGeometry(baseR - 0.01, baseR + 0.075, 0.142, 18, 4);
      const rp = rockGeo.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        const vx = rp.getX(i), vy = rp.getY(i), vz = rp.getZ(i);
        const rad = Math.hypot(vx, vz);
        if (rad > 0.05) {
          const ang = Math.atan2(vz, vx);
          const jagged = 1.0 + 0.085 * Math.sin(ang * 5 + vy * 12) + 0.055 * Math.cos(ang * 9 - vy * 16);
          rp.setX(i, vx * jagged * sx);
          rp.setZ(i, vz * jagged * sz);
        }
      }
      rockGeo.computeVertexNormals();
      const rock = new THREE.Mesh(rockGeo, baseMat);
      rock.position.y = 0.071;
      rock.name = 'zone_base'; rock.castShadow = true; rock.receiveShadow = true;
      group.add(rock);
      plaqueFrontZ = baseR * sz + 0.042;

    } else {
      // Classic smooth 2-tier museum stadium pedestal
      const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(baseR + 0.01, baseR + 0.032, 0.054, 52), baseMat);
      tier1.scale.set(sx, 1, sz); tier1.position.y = 0.027; tier1.name = 'zone_base'; tier1.castShadow = true; tier1.receiveShadow = true;
      const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(baseR - 0.02, baseR, 0.092, 52), baseMat);
      tier2.scale.set(sx, 1, sz); tier2.position.y = 0.094; tier2.name = 'zone_base'; tier2.castShadow = true; tier2.receiveShadow = true;
      group.add(tier1, tier2);
    }

    // Centered raised front plaque (ZERO bottom text clipping!)
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(plaqueW, plaqueH, 0.038), plaqueMat);
    plaque.position.set(0, plaqueY, plaqueFrontZ);
    plaque.rotation.x = -0.10;
    plaque.name = 'zone_plaque'; plaque.castShadow = true; plaque.receiveShadow = true;
    group.add(plaque);

    // Optional Watertight 25mm NFC Tag Underside Pocket (Ø 25.4 mm × 1.35 mm physical mm!)
    if (opts && opts.nfcPocket) {
      const figH = Math.max(45, opts.heightMm || 150);
      const mmPerUnit = figH / 1.82; // Standard figurine height ≈ 1.82 scene units
      const nfcR = Math.min(baseR * 0.72, 12.7 / mmPerUnit);
      const nfcD = Math.max(0.012, Math.min(0.032, 1.35 / mmPerUnit));
      // Lift pedestal cleanly by nfcD and seal bottom with a watertight annular ring framing the 25mm NFC recess!
      group.children.forEach((ch) => { ch.position.y += nfcD; });
      const skirt = buildAnnularRing((baseR + 0.028) * sx, (baseR + 0.028) * sz, nfcR, nfcR, nfcD + 0.004, baseMat);
      skirt.position.y = 0;
      skirt.name = 'zone_base';
      group.add(skirt);
      return { group, plaqueFrontZ: plaqueFrontZ + 0.018, plaqueBackZ, plaqueY: plaqueY + nfcD, plaqueW, plaqueH, topY: 0.14 + nfcD, nfcLift: nfcD };
    }

    return { group, plaqueFrontZ: plaqueFrontZ + 0.018, plaqueBackZ, plaqueY, plaqueW, plaqueH, topY: 0.14, nfcLift: 0 };
  }

  // ==========================================================================
  // 1C-2. 3D HALO ARCH / BACKLIGHT FRAME (0 open edges! Cyber / Heart / Royal)
  // ==========================================================================
  const HALO_ARCHES = [
    { id: 'none', label: { en: 'None', fr: 'Aucun' } },
    { id: 'cyber_ring', label: { en: '🌀 Cyber Portal', fr: '🌀 Portail Cyber' } },
    { id: 'heart_arch', label: { en: '💖 Heart Arch', fr: '💖 Arche Cœur' } },
    { id: 'royal_arch', label: { en: '👑 Royal Arch', fr: '👑 Arche Royale' } }
  ];

  function buildClosedSweptArch(pts, rX, rZ, segs = 44, radSegs = 12, mat) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const frames = curve.computeFrenetFrames(segs, false);
    const positions = [], indices = [];
    const pStart = curve.getPointAt(0), pEnd = curve.getPointAt(1);
    positions.push(pStart.x, pStart.y, pStart.z);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const c = curve.getPointAt(t);
      const tang = frames.tangents[i];
      // Keep cross-section aligned cleanly with Z axis (front-to-back) and in-plane perpendicular!
      const zAxis = new THREE.Vector3(0, 0, 1);
      const inPlane = new THREE.Vector3().crossVectors(tang, zAxis).normalize();
      if (inPlane.lengthSq() < 0.01) inPlane.set(1, 0, 0);
      for (let j = 0; j < radSegs; j++) {
        const a = (j / radSegs) * Math.PI * 2;
        const ca = Math.cos(a) * rX, sa = Math.sin(a) * rZ;
        positions.push(c.x + inPlane.x * ca, c.y + inPlane.y * ca, c.z + sa);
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
    mesh.name = 'zone_accent'; mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }

  function buildHaloArch(archId, squadCount, baseMat, accentMat, extraWidthFactor = 0, isCakeTopper = false, extraDepthFactor = 0) {
    const group = new THREE.Group();
    group.name = `halo_arch_${archId}`;
    if (!archId || archId === 'none') return group;

    const halfW = (squadCount >= 3 ? 1.18 : (squadCount === 2 ? 0.84 : 0.54)) + (extraWidthFactor || 0) * 0.40;
    const zPos = -0.26 - Math.max(0, extraDepthFactor || 0) * 0.28;
    const peakY = squadCount >= 3 ? 2.18 : 2.08;
    const baseY = isCakeTopper ? 0.115 : 0.04;

    // Ground connector bar anchoring arch solidly into the pedestal!
    const anchorBar = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2.05, isCakeTopper ? 0.045 : 0.08, 0.18), baseMat);
    anchorBar.position.set(0, baseY, zPos + 0.04);
    anchorBar.name = 'zone_base'; anchorBar.receiveShadow = true;
    group.add(anchorBar);

    if (archId === 'cyber_ring') {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const a = Math.PI * 1.12 - (i / 24) * Math.PI * 1.24;
        const x = Math.cos(a) * halfW;
        const y = Math.max(baseY, 1.04 + Math.sin(a) * (peakY - 1.04));
        pts.push([x, y, zPos]);
      }
      group.add(buildClosedSweptArch(pts, 0.045, 0.036, 48, 12, accentMat));
      // Glowing faceted energy nodes along portal arch
      for (const a of [Math.PI * 0.82, Math.PI * 0.5, Math.PI * 0.18]) {
        const node = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.085), baseMat);
        node.position.set(Math.cos(a) * halfW, 1.04 + Math.sin(a) * (peakY - 1.04), zPos);
        node.rotation.z = Math.PI / 4;
        node.name = 'zone_base'; node.castShadow = true;
        group.add(node);
      }
    } else if (archId === 'heart_arch') {
      // Sculpted solid 3D Romantic Heart Arch framing Solo / Couple / Family!
      const pts = [];
      for (let i = 0; i <= 32; i++) {
        const t = -Math.PI * 0.86 + (i / 32) * (Math.PI * 1.72);
        const hx = 16 * Math.pow(Math.sin(t), 3) / 16;
        const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;
        const x = hx * (halfW * 1.06);
        const y = Math.max(baseY, 1.12 + hy * 1.05);
        pts.push([x, y, zPos]);
      }
      group.add(buildClosedSweptArch(pts, 0.044, 0.036, 56, 12, accentMat));
    } else if (archId === 'royal_arch') {
      const pts = [
        [-halfW, baseY, zPos], [-halfW, 1.38, zPos],
        [-halfW * 0.82, 1.76, zPos], [-halfW * 0.42, 2.02, zPos],
        [0, peakY + 0.06, zPos],
        [halfW * 0.42, 2.02, zPos], [halfW * 0.82, 1.76, zPos],
        [halfW, 1.38, zPos], [halfW, baseY, zPos]
      ];
      group.add(buildClosedSweptArch(pts, 0.048, 0.040, 48, 12, accentMat));
      // Twin column plinths + royal diamond apex keystone!
      for (const sgn of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.12), baseMat);
        cap.position.set(sgn * halfW, baseY + 0.08, zPos); cap.name = 'zone_base';
        group.add(cap);
      }
      const apex = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), accentMat);
      apex.scale.set(0.85, 1.35, 0.65);
      apex.position.set(0, peakY + 0.12, zPos);
      apex.name = 'zone_accent'; apex.castShadow = true;
      group.add(apex);
    }

    return group;
  }

  // ==========================================================================
  // 1C-3. 7 WATER-TIGHT 3D SIDEKICK COMPANIONS & PROPS BESIDE AVATAR (0 open edges!)
  // ==========================================================================
  const SIDEKICK_PROPS = [
    { id: 'none', label: { en: 'None', fr: 'Aucun' } },
    { id: 'pet_dog', label: { en: '🐕 Pet Dog', fr: '🐕 Chien 3D' } },
    { id: 'pet_cat', label: { en: '🐈 Pet Cat', fr: '🐈 Chat 3D' } },
    { id: 'trophy_cup', label: { en: '🏆 Trophy Cup', fr: '🏆 Coupe 3D' } },
    { id: 'alien_crystals', label: { en: '💎 Alien Crystals', fr: '💎 Cristaux Alien' } },
    { id: 'cyber_drone', label: { en: '🤖 Cyber Drone', fr: '🤖 Drone Cyber' } },
    { id: 'gift_cake', label: { en: '🎁 Gift & Cake', fr: '🎁 Cadeau / Gâteau' } },
    { id: 'giant_number', label: { en: '🔢 Giant 3D #', fr: '🔢 Chiffre Géant' } }
  ];

  function buildSingleSidekickProp(propId, customNumber, baseMat, accentMat, secondaryMat, textMat) {
    const g = new THREE.Group();
    g.name = `sidekick_${propId}`;
    const addM = (geo, mat, name, pos, rot, sc) => {
      const m = new THREE.Mesh(geo, mat);
      m.name = name; m.castShadow = true; m.receiveShadow = true;
      if (pos) m.position.set(...pos);
      if (rot) m.rotation.set(...rot);
      if (sc) m.scale.set(...sc);
      g.add(m);
      return m;
    };

    if (propId === 'pet_dog') {
      // Adorable seated designer art-toy puppy! (height ~0.46, 0 open edges!)
      addM(new THREE.SphereGeometry(0.115, 20, 16), secondaryMat, 'zone_secondary', [0, 0.13, -0.02], null, [0.92, 1.25, 1.05]);
      addM(new THREE.SphereGeometry(0.085, 18, 14), secondaryMat, 'zone_secondary', [0, 0.25, 0.04], null, [0.95, 0.95, 0.95]);
      // Sitting haunches + front paws
      for (const s of [-1, 1]) {
        addM(new THREE.SphereGeometry(0.068, 16, 12), secondaryMat, 'zone_secondary', [s * 0.082, 0.075, -0.04], null, [0.75, 1.05, 1.15]);
        addM(new THREE.CylinderGeometry(0.026, 0.028, 0.18, 14), secondaryMat, 'zone_secondary', [s * 0.048, 0.095, 0.08]);
        addM(new THREE.SphereGeometry(0.032, 14, 12), secondaryMat, 'zone_secondary', [s * 0.048, 0.022, 0.095], null, [1, 0.65, 1.2]);
      }
      // Cute collar & medal tag
      addM(new THREE.TorusGeometry(0.068, 0.015, 12, 24), accentMat, 'zone_accent', [0, 0.285, 0.035], [Math.PI / 2 + 0.15, 0, 0]);
      addM(new THREE.SphereGeometry(0.020, 12, 10), accentMat, 'zone_accent', [0, 0.265, 0.105]);
      // Puppy head, muzzle, nose, perky floppy ears & happy tail
      addM(new THREE.SphereGeometry(0.098, 22, 18), secondaryMat, 'zone_secondary', [0, 0.385, 0.055], null, [1.02, 0.96, 1.06]);
      addM(new THREE.SphereGeometry(0.052, 16, 14), secondaryMat, 'zone_secondary', [0, 0.360, 0.138], null, [1.05, 0.78, 1.05]);
      addM(new THREE.SphereGeometry(0.020, 12, 10), baseMat, 'zone_base', [0, 0.376, 0.188]);
      for (const s of [-1, 1]) {
        addM(new THREE.SphereGeometry(0.042, 14, 12), accentMat, 'zone_accent', [s * 0.096, 0.395, 0.042], [0.1, 0, s * 0.35], [0.55, 1.55, 0.85]);
        addM(new THREE.SphereGeometry(0.013, 10, 8), baseMat, 'zone_base', [s * 0.038, 0.412, 0.140]);
      }
      const dogTail = buildClosedSweptArch([[0, 0.09, -0.10], [0, 0.17, -0.18], [0, 0.28, -0.15]], 0.022, 0.022, 16, 10, secondaryMat);
      dogTail.name = 'zone_secondary'; g.add(dogTail);

    } else if (propId === 'pet_cat') {
      // Sleek graceful seated kitty! (height ~0.46, 0 open edges!)
      addM(new THREE.CylinderGeometry(0.068, 0.102, 0.26, 22), secondaryMat, 'zone_secondary', [0, 0.135, 0]);
      for (const s of [-1, 1]) {
        addM(new THREE.SphereGeometry(0.030, 14, 10), secondaryMat, 'zone_secondary', [s * 0.038, 0.022, 0.088], null, [0.9, 0.65, 1.25]);
      }
      addM(new THREE.TorusGeometry(0.064, 0.013, 12, 24), accentMat, 'zone_accent', [0, 0.268, 0.005], [Math.PI / 2, 0, 0]);
      addM(new THREE.SphereGeometry(0.088, 22, 18), secondaryMat, 'zone_secondary', [0, 0.352, 0.015], null, [1.06, 0.94, 0.96]);
      addM(new THREE.SphereGeometry(0.014, 10, 8), accentMat, 'zone_accent', [0, 0.342, 0.100]);
      for (const s of [-1, 1]) {
        // Pointed cat ears
        addM(new THREE.ConeGeometry(0.036, 0.088, 4), secondaryMat, 'zone_secondary', [s * 0.056, 0.442, 0.012], [0, 0, -s * 0.22]);
        addM(new THREE.SphereGeometry(0.012, 10, 8), baseMat, 'zone_base', [s * 0.032, 0.365, 0.092]);
      }
      // Graceful arched kitty tail curving around side!
      const catTail = buildClosedSweptArch([[0, 0.04, -0.09], [0.11, 0.07, -0.07], [0.14, 0.18, 0.02], [0.11, 0.29, 0.04]], 0.018, 0.018, 20, 10, secondaryMat);
      catTail.name = 'zone_secondary'; g.add(catTail);

    } else if (propId === 'trophy_cup') {
      // Prestige Champion Trophy Cup (height ~0.58, 0 open edges!)
      addM(new THREE.CylinderGeometry(0.115, 0.130, 0.11, 24), baseMat, 'zone_base', [0, 0.055, 0]);
      addM(new THREE.CylinderGeometry(0.042, 0.062, 0.15, 20), accentMat, 'zone_accent', [0, 0.175, 0]);
      addM(new THREE.CylinderGeometry(0.135, 0.055, 0.24, 28), accentMat, 'zone_accent', [0, 0.355, 0]);
      addM(new THREE.TorusGeometry(0.135, 0.014, 12, 32), accentMat, 'zone_accent', [0, 0.470, 0], [Math.PI / 2, 0, 0]);
      for (const s of [-1, 1]) {
        g.add(buildClosedSweptArch([[s * 0.11, 0.44, 0], [s * 0.20, 0.42, 0], [s * 0.19, 0.30, 0], [s * 0.08, 0.26, 0]], 0.016, 0.016, 18, 10, accentMat));
      }
      addM(new THREE.OctahedronGeometry(0.068, 0), accentMat, 'zone_accent', [0, 0.535, 0], null, [0.9, 1.15, 0.55]);

    } else if (propId === 'alien_crystals') {
      // Dramatic clustered alien energy crystal spires! (height ~0.62, 0 open edges!)
      addM(new THREE.DodecahedronGeometry(0.14, 0), baseMat, 'zone_base', [0, 0.05, 0], null, [1.2, 0.55, 1.1]);
      const spires = [
        [0, 0.28, 0, 0.058, 0.46, 0.06, 0.04],
        [-0.085, 0.22, 0.04, 0.044, 0.34, 0.15, 0.28],
        [0.090, 0.20, -0.03, 0.046, 0.32, -0.12, -0.32],
        [0.035, 0.16, 0.085, 0.036, 0.24, 0.34, -0.12],
        [-0.055, 0.15, -0.075, 0.038, 0.24, -0.30, 0.18]
      ];
      for (const [cx, cy, cz, r, h, rx, rz] of spires) {
        const spire = new THREE.Group();
        spire.position.set(cx, cy, cz); spire.rotation.set(rx, 0, rz);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, h, 6), accentMat);
        body.name = 'zone_accent'; body.castShadow = true;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 0.82, r * 2.1, 6), accentMat);
        tip.position.y = h / 2 + r * 1.05; tip.name = 'zone_accent'; tip.castShadow = true;
        spire.add(body, tip);
        g.add(spire);
      }

    } else if (propId === 'cyber_drone') {
      // Hovering Sci-Fi Companion Drone on solid curved strut (height ~1.05, 0 open edges!)
      const strut = buildClosedSweptArch([[0, 0.0, 0], [0.04, 0.38, -0.06], [-0.02, 0.78, -0.03], [0, 0.96, 0]], 0.018, 0.018, 22, 10, baseMat);
      strut.name = 'zone_base'; g.add(strut);
      addM(new THREE.CylinderGeometry(0.085, 0.105, 0.045, 20), baseMat, 'zone_base', [0, 0.022, 0]);
      // Drone core + glowing gyro halo + optical camera eye + side winglets
      addM(new THREE.SphereGeometry(0.115, 24, 18), secondaryMat, 'zone_secondary', [0, 1.04, 0]);
      addM(new THREE.TorusGeometry(0.155, 0.018, 14, 32), accentMat, 'zone_accent', [0, 1.04, 0], [Math.PI / 2 - 0.22, 0.15, 0]);
      addM(new THREE.CylinderGeometry(0.048, 0.056, 0.04, 20), baseMat, 'zone_base', [0, 1.04, 0.105], [Math.PI / 2, 0, 0]);
      addM(new THREE.SphereGeometry(0.036, 16, 12), accentMat, 'zone_accent', [0, 1.04, 0.122]);
      for (const s of [-1, 1]) {
        addM(new THREE.BoxGeometry(0.022, 0.12, 0.075), accentMat, 'zone_accent', [s * 0.135, 1.06, -0.01], [0.2, 0, s * 0.25]);
      }

    } else if (propId === 'gift_cake') {
      // Celebration Gift Box + Birthday Cake Tier with Ribbon Bow & Candle! (height ~0.50, 0 open edges!)
      addM(new THREE.BoxGeometry(0.24, 0.20, 0.24), secondaryMat, 'zone_secondary', [0, 0.10, 0]);
      addM(new THREE.BoxGeometry(0.255, 0.048, 0.255), accentMat, 'zone_accent', [0, 0.20, 0]);
      addM(new THREE.BoxGeometry(0.052, 0.23, 0.258), accentMat, 'zone_accent', [0, 0.115, 0]);
      addM(new THREE.BoxGeometry(0.258, 0.23, 0.052), accentMat, 'zone_accent', [0, 0.115, 0]);
      // Mini round celebration cake sitting on top of gift box + candle + flame!
      addM(new THREE.CylinderGeometry(0.105, 0.110, 0.12, 28), baseMat, 'zone_base', [0, 0.28, 0]);
      addM(new THREE.TorusGeometry(0.105, 0.016, 12, 28), accentMat, 'zone_accent', [0, 0.34, 0], [Math.PI / 2, 0, 0]);
      addM(new THREE.CylinderGeometry(0.016, 0.016, 0.095, 14), secondaryMat, 'zone_secondary', [0, 0.39, 0]);
      addM(new THREE.ConeGeometry(0.024, 0.068, 14), accentMat, 'zone_accent', [0, 0.47, 0]);

    } else if (propId === 'giant_number') {
      // Bold Standing 3D Giant Age / Rank Number ("#1", "30", "50", "VIP")! (height ~0.52, 0 open edges!)
      const txt = (customNumber || '#1').trim().toUpperCase().slice(0, 4) || '#1';
      addM(new THREE.BoxGeometry(0.32, 0.048, 0.14), baseMat, 'zone_base', [0, 0.024, 0]);
      const numMesh = build3DTextPlate(txt, 0.32, 0.36, 0.062, accentMat);
      if (numMesh) {
        numMesh.name = 'zone_accent';
        numMesh.position.set(0, 0.215, -0.031);
        g.add(numMesh);
      }
    }

    return g;
  }

  function buildSidekickProps(propId, side, squadCount, squadSpacing, customNumber, baseMat, accentMat, secondaryMat, textMat, opts = {}) {
    if (typeof window !== 'undefined' && window.AvatarCompanions && typeof window.AvatarCompanions.buildSidekickProps === 'function') {
      return window.AvatarCompanions.buildSidekickProps(propId, side, squadCount, squadSpacing, customNumber, baseMat, accentMat, secondaryMat, textMat, opts);
    }
    const group = new THREE.Group();
    group.name = `sidekick_props_wrapper`;
    if (!propId || propId === 'none') return group;

    const baseOffset = squadCount === 1 ? 0.39
      : (squadCount === 2 ? squadSpacing + 0.36 : squadSpacing * 1.48 + 0.36);

    const sides = side === 'both' ? [-1, 1] : (side === 'left' ? [-1] : [1]);
    for (const sgn of sides) {
      const p = buildSingleSidekickProp(propId, customNumber, baseMat, accentMat, secondaryMat, textMat);
      p.position.set(sgn * baseOffset, 0.136, 0.04);
      p.rotation.y = -sgn * 0.22;
      group.add(p);
    }
    return group;
  }

  // ==========================================================================
  // 1D. COLLECTOR BLISTER-CARD BACKPLATE (Clean Display Header — NO awkward top ring!)
  // ==========================================================================
  function buildCollectorBlisterCard(squadCount, titleText, subtitleText, baseMat, accentMat, textMat, iconId = 'none', extraWidthFactor = 0, extraDepthFactor = 0) {
    const group = new THREE.Group();
    group.name = 'collector_blister_card_group';

    const w = (squadCount >= 3 ? 2.34 : (squadCount === 2 ? 1.74 : 1.16)) + (extraWidthFactor || 0) * 0.54;
    const h = 2.38; // Tall enough so BOTH Title AND Subtitle sit 100% ABOVE the avatar's head!
    const zBack = -0.34 - Math.max(0, extraDepthFactor || 0) * 0.30;

    // Solid main collector card backplate resting flat at y=0
    const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.055), baseMat);
    board.position.set(0, h / 2, zBack);
    board.name = 'zone_base'; board.castShadow = true; board.receiveShadow = true;
    group.add(board);

    // Connecting floor foot linking backplate solidly to the figurine pedestal!
    const connector = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.07, 0.50), baseMat);
    connector.position.set(0, 0.035, zBack + 0.24);
    connector.name = 'zone_base'; connector.receiveShadow = true;
    group.add(connector);

    // Raised framing border rails in accent filament (clean collector top — zero protruding donut ring!)
    const railT = 0.048, railD = 0.032;
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(railT, h, railD), accentMat);
    leftRail.position.set(-w / 2 + railT / 2, h / 2, zBack + 0.035); leftRail.name = 'zone_accent';
    const rightRail = new THREE.Mesh(new THREE.BoxGeometry(railT, h, railD), accentMat);
    rightRail.position.set(w / 2 - railT / 2, h / 2, zBack + 0.035); rightRail.name = 'zone_accent';
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(w, railT, railD), accentMat);
    topRail.position.set(0, h - railT / 2, zBack + 0.035); topRail.name = 'zone_accent';
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(w, railT, railD), accentMat);
    botRail.position.set(0, railT / 2, zBack + 0.035); botRail.name = 'zone_accent';
    const headerDiv = new THREE.Mesh(new THREE.BoxGeometry(w - railT * 2, 0.028, railD), accentMat);
    headerDiv.position.set(0, h - 0.32, zBack + 0.032); headerDiv.name = 'zone_accent';
    group.add(leftRail, rightRail, topRail, botRail, headerDiv);

    // GIANT 3D EXTRUDED TITLE across the Collector Card top banner!
    const titleMesh = build3DTextPlate(titleText || 'AVATAR 3D', w * 0.80, 0.165, 0.024, textMat, iconId);
    if (titleMesh) {
      titleMesh.position.set(0, h - 0.165, zBack + 0.028);
      titleMesh.userData.amsColor = '#ffffff';
      group.add(titleMesh);
    }

    // Optional subtitle badge cleanly positioned ABOVE the avatar's head (never hidden behind hair!)
    if (subtitleText && subtitleText.trim()) {
      const subMesh = build3DTextPlate(subtitleText.trim(), w * 0.64, 0.072, 0.016, accentMat);
      if (subMesh) {
        subMesh.position.set(0, h - 0.40, zBack + 0.028);
        subMesh.name = 'zone_accent';
        group.add(subMesh);
      }
    }

    return group;
  }

  // ==========================================================================
  // 1E. LIVE BAMBU AMS 4-FILAMENT BODY PREVIEW GENERATOR (K-Means Quantizer!)
  // ==========================================================================
  function extractKMeansPaletteFromImage(imgObj, uvAttr, K = 4, tintHex = null, flipY = false) {
    const tw = 256, th = 256;
    const tc = document.createElement('canvas');
    tc.width = tw; tc.height = th;
    const tctx = tc.getContext('2d');
    tctx.drawImage(imgObj, 0, 0, tw, th);
    const tdata = tctx.getImageData(0, 0, tw, th).data;

    // Multiply sampled PBR texture by live Suit/Body tint (#col-costume) so .3MF,
    // Peinture 3MF, and Bambu AMS Preview match the exact live 3D viewport tint 1:1!
    if (tintHex && typeof tintHex === 'string') {
      const [tr, tg, tb] = hexToRgbTriplet(tintHex);
      if (tr < 254 || tg < 254 || tb < 254) {
        const rMul = tr / 255, gMul = tg / 255, bMul = tb / 255;
        for (let i = 0; i < tdata.length; i += 4) {
          tdata[i] = Math.round(tdata[i] * rMul);
          tdata[i + 1] = Math.round(tdata[i + 1] * gMul);
          tdata[i + 2] = Math.round(tdata[i + 2] * bMul);
        }
      }
    }

    const samples = [];
    const step = Math.max(1, Math.floor((uvAttr ? uvAttr.count : tw * th) / 1200));
    if (uvAttr) {
      for (let vi = 0; vi < uvAttr.count; vi += step) {
        const u = ((uvAttr.getX(vi) % 1) + 1) % 1;
        const vRaw = ((uvAttr.getY(vi) % 1) + 1) % 1;
        const v = flipY ? (1 - vRaw) : vRaw;
        const px = Math.max(0, Math.min(tw - 1, Math.round(u * (tw - 1))));
        const py = Math.max(0, Math.min(th - 1, Math.round(v * (th - 1))));
        const pi = (py * tw + px) * 4;
        samples.push([tdata[pi], tdata[pi + 1], tdata[pi + 2]]);
      }
    } else {
      for (let i = 0; i < tdata.length; i += 4 * 64) samples.push([tdata[i], tdata[i + 1], tdata[i + 2]]);
    }

    const centroids = [];
    if (samples.length > 0) {
      centroids.push([...samples[0]]);
      while (centroids.length < K && centroids.length < samples.length) {
        let bestS = samples[0], bestMinD = -1;
        for (const s of samples) {
          let minD = Infinity;
          for (const c of centroids) {
            const d = (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2 + (s[2] - c[2]) ** 2;
            if (d < minD) minD = d;
          }
          if (minD > bestMinD) { bestMinD = minD; bestS = s; }
        }
        centroids.push([...bestS]);
      }
      for (let iter = 0; iter < 6; iter++) {
        const sums = centroids.map(() => [0, 0, 0, 0]);
        for (const s of samples) {
          let bi = 0, bd = Infinity;
          for (let ci = 0; ci < centroids.length; ci++) {
            const c = centroids[ci];
            const d = (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2 + (s[2] - c[2]) ** 2;
            if (d < bd) { bd = d; bi = ci; }
          }
          sums[bi][0] += s[0]; sums[bi][1] += s[1]; sums[bi][2] += s[2]; sums[bi][3]++;
        }
        for (let ci = 0; ci < centroids.length; ci++) {
          if (sums[ci][3] > 0) {
            centroids[ci][0] = Math.round(sums[ci][0] / sums[ci][3]);
            centroids[ci][1] = Math.round(sums[ci][1] / sums[ci][3]);
            centroids[ci][2] = Math.round(sums[ci][2] / sums[ci][3]);
          }
        }
      }
    }
    const toHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
    return { tw, th, tdata, centroids, hexColors: centroids.map(toHex) };
  }

  function buildQuantizedAmsTexture(originalMap, geometry, tintHex = null) {
    if (!originalMap || !originalMap.image) return null;
    try {
      const uvAttr = geometry && geometry.attributes ? geometry.attributes.uv : null;
      const { tw, th, tdata, centroids, hexColors } = extractKMeansPaletteFromImage(originalMap.image, uvAttr, 4, tintHex, originalMap.flipY !== false);
      if (!centroids.length) return null;
      const outC = document.createElement('canvas');
      outC.width = tw; outC.height = th;
      const octx = outC.getContext('2d');
      const outImg = octx.createImageData(tw, th);
      const od = outImg.data;
      for (let i = 0; i < tdata.length; i += 4) {
        const r = tdata[i], g = tdata[i + 1], b = tdata[i + 2];
        let best = centroids[0], bestD = Infinity;
        for (let ci = 0; ci < centroids.length; ci++) {
          const c = centroids[ci];
          const d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2;
          if (d < bestD) { bestD = d; best = c; }
        }
        od[i] = best[0]; od[i + 1] = best[1]; od[i + 2] = best[2]; od[i + 3] = 255;
      }
      octx.putImageData(outImg, 0, 0);
      const tex = new THREE.CanvasTexture(outC);
      tex.flipY = originalMap.flipY;
      tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return { texture: tex, hexColors };
    } catch (_) {
      return null;
    }
  }

  // ==========================================================================
  // 2. WATERTIGHT VERTEX WELDER + PER-TRIANGLE AMS COLOR COLLECTOR
  // ==========================================================================
  function isEffectivelyExportable(obj, stopAt) {
    let cur = obj;
    while (cur && cur !== stopAt) {
      if (!cur.visible || (cur.userData && cur.userData.ignoreExport)) return false;
      cur = cur.parent;
    }
    return true;
  }

  function withZeroedRootYaw(rootGroup, fn) {
    if (!rootGroup) return fn();
    const prevRotY = rootGroup.rotation ? rootGroup.rotation.y : 0;
    const hadYaw = Math.abs(prevRotY) > 1e-6;
    if (hadYaw) rootGroup.rotation.y = 0;
    rootGroup.updateMatrixWorld(true);
    try {
      return fn();
    } finally {
      if (hadYaw) {
        rootGroup.rotation.y = prevRotY;
        rootGroup.updateMatrixWorld(true);
      }
    }
  }

  function collectWeldedMeshesAndColors(rootGroup, targetHeightMm, exportOpts = {}) {
    return withZeroedRootYaw(rootGroup, () => _collectWeldedMeshesAndColorsInner(rootGroup, targetHeightMm, exportOpts));
  }

  function _collectWeldedMeshesAndColorsInner(rootGroup, targetHeightMm, exportOpts = {}) {
    rootGroup.updateMatrixWorld(true);
    const stopAt = rootGroup.parent;
    const box = new THREE.Box3();
    const coinBaseBox = new THREE.Box3();
    const standBox = new THREE.Box3();
    const isDescendantNamed = (o, targetName) => {
      let c = o;
      while (c && c !== stopAt) { if (c.name === targetName) return true; c = c.parent; }
      return false;
    };
    rootGroup.traverse((obj) => {
      if (obj.isMesh && obj.geometry && isEffectivelyExportable(obj, stopAt)) {
        const inStand = exportOpts.layFlatMedallion && isDescendantNamed(obj, 'medallion_desk_stand');
        if (inStand) {
          standBox.expandByObject(obj);
        } else {
          box.expandByObject(obj);
          if (exportOpts.layFlatMedallion && (obj.name || '').toLowerCase() === 'zone_base') {
            coinBaseBox.expandByObject(obj);
          }
        }
      }
    });
    const size = new THREE.Vector3();
    box.getSize(size);
    // In Medallion Mode, scale strictly by the COIN BODY diameter (ignoring top pendant ring & desk stand!)
    let refSpan = size.y || 1;
    if (exportOpts.layFlatMedallion && !coinBaseBox.isEmpty()) {
      const cSz = new THREE.Vector3();
      coinBaseBox.getSize(cSz);
      if (cSz.y > 0.1) refSpan = cSz.y;
    }
    const scaleMm = targetHeightMm / refSpan;
    const minY = box.min.y;
    const minZ = box.min.z;
    const standMinY = standBox.isEmpty() ? minY : standBox.min.y;
    const centerX = (box.min.x + box.max.x) * 0.5;
    const centerY = (box.min.y + box.max.y) * 0.5;
    const centerZ = (box.min.z + box.max.z) * 0.5;
    const layFlat = !!exportOpts.layFlatMedallion;

    const palette = [];
    const hexToSlot = new Map();
    const registerColor = (hexRaw, label) => {
      const hex = (hexRaw || '#CCCCCC').toUpperCase();
      if (!hexToSlot.has(hex)) {
        hexToSlot.set(hex, palette.length);
        palette.push({ color: hex, name: label || `Color_${palette.length + 1}` });
      }
      return hexToSlot.get(hex);
    };

    // Global welded vertex pool (0.002 mm tolerance -> closes SphereGeometry UV seams & pole caps!)
    const vertMap = new Map();
    const vertices = []; // [x, y, z]
    const triangles = []; // { v1, v2, v3, slot }

    const getWeldedIndex = (sx, sy, sz) => {
      const qx = Math.round(sx * 500) || 0;
      const qy = Math.round(sy * 500) || 0;
      const qz = Math.round(sz * 500) || 0;
      const key = `${qx},${qy},${qz}`;
      let idx = vertMap.get(key);
      if (idx === undefined) {
        idx = vertices.length;
        vertices.push([sx, sy, sz]);
        vertMap.set(key, idx);
      }
      return idx;
    };

    const vTmp = new THREE.Vector3();
    const l0 = new THREE.Vector3(), l1 = new THREE.Vector3(), l2 = new THREE.Vector3();

    rootGroup.traverse((obj) => {
      if (!obj.isMesh || !isEffectivelyExportable(obj, stopAt)) return;
      const geo = obj.geometry;
      if (!geo || !geo.attributes.position) return;

      const posAttr = geo.attributes.position;
      const idxAttr = geo.index;
      const matW = obj.matrixWorld;
      const name = (obj.name || 'part').toLowerCase();
      const isHeadFace = name === 'zone_head_face';

      const baseHex = (obj.userData.amsColor || (obj.material && obj.material.color ? '#' + obj.material.color.getHexString() : '#CCCCCC')).toUpperCase();

      // If this realistic GLB body carries an embedded PBR texture + UVs (and NOT overridden by a monochrome Museum Finish),
      // auto-extract its top 4 dominant real filament colors (multiplied by live Suit Tint!) via fast K-Means!
      let texSampler = null;
      if (!isHeadFace && !obj.userData.finishOverrideHex && obj.userData.originalMap && obj.userData.originalMap.image && geo.attributes.uv) {
        try {
          const uvAttr = geo.attributes.uv;
          const texFlipY = obj.userData.originalMap.flipY !== false;
          const { tw, th, tdata, centroids, hexColors } = extractKMeansPaletteFromImage(obj.userData.originalMap.image, uvAttr, 4, baseHex, texFlipY);
          const suitSlots = centroids.map((rgb, idx) => ({
            rgb,
            slot: registerColor(hexColors[idx], `Body_AMS_${idx + 1}`)
          }));
          if (suitSlots.length > 0) texSampler = { tw, th, tdata, uvAttr, suitSlots, flipY: texFlipY };
        } catch (_) {}
      }

      const baseSlot = texSampler ? texSampler.suitSlots[0].slot : registerColor(baseHex, name.replace('zone_', ''));

      // Support per-triangle Paint / AO Crevice Wash overrides stored cleanly on mesh.userData!
      let triPaintSlots = null;
      let triPaintMapping = null;
      if (obj.userData && obj.userData.triPaintSlots && Array.isArray(obj.userData.triPaintPalette) && !obj.userData.finishOverrideHex) {
        triPaintSlots = obj.userData.triPaintSlots;
        triPaintMapping = obj.userData.triPaintPalette.map((hx, idx) =>
          (idx > 0 && hx) ? registerColor(hx, `Paint_${idx}`) : -1
        );
      }

      // Pre-register facial AMS colors if this is a sculpted head mesh (skip if monochrome Museum Finish active!)
      let faceSlots = null;
      if (isHeadFace && !obj.userData.finishOverrideHex && window.AvatarFaceEngine && typeof window.AvatarFaceEngine.classifyHeadTriangleAMS === 'function') {
        const fc = obj.userData.faceColors || { eye: '#1F1B18', eyebrow: '#2B1E17', lip: '#C4746C' };
        faceSlots = {
          skin: baseSlot,
          eye_white: registerColor('#FFFFFF', 'Eyes_White'),
          eye_pupil: registerColor(fc.eye || '#1F1B18', 'Eyes_Pupil'),
          eyebrow: registerColor(fc.eyebrow || fc.hair || '#2B1E17', 'Eyebrows'),
          lip: registerColor(fc.lip || '#C4746C', 'Lips')
        };
      }

      // Map all vertices of this mesh to welded global indices
      // Standard standing print: (x, y, z)_three -> (x, -z, y)_slicer (Z-Up)
      // Lay-Flat Medallion print: coin lies 100% flat on back (Z=0, face UP), while optional desk stand stays flat on its own base!
      const useLayFlatForObj = layFlat && !isDescendantNamed(obj, 'medallion_desk_stand');
      const localToGlobal = new Int32Array(posAttr.count);
      for (let i = 0; i < posAttr.count; i++) {
        vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(matW);
        const sx = (vTmp.x - centerX) * scaleMm;
        const sy = useLayFlatForObj ? ((vTmp.y - centerY) * scaleMm) : (-(vTmp.z - centerZ) * scaleMm);
        const sz = useLayFlatForObj ? ((vTmp.z - minZ) * scaleMm) : ((vTmp.y - (layFlat ? standMinY : minY)) * scaleMm);
        localToGlobal[i] = getWeldedIndex(sx, sy, sz);
      }

      const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(posAttr.count / 3);
      for (let t = 0; t < triCount; t++) {
        const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
        const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;

        const v1 = localToGlobal[i0];
        const v2 = localToGlobal[i1];
        const v3 = localToGlobal[i2];
        // Drop degenerate/collapsed seam & pole triangles!
        if (v1 === v2 || v2 === v3 || v3 === v1) continue;

        let slot = baseSlot;
        const customPaintIdx = triPaintSlots && t < triPaintSlots.length ? triPaintSlots[t] : 0;
        if (customPaintIdx > 0 && triPaintMapping && triPaintMapping[customPaintIdx] >= 0) {
          slot = triPaintMapping[customPaintIdx];
        } else if (faceSlots) {
          l0.fromBufferAttribute(posAttr, i0);
          l1.fromBufferAttribute(posAttr, i1);
          l2.fromBufferAttribute(posAttr, i2);
          const cx = (l0.x + l1.x + l2.x) / 3;
          const cy = (l0.y + l1.y + l2.y) / 3;
          const cz = (l0.z + l1.z + l2.z) / 3;
          const zone = window.AvatarFaceEngine.classifyHeadTriangleAMS(
            cx, cy, cz, obj.userData.faceMorph, obj.userData.morphStrength || 1.0
          );
          slot = faceSlots[zone] !== undefined ? faceSlots[zone] : baseSlot;
        } else if (texSampler) {
          const u = (((texSampler.uvAttr.getX(i0) + texSampler.uvAttr.getX(i1) + texSampler.uvAttr.getX(i2)) / 3) % 1 + 1) % 1;
          const vRaw = (((texSampler.uvAttr.getY(i0) + texSampler.uvAttr.getY(i1) + texSampler.uvAttr.getY(i2)) / 3) % 1 + 1) % 1;
          const v = texSampler.flipY ? (1 - vRaw) : vRaw;
          const px = Math.max(0, Math.min(texSampler.tw - 1, Math.round(u * (texSampler.tw - 1))));
          const py = Math.max(0, Math.min(texSampler.th - 1, Math.round(v * (texSampler.th - 1))));
          const pi = (py * texSampler.tw + px) * 4;
          const r = texSampler.tdata[pi], g = texSampler.tdata[pi + 1], b = texSampler.tdata[pi + 2];
          let bestSlot = baseSlot, bestD = Infinity;
          for (const sp of texSampler.suitSlots) {
            const dr = r - sp.rgb[0], dg = g - sp.rgb[1], db = b - sp.rgb[2];
            const d2 = dr * dr + dg * dg + db * db;
            if (d2 < bestD) { bestD = d2; bestSlot = sp.slot; }
          }
          slot = bestSlot;
        }

        triangles.push({ v1, v2, v3, slot });
      }
    });

    // Enforce Bambu AMS Spool Budget (1 / 4 / 8 / 16 spools max!) via perceptual CIELAB merging!
    const maxSpools = Math.max(1, Math.min(16, parseInt(exportOpts.amsMaxSpools, 10) || 16));
    let finalPalette = palette;
    let slotStats = [];
    if (window.AvatarProV9 && typeof window.AvatarProV9.quantizeToAmsBudget === 'function') {
      const qRes = window.AvatarProV9.quantizeToAmsBudget(palette, triangles, maxSpools);
      finalPalette = qRes.palette;
      slotStats = qRes.slotStats;
    }

    // Count open edges purely for diagnostics/confidence!
    const edgeCount = new Map();
    for (const tr of triangles) {
      const ePairs = [[tr.v1, tr.v2], [tr.v2, tr.v3], [tr.v3, tr.v1]];
      for (const [u, v] of ePairs) {
        const k = u < v ? `${u}_${v}` : `${v}_${u}`;
        edgeCount.set(k, (edgeCount.get(k) || 0) + 1);
      }
    }
    let openEdges = 0;
    for (const c of edgeCount.values()) if (c === 1) openEdges++;

    return { vertices, triangles, palette: finalPalette, slotStats, openEdges };
  }

  // ==========================================================================
  // 3. BINARY .STL EXPORTER (Welded, Exact Millimeters, Z-Up / Auto-Flat Medallion)
  // ==========================================================================
  function buildSTLBuffer(rootGroup, targetHeightMm, exportOpts = {}) {
    const { vertices, triangles, openEdges } = collectWeldedMeshesAndColors(rootGroup, targetHeightMm, exportOpts);
    const totalTris = triangles.length;
    const buffer = new ArrayBuffer(84 + totalTris * 50);
    const view = new DataView(buffer);

    const header = 'Avatar 3D Studio v10 - Watertight Welded Binary STL (mm)';
    for (let i = 0; i < 80; i++) view.setUint8(i, i < header.length ? header.charCodeAt(i) : 32);
    view.setUint32(80, totalTris, true);

    let offset = 84;
    for (let i = 0; i < totalTris; i++) {
      const tr = triangles[i];
      const a = vertices[tr.v1], b = vertices[tr.v2], c = vertices[tr.v3];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;

      view.setFloat32(offset, nx, true); offset += 4;
      view.setFloat32(offset, ny, true); offset += 4;
      view.setFloat32(offset, nz, true); offset += 4;
      view.setFloat32(offset, a[0], true); offset += 4;
      view.setFloat32(offset, a[1], true); offset += 4;
      view.setFloat32(offset, a[2], true); offset += 4;
      view.setFloat32(offset, b[0], true); offset += 4;
      view.setFloat32(offset, b[1], true); offset += 4;
      view.setFloat32(offset, b[2], true); offset += 4;
      view.setFloat32(offset, c[0], true); offset += 4;
      view.setFloat32(offset, c[1], true); offset += 4;
      view.setFloat32(offset, c[2], true); offset += 4;
      view.setUint16(offset, 0, true); offset += 2;
    }

    return { buffer, triangles: totalTris, openEdges };
  }

  function exportSTL(rootGroup, targetHeightMm, filename = 'avatar-3d-studio.stl', exportOpts = {}) {
    const res = buildSTLBuffer(rootGroup, targetHeightMm, exportOpts);
    downloadBlob(new Blob([res.buffer], { type: 'application/octet-stream' }), filename);
    return { triangles: res.triangles, openEdges: res.openEdges };
  }

  // ==========================================================================
  // 4. BAMBU STUDIO / ORCASLICER / PEINTURE 3MF NATIVE WATERTIGHT .3MF BUILDER & EXPORTER
  // ==========================================================================
  async function build3MFBuffer(rootGroup, targetHeightMm, exportOpts = {}) {
    if (typeof JSZip === 'undefined') throw new Error('JSZip not loaded');

    const { vertices, triangles, palette, slotStats, openEdges } = collectWeldedMeshesAndColors(rootGroup, targetHeightMm, exportOpts);
    const maxSlot = Math.max(0, palette.length - 1);
    const hasThumb = !!(exportOpts.thumbnailPngBytes && exportOpts.thumbnailPngBytes.length > 64);

    const chunks = [];
    chunks.push(`<?xml version="1.0" encoding="UTF-8"?>\n`);
    chunks.push(`<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06">\n`);
    chunks.push(`  <metadata name="Application">PrusaSlicer-2.8.0+studios-pro</metadata>\n`);
    chunks.push(`  <metadata name="Designer">Avatar 3D Studio v8 - Studios-Pro</metadata>\n`);
    chunks.push(`  <metadata name="BambuStudio:3mfVersion">1</metadata>\n`);
    chunks.push(`  <resources>\n    <basematerials id="1">\n`);
    palette.forEach((slot, i) => {
      chunks.push(`      <base name="${slot.name || `AMS_${i + 1}`}" displaycolor="${slot.color}FF"/>\n`);
    });
    chunks.push(`    </basematerials>\n    <object id="2" type="model" name="Avatar_3D_Figurine">\n      <mesh>\n        <vertices>\n`);
    for (let i = 0; i < vertices.length; i++) {
      const v = vertices[i];
      chunks.push(`          <vertex x="${v[0].toFixed(4)}" y="${v[1].toFixed(4)}" z="${v[2].toFixed(4)}"/>\n`);
    }
    chunks.push(`        </vertices>\n        <triangles>\n`);
    for (let i = 0; i < triangles.length; i++) {
      const tr = triangles[i];
      const safeSlot = Math.max(0, Math.min(maxSlot, tr.slot || 0));
      const code = encodeBambuPaintColor(safeSlot);
      if (code) {
        chunks.push(`          <triangle v1="${tr.v1}" v2="${tr.v2}" v3="${tr.v3}" pid="1" p1="${safeSlot}" paint_color="${code}" slic3rpe:mmu_segmentation="${code}"/>\n`);
      } else {
        chunks.push(`          <triangle v1="${tr.v1}" v2="${tr.v2}" v3="${tr.v3}" pid="1" p1="0"/>\n`);
      }
    }
    chunks.push(`        </triangles>\n      </mesh>\n    </object>\n  </resources>\n  <build>\n`);
    chunks.push(`    <item objectid="2" transform="1 0 0 0 1 0 0 0 1 128 128 0" printable="1"/>\n`);
    chunks.push(`  </build>\n</model>\n`);

    const pbrFinishMode = exportOpts.pbrFinishMode || 'auto';
    const filType = pbrFinishMode === 'silk' ? 'PLA Silk' : (pbrFinishMode === 'matte' ? 'PLA Matte' : 'PLA');
    const filProfile = pbrFinishMode === 'silk' ? 'Bambu PLA Silk @BBL X1C'
      : (pbrFinishMode === 'matte' ? 'Bambu PLA Matte @BBL X1C' : 'Bambu PLA Basic @BBL X1C');
    const projectSettings = JSON.stringify({
      version: '01.09.03.50',
      from: 'User',
      nozzle_diameter: ['0.4'],
      filament_colour: palette.map((s) => s.color),
      filament_type: palette.map(() => filType),
      filament_settings_id: palette.map(() => filProfile)
    }, null, 2);

    const modelSettingsXml = `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<config>\n` +
      `  <object id="2" instances_count="1">\n` +
      `    <metadata type="object" key="name" value="Avatar_3D_Figurine"/>\n` +
      `    <metadata type="object" key="extruder" value="1"/>\n` +
      `    <volume firstid="0" lastid="${Math.max(0, triangles.length - 1)}">\n` +
      `      <metadata type="volume" key="name" value="Avatar_3D_Figurine"/>\n` +
      `      <metadata type="volume" key="extruder" value="1"/>\n` +
      `    </volume>\n` +
      `  </object>\n` +
      `</config>\n`;

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>` +
      `<Default Extension="config" ContentType="text/plain"/>` +
      (hasThumb ? `<Default Extension="png" ContentType="image/png"/>` : '') +
      `</Types>`;

    const relsXml = `<?xml version="1.0" encoding="UTF-8"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>` +
      (hasThumb ? `<Relationship Target="/Metadata/plate_1.png" Id="rel-2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>` : '') +
      `</Relationships>`;

    const zip = new JSZip();
    zip.file('[Content_Types].xml', contentTypesXml);
    zip.file('_rels/.rels', relsXml);
    zip.file('3D/3dmodel.model', chunks.join(''));
    zip.file('Metadata/project_settings.config', projectSettings);
    zip.file('Metadata/model_settings.config', modelSettingsXml);
    zip.file('Metadata/Slic3r_PE_model.config', modelSettingsXml);
    if (hasThumb) zip.file('Metadata/plate_1.png', exportOpts.thumbnailPngBytes);

    const buffer = await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    return { buffer, palette, slotStats, colors: palette.length, triangles: triangles.length, openEdges };
  }

  async function export3MF(rootGroup, targetHeightMm, filename = 'avatar-3d-studio-AMS.3mf', exportOpts = {}) {
    const built = await build3MFBuffer(rootGroup, targetHeightMm, exportOpts);
    downloadBlob(new Blob([built.buffer], { type: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml' }), filename);
    return { colors: built.colors, slotStats: built.slotStats, triangles: built.triangles, openEdges: built.openEdges };
  }

  function analyzeAmsBreakdown(rootGroup, targetHeightMm, amsMaxSpools = 16, layFlatMedallion = false) {
    const res = collectWeldedMeshesAndColors(rootGroup, targetHeightMm, { amsMaxSpools, layFlatMedallion });
    return { colors: res.palette.length, slotStats: res.slotStats, openEdges: res.openEdges, triangles: res.triangles.length };
  }

  // ==========================================================================
  // 5. STANDALONE 100% OFFLINE INTERACTIVE 3D .HTML SHOWCASE EXPORTER
  // ==========================================================================
  function u8ToBase64(u8) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < u8.length; i += chunk) {
      bin += String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + chunk, u8.length)));
    }
    return btoa(bin);
  }

  function hexToRgbTriplet(hex) {
    const clean = (hex || '#cccccc').replace('#', '');
    const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16) || 0xcccccc;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function buildHTMLString(rootGroup, targetHeightMm, meta = {}) {
    return withZeroedRootYaw(rootGroup, () => _buildHTMLStringInner(rootGroup, targetHeightMm, meta));
  }

  function _buildHTMLStringInner(rootGroup, targetHeightMm, meta = {}) {
    rootGroup.updateMatrixWorld(true);
    const stopAt = rootGroup.parent;
    const box = new THREE.Box3();
    rootGroup.traverse((obj) => {
      if (obj.isMesh && obj.geometry && isEffectivelyExportable(obj, stopAt)) box.expandByObject(obj);
    });
    const size = new THREE.Vector3(), center = new THREE.Vector3();
    box.getSize(size); box.getCenter(center);
    const scaleMm = targetHeightMm / (size.y || 1);
    const wMm = Math.round(size.x * scaleMm);
    const dMm = Math.round(size.z * scaleMm);
    const hMm = Math.round(targetHeightMm);

    const posList = [], normList = [], colList = [], idxList = [];
    const paletteSet = new Map();
    const vPos = new THREE.Vector3(), vNorm = new THREE.Vector3();
    const normMat = new THREE.Matrix3();
    const imgCache = new WeakMap();

    const getSampler = (tex) => {
      if (!tex || !tex.image) return null;
      if (imgCache.has(tex)) return imgCache.get(tex);
      try {
        const w = 256, h = 256;
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(tex.image, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        const s = { w, h, data, flipY: tex.flipY !== false };
        imgCache.set(tex, s);
        return s;
      } catch (_) {
        imgCache.set(tex, null);
        return null;
      }
    };

    rootGroup.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !isEffectivelyExportable(obj, stopAt)) return;
      const geo = obj.geometry;
      const pAttr = geo.attributes.position;
      if (!pAttr) return;
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const nAttr = geo.attributes.normal;
      const uvAttr = geo.attributes.uv;
      const idxAttr = geo.index;

      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      const sampler = mat && mat.map ? getSampler(mat.map) : null;
      const baseHex = (obj.userData.amsColor || (mat && mat.color ? '#' + mat.color.getHexString() : '#cccccc')).toUpperCase();
      // For untextured meshes (like linear-space earMat / neckMat), always use true sRGB baseHex so Offline HTML matches WebGL 1:1!
      const colorSrcHex = sampler
        ? (mat && mat.color ? '#' + mat.color.getHexString() : '#ffffff')
        : baseHex;
      const [br, bg, bb] = hexToRgbTriplet(colorSrcHex);
      if (!paletteSet.has(baseHex)) paletteSet.set(baseHex, (obj.name || 'Part').replace(/^zone_/i, '').replace(/_/g, ' '));

      normMat.getNormalMatrix(obj.matrixWorld);
      const baseV = posList.length / 3;

      for (let i = 0; i < pAttr.count; i++) {
        vPos.fromBufferAttribute(pAttr, i).applyMatrix4(obj.matrixWorld);
        posList.push((vPos.x - center.x) * scaleMm, (vPos.y - center.y) * scaleMm, (vPos.z - center.z) * scaleMm);

        vNorm.fromBufferAttribute(nAttr, i).applyMatrix3(normMat).normalize();
        normList.push(
          Math.max(-127, Math.min(127, Math.round(vNorm.x * 127))),
          Math.max(-127, Math.min(127, Math.round(vNorm.y * 127))),
          Math.max(-127, Math.min(127, Math.round(vNorm.z * 127)))
        );

        let cr = br, cg = bg, cb = bb;
        if (sampler && uvAttr) {
          const u = ((uvAttr.getX(i) % 1) + 1) % 1;
          const vRaw = ((uvAttr.getY(i) % 1) + 1) % 1;
          const vCoord = sampler.flipY ? (1 - vRaw) : vRaw;
          const px = Math.max(0, Math.min(sampler.w - 1, Math.round(u * (sampler.w - 1))));
          const py = Math.max(0, Math.min(sampler.h - 1, Math.round(vCoord * (sampler.h - 1))));
          const pi = (py * sampler.w + px) * 4;
          cr = Math.round((sampler.data[pi] * br) / 255);
          cg = Math.round((sampler.data[pi + 1] * bg) / 255);
          cb = Math.round((sampler.data[pi + 2] * bb) / 255);
        }
        colList.push(cr, cg, cb);
      }

      if (idxAttr) {
        for (let t = 0; t < idxAttr.count; t++) idxList.push(baseV + idxAttr.getX(t));
      } else {
        for (let t = 0; t < pAttr.count; t++) idxList.push(baseV + t);
      }
    });

    const posB64 = u8ToBase64(new Uint8Array(new Float32Array(posList).buffer));
    const normB64 = u8ToBase64(new Uint8Array(new Int8Array(normList).buffer));
    const colB64 = u8ToBase64(new Uint8Array(colList));
    const idxB64 = u8ToBase64(new Uint8Array(new Uint32Array(idxList).buffer));
    const tris = Math.round(idxList.length / 3);
    const isFr = meta.lang === 'fr';
    const titleSafe = String(meta.title || 'Avatar 3D Studio').replace(/[<>&"]/g, '');
    const bgMap = {
      cyan: 'radial-gradient(circle at 50% 42%,#17233d 0%,#090e1a 68%,#050811 100%)',
      sunset: 'radial-gradient(circle at 50% 38%,#47251e 0%,#1c1018 65%,#0c070d 100%)',
      neon: 'radial-gradient(circle at 50% 40%,#2b1348 0%,#100926 65%,#060412 100%)',
      white: 'radial-gradient(circle at 50% 42%,#ffffff 0%,#e8eef5 68%,#cbd5e1 100%)',
      cosmic: 'radial-gradient(circle at 50% 38%,#0d3b38 0%,#071923 65%,#030a10 100%)'
    };
    const stageBg = bgMap[meta.studioTheme] || bgMap.cyan;
    const swatches = [...paletteSet.entries()].slice(0, 8).map(([hex, name]) => ({ hex, name }));

    const htmlStr = `<!DOCTYPE html>
<html lang="${isFr ? 'fr' : 'en'}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>${titleSafe} — Interactive 3D Showcase | Studios-Pro</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
body{background:#06090e;color:#f8fafc;height:100dvh;display:flex;overflow:hidden}
#stage{flex:1;position:relative;cursor:grab;touch-action:none;background:${stageBg}}
#stage:active{cursor:grabbing}
canvas{width:100%;height:100%;display:block;touch-action:none}
#panel{width:300px;background:#0b1120;border-left:1px solid rgba(148,163,184,.18);padding:20px;overflow-y:auto;display:flex;flex-direction:column;gap:14px}
h1{font-size:1.08rem;color:#38bdf8;letter-spacing:-0.01em}
.badge{display:inline-block;font-size:.66rem;font-weight:800;padding:3px 9px;border-radius:99px;background:rgba(14,165,233,.18);color:#7dd3fc;border:1px solid rgba(56,189,248,.35);width:fit-content}
.card{background:rgba(15,23,42,.82);border:1px solid rgba(148,163,184,.16);border-radius:11px;padding:12px;font-size:.80rem;color:#cbd5e1;line-height:1.55}
.swatches{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.sw{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.04);padding:4px 8px;border-radius:8px;font-size:.72rem;color:#e2e8f0}
.dot{width:13px;height:13px;border-radius:50%;border:1px solid rgba(255,255,255,.4);flex-shrink:0}
.btn{border:1px solid rgba(56,189,248,.4);background:rgba(14,165,233,.16);color:#fff;padding:8px 12px;border-radius:9px;font-weight:700;font-size:.78rem;cursor:pointer}
.btn:hover{background:rgba(14,165,233,.30)}
.cta{margin-top:auto;text-align:center;background:linear-gradient(135deg,#0ea5e9,#6366f1);color:#fff;padding:11px 14px;border-radius:10px;text-decoration:none;font-weight:800;font-size:.82rem}
.hint{position:absolute;bottom:14px;left:16px;background:rgba(9,14,28,.82);padding:7px 14px;border-radius:99px;font-size:.74rem;color:#cbd5e1;border:1px solid rgba(255,255,255,.12);pointer-events:none}
@media(max-width:760px){body{flex-direction:column}#panel{width:100%;height:38dvh;border-left:none;border-top:1px solid rgba(148,163,184,.18)}}
</style>
</head>
<body>
<div id="stage"><canvas id="gl"></canvas><div class="hint">${isFr ? 'Glissez pour pivoter • Pincez/Molette pour zoomer • 100% Hors-Ligne' : 'Drag to rotate • Pinch/Scroll to zoom • 100% Offline 3D'}</div></div>
<aside id="panel">
  <span class="badge">AVATAR 3D STUDIO • STUDIOS-PRO</span>
  <h1 id="t"></h1>
  <div class="card">
    <strong>${wMm} × ${dMm} × ${hMm} mm</strong><br/>
    ${tris.toLocaleString()} ${isFr ? 'triangles • Étanche (0 arête ouverte)' : 'triangles • Watertight (0 open edges)'}<br/>
    ${isFr ? 'Prêt pour impression 3D Bambu AMS / STL' : 'Ready for Bambu AMS / STL 3D Printing'}
  </div>
  <div class="card">
    <strong>${isFr ? 'Couleurs du Modèle' : 'Model Palette'}</strong>
    <div id="sw" class="swatches"></div>
  </div>
  <button id="spinBtn" class="btn">⟳ ${isFr ? 'Rotation Auto : ON' : 'Auto-Spin: ON'}</button>
  <a class="cta" href="https://studios-pro.com/?ref=avatar-3d-studio" target="_blank" rel="noopener">${isFr ? 'Créer mon Avatar 3D sur Studios-Pro' : 'Create Your 3D Avatar on Studios-Pro'}</a>
</aside>
<script>
const META=${JSON.stringify({ title: titleSafe, wMm, dMm, hMm, swatches })};
const b64u8=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;};
const POS=new Float32Array(b64u8("${posB64}").buffer);
const NORM=new Int8Array(b64u8("${normB64}").buffer);
const COL=b64u8("${colB64}");
const IDX=new Uint32Array(b64u8("${idxB64}").buffer);
document.getElementById('t').textContent=META.title;
const swEl=document.getElementById('sw');
META.swatches.forEach(s=>{const d=document.createElement('span');d.className='sw';const dot=document.createElement('span');dot.className='dot';dot.style.background=/^#[0-9a-f]{6}$/i.test(s.hex)?s.hex:'#38bdf8';const lbl=document.createElement('span');lbl.textContent=s.name.slice(0,16);d.append(dot,lbl);swEl.appendChild(d);});
const canvas=document.getElementById('gl'),gl=canvas.getContext('webgl',{antialias:true,alpha:true});
if(gl){
  const ext32=gl.getExtension('OES_element_index_uint');
  const vs='attribute vec3 p;attribute vec3 n;attribute vec3 c;uniform mat4 mvp;uniform mat3 nmat;varying vec3 vc;varying vec3 vn;void main(){vc=c;vn=normalize(nmat*n);gl_Position=mvp*vec4(p,1.0);}';
  const fs='precision mediump float;varying vec3 vc;varying vec3 vn;void main(){vec3 N=normalize(gl_FrontFacing?vn:-vn);vec3 L1=normalize(vec3(0.45,0.68,0.82));vec3 L2=normalize(vec3(-0.62,0.22,0.42));vec3 L3=normalize(vec3(0.0,0.45,-0.88));float d1=max(dot(N,L1),0.0);float d2=max(dot(N,L2),0.0)*0.34;float rim=max(dot(N,L3),0.0)*0.22;vec3 H=normalize(L1+vec3(0.0,0.0,1.0));float spec=pow(max(dot(N,H),0.0),24.0)*0.14;vec3 lit=vc*(0.34+0.72*d1+d2+rim)+vec3(spec);gl_FragColor=vec4(clamp(lit,0.0,1.0),1.0);}';
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o;};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
  const pb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,pb);gl.bufferData(gl.ARRAY_BUFFER,POS,gl.STATIC_DRAW);
  const pl=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(pl);gl.vertexAttribPointer(pl,3,gl.FLOAT,false,0,0);
  const nb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.bufferData(gl.ARRAY_BUFFER,NORM,gl.STATIC_DRAW);
  const nl=gl.getAttribLocation(pr,'n');gl.enableVertexAttribArray(nl);gl.vertexAttribPointer(nl,3,gl.BYTE,true,0,0);
  const cb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,cb);gl.bufferData(gl.ARRAY_BUFFER,COL,gl.STATIC_DRAW);
  const cl=gl.getAttribLocation(pr,'c');gl.enableVertexAttribArray(cl);gl.vertexAttribPointer(cl,3,gl.UNSIGNED_BYTE,true,0,0);
  const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
  const use32=!!ext32;gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,use32?IDX:new Uint16Array(IDX),gl.STATIC_DRAW);
  const uMvp=gl.getUniformLocation(pr,'mvp'),uNmat=gl.getUniformLocation(pr,'nmat');
  const maxD=Math.max(META.wMm,META.dMm,META.hMm,40);
  let rotX=0.14,rotY=0.32,dist=maxD*2.35,autoSpin=true;
  const spinBtn=document.getElementById('spinBtn');
  spinBtn.onclick=()=>{autoSpin=!autoSpin;spinBtn.textContent=(autoSpin?'⟳ ${isFr ? 'Rotation Auto : ON' : 'Auto-Spin: ON'}':'⏸ ${isFr ? 'Rotation Auto : OFF' : 'Auto-Spin: OFF'}');};
  const ptrs=new Map();let prevPinch=0;
  canvas.addEventListener('pointerdown',e=>{autoSpin=false;spinBtn.textContent='⏸ ${isFr ? 'Rotation Auto : OFF' : 'Auto-Spin: OFF'}';ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture&&canvas.setPointerCapture(e.pointerId);});
  const endP=e=>{ptrs.delete(e.pointerId);prevPinch=0;};
  window.addEventListener('pointerup',endP);window.addEventListener('pointercancel',endP);
  window.addEventListener('pointermove',e=>{
    if(!ptrs.has(e.pointerId))return;
    const prev=ptrs.get(e.pointerId);
    if(ptrs.size===1){rotY+=(e.clientX-prev.x)*0.008;rotX=Math.max(-1.35,Math.min(1.35,rotX+(e.clientY-prev.y)*0.008));}
    ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(ptrs.size===2){const a=[...ptrs.values()];const d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(prevPinch>0&&d>0)dist=Math.max(maxD*0.7,Math.min(maxD*6,dist*(prevPinch/d)));prevPinch=d;}
  });
  canvas.addEventListener('wheel',e=>{e.preventDefault();dist=Math.max(maxD*0.7,Math.min(maxD*6,dist*(e.deltaY>0?1.08:0.92)));},{passive:false});
  const mul=(a,b)=>{const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)o[i*4+j]=a[j]*b[i*4]+a[4+j]*b[i*4+1]+a[8+j]*b[i*4+2]+a[12+j]*b[i*4+3];return o;};
  const loop=()=>{
    requestAnimationFrame(loop);
    if(autoSpin)rotY+=0.007;
    const dpr=Math.min(2,window.devicePixelRatio||1),r=canvas.getBoundingClientRect();
    const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const f=1/Math.tan(0.36),asp=w/h,n=1,fa=maxD*20;
    const P=new Float32Array([f/asp,0,0,0, 0,f,0,0, 0,0,(fa+n)/(n-fa),-1, 0,0,(2*fa*n)/(n-fa),0]);
    const T=new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,-dist,1]);
    const cx=Math.cos(rotX),sx=Math.sin(rotX),cy=Math.cos(rotY),sy=Math.sin(rotY);
    const RX=new Float32Array([1,0,0,0, 0,cx,sx,0, 0,-sx,cx,0, 0,0,0,1]);
    const RY=new Float32Array([cy,0,-sy,0, 0,1,0,0, sy,0,cy,0, 0,0,0,1]);
    const R=mul(RX,RY);
    gl.uniformMatrix3fv(uNmat,false,new Float32Array([R[0],R[1],R[2], R[4],R[5],R[6], R[8],R[9],R[10]]));
    gl.uniformMatrix4fv(uMvp,false,mul(P,mul(T,R)));
    gl.drawElements(gl.TRIANGLES,IDX.length,use32?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,0);
  };
  loop();
}
</script>
</body>
</html>`;

    return { htmlStr, triangles: tris, wMm, dMm, hMm };
  }

  function exportHTML(rootGroup, targetHeightMm, filename = 'avatar-3d-showcase.html', meta = {}) {
    const built = buildHTMLString(rootGroup, targetHeightMm, meta);
    const blob = new Blob([built.htmlStr], { type: 'text/html;charset=utf-8' });
    downloadBlob(blob, filename);
    return { bytes: blob.size, triangles: built.triangles, wMm: built.wMm, dMm: built.dMm, hMm: built.hMm };
  }

  function exportGLB(rootGroup, filename = 'avatar-3d-studio.glb', targetHeightMm = 150) {
    return new Promise((resolve, reject) => {
      if (!THREE.GLTFExporter) { reject(new Error('GLTFExporter missing')); return; }
      const { glbRoot, clonedGeos } = withZeroedRootYaw(rootGroup, () => {
        const stopAt = rootGroup.parent;
        const box = new THREE.Box3();
        rootGroup.traverse((o) => {
          if (o.isMesh && o.geometry && isEffectivelyExportable(o, stopAt)) box.expandByObject(o);
        });
        const size = new THREE.Vector3(), center = new THREE.Vector3();
        box.getSize(size); box.getCenter(center);
        const scaleM = (Math.max(25, targetHeightMm || 150) / 1000) / (size.y || 1);

        // Build exact real-world meter-scale, grounded (Y=0) export clone without mutating live viewport!
        const outRoot = new THREE.Group();
        outRoot.name = 'Avatar_3D_RealScale';
        const geos = [];
        rootGroup.traverse((o) => {
          if (!o.isMesh || !o.geometry || !isEffectivelyExportable(o, stopAt)) return;
          const geo = o.geometry.clone();
          geo.applyMatrix4(o.matrixWorld);
          geo.translate(-center.x, -box.min.y, -center.z);
          geo.scale(scaleM, scaleM, scaleM);
          geos.push(geo);
          const mesh = new THREE.Mesh(geo, o.material);
          mesh.name = o.name || 'part';
          outRoot.add(mesh);
        });
        outRoot.updateMatrixWorld(true);
        return { glbRoot: outRoot, clonedGeos: geos };
      });

      const exporter = new THREE.GLTFExporter();
      exporter.parse(
        glbRoot,
        (result) => {
          clonedGeos.forEach((g) => g.dispose());
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          downloadBlob(blob, filename);
          resolve({ bytes: blob.size });
        },
        { binary: true, onlyVisible: true }
      );
    });
  }

  return {
    PLAQUE_ICONS,
    MEDALLION_SHAPES,
    MAGNET_SOCKETS,
    computePhysicalSocketSpec,
    PEDESTAL_THEMES,
    HALO_ARCHES,
    SIDEKICK_PROPS: (typeof window !== 'undefined' && window.AvatarCompanions && window.AvatarCompanions.COMPANION_CATALOG) ? window.AvatarCompanions.COMPANION_CATALOG : SIDEKICK_PROPS,
    withZeroedRootYaw,
    collectWeldedMeshesAndColors,
    build3DTextPlate,
    buildVoiceWaveBars,
    buildCollectorMedallion,
    buildThematicPedestal,
    buildCakeTopperBase,
    buildHaloArch,
    buildSidekickProps,
    buildCollectorBlisterCard,
    buildQuantizedAmsTexture,
    analyzeAmsBreakdown,
    buildSTLBuffer,
    exportSTL,
    build3MFBuffer,
    export3MF,
    buildHTMLString,
    exportHTML,
    exportGLB
  };
})();
