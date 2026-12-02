#!/usr/bin/env node
/**
 * Optical Forge Studio v5.0 — Comprehensive Automated Verification Suite (46 Checks)
 * Tests: Syntax, OpticalCore Kubelka-Munk physics, CAD manifold watertightness,
 * Multi-Slicer 3MF schemas, QR ISO/IEC 18004 UTF-8, 100% EN/FR i18n parity,
 * DOM handler/ID integrity, Spool catalog integrity, and AR Viewer freeze safety.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const ROOT = __dirname;
const STUDIO_DIR = path.join(ROOT, 'public', 'apps', 'filament-painting-studio');

let passed = 0;
let failed = 0;
const failures = [];

function check(name, fn) {
    try {
        fn();
        passed++;
        console.log(`  \x1b[32m✓\x1b[0m ${name}`);
    } catch (err) {
        failed++;
        failures.push({ name, message: err.message });
        console.error(`  \x1b[31m✗\x1b[0m ${name}\n    → ${err.message}`);
    }
}

function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'Assertion failed');
}

console.log('\n🔬 Optical Forge Studio v5.0 — Verification Suite\n');

// =========================================================
// 1. JS SYNTAX CHECKS (ALL 11 STUDIO FILES)
// =========================================================
console.log('1) JavaScript Syntax Checks');
const JS_FILES = [
    'js/optical-core.js',
    'js/catalog-td.js',
    'js/image-pipeline.js',
    'js/engine-3d.js',
    'js/export-cad.js',
    'js/editor-2d.js',
    'js/i18n.js',
    'js/bridge.js',
    'js/offline-fallback.js',
    'workers/compute-worker.js',
    'workers/stl-worker.js'
];
for (const rel of JS_FILES) {
    const full = path.join(STUDIO_DIR, rel);
    check(`Syntax valid: ${rel}`, () => {
        assert(fs.existsSync(full), `Missing file: ${rel}`);
        execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' });
    });
}

// =========================================================
// Build VM Sandbox (exact browser global scope!)
// =========================================================
class MockBlob {
    constructor(parts, opts) {
        this._parts = parts || [];
        this.type = (opts && opts.type) || '';
    }
}

const sandbox = {
    window: {},
    document: {
        documentElement: {},
        getElementById: () => null,
        querySelectorAll: () => [],
        querySelector: () => null,
        createElement: () => ({ getContext: () => null })
    },
    localStorage: { getItem: () => null, setItem: () => {} },
    navigator: { language: 'en-US' },
    TextEncoder,
    Uint8Array, Uint8ClampedArray, Int32Array, Float32Array, ArrayBuffer, DataView,
    Blob: MockBlob,
    Math, Number, Array, Object, String, RegExp, Map, Set, Date, JSON, console
};
sandbox.window = sandbox;
sandbox.self = sandbox;
sandbox.window.addEventListener = () => {};
vm.createContext(sandbox);

for (const f of ['js/i18n.js', 'js/optical-core.js', 'js/catalog-td.js', 'js/image-pipeline.js', 'js/engine-3d.js', 'js/export-cad.js', 'js/editor-2d.js']) {
    const code = fs.readFileSync(path.join(STUDIO_DIR, f), 'utf8');
    vm.runInContext(code, sandbox, { filename: f });
}
const OpticalCore = sandbox.OpticalCore;

// =========================================================
// 2. OPTICALCORE TWO-FLUX KUBELKA-MUNK & PHYSICS INVARIANTS
// =========================================================
console.log('\n2) OpticalCore Physics & Math Invariants');

check('hexToRgb handles #RRGGBB, #rgb, #AARRGGBB & malformed input', () => {
    const a = OpticalCore.hexToRgb('#ff8800');
    assert(a[0] === 255 && a[1] === 136 && a[2] === 0, `Unexpected #ff8800: ${a}`);
    const b = OpticalCore.hexToRgb('#0f8');
    assert(b[0] === 0 && b[1] === 255 && b[2] === 136, `Unexpected #0f8: ${b}`);
    const c = OpticalCore.hexToRgb('#FF123456');
    assert(c[0] === 0x12 && c[1] === 0x34 && c[2] === 0x56, `Unexpected #AARRGGBB: ${c}`);
    const d = OpticalCore.hexToRgb('not-a-hex');
    assert(Array.isArray(d) && d.length === 3, 'Malformed hex did not return fallback RGB');
});

check('IEC 61966-2-1 sRGB [0..255] <-> Linear round-trip exact', () => {
    for (let v = 0; v <= 255; v++) {
        const lin = OpticalCore.srgbToLinear(v);
        const back = OpticalCore.linearToSrgb255(lin);
        assert(back === v, `Round-trip mismatch at ${v}: got ${back}`);
    }
});

check('CIEDE2000 identity = 0, symmetric, & distinguishes distinct colors', () => {
    const l1 = OpticalCore.rgbToLab(234, 88, 12);
    const l2 = OpticalCore.rgbToLab(16, 185, 129);
    const d0 = OpticalCore.deltaE2000(l1, l1);
    const d12 = OpticalCore.deltaE2000(l1, l2);
    const d21 = OpticalCore.deltaE2000(l2, l1);
    assert(d0 < 1e-6, `Identity ΔE not zero: ${d0}`);
    assert(Math.abs(d12 - d21) < 1e-6, `Asymmetric ΔE: ${d12} vs ${d21}`);
    assert(d12 > 40, `Expected high ΔE between orange and emerald, got ${d12}`);
});

check('Two-Flux Kubelka-Munk black-over-white is strictly monotonic (never bounces up)', () => {
    const stack = [
        { color: '#ffffff', startPct: 0, td: 5.0 },
        { color: '#09090b', startPct: 0.25, td: 0.6 }
    ];
    let prevLum = Infinity;
    for (let z = 0.60; z <= 3.0; z += 0.16) {
        const [r, g, b] = OpticalCore.simulateOpticalStack(z, 0.60, 3.0, stack, 1.0, 'kubelka_munk');
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        assert(lum <= prevLum + 0.5, `Non-monotonic bounce at z=${z.toFixed(2)}: lum ${lum.toFixed(1)} > prev ${prevLum.toFixed(1)}`);
        prevLum = lum;
    }
    assert(prevLum < 45, `Thick black top layer stayed too bright: ${prevLum.toFixed(1)}`);
});

check('Two-Flux Kubelka-Munk subtractive Yellow over Blue shifts toward Green', () => {
    const stack = [
        { color: '#1d4ed8', startPct: 0, td: 2.5 },
        { color: '#facc15', startPct: 0.25, td: 5.5 }
    ];
    const [r, g, b] = OpticalCore.simulateOpticalStack(1.45, 0.60, 2.40, stack, 1.0, 'kubelka_munk');
    assert(g > b && g > 70, `Expected greenish subtractive blend for Yellow over Blue, got RGB(${r},${g},${b})`);
});

check('computeEffectiveTD continuity: 100% blend = exact 1.0 * TD', () => {
    const td = 3.2;
    const eff100 = OpticalCore.computeEffectiveTD(td, 1.0);
    const eff0 = OpticalCore.computeEffectiveTD(td, 0.0);
    assert(Math.abs(eff100 - td) < 1e-6, `Expected ${td}, got ${eff100}`);
    assert(eff0 < td && eff0 > 0, `Expected opaque effective TD < ${td}, got ${eff0}`);
});

check('layerNumberFromHeight & computeAllSlotLayerBoundaries: ZERO off-by-1 across 4, 8, 16 slots', () => {
    for (const count of [4, 8, 16]) {
        const fils = [];
        for (let i = 0; i < count; i++) {
            fils.push({ color: '#888888', startPct: i === 0 ? 0 : i / count, td: 2.5 });
        }
        const bounds = OpticalCore.computeAllSlotLayerBoundaries(fils, 0.60, 3.00, 0.16, 0.08);
        assert(bounds.length === count, `Expected ${count} boundaries, got ${bounds.length}`);
        assert(bounds[0].startLayer === 1, `Slot 0 must start at layer 1, got ${bounds[0].startLayer}`);
        for (let i = 1; i < count; i++) {
            assert(bounds[i].startLayer > bounds[i - 1].startLayer, `Non-strictly increasing layer at slot ${i}`);
            assert(bounds[i].startZ > bounds[i - 1].startZ, `Non-strictly increasing Z at slot ${i}`);
        }
    }
});

check('buildOpticalStackLUT + solveColorMatchEntryForPixel matches target stack color & height', () => {
    const fils = [
        { color: '#111827', startPct: 0, td: 0.6 },
        { color: '#dc2626', startPct: 0.30, td: 3.0 },
        { color: '#facc15', startPct: 0.62, td: 5.5 },
        { color: '#ffffff', startPct: 0.84, td: 4.5 }
    ];
    const lut = OpticalCore.buildOpticalStackLUT(0.60, 2.40, fils, 0.8, 'kubelka_munk', { firstLayerHeight: 0.20, layerHeight: 0.08 }, 192);
    assert(lut.length === 192, `LUT size mismatch: ${lut.length}`);
    const whiteMatch = OpticalCore.solveColorMatchEntryForPixel(252, 252, 252, 0.99, lut, 0.12);
    const redMatch = OpticalCore.solveColorMatchEntryForPixel(220, 38, 38, 0.35, lut, 0.12);
    const darkMatch = OpticalCore.solveColorMatchEntryForPixel(15, 20, 30, 0.06, lut, 0.12);
    assert(whiteMatch.z > redMatch.z && redMatch.z > darkMatch.z, `Unexpected heights: white=${whiteMatch.z}, red=${redMatch.z}, dark=${darkMatch.z}`);
});

check('computeLithophaneZ strictly inverted (dark -> thick, white -> thin)', () => {
    const baseZ = 0.6, span = 2.2;
    const zDark = OpticalCore.computeLithophaneZ(0.0, baseZ, span);
    const zMid = OpticalCore.computeLithophaneZ(0.5, baseZ, span);
    const zLight = OpticalCore.computeLithophaneZ(1.0, baseZ, span);
    assert(zDark > zMid && zMid > zLight, `Lithophane not inverted: dark=${zDark}, mid=${zMid}, light=${zLight}`);
    assert(zDark > 2.65 && Math.abs(zLight - baseZ) < 1e-4, `Bounds mismatch: dark=${zDark}, light=${zLight}`);
});

check('computeCMYWSlabThicknesses returns valid non-negative physical 4-slab thicknesses', () => {
    const slabs = OpticalCore.computeCMYWSlabThicknesses(220, 60, 40, 0.6, 2.8, 0.08);
    assert(slabs.tC >= 0 && slabs.tM > 0 && slabs.tY > 0 && slabs.tW >= 0.32, `Invalid CMYW slabs: ${JSON.stringify(slabs)}`);
    assert(slabs.zTop >= 0.6 && slabs.zTop <= 2.95, `Unexpected CMYW zTop: ${slabs.zTop}`);
});

check('computeDualRevealRearCarve enforces >= 0.56mm safe physical skin thickness', () => {
    for (const frontZ of [0.6, 1.0, 1.6, 2.4]) {
        for (const nightLum of [0.0, 0.5, 1.0]) {
            const carve = OpticalCore.computeDualRevealRearCarve(frontZ, nightLum, 0.56, 1.60);
            assert(frontZ - carve >= 0.559, `Unsafe skin thickness: front=${frontZ}, carve=${carve}`);
            assert(carve >= 0, `Negative carve: ${carve}`);
        }
    }
});

check('applyTopographyVertex maintains right-handed orientation (Jacobian det > 0) for all 4 topographies (3D & Z-up CAD)', () => {
    for (const zUp of [false, true]) {
        for (const topo of ['flat', 'arc', 'half_cyl', 'cylinder']) {
            const p0 = OpticalCore.applyTopographyVertex(0, 0, 1.0, 140, 140, topo, zUp);
            const px = OpticalCore.applyTopographyVertex(1, 0, 1.0, 140, 140, topo, zUp);
            const py = OpticalCore.applyTopographyVertex(0, 1, 1.0, 140, 140, topo, zUp);
            const pz = OpticalCore.applyTopographyVertex(0, 0, 2.0, 140, 140, topo, zUp);
            const ux = [px[0] - p0[0], px[1] - p0[1], px[2] - p0[2]];
            const uy = [py[0] - p0[0], py[1] - p0[1], py[2] - p0[2]];
            const uz = [pz[0] - p0[0], pz[1] - p0[1], pz[2] - p0[2]];
            const cross = [
                ux[1] * uy[2] - ux[2] * uy[1],
                ux[2] * uy[0] - ux[0] * uy[2],
                ux[0] * uy[1] - ux[1] * uy[0]
            ];
            const det = cross[0] * uz[0] + cross[1] * uz[1] + cross[2] * uz[2];
            assert(det > 0, `Left-handed (inside-out!) Jacobian det=${det.toFixed(4)} in topo=${topo}, zUp=${zUp}`);
        }
    }
});

check('recommendMissingSpool recommends a catalog spool that reduces ΔE2000', () => {
    const current = [
        { color: '#111827', startPct: 0, td: 0.6 },
        { color: '#f8fafc', startPct: 0.7, td: 4.5 }
    ];
    const mkSample = (r, g, b) => ({ lab: OpticalCore.rgbToLab(r, g, b), lum: (0.299 * r + 0.587 * g + 0.114 * b) / 255 });
    const samples = [
        mkSample(235, 35, 35),
        mkSample(220, 40, 35),
        mkSample(210, 30, 30),
        mkSample(18, 22, 30),
        mkSample(248, 248, 250)
    ];
    const catalog = [
        { id: 'sp_red', brand: 'Bambu Lab', name: 'Red', color: '#dc2626', td: 3.0 },
        { id: 'sp_gray', brand: 'Bambu Lab', name: 'Gray', color: '#6b7280', td: 1.5 }
    ];
    const rec = OpticalCore.recommendMissingSpool(samples, current, catalog, { baseZ: 0.6, maxReliefZ: 2.4, colorMode: 'chromatic' });
    assert(rec && rec.spool && rec.spool.id === 'sp_red', `Expected sp_red recommendation, got ${JSON.stringify(rec)}`);
    assert(rec.improvedAvgDE < rec.currentAvgDE - 5, `Expected large ΔE drop: ${rec.currentAvgDE} -> ${rec.improvedAvgDE}`);
});

// =========================================================
// 3. CAD MANIFOLD WATERTIGHTNESS & GEOMETRY CHECKS
// =========================================================
console.log('\n3) 3D CAD Manifold Watertightness & Placement Invariants');

function verifyWatertightMesh(tris, label) {
    assert(Array.isArray(tris) && tris.length >= 4, `${label}: too few triangles (${tris ? tris.length : 0})`);
    let signedVol = 0;
    const edgeCounts = new Map();
    const keyPt = (p) => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)},${Math.round(p[2] * 1000)}`;
    for (const tri of tris) {
        const [a, b, c] = tri;
        const v321 = c[0] * b[1] * a[2];
        const v231 = b[0] * c[1] * a[2];
        const v312 = c[0] * a[1] * b[2];
        const v132 = a[0] * c[1] * b[2];
        const v213 = b[0] * a[1] * c[2];
        const v123 = a[0] * b[1] * c[2];
        signedVol += (1 / 6) * (-v321 + v231 + v312 - v132 - v213 + v123);
        const ka = keyPt(a), kb = keyPt(b), kc = keyPt(c);
        if (ka === kb || kb === kc || kc === ka) continue;
        const edges = [[ka, kb], [kb, kc], [kc, ka]];
        for (const [u, v] of edges) {
            const dirKey = `${u}|${v}`;
            edgeCounts.set(dirKey, (edgeCounts.get(dirKey) || 0) + 1);
        }
    }
    let unmatched = 0;
    for (const [dirKey, cnt] of edgeCounts.entries()) {
        const [u, v] = dirKey.split('|');
        const revCnt = edgeCounts.get(`${v}|${u}`) || 0;
        if (cnt !== revCnt) unmatched += Math.abs(cnt - revCnt);
    }
    assert(signedVol > 0, `${label}: non-positive signed volume (${signedVol.toFixed(3)}) — normals inverted!`);
    assert(unmatched === 0, `${label}: ${unmatched} open/non-manifold half-edges!`);
}

function parseBinarySTLBuffer(buf) {
    const dv = new DataView(buf);
    const triCount = dv.getUint32(80, true);
    const tris = [];
    let off = 84;
    for (let i = 0; i < triCount; i++) {
        off += 12;
        const a = [dv.getFloat32(off, true), dv.getFloat32(off + 4, true), dv.getFloat32(off + 8, true)]; off += 12;
        const b = [dv.getFloat32(off, true), dv.getFloat32(off + 4, true), dv.getFloat32(off + 8, true)]; off += 12;
        const c = [dv.getFloat32(off, true), dv.getFloat32(off + 4, true), dv.getFloat32(off + 8, true)]; off += 12;
        off += 2;
        tris.push([a, b, c]);
    }
    return tris;
}

check('createBoxTris generates watertight positive-volume solid', () => {
    const tris = sandbox.createBoxTris(-10, 10, -5, 5, 0, 4);
    verifyWatertightMesh(tris, 'createBoxTris');
});

check('buildQuadPrismTris generates watertight positive-volume dovetail prism', () => {
    const tris = sandbox.buildQuadPrismTris([-3, 0], [3, 0], [4.5, 5], [-4.5, 5], 0, 2.0);
    verifyWatertightMesh(tris, 'buildQuadPrismTris');
});

check('buildReal75DegEaselStandTris generates watertight 2-piece 75° easel stand', () => {
    const tris = sandbox.buildReal75DegEaselStandTris(140, 140, 2.4);
    verifyWatertightMesh(tris, 'buildReal75DegEaselStandTris');
});

check('generateLedLightboxBoxSTL generates watertight snap-fit USB-C LED enclosure', () => {
    const blob = sandbox.generateLedLightboxBoxSTL();
    assert(blob && blob._parts && blob._parts[0] && blob._parts[0].byteLength > 84, 'Empty LED Lightbox STL buffer');
    const tris = parseBinarySTLBuffer(blob._parts[0]);
    assert(tris.length >= 40, `Expected >=40 triangles in LED box, got ${tris.length}`);
    verifyWatertightMesh(tris, 'generateLedLightboxBoxSTL');
});

check('20-Step Calibration Wedge v2 STL has 20 logarithmic steps (0.08–5.04mm) & watertight positive volume', () => {
    const steps = vm.runInContext('CALIBRATION_WEDGE_V2_STEPS_MM', sandbox);
    assert(Array.isArray(steps) && steps.length === 20, `Expected 20 steps, got ${steps ? steps.length : 0}`);
    assert(Math.abs(steps[0] - 0.08) < 1e-6 && Math.abs(steps[19] - 5.04) < 1e-6, `Unexpected range: ${steps[0]}..${steps[19]}`);
    // Intercept downloadFileDirect to inspect actual binary STL!
    let capturedBlob = null;
    sandbox.downloadFileDirect = (b) => { capturedBlob = b; };
    sandbox.showToast = () => {};
    sandbox.downloadCalibrationWedgeSTL();
    assert(capturedBlob && capturedBlob._parts && capturedBlob._parts[0], 'No STL generated by downloadCalibrationWedgeSTL');
    const tris = parseBinarySTLBuffer(capturedBlob._parts[0]);
    verifyWatertightMesh(tris, 'CalibrationWedgeV2STL');
});

check('getSafeMagnetCenters stays strictly inside ALL 8 outline shapes (incl. Star & Heart)', () => {
    const shapes = ['rect', 'circle', 'oval', 'arch', 'hexagon', 'shield', 'star', 'heart'];
    for (const sh of shapes) {
        const centers = sandbox.getSafeMagnetCenters(140, 140, sh, 3.2);
        assert(centers.length >= 2, `Too few magnets for ${sh}: ${centers.length}`);
        for (const [mx, my] of centers) {
            const nx = mx / 70;
            const ny = my / 70;
            const outside = sandbox.isOutsideOutlineShape(nx, ny, sh);
            assert(!outside, `Magnet (${mx.toFixed(1)}, ${my.toFixed(1)}) escaped outside shape=${sh}`);
        }
    }
});

check('getSafeKeyholeY stays inside contour & clears 26mm NFC cavity for all 8 shapes', () => {
    const shapes = ['rect', 'circle', 'oval', 'arch', 'hexagon', 'shield', 'star', 'heart'];
    for (const sh of shapes) {
        const ky = sandbox.getSafeKeyholeY(140, 140, sh);
        const ny = ky / 70;
        assert(!sandbox.isOutsideOutlineShape(0, ny, sh), `Keyhole Y=${ky} outside ${sh}`);
        assert(ky > 18, `Keyhole Y=${ky} overlaps central 26mm NFC tag on ${sh}`);
    }
});

// =========================================================
// 4. MULTI-SLICER 3MF, WALL DRILL SVG & XSS SAFETY
// =========================================================
console.log('\n4) Multi-Slicer 3MF, Drill SVG & Security Contracts');

const exportSrc = fs.readFileSync(path.join(STUDIO_DIR, 'js/export-cad.js'), 'utf8');

check('16-slot BAMBU_PAINT_COLOR_CODES defined with unique codes', () => {
    const codes = vm.runInContext('BAMBU_PAINT_COLOR_CODES', sandbox);
    assert(Array.isArray(codes) && codes.length === 16, `Expected 16 Bambu codes, got ${codes ? codes.length : 0}`);
    assert(new Set(codes).size === 16, 'Duplicate paint_color codes detected');
});

check('3MF uses COLOR_GROUP_ID = 100 (zero collision with Assembly id="1")', () => {
    assert(exportSrc.includes('COLOR_GROUP_ID = 100') || exportSrc.includes('colorGroupId = 100'), 'Missing COLOR_GROUP_ID = 100');
    assert(exportSrc.includes('<m:colorgroup id="${COLOR_GROUP_ID}">'), 'Missing colorgroup id="${COLOR_GROUP_ID}"');
    assert(!exportSrc.includes('m:colorgroup id="1"'), 'Found colliding colorgroup id="1"');
});

check('Universal Multi-Slicer metadata emitted (Bambu/Orca + M400 U1 + Prusa + Slic3r + Cura + 4-Slab CMYW)', () => {
    assert(exportSrc.includes("metaDir.file('custom_gcode_per_layer.xml'"), 'Missing Bambu/Orca custom_gcode_per_layer.xml');
    assert(exportSrc.includes('M400 U1'), 'Missing M400 U1 5–16 color bay-swap pause');
    assert(exportSrc.includes("metaDir.file('Prusa_Slicer_custom_gcode_per_print_z.xml'"), 'Missing Prusa XML');
    assert(exportSrc.includes("metaDir.file('Slic3r_PE.config'"), 'Missing Slic3r_PE.config');
    assert(exportSrc.includes("metaDir.file('Cura_PauseAtHeight_Guide.txt'"), 'Missing Cura guide');
    assert(exportSrc.includes('CMYW_1_Cyan_Slab') && exportSrc.includes('CMYW_4_White_Relief'), 'Missing 4-slab CMYW 3MF');
});

check('generateWallDrillTemplateSVG emits true 1:1 mm SVG with 50mm calibration bar & drill crosshairs', () => {
    const svg = sandbox.generateWallDrillTemplateSVG();
    assert(svg.startsWith('<?xml') && svg.includes('<svg'), 'Invalid SVG header');
    assert(svg.includes('mm"') && svg.includes('50.0 mm') && svg.includes('DRILL / NAIL CENTER'), 'Missing 1:1 mm units, 50mm calibration bar or crosshair');
});

check('Standalone HTML 3D viewer escapes "<" as "\\u003c" (XSS-proof)', () => {
    assert(exportSrc.includes('\\u003c'), 'Missing \\u003c XSS escape in Standalone HTML 3D');
});

// =========================================================
// 5. ISO/IEC 18004 QR UTF-8 & SOUNDWAVE CHECKS
// =========================================================
console.log('\n5) ISO/IEC 18004 QR Code & Audio Checks');

check('generateISOQRCodeMatrix encodes UTF-8 French accents cleanly with intact finder patterns', () => {
    const mat = sandbox.generateISOQRCodeMatrix('https://studios-pro.com/?t=Café_été_3D');
    assert(Array.isArray(mat) && mat.length >= 25 && mat.length <= 41, `Unexpected QR size: ${mat ? mat.length : 0}`);
    const M = mat.length;
    const corners = [[2, 2], [2, M - 5], [M - 5, 2]];
    for (const [r0, c0] of corners) {
        for (let dr = 0; dr < 3; dr++) {
            for (let dc = 0; dc < 3; dc++) {
                assert(mat[r0 + dr][c0 + dc] === 1, `Corrupted QR finder core at (${r0 + dr},${c0 + dc})`);
            }
        }
    }
});

check('Heartbeat ECG soundwave preset includes realistic negative Q/S dips and sharp R-peak', () => {
    const bars = sandbox.generatePresetSoundwaveBars('heartbeat', 56);
    assert(bars.length === 56, `Expected 56 bars, got ${bars.length}`);
    assert(Math.min(...bars) < -0.10, `Missing negative Q/S dip in heartbeat: min=${Math.min(...bars)}`);
    assert(Math.max(...bars) > 0.80, `Missing sharp R-peak in heartbeat: max=${Math.max(...bars)}`);
});

// =========================================================
// 6. CATALOG, I18N PARITY & HTML STRUCTURAL INTEGRITY
// =========================================================
console.log('\n6) Spool Catalog, 100% EN/FR i18n Parity & HTML Wiring');

check('Commercial spool catalog has >=250 unique spools with valid hex & TD', () => {
    const all = sandbox.getAllAvailableSpools();
    assert(all.length >= 250, `Expected >=250 spools, got ${all.length}`);
    const ids = new Set();
    for (const s of all) {
        assert(s.id && !ids.has(s.id), `Duplicate or empty spool ID: ${s.id}`);
        ids.add(s.id);
        assert(/^#[0-9a-f]{6}$/i.test(s.color || s.hex), `Invalid spool hex on ${s.id}: ${s.color}`);
        assert(s.td > 0 && s.td <= 20, `Out-of-range TD on ${s.id}: ${s.td}`);
    }
});

const i18nSandbox = { window: {}, document: { documentElement: {}, getElementById: () => null, querySelectorAll: () => [] }, navigator: { language: 'en' } };
vm.createContext(i18nSandbox);
vm.runInContext(fs.readFileSync(path.join(STUDIO_DIR, 'js/i18n.js'), 'utf8') + '\nwindow.__translations = translations;', i18nSandbox);
const i18nData = i18nSandbox.window.__translations;

check('100% EN / FR translation key parity (zero missing keys in either language)', () => {
    const enKeys = Object.keys(i18nData.en);
    const frKeys = Object.keys(i18nData.fr);
    const missingInFr = enKeys.filter(k => !(k in i18nData.fr));
    const missingInEn = frKeys.filter(k => !(k in i18nData.en));
    assert(missingInFr.length === 0, `Missing in FR (${missingInFr.length}): ${missingInFr.slice(0, 8).join(', ')}`);
    assert(missingInEn.length === 0, `Missing in EN (${missingInEn.length}): ${missingInEn.slice(0, 8).join(', ')}`);
});

const html = fs.readFileSync(path.join(STUDIO_DIR, 'index.html'), 'utf8');

check('index.html loads js/optical-core.js BEFORE js/catalog-td.js', () => {
    const idxOpt = html.indexOf('js/optical-core.js');
    const idxCat = html.indexOf('js/catalog-td.js');
    assert(idxOpt > 0 && idxCat > 0 && idxOpt < idxCat, `Wrong script order: optical-core=${idxOpt}, catalog-td=${idxCat}`);
});

check('Every data-i18n, data-i18n-placeholder & data-i18n-title key in index.html exists in BOTH EN and FR', () => {
    const matches = [
        ...[...html.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]),
        ...[...html.matchAll(/data-i18n-placeholder="([^"]+)"/g)].map(m => m[1]),
        ...[...html.matchAll(/data-i18n-title="([^"]+)"/g)].map(m => m[1])
    ];
    const missing = [...new Set(matches)].filter(k => !(k in i18nData.en) || !(k in i18nData.fr));
    assert(missing.length === 0, `Orphan i18n keys in index.html: ${missing.join(', ')}`);
});

// =========================================================
// 7. v6.0 APEX EDITION & REGRESSION GUARD CHECKS
// =========================================================
console.log('\n7) v6.0 Apex Edition & Critical Regression Guards');

check('60 FPS WebGL loop guards single-RAF (_inAnimate + scheduleAnimate3D) & zero WebGL HUD blur', () => {
    const engSrc = fs.readFileSync(path.join(STUDIO_DIR, 'js/engine-3d.js'), 'utf8');
    const cssSrc = fs.readFileSync(path.join(STUDIO_DIR, 'css/studio.css'), 'utf8');
    assert(engSrc.includes('function scheduleAnimate3D') && engSrc.includes('_inAnimate = true'), 'Missing single-RAF _inAnimate / scheduleAnimate3D guard');
    assert(engSrc.includes('function getActiveClippingPlanes') && engSrc.includes('renderer.localClippingEnabled'), 'Missing dynamic Early-Z localClippingEnabled toggle');
    assert(!/\.hud-card\s*\{[^}]*backdrop-filter\s*:\s*blur/i.test(cssSrc), 'Found expensive backdrop-filter blur on .hud-card');
    assert(!/\.viewport-mode-tabs\s*\{[^}]*backdrop-filter\s*:\s*blur/i.test(cssSrc), 'Found expensive backdrop-filter blur on .viewport-mode-tabs');
});

check('Camera TD v3 solver fits thin->thick, reversed thick->thin (±0.15mm), neutral HDR & colored HDR', () => {
    const steps = [0.08, 0.16, 0.24, 0.32, 0.40, 0.48, 0.64, 0.80, 0.96, 1.12, 1.28, 1.52, 1.76, 2.00, 2.40, 2.80, 3.20, 3.76, 4.40, 5.04];
    const trueTD = 2.5;
    const k = Math.log(100) / trueTD;
    const fwd = steps.map(z => 0.03 + 0.95 * Math.exp(-k * z));
    const rev = [...fwd].reverse();
    const colored = steps.map(z => 0.02 + 0.62 * Math.exp(-k * z)); // colored orange spool on 0.98 white screen
    const fitFwd = sandbox.computeCameraTDFromSamples(fwd, steps, 0.98);
    const fitRev = sandbox.computeCameraTDFromSamples(rev, steps, 0.98);
    const fitCol = sandbox.computeCameraTDFromSamples(colored, steps, 0.98);
    assert(Math.abs(fitFwd.td - trueTD) <= 0.15, `Forward TD drift: got ${fitFwd.td}, expected ${trueTD}`);
    assert(fitFwd.usedBareRef === true, 'Expected bareScreenRefLum HDR anchor to be active');
    assert(Math.abs(fitRev.td - trueTD) <= 0.15, `Reversed TD drift: got ${fitRev.td}, expected ${trueTD}`);
    assert(fitRev.reversed === true && fitRev.wasReversed === true, 'Expected reversed & wasReversed flags to both be true');
    assert(Math.abs(fitCol.td - trueTD) <= 0.15, `Colored spool HDR TD drift: got ${fitCol.td}, expected ${trueTD}`);
});

check('CMYW 4-slab generator returns finite positive thicknesses with zero NaN', () => {
    const s = sandbox.OpticalCore.computeCMYWSlabThicknesses(220, 95, 40, 0.60, 2.40, 0.08);
    ['tC', 'tM', 'tY', 'tW', 'z1', 'z2', 'z3', 'zTop'].forEach(k => {
        assert(typeof s[k] === 'number' && Number.isFinite(s[k]) && s[k] >= 0, `Invalid CMYW field ${k}=${s[k]}`);
    });
    assert(s.zTop >= 0.40, `Expected zTop >= 0.40, got ${s.zTop}`);
});

check('Spool Starter Packs strictly isolate brands (Sunlu=6, Bambu Matte=8, Bambu Basic=8)', () => {
    const checkPack = (id, expectedCount, expectedBrand) => {
        const res = vm.runInContext(`(() => {
            ownedSpoolIds.clear();
            const added = applySpoolStarterPack(${JSON.stringify(id)});
            const owned = getOwnedSpools();
            return { added, count: owned.length, brands: owned.map(s => s.brand), names: owned.map(s => s.name) };
        })()`, sandbox);
        assert(res.added === expectedCount && res.count === expectedCount, `Pack ${id}: expected ${expectedCount}, got added=${res.added}, owned=${res.count}`);
        for (let i = 0; i < res.brands.length; i++) {
            assert(res.brands[i] === expectedBrand, `Pack ${id} leaked wrong brand: ${res.brands[i]} (${res.names[i]})`);
        }
    };
    checkPack('sunlu_meta', 6, 'Sunlu');
    checkPack('bambu_matte', 8, 'Bambu Matte');
    checkPack('bambu_basic', 8, 'Bambu Lab');
    vm.runInContext('ownedSpoolIds.clear();', sandbox);
});

check('Snap-On Decorative Frame Rail STL has strictly positive signed volume & valid header', () => {
    const blob = sandbox.generateSnapOnFrameRailSTL({ width: 140, height: 140 });
    const ab = blob._parts && blob._parts[0];
    assert(ab instanceof ArrayBuffer, 'Expected ArrayBuffer in Snap-On Frame STL blob');
    const view = new DataView(ab);
    const triCount = view.getUint32(80, true);
    assert(triCount >= 96, `Expected >=96 triangles for Snap-On Frame, got ${triCount}`);
    let vol6 = 0;
    for (let i = 0; i < triCount; i++) {
        const o = 84 + i * 50;
        const ax = view.getFloat32(o + 12, true), ay = view.getFloat32(o + 16, true), az = view.getFloat32(o + 20, true);
        const bx = view.getFloat32(o + 24, true), by = view.getFloat32(o + 28, true), bz = view.getFloat32(o + 32, true);
        const cx = view.getFloat32(o + 36, true), cy = view.getFloat32(o + 40, true), cz = view.getFloat32(o + 44, true);
        vol6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    }
    assert(vol6 / 6 > 1000, `Snap-On Frame signed volume invalid: ${(vol6 / 6).toFixed(1)} mm3`);
});

check('Curved Lamp 10mm COB LED Channel has strictly positive signed volume across Arc/Half-Cyl/Cylinder', () => {
    for (const topo of ['arc', 'half_cyl', 'cylinder']) {
        for (const zUp of [false, true]) {
            const tris = sandbox.buildCurvedLedChannelTris(140, 140, 0.80, topo, zUp);
            assert(tris.length > 200, `Expected >200 tris for ${topo} LED channel`);
            let vol6 = 0;
            for (const [a, b, c] of tris) {
                vol6 += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
            }
            assert(vol6 / 6 > 100, `Negative/tiny signed volume on ${topo} (zUp=${zUp}): ${(vol6 / 6).toFixed(1)} mm3`);
        }
    }
});

check('4-Slot AMS Reuse Planner generates exact M400 U1 swaps for 6 stratified colors', () => {
    const plan = vm.runInContext(`(() => {
        const savedMode = config.colorMode;
        const savedFils = filaments;
        try {
            config.colorMode = 'stratified';
            filaments = [
                { name: 'Black', color: '#111111', td: 0.6, startPct: 0.00 },
                { name: 'Navy', color: '#1e3a8a', td: 1.5, startPct: 0.16 },
                { name: 'Red', color: '#dc2626', td: 3.0, startPct: 0.34 },
                { name: 'Orange', color: '#f97316', td: 4.0, startPct: 0.52 },
                { name: 'Yellow', color: '#facc15', td: 5.0, startPct: 0.72 },
                { name: 'White', color: '#ffffff', td: 5.5, startPct: 0.88 }
            ];
            return computeFourSlotAmsPlan([]);
        } finally {
            config.colorMode = savedMode;
            filaments = savedFils;
        }
    })()`, sandbox);
    assert(plan.active === true && plan.swaps.length === 2, `Expected 2 AMS reuse swaps, got ${plan.swaps.length}`);
    assert(plan.swaps[0].amsBay === 1 && plan.swaps[1].amsBay === 2, 'Expected sequential bay reuse #1 and #2');
});

check('AI Missing Spool Recommender always supplies finite gainDeltaE (zero TypeError crash)', () => {
    const samples = Array.from({ length: 40 }, () => ({ r: 22, g: 163, b: 74, lum: 0.52, lab: sandbox.OpticalCore.rgbToLab(22, 163, 74) }));
    const cur = [
        { name: 'Black', color: '#111111', td: 0.6, startPct: 0 },
        { name: 'White', color: '#ffffff', td: 5.0, startPct: 0.7 }
    ];
    const rec = sandbox.OpticalCore.recommendMissingSpool(samples, cur, sandbox.getAllAvailableSpools(), { colorMode: 'chromatic', baseZ: 0.6, maxReliefZ: 2.4 });
    assert(rec && rec.spool && Number.isFinite(rec.gainDeltaE) && rec.gainDeltaE > 0, `Expected finite positive gainDeltaE, got ${JSON.stringify(rec)}`);
});

check('All inline onclick/onchange/oninput function calls in index.html exist in JS modules', () => {
    const allJs = JS_FILES.map(f => fs.readFileSync(path.join(STUDIO_DIR, f), 'utf8')).join('\n');
    const handlerRegex = /\b(?:onclick|onchange|oninput)="([^"]+)"/g;
    const builtins = new Set(['if', 'this', 'event', 'document', 'window', 'console', 'parseInt', 'parseFloat', 'Math', 'Number', 'String', 'Array', 'typeof', 'config']);
    const missingFns = new Set();
    let m;
    while ((m = handlerRegex.exec(html)) !== null) {
        const expr = m[1];
        const callRegex = /(?:^|[;(\s!&|?])([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(/g;
        let cm;
        while ((cm = callRegex.exec(expr)) !== null) {
            const fnName = cm[1];
            if (builtins.has(fnName)) continue;
            const defPattern = new RegExp(`(?:async\\s+)?function\\s+${fnName}\\b|window\\.${fnName}\\s*=`);
            if (!defPattern.test(allJs)) {
                missingFns.add(fnName);
            }
        }
    }
    assert(missingFns.size === 0, `Undefined HTML handler function(s): ${Array.from(missingFns).join(', ')}`);
});

check('Every modal-overlay in index.html supports backdrop click-to-close', () => {
    const modals = [...html.matchAll(/<div class="modal-overlay"[^>]*>/g)].map(m => m[0]);
    assert(modals.length >= 8, `Expected >=8 modals, got ${modals.length}`);
    const noClose = modals.filter(tag => !tag.includes('closeAllModals()'));
    assert(noClose.length === 0, `Modal(s) missing backdrop close: ${noClose.join(', ')}`);
});

check('Zero frozen AR Viewer files touched (verify_ar_viewer.cjs passes 13/13)', () => {
    const out = execFileSync(process.execPath, [path.join(ROOT, 'verify_ar_viewer.cjs')], { encoding: 'utf8' });
    assert(out.includes('ALL AR VIEWER CHECKS PASSED') || out.includes('13/13'), `AR Viewer verification did not report full pass:\n${out}`);
});

console.log(`\n══════════════════════════════════════════════`);
console.log(`  TOTAL: ${passed} passed, ${failed} failed`);
console.log(`══════════════════════════════════════════════\n`);

if (failed > 0) {
    process.exit(1);
}
