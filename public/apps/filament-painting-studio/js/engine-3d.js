// ==========================================
// 🚀 THREE.JS 3D ENGINE, PBR MICRO-LAYER SHADERS, IBL, CAD MOUNTS & ΔE2000 SOLVER
// ==========================================

let _rafAnimId = null;
let _meshUpdateRafId = null;
let _meshUpdateTimerId = null;
let _qualityParamsRafId = null;
let _is3DMeshDirty = false;
let _needsRender3D = true;
let _dampingFramesLeft = 0;
let _isOrbitInteracting = false;
let _isTurntableActive = false;
let _inAnimate = false;
let _lastClippingActive = false;
let _studioEnvRT = null;
let _cachedMetricsFrameId = -1;
let _metricsGeneration = 0;
let _cachedPrintMetrics = null;
let _splitOrientedCache = { key: '', canvas: null };

function scheduleAnimate3D() {
    if (_rafAnimId || _inAnimate) return;
    if (typeof requestAnimationFrame !== 'undefined' && renderer && scene && camera) {
        _rafAnimId = requestAnimationFrame(animate);
    }
}

function requestRender3D(extraFrames = 2) {
    _needsRender3D = true;
    _dampingFramesLeft = Math.max(_dampingFramesLeft, extraFrames);
    scheduleAnimate3D();
}

function requestMeshUpdate(forceImmediate = false) {
    _metricsGeneration++;
    if (!forceImmediate && centerViewMode === '2d') {
        _is3DMeshDirty = true;
        return;
    }
    if (forceImmediate) {
        if (_meshUpdateTimerId) { clearTimeout(_meshUpdateTimerId); _meshUpdateTimerId = null; }
        if (_meshUpdateRafId) { cancelAnimationFrame(_meshUpdateRafId); _meshUpdateRafId = null; }
        _is3DMeshDirty = false;
        generate3DReliefMesh();
        return;
    }
    if (_meshUpdateTimerId) clearTimeout(_meshUpdateTimerId);
    _meshUpdateTimerId = setTimeout(() => {
        _meshUpdateTimerId = null;
        if (_meshUpdateRafId) cancelAnimationFrame(_meshUpdateRafId);
        _meshUpdateRafId = requestAnimationFrame(() => {
            _meshUpdateRafId = null;
            _is3DMeshDirty = false;
            generate3DReliefMesh();
        });
    }, 24);
}

function flushPending3DMeshIfDirty() {
    if (_is3DMeshDirty) {
        _is3DMeshDirty = false;
        generate3DReliefMesh();
    }
}

// Procedural Studio Softbox Environment Map (PMREM IBL) so Silk/Metallic PLA gleams realistically!
function buildProceduralStudioEnvMap(glRenderer) {
    try {
        if (!glRenderer || typeof THREE === 'undefined' || typeof THREE.PMREMGenerator === 'undefined') return null;
        const pmrem = new THREE.PMREMGenerator(glRenderer);
        pmrem.compileEquirectangularShader();
        const envScene = new THREE.Scene();
        envScene.background = new THREE.Color(0x0c1322);

        const mkSoftbox = (color, w, h, x, y, z, rx, ry) => {
            const g = new THREE.PlaneGeometry(w, h);
            const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
            const box = new THREE.Mesh(g, m);
            box.position.set(x, y, z);
            box.rotation.set(rx, ry, 0);
            envScene.add(box);
        };
        // Overhead warm-white softbox + cool cyan rim strip + warm studio side bounce
        mkSoftbox(0xffffff, 18, 12, 0, 14, 10, Math.PI * 0.42, 0);
        mkSoftbox(0xdbeafe, 14, 6, -16, 4, 8, 0, Math.PI * 0.45);
        mkSoftbox(0xfef3c7, 12, 8, 16, 6, 8, 0, -Math.PI * 0.45);
        mkSoftbox(0x38bdf8, 16, 4, 0, -10, 12, -Math.PI * 0.35, 0);

        const rt = pmrem.fromScene(envScene, 0.04);
        envScene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        pmrem.dispose();
        return rt;
    } catch (_) {
        return null;
    }
}

const STUDIO_LIGHTING_PRESETS = {
    gallery:  { bg: 0x06090e, amb: [0xffffff, 0.72], key: [0xffffff, 1.02, 42, 38], fill: [0x38bdf8, 0.32], rim: [0xffffff, 0.30], rear: [0xffffff, 0.50], backlit: false },
    museum:   { bg: 0x090807, amb: [0xfff4e2, 0.64], key: [0xffe8c6, 1.18, 28, 44], fill: [0xf59e0b, 0.22], rim: [0xfffbeb, 0.34], rear: [0xffe8c6, 0.35], backlit: false },
    raking:   { bg: 0x04060b, amb: [0xdbeafe, 0.34], key: [0xffffff, 1.55, 18, 14], fill: [0x1e3a8a, 0.18], rim: [0x38bdf8, 0.52], rear: [0x94a3b8, 0.28], backlit: false },
    lightbox: { bg: 0x020306, amb: [0xffffff, 0.82], key: [0xffffff, 0.14, 42, 38], fill: [0x38bdf8, 0.10], rim: [0xffffff, 0.14], rear: [0xffffff, 0.14], backlit: true  },
    darkroom: { bg: 0x020408, amb: [0x94a3b8, 0.28], key: [0xe0f2fe, 0.92, 130, 26], fill: [0xa855f7, 0.42], rim: [0x38bdf8, 0.68], rear: [0x38bdf8, 0.32], backlit: false }
};

function applyLightingPreset(presetKey, silent = false) {
    const key = STUDIO_LIGHTING_PRESETS[presetKey] ? presetKey : 'gallery';
    config.lightingPreset = key;
    const p = STUDIO_LIGHTING_PRESETS[key];
    const sel = document.getElementById('select-lighting-preset');
    if (sel) sel.value = key;

    const prevBacklit = isLightbox;
    isLightbox = !!p.backlit;
    ['btn-toggle-lightbox', 'btn-lightbox'].forEach(id => {
        const btn = document.getElementById(id); if (btn) btn.classList.toggle('active', isLightbox);
    });
    const kBar = document.getElementById('lightbox-kelvin-bar');
    if (kBar) kBar.style.display = isLightbox ? 'flex' : 'none';

    if (scene) scene.background = new THREE.Color(p.bg);
    if (studioLights.length >= 5) {
        studioLights[0].color.setHex(p.amb[0]); studioLights[0].intensity = p.amb[1];
        studioLights[1].color.setHex(p.key[0]); studioLights[1].intensity = p.key[1];
        studioLights[2].color.setHex(p.fill[0]); studioLights[2].intensity = p.fill[1];
        studioLights[3].color.setHex(p.rim[0]); studioLights[3].intensity = p.rim[1];
        studioLights[4].color.setHex(p.rear[0]); studioLights[4].intensity = p.rear[1];
    }
    config.rakingLightAngle = p.key[2];
    config.rakingLightElevation = p.key[3];
    const azEl = document.getElementById('slider-raking-angle');
    const elEl = document.getElementById('slider-raking-elev');
    if (azEl) azEl.value = config.rakingLightAngle;
    if (elEl) elEl.value = config.rakingLightElevation;
    const vAz = document.getElementById('val-raking-angle');
    const vEl = document.getElementById('val-raking-elev');
    if (vAz) vAz.innerText = config.rakingLightAngle + '°';
    if (vEl) vEl.innerText = config.rakingLightElevation + '°';
    updateRakingLightPosition();

    if (backlightLight && scene) {
        backlightLight.intensity = isLightbox ? 2.4 : 0;
        if (isLightbox && !backlightLight.parent) scene.add(backlightLight);
        else if (!isLightbox && backlightLight.parent) scene.remove(backlightLight);
        applyLightboxKelvinToScene();
    }
    if (prevBacklit !== isLightbox) generate3DReliefMesh();
    else requestRender3D(4);

    if (!silent) {
        const names = {
            gallery: currentLang === 'fr' ? '☀️ Galerie Studio 5000K' : '☀️ Neutral Gallery 5000K',
            museum: currentLang === 'fr' ? '🏛️ Musée Chaud 3000K' : '🏛️ Warm Museum 3000K',
            raking: currentLang === 'fr' ? '🔦 Lumière Rasante (Relief)' : '🔦 Dramatic Raking Light',
            lightbox: currentLang === 'fr' ? '💡 Lightbox LED Rétroéclairée' : '💡 Backlit LED Lightbox',
            darkroom: currentLang === 'fr' ? '🌌 Vitrine Nuit Néon' : '🌌 Darkroom Rim Showcase'
        };
        showToast(names[key] || key);
    }
}

function updateRakingLightPosition() {
    if (!keyStudioLight) return;
    const azDeg = config.rakingLightAngle !== undefined ? config.rakingLightAngle : 42;
    const elDeg = config.rakingLightElevation !== undefined ? config.rakingLightElevation : 38;
    const az = (azDeg * Math.PI) / 180;
    const el = (Math.max(8, Math.min(85, elDeg)) * Math.PI) / 180;
    const dist = 260;
    const xy = Math.cos(el) * dist;
    keyStudioLight.position.set(
        Math.cos(az) * xy,
        Math.sin(az) * xy,
        Math.sin(el) * dist
    );
    requestRender3D(2);
}

function updateRakingLight() {
    const azEl = document.getElementById('slider-raking-angle');
    const elEl = document.getElementById('slider-raking-elev');
    if (azEl) config.rakingLightAngle = parseInt(azEl.value, 10) || 0;
    if (elEl) config.rakingLightElevation = parseInt(elEl.value, 10) || 38;
    const vAz = document.getElementById('val-raking-angle');
    const vEl = document.getElementById('val-raking-elev');
    if (vAz) vAz.innerText = config.rakingLightAngle + '°';
    if (vEl) vEl.innerText = config.rakingLightElevation + '°';
    updateRakingLightPosition();
}

function getActiveClippingPlanes() {
    const planes = [];
    if (isSlicerSimulationActive && clipPlane) planes.push(clipPlane);
    if (config.crossSectionActive && crossSectionClipPlane) planes.push(crossSectionClipPlane);
    return planes;
}

function syncSceneClippingPlanes() {
    const planes = getActiveClippingPlanes();
    const isActive = planes.length > 0;
    if (renderer) renderer.localClippingEnabled = isActive;
    const stateChanged = (isActive !== _lastClippingActive);
    _lastClippingActive = isActive;
    [reliefMesh, frameMesh, qr3DMesh].forEach(m => {
        if (!m || !m.material) return;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach(mat => {
            mat.clippingPlanes = planes;
            if (stateChanged) mat.needsUpdate = true;
        });
    });
}

function disposeSceneMeshes() {
    [reliefMesh, frameMesh, qr3DMesh, crossSectionLineMesh].forEach(m => {
        if (!m) return;
        if (scene) scene.remove(m);
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
            if (Array.isArray(m.material)) m.material.forEach(mat => { if (mat.map) mat.map.dispose(); mat.dispose(); });
            else { if (m.material.map) m.material.map.dispose(); m.material.dispose(); }
        }
    });
    if (printBedGroup && scene) {
        scene.remove(printBedGroup);
        printBedGroup.traverse(o => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) {
                if (o.material.map) o.material.map.dispose();
                o.material.dispose();
            }
        });
    }
    if (Array.isArray(triptychSideMeshes)) {
        triptychSideMeshes.forEach(m => {
            if (!m) return;
            if (scene) scene.remove(m);
            if (m.geometry) m.geometry.dispose();
            if (m.material) m.material.dispose();
        });
        triptychSideMeshes = [];
    }
    reliefMesh = null;
    frameMesh = null;
    qr3DMesh = null;
    crossSectionLineMesh = null;
    if (typeof swapLaserPlaneMesh !== 'undefined' && swapLaserPlaneMesh) {
        if (scene) scene.remove(swapLaserPlaneMesh);
        if (swapLaserPlaneMesh.geometry) swapLaserPlaneMesh.geometry.dispose();
        if (swapLaserPlaneMesh.material) swapLaserPlaneMesh.material.dispose();
        swapLaserPlaneMesh = null;
    }
    printBedGroup = null;
}

function init3D() {
    const container = document.getElementById('viewport-container');
    const canvas = document.getElementById('viewport-canvas');

    if (typeof THREE === 'undefined' || !container || !canvas) {
        if (container) {
            let notice = document.getElementById('offline-3d-notice');
            if (!notice) {
                notice = document.createElement('div');
                notice.id = 'offline-3d-notice';
                container.appendChild(notice);
            }
            notice.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;color:#cbd5e1;font-size:0.9rem;background:rgba(6,9,14,0.92);z-index:5;';
            notice.innerText = currentLang === 'fr'
                ? 'Moteur WebGL 3D hors ligne — l’éditeur 2D et les exports STL/3MF restent 100 % fonctionnels.'
                : '3D WebGL engine unavailable offline — 2D editor & STL/3MF exports remain 100% functional.';
        }
        return;
    }

    const existingNotice = document.getElementById('offline-3d-notice');
    if (existingNotice) existingNotice.style.display = 'none';

    if (_rafAnimId) { cancelAnimationFrame(_rafAnimId); _rafAnimId = null; }
    disposeSceneMeshes();
    if (_studioEnvRT && typeof _studioEnvRT.dispose === 'function') { _studioEnvRT.dispose(); _studioEnvRT = null; }
    if (controls && typeof controls.dispose === 'function') controls.dispose();
    if (renderer && typeof renderer.dispose === 'function') renderer.dispose();
    studioLights.length = 0;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(isLightbox ? 0x020306 : 0x06090e);

    const cw = Math.max(1, container.clientWidth || window.innerWidth || 800);
    const ch = Math.max(1, container.clientHeight || window.innerHeight || 600);
    camera = new THREE.PerspectiveCamera(40, cw / ch, 1.0, 2400);
    camera.up.set(0, 1, 0);
    camera.position.set(0, -155, 225);

    // High-FPS WebGL configuration: Early-Z depth buffer (no logarithmicDepthBuffer stall!)
    // and direct swap-chain presentation (no preserveDrawingBuffer per-frame framebuffer copy!)
    renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: false,
        powerPreference: "high-performance",
        logarithmicDepthBuffer: false
    });
    renderer.setSize(cw, ch, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    _lastClippingActive = !!(isSlicerSimulationActive || config.crossSectionActive);
    renderer.localClippingEnabled = _lastClippingActive;
    // Physically accurate linear PBR lighting -> sRGB output!
    if (typeof THREE.sRGBEncoding !== 'undefined') renderer.outputEncoding = THREE.sRGBEncoding;
    if (typeof THREE.ACESFilmicToneMapping !== 'undefined') {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.04;
    }

    // Generate procedural Studio Softbox IBL so Silk/Metallic filaments reflect realistic softboxes!
    _studioEnvRT = buildProceduralStudioEnvMap(renderer);
    if (_studioEnvRT && _studioEnvRT.texture) {
        scene.environment = _studioEnvRT.texture;
    }

    clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 10000);
    crossSectionClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10000);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 1.05;
    controls.panSpeed = 0.90;
    controls.screenSpacePanning = true;
    controls.maxDistance = 1200;
    controls.minDistance = 28;
    controls.target.set(0, 0, 1.2);
    controls.update();

    controls.addEventListener('start', () => {
        _isOrbitInteracting = true;
        if (!_inAnimate) requestRender3D(4);
    });
    controls.addEventListener('end', () => {
        _isOrbitInteracting = false;
        if (!_inAnimate) requestRender3D(8);
    });

    let _splitSyncRaf = null;
    controls.addEventListener('change', () => {
        // Never spawn a second RAF when 'change' fires synchronously inside animate() -> controls.update()!
        if (!_inAnimate) requestRender3D(6);
        if (!isSplitCompareMode) return;
        if (_splitSyncRaf) return;
        _splitSyncRaf = requestAnimationFrame(() => {
            _splitSyncRaf = null;
            if (isSplitCompareMode) renderSplitCompareSource();
        });
    });

    const ambient = new THREE.AmbientLight(0xffffff, 0.72);
    scene.add(ambient);
    studioLights.push(ambient);

    keyStudioLight = new THREE.DirectionalLight(0xffffff, 1.02);
    updateRakingLightPosition();
    scene.add(keyStudioLight);
    studioLights.push(keyStudioLight);

    fillStudioLight = new THREE.DirectionalLight(0x38bdf8, 0.32);
    fillStudioLight.position.set(-150, -100, 110);
    scene.add(fillStudioLight);
    studioLights.push(fillStudioLight);

    rimStudioLight = new THREE.DirectionalLight(0xffffff, 0.30);
    rimStudioLight.position.set(0, 160, 65);
    scene.add(rimStudioLight);
    studioLights.push(rimStudioLight);

    const rearLight = new THREE.DirectionalLight(0xffffff, 0.50);
    rearLight.position.set(0, -120, -220);
    scene.add(rearLight);
    studioLights.push(rearLight);

    backlightLight = new THREE.PointLight(0xffecd2, isLightbox ? 2.4 : 0, 320);
    backlightLight.position.set(0, 0, -35);
    if (isLightbox) scene.add(backlightLight);

    if (!canvas._spListenersAttached) {
        canvas._spListenersAttached = true;

        canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            if (_rafAnimId) { cancelAnimationFrame(_rafAnimId); _rafAnimId = null; }
            console.warn('WebGL context lost, awaiting restore...');
        }, false);

        canvas.addEventListener('webglcontextrestored', () => {
            init3D();
            generate3DReliefMesh();
        }, false);

        let vpDownX = 0, vpDownY = 0, vpDownBtn = -1;
        canvas.addEventListener('pointerdown', (e) => {
            if (e.isPrimary === false) return;
            vpDownX = e.clientX;
            vpDownY = e.clientY;
            vpDownBtn = e.button;
            _isOrbitInteracting = true;
            requestRender3D(4);
        });
        canvas.addEventListener('wheel', () => requestRender3D(12), { passive: true });

        canvas.addEventListener('pointerup', (e) => {
            if (e.isPrimary === false || vpDownBtn !== 0 || e.button !== 0) return;
            if (Math.hypot(e.clientX - vpDownX, e.clientY - vpDownY) > 5) return;
            if (!reliefMesh || !processedCanvas.width || !colorDataBuffer) return;

            const rect = canvas.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;
            const mouse = new THREE.Vector2(
                ((e.clientX - rect.left) / rect.width) * 2 - 1,
                -((e.clientY - rect.top) / rect.height) * 2 + 1
            );
            const raycaster = new THREE.Raycaster();
            raycaster.setFromCamera(mouse, camera);

            let uvX = -1, uvY = -1;
            const topo = config.topography || 'flat';

            if (topo === 'flat') {
                // O(1) mathematical ray-plane hit (~0.01ms vs 1,115ms brute-force triangle raycast!)
                const midZ = (getEffectiveRearBaseZ() + getEffectiveMaxReliefZ()) * 0.5;
                const hitPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -midZ);
                const hitPt = new THREE.Vector3();
                if (!raycaster.ray.intersectPlane(hitPlane, hitPt)) return;
                if (clipPlane && clipPlane.distanceToPoint(hitPt) < -0.02) return;
                if (crossSectionClipPlane && crossSectionClipPlane.distanceToPoint(hitPt) < -0.02) return;
                const wMm = Math.max(20, config.width || 140);
                const hMm = Math.max(20, config.height || 140);
                const u = hitPt.x / wMm + 0.5;
                const v = 0.5 - hitPt.y / hMm;
                if (u < 0 || u > 1 || v < 0 || v > 1) return;
                uvX = u;
                uvY = 1.0 - v;
            } else {
                // For curved lamps, only invoke mesh raycast when interactive click mode is active!
                if (!(is3DRecolorMode || e.altKey || isDeltaEHeatmap)) return;
                const intersects = raycaster.intersectObject(reliefMesh);
                const validHit = intersects.find(hit =>
                    (!clipPlane || clipPlane.distanceToPoint(hit.point) >= -0.02) &&
                    (!crossSectionClipPlane || crossSectionClipPlane.distanceToPoint(hit.point) >= -0.02)
                );
                if (!validHit || !validHit.uv) return;
                uvX = validHit.uv.x;
                uvY = validHit.uv.y;
            }

            const px = Math.max(0, Math.min(processedCanvas.width - 1, Math.round(uvX * (processedCanvas.width - 1))));
            const py = Math.max(0, Math.min(processedCanvas.height - 1, Math.round((1.0 - uvY) * (processedCanvas.height - 1))));
            const idx = (py * processedCanvas.width + px) * 4;
            const r = colorDataBuffer[idx], g = colorDataBuffer[idx + 1], b = colorDataBuffer[idx + 2];
            const hex = rgbToHex(r, g, b).toUpperCase();
            eyedropperColor = hex;

            const prevBox = document.getElementById('eyedropper-preview-color');
            const prevLbl = document.getElementById('eyedropper-hex-label');
            if (prevBox) prevBox.style.background = hex;
            if (prevLbl) prevLbl.innerText = hex;

            if (isDeltaEHeatmap) {
                const diag = diagnosePixelDeltaE(px, py);
                if (diag) showToast(diag.message);
                return;
            }

            if (is3DRecolorMode || e.altKey) {
                if (typeof pushHistoryState === 'function') pushHistoryState();
                const globalChk = document.getElementById('chk-recolor-global');
                const isGlobal = globalChk ? globalChk.checked : false;
                if (typeof smartRecolorZone === 'function') {
                    smartRecolorZone(px, py, activeFilamentSlot, editorFillTolerance, isGlobal);
                }
                if (typeof syncProcessedCanvasFromBuffer === 'function') syncProcessedCanvasFromBuffer();
                if (typeof render2DEditorPreview === 'function') render2DEditorPreview();
                generate3DReliefMesh();
                showToast(translations[currentLang]?.toastZoneRecolored || 'Zone recolored!');
            }
        });
    }

    if (!window._spResizeAttached) {
        window._spResizeAttached = true;
        window.addEventListener('resize', onWindowResize, false);
        // Keep OrbitControls damping alive continuously during pointer drag/touch (single-RAF guarded!)
        window.addEventListener('pointermove', () => {
            if (_isOrbitInteracting) requestRender3D(2);
        }, { passive: true });
        const releaseOrbitDrag = () => {
            if (_isOrbitInteracting) {
                _isOrbitInteracting = false;
                requestRender3D(8);
            }
        };
        window.addEventListener('pointerup', releaseOrbitDrag, { passive: true });
        window.addEventListener('pointercancel', releaseOrbitDrag, { passive: true });
        window.addEventListener('blur', releaseOrbitDrag, false);
        // Repaint immediately when returning from AR Viewer popup or background tab (prevents blank white WebGL canvas!)
        window.addEventListener('focus', () => requestRender3D(4), false);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) requestRender3D(4);
        }, false);
    }

    applyLightboxKelvinToScene();
    requestRender3D(4);
}

function onWindowResize() {
    const container = document.getElementById('viewport-container');
    if (!container || !renderer || !camera) return;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (cw <= 0 || ch <= 0) return;
    camera.aspect = cw / ch;
    camera.updateProjectionMatrix();
    renderer.setSize(cw, ch, false);
    requestRender3D(4);
    if (isSplitCompareMode) {
        renderSplitCompareSource();
        updateSplitCompareUI(splitComparePercent);
    }
}

// Strict Single-RAF On-Demand GPU Render Loop (0% idle GPU drain, 0 RAF fork-bombing, silky 60fps orbit!)
function animate(nowMs) {
    _rafAnimId = null;
    if (typeof _isRecordingTimelapse !== 'undefined' && _isRecordingTimelapse) return;
    if (centerViewMode === '2d' || !renderer || !scene || !camera) return;

    _inAnimate = true;
    let moved = false;
    try {
        if (_isTurntableActive && !_isOrbitInteracting && camera && controls) {
            const t = (nowMs || performance.now()) * 0.00075;
            const target = controls.target;
            const dist = Math.max(120, camera.position.distanceTo(target));
            const az = Math.sin(t) * 0.34;
            const elev = (config.topography && config.topography !== 'flat') ? 0.16 : -0.44;
            camera.position.set(
                target.x + Math.sin(az) * Math.cos(elev) * dist,
                target.y + Math.sin(elev) * dist,
                target.z + Math.cos(az) * Math.cos(elev) * dist
            );
            camera.lookAt(target);
            if (keyStudioLight) {
                const lAz = ((42 + Math.sin(t * 1.4) * 32) * Math.PI) / 180;
                const lEl = (36 * Math.PI) / 180;
                const xy = Math.cos(lEl) * 260;
                keyStudioLight.position.set(Math.cos(lAz) * xy, Math.sin(lAz) * xy, Math.sin(lEl) * 260);
            }
            _needsRender3D = true;
        }
        moved = controls ? controls.update() : false;
        if (_needsRender3D || moved || _isOrbitInteracting || _isTurntableActive || _dampingFramesLeft > 0) {
            _needsRender3D = false;
            if (_dampingFramesLeft > 0) _dampingFramesLeft--;
            renderer.render(scene, camera);
        }
    } finally {
        _inAnimate = false;
    }

    if (moved || _isOrbitInteracting || _isTurntableActive || _dampingFramesLeft > 0) {
        scheduleAnimate3D();
    }
}

function resetCamera(mode) {
    if (!controls || !camera) return;
    camera.up.set(0, 1, 0);
    if (mode === 'front') {
        camera.position.set(0, 0, 265);
    } else if (config.topography && config.topography !== 'flat') {
        camera.position.set(45, 50, 250);
    } else {
        camera.position.set(0, -155, 225);
    }
    controls.target.set(0, 0, 1.2);
    camera.lookAt(0, 0, 1.2);
    controls.update();
    requestRender3D(6);
}

// ==========================================
// 🔬 DIAGNOSTIC OVERLAYS, PBR FINISHES & REAL LITHOPHANE BACKLIGHT
// ==========================================

function applyActivePBRFinishToMaterial(mat) {
    if (!mat) return;
    if (config.ironingSimulation) {
        mat.roughness = 0.14;
        mat.metalness = 0.08;
        mat.envMapIntensity = 1.15;
        return;
    }
    if (config.filamentFinish === 'matte') { mat.roughness = 0.88; mat.metalness = 0.02; mat.envMapIntensity = 0.35; }
    else if (config.filamentFinish === 'silk') { mat.roughness = 0.18; mat.metalness = 0.48; mat.envMapIntensity = 1.45; }
    else if (config.filamentFinish === 'translucent') { mat.roughness = 0.32; mat.metalness = 0.04; mat.envMapIntensity = 0.90; }
    else { mat.roughness = 0.46; mat.metalness = 0.06; mat.envMapIntensity = 0.72; }
}

function clearDiagnosticModes(exceptMode = null) {
    if (exceptMode !== 'colormap') {
        isColorMapMode = false;
        ['btn-toggle-colormap', 'btn-colormap'].forEach(id => {
            const b = document.getElementById(id); if (b) b.classList.remove('active');
        });
    }
    if (exceptMode !== 'nozzle') {
        isNozzleInspectMode = false;
        ['btn-top-nozzle-inspect', 'btn-toggle-nozzle-inspect', 'btn-sec2-nozzle-inspect', 'btn-nozzle-check', 'btn-nozzle-check-sec2', 'btn-top-nozzle-check'].forEach(id => {
            const el = document.getElementById(id); if (el) el.classList.remove('active');
        });
    }
    if (exceptMode !== 'overhang') {
        isOverhangWarning = false;
        config.overhangWarning = false;
        ['btn-sec2-overhang-inspect', 'btn-overhang-warn'].forEach(id => {
            const b = document.getElementById(id); if (b) b.classList.remove('active');
        });
    }
    if (exceptMode !== 'zebra') {
        isZebraExposure = false;
        config.zebraExposure = false;
        ['btn-sec2-zebra-inspect', 'btn-zebra-warn'].forEach(id => {
            const b = document.getElementById(id); if (b) b.classList.remove('active');
        });
    }
    if (exceptMode !== 'deltae') {
        isDeltaEHeatmap = false;
        config.deltaEHeatmap = false;
        const b = document.getElementById('btn-deltae-heatmap');
        if (b) b.classList.remove('active');
        const docBar = document.getElementById('deltae-doctor-bar');
        if (docBar) docBar.style.display = 'none';
    }
}

function toggleWireframe() {
    isWireframe = !isWireframe;
    if (reliefMesh && reliefMesh.material) reliefMesh.material.wireframe = isWireframe;
    if (frameMesh && frameMesh.material) frameMesh.material.wireframe = isWireframe;
    if (qr3DMesh && qr3DMesh.material) qr3DMesh.material.wireframe = isWireframe;
    const btn = document.getElementById('btn-wireframe');
    if (btn) btn.classList.toggle('active', isWireframe);
    requestRender3D(2);
}

const KELVIN_HEX_MAP = { 2700: 0xffd1a3, 4000: 0xfff4e0, 6500: 0xdbeafe };

function applyLightboxKelvinToScene() {
    const k = config.lightboxKelvin || 4000;
    const hex = KELVIN_HEX_MAP[k] || 0xfff4e0;
    if (backlightLight) {
        backlightLight.color.setHex(hex);
        const isCyl = config.topography === 'cylinder' || config.topography === 'half_cyl';
        backlightLight.position.set(0, 0, isCyl ? 0 : -35);
    }
    [2700, 4000, 6500].forEach(kv => {
        const b = document.getElementById(`btn-kelvin-${kv}`);
        if (b) b.classList.toggle('active', kv === k);
    });
    requestRender3D(2);
}

function setLightboxKelvin(kelvin) {
    config.lightboxKelvin = parseInt(kelvin, 10) || 4000;
    applyLightboxKelvinToScene();
    if (isLightbox) generate3DReliefMesh();
    showToast(`💡 ${currentLang === 'fr' ? 'Rétroéclairage' : 'Backlight'}: ${config.lightboxKelvin}K`);
}

function toggleLightboxMode() {
    applyLightingPreset(isLightbox ? 'gallery' : 'lightbox', true);
    showToast(isLightbox
        ? (currentLang === 'fr' ? `💡 Mode Lithophanie Rétroéclairée activé (${config.lightboxKelvin}K)` : `💡 Real Backlit Lithophane Mode ON (${config.lightboxKelvin}K)`)
        : (currentLang === 'fr' ? '☀️ Éclairage Studio normal restauré' : '☀️ Normal Studio Lighting Restored'));
}

function toggleColorMapMode() {
    const next = !isColorMapMode;
    clearDiagnosticModes(next ? 'colormap' : null);
    isColorMapMode = next;
    ['btn-toggle-colormap', 'btn-colormap'].forEach(id => {
        const btn = document.getElementById(id); if (btn) btn.classList.toggle('active', isColorMapMode);
    });
    generate3DReliefMesh();
    showToast(isColorMapMode ? (translations[currentLang]?.toastColorMapOn || 'Color Map ON') : (translations[currentLang]?.toastColorMapOff || 'Color Map OFF'));
}

function toggle3DRecolorMode() {
    is3DRecolorMode = !is3DRecolorMode;
    ['btn-toggle-3d-recolor', 'btn-3d-recolor'].forEach(id => {
        const btn = document.getElementById(id); if (btn) btn.classList.toggle('active', is3DRecolorMode);
    });
    const canvas = document.getElementById('viewport-canvas');
    if (canvas) canvas.style.cursor = is3DRecolorMode ? 'crosshair' : 'grab';
    showToast(is3DRecolorMode ? (translations[currentLang]?.toast3DRecolorOn || 'Click 3D model to recolor') : (translations[currentLang]?.toast3DRecolorOff || '3D Recolor OFF'));
}

function toggleNozzleInspector() {
    const next = !isNozzleInspectMode;
    clearDiagnosticModes(next ? 'nozzle' : null);
    isNozzleInspectMode = next;
    ['btn-top-nozzle-inspect', 'btn-toggle-nozzle-inspect', 'btn-sec2-nozzle-inspect', 'btn-nozzle-check', 'btn-nozzle-check-sec2', 'btn-top-nozzle-check'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('active', isNozzleInspectMode);
    });
    generate3DReliefMesh();
    showToast(isNozzleInspectMode ? (translations[currentLang]?.toastNozzleOn || 'Nozzle Inspector ON') : (translations[currentLang]?.toastNozzleOff || 'Nozzle Inspector OFF'));
}

function toggleOverhangWarning() {
    const next = !isOverhangWarning;
    clearDiagnosticModes(next ? 'overhang' : null);
    isOverhangWarning = next;
    config.overhangWarning = next;
    ['btn-sec2-overhang-inspect', 'btn-overhang-warn'].forEach(id => {
        const btn = document.getElementById(id); if (btn) btn.classList.toggle('active', isOverhangWarning);
    });
    generate3DReliefMesh();
    showToast(isOverhangWarning
        ? (currentLang === 'fr' ? '⚠️ Preflight Imprimabilité actif (ponts, porte-à-faux & pics)' : '⚠️ Printability Preflight ON (bridges, overhangs & spires)')
        : (currentLang === 'fr' ? 'Preflight Imprimabilité désactivé' : 'Printability Preflight OFF'));
}

function toggleZebraExposure() {
    const next = !isZebraExposure;
    clearDiagnosticModes(next ? 'zebra' : null);
    isZebraExposure = next;
    config.zebraExposure = next;
    ['btn-sec2-zebra-inspect', 'btn-zebra-warn'].forEach(id => {
        const btn = document.getElementById(id); if (btn) btn.classList.toggle('active', isZebraExposure);
    });
    generate3DReliefMesh();
    showToast(isZebraExposure
        ? (currentLang === 'fr' ? '🦓 Zebra Relief actif (Magenta = plafond Z, Cyan = base écrasée)' : '🦓 Relief Zebra ON (Magenta = peak clip, Cyan = base crush)')
        : (currentLang === 'fr' ? 'Zebra Relief désactivé' : 'Relief Zebra OFF'));
}

function toggleDeltaEHeatmap() {
    const next = !isDeltaEHeatmap;
    clearDiagnosticModes(next ? 'deltae' : null);
    isDeltaEHeatmap = next;
    config.deltaEHeatmap = next;
    const btn = document.getElementById('btn-deltae-heatmap');
    if (btn) btn.classList.toggle('active', isDeltaEHeatmap);
    generate3DReliefMesh();
    if (isDeltaEHeatmap) {
        showToast(currentLang === 'fr'
            ? `🎯 Carte ΔE2000 active (Moy. ΔE ${lastDeltaEStats.avgDeltaE.toFixed(1)}). Cliquez une zone rouge pour diagnostic !`
            : `🎯 ΔE2000 Fidelity Map ON (Avg ΔE ${lastDeltaEStats.avgDeltaE.toFixed(1)}). Click any red zone for spool advice!`);
    } else {
        showToast(currentLang === 'fr' ? 'Carte ΔE2000 désactivée' : 'ΔE2000 Fidelity Map OFF');
    }
}

function diagnosePixelDeltaE(px, py) {
    if (!colorDataBuffer || !processedCanvas.width) return null;
    const w = processedCanvas.width, h = processedCanvas.height;
    const pIdx = py * w + px;
    const i4 = pIdx * 4;
    const r = colorDataBuffer[i4], g = colorDataBuffer[i4 + 1], b = colorDataBuffer[i4 + 2];
    const srcLab = rgbToLab(r, g, b);
    const lum = heightDataBuffer ? heightDataBuffer[pIdx] : ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255);
    const baseZ = getEffectiveRearBaseZ();
    const maxZ = getEffectiveMaxReliefZ();
    const blend = (config.tdOpticalBlend !== undefined ? config.tdOpticalBlend : 65) / 100;
    const sortedTD = prepareSortedFilamentsForTD(filaments);

    let zVal = baseZ + lum * (maxZ - baseZ);
    let simRgb;
    if (config.colorMode === 'cmyw') {
        const kelvinHex = KELVIN_HEX_MAP[config.lightboxKelvin || 4000] || 0xfff4e0;
        const ch = computeCMYWChannels(r, g, b);
        zVal = baseZ + (1.0 - Math.pow(ch.lum, 0.72)) * Math.max(0.08, maxZ - baseZ);
        simRgb = computeCMYWBacklitColor(r, g, b, Math.max(0.1, zVal), maxZ, kelvinHex);
    } else if (config.colorMode === 'luminance') {
        const gVal = Math.round(lum * 255);
        simRgb = [gVal, gVal, gVal];
    } else if (config.colorMode === 'stratified') {
        if (config.colorMatchStratified && typeof OpticalCore !== 'undefined') {
            const lut = OpticalCore.buildOpticalStackLUT(baseZ, maxZ, sortedTD, blend, config.opticalModel || 'kubelka_munk', {
                firstLayerHeight: config.firstLayerHeight || 0.20,
                layerHeight: config.layerHeight || 0.08,
                quantizePlanes: true
            }, 192);
            const m = OpticalCore.solveColorMatchEntryForPixel(r, g, b, lum, lut, 0.14);
            zVal = m.z;
            simRgb = m.rgb;
        } else {
            simRgb = computeBeerLambertTDColor(lum, zVal, baseZ, maxZ, sortedTD, blend, true);
        }
    } else {
        const bestIdx = findClosestFilamentIndex(r, g, b, sortedTD);
        simRgb = sortedTD[bestIdx].rgb;
    }
    const simLab = rgbToLab(simRgb[0], simRgb[1], simRgb[2]);
    const de = deltaE2000(srcLab, simLab);
    const targetHex = rgbToHex(r, g, b).toUpperCase();
    const recSpool = findClosestRealSpool(targetHex);
    const recLayer = heightToLayerNumber(zVal, true);

    if (de < 4.5) {
        return {
            de,
            message: currentLang === 'fr'
                ? `✅ Zone excellente (ΔE = ${de.toFixed(1)}) — Couleur ${targetHex} reproduite fidèlement !`
                : `✅ Great match (ΔE = ${de.toFixed(1)}) — Color ${targetHex} is accurately reproduced!`
        };
    }
    const spoolName = recSpool && recSpool.spool ? recSpool.spool.name : targetHex;
    return {
        de,
        message: currentLang === 'fr'
            ? `🔴 Écart ΔE = ${de.toFixed(1)} sur ${targetHex} (Couche #${recLayer}). Conseil : ajoutez "${spoolName}" !`
            : `🔴 Gamut gap ΔE = ${de.toFixed(1)} on ${targetHex} (Layer #${recLayer}). Tip: add "${spoolName}"!`
    };
}

function fitCameraFrontForPlaque() {
    if (!camera || !controls) return;
    const w = Math.max(20, config.width || 140);
    const h = Math.max(20, config.height || 140);
    const effMax = getEffectiveMaxReliefZ();
    const fovRad = (camera.fov || 40) * Math.PI / 180;
    const aspect = Math.max(0.3, camera.aspect || 1.33);
    const fitH = (h * 0.5) / Math.tan(fovRad * 0.5);
    const fitW = (w * 0.5) / (Math.tan(fovRad * 0.5) * aspect);
    const dist = Math.max(fitH, fitW) * 1.34 + effMax;
    camera.up.set(0, 1, 0);
    camera.position.set(0, 0, Math.max(80, Math.min(960, dist)));
    controls.target.set(0, 0, effMax * 0.5);
    camera.lookAt(0, 0, effMax * 0.5);
    controls.update();
    camera.updateMatrixWorld(true);
    requestRender3D(4);
}

function toggleSplitCompareMode() {
    isSplitCompareMode = !isSplitCompareMode;
    ['btn-top-split-compare', 'btn-toggle-split-compare', 'btn-sec2-split-compare', 'btn-split-compare', 'btn-split-compare-sec2'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('active', isSplitCompareMode);
    });
    const overlay = document.getElementById('split-compare-overlay');
    const divider = document.getElementById('split-divider-line') || document.getElementById('split-compare-divider');
    if (overlay) {
        overlay.classList.toggle('active', isSplitCompareMode);
        overlay.style.display = isSplitCompareMode ? 'block' : 'none';
        if (divider) divider.style.display = isSplitCompareMode ? 'block' : 'none';
        if (isSplitCompareMode) {
            if (camera && controls) {
                _splitPrevCameraState = {
                    pos: camera.position.clone(),
                    target: controls.target.clone()
                };
                fitCameraFrontForPlaque();
            }
            if (splitComparePercent < 15 || splitComparePercent > 85) splitComparePercent = 50;
            renderSplitCompareSource();
            updateSplitCompareUI(splitComparePercent);
        } else if (_splitPrevCameraState && camera && controls) {
            camera.position.copy(_splitPrevCameraState.pos);
            controls.target.copy(_splitPrevCameraState.target);
            controls.update();
            requestRender3D(4);
            _splitPrevCameraState = null;
        }
    }
    showToast(isSplitCompareMode
        ? (currentLang === 'fr' ? '🌗 Comparateur 1:1 Avant/Après activé (Glissez ↔)' : '🌗 1:1 Before / After Split Compare ON (Drag ↔)')
        : (currentLang === 'fr' ? 'Comparateur fermé' : 'Split Compare closed'));
}

function updateNozzleInspectionSize() {
    const el = document.getElementById('select-nozzle-size');
    if (el) config.nozzleSize = parseFloat(el.value) || 0.4;
    if (isNozzleInspectMode) generate3DReliefMesh();
    const badge = document.getElementById('val-nozzle-size');
    if (badge) badge.innerText = config.nozzleSize.toFixed(1) + ' mm';
}

function updateLayerQuantization() {
    const el = document.getElementById('select-layer-quantize');
    if (el) config.layerQuantizeStep = parseFloat(el.value) || 0;
    requestMeshUpdate();
}

function updateDespeckleFilter() {
    const el = document.getElementById('select-despeckle');
    if (el) config.despeckleRadius = parseInt(el.value, 10) || 0;
    processSourceImage(true, false);
    requestMeshUpdate();
}

function updateIroningSimulation() {
    const chk = document.getElementById('chk-ironing-sim');
    if (chk) config.ironingSimulation = chk.checked;
    if (reliefMesh && reliefMesh.material) {
        applyActivePBRFinishToMaterial(reliefMesh.material);
        // Update micro-extrusion shader uniform live!
        if (reliefMesh.material.userData && reliefMesh.material.userData.shaderRef) {
            reliefMesh.material.userData.shaderRef.uniforms.uIroning.value = config.ironingSimulation ? 1.0 : 0.0;
        }
        requestRender3D(2);
    }
    showToast(config.ironingSimulation
        ? (currentLang === 'fr' ? '✨ Simulation Repassage (Ironing) activée' : '✨ Top-Surface Ironing Simulation ON')
        : (currentLang === 'fr' ? 'Simulation Repassage désactivée' : 'Ironing Simulation OFF'));
}

function applyQualityPreset(type) {
    config.bilateralEdgeLock = true;
    config.boostFineLines = true;
    config.preserveEyes = false;
    config.claheStrength = 18;

    if (type === 'portrait') {
        config.smoothing = 2; config.contrast = 12; config.brightness = 2;
        config.gamma = 1.08; config.shadowLift = 8; config.highlightCeiling = 96;
        config.vibrance = 10; config.detailSharpness = 5; config.subjectPop = 15;
        config.sculpturalDome = 25; config.opticalDithering = 28; config.despeckleRadius = 1;
        config.preserveEyes = true; config.claheStrength = 28;
        setUnifiedColorSnap(72);
    } else if (type === 'wildlife') {
        config.smoothing = 1; config.contrast = 18; config.brightness = 0;
        config.gamma = 1.02; config.shadowLift = 4; config.highlightCeiling = 98;
        config.vibrance = 22; config.detailSharpness = 8; config.subjectPop = 28;
        config.sculpturalDome = 15; config.opticalDithering = 18; config.despeckleRadius = 1;
        config.preserveEyes = true; config.claheStrength = 36;
        setUnifiedColorSnap(82);
    } else if (type === 'vector') {
        config.smoothing = 0; config.contrast = 25; config.brightness = 0;
        config.gamma = 1.0; config.shadowLift = 0; config.highlightCeiling = 100;
        config.vibrance = 15; config.detailSharpness = 7; config.subjectPop = 0;
        config.sculpturalDome = 0; config.opticalDithering = 0; config.despeckleRadius = 2;
        config.bilateralEdgeLock = true; config.boostFineLines = true; config.claheStrength = 0;
        setUnifiedColorSnap(96);
    } else if (type === 'landscape') {
        config.smoothing = 1; config.contrast = 16; config.brightness = 0;
        config.gamma = 0.96; config.shadowLift = 5; config.highlightCeiling = 100;
        config.vibrance = 28; config.detailSharpness = 6; config.subjectPop = 10;
        config.sculpturalDome = 8; config.opticalDithering = 32; config.despeckleRadius = 1;
        config.claheStrength = 25;
        setUnifiedColorSnap(68);
    }

    syncQualityControlsUI();
    processSourceImage(true, false);
    requestMeshUpdate();
    showToast(`✨ ${currentLang === 'fr' ? 'Préréglage appliqué' : 'Preset applied'}: ${type.toUpperCase()}`);
}

function syncQualityControlsUI() {
    const pairs = [
        ['slider-brightness', 'val-brightness', config.brightness, ''],
        ['slider-contrast', 'val-contrast', config.contrast, ''],
        ['slider-smoothing', 'val-smoothing', config.smoothing, ''],
        ['slider-dithering', 'val-dithering', config.opticalDithering, '%'],
        ['slider-td-blend', 'val-td-blend', config.tdOpticalBlend, '%'],
        ['slider-sharpness', 'val-sharpness', config.detailSharpness, ''],
        ['slider-subject-pop', 'val-subject-pop', config.subjectPop, '%'],
        ['slider-color-snap', 'val-color-snap', config.colorSnap, '%'],
        ['slider-boundary-sharpness', 'val-boundary-sharpness', config.boundarySharpness, '%'],
        ['slider-sculpt-dome', 'val-sculpt-dome', config.sculpturalDome, '%'],
        ['slider-gamma', 'val-gamma', Number(config.gamma || 1.0), 'gamma'],
        ['slider-shadow-lift', 'val-shadow-lift', config.shadowLift, '%'],
        ['slider-highlight-ceiling', 'val-highlight-ceiling', config.highlightCeiling, '%'],
        ['slider-vibrance', 'val-vibrance', config.vibrance, '%'],
        ['slider-clahe', 'val-clahe', config.claheStrength || 0, '%']
    ];
    pairs.forEach(([sId, vId, val, unit]) => {
        const s = document.getElementById(sId);
        const v = document.getElementById(vId);
        if (s && val !== undefined) s.value = (unit === 'gamma') ? Number(val).toFixed(2) : val;
        if (v && val !== undefined) {
            if (unit === 'gamma') v.innerText = Number(val).toFixed(2) + '×';
            else if (sId === 'slider-subject-pop' || sId === 'slider-vibrance') v.innerText = (val > 0 ? '+' : '') + val + unit;
            else v.innerText = val + unit;
        }
    });

    const selects = [
        ['select-engine-res', config.engineResolution],
        ['select-filament-finish', config.filamentFinish],
        ['select-filament-finish-sec2', config.filamentFinish],
        ['select-layer-quantize', config.layerQuantizeStep],
        ['select-despeckle', config.despeckleRadius],
        ['select-nozzle-size', config.nozzleSize],
        ['select-color-mode', config.colorMode],
        ['select-optical-model', config.opticalModel],
        ['select-aspect-preset', config.aspectPreset],
        ['select-slicer-profile', config.slicerProfile],
        ['select-mural-connector', config.muralConnector],
        ['select-lighting-preset', config.lightingPreset || 'gallery']
    ];
    selects.forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (el && val !== undefined) el.value = String(val);
    });

    const resBadge = document.getElementById('badge-engine-res');
    if (resBadge) {
        resBadge.innerText = config.engineResolution >= 512 ? 'Ultra-HD 512px' : (config.engineResolution >= 360 ? 'HD 360px' : 'Std 220px');
    }
    const modeBadge = document.getElementById('badge-color-mode');
    if (modeBadge) {
        const modeMap = {
            chromatic: 'Bambu AMS CAD',
            stratified: currentLang === 'fr' ? 'Pauses M600' : 'Layer-Swap M600',
            cmyw: 'CMYW 4-Slab',
            luminance: 'Lithophane'
        };
        modeBadge.innerText = modeMap[config.colorMode] || 'Bambu AMS CAD';
    }

    const checks = [
        ['chk-bilateral', !!config.bilateralEdgeLock],
        ['chk-boost-fine-lines', !!config.boostFineLines],
        ['chk-preserve-eyes', !!config.preserveEyes],
        ['chk-layer-ridges', config.layerRidges !== false],
        ['chk-layer-ridges-sec2', config.layerRidges !== false],
        ['chk-ironing-sim', !!config.ironingSimulation],
        ['chk-own-spools-only', !!config.ownSpoolsOnly],
        ['chk-color-match-stratified', !!config.colorMatchStratified],
        ['chk-auto-silk-bevel', !!config.autoSilkBevel],
        ['chk-save-poop-mode', config.savePoopMode !== false],
        ['chk-dual-reveal', !!config.dualRevealEnabled]
    ];
    checks.forEach(([id, b]) => {
        const el = document.getElementById(id);
        if (el) el.checked = b;
    });
}

function updateSplitCompareUI(pct) {
    splitComparePercent = Math.max(5, Math.min(95, pct));
    const leftPane = document.getElementById('split-left-pane');
    const overlay = document.getElementById('split-compare-overlay');
    const divider = document.getElementById('split-divider-line') || document.getElementById('split-compare-divider');
    if (leftPane) {
        leftPane.style.clipPath = `inset(0 ${100 - splitComparePercent}% 0 0)`;
        if (overlay) overlay.style.clipPath = 'none';
    } else if (overlay) {
        overlay.style.clipPath = `inset(0 ${100 - splitComparePercent}% 0 0)`;
    }
    if (divider) divider.style.left = `${splitComparePercent}%`;
}

function renderSplitCompareSource() {
    const cv = document.getElementById('split-original-canvas') || document.getElementById('split-compare-canvas');
    const vp = document.getElementById('viewport-container');
    const rawSrc = (sourceCanvas && sourceCanvas.width > 0) ? sourceCanvas : sourceImage;
    if (!cv || !vp || !rawSrc) return;
    const cw = Math.max(1, vp.clientWidth);
    const ch = Math.max(1, vp.clientHeight);
    if (cv.width !== cw || cv.height !== ch) {
        cv.width = cw;
        cv.height = ch;
    }
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cw, ch);

    const w = Math.max(20, config.width || 140);
    const h = Math.max(20, config.height || 140);
    const zTop = Math.max(getEffectiveRearBaseZ() + 0.2, getEffectiveMaxReliefZ() * 0.65);

    let dx = 0, dy = 0, drawW = cw * 0.6, drawH = ch * 0.6;
    if (camera && typeof THREE !== 'undefined') {
        camera.updateMatrixWorld(true);
        const corners = [
            new THREE.Vector3(-w * 0.5,  h * 0.5, zTop),
            new THREE.Vector3( w * 0.5,  h * 0.5, zTop),
            new THREE.Vector3(-w * 0.5, -h * 0.5, zTop),
            new THREE.Vector3( w * 0.5, -h * 0.5, zTop)
        ];
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        corners.forEach(pt => {
            pt.project(camera);
            const sx = (pt.x * 0.5 + 0.5) * cw;
            const sy = (-pt.y * 0.5 + 0.5) * ch;
            if (sx < minX) minX = sx; if (sx > maxX) maxX = sx;
            if (sy < minY) minY = sy; if (sy > maxY) maxY = sy;
        });
        if (isFinite(minX) && isFinite(maxX) && (maxX - minX) > 20 && (maxY - minY) > 20) {
            dx = minX; dy = minY; drawW = maxX - minX; drawH = maxY - minY;
        }
    } else {
        const aspect = w / h;
        const maxBox = Math.min(cw, ch) * 0.72;
        drawW = aspect >= 1 ? maxBox : maxBox * aspect;
        drawH = aspect >= 1 ? maxBox / aspect : maxBox;
        dx = (cw - drawW) * 0.5;
        dy = (ch - drawH) * 0.5;
    }

    // Cache oriented source canvas so orbiting never reallocates a fresh full-res canvas every frame!
    const isRot90 = ((config.rotation || 0) % 180 !== 0);
    const imgNatW = rawSrc.naturalWidth || rawSrc.width || 1;
    const imgNatH = rawSrc.naturalHeight || rawSrc.height || 1;
    const scaleCap = Math.min(1, 1024 / Math.max(imgNatW, imgNatH));
    const srcW = Math.max(1, Math.round((isRot90 ? imgNatH : imgNatW) * scaleCap));
    const srcH = Math.max(1, Math.round((isRot90 ? imgNatW : imgNatH) * scaleCap));
    const uploadSeq = (typeof _uploadRequestSeq !== 'undefined') ? _uploadRequestSeq : 0;
    const cacheKey = `${uploadSeq}_${imgNatW}x${imgNatH}_${config.rotation || 0}_${!!config.flipX}_${!!config.flipY}_${sourceImage ? sourceImage.src.length : 0}`;

    let oriented = _splitOrientedCache.canvas;
    if (_splitOrientedCache.key !== cacheKey || !oriented) {
        if (!oriented) oriented = document.createElement('canvas');
        oriented.width = srcW;
        oriented.height = srcH;
        const octx = oriented.getContext('2d');
        octx.save();
        octx.translate(srcW / 2, srcH / 2);
        if (config.flipX || config.flipY) octx.scale(config.flipX ? -1 : 1, config.flipY ? -1 : 1);
        if (config.rotation) octx.rotate((config.rotation * Math.PI) / 180);
        const dw = Math.round(imgNatW * scaleCap), dh = Math.round(imgNatH * scaleCap);
        octx.drawImage(rawSrc, -dw / 2, -dh / 2, dw, dh);
        octx.restore();
        _splitOrientedCache = { key: cacheKey, canvas: oriented };
    }

    const dstRatio = drawW / Math.max(1, drawH);
    const srcRatio = srcW / Math.max(1, srcH);
    const zoom = Math.max(1.0, Math.min(3.0, config.cropZoom || 1.0));
    let cropW = srcW, cropH = srcH;
    if (srcRatio > dstRatio) cropW = srcH * dstRatio;
    else cropH = srcW / dstRatio;
    cropW /= zoom;
    cropH /= zoom;
    const maxPanX = Math.max(0, (srcW - cropW) * 0.5);
    const maxPanY = Math.max(0, (srcH - cropH) * 0.5);
    const sx = (srcW - cropW) * 0.5 + (config.cropPanX || 0) * maxPanX;
    const sy = (srcH - cropH) * 0.5 + (config.cropPanY || 0) * maxPanY;

    ctx.save();
    const shape = config.outlineShape || 'rect';
    if (shape !== 'rect' && typeof sampleOutlineBoundaryPointAtAngle === 'function') {
        ctx.beginPath();
        const segs = 96;
        for (let i = 0; i <= segs; i++) {
            const theta = (i / segs) * Math.PI * 2;
            const pt = sampleOutlineBoundaryPointAtAngle(w, h, shape, theta);
            const px = dx + ((pt[0] / w) + 0.5) * drawW;
            const py = dy + (0.5 - (pt[1] / h)) * drawH;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.clip();
    }
    ctx.drawImage(oriented, sx, sy, cropW, cropH, dx, dy, drawW, drawH);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.72)';
    ctx.lineWidth = 1.5;
    if (shape === 'rect') ctx.strokeRect(dx, dy, drawW, drawH);
    ctx.restore();
}

function startSplitCompareDrag(e) {
    e.preventDefault();
    const vp = document.getElementById('viewport-container');
    if (!vp) return;
    const onMove = (ev) => {
        const rect = vp.getBoundingClientRect();
        if (rect.width <= 0) return;
        const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
        const pct = ((clientX - rect.left) / rect.width) * 100;
        updateSplitCompareUI(pct);
    };
    const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
}

function updateEngineResolution() {
    const el = document.getElementById('select-engine-res');
    if (el) config.engineResolution = parseInt(el.value, 10) || 360;
    const resBadge = document.getElementById('badge-engine-res');
    if (resBadge) {
        resBadge.innerText = config.engineResolution >= 512 ? 'Ultra-HD 512px' : (config.engineResolution >= 360 ? 'HD 360px' : 'Std 220px');
    }
    processSourceImage(true, false);
    requestMeshUpdate();
    showToast(`⚙️ ${currentLang === 'fr' ? 'Résolution moteur' : 'Engine Resolution'}: ${config.engineResolution} px`);
}

function updateFilamentFinish(source) {
    const el1 = document.getElementById('select-filament-finish');
    const el2 = document.getElementById('select-filament-finish-sec2');
    const chk1 = document.getElementById('chk-layer-ridges');
    const chk2 = document.getElementById('chk-layer-ridges-sec2');

    if (source === 'sec2') {
        if (el2) config.filamentFinish = el2.value;
        if (chk2) config.layerRidges = chk2.checked;
    } else {
        if (el1) config.filamentFinish = el1.value;
        if (chk1) config.layerRidges = chk1.checked;
    }
    if (el1) el1.value = config.filamentFinish;
    if (el2) el2.value = config.filamentFinish;
    if (chk1) chk1.checked = config.layerRidges;
    if (chk2) chk2.checked = config.layerRidges;

    requestMeshUpdate();
}

function autoMasterQuality() {
    if (!heightDataBuffer || heightDataBuffer.length === 0) return;
    const hist = new Uint32Array(256);
    const N = heightDataBuffer.length;
    for (let i = 0; i < N; i++) {
        hist[Math.max(0, Math.min(255, Math.round(heightDataBuffer[i] * 255)))]++;
    }
    let acc = 0, p05 = 0, p50 = 128, p95 = 255;
    for (let b = 0; b < 256; b++) {
        acc += hist[b];
        if (acc >= N * 0.05 && p05 === 0) p05 = b;
        if (acc >= N * 0.50 && p50 === 128) p50 = b;
        if (acc >= N * 0.95 && p95 === 255) { p95 = b; break; }
    }
    const dynamicRange = Math.max(20, p95 - p05);
    config.contrast = Math.max(-10, Math.min(35, Math.round((190 - dynamicRange) * 0.22)));
    config.gamma = Math.max(0.75, Math.min(1.45, Math.round((128 / Math.max(40, p50)) * 100) / 100));
    config.shadowLift = p05 < 18 ? 6 : 0;
    config.highlightCeiling = p95 > 245 ? 96 : 100;
    config.claheStrength = dynamicRange < 150 ? 32 : 16;
    config.detailSharpness = 6;
    config.bilateralEdgeLock = true;
    config.boostFineLines = true;

    if (filaments.length >= 2) {
        filaments[0].startPct = 0.0;
        const count = filaments.length - 1;
        for (let i = 1; i < filaments.length; i++) {
            const frac = i / (count + 0.35);
            filaments[i].startPct = Math.round(Math.min(0.92, Math.max(0.10, frac)) * 100) / 100;
        }
    }

    syncQualityControlsUI();
    renderFilamentStackUI();
    processSourceImage(true, false);
    requestMeshUpdate();
    showToast(translations[currentLang]?.toastAutoMastered || '✨ Auto-Mastered tones & swap layers!');
}

function toggleOpticalModel() {
    const el = document.getElementById('select-optical-model');
    if (el) {
        config.opticalModel = el.value;
    } else {
        const order = ['kubelka_munk', 'beer_lambert', 'cubic'];
        const nextIdx = (order.indexOf(config.opticalModel) + 1) % order.length;
        config.opticalModel = order[nextIdx];
    }
    const badge = document.getElementById('btn-optical-model');
    if (badge) {
        const names = { kubelka_munk: 'Kubelka-Munk', beer_lambert: 'Beer-Lambert', cubic: 'Cubic TD' };
        badge.innerText = names[config.opticalModel] || 'Kubelka-Munk';
    }
    requestMeshUpdate();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    updateColorMatchBadge();
}

let _preCMYWPaletteBackup = null;
let _preCMYWLightingBackup = null;

function updateColorMode() {
    const prevMode = config.colorMode || 'chromatic';
    const el = document.getElementById('select-color-mode');
    if (el) config.colorMode = el.value;

    const modeBadge = document.getElementById('badge-color-mode');
    if (modeBadge) {
        const map = {
            chromatic: 'Bambu AMS CAD',
            stratified: currentLang === 'fr' ? 'Pauses M600' : 'Layer-Swap M600',
            cmyw: 'CMYW 4-Slab',
            luminance: 'Lithophane'
        };
        modeBadge.innerText = map[config.colorMode] || 'Bambu AMS CAD';
    }

    if (config.colorMode === 'cmyw' && prevMode !== 'cmyw') {
        _preCMYWPaletteBackup = filaments.map(f => ({ ...f }));
        _preCMYWLightingBackup = config.lightingPreset || 'gallery';
        filaments = [
            { name: 'Bambu CMYK Cyan', color: '#0096d6', td: 5.5, startPct: 0.00 },
            { name: 'Bambu CMYK Magenta', color: '#e5007d', td: 5.0, startPct: 0.20 },
            { name: 'Bambu CMYK Yellow', color: '#ffe600', td: 7.5, startPct: 0.40 },
            { name: 'Bambu CMYK White', color: '#ffffff', td: 5.0, startPct: 0.60 }
        ];
        if (activeFilamentSlot >= filaments.length) activeFilamentSlot = filaments.length - 1;
        renderFilamentStackUI();
        if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
        if (!isLightbox) applyLightingPreset('lightbox', true);
    } else if (prevMode === 'cmyw' && config.colorMode !== 'cmyw') {
        if (Array.isArray(_preCMYWPaletteBackup) && _preCMYWPaletteBackup.length >= 2) {
            filaments = _preCMYWPaletteBackup.map(f => ({ ...f }));
            if (activeFilamentSlot >= filaments.length) activeFilamentSlot = filaments.length - 1;
            _preCMYWPaletteBackup = null;
            renderFilamentStackUI();
            if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
        }
        if (_preCMYWLightingBackup && _preCMYWLightingBackup !== 'lightbox' && isLightbox) {
            applyLightingPreset(_preCMYWLightingBackup, true);
        }
        _preCMYWLightingBackup = null;
    }

    requestMeshUpdate();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    if (typeof renderOpticalMixingStrip === 'function') renderOpticalMixingStrip();
    updateSlicerTable();
    updateColorMatchBadge();
    if (typeof updatePoopModeAdvisorUI === 'function') updatePoopModeAdvisorUI();
}

function updateQualityParams(only3D = false) {
    const readInt = (id, fallback) => { const e = document.getElementById(id); return e ? parseInt(e.value, 10) : fallback; };
    const prevImgKey = `${config.gamma}|${config.shadowLift}|${config.highlightCeiling}|${config.vibrance}|${config.subjectPop}|${config.claheStrength}|${config.bilateralEdgeLock}|${config.boostFineLines}|${config.preserveEyes}`;

    const tdEl = document.getElementById('slider-td-blend');
    if (tdEl) config.tdOpticalBlend = parseInt(tdEl.value, 10);
    const dithEl = document.getElementById('slider-dithering');
    if (dithEl) config.opticalDithering = Math.max(0, Math.min(100, parseInt(dithEl.value, 10) || 0));
    const sharpEl = document.getElementById('slider-sharpness');
    if (sharpEl) config.detailSharpness = parseInt(sharpEl.value, 10);
    const popEl = document.getElementById('slider-subject-pop');
    if (popEl) config.subjectPop = parseInt(popEl.value, 10);
    const claheEl = document.getElementById('slider-clahe');
    if (claheEl) config.claheStrength = Math.max(0, Math.min(100, parseInt(claheEl.value, 10) || 0));

    const snapEl = document.getElementById('slider-boundary-sharpness') || document.getElementById('slider-color-snap');
    if (snapEl) {
        const sv = Math.max(10, Math.min(100, parseInt(snapEl.value, 10) || 80));
        config.colorSnap = sv;
        config.boundarySharpness = sv;
    }

    config.sculpturalDome = readInt('slider-sculpt-dome', config.sculpturalDome);

    const gammaEl = document.getElementById('slider-gamma');
    if (gammaEl) {
        const gVal = parseFloat(gammaEl.value);
        config.gamma = Math.max(0.4, Math.min(2.2, Number.isFinite(gVal) ? gVal : 1.0));
    }

    config.shadowLift = readInt('slider-shadow-lift', config.shadowLift);
    config.highlightCeiling = readInt('slider-highlight-ceiling', config.highlightCeiling);
    config.vibrance = readInt('slider-vibrance', config.vibrance);

    const prevCmStrat = !!config.colorMatchStratified;
    const prevSilk = !!config.autoSilkBevel;
    const prevDual = !!config.dualRevealEnabled;

    const chkBi = document.getElementById('chk-bilateral');
    if (chkBi) config.bilateralEdgeLock = chkBi.checked;
    const chkFine = document.getElementById('chk-boost-fine-lines');
    if (chkFine) config.boostFineLines = chkFine.checked;
    const chkEyes = document.getElementById('chk-preserve-eyes');
    if (chkEyes) config.preserveEyes = chkEyes.checked;
    const chkCmStrat = document.getElementById('chk-color-match-stratified');
    if (chkCmStrat) config.colorMatchStratified = chkCmStrat.checked;
    const chkSilk = document.getElementById('chk-auto-silk-bevel');
    if (chkSilk) config.autoSilkBevel = chkSilk.checked;
    const chkPoop = document.getElementById('chk-save-poop-mode');
    if (chkPoop) config.savePoopMode = chkPoop.checked;
    const chkDual = document.getElementById('chk-dual-reveal');
    if (chkDual) config.dualRevealEnabled = chkDual.checked;

    // Auto-switch to Stratified mode when user enables Stratified-exclusive features so the checkbox works immediately!
    if (((config.colorMatchStratified && !prevCmStrat) || (config.autoSilkBevel && !prevSilk)) && config.colorMode !== 'stratified') {
        config.colorMode = 'stratified';
        const cmSel = document.getElementById('select-color-mode');
        if (cmSel) cmSel.value = 'stratified';
        const modeBadge = document.getElementById('badge-color-mode');
        if (modeBadge) modeBadge.innerText = currentLang === 'fr' ? 'Pauses M600' : 'Layer-Swap M600';
        showToast(currentLang === 'fr'
            ? '🏔️ Mode Relief Stratifié activé automatiquement pour cette option !'
            : '🏔️ Switched to Stratified Relief mode for this optical feature!');
    }
    if (config.dualRevealEnabled && !prevDual && (typeof nightRevealImage === 'undefined' || !nightRevealImage)) {
        showToast(currentLang === 'fr'
            ? '🌙 Cliquez sur « Importer Photo Nuit LED » pour charger la 2e image secrète !'
            : '🌙 Click "Upload Night Reveal Photo" below to load your hidden 2nd backlight image!');
    }

    syncQualityControlsUI();

    const nextImgKey = `${config.gamma}|${config.shadowLift}|${config.highlightCeiling}|${config.vibrance}|${config.subjectPop}|${config.claheStrength}|${config.bilateralEdgeLock}|${config.boostFineLines}|${config.preserveEyes}`;
    const needImgReprocess = !only3D && (prevImgKey !== nextImgKey);

    if (_qualityParamsRafId) cancelAnimationFrame(_qualityParamsRafId);
    _qualityParamsRafId = requestAnimationFrame(() => {
        _qualityParamsRafId = null;
        if (needImgReprocess) processSourceImage(true, false);
        if (typeof renderOpticalMixingStrip === 'function') renderOpticalMixingStrip();
        requestMeshUpdate();
        if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    });
}

// ==========================================
// 📐 SHARED LAYER PHASE MATH & REAR MOUNT BOSS DEPTH
// ==========================================

function getEffectiveRearBaseZ(overrideOptions = null) {
    let baseZ = Math.max(0.20, config.baseThickness || 0.60);
    const isFlat = !config.topography || config.topography === 'flat' || !!(overrideOptions && overrideOptions.tileCrop);
    if (!isFlat) return baseZ;

    const mount = (overrideOptions && overrideOptions.tileCrop && !overrideOptions.tileCrop.isTriptych)
        ? 'flat'
        : (config.mounting || 'flat');

    if (mount === 'keyhole') baseZ = Math.max(baseZ, 3.20);
    else if (mount === 'magnets_6' || mount === 'magnets_10') baseZ = Math.max(baseZ, 2.56);
    else if (mount === 'magnets_8') baseZ = Math.max(baseZ, 3.56);

    if (config.nfcPocket) baseZ = Math.max(baseZ, 1.08); // 0.64mm pocket + 0.44mm flat solid ceiling!
    if (config.dualRevealEnabled && nightRevealLumBuffer) baseZ = Math.max(baseZ, 1.60);
    if (overrideOptions && overrideOptions.tileCrop && overrideOptions.muralConnector === 'dovetail') {
        baseZ = Math.max(baseZ, 1.48);
    }
    if (overrideOptions && overrideOptions.tileCrop && overrideOptions.muralConnector === 'magnets') {
        baseZ = Math.max(baseZ, 2.48);
    }
    if (config.backsideSignatureEnabled && (config.backsideSignatureText || config.backsideEditionText)) {
        const firstH = Math.max(0.08, config.firstLayerHeight || 0.20);
        const layerH = Math.max(0.04, config.layerHeight || 0.08);
        const sigDepth = Math.max(firstH + layerH, Math.min(0.48, Number(config.backsideSignatureDepth) || 0.28));
        baseZ = Math.max(baseZ, sigDepth + 0.44);
    }
    return Math.round(baseZ * 100) / 100;
}

// Preserves the user's FULL multi-color relief span even when rear hardware thickens baseZ!
function getEffectiveMaxReliefZ(overrideOptions = null) {
    const rawBase = Math.max(0.20, config.baseThickness || 0.60);
    const rawMax = Math.max(rawBase + 0.40, config.maxRelief || 2.40);
    const desiredSpan = Math.max(0.80, rawMax - rawBase);
    const effBase = getEffectiveRearBaseZ(overrideOptions);
    return Math.round(Math.max(rawMax, effBase + desiredSpan) * 100) / 100;
}

// Quantizes height strictly onto physical slicer layer planes: firstLayerHeight + k * step
function quantizeHeightToSlicerLayer(zMm, step, minZ = 0, maxZ = 999) {
    if (!step || step <= 0) {
        const lo = Number.isFinite(minZ) ? minZ : 0;
        const hi = Number.isFinite(maxZ) ? maxZ : 999;
        return Math.max(lo, Math.min(hi, zMm));
    }
    return OpticalCore.quantizeToSlicerPlane(zMm, config.firstLayerHeight || 0.20, step, minZ, maxZ);
}

// Exact physical slicer layer number for a Z coordinate (mm)
function heightToLayerNumber(zMm, isSwapBoundary = false) {
    return OpticalCore.layerNumberFromHeight(zMm, config.firstLayerHeight || 0.20, config.layerHeight || 0.08, isSwapBoundary);
}

// Single Source of Truth slot swap boundary (0 off-by-1 across Preview, Split STL, Swap Guide & 3MF!)
function getSlotStartZAndLayer(idx, overrideOptions = null) {
    const baseZ = getEffectiveRearBaseZ(overrideOptions);
    const maxZ = getEffectiveMaxReliefZ(overrideOptions);
    const firstH = Math.max(0.08, config.firstLayerHeight || 0.20);
    const layerH = Math.max(0.04, config.layerHeight || 0.08);
    const bounds = OpticalCore.computeAllSlotLayerBoundaries(filaments, baseZ, maxZ, firstH, layerH);
    const b = bounds[idx] || { startZ: 0.0, startLayer: 1, triggerTopZ: firstH };
    return {
        startZ: b.startZ,
        startLayer: b.startLayer,
        triggerTopZ: b.triggerTopZ
    };
}

function getTotalLayerCount(includeFrameHeight = false) {
    const isCurved = config.topography && config.topography !== 'flat';
    if (isCurved) return heightToLayerNumber(config.height || 140, false);
    let maxHeightMm = getEffectiveMaxReliefZ();
    if (includeFrameHeight && config.frameStyle && config.frameStyle !== 'none') {
        maxHeightMm += (config.frameStyle === 'deep' ? 3.0 : 1.0);
    }
    return heightToLayerNumber(maxHeightMm, false);
}

// ==========================================
// ⛰️ 3D HEIGHTMAP RELIEF MESH GENERATOR (WATERTIGHT, LINEAR PBR, REAL INSPECTORS, MICRO-LAYER SHADER)
// ==========================================

function generate3DReliefMesh() {
    if (!scene || !heightDataBuffer || !processedCanvas.width || typeof THREE === 'undefined') return;

    const srcCols = processedCanvas.width;
    const srcRows = processedCanvas.height;
    // Smart interactive 3D preview mesh grid: preserves FULL 360/512px source buffers for 2D & CAD export,
    // while keeping live WebGL geometry ultra-fluid (~57k-87k tris vs 515k-1,044k tris = 9x-12x faster!)
    const maxPreviewDim = (config.engineResolution >= 512) ? 208 : 168;
    const prevScale = Math.min(1.0, maxPreviewDim / Math.max(srcCols, srcRows));
    const cols = Math.max(32, Math.round(srcCols * prevScale));
    const rows = Math.max(32, Math.round(srcRows * prevScale));
    const srcColMap = new Int32Array(cols);
    const srcRowMap = new Int32Array(rows);
    for (let c = 0; c < cols; c++) srcColMap[c] = Math.min(srcCols - 1, Math.round((c / Math.max(1, cols - 1)) * (srcCols - 1)));
    for (let r = 0; r < rows; r++) srcRowMap[r] = Math.min(srcRows - 1, Math.round((r / Math.max(1, rows - 1)) * (srcRows - 1)));

    const w = Math.max(20, config.width || 140);
    const h = Math.max(20, config.height || 140);
    const baseZ = getEffectiveRearBaseZ();
    const maxReliefZ = getEffectiveMaxReliefZ();
    const layerH = Math.max(0.04, config.layerHeight || 0.08);
    const firstH = Math.max(0.08, config.firstLayerHeight || 0.20);
    const topo = config.topography || 'flat';
    const isFlatTopo = (topo === 'flat');
    const isClosedCyl = (topo === 'cylinder');
    const N = cols * rows;

    const sortedTD = prepareSortedFilamentsForTD(filaments);
    const parsedOrig = filaments.map((f, i) => {
        const rgb = hexToRgb(f.color);
        return {
            idx: i,
            rgb,
            lin: [SRGB_TO_LIN_LUT[rgb[0]], SRGB_TO_LIN_LUT[rgb[1]], SRGB_TO_LIN_LUT[rgb[2]]],
            lab: rgbToLab(rgb[0], rgb[1], rgb[2]),
            td: Math.max(0.2, parseFloat(f.td) || 1.5),
            startPct: i === 0 ? 0.0 : (f.startPct || 0)
        };
    });
    const baseRgbCache = parsedOrig[0] ? parsedOrig[0].rgb : [17, 24, 39];
    const hasBgNeed = (config.bgMode === 'flatten_bg' || config.bgMode === 'cameo_dome' || config.sculpturalDome > 0 || config.removeCanvasBg);
    const bgRgb = hasBgNeed ? computeBorderBackgroundRGB(colorDataBuffer, srcCols, srcRows) : null;

    // Pre-build Optical Stack LUT ONCE per mesh rebuild!
    // Powers BOTH O(1) Stratified Kubelka-Munk shading (40x faster!) AND O(1) Color-Match Stratified!
    const blendStrength = (config.tdOpticalBlend !== undefined ? config.tdOpticalBlend : 65) / 100;
    const useColorMatchLUT = (config.colorMode === 'stratified' && !!config.colorMatchStratified && typeof OpticalCore !== 'undefined');
    const opticalLUT = (config.colorMode === 'stratified' && typeof OpticalCore !== 'undefined')
        ? OpticalCore.buildOpticalStackLUT(baseZ, maxReliefZ, sortedTD, blendStrength, config.opticalModel || 'kubelka_munk', {
            firstLayerHeight: firstH,
            layerHeight: layerH,
            quantizePlanes: !!(config.quantizeOpticalPlanes !== false)
        }, useColorMatchLUT ? 96 : 256)
        : null;
    const lutMaxIdx = opticalLUT ? (opticalLUT.length - 1) : 0;

    const topZArr = new Float32Array(N);
    const botZArr = new Float32Array(N);
    const voidArr = new Uint8Array(N);
    const chosenSlotArr = new Uint8Array(N);
    const snapAmount = Math.max(0.1, Math.min(1.0, (config.boundarySharpness !== undefined ? config.boundarySharpness : config.colorSnap) / 100));
    const sharpAmt = (config.detailSharpness || 0) * 0.032;
    const ditherPct = config.opticalDithering || 0;
    const qStep = config.layerQuantizeStep || 0;
    const reliefSpan = Math.max(0.08, maxReliefZ - baseZ);
    const invReliefSpan = 1.0 / reliefSpan;
    const isLinearTarget = !!(renderer && renderer.outputEncoding === THREE.sRGBEncoding);
    const toVertCol = (c255) => {
        const clamped = c255 < 0 ? 0 : (c255 > 255 ? 255 : (c255 + 0.5) | 0);
        return isLinearTarget ? SRGB_TO_LIN_LUT[clamped] : (clamped * 0.00392156862745098);
    };
    const needRearCavity = isFlatTopo && (
        (config.dualRevealEnabled && nightRevealLumBuffer) ||
        config.nfcPocket ||
        (config.mounting && config.mounting !== 'flat' && config.mounting !== 'hole' && config.mounting !== 'stand') ||
        (config.backsideSignatureEnabled && (config.backsideSignatureText || config.backsideEditionText))
    );
    const hasQR = !!(activeQRStamp && activeQRStamp.matrix);
    const hasWave = !!(activeSoundwave && activeSoundwave.bars);

    for (let r = 0; r < rows; r++) {
        const vNorm = r / Math.max(1, rows - 1);
        const ny = 1.0 - vNorm * 2.0;
        const yMm = ny * (h * 0.5);
        const sr = srcRowMap[r];
        const srcRowOff = sr * srcCols;
        for (let c = 0; c < cols; c++) {
            const pIdx = r * cols + c;
            const sc = srcColMap[c];
            const spIdx = srcRowOff + sc;
            const uNorm = c / Math.max(1, cols - 1);
            const nx = uNorm * 2.0 - 1.0;
            const xMm = nx * (w * 0.5);

            if (isPixelCutoutVoid(sc, sr, srcCols, srcRows, bgRgb, baseRgbCache)) {
                voidArr[pIdx] = 1;
                topZArr[pIdx] = baseZ;
                botZArr[pIdx] = 0;
                continue;
            }

            const i4 = spIdx * 4;
            const cr = colorDataBuffer[i4], cg = colorDataBuffer[i4 + 1], cb = colorDataBuffer[i4 + 2];
            let lum = heightDataBuffer[spIdx];
            const userSlot = filamentSlotBuffer ? filamentSlotBuffer[spIdx] : 255;

            if (sharpAmt > 0.001 && userSlot === 255 && sc > 0 && sc < srcCols - 1 && sr > 0 && sr < srcRows - 1) {
                const avgN = (heightDataBuffer[spIdx - 1] + heightDataBuffer[spIdx + 1] + heightDataBuffer[spIdx - srcCols] + heightDataBuffer[spIdx + srcCols]) * 0.25;
                lum = Math.max(0, Math.min(1, lum + (lum - avgN) * sharpAmt * 3.5));
            }

            if (config.bgMode === 'vignette') {
                const rSq = nx * nx + ny * ny;
                lum *= Math.max(0.08, 1.0 - rSq * 0.42);
            } else if (config.bgMode === 'flatten_bg' && bgRgb) {
                const dBg = Math.sqrt(colorDistSq(cr, cg, cb, bgRgb[0], bgRgb[1], bgRgb[2]));
                if (dBg < 55) lum *= (dBg / 55) * 0.35;
            } else if (config.bgMode === 'cameo_dome') {
                lum = computeSculpturalBasReliefZ(lum, nx, ny, cr, cg, cb, bgRgb, Math.max(45, config.sculpturalDome || 45));
            }

            if (config.sculpturalDome > 0 && config.bgMode !== 'cameo_dome') {
                lum = computeSculpturalBasReliefZ(lum, nx, ny, cr, cg, cb, bgRgb, config.sculpturalDome);
            }

            if (config.smartCutoutActive && config.smartCutoutMode === 'flatten' && smartCutoutMask && smartCutoutMask.length > spIdx && smartCutoutMask[spIdx] === 1) {
                lum = 0.0;
            }

            let zVal;
            if (config.colorMode === 'luminance' && typeof OpticalCore !== 'undefined') {
                const lithoTd = parsedOrig[parsedOrig.length - 1]?.td || 3.5;
                zVal = OpticalCore.computeLithophaneZ(lum, baseZ, reliefSpan, lithoTd);
            } else if (config.colorMode === 'cmyw') {
                const ch = computeCMYWChannels(cr, cg, cb);
                zVal = baseZ + (1.0 - Math.pow(ch.lum, 0.72)) * reliefSpan;
            } else if (config.colorMode === 'stratified' && userSlot < parsedOrig.length) {
                const slotStart = parsedOrig[userSlot].startPct;
                const slotNext = (userSlot + 1 < parsedOrig.length) ? parsedOrig[userSlot + 1].startPct : 1.0;
                const midFrac = Math.min(0.99, slotStart + (slotNext - slotStart) * 0.62);
                zVal = baseZ + midFrac * reliefSpan;
            } else if (useColorMatchLUT && opticalLUT) {
                zVal = OpticalCore.solveColorMatchEntryForPixel(cr, cg, cb, lum, opticalLUT, 0.14).z;
            } else {
                let dLum = lum;
                if (config.colorMode === 'stratified' && ditherPct > 0 && typeof BAYER_8X8 !== 'undefined') {
                    const bayer = ((BAYER_8X8[((r & 7) << 3) | (c & 7)] / 64.0) - 0.5) * (ditherPct / 100.0) * 0.14;
                    dLum = Math.max(0, Math.min(1, lum + bayer));
                }
                zVal = baseZ + dLum * reliefSpan;
            }

            // Auto Silk / Gold Accent Bevel Layer on high-contrast highlight ridges!
            if (config.autoSilkBevel && config.colorMode === 'stratified' && sc > 0 && sc < srcCols - 1 && sr > 0 && sr < srcRows - 1) {
                const gx = Math.abs(heightDataBuffer[spIdx + 1] - heightDataBuffer[spIdx - 1]);
                const gy = Math.abs(heightDataBuffer[spIdx + srcCols] - heightDataBuffer[spIdx - srcCols]);
                if (Math.hypot(gx, gy) > 0.24 && lum > 0.62) {
                    zVal = Math.max(zVal, maxReliefZ - layerH);
                }
            }

            if (customZDeltaBuffer && customZDeltaBuffer[spIdx] !== 0) {
                zVal += customZDeltaBuffer[spIdx];
            }

            if (hasWave) {
                const waveSample = sampleActiveSoundwave(uNorm, vNorm);
                if (waveSample === true) {
                    zVal = maxReliefZ;
                } else if (waveSample === false) {
                    zVal = Math.max(baseZ, maxReliefZ - Math.max(0.24, layerH * 3));
                }
            }

            if (hasQR) {
                const qrSample = sampleActiveQRStamp(uNorm, vNorm);
                if (qrSample === true) {
                    zVal = (config.colorMode === 'stratified') ? baseZ : maxReliefZ;
                } else if (qrSample === false) {
                    zVal = (config.colorMode === 'stratified') ? maxReliefZ : Math.max(baseZ, maxReliefZ - Math.max(0.24, layerH * 3));
                }
            }

            const minZClamp = Math.max(0.24, baseZ * 0.5);
            if (qStep > 0) {
                zVal = quantizeHeightToSlicerLayer(zVal, qStep, minZClamp, maxReliefZ + 0.64);
            } else {
                zVal = Math.max(minZClamp, Math.min(maxReliefZ + 0.64, zVal));
            }

            topZArr[pIdx] = zVal;
            botZArr[pIdx] = needRearCavity ? computeRearCavityDepthMm(xMm, yMm, zVal, w, h, baseZ, spIdx) : 0.0;

            if (userSlot < parsedOrig.length) {
                chosenSlotArr[pIdx] = userSlot;
            } else {
                chosenSlotArr[pIdx] = findClosestFilamentWithDither(cr, cg, cb, c, r, parsedOrig, ditherPct);
            }
        }
    }

    // Pass 1.5: Anti-spike clamp + post-clamp cavity skin safety floor (>=0.44mm)
    if (config.bilateralEdgeLock) {
        const tmpZ = new Float32Array(topZArr);
        for (let r = 1; r < rows - 1; r++) {
            for (let c = 1; c < cols - 1; c++) {
                const pIdx = r * cols + c;
                if (voidArr[pIdx]) continue;
                const zc = tmpZ[pIdx];
                const nAvg = (tmpZ[pIdx - 1] + tmpZ[pIdx + 1] + tmpZ[pIdx - cols] + tmpZ[pIdx + cols]) * 0.25;
                const maxDiff = Math.max(
                    Math.abs(zc - tmpZ[pIdx - 1]), Math.abs(zc - tmpZ[pIdx + 1]),
                    Math.abs(zc - tmpZ[pIdx - cols]), Math.abs(zc - tmpZ[pIdx + cols])
                );
                if (maxDiff > 0.72 && Math.abs(zc - nAvg) > 0.45) {
                    topZArr[pIdx] = nAvg + (zc - nAvg) * 0.52;
                    if (botZArr[pIdx] > topZArr[pIdx] - 0.44) {
                        botZArr[pIdx] = Math.max(0, topZArr[pIdx] - 0.44);
                    }
                }
            }
        }
    }

    // Pre-compute Real Morphological Nozzle Feature-Width Map when Nozzle Inspector is active!
    let nozzleRiskMap = null;
    const dxMm = w / Math.max(1, cols - 1);
    const dyMm = h / Math.max(1, rows - 1);
    if (isNozzleInspectMode) {
        nozzleRiskMap = new Uint8Array(N);
        const minFeatureMm = (Number(config.nozzleSize) || 0.40) * 1.15;
        const maxStepsX = Math.max(1, Math.ceil(minFeatureMm / Math.max(0.05, dxMm)));
        const maxStepsY = Math.max(1, Math.ceil(minFeatureMm / Math.max(0.05, dyMm)));
        const zBandTol = Math.max(0.16, layerH * 2.0);
        const isChrom = (config.colorMode === 'chromatic');

        for (let r = 1; r < rows - 1; r++) {
            for (let c = 1; c < cols - 1; c++) {
                const pIdx = r * cols + c;
                if (voidArr[pIdx]) continue;
                const mySlot = chosenSlotArr[pIdx];
                const myZ = topZArr[pIdx];
                let runX = 1;
                for (let k = 1; k <= maxStepsX && c - k >= 0; k++) {
                    const q = pIdx - k;
                    if (voidArr[q] || (isChrom ? chosenSlotArr[q] !== mySlot : Math.abs(topZArr[q] - myZ) > zBandTol)) break;
                    runX++;
                }
                for (let k = 1; k <= maxStepsX && c + k < cols; k++) {
                    const q = pIdx + k;
                    if (voidArr[q] || (isChrom ? chosenSlotArr[q] !== mySlot : Math.abs(topZArr[q] - myZ) > zBandTol)) break;
                    runX++;
                }
                let runY = 1;
                for (let k = 1; k <= maxStepsY && r - k >= 0; k++) {
                    const q = pIdx - k * cols;
                    if (voidArr[q] || (isChrom ? chosenSlotArr[q] !== mySlot : Math.abs(topZArr[q] - myZ) > zBandTol)) break;
                    runY++;
                }
                for (let k = 1; k <= maxStepsY && r + k < rows; k++) {
                    const q = pIdx + k * cols;
                    if (voidArr[q] || (isChrom ? chosenSlotArr[q] !== mySlot : Math.abs(topZArr[q] - myZ) > zBandTol)) break;
                    runY++;
                }
                const minRunMm = Math.min(runX * dxMm, runY * dyMm);
                if (minRunMm < minFeatureMm * 0.78) nozzleRiskMap[pIdx] = 2;
                else if (minRunMm < minFeatureMm) nozzleRiskMap[pIdx] = 1;
            }
        }
    }

    const positions = new Float32Array(N * 2 * 3);
    const uvs = new Float32Array(N * 2 * 2);
    const colors = new Float32Array(N * 2 * 3);
    const kelvinHex = KELVIN_HEX_MAP[config.lightboxKelvin || 4000] || 0xfff4e0;
    const kr = ((kelvinHex >> 16) & 255) / 255;
    const kg = ((kelvinHex >> 8) & 255) / 255;
    const kb = (kelvinHex & 255) / 255;
    const avgTd = Math.max(1.2, parsedOrig.reduce((s, f) => s + f.td, 0) / Math.max(1, parsedOrig.length));
    const brightFil = parsedOrig[parsedOrig.length - 1] || parsedOrig[0];
    const baseCol0 = parsedOrig[0] ? parsedOrig[0].rgb : [17, 24, 39];

    let sumDE = 0, maxDE = 0, deCount = 0;
    let worstR = 0, worstG = 0, worstB = 0, worstWeightSum = 0;
    let peakDER = 255, peakDEG = 128, peakDEB = 64;
    const isoSlot = (typeof isolatedFilamentSlot === 'number' && isolatedFilamentSlot >= 0 && isolatedFilamentSlot < filaments.length) ? isolatedFilamentSlot : -1;
    let isoStartZ = 0, isoEndZ = maxReliefZ + 2.0;
    if (isoSlot >= 0 && config.colorMode === 'stratified') {
        isoStartZ = (isoSlot === 0) ? 0.0 : getSlotStartZAndLayer(isoSlot).startZ;
        isoEndZ = (isoSlot + 1 < filaments.length) ? getSlotStartZAndLayer(isoSlot + 1).startZ : (maxReliefZ + 2.0);
    }
    const isTriptych = !!config.triptychPreview && isFlatTopo;
    const tripGapMm = isTriptych ? Math.max(10, Math.min(40, Number(config.triptychGapMm) || 20)) : 0;
    const tripCol1 = Math.floor(cols / 3);
    const tripCol2 = Math.floor((cols * 2) / 3);
    const hasDualReveal = !!(config.dualRevealEnabled && nightRevealLumBuffer && nightRevealLumBuffer.length === srcCols * srcRows);

    for (let r = 0; r < rows; r++) {
        const vNorm = r / Math.max(1, rows - 1);
        const ny = 1.0 - vNorm * 2.0;
        const yMm = ny * (h * 0.5);
        const sr = srcRowMap[r];
        const srcRowOff = sr * srcCols;
        for (let c = 0; c < cols; c++) {
            const pIdx = r * cols + c;
            const spIdx = srcRowOff + srcColMap[c];
            const uNorm = c / Math.max(1, cols - 1);
            const nx = uNorm * 2.0 - 1.0;
            let xMm = nx * (w * 0.5);
            if (isTriptych) {
                if (c < tripCol1) xMm -= tripGapMm;
                else if (c >= tripCol2) xMm += tripGapMm;
            }

            const tZ = topZArr[pIdx];
            const bZ = botZArr[pIdx];
            const t3 = pIdx * 3;
            const b3 = (N + pIdx) * 3;

            if (isFlatTopo) {
                // Zero-allocation fast path for flat plaques (eliminates 200k heap arrays per rebuild!)
                positions[t3] = xMm; positions[t3 + 1] = yMm; positions[t3 + 2] = tZ;
                positions[b3] = xMm; positions[b3 + 1] = yMm; positions[b3 + 2] = bZ;
            } else {
                const ptTop = applyTopographyVertex(xMm, yMm, tZ, w, h, topo, false);
                const ptBot = applyTopographyVertex(xMm, yMm, bZ, w, h, topo, false);
                positions[t3] = ptTop[0]; positions[t3 + 1] = ptTop[1]; positions[t3 + 2] = ptTop[2];
                positions[b3] = ptBot[0]; positions[b3 + 1] = ptBot[1]; positions[b3 + 2] = ptBot[2];
            }

            const t2 = pIdx * 2;
            const b2 = (N + pIdx) * 2;
            uvs[t2] = uNorm; uvs[t2 + 1] = 1.0 - vNorm;
            uvs[b2] = uNorm; uvs[b2 + 1] = 1.0 - vNorm;

            const i4 = spIdx * 4;
            const cr = colorDataBuffer[i4], cg = colorDataBuffer[i4 + 1], cb = colorDataBuffer[i4 + 2];
            const lum = heightDataBuffer[spIdx];
            const slotIdx = chosenSlotArr[pIdx];
            const userSlot = filamentSlotBuffer ? filamentSlotBuffer[spIdx] : 255;

            let outR = cr, outG = cg, outB = cb;
            let physR = cr, physG = cg, physB = cb;
            const qrSample = hasQR ? sampleActiveQRStamp(uNorm, vNorm) : null;
            const waveSample = hasWave ? sampleActiveSoundwave(uNorm, vNorm) : null;

            if (qrSample === true) {
                outR = physR = baseCol0[0]; outG = physG = baseCol0[1]; outB = physB = baseCol0[2];
            } else if (qrSample === false) {
                outR = physR = brightFil.rgb[0]; outG = physG = brightFil.rgb[1]; outB = physB = brightFil.rgb[2];
            } else if (waveSample === true) {
                outR = physR = brightFil.rgb[0]; outG = physG = brightFil.rgb[1]; outB = physB = brightFil.rgb[2];
            } else if (waveSample === false) {
                outR = physR = baseCol0[0]; outG = physG = baseCol0[1]; outB = physB = baseCol0[2];
            } else if (config.colorMode === 'cmyw') {
                const cmywLit = computeCMYWBacklitColor(cr, cg, cb, Math.max(0.1, tZ - bZ), maxReliefZ, kelvinHex);
                physR = cmywLit[0]; physG = cmywLit[1]; physB = cmywLit[2];
                if (isLightbox) {
                    outR = cmywLit[0]; outG = cmywLit[1]; outB = cmywLit[2];
                } else {
                    outR = Math.round(230 - (255 - cr) * 0.24);
                    outG = Math.round(230 - (255 - cg) * 0.24);
                    outB = Math.round(230 - (255 - cb) * 0.24);
                }
            } else if (config.colorMode === 'luminance') {
                const gVal = Math.round(lum * 255);
                outR = physR = gVal; outG = physG = gVal; outB = physB = gVal;
            } else if (config.colorMode === 'stratified') {
                if (opticalLUT) {
                    // O(1) precomputed Kubelka-Munk optical stack LUT lookup (40x faster!)
                    const fZ = Math.max(0, Math.min(1, (tZ - baseZ) * invReliefSpan));
                    const lutRgb = opticalLUT[Math.round(fZ * lutMaxIdx)].rgb;
                    outR = physR = lutRgb[0]; outG = physG = lutRgb[1]; outB = physB = lutRgb[2];
                } else {
                    const tdRgb = computeBeerLambertTDColor(lum, tZ, baseZ, maxReliefZ, sortedTD, blendStrength, true);
                    outR = physR = tdRgb[0]; outG = physG = tdRgb[1]; outB = physB = tdRgb[2];
                }
            } else {
                const fil = parsedOrig[Math.min(slotIdx, parsedOrig.length - 1)] || parsedOrig[0];
                physR = fil.rgb[0]; physG = fil.rgb[1]; physB = fil.rgb[2];
                if (userSlot < parsedOrig.length || isColorMapMode) {
                    outR = fil.rgb[0]; outG = fil.rgb[1]; outB = fil.rgb[2];
                } else {
                    const snap = snapAmount;
                    let rMix = cr + (fil.rgb[0] - cr) * snap;
                    let gMix = cg + (fil.rgb[1] - cg) * snap;
                    let bMix = cb + (fil.rgb[2] - cb) * snap;
                    if (!config.removeCanvasBg && slotIdx > 0 && blendStrength > 0.05) {
                        const dz = Math.max(0.04, tZ - baseZ);
                        const trans = Math.exp(-3.45 * dz / Math.max(0.25, fil.td));
                        const baseInf = Math.min(0.36, trans * blendStrength * 0.40);
                        rMix = rMix * (1 - baseInf) + baseCol0[0] * baseInf;
                        gMix = gMix * (1 - baseInf) + baseCol0[1] * baseInf;
                        bMix = bMix * (1 - baseInf) + baseCol0[2] * baseInf;
                    }
                    outR = rMix; outG = gMix; outB = bMix;
                }
            }

            // Real Backlit Lithophane & Dual-Image Day/Night LED Reveal Shading!
            if (isLightbox && config.colorMode !== 'cmyw' && !isDeltaEHeatmap && !isOverhangWarning && !isZebraExposure && !isNozzleInspectMode) {
                const thick = Math.max(0.15, tZ - bZ);
                const trans = Math.exp(-1.55 * thick / Math.max(0.8, avgTd * 0.65));
                if (hasDualReveal) {
                    const nLum = nightRevealLumBuffer[spIdx];
                    const glow = 0.16 + trans * (0.85 + nLum * 1.45);
                    outR = Math.min(255, (outR * 0.55 + nLum * 255 * 0.65) * glow * kr);
                    outG = Math.min(255, (outG * 0.55 + nLum * 255 * 0.65) * glow * kg);
                    outB = Math.min(255, (outB * 0.55 + nLum * 255 * 0.65) * glow * kb);
                } else {
                    const glow = 0.14 + trans * 1.35;
                    outR = Math.min(255, outR * glow * kr + 28 * trans * kr);
                    outG = Math.min(255, outG * glow * kg + 28 * trans * kg);
                    outB = Math.min(255, outB * glow * kb + 28 * trans * kb);
                }
            }

            let dispR = outR, dispG = outG, dispB = outB;
            let backR = baseCol0[0], backG = baseCol0[1], backB = baseCol0[2];

            if (isDeltaEHeatmap && !voidArr[pIdx]) {
                // Compare source photo strictly against 100% pure physical filament color!
                const de = deltaE2000(rgbToLab(cr, cg, cb), rgbToLab(physR, physG, physB));
                sumDE += de; deCount++;
                if (de > maxDE) { maxDE = de; peakDER = cr; peakDEG = cg; peakDEB = cb; }
                if (de > 10.5) {
                    const wt = (de - 9.0) * (de - 9.0);
                    worstR += cr * wt; worstG += cg * wt; worstB += cb * wt; worstWeightSum += wt;
                }
                if (de < 3.0) { dispR = 16; dispG = 185; dispB = 129; }
                else if (de < 6.5) { dispR = 132; dispG = 204; dispB = 22; }
                else if (de < 10.5) { dispR = 250; dispG = 204; dispB = 21; }
                else if (de < 15.0) { dispR = 249; dispG = 115; dispB = 22; }
                else { dispR = 239; dispG = 68; dispB = 68; }
            } else if (isZebraExposure) {
                const zNorm = Math.max(0, Math.min(1, (tZ - baseZ) / reliefSpan));
                if (tZ >= maxReliefZ - 0.04) { dispR = 236; dispG = 72; dispB = 153; }
                else if (tZ <= baseZ + 0.04) { dispR = 6; dispG = 182; dispB = 212; }
                else {
                    const gGray = Math.round(zNorm * 165 + 28);
                    dispR = gGray; dispG = gGray; dispB = gGray;
                }
            } else if (isNozzleInspectMode && nozzleRiskMap) {
                const nr = nozzleRiskMap[pIdx];
                if (nr === 2) { dispR = 239; dispG = 68; dispB = 68; }
                else if (nr === 1) { dispR = 245; dispG = 158; dispB = 11; }
                else { dispR = outR * 0.42 + 16; dispG = outG * 0.42 + 26; dispB = outB * 0.42 + 36; }
            } else if (isOverhangWarning) {
                let risk = 0;
                if (topo === 'flat') {
                    if (bZ > 0.30) {
                        risk = 2;
                        backR = 239; backG = 68; backB = 68; // Highlight rear cavities on BACK face too!
                    } else if (c > 0 && c < cols - 1 && r > 0 && r < rows - 1) {
                        // 1-neighbor forward/backward max gradient catches single-pixel needle spires!
                        const gx = Math.max(Math.abs(tZ - topZArr[pIdx - 1]), Math.abs(topZArr[pIdx + 1] - tZ)) / Math.max(0.05, dxMm);
                        const gy = Math.max(Math.abs(tZ - topZArr[pIdx - cols]), Math.abs(topZArr[pIdx + cols] - tZ)) / Math.max(0.05, dyMm);
                        const slopeDeg = Math.atan(Math.hypot(gx, gy)) * 180 / Math.PI;
                        if (slopeDeg > 74) risk = 1;
                    }
                } else if (r > 0 && r < rows - 1) {
                    const dzDown = Math.max(0, tZ - topZArr[pIdx + cols]) / Math.max(0.05, dyMm);
                    const overhangDeg = Math.atan(dzDown) * 180 / Math.PI;
                    if (overhangDeg > 55) risk = 2;
                    else if (overhangDeg > 45) risk = 1;
                    // Also flag horizontal cutout roofs in curved lamps!
                    if (r + 1 < rows && voidArr[pIdx + cols]) risk = 2;
                }
                if (risk === 2) { dispR = 239; dispG = 68; dispB = 68; }
                else if (risk === 1) { dispR = 250; dispG = 204; dispB = 21; }
                else { dispR = outR * 0.40 + 18; dispG = outG * 0.40 + 28; dispB = outB * 0.40 + 38; }
            } else if (isoSlot >= 0 && !voidArr[pIdx]) {
                // v6.0 Isolate Filament (👁️ X-Ray): highlight ONLY the isolated filament slot!
                let belongs = false;
                if (config.colorMode === 'stratified') {
                    belongs = (tZ >= isoStartZ - 0.005 && tZ < isoEndZ + 0.005) || (isoSlot === 0 && tZ <= baseZ + 0.01);
                } else if (config.colorMode === 'cmyw') {
                    const ch = computeCMYWChannels(cr, cg, cb);
                    belongs = (isoSlot === 0 && ch.c > 0.22) || (isoSlot === 1 && ch.m > 0.22) || (isoSlot === 2 && ch.y > 0.22) || (isoSlot === 3 && ch.lum > 0.45);
                } else {
                    belongs = (slotIdx === isoSlot);
                }
                if (!belongs) {
                    dispR = outR * 0.16 + 12; dispG = outG * 0.16 + 16; dispB = outB * 0.16 + 24;
                }
            }

            colors[t3] = toVertCol(dispR); colors[t3 + 1] = toVertCol(dispG); colors[t3 + 2] = toVertCol(dispB);
            colors[b3] = toVertCol(backR); colors[b3 + 1] = toVertCol(backG); colors[b3 + 2] = toVertCol(backB);
        }
    }

    if (isDeltaEHeatmap && deCount > 0) {
        lastDeltaEStats = {
            avgDeltaE: sumDE / deCount,
            maxDeltaE: maxDE,
            matchScorePct: Math.max(0, Math.min(100, Math.round(100 - (sumDE / deCount) * 2.15)))
        };
        const wR = worstWeightSum > 0 ? Math.round(worstR / worstWeightSum) : peakDER;
        const wG = worstWeightSum > 0 ? Math.round(worstG / worstWeightSum) : peakDEG;
        const wB = worstWeightSum > 0 ? Math.round(worstB / worstWeightSum) : peakDEB;
        lastWorstDeltaEZone = {
            maxDeltaE: Math.round(maxDE * 10) / 10,
            avgDeltaE: Math.round((sumDE / deCount) * 10) / 10,
            rgb: [wR, wG, wB],
            hex: rgbToHex(wR, wG, wB)
        };
    } else if (!isDeltaEHeatmap) {
        lastWorstDeltaEZone = null;
    }

    const cellCols = cols - 1;
    const cellRows = rows - 1;
    const activeCells = new Uint8Array(cellCols * cellRows);
    let activeCount = 0;

    for (let r = 0; r < cellRows; r++) {
        for (let c = 0; c < cellCols; c++) {
            if (isTriptych && (c === tripCol1 - 1 || c === tripCol2 - 1)) continue;
            const p00 = r * cols + c;
            const p10 = p00 + 1;
            const p01 = p00 + cols;
            const p11 = p01 + 1;
            const voidCnt = voidArr[p00] + voidArr[p10] + voidArr[p01] + voidArr[p11];
            if (voidCnt <= 1) {
                activeCells[r * cellCols + c] = 1;
                activeCount++;
            }
        }
    }

    // Flat plaques with uniform solid backplate need only 2 back triangles instead of ~56k-86k!
    const canUseFlatBackQuad = isFlatTopo && !needRearCavity && !isTriptych && !isOverhangWarning && (activeCount === cellCols * cellRows);
    const surfIdx = new Uint32Array(canUseFlatBackQuad ? (activeCount * 6 + 6) : (activeCount * 12));
    let sPtr = 0;
    const wallPos = [];
    const wallCol = [];

    const pushWallQuad = (vA, vB) => {
        const tA = vA * 3, tB = vB * 3;
        const bA = (N + vA) * 3, bB = (N + vB) * 3;
        wallPos.push(
            positions[tA], positions[tA + 1], positions[tA + 2],
            positions[bA], positions[bA + 1], positions[bA + 2],
            positions[tB], positions[tB + 1], positions[tB + 2],
            positions[tB], positions[tB + 1], positions[tB + 2],
            positions[bA], positions[bA + 1], positions[bA + 2],
            positions[bB], positions[bB + 1], positions[bB + 2]
        );
        wallCol.push(
            colors[tA], colors[tA + 1], colors[tA + 2],
            colors[bA], colors[bA + 1], colors[bA + 2],
            colors[tB], colors[tB + 1], colors[tB + 2],
            colors[tB], colors[tB + 1], colors[tB + 2],
            colors[bA], colors[bA + 1], colors[bA + 2],
            colors[bB], colors[bB + 1], colors[bB + 2]
        );
    };

    for (let r = 0; r < cellRows; r++) {
        for (let c = 0; c < cellCols; c++) {
            const ci = r * cellCols + c;
            if (!activeCells[ci]) continue;

            const tl = r * cols + c;
            const tr = (isClosedCyl && c === cellCols - 1) ? (r * cols) : (tl + 1);
            const bl = tl + cols;
            const br = (isClosedCyl && c === cellCols - 1) ? ((r + 1) * cols) : (bl + 1);

            surfIdx[sPtr++] = tl; surfIdx[sPtr++] = bl; surfIdx[sPtr++] = tr;
            surfIdx[sPtr++] = tr; surfIdx[sPtr++] = bl; surfIdx[sPtr++] = br;
            if (!canUseFlatBackQuad) {
                surfIdx[sPtr++] = N + tl; surfIdx[sPtr++] = N + tr; surfIdx[sPtr++] = N + bl;
                surfIdx[sPtr++] = N + tr; surfIdx[sPtr++] = N + br; surfIdx[sPtr++] = N + bl;
            }

            if (r === 0 || !activeCells[(r - 1) * cellCols + c]) pushWallQuad(tr, tl);
            if (r === cellRows - 1 || !activeCells[(r + 1) * cellCols + c]) pushWallQuad(bl, br);
            if (!isClosedCyl) {
                if (c === 0 || !activeCells[r * cellCols + (c - 1)]) pushWallQuad(tl, bl);
                if (c === cellCols - 1 || !activeCells[r * cellCols + (c + 1)]) pushWallQuad(br, tr);
            } else {
                const prevC = (c - 1 + cellCols) % cellCols;
                const nextC = (c + 1) % cellCols;
                if (!activeCells[r * cellCols + prevC]) pushWallQuad(tl, bl);
                if (!activeCells[r * cellCols + nextC]) pushWallQuad(br, tr);
            }
        }
    }

    if (canUseFlatBackQuad) {
        const bTL = N;
        const bTR = N + (cols - 1);
        const bBL = N + (rows - 1) * cols;
        const bBR = N + (rows * cols - 1);
        surfIdx[sPtr++] = bTL; surfIdx[sPtr++] = bTR; surfIdx[sPtr++] = bBL;
        surfIdx[sPtr++] = bTR; surfIdx[sPtr++] = bBR; surfIdx[sPtr++] = bBL;
    }

    const wallVertCount = Math.floor(wallPos.length / 3);
    const totalVerts = N * 2 + wallVertCount;
    const finalPos = new Float32Array(totalVerts * 3);
    const finalCol = new Float32Array(totalVerts * 3);
    const finalUv = new Float32Array(totalVerts * 2);
    finalPos.set(positions, 0);
    finalCol.set(colors, 0);
    finalUv.set(uvs, 0);
    if (wallVertCount > 0) {
        finalPos.set(wallPos, N * 2 * 3);
        finalCol.set(wallCol, N * 2 * 3);
    }

    const totalIdxLen = sPtr + wallVertCount;
    const finalIdx = new Uint32Array(totalIdxLen);
    finalIdx.set(surfIdx.subarray(0, sPtr), 0);
    for (let k = 0; k < wallVertCount; k++) finalIdx[sPtr + k] = N * 2 + k;

    const gridGeom = new THREE.BufferGeometry();
    gridGeom.setAttribute('position', new THREE.BufferAttribute(finalPos, 3));
    gridGeom.setAttribute('uv', new THREE.BufferAttribute(finalUv, 2));
    gridGeom.setAttribute('color', new THREE.BufferAttribute(finalCol, 3));
    gridGeom.setIndex(new THREE.BufferAttribute(finalIdx, 1));
    gridGeom.computeVertexNormals();
    gridGeom.userData = { gridCols: cols, gridRows: rows, activeCells, cellCols, cellRows, isClosedCyl, topZArr, botZArr, voidArr, chosenSlotArr, w, h, baseZ, maxReliefZ };

    const isDiagnostic = isOverhangWarning || isZebraExposure || isNozzleInspectMode || isDeltaEHeatmap || isLightbox;
    const activePlanes = getActiveClippingPlanes();
    const useMicroShader = !!(config.layerRidges && !isDiagnostic);
    const stepMm = Math.max(0.04, config.layerHeight || 0.08);
    const isCurvedUniform = (topo !== 'flat') ? 1.0 : 0.0;
    const nozMm = Math.max(0.2, Number(config.nozzleSize) || 0.40);

    // Reuse existing MeshStandardMaterial when shader mode hasn't changed (prevents WebGL shader recompile stutter!)
    let mat = (reliefMesh && reliefMesh.material && reliefMesh.material.userData && reliefMesh.material.userData.useMicroShader === useMicroShader)
        ? reliefMesh.material
        : null;

    if (!mat) {
        if (reliefMesh && reliefMesh.material) reliefMesh.material.dispose();
        mat = new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.46,
            metalness: 0.06,
            wireframe: isWireframe,
            side: THREE.FrontSide,
            clippingPlanes: activePlanes
        });
        mat.userData = { useMicroShader, shaderRef: null };
        mat.customProgramCacheKey = () => (useMicroShader ? 'sp_micro_extrusion_v5' : 'sp_std_v5');

        // Procedural Micro-Layer Bevel + ±45° FDM Extrusion Raster Shader (phase-aligned to firstLayerHeight!)
        if (useMicroShader) {
            mat.onBeforeCompile = (shader) => {
                shader.uniforms.uLayerStep = { value: stepMm };
                shader.uniforms.uFirstLayer = { value: firstH };
                shader.uniforms.uNozzle = { value: nozMm };
                shader.uniforms.uIsCurved = { value: isCurvedUniform };
                shader.uniforms.uIroning = { value: config.ironingSimulation ? 1.0 : 0.0 };
                mat.userData.shaderRef = shader;

                shader.vertexShader = 'varying vec3 vLocalReliefPos;\n' + shader.vertexShader;
                shader.vertexShader = shader.vertexShader.replace(
                    '#include <begin_vertex>',
                    '#include <begin_vertex>\nvLocalReliefPos = position;'
                );
                shader.fragmentShader = 'varying vec3 vLocalReliefPos;\nuniform float uLayerStep;\nuniform float uFirstLayer;\nuniform float uNozzle;\nuniform float uIsCurved;\nuniform float uIroning;\n' + shader.fragmentShader;
                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <dithering_fragment>',
                    `float layerAxis = mix(vLocalReliefPos.z - uFirstLayer, vLocalReliefPos.y, uIsCurved);
                     float phase = layerAxis / max(0.04, uLayerStep);
                     float fw = fwidth(phase);
                     float aaFade = 1.0 - smoothstep(0.18, 0.72, fw);
                     float ridgeWave = sin(phase * 6.2831853);
                     // Alternating ±45deg FDM extrusion line raster sheen on top plateaus (fades smoothly when Ironing is ON!)
                     float layerParity = mod(floor(max(0.0, phase)), 2.0);
                     float diagCoord = mix(vLocalReliefPos.x + vLocalReliefPos.y, vLocalReliefPos.x - vLocalReliefPos.y, layerParity) * 0.7071;
                     float rasterPhase = diagCoord / max(0.20, uNozzle * 1.05);
                     float rasterAA = 1.0 - smoothstep(0.22, 0.78, fwidth(rasterPhase));
                     float rasterShade = sin(rasterPhase * 6.2831853) * 0.022 * rasterAA * (1.0 - uIroning * 0.85) * (1.0 - uIsCurved);
                     float ridgeShade = 1.0 + ridgeWave * 0.042 * aaFade + rasterShade;
                     gl_FragColor.rgb *= ridgeShade;
                     #include <dithering_fragment>`
                );
            };
        }
    } else {
        mat.wireframe = isWireframe;
        mat.clippingPlanes = activePlanes;
        if (mat.userData.shaderRef) {
            mat.userData.shaderRef.uniforms.uLayerStep.value = stepMm;
            mat.userData.shaderRef.uniforms.uFirstLayer.value = firstH;
            mat.userData.shaderRef.uniforms.uNozzle.value = nozMm;
            mat.userData.shaderRef.uniforms.uIsCurved.value = isCurvedUniform;
            mat.userData.shaderRef.uniforms.uIroning.value = config.ironingSimulation ? 1.0 : 0.0;
        }
    }

    applyActivePBRFinishToMaterial(mat);
    if (isLightbox) {
        mat.roughness = 0.85;
        mat.metalness = 0.0;
        mat.envMapIntensity = 0.15;
    }

    if (reliefMesh) {
        if (reliefMesh.geometry) reliefMesh.geometry.dispose();
        reliefMesh.geometry = gridGeom;
        reliefMesh.material = mat;
    } else {
        reliefMesh = new THREE.Mesh(gridGeom, mat);
        scene.add(reliefMesh);
    }

    buildQR3DOverlayMesh();
    buildFrameMesh();
    buildPrintBedVisualMesh();
    syncCrossSectionCutaway();
    if (config.crossSectionActive) renderCrossSectionProfileCanvas();
    renderOpticalMixingStrip();
    updateHUD();
    if (typeof updateDeltaEDoctorBar === 'function') updateDeltaEDoctorBar();
    const sm = document.getElementById('slicer-modal');
    if (sm && sm.style.display === 'flex') updateSlicerTable();
    if (typeof updateCostCalculatorUI === 'function') {
        const cm = document.getElementById('cost-modal');
        if (cm && cm.style.display === 'flex') updateCostCalculatorUI();
    }
    if (isSplitCompareMode) renderSplitCompareSource();
    requestRender3D(4);
}

// ==========================================
// 📱 3D QR STAMP SAMPLER & OVERLAY MESH (FIXED PROPERTY + MASK CLIPPED)
// ==========================================

function sampleActiveQRStamp(u, v) {
    if (!activeQRStamp || !activeQRStamp.matrix) return null;
    const { u0, u1, v0, v1, matrix } = activeQRStamp;
    if (u < u0 || u > u1 || v < v0 || v > v1) return null;

    const size = matrix.length;
    const qz = activeQRStamp.quietModules ?? activeQRStamp.quietZone ?? 4;
    const totalMods = size + qz * 2;
    const lu = (u - u0) / Math.max(1e-5, u1 - u0);
    const lv = (v - v0) / Math.max(1e-5, v1 - v0);
    const mc = Math.floor(lu * totalMods) - qz;
    const mr = Math.floor(lv * totalMods) - qz;
    if (mc < 0 || mc >= size || mr < 0 || mr >= size) return false;
    return matrix[mr][mc] === 1;
}

function buildQR3DOverlayMesh() {
    if (qr3DMesh && scene) {
        scene.remove(qr3DMesh);
        if (qr3DMesh.geometry) qr3DMesh.geometry.dispose();
        if (qr3DMesh.material) {
            if (qr3DMesh.material.map) qr3DMesh.material.map.dispose();
            qr3DMesh.material.dispose();
        }
        qr3DMesh = null;
    }
    const clearBtn = document.getElementById('btn-clear-qr');
    if (clearBtn) clearBtn.style.display = activeQRStamp ? 'inline-flex' : 'none';

    if (!scene || !activeQRStamp || !activeQRStamp.matrix || typeof THREE === 'undefined') return;
    // Hide floating QR overlay during false-color diagnostic modes so inspectors stay clean
    if (isOverhangWarning || isZebraExposure || isNozzleInspectMode || isDeltaEHeatmap) return;

    const { u0, u1, v0, v1, matrix } = activeQRStamp;
    const size = matrix.length;
    const qz = activeQRStamp.quietModules ?? activeQRStamp.quietZone ?? 4;
    const totalMods = size + qz * 2;
    const texPx = Math.min(512, totalMods * 10);
    const cv = document.createElement('canvas');
    cv.width = texPx;
    cv.height = texPx;
    const ctx = cv.getContext('2d');
    const modPx = texPx / totalMods;

    const darkHex = (filaments[0] && filaments[0].color) ? filaments[0].color : '#111827';
    const lightHex = (filaments[filaments.length - 1] && filaments[filaments.length - 1].color) ? filaments[filaments.length - 1].color : '#ffffff';
    ctx.fillStyle = lightHex;
    ctx.fillRect(0, 0, texPx, texPx);
    ctx.fillStyle = darkHex;
    for (let mr = 0; mr < size; mr++) {
        for (let mc = 0; mc < size; mc++) {
            if (matrix[mr][mc] === 1) {
                ctx.fillRect((mc + qz) * modPx, (mr + qz) * modPx, Math.ceil(modPx), Math.ceil(modPx));
            }
        }
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearFilter;

    const w = config.width || 140, h = config.height || 140;
    const maxZ = getEffectiveMaxReliefZ();
    const topo = config.topography || 'flat';
    const isTriptych = !!config.triptychPreview && topo === 'flat';
    const tripGapMm = isTriptych ? Math.max(10, Math.min(40, Number(config.triptychGapMm) || 20)) : 0;
    const segs = 24;
    const plane = new THREE.PlaneGeometry(1, 1, segs, segs);
    const pos = plane.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i) + 0.5;
        const ly = 0.5 - pos.getY(i);
        const u = u0 + lx * (u1 - u0);
        const v = v0 + ly * (v1 - v0);
        let xMm = (u * 2 - 1) * (w * 0.5);
        if (isTriptych) {
            if (u < 1 / 3) xMm -= tripGapMm;
            else if (u >= 2 / 3) xMm += tripGapMm;
        }
        const yMm = (1 - v * 2) * (h * 0.5);
        const pt = applyTopographyVertex(xMm, yMm, maxZ + 0.08, w, h, topo, false);
        pos.setXYZ(i, pt[0], pt[1], pt[2]);
    }
    plane.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.55,
        metalness: 0.04,
        wireframe: isWireframe,
        clippingPlanes: getActiveClippingPlanes()
    });
    qr3DMesh = new THREE.Mesh(plane, mat);
    scene.add(qr3DMesh);
}

// ==========================================
// 🖼️ PARAMETRIC CAD REAR CAVITIES, TRUE UNDERCUT KEYHOLE, SIGNED-DISTANCE MAGNETS & 75° EASEL
// ==========================================

function getSafeKeyholeY(w, h, shape) {
    const topPt = sampleOutlineBoundaryPointAtAngle(w, h, shape || 'rect', Math.PI * 0.5);
    let maxTopY = topPt[1];
    // For star, pull keyhole down into the solid central pentagon core so the 4.6mm cap never breaks out!
    if (shape === 'star') maxTopY = Math.min(maxTopY, h * 0.24);
    else if (shape === 'heart') maxTopY = Math.min(maxTopY, h * 0.22);
    const minFromCenter = config.nfcPocket ? 24.0 : 12.0;
    const targetY = Math.min(maxTopY - 12.0, h * 0.28);
    if (targetY < minFromCenter && config.nfcPocket) {
        return Math.min(maxTopY - 9.0, 22.5);
    }
    return Math.max(0, targetY);
}

// Computes magnet pocket centers GUARANTEED strictly inside ANY of the 8 outline shapes!
function getSafeMagnetCenters(w, h, shape, magR) {
    const margin = magR + 5.0;
    if (!shape || shape === 'rect') {
        const cx = Math.min(w * 0.36, w * 0.5 - margin);
        const cy = Math.min(h * 0.36, h * 0.5 - margin);
        if (cx < magR + 2 || cy < magR + 2) return [];
        return [[-cx, cy], [cx, cy], [-cx, -cy], [cx, -cy]];
    }
    if (shape === 'star') {
        // 3 balanced magnets strictly inside the solid central star pentagon core (ZERO air breakout!)
        const coreR = Math.min(w, h) * 0.16;
        if (coreR < magR + 1.5) return [];
        const angles = [Math.PI * 0.5, Math.PI * 0.5 + (2 * Math.PI) / 3, Math.PI * 0.5 + (4 * Math.PI) / 3];
        return angles.map(a => [Math.cos(a) * coreR, Math.sin(a) * coreR]);
    }
    if (shape === 'heart') {
        // 3 balanced magnets: left lobe, right lobe, lower body (verified inside heart contour!)
        const pts = [];
        [Math.PI * 0.28, Math.PI * 0.72, -Math.PI * 0.5].forEach(a => {
            const bPt = sampleOutlineBoundaryPointAtAngle(w, h, shape, a);
            const r = Math.hypot(bPt[0], bPt[1]);
            const safeR = Math.max(0, r - margin - 2.0);
            if (safeR > 4.0) pts.push([(bPt[0] / r) * safeR, (bPt[1] / r) * safeR]);
        });
        return pts;
    }
    // circle, oval, hexagon, shield, arch: binary-search exact boundary along 4 diagonal rays & inset cleanly!
    const rays = [Math.PI * 0.22, Math.PI * 0.78, -Math.PI * 0.78, -Math.PI * 0.22];
    const pts = [];
    for (let i = 0; i < rays.length; i++) {
        const bPt = sampleOutlineBoundaryPointAtAngle(w, h, shape, rays[i]);
        const r = Math.hypot(bPt[0], bPt[1]);
        const safeR = r - margin;
        if (safeR > (config.nfcPocket ? 14.5 + magR : magR + 3.0)) {
            pts.push([(bPt[0] / r) * safeR, (bPt[1] / r) * safeR]);
        }
    }
    return pts;
}

function computeRearCavityDepthMm(x, y, topZ, w, h, baseZ, pIdx = -1) {
    // Never carve flat-plaque rear pockets into cylindrical/curved lamp shades!
    if (config.topography && config.topography !== 'flat') return 0.0;

    let recess = 0.0;
    const shape = config.outlineShape || 'rect';

    // 1. WORLD-FIRST Dual-Image Day/Night LED Reveal rear transmission carving
    if (config.dualRevealEnabled && nightRevealLumBuffer && pIdx >= 0 && pIdx < nightRevealLumBuffer.length) {
        const nightLum = nightRevealLumBuffer[pIdx];
        if (nightLum > 0.02) {
            const carve = OpticalCore.computeDualRevealRearCarve(topZ, nightLum, 0.56, Math.max(0.40, baseZ - 0.56));
            recess = Math.max(recess, carve);
        }
    }

    // 2. Standardized Ø26mm NFC tag pocket (full flat 0.64mm depth with >= 0.44mm solid ceiling!)
    if (config.nfcPocket && (x * x + y * y) <= 169.0) {
        recess = Math.max(recess, Math.min(0.64, Math.max(0.48, baseZ - 0.44)));
    }

    // 3. Mechanical rear mount cavities
    const mount = config.mounting || 'flat';
    if (mount === 'keyhole' && h >= 48) {
        // TRUE 2-STAGE T-SLOT KEYHOLE CHAMBER (Z = 0..2.56mm)
        // Paired with solid 1.0mm retaining flange plates in buildFrameAndMountingTriangles()
        // so a real Ø7-9mm screw head slides UP behind the lips and locks solidly on the wall!
        const ky = getSafeKeyholeY(w, h, shape);
        const dyHead = y - (ky - 5.4);
        const dyCap = y - (ky + 6.2);
        const inHead = (x * x + dyHead * dyHead) <= 22.09; // R = 4.7mm (9.4mm screw head chamber)
        const inChamber = Math.abs(x) <= 4.7 && y >= (ky - 5.4) && y <= (ky + 6.2);
        const inCap = (x * x + dyCap * dyCap) <= 22.09;
        if (inHead || inChamber || inCap) {
            recess = Math.max(recess, Math.min(2.56, Math.max(1.20, baseZ - 0.56)));
        }
    } else if ((mount === 'magnets_6' || mount === 'magnets_8' || mount === 'magnets_10') && w >= 42 && h >= 42) {
        const magR = mount === 'magnets_8' ? 4.20 : (mount === 'magnets_10' ? 5.20 : 3.20);
        const targetD = mount === 'magnets_8' ? 3.12 : 2.12;
        const centers = getSafeMagnetCenters(w, h, shape, magR);
        for (let ci = 0; ci < centers.length; ci++) {
            const dx = x - centers[ci][0];
            const dy = y - centers[ci][1];
            if (dx * dx + dy * dy <= magR * magR) {
                recess = Math.max(recess, Math.min(targetD, Math.max(0.48, baseZ - 0.44)));
                break;
            }
        }
    }

    // 4. Backside Mirrored Signature (automatically avoids magnet pockets, NFC pocket & non-rect edges!)
    if (config.backsideSignatureEnabled && (config.backsideSignatureText || config.backsideEditionText)) {
        if (!backsideSigMaskCache) rebuildBacksideSignatureMask();
        if (backsideSigMaskCache && backsideSigMaskCache.data) {
            const uBack = (x / Math.max(1, w)) + 0.5;
            const vBack = 0.5 - (y / Math.max(1, h));
            // Narrower centered band [0.22..0.78] x [0.72..0.90] stays clear of corner magnets & center NFC!
            const inSigBand = (uBack >= 0.22 && uBack <= 0.78 && vBack >= 0.72 && vBack <= 0.90);
            const clearsNfc = !config.nfcPocket || (x * x + y * y) > (15.5 * 15.5);
            if (inSigBand && clearsNfc && recess < 0.05) {
                const su = (uBack - 0.22) / 0.56;
                const sv = (vBack - 0.72) / 0.18;
                const px = Math.min(backsideSigMaskCache.w - 1, Math.max(0, Math.floor(su * backsideSigMaskCache.w)));
                const py = Math.min(backsideSigMaskCache.h - 1, Math.max(0, Math.floor(sv * backsideSigMaskCache.h)));
                if (backsideSigMaskCache.data[py * backsideSigMaskCache.w + px] > 0) {
                    const firstH = Math.max(0.08, config.firstLayerHeight || 0.20);
                    const layerH = Math.max(0.04, config.layerHeight || 0.08);
                    const sigDepth = Math.max(firstH + layerH, Math.min(0.48, Number(config.backsideSignatureDepth) || 0.28));
                    recess = Math.max(recess, Math.min(sigDepth, Math.max(firstH + layerH, baseZ - 0.40)));
                }
            }
        }
    }

    const safeMax = Math.max(0.0, topZ - 0.44);
    return Math.max(0.0, Math.min(recess, safeMax));
}

// Guaranteed outward-CCW 4-corner prism helper (auto-fixes winding if input polygon is CW!)
function buildQuadPrismTris(p0, p1, p2, p3, zMin, zMax) {
    if (zMax <= zMin) return [];
    const cross = (p1[0] - p0[0]) * (p2[1] - p1[1]) - (p1[1] - p0[1]) * (p2[0] - p1[0]);
    const pts = cross >= 0 ? [p0, p1, p2, p3] : [p0, p3, p2, p1];
    const v = [
        [pts[0][0], pts[0][1], zMin], [pts[1][0], pts[1][1], zMin], [pts[2][0], pts[2][1], zMin], [pts[3][0], pts[3][1], zMin],
        [pts[0][0], pts[0][1], zMax], [pts[1][0], pts[1][1], zMax], [pts[2][0], pts[2][1], zMax], [pts[3][0], pts[3][1], zMax]
    ];
    const fIdx = [0,2,1, 0,3,2, 4,5,6, 4,6,7, 0,1,5, 0,5,4, 1,2,6, 1,6,5, 2,3,7, 2,7,6, 3,0,4, 3,4,7];
    const tris = [];
    for (let fi = 0; fi < fIdx.length; fi += 3) tris.push([v[fIdx[fi]], v[fIdx[fi + 1]], v[fIdx[fi + 2]]]);
    return tris;
}

function createBoxTris(xMin, xMax, yMin, yMax, zMin, zMax) {
    const v = [
        [xMin, yMin, zMin], [xMax, yMin, zMin], [xMax, yMax, zMin], [xMin, yMax, zMin],
        [xMin, yMin, zMax], [xMax, yMin, zMax], [xMax, yMax, zMax], [xMin, yMax, zMax]
    ];
    const fIndices = [
        0,2,1, 0,3,2,
        4,5,6, 4,6,7,
        0,1,5, 0,5,4,
        2,3,7, 2,7,6,
        0,4,7, 0,7,3,
        1,2,6, 1,6,5
    ];
    const tris = [];
    for (let fi = 0; fi < fIndices.length; fi += 3) {
        tris.push([v[fIndices[fi]], v[fIndices[fi + 1]], v[fIndices[fi + 2]]]);
    }
    return tris;
}

function buildClosedAnnularPrismTris(innerPts, outerPts, zBot, zTop, chamferW = 0, chamferZ = 0) {
    const M = Math.min(innerPts.length, outerPts.length);
    if (M < 3 || zTop <= zBot) return [];
    const rings = [[innerPts, zBot], [outerPts, zBot]];
    const useChamfer = chamferW > 0.05 && chamferZ > 0.05 && (zTop - zBot) > (chamferZ + 0.2);
    if (useChamfer) {
        const insetPts = new Array(M);
        for (let i = 0; i < M; i++) {
            const ix = innerPts[i][0], iy = innerPts[i][1];
            const ox = outerPts[i][0], oy = outerPts[i][1];
            const span = Math.hypot(ox - ix, oy - iy);
            const t = Math.min(0.45, chamferW / Math.max(0.5, span));
            insetPts[i] = [ox + (ix - ox) * t, oy + (iy - oy) * t];
        }
        rings.push([outerPts, zTop - chamferZ]);
        rings.push([insetPts, zTop]);
    } else {
        rings.push([outerPts, zTop]);
    }
    rings.push([innerPts, zTop]);

    const tris = [];
    const R = rings.length;
    for (let k = 0; k < R; k++) {
        const kNext = (k + 1) % R;
        const ptsA = rings[k][0], zA = rings[k][1];
        const ptsB = rings[kNext][0], zB = rings[kNext][1];
        for (let i = 0; i < M; i++) {
            const iNext = (i + 1) % M;
            const a0 = [ptsA[i][0], ptsA[i][1], zA];
            const a1 = [ptsA[iNext][0], ptsA[iNext][1], zA];
            const b0 = [ptsB[i][0], ptsB[i][1], zB];
            const b1 = [ptsB[iNext][0], ptsB[iNext][1], zB];
            tris.push([a0, a1, b0]);
            tris.push([a1, b1, b0]);
        }
    }
    return tris;
}

function sampleOutlineBoundaryPointAtAngle(w, h, shape, thetaRad) {
    if (!shape || shape === 'rect') {
        const c = Math.cos(thetaRad), s = Math.sin(thetaRad);
        const tX = Math.abs(c) > 1e-6 ? (1.0 / Math.abs(c)) : 1e6;
        const tY = Math.abs(s) > 1e-6 ? (1.0 / Math.abs(s)) : 1e6;
        const t = Math.min(tX, tY);
        return [c * t * w * 0.5, s * t * h * 0.5];
    }
    const ux = Math.cos(thetaRad);
    const uy = Math.sin(thetaRad);
    let lo = 0.04, hi = 1.65;
    for (let it = 0; it < 16; it++) {
        const mid = (lo + hi) * 0.5;
        if (isOutsideOutlineShape(ux * mid, uy * mid, shape, w / Math.max(1, h))) hi = mid;
        else lo = mid;
    }
    return [ux * lo * w * 0.5, uy * lo * h * 0.5];
}

// 120-segment contour (divisible by 2,3,4,5,6,8,10,12 -> hits EVERY Star & Hexagon vertex cleanly!)
// Uses miter-clamped outward edge normals for uniform wall thickness on ALL 8 shapes!
function sampleOutlineBoundaryContour(w, h, shape, borderW, overlapIn = 0.60, numSegs = 120) {
    const M = Math.max(30, numSegs);
    const phaseOff = (shape === 'star') ? (Math.PI * 0.5) : 0;
    const pts = new Array(M);
    for (let i = 0; i < M; i++) {
        const theta = phaseOff + (i / M) * Math.PI * 2;
        pts[i] = sampleOutlineBoundaryPointAtAngle(w, h, shape, theta);
    }
    const innerPts = new Array(M);
    const outerPts = new Array(M);

    for (let i = 0; i < M; i++) {
        const pPrev = pts[(i - 1 + M) % M];
        const pCur = pts[i];
        const pNext = pts[(i + 1) % M];

        const e1x = pCur[0] - pPrev[0], e1y = pCur[1] - pPrev[1];
        const l1 = Math.hypot(e1x, e1y) || 1;
        const n1x = e1y / l1, n1y = -e1x / l1;

        const e2x = pNext[0] - pCur[0], e2y = pNext[1] - pCur[1];
        const l2 = Math.hypot(e2x, e2y) || 1;
        const n2x = e2y / l2, n2y = -e2x / l2;

        // Miter bisector normal with safe miter limit (1.65x) -> uniform thickness without self-intersection!
        let mx = n1x + n2x, my = n1y + n2y;
        const mLen = Math.hypot(mx, my);
        let nx, ny, miterScale = 1.0;
        if (mLen > 1e-4) {
            nx = mx / mLen;
            ny = my / mLen;
            const dot = nx * n1x + ny * n1y;
            miterScale = dot > 0.35 ? Math.min(1.65, 1.0 / dot) : 1.0;
        } else {
            const pLen = Math.hypot(pCur[0], pCur[1]) || 1;
            nx = pCur[0] / pLen;
            ny = pCur[1] / pLen;
        }

        const pLen = Math.hypot(pCur[0], pCur[1]) || 1;
        const rx = pCur[0] / pLen, ry = pCur[1] / pLen;
        const safeIn = Math.min(overlapIn, pLen * 0.22);
        innerPts[i] = [pCur[0] - rx * safeIn, pCur[1] - ry * safeIn];
        outerPts[i] = [pCur[0] + nx * borderW * miterScale, pCur[1] + ny * borderW * miterScale];
    }
    return { innerPts, outerPts };
}

// TRUE 2-PIECE INTERLOCKING 75° GALLERY DESK EASEL STAND (Prints 100% flat at Z=0, ZERO supports!)
// Dynamically sizes U-cradle slot to exact plaque + frame thickness + 0.45mm FDM clearance!
function buildReal75DegEaselStandTris(originX, originY, plaqueThicknessMm) {
    const t = 3.6; // print thickness flat on build plate (Z=0..3.6mm)
    const slotW = Math.max(3.0, Math.min(12.0, plaqueThicknessMm + 0.45));
    const footLen = 58.0;
    const footH = 9.0;
    const lipW = 7.0;
    const lipH = 14.0;
    const spineStart = lipW + slotW;
    const spineW = 8.0;
    const spineTopH = 68.0;
    const tiltDx = 15.5; // ~14.5 deg gallery lean-back (75.5 deg stand angle!)

    const buildOneLeg = (ox, oy) => {
        const legTris = [];
        // 1. Wide flat desk foot rail
        legTris.push(...createBoxTris(ox, ox + footLen, oy, oy + footH, 0, t));
        // 2. Front holding catch lip (forms front wall of plaque U-slot)
        legTris.push(...createBoxTris(ox, ox + lipW, oy + footH - 0.5, oy + footH + lipH, 0, t));
        // 3. Angled 75° rear support spine (forms back wall of plaque U-slot & tall backing brace)
        legTris.push(...buildQuadPrismTris(
            [ox + spineStart, oy + footH - 0.5],
            [ox + spineStart + spineW, oy + footH - 0.5],
            [ox + spineStart + spineW + tiltDx, oy + footH + spineTopH],
            [ox + spineStart + tiltDx, oy + footH + spineTopH],
            0, t
        ));
        // 4. Diagonal rear A-frame bracing strut tying top of spine solidly into rear foot heel
        legTris.push(...buildQuadPrismTris(
            [ox + footLen - 9.0, oy + footH - 0.5],
            [ox + footLen, oy + footH - 0.5],
            [ox + spineStart + spineW + tiltDx, oy + footH + spineTopH - 10.0],
            [ox + spineStart + spineW + tiltDx - 7.5, oy + footH + spineTopH - 10.0],
            0, t
        ));
        return legTris;
    };

    // Emit Left + Right easel legs neatly arranged side-by-side beside the plaque!
    const leg1 = buildOneLeg(originX, originY - 42);
    const leg2 = buildOneLeg(originX, originY + 42 - (footH + spineTopH) * 0.5 + 36);
    // Clean vertical packing: Leg 1 in [originY - 78 .. originY - 1], Leg 2 in [originY + 3 .. originY + 80]
    const packed1 = buildOneLeg(originX, originY - 78);
    const packed2 = buildOneLeg(originX, originY + 3);
    void leg1; void leg2;
    return [...packed1, ...packed2];
}

// v6.0 Watertight 10mm Bottom COB LED Channel Lip for Curved Lamps (Arc / Half-Cyl / 360° Cylinder)
// Uses right-handed applyTopographyVertex (det = +1) -> guaranteed outward CCW normals in BOTH 3D preview & Z-up export!
function buildCurvedLedChannelTris(w, h, baseZ, topo, zUpExport = false) {
    const angleSpan = topo === 'cylinder' ? (Math.PI * 2) : (topo === 'half_cyl' ? Math.PI : Math.PI * 0.44);
    const R = Math.max(12, w / angleSpan);
    const isClosed = (topo === 'cylinder');
    const segs = isClosed ? 72 : 48;
    const zOuter = Math.max(0.8, Math.min(2.0, baseZ));
    const zInner = -Math.min(12.2, R * 0.42);
    const zLipOuter = Math.min(-2.0, zInner + 2.4);
    const yBot = -h * 0.5;
    const yFloorTop = yBot + 2.4;
    const yLipTop = yBot + 10.6;
    const tris = [];

    const emitArcSweep = (y0, y1, z0, z1) => {
        if (y1 <= y0 + 0.05 || z1 <= z0 + 0.05) return;
        for (let i = 0; i < segs; i++) {
            const x0 = -w * 0.5 + (i / segs) * w;
            const x1 = -w * 0.5 + ((i + 1) / segs) * w;
            const p000 = applyTopographyVertex(x0, y0, z0, w, h, topo, zUpExport);
            const p100 = applyTopographyVertex(x1, y0, z0, w, h, topo, zUpExport);
            const p110 = applyTopographyVertex(x1, y1, z0, w, h, topo, zUpExport);
            const p010 = applyTopographyVertex(x0, y1, z0, w, h, topo, zUpExport);
            const p001 = applyTopographyVertex(x0, y0, z1, w, h, topo, zUpExport);
            const p101 = applyTopographyVertex(x1, y0, z1, w, h, topo, zUpExport);
            const p111 = applyTopographyVertex(x1, y1, z1, w, h, topo, zUpExport);
            const p011 = applyTopographyVertex(x0, y1, z1, w, h, topo, zUpExport);
            // +z outer, -z inner, +y top, -y bottom
            tris.push([p001, p101, p111], [p001, p111, p011]);
            tris.push([p010, p110, p100], [p010, p100, p000]);
            tris.push([p011, p111, p110], [p011, p110, p010]);
            tris.push([p000, p100, p101], [p000, p101, p001]);
            if (!isClosed && i === 0) tris.push([p000, p001, p011], [p000, p011, p010]);
            if (!isClosed && i === segs - 1) tris.push([p101, p100, p110], [p101, p110, p111]);
        }
    };

    // 1. Horizontal base flange bridging inward from lamp wall to COB retaining lip
    emitArcSweep(yBot, yFloorTop, zInner, zOuter);
    // 2. Vertical inner COB retaining lip (forms clean ~10mm recessed LED strip channel!)
    emitArcSweep(yFloorTop - 0.15, yLipTop, zInner, zLipOuter);
    return tris;
}

function buildFrameAndMountingTriangles(w, h, baseZ, maxZ, options = {}) {
    const topo = options.tileCrop ? 'flat' : (config.topography || 'flat');
    if (topo !== 'flat') {
        if (config.curvedLedChannel && options.includeFrame !== false) {
            const ledTris = buildCurvedLedChannelTris(w, h, baseZ, topo, options.previewMode === false);
            const estVol = w * (12 * 2.4 + 2.4 * 8.2);
            return {
                frameTriangles: ledTris,
                mountingTriangles: [],
                standTriangles: [],
                attachedCombined: ledTris,
                combined: ledTris,
                frameVolMm3: estVol,
                mountVolMm3: 0
            };
        }
        return { frameTriangles: [], mountingTriangles: [], standTriangles: [], attachedCombined: [], combined: [], frameVolMm3: 0, mountVolMm3: 0 };
    }

    let frameTriangles = [];
    let frameVolMm3 = 0;
    const style = config.frameStyle || 'none';
    // Triptych panels are always rectangular frames so non-rect shapes never spawn 3 floating mini-hearts!
    const shape = (options.tileCrop && options.tileCrop.isTriptych) ? 'rect' : (config.outlineShape || 'rect');
    let borderW = 0;
    let totalPlaqueThickness = maxZ;

    if (options.includeFrame && style !== 'none') {
        borderW = style === 'thin' ? 2.5 : (style === 'deep' ? 8.0 : 5.0);
        const borderH = style === 'deep' ? maxZ + 3.0 : maxZ + 1.0;
        totalPlaqueThickness = borderH;
        const chamferW = style === 'bevel' ? 1.8 : 0;
        const chamferZ = style === 'bevel' ? 1.4 : 0;

        if (shape === 'rect') {
            const hw = w * 0.5, hh = h * 0.5;
            const ov = 0.60;
            const innerPts = [[-hw + ov, -hh + ov], [hw - ov, -hh + ov], [hw - ov, hh - ov], [-hw + ov, hh - ov]];
            const outerPts = [[-hw - borderW, -hh - borderW], [hw + borderW, -hh - borderW], [hw + borderW, hh + borderW], [-hw - borderW, hh + borderW]];
            frameTriangles = buildClosedAnnularPrismTris(innerPts, outerPts, 0, borderH, chamferW, chamferZ);
            frameVolMm3 = ((w + borderW * 2) * (h + borderW * 2) - Math.max(1, (w - ov * 2) * (h - ov * 2))) * borderH;
        } else {
            const { innerPts, outerPts } = sampleOutlineBoundaryContour(w, h, shape, borderW, 0.75, 120);
            frameTriangles = buildClosedAnnularPrismTris(innerPts, outerPts, 0, borderH, chamferW, chamferZ);
            let perim = 0;
            for (let i = 0; i < innerPts.length; i++) {
                const j = (i + 1) % innerPts.length;
                perim += Math.hypot(innerPts[j][0] - innerPts[i][0], innerPts[j][1] - innerPts[i][1]);
            }
            frameVolMm3 = perim * (borderW + 0.75) * borderH;
        }
    }

    let mountingTriangles = [];
    let standTriangles = [];
    let mountVolMm3 = 0;
    const isStandardMuralTile = !!(options.tileCrop && !options.tileCrop.isTriptych);
    const mount = (!isStandardMuralTile && options.includeMounting !== false) ? (config.mounting || 'flat') : 'flat';

    if (mount === 'keyhole' && h >= 48) {
        // TRUE UNDERCUT RETAINING LIPS (Z = 0.00..1.00mm) bridging across the 9.4mm screw-head chamber
        // Leaves exact 4.6mm screw shank channel [-2.3 .. +2.3] so screw head slides UP & LOCKS!
        const ky = getSafeKeyholeY(w, h, shape);
        const lipLeft = createBoxTris(-5.2, -2.3, ky - 1.2, ky + 9.2, 0, 1.00);
        const lipRight = createBoxTris(2.3, 5.2, ky - 1.2, ky + 9.2, 0, 1.00);
        mountingTriangles = [...lipLeft, ...lipRight];
        mountVolMm3 = 2 * (2.9 * 10.4 * 1.00);
    } else if (mount === 'hole') {
        let topX = 0, topY = h * 0.5;
        if (shape === 'heart') {
            let bestY = -Infinity;
            for (let s = 0; s < 64; s++) {
                const a = Math.PI * 0.15 + (s / 63) * Math.PI * 0.70;
                const pt = sampleOutlineBoundaryPointAtAngle(w, h, shape, a);
                if (pt[1] > bestY) bestY = pt[1];
            }
            topX = 0;
            topY = bestY - 1.5;
        } else {
            const topPt = sampleOutlineBoundaryPointAtAngle(w, h, shape, Math.PI * 0.5);
            topX = topPt[0];
            topY = topPt[1];
        }
        const eyeletY = topY + borderW + 3.4;
        const outerR = 5.2;
        const innerR = 2.3;
        const loopH = Math.max(2.0, Math.min(maxZ, baseZ + 1.0));
        const segs = 32;
        const inPts = [], outPts = [];
        for (let i = 0; i < segs; i++) {
            const a = (i / segs) * Math.PI * 2;
            inPts.push([topX + Math.cos(a) * innerR, eyeletY + Math.sin(a) * innerR]);
            outPts.push([topX + Math.cos(a) * outerR, eyeletY + Math.sin(a) * outerR]);
        }
        mountingTriangles = buildClosedAnnularPrismTris(inPts, outPts, 0, loopH);
        // Add reinforced gusset neck on heart AND star (prevents thin star tip snap-off!)
        if (shape === 'heart') {
            const cleftPt = sampleOutlineBoundaryPointAtAngle(w, h, shape, Math.PI * 0.5);
            const neckTris = createBoxTris(-3.6, 3.6, cleftPt[1] - 2.0, eyeletY - innerR, 0, loopH);
            mountingTriangles = [...mountingTriangles, ...neckTris];
            mountVolMm3 += 7.2 * Math.max(2, (eyeletY - innerR) - (cleftPt[1] - 2.0)) * loopH;
        } else if (shape === 'star' && borderW === 0) {
            const gussetTris = createBoxTris(-3.6, 3.6, topY - 4.2, eyeletY - innerR, 0, loopH);
            mountingTriangles = [...mountingTriangles, ...gussetTris];
            mountVolMm3 += 7.2 * Math.max(2, (eyeletY - innerR) - (topY - 4.2)) * loopH;
        }
        mountVolMm3 += Math.PI * (outerR * outerR - innerR * innerR) * loopH;
    } else if (mount === 'stand') {
        const standX = w * 0.5 + borderW + 12;
        standTriangles = buildReal75DegEaselStandTris(standX, 0, totalPlaqueThickness);
        mountVolMm3 = 2 * 1680 * 3.6; // ~12.1 cm³ for both real 75° easel legs
    }

    const attachedTris = mountingTriangles.length ? [...frameTriangles, ...mountingTriangles] : frameTriangles;
    const allCombined = standTriangles.length ? [...attachedTris, ...standTriangles] : attachedTris;

    return {
        frameTriangles,
        mountingTriangles,
        standTriangles,
        attachedCombined: attachedTris,
        combined: allCombined,
        frameVolMm3,
        mountVolMm3
    };
}

function buildFrameMesh() {
    if (!scene || typeof THREE === 'undefined') return;
    if (frameMesh) {
        scene.remove(frameMesh);
        frameMesh.geometry.dispose();
        frameMesh.material.dispose();
        frameMesh = null;
    }

    const isCurved = !!(config.topography && config.topography !== 'flat');
    if (isCurved && !config.curvedLedChannel) return;
    if (!isCurved && config.frameStyle === 'none' && (!config.mounting || config.mounting === 'flat')) return;

    const w = config.width || 140;
    const h = config.height || 140;
    const baseZ = getEffectiveRearBaseZ();
    const maxZ = getEffectiveMaxReliefZ();
    let tris = [];
    let attachedOnlyTris = [];
    if (config.triptychPreview && !isCurved) {
        const gap = Math.max(10, Math.min(40, Number(config.triptychGapMm) || 20));
        const pw = w / 3;
        const offsets = [-(pw + gap), 0, (pw + gap)];
        offsets.forEach((ox) => {
            const pCad = buildFrameAndMountingTriangles(pw, h, baseZ, maxZ, {
                includeFrame: true,
                includeMounting: false,
                tileCrop: { isTriptych: true },
                previewMode: true
            });
            if (pCad && pCad.attachedCombined && pCad.attachedCombined.length) {
                pCad.attachedCombined.forEach(t => {
                    const shifted = [
                        [t[0][0] + ox, t[0][1], t[0][2]],
                        [t[1][0] + ox, t[1][1], t[1][2]],
                        [t[2][0] + ox, t[2][1], t[2][2]]
                    ];
                    tris.push(shifted);
                    attachedOnlyTris.push(shifted);
                });
            }
        });
    } else {
        const cad = buildFrameAndMountingTriangles(w, h, baseZ, maxZ, { includeFrame: true, includeMounting: true, previewMode: true });
        tris = cad.combined;
        attachedOnlyTris = cad.attachedCombined;
    }
    if (!tris || tris.length === 0) return;

    const combinedPos = new Float32Array(tris.length * 9);
    let offset = 0;
    for (let i = 0; i < tris.length; i++) {
        const t = tris[i];
        combinedPos[offset] = t[0][0]; combinedPos[offset + 1] = t[0][1]; combinedPos[offset + 2] = t[0][2];
        combinedPos[offset + 3] = t[1][0]; combinedPos[offset + 4] = t[1][1]; combinedPos[offset + 5] = t[1][2];
        combinedPos[offset + 6] = t[2][0]; combinedPos[offset + 7] = t[2][1]; combinedPos[offset + 8] = t[2][2];
        offset += 9;
    }

    const frameGeom = new THREE.BufferGeometry();
    frameGeom.setAttribute('position', new THREE.BufferAttribute(combinedPos, 3));
    frameGeom.computeVertexNormals();
    // Store attached-only triangles on userData so AR Wall Preview NEVER floats the desk stand on the wall!
    frameGeom.userData = { attachedOnlyTris };

    const baseHex = (filaments[0] && filaments[0].color) ? filaments[0].color : '#111827';
    const frameMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(baseHex),
        roughness: 0.48,
        metalness: 0.08,
        wireframe: isWireframe,
        clippingPlanes: getActiveClippingPlanes()
    });

    frameMesh = new THREE.Mesh(frameGeom, frameMat);
    scene.add(frameMesh);
}

// ==========================================
// 🎛️ DIMENSIONS, METRICS (AMS PURGE + MULTI-CURRENCY), HUD & SLICER SIM
// ==========================================

const PLA_DENSITY_G_CM3 = 1.24;
const FILAMENT_175_AREA_MM2 = Math.PI * 0.875 * 0.875;
const CURRENCY_META = {
    USD: { symbol: '$', rate: 1.00 },
    EUR: { symbol: '€', rate: 0.92 },
    GBP: { symbol: '£', rate: 0.79 },
    CAD: { symbol: 'CA$', rate: 1.36 }
};

function getCurrencySymbol() {
    return (CURRENCY_META[config.currency || 'USD'] || CURRENCY_META.USD).symbol;
}

function computeVolumetricFilamentBreakdown() {
    const w = Math.max(20, config.width || 140);
    const h = Math.max(20, config.height || 140);
    const baseZ = getEffectiveRearBaseZ();
    const maxZ = getEffectiveMaxReliefZ();
    const reliefSpan = Math.max(0.08, maxZ - baseZ);

    const slotVols = new Float64Array(filaments.length);
    const parsedOrig = filaments.map(f => ({ rgb: hexToRgb(f.color) }));
    const baseRgbCache = parsedOrig[0] ? parsedOrig[0].rgb : [17, 24, 39];

    const slotBounds = filaments.map((_, i) => getSlotStartZAndLayer(i));

    if (heightDataBuffer && processedCanvas.width > 0 && processedCanvas.height > 0) {
        const cols = processedCanvas.width;
        const rows = processedCanvas.height;
        const step = Math.max(1, Math.floor(Math.max(cols, rows) / 72));
        const cellArea = (w / cols) * (h / rows) * step * step;
        const bgRgb = config.removeCanvasBg ? computeBorderBackgroundRGB(colorDataBuffer, cols, rows) : null;

        for (let r = 0; r < rows; r += step) {
            for (let c = 0; c < cols; c += step) {
                const pIdx = r * cols + c;
                if (isPixelCutoutVoid(c, r, cols, rows, bgRgb, baseRgbCache)) continue;

                const lum = heightDataBuffer[pIdx];
                const zTop = Math.max(baseZ, Math.min(maxZ, baseZ + lum * reliefSpan + (customZDeltaBuffer ? customZDeltaBuffer[pIdx] : 0)));

                if (config.colorMode === 'stratified') {
                    for (let i = 0; i < filaments.length; i++) {
                        const sZ = (i === 0) ? 0.0 : slotBounds[i].startZ;
                        const eZ = (i + 1 < filaments.length) ? slotBounds[i + 1].startZ : maxZ;
                        const dz = Math.max(0, Math.min(zTop, eZ) - sZ);
                        slotVols[i] += dz * cellArea;
                    }
                } else {
                    slotVols[0] += baseZ * cellArea;
                    const i4 = pIdx * 4;
                    const sIdx = (filamentSlotBuffer && filamentSlotBuffer[pIdx] < filaments.length)
                        ? filamentSlotBuffer[pIdx]
                        : findClosestFilamentIndex(colorDataBuffer[i4], colorDataBuffer[i4 + 1], colorDataBuffer[i4 + 2], parsedOrig);
                    slotVols[sIdx] += Math.max(0, zTop - baseZ) * cellArea;
                }
            }
        }
    } else {
        slotVols[0] = w * h * baseZ;
    }

    const cad = buildFrameAndMountingTriangles(w, h, baseZ, maxZ, { includeFrame: config.exportIncludeFrame !== false, includeMounting: true });
    if (slotVols.length > 0) {
        slotVols[0] += (cad.frameVolMm3 || 0) + (cad.mountVolMm3 || 0);
    }

    let totalMm3 = 0;
    for (let i = 0; i < slotVols.length; i++) totalMm3 += slotVols[i];
    const totalCm3 = totalMm3 / 1000;
    const modelGrams = totalCm3 * PLA_DENSITY_G_CM3;
    const totalMeters = (totalMm3 / FILAMENT_175_AREA_MM2) / 1000;

    // Realistic AMS Flush/Poop Grams & Tool-Change Count!
    const layerH = Math.max(0.04, config.layerHeight || 0.08);
    const activeColors = Math.max(1, filaments.length);
    let swapCount = Math.max(0, activeColors - 1);
    let flushGrams = 0;
    if (config.colorMode === 'chromatic') {
        const reliefLayers = Math.max(1, Math.round(reliefSpan / layerH));
        const baseLayers = Math.max(1, Math.round(baseZ / layerH));
        const multiColorLayers = (config.savePoopMode !== false) ? reliefLayers : (reliefLayers + baseLayers);
        swapCount = Math.max(activeColors - 1, Math.round(multiColorLayers * Math.max(1, activeColors - 1) * 0.72));
        flushGrams = swapCount * 0.52; // ~0.52g average Bambu AMS flush per color change
    } else if (config.colorMode === 'cmyw') {
        swapCount = Math.max(3, Math.round((Math.min(1.2, baseZ) / layerH) * 2.4));
        flushGrams = swapCount * 0.48;
    } else {
        // Stratified HueForge: ONLY (N-1) total swaps across the entire print!
        flushGrams = swapCount * 0.55;
    }

    const totalGrams = modelGrams + flushGrams;

    const perSlot = filaments.map((f, idx) => {
        const mm3 = slotVols[idx] || 0;
        const g = (mm3 / 1000) * PLA_DENSITY_G_CM3;
        const m = (mm3 / FILAMENT_175_AREA_MM2) / 1000;
        const { startZ, startLayer } = getSlotStartZAndLayer(idx);
        return {
            index: idx,
            name: f.name,
            color: f.color,
            td: f.td,
            startZ,
            startLayer,
            grams: Math.round(g * 10) / 10,
            meters: Math.round(m * 100) / 100,
            pct: totalMm3 > 0 ? Math.round((mm3 / totalMm3) * 100) : 0
        };
    });

    return { totalMm3, totalCm3, modelGrams, flushGrams, swapCount, totalGrams, totalMeters, perSlot };
}

function computePrintMetrics() {
    if (_cachedMetricsFrameId === _metricsGeneration && _cachedPrintMetrics) {
        return _cachedPrintMetrics;
    }
    const vol = computeVolumetricFilamentBreakdown();
    const totalLayers = getTotalLayerCount(true);
    const speedFactor = (config.layerHeight <= 0.04) ? 1.85 : (config.layerHeight <= 0.08 ? 1.15 : 0.85);
    const swapMins = vol.swapCount * 1.15; // ~69s per AMS filament swap cycle
    const estMinutes = Math.max(12, Math.round(vol.modelGrams * 2.35 * speedFactor + swapMins));
    const estCost = (vol.totalGrams / 1000) * (config.costPerKg || 24.0);

    const totalGramsR = Math.round(vol.totalGrams * 10) / 10;
    const flushGramsR = Math.round(vol.flushGrams * 10) / 10;
    const estCostR = Math.round(estCost * 100) / 100;
    const hrs = Math.floor(estMinutes / 60);
    const mins = estMinutes % 60;
    _cachedPrintMetrics = {
        totalLayers,
        totalGrams: totalGramsR,
        modelGrams: Math.round(vol.modelGrams * 10) / 10,
        flushGrams: flushGramsR,
        swapCount: vol.swapCount,
        weightG: totalGramsR,
        totalMeters: Math.round(vol.totalMeters * 100) / 100,
        estMinutes,
        timeStr: hrs > 0 ? `~${hrs}h ${mins}m` : `~${mins}m`,
        estCost: estCostR,
        costUsd: estCostR,
        costDisplay: estCostR,
        perSlot: vol.perSlot
    };
    _cachedMetricsFrameId = _metricsGeneration;
    return _cachedPrintMetrics;
}

function updateDimensions(axis) {
    const inW = document.getElementById('input-width');
    const inH = document.getElementById('input-height');
    const inZ = document.getElementById('input-max-z');
    if (inW) config.width = Math.max(30, Math.min(400, parseFloat(inW.value) || 140));
    if (inH) config.height = Math.max(30, Math.min(400, parseFloat(inH.value) || 140));
    if (inZ) config.maxRelief = Math.max(1.0, Math.min(12.0, parseFloat(inZ.value) || 2.4));

    if (axis === 'width' || axis === 'height') {
        config.aspectPreset = 'custom';
        const sel = document.getElementById('select-aspect-preset');
        if (sel) sel.value = 'auto';
        if (!isDrawingTemplateActive && sourceImage) processSourceImage(true, false);
        if (typeof updateEditorCanvasDisplaySize === 'function') updateEditorCanvasDisplaySize();
        if (isSplitCompareMode) renderSplitCompareSource();
    }
    renderFilamentStackUI();
    requestMeshUpdate();
}

function updateLayerPreset() {
    const lhEl = document.getElementById('select-layer-height');
    const baseEl = document.getElementById('select-base-thickness');
    if (lhEl) config.layerHeight = parseFloat(lhEl.value) || 0.08;
    if (baseEl) config.baseThickness = parseFloat(baseEl.value) || 0.60;
    renderFilamentStackUI();
    requestMeshUpdate();
}

function updateFrameOptions() {
    const fEl = document.getElementById('select-frame-style');
    const mEl = document.getElementById('select-mounting');
    const nfcEl = document.getElementById('chk-nfc-pocket');
    if (fEl) config.frameStyle = fEl.value;
    if (mEl) config.mounting = mEl.value;
    if (nfcEl) config.nfcPocket = nfcEl.checked;
    renderFilamentStackUI();
    requestMeshUpdate();
}

function updateHUD() {
    const m = computePrintMetrics();
    const isFr = currentLang === 'fr';
    const curSym = getCurrencySymbol();
    const hDimensions = document.getElementById('hud-dimensions');
    const hDims = document.getElementById('hud-dims');
    const hSwaps = document.getElementById('hud-swaps');
    const hLayers = document.getElementById('hud-layers');
    const hTime = document.getElementById('hud-time');
    const hWeight = document.getElementById('hud-weight');
    const hCost = document.getElementById('hud-cost');
    const effMax = getEffectiveMaxReliefZ();
    if (hDimensions) hDimensions.innerText = `${isFr ? 'Taille' : 'Size'}: ${config.width} × ${config.height} × ${effMax.toFixed(1)} mm`;
    if (hDims) hDims.innerText = `${config.width} × ${config.height} × ${effMax.toFixed(1)} mm`;
    if (hSwaps) hSwaps.innerText = `${isFr ? 'Filaments' : 'Filaments'}: ${filaments.length} ${isFr ? 'Couleurs' : 'Colors'} • ${m.totalLayers} ${isFr ? 'Couches' : 'Layers'}`;
    if (hLayers) hLayers.innerText = `${m.totalLayers} (${config.layerHeight}mm)`;
    if (hTime) hTime.innerText = m.timeStr;
    if (hWeight) hWeight.innerText = `~${m.totalGrams}g PLA${m.flushGrams > 3 ? ` (+${m.flushGrams}g)` : ''} • ${m.timeStr}`;
    if (hCost) hCost.innerText = `${curSym}${m.estCost.toFixed(2)}`;

    const totalLbl = document.getElementById('badge-total-layers');
    if (totalLbl) totalLbl.innerText = `${m.totalLayers} ${isFr ? 'Couches' : 'Layers'}`;

    const slicerSlider = document.getElementById('slider-slicer-sim');
    if (slicerSlider) {
        slicerSlider.max = m.totalLayers;
        if (!isSlicerSimulationActive) {
            slicerSlider.value = m.totalLayers;
            currentSimLayer = m.totalLayers;
            const badge = document.getElementById('badge-slicer-layer');
            if (badge) badge.innerText = `${m.totalLayers} / ${m.totalLayers}`;
            const lbl = document.getElementById('val-slicer-sim');
            if (lbl) lbl.innerText = `L${m.totalLayers} / ${m.totalLayers}`;
        }
    }
    if (typeof updatePoopModeAdvisorUI === 'function') updatePoopModeAdvisorUI();
}

function updateSlicerSimulation(layerNum) {
    const total = getTotalLayerCount(true);
    const l = Math.max(1, Math.min(total, parseInt(layerNum, 10) || total));
    currentSimLayer = l;
    isSlicerSimulationActive = (l < total);
    const firstH = Math.max(0.08, config.firstLayerHeight || 0.20);
    const layerH = Math.max(0.04, config.layerHeight || 0.08);
    const zMm = (l <= 1) ? firstH : (firstH + (l - 1) * layerH);

    if (clipPlane) {
        const isCurved = config.topography && config.topography !== 'flat';
        if (isCurved) {
            clipPlane.normal.set(0, -1, 0);
            clipPlane.constant = isSlicerSimulationActive ? (-config.height * 0.5 + zMm) : 10000;
        } else {
            clipPlane.normal.set(0, 0, -1);
            clipPlane.constant = isSlicerSimulationActive ? zMm : 10000;
        }
    }
    syncSceneClippingPlanes();
    const badge = document.getElementById('badge-slicer-layer');
    if (badge) badge.innerText = `${l} / ${total}`;
    const lbl = document.getElementById('val-slicer-sim');
    if (lbl) lbl.innerText = `L${l} / ${total} (${zMm.toFixed(2)}mm)`;
    const slider = document.getElementById('slider-slicer-sim');
    if (slider) slider.value = l;
    requestRender3D(2);
}

function resetSlicerSimulation() {
    if (slicerAnimationTimer) { clearInterval(slicerAnimationTimer); slicerAnimationTimer = null; }
    isSlicerSimulationActive = false;
    const total = getTotalLayerCount(true);
    updateSlicerSimulation(total);
    const playBtn = document.getElementById('btn-slicer-play');
    if (playBtn) playBtn.innerHTML = '▶';
}

function toggleSlicerAnimation() {
    const playBtn = document.getElementById('btn-slicer-play');
    if (slicerAnimationTimer) {
        clearInterval(slicerAnimationTimer);
        slicerAnimationTimer = null;
        if (playBtn) playBtn.innerHTML = '▶';
        return;
    }
    const total = getTotalLayerCount(true);
    let cur = (currentSimLayer >= total || currentSimLayer < 1) ? 1 : currentSimLayer;
    if (playBtn) playBtn.innerHTML = '⏸';
    slicerAnimationTimer = setInterval(() => {
        const liveTotal = getTotalLayerCount(true);
        updateSlicerSimulation(cur);
        cur += Math.max(1, Math.floor(liveTotal / 45));
        if (cur > liveTotal) {
            clearInterval(slicerAnimationTimer);
            slicerAnimationTimer = null;
            updateSlicerSimulation(liveTotal);
            if (playBtn) playBtn.innerHTML = '▶';
        }
    }, 85);
}

// ==========================================
// 🤖 AI DOMINANT PALETTE EXTRACTOR (CIELAB K-MEANS++) & SPOOL RACK MATCHER
// ==========================================

function extractImageDominantColors(canvasOrImg, numClusters = 5) {
    const tmp = document.createElement('canvas');
    tmp.width = 64; tmp.height = 64;
    const ctx = tmp.getContext('2d');
    ctx.drawImage(canvasOrImg, 0, 0, 64, 64);
    const data = ctx.getImageData(0, 0, 64, 64).data;
    const shape = config.outlineShape || 'rect';
    const aspect = (config.width || 140) / Math.max(1, config.height || 140);
    const pixels = [];
    for (let y = 0; y < 64; y++) {
        const ny = 1 - (y / 63) * 2;
        for (let x = 0; x < 64; x++) {
            const nx = (x / 63) * 2 - 1;
            if (shape !== 'rect' && typeof isOutsideOutlineShape === 'function' && isOutsideOutlineShape(nx, ny, shape, aspect)) continue;
            const i = (y * 64 + x) * 4;
            if (data[i + 3] < 128) continue;
            const r = data[i], g = data[i + 1], b = data[i + 2];
            pixels.push({ r, g, b, lab: rgbToLab(r, g, b) });
        }
    }
    tmp.width = 0; tmp.height = 0;
    if (pixels.length === 0) return [[17, 24, 39], [30, 58, 138], [234, 88, 12], [250, 204, 21], [255, 255, 255]];

    // True deterministic K-Means++ in CIELAB space (prevents monochrome collapse & picks distinct hues!)
    let darkest = pixels[0];
    for (let i = 1; i < pixels.length; i++) if (pixels[i].lab[0] < darkest.lab[0]) darkest = pixels[i];
    const centroids = [[darkest.lab[0], darkest.lab[1], darkest.lab[2]]];
    const distSqLab = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

    while (centroids.length < numClusters) {
        let bestP = pixels[0], bestMinD = -1;
        for (let i = 0; i < pixels.length; i += 2) {
            let minD = Infinity;
            for (let k = 0; k < centroids.length; k++) {
                const d = distSqLab(pixels[i].lab, centroids[k]);
                if (d < minD) minD = d;
            }
            if (minD > bestMinD) { bestMinD = minD; bestP = pixels[i]; }
        }
        centroids.push([bestP.lab[0], bestP.lab[1], bestP.lab[2]]);
    }

    for (let iter = 0; iter < 9; iter++) {
        const sums = Array.from({ length: numClusters }, () => [0, 0, 0, 0]);
        for (let i = 0; i < pixels.length; i++) {
            const lab = pixels[i].lab;
            let bestK = 0, bestD = Infinity;
            for (let k = 0; k < numClusters; k++) {
                const d = distSqLab(lab, centroids[k]);
                if (d < bestD) { bestD = d; bestK = k; }
            }
            sums[bestK][0] += lab[0]; sums[bestK][1] += lab[1]; sums[bestK][2] += lab[2]; sums[bestK][3]++;
        }
        for (let k = 0; k < numClusters; k++) {
            if (sums[k][3] > 0) {
                centroids[k] = [sums[k][0] / sums[k][3], sums[k][1] / sums[k][3], sums[k][2] / sums[k][3]];
            }
        }
    }

    centroids.sort((a, b) => a[0] - b[0]);
    return centroids.map(c => (typeof OpticalCore !== 'undefined' ? OpticalCore.labToRgb(c[0], c[1], c[2]) : [128, 128, 128]));
}

let _aiBasePhotoPaletteBackup = null;
let _aiVariationStep = 0;

function generateAIPalettesFromImage() {
    const src = (processedCanvas && processedCanvas.width > 0) ? processedCanvas : sourceImage;
    let extractedHex = ['#111827', '#1e3a8a', '#ea580c', '#facc15', '#ffffff'];
    if (src) {
        const dom = extractImageDominantColors(src, 5);
        extractedHex = dom.map(c => rgbToHex(c[0], c[1], c[2]));
    }

    const photoPal = {
        title: currentLang === 'fr' ? '🤖 IA Exact (Photo)' : '🤖 AI Photo Match',
        colors: extractedHex.map((hex, i) => ({
            name: i === 0 ? 'Base Dark' : (i === 4 ? 'Top Highlight' : `Tone #${i + 1}`),
            color: hex,
            td: [0.6, 1.8, 3.0, 4.2, 5.2][i] || 3.0,
            startPct: [0.00, 0.22, 0.46, 0.70, 0.88][i] || 0
        }))
    };
    _aiBasePhotoPaletteBackup = { title: photoPal.title, colors: photoPal.colors.map(c => ({ ...c })) };
    _aiVariationStep = 0;

    aiPalettesList = [
        photoPal,
        {
            title: '🎞️ Classic B&W / Silver',
            colors: [
                { name: 'Matte Charcoal', color: '#0f1116', td: 0.5, startPct: 0.00 },
                { name: 'Dark Slate', color: '#334155', td: 1.5, startPct: 0.25 },
                { name: 'Silver Grey', color: '#94a3b8', td: 2.8, startPct: 0.55 },
                { name: 'Jade White', color: '#ffffff', td: 5.0, startPct: 0.82 }
            ]
        },
        {
            title: '🔥 Sunset Fire & Gold',
            colors: [
                { name: 'Obsidian Black', color: '#111116', td: 0.6, startPct: 0.00 },
                { name: 'Crimson Red', color: '#b91c1c', td: 3.0, startPct: 0.26 },
                { name: 'Mandarin Orange', color: '#f97316', td: 4.5, startPct: 0.52 },
                { name: 'Sunflower Gold', color: '#facc15', td: 6.0, startPct: 0.74 },
                { name: 'Ivory White', color: '#fffbeb', td: 5.0, startPct: 0.90 }
            ]
        },
        {
            title: '🌃 Cyberpunk Neon',
            colors: [
                { name: 'Void Black', color: '#090910', td: 0.5, startPct: 0.00 },
                { name: 'Indigo Purple', color: '#4c1d95', td: 2.0, startPct: 0.24 },
                { name: 'Hot Magenta', color: '#ec4899', td: 3.5, startPct: 0.52 },
                { name: 'Electric Cyan', color: '#38bdf8', td: 4.5, startPct: 0.76 },
                { name: 'Pure White', color: '#ffffff', td: 5.0, startPct: 0.90 }
            ]
        },
        {
            title: '🏛️ Vintage Sepia Portrait',
            colors: [
                { name: 'Dark Espresso', color: '#1c120c', td: 0.6, startPct: 0.00 },
                { name: 'Cocoa Brown', color: '#6b4226', td: 1.6, startPct: 0.28 },
                { name: 'Caramel Tan', color: '#c29263', td: 3.0, startPct: 0.56 },
                { name: 'Warm Cream', color: '#fef3c7', td: 4.8, startPct: 0.84 }
            ]
        },
        {
            title: '🌊 Ocean Emerald',
            colors: [
                { name: 'Midnight Navy', color: '#0b192c', td: 0.6, startPct: 0.00 },
                { name: 'Deep Teal', color: '#0f766e', td: 2.2, startPct: 0.28 },
                { name: 'Turquoise', color: '#06b6d4', td: 4.2, startPct: 0.58 },
                { name: 'Ice White', color: '#f0f9ff', td: 5.2, startPct: 0.86 }
            ]
        }
    ];
    activeAIPaletteIndex = 0;
    renderAIPalettesUI();
}

function renderAIPalettesUI() {
    const grid = document.getElementById('ai-palette-container') || document.getElementById('ai-palettes-grid');
    if (!grid) return;
    grid.innerHTML = '';
    aiPalettesList.forEach((pal, idx) => {
        const card = document.createElement('div');
        card.className = 'ai-palette-card' + (idx === activeAIPaletteIndex ? ' active' : '');
        card.onclick = () => applyAIPalette(idx);
        const strip = pal.colors.map(c => `<div class="ai-palette-color-block" style="background:${window.safeEscapeHtml(c.color)};"></div>`).join('');
        card.innerHTML = `<div class="ai-palette-strip">${strip}</div><div class="ai-palette-title">${window.safeEscapeHtml(pal.title)}</div>`;
        grid.appendChild(card);
    });
}

function applyAIPalette(idx) {
    if (!aiPalettesList[idx]) return;
    activeAIPaletteIndex = idx;
    filaments = aiPalettesList[idx].colors.map(c => ({ ...c }));
    if (activeFilamentSlot >= filaments.length) activeFilamentSlot = filaments.length - 1;
    renderAIPalettesUI();
    renderFilamentStackUI();
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
}

function generateNewAIVariations() {
    if (!aiPalettesList.length) { generateAIPalettesFromImage(); return; }
    // Non-destructive: NEVER overwrite original AI Photo Match at index 0; use clean perceptual CIELAB hue rotation!
    const base = _aiBasePhotoPaletteBackup || aiPalettesList[0];
    if (!base) return;
    _aiVariationStep++;
    const angleRad = (_aiVariationStep * 0.72) % (Math.PI * 2);
    const cosA = Math.cos(angleRad), sinA = Math.sin(angleRad);
    const varied = base.colors.map((c, i) => {
        if (i === 0 || i === base.colors.length - 1) return { ...c };
        const rgb = hexToRgb(c.color);
        const lab = rgbToLab(rgb[0], rgb[1], rgb[2]);
        const na = lab[1] * cosA - lab[2] * sinA;
        const nb = lab[1] * sinA + lab[2] * cosA;
        const outRgb = (typeof OpticalCore !== 'undefined') ? OpticalCore.labToRgb(lab[0], na, nb) : rgb;
        return { ...c, color: rgbToHex(outRgb[0], outRgb[1], outRgb[2]) };
    });
    const varTitle = `🎲 ${currentLang === 'fr' ? 'Variation IA' : 'AI Variation'} #${_aiVariationStep}`;
    if (aiPalettesList.length > 6) aiPalettesList[6] = { title: varTitle, colors: varied };
    else aiPalettesList.push({ title: varTitle, colors: varied });
    applyAIPalette(aiPalettesList.length - 1);
}

function findClosestRealSpool(hexColor, poolOverride = null) {
    const pool = poolOverride || getAllAvailableSpools();
    const target = hexToRgb(hexColor);
    const targetLab = rgbToLab(target[0], target[1], target[2]);
    let bestIdx = 0, bestDE = Infinity;
    for (let i = 0; i < pool.length; i++) {
        const s = pool[i];
        const rgb = hexToRgb(s.color || s.hex);
        const d = deltaE2000(targetLab, rgbToLab(rgb[0], rgb[1], rgb[2]));
        if (d < bestDE) { bestDE = d; bestIdx = i; }
    }
    return { index: bestIdx, spool: pool[bestIdx], deltaE: bestDE };
}

function matchToRealFilamentSpools() {
    const owned = getOwnedSpools();
    if (config.ownSpoolsOnly && owned.length < 2) {
        showToast(currentLang === 'fr'
            ? '⚠️ Cochez au moins 2 bobines dans "Mon Rack de Bobines" d’abord !'
            : '⚠️ Star at least 2 spools in "My Spool Rack" first!');
        return;
    }
    const pool = (config.ownSpoolsOnly && owned.length >= 2) ? owned : getAllAvailableSpools();
    // Trim stack cleanly if owned rack has fewer spools than slots (never duplicate the same spool!)
    if (config.ownSpoolsOnly && owned.length < filaments.length) {
        filaments = filaments.slice(0, owned.length);
        if (activeFilamentSlot >= filaments.length) activeFilamentSlot = Math.max(0, filaments.length - 1);
    }
    const usedIds = new Set();
    filaments.forEach((fil) => {
        const avail = pool.filter(s => !usedIds.has(s.id));
        const match = findClosestRealSpool(fil.color, avail.length > 0 ? avail : pool);
        if (match && match.spool) {
            fil.name = match.spool.name;
            fil.color = match.spool.color || match.spool.hex;
            fil.td = match.spool.td;
            usedIds.add(match.spool.id);
        }
    });
    if (config.colorMode === 'stratified') {
        const pcts = filaments.map(f => f.startPct).sort((a, b) => a - b);
        filaments.sort((a, b) => {
            const ra = hexToRgb(a.color), rb = hexToRgb(b.color);
            return rgbToLab(ra[0], ra[1], ra[2])[0] - rgbToLab(rb[0], rb[1], rb[2])[0];
        });
        filaments.forEach((f, i) => { f.startPct = i === 0 ? 0.0 : pcts[i]; });
    }
    renderFilamentStackUI();
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
    showToast(config.ownSpoolsOnly && owned.length >= 2
        ? (currentLang === 'fr' ? `🧰 Associé à vos ${owned.length} bobines possédées !` : `🧰 Matched to your ${owned.length} owned spools!`)
        : (translations[currentLang]?.toastSpoolsMatched || 'Matched to real commercial spools!'));
}

function applyCommercialSpoolToSlot(slotIdx, spoolIdOrIdx) {
    const pool = getAllAvailableSpools();
    let spool = pool.find(s => s.id === String(spoolIdOrIdx));
    if (!spool) {
        const idx = parseInt(spoolIdOrIdx, 10);
        if (!isNaN(idx) && idx >= 0 && idx < pool.length) spool = pool[idx];
    }
    if (!spool || !filaments[slotIdx]) return;
    filaments[slotIdx].name = spool.name;
    filaments[slotIdx].color = spool.color || spool.hex;
    filaments[slotIdx].td = spool.td;
    renderFilamentStackUI();
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
}

// ==========================================
// 🎚️ INTERACTIVE LAYER EQUALIZER + LIVE SUMMARY + MIXING PALETTE WHEEL
// ==========================================

function renderLayerEqualizerUI() {
    const bar = document.getElementById('layer-equalizer-bar');
    if (!bar) return;
    bar.innerHTML = '';

    const n = filaments.length;
    const summaryParts = [];
    for (let i = 0; i < n; i++) {
        const start = i === 0 ? 0 : Math.round(filaments[i].startPct * 100);
        const end = (i + 1 < n) ? Math.round(filaments[i + 1].startPct * 100) : 100;
        const widthPct = Math.max(2, end - start);
        const seg = document.createElement('div');
        seg.className = 'layer-eq-segment';
        seg.dataset.slotIdx = String(i);
        seg.style.width = `${widthPct}%`;
        seg.style.background = filaments[i].color;
        const { startLayer, startZ } = getSlotStartZAndLayer(i);
        seg.title = `${filaments[i].name} — L#${startLayer} (${startZ.toFixed(2)}mm)`;
        seg.textContent = widthPct >= 12 ? `L${startLayer}` : '';
        bar.appendChild(seg);
        summaryParts.push(`#${i + 1}:L${startLayer}`);
    }

    const eqSummary = document.getElementById('layer-eq-summary');
    if (eqSummary) eqSummary.innerText = summaryParts.join(' · ');

    for (let i = 1; i < n; i++) {
        const handle = document.createElement('div');
        handle.className = 'layer-eq-handle';
        handle.dataset.handleIdx = String(i);
        handle.style.left = `${Math.round(filaments[i].startPct * 100)}%`;
        handle.onpointerdown = (e) => startEqualizerDrag(e, i);
        bar.appendChild(handle);
    }
    if (typeof renderOpticalMixingStrip === 'function') renderOpticalMixingStrip();
}

function updateEqualizerBarInPlace() {
    const bar = document.getElementById('layer-equalizer-bar');
    if (!bar) return;
    const n = filaments.length;
    const segs = bar.querySelectorAll('.layer-eq-segment');
    const handles = bar.querySelectorAll('.layer-eq-handle');
    const summaryParts = [];
    for (let i = 0; i < n; i++) {
        const start = i === 0 ? 0 : Math.round(filaments[i].startPct * 100);
        const end = (i + 1 < n) ? Math.round(filaments[i + 1].startPct * 100) : 100;
        const widthPct = Math.max(2, end - start);
        const { startLayer } = getSlotStartZAndLayer(i);
        summaryParts.push(`#${i + 1}:L${startLayer}`);
        if (segs[i]) {
            segs[i].style.width = `${widthPct}%`;
            segs[i].textContent = widthPct >= 12 ? `L${startLayer}` : '';
        }
    }
    const eqSummary = document.getElementById('layer-eq-summary');
    if (eqSummary) eqSummary.innerText = summaryParts.join(' · ');
    for (let i = 1; i < n; i++) {
        if (handles[i - 1]) handles[i - 1].style.left = `${Math.round(filaments[i].startPct * 100)}%`;
    }
    if (typeof renderOpticalMixingStrip === 'function') renderOpticalMixingStrip();
}

function startEqualizerDrag(e, handleIdx) {
    e.preventDefault();
    const bar = document.getElementById('layer-equalizer-bar');
    if (!bar || handleIdx <= 0 || handleIdx >= filaments.length) return;
    const onMove = (ev) => {
        const rect = bar.getBoundingClientRect();
        if (rect.width <= 0) return;
        const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
        let pct = (clientX - rect.left) / rect.width;
        const minP = filaments[handleIdx - 1].startPct + 0.03;
        const maxP = (handleIdx + 1 < filaments.length) ? (filaments[handleIdx + 1].startPct - 0.03) : 0.96;
        pct = Math.max(minP, Math.min(maxP, pct));
        filaments[handleIdx].startPct = Math.round(pct * 100) / 100;
        updateEqualizerBarInPlace();
        syncFilamentCardThresholdUI(handleIdx);
        if (typeof showSwapHeightLaserPlane === 'function') showSwapHeightLaserPlane(handleIdx);
        requestMeshUpdate();
    };
    const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        if (typeof scheduleHideSwapLaserPlane === 'function') scheduleHideSwapLaserPlane(900);
        if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
        updateColorMatchBadge();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
}

function syncFilamentCardThresholdUI(idx) {
    const cards = document.querySelectorAll('#filament-stack-container .filament-card');
    const card = cards[idx];
    if (!card || !filaments[idx]) return;
    const { startZ, startLayer } = getSlotStartZAndLayer(idx);
    const badge = card.querySelector('.filament-badge-layer');
    const slider = card.querySelector('.range-slider');
    const pctLbl = card.querySelector('.filament-pct-val');
    if (badge) badge.innerText = `L#${startLayer} (${startZ.toFixed(2)}mm)`;
    if (slider) slider.value = Math.round(filaments[idx].startPct * 100);
    if (pctLbl) pctLbl.innerText = `${Math.round(filaments[idx].startPct * 100)}%`;
}

// ==========================================
// 🧮 WEB WORKER CIEDE2000 ΔE STACK OPTIMIZER + AI MISSING SPOOL RECOMMENDER
// ==========================================

function sampleTargetPixelsForOptimizer(maxSamples = 320) {
    if (!colorDataBuffer || !processedCanvas.width) return { rgbFlat: new Uint8Array(0), lumFlat: new Float32Array(0) };
    const w = processedCanvas.width, h = processedCanvas.height;
    const total = w * h;
    const step = Math.max(1, Math.floor(total / maxSamples));
    const rgbOut = [];
    const lumOut = [];
    for (let p = 0; p < total; p += step) {
        if (cutoutMaskBuffer && cutoutMaskBuffer[p] === 1) continue;
        const i = p * 4;
        rgbOut.push(colorDataBuffer[i], colorDataBuffer[i + 1], colorDataBuffer[i + 2]);
        lumOut.push(heightDataBuffer ? heightDataBuffer[p] : ((0.2126 * colorDataBuffer[i] + 0.7152 * colorDataBuffer[i + 1] + 0.0722 * colorDataBuffer[i + 2]) / 255));
    }
    return { rgbFlat: new Uint8Array(rgbOut), lumFlat: new Float32Array(lumOut) };
}

function computeStackColorMatchMetrics(customFilaments = null) {
    const list = customFilaments || filaments;
    const { rgbFlat, lumFlat } = sampleTargetPixelsForOptimizer(180);
    const count = Math.floor(rgbFlat.length / 3);
    if (count === 0 || list.length === 0) return { avgDeltaE: 0, maxDeltaE: 0, matchScorePct: 100 };

    const sortedTD = prepareSortedFilamentsForTD(list);
    const baseZ = getEffectiveRearBaseZ();
    const maxZ = getEffectiveMaxReliefZ();
    const span = Math.max(0.08, maxZ - baseZ);
    const blend = (config.tdOpticalBlend !== undefined ? config.tdOpticalBlend : 65) / 100;
    const useColorMatchLUT = (config.colorMode === 'stratified' && !!config.colorMatchStratified && typeof OpticalCore !== 'undefined');
    const lut = useColorMatchLUT ? OpticalCore.buildOpticalStackLUT(baseZ, maxZ, sortedTD, blend, config.opticalModel || 'kubelka_munk', {
        firstLayerHeight: config.firstLayerHeight || 0.20,
        layerHeight: config.layerHeight || 0.08,
        quantizePlanes: true
    }, 128) : null;
    let sumDE = 0, maxDE = 0;

    for (let i = 0; i < count; i++) {
        const r = rgbFlat[i * 3], g = rgbFlat[i * 3 + 1], b = rgbFlat[i * 3 + 2];
        const srcLab = rgbToLab(r, g, b);
        let de = 999;
        if (config.colorMode === 'chromatic') {
            for (let k = 0; k < sortedTD.length; k++) {
                const d = deltaE2000(srcLab, sortedTD[k].lab);
                if (d < de) de = d;
            }
        } else if (lut) {
            const m = OpticalCore.solveColorMatchEntryForPixel(r, g, b, lumFlat[i], lut, 0.14);
            de = deltaE2000(srcLab, rgbToLab(m.rgb[0], m.rgb[1], m.rgb[2]));
        } else {
            const lum = lumFlat[i];
            const sim = computeBeerLambertTDColor(lum, baseZ + lum * span, baseZ, maxZ, sortedTD, blend, true);
            de = deltaE2000(srcLab, rgbToLab(sim[0], sim[1], sim[2]));
        }
        sumDE += de;
        if (de > maxDE) maxDE = de;
    }
    const avgDeltaE = sumDE / count;
    lastDeltaEStats = {
        avgDeltaE,
        maxDeltaE: maxDE,
        matchScorePct: Math.max(0, Math.min(100, Math.round(100 - avgDeltaE * 2.15)))
    };
    return lastDeltaEStats;
}

function updateColorMatchBadge() {
    try {
        const m = computeStackColorMatchMetrics();
        const badges = [
            document.getElementById('badge-color-match'),
            document.getElementById('color-match-score-badge')
        ].filter(Boolean);
        badges.forEach(badge => {
            badge.innerText = `${m.matchScorePct}% (ΔE ${m.avgDeltaE.toFixed(1)})`;
            badge.style.color = m.matchScorePct >= 82 ? '#10b981' : (m.matchScorePct >= 65 ? '#facc15' : '#f97316');
        });
    } catch (err) {
        console.warn('Color match badge calculation skipped:', err);
    }
}

function renderMissingSpoolRecommendation(rec) {
    const box = document.getElementById('ai-missing-spool-banner');
    if (!box) return;
    if (!rec || !rec.spool) {
        box.style.display = 'none';
        return;
    }
    const gainDE = Number.isFinite(rec.gainDeltaE)
        ? rec.gainDeltaE
        : Math.max(0, (Number(rec.currentAvgDE) || 0) - (Number(rec.improvedAvgDE) || 0));
    if (gainDE < 0.5) {
        box.style.display = 'none';
        return;
    }
    const sp = rec.spool;
    const isFr = currentLang === 'fr';
    const colHex = /^#[0-9a-f]{6}$/i.test(sp.color || '') ? sp.color : '#38bdf8';
    box.style.display = 'flex';
    box.innerHTML = `
        <span style="width:16px;height:16px;border-radius:4px;background:${colHex};border:1px solid rgba(255,255,255,0.4);flex-shrink:0;"></span>
        <div style="flex:1;min-width:0;font-size:0.72rem;line-height:1.3;">
            <strong style="color:#e2e8f0;">${isFr ? '💡 Bobine Manquante IA :' : '💡 AI Missing Spool:'} ${window.safeEscapeHtml(sp.name)}</strong>
            <div style="color:#94a3b8;">${isFr ? `Améliore la fidélité de -${gainDE.toFixed(1)} ΔE` : `Improves fidelity by -${gainDE.toFixed(1)} ΔE`} (TD ${sp.td}mm)</div>
        </div>
        <button type="button" class="btn-top" style="padding:4px 8px;font-size:0.7rem;white-space:nowrap;" onclick="addRecommendedSpoolToStack('${window.safeEscapeJsAttr ? window.safeEscapeJsAttr(sp.name) : ''}', '${colHex}', ${Number(sp.td || 2.5)})">
            + ${isFr ? 'Ajouter' : 'Add'}
        </button>
    `;
}

function addRecommendedSpoolToStack(name, color, td) {
    if (filaments.length >= 16) {
        showToast(currentLang === 'fr' ? 'Maximum 16 bobines atteint.' : 'Maximum 16 spools reached.');
        return;
    }
    const newStart = Math.min(0.94, Math.max(0.15, (filaments[filaments.length - 1]?.startPct || 0.7) + 0.08));
    filaments.push({ id: Date.now(), name, color, td: Number(td) || 2.5, startPct: Math.round(newStart * 100) / 100 });
    const box = document.getElementById('ai-missing-spool-banner');
    if (box) box.style.display = 'none';
    renderFilamentStackUI();
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    requestMeshUpdate();
    showToast(`✅ ${name} ${currentLang === 'fr' ? 'ajoutée à la pile !' : 'added to stack!'}`);
}

function setOpticalModel(model) {
    const valid = ['kubelka_munk', 'beer_lambert', 'cubic'];
    config.opticalModel = valid.includes(model) ? model : 'kubelka_munk';
    const sel = document.getElementById('select-optical-model');
    if (sel) sel.value = config.opticalModel;
    const txtOpt = document.getElementById('txt-optical-model');
    if (txtOpt) {
        txtOpt.innerText = config.opticalModel === 'kubelka_munk'
            ? 'Kubelka-Munk TD'
            : (config.opticalModel === 'beer_lambert' ? 'Beer-Lambert TD' : (currentLang === 'fr' ? 'Rampe Cubique' : 'Cubic Ramp'));
    }
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
    updateColorMatchBadge();
    showToast(`🔬 ${txtOpt ? txtOpt.innerText : config.opticalModel}`);
}

function remapFilamentSlotBuffer(oldToNewMap) {
    if (!filamentSlotBuffer) return;
    for (let i = 0; i < filamentSlotBuffer.length; i++) {
        const v = filamentSlotBuffer[i];
        if (v < 255 && oldToNewMap[v] !== undefined) {
            filamentSlotBuffer[i] = oldToNewMap[v];
        }
    }
}

function autoSolveFilamentStack(useOwnedOverride = null) {
    if (config.colorMode === 'cmyw') {
        showToast(currentLang === 'fr' ? 'ℹ️ Le mode CMYW utilise l’ordre fixe Cyan/Magenta/Jaune/Blanc.' : 'ℹ️ CMYW mode uses fixed Cyan/Magenta/Yellow/White order.');
        return;
    }
    const useOwned = (useOwnedOverride !== null) ? !!useOwnedOverride : !!config.ownSpoolsOnly;
    const ownedPool = getOwnedSpools();
    if (useOwned && ownedPool.length < 2) {
        showToast(currentLang === 'fr'
            ? '🧰 Ajoutez au moins 2 bobines dans "Mon Rack de Bobines" d’abord !'
            : '🧰 Star at least 2 spools in "My Spool Rack" first!');
        return;
    }

    const { rgbFlat, lumFlat } = sampleTargetPixelsForOptimizer(280);
    if (rgbFlat.length === 0) return;

    const btn = document.getElementById('btn-auto-solve-stack') || document.getElementById('btn-auto-solve-td');
    if (btn) btn.disabled = true;
    showToast(useOwned
        ? (currentLang === 'fr' ? `🧮 Recherche ΔE2000 parmi vos ${ownedPool.length} bobines...` : `🧮 Running ΔE2000 solver across your ${ownedPool.length} owned spools...`)
        : (currentLang === 'fr' ? '🧮 Optimisation ΔE2000 en arrière-plan...' : '🧮 Running off-thread ΔE2000 optimizer...'));

    const allCatalog = getAllAvailableSpools().map(s => ({ name: s.name, brand: s.brand, color: s.color || s.hex, td: s.td }));
    const payload = {
        id: ++_computeWorkerJobId,
        type: 'SOLVE_STACK',
        rgbFlat,
        lumFlat,
        filaments: filaments.map((f, idx) => ({ ...f, origIdx: idx })),
        ownedPool: ownedPool.map(s => ({ name: s.name, brand: s.brand, color: s.color || s.hex, td: s.td })),
        catalogPool: allCatalog,
        useOwnedRack: useOwned,
        targetSlotCount: Math.max(2, Math.min(16, filaments.length)),
        params: {
            baseZ: getEffectiveRearBaseZ(),
            maxReliefZ: getEffectiveMaxReliefZ(),
            firstLayerHeight: Math.max(0.08, config.firstLayerHeight || 0.20),
            layerHeight: Math.max(0.04, config.layerHeight || 0.08),
            blendStrength: (config.tdOpticalBlend !== undefined ? config.tdOpticalBlend : 65) / 100,
            opticalModel: config.opticalModel || 'kubelka_munk',
            colorMode: config.colorMode || 'chromatic',
            colorMatchStratified: !!config.colorMatchStratified
        }
    };

    const applyResult = (res) => {
        if (btn) btn.disabled = false;
        if (!res || !Array.isArray(res.filaments) || res.filaments.length === 0) return;
        const oldToNew = {};
        res.filaments.forEach((f, newIdx) => {
            if (typeof f.origIdx === 'number') oldToNew[f.origIdx] = newIdx;
        });
        if (!useOwned && config.colorMode !== 'chromatic') remapFilamentSlotBuffer(oldToNew);
        filaments = res.filaments.map((f, idx) => ({
            name: f.name,
            color: f.color,
            td: f.td,
            startPct: idx === 0 ? 0.0 : f.startPct
        }));
        if (activeFilamentSlot >= filaments.length) activeFilamentSlot = filaments.length - 1;
        lastDeltaEStats = { avgDeltaE: res.avgDeltaE, maxDeltaE: res.maxDeltaE, matchScorePct: res.matchScorePct };
        renderMissingSpoolRecommendation(res.recommendedSpool || null);
        renderFilamentStackUI();
        if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
        if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
        requestMeshUpdate();
        showToast(currentLang === 'fr'
            ? `✅ Optimisé ΔE2000 : ${res.matchScorePct}% (ΔE moy. ${res.avgDeltaE.toFixed(1)}) !`
            : `✅ ΔE2000 Solved: ${res.matchScorePct}% match (Avg ΔE ${res.avgDeltaE.toFixed(1)})!`);
    };

    try {
        if (typeof Worker !== 'undefined') {
            if (!_computeWorkerInstance) _computeWorkerInstance = new Worker('workers/compute-worker.js');
            const workerRef = _computeWorkerInstance;
            const jobId = payload.id;
            let settled = false;
            const cleanup = () => {
                clearTimeout(timeoutId);
                try {
                    workerRef.removeEventListener('message', onMsg);
                    workerRef.removeEventListener('error', onErr);
                } catch (_) {}
            };
            const onErr = (err) => {
                if (settled) return;
                settled = true;
                cleanup();
                console.warn('Compute worker error:', err);
                if (btn) btn.disabled = false;
                showToast(currentLang === 'fr' ? '⚠️ Solveur IA interrompu — réessayez.' : '⚠️ AI solver interrupted — please retry.');
            };
            const timeoutId = setTimeout(() => onErr(new Error('timeout')), 20000);
            const onMsg = (ev) => {
                if (!ev.data || ev.data.id !== jobId || settled) return;
                settled = true;
                cleanup();
                if (ev.data.ok) applyResult(ev.data.result);
                else { if (btn) btn.disabled = false; }
            };
            workerRef.addEventListener('message', onMsg);
            workerRef.addEventListener('error', onErr);
            workerRef.postMessage(payload);
            return;
        }
    } catch (e) {
        console.warn('Compute worker fallback:', e);
    }

    const sorted = prepareSortedFilamentsForTD(filaments);
    const n = sorted.length;
    for (let i = 1; i < n; i++) sorted[i].startPct = Math.round((i / n) * 90) / 100;
    const ev = computeStackColorMatchMetrics(sorted);
    applyResult({ filaments: sorted, avgDeltaE: ev.avgDeltaE, maxDeltaE: ev.maxDeltaE, matchScorePct: ev.matchScorePct });
}

function computeFourSlotAmsPlan(perSlotMetrics = []) {
    if (!filaments || filaments.length <= 4 || config.colorMode === 'chromatic' || config.colorMode === 'cmyw') {
        return { active: false, swaps: [], reason: config.colorMode === 'chromatic' ? 'chromatic_all_layers' : '' };
    }
    const swaps = [];
    for (let extraIdx = 4; extraIdx < filaments.length; extraIdx++) {
        const bayIdx = extraIdx - 4;
        const replacedFil = filaments[bayIdx];
        const nextFil = filaments[extraIdx];
        const finishedByLayer = perSlotMetrics[bayIdx + 1]?.startLayer || getSlotStartZAndLayer(bayIdx + 1).startLayer;
        const neededAtLayer = perSlotMetrics[extraIdx]?.startLayer || getSlotStartZAndLayer(extraIdx).startLayer;
        const windowStart = Math.max(2, finishedByLayer);
        const windowEnd = Math.max(windowStart, neededAtLayer - 1);
        swaps.push({
            amsBay: (bayIdx % 4) + 1,
            fromSlot: bayIdx + 1,
            fromName: replacedFil.name,
            fromColor: replacedFil.color,
            toSlot: extraIdx + 1,
            toName: nextFil.name,
            toColor: nextFil.color,
            windowStartLayer: windowStart,
            windowEndLayer: windowEnd,
            neededAtLayer
        });
    }
    return { active: swaps.length > 0, totalColors: filaments.length, swaps };
}

// ==========================================
// 🔄 SYNC ALL CONTROLS FROM CONFIG
// ==========================================

function syncAllControlsFromConfig() {
    const mapVal = {
        'input-width': config.width,
        'input-height': config.height,
        'input-max-z': config.maxRelief,
        'select-layer-height': config.layerHeight,
        'select-base-thickness': Number(config.baseThickness || 0.60).toFixed(2),
        'select-topography': config.topography,
        'select-outline-shape': config.outlineShape,
        'select-frame-style': config.frameStyle,
        'select-mounting': config.mounting,
        'select-color-mode': config.colorMode,
        'select-bg-mode': config.bgMode,
        'select-filament-finish': config.filamentFinish,
        'select-filament-finish-sec2': config.filamentFinish,
        'select-engine-res': config.engineResolution,
        'select-lighting-preset': config.lightingPreset || 'gallery',
        'slider-td-blend': config.tdOpticalBlend,
        'slider-dithering': config.opticalDithering,
        'slider-sharpness': config.detailSharpness,
        'slider-subject-pop': config.subjectPop,
        'slider-color-snap': config.colorSnap,
        'slider-boundary-sharpness': config.boundarySharpness,
        'slider-brightness': config.brightness,
        'slider-contrast': config.contrast,
        'slider-smoothing': config.smoothing,
        'slider-clahe': config.claheStrength || 0,
        'slider-raking-angle': config.rakingLightAngle,
        'slider-raking-elev': config.rakingLightElevation
    };
    Object.entries(mapVal).forEach(([id, v]) => {
        const el = document.getElementById(id);
        if (el && v !== undefined) el.value = String(v);
    });

    const mapChk = {
        'chk-remove-canvas-sec6': !!config.removeCanvasBg,
        'chk-nfc-pocket': !!config.nfcPocket,
        'chk-bilateral': !!config.bilateralEdgeLock,
        'chk-boost-fine-lines': !!config.boostFineLines,
        'chk-preserve-eyes': !!config.preserveEyes,
        'chk-layer-ridges': config.layerRidges !== false,
        'chk-layer-ridges-sec2': config.layerRidges !== false,
        'chk-export-quantize': config.exportQuantize !== false,
        'chk-export-frame': config.exportIncludeFrame !== false,
        'chk-export-adaptive': config.adaptiveMesh !== false,
        'chk-own-spools-only': !!config.ownSpoolsOnly,
        'chk-color-match-stratified': !!config.colorMatchStratified,
        'chk-auto-silk-bevel': !!config.autoSilkBevel,
        'chk-save-poop-mode': config.savePoopMode !== false,
        'chk-dual-reveal': !!config.dualRevealEnabled,
        'chk-curved-led-channel': !!config.curvedLedChannel
    };
    Object.entries(mapChk).forEach(([id, b]) => {
        const el = document.getElementById(id);
        if (el) el.checked = b;
    });
    const ledWrap = document.getElementById('curved-led-channel-wrap');
    if (ledWrap) ledWrap.style.display = (config.topography && config.topography !== 'flat') ? 'block' : 'none';

    syncQualityControlsUI();
    if (typeof syncRemoveCanvasUI === 'function') syncRemoveCanvasUI();
    if (typeof syncSmartCutoutUI === 'function') syncSmartCutoutUI();
    if (typeof syncCropSlidersUI === 'function') syncCropSlidersUI();
    if (typeof syncBacksideSignatureUI === 'function') syncBacksideSignatureUI();
    if (typeof syncTriptychUI === 'function') syncTriptychUI();
    if (typeof syncPrintBedUI === 'function') syncPrintBedUI();
    applyLightboxKelvinToScene();
    updateRakingLightPosition();
}

// ==========================================
// 🎨 DYNAMIC FILAMENT STACK UI (UP TO 16 SLOTS + UP/DOWN REORDER + CACHED CATALOG TEMPLATE!)
// ==========================================

let _cachedSpoolSelectTemplate = { key: '', html: '' };

function getSharedSpoolOptionsHTML() {
    const allSpools = getAllAvailableSpools();
    const ownedList = getOwnedSpools();
    const customSig = (typeof userCustomSpools !== 'undefined' && Array.isArray(userCustomSpools))
        ? userCustomSpools.map(s => `${s.id}:${s.name}:${s.td}`).join('|')
        : '';
    const key = `${currentLang}_${allSpools.length}_${ownedList.length}_${ownedList.map(s => s.id).join(',')}_${customSig}`;
    if (_cachedSpoolSelectTemplate.key === key && _cachedSpoolSelectTemplate.html) {
        return _cachedSpoolSelectTemplate.html;
    }
    let html = `<option value="">-- ${currentLang === 'fr' ? `Choisir bobine (${allSpools.length})` : `Pick Commercial Spool (${allSpools.length})`} --</option>`;
    if (ownedList.length > 0) {
        html += `<optgroup label="⭐ ${currentLang === 'fr' ? 'Mon Rack de Bobines' : 'My Spool Rack'} (${ownedList.length})">`;
        ownedList.forEach(sp => {
            html += `<option value="${window.safeEscapeHtml(sp.id)}">⭐ ${window.safeEscapeHtml(sp.name)} (TD ${sp.td}mm)</option>`;
        });
        html += `</optgroup>`;
    }
    const byBrand = new Map();
    allSpools.forEach(sp => {
        if (!byBrand.has(sp.brand)) byBrand.set(sp.brand, []);
        byBrand.get(sp.brand).push(sp);
    });
    byBrand.forEach((list, brand) => {
        html += `<optgroup label="${window.safeEscapeHtml(brand)}">`;
        list.forEach(sp => {
            html += `<option value="${window.safeEscapeHtml(sp.id)}">${window.safeEscapeHtml(sp.shortName || sp.name)} (TD ${sp.td}mm)</option>`;
        });
        html += `</optgroup>`;
    });
    _cachedSpoolSelectTemplate = { key, html };
    return html;
}

function moveFilamentSlot(idx, dir) {
    const target = idx + dir;
    if (target < 0 || target >= filaments.length) return;
    const pctA = filaments[idx].startPct;
    const pctB = filaments[target].startPct;
    const tmp = filaments[idx];
    filaments[idx] = filaments[target];
    filaments[target] = tmp;
    // Preserve strictly monotonic layer positions while swapping the actual spools!
    filaments[idx].startPct = idx === 0 ? 0.0 : pctA;
    filaments[target].startPct = target === 0 ? 0.0 : pctB;
    remapFilamentSlotBuffer({ [idx]: target, [target]: idx });
    if (activeFilamentSlot === idx) activeFilamentSlot = target;
    else if (activeFilamentSlot === target) activeFilamentSlot = idx;
    renderFilamentStackUI();
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
}

function renderFilamentStackUI() {
    const container = document.getElementById('filament-stack-container');
    if (!container) return;
    container.innerHTML = '';

    const sharedOptionsHTML = getSharedSpoolOptionsHTML();
    const allSpools = getAllAvailableSpools();

    filaments.forEach((fil, idx) => {
        const card = document.createElement('div');
        const isIso = (typeof isolatedFilamentSlot === 'number' && isolatedFilamentSlot === idx);
        card.className = 'filament-card' + (isIso ? ' filament-isolated' : '');

        const { startZ, startLayer } = getSlotStartZAndLayer(idx);
        const startHeight = startZ.toFixed(2);
        const safeName = window.safeEscapeHtml(fil.name);
        const safeColor = /^#[0-9a-f]{6}$/i.test(String(fil.color || '')) ? fil.color : '#111827';
        const isoTitle = currentLang === 'fr' ? 'Isoler ce filament en 3D (Rayon-X)' : 'Isolate this filament in 3D (X-Ray)';

        card.innerHTML = `
            <div class="filament-color-preview" style="background-color:${safeColor};">
                <input type="color" class="filament-color-input" value="${safeColor}" onchange="changeFilamentColor(${idx}, this.value)">
            </div>
            <div class="filament-info">
                <div class="filament-name-row">
                    <span class="filament-title" title="${safeName}">${safeName}</span>
                    <div style="display:flex;align-items:center;gap:3px;">
                        <div class="filament-td-pill" title="Transmission Distance (mm)">
                            <span>TD:</span>
                            <input type="number" step="0.1" min="0.2" max="15.0" value="${fil.td ?? 3.0}" onchange="changeFilamentTD(${idx}, this.value)">
                        </div>
                        <span class="filament-badge-layer">L#${startLayer} (${startHeight}mm)</span>
                        <button type="button" class="btn-isolate-filament ${isIso ? 'active' : ''}" onclick="toggleIsolateFilamentSlot(${idx})" title="${isoTitle}" style="background:${isIso ? 'rgba(56,189,248,0.28)' : 'none'};border:${isIso ? '1px solid #38bdf8' : '1px solid transparent'};border-radius:4px;color:${isIso ? '#38bdf8' : '#94a3b8'};cursor:pointer;padding:0 3px;font-size:0.72rem;line-height:1.2;">👁</button>
                        ${idx > 0 ? `<button type="button" class="btn-reorder-filament" onclick="moveFilamentSlot(${idx}, -1)" title="${currentLang === 'fr' ? 'Monter' : 'Move Up'}" style="background:none;border:none;color:#94a3b8;cursor:pointer;padding:0 2px;font-size:0.70rem;">▲</button>` : ''}
                        ${idx < filaments.length - 1 ? `<button type="button" class="btn-reorder-filament" onclick="moveFilamentSlot(${idx}, 1)" title="${currentLang === 'fr' ? 'Descendre' : 'Move Down'}" style="background:none;border:none;color:#94a3b8;cursor:pointer;padding:0 2px;font-size:0.70rem;">▼</button>` : ''}
                        ${filaments.length > 2 && idx > 0 ? `<button type="button" class="btn-remove-filament" onclick="removeFilament(${idx})" title="${currentLang === 'fr' ? 'Retirer' : 'Remove Filament'}">&times;</button>` : ''}
                    </div>
                </div>
                <div class="filament-slider-row">
                    <input type="range" class="range-slider" min="0" max="100" value="${Math.round((idx === 0 ? 0 : fil.startPct) * 100)}"
                        ${idx === 0 ? 'disabled style="opacity:0.4;"' : ''}
                        oninput="changeFilamentThreshold(${idx}, this.value)"
                        onchange="scheduleHideSwapLaserPlane(900)">
                    <span class="filament-pct-val" style="font-size:0.75rem;color:var(--text-sub);min-width:30px;">${Math.round((idx === 0 ? 0 : fil.startPct) * 100)}%</span>
                </div>
                <div class="spool-brand-row">
                    <select class="spool-select-mini" onchange="if(this.value) applyCommercialSpoolToSlot(${idx}, this.value)" title="${currentLang === 'fr' ? 'Choisir une bobine commerciale' : 'Select Commercial Filament Spool'}">
                        ${sharedOptionsHTML}
                    </select>
                </div>
            </div>
        `;
        const selEl = card.querySelector('.spool-select-mini');
        if (selEl) {
            const match = allSpools.find(sp => sp.name === fil.name);
            if (match) selEl.value = match.id;
        }
        container.appendChild(card);
    });

    const btnAdd = document.getElementById('btn-add-filament');
    if (btnAdd) btnAdd.style.display = filaments.length >= 16 ? 'none' : 'flex';

    renderLayerEqualizerUI();
    updateColorMatchBadge();
    if (typeof populateOutlineSlotDropdowns === 'function') populateOutlineSlotDropdowns();
}

function changeFilamentColor(idx, newColor) {
    if (!filaments[idx]) return;
    filaments[idx].color = newColor;
    renderFilamentStackUI();
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
}

function changeFilamentTD(idx, newTD) {
    if (!filaments[idx]) return;
    const parsed = parseFloat(newTD);
    filaments[idx].td = Number.isFinite(parsed) ? Math.max(0.2, Math.min(15.0, parsed)) : 2.0;
    updateColorMatchBadge();
    if (typeof renderOpticalMixingStrip === 'function') renderOpticalMixingStrip();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
}

function changeFilamentThreshold(idx, newPct) {
    if (!filaments[idx] || idx <= 0) return;
    let pct = (parseFloat(newPct) || 0) / 100.0;
    const minP = filaments[idx - 1].startPct + 0.03;
    const maxP = idx < filaments.length - 1 ? (filaments[idx + 1].startPct - 0.03) : 0.96;
    pct = Math.max(minP, Math.min(maxP, pct));
    // Snap cleanly onto physical slicer layer boundaries!
    const baseZ = getEffectiveRearBaseZ();
    const maxZ = getEffectiveMaxReliefZ();
    const span = Math.max(0.08, maxZ - baseZ);
    const snappedZ = quantizeHeightToSlicerLayer(baseZ + pct * span, config.layerHeight || 0.08, baseZ, maxZ);
    const snappedPct = Math.max(minP, Math.min(maxP, (snappedZ - baseZ) / span));
    filaments[idx].startPct = Math.round(snappedPct * 1000) / 1000;
    syncFilamentCardThresholdUI(idx);
    updateEqualizerBarInPlace();
    updateColorMatchBadge();
    if (typeof showSwapHeightLaserPlane === 'function') showSwapHeightLaserPlane(idx);
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
}

function addFilament() {
    if (filaments.length >= 16) return;
    const lastPct = filaments[filaments.length - 1].startPct;
    let newPct = Math.min(0.95, lastPct + 0.08);
    if (newPct <= lastPct + 0.02) {
        for (let i = 1; i < filaments.length; i++) {
            filaments[i].startPct = Math.round(filaments[i].startPct * 0.88 * 100) / 100;
        }
        newPct = 0.92;
    }
    filaments.push({
        id: Date.now(),
        name: currentLang === 'fr' ? `Couleur #${filaments.length + 1}` : `Color #${filaments.length + 1}`,
        color: '#e2e8f0',
        startPct: Math.round(newPct * 100) / 100,
        td: 4.5
    });
    renderFilamentStackUI();
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
}

function removeFilament(idx) {
    if (filaments.length <= 2 || idx <= 0 || idx >= filaments.length) return;
    if (filamentSlotBuffer) {
        for (let i = 0; i < filamentSlotBuffer.length; i++) {
            const s = filamentSlotBuffer[i];
            if (s === 255) continue;
            if (s === idx) filamentSlotBuffer[i] = Math.max(0, idx - 1);
            else if (s > idx) filamentSlotBuffer[i] = s - 1;
        }
    }
    filaments.splice(idx, 1);
    if (activeFilamentSlot >= filaments.length) activeFilamentSlot = filaments.length - 1;
    if (typeof isolatedFilamentSlot === 'number' && isolatedFilamentSlot >= filaments.length) isolatedFilamentSlot = -1;
    renderFilamentStackUI();
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
}

function assignEyedropperColor() {
    const targetSlot = Math.max(0, Math.min(filaments.length - 1, activeFilamentSlot));
    if (filaments[targetSlot]) filaments[targetSlot].color = eyedropperColor;
    renderFilamentStackUI();
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    if (typeof render2DEditorPreview === 'function' && centerViewMode === '2d') render2DEditorPreview();
    requestMeshUpdate();
    showToast(`${translations[currentLang]?.toastColorAssigned || 'Assigned'} → Slot #${targetSlot + 1} (${eyedropperColor})`);
}

// ==========================================
// 📋 SLICER CHEAT SHEET TABLE & M600 / AMS SWAP SCRIPT (100% EN/FR + EXACT NFC ROOF LAYER)
// ==========================================

function updateSlicerTable() {
    const tbody = document.getElementById('slicer-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    const isFr = currentLang === 'fr';
    const isFlat = (!config.topography || config.topography === 'flat');
    const metrics = computePrintMetrics();
    const perSlot = metrics.perSlot || [];

    filaments.forEach((fil, idx) => {
        const slotStats = perSlot[idx] || {};
        const { startZ, startLayer } = getSlotStartZAndLayer(idx);
        const startHeight = startZ.toFixed(2);
        const safeName = window.safeEscapeHtml(fil.name);
        const safeColor = /^#[0-9a-f]{6}$/i.test(String(fil.color || '')) ? fil.color : '#111827';
        const gText = slotStats.grams !== undefined ? `${slotStats.grams}g (${slotStats.pct}%)` : '—';
        const layerLabel = (!isFlat || config.colorMode === 'chromatic' || config.colorMode === 'cmyw')
            ? `AMS / MMU #${idx + 1}`
            : (idx === 0 ? (isFr ? 'Couche #1 (Début)' : 'Layer #1 (Start)') : `${isFr ? 'Couche' : 'Layer'} #${startLayer}`);

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>#${idx + 1}</strong></td>
            <td><span class="color-dot" style="background:${safeColor};"></span>${safeName}</td>
            <td>${(fil.td || 1.5).toFixed(1)} mm</td>
            <td><strong>${layerLabel}</strong></td>
            <td>${(!isFlat || config.colorMode === 'chromatic' || config.colorMode === 'cmyw') ? 'Multi-Body' : `${startHeight} mm`}</td>
            <td>${gText}</td>
        `;
        tbody.appendChild(tr);
    });

    const notesEl = document.getElementById('slicer-extra-notes');
    const amsBox = document.getElementById('slicer-ams-plan-box');
    const notes = [];
    if (!isFlat) {
        notes.push(`🌀 <strong>${isFr ? 'Lampe Courbée :' : 'Curved Lamp:'}</strong> ${isFr ? 'Imprimez debout sur l’axe Z avec une bordure (Brim) de 6mm. Les changements de couleur à plat ne s’appliquent pas.' : 'Print upright on the Z-axis with a 6mm outer brim. Flat-Z pauses are automatically skipped.'}`);
    }
    if (config.nfcPocket && isFlat) {
        const nfcRoofLayer = heightToLayerNumber(0.64, true) + 1;
        notes.push(`📡 <strong>${isFr ? 'Cavité NFC (Ø26×0.64mm) :' : 'NFC Cavity (Ø26×0.64mm):'}</strong> ${isFr ? `Insérez une pause à la couche #${nfcRoofLayer} (juste avant le toit) pour coller votre tag NFC 25mm.` : `Pause at Layer #${nfcRoofLayer} (roof bridge layer) to drop in your 25mm NFC tag — auto-injected into .3MF!`}`);
    }
    const amsPlan = computeFourSlotAmsPlan(perSlot);
    if (amsPlan.active) {
        const hdr = `<div style="font-weight:800;color:#fbbf24;margin-bottom:5px;">🔁 ${isFr
            ? `Planificateur Réutilisation 4 Baies AMS / AMS Lite (${amsPlan.totalColors} couleurs sur 1 seul AMS !)`
            : `4-Slot AMS / AMS Lite Auto-Reuse Planner (${amsPlan.totalColors} colors on 1 single 4-bay AMS!)`}</div>`;
        const amsHtmlLines = amsPlan.swaps.map(sw => {
            const cFrom = /^#[0-9a-f]{6}$/i.test(sw.fromColor || '') ? sw.fromColor : '#64748b';
            const cTo = /^#[0-9a-f]{6}$/i.test(sw.toColor || '') ? sw.toColor : '#38bdf8';
            const dot = (c) => `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${c};border:1px solid rgba(255,255,255,0.45);vertical-align:middle;margin:0 3px;"></span>`;
            return `<div style="margin-top:3px;">• <strong>AMS #${sw.amsBay}</strong>: ${isFr
                ? `Auto-Pause <code>M400 U1</code> avant couche #${sw.neededAtLayer} (fenêtre L#${sw.windowStartLayer}–L#${sw.windowEndLayer}) → remplacez ${dot(cFrom)}${window.safeEscapeHtml(sw.fromName)} par ${dot(cTo)}${window.safeEscapeHtml(sw.toName)}`
                : `Auto <code>M400 U1</code> pause before Layer #${sw.neededAtLayer} (safe window L#${sw.windowStartLayer}–L#${sw.windowEndLayer}) → swap ${dot(cFrom)}${window.safeEscapeHtml(sw.fromName)} to ${dot(cTo)}${window.safeEscapeHtml(sw.toName)}`}</div>`;
        });
        if (amsBox) {
            amsBox.style.display = 'block';
            amsBox.innerHTML = hdr + amsHtmlLines.join('');
        }
    } else if (amsBox) {
        if (isFlat && filaments.length > 4 && config.colorMode === 'chromatic') {
            amsBox.style.display = 'block';
            amsBox.innerHTML = `💡 <strong>${isFr ? 'Astuce AMS 4 Baies :' : '4-Bay AMS Tip:'}</strong> ${isFr
                ? `Vous avez ${filaments.length} couleurs en mode Chromatique. Passez en mode <strong>Relief Stratifié M600</strong> pour imprimer ${filaments.length} couleurs sur un seul AMS 4 baies avec pauses auto <code>M400 U1</code> et ~95 % moins de purge !`
                : `You have ${filaments.length} colors in Chromatic mode. Switch to <strong>Stratified M600</strong> mode to print all ${filaments.length} colors on a single 4-bay AMS with automatic <code>M400 U1</code> spool-reuse pauses and ~95% less flush!`}`;
        } else {
            amsBox.style.display = 'none';
        }
    }
    // Keep Crucial Slicer Settings dynamically synced with actual layerHeight & firstLayerHeight!
    const s1 = document.querySelector('#slicer-modal [data-i18n="setting1"]');
    const s2 = document.querySelector('#slicer-modal [data-i18n="setting2"]');
    const lhStr = (config.layerHeight || 0.08).toFixed(2);
    const flhStr = (config.firstLayerHeight || 0.20).toFixed(2);
    if (s1) s1.innerHTML = isFr ? `<strong>Hauteur de couche</strong> : ${lhStr} mm` : `<strong>Layer Height</strong>: ${lhStr} mm`;
    if (s2) s2.innerHTML = isFr ? `<strong>Première couche</strong> : ${flhStr} mm` : `<strong>First Layer Height</strong>: ${flhStr} mm`;
    if (notesEl) {
        notesEl.innerHTML = notes.join('<br>');
        notesEl.style.display = notes.length ? 'block' : 'none';
    }
}

function generateSlicerScriptText() {
    const m = computePrintMetrics();
    const firstH = (config.firstLayerHeight || 0.20).toFixed(2);
    const layerH = (config.layerHeight || 0.08).toFixed(2);
    const effMax = getEffectiveMaxReliefZ();
    const isFlat = (!config.topography || config.topography === 'flat');

    let txt = `============================================================\n`;
    txt += `STUDIOS-PRO OPTICAL FORGE v5.0 — UNIVERSAL SLICER SWAP GUIDE\n`;
    txt += `============================================================\n`;
    txt += `Mode: ${(config.colorMode || 'chromatic').toUpperCase()} | Optical Model: ${(config.opticalModel || 'kubelka_munk').toUpperCase()}\n`;
    txt += `Dimensions: ${config.width} x ${config.height} x ${effMax.toFixed(2)} mm (Topography: ${config.topography})\n`;
    txt += `Recommended Slicer Profile (Bambu Studio / OrcaSlicer / PrusaSlicer / Cura):\n`;
    txt += `  - Infill: 100% Rectilinear (CRITICAL for Kubelka-Munk optical accuracy)\n`;
    txt += `  - First Layer Height: ${firstH} mm\n`;
    txt += `  - Layer Height: ${layerH} mm\n`;
    txt += `  - Wall Loops: 1 | Top Shell Layers: 0 | Bottom Shell Layers: 1\n`;
    txt += `  - Total Layers: ${m.totalLayers} | Est. Weight: ~${m.totalGrams}g (${m.totalMeters}m)${m.flushGrams > 0 ? ` incl. ~${m.flushGrams}g flush` : ''}\n\n`;

    if (!isFlat) {
        txt += `CURVED LAMP NOTE:\n  - Stand vertically on build plate with 6mm outer brim. No flat-Z swaps.\n\n`;
    } else if (config.colorMode === 'cmyw') {
        txt += `CMYW 4-SLAB MULTI-BODY ASSIGNMENT:\n`;
        txt += `  - Extruder 1 -> CMYW_1_Cyan_Slab | Extruder 2 -> CMYW_2_Magenta_Slab\n`;
        txt += `  - Extruder 3 -> CMYW_3_Yellow_Slab | Extruder 4 -> CMYW_4_White_Relief\n\n`;
    } else {
        txt += `FILAMENT LAYER SWAP SCHEDULE:\n`;
        filaments.forEach((f, idx) => {
            const { startZ, startLayer } = getSlotStartZAndLayer(idx);
            if (idx === 0) {
                txt += `  [Slot 1] START Layer #1 (0.00 mm)  -> ${f.name} [${f.color}] (TD ${f.td}mm)\n`;
            } else {
                txt += `  [Slot ${idx + 1}] SWAP  Layer #${startLayer} (${startZ.toFixed(2)} mm) -> ${f.name} [${f.color}] (TD ${f.td}mm)  ; M600 / T${idx}\n`;
            }
        });
    }

    if (config.nfcPocket && isFlat) {
        const nfcRoofL = heightToLayerNumber(0.64, true) + 1;
        txt += `\nNFC TAG PAUSE (AUTO-INJECTED IN .3MF):\n  - Pause at Layer #${nfcRoofL} (roof bridge over 0.64mm pocket) to insert 25mm NFC tag.\n`;
    }

    const amsPlan = computeFourSlotAmsPlan(m.perSlot);
    if (amsPlan.active) {
        txt += `\n4-BAY AMS AUTO-PAUSE SCHEDULE (M400 U1 PRE-INJECTED IN .3MF FOR ${amsPlan.totalColors} COLORS):\n`;
        amsPlan.swaps.forEach(sw => {
            txt += `  - AMS Bay #${sw.amsBay}: Auto M400 U1 before Layer #${sw.neededAtLayer} -> swap "${sw.fromName}" to "${sw.toName}"\n`;
        });
    }
    return txt;
}

function downloadSlicerGcodeScript() {
    const txt = generateSlicerScriptText();
    downloadFileDirect(new Blob([txt], { type: 'text/plain;charset=utf-8' }), `StudiosPro_Swap_Guide_${Date.now()}.txt`);
    showToast(currentLang === 'fr' ? '📄 Guide de changement de couche téléchargé !' : '📄 Layer Swap Guide downloaded!');
}

function copySlicerGcodeScript() {
    const txt = generateSlicerScriptText();
    const fallback = () => {
        try {
            const ta = document.createElement('textarea');
            ta.value = txt;
            ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            showToast(translations[currentLang]?.toastCopied || 'Copied to clipboard!');
        } catch (_) {
            showToast(currentLang === 'fr' ? 'Presse-papiers indisponible.' : 'Clipboard API unavailable.');
        }
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(txt)
            .then(() => showToast(translations[currentLang]?.toastCopied || 'Copied to clipboard!'))
            .catch(fallback);
    } else {
        fallback();
    }
}

// ==========================================
// 🌈 LIVE OPTICAL MIXING STRIP + WORLD-FIRST PHYSICAL FILAMENT MIXING PALETTE WHEEL
// ==========================================

function renderOpticalMixingStrip() {
    const cv = document.getElementById('optical-mixing-canvas');
    if (!cv || !filaments || filaments.length === 0) return;
    const w = 360, h = 28;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext('2d');
    const baseZ = getEffectiveRearBaseZ();
    const maxZ = getEffectiveMaxReliefZ();
    const span = Math.max(0.08, maxZ - baseZ);
    const sortedTD = prepareSortedFilamentsForTD(filaments);
    const blend = (config.tdOpticalBlend !== undefined ? config.tdOpticalBlend : 65) / 100;

    for (let x = 0; x < w; x++) {
        const lum = x / Math.max(1, w - 1);
        const zVal = baseZ + lum * span;
        const [r, g, b] = computeBeerLambertTDColor(lum, zVal, baseZ, maxZ, sortedTD, blend, true);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, 0, 1, h);
    }

    ctx.font = '700 9px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'top';
    let opaqueWarningSlot = null;

    for (let i = 1; i < sortedTD.length; i++) {
        const f = sortedTD[i];
        const px = Math.round(Math.max(0.01, Math.min(0.99, f.startPct)) * w);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(px, 0, 1.5, h);
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(px + 2, 2, 24, 11);
        ctx.fillStyle = '#f8fafc';
        const { startLayer } = getSlotStartZAndLayer(f.origIdx);
        ctx.fillText(`L${startLayer}`, px + 4, 3);
        if (f.td <= 0.75 && !opaqueWarningSlot) opaqueWarningSlot = f.name;
    }

    const warnEl = document.getElementById('optical-mixing-warning');
    if (warnEl) {
        if (opaqueWarningSlot) {
            warnEl.style.display = 'block';
            warnEl.innerText = currentLang === 'fr'
                ? `⚠️ "${opaqueWarningSlot}" a un TD très bas (<0.8mm) : transition nette sans fondu.`
                : `⚠️ "${opaqueWarningSlot}" has very low TD (<0.8mm): sharp step with minimal optical blend.`;
        } else {
            warnEl.style.display = 'none';
        }
    }

    // WORLD-FIRST PHYSICAL FILAMENT MIXING PALETTE WHEEL (12 clickable optical mixed hues -> exact Z & slot!)
    const wheelBox = document.getElementById('physical-mixing-palette');
    if (wheelBox) {
        const swatches = [];
        const steps = 12;
        for (let k = 0; k < steps; k++) {
            const frac = k / (steps - 1);
            const zMm = baseZ + frac * span;
            const [r, g, b] = computeBeerLambertTDColor(frac, zMm, baseZ, maxZ, sortedTD, blend, true);
            const hex = rgbToHex(r, g, b);
            const layerNum = heightToLayerNumber(zMm, false);
            swatches.push(`<button type="button" class="mix-wheel-chip" title="L#${layerNum} (${zMm.toFixed(2)}mm) • ${hex.toUpperCase()}" style="background:${hex};" onclick="pickOpticalMixedSwatch(${frac.toFixed(3)}, '${hex}', ${layerNum})"></button>`);
        }
        wheelBox.innerHTML = swatches.join('');
    }
}

function pickOpticalMixedSwatch(normHeight, hexColor, layerNum) {
    eyedropperColor = hexColor.toUpperCase();
    const prevBox = document.getElementById('eyedropper-preview-color');
    const prevLbl = document.getElementById('eyedropper-hex-label');
    if (prevBox) prevBox.style.background = hexColor;
    if (prevLbl) prevLbl.innerText = hexColor.toUpperCase();
    // Pick matching filament slot & set active Z height target for 2D brush!
    for (let i = filaments.length - 1; i >= 0; i--) {
        if (normHeight >= (i === 0 ? 0 : filaments[i].startPct)) {
            activeFilamentSlot = i;
            break;
        }
    }
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    showToast(currentLang === 'fr'
        ? `🎨 Teinte Optique ${hexColor.toUpperCase()} sélectionnée (Couche #${layerNum}, Slot #${activeFilamentSlot + 1})`
        : `🎨 Optical Mixed Tone ${hexColor.toUpperCase()} selected (Layer #${layerNum}, Slot #${activeFilamentSlot + 1})`);
}

// ==========================================
// 🔬 LIVE 3D CROSS-SECTION / CUTAWAY INSPECTOR (STRATIFIED + CHROMATIC + CMYW + CURVED!)
// ==========================================

function toggleCrossSectionInspector(forceVal) {
    config.crossSectionActive = (typeof forceVal === 'boolean') ? forceVal : !config.crossSectionActive;
    const btn = document.getElementById('btn-cross-section');
    if (btn) btn.classList.toggle('active', config.crossSectionActive);
    const hud = document.getElementById('cross-section-hud');
    if (hud) hud.style.display = config.crossSectionActive ? 'flex' : 'none';
    syncCrossSectionCutaway();
    if (config.crossSectionActive) {
        renderCrossSectionProfileCanvas();
        showToast(currentLang === 'fr'
            ? '🔬 Coupe 3D transversale activée (glissez le curseur pour inspecter les couches !)'
            : '🔬 Live 3D Cross-Section Inspector ON (drag slider to inspect filament layers!)');
    }
}

function setCrossSectionAxis(axis) {
    config.crossSectionAxis = (axis === 'x') ? 'x' : 'y';
    const bx = document.getElementById('btn-cs-axis-x');
    const by = document.getElementById('btn-cs-axis-y');
    if (bx) bx.classList.toggle('active', config.crossSectionAxis === 'x');
    if (by) by.classList.toggle('active', config.crossSectionAxis === 'y');
    syncCrossSectionCutaway();
    if (config.crossSectionActive) renderCrossSectionProfileCanvas();
}

function updateCrossSectionPos(pct) {
    config.crossSectionPos = Math.max(5, Math.min(95, parseInt(pct, 10) || 50));
    const v = document.getElementById('val-cs-pos');
    if (v) v.innerText = config.crossSectionPos + '%';
    syncCrossSectionCutaway();
    if (config.crossSectionActive) renderCrossSectionProfileCanvas();
}

function syncCrossSectionCutaway() {
    if (!crossSectionClipPlane) return;
    if (crossSectionLineMesh && scene) {
        scene.remove(crossSectionLineMesh);
        if (crossSectionLineMesh.geometry) crossSectionLineMesh.geometry.dispose();
        if (crossSectionLineMesh.material) crossSectionLineMesh.material.dispose();
        crossSectionLineMesh = null;
    }

    if (!config.crossSectionActive) {
        crossSectionClipPlane.normal.set(0, -1, 0);
        crossSectionClipPlane.constant = 10000;
        syncSceneClippingPlanes();
        requestRender3D(2);
        return;
    }

    const w = Math.max(20, config.width || 140);
    const h = Math.max(20, config.height || 140);
    const maxZ = getEffectiveMaxReliefZ();
    const frac = (config.crossSectionPos || 50) / 100;
    const isCurved = config.topography && config.topography !== 'flat';
    const xExtent = isCurved ? Math.max(24, (w / Math.PI) * 2.2) : w;

    if (config.crossSectionAxis === 'x') {
        const cutX = -xExtent * 0.5 + frac * xExtent;
        crossSectionClipPlane.normal.set(-1, 0, 0);
        crossSectionClipPlane.constant = cutX;
        if (scene && typeof THREE !== 'undefined') {
            const g = new THREE.PlaneGeometry(0.9, h + 14);
            const m = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
            crossSectionLineMesh = new THREE.Mesh(g, m);
            crossSectionLineMesh.position.set(cutX, 0, isCurved ? (xExtent * 0.5 + 4) : (maxZ + 0.6));
            scene.add(crossSectionLineMesh);
        }
    } else {
        const cutY = h * 0.5 - frac * h;
        crossSectionClipPlane.normal.set(0, 1, 0);
        crossSectionClipPlane.constant = -cutY;
        if (scene && typeof THREE !== 'undefined') {
            const g = new THREE.PlaneGeometry(xExtent + 14, 0.9);
            const m = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
            crossSectionLineMesh = new THREE.Mesh(g, m);
            crossSectionLineMesh.position.set(0, cutY, isCurved ? (xExtent * 0.5 + 4) : (maxZ + 0.6));
            scene.add(crossSectionLineMesh);
        }
    }
    syncSceneClippingPlanes();
    requestRender3D(2);
}

function renderCrossSectionProfileCanvas() {
    const cv = document.getElementById('cross-section-canvas');
    if (!cv || !reliefMesh || !reliefMesh.geometry || !reliefMesh.geometry.userData) return;
    const ud = reliefMesh.geometry.userData;
    const { gridCols: cols, gridRows: rows, topZArr, botZArr, voidArr, chosenSlotArr, w, h, baseZ, maxReliefZ } = ud;
    if (!topZArr || !botZArr || !cols || !rows) return;

    const cw = 360, ch = 128;
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, cw, ch);

    const padL = 38, padR = 10, padT = 16, padB = 20;
    const plotW = cw - padL - padR;
    const plotH = ch - padT - padB;
    const zCeil = Math.max(maxReliefZ + 0.3, 2.8);
    const zToY = (z) => padT + plotH - (Math.max(0, Math.min(zCeil, z)) / zCeil) * plotH;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.font = '600 9px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let s = 0; s <= 4; s++) {
        const zTick = (s / 4) * zCeil;
        const y = zToY(zTick);
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(cw - padR, y); ctx.stroke();
        ctx.fillText(zTick.toFixed(1) + 'mm', padL - 4, y);
    }

    const sortedTD = prepareSortedFilamentsForTD(filaments);
    const frac = (config.crossSectionPos || 50) / 100;
    const isX = (config.crossSectionAxis === 'x');
    const fixedIdx = isX ? Math.min(cols - 1, Math.max(0, Math.round(frac * (cols - 1)))) : Math.min(rows - 1, Math.max(0, Math.round(frac * (rows - 1))));
    const sampleCount = isX ? rows : cols;
    const baseHex0 = (filaments[0] && filaments[0].color) ? filaments[0].color : '#111827';

    let minZFound = Infinity, maxZFound = 0, cavitySeen = false;

    for (let sx = 0; sx < plotW; sx++) {
        const k = Math.min(sampleCount - 1, Math.floor((sx / Math.max(1, plotW - 1)) * sampleCount));
        const pIdx = isX ? (k * cols + fixedIdx) : (fixedIdx * cols + k);
        if (voidArr && voidArr[pIdx]) continue;
        const tZ = topZArr[pIdx];
        const bZ = botZArr[pIdx];
        if (tZ < minZFound) minZFound = tZ;
        if (tZ > maxZFound) maxZFound = tZ;
        if (bZ > 0.08) cavitySeen = true;

        if (config.colorMode === 'chromatic' && chosenSlotArr) {
            // Render TRUE Chromatic Baseplate (Slot 0) + Vertical Color Column (Chosen Slot)!
            const colHex = (filaments[chosenSlotArr[pIdx]] && filaments[chosenSlotArr[pIdx]].color) || baseHex0;
            if (config.savePoopMode !== false && baseZ > bZ + 0.01) {
                const yBaseTop = zToY(Math.min(tZ, baseZ));
                const yBaseBot = zToY(bZ);
                ctx.fillStyle = baseHex0;
                ctx.fillRect(padL + sx, yBaseTop, 1.2, Math.max(1, yBaseBot - yBaseTop));
                if (tZ > baseZ + 0.01) {
                    ctx.fillStyle = colHex;
                    ctx.fillRect(padL + sx, zToY(tZ), 1.2, Math.max(1, yBaseTop - zToY(tZ)));
                }
            } else {
                ctx.fillStyle = colHex;
                ctx.fillRect(padL + sx, zToY(tZ), 1.2, Math.max(1, zToY(bZ) - zToY(tZ)));
            }
        } else if (config.colorMode === 'cmyw') {
            // Render 4 stacked CMYW translucent lithophane slabs!
            const cmywCols = ['#0096d6', '#e5007d', '#ffe600', '#ffffff'];
            const band = Math.max(0.08, (Math.min(baseZ, tZ) - bZ) / 3);
            const zEnds = [bZ + band, bZ + band * 2, Math.min(tZ, baseZ), tZ];
            let prev = bZ;
            for (let s = 0; s < 4; s++) {
                if (zEnds[s] > prev + 0.005) {
                    ctx.fillStyle = cmywCols[s];
                    ctx.fillRect(padL + sx, zToY(zEnds[s]), 1.2, Math.max(1, zToY(prev) - zToY(zEnds[s])));
                    prev = zEnds[s];
                }
            }
        } else {
            // Stratified physical swap planes
            for (let fi = 0; fi < sortedTD.length; fi++) {
                const sZ = fi === 0 ? 0.0 : getSlotStartZAndLayer(sortedTD[fi].origIdx).startZ;
                const eZ = (fi + 1 < sortedTD.length) ? getSlotStartZAndLayer(sortedTD[fi + 1].origIdx).startZ : (maxReliefZ + 1.0);
                const segBot = Math.max(bZ, sZ);
                const segTop = Math.min(tZ, eZ);
                if (segTop > segBot + 0.005) {
                    const yTop = zToY(segTop);
                    const yBot = zToY(segBot);
                    ctx.fillStyle = sortedTD[fi].color;
                    ctx.fillRect(padL + sx, yTop, 1.2, Math.max(1, yBot - yTop));
                }
            }
        }
        if (bZ > 0.05) {
            ctx.fillStyle = 'rgba(245, 158, 11, 0.38)';
            ctx.fillRect(padL + sx, zToY(bZ), 1.2, Math.max(1, zToY(0) - zToY(bZ)));
        }
    }

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(padL, zToY(0)); ctx.lineTo(cw - padR, zToY(0)); ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    const spanMm = isX ? h : w;
    const cutMm = (frac * (isX ? w : h)).toFixed(1);
    const infoEl = document.getElementById('cs-metrics-text');
    const summaryStr = `${isX ? 'X' : 'Y'}=${cutMm}mm • Z: ${isFinite(minZFound) ? minZFound.toFixed(2) : '0.00'}–${maxZFound.toFixed(2)}mm • Base ${baseZ.toFixed(2)}mm${cavitySeen ? ' • 🕳️ Cavity' : ''}`;
    ctx.fillText(`0 mm`, padL, ch - 8);
    ctx.textAlign = 'right';
    ctx.fillText(`${spanMm.toFixed(0)} mm`, cw - padR, ch - 8);
    if (infoEl) infoEl.innerText = summaryStr;
}

// ==========================================
// 🖨️ VIRTUAL PRINT-BED FIT VISUALIZER (CURVED + STAND + EYELET + 90° + ENDER 3 + TRIPTYCH!)
// ==========================================

const PRINT_BED_PRESETS = {
    bambu_180:    { name: 'Bambu A1 Mini', w: 180, h: 180, zMax: 180 },
    ender_3:      { name: 'Ender 3 / V3 / Neptune', w: 220, h: 220, zMax: 250 },
    prusa_mk4:    { name: 'Prusa MK4 / Core One', w: 250, h: 220, zMax: 220 },
    bambu_256:    { name: 'Bambu X1C / P1S / A1', w: 256, h: 256, zMax: 256 },
    creality_300: { name: 'Creality K1 Max / 300', w: 300, h: 300, zMax: 300 }
};

function getPlaqueFootprintWithFrame() {
    const topo = config.topography || 'flat';
    const wMm = Number(config.width) || 140;
    const hMm = Number(config.height) || 140;
    const effMaxZ = getEffectiveMaxReliefZ();

    if (topo !== 'flat') {
        // Curved lamps stand vertically on Z-axis -> footprint on bed is curved XY chord/diameter & height is Z!
        let xyW = wMm / Math.PI + effMaxZ * 2;
        let xyD = xyW;
        if (topo === 'arc') {
            const theta = Math.PI * 0.44;
            const R = wMm / theta;
            xyW = 2 * (R + effMaxZ) * Math.sin(theta * 0.5);
            xyD = (R + effMaxZ) * (1 - Math.cos(theta * 0.5)) + effMaxZ;
        } else if (topo === 'half_cyl') {
            const R = wMm / Math.PI;
            xyW = 2 * (R + effMaxZ);
            xyD = R + effMaxZ;
        }
        return { totalW: xyW, totalH: xyD, totalZ: hMm, isCurved: true };
    }

    let fw = 0;
    if (config.frameStyle === 'thin') fw = 2.5;
    else if (config.frameStyle === 'bevel') fw = 5.0;
    else if (config.frameStyle === 'deep') fw = 8.0;

    // Triptych prints 1 panel at a time on the bed!
    const singleW = config.triptychPreview ? (wMm / 3) : wMm;
    const standExtraW = (!config.triptychPreview && config.mounting === 'stand') ? 70 : 0;
    const eyeletExtraH = (!config.triptychPreview && config.mounting === 'hole') ? 9.0 : 0;
    return {
        totalW: singleW + fw * 2 + standExtraW,
        totalH: hMm + fw * 2 + eyeletExtraH,
        totalZ: effMaxZ + (config.frameStyle === 'deep' ? 3 : 1),
        isCurved: false
    };
}

function evaluateActivePrintBedFit() {
    const bed = PRINT_BED_PRESETS[config.printBedPreset] || PRINT_BED_PRESETS.bambu_256;
    const fp = getPlaqueFootprintWithFrame();
    const zOk = fp.totalZ <= (bed.zMax || 220) - 2;
    const fitsDirect = (fp.totalW <= bed.w - 4) && (fp.totalH <= bed.h - 4) && zOk;
    const fitsRot90 = (fp.totalH <= bed.w - 4) && (fp.totalW <= bed.h - 4) && zOk;
    const fits = fitsDirect || fitsRot90;
    const detail = fp.isCurved
        ? `${Math.round(fp.totalW)}×${Math.round(fp.totalH)}×Z${Math.round(fp.totalZ)}mm / ${bed.name}`
        : `${Math.round(fp.totalW)}×${Math.round(fp.totalH)}mm${(!fitsDirect && fitsRot90) ? ' (↻90°)' : ''} / ${bed.w}×${bed.h}mm`;
    return { bed, fp, fits, fitsDirect, fitsRot90, zOk, detail };
}

function syncPrintBedUI() {
    const on = !!config.showPrintBed;
    const btn = document.getElementById('btn-toggle-printbed');
    if (btn) btn.classList.toggle('active', on);
    const bar = document.getElementById('printbed-bar');
    if (bar) bar.style.display = on ? 'flex' : 'none';
    const sel = document.getElementById('select-printbed-preset');
    if (sel) sel.value = config.printBedPreset || 'bambu_256';
    updatePrintBedFitBadge();
}

function updatePrintBedFitBadge() {
    const badge = document.getElementById('badge-printbed-fit');
    const fitBtn = document.getElementById('btn-fit-to-bed');
    const res = evaluateActivePrintBedFit();
    if (badge) {
        if (res.fits) {
            badge.innerText = currentLang === 'fr' ? `✅ Tient (${res.detail})` : `✅ Fits (${res.detail})`;
            badge.style.color = '#34d399';
            badge.style.borderColor = 'rgba(16,185,129,0.45)';
        } else {
            badge.innerText = currentLang === 'fr' ? `⚠️ Trop grand (${res.detail})` : `⚠️ Exceeds Bed (${res.detail})`;
            badge.style.color = '#fca5a5';
            badge.style.borderColor = 'rgba(239,68,68,0.65)';
        }
    }
    if (fitBtn) fitBtn.style.display = res.fits ? 'none' : 'inline-flex';
}

function togglePrintBedVisualizer(forceVal) {
    config.showPrintBed = (typeof forceVal === 'boolean') ? forceVal : !config.showPrintBed;
    syncPrintBedUI();
    buildPrintBedVisualMesh();
    showToast(config.showPrintBed
        ? (currentLang === 'fr' ? '🖨️ Plateau imprimante 3D affiché' : '🖨️ Virtual 3D Print Bed ON')
        : (currentLang === 'fr' ? 'Plateau 3D masqué' : 'Virtual 3D Print Bed OFF'));
}

function setPrintBedPreset(presetId) {
    config.printBedPreset = PRINT_BED_PRESETS[presetId] ? presetId : 'bambu_256';
    syncPrintBedUI();
    buildPrintBedVisualMesh();
}

function fitModelToActivePrintBed() {
    const bed = PRINT_BED_PRESETS[config.printBedPreset] || PRINT_BED_PRESETS.bambu_256;
    const isCurved = config.topography && config.topography !== 'flat';
    if (isCurved) {
        const maxH = Math.max(40, (bed.zMax || 180) - 10);
        const maxCirc = Math.floor((Math.min(bed.w, bed.h) - 14) * Math.PI);
        if (config.height > maxH) config.height = maxH;
        if (config.width > maxCirc) config.width = maxCirc;
    } else {
        const fw = config.frameStyle === 'deep' ? 8 : (config.frameStyle === 'bevel' ? 5 : (config.frameStyle === 'thin' ? 2.5 : 0));
        const standExtra = (!config.triptychPreview && config.mounting === 'stand') ? 70 : 0;
        const eyeletExtra = (!config.triptychPreview && config.mounting === 'hole') ? 9 : 0;
        const availW = Math.max(40, (bed.w - fw * 2 - 12 - standExtra) * (config.triptychPreview ? 3 : 1));
        const availH = Math.max(40, bed.h - fw * 2 - 12 - eyeletExtra);
        const scale = Math.min(availW / Math.max(1, config.width), availH / Math.max(1, config.height));
        if (scale < 1.0) {
            config.width = Math.max(40, Math.floor(config.width * scale));
            config.height = Math.max(40, Math.floor(config.height * scale));
        }
    }
    const inW = document.getElementById('input-width');
    const inH = document.getElementById('input-height');
    if (inW) inW.value = config.width;
    if (inH) inH.value = config.height;
    updateDimensions('width');
    showToast(currentLang === 'fr'
        ? `✅ Ajusté au plateau ${bed.name} (${config.width}×${config.height}mm) !`
        : `✅ Scaled to fit ${bed.name} (${config.width}×${config.height}mm)!`);
}

function buildPrintBedVisualMesh() {
    if (!scene || typeof THREE === 'undefined') return;
    if (printBedGroup) {
        scene.remove(printBedGroup);
        printBedGroup.traverse(o => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) {
                if (o.material.map) o.material.map.dispose();
                o.material.dispose();
            }
        });
        printBedGroup = null;
    }
    updatePrintBedFitBadge();
    if (!config.showPrintBed) { requestRender3D(2); return; }

    const { bed, fits } = evaluateActivePrintBedFit();
    const texSize = 512;
    const cv = document.createElement('canvas');
    cv.width = texSize; cv.height = texSize;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#0c1220';
    ctx.fillRect(0, 0, texSize, texSize);

    // Centered symmetrical 10mm minor & 50mm major PEI gridlines!
    const pxPerMmX = texSize / bed.w;
    const pxPerMmY = texSize / bed.h;
    const cx = texSize * 0.5, cy = texSize * 0.5;
    for (let dx = 0; dx <= bed.w * 0.5; dx += 10) {
        const major = (dx % 50 === 0);
        ctx.strokeStyle = major ? 'rgba(56, 189, 248, 0.28)' : 'rgba(148, 163, 184, 0.10)';
        ctx.lineWidth = major ? 1.5 : 0.8;
        const ox = dx * pxPerMmX;
        ctx.beginPath(); ctx.moveTo(cx + ox, 0); ctx.lineTo(cx + ox, texSize); ctx.stroke();
        if (dx > 0) { ctx.beginPath(); ctx.moveTo(cx - ox, 0); ctx.lineTo(cx - ox, texSize); ctx.stroke(); }
    }
    for (let dy = 0; dy <= bed.h * 0.5; dy += 10) {
        const major = (dy % 50 === 0);
        ctx.strokeStyle = major ? 'rgba(56, 189, 248, 0.28)' : 'rgba(148, 163, 184, 0.10)';
        ctx.lineWidth = major ? 1.5 : 0.8;
        const oy = dy * pxPerMmY;
        ctx.beginPath(); ctx.moveTo(0, cy + oy); ctx.lineTo(texSize, cy + oy); ctx.stroke();
        if (dy > 0) { ctx.beginPath(); ctx.moveTo(0, cy - oy); ctx.lineTo(texSize, cy - oy); ctx.stroke(); }
    }

    ctx.strokeStyle = fits ? '#10b981' : '#ef4444';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, texSize - 6, texSize - 6);

    ctx.fillStyle = fits ? '#6ee7b7' : '#fca5a5';
    ctx.font = 'bold 18px Outfit, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${bed.name}  •  ${bed.w}×${bed.h} mm`, 16, texSize - 16);

    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;

    printBedGroup = new THREE.Group();
    const plateGeo = new THREE.PlaneGeometry(bed.w, bed.h);
    const plateMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
    const plateMesh = new THREE.Mesh(plateGeo, plateMat);
    const isCurved = config.topography && config.topography !== 'flat';
    if (isCurved) {
        plateMesh.rotation.x = -Math.PI * 0.5;
        plateMesh.position.set(0, -(config.height || 140) * 0.5 - 0.5, 0);
    } else {
        plateMesh.position.set(0, 0, -0.35);
    }
    printBedGroup.add(plateMesh);
    scene.add(printBedGroup);
    requestRender3D(2);
}

// ==========================================
// ✍️ BACKSIDE EMBOSSED SIGNATURE & EDITION NUMBER
// ==========================================

function rebuildBacksideSignatureMask() {
    if (!config.backsideSignatureEnabled) {
        backsideSigMaskCache = null;
        return;
    }
    const line1 = String(config.backsideSignatureText || '').trim();
    const line2 = String(config.backsideEditionText || '').trim();
    if (!line1 && !line2) {
        backsideSigMaskCache = null;
        return;
    }

    const mw = 420, mh = 128;
    const cv = document.createElement('canvas');
    cv.width = mw; cv.height = mh;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, mw, mh);

    ctx.save();
    ctx.translate(mw, 0);
    ctx.scale(-1, 1);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (line1 && line2) {
        ctx.font = '800 34px Outfit, sans-serif';
        ctx.fillText(line1.slice(0, 32), mw * 0.5, mh * 0.34, mw - 24);
        ctx.font = '700 24px Inter, sans-serif';
        ctx.fillText(line2.slice(0, 36), mw * 0.5, mh * 0.72, mw - 24);
    } else {
        ctx.font = '800 38px Outfit, sans-serif';
        ctx.fillText((line1 || line2).slice(0, 34), mw * 0.5, mh * 0.5, mw - 24);
    }
    ctx.restore();

    const imgData = ctx.getImageData(0, 0, mw, mh).data;
    const mask = new Uint8Array(mw * mh);
    for (let i = 0; i < mw * mh; i++) mask[i] = imgData[i * 4] > 110 ? 1 : 0;
    cv.width = 0; cv.height = 0;
    backsideSigMaskCache = { w: mw, h: mh, data: mask };
}

function syncBacksideSignatureUI() {
    const chk = document.getElementById('chk-backside-sig');
    const wrap = document.getElementById('backside-sig-fields');
    const t1 = document.getElementById('input-backside-sig');
    const t2 = document.getElementById('input-backside-edition');
    const dep = document.getElementById('select-backside-depth');
    if (chk) chk.checked = !!config.backsideSignatureEnabled;
    if (wrap) wrap.style.display = config.backsideSignatureEnabled ? 'block' : 'none';
    if (t1) t1.value = config.backsideSignatureText || '';
    if (t2) t2.value = config.backsideEditionText || '';
    if (dep) dep.value = String(config.backsideSignatureDepth || 0.28);
}

function updateBacksideSignature() {
    const chk = document.getElementById('chk-backside-sig');
    const t1 = document.getElementById('input-backside-sig');
    const t2 = document.getElementById('input-backside-edition');
    const dep = document.getElementById('select-backside-depth');
    if (chk) config.backsideSignatureEnabled = chk.checked;
    if (t1) config.backsideSignatureText = t1.value || '';
    if (t2) config.backsideEditionText = t2.value || '';
    if (dep) config.backsideSignatureDepth = parseFloat(dep.value) || 0.28;
    if (config.backsideSignatureEnabled && !config.backsideSignatureText && !config.backsideEditionText) {
        config.backsideSignatureText = 'STUDIOS-PRO ART';
        config.backsideEditionText = 'Edition 1/10';
    }
    syncBacksideSignatureUI();
    rebuildBacksideSignatureMask();
    renderFilamentStackUI();
    requestMeshUpdate();
}

function previewBacksideCamera() {
    if (!camera || !controls) return;
    camera.up.set(0, 1, 0);
    camera.position.set(0, -35, -245);
    controls.target.set(0, 0, 0);
    camera.lookAt(0, 0, 0);
    controls.update();
    requestRender3D(6);
    showToast(currentLang === 'fr' ? '🔄 Vue arrière (signature gravée Z=0.00mm)' : '🔄 Rear View (backside engraving on Z=0.00mm)');
}

// ==========================================
// 🖼️ 3-PANEL WALL TRIPTYCH PREVIEW CONTROLS
// ==========================================

function syncTriptychUI() {
    const chk = document.getElementById('chk-triptych-preview');
    const wrap = document.getElementById('triptych-controls-wrap');
    const sl = document.getElementById('slider-triptych-gap');
    const vl = document.getElementById('val-triptych-gap');
    if (chk) chk.checked = !!config.triptychPreview;
    if (wrap) wrap.style.display = config.triptychPreview ? 'block' : 'none';
    if (sl) sl.value = config.triptychGapMm || 20;
    if (vl) vl.innerText = (config.triptychGapMm || 20) + ' mm';
}

function toggleTriptychPreview(forceVal) {
    config.triptychPreview = (typeof forceVal === 'boolean') ? forceVal : !config.triptychPreview;
    if (config.triptychPreview && config.topography !== 'flat') {
        config.topography = 'flat';
        const el = document.getElementById('select-topography');
        if (el) el.value = 'flat';
    }
    syncTriptychUI();
    requestMeshUpdate();
    showToast(config.triptychPreview
        ? (currentLang === 'fr' ? '🖼️ Aperçu Triptyque 3 Panneaux activé !' : '🖼️ 3-Panel Wall Triptych Preview ON!')
        : (currentLang === 'fr' ? 'Aperçu Triptyque désactivé' : '3-Panel Triptych Preview OFF'));
}

function updateTriptychGap(val) {
    config.triptychGapMm = Math.max(10, Math.min(40, parseInt(val, 10) || 20));
    syncTriptychUI();
    requestMeshUpdate();
}

// ==========================================
// 💰 ETSY PRO MULTI-CURRENCY & REAL PLATFORM FEE CALCULATOR
// ==========================================

function openCostCalculatorModal() {
    if (typeof closeAllModals === 'function') closeAllModals();
    const modal = document.getElementById('cost-modal');
    if (modal) modal.style.display = 'flex';
    const mapIn = {
        'cost-select-currency': config.currency || 'USD',
        'cost-input-spool': config.costPerKg ?? 24,
        'cost-input-kwh': config.electricityRateKwh ?? 0.18,
        'cost-input-watts': config.printerWatts ?? 120,
        'cost-input-pack': config.packagingCost ?? 2.50,
        'cost-input-hardware': config.hardwareCost ?? 0.00,
        'cost-input-wear': config.printerWearPerHr ?? 0.45,
        'cost-input-scrap': config.scrapRatePct ?? 5,
        'cost-input-fee': config.etsyFeePct ?? 9.5,
        'cost-input-margin': config.profitMarginPct ?? 180
    };
    Object.entries(mapIn).forEach(([id, v]) => {
        const el = document.getElementById(id);
        if (el) el.value = v;
    });
    const offChk = document.getElementById('cost-chk-offsite-ads');
    if (offChk) offChk.checked = !!config.etsyOffsiteAds;
    updateCostCalculatorUI();
}

function updateCostCalculatorUI() {
    const readF = (id, fb) => { const e = document.getElementById(id); const v = e ? parseFloat(e.value) : NaN; return Number.isFinite(v) ? v : fb; };
    const prevCur = config.currency || 'USD';
    const curSel = document.getElementById('cost-select-currency');
    if (curSel && CURRENCY_META[curSel.value] && curSel.value !== prevCur) {
        const prevRate = (CURRENCY_META[prevCur] || CURRENCY_META.USD).rate || 1.0;
        const nextRate = CURRENCY_META[curSel.value].rate || 1.0;
        const ratio = nextRate / prevRate;
        const scaleInput = (id, decimals = 2) => {
            const el = document.getElementById(id);
            if (!el) return;
            const v = parseFloat(el.value);
            if (Number.isFinite(v)) el.value = (v * ratio).toFixed(decimals);
        };
        scaleInput('cost-input-spool', 2);
        scaleInput('cost-input-kwh', 2);
        scaleInput('cost-input-pack', 2);
        scaleInput('cost-input-hardware', 2);
        scaleInput('cost-input-wear', 2);
        config.etsyFixedFee = Math.round(((config.etsyFixedFee ?? 0.45) * ratio) * 100) / 100;
        config.currency = curSel.value;
    } else if (curSel && CURRENCY_META[curSel.value]) {
        config.currency = curSel.value;
    }

    config.costPerKg = Math.max(1, Math.min(500, readF('cost-input-spool', config.costPerKg ?? 24)));
    config.electricityRateKwh = Math.max(0, Math.min(5, readF('cost-input-kwh', config.electricityRateKwh ?? 0.18)));
    config.printerWatts = Math.max(0, Math.min(1500, readF('cost-input-watts', config.printerWatts ?? 120)));
    config.packagingCost = Math.max(0, Math.min(200, readF('cost-input-pack', config.packagingCost ?? 2.5)));
    config.hardwareCost = Math.max(0, Math.min(100, readF('cost-input-hardware', config.hardwareCost ?? 0.0)));
    config.printerWearPerHr = Math.max(0, Math.min(20, readF('cost-input-wear', config.printerWearPerHr ?? 0.45)));
    config.scrapRatePct = Math.max(0, Math.min(50, readF('cost-input-scrap', config.scrapRatePct ?? 5)));
    config.etsyFeePct = Math.max(0, Math.min(45, readF('cost-input-fee', config.etsyFeePct ?? 9.5)));
    config.profitMarginPct = Math.max(0, Math.min(800, readF('cost-input-margin', config.profitMarginPct ?? 180)));
    const offChk = document.getElementById('cost-chk-offsite-ads');
    if (offChk) config.etsyOffsiteAds = offChk.checked;

    const sym = getCurrencySymbol();
    const curRate = (CURRENCY_META[config.currency || 'USD'] || CURRENCY_META.USD).rate || 1.0;
    _cachedMetricsFrameId = -1;
    const m = computePrintMetrics();
    const filamentCost = (m.totalGrams / 1000) * config.costPerKg;
    const printHours = m.estMinutes / 60;
    const powerCost = (config.printerWatts / 1000) * printHours * config.electricityRateKwh;
    const wearCost = printHours * (config.printerWearPerHr ?? 0);
    const baseMaterialPower = (filamentCost + powerCost + wearCost) * (1 + (config.scrapRatePct ?? 0) / 100);
    const prodCost = baseMaterialPower + (config.packagingCost ?? 0) + (config.hardwareCost ?? 0);

    // Real Etsy Seller Fees: Transaction + Payment Processing % + Optional 15% Offsite Ads + fixed listing/payment fee!
    const effFeePct = config.etsyFeePct + (config.etsyOffsiteAds ? 15.0 : 0);
    const feeRate = effFeePct / 100;
    const fixedFee = Number(config.etsyFixedFee !== undefined ? config.etsyFixedFee : (0.45 * curRate));
    const targetNetMultiplier = 1 + (config.profitMarginPct / 100);
    const recommendedPrice = Math.max(prodCost + 3 * curRate, (prodCost * targetNetMultiplier + fixedFee) / Math.max(0.25, 1 - feeRate));
    const platformFees = recommendedPrice * feeRate + fixedFee;
    const netProfit = recommendedPrice - prodCost - platformFees;

    const flushWord = currentLang === 'fr' ? 'purge' : 'flush';
    const setTxt = (id, t) => { const e = document.getElementById(id); if (e) e.innerText = t; };
    setTxt('cost-val-filament', `${sym}${filamentCost.toFixed(2)} (${m.totalGrams}g${m.flushGrams > 0 ? `, +${m.flushGrams}g ${flushWord}` : ''})`);
    setTxt('cost-val-power', `${sym}${(powerCost + wearCost).toFixed(2)} (${m.timeStr})`);
    setTxt('cost-val-total', `${sym}${prodCost.toFixed(2)}`);
    setTxt('cost-val-fees', `${sym}${platformFees.toFixed(2)} (${effFeePct.toFixed(1)}% + ${sym}${fixedFee.toFixed(2)})`);
    setTxt('cost-val-retail', `${sym}${recommendedPrice.toFixed(2)}`);
    setTxt('cost-val-profit', `+${sym}${netProfit.toFixed(2)}`);

    const tbody = document.getElementById('cost-spool-tbody');
    if (tbody) {
        tbody.innerHTML = '';
        (m.perSlot || []).forEach((s) => {
            const cSlot = (s.grams / 1000) * config.costPerKg;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${window.safeEscapeHtml(s.color)};margin-right:6px;vertical-align:middle;border:1px solid rgba(255,255,255,0.3);"></span>${window.safeEscapeHtml(s.name)}</td>
                <td>${s.grams.toFixed(1)} g (${s.pct}%)</td>
                <td style="color:#6ee7b7;font-weight:700;">${sym}${cSlot.toFixed(2)}</td>
            `;
            tbody.appendChild(tr);
        });
    }
    updateHUD();
}

function copyCostBreakdownText() {
    const isFr = currentLang === 'fr';
    const prod = document.getElementById('cost-val-total')?.innerText || '';
    const retail = document.getElementById('cost-val-retail')?.innerText || '';
    const profit = document.getElementById('cost-val-profit')?.innerText || '';
    const m = computePrintMetrics();
    const effMax = getEffectiveMaxReliefZ().toFixed(2);
    const txt = isFr
        ? `Devis Studios-Pro (${config.width}×${config.height}×${effMax}mm)\nPoids : ${m.totalGrams}g PLA (dont ${m.flushGrams}g purge) | Temps Est. : ${m.timeStr}\nCoût de Production : ${prod}\nPrix de Vente Conseillé : ${retail}\nMarge Nette Estimée : ${profit}`
        : `Studios-Pro Print Quote (${config.width}×${config.height}×${effMax}mm)\nWeight: ${m.totalGrams}g PLA (incl. ${m.flushGrams}g flush) | Est. Time: ${m.timeStr}\nProduction Cost: ${prod}\nRecommended Retail Price: ${retail}\nEstimated Net Profit: ${profit}`;

    const fallback = () => {
        try {
            const ta = document.createElement('textarea');
            ta.value = txt;
            ta.style.cssText = 'position:fixed;opacity:0;';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            showToast(translations[currentLang]?.toastCopied || 'Copied!');
        } catch (_) {}
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => showToast(translations[currentLang]?.toastCopied || 'Copied!')).catch(fallback);
    } else {
        fallback();
    }
}

// ==========================================
// 🚀 v6.0 APEX EDITION INTERACTIVE FEATURES
// (Laser Swap-Plane, Isolate Filament X-Ray, Zero-Poop Advisor,
//  Gamut Doctor, Gallery Turntable & Instant A/B Snapshots 1-4)
// ==========================================

let _swapLaserFadeTimer = null;

function hideSwapHeightLaserPlane() {
    if (_swapLaserFadeTimer) { clearTimeout(_swapLaserFadeTimer); _swapLaserFadeTimer = null; }
    if (swapLaserPlaneMesh && scene) {
        scene.remove(swapLaserPlaneMesh);
        swapLaserPlaneMesh.traverse(o => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) o.material.dispose();
        });
        swapLaserPlaneMesh = null;
        requestRender3D(2);
    }
}

function scheduleHideSwapLaserPlane(delayMs = 900) {
    if (_swapLaserFadeTimer) clearTimeout(_swapLaserFadeTimer);
    _swapLaserFadeTimer = setTimeout(() => hideSwapHeightLaserPlane(), delayMs);
}

function showSwapHeightLaserPlane(slotIdx) {
    if (!scene || typeof THREE === 'undefined') return;
    if (config.topography && config.topography !== 'flat') return;
    if (!filaments || slotIdx <= 0 || slotIdx >= filaments.length) return;

    if (_swapLaserFadeTimer) { clearTimeout(_swapLaserFadeTimer); _swapLaserFadeTimer = null; }
    const { startZ } = getSlotStartZAndLayer(slotIdx);
    const w = Math.max(40, config.width || 140) + 18;
    const h = Math.max(40, config.height || 140) + 18;
    const slotHex = filaments[slotIdx]?.color || '#38bdf8';

    if (!swapLaserPlaneMesh) {
        const geo = new THREE.PlaneGeometry(w, h);
        const mat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(slotHex),
            transparent: true,
            opacity: 0.24,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        swapLaserPlaneMesh = new THREE.Mesh(geo, mat);
        const edges = new THREE.EdgesGeometry(geo);
        const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 }));
        swapLaserPlaneMesh.add(line);
        scene.add(swapLaserPlaneMesh);
    } else {
        const params = swapLaserPlaneMesh.geometry?.parameters;
        if (!params || Math.abs(params.width - w) > 0.5 || Math.abs(params.height - h) > 0.5) {
            hideSwapHeightLaserPlane();
            return showSwapHeightLaserPlane(slotIdx);
        }
        swapLaserPlaneMesh.material.color.set(slotHex);
    }
    swapLaserPlaneMesh.position.set(0, 0, startZ);
    swapLaserPlaneMesh.visible = true;
    requestRender3D(3);
    scheduleHideSwapLaserPlane(1400);
}

function toggleIsolateFilamentSlot(slotIdx) {
    if (!filaments || slotIdx < 0 || slotIdx >= filaments.length) return;
    isolatedFilamentSlot = (isolatedFilamentSlot === slotIdx) ? -1 : slotIdx;
    renderFilamentStackUI();
    generate3DReliefMesh();
    if (isolatedFilamentSlot >= 0) {
        const f = filaments[isolatedFilamentSlot];
        showToast(currentLang === 'fr'
            ? `👁️ Isolation 3D : ${f.name} (cliquez à nouveau pour afficher toutes les couches)`
            : `👁️ Isolating 3D slot: ${f.name} (click 👁 again to show all colors)`);
    } else {
        showToast(currentLang === 'fr' ? '👁️ Vue complète restaurée' : '👁️ Full color view restored');
    }
}

// Live Zero-Poop & Print-Time Mode Advisor
function updatePoopModeAdvisorUI() {
    const box = document.getElementById('poop-mode-advisor');
    if (!box) return;
    const isFr = currentLang === 'fr';
    const isFlat = (!config.topography || config.topography === 'flat');
    if (!isFlat || config.colorMode === 'luminance' || config.colorMode === 'cmyw') {
        box.style.display = 'none';
        return;
    }

    const m = computePrintMetrics();
    const stratSwaps = Math.max(0, filaments.length - 1);
    const stratFlush = Math.round(stratSwaps * 0.55 * 10) / 10;

    if (config.colorMode === 'chromatic') {
        const savedG = Math.max(0, Math.round(m.flushGrams - stratFlush));
        if (savedG < 6) {
            box.style.display = 'none';
            return;
        }
        const savedMins = Math.max(5, Math.round((m.swapCount - stratSwaps) * 1.15));
        const stratMins = Math.max(12, m.estMinutes - savedMins);
        const sHrs = Math.floor(stratMins / 60), sMin = stratMins % 60;
        const stratTime = sHrs > 0 ? `~${sHrs}h ${sMin}m` : `~${sMin}m`;
        const btnLbl = translations[currentLang]?.btnZeroPoopSwitch || (isFr ? '♻️ Mode Zéro-Purge' : '♻️ Zero-Poop Mode');
        box.style.display = 'flex';
        box.style.alignItems = 'center';
        box.style.justifyContent = 'space-between';
        box.style.gap = '6px';
        box.style.background = 'rgba(245,158,11,0.09)';
        box.style.borderColor = 'rgba(245,158,11,0.34)';
        box.style.color = '#fde68a';
        box.innerHTML = `
            <div style="flex:1;min-width:0;">
                <strong>♻️ ${isFr ? `Économisez ~${savedG}g de purge` : `Save ~${savedG}g flush`}</strong>
                <div style="font-size:0.64rem;color:#cbd5e1;">${isFr
                    ? `AMS : ${m.flushGrams}g (${m.timeStr}) vs Stratifié : ${stratFlush}g (${stratSwaps} swaps, ${stratTime})`
                    : `AMS: ${m.flushGrams}g (${m.timeStr}) vs Stratified: ${stratFlush}g (${stratSwaps} swaps, ${stratTime})`}</div>
            </div>
            <button type="button" class="btn-top" onclick="switchToZeroPoopStratified()" style="padding:3px 7px;font-size:0.65rem;background:rgba(16,185,129,0.22);border-color:#10b981;color:#6ee7b7;font-weight:700;white-space:nowrap;">${btnLbl}</button>
        `;
    } else if (config.colorMode === 'stratified') {
        box.style.display = 'block';
        box.style.background = 'rgba(16,185,129,0.09)';
        box.style.borderColor = 'rgba(16,185,129,0.34)';
        box.style.color = '#a7f3d0';
        box.innerHTML = isFr
            ? `✅ <strong>Mode Zéro-Purge Stratifié actif</strong> — seulement ${stratSwaps} changement(s) (~${stratFlush}g purge totale) !`
            : `✅ <strong>Zero-Poop Stratified Mode active</strong> — only ${stratSwaps} swap(s) (~${stratFlush}g total flush)!`;
    }
}

function switchToZeroPoopStratified() {
    config.colorMode = 'stratified';
    config.colorMatchStratified = true;
    const cmSel = document.getElementById('select-color-mode');
    if (cmSel) cmSel.value = 'stratified';
    const chkCm = document.getElementById('chk-color-match-stratified');
    if (chkCm) chkCm.checked = true;
    updateColorMode();
    showToast(currentLang === 'fr'
        ? '♻️ Mode Stratifié Color-Match Zéro-Purge activé !'
        : '♻️ Switched to Zero-Poop Color-Match Stratified Mode!');
}

// 🩺 1-Click Gamut Doctor (Fix Worst Red ΔE Zone!)
function _findBestDoctorSpoolForWorstZone() {
    if (!lastWorstDeltaEZone || !lastWorstDeltaEZone.hex) return null;
    const existingHex = new Set(filaments.map(f => String(f.color || '').toLowerCase()));
    const pool = (config.ownSpoolsOnly && getOwnedSpools().length >= 2) ? getOwnedSpools() : getAllAvailableSpools();
    const avail = pool.filter(s => !existingHex.has(String(s.color || s.hex || '').toLowerCase()));
    if (!avail.length) return null;
    const match = findClosestRealSpool(lastWorstDeltaEZone.hex, avail);
    return match && match.spool ? match.spool : null;
}

function updateDeltaEDoctorBar() {
    const bar = document.getElementById('deltae-doctor-bar');
    if (!bar) return;
    if (!isDeltaEHeatmap || !lastWorstDeltaEZone) {
        bar.style.display = 'none';
        return;
    }
    const isFr = currentLang === 'fr';
    const worstHex = lastWorstDeltaEZone.hex.toUpperCase();
    const maxDE = lastWorstDeltaEZone.maxDeltaE;
    const rec = _findBestDoctorSpoolForWorstZone();

    if (maxDE < 7.5 || !rec) {
        bar.style.display = 'flex';
        bar.style.borderColor = 'rgba(16,185,129,0.52)';
        bar.innerHTML = `<span style="font-size:0.70rem;font-weight:700;color:#6ee7b7;">✅ ${isFr
            ? `Fidélité excellente ! Moy. ΔE ${lastWorstDeltaEZone.avgDeltaE} • Max ΔE ${maxDE}`
            : `Excellent fidelity! Avg ΔE ${lastWorstDeltaEZone.avgDeltaE} • Max ΔE ${maxDE}`}</span>`;
        return;
    }

    const recCol = rec.color || rec.hex || '#38bdf8';
    const swapLbl = translations[currentLang]?.btnDoctorSwap || (isFr ? '🩺 Remplacer Moins Utilisée' : '🩺 Swap Least-Used');
    const addLbl = translations[currentLang]?.btnDoctorAdd || (isFr ? '+ Ajouter Bobine' : '+ Add Spool');
    bar.style.display = 'flex';
    bar.style.borderColor = 'rgba(239,68,68,0.55)';
    bar.innerHTML = `
        <span style="display:inline-flex;align-items:center;gap:5px;font-size:0.69rem;color:#fecaca;font-weight:700;">
            <span style="width:12px;height:12px;border-radius:3px;background:${worstHex};border:1px solid #fff;display:inline-block;"></span>
            ${isFr ? `Zone pire ΔE ${maxDE}` : `Worst ΔE ${maxDE}`} →
            <span style="width:12px;height:12px;border-radius:3px;background:${recCol};border:1px solid #fff;display:inline-block;"></span>
            <span style="color:#fff;">${window.safeEscapeHtml(rec.shortName || rec.name)}</span>
        </span>
        <button type="button" class="btn-hud" onclick="fixWorstDeltaEZone('swap')" style="padding:2px 7px;font-size:0.66rem;background:rgba(245,158,11,0.22);border-color:#f59e0b;color:#fde68a;font-weight:700;">${swapLbl}</button>
        ${filaments.length < 16 ? `<button type="button" class="btn-hud" onclick="fixWorstDeltaEZone('add')" style="padding:2px 7px;font-size:0.66rem;background:rgba(16,185,129,0.22);border-color:#10b981;color:#6ee7b7;font-weight:700;">${addLbl}</button>` : ''}
    `;
}

function fixWorstDeltaEZone(action = 'swap') {
    const rec = _findBestDoctorSpoolForWorstZone();
    if (!rec) {
        showToast(currentLang === 'fr' ? '✅ Aucune meilleure bobine manquante détectée.' : '✅ No better missing spool found.');
        return;
    }
    const col = rec.color || rec.hex;
    if (action === 'add' && filaments.length < 16) {
        const newStart = Math.min(0.94, Math.max(0.15, (filaments[filaments.length - 1]?.startPct || 0.7) + 0.06));
        filaments.push({ id: Date.now(), name: rec.name, color: col, td: Number(rec.td) || 2.5, startPct: Math.round(newStart * 100) / 100 });
    } else {
        // Replace the least-used non-base slot so total filament count stays unchanged!
        const metrics = computePrintMetrics();
        const perSlot = metrics.perSlot || [];
        let targetIdx = Math.max(1, filaments.length - 1);
        let minPct = Infinity;
        for (let i = 1; i < filaments.length; i++) {
            const p = (perSlot[i] && typeof perSlot[i].pct === 'number') ? perSlot[i].pct : 100;
            if (p < minPct) { minPct = p; targetIdx = i; }
        }
        filaments[targetIdx].name = rec.name;
        filaments[targetIdx].color = col;
        filaments[targetIdx].td = Number(rec.td) || 2.5;
    }
    if (config.colorMode === 'stratified') {
        const pcts = filaments.map(f => f.startPct).sort((a, b) => a - b);
        filaments.sort((a, b) => {
            const ra = hexToRgb(a.color), rb = hexToRgb(b.color);
            return rgbToLab(ra[0], ra[1], ra[2])[0] - rgbToLab(rb[0], rb[1], rb[2])[0];
        });
        filaments.forEach((f, i) => { f.startPct = i === 0 ? 0.0 : pcts[i]; });
    }
    renderFilamentStackUI();
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    requestMeshUpdate(true);
    showToast(currentLang === 'fr'
        ? `🩺 Docteur Gamut : "${rec.name}" appliquée !`
        : `🩺 Gamut Doctor: applied "${rec.name}"!`);
}

// 🔄 3D Gallery Turntable + Raking Light Preview Toggle
function toggleTurntablePreview(forceVal) {
    _isTurntableActive = (typeof forceVal === 'boolean') ? forceVal : !_isTurntableActive;
    const btn = document.getElementById('btn-turntable');
    if (btn) btn.classList.toggle('active', _isTurntableActive);
    if (_isTurntableActive) {
        scheduleAnimate3D();
        showToast(currentLang === 'fr' ? '🔄 Mode Plateau Galerie 3D activé !' : '🔄 3D Gallery Turntable Preview ON!');
    } else {
        if (typeof updateRakingLightPosition === 'function') updateRakingLightPosition();
        requestRender3D(2);
        showToast(currentLang === 'fr' ? 'Plateau 3D arrêté' : '3D Turntable OFF');
    }
}

// 💾 Instant A/B Project Snapshots (Slots 1–4, <50ms zero-reload comparison!)
function renderABSnapshotsBar() {
    const wrap = document.getElementById('ab-snapshots-slots');
    if (!wrap) return;
    const isFr = currentLang === 'fr';
    wrap.innerHTML = [0, 1, 2, 3].map((idx) => {
        const snap = abProjectSnapshots[idx];
        const has = !!snap;
        const tip = has
            ? (isFr ? `Charger Instantané #${idx + 1} (${snap.score}% • ${snap.filaments.length} bobines) • Clic droit pour écraser` : `Load Snapshot #${idx + 1} (${snap.score}% • ${snap.filaments.length} spools) • Right-click to overwrite`)
            : (isFr ? `Sauvegarder l’état actuel dans l’emplacement #${idx + 1}` : `Save current stack & curves to Snapshot #${idx + 1}`);
        const bg = has ? 'rgba(56,189,248,0.20)' : 'rgba(255,255,255,0.04)';
        const bc = has ? 'rgba(56,189,248,0.55)' : 'rgba(148,163,184,0.28)';
        const col = has ? '#bae6fd' : '#94a3b8';
        return `<button type="button" class="btn-top ab-snap-btn" data-snap="${idx}"
            onclick="onClickABSnapshot(${idx})"
            oncontextmenu="event.preventDefault();saveProjectSnapshot(${idx})"
            title="${tip}"
            style="padding:2px 7px;font-size:0.65rem;background:${bg};border-color:${bc};color:${col};font-weight:700;min-width:34px;justify-content:center;">
            ${has ? `#${idx + 1} · ${snap.score}%` : `+ #${idx + 1}`}
        </button>`;
    }).join('');
}

function saveProjectSnapshot(idx) {
    if (idx < 0 || idx > 3) return;
    const m = computeStackColorMatchMetrics();
    abProjectSnapshots[idx] = {
        filaments: filaments.map(f => ({ ...f })),
        colorMode: config.colorMode,
        colorMatchStratified: !!config.colorMatchStratified,
        opticalModel: config.opticalModel,
        tdOpticalBlend: config.tdOpticalBlend,
        opticalDithering: config.opticalDithering,
        brightness: config.brightness,
        contrast: config.contrast,
        gamma: config.gamma,
        shadowLift: config.shadowLift,
        highlightCeiling: config.highlightCeiling,
        vibrance: config.vibrance,
        claheStrength: config.claheStrength,
        score: m.matchScorePct
    };
    renderABSnapshotsBar();
    showToast(currentLang === 'fr'
        ? `💾 Instantané A/B #${idx + 1} enregistré (${m.matchScorePct}%) !`
        : `💾 A/B Snapshot #${idx + 1} saved (${m.matchScorePct}%)!`);
}

function loadProjectSnapshot(idx) {
    const snap = abProjectSnapshots[idx];
    if (!snap) return;
    filaments = snap.filaments.map(f => ({ ...f }));
    config.colorMode = snap.colorMode;
    config.colorMatchStratified = snap.colorMatchStratified;
    config.opticalModel = snap.opticalModel;
    config.tdOpticalBlend = snap.tdOpticalBlend;
    config.opticalDithering = snap.opticalDithering;
    config.brightness = snap.brightness;
    config.contrast = snap.contrast;
    config.gamma = snap.gamma;
    config.shadowLift = snap.shadowLift;
    config.highlightCeiling = snap.highlightCeiling;
    config.vibrance = snap.vibrance;
    config.claheStrength = snap.claheStrength;
    if (activeFilamentSlot >= filaments.length) activeFilamentSlot = filaments.length - 1;
    if (isolatedFilamentSlot >= filaments.length) isolatedFilamentSlot = -1;
    syncAllControlsFromConfig();
    processSourceImage(true, false);
    renderFilamentStackUI();
    if (typeof updateFilamentSwatchesUI === 'function') updateFilamentSwatchesUI();
    requestMeshUpdate(true);
    updateSlicerTable();
    showToast(currentLang === 'fr'
        ? `⚡ Instantané A/B #${idx + 1} chargé (${snap.score}%) !`
        : `⚡ Loaded A/B Snapshot #${idx + 1} (${snap.score}%)!`);
}

function onClickABSnapshot(idx) {
    if (abProjectSnapshots[idx]) loadProjectSnapshot(idx);
    else saveProjectSnapshot(idx);
}
