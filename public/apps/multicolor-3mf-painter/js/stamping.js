// ==========================================
// ✍️ 3D TEXT, STENCIL, MULTI-COLOR SVG, FLUSH INLAY, RELIEF, CAVITY & PHOTO DECAL ENGINE
// Watertight outward-normal extrusion, conformal/cylindrical wrap, live 3D ghost preview!
// ==========================================
const stampingColorPalette = [
    { name: "Pure White", hex: "#FFFFFF" },
    { name: "Carbon Black", hex: "#111827" },
    { name: "Flame Red", hex: "#EF4444" },
    { name: "Safety Orange", hex: "#F97316" },
    { name: "Cyber Yellow", hex: "#EAB308" },
    { name: "Emerald Green", hex: "#10B981" },
    { name: "Sky Cyan", hex: "#06B6D4" },
    { name: "Bambu Blue", hex: "#2563EB" },
    { name: "Royal Purple", hex: "#7C3AED" },
    { name: "Hot Magenta", hex: "#EC4899" },
    { name: "Rose Coral", hex: "#F43F5E" },
    { name: "Lime Neon", hex: "#84CC16" },
    { name: "Metallic Gold", hex: "#D4AF37" },
    { name: "Steel Gray", hex: "#64748B" },
    { name: "Chocolate Brown", hex: "#78350F" },
    { name: "Pastel Violet", hex: "#A78BFA" }
];

let isTextStampingMode = false;
let pendingTextConfig = {
    text: 'STUDIOS PRO', mode: 'emboss', slot: 1, size: 8, depth: 1.2,
    rotation: 0, wrap: 'conformal', font: 'Outfit, Inter, sans-serif', letterSpacing: 0
};
let selectedTextColorHex = "#AD002B";

let isStencilStampingMode = false;
let pendingStencilConfig = {
    mode: 'emboss', slot: 1, size: 12, depth: 1.2, rotation: 0, wrap: 'conformal',
    invertMask: false, threshold: 128, multiColorSvg: false
};
let activeStencilCategory = 'gaming';
let activeStencilGlyphId = 'star';
let activeStencilData = null; // { type: 'glyph'|'custom'|'multisvg', ... }
let selectedStencilColorHex = "#AD002B";

// Live 3D Hover Ghost Preview state
let stampGhostMesh = null;
let stampGhostTex = null;
let stampGhostActiveKind = null; // 'text' | 'stencil' | 'qr' | 'batch'

const stencilGlyphs = {
    gaming: [
        { id: 'star', name: 'Star', pathD: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z', svg: '<polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" fill="currentColor"/>' },
        { id: 'shield', name: 'Shield', pathD: 'M12 2L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-3z', svg: '<path d="M12 2L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-3z" fill="currentColor"/>' },
        { id: 'sword', name: 'Sword', pathD: 'M14.5 2l2.5 2.5L7 14.5 4.5 12 14.5 2zM3 17l4 4-2 2-4-4 2-2z', svg: '<path d="M14.5 2l2.5 2.5L7 14.5 4.5 12 14.5 2zM3 17l4 4-2 2-4-4 2-2z" fill="currentColor"/>' },
        { id: 'skull', name: 'Skull', pathD: 'M12 2C7.58 2 4 5.58 4 10c0 2.5 1.14 4.74 2.93 6.23V19a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-2.77C18.86 14.74 20 12.5 20 10c0-4.42-3.58-8-8-8zm-3 10a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm-4 7v-2h2v2h-2z', svg: '<path d="M12 2C7.58 2 4 5.58 4 10c0 2.5 1.14 4.74 2.93 6.23V19a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-2.77C18.86 14.74 20 12.5 20 10c0-4.42-3.58-8-8-8zm-3 10a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm-4 7v-2h2v2h-2z" fill="currentColor"/>' },
        { id: 'crown', name: 'Crown', pathD: 'M2 19h20v2H2zm1-15l4 7 5-8 5 8 4-7v13H3z', svg: '<path d="M2 19h20v2H2zm1-15l4 7 5-8 5 8 4-7v13H3z" fill="currentColor"/>' },
        { id: 'diamond', name: 'Diamond', pathD: 'M6 3h12l5 6-11 13L1 9l5-6z', svg: '<polygon points="6,3 18,3 23,9 12,22 1,9" fill="currentColor"/>' },
        { id: 'crosshair', name: 'Crosshair', pathD: 'M11 2h2v4h-2zm0 16h2v4h-2zm-9-9h4v2H2zm16 0h4v2h-4zm-1 1a6 6 0 1 1-12 0 6 6 0 0 1 12 0zm-2 0a4 4 0 1 0-8 0 4 4 0 0 0 8 0z', svg: '<path d="M11 2h2v4h-2zm0 16h2v4h-2zm-9-9h4v2H2zm16 0h4v2h-4zm-1 1a6 6 0 1 1-12 0 6 6 0 0 1 12 0zm-2 0a4 4 0 1 0-8 0 4 4 0 0 0 8 0z" fill="currentColor"/>' },
        { id: 'gamepad', name: 'Gamepad', pathD: 'M21 6H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-10 7H9v2H7v-2H5v-2h2V9h2v2h2v2zm6 1a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-3a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z', svg: '<path d="M21 6H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-10 7H9v2H7v-2H5v-2h2V9h2v2h2v2zm6 1a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-3a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z" fill="currentColor"/>' }
    ],
    shapes: [
        { id: 'heart', name: 'Heart', pathD: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z', svg: '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="currentColor"/>' },
        { id: 'lightning', name: 'Lightning', pathD: 'M7 2v11h3v9l7-12h-4l4-8z', svg: '<polygon points="7,2 7,13 10,13 10,22 17,10 13,10 17,2" fill="currentColor"/>' },
        { id: 'hexagon', name: 'Hexagon', pathD: 'M12 2l9 5v10l-9 5-9-5V7l9-5z', svg: '<polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="currentColor"/>' },
        { id: 'gear', name: 'Gear', pathD: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm8 3.2V8.8l-2.1-.4a7.1 7.1 0 0 0-.9-2.2l1.2-1.8-2.3-2.3-1.8 1.2a7.1 7.1 0 0 0-2.2-.9L11.5 0H9.5l-.4 2.4a7.1 7.1 0 0 0-2.2.9L5.1 2.1 2.8 4.4l1.2 1.8a7.1 7.1 0 0 0-.9 2.2L1 8.8v2.4l2.1.4a7.1 7.1 0 0 0 .9 2.2L2.8 15.6l2.3 2.3 1.8-1.2a7.1 7.1 0 0 0 2.2.9l.4 2.4h2l.4-2.4a7.1 7.1 0 0 0 2.2-.9l1.8 1.2 2.3-2.3-1.2-1.8a7.1 7.1 0 0 0 .9-2.2l2.1-.4z', svg: '<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm8 3.2V8.8l-2.1-.4a7.1 7.1 0 0 0-.9-2.2l1.2-1.8-2.3-2.3-1.8 1.2a7.1 7.1 0 0 0-2.2-.9L11.5 0H9.5l-.4 2.4a7.1 7.1 0 0 0-2.2.9L5.1 2.1 2.8 4.4l1.2 1.8a7.1 7.1 0 0 0-.9 2.2L1 8.8v2.4l2.1.4a7.1 7.1 0 0 0 .9 2.2L2.8 15.6l2.3 2.3 1.8-1.2a7.1 7.1 0 0 0 2.2.9l.4 2.4h2l.4-2.4a7.1 7.1 0 0 0 2.2-.9l1.8 1.2 2.3-2.3-1.2-1.8a7.1 7.1 0 0 0 .9-2.2l2.1-.4z" fill="currentColor"/>' },
        { id: 'target', name: 'Bullseye', pathD: 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8zm0-14a6 6 0 1 0 6 6 6 6 0 0 0-6-6zm0 10a4 4 0 1 1 4-4 4 4 0 0 1-4 4zm0-6a2 2 0 1 0 2 2 2 2 0 0 0-2-2z', svg: '<path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8zm0-14a6 6 0 1 0 6 6 6 6 0 0 0-6-6zm0 10a4 4 0 1 1 4-4 4 4 0 0 1-4 4zm0-6a2 2 0 1 0 2 2 2 2 0 0 0-2-2z" fill="currentColor"/>' },
        { id: 'starburst', name: 'Badge Crest', pathD: 'M12 1l3 6 7 2-5 5 1 7-6-3-6 3 1-7-5-5 7-2z', svg: '<polygon points="12,1 15,7 22,9 17,14 18,21 12,18 6,21 7,14 2,9 9,7" fill="currentColor"/>' }
    ],
    nature: [
        { id: 'flame', name: 'Flame', pathD: 'M12 2c-.5 2.5-3.5 4.5-3.5 8 0 2.5 1.5 4.5 3.5 4.5 1.5 0 2.5-1 2.5-2.5 0 3-2 6-5.5 6-3.5 0-6.5-2.8-6.5-6.5 0-4.5 4.5-8 7-9.5 0 0 2.5 3.5 2.5 5.5 0 1-.5 1.8-1 2.5 2-1 4.5-3.5 4.5-6 0-3-2.5-5.5-3.5-6.5z', svg: '<path d="M12 2c-.5 2.5-3.5 4.5-3.5 8 0 2.5 1.5 4.5 3.5 4.5 1.5 0 2.5-1 2.5-2.5 0 3-2 6-5.5 6-3.5 0-6.5-2.8-6.5-6.5 0-4.5 4.5-8 7-9.5 0 0 2.5 3.5 2.5 5.5 0 1-.5 1.8-1 2.5 2-1 4.5-3.5 4.5-6 0-3-2.5-5.5-3.5-6.5z" fill="currentColor"/>' },
        { id: 'paw', name: 'Paw', pathD: 'M12 11c-3 0-5.5 2-5.5 5 0 2 2 4 5.5 4s5.5-2 5.5-4c0-3-2.5-5-5.5-5zm-5-3a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm10 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm-5-3a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm-8 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm16 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', svg: '<path d="M12 11c-3 0-5.5 2-5.5 5 0 2 2 4 5.5 4s5.5-2 5.5-4c0-3-2.5-5-5.5-5zm-5-3a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm10 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm-5-3a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm-8 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm16 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" fill="currentColor"/>' },
        // FIXED: genuine stylized Leaf vector (previously was a Bookmark icon!)
        { id: 'leaf', name: 'Leaf', pathD: 'M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z', svg: '<path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z" fill="currentColor"/>' },
        { id: 'tree', name: 'Pine Tree', pathD: 'M12 2l5 7h-3l5 7H5l5-7H7l5-7zm-1.5 14h3v6h-3z', svg: '<path d="M12 2l5 7h-3l5 7H5l5-7H7l5-7zm-1.5 14h3v6h-3z" fill="currentColor"/>' },
        { id: 'bat', name: 'Bat', pathD: 'M12 7c-2-3-7-4-10-1 1 3 3 5 5 5-2 2-3 5-2 7 3-1 5-3 7-5 2 2 4 4 7 5 1-2 0-5-2-7 2 0 4-2 5-5-3-3-8-2-10 1z', svg: '<path d="M12 7c-2-3-7-4-10-1 1 3 3 5 5 5-2 2-3 5-2 7 3-1 5-3 7-5 2 2 4 4 7 5 1-2 0-5-2-7 2 0 4-2 5-5-3-3-8-2-10 1z" fill="currentColor"/>' },
        { id: 'wings', name: 'Wings', pathD: 'M12 12C9 5 3 4 1 5c1 5 6 9 11 9zm0 0c3-7 9-8 11-7-1 5-6 9-11 9z', svg: '<path d="M12 12C9 5 3 4 1 5c1 5 6 9 11 9zm0 0c3-7 9-8 11-7-1 5-6 9-11 9z" fill="currentColor"/>' }
    ],
    tech: [
        { id: 'radiation', name: 'Radiation', pathD: 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0-8a10 10 0 0 0-5 1.34l2.5 4.33A5 5 0 0 1 12 7V2zm-7.66 4.34A10 10 0 0 0 2 12h5a5 5 0 0 1 1.34-3.33L4.34 6.34zM12 17a5 5 0 0 1-2.5-.67l-2.5 4.33A10 10 0 0 0 12 22v-5zm5-5h5a10 10 0 0 0-2.34-5.66l-4.33 2.5A5 5 0 0 1 17 12zm-2.5 4.33l2.5 4.33A10 10 0 0 0 22 12h-5a5 5 0 0 1-2.5 4.33z', svg: '<path d="M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0-8a10 10 0 0 0-5 1.34l2.5 4.33A5 5 0 0 1 12 7V2zm-7.66 4.34A10 10 0 0 0 2 12h5a5 5 0 0 1 1.34-3.33L4.34 6.34zM12 17a5 5 0 0 1-2.5-.67l-2.5 4.33A10 10 0 0 0 12 22v-5zm5-5h5a10 10 0 0 0-2.34-5.66l-4.33 2.5A5 5 0 0 1 17 12zm-2.5 4.33l2.5 4.33A10 10 0 0 0 22 12h-5a5 5 0 0 1-2.5 4.33z" fill="currentColor"/>' },
        { id: 'biohazard', name: 'Biohazard', pathD: 'M12 2a4 4 0 0 0-3.46 2A6 6 0 0 1 12 9a6 6 0 0 1 3.46-5A4 4 0 0 0 12 2zm-5.46 5.54A4 4 0 0 0 3 11a4 4 0 0 0 3.46 6A6 6 0 0 1 9 12a6 6 0 0 1-2.46-4.46zm10.92 0A6 6 0 0 1 15 12a6 6 0 0 1 2.54 5.08A4 4 0 0 0 21 11a4 4 0 0 0-3.54-3.46zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', svg: '<path d="M12 2a4 4 0 0 0-3.46 2A6 6 0 0 1 12 9a6 6 0 0 1 3.46-5A4 4 0 0 0 12 2zm-5.46 5.54A4 4 0 0 0 3 11a4 4 0 0 0 3.46 6A6 6 0 0 1 9 12a6 6 0 0 1-2.46-4.46zm10.92 0A6 6 0 0 1 15 12a6 6 0 0 1 2.54 5.08A4 4 0 0 0 21 11a4 4 0 0 0-3.54-3.46zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" fill="currentColor"/>' },
        { id: 'atom', name: 'Atom', pathD: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0-7C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z', svg: '<path d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0-7C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" fill="currentColor"/>' },
        { id: 'wifi', name: 'Wi-Fi', pathD: 'M12 3C7.03 3 2.62 5.09.28 8.44L12 21.72 23.72 8.44C21.38 5.09 16.97 3 12 3zm0 4c3.55 0 6.77 1.45 9.09 3.82L12 19.34 2.91 10.82C5.23 8.45 8.45 7 12 7zm0 4c2.25 0 4.3 1 5.71 2.6L12 18.2 6.29 13.6C7.7 12 9.75 11 12 11z', svg: '<path d="M12 3C7.03 3 2.62 5.09.28 8.44L12 21.72 23.72 8.44C21.38 5.09 16.97 3 12 3zm0 4c3.55 0 6.77 1.45 9.09 3.82L12 19.34 2.91 10.82C5.23 8.45 8.45 7 12 7zm0 4c2.25 0 4.3 1 5.71 2.6L12 18.2 6.29 13.6C7.7 12 9.75 11 12 11z" fill="currentColor"/>' },
        { id: 'power', name: 'Power', pathD: 'M13 3h-2v10h2V3zm4.83 2.17l-1.42 1.42A7.92 7.92 0 0 1 20 12a8 8 0 1 1-8-8c1.61 0 3.09.48 4.33 1.3l1.42-1.42A9.93 9.93 0 0 0 12 2a10 10 0 1 0 10 10c0-2.48-.91-4.74-2.41-6.49l-.76-.34z', svg: '<path d="M13 3h-2v10h2V3zm4.83 2.17l-1.42 1.42A7.92 7.92 0 0 1 20 12a8 8 0 1 1-8-8c1.61 0 3.09.48 4.33 1.3l1.42-1.42A9.93 9.93 0 0 0 12 2a10 10 0 1 0 10 10c0-2.48-.91-4.74-2.41-6.49l-.76-.34z" fill="currentColor"/>' },
        { id: 'grid', name: 'Cyber Grid', pathD: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z', svg: '<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z" fill="currentColor"/>' }
    ]
};

// ==========================================
// 👻 LIVE 3D INTERACTIVE STAMP GHOST PREVIEW (Flat / Conformal / Curved Cylindrical + Mobile Tap-to-Aim)
// ==========================================
function clearStampGhost() {
    if (stampGhostMesh && scene) {
        scene.remove(stampGhostMesh);
        if (stampGhostMesh.geometry) stampGhostMesh.geometry.dispose();
        if (stampGhostMesh.material) stampGhostMesh.material.dispose();
        stampGhostMesh = null;
    }
    if (stampGhostTex) {
        stampGhostTex.dispose();
        stampGhostTex = null;
    }
    stampGhostActiveKind = null;
    lastStampHit = null;
    const hud = document.getElementById('stamp-live-hud');
    if (hud) hud.style.display = 'none';
    const confirmBtn = document.getElementById('btn-stamp-confirm-here');
    if (confirmBtn) confirmBtn.style.display = 'none';
    if (typeof window.requestRender === 'function') window.requestRender();
}

function cancelStampingMode(silent = false, skipSelectTool = false) {
    const wasActive = isTextStampingMode || isStencilStampingMode ||
        (typeof isQRStampingMode !== 'undefined' && isQRStampingMode) ||
        (typeof isBatchPlacementMode !== 'undefined' && isBatchPlacementMode);
    isTextStampingMode = false;
    isStencilStampingMode = false;
    if (typeof isQRStampingMode !== 'undefined') isQRStampingMode = false;
    if (typeof isBatchPlacementMode !== 'undefined') isBatchPlacementMode = false;
    clearStampGhost();
    if (!skipSelectTool && typeof selectTool === 'function') {
        selectTool(activeTool);
    }
    if (wasActive && !silent && typeof showToast === 'function') {
        showToast(currentLang === 'fr' ? "Mode tampon annulé." : "Stamping mode cancelled.");
    }
}

function _getActiveStampWrapMode() {
    if (isTextStampingMode) return pendingTextConfig.wrap || 'conformal';
    if (isStencilStampingMode) return pendingStencilConfig.wrap || 'conformal';
    if (typeof isQRStampingMode !== 'undefined' && isQRStampingMode && typeof pendingQRConfig !== 'undefined') return pendingQRConfig.wrap || 'flat';
    if (typeof isBatchPlacementMode !== 'undefined' && isBatchPlacementMode && typeof pendingBatchConfig !== 'undefined') return pendingBatchConfig.wrap || 'conformal';
    return 'flat';
}

function _buildGhostGeometry(physW, physH, wrapMode, cylRadiusHint) {
    if (wrapMode === 'cylindrical') {
        const r = Math.max(5, cylRadiusHint || 22);
        const segX = Math.max(12, Math.min(40, Math.round(physW * 1.2)));
        const geom = new THREE.PlaneGeometry(physW, physH, segX, 1);
        const pos = geom.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const theta = x / r;
            const nx = Math.sin(theta) * (r + 0.35);
            const nz = (Math.cos(theta) - 1) * (r + 0.35);
            pos.setXYZ(i, nx, pos.getY(i), nz);
        }
        pos.needsUpdate = true;
        geom.computeVertexNormals();
        return geom;
    }
    return new THREE.PlaneGeometry(physW, physH);
}

function buildStampGhostFromCanvas(canvas, physW, physH, kind) {
    clearStampGhost();
    if (!scene || !canvas) return;
    stampGhostActiveKind = kind;
    stampGhostTex = new THREE.CanvasTexture(canvas);
    stampGhostTex.needsUpdate = true;
    const wrapMode = _getActiveStampWrapMode();
    const geom = _buildGhostGeometry(physW, physH, wrapMode, 22);
    const mat = new THREE.MeshBasicMaterial({
        map: stampGhostTex,
        transparent: true,
        opacity: 0.84,
        side: THREE.DoubleSide,
        depthTest: false
    });
    stampGhostMesh = new THREE.Mesh(geom, mat);
    stampGhostMesh.visible = false;
    stampGhostMesh.renderOrder = 999;
    stampGhostMesh.userData = { physW, physH, wrapMode, cylRadius: 22 };
    scene.add(stampGhostMesh);

    const hud = document.getElementById('stamp-live-hud');
    if (hud) hud.style.display = 'flex';
    updateStampHudLabel();
    if (typeof window.requestRender === 'function') window.requestRender();
}

function updateStampHudLabel() {
    const el = document.getElementById('stamp-live-hud-text');
    if (!el) return;
    let sz = 10, rot = 0;
    if (isTextStampingMode) { sz = pendingTextConfig.size; rot = pendingTextConfig.rotation || 0; }
    else if (isStencilStampingMode) { sz = pendingStencilConfig.size; rot = pendingStencilConfig.rotation || 0; }
    else if (typeof isQRStampingMode !== 'undefined' && isQRStampingMode && typeof pendingQRConfig !== 'undefined') { sz = pendingQRConfig.size; rot = pendingQRConfig.rotation || 0; }
    else if (typeof isBatchPlacementMode !== 'undefined' && isBatchPlacementMode && typeof pendingBatchConfig !== 'undefined') { sz = pendingBatchConfig.size; rot = pendingBatchConfig.rotation || 0; }

    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    if (isTouch && window.innerWidth <= 900) {
        el.textContent = currentLang === 'fr'
            ? `Touchez pour viser • ${sz.toFixed(1)}mm | ${rot}°`
            : `Tap model to aim • ${sz.toFixed(1)}mm | ${rot}°`;
    } else {
        el.textContent = currentLang === 'fr'
            ? `Cliquez sur le modèle • ${sz.toFixed(1)}mm | ${rot}° • Q/E: Pivoter • +/-: Taille • Échap: Annuler`
            : `Click on model to place • ${sz.toFixed(1)}mm | ${rot}° • Q/E: Rotate • +/-: Scale • Esc: Cancel`;
    }
    const confirmBtn = document.getElementById('btn-stamp-confirm-here');
    if (confirmBtn) {
        confirmBtn.style.display = lastStampHit ? 'inline-flex' : 'none';
    }
}

let lastStampHit = null;

function confirmActiveStampAtLastHit() {
    if (!lastStampHit) {
        showToast(currentLang === 'fr' ? "Touchez d'abord le modèle 3D pour positionner l'aperçu." : "Tap the 3D model first to position the preview.");
        return;
    }
    const hit = lastStampHit;
    if (isTextStampingMode) {
        applyTextStampAtHit(hit);
    } else if (isStencilStampingMode) {
        applyStencilStampAtHit(hit);
    } else if (typeof isQRStampingMode !== 'undefined' && isQRStampingMode && typeof applyQRStampAtHit === 'function') {
        applyQRStampAtHit(hit);
    } else if (typeof isBatchPlacementMode !== 'undefined' && isBatchPlacementMode && typeof captureBatchAnchorAtHit === 'function') {
        captureBatchAnchorAtHit(hit);
    }
}

function adjustActiveStampTransform(deltaRotDeg, scaleMult) {
    // Preserve lastStampHit across buildStampGhostFromCanvas() -> clearStampGhost() so 3D ghost stays visible!
    const savedHit = lastStampHit;
    if (isTextStampingMode) {
        pendingTextConfig.rotation = ((pendingTextConfig.rotation || 0) + deltaRotDeg + 360) % 360;
        if (pendingTextConfig.rotation > 180) pendingTextConfig.rotation -= 360;
        pendingTextConfig.size = Math.max(2, Math.min(60, +(pendingTextConfig.size * scaleMult).toFixed(1)));
        const rendered = renderTextToBitmapCanvas(pendingTextConfig);
        buildStampGhostFromCanvas(rendered.previewCanvas, rendered.physW, rendered.physH, 'text');
    } else if (isStencilStampingMode) {
        pendingStencilConfig.rotation = ((pendingStencilConfig.rotation || 0) + deltaRotDeg + 360) % 360;
        if (pendingStencilConfig.rotation > 180) pendingStencilConfig.rotation -= 360;
        pendingStencilConfig.size = Math.max(3, Math.min(60, +(pendingStencilConfig.size * scaleMult).toFixed(1)));
        if (stampGhostMesh) {
            const ratio = stampGhostMesh.userData.physW / Math.max(0.1, stampGhostMesh.userData.physH);
            const nH = pendingStencilConfig.size;
            const nW = nH * ratio;
            const wm = stampGhostMesh.userData.wrapMode || 'conformal';
            const cr = stampGhostMesh.userData.cylRadius || 22;
            stampGhostMesh.geometry.dispose();
            stampGhostMesh.geometry = _buildGhostGeometry(nW, nH, wm, cr);
            stampGhostMesh.userData = { physW: nW, physH: nH, wrapMode: wm, cylRadius: cr };
        }
        updateStampHudLabel();
    } else if (typeof isQRStampingMode !== 'undefined' && isQRStampingMode && typeof pendingQRConfig !== 'undefined') {
        pendingQRConfig.rotation = ((pendingQRConfig.rotation || 0) + deltaRotDeg + 360) % 360;
        if (pendingQRConfig.rotation > 180) pendingQRConfig.rotation -= 360;
        pendingQRConfig.size = Math.max(8, Math.min(80, +(pendingQRConfig.size * scaleMult).toFixed(1)));
        if (stampGhostMesh) {
            stampGhostMesh.geometry.dispose();
            stampGhostMesh.geometry = _buildGhostGeometry(pendingQRConfig.size, pendingQRConfig.size, 'flat', 22);
            stampGhostMesh.userData = { physW: pendingQRConfig.size, physH: pendingQRConfig.size, wrapMode: 'flat', cylRadius: 22 };
        }
        updateStampHudLabel();
    } else if (typeof isBatchPlacementMode !== 'undefined' && isBatchPlacementMode && typeof pendingBatchConfig !== 'undefined') {
        pendingBatchConfig.rotation = ((pendingBatchConfig.rotation || 0) + deltaRotDeg + 360) % 360;
        if (pendingBatchConfig.rotation > 180) pendingBatchConfig.rotation -= 360;
        pendingBatchConfig.size = Math.max(2, Math.min(50, +(pendingBatchConfig.size * scaleMult).toFixed(1)));
        const rendered = renderTextToBitmapCanvas({ ...pendingBatchConfig, text: pendingBatchConfig.sampleName || 'SAMPLE' });
        buildStampGhostFromCanvas(rendered.previewCanvas, rendered.physW, rendered.physH, 'batch');
    }
    // Restore and reposition 3D ghost immediately without needing mouse wiggle!
    if (savedHit) {
        lastStampHit = savedHit;
        updateStampGhostAtHit(savedHit);
    }
}

function computeStampBasis(hit, rotationDeg = 0) {
    const N = (hit.face ? hit.face.normal.clone() : new THREE.Vector3(0, 0, 1)).normalize();
    const invMat = new THREE.Matrix4().copy(currentMesh.matrixWorld).invert();

    // Backface Guard (DoubleSide meshes): flip N toward the viewer so stamps never extrude inward or invert!
    if (camera && hit.point) {
        const hitLocal = hit.point.clone().applyMatrix4(invMat);
        const camLocal = camera.position.clone().applyMatrix4(invMat);
        if (camLocal.sub(hitLocal).dot(N) < 0) {
            N.negate();
        }
    }

    const camRightLocal = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).transformDirection(invMat);
    let T = camRightLocal.clone().addScaledVector(N, -camRightLocal.dot(N));
    if (T.lengthSq() < 0.001) {
        const camUpLocal = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).transformDirection(invMat);
        T = new THREE.Vector3().crossVectors(camUpLocal, N);
    }
    T.normalize();
    let B = new THREE.Vector3().crossVectors(N, T).normalize();

    // Apply user rotation around surface normal N
    if (rotationDeg) {
        const rad = (rotationDeg * Math.PI) / 180;
        const cosA = Math.cos(rad), sinA = Math.sin(rad);
        const rT = T.clone().multiplyScalar(cosA).addScaledVector(B, sinA).normalize();
        const rB = B.clone().multiplyScalar(cosA).addScaledVector(T, -sinA).normalize();
        T = rT;
        B = rB;
    }
    return { T, B, N };
}

function updateStampGhostAtHit(hit) {
    if (!stampGhostMesh || !currentMesh) return;
    if (!hit || !hit.face) {
        stampGhostMesh.visible = false;
        if (typeof window.requestRender === 'function') window.requestRender();
        return;
    }
    lastStampHit = hit;
    let rotDeg = 0;
    if (isTextStampingMode) rotDeg = pendingTextConfig.rotation || 0;
    else if (isStencilStampingMode) rotDeg = pendingStencilConfig.rotation || 0;
    else if (typeof isQRStampingMode !== 'undefined' && isQRStampingMode && typeof pendingQRConfig !== 'undefined') rotDeg = pendingQRConfig.rotation || 0;
    else if (typeof isBatchPlacementMode !== 'undefined' && isBatchPlacementMode && typeof pendingBatchConfig !== 'undefined') rotDeg = pendingBatchConfig.rotation || 0;

    const { T, B, N } = computeStampBasis(hit, rotDeg);

    // If cylindrical wrap is active, curve the live ghost to match the detected cylinder radius!
    if (stampGhostMesh.userData && stampGhostMesh.userData.wrapMode === 'cylindrical') {
        const hitLoc = currentMesh.worldToLocal(hit.point.clone());
        const cyl = detectCylinderInfoForHit(hitLoc, N, stampGhostMesh.userData.physH || 10);
        if (Math.abs((stampGhostMesh.userData.cylRadius || 22) - cyl.radius) > 1.5) {
            stampGhostMesh.geometry.dispose();
            stampGhostMesh.geometry = _buildGhostGeometry(stampGhostMesh.userData.physW, stampGhostMesh.userData.physH, 'cylindrical', cyl.radius);
            stampGhostMesh.userData.cylRadius = cyl.radius;
        }
    }

    const basisMat = new THREE.Matrix4().makeBasis(T, B, N);
    stampGhostMesh.quaternion.setFromRotationMatrix(basisMat);
    stampGhostMesh.position.copy(hit.point).addScaledVector(N, 0.35);
    stampGhostMesh.visible = true;
    const confirmBtn = document.getElementById('btn-stamp-confirm-here');
    if (confirmBtn) confirmBtn.style.display = 'inline-flex';
    if (typeof window.requestRender === 'function') window.requestRender();
}

// ==========================================
// 🧱 CORE WATERTIGHT STAMP ENGINE v5.0 (EMBOSS / 0mm FLUSH PEI INLAY / SURFACE PAINT / SDF-SAFE ENGRAVE)
// T-junction-free watertight greedy meshing, inward radial BVH Cylindrical 360° wrap (X/Y/Z auto-axis),
// shared base-mesh Conformal grid for Multi-Color SVG, anti-bleed thin-wall protection, & Per-Slot Lock respect!
// ==========================================
function detectCylinderInfoForHit(hitLocalPoint, N, physH) {
    const geom = currentMesh.geometry;
    if (!geom.boundingBox) geom.computeBoundingBox();
    const box = geom.boundingBox;
    const sz = new THREE.Vector3();
    box.getSize(sz);

    // Choose cylinder axis perpendicular to surface normal N (prefer Y for upright mugs/vases when valid)
    const candidates = [
        { axis: 'y', span: sz.y, dot: Math.abs(N.y) },
        { axis: 'z', span: sz.z, dot: Math.abs(N.z) },
        { axis: 'x', span: sz.x, dot: Math.abs(N.x) }
    ].filter(c => c.dot < 0.55);

    let axis = 'y';
    if (candidates.length > 0) {
        const yCand = candidates.find(c => c.axis === 'y');
        if (yCand && yCand.span >= Math.max(sz.x, sz.z) * 0.45) {
            axis = 'y';
        } else {
            candidates.sort((a, b) => b.span - a.span);
            axis = candidates[0].axis;
        }
    }

    // Map (uIdx, vIdx, axisIdx) so u & v are the 2 radial coordinates perpendicular to the cylinder axis
    const axisIdx = axis === 'x' ? 0 : (axis === 'y' ? 1 : 2);
    const uIdx = axis === 'y' ? 0 : (axis === 'x' ? 1 : 0);
    const vIdx = axis === 'y' ? 2 : (axis === 'x' ? 2 : 1);
    const hitAxisCoord = axisIdx === 0 ? hitLocalPoint.x : (axisIdx === 1 ? hitLocalPoint.y : hitLocalPoint.z);
    const hitU = uIdx === 0 ? hitLocalPoint.x : (uIdx === 1 ? hitLocalPoint.y : hitLocalPoint.z);
    const hitV = vIdx === 0 ? hitLocalPoint.x : (vIdx === 1 ? hitLocalPoint.y : hitLocalPoint.z);

    // Estimate core cylinder center from a trimmed slice around hitAxisCoord (ignores mug handles/arms!)
    const gPos = geom.attributes.position.array;
    const bandH = Math.max(2.0, (physH || 10) * 0.35);
    const us = [], vs = [];
    const step = Math.max(3, Math.floor((gPos.length / 3) / 1800) * 3);
    for (let i = 0; i < gPos.length; i += step) {
        if (Math.abs(gPos[i + axisIdx] - hitAxisCoord) <= bandH) {
            us.push(gPos[i + uIdx]);
            vs.push(gPos[i + vIdx]);
        }
    }
    let centerU, centerV;
    if (us.length >= 16) {
        us.sort((a, b) => a - b);
        vs.sort((a, b) => a - b);
        const lo = Math.floor(us.length * 0.10);
        const hi = Math.max(lo + 1, Math.floor(us.length * 0.90) - 1);
        centerU = (us[lo] + us[hi]) * 0.5;
        centerV = (vs[lo] + vs[hi]) * 0.5;
    } else {
        const minArr = [box.min.x, box.min.y, box.min.z];
        const maxArr = [box.max.x, box.max.y, box.max.z];
        centerU = (minArr[uIdx] + maxArr[uIdx]) * 0.5;
        centerV = (minArr[vIdx] + maxArr[vIdx]) * 0.5;
    }

    const ru = hitU - centerU;
    const rv = hitV - centerV;
    const radius = Math.max(4.0, Math.hypot(ru, rv));
    const angle0 = Math.atan2(ru, rv);
    return { axis, axisIdx, uIdx, vIdx, centerU, centerV, hitAxisCoord, radius, angle0 };
}

function precomputeStampSurfaceGrid(W, H, physW, physH, hitLocalPoint, T, B, N, wrapMode, rotationDeg) {
    const gridN = (W + 1) * (H + 1);
    const surfOffsets = new Float32Array(gridN);
    const surfNorms = new Float32Array(gridN * 3);
    const surfPoints = (wrapMode === 'cylindrical') ? new Float32Array(gridN * 3) : null;
    for (let i = 0; i < gridN; i++) {
        surfNorms[i * 3] = N.x; surfNorms[i * 3 + 1] = N.y; surfNorms[i * 3 + 2] = N.z;
    }
    const validCorner = new Uint8Array(gridN);
    validCorner.fill(1);
    const cylInfo = (wrapMode === 'cylindrical') ? detectCylinderInfoForHit(hitLocalPoint, N, physH) : null;

    if (wrapMode === 'cylindrical' && cylInfo) {
        // Inward radial BVH raycast so tapered tumblers, vases, and ovals hug the real surface seamlessly!
        const geom = currentMesh.geometry;
        const hasBVH = !!(geom.boundsTree && typeof geom.boundsTree.raycastFirst === 'function');
        const bvhRay = hasBVH ? new THREE.Ray() : null;
        const fallbackRay = !hasBVH ? new THREE.Raycaster() : null;
        if (fallbackRay) fallbackRay.firstHitOnly = true;

        const rotRad = ((rotationDeg || 0) * Math.PI) / 180;
        const cosR = Math.cos(rotRad), sinR = Math.sin(rotRad);
        const startR = cylInfo.radius * 1.45 + 6.0;
        const maxRadialDelta = Math.max(3.5, cylInfo.radius * 0.45);
        const axPos = [0, 0, 0];
        const radDir = [0, 0, 0];
        const tmpOrig = new THREE.Vector3();
        const tmpDir = new THREE.Vector3();

        for (let gy = 0; gy <= H; gy++) {
            for (let gx = 0; gx <= W; gx++) {
                const idx = gy * (W + 1) + gx;
                const lx = (gx / W - 0.5) * physW;
                const ly = (0.5 - gy / H) * physH;
                const rx = lx * cosR - ly * sinR;
                const ry = lx * sinR + ly * cosR;
                const theta = cylInfo.angle0 + (rx / cylInfo.radius);
                const sinT = Math.sin(theta), cosT = Math.cos(theta);

                axPos[cylInfo.axisIdx] = cylInfo.hitAxisCoord + ry;
                axPos[cylInfo.uIdx] = cylInfo.centerU;
                axPos[cylInfo.vIdx] = cylInfo.centerV;

                radDir[cylInfo.axisIdx] = 0;
                radDir[cylInfo.uIdx] = sinT;
                radDir[cylInfo.vIdx] = cosT;

                let hitR = cylInfo.radius;
                let nx = radDir[0], ny = radDir[1], nz = radDir[2];
                let ok = false;

                tmpOrig.set(axPos[0] + radDir[0] * startR, axPos[1] + radDir[1] * startR, axPos[2] + radDir[2] * startR);
                tmpDir.set(-radDir[0], -radDir[1], -radDir[2]);

                let h = null;
                if (typeof bvhRaycastFirstLocal === 'function') {
                    h = bvhRaycastFirstLocal(geom, tmpOrig, tmpDir, 0, startR * 2.2);
                } else if (hasBVH) {
                    bvhRay.origin.copy(tmpOrig);
                    bvhRay.direction.copy(tmpDir);
                    h = geom.boundsTree.raycastFirst(bvhRay, THREE.DoubleSide);
                } else {
                    const wOrig = tmpOrig.clone().applyMatrix4(currentMesh.matrixWorld);
                    const wDir = tmpDir.clone().transformDirection(currentMesh.matrixWorld).normalize();
                    fallbackRay.set(wOrig, wDir);
                    const hits = fallbackRay.intersectObject(currentMesh);
                    if (hits.length > 0) {
                        h = {
                            point: currentMesh.worldToLocal(hits[0].point.clone()),
                            face: hits[0].face
                        };
                    }
                }

                if (h && h.point) {
                    const du = (cylInfo.uIdx === 0 ? h.point.x : (cylInfo.uIdx === 1 ? h.point.y : h.point.z)) - cylInfo.centerU;
                    const dv = (cylInfo.vIdx === 0 ? h.point.x : (cylInfo.vIdx === 1 ? h.point.y : h.point.z)) - cylInfo.centerV;
                    const measuredR = Math.hypot(du, dv);
                    if (Math.abs(measuredR - cylInfo.radius) <= maxRadialDelta) {
                        hitR = measuredR;
                        ok = true;
                        if (h.face && h.face.normal) {
                            let hnx = h.face.normal.x, hny = h.face.normal.y, hnz = h.face.normal.z;
                            if (hnx * radDir[0] + hny * radDir[1] + hnz * radDir[2] < 0) {
                                hnx = -hnx; hny = -hny; hnz = -hnz;
                            }
                            const bx = hnx * 0.65 + radDir[0] * 0.35;
                            const by = hny * 0.65 + radDir[1] * 0.35;
                            const bz = hnz * 0.65 + radDir[2] * 0.35;
                            const bl = Math.hypot(bx, by, bz) || 1;
                            nx = bx / bl; ny = by / bl; nz = bz / bl;
                        }
                    }
                }

                surfOffsets[idx] = hitR - cylInfo.radius;
                surfPoints[idx * 3] = axPos[0] + radDir[0] * hitR;
                surfPoints[idx * 3 + 1] = axPos[1] + radDir[1] * hitR;
                surfPoints[idx * 3 + 2] = axPos[2] + radDir[2] * hitR;
                surfNorms[idx * 3] = nx;
                surfNorms[idx * 3 + 1] = ny;
                surfNorms[idx * 3 + 2] = nz;
                validCorner[idx] = ok ? 1 : 0;
            }
        }

        // Fill isolated radial misses cleanly using smooth nominal radius so closed logos never crack
        let validCount = 0;
        for (let i = 0; i < gridN; i++) if (validCorner[i]) validCount++;
        if (validCount < gridN * 0.15) {
            validCorner.fill(1);
            surfOffsets.fill(0);
        }
        return { surfOffsets, surfNorms, surfPoints, validCorner, cylInfo };
    }

    if (wrapMode === 'conformal') {
        const geom = currentMesh.geometry;
        const hasBVH = !!(geom.boundsTree && typeof geom.boundsTree.raycastFirst === 'function');
        const bvhRay = hasBVH ? new THREE.Ray() : null;
        const localRay = !hasBVH ? new THREE.Raycaster() : null;
        if (localRay) localRay.firstHitOnly = true;

        const tmpOrigin = new THREE.Vector3();
        const rayDirLocal = N.clone().negate();
        const rayDirWorld = !hasBVH ? rayDirLocal.clone().transformDirection(currentMesh.matrixWorld).normalize() : null;
        const probeDist = Math.max(physW, physH) * 0.45 + 4.0;
        const maxJumpFromHit = Math.max(2.5, Math.max(physW, physH) * 0.45);

        for (let gy = 0; gy <= H; gy++) {
            for (let gx = 0; gx <= W; gx++) {
                const idx = gy * (W + 1) + gx;
                const lx = (gx / W - 0.5) * physW;
                const ly = (0.5 - gy / H) * physH;
                tmpOrigin.copy(hitLocalPoint).addScaledVector(T, lx).addScaledVector(B, ly).addScaledVector(N, probeDist);

                let hPt = null, hFaceNorm = null;
                if (typeof bvhRaycastFirstLocal === 'function') {
                    const hitBVH = bvhRaycastFirstLocal(geom, tmpOrigin, rayDirLocal, 0, probeDist * 2.5);
                    if (hitBVH) {
                        hPt = hitBVH.point;
                        hFaceNorm = hitBVH.face ? hitBVH.face.normal : null;
                    }
                } else if (hasBVH) {
                    bvhRay.origin.copy(tmpOrigin);
                    bvhRay.direction.copy(rayDirLocal);
                    const hitBVH = geom.boundsTree.raycastFirst(bvhRay, THREE.DoubleSide);
                    if (hitBVH) {
                        hPt = hitBVH.point;
                        hFaceNorm = hitBVH.face ? hitBVH.face.normal : null;
                    }
                } else {
                    const worldOrig = tmpOrigin.clone().applyMatrix4(currentMesh.matrixWorld);
                    localRay.set(worldOrig, rayDirWorld);
                    const hits = localRay.intersectObject(currentMesh);
                    if (hits.length > 0) {
                        hPt = currentMesh.worldToLocal(hits[0].point.clone());
                        hFaceNorm = hits[0].face ? hits[0].face.normal : null;
                    }
                }

                if (hPt) {
                    const relZ = (hPt.x - hitLocalPoint.x) * N.x + (hPt.y - hitLocalPoint.y) * N.y + (hPt.z - hitLocalPoint.z) * N.z;
                    let hnx = hFaceNorm ? hFaceNorm.x : N.x;
                    let hny = hFaceNorm ? hFaceNorm.y : N.y;
                    let hnz = hFaceNorm ? hFaceNorm.z : N.z;
                    let nDot = hnx * N.x + hny * N.y + hnz * N.z;
                    // On DoubleSide meshes, flip hit normal toward N if backface hit is on same front surface
                    if (nDot < -0.30) {
                        hnx = -hnx; hny = -hny; hnz = -hnz; nDot = -nDot;
                    }
                    if (Math.abs(relZ) <= maxJumpFromHit && nDot >= 0.30) {
                        surfOffsets[idx] = relZ;
                        const bx = hnx * 0.65 + N.x * 0.35;
                        const by = hny * 0.65 + N.y * 0.35;
                        const bz = hnz * 0.65 + N.z * 0.35;
                        const bLen = Math.hypot(bx, by, bz) || 1;
                        surfNorms[idx * 3] = bx / bLen;
                        surfNorms[idx * 3 + 1] = by / bLen;
                        surfNorms[idx * 3 + 2] = bz / bLen;
                        validCorner[idx] = 1;
                    } else {
                        surfOffsets[idx] = 0;
                        validCorner[idx] = 0;
                    }
                } else {
                    surfOffsets[idx] = 0;
                    validCorner[idx] = 0;
                }
            }
        }

        const smoothed = new Float32Array(surfOffsets);
        for (let gy = 1; gy < H; gy++) {
            for (let gx = 1; gx < W; gx++) {
                const idx = gy * (W + 1) + gx;
                if (!validCorner[idx]) continue;
                let sum = surfOffsets[idx] * 2, wt = 2;
                const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
                for (let d = 0; d < 4; d++) {
                    const ni = (gy + dirs[d][1]) * (W + 1) + (gx + dirs[d][0]);
                    if (validCorner[ni] && Math.abs(surfOffsets[ni] - surfOffsets[idx]) < 0.9) {
                        sum += surfOffsets[ni];
                        wt += 1;
                    }
                }
                smoothed[idx] = sum / wt;
            }
        }
        surfOffsets.set(smoothed);
    }

    return { surfOffsets, surfNorms, surfPoints, validCorner, cylInfo };
}

function applyBinaryMaskStampToSurface(maskBits, W, H, physW, physH, opts, hit, successToast) {
    const mode = opts.mode || 'emboss'; // 'emboss' | 'inlay' | 'surface' | 'paint' | 'engrave'
    const rawSlot = (opts.slot !== undefined && !isNaN(parseInt(opts.slot, 10))) ? parseInt(opts.slot, 10) : activeSlotIndex;
    const targetSlot = Math.max(0, Math.min(filamentSlots.length - 1, rawSlot));
    const depthMm = Math.max(0.2, Math.min(4.0, parseFloat(opts.depth) || 1.2));
    const rotationDeg = parseFloat(opts.rotation) || 0;
    const wrapMode = opts.wrap || 'conformal'; // 'flat' | 'conformal' | 'cylindrical'
    const skipHistoryCommit = !!opts.skipHistoryCommit;
    const suppressToast = !!opts.suppressToast;
    const fastBatch = !!opts.fastBatch; // Returns { positions, colors } without rebuilding scene/BVH/topology!

    if (!fastBatch && typeof _clearActiveOverlaysForPaint === 'function') {
        _clearActiveOverlaysForPaint();
    }

    const hitLocalPoint = currentMesh.worldToLocal(hit.point.clone());
    const { T, B, N } = computeStampBasis(hit, rotationDeg);
    const isSolid = (px, py) => (px >= 0 && px < W && py >= 0 && py < H) && maskBits[py * W + px] === 1;

    // ---------------------------------------------------------
    // MODE A: 'surface' / 'paint' / 'engrave' -> Rivara Local Refinement + Paint / SDF-Safe Welded Carve
    // Supports Flat, Conformal, AND Cylindrical 360° wrap + Anti-Bleed Thin-Wall Protection!
    // ---------------------------------------------------------
    if (mode === 'surface' || mode === 'paint' || mode === 'engrave') {
        const cylInfoA = (wrapMode === 'cylindrical') ? detectCylinderInfoForHit(hitLocalPoint, N, physH) : null;
        const stampRad = (wrapMode === 'cylindrical' && cylInfoA)
            ? Math.max(Math.hypot(physW * 0.5, physH * 0.5) * 1.18, cylInfoA.radius * 1.4)
            : Math.hypot(physW * 0.5, physH * 0.5) * 1.12;
        const rotRadA = (rotationDeg * Math.PI) / 180;
        const cosRA = Math.cos(rotRadA), sinRA = Math.sin(rotRadA);

        let didSubdivide = false;
        if (!fastBatch && spatialGrid) {
            const targetEdge = Math.max(0.24, Math.min(physW, physH) * 0.045, 0.32);
            const maxESq = targetEdge * targetEdge;
            for (let pass = 0; pass < 4; pass++) {
                const curPos = currentMesh.geometry.attributes.position.array;
                const faceCount = (curPos.length / 9) | 0;
                if (faceCount > 240000) break;
                const toSplit = new Set();
                spatialGrid.querySphere(hitLocalPoint.x, hitLocalPoint.y, hitLocalPoint.z, stampRad, (f) => {
                    if (typeof canPaintFace === 'function' && !canPaintFace(f)) return;
                    const f3 = f * 3;
                    if (wrapMode !== 'cylindrical' && meshTopology && meshTopology.faceNormals) {
                        const dot = meshTopology.faceNormals[f3] * N.x + meshTopology.faceNormals[f3 + 1] * N.y + meshTopology.faceNormals[f3 + 2] * N.z;
                        if (dot < 0.30) return;
                    }
                    const p = f * 9;
                    const e0 = (curPos[p + 3] - curPos[p]) ** 2 + (curPos[p + 4] - curPos[p + 1]) ** 2 + (curPos[p + 5] - curPos[p + 2]) ** 2;
                    const e1 = (curPos[p + 6] - curPos[p + 3]) ** 2 + (curPos[p + 7] - curPos[p + 4]) ** 2 + (curPos[p + 8] - curPos[p + 5]) ** 2;
                    const e2 = (curPos[p] - curPos[p + 6]) ** 2 + (curPos[p + 1] - curPos[p + 7]) ** 2 + (curPos[p + 2] - curPos[p + 8]) ** 2;
                    if (e0 > maxESq || e1 > maxESq || e2 > maxESq) toSplit.add(f);
                });
                if (toSplit.size === 0 || !subdivideFacesLocal(toSplit, 1, true)) break;
                didSubdivide = true;
            }
        }

        const geom = currentMesh.geometry;
        const posAttr = geom.attributes.position;
        const pos = fastBatch ? new Float32Array(posAttr.array) : posAttr.array;
        const outColors = fastBatch ? new Uint8Array(triangleColors) : triangleColors;
        const faceCount = (pos.length / 9) | 0;
        if (!meshTopology || meshTopology.faceCount !== faceCount) {
            meshTopology = buildMeshTopology(geom);
        }

        // Compute SDF wall thickness once for thin-wall-safe engraving & anti-bleed
        if ((mode === 'engrave' || wrapMode !== 'cylindrical') && (!wallThicknessScores || wallThicknessScores.length !== faceCount) && typeof computeFastBVHAmbientOcclusion === 'function') {
            computeFastBVHAmbientOcclusion(6);
        }

        const fn = meshTopology.faceNormals;
        const engravedVidDepth = new Map();
        let paintedFaces = 0;
        const hitThickness = (wallThicknessScores && hit.faceIndex >= 0 && hit.faceIndex < wallThicknessScores.length && wallThicknessScores[hit.faceIndex] < 900)
            ? wallThicknessScores[hit.faceIndex] : 999;
        const maxDepthOff = (wrapMode === 'flat')
            ? Math.min(1.6, Math.max(0.5, hitThickness * 0.45))
            : Math.min(3.2, Math.max(1.2, Math.min(Math.max(physW, physH) * 0.22 + 1.0, hitThickness * 0.48)));

        const evalPointInMask = (vx, vy, vz) => {
            if (wrapMode === 'cylindrical' && cylInfoA) {
                const vArr = [vx, vy, vz];
                const du = vArr[cylInfoA.uIdx] - cylInfoA.centerU;
                const dv = vArr[cylInfoA.vIdx] - cylInfoA.centerV;
                const r = Math.hypot(du, dv);
                if (Math.abs(r - cylInfoA.radius) > Math.max(3.5, cylInfoA.radius * 0.45)) return false;
                let dTheta = Math.atan2(du, dv) - cylInfoA.angle0;
                while (dTheta > Math.PI) dTheta -= Math.PI * 2;
                while (dTheta < -Math.PI) dTheta += Math.PI * 2;
                const rx = dTheta * cylInfoA.radius;
                const ry = vArr[cylInfoA.axisIdx] - cylInfoA.hitAxisCoord;
                // Inverse rotate by -rotationDeg
                const lx = rx * cosRA + ry * sinRA;
                const ly = -rx * sinRA + ry * cosRA;
                const px = Math.floor((lx / physW + 0.5) * W);
                const py = Math.floor((0.5 - ly / physH) * H);
                return isSolid(px, py);
            }
            const dx = vx - hitLocalPoint.x;
            const dy = vy - hitLocalPoint.y;
            const dz = vz - hitLocalPoint.z;
            const depthOff = Math.abs(dx * N.x + dy * N.y + dz * N.z);
            if (depthOff > maxDepthOff) return false;
            const lx = dx * T.x + dy * T.y + dz * T.z;
            const ly = dx * B.x + dy * B.y + dz * B.z;
            const px = Math.floor((lx / physW + 0.5) * W);
            const py = Math.floor((0.5 - ly / physH) * H);
            return isSolid(px, py);
        };

        const queryCenter = (wrapMode === 'cylindrical' && cylInfoA)
            ? new THREE.Vector3(
                cylInfoA.axisIdx === 0 ? cylInfoA.hitAxisCoord : cylInfoA.centerU,
                cylInfoA.axisIdx === 1 ? cylInfoA.hitAxisCoord : (cylInfoA.uIdx === 1 ? cylInfoA.centerU : cylInfoA.centerV),
                cylInfoA.axisIdx === 2 ? cylInfoA.hitAxisCoord : cylInfoA.centerV
            ) : hitLocalPoint;

        spatialGrid.querySphere(queryCenter.x, queryCenter.y, queryCenter.z, stampRad, (f) => {
            if (!fastBatch && typeof canPaintFace === 'function' && !canPaintFace(f)) return;
            const f3 = f * 3;
            const p = f * 9;
            const cx = (pos[p] + pos[p + 3] + pos[p + 6]) * 0.3333333333;
            const cy = (pos[p + 1] + pos[p + 4] + pos[p + 7]) * 0.3333333333;
            const cz = (pos[p + 2] + pos[p + 5] + pos[p + 8]) * 0.3333333333;

            if (wrapMode === 'cylindrical' && cylInfoA) {
                const cArr = [cx, cy, cz];
                const du = cArr[cylInfoA.uIdx] - cylInfoA.centerU;
                const dv = cArr[cylInfoA.vIdx] - cylInfoA.centerV;
                const rLen = Math.hypot(du, dv) || 1;
                const rDot = (fn[f3 + cylInfoA.uIdx] * du + fn[f3 + cylInfoA.vIdx] * dv) / rLen;
                if (rDot < 0.25) return;
            } else {
                const dot = fn[f3] * N.x + fn[f3 + 1] * N.y + fn[f3 + 2] * N.z;
                if (dot < 0.35) return;
            }

            const votes = (evalPointInMask(cx, cy, cz) ? 2 : 0)
                + (evalPointInMask(pos[p], pos[p + 1], pos[p + 2]) ? 1 : 0)
                + (evalPointInMask(pos[p + 3], pos[p + 4], pos[p + 5]) ? 1 : 0)
                + (evalPointInMask(pos[p + 6], pos[p + 7], pos[p + 8]) ? 1 : 0);

            if (votes >= 2) {
                outColors[f] = targetSlot;
                paintedFaces++;
                if (mode === 'engrave' && meshTopology.vertIds) {
                    let localSafe = depthMm;
                    if (wallThicknessScores && f < wallThicknessScores.length && wallThicknessScores[f] < 900) {
                        localSafe = Math.min(depthMm, Math.max(0.12, wallThicknessScores[f] * 0.35));
                    }
                    const carveNx = (wrapMode === 'cylindrical') ? fn[f3] : N.x;
                    const carveNy = (wrapMode === 'cylindrical') ? fn[f3 + 1] : N.y;
                    const carveNz = (wrapMode === 'cylindrical') ? fn[f3 + 2] : N.z;
                    for (let k = 0; k < 3; k++) {
                        const vid = meshTopology.vertIds[f * 3 + k];
                        const prev = engravedVidDepth.get(vid);
                        if (!prev) {
                            engravedVidDepth.set(vid, { safe: localSafe, nx: carveNx, ny: carveNy, nz: carveNz, cnt: 1 });
                        } else {
                            if (localSafe < prev.safe) prev.safe = localSafe;
                            prev.nx += carveNx; prev.ny += carveNy; prev.nz += carveNz; prev.cnt++;
                        }
                    }
                }
            }
        });

        if (mode === 'engrave' && engravedVidDepth.size > 0 && meshTopology.weldedVertIndices) {
            geom.computeBoundingBox();
            const bSize = new THREE.Vector3();
            geom.boundingBox.getSize(bSize);
            const globalCap = Math.min(depthMm, Math.max(0.35, Math.min(bSize.x, bSize.y, bSize.z) * 0.22));
            for (const [vid, info] of engravedVidDepth.entries()) {
                const safeDepth = Math.min(globalCap, info.safe);
                const nl = Math.hypot(info.nx, info.ny, info.nz) || 1;
                const copies = meshTopology.weldedVertIndices[vid];
                const dx = -(info.nx / nl) * safeDepth;
                const dy = -(info.ny / nl) * safeDepth;
                const dz = -(info.nz / nl) * safeDepth;
                for (let c = 0; c < copies.length; c++) {
                    const vi = copies[c] * 3;
                    pos[vi] += dx; pos[vi + 1] += dy; pos[vi + 2] += dz;
                }
            }
            if (!fastBatch) {
                posAttr.needsUpdate = true;
                geom.computeVertexNormals();
                geom.computeBoundingBox();
                geom.computeBoundingSphere();
                if (geom.disposeBoundsTree) geom.disposeBoundsTree();
                if (geom.computeBoundsTree) geom.computeBoundsTree();
                spatialGrid = new SpatialGrid(geom, 32);
                meshTopology = buildMeshTopology(geom);
                aoScores = null;
                wallThicknessScores = null;
                currentGeoGen++;
                if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
            }
        }

        if (fastBatch) {
            return { ok: paintedFaces > 0, positions: pos, colors: outColors };
        }

        if (didSubdivide || mode === 'engrave') precomputeGeometryMetrics(geom);

        if (paintedFaces === 0) {
            if (didSubdivide) {
                updateMeshVisualColors();
                if (!skipHistoryCommit) commitHistory(true);
            }
            if (!suppressToast) showToast(currentLang === 'fr' ? "Zone trop petite, verrouillée ou hors surface pour imprimer ce motif." : "Area too small, locked, or off-surface to stamp motif.");
            return false;
        }
        updateMeshVisualColors();
        if (!skipHistoryCommit) commitHistory(true);
        if (!suppressToast && successToast) showToast(successToast);
        return true;
    }

    // ---------------------------------------------------------
    // MODE B: 'emboss' (+depthMm raised) OR 'inlay' (0mm Flush PEI Inlay — ZERO Z-Fighting!)
    // 100% MANIFOLD, ZERO T-JUNCTIONS, ZERO INTERNAL WALLS!
    // ---------------------------------------------------------
    const isInlay = (mode === 'inlay');
    const extrudeZ = (typeof opts.exactExtrudeZ === 'number')
        ? opts.exactExtrudeZ
        : (isInlay ? 0.015 : depthMm);

    // Clamp baseEmbedZ by local SDF wall thickness so Flush Inlay NEVER pokes out the back of a thin keychain/coin!
    let wallClampEmbed = 0.80;
    if (wallThicknessScores && hit.faceIndex >= 0 && hit.faceIndex < wallThicknessScores.length && wallThicknessScores[hit.faceIndex] < 900) {
        wallClampEmbed = Math.max(0.15, Math.min(0.80, wallThicknessScores[hit.faceIndex] * 0.42));
    }
    const baseEmbedZ = (typeof opts.exactBaseZ === 'number')
        ? opts.exactBaseZ
        : (isInlay ? -Math.min(wallClampEmbed, Math.max(0.25, depthMm * 0.55)) : -Math.min(0.18, wallClampEmbed));

    // 1. Sample (or reuse precomputed) surface depth & local normal grid safely (flat / conformal / cylindrical)
    const surfData = opts.precomputedSurface || precomputeStampSurfaceGrid(W, H, physW, physH, hitLocalPoint, T, B, N, wrapMode, rotationDeg);
    const { surfOffsets, surfNorms, surfPoints, validCorner, cylInfo } = surfData;

    // Resolution-independent slope guard (fixes narrow text clipping on curved models!)
    const cellMm = Math.max(physW / Math.max(1, W), physH / Math.max(1, H));
    const maxCellSlope = Math.max(0.95, cellMm * 2.8);
    const effSolid = new Uint8Array(W * H);
    let anyValidSolid = false;
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            if (!isSolid(x, y)) continue;
            if (wrapMode === 'conformal') {
                const c00 = y * (W + 1) + x;
                const c10 = c00 + 1;
                const c01 = c00 + (W + 1);
                const c11 = c01 + 1;
                if (!validCorner[c00] || !validCorner[c10] || !validCorner[c01] || !validCorner[c11]) continue;
                const zMin = Math.min(surfOffsets[c00], surfOffsets[c10], surfOffsets[c01], surfOffsets[c11]);
                const zMax = Math.max(surfOffsets[c00], surfOffsets[c10], surfOffsets[c01], surfOffsets[c11]);
                if (zMax - zMin > maxCellSlope) continue;
            }
            effSolid[y * W + x] = 1;
            anyValidSolid = true;
        }
    }

    const useFlatFallback = (wrapMode === 'conformal' && !anyValidSolid);
    if (useFlatFallback) {
        for (let i = 0; i < W * H; i++) effSolid[i] = maskBits[i];
    }
    const isEffSolid = (px, py) => (px >= 0 && px < W && py >= 0 && py < H) && effSolid[py * W + px] === 1;

    const getLocal3D = (px, py, pz) => {
        const cx = Math.max(0, Math.min(W, Math.round(px)));
        const cy = Math.max(0, Math.min(H, Math.round(py)));
        const lx = (px / W - 0.5) * physW;
        const ly = (0.5 - py / H) * physH;

        if (wrapMode === 'cylindrical' && cylInfo) {
            if (surfPoints) {
                const idx = cy * (W + 1) + cx;
                const p3 = idx * 3;
                const nx = surfNorms[p3], ny = surfNorms[p3 + 1], nz = surfNorms[p3 + 2];
                return new THREE.Vector3(
                    surfPoints[p3] + nx * pz,
                    surfPoints[p3 + 1] + ny * pz,
                    surfPoints[p3 + 2] + nz * pz
                );
            }
            const rotRad = (rotationDeg * Math.PI) / 180;
            const rx = lx * Math.cos(rotRad) - ly * Math.sin(rotRad);
            const ry = lx * Math.sin(rotRad) + ly * Math.cos(rotRad);
            const theta = cylInfo.angle0 + (rx / cylInfo.radius);
            const r = cylInfo.radius + pz;
            const out = [0, 0, 0];
            out[cylInfo.axisIdx] = cylInfo.hitAxisCoord + ry;
            out[cylInfo.uIdx] = cylInfo.centerU + Math.sin(theta) * r;
            out[cylInfo.vIdx] = cylInfo.centerV + Math.cos(theta) * r;
            return new THREE.Vector3(out[0], out[1], out[2]);
        }

        if (wrapMode === 'flat' || useFlatFallback) {
            return new THREE.Vector3()
                .copy(hitLocalPoint)
                .addScaledVector(T, lx)
                .addScaledVector(B, ly)
                .addScaledVector(N, pz);
        }

        const idx = cy * (W + 1) + cx;
        const surfZ = surfOffsets[idx];
        const nx = surfNorms[idx * 3], ny = surfNorms[idx * 3 + 1], nz = surfNorms[idx * 3 + 2];
        return new THREE.Vector3()
            .copy(hitLocalPoint)
            .addScaledVector(T, lx)
            .addScaledVector(B, ly)
            .addScaledVector(N, surfZ)
            .add(new THREE.Vector3(nx * pz, ny * pz, nz * pz));
    };

    const newPositions = [];
    const addTri = (a, b, c) => {
        newPositions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    };
    const addQuad = (p0, p1, p2, p3) => {
        newPositions.push(
            p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z,
            p0.x, p0.y, p0.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z
        );
    };

    // v5.0 100% T-JUNCTION-FREE WATERTIGHT GREEDY MESHING (FLAT):
    // Step 1: Decompose solid mask into maximal rectangles and record every shared grid vertex.
    // Step 2: Fan-triangulate any rectangle edge containing neighbor vertices + split side walls at those exact vertices!
    // Result: ZERO internal walls, ZERO T-junctions, 100% 2-manifold in Bambu Studio / OrcaSlicer / PrusaSlicer!
    if (wrapMode === 'flat' || useFlatFallback) {
        const visited = new Uint8Array(W * H);
        const rects = [];
        const neededCorner = new Uint8Array((W + 1) * (H + 1));
        const markCorner = (gx, gy) => { neededCorner[gy * (W + 1) + gx] = 1; };

        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const startIdx = y * W + x;
                if (!effSolid[startIdx] || visited[startIdx]) continue;
                let rw = 1;
                while (x + rw < W && effSolid[y * W + (x + rw)] && !visited[y * W + (x + rw)]) rw++;
                let rh = 1;
                outerH: while (y + rh < H) {
                    const rowBase = (y + rh) * W + x;
                    for (let dx = 0; dx < rw; dx++) {
                        if (!effSolid[rowBase + dx] || visited[rowBase + dx]) break outerH;
                    }
                    rh++;
                }
                for (let dy = 0; dy < rh; dy++) {
                    const rowBase = (y + dy) * W + x;
                    for (let dx = 0; dx < rw; dx++) visited[rowBase + dx] = 1;
                }
                const x1 = x + rw, y1 = y + rh;
                rects.push({ x0: x, y0: y, x1, y1 });
                markCorner(x, y); markCorner(x1, y);
                markCorner(x1, y1); markCorner(x, y1);
            }
        }

        // Emit T-junction-free top (+N) and bottom (-N) caps for each greedy rectangle
        for (let ri = 0; ri < rects.length; ri++) {
            const { x0, y0, x1, y1 } = rects[ri];
            const perim = [];
            // Bottom edge (y = y1, x0 -> x1)
            for (let gx = x0; gx < x1; gx++) if (neededCorner[y1 * (W + 1) + gx]) perim.push([gx, y1]);
            // Right edge (x = x1, y1 -> y0)
            for (let gy = y1; gy > y0; gy--) if (neededCorner[gy * (W + 1) + x1]) perim.push([x1, gy]);
            // Top edge (y = y0, x1 -> x0)
            for (let gx = x1; gx > x0; gx--) if (neededCorner[y0 * (W + 1) + gx]) perim.push([gx, y0]);
            // Left edge (x = x0, y0 -> y1)
            for (let gy = y0; gy < y1; gy++) if (neededCorner[gy * (W + 1) + x0]) perim.push([x0, gy]);

            if (perim.length === 4) {
                addQuad(getLocal3D(x0, y1, extrudeZ), getLocal3D(x1, y1, extrudeZ), getLocal3D(x1, y0, extrudeZ), getLocal3D(x0, y0, extrudeZ));
                addQuad(getLocal3D(x0, y0, baseEmbedZ), getLocal3D(x1, y0, baseEmbedZ), getLocal3D(x1, y1, baseEmbedZ), getLocal3D(x0, y1, baseEmbedZ));
            } else {
                const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5;
                const topC = getLocal3D(cx, cy, extrudeZ);
                const botC = getLocal3D(cx, cy, baseEmbedZ);
                const nPts = perim.length;
                for (let pi = 0; pi < nPts; pi++) {
                    const a = perim[pi];
                    const b = perim[(pi + 1) % nPts];
                    addTri(topC, getLocal3D(a[0], a[1], extrudeZ), getLocal3D(b[0], b[1], extrudeZ));
                    addTri(botC, getLocal3D(b[0], b[1], baseEmbedZ), getLocal3D(a[0], a[1], baseEmbedZ));
                }
            }
        }

        // Emit outer perimeter side walls split at every exact neededCorner vertex -> ZERO T-junctions!
        for (let y = 0; y < H; y++) {
            let x = 0;
            while (x < W) {
                if (isEffSolid(x, y) && !isEffSolid(x, y - 1)) {
                    const x0 = x;
                    x++;
                    while (x < W && isEffSolid(x, y) && !isEffSolid(x, y - 1) && !neededCorner[y * (W + 1) + x]) x++;
                    addQuad(getLocal3D(x0, y, extrudeZ), getLocal3D(x, y, extrudeZ), getLocal3D(x, y, baseEmbedZ), getLocal3D(x0, y, baseEmbedZ));
                } else x++;
            }
            x = 0;
            while (x < W) {
                if (isEffSolid(x, y) && !isEffSolid(x, y + 1)) {
                    const x0 = x;
                    x++;
                    while (x < W && isEffSolid(x, y) && !isEffSolid(x, y + 1) && !neededCorner[(y + 1) * (W + 1) + x]) x++;
                    addQuad(getLocal3D(x, y + 1, extrudeZ), getLocal3D(x0, y + 1, extrudeZ), getLocal3D(x0, y + 1, baseEmbedZ), getLocal3D(x, y + 1, baseEmbedZ));
                } else x++;
            }
        }
        for (let x = 0; x < W; x++) {
            let y = 0;
            while (y < H) {
                if (isEffSolid(x, y) && !isEffSolid(x - 1, y)) {
                    const y0 = y;
                    y++;
                    while (y < H && isEffSolid(x, y) && !isEffSolid(x - 1, y) && !neededCorner[y * (W + 1) + x]) y++;
                    addQuad(getLocal3D(x, y, extrudeZ), getLocal3D(x, y0, extrudeZ), getLocal3D(x, y0, baseEmbedZ), getLocal3D(x, y, baseEmbedZ));
                } else y++;
            }
            y = 0;
            while (y < H) {
                if (isEffSolid(x, y) && !isEffSolid(x + 1, y)) {
                    const y0 = y;
                    y++;
                    while (y < H && isEffSolid(x, y) && !isEffSolid(x + 1, y) && !neededCorner[y * (W + 1) + (x + 1)]) y++;
                    addQuad(getLocal3D(x + 1, y0, extrudeZ), getLocal3D(x + 1, y, extrudeZ), getLocal3D(x + 1, y, baseEmbedZ), getLocal3D(x + 1, y0, baseEmbedZ));
                } else y++;
            }
        }
    } else {
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                if (!isEffSolid(x, y)) continue;

                const TL_t = getLocal3D(x,     y,     extrudeZ);
                const TR_t = getLocal3D(x + 1, y,     extrudeZ);
                const BR_t = getLocal3D(x + 1, y + 1, extrudeZ);
                const BL_t = getLocal3D(x,     y + 1, extrudeZ);
                addQuad(BL_t, BR_t, TR_t, TL_t); // Outward +N

                const TL_b = getLocal3D(x,     y,     baseEmbedZ);
                const TR_b = getLocal3D(x + 1, y,     baseEmbedZ);
                const BR_b = getLocal3D(x + 1, y + 1, baseEmbedZ);
                const BL_b = getLocal3D(x,     y + 1, baseEmbedZ);
                addQuad(TL_b, TR_b, BR_b, BL_b); // Outward -N

                if (!isEffSolid(x, y - 1)) addQuad(TL_t, TR_t, TR_b, TL_b);
                if (!isEffSolid(x, y + 1)) addQuad(BR_t, BL_t, BL_b, BR_b);
                if (!isEffSolid(x - 1, y)) addQuad(BL_t, TL_t, TL_b, BL_b);
                if (!isEffSolid(x + 1, y)) addQuad(TR_t, BR_t, BR_b, TR_b);
            }
        }
    }

    const addedCoords = newPositions.length;
    const addedTris = (addedCoords / 9) | 0;
    if (addedTris === 0) {
        if (!suppressToast) showToast(currentLang === 'fr' ? "Aucun pixel valide sur la surface (réduisez la taille ou passez en mode Plat)." : "No valid pixels on surface (reduce size or switch to Flat wrap).");
        return fastBatch ? { ok: false } : false;
    }

    const geom = currentMesh.geometry;
    const oldPosArr = geom.attributes.position.array;
    const oldFaceCount = (oldPosArr.length / 9) | 0;
    const newFaceCount = oldFaceCount + addedTris;

    const combinedPositions = new Float32Array(newFaceCount * 9);
    combinedPositions.set(oldPosArr, 0);
    for (let i = 0; i < addedCoords; i++) combinedPositions[oldPosArr.length + i] = newPositions[i];

    const newTriangleColors = new Uint8Array(newFaceCount);
    newTriangleColors.set(triangleColors, 0);
    for (let i = 0; i < addedTris; i++) newTriangleColors[oldFaceCount + i] = targetSlot;

    // If Flush PEI Inlay mode, also paint underlying front-facing faces inside mask (with normal dot & lock guard!)
    if (isInlay && spatialGrid && wrapMode !== 'cylindrical') {
        const stampRad = Math.hypot(physW * 0.5, physH * 0.5) * 1.05;
        const fcArr = spatialGrid.faceCenters;
        const fnArr = (meshTopology && meshTopology.faceNormals) ? meshTopology.faceNormals : null;
        spatialGrid.querySphere(hitLocalPoint.x, hitLocalPoint.y, hitLocalPoint.z, stampRad, (f) => {
            if (!fastBatch && typeof canPaintFace === 'function' && !canPaintFace(f)) return;
            const f3 = f * 3;
            if (fnArr) {
                const dot = fnArr[f3] * N.x + fnArr[f3 + 1] * N.y + fnArr[f3 + 2] * N.z;
                if (dot < 0.35) return; // Prevents bleeding onto the back face of a thin keychain!
            }
            const dx = fcArr[f3] - hitLocalPoint.x;
            const dy = fcArr[f3 + 1] - hitLocalPoint.y;
            const dz = fcArr[f3 + 2] - hitLocalPoint.z;
            if (Math.abs(dx * N.x + dy * N.y + dz * N.z) > 0.9) return;
            const lx = dx * T.x + dy * T.y + dz * T.z;
            const ly = dx * B.x + dy * B.y + dz * B.z;
            const px = Math.floor((lx / physW + 0.5) * W);
            const py = Math.floor((0.5 - ly / physH) * H);
            if (isEffSolid(px, py)) newTriangleColors[f] = targetSlot;
        });
    }

    // Ultra-fast in-memory Batch Export path: zero BVH/Topology/ShadowCamera/UI rebuild overhead!
    if (fastBatch) {
        return { ok: true, positions: combinedPositions, colors: newTriangleColors };
    }

    triangleColors = newTriangleColors;
    const newGeom = new THREE.BufferGeometry();
    newGeom.setAttribute('position', new THREE.BufferAttribute(combinedPositions, 3));
    newGeom.computeVertexNormals();
    newGeom.computeBoundingBox();
    newGeom.computeBoundingSphere();
    if (newGeom.computeBoundsTree) newGeom.computeBoundsTree();

    if (geom.disposeBoundsTree) geom.disposeBoundsTree();
    geom.dispose();
    currentMesh.geometry = newGeom;
    currentGeoGen++;
    aoScores = null;
    wallThicknessScores = null;

    spatialGrid = new SpatialGrid(newGeom, 32);
    meshTopology = buildMeshTopology(newGeom);
    precomputeGeometryMetrics(newGeom);
    if (typeof updateShadowCameraForMesh === 'function') updateShadowCameraForMesh(newGeom);
    if (typeof markShadowMapDirty === 'function') markShadowMapDirty();
    if (typeof rebuildMultiCopyClones === 'function') rebuildMultiCopyClones();
    updateMeshVisualColors();
    if (!skipHistoryCommit) commitHistory(true);
    if (!suppressToast && successToast) showToast(successToast);
    return true;
}

// ==========================================
// ✍️ 3D TEXT STAMPER UI, FONT ENGINE & HANDLERS
// ==========================================
function renderTextToBitmapCanvas(cfg) {
    const rawText = (cfg.text || '').trim() || '3D';
    // Allow multi-line text using real newlines OR '|' separator
    const lines = rawText.split(/\r?\n|\|/).map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) lines.push('3D');

    const sizeMm = Math.max(2, parseFloat(cfg.size) || 8);
    const fontCSS = cfg.font || 'Outfit, Inter, sans-serif';
    const letterSpacing = parseFloat(cfg.letterSpacing) || 0;
    const colorHex = cfg.hex || '#38BDF8';

    // Resolution balanced for crisp edges without cropping long text!
    let lineH = Math.max(24, Math.min(44, Math.round(sizeMm * 3.4)));
    let fontPx = Math.round(lineH * 0.78);
    let lineGap = Math.round(lineH * 0.22);

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    mCtx.font = `900 ${fontPx}px ${fontCSS}`;

    const measureLine = (str, fPx) => {
        mCtx.font = `900 ${fPx}px ${fontCSS}`;
        if (!letterSpacing) return mCtx.measureText(str).width;
        let w = 0;
        for (let i = 0; i < str.length; i++) {
            w += mCtx.measureText(str[i]).width + (i < str.length - 1 ? letterSpacing * (fPx / 12) : 0);
        }
        return w;
    };

    let maxLineW = 12;
    lines.forEach(l => { maxLineW = Math.max(maxLineW, Math.ceil(measureLine(l, fontPx))); });

    let padX = Math.round(lineH * 0.18);
    let padY = Math.round(lineH * 0.28);
    const MAX_CANVAS_W = 512;
    if (maxLineW + padX * 2 > MAX_CANVAS_W) {
        const shrink = (MAX_CANVAS_W - 8) / (maxLineW + padX * 2);
        fontPx = Math.max(10, Math.floor(fontPx * shrink));
        lineH = Math.max(14, Math.floor(lineH * shrink));
        lineGap = Math.max(2, Math.floor(lineGap * shrink));
        padX = Math.max(3, Math.floor(padX * shrink));
        padY = Math.max(4, Math.floor(padY * shrink));
        maxLineW = 12;
        lines.forEach(l => { maxLineW = Math.max(maxLineW, Math.ceil(measureLine(l, fontPx))); });
    }

    const W = Math.max(12, Math.min(MAX_CANVAS_W, maxLineW + padX * 2));
    const H = Math.max(16, lines.length * lineH + (lines.length - 1) * lineGap + padY * 2);

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = W;
    maskCanvas.height = H;
    const ctx = maskCanvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.font = `900 ${fontPx}px ${fontCSS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';

    const drawTextOnCtx = (targetCtx, fillStyle) => {
        targetCtx.font = `900 ${fontPx}px ${fontCSS}`;
        targetCtx.fillStyle = fillStyle;
        targetCtx.textBaseline = 'middle';
        lines.forEach((line, li) => {
            const cy = padY + li * (lineH + lineGap) + lineH * 0.5;
            if (!letterSpacing) {
                targetCtx.textAlign = 'center';
                targetCtx.fillText(line, W / 2, cy);
            } else {
                targetCtx.textAlign = 'left';
                const totalW = measureLine(line, fontPx);
                let cx = (W - totalW) * 0.5;
                for (let i = 0; i < line.length; i++) {
                    targetCtx.fillText(line[i], cx, cy);
                    cx += targetCtx.measureText(line[i]).width + letterSpacing * (fontPx / 12);
                }
            }
        });
    };

    drawTextOnCtx(ctx, '#ffffff');
    const rgba = ctx.getImageData(0, 0, W, H).data;
    const maskBits = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
        maskBits[i] = rgba[i * 4 + 3] > 110 ? 1 : 0;
    }

    // Build crisp translucent preview canvas for 3D Ghost!
    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = W * 2;
    previewCanvas.height = H * 2;
    const pCtx = previewCanvas.getContext('2d');
    pCtx.scale(2, 2);
    pCtx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    pCtx.lineWidth = 1;
    pCtx.strokeRect(0.5, 0.5, W - 1, H - 1);
    drawTextOnCtx(pCtx, colorHex);

    const physH = sizeMm * lines.length + (lines.length - 1) * sizeMm * 0.22;
    const physW = (W / H) * physH;

    return { maskBits, W, H, physW, physH, previewCanvas };
}

function initTextPalette() {
    const container = document.getElementById('text-palette-swatches');
    if (!container) return;
    container.innerHTML = '';
    stampingColorPalette.forEach(swatch => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'stamp-swatch-btn text-swatch-item';
        btn.dataset.hex = swatch.hex.toLowerCase();
        btn.title = swatch.name;
        btn.style.background = swatch.hex;
        btn.onclick = () => selectTextColorHex(swatch.hex, true);
        container.appendChild(btn);
    });
    const slotSelect = document.getElementById('text-color-slot');
    const slotIdx = slotSelect ? (parseInt(slotSelect.value, 10) || 0) : activeSlotIndex;
    const initColor = (filamentSlots[slotIdx] && filamentSlots[slotIdx].color) ? filamentSlots[slotIdx].color : "#FFFFFF";
    selectTextColorHex(initColor, false);
}

function selectTextColorHex(hex, autoSyncSlot = true) {
    selectedTextColorHex = normalizeHex(hex, '#FFFFFF');
    const picker = document.getElementById('text-custom-color');
    if (picker) picker.value = selectedTextColorHex.toLowerCase();

    document.querySelectorAll('#text-palette-swatches .text-swatch-item').forEach(btn => {
        const match = btn.dataset.hex === selectedTextColorHex.toLowerCase();
        btn.classList.toggle('active', match);
    });

    if (autoSyncSlot) {
        const cTarget = hexToRgb(selectedTextColorHex);
        const bestSlot = findClosestSlotPerceptual(cTarget.r / 255, cTarget.g / 255, cTarget.b / 255);
        const slotSelect = document.getElementById('text-color-slot');
        if (slotSelect) slotSelect.value = bestSlot;
    }
}

function addTextColorAsSlot() {
    const idx = addColorAsNewSlot(selectedTextColorHex);
    populateSlotDropdowns();
    const sel = document.getElementById('text-color-slot');
    if (sel) sel.value = idx;
}

function onTextColorCustomPick(hex) { selectTextColorHex(hex, true); }
function onTextColorSlotChange(val) {
    const idx = parseInt(val, 10);
    if (!isNaN(idx) && filamentSlots[idx]) selectTextColorHex(filamentSlots[idx].color, false);
}

function openTextModal() {
    if (!currentMesh) { showToast(currentLang === 'fr' ? "Chargez un modèle 3D !" : "Please load a 3D model first!"); return; }
    cancelStampingMode(true, true);
    populateSlotDropdowns();

    // Auto-recommend a sensible initial text size for current model dimensions
    const box = new THREE.Box3().setFromObject(currentMesh);
    const sz = box.getSize(new THREE.Vector3());
    const minFace = Math.max(10, Math.min(sz.x, sz.y));
    const recSize = Math.max(3, Math.min(20, Math.round(minFace * 0.25)));
    const sl = document.getElementById('slider-text-size');
    if (sl && !sl.dataset.userTouched) {
        sl.value = recSize;
        const lbl = document.getElementById('val-text-size');
        if (lbl) lbl.textContent = `${recSize} mm`;
    }

    initTextPalette();
    document.getElementById('text-stamp-modal').style.display = 'flex';
    refreshIcons();
}

function closeTextModal() {
    const m = document.getElementById('text-stamp-modal');
    if (m) m.style.display = '';
}

function startTextStampingMode() {
    const txt = (document.getElementById('text-stamp-input')?.value || '').trim() || '3D';
    const mode = document.getElementById('text-stamp-mode')?.value || 'emboss';
    const slotRaw = parseInt(document.getElementById('text-color-slot')?.value, 10);
    const slot = isNaN(slotRaw) ? activeSlotIndex : slotRaw;
    const size = parseFloat(document.getElementById('slider-text-size')?.value) || 8;
    const depth = parseFloat(document.getElementById('slider-text-depth')?.value) || 1.2;
    const rotation = parseFloat(document.getElementById('slider-text-rotation')?.value) || 0;
    const wrap = document.getElementById('text-stamp-wrap')?.value || 'conformal';
    const font = document.getElementById('text-stamp-font')?.value || 'Outfit, Inter, sans-serif';
    const letterSpacing = parseFloat(document.getElementById('slider-text-spacing')?.value) || 0;
    const hex = filamentSlots[slot] ? filamentSlots[slot].color : selectedTextColorHex;
    const rgbObj = hexToRgb(hex);

    pendingTextConfig = { text: txt, mode, slot, size, depth, rotation, wrap, font, letterSpacing, hex, rgb: [rgbObj.r / 255, rgbObj.g / 255, rgbObj.b / 255] };
    closeTextModal();
    if (window.innerWidth <= 900 && typeof setMobileView === 'function') setMobileView('canvas');

    isStencilStampingMode = false;
    if (typeof isQRStampingMode !== 'undefined') isQRStampingMode = false;
    if (typeof isBatchPlacementMode !== 'undefined') isBatchPlacementMode = false;
    isTextStampingMode = true;

    const rendered = renderTextToBitmapCanvas(pendingTextConfig);
    buildStampGhostFromCanvas(rendered.previewCanvas, rendered.physW, rendered.physH, 'text');

    controls.enabled = true;
    if (controls.mouseButtons) controls.mouseButtons.LEFT = null;
    if (controls.touches && typeof THREE.TOUCH !== 'undefined') controls.touches.ONE = null;
    document.getElementById('viewport-container').style.cursor = 'crosshair';
    showToast(translations[currentLang].toastTextStampReady);
}

function applyTextStampAtHit(hit) {
    isTextStampingMode = false;
    clearStampGhost();
    selectTool(activeTool);
    if (!hit || !currentMesh || !triangleColors) return;

    const rendered = renderTextToBitmapCanvas(pendingTextConfig);
    applyBinaryMaskStampToSurface(
        rendered.maskBits, rendered.W, rendered.H, rendered.physW, rendered.physH,
        pendingTextConfig, hit, translations[currentLang].toastTextStamped
    );
}

// ==========================================
// 🔖 3D VECTOR STENCIL, CUSTOM PNG & #7 MULTI-COLOR SVG LOGO STAMPER
// ==========================================
function filterStencilCategory(cat, btn) {
    activeStencilCategory = cat;
    document.querySelectorAll('#stencil-modal .demo-filter-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderStencilGlyphGrid(cat);
}

function renderStencilGlyphGrid(cat) {
    const grid = document.getElementById('stencil-glyph-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const list = stencilGlyphs[cat] || stencilGlyphs.gaming;
    list.forEach(g => {
        const isSel = (activeStencilGlyphId === g.id);
        const el = document.createElement('div');
        el.style.cssText = `cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px 4px;border-radius:6px;background:${isSel ? 'rgba(56,189,248,0.22)' : 'rgba(255,255,255,0.05)'};border:1px solid ${isSel ? '#38bdf8' : 'rgba(255,255,255,0.1)'};transition:all 0.15s ease;`;
        el.title = g.name;
        el.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26" style="pointer-events:none;color:${isSel ? '#38bdf8' : '#cbd5e1'};">${g.svg}</svg><span style="font-size:9px;margin-top:4px;color:${isSel ? '#38bdf8' : 'var(--text-sub)'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:58px;">${g.name}</span>`;
        el.onclick = () => {
            activeStencilGlyphId = g.id;
            activeStencilData = { type: 'glyph', glyph: g };
            const prevWrap = document.getElementById('stencil-custom-preview-wrap');
            if (prevWrap) prevWrap.style.display = 'none';
            renderStencilGlyphGrid(cat);
        };
        grid.appendChild(el);
    });
}

// Parse CSS color string to normalized #RRGGBB (immune to url(#grad) / currentColor via dual-sentinel test!)
function parseCssColorToHex(raw) {
    if (!raw) return null;
    const s = raw.trim();
    const low = s.toLowerCase();
    if (!s || low === 'none' || low === 'transparent' || low === 'currentcolor' || low.startsWith('url(')) return null;
    if (s.startsWith('#')) return normalizeHex(s, null);
    const m = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (m) return rgbToHex(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
    const tmp = document.createElement('canvas').getContext('2d');
    tmp.fillStyle = '#010203';
    tmp.fillStyle = s;
    const r1 = tmp.fillStyle;
    tmp.fillStyle = '#040506';
    tmp.fillStyle = s;
    const r2 = tmp.fillStyle;
    if (r1 !== r2) return null;
    if (r1 && r1.startsWith('#')) return normalizeHex(r1, null);
    return null;
}

// #10 Pro Multi-Color SVG Parser v5.0: True Painter's Z-order runs, <style> fill+stroke classes, hidden skip, full <g transform>!
function parseMultiColorSvgText(svgText, filename) {
    try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(svgText, 'image/svg+xml');
        const svgEl = doc.querySelector('svg');
        if (!svgEl) return null;

        // Parse <style> CSS rules (Illustrator / Figma / Inkscape export `.cls-1 { fill: #ff0000; stroke: #000; }`)
        const cssClassFills = {};
        const cssClassStrokes = {};
        const cssClassStrokeWidths = {};
        const cssHiddenClasses = new Set();
        svgEl.querySelectorAll('style').forEach(st => {
            const css = st.textContent || '';
            const ruleRx = /([^{]+)\{([^}]+)\}/g;
            let m;
            while ((m = ruleRx.exec(css)) !== null) {
                const selectors = m[1].split(',').map(s => s.trim());
                const body = m[2];
                const fillM = body.match(/(?:^|;|\s)fill\s*:\s*([^;!\s]+)/i);
                const strokeM = body.match(/(?:^|;|\s)stroke\s*:\s*([^;!\s]+)/i);
                const swM = body.match(/(?:^|;|\s)stroke-width\s*:\s*([^;!\s]+)/i);
                const hideM = /display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0+)?(?:\s|;|$)/i.test(body);
                selectors.forEach(sel => {
                    const clsM = sel.match(/^\.([\w-]+)$/);
                    if (clsM) {
                        if (hideM) cssHiddenClasses.add(clsM[1]);
                        else {
                            if (fillM) cssClassFills[clsM[1]] = fillM[1];
                            if (strokeM) cssClassStrokes[clsM[1]] = strokeM[1];
                            if (swM) cssClassStrokeWidths[clsM[1]] = swM[1];
                        }
                    }
                });
            }
        });

        const isHiddenEl = (el) => {
            let cur = el;
            while (cur && cur !== svgEl.parentElement) {
                if (cur.getAttribute('display') === 'none' || cur.getAttribute('visibility') === 'hidden') return true;
                if (cur.getAttribute('opacity') === '0') return true;
                const st = cur.getAttribute('style') || '';
                if (/display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0+)?(?:\s|;|$)/i.test(st)) return true;
                const cls = (cur.getAttribute('class') || '').trim().split(/\s+/);
                if (cls.some(c => cssHiddenClasses.has(c))) return true;
                cur = cur.parentElement;
            }
            return false;
        };

        const getInheritedProp = (el, prop, classMap, defaultVal) => {
            let cur = el;
            while (cur && cur !== svgEl.parentElement) {
                let v = cur.getAttribute(prop);
                if (!v && cur.getAttribute('style')) {
                    const rx = new RegExp(`(?:^|;|\\s)${prop}\\s*:\\s*([^;]+)`, 'i');
                    const sm = cur.getAttribute('style').match(rx);
                    if (sm) v = sm[1].trim();
                }
                if (!v && cur.getAttribute('class')) {
                    const cls = cur.getAttribute('class').trim().split(/\s+/);
                    for (let ci = 0; ci < cls.length; ci++) {
                        if (classMap[cls[ci]]) { v = classMap[cls[ci]]; break; }
                    }
                }
                if (v) return v;
                cur = cur.parentElement;
            }
            return defaultVal;
        };

        const getAncestorTransforms = (el) => {
            const chain = [];
            let cur = el.parentElement;
            while (cur && cur !== svgEl && cur !== doc.documentElement) {
                const tr = cur.getAttribute('transform');
                if (tr && tr.trim()) chain.unshift(tr.trim());
                cur = cur.parentElement;
            }
            return chain;
        };

        const shapes = svgEl.querySelectorAll('path, polygon, polyline, rect, circle, ellipse, line');
        const drawOps = []; // Ordered strictly in SVG Painter's Z-order!
        const uniqueHexes = [];
        const hexToColorIdx = new Map();
        const getColorIdx = (hex) => {
            if (!hexToColorIdx.has(hex)) {
                hexToColorIdx.set(hex, uniqueHexes.length);
                uniqueHexes.push(hex);
            }
            return hexToColorIdx.get(hex);
        };

        shapes.forEach(el => {
            if (isHiddenEl(el)) return;
            const transforms = getAncestorTransforms(el);
            const tag = el.tagName.toLowerCase();
            const fillOpacityZero = (el.getAttribute('fill-opacity') === '0') || /fill-opacity\s*:\s*0(?:\.0+)?(?:\s|;|$)/i.test(el.getAttribute('style') || '');
            const strokeOpacityZero = (el.getAttribute('stroke-opacity') === '0') || /stroke-opacity\s*:\s*0(?:\.0+)?(?:\s|;|$)/i.test(el.getAttribute('style') || '');

            if (tag !== 'line' && !fillOpacityZero) {
                const fill = getInheritedProp(el, 'fill', cssClassFills, '#000000');
                const fillHex = parseCssColorToHex(fill);
                if (fillHex) {
                    drawOps.push({ el, transforms, colorIdx: getColorIdx(fillHex), hex: fillHex, isStroke: false });
                }
            }
            if (!strokeOpacityZero) {
                const stroke = getInheritedProp(el, 'stroke', cssClassStrokes, 'none');
                const strokeHex = parseCssColorToHex(stroke);
                if (strokeHex) {
                    const sw = getInheritedProp(el, 'stroke-width', cssClassStrokeWidths, '1.5');
                    drawOps.push({ el, transforms, colorIdx: getColorIdx(strokeHex), hex: strokeHex, isStroke: true, strokeWidth: sw });
                }
            }
        });

        if (uniqueHexes.length < 2) return null;

        const vb = svgEl.getAttribute('viewBox') || `0 0 ${parseFloat(svgEl.getAttribute('width')) || 100} ${parseFloat(svgEl.getAttribute('height')) || 100}`;
        const parts = vb.trim().split(/[\s,]+/).map(Number);
        const vbW = parts[2] || 100, vbH = parts[3] || 100;
        const serializer = new XMLSerializer();

        // Group ONLY contiguous same-color Z-order runs so exact Painter's Z-order is 100% preserved!
        const runs = [];
        for (let i = 0; i < drawOps.length; i++) {
            const op = drawOps[i];
            const clone = op.el.cloneNode(true);
            clone.removeAttribute('class');
            clone.removeAttribute('style');
            if (op.isStroke) {
                clone.setAttribute('fill', 'none');
                clone.setAttribute('stroke', '#FFFFFF');
                clone.setAttribute('stroke-width', op.strokeWidth || '1.5');
                clone.setAttribute('stroke-linecap', op.el.getAttribute('stroke-linecap') || 'round');
                clone.setAttribute('stroke-linejoin', op.el.getAttribute('stroke-linejoin') || 'round');
            } else {
                clone.setAttribute('fill', '#FFFFFF');
                clone.removeAttribute('stroke');
            }
            let xmlStr = serializer.serializeToString(clone);
            for (let ti = op.transforms.length - 1; ti >= 0; ti--) {
                xmlStr = `<g transform="${op.transforms[ti].replace(/"/g, '&quot;')}">${xmlStr}</g>`;
            }
            const prevRun = runs.length > 0 ? runs[runs.length - 1] : null;
            if (prevRun && prevRun.colorIdx === op.colorIdx) {
                prevRun.xmlParts.push(xmlStr);
            } else {
                runs.push({ colorIdx: op.colorIdx, hex: op.hex, xmlParts: [xmlStr] });
            }
        }

        const zRuns = runs.map(r => ({
            colorIdx: r.colorIdx,
            hex: r.hex,
            svgString: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${r.xmlParts.join('')}</svg>`
        }));
        const layers = uniqueHexes.map((hex, idx) => ({ hex, colorIdx: idx }));

        return { type: 'multisvg', name: filename, layers, zRuns, aspect: vbW / Math.max(1, vbH), rawSvg: svgText };
    } catch (_) {
        return null;
    }
}

function handleCustomStencilUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const isSvg = file.name.toLowerCase().endsWith('.svg') || file.type === 'image/svg+xml';

    if (isSvg) {
        const textReader = new FileReader();
        textReader.onload = (ev) => {
            const svgText = ev.target.result;
            const multi = parseMultiColorSvgText(svgText, file.name);
            if (multi && multi.layers.length >= 2) {
                activeStencilData = multi;
                activeStencilGlyphId = 'custom';
                renderCustomStencilPreview();
                showToast(currentLang === 'fr'
                    ? `Logo SVG Multi-Couleur détecté (${multi.layers.length} couleurs AMS) !`
                    : `Multi-Color SVG detected (${multi.layers.length} AMS color layers)!`);
                return;
            }
            const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(url);
                activeStencilData = { type: 'custom', img, name: file.name };
                activeStencilGlyphId = 'custom';
                renderCustomStencilPreview();
                showToast(currentLang === 'fr' ? `Logo SVG chargé : ${file.name}` : `Custom SVG loaded: ${file.name}`);
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                showToast(currentLang === 'fr' ? "Impossible de lire ce fichier SVG." : "Failed to load SVG file.");
            };
            img.src = url;
        };
        textReader.readAsText(file);
        e.target.value = '';
        return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
        const img = new Image();
        img.onload = () => {
            activeStencilData = { type: 'custom', img, name: file.name };
            activeStencilGlyphId = 'custom';
            document.querySelectorAll('#stencil-glyph-grid > div').forEach(el => {
                el.style.background = 'rgba(255,255,255,0.05)';
                el.style.borderColor = 'rgba(255,255,255,0.1)';
            });
            renderCustomStencilPreview();
            showToast(currentLang === 'fr' ? `Logo chargé : ${file.name}` : `Custom logo loaded: ${file.name}`);
        };
        img.onerror = () => {
            showToast(currentLang === 'fr' ? "Format d'image invalide." : "Invalid image format.");
        };
        img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
}

// Smart binary mask extractor for custom PNG / JPG / SVG (FIXED: works for black transparent PNGs AND white-bg logos!)
function extractCustomImageMask(img, targetS, threshold = 128, invertMask = false) {
    const aspect = (img.naturalWidth || img.width || 1) / Math.max(1, (img.naturalHeight || img.height || 1));
    const W = aspect >= 1 ? targetS : Math.max(12, Math.round(targetS * aspect));
    const H = aspect >= 1 ? Math.max(12, Math.round(targetS / aspect)) : targetS;

    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H); // Keep transparent background so Alpha logos work!
    ctx.drawImage(img, 0, 0, W, H);
    const data = ctx.getImageData(0, 0, W, H).data;

    // Detect whether image has meaningful transparency
    let transparentCount = 0;
    for (let i = 0; i < W * H; i++) {
        if (data[i * 4 + 3] < 80) transparentCount++;
    }
    const hasAlpha = transparentCount > (W * H * 0.05);

    // If opaque image, inspect 4 corners to auto-detect light vs dark background!
    let bgIsLight = false;
    if (!hasAlpha) {
        const corners = [0, W - 1, (H - 1) * W, W * H - 1];
        let lumSum = 0;
        corners.forEach(idx => {
            const p = idx * 4;
            lumSum += 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
        });
        bgIsLight = (lumSum / 4) > 140;
    }

    const maskBits = new Uint8Array(W * H);
    const alphaThr = Math.max(10, Math.min(245, threshold));
    for (let i = 0; i < W * H; i++) {
        const p = i * 4;
        let solid = false;
        if (hasAlpha) {
            solid = data[p + 3] >= alphaThr;
        } else {
            const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
            solid = bgIsLight ? (lum < threshold) : (lum >= threshold);
        }
        if (invertMask) solid = !solid;
        maskBits[i] = solid ? 1 : 0;
    }
    return { maskBits, W, H, aspect };
}

function renderCustomStencilPreview() {
    const wrap = document.getElementById('stencil-custom-preview-wrap');
    const canvas = document.getElementById('stencil-custom-preview-canvas');
    const info = document.getElementById('stencil-custom-info');
    if (!wrap || !canvas || !activeStencilData) return;

    if (activeStencilData.type === 'multisvg') {
        wrap.style.display = 'flex';
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const blob = new Blob([activeStencilData.rawSvg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
            const asp = activeStencilData.aspect || ((img.naturalWidth || 1) / Math.max(1, img.naturalHeight || 1));
            const availW = canvas.width - 6, availH = canvas.height - 6;
            const drawW = asp >= 1 ? availW : availH * asp;
            const drawH = asp >= 1 ? availW / asp : availH;
            ctx.drawImage(img, (canvas.width - drawW) * 0.5, (canvas.height - drawH) * 0.5, drawW, drawH);
            URL.revokeObjectURL(url);
        };
        img.onerror = () => { URL.revokeObjectURL(url); };
        img.src = url;
        if (info) {
            const dots = activeStencilData.layers.map(l => `<span style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${l.hex};border:1px solid #fff;margin-right:3px;"></span>`).join('');
            info.innerHTML = `<strong style="color:#38bdf8;">Multi-Color SVG (${activeStencilData.layers.length} colors)</strong><div style="margin-top:4px;">${dots}</div>`;
        }
        return;
    }

    if (activeStencilData.type === 'custom' && activeStencilData.img) {
        wrap.style.display = 'flex';
        const thr = parseInt(document.getElementById('slider-stencil-threshold')?.value || '128', 10);
        const inv = !!document.getElementById('check-stencil-invert')?.checked;
        const { maskBits, W, H } = extractCustomImageMask(activeStencilData.img, 52, thr, inv);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const scale = Math.min((canvas.width - 6) / W, (canvas.height - 6) / H);
        const ox = (canvas.width - W * scale) * 0.5;
        const oy = (canvas.height - H * scale) * 0.5;
        ctx.fillStyle = selectedStencilColorHex || '#38bdf8';
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                if (maskBits[y * W + x]) ctx.fillRect(ox + x * scale, oy + y * scale, Math.ceil(scale), Math.ceil(scale));
            }
        }
        if (info) info.textContent = `${activeStencilData.name} (${W}×${H})`;
    }
}

function initStencilPalette() {
    const container = document.getElementById('stencil-palette-swatches');
    if (!container) return;
    container.innerHTML = '';
    stampingColorPalette.forEach(swatch => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'stamp-swatch-btn stencil-swatch-item';
        btn.dataset.hex = swatch.hex.toLowerCase();
        btn.title = swatch.name;
        btn.style.background = swatch.hex;
        btn.onclick = () => { selectStencilColorHex(swatch.hex, true); renderCustomStencilPreview(); };
        container.appendChild(btn);
    });
    const slotSelect = document.getElementById('stencil-color-slot');
    const slotIdx = slotSelect ? (parseInt(slotSelect.value, 10) || 0) : activeSlotIndex;
    const initColor = (filamentSlots[slotIdx] && filamentSlots[slotIdx].color) ? filamentSlots[slotIdx].color : "#FFFFFF";
    selectStencilColorHex(initColor, false);
}

function selectStencilColorHex(hex, autoSyncSlot = true) {
    selectedStencilColorHex = normalizeHex(hex, '#FFFFFF');
    const picker = document.getElementById('stencil-custom-color');
    if (picker) picker.value = selectedStencilColorHex.toLowerCase();

    document.querySelectorAll('#stencil-palette-swatches .stencil-swatch-item').forEach(btn => {
        const match = btn.dataset.hex === selectedStencilColorHex.toLowerCase();
        btn.classList.toggle('active', match);
    });

    if (autoSyncSlot) {
        const cTarget = hexToRgb(selectedStencilColorHex);
        const bestSlot = findClosestSlotPerceptual(cTarget.r / 255, cTarget.g / 255, cTarget.b / 255);
        const slotSelect = document.getElementById('stencil-color-slot');
        if (slotSelect) slotSelect.value = bestSlot;
    }
}

function addStencilColorAsSlot() {
    const idx = addColorAsNewSlot(selectedStencilColorHex);
    populateSlotDropdowns();
    const sel = document.getElementById('stencil-color-slot');
    if (sel) sel.value = idx;
}

function onStencilColorCustomPick(hex) { selectStencilColorHex(hex, true); renderCustomStencilPreview(); }
function onStencilColorSlotChange(val) {
    const idx = parseInt(val, 10);
    if (!isNaN(idx) && filamentSlots[idx]) { selectStencilColorHex(filamentSlots[idx].color, false); renderCustomStencilPreview(); }
}

function openStencilModal() {
    if (!currentMesh) { showToast(currentLang === 'fr' ? "Chargez un modèle 3D !" : "Please load a 3D model first!"); return; }
    cancelStampingMode(true, true);
    populateSlotDropdowns();
    initStencilPalette();
    renderStencilGlyphGrid(activeStencilCategory || 'gaming');
    if (activeStencilData && (activeStencilData.type === 'custom' || activeStencilData.type === 'multisvg')) {
        renderCustomStencilPreview();
    }
    document.getElementById('stencil-modal').style.display = 'flex';
    refreshIcons();
}

function closeStencilModal() {
    const m = document.getElementById('stencil-modal');
    if (m) m.style.display = '';
}

function renderActiveStencilToCanvas(S, colorHex) {
    const c = document.createElement('canvas');
    if (activeStencilData && activeStencilData.type === 'custom' && activeStencilData.img) {
        const thr = pendingStencilConfig.threshold || 128;
        const inv = !!pendingStencilConfig.invertMask;
        const { maskBits, W, H, aspect } = extractCustomImageMask(activeStencilData.img, S, thr, inv);
        c.width = W * 2; c.height = H * 2;
        const pCtx = c.getContext('2d');
        pCtx.scale(2, 2);
        pCtx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        pCtx.strokeRect(0.5, 0.5, W - 1, H - 1);
        pCtx.fillStyle = colorHex;
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                if (maskBits[y * W + x]) pCtx.fillRect(x, y, 1, 1);
            }
        }
        return { maskBits, W, H, aspect, previewCanvas: c };
    }

    let glyph = null;
    for (const cat in stencilGlyphs) {
        const found = stencilGlyphs[cat].find(g => g.id === activeStencilGlyphId);
        if (found) { glyph = found; break; }
    }
    if (!glyph) glyph = stencilGlyphs.gaming[0];

    const mCanvas = document.createElement('canvas');
    mCanvas.width = S; mCanvas.height = S;
    const ctx = mCanvas.getContext('2d');
    ctx.clearRect(0, 0, S, S);
    if (glyph.pathD && typeof Path2D !== 'undefined') {
        const p = new Path2D(glyph.pathD);
        ctx.save();
        ctx.translate(4, 4);
        ctx.scale((S - 8) / 24, (S - 8) / 24);
        ctx.fillStyle = '#ffffff';
        ctx.fill(p);
        ctx.restore();
    }
    const rgba = ctx.getImageData(0, 0, S, S).data;
    const maskBits = new Uint8Array(S * S);
    for (let i = 0; i < S * S; i++) maskBits[i] = rgba[i * 4 + 3] > 90 ? 1 : 0;

    c.width = S * 2; c.height = S * 2;
    const pCtx = c.getContext('2d');
    pCtx.scale(2, 2);
    pCtx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    pCtx.strokeRect(0.5, 0.5, S - 1, S - 1);
    if (glyph.pathD && typeof Path2D !== 'undefined') {
        const p = new Path2D(glyph.pathD);
        pCtx.save();
        pCtx.translate(4, 4);
        pCtx.scale((S - 8) / 24, (S - 8) / 24);
        pCtx.fillStyle = colorHex;
        pCtx.fill(p);
        pCtx.restore();
    }
    return { maskBits, W: S, H: S, aspect: 1, previewCanvas: c };
}

function startStencilStampingMode() {
    const mode = document.getElementById('stencil-stamp-mode')?.value || 'emboss';
    const slotRaw = parseInt(document.getElementById('stencil-color-slot')?.value, 10);
    const slot = isNaN(slotRaw) ? activeSlotIndex : slotRaw;
    const size = parseFloat(document.getElementById('slider-stencil-size')?.value) || 12;
    const depth = parseFloat(document.getElementById('slider-stencil-depth')?.value) || 1.2;
    const rotation = parseFloat(document.getElementById('slider-stencil-rotation')?.value) || 0;
    const wrap = document.getElementById('stencil-stamp-wrap')?.value || 'conformal';
    const threshold = parseInt(document.getElementById('slider-stencil-threshold')?.value || '128', 10);
    const invertMask = !!document.getElementById('check-stencil-invert')?.checked;
    const autoAddSvgSlots = !!document.getElementById('check-svg-autoadd-slots')?.checked;
    const hex = filamentSlots[slot] ? filamentSlots[slot].color : selectedStencilColorHex;
    const rgbObj = hexToRgb(hex);

    pendingStencilConfig = {
        mode, slot, size, depth, rotation, wrap, threshold, invertMask, autoAddSvgSlots,
        hex, rgb: [rgbObj.r / 255, rgbObj.g / 255, rgbObj.b / 255]
    };
    closeStencilModal();
    if (window.innerWidth <= 900 && typeof setMobileView === 'function') setMobileView('canvas');

    isTextStampingMode = false;
    if (typeof isQRStampingMode !== 'undefined') isQRStampingMode = false;
    if (typeof isBatchPlacementMode !== 'undefined') isBatchPlacementMode = false;
    isStencilStampingMode = true;

    if (activeStencilData && activeStencilData.type === 'multisvg') {
        const asp = activeStencilData.aspect || 1;
        const pW = asp >= 1 ? 160 : Math.max(48, Math.round(160 * asp));
        const pH = asp >= 1 ? Math.max(48, Math.round(160 / asp)) : 160;
        const previewC = document.createElement('canvas');
        previewC.width = pW; previewC.height = pH;
        const pCtx = previewC.getContext('2d');
        pCtx.strokeStyle = '#38bdf8';
        pCtx.lineWidth = 2;
        pCtx.strokeRect(1, 1, pW - 2, pH - 2);
        const blob = new Blob([activeStencilData.rawSvg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
            pCtx.drawImage(img, 3, 3, pW - 6, pH - 6);
            URL.revokeObjectURL(url);
            if (isStencilStampingMode) {
                const physH = size;
                const physW = size * asp;
                buildStampGhostFromCanvas(previewC, physW, physH, 'stencil');
            }
        };
        img.onerror = () => { URL.revokeObjectURL(url); };
        img.src = url;
    } else {
        const rendered = renderActiveStencilToCanvas(72, hex);
        const physH = size;
        const physW = size * rendered.aspect;
        buildStampGhostFromCanvas(rendered.previewCanvas, physW, physH, 'stencil');
    }

    controls.enabled = true;
    if (controls.mouseButtons) controls.mouseButtons.LEFT = null;
    if (controls.touches && typeof THREE.TOUCH !== 'undefined') controls.touches.ONE = null;
    document.getElementById('viewport-container').style.cursor = 'crosshair';
    showToast(translations[currentLang].toastStencilReady);
}

let _svgStampInFlight = false;

async function applyMultiColorSvgStampAtHit(hit) {
    if (_svgStampInFlight) return;
    _svgStampInFlight = true;
    try {
        const data = activeStencilData;
        const aspect = data.aspect || 1;
        const physH = Math.max(4, pendingStencilConfig.size || 14);
        const physW = physH * aspect;
        const S = Math.max(84, Math.min(144, Math.round(Math.max(physW, physH) * 4.5)));
        const W = aspect >= 1 ? S : Math.max(16, Math.round(S * aspect));
        const H = aspect >= 1 ? Math.max(16, Math.round(S / aspect)) : S;

        // 1. Resolve target filament slot for each unique SVG color
        const colorSlots = [];
        for (let ci = 0; ci < data.layers.length; ci++) {
            const layer = data.layers[ci];
            if (pendingStencilConfig.autoAddSvgSlots) {
                colorSlots.push(addColorAsNewSlot(layer.hex, `SVG #${ci + 1}`, /*skipHistory=*/true));
            } else {
                const c = hexToRgb(layer.hex);
                colorSlots.push(findClosestSlotPerceptual(c.r / 255, c.g / 255, c.b / 255));
            }
        }

        // 2. Rasterize Z-order runs sequentially onto an exclusive pixel ownerIndex buffer (EXACT SVG Painter's Z-order!)
        const ownerIndex = new Uint16Array(W * H); // 0 = empty, (ci + 1) = color index ci
        const runs = data.zRuns || [];
        const tmpCanvas = document.createElement('canvas');
        tmpCanvas.width = W; tmpCanvas.height = H;
        const tmpCtx = tmpCanvas.getContext('2d');

        for (let ri = 0; ri < runs.length; ri++) {
            const run = runs[ri];
            const okRun = await new Promise((resolve) => {
                const blob = new Blob([run.svgString], { type: 'image/svg+xml;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const img = new Image();
                img.onload = () => {
                    URL.revokeObjectURL(url);
                    tmpCtx.clearRect(0, 0, W, H);
                    tmpCtx.drawImage(img, 2, 2, W - 4, H - 4);
                    const rgba = tmpCtx.getImageData(0, 0, W, H).data;
                    const tag = run.colorIdx + 1;
                    for (let p = 0; p < W * H; p++) {
                        if (rgba[p * 4 + 3] > 90) ownerIndex[p] = tag;
                    }
                    resolve(true);
                };
                img.onerror = () => { URL.revokeObjectURL(url); resolve(false); };
                img.src = url;
            });
            if (!okRun) continue;
        }

        // 3. Extract strictly disjoint binary masks per unique color (ZERO overlap, ZERO Z-fighting!)
        const colorMasks = [];
        for (let ci = 0; ci < data.layers.length; ci++) {
            const tag = ci + 1;
            const bits = new Uint8Array(W * H);
            let count = 0;
            for (let p = 0; p < W * H; p++) {
                if (ownerIndex[p] === tag) { bits[p] = 1; count++; }
            }
            if (count > 0) colorMasks.push({ maskBits: bits, targetSlot: colorSlots[ci] });
        }

        // 4. Sample conformal/cylindrical base surface ONCE against unmodified base mesh (eliminates inter-layer height spikes!)
        const wrapMode = pendingStencilConfig.wrap || 'conformal';
        const rotationDeg = parseFloat(pendingStencilConfig.rotation) || 0;
        const hitLocalPoint = currentMesh.worldToLocal(hit.point.clone());
        const { T, B, N } = computeStampBasis(hit, rotationDeg);
        const sharedSurface = (pendingStencilConfig.mode === 'emboss' || pendingStencilConfig.mode === 'inlay')
            ? precomputeStampSurfaceGrid(W, H, physW, physH, hitLocalPoint, T, B, N, wrapMode, rotationDeg)
            : null;

        let stampedLayers = 0;
        const isInlay = (pendingStencilConfig.mode === 'inlay');
        for (let idx = 0; idx < colorMasks.length; idx++) {
            const { maskBits, targetSlot } = colorMasks[idx];
            const ok = applyBinaryMaskStampToSurface(maskBits, W, H, physW, physH, {
                ...pendingStencilConfig,
                slot: targetSlot,
                depth: isInlay ? (pendingStencilConfig.depth || 0.8) : (pendingStencilConfig.depth || 1.2),
                exactExtrudeZ: isInlay ? 0.015 : undefined,
                precomputedSurface: sharedSurface,
                skipHistoryCommit: true,
                suppressToast: true
            }, hit, null);
            if (ok) stampedLayers++;
        }

        if (stampedLayers > 0) {
            if (typeof updateStats === 'function') updateStats();
            commitHistory(true);
            showToast(currentLang === 'fr'
                ? `Logo SVG Multi-Couleur estampé (${stampedLayers} couches AMS sans chevauchement) !`
                : `Multi-Color SVG stamped (${stampedLayers} interlocking AMS layers)!`);
        } else {
            showToast(currentLang === 'fr' ? "Aucune couche SVG valide." : "No valid SVG layers generated.");
        }
    } finally {
        _svgStampInFlight = false;
    }
}

function applyStencilStampAtHit(hit) {
    isStencilStampingMode = false;
    clearStampGhost();
    selectTool(activeTool);
    if (!hit || !currentMesh || !triangleColors) return;

    if (activeStencilData && activeStencilData.type === 'multisvg') {
        applyMultiColorSvgStampAtHit(hit);
        return;
    }

    const sizeMm = Math.max(4, pendingStencilConfig.size || 12);
    const adaptiveS = Math.max(72, Math.min(144, Math.round(sizeMm * 5)));
    const rendered = renderActiveStencilToCanvas(adaptiveS, pendingStencilConfig.hex || '#38bdf8');
    const physH = sizeMm;
    const physW = sizeMm * rendered.aspect;

    applyBinaryMaskStampToSurface(
        rendered.maskBits, rendered.W, rendered.H, physW, physH,
        pendingStencilConfig, hit, translations[currentLang].toastStencilStamped
    );
}

// ==========================================
// 🪄 RELIEF, CAVITY & 1-CLICK MEDALLION MASTER
// FIXED: Slot #1 (index 0) now works! Added Axis selector (Auto/X/Y/Z)!
// ==========================================
let reliefDepthAxis = 'z';
let reliefMinVal = 0, reliefMaxVal = 1, reliefSpan = 1;
let reliefPreviewRaf = null;
let cavityPreviewRaf = null;

function updateReliefAxisBounds(axisChoice) {
    if (!currentMesh) return;
    const geom = currentMesh.geometry;
    geom.computeBoundingBox();
    const box = geom.boundingBox;
    const size = new THREE.Vector3();
    box.getSize(size);

    if (!axisChoice || axisChoice === 'auto') {
        reliefDepthAxis = 'z';
        let minDim = size.z;
        if (size.y < minDim) { reliefDepthAxis = 'y'; minDim = size.y; }
        if (size.x < minDim) { reliefDepthAxis = 'x'; minDim = size.x; }
    } else {
        reliefDepthAxis = axisChoice;
    }
    reliefMinVal = box.min[reliefDepthAxis];
    reliefMaxVal = box.max[reliefDepthAxis];
    reliefSpan = Math.max(0.001, reliefMaxVal - reliefMinVal);
}

function onReliefAxisChange(val) {
    updateReliefAxisBounds(val);
    previewReliefThreshold();
}

function openReliefModal() {
    if (!currentMesh) { showToast(currentLang === 'fr' ? "Chargez un modèle !" : "Please load a 3D model first!"); return; }
    const axisSel = document.getElementById('relief-axis-select');
    if (axisSel) axisSel.value = 'auto';
    updateReliefAxisBounds('auto');
    document.getElementById('slider-relief-depth').value = 50;
    populateSlotDropdowns();
    previewReliefThreshold(50);
    document.getElementById('relief-modal').style.display = 'flex';
}

function closeReliefModal() {
    if (reliefPreviewRaf) cancelAnimationFrame(reliefPreviewRaf);
    const m = document.getElementById('relief-modal');
    if (m) m.style.display = '';
    updateMeshVisualColors();
}

function autoDetectReliefPlate() {
    if (!currentMesh) return;
    const geom = currentMesh.geometry;
    const posAttr = geom.attributes.position;
    const faceCount = (posAttr.count / 3) | 0;
    const getter = reliefDepthAxis === 'x' ? 'getX' : (reliefDepthAxis === 'y' ? 'getY' : 'getZ');

    const bins = new Uint32Array(50);
    for (let f = 0; f < faceCount; f++) {
        const idx = f * 3;
        const avg = (posAttr[getter](idx) + posAttr[getter](idx + 1) + posAttr[getter](idx + 2)) * 0.3333333;
        const ratio = Math.max(0, Math.min(0.999, (avg - reliefMinVal) / reliefSpan));
        bins[(ratio * 50) | 0]++;
    }
    let maxBin = 0, maxVal = 0;
    for (let i = 0; i < 48; i++) {
        if (bins[i] > maxVal) { maxVal = bins[i]; maxBin = i; }
    }
    const detectedPct = Math.min(95, Math.max(5, Math.round(((maxBin + 2) / 50) * 100)));
    document.getElementById('slider-relief-depth').value = detectedPct;
    previewReliefThreshold(detectedPct);
    showToast(currentLang === 'fr' ? `Plaque détectée à ${detectedPct}%` : `Base plate detected at ${detectedPct}% height!`);
}

function invertReliefSlots() {
    const b = document.getElementById('relief-base-slot');
    const e = document.getElementById('relief-emboss-slot');
    const temp = b.value; b.value = e.value; e.value = temp;
    previewReliefThreshold();
}

function parseSlotSelectSafe(elId, fallback) {
    const el = document.getElementById(elId);
    if (!el) return fallback;
    const n = parseInt(el.value, 10);
    return isNaN(n) ? fallback : n;
}

function previewReliefThreshold(pct) {
    if (pct === undefined) pct = parseFloat(document.getElementById('slider-relief-depth').value);
    const threshold = reliefMinVal + reliefSpan * (pct / 100);
    const mmFromBase = (reliefSpan * (pct / 100)).toFixed(2);
    document.getElementById('relief-val-readout').innerText = `${mmFromBase} mm (${pct}% • ${reliefDepthAxis.toUpperCase()})`;

    if (reliefPreviewRaf) cancelAnimationFrame(reliefPreviewRaf);
    reliefPreviewRaf = requestAnimationFrame(() => {
        if (!currentMesh) return;
        const rm = document.getElementById('relief-modal');
        if (rm && rm.style.display !== 'flex') return;
        const geom = currentMesh.geometry;
        const posAttr = geom.attributes.position;
        const colorAttr = geom.attributes.color;
        if (!colorAttr) return;
        const colArr = colorAttr.array;
        const faceCount = (posAttr.count / 3) | 0;
        const getter = reliefDepthAxis === 'x' ? 'getX' : (reliefDepthAxis === 'y' ? 'getY' : 'getZ');

        const baseSlot = Math.max(0, Math.min(filamentSlots.length - 1, parseSlotSelectSafe('relief-base-slot', 0)));
        const embossSlot = Math.max(0, Math.min(filamentSlots.length - 1, parseSlotSelectSafe('relief-emboss-slot', Math.min(1, filamentSlots.length - 1))));
        const rgbBase = slotRgbFloats[baseSlot] || slotRgbFloats[0];
        const rgbEmboss = slotRgbFloats[embossSlot] || slotRgbFloats[0];

        for (let f = 0; f < faceCount; f++) {
            const idx = f * 3;
            const avg = (posAttr[getter](idx) + posAttr[getter](idx + 1) + posAttr[getter](idx + 2)) * 0.3333333;
            const locked = (typeof canPaintFace === 'function' && !canPaintFace(f));
            const rgb = locked ? (slotRgbFloats[triangleColors[f]] || slotRgbFloats[0]) : (avg > threshold ? rgbEmboss : rgbBase);
            const base = f * 9;
            colArr[base]     = rgb[0]; colArr[base + 1] = rgb[1]; colArr[base + 2] = rgb[2];
            colArr[base + 3] = rgb[0]; colArr[base + 4] = rgb[1]; colArr[base + 5] = rgb[2];
            colArr[base + 6] = rgb[0]; colArr[base + 7] = rgb[1]; colArr[base + 8] = rgb[2];
        }
        colorAttr.needsUpdate = true;
        if (typeof window.requestRender === 'function') window.requestRender();
    });
}

function applyReliefColoring() {
    if (!currentMesh || !triangleColors) return;
    if (typeof _clearActiveOverlaysForPaint === 'function') _clearActiveOverlaysForPaint();
    const pct = parseFloat(document.getElementById('slider-relief-depth').value);
    const threshold = reliefMinVal + reliefSpan * (pct / 100);

    // Exact razor-sharp plane split along relief boundary so relief text/emblems never stair-step!
    let didGeoChange = false;
    if (typeof splitMeshAlongPlanesBatch === 'function') {
        didGeoChange = !!splitMeshAlongPlanesBatch(reliefDepthAxis, [threshold]);
    }

    const geom = currentMesh.geometry;
    const posAttr = geom.attributes.position;
    const faceCount = (posAttr.count / 3) | 0;
    const getter = reliefDepthAxis === 'x' ? 'getX' : (reliefDepthAxis === 'y' ? 'getY' : 'getZ');

    const baseSlot = Math.max(0, Math.min(filamentSlots.length - 1, parseSlotSelectSafe('relief-base-slot', 0)));
    const embossSlot = Math.max(0, Math.min(filamentSlots.length - 1, parseSlotSelectSafe('relief-emboss-slot', Math.min(1, filamentSlots.length - 1))));

    for (let f = 0; f < faceCount; f++) {
        if (typeof canPaintFace === 'function' && !canPaintFace(f)) continue;
        const idx = f * 3;
        const avg = (posAttr[getter](idx) + posAttr[getter](idx + 1) + posAttr[getter](idx + 2)) * 0.3333333;
        triangleColors[f] = avg > threshold ? embossSlot : baseSlot;
    }

    if (reliefPreviewRaf) cancelAnimationFrame(reliefPreviewRaf);
    const rm = document.getElementById('relief-modal');
    if (rm) rm.style.display = '';
    updateMeshVisualColors();
    commitHistory(didGeoChange);
    showToast(translations[currentLang].toastReliefApplied);
}

function openCavityModal() {
    if (!currentMesh) { showToast(currentLang === 'fr' ? "Chargez un modèle !" : "Please load a 3D model first!"); return; }
    if (!curvatureScores || curvatureScores.length !== triangleColors.length) {
        if (typeof precomputeGeometryMetrics === 'function') precomputeGeometryMetrics(currentMesh.geometry);
    }
    populateSlotDropdowns();
    document.getElementById('slider-cavity-depth').value = 40;
    previewCavityLines(40);
    document.getElementById('cavity-modal').style.display = 'flex';
}

function closeCavityModal() {
    if (cavityPreviewRaf) cancelAnimationFrame(cavityPreviewRaf);
    const cm = document.getElementById('cavity-modal');
    if (cm) cm.style.display = '';
    updateMeshVisualColors();
}

function previewCavityLines(pct) {
    if (pct === undefined) pct = parseFloat(document.getElementById('slider-cavity-depth').value);
    document.getElementById('cavity-val-readout').innerText = `${pct}%`;

    if (cavityPreviewRaf) cancelAnimationFrame(cavityPreviewRaf);
    cavityPreviewRaf = requestAnimationFrame(() => {
        if (!currentMesh) return;
        const cm = document.getElementById('cavity-modal');
        if (cm && cm.style.display !== 'flex') return;
        if (!curvatureScores || curvatureScores.length !== triangleColors.length) {
            if (typeof precomputeGeometryMetrics === 'function') precomputeGeometryMetrics(currentMesh.geometry);
        }
        if (!curvatureScores) return;
        const geom = currentMesh.geometry;
        const colorAttr = geom.attributes.color;
        if (!colorAttr) return;

        const colArr = colorAttr.array;
        const faceCount = Math.min(curvatureScores.length, triangleColors.length);
        const targetSlot = Math.max(0, Math.min(filamentSlots.length - 1, parseSlotSelectSafe('cavity-slot-select', Math.min(2, filamentSlots.length - 1))));
        const rgbCavity = slotRgbFloats[targetSlot] || slotRgbFloats[0];
        const threshold = Math.max(0.03, (100 - pct) * 0.0068);

        for (let f = 0; f < faceCount; f++) {
            const unlocked = (typeof canPaintFace !== 'function' || canPaintFace(f));
            const isCavity = unlocked && curvatureScores[f] > threshold;
            const rgb = isCavity ? rgbCavity : (slotRgbFloats[triangleColors[f]] || slotRgbFloats[0]);
            const base = f * 9;
            colArr[base]     = rgb[0]; colArr[base + 1] = rgb[1]; colArr[base + 2] = rgb[2];
            colArr[base + 3] = rgb[0]; colArr[base + 4] = rgb[1]; colArr[base + 5] = rgb[2];
            colArr[base + 6] = rgb[0]; colArr[base + 7] = rgb[1]; colArr[base + 8] = rgb[2];
        }
        colorAttr.needsUpdate = true;
        if (typeof window.requestRender === 'function') window.requestRender();
    });
}

function applyCavityColoring() {
    if (!currentMesh || !triangleColors) return;
    if (typeof _clearActiveOverlaysForPaint === 'function') _clearActiveOverlaysForPaint();
    if (!curvatureScores || curvatureScores.length !== triangleColors.length) {
        if (typeof precomputeGeometryMetrics === 'function') precomputeGeometryMetrics(currentMesh.geometry);
    }
    if (!curvatureScores) return;
    const pct = parseFloat(document.getElementById('slider-cavity-depth').value);
    const faceCount = Math.min(curvatureScores.length, triangleColors.length);
    const targetSlot = Math.max(0, Math.min(filamentSlots.length - 1, parseSlotSelectSafe('cavity-slot-select', Math.min(2, filamentSlots.length - 1))));
    const threshold = Math.max(0.03, (100 - pct) * 0.0068);

    for (let f = 0; f < faceCount; f++) {
        if (typeof canPaintFace === 'function' && !canPaintFace(f)) continue;
        if (curvatureScores[f] > threshold) triangleColors[f] = targetSlot;
    }

    if (cavityPreviewRaf) cancelAnimationFrame(cavityPreviewRaf);
    const cm = document.getElementById('cavity-modal');
    if (cm) cm.style.display = '';
    updateMeshVisualColors();
    commitHistory(false);
    showToast(translations[currentLang].toastCavityApplied);
}

function oneClickMedallionMaster() {
    if (!currentMesh || !triangleColors) {
        showToast(currentLang === 'fr' ? "Veuillez d'abord charger un modèle 3D !" : "Please load a 3D model first!");
        return;
    }
    if (typeof _clearActiveOverlaysForPaint === 'function') _clearActiveOverlaysForPaint();
    if (!curvatureScores || curvatureScores.length !== triangleColors.length) {
        if (typeof precomputeGeometryMetrics === 'function') precomputeGeometryMetrics(currentMesh.geometry);
    }

    const geom = currentMesh.geometry;
    geom.computeBoundingBox();
    const box = geom.boundingBox;
    const size = new THREE.Vector3();
    box.getSize(size);

    let depthAxis = 'z';
    let minDim = size.z;
    if (size.y < minDim) { depthAxis = 'y'; minDim = size.y; }
    if (size.x < minDim) { depthAxis = 'x'; minDim = size.x; }

    const minVal = box.min[depthAxis];
    const maxVal = box.max[depthAxis];
    const depthSpan = Math.max(0.001, maxVal - minVal);
    const posAttr = geom.attributes.position;
    const faceCount = (posAttr.count / 3) | 0;
    const getter = depthAxis === 'x' ? 'getX' : (depthAxis === 'y' ? 'getY' : 'getZ');

    const bins = new Uint32Array(50);
    for (let f = 0; f < faceCount; f++) {
        const idx = f * 3;
        const avg = (posAttr[getter](idx) + posAttr[getter](idx + 1) + posAttr[getter](idx + 2)) * 0.3333333;
        const ratio = Math.max(0, Math.min(0.999, (avg - minVal) / depthSpan));
        bins[(ratio * 50) | 0]++;
    }
    let maxBin = 0, maxValCount = 0;
    for (let i = 0; i < 46; i++) {
        if (bins[i] > maxValCount) { maxValCount = bins[i]; maxBin = i; }
    }
    const plateThreshold = minVal + depthSpan * ((maxBin + 1.5) / 50);

    // Sort active slots by perceived luminance: darkest -> recessed cavities, mid -> base plate, brightest -> raised relief!
    const byLum = filamentSlots.map((s, i) => {
        const rgb = hexToRgb(s.color);
        return { i, lum: 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b };
    }).sort((a, b) => a.lum - b.lum);

    const cavitySlot = byLum[0].i;
    const reliefSlot = byLum[byLum.length - 1].i;
    const baseSlot = byLum.length >= 3 ? byLum[Math.floor(byLum.length / 2)].i : byLum[0].i;

    for (let f = 0; f < faceCount; f++) {
        if (typeof canPaintFace === 'function' && !canPaintFace(f)) continue;
        const idx = f * 3;
        const avg = (posAttr[getter](idx) + posAttr[getter](idx + 1) + posAttr[getter](idx + 2)) * 0.3333333;
        const isEngraved = curvatureScores && curvatureScores[f] > 0.25;

        if (isEngraved) triangleColors[f] = cavitySlot;
        else if (avg > plateThreshold) triangleColors[f] = reliefSlot;
        else triangleColors[f] = baseSlot;
    }

    updateMeshVisualColors();
    commitHistory(false);
    showToast(translations[currentLang].toastMasterApplied);
}

// ==========================================
// 🖼️ PHOTO DECAL PROJECTION v5.0
// Interactive Offset/Zoom/Rotate placement, >1024px downsampling, Perceptual 2-Color Barycentric Dithering!
// ==========================================
let loadedDecalImage = null;

function closeDecalGizmo() {
    // Cleanup hook for any active decal projector preview helper
    if (typeof window.requestRender === 'function') window.requestRender();
}

function updateDecalPlacementPreview() {
    const ox = parseFloat(document.getElementById('decal-offset-x')?.value || '0');
    const oy = parseFloat(document.getElementById('decal-offset-y')?.value || '0');
    const zm = parseFloat(document.getElementById('decal-zoom')?.value || '1');
    const rot = parseFloat(document.getElementById('decal-rotate')?.value || '0');
    const oxLbl = document.getElementById('val-decal-offset-x');
    const oyLbl = document.getElementById('val-decal-offset-y');
    const zmLbl = document.getElementById('val-decal-zoom');
    const rotLbl = document.getElementById('val-decal-rotate');
    if (oxLbl) oxLbl.textContent = `${ox}%`;
    if (oyLbl) oyLbl.textContent = `${oy}%`;
    if (zmLbl) zmLbl.textContent = `${zm.toFixed(2)}×`;
    if (rotLbl) rotLbl.textContent = `${rot}°`;
    const prevImg = document.getElementById('decal-img-preview');
    if (prevImg) {
        prevImg.style.transform = `translate(${ox * 0.5}%, ${-oy * 0.5}%) scale(${zm}) rotate(${rot}deg)`;
    }
}

function resetDecalPlacement() {
    const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setV('decal-offset-x', 0);
    setV('decal-offset-y', 0);
    setV('decal-zoom', 1);
    setV('decal-rotate', 0);
    updateDecalPlacementPreview();
}

function openDecalModal() {
    if (!currentMesh) { showToast(currentLang === 'fr' ? "Chargez un modèle !" : "Please load a 3D model first!"); return; }
    document.getElementById('decal-modal').style.display = 'flex';
    updateDecalPlacementPreview();
}

function closeDecalModal() {
    const dm = document.getElementById('decal-modal');
    if (dm) dm.style.display = '';
    closeDecalGizmo();
}

function handleDecalImageUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
            loadedDecalImage = img;
            document.getElementById('decal-img-preview').src = ev.target.result;
            document.getElementById('decal-preview-container').style.display = 'block';
            document.getElementById('btn-apply-decal').disabled = false;
            resetDecalPlacement();
        };
        img.onerror = () => {
            showToast(currentLang === 'fr' ? "Format d'image invalide." : "Invalid image format.");
        };
        img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
}

function applyDecalProjection() {
    if (!currentMesh || !loadedDecalImage) return;

    // Auto-subdivide low-poly models once or twice if user enabled crisp photo detail
    let didGeoChange = false;
    const autoSub = document.getElementById('decal-auto-subdivide')?.checked !== false;
    if (autoSub) {
        for (let pass = 0; pass < 2; pass++) {
            const fc = triangleColors.length;
            if (fc >= 18000) break;
            const allF = new Set();
            for (let f = 0; f < fc; f++) allF.add(f);
            if (subdivideFacesLocal(allF, 1, true)) didGeoChange = true;
            else break;
        }
        if (didGeoChange) precomputeGeometryMetrics(currentMesh.geometry);
    }

    // Downsample >1024px mobile/camera photos cleanly to prevent GPU/RAM spikes
    const rawW = loadedDecalImage.naturalWidth || loadedDecalImage.width || 256;
    const rawH = loadedDecalImage.naturalHeight || loadedDecalImage.height || 256;
    const MAX_DIM = 1024;
    const downScale = Math.min(1, MAX_DIM / Math.max(rawW, rawH));
    const w = Math.max(8, Math.round(rawW * downScale));
    const h = Math.max(8, Math.round(rawH * downScale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(loadedDecalImage, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h).data;

    const axisMode = document.getElementById('decal-project-axis')?.value || 'front';
    const scaleMode = document.getElementById('decal-scale-mode')?.value || 'fit';
    const ditherMode = document.getElementById('decal-dither-mode')?.value || 'direct';
    const frontOnly = document.getElementById('decal-front-only')?.checked !== false;
    const userOffX = (parseFloat(document.getElementById('decal-offset-x')?.value || '0') || 0) / 100;
    const userOffY = (parseFloat(document.getElementById('decal-offset-y')?.value || '0') || 0) / 100;
    const userZoom = Math.max(0.25, parseFloat(document.getElementById('decal-zoom')?.value || '1') || 1);
    const userRotRad = ((parseFloat(document.getElementById('decal-rotate')?.value || '0') || 0) * Math.PI) / 180;
    const cosRot = Math.cos(-userRotRad), sinRot = Math.sin(-userRotRad);

    const geom = currentMesh.geometry;
    geom.computeBoundingBox();
    const posAttr = geom.attributes.position;
    const faceCount = (posAttr.count / 3) | 0;
    if (!meshTopology || meshTopology.faceCount !== faceCount) {
        meshTopology = buildMeshTopology(geom);
    }

    // Build projection basis (uVec, vVec, viewDir) supporting front, top, side, AND real 'camera' view!
    let uVec = new THREE.Vector3(1, 0, 0);
    let vVec = new THREE.Vector3(0, 1, 0);
    let viewDir = new THREE.Vector3(0, 0, 1);

    if (axisMode === 'top') {
        uVec.set(1, 0, 0); vVec.set(0, 0, -1); viewDir.set(0, 1, 0);
    } else if (axisMode === 'side') {
        uVec.set(0, 0, -1); vVec.set(0, 1, 0); viewDir.set(1, 0, 0);
    } else if (axisMode === 'camera' && camera) {
        const invMat = new THREE.Matrix4().copy(currentMesh.matrixWorld).invert();
        uVec.set(1, 0, 0).applyQuaternion(camera.quaternion).transformDirection(invMat).normalize();
        vVec.set(0, 1, 0).applyQuaternion(camera.quaternion).transformDirection(invMat).normalize();
        viewDir.set(0, 0, 1).applyQuaternion(camera.quaternion).transformDirection(invMat).normalize();
    }

    let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
    const tmpP = new THREE.Vector3();
    for (let i = 0; i < posAttr.count; i++) {
        tmpP.fromBufferAttribute(posAttr, i);
        const u = tmpP.dot(uVec), v = tmpP.dot(vVec);
        if (u < uMin) uMin = u; if (u > uMax) uMax = u;
        if (v < vMin) vMin = v; if (v > vMax) vMax = v;
    }
    const uSpan = Math.max(0.001, uMax - uMin);
    const vSpan = Math.max(0.001, vMax - vMin);

    const imgAspect = w / Math.max(1, h);
    const boxAspect = uSpan / vSpan;
    let uScale = 1, vScale = 1, uOffset = 0, vOffset = 0;
    if (scaleMode === 'fit') {
        if (boxAspect > imgAspect) {
            uScale = boxAspect / imgAspect;
            uOffset = (1 - uScale) * 0.5;
        } else {
            vScale = imgAspect / boxAspect;
            vOffset = (1 - vScale) * 0.5;
        }
    } else if (scaleMode === 'fill') {
        if (boxAspect > imgAspect) {
            vScale = imgAspect / boxAspect;
            vOffset = (1 - vScale) * 0.5;
        } else {
            uScale = boxAspect / imgAspect;
            uOffset = (1 - uScale) * 0.5;
        }
    }

    const bayer4 = [
        [ 0 / 16,  8 / 16,  2 / 16, 10 / 16],
        [12 / 16,  4 / 16, 14 / 16,  6 / 16],
        [ 3 / 16, 11 / 16,  1 / 16,  9 / 16],
        [15 / 16,  7 / 16, 13 / 16,  5 / 16]
    ];
    const useDither = (ditherMode === 'bayer' || ditherMode === 'dither');
    if (typeof _clearActiveOverlaysForPaint === 'function') _clearActiveOverlaysForPaint();

    // Precompute flat slot RGB array once (ZERO per-face object allocations!)
    const nSlots = filamentSlots.length;
    const sR = new Float32Array(nSlots);
    const sG = new Float32Array(nSlots);
    const sB = new Float32Array(nSlots);
    for (let s = 0; s < nSlots; s++) {
        const fRgb = slotRgbFloats[s] || [1, 1, 1];
        sR[s] = fRgb[0]; sG[s] = fRgb[1]; sB[s] = fRgb[2];
    }

    const useOcclusionRay = !!(frontOnly && geom.boundsTree && typeof geom.boundsTree.raycastFirst === 'function');
    const occRay = useOcclusionRay ? new THREE.Ray() : null;
    const occEps = Math.max(0.06, Math.max(uSpan, vSpan) * 0.0012);
    const bayerCell = Math.max(0.6, Math.min(uSpan, vSpan) * 0.015);
    const fnArr = meshTopology.faceNormals;
    const fcArr = meshTopology.faceCenters;

    for (let f = 0; f < faceCount; f++) {
        if (typeof canPaintFace === 'function' && !canPaintFace(f)) continue;
        const f3 = f * 3;
        if (frontOnly && fnArr) {
            const dot = fnArr[f3] * viewDir.x + fnArr[f3 + 1] * viewDir.y + fnArr[f3 + 2] * viewDir.z;
            if (dot <= 0.1) continue;
        }

        const cx = fcArr[f3], cy = fcArr[f3 + 1], cz = fcArr[f3 + 2];
        const rawU = ((cx * uVec.x + cy * uVec.y + cz * uVec.z) - uMin) / uSpan;
        const rawV = 1 - ((cx * vVec.x + cy * vVec.y + cz * vVec.z) - vMin) / vSpan;

        // Apply interactive Offset, Zoom, and Rotation around center (0.5, 0.5)
        let cu = (rawU - 0.5 - userOffX) / userZoom;
        let cv = (rawV - 0.5 + userOffY) / userZoom;
        const ru = cu * cosRot - cv * sinRot + 0.5;
        const rv = cu * sinRot + cv * cosRot + 0.5;

        const uNorm = ru * uScale + uOffset;
        const vNorm = rv * vScale + vOffset;
        if (uNorm < 0 || uNorm > 1 || vNorm < 0 || vNorm > 1) continue;

        const px = Math.min(w - 1, Math.max(0, (uNorm * w) | 0));
        const py = Math.min(h - 1, Math.max(0, (vNorm * h) | 0));
        const pIdx = (py * w + px) * 4;
        if (imgData[pIdx + 3] < 50) continue;

        if (useOcclusionRay) {
            occRay.origin.set(cx + viewDir.x * occEps, cy + viewDir.y * occEps, cz + viewDir.z * occEps);
            occRay.direction.copy(viewDir);
            const occHit = typeof bvhRaycastFirstLocal === 'function'
                ? bvhRaycastFirstLocal(geom, occRay.origin, occRay.direction, occEps * 0.5, Infinity)
                : geom.boundsTree.raycastFirst(occRay, THREE.DoubleSide);
            if (occHit && occHit.distance > occEps * 0.5) continue;
        }

        const r = imgData[pIdx] / 255;
        const g = imgData[pIdx + 1] / 255;
        const b = imgData[pIdx + 2] / 255;

        if (useDither && nSlots >= 2) {
            // Perceptual 2-Color Barycentric Ordered Dithering: blends e.g. Red + Yellow -> Orange optically!
            let s1 = 0, s2 = 1, d1 = Infinity, d2 = Infinity;
            for (let s = 0; s < nSlots; s++) {
                const rm = (r + sR[s]) * 0.5;
                const dr = r - sR[s], dg = g - sG[s], db = b - sB[s];
                const dist = (2 + rm) * dr * dr + 4 * dg * dg + (3 - rm) * db * db;
                if (dist < d1) {
                    d2 = d1; s2 = s1;
                    d1 = dist; s1 = s;
                } else if (dist < d2) {
                    d2 = dist; s2 = s;
                }
            }
            // Project pixel RGB onto segment [C(s1), C(s2)] to obtain true optical mix weight t in [0..0.5]
            const vr = sR[s2] - sR[s1], vg = sG[s2] - sG[s1], vb = sB[s2] - sB[s1];
            const vLenSq = vr * vr + vg * vg + vb * vb;
            let mixT = 0;
            if (vLenSq > 1e-5) {
                mixT = ((r - sR[s1]) * vr + (g - sG[s1]) * vg + (b - sB[s1]) * vb) / vLenSq;
                mixT = Math.max(0, Math.min(0.5, mixT));
            }
            const bVal = (typeof sampleBayer3D === 'function')
                ? sampleBayer3D(cx, cy, cz, bayerCell)
                : bayer4[py & 3][px & 3];
            triangleColors[f] = (bVal < mixT) ? s2 : s1;
        } else {
            triangleColors[f] = findClosestSlotPerceptual(r, g, b);
        }
    }

    updateMeshVisualColors();
    commitHistory(didGeoChange);
    closeDecalModal();
    showToast(translations[currentLang].toastDecalApplied);
}
