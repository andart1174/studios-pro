/**
 * Avatar 3D Studio — v5 Multi-Instance 360° Landmark Face Morph & Expression Engine
 * --------------------------------------------------------------------------------
 * UPGRADES in v5:
 *  1) 360° Front-Hemisphere Spherical UV Atlas (1024x512): ZERO face/eyes projected on back of skull!
 *     Back hemisphere (nz <= 0.04) is mathematically guaranteed 100% pure uniform skin color.
 *  2) Live 3D Facial Expressions (Neutral / Heroic / Warm Smile / Playful Wink) morphed cleanly in 3D!
 *  3) Live Bambu AMS 5-Color Filament Preview Texture synced 1:1 with the .3MF triangle classifier!
 *  4) Multi-slot createSession() supporting Single & Couple/Duo Mode independently.
 */
window.AvatarFaceEngine = (function () {
  const U_SEGS = 120;
  const V_SEGS = 88;
  const WORK_SIZE = 512;
  const ATLAS_W = 1024;
  const ATLAS_H = 512;

  const EXPRESSIONS = [
    { id: 'neutral', label: { en: 'Neutral', fr: 'Neutre' } },
    { id: 'heroic', label: { en: 'Heroic', fr: 'Héroïque' } },
    { id: 'smile', label: { en: 'Warm Smile', fr: 'Sourire' } },
    { id: 'wink', label: { en: 'Playful Wink', fr: 'Clin d’œil' } }
  ];

  const ART_STYLES = [
    { id: 'ultra_real', label: { en: '✨ Ultra-Real', fr: '✨ Ultra-Réel' } },
    { id: 'chibi_pop', label: { en: '🧸 Chibi Cute', fr: '🧸 Chibi Pop' } },
    { id: 'caricature', label: { en: '😄 3D Caricature', fr: '😄 Caricature' } },
    { id: 'lowpoly_crystal', label: { en: '💎 Crystal Poly', fr: '💎 Cristal Poly' } },
    { id: 'lithophane', label: { en: '🕯️ Lithophane', fr: '🕯️ Lithophanie' } }
  ];

  let mediaPipeLandmarker = null;
  let mediaPipeTried = false;

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  // Shared anatomical head evaluator with Live 3D Expressions & Art Style Morphs!
  function evalAnatomicalHead(nx, ny, nz, morph = {}, strength = 1.0) {
    const artStyle = morph.artStyle || 'ultra_real';
    const isCaricature = artStyle === 'caricature';
    const isChibi = artStyle === 'chibi_pop';
    const exag = isCaricature ? 1.85 : 1.0;
    const m = (v, def = 1.0) => def + (v - def) * strength * exag;
    const expr = morph.expression || 'neutral';

    const faceW = m(morph.faceWidth || 1.0, 1.0) * (isChibi ? 1.09 : 1.0);
    const jawW = m(morph.jawWidth || 1.0, 1.0) * (expr === 'heroic' ? 1.04 : 1.0) * (isChibi ? 1.08 : 1.0);
    const chinLen = m(morph.chinLength || 1.0, 1.0) * (isChibi ? 0.88 : 1.0);
    const eyeSp = m(morph.eyeSpacing || 1.0, 1.0) * (isChibi ? 1.05 : 1.0);
    const eyeSz = m(morph.eyeSize || 1.0, 1.0) * (isChibi ? 1.24 : (isCaricature ? 1.14 : 1.0));
    const browH = m(morph.browHeight || 1.0, 1.0);
    const noseW = m(morph.noseWidth || 1.0, 1.0) * (isChibi ? 0.88 : 1.0);
    const noseLen = m(morph.noseLength || 1.0, 1.0) * (isChibi ? 0.90 : 1.0);
    const noseProj = m(morph.noseProj || 1.0, 1.0) * (isChibi ? 0.88 : (isCaricature ? 1.18 : 1.0));
    const mouthW = m(morph.mouthWidth || 1.0, 1.0) * (expr === 'smile' ? 1.08 : 1.0) * (isChibi ? 0.92 : 1.0);
    const lipFull = m(morph.lipFullness || 1.0, 1.0) * (isCaricature ? 1.15 : 1.0);
    const baseSmile = (morph.smileLift || 0.0) * strength * (isCaricature ? 1.35 : 1.0);

    let rx = 0.132 * faceW;
    let ry = 0.170;
    let rz = 0.150;

    // Natural classical human cranium (prevents pointed pear/egg silhouette!)
    if (ny >= 0) {
      // Gently fuller upper temples & rounded forehead dome
      const domeFull = Math.sin(Math.min(1, ny) * Math.PI);
      rx *= (1.0 + 0.065 * domeFull);
      if (nz < -0.1) rz *= 1.05;
      if (Math.abs(nx) > 0.72 && nz > 0 && ny < 0.35) rx *= 0.97;
    } else {
      // Smooth continuous cheekbone -> jawline -> chin taper (ZERO sharp equator kink!)
      const jawT = Math.min(1, -ny);
      const smoothJaw = 0.5 - 0.5 * Math.cos(jawT * Math.PI * 0.88);
      const jawFactor = 1.0 - 0.32 * smoothJaw * (2.0 - jawW);
      rx *= Math.max(0.56, jawFactor);
      ry *= (1.0 + 0.05 * (chinLen - 1.0) * jawT);
      if (nz < 0) rz *= (1.0 - 0.24 * smoothJaw);
    }

    let x = nx * rx, y = ny * ry, z = nz * rz;

    if (nz > 0.06) {
      const frontFade = Math.min(1, (nz - 0.06) / 0.34);
      const sculptAmp = 0.72 + 0.38 * strength;
      const ax = Math.abs(x);

      // Brow ridge (Heroic lowers inner brows into a confident determined arch!)
      const browYBase = 0.047 + (browH - 1.0) * 0.014;
      let browArch = browYBase + 0.005 * Math.sin(Math.min(Math.PI, (ax / 0.085) * Math.PI));
      if (expr === 'heroic') {
        browArch -= 0.009 * Math.exp(-Math.pow((ax - 0.024) / 0.024, 2));
        browArch += 0.004 * Math.exp(-Math.pow((ax - 0.064) / 0.020, 2));
      } else if (expr === 'wink' && x > 0) {
        browArch -= 0.005 * Math.exp(-Math.pow((ax - 0.043 * eyeSp) / 0.032, 2));
      } else if (expr === 'smile') {
        browArch += 0.003;
      }
      const browDepth = expr === 'heroic' ? 0.0155 : 0.012;
      const brow = Math.exp(-Math.pow((y - browArch) / 0.013, 2)) * Math.exp(-Math.pow((ax - 0.042 * eyeSp) / 0.036, 2));
      z += brow * browDepth * sculptAmp * frontFade;

      // Eye sockets + almond eyelids + cornea (Wink closes right eye x > 0 cleanly!)
      const ex = 0.043 * eyeSp, ey = 0.019;
      const isWinkEye = expr === 'wink' && x > 0;
      const dxE = (ax - ex) / (0.022 * eyeSz), dyE = (y - ey) / (0.015 * eyeSz);
      z -= Math.exp(-(dxE * dxE + dyE * dyE)) * (isWinkEye ? 0.009 : 0.014) * sculptAmp * frontFade;
      z += Math.exp(-Math.pow((ax - ex) / (0.014 * eyeSz), 2) - Math.pow((y - ey) / (0.010 * eyeSz), 2)) * (isWinkEye ? 0.007 : 0.010) * sculptAmp * frontFade;

      const lidSpan = Math.exp(-Math.pow((ax - ex) / (0.018 * eyeSz), 2));
      if (isWinkEye) {
        // Closed smiling wink crease!
        const winkY = ey - 0.001 + 0.003 * Math.cos(Math.min(1.4, (ax - ex) / (0.018 * eyeSz)));
        z += Math.exp(-Math.pow((y - winkY) / 0.0035, 2)) * 0.0065 * lidSpan * sculptAmp * frontFade;
        z -= Math.exp(-Math.pow((y - (winkY - 0.003)) / 0.0022, 2)) * 0.0042 * lidSpan * sculptAmp * frontFade;
      } else {
        const lidOpen = expr === 'heroic' ? 0.84 : (expr === 'smile' ? 0.90 : 1.0);
        const upperLidY = ey + 0.0075 * eyeSz * lidOpen * Math.cos(Math.min(1.4, (ax - ex) / (0.018 * eyeSz)));
        const lowerLidY = ey - 0.0068 * eyeSz * lidOpen * Math.cos(Math.min(1.4, (ax - ex) / (0.018 * eyeSz)));
        z += (Math.exp(-Math.pow((y - upperLidY) / 0.0036, 2)) * 0.0062 + Math.exp(-Math.pow((y - lowerLidY) / 0.0038, 2)) * 0.0040) * lidSpan * sculptAmp * frontFade;
      }

      // Cheekbones (Smile & Wink gently lift the apple of the cheek!)
      const cheekBoost = expr === 'smile' ? 0.0165 : ((expr === 'wink' && x > 0) ? 0.016 : 0.012);
      const cheekY = (expr === 'smile' || (expr === 'wink' && x > 0)) ? -0.011 : -0.016;
      z += Math.exp(-Math.pow((ax - 0.068 * faceW) / 0.034, 2) - Math.pow((y - cheekY) / 0.026, 2)) * cheekBoost * sculptAmp * frontFade;

      // Natural proportioned nose (rounded profile)
      const noseTipY = -0.026 - (noseLen - 1.0) * 0.010;
      const bridgeT = Math.max(0, Math.min(1, (0.022 - y) / Math.max(0.025, 0.022 - noseTipY)));
      const bridgeSpan = (y <= 0.024 && y >= noseTipY - 0.016)
        ? Math.exp(-Math.pow(ax / (0.0145 * noseW), 2)) * Math.sin(Math.min(1, bridgeT) * Math.PI * 0.62) : 0;
      const noseTip = Math.exp(-Math.pow(ax / (0.019 * noseW), 2) - Math.pow((y - noseTipY) / 0.017, 2));
      const noseProfile = Math.max(bridgeSpan * 0.0125, noseTip * 0.0165);
      const alarWing = Math.exp(-Math.pow((ax - 0.018 * noseW) / 0.010, 2) - Math.pow((y - (noseTipY - 0.005)) / 0.0085, 2));
      const nostrilPit = Math.exp(-Math.pow((ax - 0.011 * noseW) / 0.0055, 2) - Math.pow((y - (noseTipY - 0.010)) / 0.0042, 2));
      const noseMult = (morph.userNoseScale || 1.0) * Math.max(0.85, Math.min(1.08, noseProj));
      z += (noseProfile + alarWing * 0.0065 - nostrilPit * 0.0045) * noseMult * (0.85 + 0.18 * strength) * frontFade;

      // Philtrum + Sculpted Lips (Expression-aware smile/smirk/serious!)
      const mouthY = -0.077;
      z -= Math.exp(-Math.pow(ax / 0.006, 2) - Math.pow((y - (mouthY + 0.022)) / 0.011, 2)) * 0.0042 * sculptAmp * frontFade;
      const lipW = 0.036 * mouthW;
      const xNorm = Math.min(1.5, ax / lipW);
      let smileVal = baseSmile;
      if (expr === 'smile') smileVal = Math.max(baseSmile, 0.0) + 0.85;
      else if (expr === 'heroic') smileVal = -0.18;
      else if (expr === 'wink') smileVal = x > 0 ? (baseSmile + 0.85) : (baseSmile + 0.25);

      const smileOff = smileVal * 0.010 * (xNorm * xNorm);
      const cupidBow = -0.0022 * Math.exp(-Math.pow(ax / 0.007, 2)) + 0.0018 * Math.exp(-Math.pow((ax - 0.010) / 0.008, 2));
      const yU = mouthY + 0.0065 * lipFull + cupidBow + smileOff;
      const yL = mouthY - 0.0078 * lipFull + smileOff * 0.65;
      const yPart = mouthY + smileOff * 0.85;
      const lipEnv = Math.exp(-Math.pow(ax / lipW, 2.4));
      const upperLip = Math.exp(-Math.pow((y - yU) / (0.0062 * lipFull), 2)) * lipEnv;
      const lowerLip = Math.exp(-Math.pow((y - yL) / (0.0074 * lipFull), 2)) * Math.exp(-Math.pow(ax / (lipW * 0.88), 2.4));
      const lipSeam = Math.exp(-Math.pow((y - yPart) / 0.0028, 2)) * lipEnv;
      z += (upperLip * 0.0125 + lowerLip * 0.0138 - lipSeam * 0.0065) * sculptAmp * frontFade;

      // Chin
      const chinBoost = (expr === 'heroic' ? 0.0175 : 0.0145) * (isCaricature ? 1.28 : 1.0);
      z += (Math.exp(-Math.pow(ax / (0.030 * jawW), 2) - Math.pow((y + 0.130) / 0.020, 2)) * chinBoost -
            Math.exp(-Math.pow(ax / 0.025, 2) - Math.pow((y + 0.104) / 0.0085, 2)) * 0.0055) * sculptAmp * frontFade;
    }

    // Optional Crystalline Diamond Low-Poly Faceting (watertight!)
    if (artStyle === 'lowpoly_crystal') {
      const q = 0.022;
      x = x * 0.40 + Math.round(x / q) * q * 0.60;
      y = y * 0.40 + Math.round(y / q) * q * 0.60;
      z = z * 0.40 + Math.round(z / q) * q * 0.60;
    }

    return [x, y, z];
  }

  function classifyHeadTriangleAMS(lx, ly, lz, morph = {}, strength = 1.0) {
    if (lz < 0.06) return 'skin';
    const m = (v, def = 1.0) => def + (v - def) * strength;
    const expr = morph.expression || 'neutral';
    const ax = Math.abs(lx);
    const eyeSp = m(morph.eyeSpacing || 1.0, 1.0);
    const eyeSz = m(morph.eyeSize || 1.0, 1.0);
    const browH = m(morph.browHeight || 1.0, 1.0);
    const mouthW = m(morph.mouthWidth || 1.0, 1.0) * (expr === 'smile' ? 1.08 : 1.0);
    const lipFull = m(morph.lipFullness || 1.0, 1.0);
    const baseSmile = (morph.smileLift || 0.0) * strength;
    const ex = 0.043 * eyeSp, ey = 0.019;

    const isWinkEye = expr === 'wink' && lx > 0;
    if (isWinkEye) {
      // Closed winking eyelash line
      const winkY = ey - 0.001 + 0.003 * Math.cos(Math.min(1.4, (ax - ex) / (0.018 * eyeSz)));
      if (Math.abs(ax - ex) < 0.017 * eyeSz && Math.abs(ly - winkY) < 0.0032) return 'eyebrow';
    } else {
      if (Math.hypot((ax - ex) / (0.0082 * eyeSz), (ly - ey) / (0.0076 * eyeSz)) < 1.0) return 'eye_pupil';
      if (Math.hypot((ax - ex) / (0.0175 * eyeSz), (ly - ey) / (0.0082 * eyeSz)) < 1.0) return 'eye_white';
    }

    let browY = 0.047 + (browH - 1.0) * 0.014 + 0.005 * Math.sin(Math.min(Math.PI, (ax / 0.085) * Math.PI));
    if (expr === 'heroic') browY -= 0.009 * Math.exp(-Math.pow((ax - 0.024) / 0.024, 2));
    if (ax > 0.014 * eyeSp && ax < 0.072 * eyeSp && Math.abs(ly - browY) < 0.0062) return 'eyebrow';

    const lipW = 0.035 * mouthW, xNorm = ax / lipW;
    if (xNorm < 1.0) {
      let smileVal = baseSmile;
      if (expr === 'smile') smileVal = Math.max(baseSmile, 0.0) + 0.85;
      else if (expr === 'heroic') smileVal = -0.18;
      else if (expr === 'wink') smileVal = lx > 0 ? (baseSmile + 0.85) : (baseSmile + 0.25);
      const smileOff = smileVal * 0.010 * (xNorm * xNorm);
      const lipHalfH = 0.0115 * lipFull * Math.sqrt(Math.max(0, 1 - xNorm * xNorm));
      if (Math.abs(ly - (-0.077 + smileOff)) < lipHalfH) return 'lip';
    }
    return 'skin';
  }

  async function tryLoadMediaPipe(timeoutMs = 2800) {
    if (mediaPipeTried) return mediaPipeLandmarker;
    mediaPipeTried = true;
    if (location.protocol === 'file:') return null;
    try {
      const loadTask = (async () => {
        const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm');
        const fileset = await vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        mediaPipeLandmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
            delegate: 'GPU'
          },
          runningMode: 'IMAGE',
          numFaces: 1
        });
        return mediaPipeLandmarker;
      })();
      const timer = new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs));
      return await Promise.race([loadTask, timer]);
    } catch (_) {
      return null;
    }
  }

  function generateDemoPortrait(type = 'male') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    if (c.dataset) c.dataset.isDemo = 'true';
    const ctx = c.getContext('2d');
    const palettes = {
      male: {
        skin: '#d69d76', mid: '#c68a63', hi: '#eab896', shade: 'rgba(116, 66, 44, 0.22)',
        blush: 'rgba(186, 98, 78, 0.15)', eye: '#2b598a', irisHi: '#5a94cf',
        lip: '#a85b56', lipLo: '#be7068', brow: '#2b1d15'
      },
      female: {
        skin: '#e2b290', mid: '#d19e7c', hi: '#f4cfb3', shade: 'rgba(136, 82, 64, 0.18)',
        blush: 'rgba(214, 112, 116, 0.20)', eye: '#2a7b66', irisHi: '#56b59c',
        lip: '#be5668', lipLo: '#d47082', brow: '#3e251c'
      },
      stylized: {
        skin: '#deb08d', mid: '#cc9b77', hi: '#f1caa8', shade: 'rgba(128, 76, 56, 0.20)',
        blush: 'rgba(206, 110, 88, 0.16)', eye: '#0891b2', irisHi: '#38bdf8',
        lip: '#b8625c', lipLo: '#cf7b74', brow: '#223368'
      }
    };
    const p = palettes[type] || palettes.male;
    ctx.fillStyle = p.skin;
    ctx.fillRect(0, 0, 512, 512);

    // Three-quarter sculpted studio shading envelope (forehead, cheekbones, jawline depth)
    const jawShade = ctx.createRadialGradient(256, 250, 110, 256, 275, 255);
    jawShade.addColorStop(0, 'rgba(0,0,0,0)');
    jawShade.addColorStop(0.65, p.mid);
    jawShade.addColorStop(1, p.skin);
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = jawShade;
    ctx.fillRect(0, 0, 512, 512);
    ctx.globalAlpha = 1;

    // Studio softbox highlights (forehead crest + nose bridge + cheekbones + chin)
    const hiSpots = [
      [256, 148, 85, 0.48],
      [256, 255, 26, 0.36],
      [256, 405, 42, 0.26]
    ];
    for (const [hx, hy, hr, ha] of hiSpots) {
      const hg = ctx.createRadialGradient(hx, hy, 2, hx, hy, hr);
      hg.addColorStop(0, p.hi); hg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = ha; ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Orbital socket depth & soft temple-cheek contour
    for (const sx of [-1, 1]) {
      const orb = ctx.createRadialGradient(256 + sx * 66, 232, 8, 256 + sx * 66, 234, 46);
      orb.addColorStop(0, p.shade); orb.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(256 + sx * 66, 234, 46, 0, Math.PI * 2); ctx.fill();

      const ch = ctx.createRadialGradient(256 + sx * 84, 286, 4, 256 + sx * 84, 286, 48);
      ch.addColorStop(0, p.blush); ch.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ch; ctx.beginPath(); ctx.arc(256 + sx * 84, 286, 48, 0, Math.PI * 2); ctx.fill();

      // Soft diffused malar-nasolabial volumetric contour (zero harsh vector lines!)
      const nl = ctx.createRadialGradient(256 + sx * 36, 330, 3, 256 + sx * 38, 336, 26);
      nl.addColorStop(0, 'rgba(120, 72, 52, 0.11)'); nl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = nl; ctx.beginPath(); ctx.arc(256 + sx * 38, 334, 26, 0, Math.PI * 2); ctx.fill();
    }

    // Nasal bridge + underside shadow + realistic nostril creases
    const nGrad = ctx.createRadialGradient(256, 306, 4, 256, 308, 30);
    nGrad.addColorStop(0, p.shade); nGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = nGrad; ctx.beginPath(); ctx.ellipse(256, 308, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(72, 38, 26, 0.34)';
    ctx.beginPath(); ctx.ellipse(244, 310, 5.5, 3.2, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(268, 310, 5.5, 3.2, 0.25, 0, Math.PI * 2); ctx.fill();

    // Subtle organic skin micro-texture grain
    ctx.fillStyle = 'rgba(130, 82, 58, 0.035)';
    for (let k = 0; k < 240; k++) {
      const gx = 100 + ((k * 73) % 312);
      const gy = 105 + ((k * 137) % 300);
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }

    // Sculpted layered eyebrows (feathered hair strokes instead of flat tube)
    ctx.strokeStyle = p.brow; ctx.lineCap = 'round';
    for (const sx of [-1, 1]) {
      ctx.lineWidth = type === 'female' ? 6.5 : 9.5;
      ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.moveTo(256 + sx * 32, 199);
      ctx.quadraticCurveTo(256 + sx * 72, type === 'female' ? 181 : 187, 256 + sx * 108, 199); ctx.stroke();
      ctx.lineWidth = 1.6; ctx.globalAlpha = 0.85;
      for (let h = 0; h < 11; h++) {
        const u = h / 10;
        const bx = 256 + sx * (33 + u * 74);
        const by = 199 - (type === 'female' ? 17 : 12) * Math.sin(u * Math.PI);
        ctx.beginPath(); ctx.moveTo(bx, by + 3); ctx.lineTo(bx + sx * 4, by - 4); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Lifelike Multi-Ring Iris, Eyelid Crease & Corneal Specular Catchlight
    for (const sx of [-1, 1]) {
      const ex = 256 + sx * 68, ey = 232;
      const eH = type === 'female' ? 15.0 : 13.0;
      ctx.strokeStyle = p.shade; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.ellipse(ex, ey - 5, 26, eH * 0.85, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();

      ctx.fillStyle = '#f5f8fc';
      ctx.beginPath(); ctx.ellipse(ex, ey, 23.5, eH, 0, 0, Math.PI * 2); ctx.fill();

      // Tear caruncle + subtle scleral edge shadow
      ctx.fillStyle = 'rgba(205, 130, 120, 0.35)';
      ctx.beginPath(); ctx.arc(ex - sx * 19, ey + 1, 3.8, 0, Math.PI * 2); ctx.fill();

      const iGrad = ctx.createRadialGradient(ex - 2, ey + 2, 3, ex, ey, 11.5);
      iGrad.addColorStop(0, p.irisHi);
      iGrad.addColorStop(0.68, p.eye);
      iGrad.addColorStop(1, '#111827');
      ctx.fillStyle = iGrad;
      ctx.beginPath(); ctx.arc(ex, ey, 11.5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#090d16';
      ctx.beginPath(); ctx.arc(ex, ey, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ex + 3.6, ey - 3.6, 2.7, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.arc(ex - 3.2, ey + 3.2, 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = p.brow; ctx.lineWidth = type === 'female' ? 3.2 : 2.8;
      ctx.beginPath(); ctx.ellipse(ex, ey, 24, eH, 0, Math.PI * 1.10, Math.PI * 1.90); ctx.stroke();
    }

    // Two-tone sculpted lips + soft chin shadow underneath
    ctx.fillStyle = p.lip;
    ctx.beginPath(); ctx.moveTo(212, 359); ctx.quadraticCurveTo(234, 344, 256, 352);
    ctx.quadraticCurveTo(278, 344, 300, 359); ctx.quadraticCurveTo(256, 366, 212, 359); ctx.fill();
    ctx.fillStyle = p.lipLo;
    ctx.beginPath(); ctx.moveTo(214, 360); ctx.quadraticCurveTo(256, 386, 298, 360);
    ctx.quadraticCurveTo(256, 366, 214, 360); ctx.fill();
    ctx.strokeStyle = 'rgba(92, 38, 36, 0.35)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(214, 359.5); ctx.quadraticCurveTo(256, 365, 298, 359.5); ctx.stroke();
    const chinShade = ctx.createRadialGradient(256, 387, 3, 256, 387, 24);
    chinShade.addColorStop(0, p.shade); chinShade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = chinShade; ctx.beginPath(); ctx.ellipse(256, 387, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
    return c;
  }

  function rgbToHex(r, g, b) {
    const h = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return `#${h(r)}${h(g)}${h(b)}`;
  }

  function hexToRgb(hex) {
    const h = (hex || '#f0bfa0').replace('#', '');
    return [parseInt(h.slice(0, 2), 16) || 235, parseInt(h.slice(2, 4), 16) || 190, parseInt(h.slice(4, 6), 16) || 160];
  }

  function samplePatch(rawData, cx, cy, rad) {
    let r = 0, g = 0, b = 0, c = 0;
    for (let y = Math.max(0, cy - rad); y <= Math.min(WORK_SIZE - 1, cy + rad); y += 2) {
      for (let x = Math.max(0, cx - rad); x <= Math.min(WORK_SIZE - 1, cx + rad); x += 2) {
        const i = (y * WORK_SIZE + x) * 4;
        r += rawData[i]; g += rawData[i + 1]; b += rawData[i + 2]; c++;
      }
    }
    return c ? [r / c, g / c, b / c] : [220, 180, 150];
  }

  // ==========================================================================
  // INDEPENDENT PER-AVATAR SESSION FACTORY
  // ==========================================================================
  function createSession() {
    let sourceImage = null;
    let landmarks = null;
    let imgRect = { x: 0, y: 0, w: 1, h: 1 };
    const oval = { cx: 0.50, cy: 0.48, rx: 0.29, ry: 0.37, rot: 0.0 };
    const extractedColors = { skin: '#f0bfa0', hair: '#2e1f18', lip: '#c4746c', eye: '#261e1a', eyebrow: '#2b1e17' };
    let currentMorph = {
      faceWidth: 1.0, jawWidth: 1.0, chinLength: 1.0, eyeSpacing: 1.0, eyeSize: 1.0,
      browHeight: 1.0, noseWidth: 1.0, noseLength: 1.0, noseProj: 1.0, mouthWidth: 1.0, lipFullness: 1.0, smileLift: 0.0
    };
    let baseUnitDirs = null;

    let lastEffectiveMorph = { ...currentMorph, userNoseScale: 1.0, expression: 'neutral', artStyle: 'ultra_real' };
    let lastMorphStrength = 1.0;
    let lastFaceCurvature = 0.78;
    let lastAlignedFaceDataUrl = null;
    let lastStyleSuggestion = { hairStyle: 'short_fade', beardStyle: 'none' };

    function evalFacePatchShell(nx, ny, nz, morph, strength, curvature = 0.78) {
      const [fx, fy, fz] = evalAnatomicalHead(nx, ny, nz, morph, strength);
      // Compress back hemisphere smoothly & monotonically into a sleek watertight back cap (0 open edges!)
      const zCapFront = 0.048;
      const zCapBack = 0.022;
      let x = fx;
      let y = fy;
      let z = fz;

      if (nz < 0.22) {
        const tBack = smoothstep(0.22, -0.45, nz);
        const shrink = 1.0 - 0.11 * tBack;
        x *= shrink;
        y *= shrink;
      }
      if (z < zCapFront) {
        const delta = z - zCapFront; // <= 0
        z = zCapBack + (zCapFront - zCapBack) * Math.exp(delta * 10.5);
      }

      // Uniform radial bend on both front & back preserves strictly positive shell thickness everywhere!
      const r2 = Math.min(1.45, Math.pow(x / 0.132, 2) + Math.pow(y / 0.168, 2));
      const curv = Math.max(0.0, Math.min(1.5, curvature));
      z += (0.85 - curv) * 0.042 * r2;
      return [x, y, z];
    }

    function updateFacePatchGeometry(headBundle, curvature = lastFaceCurvature) {
      if (!headBundle || !headBundle.facePatchMesh || !baseUnitDirs) return;
      lastFaceCurvature = Math.max(0.0, Math.min(1.5, curvature));
      const pGeo = headBundle.facePatchMesh.geometry;
      const pos = pGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const [x, y, z] = evalFacePatchShell(
          baseUnitDirs[i * 3], baseUnitDirs[i * 3 + 1], baseUnitDirs[i * 3 + 2],
          lastEffectiveMorph, lastMorphStrength, lastFaceCurvature
        );
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
      pGeo.computeVertexNormals();

      // Keep optional Visor Frame hugging the face oval perimeter cleanly!
      if (headBundle.visorFrameMesh) {
        const pts = [];
        const segs = 48;
        const faceW = 1.0 + ((lastEffectiveMorph.faceWidth || 1.0) - 1.0) * lastMorphStrength;
        const rx = 0.128 * faceW;
        const ry = 0.162;
        for (let k = 0; k < segs; k++) {
          const ang = (k / segs) * Math.PI * 2;
          const vx = Math.cos(ang) * rx;
          const vy = Math.sin(ang) * ry - 0.004;
          const r2 = Math.min(1.45, Math.pow(vx / 0.132, 2) + Math.pow(vy / 0.168, 2));
          const vz = 0.056 + (0.85 - lastFaceCurvature) * 0.042 * r2;
          pts.push(new THREE.Vector3(vx, vy, vz));
        }
        const curve = new THREE.CatmullRomCurve3(pts, true);
        const newGeo = new THREE.TubeGeometry(curve, 56, 0.0095, 10, true);
        if (headBundle.visorFrameMesh.geometry) headBundle.visorFrameMesh.geometry.dispose();
        headBundle.visorFrameMesh.geometry = newGeo;
      }
    }

    function buildSculptedEarGeometry(sideSign) {
      // Closed pole-welded anatomical pinna (helix ridge, concha bowl, antihelix, lobe -> 0 open edges!)
      const g = new THREE.SphereGeometry(1, 24, 18);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const nx = pos.getX(i), ny = pos.getY(i), nz = pos.getZ(i);
        const rRad = Math.hypot(ny * 0.85, nz * 1.05);
        // Sculpted lateral relief on outer ear face (nx * sideSign > 0)
        const isOuter = (nx * sideSign) > -0.15;
        let xOff = nx * 0.011;
        let yOff = ny * 0.030;
        let zOff = nz * 0.019;
        // Narrow upper pinna flare & fuller soft earlobe below
        if (ny > 0) zOff *= (1.0 + 0.16 * Math.sin(ny * Math.PI * 0.8));
        else zOff *= (1.0 - 0.28 * (-ny));
        // Pin ear curve slightly toward skull behind, flare outer helix edge forward
        const bowl = isOuter ? (Math.exp(-Math.pow((rRad - 0.18) / 0.28, 2)) * -0.0052) : 0;
        const helix = isOuter ? (Math.exp(-Math.pow((rRad - 0.78) / 0.16, 2)) * 0.0038) : 0;
        const tragus = (isOuter && nz > 0.25 && ny < 0.12 && ny > -0.35) ? 0.0032 : 0;
        xOff += sideSign * (bowl + helix + tragus);
        // Gently cup backwards toward cranium on anterior side
        xOff -= sideSign * nz * 0.0035;
        pos.setXYZ(i, xOff, yOff, zOff);
      }
      g.computeVertexNormals();
      return g;
    }

    function createHeadGroup() {
      const group = new THREE.Group();
      group.name = 'avatar_head_group';

      // Keep SphereGeometry's NATIVE 360° spherical UVs!
      // Front face maps cleanly to u ∈ [0..0.5] (nz > 0), while back skull u ∈ [0.5..1.0] (nz <= 0) is 100% pure skin!
      const geo = new THREE.SphereGeometry(1, U_SEGS, V_SEGS);
      const pos = geo.attributes.position;
      const nVerts = pos.count;
      baseUnitDirs = new Float32Array(nVerts * 3);

      for (let i = 0; i < nVerts; i++) {
        const nx = pos.getX(i), ny = pos.getY(i), nz = pos.getZ(i);
        baseUnitDirs[i * 3] = nx; baseUnitDirs[i * 3 + 1] = ny; baseUnitDirs[i * 3 + 2] = nz;
        const [x, y, z] = evalAnatomicalHead(nx, ny, nz, currentMorph, 1.0);
        pos.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();

      const headMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(extractedColors.skin),
        roughness: 0.60,
        metalness: 0.02,
        clearcoat: 0.06,
        clearcoatRoughness: 0.52,
        normalScale: new THREE.Vector2(0.34, 0.34)
      });
      const headMesh = new THREE.Mesh(geo, headMat);
      headMesh.name = 'zone_head_face'; headMesh.castShadow = true; headMesh.receiveShadow = true;
      group.add(headMesh);

      // Dedicated Watertight 3D Face-Only Shell (for Face-Replace on Custom Models — NO back skull, ears, or neck plug!)
      const facePatchGroup = new THREE.Group();
      facePatchGroup.name = 'avatar_face_patch_group';
      facePatchGroup.position.set(0, 0, -0.088); // Pivot sits right on the face contact plane!
      facePatchGroup.visible = false;

      const patchGeo = new THREE.SphereGeometry(1, U_SEGS, V_SEGS);
      const facePatchMesh = new THREE.Mesh(patchGeo, headMat);
      facePatchMesh.name = 'zone_head_face';
      facePatchMesh.castShadow = true;
      facePatchMesh.receiveShadow = true;
      facePatchGroup.add(facePatchMesh);

      const visorMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#38bdf8'), roughness: 0.28, metalness: 0.72 });
      const visorFrameMesh = new THREE.Mesh(new THREE.BufferGeometry(), visorMat);
      visorFrameMesh.name = 'zone_accent';
      visorFrameMesh.castShadow = true;
      visorFrameMesh.receiveShadow = true;
      visorFrameMesh.visible = false;
      facePatchGroup.add(visorFrameMesh);
      group.add(facePatchGroup);

      const earMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(extractedColors.skin).convertSRGBToLinear(), roughness: 0.56, metalness: 0.02 });
      const earL = new THREE.Mesh(buildSculptedEarGeometry(-1), earMat);
      earL.position.set(-0.123, -0.012, -0.020); earL.rotation.set(0.04, -0.22, -0.06); earL.name = 'zone_skin_ear_l';
      const earR = new THREE.Mesh(buildSculptedEarGeometry(1), earMat);
      earR.position.set(0.123, -0.012, -0.020); earR.rotation.set(0.04, 0.22, 0.06); earR.name = 'zone_skin_ear_r';
      group.add(earL, earR);

      const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.11, 24), earMat);
      plug.position.set(0, -0.140, -0.018); plug.name = 'zone_skin_plug';
      group.add(plug);

      const bundle = {
        group, headMesh, facePatchGroup, facePatchMesh, visorFrameMesh, visorMat,
        headMat, earMat, earL, earR, plug,
        faceTexture: null, faceNormalTexture: null, faceRoughTexture: null, amsTexture: null
      };
      updateFacePatchGeometry(bundle, lastFaceCurvature);
      return bundle;
    }

    function computeFitRect(iw, ih) {
      const a = iw / (ih || 1);
      imgRect = a >= 1 ? { x: 0, y: (1 - 1 / a) * 0.5, w: 1, h: 1 / a } : { x: (1 - a) * 0.5, y: 0, w: a, h: 1 };
    }

    function extractMorph() {
      if (!landmarks) {
        const r = (oval.rx / (oval.ry || 0.36)) / 0.78;
        currentMorph = {
          faceWidth: Math.max(0.86, Math.min(1.16, r)), jawWidth: Math.max(0.85, Math.min(1.15, 0.5 + 0.5 * r)),
          chinLength: 1.0, eyeSpacing: 1.0, eyeSize: 1.0, browHeight: 1.0,
          noseWidth: 1.0, noseLength: 1.0, noseProj: 1.0, mouthWidth: 1.0, lipFullness: 1.0, smileLift: 0.0
        };
        return;
      }
      const lm = landmarks;
      const d2 = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
      const cm = (v, lo = 0.78, hi = 1.24) => Math.max(lo, Math.min(hi, v));
      const fH = d2(10, 152) || 0.3, fW = d2(234, 454), jW = d2(172, 397);
      const eD = Math.hypot((lm[33].x + lm[133].x) * 0.5 - (lm[362].x + lm[263].x) * 0.5, (lm[33].y + lm[133].y) * 0.5 - (lm[362].y + lm[263].y) * 0.5);
      const eW = (d2(33, 133) + d2(362, 263)) * 0.5, nW = d2(48, 278), nL = d2(168, 2);
      const mW = d2(61, 291), lH = d2(13, 14) + d2(0, 17) * 0.5, chD = d2(17, 152);
      const bD = (d2(105, 159) + d2(334, 386)) * 0.5;
      const smileNorm = Math.max(-0.5, Math.min(1.2, ((((lm[13].y + lm[14].y) * 0.5) - ((lm[61].y + lm[291].y) * 0.5)) / fH) * 28));
      const noseZ = Math.abs((lm[1].z || 0) - (lm[33].z + lm[263].z) * 0.5);

      currentMorph = {
        faceWidth: cm((fW / fH) / 0.76, 0.85, 1.18), jawWidth: cm((jW / (fW || 0.2)) / 0.78, 0.82, 1.18),
        chinLength: cm((chD / fH) / 0.19, 0.84, 1.20), eyeSpacing: cm((eD / (fW || 0.2)) / 0.44, 0.86, 1.16),
        eyeSize: cm((eW / (fW || 0.2)) / 0.19, 0.84, 1.20), browHeight: cm((bD / fH) / 0.085, 0.82, 1.22),
        noseWidth: cm((nW / (fW || 0.2)) / 0.24, 0.82, 1.20), noseLength: cm((nL / fH) / 0.28, 0.88, 1.12),
        noseProj: cm(0.92 + noseZ * 1.4, 0.85, 1.08), mouthWidth: cm((mW / (fW || 0.2)) / 0.36, 0.82, 1.22),
        lipFullness: cm((lH / fH) / 0.095, 0.80, 1.28), smileLift: smileNorm
      };
    }

    function autoFitOval() {
      if (!sourceImage) return;
      const iw = sourceImage.naturalWidth || sourceImage.videoWidth || sourceImage.width;
      const ih = sourceImage.naturalHeight || sourceImage.videoHeight || sourceImage.height;
      computeFitRect(iw, ih);
      if (landmarks) {
        const lm = landmarks;
        const tx = (nx) => imgRect.x + nx * imgRect.w, ty = (ny) => imgRect.y + ny * imgRect.h;
        const lE = { x: tx((lm[33].x + lm[133].x) * 0.5), y: ty((lm[33].y + lm[133].y) * 0.5) };
        const rE = { x: tx((lm[362].x + lm[263].x) * 0.5), y: ty((lm[362].y + lm[263].y) * 0.5) };
        const chin = { x: tx(lm[152].x), y: ty(lm[152].y) }, fh = { x: tx(lm[10].x), y: ty(lm[10].y) };
        const cL = { x: tx(lm[234].x), y: ty(lm[234].y) }, cR = { x: tx(lm[454].x), y: ty(lm[454].y) };
        const fH = Math.hypot(chin.x - fh.x, chin.y - fh.y), fW = Math.hypot(cR.x - cL.x, cR.y - cL.y);
        oval.cx = (lE.x + rE.x) * 0.5;
        oval.cy = (fh.y + chin.y) * 0.5 - fH * 0.03;
        oval.rx = Math.max(0.08, Math.min(0.48, fW * 0.56));
        oval.ry = Math.max(0.10, Math.min(0.48, fH * 0.58));
        oval.rot = Math.atan2(rE.y - lE.y, rE.x - lE.x);
      } else {
        oval.cx = 0.50; oval.cy = 0.48; oval.rx = 0.28; oval.ry = 0.36; oval.rot = 0;
      }
      extractMorph();
    }

    function getHandles(cw, ch) {
      const cx = oval.cx * cw, cy = oval.cy * ch, rx = oval.rx * cw, ry = oval.ry * ch;
      const c = Math.cos(oval.rot), s = Math.sin(oval.rot);
      const pt = (lx, ly) => ({ x: cx + lx * c - ly * s, y: cy + lx * s + ly * c });
      return { left: pt(-rx, 0), right: pt(rx, 0), top: pt(0, -ry), bottom: pt(0, ry), rotate: pt(0, -ry - 18) };
    }

    function drawOverlay(previewCanvas) {
      if (!previewCanvas || !sourceImage) return;
      const ctx = previewCanvas.getContext('2d');
      const cw = previewCanvas.width, ch = previewCanvas.height;
      ctx.clearRect(0, 0, cw, ch);
      ctx.fillStyle = '#090e1a'; ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(sourceImage, imgRect.x * cw, imgRect.y * ch, imgRect.w * cw, imgRect.h * ch);

      const cx = oval.cx * cw, cy = oval.cy * ch, rx = oval.rx * cw, ry = oval.ry * ch;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, cw, ch); ctx.ellipse(cx, cy, rx, ry, oval.rot, 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(4, 10, 22, 0.55)'; ctx.fill('evenodd');
      ctx.restore();

      ctx.save(); ctx.translate(cx, cy); ctx.rotate(oval.rot);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(-rx * 0.85, -ry * 0.12); ctx.lineTo(rx * 0.85, -ry * 0.12);
      ctx.moveTo(0, -ry * 0.88); ctx.lineTo(0, ry * 0.88); ctx.stroke();
      ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(0, -ry); ctx.lineTo(0, -ry - 18); ctx.stroke();
      ctx.restore();

      for (const [key, h] of Object.entries(getHandles(cw, ch))) {
        ctx.beginPath(); ctx.arc(h.x, h.y, key === 'rotate' ? 6.5 : 5.8, 0, Math.PI * 2);
        ctx.fillStyle = key === 'rotate' ? '#38bdf8' : '#10b981'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      }
    }

    async function processPhoto(imageSource, headBundle, options = {}) {
      sourceImage = imageSource;
      const isDemo = !!(options.skipLandmarker || (imageSource && imageSource.dataset && imageSource.dataset.isDemo === 'true'));
      const lm = isDemo ? null : await tryLoadMediaPipe();
      landmarks = null;
      if (lm) {
        try {
          const res = lm.detect(imageSource);
          if (res && res.faceLandmarks && res.faceLandmarks.length > 0) landmarks = res.faceLandmarks[0];
        } catch (_) {}
      }
      autoFitOval();
      return applySculptAndTexture(headBundle, options);
    }

    function applySculptAndTexture(headBundle, options = {}) {
      if (!sourceImage || !headBundle) return { detected: false, colors: { ...extractedColors }, oval: { ...oval } };
      const {
        reliefDepth = 1.0,
        noseScale = 1.0,
        featherEdge = 0.14,
        faceBrightness = 0.94,
        faceDetail = 1.0,
        expression = 'neutral',
        artStyle = 'ultra_real',
        equalizeLighting = false,
        previewCanvas = null
      } = options;

      // 1. Warp user portrait cleanly into a 512x512 aligned face canvas
      const stage = document.createElement('canvas');
      stage.width = WORK_SIZE; stage.height = WORK_SIZE;
      const sctx = stage.getContext('2d');
      sctx.fillStyle = '#d8a98a'; sctx.fillRect(0, 0, WORK_SIZE, WORK_SIZE);
      sctx.drawImage(sourceImage, imgRect.x * WORK_SIZE, imgRect.y * WORK_SIZE, imgRect.w * WORK_SIZE, imgRect.h * WORK_SIZE);

      // Sample TRUE natural hair color from the upper crown region just above the face oval!
      const stageData = sctx.getImageData(0, 0, WORK_SIZE, WORK_SIZE).data;
      const crownX = Math.max(24, Math.min(WORK_SIZE - 24, Math.round(oval.cx * WORK_SIZE)));
      const crownY = Math.max(16, Math.min(WORK_SIZE - 24, Math.round((oval.cy - oval.ry * 1.08) * WORK_SIZE)));
      const hairSample = samplePatch(stageData, crownX, crownY, 18);
      // Avoid picking pure studio white/grey backdrop if user is bald or photo tightly cropped
      const hLuma = hairSample[0] * 0.299 + hairSample[1] * 0.587 + hairSample[2] * 0.114;
      const hSat = Math.max(hairSample[0], hairSample[1], hairSample[2]) - Math.min(hairSample[0], hairSample[1], hairSample[2]);
      if (hLuma < 205 || hSat > 18) {
        extractedColors.hair = rgbToHex(hairSample[0] * 0.88, hairSample[1] * 0.88, hairSample[2] * 0.88);
      }

      const work = document.createElement('canvas');
      work.width = WORK_SIZE; work.height = WORK_SIZE;
      const ctx = work.getContext('2d');
      ctx.save();
      ctx.translate(WORK_SIZE * 0.5, WORK_SIZE * 0.5);
      ctx.scale(0.45 / (oval.rx || 0.28), 0.46 / (oval.ry || 0.36));
      ctx.rotate(-oval.rot);
      ctx.drawImage(stage, -oval.cx * WORK_SIZE, -oval.cy * WORK_SIZE);
      ctx.restore();

      const imgObj = ctx.getImageData(0, 0, WORK_SIZE, WORK_SIZE);
      const rawData = imgObj.data;

      // STUDIO PHOTO AI — Auto-Shadow & Anti-Flash Illumination Equalizer (100% Local!)
      if (equalizeLighting) {
        const lCheek = samplePatch(rawData, 162, 286, 28);
        const rCheek = samplePatch(rawData, 350, 286, 28);
        const fHead = samplePatch(rawData, 256, 148, 24);
        const chinP = samplePatch(rawData, 256, 405, 22);
        const lL = Math.max(25, lCheek[0] * 0.299 + lCheek[1] * 0.587 + lCheek[2] * 0.114);
        const rL = Math.max(25, rCheek[0] * 0.299 + rCheek[1] * 0.587 + rCheek[2] * 0.114);
        const tL = Math.max(25, fHead[0] * 0.299 + fHead[1] * 0.587 + fHead[2] * 0.114);
        const bL = Math.max(25, chinP[0] * 0.299 + chinP[1] * 0.587 + chinP[2] * 0.114);
        const meanL = (lL + rL + tL + bL) * 0.25;
        const slopeX = Math.max(-0.35, Math.min(0.35, ((rL - lL) / Math.max(40, meanL)) * 0.55));
        const slopeY = Math.max(-0.25, Math.min(0.25, ((bL - tL) / Math.max(40, meanL)) * 0.42));
        for (let y = 0; y < WORK_SIZE; y++) {
          const ny = (y / WORK_SIZE) - 0.5;
          for (let x = 0; x < WORK_SIZE; x++) {
            const nx = (x / WORK_SIZE) - 0.5;
            const i = (y * WORK_SIZE + x) * 4;
            const luma = rawData[i] * 0.299 + rawData[i + 1] * 0.587 + rawData[i + 2] * 0.114;
            // Level left/right & top/bottom shadows + gently tame blown flash highlights
            let gain = 1.0 - slopeX * nx * 1.4 - slopeY * ny * 1.2;
            if (luma > 228) gain *= (228 + (luma - 228) * 0.35) / Math.max(1, luma);
            gain = Math.max(0.76, Math.min(1.28, gain));
            rawData[i] = Math.min(255, Math.round(rawData[i] * gain));
            rawData[i + 1] = Math.min(255, Math.round(rawData[i + 1] * gain));
            rawData[i + 2] = Math.min(255, Math.round(rawData[i + 2] * gain));
          }
        }
        ctx.putImageData(imgObj, 0, 0);
      }

      // Save aligned portrait snapshot for Photo <-> 3D Ghost Mirror Overlay!
      try { lastAlignedFaceDataUrl = work.toDataURL('image/jpeg', 0.82); } catch (_) {}

      const c1 = samplePatch(rawData, 168, 286, 22), c2 = samplePatch(rawData, 344, 286, 22), c3 = samplePatch(rawData, 256, 150, 20);
      const bMult = Math.max(0.7, Math.min(1.25, faceBrightness));
      // Natural warm skin-to-statue tone balance (anti-burn cap <= 236 prevents chalky white forehead/cheeks!)
      const skinR = Math.min(236, ((c1[0] + c2[0] + c3[0]) / 3) * bMult);
      const skinG = Math.min(230, ((c1[1] + c2[1] + c3[1]) / 3) * bMult);
      const skinB = Math.min(224, ((c1[2] + c2[2] + c3[2]) / 3) * bMult);
      extractedColors.skin = rgbToHex(skinR, skinG, skinB);
      const lipRGB = samplePatch(rawData, 256, 366, 10);
      extractedColors.lip = rgbToHex(lipRGB[0] * 0.92 * bMult, lipRGB[1] * 0.78 * bMult, lipRGB[2] * 0.78 * bMult);
      const browRGB = samplePatch(rawData, 185, 192, 10);
      extractedColors.eyebrow = rgbToHex(browRGB[0] * 0.65, browRGB[1] * 0.65, browRGB[2] * 0.65);
      // Sample iris/eye color from left & right eye centers
      const eyeL = samplePatch(rawData, 186, 232, 6);
      const eyeR = samplePatch(rawData, 326, 232, 6);
      extractedColors.eye = rgbToHex(((eyeL[0] + eyeR[0]) * 0.5) * 0.72, ((eyeL[1] + eyeR[1]) * 0.5) * 0.72, ((eyeL[2] + eyeR[2]) * 0.5) * 0.72);

      // Local Photo AI Auto-Style Analysis (100% browser canvas — detects beard darkness & long side hair!)
      const jawL = samplePatch(rawData, 182, 396, 16), jawC = samplePatch(rawData, 256, 424, 16), jawR = samplePatch(rawData, 330, 396, 16);
      const cheekLuma = (skinR * 0.299 + skinG * 0.587 + skinB * 0.114) / Math.max(0.7, bMult);
      const jawLuma = ((jawL[0] + jawC[0] + jawR[0]) * 0.299 + (jawL[1] + jawC[1] + jawR[1]) * 0.587 + (jawL[2] + jawC[2] + jawR[2]) * 0.114) / 3;
      const beardDelta = cheekLuma - jawLuma;
      const sugBeard = beardDelta > 44 ? 'full_beard' : (beardDelta > 24 ? 'stubble' : 'none');

      // Check left/right side-of-neck strips in original photo stage to see if hair drapes down past the jaw!
      const sideLx = Math.max(12, Math.min(WORK_SIZE - 12, Math.round((oval.cx - oval.rx * 1.18) * WORK_SIZE)));
      const sideRx = Math.max(12, Math.min(WORK_SIZE - 12, Math.round((oval.cx + oval.rx * 1.18) * WORK_SIZE)));
      const sideY = Math.max(12, Math.min(WORK_SIZE - 12, Math.round((oval.cy + oval.ry * 0.65) * WORK_SIZE)));
      const sHairL = samplePatch(stageData, sideLx, sideY, 12), sHairR = samplePatch(stageData, sideRx, sideY, 12);
      const hairDist = (s) => Math.hypot(s[0] - hairSample[0], s[1] - hairSample[1], s[2] - hairSample[2]);
      const hasLongSides = (hLuma < 195) && (hairDist(sHairL) < 58 && hairDist(sHairR) < 58);
      const sugHair = hasLongSides
        ? (sugBeard === 'none' ? 'glam_waves' : 'wavy_medium')
        : (sugBeard !== 'none' ? 'short_fade' : (extractedColors.lip && lipRGB[0] - lipRGB[1] > 48 ? 'bob_chic' : 'wavy_medium'));
      lastStyleSuggestion = { hairStyle: sugHair, beardStyle: sugBeard };

      // 2. Bake Zero-Seam 360° Front-Hemisphere Spherical Atlas (1024x512) + Photo Normal & Roughness Maps!
      const rawLuma512 = new Float32Array(WORK_SIZE * WORK_SIZE);
      const blurLuma512 = new Float32Array(WORK_SIZE * WORK_SIZE);
      for (let i = 0, p = 0; i < rawLuma512.length; i++, p += 4) {
        rawLuma512[i] = (rawData[p] * 0.299 + rawData[p + 1] * 0.587 + rawData[p + 2] * 0.114) / 255;
      }
      // Fast 5x5 local illumination baseline to isolate pure crisp facial creases & pores
      for (let y = 0; y < WORK_SIZE; y++) {
        for (let x = 0; x < WORK_SIZE; x++) {
          let sum = 0, cnt = 0;
          for (let dy = -4; dy <= 4; dy += 2) {
            const yy = Math.max(0, Math.min(WORK_SIZE - 1, y + dy));
            for (let dx = -4; dx <= 4; dx += 2) {
              const xx = Math.max(0, Math.min(WORK_SIZE - 1, x + dx));
              sum += rawLuma512[yy * WORK_SIZE + xx];
              cnt++;
            }
          }
          blurLuma512[y * WORK_SIZE + x] = sum / cnt;
        }
      }

      const texCanvas = document.createElement('canvas');
      texCanvas.width = ATLAS_W; texCanvas.height = ATLAS_H;
      const tctx = texCanvas.getContext('2d');
      const atlasImg = tctx.createImageData(ATLAS_W, ATLAS_H);
      const ad = atlasImg.data;

      const NORM_W = 512, NORM_H = 256;
      const normCanvas = document.createElement('canvas');
      normCanvas.width = NORM_W; normCanvas.height = NORM_H;
      const nctx = normCanvas.getContext('2d');
      const normImg = nctx.createImageData(NORM_W, NORM_H);
      const nd = normImg.data;

      const roughCanvas = document.createElement('canvas');
      roughCanvas.width = NORM_W; roughCanvas.height = NORM_H;
      const rctx = roughCanvas.getContext('2d');
      const roughImg = rctx.createImageData(NORM_W, NORM_H);
      const rd = roughImg.data;

      // Stay strictly inside rad <= 0.94 so dark photo backgrounds NEVER bleed into the cheek/jaw edge!
      const innerR = Math.max(0.52, 0.84 - featherEdge * 0.80);
      const outerR = Math.min(0.95, Math.max(innerR + 0.16, 0.93));
      const detailStrength = Math.max(0, Math.min(1.8, faceDetail));

      // Precompute sin/cos tables for ultra-fast ~4ms bake!
      const cosPhi = new Float32Array(ATLAS_W), sinPhi = new Float32Array(ATLAS_W);
      for (let tx = 0; tx < ATLAS_W; tx++) {
        const phi = ((tx + 0.5) / ATLAS_W) * Math.PI * 2;
        cosPhi[tx] = Math.cos(phi);
        sinPhi[tx] = Math.sin(phi);
      }

      for (let ty = 0; ty < ATLAS_H; ty++) {
        const theta = ((ty + 0.5) / ATLAS_H) * Math.PI;
        const sinT = Math.sin(theta);
        const ny = Math.cos(theta);
        const yFace = ny * 0.172;
        const vFace = 0.5 - (yFace + 0.006) / 0.305;
        const sy = Math.max(0, Math.min(WORK_SIZE - 1, Math.round(vFace * (WORK_SIZE - 1))));
        const eyNorm = (vFace - 0.50) / 0.46;

        for (let tx = 0; tx < ATLAS_W; tx++) {
          const nz = sinPhi[tx] * sinT;
          const idx = (ty * ATLAS_W + tx) * 4;

          if (nz <= 0.06) {
            // Back hemisphere & sides behind ears -> 100% pure clean skin tone!
            ad[idx] = skinR;
            ad[idx + 1] = skinG;
            ad[idx + 2] = skinB;
            ad[idx + 3] = 255;
            continue;
          }

          const nx = -cosPhi[tx] * sinT;
          const xFace = nx * 0.135;
          const uFace = 0.5 + xFace / 0.240;

          if (uFace <= 0.02 || uFace >= 0.98 || vFace <= 0.02 || vFace >= 0.98) {
            ad[idx] = skinR; ad[idx + 1] = skinG; ad[idx + 2] = skinB; ad[idx + 3] = 255;
            continue;
          }

          const exNorm = (uFace - 0.50) / 0.45;
          const rad = Math.hypot(exNorm, eyNorm);
          const ovalAlpha = 1.0 - smoothstep(innerR, outerR, rad);
          const hemiFade = smoothstep(0.06, 0.42, nz);
          const alpha = ovalAlpha * hemiFade;

          if (alpha <= 0.002) {
            ad[idx] = skinR; ad[idx + 1] = skinG; ad[idx + 2] = skinB; ad[idx + 3] = 255;
            continue;
          }

          const sx = Math.max(0, Math.min(WORK_SIZE - 1, Math.round(uFace * (WORK_SIZE - 1))));
          const si = (sy * WORK_SIZE + sx) * 4;
          let pr = Math.min(242, rawData[si] * bMult);
          let pg = Math.min(238, rawData[si + 1] * bMult);
          let pb = Math.min(234, rawData[si + 2] * bMult);

          // Anti-halo edge guard: reject sudden dark background/hair spikes in the outer cheek/jaw transition ring!
          if (rad > 0.68) {
            const cDiff = (Math.abs(pr - skinR) + Math.abs(pg - skinG) + Math.abs(pb - skinB)) / 3;
            if (cDiff > 38) {
              const suppress = smoothstep(0.68, 0.86, rad) * smoothstep(38, 92, cDiff);
              pr = pr * (1 - suppress) + skinR * suppress;
              pg = pg * (1 - suppress) + skinG * suppress;
              pb = pb * (1 - suppress) + skinB * suppress;
            }
          }

          ad[idx] = Math.min(255, pr * alpha + skinR * (1 - alpha));
          ad[idx + 1] = Math.min(255, pg * alpha + skinG * (1 - alpha));
          ad[idx + 2] = Math.min(255, pb * alpha + skinB * (1 - alpha));
          ad[idx + 3] = 255;
        }
      }
      tctx.putImageData(atlasImg, 0, 0);

      // Bake matching 512x256 Tangent-Space Photo Normal Map + Realistic Specular Roughness Map
      for (let ty = 0; ty < NORM_H; ty++) {
        const theta = ((ty + 0.5) / NORM_H) * Math.PI;
        const sinT = Math.sin(theta), ny = Math.cos(theta);
        const vFace = 0.5 - (ny * 0.172 + 0.006) / 0.305;
        const sy = Math.max(1, Math.min(WORK_SIZE - 2, Math.round(vFace * (WORK_SIZE - 1))));
        const eyNorm = (vFace - 0.50) / 0.46;
        for (let tx = 0; tx < NORM_W; tx++) {
          const phi = ((tx + 0.5) / NORM_W) * Math.PI * 2;
          const nz = Math.sin(phi) * sinT;
          const p = (ty * NORM_W + tx) * 4;
          nd[p] = 128; nd[p + 1] = 128; nd[p + 2] = 255; nd[p + 3] = 255;
          rd[p] = 154; rd[p + 1] = 154; rd[p + 2] = 154; rd[p + 3] = 255;
          if (nz <= 0.06) continue;
          const nx = -Math.cos(phi) * sinT;
          const uFace = 0.5 + (nx * 0.135) / 0.240;
          if (uFace <= 0.03 || uFace >= 0.97 || vFace <= 0.03 || vFace >= 0.97) continue;
          const rad = Math.hypot((uFace - 0.50) / 0.45, eyNorm);
          const alpha = (1.0 - smoothstep(innerR, outerR, rad)) * smoothstep(0.06, 0.42, nz);
          if (alpha <= 0.04) continue;

          const sx = Math.max(1, Math.min(WORK_SIZE - 2, Math.round(uFace * (WORK_SIZE - 1))));
          const gx = (rawLuma512[sy * WORK_SIZE + (sx + 1)] - rawLuma512[sy * WORK_SIZE + (sx - 1)]) * detailStrength;
          const gy = (rawLuma512[(sy + 1) * WORK_SIZE + sx] - rawLuma512[(sy - 1) * WORK_SIZE + sx]) * detailStrength;
          // Subtle dermal micro-pore grain inside cheeks & forehead
          const pore = Math.sin(uFace * 210) * Math.cos(vFace * 240) * 0.035 * detailStrength;
          nd[p] = Math.max(24, Math.min(232, Math.round(128 - (gx * 240 + pore * 38) * alpha)));
          nd[p + 1] = Math.max(24, Math.min(232, Math.round(128 + (gy * 240 + pore * 38) * alpha)));
          nd[p + 2] = 255;

          // Anatomical specular roughness (wet cornea 0.18, satin lips 0.34, matte skin 0.62, matte brow 0.78)
          let rVal = 156;
          const eyeDistL = Math.hypot((uFace - 0.365) / 0.055, (vFace - 0.453) / 0.032);
          const eyeDistR = Math.hypot((uFace - 0.635) / 0.055, (vFace - 0.453) / 0.032);
          const lipDist = Math.hypot((uFace - 0.50) / 0.095, (vFace - 0.708) / 0.045);
          const browDist = Math.min(
            Math.hypot((uFace - 0.365) / 0.085, (vFace - 0.375) / 0.025),
            Math.hypot((uFace - 0.635) / 0.085, (vFace - 0.375) / 0.025)
          );
          if (Math.min(eyeDistL, eyeDistR) < 0.85) rVal = 46;
          else if (lipDist < 0.92) rVal = 92;
          else if (browDist < 0.88) rVal = 204;
          const mixR = Math.round(rVal * alpha + 154 * (1 - alpha));
          rd[p] = mixR; rd[p + 1] = mixR; rd[p + 2] = mixR;
        }
      }
      nctx.putImageData(normImg, 0, 0);
      rctx.putImageData(roughImg, 0, 0);
      if (previewCanvas) drawOverlay(previewCanvas);

      // 3. Apply 3D Anatomical Morph + Live 3D Expression + Photo Micro-Sculpt Detail + Lithophane!
      const ovalRatio = (oval.rx / (oval.ry || 0.36)) / 0.78;
      const effectiveMorph = {
        ...currentMorph,
        userNoseScale: noseScale,
        expression,
        artStyle,
        faceWidth: landmarks ? (currentMorph.faceWidth * 0.65 + Math.max(0.85, Math.min(1.18, ovalRatio)) * 0.35) : Math.max(0.85, Math.min(1.18, ovalRatio))
      };

      const geo = headBundle.headMesh.geometry;
      const pos = geo.attributes.position;
      const morphStrength = Math.max(0.2, Math.min(1.6, reliefDepth));
      const isLitho = artStyle === 'lithophane';
      for (let i = 0; i < pos.count; i++) {
        const bnx = baseUnitDirs[i * 3], bny = baseUnitDirs[i * 3 + 1], bnz = baseUnitDirs[i * 3 + 2];
        let [x, y, z] = evalAnatomicalHead(bnx, bny, bnz, effectiveMorph, morphStrength);
        if (bnz > 0.08) {
          const uFace = 0.5 + (bnx * 0.135) / 0.240;
          const vFace = 0.5 - (bny * 0.172 + 0.006) / 0.305;
          if (uFace > 0.03 && uFace < 0.97 && vFace > 0.03 && vFace < 0.97) {
            const sx = Math.max(0, Math.min(WORK_SIZE - 1, Math.round(uFace * (WORK_SIZE - 1))));
            const sy = Math.max(0, Math.min(WORK_SIZE - 1, Math.round(vFace * (WORK_SIZE - 1))));
            const fade = smoothstep(0.08, 0.36, bnz) * (1.0 - smoothstep(0.75, 1.0, Math.hypot((uFace - 0.5) / 0.45, (vFace - 0.5) / 0.46)));
            if (isLitho) {
              // True Photo-Luminance 3D Lithophane Relief (darker photo zones = thicker wall -> glows photo-real when backlit!)
              const luma = rawLuma512[sy * WORK_SIZE + sx];
              z += ((1.0 - luma) * 0.026 - 0.005) * morphStrength * fade;
            } else if (detailStrength > 0.01) {
              // Real Photo High-Pass Facial Crease Sculpting (smooth organic definition!)
              const hiPass = rawLuma512[sy * WORK_SIZE + sx] - blurLuma512[sy * WORK_SIZE + sx];
              z += Math.max(-0.0024, Math.min(0.0024, -hiPass * 0.014)) * detailStrength * morphStrength * fade;
            }
          }
        }
        pos.setXYZ(i, x, y, z);
      }
      // Snapshot clean algorithmic base BEFORE applying any interactive Phase-4 Sculpt brush strokes!
      if (!geo.userData._baseHeadPos || geo.userData._baseHeadPos.length !== pos.array.length) {
        geo.userData._baseHeadPos = new Float32Array(pos.array);
      } else {
        geo.userData._baseHeadPos.set(pos.array);
      }
      if (geo.userData._sculptDelta && geo.userData._sculptDelta.length === pos.array.length) {
        const dArr = geo.userData._sculptDelta;
        for (let i = 0; i < pos.array.length; i++) pos.array[i] += dArr[i];
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();

      headBundle.headMesh.userData.faceMorph = effectiveMorph;
      headBundle.headMesh.userData.morphStrength = morphStrength;
      headBundle.headMesh.userData.faceColors = { ...extractedColors };

      // Keep dedicated 3D Face-Only Shell synced with exact morph, expression & AMS facial colors!
      lastEffectiveMorph = effectiveMorph;
      lastMorphStrength = morphStrength;
      if (headBundle.facePatchMesh) {
        updateFacePatchGeometry(headBundle, typeof options.faceCurvature === 'number' ? options.faceCurvature : lastFaceCurvature);
        headBundle.facePatchMesh.userData.faceMorph = effectiveMorph;
        headBundle.facePatchMesh.userData.morphStrength = morphStrength;
        headBundle.facePatchMesh.userData.faceColors = { ...extractedColors };
      }

      // 4. Also bake crisp 5-color Bambu AMS Filament Preview Texture (512x256) synced 1:1 with .3MF export!
      const amsCanvas = document.createElement('canvas');
      const AW = 512, AH = 256;
      amsCanvas.width = AW; amsCanvas.height = AH;
      const actx = amsCanvas.getContext('2d');
      const amsImg = actx.createImageData(AW, AH);
      const amsd = amsImg.data;
      const zCols = {
        skin: [skinR, skinG, skinB],
        eye_white: [248, 250, 252],
        eye_pupil: hexToRgb(extractedColors.eye),
        eyebrow: hexToRgb(extractedColors.eyebrow),
        lip: hexToRgb(extractedColors.lip)
      };
      for (let ty = 0; ty < AH; ty++) {
        const theta = ((ty + 0.5) / AH) * Math.PI;
        const sinT = Math.sin(theta), ly = Math.cos(theta) * 0.172;
        for (let tx = 0; tx < AW; tx++) {
          const phi = ((tx + 0.5) / AW) * Math.PI * 2;
          const lz = Math.sin(phi) * sinT * 0.152;
          const lx = -Math.cos(phi) * sinT * 0.135;
          const zone = lz > 0.06 ? classifyHeadTriangleAMS(lx, ly, lz, effectiveMorph, morphStrength) : 'skin';
          const c = zCols[zone] || zCols.skin;
          const p = (ty * AW + tx) * 4;
          amsd[p] = c[0]; amsd[p + 1] = c[1]; amsd[p + 2] = c[2]; amsd[p + 3] = 255;
        }
      }
      actx.putImageData(amsImg, 0, 0);

      const tex = new THREE.CanvasTexture(texCanvas);
      tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4; tex.needsUpdate = true;
      const normTex = new THREE.CanvasTexture(normCanvas);
      normTex.anisotropy = 4; normTex.needsUpdate = true;
      const roughTex = new THREE.CanvasTexture(roughCanvas);
      roughTex.anisotropy = 4; roughTex.needsUpdate = true;
      const amsTex = new THREE.CanvasTexture(amsCanvas);
      amsTex.encoding = THREE.sRGBEncoding; amsTex.anisotropy = 4; amsTex.needsUpdate = true;

      if (headBundle.faceTexture) headBundle.faceTexture.dispose();
      if (headBundle.faceNormalTexture) headBundle.faceNormalTexture.dispose();
      if (headBundle.faceRoughTexture) headBundle.faceRoughTexture.dispose();
      if (headBundle.amsTexture) headBundle.amsTexture.dispose();
      headBundle.faceTexture = tex;
      headBundle.faceNormalTexture = normTex;
      headBundle.faceRoughTexture = roughTex;
      headBundle.amsTexture = amsTex;
      headBundle.headMat.map = tex;
      headBundle.headMat.normalMap = normTex;
      headBundle.headMat.roughnessMap = roughTex;
      headBundle.headMat.color.set('#ffffff');
      headBundle.headMat.needsUpdate = true;
      headBundle.earMat.color.set(extractedColors.skin).convertSRGBToLinear();

      return { detected: !!landmarks, landmarksCount: landmarks ? landmarks.length : 0, colors: { ...extractedColors }, oval: { ...oval } };
    }

    function exportPhotoState() {
      if (!sourceImage) return null;
      const c = document.createElement('canvas');
      const maxDim = 512;
      const sw = sourceImage.naturalWidth || sourceImage.width || 512;
      const sh = sourceImage.naturalHeight || sourceImage.height || 512;
      const sc = Math.min(1, maxDim / Math.max(sw, sh));
      c.width = Math.max(64, Math.round(sw * sc));
      c.height = Math.max(64, Math.round(sh * sc));
      c.getContext('2d').drawImage(sourceImage, 0, 0, c.width, c.height);
      return { dataUrl: c.toDataURL('image/jpeg', 0.88), oval: { ...oval } };
    }

    function setOvalDirect(savedOval) {
      if (!savedOval) return;
      if (typeof savedOval.cx === 'number') oval.cx = savedOval.cx;
      if (typeof savedOval.cy === 'number') oval.cy = savedOval.cy;
      if (typeof savedOval.rx === 'number') oval.rx = savedOval.rx;
      if (typeof savedOval.ry === 'number') oval.ry = savedOval.ry;
      if (typeof savedOval.rot === 'number') oval.rot = savedOval.rot;
    }

    return {
      createHeadGroup, processPhoto, applySculptAndTexture, drawOverlay, getHandles,
      updateFacePatchGeometry,
      autoFitOval: (previewCanvas, headBundle, opts) => { autoFitOval(); return applySculptAndTexture(headBundle, { ...opts, previewCanvas }); },
      setOvalRotation: (rad, previewCanvas, headBundle, opts) => { oval.rot = rad; return applySculptAndTexture(headBundle, { ...opts, previewCanvas }); },
      exportPhotoState,
      setOvalDirect,
      getOval: () => oval,
      getExtractedColors: () => ({ ...extractedColors }),
      getStyleSuggestion: () => ({ ...lastStyleSuggestion }),
      getAlignedFaceDataUrl: () => lastAlignedFaceDataUrl,
      hasPhoto: () => !!sourceImage
    };
  }

  function attachInteractiveOvalController(previewCanvas, getActiveSession, onOvalChanged) {
    let activeDrag = null, dragStart = null;
    previewCanvas.style.touchAction = 'none';
    const getXY = (e) => {
      const r = previewCanvas.getBoundingClientRect();
      const src = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
      return {
        x: ((src.clientX - r.left) / Math.max(1, r.width)) * previewCanvas.width,
        y: ((src.clientY - r.top) / Math.max(1, r.height)) * previewCanvas.height
      };
    };

    const onStart = (e, isTouch = false) => {
      const sess = getActiveSession();
      if (!sess || !sess.hasPhoto()) return;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      const pt = getXY(e), oval = sess.getOval();
      const handles = sess.getHandles(previewCanvas.width, previewCanvas.height);
      const hitRad = isTouch ? 24 : 14;
      activeDrag = 'move';
      for (const [k, h] of Object.entries(handles)) {
        if (Math.hypot(pt.x - h.x, pt.y - h.y) <= hitRad) activeDrag = k;
      }
      dragStart = { x: pt.x, y: pt.y, cx: oval.cx, cy: oval.cy, rx: oval.rx, ry: oval.ry, rot: oval.rot };
    };

    const onMove = (e) => {
      const sess = getActiveSession();
      if (!sess || !sess.hasPhoto()) return;
      const pt = getXY(e), oval = sess.getOval(), cw = previewCanvas.width, ch = previewCanvas.height;
      if (!activeDrag) {
        if (!e.touches) {
          const handles = sess.getHandles(cw, ch);
          let hit = 'move';
          for (const [k, h] of Object.entries(handles)) if (Math.hypot(pt.x - h.x, pt.y - h.y) <= 14) hit = k;
          previewCanvas.style.cursor = (hit === 'left' || hit === 'right') ? 'ew-resize'
            : (hit === 'top' || hit === 'bottom') ? 'ns-resize' : hit === 'rotate' ? 'grab' : 'move';
        }
        return;
      }
      if (e.cancelable) e.preventDefault();
      if (activeDrag === 'move') {
        oval.cx = Math.max(0.08, Math.min(0.92, dragStart.cx + (pt.x - dragStart.x) / cw));
        oval.cy = Math.max(0.08, Math.min(0.92, dragStart.cy + (pt.y - dragStart.y) / ch));
      } else if (activeDrag === 'rotate') {
        oval.rot = Math.max(-0.6, Math.min(0.6, Math.atan2(pt.y - oval.cy * ch, pt.x - oval.cx * cw) + Math.PI / 2));
      } else {
        const vx = (pt.x - oval.cx * cw) / cw, vy = (pt.y - oval.cy * ch) / ch;
        const c = Math.cos(-oval.rot), s = Math.sin(-oval.rot);
        if (activeDrag === 'left' || activeDrag === 'right') oval.rx = Math.max(0.07, Math.min(0.49, Math.abs(vx * c - vy * s)));
        else oval.ry = Math.max(0.09, Math.min(0.49, Math.abs(vx * s + vy * c)));
      }
      sess.drawOverlay(previewCanvas);
      if (onOvalChanged) onOvalChanged({ ...oval });
    };

    const onEnd = () => { activeDrag = null; };

    previewCanvas.addEventListener('mousedown', (e) => onStart(e, false));
    previewCanvas.addEventListener('touchstart', (e) => onStart(e, true), { passive: false });
    window.addEventListener('mousemove', onMove);
    window.addEventListener('touchmove', (e) => { if (activeDrag) onMove(e); }, { passive: false });
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    previewCanvas.addEventListener('wheel', (e) => {
      const sess = getActiveSession();
      if (!sess || !sess.hasPhoto()) return;
      e.preventDefault();
      const oval = sess.getOval(), f = e.deltaY > 0 ? 1.05 : 0.95;
      oval.rx = Math.max(0.07, Math.min(0.49, oval.rx * f));
      oval.ry = Math.max(0.09, Math.min(0.49, oval.ry * f));
      sess.drawOverlay(previewCanvas);
      if (onOvalChanged) onOvalChanged({ ...oval });
    }, { passive: false });
  }

  return {
    EXPRESSIONS, ART_STYLES, createSession, generateDemoPortrait, classifyHeadTriangleAMS,
    attachInteractiveOvalController, getMediaPipeLandmarker: tryLoadMediaPipe
  };
})();
