/**
 * PolyMorph 3D Studio - Three.js WebGL 3D Studio Viewport
 */
class Viewer3D {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.currentModel = null;
    this.wireframeOverlayMesh = null;
    this.renderMode = 'shaded'; // 'shaded', 'wireframe', 'matcap', 'normals', 'xray', 'litho'
    this.isTurntable = false;
    this.isSlicing = false;
    this.slicingOffset = 0;
    this.clippingPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);

    this.init();
  }

  init() {
    // 1. Scene & Renderer
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0e14);

    const parent = this.canvas.parentElement;
    let w = (parent && parent.clientWidth > 0) ? parent.clientWidth : window.innerWidth;
    let h = (parent && parent.clientHeight > 0) ? parent.clientHeight : (window.innerHeight - 56);
    if (w <= 0) w = 360;
    if (h <= 0) h = 500;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: true
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;

    // 2. Camera & OrbitControls
    const aspect = w / h;
    this.camera = new THREE.PerspectiveCamera(45, (isFinite(aspect) && aspect > 0) ? aspect : (16 / 9), 0.1, 25000);
    this.camera.position.set(60, 50, 80);

    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxDistance = 12000;
    this.controls.minDistance = 2;

    // 3. Grid & Ground
    this.grid = new THREE.GridHelper(120, 24, 0x00f0ff, 0x242d3d);
    this.grid.position.y = -0.01;
    this.scene.add(this.grid);

    // 4. Lighting System & Procedural HDR Studio Softbox IBL (PMREM)
    this.lightsGroup = new THREE.Group();
    this.scene.add(this.lightsGroup);
    this._envRT = null;
    this.setupEnvironmentIBL('studio');
    this.setupLighting('studio');

    // 5. Backlit lamp for Lithophane simulation (calibrated optical backlight + temperature control)
    this.lithoLight = new THREE.PointLight(0xfff0dd, 3.2, 260);
    this.lithoLight.position.set(0, 30, -35);
    this.lithoLight.visible = false;
    this.scene.add(this.lithoLight);
    this.lithoFillLight = new THREE.PointLight(0xffe7c2, 1.4, 240);
    this.lithoFillLight.position.set(0, 30, 45);
    this.lithoFillLight.visible = false;
    this.scene.add(this.lithoFillLight);

    // 6. Matcap & Shader materials
    this.setupSpecialMaterials();

    // 7. Event Listeners & ResizeObserver
    window.addEventListener('resize', () => this.onWindowResize());
    window.addEventListener('orientationchange', () => {
      setTimeout(() => this.onWindowResize(), 150);
    });

    if (window.ResizeObserver && this.canvas.parentElement) {
      try {
        const ro = new ResizeObserver(() => this.onWindowResize());
        ro.observe(this.canvas.parentElement);
      } catch (_) {}
    }

    // 8. Animation Loop
    this.animate();
  }

  /**
   * Builds a zero-dependency procedural HDR Jewelry & Sculpture Studio Softbox IBL
   * via THREE.PMREMGenerator so high-metalness gold, silver, rose gold, bronze & titanium
   * render with photorealistic specular reflections instead of black faces!
   */
  setupEnvironmentIBL(preset = 'studio') {
    if (!this.renderer || typeof THREE.PMREMGenerator !== 'function') return;
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();
      const envScene = new THREE.Scene();

      // Base studio cyclorama enclosure
      const bgHex = preset === 'cyber' ? 0x0b1024 : (preset === 'warm' ? 0x1e150e : (preset === 'dark' ? 0x090b10 : 0x141926));
      envScene.background = new THREE.Color(bgHex);

      const addSoftbox = (colorHex, intensity, w, h, pos, rot) => {
        const col = new THREE.Color(colorHex).multiplyScalar(intensity);
        const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        panel.position.set(pos[0], pos[1], pos[2]);
        if (rot) panel.rotation.set(rot[0], rot[1], rot[2]);
        envScene.add(panel);
      };

      const keyHex = preset === 'cyber' ? 0x38f2ff : (preset === 'warm' ? 0xffe4b5 : (preset === 'sky' ? 0xf4f9ff : 0xfffaf0));
      const fillHex = preset === 'cyber' ? 0xff2a9d : (preset === 'warm' ? 0xffa852 : (preset === 'sky' ? 0x8bc6ff : 0xdbeafe));
      const rimHex = preset === 'cyber' ? 0x8b5cf6 : (preset === 'warm' ? 0xffd27d : 0xfff4d6);
      const mult = preset === 'dark' ? 0.55 : 1.0;

      // Overhead warm museum/jewelry key softbox
      addSoftbox(keyHex, 3.2 * mult, 22, 16, [0, 14, 4], [Math.PI / 2, 0, 0]);
      // Front-right hero reflection card (makes gold/silver medallions gleam directly toward camera!)
      addSoftbox(keyHex, 2.8 * mult, 16, 12, [13, 7, 14], [0.25, -0.75, 0]);
      // Front-left cool silk reflector fill panel
      addSoftbox(fillHex, 2.0 * mult, 16, 12, [-14, 5, 12], [0.15, 0.85, 0]);
      // Side rim strips for crisp engraved-bevel contrast
      addSoftbox(rimHex, 2.5 * mult, 14, 5, [15, 2, -6], [0, -Math.PI * 0.65, 0]);
      addSoftbox(fillHex, 1.8 * mult, 14, 5, [-15, 3, -7], [0, Math.PI * 0.65, 0]);
      // Soft dark studio table bounce (keeps gold underside warm instead of pitch black)
      addSoftbox(preset === 'warm' ? 0x5c3d22 : 0x334155, 0.85 * mult, 28, 28, [0, -12, 0], [-Math.PI / 2, 0, 0]);

      const rt = pmrem.fromScene(envScene, 0.04);
      if (this._envRT) this._envRT.dispose();
      this._envRT = rt;
      this.scene.environment = rt.texture;

      // Clean up temporary geometry/materials
      envScene.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
      pmrem.dispose();
    } catch (err) {
      console.warn('Viewer3D IBL fallback:', err);
    }
  }

  /**
   * Configures live backlit LED lamp color temperature for Lithophane preview
   * @param {'warm'|'neutral'|'cool'|'amber'} temp
   */
  setLithoBacklight(temp = 'warm') {
    const map = {
      warm: 0xffd6a0,
      amber: 0xffae52,
      neutral: 0xfff8ee,
      cool: 0xdff2ff
    };
    const hex = map[temp] || map.warm;
    if (this.lithoLight) this.lithoLight.color.setHex(hex);
    if (this.lithoFillLight) this.lithoFillLight.color.setHex(hex);
    this.setRenderMode('litho');
  }

  setupLighting(preset = 'studio') {
    this.currentLightingPreset = preset || 'studio';
    this.scene.background = new THREE.Color(0x0c0e14);
    this.setupEnvironmentIBL(this.currentLightingPreset);
    // Clear existing lights
    while (this.lightsGroup.children.length > 0) {
      this.lightsGroup.remove(this.lightsGroup.children[0]);
    }

    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    this.lightsGroup.add(ambient);

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.45);
    this.lightsGroup.add(hemi);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.35);
    dirLight1.position.set(55, 85, 65);
    dirLight1.castShadow = true;
    this.lightsGroup.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xe0ecff, 0.55);
    dirLight2.position.set(-60, 45, 35);
    this.lightsGroup.add(dirLight2);

    const rimLight = new THREE.DirectionalLight(0xfff1d6, 0.45);
    rimLight.position.set(0, 50, -70);
    this.lightsGroup.add(rimLight);

    if (preset === 'cyber') {
      dirLight1.color.setHex(0x00f0ff);
      dirLight2.color.setHex(0xff007f);
      ambient.color.setHex(0x1a1a3a);
    } else if (preset === 'warm') {
      dirLight1.color.setHex(0xffecc4);
      dirLight2.color.setHex(0xd47a28);
      ambient.color.setHex(0x3a2818);
    } else if (preset === 'sky') {
      dirLight1.color.setHex(0xfcfcff);
      dirLight2.color.setHex(0x90c5ff);
      ambient.color.setHex(0x283b54);
    } else if (preset === 'dark') {
      dirLight1.intensity = 0.6;
      dirLight2.intensity = 0.25;
      ambient.intensity = 0.2;
    }
  }

  /**
   * Coordinated Astronomical Sun & Night Mode lighting for GIS Terrain Studio
   * Replaces studio lights cleanly (zero double-exposure) and configures a crisp 2048px terrain shadow map.
   */
  setTerrainLighting({ hour = 12, nightMode = false, lat = 45, dayOfYear = 172 } = {}) {
    while (this.lightsGroup.children.length > 0) {
      this.lightsGroup.remove(this.lightsGroup.children[0]);
    }

    const h = Math.max(5.5, Math.min(20.5, Number(hour) || 12));
    const dist = 240;
    let sx, sy, sz;

    if (window.__terrainInnovations && typeof window.__terrainInnovations.computeAstronomicalSunVector === 'function') {
      const sv = window.__terrainInnovations.computeAstronomicalSunVector(lat, dayOfYear, h);
      sx = sv.x * dist;
      sy = Math.max(20, sv.y * dist);
      sz = sv.z * dist;
    } else {
      const dayFrac = Math.max(0.02, Math.min(0.98, (h - 6) / 12));
      const hemiSign = (Number(lat) < 0) ? -1 : 1;
      const sunElev = Math.sin(dayFrac * Math.PI) * (Math.PI * 0.38) + 0.14;
      const eastWest = Math.cos(dayFrac * Math.PI);
      sx = eastWest * Math.cos(sunElev) * dist;
      sy = Math.max(22, Math.sin(sunElev) * dist);
      sz = hemiSign * Math.sin(dayFrac * Math.PI) * Math.cos(sunElev) * dist * 0.72;
    }

    if (nightMode) {
      this.scene.background = new THREE.Color(0x040812);
      const moon = new THREE.DirectionalLight(0x7dd3fc, 0.55);
      moon.position.set(-90, 140, -80);
      moon.castShadow = true;
      moon.shadow.mapSize.set(2048, 2048);
      moon.shadow.camera.left = -135;
      moon.shadow.camera.right = 135;
      moon.shadow.camera.top = 135;
      moon.shadow.camera.bottom = -135;
      moon.shadow.camera.near = 10;
      moon.shadow.camera.far = 520;
      moon.shadow.bias = -0.0005;
      moon.shadow.normalBias = 0.08;
      this.lightsGroup.add(moon);

      const nightHemi = new THREE.HemisphereLight(0x1e3a8a, 0x050914, 0.35);
      this.lightsGroup.add(nightHemi);
    } else {
      const isGolden = (h < 8.2 || h > 17.3);
      const isWarm = (h < 10.0 || h > 15.5);
      this.scene.background = new THREE.Color(isGolden ? 0x10101c : 0x0c0e14);

      const sunColor = isGolden ? 0xff9d47 : (isWarm ? 0xffe6bd : 0xfffaf0);
      const sunIntensity = isGolden ? 1.55 : (isWarm ? 1.45 : 1.35);

      const sun = new THREE.DirectionalLight(sunColor, sunIntensity);
      sun.position.set(sx, sy, sz);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.left = -140;
      sun.shadow.camera.right = 140;
      sun.shadow.camera.top = 140;
      sun.shadow.camera.bottom = -140;
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 560;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.08;
      this.lightsGroup.add(sun);

      const skyColor = isGolden ? 0x6366f1 : 0xbfe0ff;
      const groundColor = isGolden ? 0x3b2314 : 0x1e293b;
      const hemi = new THREE.HemisphereLight(skyColor, groundColor, isGolden ? 0.55 : 0.48);
      this.lightsGroup.add(hemi);

      const fill = new THREE.DirectionalLight(0x93c5fd, 0.25);
      fill.position.set(-sx * 0.6, 70, -sz * 0.6);
      this.lightsGroup.add(fill);
    }
  }

  restoreStudioLighting() {
    this.setupLighting(this.currentLightingPreset || 'studio');
  }

  setupSpecialMaterials() {
    this.normalMaterial = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });

    this.xrayMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.35,
      roughness: 0.1,
      transmission: 0.9,
      thickness: 1.2,
      side: THREE.DoubleSide
    });

    this.matcapMaterial = new THREE.MeshStandardMaterial({
      color: 0xb0b8c4,
      roughness: 0.25,
      metalness: 0.6,
      side: THREE.DoubleSide
    });
  }

  _collectUsedResources(root, targetSet = new Set()) {
    if (!root) return targetSet;
    root.traverse((c) => {
      if (c.geometry) targetSet.add(c.geometry);
      if (c.material) {
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        mats.forEach((m) => {
          if (!m) return;
          targetSet.add(m);
          ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap'].forEach((k) => {
            if (m[k]) targetSet.add(m[k]);
          });
        });
      }
      if (c.userData && c.userData.originalMaterial) {
        const om = Array.isArray(c.userData.originalMaterial) ? c.userData.originalMaterial : [c.userData.originalMaterial];
        om.forEach((m) => { if (m) targetSet.add(m); });
      }
    });
    return targetSet;
  }

  _disposeUnusedObject(root, keepObjects = []) {
    if (!root) return;
    const keep = new Set();
    keepObjects.forEach((obj) => this._collectUsedResources(obj, keep));
    const disposed = new Set();
    root.traverse((c) => {
      if (c.geometry && !keep.has(c.geometry) && !disposed.has(c.geometry)) {
        disposed.add(c.geometry);
        c.geometry.dispose();
      }
      if (c.material) {
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        mats.forEach((m) => {
          if (!m || keep.has(m) || disposed.has(m)) return;
          ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap'].forEach((k) => {
            if (m[k] && !keep.has(m[k]) && !disposed.has(m[k])) {
              disposed.add(m[k]);
              m[k].dispose();
            }
          });
          disposed.add(m);
          m.dispose();
        });
      }
    });
  }

  setModel(object3D, options = {}) {
    const prevModel = this.currentModel;
    if (prevModel) {
      this.scene.remove(prevModel);
      if (prevModel !== object3D) {
        const backup = (typeof window !== 'undefined' && window.__polymorphOriginalBackup) ? window.__polymorphOriginalBackup : null;
        this._disposeUnusedObject(prevModel, [object3D, backup]);
      }
    }
    if (this.wireframeOverlayMesh) {
      this.scene.remove(this.wireframeOverlayMesh);
      this._disposeUnusedObject(this.wireframeOverlayMesh, []);
      this.wireframeOverlayMesh = null;
    }

    this.currentModel = object3D;
    this.scene.add(this.currentModel);

    // Save original materials
    this.currentModel.traverse((child) => {
      if (child.isMesh) {
        if (!child.userData.originalMaterial) {
          child.userData.originalMaterial = child.material;
        }
        if (child.userData.castShadow !== false) child.castShadow = true;
        if (child.userData.receiveShadow !== false) child.receiveShadow = true;
      }
    });

    // Auto-frame camera unless caller explicitly preserves current orbit view (e.g. live terrain slider tweaks)
    if (!options.preserveCamera) {
      this.fitCameraToModel();
    } else {
      const box = new THREE.Box3().setFromObject(this.currentModel);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      this.modelHeight = size.y || 50;
      this.modelCenterY = center.y;
      if (!this.isSlicing) {
        this.clippingPlane.constant = this.modelCenterY + this.modelHeight;
      }
    }
    this.applyRenderMode();
  }

  fitCameraToModel() {
    if (!this.currentModel) return;

    this.currentModel.updateMatrixWorld(true);
    const fullBox = new THREE.Box3().setFromObject(this.currentModel);
    const fullSize = new THREE.Vector3();
    fullBox.getSize(fullSize);
    const fullCenter = new THREE.Vector3();
    fullBox.getCenter(fullCenter);

    const fullMaxDim = Math.max(fullSize.x, fullSize.y, fullSize.z) || 30;

    // Dynamically expand camera near/far & orbit limits so large architectural 1:1 scenes NEVER clip!
    this.camera.near = Math.max(0.1, fullMaxDim * 0.0005);
    this.camera.far = Math.max(25000, fullMaxDim * 15);
    this.camera.updateProjectionMatrix();
    this.controls.maxDistance = Math.max(6000, fullMaxDim * 4.5);
    this.controls.minDistance = Math.max(2, fullMaxDim * 0.03);

    const isGalleryFront = !!(this.currentModel.userData && this.currentModel.userData.preferredCameraMode === 'gallery_front');
    const cleanTarget = (this.currentModel.userData && this.currentModel.userData.exportCleanGroup) || null;
    const hasRoomStage = !!(this.currentModel.userData && this.currentModel.userData.hasVirtualRoom);

    if (isGalleryFront && cleanTarget) {
      // Rock-solid eye-level frontal gallery framing focused cleanly on the artwork!
      const artBox = new THREE.Box3().setFromObject(cleanTarget);
      const artSize = new THREE.Vector3();
      const artCenter = new THREE.Vector3();
      artBox.getSize(artSize);
      artBox.getCenter(artCenter);

      const focusDim = Math.max(artSize.x, artSize.y, 120);
      const fov = this.camera.fov * (Math.PI / 180);
      const margin = hasRoomStage ? 1.85 : 1.38;
      const dist = Math.abs((focusDim * 0.5) / Math.tan(fov * 0.5)) * margin;

      const targetY = hasRoomStage ? (artCenter.y - artSize.y * 0.14) : artCenter.y;
      this.camera.position.set(artCenter.x + dist * 0.06, targetY + dist * 0.04, artCenter.z + dist);
      this.controls.target.set(artCenter.x, targetY, artCenter.z);
      this.camera.lookAt(this.controls.target);
      this.controls.update();

      // Hide CAD grid when inside a virtual interior room for museum realism
      if (this.grid) this.grid.visible = !hasRoomStage;
    } else {
      const fov = this.camera.fov * (Math.PI / 180);
      let cameraZ = Math.abs(fullMaxDim / 2 / Math.tan(fov / 2)) * 1.6;

      this.camera.position.set(fullCenter.x + cameraZ * 0.8, fullCenter.y + cameraZ * 0.6, fullCenter.z + cameraZ * 0.9);
      this.camera.lookAt(fullCenter);
      this.controls.target.copy(fullCenter);
      this.controls.update();

      if (this.grid) {
        this.grid.visible = true;
        const gridDim = Math.max(100, Math.ceil(fullMaxDim * 2.5 / 10) * 10);
        this.grid.scale.set(gridDim / 100, 1, gridDim / 100);
      }
    }

    // Update clipping limits
    this.modelHeight = fullSize.y || 50;
    this.modelCenterY = fullCenter.y;
    this.clippingPlane.constant = this.modelCenterY + this.modelHeight;
  }

  setRenderMode(mode) {
    this.renderMode = mode;
    this.applyRenderMode();
  }

  applyRenderMode() {
    if (!this.currentModel) return;

    this.lithoLight.visible = (this.renderMode === 'litho');
    if (this.lithoFillLight) this.lithoFillLight.visible = (this.renderMode === 'litho');

    this.currentModel.traverse((child) => {
      if (child.isMesh) {
        if (this.renderMode === 'shaded') {
          child.material = child.userData.customPbrMaterial || child.userData.originalMaterial;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => { if (m) m.wireframe = false; });
          child.visible = true;
        } else if (this.renderMode === 'wireframe') {
          child.material = child.userData.originalMaterial;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => { if (m) m.wireframe = true; });
          child.visible = true;
        } else if (this.renderMode === 'matcap') {
          child.material = this.matcapMaterial;
          child.material.wireframe = false;
          child.visible = true;
        } else if (this.renderMode === 'normals') {
          child.material = this.normalMaterial;
          child.material.wireframe = false;
          child.visible = true;
        } else if (this.renderMode === 'xray') {
          child.material = this.xrayMaterial;
          child.material.wireframe = false;
          child.visible = true;
        } else if (this.renderMode === 'litho') {
          child.material = child.userData.originalMaterial;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => { if (m) m.wireframe = false; });
          child.visible = true;
        }

        // Apply clipping plane to material(s) if slicing active
        const activeMats = Array.isArray(child.material) ? child.material : [child.material];
        activeMats.forEach((m) => {
          if (!m) return;
          if (this.isSlicing) {
            m.clippingPlanes = [this.clippingPlane];
            m.clipShadows = true;
          } else {
            m.clippingPlanes = [];
          }
        });
      }
    });
  }

  setWireframeOverlay(enabled) {
    if (!this.currentModel) return;

    if (!enabled) {
      if (this.wireframeOverlayMesh) {
        this.scene.remove(this.wireframeOverlayMesh);
        this._disposeUnusedObject(this.wireframeOverlayMesh, []);
        this.wireframeOverlayMesh = null;
      }
      return;
    }

    if (this.wireframeOverlayMesh) {
      this.scene.remove(this.wireframeOverlayMesh);
      this._disposeUnusedObject(this.wireframeOverlayMesh, []);
      this.wireframeOverlayMesh = null;
    }

    const wireframeGroup = new THREE.Group();
    this.currentModel.traverse((child) => {
      if (child.isMesh && child.geometry) {
        const wireGeo = new THREE.WireframeGeometry(child.geometry);
        const wireMat = new THREE.LineBasicMaterial({ color: 0x00f0ff, linewidth: 1 });
        const wireMesh = new THREE.LineSegments(wireGeo, wireMat);
        wireMesh.matrix.copy(child.matrix);
        wireMesh.matrixAutoUpdate = false;
        wireframeGroup.add(wireMesh);
      }
    });

    this.wireframeOverlayMesh = wireframeGroup;
    this.scene.add(this.wireframeOverlayMesh);
  }

  updateCustomMaterial({ color, metalness, roughness }) {
    if (!this.currentModel) return;

    this.currentModel.traverse((child) => {
      if (child.isMesh) {
        if (!child.userData.customPbrMaterial) {
          child.userData.customPbrMaterial = new THREE.MeshStandardMaterial({
            side: THREE.DoubleSide
          });
        }
        if (color) child.userData.customPbrMaterial.color.set(color);
        if (metalness !== undefined) child.userData.customPbrMaterial.metalness = parseFloat(metalness);
        if (roughness !== undefined) child.userData.customPbrMaterial.roughness = parseFloat(roughness);
      }
    });

    if (this.renderMode === 'shaded') {
      this.applyRenderMode();
    }
  }

  setSlicing(active, normalizedPosition = 0.5) {
    this.isSlicing = active;
    if (this.currentModel) {
      const box = new THREE.Box3().setFromObject(this.currentModel);
      const cutY = box.min.y + (box.max.y - box.min.y) * normalizedPosition;
      this.clippingPlane.constant = cutY;
    }
    this.applyRenderMode();
  }

  toggleTurntable() {
    this.isTurntable = !this.isTurntable;
    this.controls.autoRotate = this.isTurntable;
    this.controls.autoRotateSpeed = 3.0;
    return this.isTurntable;
  }

  resetCamera() {
    this.fitCameraToModel();
  }

  /**
   * Records a 360-degree rotating turntable video (.webm) of the active 3D model
   * @param {number} durationSec 
   * @returns {Promise<Blob>}
   */
  async record360Video(durationSec = 5) {
    if (!this.canvas.captureStream || !window.MediaRecorder) {
      throw new Error("Video recording not supported in this browser.");
    }

    const wasTurntable = this.controls.autoRotate;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = (360 / (durationSec * 60)) * 60;

    const stream = this.canvas.captureStream(60);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    const chunks = [];

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    return new Promise((resolve) => {
      recorder.onstop = () => {
        this.controls.autoRotate = wasTurntable;
        this.controls.autoRotateSpeed = 3.0;
        const blob = new Blob(chunks, { type: 'video/webm' });
        resolve(blob);
      };

      recorder.start();
      setTimeout(() => {
        recorder.stop();
      }, durationSec * 1000);
    });
  }

  captureScreenshot(transparent = true) {
    const originalBg = this.scene.background;
    const gridVisible = this.grid.visible;

    if (transparent) {
      this.scene.background = null;
      this.grid.visible = false;
    }

    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.canvas.toDataURL('image/png');

    // Restore
    this.scene.background = originalBg;
    this.grid.visible = gridVisible;
    this.renderer.render(this.scene, this.camera);

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `PolyMorph_3D_Snapshot_${Date.now()}.png`;
    link.click();
  }

  onWindowResize() {
    if (!this.canvas || !this.canvas.parentElement) return;
    let w = this.canvas.parentElement.clientWidth;
    let h = this.canvas.parentElement.clientHeight;
    if (!w || w <= 0) w = window.innerWidth;
    if (!h || h <= 0) h = window.innerHeight - 56;
    if (w <= 0 || h <= 0) return;

    const aspect = w / h;
    if (isFinite(aspect) && aspect > 0) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
    this.renderer.setSize(w, h);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    this.controls.update();

    if (this.wireframeOverlayMesh && this.currentModel) {
      this.wireframeOverlayMesh.position.copy(this.currentModel.position);
      this.wireframeOverlayMesh.rotation.copy(this.currentModel.rotation);
      this.wireframeOverlayMesh.scale.copy(this.currentModel.scale);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.Viewer3D = Viewer3D;
