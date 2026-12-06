// ==========================================
// 🚀 APP CORE: 3D SCENE, 35 DEMO MODELS, HUD, SHORTCUTS & BOOTSTRAP
// ==========================================

let gridHelper = null;
let bedOutline = null;
let isWireframe = false;
let isGridVisible = true;
let toastTimeout = null;
let animationLoopStarted = false;
let isContextLost = false;
let pointerDirty = false;
let dirLight1 = null;
let dirLight2 = null;
let ambientLight = null;
let hemiLight = null;
var brushRadius = 2.6;
let _renderDirty = true;
let _orbitDampingFrames = 0;

window.requestRender = function () {
    _renderDirty = true;
};

window.markShadowMapDirty = function () {
    if (renderer && renderer.shadowMap) {
        renderer.shadowMap.needsUpdate = true;
    }
    if (dirLight1 && dirLight1.shadow) {
        dirLight1.shadow.needsUpdate = true;
    }
    _renderDirty = true;
};

function init3D() {
    const container = document.getElementById('viewport-container');
    const canvas = document.getElementById('viewport-canvas');
    if (!container || !canvas) return;

    scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B1120');

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 2500);
    camera.position.set(55, 48, 72);

    renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    // WebGL Context Lost / Restored recovery (preserves painted geometry cleanly)
    canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        isContextLost = true;
        const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
        showToast(isFr ? 'Contexte WebGL interrompu — récupération GPU...' : 'WebGL context interrupted — recovering GPU state...');
    }, false);
    canvas.addEventListener('webglcontextrestored', () => {
        isContextLost = false;
        if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
        window.markShadowMapDirty();
        const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
        showToast(isFr ? 'Contexte GPU restauré !' : 'GPU context restored!');
    }, false);

    // Register canvas pointerdown in CAPTURE phase BEFORE OrbitControls so Ergonomic Background Orbit, Touch Orbit & Shift-Pan ALWAYS work!
    renderer.domElement.addEventListener('pointerdown', onPointerDown, { capture: true });
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', () => {
        if (typeof lastHitPoint !== 'undefined') lastHitPoint = null;
        if (typeof brushHelperRing !== 'undefined' && brushHelperRing) brushHelperRing.visible = false;
        if (typeof mirrorBrushHelperRing !== 'undefined' && mirrorBrushHelperRing) mirrorBrushHelperRing.visible = false;
        window.requestRender();
    });

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.8;
    controls.zoomSpeed = 1.05;
    controls.panSpeed = 0.85;
    controls.minDistance = 4;
    controls.maxDistance = 600;
    if (controls.mouseButtons) {
        controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
        controls.mouseButtons.MIDDLE = THREE.MOUSE.PAN;
        controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
    }
    controls.addEventListener('start', () => {
        camAnimState = null; // User drag immediately cancels camera snap lerp!
        _orbitDampingFrames = 45;
        window.requestRender();
    });
    controls.addEventListener('change', () => {
        _orbitDampingFrames = Math.max(_orbitDampingFrames, 24);
        window.requestRender();
    });
    controls.addEventListener('end', () => {
        _orbitDampingFrames = Math.max(_orbitDampingFrames, 30);
        window.requestRender();
    });

    // Studio 3-point lighting
    ambientLight = new THREE.AmbientLight(0xffffff, 0.62);
    scene.add(ambientLight);

    hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.35);
    scene.add(hemiLight);

    dirLight1 = new THREE.DirectionalLight(0xffffff, 0.85);
    dirLight1.position.set(60, 110, 80);
    dirLight1.castShadow = true;
    dirLight1.shadow.mapSize.width = 2048;
    dirLight1.shadow.mapSize.height = 2048;
    dirLight1.shadow.camera.left = -80;
    dirLight1.shadow.camera.right = 80;
    dirLight1.shadow.camera.top = 80;
    dirLight1.shadow.camera.bottom = -80;
    dirLight1.shadow.camera.near = 1;
    dirLight1.shadow.camera.far = 450;
    dirLight1.shadow.bias = -0.0005;
    dirLight1.shadow.normalBias = 0.04;
    scene.add(dirLight1);

    dirLight2 = new THREE.DirectionalLight(0x93c5fd, 0.42);
    dirLight2.position.set(-70, 35, -60);
    scene.add(dirLight2);

    // 256mm x 256mm Print Bed Grid (Bambu Lab X1/P1/A1 standard reference)
    gridHelper = new THREE.GridHelper(256, 25, 0x38bdf8, 0x1e293b);
    gridHelper.position.y = -0.02;
    scene.add(gridHelper);

    const _bedBoxTmp = new THREE.BoxGeometry(256, 0.2, 256);
    const bedEdges = new THREE.EdgesGeometry(_bedBoxTmp);
    _bedBoxTmp.dispose();
    bedOutline = new THREE.LineSegments(
        bedEdges,
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.3 })
    );
    bedOutline.position.y = -0.12;
    scene.add(bedOutline);

    window.addEventListener('resize', onWindowResize);
    window.addEventListener('keydown', onKeyDown);

    // Bind global pointer finish & safety listeners
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('blur', onPointerUp);
    renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

    // Alt + Mouse Wheel resizes brush smoothly without zooming camera (works on QWERTY & AZERTY!)
    renderer.domElement.addEventListener('wheel', (e) => {
        if (!e.altKey) return;
        e.preventDefault();
        e.stopPropagation();
        const sl = document.getElementById('slider-brush-size');
        if (!sl || typeof setBrushRadius !== 'function') return;
        const cur = parseFloat(sl.value) || brushRadius || 2;
        const factor = e.deltaY < 0 ? 1.15 : 0.87;
        const maxR = Math.max(30, parseFloat(sl.max) || 30);
        const next = Math.max(parseFloat(sl.min) || 0.2, Math.min(maxR, +(cur * factor).toFixed(2)));
        setBrushRadius(next);
    }, { passive: false, capture: true });

    if (typeof initBrushHelper === 'function') initBrushHelper();

    if (!animationLoopStarted) {
        animationLoopStarted = true;
        animate();
    }
}

let camAnimState = null;

function animate() {
    requestAnimationFrame(animate);
    if (isContextLost || !renderer || !scene || !camera) return;

    // Pause main viewport rendering while video capture loops drive their own synchronized frames!
    if ((typeof isRecordingTurntable !== 'undefined' && isRecordingTurntable) ||
        (typeof isRecordingTimelapse !== 'undefined' && isRecordingTimelapse)) {
        return;
    }

    let needRender = _renderDirty;

    if (camAnimState) {
        const tNorm = Math.min(1, (performance.now() - camAnimState.startTime) / camAnimState.durationMs);
        const ease = 1 - Math.pow(1 - tNorm, 3);
        camera.position.lerpVectors(camAnimState.fromPos, camAnimState.toPos, ease);
        if (controls) controls.target.lerpVectors(camAnimState.fromTarget, camAnimState.toTarget, ease);
        if (tNorm >= 1) camAnimState = null;
        needRender = true;
    }

    if (controls && (_orbitDampingFrames > 0 || needRender)) {
        const prevPosX = camera.position.x, prevPosY = camera.position.y, prevPosZ = camera.position.z;
        controls.update();
        const moved = Math.abs(camera.position.x - prevPosX) + Math.abs(camera.position.y - prevPosY) + Math.abs(camera.position.z - prevPosZ);
        if (moved > 1e-4) {
            needRender = true;
            _orbitDampingFrames = Math.max(_orbitDampingFrames, 4);
        } else if (_orbitDampingFrames > 0) {
            _orbitDampingFrames--;
        }
    }

    if (pointerDirty) {
        pointerDirty = false;
        const toolNow = typeof activeTool !== 'undefined' ? activeTool : 'view';
        const hasStamp = (typeof isTextStampingMode !== 'undefined' && isTextStampingMode) ||
                         (typeof isStencilStampingMode !== 'undefined' && isStencilStampingMode) ||
                         (typeof isQRStampingMode !== 'undefined' && isQRStampingMode) ||
                         (typeof isBatchAnchorMode !== 'undefined' && isBatchAnchorMode) ||
                         (typeof isDecalGizmoActive !== 'undefined' && isDecalGizmoActive);
        if (toolNow !== 'view' || hasStamp) {
            const hit = typeof getRaycastIntersection === 'function' ? getRaycastIntersection() : null;
            if (typeof updateBrushHelperWithHit === 'function') updateBrushHelperWithHit(hit);
            if (typeof isPainting !== 'undefined' && isPainting && hit && typeof paintStroke === 'function') {
                paintStroke(hit);
            }
            needRender = true;
        }
    }

    if (!needRender) return;
    _renderDirty = false;

    renderer.render(scene, camera);
    if (typeof resetPendingBufferRanges === 'function') resetPendingBufferRanges();
    if (typeof isColorByNumbersActive !== 'undefined' && isColorByNumbersActive && typeof updateColorByNumbersOverlay === 'function') {
        updateColorByNumbersOverlay();
    }
    if (typeof updateV6ProjectedOverlays === 'function') {
        updateV6ProjectedOverlays();
    }
}

function snapCameraView(preset) {
    if (!camera || !controls) return;
    const center = new THREE.Vector3(0, 15, 0);
    let dist = 75;
    if (currentMesh && currentMesh.geometry) {
        const box = new THREE.Box3().setFromObject(currentMesh);
        const size = new THREE.Vector3();
        box.getCenter(center);
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z, 10);
        const fov = camera.fov * (Math.PI / 180);
        dist = Math.max(22, (maxDim / 2) / Math.tan(fov / 2) * 1.65);
    }

    const dirMap = {
        front: new THREE.Vector3(0, 0.04, 1),
        back: new THREE.Vector3(0, 0.04, -1),
        left: new THREE.Vector3(-1, 0.04, 0),
        right: new THREE.Vector3(1, 0.04, 0),
        top: new THREE.Vector3(0, 1, 0.002),
        bottom: new THREE.Vector3(0, -1, 0.002),
        iso: new THREE.Vector3(0.72, 0.45, 0.92)
    };
    const dir = (dirMap[preset] || dirMap.iso).clone().normalize();
    camAnimState = {
        startTime: performance.now(),
        durationMs: 220,
        fromPos: camera.position.clone(),
        toPos: center.clone().addScaledVector(dir, dist),
        fromTarget: controls.target.clone(),
        toTarget: center.clone()
    };
    window.requestRender();
}

function switchInspectorTab(tabId) {
    const valid = ['paint', 'stamps', 'plate', 'demos'];
    const target = valid.includes(tabId) ? tabId : 'paint';
    document.querySelectorAll('.inspector-tab-btn').forEach(btn => {
        const isActive = btn.dataset.tab === target;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    document.querySelectorAll('.inspector-tab-pane').forEach(pane => {
        pane.classList.toggle('active', pane.dataset.tab === target);
    });
    const scrollEl = document.querySelector('.inspector-scroll-body');
    if (scrollEl) scrollEl.scrollTop = 0;
    try { sessionStorage.setItem('sp_painter_tab', target); } catch (_) {}
    if (typeof refreshIcons === 'function') refreshIcons();
}

function updateContextToolbar() {
    const bar = document.getElementById('context-tool-bar');
    if (!bar) return;
    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    const tool = typeof activeTool !== 'undefined' ? activeTool : 'brush';
    const slot = (typeof filamentSlots !== 'undefined' && filamentSlots[activeSlotIndex])
        ? filamentSlots[activeSlotIndex]
        : { color: '#38bdf8', name: 'Slot #1' };
    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const slotChip = `<span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:10px;height:10px;border-radius:50%;background:${esc(slot.color)};border:1px solid rgba(255,255,255,0.5);"></span><strong style="color:#f8fafc;">#${(activeSlotIndex || 0) + 1}</strong></span>`;

    if (tool === 'brush' || tool === 'airbrush' || tool === 'eraser') {
        const sl = document.getElementById('slider-brush-size');
        const rad = (sl && Number.isFinite(parseFloat(sl.value))) ? parseFloat(sl.value) : (typeof brushRadius === 'number' ? brushRadius : 2.6);
        brushRadius = rad;
        const maxR = Math.max(30, sl ? (parseFloat(sl.max) || 30) : 30);
        const smoothOn = typeof isSmoothBoundaryEnabled !== 'undefined' && isSmoothBoundaryEnabled;
        const nameLbl = tool === 'airbrush'
            ? (isFr ? 'Aérographe Dither' : 'Airbrush Dither')
            : (tool === 'eraser' ? (isFr ? 'Gomme' : 'Eraser') : (isFr ? 'Pinceau' : 'Brush'));
        const isSubNozzleNow = (tool === 'brush' && rad * 2 < 0.42);
        bar.innerHTML = `
            <span class="ctx-badge">${nameLbl}</span>
            <span class="ctx-sep"></span>
            ${slotChip}
            <span class="ctx-sep"></span>
            <span>${isFr ? 'Rayon' : 'Radius'}: <strong style="color:#38bdf8;">${rad.toFixed(1)}mm</strong></span>
            <span id="v6-nozzle-warn-pill" class="v6-nozzle-warn" style="display:${isSubNozzleNow ? 'inline-flex' : 'none'};" title="${isFr ? 'Trait plus fin que la buse standard 0.4 mm !' : 'Stroke narrower than standard 0.4 mm nozzle!'}">⚠ &lt;0.4mm</span>
            <button class="btn-secondary" style="padding:2px 6px;font-size:0.68rem;" onclick="setBrushRadius(Math.max(0.2, +((brushRadius||2)*0.75).toFixed(2)))">−</button>
            <button class="btn-secondary" style="padding:2px 6px;font-size:0.68rem;" onclick="setBrushRadius(Math.min(${maxR}, +((brushRadius||2)*1.3).toFixed(2)))">+</button>
            <button class="btn-secondary ${smoothOn ? 'active' : ''}" style="padding:2px 7px;font-size:0.68rem;" onclick="toggleSmoothBoundary(); updateContextToolbar();">${isFr ? 'Bords Lisses' : 'Smooth Edges'}: ${smoothOn ? 'ON' : 'OFF'}</button>
        `;
    } else if (tool === 'bucket' || tool === 'wand') {
        const ang = document.getElementById('slider-angle')?.value || '38';
        const mode = typeof fillBehaviorMode !== 'undefined' ? fillBehaviorMode : 'crease';
        bar.innerHTML = `
            <span class="ctx-badge">${tool === 'wand' ? (isFr ? 'Baguette Magique' : 'Magic Wand') : (isFr ? 'Pot de Peinture' : 'Smart Bucket')}</span>
            <span class="ctx-sep"></span>
            ${slotChip}
            <span class="ctx-sep"></span>
            <span>${isFr ? 'Angle' : 'Angle'}: <strong style="color:#38bdf8;">${ang}°</strong> (${mode === 'planar' ? (isFr ? 'Planaire' : 'Planar') : (isFr ? 'Arêtes' : 'Crease')})</span>
        `;
    } else if (tool === 'tape') {
        bar.innerHTML = `
            <span class="ctx-badge">${isFr ? 'Ruban Laser' : 'Laser Tape'}</span>
            <span class="ctx-sep"></span>
            <span>${isFr ? 'Cliquez des points pour tracer • Entrée pour couper & peindre' : 'Click vertices along surface • Enter to cut & paint'}</span>
        `;
    } else if (tool === 'line') {
        bar.innerHTML = `
            <span class="ctx-badge">${isFr ? 'Ligne Droite' : 'Straight Line'}</span>
            <span class="ctx-sep"></span>
            ${slotChip}
            <span class="ctx-sep"></span>
            <span>${isFr ? 'Cliquez point A puis point B sur le modèle' : 'Click point A then point B on model'}</span>
        `;
    } else if (tool === 'shell') {
        bar.innerHTML = `
            <span class="ctx-badge">${isFr ? 'Coque / Pièce' : 'Shell Clicker'}</span>
            <span class="ctx-sep"></span>
            ${slotChip}
            <span class="ctx-sep"></span>
            <span>${isFr ? 'Cliquez une pièce entière pour la peindre en 1 clic' : 'Click any whole connected part to fill in 1 click'}</span>
        `;
    } else if (tool === 'dropper') {
        bar.innerHTML = `
            <span class="ctx-badge">${isFr ? 'Pipette' : 'Eyedropper'}</span>
            <span class="ctx-sep"></span>
            <span>${isFr ? 'Cliquez sur le modèle pour sélectionner sa bobine AMS' : 'Click anywhere on model to pick its AMS filament slot'}</span>
        `;
    } else {
        bar.innerHTML = `
            <span class="ctx-badge">${isFr ? 'Orbite / Vue' : 'Orbit / Inspect'}</span>
            <span class="ctx-sep"></span>
            <span>${isFr ? 'Clic gauche pour pivoter • [B] Pinceau • [?] Raccourcis' : 'Left drag to orbit • [B] Brush • [?] Shortcuts'}</span>
        `;
    }
}

function openShortcutsModal() {
    const m = document.getElementById('shortcuts-modal');
    if (m) m.classList.add('open');
    if (typeof refreshIcons === 'function') refreshIcons();
}

function closeShortcutsModal() {
    const m = document.getElementById('shortcuts-modal');
    if (m) m.classList.remove('open');
}

function onWindowResize() {
    const container = document.getElementById('viewport-container');
    if (!container || !camera || !renderer) return;
    const isMobile = window.innerWidth <= 900;
    const bar = document.getElementById('mobile-filament-bar');
    if (!isMobile) {
        document.body.classList.remove('mobile-view-panel', 'mobile-view-canvas');
        if (bar) bar.style.display = 'none';
    } else {
        if (!document.body.classList.contains('mobile-view-panel') && !document.body.classList.contains('mobile-view-canvas')) {
            document.body.classList.add('mobile-view-canvas');
        }
        if (bar) bar.style.display = document.body.classList.contains('mobile-view-panel') ? 'none' : 'flex';
    }
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (typeof updateV6ProjectedOverlays === 'function') updateV6ProjectedOverlays();
    window.requestRender();
}

function resetCamera() {
    if (!camera || !controls) return;
    if (!currentMesh || !currentMesh.geometry) {
        camera.position.set(55, 48, 72);
        controls.target.set(0, 15, 0);
        controls.update();
        window.requestRender();
        return;
    }

    const box = new THREE.Box3().setFromObject(currentMesh);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    const maxDim = Math.max(size.x, size.y, size.z, 10);
    const fov = camera.fov * (Math.PI / 180);
    const dist = Math.max(22, (maxDim / 2) / Math.tan(fov / 2) * 1.65);

    controls.target.copy(center);
    camera.position.set(center.x + dist * 0.72, center.y + dist * 0.45, center.z + dist * 0.92);
    controls.update();
    window.requestRender();
}

function zoomCamera(factor) {
    if (!camera || !controls) return;
    const dir = new THREE.Vector3().subVectors(camera.position, controls.target);
    dir.multiplyScalar(factor);
    const len = dir.length();
    if (len >= controls.minDistance && len <= controls.maxDistance) {
        camera.position.copy(controls.target).add(dir);
        controls.update();
        window.requestRender();
    }
}

function rotateCameraStep(deg) {
    if (!camera || !controls) return;
    const rad = (deg * Math.PI) / 180;
    const offset = new THREE.Vector3().subVectors(camera.position, controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), rad);
    camera.position.copy(controls.target).add(offset);
    controls.update();
    window.requestRender();
}

function toggleWireframe() {
    isWireframe = !isWireframe;
    if (currentMesh && currentMesh.material) {
        currentMesh.material.wireframe = isWireframe;
        currentMesh.material.needsUpdate = true;
    }
    const btn = document.getElementById('btn-wireframe');
    if (btn) btn.classList.toggle('active', isWireframe);
    updateHUDLabels();
    window.requestRender();
}

function toggleGrid() {
    isGridVisible = !isGridVisible;
    if (gridHelper) gridHelper.visible = isGridVisible;
    if (bedOutline) bedOutline.visible = isGridVisible;
    const btn = document.getElementById('btn-grid');
    if (btn) btn.classList.toggle('active', isGridVisible);
    updateHUDLabels();
    window.requestRender();
}

function updateHUDLabels() {
    const hudWire = document.getElementById('hud-wireframe');
    if (hudWire) hudWire.innerHTML = `${t('hudWireframe', 'Wireframe: ')}<strong>${isWireframe ? 'ON' : 'OFF'}</strong>`;

    const hudGrid = document.getElementById('hud-grid');
    if (hudGrid) hudGrid.innerHTML = `${t('hudGrid', 'Grid: ')}<strong>${isGridVisible ? 'ON' : 'OFF'}</strong>`;

    const hudSym = document.getElementById('hud-symmetry');
    if (hudSym && typeof symmetryAxis !== 'undefined') {
        hudSym.innerHTML = `${t('hudSymmetry', 'Mirror: ')}<strong>${symmetryAxis === 'none' ? 'OFF' : symmetryAxis.toUpperCase()}</strong>`;
    }

    const hudBack = document.getElementById('hud-backface');
    if (hudBack && typeof isBackfaceProtected !== 'undefined') {
        hudBack.innerHTML = `${t('hudBackface', 'Front-Only: ')}<strong>${isBackfaceProtected ? 'ON' : 'OFF'}</strong>`;
    }

    const hudEdge = document.getElementById('hud-edgelock');
    if (hudEdge && typeof isEdgeLockEnabled !== 'undefined') {
        hudEdge.innerHTML = `${t('hudEdgeLock', 'Edge-Lock: ')}<strong>${isEdgeLockEnabled ? 'ON' : 'OFF'}</strong>`;
    }

    const hudAdaptive = document.getElementById('hud-adaptive');
    if (hudAdaptive && typeof isAdaptiveBrushEnabled !== 'undefined') {
        hudAdaptive.innerHTML = `${t('hudAutoSplit', 'Adaptive Brush: ')}<strong>${isAdaptiveBrushEnabled ? 'ON' : 'OFF'}</strong>`;
    }
}

function showToast(msg) {
    const el = document.getElementById('toast-notification');
    if (!el) return;
    const txt = document.getElementById('toast-text');
    if (txt) txt.textContent = msg;
    else el.textContent = msg;

    el.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        el.classList.remove('show');
    }, 3200);
}

// ==========================================
// DRAG & DROP + FILE UPLOAD
// ==========================================

function setupDragAndDrop() {
    const dropOverlay = document.getElementById('dropzone-overlay');
    const fileInput = document.getElementById('file-input');

    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (file && typeof loadFile === 'function') {
                if (typeof currentModelTitle !== 'undefined') currentModelTitle = file.name;
                loadFile(file);
            }
            fileInput.value = '';
        });
    }

    let dragCounter = 0;
    const hasDraggedFiles = (e) => {
        if (!e || !e.dataTransfer || !e.dataTransfer.types) return false;
        return Array.from(e.dataTransfer.types).includes('Files');
    };
    window.addEventListener('dragenter', (e) => {
        if (!hasDraggedFiles(e)) return;
        e.preventDefault();
        dragCounter++;
        if (dropOverlay) dropOverlay.classList.add('dragover');
    });
    window.addEventListener('dragover', (e) => {
        if (!hasDraggedFiles(e)) return;
        e.preventDefault();
    });
    window.addEventListener('dragleave', (e) => {
        if (dragCounter === 0) return;
        dragCounter = Math.max(0, dragCounter - 1);
        if (dragCounter === 0 && dropOverlay) dropOverlay.classList.remove('dragover');
    });
    window.addEventListener('drop', (e) => {
        if (!hasDraggedFiles(e)) return;
        e.preventDefault();
        dragCounter = 0;
        if (dropOverlay) dropOverlay.classList.remove('dragover');
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file && typeof loadFile === 'function') {
            if (typeof currentModelTitle !== 'undefined') currentModelTitle = file.name;
            loadFile(file);
        }
    });
}

// ==========================================
// KEYBOARD SHORTCUTS
// ==========================================

function isAnyModalOpen() {
    const overlays = document.querySelectorAll('.modal-overlay');
    for (let i = 0; i < overlays.length; i++) {
        const m = overlays[i];
        if (m.classList.contains('open') || m.style.display === 'flex' || m.style.display === 'block') return true;
    }
    const pay = document.getElementById('local-payment-modal');
    if (pay && (pay.style.display === 'flex' || pay.style.display === 'block')) return true;
    return false;
}

function closeAllModals() {
    // Cancel any in-flight live-preview RAFs so closing a modal never leaves stale preview colors!
    if (typeof reliefPreviewRaf !== 'undefined' && reliefPreviewRaf) { cancelAnimationFrame(reliefPreviewRaf); reliefPreviewRaf = null; }
    if (typeof cavityPreviewRaf !== 'undefined' && cavityPreviewRaf) { cancelAnimationFrame(cavityPreviewRaf); cavityPreviewRaf = null; }
    if (typeof heightPreviewRaf !== 'undefined' && heightPreviewRaf) { cancelAnimationFrame(heightPreviewRaf); heightPreviewRaf = null; }
    if (typeof colorUpdateRaf !== 'undefined' && colorUpdateRaf) { cancelAnimationFrame(colorUpdateRaf); colorUpdateRaf = null; }
    if (typeof cancelActiveTimelapseRecording === 'function') cancelActiveTimelapseRecording();
    if (typeof window._clearPendingPaywallAction === 'function') window._clearPendingPaywallAction();

    document.querySelectorAll('.modal-overlay').forEach(m => {
        m.classList.remove('open');
        if (m.style.display) m.style.display = '';
    });
    const pay = document.getElementById('local-payment-modal');
    if (pay) pay.style.display = '';
    if (typeof clearExplodedPreview === 'function') clearExplodedPreview();
    const keepOverlay = (typeof isShowingPurgeHeatmap !== 'undefined' && isShowingPurgeHeatmap)
        || (typeof activePreflightMode !== 'undefined' && activePreflightMode && activePreflightMode !== 'none');
    if (!keepOverlay && typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    window.requestRender();
}

function onKeyDown(e) {
    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    const inputType = (tag === 'INPUT' && e.target.type) ? e.target.type.toLowerCase() : '';
    const isTextField = (tag === 'TEXTAREA' || (e.target && e.target.isContentEditable) ||
        (tag === 'INPUT' && !['range', 'checkbox', 'radio', 'button', 'color'].includes(inputType)));
    const key = e.key.toLowerCase();

    if (e.key === 'Escape') {
        e.preventDefault();
        // If typing in a text field inside a modal, ONLY blur the input (do NOT discard the whole modal!)
        if (isTextField && e.target) {
            e.target.blur();
            return;
        }
        // 0. Cancel active v6.0 interactive modes (Laser Caliper Measure or Keychain Click-to-Place)
        if (typeof cancelV6InteractiveModes === 'function' && cancelV6InteractiveModes(false)) {
            return;
        }
        // 1. Cancel any active stamping / decal gizmo mode (Text, Stencil, QR, Batch, Decal)
        if ((typeof isTextStampingMode !== 'undefined' && isTextStampingMode) ||
            (typeof isStencilStampingMode !== 'undefined' && isStencilStampingMode) ||
            (typeof isQRStampingMode !== 'undefined' && isQRStampingMode) ||
            (typeof isBatchPlacementMode !== 'undefined' && isBatchPlacementMode) ||
            (typeof isDecalGizmoActive !== 'undefined' && isDecalGizmoActive)) {
            if (typeof cancelStampingMode === 'function') cancelStampingMode(false);
            if (typeof closeDecalGizmo === 'function') closeDecalGizmo();
            return;
        }
        // 2. Cancel Line start or Tape polyline
        if (typeof lineStartPoint !== 'undefined' && lineStartPoint) {
            lineStartPoint = null;
            lineStartNormal = null;
            lineStartNdc = null;
            if (typeof linePreviewLine !== 'undefined' && linePreviewLine) linePreviewLine.visible = false;
            showToast(currentLang === 'fr' ? "Tracé de ligne annulé." : "Line start cancelled.");
            return;
        }
        if (typeof tapePoints !== 'undefined' && tapePoints.length > 0) {
            if (typeof clearTapePreview === 'function') clearTapePreview();
            showToast(currentLang === 'fr' ? "Ruban de masquage effacé." : "Masking tape cleared.");
            return;
        }
        // 3. Close any open modal
        closeAllModals();
        return;
    }

    // Block Ctrl+Z / Ctrl+Y when any modal is open or inside text inputs so we never silently mutate the mesh behind a dialog
    if (!isTextField && !isAnyModalOpen() && (e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
            if (typeof redoColor === 'function') redoColor();
        } else {
            if (typeof undoColor === 'function') undoColor();
        }
        return;
    }
    if (!isTextField && !isAnyModalOpen() && (e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        if (typeof redoColor === 'function') redoColor();
        return;
    }

    // NEVER intercept Ctrl/Cmd/Alt browser shortcuts (Ctrl+C, Ctrl+S, Ctrl+R, Ctrl+P, Ctrl+A, etc.)
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTextField || tag === 'SELECT') return;

    // `?` toggles Keyboard Shortcuts cheatsheet
    if (e.key === '?') {
        e.preventDefault();
        const sm = document.getElementById('shortcuts-modal');
        if (sm && sm.classList.contains('open')) closeShortcutsModal();
        else if (!isAnyModalOpen()) openShortcutsModal();
        return;
    }

    if (isAnyModalOpen()) return;

    // Live 3D Stamp Ghost Preview shortcuts (Q/E rotate, +/- scale!)
    const inStampMode = (typeof isTextStampingMode !== 'undefined' && isTextStampingMode) ||
        (typeof isStencilStampingMode !== 'undefined' && isStencilStampingMode) ||
        (typeof isQRStampingMode !== 'undefined' && isQRStampingMode) ||
        (typeof isBatchPlacementMode !== 'undefined' && isBatchPlacementMode);

    if (inStampMode && typeof adjustActiveStampTransform === 'function') {
        if (key === 'q') { e.preventDefault(); adjustActiveStampTransform(-15, 1); return; }
        if (key === 'e') { e.preventDefault(); adjustActiveStampTransform(15, 1); return; }
        if (key === '+' || key === '=' || key === ']') { e.preventDefault(); adjustActiveStampTransform(0, 1.12); return; }
        if (key === '-' || key === '_' || key === '[') { e.preventDefault(); adjustActiveStampTransform(0, 0.88); return; }
    }

    // Masking Tape keyboard shortcuts
    if (typeof activeTool !== 'undefined' && activeTool === 'tape' && typeof tapePoints !== 'undefined' && tapePoints.length > 0) {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (typeof executeTapeCutPaint === 'function') executeTapeCutPaint(tapePoints.length >= 3 ? 'loop' : 'stripe');
            return;
        }
        if (e.key === 'Backspace') {
            e.preventDefault();
            if (typeof undoLastTapePoint === 'function') undoLastTapePoint();
            return;
        }
    }

    // Quick AMS filament slot selection: keys 1..9 (supports BOTH QWERTY & French AZERTY Shift+Digit1..9!)
    const digitMatch = /^Digit([1-9])$/.exec(e.code || '') || /^Numpad([1-9])$/.exec(e.code || '');
    if ((key >= '1' && key <= '9') || digitMatch) {
        const idx = (digitMatch ? parseInt(digitMatch[1], 10) : parseInt(key, 10)) - 1;
        if (typeof filamentSlots !== 'undefined' && idx >= 0 && idx < filamentSlots.length && typeof selectSlot === 'function') {
            selectSlot(idx);
            if (typeof updateContextToolbar === 'function') updateContextToolbar();
        }
        return;
    }

    switch (key) {
        case 'v': selectTool('view'); break;
        case 'b': selectTool('brush'); break;
        case 'd': selectTool('airbrush'); break;
        case 'l': selectTool('line'); break;
        case 'f': selectTool('bucket'); break;
        case 'w': selectTool('wand'); break;
        case 'g': selectTool('shell'); break;
        case 'x': selectTool('tape'); break;
        case 'i': selectTool('dropper'); break;
        case 'e': selectTool('eraser'); break;
        case 't': if (typeof openTextModal === 'function') openTextModal(); break;
        case 'q': if (typeof openQRBatchModal === 'function') openQRBatchModal('qr'); break;
        case 'r': if (typeof openReliefModal === 'function') openReliefModal(); break;
        case 'c': if (typeof openCavityModal === 'function') openCavityModal(); break;
        case 'm': if (typeof oneClickMedallionMaster === 'function') oneClickMedallionMaster(); break;
        case 'p': if (typeof openDecalModal === 'function') openDecalModal(); break;
        case 's': if (typeof openStencilModal === 'function') openStencilModal(); break;
        case 'k': if (typeof openSplitterModal === 'function') openSplitterModal(); break;
        case 'a': if (typeof openAutoPaintAIModal === 'function') openAutoPaintAIModal(); break;
        case ' ':
            if (tag === 'BUTTON' || tag === 'A') return;
            e.preventDefault();
            resetCamera();
            break;
        case '[':
        case '-':
        case '_': {
            const sl = document.getElementById('slider-brush-size');
            if (sl) {
                const cur = parseFloat(sl.value) || 2;
                const next = Math.max(parseFloat(sl.min) || 0.2, +(cur * 0.82).toFixed(2));
                setBrushRadius(next);
            }
            break;
        }
        case ']':
        case '=':
        case '+': {
            const sl = document.getElementById('slider-brush-size');
            if (sl) {
                const cur = parseFloat(sl.value) || 2;
                const next = Math.min(parseFloat(sl.max) || 50, +(cur * 1.22).toFixed(2));
                setBrushRadius(next);
            }
            break;
        }
    }
}

// ==========================================
// SHARE DESIGN MODAL (CANONICAL URL + FREE WATERMARKED SNAPSHOT)
// ==========================================

const CANONICAL_STUDIO_SHARE_URL = 'https://studios-pro.com/?ref=multicolor-3mf-painter';

function openShareDesignModal() {
    const modal = document.getElementById('share-design-modal');
    const urlInput = document.getElementById('share-link-input');
    if (urlInput) urlInput.value = CANONICAL_STUDIO_SHARE_URL;
    if (modal) modal.classList.add('open');
    if (typeof refreshIcons === 'function') refreshIcons();
}

function closeShareDesignModal() {
    const modal = document.getElementById('share-design-modal');
    if (modal) modal.classList.remove('open');
}

function downloadShareSnapshot() {
    if (!renderer || !scene || !camera) return;
    const prevRing = brushHelperRing ? brushHelperRing.visible : false;
    if (brushHelperRing) brushHelperRing.visible = false;
    if (typeof setV6HelpersVisible === 'function') setV6HelpersVisible(false);
    renderer.render(scene, camera);
    if (typeof setV6HelpersVisible === 'function') setV6HelpersVisible(true);
    if (brushHelperRing) brushHelperRing.visible = prevRing;

    const src = renderer.domElement;
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const ctx = out.getContext('2d');
    ctx.drawImage(src, 0, 0);

    // Subtle Studios-Pro watermark on Free plan; clean export on Pro!
    const isPro = (typeof window.isStudiosProPremium === 'function') && window.isStudiosProPremium();
    if (!isPro) {
        const pad = Math.round(Math.max(16, out.width * 0.018));
        const fontSize = Math.round(Math.max(14, out.width * 0.016));
        ctx.font = `700 ${fontSize}px Outfit, Inter, sans-serif`;
        const text = 'STUDIOS-PRO.COM • MultiColor 3MF Painter';
        const tw = ctx.measureText(text).width;
        const bx = out.width - tw - pad * 2.2;
        const by = out.height - fontSize - pad * 1.9;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        ctx.fillRect(bx, by, tw + pad * 1.4, fontSize + pad * 0.9);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by, tw + pad * 1.4, fontSize + pad * 0.9);
        ctx.fillStyle = '#e0f2fe';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, bx + pad * 0.7, by + (fontSize + pad * 0.9) * 0.52);
    }

    out.toBlob((blob) => {
        if (!blob) return;
        if (typeof downloadBlob === 'function') {
            downloadBlob(blob, 'StudiosPro_MultiColor_Creation.png', true);
        }
        showToast(t('toastSnapshotSaved', 'HD Design photo saved!'));
    }, 'image/png');
}

function copyShareLink() {
    const urlInput = document.getElementById('share-link-input');
    const txt = (urlInput && urlInput.value) ? urlInput.value : CANONICAL_STUDIO_SHARE_URL;
    const fallbackCopy = () => {
        const ta = document.createElement('textarea');
        ta.value = txt;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); showToast(t('toastLinkCopied', 'Link copied to clipboard!')); } catch (_) {}
        document.body.removeChild(ta);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => {
            showToast(t('toastLinkCopied', 'Link copied to clipboard!'));
        }).catch(fallbackCopy);
    } else {
        fallbackCopy();
    }
}

function triggerNativeShare() {
    if (navigator.share) {
        const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
        navigator.share({
            title: isFr ? 'Studios-Pro Peinture 3MF Multicouleur' : 'Studios-Pro MultiColor 3MF Painter',
            text: isFr ? 'Découvrez mon modèle 3D multicouleur prêt pour Bambu AMS !' : 'Check out my multi-color 3D printable design!',
            url: CANONICAL_STUDIO_SHARE_URL
        }).catch(() => {});
    } else {
        copyShareLink();
    }
}

// ==========================================
// MOBILE RESPONSIVE STUDIO SWITCHER
// ==========================================

function setMobileView(view) {
    const tabPanel = document.getElementById('tab-mobile-panel');
    const tabCanvas = document.getElementById('tab-mobile-canvas');
    const bar = document.getElementById('mobile-filament-bar');
    const isPanel = (view === 'panel');

    document.body.classList.toggle('mobile-view-panel', isPanel);
    document.body.classList.toggle('mobile-view-canvas', !isPanel);
    if (tabPanel) tabPanel.classList.toggle('active', isPanel);
    if (tabCanvas) tabCanvas.classList.toggle('active', !isPanel);
    if (bar) bar.style.display = (window.innerWidth <= 900 && !isPanel) ? 'flex' : 'none';
    setTimeout(onWindowResize, 50);
}

function updateMobileFilamentBar() {
    const bar = document.getElementById('mobile-filament-bar');
    if (!bar || !Array.isArray(filamentSlots)) return;
    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    bar.innerHTML = filamentSlots.map((slot, i) => `
        <button class="mobile-color-chip ${i === activeSlotIndex ? 'active' : ''}"
                style="background:${esc(slot.color)}"
                title="${esc(slot.name)}"
                onclick="selectSlot(${i})"></button>
    `).join('');
}

// ==========================================
// DEMO GALLERY FILTER & PROCEDURAL 35 GEOMETRY GENERATOR
// ==========================================

function filterDemoCategory(cat, btn) {
    // Scoped strictly to demo filter bar so Stencil modal category tabs are never affected!
    document.querySelectorAll('.panel-right .demo-filter-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    document.querySelectorAll('.demo-card').forEach(card => {
        const cardCat = card.dataset.cat || 'all';
        card.style.display = (cat === 'all' || cardCat === cat) ? 'block' : 'none';
    });
}

function makePart(geom, tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, slot = null) {
    const g = geom.index ? geom.toNonIndexed() : geom.clone();
    if (geom && typeof geom.dispose === 'function') geom.dispose();
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    if (rx !== 0) g.rotateX(rx);
    if (ry !== 0) g.rotateY(ry);
    if (rz !== 0) g.rotateZ(rz);
    if (tx !== 0 || ty !== 0 || tz !== 0) g.translate(tx, ty, tz);
    g.computeVertexNormals();
    if (slot !== null) g.userData = { slot };
    return g;
}

function combineGeometries(geoms) {
    let totalVerts = 0;
    const prepared = [];
    for (const src of geoms) {
        if (!src) continue;
        const g = src.index ? src.toNonIndexed() : src;
        if (src.index && typeof src.dispose === 'function') src.dispose();
        if (src.userData && src.userData.slot !== undefined) {
            g.userData = { slot: src.userData.slot };
        }
        const pos = g.attributes.position;
        if (!pos) {
            if (typeof g.dispose === 'function') g.dispose();
            continue;
        }
        totalVerts += pos.count;
        prepared.push(g);
    }

    const positions = new Float32Array(totalVerts * 3);
    const triCount = Math.floor(totalVerts / 3);
    const preColors = new Uint8Array(triCount);
    let vOffset = 0;
    let tOffset = 0;

    for (const g of prepared) {
        const pos = g.attributes.position.array;
        positions.set(pos, vOffset * 3);
        const tris = Math.floor(g.attributes.position.count / 3);
        const s = (g.userData && typeof g.userData.slot === 'number') ? g.userData.slot : 0;
        for (let t = 0; t < tris; t++) preColors[tOffset + t] = s;
        vOffset += g.attributes.position.count;
        tOffset += tris;
        if (typeof g.dispose === 'function') g.dispose();
    }

    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    out.computeVertexNormals();
    out.computeBoundingBox();
    // Center X/Z and place flush on bed Y=0
    const cx = (out.boundingBox.min.x + out.boundingBox.max.x) * 0.5;
    const cz = (out.boundingBox.min.z + out.boundingBox.max.z) * 0.5;
    const minY = out.boundingBox.min.y;
    out.translate(-cx, -minY, -cz);
    out.computeBoundingBox();
    out.userData = { preColors };
    return out;
}

function loadDemoModel(name, skipConfirm = false) {
    if (!skipConfirm && currentMesh && currentMesh.geometry) {
        const hasEdits = (typeof historyIndex === 'number' && historyIndex > 0) ||
            (typeof autoSaveDirty === 'boolean' && autoSaveDirty) ||
            (typeof currentModelTitle === 'string' && !currentModelTitle.startsWith('Demo_'));
        if (hasEdits) {
            const msg = typeof t === 'function'
                ? t('confirmLoadDemo', 'Replace your current painted model with this demo? (Unsaved edits will be cleared)')
                : 'Replace your current painted model with this demo?';
            if (!window.confirm(msg)) return;
        }
    }

    const P = [];
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d, 2, 2, 2);
    const S = (r, ws = 24, hs = 18) => new THREE.SphereGeometry(r, ws, hs);
    const C = (rt, rb, h, seg = 24) => new THREE.CylinderGeometry(rt, rb, h, seg, 1);
    const T = (r, tube, rs = 14, ts = 32) => new THREE.TorusGeometry(r, tube, rs, ts);
    const Co = (r, h, seg = 24) => new THREE.ConeGeometry(r, h, seg);

    switch (name) {
        case 'robot':
            P.push(makePart(B(16, 18, 12), 0, 17, 0, 0, 0, 0, 1, 1, 1, 0)); // torso
            P.push(makePart(C(3.0, 3.4, 3.2, 16), 0, 26.8, 0, 0, 0, 0, 1, 1, 1, 2)); // solid neck joint
            P.push(makePart(B(11, 10, 10), 0, 32, 0, 0, 0, 0, 1, 1, 1, 1)); // head
            P.push(makePart(B(8, 3, 2.5), 0, 33, 5.2, 0, 0, 0, 1, 1, 1, 2)); // visor
            P.push(makePart(C(0.7, 0.7, 5, 12), 0, 39.5, 0, 0, 0, 0, 1, 1, 1, 3)); // antenna stem
            P.push(makePart(S(1.6, 16, 12), 0, 42.5, 0, 0, 0, 0, 1, 1, 1, 2)); // antenna ball
            P.push(makePart(B(8, 8, 2), 0, 18, 6.2, 0, 0, 0, 1, 1, 1, 1)); // chest plate
            P.push(makePart(S(2.4, 14, 10), -8.8, 22, 0, 0, 0, 0, 1, 1, 1, 2)); // left shoulder joint
            P.push(makePart(S(2.4, 14, 10), 8.8, 22, 0, 0, 0, 0, 1, 1, 1, 2)); // right shoulder joint
            P.push(makePart(C(2.2, 2.2, 13, 16), -10.2, 16.5, 0, 0, 0, 0.12, 1, 1, 1, 3)); // left arm
            P.push(makePart(C(2.2, 2.2, 13, 16), 10.2, 16.5, 0, 0, 0, -0.12, 1, 1, 1, 3)); // right arm
            P.push(makePart(B(4.5, 8.6, 5), -4.2, 4.3, 0, 0, 0, 0, 1, 1, 1, 0)); // left leg
            P.push(makePart(B(4.5, 8.6, 5), 4.2, 4.3, 0, 0, 0, 0, 1, 1, 1, 0)); // right leg
            break;

        case 'mech':
            P.push(makePart(B(20, 18, 14), 0, 20, 0, 0, 0, 0, 1, 1, 1, 0)); // core chassis
            P.push(makePart(B(8, 9, 9), 0, 31, 1, 0, 0, 0, 1, 1, 1, 1)); // cockpit head
            P.push(makePart(B(6, 2.5, 2), 0, 31.5, 5.5, 0, 0, 0, 1, 1, 1, 2)); // optical slit
            P.push(makePart(B(9, 10, 11), -14, 24, 0, 0, 0, 0.15, 1, 1, 1, 1)); // shoulder L connected
            P.push(makePart(B(9, 10, 11), 14, 24, 0, 0, 0, -0.15, 1, 1, 1, 1)); // shoulder R connected
            P.push(makePart(C(1.8, 2.2, 14, 16), -14, 29, 4, Math.PI / 2, 0, 0, 1, 1, 1, 3)); // cannon L
            P.push(makePart(C(1.8, 2.2, 14, 16), 14, 29, 4, Math.PI / 2, 0, 0, 1, 1, 1, 3)); // cannon R
            P.push(makePart(B(6.5, 12, 8), -6.5, 6, 0, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(B(6.5, 12, 8), 6.5, 6, 0, 0, 0, 0, 1, 1, 1, 0));
            break;

        case 'android':
            P.push(makePart(C(7, 5, 17, 24), 0, 19, 0, 0, 0, 0, 1, 1, 1, 0)); // torso
            P.push(makePart(C(2.6, 3.0, 4.0, 16), 0, 28.0, 0, 0, 0, 0, 1, 1, 1, 0)); // solid neck joint
            P.push(makePart(S(6, 28, 22), 0, 33, 0, 0, 0, 0, 0.9, 1.1, 0.95, 1)); // head
            P.push(makePart(C(5.2, 5.2, 3.2, 24), 0, 33.5, 0.8, Math.PI / 2, 0, 0, 1, 0.4, 1, 2)); // visor
            P.push(makePart(new THREE.OctahedronGeometry(3.2, 0), 0, 21, 5.4, 0, 0, 0, 1, 1, 0.6, 2)); // chest crystal
            P.push(makePart(S(2.5, 14, 12), -7.4, 24.5, 0, 0, 0, 0, 1, 1, 1, 1)); // shoulder L
            P.push(makePart(S(2.5, 14, 12), 7.4, 24.5, 0, 0, 0, 0, 1, 1, 1, 1)); // shoulder R
            P.push(makePart(C(2.2, 1.6, 14, 16), -8.8, 18.5, 0, 0, 0, 0.16, 1, 1, 1, 1)); // arm L connected
            P.push(makePart(C(2.2, 1.6, 14, 16), 8.8, 18.5, 0, 0, 0, -0.16, 1, 1, 1, 1)); // arm R connected
            P.push(makePart(C(3.4, 5.5, 11.5, 24), 0, 5.75, 0, 0, 0, 0, 1, 1, 1, 0)); // grounded base pedestal
            break;

        case 'drone':
            P.push(makePart(B(14, 5, 16), 0, 4.5, 0, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(B(10, 2.2, 12), 0, 1.1, 0, 0, 0, 0, 1, 1, 1, 3)); // flat landing skid base
            P.push(makePart(S(3.2, 20, 16), 0, 4.5, 8.2, 0, 0, 0, 1, 1, 1, 2)); // camera gimbal
            for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
                P.push(makePart(B(14, 2, 2.5), sx * 10, 4.8, sz * 10, 0, sx * sz * -Math.PI / 4, 0, 1, 1, 1, 3));
                P.push(makePart(C(2.2, 2.5, 4, 16), sx * 15, 5.8, sz * 15, 0, 0, 0, 1, 1, 1, 1));
                P.push(makePart(T(6.5, 0.8, 10, 24), sx * 15, 7.2, sz * 15, Math.PI / 2, 0, 0, 1, 1, 1, 2));
            }
            break;

        case 'rocket':
            P.push(makePart(C(7, 8, 24, 32), 0, 18, 0, 0, 0, 0, 1, 1, 1, 0)); // fuselage
            P.push(makePart(Co(7.05, 12, 32), 0, 36, 0, 0, 0, 0, 1, 1, 1, 1)); // nose cone
            P.push(makePart(C(4.5, 6.5, 6.5, 24), 0, 3.25, 0, 0, 0, 0, 1, 1, 1, 3)); // nozzle grounded
            P.push(makePart(T(3.5, 0.9, 12, 24), 0, 21, 7.2, 0, 0, 0, 1, 1, 1, 2)); // porthole rim
            P.push(makePart(S(2.8, 16, 12), 0, 21, 7.1, 0, 0, 0, 1, 1, 0.35, 2)); // porthole glass
            for (let k = 0; k < 4; k++) {
                const ang = (k * Math.PI) / 2;
                P.push(makePart(B(1.8, 11, 7), Math.sin(ang) * 9, 8.5, Math.cos(ang) * 9, 0, ang, 0, 1, 1, 1, 1));
            }
            break;

        case 'ufo':
            P.push(makePart(S(20, 36, 20), 0, 6.5, 0, 0, 0, 0, 1, 0.26, 1, 0)); // saucer hull
            P.push(makePart(S(9.5, 28, 18), 0, 10, 0, 0, 0, 0, 1, 0.85, 1, 2)); // glass dome
            P.push(makePart(T(19.5, 1.1, 12, 36), 0, 6.5, 0, Math.PI / 2, 0, 0, 1, 1, 1, 1)); // rim ring
            for (let k = 0; k < 8; k++) {
                const a = (k * Math.PI * 2) / 8;
                P.push(makePart(S(1.6, 12, 10), Math.cos(a) * 14, 8, Math.sin(a) * 14, 0, 0, 0, 1, 1, 1, 1));
            }
            P.push(makePart(C(4.5, 6.5, 4.5, 24), 0, 2.25, 0, 0, 0, 0, 1, 1, 1, 3)); // solid tractor base
            break;

        case 'alien':
            P.push(makePart(C(5.2, 4, 15, 24), 0, 12.5, 0, 0, 0, 0, 1, 1, 0.75, 0)); // torso
            P.push(makePart(C(2.2, 2.6, 4.5, 16), 0, 20.5, 0, 0, 0, 0, 1, 1, 1, 0)); // solid neck
            P.push(makePart(S(9.5, 28, 22), 0, 28, 0, 0.15, 0, 0, 0.9, 1.25, 1.05, 0)); // head
            P.push(makePart(S(3.2, 18, 14), -3.8, 28, 8.2, 0, -0.3, -0.35, 1.25, 0.65, 0.55, 2)); // eye L
            P.push(makePart(S(3.2, 18, 14), 3.8, 28, 8.2, 0, 0.3, 0.35, 1.25, 0.65, 0.55, 2)); // eye R
            P.push(makePart(S(2.0, 12, 10), -5.4, 18.2, 0, 0, 0, 0, 1, 1, 1, 1)); // shoulder L
            P.push(makePart(S(2.0, 12, 10), 5.4, 18.2, 0, 0, 0, 0, 1, 1, 1, 1)); // shoulder R
            P.push(makePart(C(1.6, 1.4, 13, 12), -6.5, 12.8, 0, 0, 0, 0.16, 1, 1, 1, 1)); // arm L connected
            P.push(makePart(C(1.6, 1.4, 13, 12), 6.5, 12.8, 0, 0, 0, -0.16, 1, 1, 1, 1)); // arm R connected
            P.push(makePart(C(5.2, 6.8, 5.5, 24), 0, 2.75, 0, 0, 0, 0, 1, 1, 1, 3)); // base
            break;

        case 'xenomorph':
            P.push(makePart(C(5.5, 4, 16, 24), 0, 13.5, 0, 0, 0, 0, 1, 1, 0.85, 0));
            P.push(makePart(S(7.5, 24, 18), 0, 28, -4, -0.2, 0, 0, 0.75, 0.85, 1.9, 0));
            P.push(makePart(B(4, 3, 5), 0, 24, 7, 0, 0, 0, 1, 1, 1, 3));
            for (let i = 0; i < 4; i++) {
                P.push(makePart(B(2.2, 5.5, 2.6), 0, 20.5 - i * 3.5, -5.0, -0.4, 0, 0, 1, 1, 1, 1));
            }
            P.push(makePart(C(6, 7.5, 6, 24), 0, 3, 0, 0, 0, 0, 1, 1, 1, 3));
            break;

        case 'cyclops':
            P.push(makePart(S(11, 28, 22), 0, 17, 0, 0, 0, 0, 1, 1.15, 1, 0));
            P.push(makePart(S(5.2, 22, 18), 0, 19, 8.8, 0, 0, 0, 1, 1, 0.65, 1));
            P.push(makePart(S(2.4, 16, 12), 0, 19, 11.4, 0, 0, 0, 1, 1, 0.5, 2));
            P.push(makePart(C(8.5, 10.5, 3, 28), 0, 1.5, 0, 0, 0, 0, 1, 1, 1, 1)); // grounded skirt base
            for (let k = 0; k < 6; k++) {
                const a = (k * Math.PI * 2) / 6;
                P.push(makePart(C(2.2, 1.4, 10, 16), Math.cos(a) * 7.5, 5.2, Math.sin(a) * 7.5, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35, 1, 1, 1, 1));
            }
            break;

        case 'tripod':
            P.push(makePart(S(11, 28, 20), 0, 25, 0, 0, 0, 0, 1.15, 0.68, 1.15, 0));
            P.push(makePart(S(3.2, 16, 14), 0, 25, 11, 0, 0, 0, 1, 1, 0.7, 2));
            for (let k = 0; k < 3; k++) {
                const a = (k * Math.PI * 2) / 3;
                P.push(makePart(C(1.8, 1.4, 25, 16), Math.cos(a) * 9.5, 12.2, Math.sin(a) * 9.5, -Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25, 1, 1, 1, 3));
                P.push(makePart(C(2.8, 3.4, 2.5, 16), Math.cos(a) * 12.5, 1.25, Math.sin(a) * 12.5, 0, 0, 0, 1, 1, 1, 1));
            }
            break;

        case 'astronaut':
            P.push(makePart(B(14, 16, 10), 0, 16, 0, 0, 0, 0, 1, 1, 1, 1)); // white suit
            P.push(makePart(B(11, 13, 6), 0, 17, -7, 0, 0, 0, 1, 1, 1, 0)); // backpack
            P.push(makePart(S(8.5, 28, 22), 0, 30.5, 0, 0, 0, 0, 1, 1, 1, 1)); // helmet
            P.push(makePart(S(6.5, 24, 18), 0, 30.5, 3.4, 0, 0, 0, 1.02, 0.85, 0.85, 2)); // gold visor
            P.push(makePart(C(2.4, 2.2, 12, 16), -8.8, 17, 0, 0, 0, 0.22, 1, 1, 1, 1));
            P.push(makePart(C(2.4, 2.2, 12, 16), 8.8, 17, 0, 0, 0, -0.22, 1, 1, 1, 1));
            P.push(makePart(C(2.8, 3.2, 9, 16), -4, 4.5, 0, 0, 0, 0, 1, 1, 1, 1));
            P.push(makePart(C(2.8, 3.2, 9, 16), 4, 4.5, 0, 0, 0, 0, 1, 1, 1, 1));
            break;

        case 'knight':
            // Watertight closed full-sphere dome (zero open hemisphere boundary!)
            P.push(makePart(C(10, 11, 20, 28), 0, 12, 0, 0, 0, 0, 1, 1, 1.05, 0));
            P.push(makePart(S(10, 28, 20), 0, 21.5, 0, 0, 0, 0, 1, 0.88, 1.05, 0));
            P.push(makePart(B(11, 3, 5), 0, 17, 9, 0, 0, 0, 1, 1, 1, 2)); // visor
            P.push(makePart(B(3, 8, 14), 0, 30, -1, 0.2, 0, 0, 1, 1, 1, 1)); // red plume
            P.push(makePart(C(11, 12.5, 3, 28), 0, 1.5, 0, 0, 0, 0, 1, 1, 1, 3)); // collar base
            break;

        case 'wizard':
            P.push(makePart(C(5, 11, 20, 24), 0, 10, 0, 0, 0, 0, 1, 1, 1, 0)); // robe
            P.push(makePart(S(5.2, 22, 16), 0, 22.8, 0, 0, 0, 0, 1, 1, 1, 3)); // head
            P.push(makePart(Co(4.5, 7, 16), 0, 19.8, 3.5, Math.PI, 0, 0, 1, 1, 0.7, 1)); // beard
            P.push(makePart(C(11, 11, 1.6, 28), 0, 26.8, 0, 0, 0, 0, 1, 1, 1, 2)); // brim
            P.push(makePart(Co(6.2, 16, 24), 0, 34.8, 0, -0.15, 0, 0, 1, 1, 1, 2)); // pointy hat
            // Solid sleeve arm + hand physically gripping staff (zero floating parts!)
            P.push(makePart(C(2.2, 1.7, 7.2, 16), 7.4, 15.2, 1.2, 0, 0, -1.25, 1, 1, 1, 0)); // right sleeve arm
            P.push(makePart(S(1.8, 12, 10), 10.6, 14.5, 2, 0, 0, 0, 1, 1, 1, 3)); // hand gripping staff
            P.push(makePart(C(1.1, 1.1, 26, 14), 10.8, 13, 2, 0, 0, 0, 1, 1, 1, 3)); // grounded staff
            P.push(makePart(new THREE.OctahedronGeometry(2.6, 0), 10.8, 27.2, 2, 0, 0, 0, 1, 1.2, 1, 1)); // crystal
            break;

        case 'ninja':
            P.push(makePart(B(13, 16, 9), 0, 16, 0, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(S(6.5, 24, 18), 0, 28.5, 0, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(B(8, 2.4, 2), 0, 29, 5.8, 0, 0, 0, 1, 1, 1, 2)); // eye slit
            P.push(makePart(T(6.6, 0.9, 10, 24), 0, 31, 0, Math.PI / 2, 0, 0, 1, 1, 1, 1)); // headband
            P.push(makePart(B(1.4, 24, 2.2), 0, 21.5, -5.2, 0, 0, 0.55, 1, 1, 1, 3)); // katana 1 anchored to back
            P.push(makePart(B(1.4, 24, 2.2), 0, 21.5, -5.2, 0, 0, -0.55, 1, 1, 1, 3)); // katana 2 anchored to back
            P.push(makePart(B(4.2, 8, 5), -3.8, 4, 0, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(B(4.2, 8, 5), 3.8, 4, 0, 0, 0, 0, 1, 1, 1, 0));
            break;

        case 'moai':
            P.push(makePart(B(16, 30, 14), 0, 15, 0, -0.06, 0, 0, 1, 1, 1, 0));
            P.push(makePart(B(17, 4, 15.5), 0, 25, 1.2, 0, 0, 0, 1, 1, 1, 0)); // brow ridge
            P.push(makePart(B(4.5, 12, 6), 0, 17, 8, -0.15, 0, 0, 1, 1, 1, 1)); // nose
            P.push(makePart(B(10, 2.5, 3), 0, 8, 6.8, 0, 0, 0, 1, 1, 1, 1)); // lips
            P.push(makePart(C(6.8, 7.5, 7, 20), 0, 33.5, -0.5, 0, 0, 0, 1, 1, 1, 2)); // pukao topknot
            break;

        case 'chess':
            P.push(makePart(C(11, 12.5, 4, 32), 0, 2, 0, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(C(6, 10, 8, 32), 0, 8, 0, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(C(5, 6.5, 17, 32), 0, 20.5, 0, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(T(6.2, 1.3, 12, 32), 0, 29, 0, Math.PI / 2, 0, 0, 1, 1, 1, 1));
            P.push(makePart(C(7.5, 5.2, 6.5, 32), 0, 33, 0, 0, 0, 0, 1, 1, 1, 1));
            P.push(makePart(B(2.2, 7.5, 2.2), 0, 39.5, 0, 0, 0, 0, 1, 1, 1, 2));
            P.push(makePart(B(6.5, 2.2, 2.2), 0, 40.5, 0, 0, 0, 0, 1, 1, 1, 2));
            break;

        case 'trophy':
            // Watertight closed full-loop handles tucked inside cup walls (zero open half-torus holes!)
            P.push(makePart(B(16, 6, 16), 0, 3, 0, 0, 0, 0, 1, 1, 1, 3)); // base plinth
            P.push(makePart(C(3.5, 5.5, 10, 24), 0, 11, 0, 0, 0, 0, 1, 1, 1, 1)); // stem
            P.push(makePart(C(11, 4.5, 16, 32), 0, 24, 0, 0, 0, 0, 1, 1, 1, 1)); // cup
            P.push(makePart(T(11, 1.1, 12, 32), 0, 32, 0, Math.PI / 2, 0, 0, 1, 1, 1, 2)); // rim
            P.push(makePart(T(5.5, 1.4, 12, 28), -9.6, 25, 0, 0, 0, 0, 1, 1.05, 1, 1)); // closed loop L
            P.push(makePart(T(5.5, 1.4, 12, 28), 9.6, 25, 0, 0, 0, 0, 1, 1.05, 1, 1)); // closed loop R
            break;

        case 'cat':
            P.push(makePart(C(8.8, 9.5, 2.8, 28), 0, 1.4, 0, 0, 0, 0, 1, 1, 0.95, 0)); // flat grounded base
            P.push(makePart(S(11, 28, 22), 0, 12.2, 0, 0, 0, 0, 1, 1.05, 0.95, 0));
            P.push(makePart(S(9.5, 28, 22), 0, 27, 0.5, 0, 0, 0, 1.05, 0.92, 0.95, 0));
            P.push(makePart(Co(3.6, 7.5, 16), -6.5, 36.2, 0.5, 0, 0, 0.25, 1, 1, 0.7, 1));
            P.push(makePart(Co(3.6, 7.5, 16), 6.5, 36.2, 0.5, 0, 0, -0.25, 1, 1, 0.7, 1));
            P.push(makePart(T(7.2, 1.2, 12, 28), 0, 20, 0, Math.PI / 2, 0, 0, 1, 1, 1, 1)); // collar
            P.push(makePart(S(2.2, 16, 12), 0, 18.5, 7.5, 0, 0, 0, 1, 1, 1, 2)); // gold bell
            P.push(makePart(S(1.4, 12, 10), 0, 26.5, 9.2, 0, 0, 0, 1, 1, 1, 1)); // nose
            break;

        case 'bear':
            P.push(makePart(C(8.8, 9.5, 2.8, 28), 0, 1.4, 0, 0, 0, 0, 1, 1, 0.95, 0)); // flat grounded base
            P.push(makePart(S(10.5, 28, 20), 0, 11.8, 0, 0, 0, 0, 1, 1.1, 0.95, 0));
            P.push(makePart(S(9, 28, 20), 0, 26, 0.5, 0, 0, 0, 1, 0.95, 0.95, 0));
            P.push(makePart(S(3.2, 16, 14), -7, 33.5, 0, 0, 0, 0, 1, 1, 0.6, 1));
            P.push(makePart(S(3.2, 16, 14), 7, 33.5, 0, 0, 0, 0, 1, 1, 0.6, 1));
            P.push(makePart(S(4.2, 20, 16), 0, 24.5, 7.8, 0, 0, 0, 1.1, 0.85, 0.85, 1)); // muzzle
            P.push(makePart(S(1.5, 12, 10), 0, 25.5, 11.2, 0, 0, 0, 1, 1, 1, 3)); // nose
            P.push(makePart(S(4, 16, 14), -6.5, 3.2, 5, 0, 0, 0, 1, 0.75, 1.3, 1));
            P.push(makePart(S(4, 16, 14), 6.5, 3.2, 5, 0, 0, 0, 1, 0.75, 1.3, 1));
            break;

        case 'panda':
            P.push(makePart(C(9.2, 10.2, 2.8, 28), 0, 1.4, 0, 0, 0, 0, 1, 1, 0.95, 1)); // flat grounded base
            P.push(makePart(S(11, 28, 22), 0, 12, 0, 0, 0, 0, 1, 1.05, 0.95, 1)); // white torso
            P.push(makePart(S(9.5, 28, 22), 0, 26.2, 0.8, 0, 0, 0, 1.05, 0.95, 0.95, 1)); // white head
            P.push(makePart(S(3.4, 16, 14), -7.2, 33.5, 0, 0, 0, 0, 1, 1, 0.6, 0)); // black ears
            P.push(makePart(S(3.4, 16, 14), 7.2, 33.5, 0, 0, 0, 0, 1, 1, 0.6, 0));
            P.push(makePart(S(2.8, 16, 12), -3.8, 27, 8.8, 0, 0, -0.3, 1.15, 0.85, 0.55, 0)); // eye patches
            P.push(makePart(S(2.8, 16, 12), 3.8, 27, 8.8, 0, 0, 0.3, 1.15, 0.85, 0.55, 0));
            // Arm + paw gripping bamboo stalk (zero floating bamboo!)
            P.push(makePart(S(3.2, 14, 12), 8.2, 14.5, 4.5, 0, 0, -0.35, 1.15, 0.85, 1.1, 0)); // black arm/paw
            P.push(makePart(C(1.3, 1.3, 22, 14), 10.2, 11.2, 5.0, 0, 0, -0.1, 1, 1, 1, 2)); // grounded bamboo stalk
            P.push(makePart(S(4.2, 16, 14), -6.5, 3.2, 4.5, 0, 0, 0, 1, 0.8, 1.2, 0));
            P.push(makePart(S(4.2, 16, 14), 6.5, 3.2, 4.5, 0, 0, 0, 1, 0.8, 1.2, 0));
            break;

        case 'penguin':
            P.push(makePart(S(11, 28, 22), 0, 15, 0, 0, 0, 0, 1, 1.35, 0.95, 0));
            P.push(makePart(S(8.5, 24, 18), 0, 13.5, 3.8, 0, 0, 0, 0.95, 1.1, 0.78, 1)); // white belly
            P.push(makePart(Co(2.6, 6, 16), 0, 25, 10.5, Math.PI / 2, 0, 0, 1, 1, 0.7, 2)); // beak
            P.push(makePart(S(3.2, 14, 12), -10.5, 15, 0, 0, 0, 0.45, 0.35, 2.2, 0.75, 0)); // flipper L
            P.push(makePart(S(3.2, 14, 12), 10.5, 15, 0, 0, 0, -0.45, 0.35, 2.2, 0.75, 0)); // flipper R
            P.push(makePart(B(5.5, 2.4, 7.5), -4.5, 1.2, 3, 0, 0.25, 0, 1, 1, 1, 2)); // foot L
            P.push(makePart(B(5.5, 2.4, 7.5), 4.5, 1.2, 3, 0, -0.25, 0, 1, 1, 1, 2)); // foot R
            break;

        case 'duck':
            P.push(makePart(C(8.5, 9.5, 2.4, 28), 0, 1.2, -1, 0, 0, 0, 0.92, 1, 1.25, 2)); // flat pond base
            P.push(makePart(S(11, 28, 22), 0, 9.5, -1, 0, 0, 0, 0.95, 0.8, 1.3, 2));
            P.push(makePart(S(7.5, 24, 20), 0, 21, 7.5, 0, 0, 0, 1, 1, 1, 2));
            P.push(makePart(S(4.2, 18, 14), 0, 19.5, 14.5, 0, 0, 0, 1.15, 0.42, 1.1, 1)); // orange beak
            P.push(makePart(S(3.5, 14, 12), -8.5, 11, -1, 0, 0, 0.2, 0.45, 0.9, 1.5, 2));
            P.push(makePart(S(3.5, 14, 12), 8.5, 11, -1, 0, 0, -0.2, 0.45, 0.9, 1.5, 2));
            break;

        case 'frog':
            P.push(makePart(C(9.5, 10.5, 2.4, 28), 0, 1.2, 0, 0, 0, 0, 1.1, 1, 1.1, 2)); // flat bed contact
            P.push(makePart(S(11, 28, 20), 0, 8, 0, 0, 0, 0, 1.15, 0.72, 1.15, 2));
            P.push(makePart(S(8, 22, 16), 0, 6.2, 2.2, 0, 0, 0, 1, 0.65, 1, 1)); // pale belly
            P.push(makePart(S(3.6, 18, 14), -5.2, 15.5, 6.5, 0, 0, 0, 1, 1, 1, 2)); // eye bulb L
            P.push(makePart(S(3.6, 18, 14), 5.2, 15.5, 6.5, 0, 0, 0, 1, 1, 1, 2)); // eye bulb R
            P.push(makePart(S(1.8, 12, 10), -5.2, 15.8, 9.2, 0, 0, 0, 1, 1, 0.6, 0)); // pupil
            P.push(makePart(S(1.8, 12, 10), 5.2, 15.8, 9.2, 0, 0, 0, 1, 1, 0.6, 0));
            P.push(makePart(B(5, 2.2, 7), -9, 1.1, 5, 0, 0.4, 0, 1, 1, 1, 2));
            P.push(makePart(B(5, 2.2, 7), 9, 1.1, 5, 0, -0.4, 0, 1, 1, 1, 2));
            break;

        case 'owl':
            P.push(makePart(C(11, 12, 3, 24), 0, 1.5, 0, 0, 0, 0, 1, 1, 1, 3)); // wood perch
            P.push(makePart(S(10, 28, 20), 0, 14, 0, 0, 0, 0, 1, 1.25, 0.95, 0));
            P.push(makePart(S(8.2, 24, 18), 0, 27.5, 0.5, 0, 0, 0, 1.05, 0.95, 0.95, 0));
            P.push(makePart(Co(2.8, 6.5, 12), -6.2, 35.5, 0.5, 0, 0, 0.35, 1, 1, 1, 1)); // ear tuft L
            P.push(makePart(Co(2.8, 6.5, 12), 6.2, 35.5, 0.5, 0, 0, -0.35, 1, 1, 1, 1)); // ear tuft R
            P.push(makePart(T(3.1, 0.8, 10, 20), -3.5, 28, 7.8, 0, 0, 0, 1, 1, 1, 2));
            P.push(makePart(T(3.1, 0.8, 10, 20), 3.5, 28, 7.8, 0, 0, 0, 1, 1, 1, 2));
            P.push(makePart(Co(2, 4, 12), 0, 26.2, 9.8, Math.PI * 0.75, 0, 0, 1, 1, 1, 2)); // beak
            break;

        case 'whale':
            P.push(makePart(C(8.5, 9.8, 2.4, 28), 0, 1.2, 2, 0, 0, 0, 0.85, 1, 1.35, 1)); // flat ocean base
            P.push(makePart(S(12, 32, 24), 0, 10, 2, 0, 0, 0, 0.9, 0.82, 1.55, 0));
            P.push(makePart(S(10.5, 28, 20), 0, 6.8, 3.2, 0, 0, 0, 0.85, 0.65, 1.4, 1)); // underbelly
            P.push(makePart(B(16, 1.6, 7), 0, 10, -17, 0.25, 0, 0, 1, 1, 1, 0)); // tail fluke connected
            P.push(makePart(B(8, 1.5, 4.5), -10.5, 7, 3, 0, 0.3, -0.25, 1, 1, 1, 0)); // left pectoral fin
            P.push(makePart(B(8, 1.5, 4.5), 10.5, 7, 3, 0, -0.3, 0.25, 1, 1, 1, 0)); // right pectoral fin
            P.push(makePart(S(2.2, 12, 10), 0, 19.8, 6, 0, 0, 0, 1, 1.6, 1, 2)); // splash
            break;

        case 'dino':
            P.push(makePart(S(10, 24, 18), 0, 14, -2, 0.35, 0, 0, 0.85, 1.25, 1.15, 2));
            P.push(makePart(B(11, 10, 14), 0, 27, 7, 0, 0, 0, 1, 1, 1, 2)); // head
            P.push(makePart(B(9, 3, 12), 0, 21.5, 8, 0.15, 0, 0, 1, 1, 1, 1)); // jaw
            P.push(makePart(Co(3.8, 16, 18), 0, 10, -14, -Math.PI * 0.42, 0, 0, 1, 1, 1, 2)); // tail
            P.push(makePart(B(4.5, 9, 6), -5.5, 4.5, -1, 0, 0, 0, 1, 1, 1, 2));
            P.push(makePart(B(4.5, 9, 6), 5.5, 4.5, -1, 0, 0, 0, 1, 1, 1, 2));
            break;

        case 'dragon':
            P.push(makePart(C(8.5, 9.8, 2.8, 12), 0, 1.4, 0, 0, 0, 0, 0.95, 1, 1.1, 1)); // flat low-poly base
            P.push(makePart(new THREE.IcosahedronGeometry(10.5, 1), 0, 13, 0, 0, 0, 0, 0.9, 1.2, 1.1, 1));
            P.push(makePart(new THREE.IcosahedronGeometry(7.2, 1), 0, 27, 4, 0, 0, 0, 0.9, 0.95, 1.2, 1));
            P.push(makePart(Co(2.2, 11, 6), -4.5, 35, 1, -0.35, 0, 0.35, 1, 1, 1, 2));
            P.push(makePart(Co(2.2, 11, 6), 4.5, 35, 1, -0.35, 0, -0.35, 1, 1, 1, 2));
            for (let s = 0; s < 4; s++) {
                P.push(makePart(Co(2.2, 5.5, 5), 0, 23 - s * 4.5, -7 - s * 1.2, -1.1, 0, 0, 1, 1, 1, 2));
            }
            break;

        case 'cottage':
            P.push(makePart(B(22, 15, 18), 0, 7.5, 0, 0, 0, 0, 1, 1, 1, 1)); // walls
            P.push(makePart(Co(17.5, 13, 4), 0, 21.5, 0, 0, Math.PI / 4, 0, 1, 1, 1, 2)); // roof
            P.push(makePart(B(3.5, 8, 3.5), 6, 23, -4, 0, 0, 0, 1, 1, 1, 0)); // chimney
            P.push(makePart(B(5, 9, 1.5), 0, 4.5, 9.2, 0, 0, 0, 1, 1, 1, 3)); // door
            P.push(makePart(B(4, 4, 1.4), -6.5, 8, 9.2, 0, 0, 0, 1, 1, 1, 2));
            P.push(makePart(B(4, 4, 1.4), 6.5, 8, 9.2, 0, 0, 0, 1, 1, 1, 2));
            break;

        case 'castle':
            P.push(makePart(C(11, 12.5, 24, 28), 0, 12, 0, 0, 0, 0, 1, 1, 1, 3));
            P.push(makePart(C(13, 12.5, 4, 28), 0, 25, 0, 0, 0, 0, 1, 1, 1, 0));
            for (let k = 0; k < 8; k++) {
                const a = (k * Math.PI * 2) / 8;
                P.push(makePart(B(3.5, 4, 3.5), Math.cos(a) * 11, 29, Math.sin(a) * 11, 0, -a, 0, 1, 1, 1, 3));
            }
            P.push(makePart(Co(10, 12, 24), 0, 32, 0, 0, 0, 0, 1, 1, 1, 1));
            P.push(makePart(B(5.5, 9, 2), 0, 4.5, 11.8, 0, 0, 0, 1, 1, 1, 0));
            break;

        case 'lighthouse':
            P.push(makePart(C(13, 14, 3, 28), 0, 1.5, 0, 0, 0, 0, 1, 1, 1, 3));
            P.push(makePart(C(7.5, 11, 14, 28), 0, 10, 0, 0, 0, 0, 1, 1, 1, 1));
            P.push(makePart(C(5.8, 7.5, 12, 28), 0, 23, 0, 0, 0, 0, 1, 1, 1, 2));
            P.push(makePart(C(8, 8, 2, 28), 0, 30, 0, 0, 0, 0, 1, 1, 1, 3));
            P.push(makePart(C(5.2, 5.2, 6, 24), 0, 34, 0, 0, 0, 0, 1, 1, 1, 2)); // beacon glass
            P.push(makePart(Co(6.5, 6, 24), 0, 40, 0, 0, 0, 0, 1, 1, 1, 1)); // roof
            break;

        case 'car':
            P.push(makePart(B(16, 7, 30), 0, 6.5, 0, 0, 0, 0, 1, 1, 1, 1)); // chassis
            P.push(makePart(B(13, 6.5, 15), 0, 13, -2, 0, 0, 0, 1, 1, 1, 2)); // cabin
            P.push(makePart(B(12.2, 4.2, 16), 0, 13.2, -2, 0, 0, 0, 1, 1, 1, 3)); // windows
            for (const [wx, wz] of [[-8.5, 9.5], [8.5, 9.5], [-8.5, -9.5], [8.5, -9.5]]) {
                P.push(makePart(C(4.2, 4.2, 2.8, 24), wx, 4.2, wz, 0, 0, Math.PI / 2, 1, 1, 1, 0));
            }
            break;

        case 'mug': {
            // Truly hollow thick-walled watertight mug (closed Lathe profile) + inner coffee + closed full-loop handle!
            const mugPts = [
                new THREE.Vector2(0.001, 0),
                new THREE.Vector2(10.8, 0),
                new THREE.Vector2(11.2, 0.8),
                new THREE.Vector2(11.2, 21.4),
                new THREE.Vector2(10.5, 22.0),
                new THREE.Vector2(9.4, 22.0),
                new THREE.Vector2(9.0, 21.3),
                new THREE.Vector2(9.0, 2.6),
                new THREE.Vector2(0.001, 2.6)
            ];
            P.push(makePart(new THREE.LatheGeometry(mugPts, 36), 0, 0, 0, 0, 0, 0, 1, 1, 1, 1)); // hollow mug body
            P.push(makePart(C(8.95, 8.95, 1.4, 32), 0, 17.5, 0, 0, 0, 0, 1, 1, 1, 3)); // recessed coffee surface
            P.push(makePart(T(6.2, 1.75, 14, 32), 10.6, 11.2, 0, 0, 0, 0, 1, 1.05, 1, 2)); // watertight closed handle
            break;
        }

        case 'gamepad':
            P.push(makePart(B(32, 6, 16), 0, 3, 0, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(C(5.5, 5.5, 6, 24), -13, 3, -5, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(C(5.5, 5.5, 6, 24), 13, 3, -5, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(B(6.5, 2.2, 2.2), -9, 6.8, 1, 0, 0, 0, 1, 1, 1, 3)); // d-pad H
            P.push(makePart(B(2.2, 2.2, 6.5), -9, 6.8, 1, 0, 0, 0, 1, 1, 1, 3)); // d-pad V
            P.push(makePart(C(1.8, 1.8, 2, 16), 9, 6.8, -1.5, 0, 0, 0, 1, 1, 1, 1)); // A button
            P.push(makePart(C(1.8, 1.8, 2, 16), 12, 6.8, 1.5, 0, 0, 0, 1, 1, 1, 2)); // B button
            P.push(makePart(C(1.8, 1.8, 2, 16), 6, 6.8, 1.5, 0, 0, 0, 1, 1, 1, 2)); // X
            P.push(makePart(C(1.8, 1.8, 2, 16), 9, 6.8, 4.5, 0, 0, 0, 1, 1, 1, 1)); // Y
            break;

        case 'coaster':
            P.push(makePart(C(22, 22, 3.2, 48), 0, 1.6, 0, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(T(20.5, 1.2, 12, 48), 0, 3.3, 0, Math.PI / 2, 0, 0, 1, 1, 1, 2));
            for (let k = 0; k < 5; k++) {
                const a = (k * Math.PI * 2) / 5;
                P.push(makePart(B(13, 1.4, 2.6), 0, 3.7, 0, 0, a, 0, 1, 1, 1, 1));
            }
            P.push(makePart(C(5.5, 5.5, 2.0, 24), 0, 3.8, 0, 0, 0, 0, 1, 1, 1, 2));
            break;

        case 'tag':
            P.push(makePart(B(36, 3.5, 16), 0, 1.75, 0, 0, 0, 0, 1, 1, 1, 0));
            P.push(makePart(T(3.5, 1.1, 12, 24), -20, 1.75, 0, Math.PI / 2, 0, 0, 1, 1, 1, 2)); // keyring loop
            P.push(makePart(B(33, 1.5, 1.2), 0, 4.1, 6.5, 0, 0, 0, 1, 1, 1, 1)); // top border
            P.push(makePart(B(33, 1.5, 1.2), 0, 4.1, -6.5, 0, 0, 0, 1, 1, 1, 1)); // bottom border
            // Embossed monogram stripes inside plate
            P.push(makePart(B(3.2, 1.8, 8), -8, 4.2, 0, 0, 0, 0, 1, 1, 1, 2));
            P.push(makePart(B(3.2, 1.8, 8), 0, 4.2, 0, 0, 0.35, 0, 1, 1, 1, 2));
            P.push(makePart(B(3.2, 1.8, 8), 8, 4.2, 0, 0, 0, 0, 1, 1, 1, 2));
            break;

        default:
            loadDemoModel('robot', skipConfirm);
            return;
    }

    const combined = combineGeometries(P);
    const colors = combined.userData && combined.userData.preColors ? combined.userData.preColors : null;
    if (typeof currentModelTitle !== 'undefined') currentModelTitle = `Demo_${name}`;
    setLoadedGeometry(combined, colors, null, true);
    if (typeof autoSaveDirty !== 'undefined') autoSaveDirty = false;
    if (typeof updateStats === 'function') updateStats();
}

// Floating portal tooltip for left toolbar so overflow-y:auto NEVER clips tooltips!
function initToolbarFloatingTooltips() {
    let tip = document.getElementById('floating-tool-tooltip');
    if (!tip) {
        tip = document.createElement('div');
        tip.id = 'floating-tool-tooltip';
        tip.className = 'floating-tool-tooltip';
        document.body.appendChild(tip);
    }
    document.querySelectorAll('.toolbar-left .tool-btn').forEach(btn => {
        btn.addEventListener('mouseenter', () => {
            const text = btn.getAttribute('data-tooltip');
            if (!text) return;
            const r = btn.getBoundingClientRect();
            tip.textContent = text;
            tip.style.left = `${r.right + 10}px`;
            tip.style.top = `${r.top + r.height * 0.5}px`;
            tip.classList.add('visible');
        });
        btn.addEventListener('mouseleave', () => tip.classList.remove('visible'));
        btn.addEventListener('click', () => tip.classList.remove('visible'));
    });
}

function initModalBackdropClosing() {
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeAllModals();
        });
    });
    const payModal = document.getElementById('local-payment-modal');
    if (payModal) {
        payModal.addEventListener('click', (e) => {
            if (e.target === payModal) {
                payModal.style.display = 'none';
                if (typeof window._clearPendingPaywallAction === 'function') window._clearPendingPaywallAction();
            }
        });
    }
}

// Universal helper to import 2..16 filament palettes from Filament Painting Studio or sibling studios
function applyExternalPalettePayload(palette) {
    if (!Array.isArray(palette) || palette.length < 2 || typeof filamentSlots === 'undefined') return;
    const count = Math.min(16, palette.length);
    const nextSlots = [];
    for (let i = 0; i < count; i++) {
        const src = palette[i] || {};
        const col = (typeof normalizeHex === 'function') ? normalizeHex(src.color || src.hex || '#FFFFFF') : (src.color || '#FFFFFF');
        const entry = {
            id: i + 1,
            name: String(src.name || `Filament #${i + 1}`).slice(0, 40),
            color: col,
            hex: col,
            type: src.type || 'PLA Basic',
            brand: src.brand || 'Generic'
        };
        if (typeof src.td === 'number' && Number.isFinite(src.td)) entry.td = src.td;
        nextSlots.push(entry);
    }
    filamentSlots = nextSlots;
    activeSlotIndex = 0;
    if (typeof refreshSlotRgbFloats === 'function') refreshSlotRgbFloats();
    if (typeof renderFilamentGrid === 'function') renderFilamentGrid();
}

// ==========================================
// BOOTSTRAP ON DOMCONTENTLOADED
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
    init3D();
    setupDragAndDrop();
    initToolbarFloatingTooltips();
    initModalBackdropClosing();

    // Auto-sync Contextual Tool Bar whenever tool, brush radius, or active slot changes
    if (typeof window.selectTool === 'function' && !window.selectTool._v4CtxHooked) {
        const origSelectTool = window.selectTool;
        window.selectTool = function () {
            const res = origSelectTool.apply(this, arguments);
            updateContextToolbar();
            return res;
        };
        window.selectTool._v4CtxHooked = true;
    }
    if (typeof window.setBrushRadius === 'function' && !window.setBrushRadius._v4CtxHooked) {
        const origSetRad = window.setBrushRadius;
        window.setBrushRadius = function () {
            const res = origSetRad.apply(this, arguments);
            updateContextToolbar();
            return res;
        };
        window.setBrushRadius._v4CtxHooked = true;
    }
    if (typeof window.selectSlot === 'function' && !window.selectSlot._v4CtxHooked) {
        const origSelectSlot = window.selectSlot;
        window.selectSlot = function () {
            const res = origSelectSlot.apply(this, arguments);
            updateContextToolbar();
            return res;
        };
        window.selectSlot._v4CtxHooked = true;
    }

    if (typeof renderFilamentGrid === 'function') renderFilamentGrid();
    if (typeof refreshSlotRgbFloats === 'function') refreshSlotRgbFloats();
    if (typeof setupSpectrumInteractions === 'function') setupSpectrumInteractions();
    if (typeof initTextPalette === 'function') initTextPalette();
    if (typeof initStencilPalette === 'function') initStencilPalette();
    if (typeof drawPatternPreview === 'function') drawPatternPreview();
    if (typeof initStudioV3Pro === 'function') initStudioV3Pro();
    if (typeof initStudiosProBridge === 'function') initStudiosProBridge();

    // Apply saved or URL-specified language
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get('lang');
    if (urlLang === 'en' || urlLang === 'fr') {
        setLang(urlLang);
    } else {
        setLang(currentLang);
    }

    // Initialize mobile canvas view cleanly on narrow screens
    if (window.innerWidth <= 900) {
        setMobileView('canvas');
    }

    // Auto-import model + full filament palette (up to 16 spools + TD!) handed off from Filament Painting Studio
    let loadedHandoff = false;
    if (params.get('handoff') === 'filament-painting') {
        try {
            const rawHandoff = localStorage.getItem('studiospro_handoff_3mf_painter');
            if (rawHandoff) {
                const payload = JSON.parse(rawHandoff);
                if (payload && payload.stlBase64 && typeof loadFile === 'function') {
                    if (Array.isArray(payload.palette) && payload.palette.length >= 2) {
                        applyExternalPalettePayload(payload.palette);
                    }
                    const fname = payload.filename || 'Filament_Painting.stl';
                    if (typeof currentModelTitle !== 'undefined') currentModelTitle = fname.replace(/\.[^.]+$/, '');
                    const bin = atob(payload.stlBase64);
                    const u8 = new Uint8Array(bin.length);
                    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
                    const fileObj = new File([u8], fname, { type: 'application/octet-stream' });
                    loadFile(fileObj);
                    localStorage.removeItem('studiospro_handoff_3mf_painter');
                    loadedHandoff = true;
                }
            }
        } catch (err) {
            console.warn('Handoff load fallback:', err);
        }
    }

    // Load requested demo or default 'robot' (skip overwrite confirm on boot)
    if (!loadedHandoff) {
        const reqDemo = params.get('demo');
        loadDemoModel(reqDemo || 'robot', true);
    }
    selectTool('brush');
    updateContextToolbar();

    if (typeof checkSavedProjectBanner === 'function') {
        setTimeout(checkSavedProjectBanner, 600);
    }

    refreshIcons();
});
