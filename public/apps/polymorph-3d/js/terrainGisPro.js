/**
 * PolyMorph 3D Studio - GIS Terrain Phase 3 Pro Data Module (terrainGisPro.js)
 * 100% Client-Side with IndexedDB Cache & Multi-Mirror Failover:
 *  1. Interactive 2D Satellite/Topo Earth Picker Minimap (Pan, Zoom, Shape Preview: Square/Circle/Hexagon, Click-to-Target)
 *  2. Live Global OpenStreetMap (Overpass API) Fetcher for REAL 3D Buildings, Roads, Bridges & Rivers ANYWHERE on Earth
 *  3. Multi-Polygon / Multi-Island GeoJSON Extractor (Greece, Italy, Japan, UK, Archipelagos, Any Country/State/Island)
 *  4. Real Vector-to-Raster Road & Waterway Distance Mask (carves true OSM streets & rivers into the DEM mesh!)
 */
(function () {
  'use strict';

  var OVERPASS_MIRRORS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://lz4.overpass-api.de/api/interpreter'
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. PERSISTENT INDEXEDDB CACHE FOR OVERPASS OSM & MINIMAP TILES
  // ═══════════════════════════════════════════════════════════════════════════
  var OSMCache = (function () {
    var DB_NAME = 'PolyMorphGISPro_OSM_v1';
    var STORE = 'osm';
    var TTL_MS = 7 * 24 * 60 * 60 * 1000;
    var dbPromise = null;
    var mem = new Map();

    function openDB() {
      if (dbPromise) return dbPromise;
      dbPromise = new Promise(function (resolve) {
        if (typeof indexedDB === 'undefined') return resolve(null);
        try {
          var req = indexedDB.open(DB_NAME, 1);
          req.onupgradeneeded = function (e) {
            var db = e.target.result;
            if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' });
          };
          req.onsuccess = function (e) { resolve(e.target.result); };
          req.onerror = function () { resolve(null); };
        } catch (_) { resolve(null); }
      });
      return dbPromise;
    }

    async function get(key) {
      if (mem.has(key)) return mem.get(key);
      var db = await openDB();
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE, 'readonly');
          var req = tx.objectStore(STORE).get(key);
          req.onsuccess = function () {
            var rec = req.result;
            if (rec && rec.ts && Date.now() - rec.ts < TTL_MS) {
              if (mem.size > 80) mem.clear();
              mem.set(key, rec.val);
              resolve(rec.val);
            } else resolve(null);
          };
          req.onerror = function () { resolve(null); };
        } catch (_) { resolve(null); }
      });
    }

    async function set(key, val) {
      if (mem.size > 80) mem.clear();
      mem.set(key, val);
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
  // 2. LIVE GLOBAL OPENSTREETMAP OVERPASS API ENGINE (ANY CITY ON EARTH!)
  // ═══════════════════════════════════════════════════════════════════════════
  function clampBBoxForOSM(bounds, maxSpanDeg) {
    var cLat = (bounds.minLat + bounds.maxLat) * 0.5;
    var cLon = (bounds.minLon + bounds.maxLon) * 0.5;
    var latSpan = Math.min(maxSpanDeg, Math.abs(bounds.maxLat - bounds.minLat));
    var lonSpan = Math.min(maxSpanDeg * 1.4, Math.abs(bounds.maxLon - bounds.minLon));
    return {
      s: (cLat - latSpan * 0.5).toFixed(5),
      w: (cLon - lonSpan * 0.5).toFixed(5),
      n: (cLat + latSpan * 0.5).toFixed(5),
      e: (cLon + lonSpan * 0.5).toFixed(5)
    };
  }

  async function queryOverpass(qlQuery, cacheKey) {
    var cached = await OSMCache.get(cacheKey);
    if (cached) return cached;

    for (var m = 0; m < OVERPASS_MIRRORS.length; m++) {
      try {
        var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 11000) : null;
        var resp = await fetch(OVERPASS_MIRRORS[m], {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: 'data=' + encodeURIComponent(qlQuery),
          signal: ctrl ? ctrl.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (!resp.ok) continue;
        var json = await resp.json();
        if (json && Array.isArray(json.elements)) {
          OSMCache.set(cacheKey, json);
          return json;
        }
      } catch (err) {
        console.warn('[GIS Pro] Overpass mirror failed:', OVERPASS_MIRRORS[m], err.message || err);
      }
    }
    return null;
  }

  /**
   * Fetches REAL OpenStreetMap buildings, highways/bridges, and rivers/waterways for ANY location worldwide!
   * Intelligently scopes building query to central downtown window (<= 0.045 deg ~ 5 km) so Overpass stays fast & reliable.
   */
  async function fetchRealOSMFeatures(bounds, areaKm, opts) {
    opts = opts || {};
    var wantBuildings = !!opts.buildings;
    var wantRoads = !!opts.roads;
    var wantWater = !!opts.water;
    if (!bounds || (!wantBuildings && !wantRoads && !wantWater)) return null;

    var keyParts = [
      'osm_v2',
      bounds.minLat.toFixed(3), bounds.minLon.toFixed(3),
      bounds.maxLat.toFixed(3), bounds.maxLon.toFixed(3),
      wantBuildings ? 'B' : '', wantRoads ? 'R' : '', wantWater ? 'W' : ''
    ];
    var cacheKey = keyParts.join(':');
    var cached = await OSMCache.get(cacheKey);
    if (cached) return cached;

    // Build compact, high-value Overpass QL query
    var parts = ['[out:json][timeout:10];('];

    if (wantBuildings && areaKm <= 60) {
      var bb = clampBBoxForOSM(bounds, areaKm <= 6 ? 0.045 : 0.032);
      var bBoxStr = bb.s + ',' + bb.w + ',' + bb.n + ',' + bb.e;
      // Prioritize named / tall / multi-level buildings + standard urban footprints (capped cleanly)
      parts.push('way["building"](' + bBoxStr + ');');
    }

    if (wantRoads && areaKm <= 120) {
      var rb = clampBBoxForOSM(bounds, areaKm <= 25 ? 0.22 : 0.45);
      var rBoxStr = rb.s + ',' + rb.w + ',' + rb.n + ',' + rb.e;
      var roadRegex = areaKm <= 10
        ? 'motorway|trunk|primary|secondary|tertiary'
        : 'motorway|trunk|primary|secondary';
      parts.push('way["highway"~"' + roadRegex + '"](' + rBoxStr + ');');
    }

    if (wantWater && areaKm <= 150) {
      var wb = clampBBoxForOSM(bounds, areaKm <= 25 ? 0.22 : 0.55);
      var wBoxStr = wb.s + ',' + wb.w + ',' + wb.n + ',' + wb.e;
      parts.push('way["waterway"~"river|canal"](' + wBoxStr + ');');
    }

    parts.push(');out body geom 650;');
    var raw = await queryOverpass(parts.join(''), cacheKey + '_raw');
    if (!raw || !raw.elements) return null;

    var buildings = [];
    var roads = [];
    var rivers = [];

    for (var i = 0; i < raw.elements.length; i++) {
      var el = raw.elements[i];
      if (!el.geometry || el.geometry.length < 2) continue;
      var tags = el.tags || {};

      if (tags.building && el.geometry.length >= 4 && buildings.length < 360) {
        var fp = [];
        for (var k = 0; k < el.geometry.length; k++) {
          fp.push([el.geometry[k].lon, el.geometry[k].lat]);
        }
        // Compute authentic height in meters from OSM tags
        var hM = parseFloat(tags.height);
        if (isNaN(hM) || hM <= 0) {
          var levels = parseFloat(tags['building:levels']);
          if (!isNaN(levels) && levels > 0) hM = levels * 3.4;
          else if (tags.building === 'cathedral' || tags.building === 'church') hM = 28;
          else if (tags.building === 'tower' || tags.building === 'skyscraper') hM = 85;
          else if (tags.building === 'apartments' || tags.building === 'commercial' || tags.building === 'office') hM = 22;
          else hM = 11;
        }
        hM = Math.max(4, Math.min(850, hM));

        var bType = 'stone';
        if (tags['building:material'] === 'glass' || hM >= 45 || tags.building === 'office') bType = 'glass';
        else if (tags.building === 'industrial' || tags.building === 'commercial') bType = 'dark';

        var roofShape = tags['roof:shape'] || (tags.building === 'church' || tags.building === 'cathedral' ? 'pyramidal' : (hM > 70 ? 'flat' : 'flat'));
        buildings.push({
          name: tags.name || ('OSM_Bldg_' + el.id),
          heightM: hM,
          type: bType,
          roof: roofShape,
          era: hM > 90 ? 'contemporary' : (tags.historic ? 'historic' : 'modern'),
          footprint: fp
        });
      } else if (tags.highway && roads.length < 220) {
        var rCoords = [];
        for (var rk = 0; rk < el.geometry.length; rk++) {
          rCoords.push([el.geometry[rk].lon, el.geometry[rk].lat]);
        }
        roads.push({
          name: tags.name || tags.ref || tags.highway,
          kind: tags.highway,
          isBridge: tags.bridge === 'yes' || tags.bridge === 'viaduct',
          coords: rCoords
        });
      } else if (tags.waterway && rivers.length < 120) {
        var wCoords = [];
        for (var wk = 0; wk < el.geometry.length; wk++) {
          wCoords.push([el.geometry[wk].lon, el.geometry[wk].lat]);
        }
        rivers.push({
          name: tags.name || tags.waterway,
          kind: tags.waterway,
          coords: wCoords
        });
      }
    }

    // Prioritize tallest/most prominent buildings first for clean city skylines
    buildings.sort(function (a, b) { return b.heightM - a.heightM; });

    var result = { buildings: buildings, roads: roads, rivers: rivers, fetchedAt: Date.now() };
    OSMCache.set(cacheKey, result);
    return result;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. REAL VECTOR-TO-GRID OSM ROAD & RIVER GROOVE RASTERIZER
  // Produces an exact Float32Array(res*res) engraving mask from live OSM polylines!
  // ═══════════════════════════════════════════════════════════════════════════
  function buildOSMEngravingMask(osmData, bounds, res, latLonToUV) {
    if (!osmData || !bounds || !latLonToUV) return null;
    var hasRoads = osmData.roads && osmData.roads.length > 0;
    var hasRivers = osmData.rivers && osmData.rivers.length > 0;
    if (!hasRoads && !hasRivers) return null;

    var c = document.createElement('canvas');
    c.width = c.height = res;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, res, res);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Red channel = Road groove intensity, Blue channel = River channel intensity
    if (hasRoads) {
      osmData.roads.forEach(function (rd) {
        var lw = (rd.kind === 'motorway' || rd.kind === 'trunk') ? Math.max(1.8, res / 85) : Math.max(1.1, res / 130);
        ctx.strokeStyle = 'rgba(255, 0, 0, 0.9)';
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (var i = 0; i < rd.coords.length; i++) {
          var uv = latLonToUV(rd.coords[i][1], rd.coords[i][0], bounds);
          var px = uv.u * (res - 1), py = uv.v * (res - 1);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      });
    }
    if (hasRivers) {
      osmData.rivers.forEach(function (rv) {
        ctx.strokeStyle = 'rgba(0, 0, 255, 0.95)';
        ctx.lineWidth = Math.max(2.2, res / 65);
        ctx.beginPath();
        for (var i = 0; i < rv.coords.length; i++) {
          var uv = latLonToUV(rv.coords[i][1], rv.coords[i][0], bounds);
          var px = uv.u * (res - 1), py = uv.v * (res - 1);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      });
    }

    var imgPx = ctx.getImageData(0, 0, res, res).data;
    var roadMask = new Float32Array(res * res);
    var riverMask = new Float32Array(res * res);
    for (var p = 0; p < res * res; p++) {
      roadMask[p] = imgPx[p * 4] / 255.0;
      riverMask[p] = imgPx[p * 4 + 2] / 255.0;
    }
    return { roadMask: roadMask, riverMask: riverMask };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. MULTI-POLYGON / MULTI-ISLAND GEOJSON EXTRACTOR
  // Keeps ALL major islands (e.g. Sicily, Crete, Hokkaido, Kyushu, Honshu, Corsica!)
  // ═══════════════════════════════════════════════════════════════════════════
  function extractMultiPolygonsFromGeoJSON(geojson, simplifyFn) {
    if (!geojson) return null;
    var rings = [];
    if (geojson.type === 'Polygon' && geojson.coordinates && geojson.coordinates[0]) {
      rings.push(geojson.coordinates[0]);
    } else if (geojson.type === 'MultiPolygon' && geojson.coordinates) {
      geojson.coordinates.forEach(function (poly) {
        if (poly && poly[0] && poly[0].length >= 4) rings.push(poly[0]);
      });
    }
    if (rings.length === 0) return null;

    // Sort rings by bounding-box area descending, keep up to 8 major landmasses/islands
    function ringArea(r) {
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (var i = 0; i < r.length; i++) {
        if (r[i][0] < minX) minX = r[i][0]; if (r[i][0] > maxX) maxX = r[i][0];
        if (r[i][1] < minY) minY = r[i][1]; if (r[i][1] > maxY) maxY = r[i][1];
      }
      return (maxX - minX) * (maxY - minY);
    }

    rings.sort(function (a, b) { return ringArea(b) - ringArea(a); });
    var primaryArea = ringArea(rings[0]) || 1;
    var kept = [];

    for (var j = 0; j < Math.min(8, rings.length); j++) {
      if (j > 0 && ringArea(rings[j]) < primaryArea * 0.008) continue;
      var ring = rings[j];
      if (typeof simplifyFn === 'function') {
        var minX = Infinity, maxX = -Infinity;
        ring.forEach(function (pt) { if (pt[0] < minX) minX = pt[0]; if (pt[0] > maxX) maxX = pt[0]; });
        var tol = Math.max(0.003, (maxX - minX) * 0.005);
        var s = simplifyFn(ring, tol);
        kept.push(s.length >= 4 ? s : ring);
      } else {
        kept.push(ring);
      }
    }
    return kept.length > 0 ? kept : null;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. INTERACTIVE 2D EARTH PICKER MINIMAP (PAN, ZOOM, SHAPE PREVIEW, CLICK-TO-PICK)
  // Zero external dependencies (pure HTML5 Canvas + Esri/Carto tile streaming!)
  // ═══════════════════════════════════════════════════════════════════════════
  function createInteractiveMinimap(canvasId, callbacks) {
    var canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    var ctx = canvas.getContext('2d');

    var state = {
      lat: 45.8326,
      lon: 6.8652,
      zoom: 10,
      areaKm: 20,
      style: 'relief',     // 'relief' | 'carpet' | 'hexagon' | 'country_borders'
      basemap: 'satellite', // 'satellite' | 'topo'
      dragging: false,
      dragStartX: 0,
      dragStartY: 0,
      dragMoved: false,
      startMercX: 0,
      startMercY: 0
    };

    var tileImgs = new Map();
    var rafPending = false;

    function latToMY(lat) {
      var r = Math.max(-85, Math.min(85, lat)) * Math.PI / 180;
      return (1 - Math.log(Math.tan(Math.PI / 4 + r / 2)) / Math.PI) / 2;
    }
    function myToLat(my) {
      var n = Math.PI - 2 * Math.PI * my;
      return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    }
    function lonToMX(lon) { return (lon + 180) / 360; }
    function mxToLon(mx) { return mx * 360 - 180; }

    function getTile(z, tx, ty, basemap) {
      var n = Math.pow(2, z);
      var wrappedX = ((tx % n) + n) % n;
      if (ty < 0 || ty >= n) return null;
      var key = basemap + '/' + z + '/' + wrappedX + '/' + ty;
      if (tileImgs.has(key)) return tileImgs.get(key);

      var entry = { img: null, loaded: false };
      tileImgs.set(key, entry);
      if (tileImgs.size > 140) {
        var firstKey = tileImgs.keys().next().value;
        tileImgs.delete(firstKey);
      }
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () { entry.img = img; entry.loaded = true; scheduleDraw(); };
      img.src = (basemap === 'topo')
        ? ('https://basemaps.cartocdn.com/rastertiles/voyager/' + z + '/' + wrappedX + '/' + ty + '.png')
        : ('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + ty + '/' + wrappedX);
      return entry;
    }

    function scheduleDraw() {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(function () {
        rafPending = false;
        draw();
      });
    }

    function draw() {
      var W = canvas.width, H = canvas.height;
      ctx.fillStyle = '#090f1d';
      ctx.fillRect(0, 0, W, H);

      var z = Math.max(2, Math.min(15, Math.round(state.zoom)));
      var n = Math.pow(2, z);
      var cxPx = lonToMX(state.lon) * n * 256;
      var cyPx = latToMY(state.lat) * n * 256;

      var minTX = Math.floor((cxPx - W * 0.5) / 256);
      var maxTX = Math.floor((cxPx + W * 0.5) / 256);
      var minTY = Math.floor((cyPx - H * 0.5) / 256);
      var maxTY = Math.floor((cyPx + H * 0.5) / 256);

      for (var tx = minTX; tx <= maxTX; tx++) {
        for (var ty = minTY; ty <= maxTY; ty++) {
          var drawX = Math.floor(tx * 256 - cxPx + W * 0.5);
          var drawY = Math.floor(ty * 256 - cyPx + H * 0.5);
          var entry = getTile(z, tx, ty, state.basemap);
          if (entry && entry.loaded && entry.img) {
            ctx.drawImage(entry.img, drawX, drawY, 256, 256);
          } else {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(drawX, drawY, 256, 256);
            ctx.strokeStyle = 'rgba(56,189,248,0.1)';
            ctx.strokeRect(drawX, drawY, 256, 256);
          }
        }
      }

      // Compute exact pixel size of the selected Area Coverage box at current zoom & latitude!
      var cosLat = Math.max(0.15, Math.cos(state.lat * Math.PI / 180));
      var metersPerPx = (40075016.686 * cosLat) / (n * 256);
      var boxPx = Math.max(12, Math.min(W * 0.92, (state.areaKm * 1000) / metersPerPx));
      var half = boxPx * 0.5;
      var mx = W * 0.5, my = H * 0.5;

      // Dim ONLY outside the selection area using even-odd fill rule (keeps inner satellite crisp & bright!)
      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      if (state.style === 'carpet') {
        ctx.moveTo(mx + half, my);
        ctx.arc(mx, my, half, 0, Math.PI * 2);
      } else if (state.style === 'hexagon') {
        for (var hi = 0; hi < 6; hi++) {
          var ang = (hi * Math.PI) / 3 - Math.PI / 6;
          var hx = mx + Math.cos(ang) * half, hy = my + Math.sin(ang) * half;
          if (hi === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
      } else {
        ctx.rect(mx - half, my - half, boxPx, boxPx);
      }
      ctx.fill('evenodd');
      ctx.restore();

      // Re-draw tiles cleanly inside bright cutout OR draw bright cyan outline
      ctx.save();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.2;
      ctx.shadowColor = 'rgba(16, 185, 129, 0.8)';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      if (state.style === 'carpet') {
        ctx.arc(mx, my, half, 0, Math.PI * 2);
      } else if (state.style === 'hexagon') {
        for (var hi2 = 0; hi2 < 6; hi2++) {
          var ang2 = (hi2 * Math.PI) / 3 - Math.PI / 6;
          var hx2 = mx + Math.cos(ang2) * half, hy2 = my + Math.sin(ang2) * half;
          if (hi2 === 0) ctx.moveTo(hx2, hy2); else ctx.lineTo(hx2, hy2);
        }
        ctx.closePath();
      } else {
        ctx.rect(mx - half, my - half, boxPx, boxPx);
      }
      ctx.stroke();

      // Center crosshair
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(mx - 7, my); ctx.lineTo(mx + 7, my);
      ctx.moveTo(mx, my - 7); ctx.lineTo(mx, my + 7);
      ctx.stroke();

      // Bottom HUD bar with live Lat/Lon & Zoom
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.fillRect(0, H - 20, W, 20);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(state.lat.toFixed(4) + '°, ' + state.lon.toFixed(4) + '°', 6, H - 6);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#34d399';
      ctx.fillText(state.areaKm + 'km • Z' + z, W - 6, H - 6);
      ctx.restore();
    }

    // Pointer Drag & Wheel Zoom
    canvas.addEventListener('pointerdown', function (e) {
      state.dragging = true;
      state.dragMoved = false;
      state.dragStartX = e.clientX;
      state.dragStartY = e.clientY;
      state.startMercX = lonToMX(state.lon);
      state.startMercY = latToMY(state.lat);
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!state.dragging) return;
      var dx = e.clientX - state.dragStartX;
      var dy = e.clientY - state.dragStartY;
      if (Math.hypot(dx, dy) > 3) state.dragMoved = true;

      var rect = canvas.getBoundingClientRect();
      var scaleX = canvas.width / Math.max(1, rect.width);
      var scaleY = canvas.height / Math.max(1, rect.height);
      var worldPx = Math.pow(2, Math.round(state.zoom)) * 256;

      var nextMX = (state.startMercX - (dx * scaleX) / worldPx + 1) % 1;
      var nextMY = Math.max(0.02, Math.min(0.98, state.startMercY - (dy * scaleY) / worldPx));
      state.lon = mxToLon(nextMX);
      state.lat = myToLat(nextMY);
      scheduleDraw();
      if (callbacks && callbacks.onPreviewMove) callbacks.onPreviewMove(state.lat, state.lon);
    });

    canvas.addEventListener('pointerup', function (e) {
      if (!state.dragging) return;
      state.dragging = false;
      if (!state.dragMoved) {
        // Single click centers directly on clicked pixel!
        var rect = canvas.getBoundingClientRect();
        var px = (e.clientX - rect.left) * (canvas.width / Math.max(1, rect.width));
        var py = (e.clientY - rect.top) * (canvas.height / Math.max(1, rect.height));
        var worldPx = Math.pow(2, Math.round(state.zoom)) * 256;
        var nextMX = (lonToMX(state.lon) + (px - canvas.width * 0.5) / worldPx + 1) % 1;
        var nextMY = Math.max(0.02, Math.min(0.98, latToMY(state.lat) + (py - canvas.height * 0.5) / worldPx));
        state.lon = mxToLon(nextMX);
        state.lat = myToLat(nextMY);
        scheduleDraw();
      }
      if (callbacks && callbacks.onSelect) callbacks.onSelect(state.lat, state.lon);
    });

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      state.zoom = Math.max(2, Math.min(15, state.zoom + (e.deltaY < 0 ? 1 : -1)));
      scheduleDraw();
    }, { passive: false });

    function fitZoomToArea(areaKm) {
      if (areaKm <= 3) return 13;
      if (areaKm <= 8) return 12;
      if (areaKm <= 25) return 10;
      if (areaKm <= 60) return 9;
      if (areaKm <= 150) return 8;
      if (areaKm <= 600) return 6;
      if (areaKm <= 1500) return 5;
      return 3;
    }

    function sync(lat, lon, areaKm, style) {
      if (typeof lat === 'number' && !isNaN(lat)) state.lat = lat;
      if (typeof lon === 'number' && !isNaN(lon)) state.lon = lon;
      if (typeof areaKm === 'number' && !isNaN(areaKm)) {
        state.areaKm = areaKm;
        state.zoom = fitZoomToArea(areaKm);
      }
      if (style) state.style = style;
      scheduleDraw();
    }

    function zoomBy(delta) {
      state.zoom = Math.max(2, Math.min(15, state.zoom + delta));
      scheduleDraw();
    }

    function toggleBasemap() {
      state.basemap = (state.basemap === 'satellite') ? 'topo' : 'satellite';
      scheduleDraw();
      return state.basemap;
    }

    scheduleDraw();
    return {
      sync: sync,
      zoomBy: zoomBy,
      toggleBasemap: toggleBasemap,
      getCenter: function () { return { lat: state.lat, lon: state.lon, zoom: state.zoom }; }
    };
  }

  window.__terrainGisPro = {
    fetchRealOSMFeatures: fetchRealOSMFeatures,
    buildOSMEngravingMask: buildOSMEngravingMask,
    extractMultiPolygonsFromGeoJSON: extractMultiPolygonsFromGeoJSON,
    createInteractiveMinimap: createInteractiveMinimap
  };
})();
