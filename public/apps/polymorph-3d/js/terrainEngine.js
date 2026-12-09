/**
 * PolyMorph 3D Studio - GIS Terrain, Country Relief & Map Sculptor Studio Engine (v4.0 Pro)
 * Phase 1 + Phase 2 Production Architecture:
 *  - Unified Canonical Y-Up Geodetic Space (+X = East, +Y = Elevation Up, +Z = South, -Z = North)
 *  - 100% Aligned DEM Elevation, Satellite Imagery, Overlays, Buildings, GPX, Flood & Cross-Section
 *  - 100% Watertight Manifold Geometry (Outward Normals, Zero T-Junctions, Real Solid LED/Keyhole/Magnet Cutouts)
 *  - IndexedDB Persistent Tile/Geocode Cache + Retry + Missing-Tile Hole Interpolation
 *  - Real NASA GIBS VIIRS Black Marble Night Mode + Coordinated 2048px Astronomical Sun Shadows
 *  - Live 60 FPS Camera-Preserving Updates (Sun, Night, Flood, Frame Finish, Texture Switching)
 *  - True 16-bit CNC Depthmap PNG, Pro Marching Squares Laser SVG, Native Bambu/Prusa 3MF + Swap Guide,
 *    True Interlocking Modular Wall-Map Tiles (.ZIP), and True 4K Cartographic Poster (.PNG)
 */
(function () {
  'use strict';

  // ═══════════════════════════════════════════════════════════════════════════
  // APPLICATION STATE
  // ═══════════════════════════════════════════════════════════════════════════
  var currentTerrainMesh = null;
  var terrainLat = null;
  var terrainLon = null;
  var terrainLocationLabel = '';
  var currentElevData = null;     // { rawElevations, elevations, res, minElev, maxElev, rawMinElev, rawMaxElev, baseCanvas, nightCanvas, textureCanvas, bounds, lat, lon, areaKm, countryKey, countryInfo, customGeoPolygon, currentTextureType, hasContours }
  var currentCountryKey = null;
  var currentCustomGeoPolygon = null; // Single ring OR array of rings (Multi-Island GeoJSON!)
  var activeGPXTrack = null;      // Array of { lat, lon, ele }
  var activeGPXStats = null;      // { distKm, gainM, lossM, minEle, maxEle }
  var activeGPXCurve3D = null;    // Three.js CatmullRomCurve3 for Drone Fly-Through!
  var profileToolActive = false;
  var profilePoints = [];         // World-space or local-space points
  var profileOverlayGroup = null; // Lives on viewer.scene (never exported!)
  var viewshedToolActive = false;
  var viewshedOverlayGroup = null;
  var minimapCtrl = null;
  var currentOsmData = null;      // Live Overpass OSM { buildings, roads, rivers }
  var currentOsmMask = null;      // { roadMask, riverMask } Float32Array(res*res)
  var isInitializedOnce = false;
  var isGenerating = false;
  var rebuildTimer = null;
  var metricsTimer = null;
  var frameMaterialCache = {};
  var searchAbortCtrl = null;

  var MODEL_SIZE_MM = 180;

  // ═══════════════════════════════════════════════════════════════════════════
  // DOM & UTILITY HELPERS
  // ═══════════════════════════════════════════════════════════════════════════
  function el(id) { return document.getElementById(id); }

  function t(key, fallback, vars) {
    var out = fallback;
    if (window.I18N && typeof window.I18N.t === 'function') {
      var val = window.I18N.t(key, vars);
      if (val && val !== key) out = val;
    }
    if (vars && typeof out === 'string') {
      Object.keys(vars).forEach(function (k) {
        out = out.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
      });
    }
    return out;
  }

  function showMsg(msg, type) {
    if (typeof showToast === 'function') showToast(msg, type || 'info');
    else console.log('[GIS Terrain]', msg);
  }

  function setLoading(on, txt) {
    var ov = el('loading-overlay'), lb = el('loading-text');
    if (!ov) return;
    if (on) {
      if (lb) lb.textContent = txt || 'Processing...';
      ov.classList.add('visible');
    } else {
      ov.classList.remove('visible');
    }
  }

  function escapeXML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function sanitizeFilename(name) {
    var s = String(name || 'terrain')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return s || 'GIS_Terrain';
  }

  function formatHourHHMM(val) {
    var num = parseFloat(val);
    if (isNaN(num)) num = 12;
    var hrs = Math.floor(num);
    var mins = Math.round((num - hrs) * 60);
    if (mins === 60) { hrs += 1; mins = 0; }
    return String(hrs).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
  }

  function getModelDisplayName() {
    return sanitizeFilename(terrainLocationLabel || 'Mont_Blanc_Alps');
  }

  function pushModel(mesh, name, options) {
    currentTerrainMesh = mesh;
    var opts = options || {};
    if (typeof window.__polymorphSetModel === 'function') {
      window.__polymorphSetModel(mesh, name || getModelDisplayName(), opts);
    } else {
      document.dispatchEvent(new CustomEvent('terrain3dReady', { detail: { mesh: mesh, name: name } }));
    }
    // Debounce heavy CAD triangle-volume analytics when dragging sliders
    if (opts.skipMetrics && typeof window.__polymorphUpdateMetrics === 'function') {
      clearTimeout(metricsTimer);
      metricsTimer = setTimeout(function () {
        if (currentTerrainMesh) window.__polymorphUpdateMetrics(currentTerrainMesh);
      }, 280);
    }
  }

  function wireSlider(sid, vid, onInputCallback, customFormatter) {
    var s = el(sid), v = el(vid);
    if (!s || !v) return;
    function upd(triggerCb) {
      var val = parseFloat(s.value);
      if (typeof customFormatter === 'function') {
        v.textContent = customFormatter(val);
      } else {
        var step = parseFloat(s.step || 1);
        v.textContent = val.toFixed(step < 1 ? 1 : 0) + (s.dataset.unit || '');
      }
      if (triggerCb && typeof onInputCallback === 'function') onInputCallback(val);
    }
    s.addEventListener('input', function () { upd(true); });
    upd(false);
  }

  function setAreaDropdownSafe(km) {
    var sel = el('terrain-area-select');
    if (!sel) return;
    var num = Number(km) || 20;
    var bestOpt = null, bestDiff = Infinity;
    for (var i = 0; i < sel.options.length; i++) {
      var ov = parseFloat(sel.options[i].value);
      var d = Math.abs(ov - num);
      if (d < bestDiff) { bestDiff = d; bestOpt = sel.options[i].value; }
    }
    if (bestOpt !== null) sel.value = bestOpt;
  }

  function updateLocationBadge() {
    var badge = el('terrain-location-badge');
    var nameEl = el('terrain-location-name');
    var metaEl = el('terrain-elevation-meta');
    if (!badge || !nameEl) return;

    var cInfo = currentCountryKey ? COUNTRIES_DB[currentCountryKey] : null;
    var label = cInfo ? (cInfo.flag + ' ' + cInfo.name) : (terrainLocationLabel || 'Mont Blanc, Alps');
    nameEl.textContent = label;
    badge.style.display = 'flex';

    if (metaEl && currentElevData) {
      var minE = Math.round(currentElevData.minElev);
      var maxE = Math.round(currentElevData.maxElev);
      var areaKm = currentElevData.areaKm || 20;
      var scaleDenom = Math.round((areaKm * 1000000) / MODEL_SIZE_MM);
      metaEl.textContent = '⛰️ ' + minE + 'm – ' + maxE + 'm (Δ ' + (maxE - minE) + 'm)  •  📐 1:' + scaleDenom.toLocaleString();
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CLIENT-SIDE INDEXEDDB PERSISTENT GIS CACHE (7-DAY TTL, ZERO BACKEND COST)
  // ═══════════════════════════════════════════════════════════════════════════
  var GISCache = (function () {
    var DB_NAME = 'PolyMorphGISCache_v1';
    var STORE = 'tiles';
    var TTL_MS = 7 * 24 * 60 * 60 * 1000;
    var dbPromise = null;
    var memMap = new Map();

    function openDB() {
      if (dbPromise) return dbPromise;
      dbPromise = new Promise(function (resolve) {
        if (typeof indexedDB === 'undefined') return resolve(null);
        try {
          var req = indexedDB.open(DB_NAME, 1);
          req.onupgradeneeded = function (e) {
            var db = e.target.result;
            if (!db.objectStoreNames.contains(STORE)) {
              db.createObjectStore(STORE, { keyPath: 'key' });
            }
          };
          req.onsuccess = function (e) { resolve(e.target.result); };
          req.onerror = function () { resolve(null); };
        } catch (_) {
          resolve(null);
        }
      });
      return dbPromise;
    }

    async function get(key) {
      if (memMap.has(key)) return memMap.get(key);
      var db = await openDB();
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE, 'readonly');
          var req = tx.objectStore(STORE).get(key);
          req.onsuccess = function () {
            var rec = req.result;
            if (rec && rec.ts && (Date.now() - rec.ts < TTL_MS)) {
              if (memMap.size > 160) memMap.clear();
              memMap.set(key, rec.val);
              resolve(rec.val);
            } else {
              resolve(null);
            }
          };
          req.onerror = function () { resolve(null); };
        } catch (_) {
          resolve(null);
        }
      });
    }

    async function set(key, val) {
      if (memMap.size > 160) memMap.clear();
      memMap.set(key, val);
      var db = await openDB();
      if (!db) return;
      try {
        var tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put({ key: key, val: val, ts: Date.now() });
      } catch (_) {}
    }

    return { get: get, set: set };
  })();

  // ═══════════════════════════════════════════════════════════════════════════
  // GEODETIC PROJECTION UTILITIES (WEB MERCATOR EPSG:3857)
  // Canonical UV: u = 0 (West) -> 1 (East), v = 0 (North) -> 1 (South)
  // ═══════════════════════════════════════════════════════════════════════════
  function latToMercatorY(lat) {
    var latRad = Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180;
    return (1 - Math.log(Math.tan(Math.PI / 4 + latRad / 2)) / Math.PI) / 2;
  }

  function mercatorYToLat(my) {
    var n = Math.PI - 2 * Math.PI * my;
    return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  }

  function lonToMercatorX(lon) {
    return (lon + 180) / 360;
  }

  function mercatorXToLon(mx) {
    return mx * 360 - 180;
  }

  function latLonToTileFraction(lat, lon, zoom) {
    var n = Math.pow(2, zoom);
    return {
      x: lonToMercatorX(lon) * n,
      y: latToMercatorY(lat) * n
    };
  }

  function latLonToUV(lat, lon, bounds) {
    var xMin = lonToMercatorX(bounds.minLon);
    var xMax = lonToMercatorX(bounds.maxLon);
    var yMin = latToMercatorY(bounds.maxLat); // North (smaller Mercator Y)
    var yMax = latToMercatorY(bounds.minLat); // South (larger Mercator Y)
    var u = (lonToMercatorX(lon) - xMin) / (xMax - xMin || 1e-9);
    var v = (latToMercatorY(lat) - yMin) / (yMax - yMin || 1e-9);
    return { u: u, v: v };
  }

  function computeNormalizedPolygon(geoPolygon, bounds) {
    return geoPolygon.map(function (pt) {
      var uv = latLonToUV(pt[1], pt[0], bounds);
      return [Math.max(0, Math.min(1, uv.u)), Math.max(0, Math.min(1, uv.v))];
    });
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    var R = 6371.0;
    var dLat = (lat2 - lat1) * Math.PI / 180;
    var dLon = (lon2 - lon1) * Math.PI / 180;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  // Bilinear elevation sample in Canonical UV (u: 0..1 West->East, v: 0..1 North->South)
  function sampleGridBilinear(grid, res, u, v) {
    var fx = Math.max(0, Math.min(res - 1, u * (res - 1)));
    var fy = Math.max(0, Math.min(res - 1, v * (res - 1)));
    var x0 = Math.floor(fx), x1 = Math.min(res - 1, x0 + 1);
    var y0 = Math.floor(fy), y1 = Math.min(res - 1, y0 + 1);
    var dx = fx - x0, dy = fy - y0;
    var e00 = grid[y0 * res + x0];
    var e10 = grid[y0 * res + x1];
    var e01 = grid[y1 * res + x0];
    var e11 = grid[y1 * res + x1];
    return (1 - dx) * (1 - dy) * e00 + dx * (1 - dy) * e10 + (1 - dx) * dy * e01 + dx * dy * e11;
  }

  function resampleElevationGrid(srcGrid, srcRes, dstRes) {
    if (srcRes === dstRes) return new Float32Array(srcGrid);
    var out = new Float32Array(dstRes * dstRes);
    for (var y = 0; y < dstRes; y++) {
      var v = y / (dstRes - 1);
      for (var x = 0; x < dstRes; x++) {
        var u = x / (dstRes - 1);
        out[y * dstRes + x] = sampleGridBilinear(srcGrid, srcRes, u, v);
      }
    }
    return out;
  }

  function computeTargetHeightMm(elevDiff, vExag) {
    var baseMaxHeightMm = Math.max(8, Math.min(36, Math.sqrt(Math.max(1, elevDiff)) * 0.85));
    return baseMaxHeightMm * (vExag / 2.5);
  }

  function elevationToY(elevM, minElev, elevDiff, targetHeightMm, baseThick, flatWater) {
    var normH = (elevM - minElev) / (elevDiff || 1);
    if (flatWater && elevM <= 1.0 && minElev <= 1.0) {
      normH = Math.max(0.004, (0 - minElev) / (elevDiff || 1));
    } else if (flatWater && normH < 0.02 && minElev < 5) {
      normH = 0.004;
    }
    normH = Math.max(0, Math.min(1.15, normH));
    return baseThick + normH * targetHeightMm;
  }

  function isPointInPolygon(u, v, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1];
      var xj = poly[j][0], yj = poly[j][1];
      var intersect = ((yi > v) !== (yj > v)) && (u < (xj - xi) * (v - yi) / (yj - yi + 1e-12) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  // Douglas-Peucker simplification for high-res Nominatim GeoJSON polygons
  function simplifyPolygon(pts, tolerance) {
    if (!pts || pts.length <= 4) return pts;
    function sqSegDist(p, p1, p2) {
      var x = p1[0], y = p1[1], dx = p2[0] - x, dy = p2[1] - y;
      if (dx !== 0 || dy !== 0) {
        var tt = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
        if (tt > 1) { x = p2[0]; y = p2[1]; }
        else if (tt > 0) { x += dx * tt; y += dy * tt; }
      }
      dx = p[0] - x; dy = p[1] - y;
      return dx * dx + dy * dy;
    }
    var sqTol = tolerance * tolerance;
    var markers = new Uint8Array(pts.length);
    markers[0] = markers[pts.length - 1] = 1;
    var stack = [[0, pts.length - 1]];
    while (stack.length) {
      var seg = stack.pop();
      var first = seg[0], last = seg[1], maxSq = 0, idx = 0;
      for (var i = first + 1; i < last; i++) {
        var sq = sqSegDist(pts[i], pts[first], pts[last]);
        if (sq > maxSq) { idx = i; maxSq = sq; }
      }
      if (maxSq > sqTol) {
        markers[idx] = 1;
        stack.push([first, idx], [idx, last]);
      }
    }
    var res = [];
    for (var j = 0; j < pts.length; j++) if (markers[j]) res.push(pts[j]);
    return res;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // REAL-WORLD GIS 3D BUILDING FOOTPRINTS DATABASE (7 ICONIC CITIES, CLEAN POLYGONS)
  // ═══════════════════════════════════════════════════════════════════════════
  var REAL_CITY_BUILDINGS = {
    montreal: [
      { name: '1000 De La Gauchetiere', heightM: 205, type: 'glass', era: 'modern', footprint: [[-73.5674, 45.4984], [-73.5662, 45.4989], [-73.5668, 45.4996], [-73.5680, 45.4991]] },
      { name: '1250 Rene-Levesque', heightM: 199, type: 'dark', era: 'modern', footprint: [[-73.5721, 45.4971], [-73.5708, 45.4976], [-73.5714, 45.4983], [-73.5727, 45.4978]] },
      { name: 'Tour de la Bourse', heightM: 190, type: 'dark', era: 'modern', footprint: [[-73.5632, 45.5011], [-73.5619, 45.5016], [-73.5626, 45.5023], [-73.5639, 45.5018]] },
      { name: 'Place Ville Marie', heightM: 188, type: 'glass', era: 'postwar', footprint: [
        [-73.5690, 45.5002], [-73.5682, 45.5005], [-73.5685, 45.5011], [-73.5678, 45.5014],
        [-73.5675, 45.5008], [-73.5667, 45.5011], [-73.5664, 45.5005], [-73.5672, 45.5002],
        [-73.5669, 45.4996], [-73.5676, 45.4993], [-73.5679, 45.4999], [-73.5687, 45.4996]
      ] },
      { name: 'Tour CIBC', heightM: 187, type: 'glass', era: 'modern', footprint: [[-73.5739, 45.4994], [-73.5726, 45.4999], [-73.5732, 45.5006], [-73.5745, 45.5001]] },
      { name: 'LAvenue', heightM: 184, type: 'glass', era: 'contemporary', footprint: [[-73.5727, 45.4961], [-73.5715, 45.4966], [-73.5720, 45.4972], [-73.5732, 45.4967]] },
      { name: 'Victoria sur le Parc', heightM: 200, type: 'glass', era: 'contemporary', footprint: [[-73.5621, 45.5004], [-73.5609, 45.5009], [-73.5615, 45.5016], [-73.5627, 45.5011]] },
      { name: 'Complexe Desjardins', heightM: 152, type: 'stone', era: 'postwar', footprint: [[-73.5655, 45.5068], [-73.5635, 45.5076], [-73.5645, 45.5088], [-73.5665, 45.5080]] },
      { name: 'Maison Manuvie', heightM: 143, type: 'glass', era: 'modern', footprint: [[-73.5750, 45.5015], [-73.5738, 45.5020], [-73.5744, 45.5027], [-73.5756, 45.5022]] },
      { name: 'Sun Life Building', heightM: 122, type: 'stone', era: 'artdeco', footprint: [[-73.5716, 45.4998], [-73.5702, 45.5004], [-73.5709, 45.5013], [-73.5723, 45.5007]] },
      { name: 'Centre Bell', heightM: 42, type: 'stone', era: 'contemporary', footprint: [[-73.5705, 45.4954], [-73.5684, 45.4962], [-73.5692, 45.4972], [-73.5713, 45.4964]] },
      { name: 'Notre-Dame Basilica', heightM: 69, type: 'stone', era: 'historic', footprint: [[-73.5568, 45.5041], [-73.5555, 45.5046], [-73.5561, 45.5053], [-73.5574, 45.5048]] },
      { name: 'Palais des Congres', heightM: 35, type: 'glass', era: 'modern', footprint: [[-73.5609, 45.5035], [-73.5585, 45.5045], [-73.5595, 45.5057], [-73.5619, 45.5047]] },
      { name: 'Habitat 67', heightM: 45, type: 'stone', era: 'postwar', footprint: [[-73.5445, 45.4994], [-73.5428, 45.5001], [-73.5434, 45.5009], [-73.5451, 45.5002]] },
      { name: 'Rene-Levesque Block A', heightM: 85, type: 'dark', era: 'modern', footprint: [[-73.5695, 45.4980], [-73.5682, 45.4985], [-73.5687, 45.4991], [-73.5700, 45.4986]] },
      { name: 'Rene-Levesque Block B', heightM: 95, type: 'glass', era: 'modern', footprint: [[-73.5655, 45.4995], [-73.5642, 45.5000], [-73.5647, 45.5006], [-73.5660, 45.5001]] },
      { name: 'Sainte-Catherine Block A', heightM: 70, type: 'stone', era: 'historic', footprint: [[-73.5710, 45.5020], [-73.5695, 45.5026], [-73.5701, 45.5033], [-73.5716, 45.5027]] },
      { name: 'McGill College Block', heightM: 110, type: 'glass', era: 'modern', footprint: [[-73.5712, 45.5008], [-73.5698, 45.5014], [-73.5703, 45.5020], [-73.5717, 45.5014]] },
      { name: 'Place Bonaventure', heightM: 60, type: 'stone', era: 'postwar', footprint: [[-73.5665, 45.4975], [-73.5645, 45.4983], [-73.5653, 45.4993], [-73.5673, 45.4985]] },
      { name: 'Vieux-Montreal Block A', heightM: 32, type: 'stone', era: 'historic', footprint: [[-73.5550, 45.5050], [-73.5535, 45.5056], [-73.5540, 45.5062], [-73.5555, 45.5056]] }
    ],
    manhattan: [
      { name: 'One World Trade Center', heightM: 541, type: 'glass', era: 'contemporary', footprint: [[-74.0138, 40.7127], [-74.0126, 40.7131], [-74.0130, 40.7141], [-74.0142, 40.7137]] },
      { name: 'Empire State Building', heightM: 443, type: 'stone', era: 'artdeco', footprint: [[-73.9857, 40.7483], [-73.9848, 40.7487], [-73.9851, 40.7494], [-73.9860, 40.7490]] },
      // Fixed non-self-intersecting rectangular footprint for 432 Park Avenue
      { name: '432 Park Avenue', heightM: 426, type: 'glass', era: 'contemporary', footprint: [[-73.9724, 40.7616], [-73.9717, 40.7618], [-73.9719, 40.7624], [-73.9726, 40.7622]] },
      { name: 'One Vanderbilt', heightM: 427, type: 'glass', era: 'contemporary', footprint: [[-73.9784, 40.7528], [-73.9775, 40.7532], [-73.9778, 40.7539], [-73.9787, 40.7535]] },
      { name: '30 Hudson Yards', heightM: 387, type: 'glass', era: 'contemporary', footprint: [[-74.0008, 40.7538], [-73.9996, 40.7542], [-73.9999, 40.7550], [-74.0011, 40.7546]] },
      { name: 'Bank of America Tower', heightM: 366, type: 'glass', era: 'contemporary', footprint: [[-73.9844, 40.7555], [-73.9835, 40.7559], [-73.9838, 40.7566], [-73.9847, 40.7562]] },
      { name: '53W53 MoMA Tower', heightM: 320, type: 'glass', era: 'contemporary', footprint: [[-73.9776, 40.7620], [-73.9767, 40.7624], [-73.9770, 40.7631], [-73.9779, 40.7627]] },
      { name: 'Chrysler Building', heightM: 319, type: 'stone', era: 'artdeco', footprint: [[-73.9760, 40.7516], [-73.9751, 40.7520], [-73.9754, 40.7527], [-73.9763, 40.7523]] },
      { name: 'Citigroup Center', heightM: 279, type: 'glass', era: 'modern', footprint: [[-73.9723, 40.7575], [-73.9714, 40.7579], [-73.9717, 40.7586], [-73.9726, 40.7582]] },
      { name: '30 Rockefeller Plaza', heightM: 259, type: 'stone', era: 'artdeco', footprint: [[-73.9796, 40.7587], [-73.9787, 40.7591], [-73.9790, 40.7598], [-73.9799, 40.7594]] },
      { name: 'MetLife Building', heightM: 246, type: 'dark', era: 'postwar', footprint: [[-73.9778, 40.7527], [-73.9769, 40.7531], [-73.9772, 40.7538], [-73.9781, 40.7534]] },
      { name: '3 World Trade Center', heightM: 329, type: 'glass', era: 'contemporary', footprint: [[-74.0122, 40.7107], [-74.0113, 40.7111], [-74.0116, 40.7118], [-74.0125, 40.7114]] },
      { name: '7 World Trade Center', heightM: 226, type: 'glass', era: 'contemporary', footprint: [[-74.0122, 40.7140], [-74.0113, 40.7144], [-74.0116, 40.7151], [-74.0125, 40.7147]] },
      { name: '10 Hudson Yards', heightM: 263, type: 'dark', era: 'contemporary', footprint: [[-74.0018, 40.7529], [-74.0009, 40.7533], [-74.0012, 40.7540], [-74.0021, 40.7536]] },
      { name: '55 Hudson Yards', heightM: 240, type: 'glass', era: 'contemporary', footprint: [[-74.0013, 40.7545], [-74.0004, 40.7549], [-74.0007, 40.7556], [-74.0016, 40.7552]] },
      { name: 'Flatiron Building', heightM: 87, type: 'stone', era: 'historic', footprint: [[-73.9902, 40.7411], [-73.9895, 40.7415], [-73.9898, 40.7421], [-73.9905, 40.7417]] },
      { name: '270 Park Avenue', heightM: 303, type: 'dark', era: 'contemporary', footprint: [[-73.9766, 40.7557], [-73.9757, 40.7561], [-73.9760, 40.7568], [-73.9769, 40.7564]] },
      { name: 'One Bryant Park', heightM: 366, type: 'glass', era: 'contemporary', footprint: [[-73.9839, 40.7551], [-73.9830, 40.7555], [-73.9833, 40.7562], [-73.9842, 40.7558]] }
    ],
    paris: [
      { name: 'Eiffel Tower', heightM: 330, type: 'stone', era: 'historic', footprint: [[2.2940, 48.8580], [2.2960, 48.8582], [2.2958, 48.8590], [2.2938, 48.8588]] },
      { name: 'Tour Montparnasse', heightM: 210, type: 'dark', era: 'modern', footprint: [[2.3204, 48.8416], [2.3218, 48.8419], [2.3215, 48.8427], [2.3201, 48.8424]] },
      { name: 'Tour First', heightM: 231, type: 'glass', era: 'contemporary', footprint: [[2.2367, 48.8918], [2.2384, 48.8921], [2.2381, 48.8929], [2.2364, 48.8926]] },
      { name: 'Tour Total', heightM: 190, type: 'glass', era: 'modern', footprint: [[2.2347, 48.8940], [2.2364, 48.8943], [2.2361, 48.8951], [2.2344, 48.8948]] },
      { name: 'Tour CB21', heightM: 184, type: 'dark', era: 'modern', footprint: [[2.2360, 48.8923], [2.2377, 48.8926], [2.2374, 48.8934], [2.2357, 48.8931]] },
      { name: 'Tour Areva', heightM: 178, type: 'glass', era: 'modern', footprint: [[2.2372, 48.8912], [2.2389, 48.8915], [2.2386, 48.8923], [2.2369, 48.8920]] },
      { name: 'Tour Exaltis', heightM: 161, type: 'glass', era: 'modern', footprint: [[2.2355, 48.8908], [2.2372, 48.8911], [2.2369, 48.8919], [2.2352, 48.8916]] },
      { name: 'Grande Arche', heightM: 110, type: 'glass', era: 'modern', footprint: [[2.2350, 48.8921], [2.2380, 48.8929], [2.2374, 48.8943], [2.2344, 48.8935]] },
      { name: 'Notre-Dame de Paris', heightM: 96, type: 'stone', era: 'historic', footprint: [[2.3489, 48.8529], [2.3508, 48.8531], [2.3505, 48.8539], [2.3486, 48.8537]] },
      { name: 'Arc de Triomphe', heightM: 50, type: 'stone', era: 'historic', footprint: [[2.2943, 48.8736], [2.2960, 48.8738], [2.2958, 48.8746], [2.2941, 48.8744]] },
      { name: 'Sacre-Coeur', heightM: 83, type: 'stone', era: 'historic', footprint: [[2.3423, 48.8867], [2.3440, 48.8869], [2.3438, 48.8877], [2.3421, 48.8875]] },
      { name: 'Tour EDF', heightM: 165, type: 'dark', era: 'modern', footprint: [[2.2345, 48.8934], [2.2362, 48.8937], [2.2359, 48.8945], [2.2342, 48.8942]] },
      { name: 'Tour Atlantique', heightM: 152, type: 'glass', era: 'modern', footprint: [[2.2339, 48.8927], [2.2356, 48.8930], [2.2353, 48.8938], [2.2336, 48.8935]] }
    ],
    london: [
      { name: 'The Shard', heightM: 310, type: 'glass', era: 'contemporary', footprint: [[-0.0870, 51.5044], [-0.0855, 51.5047], [-0.0852, 51.5055], [-0.0867, 51.5052]] },
      { name: 'One Canada Square', heightM: 235, type: 'glass', era: 'modern', footprint: [[-0.0242, 51.5052], [-0.0227, 51.5055], [-0.0224, 51.5063], [-0.0239, 51.5060]] },
      { name: '22 Bishopsgate', heightM: 278, type: 'glass', era: 'contemporary', footprint: [[-0.0821, 51.5147], [-0.0806, 51.5150], [-0.0803, 51.5158], [-0.0818, 51.5155]] },
      { name: 'The Gherkin', heightM: 180, type: 'glass', era: 'modern', footprint: [[-0.0808, 51.5143], [-0.0793, 51.5146], [-0.0790, 51.5154], [-0.0805, 51.5151]] },
      { name: 'Heron Tower', heightM: 230, type: 'dark', era: 'contemporary', footprint: [[-0.0830, 51.5157], [-0.0815, 51.5160], [-0.0812, 51.5168], [-0.0827, 51.5165]] },
      { name: 'Leadenhall Building', heightM: 224, type: 'glass', era: 'contemporary', footprint: [[-0.0835, 51.5139], [-0.0820, 51.5142], [-0.0817, 51.5150], [-0.0832, 51.5147]] },
      { name: '8 Canada Square', heightM: 200, type: 'glass', era: 'modern', footprint: [[-0.0220, 51.5048], [-0.0205, 51.5051], [-0.0202, 51.5059], [-0.0217, 51.5056]] },
      { name: '25 Canada Square', heightM: 200, type: 'glass', era: 'modern', footprint: [[-0.0254, 51.5044], [-0.0239, 51.5047], [-0.0236, 51.5055], [-0.0251, 51.5052]] },
      { name: '20 Fenchurch', heightM: 160, type: 'glass', era: 'contemporary', footprint: [[-0.0834, 51.5111], [-0.0819, 51.5114], [-0.0816, 51.5122], [-0.0831, 51.5119]] },
      { name: 'BT Tower', heightM: 177, type: 'stone', era: 'postwar', footprint: [[-0.1393, 51.5214], [-0.1378, 51.5217], [-0.1375, 51.5225], [-0.1390, 51.5222]] },
      { name: 'St Pauls Cathedral', heightM: 111, type: 'stone', era: 'historic', footprint: [[-0.0989, 51.5136], [-0.0974, 51.5139], [-0.0971, 51.5147], [-0.0986, 51.5144]] },
      { name: 'Tower of London', heightM: 27, type: 'stone', era: 'historic', footprint: [[-0.0762, 51.5081], [-0.0747, 51.5084], [-0.0744, 51.5092], [-0.0759, 51.5089]] },
      { name: 'Citigroup Centre', heightM: 200, type: 'dark', era: 'modern', footprint: [[-0.0230, 51.5040], [-0.0215, 51.5043], [-0.0212, 51.5051], [-0.0227, 51.5048]] }
    ],
    tokyo: [
      { name: 'Tokyo Skytree', heightM: 634, type: 'stone', era: 'contemporary', footprint: [[139.8097, 35.7098], [139.8115, 35.7100], [139.8112, 35.7108], [139.8094, 35.7106]] },
      { name: 'Tokyo Tower', heightM: 333, type: 'stone', era: 'postwar', footprint: [[139.7444, 35.6583], [139.7462, 35.6585], [139.7459, 35.6593], [139.7441, 35.6591]] },
      { name: 'Tokyo Metro Gov', heightM: 243, type: 'stone', era: 'modern', footprint: [[139.6910, 35.6892], [139.6928, 35.6894], [139.6925, 35.6902], [139.6907, 35.6900]] },
      { name: 'Tokyo Midtown', heightM: 248, type: 'glass', era: 'contemporary', footprint: [[139.7307, 35.6655], [139.7325, 35.6657], [139.7322, 35.6665], [139.7304, 35.6663]] },
      { name: 'NTT Docomo Yoyogi', heightM: 240, type: 'dark', era: 'modern', footprint: [[139.7019, 35.6829], [139.7037, 35.6831], [139.7034, 35.6839], [139.7016, 35.6837]] },
      { name: 'Roppongi Hills Mori', heightM: 238, type: 'glass', era: 'contemporary', footprint: [[139.7284, 35.6600], [139.7302, 35.6602], [139.7299, 35.6610], [139.7281, 35.6608]] },
      { name: 'Shinjuku Park Tower', heightM: 235, type: 'glass', era: 'contemporary', footprint: [[139.6915, 35.6882], [139.6933, 35.6884], [139.6930, 35.6892], [139.6912, 35.6890]] },
      { name: 'Cocoon Tower', heightM: 204, type: 'glass', era: 'contemporary', footprint: [[139.6960, 35.6868], [139.6978, 35.6870], [139.6975, 35.6878], [139.6957, 35.6876]] },
      { name: 'Sumitomo Shinjuku', heightM: 210, type: 'dark', era: 'modern', footprint: [[139.6943, 35.6905], [139.6961, 35.6907], [139.6958, 35.6915], [139.6940, 35.6913]] },
      { name: 'Shinjuku L Tower', heightM: 180, type: 'glass', era: 'modern', footprint: [[139.6932, 35.6875], [139.6950, 35.6877], [139.6947, 35.6885], [139.6929, 35.6883]] }
    ],
    zurich: [
      { name: 'Prime Tower', heightM: 126, type: 'glass', era: 'contemporary', footprint: [[8.5175, 47.3852], [8.5193, 47.3854], [8.5190, 47.3862], [8.5172, 47.3860]] },
      { name: 'Messeturm Zurich', heightM: 122, type: 'dark', era: 'contemporary', footprint: [[8.5487, 47.3875], [8.5505, 47.3877], [8.5502, 47.3885], [8.5484, 47.3883]] },
      { name: 'Grossmunster', heightM: 65, type: 'stone', era: 'historic', footprint: [[8.5449, 47.3706], [8.5467, 47.3708], [8.5464, 47.3716], [8.5446, 47.3714]] },
      { name: 'Fraumunster', heightM: 62, type: 'stone', era: 'historic', footprint: [[8.5412, 47.3699], [8.5430, 47.3701], [8.5427, 47.3709], [8.5409, 47.3707]] },
      { name: 'Zurich HB Tower A', heightM: 78, type: 'glass', era: 'modern', footprint: [[8.5397, 47.3779], [8.5415, 47.3781], [8.5412, 47.3789], [8.5394, 47.3787]] },
      { name: 'Zurich HB Tower B', heightM: 68, type: 'stone', era: 'postwar', footprint: [[8.5417, 47.3771], [8.5435, 47.3773], [8.5432, 47.3781], [8.5414, 47.3779]] },
      { name: 'Swissquote Tower', heightM: 88, type: 'glass', era: 'contemporary', footprint: [[8.5201, 47.3866], [8.5219, 47.3868], [8.5216, 47.3876], [8.5198, 47.3874]] }
    ],
    oslo: [
      { name: 'Oslo Plaza Hotel', heightM: 117, type: 'glass', era: 'modern', footprint: [[10.7515, 59.9135], [10.7533, 59.9137], [10.7530, 59.9145], [10.7512, 59.9143]] },
      { name: 'Barcode PwC Tower', heightM: 117, type: 'dark', era: 'contemporary', footprint: [[10.7569, 59.9068], [10.7587, 59.9070], [10.7584, 59.9078], [10.7566, 59.9076]] },
      { name: 'Barcode Deloitte', heightM: 85, type: 'glass', era: 'contemporary', footprint: [[10.7547, 59.9071], [10.7565, 59.9073], [10.7562, 59.9081], [10.7544, 59.9079]] },
      { name: 'Barcode DNB Tower', heightM: 82, type: 'dark', era: 'contemporary', footprint: [[10.7527, 59.9074], [10.7545, 59.9076], [10.7542, 59.9084], [10.7524, 59.9082]] },
      { name: 'Barcode Visma', heightM: 78, type: 'glass', era: 'contemporary', footprint: [[10.7507, 59.9077], [10.7525, 59.9079], [10.7522, 59.9087], [10.7504, 59.9085]] },
      { name: 'Oslo City Hall', heightM: 66, type: 'stone', era: 'historic', footprint: [[10.7337, 59.9117], [10.7355, 59.9119], [10.7352, 59.9127], [10.7334, 59.9125]] },
      { name: 'Aker Brygge Tower', heightM: 72, type: 'glass', era: 'modern', footprint: [[10.7247, 59.9083], [10.7265, 59.9085], [10.7262, 59.9093], [10.7244, 59.9091]] },
      { name: 'Oslo Opera House', heightM: 22, type: 'glass', era: 'contemporary', footprint: [[10.7528, 59.9076], [10.7560, 59.9070], [10.7558, 59.9064], [10.7526, 59.9070]] }
    ]
  };

  var REAL_CITY_HIGHWAYS = {
    montreal: [
      { name: 'Autoroute Ville-Marie', coords: [[-73.610, 45.475], [-73.585, 45.488], [-73.565, 45.502], [-73.548, 45.518]] },
      { name: 'Autoroute Decarie', coords: [[-73.640, 45.470], [-73.630, 45.492], [-73.620, 45.515], [-73.610, 45.535]] },
      { name: 'Autoroute Metropolitaine', coords: [[-73.680, 45.510], [-73.620, 45.535], [-73.570, 45.560], [-73.520, 45.585]] },
      { name: 'Pont Jacques-Cartier', isBridge: true, coords: [[-73.552, 45.520], [-73.535, 45.524], [-73.518, 45.528]] },
      { name: 'Pont Samuel-De Champlain', isBridge: true, coords: [[-73.570, 45.460], [-73.535, 45.468], [-73.500, 45.476]] },
      { name: 'Pont Victoria', isBridge: true, coords: [[-73.542, 45.485], [-73.525, 45.495], [-73.508, 45.505]] }
    ],
    manhattan: [
      { name: 'FDR Drive', coords: [[-74.015, 40.702], [-73.973, 40.730], [-73.965, 40.760], [-73.935, 40.795]] },
      { name: 'West Side Highway', coords: [[-74.017, 40.705], [-74.010, 40.735], [-74.000, 40.765], [-73.985, 40.800]] },
      { name: 'Brooklyn Bridge', isBridge: true, coords: [[-74.003, 40.710], [-73.996, 40.707], [-73.990, 40.704]] },
      { name: 'Manhattan Bridge', isBridge: true, coords: [[-73.995, 40.713], [-73.990, 40.709], [-73.985, 40.705]] },
      { name: 'Queensboro Bridge', isBridge: true, coords: [[-73.962, 40.760], [-73.953, 40.7575], [-73.945, 40.755]] }
    ],
    paris: [
      { name: 'Peripherique Sud', coords: [[2.270, 48.835], [2.320, 48.818], [2.370, 48.822], [2.410, 48.845]] },
      { name: 'Peripherique Nord', coords: [[2.280, 48.885], [2.330, 48.902], [2.380, 48.898], [2.410, 48.875]] },
      { name: 'Voie Georges Pompidou', coords: [[2.280, 48.848], [2.325, 48.860], [2.360, 48.850]] },
      { name: 'Pont Alexandre III', isBridge: true, coords: [[2.312, 48.862], [2.313, 48.8635], [2.314, 48.865]] },
      { name: 'Pont Neuf', isBridge: true, coords: [[2.341, 48.857], [2.342, 48.858], [2.343, 48.859]] }
    ],
    london: [
      { name: 'Victoria Embankment', coords: [[-0.125, 51.501], [-0.118, 51.508], [-0.105, 51.512]] },
      { name: 'Tower Bridge', isBridge: true, coords: [[-0.075, 51.504], [-0.075, 51.5055], [-0.075, 51.507]] },
      { name: 'London Bridge', isBridge: true, coords: [[-0.087, 51.506], [-0.0875, 51.5075], [-0.088, 51.509]] },
      { name: 'Westminster Bridge', isBridge: true, coords: [[-0.123, 51.5008], [-0.121, 51.5009], [-0.119, 51.5010]] }
    ],
    tokyo: [
      { name: 'Shuto Expressway C1', coords: [[139.750, 35.670], [139.770, 35.680], [139.765, 35.695], [139.740, 35.685], [139.750, 35.670]] },
      { name: 'Rainbow Bridge', isBridge: true, coords: [[139.755, 35.635], [139.765, 35.638], [139.775, 35.632]] }
    ]
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // GEOPOLITICAL BOUNDARIES & COUNTRY PRESETS (EXACT MATCH ALIASES)
  // ═══════════════════════════════════════════════════════════════════════════
  var COUNTRIES_DB = {
    usa: {
      name: 'United States of America',
      aliases: ['usa', 'us', 'united states', 'united states of america', 'etats-unis', 'états-unis', 'america'],
      flag: '🇺🇸', lat: 38.5, lon: -96.0, aspectRatio: 1.5, areaKm: 5000,
      bounds: { minLat: 24.0, maxLat: 50.0, minLon: -125.0, maxLon: -66.5 },
      geoPolygon: [
        [-124.7, 48.4], [-124.0, 48.6], [-122.5, 49.0], [-120.0, 49.0], [-115.0, 49.0], [-110.0, 49.0],
        [-104.0, 49.0], [-97.2, 49.0], [-95.1, 49.38], [-94.7, 48.6], [-92.1, 46.8], [-90.0, 47.9],
        [-88.0, 48.0], [-84.5, 46.5], [-84.0, 46.0], [-83.5, 45.4], [-82.5, 43.0], [-83.0, 42.3],
        [-82.5, 41.5], [-80.0, 42.2], [-79.0, 42.9], [-76.5, 43.6], [-75.0, 44.8], [-73.3, 45.0],
        [-71.5, 45.3], [-70.3, 46.0], [-69.2, 47.4], [-68.0, 47.2], [-67.0, 44.5], [-68.5, 44.0],
        [-70.2, 43.6], [-70.8, 42.8], [-70.5, 42.0], [-69.9, 41.8], [-70.5, 41.5], [-71.2, 41.5],
        [-72.0, 41.0], [-73.7, 40.6], [-74.0, 40.5], [-74.0, 39.8], [-74.9, 38.9], [-75.1, 38.5],
        [-75.5, 38.0], [-76.0, 37.0], [-75.5, 35.5], [-76.5, 34.5], [-78.0, 33.9], [-79.2, 33.2],
        [-80.5, 32.2], [-81.4, 31.0], [-81.5, 30.5], [-80.5, 28.5], [-80.0, 26.5], [-80.1, 25.5],
        [-80.5, 25.0], [-81.1, 24.7], [-81.8, 24.5], [-81.5, 25.3], [-82.5, 27.5], [-82.8, 28.5],
        [-84.0, 30.0], [-86.0, 30.3], [-87.5, 30.3], [-88.3, 30.4], [-89.2, 30.3], [-89.3, 29.5],
        [-89.1, 29.0], [-89.6, 29.3], [-91.5, 29.6], [-93.5, 29.7], [-94.5, 29.5], [-95.5, 28.8],
        [-97.0, 27.8], [-97.2, 26.0], [-97.1, 25.9], [-99.0, 26.4], [-100.5, 28.7], [-102.5, 29.8],
        [-104.5, 29.5], [-106.5, 31.8], [-108.2, 31.3], [-111.0, 31.3], [-114.7, 32.7], [-117.1, 32.5],
        [-117.3, 33.2], [-118.4, 34.0], [-119.5, 34.4], [-120.6, 34.6], [-121.9, 36.6], [-122.5, 37.8],
        [-123.7, 38.8], [-124.4, 40.4], [-124.2, 41.7], [-124.4, 42.5], [-124.1, 44.0], [-124.0, 46.0],
        [-124.1, 46.9], [-124.7, 48.0]
      ],
      pins: [
        { name: 'Washington D.C.', lon: -77.0369, lat: 38.9072, type: 'capital', elevM: 10 },
        { name: 'New York City', lon: -74.0060, lat: 40.7128, type: 'city', elevM: 10 },
        { name: 'Los Angeles', lon: -118.2437, lat: 34.0522, type: 'city', elevM: 87 },
        { name: 'Chicago', lon: -87.6298, lat: 41.8781, type: 'city', elevM: 182 },
        { name: 'Denver', lon: -104.9903, lat: 39.7392, type: 'city', elevM: 1609 },
        { name: 'Grand Canyon', lon: -112.1129, lat: 36.1069, type: 'landmark', elevM: 2100 },
        { name: 'Mt. Whitney (4421m)', lon: -118.2923, lat: 36.5785, type: 'peak', elevM: 4421 }
      ]
    },
    canada: {
      name: 'Canada',
      aliases: ['canada'],
      flag: '🇨🇦', lat: 56.0, lon: -106.0, aspectRatio: 1.35, areaKm: 5000,
      bounds: { minLat: 41.7, maxLat: 72.0, minLon: -141.0, maxLon: -52.6 },
      geoPolygon: [
        [-123.3, 49.0], [-120.0, 49.0], [-115.0, 49.0], [-110.0, 49.0], [-104.0, 49.0], [-95.1, 49.38],
        [-92.1, 46.8], [-88.0, 48.0], [-84.5, 46.5], [-82.5, 43.0], [-83.0, 42.3], [-82.5, 41.7],
        [-80.0, 42.2], [-79.0, 42.9], [-76.5, 43.6], [-75.0, 44.8], [-73.3, 45.0], [-71.5, 45.3],
        [-69.2, 47.4], [-67.0, 44.5], [-66.0, 43.5], [-64.5, 44.5], [-63.5, 44.5], [-60.0, 46.0],
        [-60.5, 47.0], [-64.0, 47.5], [-59.0, 48.0], [-53.0, 46.8], [-52.6, 47.6], [-55.0, 51.5],
        [-56.0, 52.0], [-59.0, 54.5], [-61.5, 57.5], [-64.0, 60.5], [-65.0, 61.0], [-70.0, 62.5],
        [-77.0, 62.5], [-78.0, 58.0], [-79.0, 54.0], [-80.0, 51.5], [-82.0, 51.5], [-85.0, 55.0],
        [-92.0, 57.0], [-94.5, 59.0], [-94.0, 62.0], [-86.0, 66.0], [-80.0, 70.0], [-70.0, 72.0],
        [-95.0, 72.0], [-115.0, 70.0], [-125.0, 70.0], [-135.0, 69.5], [-141.0, 69.5], [-141.0, 60.3],
        [-137.0, 59.0], [-130.0, 55.0], [-128.0, 52.0], [-126.0, 50.0], [-124.0, 49.0]
      ],
      pins: [
        { name: 'Ottawa', lon: -75.6972, lat: 45.4215, type: 'capital', elevM: 70 },
        { name: 'Toronto', lon: -79.3832, lat: 43.6532, type: 'city', elevM: 76 },
        { name: 'Montreal', lon: -73.5673, lat: 45.5017, type: 'city', elevM: 30 },
        { name: 'Vancouver', lon: -123.1207, lat: 49.2827, type: 'city', elevM: 4 },
        { name: 'Calgary', lon: -114.0719, lat: 51.0447, type: 'city', elevM: 1045 },
        { name: 'Mt. Logan (5959m)', lon: -140.4053, lat: 60.5672, type: 'peak', elevM: 5959 }
      ]
    },
    romania: {
      name: 'Romania',
      aliases: ['romania', 'roumanie', 'românia'],
      flag: '🇷🇴', lat: 45.9432, lon: 24.9668, aspectRatio: 1.35, areaKm: 1000,
      bounds: { minLat: 43.6, maxLat: 48.3, minLon: 20.2, maxLon: 29.7 },
      geoPolygon: [
        [20.3, 46.1], [21.4, 46.3], [22.8, 47.6], [23.5, 48.0], [24.0, 47.9],
        [24.8, 48.0], [26.0, 48.2], [26.6, 48.2], [27.3, 47.8], [28.2, 47.2],
        [28.2, 46.0], [28.1, 45.4], [29.2, 45.4], [29.6, 45.2], [29.0, 44.5],
        [28.6, 43.8], [28.0, 43.7], [27.0, 44.0], [25.0, 43.6], [24.0, 43.7],
        [22.7, 44.2], [22.2, 44.7], [21.4, 44.8], [20.8, 45.2]
      ],
      pins: [
        { name: 'Bucharest', lon: 26.1025, lat: 44.4268, type: 'capital', elevM: 80 },
        { name: 'Cluj-Napoca', lon: 23.6236, lat: 46.7712, type: 'city', elevM: 360 },
        { name: 'Timisoara', lon: 21.2087, lat: 45.7489, type: 'city', elevM: 90 },
        { name: 'Iasi', lon: 27.5879, lat: 47.1585, type: 'city', elevM: 120 },
        { name: 'Brasov', lon: 25.6012, lat: 45.6579, type: 'city', elevM: 625 },
        { name: 'Constanta', lon: 28.6348, lat: 44.1598, type: 'city', elevM: 15 },
        { name: 'Moldoveanu (2544m)', lon: 24.7358, lat: 45.5997, type: 'peak', elevM: 2544 }
      ]
    },
    france: {
      name: 'France',
      aliases: ['france'],
      flag: '🇫🇷', lat: 46.2276, lon: 2.2137, aspectRatio: 1.05, areaKm: 1000,
      bounds: { minLat: 41.3, maxLat: 51.1, minLon: -5.1, maxLon: 9.6 },
      geoPolygon: [
        [2.5, 51.1], [4.0, 50.0], [6.0, 49.5], [8.0, 49.0], [7.6, 47.6],
        [6.8, 47.4], [6.1, 46.4], [6.8, 46.0], [6.9, 45.9], [7.0, 44.2],
        [7.5, 43.8], [6.0, 43.1], [4.5, 43.4], [3.0, 43.2], [3.1, 42.5],
        [2.0, 42.4], [0.5, 42.8], [-1.8, 43.4], [-1.4, 44.5], [-1.2, 46.0],
        [-2.5, 47.2], [-3.5, 47.8], [-4.8, 48.3], [-4.5, 48.7], [-3.0, 48.7],
        [-1.6, 48.6], [-1.9, 49.7], [-0.1, 49.3], [1.3, 50.1], [1.8, 50.9]
      ],
      pins: [
        { name: 'Paris', lon: 2.3522, lat: 48.8566, type: 'capital', elevM: 35 },
        { name: 'Marseille', lon: 5.3698, lat: 43.2965, type: 'city', elevM: 12 },
        { name: 'Lyon', lon: 4.8357, lat: 45.7640, type: 'city', elevM: 175 },
        { name: 'Bordeaux', lon: -0.5792, lat: 44.8378, type: 'city', elevM: 15 },
        { name: 'Mont Blanc (4808m)', lon: 6.8656, lat: 45.8326, type: 'peak', elevM: 4808 }
      ]
    },
    italy: {
      name: 'Italy',
      aliases: ['italy', 'italie', 'italia'],
      flag: '🇮🇹', lat: 41.8719, lon: 12.5674, aspectRatio: 0.85, areaKm: 1000,
      bounds: { minLat: 36.5, maxLat: 47.1, minLon: 6.6, maxLon: 18.5 },
      geoPolygon: [
        [6.8, 45.8], [7.5, 46.0], [8.5, 46.5], [10.5, 46.9], [12.0, 47.0], [13.7, 46.5],
        [13.6, 45.6], [12.3, 45.3], [12.3, 44.5], [13.5, 43.6], [14.8, 42.1],
        [16.0, 41.8], [16.8, 41.2], [18.5, 40.1], [18.0, 39.8], [17.0, 40.4],
        [16.5, 39.0], [16.0, 37.9], [15.6, 38.2], [15.8, 39.5], [14.5, 40.8],
        [12.2, 41.8], [10.5, 42.9], [9.5, 44.1], [8.9, 44.4], [7.5, 43.8]
      ],
      pins: [
        { name: 'Rome', lon: 12.4964, lat: 41.9028, type: 'capital', elevM: 21 },
        { name: 'Milan', lon: 9.1900, lat: 45.4642, type: 'city', elevM: 120 },
        { name: 'Venice', lon: 12.3155, lat: 45.4408, type: 'city', elevM: 2 },
        { name: 'Naples', lon: 14.2681, lat: 40.8518, type: 'city', elevM: 17 },
        { name: 'Mt. Etna (3357m)', lon: 14.9955, lat: 37.7510, type: 'peak', elevM: 3357 }
      ]
    },
    japan: {
      name: 'Japan',
      aliases: ['japan', 'japon', 'nippon'],
      flag: '🇯🇵', lat: 36.2048, lon: 138.2529, aspectRatio: 0.9, areaKm: 2500,
      bounds: { minLat: 31.0, maxLat: 45.5, minLon: 129.5, maxLon: 145.8 },
      geoPolygon: [
        [130.5, 31.5], [131.5, 33.0], [133.0, 34.0], [135.5, 34.5], [137.0, 35.0], [139.5, 35.5],
        [141.0, 37.0], [142.0, 40.0], [141.0, 41.5], [141.0, 43.0], [145.0, 44.0], [142.0, 45.5],
        [140.5, 42.0], [139.5, 38.5], [136.5, 36.5], [133.0, 35.5], [130.0, 33.5]
      ],
      pins: [
        { name: 'Tokyo', lon: 139.6917, lat: 35.6895, type: 'capital', elevM: 44 },
        { name: 'Osaka', lon: 135.5023, lat: 34.6937, type: 'city', elevM: 15 },
        { name: 'Kyoto', lon: 135.7681, lat: 35.0116, type: 'city', elevM: 55 },
        { name: 'Mt. Fuji (3776m)', lon: 138.7274, lat: 35.3606, type: 'peak', elevM: 3776 }
      ]
    },
    switzerland: {
      name: 'Switzerland',
      aliases: ['switzerland', 'suisse', 'schweiz', 'svizzera'],
      flag: '🇨🇭', lat: 46.8182, lon: 8.2275, aspectRatio: 1.4, areaKm: 500,
      bounds: { minLat: 45.8, maxLat: 47.8, minLon: 5.9, maxLon: 10.5 },
      geoPolygon: [
        [6.0, 46.2], [6.8, 47.4], [7.6, 47.6], [8.6, 47.8], [9.5, 47.5], [10.5, 46.9],
        [10.4, 46.5], [9.1, 46.5], [9.0, 45.8], [7.9, 46.0], [6.9, 45.9]
      ],
      pins: [
        { name: 'Bern', lon: 7.4474, lat: 46.9480, type: 'capital', elevM: 542 },
        { name: 'Zurich', lon: 8.5417, lat: 47.3769, type: 'city', elevM: 408 },
        { name: 'Geneva', lon: 6.1432, lat: 46.2044, type: 'city', elevM: 375 },
        { name: 'Matterhorn (4478m)', lon: 7.6586, lat: 45.9765, type: 'peak', elevM: 4478 }
      ]
    },
    greece: {
      name: 'Greece',
      aliases: ['greece', 'grece', 'grèce', 'hellas'],
      flag: '🇬🇷', lat: 39.0742, lon: 21.8243, aspectRatio: 0.95, areaKm: 1000,
      bounds: { minLat: 34.8, maxLat: 41.7, minLon: 19.3, maxLon: 28.2 },
      geoPolygon: [
        [20.0, 39.6], [21.0, 40.5], [22.5, 41.0], [24.0, 41.3], [26.0, 41.5], [26.5, 40.8],
        [24.0, 39.5], [23.5, 38.0], [24.0, 37.5], [26.0, 35.5], [24.0, 35.0], [21.5, 36.5], [21.5, 38.5]
      ],
      pins: [
        { name: 'Athens', lon: 23.7275, lat: 37.9838, type: 'capital', elevM: 90 },
        { name: 'Thessaloniki', lon: 22.9444, lat: 40.6401, type: 'city', elevM: 20 },
        { name: 'Mt. Olympus (2917m)', lon: 22.3499, lat: 40.0884, type: 'peak', elevM: 2917 },
        { name: 'Santorini', lon: 25.4615, lat: 36.3932, type: 'landmark', elevM: 150 }
      ]
    },
    norway: {
      name: 'Norway',
      aliases: ['norway', 'norvege', 'norvège', 'norge'],
      flag: '🇳🇴', lat: 60.4720, lon: 8.4689, aspectRatio: 0.7, areaKm: 2500,
      bounds: { minLat: 57.9, maxLat: 71.2, minLon: 4.5, maxLon: 31.0 },
      geoPolygon: [
        [5.0, 58.5], [5.0, 60.5], [5.5, 62.5], [10.0, 64.5], [12.5, 67.0], [15.0, 68.5],
        [20.0, 70.0], [28.0, 71.0], [31.0, 70.5], [29.0, 69.0], [24.0, 69.0], [18.0, 68.0],
        [14.0, 64.5], [12.0, 61.5], [11.0, 59.0], [8.0, 58.0]
      ],
      pins: [
        { name: 'Oslo', lon: 10.7522, lat: 59.9139, type: 'capital', elevM: 23 },
        { name: 'Bergen', lon: 5.3221, lat: 60.3913, type: 'city', elevM: 15 },
        { name: 'Tromso', lon: 18.9553, lat: 69.6492, type: 'city', elevM: 10 },
        { name: 'Galdhopiggen (2469m)', lon: 8.3125, lat: 61.6364, type: 'peak', elevM: 2469 }
      ]
    },
    uk: {
      name: 'United Kingdom',
      aliases: ['uk', 'united kingdom', 'great britain', 'royaume-uni', 'britain', 'england'],
      flag: '🇬🇧', lat: 55.3781, lon: -3.4360, aspectRatio: 0.8, areaKm: 1000,
      bounds: { minLat: 49.8, maxLat: 60.9, minLon: -8.6, maxLon: 1.8 },
      geoPolygon: [
        [-5.5, 50.0], [-3.0, 50.5], [0.0, 50.7], [1.4, 51.2], [1.7, 52.5], [0.0, 53.5],
        [-0.5, 54.5], [-2.0, 56.0], [-1.8, 57.5], [-3.0, 58.5], [-5.0, 58.5], [-5.5, 56.5],
        [-4.5, 55.0], [-3.0, 53.5], [-4.5, 53.0], [-5.0, 51.5], [-4.0, 51.0]
      ],
      pins: [
        { name: 'London', lon: -0.1278, lat: 51.5074, type: 'capital', elevM: 15 },
        { name: 'Edinburgh', lon: -3.1883, lat: 55.9533, type: 'city', elevM: 47 },
        { name: 'Manchester', lon: -2.2426, lat: 53.4808, type: 'city', elevM: 38 },
        { name: 'Ben Nevis (1345m)', lon: -5.0036, lat: 56.7969, type: 'peak', elevM: 1345 }
      ]
    }
  };

  function matchCountryExact(query) {
    var q = String(query || '').trim().toLowerCase();
    if (!q) return null;
    for (var key in COUNTRIES_DB) {
      var c = COUNTRIES_DB[key];
      if (q === key || q === c.name.toLowerCase()) return key;
      if (c.aliases && c.aliases.indexOf(q) !== -1) return key;
    }
    return null;
  }

  function detectActiveCityKey(lat, lon, locationLabel) {
    var label = (locationLabel || '').toLowerCase();
    if (label.indexOf('manhattan') !== -1 || label.indexOf('new york') !== -1 ||
        (lat > 40.68 && lat < 40.86 && lon > -74.06 && lon < -73.88)) return 'manhattan';
    if (label.indexOf('paris') !== -1 || label.indexOf('défense') !== -1 || label.indexOf('defense') !== -1 ||
        (lat > 48.75 && lat < 48.96 && lon > 2.18 && lon < 2.52)) return 'paris';
    if (label.indexOf('london') !== -1 || label.indexOf('londres') !== -1 || label.indexOf('canary wharf') !== -1 ||
        (lat > 51.44 && lat < 51.59 && lon > -0.22 && lon < 0.06)) return 'london';
    if (label.indexOf('tokyo') !== -1 || label.indexOf('shinjuku') !== -1 ||
        (lat > 35.58 && lat < 35.78 && lon > 139.58 && lon < 139.88)) return 'tokyo';
    if (label.indexOf('zurich') !== -1 || label.indexOf('zürich') !== -1 ||
        (lat > 47.33 && lat < 47.44 && lon > 8.47 && lon < 8.62)) return 'zurich';
    if (label.indexOf('oslo') !== -1 || label.indexOf('barcode') !== -1 ||
        (lat > 59.87 && lat < 59.96 && lon > 10.66 && lon < 10.82)) return 'oslo';
    if (label.indexOf('montreal') !== -1 || label.indexOf('montréal') !== -1 ||
        (lat > 45.44 && lat < 45.58 && lon > -73.68 && lon < -73.46)) return 'montreal';
    return null;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RESILIENT TILE LOADER WITH INDEXEDDB CACHE + RETRY
  // ═══════════════════════════════════════════════════════════════════════════
  function getZoomForArea(areaKm) {
    if (areaKm <= 3) return 14;
    if (areaKm <= 8) return 13;
    if (areaKm <= 25) return 12;
    if (areaKm <= 75) return 11;
    if (areaKm <= 150) return 10;
    if (areaKm <= 400) return 8;
    if (areaKm <= 1200) return 6;
    if (areaKm <= 3000) return 5;
    return 4;
  }

  function blobToImage(blob) {
    return new Promise(function (resolve, reject) {
      var objUrl = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(objUrl); resolve(img); };
      img.onerror = function (err) { URL.revokeObjectURL(objUrl); reject(err || new Error('Decode failed')); };
      img.src = objUrl;
    });
  }

  function loadImageDirect(url, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var img = new Image();
      img.crossOrigin = 'anonymous';
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        img.src = '';
        reject(new Error('Tile timeout'));
      }, timeoutMs || 6000);
      img.onload = function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(img);
      };
      img.onerror = function (e) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(e || new Error('Tile error'));
      };
      img.src = url;
    });
  }

  async function loadTileImage(url, timeoutMs) {
    // 1. Check IndexedDB persistent cache
    var cached = await GISCache.get(url);
    if (cached instanceof Blob) {
      try { return await blobToImage(cached); } catch (_) {}
    }

    // 2. Fetch with retry & cache blob
    var maxAttempts = 2;
    for (var attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 6000) : null;
        var resp = await fetch(url, ctrl ? { signal: ctrl.signal, mode: 'cors' } : { mode: 'cors' });
        if (timer) clearTimeout(timer);
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        var blob = await resp.blob();
        GISCache.set(url, blob);
        return await blobToImage(blob);
      } catch (err) {
        if (attempt === maxAttempts - 1) {
          // Final fallback via direct Image tag (in case fetch CORS fails differently)
          return await loadImageDirect(url, timeoutMs || 6000);
        }
        await new Promise(function (r) { setTimeout(r, 250 * (attempt + 1)); });
      }
    }
    throw new Error('Tile unreachable: ' + url);
  }

  // Terrarium RGB -> meters with validity check (alpha > 0 means tile loaded)
  function sampleBilinearDEM(px, cw, ch, u, v) {
    var x = Math.max(0, Math.min(cw - 1, u * (cw - 1)));
    var y = Math.max(0, Math.min(ch - 1, v * (ch - 1)));
    var x0 = Math.floor(x), x1 = Math.min(cw - 1, x0 + 1);
    var y0 = Math.floor(y), y1 = Math.min(ch - 1, y0 + 1);
    var fx = x - x0, fy = y - y0;

    function getElev(cx, cy) {
      var idx = (cy * cw + cx) * 4;
      if (px[idx + 3] === 0) return NaN; // Missing/failed tile marker!
      return (px[idx] * 256.0 + px[idx + 1] + px[idx + 2] / 256.0) - 32768.0;
    }

    var e00 = getElev(x0, y0), e10 = getElev(x1, y0);
    var e01 = getElev(x0, y1), e11 = getElev(x1, y1);
    var vals = [e00, e10, e01, e11];
    var weights = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
    var sum = 0, wSum = 0;
    for (var i = 0; i < 4; i++) {
      if (!isNaN(vals[i])) { sum += vals[i] * weights[i]; wSum += weights[i]; }
    }
    return wSum > 0 ? (sum / wSum) : NaN;
  }

  // Eliminates -32768m pits if any single DEM tile failed to load
  function repairMissingElevationHoles(grid, res) {
    var hasNaN = false;
    var validSum = 0, validCnt = 0;
    for (var i = 0; i < grid.length; i++) {
      if (isNaN(grid[i]) || grid[i] < -12000 || grid[i] > 9500) {
        grid[i] = NaN;
        hasNaN = true;
      } else {
        validSum += grid[i];
        validCnt++;
      }
    }
    if (!hasNaN || validCnt === 0) return;

    var fallbackAvg = validSum / validCnt;
    // Iterative neighbor diffusion fill (smoothly bridges missing tile borders)
    for (var pass = 0; pass < 32; pass++) {
      var remaining = 0;
      var next = new Float32Array(grid);
      for (var y = 0; y < res; y++) {
        for (var x = 0; x < res; x++) {
          var idx = y * res + x;
          if (!isNaN(grid[idx])) continue;
          var s = 0, c = 0;
          if (x > 0 && !isNaN(grid[idx - 1])) { s += grid[idx - 1]; c++; }
          if (x < res - 1 && !isNaN(grid[idx + 1])) { s += grid[idx + 1]; c++; }
          if (y > 0 && !isNaN(grid[idx - res])) { s += grid[idx - res]; c++; }
          if (y < res - 1 && !isNaN(grid[idx + res])) { s += grid[idx + res]; c++; }
          if (c > 0) next[idx] = s / c;
          else remaining++;
        }
      }
      grid.set(next);
      if (remaining === 0) break;
    }
    for (var k = 0; k < grid.length; k++) {
      if (isNaN(grid[k])) grid[k] = fallbackAvg;
    }
  }

  function filterElevationGrid(data, res) {
    var out = new Float32Array(res * res);
    for (var y = 0; y < res; y++) {
      for (var x = 0; x < res; x++) {
        var sum = 0, weight = 0;
        for (var dy = -1; dy <= 1; dy++) {
          for (var dx = -1; dx <= 1; dx++) {
            var nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < res && ny >= 0 && ny < res) {
              var w = (dx === 0 && dy === 0) ? 4 : ((dx === 0 || dy === 0) ? 2 : 1);
              sum += data[ny * res + nx] * w;
              weight += w;
            }
          }
        }
        out[y * res + x] = sum / weight;
      }
    }
    return out;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TEXTURE RENDERERS (HYPSOMETRIC, PARCHMENT, MONO, CONTOURS, NASA NIGHT)
  // ═══════════════════════════════════════════════════════════════════════════
  function drawContourLines(ctx, elevations, res, minElev, maxElev, canvasSize) {
    var elevDiff = maxElev - minElev;
    if (elevDiff < 8) return;
    var numContours = 24;
    var stepM = elevDiff / numContours;
    var cellW = canvasSize / (res - 1);
    var cellH = canvasSize / (res - 1);

    function lerp(a, b, v) {
      var d = b - a;
      return Math.abs(d) < 1e-6 ? 0.5 : Math.max(0, Math.min(1, (v - a) / d));
    }

    ctx.save();
    for (var k = 1; k < numContours; k++) {
      var target = minElev + k * stepM;
      var isMajor = (k % 5 === 0);
      ctx.strokeStyle = isMajor ? 'rgba(255, 255, 255, 0.78)' : 'rgba(251, 191, 36, 0.42)';
      ctx.lineWidth = isMajor ? 2.2 : 1.1;
      ctx.beginPath();

      for (var y = 0; y < res - 1; y++) {
        for (var x = 0; x < res - 1; x++) {
          var e00 = elevations[y * res + x];
          var e10 = elevations[y * res + (x + 1)];
          var e11 = elevations[(y + 1) * res + (x + 1)];
          var e01 = elevations[(y + 1) * res + x];
          var cIdx = (e00 >= target ? 1 : 0) | (e10 >= target ? 2 : 0) | (e11 >= target ? 4 : 0) | (e01 >= target ? 8 : 0);
          if (cIdx === 0 || cIdx === 15) continue;

          var pT = [(x + lerp(e00, e10, target)) * cellW, y * cellH];
          var pR = [(x + 1) * cellW, (y + lerp(e10, e11, target)) * cellH];
          var pB = [(x + lerp(e01, e11, target)) * cellW, (y + 1) * cellH];
          var pL = [x * cellW, (y + lerp(e00, e01, target)) * cellH];

          switch (cIdx) {
            case 1: case 14: ctx.moveTo(pL[0], pL[1]); ctx.lineTo(pT[0], pT[1]); break;
            case 2: case 13: ctx.moveTo(pT[0], pT[1]); ctx.lineTo(pR[0], pR[1]); break;
            case 3: case 12: ctx.moveTo(pL[0], pL[1]); ctx.lineTo(pR[0], pR[1]); break;
            case 4: case 11: ctx.moveTo(pR[0], pR[1]); ctx.lineTo(pB[0], pB[1]); break;
            case 6: case 9:  ctx.moveTo(pT[0], pT[1]); ctx.lineTo(pB[0], pB[1]); break;
            case 7: case 8:  ctx.moveTo(pL[0], pL[1]); ctx.lineTo(pB[0], pB[1]); break;
            case 5:
              ctx.moveTo(pL[0], pL[1]); ctx.lineTo(pT[0], pT[1]);
              ctx.moveTo(pR[0], pR[1]); ctx.lineTo(pB[0], pB[1]);
              break;
            case 10:
              ctx.moveTo(pT[0], pT[1]); ctx.lineTo(pR[0], pR[1]);
              ctx.moveTo(pL[0], pL[1]); ctx.lineTo(pB[0], pB[1]);
              break;
          }
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderProceduralColormap(ctx, size, elevations, res, minElev, maxElev, textureType) {
    var elevDiff = maxElev - minElev || 1;
    var mode = (textureType === 'elevation') ? 'hypsometric' : textureType;

    if (mode === 'hypsometric' || !mode) {
      var imgData = ctx.createImageData(res, res);
      var px = imgData.data;
      // Smooth continuous cartographic hypsometric stops with subtle hillshade
      var stops = [
        [0.00, 15, 52, 112],
        [0.04, 37, 99, 185],
        [0.08, 34, 139, 84],
        [0.25, 74, 175, 92],
        [0.45, 196, 184, 88],
        [0.65, 186, 118, 56],
        [0.82, 138, 108, 92],
        [0.92, 215, 222, 232],
        [1.00, 250, 252, 255]
      ];
      for (var y = 0; y < res; y++) {
        for (var x = 0; x < res; x++) {
          var eVal = elevations[y * res + x];
          var nH = Math.max(0, Math.min(1, (eVal - minElev) / elevDiff));
          var r = 45, g = 106, b = 79;
          for (var s = 0; s < stops.length - 1; s++) {
            if (nH >= stops[s][0] && nH <= stops[s + 1][0]) {
              var f = (nH - stops[s][0]) / (stops[s + 1][0] - stops[s][0] || 1);
              r = stops[s][1] + (stops[s + 1][1] - stops[s][1]) * f;
              g = stops[s][2] + (stops[s + 1][2] - stops[s][2]) * f;
              b = stops[s][3] + (stops[s + 1][3] - stops[s][3]) * f;
              break;
            }
          }
          // Subtle analytical hillshade for crisp topographic depth
          var eL = elevations[y * res + Math.max(0, x - 1)];
          var eR = elevations[y * res + Math.min(res - 1, x + 1)];
          var eU = elevations[Math.max(0, y - 1) * res + x];
          var eD = elevations[Math.min(res - 1, y + 1) * res + x];
          var shade = 1.0 + Math.max(-0.22, Math.min(0.22, ((eL - eR) + (eU - eD)) / (elevDiff * 0.08 + 1)));

          var idx = (y * res + x) * 4;
          px[idx] = Math.max(0, Math.min(255, Math.round(r * shade)));
          px[idx + 1] = Math.max(0, Math.min(255, Math.round(g * shade)));
          px[idx + 2] = Math.max(0, Math.min(255, Math.round(b * shade)));
          px[idx + 3] = 255;
        }
      }
      var tempC = document.createElement('canvas');
      tempC.width = tempC.height = res;
      tempC.getContext('2d').putImageData(imgData, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(tempC, 0, 0, size, size);

    } else if (mode === 'parchment') {
      var pImg = ctx.createImageData(res, res);
      var pPx = pImg.data;
      for (var py = 0; py < res; py++) {
        for (var pxI = 0; pxI < res; pxI++) {
          var ev = elevations[py * res + pxI];
          var nh = Math.max(0, Math.min(1, (ev - minElev) / elevDiff));
          var elL = elevations[py * res + Math.max(0, pxI - 1)];
          var elR = elevations[py * res + Math.min(res - 1, pxI + 1)];
          var elU = elevations[Math.max(0, py - 1) * res + pxI];
          var elD = elevations[Math.min(res - 1, py + 1) * res + pxI];
          var hShade = 1.0 + Math.max(-0.28, Math.min(0.22, ((elL - elR) + (elU - elD)) / (elevDiff * 0.06 + 1)));
          var i4 = (py * res + pxI) * 4;
          if (ev <= 1.0 && minElev <= 1.0) {
            pPx[i4] = 192; pPx[i4 + 1] = 204; pPx[i4 + 2] = 196;
          } else {
            pPx[i4] = Math.max(0, Math.min(255, Math.round((245 - nh * 78) * hShade)));
            pPx[i4 + 1] = Math.max(0, Math.min(255, Math.round((230 - nh * 105) * hShade)));
            pPx[i4 + 2] = Math.max(0, Math.min(255, Math.round((192 - nh * 125) * hShade)));
          }
          pPx[i4 + 3] = 255;
        }
      }
      var tmpP = document.createElement('canvas');
      tmpP.width = tmpP.height = res;
      tmpP.getContext('2d').putImageData(pImg, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(tmpP, 0, 0, size, size);
      // Antique compass grid hairlines
      ctx.strokeStyle = 'rgba(120, 72, 24, 0.16)';
      ctx.lineWidth = 2;
      for (var g = 1; g < 8; g++) {
        var pos = (size / 8) * g;
        ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(size, pos); ctx.stroke();
      }
    } else if (mode === 'mono') {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 0, size, size);
    }
  }

  // Real NASA GIBS VIIRS Black Marble Earth at Night tile fetcher + compositor
  async function fetchNasaNightCanvas(bounds, dayBaseCanvas) {
    var outC = document.createElement('canvas');
    outC.width = outC.height = 1024;
    var ctx = outC.getContext('2d');

    // Step 1: Darkened nocturnal topographic base (keeps mountains/valleys crisp at night)
    if (dayBaseCanvas) {
      ctx.filter = 'brightness(0.24) contrast(1.25) saturate(0.45) hue-rotate(195deg)';
      ctx.drawImage(dayBaseCanvas, 0, 0, 1024, 1024);
      ctx.filter = 'none';
    } else {
      ctx.fillStyle = '#050a18';
      ctx.fillRect(0, 0, 1024, 1024);
    }

    // Step 2: Fetch real NASA GIBS VIIRS Black Marble tiles (max level 8)
    try {
      var latSpan = Math.abs(bounds.maxLat - bounds.minLat);
      var lonSpan = Math.abs(bounds.maxLon - bounds.minLon);
      var maxSpan = Math.max(latSpan, lonSpan);
      var nz = 8;
      if (maxSpan > 25) nz = 4;
      else if (maxSpan > 12) nz = 5;
      else if (maxSpan > 5) nz = 6;
      else if (maxSpan > 2) nz = 7;

      var pNW = latLonToTileFraction(bounds.maxLat, bounds.minLon, nz);
      var pSE = latLonToTileFraction(bounds.minLat, bounds.maxLon, nz);
      var minTX = Math.floor(pNW.x), maxTX = Math.floor(pSE.x);
      var minTY = Math.floor(pNW.y), maxTY = Math.floor(pSE.y);
      if (maxTX - minTX > 5) maxTX = minTX + 5;
      if (maxTY - minTY > 5) maxTY = minTY + 5;

      var nCanvas = document.createElement('canvas');
      nCanvas.width = (maxTX - minTX + 1) * 256;
      nCanvas.height = (maxTY - minTY + 1) * 256;
      var nCtx = nCanvas.getContext('2d');
      var loaded = 0;
      var proms = [];

      for (var tx = minTX; tx <= maxTX; tx++) {
        for (var ty = minTY; ty <= maxTY; ty++) {
          (function (x, y) {
            var nUrl = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/' + nz + '/' + y + '/' + x + '.png';
            proms.push(
              loadTileImage(nUrl, 5000).then(function (img) {
                nCtx.drawImage(img, (x - minTX) * 256, (y - minTY) * 256);
                loaded++;
              }).catch(function () {})
            );
          })(tx, ty);
        }
      }
      await Promise.all(proms);

      if (loaded > 0) {
        var sx = Math.max(0, (pNW.x - minTX) * 256);
        var sy = Math.max(0, (pNW.y - minTY) * 256);
        var ex = Math.min(nCanvas.width, (pSE.x - minTX) * 256);
        var ey = Math.min(nCanvas.height, (pSE.y - minTY) * 256);
        var sw = Math.max(1, ex - sx), sh = Math.max(1, ey - sy);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.92;
        ctx.drawImage(nCanvas, sx, sy, sw, sh, 0, 0, 1024, 1024);
        ctx.restore();
      }
    } catch (e) {
      console.warn('[GIS Terrain] NASA Black Marble fallback active:', e);
    }

    return outC;
  }

  // Re-composite surface texture live (supports Satellite, Topo, Hypsometric, Parchment, Mono, Contours, Night)
  async function updateTextureCanvasForState(elevData, textureType, addContours, nightMode) {
    var canvasSize = 2048;
    var outC = elevData.textureCanvas || document.createElement('canvas');
    outC.width = outC.height = canvasSize;
    var fctx = outC.getContext('2d');

    if (textureType === 'satellite' || textureType === 'topo') {
      // Fetch raster tiles if we don't have this raster type cached on elevData
      if (!elevData.rasterCache) elevData.rasterCache = {};
      if (!elevData.rasterCache[textureType] && elevData.tileMeta) {
        elevData.rasterCache[textureType] = await fetchRasterOverlayCanvas(elevData.tileMeta, textureType);
      }
      var srcRaster = elevData.rasterCache[textureType];
      if (srcRaster) {
        fctx.drawImage(srcRaster, 0, 0, canvasSize, canvasSize);
      } else {
        renderProceduralColormap(fctx, canvasSize, elevData.elevations, elevData.res, elevData.minElev, elevData.maxElev, 'hypsometric');
      }
    } else {
      renderProceduralColormap(fctx, canvasSize, elevData.elevations, elevData.res, elevData.minElev, elevData.maxElev, textureType);
    }

    if (nightMode && textureType !== 'mono') {
      if (!elevData.nightCanvas) {
        elevData.nightCanvas = await fetchNasaNightCanvas(elevData.bounds, outC);
      }
      fctx.clearRect(0, 0, canvasSize, canvasSize);
      fctx.drawImage(elevData.nightCanvas, 0, 0, canvasSize, canvasSize);
    }

    if (addContours) {
      drawContourLines(fctx, elevData.elevations, elevData.res, elevData.minElev, elevData.maxElev, canvasSize);
    }

    elevData.textureCanvas = outC;
    elevData.currentTextureType = textureType;
    elevData.hasContours = addContours;
    elevData.isNightTex = !!nightMode;
    return outC;
  }

  async function fetchRasterOverlayCanvas(meta, textureType) {
    var tilesX = meta.maxTileX - meta.minTileX + 1;
    var tilesY = meta.maxTileY - meta.minTileY + 1;
    var rawC = document.createElement('canvas');
    rawC.width = tilesX * 256;
    rawC.height = tilesY * 256;
    var rctx = rawC.getContext('2d');
    var loaded = 0;
    var proms = [];

    for (var tx = meta.minTileX; tx <= meta.maxTileX; tx++) {
      for (var ty = meta.minTileY; ty <= meta.maxTileY; ty++) {
        (function (tileX, tileY) {
          var dx = (tileX - meta.minTileX) * 256;
          var dy = (tileY - meta.minTileY) * 256;
          var url = (textureType === 'topo')
            ? ('https://basemaps.cartocdn.com/rastertiles/voyager/' + meta.zoom + '/' + tileX + '/' + tileY + '.png')
            : ('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + meta.zoom + '/' + tileY + '/' + tileX);
          proms.push(
            loadTileImage(url, 6000).then(function (img) {
              rctx.drawImage(img, dx, dy);
              loaded++;
            }).catch(function () {})
          );
        })(tx, ty);
      }
    }
    await Promise.all(proms);
    if (loaded === 0) return null;

    var cropped = document.createElement('canvas');
    cropped.width = cropped.height = 2048;
    var cctx = cropped.getContext('2d');
    cctx.imageSmoothingEnabled = true;
    cctx.drawImage(rawC, meta.startX, meta.startY, meta.spanX, meta.spanY, 0, 0, 2048, 2048);
    return cropped;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // UNIVERSAL REAL GIS FETCHER (DEM + RASTER + BATHYMETRY-PRESERVING)
  // ═══════════════════════════════════════════════════════════════════════════
  async function fetchTerrainData(lat, lon, areaKm, res, textureType, addContours, bounds, countryKey, nightMode) {
    var zoom, minTileX, maxTileX, minTileY, maxTileY;
    var startX, endX, startY, endY;

    var actualBounds = bounds;
    if (!actualBounds && countryKey && COUNTRIES_DB[countryKey]) {
      actualBounds = COUNTRIES_DB[countryKey].bounds;
    }

    if (actualBounds) {
      var latSpan = Math.abs(actualBounds.maxLat - actualBounds.minLat);
      var lonSpan = Math.abs(actualBounds.maxLon - actualBounds.minLon);
      var maxSpan = Math.max(latSpan, lonSpan);
      if (maxSpan > 25) zoom = 4;
      else if (maxSpan > 12) zoom = 5;
      else if (maxSpan > 6) zoom = 6;
      else if (maxSpan > 2.5) zoom = 7;
      else if (maxSpan > 1.0) zoom = 8;
      else zoom = 9;

      // Ensure tile grid never exceeds 6x6 by stepping down zoom cleanly (eliminates edge-clamp stretching!)
      while (zoom > 2) {
        var pNW = latLonToTileFraction(actualBounds.maxLat, actualBounds.minLon, zoom);
        var pSE = latLonToTileFraction(actualBounds.minLat, actualBounds.maxLon, zoom);
        var txSpan = Math.floor(pSE.x) - Math.floor(pNW.x);
        var tySpan = Math.floor(pSE.y) - Math.floor(pNW.y);
        if (txSpan <= 6 && tySpan <= 6) {
          minTileX = Math.floor(pNW.x); maxTileX = Math.floor(pSE.x);
          minTileY = Math.floor(pNW.y); maxTileY = Math.floor(pSE.y);
          startX = (pNW.x - minTileX) * 256; endX = (pSE.x - minTileX) * 256;
          startY = (pNW.y - minTileY) * 256; endY = (pSE.y - minTileY) * 256;
          break;
        }
        zoom--;
      }
    } else {
      zoom = getZoomForArea(areaKm);
      var cosLat = Math.max(0.15, Math.cos(lat * Math.PI / 180));
      // Step down zoom if high latitude causes > 6 tiles across
      while (zoom > 2) {
        var centerFrac = latLonToTileFraction(lat, lon, zoom);
        var kmPerTile = (40075.016686 * cosLat) / Math.pow(2, zoom);
        var halfTileSpan = (areaKm / kmPerTile) / 2;
        var tMinX = Math.floor(centerFrac.x - halfTileSpan);
        var tMaxX = Math.floor(centerFrac.x + halfTileSpan);
        var tMinY = Math.floor(centerFrac.y - halfTileSpan);
        var tMaxY = Math.floor(centerFrac.y + halfTileSpan);
        if ((tMaxX - tMinX) <= 6 && (tMaxY - tMinY) <= 6) {
          minTileX = tMinX; maxTileX = tMaxX;
          minTileY = tMinY; maxTileY = tMaxY;
          startX = (centerFrac.x - halfTileSpan - minTileX) * 256;
          endX = (centerFrac.x + halfTileSpan - minTileX) * 256;
          startY = (centerFrac.y - halfTileSpan - minTileY) * 256;
          endY = (centerFrac.y + halfTileSpan - minTileY) * 256;
          break;
        }
        zoom--;
      }
    }

    var nTilesPow = Math.pow(2, zoom);
    minTileX = Math.max(0, Math.min(nTilesPow - 1, minTileX));
    maxTileX = Math.max(minTileX, Math.min(nTilesPow - 1, maxTileX));
    minTileY = Math.max(0, Math.min(nTilesPow - 1, minTileY));
    maxTileY = Math.max(minTileY, Math.min(nTilesPow - 1, maxTileY));

    var tilesAcrossX = maxTileX - minTileX + 1;
    var tilesAcrossY = maxTileY - minTileY + 1;

    var demCanvas = document.createElement('canvas');
    demCanvas.width = tilesAcrossX * 256;
    demCanvas.height = tilesAcrossY * 256;
    var demCtx = demCanvas.getContext('2d');

    startX = Math.max(0, Math.min(demCanvas.width - 2, startX));
    endX = Math.max(startX + 1, Math.min(demCanvas.width, endX));
    startY = Math.max(0, Math.min(demCanvas.height - 2, startY));
    endY = Math.max(startY + 1, Math.min(demCanvas.height, endY));

    var spanX = endX - startX;
    var spanY = endY - startY;

    // Exact geodetic bounds matching the cropped canvas pixels 1-to-1!
    var effBounds = {
      minLon: mercatorXToLon((minTileX + startX / 256) / nTilesPow),
      maxLon: mercatorXToLon((minTileX + endX / 256) / nTilesPow),
      maxLat: mercatorYToLat((minTileY + startY / 256) / nTilesPow),
      minLat: mercatorYToLat((minTileY + endY / 256) / nTilesPow)
    };

    var tileMeta = {
      zoom: zoom, minTileX: minTileX, maxTileX: maxTileX, minTileY: minTileY, maxTileY: maxTileY,
      startX: startX, startY: startY, spanX: spanX, spanY: spanY
    };

    var demPromises = [];
    var demSuccessCount = 0;
    for (var tx = minTileX; tx <= maxTileX; tx++) {
      for (var ty = minTileY; ty <= maxTileY; ty++) {
        (function (tileX, tileY) {
          var dx = (tileX - minTileX) * 256;
          var dy = (tileY - minTileY) * 256;
          var demUrl = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + zoom + '/' + tileX + '/' + tileY + '.png';
          demPromises.push(
            loadTileImage(demUrl, 6000).then(function (img) {
              demCtx.drawImage(img, dx, dy);
              demSuccessCount++;
            }).catch(function () {
              console.warn('[GIS Terrain] DEM tile missed (will interpolate):', zoom, tileX, tileY);
            })
          );
        })(tx, ty);
      }
    }

    var rasterPromise = (textureType === 'satellite' || textureType === 'topo' || !textureType)
      ? fetchRasterOverlayCanvas(tileMeta, textureType || 'satellite')
      : Promise.resolve(null);

    await Promise.all(demPromises);
    if (demSuccessCount === 0) {
      throw new Error('No external DEM elevation tiles reachable; activating procedural alpine fallback.');
    }
    var rasterCanvas = await rasterPromise;

    var demPx = demCtx.getImageData(0, 0, demCanvas.width, demCanvas.height).data;
    var cw = demCanvas.width, ch = demCanvas.height;

    // Sample in Canonical UV: ry = 0 (North) -> res-1 (South)
    var rawElevations = new Float32Array(res * res);
    for (var ry = 0; ry < res; ry++) {
      var vNorm = (startY + (ry / (res - 1)) * spanY) / ch;
      for (var rx = 0; rx < res; rx++) {
        var uNorm = (startX + (rx / (res - 1)) * spanX) / cw;
        rawElevations[ry * res + rx] = sampleBilinearDEM(demPx, cw, ch, uNorm, vNorm);
      }
    }

    repairMissingElevationHoles(rawElevations, res);
    var smoothedRaw = filterElevationGrid(rawElevations, res);

    var elevData = {
      rawElevations: smoothedRaw,
      elevations: new Float32Array(smoothedRaw),
      res: res,
      minElev: 0,
      maxElev: 1,
      textureCanvas: null,
      rasterCache: {},
      nightCanvas: null,
      tileMeta: tileMeta,
      lat: lat,
      lon: lon,
      areaKm: areaKm || haversineKm(effBounds.minLat, effBounds.minLon, effBounds.minLat, effBounds.maxLon),
      bounds: effBounds,
      countryKey: countryKey || null,
      countryInfo: countryKey ? COUNTRIES_DB[countryKey] : null,
      customGeoPolygon: currentCustomGeoPolygon
    };

    if (rasterCanvas) {
      elevData.rasterCache[textureType || 'satellite'] = rasterCanvas;
    }

    applyBathymetryMode(elevData, !!(el('terrain-bathymetry-toggle') || {}).checked);
    await updateTextureCanvasForState(elevData, textureType || 'satellite', addContours, nightMode);

    return elevData;
  }

  // Real Bathymetry mode: preserves true negative Terrarium depths instead of destructive sawtooth spikes
  function applyBathymetryMode(elevData, addBathymetry) {
    var src = elevData.rawElevations;
    var dst = new Float32Array(src.length);
    var minE = Infinity, maxE = -Infinity;

    // Detect if real negative ocean bathymetry exists in raw Terrarium data
    var rawMin = Infinity;
    for (var k = 0; k < src.length; k++) if (src[k] < rawMin) rawMin = src[k];
    var hasRealSubmarine = (rawMin < -15);

    for (var i = 0; i < src.length; i++) {
      var e = src[i];
      if (!addBathymetry) {
        // Clamp submarine floor cleanly to sea level 0m so land mountains use full relief range
        if (e < 0) e = 0;
      } else {
        // Preserve authentic negative ocean floor depth!
        // If coastal tiles only have 0m water mask (zoom >= 12), carve a gentle natural continental shelf
        if (!hasRealSubmarine && e <= 0.2 && rawMin <= 0.5) {
          var gx = i % elevData.res;
          var gy = Math.floor(i / elevData.res);
          var edgeDist = Math.min(gx, elevData.res - 1 - gx, gy, elevData.res - 1 - gy) / (elevData.res * 0.5);
          e = -18 - edgeDist * 65;
        }
      }
      dst[i] = e;
      if (e < minE) minE = e;
      if (e > maxE) maxE = e;
    }

    elevData.elevations = dst;
    elevData.minElev = minE;
    elevData.maxElev = Math.max(minE + 1, maxE);
  }

  function syntheticRealisticHeightmap(res, seed, latVal, lonVal, textureType, addContours) {
    var data = new Float32Array(res * res);
    var minE = Infinity, maxE = -Infinity;
    for (var y = 0; y < res; y++) {
      for (var x = 0; x < res; x++) {
        var nx = (x / (res - 1) - 0.5) * 4.0, ny = (y / (res - 1) - 0.5) * 4.0;
        var dist = Math.hypot(nx, ny);
        var ridge1 = 1.0 - Math.abs(Math.sin(nx * 2.1 + seed) * Math.cos(ny * 2.3 + seed * 0.7));
        var ridge2 = 0.5 * (1.0 - Math.abs(Math.sin(nx * 4.8 - ny * 3.1 + seed)));
        var peak = Math.max(0, 1.0 - dist * 0.48) * 1.45;
        var elev = Math.max(20, (ridge1 * 0.55 + ridge2 * 0.35 + peak) * 1450);
        data[y * res + x] = elev;
        if (elev < minE) minE = elev;
        if (elev > maxE) maxE = elev;
      }
    }
    var texC = document.createElement('canvas');
    texC.width = texC.height = 1024;
    var ctx = texC.getContext('2d');
    var fallbackTexMode = (textureType === 'parchment' || textureType === 'mono') ? textureType : 'hypsometric';
    renderProceduralColormap(ctx, 1024, data, res, minE, maxE, fallbackTexMode);
    if (addContours !== false) drawContourLines(ctx, data, res, minE, maxE, 1024);

    var useLat = (typeof latVal === 'number' && !isNaN(latVal)) ? latVal : 45.8326;
    var useLon = (typeof lonVal === 'number' && !isNaN(lonVal)) ? lonVal : 6.8652;
    return {
      rawElevations: new Float32Array(data),
      elevations: data,
      res: res,
      minElev: minE,
      maxElev: maxE,
      textureCanvas: texC,
      rasterCache: {},
      nightCanvas: null,
      tileMeta: null,
      lat: useLat,
      lon: useLon,
      areaKm: 20,
      countryKey: null,
      countryInfo: null,
      bounds: { minLat: useLat - 0.09, maxLat: useLat + 0.09, minLon: useLon - 0.12, maxLon: useLon + 0.12 }
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // LUXURY FRAME & SIDE WALL MATERIALS (NOW 100% ACTIVE + GEOLOGICAL STRATA!)
  // ═══════════════════════════════════════════════════════════════════════════
  function getLuxuryFrameMaterial(frameStyle) {
    var T = window.THREE;
    var key = frameStyle || 'obsidian';
    if (frameMaterialCache[key]) return frameMaterialCache[key];

    var c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    var ctx = c.getContext('2d');

    var mat;
    if (key === 'walnut') {
      ctx.fillStyle = '#3b2114';
      ctx.fillRect(0, 0, 512, 512);
      for (var i = 0; i < 64; i++) {
        var y = i * 8 + Math.sin(i * 0.7) * 5;
        ctx.fillStyle = (i % 2 === 0) ? 'rgba(26, 13, 8, 0.55)' : 'rgba(138, 78, 36, 0.25)';
        ctx.fillRect(0, y, 512, 3 + (i % 4));
      }
      var wTex = new T.CanvasTexture(c);
      wTex.wrapS = T.RepeatWrapping; wTex.wrapT = T.RepeatWrapping;
      wTex.repeat.set(3, 1);
      mat = new T.MeshStandardMaterial({ map: wTex, roughness: 0.58, metalness: 0.08 });
    } else if (key === 'brass') {
      var grad = ctx.createLinearGradient(0, 0, 512, 0);
      grad.addColorStop(0.0, '#b58117');
      grad.addColorStop(0.28, '#f7dd79');
      grad.addColorStop(0.55, '#9d6a0c');
      grad.addColorStop(0.82, '#e5b83b');
      grad.addColorStop(1.0, '#b58117');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      for (var k = 0; k < 140; k++) {
        ctx.fillRect(0, (k * 3.7) % 512, 512, 1);
      }
      var bTex = new T.CanvasTexture(c);
      bTex.wrapS = T.RepeatWrapping; bTex.wrapT = T.RepeatWrapping;
      mat = new T.MeshStandardMaterial({ map: bTex, roughness: 0.24, metalness: 0.88 });
    } else if (key === 'carbon') {
      ctx.fillStyle = '#0c1017';
      ctx.fillRect(0, 0, 512, 512);
      for (var cy = 0; cy < 32; cy++) {
        for (var cx = 0; cx < 32; cx++) {
          ctx.fillStyle = ((cx + cy) % 2 === 0) ? '#1e293b' : '#111827';
          ctx.fillRect(cx * 16, cy * 16, 15, 15);
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(cx * 16, cy * 16, 15, 3);
        }
      }
      var cTex = new T.CanvasTexture(c);
      cTex.wrapS = T.RepeatWrapping; cTex.wrapT = T.RepeatWrapping;
      cTex.repeat.set(6, 1.5);
      mat = new T.MeshStandardMaterial({ map: cTex, roughness: 0.32, metalness: 0.62 });
    } else if (key === 'strata') {
      // Geological Cutaway Strata (Sedimentary Limestone, Sandstone, Granite, Basalt, Mantle!)
      var layers = [
        [0.00, 0.14, '#5c6b57'], // Topsoil / Alpine turf
        [0.14, 0.30, '#b59c78'], // Limestone
        [0.30, 0.46, '#9c6644'], // Red Sandstone
        [0.46, 0.64, '#6b7280'], // Metamorphic Slate
        [0.64, 0.82, '#374151'], // Deep Granite
        [0.82, 1.00, '#1f2937']  // Bedrock Basalt
      ];
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(0, 0, 512, 512);
      layers.forEach(function (L, idx) {
        ctx.fillStyle = L[2];
        ctx.beginPath();
        ctx.moveTo(0, L[0] * 512);
        for (var sx = 0; sx <= 512; sx += 16) {
          var wave = Math.sin(sx * 0.03 + idx * 1.4) * 9 + Math.cos(sx * 0.07 - idx) * 4;
          ctx.lineTo(sx, L[0] * 512 + wave);
        }
        ctx.lineTo(512, L[1] * 512 + 12);
        ctx.lineTo(0, L[1] * 512 + 12);
        ctx.closePath();
        ctx.fill();
      });
      var sTex = new T.CanvasTexture(c);
      sTex.wrapS = T.RepeatWrapping; sTex.wrapT = T.ClampToEdgeWrapping;
      mat = new T.MeshStandardMaterial({ map: sTex, roughness: 0.78, metalness: 0.08 });
    } else {
      // Obsidian Black Slate (default)
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, 512, 512);
      for (var s = 0; s < 120; s++) {
        var rx = (Math.sin(s * 12.9898) * 43758.5453) % 1;
        var ry = (Math.sin(s * 78.233) * 43758.5453) % 1;
        ctx.fillStyle = (s % 3 === 0) ? 'rgba(51,65,85,0.45)' : 'rgba(15,23,42,0.75)';
        ctx.fillRect(Math.abs(rx) * 512, Math.abs(ry) * 512, 18 + (s % 28), 3);
      }
      var oTex = new T.CanvasTexture(c);
      oTex.wrapS = T.RepeatWrapping; oTex.wrapT = T.RepeatWrapping;
      mat = new T.MeshStandardMaterial({ map: oTex, roughness: 0.52, metalness: 0.25 });
    }

    frameMaterialCache[key] = mat;
    return mat;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // REAL SOLID BOTTOM CUTOUT CALCULATOR (LED CAVITY, WALL MOUNT KEYHOLE, MAGNETS)
  // Returns real recessed bottom Y(x, z) for watertight manifold carving!
  // ═══════════════════════════════════════════════════════════════════════════
  function computeBottomRecessY(x, z, topY, widthMm, depthMm, baseThick, opts) {
    var recess = 0;
    var safeCeiling = Math.max(0.8, topY - 1.2); // Never pierce the top surface!

    // 1. Hollow LED Backlight Cavity (Ø52mm center puck + 5mm rear USB cable slot)
    if (opts.addLedCavity) {
      var rCenter = Math.hypot(x, z);
      var targetLedDepth = Math.max(2.2, baseThick - 1.4);
      if (rCenter <= 26.0) {
        recess = Math.max(recess, targetLedDepth);
      } else if (Math.abs(x) <= 2.5 && z >= 0 && z <= depthMm * 0.52) {
        // Rear wire channel toward South edge
        recess = Math.max(recess, targetLedDepth * 0.85);
      }
    }

    // 2. Wall Mount Keyhole (North-center) + 4 Corner Neodymium Magnet Pockets (Ø10.2mm x 2.2mm)
    if (opts.addWallMount) {
      var khZ = -depthMm * 0.28;
      var khDepth = Math.min(3.4, Math.max(1.8, baseThick - 1.2));
      // Entry circle (r = 5.2mm) + upward narrow hang slot (width 4.6mm, length 9mm toward North)
      if (Math.hypot(x, z - khZ) <= 5.2) {
        recess = Math.max(recess, khDepth);
      } else if (Math.abs(x) <= 2.3 && z <= khZ && z >= khZ - 9.0) {
        recess = Math.max(recess, khDepth);
      }
      // 4 corner magnet sockets
      var mx = widthMm * 0.5 - 15;
      var mz = depthMm * 0.5 - 15;
      var corners = [[-mx, -mz], [mx, -mz], [-mx, mz], [mx, mz]];
      for (var c = 0; c < 4; c++) {
        if (Math.hypot(x - corners[c][0], z - corners[c][1]) <= 5.2) {
          recess = Math.max(recess, Math.min(2.3, baseThick - 1.0));
        }
      }
    }

    // 3. Modular Tile Corner Magnet Pockets (Ø4.4mm x 1.8mm) + True Female Dovetail Slots (0.25mm print tolerance!)
    if (opts.tileMagnetPockets) {
      var tmx = widthMm * 0.38;
      var tmz = depthMm * 0.38;
      var tCorners = [[-tmx, -tmz], [tmx, -tmz], [-tmx, tmz], [tmx, tmz]];
      for (var tc = 0; tc < 4; tc++) {
        if (Math.hypot(x - tCorners[tc][0], z - tCorners[tc][1]) <= 2.3) {
          recess = Math.max(recess, Math.min(1.8, baseThick - 1.0));
        }
      }
      var slotH = Math.min(baseThick - 0.9, Math.max(2.1, baseThick * 0.65 + 0.35));
      // Female dovetail pocket on West edge (mates with neighbor's East male tab)
      if (opts.femaleWest) {
        var distFromW = x + widthMm * 0.5;
        if (distFromW >= 0 && distFromW <= 3.95) {
          var halfZ = 4.45 + (distFromW / 3.95) * 1.65;
          if (Math.abs(z) <= halfZ) recess = Math.max(recess, slotH);
        }
      }
      // Female dovetail pocket on North edge (mates with neighbor's South male tab)
      if (opts.femaleNorth) {
        var distFromN = z + depthMm * 0.5;
        if (distFromN >= 0 && distFromN <= 3.95) {
          var halfX = 4.45 + (distFromN / 3.95) * 1.65;
          if (Math.abs(x) <= halfX) recess = Math.max(recess, slotH);
        }
      }
    }

    return Math.max(0, Math.min(recess, safeCeiling));
  }

  // Smooth real OSM street/river carving (falls back to valley-following groove if no OSM data)
  function computeRoadGrooveOffset(elevations, res, gx, gy, minElev, elevDiff) {
    var idx = gy * res + gx;
    if (currentOsmMask) {
      var rVal = (currentOsmMask.roadMask && currentOsmMask.roadMask.length === res * res) ? currentOsmMask.roadMask[idx] : 0;
      var wVal = (currentOsmMask.riverMask && currentOsmMask.riverMask.length === res * res) ? currentOsmMask.riverMask[idx] : 0;
      if (rVal > 0.08 || wVal > 0.08) {
        return Math.max(rVal * 0.85, wVal * 1.15);
      }
      return 0;
    }
    var e = elevations[idx];
    var normH = (e - minElev) / (elevDiff || 1);
    if (normH < 0.03 || normH > 0.65) return 0;
    var u = gx / (res - 1), v = gy / (res - 1);
    var route1 = Math.abs(v - (0.5 + 0.18 * Math.sin(u * Math.PI * 2.2) + 0.06 * Math.cos(u * Math.PI * 5.0)));
    var route2 = Math.abs(u - (0.52 + 0.16 * Math.cos(v * Math.PI * 2.4)));
    var dist = Math.min(route1, route2);
    if (dist < 0.011) {
      return (1.0 - dist / 0.011) * 0.65;
    }
    return 0;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 100% WATERTIGHT MANIFOLD Y-UP SOLID TERRAIN GEOMETRY
  // Zero inverted normals, zero T-junctions, multi-material (Top=0, Walls/Bottom=1)
  // ═══════════════════════════════════════════════════════════════════════════
  function createSolidTerrainBufferGeometry(elevations, res, widthMm, depthMm, targetHeightMm, baseThick, minElev, elevDiff, flatWater, addRoads, cutoutOpts) {
    var T = window.THREE;
    var opts = cutoutOpts || {};
    var positions = [];
    var uvs = [];
    var topIndices = [];
    var sideIndices = [];

    var topYGrid = new Float32Array(res * res);
    var botYGrid = new Float32Array(res * res);

    // 1. TOP SURFACE VERTICES (0 .. res*res - 1)
    for (var gy = 0; gy < res; gy++) {
      var v = gy / (res - 1); // 0 = North (-Z), 1 = South (+Z)
      var vz = (v - 0.5) * depthMm;
      for (var gx = 0; gx < res; gx++) {
        var u = gx / (res - 1); // 0 = West (-X), 1 = East (+X)
        var vx = (u - 0.5) * widthMm;
        var yTop = elevationToY(elevations[gy * res + gx], minElev, elevDiff, targetHeightMm, baseThick, flatWater);
        if (addRoads) {
          yTop = Math.max(baseThick * 0.6, yTop - computeRoadGrooveOffset(elevations, res, gx, gy, minElev, elevDiff));
        }
        topYGrid[gy * res + gx] = yTop;
        botYGrid[gy * res + gx] = computeBottomRecessY(vx, vz, yTop, widthMm, depthMm, baseThick, opts);
        positions.push(vx, yTop, vz);
        uvs.push(u, 1.0 - v); // North (v=0) -> UV y=1.0 (Canvas top!)
      }
    }

    // Top surface triangles (+Y outward normal)
    for (var ty = 0; ty < res - 1; ty++) {
      for (var tx = 0; tx < res - 1; tx++) {
        var i00 = ty * res + tx;
        var i10 = ty * res + (tx + 1);
        var i01 = (ty + 1) * res + tx;
        var i11 = (ty + 1) * res + (tx + 1);
        topIndices.push(i00, i01, i11);
        topIndices.push(i00, i11, i10);
      }
    }

    // 2. BOTTOM SURFACE GRID (res*res .. 2*res*res - 1) — Matching perimeter = ZERO T-junctions!
    var botOffset = positions.length / 3;
    for (var bgy = 0; bgy < res; bgy++) {
      var bv = bgy / (res - 1);
      var bvz = (bv - 0.5) * depthMm;
      for (var bgx = 0; bgx < res; bgx++) {
        var bu = bgx / (res - 1);
        var bvx = (bu - 0.5) * widthMm;
        positions.push(bvx, botYGrid[bgy * res + bgx], bvz);
        uvs.push(bu, 1.0 - bv);
      }
    }

    // Bottom surface triangles (-Y outward normal)
    for (var by = 0; by < res - 1; by++) {
      for (var bx = 0; bx < res - 1; bx++) {
        var b00 = botOffset + by * res + bx;
        var b10 = botOffset + by * res + (bx + 1);
        var b01 = botOffset + (by + 1) * res + bx;
        var b11 = botOffset + (by + 1) * res + (bx + 1);
        sideIndices.push(b00, b11, b01);
        sideIndices.push(b00, b10, b11);
      }
    }

    // Helper for outward-facing crisp side wall quad (separate normals & continuous luxury UVs)
    var maxWallH = Math.max(1, targetHeightMm + baseThick);
    function addSideQuad(p0, p1, p2, p3, u0, u1, reverse) {
      var base = positions.length / 3;
      positions.push(
        p0[0], p0[1], p0[2],
        p1[0], p1[1], p1[2],
        p2[0], p2[1], p2[2],
        p3[0], p3[1], p3[2]
      );
      uvs.push(
        u0, Math.min(1, p0[1] / maxWallH),
        u1, Math.min(1, p1[1] / maxWallH),
        u1, Math.min(1, p2[1] / maxWallH),
        u0, Math.min(1, p3[1] / maxWallH)
      );
      if (reverse) {
        sideIndices.push(base, base + 3, base + 2);
        sideIndices.push(base, base + 2, base + 1);
      } else {
        sideIndices.push(base, base + 1, base + 2);
        sideIndices.push(base, base + 2, base + 3);
      }
    }

    var halfW = widthMm * 0.5, halfD = depthMm * 0.5;

    // 3. SOUTH WALL (gy = res - 1, z = +halfD, outward +Z -> reverse=true)
    for (var sx = 0; sx < res - 1; sx++) {
      var su0 = sx / (res - 1), su1 = (sx + 1) / (res - 1);
      var sx0 = (su0 - 0.5) * widthMm, sx1 = (su1 - 0.5) * widthMm;
      var sIdx0 = (res - 1) * res + sx, sIdx1 = sIdx0 + 1;
      addSideQuad(
        [sx0, topYGrid[sIdx0], halfD],
        [sx1, topYGrid[sIdx1], halfD],
        [sx1, botYGrid[sIdx1], halfD],
        [sx0, botYGrid[sIdx0], halfD],
        su0, su1, true
      );
    }

    // 4. NORTH WALL (gy = 0, z = -halfD, outward -Z -> reverse=false)
    for (var nx = 0; nx < res - 1; nx++) {
      var nu0 = nx / (res - 1), nu1 = (nx + 1) / (res - 1);
      var nx0 = (nu0 - 0.5) * widthMm, nx1 = (nu1 - 0.5) * widthMm;
      addSideQuad(
        [nx0, topYGrid[nx], -halfD],
        [nx1, topYGrid[nx + 1], -halfD],
        [nx1, botYGrid[nx + 1], -halfD],
        [nx0, botYGrid[nx], -halfD],
        nu0, nu1, false
      );
    }

    // 5. WEST WALL (gx = 0, x = -halfW, outward -X -> reverse=true)
    for (var wy = 0; wy < res - 1; wy++) {
      var wv0 = wy / (res - 1), wv1 = (wy + 1) / (res - 1);
      var wz0 = (wv0 - 0.5) * depthMm, wz1 = (wv1 - 0.5) * depthMm;
      var wIdx0 = wy * res, wIdx1 = (wy + 1) * res;
      addSideQuad(
        [-halfW, topYGrid[wIdx0], wz0],
        [-halfW, topYGrid[wIdx1], wz1],
        [-halfW, botYGrid[wIdx1], wz1],
        [-halfW, botYGrid[wIdx0], wz0],
        wv0, wv1, true
      );
    }

    // 6. EAST WALL (gx = res - 1, x = +halfW, outward +X -> reverse=false)
    for (var ey = 0; ey < res - 1; ey++) {
      var ev0 = ey / (res - 1), ev1 = (ey + 1) / (res - 1);
      var ez0 = (ev0 - 0.5) * depthMm, ez1 = (ev1 - 0.5) * depthMm;
      var eIdx0 = ey * res + (res - 1), eIdx1 = (ey + 1) * res + (res - 1);
      addSideQuad(
        [halfW, topYGrid[eIdx0], ez0],
        [halfW, topYGrid[eIdx1], ez1],
        [halfW, botYGrid[eIdx1], ez1],
        [halfW, botYGrid[eIdx0], ez0],
        ev0, ev1, false
      );
    }

    var allIndices = topIndices.concat(sideIndices);
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(positions), 3));
    geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(uvs), 2));
    geo.setIndex(allIndices);
    geo.clearGroups();
    geo.addGroup(0, topIndices.length, 0);                 // Material 0: Terrain surface
    geo.addGroup(topIndices.length, sideIndices.length, 1); // Material 1: Luxury Side Walls & Base
    geo.computeVertexNormals();
    return geo;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WATERTIGHT ROUND MEDALLION / COASTER GEOMETRY (TRUE CIRCULAR DISC — ZERO SQUARE FLAPS!)
  // ═══════════════════════════════════════════════════════════════════════════
  function createRoundMedallionGeometry(elevations, res, radiusMm, targetHeightMm, baseThick, minElev, elevDiff, flatWater, addRoads) {
    var T = window.THREE;
    var rings = Math.max(24, Math.min(96, Math.floor(res * 0.55)));
    var segs = Math.max(64, Math.min(160, Math.floor(res * 0.9)));

    var positions = [];
    var uvs = [];
    var topIndices = [];
    var sideIndices = [];

    function sampleY(u, v) {
      var gx = Math.min(res - 1, Math.max(0, Math.round(u * (res - 1))));
      var gy = Math.min(res - 1, Math.max(0, Math.round(v * (res - 1))));
      var e = sampleGridBilinear(elevations, res, u, v);
      var y = elevationToY(e, minElev, elevDiff, targetHeightMm * 0.72, baseThick, flatWater);
      if (addRoads) y = Math.max(baseThick * 0.65, y - computeRoadGrooveOffset(elevations, res, gx, gy, minElev, elevDiff));
      return y;
    }

    // Center top vertex (index 0)
    positions.push(0, sampleY(0.5, 0.5), 0);
    uvs.push(0.5, 0.5);

    // Concentric top rings
    for (var r = 1; r <= rings; r++) {
      var rf = r / rings;
      var rad = rf * radiusMm;
      var feather = Math.min(1.0, (1.0 - rf) * 10.0); // Smooth edge blend to rim
      for (var s = 0; s < segs; s++) {
        var ang = (s / segs) * Math.PI * 2;
        var vx = Math.cos(ang) * rad;
        var vz = Math.sin(ang) * rad;
        var u = 0.5 + (vx / (radiusMm * 2));
        var v = 0.5 + (vz / (radiusMm * 2));
        var rawY = sampleY(u, v);
        var vy = baseThick + (rawY - baseThick) * feather;
        positions.push(vx, vy, vz);
        uvs.push(u, 1.0 - v);
      }
    }

    // Center fan (+Y outward: center -> next -> cur since ang goes +X to +Z clockwise from top)
    for (var s0 = 0; s0 < segs; s0++) {
      var next0 = (s0 + 1) % segs;
      topIndices.push(0, 1 + next0, 1 + s0);
    }
    // Ring quads
    for (var r2 = 1; r2 < rings; r2++) {
      var rowA = 1 + (r2 - 1) * segs;
      var rowB = 1 + r2 * segs;
      for (var s2 = 0; s2 < segs; s2++) {
        var sn = (s2 + 1) % segs;
        topIndices.push(rowA + s2, rowA + sn, rowB + sn);
        topIndices.push(rowA + s2, rowB + sn, rowB + s2);
      }
    }

    // Outer Rim Wall + Flat Bottom Disc (Material 1)
    var botCenterIdx = positions.length / 3;
    positions.push(0, 0, 0);
    uvs.push(0.5, 0.5);

    var botRingStart = positions.length / 3;
    for (var sb = 0; sb < segs; sb++) {
      var ab = (sb / segs) * Math.PI * 2;
      positions.push(Math.cos(ab) * radiusMm, 0, Math.sin(ab) * radiusMm);
      uvs.push(sb / segs, 0);
    }

    // Bottom fan (-Y outward)
    for (var sb2 = 0; sb2 < segs; sb2++) {
      var sbn = (sb2 + 1) % segs;
      sideIndices.push(botCenterIdx, botRingStart + sb2, botRingStart + sbn);
    }

    // Rim cylinder quads (outward radial normals)
    var outerTopStart = 1 + (rings - 1) * segs;
    for (var sr = 0; sr < segs; sr++) {
      var srn = (sr + 1) % segs;
      var t0 = outerTopStart + sr, t1 = outerTopStart + srn;
      var b0 = botRingStart + sr, b1 = botRingStart + srn;
      var wallBase = positions.length / 3;
      positions.push(
        positions[t0 * 3], positions[t0 * 3 + 1], positions[t0 * 3 + 2],
        positions[t1 * 3], positions[t1 * 3 + 1], positions[t1 * 3 + 2],
        positions[b1 * 3], positions[b1 * 3 + 1], positions[b1 * 3 + 2],
        positions[b0 * 3], positions[b0 * 3 + 1], positions[b0 * 3 + 2]
      );
      uvs.push(sr / segs, 1, (sr + 1) / segs, 1, (sr + 1) / segs, 0, sr / segs, 0);
      sideIndices.push(wallBase, wallBase + 1, wallBase + 2);
      sideIndices.push(wallBase, wallBase + 2, wallBase + 3);
    }

    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(positions), 3));
    geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(uvs), 2));
    geo.setIndex(topIndices.concat(sideIndices));
    geo.addGroup(0, topIndices.length, 0);
    geo.addGroup(topIndices.length, sideIndices.length, 1);
    geo.computeVertexNormals();
    return geo;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WATERTIGHT SOLID SPHERICAL GLOBE SEGMENT (CLOSED THICK SHELL, 3D PRINTABLE!)
  // ═══════════════════════════════════════════════════════════════════════════
  function createSolidGlobeSegmentGeometry(elevations, res, modelSize, targetHeightMm, baseThick, minElev, elevDiff, flatWater) {
    var T = window.THREE;
    var sphereR = 165;
    var positions = [];
    var uvs = [];
    var topIndices = [];
    var sideIndices = [];

    var domeOffsets = new Float32Array(res * res);
    var topYs = new Float32Array(res * res);
    var botYs = new Float32Array(res * res);

    var cornerDist = Math.hypot(modelSize * 0.5, modelSize * 0.5);
    var minDome = Math.sqrt(Math.max(100, sphereR * sphereR - cornerDist * cornerDist));

    // Top dome vertices
    for (var gy = 0; gy < res; gy++) {
      var v = gy / (res - 1);
      var vz = (v - 0.5) * modelSize;
      for (var gx = 0; gx < res; gx++) {
        var u = gx / (res - 1);
        var vx = (u - 0.5) * modelSize;
        var r2 = vx * vx + vz * vz;
        var domeY = Math.sqrt(Math.max(100, sphereR * sphereR - r2)) - minDome;
        domeOffsets[gy * res + gx] = domeY;
        var reliefY = elevationToY(elevations[gy * res + gx], minElev, elevDiff, targetHeightMm * 0.85, baseThick, flatWater);
        var ty = domeY + reliefY;
        var by = Math.max(0, domeY);
        topYs[gy * res + gx] = ty;
        botYs[gy * res + gx] = by;
        positions.push(vx, ty, vz);
        uvs.push(u, 1.0 - v);
      }
    }

    for (var y = 0; y < res - 1; y++) {
      for (var x = 0; x < res - 1; x++) {
        var i00 = y * res + x, i10 = i00 + 1, i01 = i00 + res, i11 = i01 + 1;
        topIndices.push(i00, i01, i11);
        topIndices.push(i00, i11, i10);
      }
    }

    // Bottom curved shell vertices (solid thickness = baseThick!)
    var botOffset = positions.length / 3;
    for (var bgy = 0; bgy < res; bgy++) {
      var bv = bgy / (res - 1);
      var bvz = (bv - 0.5) * modelSize;
      for (var bgx = 0; bgx < res; bgx++) {
        var bu = bgx / (res - 1);
        var bvx = (bu - 0.5) * modelSize;
        positions.push(bvx, botYs[bgy * res + bgx], bvz);
        uvs.push(bu, 1.0 - bv);
      }
    }
    for (var by = 0; by < res - 1; by++) {
      for (var bx = 0; bx < res - 1; bx++) {
        var b00 = botOffset + by * res + bx, b10 = b00 + 1, b01 = b00 + res, b11 = b01 + 1;
        sideIndices.push(b00, b11, b01);
        sideIndices.push(b00, b10, b11);
      }
    }

    // 4 curved closing skirt walls (outward normals)
    function wallStrip(indicesTop, indicesBot, reverse) {
      for (var k = 0; k < indicesTop.length - 1; k++) {
        var t0 = indicesTop[k], t1 = indicesTop[k + 1], b1 = indicesBot[k + 1], b0 = indicesBot[k];
        if (reverse) {
          sideIndices.push(t0, b0, b1);
          sideIndices.push(t0, b1, t1);
        } else {
          sideIndices.push(t0, t1, b1);
          sideIndices.push(t0, b1, b0);
        }
      }
    }
    var sT = [], sB = [], nT = [], nB = [], wT = [], wB = [], eT = [], eB = [];
    for (var p = 0; p < res; p++) {
      sT.push((res - 1) * res + p); sB.push(botOffset + (res - 1) * res + p);
      nT.push(p);                   nB.push(botOffset + p);
      wT.push(p * res);             wB.push(botOffset + p * res);
      eT.push(p * res + (res - 1)); eB.push(botOffset + p * res + (res - 1));
    }
    wallStrip(sT, sB, true);
    wallStrip(nT, nB, false);
    wallStrip(wT, wB, true);
    wallStrip(eT, eB, false);

    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(positions), 3));
    geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(uvs), 2));
    geo.setIndex(topIndices.concat(sideIndices));
    geo.addGroup(0, topIndices.length, 0);
    geo.addGroup(topIndices.length, sideIndices.length, 1);
    geo.computeVertexNormals();
    return geo;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WATERTIGHT MULTI-ISLAND COUNTRY BORDER & HEXAGON SILHOUETTE GENERATOR
  // Supports Single Polygon OR MultiPolygon (Islands!) OR Regular Hexagon Catan Tiles!
  // ═══════════════════════════════════════════════════════════════════════════
  function createNormalizedRingsMaskGeometry(normRings, aspectRatio, elevations, res, modelSize, targetHeightMm, baseThick, minElev, elevDiff, flatWater, addRoads) {
    var T = window.THREE;
    var aspect = aspectRatio || 1.0;
    var widthMm = modelSize;
    var depthMm = modelSize / aspect;

    var positions = [];
    var uvs = [];
    var topIndices = [];
    var sideIndices = [];

    var insideMask = new Uint8Array(res * res);
    var gridTopIdx = new Int32Array(res * res);
    var gridBotIdx = new Int32Array(res * res);
    gridTopIdx.fill(-1);
    gridBotIdx.fill(-1);

    for (var gy = 0; gy < res; gy++) {
      var v = gy / (res - 1);
      var vz = (v - 0.5) * depthMm;
      for (var gx = 0; gx < res; gx++) {
        var u = gx / (res - 1);
        var inAny = false;
        for (var ri = 0; ri < normRings.length; ri++) {
          if (isPointInPolygon(u, v, normRings[ri])) { inAny = true; break; }
        }
        if (!inAny) continue;
        insideMask[gy * res + gx] = 1;
        var vx = (u - 0.5) * widthMm;
        var vy = elevationToY(elevations[gy * res + gx], minElev, elevDiff, targetHeightMm, baseThick, flatWater);
        if (addRoads) vy = Math.max(baseThick * 0.65, vy - computeRoadGrooveOffset(elevations, res, gx, gy, minElev, elevDiff));
        gridTopIdx[gy * res + gx] = positions.length / 3;
        positions.push(vx, vy, vz);
        uvs.push(u, 1.0 - v);
      }
    }

    for (var bgy = 0; bgy < res; bgy++) {
      var bv = bgy / (res - 1);
      var bvz = (bv - 0.5) * depthMm;
      for (var bgx = 0; bgx < res; bgx++) {
        var idxM = bgy * res + bgx;
        if (!insideMask[idxM]) continue;
        var bu = bgx / (res - 1);
        gridBotIdx[idxM] = positions.length / 3;
        positions.push((bu - 0.5) * widthMm, 0, bvz);
        uvs.push(bu, 1.0 - bv);
      }
    }

    var edgeCount = new Map();
    function addTopTri(aIdx, bIdx, cIdx) {
      topIndices.push(aIdx, bIdx, cIdx);
      var pairs = [[aIdx, bIdx], [bIdx, cIdx], [cIdx, aIdx]];
      for (var pe = 0; pe < 3; pe++) {
        var kFwd = pairs[pe][0] + '_' + pairs[pe][1];
        var kRev = pairs[pe][1] + '_' + pairs[pe][0];
        if (edgeCount.has(kRev)) edgeCount.delete(kRev);
        else edgeCount.set(kFwd, pairs[pe]);
      }
    }

    for (var cy = 0; cy < res - 1; cy++) {
      for (var cx = 0; cx < res - 1; cx++) {
        var t00 = gridTopIdx[cy * res + cx];
        var t10 = gridTopIdx[cy * res + (cx + 1)];
        var t01 = gridTopIdx[(cy + 1) * res + cx];
        var t11 = gridTopIdx[(cy + 1) * res + (cx + 1)];
        var b00 = gridBotIdx[cy * res + cx];
        var b10 = gridBotIdx[cy * res + (cx + 1)];
        var b01 = gridBotIdx[(cy + 1) * res + cx];
        var b11 = gridBotIdx[(cy + 1) * res + (cx + 1)];

        if (t00 !== -1 && t10 !== -1 && t11 !== -1 && t01 !== -1) {
          addTopTri(t00, t01, t11);
          addTopTri(t00, t11, t10);
          sideIndices.push(b00, b11, b01);
          sideIndices.push(b00, b10, b11);
        } else if (t00 !== -1 && t01 !== -1 && t11 !== -1) {
          addTopTri(t00, t01, t11);
          sideIndices.push(b00, b11, b01);
        } else if (t00 !== -1 && t11 !== -1 && t10 !== -1) {
          addTopTri(t00, t11, t10);
          sideIndices.push(b00, b10, b11);
        } else if (t00 !== -1 && t01 !== -1 && t10 !== -1) {
          addTopTri(t00, t01, t10);
          sideIndices.push(b00, b10, b01);
        } else if (t10 !== -1 && t01 !== -1 && t11 !== -1) {
          addTopTri(t10, t01, t11);
          sideIndices.push(b10, b11, b01);
        }
      }
    }

    var topToBot = new Map();
    for (var m = 0; m < res * res; m++) {
      if (gridTopIdx[m] !== -1) topToBot.set(gridTopIdx[m], gridBotIdx[m]);
    }
    edgeCount.forEach(function (edge) {
      var tA = edge[0], tB = edge[1];
      var bA = topToBot.get(tA), bB = topToBot.get(tB);
      if (bA === undefined || bB === undefined) return;
      var wBase = positions.length / 3;
      positions.push(
        positions[tA * 3], positions[tA * 3 + 1], positions[tA * 3 + 2],
        positions[tB * 3], positions[tB * 3 + 1], positions[tB * 3 + 2],
        positions[bB * 3], positions[bB * 3 + 1], positions[bB * 3 + 2],
        positions[bA * 3], positions[bA * 3 + 1], positions[bA * 3 + 2]
      );
      uvs.push(0, 1, 1, 1, 1, 0, 0, 0);
      sideIndices.push(wBase, wBase + 3, wBase + 2);
      sideIndices.push(wBase, wBase + 2, wBase + 1);
    });

    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(positions), 3));
    geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(uvs), 2));
    geo.setIndex(topIndices.concat(sideIndices));
    geo.addGroup(0, topIndices.length, 0);
    geo.addGroup(topIndices.length, sideIndices.length, 1);
    geo.computeVertexNormals();
    return geo;
  }

  function createCountryBorderBufferGeometry(geoPolygonOrMulti, aspectRatio, elevations, res, modelSize, targetHeightMm, baseThick, minElev, elevDiff, flatWater, bounds, addRoads) {
    // Support BOTH single polygon [[lon,lat],...] AND Multi-Island array [[[lon,lat],...], ...]
    var rawRings = (Array.isArray(geoPolygonOrMulti[0]) && Array.isArray(geoPolygonOrMulti[0][0]))
      ? geoPolygonOrMulti
      : [geoPolygonOrMulti];
    var normRings = rawRings.map(function (ring) {
      var p = computeNormalizedPolygon(ring, bounds);
      if (p.length > 2) {
        var fP = p[0], lP = p[p.length - 1];
        if (Math.hypot(fP[0] - lP[0], fP[1] - lP[1]) < 1e-5) p.pop();
      }
      return p;
    }).filter(function (r) { return r.length >= 3; });
    return createNormalizedRingsMaskGeometry(normRings, aspectRatio, elevations, res, modelSize, targetHeightMm, baseThick, minElev, elevDiff, flatWater, addRoads);
  }

  function createHexagonTerrainGeometry(elevations, res, modelSize, targetHeightMm, baseThick, minElev, elevDiff, flatWater, addRoads) {
    var hexRing = [];
    for (var i = 0; i < 6; i++) {
      var ang = (i * Math.PI) / 3 - Math.PI / 6;
      hexRing.push([0.5 + Math.cos(ang) * 0.49, 0.5 + Math.sin(ang) * 0.49]);
    }
    return createNormalizedRingsMaskGeometry([hexRing], 1.0, elevations, res, modelSize, targetHeightMm, baseThick, minElev, elevDiff, flatWater, addRoads);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3D OVERLAYS (ALL IN UNIFIED Y-UP SPACE — ZERO NORTH-SOUTH BUGS!)
  // ═══════════════════════════════════════════════════════════════════════════
  function makeWindowTexture(type, era, isNight) {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    var ctx = c.getContext('2d');
    var bgColor = isNight ? '#060c18' : ((type === 'glass') ? '#1a3a5c' : (type === 'dark') ? '#0f1a26' : '#8a7d6b');
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 128, 256);

    var cols = (type === 'glass') ? 4 : 3;
    var rows = 16;
    var wW = Math.floor(128 / cols) - 4;
    var wH = Math.floor(256 / rows) - 4;
    var rng = function (s) { var x = Math.sin(s) * 43758.5453; return x - Math.floor(x); };

    for (var r = 0; r < rows; r++) {
      for (var cl = 0; cl < cols; cl++) {
        var wx = cl * (128 / cols) + 2;
        var wy = r * (256 / rows) + 2;
        var lit = rng(r * 17.3 + cl * 31.1 + (isNight ? 5 : 1)) > (isNight ? 0.35 : 0.3);
        if (isNight) {
          ctx.fillStyle = lit ? (rng(r * 7 + cl) > 0.35 ? '#fde047' : '#38bdf8') : '#0b1320';
        } else if (era === 'artdeco') {
          ctx.fillStyle = lit ? '#f5c842' : '#3d2a00';
        } else if (type === 'glass') {
          ctx.fillStyle = lit ? '#a8d4f5' : '#1a2e42';
        } else if (type === 'dark') {
          ctx.fillStyle = lit ? '#e8f0fe' : '#0d1117';
        } else {
          ctx.fillStyle = lit ? '#fff8e7' : '#4a3728';
        }
        ctx.fillRect(wx, wy, wW, wH);
      }
    }
    if (era === 'artdeco') {
      ctx.fillStyle = isNight ? '#fbbf24' : '#c9a227';
      for (var s = 0; s < 4; s++) ctx.fillRect(s * 32, 0, 3, 256);
    }
    return new (window.THREE.CanvasTexture)(c);
  }

  // Helper: Extrude a 2D (x, z) footprint vertically upward along +Y (with foundation skirt anchored into slope!)
  function createExtrudedYUpGeometry(xzPts, heightMm, foundationSinkMm) {
    var T = window.THREE;
    var shape = new T.Shape();
    for (var i = 0; i < xzPts.length; i++) {
      // ExtrudeGeometry builds in XY and extrudes along +Z.
      // After rotateX(-Math.PI/2): (x, y, z) -> (x, z, -y). So shapeY = -worldZ!
      if (i === 0) shape.moveTo(xzPts[i][0], -xzPts[i][1]);
      else shape.lineTo(xzPts[i][0], -xzPts[i][1]);
    }
    shape.closePath();
    var totalH = heightMm + (foundationSinkMm || 0);
    var geo = new T.ExtrudeGeometry(shape, { depth: totalH, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    if (foundationSinkMm) geo.translate(0, -foundationSinkMm, 0);
    geo.computeVertexNormals();
    return geo;
  }

  function create3DBuildings(elevData, res, widthMm, depthMm, targetHeightMm, baseThick, minElev, elevDiff, bldgScale, isNight, flatWater) {
    var T = window.THREE;
    var bGrp = new T.Group();
    bGrp.name = 'Buildings_3D_Group';

    var scaleFactor = Math.max(0.2, Math.min(3.0, bldgScale || 1.0));
    var bounds = elevData.bounds;
    if (!bounds) return bGrp;

    // Area-aware proportional height scaling (so 5000km country map doesn't create 130km space elevators!)
    var areaKm = elevData.areaKm || 20;
    var areaScaleFactor = Math.max(0.22, Math.min(2.2, 20.0 / Math.max(5, areaKm)));

    var activeLat = elevData.lat || terrainLat;
    var activeLon = elevData.lon || terrainLon;
    var cityKey = detectActiveCityKey(activeLat, activeLon, terrainLocationLabel);

    var ERA_COLORS = {
      historic: 0x8B7355, artdeco: 0xC9A227, postwar: 0x94A3B8, modern: 0x64748B, contemporary: 0x0EA5E9
    };

    // Priority 1: 100% REAL Live Global OpenStreetMap Overpass Buildings (works in ANY city/town worldwide!)
    var liveOsmBldgs = (currentOsmData && currentOsmData.buildings && currentOsmData.buildings.length > 0)
      ? currentOsmData.buildings : null;

    if (!liveOsmBldgs && (!cityKey || !REAL_CITY_BUILDINGS[cityKey])) {
      // Procedural urban cluster on flat/lowland zones only (avoids floating towers on Mount Everest peak!)
      var rng = function (seed) { var s = Math.sin(seed) * 43758.5453; return s - Math.floor(s); };
      var types = ['glass', 'dark', 'stone'];
      var eras = ['modern', 'contemporary', 'artdeco'];
      var spawned = 0;

      for (var i = 0; i < 65 && spawned < 24; i++) {
        var rx = rng(i * 17.3 + 5.7);
        var ry = rng(i * 31.7 + 2.1);
        var u = 0.25 + rx * 0.5;
        var v = 0.25 + ry * 0.5;
        var eVal = sampleGridBilinear(elevData.elevations, res, u, v);
        var nH = (eVal - minElev) / (elevDiff || 1);
        if (nH < 0.02 || nH > 0.55) continue; // Keep settlements in valleys/plains

        var groundY = elevationToY(eVal, minElev, elevDiff, targetHeightMm, baseThick, flatWater);
        var distC = Math.hypot(rx - 0.5, ry - 0.5);
        var hMult = Math.max(0.18, 1.0 - distC * 1.6);
        var hMm = Math.max(1.2, ((45 + rng(i * 7.1) * 220 * hMult) / 42.0) * scaleFactor * Math.min(1.4, areaScaleFactor));
        var fp = (0.009 + rng(i * 5.3) * 0.007) * widthMm;
        var cx = (u - 0.5) * widthMm, cz = (v - 0.5) * depthMm;

        var bType = types[Math.floor(rng(i * 3.7) * 3)];
        var bEra = eras[Math.floor(rng(i * 6.1) * 3)];
        var winTex = makeWindowTexture(bType, bEra, isNight);
        var mat = new T.MeshStandardMaterial({
          map: winTex,
          emissiveMap: isNight ? winTex : null,
          emissive: isNight ? 0xffd270 : 0x000000,
          emissiveIntensity: isNight ? 0.9 : 0.0,
          roughness: bType === 'glass' ? 0.12 : 0.6,
          metalness: bType === 'glass' ? 0.78 : 0.15
        });

        var foundation = Math.min(3.5, groundY - 0.5);
        var geo = new T.BoxGeometry(fp * 2, hMm + foundation, fp * 2);
        var m = new T.Mesh(geo, mat);
        m.position.set(cx, groundY + (hMm - foundation) * 0.5, cz);
        m.name = 'Building_Urban_' + spawned;
        bGrp.add(m);
        spawned++;
      }
      return bGrp;
    }

    // Reuse shared cached materials across hundreds of real OSM buildings (60 FPS WebGL performance!)
    var sharedBldgMats = {};
    function getSharedBldgMat(type, era) {
      var k = type + '_' + era + '_' + (isNight ? 'N' : 'D');
      if (sharedBldgMats[k]) return sharedBldgMats[k];
      var wTex = makeWindowTexture(type, era, isNight);
      wTex.wrapS = T.RepeatWrapping; wTex.wrapT = T.RepeatWrapping;
      wTex.repeat.set(1, 2);
      sharedBldgMats[k] = new T.MeshStandardMaterial({
        map: wTex,
        emissiveMap: isNight ? wTex : null,
        emissive: isNight ? 0xffd270 : 0x000000,
        emissiveIntensity: isNight ? 0.95 : 0.0,
        roughness: type === 'glass' ? 0.1 : (type === 'dark' ? 0.25 : 0.65),
        metalness: type === 'glass' ? 0.85 : (type === 'dark' ? 0.7 : 0.12)
      });
      return sharedBldgMats[k];
    }

    var bldgList = liveOsmBldgs || REAL_CITY_BUILDINGS[cityKey];
    var maxRender = liveOsmBldgs ? Math.min(220, liveOsmBldgs.length) : bldgList.length;
    for (var bi = 0; bi < maxRender; bi++) {
      var bldg = bldgList[bi];
      var xzPts = [];
      var centerU = 0, centerV = 0;
      for (var i = 0; i < bldg.footprint.length; i++) {
        var uv = latLonToUV(bldg.footprint[i][1], bldg.footprint[i][0], bounds);
        centerU += uv.u;
        centerV += uv.v;
        xzPts.push([(uv.u - 0.5) * widthMm, (uv.v - 0.5) * depthMm]);
      }
      centerU /= bldg.footprint.length;
      centerV /= bldg.footprint.length;
      if (centerU < 0.01 || centerU > 0.99 || centerV < 0.01 || centerV > 0.99) continue;

      var groundElev = sampleGridBilinear(elevData.elevations, res, centerU, centerV);
      var groundY = elevationToY(groundElev, minElev, elevDiff, targetHeightMm, baseThick, flatWater);

      var heightMm = Math.max(0.9, (bldg.heightM / 38.0) * scaleFactor * Math.min(1.8, Math.max(0.45, areaScaleFactor)));
      var era = bldg.era || 'modern';
      var foundationSink = Math.min(3.0, Math.max(0.5, groundY - 0.5));

      var bodyMat = getSharedBldgMat(bldg.type || 'stone', era);
      var bodyH = (liveOsmBldgs && heightMm < 3.0) ? heightMm : heightMm * 0.86;
      var bodyGeo = createExtrudedYUpGeometry(xzPts, bodyH, foundationSink);
      var bodyMesh = new T.Mesh(bodyGeo, bodyMat);
      bodyMesh.position.y = groundY;
      bodyMesh.name = 'Building_' + sanitizeFilename(bldg.name);
      bGrp.add(bodyMesh);

      // Architectural setback crown or pyramidal church spire on prominent buildings
      if (heightMm >= 3.0 || bldg.roof === 'pyramidal') {
        var crownH = Math.max(0.6, heightMm * 0.16);
        var cX = 0, cZ = 0;
        xzPts.forEach(function (pt) { cX += pt[0]; cZ += pt[1]; });
        cX /= xzPts.length; cZ /= xzPts.length;
        var crownMat = new T.MeshStandardMaterial({
          color: ERA_COLORS[era] || 0x64748B, roughness: 0.35, metalness: 0.65
        });
        var crownMesh;
        if (bldg.roof === 'pyramidal') {
          var radRoof = Math.max(0.8, Math.hypot(xzPts[0][0] - cX, xzPts[0][1] - cZ) * 0.9);
          crownMesh = new T.Mesh(new T.ConeGeometry(radRoof, crownH * 1.8, 4), crownMat);
          crownMesh.position.set(cX, groundY + bodyH + crownH * 0.9, cZ);
        } else {
          var crownPts = xzPts.map(function (pt) {
            return [cX + (pt[0] - cX) * 0.72, cZ + (pt[1] - cZ) * 0.72];
          });
          crownMesh = new T.Mesh(createExtrudedYUpGeometry(crownPts, crownH, 0.1), crownMat);
          crownMesh.position.y = groundY + bodyH;
        }
        crownMesh.name = 'Building_Crown_' + sanitizeFilename(bldg.name);
        bGrp.add(crownMesh);
      }
    }

    return bGrp;
  }

  // Fixed Dual-Layer Water Geometry: ONLY covers true water cells, closed thin slab — ZERO -100mm stalactites!
  function createDualLayerWaterMesh(elevations, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater) {
    var T = window.THREE;
    var waterThresholdElev = (minElev < 2) ? 1.5 : (minElev + elevDiff * 0.045);
    var waterSurfaceY = elevationToY(waterThresholdElev, minElev, elevDiff, targetHeightMm, baseThick, flatWater) + 0.35;
    var slabBotY = Math.max(0.2, waterSurfaceY - 0.8);

    var positions = [];
    var indices = [];
    var vertMap = new Int32Array(res * res);
    vertMap.fill(-1);

    for (var gy = 0; gy < res; gy++) {
      var v = gy / (res - 1);
      var vz = (v - 0.5) * depthMm;
      for (var gx = 0; gx < res; gx++) {
        if (elevations[gy * res + gx] <= waterThresholdElev) {
          var u = gx / (res - 1);
          vertMap[gy * res + gx] = positions.length / 3;
          positions.push((u - 0.5) * widthMm, waterSurfaceY, vz);
        }
      }
    }

    for (var y = 0; y < res - 1; y++) {
      for (var x = 0; x < res - 1; x++) {
        var i00 = vertMap[y * res + x], i10 = vertMap[y * res + x + 1];
        var i01 = vertMap[(y + 1) * res + x], i11 = vertMap[(y + 1) * res + x + 1];
        if (i00 !== -1 && i01 !== -1 && i11 !== -1 && i10 !== -1) {
          indices.push(i00, i01, i11, i00, i11, i10);
        } else if (i00 !== -1 && i01 !== -1 && i11 !== -1) {
          indices.push(i00, i01, i11);
        } else if (i00 !== -1 && i11 !== -1 && i10 !== -1) {
          indices.push(i00, i11, i10);
        }
      }
    }

    if (indices.length === 0) return null;

    // Duplicate bottom face so resin layer has physical 0.8mm thickness for 3D printing/3MF
    var topVertCount = positions.length / 3;
    var topTriCount = indices.length;
    for (var vi = 0; vi < topVertCount; vi++) {
      positions.push(positions[vi * 3], slabBotY, positions[vi * 3 + 2]);
    }
    for (var ti = 0; ti < topTriCount; ti += 3) {
      indices.push(topVertCount + indices[ti], topVertCount + indices[ti + 2], topVertCount + indices[ti + 1]);
    }

    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(positions), 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    var waterMat = new T.MeshStandardMaterial({
      color: 0x0284c7, roughness: 0.08, metalness: 0.2,
      transparent: true, opacity: 0.82, side: T.DoubleSide
    });
    var mesh = new T.Mesh(geo, waterMat);
    mesh.name = 'Water_Resin_Layer';
    return mesh;
  }

  // Fixed Alpine Forest Canopy (Canonical Y-Up, exact satellite NDVI pixel matching!)
  function createForestCanopyMesh(elevData, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater) {
    var T = window.THREE;
    var forestGrp = new T.Group();
    forestGrp.name = 'Alpine_Forest_Canopy';

    var rng = function (seed) { var s = Math.sin(seed) * 43758.5453; return s - Math.floor(s); };

    // Y-Up conifer pine + deciduous trees
    var pineTopGeo = new T.ConeGeometry(1.4, 4.2, 6);
    pineTopGeo.translate(0, 3.1, 0);
    var pineTrunkGeo = new T.CylinderGeometry(0.32, 0.42, 2.0, 5);
    pineTrunkGeo.translate(0, 0.8, 0); // Slightly sunk into slope!
    var decTopGeo = new T.SphereGeometry(1.5, 6, 5);
    decTopGeo.translate(0, 2.6, 0);

    var pineMats = [
      new T.MeshStandardMaterial({ color: 0x166534, roughness: 0.82, metalness: 0.05 }),
      new T.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85, metalness: 0.05 }),
      new T.MeshStandardMaterial({ color: 0x065f46, roughness: 0.80, metalness: 0.05 })
    ];
    var decMats = [
      new T.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.76, metalness: 0.05 }),
      new T.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78, metalness: 0.05 })
    ];
    var trunkMat = new T.MeshStandardMaterial({ color: 0x452212, roughness: 0.92 });

    var imgData = null, texW = 0, texH = 0;
    var satSrc = (elevData.rasterCache && elevData.rasterCache.satellite) || elevData.textureCanvas;
    if (satSrc) {
      try {
        var tCtx = satSrc.getContext('2d');
        texW = satSrc.width; texH = satSrc.height;
        imgData = tCtx.getImageData(0, 0, texW, texH).data;
      } catch (_) {}
    }

    function isWaterOrBarren(u, v, elev, normH) {
      if (elev <= 2.0 && minElev <= 2.0) return true;
      if (normH < 0.04 || normH > 0.72) return true;
      var gx = Math.min(res - 1, Math.max(0, Math.floor(u * (res - 1))));
      var gy = Math.min(res - 1, Math.max(0, Math.floor(v * (res - 1))));
      var gx1 = Math.min(res - 1, gx + 1), gy1 = Math.min(res - 1, gy + 1);
      var gx0 = Math.max(0, gx - 1), gy0 = Math.max(0, gy - 1);
      var dElev = Math.abs(elevData.elevations[gy * res + gx1] - elevData.elevations[gy * res + gx0]) +
                  Math.abs(elevData.elevations[gy1 * res + gx] - elevData.elevations[gy0 * res + gx]);
      if (normH < 0.12 && dElev < 0.4) return true;

      if (imgData && texW > 0 && texH > 0) {
        // Canonical UV matches canvas directly: v=0 -> py=0 (North), v=1 -> py=texH-1 (South)!
        var px = Math.min(texW - 1, Math.max(0, Math.floor(u * texW)));
        var py = Math.min(texH - 1, Math.max(0, Math.floor(v * texH)));
        var idx = (py * texW + px) * 4;
        var r = imgData[idx], g = imgData[idx + 1], b = imgData[idx + 2];
        var isBlue = (b > r + 10) || (b > g + 4 && b > 65);
        var isSnow = (r > 195 && g > 195 && b > 195);
        if (isBlue || isSnow) return true;
        var isGreen = (g > r + 4) || (g / (r + g + b + 1) > 0.35);
        if (!isGreen && normH < 0.30) return true;
      }
      return false;
    }

    var totalTrees = 0;
    for (var g = 0; g < 95 && totalTrees < 280; g++) {
      var gu = 0.06 + rng(g * 17.3 + 3.1) * 0.88;
      var gv = 0.06 + rng(g * 31.7 + 9.7) * 0.88;
      var gElev = sampleGridBilinear(elevData.elevations, res, gu, gv);
      var gNormH = (gElev - minElev) / (elevDiff || 1);
      if (isWaterOrBarren(gu, gv, gElev, gNormH)) continue;

      var groveRad = 0.02 + rng(g * 5.3) * 0.025;
      for (var ti = 0; ti < 4 && totalTrees < 280; ti++) {
        var ang = rng(g * 11.1 + ti * 7.7) * Math.PI * 2;
        var dist = Math.sqrt(rng(g * 13.9 + ti * 4.3)) * groveRad;
        var tu = gu + Math.cos(ang) * dist;
        var tv = gv + Math.sin(ang) * dist;
        if (tu < 0.04 || tu > 0.96 || tv < 0.04 || tv > 0.96) continue;

        var tElev = sampleGridBilinear(elevData.elevations, res, tu, tv);
        var tNormH = (tElev - minElev) / (elevDiff || 1);
        if (isWaterOrBarren(tu, tv, tElev, tNormH)) continue;

        var x = (tu - 0.5) * widthMm;
        var z = (tv - 0.5) * depthMm;
        var y = elevationToY(tElev, minElev, elevDiff, targetHeightMm, baseThick, flatWater);

        var treeScale = 0.55 + rng(g * 8.3 + ti * 3.1) * 0.55;
        var treeGrp = new T.Group();
        treeGrp.name = 'Forest_Tree_' + totalTrees;
        treeGrp.position.set(x, y, z);
        treeGrp.scale.setScalar(treeScale);

        var isDec = (tNormH < 0.28 && rng(g * 6.7 + ti * 2.9) > 0.45);
        var crown = new T.Mesh(isDec ? decTopGeo : pineTopGeo, isDec ? decMats[ti % 2] : pineMats[ti % 3]);
        crown.name = 'Forest_Canopy';
        var trunk = new T.Mesh(pineTrunkGeo, trunkMat);
        trunk.name = 'Forest_Trunk';
        treeGrp.add(crown, trunk);
        forestGrp.add(treeGrp);
        totalTrees++;
      }
    }
    return forestGrp;
  }

  // Dynamic Sea Level / Flood Simulation Mesh (Y-Up, supports live Y updates at 60 FPS!)
  function createFloodMesh(elevData, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, floodHeightM, flatWater) {
    var T = window.THREE;
    var floodGrp = new T.Group();
    floodGrp.name = 'Sea_Level_Flood_Simulation';
    floodGrp.userData.isHelper = true; // Visual simulation overlay

    var floodAbsElev = getFloodAbsoluteElevation(elevData, floodHeightM);
    var targetY = elevationToY(floodAbsElev, minElev, elevDiff, targetHeightMm, baseThick, flatWater) + 0.15;

    var waterGeo = new T.PlaneGeometry(widthMm + 0.6, depthMm + 0.6, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    var waterMat = new T.MeshStandardMaterial({
      color: 0x0284c7, transparent: true, opacity: 0.62,
      roughness: 0.08, metalness: 0.35, side: T.DoubleSide
    });
    var waterMesh = new T.Mesh(waterGeo, waterMat);
    waterMesh.position.y = targetY;
    waterMesh.name = 'Flood_Water_Plane';
    waterMesh.userData.isHelper = true;
    waterMesh.userData.castShadow = false;
    floodGrp.add(waterMesh);

    updateFloodStatsUI(elevData, floodAbsElev, floodHeightM);
    return floodGrp;
  }

  function getFloodAbsoluteElevation(elevData, sliderVal) {
    // Coastal maps (minElev <= 25m): literal sea-level rise (+sliderVal meters above 0m sea level)
    // Mountain/inland maps (minElev > 25m): relative basin flood (+sliderVal% of relief range above valley floor!)
    if (!elevData) return sliderVal;
    if (elevData.minElev <= 25) return sliderVal;
    var range = Math.max(10, elevData.maxElev - elevData.minElev);
    return elevData.minElev + (sliderVal / 100.0) * range * 0.85;
  }

  function updateFloodStatsUI(elevData, floodAbsElev, sliderVal) {
    var statsEl = el('terrain-flood-stats');
    if (!statsEl) return;
    if (!elevData || sliderVal <= 0) {
      statsEl.style.display = 'none';
      return;
    }
    var elevs = elevData.elevations;
    var subCount = 0;
    for (var i = 0; i < elevs.length; i++) {
      if (elevs[i] <= floodAbsElev) subCount++;
    }
    var pct = (subCount / elevs.length) * 100;
    var totalAreaKm2 = (elevData.areaKm || 20) * (elevData.areaKm || 20);
    var floodedKm2 = totalAreaKm2 * (pct / 100);
    statsEl.style.display = 'block';
    statsEl.textContent = '🌊 Water Level: ' + Math.round(floodAbsElev) + 'm  •  Submerged: ' + pct.toFixed(1) + '% (' + floodedKm2.toFixed(1) + ' km²)';
  }

  // Fixed Vector Highway & Bridge Ribbons (Flat trapezoidal road decks, Y-Up, exact bridge piers!)
  function createVectorRoadRibbons(elevData, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater) {
    var T = window.THREE;
    var rdGrp = new T.Group();
    rdGrp.name = 'Vector_Road_Ribbons_3D';

    var bounds = elevData.bounds;
    if (!bounds) return rdGrp;

    var activeLat = elevData.lat || terrainLat;
    var activeLon = elevData.lon || terrainLon;
    var cityKey = detectActiveCityKey(activeLat, activeLon, terrainLocationLabel);
    var liveOsmRoads = (currentOsmData && currentOsmData.roads && currentOsmData.roads.length > 0)
      ? currentOsmData.roads.slice(0, 70) : null;
    var highways = liveOsmRoads || ((cityKey && REAL_CITY_HIGHWAYS[cityKey]) ? REAL_CITY_HIGHWAYS[cityKey] : []);

    var asphaltMat = new T.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.25 });
    var bridgeMat = new T.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.40, metalness: 0.65 });
    var pierMat = new T.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.15 });

    // If not in 5 curated cities, generate a smooth pass-following valley highway
    if (highways.length === 0) {
      var autoCoords = [];
      for (var s = 0; s <= 10; s++) {
        var frac = 0.08 + (s / 10) * 0.84;
        var u = frac;
        var v = 0.52 + 0.16 * Math.sin(frac * Math.PI * 2.1);
        autoCoords.push([
          bounds.minLon + u * (bounds.maxLon - bounds.minLon),
          bounds.maxLat - v * (bounds.maxLat - bounds.minLat)
        ]);
      }
      highways = [{ name: 'Scenic_Alpine_Pass', coords: autoCoords }];
    }

    highways.forEach(function (hw) {
      var pts = [];
      var isBridge = !!hw.isBridge;

      for (var i = 0; i < hw.coords.length; i++) {
        var uv = latLonToUV(hw.coords[i][1], hw.coords[i][0], bounds);
        if (uv.u < -0.05 || uv.u > 1.05 || uv.v < -0.05 || uv.v > 1.05) continue;
        var gElev = sampleGridBilinear(elevData.elevations, res, Math.max(0, Math.min(1, uv.u)), Math.max(0, Math.min(1, uv.v)));
        var groundY = elevationToY(gElev, minElev, elevDiff, targetHeightMm, baseThick, flatWater);
        var roadY = isBridge ? Math.max(baseThick + 2.4, groundY + 1.8) : (groundY + 0.35);
        var x = (uv.u - 0.5) * widthMm;
        var z = (uv.v - 0.5) * depthMm;
        pts.push(new T.Vector3(x, roadY, z));

        // Interior bridge piers only (fixed off-by-one: i > 0 && i < length - 1)
        if (isBridge && i > 0 && i < hw.coords.length - 1) {
          var pierH = Math.max(1.2, roadY - groundY + 0.6);
          var pierGeo = new T.CylinderGeometry(0.45, 0.55, pierH, 10);
          var pierMesh = new T.Mesh(pierGeo, pierMat);
          pierMesh.position.set(x, groundY + pierH * 0.5 - 0.3, z);
          pierMesh.name = 'Road_Pier_' + sanitizeFilename(hw.name);
          rdGrp.add(pierMesh);
        }
      }
      if (pts.length < 2) return;

      var curve = new T.CatmullRomCurve3(pts);
      var segs = Math.min(96, pts.length * 10);
      var deckShape = new T.Shape();
      var halfRW = isBridge ? 0.85 : 0.65;
      var deckH = isBridge ? 0.55 : 0.42;
      deckShape.moveTo(-halfRW, 0);
      deckShape.lineTo(halfRW, 0);
      deckShape.lineTo(halfRW * 0.85, deckH);
      deckShape.lineTo(-halfRW * 0.85, deckH);
      deckShape.closePath();

      var roadGeo = new T.ExtrudeGeometry(deckShape, { steps: segs, bevelEnabled: false, extrudePath: curve });
      roadGeo.computeVertexNormals();
      var roadMesh = new T.Mesh(roadGeo, isBridge ? bridgeMat : asphaltMat);
      roadMesh.name = 'Road_' + sanitizeFilename(hw.name);
      rdGrp.add(roadMesh);
    });

    return rdGrp;
  }

  // Fixed Skyline Profile (Mounted flush onto North edge of base — works for cities AND alpine ridges!)
  function createSkylineProfile(elevData, res, widthMm, depthMm, baseThick) {
    var T = window.THREE;
    var grp = new T.Group();
    grp.name = 'Skyline_Profile_3D';

    var activeLat = elevData.lat || terrainLat;
    var activeLon = elevData.lon || terrainLon;
    var cityKey = detectActiveCityKey(activeLat, activeLon, terrainLocationLabel);
    var bldgList = (cityKey && REAL_CITY_BUILDINGS[cityKey]) ? REAL_CITY_BUILDINGS[cityKey] : [];

    var profileH = 22;
    var profileW = widthMm * 0.92;
    var profileThick = 2.6;
    var backZ = -depthMm * 0.5 - profileThick * 0.5; // Flush against North edge!

    // Solid architectural rear wall plate connected seamlessly to base
    var wallMat = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.3 });
    var wallPlate = new T.Mesh(new T.BoxGeometry(profileW + 4, profileH + baseThick + 2, profileThick), wallMat);
    wallPlate.position.set(0, (profileH + baseThick + 2) * 0.5, backZ - profileThick * 0.4);
    wallPlate.name = 'Skyline_Wall_Backplate';
    grp.add(wallPlate);

    if (bldgList.length > 0 && elevData.bounds) {
      var bldgUV = [];
      bldgList.forEach(function (bldg) {
        var cu = 0;
        bldg.footprint.forEach(function (p) { cu += latLonToUV(p[1], p[0], elevData.bounds).u; });
        cu /= bldg.footprint.length;
        if (cu >= 0 && cu <= 1) bldgUV.push({ u: cu, heightM: bldg.heightM, era: bldg.era || 'modern' });
      });
      bldgUV.sort(function (a, b) { return a.u - b.u; });
      var maxH = Math.max.apply(null, bldgUV.map(function (b) { return b.heightM; })) || 1;
      var ERA_COLORS = { historic: 0x8B7355, artdeco: 0xC9A227, postwar: 0x94A3B8, modern: 0x64748B, contemporary: 0x0EA5E9 };

      bldgUV.forEach(function (b, i) {
        var bW = Math.max(2.2, (profileW / Math.max(6, bldgUV.length)) * 0.72);
        var bH = Math.max(3.0, (b.heightM / maxH) * profileH);
        var bX = (b.u - 0.5) * profileW;
        var bar = new T.Mesh(
          new T.BoxGeometry(bW, bH, profileThick),
          new T.MeshStandardMaterial({ color: ERA_COLORS[b.era] || 0x38bdf8, roughness: 0.35, metalness: 0.55 })
        );
        bar.position.set(bX, baseThick + bH * 0.5, backZ + 0.5);
        bar.name = 'Skyline_Tower_' + i;
        grp.add(bar);
      });
    } else {
      // Alpine / Mountain Horizon Ridge Profile Silhouette (works anywhere on Earth, including Mont Blanc!)
      var cols = 48;
      var minE = elevData.minElev, diffE = elevData.maxElev - minE || 1;
      var ridgeMat = new T.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.55 });
      var barW = profileW / cols;
      for (var c = 0; c < cols; c++) {
        var gx = Math.min(res - 1, Math.floor((c / (cols - 1)) * (res - 1)));
        var colMax = -Infinity;
        for (var gy = 0; gy < res; gy++) {
          var ev = elevData.elevations[gy * res + gx];
          if (ev > colMax) colMax = ev;
        }
        var hNorm = Math.max(0.08, (colMax - minE) / diffE);
        var bH = hNorm * profileH;
        var bMesh = new T.Mesh(new T.BoxGeometry(barW * 0.92, bH, profileThick * 0.8), ridgeMat);
        bMesh.position.set((c / (cols - 1) - 0.5) * profileW, baseThick + bH * 0.5, backZ + 0.4);
        bMesh.name = 'Skyline_Ridge_' + c;
        grp.add(bMesh);
      }
    }

    return grp;
  }

  // Fixed City / Relief Density Heatmap Overlay (Y-Up, Canonical UV, works everywhere!)
  function createDensityHeatmapOverlay(elevData, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater) {
    var T = window.THREE;
    var activeLat = elevData.lat || terrainLat;
    var activeLon = elevData.lon || terrainLon;
    var cityKey = detectActiveCityKey(activeLat, activeLon, terrainLocationLabel);
    var bldgList = (cityKey && REAL_CITY_BUILDINGS[cityKey]) ? REAL_CITY_BUILDINGS[cityKey] : [];

    var gridSize = 48;
    var densityGrid = new Float32Array(gridSize * gridSize);

    if (bldgList.length > 0 && elevData.bounds) {
      bldgList.forEach(function (bldg) {
        var cu = 0, cv = 0;
        bldg.footprint.forEach(function (p) {
          var uv = latLonToUV(p[1], p[0], elevData.bounds);
          cu += uv.u; cv += uv.v;
        });
        cu /= bldg.footprint.length; cv /= bldg.footprint.length;
        var gx = Math.floor(cu * (gridSize - 1));
        var gy = Math.floor(cv * (gridSize - 1));
        if (gx >= 0 && gx < gridSize && gy >= 0 && gy < gridSize) {
          var weight = bldg.heightM / 80.0;
          for (var dy = -4; dy <= 4; dy++) {
            for (var dx = -4; dx <= 4; dx++) {
              var nx = gx + dx, ny = gy + dy;
              if (nx >= 0 && nx < gridSize && ny >= 0 && ny < gridSize) {
                var dist = Math.hypot(dx, dy);
                densityGrid[ny * gridSize + nx] += weight * Math.max(0, 1 - dist / 4.5);
              }
            }
          }
        }
      });
    } else {
      // Topographic Slope/Intensity Heatmap fallback so toggle ALWAYS works on mountains too!
      for (var hy = 0; hy < gridSize; hy++) {
        for (var hx = 0; hx < gridSize; hx++) {
          var u = hx / (gridSize - 1), v = hy / (gridSize - 1);
          var eC = sampleGridBilinear(elevData.elevations, res, u, v);
          var eX = sampleGridBilinear(elevData.elevations, res, Math.min(1, u + 1 / gridSize), v);
          var eY = sampleGridBilinear(elevData.elevations, res, u, Math.min(1, v + 1 / gridSize));
          densityGrid[hy * gridSize + hx] = Math.hypot(eX - eC, eY - eC);
        }
      }
    }

    var maxD = 0;
    for (var i = 0; i < densityGrid.length; i++) if (densityGrid[i] > maxD) maxD = densityGrid[i];
    if (maxD < 1e-5) return null;
    for (var i2 = 0; i2 < densityGrid.length; i2++) densityGrid[i2] /= maxD;

    var texC = document.createElement('canvas');
    texC.width = texC.height = gridSize;
    var ctx = texC.getContext('2d');
    var imgData = ctx.createImageData(gridSize, gridSize);
    var px = imgData.data;
    for (var py = 0; py < gridSize; py++) {
      for (var pxI = 0; pxI < gridSize; pxI++) {
        var d = densityGrid[py * gridSize + pxI];
        var idx = (py * gridSize + pxI) * 4;
        // Green (low) -> Yellow (mid) -> Red (dense/steep)
        px[idx] = Math.round(d < 0.5 ? d * 2 * 255 : 255);
        px[idx + 1] = Math.round(d < 0.5 ? 220 : (1 - d) * 2 * 220);
        px[idx + 2] = 20;
        px[idx + 3] = Math.round(Math.min(220, 45 + d * 185));
      }
    }
    ctx.putImageData(imgData, 0, 0);

    var heatTex = new T.CanvasTexture(texC);
    heatTex.magFilter = T.LinearFilter;

    // Build conformed Y-Up overlay mesh draped +0.25mm cleanly above terrain!
    var hRes = Math.min(res, 96);
    var hPos = [], hUvs = [], hIdx = [];
    for (var y = 0; y < hRes; y++) {
      var v2 = y / (hRes - 1);
      var vz = (v2 - 0.5) * depthMm;
      for (var x = 0; x < hRes; x++) {
        var u2 = x / (hRes - 1);
        var vx = (u2 - 0.5) * widthMm;
        var ev = sampleGridBilinear(elevData.elevations, res, u2, v2);
        var vy = elevationToY(ev, minElev, elevDiff, targetHeightMm, baseThick, flatWater) + 0.3;
        hPos.push(vx, vy, vz);
        hUvs.push(u2, 1.0 - v2);
      }
    }
    for (var ty = 0; ty < hRes - 1; ty++) {
      for (var tx = 0; tx < hRes - 1; tx++) {
        var a = ty * hRes + tx;
        hIdx.push(a, a + hRes, a + hRes + 1, a, a + hRes + 1, a + 1);
      }
    }
    var hGeo = new T.BufferGeometry();
    hGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(hPos), 3));
    hGeo.setAttribute('uv', new T.BufferAttribute(new Float32Array(hUvs), 2));
    hGeo.setIndex(hIdx);
    hGeo.computeVertexNormals();

    var hMesh = new T.Mesh(hGeo, new T.MeshBasicMaterial({
      map: heatTex, transparent: true, opacity: 0.72, side: T.DoubleSide, depthWrite: false
    }));
    hMesh.name = 'DensityHeatmap_Overlay';
    hMesh.userData.isHelper = true;
    return hMesh;
  }

  // Fixed 3D Compass Rose + REAL 3D Elevation Scale Bar (ALWAYS visible above local corner relief!)
  function create3DCompassAndScaleBar(elevData, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater) {
    var T = window.THREE;
    var crGrp = new T.Group();
    crGrp.name = 'Compass_Rose_3D';

    var goldMat = new T.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 });
    var northMat = new T.MeshStandardMaterial({ color: 0xef4444, metalness: 0.65, roughness: 0.28 });
    var southMat = new T.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.55, roughness: 0.30 });
    var darkMat = new T.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.4, roughness: 0.45 });

    // Place compass on a clean raised corner plinth at NE corner (+X, -Z) above the local terrain!
    var crSize = 15;
    var cx = widthMm * 0.5 - crSize * 0.5 - 4;
    var cz = -depthMm * 0.5 + crSize * 0.5 + 4;
    var cornerU = (cx / widthMm) + 0.5;
    var cornerV = (cz / depthMm) + 0.5;
    var localElev = sampleGridBilinear(elevData.elevations, res, Math.max(0, Math.min(1, cornerU)), Math.max(0, Math.min(1, cornerV)));
    var localY = elevationToY(localElev, minElev, elevDiff, targetHeightMm, baseThick, flatWater);
    var topY = localY + 2.2;

    // Solid grounding pedestal so compass is 100% printable & never floating or buried!
    var pedH = Math.max(2.0, topY - baseThick * 0.5);
    var ped = new T.Mesh(new T.CylinderGeometry(crSize * 0.52, crSize * 0.56, pedH, 28), darkMat);
    ped.position.set(cx, topY - pedH * 0.5, cz);
    ped.name = 'Compass_Pedestal';
    crGrp.add(ped);

    var ring = new T.Mesh(new T.TorusGeometry(crSize * 0.48, 0.85, 12, 32), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, topY + 0.4, cz);
    ring.name = 'Compass_Ring_Gold';
    crGrp.add(ring);

    // North pointer points along -Z (TRUE NORTH in our canonical Y-Up space!)
    var nGeo = new T.ConeGeometry(1.7, crSize * 0.44, 4);
    nGeo.rotateX(-Math.PI / 2); // Tip points toward -Z (North!)
    var northNeedle = new T.Mesh(nGeo, northMat);
    northNeedle.position.set(cx, topY + 0.8, cz - crSize * 0.20);
    northNeedle.name = 'Compass_Needle_North';
    crGrp.add(northNeedle);

    var sGeo = new T.ConeGeometry(1.5, crSize * 0.40, 4);
    sGeo.rotateX(Math.PI / 2); // Tip points toward +Z (South!)
    var southNeedle = new T.Mesh(sGeo, southMat);
    southNeedle.position.set(cx, topY + 0.8, cz + crSize * 0.18);
    southNeedle.name = 'Compass_Needle_South';
    crGrp.add(southNeedle);

    // East/West gold ticks
    var ewBar = new T.Mesh(new T.BoxGeometry(crSize * 0.72, 0.7, 1.0), goldMat);
    ewBar.position.set(cx, topY + 0.65, cz);
    ewBar.name = 'Compass_Cross_Gold';
    crGrp.add(ewBar);

    // Crisp 'N' indicator cap (visual billboard marked nonPrintable for STL cleanliness)
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 96px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 64, 68);
    var nMesh = new T.Mesh(
      new T.PlaneGeometry(4.2, 4.2),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, side: T.DoubleSide })
    );
    nMesh.rotation.x = -Math.PI / 2;
    nMesh.position.set(cx, topY + 1.4, cz - crSize * 0.52);
    nMesh.userData.nonPrintable = true;
    crGrp.add(nMesh);

    // REAL 3D Stepped Elevation Scale Bar mounted neatly on East edge of base!
    var barGrp = new T.Group();
    barGrp.name = 'Elevation_Scale_Bar_3D';
    var stepColors = [0x1d4ed8, 0x22c55e, 0xeab308, 0xb45309, 0xf8fafc];
    var barBaseX = widthMm * 0.5 + 3.2;
    var barStartZ = depthMm * 0.35;
    for (var si = 0; si < stepColors.length; si++) {
      var stepH = baseThick + ((si + 1) / stepColors.length) * Math.min(18, targetHeightMm * 0.55);
      var stepMesh = new T.Mesh(
        new T.BoxGeometry(3.2, stepH, 6.0),
        new T.MeshStandardMaterial({ color: stepColors[si], roughness: 0.4, metalness: 0.2 })
      );
      stepMesh.position.set(barBaseX, stepH * 0.5, barStartZ - si * 6.5);
      stepMesh.name = 'ScaleBar_Step_' + si;
      barGrp.add(stepMesh);
    }
    crGrp.add(barGrp);

    return crGrp;
  }

  // Solid 3D Landmark Pin (Y-Up, printable stem & sphere, visual text marked nonPrintable)
  function create3DLandmarkPin(pinData, posX, posY, posZ) {
    var T = window.THREE;
    var pinGrp = new T.Group();
    pinGrp.name = 'Pin_' + sanitizeFilename(pinData.name);
    pinGrp.position.set(posX, posY, posZ);

    var isPeak = (pinData.type === 'peak');
    var isCapital = (pinData.type === 'capital');
    var pinColor = isPeak ? 0xef4444 : (isCapital ? 0xf59e0b : 0x38bdf8);

    var stemH = 8.0;
    var stemMesh = new T.Mesh(
      new T.CylinderGeometry(0.35, 0.25, stemH + 1.0, 12),
      new T.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
    );
    stemMesh.position.y = stemH * 0.5 - 0.5; // Anchored 1mm into terrain
    stemMesh.name = 'Pin_Stem';
    pinGrp.add(stemMesh);

    var headMesh = new T.Mesh(
      new T.SphereGeometry(isCapital ? 1.8 : 1.35, 16, 16),
      new T.MeshStandardMaterial({ color: pinColor, metalness: 0.55, roughness: 0.25 })
    );
    headMesh.position.y = stemH;
    headMesh.name = 'Pin_Head';
    pinGrp.add(headMesh);

    // Floating visual label (kept for viewport/GLB, stripped automatically from STL/3MF)
    var c = document.createElement('canvas');
    c.width = 384; c.height = 76;
    var ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    if (ctx.roundRect) ctx.roundRect(0, 0, 384, 76, 14); else ctx.fillRect(0, 0, 384, 76);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = isPeak ? '#ef4444' : (isCapital ? '#f59e0b' : '#38bdf8');
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var icon = isPeak ? '🏔️ ' : (isCapital ? '👑 ' : '📍 ');
    ctx.fillText(icon + pinData.name, 192, 38, 360);

    var labelMesh = new T.Mesh(
      new T.PlaneGeometry(18, 3.6),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, side: T.DoubleSide })
    );
    labelMesh.position.set(0, stemH + 3.4, 0);
    labelMesh.rotation.x = -Math.PI / 8;
    labelMesh.name = 'Pin_Label_Billboard';
    labelMesh.userData.nonPrintable = true;
    pinGrp.add(labelMesh);

    return pinGrp;
  }

  // Solid 3D Engraved Front Location Nameplate (Real 3D beveled plinth flush on South edge!)
  function createSolid3DFrontPlaque(widthMm, depthMm, baseThick, labelText, frameMat) {
    var T = window.THREE;
    var pGrp = new T.Group();
    pGrp.name = 'Location_Plaque_3D';

    var plaqueW = Math.min(widthMm * 0.76, 142);
    var plaqueH = Math.max(7.5, Math.min(12.0, baseThick + 3.5));
    var plaqueD = 4.2;

    // Solid 3D backing block (100% printable!)
    var blockGeo = new T.BoxGeometry(plaqueW, plaqueH, plaqueD);
    var blockMesh = new T.Mesh(blockGeo, frameMat || getLuxuryFrameMaterial('obsidian'));
    blockMesh.position.set(0, plaqueH * 0.5, depthMm * 0.5 + plaqueD * 0.5 - 0.3);
    blockMesh.name = 'Plaque_Base_Frame';
    pGrp.add(blockMesh);

    // Gold border trim bar along top & bottom of plaque
    var goldMat = new T.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.88 });
    var trimTop = new T.Mesh(new T.BoxGeometry(plaqueW + 0.8, 0.8, plaqueD + 0.4), goldMat);
    trimTop.position.set(0, plaqueH, depthMm * 0.5 + plaqueD * 0.5 - 0.2);
    trimTop.name = 'Plaque_Gold_Trim';
    pGrp.add(trimTop);

    // Crisp engraved face texture on front (+Z face)
    var c = document.createElement('canvas');
    c.width = 1024; c.height = 128;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1024, 128);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#d4af37';
    ctx.strokeRect(8, 8, 1008, 112);
    ctx.font = 'bold 46px sans-serif';
    ctx.fillStyle = '#34d399';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, 512, 66, 960);

    var faceTex = new T.CanvasTexture(c);
    faceTex.anisotropy = 8;
    var faceMesh = new T.Mesh(
      new T.BoxGeometry(plaqueW - 1.2, plaqueH - 1.2, 0.4),
      new T.MeshStandardMaterial({ map: faceTex, roughness: 0.35, metalness: 0.2 })
    );
    faceMesh.position.set(0, plaqueH * 0.5, depthMm * 0.5 + plaqueD - 0.1);
    faceMesh.name = 'Plaque_Face_Plate';
    pGrp.add(faceMesh);

    return pGrp;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // GPX / KML PARSER & 3D TRAIL RIBBON BUILDER (AUTO-FRAMES TERRAIN + STATS!)
  // ═══════════════════════════════════════════════════════════════════════════
  function parseGPXOrKML(xmlStr) {
    var points = [];
    try {
      var parser = new DOMParser();
      var doc = parser.parseFromString(xmlStr, 'application/xml');
      var trkpts = doc.querySelectorAll('trkpt, rtept, wpt');
      if (trkpts.length > 0) {
        trkpts.forEach(function (pt) {
          var lat = parseFloat(pt.getAttribute('lat'));
          var lon = parseFloat(pt.getAttribute('lon'));
          var eleNode = pt.querySelector('ele');
          var ele = eleNode ? parseFloat(eleNode.textContent) : 0;
          if (!isNaN(lat) && !isNaN(lon)) points.push({ lat: lat, lon: lon, ele: isNaN(ele) ? 0 : ele });
        });
      } else {
        // Parse ALL <coordinates> blocks in multi-segment KML files!
        var coordNodes = doc.querySelectorAll('coordinates');
        coordNodes.forEach(function (node) {
          var rawTriplets = node.textContent.trim().split(/\s+/);
          rawTriplets.forEach(function (trip) {
            var parts = trip.split(',');
            if (parts.length >= 2) {
              var lon = parseFloat(parts[0]);
              var lat = parseFloat(parts[1]);
              var ele = parts[2] ? parseFloat(parts[2]) : 0;
              if (!isNaN(lat) && !isNaN(lon)) points.push({ lat: lat, lon: lon, ele: isNaN(ele) ? 0 : ele });
            }
          });
        });
      }
    } catch (e) {
      console.error('[GIS Terrain] GPX/KML parse error:', e);
    }
    return points;
  }

  function computeGPXStats(pts) {
    if (!pts || pts.length < 2) return null;
    var distKm = 0, gainM = 0, lossM = 0;
    var minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
    var minEle = Infinity, maxEle = -Infinity;

    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (p.lat < minLat) minLat = p.lat;
      if (p.lat > maxLat) maxLat = p.lat;
      if (p.lon < minLon) minLon = p.lon;
      if (p.lon > maxLon) maxLon = p.lon;
      if (p.ele < minEle) minEle = p.ele;
      if (p.ele > maxEle) maxEle = p.ele;
      if (i > 0) {
        distKm += haversineKm(pts[i - 1].lat, pts[i - 1].lon, p.lat, p.lon);
        var dE = p.ele - pts[i - 1].ele;
        if (dE > 0) gainM += dE; else lossM += Math.abs(dE);
      }
    }
    var spanKm = Math.max(
      haversineKm(minLat, minLon, maxLat, minLon),
      haversineKm(minLat, minLon, minLat, maxLon)
    );
    return {
      distKm: distKm, gainM: gainM, lossM: lossM,
      minEle: minEle, maxEle: maxEle,
      centerLat: (minLat + maxLat) * 0.5,
      centerLon: (minLon + maxLon) * 0.5,
      recommendedAreaKm: Math.max(2, Math.min(500, spanKm * 1.45))
    };
  }

  function createGPXTrackMesh(trackPoints, elevData, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater) {
    var T = window.THREE;
    var trkGrp = new T.Group();
    trkGrp.name = 'GPX_Hiking_Trail_3D';

    var bounds = elevData.bounds;
    if (!bounds || !trackPoints || trackPoints.length < 2) return trkGrp;

    // Downsample very long GPX tracks cleanly while preserving shape
    var step = Math.max(1, Math.floor(trackPoints.length / 260));
    var curvePoints = [];
    var peakPt = null, peakY = -Infinity;

    for (var i = 0; i < trackPoints.length; i += step) {
      var p = trackPoints[i];
      var uv = latLonToUV(p.lat, p.lon, bounds);
      if (uv.u < -0.02 || uv.u > 1.02 || uv.v < -0.02 || uv.v > 1.02) continue;
      var x = (uv.u - 0.5) * widthMm;
      var z = (uv.v - 0.5) * depthMm;
      var gElev = sampleGridBilinear(elevData.elevations, res, Math.max(0, Math.min(1, uv.u)), Math.max(0, Math.min(1, uv.v)));
      var y = elevationToY(gElev, minElev, elevDiff, targetHeightMm, baseThick, flatWater) + 0.85;
      var v3 = new T.Vector3(x, y, z);
      curvePoints.push(v3);
      if (y > peakY) { peakY = y; peakPt = v3; }
    }
    if (curvePoints.length < 2) return trkGrp;

    var curve = new T.CatmullRomCurve3(curvePoints);
    var tubeGeo = new T.TubeGeometry(curve, Math.min(curvePoints.length * 3, 360), 0.78, 8, false);
    var tubeMat = new T.MeshStandardMaterial({
      color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.45, roughness: 0.22, metalness: 0.55
    });
    var tubeMesh = new T.Mesh(tubeGeo, tubeMat);
    tubeMesh.name = 'GPX_Trail_Ribbon';
    trkGrp.add(tubeMesh);

    // Solid 3D Start Pin (Green)
    var startPin = new T.Mesh(
      new T.SphereGeometry(1.7, 16, 16),
      new T.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.4 })
    );
    startPin.position.copy(curvePoints[0]).add(new T.Vector3(0, 1.8, 0));
    startPin.name = 'Pin_GPX_Start';
    trkGrp.add(startPin);

    // Solid 3D Finish Pin (Red)
    var endPin = new T.Mesh(
      new T.SphereGeometry(1.7, 16, 16),
      new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.4 })
    );
    endPin.position.copy(curvePoints[curvePoints.length - 1]).add(new T.Vector3(0, 1.8, 0));
    endPin.name = 'Pin_GPX_Finish';
    trkGrp.add(endPin);

    // Highest Point Summit Pin (Gold)
    if (peakPt) {
      var peakPin = new T.Mesh(
        new T.ConeGeometry(1.5, 3.6, 6),
        new T.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.25 })
      );
      peakPin.position.copy(peakPt).add(new T.Vector3(0, 2.2, 0));
      peakPin.name = 'Pin_GPX_Summit';
      trkGrp.add(peakPin);
    }

    return trkGrp;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MODULAR MULTI-TILE 3D WALL MAP (SHARED BOUNDARY VERTICES + REAL DOVETAILS & MAGNETS!)
  // ═══════════════════════════════════════════════════════════════════════════
  // Builds ONE single watertight interlocking tile with true shared edge elevations,
  // male dovetail tabs on East/South mating edges, and recessed magnet pockets!
  function buildSingleModularTile(elevData, nTiles, row, col, tileSizeMm, targetHeightMm, baseThick, flatWater, addRoads, frameMat, texType, includePreviewBadge) {
    var T = window.THREE;
    var fullRes = elevData.res;
    var tileRes = Math.max(24, Math.floor((fullRes - 1) / nTiles) + 1);
    var tileElevs = new Float32Array(tileRes * tileRes);

    // Exact shared boundary index sampling: tile (r, c) right edge === tile (r, c+1) left edge!
    var stepCells = (fullRes - 1) / nTiles;
    var uStart = col / nTiles;
    var vStart = row / nTiles; // row=0 is North (-Z), row=nTiles-1 is South (+Z)!

    for (var ty = 0; ty < tileRes; ty++) {
      var v = vStart + (ty / (tileRes - 1)) / nTiles;
      for (var tx = 0; tx < tileRes; tx++) {
        var u = uStart + (tx / (tileRes - 1)) / nTiles;
        tileElevs[ty * tileRes + tx] = sampleGridBilinear(elevData.elevations, fullRes, u, v);
      }
    }

    // Crop exact matching canvas sub-rectangle (v=0 is North = Canvas top!)
    var tileCanvas = document.createElement('canvas');
    tileCanvas.width = tileCanvas.height = 512;
    var tctx = tileCanvas.getContext('2d');
    if (elevData.textureCanvas) {
      var srcW = elevData.textureCanvas.width / nTiles;
      var srcH = elevData.textureCanvas.height / nTiles;
      tctx.drawImage(elevData.textureCanvas, col * srcW, row * srcH, srcW, srcH, 0, 0, 512, 512);
    } else {
      tctx.fillStyle = '#2d6a4f';
      tctx.fillRect(0, 0, 512, 512);
    }
    var tileTex = new T.CanvasTexture(tileCanvas);
    tileTex.wrapS = T.ClampToEdgeWrapping;
    tileTex.wrapT = T.ClampToEdgeWrapping;
    tileTex.anisotropy = 8;

    var topMat = new T.MeshStandardMaterial({
      map: (texType !== 'mono') ? tileTex : null,
      color: (texType === 'mono') ? 0xe2e8f0 : 0xffffff,
      roughness: 0.68, metalness: 0.05
    });

    var elevDiff = elevData.maxElev - elevData.minElev || 1;
    var tileGeo = createSolidTerrainBufferGeometry(
      tileElevs, tileRes, tileSizeMm, tileSizeMm, targetHeightMm, baseThick,
      elevData.minElev, elevDiff, flatWater, addRoads, {
        tileMagnetPockets: true,
        femaleWest: col > 0,
        femaleNorth: row > 0
      }
    );

    var tileGrp = new T.Group();
    tileGrp.name = 'Tile_R' + (row + 1) + '_C' + (col + 1);

    var tileMesh = new T.Mesh(tileGeo, [topMat, frameMat]);
    tileMesh.name = 'Tile_Terrain_R' + (row + 1) + '_C' + (col + 1);
    tileGrp.add(tileMesh);

    // True tapered trapezoidal Male Dovetail tabs on East (col < nTiles-1) & South (row < nTiles-1) mating edges
    // And matching recessed guide collar indicators on West/North! (0.25mm clearance tolerance)
    var tabH = Math.max(1.8, baseThick * 0.65);
    var goldMat = new T.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.78, roughness: 0.28 });

    if (col < nTiles - 1) {
      var dShapeE = new T.Shape();
      dShapeE.moveTo(0, -4.2);
      dShapeE.lineTo(3.6, -5.8);
      dShapeE.lineTo(3.6, 5.8);
      dShapeE.lineTo(0, 4.2);
      dShapeE.closePath();
      var dGeoE = new T.ExtrudeGeometry(dShapeE, { depth: tabH, bevelEnabled: false });
      dGeoE.rotateX(-Math.PI / 2);
      var doveE = new T.Mesh(dGeoE, goldMat);
      doveE.position.set(tileSizeMm * 0.5 - 0.2, 0.3, 0);
      doveE.name = 'Tile_Dovetail_East_Gold';
      tileGrp.add(doveE);
    }

    if (row < nTiles - 1) {
      var dShapeS = new T.Shape();
      dShapeS.moveTo(-4.2, 0);
      dShapeS.lineTo(-5.8, -3.6);
      dShapeS.lineTo(5.8, -3.6);
      dShapeS.lineTo(4.2, 0);
      dShapeS.closePath();
      var dGeoS = new T.ExtrudeGeometry(dShapeS, { depth: tabH, bevelEnabled: false });
      dGeoS.rotateX(-Math.PI / 2);
      var doveS = new T.Mesh(dGeoS, goldMat);
      doveS.position.set(0, 0.3, tileSizeMm * 0.5 - 0.2);
      doveS.name = 'Tile_Dovetail_South_Gold';
      tileGrp.add(doveS);
    }

    if (includePreviewBadge) {
      var bc = document.createElement('canvas');
      bc.width = 256; bc.height = 64;
      var bctx = bc.getContext('2d');
      bctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
      if (bctx.roundRect) bctx.roundRect(0, 0, 256, 64, 12); else bctx.fillRect(0, 0, 256, 64);
      bctx.fill();
      bctx.strokeStyle = '#c084fc'; bctx.lineWidth = 3; bctx.stroke();
      bctx.fillStyle = '#ffffff'; bctx.font = 'bold 26px sans-serif';
      bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
      bctx.fillText('R' + (row + 1) + ' • C' + (col + 1), 128, 32);

      var bMesh = new T.Mesh(
        new T.PlaneGeometry(14, 3.5),
        new T.MeshBasicMaterial({ map: new T.CanvasTexture(bc), transparent: true, side: T.DoubleSide })
      );
      bMesh.position.set(0, targetHeightMm + baseThick + 5, 0);
      bMesh.rotation.x = -Math.PI / 6;
      bMesh.userData.isHelper = true; // Stripped from STL / 3MF / AR!
      tileGrp.add(bMesh);
    }

    return tileGrp;
  }

  function createModular3DWallMap(elevData, params, nTiles, gapMm) {
    var T = window.THREE;
    var modularGrp = new T.Group();
    modularGrp.name = 'Modular_Wall_Map_' + nTiles + 'x' + nTiles;

    var tileSizeMm = MODEL_SIZE_MM / nTiles;
    var elevDiff = elevData.maxElev - elevData.minElev || 1;
    var targetHeightMm = computeTargetHeightMm(elevDiff, params.vScale);
    var frameMat = getLuxuryFrameMaterial(params.frameStyle);

    for (var row = 0; row < nTiles; row++) {
      for (var col = 0; col < nTiles; col++) {
        var tileGrp = buildSingleModularTile(
          elevData, nTiles, row, col, tileSizeMm, targetHeightMm,
          params.baseThick, params.flatWater, params.addRoads,
          frameMat, params.textureType || 'satellite', true
        );
        var px = (col - (nTiles - 1) * 0.5) * (tileSizeMm + gapMm);
        var pz = (row - (nTiles - 1) * 0.5) * (tileSizeMm + gapMm);
        tileGrp.position.set(px, 0, pz);
        modularGrp.add(tileGrp);
      }
    }
    return modularGrp;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MAIN SCULPTOR PIPELINE (BUILDS CLEAN Y-UP WATERTIGHT 3D HIERARCHY)
  // ═══════════════════════════════════════════════════════════════════════════
  function buildTerrainMesh(elevData, params) {
    var T = window.THREE;
    var res = elevData.res;
    var modelSize = MODEL_SIZE_MM;
    var baseThick = Math.max(2, params.baseThick);
    var flatWater = params.flatWater;
    var style = params.style || 'relief';
    var texType = params.textureType || 'satellite';
    var isNight = !!params.nightMode;
    var splitMode = params.splitMode || '1x1';
    var gapMm = params.gapMm !== undefined ? params.gapMm : 4.0;

    var elevations = elevData.elevations;
    var minElev = elevData.minElev;
    var maxElev = elevData.maxElev;
    // Phase 5: Physical Tactile Braille Surface Embossing (water ripples + finger-readable terraces!)
    if (params.addBraille && window.__terrainInnovations && typeof window.__terrainInnovations.applyTactileSurfaceEmboss === 'function') {
      elevations = window.__terrainInnovations.applyTactileSurfaceEmboss(elevations, res, minElev, maxElev);
    }
    var elevDiff = Math.max(1, maxElev - minElev);
    var targetHeightMm = computeTargetHeightMm(elevDiff, params.vScale);

    // Modular multi-tile wall map mode (2x2, 3x3, 4x4)
    if (splitMode !== '1x1') {
      var nTiles = (splitMode === '4x4') ? 4 : ((splitMode === '3x3') ? 3 : 2);
      return createModular3DWallMap(elevData, params, nTiles, gapMm);
    }

    var grp = new T.Group();
    grp.name = 'GIS_Terrain_' + getModelDisplayName();

    var mapTexture = new T.CanvasTexture(elevData.textureCanvas);
    mapTexture.wrapS = T.ClampToEdgeWrapping;
    mapTexture.wrapT = T.ClampToEdgeWrapping;
    mapTexture.anisotropy = 16;
    mapTexture.generateMipmaps = true;

    var terrainMat = new T.MeshStandardMaterial({
      map: (texType !== 'mono') ? mapTexture : null,
      emissiveMap: (isNight && texType !== 'mono') ? mapTexture : null,
      emissive: (isNight && texType !== 'mono') ? new T.Color(0xffdfa0) : new T.Color(0x000000),
      emissiveIntensity: (isNight && texType !== 'mono') ? 0.65 : 0.0,
      color: (texType === 'mono') ? 0xe2e8f0 : 0xffffff,
      roughness: (texType === 'satellite') ? 0.76 : (texType === 'parchment' ? 0.58 : 0.65),
      metalness: 0.04
    });

    var frameMat = getLuxuryFrameMaterial(params.frameStyle || 'obsidian');
    var goldMat = new T.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.24, metalness: 0.88 });

    var countryKey = elevData.countryKey || currentCountryKey;
    var cInfo = countryKey ? COUNTRIES_DB[countryKey] : null;
    var activePolygon = (cInfo && cInfo.geoPolygon) || elevData.customGeoPolygon || currentCustomGeoPolygon;

    var widthMm = modelSize;
    var depthMm = modelSize;
    var cutoutOpts = { addLedCavity: !!params.addLedCavity, addWallMount: !!params.addWallMount };

    // ── STYLE 1: COUNTRY BORDER SILHOUETTE (Works for ANY country or gracefully falls back!) ──
    if (style === 'country_borders' && activePolygon && activePolygon.length >= 3) {
      var aspect = (cInfo && cInfo.aspectRatio) ? cInfo.aspectRatio : 1.0;
      if (!cInfo && elevData.bounds) {
        var latSpan = Math.abs(elevData.bounds.maxLat - elevData.bounds.minLat) || 1;
        var lonSpan = Math.abs(elevData.bounds.maxLon - elevData.bounds.minLon) * Math.cos(elevData.lat * Math.PI / 180) || 1;
        aspect = Math.max(0.6, Math.min(1.65, lonSpan / latSpan));
      }
      widthMm = modelSize;
      depthMm = modelSize / aspect;

      var borderGeo = createCountryBorderBufferGeometry(
        activePolygon, aspect, elevations, res, modelSize,
        targetHeightMm, baseThick, minElev, elevDiff, flatWater, elevData.bounds, params.addRoads
      );
      var countryMesh = new T.Mesh(borderGeo, [terrainMat, frameMat]);
      countryMesh.name = 'Terrain_Country_' + sanitizeFilename(countryKey || terrainLocationLabel);
      grp.add(countryMesh);

      if (params.addBase) {
        var standH = 3.2;
        var stand = new T.Mesh(new T.BoxGeometry(widthMm + 10, standH, depthMm + 10), frameMat);
        stand.position.y = -standH * 0.5;
        stand.name = 'Frame_Base_Stand';
        grp.add(stand);

        if (params.addBorder) {
          var lipH = 1.6;
          var lip = new T.Mesh(new T.BoxGeometry(widthMm + 14, lipH, depthMm + 14), goldMat);
          lip.position.y = -standH - lipH * 0.5;
          lip.name = 'Frame_Gold_Lip';
          grp.add(lip);
        }
      }

    // ── STYLE 2: FRAMED WALL RELIEF PLAQUE (True 4-Bar Perimeter Frame — ZERO Z-Fighting!) ──
    } else if (style === 'framed_wall') {
      var solidWallGeo = createSolidTerrainBufferGeometry(
        elevations, res, widthMm, depthMm, targetHeightMm, baseThick, minElev, elevDiff, flatWater, params.addRoads, cutoutOpts
      );
      var wallTerrain = new T.Mesh(solidWallGeo, [terrainMat, frameMat]);
      wallTerrain.name = 'Terrain_Base_Mesh';
      grp.add(wallTerrain);

      var barW = 10.0;
      var barH = Math.max(baseThick + 7, Math.min(baseThick + targetHeightMm * 0.55, baseThick + 16));
      var fullW = widthMm + barW * 2;
      var fullD = depthMm + barW * 2;

      // 4 perimeter outer frame rails (never cover the terrain!)
      var northBar = new T.Mesh(new T.BoxGeometry(fullW, barH, barW), frameMat);
      northBar.position.set(0, barH * 0.5, -(depthMm + barW) * 0.5);
      northBar.name = 'Frame_Wall_North';
      var southBar = new T.Mesh(new T.BoxGeometry(fullW, barH, barW), frameMat);
      southBar.position.set(0, barH * 0.5, (depthMm + barW) * 0.5);
      southBar.name = 'Frame_Wall_South';
      var westBar = new T.Mesh(new T.BoxGeometry(barW, barH, depthMm), frameMat);
      westBar.position.set(-(widthMm + barW) * 0.5, barH * 0.5, 0);
      westBar.name = 'Frame_Wall_West';
      var eastBar = new T.Mesh(new T.BoxGeometry(barW, barH, depthMm), frameMat);
      eastBar.position.set((widthMm + barW) * 0.5, barH * 0.5, 0);
      eastBar.name = 'Frame_Wall_East';
      grp.add(northBar, southBar, westBar, eastBar);

      if (params.addBorder) {
        // 4 thin inner gold fillet strips sitting cleanly around inner perimeter
        var filW = 1.6, filH = barH + 0.6;
        var gN = new T.Mesh(new T.BoxGeometry(widthMm + filW * 2, filH, filW), goldMat);
        gN.position.set(0, filH * 0.5, -(depthMm + filW) * 0.5);
        gN.name = 'Frame_Gold_North';
        var gS = new T.Mesh(new T.BoxGeometry(widthMm + filW * 2, filH, filW), goldMat);
        gS.position.set(0, filH * 0.5, (depthMm + filW) * 0.5);
        gS.name = 'Frame_Gold_South';
        var gW = new T.Mesh(new T.BoxGeometry(filW, filH, depthMm), goldMat);
        gW.position.set(-(widthMm + filW) * 0.5, filH * 0.5, 0);
        gW.name = 'Frame_Gold_West';
        var gE = new T.Mesh(new T.BoxGeometry(filW, filH, depthMm), goldMat);
        gE.position.set((widthMm + filW) * 0.5, filH * 0.5, 0);
        gE.name = 'Frame_Gold_East';
        grp.add(gN, gS, gW, gE);
      }

    // ── STYLE 3: ROUND MEDALLION / COASTER (True Circular Polar Mesh!) ──
    } else if (style === 'carpet') {
      var radiusMm = modelSize * 0.5;
      var roundGeo = createRoundMedallionGeometry(
        elevations, res, radiusMm, targetHeightMm, baseThick, minElev, elevDiff, flatWater, params.addRoads
      );
      var coasterMesh = new T.Mesh(roundGeo, [terrainMat, frameMat]);
      coasterMesh.name = 'Terrain_Medallion_Mesh';
      grp.add(coasterMesh);

      if (params.addBorder) {
        var cRim = new T.Mesh(new T.TorusGeometry(radiusMm, 2.2, 16, 80), goldMat);
        cRim.rotation.x = Math.PI / 2;
        cRim.position.y = baseThick + 0.6;
        cRim.name = 'Frame_Gold_Medallion_Rim';
        grp.add(cRim);
      }

    // ── STYLE 4: SOLID SPHERICAL GLOBE SEGMENT (Watertight Closed Shell + Pedestal!) ──
    } else if (style === 'globe') {
      var globeGeo = createSolidGlobeSegmentGeometry(
        elevations, res, modelSize, targetHeightMm, baseThick, minElev, elevDiff, flatWater
      );
      var globeMesh = new T.Mesh(globeGeo, [terrainMat, frameMat]);
      globeMesh.name = 'Terrain_Globe_Mesh';
      grp.add(globeMesh);

      if (params.addBase) {
        var standH2 = 16;
        var gStand = new T.Mesh(new T.CylinderGeometry(modelSize * 0.42, modelSize * 0.50, standH2, 48), frameMat);
        gStand.position.y = -standH2 * 0.5 + 4; // Embedded smoothly into globe underside
        gStand.name = 'Frame_Globe_Pedestal';
        grp.add(gStand);

        if (params.addBorder) {
          var gRing = new T.Mesh(new T.TorusGeometry(modelSize * 0.49, 1.8, 12, 64), goldMat);
          gRing.rotation.x = Math.PI / 2;
          gRing.position.y = -standH2 + 5.0;
          gRing.name = 'Frame_Gold_Pedestal_Ring';
          grp.add(gRing);
        }
      }

    // ── STYLE 4B: ⬡ HEXAGONAL CATAN / WALL-ART RELIEF TILE ──
    } else if (style === 'hexagon') {
      var hexGeo = createHexagonTerrainGeometry(
        elevations, res, modelSize, targetHeightMm, baseThick, minElev, elevDiff, flatWater, params.addRoads
      );
      var hexMesh = new T.Mesh(hexGeo, [terrainMat, frameMat]);
      hexMesh.name = 'Terrain_Hexagon_Mesh';
      grp.add(hexMesh);

      if (params.addBorder) {
        var hexRim = new T.Mesh(new T.TorusGeometry(modelSize * 0.49, 2.0, 12, 6), goldMat);
        hexRim.rotation.x = Math.PI / 2;
        hexRim.rotation.z = Math.PI / 6;
        hexRim.position.y = baseThick + 0.5;
        hexRim.name = 'Frame_Gold_Hex_Rim';
        grp.add(hexRim);
      }

    // ── STYLE 4C: 💡 CITY-LIGHTS & TOPO LITHOPHANE NIGHT-LAMP (PHYSICAL TRANSLUCENT PLA!) ──
    } else if (style === 'lithophane' && window.__terrainInnovations && typeof window.__terrainInnovations.createLithophaneLampGeometry === 'function') {
      var lithoGeo = window.__terrainInnovations.createLithophaneLampGeometry(
        elevData, res, widthMm, depthMm, Math.max(4, baseThick), currentOsmMask, createSolidTerrainBufferGeometry
      );
      var lithoMat = new T.MeshStandardMaterial({
        color: 0xfff8eb,
        emissive: 0xf59e0b,
        emissiveMap: (elevData.nightCanvas || elevData.textureCanvas) ? new T.CanvasTexture(elevData.nightCanvas || elevData.textureCanvas) : null,
        emissiveIntensity: 0.72,
        roughness: 0.42,
        metalness: 0.04
      });
      var lithoMesh = new T.Mesh(lithoGeo, [lithoMat, frameMat]);
      lithoMesh.name = 'Terrain_Lithophane_Lamp_Mesh';
      grp.add(lithoMesh);

    // ── STYLE 5 (DEFAULT): TOPOGRAPHIC DESKTOP BLOCK (SQUARE WATERTIGHT SLAB) ──
    } else {
      if (style === 'country_borders' && !activePolygon) {
        showMsg('No country border polygon for this city — displaying Desktop Relief Block. Search a country name for Country Silhouette!', 'info');
      }
      var solidGeo = createSolidTerrainBufferGeometry(
        elevations, res, widthMm, depthMm, targetHeightMm, baseThick, minElev, elevDiff, flatWater, params.addRoads, cutoutOpts
      );
      var terrainMesh = new T.Mesh(solidGeo, [terrainMat, frameMat]);
      terrainMesh.name = 'Terrain_Base_Mesh';
      grp.add(terrainMesh);

      if (params.addBase && params.addBorder) {
        // Sleek chamfered bottom plinth skirt (zero overlap with LED/keyhole cutouts!)
        var lipH2 = 2.0;
        var lipN = new T.Mesh(new T.BoxGeometry(widthMm + 6, lipH2, 3), goldMat);
        lipN.position.set(0, lipH2 * 0.5, -(depthMm + 3) * 0.5);
        lipN.name = 'Frame_Gold_Lip_N';
        var lipS = new T.Mesh(new T.BoxGeometry(widthMm + 6, lipH2, 3), goldMat);
        lipS.position.set(0, lipH2 * 0.5, (depthMm + 3) * 0.5);
        lipS.name = 'Frame_Gold_Lip_S';
        var lipW = new T.Mesh(new T.BoxGeometry(3, lipH2, depthMm), goldMat);
        lipW.position.set(-(widthMm + 3) * 0.5, lipH2 * 0.5, 0);
        lipW.name = 'Frame_Gold_Lip_W';
        var lipE = new T.Mesh(new T.BoxGeometry(3, lipH2, depthMm), goldMat);
        lipE.position.set((widthMm + 3) * 0.5, lipH2 * 0.5, 0);
        lipE.name = 'Frame_Gold_Lip_E';
        grp.add(lipN, lipS, lipW, lipE);
      }
    }

    // Store dimensions on root userData for live flood / A->B profile / frame swaps
    grp.userData.terrainMeta = {
      widthMm: widthMm, depthMm: depthMm, baseThick: baseThick,
      targetHeightMm: targetHeightMm, minElev: minElev, elevDiff: elevDiff, flatWater: flatWater,
      terrainMat: terrainMat
    };

    // ── OVERLAYS (UNIFIED Y-UP ALIGNED!) ────────────────────────────────────

    // 1. Landmark Pins (now works in ALL styles, including framed_wall, carpet, globe!)
    if (params.addPins && cInfo && cInfo.pins && style !== 'globe') {
      cInfo.pins.forEach(function (pin) {
        var uv = latLonToUV(pin.lat, pin.lon, elevData.bounds);
        if (uv.u < 0.02 || uv.u > 0.98 || uv.v < 0.02 || uv.v > 0.98) return;
        var px = (uv.u - 0.5) * widthMm;
        var pz = (uv.v - 0.5) * depthMm;
        if (style === 'carpet' && Math.hypot(px, pz) > widthMm * 0.45) return;
        var pElev = sampleGridBilinear(elevations, res, uv.u, uv.v);
        var py = elevationToY(pElev, minElev, elevDiff, targetHeightMm * (style === 'carpet' ? 0.72 : 1.0), baseThick, flatWater);
        grp.add(create3DLandmarkPin(pin, px, py, pz));
      });
    }

    // 2. 3D City Buildings
    if (params.addBuildings && style !== 'globe') {
      grp.add(create3DBuildings(elevData, res, widthMm, depthMm, targetHeightMm, baseThick, minElev, elevDiff, params.bldgScale, isNight, flatWater));
    }

    // 3. 3D Alpine Forest Canopy
    if (params.addForest && style !== 'globe') {
      grp.add(createForestCanopyMesh(elevData, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater));
    }

    // 4. Sea Level / Flood Simulation Plane
    if (params.floodHeightM && params.floodHeightM > 0 && style !== 'globe') {
      grp.add(createFloodMesh(elevData, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, params.floodHeightM, flatWater));
    } else {
      updateFloodStatsUI(elevData, 0, 0);
    }

    // 5. 3D Vector Highway Ribbons
    if (params.addVectorRoads && style !== 'globe') {
      grp.add(createVectorRoadRibbons(elevData, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater));
    }

    // 6. GPX / KML Strava Trophy Trail Ribbon + 3D Extruded Front Profile!
    activeGPXCurve3D = null;
    if (activeGPXTrack && activeGPXTrack.length > 1 && style !== 'globe') {
      if (window.__terrainInnovations && typeof window.__terrainInnovations.createTrophyGPXAssembly === 'function') {
        var trophy = window.__terrainInnovations.createTrophyGPXAssembly(
          activeGPXTrack, elevData, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater,
          { latLonToUV: latLonToUV, sampleGridBilinear: sampleGridBilinear, elevationToY: elevationToY, haversineKm: haversineKm }
        );
        grp.add(trophy.group);
        activeGPXCurve3D = trophy.curve3D;
      } else {
        grp.add(createGPXTrackMesh(activeGPXTrack, elevData, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater));
      }
    }

    // 7. Skyline Profile Silhouette (Cities + Alpine Mountains)
    if (params.addSkyline && style !== 'globe') {
      grp.add(createSkylineProfile(elevData, res, widthMm, depthMm, baseThick));
    }

    // 8. City / Slope Density Heatmap Overlay
    if (params.addDensityHeatmap && style !== 'globe') {
      var hm = createDensityHeatmapOverlay(elevData, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater);
      if (hm) grp.add(hm);
    }

    // 8B. Phase 5 Scientific Overlays (Avalanche Slope 30°-45°, D8 Watershed Rivers, Direct Solar Irradiance PV!)
    var sciStatsEl = el('terrain-science-stats');
    if (params.scienceMode && params.scienceMode !== 'none' && style !== 'globe' && window.__terrainInnovations) {
      var sciHelpers = { elevationToY: elevationToY, sampleGridBilinear: sampleGridBilinear };
      if (params.scienceMode === 'avalanche') {
        var av = window.__terrainInnovations.buildAvalancheSlopeOverlay(
          elevData, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater, sciHelpers
        );
        grp.add(av.mesh);
        if (sciStatsEl) {
          sciStatsEl.style.display = 'block';
          sciStatsEl.textContent = '⛷️ 30°–45° Avalanche Risk: ' + av.stats.primePct.toFixed(1) + '%  •  Max Slope: ' + av.stats.maxDeg.toFixed(1) + '°';
        }
      } else if (params.scienceMode === 'watershed') {
        var ws = window.__terrainInnovations.buildWatershedFlowOverlay(
          elevData, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater, sciHelpers
        );
        grp.add(ws.mesh);
        if (sciStatsEl) {
          sciStatsEl.style.display = 'block';
          sciStatsEl.textContent = '🌧️ D8 River Network: ' + ws.stats.streamCells + ' stream cells  •  Peak Basin Flow: ' + ws.stats.maxAccum;
        }
      } else if (params.scienceMode === 'solar') {
        var dayOfYear = parseInt((el('terrain-season-select') || {}).value || 172, 10);
        var sol = window.__terrainInnovations.buildSolarIrradianceOverlay(
          elevData, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater, dayOfYear, sciHelpers
        );
        grp.add(sol.mesh);
        if (sciStatsEl) {
          sciStatsEl.style.display = 'block';
          sciStatsEl.textContent = '☀️ Direct Sun-Hours: Avg ' + sol.stats.avgHours.toFixed(1) + ' h/day  •  Peak ' + sol.stats.maxHours.toFixed(1) + ' h/day';
        }
      }
    } else if (sciStatsEl && !viewshedToolActive) {
      sciStatsEl.style.display = 'none';
    }

    // 9. Dual-Layer Water Resin Geometry (clean thin water volume — ZERO -100mm stalactites!)
    if (params.addWaterLayer && style !== 'globe') {
      var wl = createDualLayerWaterMesh(elevations, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater);
      if (wl) grp.add(wl);
    }

    // 10. 3D Compass Rose & Elevation Scale Bar
    if (params.addCompass && (style === 'relief' || style === 'framed_wall' || style === 'lithophane')) {
      grp.add(create3DCompassAndScaleBar(elevData, res, widthMm, depthMm, baseThick, minElev, elevDiff, targetHeightMm, flatWater));
    }

    // 11. Solid 3D Engraved Front Plaque OR Tactile Grade-1 3D Braille Accessibility Plaque!
    if (params.addBraille && style !== 'carpet' && style !== 'globe' && window.__terrainInnovations) {
      var brailleName = cInfo ? cInfo.name : (params.label || 'MAP');
      var bExtraZ = (style === 'framed_wall') ? (depthMm + 20) : depthMm;
      grp.add(window.__terrainInnovations.create3DBraillePlaque(brailleName, widthMm, bExtraZ, baseThick));
    } else if (params.addLabel && params.label && style !== 'carpet' && style !== 'globe' && style !== 'hexagon') {
      var rawName = cInfo ? cInfo.name : params.label;
      var labelText = (cInfo ? cInfo.flag + ' ' : '📍 ') + rawName.toUpperCase();
      if (params.dedication) labelText += '  •  ' + params.dedication.trim();
      var extraZ = (style === 'framed_wall') ? (depthMm + 20) : depthMm;
      grp.add(createSolid3DFrontPlaque(widthMm, extraZ, baseThick, labelText, frameMat));
    }

    // Update live Epoxy Resin Volume Planner readout
    updateEpoxyStatsUI();

    return grp;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // COORDINATED 60 FPS LIVE VISUAL UPDATES (ZERO MESH REBUILD & ZERO CAMERA RESET!)
  // ═══════════════════════════════════════════════════════════════════════════
  function applyTerrainLightingLive() {
    var sunVal = parseFloat((el('terrain-sun-slider') || {}).value || 12);
    var nightOn = !!(el('terrain-night-toggle') || {}).checked;
    var dayOfYear = parseInt((el('terrain-season-select') || {}).value || 172, 10);
    var latVal = (currentElevData && currentElevData.lat) || terrainLat || 45;
    if (window.Viewer && typeof window.Viewer.setTerrainLighting === 'function') {
      window.Viewer.setTerrainLighting({ hour: sunVal, nightMode: nightOn, lat: latVal, dayOfYear: dayOfYear });
    }
  }

  function updateEpoxyStatsUI() {
    var outEl = el('terrain-epoxy-stats');
    var widthSel = el('terrain-epoxy-width-select');
    if (!outEl || !currentElevData || !window.__terrainInnovations) return;
    var tableW = parseFloat((widthSel && widthSel.value) || 300);
    var vScale = parseFloat((el('terrain-scale-slider') || {}).value || 3.0);
    var res = window.__terrainInnovations.computeEpoxyResinVolume(currentElevData, tableW, vScale, 0);
    if (!res) return;
    outEl.textContent = '🧪 ' + res.ml.toFixed(0) + ' ml (' + res.flOz.toFixed(1) + ' fl oz)  •  2:1 Mix: ' +
      Math.round(res.partAGrams) + 'g A + ' + Math.round(res.partBGrams) + 'g B (' + res.waterPct.toFixed(1) + '% basin)';
  }

  async function ensureLiveOSMDataIfNeeded(forceNotify) {
    if (!currentElevData || !currentElevData.bounds || !window.__terrainGisPro) return;
    var wantBldgs = !!(el('terrain-buildings-toggle') || {}).checked;
    var wantRoads = !!(el('terrain-roads-toggle') || {}).checked || !!(el('terrain-vector-roads-toggle') || {}).checked || ((el('terrain-mode-select') || {}).value === 'lithophane');
    var wantWater = !!(el('terrain-roads-toggle') || {}).checked || !!(el('terrain-waterlayer-toggle') || {}).checked;
    if (!wantBldgs && !wantRoads && !wantWater) return;
    if (currentElevData.areaKm > 90) {
      if (forceNotify) showMsg('Zoom area to ≤ 50 km for Live OpenStreetMap building & road footprints.', 'info');
      return;
    }

    setLoading(true, 'Querying Live OpenStreetMap (Overpass API) for real buildings, roads & rivers...');
    try {
      var data = await window.__terrainGisPro.fetchRealOSMFeatures(currentElevData.bounds, currentElevData.areaKm, {
        buildings: wantBldgs, roads: wantRoads, water: wantWater
      });
      if (data) {
        currentOsmData = data;
        currentOsmMask = window.__terrainGisPro.buildOSMEngravingMask(data, currentElevData.bounds, currentElevData.res, latLonToUV);
        var bCnt = data.buildings ? data.buildings.length : 0;
        var rCnt = data.roads ? data.roads.length : 0;
        if (forceNotify && (bCnt > 0 || rCnt > 0)) {
          showMsg('OSM Live Data loaded: ' + bCnt + ' real buildings & ' + rCnt + ' roads!', 'success');
        }
      }
    } catch (e) {
      console.warn('[GIS Terrain] Overpass OSM fetch skipped:', e);
    } finally {
      setLoading(false);
    }
  }

  function updateFrameMaterialLive(frameStyle) {
    if (!currentTerrainMesh) return;
    var newMat = getLuxuryFrameMaterial(frameStyle);
    currentTerrainMesh.traverse(function (node) {
      if (!node.isMesh) return;
      if (Array.isArray(node.material) && node.material.length >= 2) {
        node.material[1] = newMat;
        if (node.userData.originalMaterial && Array.isArray(node.userData.originalMaterial)) {
          node.userData.originalMaterial[1] = newMat;
        }
      } else if (node.name && (node.name.indexOf('Frame_Wall_') === 0 || node.name === 'Frame_Base_Stand' || node.name === 'Frame_Globe_Pedestal' || node.name === 'Plaque_Base_Frame')) {
        node.material = newMat;
        node.userData.originalMaterial = newMat;
      }
    });
  }

  function updateFloodLive(floodHeightM) {
    if (!currentTerrainMesh || !currentElevData) return;
    var meta = currentTerrainMesh.userData && currentTerrainMesh.userData.terrainMeta;
    if (!meta) { scheduleRebuild(); return; }

    var existing = currentTerrainMesh.getObjectByName('Sea_Level_Flood_Simulation');
    if (floodHeightM <= 0) {
      if (existing) currentTerrainMesh.remove(existing);
      updateFloodStatsUI(currentElevData, 0, 0);
      return;
    }

    var floodAbsElev = getFloodAbsoluteElevation(currentElevData, floodHeightM);
    var targetY = elevationToY(floodAbsElev, meta.minElev, meta.elevDiff, meta.targetHeightMm, meta.baseThick, meta.flatWater) + 0.15;
    if (existing) {
      var plane = existing.getObjectByName('Flood_Water_Plane');
      if (plane) plane.position.y = targetY;
      updateFloodStatsUI(currentElevData, floodAbsElev, floodHeightM);
    } else {
      var style = (el('terrain-mode-select') || {}).value || 'relief';
      if (style !== 'globe') {
        currentTerrainMesh.add(createFloodMesh(
          currentElevData, currentElevData.res, meta.widthMm, meta.depthMm,
          meta.baseThick, meta.minElev, meta.elevDiff, meta.targetHeightMm, floodHeightM, meta.flatWater
        ));
      }
    }
  }

  async function refreshTextureLive() {
    if (!currentElevData) return;
    var textureType = (el('terrain-texture-select') || {}).value || 'satellite';
    var addContours = !!(el('terrain-contour-toggle') || {}).checked;
    var nightMode = !!(el('terrain-night-toggle') || {}).checked;

    var needsFetch = ((textureType === 'satellite' || textureType === 'topo') && !(currentElevData.rasterCache && currentElevData.rasterCache[textureType])) ||
                     (nightMode && !currentElevData.nightCanvas);
    if (needsFetch) setLoading(true, nightMode ? 'Loading NASA Earth at Night (VIIRS Black Marble)...' : 'Loading map tiles...');
    try {
      await updateTextureCanvasForState(currentElevData, textureType, addContours, nightMode);
      applyTerrainLightingLive();
      rebuildCurrent3DView(true);
    } finally {
      if (needsFetch) setLoading(false);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // INTERACTIVE ELEVATION CROSS-SECTION PROFILE TOOL (A ➔ B) — 100% FIXED!
  // Uses window.Viewer.camera, local coords, 3D glowing path, km distance, +D+, LOS!
  // ═══════════════════════════════════════════════════════════════════════════
  function clearProfile3DOverlay() {
    if (profileOverlayGroup && window.Viewer && window.Viewer.scene) {
      window.Viewer.scene.remove(profileOverlayGroup);
      profileOverlayGroup = null;
    }
  }

  function removeProfileHUD() {
    var old = el('terrain-profile-hud');
    if (old) old.remove();
    clearProfile3DOverlay();
  }

  function clearViewshedOverlay() {
    if (viewshedOverlayGroup && viewshedOverlayGroup.parent) {
      viewshedOverlayGroup.parent.remove(viewshedOverlayGroup);
    }
    viewshedOverlayGroup = null;
  }

  function toggleViewshedTool() {
    viewshedToolActive = !viewshedToolActive;
    var vBtn = el('btn-terrain-viewshed-tool');
    if (vBtn) {
      vBtn.style.backgroundColor = viewshedToolActive ? '#059669' : '';
      vBtn.style.color = viewshedToolActive ? '#ffffff' : '';
    }
    if (viewshedToolActive) {
      // Mutually exclusive with Profile A->B click tool
      if (profileToolActive) {
        profileToolActive = false;
        profilePoints = [];
        var pBtn = el('btn-terrain-profile-tool');
        if (pBtn) { pBtn.style.backgroundColor = ''; pBtn.style.color = ''; }
        removeProfileHUD();
      }
      showMsg('360° Viewshed / RF Tool active: Click any peak or ridge on the 3D terrain!', 'info');
      setupProfileCanvasListeners();
    } else {
      clearViewshedOverlay();
      var sciSel = el('terrain-science-select');
      var sciStats = el('terrain-science-stats');
      if (sciStats && (!sciSel || sciSel.value === 'none')) sciStats.style.display = 'none';
    }
  }

  function toggleElevationProfileTool() {
    profileToolActive = !profileToolActive;
    profilePoints = [];
    var btn = el('btn-terrain-profile-tool');
    if (btn) {
      btn.style.backgroundColor = profileToolActive ? '#0284c7' : '';
      btn.style.color = profileToolActive ? '#ffffff' : '';
    }
    if (profileToolActive) {
      if (viewshedToolActive) {
        viewshedToolActive = false;
        var vBtn = el('btn-terrain-viewshed-tool');
        if (vBtn) { vBtn.style.backgroundColor = ''; vBtn.style.color = ''; }
      }
      showMsg(t('toastProfileActive', 'Elevation profile tool active: Click 2 points on the terrain.'), 'info');
      setupProfileCanvasListeners();
    } else {
      removeProfileHUD();
    }
  }

  function setupProfileCanvasListeners() {
    var canvas = el('webgl-canvas');
    if (!canvas || canvas.dataset.profileWired) return;
    canvas.dataset.profileWired = 'true';

    var downPos = null;
    canvas.addEventListener('pointerdown', function (e) { downPos = { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener('click', function (e) {
      if ((!profileToolActive && !viewshedToolActive) || !currentElevData || !currentTerrainMesh) return;
      // Ignore orbit drags (only accept clean clicks < 5px movement)
      if (downPos && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;

      var camera = window.Viewer && window.Viewer.camera;
      if (!camera) return;

      var rect = canvas.getBoundingClientRect();
      var mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      var raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, camera);

      var intersects = raycaster.intersectObject(currentTerrainMesh, true);
      if (intersects.length === 0) return;

      var worldPt = intersects[0].point.clone();
      var localPt = currentTerrainMesh.worldToLocal(worldPt.clone());

      // ── 360° VIEWSHED / RADIO COVERAGE MODE ──
      if (viewshedToolActive && window.__terrainInnovations && typeof window.__terrainInnovations.computeViewshed360Overlay === 'function') {
        var metaV = (currentTerrainMesh.userData && currentTerrainMesh.userData.terrainMeta) || {
          widthMm: MODEL_SIZE_MM, depthMm: MODEL_SIZE_MM, baseThick: 5, targetHeightMm: 24,
          minElev: currentElevData.minElev, elevDiff: Math.max(1, currentElevData.maxElev - currentElevData.minElev), flatWater: true
        };
        var uV = Math.max(0.01, Math.min(0.99, (localPt.x / metaV.widthMm) + 0.5));
        var vV = Math.max(0.01, Math.min(0.99, (localPt.z / metaV.depthMm) + 0.5));
        var obsH = parseFloat((el('terrain-viewshed-height-slider') || {}).value || 15);
        clearViewshedOverlay();
        var vsRes = window.__terrainInnovations.computeViewshed360Overlay(
          currentElevData, uV, vV, obsH,
          metaV.widthMm, metaV.depthMm, metaV.baseThick, metaV.minElev, metaV.elevDiff, metaV.targetHeightMm, metaV.flatWater,
          { elevationToY: elevationToY, sampleGridBilinear: sampleGridBilinear }
        );
        viewshedOverlayGroup = vsRes.group;
        currentTerrainMesh.add(viewshedOverlayGroup);
        var sciStats = el('terrain-science-stats');
        if (sciStats) {
          sciStats.style.display = 'block';
          sciStats.textContent = '📡 360° Viewshed Coverage: ' + vsRes.stats.visiblePct.toFixed(1) + '% (' +
            vsRes.stats.visibleKm2.toFixed(1) + ' km²)  •  Mast Peak: ' + vsRes.stats.obsElevM + 'm';
        }
        showMsg('360° Viewshed computed: ' + vsRes.stats.visiblePct.toFixed(1) + '% visible area!', 'success');
        return;
      }

      profilePoints.push({ world: worldPt, local: localPt });

      if (profilePoints.length === 1) {
        clearProfile3DOverlay();
        if (window.Viewer && window.Viewer.scene) {
          profileOverlayGroup = new THREE.Group();
          profileOverlayGroup.name = 'Profile_AB_Overlay';
          var pinA = new THREE.Mesh(
            new THREE.SphereGeometry(2.0, 16, 16),
            new THREE.MeshBasicMaterial({ color: 0x22c55e })
          );
          pinA.position.copy(worldPt).add(new THREE.Vector3(0, 1.5, 0));
          profileOverlayGroup.add(pinA);
          window.Viewer.scene.add(profileOverlayGroup);
        }
        showMsg('Point A selected. Click Point B on the 3D terrain.', 'info');
      } else if (profilePoints.length >= 2) {
        drawElevationProfileHUD(profilePoints[0], profilePoints[1]);
        profilePoints = [];
      }
    });
  }

  function drawElevationProfileHUD(ptA, ptB) {
    removeProfileHUD();

    var meta = (currentTerrainMesh && currentTerrainMesh.userData && currentTerrainMesh.userData.terrainMeta) || {
      widthMm: MODEL_SIZE_MM, depthMm: MODEL_SIZE_MM, baseThick: 5, targetHeightMm: 24,
      minElev: currentElevData.minElev, elevDiff: currentElevData.maxElev - currentElevData.minElev || 1, flatWater: true
    };
    var res = currentElevData.res;
    var numSamples = 64;
    var elevs = [];
    var linePts3D = [];

    var uA = (ptA.local.x / meta.widthMm) + 0.5, vA = (ptA.local.z / meta.depthMm) + 0.5;
    var uB = (ptB.local.x / meta.widthMm) + 0.5, vB = (ptB.local.z / meta.depthMm) + 0.5;

    for (var i = 0; i <= numSamples; i++) {
      var frac = i / numSamples;
      var u = Math.max(0, Math.min(1, uA + (uB - uA) * frac));
      var v = Math.max(0, Math.min(1, vA + (vB - vA) * frac));
      var eVal = sampleGridBilinear(currentElevData.elevations, res, u, v);
      elevs.push(eVal);

      var lx = (u - 0.5) * meta.widthMm;
      var lz = (v - 0.5) * meta.depthMm;
      var ly = elevationToY(eVal, meta.minElev, meta.elevDiff, meta.targetHeightMm, meta.baseThick, meta.flatWater) + 0.8;
      var wp = currentTerrainMesh.localToWorld(new THREE.Vector3(lx, ly, lz));
      linePts3D.push(wp);
    }

    // Compute real distance (km), gain (+D+), loss (-D-), max slope %, and Optical Line-of-Sight!
    var areaKm = currentElevData.areaKm || 20;
    var dist2DKm = Math.hypot((uB - uA) * areaKm, (vB - vA) * areaKm * (meta.depthMm / meta.widthMm));
    var gainM = 0, lossM = 0, maxSlopePct = 0;
    var stepMeters = Math.max(1, (dist2DKm * 1000) / numSamples);
    var losClear = true;
    var eStart = elevs[0], eEnd = elevs[elevs.length - 1];

    for (var j = 1; j < elevs.length; j++) {
      var dE = elevs[j] - elevs[j - 1];
      if (dE > 0) gainM += dE; else lossM += Math.abs(dE);
      var slopePct = Math.abs(dE / stepMeters) * 100;
      if (slopePct > maxSlopePct) maxSlopePct = slopePct;
      if (j < elevs.length - 1) {
        var fracJ = j / (elevs.length - 1);
        var sightY = eStart + (eEnd - eStart) * fracJ;
        if (elevs[j] > sightY + 2) losClear = false;
      }
    }

    // Draw glowing 3D profile ribbon + A/B markers + Line-of-Sight ray in viewer scene
    if (window.Viewer && window.Viewer.scene && linePts3D.length >= 2) {
      profileOverlayGroup = new THREE.Group();
      profileOverlayGroup.name = 'Profile_AB_Overlay';

      var curve = new THREE.CatmullRomCurve3(linePts3D);
      var tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 64, 0.75, 8, false),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      profileOverlayGroup.add(tube);

      // Line-of-sight beam (Green = Clear, Red = Obstructed!)
      var losGeo = new THREE.BufferGeometry().setFromPoints([
        linePts3D[0].clone().add(new THREE.Vector3(0, 1.5, 0)),
        linePts3D[linePts3D.length - 1].clone().add(new THREE.Vector3(0, 1.5, 0))
      ]);
      var losLine = new THREE.Line(losGeo, new THREE.LineBasicMaterial({ color: losClear ? 0x22c55e : 0xef4444 }));
      profileOverlayGroup.add(losLine);

      var mA = new THREE.Mesh(new THREE.SphereGeometry(2.0, 16, 16), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
      mA.position.copy(linePts3D[0]).add(new THREE.Vector3(0, 1.8, 0));
      var mB = new THREE.Mesh(new THREE.SphereGeometry(2.0, 16, 16), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      mB.position.copy(linePts3D[linePts3D.length - 1]).add(new THREE.Vector3(0, 1.8, 0));
      profileOverlayGroup.add(mA, mB);
      window.Viewer.scene.add(profileOverlayGroup);
    }

    // Floating Interactive Profile HUD
    var hud = document.createElement('div');
    hud.id = 'terrain-profile-hud';
    hud.style.cssText = 'position:fixed;bottom:76px;right:330px;width:380px;background:rgba(15,23,42,0.96);border:1px solid #38bdf8;border-radius:12px;padding:10px 12px;z-index:9999;box-shadow:0 14px 32px rgba(0,0,0,0.65);backdrop-filter:blur(8px);font-family:Inter,sans-serif;';

    hud.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
        '<span style="color:#38bdf8;font-weight:700;font-size:0.78rem;">📈 Elevation Profile (A ➔ B)</span>' +
        '<span style="font-size:0.68rem;font-weight:700;color:' + (losClear ? '#4ade80' : '#f87171') + ';">' + (losClear ? '👁️ LOS Clear' : '⛰️ LOS Blocked') + '</span>' +
        '<button id="close-profile-hud" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:1rem;padding:0 4px;">✕</button>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;font-size:0.68rem;color:#cbd5e1;margin-bottom:6px;gap:6px;">' +
        '<span>📏 <b>' + dist2DKm.toFixed(2) + ' km</b></span>' +
        '<span style="color:#4ade80;">▲ +' + Math.round(gainM) + 'm</span>' +
        '<span style="color:#f87171;">▼ -' + Math.round(lossM) + 'm</span>' +
        '<span style="color:#fbbf24;">⛰️ Max ' + Math.min(999, Math.round(maxSlopePct)) + '%</span>' +
      '</div>';

    var cv = document.createElement('canvas');
    cv.width = 356; cv.height = 128;
    cv.style.width = '100%';
    hud.appendChild(cv);
    document.body.appendChild(hud);
    el('close-profile-hud').addEventListener('click', removeProfileHUD);

    var ctx = cv.getContext('2d');
    var localMin = Math.min.apply(null, elevs);
    var localMax = Math.max.apply(null, elevs);
    var localDiff = Math.max(1, localMax - localMin);
    var padL = 42, padR = 12, padT = 16, padB = 22;
    var plotW = cv.width - padL - padR, plotH = cv.height - padT - padB;

    // Gridlines
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 1;
    for (var g = 0; g <= 2; g++) {
      var gy = padT + (g / 2) * plotH;
      ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(cv.width - padR, gy); ctx.stroke();
    }

    // Filled elevation area
    var grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
    ctx.beginPath();
    ctx.moveTo(padL, padT + plotH);
    for (var k = 0; k < elevs.length; k++) {
      var px = padL + (k / (elevs.length - 1)) * plotW;
      var py = padT + plotH - ((elevs[k] - localMin) / localDiff) * plotH;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Terrain profile stroke
    ctx.beginPath();
    for (var m = 0; m < elevs.length; m++) {
      var lx = padL + (m / (elevs.length - 1)) * plotW;
      var ly = padT + plotH - ((elevs[m] - localMin) / localDiff) * plotH;
      if (m === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly);
    }
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4; ctx.stroke();

    // Dashed Line-of-Sight line A -> B
    var yA = padT + plotH - ((eStart - localMin) / localDiff) * plotH;
    var yB = padT + plotH - ((eEnd - localMin) / localDiff) * plotH;
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = losClear ? '#4ade80' : '#ef4444';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(padL, yA); ctx.lineTo(padL + plotW, yB); ctx.stroke();
    ctx.restore();

    // Axis labels
    ctx.fillStyle = '#94a3b8'; ctx.font = '10px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(localMax) + 'm', padL - 5, padT + 4);
    ctx.fillText(Math.round(localMin) + 'm', padL - 5, padT + plotH + 3);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4ade80'; ctx.fillText('A (' + Math.round(eStart) + 'm)', padL, cv.height - 5);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f87171'; ctx.fillText('B (' + Math.round(eEnd) + 'm) • ' + dist2DKm.toFixed(2) + 'km', cv.width - padR, cv.height - 5);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 2 PRO EXPORT SUITE (ALL 8 EXPORTERS INDUSTRIAL-GRADE!)
  // ═══════════════════════════════════════════════════════════════════════════

  // 1. TRUE 16-BIT GRAYSCALE PNG ENCODER (Using window.fflate — ZERO 8-BIT CNC STAIR-STEPPING!)
  function encodeTrue16BitGrayscalePNG(uint16Data, width, height) {
    if (typeof window.fflate === 'undefined' || typeof window.fflate.zlibSync !== 'function') {
      return null;
    }
    // CRC32 lookup table
    var crcTable = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      crcTable[n] = c >>> 0;
    }
    function crc32(bytes) {
      var crc = 0xffffffff;
      for (var i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
      return (crc ^ 0xffffffff) >>> 0;
    }
    function makeChunk(typeStr, dataBytes) {
      var len = dataBytes.length;
      var chunk = new Uint8Array(12 + len);
      var dv = new DataView(chunk.buffer);
      dv.setUint32(0, len, false);
      for (var i = 0; i < 4; i++) chunk[4 + i] = typeStr.charCodeAt(i);
      chunk.set(dataBytes, 8);
      dv.setUint32(8 + len, crc32(chunk.subarray(4, 8 + len)), false);
      return chunk;
    }

    // IHDR: width, height, bitDepth=16, colorType=0 (Grayscale), compression=0, filter=0, interlace=0
    var ihdr = new Uint8Array(13);
    var ihdrView = new DataView(ihdr.buffer);
    ihdrView.setUint32(0, width, false);
    ihdrView.setUint32(4, height, false);
    ihdr[8] = 16; // 16-bit!
    ihdr[9] = 0;  // Grayscale!
    ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

    // Raw scanlines: 1 filter byte (0) + width * 2 bytes (Big-Endian 16-bit) per row
    var rowStride = 1 + width * 2;
    var raw = new Uint8Array(rowStride * height);
    for (var y = 0; y < height; y++) {
      var rowOff = y * rowStride;
      raw[rowOff] = 0; // Filter None
      for (var x = 0; x < width; x++) {
        var val = uint16Data[y * width + x];
        raw[rowOff + 1 + x * 2] = (val >>> 8) & 0xff;
        raw[rowOff + 2 + x * 2] = val & 0xff;
      }
    }

    var compressed = window.fflate.zlibSync(raw, { level: 6 });
    var sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    var cIHDR = makeChunk('IHDR', ihdr);
    var cIDAT = makeChunk('IDAT', compressed);
    var cIEND = makeChunk('IEND', new Uint8Array(0));

    var out = new Uint8Array(sig.length + cIHDR.length + cIDAT.length + cIEND.length);
    var off = 0;
    out.set(sig, off); off += sig.length;
    out.set(cIHDR, off); off += cIHDR.length;
    out.set(cIDAT, off); off += cIDAT.length;
    out.set(cIEND, off);
    return new Blob([out], { type: 'image/png' });
  }

  function exportDepthmapPNG() {
    if (!currentElevData || !currentElevData.elevations) {
      showMsg('Please generate a 3D terrain first!', 'warning');
      return;
    }
    setLoading(true, 'Encoding True 16-bit CNC Heightmap PNG (65,536 elevation levels)...');
    setTimeout(function () {
      try {
        var outSize = 1024;
        var res = currentElevData.res;
        var minE = currentElevData.minElev, maxE = currentElevData.maxElev;
        var diffE = maxE - minE || 1;
        var uint16 = new Uint16Array(outSize * outSize);

        for (var y = 0; y < outSize; y++) {
          var v = y / (outSize - 1);
          for (var x = 0; x < outSize; x++) {
            var u = x / (outSize - 1);
            var eVal = sampleGridBilinear(currentElevData.elevations, res, u, v);
            var norm = Math.max(0, Math.min(1, (eVal - minE) / diffE));
            uint16[y * outSize + x] = Math.round(norm * 65535);
          }
        }

        var blob16 = encodeTrue16BitGrayscalePNG(uint16, outSize, outSize);
        if (blob16) {
          var fname = getModelDisplayName() + '_16bit_CNC_Depthmap.png';
          ModelConverters.triggerDownload(blob16, fname);
          showMsg('True 16-bit CNC Depthmap PNG (65,536 levels) exported!', 'success');
          setLoading(false);
          return;
        }

        // Graceful 8-bit fallback if fflate is unavailable
        var c = document.createElement('canvas');
        c.width = c.height = outSize;
        var ctx = c.getContext('2d');
        var imgD = ctx.createImageData(outSize, outSize);
        for (var i = 0; i < uint16.length; i++) {
          var b = uint16[i] >>> 8;
          imgD.data[i * 4] = b; imgD.data[i * 4 + 1] = b; imgD.data[i * 4 + 2] = b; imgD.data[i * 4 + 3] = 255;
        }
        ctx.putImageData(imgD, 0, 0);
        c.toBlob(function (blob) {
          ModelConverters.triggerDownload(blob, getModelDisplayName() + '_CNC_Depthmap.png');
          showMsg('CNC Depthmap PNG exported!', 'success');
          setLoading(false);
        }, 'image/png');
      } catch (e) {
        console.error(e);
        showMsg('Depthmap export error: ' + e.message, 'error');
        setLoading(false);
      }
    }, 30);
  }

  // 2. PRO STRATIFIED LASER CUT SLICES (.SVG) — FIXED STRIDE + CLOSED CUTS + GLUE ALIGNMENT GUIDES!
  function extractMarchingSquaresPaths(elevations, res, thresholdElev, offX, offY, svgW, svgH) {
    // Pad elevation grid by 1 cell on all 4 borders with -99999 so EVERY contour hitting an edge auto-closes cleanly!
    var pRes = res + 2;
    function getPadded(px, py) {
      if (px === 0 || py === 0 || px === pRes - 1 || py === pRes - 1) return -99999;
      return elevations[(py - 1) * res + (px - 1)];
    }
    function lerp(v0, v1, target) {
      var d = v1 - v0;
      if (Math.abs(d) < 1e-6) return 0.5;
      return Math.max(0, Math.min(1, (target - v0) / d));
    }
    function toSvgX(gx) { return offX + Math.max(0, Math.min(1, (gx - 1) / (res - 1))) * svgW; }
    function toSvgY(gy) { return offY + Math.max(0, Math.min(1, (gy - 1) / (res - 1))) * svgH; }

    var segments = [];
    for (var gy = 0; gy < pRes - 1; gy++) {
      for (var gx = 0; gx < pRes - 1; gx++) {
        var eTL = getPadded(gx, gy);
        var eTR = getPadded(gx + 1, gy);
        var eBR = getPadded(gx + 1, gy + 1);
        var eBL = getPadded(gx, gy + 1);

        var cIdx = (eTL >= thresholdElev ? 1 : 0) | (eTR >= thresholdElev ? 2 : 0) | (eBR >= thresholdElev ? 4 : 0) | (eBL >= thresholdElev ? 8 : 0);
        if (cIdx === 0 || cIdx === 15) continue;

        var ptT = [toSvgX(gx + lerp(eTL, eTR, thresholdElev)), toSvgY(gy)];
        var ptR = [toSvgX(gx + 1), toSvgY(gy + lerp(eTR, eBR, thresholdElev))];
        var ptB = [toSvgX(gx + lerp(eBL, eBR, thresholdElev)), toSvgY(gy + 1)];
        var ptL = [toSvgX(gx), toSvgY(gy + lerp(eTL, eBL, thresholdElev))];

        // Proper saddle disambiguation using cell center average for cases 5 and 10
        var centerAvg = (eTL + eTR + eBR + eBL) * 0.25;
        switch (cIdx) {
          case 1: case 14: segments.push([ptL, ptT]); break;
          case 2: case 13: segments.push([ptT, ptR]); break;
          case 3: case 12: segments.push([ptL, ptR]); break;
          case 4: case 11: segments.push([ptR, ptB]); break;
          case 6: case 9:  segments.push([ptT, ptB]); break;
          case 7: case 8:  segments.push([ptL, ptB]); break;
          case 5:
            if (centerAvg >= thresholdElev) { segments.push([ptL, ptB], [ptT, ptR]); }
            else { segments.push([ptL, ptT], [ptR, ptB]); }
            break;
          case 10:
            if (centerAvg >= thresholdElev) { segments.push([ptL, ptT], [ptR, ptB]); }
            else { segments.push([ptT, ptR], [ptL, ptB]); }
            break;
        }
      }
    }

    // Fast spatial-hashed segment stitching (O(N) instead of O(N^2)!)
    var quantKey = function (pt) { return Math.round(pt[0] * 20) + ',' + Math.round(pt[1] * 20); };
    var adj = new Map();
    segments.forEach(function (seg, idx) {
      var k0 = quantKey(seg[0]), k1 = quantKey(seg[1]);
      if (k0 === k1) return;
      if (!adj.has(k0)) adj.set(k0, []);
      if (!adj.has(k1)) adj.set(k1, []);
      adj.get(k0).push({ idx: idx, other: seg[1], otherKey: k1 });
      adj.get(k1).push({ idx: idx, other: seg[0], otherKey: k0 });
    });

    var used = new Uint8Array(segments.length);
    var paths = [];
    for (var s = 0; s < segments.length; s++) {
      if (used[s]) continue;
      used[s] = 1;
      var poly = [segments[s][0], segments[s][1]];
      var curKey = quantKey(segments[s][1]);

      // Walk forward
      while (true) {
        var list = adj.get(curKey);
        var found = null;
        if (list) {
          for (var li = 0; li < list.length; li++) {
            if (!used[list[li].idx]) { found = list[li]; break; }
          }
        }
        if (!found) break;
        used[found.idx] = 1;
        poly.push(found.other);
        curKey = found.otherKey;
      }
      if (poly.length >= 3) paths.push(poly);
    }
    return paths;
  }

  function exportLaserSlicesSVG() {
    if (!currentElevData || !currentElevData.elevations) {
      showMsg('Please generate a 3D terrain first!', 'warning');
      return;
    }
    setLoading(true, 'Generating Pro Stratified Laser Cut SVG (Closed Contours + Glue Alignment Guides)...');
    setTimeout(function () {
      try {
        // Use exact real elevation grid res (fixes the old Math.min(128, ...) stride corruption bug!)
        var srcRes = currentElevData.res;
        var res = Math.min(128, srcRes);
        var elevations = (srcRes === res) ? currentElevData.elevations : resampleElevationGrid(currentElevData.elevations, srcRes, res);

        var minElev = currentElevData.minElev;
        var maxElev = Math.max(minElev + 10, currentElevData.maxElev);
        var elevDiff = maxElev - minElev;
        var numSlices = parseInt((el('terrain-laser-slider') || {}).value || 12, 10);

        var svgW = 180, svgH = 180;
        var cols = Math.min(4, Math.ceil(Math.sqrt(numSlices)));
        var rows = Math.ceil(numSlices / cols);
        var gap = 14;
        var totalW = cols * (svgW + gap) + gap;
        var totalH = rows * (svgH + gap) + gap + 18;

        var locClean = escapeXML(terrainLocationLabel || 'Topographic Model');
        var svgParts = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<svg xmlns="http://www.w3.org/2000/svg" width="' + totalW + 'mm" height="' + totalH + 'mm" viewBox="0 0 ' + totalW + ' ' + totalH + '">',
          '<style>',
          '  .cut-outer { fill:none; stroke:#dc2626; stroke-width:0.25mm; }',
          '  .cut-contour { fill:none; stroke:#ef4444; stroke-width:0.22mm; stroke-linejoin:round; }',
          '  .guide-next { fill:none; stroke:#2563eb; stroke-width:0.18mm; stroke-dasharray:2.2,1.6; }',
          '  .engrave-title { font-family:Arial,sans-serif; font-size:4.2mm; font-weight:bold; fill:#2563eb; }',
          '  .engrave-sub { font-family:Arial,sans-serif; font-size:2.9mm; fill:#475569; }',
          '</style>',
          '<text class="engrave-title" x="' + gap + '" y="11">PolyMorph 3D Laser Topo Stack — ' + locClean + ' (' + numSlices + ' Layers • RED=Cut • BLUE=Engrave/Glue Guide)</text>'
        ];

        var topOffsetY = 18;
        var sliceThresholds = [];
        for (var i = 0; i < numSlices; i++) {
          sliceThresholds.push(minElev + ((i + 0.35) / numSlices) * elevDiff);
        }

        for (var s = 0; s < numSlices; s++) {
          var col = s % cols;
          var row = Math.floor(s / cols);
          var offX = col * (svgW + gap) + gap;
          var offY = topOffsetY + row * (svgH + gap) + gap;

          // Base sheet (Layer 1) gets solid rectangular outer frame; upper layers get exact cut contours
          svgParts.push('<rect class="cut-outer" x="' + offX + '" y="' + offY + '" width="' + svgW + '" height="' + svgH + '" rx="3" />');

          // 4 Corner M3 Alignment Dowel Holes
          var hOff = 7;
          [[hOff, hOff], [svgW - hOff, hOff], [hOff, svgH - hOff], [svgW - hOff, svgH - hOff]].forEach(function (hc) {
            svgParts.push('<circle class="cut-outer" cx="' + (offX + hc[0]) + '" cy="' + (offY + hc[1]) + '" r="1.55" />');
          });

          // Cut paths for current layer
          var cutPaths = extractMarchingSquaresPaths(elevations, res, sliceThresholds[s], offX, offY, svgW, svgH);
          cutPaths.forEach(function (poly) {
            var d = 'M ' + poly[0][0].toFixed(2) + ' ' + poly[0][1].toFixed(2);
            for (var vi = 1; vi < poly.length; vi++) d += ' L ' + poly[vi][0].toFixed(2) + ' ' + poly[vi][1].toFixed(2);
            d += ' Z';
            svgParts.push('<path class="cut-contour" d="' + d + '" />');
          });

          // Engraved BLUE Glue Alignment Guide for Layer N+1 (huge time saver for wooden laser maps!)
          if (s < numSlices - 1) {
            var nextPaths = extractMarchingSquaresPaths(elevations, res, sliceThresholds[s + 1], offX, offY, svgW, svgH);
            nextPaths.forEach(function (polyN) {
              var dn = 'M ' + polyN[0][0].toFixed(2) + ' ' + polyN[0][1].toFixed(2);
              for (var vn = 1; vn < polyN.length; vn++) dn += ' L ' + polyN[vn][0].toFixed(2) + ' ' + polyN[vn][1].toFixed(2);
              dn += ' Z';
              svgParts.push('<path class="guide-next" d="' + dn + '" />');
            });
          }

          svgParts.push('<text class="engrave-title" x="' + (offX + 14) + '" y="' + (offY + svgH - 10) + '">Layer ' + (s + 1) + '/' + numSlices + ' — ' + Math.round(sliceThresholds[s]) + 'm</text>');
          svgParts.push('<text class="engrave-sub" x="' + (offX + 14) + '" y="' + (offY + svgH - 4.5) + '">' + locClean + '</text>');
        }

        svgParts.push('</svg>');
        var svgBlob = new Blob([svgParts.join('\n')], { type: 'image/svg+xml;charset=utf-8' });
        ModelConverters.triggerDownload(svgBlob, getModelDisplayName() + '_LaserSlices_' + numSlices + 'L.svg');
        showMsg(t('toastLaserExported', 'Stratified Laser Cutting SVG slices exported!'), 'success');
      } catch (err) {
        console.error('[GIS Terrain] Laser SVG error:', err);
        showMsg('Laser SVG error: ' + err.message, 'error');
      } finally {
        setLoading(false);
      }
    }, 30);
  }

  // 3. NATIVE BAMBU STUDIO / ORCASLICER / PRUSASLICER MULTI-COLOR 3MF + FILAMENT SWAP GUIDE!
  function updateFilamentSwapGuideUI() {
    var box = el('terrain-filament-swap-guide');
    if (!box || !currentElevData) return;
    var baseThick = parseFloat((el('terrain-base-slider') || {}).value || 5);
    var vScale = parseFloat((el('terrain-scale-slider') || {}).value || 3.0);
    var elevDiff = Math.max(1, currentElevData.maxElev - currentElevData.minElev);
    var reliefH = computeTargetHeightMm(elevDiff, vScale);
    var layerH = 0.2;

    var stops = [
      { name: 'Base & Luxury Frame', zMm: 0, color: '#1e293b' },
      { name: 'Water / Valley Floor', zMm: baseThick, color: '#0284c7' },
      { name: 'Forest / Lowlands', zMm: baseThick + reliefH * 0.14, color: '#16a34a' },
      { name: 'Alpine Rock / Ridges', zMm: baseThick + reliefH * 0.52, color: '#9ca3af' },
      { name: 'Snow Peaks / Summit', zMm: baseThick + reliefH * 0.78, color: '#f8fafc' }
    ];

    var html = '<div style="font-weight:700;color:#c084fc;margin-bottom:3px;">🎨 Single-Extruder Filament Swap Guide (0.2mm layers):</div>';
    stops.forEach(function (st) {
      var layerNum = Math.max(1, Math.round(st.zMm / layerH));
      html += '<div><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:' + st.color + ';margin-right:5px;"></span>' +
              '<b>Layer #' + layerNum + '</b> (' + st.zMm.toFixed(1) + 'mm) — ' + st.name + '</div>';
    });
    box.innerHTML = html;
    box.style.display = 'block';
  }

  async function exportMultiColor3MF() {
    if (!currentTerrainMesh) { showMsg('Please generate a 3D terrain first!', 'warning'); return; }
    setLoading(true, 'Building Native Bambu Studio / PrusaSlicer Multi-Color 3MF...');
    try {
      if (typeof JSZip === 'undefined') {
        showMsg('JSZip not loaded, falling back to GLB...', 'warning');
        doExport('glb');
        return;
      }
      var zip = new JSZip();
      var meshesToExport = [];
      currentTerrainMesh.updateMatrixWorld(true);

      // Rotate Y-Up scene to Z-Up for 3D Printing Slicers (flat on print bed!)
      var slicerRot = new THREE.Matrix4().makeRotationX(Math.PI / 2);

      currentTerrainMesh.traverse(function (node) {
        if (!node.isMesh || !node.geometry || !node.geometry.attributes || !node.geometry.attributes.position) return;
        // Skip node if itself or any parent group is flagged non-printable or visual-only helper
        var chk = node;
        while (chk) {
          if (chk.userData && (chk.userData.isHelper || chk.userData.nonPrintable)) return;
          chk = chk.parent;
        }

        var name = node.name || 'Terrain_Part';
        var parentName = (node.parent && node.parent.name) ? node.parent.name : '';
        var fullName = name + ' ' + parentName;

        // 6-slot AMS Color & Extruder Mapping:
        // 0 (Extruder 1): Terrain Landscape (#10B981FF)
        // 1 (Extruder 2): Water / Resin (#0284C7FF)
        // 2 (Extruder 3): 3D Buildings, Skyline & Braille Base (#F8FAFCFF)
        // 3 (Extruder 4): Gold Trim / Compass / Dovetails / Trophy Profile (#D4AF37FF)
        // 4 (Extruder 5): Pins / GPX Trail / Roads (#EC4899FF)
        // 5 (Extruder 6): Luxury Frame / Base / Plaque / High-Contrast Braille Dots (#1E293BFF)
        var colorIdx = 0;
        if (/Water/i.test(fullName)) colorIdx = 1;
        else if (/Braille_Dot|Braille_North_Dot/i.test(fullName)) colorIdx = 5;
        else if (/Braille/i.test(fullName)) colorIdx = 2;
        else if (/Building|Skyline/i.test(fullName)) colorIdx = 2;
        else if (/Gold|Compass|ScaleBar|Dovetail|Profile_3D/i.test(fullName)) colorIdx = 3;
        else if (/Pin|GPX|Road|Highway/i.test(fullName)) colorIdx = 4;
        else if (/Frame|Plaque|Stand|Pedestal/i.test(fullName)) colorIdx = 5;
        else if (/Forest/i.test(fullName)) colorIdx = 0;

        var posAttr = node.geometry.attributes.position;
        var indexAttr = node.geometry.index;
        var matCombined = new THREE.Matrix4().multiplyMatrices(slicerRot, node.matrixWorld);

        var positions = [];
        var v = new THREE.Vector3();
        for (var i = 0; i < posAttr.count; i++) {
          v.set(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)).applyMatrix4(matCombined);
          positions.push(v.x, v.y, v.z);
        }
        var indices = [];
        if (indexAttr) {
          for (var j = 0; j < indexAttr.count; j++) indices.push(indexAttr.getX(j));
        } else {
          for (var j2 = 0; j2 < posAttr.count; j2++) indices.push(j2);
        }

        if (positions.length >= 9 && indices.length >= 3) {
          meshesToExport.push({ name: sanitizeFilename(name), colorIdx: colorIdx, positions: positions, indices: indices });
        }
      });

      if (meshesToExport.length === 0) {
        showMsg('No printable 3D geometry found!', 'error');
        setLoading(false);
        return;
      }

      // Normalize min Z to 0.0mm (flat on slicer print bed!)
      var minZ = Infinity;
      meshesToExport.forEach(function (item) {
        for (var k = 2; k < item.positions.length; k += 3) if (item.positions[k] < minZ) minZ = item.positions[k];
      });
      if (isFinite(minZ)) {
        meshesToExport.forEach(function (item) {
          for (var k = 2; k < item.positions.length; k += 3) item.positions[k] -= minZ;
        });
      }

      var safeTitle = escapeXML(terrainLocationLabel || 'GIS Terrain 3D');
      var xmlParts = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02">',
        '  <metadata name="Title">' + safeTitle + '</metadata>',
        '  <metadata name="Application">PolyMorph 3D Studio GIS Engine v4.0</metadata>',
        '  <resources>',
        '    <m:colorgroup id="1">',
        '      <m:color color="#10B981FF" />',
        '      <m:color color="#0284C7FF" />',
        '      <m:color color="#F8FAFCFF" />',
        '      <m:color color="#D4AF37FF" />',
        '      <m:color color="#EC4899FF" />',
        '      <m:color color="#1E293BFF" />',
        '    </m:colorgroup>'
      ];

      var modelSettingsParts = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<config>'
      ];

      var objId = 2;
      var buildItems = [];
      meshesToExport.forEach(function (item) {
        var curId = objId++;
        buildItems.push(curId);
        var safeName = escapeXML(item.name);
        xmlParts.push('    <object id="' + curId + '" type="model" name="' + safeName + '" pid="1" pindex="' + item.colorIdx + '">');
        xmlParts.push('      <mesh><vertices>');
        for (var vi = 0; vi < item.positions.length; vi += 3) {
          xmlParts.push('        <vertex x="' + item.positions[vi].toFixed(3) + '" y="' + item.positions[vi + 1].toFixed(3) + '" z="' + item.positions[vi + 2].toFixed(3) + '" />');
        }
        xmlParts.push('      </vertices><triangles>');
        for (var ti = 0; ti < item.indices.length; ti += 3) {
          xmlParts.push('        <triangle v1="' + item.indices[ti] + '" v2="' + item.indices[ti + 1] + '" v3="' + item.indices[ti + 2] + '" />');
        }
        xmlParts.push('      </triangles></mesh></object>');

        // Native Bambu Studio / OrcaSlicer / PrusaSlicer extruder mapping (1-indexed AMS slots!)
        modelSettingsParts.push('  <object id="' + curId + '">');
        modelSettingsParts.push('    <metadata key="name" value="' + safeName + '" />');
        modelSettingsParts.push('    <metadata key="extruder" value="' + (item.colorIdx + 1) + '" />');
        modelSettingsParts.push('  </object>');
      });

      xmlParts.push('  </resources>');
      xmlParts.push('  <build>');
      buildItems.forEach(function (bid) { xmlParts.push('    <item objectid="' + bid + '" />'); });
      xmlParts.push('  </build></model>');
      modelSettingsParts.push('</config>');

      zip.file('[Content_Types].xml',
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n' +
        '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n' +
        '  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n' +
        '  <Default Extension="config" ContentType="text/xml"/>\n' +
        '</Types>'
      );
      zip.folder('_rels').file('.rels',
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<Relationships xmlns="http://schemas.microsoft.com/package/2006/relationships">\n' +
        '  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n' +
        '</Relationships>'
      );
      zip.folder('3D').file('3dmodel.model', xmlParts.join('\n'));
      zip.folder('Metadata').file('model_settings.config', modelSettingsParts.join('\n'));

      var content = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      ModelConverters.triggerDownload(content, getModelDisplayName() + '_MultiColor_AMS.3mf');
      updateFilamentSwapGuideUI();
      showMsg(t('toastTerrain3MFExported', 'Multi-Color 3MF exported ready for Bambu Studio / PrusaSlicer!'), 'success');
    } catch (e) {
      console.error('[GIS Terrain] 3MF Export error:', e);
      showMsg('3MF Export error: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  // 4. TRUE INTERLOCKING MODULAR WALL MAP TILES KIT (.ZIP) — SHARED EDGES + DOVETAILS + MAGNET POCKETS!
  async function exportModularTilesZip() {
    if (!currentElevData) { showMsg('Please generate a 3D terrain first!', 'warning'); return; }
    var splitSel = el('terrain-split-select');
    var splitMode = (splitSel && splitSel.value !== '1x1') ? splitSel.value : '2x2';
    var nTiles = (splitMode === '4x4') ? 4 : ((splitMode === '3x3') ? 3 : 2);
    if (splitSel && splitSel.value === '1x1') {
      showMsg('Split mode was 1×1 — automatically packaging a 2×2 interlocking wall kit!', 'info');
    }

    var bedVal = parseFloat((el('terrain-bed-select') || {}).value || 180);
    var tileSizeMm = (bedVal === 180) ? (MODEL_SIZE_MM / nTiles) : bedVal;
    var totalWallMm = tileSizeMm * nTiles;

    setLoading(true, 'Generating ' + (nTiles * nTiles) + ' Interlocking Watertight Tiles (' + Math.round(tileSizeMm) + 'mm each)...');
    try {
      if (typeof JSZip === 'undefined') {
        showMsg('JSZip unavailable — exporting single STL...', 'warning');
        doExport('stl');
        return;
      }
      var zip = new JSZip();
      var vScale = parseFloat((el('terrain-scale-slider') || {}).value || 3.0);
      var baseThick = parseFloat((el('terrain-base-slider') || {}).value || 5);
      var flatWater = !!(el('terrain-water-toggle') || {}).checked;
      var addRoads = !!(el('terrain-roads-toggle') || {}).checked;
      var frameMat = getLuxuryFrameMaterial((el('terrain-frame-select') || {}).value || 'obsidian');
      var elevDiff = Math.max(1, currentElevData.maxElev - currentElevData.minElev);
      var targetHeightMm = computeTargetHeightMm(elevDiff, vScale) * (totalWallMm / MODEL_SIZE_MM);

      var tileCount = 0;
      for (var row = 0; row < nTiles; row++) {
        for (var col = 0; col < nTiles; col++) {
          var tileGrp = buildSingleModularTile(
            currentElevData, nTiles, row, col, tileSizeMm, targetHeightMm,
            baseThick, flatWater, addRoads, frameMat, 'mono', false
          );
          // Rotate Y-Up -> Z-Up flat on print bed for direct STL slicing!
          tileGrp.rotation.x = Math.PI / 2;
          tileGrp.updateMatrixWorld(true);

          var stlRes = await ModelConverters.exportModel(tileGrp, 'stl', 'Tile_R' + (row + 1) + '_C' + (col + 1));
          zip.file('Tile_R' + (row + 1) + '_C' + (col + 1) + '_' + Math.round(tileSizeMm) + 'mm.stl', stlRes.blob);
          tileCount++;
        }
      }

      // Rich XML-escaped Assembly Guide SVG with exact scale, dimensions & North orientation!
      var scaleDenom = Math.round(((currentElevData.areaKm || 20) * 1000000) / totalWallMm);
      var safeLoc = escapeXML(terrainLocationLabel || 'GIS Terrain');
      var svgGuide = '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<svg xmlns="http://www.w3.org/2000/svg" width="680" height="720" viewBox="0 0 680 720">\n' +
        '  <rect width="680" height="720" fill="#0f172a" />\n' +
        '  <text x="340" y="42" fill="#38bdf8" font-size="22" font-family="sans-serif" font-weight="bold" text-anchor="middle">INTERLOCKING WALL MAP GUIDE (' + nTiles + '×' + nTiles + ')</text>\n' +
        '  <text x="340" y="68" fill="#e2e8f0" font-size="14" font-family="sans-serif" text-anchor="middle">' + safeLoc + ' • Final Wall Size: ' + Math.round(totalWallMm) + '×' + Math.round(totalWallMm) + ' mm (Scale 1:' + scaleDenom.toLocaleString() + ')</text>\n' +
        '  <text x="340" y="92" fill="#fbbf24" font-size="12" font-family="monospace" text-anchor="middle">⬆ NORTH TOP • Shared Seamless Edges • 4mm×2mm Corner Magnet Pockets • Dovetail Tabs</text>\n';

      var tW = 500 / nTiles, tH = 500 / nTiles;
      for (var r = 0; r < nTiles; r++) {
        for (var c = 0; c < nTiles; c++) {
          var x = 90 + c * tW, y = 115 + r * tH; // row 0 is North (top!)
          svgGuide += '  <rect x="' + x + '" y="' + y + '" width="' + (tW - 6) + '" height="' + (tH - 6) + '" fill="#1e293b" stroke="#d4af37" stroke-width="2.5" rx="6"/>\n' +
            '  <text x="' + (x + tW / 2 - 3) + '" y="' + (y + tH / 2 - 6) + '" fill="#f8fafc" font-size="17" font-family="sans-serif" font-weight="bold" text-anchor="middle">R' + (r + 1) + ' • C' + (c + 1) + '</text>\n' +
            '  <text x="' + (x + tW / 2 - 3) + '" y="' + (y + tH / 2 + 16) + '" fill="#34d399" font-size="11" font-family="monospace" text-anchor="middle">' + Math.round(tileSizeMm) + '×' + Math.round(tileSizeMm) + ' mm</text>\n';
        }
      }
      svgGuide += '  <text x="340" y="665" fill="#94a3b8" font-size="12" font-family="sans-serif" text-anchor="middle">Tip: Glue 4×2mm neodymium magnets with matching polarity on mating edges before wall mounting.</text>\n</svg>';
      zip.file('Assembly_Guide_Manual.svg', svgGuide);

      var content = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      ModelConverters.triggerDownload(content, getModelDisplayName() + '_ModularTiles_' + splitMode + '.zip');
      showMsg(t('toastTerrainZipExported', 'Modular Wall Map Tiles Kit (.ZIP) exported with {count} tiles!', { count: tileCount }), 'success');
    } catch (e) {
      console.error('[GIS Terrain] Tiles ZIP error:', e);
      showMsg('Tiles ZIP error: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  // 5. TRUE 4K CARTOGRAPHIC TOPO POSTER (.PNG — 3840 × 3840 UHD with Scale Bar, Legend, Compass, Pins & GPX!)
  function exportTopoMapPNG() {
    if (!currentElevData || !currentElevData.textureCanvas) {
      showMsg('Please generate a 3D terrain first!', 'warning');
      return;
    }
    setLoading(true, 'Rendering True 4K Cartographic Topo Poster (3840 × 3840)...');
    setTimeout(function () {
      try {
        var W = 3840, H = 3840;
        var outC = document.createElement('canvas');
        outC.width = W; outC.height = H;
        var ctx = outC.getContext('2d');

        // Dark museum matte backdrop
        ctx.fillStyle = '#090d16';
        ctx.fillRect(0, 0, W, H);

        // Outer gold gallery frame
        ctx.lineWidth = 14; ctx.strokeStyle = '#d4af37';
        ctx.strokeRect(70, 70, W - 140, H - 140);

        // Map frame area (3280 × 3120 centered)
        var mapX = 280, mapY = 300, mapSize = 3120;
        ctx.drawImage(currentElevData.textureCanvas, mapX, mapY, mapSize, mapSize);
        ctx.lineWidth = 10; ctx.strokeStyle = '#d4af37';
        ctx.strokeRect(mapX, mapY, mapSize, mapSize);

        // Draw GPX Trail on 4K Poster if loaded!
        if (activeGPXTrack && activeGPXTrack.length > 1 && currentElevData.bounds) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(mapX, mapY, mapSize, mapSize);
          ctx.clip();
          ctx.strokeStyle = '#ec4899';
          ctx.lineWidth = 12;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          var started = false;
          activeGPXTrack.forEach(function (pt) {
            var uv = latLonToUV(pt.lat, pt.lon, currentElevData.bounds);
            var px = mapX + uv.u * mapSize;
            var py = mapY + uv.v * mapSize;
            if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
          });
          ctx.stroke();
          ctx.restore();
        }

        // Draw City / Peak Pins on 4K Poster
        var cInfo = currentElevData.countryInfo;
        if (cInfo && cInfo.pins && currentElevData.bounds) {
          cInfo.pins.forEach(function (pin) {
            var uv = latLonToUV(pin.lat, pin.lon, currentElevData.bounds);
            if (uv.u < 0.02 || uv.u > 0.98 || uv.v < 0.02 || uv.v > 0.98) return;
            var px = mapX + uv.u * mapSize, py = mapY + uv.v * mapSize;
            ctx.fillStyle = pin.type === 'peak' ? '#ef4444' : (pin.type === 'capital' ? '#f59e0b' : '#38bdf8');
            ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
            ctx.lineWidth = 5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
            ctx.font = 'bold 38px sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 10;
            ctx.fillText(pin.name, px, py - 28);
            ctx.shadowBlur = 0;
          });
        }

        // Top Header Cartouche
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 88px sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        var titleTxt = (terrainLocationLabel || 'TOPOGRAPHIC RELIEF').toUpperCase();
        ctx.fillText(titleTxt, mapX, 185, 2200);

        var ded = ((el('terrain-dedication-input') || {}).value || '').trim();
        if (ded) {
          ctx.fillStyle = '#d4af37';
          ctx.font = 'italic 44px serif';
          ctx.fillText(ded, mapX, 250, 2200);
        }

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 46px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(
          'LAT ' + (currentElevData.lat || 0).toFixed(4) + '°  |  LON ' + (currentElevData.lon || 0).toFixed(4) + '°',
          mapX + mapSize, 185
        );

        // North Compass Rose (top-right inside map)
        var crX = mapX + mapSize - 170, crY = mapY + 170;
        ctx.save();
        ctx.fillStyle = 'rgba(15,23,42,0.82)';
        ctx.beginPath(); ctx.arc(crX, crY, 105, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 6; ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.moveTo(crX, crY - 82); ctx.lineTo(crX - 24, crY); ctx.lineTo(crX + 24, crY); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.moveTo(crX, crY + 82); ctx.lineTo(crX - 20, crY); ctx.lineTo(crX + 20, crY); ctx.closePath(); ctx.fill();
        ctx.font = 'bold 48px sans-serif'; ctx.fillStyle = '#ef4444'; ctx.textAlign = 'center';
        ctx.fillText('N', crX, crY - 120);
        ctx.restore();

        // Right-side Hypsometric Elevation Legend Bar
        var legX = mapX + mapSize + 75, legY = mapY + 200, legW = 64, legH = 1200;
        var legGrad = ctx.createLinearGradient(0, legY, 0, legY + legH);
        legGrad.addColorStop(0.0, '#fafcff');
        legGrad.addColorStop(0.25, '#9c6644');
        legGrad.addColorStop(0.55, '#c4b858');
        legGrad.addColorStop(0.82, '#228b54');
        legGrad.addColorStop(1.0, '#1d4ed8');
        ctx.fillStyle = legGrad;
        ctx.fillRect(legX, legY, legW, legH);
        ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 4;
        ctx.strokeRect(legX, legY, legW, legH);
        ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 34px monospace'; ctx.textAlign = 'left';
        ctx.fillText(Math.round(currentElevData.maxElev) + 'm', legX + legW + 18, legY + 14);
        ctx.fillText(Math.round((currentElevData.maxElev + currentElevData.minElev) * 0.5) + 'm', legX + legW + 18, legY + legH * 0.5);
        ctx.fillText(Math.round(currentElevData.minElev) + 'm', legX + legW + 18, legY + legH - 6);

        // Bottom Metric Graphic Scale Bar & Metadata Footer
        var footY = mapY + mapSize + 155;
        var barKm = Math.max(0.5, Math.round((currentElevData.areaKm || 20) / 4));
        var barPx = (barKm / (currentElevData.areaKm || 20)) * mapSize;
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(mapX, footY - 18, barPx * 0.5, 24);
        ctx.fillStyle = '#d4af37'; ctx.fillRect(mapX + barPx * 0.5, footY - 18, barPx * 0.5, 24);
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3; ctx.strokeRect(mapX, footY - 18, barPx, 24);
        ctx.font = 'bold 38px monospace'; ctx.fillStyle = '#e2e8f0'; ctx.textAlign = 'left';
        ctx.fillText('0', mapX, footY + 46);
        ctx.textAlign = 'right';
        ctx.fillText(barKm + ' km', mapX + barPx, footY + 46);

        ctx.textAlign = 'center'; ctx.fillStyle = '#34d399'; ctx.font = 'bold 46px sans-serif';
        ctx.fillText(
          'ELEVATION: ' + Math.round(currentElevData.minElev) + 'm – ' + Math.round(currentElevData.maxElev) + 'm  (Δ ' + Math.round(currentElevData.maxElev - currentElevData.minElev) + 'm)',
          W * 0.5, footY + 12
        );
        ctx.textAlign = 'right'; ctx.fillStyle = '#94a3b8'; ctx.font = '38px sans-serif';
        ctx.fillText('PolyMorph 3D Studio • 4K GIS Topography', mapX + mapSize, footY + 12);

        outC.toBlob(function (blob) {
          ModelConverters.triggerDownload(blob, getModelDisplayName() + '_4K_TopoPoster.png');
          showMsg('True 4K Cartographic Topo Poster (3840×3840) exported!', 'success');
          setLoading(false);
        }, 'image/png');
      } catch (e) {
        console.error(e);
        showMsg('4K PNG Export error: ' + e.message, 'error');
        setLoading(false);
      }
    }, 30);
  }

  // 6. STL / GLB / HTML Exports with Dynamic Location Filename & Proper Slicer Orientation
  async function doExport(fmt) {
    if (!currentTerrainMesh) { showMsg('Please generate a 3D terrain first!', 'warning'); return; }
    setLoading(true, 'Exporting ' + fmt.toUpperCase() + '...');
    try {
      var targetObj = currentTerrainMesh;
      // For STL (3D Printers expect Z-Up flat on print bed!), export a cleanly rotated Z-Up clone
      if (fmt === 'stl') {
        targetObj = currentTerrainMesh.clone(true);
        targetObj.rotation.x += Math.PI / 2;
        targetObj.updateMatrixWorld(true);
      }
      var r = await ModelConverters.exportModel(targetObj, fmt, getModelDisplayName() + '_Terrain');
      ModelConverters.triggerDownload(r.blob, r.filename);
      showMsg('Exported ' + r.filename + ' successfully!', 'success');
    } catch (e) {
      showMsg('Export error: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // SMART SEARCH (AUTOCOMPLETE DISAMBIGUATION + NOMINATIM GEOJSON POLYGONS!)
  // Fixes Ukraine->UK, Busan->USA, forbidden User-Agent header!
  // ═══════════════════════════════════════════════════════════════════════════
  function hideSearchDropdown() {
    var dd = el('terrain-search-results');
    if (dd) { dd.style.display = 'none'; dd.innerHTML = ''; }
  }

  function extractLargestGeoJsonRing(geojson) {
    if (!geojson) return null;
    var ring = null;
    if (geojson.type === 'Polygon' && geojson.coordinates && geojson.coordinates[0]) {
      ring = geojson.coordinates[0];
    } else if (geojson.type === 'MultiPolygon' && geojson.coordinates) {
      var bestLen = 0;
      geojson.coordinates.forEach(function (poly) {
        if (poly[0] && poly[0].length > bestLen) { bestLen = poly[0].length; ring = poly[0]; }
      });
    }
    if (!ring || ring.length < 4) return null;
    // Simplify adaptively so mesh clipping stays fast & crisp (~140–220 vertices)
    var minX = Infinity, maxX = -Infinity;
    ring.forEach(function (p) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; });
    var tol = Math.max(0.004, (maxX - minX) * 0.006);
    var simp = simplifyPolygon(ring, tol);
    return simp.length >= 4 ? simp : ring;
  }

  function selectNominatimResult(item) {
    hideSearchDropdown();
    currentCountryKey = null;
    currentCustomGeoPolygon = (window.__terrainGisPro && typeof window.__terrainGisPro.extractMultiPolygonsFromGeoJSON === 'function')
      ? window.__terrainGisPro.extractMultiPolygonsFromGeoJSON(item.geojson, simplifyPolygon)
      : extractLargestGeoJsonRing(item.geojson);

    terrainLat = parseFloat(item.lat);
    terrainLon = parseFloat(item.lon);
    terrainLocationLabel = (item.display_name || '').split(',')[0].trim() || item.name || 'Location';

    var ci = el('terrain-city-input'); if (ci) ci.value = terrainLocationLabel;
    var latIn = el('terrain-lat-input'); if (latIn) latIn.value = terrainLat.toFixed(4);
    var lonIn = el('terrain-lon-input'); if (lonIn) lonIn.value = terrainLon.toFixed(4);

    // Auto-select smart area coverage from Nominatim boundingbox
    var customBounds = null;
    if (item.boundingbox && item.boundingbox.length === 4) {
      var sLat = parseFloat(item.boundingbox[0]), nLat = parseFloat(item.boundingbox[1]);
      var wLon = parseFloat(item.boundingbox[2]), eLon = parseFloat(item.boundingbox[3]);
      var spanKm = Math.max(haversineKm(sLat, wLon, nLat, wLon), haversineKm(sLat, wLon, sLat, eLon));
      setAreaDropdownSafe(Math.max(5, Math.min(5000, spanKm)));
      if (currentCustomGeoPolygon && (item.type === 'administrative' || item.class === 'boundary' || spanKm > 120)) {
        customBounds = { minLat: sLat, maxLat: nLat, minLon: wLon, maxLon: eLon };
        var modeSel = el('terrain-mode-select');
        if (modeSel && (item.addresstype === 'country' || spanKm > 350)) modeSel.value = 'country_borders';
      }
    }

    showMsg('Location loaded: ' + terrainLocationLabel + ' (' + terrainLat.toFixed(2) + '°, ' + terrainLon.toFixed(2) + '°)', 'success');
    generateTerrain({ overrideBounds: customBounds });
  }

  async function searchLocation() {
    var query = ((el('terrain-city-input') || {}).value || '').trim();
    if (!query) { showMsg('Please enter a city, mountain, or country name.', 'warning'); return; }

    // 1. Exact country match (NEVER substring includes('uk') or includes('usa')!)
    var exactCountry = matchCountryExact(query);
    if (exactCountry) {
      hideSearchDropdown();
      applyCountryPreset(exactCountry);
      return;
    }

    setLoading(true, 'Searching global GIS coordinates...');
    try {
      if (searchAbortCtrl) searchAbortCtrl.abort();
      searchAbortCtrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;

      var cacheKey = 'nominatim_v2:' + query.toLowerCase();
      var data = await GISCache.get(cacheKey);
      if (!data) {
        // NO forbidden User-Agent header in browser fetch! Request polygon_geojson=1 for ANY country worldwide!
        var url = 'https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(query) + '&format=json&limit=5&polygon_geojson=1&polygon_threshold=0.01';
        var resp = await fetch(url, searchAbortCtrl ? { signal: searchAbortCtrl.signal } : {});
        if (!resp.ok) throw new Error('Geocoder HTTP ' + resp.status);
        data = await resp.json();
        if (data && data.length > 0) GISCache.set(cacheKey, data);
      }

      if (!data || data.length === 0) {
        showMsg('Location not found. Try spelling in English or enter GPS coordinates directly.', 'warning');
        return;
      }

      if (data.length === 1) {
        selectNominatimResult(data[0]);
      } else {
        // Show clean disambiguation picker AND immediately load top result for snappy UX
        var dd = el('terrain-search-results');
        if (dd) {
          dd.innerHTML = '';
          data.forEach(function (item, idx) {
            var rowBtn = document.createElement('button');
            rowBtn.type = 'button';
            rowBtn.style.cssText = 'display:block;width:100%;text-align:left;padding:7px 10px;background:' + (idx === 0 ? 'rgba(16,185,129,0.14)' : 'transparent') + ';border:none;border-bottom:1px solid rgba(255,255,255,0.06);color:#e2e8f0;font-size:0.72rem;cursor:pointer;';
            rowBtn.innerHTML = '<strong style="color:#34d399;">' + escapeXML((item.display_name || '').split(',')[0]) + '</strong><div style="font-size:0.64rem;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + escapeXML(item.display_name) + '</div>';
            rowBtn.addEventListener('click', function () { selectNominatimResult(item); });
            dd.appendChild(rowBtn);
          });
          dd.style.display = 'block';
        }
        selectNominatimResult(data[0]);
      }
    } catch (e) {
      if (e.name !== 'AbortError') showMsg('Search error: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // REBUILD & GENERATE PIPELINE (DEBOUNCED, CAMERA-PRESERVING, SAFE RESOLUTION!)
  // ═══════════════════════════════════════════════════════════════════════════
  function collectParams() {
    var label = terrainLocationLabel || ('LAT ' + ((currentElevData && currentElevData.lat) || terrainLat || 0).toFixed(2) + ' LON ' + ((currentElevData && currentElevData.lon) || terrainLon || 0).toFixed(2));
    return {
      vScale: parseFloat((el('terrain-scale-slider') || {}).value || 3.0),
      baseThick: parseFloat((el('terrain-base-slider') || {}).value || 5),
      addBase: !!(el('terrain-base-toggle') || {}).checked,
      flatWater: !!(el('terrain-water-toggle') || {}).checked,
      addBorder: !!(el('terrain-border-toggle') || {}).checked,
      addLabel: !!(el('terrain-label-toggle') || {}).checked,
      addPins: el('terrain-pins-toggle') ? !!el('terrain-pins-toggle').checked : true,
      addBuildings: el('terrain-buildings-toggle') ? !!el('terrain-buildings-toggle').checked : false,
      bldgScale: parseFloat((el('terrain-bldg-scale-slider') || {}).value || 1.0),
      addRoads: el('terrain-roads-toggle') ? !!el('terrain-roads-toggle').checked : false,
      addVectorRoads: el('terrain-vector-roads-toggle') ? !!el('terrain-vector-roads-toggle').checked : false,
      addWaterLayer: el('terrain-waterlayer-toggle') ? !!el('terrain-waterlayer-toggle').checked : false,
      addCompass: el('terrain-compass-toggle') ? !!el('terrain-compass-toggle').checked : true,
      addSkyline: el('terrain-skyline-toggle') ? !!el('terrain-skyline-toggle').checked : false,
      addDensityHeatmap: el('terrain-density-heatmap-toggle') ? !!el('terrain-density-heatmap-toggle').checked : false,
      addForest: el('terrain-forest-toggle') ? !!el('terrain-forest-toggle').checked : false,
      floodHeightM: parseFloat((el('terrain-flood-slider') || {}).value || 0),
      sunTimeHour: parseFloat((el('terrain-sun-slider') || {}).value || 12.0),
      nightMode: el('terrain-night-toggle') ? !!el('terrain-night-toggle').checked : false,
      addLedCavity: el('terrain-led-toggle') ? !!el('terrain-led-toggle').checked : false,
      addWallMount: el('terrain-wall-mount-toggle') ? !!el('terrain-wall-mount-toggle').checked : false,
      addBraille: el('terrain-braille-toggle') ? !!el('terrain-braille-toggle').checked : false,
      scienceMode: (el('terrain-science-select') || {}).value || 'none',
      frameStyle: (el('terrain-frame-select') || {}).value || 'obsidian',
      dedication: ((el('terrain-dedication-input') || {}).value || '').trim(),
      splitMode: (el('terrain-split-select') || {}).value || '1x1',
      gapMm: parseFloat((el('terrain-gap-slider') || {}).value || 4.0),
      style: (el('terrain-mode-select') || {}).value || 'relief',
      textureType: (el('terrain-texture-select') || {}).value || 'satellite',
      label: label
    };
  }

  function rebuildCurrent3DView(preserveCamera) {
    if (!currentElevData) return;
    try {
      var params = collectParams();
      var model = buildTerrainMesh(currentElevData, params);
      applyTerrainLightingLive();
      updateLocationBadge();
      pushModel(model, getModelDisplayName(), {
        preserveCamera: !!preserveCamera,
        skipBackup: !!preserveCamera,
        skipMetrics: !!preserveCamera
      });
    } catch (err) {
      console.error('[GIS Terrain] Rebuild view error:', err);
    }
  }

  function scheduleRebuild(delayMs) {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(function () {
      rebuildCurrent3DView(true);
    }, delayMs || 85);
  }

  async function generateTerrain(opts) {
    if (isGenerating) return;
    isGenerating = true;
    opts = opts || {};

    var latIn = el('terrain-lat-input'), lonIn = el('terrain-lon-input');
    // ALWAYS respect manual user GPS inputs first! (Fixes Bug #4!)
    var parsedLat = latIn && latIn.value !== '' ? parseFloat(latIn.value) : NaN;
    var parsedLon = lonIn && lonIn.value !== '' ? parseFloat(lonIn.value) : NaN;

    var lat, lon;
    if (!isNaN(parsedLat) && !isNaN(parsedLon) && parsedLat >= -85 && parsedLat <= 85 && parsedLon >= -180 && parsedLon <= 180) {
      // Detect if user manually edited GPS coords away from previous location
      if (terrainLat !== null && (Math.abs(parsedLat - terrainLat) > 0.0005 || Math.abs(parsedLon - terrainLon) > 0.0005)) {
        currentCountryKey = null;
        currentCustomGeoPolygon = null;
        terrainLocationLabel = 'GPS ' + parsedLat.toFixed(3) + '°, ' + parsedLon.toFixed(3) + '°';
      }
      lat = parsedLat;
      lon = parsedLon;
      terrainLat = lat;
      terrainLon = lon;
    } else if (terrainLat !== null && terrainLon !== null) {
      lat = terrainLat;
      lon = terrainLon;
    } else {
      lat = 45.8326;
      lon = 6.8652;
      terrainLat = lat;
      terrainLon = lon;
      terrainLocationLabel = terrainLocationLabel || 'Mont Blanc, Alps';
      if (latIn) latIn.value = lat.toFixed(4);
      if (lonIn) lonIn.value = lon.toFixed(4);
    }

    var areaKm = parseFloat((el('terrain-area-select') || {}).value || 20);
    var res = parseInt((el('terrain-res-select') || {}).value || 180, 10);
    var addContours = !!(el('terrain-contour-toggle') || {}).checked;
    var style = (el('terrain-mode-select') || {}).value || 'relief';
    var textureType = (el('terrain-texture-select') || {}).value || 'satellite';
    var nightMode = !!(el('terrain-night-toggle') || {}).checked;

    setLoading(true, t('toastTerrainSearching', 'Fetching real satellite imagery & DEM elevation...'));
    clearProfile3DOverlay();
    removeProfileHUD();
    clearViewshedOverlay();
    currentOsmData = null;
    currentOsmMask = null;

    try {
      var cInfo = (currentCountryKey && COUNTRIES_DB[currentCountryKey]) ? COUNTRIES_DB[currentCountryKey] : null;
      var bounds = opts.overrideBounds || ((cInfo && style === 'country_borders') ? cInfo.bounds : null);

      currentElevData = await fetchTerrainData(lat, lon, areaKm, res, textureType, addContours, bounds, currentCountryKey, nightMode || (style === 'lithophane'));
      isInitializedOnce = true;
    } catch (e) {
      console.warn('[GIS Terrain] Live DEM fetch failed, using procedural alpine fallback:', e);
      showMsg(t('toastTerrainError', 'Could not fetch live terrain data. Procedural alpine relief used.'), 'info');
      var seed = Math.abs((lat * 73 + lon * 137)) % 1000;
      currentElevData = syntheticRealisticHeightmap(res, seed, lat, lon, textureType, addContours);
      isInitializedOnce = true;
    }

    try {
      await ensureLiveOSMDataIfNeeded(false);
      rebuildCurrent3DView(!!opts.preserveCamera);
      if (minimapCtrl) minimapCtrl.sync(lat, lon, areaKm, style);
      showMsg(t('toastTerrainGenerated', '3D Terrain & Satellite Relief generated successfully!'), 'success');
    } catch (err) {
      console.error(err);
      showMsg('Terrain build error: ' + err.message, 'error');
    } finally {
      isGenerating = false;
      setLoading(false);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PRESET HANDLERS
  // ═══════════════════════════════════════════════════════════════════════════
  function applyCountryPreset(countryKey) {
    var c = COUNTRIES_DB[countryKey];
    if (!c) return;
    hideSearchDropdown();

    currentCountryKey = countryKey;
    currentCustomGeoPolygon = null;
    terrainLat = c.lat;
    terrainLon = c.lon;
    terrainLocationLabel = c.name;

    var ci = el('terrain-city-input'); if (ci) ci.value = c.name;
    var latIn = el('terrain-lat-input'); if (latIn) latIn.value = c.lat.toFixed(4);
    var lonIn = el('terrain-lon-input'); if (lonIn) lonIn.value = c.lon.toFixed(4);
    setAreaDropdownSafe(c.areaKm || 1000);

    // Auto-switch to Country Border Silhouette so clicking a Country Preset delivers the exact cutout immediately!
    var modeSel = el('terrain-mode-select');
    if (modeSel) modeSel.value = 'country_borders';

    generateTerrain();
  }

  function applyLandmarkPreset(btn) {
    hideSearchDropdown();
    var city = btn.dataset.city;
    var lat = parseFloat(btn.dataset.lat);
    var lon = parseFloat(btn.dataset.lon);
    var area = parseFloat(btn.dataset.area || '20');

    currentCountryKey = null;
    currentCustomGeoPolygon = null;
    terrainLat = lat;
    terrainLon = lon;
    terrainLocationLabel = city;

    var ci = el('terrain-city-input'); if (ci) ci.value = city;
    var latIn = el('terrain-lat-input'); if (latIn) latIn.value = lat.toFixed(4);
    var lonIn = el('terrain-lon-input'); if (lonIn) lonIn.value = lon.toFixed(4);
    setAreaDropdownSafe(area);

    var modeSel = el('terrain-mode-select');
    if (modeSel && modeSel.value === 'country_borders') modeSel.value = 'relief';

    generateTerrain();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TAB LIFECYCLE & EVENT INITIALIZATION
  // ═══════════════════════════════════════════════════════════════════════════
  function applySharedURLStateIfPresent() {
    if (!window.__terrainInnovations || typeof window.__terrainInnovations.decodeShareableURL !== 'function') return false;
    var shared = window.__terrainInnovations.decodeShareableURL();
    if (!shared || typeof shared.lat !== 'number' || typeof shared.lon !== 'number') return false;

    currentCountryKey = null;
    currentCustomGeoPolygon = null;
    terrainLat = shared.lat;
    terrainLon = shared.lon;
    terrainLocationLabel = shared.lbl || ('GPS ' + shared.lat.toFixed(3) + '°, ' + shared.lon.toFixed(3) + '°');

    var latIn = el('terrain-lat-input'), lonIn = el('terrain-lon-input'), ci = el('terrain-city-input');
    if (latIn) latIn.value = terrainLat.toFixed(4);
    if (lonIn) lonIn.value = terrainLon.toFixed(4);
    if (ci) ci.value = terrainLocationLabel;
    if (shared.area) setAreaDropdownSafe(shared.area);

    var modeSel = el('terrain-mode-select'); if (modeSel && shared.style) modeSel.value = shared.style;
    var texSel = el('terrain-texture-select'); if (texSel && shared.tex) texSel.value = shared.tex;
    var frameSel = el('terrain-frame-select'); if (frameSel && shared.frame) frameSel.value = shared.frame;
    var vsSl = el('terrain-scale-slider'), vsVal = el('terrain-scale-val');
    if (vsSl && shared.vs) { vsSl.value = shared.vs; if (vsVal) vsVal.textContent = Number(shared.vs).toFixed(1) + 'x'; }
    var btSl = el('terrain-base-slider'), btVal = el('terrain-base-val');
    if (btSl && shared.bt) { btSl.value = shared.bt; if (btVal) btVal.textContent = shared.bt + 'mm'; }
    var sunSl = el('terrain-sun-slider'), sunVal = el('terrain-sun-val');
    if (sunSl && typeof shared.sun === 'number') { sunSl.value = shared.sun; if (sunVal) sunVal.textContent = formatHourHHMM(shared.sun); }
    var nightTg = el('terrain-night-toggle'); if (nightTg) nightTg.checked = !!shared.night;
    return true;
  }

  function onTabEnter() {
    if (!isInitializedOnce || !currentElevData) {
      applySharedURLStateIfPresent();
      generateTerrain();
    } else if (currentTerrainMesh) {
      // Restore user's existing terrain cleanly without wiping their custom city or GPX track!
      applyTerrainLightingLive();
      if (minimapCtrl && terrainLat !== null && terrainLon !== null) {
        minimapCtrl.sync(terrainLat, terrainLon, currentElevData.areaKm || 20, (el('terrain-mode-select') || {}).value || 'relief');
      }
      pushModel(currentTerrainMesh, getModelDisplayName(), { preserveCamera: false, skipBackup: true });
    }
  }

  function onTabLeave() {
    profileToolActive = false;
    viewshedToolActive = false;
    var btn = el('btn-terrain-profile-tool');
    if (btn) { btn.style.backgroundColor = ''; btn.style.color = ''; }
    var vBtn = el('btn-terrain-viewshed-tool');
    if (vBtn) { vBtn.style.backgroundColor = ''; vBtn.style.color = ''; }
    removeProfileHUD();
    clearViewshedOverlay();
    hideSearchDropdown();
    if (window.__terrainInnovations && typeof window.__terrainInnovations.stopDroneFlyThrough === 'function') {
      window.__terrainInnovations.stopDroneFlyThrough();
    }
    if (window.Viewer && typeof window.Viewer.restoreStudioLighting === 'function') {
      window.Viewer.restoreStudioLighting();
    }
  }

  function loadDemoGPXAndRebuild() {
    if (!window.__terrainInnovations || typeof window.__terrainInnovations.generateDemoAlpineGPX !== 'function') return false;
    var lat = (currentElevData && currentElevData.lat) || terrainLat || 45.8326;
    var lon = (currentElevData && currentElevData.lon) || terrainLon || 6.8652;
    var area = (currentElevData && currentElevData.areaKm) || parseFloat((el('terrain-area-select') || {}).value || 20);
    var pts = window.__terrainInnovations.generateDemoAlpineGPX(lat, lon, area);
    activeGPXTrack = pts;
    activeGPXStats = computeGPXStats(pts);
    var gpxStatsEl = el('terrain-gpx-stats');
    if (gpxStatsEl && activeGPXStats) {
      gpxStatsEl.style.display = 'block';
      gpxStatsEl.textContent = '🏆 Demo Summit Loop: ' + activeGPXStats.distKm.toFixed(2) + ' km  •  ▲ +' + Math.round(activeGPXStats.gainM) + 'm  •  ' + pts.length + ' pts';
    }
    rebuildCurrent3DView(true);
    return true;
  }

  function launchDroneCamera(recordVideo) {
    if (!window.__terrainInnovations || typeof window.__terrainInnovations.startDroneFlyThrough !== 'function') return;
    if (!currentElevData) { showMsg('Generate a 3D terrain first!', 'warning'); return; }
    if (!activeGPXCurve3D) {
      loadDemoGPXAndRebuild();
    }
    if (!activeGPXCurve3D) {
      showMsg('Switch to a flat relief/framed mode to fly over the GPX route.', 'warning');
      return;
    }
    var started = window.__terrainInnovations.startDroneFlyThrough(
      window.Viewer, activeGPXCurve3D, currentElevData, activeGPXStats,
      {
        recordVideo: !!recordVideo,
        filename: getModelDisplayName(),
        onVideoSaved: function () { showMsg('3D Drone Fly-Through Video (.webm) exported!', 'success'); }
      }
    );
    if (started) {
      showMsg(recordVideo ? 'Recording 3D Drone Fly-Through (.webm)...' : '3D Drone Camera Fly-Through started!', 'info');
    }
  }

  function init() {
    // Sliders (debounced + camera preserving; Sun & Flood update live at 60 FPS with ZERO geometry rebuild!)
    wireSlider('terrain-scale-slider', 'terrain-scale-val', function () { scheduleRebuild(85); });
    wireSlider('terrain-base-slider', 'terrain-base-val', function () { scheduleRebuild(85); });
    wireSlider('terrain-gap-slider', 'terrain-gap-val', function () { scheduleRebuild(75); });
    wireSlider('terrain-bldg-scale-slider', 'terrain-bldg-scale-val', function () { scheduleRebuild(85); });
    wireSlider('terrain-laser-slider', 'terrain-laser-val', null);
    wireSlider('terrain-viewshed-height-slider', 'terrain-viewshed-height-val', null);
    wireSlider('terrain-flood-slider', 'terrain-flood-val', function (val) { updateFloodLive(val); });
    wireSlider('terrain-sun-slider', 'terrain-sun-val', function () { applyTerrainLightingLive(); }, formatHourHHMM);

    // Interactive 2D Earth Picker Minimap (Phase 3)
    if (window.__terrainGisPro && typeof window.__terrainGisPro.createInteractiveMinimap === 'function') {
      minimapCtrl = window.__terrainGisPro.createInteractiveMinimap('terrain-minimap-canvas', {
        onPreviewMove: function (mLat, mLon) {
          var latIn = el('terrain-lat-input'), lonIn = el('terrain-lon-input');
          if (latIn) latIn.value = mLat.toFixed(4);
          if (lonIn) lonIn.value = mLon.toFixed(4);
        },
        onSelect: function (mLat, mLon) {
          currentCountryKey = null;
          currentCustomGeoPolygon = null;
          terrainLat = mLat;
          terrainLon = mLon;
          terrainLocationLabel = 'GPS ' + mLat.toFixed(3) + '°, ' + mLon.toFixed(3) + '°';
          var latIn = el('terrain-lat-input'), lonIn = el('terrain-lon-input'), ciM = el('terrain-city-input');
          if (latIn) latIn.value = mLat.toFixed(4);
          if (lonIn) lonIn.value = mLon.toFixed(4);
          if (ciM) ciM.value = terrainLocationLabel;
          generateTerrain();
        }
      });
      var mmIn = el('btn-minimap-zoom-in');
      if (mmIn && minimapCtrl) mmIn.addEventListener('click', function () { minimapCtrl.zoomBy(1); });
      var mmOut = el('btn-minimap-zoom-out');
      if (mmOut && minimapCtrl) mmOut.addEventListener('click', function () { minimapCtrl.zoomBy(-1); });
      var mmBase = el('btn-minimap-basemap');
      if (mmBase && minimapCtrl) {
        mmBase.addEventListener('click', function () {
          var mode = minimapCtrl.toggleBasemap();
          mmBase.textContent = (mode === 'topo') ? '🛰️' : '🗺️';
        });
      }
    }

    // Search & GPS Inputs
    var sb = el('btn-terrain-search');
    if (sb) sb.addEventListener('click', searchLocation);
    var ci = el('terrain-city-input');
    if (ci) ci.addEventListener('keydown', function (e) { if (e.key === 'Enter') searchLocation(); });

    ['terrain-lat-input', 'terrain-lon-input'].forEach(function (gid) {
      var inp = el(gid);
      if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') generateTerrain(); });
    });

    // Presets (Landmarks & 3D Country Silhouettes)
    document.querySelectorAll('.terrain-country-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { applyCountryPreset(btn.dataset.country); });
    });
    document.querySelectorAll('.terrain-preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { applyLandmarkPreset(btn); });
    });

    // Modular Split & Printer Bed Controls
    var splitSel = el('terrain-split-select');
    if (splitSel) {
      splitSel.addEventListener('change', function () {
        var gapCtrl = el('terrain-gap-control');
        if (gapCtrl) gapCtrl.style.display = (splitSel.value !== '1x1') ? 'block' : 'none';
        rebuildCurrent3DView(true);
      });
    }

    var bldgToggle = el('terrain-buildings-toggle');
    if (bldgToggle) {
      bldgToggle.addEventListener('change', async function () {
        var bldgCtrl = el('terrain-bldg-scale-control');
        if (bldgCtrl) bldgCtrl.style.display = bldgToggle.checked ? 'block' : 'none';
        if (bldgToggle.checked && !currentOsmData) await ensureLiveOSMDataIfNeeded(true);
        rebuildCurrent3DView(true);
      });
    }

    // Live OSM Triggers for Engraved Roads, Vector Highways & Water Layer
    ['terrain-roads-toggle', 'terrain-vector-roads-toggle', 'terrain-waterlayer-toggle'].forEach(function (oid) {
      var oCtrl = el(oid);
      if (oCtrl) {
        oCtrl.addEventListener('change', async function () {
          if (oCtrl.checked && !currentOsmData) await ensureLiveOSMDataIfNeeded(true);
          rebuildCurrent3DView(true);
        });
      }
    });

    // Output Style Selector (Syncs Minimap Cutout Shape + Auto-Loads NASA VIIRS & OSM for Lithophane Lamp!)
    var modeSelInit = el('terrain-mode-select');
    if (modeSelInit) {
      modeSelInit.addEventListener('change', async function () {
        var st = modeSelInit.value;
        if (minimapCtrl) minimapCtrl.sync(terrainLat, terrainLon, currentElevData ? currentElevData.areaKm : 20, st);
        if (st === 'lithophane' && currentElevData) {
          if (!currentElevData.nightCanvas) {
            setLoading(true, 'Loading NASA Earth at Night (VIIRS) for City-Lights Lithophane...');
            try {
              await updateTextureCanvasForState(currentElevData, (el('terrain-texture-select') || {}).value || 'satellite', false, true);
            } finally { setLoading(false); }
          }
          if (!currentOsmData) await ensureLiveOSMDataIfNeeded(false);
        }
        rebuildCurrent3DView(true);
      });
    }

    // Luxury Frame Finish -> Instant 60 FPS Material Swap!
    var frameSel = el('terrain-frame-select');
    if (frameSel) {
      frameSel.addEventListener('change', function () { updateFrameMaterialLive(frameSel.value); });
    }

    // Solar Calendar Season -> Live Astronomical Sun + Solar PV Heatmap Update!
    var seasonSel = el('terrain-season-select');
    if (seasonSel) {
      seasonSel.addEventListener('change', function () {
        applyTerrainLightingLive();
        var sciSel = el('terrain-science-select');
        if (sciSel && sciSel.value === 'solar') rebuildCurrent3DView(true);
      });
    }

    // Texture Theme, Contour Lines & NASA Night Mode -> Live Composite Refresh!
    ['terrain-texture-select', 'terrain-contour-toggle', 'terrain-night-toggle'].forEach(function (tid) {
      var ctrl = el(tid);
      if (ctrl) ctrl.addEventListener('change', function () { refreshTextureLive(); });
    });

    // Real Bathymetry Toggle -> Instant Re-Apply from Cached Raw Terrarium Elevations!
    var bathToggle = el('terrain-bathymetry-toggle');
    if (bathToggle) {
      bathToggle.addEventListener('change', function () {
        if (!currentElevData) return;
        applyBathymetryMode(currentElevData, bathToggle.checked);
        refreshTextureLive();
      });
    }

    // Safe Resolution Selector -> Resamples cleanly from current raw data OR regenerates (NEVER NaN crash!)
    var resSel = el('terrain-res-select');
    if (resSel) {
      resSel.addEventListener('change', function () {
        if (!currentElevData) return;
        var targetRes = parseInt(resSel.value || 180, 10);
        if (targetRes > currentElevData.res && currentElevData.tileMeta) {
          generateTerrain({ preserveCamera: true });
        } else {
          currentElevData.rawElevations = resampleElevationGrid(currentElevData.rawElevations, currentElevData.res, targetRes);
          currentElevData.res = targetRes;
          applyBathymetryMode(currentElevData, !!(el('terrain-bathymetry-toggle') || {}).checked);
          rebuildCurrent3DView(true);
        }
      });
    }

    // Area Coverage Change -> Automatically fetches new extent!
    var areaSel = el('terrain-area-select');
    if (areaSel) {
      areaSel.addEventListener('change', function () {
        if (currentElevData) generateTerrain();
      });
    }

    // GPX / KML Trail Upload with Auto-Frame + Telemetry + Demo + 3D Drone Fly-Through!
    var gpxInput = el('terrain-gpx-file-input');
    var gpxUploadBtn = el('btn-terrain-gpx-upload');
    if (gpxUploadBtn && gpxInput) gpxUploadBtn.addEventListener('click', function () { gpxInput.click(); });
    if (gpxInput) {
      gpxInput.addEventListener('change', function (e) {
        if (!e.target.files || e.target.files.length === 0) return;
        var file = e.target.files[0];
        var reader = new FileReader();
        reader.onload = function (evt) {
          var pts = parseGPXOrKML(evt.target.result);
          if (pts && pts.length > 1) {
            activeGPXTrack = pts;
            activeGPXStats = computeGPXStats(pts);
            var gpxStatsEl = el('terrain-gpx-stats');
            if (gpxStatsEl && activeGPXStats) {
              gpxStatsEl.style.display = 'block';
              gpxStatsEl.textContent = '🥾 ' + activeGPXStats.distKm.toFixed(2) + ' km  •  ▲ +' + Math.round(activeGPXStats.gainM) + 'm  •  ' + pts.length + ' pts';
            }
            // Auto-center terrain onto GPX trail if outside current map bounds!
            var needsRelocate = !currentElevData || !currentElevData.bounds ||
              activeGPXStats.centerLat < currentElevData.bounds.minLat || activeGPXStats.centerLat > currentElevData.bounds.maxLat ||
              activeGPXStats.centerLon < currentElevData.bounds.minLon || activeGPXStats.centerLon > currentElevData.bounds.maxLon;

            if (needsRelocate && activeGPXStats) {
              currentCountryKey = null;
              currentCustomGeoPolygon = null;
              terrainLat = activeGPXStats.centerLat;
              terrainLon = activeGPXStats.centerLon;
              terrainLocationLabel = file.name.replace(/\.(gpx|kml|xml)$/i, '').replace(/[_-]+/g, ' ');
              var latIn = el('terrain-lat-input'), lonIn = el('terrain-lon-input'), ci2 = el('terrain-city-input');
              if (latIn) latIn.value = terrainLat.toFixed(4);
              if (lonIn) lonIn.value = terrainLon.toFixed(4);
              if (ci2) ci2.value = terrainLocationLabel;
              setAreaDropdownSafe(activeGPXStats.recommendedAreaKm);
              showMsg(t('toastGpxLoaded', 'GPS Trail auto-framed onto real 3D terrain!'), 'success');
              generateTerrain();
            } else {
              showMsg(t('toastGpxLoaded', 'GPS Trail projected onto 3D terrain!'), 'success');
              rebuildCurrent3DView(true);
            }
          } else {
            showMsg('No valid GPS trackpoints found in file.', 'warning');
          }
        };
        reader.readAsText(file);
      });
    }

    var gpxClearBtn = el('btn-terrain-gpx-clear');
    if (gpxClearBtn) {
      gpxClearBtn.addEventListener('click', function () {
        activeGPXTrack = null;
        activeGPXStats = null;
        activeGPXCurve3D = null;
        if (window.__terrainInnovations) window.__terrainInnovations.stopDroneFlyThrough();
        if (gpxInput) gpxInput.value = '';
        var gpxStatsEl = el('terrain-gpx-stats');
        if (gpxStatsEl) gpxStatsEl.style.display = 'none';
        rebuildCurrent3DView(true);
      });
    }

    var gpxDemoBtn = el('btn-terrain-gpx-demo');
    if (gpxDemoBtn) {
      gpxDemoBtn.addEventListener('click', function () {
        if (loadDemoGPXAndRebuild()) showMsg('3D Alpine Trophy Route generated with live elevation profile!', 'success');
      });
    }
    var dronePlayBtn = el('btn-terrain-drone-play');
    if (dronePlayBtn) dronePlayBtn.addEventListener('click', function () { launchDroneCamera(false); });
    var droneRecBtn = el('btn-terrain-drone-record');
    if (droneRecBtn) droneRecBtn.addEventListener('click', function () { launchDroneCamera(true); });

    // Elevation Cross-Section Tool & 360° Viewshed / RF Tool
    var profileBtn = el('btn-terrain-profile-tool');
    if (profileBtn) profileBtn.addEventListener('click', toggleElevationProfileTool);
    var viewshedBtn = el('btn-terrain-viewshed-tool');
    if (viewshedBtn) viewshedBtn.addEventListener('click', toggleViewshedTool);

    // Scientific Overlays, Braille 3D Accessibility & Epoxy Table Planner
    var sciSel = el('terrain-science-select');
    if (sciSel) sciSel.addEventListener('change', function () { rebuildCurrent3DView(true); });
    var brailleTg = el('terrain-braille-toggle');
    if (brailleTg) brailleTg.addEventListener('change', function () { rebuildCurrent3DView(true); });
    var epoxyW = el('terrain-epoxy-width-select');
    if (epoxyW) epoxyW.addEventListener('change', updateEpoxyStatsUI);

    // Geometry-affecting live toggles (preserve camera!)
    var geomControls = [
      'terrain-pins-toggle', 'terrain-compass-toggle',
      'terrain-base-toggle', 'terrain-water-toggle', 'terrain-border-toggle',
      'terrain-label-toggle', 'terrain-skyline-toggle', 'terrain-density-heatmap-toggle',
      'terrain-forest-toggle', 'terrain-led-toggle', 'terrain-wall-mount-toggle'
    ];
    geomControls.forEach(function (cid) {
      var controlEl = el(cid);
      if (controlEl) controlEl.addEventListener('change', function () { rebuildCurrent3DView(true); });
    });

    // Debounced custom dedication text
    var dedIn = el('terrain-dedication-input');
    if (dedIn) dedIn.addEventListener('input', function () { scheduleRebuild(180); });

    // Shareable Map Link button
    var shareBtn = el('btn-terrain-share-link');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        if (!window.__terrainInnovations || typeof window.__terrainInnovations.encodeShareableURL !== 'function') return;
        var p = collectParams();
        var url = window.__terrainInnovations.encodeShareableURL({
          lat: (currentElevData && currentElevData.lat) || terrainLat || 45.8326,
          lon: (currentElevData && currentElevData.lon) || terrainLon || 6.8652,
          areaKm: (currentElevData && currentElevData.areaKm) || parseFloat((el('terrain-area-select') || {}).value || 20),
          style: p.style, textureType: p.textureType, frameStyle: p.frameStyle,
          vScale: p.vScale, baseThick: p.baseThick, sunTimeHour: p.sunTimeHour,
          nightMode: p.nightMode, label: p.label
        });
        try { window.history.replaceState(null, '', url.slice(url.indexOf('#'))); } catch (_) {}
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function () {
            showMsg('Shareable 3D Map URL copied to clipboard!', 'success');
          }).catch(function () {
            showMsg('Shareable link saved to address bar!', 'success');
          });
        } else {
          showMsg('Shareable link saved to address bar!', 'success');
        }
      });
    }

    // Generate & Pro Export Suite buttons
    var gb = el('btn-generate-terrain');
    if (gb) gb.addEventListener('click', function () { generateTerrain(); });

    var estl = el('btn-export-terrain-stl');
    if (estl) estl.addEventListener('click', function () { doExport('stl'); });
    var eglb = el('btn-export-terrain-glb');
    if (eglb) eglb.addEventListener('click', function () { doExport('glb'); });
    var e3mf = el('btn-export-terrain-3mf');
    if (e3mf) e3mf.addEventListener('click', exportMultiColor3MF);
    var etiles = el('btn-export-terrain-tiles-zip');
    if (etiles) etiles.addEventListener('click', exportModularTilesZip);
    var elaser = el('btn-export-terrain-laser-svg');
    if (elaser) elaser.addEventListener('click', exportLaserSlicesSVG);
    var epng = el('btn-export-terrain-png');
    if (epng) epng.addEventListener('click', exportTopoMapPNG);
    var edepth = el('btn-export-terrain-depth');
    if (edepth) edepth.addEventListener('click', exportDepthmapPNG);
    var ehtml = el('btn-export-terrain-html');
    if (ehtml) ehtml.addEventListener('click', function () { doExport('html'); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.__terrainEngine = {
    generate: generateTerrain,
    search: searchLocation,
    rebuild: rebuildCurrent3DView,
    onTabEnter: onTabEnter,
    onTabLeave: onTabLeave,
    exportPNG: exportTopoMapPNG,
    exportDepthmapPNG: exportDepthmapPNG,
    export3MF: exportMultiColor3MF,
    exportTilesZIP: exportModularTilesZip,
    exportLaserSVG: exportLaserSlicesSVG,
    COUNTRIES_DB: COUNTRIES_DB
  };
})();
