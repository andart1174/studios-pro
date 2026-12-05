/**
 * Avatar 3D Studio — v3 ZBrush-Style Hairline-Aligned Sculpted 3D Hair, Beard & Accessories Engine
 * -----------------------------------------------------------------------------------------------
 * COMPLETE REWRITE fixing every jagged hairline & cartoon sausage issue:
 *  - Grid rings flow directly from the crown swirl down to an EXACT smooth anatomical hairline curve
 *    (zero diagonal triangle intersections -> 100% smooth curved forehead/temple/sideburn hairline!)
 *  - Multi-octave directional combed hair strand grooves + realistic side-part sculpting!
 *  - Flat crescent ribbon locks (never round bananas/sausages!) with closed tapered tips!
 *  - Procedural anisotropic strand micro-texture & realistic sheen!
 *  - 100% closed watertight solids (0 open edges in Bambu Studio / OrcaSlicer!)
 */
window.AvatarHairLibrary = (function () {
  const HAIR_STYLES = [
    { id: 'none', label: { en: 'None (Bald / Helmet)', fr: 'Aucun (Casque)' } },
    { id: 'short_fade', label: { en: 'Modern Taper', fr: 'Dégradé Moderne' } },
    { id: 'spiky_hero', label: { en: 'Textured Quiff', fr: 'Quiff Structuré' } },
    { id: 'wavy_medium', label: { en: 'Classic Side-Part', fr: 'Raie Classique' } },
    { id: 'long_straight', label: { en: 'Long Flowing', fr: 'Long Fluide' } },
    { id: 'ponytail', label: { en: 'High Ponytail', fr: 'Queue Haute' } },
    { id: 'curly_afro', label: { en: 'Natural Curls', fr: 'Boucles Naturelles' } },
    { id: 'bob_chic', label: { en: 'Layered Bob', fr: 'Carré Dégradé' } }
  ];

  const BEARD_STYLES = [
    { id: 'none', label: { en: 'Clean Shaven', fr: 'Sans Barbe' } },
    { id: 'goatee', label: { en: 'Trimmed Goatee', fr: 'Bouc Taillé' } },
    { id: 'full_beard', label: { en: 'Sculpted Beard', fr: 'Barbe Sculptée' } },
    { id: 'royal_beard', label: { en: 'Full Viking / Royal', fr: 'Barbe Royale' } }
  ];

  const ACCESSORIES = [
    { id: 'glasses_classic', label: { en: 'Glasses', fr: 'Lunettes' } },
    { id: 'glasses_visor', label: { en: 'Cyber Visor', fr: 'Visière Cyber' } },
    { id: 'crown_mini', label: { en: 'Crown / Tiara', fr: 'Diadème / Couronne' } },
    { id: 'gaming_headset', label: { en: 'Gaming Headset', fr: 'Casque Gaming' } },
    { id: 'baseball_cap', label: { en: 'Sport Cap', fr: 'Casquette' } },
    { id: 'laurel_wreath', label: { en: 'Laurel Wreath', fr: 'Couronne Laurier' } }
  ];

  // Procedural brushed hair-strand texture (gives realistic directional sheen & fiber depth!)
  let cachedStrandTex = null;
  function getHairStrandTexture() {
    if (cachedStrandTex) return cachedStrandTex;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dcdcdc';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x++) {
      const n1 = Math.sin(x * 0.45) * 18 + Math.sin(x * 1.35 + 1.2) * 14 + Math.cos(x * 3.1) * 8;
      const v = Math.max(150, Math.min(252, Math.round(218 + n1)));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, 0, 1, 256);
    }
    // Gentle root-to-tip depth gradient
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(0,0,0,0.16)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.08)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.02)');
    g.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(6, 1);
    tex.encoding = THREE.sRGBEncoding;
    cachedStrandTex = tex;
    return tex;
  }

  function applyHairMaterialEnhancement(mat) {
    const tex = getHairStrandTexture();
    if (tex && mat && !mat.userData.strandReady) {
      mat.map = tex;
      mat.bumpMap = tex;
      mat.bumpScale = 0.0022;
      mat.roughness = 0.42;
      mat.metalness = 0.05;
      mat.userData.strandReady = true;
      mat.needsUpdate = true;
    }
  }

  /**
   * CORE HAIRLINE-ALIGNED CLOSED SCULPTED HAIR SHELL BUILDER (v3.1)
   * - Natural root-tapered hairline (tapers smoothly into scalp at forehead/temples — ZERO bowl-cut overhang!)
   * - Double-walled closed drape option for Long & Bob hair (ZERO floor disc under chin, 0 open edges!)
   */
  function buildSculptedHairShell(opts, material) {
    const {
      uSegs = 88,
      vSegs = 34,
      crownPos = [0.0, 0.174, -0.028],
      partAngle = -0.55,
      hairlinePhiFn,
      volumeFn,
      lengthDropFn = null,
      doubleWalled = false, // true for Long & Bob so bottom tips hang open & realistic!
      strandFreq = 26,
      strandAmp = 0.0034,
      clumpFreq = 11,
      clumpAmp = 0.0042,
      sweepTwist = 0.25
    } = opts;

    const hRx = 0.135, hRy = 0.172, hRz = 0.152;
    const positions = [], uvs = [], indices = [];

    function evalPoint(az, t, isInner = false) {
      const maxPhi = hairlinePhiFn(az);
      const phi = t * maxPhi;
      const sinP = Math.sin(phi), cosP = Math.cos(phi);
      const nx = Math.sin(az) * sinP, ny = cosP, nz = Math.cos(az) * sinP;

      let px = nx * hRx, py = ny * hRy, pz = nz * hRz;
      if (ny < 0) {
        const jt = Math.min(1, -ny);
        const smoothJaw = 0.5 - 0.5 * Math.cos(jt * Math.PI * 0.88);
        px *= (1.0 - 0.26 * smoothJaw);
        if (nz < 0) pz *= (1.0 - 0.20 * smoothJaw);
      } else {
        // Match fuller classical upper cranium + occipital bulge so skull NEVER pokes through hair!
        const domeFull = Math.sin(Math.min(1, ny) * Math.PI);
        px *= (1.0 + 0.072 * domeFull);
        if (nz < -0.05) {
          const backT = Math.min(1, (-nz - 0.05) / 0.25);
          pz *= (1.0 + 0.058 * backT);
        }
      }

      let vol = volumeFn ? volumeFn(az, t) : 0.016;

      if (partAngle !== null && t > 0.04 && t < 0.85) {
        let da = az - partAngle;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        vol -= Math.exp(-Math.pow(da / 0.15, 2)) * Math.sin(t * Math.PI) * 0.007;
      }

      // Strictly periodic integer harmonics + fade strand grooves cleanly to 0 at forehead hairline (ZERO jagged edge!)
      const cFreq = Math.max(1, Math.round(clumpFreq));
      const sFreq = Math.max(1, Math.round(strandFreq));
      const phase = az + sweepTwist * t * Math.sin(az);
      const edgeSmooth = !doubleWalled ? Math.max(0, Math.min(1, (1.0 - t) / 0.22)) : 1.0;
      const grooveFade = edgeSmooth * edgeSmooth * (3 - 2 * edgeSmooth);
      const clump = clumpAmp * Math.sin(phase * cFreq + t * 2.2) * Math.sin(t * Math.PI) * grooveFade;
      const strand = strandAmp * Math.sin(phase * sFreq + Math.sin(phase * 5) * 0.6) * Math.pow(t, 0.45) * grooveFade;
      vol += (clump + strand) * (isInner ? 0.2 : 1.0);

      // Smooth root taper right into the scalp along the hairline edge (zero step on forehead, zero poke-through on back!)
      if (!doubleWalled && t > 0.78) {
        const edgeT = (t - 0.78) / 0.22;
        const frontWeight = 0.32 + 0.62 * Math.max(0, Math.cos(az));
        vol *= (1.0 - edgeT * edgeT * 0.86 * frontWeight);
      }
      if (!isInner) vol = Math.max(0.0032, vol);
      if (isInner) vol -= 0.015; // clean 15mm inner shell wall thickness

      px += nx * vol;
      py += ny * vol * 0.92;
      pz += nz * vol;

      if (lengthDropFn) {
        const drop = lengthDropFn(az, t);
        const wallOff = isInner ? 0.86 : 1.0;
        px += drop[0] * wallOff;
        py += drop[1];
        pz += drop[2] * wallOff;
      }
      return [px, py, pz];
    }

    if (doubleWalled) {
      // Build watertight double-walled hair drape (outer + inner shell stitched cleanly at hair tips!)
      const outApex = 0;
      const topVol = volumeFn ? volumeFn(0, 0) : 0.016;
      positions.push(crownPos[0], crownPos[1] + topVol, crownPos[2]); uvs.push(0.5, 0);

      for (let j = 1; j <= vSegs; j++) {
        const t = j / vSegs;
        for (let i = 0; i < uSegs; i++) {
          const u = i / uSegs, az = u * Math.PI * 2;
          positions.push(...evalPoint(az, t, false)); uvs.push(u, t);
        }
      }
      const inStart = positions.length / 3;
      const inApex = inStart;
      positions.push(crownPos[0], crownPos[1] - 0.008, crownPos[2]); uvs.push(0.5, 0);
      for (let j = 1; j <= vSegs; j++) {
        const t = j / vSegs;
        for (let i = 0; i < uSegs; i++) {
          const u = i / uSegs, az = u * Math.PI * 2;
          positions.push(...evalPoint(az, t, true)); uvs.push(u, t);
        }
      }

      // Outer shell
      for (let i = 0; i < uSegs; i++) indices.push(outApex, 1 + i, 1 + (i + 1) % uSegs);
      for (let j = 0; j < vSegs - 1; j++) {
        const r0 = 1 + j * uSegs, r1 = 1 + (j + 1) * uSegs;
        for (let i = 0; i < uSegs; i++) { const inx = (i + 1) % uSegs; indices.push(r0 + i, r1 + i, r0 + inx, r0 + inx, r1 + i, r1 + inx); }
      }
      // Inner shell (reversed winding)
      for (let i = 0; i < uSegs; i++) indices.push(inApex, inStart + 1 + (i + 1) % uSegs, inStart + 1 + i);
      for (let j = 0; j < vSegs - 1; j++) {
        const r0 = inStart + 1 + j * uSegs, r1 = inStart + 1 + (j + 1) * uSegs;
        for (let i = 0; i < uSegs; i++) { const inx = (i + 1) % uSegs; indices.push(r0 + i, r0 + inx, r1 + i, r0 + inx, r1 + inx, r1 + i); }
      }
      // Stitch bottom hair tips smoothly between outer last ring and inner last ring -> 0 open edges & open natural drape!
      const outBot = 1 + (vSegs - 1) * uSegs;
      const inBot = inStart + 1 + (vSegs - 1) * uSegs;
      for (let i = 0; i < uSegs; i++) {
        const inx = (i + 1) % uSegs;
        indices.push(outBot + i, inBot + i, outBot + inx, outBot + inx, inBot + i, inBot + inx);
      }
    } else {
      // Single-shell skull-hugging sculpted hair closed inside the cranium -> 0 open edges!
      positions.push(crownPos[0], crownPos[1] + (volumeFn ? volumeFn(0, 0) : 0.016), crownPos[2]);
      uvs.push(0.5, 0.0);

      const bevelStart = 0.88;
      for (let j = 1; j <= vSegs; j++) {
        const frac = j / vSegs;
        const isBevel = frac > bevelStart;
        const t = isBevel ? 1.0 : (frac / bevelStart);
        const bevelT = isBevel ? (frac - bevelStart) / (1.0 - bevelStart) : 0.0;
        for (let i = 0; i < uSegs; i++) {
          const u = i / uSegs, az = u * Math.PI * 2;
          let [px, py, pz] = evalPoint(az, t, false);
          if (isBevel) {
            // Pull gently straight into skull interior (zero lip!)
            const pull = 1.0 - bevelT * 0.14;
            px *= pull; pz *= pull;
          }
          positions.push(px, py, pz); uvs.push(u, t);
        }
      }
      const capIdx = positions.length / 3;
      positions.push(0, 0.01, -0.02); uvs.push(0.5, 1.0);

      for (let i = 0; i < uSegs; i++) indices.push(0, 1 + i, 1 + (i + 1) % uSegs);
      for (let j = 0; j < vSegs - 1; j++) {
        const r0 = 1 + j * uSegs, r1 = 1 + (j + 1) * uSegs;
        for (let i = 0; i < uSegs; i++) { const inx = (i + 1) % uSegs; indices.push(r0 + i, r1 + i, r0 + inx, r0 + inx, r1 + i, r1 + inx); }
      }
      const lr = 1 + (vSegs - 1) * uSegs;
      for (let i = 0; i < uSegs; i++) indices.push(capIdx, lr + (i + 1) % uSegs, lr + i);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = 'zone_hair';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /**
   * Closed Flat-Ribbon Sculpted Hair Strand (crescent/ribbon cross-section, NOT round sausage!)
   * Guaranteed 0 open edges (capped both ends!)
   */
  function addRibbonLock(group, mat, pts, widthStart, widthEnd, thickRatio = 0.42, zoneName = 'zone_hair') {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const segs = 18, radSegs = 12;
    const frames = curve.computeFrenetFrames(segs, false);
    const positions = [], uvs = [], indices = [];

    const p0 = curve.getPointAt(0), p1 = curve.getPointAt(1);
    positions.push(p0.x, p0.y, p0.z); uvs.push(0.5, 0);

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const c = curve.getPointAt(t);
      // Taper cleanly to a realistic sharp sculptural hair tip at t=1!
      const env = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92 + 0.14);
      const w = (widthStart + (widthEnd - widthStart) * t) * Math.max(0.18, env);
      const h = w * thickRatio;

      // Orient ribbon flat against skull radial vector so locks HUG the head naturally!
      const rad = c.clone().normalize();
      const tang = frames.tangents[i];
      const side = new THREE.Vector3().crossVectors(tang, rad).normalize();
      if (side.lengthSq() < 0.01) side.copy(frames.normals[i]);
      const outN = new THREE.Vector3().crossVectors(side, tang).normalize();

      for (let j = 0; j < radSegs; j++) {
        const a = (j / radSegs) * Math.PI * 2;
        const ridge = 1.0 + 0.10 * Math.cos(a * 3); // subtle sculpted strand crest!
        const ca = Math.cos(a) * w * ridge;
        const sa = Math.sin(a) * h;
        positions.push(c.x + side.x * ca + outN.x * sa, c.y + side.y * ca + outN.y * sa, c.z + side.z * ca + outN.z * sa);
        uvs.push(j / radSegs, t);
      }
    }

    const endCap = positions.length / 3;
    positions.push(p1.x, p1.y, p1.z); uvs.push(0.5, 1);

    for (let j = 0; j < radSegs; j++) indices.push(0, 1 + (j + 1) % radSegs, 1 + j);
    for (let i = 0; i < segs; i++) {
      const r0 = 1 + i * radSegs, r1 = 1 + (i + 1) * radSegs;
      for (let j = 0; j < radSegs; j++) {
        const jn = (j + 1) % radSegs;
        indices.push(r0 + j, r0 + jn, r1 + j, r0 + jn, r1 + jn, r1 + j);
      }
    }
    const lr = 1 + segs * radSegs;
    for (let j = 0; j < radSegs; j++) indices.push(endCap, lr + j, lr + (j + 1) % radSegs);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.name = zoneName; m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }

  // Smooth anatomical hairline curve helper (front forehead -> temple -> ear cutout -> tapered back nape!)
  function makeAnatomicalHairline(frontPhi, sidePhi, earLift, backPhi) {
    return (az) => {
      const ca = Math.cos(az); // +1 front, -1 back
      const sa = Math.abs(Math.sin(az)); // 1 at ears
      // Smooth forehead -> back transition
      const tBack = (1 - ca) * 0.5; // 0 front, 1 back
      let phi = frontPhi + (backPhi - frontPhi) * Math.pow(tBack, 1.12);
      // Natural slight M-recession at temples (|az| ~ 0.65)
      const temple = Math.exp(-Math.pow((Math.abs(Math.atan2(Math.sin(az), Math.cos(az))) - 0.62) / 0.25, 2));
      phi -= temple * 0.07;
      // Subtle arch over ears + clean sideburn dip just in front of ear!
      const earArch = Math.exp(-Math.pow((Math.abs(Math.atan2(Math.sin(az), Math.cos(az))) - 1.58) / 0.24, 2));
      const sideburn = Math.exp(-Math.pow((Math.abs(Math.atan2(Math.sin(az), Math.cos(az))) - 1.18) / 0.16, 2));
      phi = phi - earArch * earLift + sideburn * (sidePhi * 0.18);
      return Math.max(0.55, Math.min(2.35, phi));
    };
  }

  function buildHair(styleId, material) {
    const group = new THREE.Group();
    group.name = 'hair_group';
    if (!styleId || styleId === 'none') return group;
    applyHairMaterialEnhancement(material);

    if (styleId === 'short_fade') {
      // MODERN TAPER FADE: Natural higher hairline, full clean occipital back taper, brushed-up textured crown!
      group.add(buildSculptedHairShell({
        partAngle: -0.58,
        hairlinePhiFn: makeAnatomicalHairline(0.90, 0.58, 0.20, 2.16),
        volumeFn: (az, t) => {
          const isTop = Math.exp(-Math.pow(t / 0.56, 2));
          const isSide = Math.abs(Math.sin(az));
          const isBack = Math.max(0, -Math.cos(az));
          const frontLift = Math.pow(Math.max(0, Math.cos(az - 0.18)), 1.4) * Math.exp(-Math.pow((t - 0.38) / 0.34, 2));
          return 0.011 + 0.023 * isTop + 0.018 * frontLift + 0.005 * isBack * (1.0 - t * 0.6) - 0.003 * isSide * t;
        },
        strandFreq: 34, strandAmp: 0.0024, clumpFreq: 12, clumpAmp: 0.0032, sweepTwist: 0.36
      }, material));
      addRibbonLock(group, material, [[-0.062, 0.155, 0.072], [-0.008, 0.182, 0.104], [0.064, 0.165, 0.085]], 0.032, 0.014, 0.45);
      addRibbonLock(group, material, [[-0.045, 0.172, 0.048], [0.018, 0.194, 0.082], [0.078, 0.162, 0.055]], 0.034, 0.015, 0.45);

    } else if (styleId === 'spiky_hero') {
      // TEXTURED QUIFF: Confident swept-up modern hero volume, full clean back taper!
      group.add(buildSculptedHairShell({
        partAngle: -0.65,
        hairlinePhiFn: makeAnatomicalHairline(0.88, 0.58, 0.20, 2.16),
        volumeFn: (az, t) => {
          const topLift = Math.exp(-Math.pow(t / 0.56, 2));
          const isBack = Math.max(0, -Math.cos(az));
          const quiff = Math.pow(Math.max(0, Math.cos(az - 0.20)), 1.3) * Math.exp(-Math.pow((t - 0.35) / 0.38, 2));
          return 0.011 + 0.025 * topLift + 0.036 * quiff + 0.005 * isBack * (1.0 - t * 0.6);
        },
        strandFreq: 28, strandAmp: 0.0032, clumpFreq: 11, clumpAmp: 0.0052, sweepTwist: 0.44
      }, material));
      addRibbonLock(group, material, [[-0.055, 0.155, 0.082], [-0.015, 0.204, 0.102], [0.048, 0.208, 0.045]], 0.040, 0.016, 0.48);
      addRibbonLock(group, material, [[-0.005, 0.158, 0.095], [0.032, 0.204, 0.095], [0.076, 0.182, 0.035]], 0.036, 0.014, 0.48);
      addRibbonLock(group, material, [[-0.080, 0.140, 0.062], [-0.052, 0.186, 0.075], [-0.005, 0.202, 0.018]], 0.032, 0.014, 0.45);

    } else if (styleId === 'wavy_medium') {
      // CLASSIC SIDE-PART GENTLEMAN / HERO WAVE: High natural side-swept part, zero bowl lip!
      group.add(buildSculptedHairShell({
        partAngle: -0.64,
        hairlinePhiFn: makeAnatomicalHairline(0.90, 0.70, 0.12, 2.12),
        volumeFn: (az, t) => {
          const crown = Math.exp(-Math.pow(t / 0.65, 2));
          const sweepRight = Math.max(0, Math.sin(az + 0.6)) * Math.exp(-Math.pow((t - 0.42) / 0.38, 2));
          const sideFull = (1.0 - Math.max(0, Math.cos(az)) * 0.60) * Math.sin(t * Math.PI);
          return 0.011 + 0.022 * crown + 0.020 * sweepRight + 0.016 * sideFull;
        },
        strandFreq: 30, strandAmp: 0.0032, clumpFreq: 10, clumpAmp: 0.0046, sweepTwist: 0.40
      }, material));
      addRibbonLock(group, material, [[-0.062, 0.155, 0.078], [0.015, 0.178, 0.106], [0.088, 0.145, 0.078], [0.118, 0.095, 0.035]], 0.038, 0.015, 0.42);
      addRibbonLock(group, material, [[-0.078, 0.132, 0.068], [-0.108, 0.095, 0.055], [-0.122, 0.045, 0.025]], 0.028, 0.012, 0.42);

    } else if (styleId === 'long_straight') {
      // LONG FLOWING HAIR (Double-Walled Open Drape — ZERO floor disc under chin, 0 open edges!)
      group.add(buildSculptedHairShell({
        uSegs: 96, vSegs: 42,
        doubleWalled: true,
        partAngle: 0.06,
        hairlinePhiFn: makeAnatomicalHairline(0.92, 0.40, 0.0, 2.02),
        volumeFn: (az, t) => {
          const isBackOrSide = Math.max(0, 1.0 - Math.pow(Math.max(0, Math.cos(az)), 1.6));
          return 0.014 + 0.016 * Math.exp(-Math.pow(t / 0.65, 2)) + 0.018 * isBackOrSide * t;
        },
        lengthDropFn: (az, t) => {
          if (t < 0.48) return [0, 0, 0];
          const dt = (t - 0.48) / 0.52;
          const openFront = Math.max(0, 1.0 - Math.pow(Math.max(0, Math.cos(az)), 1.25));
          const flow = Math.pow(dt, 1.30) * openFront;
          const flare = 0.030 * flow;
          const gentleWave = 0.006 * Math.sin(dt * Math.PI * 2.2 + az * 3) * openFront;
          return [Math.sin(az) * (flare + gentleWave), -0.24 * flow, Math.cos(az) * flare - 0.024 * flow];
        },
        strandFreq: 38, strandAmp: 0.0032, clumpFreq: 14, clumpAmp: 0.0048, sweepTwist: 0.12
      }, material));
      addRibbonLock(group, material, [[-0.032, 0.155, 0.095], [-0.112, 0.082, 0.096], [-0.136, -0.045, 0.082], [-0.148, -0.185, 0.058]], 0.030, 0.013, 0.36);
      addRibbonLock(group, material, [[0.032, 0.155, 0.095], [0.112, 0.082, 0.096], [0.136, -0.045, 0.082], [0.148, -0.185, 0.058]], 0.030, 0.013, 0.36);

    } else if (styleId === 'ponytail') {
      // HIGH WARRIOR PONYTAIL: Sleek pulled-back natural hairline + lush flowing sculpted tail!
      group.add(buildSculptedHairShell({
        partAngle: null,
        hairlinePhiFn: makeAnatomicalHairline(0.90, 0.40, 0.18, 2.00),
        volumeFn: (az, t) => 0.010 + 0.012 * Math.exp(-Math.pow(t / 0.65, 2)),
        strandFreq: 42, strandAmp: 0.0022, clumpFreq: 16, clumpAmp: 0.0018, sweepTwist: 0.0
      }, material));
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.012, 14, 28), material);
      band.position.set(0, 0.112, -0.152);
      band.rotation.x = 0.62;
      band.name = 'zone_accent';
      group.add(band);
      addRibbonLock(group, material, [[0, 0.112, -0.152], [0, 0.148, -0.228], [0, 0.035, -0.268], [0, -0.115, -0.245], [0, -0.245, -0.205]], 0.062, 0.022, 0.72);
      addRibbonLock(group, material, [[-0.020, 0.108, -0.156], [-0.046, 0.082, -0.225], [-0.055, -0.055, -0.238], [-0.042, -0.190, -0.210]], 0.040, 0.016, 0.65);
      addRibbonLock(group, material, [[0.020, 0.108, -0.156], [0.046, 0.082, -0.225], [0.055, -0.055, -0.238], [0.042, -0.190, -0.210]], 0.040, 0.016, 0.65);

    } else if (styleId === 'curly_afro') {
      // NATURAL SCULPTED CURLS (Already looked AWESOME in preview!)
      group.add(buildSculptedHairShell({
        uSegs: 96, vSegs: 40,
        partAngle: null,
        hairlinePhiFn: makeAnatomicalHairline(0.96, 0.45, 0.14, 2.08),
        volumeFn: (az, t) => {
          const puff = 0.022 + 0.026 * Math.sin(t * Math.PI * 0.85);
          const curl1 = 0.009 * Math.sin(az * 13 + t * 18) * Math.cos(az * 7 - t * 14);
          const curl2 = 0.006 * Math.cos(az * 21 - t * 24);
          return puff + (curl1 + curl2) * Math.sin(t * Math.PI);
        },
        strandFreq: 24, strandAmp: 0.0032, clumpFreq: 15, clumpAmp: 0.0065, sweepTwist: 0.15
      }, material));

    } else if (styleId === 'bob_chic') {
      // LAYERED CHIC BOB (Double-Walled Open Drape — ZERO floor disc under chin, 0 open edges!)
      group.add(buildSculptedHairShell({
        uSegs: 92, vSegs: 38,
        doubleWalled: true,
        partAngle: -0.35,
        hairlinePhiFn: makeAnatomicalHairline(0.92, 0.45, 0.0, 2.05),
        volumeFn: (az, t) => {
          const isBackOrSide = Math.max(0, 1.0 - Math.pow(Math.max(0, Math.cos(az)), 1.5));
          return 0.015 + 0.015 * Math.exp(-Math.pow(t / 0.65, 2)) + 0.022 * isBackOrSide * Math.sin(t * Math.PI * 0.85);
        },
        lengthDropFn: (az, t) => {
          if (t < 0.52) return [0, 0, 0];
          const dt = (t - 0.52) / 0.48;
          const openFront = Math.max(0, 1.0 - Math.pow(Math.max(0, Math.cos(az)), 1.3));
          const flow = Math.pow(dt, 1.2) * openFront;
          const curlIn = Math.sin(dt * Math.PI) * 0.022 - dt * 0.016;
          return [Math.sin(az) * curlIn * openFront, -0.105 * flow, Math.cos(az) * curlIn * openFront - 0.008 * flow];
        },
        strandFreq: 34, strandAmp: 0.0030, clumpFreq: 12, clumpAmp: 0.0042, sweepTwist: 0.18
      }, material));
      addRibbonLock(group, material, [[-0.042, 0.152, 0.095], [-0.115, 0.078, 0.098], [-0.128, -0.028, 0.084], [-0.112, -0.095, 0.062]], 0.030, 0.014, 0.36);
      addRibbonLock(group, material, [[0.042, 0.152, 0.095], [0.115, 0.078, 0.098], [0.128, -0.028, 0.084], [0.112, -0.095, 0.062]], 0.030, 0.014, 0.36);
    }

    return group;
  }

  /**
   * Contoured Sculpted 3D Beards (hugs jawline smoothly with sculpted whisker grain — ZERO floating egg!)
   */
  function buildBeard(styleId, material) {
    const group = new THREE.Group();
    group.name = 'beard_group';
    if (!styleId || styleId === 'none') return group;
    applyHairMaterialEnhancement(material);

    if (styleId === 'goatee') {
      addRibbonLock(group, material, [[-0.042, -0.070, 0.122], [0, -0.058, 0.146], [0.042, -0.070, 0.122]], 0.014, 0.013, 0.55);
      addRibbonLock(group, material, [[-0.036, -0.084, 0.118], [-0.022, -0.132, 0.112], [0, -0.148, 0.112], [0.022, -0.132, 0.112], [0.036, -0.084, 0.118]], 0.018, 0.018, 0.60);
    } else if (styleId === 'full_beard' || styleId === 'royal_beard') {
      const len = styleId === 'royal_beard' ? 1.55 : 1.0;
      // Contoured horseshoe jaw-hugging beard shell with sculpted vertical beard grooves!
      const uSegs = 44, vSegs = 16;
      const pos = [], uvs = [], idx = [];
      pos.push(0, -0.125 - (len - 1) * 0.04, 0.075); uvs.push(0.5, 1.0);
      for (let j = 0; j <= vSegs; j++) {
        const tv = j / vSegs; // 0 = top cheek line, 1 = bottom chin tip
        for (let i = 0; i < uSegs; i++) {
          const tu = i / (uSegs - 1);
          const a = (tu - 0.5) * Math.PI * 1.18; // wraps left jaw -> chin -> right jaw
          const ca = Math.cos(a), sa = Math.sin(a);
          const cheekDrop = Math.abs(sa) * 0.048;
          const yTop = -0.058 + cheekDrop;
          const yBot = (-0.165 - (len - 1) * 0.055) + Math.abs(sa) * 0.055;
          const y = yTop + (yBot - yTop) * tv;
          const thick = (0.010 + 0.014 * Math.sin(tv * Math.PI) * (0.6 + 0.4 * ca)) * (styleId === 'royal_beard' ? 1.25 : 1.0);
          const groove = 0.0028 * Math.sin(a * 24) * Math.sin(tv * Math.PI);
          const rx = (0.116 - 0.024 * tv) + thick + groove;
          const rz = (0.132 - 0.016 * tv) + thick + groove;
          // Leave clean opening around mouth center (|a| < 0.34, tv < 0.38)
          const mouthPush = (Math.abs(a) < 0.34 && tv < 0.36) ? -0.016 * (1 - Math.abs(a) / 0.34) * (1 - tv / 0.36) : 0;
          pos.push(sa * rx, y, ca * (rz + mouthPush));
          uvs.push(tu, tv);
        }
      }
      const capTop = pos.length / 3;
      pos.push(0, -0.09, 0.04); uvs.push(0.5, 0);
      for (let j = 0; j < vSegs; j++) {
        const r0 = 1 + j * uSegs, r1 = 1 + (j + 1) * uSegs;
        for (let i = 0; i < uSegs - 1; i++) {
          idx.push(r0 + i, r1 + i, r0 + i + 1, r0 + i + 1, r1 + i, r1 + i + 1);
        }
      }
      // Close perimeter cleanly inside jaw -> 0 open edges!
      for (let i = 0; i < uSegs - 1; i++) {
        idx.push(capTop, 1 + i, 1 + i + 1);
        const br = 1 + vSegs * uSegs;
        idx.push(0, br + i + 1, br + i);
      }
      for (let j = 0; j < vSegs; j++) {
        const l0 = 1 + j * uSegs, l1 = 1 + (j + 1) * uSegs;
        idx.push(capTop, l1, l0);
        const rr0 = l0 + uSegs - 1, rr1 = l1 + uSegs - 1;
        idx.push(capTop, rr0, rr1);
      }
      idx.push(capTop, 0, 1 + vSegs * uSegs);
      idx.push(capTop, 1 + vSegs * uSegs + uSegs - 1, 0);

      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      bGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      bGeo.setIndex(idx);
      bGeo.computeVertexNormals();
      const bMesh = new THREE.Mesh(bGeo, material);
      bMesh.name = 'zone_hair'; bMesh.castShadow = true; bMesh.receiveShadow = true;
      group.add(bMesh);

      // Sculpted mustache curving naturally over upper lip
      addRibbonLock(group, material, [[-0.052, -0.075, 0.118], [-0.018, -0.058, 0.145], [0, -0.056, 0.148], [0.018, -0.058, 0.145], [0.052, -0.075, 0.118]], 0.017, 0.017, 0.55);
    }
    return group;
  }

  function buildAccessories(activeSet, accentMat, secondaryMat) {
    const group = new THREE.Group();
    group.name = 'accessories_group';
    if (!activeSet || activeSet.size === 0) return group;

    if (activeSet.has('glasses_classic')) {
      const g = new THREE.Group();
      const rimGeo = new THREE.TorusGeometry(0.032, 0.0055, 12, 26);
      const left = new THREE.Mesh(rimGeo, secondaryMat); left.position.set(-0.045, 0.019, 0.146);
      const right = new THREE.Mesh(rimGeo, secondaryMat); right.position.set(0.045, 0.019, 0.146);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.007, 0.007), secondaryMat); bridge.position.set(0, 0.023, 0.149);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.008, 0.152), secondaryMat); armL.position.set(-0.124, 0.021, 0.068); armL.rotation.y = 0.28;
      const armR = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.008, 0.152), secondaryMat); armR.position.set(0.124, 0.021, 0.068); armR.rotation.y = -0.28;
      [left, right, bridge, armL, armR].forEach((m) => { m.name = 'zone_accent'; g.add(m); });
      group.add(g);
    }

    if (activeSet.has('glasses_visor')) {
      const visor = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 14, 32), accentMat);
      visor.scale.set(1.04, 1.0, 0.45); visor.rotation.x = Math.PI / 2; visor.position.set(0, 0.022, 0.042);
      visor.name = 'zone_accent'; group.add(visor);
    }

    if (activeSet.has('crown_mini')) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.015, 12, 32), accentMat);
      band.rotation.x = Math.PI / 2; band.position.set(0, 0.160, -0.005); band.name = 'zone_accent'; group.add(band);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + Math.PI / 2;
        const h = Math.sin(a) > 0.7 ? 0.095 : 0.07;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.022, h, 8), accentMat);
        cone.position.set(Math.cos(a) * 0.124, 0.160 + h * 0.48, Math.sin(a) * 0.124 - 0.005);
        cone.name = 'zone_accent'; group.add(cone);
      }
    }

    if (activeSet.has('gaming_headset')) {
      addRibbonLock(group, secondaryMat, [
        [-0.162, 0.015, -0.01], [-0.152, 0.125, -0.01], [-0.085, 0.195, -0.01],
        [0, 0.212, -0.01], [0.085, 0.195, -0.01], [0.152, 0.125, -0.01], [0.162, 0.015, -0.01]
      ], 0.024, 0.024, 0.55, 'zone_secondary');
      for (const sx of [-1, 1]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.054, 0.042, 24), secondaryMat);
        cup.rotation.z = Math.PI / 2; cup.position.set(sx * 0.154, 0.0, -0.01); cup.name = 'zone_secondary'; group.add(cup);
        const led = new THREE.Mesh(new THREE.TorusGeometry(0.040, 0.007, 10, 24), accentMat);
        led.rotation.y = Math.PI / 2; led.position.set(sx * 0.176, 0.0, -0.01); led.name = 'zone_accent'; group.add(led);
      }
      addRibbonLock(group, secondaryMat, [[-0.158, -0.02, 0.0], [-0.138, -0.07, 0.09], [-0.06, -0.085, 0.15]], 0.009, 0.011, 0.85, 'zone_secondary');
    }

    if (activeSet.has('baseball_cap')) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.156, 28, 18), secondaryMat);
      dome.scale.set(1.03, 0.72, 1.08); dome.position.set(0, 0.090, -0.012); dome.name = 'zone_secondary'; group.add(dome);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.145, 0.014, 28), accentMat);
      brim.scale.set(0.95, 1.0, 1.15); brim.position.set(0, 0.072, 0.072); brim.rotation.x = 0.08; brim.name = 'zone_accent'; group.add(brim);
    }

    if (activeSet.has('laurel_wreath')) {
      const leafGeo = new THREE.SphereGeometry(0.022, 10, 8); leafGeo.scale(0.55, 1.4, 0.25);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          const t = i / 8, a = side * (0.28 + t * 2.55);
          const leaf = new THREE.Mesh(leafGeo, accentMat);
          leaf.position.set(Math.sin(a) * 0.152, 0.084 + (1 - t) * 0.045, Math.cos(a) * 0.156 - 0.008);
          leaf.rotation.set(0.3, a, side * 0.45); leaf.name = 'zone_accent'; group.add(leaf);
        }
      }
    }
    return group;
  }

  return { HAIR_STYLES, BEARD_STYLES, ACCESSORIES, buildHair, buildBeard, buildAccessories };
})();
