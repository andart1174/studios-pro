/**
 * Avatar 3D Studio — v4.0 Ultra-Real Sculpted 3D Hair, Beard & Accessories Engine
 * -------------------------------------------------------------------------------
 *  - 9 Hairline-Aligned Collector Hairstyles (512px anisotropic silk strand micro-texture,
 *    zero forehead sawtooth, zero back seam, zero crown crease, 0 open edges!)
 *  - 6 Anatomical Contoured 3D Beards (Stubble, Van Dyke Goatee, Classic Mustache,
 *    Barber Sculpted Beard, Viking Royal Beard — flush cheek/jawline taper!)
 *  - 8 Ultra-Real Collector Head Accessories (Designer Wayfarer Glasses w/ tinted lenses,
 *    Aviator Sunglasses, Sculpted Tactical Cyber Visor, Royal Jeweled Crown,
 *    Pro Esports Padded Headset w/ boom mic, 6-Panel Curved-Brim Cap,
 *    Double-Layer Imperial Laurel Wreath, Pinched-Crown Classic Fedora!)
 *  - 100% closed watertight manifold solids (0 open edges in Bambu Studio / OrcaSlicer!)
 */
window.AvatarHairLibrary = (function () {
  const HAIR_STYLES = [
    { id: 'none', label: { en: 'None (Bald / Helmet)', fr: 'Aucun (Casque)' } },
    { id: 'short_fade', label: { en: 'Modern Taper', fr: 'Dégradé Moderne' } },
    { id: 'spiky_hero', label: { en: 'Textured Quiff', fr: 'Quiff Structuré' } },
    { id: 'wavy_medium', label: { en: 'Classic Side-Part', fr: 'Raie Classique' } },
    { id: 'slick_back', label: { en: 'Slick Back Boss', fr: 'Plaqué Arrière' } },
    { id: 'long_straight', label: { en: 'Long Flowing', fr: 'Long Fluide' } },
    { id: 'ponytail', label: { en: 'High Ponytail', fr: 'Queue Haute' } },
    { id: 'curly_afro', label: { en: 'Natural Curls', fr: 'Boucles Naturelles' } },
    { id: 'bob_chic', label: { en: 'Layered Bob', fr: 'Carré Dégradé' } },
    { id: 'wedding_bun', label: { en: '💍 Bridal Chignon', fr: '💍 Chignon Mariée' } },
    { id: 'twin_braids', label: { en: '🎀 Twin Braids', fr: '🎀 Tresses Doubles' } },
    { id: 'glam_waves', label: { en: '✨ Gala Waves', fr: '✨ Ondulé Gala' } }
  ];

  const BEARD_STYLES = [
    { id: 'none', label: { en: 'Clean Shaven', fr: 'Sans Barbe' } },
    { id: 'stubble', label: { en: 'Short Boxed', fr: 'Barbe Courte' } },
    { id: 'goatee', label: { en: 'Van Dyke Goatee', fr: 'Bouc Sculpté' } },
    { id: 'mustache', label: { en: 'Classic Mustache', fr: 'Moustache' } },
    { id: 'full_beard', label: { en: 'Barber Beard', fr: 'Barbe Complète' } },
    { id: 'royal_beard', label: { en: 'Viking / Royal', fr: 'Barbe Royale' } }
  ];

  const ACCESSORIES = [
    { id: 'glasses_classic', label: { en: '👓 Wayfarer Glasses', fr: '👓 Lunettes Design' } },
    { id: 'sunglasses_aviator', label: { en: '🕶️ Aviator Shades', fr: '🕶️ Aviateur' } },
    { id: 'glasses_visor', label: { en: '🥽 Tactical Visor', fr: '🥽 Visière Cyber' } },
    { id: 'crown_mini', label: { en: '👑 Royal Crown', fr: '👑 Couronne Royale' } },
    { id: 'gaming_headset', label: { en: '🎧 Pro Headset', fr: '🎧 Casque Pro' } },
    { id: 'baseball_cap', label: { en: '🧢 Fitted Cap', fr: '🧢 Casquette Pro' } },
    { id: 'classic_fedora', label: { en: '🎩 Classic Fedora', fr: '🎩 Chapeau Fedora' } },
    { id: 'laurel_wreath', label: { en: '🌿 Imperial Laurel', fr: '🌿 Lauriers Impériaux' } },
    { id: 'bridal_tiara', label: { en: '👰 Bridal Tiara', fr: '👰 Diadème Mariée' } },
    { id: 'chef_toque', label: { en: '👨‍🍳 Master Chef Hat', fr: '👨‍🍳 Toque de Chef' } },
    { id: 'cowboy_hat', label: { en: '🤠 Cowboy Hat', fr: '🤠 Chapeau Cowboy' } },
    { id: 'pirate_tricorn', label: { en: '🏴‍☠️ Pirate Tricorn', fr: '🏴‍☠️ Tricorne Pirate' } },
    { id: 'heart_glasses', label: { en: '💖 Heart Glasses', fr: '💖 Lunettes Cœur' } },
    { id: 'round_retro', label: { en: '🤓 Retro Round', fr: '🤓 Lunettes Rondes' } }
  ];

  // High-resolution 512px silky anisotropic brushed hair-strand texture
  let cachedStrandTex = null;
  function getHairStrandTexture() {
    if (cachedStrandTex) return cachedStrandTex;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dcdcdc';
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x++) {
      const f1 = Math.sin(x * 0.28) * 14 + Math.sin(x * 0.92 + 0.8) * 12;
      const f2 = Math.cos(x * 2.15 + 1.9) * 9 + Math.sin(x * 4.7) * 6;
      const v = Math.max(162, Math.min(250, Math.round(218 + f1 + f2)));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, 0, 1, 512);
    }
    // Natural studio hair-sheen highlight band + subtle root & tip depth
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, 'rgba(0,0,0,0.22)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.14)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.03)');
    g.addColorStop(0.76, 'rgba(255,255,255,0.06)');
    g.addColorStop(1.0, 'rgba(0,0,0,0.20)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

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
      mat.bumpScale = 0.0028;
      mat.roughness = 0.40;
      mat.metalness = 0.05;
      mat.userData.strandReady = true;
      mat.needsUpdate = true;
    }
  }

  /**
   * CORE HAIRLINE-ALIGNED CLOSED SCULPTED HAIR SHELL BUILDER (v4.0)
   * Strictly periodic integer harmonics + silky forehead fade + 0 open edges!
   */
  function buildSculptedHairShell(opts, material) {
    const {
      uSegs = 92,
      vSegs = 36,
      crownPos = [0.0, 0.174, -0.028],
      partAngle = -0.55,
      hairlinePhiFn,
      volumeFn,
      lengthDropFn = null,
      doubleWalled = false,
      strandFreq = 28,
      strandAmp = 0.0032,
      clumpFreq = 12,
      clumpAmp = 0.0038,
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
        vol -= Math.exp(-Math.pow(da / 0.15, 2)) * Math.sin(t * Math.PI) * 0.0065;
      }

      const cFreq = Math.max(1, Math.round(clumpFreq));
      const sFreq = Math.max(1, Math.round(strandFreq));
      const phase = az + sweepTwist * t * Math.sin(az);
      const edgeSmooth = !doubleWalled ? Math.max(0, Math.min(1, (1.0 - t) / 0.22)) : 1.0;
      const grooveFade = edgeSmooth * edgeSmooth * (3 - 2 * edgeSmooth);
      const clump = clumpAmp * Math.sin(phase * cFreq + t * 2.0) * Math.sin(t * Math.PI) * grooveFade;
      const strand = strandAmp * Math.sin(phase * sFreq + Math.sin(phase * 5) * 0.5) * Math.pow(t, 0.45) * grooveFade;
      vol += (clump + strand) * (isInner ? 0.2 : 1.0);

      if (!doubleWalled && t > 0.78) {
        const edgeT = (t - 0.78) / 0.22;
        const frontWeight = 0.34 + 0.62 * Math.max(0, Math.cos(az));
        vol *= (1.0 - edgeT * edgeT * 0.85 * frontWeight);
      }
      if (!isInner) vol = Math.max(0.0034, vol);
      if (isInner) vol -= 0.015;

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

      for (let i = 0; i < uSegs; i++) indices.push(outApex, 1 + i, 1 + (i + 1) % uSegs);
      for (let j = 0; j < vSegs - 1; j++) {
        const r0 = 1 + j * uSegs, r1 = 1 + (j + 1) * uSegs;
        for (let i = 0; i < uSegs; i++) { const inx = (i + 1) % uSegs; indices.push(r0 + i, r1 + i, r0 + inx, r0 + inx, r1 + i, r1 + inx); }
      }
      for (let i = 0; i < uSegs; i++) indices.push(inApex, inStart + 1 + (i + 1) % uSegs, inStart + 1 + i);
      for (let j = 0; j < vSegs - 1; j++) {
        const r0 = inStart + 1 + j * uSegs, r1 = inStart + 1 + (j + 1) * uSegs;
        for (let i = 0; i < uSegs; i++) { const inx = (i + 1) % uSegs; indices.push(r0 + i, r0 + inx, r1 + i, r0 + inx, r1 + inx, r1 + i); }
      }
      const outBot = 1 + (vSegs - 1) * uSegs;
      const inBot = inStart + 1 + (vSegs - 1) * uSegs;
      for (let i = 0; i < uSegs; i++) {
        const inx = (i + 1) % uSegs;
        indices.push(outBot + i, inBot + i, outBot + inx, outBot + inx, inBot + i, inBot + inx);
      }
    } else {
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
   * Closed Flat-Ribbon Sculpted Lock / Band (guaranteed 0 open edges!)
   */
  function addRibbonLock(group, mat, pts, widthStart, widthEnd, thickRatio = 0.42, zoneName = 'zone_hair', segs = 18, radSegs = 12) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const frames = curve.computeFrenetFrames(segs, false);
    const positions = [], uvs = [], indices = [];

    const p0 = curve.getPointAt(0), p1 = curve.getPointAt(1);
    positions.push(p0.x, p0.y, p0.z); uvs.push(0.5, 0);

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const c = curve.getPointAt(t);
      const env = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92 + 0.14);
      const w = (widthStart + (widthEnd - widthStart) * t) * Math.max(0.18, env);
      const h = w * thickRatio;

      const rad = c.clone().normalize();
      const tang = frames.tangents[i];
      const side = new THREE.Vector3().crossVectors(tang, rad).normalize();
      if (side.lengthSq() < 0.01) side.copy(frames.normals[i]);
      const outN = new THREE.Vector3().crossVectors(side, tang).normalize();

      for (let j = 0; j < radSegs; j++) {
        const a = (j / radSegs) * Math.PI * 2;
        const ridge = 1.0 + 0.08 * Math.cos(a * 3);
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
    return m;
  }

  function makeAnatomicalHairline(frontPhi, sidePhi, earLift, backPhi) {
    return (az) => {
      const ca = Math.cos(az);
      const tBack = (1 - ca) * 0.5;
      let phi = frontPhi + (backPhi - frontPhi) * Math.pow(tBack, 1.12);
      const absAz = Math.abs(Math.atan2(Math.sin(az), Math.cos(az)));
      const temple = Math.exp(-Math.pow((absAz - 0.62) / 0.25, 2));
      phi -= temple * 0.065;
      const earArch = Math.exp(-Math.pow((absAz - 1.58) / 0.24, 2));
      const sideburn = Math.exp(-Math.pow((absAz - 1.18) / 0.16, 2));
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
      // MODERN BARBER TAPER FADE: Ultra-clean crown blend (zero detached top ridge!), silky textured front lift!
      group.add(buildSculptedHairShell({
        partAngle: -0.56,
        hairlinePhiFn: makeAnatomicalHairline(0.90, 0.58, 0.20, 2.16),
        volumeFn: (az, t) => {
          const isTop = Math.exp(-Math.pow(t / 0.58, 2));
          const isSide = Math.abs(Math.sin(az));
          const isBack = Math.max(0, -Math.cos(az));
          const frontLift = Math.pow(Math.max(0, Math.cos(az - 0.16)), 1.35) * Math.exp(-Math.pow((t - 0.42) / 0.34, 2));
          return 0.011 + 0.025 * isTop + 0.020 * frontLift + 0.005 * isBack * (1.0 - t * 0.6) - 0.003 * isSide * t;
        },
        strandFreq: 36, strandAmp: 0.0024, clumpFreq: 13, clumpAmp: 0.0034, sweepTwist: 0.34
      }, material));

    } else if (styleId === 'spiky_hero') {
      // TEXTURED MODERN QUIFF: Sweeping layered volume locks blended smoothly into crown
      group.add(buildSculptedHairShell({
        partAngle: -0.62,
        hairlinePhiFn: makeAnatomicalHairline(0.88, 0.58, 0.20, 2.16),
        volumeFn: (az, t) => {
          const topLift = Math.exp(-Math.pow(t / 0.56, 2));
          const isBack = Math.max(0, -Math.cos(az));
          const quiff = Math.pow(Math.max(0, Math.cos(az - 0.18)), 1.3) * Math.exp(-Math.pow((t - 0.38) / 0.36, 2));
          return 0.011 + 0.025 * topLift + 0.036 * quiff + 0.005 * isBack * (1.0 - t * 0.6);
        },
        strandFreq: 30, strandAmp: 0.0030, clumpFreq: 12, clumpAmp: 0.0048, sweepTwist: 0.42
      }, material));
      addRibbonLock(group, material, [[-0.055, 0.156, 0.080], [-0.012, 0.202, 0.098], [0.048, 0.204, 0.045]], 0.036, 0.015, 0.44);
      addRibbonLock(group, material, [[-0.005, 0.158, 0.092], [0.034, 0.200, 0.090], [0.076, 0.180, 0.035]], 0.032, 0.014, 0.44);

    } else if (styleId === 'wavy_medium') {
      // CLASSIC GENTLEMAN SIDE-PART: Deep side part + sweeping sculpted temple wave
      group.add(buildSculptedHairShell({
        partAngle: -0.64,
        hairlinePhiFn: makeAnatomicalHairline(0.90, 0.70, 0.12, 2.12),
        volumeFn: (az, t) => {
          const crown = Math.exp(-Math.pow(t / 0.65, 2));
          const sweepRight = Math.max(0, Math.sin(az + 0.6)) * Math.exp(-Math.pow((t - 0.42) / 0.38, 2));
          const sideFull = (1.0 - Math.max(0, Math.cos(az)) * 0.60) * Math.sin(t * Math.PI);
          return 0.011 + 0.023 * crown + 0.021 * sweepRight + 0.016 * sideFull;
        },
        strandFreq: 32, strandAmp: 0.0030, clumpFreq: 11, clumpAmp: 0.0044, sweepTwist: 0.38
      }, material));
      addRibbonLock(group, material, [[-0.060, 0.156, 0.078], [0.015, 0.178, 0.104], [0.088, 0.145, 0.076], [0.118, 0.095, 0.035]], 0.036, 0.014, 0.40);

    } else if (styleId === 'slick_back') {
      // NEW: SLICKED-BACK EXECUTIVE / BOSS — swept back combed ridges from forehead to nape!
      group.add(buildSculptedHairShell({
        partAngle: null,
        hairlinePhiFn: makeAnatomicalHairline(0.87, 0.62, 0.16, 2.18),
        volumeFn: (az, t) => {
          const frontWave = Math.pow(Math.max(0, Math.cos(az)), 1.2) * Math.exp(-Math.pow((t - 0.46) / 0.32, 2));
          const crownSweep = Math.exp(-Math.pow(t / 0.68, 2));
          const backTuck = Math.max(0, -Math.cos(az)) * Math.sin(t * Math.PI);
          return 0.010 + 0.026 * crownSweep + 0.024 * frontWave + 0.012 * backTuck;
        },
        strandFreq: 40, strandAmp: 0.0034, clumpFreq: 14, clumpAmp: 0.0042, sweepTwist: 0.0
      }, material));

    } else if (styleId === 'long_straight') {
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
      group.add(buildSculptedHairShell({
        partAngle: null,
        hairlinePhiFn: makeAnatomicalHairline(0.90, 0.40, 0.18, 2.00),
        volumeFn: (az, t) => 0.010 + 0.012 * Math.exp(-Math.pow(t / 0.65, 2)),
        strandFreq: 42, strandAmp: 0.0022, clumpFreq: 16, clumpAmp: 0.0018, sweepTwist: 0.0
      }, material));
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.012, 14, 28), material);
      band.position.set(0, 0.112, -0.152); band.rotation.x = 0.62; band.name = 'zone_hair';
      group.add(band);
      addRibbonLock(group, material, [[0, 0.112, -0.152], [0, 0.148, -0.228], [0, 0.035, -0.268], [0, -0.115, -0.245], [0, -0.245, -0.205]], 0.062, 0.022, 0.72);
      addRibbonLock(group, material, [[-0.020, 0.108, -0.156], [-0.046, 0.082, -0.225], [-0.055, -0.055, -0.238], [-0.042, -0.190, -0.210]], 0.040, 0.016, 0.65);
      addRibbonLock(group, material, [[0.020, 0.108, -0.156], [0.046, 0.082, -0.225], [0.055, -0.055, -0.238], [0.042, -0.190, -0.210]], 0.040, 0.016, 0.65);

    } else if (styleId === 'curly_afro') {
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

    } else if (styleId === 'wedding_bun') {
      // ELEGANT BRIDAL CHIGNON BUN: Smooth swept crown + braided sculpted bun + soft temple curls (0 open edges!)
      group.add(buildSculptedHairShell({
        partAngle: 0.0,
        hairlinePhiFn: makeAnatomicalHairline(0.90, 0.44, 0.14, 2.04),
        volumeFn: (az, t) => 0.012 + 0.015 * Math.exp(-Math.pow(t / 0.62, 2)),
        strandFreq: 40, strandAmp: 0.0024, clumpFreq: 14, clumpAmp: 0.0024, sweepTwist: 0.0
      }, material));
      const bunCore = new THREE.Mesh(new THREE.SphereGeometry(0.086, 26, 20), material);
      bunCore.scale.set(1.12, 0.92, 0.88);
      bunCore.position.set(0, 0.095, -0.176);
      bunCore.name = 'zone_hair'; bunCore.castShadow = true; bunCore.receiveShadow = true;
      const bunBraid = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.022, 14, 32), material);
      bunBraid.position.set(0, 0.095, -0.158);
      bunBraid.name = 'zone_hair'; bunBraid.castShadow = true;
      group.add(bunCore, bunBraid);
      // Soft symmetrical face-framing romantic wisps
      for (const s of [-1, 1]) {
        addRibbonLock(group, material, [[s * 0.022, 0.152, 0.104], [s * 0.098, 0.102, 0.106], [s * 0.132, 0.018, 0.074], [s * 0.118, -0.048, 0.056]], 0.024, 0.011, 0.42);
      }

    } else if (styleId === 'twin_braids') {
      // CUTE TWIN BRAIDS: Center-parted shell + twin scalloped braided plaits (100% solid & printable, 0 open edges!)
      group.add(buildSculptedHairShell({
        partAngle: 0.0,
        hairlinePhiFn: makeAnatomicalHairline(0.92, 0.46, 0.10, 2.06),
        volumeFn: (az, t) => 0.012 + 0.016 * Math.exp(-Math.pow(t / 0.64, 2)),
        strandFreq: 36, strandAmp: 0.0026, clumpFreq: 14, clumpAmp: 0.0032, sweepTwist: 0.10
      }, material));
      for (const s of [-1, 1]) {
        // Core braid spine
        addRibbonLock(group, material, [
          [s * 0.122, 0.020, -0.032],
          [s * 0.146, -0.068, -0.004],
          [s * 0.142, -0.168, 0.026],
          [s * 0.130, -0.258, 0.048]
        ], 0.034, 0.018, 0.78);
        // Sculpted interlocking braid chevrons along the plait
        for (let k = 0; k < 6; k++) {
          const t = k / 5;
          const bx = s * (0.136 + Math.sin(t * Math.PI) * 0.014);
          const by = -0.035 - t * 0.195;
          const bz = -0.012 + t * 0.055;
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.029 * (1 - t * 0.30), 14, 12), material);
          bead.scale.set(1.0, 0.78, 0.92);
          bead.position.set(bx, by, bz);
          bead.name = 'zone_hair'; bead.castShadow = true;
          group.add(bead);
        }
      }

    } else if (styleId === 'glam_waves') {
      // HOLLYWOOD GALA WAVES: Deep side-parted voluminous cascading S-waves!
      group.add(buildSculptedHairShell({
        uSegs: 96, vSegs: 44,
        doubleWalled: true,
        partAngle: -0.58,
        hairlinePhiFn: makeAnatomicalHairline(0.90, 0.42, 0.0, 2.04),
        volumeFn: (az, t) => {
          const isBackOrSide = Math.max(0, 1.0 - Math.pow(Math.max(0, Math.cos(az)), 1.5));
          const waveLift = 0.012 * Math.sin(t * Math.PI * 3.0 + az * 2);
          return 0.016 + 0.020 * Math.exp(-Math.pow(t / 0.62, 2)) + (0.022 + waveLift) * isBackOrSide * t;
        },
        lengthDropFn: (az, t) => {
          if (t < 0.44) return [0, 0, 0];
          const dt = (t - 0.44) / 0.56;
          const openFront = Math.max(0, 1.0 - Math.pow(Math.max(0, Math.cos(az)), 1.25));
          const flow = Math.pow(dt, 1.25) * openFront;
          const sWave = 0.016 * Math.sin(dt * Math.PI * 3.0) * openFront;
          return [Math.sin(az) * (0.036 * flow + sWave), -0.25 * flow, Math.cos(az) * 0.032 * flow - 0.020 * flow];
        },
        strandFreq: 36, strandAmp: 0.0034, clumpFreq: 12, clumpAmp: 0.0052, sweepTwist: 0.24
      }, material));
      addRibbonLock(group, material, [[-0.056, 0.156, 0.088], [0.026, 0.172, 0.112], [0.116, 0.105, 0.098], [0.146, -0.028, 0.084], [0.152, -0.175, 0.062]], 0.036, 0.015, 0.42);
      addRibbonLock(group, material, [[-0.064, 0.145, 0.086], [-0.124, 0.062, 0.092], [-0.146, -0.065, 0.078], [-0.148, -0.190, 0.058]], 0.030, 0.014, 0.40);
    }

    return group;
  }

  // ==========================================================================
  // ULTRA-REAL ANATOMICAL 3D BEARD SHELL BUILDER (hugs exact jawline & chin, 0 open edges!)
  // ==========================================================================
  function buildBeardShell(opts, material) {
    const {
      arcSpan = Math.PI * 1.16,
      uSegs = 48,
      vSegs = 18,
      yTopCenter = -0.066,
      cheekLift = 0.048,
      yBotCenter = -0.168,
      yBotSideLift = 0.056,
      thickBase = 0.009,
      thickMid = 0.015,
      grooveFreq = 26,
      grooveAmp = 0.0024,
      mouthClear = true
    } = opts;

    const pos = [], uvs = [], idx = [];
    // Bottom inner closing center tucked cleanly inside chin
    pos.push(0, (yBotCenter + yTopCenter) * 0.55, 0.062); uvs.push(0.5, 1.0);

    for (let j = 0; j <= vSegs; j++) {
      const tv = j / vSegs;
      for (let i = 0; i < uSegs; i++) {
        const tu = i / (uSegs - 1);
        const a = (tu - 0.5) * arcSpan;
        const ca = Math.cos(a), sa = Math.sin(a);
        const absSa = Math.abs(sa);
        const yTop = yTopCenter + absSa * cheekLift;
        const yBot = yBotCenter + absSa * yBotSideLift;
        const y = yTop + (yBot - yTop) * tv;

        // Soft feathered edge taper along cheeks & chin tip so beard melts seamlessly into face!
        const edgeFadeU = Math.sin(tu * Math.PI);
        const edgeFadeV = Math.sin(tv * Math.PI);
        const thick = (thickBase + thickMid * edgeFadeV * (0.55 + 0.45 * ca)) * (0.35 + 0.65 * Math.pow(edgeFadeU, 0.55));
        const groove = grooveAmp * Math.sin(a * grooveFreq + tv * 1.5) * edgeFadeV * edgeFadeU;

        // Match anatomical jaw curve cleanly (widest at cheeks, tapering smoothly toward chin!)
        const jawY = Math.max(0, Math.min(1, (-y - 0.02) / 0.16));
        const smoothJaw = 0.5 - 0.5 * Math.cos(jawY * Math.PI * 0.88);
        const baseRx = 0.135 * (1.0 - 0.26 * smoothJaw);
        const baseRz = 0.146 * (1.0 - 0.12 * smoothJaw);

        const rx = baseRx + thick + groove;
        const rz = baseRz + thick + groove;
        const mouthPush = (mouthClear && Math.abs(a) < 0.34 && tv < 0.38)
          ? -0.017 * (1 - Math.abs(a) / 0.34) * (1 - tv / 0.38)
          : 0;

        pos.push(sa * rx, y, ca * (rz + mouthPush));
        uvs.push(tu, tv);
      }
    }

    const capTop = pos.length / 3;
    pos.push(0, yTopCenter - 0.02, 0.035); uvs.push(0.5, 0);

    for (let j = 0; j < vSegs; j++) {
      const r0 = 1 + j * uSegs, r1 = 1 + (j + 1) * uSegs;
      for (let i = 0; i < uSegs - 1; i++) {
        idx.push(r0 + i, r1 + i, r0 + i + 1, r0 + i + 1, r1 + i, r1 + i + 1);
      }
    }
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
    bMesh.name = 'zone_beard'; bMesh.castShadow = true; bMesh.receiveShadow = true;
    return bMesh;
  }

  function addSculptedMustache(group, material, widthScale = 1.0, droop = 0.016, full = 0.014) {
    // Twin symmetrical tapered mustache wings curving cleanly over upper lip!
    for (const s of [-1, 1]) {
      addRibbonLock(group, material, [
        [0, -0.056, 0.146],
        [s * 0.018 * widthScale, -0.058, 0.143],
        [s * 0.036 * widthScale, -0.064 - droop * 0.45, 0.132],
        [s * 0.050 * widthScale, -0.072 - droop, 0.118]
      ], full, full * 0.48, 0.52, 'zone_beard', 14, 10);
    }
  }

  function buildBeard(styleId, material) {
    const group = new THREE.Group();
    group.name = 'beard_group';
    if (!styleId || styleId === 'none') return group;
    applyHairMaterialEnhancement(material);

    if (styleId === 'stubble') {
      // Short Tailored Barber Stubble / 5-Day Boxed Beard hugging jaw closely!
      group.add(buildBeardShell({
        arcSpan: Math.PI * 1.12, yTopCenter: -0.068, cheekLift: 0.044,
        yBotCenter: -0.158, yBotSideLift: 0.052, thickBase: 0.005, thickMid: 0.007,
        grooveFreq: 34, grooveAmp: 0.0014
      }, material));
      addSculptedMustache(group, material, 0.92, 0.012, 0.011);

    } else if (styleId === 'goatee') {
      // Realistic Van Dyke / Tailored Chin Goatee (flush contoured chin patch + soul patch + mustache!)
      group.add(buildBeardShell({
        arcSpan: Math.PI * 0.52, uSegs: 30, vSegs: 14,
        yTopCenter: -0.088, cheekLift: 0.012, yBotCenter: -0.172, yBotSideLift: 0.022,
        thickBase: 0.007, thickMid: 0.014, grooveFreq: 32, grooveAmp: 0.0020, mouthClear: false
      }, material));
      // Subtle soul patch right under lower lip
      addRibbonLock(group, material, [[0, -0.086, 0.136], [0, -0.104, 0.134]], 0.011, 0.008, 0.48, 'zone_beard', 8, 8);
      addSculptedMustache(group, material, 0.96, 0.018, 0.013);

    } else if (styleId === 'mustache') {
      // Refined Gentleman / Chevron Handlebar Mustache
      addSculptedMustache(group, material, 1.14, 0.018, 0.017);

    } else if (styleId === 'full_beard') {
      // Modern Barber Sculpted Full Beard
      group.add(buildBeardShell({
        arcSpan: Math.PI * 1.18, yTopCenter: -0.062, cheekLift: 0.050,
        yBotCenter: -0.180, yBotSideLift: 0.064, thickBase: 0.009, thickMid: 0.018,
        grooveFreq: 26, grooveAmp: 0.0026
      }, material));
      addSculptedMustache(group, material, 1.05, 0.018, 0.016);

    } else if (styleId === 'royal_beard') {
      // Epic Viking / Royal Full Sculpted Beard with cascading chin locks!
      group.add(buildBeardShell({
        arcSpan: Math.PI * 1.22, uSegs: 52, vSegs: 22,
        yTopCenter: -0.058, cheekLift: 0.054, yBotCenter: -0.238, yBotSideLift: 0.095,
        thickBase: 0.011, thickMid: 0.025, grooveFreq: 24, grooveAmp: 0.0034
      }, material));
      addSculptedMustache(group, material, 1.16, 0.026, 0.019);
      addRibbonLock(group, material, [[-0.032, -0.155, 0.128], [-0.026, -0.215, 0.120], [-0.012, -0.258, 0.102]], 0.024, 0.010, 0.55, 'zone_beard');
      addRibbonLock(group, material, [[0.032, -0.155, 0.128], [0.026, -0.215, 0.120], [0.012, -0.258, 0.102]], 0.024, 0.010, 0.55, 'zone_beard');
      addRibbonLock(group, material, [[0, -0.158, 0.134], [0, -0.225, 0.125], [0, -0.272, 0.106]], 0.028, 0.012, 0.55, 'zone_beard');
    }

    return group;
  }

  // ==========================================================================
  // ULTRA-REAL COLLECTOR HEAD ACCESSORIES (8 STYLES — ALL 0 OPEN EDGES!)
  // ==========================================================================
  function makeRoundedFrameShape(w, h, rTop, rBot) {
    // Classic Wayfarer / Designer eyeglass outer contour (CCW)
    const hw = w / 2, hh = h / 2;
    const pts = [
      [-hw + rTop, hh], [hw - rTop, hh],
      [hw, hh - rTop], [hw * 0.92, -hh + rBot],
      [hw * 0.92 - rBot, -hh], [-hw * 0.92 + rBot, -hh],
      [-hw * 0.92, -hh + rBot], [-hw, hh - rTop]
    ];
    const sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();
    return sh;
  }

  function makeTeardropLensShape(side, scale = 1.0) {
    // Authentic Aviator teardrop silhouette (strictly CCW)
    const pts = [];
    const steps = 28;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      let x = Math.cos(a) * 0.036 * scale;
      let y = Math.sin(a) * 0.027 * scale;
      // Classic aviator outer-bottom teardrop flare!
      if (y < 0) {
        const drop = (-y / (0.027 * scale));
        y -= drop * 0.008 * scale * (0.5 + 0.5 * side * Math.cos(a));
        x += side * drop * 0.005 * scale;
      } else {
        y *= 0.82; // flatter top brow line
      }
      pts.push([x, y]);
    }
    const sh = new THREE.Shape();
    pts.forEach((p, i) => { if (i === 0) sh.moveTo(p[0], p[1]); else sh.lineTo(p[0], p[1]); });
    sh.closePath();
    return { sh, pts };
  }

  function buildCurvedVisorShell(rX, rZ, arcHalf, yTop, yBot, thick, mat, zoneName) {
    // Closed curved wrap-around tactical shield shell (0 open edges!)
    const uSegs = 28, vSegs = 8;
    const pos = [], idx = [];
    const pushGrid = (isInner) => {
      const base = pos.length / 3;
      for (let j = 0; j <= vSegs; j++) {
        const tv = j / vSegs;
        for (let i = 0; i <= uSegs; i++) {
          const tu = i / uSegs;
          const a = (tu - 0.5) * 2 * arcHalf;
          // Sleek V-tapered tactical visor silhouette (dips over nose bridge, sweeps sharp at temples!)
          const noseDip = Math.exp(-Math.pow(a / 0.25, 2)) * 0.008;
          const sideTaper = Math.pow(Math.abs(a) / arcHalf, 2) * 0.012;
          const y0 = yTop - sideTaper * 0.4;
          const y1 = yBot + noseDip + sideTaper;
          const y = y0 + (y1 - y0) * tv;
          const radOff = isInner ? -thick : 0;
          const rx = rX + radOff;
          const rz = rZ + radOff + 0.006 * Math.sin(tv * Math.PI);
          pos.push(Math.sin(a) * rx, y, Math.cos(a) * rz);
        }
      }
      return base;
    };
    const outB = pushGrid(false);
    const inB = pushGrid(true);
    const cols = uSegs + 1;
    // Outer face
    for (let j = 0; j < vSegs; j++) {
      for (let i = 0; i < uSegs; i++) {
        const a = outB + j * cols + i, b = a + 1, c = a + cols, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    // Inner face (reversed winding)
    for (let j = 0; j < vSegs; j++) {
      for (let i = 0; i < uSegs; i++) {
        const a = inB + j * cols + i, b = a + 1, c = a + cols, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    // Top & bottom rim walls
    for (let i = 0; i < uSegs; i++) {
      const ot0 = outB + i, ot1 = ot0 + 1, it0 = inB + i, it1 = it0 + 1;
      idx.push(ot0, ot1, it0, ot1, it1, it0);
      const ob0 = outB + vSegs * cols + i, ob1 = ob0 + 1, ib0 = inB + vSegs * cols + i, ib1 = ib0 + 1;
      idx.push(ob0, ib0, ob1, ob1, ib0, ib1);
    }
    // Left & right temple end caps
    for (let j = 0; j < vSegs; j++) {
      const ol0 = outB + j * cols, ol1 = ol0 + cols, il0 = inB + j * cols, il1 = il0 + cols;
      idx.push(ol0, il0, ol1, ol1, il0, il1);
      const or0 = outB + j * cols + uSegs, or1 = or0 + cols, ir0 = inB + j * cols + uSegs, ir1 = ir0 + cols;
      idx.push(or0, or1, ir0, or1, ir1, ir0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.name = zoneName; m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  function buildAccessories(activeSet, accentMat, secondaryMat) {
    const group = new THREE.Group();
    group.name = 'accessories_group';
    if (!activeSet || activeSet.size === 0) return group;

    const addM = (parent, geo, mat, name, pos, rot, sc) => {
      const m = new THREE.Mesh(geo, mat);
      m.name = name; m.castShadow = true; m.receiveShadow = true;
      if (pos) m.position.set(...pos);
      if (rot) m.rotation.set(...rot);
      if (sc) m.scale.set(...sc);
      parent.add(m);
      return m;
    };

    // 1. ULTRA-REAL DESIGNER WAYFARER GLASSES (sculpted trapezoidal frames + keyhole bridge + curved ear temples!)
    if (activeSet.has('glasses_classic')) {
      const g = new THREE.Group();
      for (const s of [-1, 1]) {
        const frameSh = makeRoundedFrameShape(0.072, 0.052, 0.010, 0.016);
        const holeSh = makeRoundedFrameShape(0.056, 0.036, 0.008, 0.012);
        const hPts = holeSh.getPoints(16).reverse();
        const holePath = new THREE.Path();
        hPts.forEach((p, idx) => { if (idx === 0) holePath.moveTo(p.x, p.y); else holePath.lineTo(p.x, p.y); });
        holePath.closePath();
        frameSh.holes.push(holePath);

        const fGeo = new THREE.ExtrudeGeometry(frameSh, { depth: 0.009, bevelEnabled: true, bevelThickness: 0.0018, bevelSize: 0.0015, bevelSegments: 2 });
        fGeo.translate(0, 0, -0.0045);
        addM(g, fGeo, secondaryMat, 'zone_acc_main', [s * 0.049, 0.020, 0.146], [0, -s * 0.14, 0]);

        // Metallic temple hinge accent stud
        addM(g, new THREE.BoxGeometry(0.010, 0.007, 0.011), accentMat, 'zone_acc_accent', [s * 0.084, 0.036, 0.139], [0, -s * 0.14, 0]);

        // Anatomically curved temple arm wrapping cleanly behind ear!
        addRibbonLock(g, secondaryMat, [
          [s * 0.084, 0.036, 0.138],
          [s * 0.128, 0.034, 0.078],
          [s * 0.139, 0.030, 0.008],
          [s * 0.136, 0.010, -0.034]
        ], 0.0065, 0.0055, 0.65, 'zone_acc_main', 14, 8);
      }
      // Sculpted arched keyhole bridge
      addRibbonLock(g, secondaryMat, [[-0.015, 0.028, 0.150], [0, 0.033, 0.154], [0.015, 0.028, 0.150]], 0.0065, 0.0065, 0.72, 'zone_acc_main', 10, 8);
      group.add(g);
    }

    // 2. NEW: ICONIC AVIATOR SUNGLASSES (teardrop shaded lenses + sleek double-bridge metallic frame!)
    if (activeSet.has('sunglasses_aviator')) {
      const g = new THREE.Group();
      for (const s of [-1, 1]) {
        const { sh, pts } = makeTeardropLensShape(s, 1.06);
        // Solid shaded lens disc
        const lGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: false });
        lGeo.translate(0, 0, -0.0025);
        addM(g, lGeo, secondaryMat, 'zone_acc_main', [s * 0.048, 0.017, 0.147], [0.04, -s * 0.16, 0]);

        // Metallic aviator wire rim around teardrop lens!
        const rimSh = makeTeardropLensShape(s, 1.15).sh;
        const innerHole = new THREE.Path();
        [...pts].reverse().forEach((p, idx) => { if (idx === 0) innerHole.moveTo(p[0], p[1]); else innerHole.lineTo(p[0], p[1]); });
        innerHole.closePath();
        rimSh.holes.push(innerHole);
        const rGeo = new THREE.ExtrudeGeometry(rimSh, { depth: 0.008, bevelEnabled: false });
        rGeo.translate(0, 0, -0.004);
        addM(g, rGeo, accentMat, 'zone_acc_accent', [s * 0.048, 0.017, 0.147], [0.04, -s * 0.16, 0]);

        // Sleek metal aviator temple arm
        addRibbonLock(g, accentMat, [
          [s * 0.088, 0.028, 0.136],
          [s * 0.130, 0.028, 0.072],
          [s * 0.139, 0.024, 0.005],
          [s * 0.135, 0.004, -0.036]
        ], 0.0045, 0.0042, 0.85, 'zone_acc_accent', 14, 8);
      }
      // Iconic double brow bar + nose bridge
      addRibbonLock(g, accentMat, [[-0.042, 0.039, 0.148], [0, 0.043, 0.155], [0.042, 0.039, 0.148]], 0.0042, 0.0042, 0.90, 'zone_acc_accent', 10, 8);
      addRibbonLock(g, accentMat, [[-0.015, 0.024, 0.151], [0, 0.028, 0.156], [0.015, 0.024, 0.151]], 0.0040, 0.0040, 0.90, 'zone_acc_accent', 10, 8);
      group.add(g);
    }

    // 3. ULTRA-REAL TACTICAL CYBER VISOR (sculpted wrap-around armored shield + glowing optic bar + temple housings!)
    if (activeSet.has('glasses_visor')) {
      const g = new THREE.Group();
      // Main curved dark-visor shield hugging brow & eyes cleanly (zero donut!)
      g.add(buildCurvedVisorShell(0.148, 0.164, 1.18, 0.052, -0.006, 0.011, secondaryMat, 'zone_acc_main'));
      // Glowing upper & lower armored scan rails in accent filament
      g.add(buildCurvedVisorShell(0.152, 0.168, 1.12, 0.056, 0.044, 0.007, accentMat, 'zone_acc_accent'));
      g.add(buildCurvedVisorShell(0.151, 0.167, 0.92, 0.024, 0.016, 0.006, accentMat, 'zone_acc_accent'));
      // Twin tech temple sensor pods + rear band
      for (const s of [-1, 1]) {
        addM(g, new THREE.BoxGeometry(0.026, 0.040, 0.058), secondaryMat, 'zone_acc_main', [s * 0.144, 0.026, 0.036]);
        addM(g, new THREE.CylinderGeometry(0.012, 0.012, 0.030, 14), accentMat, 'zone_acc_accent', [s * 0.148, 0.026, 0.044], [0, 0, Math.PI / 2]);
      }
      group.add(g);
    }

    // 4. ULTRA-REAL ROYAL JEWELED CROWN (beaded double circlet + 8 sculpted Gothic spires + faceted crown jewels!)
    if (activeSet.has('crown_mini')) {
      const g = new THREE.Group();
      const baseY = 0.148;
      // Solid sculpted circlet wall (double-beaded top & bottom rims!)
      addM(g, new THREE.TorusGeometry(0.128, 0.011, 14, 40), accentMat, 'zone_acc_accent', [0, baseY, -0.008], [Math.PI / 2, 0, 0]);
      addM(g, new THREE.TorusGeometry(0.132, 0.008, 12, 40), accentMat, 'zone_acc_accent', [0, baseY + 0.028, -0.008], [Math.PI / 2, 0, 0]);
      // Closed circlet collar band via annular ring (0 open edges!)
      const cSh = new THREE.Shape(); cSh.absarc(0, 0, 0.132, 0, Math.PI * 2, false);
      const cHole = new THREE.Path(); cHole.absarc(0, 0, 0.118, 0, Math.PI * 2, true);
      cSh.holes.push(cHole);
      const cGeo = new THREE.ExtrudeGeometry(cSh, { depth: 0.034, bevelEnabled: false, curveSegments: 36 });
      cGeo.rotateX(Math.PI / 2);
      addM(g, cGeo, accentMat, 'zone_acc_accent', [0, baseY + 0.030, -0.008]);

      // 8 sculpted royal arches/spires with crowning pearls + alternating inlaid faceted jewels!
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 2;
        const isFront = Math.sin(a) > 0.85;
        const spireH = isFront ? 0.088 : (i % 2 === 0 ? 0.068 : 0.052);
        const cx = Math.cos(a) * 0.126, cz = Math.sin(a) * 0.126 - 0.008;
        addM(g, new THREE.ConeGeometry(isFront ? 0.022 : 0.017, spireH, 6), accentMat, 'zone_acc_accent', [cx, baseY + 0.028 + spireH * 0.46, cz]);
        // Royal pearl finial perched on spire tip
        addM(g, new THREE.SphereGeometry(isFront ? 0.012 : 0.0085, 12, 10), secondaryMat, 'zone_acc_main', [cx, baseY + 0.030 + spireH * 0.94, cz]);
        // Embedded faceted octagon gemstone on circlet!
        const gemX = Math.cos(a) * 0.136, gemZ = Math.sin(a) * 0.136 - 0.008;
        addM(g, new THREE.OctahedronGeometry(isFront ? 0.014 : 0.010, 0), secondaryMat, 'zone_acc_main', [gemX, baseY + 0.014, gemZ], [0, -a, 0], [0.65, 1.15, 0.65]);
      }
      group.add(g);
    }

    // 5. ULTRA-REAL PRO ESPORTS HEADSET (padded headband + metal yokes + oval memory-foam earcups + boom mic w/ foam!)
    if (activeSet.has('gaming_headset')) {
      const g = new THREE.Group();
      // Outer sleek headband arch
      addRibbonLock(g, secondaryMat, [
        [-0.158, 0.025, -0.010], [-0.154, 0.125, -0.010], [-0.095, 0.196, -0.010],
        [0, 0.214, -0.010], [0.095, 0.196, -0.010], [0.154, 0.125, -0.010], [0.158, 0.025, -0.010]
      ], 0.024, 0.024, 0.46, 'zone_acc_main', 26, 12);
      // Inner soft headband cushion pad
      addRibbonLock(g, accentMat, [
        [-0.088, 0.184, -0.010], [0, 0.200, -0.010], [0.088, 0.184, -0.010]
      ], 0.020, 0.020, 0.55, 'zone_acc_accent', 14, 10);

      for (const sx of [-1, 1]) {
        // Metallic yoke slider + oval memory-foam ear cushion + sculpted outer earcup + glowing LED ring!
        addM(g, new THREE.BoxGeometry(0.014, 0.044, 0.022), accentMat, 'zone_acc_accent', [sx * 0.156, 0.045, -0.010]);
        addM(g, new THREE.TorusGeometry(0.044, 0.016, 14, 28), secondaryMat, 'zone_acc_main', [sx * 0.142, -0.004, -0.010], [0, Math.PI / 2, 0], [1.18, 0.92, 1.0]);
        addM(g, new THREE.SphereGeometry(0.052, 22, 16), secondaryMat, 'zone_acc_main', [sx * 0.160, -0.004, -0.010], null, [0.46, 1.15, 0.92]);
        addM(g, new THREE.TorusGeometry(0.036, 0.006, 12, 28), accentMat, 'zone_acc_accent', [sx * 0.182, -0.004, -0.010], [0, Math.PI / 2, 0], [1.12, 0.88, 1.0]);
      }
      // Flexible gooseneck boom mic + textured oval foam pop filter
      addRibbonLock(g, secondaryMat, [
        [-0.162, -0.026, 0.004], [-0.145, -0.068, 0.075], [-0.086, -0.082, 0.142], [-0.048, -0.078, 0.162]
      ], 0.007, 0.006, 0.95, 'zone_acc_main', 16, 10);
      addM(g, new THREE.SphereGeometry(0.014, 14, 12), accentMat, 'zone_acc_accent', [-0.044, -0.077, 0.166], [0, 0.4, 0], [1.45, 0.85, 0.85]);
      group.add(g);
    }

    // 6. ULTRA-REAL 6-PANEL FITTED SPORT CAP (stitched crown dome + top button + REAL CURVED baseball visor bill!)
    if (activeSet.has('baseball_cap')) {
      const g = new THREE.Group();
      // Sculpted 6-panel crown shell hugging upper cranium cleanly
      const domeGeo = new THREE.SphereGeometry(0.156, 36, 22);
      const dp = domeGeo.attributes.position;
      for (let i = 0; i < dp.count; i++) {
        let vx = dp.getX(i), vy = dp.getY(i), vz = dp.getZ(i);
        if (vy < 0) vy *= 0.22; // flat clean cap sweatband hem!
        const ang = Math.atan2(vz, vx);
        // Subtle 6-panel structured stitching ribs!
        const panelSeam = 1.0 + 0.012 * Math.pow(Math.abs(Math.cos(ang * 3)), 6) * Math.max(0, vy / 0.156);
        dp.setXYZ(i, vx * 1.02 * panelSeam, vy * 0.82, vz * 1.08 * panelSeam);
      }
      domeGeo.computeVertexNormals();
      addM(g, domeGeo, secondaryMat, 'zone_acc_main', [0, 0.074, -0.012]);
      // Classic cap top squatchee button + sweatband contrast rim
      addM(g, new THREE.SphereGeometry(0.014, 14, 10), accentMat, 'zone_acc_accent', [0, 0.204, -0.012], null, [1.0, 0.45, 1.0]);
      addM(g, new THREE.TorusGeometry(0.154, 0.008, 10, 40), accentMat, 'zone_acc_accent', [0, 0.072, -0.012], [Math.PI / 2, 0, 0], [1.02, 1.08, 1.0]);

      // GENUINE CURVED-ARCH BASEBALL CAP VISOR BILL (curves downward at sides like a real fitted cap! 0 open edges!)
      const billGeo = new THREE.CylinderGeometry(0.132, 0.138, 0.013, 32, 4);
      const bp = billGeo.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        let bx = bp.getX(i), by = bp.getY(i), bz = bp.getZ(i);
        // Stretch forward & arch gently down at left/right edges!
        bz *= 1.18;
        const archDrop = -Math.pow(bx / 0.135, 2) * 0.026;
        const tipSlope = -Math.max(0, bz / 0.16) * 0.012;
        bp.setXYZ(i, bx * 0.96, by + archDrop + tipSlope, bz);
      }
      billGeo.computeVertexNormals();
      addM(g, billGeo, accentMat, 'zone_acc_accent', [0, 0.076, 0.095], [0.06, 0, 0]);
      group.add(g);
    }

    // 7. NEW: CLASSIC PINCHED-CROWN FEDORA HAT (creased crown + swept brim + contrast hatband!)
    if (activeSet.has('classic_fedora')) {
      const g = new THREE.Group();
      // Pinched-crown fedora body (subtle center dent + front side pinches!)
      const crownGeo = new THREE.CylinderGeometry(0.122, 0.152, 0.128, 36, 6);
      const cp = crownGeo.attributes.position;
      for (let i = 0; i < cp.count; i++) {
        let x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
        const topFrac = Math.max(0, (y + 0.064) / 0.128);
        // Authentic center crown crease + twin front pinches!
        if (topFrac > 0.72) {
          const crease = Math.exp(-Math.pow(x / 0.042, 2)) * 0.024 * ((topFrac - 0.72) / 0.28);
          y -= crease;
        }
        if (z > 0.03 && topFrac > 0.35 && Math.abs(x) > 0.005) {
          const pinch = Math.exp(-Math.pow((Math.abs(x) - 0.075) / 0.036, 2)) * Math.sin(topFrac * Math.PI) * 0.018;
          x -= (x > 0 ? 1 : -1) * pinch;
        }
        cp.setXYZ(i, x * 1.0, y, z * 1.12);
      }
      crownGeo.computeVertexNormals();
      addM(g, crownGeo, secondaryMat, 'zone_acc_main', [0, 0.158, -0.010]);
      // Contrasting satin ribbon hatband
      addM(g, new THREE.CylinderGeometry(0.148, 0.153, 0.028, 36), accentMat, 'zone_acc_accent', [0, 0.112, -0.010], null, [1.01, 1.0, 1.13]);

      // Swept fedora brim (dipped smoothly in front, elegantly snapped up at back!)
      const brimGeo = new THREE.CylinderGeometry(0.228, 0.232, 0.011, 44, 4);
      const brp = brimGeo.attributes.position;
      for (let i = 0; i < brp.count; i++) {
        let bx = brp.getX(i), by = brp.getY(i), bz = brp.getZ(i);
        const rNorm = Math.min(1, Math.hypot(bx, bz) / 0.23);
        const snapWave = (-bz * 0.14 + Math.pow(bx / 0.23, 2) * 0.012) * rNorm;
        brp.setXYZ(i, bx * 0.98, by + snapWave, bz * 1.12);
      }
      brimGeo.computeVertexNormals();
      addM(g, brimGeo, secondaryMat, 'zone_acc_main', [0, 0.098, -0.010]);
      group.add(g);
    }

    // 8. ULTRA-REAL IMPERIAL LAUREL WREATH (twin curved stem branches + 32 overlapping double-row sculpted leaves!)
    if (activeSet.has('laurel_wreath')) {
      const g = new THREE.Group();
      const leafGeo = new THREE.SphereGeometry(0.020, 12, 10);
      leafGeo.scale(0.46, 1.55, 0.22);

      for (const side of [-1, 1]) {
        // Curved stem branch hugging temple from forehead to back!
        const stemPts = [];
        for (let k = 0; k <= 8; k++) {
          const t = k / 8;
          const a = side * (0.22 + t * 2.55);
          stemPts.push([Math.sin(a) * 0.150, 0.088 + (1 - t) * 0.042, Math.cos(a) * 0.156 - 0.010]);
        }
        addRibbonLock(g, accentMat, stemPts, 0.006, 0.0045, 0.85, 'zone_acc_accent', 16, 8);

        // Double-row overlapping classical Roman leaves (16 leaves per side!)
        for (let i = 0; i < 8; i++) {
          const t = i / 7;
          const a = side * (0.26 + t * 2.45);
          const bx = Math.sin(a) * 0.154, by = 0.090 + (1 - t) * 0.042, bz = Math.cos(a) * 0.160 - 0.010;
          for (const row of [-1, 1]) {
            const leaf = new THREE.Mesh(leafGeo, accentMat);
            leaf.position.set(bx, by + row * 0.013, bz);
            leaf.rotation.set(0.28 + row * 0.18, a, side * (0.42 + row * 0.34));
            leaf.name = 'zone_acc_accent'; leaf.castShadow = true;
            g.add(leaf);
          }
        }
      }
      // Imperial front apex medallion clasp joining both branches!
      addM(g, new THREE.OctahedronGeometry(0.018, 0), secondaryMat, 'zone_acc_main', [0, 0.130, 0.150], null, [1.1, 1.1, 0.55]);
      group.add(g);
    }

    // 9. BRIDAL PRINCESS TIARA (sweeping front diadem band + 7 jeweled crystal spires — 0 open edges!)
    if (activeSet.has('bridal_tiara')) {
      const g = new THREE.Group();
      const bandPts = [];
      for (let i = 0; i <= 14; i++) {
        const a = -1.45 + (i / 14) * 2.90;
        bandPts.push([Math.sin(a) * 0.146, 0.125 + Math.cos(a * 0.8) * 0.022, Math.cos(a) * 0.154 - 0.008]);
      }
      addRibbonLock(g, accentMat, bandPts, 0.010, 0.010, 0.72, 'zone_acc_accent', 22, 10);
      for (let k = -3; k <= 3; k++) {
        const a = k * 0.34;
        const h = 0.078 - Math.abs(k) * 0.015;
        const x = Math.sin(a) * 0.146, y = 0.134 + Math.cos(a * 0.8) * 0.018, z = Math.cos(a) * 0.154 - 0.008;
        addM(g, new THREE.ConeGeometry(0.014 - Math.abs(k) * 0.0015, h, 6), accentMat, 'zone_acc_accent', [x, y + h * 0.45, z], [-0.14, 0, -a * 0.25]);
        addM(g, new THREE.OctahedronGeometry(k === 0 ? 0.016 : 0.009, 0), secondaryMat, 'zone_acc_main', [x, y + h * 0.92, z + 0.004]);
      }
      group.add(g);
    }

    // 10. MASTER CHEF TOQUE HAT (crisp headband + sculpted pleated puffy crown — 0 open edges!)
    if (activeSet.has('chef_toque')) {
      const g = new THREE.Group();
      // Crisp cylindrical chef band
      addM(g, new THREE.CylinderGeometry(0.148, 0.144, 0.095, 36), secondaryMat, 'zone_acc_main', [0, 0.158, -0.010], null, [1.0, 1.0, 1.08]);
      addM(g, new THREE.TorusGeometry(0.146, 0.009, 10, 36), accentMat, 'zone_acc_accent', [0, 0.114, -0.010], [Math.PI / 2, 0, 0], [1.0, 1.08, 1.0]);
      // Sculpted billowing chef pleats (8 overlapping cloud puffs + central dome!)
      addM(g, new THREE.SphereGeometry(0.152, 28, 20), secondaryMat, 'zone_acc_main', [0, 0.258, -0.010], null, [1.06, 0.78, 1.10]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addM(g, new THREE.SphereGeometry(0.088, 18, 14), secondaryMat, 'zone_acc_main',
          [Math.cos(a) * 0.096, 0.246, Math.sin(a) * 0.102 - 0.010], null, [0.95, 1.05, 0.95]);
      }
      group.add(g);
    }

    // 11. FRONTIER COWBOY HAT (authentic Cattleman creased crown + side-curled wide western brim + hatband — 0 open edges!)
    if (activeSet.has('cowboy_hat')) {
      const g = new THREE.Group();
      const crownGeo = new THREE.CylinderGeometry(0.125, 0.154, 0.145, 36, 6);
      const cp = crownGeo.attributes.position;
      for (let i = 0; i < cp.count; i++) {
        let x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
        const topFrac = Math.max(0, (y + 0.0725) / 0.145);
        if (topFrac > 0.65) {
          // Deep Cattleman center crease!
          y -= Math.exp(-Math.pow(x / 0.048, 2)) * 0.032 * ((topFrac - 0.65) / 0.35);
        }
        cp.setXYZ(i, x * 1.0, y, z * 1.14);
      }
      crownGeo.computeVertexNormals();
      addM(g, crownGeo, secondaryMat, 'zone_acc_main', [0, 0.168, -0.010]);
      // Braided leather hatband + brass side buckle
      addM(g, new THREE.CylinderGeometry(0.152, 0.156, 0.026, 36), accentMat, 'zone_acc_accent', [0, 0.114, -0.010], null, [1.01, 1.0, 1.15]);
      // Authentic Cowboy wide brim curling gracefully UP at left/right sides and dipping front/back!
      const brimGeo = new THREE.CylinderGeometry(0.278, 0.282, 0.013, 48, 6);
      const bp = brimGeo.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        let bx = bp.getX(i), by = bp.getY(i), bz = bp.getZ(i);
        const sideCurl = Math.pow(bx / 0.278, 2) * 0.078;
        const frontDip = -Math.pow(bz / 0.278, 2) * 0.024;
        bp.setXYZ(i, bx * 0.96, by + sideCurl + frontDip, bz * 1.12);
      }
      brimGeo.computeVertexNormals();
      addM(g, brimGeo, secondaryMat, 'zone_acc_main', [0, 0.098, -0.010]);
      group.add(g);
    }

    // 12. PIRATE CAPTAIN TRICORN HAT (3-cornered upturned historical brim + bold gold trim — 0 open edges!)
    if (activeSet.has('pirate_tricorn')) {
      const g = new THREE.Group();
      addM(g, new THREE.SphereGeometry(0.150, 32, 20), secondaryMat, 'zone_acc_main', [0, 0.112, -0.010], null, [1.02, 0.85, 1.08]);
      const triBrim = new THREE.CylinderGeometry(0.265, 0.270, 0.014, 54, 6);
      const tp = triBrim.attributes.position;
      for (let i = 0; i < tp.count; i++) {
        let bx = tp.getX(i), by = tp.getY(i), bz = tp.getZ(i);
        const r = Math.hypot(bx, bz);
        const ang = Math.atan2(bz, bx);
        const rNorm = Math.min(1, r / 0.27);
        // Classic 3-lobe tricorn modulation (pointed front + 2 rear corners, sides folded sharply upward!)
        const triScale = 1.0 + 0.12 * Math.sin(ang * 3);
        const foldUp = Math.pow(rNorm, 1.8) * (0.045 + 0.055 * (0.5 - 0.5 * Math.sin(ang * 3)));
        tp.setXYZ(i, bx * triScale, by + foldUp, bz * triScale);
      }
      triBrim.computeVertexNormals();
      addM(g, triBrim, secondaryMat, 'zone_acc_main', [0, 0.104, -0.010]);
      // Gold captain trim band + side cockade rosette
      addM(g, new THREE.TorusGeometry(0.154, 0.010, 10, 36), accentMat, 'zone_acc_accent', [0, 0.122, -0.010], [Math.PI / 2, 0, 0], [1.02, 1.08, 1.0]);
      addM(g, new THREE.CylinderGeometry(0.026, 0.026, 0.014, 16), accentMat, 'zone_acc_accent', [0.154, 0.145, 0.045], [0, 0, Math.PI / 2]);
      group.add(g);
    }

    // 13. PARTY HEART GLASSES (twin sculpted heart frames + bridge & curved ear temples — 0 open edges!)
    if (activeSet.has('heart_glasses')) {
      const g = new THREE.Group();
      const makeHeartShape = (sc) => {
        const sh = new THREE.Shape();
        const steps = 32;
        for (let i = 0; i <= steps; i++) {
          const t = (1 - i / steps) * Math.PI * 2;
          const hx = (16 * Math.pow(Math.sin(t), 3)) / 16 * sc;
          const hy = ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16) * sc;
          if (i === 0) sh.moveTo(hx, hy); else sh.lineTo(hx, hy);
        }
        sh.closePath();
        return sh;
      };
      for (const s of [-1, 1]) {
        const outer = makeHeartShape(0.040);
        const inner = makeHeartShape(0.028);
        const hole = new THREE.Path();
        inner.getPoints(28).reverse().forEach((p, idx) => { if (idx === 0) hole.moveTo(p.x, p.y); else hole.lineTo(p.x, p.y); });
        hole.closePath();
        outer.holes.push(hole);
        const hGeo = new THREE.ExtrudeGeometry(outer, { depth: 0.009, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0014, bevelSegments: 2 });
        hGeo.translate(0, 0, -0.0045);
        addM(g, hGeo, accentMat, 'zone_acc_accent', [s * 0.049, 0.020, 0.147], [0, -s * 0.14, 0]);
        addRibbonLock(g, accentMat, [
          [s * 0.086, 0.032, 0.138], [s * 0.128, 0.032, 0.076], [s * 0.139, 0.028, 0.008], [s * 0.135, 0.008, -0.034]
        ], 0.0055, 0.0050, 0.72, 'zone_acc_accent', 12, 8);
      }
      addRibbonLock(g, accentMat, [[-0.015, 0.028, 0.150], [0, 0.032, 0.155], [0.015, 0.028, 0.150]], 0.0055, 0.0055, 0.78, 'zone_acc_accent', 8, 8);
      group.add(g);
    }

    // 14. RETRO ROUND GLASSES (iconic vintage circular rims + bridge & curved ear temples — 0 open edges!)
    if (activeSet.has('round_retro')) {
      const g = new THREE.Group();
      for (const s of [-1, 1]) {
        addM(g, new THREE.TorusGeometry(0.032, 0.0055, 12, 32), accentMat, 'zone_acc_accent', [s * 0.048, 0.020, 0.147], [0, -s * 0.14, 0]);
        addRibbonLock(g, accentMat, [
          [s * 0.080, 0.026, 0.140], [s * 0.128, 0.028, 0.076], [s * 0.139, 0.025, 0.008], [s * 0.135, 0.005, -0.035]
        ], 0.0046, 0.0044, 0.85, 'zone_acc_accent', 12, 8);
      }
      addRibbonLock(g, accentMat, [[-0.016, 0.024, 0.151], [0, 0.029, 0.156], [0.016, 0.024, 0.151]], 0.0046, 0.0046, 0.85, 'zone_acc_accent', 8, 8);
      group.add(g);
    }

    return group;
  }

  return { HAIR_STYLES, BEARD_STYLES, ACCESSORIES, buildHair, buildBeard, buildAccessories };
})();
