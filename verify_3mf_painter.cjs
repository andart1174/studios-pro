/**
 * Studios-Pro MultiColor 3MF Painter v5.0 — Automated Verification Suite
 * Runs syntax, DOM/ID contract, EN/FR i18n parity, and core algorithm unit tests.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const APP_DIR = path.join(__dirname, 'public', 'apps', 'multicolor-3mf-painter');
const JS_DIR = path.join(APP_DIR, 'js');
const HTML_PATH = path.join(APP_DIR, 'index.html');
const CSS_PATH = path.join(APP_DIR, 'css', 'painter.css');

let passed = 0;
let failed = 0;

function check(name, fn) {
    try {
        fn();
        console.log(`  [PASS] ${name}`);
        passed++;
    } catch (err) {
        console.error(`  [FAIL] ${name}: ${err.message}`);
        failed++;
    }
}

function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'Assertion failed');
}

console.log('\n=== MultiColor 3MF Painter v5.0 Verification Suite ===\n');

// 1. Node syntax check on ALL JS files (including slicer-worker.js)
const jsFiles = fs.readdirSync(JS_DIR).filter(f => f.endsWith('.js')).sort();
check(`1. JS syntax check across all ${jsFiles.length} modules`, () => {
    assert(jsFiles.length >= 13, `Expected >= 13 JS files, found ${jsFiles.length}`);
    for (const f of jsFiles) {
        execFileSync(process.execPath, ['--check', path.join(JS_DIR, f)], { stdio: 'pipe' });
    }
});

// 2. HTML structural, duplicate ID, live-preview modal & accessibility checks
const html = fs.readFileSync(HTML_PATH, 'utf8');
const css = fs.readFileSync(CSS_PATH, 'utf8');

check('2. Zero duplicate HTML IDs in index.html', () => {
    const counts = new Map();
    for (const m of html.matchAll(/\bid=["']([^"']+)["']/g)) {
        counts.set(m[1], (counts.get(m[1]) || 0) + 1);
    }
    const dups = [...counts.entries()].filter(([, c]) => c > 1);
    assert(dups.length === 0, `Duplicate IDs found: ${JSON.stringify(dups)}`);
});

check('3. All JS getElementById() references exist in index.html', () => {
    const htmlIds = new Set([...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]));
    const allowedDynamic = new Set(['floating-tool-tooltip', 'swatchBar', 'stage', 'btnSpin', 'btnReset', 'btnApprove']);
    const missing = [];
    for (const f of jsFiles) {
        const src = fs.readFileSync(path.join(JS_DIR, f), 'utf8');
        for (const m of src.matchAll(/getElementById\(\s*["']([a-zA-Z0-9_-]+)["']\s*\)/g)) {
            if (!htmlIds.has(m[1]) && !allowedDynamic.has(m[1])) {
                missing.push(`${f}:${m[1]}`);
            }
        }
    }
    assert(missing.length === 0, `Missing DOM IDs: ${missing.join(', ')}`);
});

check('4. All 5 live-preview modals have transparent side-dock class & ARIA dialogs', () => {
    const liveIds = ['color-editor-modal', 'height-color-modal', 'relief-modal', 'cavity-modal', 'splitter-modal'];
    for (const id of liveIds) {
        const re = new RegExp(`id="${id}"[^>]*live-preview-modal`);
        assert(re.test(html), `${id} is missing live-preview-modal class`);
    }
    const overlayCount = (html.match(/class="modal-overlay[^"]*"/g) || []).length;
    const dialogCount = (html.match(/class="modal-overlay[^"]*"\s+role="dialog"\s+aria-modal="true"/g) || []).length;
    const xCloseCount = (html.match(/class="modal-x-close"/g) || []).length;
    assert(overlayCount >= 17, `Expected >= 17 modal overlays, found ${overlayCount}`);
    assert(dialogCount === overlayCount, `ARIA dialog mismatch: ${dialogCount}/${overlayCount}`);
    assert(xCloseCount === overlayCount, `Top-right X close button mismatch: ${xCloseCount}/${overlayCount}`);
    assert(css.includes('.modal-overlay.live-preview-modal'), 'CSS missing .modal-overlay.live-preview-modal rule');
});

// 5. 100% EN <-> FR i18n parity and full HTML data-i18n coverage
check('5. 100% EN <-> FR i18n parity & complete index.html translation coverage', () => {
    const i18nSrc = fs.readFileSync(path.join(JS_DIR, 'i18n.js'), 'utf8');
    const sandbox = {
        window: { location: { search: '' } },
        navigator: { language: 'en-US' },
        localStorage: { getItem: () => null, setItem: () => {} },
        document: { documentElement: {}, getElementById: () => null, querySelectorAll: () => [] }
    };
    vm.createContext(sandbox);
    vm.runInContext(i18nSrc + '\nthis.__translations = translations;', sandbox);
    const { en, fr } = sandbox.__translations;
    const enKeys = new Set(Object.keys(en));
    const frKeys = new Set(Object.keys(fr));
    const onlyEn = [...enKeys].filter(k => !frKeys.has(k));
    const onlyFr = [...frKeys].filter(k => !enKeys.has(k));
    assert(onlyEn.length === 0, `Keys only in EN: ${onlyEn.join(', ')}`);
    assert(onlyFr.length === 0, `Keys only in FR: ${onlyFr.join(', ')}`);

    const htmlKeys = new Set([...html.matchAll(/data-i18n(?:-[a-z]+)?=["']([^"']+)["']/g)].map(m => m[1]));
    const missingEn = [...htmlKeys].filter(k => !enKeys.has(k));
    const missingFr = [...htmlKeys].filter(k => !frKeys.has(k));
    assert(missingEn.length === 0, `HTML keys missing in EN: ${missingEn.join(', ')}`);
    assert(missingFr.length === 0, `HTML keys missing in FR: ${missingFr.join(', ')}`);
});

// 6. Bambu/OrcaSlicer 4-bit paint_color codec round-trip (slots 0..15)
check('6. Bambu/OrcaSlicer paint_color encode/decode round-trip for 16 AMS slots', () => {
    const meshSrc = fs.readFileSync(path.join(JS_DIR, 'mesh-engine.js'), 'utf8');
    const encMatch = meshSrc.match(/function encodeBambuPaintColor[\s\S]*?\n\}/);
    const decMatch = meshSrc.match(/function decodeBambuPaintColor[\s\S]*?\n\}/);
    assert(encMatch && decMatch, 'Could not locate encodeBambuPaintColor/decodeBambuPaintColor');
    const ctx = vm.createContext({});
    vm.runInContext(encMatch[0] + '\n' + decMatch[0], ctx);
    assert(ctx.encodeBambuPaintColor(0) === null, 'Slot 0 must encode to null (base extruder)');
    assert(ctx.encodeBambuPaintColor(1) === '8', 'Slot 1 (extruder 2) must encode to "8"');
    assert(ctx.encodeBambuPaintColor(2) === '0C', 'Slot 2 (extruder 3) must encode to "0C"');
    for (let s = 1; s < 16; s++) {
        const code = ctx.encodeBambuPaintColor(s);
        const decoded = ctx.decodeBambuPaintColor(code);
        assert(decoded === s, `Slot ${s} -> ${code} -> decoded ${decoded}`);
    }
});

// 7. 3MF XML compliance, Prusa FFF config & GLTFExporter r128 arity guard
check('7. 3MF XML resource IDs, Prusa FFF settings & GLTFExporter r128 arity fix', () => {
    const expSrc = fs.readFileSync(path.join(JS_DIR, 'export-3mf.js'), 'utf8');
    assert(expSrc.includes('<basematerials id="10">'), 'Bambu 3MF must use <basematerials id="10"> to avoid object id="1" collision');
    assert(expSrc.includes('thumbnail_file'), 'Bambu 3MF must include thumbnail_file metadata');
    assert(expSrc.includes('printer_technology = FFF'), 'PrusaSlicer config must declare printer_technology = FFF');
    assert(expSrc.includes('exporter.parse.length >= 4'), 'GLTFExporter must guard r128 3-arg vs 4-arg arity');
    assert(/getBambuFlushMatrixFlatArray\([^)]*true\)/.test(expSrc), 'Bambu 3MF must export unscaled base flush_volumes_matrix');
});

// 8. Hybrid getSlotPbrValues() & flushMatrixMap Map<->Object serialization round-trip
check('8. Hybrid getSlotPbrValues() & flushMatrixMap serialize/restore round-trip', () => {
    const meshSrc = fs.readFileSync(path.join(JS_DIR, 'mesh-engine.js'), 'utf8');
    const persSrc = fs.readFileSync(path.join(JS_DIR, 'persistence.js'), 'utf8');
    const pbrMatch = meshSrc.match(/function getSlotPbrValues[\s\S]*?\n\}/);
    const serMatch = persSrc.match(/function serializeFlushMatrixMap[\s\S]*?\n\}/);
    const resMatch = persSrc.match(/function restoreFlushMatrixMap[\s\S]*?\n\}/);
    assert(pbrMatch && serMatch && resMatch, 'Missing helper functions');
    const ctx = vm.createContext({});
    vm.runInContext('var flushMatrixMap = new Map([["0->1", 420], ["1->0", 180]]);\n' + pbrMatch[0] + '\n' + serMatch[0] + '\n' + resMatch[0], ctx);

    const silk = ctx.getSlotPbrValues({ type: 'PLA Silk' });
    assert(Array.isArray(silk) && silk[0] === 0.16 && silk[1] === 0.58, 'Array index PBR access failed for PLA Silk');
    assert(silk.roughness === 0.16 && silk.metalness === 0.58 && silk.opacity === 1.0, 'Object property PBR access failed for PLA Silk');

    const trans = ctx.getSlotPbrValues({ type: 'PETG Translucent' });
    assert(trans.opacity < 1.0 && trans[0] === 0.14, 'Translucent PBR opacity failed');

    const obj = ctx.serializeFlushMatrixMap();
    assert(obj['0->1'] === 420 && obj['1->0'] === 180, 'Serialize Map->Object failed');
    vm.runInContext('flushMatrixMap = new Map(); restoreFlushMatrixMap(obj);', Object.assign(ctx, { obj }));
    assert(vm.runInContext('flushMatrixMap instanceof Map && flushMatrixMap.get("0->1") === 420 && flushMatrixMap.get("1->0") === 180', ctx), 'Restore Object->Map failed');
});

// 9. Slicer worker density, Map+Object customMatrix & bed-contact overhang exclusion
check('9. Slicer worker density (CF/PA), Map+Object flush & bed-face exclusion', () => {
    const workerSrc = fs.readFileSync(path.join(JS_DIR, 'slicer-worker.js'), 'utf8');
    const denMatch = workerSrc.match(/function getDensity[\s\S]*?\n\}/);
    assert(denMatch, 'Missing getDensity in slicer-worker.js');
    const ctx = vm.createContext({});
    vm.runInContext(denMatch[0], ctx);
    assert(ctx.getDensity('PLA-CF') === 1.29, `Expected PLA-CF density 1.29, got ${ctx.getDensity('PLA-CF')}`);
    assert(ctx.getDensity('PA-CF') === 1.29, `Expected PA-CF density 1.29, got ${ctx.getDensity('PA-CF')}`);
    assert(ctx.getDensity('PA Nylon') === 1.14, `Expected PA Nylon density 1.14, got ${ctx.getDensity('PA Nylon')}`);
    assert(ctx.getDensity('PLA Pastel') === 1.24, `Expected PLA Pastel density 1.24 (not PA!), got ${ctx.getDensity('PLA Pastel')}`);
    assert(workerSrc.includes('customMatrix instanceof Map'), 'computeTDFlushMm3 must handle both Map and Object');
    assert(workerSrc.includes('hi > bedTol && dotUp < overhangLimitDot'), 'Worker must exclude bed-contact faces from overhang %');
});

// 10. AI Prompt parser word-boundary precision ("Pink Dragon", "Red or Blue", "Police", "Astronaut")
check('10. AI prompt parser word-boundary matching ("Pink Dragon", "Red or Blue", "Police", "Astronaut")', () => {
    const aiSrc = fs.readFileSync(path.join(JS_DIR, 'ai-painter.js'), 'utf8');
    const ctx = vm.createContext({
        currentLang: 'en',
        document: { getElementById: () => null },
        window: {}
    });
    vm.runInContext(aiSrc, ctx);
    const pinkDragon = ctx.parsePromptToTheme('Pink Dragon');
    assert(pinkDragon.style !== 'cel', `"Pink Dragon" wrongly triggered cel mode! Got: ${pinkDragon.style}`);
    assert(pinkDragon.style === 'anatomy', `"Pink Dragon" should use anatomy mode, got: ${pinkDragon.style}`);

    const redOrBlue = ctx.parsePromptToTheme('Red or Blue');
    const hexes = redOrBlue.theme.colors.map(c => (c.hex || '').toUpperCase());
    assert(!hexes.includes('#D4AF37') && !hexes.includes('#FACC15'), `"Red or Blue" falsely matched French "or" (Gold)! Colors: ${JSON.stringify(hexes)}`);

    const police = ctx.parsePromptToTheme('Police');
    assert(police.theme.id !== 'arctic', '"Police" falsely matched "ice" -> arctic!');

    const astronaut = ctx.parsePromptToTheme('Astronaut');
    assert(astronaut.theme.id !== 'cyberpunk', '"Astronaut" falsely matched "tron" -> cyberpunk!');
});

// 11. 60 FPS engine architecture & ISO/IEC 18004 8-mask QR generator live check
check('11. 60 FPS demand-driven WebGL renderer, global brushRadius & ISO QR 8-mask live check', () => {
    const appSrc = fs.readFileSync(path.join(JS_DIR, 'app.js'), 'utf8');
    const proSrc = fs.readFileSync(path.join(JS_DIR, 'pro-tools.js'), 'utf8');
    assert(appSrc.includes('preserveDrawingBuffer: false'), 'Renderer must set preserveDrawingBuffer: false');
    assert(appSrc.includes('shadowMap.autoUpdate = false'), 'ShadowMap must be on-demand (autoUpdate = false)');
    assert(appSrc.includes('var brushRadius'), 'app.js must declare global brushRadius');
    assert(proSrc.includes('_qrEvaluatePenalty'), 'QR generator must evaluate all 8 ISO/IEC 18004 masks via _qrEvaluatePenalty');

    // Execute real QR generation in Node VM
    const qrEnd = proSrc.indexOf('function updateQRModalPreview');
    assert(qrEnd > 0, 'Could not slice QR generator block');
    const ctx = vm.createContext({ TextEncoder });
    vm.runInContext(proSrc.slice(0, qrEnd), ctx);
    const qr = ctx.generateQRMatrix('https://studios-pro.com');
    assert(qr && qr.size >= 25 && Array.isArray(qr.matrix), 'generateQRMatrix returned invalid structure');
    assert(qr.matrix[0][0] === 1 && qr.matrix[0][6] === 1 && qr.matrix[3][3] === 1, 'QR top-left finder pattern corrupted');
});

console.log(`\nResult: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
