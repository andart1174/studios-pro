// ==========================================
// 🧊 MESH ENGINE: TOPOLOGY, BVH, ADAPTIVE SUBDIVISION, 3MF PARSER & HISTORY
// ==========================================
let scene, camera, renderer, controls;
let currentMesh = null;
let triangleColors = null;
let curvatureScores = null;
let aoScores = null;
let wallThicknessScores = null;
let meshTopology = null;
let spatialGrid = null;

let colorHistory = [];
let historyIndex = -1;
let currentGeoGen = 0;
const MAX_HISTORY_STATES = 40;
const MAX_GEO_SNAPSHOTS = 8;

// Reusable scratch objects for zero-GC BVH queries
const _bvhQuerySphere = new THREE.Sphere();
const _bvhTmpA = new THREE.Vector3();
const _bvhTmpB = new THREE.Vector3();
const _bvhTmpC = new THREE.Vector3();
let _deferredStatsTimer = null;

// Print Up-Axis convention in 3D view ('y' is vertical up in Three.js)
let printUpAxis = 'y';
let isCustomUploadedModel = false;
let _topologyDirty = false;
let _pendingColorMinFace = Infinity;
let _pendingColorMaxFace = -1;
let _pendingPbrMinFace = Infinity;
let _pendingPbrMaxFace = -1;

// Canonical face-index mapper (three-mesh-bvh@0.5.10 permutes geometry.index in place!)
function mapBvhTriToOrigFace(geom, triIndex) {
    if (geom && geom.index && geom.index.array) {
        const arr = geom.index.array;
        const idx = triIndex * 3;
        if (idx >= 0 && idx < arr.length) return (arr[idx] / 3) | 0;
    }
    return triIndex;
}

function mapHitFaceIndex(hit, geom) {
    if (!hit) return -1;
    if (hit.face && typeof hit.face.a === 'number' && Number.isFinite(hit.face.a)) {
        return (hit.face.a / 3) | 0;
    }
    if (typeof hit.faceIndex === 'number') {
        return mapBvhTriToOrigFace(geom || (hit.object && hit.object.geometry), hit.faceIndex);
    }
    return -1;
}

// Strip triangles containing NaN/Infinity vertices so alignGeometryToBed never poisons the mesh
function sanitizeNonIndexedGeometry(geometry, colorsArr = null) {
    if (!geometry || !geometry.attributes || !geometry.attributes.position) {
        return { geometry, colors: colorsArr, dropped: 0 };
    }
    const pos = geometry.attributes.position.array;
    const faceCount = (pos.length / 9) | 0;
    let hasBad = false;
    for (let i = 0; i < faceCount * 9; i++) {
        if (!Number.isFinite(pos[i])) { hasBad = true; break; }
    }
    if (!hasBad) return { geometry, colors: colorsArr, dropped: 0 };

    const cleanPos = [];
    const cleanColors = (colorsArr && colorsArr.length >= faceCount) ? [] : null;
    let dropped = 0;
    for (let f = 0; f < faceCount; f++) {
        const b = f * 9;
        let ok = true;
        for (let k = 0; k < 9; k++) {
            if (!Number.isFinite(pos[b + k])) { ok = false; break; }
        }
        if (!ok) { dropped++; continue; }
        cleanPos.push(pos[b], pos[b + 1], pos[b + 2], pos[b + 3], pos[b + 4], pos[b + 5], pos[b + 6], pos[b + 7], pos[b + 8]);
        if (cleanColors) cleanColors.push(colorsArr[f]);
    }
    const nextGeom = new THREE.BufferGeometry();
    nextGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cleanPos), 3));
    if (geometry.disposeBoundsTree) geometry.disposeBoundsTree();
    geometry.dispose();
    return {
        geometry: nextGeom,
        colors: cleanColors ? new Uint8Array(cleanColors) : colorsArr,
        dropped
    };
}

// Reset pending buffer update ranges after a WebGL frame renders
function resetPendingBufferRanges() {
    _pendingColorMinFace = Infinity;
    _pendingColorMaxFace = -1;
    _pendingPbrMinFace = Infinity;
    _pendingPbrMaxFace = -1;
}

// Align geometry horizontally centered on X/Z and sitting flush on print bed Y = 0
function alignGeometryToBed(geometry) {
    if (!geometry || !geometry.attributes || !geometry.attributes.position) return;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (!box || !Number.isFinite(box.min.x) || !Number.isFinite(box.min.y) || !Number.isFinite(box.min.z)) return;
    const cx = (box.min.x + box.max.x) * 0.5;
    const cz = (box.min.z + box.max.z) * 0.5;
    const minY = box.min.y;
    geometry.translate(-cx, -minY, -cz);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
}

// Sync multiCopyGroup clones immediately whenever currentMesh.geometry is swapped (prevents rendering disposed VBOs)
function syncMultiCopyGeometries(newGeom) {
    if (typeof multiCopyGroup !== 'undefined' && multiCopyGroup && multiCopyGroup.children && newGeom) {
        for (let i = 0; i < multiCopyGroup.children.length; i++) {
            const ch = multiCopyGroup.children[i];
            if (ch && ch.isMesh) ch.geometry = newGeom;
        }
    }
}

if (typeof MeshBVHLib !== 'undefined') {
    THREE.BufferGeometry.prototype.computeBoundsTree = MeshBVHLib.computeBoundsTree;
    THREE.BufferGeometry.prototype.disposeBoundsTree = MeshBVHLib.disposeBoundsTree;
    THREE.Mesh.prototype.raycast = MeshBVHLib.acceleratedRaycast;
}

const raycaster = new THREE.Raycaster();
raycaster.firstHitOnly = true;
const mouse = new THREE.Vector2();

// Exact squared distance from point P to triangle (A, B, C)
function pointTriangleDistSq(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz) {
    const abx = bx - ax, aby = by - ay, abz = bz - az;
    const acx = cx - ax, acy = cy - ay, acz = cz - az;
    const apx = px - ax, apy = py - ay, apz = pz - az;

    const d1 = abx * apx + aby * apy + abz * apz;
    const d2 = acx * apx + acy * apy + acz * apz;
    if (d1 <= 0 && d2 <= 0) return apx * apx + apy * apy + apz * apz;

    const bpx = px - bx, bpy = py - by, bpz = pz - bz;
    const d3 = abx * bpx + aby * bpy + abz * bpz;
    const d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) return bpx * bpx + bpy * bpy + bpz * bpz;

    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) {
        const v = d1 / (d1 - d3);
        const qx = ax + v * abx - px, qy = ay + v * aby - py, qz = az + v * abz - pz;
        return qx * qx + qy * qy + qz * qz;
    }

    const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
    const d5 = abx * cpx + aby * cpy + abz * cpz;
    const d6 = acx * cpx + acy * cpy + acz * cpz;
    if (d6 >= 0 && d5 <= d6) return cpx * cpx + cpy * cpy + cpz * cpz;

    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) {
        const w = d2 / (d2 - d6);
        const qx = ax + w * acx - px, qy = ay + w * acy - py, qz = az + w * acz - pz;
        return qx * qx + qy * qy + qz * qz;
    }

    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) {
        const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
        const qx = bx + w * (cx - bx) - px, qy = by + w * (cy - by) - py, qz = bz + w * (cz - bz) - pz;
        return qx * qx + qy * qy + qz * qz;
    }

    const denom = 1 / (va + vb + vc);
    const v = vb * denom;
    const w = vc * denom;
    const qx = ax + abx * v + acx * w - px;
    const qy = ay + aby * v + acy * w - py;
    const qz = az + abz * v + acz * w - pz;
    return qx * qx + qy * qy + qz * qz;
}

// Zero-RAM BVH-backed SpatialGrid (uses three-mesh-bvh shapecast when available, saving 60-150 MB RAM & instant rebuilds!)
class SpatialGrid {
    constructor(geometry, resolution = 32) {
        this.geometry = geometry;
        this.posArr = geometry.attributes.position.array;
        this.faceCount = (geometry.attributes.position.count / 3) | 0;
        this.useBVH = !!(geometry.boundsTree && typeof geometry.boundsTree.shapecast === 'function');
        this._faceCenters = null;
        if (this.useBVH) return;

        // Lightweight fallback grid only if MeshBVHLib failed to load
        this.res = Math.min(24, resolution);
        geometry.computeBoundingBox();
        this.min = geometry.boundingBox.min.clone();
        this.max = geometry.boundingBox.max.clone();
        const sizeX = Math.max(this.max.x - this.min.x, 0.001);
        const sizeY = Math.max(this.max.y - this.min.y, 0.001);
        const sizeZ = Math.max(this.max.z - this.min.z, 0.001);
        this.cellSizeX = sizeX / this.res;
        this.cellSizeY = sizeY / this.res;
        this.cellSizeZ = sizeZ / this.res;
        this.cells = new Array(this.res * this.res * this.res);
        this.seenStamp = new Uint32Array(this.faceCount);
        this.stampGen = 1;

        for (let f = 0; f < this.faceCount; f++) {
            const idx = f * 9;
            const x0 = this.posArr[idx],     y0 = this.posArr[idx + 1], z0 = this.posArr[idx + 2];
            const x1 = this.posArr[idx + 3], y1 = this.posArr[idx + 4], z1 = this.posArr[idx + 5];
            const x2 = this.posArr[idx + 6], y2 = this.posArr[idx + 7], z2 = this.posArr[idx + 8];
            const minX = Math.min(x0, x1, x2), maxX = Math.max(x0, x1, x2);
            const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
            const minZ = Math.min(z0, z1, z2), maxZ = Math.max(z0, z1, z2);
            const gx0 = Math.min(this.res - 1, Math.max(0, ((minX - this.min.x) / this.cellSizeX) | 0));
            const gx1 = Math.min(this.res - 1, Math.max(0, ((maxX - this.min.x) / this.cellSizeX) | 0));
            const gy0 = Math.min(this.res - 1, Math.max(0, ((minY - this.min.y) / this.cellSizeY) | 0));
            const gy1 = Math.min(this.res - 1, Math.max(0, ((maxY - this.min.y) / this.cellSizeY) | 0));
            const gz0 = Math.min(this.res - 1, Math.max(0, ((minZ - this.min.z) / this.cellSizeZ) | 0));
            const gz1 = Math.min(this.res - 1, Math.max(0, ((maxZ - this.min.z) / this.cellSizeZ) | 0));
            for (let gz = gz0; gz <= gz1; gz++) {
                const zOff = gz * this.res * this.res;
                for (let gy = gy0; gy <= gy1; gy++) {
                    const yOff = zOff + gy * this.res;
                    for (let gx = gx0; gx <= gx1; gx++) {
                        const cellIdx = yOff + gx;
                        if (!this.cells[cellIdx]) this.cells[cellIdx] = [f];
                        else this.cells[cellIdx].push(f);
                    }
                }
            }
        }
    }

    get faceCenters() {
        if (typeof meshTopology !== 'undefined' && meshTopology && meshTopology.faceCenters && meshTopology.faceCount === this.faceCount) {
            return meshTopology.faceCenters;
        }
        if (!this._faceCenters) {
            const fc = new Float32Array(this.faceCount * 3);
            const pos = this.posArr;
            for (let f = 0; f < this.faceCount; f++) {
                const p = f * 9, f3 = f * 3;
                fc[f3]     = (pos[p]     + pos[p + 3] + pos[p + 6]) * 0.3333333333;
                fc[f3 + 1] = (pos[p + 1] + pos[p + 4] + pos[p + 7]) * 0.3333333333;
                fc[f3 + 2] = (pos[p + 2] + pos[p + 5] + pos[p + 8]) * 0.3333333333;
            }
            this._faceCenters = fc;
        }
        return this._faceCenters;
    }

    querySphere(lx, ly, lz, radius, cb) {
        const rSq = radius * radius;
        if (this.useBVH && this.geometry && this.geometry.boundsTree) {
            _bvhQuerySphere.center.set(lx, ly, lz);
            _bvhQuerySphere.radius = radius;
            const pos = this.geometry.attributes.position.array;
            const idxArr = this.geometry.index ? this.geometry.index.array : null;
            this.geometry.boundsTree.shapecast({
                intersectsBounds: (box) => box.intersectsSphere(_bvhQuerySphere),
                intersectsTriangle: (tri, triIndex) => {
                    const origFace = idxArr ? ((idxArr[triIndex * 3] / 3) | 0) : triIndex;
                    const p = origFace * 9;
                    const dSq = pointTriangleDistSq(
                        lx, ly, lz,
                        pos[p], pos[p + 1], pos[p + 2],
                        pos[p + 3], pos[p + 4], pos[p + 5],
                        pos[p + 6], pos[p + 7], pos[p + 8]
                    );
                    if (dSq <= rSq) cb(origFace);
                    return false;
                }
            });
            return;
        }
        if (!this.cells) return;
        const res = this.res;
        const minGx = Math.max(0, ((lx - radius - this.min.x) / this.cellSizeX) | 0);
        const maxGx = Math.min(res - 1, ((lx + radius - this.min.x) / this.cellSizeX) | 0);
        const minGy = Math.max(0, ((ly - radius - this.min.y) / this.cellSizeY) | 0);
        const maxGy = Math.min(res - 1, ((ly + radius - this.min.y) / this.cellSizeY) | 0);
        const minGz = Math.max(0, ((lz - radius - this.min.z) / this.cellSizeZ) | 0);
        const maxGz = Math.min(res - 1, ((lz + radius - this.min.z) / this.cellSizeZ) | 0);
        if (this.stampGen >= 0xFFFFFFFE) { this.seenStamp.fill(0); this.stampGen = 1; }
        const stamp = this.stampGen++;
        const pos = this.posArr;
        for (let gz = minGz; gz <= maxGz; gz++) {
            const zOff = gz * res * res;
            for (let gy = minGy; gy <= maxGy; gy++) {
                const yOff = zOff + gy * res;
                for (let gx = minGx; gx <= maxGx; gx++) {
                    const cell = this.cells[yOff + gx];
                    if (!cell) continue;
                    for (let i = 0; i < cell.length; i++) {
                        const f = cell[i];
                        if (this.seenStamp[f] === stamp) continue;
                        this.seenStamp[f] = stamp;
                        const p = f * 9;
                        const dSq = pointTriangleDistSq(
                            lx, ly, lz,
                            pos[p], pos[p + 1], pos[p + 2],
                            pos[p + 3], pos[p + 4], pos[p + 5],
                            pos[p + 6], pos[p + 7], pos[p + 8]
                        );
                        if (dSq <= rSq) cb(f);
                    }
                }
            }
        }
    }
}

// Universal version-safe BVH local-space raycastFirst helper
// Uses Three.js Raycaster + MeshBVHLib.acceleratedRaycast (firstHitOnly = true) on a local-space proxy mesh:
// 100% compatible with three-mesh-bvh 0.5.x–0.7.x AND automatically falls back to standard Three.js raycast if BVH is absent!
let _bvhDoubleSideMat = null;
let _bvhProbeRaycaster = null;
let _bvhProbeMesh = null;
let _bvhProbeHits = [];

function bvhRaycastFirstLocal(geom, origin, dir, near = 0, far = Infinity) {
    if (!geom || !geom.attributes || !geom.attributes.position) return null;
    if (!_bvhDoubleSideMat) _bvhDoubleSideMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    if (!_bvhProbeRaycaster) {
        _bvhProbeRaycaster = new THREE.Raycaster();
        _bvhProbeRaycaster.firstHitOnly = true;
    }
    if (!geom.boundingSphere) geom.computeBoundingSphere();
    if (!_bvhProbeMesh || _bvhProbeMesh.geometry !== geom) {
        _bvhProbeMesh = new THREE.Mesh(geom, _bvhDoubleSideMat);
        _bvhProbeMesh.matrixAutoUpdate = false;
        _bvhProbeMesh.matrixWorld.identity();
    }
    _bvhProbeRaycaster.ray.origin.copy(origin);
    _bvhProbeRaycaster.ray.direction.copy(dir);
    _bvhProbeRaycaster.near = near;
    _bvhProbeRaycaster.far = far;
    _bvhProbeHits.length = 0;
    _bvhProbeRaycaster.intersectObject(_bvhProbeMesh, false, _bvhProbeHits);
    return _bvhProbeHits.length > 0 ? _bvhProbeHits[0] : null;
}

// Fast BVH Ambient Occlusion (AO) & Local Wall Thickness (SDF) for Crevice Wash & Safe Engraving
function computeFastBVHAmbientOcclusion(samples = 12) {
    if (!currentMesh || !currentMesh.geometry || !meshTopology) return null;
    const geom = currentMesh.geometry;
    const { faceCount, faceCenters, faceNormals } = meshTopology;
    const ao = new Float32Array(faceCount);
    const thick = new Float32Array(faceCount);
    thick.fill(999);

    geom.computeBoundingBox();
    if (!geom.boundingSphere) geom.computeBoundingSphere();
    const bSize = geom.boundingBox.getSize(new THREE.Vector3());
    const maxDim = Math.max(bSize.x, bSize.y, bSize.z, 1);
    const aoRadius = Math.max(3.5, Math.min(24, maxDim * 0.22));
    const eps = Math.max(0.03, maxDim * 0.0008);

    const hasBVH = !!(geom.boundsTree && typeof geom.boundsTree.raycastFirst === 'function');
    // Only skip raytracing if BOTH BVH is absent AND mesh is too huge for brute-force Raycaster
    if (!hasBVH && faceCount > 15000) {
        if (curvatureScores && curvatureScores.length === faceCount) ao.set(curvatureScores);
        aoScores = ao;
        wallThicknessScores = thick;
        return { aoScores: ao, wallThicknessScores: thick };
    }

    // Golden-angle Fibonacci hemisphere directions (local tangent space)
    const hemiDirs = [];
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let s = 0; s < samples; s++) {
        const y = 0.14 + ((s + 0.5) / samples) * 0.80; // Cover grazing crevices + upper dome cleanly
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = ga * s;
        hemiDirs.push([Math.cos(theta) * r, y, Math.sin(theta) * r]);
    }

    const orig = new THREE.Vector3();
    const upRef1 = new THREE.Vector3(0, 1, 0);
    const upRef2 = new THREE.Vector3(1, 0, 0);
    const N = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3();
    const dir = new THREE.Vector3();

    // Stride if mesh is ultra-dense (>120k faces) and interpolate from neighbors
    const stride = faceCount > 120000 ? 2 : 1;
    const computed = new Uint8Array(faceCount);
    const posArr = geom.attributes.position.array;
    const sampleCorners = (faceCount <= 6000); // On coarse/low-poly meshes, also probe near vertices to catch seam crevices!

    for (let f = 0; f < faceCount; f += stride) {
        const f3 = f * 3;
        const cx = faceCenters[f3], cy = faceCenters[f3 + 1], cz = faceCenters[f3 + 2];
        const nx = faceNormals[f3], ny = faceNormals[f3 + 1], nz = faceNormals[f3 + 2];
        const nMag = Math.hypot(nx, ny, nz);
        if (nMag < 1e-5) {
            ao[f] = 0;
            computed[f] = 1;
            continue;
        }
        N.set(nx / nMag, ny / nMag, nz / nMag);
        T.crossVectors(Math.abs(N.y) < 0.9 ? upRef1 : upRef2, N).normalize();
        B.crossVectors(N, T).normalize();

        // 1. Hemisphere AO rays (using version-safe THREE.Material BVH raycast!)
        let occ = 0;
        orig.set(cx + N.x * eps, cy + N.y * eps, cz + N.z * eps);
        for (let s = 0; s < hemiDirs.length; s++) {
            const hd = hemiDirs[s];
            dir.set(
                T.x * hd[0] + N.x * hd[1] + B.x * hd[2],
                T.y * hd[0] + N.y * hd[1] + B.y * hd[2],
                T.z * hd[0] + N.z * hd[1] + B.z * hd[2]
            ).normalize();
            const hit = bvhRaycastFirstLocal(geom, orig, dir, eps, aoRadius);
            if (hit && hit.distance > eps && hit.distance < aoRadius) {
                occ += (1 - hit.distance / aoRadius);
            }
        }
        let bestAo = Math.min(1, (occ / hemiDirs.length) * 1.6);

        // Coarse-mesh corner probes (inset 80% toward each vertex) so multi-part seams & joints are captured even on low-poly CAD!
        if (sampleCorners && bestAo < 0.6) {
            const p = f * 9;
            for (let c = 0; c < 3; c++) {
                const px = cx + (posArr[p + c * 3]     - cx) * 0.8;
                const py = cy + (posArr[p + c * 3 + 1] - cy) * 0.8;
                const pz = cz + (posArr[p + c * 3 + 2] - cz) * 0.8;
                orig.set(px + N.x * eps, py + N.y * eps, pz + N.z * eps);
                let cOcc = 0;
                for (let s = 0; s < hemiDirs.length; s += 2) {
                    const hd = hemiDirs[s];
                    dir.set(
                        T.x * hd[0] + N.x * hd[1] + B.x * hd[2],
                        T.y * hd[0] + N.y * hd[1] + B.y * hd[2],
                        T.z * hd[0] + N.z * hd[1] + B.z * hd[2]
                    ).normalize();
                    const hit = bvhRaycastFirstLocal(geom, orig, dir, eps, aoRadius);
                    if (hit && hit.distance > eps && hit.distance < aoRadius) {
                        cOcc += (1 - hit.distance / aoRadius);
                    }
                }
                const cornerAo = Math.min(1, (cOcc / Math.ceil(hemiDirs.length / 2)) * 1.5);
                if (cornerAo > bestAo) bestAo = cornerAo;
            }
        }
        ao[f] = bestAo;

        // 2. Inward ray for local wall thickness (SDF)
        orig.set(cx - N.x * eps, cy - N.y * eps, cz - N.z * eps);
        dir.set(-N.x, -N.y, -N.z);
        const backHit = bvhRaycastFirstLocal(geom, orig, dir, eps, maxDim * 1.2);
        if (backHit && backHit.distance > eps) {
            thick[f] = backHit.distance;
        }
        computed[f] = 1;
    }

    if (stride > 1) {
        const { faceNeighbors } = meshTopology;
        for (let f = 0; f < faceCount; f++) {
            if (computed[f]) continue;
            const nbs = faceNeighbors[f];
            let sAo = 0, cAo = 0, sTh = 0, cTh = 0;
            for (let k = 0; k < nbs.length; k++) {
                const nb = nbs[k];
                if (computed[nb]) {
                    sAo += ao[nb];
                    cAo++;
                    if (thick[nb] < 900) {
                        sTh += thick[nb];
                        cTh++;
                    }
                }
            }
            if (cAo > 0) ao[f] = sAo / cAo;
            if (cTh > 0) thick[f] = sTh / cTh;
        }
    }

    aoScores = ao;
    wallThicknessScores = thick;
    return { aoScores: ao, wallThicknessScores: thick };
}

function buildMeshTopology(geometry) {
    if (!geometry || !geometry.attributes || !geometry.attributes.position) return null;
    const posAttr = geometry.attributes.position;
    const posArr = posAttr.array;
    const faceCount = (posAttr.count / 3) | 0;
    const totalVerts = faceCount * 3;
    const vertIds = new Int32Array(totalVerts);

    const vMap = new Map();
    let nextVid = 0;

    for (let i = 0; i < totalVerts; i++) {
        const i3 = i * 3;
        const x = Math.round(posArr[i3] * 1000);
        const y = Math.round(posArr[i3 + 1] * 1000);
        const z = Math.round(posArr[i3 + 2] * 1000);
        const key = `${x},${y},${z}`;
        let vid = vMap.get(key);
        if (vid === undefined) {
            vid = nextVid++;
            vMap.set(key, vid);
        }
        vertIds[i] = vid;
    }

    const faceNormals = new Float32Array(faceCount * 3);
    const faceCenters = new Float32Array(faceCount * 3);
    const faceNeighbors = new Array(faceCount);
    for (let f = 0; f < faceCount; f++) faceNeighbors[f] = [];

    // Welded vertex data for watertight sculpting & smooth vertex normals
    const weldedVertNormals = new Float32Array(nextVid * 3);
    const weldedVertPositions = new Float32Array(nextVid * 3);
    const weldedVertIndices = new Array(nextVid);
    for (let v = 0; v < nextVid; v++) weldedVertIndices[v] = [];

    for (let i = 0; i < totalVerts; i++) {
        const vid = vertIds[i];
        if (weldedVertIndices[vid].length === 0) {
            weldedVertPositions[vid * 3]     = posArr[i * 3];
            weldedVertPositions[vid * 3 + 1] = posArr[i * 3 + 1];
            weldedVertPositions[vid * 3 + 2] = posArr[i * 3 + 2];
        }
        weldedVertIndices[vid].push(i);
    }

    const edgeMap = new Map();

    for (let f = 0; f < faceCount; f++) {
        const b = f * 9;
        const x0 = posArr[b],     y0 = posArr[b + 1], z0 = posArr[b + 2];
        const x1 = posArr[b + 3], y1 = posArr[b + 4], z1 = posArr[b + 5];
        const x2 = posArr[b + 6], y2 = posArr[b + 7], z2 = posArr[b + 8];

        faceCenters[f * 3]     = (x0 + x1 + x2) * 0.3333333;
        faceCenters[f * 3 + 1] = (y0 + y1 + y2) * 0.3333333;
        faceCenters[f * 3 + 2] = (z0 + z1 + z2) * 0.3333333;

        const ax = x1 - x0, ay = y1 - y0, az = z1 - z0;
        const bx = x2 - x0, by = y2 - y0, bz = z2 - z0;
        const nx = ay * bz - az * by;
        const ny = az * bx - ax * bz;
        const nz = ax * by - ay * bx;
        const len = Math.hypot(nx, ny, nz) || 1;
        faceNormals[f * 3]     = nx / len;
        faceNormals[f * 3 + 1] = ny / len;
        faceNormals[f * 3 + 2] = nz / len;

        const vb = f * 3;
        const v0 = vertIds[vb];
        const v1 = vertIds[vb + 1];
        const v2 = vertIds[vb + 2];

        // Area-weighted normal accumulation per welded vertex
        weldedVertNormals[v0 * 3] += nx; weldedVertNormals[v0 * 3 + 1] += ny; weldedVertNormals[v0 * 3 + 2] += nz;
        weldedVertNormals[v1 * 3] += nx; weldedVertNormals[v1 * 3 + 1] += ny; weldedVertNormals[v1 * 3 + 2] += nz;
        weldedVertNormals[v2 * 3] += nx; weldedVertNormals[v2 * 3 + 1] += ny; weldedVertNormals[v2 * 3 + 2] += nz;

        // Skip degenerate self-edges & prevent duplicate neighbor entries
        if (v0 === v1 || v1 === v2 || v2 === v0) continue;
        const edges = [
            v0 < v1 ? `${v0}_${v1}` : `${v1}_${v0}`,
            v1 < v2 ? `${v1}_${v2}` : `${v2}_${v1}`,
            v2 < v0 ? `${v2}_${v0}` : `${v0}_${v2}`
        ];

        for (let e = 0; e < 3; e++) {
            const eKey = edges[e];
            const list = edgeMap.get(eKey);
            if (list !== undefined) {
                for (let i = 0; i < list.length; i++) {
                    const other = list[i];
                    if (other === f) continue;
                    if (!faceNeighbors[f].includes(other)) faceNeighbors[f].push(other);
                    if (!faceNeighbors[other].includes(f)) faceNeighbors[other].push(f);
                }
                list.push(f);
            } else {
                edgeMap.set(eKey, [f]);
            }
        }
    }

    for (let v = 0; v < nextVid; v++) {
        const v3 = v * 3;
        const nLen = Math.hypot(weldedVertNormals[v3], weldedVertNormals[v3 + 1], weldedVertNormals[v3 + 2]) || 1;
        weldedVertNormals[v3]     /= nLen;
        weldedVertNormals[v3 + 1] /= nLen;
        weldedVertNormals[v3 + 2] /= nLen;
    }

    // Connected topological shells / components (for 1-Click Component Clicker)
    const shellOfFace = new Int32Array(faceCount);
    shellOfFace.fill(-1);
    const shells = [];
    const bfsQ = new Int32Array(faceCount);
    for (let f = 0; f < faceCount; f++) {
        if (shellOfFace[f] !== -1) continue;
        const sid = shells.length;
        const list = [];
        let head = 0, tail = 0;
        bfsQ[tail++] = f;
        shellOfFace[f] = sid;
        while (head < tail) {
            const cur = bfsQ[head++];
            list.push(cur);
            const nbs = faceNeighbors[cur];
            for (let k = 0; k < nbs.length; k++) {
                const nb = nbs[k];
                if (shellOfFace[nb] === -1) {
                    shellOfFace[nb] = sid;
                    bfsQ[tail++] = nb;
                }
            }
        }
        shells.push(list);
    }

    return {
        faceNeighbors,
        adj: faceNeighbors,       // Safe alias for callers
        faceNormals,
        faceCenters,
        faceCount,
        triCount: faceCount,      // Safe alias for callers
        vertIds,
        uniqueVertCount: nextVid,
        weldedVertNormals,
        weldedVertPositions,
        weldedVertIndices,
        shellOfFace,
        shells
    };
}

// TRUE Dihedral Concavity & Engraved Groove Detection (uses meshTopology!)
function precomputeGeometryMetrics(geometry) {
    if (!geometry || !geometry.attributes || !geometry.attributes.position) return;
    const count = (geometry.attributes.position.count / 3) | 0;
    curvatureScores = new Float32Array(count);
    if (!meshTopology || meshTopology.faceCount !== count) {
        meshTopology = buildMeshTopology(geometry);
    }
    if (!meshTopology) return;

    const { faceNeighbors, faceNormals, faceCenters } = meshTopology;

    for (let f = 0; f < count; f++) {
        const f3 = f * 3;
        const nfx = faceNormals[f3], nfy = faceNormals[f3 + 1], nfz = faceNormals[f3 + 2];
        const cfx = faceCenters[f3], cfy = faceCenters[f3 + 1], cfz = faceCenters[f3 + 2];
        const nbs = faceNeighbors[f];

        let maxConcavity = 0;
        let creaseSum = 0;

        for (let i = 0; i < nbs.length; i++) {
            const nb = nbs[i];
            const nb3 = nb * 3;
            const nnx = faceNormals[nb3], nny = faceNormals[nb3 + 1], nnz = faceNormals[nb3 + 2];
            const dot = Math.max(-1, Math.min(1, nfx * nnx + nfy * nny + nfz * nnz));
            const angleFactor = (1 - dot) * 0.5; // 0 for coplanar, 0.5 for 90 deg, 1 for 180 deg

            // Vector from face f center to neighbor center
            const dx = faceCenters[nb3] - cfx;
            const dy = faceCenters[nb3 + 1] - cfy;
            const dz = faceCenters[nb3 + 2] - cfz;
            const dLen = Math.hypot(dx, dy, dz) || 1;
            const bendInward = (dx * nfx + dy * nfy + dz * nfz) / dLen;

            // Positive bendInward means neighbor rises above face f's tangent plane => CONCAVE crease/engraving!
            if (bendInward > 0.02) {
                const score = Math.min(1, angleFactor * (1.2 + bendInward * 2.0));
                if (score > maxConcavity) maxConcavity = score;
                creaseSum += score;
            }
        }

        curvatureScores[f] = Math.min(1, maxConcavity * 0.75 + (nbs.length ? (creaseSum / nbs.length) * 0.35 : 0));
    }
}

// ==========================================
// ⚡ RIVARA LONGEST-EDGE BISECTION LOCAL SUBDIVISION (CRACK-FREE, ZERO SLIVERS, FAST DEFERRED MODE!)
// ==========================================
function subdivideFacesLocal(targetFaceSet, maxIterations = 1, skipCurvature = false, options = {}) {
    if (!currentMesh || !triangleColors || !targetFaceSet || targetFaceSet.size === 0) return false;
    const geom = currentMesh.geometry;
    const posAttr = geom.attributes.position;
    if (!posAttr) return false;
    const pos = posAttr.array;
    const faceCount = (pos.length / 9) | 0;
    if (faceCount > 550000) return false; // Memory cap

    // Unified 1 µm quantization (*1000) matching buildMeshTopology to prevent Float32 ULP cracks!
    const edgeKey = (ax, ay, az, bx, by, bz) => {
        const ka = `${Math.round(ax * 1000)},${Math.round(ay * 1000)},${Math.round(az * 1000)}`;
        const kb = `${Math.round(bx * 1000)},${Math.round(by * 1000)},${Math.round(bz * 1000)}`;
        return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    };

    const faceEdges = new Array(faceCount);
    const faceLongestIdx = new Uint8Array(faceCount);
    const edgeToFaces = new Map();

    for (let f = 0; f < faceCount; f++) {
        const p = f * 9;
        const x0 = pos[p],     y0 = pos[p + 1], z0 = pos[p + 2];
        const x1 = pos[p + 3], y1 = pos[p + 4], z1 = pos[p + 5];
        const x2 = pos[p + 6], y2 = pos[p + 7], z2 = pos[p + 8];
        const e0 = edgeKey(x0, y0, z0, x1, y1, z1);
        const e1 = edgeKey(x1, y1, z1, x2, y2, z2);
        const e2 = edgeKey(x2, y2, z2, x0, y0, z0);
        faceEdges[f] = [e0, e1, e2];

        const l0 = (x1 - x0) ** 2 + (y1 - y0) ** 2 + (z1 - z0) ** 2;
        const l1 = (x2 - x1) ** 2 + (y2 - y1) ** 2 + (z2 - z1) ** 2;
        const l2 = (x0 - x2) ** 2 + (y0 - y2) ** 2 + (z0 - z2) ** 2;
        faceLongestIdx[f] = (l0 >= l1 && l0 >= l2) ? 0 : (l1 >= l2 ? 1 : 2);

        for (let k = 0; k < 3; k++) {
            const ek = faceEdges[f][k];
            let arr = edgeToFaces.get(ek);
            if (!arr) { arr = [f]; edgeToFaces.set(ek, arr); }
            else arr.push(f);
        }
    }

    const splitEdges = new Set();
    const queue = [];
    for (const f of targetFaceSet) {
        if (f < 0 || f >= faceCount) continue;
        const p = f * 9;
        const l0 = (pos[p + 3] - pos[p]) ** 2 + (pos[p + 4] - pos[p + 1]) ** 2 + (pos[p + 5] - pos[p + 2]) ** 2;
        const l1 = (pos[p + 6] - pos[p + 3]) ** 2 + (pos[p + 7] - pos[p + 4]) ** 2 + (pos[p + 8] - pos[p + 5]) ** 2;
        const l2 = (pos[p] - pos[p + 6]) ** 2 + (pos[p + 1] - pos[p + 7]) ** 2 + (pos[p + 2] - pos[p + 8]) ** 2;
        const maxL = Math.max(l0, l1, l2);
        const lens = [l0, l1, l2];
        for (let k = 0; k < 3; k++) {
            if (k === faceLongestIdx[f] || lens[k] >= maxL * 0.55) {
                const ek = faceEdges[f][k];
                if (!splitEdges.has(ek)) {
                    splitEdges.add(ek);
                    queue.push(ek);
                }
            }
        }
    }

    let qHead = 0;
    const maxPropagate = Math.min(queue.length * 6 + 400, 12000);
    while (qHead < queue.length && qHead < maxPropagate) {
        const ek = queue[qHead++];
        const adjFaces = edgeToFaces.get(ek);
        if (!adjFaces) continue;
        for (let i = 0; i < adjFaces.length; i++) {
            const nf = adjFaces[i];
            const longEk = faceEdges[nf][faceLongestIdx[nf]];
            if (!splitEdges.has(longEk)) {
                splitEdges.add(longEk);
                queue.push(longEk);
            }
        }
    }

    const outPos = [];
    const outColors = [];
    const pushTri = (ax, ay, az, bx, by, bz, cx, cy, cz, col) => {
        outPos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
        outColors.push(col);
    };

    for (let f = 0; f < faceCount; f++) {
        const p = f * 9;
        const x0 = pos[p],     y0 = pos[p + 1], z0 = pos[p + 2];
        const x1 = pos[p + 3], y1 = pos[p + 4], z1 = pos[p + 5];
        const x2 = pos[p + 6], y2 = pos[p + 7], z2 = pos[p + 8];
        const col = triangleColors[f];

        const s01 = splitEdges.has(faceEdges[f][0]);
        const s12 = splitEdges.has(faceEdges[f][1]);
        const s20 = splitEdges.has(faceEdges[f][2]);
        const splitCount = (s01 ? 1 : 0) + (s12 ? 1 : 0) + (s20 ? 1 : 0);

        if (splitCount === 0) {
            pushTri(x0, y0, z0, x1, y1, z1, x2, y2, z2, col);
        } else if (splitCount === 3) {
            const m01x = (x0 + x1) * 0.5, m01y = (y0 + y1) * 0.5, m01z = (z0 + z1) * 0.5;
            const m12x = (x1 + x2) * 0.5, m12y = (y1 + y2) * 0.5, m12z = (z1 + z2) * 0.5;
            const m20x = (x2 + x0) * 0.5, m20y = (y2 + y0) * 0.5, m20z = (z2 + z0) * 0.5;
            pushTri(x0, y0, z0, m01x, m01y, m01z, m20x, m20y, m20z, col);
            pushTri(m01x, m01y, m01z, x1, y1, z1, m12x, m12y, m12z, col);
            pushTri(m20x, m20y, m20z, m12x, m12y, m12z, x2, y2, z2, col);
            pushTri(m01x, m01y, m01z, m12x, m12y, m12z, m20x, m20y, m20z, col);
        } else if (splitCount === 1) {
            if (s01) {
                const mx = (x0 + x1) * 0.5, my = (y0 + y1) * 0.5, mz = (z0 + z1) * 0.5;
                pushTri(x0, y0, z0, mx, my, mz, x2, y2, z2, col);
                pushTri(mx, my, mz, x1, y1, z1, x2, y2, z2, col);
            } else if (s12) {
                const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5, mz = (z1 + z2) * 0.5;
                pushTri(x1, y1, z1, mx, my, mz, x0, y0, z0, col);
                pushTri(mx, my, mz, x2, y2, z2, x0, y0, z0, col);
            } else {
                const mx = (x2 + x0) * 0.5, my = (y2 + y0) * 0.5, mz = (z2 + z0) * 0.5;
                pushTri(x2, y2, z2, mx, my, mz, x1, y1, z1, col);
                pushTri(mx, my, mz, x0, y0, z0, x1, y1, z1, col);
            }
        } else {
            const verts = [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]];
            const flags = [s01, s12, s20];
            let r = 0;
            if (!flags[1]) r = 0;
            else if (!flags[2]) r = 1;
            else r = 2;
            const A = verts[r], B = verts[(r + 1) % 3], C = verts[(r + 2) % 3];
            const mab = [(A[0] + B[0]) * 0.5, (A[1] + B[1]) * 0.5, (A[2] + B[2]) * 0.5];
            const mca = [(C[0] + A[0]) * 0.5, (C[1] + A[1]) * 0.5, (C[2] + A[2]) * 0.5];
            const lenAB = (B[0] - A[0]) ** 2 + (B[1] - A[1]) ** 2 + (B[2] - A[2]) ** 2;
            const lenCA = (A[0] - C[0]) ** 2 + (A[1] - C[1]) ** 2 + (A[2] - C[2]) ** 2;
            pushTri(A[0], A[1], A[2], mab[0], mab[1], mab[2], mca[0], mca[1], mca[2], col);
            if (lenAB >= lenCA) {
                pushTri(mab[0], mab[1], mab[2], B[0], B[1], B[2], C[0], C[1], C[2], col);
                pushTri(mab[0], mab[1], mab[2], C[0], C[1], C[2], mca[0], mca[1], mca[2], col);
            } else {
                pushTri(mab[0], mab[1], mab[2], B[0], B[1], B[2], mca[0], mca[1], mca[2], col);
                pushTri(B[0], B[1], B[2], C[0], C[1], C[2], mca[0], mca[1], mca[2], col);
            }
        }
    }

    const newGeom = new THREE.BufferGeometry();
    newGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(outPos), 3));
    newGeom.computeVertexNormals();
    newGeom.computeBoundingBox();
    newGeom.computeBoundingSphere();
    if (newGeom.computeBoundsTree) newGeom.computeBoundsTree();

    currentMesh.geometry = newGeom;
    syncMultiCopyGeometries(newGeom);
    if (geom.disposeBoundsTree) geom.disposeBoundsTree();
    geom.dispose();
    triangleColors = new Uint8Array(outColors);
    currentGeoGen++;
    aoScores = null;
    wallThicknessScores = null;
    resetPendingBufferRanges();

    spatialGrid = new SpatialGrid(newGeom, 32);
    if (options.deferPostBuild) {
        _topologyDirty = true;
    } else {
        meshTopology = buildMeshTopology(newGeom);
        _topologyDirty = false;
        if (!skipCurvature) precomputeGeometryMetrics(newGeom);
    }
    updateMeshVisualColors(-1, -1, !!options.deferPostBuild);
    if (!options.deferPostBuild) {
        if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
        if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
    }
    return true;
}

// ==========================================
// ✂️ EXACT MATHEMATICAL PLANE / MULTI-PLANE EDGE SPLITTER (WORKS ON LARGE CAD FACES!)
// ==========================================
function splitMeshAlongPlanesBatch(planes, skipStats = false) {
    if (!currentMesh || !triangleColors || !Array.isArray(planes) || planes.length === 0) return false;
    const geom = currentMesh.geometry;
    const posAttr = geom.attributes.position;
    if (!posAttr) return false;
    let curPos = posAttr.array;
    let curColors = triangleColors;
    let anyCut = false;
    const EPS = 1e-4;

    const edgeKey = (ax, ay, az, bx, by, bz) => {
        const ka = `${Math.round(ax * 1000)},${Math.round(ay * 1000)},${Math.round(az * 1000)}`;
        const kb = `${Math.round(bx * 1000)},${Math.round(by * 1000)},${Math.round(bz * 1000)}`;
        return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    };

    for (let pi = 0; pi < planes.length; pi++) {
        const faceCount = (curPos.length / 9) | 0;
        if (faceCount > 550000) break;
        const pl = planes[pi];
        const px = pl.point.x, py = pl.point.y, pz = pl.point.z;
        const nx = pl.normal.x, ny = pl.normal.y, nz = pl.normal.z;
        const rSq = isFinite(pl.scopeRadius) ? pl.scopeRadius * pl.scopeRadius : Infinity;
        const scx = pl.scopeCenter ? pl.scopeCenter.x : px;
        const scy = pl.scopeCenter ? pl.scopeCenter.y : py;
        const scz = pl.scopeCenter ? pl.scopeCenter.z : pz;
        const signedDist = (x, y, z) => (x - px) * nx + (y - py) * ny + (z - pz) * nz;

        const edgeCutPoint = new Map();
        for (let f = 0; f < faceCount; f++) {
            const b = f * 9;
            const x0 = curPos[b],     y0 = curPos[b + 1], z0 = curPos[b + 2];
            const x1 = curPos[b + 3], y1 = curPos[b + 4], z1 = curPos[b + 5];
            const x2 = curPos[b + 6], y2 = curPos[b + 7], z2 = curPos[b + 8];
            // Exact pointTriangleDistSq test so HUGE CAD faces are cut cleanly!
            if (isFinite(rSq) && pointTriangleDistSq(scx, scy, scz, x0, y0, z0, x1, y1, z1, x2, y2, z2) > rSq) continue;

            const d0 = signedDist(x0, y0, z0);
            const d1 = signedDist(x1, y1, z1);
            const d2 = signedDist(x2, y2, z2);
            const v = [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]];
            const d = [d0, d1, d2];
            const pairs = [[0, 1], [1, 2], [2, 0]];
            for (let e = 0; e < 3; e++) {
                const [i, j] = pairs[e];
                if ((d[i] > EPS && d[j] < -EPS) || (d[i] < -EPS && d[j] > EPS)) {
                    const ek = edgeKey(v[i][0], v[i][1], v[i][2], v[j][0], v[j][1], v[j][2]);
                    if (!edgeCutPoint.has(ek)) {
                        const t = d[i] / (d[i] - d[j]);
                        edgeCutPoint.set(ek, [
                            v[i][0] + (v[j][0] - v[i][0]) * t,
                            v[i][1] + (v[j][1] - v[i][1]) * t,
                            v[i][2] + (v[j][2] - v[i][2]) * t
                        ]);
                    }
                }
            }
        }

        if (edgeCutPoint.size === 0) continue;
        anyCut = true;

        const outPos = [];
        const outColors = [];
        const pushTri = (a, b, c, col) => {
            outPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
            outColors.push(col);
        };

        for (let f = 0; f < faceCount; f++) {
            const b = f * 9;
            const v0 = [curPos[b], curPos[b + 1], curPos[b + 2]];
            const v1 = [curPos[b + 3], curPos[b + 4], curPos[b + 5]];
            const v2 = [curPos[b + 6], curPos[b + 7], curPos[b + 8]];
            const col = curColors[f];

            const c01 = edgeCutPoint.get(edgeKey(v0[0], v0[1], v0[2], v1[0], v1[1], v1[2]));
            const c12 = edgeCutPoint.get(edgeKey(v1[0], v1[1], v1[2], v2[0], v2[1], v2[2]));
            const c20 = edgeCutPoint.get(edgeKey(v2[0], v2[1], v2[2], v0[0], v0[1], v0[2]));
            const cnt = (c01 ? 1 : 0) + (c12 ? 1 : 0) + (c20 ? 1 : 0);

            if (cnt === 0) {
                pushTri(v0, v1, v2, col);
            } else if (cnt === 1) {
                if (c01) { pushTri(v0, c01, v2, col); pushTri(c01, v1, v2, col); }
                else if (c12) { pushTri(v1, c12, v0, col); pushTri(c12, v2, v0, col); }
                else { pushTri(v2, c20, v1, col); pushTri(c20, v0, v1, col); }
            } else if (cnt === 2) {
                let A, B, C, pAB, pCA;
                if (!c12) { A = v0; B = v1; C = v2; pAB = c01; pCA = c20; }
                else if (!c20) { A = v1; B = v2; C = v0; pAB = c12; pCA = c01; }
                else { A = v2; B = v0; C = v1; pAB = c20; pCA = c12; }
                pushTri(A, pAB, pCA, col);
                pushTri(pAB, B, C, col);
                pushTri(pAB, C, pCA, col);
            } else {
                pushTri(v0, c01, c20, col);
                pushTri(c01, v1, c12, col);
                pushTri(c20, c12, v2, col);
                pushTri(c01, c12, c20, col);
            }
        }
        curPos = new Float32Array(outPos);
        curColors = new Uint8Array(outColors);
    }

    if (!anyCut) return false;

    const newGeom = new THREE.BufferGeometry();
    newGeom.setAttribute('position', new THREE.BufferAttribute(curPos, 3));
    newGeom.computeVertexNormals();
    newGeom.computeBoundingBox();
    if (newGeom.computeBoundsTree) newGeom.computeBoundsTree();

    if (geom.disposeBoundsTree) geom.disposeBoundsTree();
    geom.dispose();
    currentMesh.geometry = newGeom;
    triangleColors = curColors;
    currentGeoGen++;
    aoScores = null;
    wallThicknessScores = null;

    spatialGrid = new SpatialGrid(newGeom, 32);
    meshTopology = buildMeshTopology(newGeom);
    precomputeGeometryMetrics(newGeom);
    updateMeshVisualColors(-1, -1, skipStats);
    if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
    return true;
}

function splitMeshAlongPlane(planePoint, planeNormal, scopeRadius = Infinity, scopeCenter = null) {
    return splitMeshAlongPlanesBatch([{ point: planePoint, normal: planeNormal, scopeRadius, scopeCenter }], false);
}

// ==========================================
// 🎯 BAMBU-GRADE SMOOTH CIRCULAR CONTOUR SPLITTER (EXACT CIRCLE EDGE-CLIPPING!)
// Cuts ONLY triangles straddling radius R so curves are razor-smooth with 10x fewer triangles!
// ==========================================
function clipMeshAlongBrushSphere(centerLocal, radius, normalLocal = null, options = {}) {
    if (!currentMesh || !triangleColors || !spatialGrid) return false;
    const geom = currentMesh.geometry;
    const posAttr = geom.attributes.position;
    if (!posAttr) return false;
    const pos = posAttr.array;
    const faceCount = (pos.length / 9) | 0;
    if (faceCount > 550000) return false;

    const cx = centerLocal.x, cy = centerLocal.y, cz = centerLocal.z;
    const r = Math.max(0.25, radius);
    const rSq = r * r;
    const edgeKey = (ax, ay, az, bx, by, bz) => {
        const ka = `${Math.round(ax * 1000)},${Math.round(ay * 1000)},${Math.round(az * 1000)}`;
        const kb = `${Math.round(bx * 1000)},${Math.round(by * 1000)},${Math.round(bz * 1000)}`;
        return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    };

    const edgeCutPoint = new Map();
    const candidates = new Set();
    spatialGrid.querySphere(cx, cy, cz, r * 1.12, (f) => candidates.add(f));
    if (candidates.size === 0) return false;

    const distSqP = (x, y, z) => (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2;

    const enforceFrontOnly = options.isBackfaceProtected !== false;
    for (const f of candidates) {
        if (enforceFrontOnly && normalLocal && meshTopology && meshTopology.faceCount === faceCount) {
            const f3 = f * 3;
            const dot = meshTopology.faceNormals[f3] * normalLocal.x +
                        meshTopology.faceNormals[f3 + 1] * normalLocal.y +
                        meshTopology.faceNormals[f3 + 2] * normalLocal.z;
            if (dot < 0.05) continue;
        } else if (enforceFrontOnly && normalLocal) {
            const b0 = f * 9;
            const ax = pos[b0 + 3] - pos[b0], ay = pos[b0 + 4] - pos[b0 + 1], az = pos[b0 + 5] - pos[b0 + 2];
            const bx = pos[b0 + 6] - pos[b0], by = pos[b0 + 7] - pos[b0 + 1], bz = pos[b0 + 8] - pos[b0 + 2];
            const fnx = ay * bz - az * by, fny = az * bx - ax * bz, fnz = ax * by - ay * bx;
            const flen = Math.hypot(fnx, fny, fnz) || 1;
            const dot = (fnx * normalLocal.x + fny * normalLocal.y + fnz * normalLocal.z) / flen;
            if (dot < 0.05) continue;
        }
        const b = f * 9;
        const v = [
            [pos[b], pos[b + 1], pos[b + 2]],
            [pos[b + 3], pos[b + 4], pos[b + 5]],
            [pos[b + 6], pos[b + 7], pos[b + 8]]
        ];
        const dSq = [distSqP(v[0][0], v[0][1], v[0][2]), distSqP(v[1][0], v[1][1], v[1][2]), distSqP(v[2][0], v[2][1], v[2][2])];
        const ins = [dSq[0] <= rSq, dSq[1] <= rSq, dSq[2] <= rSq];
        const inCount = (ins[0] ? 1 : 0) + (ins[1] ? 1 : 0) + (ins[2] ? 1 : 0);
        // Only split triangles straddling the circle boundary!
        if (inCount === 0 || inCount === 3) continue;

        const pairs = [[0, 1], [1, 2], [2, 0]];
        for (let e = 0; e < 3; e++) {
            const [i, j] = pairs[e];
            if (ins[i] === ins[j]) continue;
            const ek = edgeKey(v[i][0], v[i][1], v[i][2], v[j][0], v[j][1], v[j][2]);
            if (edgeCutPoint.has(ek)) continue;
            // Solve exact ray-sphere intersection |A + t*(B - A) - C|² = r²
            const ax = v[i][0] - cx, ay = v[i][1] - cy, az = v[i][2] - cz;
            const dx = v[j][0] - v[i][0], dy = v[j][1] - v[i][1], dz = v[j][2] - v[i][2];
            const qa = dx * dx + dy * dy + dz * dz;
            if (qa < 1e-10) continue;
            const qb = 2 * (ax * dx + ay * dy + az * dz);
            const qc = ax * ax + ay * ay + az * az - rSq;
            const disc = Math.max(0, qb * qb - 4 * qa * qc);
            const sq = Math.sqrt(disc);
            const t1 = (-qb - sq) / (2 * qa);
            const t2 = (-qb + sq) / (2 * qa);
            let t = (t1 > 0.04 && t1 < 0.96) ? t1 : ((t2 > 0.04 && t2 < 0.96) ? t2 : -1);
            if (t > 0) {
                edgeCutPoint.set(ek, [
                    v[i][0] + dx * t,
                    v[i][1] + dy * t,
                    v[i][2] + dz * t
                ]);
            }
        }
    }

    if (edgeCutPoint.size === 0) return false;

    const outPos = [];
    const outColors = [];
    const pushTri = (a, b, c, col) => {
        outPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        outColors.push(col);
    };

    for (let f = 0; f < faceCount; f++) {
        const b = f * 9;
        const v0 = [pos[b], pos[b + 1], pos[b + 2]];
        const v1 = [pos[b + 3], pos[b + 4], pos[b + 5]];
        const v2 = [pos[b + 6], pos[b + 7], pos[b + 8]];
        const col = triangleColors[f];

        const c01 = edgeCutPoint.get(edgeKey(v0[0], v0[1], v0[2], v1[0], v1[1], v1[2]));
        const c12 = edgeCutPoint.get(edgeKey(v1[0], v1[1], v1[2], v2[0], v2[1], v2[2]));
        const c20 = edgeCutPoint.get(edgeKey(v2[0], v2[1], v2[2], v0[0], v0[1], v0[2]));
        const cnt = (c01 ? 1 : 0) + (c12 ? 1 : 0) + (c20 ? 1 : 0);

        if (cnt === 0) {
            pushTri(v0, v1, v2, col);
        } else if (cnt === 1) {
            if (c01) { pushTri(v0, c01, v2, col); pushTri(c01, v1, v2, col); }
            else if (c12) { pushTri(v1, c12, v0, col); pushTri(c12, v2, v0, col); }
            else { pushTri(v2, c20, v1, col); pushTri(c20, v0, v1, col); }
        } else if (cnt === 2) {
            let A, B, C, pAB, pCA;
            if (!c12) { A = v0; B = v1; C = v2; pAB = c01; pCA = c20; }
            else if (!c20) { A = v1; B = v2; C = v0; pAB = c12; pCA = c01; }
            else { A = v2; B = v0; C = v1; pAB = c20; pCA = c12; }
            pushTri(A, pAB, pCA, col);
            pushTri(pAB, B, C, col);
            pushTri(pAB, C, pCA, col);
        } else {
            pushTri(v0, c01, c20, col);
            pushTri(c01, v1, c12, col);
            pushTri(c20, c12, v2, col);
            pushTri(c01, c12, c20, col);
        }
    }

    const newGeom = new THREE.BufferGeometry();
    newGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(outPos), 3));
    newGeom.computeVertexNormals();
    newGeom.computeBoundingBox();
    newGeom.computeBoundingSphere();
    if (newGeom.computeBoundsTree) newGeom.computeBoundsTree();

    currentMesh.geometry = newGeom;
    syncMultiCopyGeometries(newGeom);
    if (geom.disposeBoundsTree) geom.disposeBoundsTree();
    geom.dispose();
    triangleColors = new Uint8Array(outColors);
    currentGeoGen++;
    aoScores = null;
    wallThicknessScores = null;
    resetPendingBufferRanges();

    spatialGrid = new SpatialGrid(newGeom, 32);
    if (options.deferPostBuild) {
        _topologyDirty = true;
    } else {
        meshTopology = buildMeshTopology(newGeom);
        _topologyDirty = false;
        precomputeGeometryMetrics(newGeom);
    }
    updateMeshVisualColors(-1, -1, !!options.deferPostBuild);
    if (!options.deferPostBuild) {
        if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
        if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
    }
    return true;
}

function subdivideCurrentMesh() {
    if (!currentMesh || !triangleColors) {
        showToast(currentLang === 'fr' ? "Veuillez charger un modèle d'abord." : "Please load a 3D model first.");
        return;
    }
    const geom = currentMesh.geometry;
    const posAttr = geom.attributes.position;
    if (!posAttr) return;
    const pos = posAttr.array;
    const faceCount = (pos.length / 9) | 0;

    if (faceCount > 120000) {
        showToast(currentLang === 'fr' ? "Le maillage a déjà une très haute densité (>120k faces) !" : "Mesh already has very high polygon density (>120k faces)!");
        return;
    }

    const newPos = new Float32Array(faceCount * 4 * 9);
    const newColors = new Uint8Array(faceCount * 4);

    for (let f = 0; f < faceCount; f++) {
        const p = f * 9;
        const x0 = pos[p],     y0 = pos[p + 1], z0 = pos[p + 2];
        const x1 = pos[p + 3], y1 = pos[p + 4], z1 = pos[p + 5];
        const x2 = pos[p + 6], y2 = pos[p + 7], z2 = pos[p + 8];

        const m01_x = (x0 + x1) * 0.5, m01_y = (y0 + y1) * 0.5, m01_z = (z0 + z1) * 0.5;
        const m12_x = (x1 + x2) * 0.5, m12_y = (y1 + y2) * 0.5, m12_z = (z1 + z2) * 0.5;
        const m20_x = (x2 + x0) * 0.5, m20_y = (y2 + y0) * 0.5, m20_z = (z2 + z0) * 0.5;

        const col = triangleColors[f];
        const base = f * 36;

        newPos[base]      = x0;    newPos[base + 1]  = y0;    newPos[base + 2]  = z0;
        newPos[base + 3]  = m01_x; newPos[base + 4]  = m01_y; newPos[base + 5]  = m01_z;
        newPos[base + 6]  = m20_x; newPos[base + 7]  = m20_y; newPos[base + 8]  = m20_z;

        newPos[base + 9]  = m01_x; newPos[base + 10] = m01_y; newPos[base + 11] = m01_z;
        newPos[base + 12] = x1;    newPos[base + 13] = y1;    newPos[base + 14] = z1;
        newPos[base + 15] = m12_x; newPos[base + 16] = m12_y; newPos[base + 17] = m12_z;

        newPos[base + 18] = m20_x; newPos[base + 19] = m20_y; newPos[base + 20] = m20_z;
        newPos[base + 21] = m12_x; newPos[base + 22] = m12_y; newPos[base + 23] = m12_z;
        newPos[base + 24] = x2;    newPos[base + 25] = y2;    newPos[base + 26] = z2;

        newPos[base + 27] = m01_x; newPos[base + 28] = m01_y; newPos[base + 29] = m01_z;
        newPos[base + 30] = m12_x; newPos[base + 31] = m12_y; newPos[base + 32] = m12_z;
        newPos[base + 33] = m20_x; newPos[base + 34] = m20_y; newPos[base + 35] = m20_z;

        const f4 = f * 4;
        newColors[f4] = col; newColors[f4 + 1] = col; newColors[f4 + 2] = col; newColors[f4 + 3] = col;
    }

    const newGeom = new THREE.BufferGeometry();
    newGeom.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
    newGeom.computeVertexNormals();
    newGeom.computeBoundingBox();
    newGeom.computeBoundingSphere();
    if (newGeom.computeBoundsTree) newGeom.computeBoundsTree();

    currentMesh.geometry = newGeom;
    syncMultiCopyGeometries(newGeom);
    if (geom.disposeBoundsTree) geom.disposeBoundsTree();
    geom.dispose();
    triangleColors = newColors;
    currentGeoGen++;
    aoScores = null;
    wallThicknessScores = null;
    resetPendingBufferRanges();

    spatialGrid = new SpatialGrid(newGeom, 32);
    meshTopology = buildMeshTopology(newGeom);
    _topologyDirty = false;
    precomputeGeometryMetrics(newGeom);
    updateMeshVisualColors();
    if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
    if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
    commitHistory(true);

    const tmpl = translations[currentLang].toastMeshSubdivided || "Mesh subdivided: {count} triangles!";
    showToast(tmpl.replace('{count}', newColors.length.toLocaleString()));
}

// ==========================================
// 🎨 PER-SLOT PBR VERTEX ATTRIBUTE (SIMULTANEOUS MATTE / SILK / METALLIC / PETG!)
// ==========================================
function getSlotPbrValues(slot) {
    const t = String((slot && slot.type) || 'PLA Basic').toLowerCase();
    let r = 0.44, m = 0.08, op = 1.0;
    if (t.includes('silk')) { r = 0.16; m = 0.58; }
    else if (t.includes('metal') || t.includes('cf') || t.includes('sparkle') || t.includes('galaxy')) { r = 0.28; m = 0.72; }
    else if (t.includes('matte') || t.includes('wood') || t.includes('marble')) { r = 0.84; m = 0.02; }
    else if (t.includes('petg') || t.includes('translucent') || t.includes('clear')) { r = 0.14; m = 0.06; op = t.includes('translucent') || t.includes('clear') ? 0.78 : 1.0; }
    else if (t.includes('tpu')) { r = 0.58; m = 0.03; }
    else if (t.includes('abs') || t.includes('asa')) { r = 0.36; m = 0.05; }
    else if (t.includes('support') || t.includes('pva')) { r = 0.72; m = 0.02; }
    // Hybrid array+object contract: supports BOTH const [r,m] = getSlotPbrValues() AND pbr.roughness/metalness/opacity!
    const res = [r, m];
    res.roughness = r;
    res.metalness = m;
    res.opacity = op;
    return res;
}

function attachPerSlotPBRShader(material) {
    if (!material || material.userData._perSlotPbrAttached) return;
    material.userData._perSlotPbrAttached = true;
    material.userData.usePerSlotPbr = { value: 1.0 };
    material.onBeforeCompile = (shader) => {
        shader.uniforms.uUsePerSlotPbr = material.userData.usePerSlotPbr;
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec2 aPbrProps;\nvarying vec2 vPbrProps;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbrProps = aPbrProps;');
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float uUsePerSlotPbr;\nvarying vec2 vPbrProps;')
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (uUsePerSlotPbr > 0.5 && vPbrProps.x > 0.01) { roughnessFactor = clamp(vPbrProps.x, 0.05, 0.98); }')
            .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (uUsePerSlotPbr > 0.5 && vPbrProps.x > 0.01) { metalnessFactor = clamp(vPbrProps.y, 0.0, 0.95); }');
    };
    material.customProgramCacheKey = () => 'studios_pro_per_slot_pbr_v4';
}

function updatePerSlotPBRBuffer(startFace = -1, endFace = -1) {
    if (!currentMesh || !triangleColors) return;
    const geom = currentMesh.geometry;
    const vertCount = geom.attributes.position.count;
    const faceCount = (vertCount / 3) | 0;
    let pbrAttr = geom.attributes.aPbrProps;
    const fullInit = !pbrAttr || pbrAttr.count !== vertCount;
    if (fullInit) {
        pbrAttr = new THREE.BufferAttribute(new Float32Array(vertCount * 2), 2);
        geom.setAttribute('aPbrProps', pbrAttr);
    }
    const arr = pbrAttr.array;
    const slotPbrCache = filamentSlots.map(s => getSlotPbrValues(s));
    const f0 = (!fullInit && startFace >= 0) ? Math.max(0, startFace) : 0;
    const f1 = (!fullInit && endFace >= f0) ? Math.min(faceCount - 1, endFace) : (faceCount - 1);
    for (let f = f0; f <= f1; f++) {
        const s = triangleColors[f] || 0;
        const rm = slotPbrCache[s] || slotPbrCache[0] || [0.44, 0.08];
        const b = f * 6;
        arr[b] = rm[0]; arr[b + 1] = rm[1];
        arr[b + 2] = rm[0]; arr[b + 3] = rm[1];
        arr[b + 4] = rm[0]; arr[b + 5] = rm[1];
    }
    if (!fullInit && startFace >= 0 && endFace >= startFace) {
        if (f0 < _pendingPbrMinFace) _pendingPbrMinFace = f0;
        if (f1 > _pendingPbrMaxFace) _pendingPbrMaxFace = f1;
        pbrAttr.updateRange = { offset: _pendingPbrMinFace * 6, count: (_pendingPbrMaxFace - _pendingPbrMinFace + 1) * 6 };
    } else {
        _pendingPbrMinFace = 0;
        _pendingPbrMaxFace = faceCount - 1;
        pbrAttr.updateRange = { offset: 0, count: -1 };
    }
    pbrAttr.needsUpdate = true;
}

// ==========================================
// 🔄 BUFFER COLOR UPDATE (UNIONED DIRTY RANGE!) & DELTA-COMPRESSED HISTORY (<15MB RAM!)
// ==========================================
function updateMeshVisualColors(dirtyMinFace = -1, dirtyMaxFace = -1, deferStats = false) {
    if (!currentMesh || !triangleColors) return;
    const geom = currentMesh.geometry;
    let colorAttr = geom.attributes.color;
    const vertCount = geom.attributes.position.count;
    const fullRealloc = !colorAttr || colorAttr.count !== vertCount;

    if (fullRealloc) {
        colorAttr = new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3);
        geom.setAttribute('color', colorAttr);
    }

    const faceCount = (vertCount / 3) | 0;
    const colArr = colorAttr.array;
    const hasSolo = (typeof soloSlotIndex === 'number' && soloSlotIndex >= 0);

    const fStart = (!fullRealloc && dirtyMinFace >= 0) ? Math.max(0, dirtyMinFace) : 0;
    const fEnd = (!fullRealloc && dirtyMaxFace >= fStart) ? Math.min(faceCount - 1, dirtyMaxFace) : (faceCount - 1);

    for (let f = fStart; f <= fEnd; f++) {
        const s = triangleColors[f] || 0;
        let rgb;
        if (hasSolo && s !== soloSlotIndex) {
            rgb = [0.16, 0.20, 0.27];
        } else {
            rgb = slotRgbFloats[s] || slotRgbFloats[0] || [0.95, 0.95, 0.95];
        }
        const base = f * 9;
        colArr[base]     = rgb[0]; colArr[base + 1] = rgb[1]; colArr[base + 2] = rgb[2];
        colArr[base + 3] = rgb[0]; colArr[base + 4] = rgb[1]; colArr[base + 5] = rgb[2];
        colArr[base + 6] = rgb[0]; colArr[base + 7] = rgb[1]; colArr[base + 8] = rgb[2];
    }

    if (!fullRealloc && dirtyMinFace >= 0 && dirtyMaxFace >= dirtyMinFace) {
        if (fStart < _pendingColorMinFace) _pendingColorMinFace = fStart;
        if (fEnd > _pendingColorMaxFace) _pendingColorMaxFace = fEnd;
        colorAttr.updateRange = { offset: _pendingColorMinFace * 9, count: (_pendingColorMaxFace - _pendingColorMinFace + 1) * 9 };
    } else {
        _pendingColorMinFace = 0;
        _pendingColorMaxFace = faceCount - 1;
        colorAttr.updateRange = { offset: 0, count: -1 };
    }
    colorAttr.needsUpdate = true;
    updatePerSlotPBRBuffer(fullRealloc ? -1 : fStart, fullRealloc ? -1 : fEnd);
    if (typeof requestRender === 'function') requestRender();

    if (typeof markCbnDirty === 'function') markCbnDirty();
    if (!deferStats && typeof updateStats === 'function') {
        if (_deferredStatsTimer) { clearTimeout(_deferredStatsTimer); _deferredStatsTimer = null; }
        updateStats();
    } else if (deferStats && typeof updateStats === 'function') {
        if (_deferredStatsTimer) clearTimeout(_deferredStatsTimer);
        _deferredStatsTimer = setTimeout(() => {
            _deferredStatsTimer = null;
            updateStats();
        }, 280);
    }
}

// Reconstruct full Uint8Array colors at any history index (supports compact delta entries!)
function _materializeHistoryColors(targetIdx) {
    if (targetIdx < 0 || targetIdx >= colorHistory.length) return null;
    // Walk backward to nearest full color snapshot
    let baseIdx = targetIdx;
    while (baseIdx > 0 && colorHistory[baseIdx].isDelta) baseIdx--;
    const baseEntry = colorHistory[baseIdx];
    if (!baseEntry || !baseEntry.colors) return null;
    let out = new Uint8Array(baseEntry.colors);
    for (let i = baseIdx + 1; i <= targetIdx; i++) {
        const e = colorHistory[i];
        if (!e.isDelta && e.colors) {
            out = new Uint8Array(e.colors);
            continue;
        }
        if (e.isDelta && e.indices && e.next) {
            for (let k = 0; k < e.indices.length; k++) {
                const f = e.indices[k];
                if (f < out.length) out[f] = e.next[k];
            }
        }
    }
    return out;
}

function commitHistory(savePositions = false, isInitialLoad = false) {
    if (!triangleColors || !currentMesh) return;
    if (historyIndex < colorHistory.length - 1) {
        colorHistory = colorHistory.slice(0, historyIndex + 1);
    }
    const geom = currentMesh.geometry;
    const prevEntry = colorHistory.length > 0 ? colorHistory[colorHistory.length - 1] : null;
    const canDelta = !savePositions && !isInitialLoad && prevEntry && prevEntry.geoGen === currentGeoGen;

    let entry;
    if (canDelta) {
        const prevColors = _materializeHistoryColors(colorHistory.length - 1);
        if (prevColors && prevColors.length === triangleColors.length) {
            const diffIdx = [];
            const diffPrev = [];
            const diffNext = [];
            for (let f = 0; f < triangleColors.length; f++) {
                if (prevColors[f] !== triangleColors[f]) {
                    diffIdx.push(f);
                    diffPrev.push(prevColors[f]);
                    diffNext.push(triangleColors[f]);
                }
            }
            // Store compact delta when < 40% of faces changed
            if (diffIdx.length < triangleColors.length * 0.4) {
                entry = {
                    isDelta: true,
                    baseLen: triangleColors.length,
                    indices: new Uint32Array(diffIdx),
                    prev: new Uint8Array(diffPrev),
                    next: new Uint8Array(diffNext),
                    colors: null,
                    slots: filamentSlots.map(s => ({ ...s })),
                    positions: null,
                    geoGen: currentGeoGen
                };
            }
        }
    }

    if (!entry) {
        entry = {
            isDelta: false,
            colors: new Uint8Array(triangleColors),
            slots: filamentSlots.map(s => ({ ...s })),
            positions: (savePositions || isInitialLoad) ? new Float32Array(geom.attributes.position.array) : null,
            geoGen: currentGeoGen
        };
    }

    colorHistory.push(entry);

    // Cap heavy geometry Float32 snapshots to MAX_GEO_SNAPSHOTS to prevent mobile OOM crashes!
    let geoSnapCount = 0;
    for (let i = 0; i < colorHistory.length; i++) if (colorHistory[i].positions) geoSnapCount++;
    while (geoSnapCount > MAX_GEO_SNAPSHOTS && colorHistory.length > 2) {
        // Drop oldest history entries until the oldest geo snapshot is folded out
        const dropped = colorHistory.shift();
        if (dropped.positions) geoSnapCount--;
        if (colorHistory[0].isDelta) {
            // Materialize new base so delta chain always has a solid root
            const rootColors = dropped.colors ? new Uint8Array(dropped.colors) : new Uint8Array(colorHistory[0].baseLen || 0);
            if (colorHistory[0].indices && colorHistory[0].next) {
                for (let k = 0; k < colorHistory[0].indices.length; k++) {
                    const f = colorHistory[0].indices[k];
                    if (f < rootColors.length) rootColors[f] = colorHistory[0].next[k];
                }
            }
            colorHistory[0].isDelta = false;
            colorHistory[0].colors = rootColors;
            colorHistory[0].indices = null;
            colorHistory[0].prev = null;
            colorHistory[0].next = null;
        }
        if (!colorHistory[0].positions && dropped.positions && colorHistory[0].geoGen === dropped.geoGen) {
            colorHistory[0].positions = dropped.positions;
            geoSnapCount++;
        }
    }

    while (colorHistory.length > MAX_HISTORY_STATES) {
        const shifted = colorHistory.shift();
        if (colorHistory.length > 0) {
            if (colorHistory[0].isDelta) {
                const rootColors = shifted.colors ? new Uint8Array(shifted.colors) : new Uint8Array(colorHistory[0].baseLen || 0);
                if (colorHistory[0].indices && colorHistory[0].next) {
                    for (let k = 0; k < colorHistory[0].indices.length; k++) {
                        const f = colorHistory[0].indices[k];
                        if (f < rootColors.length) rootColors[f] = colorHistory[0].next[k];
                    }
                }
                colorHistory[0].isDelta = false;
                colorHistory[0].colors = rootColors;
                colorHistory[0].indices = null;
                colorHistory[0].prev = null;
                colorHistory[0].next = null;
            }
            if (!colorHistory[0].positions && shifted.positions && colorHistory[0].geoGen === shifted.geoGen) {
                colorHistory[0].positions = shifted.positions;
            }
        }
    }

    historyIndex = colorHistory.length - 1;
    if (!isInitialLoad && typeof markProjectDirty === 'function') {
        markProjectDirty();
    }
}

// Backward-compatible alias
function saveHistory(savePositions = false) {
    commitHistory(savePositions, false);
}

function restoreHistoryEntry(entry, targetIdx) {
    if (!entry || !currentMesh) return;
    const idx = typeof targetIdx === 'number' ? targetIdx : historyIndex;
    const fullColors = entry.isDelta ? _materializeHistoryColors(idx) : entry.colors;
    if (!fullColors) return;

    if (entry.slots && entry.slots.length >= 2) {
        filamentSlots = entry.slots.map(s => ({ ...s }));
        if (activeSlotIndex >= filamentSlots.length) activeSlotIndex = 0;
        if (typeof soloSlotIndex === 'number' && soloSlotIndex >= filamentSlots.length) soloSlotIndex = -1;
        refreshSlotRgbFloats();
        renderFilamentGrid();
    }

    const geom = currentMesh.geometry;
    const neededVerts = fullColors.length * 3;
    const needsGeoRestore = (entry.geoGen !== currentGeoGen) || (geom.attributes.position.count !== neededVerts);

    if (needsGeoRestore) {
        let posSrc = entry.positions;
        if (!posSrc) {
            for (let i = idx; i >= 0; i--) {
                if (colorHistory[i].positions && colorHistory[i].geoGen === entry.geoGen) {
                    posSrc = colorHistory[i].positions;
                    break;
                }
            }
            if (!posSrc) {
                for (let i = idx; i >= 0; i--) {
                    if (colorHistory[i].positions && colorHistory[i].positions.length === fullColors.length * 9) {
                        posSrc = colorHistory[i].positions;
                        break;
                    }
                }
            }
        }
        if (posSrc) {
            if (geom.disposeBoundsTree) geom.disposeBoundsTree();
            // CRITICAL: three-mesh-bvh@0.5.10 attaches a permuted geometry.index — MUST clear it before changing position!
            geom.setIndex(null);
            geom.deleteAttribute('normal');
            geom.deleteAttribute('color');
            geom.deleteAttribute('aPbrProps');
            geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(posSrc), 3));
            geom.computeVertexNormals();
            geom.computeBoundingBox();
            geom.computeBoundingSphere();
            if (geom.computeBoundsTree) geom.computeBoundsTree();
            resetPendingBufferRanges();
            spatialGrid = new SpatialGrid(geom, 32);
            meshTopology = buildMeshTopology(geom);
            _topologyDirty = false;
            precomputeGeometryMetrics(geom);
            currentGeoGen = entry.geoGen;
            aoScores = null;
            wallThicknessScores = null;
            if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
        }
    }

    const faceCount = (geom.attributes.position.count / 3) | 0;
    triangleColors = new Uint8Array(faceCount);
    triangleColors.set(fullColors.subarray(0, faceCount));
    if (typeof sculptAccumByVid !== 'undefined' && sculptAccumByVid) sculptAccumByVid.clear();
    if (typeof isShowingPurgeHeatmap !== 'undefined') {
        isShowingPurgeHeatmap = false;
        const hb = document.getElementById('btn-purge-heatmap');
        if (hb) hb.classList.remove('active');
    }
    if (typeof activePreflightMode !== 'undefined' && activePreflightMode !== 'none' && typeof setPreflightMode === 'function') {
        setPreflightMode('none', true);
    }
    if (typeof markCbnDirty === 'function') markCbnDirty();
    if (typeof updateMirrorPlaneHelper === 'function') updateMirrorPlaneHelper();
    if (typeof updateShadowCameraForMesh === 'function') updateShadowCameraForMesh();
    if (typeof updateVirtualPrintBedVisual === 'function') updateVirtualPrintBedVisual();
    if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
    if (typeof updateContextToolbar === 'function') updateContextToolbar();
    updateMeshVisualColors();
}

function undoColor() {
    if (historyIndex > 0) {
        const cur = colorHistory[historyIndex];
        historyIndex--;
        const target = colorHistory[historyIndex];
        // O(delta) fast path when stepping backward across a pure color delta on same geoGen
        if (cur && cur.isDelta && cur.prev && cur.indices && target && cur.geoGen === currentGeoGen && target.geoGen === currentGeoGen &&
            triangleColors && triangleColors.length === cur.baseLen && (!target.slots || target.slots.length === filamentSlots.length)) {
            let minF = Infinity, maxF = -1;
            for (let k = 0; k < cur.indices.length; k++) {
                const f = cur.indices[k];
                if (f < triangleColors.length) {
                    triangleColors[f] = cur.prev[k];
                    if (f < minF) minF = f;
                    if (f > maxF) maxF = f;
                }
            }
            if (target.slots && target.slots.length >= 2) {
                filamentSlots = target.slots.map(s => ({ ...s }));
                if (activeSlotIndex >= filamentSlots.length) activeSlotIndex = 0;
                refreshSlotRgbFloats();
                renderFilamentGrid();
                minF = -1; maxF = -1;
            }
            if (typeof isShowingPurgeHeatmap !== 'undefined' && isShowingPurgeHeatmap) {
                isShowingPurgeHeatmap = false;
                const hb = document.getElementById('btn-purge-heatmap');
                if (hb) hb.classList.remove('active');
                minF = -1; maxF = -1;
            }
            if (typeof activePreflightMode !== 'undefined' && activePreflightMode !== 'none' && typeof setPreflightMode === 'function') {
                setPreflightMode('none', true);
                minF = -1; maxF = -1;
            }
            updateMeshVisualColors(minF, maxF);
        } else {
            restoreHistoryEntry(target, historyIndex);
        }
        showToast(currentLang === 'fr' ? "Annulation appliquée" : "Undo applied");
    } else {
        showToast(currentLang === 'fr' ? "Rien à annuler" : "Nothing to undo");
    }
}

function redoColor() {
    if (historyIndex < colorHistory.length - 1) {
        historyIndex++;
        const target = colorHistory[historyIndex];
        // O(delta) fast path when stepping forward across a pure color delta on same geoGen
        if (target && target.isDelta && target.next && target.indices && target.geoGen === currentGeoGen &&
            triangleColors && triangleColors.length === target.baseLen && (!target.slots || target.slots.length === filamentSlots.length)) {
            let minF = Infinity, maxF = -1;
            for (let k = 0; k < target.indices.length; k++) {
                const f = target.indices[k];
                if (f < triangleColors.length) {
                    triangleColors[f] = target.next[k];
                    if (f < minF) minF = f;
                    if (f > maxF) maxF = f;
                }
            }
            if (target.slots && target.slots.length >= 2) {
                filamentSlots = target.slots.map(s => ({ ...s }));
                if (activeSlotIndex >= filamentSlots.length) activeSlotIndex = 0;
                refreshSlotRgbFloats();
                renderFilamentGrid();
                minF = -1; maxF = -1;
            }
            updateMeshVisualColors(minF, maxF);
        } else {
            restoreHistoryEntry(target, historyIndex);
        }
        showToast(currentLang === 'fr' ? "Rétablissement appliqué" : "Redo applied");
    } else {
        showToast(currentLang === 'fr' ? "Rien à rétablir" : "Nothing to redo");
    }
}

// ==========================================
// ⚡ WATERTIGHT BOUNDARY-PRESERVING MESH DECIMATOR (WINDING-AWARE, THIN-WALL SAFE!)
// ==========================================
function vertexClusterSimplify(positions, targetTriangles = 180000, inColors = null, preserveColorBorders = true) {
    const origTriCount = (positions.length / 9) | 0;
    if (origTriCount <= targetTriangles) {
        return { positions, colors: inColors, triCount: origTriCount, wasOptimized: false };
    }

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    const posLen = positions.length;
    for (let i = 0; i < posLen; i += 3) {
        const x = positions[i], y = positions[i + 1], z = positions[i + 2];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }

    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const spanZ = maxZ - minZ || 1;
    // Surface-aware grid resolution + maxExtent guard so elongated meshes NEVER hit the 10-bit (1023) clamp!
    const maxSpan = Math.max(spanX, spanY, spanZ);
    const surfDiag = Math.sqrt((spanX * spanY + spanY * spanZ + spanZ * spanX) / 3) || maxSpan;
    const gridRes = Math.min(512, Math.max(64, Math.round(Math.sqrt(targetTriangles * 0.35))));
    const cellSize = Math.max(surfDiag / gridRes, maxSpan / 1000);
    const invCell = 1.0 / cellSize;

    const clusterMap = new Map();
    let clusterCount = 0;
    const vertCount = (posLen / 3) | 0;
    const vertCluster = new Int32Array(vertCount);

    let borderVertKeys = null;
    if (preserveColorBorders && inColors && inColors.length >= origTriCount) {
        const posColorMap = new Map();
        borderVertKeys = new Set();
        const qKey = (x, y, z) => `${Math.round(x * 1000)}_${Math.round(y * 1000)}_${Math.round(z * 1000)}`;
        for (let f = 0; f < origTriCount; f++) {
            const c = inColors[f];
            const b = f * 9;
            for (let k = 0; k < 3; k++) {
                const pk = qKey(positions[b + k * 3], positions[b + k * 3 + 1], positions[b + k * 3 + 2]);
                const prev = posColorMap.get(pk);
                if (prev === undefined) posColorMap.set(pk, c);
                else if (prev !== c) borderVertKeys.add(pk);
            }
        }
        // Relax seam pinning if >45% of unique vertices are border verts (avoids inverted faces on noisy paint)
        if (borderVertKeys.size > posColorMap.size * 0.45) {
            borderVertKeys = null;
        }
    }

    for (let i = 0; i < vertCount; i++) {
        const idx = i * 3;
        const x = positions[idx], y = positions[idx + 1], z = positions[idx + 2];
        let key;
        if (borderVertKeys && borderVertKeys.size > 0) {
            const pk = `${Math.round(x * 1000)}_${Math.round(y * 1000)}_${Math.round(z * 1000)}`;
            if (borderVertKeys.has(pk)) key = 'B_' + pk;
        }
        if (key === undefined) {
            const gx = Math.min(1023, Math.max(0, Math.floor((x - minX) * invCell)));
            const gy = Math.min(1023, Math.max(0, Math.floor((y - minY) * invCell)));
            const gz = Math.min(1023, Math.max(0, Math.floor((z - minZ) * invCell)));
            key = gx | (gy << 10) | (gz << 20);
        }

        let cl = clusterMap.get(key);
        if (!cl) {
            cl = { id: clusterCount++, count: 1, sumX: x, sumY: y, sumZ: z };
            clusterMap.set(key, cl);
        } else {
            cl.count++;
            cl.sumX += x;
            cl.sumY += y;
            cl.sumZ += z;
        }
        vertCluster[i] = cl.id;
    }

    const repX = new Float32Array(clusterCount);
    const repY = new Float32Array(clusterCount);
    const repZ = new Float32Array(clusterCount);
    for (const cl of clusterMap.values()) {
        const invC = 1.0 / cl.count;
        repX[cl.id] = cl.sumX * invC;
        repY[cl.id] = cl.sumY * invC;
        repZ[cl.id] = cl.sumZ * invC;
    }

    const outPos = [];
    const outColors = inColors ? [] : null;
    const seenTriangles = new Set();

    for (let f = 0; f < origTriCount; f++) {
        const i1 = f * 3, i2 = i1 + 1, i3 = i1 + 2;
        const c1 = vertCluster[i1], c2 = vertCluster[i2], c3 = vertCluster[i3];
        if (c1 === c2 || c2 === c3 || c1 === c3) continue;

        // Preserve cyclic winding order so opposing thin-wall faces NEVER cancel out into holes!
        let a = c1, b = c2, c = c3;
        if (b < a && b < c) { a = c2; b = c3; c = c1; }
        else if (c < a && c < b) { a = c3; b = c1; c = c2; }
        const triKey = `${a}_${b}_${c}`;
        if (seenTriangles.has(triKey)) continue;
        seenTriangles.add(triKey);

        outPos.push(
            repX[c1], repY[c1], repZ[c1],
            repX[c2], repY[c2], repZ[c2],
            repX[c3], repY[c3], repZ[c3]
        );
        if (outColors) outColors.push(inColors[f]);
    }

    return {
        positions: new Float32Array(outPos),
        colors: outColors ? new Uint8Array(outColors) : null,
        triCount: (outPos.length / 9) | 0,
        origTriCount,
        wasOptimized: true
    };
}

function optimizeMeshForSlicer(posArray, activeColors, targetTriangles = 600000) {
    if (!posArray || !activeColors) {
        return { positions: new Float32Array(0), colors: new Uint8Array(0), triCount: 0, wasOptimized: false };
    }
    const origTriCount = activeColors.length;
    if (origTriCount <= targetTriangles) {
        return { positions: posArray, colors: activeColors, triCount: origTriCount };
    }
    return vertexClusterSimplify(posArray, targetTriangles, activeColors, true);
}

function simplifyCurrentMeshUI() {
    if (!currentMesh || !triangleColors) {
        showToast(currentLang === 'fr' ? "Veuillez charger un modèle d'abord." : "Please load a 3D model first.");
        return;
    }
    const geom = currentMesh.geometry;
    const posArr = geom.attributes.position.array;
    const origTris = triangleColors.length;
    if (origTris <= 1500) {
        showToast(currentLang === 'fr' ? "Le maillage est déjà très léger (" + origTris + " tris)." : "Mesh is already ultra-light (" + origTris + " tris).");
        return;
    }
    const target = Math.max(1200, Math.min(140000, Math.round(origTris * 0.6)));
    const opt = vertexClusterSimplify(posArr, target, triangleColors, true);
    if (!opt.wasOptimized || opt.triCount === 0 || opt.triCount >= origTris) {
        showToast(currentLang === 'fr' ? "Le maillage est déjà optimisé." : "Mesh is already optimized.");
        return;
    }

    const newGeom = new THREE.BufferGeometry();
    newGeom.setAttribute('position', new THREE.BufferAttribute(opt.positions, 3));
    newGeom.computeVertexNormals();
    newGeom.computeBoundingBox();
    if (newGeom.computeBoundsTree) newGeom.computeBoundsTree();

    if (geom.disposeBoundsTree) geom.disposeBoundsTree();
    geom.dispose();
    currentMesh.geometry = newGeom;
    triangleColors = opt.colors || new Uint8Array(opt.triCount);
    currentGeoGen++;
    aoScores = null;
    wallThicknessScores = null;

    spatialGrid = new SpatialGrid(newGeom, 32);
    meshTopology = buildMeshTopology(newGeom);
    precomputeGeometryMetrics(newGeom);
    updateMeshVisualColors();
    if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
    commitHistory(true);
    showToast(currentLang === 'fr'
        ? `Maillage simplifié : ${origTris.toLocaleString()} ➔ ${opt.triCount.toLocaleString()} triangles !`
        : `Mesh simplified: ${origTris.toLocaleString()} ➔ ${opt.triCount.toLocaleString()} triangles!`);
}

function simplifyGeometryIfNeeded(geom, inColors = null) {
    if (!geom || !geom.attributes.position) return { geom, colors: inColors, optInfo: null };
    const origTriCount = (geom.attributes.position.count / 3) | 0;
    if (origTriCount > 220000) {
        const opt = vertexClusterSimplify(geom.attributes.position.array, 180000, inColors);
        if (opt.wasOptimized && opt.triCount > 0) {
            geom.dispose();
            const newGeom = new THREE.BufferGeometry();
            newGeom.setAttribute('position', new THREE.BufferAttribute(opt.positions, 3));
            return {
                geom: newGeom,
                colors: opt.colors || inColors,
                optInfo: {
                    origK: Math.round(origTriCount / 1000),
                    newK: Math.round(opt.triCount / 1000)
                }
            };
        }
    }
    return { geom, colors: inColors, optInfo: null };
}

// ==========================================
// 📐 ORIENTATION & BED PLACEMENT UTILITIES
// ==========================================
function rotateModel90(axis) {
    if (!currentMesh || !triangleColors) return;
    const geom = currentMesh.geometry;
    if (axis === 'x') geom.rotateX(-Math.PI / 2);
    else if (axis === 'y') geom.rotateY(Math.PI / 2);
    else if (axis === 'z') geom.rotateZ(Math.PI / 2);
    geom.computeVertexNormals();
    alignGeometryToBed(geom);
    if (geom.disposeBoundsTree) geom.disposeBoundsTree();
    geom.setIndex(null);
    if (geom.computeBoundsTree) geom.computeBoundsTree();
    currentGeoGen++;
    aoScores = null;
    wallThicknessScores = null;
    if (typeof capturedBatchHit !== 'undefined') {
        capturedBatchHit = null;
        const bBtn = document.getElementById('btn-generate-batch-zip');
        if (bBtn) bBtn.disabled = true;
    }
    spatialGrid = new SpatialGrid(geom, 32);
    meshTopology = buildMeshTopology(geom);
    _topologyDirty = false;
    precomputeGeometryMetrics(geom);
    if (typeof updateLayerScrubberBounds === 'function') updateLayerScrubberBounds();
    if (typeof updateShadowCameraForMesh === 'function') updateShadowCameraForMesh(geom);
    if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
    if (typeof updateVirtualPrintBedVisual === 'function') updateVirtualPrintBedVisual();
    if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
    if (typeof updateMirrorPlaneHelper === 'function') updateMirrorPlaneHelper();
    if (typeof updateStats === 'function') updateStats();
    if (typeof resetCamera === 'function') resetCamera();
    commitHistory(true);
}

function autoOrientZUpToYUp() {
    // Useful when CAD STL files (Z-up) load lying on their side in Three.js (Y-up)
    if (!currentMesh) return;
    rotateModel90('x');
    showToast(currentLang === 'fr' ? "Modèle pivoté (-90° X) pour le redresser !" : "Model rotated (-90° X) upright!");
}

function layModelFlatOnBed() {
    // Automatically aligns largest flat base cluster downward (-Y in Three.js view)
    if (!currentMesh || !meshTopology) return;
    const { faceNormals, faceCount } = meshTopology;
    const geom = currentMesh.geometry;
    const pos = geom.attributes.position.array;

    const dirs = [
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(-1, 0, 0),
        new THREE.Vector3(1, 0, 0)
    ];
    const scores = new Float64Array(6);
    let maxFaceArea = 0;
    let maxFaceNormal = null;

    for (let f = 0; f < faceCount; f++) {
        const b = f * 9;
        const ax = pos[b + 3] - pos[b], ay = pos[b + 4] - pos[b + 1], az = pos[b + 5] - pos[b + 2];
        const bx = pos[b + 6] - pos[b], by = pos[b + 7] - pos[b + 1], bz = pos[b + 8] - pos[b + 2];
        const area = 0.5 * Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
        const nx = faceNormals[f * 3], ny = faceNormals[f * 3 + 1], nz = faceNormals[f * 3 + 2];
        if (area > maxFaceArea && Math.hypot(nx, ny, nz) > 0.5) {
            maxFaceArea = area;
            maxFaceNormal = new THREE.Vector3(nx, ny, nz).normalize();
        }
        for (let d = 0; d < 6; d++) {
            const dot = nx * dirs[d].x + ny * dirs[d].y + nz * dirs[d].z;
            if (dot > 0.94) scores[d] += area;
        }
    }

    let bestD = 0;
    for (let d = 1; d < 6; d++) {
        if (scores[d] > scores[bestD]) bestD = d;
    }

    let fromDir = dirs[bestD];
    // Handle arbitrary tilted models (e.g. 45° scan) where no cardinal face hit dot > 0.94
    if (scores[bestD] <= 0 && maxFaceNormal && maxFaceNormal.y > -0.94) {
        fromDir = maxFaceNormal;
        bestD = -1;
    }

    if (bestD === 0) {
        alignGeometryToBed(geom);
        if (geom.disposeBoundsTree) geom.disposeBoundsTree();
        geom.setIndex(null);
        if (geom.computeBoundsTree) geom.computeBoundsTree();
        spatialGrid = new SpatialGrid(geom, 32);
        meshTopology = buildMeshTopology(geom);
        if (typeof updateLayerScrubberBounds === 'function') updateLayerScrubberBounds();
        if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
        showToast(currentLang === 'fr' ? "Le modèle est déjà posé à plat sur le plateau." : "Model is already resting flat on build bed.");
        return;
    }

    const q = new THREE.Quaternion().setFromUnitVectors(fromDir, new THREE.Vector3(0, -1, 0));
    geom.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q));
    geom.computeVertexNormals();
    alignGeometryToBed(geom);
    if (geom.disposeBoundsTree) geom.disposeBoundsTree();
    geom.setIndex(null);
    if (geom.computeBoundsTree) geom.computeBoundsTree();
    currentGeoGen++;
    aoScores = null;
    wallThicknessScores = null;
    if (typeof capturedBatchHit !== 'undefined') {
        capturedBatchHit = null;
        const bBtn = document.getElementById('btn-generate-batch-zip');
        if (bBtn) bBtn.disabled = true;
    }
    spatialGrid = new SpatialGrid(geom, 32);
    meshTopology = buildMeshTopology(geom);
    _topologyDirty = false;
    precomputeGeometryMetrics(geom);
    if (typeof updateLayerScrubberBounds === 'function') updateLayerScrubberBounds();
    if (typeof updateShadowCameraForMesh === 'function') updateShadowCameraForMesh(geom);
    if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
    if (typeof updateVirtualPrintBedVisual === 'function') updateVirtualPrintBedVisual();
    if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
    if (typeof updateMirrorPlaneHelper === 'function') updateMirrorPlaneHelper();
    if (typeof updateStats === 'function') updateStats();
    if (typeof resetCamera === 'function') resetCamera();
    commitHistory(true);
    showToast(currentLang === 'fr' ? "Modèle posé à plat sur le plateau !" : "Model laid flat on build bed!");
}

// ==========================================
// 🎯 BAMBU STUDIO / ORCASLICER PAINT_COLOR CODEC
// ==========================================
function encodeBambuPaintColor(slotIdx) {
    // Official Bambu Studio / OrcaSlicer / PrusaSlicer 4-bit right-to-left TriangleSelector codec
    // 0-based slotIdx -> 1-based extruder (1..16+)
    const state = Math.max(0, (slotIdx | 0)) + 1;
    if (state <= 1) return null; // Extruder 1 uses object base extruder
    if (state === 2) return '8';
    const extra = state - 3;
    if (extra <= 14) {
        return extra.toString(16).toUpperCase() + 'C';
    }
    // Properly encode state >= 18 as multi-nibble extended stream (e.g. 18 -> 0FC, 19 -> 1FC)
    let rem = extra;
    let out = 'C';
    while (rem >= 15) {
        out = 'F' + out;
        rem -= 15;
    }
    return rem.toString(16).toUpperCase() + out;
}

function decodeBambuPaintColor(hexStr, defaultSlot = 0) {
    if (!hexStr || typeof hexStr !== 'string') return defaultSlot;
    const clean = hexStr.trim().toUpperCase();
    if (!clean) return defaultSlot;

    // Fast path for unsplit leaf triangles ("4", "8", "0C".."DC")
    if (clean === '4') return 0;
    if (clean === '8') return 1;
    if (clean.length === 2 && clean[1] === 'C') {
        const nib = parseInt(clean[0], 16);
        if (!isNaN(nib) && nib < 15) return Math.max(0, 2 + nib);
    }

    // Recursive tree parser (right-to-left nibble stream) for split Bambu/Orca/Prusa triangles
    // Area weights per PrusaSlicer/Bambu TriangleSelector spec:
    //   splitSides = 1 -> 2 halves [0.5, 0.5]
    //   splitSides = 2 -> 1 half + 2 quarters [0.5, 0.25, 0.25]
    //   splitSides = 3 -> 4 quarters [0.25, 0.25, 0.25, 0.25]
    let idx = clean.length - 1;
    const readNibble = () => {
        if (idx < 0) return 0;
        const val = parseInt(clean[idx--], 16);
        return isNaN(val) ? 0 : val;
    };

    const weights = {};
    function walkNode(areaWeight) {
        if (idx < 0) return;
        const nibble = readNibble();
        const splitSides = nibble & 0x03;
        const code = (nibble >> 2) & 0x03;
        if (splitSides === 0) {
            let state = code;
            if (code === 3) {
                let extra = 0;
                while (idx >= 0) {
                    const n = readNibble();
                    extra += n;
                    if (n < 15) break;
                }
                state = 3 + extra;
            }
            const slot = state > 0 ? (state - 1) : defaultSlot;
            weights[slot] = (weights[slot] || 0) + areaWeight;
        } else if (splitSides === 1) {
            walkNode(areaWeight * 0.5);
            walkNode(areaWeight * 0.5);
        } else if (splitSides === 2) {
            walkNode(areaWeight * 0.5);
            walkNode(areaWeight * 0.25);
            walkNode(areaWeight * 0.25);
        } else {
            const q = areaWeight * 0.25;
            walkNode(q); walkNode(q); walkNode(q); walkNode(q);
        }
    }
    walkNode(1.0);

    let bestSlot = defaultSlot, bestWeight = -1;
    for (const k in weights) {
        if (weights[k] > bestWeight) { bestWeight = weights[k]; bestSlot = parseInt(k, 10); }
    }
    return bestSlot;
}

// Lossless Bambu Studio / OrcaSlicer / PrusaSlicer paint_color Subdivision Tree Expander!
// Reconstructs crisp subdivided brush strokes from imported Bambu 3MF files without blur.
function expandBambuPaintColorTree(ax, ay, az, bx, by, bz, cx, cy, cz, hexStr, defaultSlot, outPos, outSlots, budget) {
    if (!hexStr || typeof hexStr !== 'string') {
        outPos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
        outSlots.push(defaultSlot);
        return;
    }
    const clean = hexStr.trim().toUpperCase();
    if (!clean) {
        outPos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
        outSlots.push(defaultSlot);
        return;
    }
    // Fast leaf check (unsplit triangle or budget exhausted)
    const firstNib = parseInt(clean[clean.length - 1], 16);
    if (isNaN(firstNib) || (firstNib & 0x03) === 0 || (budget && budget.remaining <= 0)) {
        outPos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
        outSlots.push(decodeBambuPaintColor(clean, defaultSlot));
        return;
    }

    let idx = clean.length - 1;
    const readNibble = () => {
        if (idx < 0) return 0;
        const val = parseInt(clean[idx--], 16);
        return isNaN(val) ? 0 : val;
    };

    function emitLeaf(p0x, p0y, p0z, p1x, p1y, p1z, p2x, p2y, p2z, slot) {
        outPos.push(p0x, p0y, p0z, p1x, p1y, p1z, p2x, p2y, p2z);
        outSlots.push(slot);
        if (budget) budget.remaining--;
    }

    function walk(p0x, p0y, p0z, p1x, p1y, p1z, p2x, p2y, p2z, depth) {
        if (idx < 0) {
            emitLeaf(p0x, p0y, p0z, p1x, p1y, p1z, p2x, p2y, p2z, defaultSlot);
            return;
        }
        const nibble = readNibble();
        const splitSides = nibble & 0x03;
        const code = (nibble >> 2) & 0x03;

        if (splitSides === 0) {
            let state = code;
            if (code === 3) {
                let extra = 0;
                while (idx >= 0) {
                    const n = readNibble();
                    extra += n;
                    if (n < 15) break;
                }
                state = 3 + extra;
            }
            const slot = state > 0 ? (state - 1) : defaultSlot;
            emitLeaf(p0x, p0y, p0z, p1x, p1y, p1z, p2x, p2y, p2z, slot);
            return;
        }

        // Depth or triangle budget guard: collapse subtree cleanly to majority color
        if (depth >= 7 || (budget && budget.remaining <= 0)) {
            const weights = {};
            const collapse = (w, sSides) => {
                const subWeights = sSides === 1 ? [0.5, 0.5] : (sSides === 2 ? [0.5, 0.25, 0.25] : [0.25, 0.25, 0.25, 0.25]);
                for (let c = 0; c < subWeights.length; c++) {
                    if (idx < 0) break;
                    const nb = readNibble();
                    const ss = nb & 0x03;
                    const cd = (nb >> 2) & 0x03;
                    if (ss === 0) {
                        let st = cd;
                        if (cd === 3) {
                            let ex = 0;
                            while (idx >= 0) { const nn = readNibble(); ex += nn; if (nn < 15) break; }
                            st = 3 + ex;
                        }
                        const sl = st > 0 ? (st - 1) : defaultSlot;
                        weights[sl] = (weights[sl] || 0) + w * subWeights[c];
                    } else {
                        collapse(w * subWeights[c], ss);
                    }
                }
            };
            collapse(1.0, splitSides);
            let bestS = defaultSlot, bestW = -1;
            for (const k in weights) { if (weights[k] > bestW) { bestW = weights[k]; bestS = parseInt(k, 10); } }
            emitLeaf(p0x, p0y, p0z, p1x, p1y, p1z, p2x, p2y, p2z, bestS);
            return;
        }

        // Rotate triangle vertices by specialSide (0, 1, 2) preserving CCW winding
        const pts = [[p0x, p0y, p0z], [p1x, p1y, p1z], [p2x, p2y, p2z]];
        const s = code % 3;
        const v0 = pts[s], v1 = pts[(s + 1) % 3], v2 = pts[(s + 2) % 3];

        if (splitSides === 1) {
            const mx = (v0[0] + v1[0]) * 0.5, my = (v0[1] + v1[1]) * 0.5, mz = (v0[2] + v1[2]) * 0.5;
            walk(v0[0], v0[1], v0[2], mx, my, mz, v2[0], v2[1], v2[2], depth + 1);
            walk(mx, my, mz, v1[0], v1[1], v1[2], v2[0], v2[1], v2[2], depth + 1);
        } else if (splitSides === 2) {
            // Unsplit edge is (v0, v1); split edges (v1, v2) and (v2, v0)
            const m12x = (v1[0] + v2[0]) * 0.5, m12y = (v1[1] + v2[1]) * 0.5, m12z = (v1[2] + v2[2]) * 0.5;
            const m20x = (v2[0] + v0[0]) * 0.5, m20y = (v2[1] + v0[1]) * 0.5, m20z = (v2[2] + v0[2]) * 0.5;
            walk(v0[0], v0[1], v0[2], v1[0], v1[1], v1[2], m12x, m12y, m12z, depth + 1);
            walk(v0[0], v0[1], v0[2], m12x, m12y, m12z, m20x, m20y, m20z, depth + 1);
            walk(m20x, m20y, m20z, m12x, m12y, m12z, v2[0], v2[1], v2[2], depth + 1);
        } else {
            // All 3 edges split -> 4 congruent sub-triangles
            const m01x = (p0x + p1x) * 0.5, m01y = (p0y + p1y) * 0.5, m01z = (p0z + p1z) * 0.5;
            const m12x = (p1x + p2x) * 0.5, m12y = (p1y + p2y) * 0.5, m12z = (p1z + p2z) * 0.5;
            const m20x = (p2x + p0x) * 0.5, m20y = (p2y + p0y) * 0.5, m20z = (p2z + p0z) * 0.5;
            walk(p0x, p0y, p0z, m01x, m01y, m01z, m20x, m20y, m20z, depth + 1);
            walk(m01x, m01y, m01z, p1x, p1y, p1z, m12x, m12y, m12z, depth + 1);
            walk(m20x, m20y, m20z, m12x, m12y, m12z, p2x, p2y, p2z, depth + 1);
            walk(m01x, m01y, m01z, m12x, m12y, m12z, m20x, m20y, m20z, depth + 1);
        }
    }

    walk(ax, ay, az, bx, by, bz, cx, cy, cz, 0);
}

// ==========================================
// 📂 FILE LOADERS (3MF, STL, OBJ, GLB + AI TEXTURED GLB->3MF)
// ==========================================
function updateShadowCameraForMesh() {
    if (!dirLight1 || !currentMesh || !currentMesh.geometry) return;
    currentMesh.geometry.computeBoundingBox();
    const box = currentMesh.geometry.boundingBox;
    if (!box || box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(18, Math.hypot(size.x, size.y, size.z) * 0.72);
    dirLight1.target.position.copy(center);
    dirLight1.target.updateMatrixWorld();
    dirLight1.position.set(center.x + radius * 1.15, center.y + radius * 1.85, center.z + radius * 1.35);
    const cam = dirLight1.shadow.camera;
    cam.left = -radius;
    cam.right = radius;
    cam.top = radius;
    cam.bottom = -radius;
    cam.near = 0.5;
    cam.far = Math.max(400, radius * 8);
    cam.updateProjectionMatrix();
    dirLight1.shadow.needsUpdate = true;
}

function setLoadedGeometry(geometry, existingColors, optInfo, suppressToast = false) {
    if (!geometry || !geometry.attributes || !geometry.attributes.position || geometry.attributes.position.count < 3) {
        showToast(currentLang === 'fr' ? "Maillage vide ou invalide." : "Empty or invalid 3D geometry.");
        return;
    }
    if (geometry.index) {
        const nonIdx = geometry.toNonIndexed();
        geometry.dispose();
        geometry = nonIdx;
    }

    // Sanitize NaN/Infinity vertices so alignGeometryToBed never poisons the mesh
    const sanitized = sanitizeNonIndexedGeometry(geometry, existingColors);
    geometry = sanitized.geometry;
    existingColors = sanitized.colors;
    if (!geometry.attributes.position || geometry.attributes.position.count < 3) {
        showToast(currentLang === 'fr' ? "Maillage vide ou corrompu (sommets NaN)." : "Empty or corrupted mesh (invalid NaN vertices).");
        return;
    }

    // Reset overlays BEFORE disposing old geometry so active preflight/heatmap hooks never touch disposed buffers
    if (typeof clearExplodedPreview === 'function') clearExplodedPreview();
    if (typeof soloSlotIndex !== 'undefined') soloSlotIndex = -1;
    if (typeof isShowingPurgeHeatmap !== 'undefined') {
        isShowingPurgeHeatmap = false;
        const hb = document.getElementById('btn-purge-heatmap');
        if (hb) hb.classList.remove('active');
    }
    if (typeof activePreflightMode !== 'undefined') {
        activePreflightMode = 'none';
        document.querySelectorAll('.preflight-btn').forEach(b => b.classList.remove('active'));
        const phud = document.getElementById('preflight-status-box');
        if (phud) phud.style.display = 'none';
        const pclean = document.getElementById('btn-preflight-clean-speckles');
        if (pclean) pclean.style.display = 'none';
        const pthicken = document.getElementById('btn-preflight-thicken-lines');
        if (pthicken) pthicken.style.display = 'none';
        const pbleed = document.getElementById('btn-preflight-fix-bleed');
        if (pbleed) pbleed.style.display = 'none';
    }
    if (typeof clearTapePreview === 'function') clearTapePreview();
    if (typeof cancelStampingMode === 'function') cancelStampingMode();
    if (typeof lineStartPoint !== 'undefined') lineStartPoint = null;
    if (typeof sculptAccumByVid !== 'undefined' && sculptAccumByVid) sculptAccumByVid.clear();
    if (typeof capturedBatchHit !== 'undefined') {
        capturedBatchHit = null;
        const bBtn = document.getElementById('btn-generate-batch-zip');
        if (bBtn) bBtn.disabled = true;
        const bStat = document.getElementById('batch-anchor-status');
        if (bStat) bStat.textContent = '';
    }
    if (typeof clearLassoMask === 'function') clearLassoMask(true);

    if (currentMesh) {
        if (currentMesh.geometry && currentMesh.geometry.disposeBoundsTree) {
            currentMesh.geometry.disposeBoundsTree();
        }
        scene.remove(currentMesh);
        currentMesh.geometry.dispose();
        currentMesh.material.dispose();
    }

    geometry.deleteAttribute('normal');
    geometry.computeVertexNormals();
    alignGeometryToBed(geometry);

    const faceCount = (geometry.attributes.position.count / 3) | 0;
    triangleColors = new Uint8Array(faceCount);
    if (existingColors && existingColors.length === faceCount) {
        for (let i = 0; i < faceCount; i++) {
            const s = existingColors[i] || 0;
            triangleColors[i] = s < filamentSlots.length ? s : 0;
        }
    }
    colorHistory = [];
    historyIndex = -1;
    currentGeoGen++;
    aoScores = null;
    wallThicknessScores = null;
    _topologyDirty = false;
    resetPendingBufferRanges();

    if (geometry.computeBoundsTree) geometry.computeBoundsTree();
    spatialGrid = new SpatialGrid(geometry, 32);
    meshTopology = buildMeshTopology(geometry);
    precomputeGeometryMetrics(geometry);

    const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.45,
        metalness: 0.08,
        side: THREE.DoubleSide,
        shadowSide: THREE.FrontSide, // Eliminates DoubleSide self-shadowing diagonal acne!
        wireframe: typeof isWireframe !== 'undefined' ? isWireframe : false,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1
    });
    attachPerSlotPBRShader(material);

    currentMesh = new THREE.Mesh(geometry, material);
    currentMesh.castShadow = true;
    currentMesh.receiveShadow = true;
    scene.add(currentMesh);

    updateShadowCameraForMesh();
    if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
    if (typeof layerScrubberReset === 'function') layerScrubberReset();
    if (typeof updateMirrorPlaneHelper === 'function') updateMirrorPlaneHelper();
    if (typeof applyActivePBRMaterialToMesh === 'function') applyActivePBRMaterialToMesh();
    if (typeof updateVirtualPrintBedVisual === 'function') updateVirtualPrintBedVisual();
    if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
    refreshSlotRgbFloats();
    updateMeshVisualColors();
    if (typeof resetCamera === 'function') resetCamera();
    const box = new THREE.Box3().setFromObject(currentMesh);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 1);
    if (typeof controls !== 'undefined' && controls) {
        controls.minDistance = Math.max(0.5, maxDim * 0.08);
        controls.maxDistance = Math.max(600, maxDim * 12);
    }
    if (typeof adaptBrushToModel === 'function') adaptBrushToModel(size);
    if (typeof onV6ModelLoaded === 'function') onV6ModelLoaded(size);
    commitHistory(true, true); // Initial load state (does NOT mark session dirty!)

    if (!suppressToast) {
        if (optInfo) {
            const tmpl = translations[currentLang]?.toastOptimized || "⚡ Model auto-optimized for fluid 60 FPS painting! ({orig}k ➔ {new}k triangles)";
            showToast(tmpl.replace('{orig}', optInfo.origK).replace('{new}', optInfo.newK));
        } else {
            showToast(translations[currentLang].toastLoaded);
        }
    }
}

// Pure-JS Binary + ASCII .PLY Parser (3D Scans, Polycam, ZBrush, MeshLab) with Vertex Color Extraction
function loadPLYData(arrayBuffer) {
    try {
        const bytes = new Uint8Array(arrayBuffer);
        const decoder = new TextDecoder('ascii');
        const headerProbe = decoder.decode(bytes.subarray(0, Math.min(bytes.length, 8192)));
        const endHdrIdx = headerProbe.indexOf('end_header');
        if (endHdrIdx === -1) throw new Error('Invalid PLY header');
        let dataStart = endHdrIdx + 'end_header'.length;
        if (bytes[dataStart] === 13) dataStart++;
        if (bytes[dataStart] === 10) dataStart++;

        const headerLines = headerProbe.slice(0, endHdrIdx).split(/\r?\n/);
        let format = 'ascii';
        let vertCount = 0, faceCount = 0;
        let currentElem = null;
        const vertProps = [];
        let faceListCountType = 'uchar', faceListIdxType = 'int';

        for (const rawLine of headerLines) {
            const line = rawLine.trim();
            if (!line || line.startsWith('comment')) continue;
            const parts = line.split(/\s+/);
            if (parts[0] === 'format') format = parts[1];
            else if (parts[0] === 'element') {
                currentElem = parts[1];
                if (currentElem === 'vertex') vertCount = parseInt(parts[2], 10) || 0;
                else if (currentElem === 'face') faceCount = parseInt(parts[2], 10) || 0;
            } else if (parts[0] === 'property' && currentElem === 'vertex') {
                vertProps.push({ type: parts[1], name: parts[2] });
            } else if (parts[0] === 'property' && parts[1] === 'list' && currentElem === 'face') {
                faceListCountType = parts[2];
                faceListIdxType = parts[3];
            }
        }
        if (vertCount < 3 || faceCount < 1) throw new Error('Empty PLY geometry');

        const vx = new Float32Array(vertCount), vy = new Float32Array(vertCount), vz = new Float32Array(vertCount);
        const hasColor = vertProps.some(p => p.name === 'red' || p.name === 'r');
        const vr = hasColor ? new Float32Array(vertCount) : null;
        const vg = hasColor ? new Float32Array(vertCount) : null;
        const vb = hasColor ? new Float32Array(vertCount) : null;
        const triVertIndices = [];

        if (format === 'ascii') {
            const textBody = new TextDecoder('utf-8').decode(bytes.subarray(dataStart));
            const lines = textBody.split(/\r?\n/);
            const idxX = vertProps.findIndex(p => p.name === 'x');
            const idxY = vertProps.findIndex(p => p.name === 'y');
            const idxZ = vertProps.findIndex(p => p.name === 'z');
            const idxR = vertProps.findIndex(p => p.name === 'red' || p.name === 'r');
            const idxG = vertProps.findIndex(p => p.name === 'green' || p.name === 'g');
            const idxB = vertProps.findIndex(p => p.name === 'blue' || p.name === 'b');
            const colIsFloat = idxR >= 0 && (vertProps[idxR].type === 'float' || vertProps[idxR].type === 'double');
            let li = 0;
            for (let v = 0; v < vertCount && li < lines.length; ) {
                const l = lines[li++].trim();
                if (!l) continue;
                const p = l.split(/\s+/);
                vx[v] = parseFloat(p[idxX]) || 0;
                vy[v] = parseFloat(p[idxY]) || 0;
                vz[v] = parseFloat(p[idxZ]) || 0;
                if (hasColor && idxR >= 0 && idxG >= 0 && idxB >= 0) {
                    const div = colIsFloat ? 1 : 255;
                    vr[v] = Math.min(1, Math.max(0, (parseFloat(p[idxR]) || 0) / div));
                    vg[v] = Math.min(1, Math.max(0, (parseFloat(p[idxG]) || 0) / div));
                    vb[v] = Math.min(1, Math.max(0, (parseFloat(p[idxB]) || 0) / div));
                }
                v++;
            }
            for (let f = 0; f < faceCount && li < lines.length; ) {
                const l = lines[li++].trim();
                if (!l) continue;
                const p = l.split(/\s+/);
                const cnt = parseInt(p[0], 10) || 0;
                for (let k = 1; k + 1 < cnt; k++) {
                    triVertIndices.push(parseInt(p[1], 10), parseInt(p[1 + k], 10), parseInt(p[2 + k], 10));
                }
                f++;
            }
        } else {
            const le = format === 'binary_little_endian';
            const dv = new DataView(arrayBuffer);
            let off = dataStart;
            const readScalar = (type) => {
                let val = 0;
                switch (type) {
                    case 'char': case 'int8': val = dv.getInt8(off); off += 1; break;
                    case 'uchar': case 'uint8': val = dv.getUint8(off); off += 1; break;
                    case 'short': case 'int16': val = dv.getInt16(off, le); off += 2; break;
                    case 'ushort': case 'uint16': val = dv.getUint16(off, le); off += 2; break;
                    case 'int': case 'int32': val = dv.getInt32(off, le); off += 4; break;
                    case 'uint': case 'uint32': val = dv.getUint32(off, le); off += 4; break;
                    case 'float': case 'float32': val = dv.getFloat32(off, le); off += 4; break;
                    case 'double': case 'float64': val = dv.getFloat64(off, le); off += 8; break;
                    default: off += 4; break;
                }
                return val;
            };
            for (let v = 0; v < vertCount; v++) {
                for (let p = 0; p < vertProps.length; p++) {
                    const pr = vertProps[p];
                    const val = readScalar(pr.type);
                    if (pr.name === 'x') vx[v] = val;
                    else if (pr.name === 'y') vy[v] = val;
                    else if (pr.name === 'z') vz[v] = val;
                    else if (hasColor && (pr.name === 'red' || pr.name === 'r')) vr[v] = (pr.type.startsWith('float') || pr.type.startsWith('double')) ? val : val / 255;
                    else if (hasColor && (pr.name === 'green' || pr.name === 'g')) vg[v] = (pr.type.startsWith('float') || pr.type.startsWith('double')) ? val : val / 255;
                    else if (hasColor && (pr.name === 'blue' || pr.name === 'b')) vb[v] = (pr.type.startsWith('float') || pr.type.startsWith('double')) ? val : val / 255;
                }
            }
            for (let f = 0; f < faceCount; f++) {
                const cnt = readScalar(faceListCountType);
                const poly = [];
                for (let k = 0; k < cnt; k++) poly.push(readScalar(faceListIdxType));
                for (let k = 1; k + 1 < cnt; k++) triVertIndices.push(poly[0], poly[k], poly[k + 1]);
            }
        }

        const outTris = (triVertIndices.length / 3) | 0;
        if (outTris === 0) throw new Error('No faces in PLY');
        const positions = new Float32Array(outTris * 9);
        const triRgbs = hasColor ? new Array(outTris) : null;
        for (let t = 0; t < outTris; t++) {
            const a = triVertIndices[t * 3], b = triVertIndices[t * 3 + 1], c = triVertIndices[t * 3 + 2];
            if (a < 0 || b < 0 || c < 0 || a >= vertCount || b >= vertCount || c >= vertCount) continue;
            const p = t * 9;
            positions[p] = vx[a]; positions[p + 1] = vy[a]; positions[p + 2] = vz[a];
            positions[p + 3] = vx[b]; positions[p + 4] = vy[b]; positions[p + 5] = vz[b];
            positions[p + 6] = vx[c]; positions[p + 7] = vy[c]; positions[p + 8] = vz[c];
            if (hasColor) {
                triRgbs[t] = [(vr[a] + vr[b] + vr[c]) / 3, (vg[a] + vg[b] + vg[c]) / 3, (vb[a] + vb[b] + vb[c]) / 3];
            }
        }

        let colors = null;
        if (hasColor && triRgbs) {
            const samples = [];
            const stride = Math.max(1, Math.floor(outTris / 4000));
            for (let t = 0; t < outTris; t += stride) if (triRgbs[t]) samples.push(triRgbs[t]);
            const clusters = _kmeansPaletteCIELAB(samples, Math.max(4, Math.min(8, filamentSlots.length || 6)));
            if (clusters.length >= 2) {
                filamentSlots = clusters.map((cl, idx) => ({ id: idx + 1, name: `PLY #${idx + 1}`, color: cl.hex, hex: cl.hex, type: 'PLA Basic' }));
                activeSlotIndex = 0;
                refreshSlotRgbFloats();
                renderFilamentGrid();
            }
            colors = new Uint8Array(outTris);
            for (let t = 0; t < outTris; t++) {
                const c = triRgbs[t];
                colors[t] = c ? findClosestSlotPerceptual(c[0], c[1], c[2]) : 0;
            }
        }
        const rawGeom = new THREE.BufferGeometry();
        rawGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        rawGeom.rotateX(-Math.PI / 2);
        const { geom, colors: optColors, optInfo } = simplifyGeometryIfNeeded(rawGeom, colors);
        setLoadedGeometry(geom, optColors, optInfo);
    } catch (err) {
        console.error('PLY parse error:', err);
        showToast(currentLang === 'fr' ? "Erreur de lecture du fichier PLY." : "Failed to parse PLY file.");
    }
}

function loadFile(file) {
    if (!file) return;
    if (file.size > 150 * 1024 * 1024) {
        showToast(currentLang === 'fr' ? "Fichier trop volumineux (>150 Mo). Décimez-le avant l'import." : "File too large (>150 MB). Please decimate before importing.");
        return;
    }
    const name = file.name.toLowerCase();
    const baseTitle = file.name.replace(/\.[^.]+$/, '').trim();
    if (baseTitle && typeof currentModelTitle !== 'undefined') currentModelTitle = baseTitle;
    isCustomUploadedModel = true;
    const reader = new FileReader();
    reader.onerror = () => {
        showToast(currentLang === 'fr' ? "Erreur de lecture du fichier sur le disque." : "Failed to read file from disk.");
    };

    if (name.endsWith('.sp3mf')) {
        if (typeof importEditableProjectFile === 'function') {
            importEditableProjectFile({ target: { files: [file] } });
        }
        return;
    }

    if (file.size > 12 * 1024 * 1024) {
        showToast(currentLang === 'fr' ? `⏳ Chargement de ${file.name}...` : `⏳ Loading ${file.name}...`);
    }

    if (name.endsWith('.3mf')) {
        reader.onload = (e) => load3MFData(e.target.result);
        reader.readAsArrayBuffer(file);
    } else if (name.endsWith('.stl')) {
        reader.onload = (e) => {
            try {
                if (typeof THREE.STLLoader === 'undefined') {
                    showToast(currentLang === 'fr' ? "Chargeur STL indisponible." : "STLLoader unavailable.");
                    return;
                }
                const loader = new THREE.STLLoader();
                let rawGeom = loader.parse(e.target.result);
                if (!rawGeom || !rawGeom.attributes || !rawGeom.attributes.position || rawGeom.attributes.position.count < 3) {
                    showToast(currentLang === 'fr' ? "Fichier STL vide ou invalide." : "Empty or invalid STL file.");
                    return;
                }
                if (rawGeom.index) {
                    const tmp = rawGeom.toNonIndexed();
                    rawGeom.dispose();
                    rawGeom = tmp;
                }
                // Preserve vertex colors from Magics/VisCAM colored binary STLs via CIELAB K-Means++!
                let stlColors = null;
                const colAttr = rawGeom.attributes.color;
                if (colAttr && colAttr.count >= 3) {
                    const triCnt = (rawGeom.attributes.position.count / 3) | 0;
                    const samples = [];
                    const stride = Math.max(1, Math.floor(triCnt / 4000));
                    for (let t = 0; t < triCnt; t += stride) {
                        const i = t * 3;
                        samples.push([
                            (colAttr.getX(i) + colAttr.getX(i + 1) + colAttr.getX(i + 2)) / 3,
                            (colAttr.getY(i) + colAttr.getY(i + 1) + colAttr.getY(i + 2)) / 3,
                            (colAttr.getZ(i) + colAttr.getZ(i + 1) + colAttr.getZ(i + 2)) / 3
                        ]);
                    }
                    const clusters = _kmeansPaletteCIELAB(samples, Math.max(4, Math.min(8, filamentSlots.length || 6)));
                    if (clusters.length >= 2) {
                        filamentSlots = clusters.map((cl, idx) => ({ id: idx + 1, name: `STL #${idx + 1}`, color: cl.hex, hex: cl.hex, type: 'PLA Basic' }));
                        activeSlotIndex = 0;
                        refreshSlotRgbFloats();
                        renderFilamentGrid();
                        stlColors = new Uint8Array(triCnt);
                        for (let t = 0; t < triCnt; t++) {
                            const i = t * 3;
                            const r = (colAttr.getX(i) + colAttr.getX(i + 1) + colAttr.getX(i + 2)) / 3;
                            const g = (colAttr.getY(i) + colAttr.getY(i + 1) + colAttr.getY(i + 2)) / 3;
                            const b = (colAttr.getZ(i) + colAttr.getZ(i + 1) + colAttr.getZ(i + 2)) / 3;
                            stlColors[t] = findClosestSlotPerceptual(r, g, b);
                        }
                    }
                }
                // Standard CAD STL is Z-up -> convert cleanly to Three.js Y-up matching 3MF/Export!
                rawGeom.rotateX(-Math.PI / 2);
                const { geom, colors: optColors, optInfo } = simplifyGeometryIfNeeded(rawGeom, stlColors);
                setLoadedGeometry(geom, optColors, optInfo);
            } catch (err) {
                console.error('STL parse error:', err);
                showToast(currentLang === 'fr' ? "Erreur de lecture du fichier STL." : "Failed to parse STL file.");
            }
        };
        reader.readAsArrayBuffer(file);
    } else if (name.endsWith('.obj')) {
        reader.onload = (e) => loadOBJData(e.target.result);
        reader.readAsText(file);
    } else if (name.endsWith('.ply')) {
        reader.onload = (e) => loadPLYData(e.target.result);
        reader.readAsArrayBuffer(file);
    } else if (name.endsWith('.glb') || name.endsWith('.gltf')) {
        reader.onload = (e) => loadGLBData(e.target.result);
        reader.readAsArrayBuffer(file);
    } else {
        showToast(currentLang === 'fr' ? "Formats supportés : .stl, .3mf, .obj, .glb, .ply, .sp3mf" : "Supported formats: .stl, .3mf, .obj, .glb, .ply, .sp3mf");
    }
}

function parse3MFTransformMatrix(transformStr) {
    const mat = new THREE.Matrix4();
    if (!transformStr) return mat;
    const arr = transformStr.trim().split(/\s+/).map(Number);
    if (arr.length === 12) {
        // 3MF spec is row-major for row vectors v * M:
        // x' = x*m00 + y*m10 + z*m20 + m30 -> Three.js row 0 = [arr[0], arr[3], arr[6], arr[9]]
        mat.set(
            arr[0], arr[3], arr[6], arr[9],
            arr[1], arr[4], arr[7], arr[10],
            arr[2], arr[5], arr[8], arr[11],
            0, 0, 0, 1
        );
    } else if (arr.length === 16) {
        mat.fromArray(arr);
    }
    return mat;
}

// Upgraded 3MF Parser v4.0: Full Bambu/Orca/Prusa Production Ext, lossless paint_color tree expansion,
// slic3rpe:mmu_segmentation, PrusaSlicer Slic3r_PE.config, sub-model basematerials/colorgroup & hex matching!
async function parse3MFWithJSZip(arrayBuffer) {
    if (typeof JSZip === 'undefined') throw new Error("JSZip is not available");
    const zip = new JSZip();
    const archive = await zip.loadAsync(arrayBuffer);
    const parser = new DOMParser();

    const findZipFile = (targetPath) => {
        const clean = targetPath.replace(/^\/+/, '');
        const exact = archive.file(clean);
        if (exact) return exact;
        const lower = clean.toLowerCase();
        const key = Object.keys(archive.files).find(k => k.toLowerCase() === lower);
        return key ? archive.file(key) : null;
    };

    // 1. Parse Bambu/Orca Metadata/project_settings.config, PrusaSlicer Slic3r_PE.config & model_settings.config
    const configColors = [];
    const objectExtruders = {}; // objectId -> 0-based extruder index
    const partExtruders = {};   // partId -> 0-based extruder index
    const projectEntry = findZipFile("Metadata/project_settings.config");
    if (projectEntry) {
        try {
            const jsonText = await projectEntry.async("text");
            const proj = JSON.parse(jsonText);
            if (Array.isArray(proj.filament_colour) && proj.filament_colour.length > 0) {
                proj.filament_colour.forEach((col, idx) => {
                    const hex = normalizeHex(col, '#FFFFFF');
                    const fType = Array.isArray(proj.filament_type) ? (proj.filament_type[idx] || 'PLA Basic') : 'PLA Basic';
                    configColors.push({ name: `AMS #${idx + 1} (${fType})`, color: hex, type: fType });
                });
            }
        } catch (_) {}
    }

    // Also read PrusaSlicer Metadata/Slic3r_PE.config if Bambu config is absent
    if (configColors.length === 0) {
        const prusaEntry = findZipFile("Metadata/Slic3r_PE.config");
        if (prusaEntry) {
            try {
                const txt = await prusaEntry.async("text");
                const colMatch = txt.match(/extruder_colour\s*=\s*([^\r\n]+)/i) || txt.match(/filament_colour\s*=\s*([^\r\n]+)/i);
                const typeMatch = txt.match(/filament_type\s*=\s*([^\r\n]+)/i);
                if (colMatch) {
                    const cols = colMatch[1].split(';').map(s => s.trim()).filter(Boolean);
                    const types = typeMatch ? typeMatch[1].split(';').map(s => s.trim()) : [];
                    cols.forEach((col, idx) => {
                        const fType = types[idx] || 'PLA Basic';
                        configColors.push({ name: `MMU #${idx + 1} (${fType})`, color: normalizeHex(col, '#FFFFFF'), type: fType });
                    });
                }
            } catch (_) {}
        }
    }

    const settingsEntry = findZipFile("Metadata/model_settings.config") || findZipFile("Metadata/Slic3r_PE_model.config");
    const volumeExtruderRanges = {}; // oid -> [{ firstid, lastid, extruder }]
    if (settingsEntry) {
        try {
            const settingsText = await settingsEntry.async("text");
            const sDoc = parser.parseFromString(settingsText, "application/xml");
            const directMetaExtruder = (el) => {
                for (let c = el.firstElementChild; c; c = c.nextElementSibling) {
                    if (c.tagName.toLowerCase() === 'metadata' && c.getAttribute('key') === 'extruder') {
                        const ext = parseInt(c.getAttribute('value'), 10);
                        if (!isNaN(ext) && ext >= 1) return ext - 1;
                    }
                }
                return undefined;
            };
            sDoc.querySelectorAll("object").forEach(objNode => {
                const oid = objNode.getAttribute("id");
                const ext = directMetaExtruder(objNode);
                if (oid && ext !== undefined) objectExtruders[oid] = ext;
                objNode.querySelectorAll("part").forEach(partNode => {
                    const pid = partNode.getAttribute("id");
                    const pExt = directMetaExtruder(partNode);
                    if (pid && pExt !== undefined) {
                        partExtruders[`${oid || ''}:${pid}`] = pExt;
                        if (partExtruders[pid] === undefined) partExtruders[pid] = pExt;
                        if (objectExtruders[pid] === undefined) objectExtruders[pid] = pExt;
                    }
                });
                // PrusaSlicer Slic3r_PE_model.config <volume firstid="..." lastid="..."><metadata key="extruder" value="..."/></volume>
                objNode.querySelectorAll("volume").forEach(volNode => {
                    const vExt = directMetaExtruder(volNode);
                    const fId = parseInt(volNode.getAttribute("firstid"), 10);
                    const lId = parseInt(volNode.getAttribute("lastid"), 10);
                    if (oid && vExt !== undefined && !isNaN(fId) && !isNaN(lId)) {
                        if (!volumeExtruderRanges[oid]) volumeExtruderRanges[oid] = [];
                        volumeExtruderRanges[oid].push({ firstid: fId, lastid: lId, extruder: vExt });
                    }
                });
            });
            const filaments = sDoc.getElementsByTagName("filament");
            if (configColors.length === 0) {
                for (let i = 0; i < filaments.length; i++) {
                    const col = filaments[i].getAttribute("color");
                    if (col) {
                        configColors.push({
                            name: filaments[i].getAttribute("type") || `Filament #${i + 1}`,
                            color: normalizeHex(col, '#FFFFFF'),
                            type: filaments[i].getAttribute("type") || 'PLA Basic'
                        });
                    }
                }
            }
        } catch (e) {
            console.warn("Could not parse model_settings.config", e);
        }
    }

    // 2. Locate main .model file + all sub-model files (3D/Objects/*.model)
    let mainEntry = findZipFile("3D/3dmodel.model") || findZipFile("3dmodel.model");
    if (!mainEntry) {
        const modelKey = Object.keys(archive.files).find(k => k.toLowerCase().endsWith('.model'));
        if (modelKey) mainEntry = archive.file(modelKey);
    }
    if (!mainEntry) throw new Error("No 3D model XML found in 3MF archive");

    const modelDocs = new Map(); // lowerPath -> { path, doc }
    const parseModelDoc = async (zipPath) => {
        const clean = zipPath.replace(/^\/+/, '');
        const lower = clean.toLowerCase();
        if (modelDocs.has(lower)) return modelDocs.get(lower).doc;
        const entry = findZipFile(clean);
        if (!entry) return null;
        const xmlText = await entry.async("text");
        const d = parser.parseFromString(xmlText, "application/xml");
        modelDocs.set(lower, { path: clean, doc: d });
        return d;
    };

    const mainDoc = await parseModelDoc(mainEntry.name);
    for (const k of Object.keys(archive.files)) {
        if (/^3D\/Objects\/.*\.model$/i.test(k)) {
            await parseModelDoc(k);
        }
    }

    // 3. Extract resource material groups across ALL model documents (main + sub-models!)
    const resourceGroupsByDoc = new Map(); // lowerPath -> { rid: [{name,color,type}] }
    const globalResourceGroups = {};
    const extractResourcesFromDoc = (doc, lowerPath) => {
        const localGroups = {};
        const bmElements = doc.getElementsByTagName("basematerials");
        for (let i = 0; i < bmElements.length; i++) {
            const rid = bmElements[i].getAttribute("id") || `bm_${i}`;
            const list = [];
            const bases = bmElements[i].getElementsByTagName("base");
            for (let j = 0; j < bases.length; j++) {
                const dc = bases[j].getAttribute("displaycolor") || "#ffffff";
                const hex = normalizeHex(dc, "#FFFFFF");
                const name = bases[j].getAttribute("name") || `Slot #${j + 1}`;
                list.push({ name, color: hex, type: "PLA Basic" });
            }
            localGroups[rid] = list;
            if (!globalResourceGroups[rid] || list.length > globalResourceGroups[rid].length) {
                globalResourceGroups[rid] = list;
            }
        }
        // XML-namespace safe <m:colorgroup> / <colorgroup> parsing (3MF Materials Extension)
        const cgElements = Array.from(doc.getElementsByTagNameNS ? doc.getElementsByTagNameNS('*', 'colorgroup') : doc.getElementsByTagName('colorgroup'));
        cgElements.forEach((cg, i) => {
            const rid = cg.getAttribute("id") || `cg_${i}`;
            const list = [];
            const cols = Array.from(cg.getElementsByTagNameNS ? cg.getElementsByTagNameNS('*', 'color') : cg.getElementsByTagName('color'));
            cols.forEach((cEl, j) => {
                const dc = cEl.getAttribute("color") || "#ffffff";
                list.push({ name: `Color #${j + 1}`, color: normalizeHex(dc, "#FFFFFF"), type: "PLA Basic" });
            });
            localGroups[rid] = list;
            if (!globalResourceGroups[rid] || list.length > globalResourceGroups[rid].length) {
                globalResourceGroups[rid] = list;
            }
        });
        resourceGroupsByDoc.set(lowerPath, localGroups);
    };
    for (const [lowerPath, entry] of modelDocs.entries()) {
        extractResourcesFromDoc(entry.doc, lowerPath);
    }

    // Parse 3MF <model unit="..."> scale factor -> millimeters
    const UNIT_TO_MM = { millimeter: 1, centimeter: 10, meter: 1000, inch: 25.4, foot: 304.8, micron: 0.001 };
    const rootModelEl = mainDoc.documentElement;
    const rawUnit = (rootModelEl && rootModelEl.getAttribute('unit') || 'millimeter').toLowerCase().trim();
    const unitScaleToMm = UNIT_TO_MM[rawUnit] || 1;

    // Determine authoritative palette (do NOT mutate global filamentSlots until triangles succeed!)
    let chosenPalette = [];
    if (configColors.length >= 2) {
        chosenPalette = configColors;
    } else {
        for (const k of Object.keys(globalResourceGroups)) {
            if (globalResourceGroups[k].length > chosenPalette.length) {
                chosenPalette = globalResourceGroups[k];
            }
        }
        if (chosenPalette.length === 0 && configColors.length === 1) {
            chosenPalette = configColors;
        }
    }

    let candidateSlots = filamentSlots.map(s => ({ ...s }));
    if (chosenPalette.length > 1) {
        candidateSlots = chosenPalette.slice(0, 16).map((mc, idx) => ({
            id: idx + 1,
            name: mc.name || `Slot #${idx + 1}`,
            color: mc.color,
            hex: mc.color,
            type: mc.type || "PLA Basic"
        }));
    } else if (chosenPalette.length === 1 && candidateSlots.length > 0) {
        candidateSlots[0].color = chosenPalette[0].color;
        candidateSlots[0].hex = chosenPalette[0].color;
    }

    const matchHexToSlot = (hex) => {
        const cleanHex = normalizeHex(hex, '#FFFFFF');
        for (let i = 0; i < candidateSlots.length; i++) {
            if (normalizeHex(candidateSlots[i].color, '') === cleanHex) return i;
        }
        const c = new THREE.Color(cleanHex);
        // Find perceptually closest among candidateSlots
        const lab = _srgbToLab(c.r, c.g, c.b);
        let best = 0, bestD = Infinity;
        for (let i = 0; i < candidateSlots.length; i++) {
            const sc = new THREE.Color(normalizeHex(candidateSlots[i].color, '#FFFFFF'));
            const sLab = _srgbToLab(sc.r, sc.g, sc.b);
            const d = (lab[0] - sLab[0]) ** 2 + (lab[1] - sLab[1]) ** 2 + (lab[2] - sLab[2]) ** 2;
            if (d < bestD) { bestD = d; best = i; }
        }
        return best;
    };

    const PROD_NS = "http://schemas.microsoft.com/3dmanufacturing/production/2015/06";

    // Helper: parse all <object> nodes in a given doc
    function extractObjectsFromDoc(doc, defaultPath) {
        const map = {};
        const lowerPath = defaultPath.toLowerCase();
        const docRes = resourceGroupsByDoc.get(lowerPath) || {};
        const objectElements = doc.getElementsByTagName("object");
        for (let i = 0; i < objectElements.length; i++) {
            const obj = objectElements[i];
            const id = obj.getAttribute("id");
            const objPid = obj.getAttribute("pid");
            const objPindex = parseInt(obj.getAttribute("pindex") || obj.getAttribute("p1") || "0", 10) || 0;
            let defaultExtruder = 0;
            if (partExtruders[id] !== undefined) defaultExtruder = partExtruders[id];
            else if (objectExtruders[id] !== undefined) defaultExtruder = objectExtruders[id];
            else if (objPid && (docRes[objPid] || globalResourceGroups[objPid])?.[objPindex]) {
                defaultExtruder = matchHexToSlot((docRes[objPid] || globalResourceGroups[objPid])[objPindex].color);
            } else {
                defaultExtruder = objPindex;
            }

            const mesh = obj.getElementsByTagName("mesh")[0];
            if (mesh) {
                const vertices = [];
                const vertElements = mesh.getElementsByTagName("vertex");
                for (let v = 0; v < vertElements.length; v++) {
                    vertices.push(
                        parseFloat(vertElements[v].getAttribute("x") || "0"),
                        parseFloat(vertElements[v].getAttribute("y") || "0"),
                        parseFloat(vertElements[v].getAttribute("z") || "0")
                    );
                }

                const triangles = [];
                const triElements = mesh.getElementsByTagName("triangle");
                const volRanges = volumeExtruderRanges[id] || null;
                for (let t = 0; t < triElements.length; t++) {
                    const tri = triElements[t];
                    const v1 = parseInt(tri.getAttribute("v1"), 10);
                    const v2 = parseInt(tri.getAttribute("v2"), 10);
                    const v3 = parseInt(tri.getAttribute("v3"), 10);

                    let triDefaultExt = defaultExtruder;
                    if (volRanges) {
                        for (let vr = 0; vr < volRanges.length; vr++) {
                            if (t >= volRanges[vr].firstid && t <= volRanges[vr].lastid) {
                                triDefaultExt = volRanges[vr].extruder;
                                break;
                            }
                        }
                    }

                    const paintAttr = tri.getAttribute("paint_color") || tri.getAttribute("slic3rpe:mmu_segmentation");
                    let slot = triDefaultExt;
                    let rawPaintTree = null;
                    if (paintAttr) {
                        const cleanP = paintAttr.trim().toUpperCase();
                        const lastNib = parseInt(cleanP[cleanP.length - 1], 16);
                        if (!isNaN(lastNib) && (lastNib & 0x03) !== 0) {
                            rawPaintTree = cleanP;
                        }
                        slot = decodeBambuPaintColor(cleanP, triDefaultExt);
                    } else {
                        const p1Str = tri.getAttribute("p1") || tri.getAttribute("pindex");
                        const pid = tri.getAttribute("pid") || objPid;
                        if (p1Str !== null) {
                            const pIdx = parseInt(p1Str, 10);
                            if (!isNaN(pIdx)) {
                                const resGroup = pid ? (docRes[pid] || globalResourceGroups[pid]) : null;
                                if (resGroup && resGroup[pIdx] && resGroup[pIdx].color) {
                                    slot = matchHexToSlot(resGroup[pIdx].color);
                                } else {
                                    slot = pIdx;
                                }
                            }
                        }
                    }
                    triangles.push({ v1, v2, v3, slot, defaultExtruder: triDefaultExt, rawPaintTree });
                }
                map[id] = { type: "mesh", vertices, triangles };
            }

            const components = obj.getElementsByTagName("components")[0];
            if (components) {
                const compElements = components.getElementsByTagName("component");
                const compList = [];
                for (let c = 0; c < compElements.length; c++) {
                    const comp = compElements[c];
                    const targetId = comp.getAttribute("objectid");
                    const pPath = comp.getAttribute("p:path") || comp.getAttributeNS(PROD_NS, "path") || defaultPath;
                    const mat = parse3MFTransformMatrix(comp.getAttribute("transform"));
                    compList.push({ targetId, targetPath: pPath.replace(/^\/+/, ''), matrix: mat });
                }
                map[id] = { type: "components", components: compList };
            }
        }
        return map;
    }

    const docObjects = new Map(); // lowerPath -> map
    for (const [lowerPath, entry] of modelDocs.entries()) {
        docObjects.set(lowerPath, extractObjectsFromDoc(entry.doc, entry.path));
    }

    const rootPath = mainEntry.name.replace(/^\/+/, '');
    const rootLower = rootPath.toLowerCase();
    const buildItems = [];
    const buildItemElements = mainDoc.getElementsByTagName("item");
    for (let i = 0; i < buildItemElements.length; i++) {
        const item = buildItemElements[i];
        const objId = item.getAttribute("objectid");
        const pPath = (item.getAttribute("p:path") || item.getAttributeNS(PROD_NS, "path") || rootPath).replace(/^\/+/, '');
        const mat = parse3MFTransformMatrix(item.getAttribute("transform"));
        buildItems.push({ objId, path: pPath, matrix: mat });
    }

    if (buildItems.length === 0) {
        const rootMap = docObjects.get(rootLower) || {};
        Object.keys(rootMap).forEach(id => {
            if (rootMap[id].type === "mesh") buildItems.push({ objId: id, path: rootPath, matrix: new THREE.Matrix4() });
        });
    }

    const combinedPositions = [];
    const combinedColors = [];
    const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
    const expandBudget = { remaining: 280000 }; // Safe cap so deep Bambu paint trees stay 60 FPS!

    function renderObject(objId, docPath, parentMatrix, depth = 0) {
        if (depth > 32) return;
        const lower = (docPath || rootPath).replace(/^\/+/, '').toLowerCase();
        const map = docObjects.get(lower) || docObjects.get(rootLower);
        if (!map) return;
        const obj = map[objId];
        if (!obj) return;

        if (obj.type === "mesh") {
            const verts = obj.vertices;
            const tris = obj.triangles;
            const flipped = parentMatrix.determinant() < 0;
            for (let t = 0; t < tris.length; t++) {
                const tri = tris[t];
                if (!Number.isInteger(tri.v1) || !Number.isInteger(tri.v2) || !Number.isInteger(tri.v3) ||
                    tri.v1 < 0 || tri.v2 < 0 || tri.v3 < 0) continue;
                const i1 = tri.v1 * 3;
                const i2Raw = tri.v2 * 3;
                const i3Raw = tri.v3 * 3;
                if (i1 + 2 >= verts.length || i2Raw + 2 >= verts.length || i3Raw + 2 >= verts.length) continue;

                // Transform original unflipped vertices FIRST so Bambu paint_color edge indices stay exact!
                v0.set(verts[i1], verts[i1 + 1], verts[i1 + 2]).applyMatrix4(parentMatrix).multiplyScalar(unitScaleToMm);
                v1.set(verts[i2Raw], verts[i2Raw + 1], verts[i2Raw + 2]).applyMatrix4(parentMatrix).multiplyScalar(unitScaleToMm);
                v2.set(verts[i3Raw], verts[i3Raw + 1], verts[i3Raw + 2]).applyMatrix4(parentMatrix).multiplyScalar(unitScaleToMm);
                if (!Number.isFinite(v0.x) || !Number.isFinite(v1.x) || !Number.isFinite(v2.x)) continue;

                if (tri.rawPaintTree && expandBudget.remaining > 0) {
                    const prevPosLen = combinedPositions.length;
                    const prevLen = combinedColors.length;
                    expandBambuPaintColorTree(
                        v0.x, v0.y, v0.z,
                        v1.x, v1.y, v1.z,
                        v2.x, v2.y, v2.z,
                        tri.rawPaintTree,
                        tri.defaultExtruder || 0,
                        combinedPositions,
                        combinedColors,
                        expandBudget
                    );
                    if (flipped) {
                        for (let p = prevPosLen; p + 8 < combinedPositions.length; p += 9) {
                            const tx = combinedPositions[p + 3], ty = combinedPositions[p + 4], tz = combinedPositions[p + 5];
                            combinedPositions[p + 3] = combinedPositions[p + 6];
                            combinedPositions[p + 4] = combinedPositions[p + 7];
                            combinedPositions[p + 5] = combinedPositions[p + 8];
                            combinedPositions[p + 6] = tx; combinedPositions[p + 7] = ty; combinedPositions[p + 8] = tz;
                        }
                    }
                    for (let k = prevLen; k < combinedColors.length; k++) {
                        if (combinedColors[k] < 0) combinedColors[k] = 0;
                        else if (combinedColors[k] > 15) combinedColors[k] = 15;
                    }
                } else {
                    if (flipped) {
                        combinedPositions.push(v0.x, v0.y, v0.z, v2.x, v2.y, v2.z, v1.x, v1.y, v1.z);
                    } else {
                        combinedPositions.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
                    }
                    combinedColors.push(Math.max(0, Math.min(15, tri.slot || 0)));
                }
            }
        } else if (obj.type === "components") {
            obj.components.forEach(comp => {
                const compMat = parentMatrix.clone().multiply(comp.matrix);
                renderObject(comp.targetId, comp.targetPath || docPath, compMat, depth + 1);
            });
        }
    }

    buildItems.forEach(item => renderObject(item.objId, item.path, item.matrix, 0));

    if (combinedPositions.length === 0) {
        for (const [subLower, map] of docObjects.entries()) {
            for (const id of Object.keys(map)) {
                if (map[id].type === "mesh") renderObject(id, subLower, new THREE.Matrix4(), 0);
            }
        }
    }

    if (combinedPositions.length === 0) throw new Error("No triangles found in 3MF file");

    // Auto-expand palette ONLY AFTER verifying valid triangles, preserving >4 painted AMS slots!
    let maxUsedSlot = 0;
    for (let i = 0; i < combinedColors.length; i++) {
        if (combinedColors[i] > maxUsedSlot) maxUsedSlot = combinedColors[i];
    }
    const fallbackPaletteHex = ['#F8FAFC', '#1E293B', '#EF4444', '#10B981', '#3B82F6', '#F59E0B', '#A855F7', '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1', '#14B8A6', '#EAB308', '#D946EF', '#94A3B8'];
    while (candidateSlots.length <= maxUsedSlot && candidateSlots.length < 16) {
        const idx = candidateSlots.length;
        const hex = fallbackPaletteHex[idx % fallbackPaletteHex.length];
        candidateSlots.push({ id: idx + 1, name: `Slot #${idx + 1}`, color: hex, hex, type: 'PLA Basic' });
    }
    const maxSlotIdx = candidateSlots.length - 1;
    for (let i = 0; i < combinedColors.length; i++) {
        if (combinedColors[i] > maxSlotIdx) combinedColors[i] = maxSlotIdx;
    }
    if (chosenPalette.length >= 1 || candidateSlots.length !== filamentSlots.length) {
        filamentSlots = candidateSlots;
        activeSlotIndex = 0;
        refreshSlotRgbFloats();
        renderFilamentGrid();
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(combinedPositions, 3));
    // Standard 3MF uses Z-up (CAD / Bambu Studio / OrcaSlicer) -> convert cleanly to Three.js Y-up!
    geom.rotateX(-Math.PI / 2);
    return { geom, colors: combinedColors };
}

async function load3MFData(arrayBuffer) {
    let loaded = false;
    let finalGeom = null;
    let finalColors = null;
    let optInfo = null;

    // Engine 1: Upgraded JSZip + Bambu/Orca/Prusa 3MF XML Parser FIRST
    if (typeof JSZip !== 'undefined') {
        try {
            const result = await parse3MFWithJSZip(arrayBuffer);
            if (result && result.geom) {
                const opt = simplifyGeometryIfNeeded(result.geom, result.colors);
                finalGeom = opt.geom;
                finalColors = opt.colors;
                optInfo = opt.optInfo;
                loaded = true;
            }
        } catch (zipErr) {
            console.warn("Native JSZip 3MF parser note, trying ThreeMFLoader fallback:", zipErr);
        }
    }

    // Engine 2: Three.ThreeMFLoader fallback (with Z-up -> Y-up, winding check & GPU disposal!)
    if (!loaded && typeof THREE.ThreeMFLoader !== 'undefined' && typeof fflate !== 'undefined') {
        try {
            const loader = new THREE.ThreeMFLoader();
            const group = loader.parse(arrayBuffer);
            if (group) {
                group.updateMatrixWorld(true);
                const meshes = [];
                group.traverse(child => {
                    if (child.isMesh && child.geometry && child.geometry.attributes.position) {
                        meshes.push(child);
                    }
                });

                if (meshes.length > 0) {
                    const combinedPositions = [];
                    const combinedColors = [];
                    const meshColors = meshes.map(m => {
                        let c = null;
                        if (m.material) {
                            if (Array.isArray(m.material) && m.material[0] && m.material[0].color) c = m.material[0].color;
                            else if (m.material.color) c = m.material.color;
                        }
                        return c || new THREE.Color(0xf8fafc);
                    });

                    const uniqueHexes = [];
                    meshColors.forEach(mc => {
                        const hex = '#' + mc.getHexString().toUpperCase();
                        if (!uniqueHexes.includes(hex)) uniqueHexes.push(hex);
                    });

                    if (uniqueHexes.length > 1) {
                        filamentSlots = uniqueHexes.slice(0, 16).map((hex, idx) => ({
                            id: idx + 1, name: `Part #${idx + 1}`, color: hex, hex: hex, type: "PLA Basic"
                        }));
                        activeSlotIndex = 0;
                        refreshSlotRgbFloats();
                        renderFilamentGrid();
                    }

                    const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
                    meshes.forEach((mesh, mIdx) => {
                        let meshGeom = mesh.geometry;
                        if (meshGeom.index) meshGeom = meshGeom.toNonIndexed();
                        const pos = meshGeom.attributes.position;
                        const colAttr = meshGeom.attributes.color;
                        const meshCol = meshColors[mIdx];
                        const flipped = mesh.matrixWorld.determinant() < 0;
                        for (let i = 0; i + 2 < pos.count; i += 3) {
                            v0.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
                            v1.fromBufferAttribute(pos, flipped ? i + 2 : i + 1).applyMatrix4(mesh.matrixWorld);
                            v2.fromBufferAttribute(pos, flipped ? i + 1 : i + 2).applyMatrix4(mesh.matrixWorld);
                            combinedPositions.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
                            if (colAttr) {
                                combinedColors.push(findClosestSlotPerceptual(colAttr.getX(i), colAttr.getY(i), colAttr.getZ(i)));
                            } else {
                                combinedColors.push(findClosestSlotPerceptual(meshCol.r, meshCol.g, meshCol.b));
                            }
                        }
                        if (meshGeom !== mesh.geometry) meshGeom.dispose();
                    });

                    group.traverse(c => {
                        if (c.isMesh) {
                            if (c.geometry) c.geometry.dispose();
                            const mats = Array.isArray(c.material) ? c.material : [c.material];
                            mats.forEach(m => { if (m) m.dispose(); });
                        }
                    });

                    if (combinedPositions.length > 0) {
                        const rawGeom = new THREE.BufferGeometry();
                        rawGeom.setAttribute('position', new THREE.Float32BufferAttribute(combinedPositions, 3));
                        rawGeom.rotateX(-Math.PI / 2); // Standard 3MF Z-up -> Three.js Y-up
                        const opt = simplifyGeometryIfNeeded(rawGeom, combinedColors);
                        finalGeom = opt.geom;
                        finalColors = opt.colors;
                        optInfo = opt.optInfo;
                        loaded = true;
                    }
                }
            }
        } catch (loaderErr) {
            console.error("ThreeMFLoader failed:", loaderErr);
        }
    }

    if (loaded && finalGeom) {
        setLoadedGeometry(finalGeom, finalColors, optInfo, true);
        showToast(currentLang === 'fr' ? "Modèle 3MF chargé avec succès !" : "3MF model loaded successfully!");
    } else {
        showToast(currentLang === 'fr' ? "Erreur : Impossible de lire le fichier 3MF." : "Error: Failed to parse 3MF file.");
    }
}

function loadOBJData(text) {
    try {
        const loader = new THREE.OBJLoader();
        const group = loader.parse(text);
        group.updateMatrixWorld(true);
        const meshes = [];
        group.traverse(c => { if (c.isMesh && c.geometry) meshes.push(c); });
        if (meshes.length === 0) {
            showToast(currentLang === 'fr' ? "Aucun maillage trouvé dans ce fichier OBJ." : "No geometry found in OBJ file.");
            return;
        }

        const combinedPositions = [];
        const triRgbs = [];
        let hasAnyColor = false;
        const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();

        meshes.forEach(mesh => {
            let geom = mesh.geometry;
            if (geom.index) geom = geom.toNonIndexed();
            const pos = geom.attributes.position;
            const colAttr = geom.attributes.color;
            const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
            // OBJLoader creates default white MeshPhongMaterial when no .mtl is present — ignore default pure white!
            const hasRealMatColor = !!(mat && mat.color && (mat.color.getHex() !== 0xffffff || (mat.name && mat.name.trim() !== '')));
            const matCol = hasRealMatColor ? mat.color : null;
            if (colAttr || matCol) hasAnyColor = true;
            const flipped = mesh.matrixWorld.determinant() < 0;
            for (let i = 0; i + 2 < pos.count; i += 3) {
                v0.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
                v1.fromBufferAttribute(pos, flipped ? i + 2 : i + 1).applyMatrix4(mesh.matrixWorld);
                v2.fromBufferAttribute(pos, flipped ? i + 1 : i + 2).applyMatrix4(mesh.matrixWorld);
                combinedPositions.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
                if (colAttr) {
                    const r = (colAttr.getX(i) + colAttr.getX(i + 1) + colAttr.getX(i + 2)) / 3;
                    const g = (colAttr.getY(i) + colAttr.getY(i + 1) + colAttr.getY(i + 2)) / 3;
                    const b = (colAttr.getZ(i) + colAttr.getZ(i + 1) + colAttr.getZ(i + 2)) / 3;
                    triRgbs.push([r, g, b]);
                } else if (matCol) {
                    triRgbs.push([matCol.r, matCol.g, matCol.b]);
                } else {
                    triRgbs.push(null);
                }
            }
            if (geom !== mesh.geometry) geom.dispose();
        });

        let combinedColors = null;
        if (hasAnyColor && triRgbs.length > 0) {
            const samples = [];
            const stride = Math.max(1, Math.floor(triRgbs.length / 4000));
            for (let t = 0; t < triRgbs.length; t += stride) if (triRgbs[t]) samples.push(triRgbs[t]);
            const clusters = _kmeansPaletteCIELAB(samples, Math.max(4, Math.min(8, filamentSlots.length || 6)));
            if (clusters.length >= 2) {
                filamentSlots = clusters.map((cl, idx) => ({ id: idx + 1, name: `OBJ #${idx + 1}`, color: cl.hex, hex: cl.hex, type: 'PLA Basic' }));
                activeSlotIndex = 0;
                refreshSlotRgbFloats();
                renderFilamentGrid();
            }
            combinedColors = new Uint8Array(triRgbs.length);
            for (let t = 0; t < triRgbs.length; t++) {
                const rgb = triRgbs[t];
                combinedColors[t] = rgb ? findClosestSlotPerceptual(rgb[0], rgb[1], rgb[2]) : 0;
            }
        }

        group.traverse(c => {
            if (c.isMesh) {
                if (c.geometry) c.geometry.dispose();
                const mats = Array.isArray(c.material) ? c.material : [c.material];
                mats.forEach(m => { if (m) m.dispose(); });
            }
        });

        const rawGeom = new THREE.BufferGeometry();
        rawGeom.setAttribute('position', new THREE.Float32BufferAttribute(combinedPositions, 3));
        const { geom, colors, optInfo } = simplifyGeometryIfNeeded(rawGeom, hasAnyColor ? combinedColors : null);
        setLoadedGeometry(geom, colors, optInfo);
    } catch (e) {
        console.error(e);
        showToast(currentLang === 'fr' ? "Erreur lors de la lecture du fichier OBJ." : "Failed to parse OBJ file.");
    }
}

// ==========================================
// 🌈 TEXTURED AI-3D GLB/GLTF -> MULTI-COLOR 3MF CONVERTER (CIELAB K-MEANS++)
// Supports Meshy, Tripo3D, MakerLab, Sketchfab, Blender textured & vertex-painted GLBs!
// ==========================================
function _linearToSrgbCh(c) {
    const cl = Math.max(0, Math.min(1, c));
    return cl <= 0.0031308 ? cl * 12.92 : 1.055 * Math.pow(cl, 1.0 / 2.4) - 0.055;
}

function _srgbToLab(r, g, b) {
    // r,g,b in 0..1 sRGB -> CIE L*a*b* (D65)
    const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    const rl = lin(r), gl = lin(g), bl = lin(b);
    let x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
    let y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750);
    let z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    x = f(x); y = f(y); z = f(z);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function _sampleTextureData(texture) {
    if (!texture || !texture.image) return null;
    const img = texture.image;
    const rawW = img.width || img.naturalWidth || 0;
    const rawH = img.height || img.naturalHeight || 0;
    if (rawW <= 0 || rawH <= 0) return null;
    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
    const w = Math.max(1, Math.round(rawW * scale));
    const h = Math.max(1, Math.round(rawH * scale));
    try {
        const cvs = document.createElement('canvas');
        cvs.width = w; cvs.height = h;
        const ctx = cvs.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h).data;
        return {
            data: imgData,
            width: w,
            height: h,
            flipY: texture.flipY !== false,
            repeatX: texture.repeat ? texture.repeat.x : 1,
            repeatY: texture.repeat ? texture.repeat.y : 1,
            offsetX: texture.offset ? texture.offset.x : 0,
            offsetY: texture.offset ? texture.offset.y : 0
        };
    } catch (_) {
        return null;
    }
}

function _readTexRGB(texInfo, u, v, tintR, tintG, tintB) {
    let uu = u * texInfo.repeatX + texInfo.offsetX;
    let vv = v * texInfo.repeatY + texInfo.offsetY;
    uu = ((uu % 1) + 1) % 1;
    vv = ((vv % 1) + 1) % 1;
    const py = texInfo.flipY ? (1 - vv) : vv;
    const ix = Math.min(texInfo.width - 1, Math.max(0, (uu * (texInfo.width - 1)) | 0));
    const iy = Math.min(texInfo.height - 1, Math.max(0, (py * (texInfo.height - 1)) | 0));
    const p = (iy * texInfo.width + ix) * 4;
    const r = Math.min(1, (texInfo.data[p] / 255) * tintR);
    const g = Math.min(1, (texInfo.data[p + 1] / 255) * tintG);
    const b = Math.min(1, (texInfo.data[p + 2] / 255) * tintB);
    return [r, g, b];
}

function _kmeansPaletteCIELAB(rgbSamples, maxK = 6) {
    if (!rgbSamples || rgbSamples.length === 0) return [];
    const n = rgbSamples.length;
    const labs = new Array(n);
    for (let i = 0; i < n; i++) labs[i] = _srgbToLab(rgbSamples[i][0], rgbSamples[i][1], rgbSamples[i][2]);

    const K = Math.min(maxK, Math.max(2, Math.min(8, n)));
    // K-Means++ deterministic farthest-point initialization for crisp, repeatable spool extraction
    const centroids = [labs[0].slice()];
    const centroidRgb = [rgbSamples[0].slice()];
    const minDist = new Float64Array(n).fill(Infinity);

    for (let k = 1; k < K; k++) {
        const last = centroids[k - 1];
        let farIdx = 0, farDist = -1;
        for (let i = 0; i < n; i++) {
            const dL = labs[i][0] - last[0], da = labs[i][1] - last[1], db = labs[i][2] - last[2];
            const d = dL * dL + da * da + db * db;
            if (d < minDist[i]) minDist[i] = d;
            if (minDist[i] > farDist) { farDist = minDist[i]; farIdx = i; }
        }
        // Stop adding clusters if remaining colors are perceptually indistinguishable (DeltaE < 11)
        if (farDist < 121) break;
        centroids.push(labs[farIdx].slice());
        centroidRgb.push(rgbSamples[farIdx].slice());
    }

    const actualK = centroids.length;
    const assign = new Int32Array(n);
    const counts = new Int32Array(actualK);

    for (let iter = 0; iter < 12; iter++) {
        const sumL = new Float64Array(actualK), sumA = new Float64Array(actualK), sumB = new Float64Array(actualK);
        const sumR = new Float64Array(actualK), sumG = new Float64Array(actualK), sumBl = new Float64Array(actualK);
        counts.fill(0);
        for (let i = 0; i < n; i++) {
            const L = labs[i][0], A = labs[i][1], B = labs[i][2];
            let best = 0, bestD = Infinity;
            for (let k = 0; k < actualK; k++) {
                const dL = L - centroids[k][0], da = A - centroids[k][1], db = B - centroids[k][2];
                const d = dL * dL + da * da + db * db;
                if (d < bestD) { bestD = d; best = k; }
            }
            assign[i] = best;
            counts[best]++;
            sumL[best] += L; sumA[best] += A; sumB[best] += B;
            sumR[best] += rgbSamples[i][0]; sumG[best] += rgbSamples[i][1]; sumBl[best] += rgbSamples[i][2];
        }
        for (let k = 0; k < actualK; k++) {
            if (counts[k] > 0) {
                centroids[k][0] = sumL[k] / counts[k];
                centroids[k][1] = sumA[k] / counts[k];
                centroids[k][2] = sumB[k] / counts[k];
                centroidRgb[k][0] = sumR[k] / counts[k];
                centroidRgb[k][1] = sumG[k] / counts[k];
                centroidRgb[k][2] = sumBl[k] / counts[k];
            }
        }
    }

    // Sort clusters by population (most dominant color -> Slot 1 base filament!) and prune tiny <0.4% noise
    const results = [];
    for (let k = 0; k < actualK; k++) {
        if (counts[k] === 0) continue;
        const r = Math.min(255, Math.max(0, Math.round(centroidRgb[k][0] * 255)));
        const g = Math.min(255, Math.max(0, Math.round(centroidRgb[k][1] * 255)));
        const b = Math.min(255, Math.max(0, Math.round(centroidRgb[k][2] * 255)));
        const hex = '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase();
        results.push({ hex, count: counts[k], lab: centroids[k] });
    }
    results.sort((a, b) => b.count - a.count);
    // Merge clusters closer than DeltaE 9.5
    const pruned = [];
    for (const r of results) {
        if (pruned.length > 0 && r.count < n * 0.004) continue;
        const tooClose = pruned.some(p => {
            const dL = p.lab[0] - r.lab[0], da = p.lab[1] - r.lab[1], db = p.lab[2] - r.lab[2];
            return (dL * dL + da * da + db * db) < 90;
        });
        if (!tooClose) pruned.push(r);
    }
    return pruned;
}

function loadGLBData(arrayBuffer) {
    let dracoLoader = null;
    const disposeDraco = () => {
        if (dracoLoader) {
            try { dracoLoader.dispose(); } catch (_) {}
            dracoLoader = null;
        }
    };
    try {
        const loader = new THREE.GLTFLoader();
        // Wire DRACOLoader automatically for Draco-compressed Meshy/Sketchfab/Tripo GLBs (disposed after parse!)
        if (typeof THREE.DRACOLoader !== 'undefined') {
            dracoLoader = new THREE.DRACOLoader();
            dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/gltf/');
            loader.setDRACOLoader(dracoLoader);
        }

        loader.parse(arrayBuffer, '', (gltf) => {
            try {
                // CRITICAL: Update ROOT scene world matrices BEFORE traversing leaf meshes so parent transforms are preserved!
                gltf.scene.updateMatrixWorld(true);
                const meshes = [];
                gltf.scene.traverse(c => { if (c.isMesh && c.geometry) meshes.push(c); });
                if (meshes.length === 0) {
                    showToast(currentLang === 'fr' ? "Aucun maillage dans le fichier GLB." : "No mesh found in GLB file.");
                    return;
                }

                // Pre-extract mesh buffers & UV textures
                const prepared = [];
                let hasTexture = false;
                let hasVertexColor = false;
                let totalRawTris = 0;

                meshes.forEach(mesh => {
                    let geom = mesh.geometry;
                    if (geom.index) geom = geom.toNonIndexed();
                    const pos = geom.attributes.position;
                    if (!pos || pos.count < 3) { if (geom !== mesh.geometry) geom.dispose(); return; }
                    const uvAttr = geom.attributes.uv || null;
                    const colAttr = geom.attributes.color || null;
                    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
                    const matCol = (mat && mat.color) ? mat.color : null;
                    const tintR = matCol ? _linearToSrgbCh(matCol.r) : 1;
                    const tintG = matCol ? _linearToSrgbCh(matCol.g) : 1;
                    const tintB = matCol ? _linearToSrgbCh(matCol.b) : 1;
                    const texInfo = (mat && mat.map && uvAttr) ? _sampleTextureData(mat.map) : null;
                    if (texInfo) hasTexture = true;
                    if (colAttr) hasVertexColor = true;
                    const triCount = (pos.count / 3) | 0;
                    totalRawTris += triCount;
                    prepared.push({
                        mesh, geom, pos, uvAttr, colAttr, mat, texInfo,
                        tintR, tintG, tintB,
                        flipped: mesh.matrixWorld.determinant() < 0,
                        triCount
                    });
                });

                // 1. Build optimal AMS palette via CIELAB K-Means++ (only mutate filamentSlots after geometry builds cleanly)
                let extractedFromTexture = false;
                let nextSlots = null;
                if (hasTexture || hasVertexColor) {
                    const samples = [];
                    const sampleStride = Math.max(1, Math.floor(totalRawTris / 4500));
                    for (const p of prepared) {
                        for (let t = 0; t < p.triCount; t += sampleStride) {
                            const i = t * 3;
                            let r = p.tintR, g = p.tintG, b = p.tintB;
                            if (p.texInfo && p.uvAttr) {
                                const u = (p.uvAttr.getX(i) + p.uvAttr.getX(i + 1) + p.uvAttr.getX(i + 2)) / 3;
                                const v = (p.uvAttr.getY(i) + p.uvAttr.getY(i + 1) + p.uvAttr.getY(i + 2)) / 3;
                                const rgb = _readTexRGB(p.texInfo, u, v, p.tintR, p.tintG, p.tintB);
                                r = rgb[0]; g = rgb[1]; b = rgb[2];
                            } else if (p.colAttr) {
                                r = _linearToSrgbCh((p.colAttr.getX(i) + p.colAttr.getX(i + 1) + p.colAttr.getX(i + 2)) / 3);
                                g = _linearToSrgbCh((p.colAttr.getY(i) + p.colAttr.getY(i + 1) + p.colAttr.getY(i + 2)) / 3);
                                b = _linearToSrgbCh((p.colAttr.getZ(i) + p.colAttr.getZ(i + 1) + p.colAttr.getZ(i + 2)) / 3);
                            }
                            samples.push([r, g, b]);
                        }
                    }
                    const targetSlots = Math.max(4, Math.min(8, filamentSlots.length || 6));
                    const clusters = _kmeansPaletteCIELAB(samples, targetSlots);
                    if (clusters.length >= 2) {
                        nextSlots = clusters.map((cl, idx) => ({
                            id: idx + 1,
                            name: (hasTexture ? `Tex #${idx + 1}` : `GLB #${idx + 1}`),
                            color: cl.hex,
                            hex: cl.hex,
                            type: "PLA Basic"
                        }));
                        extractedFromTexture = true;
                    }
                } else {
                    const matHexes = [];
                    prepared.forEach(p => {
                        const r = Math.min(255, Math.max(0, Math.round(p.tintR * 255)));
                        const g = Math.min(255, Math.max(0, Math.round(p.tintG * 255)));
                        const b = Math.min(255, Math.max(0, Math.round(p.tintB * 255)));
                        const h = '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase();
                        if (!matHexes.includes(h)) matHexes.push(h);
                    });
                    if (matHexes.length > 1) {
                        nextSlots = matHexes.slice(0, 16).map((hex, idx) => ({
                            id: idx + 1, name: `GLB #${idx + 1}`, color: hex, hex: hex, type: "PLA Basic"
                        }));
                    }
                }

                const activeSlotList = nextSlots || filamentSlots;
                const slotLabs = activeSlotList.map(s => {
                    const hex = normalizeHex(s.color, '#FFFFFF');
                    const r = parseInt(hex.slice(1, 3), 16) / 255;
                    const g = parseInt(hex.slice(3, 5), 16) / 255;
                    const b = parseInt(hex.slice(5, 7), 16) / 255;
                    return _srgbToLab(r, g, b);
                });
                const matchSrgbToSlotLab = (r, g, b) => {
                    const lab = _srgbToLab(r, g, b);
                    let best = 0, bestD = Infinity;
                    for (let k = 0; k < slotLabs.length; k++) {
                        const dL = lab[0] - slotLabs[k][0], da = lab[1] - slotLabs[k][1], db = lab[2] - slotLabs[k][2];
                        const d = dL * dL + da * da + db * db;
                        if (d < bestD) { bestD = d; best = k; }
                    }
                    return best;
                };

                const combinedPositions = [];
                const combinedColors = [];
                let hasAnyColor = hasTexture || hasVertexColor || activeSlotList.length > 1;
                const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();

                // Watertight uniform sampling (no isolated 1->4 T-junction cracks! Users can refine seams crack-free with Rivara)
                prepared.forEach(p => {
                    const { mesh, geom, pos, uvAttr, colAttr, texInfo, tintR, tintG, tintB, flipped } = p;
                    const fallbackSlot = matchSrgbToSlotLab(tintR, tintG, tintB);
                    for (let i = 0; i + 2 < pos.count; i += 3) {
                        const i0 = i, i1 = flipped ? i + 2 : i + 1, i2 = flipped ? i + 1 : i + 2;
                        v0.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
                        v1.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
                        v2.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
                        if (!Number.isFinite(v0.x) || !Number.isFinite(v1.x) || !Number.isFinite(v2.x)) continue;

                        combinedPositions.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
                        if (texInfo && uvAttr) {
                            const u0 = uvAttr.getX(i0), vv0 = uvAttr.getY(i0);
                            const u1 = uvAttr.getX(i1), vv1 = uvAttr.getY(i1);
                            const u2 = uvAttr.getX(i2), vv2 = uvAttr.getY(i2);
                            const cRgb = _readTexRGB(texInfo, (u0 + u1 + u2) / 3, (vv0 + vv1 + vv2) / 3, tintR, tintG, tintB);
                            combinedColors.push(matchSrgbToSlotLab(cRgb[0], cRgb[1], cRgb[2]));
                        } else if (colAttr) {
                            const r = _linearToSrgbCh((colAttr.getX(i0) + colAttr.getX(i1) + colAttr.getX(i2)) / 3);
                            const g = _linearToSrgbCh((colAttr.getY(i0) + colAttr.getY(i1) + colAttr.getY(i2)) / 3);
                            const b = _linearToSrgbCh((colAttr.getZ(i0) + colAttr.getZ(i1) + colAttr.getZ(i2)) / 3);
                            combinedColors.push(matchSrgbToSlotLab(r, g, b));
                        } else {
                            combinedColors.push(fallbackSlot);
                        }
                    }
                    if (geom !== mesh.geometry) geom.dispose();
                });

                // Dispose ALL temporary GLTF scene GPU resources (textures, maps, materials, geometries)
                gltf.scene.traverse(c => {
                    if (c.isMesh) {
                        if (c.geometry) c.geometry.dispose();
                        const mats = Array.isArray(c.material) ? c.material : [c.material];
                        mats.forEach(m => {
                            if (!m) return;
                            ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap'].forEach(k => {
                                if (m[k] && typeof m[k].dispose === 'function') m[k].dispose();
                            });
                            m.dispose();
                        });
                    }
                });

                if (combinedPositions.length < 9) {
                    showToast(currentLang === 'fr' ? "Aucun triangle valide dans le GLB." : "No valid triangles found in GLB.");
                    return;
                }

                if (nextSlots) {
                    filamentSlots = nextSlots;
                    activeSlotIndex = 0;
                    refreshSlotRgbFloats();
                    renderFilamentGrid();
                }

                const rawGeom = new THREE.BufferGeometry();
                rawGeom.setAttribute('position', new THREE.Float32BufferAttribute(combinedPositions, 3));
                // Smart unit normalization for glTF/GLB:
                // - Real meter-scale prints (e.g. 0.08m–0.25m from Blender / Avatar 3D Studio) -> exact ×1000 mm!
                // - AI normalized 2-unit GLBs (Meshy / Tripo / TRELLIS where maxDim ≈ 1.0–2.0 -> ×1000 would be 2000mm!)
                //   -> auto-scale cleanly to printable ~140mm (fits active print bed) instead of a 2-meter giant!
                rawGeom.computeBoundingBox();
                const bbSize = rawGeom.boundingBox ? rawGeom.boundingBox.getSize(new THREE.Vector3()) : null;
                let autoScaledMode = ''; // '' | 'meters' | 'autofit'
                let autoFitTargetMm = 0;
                if (bbSize) {
                    const maxDim = Math.max(bbSize.x, bbSize.y, bbSize.z);
                    const bed = (typeof getActivePrintBedDims === 'function')
                        ? getActivePrintBedDims()
                        : { w: 256, d: 256, h: 256 };
                    const bedLimit = Math.min(bed.w || 256, bed.d || 256, bed.h || 256);
                    if (maxDim > 0.0005 && maxDim < 2.2) {
                        const asMm = maxDim * 1000;
                        if (asMm <= bedLimit * 1.02) {
                            rawGeom.scale(1000, 1000, 1000);
                            autoScaledMode = 'meters';
                        } else {
                            // Normalized unit-cube / AI-generated GLB (e.g. 2.0 units -> avoid 2000mm explosion!)
                            autoFitTargetMm = Math.round(bedLimit * 0.55); // ~140mm on 256mm Bambu bed
                            const k = autoFitTargetMm / maxDim;
                            rawGeom.scale(k, k, k);
                            autoScaledMode = 'autofit';
                        }
                    }
                }
                const { geom, colors, optInfo } = simplifyGeometryIfNeeded(rawGeom, hasAnyColor ? combinedColors : null);
                setLoadedGeometry(geom, colors, optInfo, extractedFromTexture || !!autoScaledMode);
                if (extractedFromTexture || autoScaledMode) {
                    const scaleNote = autoScaledMode === 'meters'
                        ? (currentLang === 'fr' ? ' (mètres ➔ mm)' : ' (meters ➔ mm)')
                        : (autoScaledMode === 'autofit'
                            ? (currentLang === 'fr' ? ` (auto-ajusté à ${autoFitTargetMm} mm — réglable)` : ` (auto-sized to ${autoFitTargetMm} mm — editable)`)
                            : '');
                    showToast(currentLang === 'fr'
                        ? `🌈 GLB converti en ${filamentSlots.length} couleurs AMS${scaleNote} !`
                        : `🌈 GLB converted into ${filamentSlots.length} print-ready AMS colors${scaleNote}!`);
                }
            } finally {
                disposeDraco();
            }
        }, (err) => {
            disposeDraco();
            console.error("GLTF parse error:", err);
            showToast(currentLang === 'fr' ? "Erreur de lecture GLB/GLTF." : "Failed to parse GLB/GLTF file.");
        });
    } catch (e) {
        disposeDraco();
        console.error(e);
        showToast(currentLang === 'fr' ? "Erreur de lecture GLB/GLTF." : "Failed to parse GLB/GLTF file.");
    }
}
