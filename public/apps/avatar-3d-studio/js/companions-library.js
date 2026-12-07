/**
 * Avatar 3D Studio — v11.0 Ultra-Realistic 24 HD Watertight Companions Library
 * ---------------------------------------------------------------------------
 * 100% Local Browser • 0 Open Edges Guaranteed (Manifold Closed Solids!)
 * 5 Categories (Animals, Sport & Music, Gifts, Sci-Fi & Fantasy, Lifestyle)
 * Supports Natural Photorealistic Colors OR Avatar-Matched Bambu AMS Colors,
 * plus Custom Imported .GLB/.STL Companions & Dual-Different Placement!
 */
window.AvatarCompanions = (function () {
  const COMPANION_CATEGORIES = [
    { id: 'all', label: { en: 'All (24)', fr: 'Tous (24)' } },
    { id: 'animals', label: { en: '🐾 Pets', fr: '🐾 Animaux' } },
    { id: 'sport', label: { en: '🏆 Sport', fr: '🏆 Sport' } },
    { id: 'gifts', label: { en: '🎉 Gifts', fr: '🎉 Cadeaux' } },
    { id: 'scifi', label: { en: '🚀 Sci-Fi', fr: '🚀 Sci-Fi' } },
    { id: 'lifestyle', label: { en: '💼 Pro', fr: '💼 Style' } }
  ];

  const COMPANION_CATALOG = [
    { id: 'none', cat: 'all', label: { en: 'None', fr: 'Aucun' } },
    // 1. ANIMALS (6)
    { id: 'pet_dog', cat: 'animals', label: { en: '🐕 Golden Dog', fr: '🐕 Golden Chien' } },
    { id: 'pet_frenchie', cat: 'animals', label: { en: '🐶 Frenchie', fr: '🐶 Bouledogue' } },
    { id: 'pet_cat', cat: 'animals', label: { en: '🐈 Cute Cat', fr: '🐈 Chat HD' } },
    { id: 'pet_bunny', cat: 'animals', label: { en: '🐇 Bunny', fr: '🐇 Lapin 3D' } },
    { id: 'pet_owl', cat: 'animals', label: { en: '🦉 Wise Owl', fr: '🦉 Chouette' } },
    { id: 'pet_dragon', cat: 'animals', label: { en: '🐉 Baby Dragon', fr: '🐉 Bébé Dragon' } },
    // 2. SPORT & MUSIC (5)
    { id: 'trophy_cup', cat: 'sport', label: { en: '🏆 Trophy Cup', fr: '🏆 Coupe HD' } },
    { id: 'soccer_ball', cat: 'sport', label: { en: '⚽ Soccer Ball', fr: '⚽ Ballon Foot' } },
    { id: 'basketball_pro', cat: 'sport', label: { en: '🏀 Basketball', fr: '🏀 Basket Pro' } },
    { id: 'electric_guitar', cat: 'sport', label: { en: '🎸 Guitar', fr: '🎸 Guitare' } },
    { id: 'gaming_controller', cat: 'sport', label: { en: '🎮 Gamepad', fr: '🎮 Manette Pro' } },
    // 3. GIFTS & CELEBRATION (5)
    { id: 'gift_cake', cat: 'gifts', label: { en: '🎂 2-Tier Cake', fr: '🎂 Gâteau Fête' } },
    { id: 'gift_box', cat: 'gifts', label: { en: '🎁 Gift & Bow', fr: '🎁 Cadeau Ruban' } },
    { id: 'rose_bouquet', cat: 'gifts', label: { en: '🌹 Roses & Heart', fr: '🌹 Roses & Cœur' } },
    { id: 'teddy_bear', cat: 'gifts', label: { en: '🧸 Teddy Bear', fr: '🧸 Ours Peluche' } },
    { id: 'giant_number', cat: 'gifts', label: { en: '🔢 Giant 3D #', fr: '🔢 Chiffre Géant' } },
    // 4. SCI-FI & FANTASY (4)
    { id: 'cyber_drone', cat: 'scifi', label: { en: '🤖 Cyber Drone', fr: '🤖 Drone Cyber' } },
    { id: 'alien_crystals', cat: 'scifi', label: { en: '💎 Crystals', fr: '💎 Cristaux' } },
    { id: 'space_rocket', cat: 'scifi', label: { en: '🚀 Rocket', fr: '🚀 Fusée 3D' } },
    { id: 'epic_sword_shield', cat: 'scifi', label: { en: '⚔️ Sword & Shield', fr: '⚔️ Épée & Écu' } },
    // 5. LIFESTYLE & OCCASIONS (4)
    { id: 'retro_robot', cat: 'lifestyle', label: { en: '🦾 Retro Bot', fr: '🦾 Robot Rétro' } },
    { id: 'vintage_camera', cat: 'lifestyle', label: { en: '📷 Pro Camera', fr: '📷 Appareil Photo' } },
    { id: 'champagne_set', cat: 'lifestyle', label: { en: '🍾 Champagne', fr: '🍾 Champagne Duo' } },
    { id: 'grad_books', cat: 'lifestyle', label: { en: '🎓 Books & Globe', fr: '🎓 Livres & Globe' } }
  ];

  // =========================================================================
  // WATERTIGHT GEOMETRY KERNELS (STRICT 0 OPEN EDGES MANIFOLD SOLIDS!)
  // =========================================================================
  /**
   * Closed Solid of Revolution: pts = [[r0, y0], [r1, y1], ...].
   * Automatically seals exact bottom pole (0, y0) and top pole (0, yN) -> 0 open edges!
   */
  function buildClosedLathe(pts, segs = 32) {
    const clean = pts.filter((p) => Array.isArray(p) && p.length >= 2);
    const rings = [];
    for (let i = 0; i < clean.length; i++) {
      const r = Math.max(0, clean[i][0]);
      const y = clean[i][1];
      if (r > 1e-5) rings.push([r, y]);
    }
    if (rings.length < 2) return new THREE.SphereGeometry(0.05, 16, 12);

    const yBot = clean[0][1];
    const yTop = clean[clean.length - 1][1];
    const positions = [];
    const indices = [];

    // Vertex 0: exact bottom center pole
    positions.push(0, yBot, 0);
    for (let k = 0; k < rings.length; k++) {
      const [r, y] = rings[k];
      for (let j = 0; j < segs; j++) {
        const a = (j / segs) * Math.PI * 2;
        positions.push(Math.cos(a) * r, y, -Math.sin(a) * r);
      }
    }
    const topIdx = positions.length / 3;
    positions.push(0, yTop, 0);

    // Bottom fan cap (outward normal -Y)
    for (let j = 0; j < segs; j++) {
      const jn = (j + 1) % segs;
      indices.push(0, 1 + jn, 1 + j);
    }
    // Side wall rings (outward normal +R)
    for (let k = 0; k < rings.length - 1; k++) {
      const rA = 1 + k * segs;
      const rB = 1 + (k + 1) * segs;
      for (let j = 0; j < segs; j++) {
        const jn = (j + 1) % segs;
        indices.push(rA + j, rA + jn, rB + jn, rA + j, rB + jn, rB + j);
      }
    }
    // Top fan cap (outward normal +Y)
    const lastR = 1 + (rings.length - 1) * segs;
    for (let j = 0; j < segs; j++) {
      const jn = (j + 1) % segs;
      indices.push(lastR + j, lastR + jn, topIdx);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Closed Tapered Organic Tube along CatmullRomCurve3 with variable radius rFn(t) -> 0 open edges!
   */
  function buildTaperedTube(ptsArr, rFn, segs = 22, radSegs = 12) {
    const curve = new THREE.CatmullRomCurve3(ptsArr.map((p) => new THREE.Vector3(...p)));
    const frames = curve.computeFrenetFrames(segs, false);
    const positions = [];
    const indices = [];
    const p0 = curve.getPointAt(0);
    const p1 = curve.getPointAt(1);
    positions.push(p0.x, p0.y, p0.z);

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const c = curve.getPointAt(t);
      const rad = Math.max(0.0025, typeof rFn === 'function' ? rFn(t) : Number(rFn) || 0.02);
      const N = frames.normals[i];
      const B = frames.binormals[i];
      for (let j = 0; j < radSegs; j++) {
        const a = (j / radSegs) * Math.PI * 2;
        const ca = Math.cos(a) * rad;
        const sa = Math.sin(a) * rad;
        positions.push(
          c.x + N.x * ca + B.x * sa,
          c.y + N.y * ca + B.y * sa,
          c.z + N.z * ca + B.z * sa
        );
      }
    }
    const endIdx = positions.length / 3;
    positions.push(p1.x, p1.y, p1.z);

    for (let j = 0; j < radSegs; j++) indices.push(0, 1 + ((j + 1) % radSegs), 1 + j);
    for (let i = 0; i < segs; i++) {
      const r0 = 1 + i * radSegs;
      const r1 = 1 + (i + 1) * radSegs;
      for (let j = 0; j < radSegs; j++) {
        const jn = (j + 1) % radSegs;
        indices.push(r0 + j, r0 + jn, r1 + j, r0 + jn, r1 + jn, r1 + j);
      }
    }
    const lastR = 1 + segs * radSegs;
    for (let j = 0; j < radSegs; j++) indices.push(endIdx, lastR + j, lastR + ((j + 1) % radSegs));

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function buildBeveledBox(w, h, d, r = 0.015, bevel = 0.006) {
    const cr = Math.min(r, w * 0.42, h * 0.42);
    const sh = new THREE.Shape();
    const hw = w / 2, hh = h / 2;
    sh.moveTo(-hw + cr, -hh);
    sh.lineTo(hw - cr, -hh);
    sh.quadraticCurveTo(hw, -hh, hw, -hh + cr);
    sh.lineTo(hw, hh - cr);
    sh.quadraticCurveTo(hw, hh, hw - cr, hh);
    sh.lineTo(-hw + cr, hh);
    sh.quadraticCurveTo(-hw, hh, -hw, hh - cr);
    sh.lineTo(-hw, -hh + cr);
    sh.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
    const b = Math.min(bevel, d * 0.35, cr * 0.8);
    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: Math.max(0.004, d - b * 2),
      bevelEnabled: b > 0.0005,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 2,
      curveSegments: 10
    });
    geo.center();
    return geo;
  }

  // =========================================================================
  // MATERIAL FACTORY (NATURAL PHOTOREALISTIC COLORS <-> AVATAR AMS SYNC)
  // =========================================================================
  function createMaterialHelper(colorMode, baseMat, accentMat, secondaryMat, textMat) {
    const naturalCache = new Map();
    const isNatural = colorMode !== 'ams';

    const getMat = (zone, natHex, rough = 0.46, metal = 0.08) => {
      if (!isNatural) {
        if (zone === 'base') return baseMat;
        if (zone === 'accent') return accentMat;
        if (zone === 'text') return textMat;
        return secondaryMat;
      }
      const key = `${natHex}_${rough}_${metal}`;
      if (!naturalCache.has(key)) {
        const m = new THREE.MeshStandardMaterial({
          color: new THREE.Color(natHex).convertSRGBToLinear(),
          roughness: rough,
          metalness: metal
        });
        m.userData.isCompanionNaturalMat = true;
        m.userData.naturalColor = natHex;
        m.userData.naturalRoughness = rough;
        m.userData.naturalMetalness = metal;
        naturalCache.set(key, m);
      }
      return naturalCache.get(key);
    };

    return {
      isNatural,
      add(parent, geo, zone, natHex, pos, rot, sc, rough = 0.46, metal = 0.08) {
        const mat = getMat(zone, natHex, rough, metal);
        const m = new THREE.Mesh(geo, mat);
        m.name = `zone_${zone}`;
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData.isCompanionMesh = true;
        m.userData.companionZone = zone;
        m.userData.naturalColor = natHex;
        m.userData.naturalRoughness = rough;
        m.userData.naturalMetalness = metal;
        m.userData.amsColor = isNatural ? natHex : ('#' + mat.color.getHexString());
        if (pos) m.position.set(...pos);
        if (rot) m.rotation.set(...rot);
        if (sc) m.scale.set(...sc);
        parent.add(m);
        return m;
      }
    };
  }

  // =========================================================================
  // 24 HD WATERTIGHT COMPANION SCULPTORS (ALL GROUNDED AT y = 0, HEIGHT ~0.48-0.65)
  // =========================================================================
  function buildSingleCompanion(propId, customNumber, baseMat, accentMat, secondaryMat, textMat, colorMode = 'natural') {
    const g = new THREE.Group();
    g.name = `sidekick_${propId}`;
    const mh = createMaterialHelper(colorMode, baseMat, accentMat, secondaryMat, textMat);
    const M = (geo, zone, hex, pos, rot, sc, rough, metal) => mh.add(g, geo, zone, hex, pos, rot, sc, rough, metal);

    // -----------------------------------------------------------------------
    // 1. PETS & ANIMALS (6)
    // -----------------------------------------------------------------------
    if (propId === 'pet_dog') {
      // Sculpted Golden Retriever Puppy HD!
      const FUR = '#d99b52', CREAM = '#f3d5a5', NOSE = '#1c1917', COL = '#dc2626', GOLD = '#eab308', PINK = '#f472b6';
      // Organic sculpted chest & torso
      M(buildClosedLathe([[0, 0.01], [0.105, 0.03], [0.118, 0.09], [0.108, 0.17], [0.092, 0.24], [0.068, 0.29], [0, 0.31]], 28), 'secondary', FUR, [0, 0, -0.015], [0.12, 0, 0], [0.92, 1.0, 1.06], 0.62, 0.02);
      // Soft cream chest ruff
      M(new THREE.SphereGeometry(0.072, 20, 16), 'text', CREAM, [0, 0.20, 0.055], null, [0.85, 1.15, 0.72], 0.65, 0.02);
      // Seated haunches & hind paws
      for (const s of [-1, 1]) {
        M(new THREE.SphereGeometry(0.076, 18, 14), 'secondary', FUR, [s * 0.088, 0.085, -0.045], [0, 0, -s * 0.14], [0.76, 1.06, 1.18], 0.62, 0.02);
        M(new THREE.SphereGeometry(0.036, 14, 10), 'text', CREAM, [s * 0.092, 0.024, 0.032], null, [0.88, 0.58, 1.38], 0.62, 0.02);
        // Sculpted tapered foreleg + 3-toe paw
        M(buildTaperedTube([[s * 0.056, 0.22, 0.068], [s * 0.052, 0.12, 0.082], [s * 0.050, 0.030, 0.092]], (t) => 0.030 - 0.005 * t, 14, 12), 'secondary', FUR, null, null, null, 0.62, 0.02);
        M(new THREE.SphereGeometry(0.034, 14, 12), 'text', CREAM, [s * 0.050, 0.022, 0.108], null, [1.05, 0.62, 1.25], 0.62, 0.02);
        for (const td of [-0.016, 0, 0.016]) {
          M(new THREE.SphereGeometry(0.012, 10, 8), 'text', CREAM, [s * 0.050 + td, 0.015, 0.136], null, [0.85, 0.75, 1.15], 0.62, 0.02);
        }
      }
      // Collar + gold bone charm
      M(new THREE.TorusGeometry(0.070, 0.016, 14, 28), 'accent', COL, [0, 0.292, 0.028], [Math.PI / 2 + 0.18, 0, 0], null, 0.35, 0.15);
      M(new THREE.CylinderGeometry(0.010, 0.010, 0.034, 12), 'accent', GOLD, [0, 0.268, 0.104], [0, 0, Math.PI / 2], null, 0.22, 0.80);
      for (const s of [-1, 1]) M(new THREE.SphereGeometry(0.012, 10, 8), 'accent', GOLD, [s * 0.018, 0.268, 0.104], null, null, 0.22, 0.80);
      // Sculpted Puppy Head, Cranium, Muzzle Bridge, Cheeks & Happy Tongue
      M(new THREE.SphereGeometry(0.102, 26, 20), 'secondary', FUR, [0, 0.402, 0.048], null, [1.02, 0.96, 1.06], 0.60, 0.02);
      M(new THREE.SphereGeometry(0.054, 18, 14), 'text', CREAM, [0, 0.376, 0.136], null, [1.08, 0.76, 1.12], 0.60, 0.02);
      for (const s of [-1, 1]) {
        M(new THREE.SphereGeometry(0.032, 14, 12), 'text', CREAM, [s * 0.032, 0.365, 0.145], null, [1.05, 0.85, 0.95], 0.60, 0.02);
        // Sculpted droopy golden floppy ear
        M(buildTaperedTube([[s * 0.088, 0.445, 0.040], [s * 0.122, 0.388, 0.050], [s * 0.114, 0.322, 0.068]], (t) => 0.030 + 0.014 * Math.sin(t * Math.PI) - 0.008 * t, 14, 12), 'secondary', '#b87634', null, null, [0.75, 1.0, 1.15], 0.62, 0.02);
        // Expressive brow & glossy dark eyes + specular sparkle dot
        M(new THREE.SphereGeometry(0.019, 12, 10), 'secondary', FUR, [s * 0.042, 0.448, 0.128], null, [1.3, 0.6, 0.8], 0.60, 0.02);
        M(new THREE.SphereGeometry(0.015, 14, 12), 'base', NOSE, [s * 0.042, 0.422, 0.138], null, null, 0.12, 0.15);
        M(new THREE.SphereGeometry(0.005, 8, 8), 'text', '#ffffff', [s * 0.042 + 0.005, 0.428, 0.150], null, null, 0.1, 0.1);
      }
      // Glossy nose + happy pink tongue
      M(new THREE.SphereGeometry(0.022, 14, 12), 'base', NOSE, [0, 0.394, 0.188], null, [1.18, 0.82, 0.85], 0.18, 0.12);
      M(new THREE.SphereGeometry(0.016, 12, 10), 'accent', PINK, [0, 0.342, 0.165], [0.45, 0, 0], [0.85, 1.25, 0.55], 0.35, 0.05);
      // Plumed happy Golden tail
      M(buildTaperedTube([[0, 0.08, -0.105], [0, 0.17, -0.185], [0.02, 0.29, -0.165], [0.01, 0.35, -0.125]], (t) => 0.026 * (1 - 0.38 * t) + 0.008 * Math.sin(t * Math.PI), 18, 12), 'secondary', FUR, null, null, null, 0.62, 0.02);

    } else if (propId === 'pet_frenchie') {
      // Adorable Seated French Bulldog HD!
      const FAWN = '#d6b892', MASK = '#292524', PINK = '#f4a2a2', COL = '#2563eb', GOLD = '#facc15';
      M(buildClosedLathe([[0, 0.01], [0.115, 0.03], [0.128, 0.10], [0.122, 0.18], [0.105, 0.25], [0.078, 0.29], [0, 0.30]], 28), 'secondary', FAWN, [0, 0, -0.01], [0.08, 0, 0], [1.05, 0.96, 1.0], 0.58, 0.02);
      M(new THREE.SphereGeometry(0.082, 18, 14), 'text', '#f5ead6', [0, 0.18, 0.058], null, [0.95, 1.05, 0.65], 0.60, 0.02);
      for (const s of [-1, 1]) {
        M(new THREE.SphereGeometry(0.075, 16, 12), 'secondary', FAWN, [s * 0.095, 0.075, -0.035], null, [0.78, 1.0, 1.1], 0.58, 0.02);
        M(buildTaperedTube([[s * 0.072, 0.21, 0.068], [s * 0.076, 0.11, 0.078], [s * 0.068, 0.026, 0.088]], (t) => 0.034 - 0.004 * t, 12, 12), 'secondary', FAWN, null, null, null, 0.58, 0.02);
        M(new THREE.SphereGeometry(0.035, 14, 10), 'secondary', FAWN, [s * 0.068, 0.022, 0.102], null, [1.05, 0.62, 1.2], 0.58, 0.02);
      }
      // Studded harness collar
      M(new THREE.TorusGeometry(0.082, 0.017, 12, 26), 'accent', COL, [0, 0.278, 0.022], [Math.PI / 2 + 0.12, 0, 0], null, 0.34, 0.22);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        M(new THREE.SphereGeometry(0.009, 8, 8), 'accent', GOLD, [Math.sin(a) * 0.096, 0.276, 0.022 + Math.cos(a) * 0.096], null, null, 0.2, 0.85);
      }
      // Signature square Frenchie head + dark mask muzzle + HUGE bat ears!
      M(new THREE.SphereGeometry(0.108, 24, 20), 'secondary', FAWN, [0, 0.392, 0.038], null, [1.08, 0.94, 0.98], 0.56, 0.02);
      M(new THREE.SphereGeometry(0.056, 18, 14), 'base', MASK, [0, 0.365, 0.115], null, [1.22, 0.84, 0.80], 0.52, 0.03);
      M(new THREE.SphereGeometry(0.022, 12, 10), 'base', '#111827', [0, 0.382, 0.155], null, [1.2, 0.72, 0.65], 0.18, 0.1);
      // Iconic upright bat ears (beveled ExtrudeGeometry + pink inner recess!)
      const earSh = new THREE.Shape();
      earSh.moveTo(-0.034, 0);
      earSh.quadraticCurveTo(-0.046, 0.075, -0.018, 0.128);
      earSh.quadraticCurveTo(0, 0.145, 0.022, 0.125);
      earSh.quadraticCurveTo(0.044, 0.072, 0.034, 0);
      earSh.closePath();
      const earGeo = new THREE.ExtrudeGeometry(earSh, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 });
      earGeo.center();
      const innerEarGeo = new THREE.ExtrudeGeometry(earSh, { depth: 0.008, bevelEnabled: false });
      innerEarGeo.center();
      for (const s of [-1, 1]) {
        M(earGeo.clone(), 'base', MASK, [s * 0.084, 0.495, 0.028], [0.08, -s * 0.18, -s * 0.24], [1, 1, 1], 0.55, 0.02);
        M(innerEarGeo.clone(), 'accent', PINK, [s * 0.083, 0.492, 0.039], [0.08, -s * 0.18, -s * 0.24], [0.68, 0.74, 1], 0.55, 0.02);
        M(new THREE.SphereGeometry(0.017, 14, 12), 'base', '#0f172a', [s * 0.048, 0.408, 0.128], null, null, 0.1, 0.15);
        M(new THREE.SphereGeometry(0.005, 8, 8), 'text', '#ffffff', [s * 0.048 + 0.005, 0.414, 0.142], null, null, 0.1, 0.1);
      }
      M(new THREE.SphereGeometry(0.024, 12, 10), 'secondary', FAWN, [0, 0.075, -0.118], null, [0.9, 0.85, 1.1], 0.58, 0.02);

    } else if (propId === 'pet_cat') {
      // Sleek Graceful Seated Realistic Cat HD!
      const COAT = '#e7e5e4', PATCH = '#c27849', PINK = '#f472b6', EYE = '#10b981', COL = '#e11d48', GOLD = '#facc15';
      // Slender curved feline torso
      M(buildClosedLathe([[0, 0.008], [0.098, 0.025], [0.106, 0.09], [0.092, 0.17], [0.074, 0.245], [0.056, 0.295], [0, 0.305]], 32), 'secondary', COAT, [0, 0, -0.01], [0.06, 0, 0], [0.88, 1.02, 1.06], 0.56, 0.02);
      // Warm ginger/calico saddle patch on back
      M(new THREE.SphereGeometry(0.078, 18, 14), 'secondary', PATCH, [0.02, 0.12, -0.045], null, [0.95, 1.15, 0.85], 0.58, 0.02);
      for (const s of [-1, 1]) {
        M(new THREE.SphereGeometry(0.064, 16, 12), 'secondary', COAT, [s * 0.070, 0.072, -0.032], null, [0.70, 1.08, 1.15], 0.56, 0.02);
        // Slim graceful forelegs together
        M(buildTaperedTube([[s * 0.036, 0.22, 0.058], [s * 0.034, 0.11, 0.068], [s * 0.034, 0.024, 0.074]], (t) => 0.023 - 0.004 * t, 14, 12), 'secondary', COAT, null, null, null, 0.56, 0.02);
        M(new THREE.SphereGeometry(0.026, 14, 10), 'text', '#ffffff', [s * 0.034, 0.018, 0.088], null, [0.92, 0.62, 1.25], 0.56, 0.02);
      }
      // Velvet collar + gold bell
      M(new THREE.TorusGeometry(0.058, 0.013, 12, 26), 'accent', COL, [0, 0.290, 0.012], [Math.PI / 2 + 0.1, 0, 0], null, 0.32, 0.15);
      M(new THREE.SphereGeometry(0.018, 14, 12), 'accent', GOLD, [0, 0.272, 0.076], null, null, 0.18, 0.88);
      // Sculpted feline head, cheek pads, nose & pointed ears with pink inner shell
      M(new THREE.SphereGeometry(0.090, 26, 20), 'secondary', COAT, [0, 0.382, 0.025], null, [1.08, 0.94, 0.98], 0.54, 0.02);
      M(new THREE.SphereGeometry(0.062, 16, 14), 'secondary', PATCH, [-0.035, 0.415, 0.010], null, [0.95, 0.85, 0.95], 0.56, 0.02);
      for (const s of [-1, 1]) {
        M(new THREE.SphereGeometry(0.028, 12, 10), 'text', '#ffffff', [s * 0.026, 0.358, 0.098], null, [1.1, 0.82, 0.85], 0.54, 0.02);
        // Sculpted pointed cat ear + pink inner
        M(new THREE.ConeGeometry(0.036, 0.092, 16), 'secondary', s < 0 ? PATCH : COAT, [s * 0.060, 0.468, 0.018], [0.06, 0, -s * 0.26], [1.0, 1.0, 0.62], 0.56, 0.02);
        M(new THREE.ConeGeometry(0.022, 0.064, 12), 'accent', PINK, [s * 0.058, 0.462, 0.032], [0.06, 0, -s * 0.26], [1.0, 1.0, 0.45], 0.52, 0.02);
        // Emerald eyes + slit pupil + sparkle
        M(new THREE.SphereGeometry(0.016, 14, 12), 'accent', EYE, [s * 0.036, 0.392, 0.098], null, [1.15, 0.92, 0.72], 0.12, 0.15);
        M(new THREE.SphereGeometry(0.010, 10, 8), 'base', '#09090b', [s * 0.036, 0.392, 0.107], null, [0.45, 1.05, 0.5], 0.1, 0.1);
      }
      M(new THREE.SphereGeometry(0.013, 12, 10), 'accent', PINK, [0, 0.372, 0.114], null, [1.15, 0.78, 0.75], 0.35, 0.05);
      // Graceful S-curved plush kitty tail wrapping around side!
      M(buildTaperedTube([[0, 0.045, -0.09], [0.105, 0.065, -0.075], [0.145, 0.175, 0.015], [0.115, 0.305, 0.035], [0.088, 0.365, 0.010]], (t) => 0.024 - 0.005 * t, 24, 12), 'secondary', PATCH, null, null, null, 0.58, 0.02);

    } else if (propId === 'pet_bunny') {
      // Fluffy Seated Bunny HD!
      const FUR = '#f5f5f4', CREAM = '#fde68a', PINK = '#f9a8d4', EYE = '#1c1917';
      M(buildClosedLathe([[0, 0.008], [0.118, 0.03], [0.128, 0.11], [0.112, 0.20], [0.082, 0.27], [0, 0.29]], 30), 'secondary', FUR, [0, 0, -0.01], null, [0.95, 1.0, 1.06], 0.65, 0.02);
      M(new THREE.SphereGeometry(0.080, 18, 14), 'text', '#ffffff', [0, 0.14, 0.065], null, [0.90, 1.15, 0.65], 0.68, 0.02);
      for (const s of [-1, 1]) {
        M(new THREE.SphereGeometry(0.072, 16, 12), 'secondary', FUR, [s * 0.084, 0.078, -0.028], null, [0.74, 1.05, 1.18], 0.65, 0.02);
        M(new THREE.SphereGeometry(0.036, 14, 10), 'secondary', FUR, [s * 0.082, 0.022, 0.078], null, [0.82, 0.56, 1.75], 0.65, 0.02);
        M(new THREE.SphereGeometry(0.026, 12, 10), 'secondary', FUR, [s * 0.044, 0.175, 0.105], [0.4, 0, -s * 0.2], [0.85, 1.45, 0.85], 0.65, 0.02);
      }
      // Plump bunny head + chubby cheeks + twin long sculpted ears (one playfully tilted!)
      M(new THREE.SphereGeometry(0.095, 24, 20), 'secondary', FUR, [0, 0.355, 0.032], null, [1.08, 0.95, 1.02], 0.64, 0.02);
      for (const s of [-1, 1]) {
        M(new THREE.SphereGeometry(0.038, 14, 12), 'secondary', FUR, [s * 0.045, 0.332, 0.098], null, [1.05, 0.90, 0.88], 0.64, 0.02);
        M(new THREE.SphereGeometry(0.015, 12, 10), 'base', EYE, [s * 0.044, 0.372, 0.112], null, null, 0.12, 0.15);
        M(new THREE.SphereGeometry(0.005, 8, 8), 'text', '#ffffff', [s * 0.044 + 0.004, 0.378, 0.125], null, null, 0.1, 0.1);
      }
      M(new THREE.SphereGeometry(0.015, 12, 10), 'accent', PINK, [0, 0.348, 0.126], null, [1.15, 0.82, 0.72], 0.45, 0.04);
      // Left tall upright ear + Right playfully folded ear!
      M(buildTaperedTube([[-0.048, 0.425, 0.025], [-0.062, 0.525, 0.020], [-0.056, 0.615, 0.028]], (t) => 0.026 * Math.sin((t * 0.85 + 0.15) * Math.PI) + 0.008, 16, 12), 'secondary', FUR, null, null, [1.0, 1.0, 0.58], 0.65, 0.02);
      M(buildTaperedTube([[-0.048, 0.435, 0.036], [-0.060, 0.520, 0.032], [-0.056, 0.595, 0.038]], (t) => 0.014 * Math.sin((t * 0.85 + 0.15) * Math.PI) + 0.004, 14, 10), 'accent', PINK, null, null, [1.0, 1.0, 0.4], 0.55, 0.02);
      M(buildTaperedTube([[0.048, 0.425, 0.025], [0.068, 0.520, 0.030], [0.112, 0.555, 0.062], [0.132, 0.510, 0.088]], (t) => 0.025 * Math.sin((t * 0.85 + 0.15) * Math.PI) + 0.008, 18, 12), 'secondary', FUR, null, null, [1.0, 1.0, 0.62], 0.65, 0.02);
      // Big fluffy cotton ball tail + cute carrot/ribbon bow!
      M(new THREE.SphereGeometry(0.048, 16, 14), 'text', '#ffffff', [0, 0.082, -0.132], null, null, 0.72, 0.02);
      M(new THREE.TorusGeometry(0.064, 0.012, 10, 22), 'accent', CREAM, [0, 0.275, 0.022], [Math.PI / 2, 0, 0], null, 0.4, 0.1);

    } else if (propId === 'pet_owl') {
      // Wise Owl Perched on Sculpted Tree Stump!
      const WOOD = '#6b4423', BARK = '#4a2e16', FEATH = '#92623a', BELLY = '#f5e6cc', GOLD = '#f59e0b', DARK = '#1c1917';
      // Tree stump perch with flared root base
      M(buildClosedLathe([[0, 0], [0.145, 0.005], [0.115, 0.05], [0.095, 0.11], [0.102, 0.165], [0, 0.172]], 20), 'base', WOOD, [0, 0, 0], null, null, 0.80, 0.02);
      M(buildTaperedTube([[0.08, 0.10, 0], [0.145, 0.14, 0.02], [0.185, 0.185, 0.01]], (t) => 0.022 * (1 - 0.5 * t), 10, 10), 'base', BARK, null, null, null, 0.82, 0.02);
      // Plump feathered owl torso
      M(buildClosedLathe([[0, 0.17], [0.095, 0.20], [0.125, 0.28], [0.118, 0.37], [0.095, 0.44], [0, 0.46]], 28), 'secondary', FEATH, [0, 0, 0], null, [0.96, 1.0, 0.92], 0.65, 0.02);
      M(new THREE.SphereGeometry(0.088, 20, 16), 'text', BELLY, [0, 0.30, 0.042], null, [0.92, 1.25, 0.72], 0.68, 0.02);
      // Folded scalloped wings + grasping talons
      for (const s of [-1, 1]) {
        M(new THREE.SphereGeometry(0.072, 18, 14), 'secondary', '#6d4425', [s * 0.108, 0.31, -0.012], [0.15, 0, -s * 0.18], [0.46, 1.55, 1.05], 0.65, 0.02);
        for (const td of [-0.015, 0, 0.015]) {
          M(new THREE.CylinderGeometry(0.008, 0.006, 0.042, 8), 'accent', GOLD, [s * 0.045 + td, 0.178, 0.068], [Math.PI / 2.6, 0, 0], null, 0.45, 0.08);
        }
      }
      // Expressive round owl head, circular facial discs, big golden eyes, hooked beak & ear tufts
      M(new THREE.SphereGeometry(0.098, 24, 20), 'secondary', FEATH, [0, 0.485, 0.008], null, [1.08, 0.92, 0.96], 0.64, 0.02);
      for (const s of [-1, 1]) {
        M(new THREE.CylinderGeometry(0.044, 0.044, 0.022, 20), 'text', BELLY, [s * 0.042, 0.492, 0.086], [Math.PI / 2, 0, 0], null, 0.66, 0.02);
        M(new THREE.TorusGeometry(0.044, 0.008, 10, 20), 'secondary', '#5c381d', [s * 0.042, 0.492, 0.096], null, null, 0.65, 0.02);
        M(new THREE.SphereGeometry(0.026, 16, 12), 'accent', GOLD, [s * 0.042, 0.492, 0.095], null, [1, 1, 0.65], 0.15, 0.15);
        M(new THREE.SphereGeometry(0.015, 12, 10), 'base', DARK, [s * 0.042, 0.492, 0.107], null, [1, 1, 0.6], 0.08, 0.1);
        // Ear feather tufts
        M(new THREE.ConeGeometry(0.024, 0.075, 10), 'secondary', '#5c381d', [s * 0.078, 0.568, 0.018], [0.05, 0, -s * 0.45], [0.8, 1.0, 0.65], 0.65, 0.02);
      }
      M(new THREE.ConeGeometry(0.020, 0.052, 10), 'accent', GOLD, [0, 0.462, 0.118], [Math.PI * 0.72, 0, 0], null, 0.35, 0.12);
      M(new THREE.CylinderGeometry(0.042, 0.062, 0.095, 12), 'secondary', '#5c381d', [0, 0.195, -0.092], [-0.45, 0, 0], [1.2, 1.0, 0.45], 0.65, 0.02);

    } else if (propId === 'pet_dragon') {
      // Adorable Heroic Seated Baby Dragon HD!
      const SCALE = '#059669', BELLY = '#fde68a', WING = '#dc2626', HORN = '#f5f5f4', EYE = '#fbbf24';
      M(buildClosedLathe([[0, 0.01], [0.112, 0.03], [0.124, 0.10], [0.110, 0.19], [0.080, 0.26], [0, 0.28]], 26), 'secondary', SCALE, [0, 0, -0.01], null, [0.95, 1.0, 1.08], 0.42, 0.18);
      // 4 sculpted cream belly armor plates
      for (let i = 0; i < 4; i++) {
        M(new THREE.SphereGeometry(0.062 - i * 0.006, 16, 10), 'text', BELLY, [0, 0.075 + i * 0.046, 0.080 - i * 0.005], null, [1.0, 0.44, 0.55], 0.50, 0.05);
      }
      for (const s of [-1, 1]) {
        M(new THREE.SphereGeometry(0.068, 16, 12), 'secondary', SCALE, [s * 0.088, 0.075, -0.03], null, [0.78, 1.05, 1.15], 0.42, 0.18);
        M(new THREE.SphereGeometry(0.034, 12, 10), 'secondary', SCALE, [s * 0.090, 0.022, 0.055], null, [0.9, 0.6, 1.35], 0.42, 0.18);
        M(buildTaperedTube([[s * 0.068, 0.21, 0.045], [s * 0.078, 0.13, 0.082], [s * 0.064, 0.035, 0.098]], (t) => 0.025 - 0.004 * t, 12, 10), 'secondary', SCALE, null, null, null, 0.42, 0.18);
      }
      // Graceful curved dragon neck + snout + twin curved horns + spine spikes
      M(buildTaperedTube([[0, 0.24, 0.0], [0, 0.32, 0.015], [0, 0.39, 0.042]], (t) => 0.056 - 0.014 * t, 14, 14), 'secondary', SCALE, null, null, null, 0.42, 0.18);
      M(new THREE.SphereGeometry(0.086, 22, 18), 'secondary', SCALE, [0, 0.435, 0.055], null, [1.0, 0.92, 1.12], 0.40, 0.18);
      M(new THREE.SphereGeometry(0.054, 16, 14), 'secondary', SCALE, [0, 0.415, 0.138], null, [1.02, 0.72, 1.15], 0.40, 0.18);
      for (const s of [-1, 1]) {
        M(buildTaperedTube([[s * 0.048, 0.495, 0.035], [s * 0.076, 0.562, -0.010], [s * 0.086, 0.605, -0.048]], (t) => 0.020 * (1 - 0.78 * t), 12, 10), 'text', HORN, null, null, null, 0.35, 0.12);
        M(new THREE.SphereGeometry(0.017, 12, 10), 'accent', EYE, [s * 0.048, 0.452, 0.124], null, null, 0.14, 0.25);
        M(new THREE.SphereGeometry(0.009, 10, 8), 'base', '#09090b', [s * 0.048, 0.452, 0.136], null, [0.45, 1.0, 0.55], 0.1, 0.1);
      }
      // Dramatic twin folded dragon wings (ExtrudeGeometry!)
      const wSh = new THREE.Shape();
      wSh.moveTo(0, 0);
      wSh.lineTo(0.08, 0.14);
      wSh.lineTo(0.19, 0.18);
      wSh.quadraticCurveTo(0.16, 0.09, 0.18, 0.02);
      wSh.quadraticCurveTo(0.11, 0.05, 0.09, -0.03);
      wSh.quadraticCurveTo(0.04, 0.02, 0, -0.02);
      wSh.closePath();
      const wingGeo = new THREE.ExtrudeGeometry(wSh, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
      for (const s of [-1, 1]) {
        M(wingGeo.clone(), 'accent', WING, [s * 0.055, 0.25, -0.068], [0.18, s > 0 ? -0.58 : Math.PI + 0.58, 0], [1, 1, 1], 0.46, 0.12);
      }
      // Coiled dragon tail with spade tip + dorsal spine ridges
      M(buildTaperedTube([[0, 0.06, -0.095], [0.11, 0.05, -0.14], [0.18, 0.11, -0.07], [0.17, 0.20, 0.01]], (t) => 0.030 * (1 - 0.62 * t), 20, 12), 'secondary', SCALE, null, null, null, 0.42, 0.18);
      M(new THREE.ConeGeometry(0.032, 0.065, 4), 'accent', WING, [0.17, 0.228, 0.022], [0.35, 0, -0.2], [0.8, 1.0, 0.4], 0.40, 0.2);
      for (let i = 0; i < 4; i++) {
        M(new THREE.ConeGeometry(0.014, 0.036, 6), 'accent', WING, [0, 0.36 - i * 0.058, -0.065 - i * 0.014], [-1.2, 0, 0], null, 0.40, 0.2);
      }

    // -----------------------------------------------------------------------
    // 2. SPORT & MUSIC (5)
    // -----------------------------------------------------------------------
    } else if (propId === 'trophy_cup') {
      // Prestige Champion Trophy Cup HD!
      const GOLD = '#eab308', MARBLE = '#1e293b', TRIM = '#fef08a';
      M(buildClosedLathe([[0, 0], [0.145, 0], [0.142, 0.032], [0.126, 0.042], [0.122, 0.115], [0.105, 0.130], [0, 0.132]], 36), 'base', MARBLE, [0, 0, 0], null, null, 0.30, 0.28);
      // Front gold engraved nameplate on trophy base
      M(buildBeveledBox(0.115, 0.048, 0.016, 0.008, 0.003), 'accent', TRIM, [0, 0.078, 0.118], null, null, 0.20, 0.85);
      // Fluted neoclassical gold chalice stem + grand bowl
      M(buildClosedLathe([
        [0, 0.13], [0.088, 0.132], [0.068, 0.162], [0.042, 0.195], [0.056, 0.230],
        [0.038, 0.265], [0.064, 0.305], [0.118, 0.365], [0.144, 0.455],
        [0.156, 0.505], [0.144, 0.520], [0.124, 0.508], [0.095, 0.425], [0, 0.405]
      ], 40), 'accent', GOLD, [0, 0, 0], null, null, 0.18, 0.88);
      // Twin sculptural S-scroll handles
      for (const s of [-1, 1]) {
        M(buildTaperedTube([[s * 0.136, 0.485, 0], [s * 0.215, 0.475, 0], [s * 0.222, 0.385, 0], [s * 0.175, 0.325, 0], [s * 0.095, 0.312, 0]], (t) => 0.016 + 0.004 * Math.sin(t * Math.PI), 22, 12), 'accent', GOLD, null, null, null, 0.18, 0.88);
      }
      // Crown jewel victory star emblem floating cleanly on rim crest!
      M(new THREE.CylinderGeometry(0.012, 0.018, 0.11, 12), 'accent', GOLD, [0, 0.46, 0], null, null, 0.18, 0.88);
      M(new THREE.OctahedronGeometry(0.062, 0), 'accent', TRIM, [0, 0.565, 0], null, [1.0, 1.15, 0.42], 0.15, 0.90);

    } else if (propId === 'soccer_ball') {
      // Official 3D Championship Soccer Ball on Sculpted Pedestal Cradle!
      const WHITE = '#f8fafc', BLACK = '#111827', GOLD = '#eab308', BASE = '#1e293b';
      M(buildClosedLathe([[0, 0], [0.135, 0], [0.125, 0.032], [0.088, 0.055], [0.074, 0.115], [0.115, 0.155], [0.095, 0.165], [0, 0.135]], 32), 'base', BASE, [0, 0, 0], null, null, 0.35, 0.28);
      M(new THREE.TorusGeometry(0.084, 0.010, 10, 28), 'accent', GOLD, [0, 0.085, 0], [Math.PI / 2, 0, 0], null, 0.2, 0.85);
      // White spherical ball body
      const ballY = 0.295, ballR = 0.152;
      M(new THREE.SphereGeometry(ballR, 32, 24), 'text', WHITE, [0, ballY, 0], null, null, 0.38, 0.05);
      // 12 mathematically exact black pentagonal panels on icosahedron vertices!
      const phi = (1 + Math.sqrt(5)) / 2;
      const icoDirs = [
        [0, 1, phi], [0, -1, phi], [0, 1, -phi], [0, -1, -phi],
        [1, phi, 0], [-1, phi, 0], [1, -phi, 0], [-1, -phi, 0],
        [phi, 0, 1], [-phi, 0, 1], [phi, 0, -1], [-phi, 0, -1]
      ];
      const pentGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.022, 5);
      const upV = new THREE.Vector3(0, 1, 0);
      for (const d of icoDirs) {
        const dir = new THREE.Vector3(...d).normalize();
        const pm = mh.add(g, pentGeo.clone(), 'base', BLACK, [dir.x * (ballR - 0.004), ballY + dir.y * (ballR - 0.004), dir.z * (ballR - 0.004)], null, null, 0.42, 0.08);
        pm.quaternion.setFromUnitVectors(upV, dir);
      }

    } else if (propId === 'basketball_pro') {
      // Authentic Ribbed Pro Basketball on Athletic Trophy Stand!
      const BALL = '#ea580c', SEAM = '#18181b', GOLD = '#eab308', BASE = '#0f172a';
      M(buildClosedLathe([[0, 0], [0.132, 0], [0.118, 0.036], [0.068, 0.062], [0.058, 0.112], [0.105, 0.148], [0, 0.128]], 32), 'base', BASE, [0, 0, 0], null, null, 0.34, 0.30);
      M(new THREE.TorusGeometry(0.068, 0.010, 10, 28), 'accent', GOLD, [0, 0.085, 0], [Math.PI / 2, 0, 0], null, 0.2, 0.85);
      const ballY = 0.292, ballR = 0.152;
      M(new THREE.SphereGeometry(ballR, 32, 24), 'accent', BALL, [0, ballY, 0], null, null, 0.56, 0.04);
      // Black rubber seam ribs (equator + vertical meridian + twin side curved seams!)
      M(new THREE.TorusGeometry(ballR + 0.002, 0.0065, 8, 40), 'base', SEAM, [0, ballY, 0], [Math.PI / 2, 0, 0], null, 0.55, 0.05);
      M(new THREE.TorusGeometry(ballR + 0.002, 0.0065, 8, 40), 'base', SEAM, [0, ballY, 0], [0, 0, 0], null, 0.55, 0.05);
      for (const s of [-1, 1]) {
        M(new THREE.TorusGeometry(ballR * 0.72, 0.006, 8, 36), 'base', SEAM, [s * ballR * 0.70, ballY, 0], [0, Math.PI / 2, 0], null, 0.55, 0.05);
      }

    } else if (propId === 'electric_guitar') {
      // Sculpted Strat-Style Electric Guitar on A-Frame Display Stand!
      const BODY = '#b91c1c', GUARD = '#fef3c7', MAPLE = '#d6a36b', FRET = '#3f2a1d', CHROME = '#e2e8f0', STAND = '#1e293b';
      // Sturdy A-frame stand base grounded at y = 0
      M(buildBeveledBox(0.24, 0.026, 0.18, 0.014, 0.004), 'base', STAND, [0, 0.013, 0], null, null, 0.42, 0.45);
      for (const s of [-1, 1]) {
        M(new THREE.CylinderGeometry(0.011, 0.013, 0.28, 10), 'base', STAND, [s * 0.072, 0.145, -0.035], [0.22, 0, -s * 0.16], null, 0.40, 0.55);
      }
      const gGrp = new THREE.Group();
      gGrp.position.set(0, 0.052, 0.018);
      gGrp.rotation.set(-0.14, 0, -0.06);
      // Contoured double-cutaway electric guitar silhouette
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.bezierCurveTo(0.11, 0, 0.135, 0.08, 0.095, 0.145);
      sh.bezierCurveTo(0.072, 0.18, 0.118, 0.225, 0.095, 0.268);
      sh.bezierCurveTo(0.072, 0.292, 0.042, 0.262, 0.028, 0.238);
      sh.lineTo(-0.028, 0.238);
      sh.bezierCurveTo(-0.048, 0.295, -0.085, 0.312, -0.105, 0.282);
      sh.bezierCurveTo(-0.125, 0.245, -0.076, 0.188, -0.098, 0.145);
      sh.bezierCurveTo(-0.138, 0.082, -0.112, 0, 0, 0);
      const bGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2 });
      mh.add(gGrp, bGeo, 'accent', BODY, [0, 0, -0.016], null, null, 0.24, 0.18);
      // Pickguard + 3 pickups + chrome bridge + knobs
      mh.add(gGrp, buildBeveledBox(0.125, 0.145, 0.010, 0.025, 0.002), 'text', GUARD, [0.012, 0.128, 0.021], null, null, 0.35, 0.05);
      for (let i = 0; i < 3; i++) {
        mh.add(gGrp, buildBeveledBox(0.068, 0.015, 0.012, 0.004, 0.002), 'base', '#18181b', [0, 0.105 + i * 0.036, 0.026], [0, 0, i === 0 ? 0.14 : 0], null, 0.3, 0.2);
      }
      mh.add(gGrp, buildBeveledBox(0.072, 0.028, 0.014, 0.004, 0.002), 'secondary', CHROME, [0, 0.066, 0.026], null, null, 0.16, 0.90);
      for (let i = 0; i < 3; i++) {
        mh.add(gGrp, new THREE.CylinderGeometry(0.009, 0.010, 0.014, 12), 'text', '#f8fafc', [0.058 - i * 0.008, 0.056 + i * 0.022, 0.026], [Math.PI / 2, 0, 0], null, 0.3, 0.1);
      }
      // Neck + fretboard + headstock + 6 tuning pegs
      mh.add(gGrp, buildBeveledBox(0.038, 0.34, 0.022, 0.006, 0.003), 'secondary', MAPLE, [0, 0.395, 0.004], null, null, 0.45, 0.05);
      mh.add(gGrp, buildBeveledBox(0.034, 0.33, 0.008, 0.004, 0.001), 'base', FRET, [0, 0.395, 0.016], null, null, 0.55, 0.04);
      mh.add(gGrp, buildBeveledBox(0.056, 0.115, 0.020, 0.016, 0.004), 'secondary', MAPLE, [0.008, 0.605, 0.002], [0, 0, -0.10], null, 0.42, 0.05);
      for (let i = 0; i < 6; i++) {
        mh.add(gGrp, new THREE.CylinderGeometry(0.006, 0.006, 0.022, 8), 'secondary', CHROME, [-0.026, 0.562 + i * 0.016, 0.004], [0, 0, Math.PI / 2], null, 0.18, 0.9);
      }
      g.add(gGrp);

    } else if (propId === 'gaming_controller') {
      // Pro Console Gaming Controller on Desk Cradle!
      const SHELL = '#f1f5f9', DARK = '#1e293b', GLOW = '#06b6d4', BTN1 = '#22c55e', BTN2 = '#ef4444', BTN3 = '#3b82f6', BTN4 = '#eab308';
      M(buildClosedLathe([[0, 0], [0.12, 0], [0.11, 0.025], [0.068, 0.055], [0.075, 0.135], [0, 0.145]], 24), 'base', DARK, [0, 0, -0.02], null, [1.0, 1.0, 0.85], 0.38, 0.30);
      const pad = new THREE.Group();
      pad.position.set(0, 0.215, 0.018);
      pad.rotation.set(-0.55, 0, 0);
      // Central body + sculpted dual ergonomic handles
      mh.add(pad, buildBeveledBox(0.24, 0.125, 0.048, 0.036, 0.010), 'text', SHELL, [0, 0.02, 0], null, null, 0.34, 0.08);
      for (const s of [-1, 1]) {
        mh.add(pad, buildTaperedTube([[s * 0.092, 0.028, 0], [s * 0.128, -0.045, 0.004], [s * 0.138, -0.115, 0.008]], (t) => 0.036 - 0.008 * t, 14, 14), 'text', SHELL, null, null, [1.0, 1.0, 0.78], 0.34, 0.08);
        mh.add(pad, buildBeveledBox(0.058, 0.022, 0.036, 0.008, 0.004), 'base', DARK, [s * 0.082, 0.086, -0.004], null, null, 0.4, 0.15);
      }
      // Center touchpad + glowing cyan light bar
      mh.add(pad, buildBeveledBox(0.084, 0.056, 0.014, 0.008, 0.002), 'base', DARK, [0, 0.046, 0.024], null, null, 0.28, 0.2);
      mh.add(pad, buildBeveledBox(0.076, 0.010, 0.014, 0.004, 0.001), 'accent', GLOW, [0, 0.076, 0.024], null, null, 0.2, 0.3);
      // Dual analog thumbsticks
      for (const sx of [-0.048, 0.048]) {
        mh.add(pad, new THREE.CylinderGeometry(0.010, 0.012, 0.026, 12), 'base', DARK, [sx, -0.018, 0.028], [Math.PI / 2, 0, 0], null, 0.45, 0.1);
        mh.add(pad, new THREE.CylinderGeometry(0.020, 0.018, 0.010, 16), 'base', '#0f172a', [sx, -0.018, 0.042], [Math.PI / 2, 0, 0], null, 0.55, 0.08);
      }
      // Cross D-pad on left + 4 colorful face buttons on right
      mh.add(pad, buildBeveledBox(0.046, 0.015, 0.014, 0.003, 0.001), 'base', DARK, [-0.084, 0.032, 0.026], null, null, 0.35, 0.12);
      mh.add(pad, buildBeveledBox(0.015, 0.046, 0.014, 0.003, 0.001), 'base', DARK, [-0.084, 0.032, 0.026], null, null, 0.35, 0.12);
      const btns = [[0, -0.019, BTN1], [0.019, 0, BTN2], [-0.019, 0, BTN3], [0, 0.019, BTN4]];
      for (const [bx, by, bc] of btns) {
        mh.add(pad, new THREE.CylinderGeometry(0.009, 0.009, 0.014, 12), 'accent', bc, [0.084 + bx, 0.032 + by, 0.026], [Math.PI / 2, 0, 0], null, 0.25, 0.15);
      }
      g.add(pad);

    // -----------------------------------------------------------------------
    // 3. GIFTS & CELEBRATION (5)
    // -----------------------------------------------------------------------
    } else if (propId === 'gift_cake') {
      // Luxury 2-Tier Celebration Cake with Drip Glaze, Rosettes & 3 Candles!
      const STAND = '#e2e8f0', TIER1 = '#fce7f3', TIER2 = '#fff1f2', DRIP = '#7c2d12', CREAM = '#ffffff', CANDLE = '#38bdf8', FLAME = '#f59e0b', BERRY = '#e11d48';
      // Elegant fluted porcelain cake stand
      M(buildClosedLathe([[0, 0], [0.115, 0], [0.105, 0.018], [0.042, 0.038], [0.040, 0.078], [0.158, 0.094], [0.162, 0.108], [0, 0.108]], 36), 'base', STAND, [0, 0, 0], null, null, 0.25, 0.22);
      // Lower Cake Tier + piped frosting ring + chocolate ganache drips
      M(buildClosedLathe([[0, 0.106], [0.140, 0.106], [0.140, 0.236], [0.132, 0.244], [0, 0.244]], 36), 'secondary', TIER1, [0, 0, 0], null, null, 0.62, 0.02);
      M(new THREE.CylinderGeometry(0.143, 0.143, 0.022, 32), 'base', DRIP, [0, 0.235, 0], null, null, 0.25, 0.08);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const dripLen = 0.025 + (i % 3) * 0.018;
        M(new THREE.SphereGeometry(0.013, 10, 8), 'text', CREAM, [Math.cos(a) * 0.140, 0.118, Math.sin(a) * 0.140], null, null, 0.55, 0.02);
        M(new THREE.CylinderGeometry(0.010, 0.009, dripLen, 10), 'base', DRIP, [Math.cos(a) * 0.141, 0.230 - dripLen * 0.5, Math.sin(a) * 0.141], null, null, 0.25, 0.08);
        M(new THREE.SphereGeometry(0.010, 8, 8), 'base', DRIP, [Math.cos(a) * 0.141, 0.230 - dripLen, Math.sin(a) * 0.141], null, null, 0.25, 0.08);
      }
      // Upper Cake Tier + cream piping + berries + 3 birthday candles!
      M(buildClosedLathe([[0, 0.242], [0.098, 0.242], [0.098, 0.348], [0.092, 0.356], [0, 0.356]], 32), 'secondary', TIER2, [0, 0, 0], null, null, 0.60, 0.02);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        M(new THREE.SphereGeometry(0.011, 10, 8), 'text', CREAM, [Math.cos(a) * 0.098, 0.254, Math.sin(a) * 0.098], null, null, 0.55, 0.02);
        if (i % 2 === 0) M(new THREE.SphereGeometry(0.016, 10, 10), 'accent', BERRY, [Math.cos(a) * 0.072, 0.366, Math.sin(a) * 0.072], null, [1, 1.15, 1], 0.30, 0.06);
      }
      const cPos = [[0, 0], [-0.036, 0.020], [0.036, 0.020]];
      const cCols = [CANDLE, '#f472b6', '#a855f7'];
      for (let i = 0; i < 3; i++) {
        const ch = i === 0 ? 0.115 : 0.092;
        M(new THREE.CylinderGeometry(0.011, 0.011, ch, 12), 'accent', cCols[i], [cPos[i][0], 0.354 + ch * 0.5, cPos[i][1]], null, null, 0.35, 0.05);
        M(buildClosedLathe([[0, 0], [0.013, 0.014], [0.015, 0.026], [0.008, 0.044], [0, 0.058]], 12), 'accent', FLAME, [cPos[i][0], 0.354 + ch + 0.004, cPos[i][1]], null, null, 0.20, 0.15);
      }

    } else if (propId === 'gift_box') {
      // Luxury Gift Box with Overhanging Lid & Sculpted 4-Loop Silk Bow!
      const BOX = '#be123c', LID = '#e11d48', RIBBON = '#facc15';
      M(buildBeveledBox(0.24, 0.21, 0.24, 0.016, 0.006), 'secondary', BOX, [0, 0.105, 0], null, null, 0.42, 0.08);
      M(buildBeveledBox(0.262, 0.058, 0.262, 0.016, 0.006), 'secondary', LID, [0, 0.218, 0], null, null, 0.40, 0.08);
      // Crossed satin ribbons
      M(buildBeveledBox(0.048, 0.252, 0.268, 0.006, 0.003), 'accent', RIBBON, [0, 0.126, 0], null, null, 0.24, 0.55);
      M(buildBeveledBox(0.268, 0.252, 0.048, 0.006, 0.003), 'accent', RIBBON, [0, 0.126, 0], null, null, 0.24, 0.55);
      // Center knot + 4 sculptural sweeping 3D silk bow loops!
      M(new THREE.SphereGeometry(0.032, 16, 14), 'accent', RIBBON, [0, 0.262, 0], null, [1.1, 0.85, 1.1], 0.24, 0.55);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        const loop = new THREE.Group();
        loop.position.set(0, 0.262, 0);
        loop.rotation.y = ang;
        mh.add(loop, buildTaperedTube([[0, 0.002, 0], [0.058, 0.082, 0], [0.105, 0.058, 0], [0.085, 0.008, 0], [0.006, 0.001, 0]], (t) => 0.016 + 0.012 * Math.sin(t * Math.PI), 18, 10), 'accent', RIBBON, null, null, [1, 1, 0.55], 0.24, 0.55);
        g.add(loop);
      }

    } else if (propId === 'rose_bouquet') {
      // Sculpted Crystal Vase with 3 Blooming Multi-Petal Roses & Glossy Heart!
      const VASE = '#cbd5e1', STEM = '#15803d', ROSE = '#e11d48', ROSE2 = '#f43f5e', HEART = '#be123c';
      M(buildClosedLathe([[0, 0], [0.082, 0], [0.095, 0.045], [0.102, 0.115], [0.072, 0.185], [0.086, 0.235], [0.076, 0.242], [0, 0.225]], 16), 'base', VASE, [0, 0, 0], null, null, 0.18, 0.45);
      const buildRoseBloom = (px, py, pz, rx, rz, col) => {
        const rg = new THREE.Group();
        rg.position.set(px, py, pz);
        rg.rotation.set(rx, 0, rz);
        mh.add(rg, new THREE.SphereGeometry(0.024, 14, 12), 'accent', col, [0, 0.015, 0], null, [1, 1.2, 1], 0.42, 0.05);
        // 2 concentric rings of cupped rose petals
        for (let ring = 0; ring < 2; ring++) {
          const cnt = ring === 0 ? 5 : 7;
          const rad = ring === 0 ? 0.026 : 0.044;
          for (let i = 0; i < cnt; i++) {
            const a = (i / cnt) * Math.PI * 2 + ring * 0.4;
            mh.add(rg, new THREE.SphereGeometry(ring === 0 ? 0.022 : 0.028, 12, 10), 'accent', col, [Math.cos(a) * rad, 0.012 + ring * 0.004, Math.sin(a) * rad], [Math.sin(a) * 0.35, -a, -Math.cos(a) * 0.35], [0.55, 1.15, 1.05], 0.42, 0.05);
          }
        }
        g.add(rg);
      };
      // 3 curved stems + leaves + blooming roses
      const stems = [
        { pts: [[0, 0.21, 0], [-0.01, 0.33, 0.01], [0, 0.45, 0.01]], r: [0.1, 0], c: ROSE },
        { pts: [[-0.02, 0.21, 0], [-0.068, 0.31, 0.02], [-0.095, 0.39, 0.03]], r: [0.2, 0.35], c: ROSE2 },
        { pts: [[0.02, 0.21, 0], [0.068, 0.31, -0.01], [0.095, 0.39, 0.02]], r: [0.2, -0.35], c: ROSE }
      ];
      for (const st of stems) {
        M(buildTaperedTube(st.pts, 0.011, 14, 10), 'secondary', STEM, null, null, null, 0.55, 0.02);
        const top = st.pts[2];
        buildRoseBloom(top[0], top[1] + 0.012, top[2], st.r[0], st.r[1], st.c);
      }
      for (const s of [-1, 1]) {
        M(new THREE.SphereGeometry(0.036, 12, 10), 'secondary', '#16a34a', [s * 0.075, 0.285, 0.045], [0.2, 0, -s * 0.65], [1.45, 0.35, 0.72], 0.52, 0.02);
      }
      // Sculpted romantic 3D Heart badge tucked on front of vase!
      const hSh = new THREE.Shape();
      hSh.moveTo(0, -0.045);
      hSh.bezierCurveTo(0.055, -0.005, 0.062, 0.045, 0.032, 0.055);
      hSh.bezierCurveTo(0.012, 0.062, 0, 0.042, 0, 0.030);
      hSh.bezierCurveTo(0, 0.042, -0.012, 0.062, -0.032, 0.055);
      hSh.bezierCurveTo(-0.062, 0.045, -0.055, -0.005, 0, -0.045);
      const hGeo = new THREE.ExtrudeGeometry(hSh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 2 });
      hGeo.center();
      M(hGeo, 'accent', HEART, [0, 0.115, 0.102], null, null, 0.25, 0.18);

    } else if (propId === 'teddy_bear') {
      // Plush Collector Teddy Bear HD with Satin Bowtie!
      const FUR = '#9a6238', TAN = '#e7c39c', NOSE = '#1c1917', BOW = '#dc2626';
      M(buildClosedLathe([[0, 0.01], [0.118, 0.035], [0.128, 0.115], [0.114, 0.205], [0.084, 0.268], [0, 0.282]], 28), 'secondary', FUR, [0, 0, -0.01], null, [1.0, 1.0, 0.96], 0.72, 0.02);
      M(new THREE.SphereGeometry(0.082, 18, 14), 'text', TAN, [0, 0.145, 0.062], null, [0.92, 1.15, 0.62], 0.72, 0.02);
      for (const s of [-1, 1]) {
        // Splayed teddy hind legs + tan paw pads
        M(buildTaperedTube([[s * 0.072, 0.065, 0.02], [s * 0.098, 0.052, 0.105], [s * 0.108, 0.056, 0.152]], (t) => 0.044 - 0.004 * t, 12, 12), 'secondary', FUR, null, null, null, 0.72, 0.02);
        M(new THREE.SphereGeometry(0.034, 14, 10), 'text', TAN, [s * 0.112, 0.056, 0.172], null, [0.92, 1.08, 0.45], 0.72, 0.02);
        // Welcoming curved plush arms
        M(buildTaperedTube([[s * 0.092, 0.232, 0.012], [s * 0.145, 0.185, 0.055], [s * 0.132, 0.135, 0.095]], (t) => 0.038 - 0.006 * t, 12, 12), 'secondary', FUR, null, null, null, 0.72, 0.02);
      }
      // Classic round teddy head, warm muzzle, button nose, glossy eyes, round ears + red bowtie!
      M(new THREE.SphereGeometry(0.108, 26, 20), 'secondary', FUR, [0, 0.372, 0.012], null, [1.05, 0.98, 1.0], 0.70, 0.02);
      M(new THREE.SphereGeometry(0.052, 18, 14), 'text', TAN, [0, 0.348, 0.102], null, [1.12, 0.85, 0.76], 0.70, 0.02);
      M(new THREE.SphereGeometry(0.020, 12, 10), 'base', NOSE, [0, 0.366, 0.138], null, [1.2, 0.82, 0.75], 0.22, 0.08);
      for (const s of [-1, 1]) {
        M(new THREE.SphereGeometry(0.042, 16, 12), 'secondary', FUR, [s * 0.088, 0.455, 0.008], null, [1.0, 1.0, 0.56], 0.72, 0.02);
        M(new THREE.SphereGeometry(0.024, 12, 10), 'text', TAN, [s * 0.088, 0.455, 0.024], null, [1.0, 1.0, 0.45], 0.72, 0.02);
        M(new THREE.SphereGeometry(0.015, 12, 10), 'base', NOSE, [s * 0.042, 0.392, 0.104], null, null, 0.10, 0.15);
        M(new THREE.SphereGeometry(0.004, 8, 8), 'text', '#ffffff', [s * 0.042 + 0.004, 0.397, 0.116], null, null, 0.1, 0.1);
        // Bowtie wings
        M(new THREE.ConeGeometry(0.026, 0.055, 10), 'accent', BOW, [s * 0.028, 0.268, 0.088], [0, 0, s * Math.PI / 2], [1, 1, 0.52], 0.35, 0.1);
      }
      M(new THREE.SphereGeometry(0.018, 12, 10), 'accent', BOW, [0, 0.268, 0.092], null, null, 0.35, 0.1);

    } else if (propId === 'giant_number') {
      // Bold Stepped Presentation Pedestal + Extruded 3D Giant Number/Text ("#1", "30", "50", "VIP")!
      const txt = (customNumber || '#1').trim().toUpperCase().slice(0, 4) || '#1';
      M(buildBeveledBox(0.34, 0.044, 0.16, 0.018, 0.006), 'base', '#1e293b', [0, 0.022, 0], null, null, 0.34, 0.30);
      M(buildBeveledBox(0.28, 0.026, 0.12, 0.012, 0.004), 'accent', '#f59e0b', [0, 0.055, 0], null, null, 0.22, 0.80);
      if (window.AvatarExporters && typeof window.AvatarExporters.build3DTextPlate === 'function') {
        const numMat = mh.isNatural ? new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.22, metalness: 0.78 }) : accentMat;
        const numMesh = window.AvatarExporters.build3DTextPlate(txt, 0.33, 0.37, 0.068, numMat);
        if (numMesh) {
          numMesh.name = 'zone_accent';
          numMesh.position.set(0, 0.242, -0.034);
          numMesh.userData.isCompanionMesh = true;
          numMesh.userData.companionZone = 'accent';
          numMesh.userData.naturalColor = '#facc15';
          numMesh.userData.amsColor = mh.isNatural ? '#facc15' : ('#' + accentMat.color.getHexString());
          g.add(numMesh);
        }
      }

    // -----------------------------------------------------------------------
    // 4. SCI-FI & FANTASY (4)
    // -----------------------------------------------------------------------
    } else if (propId === 'cyber_drone') {
      // Armored Sci-Fi Quad-Turbine Recon Drone HD on Launch Pylon!
      const HULL = '#e2e8f0', DARK = '#1e293b', CYAN = '#06b6d4', ORANGE = '#f97316';
      M(buildClosedLathe([[0, 0], [0.115, 0], [0.105, 0.028], [0.065, 0.050], [0, 0.055]], 24), 'base', DARK, [0, 0, 0], null, null, 0.34, 0.45);
      M(buildTaperedTube([[0, 0.03, 0], [0.025, 0.32, -0.065], [-0.015, 0.68, -0.042], [0, 0.90, -0.01]], (t) => 0.020 - 0.005 * t, 22, 12), 'base', '#334155', null, null, null, 0.35, 0.55);
      const dr = new THREE.Group();
      dr.position.set(0, 0.96, 0);
      // Aerodynamic core hull + gyro halo + cyclops optical camera pod
      mh.add(dr, new THREE.SphereGeometry(0.112, 26, 20), 'text', HULL, [0, 0, 0], null, [1.12, 0.84, 1.08], 0.26, 0.42);
      mh.add(dr, new THREE.TorusGeometry(0.142, 0.012, 12, 32), 'accent', CYAN, [0, 0, 0], [Math.PI / 2 - 0.16, 0.1, 0], null, 0.18, 0.55);
      mh.add(dr, new THREE.CylinderGeometry(0.052, 0.062, 0.048, 22), 'base', DARK, [0, -0.004, 0.105], [Math.PI / 2, 0, 0], null, 0.28, 0.60);
      mh.add(dr, new THREE.SphereGeometry(0.038, 16, 12), 'accent', CYAN, [0, -0.004, 0.125], null, null, 0.10, 0.30);
      // 4 Outrigger Shrouded Rotor Ducts + cross propellers!
      const arms = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      for (const [ax, az] of arms) {
        mh.add(dr, buildTaperedTube([[ax * 0.07, 0.01, az * 0.05], [ax * 0.165, 0.035, az * 0.115]], 0.012, 8, 8), 'base', DARK, null, null, null, 0.35, 0.55);
        mh.add(dr, new THREE.TorusGeometry(0.048, 0.010, 10, 22), 'base', DARK, [ax * 0.175, 0.040, az * 0.125], [Math.PI / 2, 0, 0], null, 0.32, 0.55);
        mh.add(dr, new THREE.CylinderGeometry(0.012, 0.014, 0.022, 10), 'accent', ORANGE, [ax * 0.175, 0.040, az * 0.125], null, null, 0.28, 0.5);
        mh.add(dr, new THREE.BoxGeometry(0.082, 0.005, 0.012), 'secondary', '#94a3b8', [ax * 0.175, 0.044, az * 0.125], [0, 0.5, 0], null, 0.25, 0.6);
      }
      // Twin sensor antennas
      for (const s of [-1, 1]) {
        mh.add(dr, new THREE.CylinderGeometry(0.005, 0.008, 0.105, 8), 'accent', ORANGE, [s * 0.048, 0.12, -0.045], [-0.28, 0, s * 0.18], null, 0.3, 0.5);
      }
      g.add(dr);

    } else if (propId === 'alien_crystals') {
      // Dramatic Multi-Tiered Basalt Rock & 7 Faceted Alien Energy Crystals HD!
      const ROCK = '#1e293b', CRYS1 = '#06b6d4', CRYS2 = '#8b5cf6', CRYS3 = '#22d3ee';
      M(new THREE.DodecahedronGeometry(0.155, 0), 'base', ROCK, [0, 0.052, 0], [0.1, 0.4, 0.05], [1.22, 0.52, 1.15], 0.80, 0.08);
      M(new THREE.DodecahedronGeometry(0.095, 0), 'base', '#334155', [0.085, 0.042, 0.068], [0.3, 0.1, 0.2], [1.0, 0.58, 0.95], 0.80, 0.08);
      const spires = [
        [0, 0.28, 0, 0.058, 0.48, 0.05, 0.04, CRYS1],
        [-0.088, 0.22, 0.045, 0.045, 0.36, 0.16, 0.28, CRYS2],
        [0.092, 0.21, -0.032, 0.046, 0.34, -0.14, -0.32, CRYS3],
        [0.042, 0.16, 0.088, 0.036, 0.25, 0.34, -0.14, CRYS2],
        [-0.058, 0.15, -0.080, 0.038, 0.26, -0.30, 0.18, CRYS1],
        [-0.105, 0.11, -0.045, 0.026, 0.18, -0.18, 0.52, CRYS3],
        [0.105, 0.11, 0.065, 0.025, 0.17, 0.38, -0.45, CRYS1]
      ];
      for (const [cx, cy, cz, r, h, rx, rz, col] of spires) {
        const sp = new THREE.Group();
        sp.position.set(cx, cy, cz); sp.rotation.set(rx, 0.3, rz);
        mh.add(sp, new THREE.CylinderGeometry(r * 0.78, r, h, 6), 'accent', col, [0, 0, 0], null, null, 0.16, 0.32);
        mh.add(sp, new THREE.ConeGeometry(r * 0.78, r * 2.25, 6), 'accent', col, [0, h / 2 + r * 1.12, 0], null, null, 0.16, 0.32);
        g.add(sp);
      }

    } else if (propId === 'space_rocket') {
      // Sleek Mid-Century Retro Space Rocket Blasting Off Launchpad!
      const WHITE = '#f8fafc', RED = '#dc2626', CHROME = '#94a3b8', GLASS = '#38bdf8', SMOKE = '#e2e8f0', FLAME = '#f97316';
      // Launchpad + billowing sculpted exhaust cloud cluster!
      M(buildClosedLathe([[0, 0], [0.155, 0], [0.150, 0.024], [0.130, 0.032], [0, 0.034]], 32), 'base', '#334155', [0, 0, 0], null, null, 0.45, 0.45);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const sr = 0.042 + (i % 2) * 0.014;
        M(new THREE.SphereGeometry(sr, 14, 12), 'text', SMOKE, [Math.cos(a) * 0.075, 0.055 + (i % 2) * 0.018, Math.sin(a) * 0.075], null, [1.1, 0.85, 1.1], 0.72, 0.02);
      }
      M(buildClosedLathe([[0, 0.03], [0.060, 0.06], [0.045, 0.14], [0.035, 0.21], [0, 0.22]], 18), 'accent', FLAME, [0, 0, 0], null, null, 0.35, 0.1);
      // Aerodynamic rocket fuselage & nosecone
      M(buildClosedLathe([
        [0, 0.195], [0.056, 0.195], [0.072, 0.255], [0.095, 0.345],
        [0.096, 0.455], [0.078, 0.545], [0.045, 0.618], [0, 0.672]
      ], 36), 'text', WHITE, [0, 0, 0], null, null, 0.26, 0.22);
      // Red nose tip + exhaust nozzle ring
      M(buildClosedLathe([[0, 0.562], [0.068, 0.562], [0.045, 0.620], [0, 0.676]], 32), 'accent', RED, [0, 0, 0], null, null, 0.28, 0.20);
      M(new THREE.CylinderGeometry(0.056, 0.066, 0.042, 24), 'base', '#475569', [0, 0.198, 0], null, null, 0.32, 0.72);
      // 3 Swept delta stabilizer fins
      const fSh = new THREE.Shape();
      fSh.moveTo(0, 0); fSh.lineTo(0.095, -0.055); fSh.lineTo(0.095, 0.025); fSh.lineTo(0.015, 0.145); fSh.lineTo(0, 0.145); fSh.closePath();
      const finGeo = new THREE.ExtrudeGeometry(fSh, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 });
      finGeo.translate(0, 0, -0.008);
      for (let i = 0; i < 3; i++) {
        const fg = new THREE.Group();
        fg.position.set(0, 0.235, 0); fg.rotation.y = (i * Math.PI * 2) / 3 + Math.PI / 6;
        mh.add(fg, finGeo.clone(), 'accent', RED, [0.068, 0, 0], null, null, 0.30, 0.22);
        g.add(fg);
      }
      // Riveted porthole window
      M(new THREE.TorusGeometry(0.036, 0.009, 12, 24), 'secondary', CHROME, [0, 0.435, 0.092], null, null, 0.18, 0.88);
      M(new THREE.SphereGeometry(0.032, 16, 12), 'accent', GLASS, [0, 0.435, 0.086], null, [1, 1, 0.48], 0.10, 0.25);

    } else if (propId === 'epic_sword_shield') {
      // Medieval Hero Heater Shield & Cross-Guard Broadsword on Stone Base!
      const STONE = '#334155', SHIELD = '#1d4ed8', GOLD = '#eab308', STEEL = '#cbd5e1', HILT = '#78350f';
      M(new THREE.DodecahedronGeometry(0.148, 0), 'base', STONE, [0, 0.048, 0], [0.1, 0.3, 0], [1.22, 0.48, 1.05], 0.82, 0.05);
      // Heraldic beveled heater shield
      const sSh = new THREE.Shape();
      sSh.moveTo(0, -0.18);
      sSh.bezierCurveTo(0.115, -0.105, 0.135, 0.02, 0.128, 0.155);
      sSh.lineTo(-0.128, 0.155);
      sSh.bezierCurveTo(-0.135, 0.02, -0.115, -0.105, 0, -0.18);
      const sGeo = new THREE.ExtrudeGeometry(sSh, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2 });
      sGeo.center();
      M(sGeo, 'secondary', SHIELD, [0, 0.245, 0.038], [-0.14, 0, 0], null, 0.34, 0.35);
      // Raised gold cross crest & central diamond boss on shield
      M(buildBeveledBox(0.030, 0.275, 0.014, 0.006, 0.002), 'accent', GOLD, [0, 0.242, 0.056], [-0.14, 0, 0], null, 0.20, 0.85);
      M(buildBeveledBox(0.215, 0.030, 0.014, 0.006, 0.002), 'accent', GOLD, [0, 0.285, 0.050], [-0.14, 0, 0], null, 0.20, 0.85);
      M(new THREE.OctahedronGeometry(0.034, 0), 'accent', '#fef08a', [0, 0.285, 0.062], [-0.14, 0, 0], [1, 1, 0.55], 0.16, 0.90);
      // Broadsword planted behind shield rising majestically above!
      const sw = new THREE.Group();
      sw.position.set(0.035, 0.06, -0.022);
      sw.rotation.set(0.06, 0, -0.16);
      mh.add(sw, buildBeveledBox(0.042, 0.44, 0.014, 0.004, 0.003), 'text', STEEL, [0, 0.22, 0], null, null, 0.20, 0.88);
      mh.add(sw, buildBeveledBox(0.185, 0.026, 0.028, 0.008, 0.004), 'accent', GOLD, [0, 0.448, 0], null, null, 0.20, 0.88);
      mh.add(sw, new THREE.CylinderGeometry(0.016, 0.018, 0.115, 12), 'base', HILT, [0, 0.515, 0], null, null, 0.62, 0.08);
      mh.add(sw, new THREE.OctahedronGeometry(0.028, 0), 'accent', GOLD, [0, 0.585, 0], null, null, 0.18, 0.88);
      g.add(sw);

    // -----------------------------------------------------------------------
    // 5. LIFESTYLE & OCCASIONS (4)
    // -----------------------------------------------------------------------
    } else if (propId === 'retro_robot') {
      // Cute Articulated Vintage Retro Assistant Robot!
      const BODY = '#38bdf8', METAL = '#94a3b8', DARK = '#1e293b', GLOW = '#facc15', RED = '#ef4444';
      for (const s of [-1, 1]) {
        // Sturdy vintage robot boots & legs
        M(buildBeveledBox(0.068, 0.044, 0.105, 0.016, 0.005), 'base', DARK, [s * 0.055, 0.022, 0.015], null, null, 0.34, 0.55);
        M(new THREE.CylinderGeometry(0.024, 0.028, 0.095, 14), 'secondary', METAL, [s * 0.055, 0.088, 0], null, null, 0.26, 0.78);
      }
      // Beveled vintage torso + chest heart gauge + control buttons
      M(buildBeveledBox(0.185, 0.175, 0.132, 0.022, 0.008), 'accent', BODY, [0, 0.218, 0], null, null, 0.28, 0.42);
      M(buildBeveledBox(0.122, 0.075, 0.016, 0.010, 0.003), 'base', DARK, [0, 0.232, 0.066], null, null, 0.25, 0.35);
      M(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 16), 'accent', GLOW, [-0.026, 0.232, 0.074], [Math.PI / 2, 0, 0], null, 0.2, 0.3);
      M(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 12), 'accent', RED, [0.024, 0.244, 0.074], [Math.PI / 2, 0, 0], null, 0.2, 0.3);
      M(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 12), 'accent', '#10b981', [0.024, 0.214, 0.074], [Math.PI / 2, 0, 0], null, 0.2, 0.3);
      // Articulated hose arms with cute pincer hands
      for (const s of [-1, 1]) {
        M(buildTaperedTube([[s * 0.095, 0.265, 0], [s * 0.148, 0.235, 0.025], [s * 0.142, 0.155, 0.055]], 0.019, 12, 10), 'secondary', METAL, null, null, null, 0.26, 0.78);
        M(new THREE.TorusGeometry(0.024, 0.009, 10, 18), 'base', DARK, [s * 0.142, 0.135, 0.065], [0, Math.PI / 2, 0], null, 0.32, 0.65);
      }
      // Neck + Rounded CRT Monitor Head + glowing optic lenses + ear dials + spring antenna!
      M(new THREE.CylinderGeometry(0.036, 0.042, 0.045, 16), 'secondary', METAL, [0, 0.325, 0], null, null, 0.26, 0.78);
      M(buildBeveledBox(0.195, 0.145, 0.142, 0.028, 0.010), 'accent', BODY, [0, 0.415, 0], null, null, 0.26, 0.42);
      M(buildBeveledBox(0.156, 0.098, 0.018, 0.016, 0.004), 'base', '#0f172a', [0, 0.418, 0.068], null, null, 0.14, 0.25);
      for (const s of [-1, 1]) {
        M(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 18), 'accent', GLOW, [s * 0.038, 0.426, 0.078], [Math.PI / 2, 0, 0], null, 0.15, 0.3);
        M(new THREE.CylinderGeometry(0.026, 0.026, 0.026, 16), 'secondary', METAL, [s * 0.106, 0.415, 0], [0, 0, Math.PI / 2], null, 0.24, 0.80);
      }
      M(buildBeveledBox(0.056, 0.012, 0.012, 0.004, 0.001), 'text', '#e0f2fe', [0, 0.386, 0.078], null, null, 0.2, 0.2);
      M(new THREE.CylinderGeometry(0.008, 0.012, 0.088, 10), 'secondary', METAL, [0, 0.525, 0], null, null, 0.22, 0.85);
      M(new THREE.SphereGeometry(0.024, 14, 12), 'accent', RED, [0, 0.578, 0], null, null, 0.20, 0.35);

    } else if (propId === 'vintage_camera') {
      // Pro DSLR / Rangefinder Camera on Sleek 3-Leg Mini Tripod!
      const BODY = '#18181b', SILVER = '#cbd5e1', GLASS = '#0284c7', RED = '#dc2626';
      // 3-leg metallic tripod grounded cleanly at y = 0
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 + Math.PI / 6;
        M(buildTaperedTube([[Math.cos(a) * 0.125, 0.008, Math.sin(a) * 0.125], [Math.cos(a) * 0.025, 0.245, Math.sin(a) * 0.025]], (t) => 0.012 + 0.004 * t, 10, 10), 'base', '#334155', null, null, null, 0.32, 0.65);
        M(new THREE.SphereGeometry(0.016, 10, 8), 'base', '#0f172a', [Math.cos(a) * 0.125, 0.014, Math.sin(a) * 0.125], null, null, 0.65, 0.05);
      }
      M(new THREE.CylinderGeometry(0.032, 0.038, 0.055, 18), 'secondary', SILVER, [0, 0.258, 0], null, null, 0.22, 0.82);
      // Camera body + top silver rangefinder deck + pentaprism viewfinder + ergonomic handgrip
      M(buildBeveledBox(0.245, 0.132, 0.105, 0.016, 0.006), 'base', BODY, [0, 0.352, 0], null, null, 0.55, 0.18);
      M(buildBeveledBox(0.248, 0.034, 0.108, 0.014, 0.004), 'secondary', SILVER, [0, 0.412, 0], null, null, 0.22, 0.82);
      M(buildBeveledBox(0.088, 0.048, 0.092, 0.010, 0.004), 'secondary', SILVER, [0, 0.448, 0.004], null, null, 0.22, 0.82);
      M(buildBeveledBox(0.055, 0.128, 0.052, 0.018, 0.005), 'base', '#09090b', [-0.095, 0.350, 0.038], null, null, 0.68, 0.08);
      // Mode dial + red shutter button
      M(new THREE.CylinderGeometry(0.020, 0.022, 0.024, 18), 'secondary', SILVER, [0.072, 0.438, 0.006], null, null, 0.22, 0.85);
      M(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 14), 'accent', RED, [-0.082, 0.436, 0.018], null, null, 0.28, 0.35);
      // Multi-ring telephoto lens barrel + glossy sapphire front glass element!
      M(buildClosedLathe([[0, 0], [0.068, 0], [0.068, 0.045], [0.060, 0.055], [0.064, 0.095], [0.058, 0.105], [0.062, 0.135], [0.050, 0.135], [0, 0.122]], 32), 'base', BODY, [0, 0.352, 0.048], [Math.PI / 2, 0, 0], null, 0.34, 0.45);
      M(new THREE.TorusGeometry(0.062, 0.0055, 10, 32), 'accent', RED, [0, 0.352, 0.162], null, null, 0.22, 0.45);
      M(new THREE.SphereGeometry(0.050, 20, 14), 'accent', GLASS, [0, 0.352, 0.166], null, [1, 1, 0.26], 0.06, 0.35);

    } else if (propId === 'champagne_set') {
      // Wedding / Celebration Chilled Champagne Bucket + Bottle + 2 Crystal Flutes!
      const SILVER = '#cbd5e1', BOTTLE = '#14532d', FOIL = '#eab308', LABEL = '#fefce8', GLASS = '#e0f2fe', WINE = '#fde68a';
      // Silver ice bucket with beaded lip & twin side ring handles
      M(buildClosedLathe([[0, 0], [0.092, 0], [0.086, 0.022], [0.098, 0.12], [0.125, 0.225], [0.134, 0.238], [0.118, 0.244], [0, 0.210]], 32), 'secondary', SILVER, [-0.028, 0, -0.015], null, null, 0.18, 0.88);
      for (const s of [-1, 1]) {
        M(new THREE.TorusGeometry(0.022, 0.006, 8, 18), 'secondary', SILVER, [-0.028 + s * 0.118, 0.185, -0.015], [0, Math.PI / 2, 0], null, 0.18, 0.88);
      }
      // Tilted realistic Champagne Bottle nestled inside bucket!
      const bot = new THREE.Group();
      bot.position.set(-0.028, 0.075, -0.015);
      bot.rotation.set(0.06, 0, 0.22);
      mh.add(bot, buildClosedLathe([[0, 0], [0.052, 0], [0.054, 0.175], [0.044, 0.245], [0.024, 0.315], [0.020, 0.375], [0.024, 0.388], [0, 0.392]], 28), 'base', BOTTLE, [0, 0, 0], null, null, 0.16, 0.18);
      mh.add(bot, buildClosedLathe([[0, 0.270], [0.036, 0.270], [0.025, 0.318], [0.022, 0.378], [0.026, 0.390], [0, 0.395]], 24), 'accent', FOIL, [0, 0, 0], null, null, 0.20, 0.88);
      mh.add(bot, new THREE.CylinderGeometry(0.0555, 0.0555, 0.068, 24), 'text', LABEL, [0, 0.155, 0], null, null, 0.55, 0.04);
      g.add(bot);
      // 2 Tall Slender Champagne Flutes standing neatly beside bucket!
      for (const [fx, fz] of [[0.115, 0.068], [0.042, 0.118]]) {
        M(buildClosedLathe([[0, 0], [0.042, 0], [0.038, 0.010], [0.010, 0.024], [0.008, 0.122], [0.028, 0.162], [0.034, 0.272], [0.028, 0.278], [0, 0.258]], 22), 'text', GLASS, [fx, 0, fz], null, null, 0.10, 0.22);
        M(new THREE.CylinderGeometry(0.026, 0.020, 0.072, 18), 'accent', WINE, [fx, 0.212, fz], null, null, 0.16, 0.18);
      }

    } else if (propId === 'grad_books') {
      // Scholar Hardcover Book Stack + Tilted Brass Meridian Desktop Globe!
      const BK1 = '#991b1b', BK2 = '#1e3a8a', BK3 = '#065f46', PAGES = '#fef3c7', BRASS = '#d97706', OCEAN = '#0284c7', LAND = '#22c55e';
      const addBook = (y, w, d, h, rotY, col) => {
        const bg = new THREE.Group();
        bg.position.set(0, y, 0); bg.rotation.y = rotY;
        mh.add(bg, buildBeveledBox(w, h, d, 0.008, 0.003), 'secondary', col, [0, 0, 0], null, null, 0.56, 0.06);
        mh.add(bg, buildBeveledBox(w * 0.90, h * 0.72, d * 0.92, 0.004, 0.001), 'text', PAGES, [0.012, 0, 0], null, null, 0.72, 0.02);
        mh.add(bg, buildBeveledBox(0.018, h * 0.96, d * 0.98, 0.004, 0.002), 'accent', '#facc15', [-w * 0.46, 0, 0], null, null, 0.30, 0.65);
        g.add(bg);
      };
      addBook(0.028, 0.26, 0.20, 0.056, 0.08, BK1);
      addBook(0.082, 0.24, 0.185, 0.052, -0.14, BK2);
      addBook(0.132, 0.22, 0.172, 0.048, 0.05, BK3);
      // Desktop brass stand + tilted meridian arc + Earth globe!
      const gy = 0.156;
      M(buildClosedLathe([[0, gy], [0.072, gy], [0.065, gy + 0.016], [0.022, gy + 0.036], [0.018, gy + 0.082], [0, gy + 0.088]], 24), 'accent', BRASS, [0, 0, 0], null, null, 0.22, 0.85);
      // Curved brass C-meridian arc
      const arcPts = [];
      for (let i = 0; i <= 14; i++) {
        const a = -Math.PI * 0.56 + (i / 14) * Math.PI * 1.12;
        arcPts.push([Math.cos(a) * 0.128, gy + 0.205 + Math.sin(a) * 0.128, 0]);
      }
      M(buildTaperedTube(arcPts, 0.010, 18, 10), 'accent', BRASS, [0, 0, 0], [0, 0, 0.38], null, 0.22, 0.85);
      // Earth ocean sphere + sculpted raised green continents!
      const globe = new THREE.Group();
      globe.position.set(0, gy + 0.205, 0);
      globe.rotation.z = -0.38;
      mh.add(globe, new THREE.SphereGeometry(0.108, 28, 22), 'secondary', OCEAN, [0, 0, 0], null, null, 0.28, 0.12);
      const conts = [
        [0.04, 0.04, 0.085, 0.042, 0.048],
        [-0.055, 0.055, 0.068, 0.048, 0.038],
        [-0.035, -0.042, 0.082, 0.036, 0.045],
        [0.082, 0.018, -0.045, 0.052, 0.042],
        [-0.068, 0.022, -0.068, 0.045, 0.048]
      ];
      for (const [cx, cy, cz, sx, sy] of conts) {
        mh.add(globe, new THREE.SphereGeometry(0.042, 12, 10), 'accent', LAND, [cx, cy, cz], null, [sx / 0.042, sy / 0.042, 0.82], 0.52, 0.04);
      }
      // Axis pins
      mh.add(globe, new THREE.CylinderGeometry(0.008, 0.008, 0.265, 10), 'accent', BRASS, [0, 0, 0], null, null, 0.22, 0.85);
      g.add(globe);
    }

    return g;
  }

  /**
   * Builds 1 or 2 positioned Companions beside the avatar(s) on the shared pedestal.
   * Fully backward-compatible with v9/v10 9-arg signature + v11 opts object!
   */
  function buildSidekickProps(propId, side, squadCount, squadSpacing, customNumber, baseMat, accentMat, secondaryMat, textMat, opts = {}) {
    const group = new THREE.Group();
    group.name = 'sidekick_props_wrapper';
    if (!propId || propId === 'none') return group;

    const colorMode = (opts && opts.colorMode) || 'natural';
    const scaleMult = Math.max(0.55, Math.min(1.55, (opts && opts.scale) || 1.0));
    const rotDeg = (opts && opts.rotDeg) || 0;
    const distOffset = (opts && opts.distOffset) || 0;
    const secondPropId = (opts && opts.secondPropId) || 'none';
    const customCloneFn = (opts && typeof opts.customCloneFn === 'function') ? opts.customCloneFn : null;

    const baseOffset = (squadCount === 1 ? 0.41
      : (squadCount === 2 ? squadSpacing + 0.38 : squadSpacing * 1.48 + 0.38)) + distOffset;

    const makeOne = (id) => {
      if (id === 'custom_glb' && customCloneFn) {
        const clone = customCloneFn();
        if (clone) return clone;
      }
      return buildSingleCompanion(id, customNumber, baseMat, accentMat, secondaryMat, textMat, colorMode);
    };

    const entries = [];
    if (side === 'both') {
      entries.push({ sgn: -1, id: propId });
      entries.push({ sgn: 1, id: propId });
    } else if (side === 'dual') {
      entries.push({ sgn: 1, id: propId });
      const leftId = (secondPropId && secondPropId !== 'none') ? secondPropId : propId;
      entries.push({ sgn: -1, id: leftId });
    } else if (side === 'left') {
      entries.push({ sgn: -1, id: propId });
    } else {
      entries.push({ sgn: 1, id: propId });
    }

    for (const ent of entries) {
      const p = makeOne(ent.id);
      p.scale.setScalar(scaleMult);
      p.position.set(ent.sgn * baseOffset, 0.136, 0.04);
      p.rotation.y = -ent.sgn * 0.22 + (rotDeg * Math.PI) / 180;
      group.add(p);
    }
    return group;
  }

  return {
    COMPANION_CATEGORIES,
    COMPANION_CATALOG,
    buildClosedLathe,
    buildTaperedTube,
    buildBeveledBox,
    buildSingleCompanion,
    buildSidekickProps
  };
})();
