/**
 * Avatar 3D Studio — v12.0 AMS Construction Layer-by-Layer Time-Lapse Recorder
 * Exact Photo-3 Workflow: 9:16 Reels/TikTok (720x1280) & 1:1 Etsy/MakerWorld (960x960 .WEBM)
 * Shows laser build scan ring, vertical Z-Timeline, live active AMS spool LEDs & purge counter!
 */
window.AvatarAmsTimelapse = (function () {
  let isRecording = false;
  let activeRecorder = null;
  let activeCleanup = null;

  function _drawSpoolIcon(ctx, cx, cy, r, hex, isActive, slotNum, nameStr, gramsStr) {
    ctx.save();
    if (isActive) {
      ctx.shadowColor = hex;
      ctx.shadowBlur = 18;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = isActive ? '#0f172a' : 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.lineWidth = isActive ? 3.5 : 1.5;
    ctx.strokeStyle = isActive ? '#38bdf8' : 'rgba(148, 163, 184, 0.35)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
    ctx.fillStyle = hex;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.30, 0, Math.PI * 2);
    ctx.fillStyle = '#090d1a';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${Math.round(r * 0.42)}px Outfit, Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${slotNum}`, cx, cy + 0.5);

    if (isActive) {
      ctx.beginPath();
      ctx.arc(cx + r * 0.72, cy - r * 0.72, Math.max(4, r * 0.16), 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    ctx.fillStyle = isActive ? '#f8fafc' : '#94a3b8';
    ctx.font = `700 ${Math.max(10, Math.round(r * 0.34))}px Inter, sans-serif`;
    ctx.fillText(String(nameStr || '').slice(0, 13), cx, cy + r + 15);
    if (gramsStr) {
      ctx.fillStyle = isActive ? '#38bdf8' : '#64748b';
      ctx.font = `600 ${Math.max(9, Math.round(r * 0.30))}px Inter, sans-serif`;
      ctx.fillText(gramsStr, cx, cy + r + 29);
    }
    ctx.restore();
  }

  function cancelRecording() {
    if (!isRecording) return;
    isRecording = false;
    if (activeRecorder && activeRecorder.state !== 'inactive') {
      try {
        activeRecorder.onstop = null;
        activeRecorder.stop();
      } catch (_) {}
    }
    activeRecorder = null;
    if (typeof activeCleanup === 'function') {
      const fn = activeCleanup;
      activeCleanup = null;
      fn();
    }
  }

  function startTimelapseRecording(aspect, ctxOpts) {
    if (isRecording) return;
    const {
      renderer, scene, camera, controls, avatarRoot, analysis,
      lang = 'en',
      hideHelpersFn, restoreHelpersFn,
      progressEl, statusEl, onDone, onError,
      isPro = false
    } = ctxOpts || {};

    if (!renderer || !scene || !camera || !controls || !avatarRoot || !analysis) {
      if (onError) onError('Model or AMS layer analysis unavailable.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      if (onError) onError(lang === 'fr' ? 'Vidéo non supportée sur ce navigateur.' : 'MediaRecorder unsupported in this browser.');
      return;
    }

    isRecording = true;
    const isFr = lang === 'fr';
    const isPortrait = aspect === '9:16';
    const outW = isPortrait ? 720 : 960;
    const outH = isPortrait ? 1280 : 960;
    const compCanvas = document.createElement('canvas');
    compCanvas.width = outW;
    compCanvas.height = outH;
    const ctx = compCanvas.getContext('2d');

    const prevCamPos = camera.position.clone();
    const prevTarget = controls.target.clone();
    const prevEnabled = controls.enabled;
    const prevLocalClip = renderer.localClippingEnabled;
    const prevAvatarYaw = avatarRoot.rotation.y;
    const savedMeshClip = [];

    if (typeof hideHelpersFn === 'function') hideHelpersFn();
    controls.enabled = false;
    renderer.localClippingEnabled = true;
    avatarRoot.rotation.y = 0;
    avatarRoot.updateMatrixWorld(true);

    const box = new THREE.Box3();
    avatarRoot.traverse((o) => {
      if (o.isMesh && o.visible && (!o.userData.ignoreExport || o.userData.isPaintOverlay)) {
        box.expandByObject(o);
      }
    });
    const center = new THREE.Vector3(), size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.8);
    const fov = (camera.fov * Math.PI) / 180;
    const fitMult = isPortrait ? 2.15 : 1.75;
    const camDist = Math.max(1.2, (maxDim * 0.5) / Math.tan(fov * 0.5) * fitMult);

    const ringRadius = Math.max(size.x, size.z) * 0.62 + 0.08;
    const scanGeo = new THREE.RingGeometry(ringRadius * 0.93, ringRadius, 48);
    scanGeo.rotateX(-Math.PI / 2);
    const scanMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthTest: false
    });
    const scanRing = new THREE.Mesh(scanGeo, scanMat);
    scanRing.position.set(center.x, box.min.y, center.z);
    scene.add(scanRing);

    const tlPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), box.min.y + 0.01);
    const targetMats = new Set();
    avatarRoot.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if ((o.userData.ignoreExport && !o.userData.isPaintOverlay) || (!o.userData.isPaintOverlay && o.userData.isHelper)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (!m || targetMats.has(m)) return;
        targetMats.add(m);
        savedMeshClip.push({ mat: m, planes: m.clippingPlanes, side: m.side });
        m.clippingPlanes = [tlPlane];
        m.side = THREE.DoubleSide;
        m.needsUpdate = true;
      });
    });

    const usedInfos = (analysis.usedSlots && analysis.usedSlots.length ? analysis.usedSlots : [{ idx: 0, slot: 1, color: '#F1C29B', name: 'PLA #1', partGrams: analysis.partGrams || 30 }]).slice(0, 16);

    let stream = null;
    const cleanup = () => {
      isRecording = false;
      activeCleanup = null;
      activeRecorder = null;
      scene.remove(scanRing);
      scanGeo.dispose();
      scanMat.dispose();
      savedMeshClip.forEach((entry) => {
        entry.mat.clippingPlanes = entry.planes || null;
        entry.mat.side = entry.side;
        entry.mat.needsUpdate = true;
      });
      renderer.localClippingEnabled = prevLocalClip;
      avatarRoot.rotation.y = prevAvatarYaw;
      camera.position.copy(prevCamPos);
      controls.target.copy(prevTarget);
      controls.enabled = prevEnabled;
      controls.update();
      if (typeof restoreHelpersFn === 'function') restoreHelpersFn();
      if (stream) {
        stream.getTracks().forEach((tr) => tr.stop());
        stream = null;
      }
      if (progressEl) progressEl.style.width = '0%';
      if (statusEl) statusEl.textContent = '';
    };
    activeCleanup = cleanup;

    try {
      stream = compCanvas.captureStream(30);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : (MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : (MediaRecorder.isTypeSupported('video/mp4') ? 'video/mp4' : ''));
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5500000 })
        : new MediaRecorder(stream);
      activeRecorder = recorder;
      const chunks = [];
      recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      recorder.onerror = () => {
        cleanup();
        if (onError) onError(isFr ? 'Erreur de capture Time-Lapse.' : 'Time-Lapse capture error.');
      };
      recorder.onstop = () => {
        const actualMime = recorder.mimeType || mime || 'video/webm';
        const ext = actualMime.includes('mp4') ? 'mp4' : 'webm';
        cleanup();
        const blob = new Blob(chunks, { type: actualMime });
        const tag = isPortrait ? '9x16_Reels' : '1x1_Square';
        const filename = `Avatar3D_AMS_Timelapse_${tag}.${ext}`;
        if (onDone) onDone(blob, filename, aspect);
      };

      recorder.start();
      const durationMs = 7500;
      const buildPhaseEnd = 0.66;
      const startTime = performance.now();

      function renderFrame(now) {
        if (!isRecording) return;
        const elapsed = now - startTime;
        const p = Math.min(1, elapsed / durationMs);
        if (progressEl) progressEl.style.width = `${Math.round(p * 100)}%`;
        if (statusEl) {
          statusEl.textContent = isFr ? `Rendu vidéo en cours... ${Math.round(p * 100)}%` : `Rendering video... ${Math.round(p * 100)}%`;
        }

        let layerFrac = 1.0;
        let orbitAngle = 0;
        if (p <= buildPhaseEnd) {
          layerFrac = Math.max(0.02, p / buildPhaseEnd);
          orbitAngle = layerFrac * Math.PI * 0.72;
          const curY = box.min.y + size.y * layerFrac;
          tlPlane.constant = curY + 0.008;
          scanRing.visible = true;
          scanRing.position.y = curY;
          targetMats.forEach((m) => { m.clippingPlanes = [tlPlane]; });
        } else {
          const spinP = (p - buildPhaseEnd) / (1 - buildPhaseEnd);
          orbitAngle = Math.PI * 0.72 + spinP * Math.PI * 2.0;
          scanRing.visible = false;
          targetMats.forEach((m) => { m.clippingPlanes = null; });
        }

        camera.position.set(
          center.x + Math.sin(orbitAngle + 0.35) * camDist,
          center.y + camDist * 0.24,
          center.z + Math.cos(orbitAngle + 0.35) * camDist
        );
        camera.lookAt(center);
        renderer.render(scene, camera);

        const bgGrad = ctx.createLinearGradient(0, 0, 0, outH);
        bgGrad.addColorStop(0, '#040814');
        bgGrad.addColorStop(0.5, '#0b152a');
        bgGrad.addColorStop(1, '#050a16');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, outW, outH);

        const topBarH = isPortrait ? 148 : 112;
        const twoRow = usedInfos.length > 8;
        const botBarH = isPortrait ? (twoRow ? 290 : 258) : (twoRow ? 245 : 210);
        const stageW = outW - 76;
        const stageH = outH - topBarH - botBarH;
        const stageX = 16, stageY = topBarH;

        ctx.save();
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(stageX, stageY, stageW, stageH, 20);
        else ctx.rect(stageX, stageY, stageW, stageH);
        ctx.clip();

        const src = renderer.domElement;
        const srcA = src.width / Math.max(1, src.height);
        const dstA = stageW / Math.max(1, stageH);
        let dW = stageW, dH = stageH, dx = stageX, dy = stageY;
        if (srcA > dstA) { dH = stageH; dW = stageH * srcA; dx = stageX + (stageW - dW) * 0.5; }
        else { dW = stageW; dH = stageW / srcA; dy = stageY + (stageH - dH) * 0.5; }
        ctx.drawImage(src, dx, dy, dW, dH);
        ctx.restore();

        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(stageX, stageY, stageW, stageH, 20);
        else ctx.rect(stageX, stageY, stageW, stageH);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.30)';
        ctx.lineWidth = 2;
        ctx.stroke();

        const curL = Math.max(0, Math.min(analysis.layerCount - 1, Math.floor(layerFrac * (analysis.layerCount - 1))));
        const curMm = (analysis.spanMm * layerFrac).toFixed(1);
        const curMask = (p <= buildPhaseEnd && analysis.layerSlotMasks) ? analysis.layerSlotMasks[curL] : 0xFFFF;
        const swapsSoFar = p > buildPhaseEnd
          ? analysis.totalSwaps
          : (analysis.cumulativeSwaps && analysis.cumulativeSwaps[curL] !== undefined ? analysis.cumulativeSwaps[curL] : Math.round(analysis.totalSwaps * layerFrac));

        ctx.fillStyle = '#38bdf8';
        ctx.font = `800 ${isPortrait ? 18 : 16}px Outfit, Inter, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText('AVATAR 3D • BAMBU AMS BUILD', 24, 38);

        ctx.fillStyle = '#f8fafc';
        ctx.font = `900 ${isPortrait ? 34 : 28}px Outfit, Inter, sans-serif`;
        ctx.fillText(
          p <= buildPhaseEnd
            ? `Layer ${curL + 1} / ${analysis.layerCount}  •  Z ${curMm} mm`
            : (isFr ? '✨ FIGURINE TERMINÉE — 360°' : '✨ PRINT COMPLETE — 360°'),
          24, isPortrait ? 82 : 74
        );

        ctx.fillStyle = '#94a3b8';
        ctx.font = `600 ${isPortrait ? 16 : 14}px Inter, sans-serif`;
        ctx.fillText(
          `${usedInfos.length} ${isFr ? 'Bobines' : 'Spools'}  •  ${swapsSoFar}/${analysis.totalSwaps} AMS Swaps  •  ${analysis.partGrams}g + ${analysis.totalPurgeGrams}g Purge`,
          24, isPortrait ? 116 : 100
        );

        const barX = outW - 44, barY = stageY + 12, barW = 24, barH = stageH - 24;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(barX, barY, barW, barH);
        const segs = Math.min(80, analysis.layerCount);
        for (let s = 0; s < segs; s++) {
          const lIdx = Math.floor((s / segs) * analysis.layerCount);
          const mask = analysis.layerSlotMasks ? analysis.layerSlotMasks[lIdx] : 1;
          const activeCols = [];
          for (let k = 0; k < analysis.palette.length && k < 16; k++) {
            if ((mask & (1 << k)) !== 0) activeCols.push(analysis.palette[k].color || '#ffffff');
          }
          if (!activeCols.length) activeCols.push('#334155');
          const sy = barY + barH - ((s + 1) / segs) * barH;
          const sh = Math.ceil(barH / segs) + 1;
          const sw = barW / activeCols.length;
          activeCols.forEach((col, ci) => {
            ctx.fillStyle = col;
            ctx.fillRect(barX + ci * sw, sy, sw + 0.5, sh);
          });
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(barX, barY, barW, barH);

        const playY = barY + barH - layerFrac * barH;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(barX - 10, playY);
        ctx.lineTo(barX - 1, playY - 6);
        ctx.lineTo(barX - 1, playY + 6);
        ctx.closePath();
        ctx.fill();

        const rackY = outH - botBarH + 14;
        const rackH = botBarH - 54;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(16, rackY, outW - 32, rackH);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(16, rackY, outW - 32, rackH);

        ctx.fillStyle = '#94a3b8';
        ctx.font = `700 13px Outfit, Inter, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(
          isFr ? 'ARRANGEMENT DES BOBINES AMS ACTIVES SUR CETTE COUCHE' : 'LIVE AMS FILAMENT SPOOL ARRANGEMENT ON ACTIVE LAYER',
          30, rackY + 24
        );

        const rackInnerW = outW - 64;
        if (!twoRow) {
          const spSpacing = rackInnerW / Math.max(1, usedInfos.length);
          const spoolR = Math.min(isPortrait ? 36 : 32, Math.max(18, spSpacing * 0.33));
          const cy = rackY + rackH * 0.50;
          usedInfos.forEach((sp, i) => {
            const cx = 32 + spSpacing * (i + 0.5);
            const activeOnL = (p > buildPhaseEnd) || ((curMask & (1 << Math.min(30, sp.idx))) !== 0);
            _drawSpoolIcon(ctx, cx, cy, spoolR, sp.color, activeOnL, sp.slot, sp.name, `${sp.partGrams}g`);
          });
        } else {
          const perRow = Math.ceil(usedInfos.length / 2);
          const spSpacing = rackInnerW / Math.max(1, perRow);
          const spoolR = Math.min(22, Math.max(14, spSpacing * 0.30));
          const rY1 = rackY + 60, rY2 = rackY + rackH - 44;
          usedInfos.forEach((sp, i) => {
            const row = i < perRow ? 0 : 1;
            const col = row === 0 ? i : (i - perRow);
            const cx = 32 + spSpacing * (col + 0.5);
            const cy = row === 0 ? rY1 : rY2;
            const activeOnL = (p > buildPhaseEnd) || ((curMask & (1 << Math.min(30, sp.idx))) !== 0);
            _drawSpoolIcon(ctx, cx, cy, spoolR, sp.color, activeOnL, sp.slot, sp.name, '');
          });
        }

        const footY = outH - 22;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.fillRect(16, footY - 10, outW - 32, 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(16, footY - 10, (outW - 32) * p, 4);

        if (!isPro) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
          ctx.font = '700 13px Outfit, Inter, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText('STUDIOS-PRO.COM • Avatar 3D Studio', outW - 20, outH - 2);
        }

        if (elapsed >= durationMs) {
          if (recorder.state !== 'inactive') recorder.stop();
          return;
        }
        requestAnimationFrame(renderFrame);
      }
      requestAnimationFrame(renderFrame);
    } catch (err) {
      cleanup();
      if (onError) onError(err && err.message ? err.message : 'Time-Lapse failed');
    }
  }

  return {
    startTimelapseRecording,
    cancelRecording,
    isRecording: () => isRecording
  };
})();
