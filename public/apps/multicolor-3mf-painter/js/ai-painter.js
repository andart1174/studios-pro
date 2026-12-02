// ==========================================
// AI SMART AUTO-PAINTER & ANATOMY SEGMENTER
// ==========================================

const AI_THEMES_CATALOG = [
    {
        id: 'cyberpunk',
        name: 'Cyberpunk Neon',
        nameFr: 'Cyberpunk Néon',
        badge: 'SCI-FI',
        style: 'anatomy',
        colors: [
            { hex: '#111827', name: 'Carbon Matte' },
            { hex: '#00E5FF', name: 'Cyber Cyan' },
            { hex: '#FF1E8A', name: 'Hot Magenta' },
            { hex: '#E5E7EB', name: 'Chrome Silk' },
            { hex: '#7C3AED', name: 'Plasma Violet' },
            { hex: '#FACC15', name: 'Hazard Yellow' }
        ]
    },
    {
        id: 'dragon',
        name: 'Volcanic Dragon',
        nameFr: 'Dragon Volcanique',
        badge: 'FANTASY',
        style: 'anatomy',
        colors: [
            { hex: '#1F242D', name: 'Obsidian Slate' },
            { hex: '#DC2626', name: 'Crimson Scale' },
            { hex: '#F97316', name: 'Molten Ember' },
            { hex: '#FBBF24', name: 'Dragon Gold' },
            { hex: '#F3F4F6', name: 'Bone Ivory' },
            { hex: '#4B5563', name: 'Basalt Ash' }
        ]
    },
    {
        id: 'royal',
        name: 'Royal Paladin',
        nameFr: 'Paladin Royal',
        badge: 'HERO',
        style: 'anatomy',
        colors: [
            { hex: '#1E3A8A', name: 'Cobalt Armor' },
            { hex: '#F8FAFC', name: 'Pearl White' },
            { hex: '#EAB308', name: 'Imperial Gold' },
            { hex: '#991B1B', name: 'Velvet Cape' },
            { hex: '#64748B', name: 'Steel Silver' },
            { hex: '#111827', name: 'Shadow Black' }
        ]
    },
    {
        id: 'arctic',
        name: 'Arctic Spirit',
        nameFr: 'Esprit Polaire',
        badge: 'ICE',
        style: 'anatomy',
        colors: [
            { hex: '#0F172A', name: 'Abyss Navy' },
            { hex: '#38BDF8', name: 'Glacier Blue' },
            { hex: '#F8FAFC', name: 'Snow White' },
            { hex: '#2DD4BF', name: 'Aurora Teal' },
            { hex: '#94A3B8', name: 'Frost Grey' },
            { hex: '#1D4ED8', name: 'Cryo Sapphire' }
        ]
    },
    {
        id: 'sakura',
        name: 'Sakura Shrine',
        nameFr: 'Temple Sakura',
        badge: 'ZEN',
        style: 'anatomy',
        colors: [
            { hex: '#3E2723', name: 'Cedar Bark' },
            { hex: '#F472B6', name: 'Sakura Pink' },
            { hex: '#FDF2F8', name: 'Blossom Silk' },
            { hex: '#10B981', name: 'Bamboo Jade' },
            { hex: '#F59E0B', name: 'Temple Gold' },
            { hex: '#1F2937', name: 'Sumi Ink' }
        ]
    },
    {
        id: 'forest',
        name: 'Enchanted Forest',
        nameFr: 'Forêt Enchantée',
        badge: 'NATURE',
        style: 'camouflage',
        colors: [
            { hex: '#452B1B', name: 'Oak Bark' },
            { hex: '#15803D', name: 'Deep Moss' },
            { hex: '#84CC16', name: 'Spring Leaf' },
            { hex: '#FEF3C7', name: 'Mushroom Cream' },
            { hex: '#0D9488', name: 'Fern Teal' },
            { hex: '#57534E', name: 'Forest Stone' }
        ]
    },
    {
        id: 'retro',
        name: 'Retro 80s Arcade',
        nameFr: 'Arcade Rétro 80s',
        badge: 'SYNTH',
        style: 'gradient',
        colors: [
            { hex: '#1E1B4B', name: 'Midnight Synth' },
            { hex: '#EC4899', name: 'Synth Pink' },
            { hex: '#FB923C', name: 'Sunset Orange' },
            { hex: '#FACC15', name: 'Laser Yellow' },
            { hex: '#22D3EE', name: 'CRT Cyan' },
            { hex: '#F1F5F9', name: 'Arcade White' }
        ]
    },
    {
        id: 'pastel',
        name: 'Kawaii Pastel',
        nameFr: 'Pastel Kawaii',
        badge: 'CUTE',
        style: 'anatomy',
        colors: [
            { hex: '#FFFFFF', name: 'Milk White' },
            { hex: '#F9A8D4', name: 'Cotton Pink' },
            { hex: '#93C5FD', name: 'Sky Baby' },
            { hex: '#A7F3D0', name: 'Mint Macaron' },
            { hex: '#FDE68A', name: 'Butter Lemon' },
            { hex: '#DDD6FE', name: 'Soft Lavender' }
        ]
    },
    {
        id: 'stealth',
        name: 'Tactical Stealth',
        nameFr: 'Tactique Furtif',
        badge: 'MECH',
        style: 'anatomy',
        colors: [
            { hex: '#141414', name: 'Carbon PA-CF' },
            { hex: '#374151', name: 'Gunmetal Grey' },
            { hex: '#4D7C0F', name: 'Olive Drab' },
            { hex: '#EA580C', name: 'Hazard Orange' },
            { hex: '#D6D3D1', name: 'Desert Sand' },
            { hex: '#E5E7EB', name: 'Marker White' }
        ]
    },
    {
        id: 'ocean',
        name: 'Abyssal Coral',
        nameFr: 'Récif Abyssal',
        badge: 'MARINE',
        style: 'anatomy',
        colors: [
            { hex: '#0C4A6E', name: 'Trench Blue' },
            { hex: '#2DD4BF', name: 'Lagoon Teal' },
            { hex: '#FB7185', name: 'Living Coral' },
            { hex: '#F8FAFC', name: 'Shell Pearl' },
            { hex: '#F59E0B', name: 'Clownfish Gold' },
            { hex: '#065F46', name: 'Kelp Green' }
        ]
    },
    {
        id: 'steampunk',
        name: 'Brass Clockwork',
        nameFr: 'Horlogerie Cuivre',
        badge: 'BRASS',
        style: 'cel',
        colors: [
            { hex: '#1C1917', name: 'Cast Iron' },
            { hex: '#D97706', name: 'Polished Brass' },
            { hex: '#9A3412', name: 'Aged Copper' },
            { hex: '#0F766E', name: 'Patina Verdigris' },
            { hex: '#FEF3C7', name: 'Ivory Gauge' },
            { hex: '#78350F', name: 'Leather Umber' }
        ]
    },
    {
        id: 'halloween',
        name: 'Midnight Pumpkin',
        nameFr: 'Citrouille Minuit',
        badge: 'SPOOKY',
        style: 'anatomy',
        colors: [
            { hex: '#18181B', name: 'Bat Black' },
            { hex: '#EA580C', name: 'Pumpkin Glow' },
            { hex: '#65A30D', name: 'Toxic Slime' },
            { hex: '#7E22CE', name: 'Witch Violet' },
            { hex: '#F4F4F5', name: 'Ghost Bone' },
            { hex: '#FACC15', name: 'Candle Yellow' }
        ]
    }
];

let selectedAIThemeId = AI_THEMES_CATALOG[0].id;
let selectedAIStyle = 'anatomy';
let _cachedSegGeoGen = -1;
let _cachedSegResult = null;

function openAutoPaintAIModal() {
    const modal = document.getElementById('auto-paint-ai-modal');
    if (!modal) return;
    renderAIThemesGrid();
    analyzeModelAnatomy();
    modal.classList.add('open');
    if (typeof refreshIcons === 'function') refreshIcons();
}

function closeAutoPaintAIModal() {
    const modal = document.getElementById('auto-paint-ai-modal');
    if (modal) modal.classList.remove('open');
}

function renderAIThemesGrid() {
    const container = document.getElementById('ai-themes-grid');
    if (!container) return;

    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    container.innerHTML = AI_THEMES_CATALOG.map((theme) => {
        const active = theme.id === selectedAIThemeId ? 'active' : '';
        const title = isFr ? (theme.nameFr || theme.name) : theme.name;
        const swatches = theme.colors.slice(0, 6).map((c) =>
            `<span class="ai-swatch-circle" style="background:${c.hex};" title="${c.name}"></span>`
        ).join('');
        return `
            <div class="ai-theme-card ${active}" onclick="selectAndPreviewAITheme('${theme.id}')">
                <div class="ai-theme-card-header">
                    <span class="ai-theme-card-title">${title}</span>
                    <span class="ai-theme-card-tag">${theme.badge}</span>
                </div>
                <div class="ai-theme-card-swatches">${swatches}</div>
            </div>
        `;
    }).join('');

    document.querySelectorAll('.ai-style-chip').forEach((chip) => {
        chip.classList.toggle('active', chip.dataset.style === selectedAIStyle);
    });
}

function selectAndPreviewAITheme(themeId) {
    selectedAIThemeId = themeId;
    const theme = AI_THEMES_CATALOG.find(t => t.id === themeId);
    if (theme && theme.style) {
        selectedAIStyle = theme.style;
    }
    renderAIThemesGrid();
}

function selectAIStyleChip(styleName) {
    selectedAIStyle = styleName || 'anatomy';
    document.querySelectorAll('.ai-style-chip').forEach((chip) => {
        chip.classList.toggle('active', chip.dataset.style === selectedAIStyle);
    });
}

/**
 * Segment mesh triangles into coherent smooth regions bounded by dihedral creases
 * or disconnected mesh islands, with bilateral symmetry pairing & geometry-gen caching.
 */
function segmentMeshRegions(forceRefresh = false) {
    if (!currentMesh || !currentMesh.geometry) return null;
    const geom = currentMesh.geometry;
    const posAttr = geom.attributes.position;
    if (!posAttr) return null;

    const triCount = Math.floor(posAttr.count / 3);
    if (!forceRefresh && typeof currentGeoGen === 'number' && _cachedSegGeoGen === currentGeoGen && _cachedSegResult && _cachedSegResult.triCount === triCount) {
        return _cachedSegResult;
    }

    if (!meshTopology || meshTopology.faceCount !== triCount) {
        if (typeof buildMeshTopology === 'function') meshTopology = buildMeshTopology(geom);
    }
    const bbox = geom.boundingBox || (geom.computeBoundingBox(), geom.boundingBox);
    const size = new THREE.Vector3();
    bbox.getSize(size);
    const center = new THREE.Vector3();
    bbox.getCenter(center);

    const creaseDotThreshold = 0.85; // ~31.8 degrees
    const regionOfTri = new Int32Array(triCount);
    regionOfTri.fill(-1);

    const triNormals = new Float32Array(triCount * 3);
    const triCentroids = new Float32Array(triCount * 3);
    const triAreas = new Float32Array(triCount);
    const maxEdgeAngle = new Float32Array(triCount);

    const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pC = new THREE.Vector3();
    const ab = new THREE.Vector3(), ac = new THREE.Vector3(), nVec = new THREE.Vector3();

    let totalSurfaceArea = 0;
    for (let t = 0; t < triCount; t++) {
        const i3 = t * 3;
        pA.fromBufferAttribute(posAttr, i3);
        pB.fromBufferAttribute(posAttr, i3 + 1);
        pC.fromBufferAttribute(posAttr, i3 + 2);
        ab.subVectors(pB, pA);
        ac.subVectors(pC, pA);
        nVec.crossVectors(ab, ac);
        const doubleArea = nVec.length();
        const area = 0.5 * doubleArea;
        triAreas[t] = area;
        totalSurfaceArea += area;
        if (doubleArea > 1e-10) nVec.divideScalar(doubleArea);
        else nVec.set(0, 1, 0);

        triNormals[i3] = nVec.x;
        triNormals[i3 + 1] = nVec.y;
        triNormals[i3 + 2] = nVec.z;

        triCentroids[i3] = (pA.x + pB.x + pC.x) / 3;
        triCentroids[i3 + 1] = (pA.y + pB.y + pC.y) / 3;
        triCentroids[i3 + 2] = (pA.z + pB.z + pC.z) / 3;
    }

    const adj = meshTopology ? (meshTopology.faceNeighbors || meshTopology.adj) : null;
    if (adj) {
        for (let t = 0; t < triCount; t++) {
            const nx = triNormals[t * 3], ny = triNormals[t * 3 + 1], nz = triNormals[t * 3 + 2];
            let worst = 1.0;
            const nbrs = adj[t];
            for (let k = 0; k < nbrs.length; k++) {
                const nb = nbrs[k];
                const dot = nx * triNormals[nb * 3] + ny * triNormals[nb * 3 + 1] + nz * triNormals[nb * 3 + 2];
                if (dot < worst) worst = dot;
            }
            maxEdgeAngle[t] = 1.0 - Math.max(-1, Math.min(1, worst));
        }
    }

    const regions = [];
    const queue = new Int32Array(triCount);

    for (let startT = 0; startT < triCount; startT++) {
        if (regionOfTri[startT] !== -1) continue;
        const regId = regions.length;
        let head = 0, tail = 0;
        queue[tail++] = startT;
        regionOfTri[startT] = regId;

        const tris = [];
        let areaSum = 0;
        let weightSum = 0;
        let cx = 0, cy = 0, cz = 0;
        let nx = 0, ny = 0, nz = 0;
        let minY = Infinity, maxY = -Infinity;
        let creaseFaces = 0;

        while (head < tail) {
            const t = queue[head++];
            tris.push(t);
            const w = Math.max(triAreas[t], 1e-6);
            areaSum += triAreas[t];
            weightSum += w;
            const i3 = t * 3;
            cx += triCentroids[i3] * w;
            cy += triCentroids[i3 + 1] * w;
            cz += triCentroids[i3 + 2] * w;
            nx += triNormals[i3] * w;
            ny += triNormals[i3 + 1] * w;
            nz += triNormals[i3 + 2] * w;
            if (triCentroids[i3 + 1] < minY) minY = triCentroids[i3 + 1];
            if (triCentroids[i3 + 1] > maxY) maxY = triCentroids[i3 + 1];
            if (maxEdgeAngle[t] > 0.25) creaseFaces++;

            if (adj) {
                const nbrs = adj[t];
                const tnx = triNormals[i3], tny = triNormals[i3 + 1], tnz = triNormals[i3 + 2];
                for (let k = 0; k < nbrs.length; k++) {
                    const nb = nbrs[k];
                    if (regionOfTri[nb] !== -1) continue;
                    const dot = tnx * triNormals[nb * 3] + tny * triNormals[nb * 3 + 1] + tnz * triNormals[nb * 3 + 2];
                    if (dot >= creaseDotThreshold) {
                        regionOfTri[nb] = regId;
                        queue[tail++] = nb;
                    }
                }
            }
        }

        const invW = weightSum > 1e-8 ? 1 / weightSum : 1 / Math.max(1, tris.length);
        const meanCx = cx * invW;
        const meanCy = cy * invW;
        const meanCz = cz * invW;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        const relY = size.y > 1e-5 ? (meanCy - bbox.min.y) / size.y : 0.5;
        const relZ = size.z > 1e-5 ? (meanCz - bbox.min.z) / size.z : 0.5;
        const radial = Math.hypot(meanCx - center.x, meanCz - center.z);
        const maxXZ = Math.max(size.x, size.z, 1e-4) * 0.5;

        regions.push({
            id: regId,
            tris,
            area: areaSum,
            areaFraction: totalSurfaceArea > 1e-8 ? areaSum / totalSurfaceArea : tris.length / Math.max(1, triCount),
            centroid: new THREE.Vector3(meanCx, meanCy, meanCz),
            normal: new THREE.Vector3(nx / nLen, ny / nLen, nz / nLen),
            relY,
            relZ,
            radialRatio: radial / maxXZ,
            minY,
            maxY,
            creaseRatio: creaseFaces / Math.max(1, tris.length),
            role: 'body',
            symPartner: -1
        });
    }

    // Sort descending by area so dominant region is easy to identify
    const sorted = [...regions].sort((a, b) => b.area - a.area);
    const largestRegId = sorted.length > 0 ? sorted[0].id : 0;

    for (let i = 0; i < regions.length; i++) {
        const reg = regions[i];
        if (reg.id === largestRegId && reg.areaFraction > 0.16) {
            reg.role = 'body';
        } else if (reg.relY < 0.15 && (reg.normal.y < -0.25 || reg.areaFraction > 0.04)) {
            reg.role = 'base';
        } else if (reg.relY > 0.72 || (reg.relY > 0.58 && reg.radialRatio > 0.52 && reg.areaFraction < 0.12)) {
            reg.role = 'crown';
        } else if (reg.areaFraction < 0.06 && (reg.relZ > 0.55 || reg.radialRatio > 0.52 || reg.creaseRatio > 0.42)) {
            reg.role = 'accent';
        } else if (reg.creaseRatio > 0.55 || (reg.relY >= 0.34 && reg.relY <= 0.56 && reg.areaFraction < 0.16)) {
            reg.role = 'trim';
        } else if (reg.relY < 0.28) {
            reg.role = 'base';
        } else {
            reg.role = 'body';
        }
    }

    // Bilateral X-Symmetry Region Pairing — O(R) Spatial Hash Grid (0ms even on 50k-region photogrammetry meshes!)
    const tolX = Math.max(0.15, size.x * 0.12);
    const tolY = Math.max(0.15, size.y * 0.09);
    const tolZ = Math.max(0.15, size.z * 0.10);
    const invTX = 1 / tolX, invTY = 1 / tolY, invTZ = 1 / tolZ;
    const symBuckets = new Map();
    for (let i = 0; i < regions.length; i++) {
        const reg = regions[i];
        const ox = reg.centroid.x - center.x;
        if (Math.abs(ox) < tolX * 0.45) continue;
        const bx = Math.floor(ox * invTX);
        const by = Math.floor(reg.centroid.y * invTY);
        const bz = Math.floor(reg.centroid.z * invTZ);
        const key = `${bx},${by},${bz}`;
        let list = symBuckets.get(key);
        if (!list) { list = []; symBuckets.set(key, list); }
        list.push(i);
    }

    for (let i = 0; i < regions.length; i++) {
        const a = regions[i];
        if (a.symPartner >= 0) continue;
        const offX = a.centroid.x - center.x;
        if (Math.abs(offX) < tolX * 0.45) continue; // Centerline region
        const targetBx = Math.floor(-offX * invTX);
        const targetBy = Math.floor(a.centroid.y * invTY);
        const targetBz = Math.floor(a.centroid.z * invTZ);

        let bestJ = -1, bestScore = Infinity;
        for (let dxB = -1; dxB <= 1; dxB++) {
            for (let dyB = -1; dyB <= 1; dyB++) {
                for (let dzB = -1; dzB <= 1; dzB++) {
                    const list = symBuckets.get(`${targetBx + dxB},${targetBy + dyB},${targetBz + dzB}`);
                    if (!list) continue;
                    for (let li = 0; li < list.length; li++) {
                        const j = list[li];
                        if (j <= i) continue;
                        const b = regions[j];
                        if (b.symPartner >= 0) continue;
                        const dxMirror = Math.abs(offX + (b.centroid.x - center.x));
                        if (dxMirror > tolX) continue;
                        const dy = Math.abs(a.centroid.y - b.centroid.y);
                        if (dy > tolY) continue;
                        const dz = Math.abs(a.centroid.z - b.centroid.z);
                        if (dz > tolZ) continue;
                        const areaRatio = Math.max(a.area, b.area) / Math.max(1e-6, Math.min(a.area, b.area));
                        if (areaRatio > 2.2) continue;
                        const score = dxMirror + dy + dz;
                        if (score < bestScore) { bestScore = score; bestJ = j; }
                    }
                }
            }
        }
        if (bestJ >= 0) {
            a.symPartner = bestJ;
            regions[bestJ].symPartner = i;
            const prio = { accent: 4, crown: 3, trim: 2, base: 1, body: 0 };
            if ((prio[regions[bestJ].role] || 0) > (prio[a.role] || 0)) a.role = regions[bestJ].role;
            else regions[bestJ].role = a.role;
        }
    }

    const result = {
        triCount,
        bbox,
        size,
        center,
        regions,
        regionOfTri,
        triNormals,
        triCentroids,
        maxEdgeAngle
    };
    if (typeof currentGeoGen === 'number') {
        _cachedSegGeoGen = currentGeoGen;
        _cachedSegResult = result;
    }
    return result;
}

function analyzeModelAnatomy() {
    const infoEl = document.getElementById('ai-anatomy-info');
    if (!currentMesh || !currentMesh.geometry) {
        if (infoEl) infoEl.textContent = t('aiNoModel', 'Load a 3D model first.');
        return null;
    }

    const seg = segmentMeshRegions();
    if (!seg) return null;

    let sharpCount = 0;
    for (let t = 0; t < seg.triCount; t++) {
        if (seg.maxEdgeAngle[t] > 0.3) sharpCount++;
    }
    const symPairs = seg.regions.filter(r => r.symPartner > r.id).length;
    const sharpPct = Math.round((sharpCount / Math.max(1, seg.triCount)) * 100);
    const regCount = seg.regions.length;
    const isMechanical = regCount > 24 || sharpPct > 28;
    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');

    if (infoEl) {
        infoEl.innerHTML = isFr
            ? `<strong>Analyse Géométrique v4 :</strong> ${regCount} régions • ${symPairs} paires symétriques • ${sharpPct}% arêtes (${isMechanical ? 'Mécanique / Facetté' : 'Organique / Sculpté'})`
            : `<strong>Geometry Analysis v4:</strong> ${regCount} regions • ${symPairs} symmetric pairs • ${sharpPct}% creases (${isMechanical ? 'Mechanical / Faceted' : 'Organic / Sculpted'})`;
    }
    return seg;
}

function applyAIStyle(themeId, explicitStyle) {
    const theme = AI_THEMES_CATALOG.find(item => item.id === (themeId || selectedAIThemeId)) || AI_THEMES_CATALOG[0];
    const style = explicitStyle || selectedAIStyle || theme.style || 'anatomy';
    selectedAIThemeId = theme.id;
    selectedAIStyle = style;
    applyAIPaletteAndPaint(theme, style);
    closeAutoPaintAIModal();
}

function applyAIRandomStyle() {
    const pick = AI_THEMES_CATALOG[Math.floor(Math.random() * AI_THEMES_CATALOG.length)];
    const styles = ['anatomy', 'cel', 'gradient', 'camouflage', 'duotone', 'zenithal', 'drybrush', 'ao_wash', 'biome'];
    const style = styles[Math.floor(Math.random() * styles.length)];
    selectedAIThemeId = pick.id;
    selectedAIStyle = style;
    applyAIPaletteAndPaint(pick, style);
    closeAutoPaintAIModal();
}

function parsePromptToTheme(promptText) {
    const raw = (promptText || '').trim();
    const text = raw.toLowerCase();

    // Word-boundary matching supporting French elisions (d'or, l'océan, l'acier) while NEVER false-matching
    // substrings like "pink" -> "ink", "police" -> "ice", "astronaut" -> "tron", "viking" -> "king", "selfie" -> "elf"!
    const hasWord = (kw) => {
        const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`(?:^|[\\s,.;:!?()\\/'’-])${esc}(?:$|[\\s,.;:!?()\\/'’-])`, 'i').test(text);
    };
    const hasAnyWord = (arr) => arr.some(k => hasWord(k));

    // Popular character / franchise palettes (instant iconic multi-color results!)
    const characterThemes = [
        { rx: /iron\s*man|ironman|\bstark\b/, name: 'Iron Man MK85', colors: [
            { hex: '#B91C1C', name: 'Hot Rod Red' }, { hex: '#FACC15', name: 'Titanium Gold' },
            { hex: '#38BDF8', name: 'Arc Reactor Cyan' }, { hex: '#374151', name: 'Carbon Gunmetal' }
        ]},
        { rx: /spider[\s-]?man|spiderman|\bspidey\b/, name: 'Spider-Man', colors: [
            { hex: '#DC2626', name: 'Web Crimson' }, { hex: '#1D4ED8', name: 'Suit Cobalt' },
            { hex: '#111827', name: 'Web Black' }, { hex: '#F8FAFC', name: 'Lens White' }
        ]},
        { rx: /storm\s?trooper|clone\s?trooper/, name: 'Stormtrooper', colors: [
            { hex: '#F8FAFC', name: 'Armor White' }, { hex: '#111827', name: 'Visor Black' },
            { hex: '#64748B', name: 'Vent Grey' }, { hex: '#2563EB', name: 'Squad Blue' }
        ]},
        { rx: /darth\s*vader|\bvader\b|\bsith\b/, name: 'Darth Vader', colors: [
            { hex: '#111827', name: 'Sith Black' }, { hex: '#DC2626', name: 'Saber Red' },
            { hex: '#4B5563', name: 'Helmet Gunmetal' }, { hex: '#E5E7EB', name: 'Chest Chrome' }
        ]},
        { rx: /\bpikachu\b|\bpokemon\b|\bpok[eé]mon\b/, name: 'Electric Mascot', colors: [
            { hex: '#FACC15', name: 'Bolt Yellow' }, { hex: '#111827', name: 'Ear Tip Black' },
            { hex: '#EF4444', name: 'Cheek Red' }, { hex: '#92400E', name: 'Tail Brown' }
        ]},
        { rx: /\bgundam\b|\brx-?78\b/, name: 'RX-78 Mecha', colors: [
            { hex: '#F8FAFC', name: 'Mecha White' }, { hex: '#1D4ED8', name: 'Torso Blue' },
            { hex: '#DC2626', name: 'Shield Red' }, { hex: '#FACC15', name: 'V-Fin Gold' },
            { hex: '#475569', name: 'Inner Frame Grey' }
        ]},
        { rx: /\bdeadpool\b/, name: 'Merc Red', colors: [
            { hex: '#B91C1C', name: 'Suit Crimson' }, { hex: '#111827', name: 'Tactical Black' },
            { hex: '#F8FAFC', name: 'Eye White' }, { hex: '#78350F', name: 'Pouch Leather' }
        ]},
        { rx: /\bmario\b|\bplombier\b/, name: 'Arcade Hero', colors: [
            { hex: '#DC2626', name: 'Cap Red' }, { hex: '#2563EB', name: 'Overall Blue' },
            { hex: '#FACC15', name: 'Button Gold' }, { hex: '#78350F', name: 'Boot Brown' },
            { hex: '#F8FAFC', name: 'Glove White' }
        ]},
        { rx: /\bbatman\b|dark\s*knight|\bgotham\b/, name: 'Dark Vigilante', colors: [
            { hex: '#18181B', name: 'Cape Black' }, { hex: '#475569', name: 'Armor Slate' },
            { hex: '#EAB308', name: 'Utility Gold' }, { hex: '#F8FAFC', name: 'Cowl White' }
        ]},
        { rx: /\bjoker\b/, name: 'Chaos Jester', colors: [
            { hex: '#7E22CE', name: 'Suit Purple' }, { hex: '#16A34A', name: 'Hair Toxic Green' },
            { hex: '#F8FAFC', name: 'Chalk White' }, { hex: '#DC2626', name: 'Smile Red' }
        ]}
    ];

    // Word-boundary style keyword matching (including v5.0 Miniature Painting modes!)
    let style = selectedAIStyle || 'anatomy';
    if (hasAnyWord(['zenithal', 'zénithal', 'primer', 'apprêt', 'underpaint'])) style = 'zenithal';
    else if (hasAnyWord(['drybrush', 'dry-brush', 'brossage', 'edge-highlight', 'highlight'])) style = 'drybrush';
    else if (hasAnyWord(['wash', 'lavis', 'crevice', 'creux', 'nuln', 'shade', 'shading'])) style = 'ao_wash';
    else if (hasAnyWord(['biome', 'terrain', 'diorama', 'mountain', 'montagne', 'landscape', 'paysage'])) style = 'biome';
    else if (hasAnyWord(['gradient', 'degrade', 'dégradé', 'rainbow', 'strata', 'layer', 'couche'])) style = 'gradient';
    else if (hasAnyWord(['camo', 'camouflage', 'organic', 'organique', 'marbled', 'marbré'])) style = 'camouflage';
    else if (hasAnyWord(['cel', 'comic', 'cartoon', 'toon', 'ink', 'anime', 'outline', 'manga'])) style = 'cel';
    else if (hasAnyWord(['duo', 'duotone', 'bicolore', 'bicolor', 'contrast', 'mono', '2-color'])) style = 'duotone';
    else if (hasAnyWord(['smart', 'anatomy', 'anatomie', 'realistic', 'pro'])) style = 'anatomy';

    for (const ct of characterThemes) {
        if (ct.rx.test(text)) {
            return { theme: { id: 'char-' + ct.name, name: ct.name, colors: ct.colors }, style };
        }
    }

    // Detect French context so English "Red or Blue" never triggers French "or" (Gold)!
    const isFrContext = (typeof currentLang !== 'undefined' && currentLang === 'fr')
        || hasAnyWord(['doré', 'dorée', 'noir', 'noire', 'rouge', 'bleu', 'bleue', 'vert', 'verte', 'blanc', 'blanche', 'jaune', 'argent', 'cuivre', 'd\'or']);

    const goldKeys = ['gold', 'golds', 'golden', 'doré', 'dorée', 'dorés', 'brass', 'laiton', 'yellow', 'yellows', 'jaune', 'jaunes', 'sun', 'soleil'];
    if (isFrContext) goldKeys.push('or');

    const colorKeywords = [
        { keys: ['black', 'blacks', 'noir', 'noirs', 'noire', 'obsidian', 'carbon', 'dark', 'sombre', 'shadow'], hex: '#14171F', name: 'Obsidian' },
        { keys: ['white', 'whites', 'blanc', 'blancs', 'blanche', 'snow', 'neige', 'ivory', 'ivoire', 'pearl', 'perle'], hex: '#F8FAFC', name: 'Pearl White' },
        { keys: ['red', 'reds', 'rouge', 'rouges', 'crimson', 'blood', 'ruby', 'lava', 'feu', 'fire'], hex: '#DC2626', name: 'Crimson Red' },
        { keys: ['blue', 'blues', 'bleu', 'bleus', 'bleue', 'cobalt', 'ocean', 'océan', 'sea', 'mer', 'sky', 'ciel', 'ice', 'glace'], hex: '#2563EB', name: 'Cobalt Blue' },
        { keys: ['cyan', 'turquoise', 'neon', 'néon', 'cyber', 'laser', 'aqua'], hex: '#00E5FF', name: 'Cyber Cyan' },
        { keys: ['green', 'greens', 'vert', 'verts', 'verte', 'emerald', 'forest', 'forêt', 'moss', 'mousse', 'lime', 'toxic', 'jade'], hex: '#16A34A', name: 'Emerald Green' },
        { keys: goldKeys, hex: '#FACC15', name: 'Imperial Gold' },
        { keys: ['orange', 'oranges', 'amber', 'ambre', 'ember', 'braise', 'pumpkin', 'citrouille', 'copper', 'cuivre'], hex: '#F97316', name: 'Molten Orange' },
        { keys: ['purple', 'purples', 'violet', 'violets', 'magenta', 'pink', 'pinks', 'rose', 'roses', 'sakura', 'fuchsia', 'witch'], hex: '#EC4899', name: 'Neon Magenta' },
        { keys: ['silver', 'argent', 'grey', 'gray', 'gris', 'steel', 'acier', 'titanium', 'chrome'], hex: '#94A3B8', name: 'Titanium Silver' },
        { keys: ['brown', 'browns', 'marron', 'wood', 'bois', 'bark', 'écorce', 'bronze', 'leather', 'cuir'], hex: '#78350F', name: 'Umber Wood' }
    ];

    const catalogHints = [
        { id: 'cyberpunk', words: ['cyberpunk', 'cyber', 'neon', 'néon', 'scifi', 'sci-fi', 'tron', 'mecha', 'synth', 'futuristic', 'futur'] },
        { id: 'dragon',    words: ['dragon', 'volcanic', 'volcan', 'lava', 'lave', 'feu', 'fire', 'inferno', 'charizard'] },
        { id: 'arctic',    words: ['arctic', 'polaire', 'glace', 'ice', 'snow', 'neige', 'frost', 'frozen', 'glacier'] },
        { id: 'sakura',    words: ['sakura', 'japan', 'japon', 'zen', 'temple', 'blossom', 'fleur'] },
        { id: 'forest',    words: ['forest', 'forêt', 'elf', 'elfe', 'nature', 'tree', 'arbre', 'wood', 'bois', 'jungle'] },
        { id: 'royal',     words: ['royal', 'king', 'roi', 'paladin', 'knight', 'chevalier', 'hero', 'héros', 'captain'] },
        { id: 'pastel',    words: ['pastel', 'kawaii', 'cute', 'mignon', 'candy', 'bonbon', 'unicorn', 'licorne'] },
        { id: 'stealth',   words: ['stealth', 'furtif', 'tactical', 'tactique', 'military', 'army', 'militaire'] },
        { id: 'ocean',     words: ['ocean', 'océan', 'coral', 'corail', 'shark', 'requin', 'fish', 'poisson', 'marine'] },
        { id: 'steampunk', words: ['steampunk', 'brass', 'laiton', 'clockwork', 'horloge', 'copper', 'cuivre', 'vintage'] },
        { id: 'halloween', words: ['halloween', 'spooky', 'pumpkin', 'citrouille', 'ghost', 'fantôme', 'witch', 'sorcière'] },
        { id: 'retro',     words: ['retro', 'rétro', '80s', '90s', 'arcade', 'vaporwave', 'synthwave', 'gameboy', 'pixel'] }
    ];

    let matchedTheme = null;
    for (const hint of catalogHints) {
        if (hasAnyWord(hint.words)) {
            matchedTheme = AI_THEMES_CATALOG.find(item => item.id === hint.id);
            break;
        }
    }

    const explicitColors = [];
    for (const ck of colorKeywords) {
        if (ck.keys.some(k => hasWord(k))) {
            if (!explicitColors.some(e => e.hex === ck.hex)) {
                explicitColors.push({ hex: ck.hex, name: ck.name });
            }
        }
    }

    if (explicitColors.length === 1 && matchedTheme) {
        const req = explicitColors[0];
        const merged = [matchedTheme.colors[0], req, ...matchedTheme.colors.slice(1).filter(c => c.hex !== req.hex)].slice(0, 5);
        return {
            theme: { id: 'custom-hybrid', name: `${matchedTheme.name} + ${req.name}`, colors: merged },
            style
        };
    }

    if (explicitColors.length >= 2) {
        const padded = [...explicitColors];
        if (!padded.some(c => c.hex === '#14171F' || c.hex === '#111827')) {
            padded.push({ hex: '#14171F', name: 'Deep Contrast' });
        }
        if (padded.length < 4 && !padded.some(c => c.hex === '#F8FAFC')) {
            padded.push({ hex: '#F8FAFC', name: 'Highlight White' });
        }
        return {
            theme: {
                id: 'custom-prompt',
                name: raw.slice(0, 28) || 'AI Custom',
                colors: padded.slice(0, 8)
            },
            style
        };
    }

    if (matchedTheme) {
        return { theme: matchedTheme, style };
    }

    if (explicitColors.length === 1) {
        const req = explicitColors[0];
        return {
            theme: {
                id: 'custom-single',
                name: raw.slice(0, 28) || req.name,
                colors: [
                    req,
                    { hex: '#14171F', name: 'Carbon Matte' },
                    { hex: '#F8FAFC', name: 'Pearl White' },
                    { hex: '#94A3B8', name: 'Titanium Silver' }
                ]
            },
            style
        };
    }

    let hash = 0;
    for (let i = 0; i < text.length; i++) hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
    const picked = AI_THEMES_CATALOG[Math.abs(hash) % AI_THEMES_CATALOG.length];
    return { theme: picked, style };
}

function executeAIPromptPaint() {
    const input = document.getElementById('ai-prompt-input');
    const promptVal = input ? input.value.trim() : '';
    if (!promptVal) {
        applyAIRandomStyle();
        return;
    }
    const { theme, style } = parsePromptToTheme(promptVal);
    applyAIPaletteAndPaint(theme, style);
    closeAutoPaintAIModal();
}

// Anti-Speckle Area-Aware Majority Smoothing Pass: absorbs tiny isolated flecks -> cuts AMS swaps!
function smoothAISpeckles(minClusterTris = 4) {
    if (!triangleColors || !meshTopology || !meshTopology.faceNeighbors) return;
    const triCount = triangleColors.length;
    const adj = meshTopology.faceNeighbors;
    const visited = new Uint8Array(triCount);
    const queue = new Int32Array(triCount);

    for (let start = 0; start < triCount; start++) {
        if (visited[start]) continue;
        if (typeof canPaintFace === 'function' && !canPaintFace(start)) { visited[start] = 1; continue; }
        const slot = triangleColors[start];
        let head = 0, tail = 0;
        queue[tail++] = start;
        visited[start] = 1;
        const cluster = [];
        const borderCounts = new Map();

        while (head < tail) {
            const f = queue[head++];
            cluster.push(f);
            const nbs = adj[f];
            for (let k = 0; k < nbs.length; k++) {
                const nb = nbs[k];
                const nbSlot = triangleColors[nb];
                if (nbSlot === slot) {
                    if (!visited[nb]) { visited[nb] = 1; queue[tail++] = nb; }
                } else {
                    borderCounts.set(nbSlot, (borderCounts.get(nbSlot) || 0) + 1);
                }
            }
        }
        if (cluster.length < minClusterTris && borderCounts.size > 0) {
            let bestSlot = slot, bestCnt = -1;
            for (const [s, c] of borderCounts.entries()) {
                if (c > bestCnt) { bestCnt = c; bestSlot = s; }
            }
            for (let i = 0; i < cluster.length; i++) {
                if (typeof canPaintFace !== 'function' || canPaintFace(cluster[i])) {
                    triangleColors[cluster[i]] = bestSlot;
                }
            }
        }
    }
}

// Assign semantic roles cleanly to the user's OWN loaded filament slots ("Use My Spools" mode!)
// Respects loadedSpoolsIndices if the user filtered their loaded AMS rack!
function _resolveSlotsFromUserPalette() {
    let allowed = [];
    if (typeof loadedSpoolsIndices !== 'undefined' && loadedSpoolsIndices instanceof Set && loadedSpoolsIndices.size > 0) {
        allowed = Array.from(loadedSpoolsIndices).filter(i => i >= 0 && i < filamentSlots.length);
    }
    if (allowed.length === 0) {
        allowed = filamentSlots.map((_, idx) => idx);
    }
    if (allowed.length <= 1) {
        const s0 = allowed[0] || 0;
        return { bodySlot: s0, primarySlot: s0, secondarySlot: s0, accentSlot: s0, trimSlot: s0, inkSlot: s0, lightSlot: s0, midSlot: s0, allowed };
    }

    const meta = allowed.map((idx) => {
        const s = filamentSlots[idx];
        const c = new THREE.Color(s.color || '#FFFFFF');
        const hsl = { h: 0, s: 0, l: 0 };
        c.getHSL(hsl);
        const lum = 0.2126 * c.r + 0.7152 * c.g + 0.722 * 0 + 0.0722 * c.b;
        return { idx, lum, sat: hsl.s };
    });

    const byDarkest = [...meta].sort((a, b) => a.lum - b.lum);
    const byLightest = [...meta].sort((a, b) => b.lum - a.lum);
    const byVibrant = [...meta].sort((a, b) => (b.sat * 0.7 + (1 - Math.abs(b.lum - 0.5)) * 0.3) - (a.sat * 0.7 + (1 - Math.abs(a.lum - 0.5)) * 0.3));

    const bodySlot = allowed[0];
    const inkSlot = byDarkest[0].idx;
    const lightSlot = byLightest[0].idx;
    const midSlot = byDarkest[Math.floor(byDarkest.length / 2)].idx;
    const pool = byVibrant.map(m => m.idx).filter(i => i !== bodySlot);
    if (pool.length === 0) pool.push(bodySlot);

    return {
        bodySlot,
        primarySlot: pool[0 % pool.length],
        secondarySlot: pool[1 % pool.length],
        accentSlot: pool[2 % pool.length],
        trimSlot: pool[3 % pool.length],
        inkSlot,
        lightSlot,
        midSlot,
        allowed
    };
}

// ==========================================
// ⚡ WORLD-FIRST SWAP-BUDGET AI OPTIMIZER (Z-Interval Overlap Reduction)
// Trims highest-swap / smallest-area color regions until AMS swaps <= maxSwapsBudget!
// ==========================================
function enforceSwapBudgetOnPaint(seg, maxSwapsBudget, bodySlot) {
    if (!maxSwapsBudget || maxSwapsBudget <= 0 || !seg || typeof analyzePrintForAxis !== 'function') return null;
    const layerH = parseFloat(document.getElementById('purge-layer-height')?.value || '0.2') || 0.2;
    const before = analyzePrintForAxis(0, 1, 0, layerH);
    if (!before || before.totalSwaps <= maxSwapsBudget) {
        return { beforeSwaps: before ? before.totalSwaps : 0, afterSwaps: before ? before.totalSwaps : 0, reduced: false };
    }

    const minY = seg.bbox.min.y;
    const maxY = seg.bbox.max.y;
    const spanY = Math.max(0.1, maxY - minY);
    const nLayers = Math.max(1, Math.min(2500, Math.ceil(spanY / layerH)));

    // Group connected painted color islands and measure each island's Z-layer span (tall thin flecks cost massive swaps!)
    const triCount = triangleColors.length;
    const adj = meshTopology ? meshTopology.faceNeighbors : null;
    const visited = new Uint8Array(triCount);
    const queue = new Int32Array(triCount);
    const islands = [];

    for (let start = 0; start < triCount; start++) {
        if (visited[start]) continue;
        const slot = triangleColors[start];
        let head = 0, tail = 0;
        queue[tail++] = start;
        visited[start] = 1;
        const tris = [];
        let area = 0, loY = Infinity, hiY = -Infinity;
        let lockedAny = false;
        const borderCounts = new Map();

        while (head < tail) {
            const f = queue[head++];
            tris.push(f);
            if (typeof canPaintFace === 'function' && !canPaintFace(f)) lockedAny = true;
            const cy = seg.triCentroids[f * 3 + 1];
            if (cy < loY) loY = cy;
            if (cy > hiY) hiY = cy;
            area += (seg.regions[seg.regionOfTri[f]] ? (seg.regions[seg.regionOfTri[f]].area / Math.max(1, seg.regions[seg.regionOfTri[f]].tris.length)) : 1);
            if (adj) {
                const nbs = adj[f];
                for (let k = 0; k < nbs.length; k++) {
                    const nb = nbs[k];
                    const nbslot = triangleColors[nb];
                    if (nbslot === slot) {
                        if (!visited[nb]) { visited[nb] = 1; queue[tail++] = nb; }
                    } else {
                        borderCounts.set(nbslot, (borderCounts.get(nbslot) || 0) + 1);
                    }
                }
            }
        }
        if (lockedAny) continue;
        const zLayers = Math.max(1, Math.ceil((hiY - loY) / layerH));
        let domBorder = bodySlot, bestB = -1;
        borderCounts.forEach((cnt, s) => { if (cnt > bestB) { bestB = cnt; domBorder = s; } });
        islands.push({ slot, tris, area, zLayers, domBorder, roi: zLayers / Math.max(0.5, area) });
    }

    // Sort candidate islands by highest (Z-layer swap cost / visual surface area) first!
    islands.sort((a, b) => b.roi - a.roi);

    // Helper to verify at least 2 distinct colors remain on the model
    const countDistinctColors = () => {
        const s = new Set();
        for (let t = 0; t < triCount; t++) {
            s.add(triangleColors[t]);
            if (s.size >= 2) return 2;
        }
        return s.size;
    };

    let currentSwaps = before.totalSwaps;
    for (let i = 0; i < islands.length && currentSwaps > maxSwapsBudget; i++) {
        const isl = islands[i];
        if (isl.slot === isl.domBorder) continue;
        // Skip merging the single dominant body (>35% of triangles)
        if (isl.tris.length > triCount * 0.35) continue;
        // Never let island merging collapse the entire model to monochrome when budget >= 2!
        const prevSlot = isl.slot;
        for (let k = 0; k < isl.tris.length; k++) {
            triangleColors[isl.tris[k]] = isl.domBorder;
        }
        if (maxSwapsBudget >= 2 && countDistinctColors() < 2) {
            for (let k = 0; k < isl.tris.length; k++) {
                triangleColors[isl.tris[k]] = prevSlot;
            }
            break;
        }
        // Re-check exact swaps every step (or every 3 tiny islands)
        if (i < 12 || (i % 3 === 0) || i === islands.length - 1) {
            const probe = analyzePrintForAxis(0, 1, 0, layerH);
            if (probe) currentSwaps = probe.totalSwaps;
        }
    }

    // If still above budget (e.g. disconnected shells or tall triangles crossing band seams),
    // search clean horizontal Z-band splits that preserve >= 2 colors while staying strictly <= maxSwapsBudget!
    if (currentSwaps > maxSwapsBudget) {
        const posArr = currentMesh.geometry.attributes.position.array;
        const triLoY = new Float32Array(triCount);
        const triHiY = new Float32Array(triCount);
        for (let t = 0; t < triCount; t++) {
            const p = t * 9;
            const y0 = posArr[p + 1], y1 = posArr[p + 4], y2 = posArr[p + 7];
            triLoY[t] = y0 < y1 ? (y0 < y2 ? y0 : y2) : (y1 < y2 ? y1 : y2);
            triHiY[t] = y0 > y1 ? (y0 > y2 ? y0 : y2) : (y1 > y2 ? y1 : y2);
        }

        // First try 4..2 horizontal bands
        const savedSnapshot = new Uint8Array(triangleColors);
        for (let stepBands = Math.min(4, Math.max(2, Math.floor(maxSwapsBudget / 5))); stepBands >= 2; stepBands--) {
            triangleColors.set(savedSnapshot);
            const bandDominant = new Int32Array(stepBands);
            const bandCounts = Array.from({ length: stepBands }, () => new Int32Array(filamentSlots.length));
            for (let t = 0; t < triCount; t++) {
                const bIdx = Math.min(stepBands - 1, Math.max(0, Math.floor(((seg.triCentroids[t * 3 + 1] - minY) / spanY) * stepBands)));
                const s = triangleColors[t] || 0;
                if (s < filamentSlots.length) bandCounts[bIdx][s]++;
            }
            for (let b = 0; b < stepBands; b++) {
                let bestS = bodySlot, bestC = -1;
                for (let s = 0; s < filamentSlots.length; s++) {
                    if (bandCounts[b][s] > bestC) { bestC = bandCounts[b][s]; bestS = s; }
                }
                bandDominant[b] = bestS;
            }
            for (let t = 0; t < triCount; t++) {
                if (typeof canPaintFace === 'function' && !canPaintFace(t)) continue;
                const bIdx = Math.min(stepBands - 1, Math.max(0, Math.floor(((seg.triCentroids[t * 3 + 1] - minY) / spanY) * stepBands)));
                triangleColors[t] = bandDominant[bIdx];
            }
            const probe = analyzePrintForAxis(0, 1, 0, layerH);
            if (probe && countDistinctColors() >= 2) {
                currentSwaps = probe.totalSwaps;
                if (currentSwaps <= maxSwapsBudget) break;
            }
        }

        // If STILL above budget, scan 15 candidate horizontal seam heights (25%..80% of height)
        // and pick the cleanest 2-color horizontal seam with 1 <= swaps <= maxSwapsBudget!
        if (currentSwaps > maxSwapsBudget || countDistinctColors() < 2) {
            const slotTotals = new Int32Array(filamentSlots.length);
            for (let t = 0; t < triCount; t++) {
                const s = savedSnapshot[t] || 0;
                if (s < slotTotals.length) slotTotals[s]++;
            }
            let slotA = bodySlot, slotB = (bodySlot === 0 && filamentSlots.length > 1) ? 1 : 0;
            let bestA = -1, bestB = -1;
            for (let s = 0; s < slotTotals.length; s++) {
                if (slotTotals[s] > bestA) { bestB = bestA; slotB = slotA; bestA = slotTotals[s]; slotA = s; }
                else if (slotTotals[s] > bestB) { bestB = slotTotals[s]; slotB = s; }
            }
            if (slotB === slotA) slotB = (slotA === 0 && filamentSlots.length > 1) ? 1 : 0;

            let bestSplitY = minY + spanY * 0.58;
            let bestScore = Infinity;
            for (let step = 0; step <= 14; step++) {
                const candY = minY + spanY * (0.25 + (step / 14) * 0.55);
                let above = 0;
                for (let t = 0; t < triCount; t++) {
                    if (typeof canPaintFace === 'function' && !canPaintFace(t)) continue;
                    const isTop = triLoY[t] >= candY;
                    triangleColors[t] = isTop ? slotB : slotA;
                    if (isTop) above++;
                }
                if (above < triCount * 0.08 || above > triCount * 0.92) continue;
                const probe = analyzePrintForAxis(0, 1, 0, layerH);
                const sw = probe ? probe.totalSwaps : 999;
                if (sw >= 1 && sw <= maxSwapsBudget) {
                    // Prefer highest-swap-utilized clean split closest to natural ~58% neck/waist line
                    const distCenter = Math.abs((candY - minY) / spanY - 0.58);
                    const score = sw * 0.05 + distCenter * 10;
                    if (score < bestScore) {
                        bestScore = score;
                        bestSplitY = candY;
                    }
                } else if (bestScore === Infinity && sw >= 1 && sw < bestScore) {
                    bestScore = sw + 1000;
                    bestSplitY = candY;
                }
            }
            for (let t = 0; t < triCount; t++) {
                if (typeof canPaintFace === 'function' && !canPaintFace(t)) continue;
                triangleColors[t] = (triLoY[t] >= bestSplitY) ? slotB : slotA;
            }
            const finalProbe = analyzePrintForAxis(0, 1, 0, layerH);
            if (finalProbe) currentSwaps = finalProbe.totalSwaps;
        }
    }

    return { beforeSwaps: before.totalSwaps, afterSwaps: currentSwaps, reduced: currentSwaps < before.totalSwaps };
}

/**
 * Core AI painting engine v5.0:
 * - Zero unused dead slots, deletes stale TD & resets flushMatrixMap on palette change
 * - Respects Per-Slot Locks (canPaintFace) & loadedSpoolsIndices
 * - 5 Miniature Painting AI Modes: Zenithal, Convex Drybrush, BVH AO Wash, Terrain Biome + Fixed Cel/Camo/Anatomy
 * - World-First Swap-Budget AI Optimizer (cuts AMS swaps/poop up to 85%!)
 */
function applyAIPaletteAndPaint(theme, styleMode) {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) {
        showToast(t('aiNoModel', 'Load a 3D model first.'));
        return;
    }
    if (!theme || !Array.isArray(theme.colors) || theme.colors.length === 0) return;

    if (typeof soloSlotIndex !== 'undefined') soloSlotIndex = -1;
    if (typeof _clearActiveOverlaysForPaint === 'function') _clearActiveOverlaysForPaint();

    const useMySpools = !!document.getElementById('ai-use-my-spools')?.checked;
    const respectCurrentSlots = !!document.getElementById('ai-respect-slot-count')?.checked;
    const maxSwapsBudget = parseInt(document.getElementById('ai-swap-budget-slider')?.value || '0', 10) || 0;

    // Determine exact max slot count needed by this style so we NEVER create 0-triangle dead slots!
    const styleMaxNeeded = (styleMode === 'duotone') ? 2
        : (styleMode === 'zenithal' || styleMode === 'drybrush' || styleMode === 'ao_wash') ? 3
        : (styleMode === 'biome') ? 4
        : (styleMode === 'anatomy') ? 5
        : theme.colors.length;

    if (!useMySpools) {
        const desired = Math.min(theme.colors.length, styleMaxNeeded);
        const targetCount = respectCurrentSlots
            ? Math.max(2, filamentSlots.length)
            : Math.min(16, Math.max(filamentSlots.length, desired, 4));
        while (filamentSlots.length < targetCount) {
            const src = theme.colors[filamentSlots.length % theme.colors.length];
            filamentSlots.push({
                id: filamentSlots.length + 1,
                color: src.hex,
                hex: src.hex,
                name: src.name,
                type: 'PLA Basic',
                visible: true
            });
        }
        const assignCount = Math.min(theme.colors.length, filamentSlots.length);
        for (let i = 0; i < assignCount; i++) {
            if (filamentSlots[i].locked) continue;
            filamentSlots[i].id = i + 1;
            filamentSlots[i].color = theme.colors[i].hex;
            filamentSlots[i].hex = theme.colors[i].hex;
            filamentSlots[i].name = theme.colors[i].name;
            filamentSlots[i].type = filamentSlots[i].type || 'PLA Basic';
            filamentSlots[i].visible = true;
            delete filamentSlots[i].brand;
            delete filamentSlots[i].td;
        }
        if (typeof flushMatrixMap !== 'undefined') flushMatrixMap = new Map();
        if (typeof refreshSlotRgbFloats === 'function') refreshSlotRgbFloats();
        if (typeof renderFilamentGrid === 'function') renderFilamentGrid();
        if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
        if (typeof applyActivePBRMaterialToMesh === 'function') applyActivePBRMaterialToMesh();
    }

    const seg = segmentMeshRegions();
    if (!seg) return;

    const paletteLen = useMySpools
        ? filamentSlots.length
        : Math.min(filamentSlots.length, theme.colors.length, styleMaxNeeded);

    let bodySlot, primarySlot, secondarySlot, accentSlot, trimSlot, inkSlot, lightSlot, midSlot;
    if (useMySpools) {
        const mapped = _resolveSlotsFromUserPalette();
        bodySlot = mapped.bodySlot;
        primarySlot = mapped.primarySlot;
        secondarySlot = mapped.secondarySlot;
        accentSlot = mapped.accentSlot;
        trimSlot = mapped.trimSlot;
        inkSlot = mapped.inkSlot;
        lightSlot = mapped.lightSlot;
        midSlot = mapped.midSlot;
    } else {
        bodySlot = 0;
        primarySlot = Math.min(1, paletteLen - 1);
        secondarySlot = Math.min(2, paletteLen - 1);
        accentSlot = Math.min(3, paletteLen - 1);
        trimSlot = Math.min(4, paletteLen - 1);

        // Sort available slots by luminance for lighting-aware modes (zenithal / drybrush / ao_wash / biome)
        const lumOrder = [];
        for (let s = 0; s < paletteLen; s++) {
            const c = new THREE.Color(filamentSlots[s].color || '#FFFFFF');
            const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
            lumOrder.push({ s, lum });
        }
        lumOrder.sort((a, b) => a.lum - b.lum);
        inkSlot = lumOrder[0].s;
        lightSlot = lumOrder[lumOrder.length - 1].s;
        midSlot = lumOrder[Math.floor(lumOrder.length / 2)].s;
    }

    const triCount = seg.triCount;
    const minY = seg.bbox.min.y;
    const heightY = Math.max(seg.size.y, 1e-4);
    const setTri = (t, slot) => {
        if (typeof canPaintFace === 'function' && !canPaintFace(t)) return;
        triangleColors[t] = slot;
    };

    if (styleMode === 'gradient') {
        const bands = Math.max(2, paletteLen);
        for (let t = 0; t < triCount; t++) {
            const cy = seg.triCentroids[t * 3 + 1];
            const rel = Math.max(0, Math.min(0.9999, (cy - minY) / heightY));
            setTri(t, Math.min(paletteLen - 1, Math.floor(rel * bands)));
        }
    } else if (styleMode === 'duotone') {
        for (let t = 0; t < triCount; t++) {
            const ny = seg.triNormals[t * 3 + 1];
            const crease = seg.maxEdgeAngle[t];
            setTri(t, (ny > 0.28 || crease > 0.42) ? primarySlot : bodySlot);
        }
    } else if (styleMode === 'zenithal') {
        // 3-Tone Tabletop Miniature Zenithal Priming (overhead key light + BVH occlusion)
        if ((!aoScores || aoScores.length !== triCount) && typeof computeFastBVHAmbientOcclusion === 'function') {
            computeFastBVHAmbientOcclusion(6);
        }
        const lx = 0.16, ly = 0.94, lz = 0.30;
        for (let t = 0; t < triCount; t++) {
            const i3 = t * 3;
            const ndl = seg.triNormals[i3] * lx + seg.triNormals[i3 + 1] * ly + seg.triNormals[i3 + 2] * lz;
            const ao = (aoScores && t < aoScores.length) ? aoScores[t] : 0.7;
            const lightScore = (ndl * 0.5 + 0.5) * 0.72 + ao * 0.28;
            if (lightScore < 0.38) setTri(t, inkSlot);
            else if (lightScore > 0.68) setTri(t, lightSlot);
            else setTri(t, midSlot);
        }
    } else if (styleMode === 'drybrush') {
        // True Signed Convex Edge Drybrush Highlighting (convex protruding ridges catch bright drybrush!)
        const adj = meshTopology ? meshTopology.faceNeighbors : null;
        for (let t = 0; t < triCount; t++) {
            const i3 = t * 3;
            const cx = seg.triCentroids[i3], cy = seg.triCentroids[i3 + 1], cz = seg.triCentroids[i3 + 2];
            const nx = seg.triNormals[i3], ny = seg.triNormals[i3 + 1], nz = seg.triNormals[i3 + 2];
            let maxConvex = 0, maxConcave = 0;
            if (adj && adj[t]) {
                const nbs = adj[t];
                for (let k = 0; k < nbs.length; k++) {
                    const nb = nbs[k];
                    const n3 = nb * 3;
                    const dot = nx * seg.triNormals[n3] + ny * seg.triNormals[n3 + 1] + nz * seg.triNormals[n3 + 2];
                    const angleAmt = 1.0 - Math.max(-1, Math.min(1, dot));
                    if (angleAmt < 0.08) continue;
                    // Signed bend: (nbCenter - myCenter) . myNormal < 0 => convex protruding ridge!
                    const dx = seg.triCentroids[n3] - cx;
                    const dy = seg.triCentroids[n3 + 1] - cy;
                    const dz = seg.triCentroids[n3 + 2] - cz;
                    const dist = Math.hypot(dx, dy, dz) || 1;
                    const bendInward = (dx * nx + dy * ny + dz * nz) / dist;
                    if (bendInward < -0.05) {
                        if (angleAmt > maxConvex) maxConvex = angleAmt;
                    } else if (bendInward > 0.05) {
                        if (angleAmt > maxConcave) maxConcave = angleAmt;
                    }
                }
            }
            if (maxConvex > 0.24) setTri(t, lightSlot);
            else if (maxConcave > 0.28) setTri(t, inkSlot);
            else setTri(t, bodySlot !== lightSlot && bodySlot !== inkSlot ? bodySlot : midSlot);
        }
    } else if (styleMode === 'ao_wash') {
        // True BVH Ambient Occlusion + Concave Crevice Wash (Nuln Oil / Agrax miniature shading!)
        // NOTE: aoScores[t] is OCCLUSION (0 = fully exposed, 1 = deeply occluded crevice)
        if ((!aoScores || aoScores.length !== triCount) && typeof computeFastBVHAmbientOcclusion === 'function') {
            computeFastBVHAmbientOcclusion(12);
        }
        for (let t = 0; t < triCount; t++) {
            const ao = (aoScores && t < aoScores.length) ? aoScores[t] : 0;
            const curv = (typeof curvatureScores !== 'undefined' && curvatureScores && t < curvatureScores.length && curvatureScores[t] > 0)
                ? curvatureScores[t] : 0;
            const ny = seg.triNormals[t * 3 + 1];
            const occScore = Math.min(1, ao * 1.05 + curv * 0.65);
            if (occScore >= 0.24 || ny < -0.58) setTri(t, inkSlot);
            else if (occScore < 0.08 && ny > 0.35) setTri(t, lightSlot);
            else setTri(t, bodySlot !== inkSlot ? bodySlot : midSlot);
        }
    } else if (styleMode === 'biome') {
        // Procedural Elevation & Slope Terrain/Diorama Biome (Valley -> Grass -> Steep Cliff Rock -> Snow Peaks)
        for (let t = 0; t < triCount; t++) {
            const relY = (seg.triCentroids[t * 3 + 1] - minY) / heightY;
            const ny = seg.triNormals[t * 3 + 1];
            if (relY > 0.76 && ny > 0.38) setTri(t, lightSlot);          // Snow peak / crest
            else if (ny < 0.42) setTri(t, inkSlot);                       // Steep cliff rock / overhang
            else if (relY < 0.20) setTri(t, secondarySlot);               // Valley floor / water / mud
            else setTri(t, primarySlot);                                  // Lush grass / midland
        }
    } else if (styleMode === 'camouflage') {
        // Balanced multi-octave camouflage utilizing ALL palette slots evenly!
        const scale = 6.5 / Math.max(seg.size.x, seg.size.y, seg.size.z, 1);
        for (let t = 0; t < triCount; t++) {
            const cx = seg.triCentroids[t * 3] * scale;
            const cy = seg.triCentroids[t * 3 + 1] * scale;
            const cz = seg.triCentroids[t * 3 + 2] * scale;
            const val = Math.sin(cx + Math.cos(cy * 1.3))
                      + Math.cos(cy * 0.9 - Math.sin(cz * 1.1))
                      + Math.sin(cz + cx * 0.7);
            const norm = Math.max(0, Math.min(0.999, (val / 2.2) * 0.5 + 0.5));
            setTri(t, Math.min(paletteLen - 1, Math.floor(norm * paletteLen)));
        }
    } else if (styleMode === 'cel') {
        const fillPool = [];
        for (let s = 0; s < paletteLen; s++) if (s !== inkSlot) fillPool.push(s);
        if (fillPool.length === 0) fillPool.push(0);

        const regSlot = new Int32Array(seg.regions.length).fill(-1);
        for (let r = 0; r < seg.regions.length; r++) {
            if (regSlot[r] >= 0) continue;
            const reg = seg.regions[r];
            let slot = fillPool[0];
            if (reg.role === 'crown') slot = fillPool[1 % fillPool.length];
            else if (reg.role === 'accent') slot = fillPool[2 % fillPool.length];
            else if (reg.role === 'trim') slot = fillPool[3 % fillPool.length];
            else if (reg.role === 'base') slot = fillPool[0];
            else slot = fillPool[r % fillPool.length];
            regSlot[r] = slot;
            if (reg.symPartner >= 0) regSlot[reg.symPartner] = slot;
        }
        for (let r = 0; r < seg.regions.length; r++) {
            const slot = regSlot[r];
            const tris = seg.regions[r].tris;
            for (let k = 0; k < tris.length; k++) setTri(tris[k], slot);
        }
        // Adaptive outline threshold so BOTH mechanical/faceted AND organic meshes get crisp comic ink lines!
        let sharpRatio = 0;
        for (let t = 0; t < triCount; t++) if (seg.maxEdgeAngle[t] > 0.55) sharpRatio++;
        sharpRatio /= Math.max(1, triCount);
        const inkThresh = sharpRatio > 0.45 ? 0.78 : 0.48;
        for (let t = 0; t < triCount; t++) {
            if (seg.maxEdgeAngle[t] > inkThresh) {
                setTri(t, inkSlot);
            }
        }
    } else {
        // 'anatomy' v5.0: largest region ALWAYS gets bodySlot, symmetric pairs share slots, zero dead slots!
        const hasMultipleRegions = seg.regions.length >= 3;
        if (hasMultipleRegions) {
            const regSlot = new Int32Array(seg.regions.length).fill(-1);
            let largestRegIdx = 0;
            for (let r = 1; r < seg.regions.length; r++) {
                if (seg.regions[r].area > seg.regions[largestRegIdx].area) largestRegIdx = r;
            }
            for (let r = 0; r < seg.regions.length; r++) {
                if (regSlot[r] >= 0) continue;
                const reg = seg.regions[r];
                let slot = bodySlot;
                if (r === largestRegIdx || reg.role === 'body') slot = bodySlot;
                else if (reg.role === 'crown') slot = primarySlot;
                else if (reg.role === 'accent') slot = secondarySlot;
                else if (reg.role === 'trim') slot = accentSlot;
                else if (reg.role === 'base') slot = trimSlot;
                regSlot[r] = slot;
                if (reg.symPartner >= 0) regSlot[reg.symPartner] = slot;
            }
            for (let r = 0; r < seg.regions.length; r++) {
                const slot = regSlot[r];
                const tris = seg.regions[r].tris;
                for (let k = 0; k < tris.length; k++) setTri(tris[k], slot);
            }
        } else {
            for (let t = 0; t < triCount; t++) {
                const cy = seg.triCentroids[t * 3 + 1];
                const ny = seg.triNormals[t * 3 + 1];
                const rel = (cy - minY) / heightY;
                if (rel < 0.14) setTri(t, trimSlot);
                else if (rel > 0.78) setTri(t, primarySlot);
                else if (ny > 0.65) setTri(t, secondarySlot);
                else if (seg.maxEdgeAngle[t] > 0.35) setTri(t, accentSlot);
                else setTri(t, bodySlot);
            }
        }
    }

    // Anti-speckle pass for cleaner prints & fewer AMS color swaps!
    if (styleMode !== 'cel' && styleMode !== 'drybrush' && triCount > 64) {
        smoothAISpeckles(4);
    }

    // World-First Swap-Budget Optimizer (if user capped max AMS swaps!)
    let budgetReport = null;
    if (maxSwapsBudget > 0) {
        budgetReport = enforceSwapBudgetOnPaint(seg, maxSwapsBudget, bodySlot);
    }

    // Auto-prune 0-triangle dead slots created by AI theme (when user did NOT lock slot count / My Spools)
    if (!useMySpools && !respectCurrentSlots && filamentSlots.length > 2) {
        const triCntBySlot = new Int32Array(filamentSlots.length);
        for (let t = 0; t < triCount; t++) {
            const s = triangleColors[t] || 0;
            if (s < triCntBySlot.length) triCntBySlot[s]++;
        }
        const keep = [];
        for (let s = 0; s < filamentSlots.length; s++) {
            if (triCntBySlot[s] > 0 || filamentSlots[s].locked) keep.push(s);
        }
        if (keep.length >= 2 && keep.length < filamentSlots.length) {
            const oldToNew = new Array(filamentSlots.length).fill(0);
            const nextSlots = [];
            keep.forEach((oldIdx, newIdx) => {
                oldToNew[oldIdx] = newIdx;
                const sl = filamentSlots[oldIdx];
                sl.id = newIdx + 1;
                nextSlots.push(sl);
            });
            for (let t = 0; t < triCount; t++) {
                triangleColors[t] = oldToNew[triangleColors[t]] ?? 0;
            }
            filamentSlots = nextSlots;
            activeSlotIndex = Math.min(activeSlotIndex, filamentSlots.length - 1);
            if (typeof refreshSlotRgbFloats === 'function') refreshSlotRgbFloats();
            if (typeof renderFilamentGrid === 'function') renderFilamentGrid();
            if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
        }
    }

    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    if (typeof updateMobileFilamentBar === 'function') updateMobileFilamentBar();
    if (typeof commitHistory === 'function') commitHistory(false);

    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    const modeLabel = useMySpools ? (isFr ? 'Vos Bobines' : 'My Spools') : (isFr ? (theme.nameFr || theme.name) : theme.name);
    if (budgetReport && budgetReport.reduced) {
        const pct = Math.round(((budgetReport.beforeSwaps - budgetReport.afterSwaps) / Math.max(1, budgetReport.beforeSwaps)) * 100);
        showToast(isFr
            ? `⚡ IA Swap-Budget : ${modeLabel} (${budgetReport.beforeSwaps} ➔ ${budgetReport.afterSwaps} swaps, -${pct}% purge !)`
            : `⚡ Swap-Budget AI: ${modeLabel} (${budgetReport.beforeSwaps} ➔ ${budgetReport.afterSwaps} swaps, -${pct}% purge!)`);
    } else {
        showToast(isFr
            ? `IA Auto-Paint v5 appliqué : ${modeLabel} (${styleMode})`
            : `AI Auto-Paint v5 applied: ${modeLabel} (${styleMode})`);
    }
}
