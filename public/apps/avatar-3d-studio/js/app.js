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
    alien_xeno_titan: '👽',
    wedding_bride: '👰',
    wedding_groom: '🤵',
    master_chef: '👨‍🍳',
    hero_doctor: '🩺',
    cyber_samurai: '🥷',
    pirate_captain: '🏴‍☠️',
    arcane_mage: '🧙',
    steampunk_aviator: '⚙️',
    boxing_champion: '🥊',
    kawaii_chibi: '🎀',
    shadow_ninja: '⚔️',
    western_cowboy: '🤠'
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
    cyan: { hemiSky: 0xe8f4fc, hemiGnd: 0x1e293b, hemiInt: 0.58, key: 0xfff8ef, keyInt: 1.10, fill: 0xe2efff, fillInt: 0.64, rim: 0x93c5fd, rimInt: 0.42, exp: 1.04 },
    sunset: { hemiSky: 0xffedd5, hemiGnd: 0x291519, hemiInt: 0.60, key: 0xffd7ab, keyInt: 1.14, fill: 0xfecdd3, fillInt: 0.60, rim: 0xf97316, rimInt: 0.68, exp: 1.07 },
    neon: { hemiSky: 0xe879f9, hemiGnd: 0x1e1b4b, hemiInt: 0.54, key: 0xf0f9ff, keyInt: 1.06, fill: 0xf472b6, fillInt: 0.64, rim: 0x67e8f9, rimInt: 0.58, exp: 1.06 },
    white: { hemiSky: 0xffffff, hemiGnd: 0xdce4ef, hemiInt: 0.82, key: 0xffffff, keyInt: 1.08, fill: 0xe2e8f0, fillInt: 0.68, rim: 0x94a3b8, rimInt: 0.40, exp: 1.02 },
    cosmic: { hemiSky: 0xa7f3d0, hemiGnd: 0x06202a, hemiInt: 0.55, key: 0xecfdf5, keyInt: 1.08, fill: 0x34d399, fillInt: 0.58, rim: 0x10b981, rimInt: 0.65, exp: 1.05 }
  };

  const FEMININE_MODELS = new Set(['wedding_bride', 'valkyrie_queen', 'kawaii_chibi', 'alien_crystal_oracle']);

  const OCCASION_PRESETS = [
    {
      id: 'wedding',
      label: { en: '💍 Wedding Topper', fr: '💍 Mariage Gâteau' },
      squadCount: 2, models: ['wedding_groom', 'wedding_bride'],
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
      plaqueText: 'XENO KING', plaqueIcon: 'alien', backPlaqueText: 'GALAXY', chestBadge: '',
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
    sidekickCategory: 'all',
    sidekickColorMode: 'natural',
    sidekickScale: 1.0,
    sidekickRotDeg: 0,
    sidekickDist: 0,
    sidekickSecondProp: 'trophy_cup',
    customCompanionName: '',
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
    lightAzimuthDeg: 35,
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
    blisterSub: 'LIMITED EDITION',
    customModelPedestal: false,
    // V9.0 Pro Studio State
    amsMaxSpools: 16,
    bobbleheadMode: false,
    keychainMode: false,
    nfcPocket: false,
    qrCodeText: '',
    ghostMirror: false,
    ghostOpacity: 0.42,
    // V10.0–V11.0 World-First Studio Tools
    printXray: false,
    auditMode: 'smart',
    auditShowSupports: true,
    auditIsolateColor: null,
    auditUnderView: false,
    scaleRef: false,
    scaleObject: 'can',
    showRuler: true,
    dimStudioOpen: false,
    dimLockRatio: true,
    scaleXMult: 1.0,
    scaleZMult: 1.0,
    lastDimsMm: { w: 71, d: 68, h: 150 },
    // V12.0 AMS Lab, Z-Slice, PBR Finish & Interactive Sculpt/Paint State
    layerHeightMm: 0.16,
    pbrFinishMode: 'auto',
    zSliceRatio: 1.0,
    sculptTool: 'orbit',
    sculptBrushSize: 0.045,
    sculptSymmetry: true,
    sculptBrushColor: '#06b6d4',
    paintBarOpen: false
  };

  let lastAmsAnalysis = null;
  let amsLabTimer = null;
  let activeBrushDrag = false;
  let lastBrushStampMs = 0;

  let customCompanionTemplate = null;
  let savedPreUnderCam = null;

  let scene, camera, renderer, controls, transformControls;
  let hemiLight, keyLight, fillLight, rimLight, lithoBacklight;
  let avatarRoot, sceneExtrasGroup, selectionRingMesh, buildPlateGroup, xrayOverlayGroup, scaleRefGroup, gltfLoader;
  let slots = [];
  let webcamStream = null;
  let toastTimer = null;
  let resculptQueued = false;
  let customGizmoMode = 'off';
  let headGizmoMode = 'off';
  let pickFaceMode = false;
  let compareOrigActive = false;
  let customRecessQueued = false;
  let isSyncingFromGizmo = false;
  let lastPedestalLift = 0;
  let lastEstGrams = 58;
  let lastAmsBreakdown = null;
  let amsBreakdownTimer = null;
  let bobblePhysics = { active: false, startTime: 0, ampX: 0, ampZ: 0 };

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

  function clearGroup(group, disposeGeo = false, disposeMatsAndTex = false) {
    if (!group) return;
    while (group.children.length) {
      const ch = group.children[0];
      group.remove(ch);
      if (disposeGeo || disposeMatsAndTex) {
        ch.traverse((o) => {
          if (o.isMesh || o.isLine || o.isSprite) {
            if (disposeGeo && o.geometry) o.geometry.dispose();
            if (disposeMatsAndTex) {
              if (o.userData && o.userData.amsQuantized && o.userData.amsQuantized.texture) {
                o.userData.amsQuantized.texture.dispose();
              }
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              for (const m of mats) {
                if (m && m !== sharedBaseMat && m !== sharedPlaqueMat && m !== sharedAccentMat && m !== textPlateMat) {
                  if (o.userData && o.userData.isHelper && m.map && m.map.dispose) m.map.dispose();
                  if (m.dispose) m.dispose();
                }
              }
            }
          }
        });
      }
    }
  }

  function withZeroedAvatarYaw(fn) {
    if (!avatarRoot) return fn();
    const prevY = avatarRoot.rotation.y;
    const hadYaw = Math.abs(prevY) > 1e-6;
    if (hadYaw) avatarRoot.rotation.y = 0;
    avatarRoot.updateMatrixWorld(true);
    try {
      return fn();
    } finally {
      if (hadYaw) {
        avatarRoot.rotation.y = prevY;
        avatarRoot.updateMatrixWorld(true);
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

    const neckGroup = new THREE.Group();
    neckGroup.name = `Neck_Group_${index}`;
    scalePivot.add(neckGroup);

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
      _modelLoadSeq: 0,
      _hairLoadSeq: 0,
      slotRoot,
      scalePivot,
      bodyGroup,
      neckGroup,
      headSocketGroup,
      badgeGroup,
      faceSession,
      headBundle,
      hairGroup: null,
      beardGroup: null,
      accGroup: null,
      customHairGLB: null,
      neckMat: new THREE.MeshStandardMaterial({ color: new THREE.Color('#e8b490').convertSRGBToLinear(), roughness: 0.54, metalness: 0.02 }),
      neckAnchor: { x: 0, yBot: 1.46, yTop: 1.60, z: 0, baseR: 0.048 },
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
      faceDetail: 1.0,
      expression: 'neutral',
      artStyle: 'ultra_real',
      equalizeLighting: false,
      baseHeadRotX: 0,
      baseHeadRotZ: 0,
      headScaleMult: 1.0,
      headTilt: 0,
      headOffsetX: 0,
      headOffsetY: 0,
      headOffsetZ: 0,
      headScaleX: 1.0,
      headScaleY: 1.0,
      headYaw: 0,
      headRoll: 0,
      neckThickness: 1.0,
      headPreset: 'auto',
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
      isCustomModel: false,
      customModelName: '',
      customModelExt: 'GLB',
      customModelRaw: null,
      customModelOrient: { yawDeg: 0, standUp: false },
      customModelSampleColor: '#cbd5e1',
      customModelSampleMetal: 0.25,
      customModelSampleRough: 0.45,
      customFace: {
        enabled: false,
        x: 0,
        y: 1.42,
        z: 0.14,
        scale: 0.92,
        scaleX: 1.0,
        scaleY: 1.0,
        yaw: 0,
        pitch: 0,
        roll: 0,
        curvature: 0.78,
        recess: 0.65,
        style: 'photo',
        visorFrame: false,
        autoAnchor: null
      },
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
    renderer.toneMappingExposure = 1.05;
    renderer.outputEncoding = THREE.sRGBEncoding;

    scene.environment = createStudioEnvironmentMap(renderer);

    controls = new THREE.OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 0.88, 0);
    controls.minDistance = 0.45;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = Math.PI * 0.52;

    hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.56);
    scene.add(hemiLight);

    keyLight = new THREE.DirectionalLight(0xfff7ed, 1.08);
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

    fillLight = new THREE.DirectionalLight(0xcbe8ff, 0.62);
    fillLight.position.set(-2.8, 2.2, 2.0);
    scene.add(fillLight);

    rimLight = new THREE.DirectionalLight(0x38bdf8, 0.78);
    rimLight.position.set(0.0, 2.8, -3.4);
    scene.add(rimLight);

    // V10.0 Interactive 2700K Backlit Lithophane Warm Lamp Light (auto-activates in Lithophane art style!)
    lithoBacklight = new THREE.PointLight(0xffb454, 0, 2.6, 1.6);
    lithoBacklight.position.set(0, 1.55, -0.35);
    scene.add(lithoBacklight);

    buildPlateGroup = createBambuBuildPlate();
    scene.add(buildPlateGroup);

    avatarRoot = new THREE.Group();
    avatarRoot.name = 'Avatar_Root';
    scene.add(avatarRoot);

    sceneExtrasGroup = new THREE.Group();
    sceneExtrasGroup.name = 'Scene_Extras_Group';
    avatarRoot.add(sceneExtrasGroup);

    xrayOverlayGroup = new THREE.Group();
    xrayOverlayGroup.name = 'XRay_Overlay_Group';
    xrayOverlayGroup.userData.ignoreExport = true;
    xrayOverlayGroup.userData.isHelper = true;
    scene.add(xrayOverlayGroup);

    scaleRefGroup = new THREE.Group();
    scaleRefGroup.name = 'Scale_Ref_Group';
    scaleRefGroup.userData.ignoreExport = true;
    scaleRefGroup.userData.isHelper = true;
    scene.add(scaleRefGroup);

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

    // 3D INTERACTIVE TRANSFORM GIZMO FOR CUSTOM MODEL FACE-REPLACE (Never exported!)
    if (typeof THREE.TransformControls === 'function') {
      transformControls = new THREE.TransformControls(camera, canvas);
      transformControls.setSize(0.72);
      transformControls.visible = false;
      transformControls.enabled = false;
      transformControls.userData.ignoreExport = true;
      transformControls.userData.isHelper = true;
      transformControls.addEventListener('dragging-changed', (e) => {
        controls.enabled = !e.value;
        if (!e.value) scheduleUndoPush();
      });
      transformControls.addEventListener('objectChange', () => {
        if (isSyncingFromGizmo) return;
        const slot = getActiveSlot();
        if (!slot || !transformControls.object) return;
        if (slot.isCustomModel && slot.customFace.enabled) {
          const cf = slot.customFace;
          const obj = slot.headSocketGroup;
          cf.x = Math.max(-0.80, Math.min(0.80, obj.position.x));
          cf.y = Math.max(0.05, Math.min(1.90, obj.position.y));
          cf.z = Math.max(-0.80, Math.min(0.80, obj.position.z));
          const eul = new THREE.Euler().setFromQuaternion(obj.quaternion, 'YXZ');
          cf.yaw = Math.max(-180, Math.min(180, Math.round((eul.y * 180) / Math.PI)));
          cf.pitch = Math.max(-55, Math.min(55, Math.round((eul.x * 180) / Math.PI)));
          cf.roll = Math.max(-45, Math.min(45, Math.round((eul.z * 180) / Math.PI)));
          const avgSc = Math.max(0.25, Math.min(2.60, (obj.scale.x + obj.scale.y) * 0.5));
          cf.scale = Number(avgSc.toFixed(2));
          cf.scaleX = Number(Math.max(0.60, Math.min(1.60, obj.scale.x / avgSc)).toFixed(2));
          cf.scaleY = Number(Math.max(0.60, Math.min(1.60, obj.scale.y / avgSc)).toFixed(2));
          syncCustomFaceSlidersUI();
          scheduleCustomFaceRecess(slot);
          updateHudStats();
        } else if (!slot.isCustomModel && !state.medallionMode && slot.spec && headGizmoMode !== 'off') {
          const [hx, hy, hz] = slot.spec.headPos;
          const artMult = slot.artStyle === 'chibi_pop' ? 1.14 : (slot.artStyle === 'caricature' ? 1.08 : 1.0);
          const bobbleLift = (state.bobbleheadMode && !state.keychainMode) ? 0.082 : 0;
          const baseSc = Math.max(0.1, (slot.spec.headScale || 1.0) * artMult);
          const obj = slot.headSocketGroup;

          slot.headOffsetX = Number(Math.max(-0.12, Math.min(0.12, obj.position.x - hx)).toFixed(3));
          slot.headOffsetY = Number(Math.max(-0.12, Math.min(0.10, obj.position.y - hy - bobbleLift)).toFixed(3));
          slot.headOffsetZ = Number(Math.max(-0.12, Math.min(0.12, obj.position.z - hz)).toFixed(3));

          const eul = new THREE.Euler().setFromQuaternion(obj.quaternion, 'YXZ');
          const specRxDeg = ((slot.spec.headRotX || 0) * 180) / Math.PI;
          slot.headTilt = Math.max(-22, Math.min(22, Math.round((eul.x * 180) / Math.PI - specRxDeg)));
          slot.headYaw = Math.max(-38, Math.min(38, Math.round((eul.y * 180) / Math.PI)));
          slot.headRoll = Math.max(-22, Math.min(22, Math.round((eul.z * 180) / Math.PI)));
          slot.baseHeadRotX = (slot.spec.headRotX || 0) + (slot.headTilt * Math.PI) / 180;
          slot.baseHeadRotZ = (slot.headRoll * Math.PI) / 180;

          slot.headScaleMult = Number(Math.max(0.65, Math.min(1.60, obj.scale.z / baseSc)).toFixed(2));
          const effSc = Math.max(0.05, baseSc * slot.headScaleMult);
          slot.headScaleX = Number(Math.max(0.80, Math.min(1.25, obj.scale.x / effSc)).toFixed(2));
          slot.headScaleY = Number(Math.max(0.80, Math.min(1.25, obj.scale.y / effSc)).toFixed(2));
          slot.headPreset = 'custom';

          isSyncingFromGizmo = true;
          try {
            obj.position.set(hx + slot.headOffsetX, hy + slot.headOffsetY + bobbleLift, hz + slot.headOffsetZ);
          } finally {
            isSyncingFromGizmo = false;
          }

          updateDynamicNeckForSlot(slot);
          if (state.keychainMode && slot.index === 0) repositionKeychainBail();
          syncHeadFitterSlidersUI();
          updateHudStats();
        }
      });
      scene.add(transformControls);
    }

    // DIRECT 3D SCULPT/PAINT BRUSHES + CLICK-TO-PLACE FACE (CUSTOM MODEL) + CLICK-TO-SELECT AVATAR
    let downPt = null;
    const runBrushAtPointer = (e) => {
      if (state.sculptTool === 'orbit' || !window.AvatarSculptPaint) return false;
      const rect = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, camera);
      const targets = [];
      avatarRoot.traverse((o) => {
        if (o.isMesh && o.visible && !o.userData.ignoreExport && !o.userData.isHelper) targets.push(o);
      });
      const hits = rc.intersectObjects(targets, false);
      if (!hits.length) return false;
      const hit = hits[0];
      if (state.sculptTool.startsWith('sculpt_')) {
        return window.AvatarSculptPaint.applySculptStrokeAtHit(hit, state.sculptTool, state.sculptBrushSize, 0.0055, state.sculptSymmetry);
      }
      if (state.sculptTool.startsWith('paint_')) {
        return window.AvatarSculptPaint.applyPaintStrokeAtHit(hit, state.sculptTool, state.sculptBrushColor, state.sculptBrushSize, state.sculptSymmetry) > 0;
      }
      return false;
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 0 && state.sculptTool !== 'orbit' && !pickFaceMode) {
        if (runBrushAtPointer(e)) {
          activeBrushDrag = true;
          controls.enabled = false;
          downPt = null;
          return;
        }
      }
      downPt = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!activeBrushDrag) return;
      const now = performance.now();
      if (now - lastBrushStampMs < 24) return;
      lastBrushStampMs = now;
      runBrushAtPointer(e);
    });
    window.addEventListener('pointerup', () => {
      if (!activeBrushDrag) return;
      activeBrushDrag = false;
      controls.enabled = true;
      scheduleAmsBreakdownUpdate(true);
      scheduleAmsLabUpdate(true);
      scheduleUndoPush();
    });
    canvas.addEventListener('pointerup', (e) => {
      if (!downPt) return;
      const dragDist = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
      downPt = null;
      if (dragDist > 6) return; // was an orbit/gizmo drag!

      const rect = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, camera);

      // 1) Click-to-Place 3D Face directly on Custom Model surface!
      if (pickFaceMode) {
        const slot = getActiveSlot();
        if (slot && slot.isCustomModel && !state.medallionMode) {
          handleClickPlaceFaceOnCustomModel(slot, rc);
        }
        return;
      }

      // 1B) Bobblehead Mode: Clicking any visible head bounces the spring live!
      if (state.bobbleheadMode && !state.medallionMode && !state.keychainMode) {
        const headRoots = [];
        for (let i = 0; i < state.squadCount; i++) {
          if (slots[i] && slots[i].headSocketGroup && slots[i].headSocketGroup.visible && !slots[i].isCustomModel) {
            headRoots.push(slots[i].headSocketGroup);
          }
        }
        if (headRoots.length && rc.intersectObjects(headRoots, true).length > 0) {
          triggerBobbleBounce(1.15);
        }
      }

      // 2) Couple / Family Click-to-Select Avatar
      if (state.squadCount < 2 || state.medallionMode) return;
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

    window.addEventListener('resize', resizeViewport);

    animate();
  }

  function resizeViewport() {
    const stage = document.getElementById('viewport-stage');
    if (!stage || !camera || !renderer) return;
    const w = Math.max(1, stage.clientWidth);
    const h = Math.max(1, stage.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function triggerBobbleBounce(strength = 1.0) {
    if (!state.bobbleheadMode || state.medallionMode || state.keychainMode) return;
    const sgn = Math.random() < 0.5 ? 1 : -1;
    bobblePhysics = {
      active: true,
      startTime: performance.now(),
      ampX: 0.24 * strength,
      ampZ: 0.17 * strength * sgn
    };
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
    // V11.0 Bambu A1 Mini (180×180mm) inner reference boundary inside the 256×256mm P1S/X1C bed!
    const miniEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.80, 0.004, 1.80));
    const miniBorder = new THREE.LineSegments(miniEdges, new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.42 }));
    miniBorder.position.y = 0.003; g.add(miniBorder);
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
    if (bobblePhysics.active) {
      const t = (performance.now() - bobblePhysics.startTime) / 1000;
      const decay = Math.exp(-3.1 * t);
      if (decay < 0.004 || !state.bobbleheadMode || state.medallionMode || state.keychainMode) {
        bobblePhysics.active = false;
        for (let i = 0; i < state.squadCount; i++) {
          const s = slots[i];
      if (!s) continue;
          if (s && s.headSocketGroup && !s.isCustomModel) {
            s.headSocketGroup.rotation.x = s.baseHeadRotX || 0;
            s.headSocketGroup.rotation.z = s.baseHeadRotZ || 0;
          }
        }
      } else {
        const oscX = Math.sin(t * 20.5) * decay * bobblePhysics.ampX;
        const oscZ = Math.cos(t * 17.0) * decay * bobblePhysics.ampZ;
        for (let i = 0; i < state.squadCount; i++) {
          const s = slots[i];
      if (!s) continue;
          if (s && s.headSocketGroup && !s.isCustomModel) {
            s.headSocketGroup.rotation.x = (s.baseHeadRotX || 0) + oscX;
            s.headSocketGroup.rotation.z = (s.baseHeadRotZ || 0) + oscZ;
          }
        }
      }
    }
    if (selectionRingMesh && selectionRingMesh.visible) {
      const pulse = 1.0 + 0.045 * Math.sin(performance.now() * 0.005);
      selectionRingMesh.scale.set(pulse, pulse, 1);
    }
    if (avatarRoot) {
      if (xrayOverlayGroup) xrayOverlayGroup.rotation.y = avatarRoot.rotation.y;
      if (scaleRefGroup) scaleRefGroup.rotation.y = avatarRoot.rotation.y;
    }
    controls.update();
    renderer.render(scene, camera);
  }

  // ==========================================================================
  // 1-CLICK 360° STUDIO TURNTABLE VIDEO RECORDER (WebM / MP4 Safari-Safe)
  // ==========================================================================
  function start360VideoRecording() {
    if (recordState.active) { stop360VideoRecording(); return; }
    const canvas = document.getElementById('three-canvas');
    if (!canvas.captureStream || typeof MediaRecorder === 'undefined') {
      showToast(state.lang === 'fr' ? 'Enregistrement vidéo 360° non supporté par ce navigateur.' : '360° Video recording unsupported in this browser.');
      return;
    }
    frameCameraForCurrentMode();
    if (selectionRingMesh) selectionRingMesh.visible = false; // Hide UI selection ring during video!
    if (transformControls) { transformControls.visible = false; transformControls.enabled = false; }
    if (xrayOverlayGroup) xrayOverlayGroup.visible = false;
    if (scaleRefGroup) scaleRefGroup.visible = false;

    const stream = canvas.captureStream(60);
    const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    const mime = mimeCandidates.find((m) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m)) || '';
    const recOpts = mime ? { mimeType: mime, videoBitsPerSecond: 6000000 } : { videoBitsPerSecond: 6000000 };
    const recorder = new MediaRecorder(stream, recOpts);
    const ext = mime.includes('mp4') ? 'mp4' : 'webm';
    const blobType = mime || 'video/webm';
    recordState = { active: true, recorder, chunks: [], startTime: performance.now(), durationMs: 5500, startRotY: 0 };

    recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) recordState.chunks.push(e.data); };
    recorder.onstop = () => {
      const blob = new Blob(recordState.chunks, { type: blobType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `avatar-3d-${getExportTag()}-360.${ext}`;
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
    if (xrayOverlayGroup) xrayOverlayGroup.visible = true;
    if (scaleRefGroup) scaleRefGroup.visible = true;
    updateSelectionRing();
    syncCustomGizmo();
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

    const loadSeq = ++slot._modelLoadSeq;
    slot.modelId = spec.id;
    slot.spec = spec;
    slot.initialized = true;
    slot.isCustomModel = false;
    slot.customModelName = '';
    slot.customModelRaw = null;
    slot.customFace.enabled = false;
    slot.headOffsetX = 0;
    slot.headOffsetY = 0;
    slot.headOffsetZ = 0;
    slot.headScaleMult = 1.0;
    slot.headScaleX = 1.0;
    slot.headScaleY = 1.0;
    slot.headTilt = 0;
    slot.headYaw = 0;
    slot.headRoll = 0;
    slot.neckThickness = 1.0;
    slot.headPreset = 'auto';
    setPickFaceMode(false);
    clearGroup(slot.bodyGroup, true, true);
    clearGroup(slot.neckGroup, true);

    let gltf = null;
    try {
      gltf = await new Promise((resolve, reject) => gltfLoader.load(spec.file, resolve, undefined, reject));
    } catch (_) {
      const b64 = window.AVATAR_STUDIO_GLB_BASE64 && window.AVATAR_STUDIO_GLB_BASE64[spec.id];
      if (b64) gltf = await new Promise((resolve, reject) => gltfLoader.parse(base64ToArrayBuffer(b64), '', resolve, reject));
    }
    if (!gltf || loadSeq !== slot._modelLoadSeq) return;

    const root = gltf.scene;
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.scale.setScalar(1);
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

    // CRITICAL FIX: Extract anatomical collar anchor strictly in LOCAL root space BEFORE attaching to slot.bodyGroup!
    // Prevents Couple/Family slotRoot.position.x, scalePivot.scale, or Turntable rotation from ever stretching the neck!
    root.updateMatrixWorld(true);
    let skinAnchorBox = null;
    root.traverse((obj) => {
      if (obj.isMesh && (obj.name || '').toLowerCase().includes('skin')) {
        const b = new THREE.Box3().setFromObject(obj);
        if (!b.isEmpty()) {
          if (!skinAnchorBox) skinAnchorBox = b;
          else skinAnchorBox.union(b);
        }
      }
    });
    if (skinAnchorBox) {
      const sc = new THREE.Vector3();
      skinAnchorBox.getCenter(sc);
      const halfW = (skinAnchorBox.max.x - skinAnchorBox.min.x) * 0.5;
      slot.neckAnchor = {
        x: sc.x,
        yBot: skinAnchorBox.min.y,
        yTop: skinAnchorBox.max.y,
        z: sc.z,
        baseR: typeof spec.neckRadius === 'number'
          ? spec.neckRadius
          : Math.max(0.038, Math.min(0.098, halfW * 0.78))
      };
    } else {
      const [hx, hy, hz] = spec.headPos || [0, 1.65, 0];
      slot.neckAnchor = {
        x: hx,
        yBot: hy - 0.16,
        yTop: hy - 0.04,
        z: hz - 0.015,
        baseR: typeof spec.neckRadius === 'number' ? spec.neckRadius : 0.048
      };
    }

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
    if (loadSeq !== slot._modelLoadSeq) return;
    rebuildChestBadgeForSlot(slot);
    applyArtStyleToSlotMeshes(slot);
    updateSceneLayout();
    updateSquadBarsUI();
    syncCustomGizmo();

    if (slot.index === state.activeSlot) syncUIForActiveSlot();
  }

  // V9.0 Low-Poly Crystal Faceting Helper (100% Reversible & Watertight — Medallion-Safe!)
  function applyArtStyleToSlotMeshes(slot) {
    if (!slot || !window.AvatarProV9) return;
    const wasMed = !!(state.medallionMode && lastMedallionMetrics);
    if (wasMed) restoreMedallionHeadVerticesForSlot(slot);
    const isCrystal = slot.artStyle === 'lowpoly_crystal';
    const applyGroup = (grp, quantum) => {
      if (!grp) return;
      grp.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        const n = (o.name || '').toLowerCase();
        if (n.includes('base') || n.includes('plaque')) return;
        if (isCrystal) window.AvatarProV9.applyCrystalLowPolyToGeometry(o.geometry, quantum);
        else window.AvatarProV9.restoreCrystalLowPolyFromGeometry(o.geometry);
      });
    };
    if (!slot.isCustomModel) applyGroup(slot.bodyGroup, 0.030);
    applyGroup(slot.hairGroup, 0.018);
    if (wasMed) applyMedallionHeadClamp(slot, lastMedallionMetrics);
  }

  // ==========================================================================
  // UNIVERSAL 3D MODEL IMPORTER (.GLB / .GLTF / .STL / .OBJ) & FACE-REPLACE ENGINE
  // ==========================================================================
  function smooth01(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  function setPickFaceMode(on) {
    pickFaceMode = !!on;
    const stage = document.getElementById('viewport-stage');
    const banner = document.getElementById('pick-face-banner');
    const btn = document.getElementById('btn-pick-face');
    if (stage) stage.classList.toggle('pick-face-active', pickFaceMode);
    if (banner) banner.classList.toggle('visible', pickFaceMode);
    if (btn) btn.classList.toggle('active', pickFaceMode);
  }

  function setCustomGizmoMode(mode) {
    customGizmoMode = mode || 'off';
    document.querySelectorAll('.gizmo-row [data-gizmo]').forEach((b) => {
      b.classList.toggle('active', b.dataset.gizmo === customGizmoMode);
    });
    syncCustomGizmo();
  }

  function setHeadGizmoMode(mode) {
    headGizmoMode = mode || 'off';
    document.querySelectorAll('.head-gizmo-row [data-head-gizmo]').forEach((b) => {
      b.classList.toggle('active', b.dataset.headGizmo === headGizmoMode);
    });
    syncCustomGizmo();
  }

  function syncCustomGizmo() {
    if (!transformControls) return;
    const slot = getActiveSlot();
    const canShowCustom = !!(
      slot && slot.isCustomModel && slot.customFace.enabled &&
      !state.medallionMode && !compareOrigActive && !recordState.active &&
      customGizmoMode !== 'off'
    );
    const canShowStdHead = !!(
      slot && !slot.isCustomModel && slot.spec &&
      !state.medallionMode && !recordState.active &&
      headGizmoMode !== 'off'
    );
    if (!canShowCustom && !canShowStdHead) {
      transformControls.detach();
      transformControls.visible = false;
      transformControls.enabled = false;
      return;
    }
    const activeMode = canShowCustom ? customGizmoMode : headGizmoMode;
    isSyncingFromGizmo = true;
    try {
      transformControls.setMode(activeMode);
      transformControls.setSpace('local');
      if (transformControls.object !== slot.headSocketGroup) {
        transformControls.attach(slot.headSocketGroup);
      }
      transformControls.visible = true;
      transformControls.enabled = true;
    } finally {
      isSyncingFromGizmo = false;
    }
  }

  function restoreCustomModelGeometryForSlot(slot) {
    if (!slot || !slot.bodyGroup) return;
    slot.bodyGroup.traverse((obj) => {
      if (obj.isMesh && obj.geometry && obj.geometry.attributes.position && obj.userData._customOrigPos) {
        const pos = obj.geometry.attributes.position;
        if (pos.array.length === obj.userData._customOrigPos.length) {
          pos.array.set(obj.userData._customOrigPos);
          pos.needsUpdate = true;
          obj.geometry.computeVertexNormals();
        }
      }
    });
  }

  function applyCustomFaceRecessForSlot(slot) {
    if (!slot || !slot.isCustomModel || !slot.bodyGroup) return;
    restoreCustomModelGeometryForSlot(slot);
    if (!slot.customFace.enabled || compareOrigActive || state.medallionMode) return;
    const strength = Math.max(0, Math.min(1, slot.customFace.recess || 0));
    if (strength <= 0.005) return;

    slot.scalePivot.updateMatrixWorld(true);
    const invHead = new THREE.Matrix4().copy(slot.headSocketGroup.matrixWorld).invert();
    const toFace = new THREE.Matrix4();
    const fromFace = new THREE.Matrix4();
    const v = new THREE.Vector3();
    const meshBoxFace = new THREE.Box3();
    const corner = new THREE.Vector3();

    slot.bodyGroup.traverse((obj) => {
      if (!obj.isMesh || !obj.visible || !obj.geometry || !obj.userData._customOrigPos) return;
      const geo = obj.geometry;
      const pos = geo.attributes.position;
      if (!geo.boundingBox) geo.computeBoundingBox();

      toFace.multiplyMatrices(invHead, obj.matrixWorld);
      // Fast AABB early-reject in Face local space (skips legs/torso/arms in 0.01ms!)
      meshBoxFace.makeEmpty();
      const bb = geo.boundingBox;
      for (let cx = 0; cx < 2; cx++) {
        for (let cy = 0; cy < 2; cy++) {
          for (let cz = 0; cz < 2; cz++) {
            corner.set(cx ? bb.max.x : bb.min.x, cy ? bb.max.y : bb.min.y, cz ? bb.max.z : bb.min.z).applyMatrix4(toFace);
            meshBoxFace.expandByPoint(corner);
          }
        }
      }
      if (meshBoxFace.max.x < -0.15 || meshBoxFace.min.x > 0.15 ||
          meshBoxFace.max.y < -0.19 || meshBoxFace.min.y > 0.19 ||
          meshBoxFace.max.z < -0.10 || meshBoxFace.min.z > 0.25) {
        return;
      }

      fromFace.copy(toFace).invert();
      let modified = false;
      const targetZ = -0.028;

      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(toFace);
        if (v.z > -0.095 && v.z < 0.24) {
          const d = Math.hypot(v.x / 0.120, v.y / 0.150);
          if (d < 1.18 && v.z > targetZ) {
            const wOval = smooth01(1.18, 0.64, d);
            const wFront = smooth01(-0.095, -0.005, v.z);
            const push = wOval * wFront * strength;
            if (push > 0.001) {
              v.z = v.z - (v.z - targetZ) * push;
              v.applyMatrix4(fromFace);
              pos.setXYZ(i, v.x, v.y, v.z);
              modified = true;
            }
          }
        }
      }
      if (modified) {
        pos.needsUpdate = true;
        geo.computeVertexNormals();
      }
    });
  }

  function scheduleCustomFaceRecess(slot) {
    if (customRecessQueued) return;
    customRecessQueued = true;
    requestAnimationFrame(() => {
      customRecessQueued = false;
      applyCustomFaceRecessForSlot(slot);
    });
  }

  function sampleMeshMaterialAtHit(hit, slot) {
    if (!hit || !hit.object || !slot) return;
    const obj = hit.object;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (mat) {
      slot.customModelSampleRough = typeof obj.userData.originalRoughness === 'number' ? obj.userData.originalRoughness : 0.45;
      slot.customModelSampleMetal = typeof obj.userData.originalMetalness === 'number' ? obj.userData.originalMetalness : 0.20;
    }
    if (obj.userData.originalMap && obj.userData.originalMap.image && hit.uv) {
      try {
        const c = document.createElement('canvas');
        c.width = 64; c.height = 64;
        const ctx = c.getContext('2d');
        ctx.drawImage(obj.userData.originalMap.image, 0, 0, 64, 64);
        const u = ((hit.uv.x % 1) + 1) % 1;
        const vRaw = ((hit.uv.y % 1) + 1) % 1;
        const vCoord = obj.userData.originalMap.flipY !== false ? (1 - vRaw) : vRaw;
        const px = Math.max(0, Math.min(63, Math.round(u * 63)));
        const py = Math.max(0, Math.min(63, Math.round(vCoord * 63)));
        const d = ctx.getImageData(px, py, 1, 1).data;
        const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
        slot.customModelSampleColor = `#${toHex(d[0])}${toHex(d[1])}${toHex(d[2])}`;
        return;
      } catch (_) {}
    }
    if (obj.userData.originalColor) {
      slot.customModelSampleColor = obj.userData.originalColor;
    } else if (mat && mat.color) {
      slot.customModelSampleColor = '#' + mat.color.getHexString();
    }
  }

  function applyCustomModelOrientationAndNormalize(slot) {
    if (!slot || !slot.customModelRaw) return;
    restoreCustomModelGeometryForSlot(slot);
    const raw = slot.customModelRaw;
    // CRITICAL FIX: Detach temporarily so Box3.setFromObject runs strictly in LOCAL space (immune to Couple/Family offset & Turntable!)
    const prevParent = raw.parent;
    if (prevParent) prevParent.remove(raw);
    raw.rotation.order = 'YXZ';
    raw.rotation.set(
      slot.customModelOrient.standUp ? -Math.PI / 2 : 0,
      ((slot.customModelOrient.yawDeg || 0) * Math.PI) / 180,
      0
    );
    raw.scale.setScalar(1);
    raw.position.set(0, 0, 0);
    raw.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(raw);
    const size = new THREE.Vector3();
    box.getSize(size);
    const s = Math.min(
      1.68 / Math.max(size.y, 0.0001),
      1.85 / Math.max(size.x, size.z, 0.0001)
    );
    raw.scale.setScalar(s);
    raw.updateMatrixWorld(true);

    const box2 = new THREE.Box3().setFromObject(raw);
    const center = new THREE.Vector3();
    box2.getCenter(center);
    raw.position.set(-center.x, -box2.min.y, -center.z);
    if (prevParent) prevParent.add(raw);
    raw.updateMatrixWorld(true);
  }

  function detectCustomModelHead(slot) {
    if (!slot || !slot.isCustomModel || !slot.bodyGroup) return null;
    restoreCustomModelGeometryForSlot(slot);
    const wasHeadVis = slot.headSocketGroup.visible;
    slot.headSocketGroup.visible = false;
    slot.scalePivot.updateMatrixWorld(true);

    const invPivot = new THREE.Matrix4().copy(slot.scalePivot.matrixWorld).invert();
    const meshes = [];
    slot.bodyGroup.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes.position) meshes.push(o); });
    if (!meshes.length) { slot.headSocketGroup.visible = wasHeadVis; return null; }

    // Overall model bounds in scalePivot local space
    const modelBox = new THREE.Box3();
    const vTmp = new THREE.Vector3();
    const relMat = new THREE.Matrix4();
    const allSamples = [];

    // Stage A: Check for explicitly named head/face/helmet/visor meshes in GLB/OBJ
    let namedHeadBox = null;
    const headNameRe = /(head|face|visor|helmet|cranium|skull|tete)/i;
    const headExcludeRe = /(headset|headband|headlight|arrowhead|figurehead)/i;

    for (const m of meshes) {
      relMat.multiplyMatrices(invPivot, m.matrixWorld);
      const pos = m.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 3500));
      const mBox = new THREE.Box3();
      for (let i = 0; i < pos.count; i += step) {
        vTmp.fromBufferAttribute(pos, i).applyMatrix4(relMat);
        modelBox.expandByPoint(vTmp);
        mBox.expandByPoint(vTmp);
        allSamples.push(vTmp.x, vTmp.y, vTmp.z);
      }
      const nLow = (m.userData.originalName || m.name || '').toLowerCase();
      if (headNameRe.test(nLow) && !headExcludeRe.test(nLow) && !mBox.isEmpty()) {
        if (!namedHeadBox) namedHeadBox = mBox.clone();
        else namedHeadBox.union(mBox);
      }
    }

    const mSize = new THREE.Vector3();
    const mCenter = new THREE.Vector3();
    modelBox.getSize(mSize);
    modelBox.getCenter(mCenter);

    let headCenterX = mCenter.x;
    let headCenterY = modelBox.min.y + mSize.y * 0.86;
    let headWidth = Math.max(0.18, mSize.x * 0.34);
    let headHeight = Math.max(0.20, mSize.y * 0.16);
    let detectedBy = 'fallback';

    // Validate Stage A named head box (must be in upper portion & reasonable proportion)
    if (namedHeadBox && !namedHeadBox.isEmpty()) {
      const nbSize = new THREE.Vector3();
      const nbCenter = new THREE.Vector3();
      namedHeadBox.getSize(nbSize);
      namedHeadBox.getCenter(nbCenter);
      if (nbCenter.y > modelBox.min.y + mSize.y * 0.42 && nbSize.y < mSize.y * 0.65 && nbSize.y > mSize.y * 0.06) {
        headCenterX = nbCenter.x;
        headCenterY = nbCenter.y;
        headWidth = nbSize.x;
        headHeight = nbSize.y;
        detectedBy = 'mesh';
      }
    }

    // Stage B: 40-Slice Horizontal Width Profile Analysis (works on single-mesh GLB, STL & OBJ!)
    if (detectedBy !== 'mesh' && allSamples.length >= 60) {
      const SLICES = 40;
      const slMinX = new Float32Array(SLICES).fill(Infinity);
      const slMaxX = new Float32Array(SLICES).fill(-Infinity);
      const slCnt = new Int32Array(SLICES);
      const invH = 1 / Math.max(mSize.y, 0.0001);

      for (let i = 0; i < allSamples.length; i += 3) {
        const vx = allSamples[i], vy = allSamples[i + 1];
        const k = Math.max(0, Math.min(SLICES - 1, Math.floor((vy - modelBox.min.y) * invH * SLICES)));
        if (vx < slMinX[k]) slMinX[k] = vx;
        if (vx > slMaxX[k]) slMaxX[k] = vx;
        slCnt[k]++;
      }

      const rawW = new Float32Array(SLICES);
      const rawCx = new Float32Array(SLICES);
      for (let k = 0; k < SLICES; k++) {
        if (slCnt[k] > 0) {
          rawW[k] = slMaxX[k] - slMinX[k];
          rawCx[k] = (slMinX[k] + slMaxX[k]) * 0.5;
        }
      }
      // 3-point smoothed widths
      const smW = new Float32Array(SLICES);
      for (let k = 0; k < SLICES; k++) {
        const a = k > 0 ? rawW[k - 1] : rawW[k];
        const b = rawW[k];
        const c = k < SLICES - 1 ? rawW[k + 1] : rawW[k];
        smW[k] = (a + b * 2 + c) * 0.25;
      }

      // Find strongest neck constriction between 50% and 88% height
      let bestNeckK = -1;
      let bestScore = 0;
      for (let k = Math.floor(SLICES * 0.48); k <= Math.floor(SLICES * 0.88); k++) {
        if (smW[k] <= 0.01) continue;
        let shoulderMax = 0;
        for (let j = Math.max(2, k - 9); j < k - 1; j++) {
          if (smW[j] > shoulderMax) shoulderMax = smW[j];
        }
        let aboveCount = 0;
        let aboveMax = 0;
        for (let j = k + 1; j < SLICES; j++) {
          if (slCnt[j] > 0) aboveCount++;
          if (smW[j] > aboveMax) aboveMax = smW[j];
        }
        if (aboveCount >= 3 && shoulderMax > smW[k] * 1.18) {
          const ratio = shoulderMax / Math.max(smW[k], 0.02);
          const headPresence = aboveMax / Math.max(smW[k], 0.02);
          const heightBias = (k / SLICES) > 0.62 ? 1.15 : 0.92;
          const score = ratio * Math.min(1.6, headPresence) * heightBias;
          if (score > bestScore) {
            bestScore = score;
            bestNeckK = k;
          }
        }
      }

      if (bestNeckK >= 0) {
        // Ignore thin robot antennas / helmet plumes above the true skull dome!
        let headMaxW = 0;
        for (let k = bestNeckK + 1; k < SLICES; k++) {
          if (rawW[k] > headMaxW) headMaxW = rawW[k];
        }
        let headTopK = SLICES - 1;
        while (headTopK > bestNeckK + 2 && rawW[headTopK] < headMaxW * 0.26) headTopK--;

        const yBot = modelBox.min.y + ((bestNeckK + 0.5) / SLICES) * mSize.y;
        const yTop = modelBox.min.y + ((headTopK + 0.8) / SLICES) * mSize.y;
        headHeight = Math.max(0.14, yTop - yBot);
        headCenterY = yBot + headHeight * 0.48;
        let cxSum = 0, cxN = 0;
        for (let k = bestNeckK + 1; k <= headTopK; k++) {
          if (slCnt[k] > 0 && rawW[k] >= headMaxW * 0.35) { cxSum += rawCx[k]; cxN++; }
        }
        if (cxN > 0) headCenterX = cxSum / cxN;
        headWidth = Math.max(0.14, headMaxW);
        detectedBy = 'profile';
      } else {
        const aspect = mSize.y / Math.max(mSize.x, mSize.z, 0.001);
        if (aspect > 1.45) {
          // Tall figurine without sharp neck constriction (bulky armor/cloak)
          headHeight = mSize.y * 0.17;
          headCenterY = modelBox.min.y + mSize.y * 0.86;
          headWidth = mSize.x * 0.40;
        } else {
          // Standalone helmet / skull / mug / compact object -> front center!
          headHeight = mSize.y * 0.46;
          headCenterY = modelBox.min.y + mSize.y * 0.54;
          headWidth = mSize.x * 0.52;
        }
      }
    }

    // Stage C: 5×5 Frontal (+Z) Raycast Probe onto the detected head surface!
    const rc = new THREE.Raycaster();
    const probeZStart = modelBox.max.z + 1.2;
    const pivotMatW = slot.scalePivot.matrixWorld;
    const dirW = new THREE.Vector3(0, 0, -1).transformDirection(pivotMatW).normalize();
    const centerHits = [];
    const edgeHits = [];
    const normSum = new THREE.Vector3();
    const normalMat3 = new THREE.Matrix3();
    const invPivotRot = new THREE.Matrix3().setFromMatrix4(invPivot);
    let primaryHit = null;

    const spanX = Math.max(0.04, headWidth * 0.34);
    const spanY = Math.max(0.04, headHeight * 0.34);

    for (let gx = -2; gx <= 2; gx++) {
      for (let gy = -2; gy <= 2; gy++) {
        const px = headCenterX + (gx / 2) * spanX;
        const py = headCenterY + (gy / 2) * spanY;
        const origW = new THREE.Vector3(px, py, probeZStart).applyMatrix4(pivotMatW);
        rc.set(origW, dirW);
        const hits = rc.intersectObjects(meshes, false);
        if (hits.length > 0) {
          const h = hits[0];
          const lp = h.point.clone().applyMatrix4(invPivot);
          if (Math.abs(lp.y - headCenterY) <= headHeight * 0.72) {
            const isCenter = Math.abs(gx) <= 1 && Math.abs(gy) <= 1;
            if (isCenter) centerHits.push(lp);
            else edgeHits.push(lp);
            if (gx === 0 && gy === 0) primaryHit = h;
            if (!primaryHit && isCenter) primaryHit = h;
            if (h.face) {
              normalMat3.getNormalMatrix(h.object.matrixWorld);
              const wn = h.face.normal.clone().applyMatrix3(normalMat3).normalize();
              if (wn.dot(dirW) > 0) wn.negate();
              const ln = wn.applyMatrix3(invPivotRot).normalize();
              if (isCenter) normSum.add(ln);
            }
          }
        }
      }
    }

    let surfaceZ = modelBox.max.z * 0.55;
    let estCurvature = 0.78;
    let estPitch = 0;

    if (centerHits.length > 0) {
      centerHits.sort((a, b) => b.z - a.z);
      const topIdx = Math.min(centerHits.length - 1, Math.floor(centerHits.length * 0.25));
      surfaceZ = centerHits[topIdx].z;
      if (edgeHits.length > 0) {
        const avgEdgeZ = edgeHits.reduce((acc, p) => acc + p.z, 0) / edgeHits.length;
        const drop = Math.max(0, surfaceZ - avgEdgeZ);
        estCurvature = Number(Math.max(0.20, Math.min(1.25, (drop / Math.max(0.04, spanX)) * 1.45)).toFixed(2));
      }
      if (normSum.lengthSq() > 0.001) {
        normSum.normalize();
        estPitch = Math.max(-22, Math.min(22, Math.round((-Math.asin(Math.max(-1, Math.min(1, normSum.y))) * 180) / Math.PI)));
      }
    }

    if (primaryHit) sampleMeshMaterialAtHit(primaryHit, slot);

    // Calibrate face shell scale smoothly to head dimensions (anatomical face is ~0.24W × 0.29H at scale 1.0)
    const rawScale = Math.min((headWidth * 0.78) / 0.24, (headHeight * 0.80) / 0.29);
    const faceScale = Number(Math.max(0.32, Math.min(2.40, rawScale || 0.88)).toFixed(2));

    slot.headSocketGroup.visible = wasHeadVis;
    return {
      x: Number(headCenterX.toFixed(3)),
      y: Number(headCenterY.toFixed(3)),
      z: Number((surfaceZ + 0.005).toFixed(3)),
      scale: faceScale,
      scaleX: 1.0,
      scaleY: 1.0,
      yaw: 0,
      pitch: estPitch,
      roll: 0,
      curvature: estCurvature,
      detectedBy
    };
  }

  function applyAutoDetectedFaceToSlot(slot, showFeedback = false) {
    if (!slot || !slot.isCustomModel) return;
    const anchor = detectCustomModelHead(slot);
    if (!anchor) return;
    slot.customFace.autoAnchor = { ...anchor };
    slot.customFace.x = anchor.x;
    slot.customFace.y = anchor.y;
    slot.customFace.z = anchor.z;
    slot.customFace.scale = anchor.scale;
    slot.customFace.scaleX = anchor.scaleX;
    slot.customFace.scaleY = anchor.scaleY;
    slot.customFace.yaw = anchor.yaw;
    slot.customFace.pitch = anchor.pitch;
    slot.customFace.roll = anchor.roll;
    slot.customFace.curvature = anchor.curvature;
    slot.faceSession.updateFacePatchGeometry(slot.headBundle, slot.customFace.curvature);
    if (slot.customFace.enabled) {
      updateSceneLayout();
      syncCustomGizmo();
    }
    if (slot.index === state.activeSlot) syncUIForActiveSlot();
    if (showFeedback) {
      showToast(state.lang === 'fr'
        ? '🤖 Tête détectée ! Votre visage 3D est aligné — ajustez librement.'
        : '🤖 Head detected! Your 3D face is aligned — fine-tune freely.');
    }
  }

  function handleClickPlaceFaceOnCustomModel(slot, raycaster) {
    if (!slot || !slot.isCustomModel || !slot.bodyGroup) return;
    restoreCustomModelGeometryForSlot(slot);
    const prevHeadVis = slot.headSocketGroup.visible;
    slot.headSocketGroup.visible = false;
    slot.scalePivot.updateMatrixWorld(true);

    const meshes = [];
    slot.bodyGroup.traverse((o) => { if (o.isMesh && o.visible) meshes.push(o); });
    const hits = raycaster.intersectObjects(meshes, false);
    if (!hits.length) {
      slot.headSocketGroup.visible = prevHeadVis;
      applyCustomFaceRecessForSlot(slot);
      showToast(state.lang === 'fr' ? 'Cliquez directement sur le modèle 3D !' : 'Click directly onto the 3D model!');
      return;
    }

    const h = hits[0];
    const invPivot = new THREE.Matrix4().copy(slot.scalePivot.matrixWorld).invert();
    const lp = h.point.clone().applyMatrix4(invPivot);

    let yawDeg = 0;
    let pitchDeg = 0;
    if (h.face) {
      const nMat = new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld);
      const wn = h.face.normal.clone().applyMatrix3(nMat).normalize();
      if (wn.dot(raycaster.ray.direction) > 0) wn.negate();
      const invRot = new THREE.Matrix3().setFromMatrix4(invPivot);
      const ln = wn.applyMatrix3(invRot).normalize();
      yawDeg = Math.max(-180, Math.min(180, Math.round((Math.atan2(ln.x, ln.z) * 180) / Math.PI)));
      pitchDeg = Math.max(-55, Math.min(55, Math.round((-Math.asin(Math.max(-1, Math.min(1, ln.y))) * 180) / Math.PI)));
    }

    sampleMeshMaterialAtHit(h, slot);

    slot.customFace.enabled = true;
    slot.customFace.x = Number(Math.max(-0.80, Math.min(0.80, lp.x)).toFixed(3));
    slot.customFace.y = Number(Math.max(0.05, Math.min(1.90, lp.y)).toFixed(3));
    slot.customFace.z = Number(Math.max(-0.80, Math.min(0.80, lp.z + 0.005)).toFixed(3));
    slot.customFace.yaw = yawDeg;
    slot.customFace.pitch = pitchDeg;
    slot.customFace.roll = 0;

    setPickFaceMode(false);
    updateSceneLayout();
    syncUIForActiveSlot();
    syncCustomGizmo();
    pushUndoSnapshot();
    showToast(state.lang === 'fr'
      ? '🎯 Visage 3D placé ! Ajustez avec les curseurs ou le Gizmo 3D.'
      : '🎯 3D Face placed! Fine-tune with sliders or 3D Gizmo.');
  }

  function prepareCustomModelScene(rawScene, extUpper) {
    const seenGeos = new Set();
    let meshCount = 0;
    rawScene.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      meshCount++;
      if (seenGeos.has(o.geometry)) o.geometry = o.geometry.clone();
      seenGeos.add(o.geometry);
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      o.geometry.computeBoundingBox();

      o.castShadow = true;
      o.receiveShadow = true;
      o.userData.originalName = o.name || `part_${meshCount}`;
      o.userData.isCustomModelMesh = true;
      o.userData._customOrigPos = new Float32Array(o.geometry.attributes.position.array);

      const isSingleMat = !Array.isArray(o.material);
      const mats = isSingleMat ? [o.material] : o.material;
      const converted = mats.map((m) => {
        if (!m) {
          o.userData.isUntexturedCustom = true;
          return new THREE.MeshStandardMaterial({ color: new THREE.Color('#cbd5e1'), roughness: 0.44, metalness: 0.14 });
        }
        if (m.map) {
          m.map.encoding = THREE.sRGBEncoding;
          m.map.anisotropy = 4;
        }
        const std = new THREE.MeshStandardMaterial({
          map: m.map || null,
          normalMap: m.normalMap || null,
          roughnessMap: m.roughnessMap || null,
          metalnessMap: m.metalnessMap || null,
          color: m.color ? m.color.clone() : new THREE.Color('#ffffff'),
          roughness: typeof m.roughness === 'number' ? m.roughness : (m.map ? 0.52 : 0.44),
          metalness: typeof m.metalness === 'number' ? m.metalness : (m.map ? 0.08 : 0.14),
          vertexColors: !!m.vertexColors,
          side: m.side !== undefined ? m.side : THREE.FrontSide,
          envMapIntensity: 0.90
        });
        std.userData.originalMap = std.map || null;
        std.userData.originalColor = '#' + std.color.getHexString();
        std.userData.originalRoughness = std.roughness;
        std.userData.originalMetalness = std.metalness;
        return std;
      });
      o.material = isSingleMat ? converted[0] : converted;
      const firstM = converted[0];
      if (firstM) {
        if (firstM.map) o.userData.originalMap = firstM.map;
        o.userData.originalColor = firstM.userData.originalColor;
        o.userData.originalRoughness = firstM.userData.originalRoughness;
        o.userData.originalMetalness = firstM.userData.originalMetalness;
      }
      if (extUpper === 'STL' || (extUpper === 'OBJ' && !o.userData.originalMap)) {
        o.userData.isUntexturedCustom = true;
      }
    });
    return meshCount;
  }

  async function loadCustom3DModelFile(file) {
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!['glb', 'gltf', 'stl', 'obj'].includes(ext)) {
      showToast(state.lang === 'fr'
        ? 'Format non supporté. Utilisez .GLB, .GLTF, .STL ou .OBJ !'
        : 'Unsupported format. Please use .GLB, .GLTF, .STL or .OBJ!');
      return;
    }

    // Automatically exit Medallion Mode so the user immediately sees their imported 3D model!
    if (state.medallionMode) {
      state.medallionMode = false;
      state.heightMm = state.savedBodyHeightMm || 150;
      const chkMed = document.getElementById('chk-medallion');
      if (chkMed) chkMed.checked = false;
      syncHeightSliderUI();
    }

    const slot = getActiveSlot();
    const cleanName = file.name.replace(/\.(glb|gltf|stl|obj)$/i, '').slice(0, 22) || 'Custom 3D';
    const extUpper = ext.toUpperCase();

    try {
      let parsedRoot = null;
      if (ext === 'glb' || ext === 'gltf') {
        const buf = await file.arrayBuffer();
        const gltf = await new Promise((resolve, reject) => gltfLoader.parse(buf, '', resolve, reject));
        parsedRoot = gltf.scene;
      } else if (ext === 'stl') {
        if (typeof THREE.STLLoader !== 'function') throw new Error('STLLoader not loaded');
        const buf = await file.arrayBuffer();
        const geo = new THREE.STLLoader().parse(buf);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.42, metalness: 0.14 }));
        mesh.name = cleanName;
        const grp = new THREE.Group();
        grp.add(mesh);
        parsedRoot = grp;
      } else if (ext === 'obj') {
        if (typeof THREE.OBJLoader !== 'function') throw new Error('OBJLoader not loaded');
        const txt = await file.text();
        parsedRoot = new THREE.OBJLoader().parse(txt);
      }

      if (!parsedRoot) throw new Error('Empty 3D scene');
      const meshCount = prepareCustomModelScene(parsedRoot, extUpper);
      if (meshCount === 0) throw new Error('No 3D geometry found in file');

      // Detect classic Z-Up standing .STL files and stand them upright automatically!
      const rawBox = new THREE.Box3().setFromObject(parsedRoot);
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);
      const autoStandUp = ext === 'stl' && rawSize.z > rawSize.y * 1.22;

      clearGroup(slot.bodyGroup);
      clearGroup(slot.neckGroup, true);
      if (slot.neckGroup) slot.neckGroup.visible = false;
      slot.bodyGroup.add(parsedRoot);
      slot.customModelRaw = parsedRoot;
      slot.isCustomModel = true;
      slot.initialized = true;
      slot.modelId = 'custom_glb';
      slot.customModelName = cleanName;
      slot.customModelExt = extUpper;
      slot.customModelOrient = { yawDeg: 0, standUp: autoStandUp };
      slot.spec = {
        id: 'custom_glb',
        name: { en: cleanName, fr: cleanName },
        headPos: [0, 1.42, 0.14],
        headScale: 1.0,
        headRotX: 0,
        plaquePos: [0, 0.082, 0.38],
        plaqueSize: [0.34, 0.082],
        defaultColors: { ...slot.colors }
      };

      // Varianta A: Model loads 100% CLEAN & NORMAL with Face OFF! Auto-detect runs silently so 1-click ON is instant!
      slot.customFace.enabled = false;
      slot.customFace.style = 'photo';
      slot.customFace.visorFrame = false;
      slot.customFace.recess = 0.65;
      slot.hairStyle = 'none';
      slot.beardStyle = 'none';
      slot.accessories.clear();
      setPickFaceMode(false);
      setCustomGizmoMode('off');

      applyCustomModelOrientationAndNormalize(slot);
      await rebuildHairAndAccessoriesForSlot(slot);
      rebuildChestBadgeForSlot(slot);
      updateSceneLayout();

      // Silently pre-detect head anchor so toggling ON snaps immediately to the right spot!
      const detected = detectCustomModelHead(slot);
      if (detected) {
        slot.customFace.autoAnchor = { ...detected };
        Object.assign(slot.customFace, {
          x: detected.x, y: detected.y, z: detected.z,
          scale: detected.scale, scaleX: 1.0, scaleY: 1.0,
          yaw: detected.yaw, pitch: detected.pitch, roll: 0,
          curvature: detected.curvature
        });
        slot.faceSession.updateFacePatchGeometry(slot.headBundle, slot.customFace.curvature);
      }

      // Open the Face tab automatically so the user immediately sees the Custom Model + "Apply My 3D Face" toggle!
      const faceTabBtn = document.querySelector('.tab-btn[data-tab="face"]');
      if (faceTabBtn) faceTabBtn.click();

      updateSquadBarsUI();
      syncUIForActiveSlot();
      frameCameraForCurrentMode();
      pushUndoSnapshot();

      showToast(state.lang === 'fr'
        ? `📦 Modèle « ${cleanName} » chargé ! Activez « Appliquer mon Visage 3D » à droite pour mettre votre visage.`
        : `📦 Model "${cleanName}" loaded! Toggle "Apply My 3D Face" on the right to place your face.`);
    } catch (err) {
      console.error('[AvatarStudio] Custom model import error:', err);
      showToast((state.lang === 'fr' ? 'Erreur import modèle 3D : ' : '3D model import error: ') + (err.message || 'Invalid file'));
    }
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
    const hairSeq = ++slot._hairLoadSeq;
    restoreMedallionHeadVerticesForSlot(slot);
    const disposeGroomGrp = (g) => {
      if (!g) return;
      slot.headBundle.group.remove(g);
      g.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    };
    disposeGroomGrp(slot.hairGroup);
    disposeGroomGrp(slot.beardGroup);
    disposeGroomGrp(slot.accGroup);
    slot.hairGroup = null; slot.beardGroup = null; slot.accGroup = null;

    const regEntry = state.hairManifest.find((h) => h.id === slot.hairStyle);
    let nextHair = null;
    if (slot.hairStyle === 'custom_glb_hair' && slot.customHairGLB && slot.customHairGLB.template) {
      nextHair = cloneHairTemplateWithSlotMaterial(slot.customHairGLB.template, slot);
    } else if (regEntry) {
      try { nextHair = cloneHairTemplateWithSlotMaterial(await loadRegistryHairTemplate(regEntry), slot); }
      catch (_) { nextHair = window.AvatarHairLibrary.buildHair('short_fade', slot.hairMat); }
    } else {
      nextHair = window.AvatarHairLibrary.buildHair(slot.hairStyle, slot.hairMat);
    }
    if (hairSeq !== slot._hairLoadSeq) return;
    slot.hairGroup = nextHair;

    slot.beardGroup = window.AvatarHairLibrary.buildBeard(slot.beardStyle, slot.beardMat);
    slot.accGroup = window.AvatarHairLibrary.buildAccessories(slot.accessories, slot.accTrimMat, slot.accMainMat);
    slot.headBundle.group.add(slot.hairGroup, slot.beardGroup, slot.accGroup);
    applyGroomTransformsForSlot(slot, false);
    applyArtStyleToSlotMeshes(slot);
    if (state.medallionMode && lastMedallionMetrics) {
      applyMedallionHeadClamp(slot, lastMedallionMetrics);
    }
    if (state.keychainMode && slot.index === 0) {
      repositionKeychainBail();
    }
    applyColorsAndViewMode();
    updateHudStats();
  }

  function repositionKeychainBail() {
    if (!state.keychainMode || state.medallionMode || !sceneExtrasGroup || !window.AvatarProV9) return;
    const oldBail = sceneExtrasGroup.getObjectByName('keychain_bail_group');
    if (oldBail) sceneExtrasGroup.remove(oldBail);
    const s0 = slots[0];
    if (!s0) return;
    withZeroedAvatarYaw(() => {
      const invRoot = new THREE.Matrix4().copy(avatarRoot.matrixWorld).invert();
      const targetGrp = (s0.isCustomModel && !s0.customFace.enabled) ? s0.bodyGroup : s0.headSocketGroup;
      const box = new THREE.Box3();
      targetGrp.traverse((o) => {
        if (!o.isMesh || !o.visible || !o.geometry) return;
        const gBox = new THREE.Box3().setFromObject(o);
        if (!gBox.isEmpty()) box.union(gBox);
      });
      if (box.isEmpty()) box.setFromObject(s0.slotRoot);
      if (box.isEmpty()) return;
      const topCenterW = new THREE.Vector3((box.min.x + box.max.x) * 0.5, box.max.y, (box.min.z + box.max.z) * 0.5);
      const topLocal = topCenterW.applyMatrix4(invRoot);
      const bail = window.AvatarProV9.buildKeychainCrownBail(sharedAccentMat);
      bail.position.set(topLocal.x, topLocal.y - 0.036, topLocal.z);
      sceneExtrasGroup.add(bail);
    });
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
    const isChibi = slot.modelId === 'designer_chibi' || slot.modelId === 'kawaii_chibi';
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
    if (state.squadCount >= 2 && !state.medallionMode && !state.keychainMode && !recordState.active) {
      const active = getActiveSlot();
      selectionRingMesh.position.set(active.slotRoot.position.x, 0.146 + lastPedestalLift, active.slotRoot.position.z);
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

    // Ensure safe floor stays STRICTLY inside solid front wall (never pokes out back OR into back magnet/NFC socket!)
    const magnetSpec = typeof window.AvatarExporters.computePhysicalSocketSpec === 'function'
      ? window.AvatarExporters.computePhysicalSocketSpec(state.medallionMagnet, state.heightMm || 55)
      : (window.AvatarExporters.MAGNET_SOCKETS || []).find((m) => m.id === state.medallionMagnet);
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
    const tapBobbleBtn = document.getElementById('btn-tap-bobblehead');
    if (tapBobbleBtn) tapBobbleBtn.style.display = (state.bobbleheadMode && !state.medallionMode && !state.keychainMode) ? 'inline-flex' : 'none';
    lastPedestalLift = 0;
    const s0 = slots[0];

    // Always restore original round head vertices first!
    for (const s of slots) restoreMedallionHeadVerticesForSlot(s);

    // 1. LUXURY 3D MEDALLION PRO STUDIO (7 Shapes + Magnet/NFC Socket + QR Code + Couple Twin/Puzzle + Desk Stand + 100% Flat Back!)
    if (state.medallionMode) {
      const T = Math.max(0.032, Math.min(0.115, (state.medallionThickMm || 5.6) * 0.0086));
      const medRes = window.AvatarExporters.buildCollectorMedallion({
        shape: state.medallionShape,
        thickness: T,
        coinDiamMm: state.heightMm || 55,
        withBailRing: state.medallionRing,
        bailScale: state.medallionRingSize,
        showPlaque: state.medallionShowPlaque,
        labelText: state.plaqueText,
        iconId: state.plaqueIcon,
        backText: state.medallionBackText,
        qrText: state.qrCodeText,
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
        if (s.neckGroup) { s.neckGroup.visible = false; clearGroup(s.neckGroup, true); }
        if (!show) return;

        // Hide neck plug & ears cleanly inside coin so ONLY crisp sculpted face + hair emerge!
        s.headSocketGroup.visible = true;
        if (s.headBundle) {
          if (s.headBundle.headMesh) s.headBundle.headMesh.visible = true;
          if (s.headBundle.facePatchGroup) s.headBundle.facePatchGroup.visible = false;
          if (s.headBundle.plug) s.headBundle.plug.visible = false;
          s.headBundle.group.traverse((o) => { if ((o.name || '').includes('ear')) o.visible = false; });
        }
        if (s.isCustomModel) restoreCustomModelGeometryForSlot(s);
        const anchor = medRes.headAnchors[i] || medRes.headAnchors[0];
        const ms = s.headScaleMult * (state.medallionScale || 1.0);
        const relZ = (state.medallionRelief || 0.36) * ms;
        s.headSocketGroup.rotation.order = 'XYZ';
        s.headSocketGroup.position.set(anchor.x, anchor.y + (state.medallionY || 0), medRes.frontZ - 0.004);
        s.headSocketGroup.scale.set(anchor.scale * ms, anchor.scale * ms, relZ);
        s.headSocketGroup.rotation.set(s.headTilt * 0.01745, 0, 0);
        applyMedallionHeadClamp(s, medRes);
      });

      syncCustomModelPanelUI();
      syncCustomGizmo();
      updateSelectionRing();
      applyColorsAndViewMode();
      updateHudStats();
      refreshPrintXRayOverlay();
      refreshScaleComparator();
      if (undoStack.length > 0) scheduleUndoPush();
      return;
    }

    lastMedallionMetrics = null;
    // Restore normal ears, neck plugs & headMesh outside Medallion Mode (custom models override cleanly below)
    for (const s of slots) {
      if (s.headBundle) {
        if (s.headBundle.headMesh) s.headBundle.headMesh.visible = !s.isCustomModel;
        if (s.headBundle.facePatchGroup) s.headBundle.facePatchGroup.visible = !!(s.isCustomModel && s.customFace.enabled && !compareOrigActive);
        if (s.headBundle.visorFrameMesh) s.headBundle.visorFrameMesh.visible = !!(s.isCustomModel && s.customFace.enabled && !compareOrigActive && s.customFace.visorFrame);
        if (s.headBundle.plug) s.headBundle.plug.visible = !s.isCustomModel;
        s.headBundle.group.traverse((o) => { if ((o.name || '').includes('ear')) o.visible = !s.isCustomModel; });
      }
    }

    // 2. SOLO (1) / COUPLE (2) / FAMILY (3) DIORAMA CAST LAYOUT (+ KEYCHAIN & BOBBLEHEAD MODES!)
    if (avatarRoot) avatarRoot.scale.set(state.scaleXMult || 1.0, 1.0, state.scaleZMult || 1.0);
    const isKeychain = !!state.keychainMode;
    const isBobblehead = !!state.bobbleheadMode && !isKeychain;
    const hasSidekick = !isKeychain && !!(state.sidekickProp && state.sidekickProp !== 'none');
    const isDualSide = state.sidekickSide === 'both' || state.sidekickSide === 'dual';
    const compWidthBoost = Math.max(0, (state.sidekickScale || 1.0) - 1.0) * 0.22 + Math.max(0, state.sidekickDist || 0) * 0.95;
    const extraWidthFactor = hasSidekick ? ((isDualSide ? 0.64 : 0.38) + compWidthBoost) : 0;
    const isSoloCustom = state.squadCount === 1 && !!(s0 && s0.isCustomModel);
    const useSharedThematicPedestal = !isKeychain && (
      state.squadCount >= 2 || state.pedestalTheme !== 'classic' || state.cakeTopper ||
      hasSidekick || state.nfcPocket || (isSoloCustom && state.customModelPedestal)
    );
    const effSquadCount = isKeychain ? 1 : state.squadCount;
    const sp = state.squadSpacing;
    const xPositions = effSquadCount === 1 ? [0]
      : effSquadCount === 2 ? [-sp, sp]
      : [-sp * 1.48, 0, sp * 1.48];
    const defaultYaws = effSquadCount === 1 ? [0]
      : effSquadCount === 2 ? [0.14, -0.14]
      : [0.18, 0, -0.18];

    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s) continue;
      const active = i < effSquadCount;
      s.slotRoot.visible = active;
      s.bodyGroup.visible = active;
      s.badgeGroup.visible = active;
      if (!active) continue;

      // Hide per-model built-in pedestal when using shared pedestal OR sleek Keychain Mode (NEVER hide custom imported model meshes!)
      if (!s.isCustomModel) {
        s.bodyGroup.traverse((obj) => {
          if (!obj.isMesh) return;
          const n = (obj.name || '').toLowerCase();
          if (n.includes('base') || n.includes('plaque')) obj.visible = !useSharedThematicPedestal && !isKeychain;
        });
      }

      s.slotRoot.position.set(xPositions[i], 0, i === 1 && effSquadCount === 3 ? -0.04 : 0);
      s.slotRoot.rotation.set(0, defaultYaws[i] + (s.poseYawDeg * Math.PI) / 180, 0);

      // Family Height Scaling anchored right on the pedestal floor (y = 0.136) so boots NEVER float!
      const hSc = effSquadCount >= 2 ? s.heightScale : 1.0;
      const floorY = 0.136;
      s.scalePivot.scale.setScalar(hSc);
      s.scalePivot.position.set(0, floorY * (1 - hSc), 0);

      // Auto-seat bust / own-plinth / custom models cleanly onto the shared pedestal top (or y = 0 in Keychain Mode)!
      if (isKeychain) {
        s.scalePivot.updateMatrixWorld(true);
        const bodyBox = new THREE.Box3();
        s.bodyGroup.traverse((o) => { if (o.isMesh && o.visible) bodyBox.expandByObject(o); });
        if (!bodyBox.isEmpty()) {
          s.scalePivot.position.y -= bodyBox.min.y;
        }
      } else if (useSharedThematicPedestal) {
        s.scalePivot.updateMatrixWorld(true);
        const bodyBox = new THREE.Box3();
        s.bodyGroup.traverse((o) => { if (o.isMesh && o.visible) bodyBox.expandByObject(o); });
        if (!bodyBox.isEmpty() && bodyBox.min.y > 0.165) {
          s.scalePivot.position.y -= (bodyBox.min.y - 0.134);
        } else if (!bodyBox.isEmpty() && bodyBox.min.y < 0.04) {
          // Own-plinth & custom models lift cleanly onto top of thematic pedestal!
          s.scalePivot.position.y += (0.132 - bodyBox.min.y);
        }
      }

      if (s.isCustomModel) {
        const showFace = s.customFace.enabled && !compareOrigActive;
        s.headSocketGroup.visible = showFace;
        if (s.headBundle) {
          if (s.headBundle.headMesh) s.headBundle.headMesh.visible = false;
          if (s.headBundle.facePatchGroup) s.headBundle.facePatchGroup.visible = showFace;
          if (s.headBundle.visorFrameMesh) s.headBundle.visorFrameMesh.visible = showFace && !!s.customFace.visorFrame;
          if (s.headBundle.plug) s.headBundle.plug.visible = false;
        }
      } else {
        s.headSocketGroup.visible = true;
      }

      updateHeadTransformForSlot(s);
      if (s.isCustomModel) applyCustomFaceRecessForSlot(s);
    }

    // 2B. AUTO-FIT PEDESTAL ENGINE (Measures actual active figurine X/Z footprint including wide wedding gowns & squadSpacing!)
    let autoExtraWidth = extraWidthFactor;
    let autoExtraDepth = 0;
    if (useSharedThematicPedestal) {
      withZeroedAvatarYaw(() => {
        const invRoot = new THREE.Matrix4().copy(avatarRoot.matrixWorld).invert();
        let maxAbsX = 0, maxAbsZ = 0;
        const cPt = new THREE.Vector3();
        for (let i = 0; i < effSquadCount; i++) {
          const s = slots[i];
      if (!s) continue;
          if (!s || !s.bodyGroup) continue;
          s.bodyGroup.traverse((o) => {
            if (!o.isMesh || !o.visible || !o.geometry) return;
            const n = (o.name || '').toLowerCase();
            if (n.includes('base') || n.includes('plaque')) return;
            if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            const bb = o.geometry.boundingBox;
            const relM = new THREE.Matrix4().multiplyMatrices(invRoot, o.matrixWorld);
            for (let cx = 0; cx < 2; cx++) {
              for (let cy = 0; cy < 2; cy++) {
                for (let cz = 0; cz < 2; cz++) {
                  cPt.set(cx ? bb.max.x : bb.min.x, cy ? bb.max.y : bb.min.y, cz ? bb.max.z : bb.min.z).applyMatrix4(relM);
                  if (cPt.y < 0.72) {
                    maxAbsX = Math.max(maxAbsX, Math.abs(cPt.x));
                    maxAbsZ = Math.max(maxAbsZ, Math.abs(cPt.z));
                  }
                }
              }
            }
          });
        }
        const baseR = state.cakeTopper ? 0.42 : 0.45;
        const baseSx = (effSquadCount >= 3 ? 2.48 : (effSquadCount === 2 ? 1.72 : 1.0)) + extraWidthFactor;
        const baseSz = state.cakeTopper ? 0.92 : (effSquadCount >= 3 ? 1.08 : (effSquadCount === 2 ? 1.04 : 1.0));
        const needHalfX = maxAbsX + 0.08 + (hasSidekick ? 0.16 : 0);
        const needHalfZ = maxAbsZ + 0.07;
        const curHalfX = baseR * baseSx * (state.pedestalTheme === 'heart' ? 0.96 : 0.94);
        const curHalfZ = baseR * baseSz * 0.92;
        if (needHalfX > curHalfX) {
          autoExtraWidth = extraWidthFactor + (needHalfX - curHalfX) / Math.max(0.35, baseR * 0.92);
        }
        if (needHalfZ > curHalfZ) {
          autoExtraDepth = Math.min(0.85, (needHalfZ - curHalfZ) / Math.max(0.35, baseR * 0.90));
        }
      });
    }

    // 3. CAKE TOPPER OR 9 THEMATIC/FUNCTIONAL PEDESTALS (+ NFC 25mm POCKET!) + CENTERED FRONT/BACK 3D TEXT
    const hasFrontLabel = !isKeychain && (state.plaqueText.trim() || (state.plaqueIcon && state.plaqueIcon !== 'none'));
    const backGiftClean = !isKeychain ? (state.backPlaqueText || '').trim() : '';
    let pedBackZ = -0.39;
    let pedLift = 0;

    if (useSharedThematicPedestal) {
      const ped = state.cakeTopper
        ? window.AvatarExporters.buildCakeTopperBase(effSquadCount, autoExtraWidth, sharedBaseMat, sharedPlaqueMat, sharedAccentMat, autoExtraDepth)
        : window.AvatarExporters.buildThematicPedestal(
            state.pedestalTheme, effSquadCount, sharedBaseMat, sharedPlaqueMat, sharedAccentMat, autoExtraWidth,
            { nfcPocket: !!state.nfcPocket, heightMm: state.heightMm || 150, extraDepthFactor: autoExtraDepth }
          );
      sceneExtrasGroup.add(ped.group);
      pedBackZ = ped.plaqueBackZ || -0.45;
      pedLift = ped.nfcLift || 0;
      lastPedestalLift = pedLift;

      // Lift all active figurines cleanly by nfcLift so boots remain 100% flush on top of the NFC pedestal!
      if (pedLift > 0) {
        for (let i = 0; i < effSquadCount; i++) {
          slots[i].scalePivot.position.y += pedLift;
        }
      }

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
      if (backGiftClean && !state.blisterCard && !(state.qrCodeText || '').trim()) {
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
    } else if (!isKeychain && s0.spec && !s0.isCustomModel) {
      const [px, py, pz] = s0.spec.plaquePos || [0, 0.080, 0.38];
      const [pw, ph] = s0.spec.plaqueSize || [0.34, 0.078];
      pedBackZ = -(Math.max(0.28, pz - 0.008));
      if (hasFrontLabel) {
        const textMesh = window.AvatarExporters.build3DTextPlate(state.plaqueText, pw * 0.86, ph * 0.68, 0.015, textPlateMat, state.plaqueIcon);
        if (textMesh) {
          textMesh.position.set(px, py + 0.002, pz + 0.014);
          textMesh.rotation.x = -0.12;
          textMesh.userData.amsColor = '#ffffff';
          sceneExtrasGroup.add(textMesh);
        }
      }
      if (backGiftClean && !state.blisterCard && !(state.qrCodeText || '').trim()) {
        const backZ = pedBackZ;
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

    // 3B. 3D SIDEKICK COMPANION / PROP STANDING BESIDE THE AVATAR ON THE PEDESTAL (24 HD + CUSTOM GLB!)
    if (hasSidekick) {
      const sidekickGrp = window.AvatarExporters.buildSidekickProps(
        state.sidekickProp, state.sidekickSide, effSquadCount, state.squadSpacing, state.propNumber,
        sharedBaseMat, sharedAccentMat, slots[0].accSecondaryMat, textPlateMat,
        {
          colorMode: state.sidekickColorMode || 'natural',
          scale: state.sidekickScale || 1.0,
          rotDeg: state.sidekickRotDeg || 0,
          distOffset: state.sidekickDist || 0,
          secondPropId: state.sidekickSecondProp || 'trophy_cup',
          customCloneFn: cloneCustomCompanionTemplate
        }
      );
      if (pedLift > 0) sidekickGrp.position.y += pedLift;
      sceneExtrasGroup.add(sidekickGrp);
    }

    // 4. 3D HALO ARCH BACKLIGHT FRAME (Cyber Portal / Romantic Heart Arch / Royal Arch!)
    if (!isKeychain && state.haloArch && state.haloArch !== 'none') {
      const arch = window.AvatarExporters.buildHaloArch(
        state.haloArch, effSquadCount, sharedBaseMat, sharedAccentMat, autoExtraWidth, state.cakeTopper, autoExtraDepth
      );
      if (pedLift > 0) arch.position.y += pedLift;
      sceneExtrasGroup.add(arch);
    }

    // 5. COLLECTOR BLISTER-CARD BACKPLATE (Solo / Couple / Family — auto-hidden in Cake Topper / Keychain!)
    if (!isKeychain && state.blisterCard && !state.cakeTopper) {
      const card = window.AvatarExporters.buildCollectorBlisterCard(
        effSquadCount, state.plaqueText, state.blisterSub,
        sharedBaseMat, sharedAccentMat, textPlateMat, state.plaqueIcon, autoExtraWidth, autoExtraDepth
      );
      sceneExtrasGroup.add(card);
    }

    // 6. 3D VOICEPRINT SOUNDWAVE STRIP ON PEDESTAL BACK OR BLISTER CARD HEADER!
    const cleanQr = (state.qrCodeText || '').trim();
    if (!isKeychain && state.voiceBars && state.voiceBars.length > 0) {
      if (state.blisterCard && !state.cakeTopper) {
        const vw = window.AvatarExporters.buildVoiceWaveBars(state.voiceBars, 0.72, 0.095, 0.018, sharedAccentMat);
        vw.position.set(0, 1.88, -0.31);
        sceneExtrasGroup.add(vw);
      } else if (!cleanQr) {
        const backZ = useSharedThematicPedestal ? (pedBackZ - 0.015) : -0.39;
        const vwW = effSquadCount >= 3 ? 0.84 : (effSquadCount === 2 ? 0.64 : 0.34);
        const vw = window.AvatarExporters.buildVoiceWaveBars(state.voiceBars, vwW, 0.068, 0.016, sharedAccentMat);
        vw.position.set(0, (backGiftClean ? 0.038 : 0.080) + pedLift, backZ);
        vw.rotation.y = Math.PI;
        sceneExtrasGroup.add(vw);
      }
    }

    // 6B. V9.0 3D SCANNABLE QR CODE (100% Local — mounted solidly on Blister Card Back or Rear Pedestal Plaque!)
    if (!isKeychain && cleanQr && window.AvatarProV9 && typeof window.AvatarProV9.build3DQRCodePlate === 'function') {
      if (state.blisterCard && !state.cakeTopper) {
        const qrPlate = window.AvatarProV9.build3DQRCodePlate(cleanQr, 0.38, 0.014, sharedBaseMat, textPlateMat);
        if (qrPlate) {
          qrPlate.position.set(0, 1.22, -0.367);
          qrPlate.rotation.y = Math.PI;
          sceneExtrasGroup.add(qrPlate);
        }
      } else {
        const qrSize = 0.28;
        const qrPlate = window.AvatarProV9.build3DQRCodePlate(cleanQr, qrSize, 0.014, sharedBaseMat, textPlateMat);
        if (qrPlate) {
          const qrHolder = new THREE.Group();
          qrHolder.name = 'qr_pedestal_holder';
          // Solid support block grounded cleanly at y = 0 & welded into the rear pedestal wall (0 overhangs!)
          const bridge = new THREE.Mesh(new THREE.BoxGeometry(qrSize * 0.94, qrSize * 0.98, 0.12), sharedBaseMat);
          bridge.position.set(0, qrSize * 0.49, 0.06);
          bridge.name = 'zone_base'; bridge.castShadow = true; bridge.receiveShadow = true;
          qrPlate.position.set(0, qrSize * 0.50, 0);
          qrPlate.rotation.y = Math.PI;
          qrHolder.add(bridge, qrPlate);
          qrHolder.position.set(0, 0, pedBackZ - 0.025);
          sceneExtrasGroup.add(qrHolder);
        }
      }
    }

    // 6C. V9.0 BOBBLEHEAD PREVIEW COIL SPRING ANCHORED TO COLLAR (Auto-replaced by 3-Part Plate on 3MF/STL export!)
    if (isBobblehead && window.AvatarProV9 && typeof window.AvatarProV9.buildBobbleSpringGroup === 'function') {
      withZeroedAvatarYaw(() => {
        const invRoot = new THREE.Matrix4().copy(avatarRoot.matrixWorld).invert();
        for (let i = 0; i < effSquadCount; i++) {
          const s = slots[i];
      if (!s) continue;
          if (!s || s.isCustomModel || !s.headSocketGroup || !s.headSocketGroup.visible) continue;
          const a = s.neckAnchor || { x: 0, yBot: 1.48, yTop: 1.60, z: 0 };
          const collarPt = new THREE.Vector3(a.x, a.yBot + 0.02, a.z)
            .applyMatrix4(s.scalePivot.matrixWorld)
            .applyMatrix4(invRoot);
          const spRes = window.AvatarProV9.buildBobbleSpringGroup(sharedAccentMat, sharedBaseMat);
          spRes.group.scale.setScalar(0.82 * (effSquadCount >= 2 ? s.heightScale : 1.0));
          spRes.group.position.set(collarPt.x, collarPt.y, collarPt.z);
          spRes.group.traverse((o) => {
            if (o.isMesh) {
              o.userData.isBobbleSpringPreview = true;
              o.userData.amsColor = (o.name || '').includes('base') ? s0.colors.base : s0.colors.accent;
            }
          });
          sceneExtrasGroup.add(spRes.group);
        }
      });
    }

    // 6D. V9.0 MINI-ME KEYCHAIN WATERTIGHT CROWN BAIL (Welded directly onto crown of head/hair!)
    if (isKeychain) {
      repositionKeychainBail();
    }

    for (let i = 0; i < effSquadCount; i++) {
      if ((slots[i].chestBadge || '').trim()) rebuildChestBadgeForSlot(slots[i]);
    }

    syncCustomModelPanelUI();
    syncCustomGizmo();
    updateSelectionRing();
    applyColorsAndViewMode();
    updateHudStats();
    refreshPrintXRayOverlay();
    refreshScaleComparator();
    if (undoStack.length > 0) scheduleUndoPush();
  }

  // ==========================================================================
  // V11.0 PRO AUDIT 3D v2, 3D CAD RULER, DIMENSION STUDIO & CUSTOM COMPANION GLB
  // ==========================================================================
  function cloneCustomCompanionTemplate() {
    if (!customCompanionTemplate) return null;
    const clone = customCompanionTemplate.clone(true);
    clone.traverse((o) => {
      if (o.isMesh && o.material) {
        o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
        o.userData.isCustomCompanionMesh = true;
      }
    });
    return clone;
  }

  function loadCustomCompanionFile(file) {
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const url = URL.createObjectURL(file);
    const finishLoaded = (rawObj) => {
      URL.revokeObjectURL(url);
      if (!rawObj) return;
      const wrap = new THREE.Group();
      wrap.name = 'custom_companion_glb';
      rawObj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(rawObj);
      if (box.isEmpty()) {
        showToast(state.lang === 'fr' ? 'Fichier 3D vide.' : 'Empty 3D model file.');
        return;
      }
      const sz = new THREE.Vector3(), cen = new THREE.Vector3();
      box.getSize(sz); box.getCenter(cen);
      const targetH = 0.56;
      const sc = targetH / Math.max(1e-4, sz.y);
      rawObj.scale.multiplyScalar(sc);
      rawObj.updateMatrixWorld(true);
      const box2 = new THREE.Box3().setFromObject(rawObj);
      const cen2 = new THREE.Vector3(); box2.getCenter(cen2);
      rawObj.position.set(-cen2.x, -box2.min.y, -cen2.z);
      rawObj.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        o.userData.isCustomCompanionMesh = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (!m) return;
          if (m.map && m.map.encoding !== undefined) m.map.encoding = THREE.sRGBEncoding;
          m.userData.origMap = m.map || null;
          m.userData.origColor = m.color ? ('#' + m.color.getHexString()) : '#cbd5e1';
          m.userData.origRough = typeof m.roughness === 'number' ? m.roughness : 0.45;
          m.userData.origMetal = typeof m.metalness === 'number' ? m.metalness : 0.12;
        });
        o.userData.amsColor = (mats[0] && mats[0].userData.origColor) || '#cbd5e1';
      });
      wrap.add(rawObj);
      customCompanionTemplate = wrap;
      state.customCompanionName = file.name.replace(/\.[^.]+$/, '').slice(0, 18);
      state.sidekickProp = 'custom_glb';
      if (state.medallionMode || state.keychainMode) {
        state.medallionMode = false; state.keychainMode = false;
        state.heightMm = state.savedBodyHeightMm || 150;
        const cm = document.getElementById('chk-medallion'); if (cm) cm.checked = false;
        const kc = document.getElementById('chk-keychain'); if (kc) kc.checked = false;
        syncHeightSliderUI(); updateSquadBarsUI();
      }
      renderSidekickChips();
      updateSceneLayout();
      frameCameraForCurrentMode();
      scheduleUndoPush();
      showToast(state.lang === 'fr'
        ? `📦 Compagnon "${state.customCompanionName}" posé sur le socle !`
        : `📦 Companion "${state.customCompanionName}" placed on pedestal!`);
    };

    if (ext === 'stl' && typeof THREE.STLLoader === 'function') {
      new THREE.STLLoader().load(url, (geo) => {
        geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.14 }));
        m.rotation.x = -Math.PI / 2;
        finishLoaded(m);
      }, undefined, () => { URL.revokeObjectURL(url); showToast('Error loading .STL'); });
    } else if (ext === 'obj' && typeof THREE.OBJLoader === 'function') {
      new THREE.OBJLoader().load(url, (obj) => finishLoaded(obj), undefined, () => { URL.revokeObjectURL(url); showToast('Error loading .OBJ'); });
    } else {
      gltfLoader.load(url, (gltf) => finishLoaded(gltf.scene), undefined, () => { URL.revokeObjectURL(url); showToast('Error loading .GLB'); });
    }
  }

  function refreshPrintXRayOverlay() {
    if (!xrayOverlayGroup) return;
    clearGroup(xrayOverlayGroup, true, true);
    const banner = document.getElementById('print-xray-banner');
    const btn = document.getElementById('btn-print-xray');
    if (btn) btn.classList.toggle('active-xray', !!state.printXray);
    if (!state.printXray || !window.AvatarProV9 || typeof window.AvatarProV9.buildPrintabilityXRayOverlay !== 'function') {
      if (banner) banner.style.display = 'none';
      if (state.auditUnderView) {
        state.auditUnderView = false;
        if (savedPreUnderCam) {
          camera.position.copy(savedPreUnderCam.pos);
          controls.target.copy(savedPreUnderCam.tgt);
          controls.update();
          savedPreUnderCam = null;
        }
      }
      return;
    }

    const mode = state.auditMode || 'smart';
    const res = window.AvatarProV9.buildPrintabilityXRayOverlay(avatarRoot, state.heightMm || 150, !!state.medallionMode, {
      mode,
      showSupports: !!state.auditShowSupports,
      amsMaxSpools: state.amsMaxSpools || 16,
      isolateColor: mode === 'ams' ? state.auditIsolateColor : null,
      estGrams: lastEstGrams || 55
    });
    xrayOverlayGroup.add(res.group);
    if (avatarRoot) xrayOverlayGroup.rotation.y = avatarRoot.rotation.y;

    if (banner) {
      banner.style.display = 'inline-flex';
      banner.querySelectorAll('.xray-tab-btn[data-audit-mode]').forEach((tb) => {
        tb.classList.toggle('active', tb.dataset.auditMode === mode);
      });
      const supBtn = document.getElementById('btn-audit-supports');
      if (supBtn) {
        supBtn.style.display = mode === 'smart' ? 'inline-flex' : 'none';
        supBtn.classList.toggle('active', !!state.auditShowSupports);
      }
      const underBtn = document.getElementById('btn-audit-underview');
      if (underBtn) underBtn.classList.toggle('active', !!state.auditUnderView);

      const scoreEl = document.getElementById('xray-score-pill');
      const legEl = document.getElementById('xray-legend-text');
      const stabEl = document.getElementById('xray-stable-pill');
      const amsEl = document.getElementById('xray-ams-swatches');
      const isFr = state.lang === 'fr';

      if (scoreEl) {
        scoreEl.textContent = `${res.score}/100`;
        scoreEl.classList.toggle('warn', res.score < 85);
      }
      if (stabEl) {
        stabEl.classList.toggle('unstable', !res.stable);
        stabEl.textContent = res.stable
          ? '✅ Stable'
          : (isFr ? '⚠️ Équilibre' : '⚠️ Check Balance');
      }

      if (mode === 'ams') {
        const rawStats = res.amsStats || [];
        const stats = rawStats.filter((sp, idx) => sp.pct >= 1 || idx < 4).slice(0, 8);
        if (legEl) {
          legEl.style.display = 'inline';
          legEl.textContent = isFr
            ? `${stats.length} bobines principales • ~${res.swapsEst} changements AMS (cliquez une couleur) :`
            : `${stats.length} main filaments • ~${res.swapsEst} AMS swaps (click any color to isolate):`;
        }
        if (amsEl) {
          amsEl.style.display = 'flex';
          amsEl.innerHTML = '';
          const allBtn = document.createElement('button');
          allBtn.type = 'button';
          allBtn.className = 'xray-swatch-pill' + (!state.auditIsolateColor ? ' active' : '');
          allBtn.textContent = isFr ? 'Toutes' : 'All';
          allBtn.onclick = () => { state.auditIsolateColor = null; refreshPrintXRayOverlay(); };
          amsEl.appendChild(allBtn);
          for (const sp of stats) {
            const pill = document.createElement('button');
            pill.type = 'button';
            const hex = (sp.color || '#CCCCCC').toUpperCase();
            pill.className = 'xray-swatch-pill' + (state.auditIsolateColor === hex ? ' active' : '');
            pill.title = `${sp.name} (${hex})`;
            const dot = document.createElement('span');
            dot.className = 'xray-swatch-dot';
            dot.style.background = hex;
            const txt = document.createElement('span');
            txt.textContent = `${sp.pct}% (~${sp.grams}g)`;
            pill.append(dot, txt);
            pill.onclick = () => {
              state.auditIsolateColor = (state.auditIsolateColor === hex) ? null : hex;
              refreshPrintXRayOverlay();
            };
            amsEl.appendChild(pill);
          }
        }
      } else {
        if (amsEl) amsEl.style.display = 'none';
        if (legEl) {
          legEl.style.display = 'inline';
          legEl.textContent = isFr
            ? `🟢 ${res.safePct}% OK (<45°) • 🟡 ${res.warnPct}% (45–60°) • 🔴 ${res.critPct}% Supports (>60°)`
            : `🟢 ${res.safePct}% OK (<45°) • 🟡 ${res.warnPct}% (45–60°) • 🔴 ${res.critPct}% Needs Support (>60°)`;
        }
      }
    }
  }

  function refreshScaleComparator() {
    if (!scaleRefGroup) return;
    clearGroup(scaleRefGroup, true, true);
    const badge = document.getElementById('scale-ref-badge');
    const btn = document.getElementById('btn-scale-ref');
    const isActive = !!(state.scaleRef || state.dimStudioOpen);
    if (btn) btn.classList.toggle('active', !!state.scaleRef);
    if (!isActive || !window.AvatarProV9 || typeof window.AvatarProV9.buildRealWorldScaleComparator !== 'function') {
      if (badge) badge.style.display = 'none';
      return;
    }
    const compact = !!(state.medallionMode || state.keychainMode);
    let objType = state.scaleObject || 'can';
    if (!state.scaleRef && state.dimStudioOpen) objType = 'none';
    else if (compact && objType === 'can' && !state._userPickedScaleObj) objType = 'coin';

    const res = window.AvatarProV9.buildRealWorldScaleComparator(avatarRoot, state.heightMm || 150, {
      objectType: objType,
      showRuler: !!state.showRuler
    });
    scaleRefGroup.add(res.group);
    if (avatarRoot) scaleRefGroup.rotation.y = avatarRoot.rotation.y;
    if (badge) {
      badge.style.display = state.scaleRef ? 'inline-flex' : 'none';
      const rBtn = document.getElementById('btn-ruler-toggle');
      if (rBtn) rBtn.classList.toggle('active', !!state.showRuler);
      badge.querySelectorAll('.scale-obj-btn[data-scale-obj]').forEach((b) => {
        b.classList.toggle('active', b.dataset.scaleObj === objType);
      });
    }
  }

  function syncDimensionStudioUI() {
    const pop = document.getElementById('dim-studio-popover');
    const hudBtn = document.getElementById('hud-dims-trigger');
    const botBtn = document.getElementById('btn-dim-hud');
    if (pop) pop.style.display = state.dimStudioOpen ? 'flex' : 'none';
    if (hudBtn) hudBtn.classList.toggle('active', !!state.dimStudioOpen);
    if (botBtn) botBtn.classList.toggle('active', !!state.dimStudioOpen);

    const dims = state.lastDimsMm || { w: 71, d: 68, h: Math.round(state.heightMm || 150) };
    const activeEl = document.activeElement;
    const setNum = (id, v) => {
      const el = document.getElementById(id);
      if (el && el !== activeEl) el.value = Math.round(v);
    };
    setNum('inp-dim-w', dims.w);
    setNum('inp-dim-d', dims.d);
    setNum('inp-dim-h', dims.h);
    const sl = document.getElementById('sl-dim-height');
    if (sl) sl.value = Math.round(state.heightMm || 150);

    const lockBtn = document.getElementById('btn-dim-lock');
    if (lockBtn) {
      lockBtn.classList.toggle('active', !!state.dimLockRatio);
      lockBtn.textContent = state.dimLockRatio ? '🔒' : '🔓';
    }
    const rulBtn = document.getElementById('btn-dim-toggle-ruler');
    if (rulBtn) rulBtn.classList.toggle('active', !!(state.showRuler && (state.scaleRef || state.dimStudioOpen)));

    document.querySelectorAll('.dim-preset-btn[data-dim-preset]').forEach((b) => {
      b.classList.toggle('active', Math.abs(parseInt(b.dataset.dimPreset, 10) - Math.round(state.heightMm || 150)) <= 2);
    });
  }

  function toggleDimensionStudio(forceVal) {
    state.dimStudioOpen = forceVal !== undefined ? !!forceVal : !state.dimStudioOpen;
    if (state.dimStudioOpen) {
      state.showRuler = true;
      camera.position.z = Math.max(camera.position.z, state.medallionMode ? 1.48 : (state.squadCount >= 2 ? 4.85 : 3.65));
      controls.update();
    }
    syncDimensionStudioUI();
    refreshScaleComparator();
  }

  function applyDimensionEdit(axis, rawMm) {
    const val = parseFloat(rawMm);
    if (!Number.isFinite(val) || val < 15) return;
    const dims = state.lastDimsMm || { w: 71, d: 68, h: state.heightMm || 150 };
    if (axis === 'h') {
      state.heightMm = Math.max(35, Math.min(250, Math.round(val)));
      if (!state.medallionMode && !state.keychainMode) state.savedBodyHeightMm = state.heightMm;
    } else if (state.dimLockRatio) {
      const curAxis = axis === 'w' ? Math.max(10, dims.w) : Math.max(10, dims.d);
      const nextH = Math.round((val / curAxis) * (state.heightMm || 150));
      state.heightMm = Math.max(35, Math.min(250, nextH));
      if (!state.medallionMode && !state.keychainMode) state.savedBodyHeightMm = state.heightMm;
    } else {
      if (axis === 'w') {
        const baseW = Math.max(10, dims.w / (state.scaleXMult || 1.0));
        state.scaleXMult = Number(Math.max(0.60, Math.min(1.60, val / baseW)).toFixed(3));
      } else if (axis === 'd') {
        const baseD = Math.max(10, dims.d / (state.scaleZMult || 1.0));
        state.scaleZMult = Number(Math.max(0.60, Math.min(1.60, val / baseD)).toFixed(3));
      }
      if (avatarRoot) avatarRoot.scale.set(state.scaleXMult || 1.0, 1.0, state.scaleZMult || 1.0);
    }
    syncHeightSliderUI();
    updateHudStats();
    refreshScaleComparator();
    if (state.printXray) refreshPrintXRayOverlay();
    scheduleUndoPush();
  }

  function updateLithophaneBacklight() {
    if (!lithoBacklight) return;
    const active = getActiveSlot();
    const anyLitho = slots.some((s, i) => i < state.squadCount && s && s.artStyle === 'lithophane');
    if (!anyLitho || state.viewMode === 'sculpt') {
      lithoBacklight.intensity = 0;
      return;
    }
    lithoBacklight.intensity = 2.6;
    if (active && active.headSocketGroup) {
      const wp = new THREE.Vector3();
      active.headSocketGroup.getWorldPosition(wp);
      lithoBacklight.position.set(wp.x, wp.y, wp.z - 0.36);
    }
  }

  function applySquadPoseDirector(presetId) {
    if (state.squadCount < 2 || state.medallionMode) return;
    const isTrio = state.squadCount >= 3;
    if (presetId === 'romantic') {
      state.squadSpacing = isTrio ? 0.35 : 0.34;
      slots[0].poseYawDeg = 14; slots[0].headYaw = 16; slots[0].headTilt = -2; slots[0].headRoll = -5; slots[0].expression = 'smile';
      slots[1].poseYawDeg = -14; slots[1].headYaw = -16; slots[1].headTilt = 2; slots[1].headRoll = 5; slots[1].expression = 'smile';
      if (isTrio) { slots[2].poseYawDeg = -10; slots[2].headYaw = -10; slots[2].headTilt = 4; slots[2].headRoll = 3; slots[2].expression = 'smile'; }
    } else if (presetId === 'squad') {
      state.squadSpacing = 0.42;
      slots[0].poseYawDeg = -18; slots[0].headYaw = 14; slots[0].headTilt = -3; slots[0].headRoll = 0; slots[0].expression = 'heroic';
      slots[1].poseYawDeg = isTrio ? 0 : 18; slots[1].headYaw = isTrio ? 0 : -14; slots[1].headTilt = -4; slots[1].headRoll = 0; slots[1].expression = 'heroic';
      if (isTrio) { slots[2].poseYawDeg = 18; slots[2].headYaw = -14; slots[2].headTilt = -3; slots[2].headRoll = 0; slots[2].expression = 'heroic'; }
    } else if (presetId === 'family') {
      state.squadSpacing = 0.36;
      slots[0].heightScale = 1.02; slots[0].poseYawDeg = 10; slots[0].headYaw = 8; slots[0].headTilt = 0; slots[0].headRoll = -3; slots[0].expression = 'smile';
      slots[1].heightScale = isTrio ? 0.94 : 0.95; slots[1].poseYawDeg = isTrio ? 0 : -10; slots[1].headYaw = isTrio ? 0 : -8; slots[1].headTilt = 0; slots[1].headRoll = 3; slots[1].expression = 'smile';
      if (isTrio) { slots[2].heightScale = 0.74; slots[2].poseYawDeg = -8; slots[2].headYaw = -6; slots[2].headTilt = 5; slots[2].headRoll = 4; slots[2].expression = 'smile'; }
    } else {
      state.squadSpacing = 0.37;
      for (let i = 0; i < state.squadCount; i++) {
        slots[i].poseYawDeg = 0; slots[i].headYaw = 0; slots[i].headTilt = 0; slots[i].headRoll = 0; slots[i].expression = 'neutral';
      }
    }
    const spEl = document.getElementById('sl-squad-spacing');
    const spVal = document.getElementById('val-squad-spacing');
    if (spEl) spEl.value = state.squadSpacing;
    if (spVal) spVal.textContent = `${Math.round((state.squadSpacing / 0.37) * 100)}%`;
    for (let i = 0; i < state.squadCount; i++) {
      if (slots[i].faceSession && slots[i].faceSession.hasPhoto()) {
        slots[i].faceSession.applySculptAndTexture(slots[i].headBundle, {
          reliefDepth: slots[i].reliefDepth, noseScale: slots[i].noseScale, featherEdge: slots[i].featherEdge,
          faceBrightness: slots[i].faceBrightness, expression: slots[i].expression,
          artStyle: slots[i].artStyle || 'ultra_real', equalizeLighting: !!slots[i].equalizeLighting,
          faceCurvature: slots[i].customFace.curvature,
          previewCanvas: i === state.activeSlot ? document.getElementById('face-preview-canvas') : null
        });
      }
    }
    updateSceneLayout();
    syncUIForActiveSlot();
    pushUndoSnapshot();
    const names = {
      romantic: state.lang === 'fr' ? '💍 Pose Romantique appliquée !' : '💍 Romantic Gaze pose applied!',
      squad: state.lang === 'fr' ? '🦸 Pose Escouade Héros appliquée !' : '🦸 Hero Squad pose applied!',
      family: state.lang === 'fr' ? '👨‍👩‍👧 Pose Famille harmonisée !' : '👨‍👩‍👧 Cozy Family pose applied!',
      neutral: state.lang === 'fr' ? '↺ Poses réinitialisées !' : '↺ Poses reset to neutral!'
    };
    showToast(names[presetId] || names.neutral);
  }

  function updateDynamicNeckForSlot(slot) {
    if (!slot || !slot.neckGroup) return;
    clearGroup(slot.neckGroup, true);

    const canDynamic = !!(
      !slot.isCustomModel &&
      !state.medallionMode &&
      !state.bobbleheadMode &&
      slot.spec &&
      slot.headSocketGroup &&
      slot.headSocketGroup.visible &&
      window.AvatarProV9 &&
      typeof window.AvatarProV9.buildDynamicAnatomicalNeck === 'function'
    );

    // Hide rigid static GLB zone_skin & plug cylinder whenever Dynamic Neck, Bobblehead, or Medallion is active!
    if (!slot.isCustomModel && slot.bodyGroup) {
      const showStaticSkin = !canDynamic && !state.bobbleheadMode && !state.medallionMode;
      slot.bodyGroup.traverse((obj) => {
        if (obj.isMesh && (obj.name || '').toLowerCase().includes('skin')) {
          obj.visible = showStaticSkin;
        }
      });
    }
    if (slot.headBundle && slot.headBundle.plug) {
      slot.headBundle.plug.visible = !slot.isCustomModel && !canDynamic && !state.medallionMode && !state.bobbleheadMode;
    }

    if (!canDynamic) {
      slot.neckGroup.visible = false;
      return;
    }

    const a = slot.neckAnchor || {
      x: (slot.spec.headPos && slot.spec.headPos[0]) || 0,
      yBot: ((slot.spec.headPos && slot.spec.headPos[1]) || 1.64) - 0.16,
      yTop: ((slot.spec.headPos && slot.spec.headPos[1]) || 1.64) - 0.04,
      z: ((slot.spec.headPos && slot.spec.headPos[2]) || 0) - 0.015,
      baseR: typeof slot.spec.neckRadius === 'number' ? slot.spec.neckRadius : 0.048
    };

    // Transform anatomical skull-base socket (0, -0.082, -0.022) through live head scale + rotation + position!
    const skullAttach = new THREE.Vector3(0, -0.082, -0.022)
      .multiply(slot.headSocketGroup.scale)
      .applyQuaternion(slot.headSocketGroup.quaternion)
      .add(slot.headSocketGroup.position);

    const neckMesh = window.AvatarProV9.buildDynamicAnatomicalNeck({
      baseX: a.x,
      baseY: a.yBot - 0.008,
      baseZ: a.z,
      topX: skullAttach.x,
      topY: skullAttach.y,
      topZ: skullAttach.z,
      baseRadius: a.baseR,
      thicknessMult: slot.neckThickness || 1.0
    }, slot.neckMat);

    if (slot.artStyle === 'lowpoly_crystal' && typeof window.AvatarProV9.applyCrystalLowPolyToGeometry === 'function') {
      window.AvatarProV9.applyCrystalLowPolyToGeometry(neckMesh.geometry, 0.022);
    }

    const finishSpec = MUSEUM_FINISHES.find((f) => f.id === state.museumFinish) || MUSEUM_FINISHES[0];
    const isMonoFinish = state.viewMode !== 'sculpt' && !!finishSpec.hex;
    neckMesh.userData.finishOverrideHex = isMonoFinish ? finishSpec.hex : null;
    neckMesh.userData.amsColor = isMonoFinish ? finishSpec.hex : (slot.artStyle === 'lithophane' ? '#f6f1e3' : slot.colors.skin);

    slot.neckGroup.add(neckMesh);
    slot.neckGroup.visible = true;
  }

  function updateHeadTransformForSlot(slot) {
    if (!slot || !slot.spec || !slot.headSocketGroup) return;
    if (state.medallionMode && lastMedallionMetrics) {
      const anchor = lastMedallionMetrics.headAnchors[slot.index] || lastMedallionMetrics.headAnchors[0];
      const ms = slot.headScaleMult * (state.medallionScale || 1.0);
      const relZ = (state.medallionRelief || 0.36) * ms;
      slot.headSocketGroup.rotation.order = 'XYZ';
      slot.headSocketGroup.position.set(anchor.x, anchor.y + (state.medallionY || 0), lastMedallionMetrics.frontZ - 0.004);
      slot.headSocketGroup.scale.set(anchor.scale * ms, anchor.scale * ms, relZ);
      slot.headSocketGroup.rotation.set(slot.headTilt * 0.01745, 0, 0);
      slot.baseHeadRotX = slot.headSocketGroup.rotation.x;
      slot.baseHeadRotZ = 0;
      applyMedallionHeadClamp(slot, lastMedallionMetrics);
      updateDynamicNeckForSlot(slot);
      return;
    }
    if (slot.isCustomModel) {
      const cf = slot.customFace;
      isSyncingFromGizmo = true;
      try {
        slot.headSocketGroup.rotation.order = 'YXZ';
        slot.headSocketGroup.position.set(cf.x, cf.y, cf.z);
        slot.headSocketGroup.scale.set(cf.scale * cf.scaleX, cf.scale * cf.scaleY, cf.scale);
        slot.headSocketGroup.rotation.set(
          ((cf.pitch || 0) * Math.PI) / 180,
          ((cf.yaw || 0) * Math.PI) / 180,
          ((cf.roll || 0) * Math.PI) / 180
        );
        slot.baseHeadRotX = slot.headSocketGroup.rotation.x;
        slot.baseHeadRotZ = slot.headSocketGroup.rotation.z;
      } finally {
        isSyncingFromGizmo = false;
      }
      updateDynamicNeckForSlot(slot);
      return;
    }
    const [hx, hy, hz] = slot.spec.headPos;
    const artMult = slot.artStyle === 'chibi_pop' ? 1.14 : (slot.artStyle === 'caricature' ? 1.08 : 1.0);
    const bobbleLift = (state.bobbleheadMode && !state.keychainMode) ? 0.082 : 0;
    const finalScale = (slot.spec.headScale || 1.0) * (slot.headScaleMult || 1.0) * artMult;
    const sx = slot.headScaleX || 1.0;
    const sy = slot.headScaleY || 1.0;
    const deg = Math.PI / 180;
    const baseRx = (slot.spec.headRotX || 0) + (slot.headTilt || 0) * deg;
    const baseRy = (slot.headYaw || 0) * deg;
    const baseRz = (slot.headRoll || 0) * deg;

    isSyncingFromGizmo = true;
    try {
      slot.headSocketGroup.rotation.order = 'YXZ';
      slot.headSocketGroup.position.set(
        hx + (slot.headOffsetX || 0),
        hy + (slot.headOffsetY || 0) + bobbleLift,
        hz + (slot.headOffsetZ || 0)
      );
      slot.headSocketGroup.scale.set(finalScale * sx, finalScale * sy, finalScale);
      slot.headSocketGroup.rotation.set(baseRx, baseRy, baseRz);
      slot.baseHeadRotX = baseRx;
      slot.baseHeadRotZ = baseRz;
    } finally {
      isSyncingFromGizmo = false;
    }
    updateDynamicNeckForSlot(slot);
    if (state.keychainMode && slot.index === 0) repositionKeychainBail();
    if (state.printXray) refreshPrintXRayOverlay();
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
    const pbrMode = state.pbrFinishMode || 'auto';
    const pbrRough = pbrMode === 'matte' ? 0.78 : (pbrMode === 'silk' ? 0.22 : (pbrMode === 'metallic' ? 0.28 : null));
    const pbrMetal = pbrMode === 'matte' ? 0.02 : (pbrMode === 'silk' ? 0.42 : (pbrMode === 'metallic' ? 0.68 : null));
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
      // Preserve natural photorealistic colors on v11 HD Companions & Imported .GLB/.STL Companions!
      if (obj.userData.isCustomCompanionMesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          const om = m.userData.origMap || null;
          m.map = (isSculpt || isMonoFinish) ? null : om;
          m.color.set(isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : (om ? '#ffffff' : (m.userData.origColor || '#cbd5e1'))));
          m.roughness = isMonoFinish ? finishSpec.roughness : (typeof m.userData.origRough === 'number' ? m.userData.origRough : 0.45);
          m.metalness = isMonoFinish ? finishSpec.metalness : (typeof m.userData.origMetal === 'number' ? m.userData.origMetal : 0.12);
          m.wireframe = isWire;
          m.needsUpdate = true;
        });
        obj.userData.finishOverrideHex = isMonoFinish ? finishSpec.hex : null;
        obj.userData.amsColor = isMonoFinish ? finishSpec.hex : (obj.userData.amsColor || '#cbd5e1');
        return;
      }
      if (obj.userData.isCompanionMesh && obj.material && obj.material.userData && obj.material.userData.isCompanionNaturalMat) {
        const natHex = obj.userData.naturalColor || '#cbd5e1';
        obj.material.color.set(isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : natHex));
        if (!isSculpt && !isMonoFinish) obj.material.color.convertSRGBToLinear();
        obj.material.roughness = isMonoFinish ? finishSpec.roughness : (obj.userData.naturalRoughness ?? 0.46);
        obj.material.metalness = isMonoFinish ? finishSpec.metalness : (obj.userData.naturalMetalness ?? 0.08);
        obj.material.wireframe = isWire;
        obj.userData.finishOverrideHex = isMonoFinish ? finishSpec.hex : null;
        obj.userData.amsColor = isMonoFinish ? finishSpec.hex : natHex;
        return;
      }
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

      let slotTexturedSkin = false;
      if (slot.headBundle) {
        const isStatueHead = slot.modelId === 'imperial_bust';
        const isLithoHead = slot.artStyle === 'lithophane';
        const isMatchModelMat = slot.isCustomModel && !state.medallionMode && slot.customFace.style === 'match';
        let headMap = null;
        if (!isSculpt && !isMonoFinish && !isStatueHead && !isMatchModelMat && !isLithoHead) {
          headMap = isAmsPreview ? (slot.headBundle.amsTexture || slot.headBundle.faceTexture) : slot.headBundle.faceTexture;
        }
        slotTexturedSkin = !!headMap;
        const effSkin = isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : (isLithoHead ? '#dec49c' : (isMatchModelMat ? slot.customModelSampleColor : slot.colors.skin)));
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
          if (!isSculpt && !isMonoFinish) slot.headBundle.headMat.color.convertSRGBToLinear();
        }
        slot.headBundle.headMat.roughness = isSculpt ? 0.46 : (isMonoFinish ? finishSpec.roughness : (isMatchModelMat ? slot.customModelSampleRough : (isLithoHead ? 0.76 : 0.56)));
        slot.headBundle.headMat.metalness = isSculpt ? 0.05 : (isMonoFinish ? finishSpec.metalness : (isMatchModelMat ? slot.customModelSampleMetal : 0.02));
        if ('clearcoat' in slot.headBundle.headMat) {
          slot.headBundle.headMat.clearcoat = (!isSculpt && !isMonoFinish && !isAmsPreview && !isLithoHead && slotTexturedSkin) ? 0.06 : 0.0;
          slot.headBundle.headMat.clearcoatRoughness = 0.52;
        }
        slot.headBundle.headMat.normalMap = (!isMonoFinish && !isAmsPreview && !isMatchModelMat && !isLithoHead)
          ? (slot.headBundle.faceNormalTexture || null)
          : null;
        slot.headBundle.headMat.roughnessMap = (slotTexturedSkin && !isSculpt && !isMonoFinish && !isAmsPreview && !isLithoHead)
          ? (slot.headBundle.faceRoughTexture || null)
          : null;
        // V10.0 Interactive 2700K Warm Candlelight Backlit Glow when Lithophane style is active!
        if (slot.headBundle.headMat.emissive) {
          slot.headBundle.headMat.emissive.setHex((isLithoHead && !isSculpt && !isMonoFinish) ? 0xc26d18 : 0x000000);
          slot.headBundle.headMat.emissiveIntensity = (isLithoHead && !isSculpt && !isMonoFinish) ? 0.16 : 0;
        }
        slot.headBundle.headMat.wireframe = isWire;
        slot.headBundle.headMat.needsUpdate = true;

        if (slot.headBundle.visorMat) {
          slot.headBundle.visorMat.color.set(isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : slot.colors.accent));
          slot.headBundle.visorMat.roughness = isMonoFinish ? finishSpec.roughness : 0.26;
          slot.headBundle.visorMat.metalness = isMonoFinish ? finishSpec.metalness : 0.72;
          slot.headBundle.visorMat.wireframe = isWire;
        }

        // Fix Three.js r128 sRGB -> Linear gamma mismatch so untextured ears & dynamic neck match the sRGB face texture 1:1!
        slot.headBundle.earMat.color.set(effSkin);
        if (slotTexturedSkin) slot.headBundle.earMat.color.convertSRGBToLinear();
        slot.headBundle.earMat.roughness = slot.headBundle.headMat.roughness;
        slot.headBundle.earMat.metalness = slot.headBundle.headMat.metalness;
        slot.headBundle.earMat.wireframe = isWire;

        if (slot.neckMat) {
          slot.neckMat.color.set(effSkin);
          if (slotTexturedSkin) slot.neckMat.color.convertSRGBToLinear();
          slot.neckMat.roughness = slot.headBundle.headMat.roughness;
          slot.neckMat.metalness = slot.headBundle.headMat.metalness;
          slot.neckMat.wireframe = isWire;
          slot.neckMat.needsUpdate = true;
        }
        if (slot.neckGroup) {
          slot.neckGroup.traverse((obj) => {
            if (!obj.isMesh) return;
            obj.castShadow = true; obj.receiveShadow = true;
            obj.userData.finishOverrideHex = isMonoFinish ? finishSpec.hex : null;
            obj.userData.amsColor = effSkin;
          });
        }

        slot.headBundle.group.traverse((obj) => {
          if (!obj.isMesh) return;
          obj.castShadow = true; obj.receiveShadow = true;
          obj.userData.finishOverrideHex = isMonoFinish ? finishSpec.hex : (isMatchModelMat && (obj.name || '').toLowerCase().includes('head') ? slot.customModelSampleColor : null);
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

        // CUSTOM IMPORTED 3D MODELS (.GLB / .STL / .OBJ): Preserve ALL original materials, textures & multi-material colors!
        if (obj.userData.isCustomModelMesh) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const primaryOrigHex = obj.userData.isUntexturedCustom
            ? (slot.colors.costume && slot.colors.costume !== '#ffffff' ? slot.colors.costume : (obj.userData.originalColor || '#cbd5e1'))
            : (obj.userData.originalMap ? '#ffffff' : (obj.userData.originalColor || '#cccccc'));
          const effCustomHex = isMonoFinish ? finishSpec.hex : primaryOrigHex;
          obj.userData.finishOverrideHex = isMonoFinish ? finishSpec.hex : null;
          obj.userData.amsColor = effCustomHex;

          mats.forEach((mat) => {
            if (!mat) return;
            const mOrigMap = mat.userData.originalMap || null;
            const mOrigHex = obj.userData.isUntexturedCustom
              ? (slot.colors.costume && slot.colors.costume !== '#ffffff' ? slot.colors.costume : (mat.userData.originalColor || '#cbd5e1'))
              : (mat.userData.originalColor || '#ffffff');
            let bakedTintInMap = false;
            if (mOrigMap) {
              if (isSculpt || isMonoFinish) {
                mat.map = null;
              } else if (isAmsPreview && !Array.isArray(obj.material)) {
                const tintKey = '#FFFFFF';
                if (!obj.userData.amsQuantized || obj.userData.amsQuantizedTint !== tintKey) {
                  if (obj.userData.amsQuantized && obj.userData.amsQuantized.texture) obj.userData.amsQuantized.texture.dispose();
                  obj.userData.amsQuantized = window.AvatarExporters.buildQuantizedAmsTexture(mOrigMap, obj.geometry, tintKey);
                  obj.userData.amsQuantizedTint = tintKey;
                }
                if (obj.userData.amsQuantized && obj.userData.amsQuantized.texture) {
                  mat.map = obj.userData.amsQuantized.texture;
                  bakedTintInMap = true;
                } else {
                  mat.map = mOrigMap;
                }
                if (slot.index === state.activeSlot && obj.userData.amsQuantized && obj.userData.amsQuantized.hexColors) {
                  obj.userData.amsQuantized.hexColors.forEach((hc) => { if (!activeAmsHexes.includes(hc)) activeAmsHexes.push(hc); });
                }
              } else {
                mat.map = mOrigMap;
              }
            }
            mat.color.set(isSculpt ? sculptColor : (isMonoFinish ? finishSpec.hex : (bakedTintInMap ? '#ffffff' : mOrigHex)));
            mat.roughness = isMonoFinish ? finishSpec.roughness : (typeof mat.userData.originalRoughness === 'number' ? mat.userData.originalRoughness : 0.48);
            mat.metalness = isMonoFinish ? finishSpec.metalness : (typeof mat.userData.originalMetalness === 'number' ? mat.userData.originalMetalness : 0.10);
            mat.wireframe = isWire;
            mat.needsUpdate = true;
          });
          if (isAmsPreview && !obj.userData.originalMap && slot.index === state.activeSlot) {
            const hc = (effCustomHex || '#CCCCCC').toUpperCase();
            if (!activeAmsHexes.includes(hc)) activeAmsHexes.push(hc);
          }
          return;
        }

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
          if (!obj.userData.originalMap && n.includes('skin') && !isSculpt && !isMonoFinish && slotTexturedSkin) {
            obj.material.color.convertSRGBToLinear();
          }
          if (isMonoFinish && !isBaseOrPlaque) {
            obj.material.roughness = finishSpec.roughness;
            obj.material.metalness = finishSpec.metalness;
          } else if (!isBaseOrPlaque && !isSculpt && !n.includes('skin') && pbrRough !== null) {
            obj.material.roughness = pbrRough;
            obj.material.metalness = pbrMetal;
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
    updateLithophaneBacklight();
    scheduleAmsBreakdownUpdate();
  }

  function scheduleAmsLabUpdate(immediate = false) {
    clearTimeout(amsLabTimer);
    amsLabTimer = setTimeout(refreshAmsLabTelemetry, immediate ? 20 : 220);
  }

  function refreshAmsLabTelemetry() {
    if (!avatarRoot || !window.AvatarAmsLab) return null;
    try {
      const layerH = state.layerHeightMm || 0.16;
      const analysis = window.AvatarAmsLab.analyzeAvatarPrintLayers(avatarRoot, state.heightMm || 150, {
        amsMaxSpools: state.amsMaxSpools || 16,
        layFlatMedallion: !!state.medallionMode,
        layerHeightMm: layerH
      });
      if (!analysis) return null;
      lastAmsAnalysis = analysis;

      const hrs = Math.floor(analysis.estMinutes / 60), mins = analysis.estMinutes % 60;
      const tEl = document.getElementById('hud-print-time');
      if (tEl) tEl.textContent = hrs > 0 ? `~${hrs}h ${String(mins).padStart(2, '0')}m` : `~${mins} min`;

      const costInfo = window.AvatarAmsLab.computeEtsyCostBreakdown(analysis);
      const cEl = document.getElementById('hud-print-cost');
      if (cEl && costInfo) cEl.textContent = `~${costInfo.filCost.toFixed(2)} €`;

      const swEl = document.getElementById('lbl-ams-swaps');
      if (swEl) swEl.textContent = `🔄 ${analysis.totalSwaps} swaps · ${analysis.totalPurgeGrams}g Purge`;

      const prEl = document.getElementById('lbl-etsy-profit');
      if (prEl && costInfo) prEl.textContent = `🏷️ $${costInfo.retail.toFixed(0)} · +$${costInfo.profit.toFixed(0)}`;

      const zpEl = document.getElementById('lbl-zero-poop-save');
      if (zpEl) {
        const savedG = Math.max(0, Math.round(analysis.totalPurgeGrams * 0.92));
        zpEl.textContent = state.lang === 'fr'
          ? `♻️ Kit Zéro-Déchet économise ~${savedG}g de purge !`
          : `♻️ Zero-Waste Snap-Fit saves ~${savedG}g poop!`;
      }

      const specCanvas = document.getElementById('zslice-spectrum');
      if (specCanvas) window.AvatarAmsLab.renderZSwapSpectrum(specCanvas, analysis, state.zSliceRatio ?? 1.0);
      const zLbl = document.getElementById('zslice-label');
      if (zLbl && (state.zSliceRatio ?? 1.0) >= 0.999) zLbl.textContent = `${Math.round(state.heightMm || 150)}mm`;
      return analysis;
    } catch (_) { return null; }
  }

  function scheduleAmsBreakdownUpdate(immediate = false) {
    clearTimeout(amsBreakdownTimer);
    amsBreakdownTimer = setTimeout(renderAmsSpoolBreakdown, immediate ? 20 : 320);
    scheduleAmsLabUpdate(immediate);
  }

  function renderAmsSpoolBreakdown() {
    const wrap = document.getElementById('ams-spool-breakdown');
    if (!wrap || !avatarRoot || !window.AvatarExporters || typeof window.AvatarExporters.analyzeAmsBreakdown !== 'function') return;
    try {
      const info = window.AvatarExporters.analyzeAmsBreakdown(avatarRoot, state.heightMm || 150, state.amsMaxSpools || 16, state.medallionMode);
      lastAmsBreakdown = info;
      if (!info || !info.slotStats || !info.slotStats.length) {
        wrap.innerHTML = '';
        return;
      }
      const grams = Math.max(8, lastEstGrams || 50);
      wrap.innerHTML = info.slotStats.map((s) => {
        const g = Math.max(1, Math.round((grams * s.pct) / 100));
        return `<span class="ams-spool-chip" title="#${s.slot} ${s.name} (${s.color}) — ${s.pct}% (~${g}g)"><span class="ams-spool-dot" style="background:${s.color}"></span>#${s.slot} · ${s.pct}% (~${g}g)</span>`;
      }).join('');
    } catch (_) {}
  }

  // ==========================================================================
  // HUD LIVE STATS + SMART BAMBU PRINT ASSISTANT
  // ==========================================================================
  function updateHudStats() {
    if (!avatarRoot) return;
    let box = null;
    let tris = 0;
    withZeroedAvatarYaw(() => {
      box = new THREE.Box3();
      avatarRoot.traverse((o) => {
        if (o.isMesh && o.visible && !o.userData.ignoreExport && !o.userData.isHelper && o.geometry) {
          let p = o.parent, vis = true;
          while (p) { if (!p.visible || p.userData.ignoreExport || p.userData.isHelper) { vis = false; break; } p = p.parent; }
          if (!vis) return;
          box.expandByObject(o);
          tris += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3;
        }
      });
    });
    if (!box || box.isEmpty()) return;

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

    const densityFactor = state.medallionMode ? 0.42 : (state.keychainMode ? 0.30 : (state.blisterCard ? 0.20 : 0.22));
    const approxVolCm3 = (wMm * dMm * hMm * densityFactor) / 1000;
    const estGrams = Math.max(state.medallionMode ? 7 : (state.keychainMode ? 9 : 14), Math.round(approxVolCm3 * 0.36));
    lastEstGrams = estGrams;

    state.lastDimsMm = { w: wMm, d: dMm, h: hMm };
    document.getElementById('hud-dims').textContent = `${wMm} × ${dMm} × ${hMm} mm`;
    document.getElementById('hud-weight').textContent = `~${estGrams} g PLA`;
    document.getElementById('hud-tris').textContent = Math.round(tris).toLocaleString();
    syncDimensionStudioUI();

    const finishSpec = MUSEUM_FINISHES.find((f) => f.id === state.museumFinish);
    const amsOverhead = (finishSpec && finishSpec.hex) || state.medallionMode || state.amsMaxSpools === 1 ? 1.0 : 1.28;
    const totalMins = Math.max(18, Math.round((estGrams * 2.9 + hMm * 0.22) * amsOverhead));
    const hrs = Math.floor(totalMins / 60), mins = totalMins % 60;
    document.getElementById('hud-print-time').textContent = hrs > 0 ? `~${hrs}h ${String(mins).padStart(2, '0')}m` : `~${mins} min`;
    document.getElementById('hud-print-cost').textContent = `~${(estGrams * 0.022).toFixed(2)} €`;
    scheduleAmsLabUpdate(false);

    const dict = window.AVATAR_I18N[state.lang] || window.AVATAR_I18N.en;
    document.getElementById('print-slicer-tip').textContent = state.medallionMode
      ? dict.tipMedallion
      : (state.bobbleheadMode ? dict.tipBobblehead
        : (state.keychainMode ? dict.tipKeychain
          : (state.cakeTopper ? dict.tipCakeTopper
            : (state.squadCount >= 2 ? dict.tipSquad : dict.tipFull))));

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
      faceBrightness: slot.faceBrightness, faceDetail: slot.faceDetail ?? 1.0, expression: slot.expression,
      artStyle: slot.artStyle || 'ultra_real', equalizeLighting: !!slot.equalizeLighting,
      faceCurvature: slot.customFace.curvature, previewCanvas
    });

    if (res.oval) slot.ovalRotDeg = Math.round((res.oval.rot * 180) / Math.PI);
    slot.basePhotoSkinHex = res.colors.skin;
    slot.skinTintActive = false;
    if (slot.modelId !== 'imperial_bust') slot.colors.skin = res.colors.skin;
    if (autoHairHint && slot.spec && !slot.isCustomModel) {
      slot.hairStyle = autoHairHint;
      await rebuildHairAndAccessoriesForSlot(slot);
    }
    if (state.medallionMode && lastMedallionMetrics) applyMedallionHeadClamp(slot, lastMedallionMetrics);

    const dict = window.AVATAR_I18N[state.lang] || window.AVATAR_I18N.en;
    slot.statusSuccess = true;
    slot.statusText = res.detected ? dict.statusDetected.replace('{pts}', res.landmarksCount) : dict.statusFallback;

    applyColorsAndViewMode();
    if (slot.index === state.activeSlot) {
      syncUIForActiveSlot();
      syncGhostMirrorUI();
    }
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
        faceBrightness: slot.faceBrightness, faceDetail: slot.faceDetail ?? 1.0, expression: slot.expression,
        artStyle: slot.artStyle || 'ultra_real', equalizeLighting: !!slot.equalizeLighting,
        faceCurvature: slot.customFace.curvature,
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
      syncGhostMirrorUI();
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
      showToast(state.lang === 'fr'
        ? 'Caméra indisponible — autorisez l’accès caméra dans votre navigateur ou importez une photo !'
        : 'Camera unavailable — allow camera permission in your browser or upload a photo!');
    }
  }

  function closeWebcamModal() {
    if (window.AvatarSculptPaint && typeof window.AvatarSculptPaint.stopWebcamLiveMirror === 'function') {
      window.AvatarSculptPaint.stopWebcamLiveMirror();
    }
    const mirrorBtn = document.getElementById('btn-webcam-mirror');
    if (mirrorBtn) mirrorBtn.classList.remove('active');
    const stEl = document.getElementById('webcam-mirror-status');
    if (stEl) stEl.textContent = '';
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
    if (count >= 2 && state.keychainMode) {
      state.keychainMode = false;
      state.heightMm = state.savedBodyHeightMm || 150;
      const kc = document.getElementById('chk-keychain');
      if (kc) kc.checked = false;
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
    pushUndoSnapshot();
    showToast(state.lang === 'fr' ? '⇄ Positions inversées !' : '⇄ Swapped Left & Right!');
  }

  function updateSquadBarsUI() {
    if (!slots || !slots.length) return;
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
      if (!s) continue;
      const em = state.medallionMode ? '🪙' : (MODEL_EMOJIS[s.modelId] || '👤');
      const shortName = state.medallionMode
        ? (state.lang === 'fr' ? `Portrait ${i + 1}` : `Face ${i + 1}`)
        : ((s.spec && s.spec.name && (s.spec.name[state.lang] || s.spec.name.en)) || `Avatar ${i + 1}`).split('(')[0].trim().slice(0, 14);
      bL.textContent = `${em} #${i + 1} ${posNames[i]}`;
      bV.textContent = `${em} ${i + 1}: ${shortName}`;
    }
  }

  function syncCustomFaceSlidersUI() {
    const slot = getActiveSlot();
    if (!slot) return;
    const cf = slot.customFace;
    const setSl = (id, valId, v, txt) => {
      const el = document.getElementById(id);
      const vEl = document.getElementById(valId);
      if (el) el.value = v;
      if (vEl) vEl.textContent = txt;
    };
    setSl('sl-cf-x', 'val-cf-x', cf.x, `${cf.x >= 0 ? '+' : ''}${Math.round(cf.x * 100)}`);
    setSl('sl-cf-y', 'val-cf-y', cf.y, `${Math.round(cf.y * 100)}`);
    setSl('sl-cf-z', 'val-cf-z', cf.z, `${cf.z >= 0 ? '+' : ''}${Math.round(cf.z * 100)}`);
    setSl('sl-cf-scale', 'val-cf-scale', cf.scale, `${Math.round(cf.scale * 100)}%`);
    setSl('sl-cf-sx', 'val-cf-sx', cf.scaleX, `${Math.round(cf.scaleX * 100)}%`);
    setSl('sl-cf-sy', 'val-cf-sy', cf.scaleY, `${Math.round(cf.scaleY * 100)}%`);
    setSl('sl-cf-yaw', 'val-cf-yaw', cf.yaw, `${cf.yaw}°`);
    setSl('sl-cf-pitch', 'val-cf-pitch', cf.pitch, `${cf.pitch}°`);
    setSl('sl-cf-roll', 'val-cf-roll', cf.roll, `${cf.roll}°`);
    setSl('sl-cf-curv', 'val-cf-curv', cf.curvature, `${Math.round(cf.curvature * 100)}%`);
    setSl('sl-cf-recess', 'val-cf-recess', cf.recess, `${Math.round(cf.recess * 100)}%`);
  }

  function syncHeadFitterSlidersUI() {
    const slot = getActiveSlot();
    if (!slot) return;
    const setSl = (id, valId, v, txt) => {
      const el = document.getElementById(id);
      const vEl = document.getElementById(valId);
      if (el) el.value = v;
      if (vEl) vEl.textContent = txt;
    };
    setSl('sl-head-scale', 'val-head-scale', slot.headScaleMult || 1.0, `${Math.round((slot.headScaleMult || 1.0) * 100)}%`);
    setSl('sl-head-tilt', 'val-head-tilt', slot.headTilt || 0, `${slot.headTilt || 0}°`);
    setSl('sl-head-y', 'val-head-y', slot.headOffsetY || 0, `${(slot.headOffsetY || 0) >= 0 ? '+' : ''}${Math.round((slot.headOffsetY || 0) * 1000)}`);
    setSl('sl-head-x', 'val-head-x', slot.headOffsetX || 0, `${(slot.headOffsetX || 0) >= 0 ? '+' : ''}${Math.round((slot.headOffsetX || 0) * 1000)}`);
    setSl('sl-head-z', 'val-head-z', slot.headOffsetZ || 0, `${(slot.headOffsetZ || 0) >= 0 ? '+' : ''}${Math.round((slot.headOffsetZ || 0) * 1000)}`);
    setSl('sl-head-sx', 'val-head-sx', slot.headScaleX || 1.0, `${Math.round((slot.headScaleX || 1.0) * 100)}%`);
    setSl('sl-head-sy', 'val-head-sy', slot.headScaleY || 1.0, `${Math.round((slot.headScaleY || 1.0) * 100)}%`);
    setSl('sl-neck-thick', 'val-neck-thick', slot.neckThickness || 1.0, `${Math.round((slot.neckThickness || 1.0) * 100)}%`);
    setSl('sl-head-yaw', 'val-head-yaw', slot.headYaw || 0, `${slot.headYaw || 0}°`);
    setSl('sl-head-roll', 'val-head-roll', slot.headRoll || 0, `${slot.headRoll || 0}°`);

    document.querySelectorAll('.head-preset-row [data-head-preset]').forEach((b) => {
      b.classList.toggle('active', b.dataset.headPreset === (slot.headPreset || 'auto'));
    });
    document.querySelectorAll('.head-gizmo-row [data-head-gizmo]').forEach((b) => {
      b.classList.toggle('active', b.dataset.headGizmo === headGizmoMode);
    });
  }

  function applyHeadProportionPreset(presetId) {
    const slot = getActiveSlot();
    if (!slot || slot.isCustomModel || state.medallionMode) return;
    const presets = {
      museum: { headScaleMult: 0.88, headScaleX: 1.0, headScaleY: 1.0, headOffsetX: 0, headOffsetY: -0.018, headOffsetZ: 0.004, headTilt: 0, headYaw: 0, headRoll: 0, neckThickness: 0.92 },
      heroic: { headScaleMult: 0.96, headScaleX: 1.0, headScaleY: 1.0, headOffsetX: 0, headOffsetY: -0.004, headOffsetZ: 0, headTilt: -2, headYaw: 0, headRoll: 0, neckThickness: 1.06 },
      chibi:  { headScaleMult: 1.34, headScaleX: 1.04, headScaleY: 0.98, headOffsetX: 0, headOffsetY: -0.042, headOffsetZ: 0.008, headTilt: 0, headYaw: 0, headRoll: 0, neckThickness: 1.08 },
      auto:   { headScaleMult: 1.0, headScaleX: 1.0, headScaleY: 1.0, headOffsetX: 0, headOffsetY: 0, headOffsetZ: 0, headTilt: 0, headYaw: 0, headRoll: 0, neckThickness: 1.0 }
    };
    const p = presets[presetId] || presets.auto;
    Object.assign(slot, p);
    slot.headPreset = presets[presetId] ? presetId : 'auto';
    updateHeadTransformForSlot(slot);
    syncHeadFitterSlidersUI();
    updateHudStats();
    scheduleUndoPush();
  }

  function syncCustomModelPanelUI() {
    const slot = getActiveSlot();
    const panel = document.getElementById('custom-model-panel');
    const faceCtrls = document.getElementById('custom-face-controls');
    const stdScale = document.getElementById('std-head-scale-group');
    const stdTilt = document.getElementById('std-head-tilt-group');
    const headFitter = document.getElementById('head-fitter-card');
    if (!panel || !slot) return;

    const showCustom = !!(slot.isCustomModel && !state.medallionMode);
    const showStdFitter = !slot.isCustomModel && !state.medallionMode;
    panel.style.display = showCustom ? 'flex' : 'none';
    if (stdScale) stdScale.style.display = showCustom ? 'none' : 'flex';
    if (stdTilt) stdTilt.style.display = showCustom ? 'none' : 'flex';
    if (headFitter) headFitter.style.display = showStdFitter ? 'flex' : 'none';
    if (!showCustom) {
      setPickFaceMode(false);
      syncHeadFitterSlidersUI();
      syncCustomGizmo();
      return;
    }

    const titleEl = document.getElementById('custom-model-title');
    const extEl = document.getElementById('custom-model-ext');
    const dict = window.AVATAR_I18N[state.lang] || window.AVATAR_I18N.en;
    if (titleEl) titleEl.textContent = slot.customModelName || dict.lblCustomModelTitle;
    if (extEl) extEl.textContent = slot.customModelExt || '3D';

    const chkPed = document.getElementById('chk-custom-pedestal');
    if (chkPed) chkPed.checked = !!state.customModelPedestal;

    const chkFace = document.getElementById('chk-custom-face');
    if (chkFace) chkFace.checked = !!slot.customFace.enabled;
    if (faceCtrls) faceCtrls.style.display = slot.customFace.enabled ? 'flex' : 'none';

    const chkVisor = document.getElementById('chk-cf-visor');
    if (chkVisor) chkVisor.checked = !!slot.customFace.visorFrame;

    document.querySelectorAll('[data-cf-style]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cfStyle === (slot.customFace.style || 'photo'));
    });

    syncCustomFaceSlidersUI();
    syncCustomGizmo();
  }

  // ==========================================================================
  // SYNC UI FOR ACTIVE AVATAR SLOT
  // ==========================================================================
  function syncUIForActiveSlot() {
    const slot = getActiveSlot();
    if (!slot) return;
    updateSquadBarsUI();
    syncCustomModelPanelUI();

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
    if (document.getElementById('sl-face-detail')) {
      setSl('sl-face-detail', 'val-face-detail', slot.faceDetail ?? 1.0, `${Math.round((slot.faceDetail ?? 1.0) * 100)}%`);
    }
    syncHeadFitterSlidersUI();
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
    const chkEq = document.getElementById('chk-photo-equalize');
    if (chkEq) chkEq.checked = !!slot.equalizeLighting;

    syncColorInputs();
    renderExpressionChips();
    renderArtStyleChips();
    syncGhostMirrorUI();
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
      camera.position.set(state.medallionDeskStand ? 0.14 : 0.08, 0.26, medWide ? 1.32 : 1.04);
      controls.target.set(state.medallionDeskStand ? 0.06 : 0, 0.22, 0);
    } else if (state.keychainMode) {
      camera.position.set(0.24, 1.10, 2.95);
      controls.target.set(0, 0.86, 0);
    } else if (state.squadCount === 3) {
      camera.position.set(0.22, 1.56, wideExtra ? 5.95 : 5.35);
      controls.target.set(0, 0.88, 0);
    } else if (state.squadCount === 2) {
      camera.position.set(0.24, 1.46, state.blisterCard || state.haloArch !== 'none' || wideExtra ? 4.85 : 4.25);
      controls.target.set(0, 0.85, 0);
    } else if (state.blisterCard || state.haloArch !== 'none' || wideExtra) {
      camera.position.set(0.28, 1.46, wideExtra ? 4.15 : 3.92);
      controls.target.set(0, 0.90, -0.02);
    } else {
      camera.position.set(0.32, 1.38, 3.40);
      controls.target.set(0, 0.86, 0);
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
    applyStudioLightAzimuth(state.lightAzimuthDeg ?? 35);
  }

  function applyStudioLightAzimuth(deg = 35) {
    state.lightAzimuthDeg = deg;
    if (keyLight) {
      const rad = (deg * Math.PI) / 180;
      const r = 4.4;
      keyLight.position.set(Math.sin(rad) * r, 4.2, Math.cos(rad) * r);
    }
    if (fillLight) {
      const fRad = ((deg + 145) * Math.PI) / 180;
      fillLight.position.set(Math.sin(fRad) * 3.4, 2.2, Math.cos(fRad) * 3.4);
    }
  }

  async function applyOccasionPreset(preset) {
    state.activeOccasion = preset.id;
    state.medallionMode = false;
    state.keychainMode = false;
    state.bobbleheadMode = false;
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
    const chkKc = document.getElementById('chk-keychain'); if (chkKc) chkKc.checked = false;
    const chkBb = document.getElementById('chk-bobblehead'); if (chkBb) chkBb.checked = false;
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
        const demoType = FEMININE_MODELS.has(mId) ? 'female' : (mId === 'designer_chibi' ? 'stylized' : 'male');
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
    state.keychainMode = false;
    state.bobbleheadMode = false;
    state.cakeTopper = false;
    state.heightMm = state.savedBodyHeightMm || 150;
    document.getElementById('chk-medallion').checked = false;
    document.getElementById('chk-cake-topper').checked = false;
    const chkKcR = document.getElementById('chk-keychain'); if (chkKcR) chkKcR.checked = false;
    const chkBbR = document.getElementById('chk-bobblehead'); if (chkBbR) chkBbR.checked = false;
    syncHeightSliderUI();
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
      showToast(state.lang === 'fr' ? 'Micro bloqué — autorisez le micro dans votre navigateur ou utilisez Onde Démo !' : 'Mic blocked — allow microphone access in your browser or click Demo Wave!');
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
      'sidekickProp', 'sidekickSide', 'sidekickColorMode', 'sidekickScale', 'sidekickRotDeg', 'sidekickDist', 'sidekickSecondProp', 'propNumber', 'cakeTopper',
      'medallionMode', 'medallionShape', 'medallionCouple', 'medallionScale',
      'medallionY', 'medallionRelief', 'medallionThickMm', 'medallionRing',
      'medallionRingSize', 'medallionShowPlaque', 'medallionDeskStand',
      'medallionMagnet', 'medallionBackText', 'blisterCard', 'studioTheme',
      'museumFinish', 'heightMm', 'savedBodyHeightMm', 'scaleXMult', 'scaleZMult', 'dimLockRatio', 'scaleObject', 'showRuler', 'plaqueText', 'plaqueIcon',
      'backPlaqueText', 'blisterSub', 'voiceBars', 'customModelPedestal',
      'amsMaxSpools', 'bobbleheadMode', 'keychainMode', 'nfcPocket', 'qrCodeText'
    ];
    const gObj = {};
    for (const k of gKeys) gObj[k] = state[k] && Array.isArray(state[k]) ? [...state[k]] : state[k];
    const sArr = slots.map((s) => ({
      modelId: s.modelId, initialized: s.initialized,
      isCustomModel: !!s.isCustomModel,
      customModelOrient: { ...s.customModelOrient },
      customFace: {
        enabled: !!s.customFace.enabled,
        x: s.customFace.x, y: s.customFace.y, z: s.customFace.z,
        scale: s.customFace.scale, scaleX: s.customFace.scaleX, scaleY: s.customFace.scaleY,
        yaw: s.customFace.yaw, pitch: s.customFace.pitch, roll: s.customFace.roll,
        curvature: s.customFace.curvature, recess: s.customFace.recess,
        style: s.customFace.style, visorFrame: !!s.customFace.visorFrame
      },
      heightScale: s.heightScale, poseYawDeg: s.poseYawDeg,
      reliefDepth: s.reliefDepth, noseScale: s.noseScale, faceDetail: s.faceDetail ?? 1.0, expression: s.expression,
      artStyle: s.artStyle || 'ultra_real', equalizeLighting: !!s.equalizeLighting,
      headScaleMult: s.headScaleMult, headTilt: s.headTilt,
      headOffsetX: s.headOffsetX || 0, headOffsetY: s.headOffsetY || 0, headOffsetZ: s.headOffsetZ || 0,
      headScaleX: s.headScaleX || 1.0, headScaleY: s.headScaleY || 1.0,
      headYaw: s.headYaw || 0, headRoll: s.headRoll || 0,
      neckThickness: s.neckThickness || 1.0, headPreset: s.headPreset || 'auto',
      featherEdge: s.featherEdge,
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
      if (!s) continue;
        const d = snap.slots[i];
        const needModel = d.initialized && d.modelId && d.modelId !== 'custom_glb' && (s.modelId !== d.modelId || !s.initialized);
        if (needModel) await loadModelIntoSlot(s, d.modelId);
        if (s.isCustomModel && d.customModelOrient) {
          const orientChanged = s.customModelOrient.yawDeg !== d.customModelOrient.yawDeg ||
            s.customModelOrient.standUp !== d.customModelOrient.standUp;
          s.customModelOrient = { ...d.customModelOrient };
          if (orientChanged) applyCustomModelOrientationAndNormalize(s);
        }
        if (s.isCustomModel && d.customFace) {
          Object.assign(s.customFace, d.customFace);
          s.faceSession.updateFacePatchGeometry(s.headBundle, s.customFace.curvature);
        }
        s.heightScale = d.heightScale ?? 1.0;
        s.poseYawDeg = d.poseYawDeg ?? 0;
        s.reliefDepth = d.reliefDepth ?? 1.0;
        s.noseScale = d.noseScale ?? 0.95;
        s.faceDetail = d.faceDetail ?? 1.0;
        s.expression = d.expression || 'neutral';
        s.artStyle = d.artStyle || 'ultra_real';
        s.equalizeLighting = !!d.equalizeLighting;
        s.headScaleMult = d.headScaleMult ?? 1.0;
        s.headTilt = d.headTilt ?? 0;
        s.headOffsetX = d.headOffsetX ?? 0;
        s.headOffsetY = d.headOffsetY ?? 0;
        s.headOffsetZ = d.headOffsetZ ?? 0;
        s.headScaleX = d.headScaleX ?? 1.0;
        s.headScaleY = d.headScaleY ?? 1.0;
        s.headYaw = d.headYaw ?? 0;
        s.headRoll = d.headRoll ?? 0;
        s.neckThickness = d.neckThickness ?? 1.0;
        s.headPreset = d.headPreset || 'auto';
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
                artStyle: s.artStyle || 'ultra_real', equalizeLighting: !!s.equalizeLighting,
                previewCanvas: i === state.activeSlot ? document.getElementById('face-preview-canvas') : null
              });
            }
          }
        }
        await rebuildHairAndAccessoriesForSlot(s);
        applyArtStyleToSlotMeshes(s);
        rebuildChestBadgeForSlot(s);
      }

      // Sync all checkboxes, text inputs & Medallion Pro + v9.0 controls!
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
      setChk('chk-medallion', state.medallionMode);
      setChk('chk-medallion-ring', state.medallionRing);
      setChk('chk-med-plaque', state.medallionShowPlaque);
      setChk('chk-med-stand', state.medallionDeskStand);
      setChk('chk-cake-topper', state.cakeTopper);
      setChk('chk-blister', state.blisterCard);
      setChk('chk-bobblehead', state.bobbleheadMode);
      setChk('chk-keychain', state.keychainMode);
      setChk('chk-nfc-pocket', state.nfcPocket);
      const bsw = document.getElementById('blister-sub-wrap');
      if (bsw) bsw.style.display = state.blisterCard ? 'flex' : 'none';
      setVal('inp-plaque-text', state.plaqueText || '');
      setVal('inp-back-text', state.backPlaqueText || '');
      setVal('inp-blister-sub', state.blisterSub || '');
      setVal('inp-prop-number', state.propNumber || '#1');
      setVal('inp-med-back-text', state.medallionBackText || '');
      setVal('inp-qr-text', state.qrCodeText || '');
      document.querySelectorAll('#ams-budget-chips [data-ams-cap]').forEach((b) => {
        b.classList.toggle('active', parseInt(b.dataset.amsCap, 10) === (state.amsMaxSpools || 16));
      });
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
      syncDimensionStudioUI();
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
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const k = el.getAttribute('data-i18n-title');
      if (dict[k]) el.title = dict[k];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const k = el.getAttribute('data-i18n-placeholder');
      if (dict[k]) el.placeholder = dict[k];
    });
    // Dynamically update model library count (auto-adapts when new models are added to models.json!)
    const libCount = state.manifest.length || 12;
    const libTitle = document.getElementById('lbl-library-title');
    if (libTitle) {
      libTitle.textContent = state.lang === 'fr'
        ? `2. Bibliothèque ${libCount} Modèles Ultra-Réalistes`
        : `2. Library of ${libCount} Ultra-Real Models`;
    }
    const catAllBtn = document.getElementById('cat-tab-all');
    if (catAllBtn) {
      catAllBtn.textContent = state.lang === 'fr' ? `Tous (${libCount})` : `All (${libCount})`;
    }
    document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('active', b.dataset.lang === state.lang));
    updateSquadBarsUI();
    syncCustomModelPanelUI();
    renderOccasionPresets();
    renderSidekickChips();
    renderMedallionShapeChips();
    renderMagnetChips();
    renderExpressionChips();
    renderArtStyleChips();
    renderMuseumFinishes();
    renderPedestalChips();
    renderHaloChips();
    renderPlaqueIcons();
    renderModelGrid();
    renderHairChips();
    updateHudStats();
    refreshPrintXRayOverlay();
    refreshScaleComparator();
    syncDimensionStudioUI();
  }

  function renderArtStyleChips() {
    const wrap = document.getElementById('art-style-chips');
    if (!wrap || !window.AvatarFaceEngine || !window.AvatarFaceEngine.ART_STYLES) return;
    const slot = getActiveSlot();
    wrap.innerHTML = '';
    for (const st of window.AvatarFaceEngine.ART_STYLES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (slot && (slot.artStyle || 'ultra_real') === st.id ? ' active' : '');
      b.textContent = st.label[state.lang] || st.label.en;
      b.onclick = () => {
        const cur = getActiveSlot();
        if (!cur) return;
        cur.artStyle = st.id;
        applyArtStyleToSlotMeshes(cur);
        updateHeadTransformForSlot(cur);
        resculptActiveSlotLive();
        applyColorsAndViewMode();
        renderArtStyleChips();
        updateHudStats();
        scheduleUndoPush();
        showToast(st.label[state.lang] || st.label.en);
      };
      wrap.appendChild(b);
    }
  }

  function syncGhostMirrorUI() {
    const overlay = document.getElementById('ghost-face-overlay');
    const img = document.getElementById('ghost-face-img');
    const opWrap = document.getElementById('ghost-opacity-wrap');
    const btn = document.getElementById('btn-ghost-mirror');
    const slot = getActiveSlot();
    const url = slot && slot.faceSession && typeof slot.faceSession.getAlignedFaceDataUrl === 'function'
      ? slot.faceSession.getAlignedFaceDataUrl()
      : null;
    const active = !!(state.ghostMirror && url);
    if (overlay) overlay.style.display = active ? 'flex' : 'none';
    if (img && url) {
      if (img.src !== url) img.src = url;
      img.style.opacity = String(state.ghostOpacity);
    }
    if (opWrap) opWrap.style.display = state.ghostMirror ? 'flex' : 'none';
    if (btn) btn.classList.toggle('active', !!state.ghostMirror);
  }

  function setMobilePane(pane) {
    const valid = ['left', 'viewport', 'right'].includes(pane) ? pane : 'viewport';
    document.body.classList.remove('mob-pane-left', 'mob-pane-viewport', 'mob-pane-right');
    document.body.classList.add(`mob-pane-${valid}`);
    document.querySelectorAll('#mobile-nav-bar [data-mob-pane]').forEach((b) => {
      b.classList.toggle('active', b.dataset.mobPane === valid);
    });
    if (valid === 'viewport') {
      requestAnimationFrame(resizeViewport);
    }
  }

  function captureClean3MFThumbnailBytes() {
    if (!renderer || !scene || !camera) return null;
    const wasRing = selectionRingMesh ? selectionRingMesh.visible : false;
    const wasGizmo = transformControls ? transformControls.visible : false;
    const wasPlate = buildPlateGroup ? buildPlateGroup.visible : false;
    const wasXray = xrayOverlayGroup ? xrayOverlayGroup.visible : false;
    const wasScaleRef = scaleRefGroup ? scaleRefGroup.visible : false;
    try {
      if (selectionRingMesh) selectionRingMesh.visible = false;
      if (transformControls) transformControls.visible = false;
      if (buildPlateGroup) buildPlateGroup.visible = false;
      if (xrayOverlayGroup) xrayOverlayGroup.visible = false;
      if (scaleRefGroup) scaleRefGroup.visible = false;
      renderer.render(scene, camera);
      const glCanvas = renderer.domElement;
      const out = document.createElement('canvas');
      out.width = 512; out.height = 512;
      const ctx = out.getContext('2d');
      const grad = ctx.createRadialGradient(256, 210, 0, 256, 256, 360);
      grad.addColorStop(0, '#17233d');
      grad.addColorStop(0.7, '#090e1a');
      grad.addColorStop(1, '#050811');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
      const srcSide = Math.min(glCanvas.width, glCanvas.height);
      const sx = Math.max(0, (glCanvas.width - srcSide) * 0.5);
      const sy = Math.max(0, (glCanvas.height - srcSide) * 0.5);
      ctx.drawImage(glCanvas, sx, sy, srcSide, srcSide, 0, 0, 512, 512);
      const b64 = out.toDataURL('image/png').split(',')[1];
      const bin = atob(b64);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return u8;
    } catch (_) {
      return null;
    } finally {
      if (selectionRingMesh) selectionRingMesh.visible = wasRing;
      if (transformControls) transformControls.visible = wasGizmo;
      if (buildPlateGroup) buildPlateGroup.visible = wasPlate;
      if (xrayOverlayGroup) xrayOverlayGroup.visible = wasXray;
      if (scaleRefGroup) scaleRefGroup.visible = wasScaleRef;
      renderer.render(scene, camera);
    }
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
    const catWrap = document.getElementById('companion-cat-tabs');
    const catalog = (window.AvatarCompanions && window.AvatarCompanions.COMPANION_CATALOG)
      || window.AvatarExporters.SIDEKICK_PROPS;
    if (!wrap || !catalog) return;

    // 1. Category Filter Tabs (All 24 / Pets / Sport / Gifts / Sci-Fi / Pro)
    if (catWrap && window.AvatarCompanions && window.AvatarCompanions.COMPANION_CATEGORIES) {
      catWrap.innerHTML = '';
      for (const c of window.AvatarCompanions.COMPANION_CATEGORIES) {
        const tb = document.createElement('button');
        tb.type = 'button';
        tb.className = 'cat-tab' + ((state.sidekickCategory || 'all') === c.id ? ' active' : '');
        tb.textContent = c.label[state.lang] || c.label.en;
        tb.onclick = () => {
          state.sidekickCategory = c.id;
          renderSidekickChips();
        };
        catWrap.appendChild(tb);
      }
    }

    // 2. Companion Cards filtered by category (+ Custom Imported GLB if loaded!)
    const activeCat = state.sidekickCategory || 'all';
    wrap.innerHTML = '';
    const items = catalog.filter((sp) => sp.id === 'none' || activeCat === 'all' || sp.cat === activeCat);
    if (customCompanionTemplate) {
      items.splice(1, 0, {
        id: 'custom_glb',
        cat: 'all',
        label: {
          en: `📦 ${state.customCompanionName || 'Custom 3D'}`,
          fr: `📦 ${state.customCompanionName || 'Objet 3D'}`
        }
      });
    }
    for (const sp of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (state.sidekickProp === sp.id ? ' active' : '');
      b.textContent = sp.label[state.lang] || sp.label.en;
      b.onclick = () => {
        state.sidekickProp = sp.id;
        if (sp.id !== 'none' && (state.medallionMode || state.keychainMode)) {
          state.medallionMode = false;
          state.keychainMode = false;
          state.heightMm = state.savedBodyHeightMm || 150;
          document.getElementById('chk-medallion').checked = false;
          const kcS = document.getElementById('chk-keychain'); if (kcS) kcS.checked = false;
          syncHeightSliderUI();
          updateSquadBarsUI();
        }
        renderSidekickChips();
        updateSceneLayout();
        frameCameraForCurrentMode();
        scheduleUndoPush();
        if (sp.id !== 'none') showToast(sp.label[state.lang] || sp.label.en);
      };
      wrap.appendChild(b);
    }

    // 3. Secondary Companion dropdown (for 2× Different placement!)
    const sel2 = document.getElementById('sel-sidekick-second');
    if (sel2) {
      sel2.innerHTML = '';
      for (const sp of catalog) {
        if (sp.id === 'none') continue;
        const opt = document.createElement('option');
        opt.value = sp.id;
        opt.textContent = sp.label[state.lang] || sp.label.en;
        sel2.appendChild(opt);
      }
      if (customCompanionTemplate) {
        const opt = document.createElement('option');
        opt.value = 'custom_glb';
        opt.textContent = `📦 ${state.customCompanionName || 'Custom 3D'}`;
        sel2.appendChild(opt);
      }
      sel2.value = state.sidekickSecondProp || 'trophy_cup';
    }

    const optsWrap = document.getElementById('sidekick-options-wrap');
    const numWrap = document.getElementById('prop-num-wrap');
    const secWrap = document.getElementById('sidekick-second-wrap');
    if (optsWrap) optsWrap.style.display = state.sidekickProp !== 'none' ? 'flex' : 'none';
    if (numWrap) numWrap.style.display = (state.sidekickProp === 'giant_number' || (state.sidekickSide === 'dual' && state.sidekickSecondProp === 'giant_number')) ? 'flex' : 'none';
    if (secWrap) secWrap.style.display = state.sidekickSide === 'dual' ? 'flex' : 'none';
    document.querySelectorAll('.side-btn[data-side]').forEach((sb) => sb.classList.toggle('active', sb.dataset.side === state.sidekickSide));
    document.querySelectorAll('.side-btn[data-comp-color]').forEach((cb) => cb.classList.toggle('active', cb.dataset.compColor === (state.sidekickColorMode || 'natural')));

    const slSc = document.getElementById('sl-comp-scale');
    const vSc = document.getElementById('val-comp-scale');
    if (slSc) slSc.value = state.sidekickScale || 1.0;
    if (vSc) vSc.textContent = `${Math.round((state.sidekickScale || 1.0) * 100)}%`;

    const slRt = document.getElementById('sl-comp-rot');
    const vRt = document.getElementById('val-comp-rot');
    if (slRt) slRt.value = state.sidekickRotDeg || 0;
    if (vRt) vRt.textContent = `${state.sidekickRotDeg || 0}°`;

    const slDs = document.getElementById('sl-comp-dist');
    const vDs = document.getElementById('val-comp-dist');
    if (slDs) slDs.value = state.sidekickDist || 0;
    if (vDs) vDs.textContent = `${(state.sidekickDist || 0) >= 0 ? '+' : ''}${Math.round((state.sidekickDist || 0) * 100)}`;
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
      b.onclick = () => { getActiveSlot().expression = ex.id; renderExpressionChips(); resculptActiveSlotLive(); scheduleUndoPush(); };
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
        scheduleUndoPush();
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
        if (state.medallionMode || state.keychainMode) {
          state.medallionMode = false;
          state.keychainMode = false;
          state.heightMm = state.savedBodyHeightMm || 150;
          document.getElementById('chk-medallion').checked = false;
          const kcP = document.getElementById('chk-keychain'); if (kcP) kcP.checked = false;
          syncHeightSliderUI();
          updateSquadBarsUI();
        }
        renderPedestalChips();
        updateSceneLayout();
        frameCameraForCurrentMode();
        scheduleUndoPush();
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
        if (ha.id !== 'none' && (state.medallionMode || state.keychainMode)) {
          state.medallionMode = false;
          state.keychainMode = false;
          state.heightMm = state.savedBodyHeightMm || 150;
          document.getElementById('chk-medallion').checked = false;
          const kcH = document.getElementById('chk-keychain'); if (kcH) kcH.checked = false;
          syncHeightSliderUI();
          updateSquadBarsUI();
        }
        renderHaloChips();
        updateSceneLayout();
        frameCameraForCurrentMode();
        scheduleUndoPush();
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
      b.onclick = () => { state.plaqueIcon = ic.id; renderPlaqueIcons(); updateSceneLayout(); scheduleUndoPush(); };
      wrap.appendChild(b);
    }
  }

  const FREE_STARTER_MODEL_IDS = new Set([
    'imperial_bust', 'valkyrie_queen', 'orbital_astronaut',
    'mecha_guardian', 'protector_hero', 'royal_knight'
  ]);

  function isProConfigurationSelected() {
    if (state.squadCount > 1) return true; // Duo / Trio Couple & Family Dioramas -> PRO
    if (state.cakeTopperMode || state.bobbleheadMode) return true;
    if (state.medallionMode && (state.medallionCouple !== 'single' || state.medallionMagnet !== 'none' || (state.qrCodeText && state.qrCodeText.trim()) || (state.voiceBars && state.voiceBars.length))) {
      return true;
    }
    const activeSlot = getActiveSlot();
    if (activeSlot && activeSlot.modelId && !FREE_STARTER_MODEL_IDS.has(activeSlot.modelId)) {
      return true; // 18 VIP Models -> Preview 100% free in 3D/AR, Export strictly PRO!
    }
    return false;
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
      const isVip = !FREE_STARTER_MODEL_IDS.has(m.id);
      const badgeText = isVip ? '👑 PRO' : (m.badge || '3D');
      const badgeStyle = isVip ? ' style="background:linear-gradient(135deg,#f59e0b,#eab308);color:#020617;font-weight:800;"' : '';
      const dots = [m.defaultColors.costume, m.defaultColors.secondary, m.defaultColors.accent]
        .filter(Boolean).map((c) => `<span class="swatch-dot" style="background:${c}"></span>`).join('');
      btn.innerHTML = `
        <div class="model-card-top">
          <span class="model-emoji">${MODEL_EMOJIS[m.id] || '🗿'}</span>
          <span class="model-badge"${badgeStyle}>${badgeText}</span>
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
      b.onclick = async () => { slot.hairStyle = h.id; await rebuildHairAndAccessoriesForSlot(slot); renderHairChips(); scheduleUndoPush(); };
      hairWrap.appendChild(b);
    }
    for (const bd of window.AvatarHairLibrary.BEARD_STYLES) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (slot.beardStyle === bd.id ? ' active' : '');
      b.textContent = bd.label[state.lang] || bd.label.en;
      b.onclick = async () => { slot.beardStyle = bd.id; await rebuildHairAndAccessoriesForSlot(slot); renderHairChips(); scheduleUndoPush(); };
      beardWrap.appendChild(b);
    }
    for (const acc of window.AvatarHairLibrary.ACCESSORIES) {
      const b = document.createElement('button');
      b.className = 'chip-btn' + (slot.accessories.has(acc.id) ? ' active' : '');
      b.textContent = acc.label[state.lang] || acc.label.en;
      b.onclick = async () => {
        if (slot.accessories.has(acc.id)) slot.accessories.delete(acc.id);
        else slot.accessories.add(acc.id);
        await rebuildHairAndAccessoriesForSlot(slot); renderHairChips(); scheduleUndoPush();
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
    const parts = [state.medallionMode ? 'medallion-coin' : (state.keychainMode ? `keychain-${slots[0].modelId}` : (state.squadCount === 3 ? 'family-trio' : state.squadCount === 2 ? 'couple-duo' : slots[0].modelId))];
    if (state.bobbleheadMode && !state.medallionMode && !state.keychainMode) parts.push('bobblehead');
    if (state.cakeTopper && !state.medallionMode && !state.keychainMode) parts.push('cake-topper');
    else if (state.pedestalTheme !== 'classic' && !state.medallionMode && !state.keychainMode) parts.push(state.pedestalTheme);
    if (state.sidekickProp !== 'none' && !state.medallionMode && !state.keychainMode) parts.push(state.sidekickProp);
    if (state.blisterCard && !state.cakeTopper && !state.keychainMode) parts.push('blister');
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
        const scBar = document.getElementById('sculpt-tool-bar');
        if (state.viewMode === 'sculpt') {
          state.paintBarOpen = true;
          if (state.sculptTool === 'orbit') setActiveSculptTool('sculpt_inflate');
        } else if (!state.paintBarOpen) {
          setActiveSculptTool('orbit');
        } else {
          state.paintBarOpen = false;
          setActiveSculptTool('orbit');
        }
        if (scBar) scBar.style.display = (state.viewMode === 'sculpt' || state.paintBarOpen) ? 'flex' : 'none';
        applyColorsAndViewMode();
      };
    });

    function setActiveSculptTool(tool) {
      state.sculptTool = tool || 'orbit';
      document.querySelectorAll('[data-sp-tool]').forEach((x) => x.classList.toggle('active', x.dataset.spTool === state.sculptTool));
      const c = document.getElementById('three-canvas');
      if (c) c.style.cursor = state.sculptTool === 'orbit' ? '' : 'crosshair';
    }
    document.querySelectorAll('.tab-btn').forEach((b) => {
      b.onclick = () => {
        const tab = b.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((x) => x.classList.toggle('active', x === b));
        document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === `pane-${tab}`));
        if (tab === 'color') scheduleAmsBreakdownUpdate(true);
      };
    });
    // Mobile Pro Bottom Navigation Bar (<= 960px)
    document.querySelectorAll('#mobile-nav-bar [data-mob-pane]').forEach((b) => {
      b.onclick = () => setMobilePane(b.dataset.mobPane);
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

    // Photo Dropzone & Upload (Revokes ObjectURL cleanly after load!)
    const loadPortraitFile = (f) => {
      if (!f) return;
      const objUrl = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(objUrl); handlePortraitImageForSlot(getActiveSlot(), img); };
      img.onerror = () => { URL.revokeObjectURL(objUrl); };
      img.src = objUrl;
    };
    const photoInput = document.getElementById('photo-input');
    const dropzone = document.getElementById('photo-dropzone');
    dropzone.onclick = () => { if (!getActiveSlot().faceSession.hasPhoto()) photoInput.click(); };
    document.getElementById('btn-upload-photo').onclick = () => photoInput.click();
    photoInput.onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      loadPortraitFile(f);
      photoInput.value = '';
    };
    dropzone.ondragover = (e) => { e.preventDefault(); dropzone.classList.add('dragover'); };
    dropzone.ondragleave = () => dropzone.classList.remove('dragover');
    dropzone.ondrop = (e) => {
      e.preventDefault(); dropzone.classList.remove('dragover');
      const f = e.dataTransfer.files[0];
      if (!f || !f.type.startsWith('image/')) return;
      loadPortraitFile(f);
    };

    document.getElementById('btn-autofit').onclick = () => {
      const slot = getActiveSlot();
      if (!slot.faceSession.hasPhoto()) return;
      const res = slot.faceSession.autoFitOval(previewCanvas, slot.headBundle, {
        reliefDepth: slot.reliefDepth, noseScale: slot.noseScale, featherEdge: slot.featherEdge,
        faceBrightness: slot.faceBrightness, faceDetail: slot.faceDetail ?? 1.0, expression: slot.expression,
        artStyle: slot.artStyle || 'ultra_real', equalizeLighting: !!slot.equalizeLighting,
        faceCurvature: slot.customFace.curvature
      });
      if (res && res.oval) {
        const deg = Math.round((res.oval.rot * 180) / Math.PI);
        slot.ovalRotDeg = deg;
        document.getElementById('sl-oval-rot').value = deg;
        document.getElementById('val-oval-rot').textContent = `${deg}°`;
      }
      applyColorsAndViewMode();
      syncGhostMirrorUI();
    };

    document.getElementById('btn-webcam').onclick = openWebcamModal;
    document.getElementById('btn-webcam-capture').onclick = captureWebcam;
    document.getElementById('btn-webcam-cancel').onclick = closeWebcamModal;

    document.getElementById('demo-male').onclick = () => handlePortraitImageForSlot(getActiveSlot(), window.AvatarFaceEngine.generateDemoPortrait('male'), 'short_fade');
    document.getElementById('demo-female').onclick = () => handlePortraitImageForSlot(getActiveSlot(), window.AvatarFaceEngine.generateDemoPortrait('female'), 'long_straight');
    document.getElementById('demo-stylized').onclick = () => handlePortraitImageForSlot(getActiveSlot(), window.AvatarFaceEngine.generateDemoPortrait('stylized'), 'spiky_hero');

    const glbInput = document.getElementById('glb-input');
    document.getElementById('btn-import-glb').onclick = () => glbInput.click();
    glbInput.onchange = (e) => { if (e.target.files[0]) loadCustom3DModelFile(e.target.files[0]); glbInput.value = ''; };

    // DRAG & DROP 3D MODELS (.GLB / .GLTF / .STL / .OBJ) DIRECTLY ONTO 3D VIEWPORT!
    const vpStage = document.getElementById('viewport-stage');
    const vpDropOverlay = document.getElementById('viewport-drop-overlay');
    if (vpStage && vpDropOverlay) {
      let dragDepth = 0;
      vpStage.addEventListener('dragenter', (e) => {
        if (!e.dataTransfer || !e.dataTransfer.types || !Array.from(e.dataTransfer.types).includes('Files')) return;
        e.preventDefault();
        dragDepth++;
        vpDropOverlay.classList.add('visible');
      });
      vpStage.addEventListener('dragover', (e) => {
        if (!e.dataTransfer || !e.dataTransfer.types || !Array.from(e.dataTransfer.types).includes('Files')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      });
      vpStage.addEventListener('dragleave', () => {
        dragDepth = Math.max(0, dragDepth - 1);
        if (dragDepth === 0) vpDropOverlay.classList.remove('visible');
      });
      vpStage.addEventListener('drop', (e) => {
        e.preventDefault();
        dragDepth = 0;
        vpDropOverlay.classList.remove('visible');
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (!f) return;
        if (f.type && f.type.startsWith('image/')) {
          loadPortraitFile(f);
        } else {
          loadCustom3DModelFile(f);
        }
      });
    }

    // CUSTOM IMPORTED 3D MODEL ORIENTATION, FACE-REPLACE SWITCH, AUTO-DETECT, CLICK-TO-PLACE & GIZMO
    const rotateCustomModel = (deltaYawDeg, toggleStandUp = false) => {
      const slot = getActiveSlot();
      if (!slot || !slot.isCustomModel) return;
      if (toggleStandUp) slot.customModelOrient.standUp = !slot.customModelOrient.standUp;
      else slot.customModelOrient.yawDeg = ((slot.customModelOrient.yawDeg || 0) + deltaYawDeg + 360) % 360;
      applyCustomModelOrientationAndNormalize(slot);
      updateSceneLayout();
      applyAutoDetectedFaceToSlot(slot, false);
      updateSceneLayout();
      syncUIForActiveSlot();
      pushUndoSnapshot();
    };
    const btnRotL = document.getElementById('btn-mod-rot-l');
    const btnRotR = document.getElementById('btn-mod-rot-r');
    const btnRot180 = document.getElementById('btn-mod-rot-180');
    const btnStand = document.getElementById('btn-mod-stand');
    if (btnRotL) btnRotL.onclick = () => rotateCustomModel(-90);
    if (btnRotR) btnRotR.onclick = () => rotateCustomModel(90);
    if (btnRot180) btnRot180.onclick = () => rotateCustomModel(180);
    if (btnStand) btnStand.onclick = () => rotateCustomModel(0, true);

    const chkCustPed = document.getElementById('chk-custom-pedestal');
    if (chkCustPed) {
      chkCustPed.onchange = (e) => {
        state.customModelPedestal = e.target.checked;
        updateSceneLayout();
        scheduleUndoPush();
      };
    }

    const chkCustFace = document.getElementById('chk-custom-face');
    if (chkCustFace) {
      chkCustFace.onchange = (e) => {
        const slot = getActiveSlot();
        if (!slot || !slot.isCustomModel) return;
        slot.customFace.enabled = e.target.checked;
        if (slot.customFace.enabled) {
          if (!slot.customFace.autoAnchor) {
            applyAutoDetectedFaceToSlot(slot, false);
          } else {
            slot.faceSession.updateFacePatchGeometry(slot.headBundle, slot.customFace.curvature);
          }
          showToast(state.lang === 'fr'
            ? '🎭 Visage 3D appliqué sur le modèle ! Ajustez avec les curseurs, le clic ou le Gizmo 3D.'
            : '🎭 3D Face applied to model! Fine-tune with sliders, click-to-place, or 3D Gizmo.');
        } else {
          setPickFaceMode(false);
          setCustomGizmoMode('off');
          restoreCustomModelGeometryForSlot(slot);
        }
        updateSceneLayout();
        syncUIForActiveSlot();
        pushUndoSnapshot();
      };
    }

    const btnAutoDetect = document.getElementById('btn-auto-detect-face');
    if (btnAutoDetect) {
      btnAutoDetect.onclick = () => {
        const slot = getActiveSlot();
        if (!slot || !slot.isCustomModel) return;
        slot.customFace.enabled = true;
        applyAutoDetectedFaceToSlot(slot, true);
        updateSceneLayout();
        syncUIForActiveSlot();
        pushUndoSnapshot();
      };
    }

    const btnPickFace = document.getElementById('btn-pick-face');
    if (btnPickFace) {
      btnPickFace.onclick = () => {
        const slot = getActiveSlot();
        if (!slot || !slot.isCustomModel) return;
        setPickFaceMode(!pickFaceMode);
        if (pickFaceMode) {
          setCustomGizmoMode('off');
          showToast(state.lang === 'fr'
            ? '🎯 Cliquez directement sur la tête/visage du modèle 3D !'
            : '🎯 Click directly on the 3D model’s head/face!');
        }
      };
    }
    const btnCancelPick = document.getElementById('btn-cancel-pick-face');
    if (btnCancelPick) btnCancelPick.onclick = () => setPickFaceMode(false);

    // Press & Hold "Original" Compare Button (Non-destructive instant preview!)
    const btnCompare = document.getElementById('btn-compare-orig');
    if (btnCompare) {
      const startCompare = (e) => {
        if (e) e.preventDefault();
        const slot = getActiveSlot();
        if (!slot || !slot.isCustomModel || !slot.customFace.enabled) return;
        compareOrigActive = true;
        btnCompare.classList.add('active');
        slot.headSocketGroup.visible = false;
        restoreCustomModelGeometryForSlot(slot);
        syncCustomGizmo();
      };
      const endCompare = () => {
        if (!compareOrigActive) return;
        compareOrigActive = false;
        btnCompare.classList.remove('active');
        const slot = getActiveSlot();
        if (slot && slot.isCustomModel && slot.customFace.enabled && !state.medallionMode) {
          slot.headSocketGroup.visible = true;
          applyCustomFaceRecessForSlot(slot);
          syncCustomGizmo();
        }
      };
      btnCompare.addEventListener('pointerdown', startCompare);
      window.addEventListener('pointerup', endCompare);
      window.addEventListener('pointercancel', endCompare);
    }

    document.querySelectorAll('.gizmo-row [data-gizmo]').forEach((b) => {
      b.onclick = () => {
        setPickFaceMode(false);
        setCustomGizmoMode(b.dataset.gizmo);
      };
    });

    document.querySelectorAll('[data-cf-style]').forEach((b) => {
      b.onclick = () => {
        const slot = getActiveSlot();
        if (!slot || !slot.isCustomModel) return;
        slot.customFace.style = b.dataset.cfStyle;
        applyColorsAndViewMode();
        syncCustomModelPanelUI();
        scheduleUndoPush();
      };
    });

    const chkCfVisor = document.getElementById('chk-cf-visor');
    if (chkCfVisor) {
      chkCfVisor.onchange = (e) => {
        const slot = getActiveSlot();
        if (!slot || !slot.isCustomModel) return;
        slot.customFace.visorFrame = e.target.checked;
        updateSceneLayout();
        scheduleUndoPush();
      };
    }

    const btnResetCf = document.getElementById('btn-reset-custom-face');
    if (btnResetCf) {
      btnResetCf.onclick = () => {
        const slot = getActiveSlot();
        if (!slot || !slot.isCustomModel) return;
        slot.customFace.recess = 0.65;
        slot.customFace.style = 'photo';
        slot.customFace.visorFrame = false;
        applyAutoDetectedFaceToSlot(slot, false);
        updateSceneLayout();
        syncUIForActiveSlot();
        pushUndoSnapshot();
      };
    }

    const hairGlbInput = document.getElementById('hair-glb-input');
    document.getElementById('btn-import-hair-glb').onclick = () => hairGlbInput.click();
    hairGlbInput.onchange = (e) => { if (e.target.files[0]) loadCustomHairGLBFile(e.target.files[0]); hairGlbInput.value = ''; };

    // Sliders
    const bindSlider = (id, valId, fmt, cb) => {
      const el = document.getElementById(id), vEl = document.getElementById(valId);
      if (!el || !vEl) return;
      el.oninput = () => { const v = parseFloat(el.value); vEl.textContent = fmt(v); cb(v); };
    };

    const onCustomFaceTransformSlider = () => {
      const s = getActiveSlot();
      if (!s || !s.isCustomModel) return;
      updateHeadTransformForSlot(s);
      scheduleCustomFaceRecess(s);
      updateHudStats();
      scheduleUndoPush();
    };
    bindSlider('sl-cf-x', 'val-cf-x', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}`, (v) => { getActiveSlot().customFace.x = v; onCustomFaceTransformSlider(); });
    bindSlider('sl-cf-y', 'val-cf-y', (v) => `${Math.round(v * 100)}`, (v) => { getActiveSlot().customFace.y = v; onCustomFaceTransformSlider(); });
    bindSlider('sl-cf-z', 'val-cf-z', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}`, (v) => { getActiveSlot().customFace.z = v; onCustomFaceTransformSlider(); });
    bindSlider('sl-cf-scale', 'val-cf-scale', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().customFace.scale = v; onCustomFaceTransformSlider(); });
    bindSlider('sl-cf-sx', 'val-cf-sx', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().customFace.scaleX = v; onCustomFaceTransformSlider(); });
    bindSlider('sl-cf-sy', 'val-cf-sy', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().customFace.scaleY = v; onCustomFaceTransformSlider(); });
    bindSlider('sl-cf-yaw', 'val-cf-yaw', (v) => `${v}°`, (v) => { getActiveSlot().customFace.yaw = v; onCustomFaceTransformSlider(); });
    bindSlider('sl-cf-pitch', 'val-cf-pitch', (v) => `${v}°`, (v) => { getActiveSlot().customFace.pitch = v; onCustomFaceTransformSlider(); });
    bindSlider('sl-cf-roll', 'val-cf-roll', (v) => `${v}°`, (v) => { getActiveSlot().customFace.roll = v; onCustomFaceTransformSlider(); });
    bindSlider('sl-cf-curv', 'val-cf-curv', (v) => `${Math.round(v * 100)}%`, (v) => {
      const s = getActiveSlot();
      s.customFace.curvature = v;
      s.faceSession.updateFacePatchGeometry(s.headBundle, v);
      scheduleCustomFaceRecess(s);
      scheduleUndoPush();
    });
    bindSlider('sl-cf-recess', 'val-cf-recess', (v) => `${Math.round(v * 100)}%`, (v) => {
      const s = getActiveSlot();
      s.customFace.recess = v;
      scheduleCustomFaceRecess(s);
      scheduleUndoPush();
    });

    bindSlider('sl-relief', 'val-relief', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().reliefDepth = v; resculptActiveSlotLive(); });
    bindSlider('sl-smooth', 'val-smooth', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().noseScale = v; resculptActiveSlotLive(); });
    bindSlider('sl-face-detail', 'val-face-detail', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().faceDetail = v; resculptActiveSlotLive(); });
    const lightSl = document.getElementById('sl-light-angle');
    if (lightSl) {
      lightSl.oninput = () => applyStudioLightAzimuth(parseFloat(lightSl.value) || 0);
    }
    const onStdHeadFitSlider = () => {
      const s = getActiveSlot();
      if (!s) return;
      s.headPreset = 'custom';
      document.querySelectorAll('.head-preset-row [data-head-preset]').forEach((b) => b.classList.remove('active'));
      updateHeadTransformForSlot(s);
      updateHudStats();
      scheduleUndoPush();
    };
    bindSlider('sl-head-scale', 'val-head-scale', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().headScaleMult = v; onStdHeadFitSlider(); });
    bindSlider('sl-head-tilt', 'val-head-tilt', (v) => `${v}°`, (v) => { getActiveSlot().headTilt = v; onStdHeadFitSlider(); });
    bindSlider('sl-head-y', 'val-head-y', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 1000)}`, (v) => { getActiveSlot().headOffsetY = v; onStdHeadFitSlider(); });
    bindSlider('sl-head-x', 'val-head-x', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 1000)}`, (v) => { getActiveSlot().headOffsetX = v; onStdHeadFitSlider(); });
    bindSlider('sl-head-z', 'val-head-z', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 1000)}`, (v) => { getActiveSlot().headOffsetZ = v; onStdHeadFitSlider(); });
    bindSlider('sl-head-sx', 'val-head-sx', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().headScaleX = v; onStdHeadFitSlider(); });
    bindSlider('sl-head-sy', 'val-head-sy', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().headScaleY = v; onStdHeadFitSlider(); });
    bindSlider('sl-neck-thick', 'val-neck-thick', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().neckThickness = v; onStdHeadFitSlider(); });
    bindSlider('sl-head-yaw', 'val-head-yaw', (v) => `${v}°`, (v) => { getActiveSlot().headYaw = v; onStdHeadFitSlider(); });
    bindSlider('sl-head-roll', 'val-head-roll', (v) => `${v}°`, (v) => { getActiveSlot().headRoll = v; onStdHeadFitSlider(); });

    const btnResetHeadFit = document.getElementById('btn-reset-head-fit');
    if (btnResetHeadFit) {
      btnResetHeadFit.onclick = () => {
        setHeadGizmoMode('off');
        applyHeadProportionPreset('auto');
        showToast(state.lang === 'fr' ? '✨ Tête & Cou réinitialisés !' : '✨ Head & Neck fit reset!');
      };
    }
    document.querySelectorAll('.head-preset-row [data-head-preset]').forEach((b) => {
      b.onclick = () => {
        applyHeadProportionPreset(b.dataset.headPreset);
      };
    });
    document.querySelectorAll('.head-gizmo-row [data-head-gizmo]').forEach((b) => {
      b.onclick = () => {
        setHeadGizmoMode(b.dataset.headGizmo);
      };
    });
    bindSlider('sl-feather', 'val-feather', (v) => `${Math.round(v * 100)}%`, (v) => { getActiveSlot().featherEdge = v; resculptActiveSlotLive(); });
    bindSlider('sl-oval-rot', 'val-oval-rot', (v) => `${v}°`, (v) => {
      const slot = getActiveSlot(); slot.ovalRotDeg = v;
      slot.faceSession.setOvalRotation((v * Math.PI) / 180, previewCanvas, slot.headBundle, {
        reliefDepth: slot.reliefDepth, noseScale: slot.noseScale, featherEdge: slot.featherEdge,
        faceBrightness: slot.faceBrightness, faceDetail: slot.faceDetail ?? 1.0, expression: slot.expression,
        artStyle: slot.artStyle || 'ultra_real', equalizeLighting: !!slot.equalizeLighting,
        faceCurvature: slot.customFace.curvature
      });
      applyColorsAndViewMode();
      syncGhostMirrorUI();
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
    let heightPocketTimer = null;
    bindSlider('sl-height', 'val-height', (v) => `${v} mm (${(v / 10).toFixed(1)} cm)`, (v) => {
      state.heightMm = v;
      if (!state.medallionMode && !state.keychainMode) state.savedBodyHeightMm = v;
      updateHudStats();
      if (state.scaleRef || state.dimStudioOpen) refreshScaleComparator();
      if (state.printXray) refreshPrintXRayOverlay();
      if ((state.medallionMode && state.medallionMagnet !== 'none') || state.nfcPocket) {
        clearTimeout(heightPocketTimer);
        heightPocketTimer = setTimeout(() => updateSceneLayout(), 120);
      }
    });

    // V9.0 STUDIO PHOTO AI: Auto-Light Equalizer, Auto-Match Hair & Eyes, Photo <-> 3D Ghost Mirror
    const chkEqLight = document.getElementById('chk-photo-equalize');
    if (chkEqLight) {
      chkEqLight.onchange = (e) => {
        const slot = getActiveSlot();
        if (!slot) return;
        slot.equalizeLighting = e.target.checked;
        resculptActiveSlotLive();
        scheduleUndoPush();
      };
    }

    const btnAutoMatch = document.getElementById('btn-auto-match-photo');
    if (btnAutoMatch) {
      btnAutoMatch.onclick = async () => {
        const slot = getActiveSlot();
        if (!slot || !slot.faceSession || !slot.faceSession.hasPhoto()) {
          showToast(state.lang === 'fr' ? 'Importez d’abord une photo !' : 'Upload a photo first!');
          return;
        }
        const ec = slot.faceSession.getExtractedColors();
        if (ec.hair) {
          slot.colors.hair = ec.hair;
          slot.colors.beard = ec.hair;
        }
        if (ec.skin && slot.modelId !== 'imperial_bust') {
          slot.colors.skin = ec.skin;
          slot.skinTintActive = false;
        }
        if (!slot.isCustomModel && typeof slot.faceSession.getStyleSuggestion === 'function') {
          const sug = slot.faceSession.getStyleSuggestion();
          if (sug && sug.hairStyle) slot.hairStyle = sug.hairStyle;
          if (sug && sug.beardStyle !== undefined) slot.beardStyle = sug.beardStyle;
          await rebuildHairAndAccessoriesForSlot(slot);
          renderHairChips();
        }
        syncColorInputs();
        applyColorsAndViewMode();
        scheduleUndoPush();
        showToast(state.lang === 'fr'
          ? `✨ Auto-Style appliqué (Cheveux ${ec.hair}, Coiffure + Barbe détectées) !`
          : `✨ Auto-Style matched (Hair ${ec.hair}, Hair & Beard detected)!`);
      };
    }

    const btnGhost = document.getElementById('btn-ghost-mirror');
    if (btnGhost) {
      btnGhost.onclick = () => {
        const slot = getActiveSlot();
        if (!slot || !slot.faceSession || !slot.faceSession.hasPhoto()) {
          showToast(state.lang === 'fr' ? 'Importez d’abord une photo !' : 'Upload a photo first!');
          return;
        }
        state.ghostMirror = !state.ghostMirror;
        if (state.ghostMirror) {
          if (state.turntable) {
            state.turntable = false;
            const tb = document.getElementById('btn-turntable'); if (tb) tb.classList.remove('active');
          }
          avatarRoot.rotation.y = 0;
          avatarRoot.updateMatrixWorld(true);
          const wp = new THREE.Vector3();
          slot.headSocketGroup.getWorldPosition(wp);
          camera.position.set(wp.x, wp.y + 0.01, wp.z + (state.medallionMode ? 0.62 : 0.86));
          controls.target.copy(wp);
          controls.update();
        }
        syncGhostMirrorUI();
      };
    }
    bindSlider('sl-ghost-opacity', 'val-ghost-opacity', (v) => `${Math.round(v * 100)}%`, (v) => {
      state.ghostOpacity = v;
      syncGhostMirrorUI();
    });

    // V9.0 SMART BAMBU AMS SPOOL BUDGET (1 / 4 / 8 / 16 Spools)
    document.querySelectorAll('#ams-budget-chips [data-ams-cap]').forEach((b) => {
      b.onclick = () => {
        const cap = parseInt(b.dataset.amsCap, 10) || 16;
        state.amsMaxSpools = cap;
        document.querySelectorAll('#ams-budget-chips [data-ams-cap]').forEach((x) => x.classList.toggle('active', x === b));
        renderAmsSpoolBreakdown();
        updateHudStats();
        scheduleUndoPush();
        showToast(state.lang === 'fr' ? `🎨 Budget Bambu AMS fixé à max ${cap} bobine(s) !` : `🎨 Bambu AMS Spool Budget set to max ${cap} spool(s)!`);
      };
    });

    // V9.0 BOBBLEHEAD MODE + TAP-TO-BOUNCE + MINI-ME KEYCHAIN + NFC 25MM + 3D SCANNABLE QR CODE
    const chkBobble = document.getElementById('chk-bobblehead');
    if (chkBobble) {
      chkBobble.onchange = (e) => {
        state.bobbleheadMode = e.target.checked;
        if (state.bobbleheadMode) {
          if (state.medallionMode) {
            state.medallionMode = false;
            state.heightMm = state.savedBodyHeightMm || 150;
            document.getElementById('chk-medallion').checked = false;
          }
          if (state.keychainMode) {
            state.keychainMode = false;
            state.heightMm = state.savedBodyHeightMm || 150;
            const kc = document.getElementById('chk-keychain');
            if (kc) kc.checked = false;
          }
          syncHeightSliderUI();
          showToast(state.lang === 'fr'
            ? '🔄 Mode Bobblehead activé ! Cliquez sur la tête pour tester le rebond du ressort !'
            : '🔄 Bobblehead Mode ON! Tap/click the head to test the spring bounce!');
        }
        updateSquadBarsUI();
        updateSceneLayout();
        if (state.bobbleheadMode) setTimeout(() => triggerBobbleBounce(1.05), 80);
        scheduleUndoPush();
      };
    }

    const btnTapBobble = document.getElementById('btn-tap-bobblehead');
    if (btnTapBobble) {
      btnTapBobble.onclick = () => triggerBobbleBounce(1.25);
    }

    const chkKeychain = document.getElementById('chk-keychain');
    if (chkKeychain) {
      chkKeychain.onchange = (e) => {
        state.keychainMode = e.target.checked;
        if (state.keychainMode) {
          if (!state.medallionMode && state.heightMm > 65) state.savedBodyHeightMm = state.heightMm;
          state.heightMm = 55;
          state.medallionMode = false;
          state.bobbleheadMode = false;
          state.cakeTopper = false;
          state.blisterCard = false;
          state.nfcPocket = false;
          state.squadCount = 1;
          state.activeSlot = 0;
          ['chk-medallion', 'chk-bobblehead', 'chk-cake-topper', 'chk-blister', 'chk-nfc-pocket'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.checked = false;
          });
          document.getElementById('blister-sub-wrap').style.display = 'none';
          showToast(state.lang === 'fr'
            ? '🔑 Mode Porte-Clé Mini-Moi 55mm (~11g PLA) avec anneau Ø5mm intégré !'
            : '🔑 Mini-Me Keychain Mode 55mm (~11g PLA) with solid Ø5mm keyring loop!');
        } else {
          state.heightMm = state.savedBodyHeightMm || 150;
        }
        syncHeightSliderUI();
        updateSquadBarsUI();
        updateSceneLayout();
        frameCameraForCurrentMode();
        scheduleUndoPush();
      };
    }

    const chkNfc = document.getElementById('chk-nfc-pocket');
    if (chkNfc) {
      chkNfc.onchange = (e) => {
        state.nfcPocket = e.target.checked;
        if (state.nfcPocket && state.keychainMode) {
          state.keychainMode = false;
          state.heightMm = state.savedBodyHeightMm || 150;
          if (chkKeychain) chkKeychain.checked = false;
          syncHeightSliderUI();
        }
        updateSceneLayout();
        scheduleUndoPush();
        if (state.nfcPocket) {
          showToast(state.lang === 'fr'
            ? '📱 Logement puce NFC 25mm ajouté sous le socle (Pause à Z = 1.6mm dans Bambu Studio) !'
            : '📱 25mm NFC Tag pocket carved under pedestal (Add Pause at Z = 1.6mm in slicer)!');
        }
      };
    }

    const inpQr = document.getElementById('inp-qr-text');
    let qrDebounce = null;
    if (inpQr) {
      inpQr.oninput = (e) => {
        state.qrCodeText = e.target.value;
        clearTimeout(qrDebounce);
        qrDebounce = setTimeout(() => {
          updateSceneLayout();
          scheduleUndoPush();
        }, 180);
      };
    }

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
      if (e.key === 'Escape' && pickFaceMode) {
        setPickFaceMode(false);
        return;
      }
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

    // SIDEKICK POSITION (LEFT / RIGHT / BOTH / 2× DIFF), NATURAL COLORS, TRANSFORMS & CUSTOM GLB IMPORT
    document.querySelectorAll('.side-btn[data-side]').forEach((sb) => {
      sb.onclick = () => {
        state.sidekickSide = sb.dataset.side;
        renderSidekickChips();
        updateSceneLayout();
        frameCameraForCurrentMode();
        scheduleUndoPush();
      };
    });
    document.querySelectorAll('.side-btn[data-comp-color]').forEach((cb) => {
      cb.onclick = () => {
        state.sidekickColorMode = cb.dataset.compColor;
        renderSidekickChips();
        updateSceneLayout();
        scheduleUndoPush();
      };
    });
    const selComp2 = document.getElementById('sel-sidekick-second');
    if (selComp2) {
      selComp2.onchange = (e) => {
        state.sidekickSecondProp = e.target.value;
        renderSidekickChips();
        updateSceneLayout();
        scheduleUndoPush();
      };
    }
    bindSlider('sl-comp-scale', 'val-comp-scale', (v) => `${Math.round(v * 100)}%`, (v) => { state.sidekickScale = v; updateSceneLayout(); });
    bindSlider('sl-comp-rot', 'val-comp-rot', (v) => `${Math.round(v)}°`, (v) => { state.sidekickRotDeg = Math.round(v); updateSceneLayout(); });
    bindSlider('sl-comp-dist', 'val-comp-dist', (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}`, (v) => { state.sidekickDist = v; updateSceneLayout(); });
    const compFileInput = document.getElementById('companion-glb-input');
    const btnImpComp = document.getElementById('btn-import-companion');
    if (btnImpComp && compFileInput) {
      btnImpComp.onclick = () => compFileInput.click();
      compFileInput.onchange = (e) => {
        if (e.target.files && e.target.files[0]) loadCustomCompanionFile(e.target.files[0]);
        compFileInput.value = '';
      };
    }
    document.getElementById('inp-prop-number').oninput = (e) => {
      state.propNumber = e.target.value.toUpperCase() || '#1';
      if (state.sidekickProp === 'giant_number' || (state.sidekickSide === 'dual' && state.sidekickSecondProp === 'giant_number')) {
        updateSceneLayout();
        scheduleUndoPush();
      }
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
        if (state.keychainMode) {
          state.keychainMode = false;
          state.heightMm = state.savedBodyHeightMm || 150;
          const kc = document.getElementById('chk-keychain');
          if (kc) kc.checked = false;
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
      scheduleUndoPush();
    };

    // V10.0 SMART COUPLE & FAMILY POSE DIRECTOR
    document.querySelectorAll('#pose-director-row [data-pose-dir]').forEach((b) => {
      b.onclick = () => applySquadPoseDirector(b.dataset.poseDir);
    });

    // ⚡ 1-CLICK AUTO-FIT TO BAMBU 256MM PLATE
    document.getElementById('btn-autofit-bed').onclick = () => {
      const fp = Math.max(251, state.lastFootprintMm || 260);
      const safeH = Math.max(45, Math.floor(((242 / fp) * state.heightMm) / 5) * 5);
      state.heightMm = safeH;
      if (!state.medallionMode) state.savedBodyHeightMm = safeH;
      syncHeightSliderUI();
      updateHudStats();
      refreshScaleComparator();
      if (state.printXray) refreshPrintXRayOverlay();
      showToast(state.lang === 'fr' ? `⚡ Ajusté à ${safeH} mm pour rentrer sur plateau Bambu 256mm !` : `⚡ Auto-fitted to ${safeH}mm height to fit Bambu 256mm plate!`);
    };

    // LUXURY COLLECTOR 3D MEDALLION COIN TOGGLE + OPTIONAL PENDANT RING
    document.getElementById('chk-medallion').onchange = (e) => {
      state.medallionMode = e.target.checked;
      if (state.medallionMode) {
        if (!state.keychainMode && state.heightMm > 75) state.savedBodyHeightMm = state.heightMm;
        state.heightMm = 55;
        state.blisterCard = false;
        state.cakeTopper = false;
        state.bobbleheadMode = false;
        state.keychainMode = false;
        if (state.medallionCouple === 'single') state.activeSlot = 0;
        document.getElementById('chk-blister').checked = false;
        document.getElementById('chk-cake-topper').checked = false;
        const bbM = document.getElementById('chk-bobblehead'); if (bbM) bbM.checked = false;
        const kcM = document.getElementById('chk-keychain'); if (kcM) kcM.checked = false;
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
        if (state.keychainMode) {
          state.keychainMode = false;
          state.heightMm = state.savedBodyHeightMm || 150;
          const kc = document.getElementById('chk-keychain'); if (kc) kc.checked = false;
          syncHeightSliderUI();
        }
      }
      updateSquadBarsUI();
      updateSceneLayout();
      frameCameraForCurrentMode();
      scheduleUndoPush();
    };

    // VIEWPORT HUD BUTTONS
    document.getElementById('btn-turntable').onclick = (e) => { state.turntable = !state.turntable; e.currentTarget.classList.toggle('active', state.turntable); };
    document.getElementById('btn-plate').onclick = (e) => { state.showPlate = !state.showPlate; e.currentTarget.classList.toggle('active', state.showPlate); if (buildPlateGroup) buildPlateGroup.visible = state.showPlate; };
    const btnXray = document.getElementById('btn-print-xray');
    if (btnXray) {
      btnXray.onclick = () => {
        state.printXray = !state.printXray;
        if (state.printXray) {
          state.auditIsolateColor = null;
          // Frame slightly wider & higher target so the floating Audit bar sits cleanly above the head!
          if (!state.medallionMode) {
            camera.position.z = Math.max(camera.position.z, state.squadCount >= 2 ? 4.85 : 3.95);
            controls.target.y = Math.max(controls.target.y, 1.02);
            controls.update();
          }
        }
        refreshPrintXRayOverlay();
        showToast(state.printXray
          ? (state.lang === 'fr' ? '🔍 Audit 3D Pro activé — couleurs réelles conservées + zones supports & bobines AMS !' : '🔍 Audit 3D Pro ON — real colors preserved + overhangs & AMS filament audit!')
          : (state.lang === 'fr' ? 'Audit 3D masqué' : 'Audit 3D OFF'));
      };
    }
    // Audit 3D Pro v2 Floating Bar Controls (Smart Real Colors | AMS Real Filaments | Full X-Ray + Pillars + Under-View)
    document.querySelectorAll('.xray-tab-btn[data-audit-mode]').forEach((tb) => {
      tb.onclick = () => {
        state.auditMode = tb.dataset.auditMode || 'smart';
        state.auditIsolateColor = null;
        refreshPrintXRayOverlay();
      };
    });
    const btnAudSup = document.getElementById('btn-audit-supports');
    if (btnAudSup) {
      btnAudSup.onclick = () => {
        state.auditShowSupports = !state.auditShowSupports;
        refreshPrintXRayOverlay();
      };
    }
    const btnAudUnder = document.getElementById('btn-audit-underview');
    if (btnAudUnder) {
      btnAudUnder.onclick = () => {
        state.auditUnderView = !state.auditUnderView;
        if (state.auditUnderView) {
          savedPreUnderCam = { pos: camera.position.clone(), tgt: controls.target.clone() };
          controls.maxPolarAngle = Math.PI * 0.78;
          camera.position.set(0.35, 0.28, 2.75);
          controls.target.set(0, 1.05, 0);
          controls.update();
        } else {
          controls.maxPolarAngle = Math.PI * 0.52;
          if (savedPreUnderCam) {
            camera.position.copy(savedPreUnderCam.pos);
            controls.target.copy(savedPreUnderCam.tgt);
            controls.update();
            savedPreUnderCam = null;
          } else {
            frameCameraForCurrentMode();
          }
        }
        btnAudUnder.classList.toggle('active', !!state.auditUnderView);
      };
    }
    const btnAudClose = document.getElementById('btn-audit-close');
    if (btnAudClose) {
      btnAudClose.onclick = () => {
        state.printXray = false;
        controls.maxPolarAngle = Math.PI * 0.52;
        refreshPrintXRayOverlay();
      };
    }

    // 1:1 Photorealistic Scale Comparator + 3D Architectural Ruler + Floating Dimension Studio!
    const btnScaleRef = document.getElementById('btn-scale-ref');
    if (btnScaleRef) {
      btnScaleRef.onclick = () => {
        state.scaleRef = !state.scaleRef;
        if (state.scaleRef) state.showRuler = true;
        refreshScaleComparator();
        syncDimensionStudioUI();
        if (state.scaleRef) {
          camera.position.z = Math.max(camera.position.z, state.medallionMode ? 1.65 : (state.squadCount >= 2 ? 5.35 : 4.45));
          controls.target.y = state.medallionMode ? 0.35 : 0.86;
          controls.update();
        }
        showToast(state.scaleRef
          ? (state.lang === 'fr' ? '📏 Règle 3D + Objet réel 1:1 activés à côté du modèle !' : '📏 3D CAD Ruler + 1:1 Photorealistic Reference ON!')
          : (state.lang === 'fr' ? 'Référence 1:1 masquée' : '1:1 Scale Reference hidden'));
      };
    }
    const btnRulerTog = document.getElementById('btn-ruler-toggle');
    if (btnRulerTog) {
      btnRulerTog.onclick = () => {
        state.showRuler = !state.showRuler;
        refreshScaleComparator();
        syncDimensionStudioUI();
      };
    }
    document.querySelectorAll('.scale-obj-btn[data-scale-obj]').forEach((sb) => {
      sb.onclick = () => {
        state.scaleObject = sb.dataset.scaleObj || 'can';
        state._userPickedScaleObj = true;
        state.scaleRef = true;
        refreshScaleComparator();
      };
    });

    // Dimension Studio Popover Triggers & Live W/D/H mm Controls
    const hudDimsBtn = document.getElementById('hud-dims-trigger');
    if (hudDimsBtn) hudDimsBtn.onclick = () => toggleDimensionStudio();
    const btnDimHud = document.getElementById('btn-dim-hud');
    if (btnDimHud) btnDimHud.onclick = () => toggleDimensionStudio();
    const btnOpenDimFromScale = document.getElementById('btn-open-dim-studio');
    if (btnOpenDimFromScale) btnOpenDimFromScale.onclick = () => toggleDimensionStudio(true);
    const btnDimClose = document.getElementById('btn-dim-close');
    if (btnDimClose) btnDimClose.onclick = () => toggleDimensionStudio(false);
    const btnDimLock = document.getElementById('btn-dim-lock');
    if (btnDimLock) {
      btnDimLock.onclick = () => {
        state.dimLockRatio = !state.dimLockRatio;
        if (state.dimLockRatio) {
          state.scaleXMult = 1.0;
          state.scaleZMult = 1.0;
          if (avatarRoot) avatarRoot.scale.set(1, 1, 1);
          updateHudStats();
          refreshScaleComparator();
        }
        syncDimensionStudioUI();
        scheduleUndoPush();
      };
    }
    const inpDimW = document.getElementById('inp-dim-w');
    const inpDimD = document.getElementById('inp-dim-d');
    const inpDimH = document.getElementById('inp-dim-h');
    if (inpDimW) inpDimW.onchange = (e) => applyDimensionEdit('w', e.target.value);
    if (inpDimD) inpDimD.onchange = (e) => applyDimensionEdit('d', e.target.value);
    if (inpDimH) inpDimH.onchange = (e) => applyDimensionEdit('h', e.target.value);
    const slDimH = document.getElementById('sl-dim-height');
    if (slDimH) {
      slDimH.oninput = (e) => applyDimensionEdit('h', e.target.value);
    }
    document.querySelectorAll('.dim-preset-btn[data-dim-preset]').forEach((pb) => {
      pb.onclick = () => applyDimensionEdit('h', parseInt(pb.dataset.dimPreset, 10));
    });
    const btnDimRuler = document.getElementById('btn-dim-toggle-ruler');
    if (btnDimRuler) {
      btnDimRuler.onclick = () => {
        state.showRuler = !state.showRuler;
        refreshScaleComparator();
        syncDimensionStudioUI();
      };
    }
    const btnDimReset = document.getElementById('btn-dim-reset');
    if (btnDimReset) {
      btnDimReset.onclick = () => {
        state.heightMm = state.medallionMode ? 55 : (state.keychainMode ? 55 : 150);
        if (!state.medallionMode && !state.keychainMode) state.savedBodyHeightMm = 150;
        state.scaleXMult = 1.0;
        state.scaleZMult = 1.0;
        state.dimLockRatio = true;
        if (avatarRoot) avatarRoot.scale.set(1, 1, 1);
        syncHeightSliderUI();
        updateHudStats();
        refreshScaleComparator();
        if (state.printXray) refreshPrintXRayOverlay();
        scheduleUndoPush();
      };
    }
    document.getElementById('btn-reset-cam').onclick = frameCameraForCurrentMode;
    document.getElementById('btn-cam-face').onclick = () => {
      avatarRoot.rotation.y = 0;
      avatarRoot.updateMatrixWorld(true);
      const slot = getActiveSlot();
      const wp = new THREE.Vector3();
      if (slot.isCustomModel && !slot.customFace.enabled && !state.medallionMode) {
        const a = slot.customFace.autoAnchor || slot.customFace;
        slot.scalePivot.updateMatrixWorld(true);
        wp.set(a.x || 0, a.y || 1.42, a.z || 0.14).applyMatrix4(slot.scalePivot.matrixWorld);
      } else {
        slot.headSocketGroup.getWorldPosition(wp);
      }
      camera.position.set(wp.x + 0.05, wp.y + 0.03, wp.z + (state.medallionMode ? 0.65 : 0.88));
      controls.target.copy(wp); controls.update();
    };
    document.getElementById('btn-cam-profile').onclick = () => {
      avatarRoot.rotation.y = 0;
      avatarRoot.updateMatrixWorld(true);
      const slot = getActiveSlot();
      const wp = new THREE.Vector3();
      if (slot.isCustomModel && !slot.customFace.enabled && !state.medallionMode) {
        const a = slot.customFace.autoAnchor || slot.customFace;
        slot.scalePivot.updateMatrixWorld(true);
        wp.set(a.x || 0, a.y || 1.42, a.z || 0.14).applyMatrix4(slot.scalePivot.matrixWorld);
      } else {
        slot.headSocketGroup.getWorldPosition(wp);
      }
      camera.position.set(wp.x + (state.medallionMode ? 0.72 : 1.05), wp.y, wp.z + 0.04);
      controls.target.copy(wp); controls.update();
    };
    document.getElementById('btn-snapshot').onclick = () => {
      const wasRing = selectionRingMesh.visible;
      const wasGizmo = transformControls ? transformControls.visible : false;
      const wasXray = xrayOverlayGroup ? xrayOverlayGroup.visible : false;
      const wasScale = scaleRefGroup ? scaleRefGroup.visible : false;
      selectionRingMesh.visible = false;
      if (transformControls) transformControls.visible = false;
      if (xrayOverlayGroup) xrayOverlayGroup.visible = false;
      if (scaleRefGroup) scaleRefGroup.visible = false;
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
      // Viral brand watermark on Free PNG snapshots (automatically removed for Pro subscribers!)
      if (!window.isPremiumUser) {
        const wmH = Math.max(28, Math.round(out.height * 0.045));
        octx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        octx.fillRect(0, out.height - wmH, out.width, wmH);
        octx.fillStyle = '#38bdf8';
        octx.font = `700 ${Math.max(12, Math.round(wmH * 0.48))}px Outfit, system-ui, sans-serif`;
        octx.textAlign = 'right';
        octx.textBaseline = 'middle';
        octx.fillText('Created with Studios-Pro.com • Avatar 3D Studio', out.width - 14, out.height - wmH / 2);
      }
      const url = out.toDataURL('image/png');
      selectionRingMesh.visible = wasRing;
      if (transformControls) transformControls.visible = wasGizmo;
      if (xrayOverlayGroup) xrayOverlayGroup.visible = wasXray;
      if (scaleRefGroup) scaleRefGroup.visible = wasScale;
      const a = document.createElement('a');
      a.href = url; a.download = `avatar-3d-${getExportTag()}-${state.studioTheme}.png`; a.dataset.bypassed = 'true'; a.click();
      showToast('Studio Snapshot PNG saved!');
    };
    document.getElementById('btn-record-360').onclick = () => {
      if (recordState.active) { stop360VideoRecording(); return; }
      runWithPaywall(() => { start360VideoRecording(); return true; }, { format: 'video_360', forcePremium: true });
    };
    document.getElementById('btn-export-top').onclick = () => {
      document.querySelector('.tab-btn[data-tab="print"]').click();
      setMobilePane('right');
    };

    function captureSmallPaywallPreview() {
      try {
        renderer.render(scene, camera);
        const c = document.createElement('canvas');
        c.width = 160; c.height = 160;
        const cx = c.getContext('2d');
        cx.fillStyle = '#0f172a'; cx.fillRect(0, 0, 160, 160);
        const gl = renderer.domElement;
        const side = Math.min(gl.width, gl.height);
        const sx = (gl.width - side) * 0.5, sy = (gl.height - side) * 0.5;
        cx.drawImage(gl, sx, sy, side, side, 0, 0, 160, 160);
        return c.toDataURL('image/jpeg', 0.72);
      } catch (_) { return ''; }
    }

    // STUDIOS-PRO PAYWALL HELPER (Option A: 1 free standard STL with verified account; Multi-Color 3MF, Snap-Fit, Bundles & VIP models strictly PRO!)
    function runWithPaywall(actionFn, opts = {}) {
      if (typeof window.triggerStudiosProPaywall === 'function') {
        const forcePrem = !!opts.forcePremium || isProConfigurationSelected();
        const dims = (document.getElementById('hud-dims')?.textContent || '').trim();
        const wt = (document.getElementById('hud-weight')?.textContent || '').trim();
        const previewLabel = [dims, wt].filter(Boolean).join(' • ');
        const previewImage = !window.isPremiumUser ? captureSmallPaywallPreview() : '';
        window.triggerStudiosProPaywall(actionFn, forcePrem, {
          format: opts.format || 'model',
          previewImage,
          previewLabel
        });
      } else {
        actionFn();
      }
    }

    // Build exact real-scale (meters) temporary clone for AR Viewer so Google SceneViewer & iOS QuickLook show true physical cm!
    function buildRealScaleARGroup() {
      return withZeroedAvatarYaw(() => {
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
      });
    }

    const disposeTempExportGroup = (grp) => {
      if (!grp || grp === avatarRoot) return;
      grp.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    };

    const resolvePrimaryExportRoot = () => {
      if (state.bobbleheadMode && !state.medallionMode && !state.keychainMode && window.AvatarProV9 && typeof window.AvatarProV9.buildBobbleheadPlateGroup === 'function') {
        return {
          root: window.AvatarProV9.buildBobbleheadPlateGroup(avatarRoot, slots, state.squadCount, sharedBaseMat, sharedAccentMat),
          isTemp: true
        };
      }
      return { root: avatarRoot, isTemp: false };
    };

    // EXPORTS (OPTION A PAYWALL: 3MF AMS / Snap-Fit / Bundles / GLB / HTML strictly PRO; 1 Free STL Trial on Starter Models!)
    document.getElementById('btn-exp-3mf').onclick = () => runWithPaywall(async () => {
      let tempRoot = null;
      try {
        showToast(state.lang === 'fr' ? 'Génération du .3MF Bambu AMS étanche...' : 'Building watertight Bambu AMS .3MF...');
        const picked = resolvePrimaryExportRoot();
        if (picked.isTemp) tempRoot = picked.root;
        const thumbBytes = captureClean3MFThumbnailBytes();
        const res = await window.AvatarExporters.export3MF(picked.root, state.heightMm, `avatar-3d-${getExportTag()}-AMS.3mf`, {
          amsMaxSpools: state.amsMaxSpools || 16,
          layFlatMedallion: !!state.medallionMode,
          thumbnailPngBytes: thumbBytes,
          pbrFinishMode: state.pbrFinishMode || 'auto'
        });
        const extra = state.bobbleheadMode && !state.medallionMode && !state.keychainMode ? ' • 3-Part Bobblehead' : (state.medallionMode ? ' • Flat-Back Ready' : '');
        showToast(`Watertight .3MF ready: ${res.colors} AMS colors • ${res.openEdges} open edges${extra}!`);
        return true;
      } catch (err) { showToast('Export error: ' + err.message); return false; }
      finally { disposeTempExportGroup(tempRoot); }
    }, { format: '3mf_ams', forcePremium: true });

    const btnSnapFit = document.getElementById('btn-exp-snapfit');
    if (btnSnapFit) {
      btnSnapFit.onclick = () => runWithPaywall(async () => {
        let plateRoot = null;
        try {
          if (state.medallionMode) {
            showToast(state.lang === 'fr' ? 'Le Médaillon est déjà 1 pièce sans support — export .3MF plat...' : 'Medallion is already 1-piece zero-support — exporting flat .3MF...');
            const res = await window.AvatarExporters.export3MF(avatarRoot, state.heightMm, `avatar-3d-${getExportTag()}-AMS.3mf`, {
              amsMaxSpools: state.amsMaxSpools || 16,
              layFlatMedallion: true,
              thumbnailPngBytes: captureClean3MFThumbnailBytes()
            });
            showToast(`Watertight .3MF ready: ${res.colors} colors • ${res.openEdges} open edges!`);
            return true;
          }
          showToast(state.lang === 'fr' ? '🧩 Découpage Kit Zéro-Déchet Emboîtable (Corps + Tête + Cheveux)...' : '🧩 Building Zero-Waste Snap-Fit Kit (Body + Head + Hair w/ pins)...');
          plateRoot = window.AvatarProV9.buildSnapFitZeroWastePlateGroup(
            avatarRoot, slots, state.keychainMode ? 1 : state.squadCount, sharedBaseMat, sharedAccentMat
          );
          const res = await window.AvatarExporters.export3MF(plateRoot, state.heightMm, `avatar-3d-${getExportTag()}-SNAPFIT-ZERO-WASTE.3mf`, {
            amsMaxSpools: state.amsMaxSpools || 16,
            layFlatMedallion: false,
            thumbnailPngBytes: captureClean3MFThumbnailBytes()
          });
          showToast(state.lang === 'fr'
            ? `🧩 Kit Zéro-Déchet prêt : ${res.colors} couleurs • ${res.openEdges} open edges (0 purge AMS) !`
            : `🧩 Zero-Waste Snap-Fit .3MF ready: ${res.colors} colors • ${res.openEdges} open edges (0 AMS poop)!`);
          return true;
        } catch (err) { showToast('Snap-Fit export error: ' + err.message); return false; }
        finally { disposeTempExportGroup(plateRoot); }
      }, { format: '3mf_snapfit', forcePremium: true });
    }

    document.getElementById('btn-exp-stl').onclick = () => runWithPaywall(() => {
      let tempRoot = null;
      try {
        const picked = resolvePrimaryExportRoot();
        if (picked.isTemp) tempRoot = picked.root;
        const res = window.AvatarExporters.exportSTL(picked.root, state.heightMm, `avatar-3d-${getExportTag()}-${state.heightMm}mm.stl`, {
          layFlatMedallion: !!state.medallionMode
        });
        showToast(`Watertight .STL ready: ${res.triangles.toLocaleString()} tris • ${res.openEdges} open edges!`);
        return true;
      } catch (err) { showToast('Export error: ' + err.message); return false; }
      finally { disposeTempExportGroup(tempRoot); }
    }, { format: 'stl', forcePremium: false });
    document.getElementById('btn-exp-glb').onclick = () => runWithPaywall(async () => {
      try {
        const res = await window.AvatarExporters.exportGLB(avatarRoot, `avatar-3d-${getExportTag()}.glb`, state.heightMm);
        showToast(`Exported Color .GLB (${(res.bytes / 1024).toFixed(0)} KB)!`);
        return true;
      } catch (err) { showToast('Export error: ' + err.message); return false; }
    }, { format: 'glb', forcePremium: true });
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
    }, { format: 'html_3d', forcePremium: true });

    const btnSellerKit = document.getElementById('btn-exp-seller-kit');
    if (btnSellerKit) {
      btnSellerKit.onclick = () => runWithPaywall(async () => {
        try {
          showToast(state.lang === 'fr' ? '📸 Génération du Kit Vendeur HD (3 angles + fiche print)...' : '📸 Rendering Etsy / MakerWorld Seller Kit (3 HD angles + print specs)...');
          const wasRing = selectionRingMesh ? selectionRingMesh.visible : false;
          const wasGizmo = transformControls ? transformControls.visible : false;
          const wasXray = xrayOverlayGroup ? xrayOverlayGroup.visible : false;
          const wasScale = scaleRefGroup ? scaleRefGroup.visible : false;
          const res = await window.AvatarProV9.exportSellerMarketingKit({
            renderer, scene, camera, controls, avatarRoot,
            studioTheme: state.studioTheme,
            exportTag: getExportTag(),
            title: (state.plaqueText || 'AVATAR 3D').trim() || 'AVATAR 3D',
            dimsText: document.getElementById('hud-dims').textContent,
            weightText: document.getElementById('hud-weight').textContent,
            timeText: document.getElementById('hud-print-time').textContent,
            costText: document.getElementById('hud-print-cost').textContent,
            spoolStats: lastAmsBreakdown && lastAmsBreakdown.slotStats ? lastAmsBreakdown.slotStats : [],
            lang: state.lang,
            nfcEnabled: !!state.nfcPocket || state.medallionMagnet === 'nfc25',
            bobbleheadEnabled: !!state.bobbleheadMode && !state.medallionMode && !state.keychainMode,
            qrText: (state.qrCodeText || '').trim(),
            hideHelpersFn: () => {
              if (selectionRingMesh) selectionRingMesh.visible = false;
              if (transformControls) transformControls.visible = false;
              if (xrayOverlayGroup) xrayOverlayGroup.visible = false;
              if (scaleRefGroup) scaleRefGroup.visible = false;
            },
            restoreHelpersFn: () => {
              if (selectionRingMesh) selectionRingMesh.visible = wasRing;
              if (transformControls) transformControls.visible = wasGizmo;
              if (xrayOverlayGroup) xrayOverlayGroup.visible = wasXray;
              if (scaleRefGroup) scaleRefGroup.visible = wasScale;
            }
          });
          showToast(state.lang === 'fr'
            ? `📸 Kit Vendeur .ZIP sauvegardé (${(res.bytes / 1024).toFixed(0)} KB) !`
            : `📸 Seller Marketing Kit .ZIP saved (${(res.bytes / 1024).toFixed(0)} KB)!`);
          return true;
        } catch (err) { showToast('Seller Kit error: ' + err.message); return false; }
      }, { format: 'seller_kit', forcePremium: true });
    }

    // V10.0 PRO CREATOR ALL-IN-ONE BUNDLE (.ZIP: 3MF + STL + HTML + 3 HD PNGs + Specs)
    const btnCreatorBundle = document.getElementById('btn-exp-creator-bundle');
    if (btnCreatorBundle) {
      btnCreatorBundle.onclick = () => runWithPaywall(async () => {
        let tempRoot = null;
        try {
          showToast(state.lang === 'fr' ? '📦 Compilation du Pack Créateur Pro (.3MF + .STL + .HTML + 3 PNG)...' : '📦 Building Pro Creator Bundle (.3MF + .STL + .HTML + 3 HD PNGs)...');
          const picked = resolvePrimaryExportRoot();
          if (picked.isTemp) tempRoot = picked.root;
          const wasRing = selectionRingMesh ? selectionRingMesh.visible : false;
          const wasGizmo = transformControls ? transformControls.visible : false;
          const wasXray = xrayOverlayGroup ? xrayOverlayGroup.visible : false;
          const wasScale = scaleRefGroup ? scaleRefGroup.visible : false;
          const res = await window.AvatarProV9.exportProCreatorBundle({
            renderer, scene, camera, controls, avatarRoot,
            exportRoot: picked.root,
            studioTheme: state.studioTheme,
            exportTag: getExportTag(),
            title: (state.plaqueText || 'AVATAR 3D').trim() || 'AVATAR 3D',
            heightMm: state.heightMm,
            amsMaxSpools: state.amsMaxSpools || 16,
            layFlatMedallion: !!state.medallionMode,
            dimsText: document.getElementById('hud-dims').textContent,
            weightText: document.getElementById('hud-weight').textContent,
            timeText: document.getElementById('hud-print-time').textContent,
            costText: document.getElementById('hud-print-cost').textContent,
            spoolStats: lastAmsBreakdown && lastAmsBreakdown.slotStats ? lastAmsBreakdown.slotStats : [],
            lang: state.lang,
            nfcEnabled: !!state.nfcPocket || state.medallionMagnet === 'nfc25',
            bobbleheadEnabled: !!state.bobbleheadMode && !state.medallionMode && !state.keychainMode,
            qrText: (state.qrCodeText || '').trim(),
            hideHelpersFn: () => {
              if (selectionRingMesh) selectionRingMesh.visible = false;
              if (transformControls) transformControls.visible = false;
              if (xrayOverlayGroup) xrayOverlayGroup.visible = false;
              if (scaleRefGroup) scaleRefGroup.visible = false;
            },
            restoreHelpersFn: () => {
              if (selectionRingMesh) selectionRingMesh.visible = wasRing;
              if (transformControls) transformControls.visible = wasGizmo;
              if (xrayOverlayGroup) xrayOverlayGroup.visible = wasXray;
              if (scaleRefGroup) scaleRefGroup.visible = wasScale;
            }
          });
          showToast(state.lang === 'fr'
            ? `📦 Pack Créateur Pro prêt (${(res.bytes / 1024).toFixed(0)} KB — 7 fichiers inclus) !`
            : `📦 Pro Creator Bundle ready (${(res.bytes / 1024).toFixed(0)} KB — 7 files included)!`);
          return true;
        } catch (err) { showToast('Pro Bundle error: ' + err.message); return false; }
        finally { disposeTempExportGroup(tempRoot); }
      }, { format: 'creator_bundle', forcePremium: true });
    }

    // 1-CLICK HANDOFF TO MULTICOLOR 3MF PAINTER (In-Iframe handoff only; standalone NEVER bypasses .3MF paywall!)
    document.getElementById('btn-send-peinture').onclick = async () => {
      const inIframe = (window.parent && window.parent !== window);
      if (!inIframe) {
        runWithPaywall(async () => {
          let tempRoot = null;
          try {
            const fname = `avatar-3d-${getExportTag()}-AMS.3mf`;
            const picked = resolvePrimaryExportRoot();
            if (picked.isTemp) tempRoot = picked.root;
            const built = await window.AvatarExporters.build3MFBuffer(picked.root, state.heightMm, {
              amsMaxSpools: state.amsMaxSpools || 16,
              layFlatMedallion: !!state.medallionMode
            });
            const blob = new Blob([built.buffer], { type: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = fname; a.dataset.bypassed = 'true';
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            return true;
          } catch (err) { showToast('Peinture 3MF error: ' + err.message); return false; }
          finally { disposeTempExportGroup(tempRoot); }
        }, { format: '3mf_peinture', forcePremium: true });
        return;
      }
      let tempRoot = null;
      try {
        showToast(state.lang === 'fr' ? '🎨 Transfert vers Peinture 3MF Multicouleur...' : '🎨 Sending multi-color model to Peinture 3MF...');
        const fname = `avatar-3d-${getExportTag()}-AMS.3mf`;
        const picked = resolvePrimaryExportRoot();
        if (picked.isTemp) tempRoot = picked.root;
        const built = await window.AvatarExporters.build3MFBuffer(picked.root, state.heightMm, {
          amsMaxSpools: state.amsMaxSpools || 16,
          layFlatMedallion: !!state.medallionMode
        });
        const palettePayload = built.palette.map((p, idx) => ({
          name: p.name || `AMS_${idx + 1}`,
          color: p.color
        }));
        if (typeof window.studiosProPostToHost === 'function') {
          window.studiosProPostToHost({
            type: 'OPEN_PAINTER_WITH_FILE',
            payload: { buffer: built.buffer, filename: fname, palette: palettePayload }
          });
        }
      } catch (err) { showToast('Peinture 3MF error: ' + err.message); }
      finally { disposeTempExportGroup(tempRoot); }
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
        const res = await window.AvatarExporters.exportGLB(avatarRoot, `avatar-3d-${getExportTag()}-AR.glb`, state.heightMm);
        showToast(state.lang === 'fr'
          ? `📱 .GLB AR prêt (${(res.bytes / 1024).toFixed(0)} KB) — prêt pour AR Viewer !`
          : `📱 AR-ready .GLB saved (${(res.bytes / 1024).toFixed(0)} KB) — ready for AR Viewer!`);
      } catch (err) { showToast('AR export error: ' + err.message); }
    };

    // ==================== V12.0 SCULPT/PAINT, AMS SPOOL RACK, Z-SLICE, AO WASH, TIMELAPSE & LIVE MIRROR ====================
    document.querySelectorAll('[data-sp-tool]').forEach((b) => {
      b.onclick = () => setActiveSculptTool(b.dataset.spTool);
    });
    const slBrushSz = document.getElementById('sl-brush-size');
    if (slBrushSz) slBrushSz.oninput = () => { state.sculptBrushSize = parseFloat(slBrushSz.value) || 0.045; };
    const colBrush = document.getElementById('col-brush-paint');
    if (colBrush) colBrush.oninput = () => { state.sculptBrushColor = colBrush.value; };
    const btnSym = document.getElementById('btn-sculpt-sym');
    if (btnSym) {
      btnSym.onclick = () => {
        state.sculptSymmetry = !state.sculptSymmetry;
        btnSym.classList.toggle('active', state.sculptSymmetry);
      };
    }
    const doClearPaint = () => {
      if (!window.AvatarAmsLab) return;
      const n = window.AvatarAmsLab.clearAllPaintOverlays(avatarRoot);
      scheduleAmsBreakdownUpdate(true);
      showToast(state.lang === 'fr' ? `🧹 Peinture / Lavis effacé (${n} zones)` : `🧹 Paint / AO overlay cleared (${n} meshes)`);
    };
    const btnClrPaint = document.getElementById('btn-clear-paint');
    if (btnClrPaint) btnClrPaint.onclick = doClearPaint;
    const btnClrPaintPanel = document.getElementById('btn-clear-paint-panel');
    if (btnClrPaintPanel) btnClrPaintPanel.onclick = doClearPaint;

    const btnResetSc = document.getElementById('btn-reset-sculpt');
    if (btnResetSc) {
      btnResetSc.onclick = () => {
        if (!window.AvatarSculptPaint) return;
        window.AvatarSculptPaint.resetMeshSculptStrokes(avatarRoot);
        resculptActiveSlotLive();
        showToast(state.lang === 'fr' ? '↺ Retouches sculpture réinitialisées' : '↺ Sculpt brush strokes reset');
      };
    }
    const btnTogglePaint = document.getElementById('btn-toggle-paint-bar');
    if (btnTogglePaint) {
      btnTogglePaint.onclick = () => {
        state.paintBarOpen = !state.paintBarOpen;
        const bar = document.getElementById('sculpt-tool-bar');
        if (bar) bar.style.display = state.paintBarOpen ? 'flex' : 'none';
        if (state.paintBarOpen) setActiveSculptTool('paint_ams');
        else setActiveSculptTool('orbit');
      };
    }

    // Z-Slice Interactive Cross-Section Scrubber
    const slZSlice = document.getElementById('sl-zslice');
    if (slZSlice) {
      slZSlice.oninput = () => {
        state.zSliceRatio = parseFloat(slZSlice.value) || 1.0;
        if (window.AvatarAmsLab) {
          window.AvatarAmsLab.applyZSliceToAvatar(state.zSliceRatio, avatarRoot, scene, renderer, document.getElementById('zslice-label'), state.layerHeightMm, state.heightMm);
          const sc = document.getElementById('zslice-spectrum');
          if (sc && lastAmsAnalysis) window.AvatarAmsLab.renderZSwapSpectrum(sc, lastAmsAnalysis, state.zSliceRatio);
        }
      };
    }
    const btnZReset = document.getElementById('btn-zslice-reset');
    if (btnZReset) {
      btnZReset.onclick = () => {
        state.zSliceRatio = 1.0;
        if (slZSlice) slZSlice.value = 1.0;
        if (window.AvatarAmsLab) {
          window.AvatarAmsLab.applyZSliceToAvatar(1.0, avatarRoot, scene, renderer, document.getElementById('zslice-label'), state.layerHeightMm, state.heightMm);
          const sc = document.getElementById('zslice-spectrum');
          if (sc && lastAmsAnalysis) window.AvatarAmsLab.renderZSwapSpectrum(sc, lastAmsAnalysis, 1.0);
        }
      };
    }

    // Crevice AO Wash 1-Clic + PBR Finish + Layer Height + Zero-Poop Shortcut
    bindSlider('sl-ao-wash', 'val-ao-wash', (v) => `${Math.round(v)}%`, () => {});
    const btnAoWash = document.getElementById('btn-apply-ao-wash');
    if (btnAoWash) {
      btnAoWash.onclick = () => {
        if (!window.AvatarAmsLab) return;
        const sens = (parseFloat(document.getElementById('sl-ao-wash')?.value || '44') || 44) / 100;
        const hex = document.getElementById('col-ao-wash')?.value || '#14171c';
        const painted = window.AvatarAmsLab.applyCreviceWashToAvatar(avatarRoot, hex, sens);
        scheduleAmsBreakdownUpdate(true);
        scheduleUndoPush();
        showToast(state.lang === 'fr'
          ? `🌑 Lavis AO Creux appliqué (${painted.toLocaleString()} faces) !`
          : `🌑 Crevice AO Wash applied (${painted.toLocaleString()} faces)!`);
      };
    }
    const selPbr = document.getElementById('sel-pbr-finish');
    if (selPbr) {
      selPbr.onchange = () => {
        state.pbrFinishMode = selPbr.value || 'auto';
        applyColorsAndViewMode();
      };
    }
    const selLH = document.getElementById('sel-layer-height');
    if (selLH) {
      selLH.onchange = () => {
        state.layerHeightMm = parseFloat(selLH.value) || 0.16;
        scheduleAmsLabUpdate(true);
      };
    }
    const btnZeroPoop = document.getElementById('btn-zero-poop-split');
    if (btnZeroPoop) btnZeroPoop.onclick = () => { document.getElementById('btn-exp-snapfit')?.click(); };

    // Merge Close Colors (Delta E < 12) + Shared Spool Rack Modal
    const renderSpoolRackGrid = () => {
      const grid = document.getElementById('spool-rack-grid');
      if (!grid || !window.AvatarAmsLab) return;
      window.AvatarAmsLab.loadSpoolRack();
      const q = (document.getElementById('inp-spool-search')?.value || '').trim().toLowerCase();
      const all = window.AvatarAmsLab.getAllSpools();
      const list = q ? all.filter((s) => s.name.toLowerCase().includes(q) || s.type.toLowerCase().includes(q)) : all;
      grid.innerHTML = '';
      list.slice(0, 120).forEach((sp) => {
        const owned = window.AvatarAmsLab.isSpoolOwned(sp.id);
        const card = document.createElement('div');
        card.className = 'spool-item' + (owned ? ' owned' : '');
        card.innerHTML = `
          <div class="spool-swatch-top"><span class="spool-dot" style="background:${sp.hex}"></span><span>${sp.shortName}</span></div>
          <div class="spool-meta"><span>${sp.brand} • ${sp.type}</span><span>TD ${sp.td}</span></div>
          <div class="spool-meta"><button type="button" class="sculpt-mini-btn sp-own-btn">${owned ? '✅ In Rack' : '+ Own'}</button><button type="button" class="sculpt-mini-btn sp-use-btn">Apply</button></div>`;
        card.querySelector('.sp-own-btn').onclick = (ev) => {
          ev.stopPropagation();
          window.AvatarAmsLab.toggleOwnedSpool(sp.id);
          renderSpoolRackGrid();
        };
        card.querySelector('.sp-use-btn').onclick = (ev) => {
          ev.stopPropagation();
          const zone = document.getElementById('sel-spool-zone')?.value || 'costume';
          const slot = getActiveSlot();
          if (slot && slot.colors) {
            slot.colors[zone] = sp.hex.toLowerCase();
            if (zone === 'skin') slot.skinTintActive = true;
            syncColorInputs();
            applyColorsAndViewMode();
            scheduleAmsBreakdownUpdate(true);
            showToast(`🧵 ${sp.name} → ${zone}`);
          }
        };
        grid.appendChild(card);
      });
    };

    const runMatchRack = () => {
      if (!window.AvatarAmsLab) return;
      window.AvatarAmsLab.loadSpoolRack();
      const slot = getActiveSlot();
      if (!slot) return;
      const onlyOwned = window.AvatarAmsLab.getOwnedSpools().length > 0;
      const zones = ['costume', 'secondary', 'accent', 'skin', 'hair', 'base', 'plaque'];
      zones.forEach((z) => {
        const hit = window.AvatarAmsLab.findNearestSpool(slot.colors[z], onlyOwned);
        if (hit && hit.spool) slot.colors[z] = hit.spool.hex.toLowerCase();
      });
      slot.skinTintActive = true;
      syncColorInputs();
      applyColorsAndViewMode();
      scheduleAmsBreakdownUpdate(true);
      showToast(state.lang === 'fr'
        ? `🎯 Couleurs associées (${onlyOwned ? 'Mes Bobines' : 'Catalogue Bambu/Poly'}) !`
        : `🎯 Avatar matched to ${onlyOwned ? 'My Spool Rack' : 'Bambu/Poly Catalog'}!`);
    };

    const btnOpenRack = document.getElementById('btn-open-spool-rack');
    if (btnOpenRack) btnOpenRack.onclick = () => { renderSpoolRackGrid(); document.getElementById('spool-rack-modal')?.classList.add('open'); };
    const btnCloseRack = document.getElementById('btn-close-spool-rack');
    if (btnCloseRack) btnCloseRack.onclick = () => { document.getElementById('spool-rack-modal')?.classList.remove('open'); };
    const inpSpSearch = document.getElementById('inp-spool-search');
    if (inpSpSearch) inpSpSearch.oninput = renderSpoolRackGrid;
    const btnAddSp = document.getElementById('btn-add-custom-spool');
    if (btnAddSp) {
      btnAddSp.onclick = () => {
        if (!window.AvatarAmsLab) return;
        const name = (document.getElementById('inp-custom-spool-name')?.value || 'Custom PLA').trim();
        const hex = document.getElementById('col-custom-spool')?.value || '#b15533';
        window.AvatarAmsLab.addCustomSpool('Custom', name, hex);
        renderSpoolRackGrid();
      };
    }
    const btnMatchSp = document.getElementById('btn-match-spools');
    if (btnMatchSp) btnMatchSp.onclick = runMatchRack;
    const btnRackMatchAll = document.getElementById('btn-rack-match-all');
    if (btnRackMatchAll) btnRackMatchAll.onclick = runMatchRack;

    const btnMergeDE = document.getElementById('btn-merge-de');
    if (btnMergeDE) {
      btnMergeDE.onclick = () => {
        if (!window.AvatarAmsLab) return;
        const s = getActiveSlot();
        if (!s) return;
        const keys = ['costume', 'secondary', 'accent', 'hair', 'base', 'plaque'];
        let merged = 0;
        for (let i = 0; i < keys.length; i++) {
          for (let j = i + 1; j < keys.length; j++) {
            const cA = s.colors[keys[i]], cB = s.colors[keys[j]];
            if (cA && cB && cA !== cB && window.AvatarAmsLab.labDeltaE(cA, cB) < 14) {
              s.colors[keys[j]] = cA;
              merged++;
            }
          }
        }
        syncColorInputs();
        applyColorsAndViewMode();
        scheduleAmsBreakdownUpdate(true);
        showToast(state.lang === 'fr'
          ? (merged ? `🔗 ${merged} couleur(s) proches fusionnées (ΔE<14) !` : '✅ Palette déjà optimisée (couleurs distinctes)')
          : (merged ? `🔗 Merged ${merged} close color(s) (ΔE<14)!` : '✅ Colors already well separated!'));
      };
    }

    // AMS Layer-by-Layer Construction Time-Lapse Modal (Photo 3 Feature)
    const openTimelapseUI = () => {
      const analysis = refreshAmsLabTelemetry();
      const statsEl = document.getElementById('timelapse-preview-stats');
      if (statsEl && analysis) {
        statsEl.innerHTML = state.lang === 'fr'
          ? `<b>${analysis.layerCount} couches</b> (${analysis.layerH}mm) • <b>${analysis.usedSlots.length} bobines AMS</b> • <b>${analysis.totalSwaps} changements</b> • Durée : <b>7.5s</b>`
          : `<b>${analysis.layerCount} layers</b> (${analysis.layerH}mm) • <b>${analysis.usedSlots.length} AMS spools</b> • <b>${analysis.totalSwaps} swaps</b> • Duration: <b>7.5s</b>`;
      }
      document.getElementById('timelapse-modal')?.classList.add('open');
    };
    const btnTlTop = document.getElementById('btn-timelapse');
    if (btnTlTop) btnTlTop.onclick = openTimelapseUI;
    const btnTlExp = document.getElementById('btn-exp-timelapse');
    if (btnTlExp) btnTlExp.onclick = openTimelapseUI;

    const closeTimelapseUI = () => {
      if (window.AvatarAmsTimelapse) window.AvatarAmsTimelapse.cancelRecording();
      document.getElementById('timelapse-modal')?.classList.remove('open');
    };
    const btnTlX = document.getElementById('btn-close-timelapse');
    if (btnTlX) btnTlX.onclick = closeTimelapseUI;
    const btnTlCancel = document.getElementById('btn-tl-cancel');
    if (btnTlCancel) btnTlCancel.onclick = closeTimelapseUI;

    const runTlAspect = (aspect) => {
      const analysis = refreshAmsLabTelemetry();
      if (!analysis || !window.AvatarAmsTimelapse) return;
      const hideHelpersFn = () => {
        if (selectionRingMesh) selectionRingMesh.visible = false;
        if (transformControls) { transformControls.visible = false; transformControls.enabled = false; }
        if (xrayOverlayGroup) xrayOverlayGroup.visible = false;
        if (scaleRefGroup) scaleRefGroup.visible = false;
        const zw = document.getElementById('zslice-widget');
        if (zw) zw.dataset.wasDisp = zw.style.display;
      };
      const restoreHelpersFn = () => {
        if (xrayOverlayGroup) xrayOverlayGroup.visible = true;
        if (scaleRefGroup) scaleRefGroup.visible = true;
        updateSelectionRing();
        syncCustomGizmo();
      };
      window.AvatarAmsTimelapse.startTimelapseRecording(aspect, {
        renderer, scene, camera, controls, avatarRoot, analysis,
        lang: state.lang,
        hideHelpersFn, restoreHelpersFn,
        progressEl: document.getElementById('timelapse-progress-bar'),
        statusEl: document.getElementById('timelapse-status-text'),
        isPro: !!(window.isPremiumUser || window.isStudiosProPremium?.()),
        onDone: (blob, filename) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = filename; a.dataset.bypassed = 'true';
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          document.getElementById('timelapse-modal')?.classList.remove('open');
          showToast(state.lang === 'fr' ? `🎬 Time-Lapse AMS (${aspect}) téléchargé !` : `🎬 AMS Time-Lapse (${aspect}) downloaded!`);
        },
        onError: (msg) => showToast(msg)
      });
    };
    const btnTl9 = document.getElementById('btn-tl-9x16');
    if (btnTl9) btnTl9.onclick = () => runTlAspect('9:16');
    const btnTl1 = document.getElementById('btn-tl-1x1');
    if (btnTl1) btnTl1.onclick = () => runTlAspect('1:1');

    // Webcam Live Facial Mirror Puppeteer (Phase 4)
    const btnMirrorLive = document.getElementById('btn-webcam-mirror');
    if (btnMirrorLive) {
      btnMirrorLive.onclick = () => {
        if (!window.AvatarSculptPaint) return;
        const vid = document.getElementById('webcam-video');
        const stEl = document.getElementById('webcam-mirror-status');
        if (window.AvatarSculptPaint.isMirrorActive()) {
          window.AvatarSculptPaint.stopWebcamLiveMirror();
          btnMirrorLive.classList.remove('active');
          if (stEl) stEl.textContent = '';
          return;
        }
        btnMirrorLive.classList.add('active');
        window.AvatarSculptPaint.startWebcamLiveMirror(vid, (pose) => {
          const s = getActiveSlot();
          if (!s) return;
          s.headYaw = pose.yaw;
          s.headTilt = pose.pitch;
          s.headRoll = pose.roll;
          if (pose.expression !== s.expression) {
            s.expression = pose.expression;
            resculptActiveSlotLive();
          } else {
            updateHeadTransformForSlot(s);
          }
          syncHeadFitterSlidersUI();
        }, (txt) => { if (stEl) stEl.textContent = txt; });
      };
    }
  }

  window.setAvatarStudioLang = function (nextLang) {
    if (nextLang !== 'fr' && nextLang !== 'en') return;
    if (state.lang === nextLang) return;
    state.lang = nextLang;
    if (slots.length > 0) applyI18n();
  };

  async function init() {
    const qLang = new URLSearchParams(window.location.search).get('lang');
    if (qLang === 'fr' || qLang === 'en') state.lang = qLang;
    setMobilePane('viewport');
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
    window.AvatarStudioReady = true;
  }

  window.addEventListener('DOMContentLoaded', init);
})();
