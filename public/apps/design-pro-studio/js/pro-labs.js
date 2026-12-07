/**
 * Design Pro Studio v5.0 — Pro Engineering Labs & Cinema Tour Module
 * Includes:
 *  - Geographic Heliodon Solar Arc (azimuth, elevation, season & compass North offset)
 *  - Real Sabine Acoustic RT60 Reverberation & Thermal Envelope Calculator
 *  - TV Sightline Distance, Viewing Angle (SMPTE) & Window Solar Glare Checker
 *  - Automatic Architectural MEP Utility Generator (Outlets, Switches, Lighting Loops, Plumbing)
 *  - Inspiration Photo 5-Color Harmony Extractor (quantizes any photo onto room + furniture)
 *  - Cinema Camera Tour Recorder (.WEBM) & Standalone Interactive 3D Web Tour (.HTML)
 */
import * as THREE from 'three';

function DC() { return window.DesignCore; }

// =========================================================================
// 1. GEOGRAPHIC HELIODON SOLAR MODEL (SEASONS + COMPASS NORTH ROTATION)
// =========================================================================
export function computeSolarParameters(hour = 14, season = 'equinox', compassDeg = 0, roomGeom = { W: 560, D: 440 }) {
  const hr = Math.max(5.5, Math.min(22.5, Number(hour) || 14));
  const seasonPeakDeg = season === 'summer' ? 68 : (season === 'winter' ? 28 : 48);
  const dayLen = season === 'summer' ? 15 : (season === 'winter' ? 9.5 : 12);
  const sunrise = 12.5 - dayLen * 0.5;
  const sunset = 12.5 + dayLen * 0.5;
  const norm = (hr - sunrise) / Math.max(1, dayLen); // 0..1 during daylight

  const sunUp = hr >= sunrise && hr <= sunset;
  const elevRad = sunUp ? Math.sin(Math.max(0.05, Math.min(Math.PI - 0.05, norm * Math.PI))) * (seasonPeakDeg * Math.PI / 180) : 0.08;
  // Azimuth sweeps East (+90°) -> South (+180°) -> West (+270°), then rotated by compassDeg
  const baseAzRad = ((0.5 - norm) * Math.PI * 0.85) + Math.PI * 0.5;
  const compassRad = (Number(compassDeg) || 0) * Math.PI / 180;
  const azRad = baseAzRad + compassRad;

  const cx = (roomGeom.W || 560) * 0.005;
  const cz = (roomGeom.D || 440) * 0.005;
  const dist = Math.max((roomGeom.W || 560), (roomGeom.D || 440)) * 0.01 * 2.4;

  const cosEl = Math.cos(elevRad);
  const px = cx + Math.cos(azRad) * cosEl * dist;
  const py = Math.max(0.6, Math.sin(elevRad) * dist * 1.15);
  const pz = cz + Math.sin(azRad) * cosEl * dist;

  return {
    sunUp,
    elevDeg: Math.round((elevRad * 180) / Math.PI),
    azDeg: Math.round(((azRad * 180 / Math.PI) % 360 + 360) % 360),
    pos: [px, py, pz],
    target: [cx, 0.55, cz],
    sunDirX: Math.cos(azRad),
    sunDirZ: Math.sin(azRad)
  };
}

// =========================================================================
// 2. SABINE ACOUSTIC RT60 & THERMAL COMFORT + TV SIGHTLINE INSPECTOR
// =========================================================================
const FLOOR_ALPHA = {
  carpet: 0.34, terracotta: 0.04, wood: 0.09, walnut: 0.08, parquet: 0.09,
  concrete: 0.02, marble: 0.015, tile: 0.02, slate: 0.02, checker: 0.02
};
const WALL_ALPHA = {
  wood_slats: 0.42, wallpaper: 0.14, plaster: 0.04, paint: 0.03,
  brick: 0.05, concrete: 0.02, subway_tile: 0.02, marble_wall: 0.015
};

export function analyzeRoomComfort(state) {
  const geom = DC().buildRoomGeometry(state.room);
  const volumeM3 = geom.areaM2 * (geom.H * 0.01);
  const winArea = (state.windows || []).reduce((s, w) => s + (w.w * w.h) / 10000, 0);
  const doorArea = (state.doors || []).reduce((s, d) => s + (d.w * d.h) / 10000, 0);

  let rugArea = 0;
  let softItemAbs = 0;
  let curtainArea = 0;
  let hasFireplace = false;

  (state.furniture || []).forEach(f => {
    const def = DC().getCatalogItem(f.id);
    const aM2 = (f.w * f.d) / 10000;
    if (def.isRug) rugArea += aM2;
    else if (f.id === 'curtains') curtainArea += (f.w * f.h) / 10000;
    else if (f.id.includes('sofa') || f.id.includes('bed') || f.id === 'armchair' || f.id === 'ottoman') {
      softItemAbs += Math.max(0.45, aM2 * 0.65);
    } else if (def.role === 'plant') {
      softItemAbs += 0.28;
    } else {
      softItemAbs += 0.08;
    }
    if (f.id === 'fireplace') hasFireplace = true;
  });

  const exposedFloorM2 = Math.max(0.5, geom.areaM2 - Math.min(geom.areaM2 * 0.85, rugArea));
  const fAlpha = FLOOR_ALPHA[state.room.floorMaterial] ?? 0.06;
  let absTotal = exposedFloorM2 * fAlpha + Math.min(geom.areaM2 * 0.85, rugArea) * 0.42;

  geom.walls.forEach(w => {
    const wallArea = (w.len * geom.H) / 10000;
    const wAlpha = WALL_ALPHA[w.material] ?? 0.03;
    absTotal += wallArea * wAlpha * (w.isPartition ? 1.8 : 1.0);
  });

  // Ceiling + openings + curtains + soft upholstery
  absTotal += geom.areaM2 * 0.04; // ceiling plaster
  absTotal += winArea * 0.14 + doorArea * 0.10 + curtainArea * 0.45 + softItemAbs;
  absTotal = Math.max(1.2, absTotal);

  const rt60 = Math.max(0.18, Math.min(2.4, (0.161 * volumeM3) / absTotal));
  const rt60Rounded = Number(rt60.toFixed(2));

  let acousticGrade = 'Balanced';
  let acousticColor = '#10b981';
  if (rt60Rounded < 0.42) { acousticGrade = 'Studio Dry'; acousticColor = '#38bdf8'; }
  else if (rt60Rounded > 0.78) { acousticGrade = 'Echoey'; acousticColor = '#f59e0b'; }
  if (rt60Rounded > 1.15) { acousticGrade = 'High Echo'; acousticColor = '#ef4444'; }

  // Thermal / Glazing Insulation index
  const glazeRatio = winArea / Math.max(1, geom.areaM2);
  let thermalLabel = 'A+ Insulated';
  if (glazeRatio > 0.28 && curtainArea < 1.5) thermalLabel = 'Window Heat Loss';
  else if (hasFireplace || curtainArea >= 2.0) thermalLabel = 'Cozy Thermal Seal';

  // TV Sightline & Glare Check (Couch / Bed -> TV Console)
  let tvReport = null;
  const tv = (state.furniture || []).find(f => f.id === 'tv_stand');
  const couch = (state.furniture || []).find(f => f.id.includes('sofa') || f.id === 'bed_king' || f.id === 'bed_double');
  if (tv && couch) {
    const distCm = Math.round(Math.hypot(tv.x - couch.x, tv.y - couch.y));
    const smpteOptimalMin = 175;
    const smpteOptimalMax = 310;
    tvReport = {
      distCm,
      optimal: distCm >= smpteOptimalMin && distCm <= smpteOptimalMax,
      status: distCm < smpteOptimalMin ? 'Too Close' : (distCm > smpteOptimalMax ? 'Too Far' : 'Optimal 65" FOV')
    };
  }

  return {
    volumeM3: Number(volumeM3.toFixed(1)),
    rt60Sec: rt60Rounded,
    acousticGrade,
    acousticColor,
    thermalLabel,
    needsRug: rugArea < 1.2 && fAlpha < 0.05 && rt60Rounded > 0.72,
    needsSlats: !geom.walls.some(w => w.material === 'wood_slats') && rt60Rounded > 0.78,
    tvReport
  };
}

// =========================================================================
// 3. ARCHITECTURAL MEP GENERATOR (ELECTRICAL OUTLETS, SWITCHES & PLUMBING)
// =========================================================================
export function generateMEPPoints(state) {
  const geom = DC().buildRoomGeometry(state.room);
  const outlets = [];
  const switches = [];
  const plumbing = [];

  // Switch 15cm beside latch edge of every door
  (state.doors || []).forEach(door => {
    const wall = geom.walls.find(w => w.id === door.wallId);
    if (!wall) return;
    const ux = (wall.x2 - wall.x1) / wall.len;
    const uy = (wall.y2 - wall.y1) / wall.len;
    const latchOff = door.hinge === 'right'
      ? Math.max(8, door.offset - 14)
      : Math.min(wall.len - 8, door.offset + door.w + 14);
    switches.push({
      x: wall.x1 + ux * latchOff + wall.nx * 4,
      y: wall.y1 + uy * latchOff + wall.ny * 4,
      zCm: 110,
      wallId: wall.id,
      kind: 'switch'
    });
  });

  // Snap utility outlets & plumbing onto nearest walls for power-consuming / wet items
  const clampWallProj = (fx, fy) => {
    let best = null, minD = Infinity;
    geom.walls.forEach(w => {
      if (w.isPartition) return;
      const dx = w.x2 - w.x1, dy = w.y2 - w.y1, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0.06, Math.min(0.94, ((fx - w.x1) * dx + (fy - w.y1) * dy) / l2));
      const px = w.x1 + t * dx, py = w.y1 + t * dy;
      const d = Math.hypot(fx - px, fy - py);
      if (d < minD) { minD = d; best = { w, px, py, d }; }
    });
    return best;
  };

  (state.furniture || []).forEach(f => {
    if (['tv_stand', 'nightstand', 'office_desk', 'desk', 'fridge', 'stove', 'dishwasher', 'washer', 'kitchen_counter', 'lamp'].includes(f.id)) {
      const p = clampWallProj(f.x, f.y);
      if (p && p.d < 130) {
        const isCounter = f.id === 'kitchen_counter' || f.id === 'stove' || f.id === 'nightstand';
        outlets.push({
          x: p.px + p.w.nx * 4,
          y: p.py + p.w.ny * 4,
          zCm: f.id === 'tv_stand' ? 95 : (isCounter ? 108 : 30),
          label: f.id === 'tv_stand' ? '230V+RJ45' : (f.id === 'stove' ? '32A' : '16A'),
          kind: 'outlet'
        });
      }
    }
    if (['kitchen_counter', 'dishwasher', 'bathtub', 'shower', 'toilet', 'sink', 'double_sink', 'washer'].includes(f.id)) {
      const p = clampWallProj(f.x, f.y);
      if (p && p.d < 130) {
        plumbing.push({
          x: p.px + p.w.nx * 6,
          y: p.py + p.w.ny * 6,
          zCm: f.id === 'toilet' ? 22 : 55,
          label: (f.id === 'toilet' || f.id === 'shower' || f.id === 'bathtub') ? 'Ø100 Drain' : 'H/C Water',
          kind: 'plumbing'
        });
      }
    }
  });

  const ceilingLights = (state.furniture || [])
    .filter(f => f.id === 'chandelier')
    .map(f => ({ x: f.x, y: f.y }));
  if (!ceilingLights.length) ceilingLights.push({ x: geom.W * 0.5, y: geom.D * 0.5 });

  return { outlets, switches, plumbing, ceilingLights };
}

// =========================================================================
// 4. INSPIRATION PHOTO 5-COLOR ARCHITECTURAL HARMONY EXTRACTOR
// =========================================================================
export function extractPaletteFromImage(imgElement) {
  const cv = document.createElement('canvas');
  const S = 72;
  cv.width = S; cv.height = S;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(imgElement, 0, 0, S, S);
  const data = ctx.getImageData(0, 0, S, S).data;

  // Coarse 3-bit-per-channel color histogram quantization + lightness sorting
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = `${r >> 5}_${g >> 5}_${b >> 5}`;
    let slot = buckets.get(key);
    if (!slot) { slot = { r: 0, g: 0, b: 0, count: 0 }; buckets.set(key, slot); }
    slot.r += r; slot.g += g; slot.b += b; slot.count++;
  }

  const ranked = [...buckets.values()]
    .map(b => {
      const r = Math.round(b.r / b.count);
      const g = Math.round(b.g / b.count);
      const bl = Math.round(b.b / b.count);
      const lum = (0.299 * r + 0.587 * g + 0.114 * bl) / 255;
      const sat = (Math.max(r, g, bl) - Math.min(r, g, bl)) / 255;
      return { r, g, b: bl, lum, sat, count: b.count, hex: '#' + [r, g, bl].map(v => v.toString(16).padStart(2, '0')).join('') };
    })
    .sort((a, b) => b.count - a.count);

  const pickDistinct = (filterFn, fallbackHex) => {
    const found = ranked.find(filterFn);
    return found ? found.hex : fallbackHex;
  };

  // Map Lightest neutral -> Walls, Mid warm/cool -> Floor & Accent, Rich deepest/saturated -> Sofa/Decor!
  const wallColor = pickDistinct(c => c.lum > 0.72, '#f1efe9');
  const floorColor = pickDistinct(c => c.lum >= 0.36 && c.lum <= 0.72 && c.hex !== wallColor, '#c49a6c');
  const accentColor = pickDistinct(c => c.sat > 0.22 && c.lum >= 0.25 && c.lum <= 0.68 && c.hex !== floorColor, '#9d7147');
  const primaryColor = pickDistinct(c => c.lum >= 0.14 && c.lum <= 0.45 && c.hex !== accentColor, '#3d4856');
  const fabricColor = pickDistinct(c => c.lum > 0.56 && c.hex !== wallColor, '#dfd6c8');

  return {
    swatches: [wallColor, floorColor, accentColor, primaryColor, fabricColor],
    wallColor, floorColor, accentColor, primaryColor, fabricColor
  };
}

// =========================================================================
// 5. CINEMA CAMERA TOUR RECORDER (.WEBM) & STANDALONE 3D TOUR (.HTML)
// =========================================================================
export function recordCinemaTourWEBM(scene3d, state, isPro = false, onProgress = null) {
  return new Promise((resolve, reject) => {
    if (!scene3d || !scene3d.renderer || typeof MediaRecorder === 'undefined') {
      return reject(new Error('MediaRecorder unavailable'));
    }
    const src = scene3d.renderer.domElement;
    const aspect = Math.max(0.5, Math.min(2.2, src.width / Math.max(1, src.height)));
    const cw = 2 * Math.round(Math.min(1280, src.width) / 2);
    const ch = 2 * Math.round((cw / aspect) / 2);
    const comp = document.createElement('canvas');
    comp.width = Math.max(2, cw);
    comp.height = Math.max(2, ch);
    const ctx = comp.getContext('2d');

    const stream = comp.captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5000000 });
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    rec.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));

    const geom = DC().buildRoomGeometry(state.room);
    const RW = geom.W * 0.01, RD = geom.D * 0.01, RH = geom.H * 0.01;
    const cx = RW * 0.5, cz = RD * 0.5;
    const span = Math.max(RW, RD);

    const prevMode = scene3d.cameraMode;
    const prevPos = scene3d.camera.position.clone();
    const prevTarget = scene3d.controls.target.clone();
    const prevFov = scene3d.camera.fov;
    scene3d.cameraMode = 'dollhouse';
    scene3d.controls.enabled = false;

    const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const kfs = [
      { pos: [cx + span * 0.72, RH * 1.48, cz + span * 0.92], tgt: [cx, RH * 0.36, cz], fov: 44 },
      { pos: [cx - span * 0.62, RH * 1.25, cz + span * 0.72], tgt: [cx, RH * 0.42, cz], fov: 48 },
      { pos: [RW - 0.55, 1.62, RD - 0.55],                    tgt: [cx * 0.7, 0.95, cz * 0.6], fov: 56 },
      { pos: [0.65, 1.58, RD - 0.65],                         tgt: [cx * 1.1, 1.0, cz * 0.6], fov: 56 },
      { pos: [cx + span * 0.72, RH * 1.48, cz + span * 0.92], tgt: [cx, RH * 0.36, cz], fov: 44 }
    ];

    rec.start();
    const durationMs = 5400;
    const t0 = performance.now();

    const step = (now) => {
      const p = Math.min(1, (now - t0) / durationMs);
      const segs = kfs.length - 1;
      const f = p * segs;
      const i0 = Math.min(segs - 1, Math.floor(f));
      const t = ease(f - i0);
      const a = kfs[i0], b = kfs[i0 + 1];

      scene3d.camera.position.set(
        a.pos[0] + (b.pos[0] - a.pos[0]) * t,
        a.pos[1] + (b.pos[1] - a.pos[1]) * t,
        a.pos[2] + (b.pos[2] - a.pos[2]) * t
      );
      scene3d.controls.target.set(
        a.tgt[0] + (b.tgt[0] - a.tgt[0]) * t,
        a.tgt[1] + (b.tgt[1] - a.tgt[1]) * t,
        a.tgt[2] + (b.tgt[2] - a.tgt[2]) * t
      );
      scene3d.camera.fov = a.fov + (b.fov - a.fov) * t;
      scene3d.camera.updateProjectionMatrix();
      scene3d.camera.lookAt(scene3d.controls.target);
      scene3d._updateAutoCutaway();
      scene3d.renderer.render(scene3d.scene, scene3d.camera);

      ctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, comp.width, comp.height);
      if (!isPro) {
        ctx.font = '700 16px Inter, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.textAlign = 'right';
        ctx.fillText('Studios-Pro · Design Pro Studio', comp.width - 18, comp.height - 16);
      }
      if (onProgress) onProgress(Math.round(p * 100));

      if (p < 1) requestAnimationFrame(step);
      else {
        rec.stop();
        scene3d.cameraMode = prevMode;
        scene3d.camera.position.copy(prevPos);
        scene3d.controls.target.copy(prevTarget);
        scene3d.camera.fov = prevFov;
        scene3d.camera.updateProjectionMatrix();
        scene3d.controls.enabled = prevMode !== 'walk';
        scene3d.controls.update();
      }
    };
    requestAnimationFrame(step);
  });
}

export function buildStandaloneTourHTML(glbBuffer, state, lang = 'fr') {
  const bytes = new Uint8Array(glbBuffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  const b64 = btoa(bin);
  const geom = DC().buildRoomGeometry(state.room);
  const devis = DC().computeDevis(state);
  const comfort = analyzeRoomComfort(state);
  const title = lang === 'fr' ? 'Visite 3D Client — Design Pro Studio' : 'Interactive 3D Interior Tour — Design Pro Studio';

  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>body{margin:0;overflow:hidden;background:radial-gradient(circle at 50% 35%,#1e293b,#090d16);color:#f8fafc;font-family:Inter,system-ui,sans-serif}
.hud{position:fixed;top:16px;left:16px;background:rgba(15,23,42,.82);backdrop-filter:blur(12px);border:1px solid rgba(56,189,248,.38);border-radius:14px;padding:14px 18px;max-width:300px}
.hud h1{margin:0 0 6px;font-size:15px;color:#38bdf8}.hud p{margin:3px 0;font-size:12px;color:#cbd5e1}
.foot{position:fixed;bottom:14px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,.75);padding:7px 14px;border-radius:99px;font-size:11px;color:#94a3b8;border:1px solid rgba(255,255,255,.12)}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.165.0/examples/jsm/"}}</script>
</head><body>
<div class="hud"><h1>🏠 ${title}</h1>
<p><strong>${state.room.type.toUpperCase()} · ${state.room.style}</strong></p>
<p>${DC().fmtMeters(geom.W, 'metric')} × ${DC().fmtMeters(geom.D, 'metric')} · ${geom.areaM2.toFixed(2)} m²</p>
<p>RT60 Acoustic: <strong>${comfort.rt60Sec} s</strong> (${comfort.acousticGrade})</p>
<p>Quote: <strong>${DC().fmtMoney(devis.grandTotal, state.currency || 'EUR')}</strong></p></div>
<div class="foot">Drag Orbit · Scroll Zoom · Created with Studios-Pro Design Pro Studio</div>
<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(45,innerWidth/innerHeight,0.05,100);
const r=new THREE.WebGLRenderer({antialias:true,alpha:true});r.setSize(innerWidth,innerHeight);r.setPixelRatio(Math.min(devicePixelRatio,2));
r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.12;document.body.appendChild(r.domElement);
const pmrem=new THREE.PMREMGenerator(r);scene.environment=pmrem.fromScene(new RoomEnvironment(),0.04).texture;
scene.add(new THREE.HemisphereLight(0xffffff,0xb8aa94,0.85));
const dl=new THREE.DirectionalLight(0xfff6e5,1.8);dl.position.set(5,8,6);scene.add(dl);
const ctrl=new OrbitControls(cam,r.domElement);ctrl.enableDamping=true;ctrl.autoRotate=true;ctrl.autoRotateSpeed=0.7;
const raw=atob("${b64}");const u8=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)u8[i]=raw.charCodeAt(i);
new GLTFLoader().parse(u8.buffer,'',g=>{scene.add(g.scene);const b=new THREE.Box3().setFromObject(g.scene),s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());
const md=Math.max(s.x,s.y,s.z,2.5);ctrl.target.copy(c);cam.position.set(c.x+md*0.85,c.y+md*0.72,c.z+md*1.05);});
addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();r.setSize(innerWidth,innerHeight);});
(function loop(){requestAnimationFrame(loop);ctrl.update();r.render(scene,cam);})();
</script></body></html>`;
}
