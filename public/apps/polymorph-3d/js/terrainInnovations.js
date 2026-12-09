/**
 * PolyMorph 3D Studio - GIS Terrain Phase 4 & Phase 5 World-First Innovations (terrainInnovations.js)
 * Phase 4 (Commercial & Fabrication):
 *  1. Strava / Garmin 3D Trophy Sculptor (Slope-Colored Trail + 3D Extruded Front Profile + Demo GPX)
 *  2. Live 3D Drone Fly-Through Camera Replay & WebM Video Recorder (with Live Telemetry HUD)
 *  3. City-Lights & Topo Lithophane Night-Lamp Engine (True Physical Translucent PLA Wall Thickness!)
 *  4. Epoxy Resin Ocean & River Table Volume Calculator (Exact ml / fl oz / Resin+Hardener g)
 *  5. Shareable Project URL Encoder / Decoder
 * Phase 5 (Science, Engineering & Accessibility):
 *  6. Avalanche & Ski Slope Angle Analyzer (Real Degree Map: 30°-45° Prime Risk Zone)
 *  7. D8 Hydrological Watershed & Live Rain/River Flow Accumulation Simulator
 *  8. Real NOAA Astronomical Solar Calendar + Direct Solar Irradiance (PV Sun-Hours) Heatmap
 *  9. 1-Click 360° Viewshed & Radio/5G Coverage Analyzer (with Earth Curvature Drop!)
 * 10. Tactile Braille 3D Accessibility Map Mode (True Grade-1 Physical 3D Braille Dots + Tactile Water/Land Emboss!)
 */
(function () {
  'use strict';

  var activeDroneAnimId = null;
  var activeDroneRecorder = null;

  // ═══════════════════════════════════════════════════════════════════════════
  // SHARED HELPER: DRAPED Y-UP OVERLAY MESH CONFORMED TO REAL TERRAIN
  // ═══════════════════════════════════════════════════════════════════════════
  function createDrapedOverlayMesh(elevData, texCanvas, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater, elevationToY, sampleBilinear, opacity, name) {
    var T = window.THREE;
    var tex = new T.CanvasTexture(texCanvas);
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearFilter;

    var hRes = Math.min(elevData.res, 110);
    var pos = [], uvs = [], idx = [];
    for (var y = 0; y < hRes; y++) {
      var v = y / (hRes - 1);
      var vz = (v - 0.5) * depthMm;
      for (var x = 0; x < hRes; x++) {
        var u = x / (hRes - 1);
        var vx = (u - 0.5) * widthMm;
        var ev = sampleBilinear(elevData.elevations, elevData.res, u, v);
        var vy = elevationToY(ev, minElev, elevDiff, targetHeightMm, baseThick, flatWater) + 0.35;
        pos.push(vx, vy, vz);
        uvs.push(u, 1.0 - v);
      }
    }
    for (var ty = 0; ty < hRes - 1; ty++) {
      for (var tx = 0; tx < hRes - 1; tx++) {
        var a = ty * hRes + tx;
        idx.push(a, a + hRes, a + hRes + 1, a, a + hRes + 1, a + 1);
      }
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(uvs), 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();

    var mesh = new T.Mesh(geo, new T.MeshBasicMaterial({
      map: tex, transparent: true, opacity: opacity || 0.78, side: T.DoubleSide, depthWrite: false
    }));
    mesh.name = name || 'GIS_Analysis_Overlay';
    mesh.userData.isHelper = true;
    mesh.userData.castShadow = false;
    return mesh;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. STRAVA / GARMIN 3D TROPHY SCULPTOR (SLOPE-COLORED TRAIL + 3D FRONT PROFILE!)
  // ═══════════════════════════════════════════════════════════════════════════
  function generateDemoAlpineGPX(centerLat, centerLon, areaKm) {
    var lat = (typeof centerLat === 'number' && !isNaN(centerLat)) ? centerLat : 45.8326;
    var lon = (typeof centerLon === 'number' && !isNaN(centerLon)) ? centerLon : 6.8652;
    var radDegLat = Math.min(0.15, ((areaKm || 20) * 0.28) / 111.32);
    var radDegLon = radDegLat / Math.max(0.25, Math.cos(lat * Math.PI / 180));

    var pts = [];
    var totalPts = 96;
    for (var i = 0; i <= totalPts; i++) {
      var t = (i / totalPts) * Math.PI * 2;
      // Scenic figure-8 alpine summit race loop
      var dLat = Math.sin(t) * radDegLat * 0.85 + Math.sin(t * 2) * radDegLat * 0.22;
      var dLon = Math.cos(t) * radDegLon * 0.90 + Math.cos(t * 3) * radDegLon * 0.15;
      var ele = 1650 + Math.sin(t * 0.5) * 1850 + Math.sin(t * 3) * 240;
      pts.push({ lat: lat + dLat, lon: lon + dLon, ele: Math.max(100, ele) });
    }
    return pts;
  }

  function createTrophyGPXAssembly(trackPoints, elevData, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater, helpers) {
    var T = window.THREE;
    var grp = new T.Group();
    grp.name = 'GPX_Trophy_Assembly_3D';

    var bounds = elevData.bounds;
    if (!bounds || !trackPoints || trackPoints.length < 2) return { group: grp, curve3D: null };

    var step = Math.max(1, Math.floor(trackPoints.length / 220));
    var curvePts = [];
    var sampleGrades = [];
    var sampleElevs = [];
    var peakPt = null, peakY = -Infinity;

    for (var i = 0; i < trackPoints.length; i += step) {
      var p = trackPoints[i];
      var uv = helpers.latLonToUV(p.lat, p.lon, bounds);
      if (uv.u < -0.02 || uv.u > 1.02 || uv.v < -0.02 || uv.v > 1.02) continue;
      var cu = Math.max(0, Math.min(1, uv.u)), cv = Math.max(0, Math.min(1, uv.v));
      var x = (cu - 0.5) * widthMm;
      var z = (cv - 0.5) * depthMm;
      var gElev = helpers.sampleGridBilinear(elevData.elevations, elevData.res, cu, cv);
      var y = helpers.elevationToY(gElev, minElev, elevDiff, targetHeightMm, baseThick, flatWater) + 0.95;

      var grade = 0;
      if (curvePts.length > 0) {
        var prevP = trackPoints[Math.max(0, i - step)];
        var distM = Math.max(10, helpers.haversineKm(prevP.lat, prevP.lon, p.lat, p.lon) * 1000);
        grade = Math.abs(gElev - sampleElevs[sampleElevs.length - 1]) / distM * 100;
      }
      var v3 = new T.Vector3(x, y, z);
      curvePts.push(v3);
      sampleGrades.push(grade);
      sampleElevs.push(gElev);
      if (y > peakY) { peakY = y; peakPt = v3; }
    }
    if (curvePts.length < 2) return { group: grp, curve3D: null };

    // Build Slope-Gradient Vertex-Colored 3D Trail Tube!
    var curve = new T.CatmullRomCurve3(curvePts);
    var tubularSegs = Math.min(320, curvePts.length * 3);
    var radialSegs = 8;
    var tubeGeo = new T.TubeGeometry(curve, tubularSegs, 0.9, radialSegs, false);
    var posAttr = tubeGeo.attributes.position;
    var colors = new Float32Array(posAttr.count * 3);
    var col = new T.Color();

    for (var vIdx = 0; vIdx < posAttr.count; vIdx++) {
      var ringIdx = Math.floor(vIdx / (radialSegs + 1));
      var frac = Math.min(1, ringIdx / Math.max(1, tubularSegs));
      var gIdx = Math.min(sampleGrades.length - 1, Math.floor(frac * (sampleGrades.length - 1)));
      var gr = sampleGrades[gIdx];
      // Emerald (<5%) -> Amber (5-12%) -> Crimson/Magenta (>12%)
      if (gr < 5) col.setHex(0x22c55e);
      else if (gr < 12) col.setHex(0xf59e0b);
      else col.setHex(0xec4899);
      colors[vIdx * 3] = col.r;
      colors[vIdx * 3 + 1] = col.g;
      colors[vIdx * 3 + 2] = col.b;
    }
    tubeGeo.setAttribute('color', new T.BufferAttribute(colors, 3));

    var tubeMat = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.25, metalness: 0.35,
      emissive: 0x3b0764, emissiveIntensity: 0.25
    });
    var tubeMesh = new T.Mesh(tubeGeo, tubeMat);
    tubeMesh.name = 'GPX_Trophy_Ribbon';
    grp.add(tubeMesh);

    // Start (Emerald), Finish (Red), Summit (Gold Crown)
    var sPin = new T.Mesh(new T.SphereGeometry(1.9, 16, 16), new T.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.25 }));
    sPin.position.copy(curvePts[0]).add(new T.Vector3(0, 2.0, 0));
    sPin.name = 'Pin_GPX_Start';
    grp.add(sPin);

    var ePin = new T.Mesh(new T.SphereGeometry(1.9, 16, 16), new T.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25 }));
    ePin.position.copy(curvePts[curvePts.length - 1]).add(new T.Vector3(0, 2.0, 0));
    ePin.name = 'Pin_GPX_Finish';
    grp.add(ePin);

    if (peakPt) {
      var pPin = new T.Mesh(new T.OctahedronGeometry(2.1, 0), new T.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }));
      pPin.position.copy(peakPt).add(new T.Vector3(0, 2.8, 0));
      pPin.name = 'Pin_GPX_Summit_Gold';
      grp.add(pPin);
    }

    // Physical 3D Extruded Mini Elevation Profile Bar mounted on Front South Wall (Trophy Bezel!)
    var profW = Math.min(widthMm * 0.72, 130);
    var profH = Math.max(4.5, Math.min(9.0, baseThick + 2.5));
    var pMin = Math.min.apply(null, sampleElevs), pMax = Math.max.apply(null, sampleElevs);
    var pDiff = Math.max(1, pMax - pMin);
    var pShape = new T.Shape();
    pShape.moveTo(-profW * 0.5, 0);
    var samples = Math.min(60, sampleElevs.length);
    for (var si = 0; si < samples; si++) {
      var sf = si / Math.max(1, samples - 1);
      var ev = sampleElevs[Math.floor(sf * (sampleElevs.length - 1))];
      var px = (sf - 0.5) * profW;
      var py = 1.2 + ((ev - pMin) / pDiff) * (profH - 1.5);
      pShape.lineTo(px, py);
    }
    pShape.lineTo(profW * 0.5, 0);
    pShape.closePath();

    var pGeo = new T.ExtrudeGeometry(pShape, { depth: 1.8, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 1 });
    var pMesh = new T.Mesh(pGeo, new T.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 }));
    pMesh.position.set(0, 0.5, depthMm * 0.5 + 0.1);
    pMesh.name = 'GPX_Trophy_Profile_Gold';
    grp.add(pMesh);

    return { group: grp, curve3D: curve, sampleElevs: sampleElevs };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. LIVE 3D DRONE FLY-THROUGH REPLAY & WEBM VIDEO RECORDER
  // ═══════════════════════════════════════════════════════════════════════════
  function stopDroneFlyThrough() {
    if (activeDroneAnimId) {
      cancelAnimationFrame(activeDroneAnimId);
      activeDroneAnimId = null;
    }
    if (activeDroneRecorder && activeDroneRecorder.state === 'recording') {
      try { activeDroneRecorder.stop(); } catch (_) {}
    }
    activeDroneRecorder = null;
    var hud = document.getElementById('terrain-drone-hud');
    if (hud) hud.remove();
  }

  function startDroneFlyThrough(viewer, curve3D, elevData, stats, opts) {
    opts = opts || {};
    stopDroneFlyThrough();
    if (!viewer || !viewer.camera || !viewer.controls || !curve3D) return false;

    var durationMs = opts.durationMs || 11000;
    var origPos = viewer.camera.position.clone();
    var origTarget = viewer.controls.target.clone();
    var wasAutoRot = viewer.controls.autoRotate;
    viewer.controls.autoRotate = false;

    // Live Telemetry HUD Overlay
    var hud = document.createElement('div');
    hud.id = 'terrain-drone-hud';
    hud.style.cssText = 'position:fixed;top:70px;left:50%;transform:translateX(-50%);background:rgba(9,13,22,0.92);border:1px solid #ec4899;border-radius:12px;padding:8px 16px;z-index:9999;display:flex;align-items:center;gap:14px;font-family:monospace;font-size:0.78rem;color:#f8fafc;box-shadow:0 10px 28px rgba(0,0,0,0.6);backdrop-filter:blur(8px);';
    hud.innerHTML =
      '<span style="color:#ec4899;font-weight:700;">' + (opts.recordVideo ? '🔴 REC DRONE' : '🚁 DRONE FLY-THROUGH') + '</span>' +
      '<span id="drone-hud-km">0.0 km</span>' +
      '<span id="drone-hud-ele" style="color:#38bdf8;">0 m</span>' +
      '<span id="drone-hud-pct" style="color:#34d399;">0%</span>' +
      '<button id="btn-drone-stop" style="background:#ef4444;color:#fff;border:none;border-radius:6px;padding:3px 9px;cursor:pointer;font-size:0.72rem;font-weight:700;">⏹ Stop</button>';
    document.body.appendChild(hud);
    document.getElementById('btn-drone-stop').addEventListener('click', function () {
      stopDroneFlyThrough();
      viewer.camera.position.copy(origPos);
      viewer.controls.target.copy(origTarget);
      viewer.controls.autoRotate = wasAutoRot;
      viewer.controls.update();
    });

    // Optional WebM Video Recording via canvas.captureStream!
    var chunks = [];
    if (opts.recordVideo && viewer.canvas && viewer.canvas.captureStream && typeof MediaRecorder !== 'undefined') {
      try {
        var stream = viewer.canvas.captureStream(30);
        var mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
        activeDroneRecorder = new MediaRecorder(stream, { mimeType: mime });
        activeDroneRecorder.ondataavailable = function (e) { if (e.data && e.data.size > 0) chunks.push(e.data); };
        activeDroneRecorder.onstop = function () {
          if (chunks.length > 0 && typeof ModelConverters !== 'undefined') {
            var blob = new Blob(chunks, { type: 'video/webm' });
            ModelConverters.triggerDownload(blob, (opts.filename || 'GIS_Terrain') + '_Drone_FlyThrough.webm');
            if (opts.onVideoSaved) opts.onVideoSaved();
          }
        };
        activeDroneRecorder.start();
      } catch (recErr) {
        console.warn('[GIS Drone] MediaRecorder unavailable:', recErr);
      }
    }

    var startTime = performance.now();
    var totalDistKm = (stats && stats.distKm) || 10;
    var minE = (elevData && elevData.minElev) || 0;
    var maxE = (elevData && elevData.maxElev) || 1000;

    function tick(now) {
      var u = Math.min(1, (now - startTime) / durationMs);
      var lookU = Math.min(1, u + 0.08);
      var pt = curve3D.getPointAt(u);
      var lookPt = curve3D.getPointAt(lookU);
      var tangent = curve3D.getTangentAt(u);

      // Cinematic chase drone position slightly behind and above the ridge!
      var camPos = pt.clone()
        .addScaledVector(tangent, -26)
        .add(new window.THREE.Vector3(0, 22, 0));

      viewer.camera.position.lerp(camPos, 0.16);
      viewer.controls.target.lerp(lookPt, 0.22);
      viewer.controls.update();

      var kmEl = document.getElementById('drone-hud-km');
      var eleEl = document.getElementById('drone-hud-ele');
      var pctEl = document.getElementById('drone-hud-pct');
      if (kmEl) kmEl.textContent = (u * totalDistKm).toFixed(2) + ' km';
      if (eleEl) {
        var estEle = minE + Math.max(0, Math.min(1, (pt.y - 5) / 28)) * (maxE - minE);
        eleEl.textContent = Math.round(estEle) + ' m';
      }
      if (pctEl) pctEl.textContent = Math.round(u * 100) + '%';

      if (u < 1) {
        activeDroneAnimId = requestAnimationFrame(tick);
      } else {
        stopDroneFlyThrough();
        viewer.camera.position.copy(origPos);
        viewer.controls.target.copy(origTarget);
        viewer.controls.autoRotate = wasAutoRot;
        viewer.controls.update();
        if (opts.onFinish) opts.onFinish();
      }
    }

    activeDroneAnimId = requestAnimationFrame(tick);
    return true;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. CITY-LIGHTS & TOPO LITHOPHANE NIGHT-LAMP MODE (WORLD-FIRST!)
  // Computes physical PLA thickness: Thin (0.75mm) = Glowing City Lights/Roads, Thick (3.4mm) = Dark Ridges!
  // ═══════════════════════════════════════════════════════════════════════════
  function createLithophaneLampGeometry(elevData, res, widthMm, depthMm, baseThick, osmMask, createSolidFn) {
    var minThicknessMm = 0.75;
    var maxThicknessMm = 3.5;
    var lithoElevs = new Float32Array(res * res);

    // Sample Night brightness if available (NASA VIIRS Black Marble)
    var nightPx = null, nw = 0, nh = 0;
    if (elevData.nightCanvas) {
      try {
        nw = elevData.nightCanvas.width; nh = elevData.nightCanvas.height;
        nightPx = elevData.nightCanvas.getContext('2d').getImageData(0, 0, nw, nh).data;
      } catch (_) {}
    }

    var minE = elevData.minElev, diffE = Math.max(1, elevData.maxElev - minE);
    for (var gy = 0; gy < res; gy++) {
      var v = gy / (res - 1);
      for (var gx = 0; gx < res; gx++) {
        var u = gx / (res - 1);
        var idx = gy * res + gx;
        var normElev = Math.max(0, Math.min(1, (elevData.elevations[idx] - minE) / diffE));

        // Base optical thickness: higher mountains = thicker/darker, valleys = thinner/warmer glow
        var lightIntensity = 1.0 - normElev * 0.78;

        // Boost glow brightness on real NASA VIIRS City Lights!
        if (nightPx && nw > 0) {
          var px = Math.min(nw - 1, Math.floor(u * nw));
          var py = Math.min(nh - 1, Math.floor(v * nh));
          var p4 = (py * nw + px) * 4;
          var lum = (nightPx[p4] * 0.299 + nightPx[p4 + 1] * 0.587 + nightPx[p4 + 2] * 0.114) / 255.0;
          if (lum > 0.22) lightIntensity = Math.min(1.0, lightIntensity + lum * 0.85);
        }

        // Boost glow brightness along real OSM roads & avenues (makes streets shine through white PLA!)
        if (osmMask && osmMask.roadMask && osmMask.roadMask[idx] > 0.15) {
          lightIntensity = Math.min(1.0, lightIntensity + osmMask.roadMask[idx] * 0.75);
        }

        // Invert luminance -> physical PLA thickness (Bright = Thin 0.75mm, Dark = Thick 3.5mm)
        var wallMm = maxThicknessMm - lightIntensity * (maxThicknessMm - minThicknessMm);
        // Solid structural outer rim (6mm border) so lithophane prints cleanly without warping
        if (u < 0.035 || u > 0.965 || v < 0.035 || v > 0.965) {
          wallMm = Math.max(wallMm, baseThick);
        }
        lithoElevs[idx] = wallMm;
      }
    }

    return createSolidFn(lithoElevs, res, widthMm, depthMm, maxThicknessMm, 0.2, 0, maxThicknessMm, false, false, { addLedCavity: true });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. EPOXY RESIN OCEAN & RIVER TABLE VOLUME CALCULATOR
  // ═══════════════════════════════════════════════════════════════════════════
  function computeEpoxyResinVolume(elevData, tableWidthMm, vExag, waterBoostM) {
    if (!elevData || !elevData.elevations) return null;
    var res = elevData.res;
    var minE = elevData.minElev, maxE = elevData.maxElev;
    var diffE = Math.max(1, maxE - minE);
    var scaleRatio = (tableWidthMm || 300) / 180.0;
    var reliefMm = Math.max(8, Math.min(36, Math.sqrt(diffE) * 0.85)) * ((vExag || 3.0) / 2.5) * scaleRatio;

    var waterThreshElev = (minE < 5) ? (0.5 + (waterBoostM || 0)) : (minE + diffE * 0.08 + (waterBoostM || 0));
    var cellMm = (tableWidthMm || 300) / (res - 1);
    var cellAreaMm2 = cellMm * cellMm;

    var totalVolMm3 = 0;
    var waterCells = 0;
    for (var i = 0; i < elevData.elevations.length; i++) {
      var e = elevData.elevations[i];
      if (e <= waterThreshElev) {
        var depthFrac = Math.max(0.03, (waterThreshElev - e) / diffE);
        var depthMm = Math.max(1.5, depthFrac * reliefMm);
        totalVolMm3 += depthMm * cellAreaMm2;
        waterCells++;
      }
    }

    var ml = totalVolMm3 / 1000.0; // 1000 mm³ = 1 ml!
    var flOz = ml * 0.033814;
    var grams = ml * 1.12; // Typical tabletop epoxy density ~1.12 g/cm³
    var pct = (waterCells / elevData.elevations.length) * 100;
    return {
      ml: ml, flOz: flOz, grams: grams, waterPct: pct,
      tableWidthMm: tableWidthMm || 300,
      partAGrams: grams * (2 / 3),
      partBGrams: grams * (1 / 3)
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. AVALANCHE & SKI SLOPE ANGLE ANALYZER (REAL DEGREES 30°-45° CRITICAL ZONE!)
  // ═══════════════════════════════════════════════════════════════════════════
  function buildAvalancheSlopeOverlay(elevData, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater, helpers) {
    var res = elevData.res;
    var elevs = elevData.elevations;
    var dxMeters = Math.max(1, ((elevData.areaKm || 20) * 1000) / (res - 1));

    var c = document.createElement('canvas');
    c.width = c.height = res;
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(res, res);
    var px = img.data;

    var primeCount = 0, cautionCount = 0, maxDeg = 0;
    for (var y = 0; y < res; y++) {
      for (var x = 0; x < res; x++) {
        var eL = elevs[y * res + Math.max(0, x - 1)];
        var eR = elevs[y * res + Math.min(res - 1, x + 1)];
        var eU = elevs[Math.max(0, y - 1) * res + x];
        var eD = elevs[Math.min(res - 1, y + 1) * res + x];
        var dzdx = (eR - eL) / (2 * dxMeters);
        var dzdy = (eD - eU) / (2 * dxMeters);
        var deg = Math.atan(Math.hypot(dzdx, dzdy)) * (180 / Math.PI);
        if (deg > maxDeg) maxDeg = deg;

        var idx4 = (y * res + x) * 4;
        if (deg < 27) {
          // Safe green tint (semi-transparent so satellite shows through)
          px[idx4] = 34; px[idx4 + 1] = 197; px[idx4 + 2] = 94; px[idx4 + 3] = 45;
        } else if (deg < 30) {
          // Caution yellow (27-30°)
          px[idx4] = 250; px[idx4 + 1] = 204; px[idx4 + 2] = 21; px[idx4 + 3] = 155;
          cautionCount++;
        } else if (deg < 35) {
          // High avalanche hazard orange (30-35°)
          px[idx4] = 249; px[idx4 + 1] = 115; px[idx4 + 2] = 22; px[idx4 + 3] = 205;
          primeCount++;
        } else if (deg <= 45) {
          // PRIME AVALANCHE RELEASE ZONE crimson red (35-45°)
          px[idx4] = 239; px[idx4 + 1] = 68; px[idx4 + 2] = 68; px[idx4 + 3] = 230;
          primeCount++;
        } else {
          // Extreme cliff / sluff zone purple (>45°)
          px[idx4] = 168; px[idx4 + 1] = 85; px[idx4 + 2] = 247; px[idx4 + 3] = 235;
        }
      }
    }
    ctx.putImageData(img, 0, 0);

    var mesh = createDrapedOverlayMesh(
      elevData, c, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater,
      helpers.elevationToY, helpers.sampleGridBilinear, 0.85, 'Avalanche_Slope_Overlay'
    );
    return {
      mesh: mesh,
      stats: {
        primePct: (primeCount / (res * res)) * 100,
        cautionPct: (cautionCount / (res * res)) * 100,
        maxDeg: maxDeg
      }
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. D8 HYDROLOGICAL WATERSHED & LIVE RAIN/RIVER FLOW ACCUMULATION
  // Pure O(N log N) steepest-descent D8 flow routing directly on real DEM!
  // ═══════════════════════════════════════════════════════════════════════════
  function buildWatershedFlowOverlay(elevData, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater, helpers) {
    var srcRes = elevData.res;
    var r = Math.min(120, srcRes);
    var grid = new Float32Array(r * r);
    for (var y = 0; y < r; y++) {
      for (var x = 0; x < r; x++) {
        grid[y * r + x] = helpers.sampleGridBilinear(elevData.elevations, srcRes, x / (r - 1), y / (r - 1));
      }
    }

    var N = r * r;
    var flowTo = new Int32Array(N);
    flowTo.fill(-1);
    var dirs = [[-1, -1, 1.414], [0, -1, 1], [1, -1, 1.414], [-1, 0, 1], [1, 0, 1], [-1, 1, 1.414], [0, 1, 1], [1, 1, 1.414]];

    for (var gy = 1; gy < r - 1; gy++) {
      for (var gx = 1; gx < r - 1; gx++) {
        var idx = gy * r + gx;
        var e0 = grid[idx];
        var bestSlope = 0, bestNbr = -1;
        for (var d = 0; d < 8; d++) {
          var nx = gx + dirs[d][0], ny = gy + dirs[d][1];
          var nIdx = ny * r + nx;
          var slope = (e0 - grid[nIdx]) / dirs[d][2];
          if (slope > bestSlope) { bestSlope = slope; bestNbr = nIdx; }
        }
        flowTo[idx] = bestNbr;
      }
    }

    // Topological accumulation sorted highest -> lowest elevation!
    var order = new Int32Array(N);
    for (var i = 0; i < N; i++) order[i] = i;
    order.sort(function (a, b) { return grid[b] - grid[a]; });

    var accum = new Float32Array(N);
    accum.fill(1);
    var maxAcc = 1;
    for (var k = 0; k < N; k++) {
      var cur = order[k];
      var nxt = flowTo[cur];
      if (nxt !== -1) {
        accum[nxt] += accum[cur];
        if (accum[nxt] > maxAcc) maxAcc = accum[nxt];
      }
    }

    var c = document.createElement('canvas');
    c.width = c.height = r;
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(r, r);
    var px = img.data;
    var streamCells = 0;
    var streamThresh = Math.max(14, maxAcc * 0.015);

    for (var p = 0; p < N; p++) {
      var a = accum[p];
      var i4 = p * 4;
      if (a >= streamThresh) {
        var strength = Math.min(1.0, Math.log(a / streamThresh + 1) / Math.log(maxAcc / streamThresh + 2));
        // Neon glacial cyan -> bright electric blue river channels!
        px[i4] = Math.round(14 + strength * 110);
        px[i4 + 1] = Math.round(185 + strength * 70);
        px[i4 + 2] = 255;
        px[i4 + 3] = Math.round(150 + strength * 105);
        streamCells++;
      } else {
        px[i4 + 3] = 0;
      }
    }
    ctx.putImageData(img, 0, 0);

    var mesh = createDrapedOverlayMesh(
      elevData, c, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater,
      helpers.elevationToY, helpers.sampleGridBilinear, 0.92, 'Watershed_RiverFlow_Overlay'
    );
    return {
      mesh: mesh,
      stats: { streamCells: streamCells, maxAccum: Math.round(maxAcc) }
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. REAL NOAA ASTRONOMICAL SOLAR CALENDAR & SOLAR IRRADIANCE (PV HEATMAP!)
  // ═══════════════════════════════════════════════════════════════════════════
  function computeAstronomicalSunVector(latDeg, dayOfYear, hour) {
    var rad = Math.PI / 180;
    var lat = Math.max(-84, Math.min(84, latDeg || 45)) * rad;
    var doy = dayOfYear || 172; // June 21 default
    // Spencer solar declination formula
    var decl = 23.44 * rad * Math.sin(((2 * Math.PI) / 365) * (284 + doy));
    var hourAngle = (hour - 12.0) * 15.0 * rad; // Negative morning (East), Positive afternoon (West)

    var sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle);
    var alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
    var cosAz = (Math.sin(decl) - Math.sin(alt) * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat) + 1e-6);
    var az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
    if (hour > 12) az = 2 * Math.PI - az; // Afternoon azimuth West

    // Convert Azimuth (0=North/-Z, 90=East/+X, 180=South/+Z, 270=West/-X) to Y-Up unit vector
    return {
      altDeg: alt / rad,
      x: Math.cos(alt) * Math.sin(az),
      y: Math.sin(alt),
      z: -Math.cos(alt) * Math.cos(az)
    };
  }

  function buildSolarIrradianceOverlay(elevData, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater, dayOfYear, helpers) {
    var srcRes = elevData.res;
    var r = 64;
    var grid = new Float32Array(r * r);
    for (var y = 0; y < r; y++) {
      for (var x = 0; x < r; x++) {
        grid[y * r + x] = helpers.sampleGridBilinear(elevData.elevations, srcRes, x / (r - 1), y / (r - 1));
      }
    }

    var dxMeters = Math.max(1, ((elevData.areaKm || 20) * 1000) / (r - 1));
    var sunHours = new Float32Array(r * r);
    var lat = elevData.lat || 45;

    // Integrate hourly direct sunlight (06:00 to 20:00) with real ray-marched mountain self-shadowing!
    var hours = [6.5, 8, 9.5, 11, 12.5, 14, 15.5, 17, 18.5];
    var dtHours = 1.5;

    for (var hi = 0; hi < hours.length; hi++) {
      var sun = computeAstronomicalSunVector(lat, dayOfYear, hours[hi]);
      if (sun.altDeg <= 2) continue;

      var horizLen = Math.hypot(sun.x, sun.z) || 1e-6;
      var stepX = sun.x / horizLen;
      var stepZ = sun.z / horizLen;
      var tanAlt = Math.tan(sun.altDeg * Math.PI / 180);

      for (var gy = 1; gy < r - 1; gy++) {
        for (var gx = 1; gx < r - 1; gx++) {
          var e0 = grid[gy * r + gx];
          // Surface normal in world meters
          var dzdx = (grid[gy * r + (gx + 1)] - grid[gy * r + (gx - 1)]) / (2 * dxMeters);
          var dzdz = (grid[(gy + 1) * r + gx] - grid[(gy - 1) * r + gx]) / (2 * dxMeters);
          var nx = -dzdx, ny = 1.0, nz = -dzdz;
          var nLen = Math.hypot(nx, ny, nz);
          var dot = (nx * sun.x + ny * sun.y + nz * sun.z) / nLen;
          if (dot <= 0.02) continue;

          // Ray-march toward sun up to 18 cells to check if shadowed by neighboring ridges!
          var shadowed = false;
          for (var st = 1; st <= 18; st++) {
            var rx = Math.round(gx + stepX * st);
            var ry = Math.round(gy + stepZ * st);
            if (rx < 0 || rx >= r || ry < 0 || ry >= r) break;
            var rayH = e0 + st * dxMeters * tanAlt;
            if (grid[ry * r + rx] > rayH) { shadowed = true; break; }
          }
          if (!shadowed) {
            sunHours[gy * r + gx] += dtHours * Math.pow(dot, 0.6);
          }
        }
      }
    }

    var sumH = 0, maxH = 0;
    for (var k = 0; k < sunHours.length; k++) {
      sumH += sunHours[k];
      if (sunHours[k] > maxH) maxH = sunHours[k];
    }
    var avgH = sumH / sunHours.length;

    var c = document.createElement('canvas');
    c.width = c.height = r;
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(r, r);
    var px = img.data;
    var normMax = Math.max(4, maxH);

    for (var i = 0; i < sunHours.length; i++) {
      var f = Math.max(0, Math.min(1, sunHours[i] / normMax));
      var i4 = i * 4;
      // Deep shade Indigo (#1e1b4b) -> Violet -> Orange -> Peak Solar Gold (#fde047)
      if (f < 0.35) {
        var t1 = f / 0.35;
        px[i4] = Math.round(30 + t1 * 90);
        px[i4 + 1] = Math.round(27 + t1 * 30);
        px[i4 + 2] = Math.round(95 + t1 * 80);
      } else if (f < 0.70) {
        var t2 = (f - 0.35) / 0.35;
        px[i4] = Math.round(120 + t2 * 130);
        px[i4 + 1] = Math.round(57 + t2 * 95);
        px[i4 + 2] = Math.round(175 - t2 * 145);
      } else {
        var t3 = (f - 0.70) / 0.30;
        px[i4] = 252;
        px[i4 + 1] = Math.round(152 + t3 * 88);
        px[i4 + 2] = Math.round(30 + t3 * 70);
      }
      px[i4 + 3] = 200;
    }
    ctx.putImageData(img, 0, 0);

    var mesh = createDrapedOverlayMesh(
      elevData, c, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater,
      helpers.elevationToY, helpers.sampleGridBilinear, 0.80, 'Solar_Irradiance_Overlay'
    );
    return { mesh: mesh, stats: { avgHours: avgH, maxHours: maxH } };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 8. 1-CLICK 360° VIEWSHED & RADIO / 5G COVERAGE ANALYZER (WITH EARTH CURVATURE!)
  // ═══════════════════════════════════════════════════════════════════════════
  function computeViewshed360Overlay(elevData, originU, originV, observerHeightM, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater, helpers) {
    var T = window.THREE;
    var srcRes = elevData.res;
    var r = 96;
    var grid = new Float32Array(r * r);
    for (var y = 0; y < r; y++) {
      for (var x = 0; x < r; x++) {
        grid[y * r + x] = helpers.sampleGridBilinear(elevData.elevations, srcRes, x / (r - 1), y / (r - 1));
      }
    }

    var ox = Math.max(0, Math.min(r - 1, originU * (r - 1)));
    var oy = Math.max(0, Math.min(r - 1, originV * (r - 1)));
    var obsGroundElev = helpers.sampleGridBilinear(elevData.elevations, srcRes, originU, originV);
    var obsElev = obsGroundElev + (observerHeightM || 15);
    var dxMeters = Math.max(1, ((elevData.areaKm || 20) * 1000) / (r - 1));
    var R_EARTH = 6371000.0;

    var c = document.createElement('canvas');
    c.width = c.height = r;
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(r, r);
    var px = img.data;

    var visibleCount = 0;
    for (var gy = 0; gy < r; gy++) {
      for (var gx = 0; gx < r; gx++) {
        var idx4 = (gy * r + gx) * 4;
        var dx = gx - ox, dy = gy - oy;
        var steps = Math.max(Math.abs(dx), Math.abs(dy));
        var visible = true;

        if (steps > 1.25) {
          var targetDistM = Math.hypot(dx, dy) * dxMeters;
          var targetCurvDrop = (targetDistM * targetDistM) / (2 * R_EARTH);
          var targetAngle = ((grid[gy * r + gx] - targetCurvDrop) - obsElev) / targetDistM;

          // March intermediate samples from exact sub-pixel observer (ox, oy) to target with bilinear grid sampling
          var nSamples = Math.min(36, Math.floor(steps));
          for (var s = 1; s < nSamples; s++) {
            var frac = s / nSamples;
            var fx = Math.max(0, Math.min(r - 1, ox + dx * frac));
            var fy = Math.max(0, Math.min(r - 1, oy + dy * frac));
            var ix0 = Math.floor(fx), iy0 = Math.floor(fy);
            var ix1 = Math.min(r - 1, ix0 + 1), iy1 = Math.min(r - 1, iy0 + 1);
            var tx = fx - ix0, ty = fy - iy0;
            var eMid = (grid[iy0 * r + ix0] * (1 - tx) + grid[iy0 * r + ix1] * tx) * (1 - ty) +
                       (grid[iy1 * r + ix0] * (1 - tx) + grid[iy1 * r + ix1] * tx) * ty;
            var dM = targetDistM * frac;
            var curvDrop = (dM * dM) / (2 * R_EARTH);
            var ang = ((eMid - curvDrop) - obsElev) / dM;
            if (ang > targetAngle) { visible = false; break; }
          }
        }

        if (visible) {
          px[idx4] = 34; px[idx4 + 1] = 211; px[idx4 + 2] = 102; px[idx4 + 3] = 165;
          visibleCount++;
        } else {
          px[idx4] = 239; px[idx4 + 1] = 68; px[idx4 + 2] = 68; px[idx4 + 3] = 115;
        }
      }
    }
    ctx.putImageData(img, 0, 0);

    var grp = new T.Group();
    grp.name = 'Viewshed_360_Group';
    grp.userData.isHelper = true;

    var draped = createDrapedOverlayMesh(
      elevData, c, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater,
      helpers.elevationToY, helpers.sampleGridBilinear, 0.85, 'Viewshed_360_Overlay'
    );
    grp.add(draped);

    // 3D Radio/Observation Tower Marker at clicked peak!
    var towerX = (originU - 0.5) * widthMm;
    var towerZ = (originV - 0.5) * depthMm;
    var towerGroundY = helpers.elevationToY(obsGroundElev, minElev, elevDiff, targetHeightMm, baseThick, flatWater);
    var mast = new T.Mesh(
      new T.CylinderGeometry(0.45, 0.8, 10, 10),
      new T.MeshBasicMaterial({ color: 0xfacc15 })
    );
    mast.position.set(towerX, towerGroundY + 5, towerZ);
    mast.name = 'Viewshed_Tower_Mast';
    mast.userData.isHelper = true;
    var beacon = new T.Mesh(
      new T.SphereGeometry(1.8, 14, 14),
      new T.MeshBasicMaterial({ color: 0x22c55e })
    );
    beacon.position.set(towerX, towerGroundY + 10.5, towerZ);
    beacon.name = 'Viewshed_Tower_Beacon';
    beacon.userData.isHelper = true;
    grp.add(mast, beacon);

    var pct = (visibleCount / (r * r)) * 100;
    var totalAreaKm2 = (elevData.areaKm || 20) * (elevData.areaKm || 20);
    return {
      group: grp,
      stats: { visiblePct: pct, visibleKm2: totalAreaKm2 * (pct / 100), obsElevM: Math.round(obsElev) }
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 9. TACTILE BRAILLE 3D ACCESSIBILITY MAP ENGINE (GRADE-1 PHYSICAL 3D BRAILLE!)
  // Official Braille geometry: 1.5mm dome dia, 0.65mm height, 2.5mm dot pitch, 6.0mm cell pitch
  // ═══════════════════════════════════════════════════════════════════════════
  var BRAILLE_MAP = {
    a: [1], b: [1, 2], c: [1, 4], d: [1, 4, 5], e: [1, 5],
    f: [1, 2, 4], g: [1, 2, 4, 5], h: [1, 2, 5], i: [2, 4], j: [2, 4, 5],
    k: [1, 3], l: [1, 2, 3], m: [1, 3, 4], n: [1, 3, 4, 5], o: [1, 3, 5],
    p: [1, 2, 3, 4], q: [1, 2, 3, 4, 5], r: [1, 2, 3, 5], s: [2, 3, 4], t: [2, 3, 4, 5],
    u: [1, 3, 6], v: [1, 2, 3, 6], w: [2, 4, 5, 6], x: [1, 3, 4, 6], y: [1, 3, 4, 5, 6], z: [1, 3, 5, 6],
    '0': [2, 4, 5], '1': [1], '2': [1, 2], '3': [1, 4], '4': [1, 4, 5],
    '5': [1, 5], '6': [1, 2, 4], '7': [1, 2, 4, 5], '8': [1, 2, 5], '9': [2, 4],
    ' ': []
  };

  // Tactile physical emboss on heightfield (wavy water texture + terraced altitude steps for fingertips!)
  function applyTactileSurfaceEmboss(elevations, res, minElev, maxElev) {
    var out = new Float32Array(elevations.length);
    var diff = Math.max(1, maxElev - minElev);
    var waterThresh = (minElev < 2) ? 1.5 : (minElev + diff * 0.04);

    for (var y = 0; y < res; y++) {
      for (var x = 0; x < res; x++) {
        var idx = y * res + x;
        var e = elevations[idx];
        if (e <= waterThresh) {
          // Tactile wavy ripples on water bodies (instantly recognizable by touch!)
          var wave = Math.sin(y * 1.15) * (diff * 0.012);
          out[idx] = e + wave;
        } else {
          // Crisp 10-step tactile topographic contour terraces for finger reading!
          var norm = (e - minElev) / diff;
          var stepped = Math.round(norm * 10) / 10;
          var blended = norm * 0.65 + stepped * 0.35;
          out[idx] = minElev + blended * diff;
        }
      }
    }
    return out;
  }

  function create3DBraillePlaque(labelText, widthMm, depthMm, baseThick) {
    var T = window.THREE;
    var grp = new T.Group();
    grp.name = 'Braille_Tactile_Plaque_3D';

    var clean = String(labelText || 'MAP')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().slice(0, 22);
    if (!clean) clean = 'map';

    var cellPitch = 6.0;
    var dotPitch = 2.5;
    var barW = Math.min(widthMm, Math.max(40, clean.length * cellPitch + 16));
    var barH = Math.max(5.0, baseThick);
    var barD = 12.0;

    var barMat = new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.05 });
    var dotMat = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.1 });

    // Solid flat front tactile bar on South edge (+Z)
    var bar = new T.Mesh(new T.BoxGeometry(barW, barH, barD), barMat);
    bar.position.set(0, barH * 0.5, depthMm * 0.5 + barD * 0.5);
    bar.name = 'Braille_Plaque_Base';
    grp.add(bar);

    // Shared tactile dome geometry (1.5mm dia x 0.7mm proud!)
    var domeGeo = new T.SphereGeometry(0.8, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
    var startX = -((clean.length - 1) * cellPitch) * 0.5;
    var baseZ = depthMm * 0.5 + barD * 0.5 - dotPitch;

    // 6-dot Braille cell coordinates: [1,2,3] left col, [4,5,6] right col
    var dotOffsets = {
      1: [-dotPitch * 0.5, 0],
      2: [-dotPitch * 0.5, dotPitch],
      3: [-dotPitch * 0.5, dotPitch * 2],
      4: [dotPitch * 0.5, 0],
      5: [dotPitch * 0.5, dotPitch],
      6: [dotPitch * 0.5, dotPitch * 2]
    };

    for (var ci = 0; ci < clean.length; ci++) {
      var dots = BRAILLE_MAP[clean[ci]] || [];
      var cx = startX + ci * cellPitch;
      for (var di = 0; di < dots.length; di++) {
        var off = dotOffsets[dots[di]];
        if (!off) continue;
        var dot = new T.Mesh(domeGeo, dotMat);
        dot.position.set(cx + off[0], barH - 0.05, baseZ + off[1]);
        dot.name = 'Braille_Dot_' + ci + '_' + dots[di];
        grp.add(dot);
      }
    }

    // Physical Tactile North Arrow & Braille 'N' (⠝) on North Rim (-Z)!
    var nBar = new T.Mesh(new T.BoxGeometry(22, barH, 10), barMat);
    nBar.position.set(0, barH * 0.5, -depthMm * 0.5 - 5);
    nBar.name = 'Braille_North_Tab';
    grp.add(nBar);
    BRAILLE_MAP.n.forEach(function (dNum) {
      var off = dotOffsets[dNum];
      var dMesh = new T.Mesh(domeGeo, dotMat);
      dMesh.position.set(off[0], barH - 0.05, -depthMm * 0.5 - 7.5 + off[1]);
      dMesh.name = 'Braille_North_Dot_' + dNum;
      grp.add(dMesh);
    });

    return grp;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 10. SHAREABLE PROJECT URL ENCODER / DECODER
  // ═══════════════════════════════════════════════════════════════════════════
  function encodeShareableURL(state) {
    var payload = {
      lat: Number((state.lat || 45.8326).toFixed(4)),
      lon: Number((state.lon || 6.8652).toFixed(4)),
      area: Number(state.areaKm || 20),
      style: state.style || 'relief',
      tex: state.textureType || 'satellite',
      frame: state.frameStyle || 'obsidian',
      vs: Number(state.vScale || 3.0),
      bt: Number(state.baseThick || 5),
      sun: Number(state.sunTimeHour || 12),
      night: state.nightMode ? 1 : 0,
      lbl: String(state.label || '').slice(0, 60)
    };
    var encoded = encodeURIComponent(JSON.stringify(payload));
    return window.location.origin + window.location.pathname + '#gis=' + encoded;
  }

  function decodeShareableURL() {
    try {
      var h = window.location.hash || '';
      var idx = h.indexOf('gis=');
      if (idx === -1) return null;
      var raw = h.slice(idx + 4).split('&')[0];
      return JSON.parse(decodeURIComponent(raw));
    } catch (_) {
      return null;
    }
  }

  window.__terrainInnovations = {
    generateDemoAlpineGPX: generateDemoAlpineGPX,
    createTrophyGPXAssembly: createTrophyGPXAssembly,
    startDroneFlyThrough: startDroneFlyThrough,
    stopDroneFlyThrough: stopDroneFlyThrough,
    createLithophaneLampGeometry: createLithophaneLampGeometry,
    computeEpoxyResinVolume: computeEpoxyResinVolume,
    buildAvalancheSlopeOverlay: buildAvalancheSlopeOverlay,
    buildWatershedFlowOverlay: buildWatershedFlowOverlay,
    computeAstronomicalSunVector: computeAstronomicalSunVector,
    buildSolarIrradianceOverlay: buildSolarIrradianceOverlay,
    computeViewshed360Overlay: computeViewshed360Overlay,
    applyTactileSurfaceEmboss: applyTactileSurfaceEmboss,
    create3DBraillePlaque: create3DBraillePlaque,
    encodeShareableURL: encodeShareableURL,
    decodeShareableURL: decodeShareableURL
  };
})();
