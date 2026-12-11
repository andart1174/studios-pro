/**
 * PolyMorph 3D Studio - Model Converters & File I/O Engine
 * Supports STL, GLB, GLTF, OBJ, PLY, DXF bidirectional conversions.
 */
class ModelConverters {
  /**
   * Parses a File or ArrayBuffer into a Three.js Object3D
   * @param {File|Blob} file 
   * @param {string} formatHint 
   * @returns {Promise<THREE.Object3D>}
   */
  static async loadFile(file, formatHint = null) {
    const ext = formatHint || file.name.split('.').pop().toLowerCase();
    const buffer = await file.arrayBuffer();

    switch (ext) {
      case 'stl': {
        const loader = new THREE.STLLoader();
        const geometry = loader.parse(buffer);
        geometry.computeVertexNormals();
        const material = new THREE.MeshStandardMaterial({
          color: 0xd4d8df,
          roughness: 0.35,
          metalness: 0.25,
          side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = file.name.replace(/\.[^/.]+$/, "");
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
      }

      case 'glb':
      case 'gltf': {
        const loader = new THREE.GLTFLoader();
        return new Promise((resolve, reject) => {
          loader.parse(
            buffer,
            '',
            (gltf) => {
              const group = gltf.scene || (gltf.scenes && gltf.scenes[0]) || new THREE.Group();
              group.name = file.name.replace(/\.[^/.]+$/, "");
              group.traverse((child) => {
                if (child.isMesh) {
                  child.castShadow = true;
                  child.receiveShadow = true;
                  if (!child.material) {
                    child.material = new THREE.MeshStandardMaterial({
                      color: 0xcccccc,
                      roughness: 0.4,
                      metalness: 0.2,
                      side: THREE.DoubleSide
                    });
                  }
                }
              });
              resolve(group);
            },
            (err) => {
              console.error("GLTFLoader parse error:", err);
              reject(new Error(err.message || "Invalid GLTF/GLB file"));
            }
          );
        });
      }

      case 'obj': {
        const decoder = new TextDecoder('utf-8');
        const text = decoder.decode(buffer);
        const loader = new THREE.OBJLoader();
        const group = loader.parse(text);
        group.name = file.name.replace(/\.[^/.]+$/, "");
        
        group.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            if (!child.material || child.material.isMeshBasicMaterial) {
              child.material = new THREE.MeshStandardMaterial({
                color: 0xd4d8df,
                roughness: 0.4,
                metalness: 0.2,
                side: THREE.DoubleSide
              });
            }
            if (child.geometry && !child.geometry.attributes.normal) {
              child.geometry.computeVertexNormals();
            }
          }
        });
        return group;
      }

      case 'ply': {
        const loader = new THREE.PLYLoader();
        const geometry = loader.parse(buffer);
        geometry.computeVertexNormals();
        const material = new THREE.MeshStandardMaterial({
          color: 0xd4d8df,
          roughness: 0.4,
          metalness: 0.2,
          side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = file.name.replace(/\.[^/.]+$/, "");
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
      }

      case 'dxf': {
        const decoder = new TextDecoder('utf-8');
        const text = decoder.decode(buffer);
        const group = DXFEngine.parse(text);
        group.name = file.name.replace(/\.[^/.]+$/, "");
        return group;
      }

      default:
        throw new Error(`Unsupported format: .${ext}`);
    }
  }

  /**
   * Exports a Three.js Object3D into the target format
   * @param {THREE.Object3D} object 
   * @param {string} targetFormat 
   * @param {string} baseName 
   * @returns {Promise<{blob: Blob, filename: string}>}
   */
  static async exportModel(object, targetFormat, baseName = "model") {
    const fmt = targetFormat.toLowerCase();
    const cleanName = baseName.replace(/\.[^/.]+$/, "");

    // Clone and prepare clean scene for export
    const exportScene = new THREE.Scene();
    let clone;
    try {
      clone = object.clone(true);
    } catch (e) {
      clone = object;
    }

    // Sanitize materials on clone for 100% export reliability and double-sided AR visibility
    clone.traverse((child) => {
      if (child.isMesh) {
        const prepareMaterial = (mat) => {
          if (!mat) {
            return new THREE.MeshStandardMaterial({
              color: new THREE.Color(0xd4d8df),
              roughness: 0.4,
              metalness: 0.2,
              side: THREE.DoubleSide
            });
          }

          // Extract color
          const matColor = (mat.color && mat.color.isColor) ? mat.color.clone() : new THREE.Color(0xd4d8df);
          const matRoughness = (mat.roughness !== undefined) ? mat.roughness : 0.4;
          const matMetalness = (mat.metalness !== undefined) ? mat.metalness : 0.2;

          const matSide = (mat.side !== undefined) ? mat.side : THREE.DoubleSide;

          const hasVertColors = Boolean(
            mat.vertexColors ||
            (child.geometry && child.geometry.attributes && child.geometry.attributes.color)
          );

          // Find texture map on material or fallback userData
          const targetMap = (mat && mat.map && mat.map.image) ? mat.map :
            (child.userData && child.userData.originalMaterial && child.userData.originalMaterial.map && child.userData.originalMaterial.map.image) ? child.userData.originalMaterial.map :
            (child.userData && child.userData.map && child.userData.map.image) ? child.userData.map : null;

          const matDepthWrite = mat.depthWrite !== undefined ? Boolean(mat.depthWrite) : true;
          const matAlphaTest = mat.alphaTest || 0;

          // If material has an image texture map (Photo AR, Image to 3D, Voxel 3D, textured CAD)
          if (targetMap) {
            if (THREE.sRGBEncoding !== undefined) targetMap.encoding = THREE.sRGBEncoding;
            const texturedMat = new THREE.MeshStandardMaterial({
              color: new THREE.Color(0xffffff),
              map: targetMap,
              vertexColors: hasVertColors,
              roughness: matRoughness,
              metalness: matMetalness,
              side: matSide,
              transparent: Boolean(mat.transparent),
              opacity: mat.opacity !== undefined ? mat.opacity : 1.0,
              depthWrite: matDepthWrite,
              alphaTest: matAlphaTest
            });
            if (mat.bumpMap && mat.bumpMap.image) {
              texturedMat.bumpMap = mat.bumpMap;
              texturedMat.bumpScale = mat.bumpScale || 0.5;
            }
            return texturedMat;
          }

          // If material has bumpMap / canvas texture (Bas-Relief, Medallions)
          if (mat.bumpMap && mat.bumpMap.image) {
            const texturedMat = new THREE.MeshStandardMaterial({
              color: matColor,
              map: mat.bumpMap,
              vertexColors: hasVertColors,
              roughness: matRoughness,
              metalness: matMetalness,
              side: matSide,
              transparent: Boolean(mat.transparent),
              opacity: mat.opacity !== undefined ? mat.opacity : 1.0,
              depthWrite: matDepthWrite,
              alphaTest: matAlphaTest
            });
            return texturedMat;
          }

          const cleanMat = new THREE.MeshStandardMaterial({
            color: matColor,
            vertexColors: hasVertColors,
            roughness: matRoughness,
            metalness: matMetalness,
            side: matSide,
            transparent: Boolean(mat.transparent),
            opacity: mat.opacity !== undefined ? mat.opacity : 1.0,
            depthWrite: matDepthWrite,
            alphaTest: matAlphaTest
          });
          if (mat.emissive && mat.emissive.isColor && mat.emissive.getHex() > 0) {
            cleanMat.emissive = mat.emissive.clone();
            cleanMat.emissiveIntensity = mat.emissiveIntensity || 0.5;
          }
          return cleanMat;
        };

        const orig = child.material || child.userData.originalMaterial;
        if (Array.isArray(orig)) {
          child.material = orig.map(m => prepareMaterial(m));
        } else {
          child.material = prepareMaterial(orig);
        }
      }
    });

    if (clone.isScene) {
      while (clone.children.length > 0) {
        exportScene.add(clone.children[0]);
      }
    } else {
      exportScene.add(clone);
    }
    exportScene.updateMatrixWorld(true);

    // Remove only non-mesh visual helpers/lines that can corrupt binary exporters
    const toRemove = [];
    exportScene.traverse((c) => {
      if (c.isLine || c.isLineSegments || c.isCamera || c.isLight || c.userData?.isHelper || c.userData?.isPreviewOnly) {
        toRemove.push(c);
      } else if (c.isMesh && (!c.geometry || !c.geometry.attributes || !c.geometry.attributes.position || c.geometry.attributes.position.count === 0)) {
        toRemove.push(c);
      }
    });
    toRemove.forEach(c => {
      if (c.parent) c.parent.remove(c);
    });

    switch (fmt) {
      case 'glb': {
        const exporter = new THREE.GLTFExporter();
        const options = { binary: true, embedImages: true };

        return new Promise((resolve, reject) => {
          try {
            exporter.parse(
              exportScene,
              function (result) {
                try {
                  let blob;
                  const isRawBuf = (result instanceof ArrayBuffer) || (result && typeof result.byteLength === 'number' && typeof result.slice === 'function' && !ArrayBuffer.isView(result));
                  const isTypedArr = result && (ArrayBuffer.isView(result) || (result.buffer && typeof result.buffer.byteLength === 'number'));

                  if (isRawBuf) {
                    blob = new Blob([result], { type: 'model/gltf-binary' });
                  } else if (isTypedArr) {
                    const buf = result.buffer || result;
                    const byteOffset = result.byteOffset || 0;
                    const byteLength = result.byteLength !== undefined ? result.byteLength : buf.byteLength;
                    const slice = buf.slice(byteOffset, byteOffset + byteLength);
                    blob = new Blob([slice], { type: 'model/gltf-binary' });
                  } else if (typeof result === 'object' && result !== null && result.asset) {
                    // Fallback to GLTF JSON if exporter didn't make binary (glTF JSON object contains .asset)
                    const jsonStr = JSON.stringify(result, null, 2);
                    blob = new Blob([jsonStr], { type: 'model/gltf+json' });
                    return resolve({ blob, filename: `${cleanName}.gltf` });
                  } else {
                    blob = new Blob([result], { type: 'model/gltf-binary' });
                  }
                  resolve({ blob, filename: `${cleanName}.glb` });
                } catch (err) {
                  reject(err);
                }
              },
              options
            );
          } catch (e) {
            reject(e);
          }
        });
      }

      case 'gltf': {
        const exporter = new THREE.GLTFExporter();
        const options = { binary: false, embedImages: true };

        return new Promise((resolve, reject) => {
          try {
            exporter.parse(
              exportScene,
              function (result) {
                try {
                  const output = typeof result === 'string' ? result : JSON.stringify(result, null, 2);
                  const blob = new Blob([output], { type: 'model/gltf+json' });
                  resolve({ blob, filename: `${cleanName}.gltf` });
                } catch (err) {
                  reject(err);
                }
              },
              options
            );
          } catch (e) {
            reject(e);
          }
        });
      }

      case 'stl':
      case 'stl_binary': {
        // Strip non-printable visual-only overlays (e.g. 2D billboard text labels) before STL slicing
        const nonPrint = [];
        exportScene.traverse((c) => { if (c.userData && c.userData.nonPrintable) nonPrint.push(c); });
        nonPrint.forEach((c) => { if (c.parent) c.parent.remove(c); });

        // Ensure Points (Particle Clouds) have mesh representation for STL
        let hasMesh = false;
        exportScene.traverse((c) => { if (c.isMesh) hasMesh = true; });
        if (!hasMesh) {
          exportScene.traverse((c) => {
            if (c.isPoints && c.geometry && c.geometry.attributes.position) {
              const pos = c.geometry.attributes.position;
              const boxGeo = new THREE.BoxGeometry(1.2, 1.2, 1.2);
              const boxMat = new THREE.MeshStandardMaterial({ color: 0x00f0ff });
              for (let i = 0; i < Math.min(pos.count, 2500); i += 2) {
                const m = new THREE.Mesh(boxGeo, boxMat);
                m.position.set(pos.getX(i), pos.getY(i), pos.getZ(i));
                exportScene.add(m);
              }
            }
          });
        }

        const exporter = new THREE.STLExporter();
        const result = exporter.parse(exportScene, { binary: true });
        let rawBuffer;
        if (result instanceof DataView) {
          rawBuffer = result.buffer.slice(result.byteOffset, result.byteOffset + result.byteLength);
        } else if (result instanceof ArrayBuffer) {
          rawBuffer = result;
        } else {
          rawBuffer = result;
        }

        // VisCAM / Magics 16-bit RGB Color STL Enhancement
        try {
          if (rawBuffer && rawBuffer.byteLength >= 84) {
            const dv = new DataView(rawBuffer instanceof ArrayBuffer ? rawBuffer : rawBuffer.buffer, rawBuffer.byteOffset || 0, rawBuffer.byteLength);
            const totalTris = dv.getUint32(80, true);
            let triOffset = 0;
            let wroteColors = false;

            exportScene.traverse((child) => {
              if (child.isMesh && child.geometry && child.geometry.attributes && child.geometry.attributes.position) {
                let geo = child.geometry;
                if (geo.index) geo = geo.toNonIndexed();
                const pos = geo.attributes.position;
                const colAttr = geo.attributes.color;
                const matColor = child.material && child.material.color && child.material.color.isColor ? child.material.color : null;
                const meshTris = Math.floor(pos.count / 3);

                for (let i = 0; i < meshTris && (triOffset + i) < totalTris; i++) {
                  let r = 0.8, g = 0.8, b = 0.8;
                  if (colAttr) {
                    const i0 = i * 3, i1 = i * 3 + 1, i2 = i * 3 + 2;
                    r = (colAttr.getX(i0) + colAttr.getX(i1) + colAttr.getX(i2)) / 3;
                    g = (colAttr.getY(i0) + colAttr.getY(i1) + colAttr.getY(i2)) / 3;
                    b = (colAttr.getZ(i0) + colAttr.getZ(i1) + colAttr.getZ(i2)) / 3;
                  } else if (matColor) {
                    r = matColor.r; g = matColor.g; b = matColor.b;
                  }

                  const r5 = Math.min(31, Math.max(0, Math.round(r * 31)));
                  const g5 = Math.min(31, Math.max(0, Math.round(g * 31)));
                  const b5 = Math.min(31, Math.max(0, Math.round(b * 31)));
                  // VisCAM / Magics 16-bit color attribute
                  const color16 = (1 << 15) | r5 | (g5 << 5) | (b5 << 10);
                  const attrOffset = 84 + (triOffset + i) * 50 + 48;
                  if (attrOffset + 2 <= rawBuffer.byteLength) {
                    dv.setUint16(attrOffset, color16, true);
                    wroteColors = true;
                  }
                }
                triOffset += meshTris;
              }
            });

            if (wroteColors) {
              const tag = "COLOR=RGBA ";
              for (let k = 0; k < tag.length; k++) {
                dv.setUint8(k, tag.charCodeAt(k));
              }
              dv.setUint8(tag.length, 0xFF);
              dv.setUint8(tag.length + 1, 0xFF);
              dv.setUint8(tag.length + 2, 0xFF);
              dv.setUint8(tag.length + 3, 0xFF);
            }
          }
        } catch (colorErr) {
          console.warn("[converters.js] VisCAM color injection skipped:", colorErr);
        }

        const blob = new Blob([rawBuffer], { type: 'application/octet-stream' });
        return { blob, filename: `${cleanName}.stl` };
      }

      case 'stl_ascii': {
        const exporter = new THREE.STLExporter();
        const result = exporter.parse(exportScene, { binary: false });
        const blob = new Blob([result], { type: 'text/plain;charset=utf-8' });
        return { blob, filename: `${cleanName}.stl` };
      }

      case 'obj': {
        const exporter = new THREE.OBJExporter();
        const result = exporter.parse(exportScene);
        const blob = new Blob([result], { type: 'text/plain;charset=utf-8' });
        return { blob, filename: `${cleanName}.obj` };
      }

      case 'ply': {
        const exporter = new THREE.PLYExporter();
        const result = exporter.parse(exportScene, ['position', 'normal', 'color'], { binary: true });
        const blob = new Blob([result], { type: 'application/octet-stream' });
        return { blob, filename: `${cleanName}.ply` };
      }

      case 'usdz': {
        if (typeof THREE.USDZExporter === 'function' && typeof window.fflate !== 'undefined') {
          try {
            const exporter = new THREE.USDZExporter();
            const result = await exporter.parse(exportScene);
            const blob = new Blob([result], { type: 'model/vnd.usdz+zip' });
            return { blob, filename: `${cleanName}.usdz` };
          } catch (usdzErr) {
            console.warn("USDZ export failed, falling back to GLB:", usdzErr);
          }
        }
        
        // Universal fallback to binary GLB
        const exporter = new THREE.GLTFExporter();
        return new Promise((resolve, reject) => {
          exporter.parse(exportScene, (res) => {
            const blob = new Blob([res], { type: 'model/gltf-binary' });
            resolve({ blob, filename: `${cleanName}.glb` });
          }, { binary: true });
        });
      }

      case '3mf': {
        const blob = await ModelConverters.generate3MF(exportScene, cleanName);
        return { blob, filename: `${cleanName}.3mf` };
      }

      case 'svg': {
        const svgStr = ModelConverters.generateSVGContour(exportScene);
        const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        return { blob, filename: `${cleanName}_slice.svg` };
      }

      case 'depthmap': {
        const blob = await ModelConverters.generateDepthmapPNG(object);
        return { blob, filename: `${cleanName}_heightmap.png` };
      }

      case 'dxf': {
        const result = DXFEngine.export(exportScene);
        const blob = new Blob([result], { type: 'application/dxf;charset=utf-8' });
        return { blob, filename: `${cleanName}.dxf` };
      }

      case 'html': {
        const htmlBlob = await ModelConverters.generateStandaloneHTML(object, cleanName);
        return { blob: htmlBlob, filename: `${cleanName}_3D_viewer.html` };
      }

      default:
        throw new Error(`Unsupported export format: ${targetFormat}`);
    }
  }

  /**
   * Generates a self-contained offline Standalone 3D HTML Viewer file
   * Embeds the full 3D model as Base64 GLB inside a modern WebGL page.
   * @param {THREE.Object3D} object
   * @param {string} baseName
   * @returns {Promise<Blob>}
   */
  static async generateStandaloneHTML(object, baseName = 'model') {
    // Step 1: Reuse the proven working GLB exporter, then blob â†’ Base64
    let glbBase64 = '';
    try {
      const { blob: glbBlob } = await ModelConverters.exportModel(object, 'glb', baseName);
      const arrayBuffer = await glbBlob.arrayBuffer();
      // Safe chunked Base64 encoding (avoids stack overflow on large models)
      const bytes = new Uint8Array(arrayBuffer);
      const chunkSize = 8192;
      let binaryStr = '';
      for (let i = 0; i < bytes.byteLength; i += chunkSize) {
        const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.byteLength));
        binaryStr += String.fromCharCode.apply(null, chunk);
      }
      glbBase64 = btoa(binaryStr);
    } catch (e) {
      console.warn('[PolyMorph] GLB export for HTML failed:', e);
      glbBase64 = '';
    }

    // Step 2: Compute basic model stats
    let triCount = 0, vertCount = 0;
    const box3 = new THREE.Box3().setFromObject(object);
    const sz = new THREE.Vector3();
    box3.getSize(sz);
    object.traverse((c) => {
      if (c.isMesh && c.geometry) {
        const pos = c.geometry.attributes.position;
        if (pos) {
          vertCount += pos.count;
          triCount += c.geometry.index ? c.geometry.index.count / 3 : pos.count / 3;
        }
      }
    });
    triCount = Math.round(triCount);
    vertCount = Math.round(vertCount);
    const maxDimUnit = Math.max(sz.x, sz.y, sz.z);
    const dimStr = maxDimUnit <= 5.0
      ? `${(sz.x * 100).toFixed(1)} x ${(sz.y * 100).toFixed(1)} x ${(sz.z * 100).toFixed(1)} cm`
      : `${sz.x.toFixed(1)} x ${sz.y.toFixed(1)} x ${sz.z.toFixed(1)} mm`;
    const modelSizeKB = Math.round(glbBase64.length * 0.75 / 1024);

    // Step 3: Build the standalone HTML using r128 (matching app's Three.js version)
    // The GLB_BASE64 payload is split to a <script type="text/plain"> to avoid any
    // template-literal / escape issues in the embedded JS.
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${baseName} - 3D Interactive Viewer</title>
  <style>
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    :root{--bg:#0b0f19;--surface:#161c2e;--border:rgba(0,240,255,0.12);--accent:#00f0ff;--accent2:#8b5cf6;--text:#e2e8f0;--muted:#64748b}
    body{background:var(--bg);color:var(--text);font-family:'Segoe UI',system-ui,sans-serif;height:100vh;display:flex;flex-direction:column;overflow:hidden}
    header{background:var(--surface);border-bottom:1px solid var(--border);padding:10px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;flex-shrink:0}
    .brand{display:flex;align-items:center;gap:10px}
    .brand-logo{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font-weight:800;font-size:0.8rem;padding:4px 8px;border-radius:6px}
    .brand-name{font-weight:700;font-size:0.95rem}
    .brand-sub{font-size:0.68rem;color:var(--muted)}
    .hbtns{display:flex;gap:6px;flex-wrap:wrap}
    .btn{display:inline-flex;align-items:center;gap:5px;padding:6px 12px;border-radius:7px;border:1px solid var(--border);cursor:pointer;font-size:0.75rem;font-weight:600;background:rgba(255,255,255,0.05);color:var(--text);transition:all 0.15s}
    .btn:hover{background:rgba(255,255,255,0.12)}
    .btn.active{background:rgba(0,240,255,0.12);border-color:var(--accent);color:var(--accent)}
    .btn-ar{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;border:none}
    .btn-ar:hover{opacity:0.85}
    main{flex:1;position:relative;overflow:hidden;min-height:0}
    #cv{position:absolute;inset:0;display:block;width:100%;height:100%}
    #loading{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:var(--bg);z-index:5}
    .spin{width:44px;height:44px;border:3px solid rgba(0,240,255,0.2);border-top-color:var(--accent);border-radius:50%;animation:sp 0.75s linear infinite}
    @keyframes sp{to{transform:rotate(360deg)}}
    .ltxt{font-size:0.82rem;color:var(--muted)}
    .ov-tl{position:absolute;top:10px;left:10px;display:flex;gap:6px;flex-wrap:wrap;pointer-events:all;z-index:3}
    .ov-tr{position:absolute;top:10px;right:10px;pointer-events:all;z-index:3}
    .ov-bl{position:absolute;bottom:10px;left:10px;pointer-events:all;z-index:3}
    .ov-br{position:absolute;bottom:10px;right:10px;pointer-events:all;z-index:3}
    .stat{background:rgba(11,15,25,0.85);border:1px solid var(--border);border-radius:8px;padding:6px 12px;font-size:0.68rem;color:var(--muted);display:flex;gap:12px;backdrop-filter:blur(6px);flex-wrap:wrap}
    .stat b{color:var(--accent)}
    .pbtn{padding:5px 9px;font-size:0.68rem}
    footer{background:var(--surface);border-top:1px solid var(--border);padding:8px 18px;font-size:0.68rem;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;flex-shrink:0}
  </style>
</head>
<body>
<header>
  <div class="brand">
    <div class="brand-logo">3D</div>
    <div>
      <div class="brand-name">${baseName}</div>
      <div class="brand-sub">PolyMorph 3D Studio - Standalone Viewer</div>
    </div>
  </div>
  <div class="hbtns">
    <button class="btn" id="bWire">&#128210; Wireframe</button>
    <button class="btn" id="bRot">&#128260; Auto-Rotate</button>
    <button class="btn" id="bSnap">&#128247; Snapshot</button>
    <button class="btn btn-ar" id="bAR">&#128241; AR View</button>
  </div>
</header>
<main>
  <div id="loading">
    <div class="spin"></div>
    <div class="ltxt" id="ltxt">Loading 3D model...</div>
  </div>
  <canvas id="cv"></canvas>
  <div class="ov-tl">
    <button class="btn pbtn active" data-env="studio">&#128161; Studio</button>
    <button class="btn pbtn" data-env="warm">&#127749; Warm</button>
    <button class="btn pbtn" data-env="cyber">&#127756; Cyber</button>
    <button class="btn pbtn" data-env="day">&#9728;&#65039; Day</button>
  </div>
  <div class="ov-tr">
    <div class="stat">
      <span>&#9650; <b>${triCount.toLocaleString()}</b> tri</span>
      <span>&#11044; <b>${vertCount.toLocaleString()}</b> vtx</span>
      <span>&#128208; <b>${dimStr}</b></span>
      <span>&#128230; <b>${modelSizeKB} KB</b></span>
    </div>
  </div>
  <div class="ov-bl">
    <div class="stat" style="color:rgba(100,116,139,0.75)">
      <span>&#128433;&#65039; Drag: Orbit &nbsp; Scroll: Zoom &nbsp; Right-click: Pan</span>
    </div>
  </div>
  <div class="ov-br">
    <div style="display:flex;gap:6px">
      <button class="btn pbtn" id="bReset">&#127919; Reset</button>
      <button class="btn pbtn" id="bFit">&#11035; Fit</button>
    </div>
  </div>
</main>
<footer>
  <span>Generated with PolyMorph 3D Studio - Universal HTML Export</span>
  <span>WebGL viewer - Works offline</span>
</footer>

<!-- Model payload stored safely outside JS to avoid escaping issues -->
<script id="glb-data" type="text/plain">${glbBase64}</script>

<!-- Three.js r128 (same version as PolyMorph app) -->
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js"></script>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js"></script>
<script>
(function(){
  // Read Base64 payload safely from <script type="text/plain">
  var GLB_B64 = document.getElementById('glb-data').textContent.trim();

  var canvas = document.getElementById('cv');
  var main = canvas.parentElement;

  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = false;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  var lastW = main.clientWidth || 800, lastH = main.clientHeight || 600;
  renderer.setSize(lastW, lastH, false);

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0f19);

  var camera = new THREE.PerspectiveCamera(42, lastW / Math.max(1, lastH), 0.05, 2000);
  camera.position.set(0, 1, 3);

  var controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 1.2;

  // Dynamic Scale-Adaptive Lighting (never clips inside large models!)
  var lights = [];
  var lightScale = 100;
  var activeEnvPreset = 'studio';
  function setLights(preset) {
    activeEnvPreset = preset || 'studio';
    lights.forEach(function(l){ scene.remove(l); });
    lights = [];
    var amb = new THREE.AmbientLight(0xffffff, activeEnvPreset==='cyber'?0.24:0.55);
    scene.add(amb); lights.push(amb);
    var hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, activeEnvPreset==='cyber'?0.25:0.45);
    scene.add(hemi); lights.push(hemi);
    var s = lightScale;
    var cfg = {
      studio: [[0xffffff,1.15,[1.2*s,2.0*s,2.2*s]],[0xe0f2fe,0.55,[-1.5*s,1.2*s,-1.0*s]],[0xffffff,0.35,[0,-0.6*s,1.6*s]]],
      warm:   [[0xffd6a5,1.25,[1.2*s,1.8*s,2.0*s]],[0xffe8c2,0.55,[-1.4*s,1.0*s,-1.0*s]],[0xff8c5a,0.30,[0,-0.5*s,1.5*s]]],
      cyber:  [[0x00f0ff,1.45,[1.2*s,2.0*s,2.2*s]],[0x8b5cf6,1.05,[-1.5*s,1.2*s,-1.0*s]],[0xff007f,0.45,[0,-0.6*s,1.6*s]]],
      day:    [[0xfff8e7,1.05,[1.2*s,2.0*s,2.2*s]],[0xe8f4fd,0.55,[-1.5*s,1.2*s,-1.0*s]],[0xffffff,0.30,[0,-0.6*s,1.6*s]]]
    };
    var c = cfg[activeEnvPreset] || cfg.studio;
    c.forEach(function(item){
      var dl = new THREE.DirectionalLight(item[0], item[1]);
      dl.position.set(item[2][0], item[2][1], item[2][2]);
      scene.add(dl); lights.push(dl);
    });
  }
  setLights('studio');

  // Fit camera with tight depth-buffer near/far ratio (ZERO Z-fighting or flicker!)
  var loadedModel = null;
  function fitCam(obj) {
    obj.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(obj);
    var size = box.getSize(new THREE.Vector3());
    var center = box.getCenter(new THREE.Vector3());
    var maxDim = Math.max(size.x, size.y, size.z, 0.01);
    lightScale = maxDim;
    setLights(activeEnvPreset);

    // Keep far/near ratio tight (~4000:1) so layered photo/mat/glass frames never Z-fight!
    camera.near = Math.max(0.001, maxDim * 0.008);
    camera.far = Math.max(20, maxDim * 35);
    camera.updateProjectionMatrix();

    var fovRad = camera.fov * Math.PI / 180;
    var dist = (maxDim / 2 / Math.tan(fovRad / 2)) * 1.55;
    camera.position.set(center.x, center.y + maxDim * 0.08, center.z + dist);
    camera.lookAt(center);
    controls.target.copy(center);
    controls.minDistance = maxDim * 0.25;
    controls.maxDistance = maxDim * 12;
    controls.update();
  }

  // Load model
  var ld = document.getElementById('loading');
  var ltxt = document.getElementById('ltxt');

  if (GLB_B64 && GLB_B64.length > 20) {
    try {
      // Decode Base64 -> ArrayBuffer
      var b64 = GLB_B64;
      var binStr = atob(b64);
      var buf = new ArrayBuffer(binStr.length);
      var view = new Uint8Array(buf);
      for (var i = 0; i < binStr.length; i++) { view[i] = binStr.charCodeAt(i); }

      var loader = new THREE.GLTFLoader();
      loader.parse(buf, '', function(gltf) {
        loadedModel = gltf.scene || new THREE.Group();
        loadedModel.traverse(function(c) {
          if (c.isMesh && c.material) {
            var ms = Array.isArray(c.material) ? c.material : [c.material];
            ms.forEach(function(m){ if (m && m.map) { m.map.encoding = THREE.sRGBEncoding; m.needsUpdate = true; } });
          }
        });
        // Center X/Z and ground Y=0 cleanly once on load
        loadedModel.updateMatrixWorld(true);
        var b0 = new THREE.Box3().setFromObject(loadedModel);
        var c0 = b0.getCenter(new THREE.Vector3());
        loadedModel.position.set(-c0.x, -b0.min.y, -c0.z);
        scene.add(loadedModel);
        fitCam(loadedModel);
        ld.style.display = 'none';
      }, function(err) {
        console.error('[Viewer] GLB parse error:', err);
        ltxt.textContent = 'Error loading model. Open browser console for details.';
        ltxt.style.color = '#ef4444';
      });
    } catch(e) {
      console.error('[Viewer] Decode error:', e);
      ltxt.textContent = 'Base64 decode error: ' + e.message;
      ltxt.style.color = '#f59e0b';
    }
  } else {
    ltxt.textContent = 'No 3D model embedded in this file.';
    ltxt.style.color = '#64748b';
  }

  // Wireframe
  var wireOn = false;
  document.getElementById('bWire').addEventListener('click', function() {
    wireOn = !wireOn;
    this.classList.toggle('active', wireOn);
    if (loadedModel) {
      loadedModel.traverse(function(c) {
        if (c.isMesh && c.material) {
          var mats = Array.isArray(c.material) ? c.material : [c.material];
          mats.forEach(function(m){ if(m) m.wireframe = wireOn; });
        }
      });
    }
  });

  // Auto-rotate
  document.getElementById('bRot').addEventListener('click', function() {
    controls.autoRotate = !controls.autoRotate;
    this.classList.toggle('active', controls.autoRotate);
  });

  // Snapshot
  document.getElementById('bSnap').addEventListener('click', function() {
    renderer.render(scene, camera);
    var a = document.createElement('a');
    a.download = '${baseName}_snapshot.png';
    a.href = canvas.toDataURL('image/png');
    a.click();
  });

  // Reset / Fit
  document.getElementById('bReset').addEventListener('click', function() { if(loadedModel) fitCam(loadedModel); });
  document.getElementById('bFit').addEventListener('click', function() { if(loadedModel) fitCam(loadedModel); });

  // AR (Built-in <model-viewer> WebXR / QuickLook from embedded GLB)
  document.getElementById('bAR').addEventListener('click', function() {
    if (!GLB_B64 || GLB_B64.length < 24) {
      alert('No binary GLB embedded in this HTML file.');
      return;
    }
    if (!window.__mvLoaded) {
      var s = document.createElement('script');
      s.type = 'module';
      s.src = 'https://ajax.googleapis.com/ajax/libs/model-viewer/3.4.0/model-viewer.min.js';
      document.head.appendChild(s);
      window.__mvLoaded = true;
    }
    var bin = atob(GLB_B64), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var blobUrl = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }));
    var ov = document.getElementById('ar-inline-overlay');
    if (ov) ov.remove();
    ov = document.createElement('div');
    ov.id = 'ar-inline-overlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(11,15,25,0.96);display:flex;flex-direction:column;';
    ov.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 16px;border-bottom:1px solid #1e293b;color:#f8fafc;font-size:13px;">' +
      '<span>Mobile AR Preview (WebXR / SceneViewer / QuickLook)</span>' +
      '<button id="ar-ov-close" style="background:#1e293b;color:#fff;border:1px solid #334155;border-radius:6px;padding:4px 10px;cursor:pointer;">✕ Close</button></div>' +
      '<model-viewer src="' + blobUrl + '" ar ar-modes="webxr scene-viewer quick-look" camera-controls auto-rotate style="width:100%;flex:1;background:#0b0f19;">' +
      '<button slot="ar-button" style="position:absolute;bottom:20px;left:50%;transform:translateX(-50%);background:#06b6d4;color:#020617;border:none;border-radius:999px;padding:12px 24px;font-weight:700;cursor:pointer;">📱 Activate AR Camera</button></model-viewer>';
    document.body.appendChild(ov);
    document.getElementById('ar-ov-close').onclick = function() { URL.revokeObjectURL(blobUrl); ov.remove(); };
  });

  // Lighting presets
  document.querySelectorAll('[data-env]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('[data-env]').forEach(function(b){ b.classList.remove('active'); });
      btn.classList.add('active');
      setLights(btn.getAttribute('data-env'));
    });
  });

  // Resize (guarded against feedback jitter loop!)
  new ResizeObserver(function() {
    var w = main.clientWidth || 800, h = main.clientHeight || 600;
    if (Math.abs(w - lastW) <= 1 && Math.abs(h - lastH) <= 1) return;
    lastW = w; lastH = h;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }).observe(main);

  // Render loop
  (function loop() {
    requestAnimationFrame(loop);
    controls.update();
    renderer.render(scene, camera);
  })();
})();
</script>
</body>
</html>`;

    return new Blob([html], { type: 'text/html;charset=utf-8' });
  }


  /**
   * Generates standard 3MF package (.3mf zip archive) for 3D Slicers
   * @param {THREE.Scene} scene 
   * @param {string} name 
   * @returns {Promise<Blob>}
  /**
   * Generates standard Multi-Color 3MF package (.3mf zip archive) for 3D Slicers (Bambu Lab, Prusa, Orca, Cura)
   * @param {THREE.Object3D} scene 
   * @param {string} name 
   * @returns {Promise<Blob>}
   */
  static async generate3MF(scene, name = "model") {
    const meshes = [];
    scene.traverse((child) => {
      if (child.isMesh && child.geometry && child.geometry.attributes && child.geometry.attributes.position) {
        meshes.push(child);
      }
    });

    if (meshes.length === 0) {
      throw new Error("No 3D meshes found in scene to export as 3MF.");
    }

    const escXml = (s) => String(s || 'model').replace(/[<>&'"]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[ch]));

    // Palette deduplication supporting both material colors and quantized per-triangle vertex colors
    const colorMap = new Map();
    const colorsList = [];
    function registerColorHex(hex) {
      const cleanHex = (hex || '#D4D8DF').toUpperCase();
      if (!colorMap.has(cleanHex)) {
        colorsList.push(cleanHex);
        colorMap.set(cleanHex, colorsList.length - 1);
      }
      return colorMap.get(cleanHex);
    }

    function getMeshDefaultColorIdx(mesh) {
      let hex = '#D4D8DF';
      const mat = mesh.material;
      if (mat) {
        const mColor = Array.isArray(mat) ? (mat[0]?.color) : mat.color;
        if (mColor && mColor.isColor) {
          hex = '#' + mColor.getHexString().toUpperCase();
        }
      }
      return registerColorHex(hex);
    }

    const toQuantizedHex = (r, g, b) => {
      const q = (v) => Math.max(0, Math.min(255, Math.round((v * 255) / 24) * 24));
      return '#' + [q(r), q(g), q(b)].map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase();
    };

    const objectsXml = [];
    const buildItemsXml = [];

    meshes.forEach((mesh, mIdx) => {
      const objId = mIdx + 1;
      const defaultColIdx = getMeshDefaultColorIdx(mesh);
      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      if (!pos || pos.count < 3) return;

      const idxAttr = geo.index;
      const colAttr = geo.attributes.color;
      const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(pos.count / 3);
      if (triCount === 0) return;

      mesh.updateWorldMatrix(true, false);
      const worldMat = mesh.matrixWorld;

      // Spatial vertex welding (reduces file size by ~65-75% and produces watertight shared indices)
      const vertMap = new Map();
      const vertices = [];
      const triangles = [];
      const vTemp = new THREE.Vector3();

      function addWeldedVertex(rawIdx) {
        vTemp.set(pos.getX(rawIdx), pos.getY(rawIdx), pos.getZ(rawIdx)).applyMatrix4(worldMat);
        const qx = Math.round(vTemp.x * 10000);
        const qy = Math.round(vTemp.y * 10000);
        const qz = Math.round(vTemp.z * 10000);
        const key = `${qx},${qy},${qz}`;
        if (vertMap.has(key)) return vertMap.get(key);
        const newIdx = vertices.length;
        vertMap.set(key, newIdx);
        vertices.push(`        <vertex x="${(qx / 10000).toFixed(4)}" y="${(qy / 10000).toFixed(4)}" z="${(qz / 10000).toFixed(4)}" />`);
        return newIdx;
      }

      for (let t = 0; t < triCount; t++) {
        const r0 = idxAttr ? idxAttr.getX(t * 3) : (t * 3);
        const r1 = idxAttr ? idxAttr.getX(t * 3 + 1) : (t * 3 + 1);
        const r2 = idxAttr ? idxAttr.getX(t * 3 + 2) : (t * 3 + 2);

        const v1 = addWeldedVertex(r0);
        const v2 = addWeldedVertex(r1);
        const v3 = addWeldedVertex(r2);
        if (v1 === v2 || v2 === v3 || v1 === v3) continue;

        let triColIdx = defaultColIdx;
        if (colAttr) {
          const avgR = (colAttr.getX(r0) + colAttr.getX(r1) + colAttr.getX(r2)) / 3;
          const avgG = (colAttr.getY(r0) + colAttr.getY(r1) + colAttr.getY(r2)) / 3;
          const avgB = (colAttr.getZ(r0) + colAttr.getZ(r1) + colAttr.getZ(r2)) / 3;
          triColIdx = registerColorHex(toQuantizedHex(avgR, avgG, avgB));
        }
        triangles.push(`        <triangle v1="${v1}" v2="${v2}" v3="${v3}" pid="1" p1="${triColIdx}" />`);
      }

      if (vertices.length < 3 || triangles.length === 0) return;

      objectsXml.push(`    <object id="${objId}" name="${escXml(mesh.name || 'Part_' + objId)}" type="model">
      <mesh>
        <vertices>
${vertices.join('\n')}
        </vertices>
        <triangles>
${triangles.join('\n')}
        </triangles>
      </mesh>
    </object>`);

      buildItemsXml.push(`    <item objectid="${objId}" />`);
    });

    const colorsXml = colorsList.map(c => `      <m:color color="${c}" />`).join('\n');

    // Optional live plate thumbnail from viewport WebGL canvas
    let thumbB64 = null;
    try {
      const canvas = document.getElementById('webgl-canvas');
      if (canvas && typeof canvas.toDataURL === 'function') {
        const dataUrl = canvas.toDataURL('image/png');
        if (dataUrl && dataUrl.startsWith('data:image/png;base64,') && dataUrl.length > 200) {
          thumbB64 = dataUrl.split(',')[1];
        }
      }
    } catch (e) {}

    const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02">
  <metadata name="Title">${escXml(name)}</metadata>
  <metadata name="Application">PolyMorph 3D Studio Pro</metadata>
  <resources>
    <m:colorgroup id="1">
${colorsXml}
    </m:colorgroup>
${objectsXml.join('\n')}
  </resources>
  <build>
${buildItemsXml.join('\n')}
  </build>
</model>`;

    const contentTypes = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml" />
  <Default Extension="png" ContentType="image/png" />
  <Default Extension="config" ContentType="text/plain" />
</Types>`;

    const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" />${thumbB64 ? '\n  <Relationship Target="/Metadata/plate_1.png" Id="rel-thumb" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail" />' : ''}
</Relationships>`;

    if (window.JSZip) {
      const zip = new window.JSZip();
      zip.file('[Content_Types].xml', contentTypes);
      zip.folder('_rels').file('.rels', rels);
      zip.folder('3D').file('3dmodel.model', modelXml);
      const meta = zip.folder('Metadata');
      meta.file('project_settings.config', JSON.stringify({
        generator: 'PolyMorph 3D Studio Pro',
        filament_colour: colorsList.slice(0, 16)
      }, null, 2));
      if (thumbB64) {
        meta.file('plate_1.png', thumbB64, { base64: true });
      }
      return await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml' });
    } else {
      return new Blob([modelXml], { type: 'application/xml' });
    }
  }

  /**
   * Prepares an export clone optionally laid flat on the 3D printer build plate (Z-Up)
   * without disturbing the upright museum display orientation in the live viewport.
   */
  static prepareForPrintExport(object, layFlatZUp = false) {
    if (!layFlatZUp || !object) return object;
    const wrapper = new THREE.Group();
    const clone = object.clone(true);
    wrapper.add(clone);
    wrapper.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(wrapper);
    const size = new THREE.Vector3();
    box.getSize(size);
    // If standing upright (XY facing +Z, i.e. height Y > depth Z), rotate -90 deg X so relief faces +Y/+Z print bed cleanly
    if (size.y > size.z * 1.15) {
      clone.rotation.x -= Math.PI / 2;
      wrapper.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(wrapper);
      clone.position.y -= b2.min.y;
      wrapper.updateMatrixWorld(true);
    }
    return wrapper;
  }

  /**
   * Encodes a genuine 16-bit Grayscale PNG (65,535 elevation steps — zero 8-bit banding!)
   * ready for Vectric Aspire, Carveco, ArtCAM, Blender Displacement & 2.5D Fiber Lasers.
   * @param {Float32Array} heightmap Normalized [0..1] array of length width * height
   * @param {number} width
   * @param {number} height
   * @param {string} baseName
   * @returns {{blob: Blob, filename: string}}
   */
  static exportCNC16BitPNG(heightmap, width, height, baseName = "cnc_depthmap_16bit") {
    const cleanName = baseName.replace(/\.[^/.]+$/, "");
    const w = Math.max(2, Math.round(width));
    const h = Math.max(2, Math.round(height));

    // Build raw PNG scanlines: 1 filter byte (0) + w * 2 bytes (big-endian uint16) per row
    const rowBytes = 1 + w * 2;
    const raw = new Uint8Array(rowBytes * h);
    for (let y = 0; y < h; y++) {
      const rowStart = y * rowBytes;
      raw[rowStart] = 0; // Filter type 0 (None)
      for (let x = 0; x < w; x++) {
        const val = heightmap[y * w + x] || 0;
        const clamped = val < 0 ? 0 : (val > 1 ? 1 : val);
        const u16 = Math.round(clamped * 65535);
        raw[rowStart + 1 + x * 2] = (u16 >> 8) & 0xff;
        raw[rowStart + 2 + x * 2] = u16 & 0xff;
      }
    }

    // Compress using fflate.zlibSync (loaded in index.html) or uncompressed zlib stored blocks fallback
    let compressed;
    if (typeof window !== 'undefined' && window.fflate && typeof window.fflate.zlibSync === 'function') {
      compressed = window.fflate.zlibSync(raw, { level: 6 });
    } else {
      // RFC 1950 + RFC 1951 uncompressed zlib fallback (works everywhere!)
      const blocks = [];
      let offset = 0;
      let s1 = 1, s2 = 0;
      for (let i = 0; i < raw.length; i++) {
        s1 = (s1 + raw[i]) % 65521;
        s2 = (s2 + s1) % 65521;
      }
      blocks.push(new Uint8Array([0x78, 0x01]));
      while (offset < raw.length) {
        const len = Math.min(65535, raw.length - offset);
        const isLast = (offset + len >= raw.length) ? 1 : 0;
        const hdr = new Uint8Array(5);
        hdr[0] = isLast;
        hdr[1] = len & 0xff; hdr[2] = (len >> 8) & 0xff;
        const nlen = (~len) & 0xffff;
        hdr[3] = nlen & 0xff; hdr[4] = (nlen >> 8) & 0xff;
        blocks.push(hdr);
        blocks.push(raw.subarray(offset, offset + len));
        offset += len;
      }
      const adler = ((s2 << 16) | s1) >>> 0;
      blocks.push(new Uint8Array([(adler >>> 24) & 0xff, (adler >>> 16) & 0xff, (adler >>> 8) & 0xff, adler & 0xff]));
      let totalLen = 0;
      blocks.forEach((b) => { totalLen += b.length; });
      compressed = new Uint8Array(totalLen);
      let pos = 0;
      blocks.forEach((b) => { compressed.set(b, pos); pos += b.length; });
    }

    // IEEE 802.3 CRC32 table
    const crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      crcTable[n] = c >>> 0;
    }
    const crc32 = (bytes) => {
      let c = 0xffffffff;
      for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    };

    const makeChunk = (typeStr, payload) => {
      const chunk = new Uint8Array(12 + payload.length);
      const dv = new DataView(chunk.buffer);
      dv.setUint32(0, payload.length, false);
      for (let i = 0; i < 4; i++) chunk[4 + i] = typeStr.charCodeAt(i);
      chunk.set(payload, 8);
      const crc = crc32(chunk.subarray(4, 8 + payload.length));
      dv.setUint32(8 + payload.length, crc, false);
      return chunk;
    };

    const ihdr = new Uint8Array(13);
    const idv = new DataView(ihdr.buffer);
    idv.setUint32(0, w, false);
    idv.setUint32(4, h, false);
    ihdr[8] = 16; // 16-bit depth!
    ihdr[9] = 0;  // Grayscale
    ihdr[10] = 0; // Deflate
    ihdr[11] = 0; // Adaptive filter
    ihdr[12] = 0; // Non-interlaced

    const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const cIHDR = makeChunk('IHDR', ihdr);
    const cIDAT = makeChunk('IDAT', compressed);
    const cIEND = makeChunk('IEND', new Uint8Array(0));

    const out = new Uint8Array(sig.length + cIHDR.length + cIDAT.length + cIEND.length);
    let ptr = 0;
    [sig, cIHDR, cIDAT, cIEND].forEach((part) => { out.set(part, ptr); ptr += part.length; });

    return {
      blob: new Blob([out], { type: 'image/png' }),
      filename: `${cleanName}_16bit_CNC.png`
    };
  }

  /**
   * Direct Exporter Helpers
   */
  static async export3MF(object, baseName = "model", options = {}) {
    const cleanName = baseName.replace(/\.[^/.]+$/, "");
    const targetObj = options && options.layFlatZUp ? ModelConverters.prepareForPrintExport(object, true) : object;
    const blob = await ModelConverters.generate3MF(targetObj, cleanName);
    return { blob, filename: `${cleanName}.3mf` };
  }

  static async exportGLB(object, baseName = "model") {
    return await ModelConverters.exportModel(object, 'glb', baseName);
  }

  static async exportSTL(object, baseName = "model", options = {}) {
    const targetObj = options && options.layFlatZUp ? ModelConverters.prepareForPrintExport(object, true) : object;
    return await ModelConverters.exportModel(targetObj, 'stl', baseName);
  }

  /**
   * Extracts 2D vector silhouette/cross-section in SVG format
   * Prioritizes high-definition 2D vector tracing directly from source image if available
   * @param {THREE.Scene} scene 
   * @returns {string}
   */
  static generateSVGContour(scene) {
    // 1. Check if source image is attached or active
    let sourceImg = scene.userData?.sourceImage || window.__polymorph_active_image;
    if (!sourceImg) {
      scene.traverse((child) => {
        if (child.material && child.material.map && child.material.map.image) {
          sourceImg = child.material.map.image;
        }
      });
    }

    if (sourceImg && typeof ModelGenerators !== 'undefined' && ModelGenerators.generateImageSVGContours) {
      return ModelGenerators.generateImageSVGContours(sourceImg, { levels: 5, resolution: 300 });
    }

    // 2. Fallback to 3D mesh contour projection
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    box.getSize(size);

    let getU, getV, uSize, vSize, uMin, vMin;
    if (size.z <= size.x && size.z <= size.y) {
      getU = (pos, i) => pos.getX(i);
      getV = (pos, i) => pos.getY(i);
      uSize = size.x || 1;
      vSize = size.y || 1;
      uMin = box.min.x;
      vMin = box.min.y;
    } else if (size.y <= size.x && size.y <= size.z) {
      getU = (pos, i) => pos.getX(i);
      getV = (pos, i) => pos.getZ(i);
      uSize = size.x || 1;
      vSize = size.z || 1;
      uMin = box.min.x;
      vMin = box.min.z;
    } else {
      getU = (pos, i) => pos.getZ(i);
      getV = (pos, i) => pos.getY(i);
      uSize = size.z || 1;
      vSize = size.y || 1;
      uMin = box.min.z;
      vMin = box.min.y;
    }

    const canvasW = 800;
    const canvasH = Math.max(200, Math.round((vSize / (uSize || 1)) * canvasW));
    const padding = 40;
    const drawW = canvasW - padding * 2;
    const drawH = canvasH - padding * 2;

    const paths = [];
    scene.traverse((child) => {
      if (child.isMesh && child.geometry) {
        let geo = child.geometry;
        if (geo.index) geo = geo.toNonIndexed();
        const pos = geo.attributes.position;
        if (!pos) return;

        for (let i = 0; i < pos.count; i += 3) {
          const u0 = padding + ((getU(pos, i) - uMin) / uSize) * drawW;
          const v0 = canvasH - (padding + ((getV(pos, i) - vMin) / vSize) * drawH);
          const u1 = padding + ((getU(pos, i + 1) - uMin) / uSize) * drawW;
          const v1 = canvasH - (padding + ((getV(pos, i + 1) - vMin) / vSize) * drawH);
          const u2 = padding + ((getU(pos, i + 2) - uMin) / uSize) * drawW;
          const v2 = canvasH - (padding + ((getV(pos, i + 2) - vMin) / vSize) * drawH);

          paths.push(`M ${u0.toFixed(2)} ${v0.toFixed(2)} L ${u1.toFixed(2)} ${v1.toFixed(2)} L ${u2.toFixed(2)} ${v2.toFixed(2)} Z`);
        }
      }
    });

    return `<?xml version="1.0" standalone="no"?>
<svg width="${canvasW}px" height="${canvasH}px" viewBox="0 0 ${canvasW} ${canvasH}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#0b0f19" rx="8" />
  <path d="${paths.join(' ')}" fill="none" stroke="#00f0ff" stroke-width="0.85" stroke-opacity="0.85" stroke-linejoin="round" />
</svg>`;
  }

  /**
   * Generates high-contrast Grayscale Depthmap PNG
   * Prioritizes high-dynamic-range CLAHE depthmap directly from source photo if available
   * @param {THREE.Object3D} object 
   * @param {number} res 
   * @returns {Promise<Blob>}
   */
  static async generateDepthmapPNG(object, res = 512) {
    // 1. Check if source image is attached or active
    let sourceImg = object.userData?.sourceImage || window.__polymorph_active_image;
    if (!sourceImg) {
      object.traverse((child) => {
        if (child.material && child.material.map && child.material.map.image) {
          sourceImg = child.material.map.image;
        }
      });
    }

    if (sourceImg && typeof ModelGenerators !== 'undefined' && ModelGenerators.processImageDepth) {
      const { depthCanvas } = ModelGenerators.processImageDepth(sourceImg, {
        resolution: Math.max(512, res),
        detailBoost: 0.65,
        contrastLimit: 3.0
      });
      return new Promise((resolve) => {
        depthCanvas.toBlob((blob) => resolve(blob), 'image/png');
      });
    }

    // 2. Fallback to 3D geometry adaptive rasterizer
    const canvas = document.createElement('canvas');
    canvas.width = res;
    canvas.height = res;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, res, res);

    const box = new THREE.Box3().setFromObject(object);
    const size = new THREE.Vector3();
    box.getSize(size);

    let getU, getV, getDepth, uSize, vSize, depthRange, uMin, vMin, depthMin;
    if (size.z <= size.x && size.z <= size.y) {
      getU = (pos, i) => pos.getX(i);
      getV = (pos, i) => pos.getY(i);
      getDepth = (pos, i) => pos.getZ(i);
      uSize = size.x || 1;
      vSize = size.y || 1;
      depthRange = size.z || 1;
      uMin = box.min.x;
      vMin = box.min.y;
      depthMin = box.min.z;
    } else if (size.y <= size.x && size.y <= size.z) {
      getU = (pos, i) => pos.getX(i);
      getV = (pos, i) => pos.getZ(i);
      getDepth = (pos, i) => pos.getY(i);
      uSize = size.x || 1;
      vSize = size.z || 1;
      depthRange = size.y || 1;
      uMin = box.min.x;
      vMin = box.min.z;
      depthMin = box.min.y;
    } else {
      getU = (pos, i) => pos.getZ(i);
      getV = (pos, i) => pos.getY(i);
      getDepth = (pos, i) => pos.getX(i);
      uSize = size.z || 1;
      vSize = size.y || 1;
      depthRange = size.x || 1;
      uMin = box.min.z;
      vMin = box.min.y;
      depthMin = box.min.x;
    }

    const pad = 24;
    const drawDim = res - pad * 2;
    const maxDim = Math.max(uSize, vSize) || 1;

    const offsetX = pad + ((maxDim - uSize) / 2 / maxDim) * drawDim;
    const offsetY = pad + ((maxDim - vSize) / 2 / maxDim) * drawDim;

    object.traverse((child) => {
      if (child.isMesh && child.geometry) {
        let geo = child.geometry;
        if (geo.index) geo = geo.toNonIndexed();
        const pos = geo.attributes.position;
        if (!pos) return;

        for (let i = 0; i < pos.count; i += 3) {
          const p = (idx) => ({
            u: Math.floor(offsetX + ((getU(pos, idx) - uMin) / maxDim) * drawDim),
            v: Math.floor(res - (offsetY + ((getV(pos, idx) - vMin) / maxDim) * drawDim)),
            h: Math.min(255, Math.max(0, Math.floor(((getDepth(pos, idx) - depthMin) / depthRange) * 255)))
          });

          const p0 = p(i);
          const p1 = p(i + 1);
          const p2 = p(i + 2);
          const avgH = Math.round((p0.h + p1.h + p2.h) / 3);

          ctx.fillStyle = `rgb(${avgH},${avgH},${avgH})`;
          ctx.beginPath();
          ctx.moveTo(p0.u, p0.v);
          ctx.lineTo(p1.u, p1.v);
          ctx.lineTo(p2.u, p2.v);
          ctx.closePath();
          ctx.fill();
        }
      }
    });

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  }

  /**
   * Triggers automatic browser file download
   * @param {Blob} blob 
   * @param {string} filename 
   */
  static triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }
}

window.ModelConverters = ModelConverters;
