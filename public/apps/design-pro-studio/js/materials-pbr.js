/**
 * Design Pro Studio v4.0 — Procedural 512x512 PBR Texture & Material Engine (Three.js r165)
 * Generates crisp, cached diffuse (SRGBColorSpace) + bump/roughness maps for:
 *  - 10 Architectural Flooring Materials (Herringbone Oak, Plank, Walnut, Carrara Marble, Porcelain Tile,
 *    Microcement, Berber Carpet, Terracotta, Slate, Bistro Checker)
 *  - 8 Architectural Wall Finishes (Matte Plaster, Venetian Limewash, Acoustic Wood Slats, Loft Brick,
 *    Board Concrete, Subway Ceramic Tile, Fluted Wallpaper, Calacatta Marble)
 *  - Realistic Furniture Materials (Bouclé Fabric, Velvet, Leather, Wood Grain, Brushed Brass, Matte Steel)
 * Zero external texture downloads — 100% offline-reliable & cleanly disposable!
 */
import * as THREE from 'three';

function hexToRgb(hex) {
  const c = new THREE.Color(hex || '#cccccc');
  return { r: Math.round(c.r * 255), g: Math.round(c.g * 255), b: Math.round(c.b * 255) };
}

function shade(rgb, delta) {
  const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(rgb.r + delta)},${clamp(rgb.g + delta)},${clamp(rgb.b + delta)})`;
}

function createHashRng(seed) {
  let s = (seed >>> 0) || 1337;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const _texCache = new Map();

function makeCanvasPair(size = 512) {
  const cDiff = document.createElement('canvas');
  cDiff.width = cDiff.height = size;
  const cBump = document.createElement('canvas');
  cBump.width = cBump.height = size;
  return {
    cDiff, ctx: cDiff.getContext('2d'),
    cBump, bCtx: cBump.getContext('2d')
  };
}

function buildTextureSet(kind, hexColor, repeatX = 2, repeatY = 2) {
  const key = `${kind}|${hexColor}|${repeatX.toFixed(2)}|${repeatY.toFixed(2)}`;
  if (_texCache.has(key)) return _texCache.get(key);

  const S = 512;
  const { cDiff, ctx, cBump, bCtx } = makeCanvasPair(S);
  const rgb = hexToRgb(hexColor);
  const rng = createHashRng(kind.length * 997 + rgb.r * 31 + rgb.g * 17 + rgb.b);

  ctx.fillStyle = shade(rgb, 0);
  ctx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, S, S);

  if (kind === 'parquet') {
    // Architectural Oak Herringbone Chevron Parquet!
    const cols = 8, rows = 16;
    const pw = S / cols, ph = S / rows;
    for (let r = -2; r < rows + 2; r++) {
      for (let c = 0; c < cols; c++) {
        const tone = (rng() - 0.5) * 26;
        const x = c * pw, y = r * ph;
        ctx.save();
        ctx.beginPath();
        if (c % 2 === 0) {
          ctx.moveTo(x, y); ctx.lineTo(x + pw, y + ph); ctx.lineTo(x + pw, y + ph * 2); ctx.lineTo(x, y + ph);
        } else {
          ctx.moveTo(x, y + ph); ctx.lineTo(x + pw, y); ctx.lineTo(x + pw, y + ph); ctx.lineTo(x, y + ph * 2);
        }
        ctx.closePath();
        ctx.fillStyle = shade(rgb, tone);
        ctx.fill();
        ctx.strokeStyle = shade(rgb, -36);
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Fine wood grain lines
        ctx.clip();
        ctx.strokeStyle = shade(rgb, tone - 14);
        ctx.lineWidth = 1;
        for (let g = 0; g < 6; g++) {
          ctx.beginPath();
          ctx.moveTo(x, y + g * 8);
          ctx.lineTo(x + pw, y + ph + g * 8);
          ctx.stroke();
        }
        ctx.restore();

        bCtx.strokeStyle = '#303030';
        bCtx.lineWidth = 2;
        bCtx.beginPath();
        if (c % 2 === 0) { bCtx.moveTo(x, y); bCtx.lineTo(x + pw, y + ph); }
        else { bCtx.moveTo(x, y + ph); bCtx.lineTo(x + pw, y); }
        bCtx.stroke();
      }
    }
  } else if (kind === 'wood' || kind === 'walnut') {
    // Wide Natural Oak / Walnut Planks with organic wood grain
    const planks = 6;
    const pw = S / planks;
    for (let p = 0; p < planks; p++) {
      const tone = (rng() - 0.5) * 24;
      const x = p * pw;
      ctx.fillStyle = shade(rgb, tone);
      ctx.fillRect(x, 0, pw, S);
      // Grain fibers
      for (let i = 0; i < 36; i++) {
        const gx = x + rng() * pw;
        ctx.strokeStyle = shade(rgb, tone + (rng() > 0.5 ? -14 : 9));
        ctx.lineWidth = 0.8 + rng() * 1.4;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.bezierCurveTo(gx + (rng() - 0.5) * 10, S * 0.33, gx + (rng() - 0.5) * 10, S * 0.66, gx, S);
        ctx.stroke();
      }
      // Plank joint groove
      ctx.fillStyle = shade(rgb, -42);
      ctx.fillRect(x, 0, 2, S);
      bCtx.fillStyle = '#252525';
      bCtx.fillRect(x, 0, 2.5, S);
      // Horizontal stagger butt joint
      const jy = Math.floor(((p * 193) % S));
      ctx.fillRect(x, jy, pw, 2);
      bCtx.fillRect(x, jy, pw, 2.5);
    }
  } else if (kind === 'marble' || kind === 'marble_wall') {
    // Carrara / Calacatta Natural Veined Marble!
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = `rgba(${Math.max(0, rgb.r - 55)},${Math.max(0, rgb.g - 55)},${Math.max(0, rgb.b - 50)},${0.08 + rng() * 0.22})`;
      ctx.lineWidth = 1.2 + rng() * 6.5;
      ctx.beginPath();
      let x = rng() * S, y = 0;
      ctx.moveTo(x, y);
      for (let seg = 1; seg <= 6; seg++) {
        x += (rng() - 0.42) * 120;
        y = (seg / 6) * S;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Large marble slab grout lines
    ctx.strokeStyle = shade(rgb, -24);
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, S - 2, S - 2);
    ctx.beginPath(); ctx.moveTo(S / 2, 0); ctx.lineTo(S / 2, S); ctx.stroke();
    bCtx.strokeStyle = '#484848'; bCtx.lineWidth = 2; bCtx.strokeRect(1, 1, S - 2, S - 2);
  } else if (kind === 'tile' || kind === 'terracotta' || kind === 'slate') {
    const grid = kind === 'tile' ? 2 : 4;
    const cell = S / grid;
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const tone = (rng() - 0.5) * (kind === 'slate' ? 28 : 16);
        ctx.fillStyle = shade(rgb, tone);
        ctx.fillRect(c * cell + 3, r * cell + 3, cell - 6, cell - 6);
        // Subtle stone speckle
        for (let k = 0; k < 45; k++) {
          ctx.fillStyle = shade(rgb, tone + (rng() - 0.5) * 20);
          ctx.fillRect(c * cell + 4 + rng() * (cell - 8), r * cell + 4 + rng() * (cell - 8), 2, 2);
        }
        bCtx.fillStyle = '#a0a0a0';
        bCtx.fillRect(c * cell + 3, r * cell + 3, cell - 6, cell - 6);
      }
    }
    // Crisp grout lines
    ctx.strokeStyle = shade(rgb, -38);
    ctx.lineWidth = 4;
    bCtx.strokeStyle = '#202020';
    bCtx.lineWidth = 5;
    for (let i = 0; i <= grid; i++) {
      ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(S, i * cell); ctx.stroke();
      bCtx.beginPath(); bCtx.moveTo(i * cell, 0); bCtx.lineTo(i * cell, S); bCtx.stroke();
      bCtx.beginPath(); bCtx.moveTo(0, i * cell); bCtx.lineTo(S, i * cell); bCtx.stroke();
    }
  } else if (kind === 'checker') {
    const n = 4, cell = S / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const dark = (r + c) % 2 === 1;
        ctx.fillStyle = dark ? '#262930' : '#f2eee6';
        ctx.fillRect(c * cell, r * cell, cell, cell);
      }
    }
  } else if (kind === 'wood_slats') {
    // Designer Vertical Acoustic Oak Slats over Dark Acoustic Felt!
    ctx.fillStyle = '#1b1d22';
    ctx.fillRect(0, 0, S, S);
    bCtx.fillStyle = '#101010';
    bCtx.fillRect(0, 0, S, S);
    const slats = 16;
    const pitch = S / slats;
    const slatW = pitch * 0.66;
    for (let i = 0; i < slats; i++) {
      const x = i * pitch + (pitch - slatW) * 0.5;
      const tone = (rng() - 0.5) * 18;
      const grad = ctx.createLinearGradient(x, 0, x + slatW, 0);
      grad.addColorStop(0, shade(rgb, tone - 18));
      grad.addColorStop(0.25, shade(rgb, tone + 10));
      grad.addColorStop(0.85, shade(rgb, tone + 4));
      grad.addColorStop(1, shade(rgb, tone - 24));
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, slatW, S);
      bCtx.fillStyle = '#efefef';
      bCtx.fillRect(x, 0, slatW, S);
    }
  } else if (kind === 'brick') {
    // Authentic Loft Exposed Brick with Mortar!
    ctx.fillStyle = '#cfc9be';
    ctx.fillRect(0, 0, S, S);
    bCtx.fillStyle = '#252525';
    bCtx.fillRect(0, 0, S, S);
    const rows = 12, cols = 4;
    const bh = S / rows, bw = S / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const tone = (rng() - 0.5) * 34;
        ctx.fillStyle = shade(rgb, tone);
        ctx.fillRect(c * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
        bCtx.fillStyle = '#d0d0d0';
        bCtx.fillRect(c * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }
  } else if (kind === 'subway_tile') {
    ctx.fillStyle = '#d4d8dd';
    ctx.fillRect(0, 0, S, S);
    const rows = 10, cols = 4;
    const bh = S / rows, bw = S / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        ctx.fillStyle = shade(rgb, (rng() - 0.5) * 8);
        ctx.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
        bCtx.fillStyle = '#d8d8d8';
        bCtx.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
      }
    }
  } else if (kind === 'wallpaper') {
    // Fluted Vertical Luxury Wallpaper
    for (let x = 0; x < S; x += 8) {
      ctx.fillStyle = shade(rgb, (x % 16 === 0) ? 7 : -7);
      ctx.fillRect(x, 0, 4, S);
      bCtx.fillStyle = (x % 16 === 0) ? '#b0b0b0' : '#656565';
      bCtx.fillRect(x, 0, 4, S);
    }
  } else if (kind === 'carpet' || kind === 'fabric') {
    // Woven Bouclé / Linen / Berber Textile Weave!
    for (let y = 0; y < S; y += 4) {
      for (let x = 0; x < S; x += 4) {
        const d = ((x + y) % 8 === 0 ? 9 : -8) + (rng() - 0.5) * 14;
        ctx.fillStyle = shade(rgb, d);
        ctx.fillRect(x, y, 4, 4);
        const b = Math.round(128 + d * 2.5);
        bCtx.fillStyle = `rgb(${b},${b},${b})`;
        bCtx.fillRect(x, y, 4, 4);
      }
    }
  } else if (kind === 'paint') {
    // Crisp Matte Architectural Painted Drywall — micro eggshell stipple, ZERO muddy blotches!
    for (let i = 0; i < 900; i++) {
      const px = rng() * S, py = rng() * S;
      const d = (rng() - 0.5) * 8;
      ctx.fillStyle = shade(rgb, d);
      ctx.fillRect(px, py, 2, 2);
      const b = Math.round(128 + d * 1.4);
      bCtx.fillStyle = `rgb(${b},${b},${b})`;
      bCtx.fillRect(px, py, 2, 2);
    }
  } else {
    // Toroidally-Tiled Seamless Venetian Limewash Plaster & Architectural Microcement!
    const clouds = kind === 'concrete' ? 75 : 48;
    for (let i = 0; i < clouds; i++) {
      const cx = rng() * S, cy = rng() * S, rad = 45 + rng() * 95;
      const d = (rng() - 0.5) * (kind === 'concrete' ? 22 : 13);
      const alpha = kind === 'concrete' ? 0.14 : 0.085;
      const rVal = Math.max(0, Math.min(255, Math.round(rgb.r + d)));
      const gVal = Math.max(0, Math.min(255, Math.round(rgb.g + d)));
      const bVal = Math.max(0, Math.min(255, Math.round(rgb.b + d)));
      // Wrap across periodic tile boundaries for 100% seamless tiling!
      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          const px = cx + ox, py = cy + oy;
          if (px + rad < 0 || px - rad > S || py + rad < 0 || py - rad > S) continue;
          const g = ctx.createRadialGradient(px, py, 4, px, py, rad);
          g.addColorStop(0, `rgba(${rVal},${gVal},${bVal},${alpha})`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(cDiff);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);

  const pair = { map, bumpMap };
  _texCache.set(key, pair);
  return pair;
}

export function createFloorMaterial(kind, hexColor, roomW_m, roomD_m) {
  const repX = Math.max(1, roomW_m / 1.4);
  const repY = Math.max(1, roomD_m / 1.4);
  const { map, bumpMap } = buildTextureSet(kind, hexColor, repX, repY);
  const roughnessMap = {
    marble: 0.14, tile: 0.22, checker: 0.20, parquet: 0.34, wood: 0.42,
    walnut: 0.32, concrete: 0.48, terracotta: 0.60, slate: 0.55, carpet: 0.94
  };
  const isPolished = kind === 'marble' || kind === 'tile' || kind === 'checker';
  return new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: kind === 'carpet' ? 0.016 : 0.006,
    roughness: roughnessMap[kind] ?? 0.45,
    metalness: kind === 'marble' ? 0.06 : 0.02,
    clearcoat: isPolished ? 0.42 : (kind === 'parquet' || kind === 'walnut' ? 0.14 : 0.0),
    clearcoatRoughness: isPolished ? 0.14 : 0.35
  });
}

export function createWallMaterial(kind, hexColor, lenM, heightM) {
  const repX = Math.max(1, lenM / 1.5);
  const repY = Math.max(1, heightM / 1.5);
  const { map, bumpMap } = buildTextureSet(kind, hexColor, repX, repY);
  const rough = {
    marble_wall: 0.15, subway_tile: 0.18, wood_slats: 0.44,
    wallpaper: 0.66, plaster: 0.72, concrete: 0.78, brick: 0.86, paint: 0.86
  };
  return new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: kind === 'wood_slats' ? 0.036 : kind === 'brick' ? 0.024 : (kind === 'paint' ? 0.002 : 0.007),
    roughness: rough[kind] ?? 0.84,
    metalness: kind === 'marble_wall' ? 0.05 : 0.0,
    clearcoat: (kind === 'marble_wall' || kind === 'subway_tile') ? 0.45 : 0.0,
    clearcoatRoughness: 0.12
  });
}

export function createFabricMaterial(hexColor, repeat = 2) {
  const { map, bumpMap } = buildTextureSet('fabric', hexColor, repeat, repeat);
  return new THREE.MeshPhysicalMaterial({
    map, bumpMap, bumpScale: 0.011, roughness: 0.88, metalness: 0.0,
    sheen: 0.45, sheenRoughness: 0.72, sheenColor: new THREE.Color('#ffffff')
  });
}

const _artCache = new Map();
export function createArtworkTexture(variant = 0, accentHex = '#c98a5b') {
  const key = `${variant}_${accentHex}`;
  if (_artCache.has(key)) return _artCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 384;
  const ctx = cv.getContext('2d');

  // Warm museum rag paper canvas background
  const bg = ctx.createLinearGradient(0, 0, 512, 384);
  bg.addColorStop(0, '#f5f1e8');
  bg.addColorStop(1, '#e6ded0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 384);

  const acc = accentHex || '#c98a5b';
  if (variant % 3 === 0) {
    // Bauhaus Terracotta & Slate Arch + Sun Disc
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.arc(256, 175, 110, Math.PI, 0); ctx.lineTo(366, 330); ctx.lineTo(146, 330); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#263242';
    ctx.beginPath(); ctx.arc(205, 145, 58, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d4af5e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(256, 192, 130, 0.2, Math.PI * 1.45); ctx.stroke();
  } else if (variant % 3 === 1) {
    // Serene Horizon Hills & Golden Light
    ctx.fillStyle = '#d9b589';
    ctx.beginPath(); ctx.arc(340, 110, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#536878';
    ctx.beginPath(); ctx.moveTo(0, 250); ctx.quadraticCurveTo(160, 170, 320, 235); ctx.quadraticCurveTo(420, 270, 512, 220); ctx.lineTo(512, 384); ctx.lineTo(0, 384); ctx.closePath(); ctx.fill();
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.moveTo(0, 310); ctx.quadraticCurveTo(220, 240, 512, 300); ctx.lineTo(512, 384); ctx.lineTo(0, 384); ctx.closePath(); ctx.fill();
  } else {
    // Minimalist Botanical Line Composition
    ctx.strokeStyle = '#2c3639'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(256, 355); ctx.bezierCurveTo(250, 250, 270, 140, 230, 55); ctx.stroke();
    ctx.fillStyle = acc;
    [[235, 140, -0.6], [265, 195, 0.65], [242, 250, -0.55], [268, 105, 0.4]].forEach(([lx, ly, rot]) => {
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(rot);
      ctx.beginPath(); ctx.ellipse(0, 0, 44, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  _artCache.set(key, tex);
  return tex;
}

let _tvTex = null;
export function createOLEDArtTexture() {
  if (_tvTex) return _tvTex;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 288;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 288);
  g.addColorStop(0, '#0f172a');
  g.addColorStop(0.45, '#1e3a5f');
  g.addColorStop(0.75, '#7c3aed');
  g.addColorStop(1, '#f59e0b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 288);
  // Flowing aurora wave highlight
  ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.beginPath(); ctx.moveTo(0, 180); ctx.bezierCurveTo(140, 80, 340, 260, 512, 110); ctx.lineTo(512, 288); ctx.lineTo(0, 288); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.font = '600 18px Inter, sans-serif';
  ctx.fillText('18:45 · GALLERY OLED', 22, 34);
  _tvTex = new THREE.CanvasTexture(cv);
  _tvTex.colorSpace = THREE.SRGBColorSpace;
  return _tvTex;
}

let _aoTex = null;
export function createContactShadowTexture() {
  if (_aoTex) return _aoTex;
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  g.addColorStop(0, 'rgba(12, 14, 18, 0.38)');
  g.addColorStop(0.6, 'rgba(12, 14, 18, 0.16)');
  g.addColorStop(1, 'rgba(12, 14, 18, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _aoTex = new THREE.CanvasTexture(cv);
  return _aoTex;
}

const _customTexCache = new Map();
export function createCustomImageTexture(dataUrl) {
  if (!dataUrl) return null;
  if (_customTexCache.has(dataUrl)) return _customTexCache.get(dataUrl);
  const img = new Image();
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  img.onload = () => { tex.needsUpdate = true; };
  img.src = dataUrl;
  _customTexCache.set(dataUrl, tex);
  return tex;
}

export function createWoodMaterial(hexColor, repeat = 1.5) {
  const { map, bumpMap } = buildTextureSet('wood', hexColor, repeat, repeat);
  return new THREE.MeshStandardMaterial({
    map, bumpMap, bumpScale: 0.005, roughness: 0.42, metalness: 0.04
  });
}

export function createMetalMaterial(hexColor, roughness = 0.26) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hexColor || '#c9a352'),
    roughness,
    metalness: 0.85
  });
}

export function disposeAllCachedTextures() {
  _texCache.forEach(({ map, bumpMap }) => {
    try { map.dispose(); } catch (_) {}
    try { bumpMap.dispose(); } catch (_) {}
  });
  _texCache.clear();
}
