#!/usr/bin/env node
/**
 * Studios-Pro Non-AR Studio Apps On-Page SEO Synchronizer
 * ========================================================
 * Safely maintains concise (<=155 char) meta descriptions, canonical URLs,
 * bespoke OpenGraph/Twitter tags, Analytics, and Schema.org JSON-LD across all
 * 27 non-AR apps under public/apps/*.
 *
 * STRICT SAFETY RULE: Explicitly skips `ar-viewer` (SHA-256 frozen per AGENTS.md).
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const APPS_DIR = path.join(ROOT, 'public', 'apps');
const FROZEN_SKIP = new Set(['ar-viewer']);

const APP_SEO = {
  'ap3d': {
    desc: 'Convert photos into watertight 3D STL lithophanes, LED lamps, Moon spheres & bas-reliefs in your browser with Studios-Pro. 100% local & free.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'DesignApplication',
    name: '3D Studio Pro'
  },
  'architect-pro-1': {
    desc: 'Free browser 2D/3D architectural floor plan CAD: magnetic wall snapping, AI multi-room layout, m² quotes & GLB/STL/DXF/AR export.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'DesignApplication',
    name: 'Architect Pro 1'
  },
  'architect-pro-2': {
    desc: 'Design multi-story 3D buildings with structural roofs, realistic daylighting, BIM materials & interactive walkthroughs online.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'DesignApplication',
    name: 'Architect Pro 2'
  },
  'artgen': {
    desc: 'Create vector drawings, procedural brand logos, 45+ artistic styles, DXF layer recoloring & 3D printable STL/OBJ/GLB reliefs online.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'DesignApplication',
    name: 'ArtGen Studio'
  },
  'aura-gen': {
    desc: 'Generate responsive HTML/Tailwind web layouts and interactive UI prototypes directly in your browser with AuraGen AI Studio.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'DeveloperApplication',
    name: 'AuraGen IDE'
  },
  'avatar-3d-studio': {
    desc: 'Turn any portrait photo into a 3D figurine, cake topper or medallion with 24 ultra-real models, Z-SLICE & Time-Lapse AMS .WEBM. 100% local.',
    og: 'https://studios-pro.com/og_avatar_3d_studio.jpg',
    cat: 'DesignApplication',
    name: 'Avatar 3D Studio',
    h1: 'Avatar 3D Studio — Photo to 3D Printable Figurine, Medallion & Bambu AMS 3MF'
  },
  'depth-maps': {
    desc: 'Extract 16-bit AI depth maps, watertight 3D STL reliefs, glowing lithophanes, Normal/AO PBR packs & CNC G-Code directly in Chrome.',
    og: 'https://studios-pro.com/og_new3d4d.jpg',
    cat: 'DesignApplication',
    name: 'AI Depth Maps Pro'
  },
  'design-pro-studio': {
    lang: 'en',
    desc: 'Draw 2D floor plans and design 3D PBR interiors in split-screen with smart doors/windows, live sun shadows, BOM quotes & 1:1 WebAR.',
    og: 'https://studios-pro.com/og_design_pro_studio.jpg',
    cat: 'DesignApplication',
    name: 'Design Pro Studio v4.0'
  },
  'dfx': {
    desc: 'Free Photo-to-DXF vectorizer, AutoCAD DXF/SVG viewer, single-line laser centerline tracer, contour healer & GRBL G-Code exporter.',
    og: 'https://studios-pro.com/og_vector_cnc.jpg',
    cat: 'DesignApplication',
    name: 'DFX Studio Pro'
  },
  'figure-builder': {
    desc: 'Build true volumetric 4D polytope sculptures, convert photos to 4D figures & export GLB, STL, OBJ, 60 FPS video & WebAR in browser.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'DesignApplication',
    name: '4D Figure Builder PRO'
  },
  'filament-painting-studio': {
    desc: 'Free browser HueForge alternative: Kubelka-Munk TD optics, Phone Camera TD calibration, 266+ spools & Bambu AMS auto-swap 3MF.',
    og: 'https://studios-pro.com/og_filament_painting_studio.jpg',
    cat: 'DesignApplication',
    name: '3D Filament Painting Studio'
  },
  'ia-architecte': {
    desc: 'Generate architectural floor plans and 3D house concepts online with AI assistance. Export CAD DXF blueprints and 3D models privately.',
    og: 'https://studios-pro.com/og_design_pro_studio.jpg',
    cat: 'DesignApplication',
    name: 'IA Architecte'
  },
  'jewelry-pro': {
    desc: '1:1 mm precision 3D jewelry CAD: design castable rings, signets, bridal stacks & GIA gems with finger try-on and watertight STL.',
    og: 'https://studios-pro.com/og_jewelry_maker_pro.jpg',
    cat: 'DesignApplication',
    name: 'Jewelry Maker Pro'
  },
  'maker7': {
    desc: '17-in-1 1:1 mm browser CAD workshop: finger-joint laser boxes, involute gears, 3D mazes, lithophanes, Voronoi lamps & G-Code simulator.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'DesignApplication',
    name: 'Maker Studio 7'
  },
  'mech-gen-pro': {
    desc: '28-in-1 ISO/DIN 1:1 mm mechanical CAD: spur/helical/planetary gears, bolts, bearings, GT2 pulleys & NEMA mounts to STL/DXF/SVG.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'DesignApplication',
    name: 'Mech Gen Pro'
  },
  'multicolor-3mf-painter': {
    desc: 'Paint STL and 3MF models online for Bambu Lab AMS & OrcaSlicer with AI Auto-Color, smart fill & multi-part 3MF export.',
    og: 'https://studios-pro.com/og_multicolor_3mf_painter.jpg',
    cat: 'DesignApplication',
    name: 'MultiColor 3MF Painter'
  },
  'music-composer': {
    desc: 'Play polyphonic synths, layer BPM-locked loops, drive 3D audio-reactive visualizers & export studio WAV and video in browser.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'MultimediaApplication',
    name: '4D Music Composer v4.0'
  },
  'new3d4d': {
    desc: 'Photo to ultra-smooth 3D bas-relief, cameo coin, lithophane lamp, multi-color 3MF & 60 FPS animated 4D GLB exporter in browser.',
    og: 'https://studios-pro.com/og_new3d4d.jpg',
    cat: 'DesignApplication',
    name: 'New 3D 4D Studio Ultra'
  },
  'polymorph-3d': {
    desc: 'Universal 3D converter (STL/OBJ/GLB/DXF) plus 3D watch tourbillons, Da Vinci Cryptex, Pepakura unfolder, flexi & Voronoi CAD.',
    og: 'https://studios-pro.com/og_polymorph_3d.jpg',
    cat: 'DesignApplication',
    name: 'PolyMorph 3D Studio'
  },
  'qr-wifi-coaster-generator': {
    desc: 'Parametric 3D printable & laser-cut scannable Wi-Fi, Airbnb, SEPA & menu QR coasters, stands & caddies in 3MF, STL & DXF.',
    og: 'https://studios-pro.com/og_3d_qr_coaster.jpg',
    cat: 'DesignApplication',
    name: '3D QR & Wi-Fi Coaster Generator'
  },
  'rules': {
    desc: 'Official Studios-Pro Site Rules, Terms of Service, Privacy Policy (GDPR & Quebec Law 25), Stripe billing & Commercial License.',
    og: 'https://studios-pro.com/og_banner.jpg',
    type: 'WebPage',
    name: 'Studios-Pro Site Rules & Terms'
  },
  'sandbox': {
    desc: 'Interactive falling-sand physics simulator, photo-to-sand mosaic art, standalone offline HTML & 3D AR wall relief exporter.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'MultimediaApplication',
    name: 'Zen Sandscape v4.5'
  },
  'scripting-live': {
    desc: 'Code parametric 3D CAD models live in JavaScript with CSG booleans, AI Code-to-3D, UI sliders & STL/OBJ/GLB/AR export.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'DeveloperApplication',
    name: 'Scripting Studio PRO v5.0'
  },
  'studio-3d-viewer': {
    desc: 'Free browser CAD inspector for STL, OBJ, GLB, GLTF, PLY & 3MF files with exact mm measurement, cross-section slicing & HTML export.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'DesignApplication',
    name: 'Omni-Viewer 3D & CAD'
  },
  'studio-pro': {
    desc: 'Fast browser 2D-to-3D/4D composer with 66+ creative modules. Import DXF, SVG, STL, OBJ, GLB & export STL, MP4, HTML & 1:1 WebAR.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'DesignApplication',
    name: 'Studio Pro 4D v4.5'
  },
  'studio-pro-2': {
    desc: '22-in-1 real-time 4D generative studio: voxel worlds, 3D UI cards, neon signs, TPMS gyroids & watertight STL/GLB/SVG export.',
    og: 'https://studios-pro.com/og_banner.jpg',
    cat: 'DesignApplication',
    name: 'Studio Pro 2'
  },
  'vector-cnc': {
    desc: 'Free Vector CNC & Laser CAM studio: convert photos, SVG & DXF to GRBL/Marlin G-Code, kerf offsets, 3D STL & machining simulation.',
    og: 'https://studios-pro.com/og_vector_cnc.jpg',
    cat: 'DesignApplication',
    name: 'Vector CNC Studio Pro'
  }
};

function escAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function upsertMeta(headInner, tagName, attrName, attrVal, contentVal) {
  const re = new RegExp(`<meta\\s+[^>]*${attrName}=["']${attrVal}["'][^>]*>`, 'i');
  const tag = `  <meta ${attrName}="${attrVal}" content="${escAttr(contentVal)}" />`;
  if (re.test(headInner)) {
    return headInner.replace(re, tag.trimStart());
  }
  return headInner + `\n${tag}`;
}

function upsertLinkCanonical(headInner, url) {
  const re = /<link\s+[^>]*rel=["']canonical["'][^>]*>/i;
  const tag = `  <link rel="canonical" href="${url}" />`;
  if (re.test(headInner)) return headInner.replace(re, tag.trimStart());
  return headInner + `\n${tag}`;
}

function buildJsonLd(slug, cfg, canonicalUrl, titleText) {
  if (cfg.type === 'WebPage') {
    return JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: cfg.name,
      url: canonicalUrl,
      description: cfg.desc,
      publisher: { '@type': 'Organization', name: 'Studios-Pro', url: 'https://studios-pro.com' }
    }, null, 2);
  }
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: cfg.name || titleText,
    url: canonicalUrl,
    operatingSystem: 'Web, Windows, macOS, Linux, iOS, Android',
    applicationCategory: cfg.cat || 'DesignApplication',
    description: cfg.desc,
    image: cfg.og,
    screenshot: cfg.og,
    offers: [
      { '@type': 'Offer', name: 'Free Tier (3D Design & 1 Verified STL Test)', price: '0.00', priceCurrency: 'USD' },
      { '@type': 'Offer', name: 'Studios-Pro Premium', price: '10.00', priceCurrency: 'USD' }
    ],
    publisher: { '@type': 'Organization', name: 'Studios-Pro', url: 'https://studios-pro.com' }
  }, null, 2);
}

let updated = 0;
for (const entry of fs.readdirSync(APPS_DIR, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const slug = entry.name;
  if (FROZEN_SKIP.has(slug)) {
    console.log(`[SKIP-FROZEN] public/apps/${slug}/`);
    continue;
  }
  const cfg = APP_SEO[slug];
  if (!cfg) {
    console.warn(`[WARN] No SEO config for app ${slug}`);
    continue;
  }
  if (cfg.desc.length > 160) {
    throw new Error(`Description too long (${cfg.desc.length} chars) for ${slug}`);
  }
  const htmlPath = path.join(APPS_DIR, slug, 'index.html');
  if (!fs.existsSync(htmlPath)) continue;

  let src = fs.readFileSync(htmlPath, 'utf8');
  const orig = src;

  if (cfg.lang) {
    src = src.replace(/<html\s+lang=["'][^"']*["']>/i, `<html lang="${cfg.lang}">`);
  }

  const headMatch = src.match(/<head>([\s\S]*?)<\/head>/i);
  if (!headMatch) throw new Error(`No <head> in ${slug}`);
  let head = headMatch[1];

  const titleMatch = head.match(/<title>([\s\S]*?)<\/title>/i);
  const titleText = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : `${cfg.name} | Studios-Pro`;
  const canonicalUrl = `https://studios-pro.com/apps/${slug}/`;

  head = upsertMeta(head, 'meta', 'name', 'description', cfg.desc);
  head = upsertMeta(head, 'meta', 'name', 'robots', 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1');
  head = upsertLinkCanonical(head, canonicalUrl);
  head = upsertMeta(head, 'meta', 'property', 'og:type', 'website');
  head = upsertMeta(head, 'meta', 'property', 'og:site_name', 'Studios-Pro');
  head = upsertMeta(head, 'meta', 'property', 'og:url', canonicalUrl);
  head = upsertMeta(head, 'meta', 'property', 'og:title', titleText.replace(/&amp;/g, '&'));
  head = upsertMeta(head, 'meta', 'property', 'og:description', cfg.desc);
  head = upsertMeta(head, 'meta', 'property', 'og:image', cfg.og);
  head = upsertMeta(head, 'meta', 'name', 'twitter:card', 'summary_large_image');
  head = upsertMeta(head, 'meta', 'name', 'twitter:title', titleText.replace(/&amp;/g, '&'));
  head = upsertMeta(head, 'meta', 'name', 'twitter:description', cfg.desc);
  head = upsertMeta(head, 'meta', 'name', 'twitter:image', cfg.og);

  if (!/sp-analytics\.js/i.test(head)) {
    head += `\n  <script defer src="/js/sp-analytics.js"></script>`;
  }

  // Ensure JSON-LD exists; upgrade auto-managed id="sp-app-jsonld" if present
  const jsonLdScript = `  <script id="sp-app-jsonld" type="application/ld+json">\n${buildJsonLd(slug, cfg, canonicalUrl, titleText.replace(/&amp;/g, '&'))}\n  </script>`;
  if (/<script[^>]*id=["']sp-app-jsonld["'][^>]*>[\s\S]*?<\/script>/i.test(head)) {
    head = head.replace(/[ \t]*<script[^>]*id=["']sp-app-jsonld["'][^>]*>[\s\S]*?<\/script>/i, jsonLdScript);
  } else if (!/application\/ld\+json/i.test(head)) {
    head += `\n${jsonLdScript}`;
  }

  src = src.replace(/<head>[\s\S]*?<\/head>/i, `<head>${head.replace(/\s+$/, '')}\n</head>`);

  // Add accessible <h1> if missing (e.g., avatar-3d-studio)
  if (cfg.h1 && !/<h1\b/i.test(src)) {
    src = src.replace(/<body([^>]*)>/i, `<body$1>\n  <h1 style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;">${cfg.h1}</h1>`);
  }

  if (src !== orig) {
    fs.writeFileSync(htmlPath, src, 'utf8');
    updated++;
    console.log(`[UPDATED] public/apps/${slug}/index.html`);
  }
}
console.log(`Done. Updated ${updated} non-AR app index.html files (ar-viewer strictly untouched).`);
