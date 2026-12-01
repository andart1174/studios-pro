(function () {
    if (typeof window.lucide === 'undefined') {
        window.lucide = { createIcons: function () {} };
    }

    // Safe HTML escaper to prevent DOM XSS across all dynamic panels (filament names, URL params, etc.)
    window.safeEscapeHtml = function (str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    };

    // Safe JS string attribute escaper (prevents single-quote breakout inside inline onclick handlers)
    window.safeEscapeJsAttr = function (str) {
        return String(str == null ? '' : str)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    };

    // Offline OrbitControls fallback guard: if cdnjs loaded THREE but jsdelivr failed, don't crash init3D!
    if (typeof window.THREE !== 'undefined' && typeof window.THREE.OrbitControls === 'undefined') {
        window.THREE.OrbitControls = function FallbackOrbitControls(camera, domElement) {
            this.object = camera;
            this.domElement = domElement;
            this.enabled = true;
            this.enableDamping = false;
            this.dampingFactor = 0.08;
            this.maxDistance = 1200;
            this.minDistance = 40;
            this.target = new window.THREE.Vector3(0, 0, 0);
            const listeners = {};
            this.addEventListener = (type, fn) => {
                if (!listeners[type]) listeners[type] = [];
                listeners[type].push(fn);
            };
            this.dispatchEvent = (ev) => {
                (listeners[ev.type] || []).forEach(fn => { try { fn(ev); } catch (_) {} });
            };
            this.update = () => { if (camera && camera.lookAt) camera.lookAt(this.target); };
            this.reset = () => this.update();
        };
    }

    const _crcTable = (function () {
        const t = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            t[n] = c >>> 0;
        }
        return t;
    })();

    function _crc32(bytes) {
        let c = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) c = _crcTable[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
        return (c ^ 0xFFFFFFFF) >>> 0;
    }

    function _dosDateTime() {
        const d = new Date();
        const dosTime = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((d.getSeconds() >> 1) & 31);
        const dosDate = (((Math.max(1980, d.getFullYear()) - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
        return { dosTime, dosDate };
    }

    function _toBytes(data, opts) {
        if (data instanceof Uint8Array) return data;
        if (data instanceof ArrayBuffer) return new Uint8Array(data);
        if (typeof Blob !== 'undefined' && data instanceof Blob) return data;
        if (typeof data === 'string') {
            if (opts && opts.base64) {
                const bin = atob(data);
                const arr = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
                return arr;
            }
            return new TextEncoder().encode(data);
        }
        return new Uint8Array(0);
    }

    async function _deflateRawBytes(bytes) {
        if (typeof CompressionStream === 'undefined' || !bytes || bytes.length < 64) {
            return { method: 0, payload: bytes };
        }
        try {
            const cs = new CompressionStream('deflate-raw');
            const writer = cs.writable.getWriter();
            const readPromise = new Response(cs.readable).arrayBuffer();
            await writer.write(bytes);
            await writer.close();
            const compressed = new Uint8Array(await readPromise);
            if (compressed.length < bytes.length) {
                return { method: 8, payload: compressed };
            }
        } catch (_) {}
        return { method: 0, payload: bytes };
    }

    class MinimalStoreZip {
        constructor(prefix = '', root = null) {
            this._prefix = prefix;
            this._root = root || this;
            if (!root) this._entriesMap = new Map();
        }
        folder(name) {
            const clean = String(name || '').replace(/^\/+|\/+$/g, '');
            return new MinimalStoreZip(clean ? `${this._prefix}${clean}/` : this._prefix, this._root);
        }
        file(name, data, opts) {
            const fullPath = `${this._prefix}${String(name || '').replace(/^\/+/, '')}`;
            const raw = _toBytes(data, opts);
            // Deduplicate entries by path (overwrites matching path cleanly like JSZip!)
            this._root._entriesMap.set(fullPath, { pathBytes: new TextEncoder().encode(fullPath), raw });
            return this;
        }
        async generateAsync(options) {
            const entries = Array.from(this._root._entriesMap.values());
            const wantDeflate = !!(options && String(options.compression || '').toUpperCase() === 'DEFLATE');
            const { dosTime, dosDate } = _dosDateTime();
            const localParts = [];
            const centralParts = [];
            let offset = 0;

            for (let i = 0; i < entries.length; i++) {
                const e = entries[i];
                let bytes = e.raw;
                if (typeof Blob !== 'undefined' && bytes instanceof Blob) {
                    bytes = new Uint8Array(await bytes.arrayBuffer());
                }
                const crc = _crc32(bytes);
                const uncompressedLen = bytes.length;
                const { method, payload } = wantDeflate ? await _deflateRawBytes(bytes) : { method: 0, payload: bytes };
                const compressedLen = payload.length;
                const nLen = e.pathBytes.length;

                const lh = new Uint8Array(30 + nLen);
                const lv = new DataView(lh.buffer);
                lv.setUint32(0, 0x04034B50, true);
                lv.setUint16(4, 20, true);
                lv.setUint16(6, 0x0800, true);
                lv.setUint16(8, method, true);
                lv.setUint16(10, dosTime, true);
                lv.setUint16(12, dosDate, true);
                lv.setUint32(14, crc, true);
                lv.setUint32(18, compressedLen, true);
                lv.setUint32(22, uncompressedLen, true);
                lv.setUint16(26, nLen, true);
                lh.set(e.pathBytes, 30);
                localParts.push(lh, payload);

                const ch = new Uint8Array(46 + nLen);
                const cv = new DataView(ch.buffer);
                cv.setUint32(0, 0x02014B50, true);
                cv.setUint16(4, 20, true);
                cv.setUint16(6, 20, true);
                cv.setUint16(8, 0x0800, true);
                cv.setUint16(10, method, true);
                cv.setUint16(12, dosTime, true);
                cv.setUint16(14, dosDate, true);
                cv.setUint32(16, crc, true);
                cv.setUint32(20, compressedLen, true);
                cv.setUint32(24, uncompressedLen, true);
                cv.setUint16(28, nLen, true);
                cv.setUint32(42, offset, true);
                ch.set(e.pathBytes, 46);
                centralParts.push(ch);

                offset += lh.length + compressedLen;
            }

            let cSize = 0;
            for (let i = 0; i < centralParts.length; i++) cSize += centralParts[i].length;
            const eocd = new Uint8Array(22);
            const ev = new DataView(eocd.buffer);
            ev.setUint32(0, 0x06054B50, true);
            ev.setUint16(8, entries.length, true);
            ev.setUint16(10, entries.length, true);
            ev.setUint32(12, cSize, true);
            ev.setUint32(16, offset, true);

            const allParts = [...localParts, ...centralParts, eocd];
            if (options && options.type === 'uint8array') {
                const total = allParts.reduce((s, p) => s + p.length, 0);
                const out = new Uint8Array(total);
                let p = 0;
                allParts.forEach(part => { out.set(part, p); p += part.length; });
                return out;
            }
            return new Blob(allParts, { type: 'application/zip' });
        }
    }

    window.MinimalStoreZip = MinimalStoreZip;
})();
