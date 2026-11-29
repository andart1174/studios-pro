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

    // Bilateral X-Symmetry Region Pairing: eyes, ears, arms, horns, wheels always get IDENTICAL colors!
    const tolX = Math.max(1.5, size.x * 0.12);
    const tolY = Math.max(1.5, size.y * 0.09);
    const tolZ = Math.max(1.5, size.z * 0.10);
    for (let i = 0; i < regions.length; i++) {
        const a = regions[i];
        if (a.symPartner >= 0) continue;
        const offX = a.centroid.x - center.x;
        if (Math.abs(offX) < tolX * 0.45) continue; // Centerline region
        let bestJ = -1, bestScore = Infinity;
        for (let j = i + 1; j < regions.length; j++) {
            const b = regions[j];
            if (b.symPartner >= 0) continue;
            const dxMirror = Math.abs((a.centroid.x - center.x) + (b.centroid.x - center.x));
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
        if (bestJ >= 0) {
            a.symPartner = bestJ;
            regions[bestJ].symPartner = i;
            // Synchronize semantic role cleanly between symmetric pairs (prefer accent/crown/trim over body)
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
    const styles = ['anatomy', 'cel', 'gradient', 'camouflage', 'duotone'];
    const style = styles[Math.floor(Math.random() * styles.length)];
    selectedAIThemeId = pick.id;
    selectedAIStyle = style;
    applyAIPaletteAndPaint(pick, style);
    closeAutoPaintAIModal();
}

function parsePromptToTheme(promptText) {
    const raw = (promptText || '').trim();
    const text = raw.toLowerCase();

    // Popular character / franchise palettes (instant iconic multi-color results!)
    const characterThemes = [
        { rx: /iron\s*man|ironman|stark/, name: 'Iron Man MK85', colors: [
            { hex: '#B91C1C', name: 'Hot Rod Red' }, { hex: '#FACC15', name: 'Titanium Gold' },
            { hex: '#38BDF8', name: 'Arc Reactor Cyan' }, { hex: '#374151', name: 'Carbon Gunmetal' }
        ]},
        { rx: /spider[\s-]?man|spiderman|spidey/, name: 'Spider-Man', colors: [
            { hex: '#DC2626', name: 'Web Crimson' }, { hex: '#1D4ED8', name: 'Suit Cobalt' },
            { hex: '#111827', name: 'Web Black' }, { hex: '#F8FAFC', name: 'Lens White' }
        ]},
        { rx: /storm\s?trooper|clone\s?trooper/, name: 'Stormtrooper', colors: [
            { hex: '#F8FAFC', name: 'Armor White' }, { hex: '#111827', name: 'Visor Black' },
            { hex: '#64748B', name: 'Vent Grey' }, { hex: '#2563EB', name: 'Squad Blue' }
        ]},
        { rx: /darth\s*vader|vader|sith/, name: 'Darth Vader', colors: [
            { hex: '#111827', name: 'Sith Black' }, { hex: '#DC2626', name: 'Saber Red' },
            { hex: '#4B5563', name: 'Helmet Gunmetal' }, { hex: '#E5E7EB', name: 'Chest Chrome' }
        ]},
        { rx: /pikachu|pokemon|pok[eé]mon/, name: 'Electric Mascot', colors: [
            { hex: '#FACC15', name: 'Bolt Yellow' }, { hex: '#111827', name: 'Ear Tip Black' },
            { hex: '#EF4444', name: 'Cheek Red' }, { hex: '#92400E', name: 'Tail Brown' }
        ]},
        { rx: /gundam|rx-?78/, name: 'RX-78 Mecha', colors: [
            { hex: '#F8FAFC', name: 'Mecha White' }, { hex: '#1D4ED8', name: 'Torso Blue' },
            { hex: '#DC2626', name: 'Shield Red' }, { hex: '#FACC15', name: 'V-Fin Gold' },
            { hex: '#475569', name: 'Inner Frame Grey' }
        ]},
        { rx: /deadpool/, name: 'Merc Red', colors: [
            { hex: '#B91C1C', name: 'Suit Crimson' }, { hex: '#111827', name: 'Tactical Black' },
            { hex: '#F8FAFC', name: 'Eye White' }, { hex: '#78350F', name: 'Pouch Leather' }
        ]},
        { rx: /mario|plombier/, name: 'Arcade Hero', colors: [
            { hex: '#DC2626', name: 'Cap Red' }, { hex: '#2563EB', name: 'Overall Blue' },
            { hex: '#FACC15', name: 'Button Gold' }, { hex: '#78350F', name: 'Boot Brown' },
            { hex: '#F8FAFC', name: 'Glove White' }
        ]},
        { rx: /batman|dark\s*knight|gotham/, name: 'Dark Vigilante', colors: [
            { hex: '#18181B', name: 'Cape Black' }, { hex: '#475569', name: 'Armor Slate' },
            { hex: '#EAB308', name: 'Utility Gold' }, { hex: '#F8FAFC', name: 'Cowl White' }
        ]},
        { rx: /joker/, name: 'Chaos Jester', colors: [
            { hex: '#7E22CE', name: 'Suit Purple' }, { hex: '#16A34A', name: 'Hair Toxic Green' },
            { hex: '#F8FAFC', name: 'Chalk White' }, { hex: '#DC2626', name: 'Smile Red' }
        ]}
    ];

    // Check style keywords
    let style = selectedAIStyle || 'anatomy';
    if (/(gradient|degrade|dégradé|rainbow|strata|layer|couche)/.test(text)) style = 'gradient';
    else if (/(camo|camouflage|organic|organique|marbled|marbr)/.test(text)) style = 'camouflage';
    else if (/(cel|comic|cartoon|toon|ink|anime|outline)/.test(text)) style = 'cel';
    else if (/(duo|bicol|contrast|mono|2-color)/.test(text)) style = 'duotone';
    else if (/(smart|anatomy|anatom|real|pro)/.test(text)) style = 'anatomy';

    for (const ct of characterThemes) {
        if (ct.rx.test(text)) {
            return { theme: { id: 'char-' + ct.name, name: ct.name, colors: ct.colors }, style };
        }
    }

    const colorKeywords = [
        { keys: ['black', 'blacks', 'noir', 'noirs', 'noire', 'obsidian', 'carbon', 'dark', 'sombre', 'shadow'], hex: '#14171F', name: 'Obsidian' },
        { keys: ['white', 'whites', 'blanc', 'blancs', 'blanche', 'snow', 'neige', 'ivory', 'ivoire', 'pearl', 'perle'], hex: '#F8FAFC', name: 'Pearl White' },
        { keys: ['red', 'reds', 'rouge', 'rouges', 'crimson', 'blood', 'ruby', 'lava', 'feu', 'fire'], hex: '#DC2626', name: 'Crimson Red' },
        { keys: ['blue', 'blues', 'bleu', 'bleus', 'bleue', 'cobalt', 'ocean', 'océan', 'sea', 'mer', 'sky', 'ciel', 'ice', 'glace'], hex: '#2563EB', name: 'Cobalt Blue' },
        { keys: ['cyan', 'turquoise', 'neon', 'néon', 'cyber', 'laser', 'aqua'], hex: '#00E5FF', name: 'Cyber Cyan' },
        { keys: ['green', 'greens', 'vert', 'verts', 'verte', 'emerald', 'forest', 'forêt', 'moss', 'mousse', 'lime', 'toxic', 'jade'], hex: '#16A34A', name: 'Emerald Green' },
        { keys: ['gold', 'golds', 'golden', 'or', 'doré', 'dorée', 'dorés', 'brass', 'laiton', 'yellow', 'yellows', 'jaune', 'jaunes', 'sun', 'soleil'], hex: '#FACC15', name: 'Imperial Gold' },
        { keys: ['orange', 'oranges', 'amber', 'ambre', 'ember', 'braise', 'pumpkin', 'citrouille', 'copper', 'cuivre'], hex: '#F97316', name: 'Molten Orange' },
        { keys: ['purple', 'purples', 'violet', 'violets', 'magenta', 'pink', 'pinks', 'rose', 'roses', 'sakura', 'fuchsia', 'witch'], hex: '#EC4899', name: 'Neon Magenta' },
        { keys: ['silver', 'argent', 'grey', 'gray', 'gris', 'steel', 'acier', 'titanium', 'chrome'], hex: '#94A3B8', name: 'Titanium Silver' },
        { keys: ['brown', 'browns', 'marron', 'wood', 'bois', 'bark', 'écorce', 'bronze', 'leather', 'cuir'], hex: '#78350F', name: 'Umber Wood' }
    ];

    const catalogHints = [
        { id: 'cyberpunk', rx: /(cyber|neon|néon|sci-?fi|tron|mecha|synth|futur)/ },
        { id: 'dragon', rx: /(dragon|volcan|lava|lave|feu|fire|inferno|charizard)/ },
        { id: 'arctic', rx: /(arctic|polaire|glace|ice|snow|neige|frost|frozen)/ },
        { id: 'sakura', rx: /(sakura|japan|japon|zen|temple|blossom|fleur)/ },
        { id: 'forest', rx: /(forest|forêt|elf|nature|tree|arbre|wood|bois|jungle)/ },
        { id: 'royal', rx: /(royal|king|roi|paladin|knight|chevalier|hero|captain)/ },
        { id: 'pastel', rx: /(pastel|kawaii|cute|mignon|candy|bonbon|unicorn)/ },
        { id: 'stealth', rx: /(stealth|furtif|tactical|tactique|military|army)/ },
        { id: 'ocean', rx: /(ocean|océan|coral|corail|shark|requin|fish|poisson|marine)/ },
        { id: 'steampunk', rx: /(steampunk|brass|laiton|clock|horloge|copper|cuivre|vintage)/ },
        { id: 'halloween', rx: /(halloween|spooky|pumpkin|citrouille|ghost|fantôme|witch)/ },
        { id: 'retro', rx: /(retro|rétro|80s|90s|arcade|vaporwave|synthwave|gameboy|pixel)/ }
    ];

    let matchedTheme = null;
    for (const hint of catalogHints) {
        if (hint.rx.test(text)) {
            matchedTheme = AI_THEMES_CATALOG.find(item => item.id === hint.id);
            break;
        }
    }

    // Word-boundary matching supporting French elisions (d'or, l'océan, l'acier) while avoiding "forest" -> "or"!
    const hasWord = (kw) => {
        const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`(?:^|[\\s,.;:!?()\\/'’-])${esc}(?:$|[\\s,.;:!?()\\/'’-])`, 'i').test(text);
    };

    const explicitColors = [];
    for (const ck of colorKeywords) {
        if (ck.keys.some(k => hasWord(k))) {
            if (!explicitColors.some(e => e.hex === ck.hex)) {
                explicitColors.push({ hex: ck.hex, name: ck.name });
            }
        }
    }

    // Single color + catalog theme (e.g. "Cyberpunk Red" or "Dragon Gold") -> inject requested color prominently!
    if (explicitColors.length === 1 && matchedTheme) {
        const req = explicitColors[0];
        const merged = [matchedTheme.colors[0], req, ...matchedTheme.colors.slice(1).filter(c => c.hex !== req.hex)].slice(0, 6);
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

    // Fallback: seed deterministic colors from prompt hash if unknown text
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

// Anti-Speckle Majority Smoothing Pass: absorbs tiny isolated <4-triangle confetti islands -> cuts AMS swaps!
function smoothAISpeckles(minClusterTris = 4) {
    if (!triangleColors || !meshTopology || !meshTopology.faceNeighbors) return;
    const triCount = triangleColors.length;
    const adj = meshTopology.faceNeighbors;
    const visited = new Uint8Array(triCount);
    const queue = new Int32Array(triCount);

    for (let start = 0; start < triCount; start++) {
        if (visited[start]) continue;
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
            for (let i = 0; i < cluster.length; i++) triangleColors[cluster[i]] = bestSlot;
        }
    }
}

// Assign semantic roles cleanly to the user's OWN loaded filament slots ("Use My Spools" mode!)
function _resolveSlotsFromUserPalette() {
    const n = filamentSlots.length;
    if (n <= 1) return { bodySlot: 0, primarySlot: 0, secondarySlot: 0, accentSlot: 0, trimSlot: 0, inkSlot: 0 };

    const meta = filamentSlots.map((s, idx) => {
        const c = new THREE.Color(s.color || '#FFFFFF');
        const hsl = { h: 0, s: 0, l: 0 };
        c.getHSL(hsl);
        const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
        return { idx, lum, sat: hsl.s };
    });

    const byDarkest = [...meta].sort((a, b) => a.lum - b.lum);
    const byVibrant = [...meta].sort((a, b) => (b.sat * 0.7 + (1 - Math.abs(b.lum - 0.5)) * 0.3) - (a.sat * 0.7 + (1 - Math.abs(a.lum - 0.5)) * 0.3));

    const bodySlot = 0; // Keep user's Slot #1 as main body!
    const inkSlot = byDarkest[0].idx;
    const pool = byVibrant.map(m => m.idx).filter(i => i !== bodySlot);
    if (pool.length === 0) pool.push(0);

    return {
        bodySlot,
        primarySlot: pool[0 % pool.length],
        secondarySlot: pool[1 % pool.length],
        accentSlot: pool[2 % pool.length],
        trimSlot: pool[3 % pool.length],
        inkSlot
    };
}

/**
 * Core AI painting engine v4.0: fixes inverted body/base assignment, adds bilateral X-symmetry,
 * "Use My Spools" mode, AO/crease accenting, and anti-speckle AMS swap reduction!
 */
function applyAIPaletteAndPaint(theme, styleMode) {
    if (!currentMesh || !currentMesh.geometry || !triangleColors) {
        showToast(t('aiNoModel', 'Load a 3D model first.'));
        return;
    }
    if (!theme || !Array.isArray(theme.colors) || theme.colors.length === 0) return;

    if (typeof soloSlotIndex !== 'undefined') soloSlotIndex = -1;
    if (typeof isShowingPurgeHeatmap !== 'undefined') {
        isShowingPurgeHeatmap = false;
        const hBtn = document.getElementById('btn-purge-heatmap');
        if (hBtn) hBtn.classList.remove('active');
    }
    if (typeof activePreflightMode !== 'undefined' && activePreflightMode !== 'none' && typeof setPreflightMode === 'function') {
        setPreflightMode('none', true);
    }

    const useMySpools = !!document.getElementById('ai-use-my-spools')?.checked;
    const respectCurrentSlots = !!document.getElementById('ai-respect-slot-count')?.checked;

    if (!useMySpools) {
        const targetCount = respectCurrentSlots
            ? Math.max(2, filamentSlots.length)
            : Math.min(16, Math.max(filamentSlots.length, theme.colors.length, 4));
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
        for (let i = 0; i < theme.colors.length && i < filamentSlots.length; i++) {
            filamentSlots[i].id = i + 1;
            filamentSlots[i].color = theme.colors[i].hex;
            filamentSlots[i].hex = theme.colors[i].hex;
            filamentSlots[i].name = theme.colors[i].name;
            filamentSlots[i].type = filamentSlots[i].type || 'PLA Basic';
            filamentSlots[i].visible = true;
            delete filamentSlots[i].brand;
        }
        if (typeof refreshSlotRgbFloats === 'function') refreshSlotRgbFloats();
        if (typeof renderFilamentGrid === 'function') renderFilamentGrid();
    }

    const seg = segmentMeshRegions();
    if (!seg) return;

    const paletteLen = useMySpools ? filamentSlots.length : Math.min(filamentSlots.length, theme.colors.length);
    let bodySlot, primarySlot, secondarySlot, accentSlot, trimSlot, inkSlot;
    if (useMySpools) {
        const mapped = _resolveSlotsFromUserPalette();
        bodySlot = mapped.bodySlot;
        primarySlot = mapped.primarySlot;
        secondarySlot = mapped.secondarySlot;
        accentSlot = mapped.accentSlot;
        trimSlot = mapped.trimSlot;
        inkSlot = mapped.inkSlot;
    } else {
        bodySlot = 0;
        primarySlot = Math.min(1, paletteLen - 1);
        secondarySlot = Math.min(2, paletteLen - 1);
        accentSlot = Math.min(3, paletteLen - 1);
        trimSlot = Math.min(4, paletteLen - 1);
        // Pick darkest slot for ink outlines
        inkSlot = bodySlot;
        let lowestLum = Infinity;
        for (let s = 0; s < paletteLen; s++) {
            const c = new THREE.Color(filamentSlots[s].color || '#FFFFFF');
            const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
            if (lum < lowestLum) { lowestLum = lum; inkSlot = s; }
        }
    }

    const triCount = seg.triCount;
    const minY = seg.bbox.min.y;
    const heightY = Math.max(seg.size.y, 1e-4);

    if (styleMode === 'gradient') {
        const bands = Math.max(2, paletteLen);
        for (let t = 0; t < triCount; t++) {
            const cy = seg.triCentroids[t * 3 + 1];
            const rel = Math.max(0, Math.min(0.9999, (cy - minY) / heightY));
            triangleColors[t] = Math.min(paletteLen - 1, Math.floor(rel * bands));
        }
    } else if (styleMode === 'duotone') {
        for (let t = 0; t < triCount; t++) {
            const ny = seg.triNormals[t * 3 + 1];
            const crease = seg.maxEdgeAngle[t];
            if (ny > 0.28 || crease > 0.42) {
                triangleColors[t] = primarySlot;
            } else {
                triangleColors[t] = bodySlot;
            }
        }
    } else if (styleMode === 'camouflage') {
        const scale = 6.5 / Math.max(seg.size.x, seg.size.y, seg.size.z, 1);
        for (let t = 0; t < triCount; t++) {
            const cx = seg.triCentroids[t * 3] * scale;
            const cy = seg.triCentroids[t * 3 + 1] * scale;
            const cz = seg.triCentroids[t * 3 + 2] * scale;
            const val = Math.sin(cx + Math.cos(cy * 1.3))
                      + Math.cos(cy * 0.9 - Math.sin(cz * 1.1))
                      + Math.sin(cz + cx * 0.7);
            const norm = Math.max(0, Math.min(0.999, (val + 3) / 6));
            triangleColors[t] = Math.min(paletteLen - 1, Math.floor(norm * paletteLen));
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
            for (let k = 0; k < tris.length; k++) triangleColors[tris[k]] = slot;
        }
        let sharpRatio = 0;
        for (let t = 0; t < triCount; t++) if (seg.maxEdgeAngle[t] > 0.55) sharpRatio++;
        sharpRatio /= Math.max(1, triCount);
        const inkThresh = sharpRatio > 0.45 ? 1.75 : 0.55;
        for (let t = 0; t < triCount; t++) {
            if (seg.maxEdgeAngle[t] > inkThresh) {
                triangleColors[t] = inkSlot;
            }
        }
    } else {
        // 'anatomy' v4.0: body uses colors[0] (FIXED!), symmetric pairs share slots, zero wasted underside spool!
        const hasMultipleRegions = seg.regions.length >= 3;
        if (hasMultipleRegions) {
            const regSlot = new Int32Array(seg.regions.length).fill(-1);
            for (let r = 0; r < seg.regions.length; r++) {
                if (regSlot[r] >= 0) continue;
                const reg = seg.regions[r];
                let slot = bodySlot;
                if (reg.role === 'body') slot = bodySlot;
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
                for (let k = 0; k < tris.length; k++) triangleColors[tris[k]] = slot;
            }
        } else {
            // Very smooth single-patch organic sculpt: smooth vertical + normal + crevice highlights
            for (let t = 0; t < triCount; t++) {
                const cy = seg.triCentroids[t * 3 + 1];
                const ny = seg.triNormals[t * 3 + 1];
                const rel = (cy - minY) / heightY;
                if (rel < 0.14) triangleColors[t] = trimSlot;
                else if (rel > 0.78) triangleColors[t] = primarySlot;
                else if (ny > 0.65) triangleColors[t] = secondarySlot;
                else if (seg.maxEdgeAngle[t] > 0.35) triangleColors[t] = accentSlot;
                else triangleColors[t] = bodySlot;
            }
        }
    }

    // Anti-speckle pass for cleaner prints & fewer AMS color swaps!
    if (styleMode !== 'cel' && triCount > 64) {
        smoothAISpeckles(4);
    }

    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (typeof commitHistory === 'function') commitHistory(false);

    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    const modeLabel = useMySpools ? (isFr ? 'Vos Bobines' : 'My Spools') : (isFr ? (theme.nameFr || theme.name) : theme.name);
    showToast(isFr
        ? `IA Auto-Paint v4 appliqué : ${modeLabel} (${styleMode})`
        : `AI Auto-Paint v4 applied: ${modeLabel} (${styleMode})`
    );
}
