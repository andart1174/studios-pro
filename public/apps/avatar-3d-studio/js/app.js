/**
 * Avatar 3D Studio — v6.0 Flagship Multi-Avatar Diorama & Collector Studio Controller
 * -----------------------------------------------------------------------------------
 *  - 12 100% Ultra-Realistic Sculpted Statues (2K textures, ~38k tris, 0 open edges)
 *  - Solo (1) / Couple (2) / Family (3) Diorama Mode with DIRECT 3D CLICK-TO-SELECT,
 *    Floating Viewport Avatar Bar, Per-Avatar Family Height (65%-110%), Pose Turn & Swap Sides!
 *  - 5 Thematic 3D Pedestals (Classic Museum, Romantic Heart, Stadium Hex, Cyber Sci-Fi, Hero Cliff)
 *  - 3D Halo Arch Backlight Frames (Cyber Portal, Heart Arch, Royal Arch)
 *  - Luxury Collector 3D Bas-Relief Medallion Coin Mode (~9g PLA, 22 min, 0 supports)
 *  - Collector Blister-Card Backplate (Solo / Couple / Family), 3D Jersey Number, 3D Plaque Icons & Back Gift Date
 *  - Live 3D Facial Expressions, 1-Click Museum Finishes & Live Bambu AMS Preview
 *  - 1-Click 360° Studio Turntable Video Recorder (WebM) + Smart Bambu Print Assistant + Studios-Pro Bridges
 *  - Strictly EN / FR only
 */
(function () {
  const MODEL_EMOJIS = {
    imperial_bust: '🏛️',
    valkyrie_queen: '👑',
    orbital_astronaut: '🧑‍🚀',
    mecha_guardian: '🤖',
    protector_hero: '🦸',
    royal_knight: '🛡️',
    royal_sovereign: '🤴',
    designer_chibi: '🧸',
    f1_driver: '🏎️',
    football_star: '⚽',
    cyber_phone_stand: '📱',
    titan_controller_stand: '🎮',
    alien_bio_commander: '🛸',
    alien_crystal_oracle: '🔮',
    alien_xeno_titan: '👽'
  };

  const FILAMENT_PRESETS = [
    {
      id: 'bambu4',
      label: 'Bambu 4-Color',
      colors: { costume: '#0ea5e9', secondary: '#1e293b', accent: '#facc15', skin: '#f1c29b', hair: '#2c1d15', base: '#111827', plaque: '#facc15' }
    },
    {
      id: 'marble',
      label: 'Marble PLA',
      colors: { costume: '#eceae4', secondary: '#dcd7cc', accent: '#c9a24b', skin: '#eceae4', hair: '#e2dfd7', base: '#272a32', plaque: '#d4af37' }
    },
    {
      id: 'gold',
      label: 'Silk Gold',
      colors: { costume: '#eab308', secondary: '#ca8a04', accent: '#fef08a', skin: '#eab308', hair: '#d97706', base: '#111827', plaque: '#facc15' }
    },
    {
      id: 'bronze',
      label: 'Antique Bronze',
      colors: { costume: '#925c35', secondary: '#6e4223', accent: '#d6a46c', skin: '#925c35', hair: '#784826', base: '#1c1917', plaque: '#d6a46c' }
    },
    {
      id: 'cyber',
      label: 'Cyber Neon',
      colors: { costume: '#1e1b4b', secondary: '#cbd5e1', accent: '#06b6d4', skin: '#f1c29b', hair: '#ec4899', base: '#090d16', plaque: '#22d3ee' }
    },
    {
      id: 'crimson',
      label: 'Romantic Ruby',
      colors: { costume: '#dc2626', secondary: '#18181b', accent: '#f43f5e', skin: '#f1c29b', hair: '#1e1b18', base: '#1f1218', plaque: '#facc15' }
    }
  ];

  const MUSEUM_FINISHES = [
    { id: 'original', label: { en: '✨ Full Color', fr: '✨ Couleur HD' }, hex: null },
    { id: 'ams_preview', label: { en: '🎨 Bambu AMS Preview', fr: '🎨 Aperçu AMS Réel' }, hex: null, isAmsPreview: true },
    { id: 'marble', label: { en: '🏛️ Carrara Marble', fr: '🏛️ Marbre Carrare' }, hex: '#eceae4', roughness: 0.36, metalness: 0.05 },
    { id: 'bronze', label: { en: '🏺 Antique Bronze', fr: '🏺 Bronze Antique' }, hex: '#9a6338', roughness: 0.30, metalness: 0.78 },
    { id: 'gold', label: { en: '🏆 Silk Gold', fr: '🏆 Or Satiné' }, hex: '#eab308', roughness: 0.22, metalness: 0.86 },
    { id: 'silver', label: { en: '⚔️ Brushed Silver', fr: '⚔️ Argent Brossé' }, hex: '#cbd5e1', roughness: 0.26, metalness: 0.84 },
    { id: 'clay', label: { en: '🗿 Sculpt Clay', fr: '🗿 Argile ZBrush' }, hex: '#c88c72', roughness: 0.56, metalness: 0.04 }
  ];

  const STUDIO_THEMES = {
    cyan: { hemiSky: 0xe0f2fe, hemiGnd: 0x1e293b, hemiInt: 0.52, key: 0xfffaf0, keyInt: 1.35, fill: 0xbae6fd, fillInt: 0.48, rim: 0x38bdf8, rimInt: 0.82, exp: 1.15 },
    sunset: { hemiSky: 0xffedd5, hemiGnd: 0x291519, hemiInt: 0.58, key: 0xffd29d, keyInt: 1.48, fill: 0xfda4af, fillInt: 0.50, rim: 0xf97316, rimInt: 0.92, exp: 1.18 },
    neon: { hemiSky: 0xe879f9, hemiGnd: 0x1e1b4b, hemiInt: 0.50, key: 0xf0f9ff, keyInt: 1.25, fill: 0xec4899, fillInt: 0.72, rim: 0x22d3ee, rimInt: 1.15, exp: 1.18 },
    white: { hemiSky: 0xffffff, hemiGnd: 0xdce4ef, hemiInt: 0.88, key: 0xffffff, keyInt: 1.32, fill: 0xe2e8f0, fillInt: 0.65, rim: 0x94a3b8, rimInt: 0.50, exp: 1.10 },
    cosmic: { hemiSky: 0xa7f3d0, hemiGnd: 0x06202a, hemiInt: 0.52, key: 0xecfdf5, keyInt: 1.30, fill: 0x34d399, fillInt: 0.62, rim: 0x10b981, rimInt: 1.08, exp: 1.16 }
  };

  const OCCASION_PRESETS = [
    {
      id: 'wedding',
      label: { en: '💍 Wedding Topper', fr: '💍 Mariage Gâteau' },
      squadCount: 2, models: ['royal_sovereign', 'valkyrie_queen'],
      pedestalTheme: 'heart', cakeTopper: true, haloArch: 'heart_arch',
      sidekickProp: 'none', sidekickSide: 'right', propNumber: '#1',
      plaqueText: 'JUST MARRIED', plaqueIcon: 'heart', backPlaqueText: '2026', chestBadge: '',
      colors: { base: '#f8fafc', plaque: '#eab308', accent: '#f43f5e', secondary: '#e2e8f0' },
      studioTheme: 'sunset'
    },
    {
      id: 'birthday',
      label: { en: '🎂 Birthday Star', fr: '🎂 Star Anniv.' },
      squadCount: 1, models: ['designer_chibi'],
      pedestalTheme: 'classic', cakeTopper: false, haloArch: 'royal_arch',
      sidekickProp: 'gift_cake', sidekickSide: 'right', propNumber: '30',
      plaqueText: 'HAPPY BDAY', plaqueIcon: 'crown', backPlaqueText: 'BEST DAY', chestBadge: '',
      colors: { base: '#1e1b4b', plaque: '#f59e0b', accent: '#ec4899', secondary: '#fde047' },
      studioTheme: 'neon'
    },
    {
      id: 'mvp_sport',
      label: { en: '🏆 MVP Sport', fr: '🏆 Champion Sport' },
      squadCount: 1, models: ['football_star'],
      pedestalTheme: 'stadium', cakeTopper: false, haloArch: 'none',
      sidekickProp: 'trophy_cup', sidekickSide: 'right', propNumber: '#1',
      plaqueText: 'CHAMPION', plaqueIcon: 'trophy', backPlaqueText: 'MVP 2026', chestBadge: '10',
      colors: { base: '#064e3b', plaque: '#eab308', accent: '#facc15', secondary: '#f8fafc' },
      studioTheme: 'cyan'
    },
    {
      id: 'cosmic_alien',
      label: { en: '👽 Cosmic Boss', fr: '👽 Boss Alien' },
      squadCount: 1, models: ['alien_xeno_titan'],
      pedestalTheme: 'moon', cakeTopper: false, haloArch: 'cyber_ring',
      sidekickProp: 'alien_crystals', sidekickSide: 'both', propNumber: '#1',
      plaqueText: 'XENO KING', plaqueIcon: 'ufo', backPlaqueText: 'GALAXY', chestBadge: '',
      colors: { base: '#0f172a', plaque: '#10b981', accent: '#34d399', secondary: '#22d3ee' },
      studioTheme: 'cosmic'
    },
    {
      id: 'family_pet',
      label: { en: '🐾 Family + Pet', fr: '🐾 Famille + Chien' },
      squadCount: 3, models: ['protector_hero', 'valkyrie_queen', 'designer_chibi'],
      pedestalTheme: 'heart', cakeTopper: false, haloArch: 'none',
      sidekickProp: 'pet_dog', sidekickSide: 'right', propNumber: '#1',
      plaqueText: 'OUR FAMILY', plaqueIcon: 'heart', backPlaqueText: 'LOVE 2026', chestBadge: '',
      colors: { base: '#1e293b', plaque: '#f43f5e', accent: '#fb7185', secondary: '#d97706' },
      studioTheme: 'sunset'
    },
    {
      id: 'desk_boss',
      label: { en: '📱 Desk Boss', fr: '📱 Bureau Boss' },
      squadCount: 1, models: ['mecha_guardian'],
      pedestalTheme: 'desk_stand', cakeTopper: false, haloArch: 'none',
      sidekickProp: 'cyber_drone', sidekickSide: 'left', propNumber: '#1',
      plaqueText: 'BOSS DESK', plaqueIcon: 'bolt', backPlaqueText: '', chestBadge: '',
      colors: { base: '#111827', plaque: '#06b6d4', accent: '#38bdf8', secondary: '#cbd5e1' },
      studioTheme: 'cyan'
    }
  ];

  // Global Studio State (strictly EN / FR only, matching Studios-Pro)
  const state = {
    lang: 'en',
    manifest: [],
    hairManifest: [],
    hairGlbCache: new Map(),
    activeCategory: 'all',
    squadCount: 1, // 1 = Solo, 2 = Couple, 3 = Family
    activeSlot: 0,
    squadSpacing: 0.37,
    pedestalTheme: 'classic',
    haloArch: 'none',
    sidekickProp: 'none',
    sidekickSide: 'right',
    propNumber: '#1',
    cakeTopper: false,
    medallionMode: false,
    medallionShape: 'circle',
    medallionCouple: 'single',
    medallionScale: 1.0,
    medallionY: 0.0,
    medallionRelief: 0.36,
    medallionThickMm: 5.6,
    medallionRing: false,
    medallionRingSize: 1.0,
    medallionShowPlaque: true,
    medallionDeskStand: false,
    medallionMagnet: 'none',
    medallionBackText: '',
    voiceBars: null,
    blisterCard: false,
    studioTheme: 'cyan',
    activeOccasion: null,
    lastFootprintMm: 75,
    viewMode: 'color',
    museumFinish: 'original',
    turntable: false,
    showPlate: true,
    heightMm: 150,
    savedBodyHeightMm: 150,
    plaqueText: 'AVATAR 3D',
    plaqueIcon: 'none',
    backPlaqueText: '',
    blisterSub: 'LIMITED EDITION'
  };

  let scene, camera, renderer, controls;
  let hemiLight, keyLight, fillLight, rimLight;
  let avatarRoot, sceneExtrasGroup, selectionRingMesh, buildPlateGroup, gltfLoader;
  let slots = [];
  let webcamStream = null;
  let toastTimer = null;
  let resculptQueued = false;

  // 360° Studio Turntable Video Recorder state
  let recordState = { active: false, recorder: null, chunks: [], startTime: 0, durationMs: 5500, startRotY: 0 };

  // RAM-Only Undo / Redo History (100% Ephemeral RAM, Zero localStorage, Zero Cloud!)
  const undoStack = [];
  const redoStack = [];
  let isApplyingHistory = false;
  let lastMedallionMetrics = null;

  const sharedBaseMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.44, metalness: 0.16 });
  const sharedPlaqueMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.26, metalness: 0.72 });
  const sharedAccentMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.24, metalness: 0.72 });
  const textPlateMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.26, metalness: 0.55 });

  function getActiveSlot() {
    return slots[state.activeSlot] || slots[0];
  }

  function clearGroup(group, disposeGeo = false) {
    if (!group) return;
    while (group.children.length) {
      const ch = group.children[0];
      group.remove(ch);
      if (disposeGeo) {
        ch.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
      }
    }
  }

  function createAvatarSlot(index) {
    const slotRoot = new THREE.Group();
    slotRoot.name = `Avatar_Slot_${index}`;
    slotRoot.userData.slotIndex = index;

    const scalePivot = new THREE.Group();
    scalePivot.name = `Scale_Pivot_${index}`;
    slotRoot.add(scalePivot);

    const bodyGroup = new THREE.Group();
    bodyGroup.name = `Body_Group_${index}`;
    scalePivot.add(bodyGroup);

    const headSocketGroup = new THREE.Group();
    headSocketGroup.name = `Head_Socket_${index}`;
    scalePivot.add(headSocketGroup);

    const badgeGroup = new THREE.Group();
    badgeGroup.name = `Badge_Group_${index}`;
    scalePivot.add(badgeGroup);

    const faceSession = window.AvatarFaceEngine.createSession();
    const headBundle = faceSession.createHeadGroup();
    headSocketGroup.add(headBundle.group);

    const defaultModels = ['orbital_astronaut', 'valkyrie_queen', 'designer_chibi'];
    const defaultHairs = ['short_fade', 'long_straight', 'spiky_hero'];
    const defaultHeights = [1.0, 0.96, 0.78];

    return {
      index,
      initialized: false,
      slotRoot,
      scalePivot,
      bodyGroup,
      headSocketGroup,
      badgeGroup,
      faceSession,
      headBundle,
      hairGroup: null,
      beardGroup: null,
      accGroup: null,
      customHairGLB: null,
      hairMat: new THREE.MeshStandardMaterial({ color: '#2c1e16', roughness: 0.44, metalness: 0.05 }),
      beardMat: new THREE.MeshStandardMaterial({ color: '#2c1e16', roughness: 0.50, metalness: 0.04 }),
      accMainMat: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.34, metalness: 0.36 }),
      accTrimMat: new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.22, metalness: 0.78 }),
      accAccentMat: new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.24, metalness: 0.72 }),
      accSecondaryMat: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.36, metalness: 0.32 }),
      badgeMat: new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.65 }),
      modelId: defaultModels[index] || 'orbital_astronaut',
      spec: null,
      heightScale: defaultHeights[index] || 1.0,
      poseYawDeg: 0,
      reliefDepth: 1.0,
      noseScale: 0.95,
      expression: 'neutral',
      headScaleMult: 1.0,
      headTilt: 0,
      featherEdge: 0.14,
      ovalRotDeg: 0,
      faceBrightness: 0.94,
      basePhotoSkinHex: null,
      skinTintActive: false,
      hairStyle: defaultHairs[index] || 'short_fade',
      hairScale: 1.0,
      hairY: 0.0,
      hairZ: 0.0,
      beardStyle: 'none',
      beardScale: 1.0,
      beardY: 0.0,
      beardZ: 0.0,
      accessories: new Set(),
      accScale: 1.0,
      accY: 0.0,
      accZ: 0.0,
      accTilt: 0,
      chestBadge: '',
      badgeBack: true,
      statusText: '',
      statusSuccess: false,
      colors: {
        costume: '#ffffff',
        secondary: '#334155',
        accent: '#ea580c',
        skin: '#e8b490',
        hair: '#2c1e16',
        beard: '#2c1e16',
        accMain: '#1e293b',
        accAccent: '#eab308',
        base: '#1e293b',
        plaque: '#f97316'
      }
    };
  }

  // ==========================================================================
  // PROCEDURAL STUDIO HDR SOFTBOX ENVIRONMENT MAP
  // ==========================================================================
  function createStudioEnvironmentMap(rendererRef) {
    const pmrem = new THREE.PMREMGenerator(rendererRef);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0b1222);

    const topLight = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    topLight.position.set(0, 7, 1); topLight.rotation.x = Math.PI / 2;
    envScene.add(topLight);

    const keyBox = new THREE.Mesh(new THREE.PlaneGeometry(8, 10), new THREE.MeshBasicMaterial({ color: 0xfff3e0, side: THREE.DoubleSide }));
    keyBox.position.set(6, 3.5, 5); keyBox.lookAt(0, 1, 0);
    envScene.add(keyBox);

    const rimBox = new THREE.Mesh(new THREE.PlaneGeometry(8, 10), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide }));
    rimBox.position.set(-6, 3, -5); rimBox.lookAt(0, 1, 0);
    envScene.add(rimBox);

    const fillBox = new THREE.Mesh(new THREE.PlaneGeometry(5, 8), new THREE.MeshBasicMaterial({ color: 0xbae6fd, side: THREE.DoubleSide }));
    fillBox.position.set(-6, 2.5, 4); fillBox.lookAt(0, 1, 0);
    envScene.add(fillBox);

    const rt = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    return rt.texture;
  }

  function initThree() {
    const canvas = document.getElementById('three-canvas');
    const stage = document.getElementById('viewport-stage');

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, stage.clientWidth / stage.clientHeight, 0.05, 50);
    camera.position.set(0.32, 1.42, 3.15);

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(stage.clientWidth, stage.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputEncoding = THREE.sRGBEncoding;

    scene.environment = createStudioEnvironmentMap(renderer);

    controls = new THREE.OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 0.94, 0);
    controls.minDistance = 0.45;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = Math.PI * 0.52;

    hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.52);
    scene.add(hemiLight);

    keyLight = new THREE.DirectionalLight(0xfffaf0, 1.35);
    keyLight.position.set(2.6, 4.4, 3.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.8;
    keyLight.shadow.camera.right = 2.8;
    keyLight.shadow.camera.top = 2.8;
    keyLight.shadow.camera.bottom = -0.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    fillLight = new THREE.DirectionalLight(0xbae6fd, 0.48);
    fillLight.position.set(-2.8, 2.2, 2.0);
    scene.add(fillLight);

    rimLight = new THREE.DirectionalLight(0x38bdf8, 0.82);
    rimLight.position.set(0.0, 2.8, -3.4);
    scene.add(rimLight);

    buildPlateGroup = createBambuBuildPlate();
    scene.add(buildPlateGroup);

    avatarRoot = new THREE.Group();
    avatarRoot.name = 'Avatar_Root';
    scene.add(avatarRoot);

    sceneExtrasGroup = new THREE.Group();
    sceneExtrasGroup.name = 'Scene_Extras_Group';
    avatarRoot.add(sceneExtrasGroup);

    // Glowing cyan floor ring marking the currently selected figurine in Couple / Family Mode (NOT exported!)
    selectionRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.285, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
    );
    selectionRingMesh.rotation.x = -Math.PI / 2;
    selectionRingMesh.position.y = 0.146;
    selectionRingMesh.visible = false;
    selectionRingMesh.userData.ignoreExport = true;
    selectionRingMesh.userData.isHelper = true;
    avatarRoot.add(selectionRingMesh);

    // 3 Independent Avatar Slots (Solo = 0, Couple = 0+1, Family = 0+1+2!)
    slots = [createAvatarSlot(0), createAvatarSlot(1), createAvatarSlot(2)];
    slots[1].slotRoot.visible = false;
    slots[2].slotRoot.visible = false;
    avatarRoot.add(slots[0].slotRoot, slots[1].slotRoot, slots[2].slotRoot);

    gltfLoader = new THREE.GLTFLoader();

    // DIRECT 3D CLICK-TO-SELECT AVATAR IN COUPLE / FAMILY MODE!
    let downPt = null;
    canvas.addEventListener('pointerdown', (e) => { downPt = { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener('pointerup', (e) => {
      if (!downPt || state.squadCount < 2 || state.medallionMode) return;
      if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 6) return; // was an orbit drag!
      const rect = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, camera);
      const visibleSlotRoots = [];
      for (let i = 0; i < state.squadCount; i++) visibleSlotRoots.push(slots[i].slotRoot);
      const hits = rc.intersectObjects(visibleSlotRoots, true);
      if (hits.length > 0) {
        let cur = hits[0].object;
        while (cur && cur.userData.slotIndex === undefined) cur = cur.parent;
        if (cur && cur.userData.slotIndex !== undefined && cur.userData.slotIndex !== state.activeSlot) {
          selectAvatarSlot(cur.userData.slotIndex);
        }
      }
    });

    window.addEventListener('resize', () => {
      camera.aspect = stage.clientWidth / stage.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(stage.clientWidth, stage.clientHeight);
    });

    animate();
  }

  function createBambuBuildPlate() {
    const g = new THREE.Group();
    const plateSize = 2.56;
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(plateSize, 0.024, plateSize),
      new THREE.MeshStandardMaterial({ color: 0x0b1222, roughness: 0.65, metalness: 0.35 })
    );
    plate.position.y = -0.012; plate.receiveShadow = true;
    g.add(plate);
    const grid = new THREE.GridHelper(plateSize, 16, 0x0ea5e9, 0x1e293b);
    grid.position.y = 0.001; g.add(grid);
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(plateSize, 0.004, plateSize));
    const border = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 }));
    border.position.y = 0.002; g.add(border);
    return g;
  }

  function animate() {
    requestAnimationFrame(animate);
    if (recordState.active && avatarRoot) {
      const elapsed = performance.now() - recordState.startTime;
      const frac = Math.min(1, elapsed / recordState.durationMs);
      avatarRoot.rotation.y = recordState.startRotY + frac * Math.PI * 2;
      if (frac >= 1) stop360VideoRecording();
    } else if (state.turntable && avatarRoot) {
      avatarRoot.rotation.y += 0.008;
    }
    if (selectionRingMesh && selectionRingMesh.visible) {
      const pulse = 1.0 + 0.045 * Math.sin(performance.now() * 0.005);
      selectionRingMesh.scale.set(pulse, pulse, 1);
    }
    controls.update();
    renderer.render(scene, camera);
  }

  // ==========================================================================
  // 1-CLICK 360° STUDIO TURNTABLE VIDEO RECORDER (WebM @ 60 FPS)
  // ==========================================================================
  function start360VideoRecording() {
    if (recordState.active) { stop360VideoRecording(); return; }
    const canvas = document.getElementById('three-canvas');
    if (!canvas.captureStream || typeof MediaRecorder === 'undefined') {
      showToast('360° Video recording unsupported in this browser.');
      return;
    }
    frameCameraForCurrentMode();
    if (selectionRingMesh) selectionRingMesh.visible = false; // Hide UI selection ring during video!

    const stream = canvas.captureStream(60);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
    recordState = { active: true, recorder, chunks: [], startTime: performance.now(), durationMs: 5500, startRotY: 0 };

    recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) recordState.chunks.push(e.data); };
    recorder.onstop = () => {
      const blob = new Blob(recordState.chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `avatar-3d-${getExportTag()}-360.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(state.lang === 'fr' ? '🎬 Vidéo 360° sauvegardée !' : '🎬 360° Studio Video saved!');
    };

    const btn = document.getElementById('btn-record-360');
    btn.classList.add('recording');
    recorder.start();
    showToast(state.lang === 'fr' ? '🎬 Enregistrement 360° (5.5s)...' : '🎬 Recording 360° Turntable (5.5s)...');
  }

  function stop360VideoRecording() {
    if (!recordState.active) return;
    recordState.active = false;
    if (recordState.recorder && recordState.recorder.state !== 'inactive') {
      recordState.recorder.stop();
    }
    avatarRoot.rotation.y = recordState.startRotY;
    document.getElementById('btn-record-360').classList.remove('recording');
    updateSelectionRing();
  }

  // ==========================================================================
  // MANIFESTS & MODEL LOADER
  // ==========================================================================
  async function loadManifest() {
    try {
      const res = await fetch('models/models.json');
      if (res.ok) { state.manifest = await res.json(); return; }
    } catch (_) {}
    if (window.AVATAR_STUDIO_MANIFEST) state.manifest = window.AVATAR_STUDIO_MANIFEST;
  }

  async function loadHairManifest() {
    try {
      const res = await fetch('models/hair/hair.json');
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) state.hairManifest = list;
      }
    } catch (_) { state.hairManifest = []; }
  }

  function base64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr.buffer;
  }

  async function loadModelIntoSlot(slot, modelId) {
    const spec = state.manifest.find((m) => m.id === modelId) || state.manifest[0];
    if (!spec || !slot) return;

    slot.modelId = spec.id;
    slot.spec = spec;
    slot.initialized = true;
    clearGroup(slot.bodyGroup);

    let gltf = null;
    try {
      gltf = await new Promise((resolve, reject) => gltfLoader.load(spec.file, resolve, undefined, reject));
    } catch (_) {
      const b64 = window.AVATAR_STUDIO_GLB_BASE64 && window.AVATAR_STUDIO_GLB_BASE64[spec.id];
      if (b64) gltf = await new Promise((resolve, reject) => gltfLoader.parse(base64ToArrayBuffer(b64), '', resolve, reject));
    }
    if (!gltf) return;

    const root = gltf.scene;
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const n = obj.name || '';
        const origMap = obj.material && obj.material.map ? obj.material.map : null;
        if (origMap) {
          origMap.encoding = THREE.sRGBEncoding;
          origMap.anisotropy = 4;
          obj.userData.originalMap = origMap;
        }
        const isMetal = !origMap && (n.includes('accent') || n.includes('plaque'));
        const isSkin = !origMap && n.includes('skin');
        obj.material = new THREE.MeshStandardMaterial({
          map: origMap,
          color: origMap ? new THREE.Color('#ffffff') : (obj.material && obj.material.color ? obj.material.color.clone() : new THREE.Color('#cccccc')),
          roughness: origMap ? 0.52 : (isSkin ? 0.55 : isMetal ? 0.24 : 0.46),
          metalness: origMap ? 0.08 : (isSkin ? 0.02 : isMetal ? 0.76 : 0.12),
          envMapIntensity: origMap ? 0.85 : (isMetal ? 1.35 : 0.90)
        });
      }
    });
    slot.bodyGroup.add(root);

    const keepSkin = slot.faceSession.hasPhoto() && spec.id !== 'imperial_bust';
    const preservedSkin = slot.skinTintActive
      ? slot.colors.skin
      : (slot.basePhotoSkinHex || slot.faceSession.getExtractedColors().skin);
    slot.colors = {
      ...slot.colors,
      ...spec.defaultColors,
      skin: keepSkin ? preservedSkin : spec.defaultColors.skin
    };

    if (!slot.customHairGLB || slot.hairStyle !== slot.customHairGLB.id) {
      slot.hairStyle = spec.defaultHair || 'short_fade';
    }
    slot.accessories = new Set(spec.defaultAccessory && spec.defaultAccessory !== 'none' ? [spec.defaultAccessory] : []);

    await rebuildHairAndAccessoriesForSlot(slot);
    rebuildChestBadgeForSlot(slot);
    updateSceneLayout();
    updateSquadBarsUI();

    if (slot.index === state.activeSlot) syncUIForActiveSlot();
  }

  function loadCustomGLBFile(file) {
    const slot = getActiveSlot();
    const reader = new FileReader();
    reader.onload = () => {
      gltfLoader.parse(reader.result, '', (gltf) => {
        clearGroup(slot.bodyGroup);
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const s = 1.48 / (size.y || 1);
        root.scale.setScalar(s);
        root.updateMatrixWorld(true);
        const box2 = new THREE.Box3().setFromObject(root);
        const center = new THREE.Vector3();
        box2.getCenter(center);
        root.position.set(-center.x, -box2.min.y, -center.z);
        root.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true; o.receiveShadow = true;
            if (o.material && o.material.map) {
              o.material.map.encoding = THREE.sRGBEncoding;
              o.userData.originalMap = o.material.map;
            }
            if (!o.name.startsWith('zone_')) o.name = 'zone_costume';
          }
        });
        slot.bodyGroup.add(root);
        slot.modelId = 'custom_glb';
        slot.spec = {
          id: 'custom_glb', headPos: [0, 1.58, 0], headScale: 0.96, headRotX: 0,
          plaquePos: [0, 0.082, 0.38], plaqueSize: [0.34, 0.082], defaultColors: { ...slot.colors }
        };
        rebuildChestBadgeForSlot(slot);
        updateSceneLayout();
        updateSquadBarsUI();
        showToast('Custom .GLB body loaded!');
      });
    };
    reader.readAsArrayBuffer(file);
  }

  // ==========================================================================
  // CUSTOM .GLB HAIR LOADER + HAIR ENGINE
  // ==========================================================================
  function normalizeHairGLBScene(rawScene, opts = {}) {
    const wrapper = new THREE.Group();
    wrapper.name = 'glb_hair_wrapper';
    const root = rawScene.clone(true);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3(); box.getSize(size);
    const s = ((opts.scale || 1.0) * 0.305) / Math.max(size.x, size.z, 0.001);
    root.scale.setScalar(s);
    root.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3(); box2.getCenter(center);
    root.position.set(-center.x, 0.205 + (opts.yOffset || 0) - box2.max.y, -center.z + (opts.zOffset || -0.012));
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.name = 'zone_hair'; obj.castShadow = true; obj.receiveShadow = true;
        if (obj.material && obj.material.map) {
          obj.material.map.encoding = THREE.sRGBEncoding;
          obj.userData.originalMap = obj.material.map;
        }
      }
    });
    wrapper.add(root);
    return wrapper;
  }

  async function loadRegistryHairTemplate(entry) {
    if (state.hairGlbCache.has(entry.id)) return state.hairGlbCache.get(entry.id);
    const gltf = await new Promise((resolve, reject) => gltfLoader.load(entry.file, resolve, undefined, reject));
    const norm = normalizeHairGLBScene(gltf.scene, entry);
    state.hairGlbCache.set(entry.id, norm);
    return norm;
  }

  function loadCustomHairGLBFile(file) {
    const slot = getActiveSlot();
    const reader = new FileReader();
    reader.onload = () => {
      gltfLoader.parse(reader.result, '', async (gltf) => {
        const cleanName = file.name.replace(/\.(glb|gltf)$/i, '').slice(0, 18) || 'Custom Hair';
        const template = normalizeHairGLBScene(gltf.scene);
        slot.customHairGLB = { id: 'custom_glb_hair', name: cleanName, template };
        slot.hairStyle = 'custom_glb_hair';
        await rebuildHairAndAccessoriesForSlot(slot);
        renderHairChips();
        showToast(`3D Hair .GLB "${cleanName}" fitted!`);
      });
    };
    reader.readAsArrayBuffer(file);
  }

  function cloneHairTemplateWithSlotMaterial(template, slot) {
    const clone = template.clone(true);
    clone.traverse((obj) => {
      if (obj.isMesh) {
        obj.name = 'zone_hair'; obj.castShadow = true; obj.receiveShadow = true;
        if (obj.userData.originalMap) {
          obj.material = new THREE.MeshStandardMaterial({ map: obj.userData.originalMap, color: new THREE.Color('#ffffff'), roughness: 0.45, metalness: 0.05 });
        } else {
          obj.material = slot.hairMat;
        }
      }
    });
    return clone;
  }

  function applyGroomTransformsForSlot(slot, refreshMedallion = true) {
    if (!slot) return;
    if (refreshMedallion && state.medallionMode && lastMedallionMetrics) {
      restoreMedallionHeadVerticesForSlot(slot);
    }
    if (slot.hairGroup) {
      slot.hairGroup.scale.setScalar(slot.hairScale || 1.0);
      slot.hairGroup.position.set(0, slot.hairY || 0, slot.hairZ || 0);
    }
    if (slot.beardGroup) {
      slot.beardGroup.scale.setScalar(slot.beardScale || 1.0);
      slot.beardGroup.position.set(0, slot.beardY || 0, slot.beardZ || 0);
    }
    if (slot.accGroup) {
      slot.accGroup.scale.setScalar(slot.accScale || 1.0);
      slot.accGroup.position.set(0, slot.accY || 0, slot.accZ || 0);
      slot.accGroup.rotation.set(((slot.accTilt || 0) * Math.PI) / 180, 0, 0);
    }
    if (refreshMedallion && state.medallionMode && lastMedallionMetrics) {
      applyMedallionHeadClamp(slot, lastMedallionMetrics);
    }
  }

  async function rebuildHairAndAccessoriesForSlot(slot) {
    if (!slot || !slot.headBundle) return;
    restoreMedallionHeadVerticesForSlot(slot);
    if (slot.hairGroup) slot.headBundle.group.remove(slot.hairGroup);
    if (slot.beardGroup) slot.headBundle.group.remove(slot.beardGroup);
    if (slot.accGroup) slot.headBundle.group.remove(slot.accGroup);

    const regEntry = state.hairManifest.find((h) => h.id === slot.hairStyle);
    if (slot.hairStyle === 'custom_glb_hair' && slot.customHairGLB && slot.customHairGLB.template) {
      slot.hairGroup = cloneHairTemplateWithSlotMaterial(slot.customHairGLB.template, slot);
    } else if (regEntry) {
      try { slot.hairGroup = cloneHairTemplateWithSlotMaterial(await loadRegistryHairTemplate(regEntry), slot); }
      catch (_) { slot.hairGroup = window.AvatarHairLibrary.buildHair('short_fade', slot.hairMat); }
    } else {
      slot.hairGroup = window.AvatarHairLibrary.buildHair(slot.hairStyle, slot.hairMat);
    }

    slot.beardGroup = window.AvatarHairLibrary.buildBeard(slot.beardStyle, slot.beardMat);
    slot.accGroup = window.AvatarHairLibrary.buildAccessories(slot.accessories, slot.accTrimMat, slot.accMainMat);
    slot.headBundle.group.add(slot.hairGroup, slot.beardGroup, slot.accGroup);
    applyGroomTransformsForSlot(slot, false);
    if (state.medallionMode && lastMedallionMetrics) {
      applyMedallionHeadClamp(slot, lastMedallionMetrics);
    }
    applyColorsAndViewMode();
    updateHudStats();
  }

  // ==========================================================================
  // 3D CHEST / JERSEY NUMBER & INITIALS BADGE (Raycast-Fitted)
  // ==========================================================================
  function rebuildChestBadgeForSlot(slot) {
    if (!slot) return;
    clearGroup(slot.badgeGroup, true);
    const txt = (slot.chestBadge || '').trim().toUpperCase();
    if (!txt || state.medallionMode || !slot.spec) { updateHudStats(); return; }

    slot.bodyGroup.updateMatrixWorld(true);
    const meshes = [];
    slot.bodyGroup.traverse((o) => {
      if (o.isMesh && o.visible && !(o.name || '').includes('base') && !(o.name || '').includes('plaque')) meshes.push(o);
    });

    const invPivot = new THREE.Matrix4().copy(slot.scalePivot.matrixWorld).invert();
    const hy = (slot.spec.headPos && slot.spec.headPos[1]) || 1.58;
    const isChibi = slot.modelId === 'designer_chibi';
    const isBust = slot.modelId === 'imperial_bust';
    const chestY = isChibi ? hy - 0.42 : (isBust ? hy - 0.56 : hy - 0.39);
    const backY = isChibi ? hy - 0.42 : (isBust ? hy - 0.54 : hy - 0.37);

    const raycaster = new THREE.Raycaster();
    const probeZ = (y, fromZ, dirZ, fallbackZ) => {
      if (!meshes.length) return fallbackZ;
      const originW = new THREE.Vector3(0, y, fromZ).applyMatrix4(slot.scalePivot.matrixWorld);
      const targetW = new THREE.Vector3(0, y, fromZ + dirZ).applyMatrix4(slot.scalePivot.matrixWorld);
      raycaster.set(originW, targetW.sub(originW).normalize());
      const hits = raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) return hits[0].point.clone().applyMatrix4(invPivot).z;
      return fallbackZ;
    };

    const zFront = probeZ(chestY, 0.85, -1, 0.165);
    const frontW = txt.length === 1 ? 0.11 : (txt.length === 2 ? 0.155 : 0.195);
    const frontMesh = window.AvatarExporters.build3DTextPlate(txt, frontW, isChibi ? 0.115 : 0.135, 0.024, slot.badgeMat);
    if (frontMesh) {
      frontMesh.name = 'zone_accent';
      frontMesh.position.set(0, chestY, zFront - 0.008);
      frontMesh.userData.amsColor = slot.colors.accent;
      slot.badgeGroup.add(frontMesh);
    }

    if (slot.badgeBack && !isBust) {
      const zBack = probeZ(backY, -0.85, 1, -0.155);
      const backW = txt.length === 1 ? 0.145 : (txt.length === 2 ? 0.21 : 0.25);
      const backMesh = window.AvatarExporters.build3DTextPlate(txt, backW, isChibi ? 0.145 : 0.185, 0.024, slot.badgeMat);
      if (backMesh) {
        backMesh.name = 'zone_accent';
        backMesh.position.set(0, backY, zBack + 0.008);
        backMesh.rotation.y = Math.PI;
        backMesh.userData.amsColor = slot.colors.accent;
        slot.badgeGroup.add(backMesh);
      }
    }

    applyColorsAndViewMode();
    updateHudStats();
  }

  // ==========================================================================
  // MASTER LAYOUT MANAGER (Solo/Couple/Family + 5 Pedestals + Halo + Medallion)
  // ==========================================================================
  function updateSelectionRing() {
    if (!selectionRingMesh) return;
    if (state.squadCount >= 2 && !state.medallionMode && !recordState.active) {
      const active = getActiveSlot();
      selectionRingMesh.position.set(active.slotRoot.position.x, 0.146, active.slotRoot.position.z);
      selectionRingMesh.visible = true;
    } else {
      selectionRingMesh.visible = false;
    }
  }

  // ==========================================================================
  // ZERO BACK-POKE-THROUGH CLAMP FOR MEDALLION PORTRAITS (Reversible & 0 Open Edges!)
  // ==========================================================================
  function restoreMedallionHeadVerticesForSlot(slot) {
    if (!slot || !slot.headBundle) return;
    slot.headBundle.group.traverse((obj) => {
      if (obj.isMesh && obj.geometry && obj.geometry.attributes.position && obj.userData._medOrigPos) {
        const pos = obj.geometry.attributes.position;
        if (pos.array.length === obj.userData._medOrigPos.length) {
          pos.array.set(obj.userData._medOrigPos);
          pos.needsUpdate = true;
          obj.geometry.computeVertexNormals();
        }
        delete obj.userData._medOrigPos;
      }
    });
  }

  function applyMedallionHeadClamp(slot, metrics) {
    if (!slot || !slot.headBundle || !metrics || !avatarRoot) return;
    restoreMedallionHeadVerticesForSlot(slot);

    // Ensure safe floor stays STRICTLY inside solid front wall (never pokes out back OR into back magnet socket!)
    const magnetSpec = (window.AvatarExporters.MAGNET_SOCKETS || []).find((m) => m.id === state.medallionMagnet);
    const magnetD = magnetSpec && magnetSpec.d > 0 ? Math.min(magnetSpec.d, Math.max(0.014, metrics.T - 0.016)) : 0;
    const safeFloorZ = Math.max(metrics.backZ + magnetD + 0.005, metrics.frontZ - 0.014);
    const blendZone = 0.006;

    avatarRoot.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(avatarRoot.matrixWorld).invert();
    const relMat = new THREE.Matrix4();
    const invRelMat = new THREE.Matrix4();
    const v = new THREE.Vector3();

    slot.headBundle.group.traverse((obj) => {
      if (!obj.isMesh || !obj.visible || !obj.geometry || !obj.geometry.attributes.position) return;
      const pos = obj.geometry.attributes.position;
      obj.userData._medOrigPos = new Float32Array(pos.array);

      relMat.multiplyMatrices(invRoot, obj.matrixWorld);
      invRelMat.copy(relMat).invert();
      let modified = false;

      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(relMat);
        if (v.z < safeFloorZ + blendZone) {
          // Smooth strictly-monotonic compression keeping ALL back vertices > safeFloorZ (ZERO poke-through, 0 open edges!)
          const delta = v.z - (safeFloorZ + blendZone); // <= 0
          v.z = safeFloorZ + blendZone * Math.exp(delta * 26);
          v.applyMatrix4(invRelMat);
          pos.setXYZ(i, v.x, v.y, v.z);
          modified = true;
        }
      }
      if (modified) {
        pos.needsUpdate = true;
        obj.geometry.computeVertexNormals();
      }
    });
  }

  function updateSceneLayout() {
    clearGroup(sceneExtrasGroup, true);
    const medPanel = document.getElementById('medallion-pro-panel');
    if (medPanel) medPanel.classList.toggle('open', !!state.medallionMode);
    const ringSizeWrap = document.getElementById('med-ring-size-wrap');
    if (ringSizeWrap) ringSizeWrap.style.display = state.medallionMode && state.medallionRing ? 'flex' : 'none';
    const s0 = slots[0];

    // Always restore original round head vertices first!
    for (const s of slots) restoreMedallionHeadVerticesForSlot(s);

    // 1. LUXURY 3D MEDALLION PRO STUDIO (7 Shapes + Magnet Socket + Couple Twin/Puzzle + Desk Stand + 100% Flat Back!)
    if (state.medallionMode) {
      const T = Math.max(0.032, Math.min(0.115, (state.medallionThickMm || 5.6) * 0.0086));
      const medRes = window.AvatarExporters.buildCollectorMedallion({
        shape: state.medallionShape,
        thickness: T,
        withBailRing: state.medallionRing,
        bailScale: state.medallionRingSize,
        showPlaque: state.medallionShowPlaque,
        labelText: state.plaqueText,
        iconId: state.plaqueIcon,
        backText: state.medallionBackText,
        magnetSocket: state.medallionMagnet,
        withDeskStand: state.medallionDeskStand,
        coupleMode: state.medallionCouple,
        voiceBars: state.voiceBars,
        baseMat: sharedBaseMat,
        accentMat: sharedAccentMat,
        textMat: textPlateMat
      });
      lastMedallionMetrics = medRes;
      sceneExtrasGroup.add(medRes.group);

      const activeMedCount = state.medallionCouple === 'single' ? 1 : 2;
      slots.forEach((s, i) => {
        const show = i < activeMedCount;
        s.slotRoot.visible = show;
        s.slotRoot.position.set(0, 0, 0);
        s.slotRoot.rotation.set(0, 0, 0);
        s.scalePivot.scale.setScalar(1);
        s.scalePivot.position.set(0, 0, 0);
        s.bodyGroup.visible = false;
        s.badgeGroup.visible = false;
        if (!show) return;

        // Hide neck plug & ears cleanly inside coin so ONLY crisp sculpted face + hair emerge!
        if (s.headBundle) {
          if (s.headBundle.plug) s.headBundle.plug.visible = false;
          s.headBundle.group.traverse((o) => { if ((o.name || '').includes('ear')) o.visible = false; });
        }
        const anchor = medRes.headAnchors[i] || medRes.headAnchors[0];
        const ms = s.headScaleMult * (state.medallionScale || 1.0);
        const relZ = (state.medallionRelief || 0.36) * ms;
        s.headSocketGroup.position.set(anchor.x, anchor.y + (state.medallionY || 0), medRes.frontZ - 0.004);
        s.headSocketGroup.scale.set(anchor.scale * ms, anchor.scale * ms, relZ);
        s.headSocketGroup.rotation.set(s.headTilt * 0.01745, 0, 0);
        applyMedallionHeadClamp(s, medRes);
      });

      updateSelectionRing();
      applyColorsAndViewMode();
      updateHudStats();
      if (undoStack.length > 0) scheduleUndoPush();
      return;
    }

    lastMedallionMetrics = null;
    // Restore normal ears & neck plugs outside Medallion Mode
    for (const s of slots) {
      if (s.headBundle) {
        if (s.headBundle.plug) s.headBundle.plug.visible = true;
        s.headBundle.group.traverse((o) => { if ((o.name || '').includes('ear')) o.visible = true; });
      }
    }

    // 2. SOLO (1) / COUPLE (2) / FAMILY (3) DIORAMA CAST LAYOUT
    const hasSidekick = !!(state.sidekickProp && state.sidekickProp !== 'none');
    const extraWidthFactor = hasSidekick ? (state.sidekickSide === 'both' ? 0.62 : 0.36) : 0;
    const useSharedThematicPedestal = state.squadCount >= 2 || state.pedestalTheme !== 'classic' || state.cakeTopper || hasSidekick;
    const sp = state.squadSpacing;
    const xPositions = state.squadCount === 1 ? [0]
      : state.squadCount === 2 ? [-sp, sp]
      : [-sp * 1.48, 0, sp * 1.48];
    const defaultYaws = state.squadCount === 1 ? [0]
      : state.squadCount === 2 ? [0.14, -0.14]
      : [0.18, 0, -0.18];

    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      const active = i < state.squadCount;
      s.slotRoot.visible = active;
      s.bodyGroup.visible = active;
      s.badgeGroup.visible = active;
      if (!active) continue;

      // Hide per-model built-in pedestal when using a Thematic Diorama Pedestal, Cake Topper, Sidekick, or Couple/Family shared base!
      s.bodyGroup.traverse((obj) => {
        if (!obj.isMesh) return;
        const n = (obj.name || '').toLowerCase();
        if (n.includes('base') || n.includes('plaque')) obj.visible = !useSharedThematicPedestal;
      });

      s.slotRoot.position.set(xPositions[i], 0, i === 1 && state.squadCount === 3 ? -0.04 : 0);
      s.slotRoot.rotation.set(0, defaultYaws[i] + (s.poseYawDeg * Math.PI) / 180, 0);

      // Family Height Scaling anchored right on the pedestal floor (y = 0.136) so boots NEVER float!
      const hSc = state.squadCount >= 2 ? s.heightScale : 1.0;
      const floorY = 0.136;
      s.scalePivot.scale.setScalar(hSc);
      s.scalePivot.position.set(0, floorY * (1 - hSc), 0);

      // Auto-seat bust / own-plinth models cleanly onto the shared pedestal top!
      if (useSharedThematicPedestal) {
        s.scalePivot.updateMatrixWorld(true);
        const bodyBox = new THREE.Box3();
        s.bodyGroup.traverse((o) => { if (o.isMesh && o.visible) bodyBox.expandByObject(o); });
        if (!bodyBox.isEmpty() && bodyBox.min.y > 0.165) {
          s.scalePivot.position.y -= (bodyBox.min.y - 0.134);
        } else if (!bodyBox.isEmpty() && bodyBox.min.y < 0.04) {
          // Own-plinth models (Bust / Titan) lift cleanly onto top of thematic pedestal!
          s.scalePivot.position.y += (0.132 - bodyBox.min.y);
        }
      }

      updateHeadTransformForSlot(s);
    }

    // 3. CAKE TOPPER OR 9 THEMATIC/FUNCTIONAL PEDESTALS + CENTERED FRONT/BACK 3D TEXT
    const hasFrontLabel = state.plaqueText.trim() || (state.plaqueIcon && state.plaqueIcon !== 'none');
    const backGiftClean = (state.backPlaqueText || '').trim();

    if (useSharedThematicPedestal) {
      const ped = state.cakeTopper
        ? window.AvatarExporters.buildCakeTopperBase(state.squadCount, extraWidthFactor, sharedBaseMat, sharedPlaqueMat, sharedAccentMat)
        : window.AvatarExporters.buildThematicPedestal(state.pedestalTheme, state.squadCount, sharedBaseMat, sharedPlaqueMat, sharedAccentMat, extraWidthFactor);
      sceneExtrasGroup.add(ped.group);

      if (hasFrontLabel) {
        const frontTxt = window.AvatarExporters.build3DTextPlate(
          state.plaqueText, ped.plaqueW * 0.88, ped.plaqueH * 0.64, 0.016, textPlateMat, state.plaqueIcon
        );
        if (frontTxt) {
          frontTxt.position.set(0, ped.plaqueY + 0.002, ped.plaqueFrontZ);
          frontTxt.rotation.x = state.cakeTopper ? -0.08 : -0.10;
          frontTxt.userData.amsColor = '#ffffff';
          sceneExtrasGroup.add(frontTxt);
        }
      }
      if (backGiftClean && !state.blisterCard) {
        const backBar = new THREE.Mesh(new THREE.BoxGeometry(ped.plaqueW * 0.90, ped.plaqueH * 0.90, 0.032), sharedPlaqueMat);
        backBar.position.set(0, ped.plaqueY, ped.plaqueBackZ);
        backBar.rotation.x = 0.10; backBar.name = 'zone_plaque';
        sceneExtrasGroup.add(backBar);
        const backTxt = window.AvatarExporters.build3DTextPlate(backGiftClean, ped.plaqueW * 0.80, ped.plaqueH * 0.60, 0.015, textPlateMat);
        if (backTxt) {
          backTxt.position.set(0, ped.plaqueY, ped.plaqueBackZ - 0.016);
          backTxt.rotation.set(0.10, Math.PI, 0);
          backTxt.userData.amsColor = '#ffffff';
          sceneExtrasGroup.add(backTxt);
        }
      }
    } else if (s0.spec) {
      const [px, py, pz] = s0.spec.plaquePos || [0, 0.080, 0.38];
      const [pw, ph] = s0.spec.plaqueSize || [0.34, 0.078];
      if (hasFrontLabel) {
        const textMesh = window.AvatarExporters.build3DTextPlate(state.plaqueText, pw * 0.86, ph * 0.68, 0.015, textPlateMat, state.plaqueIcon);
        if (textMesh) {
          textMesh.position.set(px, py + 0.002, pz + 0.014);
          textMesh.rotation.x = -0.12;
          textMesh.userData.amsColor = '#ffffff';
          sceneExtrasGroup.add(textMesh);
        }
      }
      if (backGiftClean && !state.blisterCard) {
        const backZ = -(Math.max(0.26, pz - 0.008));
        const backBar = new THREE.Mesh(new THREE.BoxGeometry(pw * 1.02, ph * 0.96, 0.030), sharedPlaqueMat);
        backBar.position.set(0, py, backZ); backBar.rotation.x = 0.12; backBar.name = 'zone_plaque';
        sceneExtrasGroup.add(backBar);
        const backTxt = window.AvatarExporters.build3DTextPlate(backGiftClean, pw * 0.86, ph * 0.68, 0.015, textPlateMat);
        if (backTxt) {
          backTxt.position.set(0, py, backZ - 0.015);
          backTxt.rotation.set(0.12, Math.PI, 0);
          backTxt.userData.amsColor = '#ffffff';
          sceneExtrasGroup.add(backTxt);
        }
      }
    }

    // 3B. 3D SIDEKICK COMPANION / PROP STANDING BESIDE THE AVATAR ON THE PEDESTAL!
    if (hasSidekick) {
      const sidekickGrp = window.AvatarExporters.buildSidekickProps(
        state.sidekickProp, state.sidekickSide, state.squadCount, state.squadSpacing, state.propNumber,
        sharedBaseMat, sharedAccentMat, slots[0].accSecondaryMat, textPlateMat
      );
      sceneExtrasGroup.add(sidekickGrp);
    }

    // 4. 3D HALO ARCH BACKLIGHT FRAME (Cyber Portal / Romantic Heart Arch / Royal Arch!)
    if (state.haloArch && state.haloArch !== 'none') {
      const arch = window.AvatarExporters.buildHaloArch(
        state.haloArch, state.squadCount, sharedBaseMat, sharedAccentMat, extraWidthFactor, state.cakeTopper
      );
      sceneExtrasGroup.add(arch);
    }

    // 5. COLLECTOR BLISTER-CARD BACKPLATE (Solo / Couple / Family — auto-hidden in Cake Topper!)
    if (state.blisterCard && !state.cakeTopper) {
      const card = window.AvatarExporters.buildCollectorBlisterCard(
        state.squadCount, state.plaqueText, state.blisterSub,
        sharedBaseMat, sharedAccentMat, textPlateMat, state.plaqueIcon, extraWidthFactor
      );
      sceneExtrasGroup.add(card);
    }

    // 6. 3D VOICEPRINT SOUNDWAVE STRIP ON PEDESTAL BACK OR BLISTER CARD HEADER!
    if (state.voiceBars && state.voiceBars.length > 0) {
      if (state.blisterCard && !state.cakeTopper) {
        const vw = window.AvatarExporters.buildVoiceWaveBars(state.voiceBars, 0.72, 0.095, 0.018, sharedAccentMat);
        vw.position.set(0, 1.88, -0.31);
        sceneExtrasGroup.add(vw);
      } else {
        const backZ = useSharedThematicPedestal ? -0.47 : -0.39;
        const vwW = state.squadCount >= 3 ? 0.84 : (state.squadCount === 2 ? 0.64 : 0.34);
        const vw = window.AvatarExporters.buildVoiceWaveBars(state.voiceBars, vwW, 0.068, 0.016, sharedAccentMat);
        vw.position.set(0, backGiftClean ? 0.038 : 0.080, backZ);
        vw.rotation.y = Math.PI;
        sceneExtrasGroup.add(vw);
      }
    }

    for (let i = 0; i < state.squadCount; i++) {
      if ((slots[i].chestBadge || '').trim()) rebuildChestBadgeForSlot(slots[i]);
    }

    updateSelectionRing();
    applyColorsAndViewMode();
    updateHudStats();
    if (undoStack.length > 0) scheduleUndoPush();
  }

  function updateHeadTransformForSlot(slot) {
    if (!slot || !slot.spec || !slot.headSocketGroup) return;
    if (state.medallionMode && lastMedallionMetrics) {
      const anchor = lastMedallionMetrics.headAnchors[slot.index] || lastMedallionMetrics.headAnchors[0];
      const ms = slot.headScaleMult * (state.medallionScale || 1.0);
      const relZ = (state.medallionRelief || 0.36) * ms;
      slot.headSocketGroup.position.set(anchor.x, anchor.y + (state.medallionY || 0), lastMedallionMetrics.frontZ - 0.004);
      slot.headSocketGroup.scale.set(anchor.scale * ms, anchor.scale * ms, relZ);
      slot.headSocketGroup.rotation.set(slot.headTilt * 0.01745, 0, 0);
      applyMedallionHeadClamp(slot, lastMedallionMetrics);
      return;
    }
    const [hx, hy, hz] = slot.spec.headPos;
    const finalScale = (slot.spec.headScale || 1.0) * slot.headScaleMult;
    slot.headSocketGroup.position.set(hx, hy, hz);
    slot.headSocketGroup.scale.setScalar(finalScale);
    slot.headSocketGroup.rotation.set((slot.spec.headRotX || 0) + slot.headTilt * 0.01745, 0, 0);
  }

  // ==========================================================================
  // COLORS, 1-CLICK MUSEUM FINISHES & LIVE BAMBU AMS PREVIEW
  // ==========================================================================
  function computeSkinTintColor(baseHex, targetHex) {
    const b = new THREE.Color(baseHex || '#e8b490');
    const t = new THREE.Color(targetHex || '#e8b490');
    const r = Math.min(1.42, Math.max(0.08, t.r / Math.max(0.18, b.r)));
    const g = Math.min(1.42, Math.max(0.08, t.g / Math.max(0.18, b.g)));
    const bl = Math.min(1.42, Math.max(0.08, t.b / Math.max(0.18, b.b)));
    return new THREE.Color().setRGB(r, g, bl);
  }

  function applyColorsAndViewMode() {
    const isWire = state.viewMode === 'wire';
    const isSculpt = state.viewMode === 'sculpt';
    const sculptColor = '#e2e8f0';
    const finishSpec = MUSEUM_FINISHES.find((f) => f.id === state.museumFinish) || MUSEUM_FINISHES[0];
    const isMonoFinish = !isSculpt && !!finishSpec.hex;
    const isAmsPreview = !isSculpt && !!finishSpec.isAmsPreview;
    const activeAmsHexes = [];

    const s0 = slots[0];
    sharedBaseMat.color.set(isSculpt ? sculptColor : s0.colors.base);
    sharedBaseMat.wireframe = isWire;
    sharedPlaqueMat.color.set(isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : s0.colors.plaque));
    sharedPlaqueMat.wireframe = isWire;
    sharedAccentMat.color.set(isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : s0.colors.accent));
    sharedAccentMat.roughness = isMonoFinish ? finishSpec.roughness : 0.24;
    sharedAccentMat.metalness = isMonoFinish ? finishSpec.metalness : 0.72;
    sharedAccentMat.wireframe = isWire;
    textPlateMat.color.set(isSculpt ? '#cbd5e1' : '#ffffff');
    textPlateMat.wireframe = isWire;

    sceneExtrasGroup.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.userData.finishOverrideHex = null;
      const n = (obj.name || '').toLowerCase();
      if (n.includes('plaque_text')) obj.userData.amsColor = '#ffffff';
      else if (n.includes('plaque')) obj.userData.amsColor = isMonoFinish ? finishSpec.hex : s0.colors.plaque;
      else if (n.includes('accent')) obj.userData.amsColor = isMonoFinish ? finishSpec.hex : s0.colors.accent;
      else if (n.includes('secondary')) obj.userData.amsColor = isMonoFinish ? finishSpec.hex : s0.colors.secondary;
      else if (n.includes('base')) obj.userData.amsColor = s0.colors.base;
    });

    for (const slot of slots) {
      if (!slot) continue;
      // Keep crisp FULL-COLOR 3D portrait & natural hair even in Medallion Coin mode (use Museum Finish for Gold/Bronze/Marble!)
      const effHairHex = isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : slot.colors.hair);
      slot.hairMat.color.set(effHairHex);
      slot.hairMat.roughness = isMonoFinish ? finishSpec.roughness : 0.44;
      slot.hairMat.metalness = isMonoFinish ? finishSpec.metalness : 0.05;
      if (slot.hairMat.userData.strandReady) {
        if (!slot.hairMat.userData.savedMap && slot.hairMat.map) slot.hairMat.userData.savedMap = slot.hairMat.map;
        slot.hairMat.map = (isSculpt || isMonoFinish || isAmsPreview) ? null : (slot.hairMat.userData.savedMap || null);
        slot.hairMat.needsUpdate = true;
      }
      slot.hairMat.wireframe = isWire;

      // Dedicated Beard Material (independent color!)
      const effBeardHex = isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : (slot.colors.beard || slot.colors.hair));
      slot.beardMat.color.set(effBeardHex);
      slot.beardMat.roughness = isMonoFinish ? finishSpec.roughness : 0.50;
      slot.beardMat.metalness = isMonoFinish ? finishSpec.metalness : 0.04;
      if (slot.beardMat.userData.strandReady) {
        if (!slot.beardMat.userData.savedMap && slot.beardMat.map) slot.beardMat.userData.savedMap = slot.beardMat.map;
        slot.beardMat.map = (isSculpt || isMonoFinish || isAmsPreview) ? null : (slot.beardMat.userData.savedMap || null);
        slot.beardMat.needsUpdate = true;
      }
      slot.beardMat.wireframe = isWire;

      // Dedicated Accessory Main & Trim Materials (independent colors!)
      const effAccMainHex = isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : (slot.colors.accMain || slot.colors.secondary));
      const effAccTrimHex = isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : (slot.colors.accAccent || slot.colors.accent));
      slot.accMainMat.color.set(effAccMainHex);
      slot.accMainMat.roughness = isMonoFinish ? finishSpec.roughness : 0.34;
      slot.accMainMat.metalness = isMonoFinish ? finishSpec.metalness : 0.36;
      slot.accMainMat.wireframe = isWire;
      slot.accTrimMat.color.set(effAccTrimHex);
      slot.accTrimMat.roughness = isMonoFinish ? finishSpec.roughness : 0.22;
      slot.accTrimMat.metalness = isMonoFinish ? finishSpec.metalness : 0.78;
      slot.accTrimMat.wireframe = isWire;

      slot.accAccentMat.color.set(isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : slot.colors.accent));
      slot.accAccentMat.roughness = isMonoFinish ? finishSpec.roughness : 0.24;
      slot.accAccentMat.metalness = isMonoFinish ? finishSpec.metalness : 0.72;
      slot.accAccentMat.wireframe = isWire;
      slot.accSecondaryMat.color.set(isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : slot.colors.secondary));
      slot.accSecondaryMat.wireframe = isWire;
      slot.badgeMat.color.set(isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : slot.colors.accent));
      slot.badgeMat.wireframe = isWire;

      if (slot.headBundle) {
        const isStatueHead = slot.modelId === 'imperial_bust';
        let headMap = null;
        if (!isSculpt && !isMonoFinish && !isStatueHead) {
          headMap = isAmsPreview ? (slot.headBundle.amsTexture || slot.headBundle.faceTexture) : slot.headBundle.faceTexture;
        }
        const effSkin = isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : slot.colors.skin);
        slot.headBundle.headMat.map = headMap;
        if (headMap) {
          // Fix #3: Manually editing Skin/Face (#col-skin) visibly tints the 3D photo face LIVE & matches .3MF 1:1!
          if (slot.skinTintActive && slot.basePhotoSkinHex) {
            slot.headBundle.headMat.color.copy(computeSkinTintColor(slot.basePhotoSkinHex, effSkin));
          } else {
            slot.headBundle.headMat.color.set('#ffffff');
          }
        } else {
          slot.headBundle.headMat.color.set(effSkin);
        }
        slot.headBundle.headMat.roughness = isSculpt ? 0.45 : (isMonoFinish ? finishSpec.roughness : 0.54);
        slot.headBundle.headMat.metalness = isSculpt ? 0.06 : (isMonoFinish ? finishSpec.metalness : 0.02);
        slot.headBundle.headMat.wireframe = isWire;
        slot.headBundle.headMat.needsUpdate = true;

        slot.headBundle.earMat.color.set(effSkin);
        slot.headBundle.earMat.roughness = slot.headBundle.headMat.roughness;
        slot.headBundle.earMat.metalness = slot.headBundle.headMat.metalness;
        slot.headBundle.earMat.wireframe = isWire;

        slot.headBundle.group.traverse((obj) => {
          if (!obj.isMesh) return;
          obj.castShadow = true; obj.receiveShadow = true;
          obj.userData.finishOverrideHex = isMonoFinish ? finishSpec.hex : null;
          const n = (obj.name || '').toLowerCase();
          if (n.includes('beard')) {
            obj.userData.amsColor = effBeardHex;
          } else if (n.includes('hair')) {
            obj.userData.amsColor = effHairHex;
            if (obj.userData.originalMap && obj.material) {
              obj.material.map = (isSculpt || isMonoFinish) ? null : obj.userData.originalMap;
              obj.material.color.set(isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : '#ffffff'));
              obj.material.wireframe = isWire; obj.material.needsUpdate = true;
            }
          } else if (n.includes('acc_accent')) obj.userData.amsColor = effAccTrimHex;
          else if (n.includes('acc_main')) obj.userData.amsColor = effAccMainHex;
          else if (n.includes('accent')) obj.userData.amsColor = isMonoFinish ? finishSpec.hex : slot.colors.accent;
          else if (n.includes('secondary')) obj.userData.amsColor = isMonoFinish ? finishSpec.hex : slot.colors.secondary;
          else if (n.includes('skin') || n.includes('head')) obj.userData.amsColor = effSkin;
        });
      }

      slot.badgeGroup.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.userData.finishOverrideHex = isMonoFinish ? finishSpec.hex : null;
        obj.userData.amsColor = isMonoFinish ? finishSpec.hex : slot.colors.accent;
      });

      slot.bodyGroup.traverse((obj) => {
        if (!obj.isMesh) return;
        const n = (obj.name || '').toLowerCase();
        const isBaseOrPlaque = n.includes('base') || n.includes('plaque');
        let hex = slot.colors.costume;
        if (n.includes('secondary')) hex = slot.colors.secondary;
        else if (n.includes('accent')) hex = slot.colors.accent;
        else if (n.includes('skin')) hex = slot.colors.skin;
        else if (n.includes('base')) hex = slot.colors.base;
        else if (n.includes('plaque')) hex = slot.colors.plaque;

        if (isMonoFinish && !n.includes('base')) {
          hex = finishSpec.hex;
          obj.userData.finishOverrideHex = finishSpec.hex;
        } else {
          obj.userData.finishOverrideHex = null;
        }

        obj.userData.amsColor = hex;
        if (obj.material) {
          let bakedTintInMap = false;
          if (obj.userData.originalMap) {
            if (isSculpt || isMonoFinish) {
              obj.material.map = null;
            } else if (isAmsPreview) {
              // Fix #1: Re-quantize Bambu AMS preview WITH current suit tint so preview matches .3MF & Peinture 3MF 1:1!
              const tintKey = (hex || '#FFFFFF').toUpperCase();
              if (!obj.userData.amsQuantized || obj.userData.amsQuantizedTint !== tintKey) {
                if (obj.userData.amsQuantized && obj.userData.amsQuantized.texture) {
                  obj.userData.amsQuantized.texture.dispose();
                }
                obj.userData.amsQuantized = window.AvatarExporters.buildQuantizedAmsTexture(obj.userData.originalMap, obj.geometry, tintKey);
                obj.userData.amsQuantizedTint = tintKey;
              }
              if (obj.userData.amsQuantized && obj.userData.amsQuantized.texture) {
                obj.material.map = obj.userData.amsQuantized.texture;
                bakedTintInMap = true;
              } else {
                obj.material.map = obj.userData.originalMap;
              }
              if (slot.index === state.activeSlot && obj.userData.amsQuantized && obj.userData.amsQuantized.hexColors) {
                obj.userData.amsQuantized.hexColors.forEach((hc) => { if (!activeAmsHexes.includes(hc)) activeAmsHexes.push(hc); });
              }
            } else {
              obj.material.map = obj.userData.originalMap;
            }
          }
          obj.material.color.set(isSculpt ? sculptColor : (bakedTintInMap ? '#ffffff' : hex));
          if (isMonoFinish && !isBaseOrPlaque) {
            obj.material.roughness = finishSpec.roughness;
            obj.material.metalness = finishSpec.metalness;
          } else if (!isBaseOrPlaque && obj.userData.originalMap) {
            obj.material.roughness = 0.52;
            obj.material.metalness = 0.08;
          }
          obj.material.wireframe = isWire;
          obj.material.needsUpdate = true;
        }
      });
    }

    const swatchBar = document.getElementById('ams-swatch-bar');
    const swatchDots = document.getElementById('ams-swatch-dots');
    if (swatchBar && swatchDots) {
      if (isAmsPreview) {
        const activeSlot = getActiveSlot();
        const extra = [activeSlot.colors.skin, activeSlot.colors.hair].filter((c) => c && !activeAmsHexes.includes(c.toUpperCase()));
        const allSwatches = [...activeAmsHexes, ...extra].slice(0, 6);
        swatchDots.innerHTML = allSwatches.map((hex) => `<span class="ams-swatch-circle" style="background:${hex}" title="${hex}"></span>`).join('');
        swatchBar.classList.add('visible');
      } else {
        swatchBar.classList.remove('visible');
      }
    }
  }

  // ==========================================================================
  // HUD LIVE STATS + SMART BAMBU PRINT ASSISTANT
  // ==========================================================================
  function updateHudStats() {
    if (!avatarRoot) return;
    avatarRoot.updateMatrixWorld(true);

    const box = new THREE.Box3();
    let tris = 0;
    avatarRoot.traverse((o) => {
      if (o.isMesh && o.visible && !o.userData.ignoreExport && o.geometry) {
        let p = o.parent, vis = true;
        while (p) { if (!p.visible || p.userData.ignoreExport) { vis = false; break; } p = p.parent; }
        if (!vis) return;
        box.expandByObject(o);
        tris += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3;
      }
    });
    if (box.isEmpty()) return;

    const size = new THREE.Vector3(); box.getSize(size);
    const scaleMm = state.heightMm / (size.y || 1);
    const wMm = Math.round(size.x * scaleMm);
    const dMm = Math.round(size.z * scaleMm);
    const hMm = Math.round(state.heightMm);

    if (buildPlateGroup) {
      const unitsPer256Mm = (256 / state.heightMm) * (size.y || 1.8);
      const plateRatio = unitsPer256Mm / 2.56;
      buildPlateGroup.scale.set(plateRatio, 1, plateRatio);
      buildPlateGroup.visible = state.showPlate;
    }

    const densityFactor = state.medallionMode ? 0.42 : (state.blisterCard ? 0.20 : 0.22);
    const approxVolCm3 = (wMm * dMm * hMm * densityFactor) / 1000;
    const estGrams = Math.max(state.medallionMode ? 7 : 14, Math.round(approxVolCm3 * 0.36));

    document.getElementById('hud-dims').textContent = `${wMm} × ${dMm} × ${hMm} mm`;
    document.getElementById('hud-weight').textContent = `~${estGrams} g PLA`;
    document.getElementById('hud-tris').textContent = Math.round(tris).toLocaleString();

    const finishSpec = MUSEUM_FINISHES.find((f) => f.id === state.museumFinish);
    const amsOverhead = (finishSpec && finishSpec.hex) || state.medallionMode ? 1.0 : 1.28;
    const totalMins = Math.max(18, Math.round((estGrams * 2.9 + hMm * 0.22) * amsOverhead));
    const hrs = Math.floor(totalMins / 60), mins = totalMins % 60;
    document.getElementById('hud-print-time').textContent = hrs > 0 ? `~${hrs}h ${String(mins).padStart(2, '0')}m` : `~${mins} min`;
    document.getElementById('hud-print-cost').textContent = `~${(estGrams * 0.022).toFixed(2)} €`;

    const dict = window.AVATAR_I18N[state.lang] || window.AVATAR_I18N.en;
    document.getElementById('print-slicer-tip').textContent = state.medallionMode
      ? dict.tipMedallion
      : (state.cakeTopper ? dict.tipCakeTopper : (state.squadCount >= 2 ? dict.tipSquad : dict.tipFull));

    // BAMBU BUILD PLATE FIT CHECKER (A1 Mini 180mm / A1-P1S-X1C 256mm + 1-Click Auto-Fit!)
    const maxFootprint = Math.max(wMm, dMm);
    state.lastFootprintMm = maxFootprint;
    const fitBar = document.getElementById('bed-fit-bar');
    const fitText = document.getElementById('bed-fit-text');
    if (fitBar && fitText) {
      fitBar.classList.remove('bed-ok-x1c', 'bed-warn');
      if (maxFootprint <= 176) {
        fitText.textContent = dict.bedFitsMini;
      } else if (maxFootprint <= 250) {
        fitBar.classList.add('bed-ok-x1c');
        fitText.textContent = dict.bedFitsX1C;
      } else {
        fitBar.classList.add('bed-warn');
        fitText.textContent = `${dict.bedTooWide} (${maxFootprint}mm)`;
      }
    }
  }

  // ==========================================================================
  // PHOTO PROCESSING + LIVE INTERACTIVE OVAL FOR ACTIVE SLOT
  // ==========================================================================
  async function handlePortraitImageForSlot(slot, imgElement, autoHairHint = null) {
    const isCurrent = slot.index === state.activeSlot;
    const previewCanvas = isCurrent ? document.getElementById('face-preview-canvas') : null;
    if (isCurrent) {
      document.getElementById('photo-placeholder').classList.add('hidden');
      document.getElementById('photo-preview-wrap').classList.add('has-photo');
      document.getElementById('photo-dropzone').classList.add('has-photo-active');
      document.getElementById('oval-help-tip').style.display = 'block';
    }

    restoreMedallionHeadVerticesForSlot(slot);
    const res = await slot.faceSession.processPhoto(imgElement, slot.headBundle, {
      reliefDepth: slot.reliefDepth, noseScale: slot.noseScale, featherEdge: slot.featherEdge,
      faceBrightness: slot.faceBrightness, expression: slot.expression, previewCanvas
    });

    if (res.oval) slot.ovalRotDeg = Math.round((res.oval.rot * 180) / Math.PI);
    slot.basePhotoSkinHex = res.colors.skin;
    slot.skinTintActive = false;
    if (slot.modelId !== 'imperial_bust') slot.colors.skin = res.colors.skin;
    if (autoHairHint && slot.spec) {
      slot.hairStyle = autoHairHint;
      await rebuildHairAndAccessoriesForSlot(slot);
    }
    if (state.medallionMode && lastMedallionMetrics) applyMedallionHeadClamp(slot, lastMedallionMetrics);

    const dict = window.AVATAR_I18N[state.lang] || window.AVATAR_I18N.en;
    slot.statusSuccess = true;
    slot.statusText = res.detected ? dict.statusDetected.replace('{pts}', res.landmarksCount) : dict.statusFallback;

    applyColorsAndViewMode();
    if (slot.index === state.activeSlot) syncUIForActiveSlot();
  }

  function resculptActiveSlotLive() {
    const slot = getActiveSlot();
    if (!slot || !slot.faceSession.hasPhoto() || resculptQueued) return;
    resculptQueued = true;
    requestAnimationFrame(() => {
      resculptQueued = false;
      restoreMedallionHeadVerticesForSlot(slot);
      const res = slot.faceSession.applySculptAndTexture(slot.headBundle, {
        reliefDepth: slot.reliefDepth, noseScale: slot.noseScale, featherEdge: slot.featherEdge,
        faceBrightness: slot.faceBrightness, expression: slot.expression,
        previewCanvas: document.getElementById('face-preview-canvas')
      });
      if (state.medallionMode && lastMedallionMetrics) applyMedallionHeadClamp(slot, lastMedallionMetrics);
      if (res && res.colors) {
        slot.basePhotoSkinHex = res.colors.skin;
        if (!slot.skinTintActive && slot.modelId !== 'imperial_bust') {
          slot.colors.skin = res.colors.skin;
          syncColorInputs();
        }
      }
      applyColorsAndViewMode();
    });
  }

  async function openWebcamModal() {
    const modal = document.getElementById('webcam-modal');
    const video = document.getElementById('webcam-video');
    try {
      webcamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } });
      video.srcObject = webcamStream;
      modal.classList.add('open');
    } catch (_) {
      showToast('Camera unavailable (launch via START_AVATAR_3D_STUDIO.bat for localhost camera access)');
    }
  }

  function closeWebcamModal() {
    document.getElementById('webcam-modal').classList.remove('open');
    if (webcamStream) { webcamStream.getTracks().forEach((t) => t.stop()); webcamStream = null; }
  }

  function captureWebcam() {
    const video = document.getElementById('webcam-video');
    const c = document.createElement('canvas');
    c.width = video.videoWidth || 640; c.height = video.videoHeight || 480;
    const ctx = c.getContext('2d');
    ctx.translate(c.width, 0); ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, c.width, c.height);
    closeWebcamModal();
    handlePortraitImageForSlot(getActiveSlot(), c);
  }

  // ==========================================================================
  // SQUAD SWITCHING (SOLO / COUPLE / FAMILY) + FLOATING VIEWPORT BAR
  // ==========================================================================
  async function setSquadCount(count) {
    state.squadCount = count;
    if (count >= 2 && state.medallionMode) {
      state.medallionMode = false;
      state.heightMm = state.savedBodyHeightMm || 150;
      document.getElementById('chk-medallion').checked = false;
      syncHeightSliderUI();
    }
    if (state.activeSlot >= count) state.activeSlot = 0;

    // Lazily initialize Avatar 2 (Valkyrie + Female Demo) & Avatar 3 (Chibi + Stylized Demo) on first activation!
    if (count >= 2 && !slots[1].initialized) {
      await loadModelIntoSlot(slots[1], 'valkyrie_queen');
      await handlePortraitImageForSlot(slots[1], window.AvatarFaceEngine.generateDemoPortrait('female'), 'long_straight');
    }
    if (count >= 3 && !slots[2].initialized) {
      await loadModelIntoSlot(slots[2], 'designer_chibi');
      await handlePortraitImageForSlot(slots[2], window.AvatarFaceEngine.generateDemoPortrait('stylized'), 'spiky_hero');
    }

    updateSquadBarsUI();
    updateSceneLayout();
    syncUIForActiveSlot();
    frameCameraForCurrentMode();

    const labels = {
      1: state.lang === 'fr' ? '👤 Mode Solo (1 Figurine)' : '👤 Solo Mode (1 Figurine)',
      2: state.lang === 'fr' ? '💑 Mode Couple — cliquez une figurine en 3D pour éditer sa photo & son corps !' : '💑 Couple Mode — click any figurine in 3D to edit its photo & body!',
      3: state.lang === 'fr' ? '👨‍👩‍👧 Mode Famille (3) — ajustez taille, photo & corps de chacun !' : '👨‍👩‍👧 Family Mode (3) — customize each person’s height, photo & body!'
    };
    showToast(labels[count]);
  }

  function selectAvatarSlot(idx) {
    const maxSlots = state.medallionMode ? (state.medallionCouple === 'single' ? 1 : 2) : state.squadCount;
    if (idx < 0 || idx >= maxSlots) return;
    state.activeSlot = idx;
    syncUIForActiveSlot();
    updateSelectionRing();
    const s = slots[idx];
    const mName = (s.spec && s.spec.name && (s.spec.name[state.lang] || s.spec.name.en)) || `Avatar ${idx + 1}`;
    showToast(`${state.lang === 'fr' ? 'Édition' : 'Editing'}: #${idx + 1} ${mName}`);
  }

  function swapLeftRightSlots() {
    if (state.squadCount < 2) return;
    const rightIdx = state.squadCount === 3 ? 2 : 1;
    // Swap slot objects in slots[] cleanly & update their index tags!
    const tmp = slots[0];
    slots[0] = slots[rightIdx];
    slots[rightIdx] = tmp;
    slots[0].index = 0; slots[0].slotRoot.userData.slotIndex = 0;
    slots[rightIdx].index = rightIdx; slots[rightIdx].slotRoot.userData.slotIndex = rightIdx;
    if (state.activeSlot === 0) state.activeSlot = rightIdx;
    else if (state.activeSlot === rightIdx) state.activeSlot = 0;

    updateSceneLayout();
    updateSquadBarsUI();
    syncUIForActiveSlot();
    showToast(state.lang === 'fr' ? '⇄ Positions inversées !' : '⇄ Swapped Left & Right!');
  }

  function updateSquadBarsUI() {
    const isMedCouple = state.medallionMode && state.medallionCouple !== 'single';
    const effCount = state.medallionMode ? (isMedCouple ? 2 : 1) : state.squadCount;
    const isMulti = effCount >= 2;
    const duoSw = document.getElementById('duo-switcher');
    const vpBar = document.getElementById('viewport-squad-bar');
    const poseCtrl = document.getElementById('squad-pose-controls');

    duoSw.classList.toggle('visible', isMulti);
    duoSw.classList.toggle('cols-3', effCount === 3);
    vpBar.classList.toggle('visible', isMulti);
    poseCtrl.style.display = (isMulti && !state.medallionMode) ? 'flex' : 'none';

    [1, 2, 3].forEach((n) => {
      document.getElementById(`btn-mode-${n}`).classList.toggle('active', state.squadCount === n && !state.medallionMode);
    });

    const posNames = effCount === 3
      ? (state.lang === 'fr' ? ['Gauche', 'Centre', 'Droite'] : ['Left', 'Center', 'Right'])
      : (state.lang === 'fr' ? ['Gauche', 'Droite', ''] : ['Left', 'Right', '']);

    for (let i = 0; i < 3; i++) {
      const show = i < effCount;
      const bL = document.getElementById(`btn-slot-${i}`);
      const bV = document.getElementById(`vp-slot-${i}`);
      bL.style.display = show ? 'block' : 'none';
      bV.style.display = show ? 'inline-flex' : 'none';
      bL.classList.toggle('active', state.activeSlot === i);
      bV.classList.toggle('active', state.activeSlot === i);

      const s = slots[i];
      const em = state.medallionMode ? '🪙' : (MODEL_EMOJIS[s.modelId] || '👤');
      const shortName = state.medallionMode
        ? (state.lang === 'fr' ? `Portrait ${i + 1}` : `Face ${i + 1}`)
        : ((s.spec && s.spec.name && (s.spec.name[state.lang] || s.spec.name.en)) || `Avatar ${i + 1}`).split('(')[0].trim().slice(0, 14);
      bL.textContent = `${em} #${i + 1} ${posNames[i]}`;
      bV.textContent = `${em} ${i + 1}: ${shortName}`;
    }
  }

  // ==========================================================================
  // SYNC UI FOR ACTIVE AVATAR SLOT
  // ==========================================================================
  function syncUIForActiveSlot() {
    const slot = getActiveSlot();
    if (!slot) return;
    updateSquadBarsUI();

    const previewCanvas = document.getElementById('face-preview-canvas');
    const hasPhoto = slot.faceSession.hasPhoto();
    document.getElementById('photo-placeholder').classList.toggle('hidden', hasPhoto);
    document.getElementById('photo-preview-wrap').classList.toggle('has-photo', hasPhoto);
    document.getElementById('photo-dropzone').classList.toggle('has-photo-active', hasPhoto);
    document.getElementById('oval-help-tip').style.display = hasPhoto ? 'block' : 'none';
    if (hasPhoto) slot.faceSession.drawOverlay(previewCanvas);

    const statusEl = document.getElementById('face-status');
    const dict = window.AVATAR_I18N[state.lang] || window.AVATAR_I18N.en;
    statusEl.classList.toggle('success', slot.statusSuccess);
    statusEl.textContent = slot.statusText || dict.statusReady;

    const setSl = (id, valId, v, txt) => {
      document.getElementById(id).value = v;
      document.getElementById(valId).textContent = txt;
    };
    setSl('sl-relief', 'val-relief', slot.reliefDepth, `${Math.round(slot.reliefDepth * 100)}%`);
    setSl('sl-smooth', 'val-smooth', slot.noseScale, `${Math.round(slot.noseScale * 100)}%`);
    setSl('sl-head-scale', 'val-head-scale', slot.headScaleMult, `${Math.round(slot.headScaleMult * 100)}%`);
    setSl('sl-head-tilt', 'val-head-tilt', slot.headTilt, `${slot.headTilt}°`);
    setSl('sl-feather', 'val-feather', slot.featherEdge, `${Math.round(slot.featherEdge * 100)}%`);
    setSl('sl-oval-rot', 'val-oval-rot', slot.ovalRotDeg, `${slot.ovalRotDeg}°`);
    setSl('sl-face-bright', 'val-face-bright', slot.faceBrightness, `${Math.round(slot.faceBrightness * 100)}%`);
    setSl('sl-hair-scale', 'val-hair-scale', slot.hairScale, `${Math.round(slot.hairScale * 100)}%`);
    setSl('sl-hair-y', 'val-hair-y', slot.hairY, `${slot.hairY >= 0 ? '+' : ''}${Math.round(slot.hairY * 1000)}`);
    setSl('sl-hair-z', 'val-hair-z', slot.hairZ || 0, `${(slot.hairZ || 0) >= 0 ? '+' : ''}${Math.round((slot.hairZ || 0) * 1000)}`);
    setSl('sl-beard-scale', 'val-beard-scale', slot.beardScale || 1.0, `${Math.round((slot.beardScale || 1.0) * 100)}%`);
    setSl('sl-beard-y', 'val-beard-y', slot.beardY || 0, `${(slot.beardY || 0) >= 0 ? '+' : ''}${Math.round((slot.beardY || 0) * 1000)}`);
    setSl('sl-beard-z', 'val-beard-z', slot.beardZ || 0, `${(slot.beardZ || 0) >= 0 ? '+' : ''}${Math.round((slot.beardZ || 0) * 1000)}`);
    setSl('sl-acc-scale', 'val-acc-scale', slot.accScale || 1.0, `${Math.round((slot.accScale || 1.0) * 100)}%`);
    setSl('sl-acc-y', 'val-acc-y', slot.accY || 0, `${(slot.accY || 0) >= 0 ? '+' : ''}${Math.round((slot.accY || 0) * 1000)}`);
    setSl('sl-acc-z', 'val-acc-z', slot.accZ || 0, `${(slot.accZ || 0) >= 0 ? '+' : ''}${Math.round((slot.accZ || 0) * 1000)}`);
    setSl('sl-acc-tilt', 'val-acc-tilt', slot.accTilt || 0, `${slot.accTilt || 0}°`);
    setSl('sl-slot-height', 'val-slot-height', slot.heightScale, `${Math.round(slot.heightScale * 100)}%`);
    setSl('sl-slot-yaw', 'val-slot-yaw', slot.poseYawDeg, `${slot.poseYawDeg}°`);

    document.getElementById('inp-chest-badge').value = slot.chestBadge || '';
    document.getElementById('chk-badge-back').checked = !!slot.badgeBack;

    syncColorInputs();
    renderExpressionChips();
    renderModelGrid();
    renderHairChips();
    renderMuseumFinishes();
  }

  function syncHeightSliderUI() {
    document.getElementById('sl-height').value = state.heightMm;
    document.getElementById('val-height').textContent = `${state.heightMm} mm (${(state.heightMm / 10).toFixed(1)} cm)`;
  }

  function frameCameraForCurrentMode() {
    avatarRoot.rotation.y = 0;
    const wideExtra = (state.sidekickProp && state.sidekickProp !== 'none') || state.pedestalTheme === 'desk_stand' || state.pedestalTheme === 'valet_dish';
    if (state.medallionMode) {
      const medWide = state.medallionCouple !== 'single' || state.medallionDeskStand;
      camera.position.set(state.medallionDeskStand ? 0.14 : 0.08, 0.28, medWide ? 1.24 : 0.96);
      controls.target.set(state.medallionDeskStand ? 0.06 : 0, 0.25, 0);
    } else if (state.squadCount === 3) {
      camera.position.set(0.22, 1.58, wideExtra ? 5.55 : 4.95);
      controls.target.set(0, 0.96, 0);
    } else if (state.squadCount === 2) {
      camera.position.set(0.24, 1.48, state.blisterCard || state.haloArch !== 'none' || wideExtra ? 4.55 : 3.85);
      controls.target.set(0, 0.95, 0);
    } else if (state.blisterCard || state.haloArch !== 'none' || wideExtra) {
      camera.position.set(0.28, 1.48, wideExtra ? 3.85 : 3.65);
      controls.target.set(0, 0.98, -0.02);
    } else {
      camera.position.set(0.32, 1.42, 3.15);
      controls.target.set(0, 0.94, 0);
    }
    controls.update();
  }

  // ==========================================================================
  // STUDIO PHOTO ATMOSPHERES, 1-CLICK MAGIC OCCASIONS & SURPRISE ME!
  // ==========================================================================
  function applyStudioTheme(themeId) {
    const spec = STUDIO_THEMES[themeId] || STUDIO_THEMES.cyan;
    state.studioTheme = STUDIO_THEMES[themeId] ? themeId : 'cyan';
    const stage = document.getElementById('viewport-stage');
    if (stage) {
      Object.keys(STUDIO_THEMES).forEach((k) => stage.classList.remove(`theme-${k}`));
      stage.classList.add(`theme-${state.studioTheme}`);
    }
    document.querySelectorAll('.studio-theme-dot').forEach((d) => d.classList.toggle('active', d.dataset.theme === state.studioTheme));
    if (hemiLight) { hemiLight.color.setHex(spec.hemiSky); hemiLight.groundColor.setHex(spec.hemiGnd); hemiLight.intensity = spec.hemiInt; }
    if (keyLight) { keyLight.color.setHex(spec.key); keyLight.intensity = spec.keyInt; }
    if (fillLight) { fillLight.color.setHex(spec.fill); fillLight.intensity = spec.fillInt; }
    if (rimLight) { rimLight.color.setHex(spec.rim); rimLight.intensity = spec.rimInt; }
    if (renderer) renderer.toneMappingExposure = spec.exp;
  }

  async function applyOccasionPreset(preset) {
    state.activeOccasion = preset.id;
    state.medallionMode = false;
    state.blisterCard = false;
    state.cakeTopper = !!preset.cakeTopper;
    state.pedestalTheme = preset.pedestalTheme || 'classic';
    state.haloArch = preset.haloArch || 'none';
    state.sidekickProp = preset.sidekickProp || 'none';
    state.sidekickSide = preset.sidekickSide || 'right';
    state.propNumber = preset.propNumber || '#1';
    state.plaqueText = preset.plaqueText || 'AVATAR 3D';
    state.plaqueIcon = preset.plaqueIcon || 'none';
    state.backPlaqueText = preset.backPlaqueText || '';
    state.museumFinish = 'original';
    state.heightMm = state.savedBodyHeightMm || 150;

    document.getElementById('chk-medallion').checked = false;
    document.getElementById('chk-blister').checked = false;
    document.getElementById('blister-sub-wrap').style.display = 'none';
    document.getElementById('chk-cake-topper').checked = state.cakeTopper;
    document.getElementById('inp-plaque-text').value = state.plaqueText;
    document.getElementById('inp-back-text').value = state.backPlaqueText;
    document.getElementById('inp-prop-number').value = state.propNumber;
    syncHeightSliderUI();

    state.squadCount = preset.squadCount || 1;
    state.activeSlot = 0;

    for (let i = 0; i < state.squadCount; i++) {
      const mId = (preset.models && preset.models[i]) || 'orbital_astronaut';
      await loadModelIntoSlot(slots[i], mId);
      if (!slots[i].faceSession.hasPhoto()) {
        const demoType = i === 1 ? 'female' : (i === 2 ? 'stylized' : 'male');
        await handlePortraitImageForSlot(slots[i], window.AvatarFaceEngine.generateDemoPortrait(demoType));
      }
      slots[i].chestBadge = i === 0 ? (preset.chestBadge || '') : '';
      rebuildChestBadgeForSlot(slots[i]);
    }

    if (preset.colors) {
      slots.forEach((s) => {
        if (preset.colors.base) s.colors.base = preset.colors.base;
        if (preset.colors.plaque) s.colors.plaque = preset.colors.plaque;
        if (preset.colors.accent) s.colors.accent = preset.colors.accent;
        if (preset.colors.secondary) s.colors.secondary = preset.colors.secondary;
      });
    }

    applyStudioTheme(preset.studioTheme || 'cyan');
    renderOccasionPresets();
    renderSidekickChips();
    renderPedestalChips();
    renderHaloChips();
    renderPlaqueIcons();
    updateSquadBarsUI();
    updateSceneLayout();
    syncUIForActiveSlot();
    frameCameraForCurrentMode();
    showToast(`✨ ${preset.label[state.lang] || preset.label.en}`);
  }

  async function randomizeStudio() {
    if (!state.manifest.length) return;
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const slot = getActiveSlot();
    const randModel = pick(state.manifest);
    const randExpr = pick(window.AvatarFaceEngine.EXPRESSIONS || [{ id: 'neutral' }]);
    const randHair = pick(window.AvatarHairLibrary.HAIR_STYLES || [{ id: 'short_fade' }]);
    const randPed = pick(window.AvatarExporters.PEDESTAL_THEMES || [{ id: 'classic' }]);
    const nonEmptyProps = (window.AvatarExporters.SIDEKICK_PROPS || []).filter((p) => p.id !== 'none');
    const randProp = Math.random() < 0.8 && nonEmptyProps.length ? pick(nonEmptyProps).id : 'none';
    const randSide = pick(['left', 'right', 'both']);
    const randHalo = Math.random() < 0.45 ? pick(['cyber_ring', 'heart_arch', 'royal_arch']) : 'none';
    const randTheme = pick(Object.keys(STUDIO_THEMES));

    state.activeOccasion = null;
    state.medallionMode = false;
    state.cakeTopper = false;
    document.getElementById('chk-medallion').checked = false;
    document.getElementById('chk-cake-topper').checked = false;
    state.pedestalTheme = randPed.id;
    state.sidekickProp = randProp;
    state.sidekickSide = randSide;
    state.haloArch = randHalo;
    slot.expression = randExpr.id;

    await loadModelIntoSlot(slot, randModel.id);
    slot.hairStyle = randHair.id;
    await rebuildHairAndAccessoriesForSlot(slot);
    resculptActiveSlotLive();
    applyStudioTheme(randTheme);
    renderOccasionPresets();
    renderSidekickChips();
    renderPedestalChips();
    renderHaloChips();
    updateSceneLayout();
    syncUIForActiveSlot();
    frameCameraForCurrentMode();
    showToast(state.lang === 'fr' ? '🎲 Nouveau mix aléatoire généré !' : '🎲 Fresh random 3D combo created!');
  }

  // ==========================================================================
  // V8: 3D VOICEPRINT RECORDER (100% LOCAL WEB AUDIO), RAM UNDO/REDO & .AVATAR3D FILE
  // ==========================================================================
  function renderVoiceWavePreview() {
    const el = document.getElementById('voice-wave-preview');
    if (!el) return;
    if (!state.voiceBars || !state.voiceBars.length) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    el.style.display = 'flex';
    el.innerHTML = state.voiceBars.map((v) => `<span class="voice-bar-dot" style="height:${Math.round(Math.max(18, v * 100))}%"></span>`).join('');
  }

  async function record3sVoiceWave() {
    const btn = document.getElementById('btn-voice-rec');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast(state.lang === 'fr' ? 'Micro indisponible — utilisez Onde Démo !' : 'Mic unavailable — try Demo Wave!');
      return;
    }
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);
      const samples = [];
      btn.classList.add('recording');
      showToast(state.lang === 'fr' ? '🎙️ Parlez pendant 2.5 secondes...' : '🎙️ Speak for 2.5 seconds...');

      await new Promise((resolve) => {
        const start = performance.now();
        const tick = () => {
          analyser.getByteTimeDomainData(buf);
          let sumSq = 0;
          for (let i = 0; i < buf.length; i++) {
            const d = (buf[i] - 128) / 128;
            sumSq += d * d;
          }
          samples.push(Math.sqrt(sumSq / buf.length));
          if (performance.now() - start < 2400) requestAnimationFrame(tick);
          else resolve();
        };
        tick();
      });

      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      btn.classList.remove('recording');

      // Downsample cleanly to 24 balanced 3D relief bars!
      const bars = [];
      const maxPeak = Math.max(0.06, ...samples);
      for (let i = 0; i < 24; i++) {
        const s0 = Math.floor((i / 24) * samples.length);
        const s1 = Math.max(s0 + 1, Math.floor(((i + 1) / 24) * samples.length));
        let peak = 0;
        for (let k = s0; k < s1; k++) if (samples[k] > peak) peak = samples[k];
        bars.push(Number(Math.max(0.20, Math.min(1.0, (peak / maxPeak) * 0.95 + 0.12)).toFixed(3)));
      }
      state.voiceBars = bars;
      renderVoiceWavePreview();
      updateSceneLayout();
      pushUndoSnapshot();
      showToast(state.lang === 'fr' ? '🎙️ Onde vocale 3D sculptée (100% local) !' : '🎙️ 3D Voiceprint sculpted (100% local)!');
    } catch (_) {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      btn.classList.remove('recording');
      showToast(state.lang === 'fr' ? 'Micro bloqué — lancez via START_AVATAR_3D_STUDIO.bat ou utilisez Onde Démo !' : 'Mic blocked — use localhost or click Demo Wave!');
    }
  }

  function applyDemoVoiceWave() {
    state.voiceBars = [
      0.24, 0.36, 0.62, 0.85, 0.54, 0.95, 0.72, 0.42, 0.30, 0.78, 1.00, 0.88,
      0.60, 0.35, 0.52, 0.92, 0.74, 0.48, 0.82, 0.96, 0.65, 0.40, 0.30, 0.22
    ];
    renderVoiceWavePreview();
    updateSceneLayout();
    pushUndoSnapshot();
    showToast(state.lang === 'fr' ? '🌊 Onde sonore 3D ajoutée !' : '🌊 3D Soundwave added!');
  }

  async function setMedallionCoupleMode(mode) {
    state.medallionCouple = mode;
    if (mode !== 'single' && !slots[1].initialized) {
      await loadModelIntoSlot(slots[1], 'valkyrie_queen');
      await handlePortraitImageForSlot(slots[1], window.AvatarFaceEngine.generateDemoPortrait('female'), 'long_straight');
    }
    if (mode === 'single' && state.activeSlot > 0) state.activeSlot = 0;
    document.querySelectorAll('.side-btn[data-med-couple]').forEach((b) => b.classList.toggle('active', b.dataset.medCouple === mode));
    updateSquadBarsUI();
    updateSceneLayout();
    syncUIForActiveSlot();
    frameCameraForCurrentMode();
    pushUndoSnapshot();
  }

  // --- RAM-ONLY UNDO / REDO (ZERO localStorage, ZERO Cloud!) ---
  function serializeStateSnapshot(includePhotos = false) {
    const gKeys = [
      'squadCount', 'activeSlot', 'squadSpacing', 'pedestalTheme', 'haloArch',
      'sidekickProp', 'sidekickSide', 'propNumber', 'cakeTopper',
      'medallionMode', 'medallionShape', 'medallionCouple', 'medallionScale',
      'medallionY', 'medallionRelief', 'medallionThickMm', 'medallionRing',
      'medallionRingSize', 'medallionShowPlaque', 'medallionDeskStand',
      'medallionMagnet', 'medallionBackText', 'blisterCard', 'studioTheme',
      'museumFinish', 'heightMm', 'savedBodyHeightMm', 'plaqueText', 'plaqueIcon',
      'backPlaqueText', 'blisterSub', 'voiceBars'
    ];
    const gObj = {};
    for (const k of gKeys) gObj[k] = state[k] && Array.isArray(state[k]) ? [...state[k]] : state[k];
    const sArr = slots.map((s) => ({
      modelId: s.modelId, initialized: s.initialized,
      heightScale: s.heightScale, poseYawDeg: s.poseYawDeg,
      reliefDepth: s.reliefDepth, noseScale: s.noseScale, expression: s.expression,
      headScaleMult: s.headScaleMult, headTilt: s.headTilt, featherEdge: s.featherEdge,
      ovalRotDeg: s.ovalRotDeg, faceBrightness: s.faceBrightness,
      hairStyle: s.hairStyle, hairScale: s.hairScale, hairY: s.hairY, hairZ: s.hairZ || 0,
      beardStyle: s.beardStyle, beardScale: s.beardScale || 1.0, beardY: s.beardY || 0, beardZ: s.beardZ || 0,
      accessories: [...s.accessories], accScale: s.accScale || 1.0, accY: s.accY || 0, accZ: s.accZ || 0, accTilt: s.accTilt || 0,
      skinTintActive: !!s.skinTintActive,
      chestBadge: s.chestBadge, badgeBack: s.badgeBack,
      colors: { ...s.colors },
      photo: includePhotos && s.faceSession ? s.faceSession.exportPhotoState() : null
    }));
    return { v: 9, state: gObj, slots: sArr };
  }

  function updateUndoRedoButtons() {
    const bU = document.getElementById('btn-undo');
    const bR = document.getElementById('btn-redo');
    if (bU) bU.disabled = undoStack.length <= 1;
    if (bR) bR.disabled = redoStack.length === 0;
  }

  function pushUndoSnapshot() {
    if (isApplyingHistory || !slots.length) return;
    const raw = JSON.stringify(serializeStateSnapshot(false));
    if (undoStack.length && undoStack[undoStack.length - 1] === raw) return;
    undoStack.push(raw);
    if (undoStack.length > 25) undoStack.shift();
    redoStack.length = 0;
    updateUndoRedoButtons();
  }

  let undoDebounceTimer = null;
  function scheduleUndoPush() {
    if (isApplyingHistory) return;
    clearTimeout(undoDebounceTimer);
    undoDebounceTimer = setTimeout(pushUndoSnapshot, 420);
  }

  async function restoreSnapshotObject(snap, restorePhotos = false) {
    if (!snap || !snap.state || !Array.isArray(snap.slots)) return;
    isApplyingHistory = true;
    try {
      Object.assign(state, snap.state);
      for (let i = 0; i < Math.min(slots.length, snap.slots.length); i++) {
        const s = slots[i];
        const d = snap.slots[i];
        const needModel = d.initialized && d.modelId && d.modelId !== 'custom_glb' && (s.modelId !== d.modelId || !s.initialized);
        if (needModel) await loadModelIntoSlot(s, d.modelId);
        s.heightScale = d.heightScale ?? 1.0;
        s.poseYawDeg = d.poseYawDeg ?? 0;
        s.reliefDepth = d.reliefDepth ?? 1.0;
        s.noseScale = d.noseScale ?? 0.95;
        s.expression = d.expression || 'neutral';
        s.headScaleMult = d.headScaleMult ?? 1.0;
        s.headTilt = d.headTilt ?? 0;
        s.featherEdge = d.featherEdge ?? 0.14;
        s.ovalRotDeg = d.ovalRotDeg ?? 0;
        s.faceBrightness = d.faceBrightness ?? 0.94;
        s.hairStyle = d.hairStyle || 'short_fade';
        s.hairScale = d.hairScale ?? 1.0;
        s.hairY = d.hairY ?? 0;
        s.hairZ = d.hairZ ?? 0;
        s.beardStyle = d.beardStyle || 'none';
        s.beardScale = d.beardScale ?? 1.0;
        s.beardY = d.beardY ?? 0;
        s.beardZ = d.beardZ ?? 0;
        s.accessories = new Set(d.accessories || []);
        s.accScale = d.accScale ?? 1.0;
        s.accY = d.accY ?? 0;
        s.accZ = d.accZ ?? 0;
        s.accTilt = d.accTilt ?? 0;
        s.skinTintActive = !!d.skinTintActive;
        s.chestBadge = d.chestBadge || '';
        s.badgeBack = d.badgeBack !== undefined ? !!d.badgeBack : true;
        if (d.colors) s.colors = { ...s.colors, ...d.colors };

        if (restorePhotos && d.photo && d.photo.dataUrl) {
          const img = await new Promise((resolve) => {
            const im = new Image();
            im.onload = () => resolve(im);
            im.onerror = () => resolve(null);
            im.src = d.photo.dataUrl;
          });
          if (img) {
            await handlePortraitImageForSlot(s, img);
            if (d.photo.oval) {
              s.faceSession.setOvalDirect(d.photo.oval);
              s.faceSession.applySculptAndTexture(s.headBundle, {
                reliefDepth: s.reliefDepth, noseScale: s.noseScale, featherEdge: s.featherEdge,
                faceBrightness: s.faceBrightness, expression: s.expression,
                previewCanvas: i === state.activeSlot ? document.getElementById('face-preview-canvas') : null
              });
            }
          }
        }
        await rebuildHairAndAccessoriesForSlot(s);
        rebuildChestBadgeForSlot(s);
      }

      // Sync all checkboxes, text inputs & Medallion Pro sliders!
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
      setChk('chk-medallion', state.medallionMode);
      setChk('chk-medallion-ring', state.medallionRing);
      setChk('chk-med-plaque', state.medallionShowPlaque);
      setChk('chk-med-stand', state.medallionDeskStand);
      setChk('chk-cake-topper', state.cakeTopper);
      setChk('chk-blister', state.blisterCard);
      const bsw = document.getElementById('blister-sub-wrap');
      if (bsw) bsw.style.display = state.blisterCard ? 'flex' : 'none';
      setVal('inp-plaque-text', state.plaqueText || '');
      setVal('inp-back-text', state.backPlaqueText || '');
      setVal('inp-blister-sub', state.blisterSub || '');
      setVal('inp-prop-number', state.propNumber || '#1');
      setVal('inp-med-back-text', state.medallionBackText || '');
      setVal('sl-med-scale', state.medallionScale);
      document.getElementById('val-med-scale').textContent = `${Math.round(state.medallionScale * 100)}%`;
      setVal('sl-med-y', state.medallionY);
      document.getElementById('val-med-y').textContent = `${state.medallionY >= 0 ? '+' : ''}${Math.round(state.medallionY * 1000)}`;
      setVal('sl-med-relief', state.medallionRelief);
      document.getElementById('val-med-relief').textContent = `${Math.round(state.medallionRelief * 100)}%`;
      setVal('sl-med-thick', state.medallionThickMm);
      document.getElementById('val-med-thick').textContent = `${Number(state.medallionThickMm).toFixed(1)} mm`;
      setVal('sl-med-ring-size', state.medallionRingSize);
      document.getElementById('val-med-ring-size').textContent = `${Math.round(state.medallionRingSize * 100)}%`;
      document.querySelectorAll('.side-btn[data-med-couple]').forEach((b) => b.classList.toggle('active', b.dataset.medCouple === state.medallionCouple));

      syncHeightSliderUI();
      applyStudioTheme(state.studioTheme || 'cyan');
      renderMedallionShapeChips();
      renderMagnetChips();
      renderVoiceWavePreview();
      renderSidekickChips();
      renderPedestalChips();
      renderHaloChips();
      renderPlaqueIcons();
      updateSquadBarsUI();
      updateSceneLayout();
      syncUIForActiveSlot();
    } finally {
      isApplyingHistory = false;
      updateUndoRedoButtons();
    }
  }

  async function performUndo() {
    if (undoStack.length <= 1) return;
    const cur = undoStack.pop();
    redoStack.push(cur);
    const prev = JSON.parse(undoStack[undoStack.length - 1]);
    await restoreSnapshotObject(prev, false);
    showToast(state.lang === 'fr' ? '↩️ Annulé' : '↩️ Undone');
  }

  async function performRedo() {
    if (!redoStack.length) return;
    const nextStr = redoStack.pop();
    undoStack.push(nextStr);
    await restoreSnapshotObject(JSON.parse(nextStr), false);
    showToast(state.lang === 'fr' ? '↪️ Rétabli' : '↪️ Redone');
  }

  function saveProjectLocalFile() {
    const payload = serializeStateSnapshot(true);
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `avatar-3d-${getExportTag()}.avatar3d`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast(state.lang === 'fr' ? '💾 Projet .avatar3d sauvegardé sur votre PC (100% local, zéro cloud) !' : '💾 .avatar3d saved locally to your PC (100% local, zero cloud)!');
  }

  function loadProjectLocalFile(file) {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(reader.result);
        await restoreSnapshotObject(parsed, true);
        frameCameraForCurrentMode();
        pushUndoSnapshot();
        showToast(state.lang === 'fr' ? '📂 Projet .avatar3d restauré depuis votre PC !' : '📂 .avatar3d Project restored from your PC!');
      } catch (err) {
        showToast('Invalid .avatar3d file: ' + err.message);
      }
    };
    reader.readAsText(file);
  }

  // ==========================================================================
  // UI RENDERERS (I18N, OCCASIONS, SIDEKICKS, MEDALLION PRO, MODELS, HAIR, PEDESTALS)
  // ==========================================================================
  function applyI18n() {
    const dict = window.AVATAR_I18N[state.lang] || window.AVATAR_I18N.en;
    document.documentElement.lang = state.lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (dict[k]) el.textContent = dict[k];
    });
    document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('active', b.dataset.lang === state.lang));
    updateSquadBarsUI();
    renderOccasionPresets();
    renderSidekickChips();
    renderMedallionShapeChips();
    renderMagnetChips();
    renderExpressionChips();
    renderMuseumFinishes();
    renderPedestalChips();
    renderHaloChips();
    renderPlaqueIcons();
    renderModelGrid();
    renderHairChips();
    updateHudStats();
  }

  function renderMedallionShapeChips() {
    const wrap = document.getElementById('medallion-shape-chips');
    if (!wrap || !window.AvatarExporters.MEDALLION_SHAPES) return;
    wrap.innerHTML = '';
    for (const ms of window.AvatarExporters.MEDALLION_SHAPES) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (state.medallionShape === ms.id ? ' active' : '');
      b.textContent = ms.label[state.lang] || ms.label.en;
      b.onclick = () => {
        state.medallionShape = ms.id;
        if (state.medallionCouple === 'split_heart') {
          state.medallionCouple = 'single';
          document.querySelectorAll('.side-btn[data-med-couple]').forEach((x) => x.classList.toggle('active', x.dataset.medCouple === 'single'));
        }
        renderMedallionShapeChips();
        updateSquadBarsUI();
        updateSceneLayout();
        scheduleUndoPush();
      };
      wrap.appendChild(b);
    }
  }

  function renderMagnetChips() {
    const wrap = document.getElementById('magnet-chips');
    if (!wrap || !window.AvatarExporters.MAGNET_SOCKETS) return;
    wrap.innerHTML = '';
    for (const mg of window.AvatarExporters.MAGNET_SOCKETS) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (state.medallionMagnet === mg.id ? ' active' : '');
      b.textContent = mg.label[state.lang] || mg.label.en;
      b.onclick = () => {
        state.medallionMagnet = mg.id;
        renderMagnetChips();
        updateSceneLayout();
        scheduleUndoPush();
      };
      wrap.appendChild(b);
    }
  }

  function renderOccasionPresets() {
    const wrap = document.getElementById('occasion-presets');
    if (!wrap) return;
    wrap.innerHTML = '';
    for (const pr of OCCASION_PRESETS) {
      const b = document.createElement('button');
      b.className = 'occasion-btn' + (state.activeOccasion === pr.id ? ' active' : '');
      b.textContent = pr.label[state.lang] || pr.label.en;
      b.onclick = () => applyOccasionPreset(pr);
      wrap.appendChild(b);
    }
  }

  function renderSidekickChips() {
    const wrap = document.getElementById('sidekick-chips');
    if (!wrap || !window.AvatarExporters.SIDEKICK_PROPS) return;
    wrap.innerHTML = '';
    for (const sp of window.AvatarExporters.SIDEKICK_PROPS) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (state.sidekickProp === sp.id ? ' active' : '');
      b.textContent = sp.label[state.lang] || sp.label.en;
      b.onclick = () => {
        state.sidekickProp = sp.id;
        if (sp.id !== 'none' && state.medallionMode) {
          state.medallionMode = false;
          state.heightMm = state.savedBodyHeightMm || 150;
          document.getElementById('chk-medallion').checked = false;
          syncHeightSliderUI();
        }
        renderSidekickChips();
        updateSceneLayout();
        frameCameraForCurrentMode();
        if (sp.id !== 'none') showToast(sp.label[state.lang] || sp.label.en);
      };
      wrap.appendChild(b);
    }
    const optsWrap = document.getElementById('sidekick-options-wrap');
    const numWrap = document.getElementById('prop-num-wrap');
    if (optsWrap) optsWrap.style.display = state.sidekickProp !== 'none' ? 'flex' : 'none';
    if (numWrap) numWrap.style.display = state.sidekickProp === 'giant_number' ? 'flex' : 'none';
    document.querySelectorAll('.side-btn[data-side]').forEach((sb) => sb.classList.toggle('active', sb.dataset.side === state.sidekickSide));
  }

  function renderExpressionChips() {
    const wrap = document.getElementById('expression-chips');
    if (!wrap || !window.AvatarFaceEngine.EXPRESSIONS) return;
    const slot = getActiveSlot();
    wrap.innerHTML = '';
    for (const ex of window.AvatarFaceEngine.EXPRESSIONS) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (slot && slot.expression === ex.id ? ' active' : '');
      b.textContent = ex.label[state.lang] || ex.label.en;
      b.onclick = () => { getActiveSlot().expression = ex.id; renderExpressionChips(); resculptActiveSlotLive(); };
      wrap.appendChild(b);
    }
  }

  function renderMuseumFinishes() {
    const wrap = document.getElementById('finish-chips');
    if (!wrap) return;
    wrap.innerHTML = '';
    for (const fin of MUSEUM_FINISHES) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (state.museumFinish === fin.id ? ' active' : '');
      b.textContent = fin.label[state.lang] || fin.label.en;
      b.onclick = () => {
        state.museumFinish = fin.id;
        renderMuseumFinishes();
        applyColorsAndViewMode();
        updateHudStats();
        showToast(fin.label[state.lang] || fin.label.en);
      };
      wrap.appendChild(b);
    }
  }

  function renderPedestalChips() {
    const wrap = document.getElementById('pedestal-chips');
    if (!wrap || !window.AvatarExporters.PEDESTAL_THEMES) return;
    wrap.innerHTML = '';
    for (const pt of window.AvatarExporters.PEDESTAL_THEMES) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (state.pedestalTheme === pt.id ? ' active' : '');
      b.textContent = pt.label[state.lang] || pt.label.en;
      b.onclick = () => {
        state.pedestalTheme = pt.id;
        if (state.cakeTopper) {
          state.cakeTopper = false;
          document.getElementById('chk-cake-topper').checked = false;
        }
        if (state.medallionMode) {
          state.medallionMode = false;
          state.heightMm = state.savedBodyHeightMm || 150;
          document.getElementById('chk-medallion').checked = false;
          syncHeightSliderUI();
        }
        renderPedestalChips();
        updateSceneLayout();
        frameCameraForCurrentMode();
        showToast(pt.label[state.lang] || pt.label.en);
      };
      wrap.appendChild(b);
    }
  }

  function renderHaloChips() {
    const wrap = document.getElementById('halo-chips');
    if (!wrap || !window.AvatarExporters.HALO_ARCHES) return;
    wrap.innerHTML = '';
    for (const ha of window.AvatarExporters.HALO_ARCHES) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (state.haloArch === ha.id ? ' active' : '');
      b.textContent = ha.label[state.lang] || ha.label.en;
      b.onclick = () => {
        state.haloArch = ha.id;
        if (ha.id !== 'none' && state.medallionMode) {
          state.medallionMode = false;
          state.heightMm = state.savedBodyHeightMm || 150;
          document.getElementById('chk-medallion').checked = false;
          syncHeightSliderUI();
        }
        renderHaloChips();
        updateSceneLayout();
        frameCameraForCurrentMode();
      };
      wrap.appendChild(b);
    }
  }

  function renderPlaqueIcons() {
    const wrap = document.getElementById('plaque-icon-chips');
    if (!wrap || !window.AvatarExporters.PLAQUE_ICONS) return;
    wrap.innerHTML = '';
    for (const ic of window.AvatarExporters.PLAQUE_ICONS) {
      const b = document.createElement('button');
      b.className = 'icon-chip' + (state.plaqueIcon === ic.id ? ' active' : '');
      b.title = ic.label[state.lang] || ic.label.en;
      b.textContent = ic.glyph;
      b.onclick = () => { state.plaqueIcon = ic.id; renderPlaqueIcons(); updateSceneLayout(); };
      wrap.appendChild(b);
    }
  }

  function renderModelGrid() {
    const grid = document.getElementById('model-grid');
    const activeSlot = getActiveSlot();
    grid.innerHTML = '';
    const filtered = state.manifest.filter((m) => {
      if (state.activeCategory === 'all') return true;
      if (state.activeCategory === 'gift') return m.category === 'gift' || m.category === 'statue' || m.category === 'toy';
      return m.category === state.activeCategory;
    });

    for (const m of filtered) {
      const btn = document.createElement('button');
      btn.className = 'model-card' + (activeSlot && m.id === activeSlot.modelId ? ' active' : '');
      const label = (m.name && (m.name[state.lang] || m.name.en)) || m.id;
      const dots = [m.defaultColors.costume, m.defaultColors.secondary, m.defaultColors.accent]
        .filter(Boolean).map((c) => `<span class="swatch-dot" style="background:${c}"></span>`).join('');
      btn.innerHTML = `
        <div class="model-card-top">
          <span class="model-emoji">${MODEL_EMOJIS[m.id] || '🗿'}</span>
          <span class="model-badge">${m.badge || '3D'}</span>
        </div>
        <div class="model-name">${label}</div>
        <div class="model-meta"><span class="swatch-dots">${dots}</span><span>${(m.tris / 1000).toFixed(1)}k △</span></div>`;
      btn.onclick = () => {
        if (state.medallionMode) {
          state.medallionMode = false;
          state.heightMm = state.savedBodyHeightMm || 150;
          document.getElementById('chk-medallion').checked = false;
          syncHeightSliderUI();
          frameCameraForCurrentMode();
        }
        loadModelIntoSlot(getActiveSlot(), m.id);
      };
      grid.appendChild(btn);
    }
  }

  function renderHairChips() {
    const slot = getActiveSlot();
    const hairWrap = document.getElementById('hair-chips');
    const beardWrap = document.getElementById('beard-chips');
    const accWrap = document.getElementById('acc-chips');
    hairWrap.innerHTML = ''; beardWrap.innerHTML = ''; accWrap.innerHTML = '';

    if (slot.customHairGLB) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (slot.hairStyle === slot.customHairGLB.id ? ' active' : '');
      b.textContent = `✨ ${slot.customHairGLB.name}`;
      b.onclick = async () => { slot.hairStyle = slot.customHairGLB.id; await rebuildHairAndAccessoriesForSlot(slot); renderHairChips(); };
      hairWrap.appendChild(b);
    }
    for (const gh of state.hairManifest) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (slot.hairStyle === gh.id ? ' active' : '');
      b.textContent = `⭐ ${(gh.label && (gh.label[state.lang] || gh.label.en)) || gh.id}`;
      b.onclick = async () => { slot.hairStyle = gh.id; await rebuildHairAndAccessoriesForSlot(slot); renderHairChips(); };
      hairWrap.appendChild(b);
    }
    for (const h of window.AvatarHairLibrary.HAIR_STYLES) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (slot.hairStyle === h.id ? ' active' : '');
      b.textContent = h.label[state.lang] || h.label.en;
      b.onclick = async () => { slot.hairStyle = h.id; await rebuildHairAndAccessoriesForSlot(slot); renderHairChips(); };
      hairWrap.appendChild(b);
    }
    for (const bd of window.AvatarHairLibrary.BEARD_STYLES) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (slot.beardStyle === bd.id ? ' active' : '');
      b.textContent = bd.label[state.lang] || bd.label.en;
      b.onclick = async () => { slot.beardStyle = bd.id; await rebuildHairAndAccessoriesForSlot(slot); renderHairChips(); };
      beardWrap.appendChild(b);
    }
    for (const acc of window.AvatarHairLibrary.ACCESSORIES) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (slot.accessories.has(acc.id) ? ' active' : '');
      b.textContent = acc.label[state.lang] || acc.label.en;
      b.onclick = async () => {
        if (slot.accessories.has(acc.id)) slot.accessories.delete(acc.id);
        else slot.accessories.add(acc.id);
        await rebuildHairAndAccessoriesForSlot(slot); renderHairChips();
      };
      accWrap.appendChild(b);
    }

    const hairCtrlWrap = document.getElementById('hair-controls-wrap');
    const beardCtrlWrap = document.getElementById('beard-controls-wrap');
    const accCtrlWrap = document.getElementById('acc-controls-wrap');
    if (hairCtrlWrap) hairCtrlWrap.style.display = slot.hairStyle !== 'none' ? 'flex' : 'none';
    if (beardCtrlWrap) beardCtrlWrap.style.display = slot.beardStyle !== 'none' ? 'flex' : 'none';
    if (accCtrlWrap) accCtrlWrap.style.display = slot.accessories.size > 0 ? 'flex' : 'none';
  }

  function renderPalettePresets() {
    const wrap = document.getElementById('palette-presets');
    wrap.innerHTML = '';
    for (const p of FILAMENT_PRESETS) {
      const b = document.createElement('button');
      b.className = 'preset-btn';
      const dots = [p.colors.costume, p.colors.secondary, p.colors.accent].map((c) => `<span class="swatch-dot" style="background:${c}"></span>`).join('');
      b.innerHTML = `<span>${p.label}</span><span class="swatch-dots">${dots}</span>`;
      b.onclick = () => {
        const slot = getActiveSlot();
        // Fix #2: Quick Filament Presets preserve the user's REAL photo skin tone (never turn the face yellow/grey in 3MF!).
        // Use 1-Click Museum Finish (Carrara Marble, Silk Gold, Antique Bronze) for monochrome statues!
        const preservePhotoSkin = slot.faceSession.hasPhoto() && slot.modelId !== 'imperial_bust';
        const realSkin = slot.basePhotoSkinHex || (slot.faceSession.hasPhoto() ? slot.faceSession.getExtractedColors().skin : p.colors.skin);
        slot.skinTintActive = false;
        slot.colors = {
          ...slot.colors,
          ...p.colors,
          skin: preservePhotoSkin ? realSkin : p.colors.skin,
          beard: p.colors.hair || slot.colors.beard,
          accMain: p.colors.secondary || slot.colors.accMain,
          accAccent: p.colors.accent || slot.colors.accAccent
        };
        slots[0].colors.base = p.colors.base;
        slots[0].colors.plaque = p.colors.plaque;
        slots[0].colors.accent = p.colors.accent;
        syncColorInputs();
        applyColorsAndViewMode();
        scheduleUndoPush();
        showToast(`Preset: ${p.label}`);
      };
      wrap.appendChild(b);
    }
  }

  function syncColorInputs() {
    const slot = getActiveSlot();
    if (!slot) return;
    for (const key of ['costume', 'secondary', 'accent', 'skin', 'hair', 'base', 'plaque']) {
      const inp = document.getElementById(`col-${key}`);
      if (inp && slot.colors[key]) inp.value = slot.colors[key];
    }
    const hairInline = document.getElementById('col-hair-inline');
    if (hairInline && slot.colors.hair) hairInline.value = slot.colors.hair;
    const beardInp = document.getElementById('col-beard');
    if (beardInp && (slot.colors.beard || slot.colors.hair)) beardInp.value = slot.colors.beard || slot.colors.hair;
    const accMainInp = document.getElementById('col-acc-main');
    if (accMainInp && (slot.colors.accMain || slot.colors.secondary)) accMainInp.value = slot.colors.accMain || slot.colors.secondary;
    const accAccentInp = document.getElementById('col-acc-accent');
    if (accAccentInp && (slot.colors.accAccent || slot.colors.accent)) accAccentInp.value = slot.colors.accAccent || slot.colors.accent;
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
  }

  function getExportTag() {
    const parts = [state.medallionMode ? 'medallion-coin' : (state.squadCount === 3 ? 'family-trio' : state.squadCount === 2 ? 'couple-duo' : slots[0].modelId)];
    if (state.cakeTopper && !state.medallionMode) parts.push('cake-topper');
    else if (state.pedestalTheme !== 'classic' && !state.medallionMode) parts.push(state.pedestalTheme);
    if (state.sidekickProp !== 'none' && !state.medallionMode) parts.push(state.sidekickProp);
    if (state.blisterCard && !state.cakeTopper) parts.push('blister');
    return parts.join('-');
  }

  // ==========================================================================
  // ALL UI EVENTS
  // ==========================================================================
  function bindEvents() {
    document.querySelectorAll('.lang-btn').forEach((b) => { b.onclick = () => { state.lang = b.dataset.lang; applyI18n(); }; });
    document.querySelectorAll('.mode-pill').forEach((b) => {
      b.onclick = () => {
        state.viewMode = b.dataset.mode;
        document.querySelectorAll('.mode-pill').forEach((x) => x.classList.toggle('active', x === b));
        applyColorsAndViewMode();
      };
    });
    document.querySelectorAll('.tab-btn').forEach((b) => {
      b.onclick = () => {
        const tab = b.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((x) => x.classList.toggle('active', x === b));
        document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === `pane-${tab}`));
      };
    });
    document.querySelectorAll('.cat-tab').forEach((b) => {
      b.onclick = () => {
        state.activeCategory = b.dataset.cat;
        document.querySelectorAll('.cat-tab').forEach((x) => x.classList.toggle('active', x === b));
        renderModelGrid();
      };
    });

    // Solo (1) / Couple (2) / Family (3) Mode Buttons
    document.getElementById('btn-mode-1').onclick = () => setSquadCount(1);
    document.getElementById('btn-mode-2').onclick = () => setSquadCount(2);
    document.getElementById('btn-mode-3').onclick = () => setSquadCount(3);

    // Slot Switchers (BOTH Left Panel AND Floating Viewport Top Bar!)
    for (let i = 0; i < 3; i++) {
      document.getElementById(`btn-slot-${i}`).onclick = () => selectAvatarSlot(i);
      document.getElementById(`vp-slot-${i}`).onclick = () => selectAvatarSlot(i);
    }
    document.getElementById('vp-swap-btn').onclick = swapLeftRightSlots;
    document.getElementById('btn-swap-sides').onclick = swapLeftRightSlots;

    // Interactive Green Oval Controller
    const previewCanvas = document.getElementById('face-preview-canvas');
    window.AvatarFaceEngine.attachInteractiveOvalController(
      previewCanvas,
      () => getActiveSlot().faceSession,
      (newOval) => {
        const slot = getActiveSlot();
        const deg = Math.round((newOval.rot * 180) / Math.PI);
        slot.ovalRotDeg = deg;
        document.getElementById('sl-oval-rot').value = deg;
        document.getElementById('val-oval-rot').textContent = `${deg}°`;
        resculptActiveSlotLive();
      }
    );

    // Photo Dropzone & Upload
    const photoInput = document.getElementById('photo-input');
    const dropzone = document.getElementById('photo-dropzone');
    dropzone.onclick = () => { if (!getActiveSlot().faceSession.hasPhoto()) photoInput.click(); };
    document.getElementById('btn-upload-photo').onclick = () => photoInput.click();
    photoInput.onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const img = new Image();
      img.onload = () => handlePortraitImageForSlot(getActiveSlot(), img);
      img.src = URL.createObjectURL(f);
      photoInput.value = '';
    };
    dropzone.ondragover = (e) => { e.preventDefault(); dropzone.classList.add('dragover'); };
    dropzone.ondragleave = () => dropzone.classList.remove('dragover');
    dropzone.ondrop = (e) => {
      e.preventDefault(); dropzone.classList.remove('dragover');
      const f = e.dataTransfer.files[0];
      if (!f || !f.type.startsWith('image/')) return;
      const img = new Image();
      img.onload = () => handlePortraitImageForSlot(getActiveSlot(), img);
      img.src = URL.createObjectURL(f);
    };

    document.getElementById('btn-autofit').onclick = () => {
      const slot = getActiveSlot();
      if (!slot.faceSession.hasPhoto()) return;
      const res = slot.faceSession.autoFitOval(previewCanvas, slot.headBundle, {
        reliefDepth: slot.reliefDepth, noseScale: slot.noseScale, featherEdge: slot.featherEdge,
        faceBrightness: slot.faceBrightness, expression: slot.expression
      });
      if (res && res.oval) {
        const deg = Math.round((res.oval.rot * 180) / Math.PI);
        slot.ovalRotDeg = deg;
        document.getElementById('sl-oval-rot').value = deg;
        document.getElementById('val-oval-rot').textContent = `${deg}°`;
      }
      applyColorsAndViewMode();
    };

    document.getElementById('btn-webcam').onclick = openWebcamModal;
    document.getElementById('btn-webcam-capture').onclick = captureWebcam;
    document.getElementById('btn-webcam-cancel').onclick = closeWebcamModal;

    document.getElementById('demo-male').onclick = () => handlePortraitImageForSlot(getActiveSlot(), window.AvatarFaceEngine.generateDemoPortrait('male'), 'short_fade');
    document.getElementById('demo-female').onclick = () => handlePortraitImageForSlot(getActiveSlot(), window.AvatarFaceEngine.generateDemoPortrait('female'), 'long_straight');
    document.getElementById('demo-stylized').onclick = () => handlePortraitImageForSlot(getActiveSlot(), window.AvatarFaceEngine.generateDemoPortrait('stylized'), 'spiky_hero');

    const glbInput = document.getElementById('glb-input');
    document.getElementById('btn-import-glb').onclick = () => glbInput.click();
    glbInput.onchange = (e) => { if (e.target.files[0]) loadCustomGLBFile(e.target.files[0]); glbInput.value = ''; };

    const hairGlbInput = document.getElementById('hair-glb-input');
    document.getElementById('btn-import-hair-glb').onclick = () => hairGlbInput.click();
    hairGlbInput.onchange = (e) => { if (e.target.files[0]) loadCustomHairGLBFile(e.target.files[0]); hairGlbInput.value = ''; };

    // Sliders
    const bindSlider = (id, valId, fmt, cb) => {
      const el = document.getElementById(id), vEl = document.getElementById(valId);
      el.oninput = () => { const v = parseFloat(el.value); vEl.textContent = fmt(v); cb(v); };
    };

    bindSlider('sl-relief', 'val-relief', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().reliefDepth = v; resculptActiveSlotLive(); });
    bindSlider('sl-smooth', 'val-smooth', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().noseScale = v; resculptActiveSlotLive(); });
    bindSlider('sl-head-scale', 'val-head-scale', (v) => `${Math.round(v * 100)}%`, (v) => { const s = getActiveSlot(); s.headScaleMult = v; updateHeadTransformForSlot(s); updateHudStats(); });
    bindSlider('sl-head-tilt', 'val-head-tilt', (v) => `${v}°`, (v) => { const s = getActiveSlot(); s.headTilt = v; updateHeadTransformForSlot(s); });
    bindSlider('sl-feather', 'val-feather', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().featherEdge = v; resculptActiveSlotLive(); });
    bindSlider('sl-oval-rot', 'val-oval-rot', (v) => `${v}°`, (v) => {
      const slot = getActiveSlot(); slot.ovalRotDeg = v;
      slot.faceSession.setOvalRotation((v * Math.PI) / 180, previewCanvas, slot.headBundle, {
        reliefDepth: slot.reliefDepth, noseScale: slot.noseScale, featherEdge: slot.featherEdge,
        faceBrightness: slot.faceBrightness, expression: slot.expression
      });
      applyColorsAndViewMode();
    });
    bindSlider('sl-face-bright', 'val-face-bright', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().faceBrightness = v; resculptActiveSlotLive(); });
    bindSlider('sl-hair-scale', 'val-hair-scale', (v) => `${Math.round(v * 100)}%`, (v) => { const s = getActiveSlot(); s.hairScale = v; applyGroomTransformsForSlot(s); scheduleUndoPush(); });
    bindSlider('sl-hair-y', 'val-hair-y', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 1000)}`, (v) => { const s = getActiveSlot(); s.hairY = v; applyGroomTransformsForSlot(s); scheduleUndoPush(); });
    bindSlider('sl-hair-z', 'val-hair-z', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 1000)}`, (v) => { const s = getActiveSlot(); s.hairZ = v; applyGroomTransformsForSlot(s); scheduleUndoPush(); });
    bindSlider('sl-beard-scale', 'val-beard-scale', (v) => `${Math.round(v * 100)}%`, (v) => { const s = getActiveSlot(); s.beardScale = v; applyGroomTransformsForSlot(s); scheduleUndoPush(); });
    bindSlider('sl-beard-y', 'val-beard-y', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 1000)}`, (v) => { const s = getActiveSlot(); s.beardY = v; applyGroomTransformsForSlot(s); scheduleUndoPush(); });
    bindSlider('sl-beard-z', 'val-beard-z', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 1000)}`, (v) => { const s = getActiveSlot(); s.beardZ = v; applyGroomTransformsForSlot(s); scheduleUndoPush(); });
    bindSlider('sl-acc-scale', 'val-acc-scale', (v) => `${Math.round(v * 100)}%`, (v) => { const s = getActiveSlot(); s.accScale = v; applyGroomTransformsForSlot(s); scheduleUndoPush(); });
    bindSlider('sl-acc-y', 'val-acc-y', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 1000)}`, (v) => { const s = getActiveSlot(); s.accY = v; applyGroomTransformsForSlot(s); scheduleUndoPush(); });
    bindSlider('sl-acc-z', 'val-acc-z', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 1000)}`, (v) => { const s = getActiveSlot(); s.accZ = v; applyGroomTransformsForSlot(s); scheduleUndoPush(); });
    bindSlider('sl-acc-tilt', 'val-acc-tilt', (v) => `${v}°`, (v) => { const s = getActiveSlot(); s.accTilt = v; applyGroomTransformsForSlot(s); scheduleUndoPush(); });

    document.getElementById('btn-reset-hair').onclick = () => {
      const s = getActiveSlot(); s.hairScale = 1.0; s.hairY = 0; s.hairZ = 0;
      applyGroomTransformsForSlot(s); syncUIForActiveSlot(); scheduleUndoPush();
    };
    document.getElementById('btn-reset-beard').onclick = () => {
      const s = getActiveSlot(); s.beardScale = 1.0; s.beardY = 0; s.beardZ = 0;
      applyGroomTransformsForSlot(s); syncUIForActiveSlot(); scheduleUndoPush();
    };
    document.getElementById('btn-reset-acc').onclick = () => {
      const s = getActiveSlot(); s.accScale = 1.0; s.accY = 0; s.accZ = 0; s.accTilt = 0;
      applyGroomTransformsForSlot(s); syncUIForActiveSlot(); scheduleUndoPush();
    };

    bindSlider('sl-slot-height', 'val-slot-height', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().heightScale = v; updateSceneLayout(); });
    bindSlider('sl-slot-yaw', 'val-slot-yaw', (v) => `${v}°`, (v) => { getActiveSlot().poseYawDeg = v; updateSceneLayout(); });
    bindSlider('sl-squad-spacing', 'val-squad-spacing', (v) => `${Math.round((v / 0.37) * 100)}%`, (v) => { state.squadSpacing = v; updateSceneLayout(); });
    bindSlider('sl-height', 'val-height', (v) => `${v} mm (${(v / 10).toFixed(1)} cm)`, (v) => {
      state.heightMm = v;
      if (!state.medallionMode) state.savedBodyHeightMm = v;
      updateHudStats();
    });

    for (const key of ['costume', 'secondary', 'accent', 'skin', 'hair', 'base', 'plaque']) {
      document.getElementById(`col-${key}`).oninput = (e) => {
        const slot = getActiveSlot();
        slot.colors[key] = e.target.value;
        if (key === 'skin') slot.skinTintActive = true;
        if (key === 'hair') {
          const hi = document.getElementById('col-hair-inline');
          if (hi) hi.value = e.target.value;
        }
        if (key === 'base' || key === 'plaque') {
          slots.forEach((s) => { s.colors[key] = e.target.value; });
        }
        applyColorsAndViewMode();
        scheduleUndoPush();
      };
    }

    document.getElementById('col-hair-inline').oninput = (e) => {
      const slot = getActiveSlot();
      slot.colors.hair = e.target.value;
      const hTab = document.getElementById('col-hair');
      if (hTab) hTab.value = e.target.value;
      applyColorsAndViewMode();
      scheduleUndoPush();
    };
    document.getElementById('col-beard').oninput = (e) => {
      getActiveSlot().colors.beard = e.target.value;
      applyColorsAndViewMode();
      scheduleUndoPush();
    };
    document.getElementById('col-acc-main').oninput = (e) => {
      getActiveSlot().colors.accMain = e.target.value;
      applyColorsAndViewMode();
      scheduleUndoPush();
    };
    document.getElementById('col-acc-accent').oninput = (e) => {
      getActiveSlot().colors.accAccent = e.target.value;
      applyColorsAndViewMode();
      scheduleUndoPush();
    };

    document.getElementById('inp-plaque-text').oninput = (e) => { state.plaqueText = e.target.value; updateSceneLayout(); };
    document.getElementById('inp-back-text').oninput = (e) => { state.backPlaqueText = e.target.value; updateSceneLayout(); };
    document.getElementById('inp-blister-sub').oninput = (e) => { state.blisterSub = e.target.value; if (state.blisterCard) updateSceneLayout(); };
    document.getElementById('inp-chest-badge').oninput = (e) => { const s = getActiveSlot(); s.chestBadge = e.target.value.toUpperCase(); rebuildChestBadgeForSlot(s); };
    document.getElementById('chk-badge-back').onchange = (e) => { const s = getActiveSlot(); s.badgeBack = e.target.checked; rebuildChestBadgeForSlot(s); };

    // ↩️ RAM-ONLY UNDO/REDO + 💾 LOCAL PC .AVATAR3D SAVE / LOAD (ZERO CLOUD!)
    document.getElementById('btn-undo').onclick = performUndo;
    document.getElementById('btn-redo').onclick = performRedo;
    document.getElementById('btn-save-proj').onclick = saveProjectLocalFile;
    const projInput = document.getElementById('proj-file-input');
    document.getElementById('btn-load-proj').onclick = () => projInput.click();
    projInput.onchange = (e) => { if (e.target.files[0]) loadProjectLocalFile(e.target.files[0]); projInput.value = ''; };
    window.addEventListener('keydown', (e) => {
      const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) performRedo(); else performUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        performRedo();
      }
    });

    // 🎲 SURPRISE ME RANDOMIZER & 5 STUDIO PHOTO ATMOSPHERES
    document.getElementById('btn-surprise').onclick = randomizeStudio;
    document.querySelectorAll('.studio-theme-dot').forEach((d) => {
      d.onclick = () => { applyStudioTheme(d.dataset.theme); scheduleUndoPush(); };
    });

    // SIDEKICK POSITION (LEFT / RIGHT / BOTH) & GIANT 3D NUMBER
    document.querySelectorAll('.side-btn[data-side]').forEach((sb) => {
      sb.onclick = () => {
        state.sidekickSide = sb.dataset.side;
        document.querySelectorAll('.side-btn[data-side]').forEach((x) => x.classList.toggle('active', x === sb));
        updateSceneLayout();
        frameCameraForCurrentMode();
        scheduleUndoPush();
      };
    });
    document.getElementById('inp-prop-number').oninput = (e) => {
      state.propNumber = e.target.value.toUpperCase() || '#1';
      if (state.sidekickProp === 'giant_number') { updateSceneLayout(); scheduleUndoPush(); }
    };

    // 🎙️ 3D VOICEPRINT SOUNDWAVE CONTROLS (100% LOCAL WEB AUDIO!)
    document.getElementById('btn-voice-rec').onclick = record3sVoiceWave;
    document.getElementById('btn-voice-demo').onclick = applyDemoVoiceWave;
    document.getElementById('btn-voice-clear').onclick = () => {
      state.voiceBars = null;
      renderVoiceWavePreview();
      updateSceneLayout();
      scheduleUndoPush();
    };

    // 🪙 MEDALLION PRO STUDIO SLIDERS & OPTIONS
    document.querySelectorAll('.side-btn[data-med-couple]').forEach((b) => {
      b.onclick = () => setMedallionCoupleMode(b.dataset.medCouple);
    });
    bindSlider('sl-med-scale', 'val-med-scale', (v) => `${Math.round(v * 100)}%`, (v) => { state.medallionScale = v; if (state.medallionMode) { updateSceneLayout(); scheduleUndoPush(); } });
    bindSlider('sl-med-y', 'val-med-y', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 1000)}`, (v) => { state.medallionY = v; if (state.medallionMode) { updateSceneLayout(); scheduleUndoPush(); } });
    bindSlider('sl-med-relief', 'val-med-relief', (v) => `${Math.round(v * 100)}%`, (v) => { state.medallionRelief = v; if (state.medallionMode) { updateSceneLayout(); scheduleUndoPush(); } });
    bindSlider('sl-med-thick', 'val-med-thick', (v) => `${v.toFixed(1)} mm`, (v) => { state.medallionThickMm = v; if (state.medallionMode) { updateSceneLayout(); scheduleUndoPush(); } });
    bindSlider('sl-med-ring-size', 'val-med-ring-size', (v) => `${Math.round(v * 100)}%`, (v) => { state.medallionRingSize = v; if (state.medallionMode && state.medallionRing) { updateSceneLayout(); scheduleUndoPush(); } });
    document.getElementById('inp-med-back-text').oninput = (e) => { state.medallionBackText = e.target.value; if (state.medallionMode) { updateSceneLayout(); scheduleUndoPush(); } };
    document.getElementById('chk-med-plaque').onchange = (e) => { state.medallionShowPlaque = e.target.checked; if (state.medallionMode) { updateSceneLayout(); scheduleUndoPush(); } };
    document.getElementById('chk-med-stand').onchange = (e) => { state.medallionDeskStand = e.target.checked; if (state.medallionMode) { updateSceneLayout(); frameCameraForCurrentMode(); scheduleUndoPush(); } };

    // 🎂 WEDDING / BIRTHDAY CAKE TOPPER MODE TOGGLE
    document.getElementById('chk-cake-topper').onchange = (e) => {
      state.cakeTopper = e.target.checked;
      if (state.cakeTopper) {
        if (state.medallionMode) {
          state.medallionMode = false;
          state.heightMm = state.savedBodyHeightMm || 150;
          document.getElementById('chk-medallion').checked = false;
          syncHeightSliderUI();
        }
        state.blisterCard = false;
        document.getElementById('chk-blister').checked = false;
        document.getElementById('blister-sub-wrap').style.display = 'none';
        showToast(state.lang === 'fr' ? '🎂 Mode Cake Topper activé — 2 pics prêts pour votre gâteau !' : '🎂 Cake Topper Mode ON — 2 tapered stakes ready for your cake!');
      }
      updateSquadBarsUI();
      updateSceneLayout();
      frameCameraForCurrentMode();
    };

    // ⚡ 1-CLICK AUTO-FIT TO BAMBU 256MM PLATE
    document.getElementById('btn-autofit-bed').onclick = () => {
      const fp = Math.max(251, state.lastFootprintMm || 260);
      const safeH = Math.max(45, Math.floor(((242 / fp) * state.heightMm) / 5) * 5);
      state.heightMm = safeH;
      if (!state.medallionMode) state.savedBodyHeightMm = safeH;
      syncHeightSliderUI();
      updateHudStats();
      showToast(state.lang === 'fr' ? `⚡ Ajusté à ${safeH} mm pour rentrer sur plateau Bambu 256mm !` : `⚡ Auto-fitted to ${safeH}mm height to fit Bambu 256mm plate!`);
    };

    // LUXURY COLLECTOR 3D MEDALLION COIN TOGGLE + OPTIONAL PENDANT RING
    document.getElementById('chk-medallion').onchange = (e) => {
      state.medallionMode = e.target.checked;
      if (state.medallionMode) {
        if (state.heightMm > 75) state.savedBodyHeightMm = state.heightMm;
        state.heightMm = 55;
        state.blisterCard = false;
        state.cakeTopper = false;
        if (state.medallionCouple === 'single') state.activeSlot = 0;
        document.getElementById('chk-blister').checked = false;
        document.getElementById('chk-cake-topper').checked = false;
        document.getElementById('blister-sub-wrap').style.display = 'none';
        showToast(state.lang === 'fr' ? '🪙 Médaillon Pro Studio (7 formes, dos 100% plat, 0 support !)' : '🪙 Medallion Pro Studio (7 shapes, 100% flat back, 0 supports!)');
      } else {
        state.heightMm = state.savedBodyHeightMm || 150;
      }
      syncHeightSliderUI();
      updateSquadBarsUI();
      updateSceneLayout();
      frameCameraForCurrentMode();
      scheduleUndoPush();
    };
    document.getElementById('chk-medallion-ring').onchange = (e) => {
      state.medallionRing = e.target.checked;
      if (state.medallionMode) { updateSceneLayout(); scheduleUndoPush(); }
    };

    // COLLECTOR BLISTER CARD TOGGLE
    document.getElementById('chk-blister').onchange = (e) => {
      state.blisterCard = e.target.checked;
      document.getElementById('blister-sub-wrap').style.display = state.blisterCard ? 'flex' : 'none';
      if (state.blisterCard) {
        if (state.cakeTopper) {
          state.cakeTopper = false;
          document.getElementById('chk-cake-topper').checked = false;
        }
        if (state.medallionMode) {
          state.medallionMode = false;
          state.heightMm = state.savedBodyHeightMm || 150;
          document.getElementById('chk-medallion').checked = false;
          syncHeightSliderUI();
        }
      }
      updateSquadBarsUI();
      updateSceneLayout();
      frameCameraForCurrentMode();
    };

    // VIEWPORT HUD BUTTONS
    document.getElementById('btn-turntable').onclick = (e) => { state.turntable = !state.turntable; e.currentTarget.classList.toggle('active', state.turntable); };
    document.getElementById('btn-plate').onclick = (e) => { state.showPlate = !state.showPlate; e.currentTarget.classList.toggle('active', state.showPlate); if (buildPlateGroup) buildPlateGroup.visible = state.showPlate; };
    document.getElementById('btn-reset-cam').onclick = frameCameraForCurrentMode;
    document.getElementById('btn-cam-face').onclick = () => {
      const wp = new THREE.Vector3();
      getActiveSlot().headSocketGroup.getWorldPosition(wp);
      camera.position.set(wp.x + 0.05, wp.y + 0.03, wp.z + (state.medallionMode ? 0.65 : 0.88));
      controls.target.copy(wp); controls.update();
    };
    document.getElementById('btn-cam-profile').onclick = () => {
      const wp = new THREE.Vector3();
      getActiveSlot().headSocketGroup.getWorldPosition(wp);
      camera.position.set(wp.x + (state.medallionMode ? 0.72 : 1.05), wp.y, wp.z + 0.04);
      controls.target.copy(wp); controls.update();
    };
    document.getElementById('btn-snapshot').onclick = () => {
      const wasRing = selectionRingMesh.visible;
      selectionRingMesh.visible = false;
      renderer.render(scene, camera);
      const glCanvas = renderer.domElement;
      const out = document.createElement('canvas');
      out.width = glCanvas.width; out.height = glCanvas.height;
      const octx = out.getContext('2d');
      const bgStops = {
        cyan: ['#17233d', '#090e1a', '#050811'],
        sunset: ['#47251e', '#1c1018', '#0c070d'],
        neon: ['#2b1348', '#100926', '#060412'],
        white: ['#ffffff', '#e8eef5', '#cbd5e1'],
        cosmic: ['#0d3b38', '#071923', '#030a10']
      }[state.studioTheme] || ['#17233d', '#090e1a', '#050811'];
      const grad = octx.createRadialGradient(out.width * 0.5, out.height * 0.42, 0, out.width * 0.5, out.height * 0.42, Math.max(out.width, out.height) * 0.65);
      grad.addColorStop(0, bgStops[0]); grad.addColorStop(0.68, bgStops[1]); grad.addColorStop(1, bgStops[2]);
      octx.fillStyle = grad; octx.fillRect(0, 0, out.width, out.height);
      octx.drawImage(glCanvas, 0, 0);
      const url = out.toDataURL('image/png');
      selectionRingMesh.visible = wasRing;
      const a = document.createElement('a');
      a.href = url; a.download = `avatar-3d-${getExportTag()}-${state.studioTheme}.png`; a.click();
      showToast('Studio Snapshot PNG saved!');
    };
    document.getElementById('btn-record-360').onclick = () => {
      if (recordState.active) { stop360VideoRecording(); return; }
      runWithPaywall(() => { start360VideoRecording(); return true; });
    };
    document.getElementById('btn-export-top').onclick = () => document.querySelector('.tab-btn[data-tab="print"]').click();

    // STUDIOS-PRO PAYWALL HELPER (gates production exports: 3MF, STL, GLB, HTML 3D & Video 360°)
    function runWithPaywall(actionFn) {
      if (typeof window.triggerStudiosProPaywall === 'function') {
        window.triggerStudiosProPaywall(actionFn);
      } else {
        actionFn();
      }
    }

    // Build exact real-scale (meters) temporary clone for AR Viewer so Google SceneViewer & iOS QuickLook show true physical cm!
    function buildRealScaleARGroup() {
      avatarRoot.updateMatrixWorld(true);
      const box = new THREE.Box3();
      avatarRoot.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        let cur = o;
        while (cur && cur !== avatarRoot.parent) {
          if (!cur.visible || (cur.userData && (cur.userData.ignoreExport || cur.userData.isHelper))) return;
          cur = cur.parent;
        }
        box.expandByObject(o);
      });
      const size = new THREE.Vector3(), center = new THREE.Vector3();
      box.getSize(size); box.getCenter(center);
      const targetH = Math.max(25, state.heightMm || 150);
      const scaleM = (targetH / 1000) / (size.y || 1);
      const scaleMm = targetH / (size.y || 1);
      const dimsMm = {
        x: Math.round(size.x * scaleMm * 10) / 10,
        y: Math.round(targetH * 10) / 10,
        z: Math.round(size.z * scaleMm * 10) / 10
      };

      const arRoot = new THREE.Group();
      avatarRoot.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        let cur = o;
        while (cur && cur !== avatarRoot.parent) {
          if (!cur.visible || (cur.userData && (cur.userData.ignoreExport || cur.userData.isHelper))) return;
          cur = cur.parent;
        }
        const geo = o.geometry.clone();
        geo.applyMatrix4(o.matrixWorld);
        geo.translate(-center.x, -box.min.y, -center.z);
        geo.scale(scaleM, scaleM, scaleM);
        const mat = Array.isArray(o.material)
          ? o.material.map((m) => (m && m.clone ? m.clone() : m))
          : (o.material && o.material.clone ? o.material.clone() : new THREE.MeshStandardMaterial({ color: 0xcccccc }));
        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = o.name || 'part';
        arRoot.add(mesh);
      });
      arRoot.updateMatrixWorld(true);
      return { arRoot, dimsMm };
    }

    // EXPORTS (PAYWALLED) & STUDIOS-PRO BRIDGES (FREE: PEINTURE 3MF + AR PREVIEW)
    document.getElementById('btn-exp-3mf').onclick = () => runWithPaywall(async () => {
      try {
        showToast(state.lang === 'fr' ? 'Génération du .3MF Bambu AMS étanche...' : 'Building watertight Bambu AMS .3MF...');
        const res = await window.AvatarExporters.export3MF(avatarRoot, state.heightMm, `avatar-3d-${getExportTag()}-AMS.3mf`);
        showToast(`Watertight .3MF ready: ${res.colors} AMS colors • ${res.openEdges} open edges!`);
        return true;
      } catch (err) { showToast('Export error: ' + err.message); return false; }
    });
    document.getElementById('btn-exp-stl').onclick = () => runWithPaywall(() => {
      try {
        const res = window.AvatarExporters.exportSTL(avatarRoot, state.heightMm, `avatar-3d-${getExportTag()}-${state.heightMm}mm.stl`);
        showToast(`Watertight .STL ready: ${res.triangles.toLocaleString()} tris • ${res.openEdges} open edges!`);
        return true;
      } catch (err) { showToast('Export error: ' + err.message); return false; }
    });
    document.getElementById('btn-exp-glb').onclick = () => runWithPaywall(async () => {
      try {
        const res = await window.AvatarExporters.exportGLB(avatarRoot, `avatar-3d-${getExportTag()}.glb`);
        showToast(`Exported Color .GLB (${(res.bytes / 1024).toFixed(0)} KB)!`);
        return true;
      } catch (err) { showToast('Export error: ' + err.message); return false; }
    });
    document.getElementById('btn-exp-html').onclick = () => runWithPaywall(() => {
      try {
        showToast(state.lang === 'fr' ? 'Compilation de la visionneuse 3D .HTML hors-ligne...' : 'Building standalone offline 3D .HTML showcase...');
        const res = window.AvatarExporters.exportHTML(avatarRoot, state.heightMm, `avatar-3d-${getExportTag()}-3D.html`, {
          lang: state.lang,
          title: (state.plaqueText || 'Avatar 3D Studio').trim() || 'Avatar 3D Studio',
          studioTheme: state.studioTheme
        });
        showToast(state.lang === 'fr'
          ? `🌐 Visionneuse 3D .HTML prête (${(res.bytes / 1024).toFixed(0)} KB) — 100% hors-ligne !`
          : `🌐 Interactive 3D .HTML ready (${(res.bytes / 1024).toFixed(0)} KB) — 100% offline!`);
        return true;
      } catch (err) { showToast('HTML export error: ' + err.message); return false; }
    });

    // 1-CLICK HANDOFF TO MULTICOLOR 3MF PAINTER (AUTO-LOADS PAINTED .3MF IN STUDIOS-PRO!)
    document.getElementById('btn-send-peinture').onclick = async () => {
      try {
        showToast(state.lang === 'fr' ? '🎨 Transfert vers Peinture 3MF Multicouleur...' : '🎨 Sending multi-color model to Peinture 3MF...');
        const fname = `avatar-3d-${getExportTag()}-AMS.3mf`;
        const built = await window.AvatarExporters.build3MFBuffer(avatarRoot, state.heightMm);
        const palettePayload = built.palette.map((p, idx) => ({
          name: p.name || `AMS_${idx + 1}`,
          color: p.color
        }));
        const inIframe = (window.parent && window.parent !== window);
        if (inIframe && typeof window.studiosProPostToHost === 'function') {
          window.studiosProPostToHost({
            type: 'OPEN_PAINTER_WITH_FILE',
            payload: { buffer: built.buffer, filename: fname, palette: palettePayload }
          });
          return;
        }
        // Standalone fallback outside site: download .3MF cleanly
        const blob = new Blob([built.buffer], { type: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = fname; a.dataset.bypassed = 'true';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        showToast(state.lang === 'fr'
          ? `🎨 .3MF prêt (${built.colors} couleurs, ${built.openEdges} open edges) — glissez-le dans Peinture 3MF !`
          : `🎨 .3MF ready (${built.colors} colors, ${built.openEdges} open edges) — open in Peinture 3MF!`);
      } catch (err) { showToast('Peinture 3MF error: ' + err.message); }
    };

    // 1-CLICK REAL-SCALE AR VIEWER PREVIEW (STRICTLY USES FROZEN ar-bridge.js CONTRACT!)
    document.getElementById('btn-open-ar').onclick = async () => {
      try {
        showToast(state.lang === 'fr' ? '📱 Préparation de l’aperçu AR à l’échelle réelle...' : '📱 Preparing real-scale AR preview...');
        const { arRoot, dimsMm } = buildRealScaleARGroup();
        if (window.StudiosProAR && typeof window.StudiosProAR.exportSceneAndOpenAR === 'function') {
          await window.StudiosProAR.exportSceneAndOpenAR(arRoot, {
            name: `avatar-3d-${getExportTag()}.glb`,
            unit: 'm',
            placement: 'floor',
            autoScale: 'fixed',
            dimensionsMm: dimsMm,
            sourceStudio: 'avatar-3d-studio',
            skipNormalize: true
          });
          return;
        }
        const res = await window.AvatarExporters.exportGLB(avatarRoot, `avatar-3d-${getExportTag()}-AR.glb`);
        showToast(state.lang === 'fr'
          ? `📱 .GLB AR prêt (${(res.bytes / 1024).toFixed(0)} KB) — prêt pour AR Viewer !`
          : `📱 AR-ready .GLB saved (${(res.bytes / 1024).toFixed(0)} KB) — ready for AR Viewer!`);
      } catch (err) { showToast('AR export error: ' + err.message); }
    };
  }

  window.setAvatarStudioLang = function (nextLang) {
    if (nextLang !== 'fr' && nextLang !== 'en') return;
    if (state.lang === nextLang) return;
    state.lang = nextLang;
    applyI18n();
  };

  async function init() {
    const qLang = new URLSearchParams(window.location.search).get('lang');
    if (qLang === 'fr' || qLang === 'en') state.lang = qLang;
    initThree();
    await Promise.all([loadManifest(), loadHairManifest()]);
    renderPalettePresets();
    bindEvents();
    applyI18n();
    await loadModelIntoSlot(slots[0], 'orbital_astronaut');
    await handlePortraitImageForSlot(slots[0], window.AvatarFaceEngine.generateDemoPortrait('male'));
    syncUIForActiveSlot();
    pushUndoSnapshot();
    if (window.lucide) window.lucide.createIcons();
  }

  window.addEventListener('DOMContentLoaded', init);
})();
