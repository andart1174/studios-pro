// ==========================================
// 🎨 FILAMENT SLOTS PALETTE, HSV PICKER & CIELAB MATCHING
// ==========================================
let filamentSlots = [
    { id: 1, name: "Jade White", color: "#f8fafc", hex: "#f8fafc", type: "PLA Basic" },
    { id: 2, name: "Flame Red", color: "#ad002b", hex: "#ad002b", type: "PLA Basic" },
    { id: 3, name: "Carbon Black", color: "#111827", hex: "#111827", type: "PLA Basic" },
    { id: 4, name: "Emerald Green", color: "#10b981", hex: "#10b981", type: "PLA Basic" }
];

let activeSlotIndex = 1;
let soloSlotIndex = -1; // -1 = normal view; >= 0 = isolate & highlight that slot
let slotRgbFloats = [];
let slotLabs = [];
let slotUsageStats = []; // [{ grams, pct, costUsd, tris }]

const filamentCatalogs = {
    'studio-pla': [
        { name: "Pure White", hex: "#FFFFFF" },
        { name: "Deep Charcoal", hex: "#111827" },
        { name: "Flame Crimson", hex: "#AD002B" },
        { name: "Emerald Green", hex: "#10B981" },
        { name: "Vibrant Orange", hex: "#FF6A13" },
        { name: "Cobalt Blue", hex: "#0047BB" },
        { name: "Solar Yellow", hex: "#FFD100" },
        { name: "Vivid Magenta", hex: "#D62598" },
        { name: "Cyan Ice", hex: "#00A3E0" },
        { name: "Titanium Grey", hex: "#A2AAAD" },
        { name: "Imperial Gold", hex: "#D4AF37" },
        { name: "Rich Walnut", hex: "#6B4423" }
    ],
    'studio-matte': [
        { name: "Matte Charcoal", hex: "#2B2D2F" },
        { name: "Matte Ivory White", hex: "#F4F4F0" },
        { name: "Matte Sakura Pink", hex: "#F8BBD0" },
        { name: "Matte Ice Blue", hex: "#81D4FA" },
        { name: "Matte Desert Tan", hex: "#D2B48C" },
        { name: "Matte Marine Blue", hex: "#1A365D" },
        { name: "Matte Ash Grey", hex: "#708090" },
        { name: "Matte Forest Green", hex: "#4CAF50" },
        { name: "Matte Espresso", hex: "#8D6E63" }
    ],
    'studio-silk': [
        { name: "Silk Gold", hex: "#FFD700" },
        { name: "Silk Silver", hex: "#C0C0C0" },
        { name: "Silk Copper", hex: "#B87333" },
        { name: "Silk Bronze", hex: "#CD7F32" },
        { name: "Silk Rose Gold", hex: "#B76E79" }
    ],
    'studio-pro': [
        { name: "Studio Orange", hex: "#F05A22" },
        { name: "Galaxy Black", hex: "#1E1E24" },
        { name: "Lipstick Red", hex: "#B31B1B" },
        { name: "Metallic Silver", hex: "#9E9E9E" },
        { name: "Tactical Olive", hex: "#4B5320" }
    ]
};

function normalizeHex(raw, fallback = '#FFFFFF') {
    let h = String(raw || '').trim().replace(/[^0-9a-fA-F#]/g, '');
    if (!h.startsWith('#')) h = '#' + h;
    if (/^#[0-9a-fA-F]{3}$/.test(h)) {
        h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    }
    if (/^#[0-9a-fA-F]{8}$/.test(h)) {
        h = h.slice(0, 7);
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(h)) return fallback.toUpperCase();
    return h.toUpperCase();
}

function hexToRgb(hex) {
    const clean = normalizeHex(hex, '#FFFFFF');
    const num = parseInt(clean.slice(1), 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHex(r, g, b) {
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    return '#' + ((1 << 24) + (clamp(r) << 16) + (clamp(g) << 8) + clamp(b)).toString(16).slice(1).toUpperCase();
}

// Perceptual sRGB -> CIE L*a*b* conversion for accurate filament matching
function srgb01ToLab(r, g, b) {
    const lin = v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    const rl = lin(r), gl = lin(g), bl = lin(b);
    let x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
    let y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750) / 1.00000;
    let z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883;
    const f = t => (t > 0.008856 ? Math.cbrt(t) : (7.787 * t + 16 / 116));
    x = f(x); y = f(y); z = f(z);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function findClosestSlotPerceptual(r01, g01, b01, allowedIndices = null) {
    const lab = srgb01ToLab(r01, g01, b01);
    let bestIdx = allowedIndices ? allowedIndices[0] : 0;
    let minD = Infinity;
    const list = allowedIndices || slotLabs.map((_, i) => i);
    for (let i = 0; i < list.length; i++) {
        const idx = list[i];
        const sLab = slotLabs[idx];
        if (!sLab) continue;
        const dL = lab[0] - sLab[0];
        const da = lab[1] - sLab[1];
        const db = lab[2] - sLab[2];
        const dSq = dL * dL + da * da + db * db;
        if (dSq < minD) {
            minD = dSq;
            bestIdx = idx;
        }
    }
    return bestIdx;
}

function getSlotLuminance01(slotIdx) {
    const rgb = slotRgbFloats[slotIdx];
    if (!rgb) return 0.5;
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function refreshSlotRgbFloats() {
    slotRgbFloats = [];
    slotLabs = [];
    for (let i = 0; i < filamentSlots.length; i++) {
        const cleanHex = normalizeHex(filamentSlots[i].color || filamentSlots[i].hex);
        filamentSlots[i].color = cleanHex;
        filamentSlots[i].hex = cleanHex;
        const rgb = hexToRgb(cleanHex);
        const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
        slotRgbFloats.push([r, g, b]);
        slotLabs.push(srgb01ToLab(r, g, b));
    }
}
refreshSlotRgbFloats();

function isColorDark(hex) {
    try {
        const { r, g, b } = hexToRgb(hex);
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) < 130;
    } catch (_) {
        return true;
    }
}

function toggleSlotSolo(index, ev) {
    if (ev) ev.stopPropagation();
    if (index < 0 || index >= filamentSlots.length) return;
    soloSlotIndex = (soloSlotIndex === index) ? -1 : index;
    renderFilamentGrid();
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (soloSlotIndex >= 0) {
        const s = filamentSlots[soloSlotIndex];
        showToast(currentLang === 'fr'
            ? `Isolation Slot #${s.id} (${s.name}) — cliquez à nouveau sur l'œil pour tout afficher`
            : `Soloing Slot #${s.id} (${s.name}) — click eye again to show all`);
    } else {
        showToast(currentLang === 'fr' ? "Affichage complet de toutes les couleurs" : "Showing all filament colors");
    }
}

function toggleSlotLock(index, ev) {
    if (ev) ev.stopPropagation();
    if (index < 0 || index >= filamentSlots.length) return;
    filamentSlots[index].locked = !filamentSlots[index].locked;
    renderFilamentGrid();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    const s = filamentSlots[index];
    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    showToast(s.locked
        ? (isFr ? `🔒 Slot #${s.id} (${s.name}) verrouillé — protégé contre la peinture` : `🔒 Slot #${s.id} (${s.name}) locked — protected from painting`)
        : (isFr ? `🔓 Slot #${s.id} (${s.name}) déverrouillé` : `🔓 Slot #${s.id} (${s.name}) unlocked`));
}

function _permuteFlushMatrix(oldToNew) {
    if (typeof flushMatrixMap === 'undefined' || !(flushMatrixMap instanceof Map) || flushMatrixMap.size === 0) return;
    const next = new Map();
    for (const [key, val] of flushMatrixMap.entries()) {
        const parts = key.split('_');
        const a = parseInt(parts[0], 10), b = parseInt(parts[1], 10);
        const na = oldToNew[a], nb = oldToNew[b];
        if (na !== undefined && nb !== undefined && na >= 0 && nb >= 0 && na !== nb) {
            next.set(`${na}_${nb}`, val);
        }
    }
    flushMatrixMap = next;
}

function moveSlot(fromIdx, toIdx) {
    const n = filamentSlots.length;
    if (fromIdx === toIdx || fromIdx < 0 || fromIdx >= n || toIdx < 0 || toIdx >= n) return;
    const order = filamentSlots.map((_, i) => i);
    const [moved] = order.splice(fromIdx, 1);
    order.splice(toIdx, 0, moved);

    const oldToNew = new Array(n);
    order.forEach((oldI, newI) => { oldToNew[oldI] = newI; });

    filamentSlots = order.map((oldI, newI) => ({ ...filamentSlots[oldI], id: newI + 1 }));
    if (typeof triangleColors !== 'undefined' && triangleColors) {
        for (let f = 0; f < triangleColors.length; f++) {
            const mapped = oldToNew[triangleColors[f]];
            if (mapped !== undefined) triangleColors[f] = mapped;
        }
    }
    activeSlotIndex = oldToNew[activeSlotIndex] ?? 0;
    if (soloSlotIndex >= 0) soloSlotIndex = oldToNew[soloSlotIndex] ?? -1;
    if (typeof paintTargetOnlySlot === 'number' && paintTargetOnlySlot >= 0) {
        paintTargetOnlySlot = oldToNew[paintTargetOnlySlot] ?? -1;
    }
    _permuteFlushMatrix(oldToNew);
    refreshSlotRgbFloats();
    renderFilamentGrid();
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    if (typeof markCbnDirty === 'function') markCbnDirty();
    if (typeof commitHistory === 'function') commitHistory(false);
    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    showToast(isFr ? `Bobine déplacée #${fromIdx + 1} ➔ #${toIdx + 1}` : `Moved Spool #${fromIdx + 1} ➔ #${toIdx + 1}`);
}

function pruneUnusedSlots() {
    if (!triangleColors || filamentSlots.length <= 2) {
        showToast(currentLang === 'fr' ? "Aucune bobine inutilisée à supprimer." : "No unused slots to prune.");
        return;
    }
    const counts = new Uint32Array(filamentSlots.length);
    for (let f = 0; f < triangleColors.length; f++) {
        const s = triangleColors[f];
        if (s < counts.length) counts[s]++;
    }
    const keep = [];
    for (let i = 0; i < filamentSlots.length; i++) {
        if (counts[i] > 0) keep.push(i);
    }
    // Always keep at least 2 slots so multi-color workflows remain ready
    for (let i = 0; i < filamentSlots.length && keep.length < 2; i++) {
        if (!keep.includes(i)) keep.push(i);
    }
    keep.sort((a, b) => a - b);
    const removedCount = filamentSlots.length - keep.length;
    if (removedCount === 0) {
        showToast(currentLang === 'fr' ? "Toutes les bobines sont déjà utilisées sur le modèle !" : "All filament slots are currently used on the model!");
        return;
    }
    const oldToNew = new Array(filamentSlots.length).fill(-1);
    keep.forEach((oldI, newI) => { oldToNew[oldI] = newI; });
    filamentSlots = keep.map((oldI, newI) => ({ ...filamentSlots[oldI], id: newI + 1 }));
    for (let f = 0; f < triangleColors.length; f++) {
        const m = oldToNew[triangleColors[f]];
        triangleColors[f] = m >= 0 ? m : 0;
    }
    activeSlotIndex = oldToNew[activeSlotIndex] >= 0 ? oldToNew[activeSlotIndex] : 0;
    soloSlotIndex = soloSlotIndex >= 0 && oldToNew[soloSlotIndex] >= 0 ? oldToNew[soloSlotIndex] : -1;
    _permuteFlushMatrix(oldToNew);
    refreshSlotRgbFloats();
    renderFilamentGrid();
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    if (typeof commitHistory === 'function') commitHistory(false);
    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    showToast(isFr
        ? `🧹 ${removedCount} bobine(s) inutilisée(s) supprimée(s) !`
        : `🧹 Pruned ${removedCount} unused filament slot(s)!`);
}

function mergeSimilarSlots(deltaEThresh = 12) {
    if (!triangleColors || filamentSlots.length <= 2) return;
    const n = filamentSlots.length;
    const counts = new Uint32Array(n);
    for (let f = 0; f < triangleColors.length; f++) {
        if (triangleColors[f] < n) counts[triangleColors[f]]++;
    }
    const threshSq = deltaEThresh * deltaEThresh;
    const redirect = new Int32Array(n);
    for (let i = 0; i < n; i++) redirect[i] = i;

    let mergedCount = 0;
    for (let i = 0; i < n; i++) {
        if (redirect[i] !== i) continue;
        const labI = slotLabs[i];
        if (!labI) continue;
        for (let j = i + 1; j < n; j++) {
            if (redirect[j] !== j) continue;
            if (filamentSlots[j].locked) continue;
            const labJ = slotLabs[j];
            if (!labJ) continue;
            const dSq = (labI[0] - labJ[0]) ** 2 + (labI[1] - labJ[1]) ** 2 + (labI[2] - labJ[2]) ** 2;
            if (dSq < threshSq) {
                // Merge smaller slot into dominant slot!
                if (counts[j] > counts[i] && !filamentSlots[i].locked) {
                    redirect[i] = j;
                    counts[j] += counts[i];
                    mergedCount++;
                    break;
                } else {
                    redirect[j] = i;
                    counts[i] += counts[j];
                    mergedCount++;
                }
            }
        }
    }

    if (mergedCount === 0) {
        showToast(currentLang === 'fr'
            ? "Aucune couleur quasi-identique (ΔE < 12) à fusionner."
            : "No near-duplicate filament colors (ΔE < 12) found.");
        return;
    }

    // Flatten redirect chains
    for (let i = 0; i < n; i++) {
        let cur = i;
        while (redirect[cur] !== cur) cur = redirect[cur];
        redirect[i] = cur;
    }
    for (let f = 0; f < triangleColors.length; f++) {
        triangleColors[f] = redirect[triangleColors[f]] ?? 0;
    }
    // Prune slots that just became empty (while keeping >= 2 slots)
    const keep = [];
    for (let i = 0; i < n; i++) if (redirect[i] === i) keep.push(i);
    for (let i = 0; i < n && keep.length < 2; i++) if (!keep.includes(i)) keep.push(i);
    keep.sort((a, b) => a - b);

    const oldToNew = new Array(n).fill(-1);
    keep.forEach((oldI, newI) => { oldToNew[oldI] = newI; });
    filamentSlots = keep.map((oldI, newI) => ({ ...filamentSlots[oldI], id: newI + 1 }));
    for (let f = 0; f < triangleColors.length; f++) {
        triangleColors[f] = oldToNew[triangleColors[f]] >= 0 ? oldToNew[triangleColors[f]] : 0;
    }
    activeSlotIndex = Math.max(0, Math.min(filamentSlots.length - 1, oldToNew[redirect[activeSlotIndex]] ?? 0));
    soloSlotIndex = -1;
    _permuteFlushMatrix(oldToNew);
    refreshSlotRgbFloats();
    renderFilamentGrid();
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    if (typeof commitHistory === 'function') commitHistory(false);
    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    showToast(isFr
        ? `🔗 ${mergedCount} bobine(s) similaire(s) (ΔE<12) fusionnée(s) ➔ ${filamentSlots.length} bobines !`
        : `🔗 Merged ${mergedCount} similar spool(s) (ΔE<12) ➔ ${filamentSlots.length} spools!`);
}

function checkAMSMaterialCompatibility() {
    const banner = document.getElementById('ams-material-compat-banner');
    if (!banner) return;
    const activeTypes = new Set();
    for (let i = 0; i < filamentSlots.length; i++) {
        const u = slotUsageStats[i];
        if (slotUsageStats.length > 0 && u && u.tris === 0) continue;
        const t = String(filamentSlots[i].type || 'PLA').toUpperCase();
        if (t.includes('TPU') || t.includes('FLEX')) activeTypes.add('TPU');
        else if (t.includes('ABS')) activeTypes.add('ABS');
        else if (t.includes('ASA')) activeTypes.add('ASA');
        else if (/\bPA\b|NYLON|PA6|PA12/.test(t)) activeTypes.add('PA');
        else if (t.includes('PETG')) activeTypes.add('PETG');
        else if (t.includes('PVA') || t.includes('SUPPORT')) activeTypes.add('SUPPORT');
        else activeTypes.add('PLA');
    }

    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    let msg = '', level = '';
    if (activeTypes.has('TPU')) {
        level = 'danger';
        msg = isFr
            ? '⚠️ TPU détecté : incompatible avec le chargeur Bambu AMS (utilisez la bobine externe).'
            : '⚠️ TPU detected: incompatible with Bambu AMS feeder (use external spool holder).';
    } else if (activeTypes.has('PLA') && (activeTypes.has('ABS') || activeTypes.has('ASA') || activeTypes.has('PA'))) {
        level = 'danger';
        msg = isFr
            ? '⚠️ Mélange PLA + ABS/ASA/PA incompatible (écart température buse/plateau > 40°C) !'
            : '⚠️ Incompatible mix: PLA + ABS/ASA/PA (>40°C nozzle/bed mismatch — will delaminate)!';
    } else if (activeTypes.has('PLA') && activeTypes.has('PETG')) {
        level = 'info';
        msg = isFr
            ? '💡 PLA + PETG : n\'adhèrent pas ensemble (idéal uniquement comme interface de support détachable).'
            : '💡 PLA + PETG do not bond (ideal only as breakaway support interface, not multi-color walls).';
    }

    if (!msg) {
        banner.style.display = 'none';
        return;
    }
    banner.style.display = 'block';
    banner.className = `ams-compat-banner ${level}`;
    banner.textContent = msg;
}

function addColorAsNewSlot(hex, name, skipHistory = false) {
    const clean = normalizeHex(hex, '#38BDF8');
    // Check if an almost identical color already exists
    const existingIdx = filamentSlots.findIndex(s => normalizeHex(s.color) === clean);
    if (existingIdx >= 0) {
        activeSlotIndex = existingIdx;
        renderFilamentGrid();
        return existingIdx;
    }
    if (filamentSlots.length >= 16) {
        if (!skipHistory) {
            showToast(currentLang === 'fr' ? "Maximum 16 bobines (4 AMS) atteint — couleur la plus proche utilisée." : "Maximum 16 slots (4 AMS) reached — matched closest slot.");
        }
        const c = hexToRgb(clean);
        return findClosestSlotPerceptual(c.r / 255, c.g / 255, c.b / 255);
    }
    const newId = filamentSlots.length + 1;
    filamentSlots.push({
        id: newId,
        name: name || `Color #${newId}`,
        color: clean,
        hex: clean,
        type: "PLA Basic"
    });
    refreshSlotRgbFloats();
    activeSlotIndex = filamentSlots.length - 1;
    renderFilamentGrid();
    if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    if (!skipHistory) {
        if (typeof commitHistory === 'function') commitHistory(false);
        if (typeof updateStats === 'function') updateStats();
        showToast(currentLang === 'fr' ? `Slot #${newId} (${clean}) ajouté à l'AMS !` : `Added Slot #${newId} (${clean}) to AMS!`);
    }
    return activeSlotIndex;
}

function _escPalHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

let _draggedSlotIdx = -1;

function renderFilamentGrid() {
    if (typeof updateMobileFilamentBar === 'function') updateMobileFilamentBar();
    const grid = document.getElementById('filament-grid');
    if (!grid) return;
    grid.innerHTML = '';
    filamentSlots.forEach((slot, index) => {
        const div = document.createElement('div');
        const isSolo = (soloSlotIndex === index);
        const isDimmed = (soloSlotIndex >= 0 && soloSlotIndex !== index);
        const isLocked = !!slot.locked;
        div.className = `filament-slot ${index === activeSlotIndex ? 'active' : ''} ${isSolo ? 'solo-active' : ''} ${isDimmed ? 'solo-dimmed' : ''} ${isLocked ? 'slot-locked' : ''}`;
        div.style.backgroundColor = slot.color;
        div.draggable = true;
        div.onclick = () => selectSlot(index);
        div.ondblclick = (e) => { e.stopPropagation(); openColorEditor(index); };

        // Drag-and-Drop AMS Slot Reordering
        div.ondragstart = (e) => {
            _draggedSlotIdx = index;
            div.classList.add('dragging');
            if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(index)); }
        };
        div.ondragend = () => {
            _draggedSlotIdx = -1;
            div.classList.remove('dragging');
            grid.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
        };
        div.ondragover = (e) => {
            e.preventDefault();
            if (_draggedSlotIdx >= 0 && _draggedSlotIdx !== index) div.classList.add('drag-over');
        };
        div.ondragleave = () => div.classList.remove('drag-over');
        div.ondrop = (e) => {
            e.preventDefault();
            div.classList.remove('drag-over');
            if (_draggedSlotIdx >= 0 && _draggedSlotIdx !== index) {
                moveSlot(_draggedSlotIdx, index);
            }
            _draggedSlotIdx = -1;
        };

        const dark = isColorDark(slot.color);
        const usage = slotUsageStats[index];
        const usageStr = (usage && usage.tris > 0)
            ? `${usage.grams.toFixed(1)}g (${usage.pct}%)`
            : '';

        // Bambu 4-Bank AMS Label: A1..A4, B1..B4, C1..C4, D1..D4
        const bankLabel = String.fromCharCode(65 + Math.floor(index / 4)) + ((index % 4) + 1);
        const safeSlotName = _escPalHtml(slot.name);
        div.innerHTML = `
            <span class="slot-number" style="color:${dark ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.82)'};text-shadow:${dark ? '0 1px 2px #000' : 'none'};" title="AMS ${bankLabel}">#${slot.id} <small style="opacity:0.75;font-size:0.65em;">${bankLabel}</small></span>
            <span class="slot-lock-badge ${isLocked ? 'active' : ''}" onclick="toggleSlotLock(${index}, event)" title="${currentLang === 'fr' ? (isLocked ? 'Déverrouiller ce slot' : 'Verrouiller ce slot (protéger)') : (isLocked ? 'Unlock slot' : 'Lock slot (protect from paint)')}"><i data-lucide="${isLocked ? 'lock' : 'unlock'}" style="width:9px;height:9px;"></i></span>
            <span class="slot-solo-badge ${isSolo ? 'active' : ''}" onclick="toggleSlotSolo(${index}, event)" title="${currentLang === 'fr' ? 'Isoler cette couleur (Solo)' : 'Solo / Isolate this color'}"><i data-lucide="${isSolo ? 'eye' : 'eye-off'}" style="width:10px;height:10px;"></i></span>
            <span class="slot-edit-badge" onclick="event.stopPropagation(); openColorEditor(${index})" title="${currentLang === 'fr' ? 'Modifier Couleur' : 'Edit Color'}"><i data-lucide="edit-2" style="width:10px;height:10px;"></i></span>
            <span class="slot-name" style="color:${dark ? '#fff' : '#0f172a'};text-shadow:${dark ? '0 1px 3px rgba(0,0,0,0.9)' : 'none'};">${safeSlotName}</span>
            ${usageStr ? `<span class="slot-usage-pill" style="color:${dark ? 'rgba(255,255,255,0.88)' : 'rgba(15,23,42,0.85)'};background:${dark ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.55)'};">${usageStr}</span>` : ''}
        `;
        grid.appendChild(div);
    });
    renderSlotUsageBar();
    checkAMSMaterialCompatibility();
    refreshIcons();
    populateSlotDropdowns();
}

function renderSlotUsageBar() {
    const bar = document.getElementById('filament-usage-summary');
    if (!bar) return;
    if (!slotUsageStats || slotUsageStats.length === 0) {
        bar.innerHTML = '';
        return;
    }
    const used = slotUsageStats
        .map((u, idx) => ({ ...u, idx, slot: filamentSlots[idx] }))
        .filter(u => u.slot && u.tris > 0);
    if (used.length === 0) {
        bar.innerHTML = '';
        return;
    }
    const totalG = used.reduce((acc, u) => acc + u.grams, 0);
    const totalCost = used.reduce((acc, u) => acc + u.costUsd, 0);
    const rawW = used.map(u => Math.max(2, u.pct));
    const sumW = rawW.reduce((a, b) => a + b, 0) || 100;
    bar.innerHTML = `
        <div class="usage-bar-track">
            ${used.map((u, i) => `<span style="width:${((rawW[i] / sumW) * 100).toFixed(2)}%;background:${_escPalHtml(u.slot.color)};" title="#${u.slot.id} ${_escPalHtml(u.slot.name)}: ${u.grams.toFixed(1)}g ($${u.costUsd.toFixed(2)})"></span>`).join('')}
        </div>
        <div class="usage-bar-meta">
            <span>${used.length} ${currentLang === 'fr' ? 'bobines actives' : 'active spools'}</span>
            <span>${totalG.toFixed(1)}g • ~$${totalCost.toFixed(2)}</span>
        </div>
    `;
}

function selectSlot(index) {
    if (index < 0 || index >= filamentSlots.length) return;
    activeSlotIndex = index;
    renderFilamentGrid();
    if (typeof activeTool !== 'undefined' && activeTool === 'eraser' && typeof selectTool === 'function') {
        selectTool('brush');
    }
    if (typeof drawPatternPreview === 'function') drawPatternPreview();
    if (typeof updateMobileFilamentBar === 'function') updateMobileFilamentBar();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
}

function addNewFilamentSlot() {
    if (filamentSlots.length >= 16) {
        showToast(currentLang === 'fr' ? "Maximum 16 bobines (4 AMS) supportées." : "Maximum 16 slots (4 AMS) supported.");
        return;
    }
    const newId = filamentSlots.length + 1;
    const defaultColors = ["#06B6D4", "#EAB308", "#EC4899", "#8B5CF6", "#14B8A6", "#F43F5E", "#64748B", "#D97706", "#3B82F6", "#A3E635", "#FB923C", "#E2E8F0"];
    const color = defaultColors[(newId - 5 + defaultColors.length) % defaultColors.length] || "#888888";
    filamentSlots.push({
        id: newId,
        name: `Color #${newId}`,
        color: color,
        hex: color,
        type: "PLA Basic"
    });
    refreshSlotRgbFloats();
    activeSlotIndex = filamentSlots.length - 1;
    renderFilamentGrid();
    if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    if (typeof commitHistory === 'function') commitHistory(false);
    if (typeof updateStats === 'function') updateStats();
    showToast(currentLang === 'fr' ? `Slot Filament #${newId} ajouté !` : `Filament Slot #${newId} added!`);
}

function removeActiveSlot() {
    if (filamentSlots.length <= 2) {
        showToast(currentLang === 'fr' ? "Au moins 2 slots sont requis." : "At least 2 filament slots required.");
        return;
    }
    const removedIdx = activeSlotIndex;
    const removedRgb = slotRgbFloats[removedIdx] ? slotRgbFloats[removedIdx].slice() : [0.5, 0.5, 0.5];
    if (soloSlotIndex === removedIdx) soloSlotIndex = -1;
    else if (soloSlotIndex > removedIdx) soloSlotIndex--;

    // Splice slot FIRST, refresh perceptual Lab table, then remap orphaned faces to nearest perceptual remaining slot!
    const oldLen = filamentSlots.length;
    filamentSlots.splice(removedIdx, 1);
    filamentSlots.forEach((s, idx) => s.id = idx + 1);
    refreshSlotRgbFloats();

    const fallbackSlot = findClosestSlotPerceptual(removedRgb[0], removedRgb[1], removedRgb[2]);
    if (typeof triangleColors !== 'undefined' && triangleColors) {
        for (let f = 0; f < triangleColors.length; f++) {
            const cur = triangleColors[f];
            if (cur === removedIdx) triangleColors[f] = fallbackSlot;
            else if (cur > removedIdx) triangleColors[f] = cur - 1;
        }
    }
    const oldToNew = new Array(oldLen).fill(-1);
    for (let i = 0; i < oldLen; i++) {
        if (i < removedIdx) oldToNew[i] = i;
        else if (i > removedIdx) oldToNew[i] = i - 1;
    }
    _permuteFlushMatrix(oldToNew);
    if (typeof loadedSpoolsIndices !== 'undefined' && loadedSpoolsIndices instanceof Set) loadedSpoolsIndices.clear();
    activeSlotIndex = Math.max(0, Math.min(filamentSlots.length - 1, removedIdx > 0 ? removedIdx - 1 : 0));
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
    renderFilamentGrid();
    if (typeof updateMobileFilamentBar === 'function') updateMobileFilamentBar();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    if (typeof markCbnDirty === 'function') markCbnDirty();
    if (typeof commitHistory === 'function') commitHistory(false);
    showToast(currentLang === 'fr' ? "Slot supprimé (faces réassignées à la couleur la plus proche)." : "Slot deleted (faces remapped to closest color).");
}

function _remapOutOfRangeSlotsPerceptual(oldRgbSnapshot) {
    if (typeof triangleColors === 'undefined' || !triangleColors) return;
    const newLen = filamentSlots.length;
    const remapCache = new Map();
    for (let f = 0; f < triangleColors.length; f++) {
        const s = triangleColors[f];
        if (s >= newLen) {
            let mapped = remapCache.get(s);
            if (mapped === undefined) {
                const rgb = oldRgbSnapshot[s];
                mapped = (rgb && typeof findClosestSlotPerceptual === 'function')
                    ? findClosestSlotPerceptual(rgb[0], rgb[1], rgb[2])
                    : (s % newLen);
                remapCache.set(s, mapped);
            }
            triangleColors[f] = mapped;
        }
    }
}

function applyPresetPalette(type) {
    soloSlotIndex = -1;
    if (typeof flushMatrixMap !== 'undefined') flushMatrixMap = new Map();
    const oldRgb = slotRgbFloats.map(v => v ? v.slice() : [0.5, 0.5, 0.5]);
    if (type === 'studio4') {
        filamentSlots = [
            { id: 1, name: "Jade White", color: "#F8FAFC", hex: "#F8FAFC", type: "PLA Basic" },
            { id: 2, name: "Flame Red", color: "#AD002B", hex: "#AD002B", type: "PLA Basic" },
            { id: 3, name: "Carbon Black", color: "#111827", hex: "#111827", type: "PLA Basic" },
            { id: 4, name: "Emerald Green", color: "#10B981", hex: "#10B981", type: "PLA Basic" }
        ];
    } else if (type === 'studio8') {
        filamentSlots = [
            { id: 1, name: "Jade White", color: "#F8FAFC", hex: "#F8FAFC", type: "PLA Basic" },
            { id: 2, name: "Flame Red", color: "#AD002B", hex: "#AD002B", type: "PLA Basic" },
            { id: 3, name: "Carbon Black", color: "#111827", hex: "#111827", type: "PLA Basic" },
            { id: 4, name: "Emerald Green", color: "#10B981", hex: "#10B981", type: "PLA Basic" },
            { id: 5, name: "Vibrant Orange", color: "#FF6A13", hex: "#FF6A13", type: "PLA Basic" },
            { id: 6, name: "Cobalt Blue", color: "#0047BB", hex: "#0047BB", type: "PLA Basic" },
            { id: 7, name: "Solar Yellow", color: "#FFD100", hex: "#FFD100", type: "PLA Basic" },
            { id: 8, name: "Imperial Gold", color: "#D4AF37", hex: "#D4AF37", type: "PLA Silk" }
        ];
    } else if (type === 'cyberpunk') {
        filamentSlots = [
            { id: 1, name: "Neon Cyan", color: "#06B6D4", hex: "#06B6D4", type: "PLA Basic" },
            { id: 2, name: "Hot Magenta", color: "#EC4899", hex: "#EC4899", type: "PLA Basic" },
            { id: 3, name: "Laser Yellow", color: "#EAB308", hex: "#EAB308", type: "PLA Basic" },
            { id: 4, name: "Deep Violet", color: "#581C87", hex: "#581C87", type: "PLA Basic" }
        ];
    } else if (type === 'earth') {
        filamentSlots = [
            { id: 1, name: "Birch Wood", color: "#D7C4A3", hex: "#D7C4A3", type: "PLA Basic" },
            { id: 2, name: "Forest Olive", color: "#556B2F", hex: "#556B2F", type: "PLA Basic" },
            { id: 3, name: "Terracotta", color: "#C86446", hex: "#C86446", type: "PLA Basic" },
            { id: 4, name: "Walnut Dark", color: "#3D2314", hex: "#3D2314", type: "PLA Basic" }
        ];
    } else if (type === 'pastel') {
        filamentSlots = [
            { id: 1, name: "Baby Pink", color: "#FBCFE8", hex: "#FBCFE8", type: "PLA Matte" },
            { id: 2, name: "Pastel Mint", color: "#A7F3D0", hex: "#A7F3D0", type: "PLA Matte" },
            { id: 3, name: "Sky Blue", color: "#BAE6FD", hex: "#BAE6FD", type: "PLA Matte" },
            { id: 4, name: "Lavender", color: "#E9D5FF", hex: "#E9D5FF", type: "PLA Matte" }
        ];
    }
    refreshSlotRgbFloats();
    _remapOutOfRangeSlotsPerceptual(oldRgb);
    activeSlotIndex = 0;
    renderFilamentGrid();
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
    if (typeof applyActivePBRMaterialToMesh === 'function') applyActivePBRMaterialToMesh();
    if (typeof updateMobileFilamentBar === 'function') updateMobileFilamentBar();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    if (typeof markCbnDirty === 'function') markCbnDirty();
    if (typeof commitHistory === 'function') commitHistory(false);
    showToast(currentLang === 'fr' ? "Palette prédéfinie appliquée !" : "Preset palette applied!");
}

// Perceptual CIELAB K-Means++ palette extractor from image (sorted by dominance & deduplicated, up to 16 AMS slots!)
function extractPaletteFromImage(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 120; canvas.height = 120;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, 120, 120);
            const data = ctx.getImageData(0, 0, 120, 120).data;

            const samples = [];
            for (let i = 0; i < data.length; i += 16) {
                if (data[i + 3] < 64) continue;
                const r = data[i], g = data[i + 1], b = data[i + 2];
                const lab = srgb01ToLab(r / 255, g / 255, b / 255);
                samples.push([r, g, b, lab[0], lab[1], lab[2]]);
            }
            if (samples.length < 4) {
                showToast(currentLang === 'fr' ? "Image vide ou transparente." : "Image is empty or transparent.");
                return;
            }

            const kCount = Math.min(16, Math.max(4, filamentSlots.length));
            const centers = [samples[0].slice()];
            while (centers.length < kCount) {
                let farthest = samples[0], maxDist = -1;
                for (let s = 0; s < samples.length; s += 3) {
                    let minC = Infinity;
                    for (let c = 0; c < centers.length; c++) {
                        const d = (samples[s][3] - centers[c][3]) ** 2 + (samples[s][4] - centers[c][4]) ** 2 + (samples[s][5] - centers[c][5]) ** 2;
                        if (d < minC) minC = d;
                    }
                    if (minC > maxDist) { maxDist = minC; farthest = samples[s]; }
                }
                centers.push(farthest.slice());
            }

            let clusterSizes = new Array(kCount).fill(0);
            for (let iter = 0; iter < 6; iter++) {
                const sums = Array.from({ length: kCount }, () => [0, 0, 0, 0]);
                for (let s = 0; s < samples.length; s++) {
                    const p = samples[s];
                    let minD = Infinity, bestC = 0;
                    for (let c = 0; c < kCount; c++) {
                        const d = (p[3] - centers[c][3]) ** 2 + (p[4] - centers[c][4]) ** 2 + (p[5] - centers[c][5]) ** 2;
                        if (d < minD) { minD = d; bestC = c; }
                    }
                    sums[bestC][0] += p[0]; sums[bestC][1] += p[1]; sums[bestC][2] += p[2]; sums[bestC][3]++;
                }
                for (let c = 0; c < kCount; c++) {
                    clusterSizes[c] = sums[c][3];
                    if (sums[c][3] > 0) {
                        const nr = Math.round(sums[c][0] / sums[c][3]);
                        const ng = Math.round(sums[c][1] / sums[c][3]);
                        const nb = Math.round(sums[c][2] / sums[c][3]);
                        const nLab = srgb01ToLab(nr / 255, ng / 255, nb / 255);
                        centers[c] = [nr, ng, nb, nLab[0], nLab[1], nLab[2]];
                    }
                }
            }

            // Sort by pixel dominance descending & deduplicate near-identical clusters (ΔE < 8)
            const ranked = centers.map((c, idx) => ({ c, cnt: clusterSizes[idx] })).filter(x => x.cnt > 0).sort((a, b) => b.cnt - a.cnt);
            const deduped = [];
            for (const item of ranked) {
                const tooClose = deduped.some(ex => {
                    const dSq = (ex.c[3] - item.c[3]) ** 2 + (ex.c[4] - item.c[4]) ** 2 + (ex.c[5] - item.c[5]) ** 2;
                    return dSq < 64;
                });
                if (!tooClose || deduped.length < 2) deduped.push(item);
            }

            soloSlotIndex = -1;
            if (typeof flushMatrixMap !== 'undefined') flushMatrixMap = new Map();
            const oldRgb = slotRgbFloats.map(v => v ? v.slice() : [0.5, 0.5, 0.5]);
            filamentSlots = deduped.map((item, idx) => {
                const hex = rgbToHex(item.c[0], item.c[1], item.c[2]);
                return { id: idx + 1, name: `Extracted #${idx + 1}`, color: hex, hex: hex, type: "PLA Basic" };
            });
            refreshSlotRgbFloats();
            _remapOutOfRangeSlotsPerceptual(oldRgb);
            activeSlotIndex = 0;
            renderFilamentGrid();
            if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
            if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
            if (typeof updateMobileFilamentBar === 'function') updateMobileFilamentBar();
            if (typeof updateContextToolbar === 'function') updateContextToolbar();
            if (typeof markCbnDirty === 'function') markCbnDirty();
            if (typeof commitHistory === 'function') commitHistory(false);
            showToast(currentLang === 'fr' ? `Palette perceptuelle extraite (${filamentSlots.length} bobines) !` : `Perceptual palette extracted (${filamentSlots.length} spools)!`);
        };
        img.onerror = () => {
            showToast(currentLang === 'fr' ? "Format d'image invalide." : "Invalid image file.");
        };
        img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
}

function populateSlotDropdowns() {
    const selects = [
        'relief-base-slot', 'relief-emboss-slot', 'cavity-slot-select', 'ao-wash-slot-select',
        'swap-slot-a', 'swap-slot-b', 'text-color-slot', 'stencil-color-slot',
        'height-bottom-slot', 'height-top-slot',
        'qr-fg-slot', 'qr-bg-slot', 'batch-color-slot', 'pattern-target-slot',
        'airbrush-grad-slot-a', 'airbrush-grad-slot-b', 'paint-target-only-slot'
    ];
    let darkestIdx = 0, lowestLum = Infinity;
    for (let i = 0; i < filamentSlots.length; i++) {
        const lum = getSlotLuminance01(i);
        if (lum < lowestLum) { lowestLum = lum; darkestIdx = i; }
    }

    selects.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const prevVal = el.value;
        el.innerHTML = '';
        if (id === 'pattern-target-slot') {
            const anyOpt = document.createElement('option');
            anyOpt.value = 'all';
            anyOpt.textContent = (typeof currentLang !== 'undefined' && currentLang === 'fr') ? 'Toutes les surfaces' : 'All Surfaces';
            el.appendChild(anyOpt);
        } else if (id === 'paint-target-only-slot') {
            const anyOpt = document.createElement('option');
            anyOpt.value = '-1';
            anyOpt.textContent = (typeof currentLang !== 'undefined' && currentLang === 'fr') ? 'Peindre partout (tous slots)' : 'Paint Everywhere (all slots)';
            el.appendChild(anyOpt);
        }
        filamentSlots.forEach((slot, idx) => {
            const opt = document.createElement('option');
            opt.value = idx;
            opt.textContent = `#${slot.id} - ${slot.name} (${slot.color})`;
            el.appendChild(opt);
        });
        const prevNum = parseInt(prevVal, 10);
        if (id === 'pattern-target-slot' && prevVal === 'all') {
            el.value = 'all';
        } else if (id === 'paint-target-only-slot') {
            el.value = (typeof paintTargetOnlySlot === 'number' && paintTargetOnlySlot >= 0 && paintTargetOnlySlot < filamentSlots.length)
                ? String(paintTargetOnlySlot) : '-1';
        } else if (prevVal !== '' && !isNaN(prevNum) && prevNum >= 0 && prevNum < filamentSlots.length) {
            el.value = prevNum;
        } else if (id === 'relief-base-slot' || id === 'height-bottom-slot' || id === 'qr-bg-slot' || id === 'airbrush-grad-slot-a') el.value = 0;
        else if (id === 'relief-emboss-slot' || id === 'height-top-slot' || id === 'airbrush-grad-slot-b') el.value = Math.min(1, filamentSlots.length - 1);
        else if (id === 'cavity-slot-select' || id === 'ao-wash-slot-select') el.value = darkestIdx;
        else if (id === 'qr-fg-slot') el.value = Math.min(2, filamentSlots.length - 1);
        else if (id === 'swap-slot-b') el.value = Math.min(1, filamentSlots.length - 1);
        else if (id === 'text-color-slot' || id === 'batch-color-slot' || id === 'stencil-color-slot') el.value = Math.min(activeSlotIndex, filamentSlots.length - 1);
        else if (id === 'pattern-target-slot') el.value = 'all';
    });
}

// ==========================================
// 🎨 TRUE HSV IN-APP COLOR PICKER ENGINE (FIXED!)
// ==========================================
let editingSlotIndex = 1;
let pickerHue = 0;
let pickerSat = 1;
let pickerVal = 1;
let spectrumListenersInitialized = false;

function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    const s = max === 0 ? 0 : d / max;
    const v = max;
    if (d !== 0) {
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
    }
    return { h: h * 360, s, v };
}

function hsvToHex(h, s, v) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(1, s));
    v = Math.max(0, Math.min(1, v));
    const i = Math.floor(h / 60) % 6;
    const f = h / 60 - Math.floor(h / 60);
    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t = v * (1 - (1 - f) * s);
    let r = 0, g = 0, b = 0;
    switch (i) {
        case 0: r = v; g = t; b = p; break;
        case 1: r = q; g = v; b = p; break;
        case 2: r = p; g = v; b = t; break;
        case 3: r = p; g = q; b = v; break;
        case 4: r = t; g = p; b = v; break;
        case 5: r = v; g = p; b = q; break;
    }
    return rgbToHex(r * 255, g * 255, b * 255);
}

function openColorEditor(slotIdx) {
    editingSlotIndex = slotIdx !== undefined ? slotIdx : activeSlotIndex;
    const slot = filamentSlots[editingSlotIndex];
    if (!slot) return;

    setupSpectrumInteractions();

    const titleEl = document.getElementById('color-editor-title');
    if (titleEl) titleEl.innerText = `${translations[currentLang].btnEditColor} Slot #${slot.id} (${slot.name})`;
    document.getElementById('modal-slot-name').value = slot.name;
    const typeSel = document.getElementById('modal-slot-type');
    const slotType = slot.type || "PLA Basic";
    if (typeSel) {
        // Dynamically preserve custom/Spool-Rack material types (e.g. "PLA Metallic", "PLA Marble", "PETG Translucent")
        const hasOpt = Array.from(typeSel.options).some(o => o.value === slotType);
        if (!hasOpt) {
            const dynOpt = document.createElement('option');
            dynOpt.value = slotType;
            dynOpt.textContent = slotType;
            typeSel.appendChild(dynOpt);
        }
        typeSel.value = slotType;
    }

    setPickerFromHex(slot.color);
    drawSpectrum();
    switchCatalogTab('studio-pla');
    document.getElementById('color-editor-modal').style.display = 'flex';
}

function closeColorEditor() {
    const m = document.getElementById('color-editor-modal');
    if (m) m.style.display = '';
    if (colorUpdateRaf) cancelAnimationFrame(colorUpdateRaf);
    // Rollback live preview if user clicked Cancel!
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
}

function applyColorEditor() {
    const rawHex = document.getElementById('modal-hex-input').value.trim();
    const fallback = filamentSlots[editingSlotIndex] ? filamentSlots[editingSlotIndex].color : '#FFFFFF';
    const hex = normalizeHex(rawHex, fallback);
    const name = document.getElementById('modal-slot-name').value.trim() || hex;
    const type = document.getElementById('modal-slot-type').value || filamentSlots[editingSlotIndex].type || 'PLA Basic';

    const prevHex = filamentSlots[editingSlotIndex].color;
    filamentSlots[editingSlotIndex].color = hex;
    filamentSlots[editingSlotIndex].hex = hex;
    filamentSlots[editingSlotIndex].name = name;
    filamentSlots[editingSlotIndex].type = type;
    if (prevHex !== hex) {
        delete filamentSlots[editingSlotIndex].brand;
        delete filamentSlots[editingSlotIndex].td;
        // Clear stale custom flush entries touching this slot since its optical color changed
        if (typeof flushMatrixMap !== 'undefined' && flushMatrixMap instanceof Map) {
            for (const key of Array.from(flushMatrixMap.keys())) {
                const parts = key.split('_');
                if (parseInt(parts[0], 10) === editingSlotIndex || parseInt(parts[1], 10) === editingSlotIndex) {
                    flushMatrixMap.delete(key);
                }
            }
        }
    }

    refreshSlotRgbFloats();
    renderFilamentGrid();
    updateSingleSlotColor(editingSlotIndex);
    if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
    if (typeof applyActivePBRMaterialToMesh === 'function') applyActivePBRMaterialToMesh();
    if (typeof markCbnDirty === 'function') markCbnDirty();
    if (typeof updateStats === 'function') updateStats();
    if (typeof updateMobileFilamentBar === 'function') updateMobileFilamentBar();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    if (typeof commitHistory === 'function') commitHistory(false);
    const cm = document.getElementById('color-editor-modal');
    if (cm) cm.style.display = '';
    showToast(`Slot #${filamentSlots[editingSlotIndex].id}: ${name}`);
}

function switchCatalogTab(tab) {
    document.querySelectorAll('.cat-tab-btn').forEach(b => b.classList.remove('active'));
    const btn = document.getElementById('tab-' + tab);
    if (btn) btn.classList.add('active');

    const grid = document.getElementById('catalog-swatches-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const tabTypeMap = {
        'studio-pla': 'PLA Basic',
        'studio-matte': 'PLA Matte',
        'studio-silk': 'PLA Silk',
        'studio-pro': 'PLA Basic'
    };
    const swatches = filamentCatalogs[tab] || [];
    swatches.forEach(s => {
        const chip = document.createElement('div');
        chip.className = 'swatch-chip';
        chip.style.backgroundColor = s.hex;
        chip.title = `${s.name} (${s.hex})`;
        chip.onclick = () => {
            setPickerFromHex(s.hex);
            document.getElementById('modal-slot-name').value = s.name;
            const typeSel = document.getElementById('modal-slot-type');
            if (typeSel && tabTypeMap[tab]) typeSel.value = tabTypeMap[tab];
            updateSingleSlotColorLive(editingSlotIndex, s.hex);
        };
        grid.appendChild(chip);
    });
}

function setPickerFromHex(hex) {
    const clean = normalizeHex(hex, '#FFFFFF');
    const rgb = hexToRgb(clean);
    const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
    // Keep previous hue if color is greyscale (saturation 0)
    if (hsv.s > 0.001) pickerHue = hsv.h;
    pickerSat = hsv.s;
    pickerVal = hsv.v;
    const hueSlider = document.getElementById('color-hue-slider');
    if (hueSlider) hueSlider.value = pickerHue;
    updateModalColorInputs(clean, rgb.r, rgb.g, rgb.b);
    drawSpectrum();
}

function drawSpectrum() {
    const canvas = document.getElementById('color-spectrum-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;

    ctx.fillStyle = `hsl(${pickerHue}, 100%, 50%)`;
    ctx.fillRect(0, 0, w, h);

    const whiteGrad = ctx.createLinearGradient(0, 0, w, 0);
    whiteGrad.addColorStop(0, 'rgba(255,255,255,1)');
    whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(0, 0, w, h);

    const blackGrad = ctx.createLinearGradient(0, 0, 0, h);
    blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
    blackGrad.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = blackGrad;
    ctx.fillRect(0, 0, w, h);

    const cursor = document.getElementById('color-wheel-cursor');
    if (cursor) {
        cursor.style.left = `${Math.max(0, Math.min(100, pickerSat * 100))}%`;
        cursor.style.top = `${Math.max(0, Math.min(100, (1 - pickerVal) * 100))}%`;
    }
}

function setupSpectrumInteractions() {
    if (spectrumListenersInitialized) return;
    const wrapper = document.getElementById('color-spectrum-wrapper');
    if (!wrapper) return;
    spectrumListenersInitialized = true;
    let isDragging = false;

    function handlePos(e) {
        const rect = wrapper.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
        const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
        pickerSat = x / rect.width;
        pickerVal = 1 - (y / rect.height);

        const hex = hsvToHex(pickerHue, pickerSat, pickerVal);
        const rgb = hexToRgb(hex);
        updateModalColorInputs(hex, rgb.r, rgb.g, rgb.b);
        drawSpectrum();
        updateSingleSlotColorLive(editingSlotIndex, hex);
    }

    wrapper.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        isDragging = true;
        try { wrapper.setPointerCapture(e.pointerId); } catch (_) {}
        handlePos(e);
    });
    wrapper.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        e.preventDefault();
        handlePos(e);
    });
    const endDrag = () => { isDragging = false; };
    wrapper.addEventListener('pointerup', endDrag);
    wrapper.addEventListener('pointercancel', endDrag);
    window.addEventListener('pointerup', endDrag);
}

function onHueSliderInput(val) {
    pickerHue = parseFloat(val) || 0;
    const hex = hsvToHex(pickerHue, pickerSat, pickerVal);
    const rgb = hexToRgb(hex);
    updateModalColorInputs(hex, rgb.r, rgb.g, rgb.b);
    drawSpectrum();
    updateSingleSlotColorLive(editingSlotIndex, hex);
}

function onHexTextInput(val) {
    const trimmed = val.trim();
    const withHash = trimmed.startsWith('#') ? trimmed : ('#' + trimmed);
    if (/^#[0-9A-Fa-f]{6}$/.test(withHash)) {
        const rgb = hexToRgb(withHash);
        const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
        if (hsv.s > 0.001) pickerHue = hsv.h;
        pickerSat = hsv.s;
        pickerVal = hsv.v;
        const hueSlider = document.getElementById('color-hue-slider');
        if (hueSlider) hueSlider.value = pickerHue;
        updateModalColorInputs(withHash, rgb.r, rgb.g, rgb.b, 'modal-hex-input');
        drawSpectrum();
        updateSingleSlotColorLive(editingSlotIndex, withHash);
    }
}

function onRgbNumberInput() {
    const r = Math.max(0, Math.min(255, parseInt(document.getElementById('modal-r-input').value, 10) || 0));
    const g = Math.max(0, Math.min(255, parseInt(document.getElementById('modal-g-input').value, 10) || 0));
    const b = Math.max(0, Math.min(255, parseInt(document.getElementById('modal-b-input').value, 10) || 0));
    const hex = rgbToHex(r, g, b);
    const hsv = rgbToHsv(r, g, b);
    if (hsv.s > 0.001) pickerHue = hsv.h;
    pickerSat = hsv.s;
    pickerVal = hsv.v;
    const hueSlider = document.getElementById('color-hue-slider');
    if (hueSlider) hueSlider.value = pickerHue;
    const activeId = document.activeElement ? document.activeElement.id : '';
    updateModalColorInputs(hex, r, g, b, activeId);
    drawSpectrum();
    updateSingleSlotColorLive(editingSlotIndex, hex);
}

function updateModalColorInputs(hex, r, g, b, skipInputId = '') {
    const sw = document.getElementById('modal-swatch-current');
    if (sw) sw.style.backgroundColor = hex;
    if (skipInputId !== 'modal-hex-input') {
        const el = document.getElementById('modal-hex-input');
        if (el) el.value = hex.toUpperCase();
    }
    if (skipInputId !== 'modal-r-input') {
        const el = document.getElementById('modal-r-input');
        if (el) el.value = Math.round(r);
    }
    if (skipInputId !== 'modal-g-input') {
        const el = document.getElementById('modal-g-input');
        if (el) el.value = Math.round(g);
    }
    if (skipInputId !== 'modal-b-input') {
        const el = document.getElementById('modal-b-input');
        if (el) el.value = Math.round(b);
    }
}

async function pickColorFromScreen() {
    if ('EyeDropper' in window) {
        try {
            const dropper = new EyeDropper();
            const result = await dropper.open();
            if (result && result.sRGBHex) {
                setPickerFromHex(result.sRGBHex);
                updateSingleSlotColorLive(editingSlotIndex, result.sRGBHex);
            }
        } catch (_) {}
    } else {
        showToast(currentLang === 'fr' ? "Pipette d'écran non supportée par ce navigateur." : "Screen eyedropper is not supported in this browser.");
    }
}

let colorUpdateRaf = null;
function updateSingleSlotColorLive(slotIdx, newHex) {
    if (colorUpdateRaf) cancelAnimationFrame(colorUpdateRaf);
    colorUpdateRaf = requestAnimationFrame(() => {
        if (!currentMesh || !triangleColors) return;
        const m = document.getElementById('color-editor-modal');
        if (m && m.style.display !== 'flex') return;
        if (typeof isShowingPurgeHeatmap !== 'undefined' && isShowingPurgeHeatmap) return;
        if (typeof soloSlotIndex === 'number' && soloSlotIndex >= 0 && soloSlotIndex !== slotIdx) return;
        const rgb = hexToRgb(newHex);
        const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
        const geom = currentMesh.geometry;
        const colorAttr = geom.attributes.color;
        if (!colorAttr) return;
        const colArr = colorAttr.array;
        const faceCount = triangleColors.length;

        for (let f = 0; f < faceCount; f++) {
            if (triangleColors[f] === slotIdx) {
                const base = f * 9;
                colArr[base] = r; colArr[base + 1] = g; colArr[base + 2] = b;
                colArr[base + 3] = r; colArr[base + 4] = g; colArr[base + 5] = b;
                colArr[base + 6] = r; colArr[base + 7] = g; colArr[base + 8] = b;
            }
        }
        colorAttr.needsUpdate = true;
        if (typeof window.requestRender === 'function') window.requestRender();
    });
}

function updateSingleSlotColor(slotIdx) {
    if (!currentMesh || !triangleColors) return;
    if (typeof isShowingPurgeHeatmap !== 'undefined' && isShowingPurgeHeatmap) return;
    if (typeof soloSlotIndex === 'number' && soloSlotIndex >= 0 && soloSlotIndex !== slotIdx) return;
    const rgb = slotRgbFloats[slotIdx];
    if (!rgb) return;
    const geom = currentMesh.geometry;
    const colorAttr = geom.attributes.color;
    if (!colorAttr) return;
    const colArr = colorAttr.array;
    const faceCount = triangleColors.length;

    for (let f = 0; f < faceCount; f++) {
        if (triangleColors[f] === slotIdx) {
            const base = f * 9;
            colArr[base] = rgb[0]; colArr[base + 1] = rgb[1]; colArr[base + 2] = rgb[2];
            colArr[base + 3] = rgb[0]; colArr[base + 4] = rgb[1]; colArr[base + 5] = rgb[2];
            colArr[base + 6] = rgb[0]; colArr[base + 7] = rgb[1]; colArr[base + 8] = rgb[2];
        }
    }
    colorAttr.needsUpdate = true;
    if (typeof window.requestRender === 'function') window.requestRender();
}

function openSwapModal() {
    populateSlotDropdowns();
    document.getElementById('swap-modal').style.display = 'flex';
}

function closeSwapModal() {
    const m = document.getElementById('swap-modal');
    if (m) m.style.display = '';
}

function executeSwapSlots() {
    if (!triangleColors) return;
    const slotA = parseInt(document.getElementById('swap-slot-a').value, 10);
    const slotB = parseInt(document.getElementById('swap-slot-b').value, 10);
    if (isNaN(slotA) || isNaN(slotB) || slotA === slotB) return;

    if (typeof _clearActiveOverlaysForPaint === 'function') _clearActiveOverlaysForPaint();
    for (let f = 0; f < triangleColors.length; f++) {
        if (triangleColors[f] === slotA) triangleColors[f] = slotB;
        else if (triangleColors[f] === slotB) triangleColors[f] = slotA;
    }
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
    if (typeof markCbnDirty === 'function') markCbnDirty();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    if (typeof commitHistory === 'function') commitHistory(false);
    closeSwapModal();
    showToast(`Slots #${slotA + 1} ⇄ #${slotB + 1}`);
}

function executeReplaceSlot() {
    if (!triangleColors) return;
    const slotA = parseInt(document.getElementById('swap-slot-a').value, 10);
    const slotB = parseInt(document.getElementById('swap-slot-b').value, 10);
    if (isNaN(slotA) || isNaN(slotB) || slotA === slotB) return;

    if (typeof _clearActiveOverlaysForPaint === 'function') _clearActiveOverlaysForPaint();
    for (let f = 0; f < triangleColors.length; f++) {
        if (triangleColors[f] === slotA) triangleColors[f] = slotB;
    }
    if (typeof updateMeshVisualColors === 'function') updateMeshVisualColors();
    if (typeof updatePerSlotPBRBuffer === 'function') updatePerSlotPBRBuffer();
    if (typeof markCbnDirty === 'function') markCbnDirty();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    if (typeof commitHistory === 'function') commitHistory(false);
    closeSwapModal();
    showToast(`Slot #${slotA + 1} ➔ #${slotB + 1}`);
}
