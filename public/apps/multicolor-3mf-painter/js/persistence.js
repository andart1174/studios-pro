// ==========================================
// INDEXEDDB AUTO-SAVE & STUDIOS-PRO LICENSE / PAYWALL BRIDGE
// ==========================================

const PAINTER_DB_NAME = 'studiosPro3MFPainterDB';
const PAINTER_STORE_NAME = 'autosave';
const PAINTER_SAVE_KEY = 'latest_session';
const PAINTER_GEO_KEY = 'latest_geo';
let autoSaveTimer = null;
let autoSaveDirty = false;
let lastSavedGeoGen = -1;
let currentModelTitle = 'StudiosPro Model';
let _cachedPainterDB = null;
let _saveInFlight = false;
let _quotaWarned = false;
let _lastSavedBannerMeta = null;

function markProjectDirty(modelTitle) {
    if (modelTitle) currentModelTitle = modelTitle;
    autoSaveDirty = true;
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => {
        if (autoSaveDirty) saveProjectToIndexedDB(true);
    }, 3500);
}

function openPainterDB() {
    if (_cachedPainterDB) {
        try {
            if (_cachedPainterDB.objectStoreNames.contains(PAINTER_STORE_NAME)) {
                return Promise.resolve(_cachedPainterDB);
            }
        } catch (_) {
            _cachedPainterDB = null;
        }
    }
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB unavailable'));
            return;
        }
        const req = indexedDB.open(PAINTER_DB_NAME, 1);
        req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(PAINTER_STORE_NAME)) {
                db.createObjectStore(PAINTER_STORE_NAME);
            }
        };
        req.onsuccess = (e) => {
            const db = e.target.result;
            db.onclose = () => { if (_cachedPainterDB === db) _cachedPainterDB = null; };
            db.onversionchange = () => { try { db.close(); } catch (_) {} _cachedPainterDB = null; };
            _cachedPainterDB = db;
            resolve(db);
        };
        req.onerror = (e) => reject(e.target.error);
    });
}

function serializeFlushMatrixMap() {
    if (typeof flushMatrixMap === 'undefined' || !flushMatrixMap) return {};
    if (flushMatrixMap instanceof Map) {
        const obj = {};
        flushMatrixMap.forEach((v, k) => {
            if (typeof v === 'number' && Number.isFinite(v)) obj[String(k)] = v;
        });
        return obj;
    }
    if (typeof flushMatrixMap === 'object') return { ...flushMatrixMap };
    return {};
}

function restoreFlushMatrixMap(raw) {
    if (typeof flushMatrixMap === 'undefined') return;
    const nextMap = new Map();
    if (raw instanceof Map) {
        raw.forEach((v, k) => {
            if (typeof v === 'number' && Number.isFinite(v)) nextMap.set(String(k), v);
        });
    } else if (raw && typeof raw === 'object') {
        Object.entries(raw).forEach(([k, v]) => {
            const num = Number(v);
            if (Number.isFinite(num) && num >= 0) nextMap.set(String(k), num);
        });
    }
    flushMatrixMap = nextMap;
}

function formatRelativeTimeAgo(savedAtMs, isFr) {
    const diffSec = Math.max(0, Math.floor((Date.now() - (savedAtMs || Date.now())) / 1000));
    if (diffSec < 60) return isFr ? "à l'instant" : 'just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return isFr ? `il y a ${diffMin} min` : `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return isFr ? `il y a ${diffHr} h` : `${diffHr}h ago`;
    const diffDays = Math.floor(diffHr / 24);
    return isFr ? `il y a ${diffDays} j` : `${diffDays}d ago`;
}

async function saveProjectToIndexedDB(silent = false) {
    if (_saveInFlight) return false;
    if (!currentMesh || !currentMesh.geometry || !triangleColors) return false;
    const posAttr = currentMesh.geometry.attributes.position;
    if (!posAttr || posAttr.count === 0) return false;

    // Avoid wasting IDB quota on gigantic >800k tri meshes
    if (triangleColors.length > 800000) return false;

    _saveInFlight = true;
    try {
        const db = await openPainterDB();
        const curGen = (typeof currentGeoGen === 'number') ? currentGeoGen : 0;
        const needGeoWrite = (curGen !== lastSavedGeoGen);

        const v4State = {
            flushMatrixMap: serializeFlushMatrixMap(),
            flushMultiplier: typeof flushMultiplier === 'number' ? flushMultiplier : 1.0,
            flushIntoInfill: typeof flushIntoInfill === 'boolean' ? flushIntoInfill : false,
            activePrintBedId: typeof activePrintBedId === 'string' ? activePrintBedId : 'bambu_x1c',
            multiCopyCount: typeof multiCopyCount === 'number' ? multiCopyCount : 1,
            activePBRFinish: typeof activePBRFinish === 'string' ? activePBRFinish : 'auto'
        };

        const payload = {
            version: 5,
            savedAt: Date.now(),
            hasUserEdits: true,
            isCustomModel: typeof isCustomUploadedModel !== 'undefined' ? !!isCustomUploadedModel : false,
            modelTitle: currentModelTitle,
            geoGen: curGen,
            triCount: triangleColors.length,
            triangleColors: new Uint8Array(triangleColors),
            filamentSlots: filamentSlots.map(s => ({
                id: s.id,
                color: s.color,
                hex: s.color,
                name: String(s.name || '').slice(0, 40),
                type: s.type || 'PLA Basic',
                brand: s.brand || 'Generic',
                td: typeof s.td === 'number' ? s.td : undefined,
                visible: s.visible !== false,
                locked: !!s.locked
            })),
            activeSlotIndex: typeof activeSlotIndex === 'number' ? activeSlotIndex : 0,
            cameraPos: camera ? [camera.position.x, camera.position.y, camera.position.z] : null,
            cameraTarget: controls ? [controls.target.x, controls.target.y, controls.target.z] : null,
            v4State
        };

        await new Promise((resolve, reject) => {
            const tx = db.transaction(PAINTER_STORE_NAME, 'readwrite');
            const store = tx.objectStore(PAINTER_STORE_NAME);
            if (needGeoWrite) {
                store.put({
                    geoGen: curGen,
                    triCount: triangleColors.length,
                    positions: new Float32Array(posAttr.array)
                }, PAINTER_GEO_KEY);
            }
            store.put(payload, PAINTER_SAVE_KEY);
            tx.oncomplete = () => resolve(true);
            tx.onerror = (e) => reject(e.target.error || new Error('IDB write error'));
            tx.onabort = (e) => reject(e.target.error || new Error('IDB write aborted'));
        });

        lastSavedGeoGen = curGen;
        autoSaveDirty = false;
        _quotaWarned = false;
        updateSaveIndicator(payload.savedAt);
        if (!silent && typeof showToast === 'function') {
            showToast(t('projectSaved', 'Project saved to browser storage!'));
        }
        return true;
    } catch (err) {
        console.warn('AutoSave warning:', err);
        if (err && (err.name === 'QuotaExceededError' || String(err.message || '').includes('quota'))) {
            autoSaveDirty = false; // Stop hammering IDB every 3.5s on quota exceeded
            if ((!silent || !_quotaWarned) && typeof showToast === 'function') {
                _quotaWarned = true;
                const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
                showToast(isFr
                    ? 'Stockage navigateur plein — utilisez "Sauvegarder .sp3mf" à la place.'
                    : 'Browser storage full — use "Save .sp3mf" file instead.');
            }
        } else if (!silent && typeof showToast === 'function') {
            const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
            showToast(isFr
                ? 'Erreur de sauvegarde navigateur — utilisez ".sp3mf".'
                : 'Browser storage error — use "Save .sp3mf" file.');
        }
        return false;
    } finally {
        _saveInFlight = false;
    }
}

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && autoSaveDirty) {
        clearTimeout(autoSaveTimer);
        saveProjectToIndexedDB(true);
    }
});

window.addEventListener('pagehide', () => {
    if (autoSaveDirty) {
        clearTimeout(autoSaveTimer);
        saveProjectToIndexedDB(true);
    }
});

function updateSaveIndicator(timestampMs) {
    const el = document.getElementById('autosave-status');
    if (!el) return;
    const d = new Date(timestampMs || Date.now());
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    el.textContent = `${hh}:${mm}`;
    el.title = isFr ? `Dernière sauvegarde à ${hh}:${mm}` : `Last saved at ${hh}:${mm}`;
    el.dataset.savedAt = String(timestampMs || Date.now());
}

function refreshRecoveryBannerLanguage() {
    const banner = document.getElementById('recovery-banner');
    const msgEl = document.getElementById('recovery-banner-text');
    if (!banner || !msgEl || !_lastSavedBannerMeta || banner.style.display === 'none') return;
    const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
    const relTime = formatRelativeTimeAgo(_lastSavedBannerMeta.savedAt, isFr);
    msgEl.textContent = isFr
        ? `Session sauvegardée (${_lastSavedBannerMeta.modelTitle || 'Modèle'}, ${relTime})`
        : `Saved session found (${_lastSavedBannerMeta.modelTitle || 'Model'}, ${relTime})`;
}

async function _readSavedSessionAndGeo(db) {
    return new Promise((resolve) => {
        const tx = db.transaction(PAINTER_STORE_NAME, 'readonly');
        const store = tx.objectStore(PAINTER_STORE_NAME);
        let saved = null, geoRec = null;
        const r1 = store.get(PAINTER_SAVE_KEY);
        const r2 = store.get(PAINTER_GEO_KEY);
        r1.onsuccess = () => { saved = r1.result || null; };
        r2.onsuccess = () => { geoRec = r2.result || null; };
        tx.oncomplete = () => resolve({ saved, geoRec });
        tx.onerror = () => resolve({ saved: null, geoRec: null });
    });
}

async function checkSavedProjectBanner() {
    try {
        const db = await openPainterDB();
        const { saved, geoRec } = await _readSavedSessionAndGeo(db);
        const hasInlinePos = !!(saved && saved.positions && saved.positions.length >= 9);
        const geoMatches = !!(geoRec && geoRec.positions && geoRec.positions.length >= 9 &&
            (typeof saved?.triCount !== 'number' || Math.floor(geoRec.positions.length / 9) === saved.triCount));
        const positions = hasInlinePos ? saved.positions : (geoMatches ? geoRec.positions : null);

        if (!saved || !positions || !saved.triangleColors || saved.triangleColors.length === 0) return;
        // Only offer restore banner if the session had actual user edits (not untouched default demo!)
        if (saved.version >= 3 && !saved.hasUserEdits) return;
        let nonZero = 0;
        for (let i = 0; i < saved.triangleColors.length; i++) {
            if (saved.triangleColors[i] !== 0) { nonZero++; break; }
        }
        // Allow restore even when all faces use Slot 0 if user uploaded a custom model or modified geometry!
        const hasGeometryEdits = !!(saved.isCustomModel || (typeof saved.geoGen === 'number' && saved.geoGen > 1));
        if (nonZero === 0 && !hasGeometryEdits) return;

        const banner = document.getElementById('recovery-banner');
        const msgEl = document.getElementById('recovery-banner-text');
        if (banner && msgEl) {
            _lastSavedBannerMeta = { savedAt: saved.savedAt, modelTitle: saved.modelTitle };
            banner.style.display = 'flex';
            refreshRecoveryBannerLanguage();
        }
    } catch (_) {
        // Ignore IDB errors in restricted incognito contexts
    }
}

async function restoreSavedProject() {
    try {
        const db = await openPainterDB();
        const { saved, geoRec } = await _readSavedSessionAndGeo(db);
        const hasInlinePos = !!(saved && saved.positions && saved.positions.length >= 9);
        const geoMatches = !!(geoRec && geoRec.positions && geoRec.positions.length >= 9 &&
            (typeof saved?.triCount !== 'number' || Math.floor(geoRec.positions.length / 9) === saved.triCount));
        const positions = hasInlinePos ? saved.positions : (geoMatches ? geoRec.positions : null);
        const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');

        if (!saved || !positions || !saved.triangleColors || positions.length < 9 || (positions.length % 9) !== 0) {
            if (typeof showToast === 'function') {
                showToast(isFr ? 'Aucune session sauvegardée valide trouvée.' : 'No valid saved session found.');
            }
            return false;
        }

        if (Array.isArray(saved.filamentSlots) && saved.filamentSlots.length > 0) {
            filamentSlots.length = 0;
            saved.filamentSlots.slice(0, 16).forEach((s, idx) => {
                const safeCol = typeof normalizeHex === 'function' ? normalizeHex(s.color || s.hex) : (s.color || '#FFFFFF');
                const slotEntry = {
                    id: idx + 1,
                    color: safeCol,
                    hex: safeCol,
                    name: String(s.name || `Slot #${idx + 1}`).replace(/[<>]/g, '').slice(0, 40),
                    type: String(s.type || 'PLA Basic').slice(0, 32),
                    brand: String(s.brand || 'Generic').slice(0, 32),
                    visible: s.visible !== false,
                    locked: !!s.locked
                };
                if (typeof s.td === 'number' && Number.isFinite(s.td)) slotEntry.td = s.td;
                filamentSlots.push(slotEntry);
            });
            activeSlotIndex = Math.max(0, Math.min(filamentSlots.length - 1, parseInt(saved.activeSlotIndex, 10) || 0));
            if (typeof refreshSlotRgbFloats === 'function') refreshSlotRgbFloats();
            if (typeof renderFilamentGrid === 'function') renderFilamentGrid();
        }

        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
        geom.computeVertexNormals();
        geom.computeBoundingBox();

        const triCount = Math.floor(positions.length / 9);
        const rawCols = (saved.triangleColors instanceof Uint8Array)
            ? saved.triangleColors
            : new Uint8Array(saved.triangleColors);
        const restoredColors = new Uint8Array(triCount);
        restoredColors.set(rawCols.subarray(0, Math.min(triCount, rawCols.length)));
        for (let i = 0; i < restoredColors.length; i++) {
            if (restoredColors[i] >= filamentSlots.length) restoredColors[i] = 0;
        }

        if (typeof isCustomUploadedModel !== 'undefined') {
            isCustomUploadedModel = !!saved.isCustomModel;
        }
        if (typeof setLoadedGeometry === 'function') {
            setLoadedGeometry(geom, restoredColors, null, true);
        }
        currentModelTitle = String(saved.modelTitle || 'Restored Model').slice(0, 80);

        // Restore V4/V5 Pro settings (Flush Matrix as Map, Bed Preset, Multi-Copy, PBR Finish)
        if (saved.v4State && typeof saved.v4State === 'object') {
            const st = saved.v4State;
            if (st.flushMatrixMap && typeof st.flushMatrixMap === 'object') {
                restoreFlushMatrixMap(st.flushMatrixMap);
            }
            if (typeof setFlushMultiplier === 'function' && typeof st.flushMultiplier === 'number') {
                setFlushMultiplier(st.flushMultiplier, true);
            }
            if (typeof toggleFlushIntoInfill === 'function' && typeof st.flushIntoInfill === 'boolean') {
                toggleFlushIntoInfill(st.flushIntoInfill, true);
            }
            if (typeof setPrintBedPreset === 'function' && typeof st.activePrintBedId === 'string') {
                const sel = document.getElementById('select-print-bed');
                if (sel) sel.value = st.activePrintBedId;
                setPrintBedPreset(st.activePrintBedId, true);
            }
            if (typeof setMultiCopyCount === 'function' && typeof st.multiCopyCount === 'number') {
                const sl = document.getElementById('slider-multicopy-count');
                if (sl) sl.value = st.multiCopyCount;
                setMultiCopyCount(st.multiCopyCount, true);
            }
            if (typeof setActivePBRFinish === 'function' && typeof st.activePBRFinish === 'string') {
                const sel = document.getElementById('select-pbr-finish');
                if (sel) sel.value = st.activePBRFinish;
                setActivePBRFinish(st.activePBRFinish, true);
            }
        }

        if (Array.isArray(saved.cameraPos) && saved.cameraPos.length === 3 &&
            saved.cameraPos.every(Number.isFinite) && camera && controls) {
            camera.position.set(saved.cameraPos[0], saved.cameraPos[1], saved.cameraPos[2]);
            if (Array.isArray(saved.cameraTarget) && saved.cameraTarget.length === 3 && saved.cameraTarget.every(Number.isFinite)) {
                controls.target.set(saved.cameraTarget[0], saved.cameraTarget[1], saved.cameraTarget[2]);
            }
            controls.update();
        }

        // CRITICAL Migration Fix: if session came from legacy inline positions (no latest_geo in IDB), force geo write on next save!
        lastSavedGeoGen = (geoMatches && !hasInlinePos && typeof currentGeoGen === 'number') ? currentGeoGen : -1;
        const banner = document.getElementById('recovery-banner');
        if (banner) banner.style.display = 'none';
        updateSaveIndicator(saved.savedAt);
        if (typeof updateContextToolbar === 'function') updateContextToolbar();
        if (typeof showToast === 'function') showToast(t('sessionRestored', 'Previous painted session restored!'));
        return true;
    } catch (err) {
        console.error('Restore error:', err);
        return false;
    }
}

async function dismissRecoveryBanner() {
    const banner = document.getElementById('recovery-banner');
    if (banner) banner.style.display = 'none';
}

async function clearSavedProject() {
    clearTimeout(autoSaveTimer);
    autoSaveDirty = false;
    lastSavedGeoGen = -1;
    try {
        const db = await openPainterDB();
        await new Promise((resolve) => {
            const tx = db.transaction(PAINTER_STORE_NAME, 'readwrite');
            const store = tx.objectStore(PAINTER_STORE_NAME);
            store.delete(PAINTER_SAVE_KEY);
            store.delete(PAINTER_GEO_KEY);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
            tx.onabort = () => resolve();
        });
        dismissRecoveryBanner();
        if (typeof showToast === 'function') showToast(t('savedCleared', 'Saved browser session cleared'));
    } catch (_) {}
}

// ==========================================
// STUDIOS-PRO LICENSE & PAYWALL BRIDGE (HARDENED v4.0)
// ==========================================

function initStudiosProBridge() {
    const STUDIO_REF = 'multicolor-3mf-painter';
    const urlParams = new URLSearchParams(window.location.search);
    const isEmbedParam = urlParams.get('embed') === 'true' || urlParams.get('embed') === '1';
    const isEmbedded = (window.self !== window.top);

    function isTrustedOrigin(origin) {
        if (!origin || origin === 'null') return false;
        if (origin === window.location.origin) return true;
        if (origin === 'https://studios-pro.com' || origin === 'https://www.studios-pro.com') return true;
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
        return false;
    }

    // Resolve strict parent origin (NEVER wildcard '*') and detect 3rd-party external embeds!
    let resolvedParentOrigin = (window.location.origin && window.location.origin !== 'null')
        ? window.location.origin
        : 'https://studios-pro.com';
    let isTrustedHostEmbed = false;
    if (isEmbedded) {
        try {
            if (window.parent && window.parent.location && window.parent.location.origin) {
                resolvedParentOrigin = window.parent.location.origin;
                isTrustedHostEmbed = isTrustedOrigin(resolvedParentOrigin);
            }
        } catch (_) {
            // Cross-origin iframe — inspect document.referrer
            if (document.referrer) {
                try {
                    const refOrigin = new URL(document.referrer).origin;
                    if (isTrustedOrigin(refOrigin)) {
                        resolvedParentOrigin = refOrigin;
                        isTrustedHostEmbed = true;
                    }
                } catch (__) {}
            }
        }
    }
    const useHostBridge = isEmbedded && isTrustedHostEmbed && !isEmbedParam;
    // Keep BroadcastChannel active on same-origin standalone tabs too so Pro users arriving from Filament Studio keep Premium!
    const allowBroadcastChannel = !isEmbedParam && (!isEmbedded || isTrustedHostEmbed) && typeof BroadcastChannel !== 'undefined';
    const channel = allowBroadcastChannel ? new BroadcastChannel('studios_pro_channel') : null;

    let isAllowed = false;
    let isPremiumUser = false;
    let pendingAction = null;
    let exportInFlight = false;
    let backInFlight = false;
    let msgSeq = 0;

    // Read-only accessor so watermark/UI checks work without allowing console spoofing
    window.isStudiosProPremium = function () { return isPremiumUser === true; };
    window._clearPendingPaywallAction = function () { pendingAction = null; };

    function postToHost(msg) {
        // CRITICAL: In ?embed=true or 3rd-party iframes, throw on OPEN_AR_VIEWER so frozen ar-bridge.js runs standalone fallback!
        if (!useHostBridge) {
            if (msg && msg.type === 'OPEN_AR_VIEWER') {
                throw new Error('Standalone/embed mode — falling back to direct AR Viewer');
            }
            if (channel && msg && msg.type === 'GET_USER_STATUS') {
                try { channel.postMessage({ ...msg, _msgId: `${STUDIO_REF}_${Date.now()}_${++msgSeq}` }); } catch (_) {}
            }
            return;
        }
        const envelope = {
            ...msg,
            _msgId: `${STUDIO_REF}_${Date.now()}_${++msgSeq}`
        };
        // Avoid double-cloning multi-MB binary AR GLB buffers across BOTH parent & BroadcastChannel!
        const isHeavyBinary = msg && msg.type === 'OPEN_AR_VIEWER';
        if (window.parent && resolvedParentOrigin) {
            try { window.parent.postMessage(envelope, resolvedParentOrigin); } catch (_) {}
        }
        if (channel && !isHeavyBinary) {
            try { channel.postMessage(envelope); } catch (_) {}
        }
    }
    window.studiosProPostToHost = postToHost;

    // Request current user status immediately when inside host OR same-origin standalone tab
    if (useHostBridge) {
        postToHost({ type: 'GET_USER_STATUS' });
    } else if (channel) {
        try { channel.postMessage({ type: 'GET_USER_STATUS', _msgId: `${STUDIO_REF}_${Date.now()}_${++msgSeq}` }); } catch (_) {}
    }

    function runExportWithConsumption(act, onStandaloneSuccess) {
        if (typeof act !== 'function') return;
        if (exportInFlight) return;
        exportInFlight = true;
        Promise.resolve()
            .then(() => act())
            .then((res) => {
                if (res !== false && typeof onStandaloneSuccess === 'function') {
                    onStandaloneSuccess();
                }
                if (!isPremiumUser) {
                    isAllowed = false;
                    if (useHostBridge) postToHost({ type: 'EXPORT_COMPLETED' });
                }
            })
            .catch((err) => {
                console.error('Export action error:', err);
                isAllowed = false;
            })
            .finally(() => {
                exportInFlight = false;
            });
    }

    function handleHostMessage(msg) {
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'EXPORT_ALLOWED') {
            isAllowed = true;
            isPremiumUser = !!(msg.payload && msg.payload.isPremium);
            const modal = document.getElementById('local-payment-modal');
            if (modal) modal.style.display = 'none';

            if (typeof pendingAction === 'function') {
                const act = pendingAction;
                pendingAction = null;
                runExportWithConsumption(act);
            }
        } else if (msg.type === 'USER_STATUS_RESPONSE' || msg.type === 'USER_STATUS_CHANGED') {
            isPremiumUser = !!(msg.payload && msg.payload.isPremium);
        } else if (msg.type === 'SET_LANGUAGE' && msg.payload && (msg.payload.lang === 'en' || msg.payload.lang === 'fr')) {
            if (typeof setLang === 'function') setLang(msg.payload.lang);
        } else if (msg.type === 'LOAD_EXTERNAL_FILE' && msg.payload && typeof loadFile === 'function') {
            try {
                const p = msg.payload;
                if (Array.isArray(p.palette) && p.palette.length >= 2 && typeof applyExternalPalettePayload === 'function') {
                    applyExternalPalettePayload(p.palette);
                }
                let fileObj = null;
                if (p.file instanceof File || p.file instanceof Blob) {
                    fileObj = p.file instanceof File ? p.file : new File([p.file], p.filename || 'External_Model.stl', { type: 'application/octet-stream' });
                } else if (p.buffer instanceof ArrayBuffer || ArrayBuffer.isView(p.buffer)) {
                    fileObj = new File([p.buffer], p.filename || 'External_Model.stl', { type: 'application/octet-stream' });
                } else if (typeof p.base64 === 'string') {
                    const bin = atob(p.base64);
                    const u8 = new Uint8Array(bin.length);
                    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
                    fileObj = new File([u8], p.filename || 'External_Model.stl', { type: 'application/octet-stream' });
                }
                if (fileObj) loadFile(fileObj);
            } catch (extErr) {
                console.warn('LOAD_EXTERNAL_FILE error:', extErr);
            }
        } else if (msg.type === 'LOAD_EXTERNAL_URL' && msg.payload && typeof msg.payload.url === 'string' && typeof loadFile === 'function') {
            const rawUrl = msg.payload.url;
            if (/^https?:\/\//i.test(rawUrl) || rawUrl.startsWith('/')) {
                fetch(rawUrl)
                    .then(r => r.ok ? r.blob() : Promise.reject(new Error('HTTP ' + r.status)))
                    .then(blob => {
                        const fname = msg.payload.filename || rawUrl.split('/').pop().split('?')[0] || 'External_Model.stl';
                        loadFile(new File([blob], fname, { type: blob.type || 'application/octet-stream' }));
                    })
                    .catch(e => console.warn('LOAD_EXTERNAL_URL failed:', e));
            }
        }
    }

    if (channel) {
        channel.onmessage = (e) => { if (e && e.data) handleHostMessage(e.data); };
    }
    window.addEventListener('message', (e) => {
        if (!e || !e.data || !isTrustedOrigin(e.origin)) return;
        handleHostMessage(e.data);
    });

    // Back button closes embedded Studios-Pro iframe cleanly, hides on 3rd-party ?embed=true, or navigates home standalone
    const backBtn = document.getElementById('back-btn');
    if (backBtn) {
        if (isEmbedParam || (isEmbedded && !isTrustedHostEmbed)) {
            backBtn.style.display = 'none';
        } else {
            backBtn.onclick = async function (e) {
                if (e) { e.preventDefault(); e.stopPropagation(); }
                if (backInFlight) return;
                backInFlight = true;
                try {
                    if (autoSaveDirty) {
                        clearTimeout(autoSaveTimer);
                        try { await saveProjectToIndexedDB(true); } catch (_) {}
                    }
                    if (useHostBridge) {
                        postToHost({ type: 'CLOSE_STUDIO' });
                    } else {
                        window.location.href = '/';
                    }
                } finally {
                    setTimeout(() => { backInFlight = false; }, 1200);
                }
            };
        }
    }

    // Standalone local fallback modal buttons
    const localModal = document.getElementById('local-payment-modal');
    const closeLocalBtn = document.getElementById('close-local-pricing-modal');
    const startFreeBtn = document.getElementById('btn-local-start-free');
    const upgradeProBtn = document.getElementById('btn-local-upgrade-pro');

    if (closeLocalBtn) {
        closeLocalBtn.onclick = () => { if (localModal) localModal.style.display = 'none'; pendingAction = null; };
    }
    if (startFreeBtn) {
        startFreeBtn.onclick = () => {
            if (localModal) localModal.style.display = 'none';
            pendingAction = null;
            let used = 0;
            try { used = parseInt(localStorage.getItem('freeExportsUsed') || '0', 10) || 0; } catch (_) {}
            if (used >= 5 && typeof showToast === 'function') {
                const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
                showToast(isFr
                    ? 'Vos 5 exports gratuits sont utilisés — connectez-vous ou passez Pro sur Studios-Pro.com !'
                    : 'All 5 free exports used — sign in or upgrade to Pro on Studios-Pro.com!');
            }
        };
    }
    if (upgradeProBtn) {
        upgradeProBtn.onclick = () => {
            if (useHostBridge) {
                postToHost({
                    type: 'START_STRIPE_PAYMENT',
                    payload: { type: 'premium', ref: STUDIO_REF }
                });
            } else {
                window.open(`https://studios-pro.com/?ref=${STUDIO_REF}&upgrade=pro`, '_blank', 'noopener');
            }
        };
    }

    window.triggerStudiosProPaywall = function (actionCallback, forcePremium) {
        if (exportInFlight) return;
        if (isAllowed || isPremiumUser) {
            if (typeof actionCallback === 'function') {
                runExportWithConsumption(actionCallback);
            }
            return;
        }

        pendingAction = actionCallback;

        if (useHostBridge) {
            postToHost({
                type: 'TRIGGER_PAYMENT_MODAL',
                payload: { ref: STUDIO_REF, forcePremium: !!forcePremium }
            });
        } else {
            if (!forcePremium) {
                let used = 0;
                try { used = parseInt(localStorage.getItem('freeExportsUsed') || '0', 10) || 0; } catch (_) {}
                if (used < 5) {
                    isAllowed = true;
                    if (typeof pendingAction === 'function') {
                        const act = pendingAction;
                        pendingAction = null;
                        // Consume credit ONLY AFTER export completes cleanly!
                        runExportWithConsumption(act, () => {
                            const nextUsed = used + 1;
                            try { localStorage.setItem('freeExportsUsed', nextUsed.toString()); } catch (_) {}
                            const remaining = Math.max(0, 5 - nextUsed);
                            if (typeof showToast === 'function') {
                                const isFr = (typeof currentLang !== 'undefined' && currentLang === 'fr');
                                showToast(isFr
                                    ? `Export autorisé ! ${remaining} export(s) gratuit(s) restant(s).`
                                    : `Export granted! ${remaining} free export(s) left.`);
                            }
                        });
                    }
                    return;
                }
            }
            if (localModal) localModal.style.display = 'flex';
        }
    };

    // Approved Paywall Policy:
    // PAYWALLED = Production 3D/Client exports (.3mf, .stl ZIP, .obj ZIP, .glb PBR, Snap-Fit Kit, Batch .3mf ZIP, HTML 3D Client Proof, 4K Mockups)
    // 100% FREE = .sp3mf project save/load, AR Preview, watermarked PNG Snapshot, watermarked Time-Lapse Video, Turntable, Spool Rack backup
    [
        'exportBambu3MF',
        'export3MF',
        'exportSingleMesh3MF',
        'exportSeparateSTLs',
        'exportOBJ',
        'exportColoredGLB',
        'executeSplitterExport',
        'executeBatchName3MFExport',
        'exportStandaloneHTML3D',
        'render4KStudioMockup'
    ].forEach((fnName) => {
        const origFn = window[fnName];
        if (typeof origFn === 'function' && !origFn._paywallWrapped) {
            const wrapped = function (...args) {
                window.triggerStudiosProPaywall(() => origFn.apply(this, args));
            };
            wrapped._paywallWrapped = true;
            window[fnName] = wrapped;
        }
    });

    // Anchor download interceptor (allows dataset.bypassed === 'true' and free AR standalone fallback!)
    const origAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
        if (window._bypassPaywallForAR) return origAnchorClick.apply(this, arguments);
        if (this.download && this.href && this.dataset.bypassed !== 'true') {
            if (!isPremiumUser && !isAllowed) {
                const selfAnchor = this;
                window.triggerStudiosProPaywall(() => {
                    selfAnchor.dataset.bypassed = 'true';
                    origAnchorClick.call(selfAnchor);
                    setTimeout(() => { delete selfAnchor.dataset.bypassed; }, 1000);
                });
                return;
            }
        }
        return origAnchorClick.apply(this, arguments);
    };
}
