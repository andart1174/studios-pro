/**
 * Avatar 3D Studio — v12.0 Live 3D Sculpt Brushes, Direct Triangle AMS/OSL Paint & Webcam Mirror Rig
 *  - Real Sculpting Brushes (Inflate / Deflate / Smooth / Pinch) with Symmetry-X and non-destructive buffer
 *  - Direct 3D Surface Painting (Paint AMS + OSL Neon Halo) exported cleanly into native .3MF!
 *  - Real-time Webcam Expression & Head-Pose Puppeteer via MediaPipe FaceLandmarker
 */
window.AvatarSculptPaint = (function () {
  const TOOL_MODES = ['orbit', 'sculpt_inflate', 'sculpt_smooth', 'sculpt_pinch', 'paint_ams', 'paint_osl'];

  let mirrorRafId = null;
  let mirrorActive = false;

  function applySculptStrokeAtHit(hit, mode, brushRadius = 0.045, strength = 0.0055, symmetryX = true) {
    if (!hit || !hit.object || !hit.object.geometry) return false;
    const mesh = hit.object;
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    if (!pos) return false;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const norm = geo.attributes.normal;

    const invMat = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
    const localHit = hit.point.clone().applyMatrix4(invMat);
    const localSym = localHit.clone();
    localSym.x = -localSym.x;

    // Estimate local radius from hit mesh scale so sculpt radius feels constant in visual scene units!
    const worldScale = new THREE.Vector3();
    mesh.getWorldScale(worldScale);
    const rLocal = brushRadius / Math.max(0.15, (worldScale.x + worldScale.y + worldScale.z) / 3);
    const r2 = rLocal * rLocal;

    if (!geo.userData._sculptDelta || geo.userData._sculptDelta.length !== pos.array.length) {
      geo.userData._sculptDelta = new Float32Array(pos.array.length);
    }
    const delta = geo.userData._sculptDelta;

    const targets = symmetryX && Math.abs(localHit.x) > 0.008 ? [localHit, localSym] : [localHit];
    let touched = false;

    for (const cPt of targets) {
      let avgX = 0, avgY = 0, avgZ = 0, avgCount = 0;
      if (mode === 'sculpt_smooth') {
        for (let i = 0; i < pos.count; i++) {
          const dx = pos.getX(i) - cPt.x, dy = pos.getY(i) - cPt.y, dz = pos.getZ(i) - cPt.z;
          if (dx * dx + dy * dy + dz * dz <= r2) {
            avgX += pos.getX(i); avgY += pos.getY(i); avgZ += pos.getZ(i); avgCount++;
          }
        }
        if (avgCount > 0) { avgX /= avgCount; avgY /= avgCount; avgZ /= avgCount; }
      }

      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const dx = vx - cPt.x, dy = vy - cPt.y, dz = vz - cPt.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= r2) continue;
        const t = 1 - Math.sqrt(d2) / rLocal;
        const w = t * t * (3 - 2 * t);
        let mx = 0, my = 0, mz = 0;

        if (mode === 'sculpt_inflate') {
          const s = strength * 1.45 * w;
          mx = norm.getX(i) * s; my = norm.getY(i) * s; mz = norm.getZ(i) * s;
        } else if (mode === 'sculpt_pinch') {
          const pull = Math.min(0.28, strength * 36 * w);
          mx = -dx * pull; my = -dy * pull; mz = -dz * pull;
        } else if (mode === 'sculpt_smooth' && avgCount > 1) {
          const sm = Math.min(0.45, strength * 42 * w);
          mx = (avgX - vx) * sm; my = (avgY - vy) * sm; mz = (avgZ - vz) * sm;
        }

        const i3 = i * 3;
        pos.array[i3] += mx; pos.array[i3 + 1] += my; pos.array[i3 + 2] += mz;
        delta[i3] += mx; delta[i3 + 1] += my; delta[i3 + 2] += mz;
        touched = true;
      }
    }

    if (touched) {
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
    return touched;
  }

  function resetMeshSculptStrokes(rootGroup) {
    if (!rootGroup) return 0;
    let count = 0;
    rootGroup.traverse((o) => {
      if (o.isMesh && o.geometry && o.geometry.userData && o.geometry.userData._sculptDelta) {
        const geo = o.geometry;
        const pos = geo.attributes.position;
        const d = geo.userData._sculptDelta;
        if (pos && d.length === pos.array.length) {
          for (let i = 0; i < pos.array.length; i++) pos.array[i] -= d[i];
          d.fill(0);
          pos.needsUpdate = true;
          geo.computeVertexNormals();
          count++;
        }
      }
    });
    return count;
  }

  function _lightenHex(hex, amt = 0.52) {
    const c = new THREE.Color(hex || '#38bdf8');
    c.lerp(new THREE.Color('#ffffff'), amt);
    return '#' + c.getHexString().toUpperCase();
  }

  function applyPaintStrokeAtHit(hit, mode, brushHex, brushRadius = 0.048, symmetryX = false) {
    if (!hit || !hit.object || !hit.object.geometry || !window.AvatarAmsLab) return 0;
    const mesh = hit.object;
    if (mesh.userData.ignoreExport || mesh.userData.isHelper || mesh.userData.isPaintOverlay) return 0;
    const geo = mesh.geometry;
    const pAttr = geo.attributes.position;
    if (!pAttr) return 0;

    const idxAttr = geo.index;
    const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(pAttr.count / 3);
    if (!triCount) return 0;

    const invMat = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
    const localHit = hit.point.clone().applyMatrix4(invMat);
    const localSym = localHit.clone();
    localSym.x = -localSym.x;

    const ws = new THREE.Vector3();
    mesh.getWorldScale(ws);
    const rLocal = brushRadius / Math.max(0.15, (ws.x + ws.y + ws.z) / 3);
    const r2 = rLocal * rLocal;

    const isOsl = mode === 'paint_osl';
    const coreIdx = window.AvatarAmsLab.registerMeshPaintHex(mesh, isOsl ? _lightenHex(brushHex, 0.56) : brushHex);
    const haloIdx = isOsl ? window.AvatarAmsLab.registerMeshPaintHex(mesh, brushHex) : coreIdx;
    const slots = mesh.userData.triPaintSlots;
    const coreR2 = r2 * 0.28;

    const targets = symmetryX && Math.abs(localHit.x) > 0.008 ? [localHit, localSym] : [localHit];
    let painted = 0;

    for (let t = 0; t < triCount; t++) {
      const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
      const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;
      const cx = (pAttr.getX(i0) + pAttr.getX(i1) + pAttr.getX(i2)) / 3;
      const cy = (pAttr.getY(i0) + pAttr.getY(i1) + pAttr.getY(i2)) / 3;
      const cz = (pAttr.getZ(i0) + pAttr.getZ(i1) + pAttr.getZ(i2)) / 3;

      for (const cPt of targets) {
        const dx = cx - cPt.x, dy = cy - cPt.y, dz = cz - cPt.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 <= r2) {
          const targetVal = (isOsl && d2 > coreR2) ? haloIdx : coreIdx;
          // OSL radial dither outer ring
          if (!isOsl || d2 <= coreR2 || ((t * 2654435761) & 7) < 5) {
            if (slots[t] !== targetVal) {
              slots[t] = targetVal;
              painted++;
            }
          }
        }
      }
    }

    if (painted > 0) {
      window.AvatarAmsLab.syncPaintOverlayForMesh(mesh);
    }
    return painted;
  }

  async function startWebcamLiveMirror(videoEl, onPoseUpdate, onStatus) {
    stopWebcamLiveMirror();
    if (!videoEl || !window.AvatarFaceEngine || typeof window.AvatarFaceEngine.getMediaPipeLandmarker !== 'function') return;
    mirrorActive = true;
    const lmModel = await window.AvatarFaceEngine.getMediaPipeLandmarker();
    if (!mirrorActive) return;
    if (!lmModel) {
      if (onStatus) onStatus('Landmarker unavailable (capture selfie instead)');
      mirrorActive = false;
      return;
    }
    if (onStatus) onStatus('Live 3D Mirror active');

    let lastEval = 0;
    const tick = (now) => {
      if (!mirrorActive) return;
      mirrorRafId = requestAnimationFrame(tick);
      if (now - lastEval < 110) return;
      lastEval = now;
      if (videoEl.readyState < 2) return;
      try {
        const res = lmModel.detect(videoEl);
        if (res && res.faceLandmarks && res.faceLandmarks[0]) {
          const l = res.faceLandmarks[0];
          const eyeMidX = (l[33].x + l[263].x) * 0.5;
          const noseX = l[1].x;
          const yaw = Math.max(-34, Math.min(34, Math.round((eyeMidX - noseX) * 260)));
          const roll = Math.max(-20, Math.min(20, Math.round((Math.atan2(l[263].y - l[33].y, l[263].x - l[33].x) * 180) / Math.PI)));
          const pitch = Math.max(-18, Math.min(18, Math.round(((l[1].y - (l[33].y + l[263].y) * 0.5) - 0.14) * 140)));
          const mouthW = Math.hypot(l[291].x - l[61].x, l[291].y - l[61].y);
          const eyeDist = Math.max(0.05, Math.hypot(l[263].x - l[33].x, l[263].y - l[33].y));
          const expr = (mouthW / eyeDist) > 1.05 ? 'smile' : 'neutral';
          if (onPoseUpdate) onPoseUpdate({ yaw, roll, pitch, expression: expr });
        }
      } catch (_) {}
    };
    mirrorRafId = requestAnimationFrame(tick);
  }

  function stopWebcamLiveMirror() {
    mirrorActive = false;
    if (mirrorRafId) {
      cancelAnimationFrame(mirrorRafId);
      mirrorRafId = null;
    }
  }

  return {
    TOOL_MODES,
    applySculptStrokeAtHit,
    resetMeshSculptStrokes,
    applyPaintStrokeAtHit,
    startWebcamLiveMirror,
    stopWebcamLiveMirror,
    isMirrorActive: () => mirrorActive
  };
})();
