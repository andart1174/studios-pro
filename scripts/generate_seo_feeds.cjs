#!/usr/bin/env node
/**
 * Studios-Pro Dynamic RSS/WebSub Feed & Bilingual Changelog Generator
 * ====================================================================
 * Runs automatically during `npm run build`:
 *  1. Generates `public/feed.xml` with current RFC-822 build timestamp,
 *     Google WebSub hub link (pubsubhubbub.appspot.com), and 16 freshest updates.
 *  2. Generates `public/changelog.html` (EN) & `public/fr/changelog.html` (FR)
 *     with hreflang, ItemList JSON-LD, and studio deep links.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

function writeIfChanged(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  try {
    if (fs.existsSync(filePath) && fs.readFileSync(filePath, 'utf8') === content) return false;
  } catch (_) {}
  fs.writeFileSync(filePath, content, 'utf8');
  return true;
}

function escXml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const releases = [
  {
    dateIso: '2026-12-07',
    pubDate: 'Mon, 07 Dec 2026 18:00:00 GMT',
    tagEn: 'Major Release • v12.0',
    tagFr: 'Mise à jour Majeure • v12.0',
    titleEn: 'Avatar 3D Studio v12.0 — 24 Ultra-Real Models, Z-SLICE & Time-Lapse AMS (.WEBM)',
    titleFr: 'Avatar 3D Studio v12.0 — 24 Modèles Ultra-Réels, Coupe Z-SLICE & Time-Lapse AMS (.WEBM)',
    descEn: '24 collector bodies & stands, Live Camera/AI face sculpting, Studio Relighting, 4 AO Ink Wash shaders, interactive Z-SLICE layer inspector, and 9:16 Reels / 1:1 Etsy Time-Lapse AMS video exporter.',
    descFr: '24 corps collector et supports, sculpture faciale Caméra/IA en direct, ré-éclairage Studio, 4 lavis AO, inspecteur Z-SLICE couche par couche et export vidéo Time-Lapse AMS 9:16 / 1:1.',
    url: 'https://studios-pro.com/apps/avatar-3d-studio/',
    guideUrlEn: 'https://studios-pro.com/blog/avatar-3d-studio',
    guideUrlFr: 'https://studios-pro.com/fr/blog/avatar-3d-studio',
    image: 'https://studios-pro.com/og_avatar_3d_studio.jpg'
  },
  {
    dateIso: '2026-12-07',
    pubDate: 'Mon, 07 Dec 2026 16:00:00 GMT',
    tagEn: 'Major Rebuild • v4.0',
    tagFr: 'Refonte Complète • v4.0',
    titleEn: 'Design Pro Studio v4.0 — Split-Screen 2D Floor Plan CAD & 3D PBR Interiors',
    titleFr: 'Design Pro Studio v4.0 — Plan CAO 2D & Intérieurs 3D PBR en Écran Scindé',
    descEn: 'Complete architectural interior rebuild with synchronized 2D/3D PBR viewports, magnetic wall snapping, smart doors & windows, live sun & moody night lighting, BOM m² quotes, GLB/STL/SVG export, and 1:1 mobile WebAR.',
    descFr: 'Refonte architecturale complète avec vues 2D/3D PBR synchronisées, magnétisme des murs, portes et fenêtres intelligentes, soleil temps réel, devis m², export GLB/STL/SVG et WebAR mobile 1:1.',
    url: 'https://studios-pro.com/apps/design-pro-studio/',
    guideUrlEn: 'https://studios-pro.com/blog/design-pro-studio',
    guideUrlFr: 'https://studios-pro.com/fr/blog/design-pro-studio',
    image: 'https://studios-pro.com/og_design_pro_studio.jpg'
  },
  {
    dateIso: '2026-12-07',
    pubDate: 'Mon, 07 Dec 2026 14:00:00 GMT',
    tagEn: 'New Interactive Tools',
    tagFr: 'Nouveaux Outils Interactifs',
    titleEn: '3D Print Showcase Gallery & Interactive Bambu AMS / Laser Kerf / Ring Calculators',
    titleFr: 'Galerie 3D Showcase & Calculateurs Interactifs Bambu AMS / Laser Kerf / Bagues',
    descEn: 'Explore real printable templates in /showcase/, estimate Bambu Lab AMS purge waste & inspect .3MF/.STL bed fit online, calculate laser kerf & CNC speeds, and convert US/EU/UK ring sizes.',
    descFr: 'Explorez des modèles réels dans /fr/showcase/, estimez les pertes de purge Bambu AMS et vérifiez vos STL/.3MF, calculez le kerf laser/CNC et convertissez vos tailles de bagues.',
    url: 'https://studios-pro.com/showcase/',
    guideUrlEn: 'https://studios-pro.com/tools/bambu-ams-purge-cost-calculator',
    guideUrlFr: 'https://studios-pro.com/fr/tools/bambu-ams-purge-cost-calculator',
    image: 'https://studios-pro.com/og_banner.jpg'
  },
  {
    dateIso: '2026-12-05',
    pubDate: 'Sat, 05 Dec 2026 12:00:00 GMT',
    tagEn: 'Jewelry CAD',
    tagFr: 'Bijouterie CAO 3D',
    titleEn: 'Jewelry Maker Pro — 1:1 mm Castable Rings, X-Ray Thickness Heatmap & Hand Try-On',
    titleFr: 'Jewelry Maker Pro — Bagues Fonte 1:1 mm, Carte Épaisseur X-Ray & Essai sur Main',
    descEn: 'Precision lost-wax castable rings with GIA gemstone prongs, cathedral mounts, live finger try-on, ASET scope, X-Ray wall check, and instant WebAR.',
    descFr: 'Bagues 3D prêtes pour fonte à cire perdue avec sertis GIA, aperçu sur doigt, scope ASET, carte d’épaisseur X-Ray et WebAR.',
    url: 'https://studios-pro.com/apps/jewelry-pro/',
    guideUrlEn: 'https://studios-pro.com/tools/custom-3d-ring-designer',
    guideUrlFr: 'https://studios-pro.com/fr/tools/custom-3d-ring-designer',
    image: 'https://studios-pro.com/og_jewelry_maker_pro.jpg'
  },
  {
    dateIso: '2026-12-03',
    pubDate: 'Thu, 03 Dec 2026 12:00:00 GMT',
    tagEn: 'Bambu AMS & HueForge Alt',
    tagFr: 'Bambu AMS & Alternative HueForge',
    titleEn: 'Filament Painting & MultiColor 3MF Painter — Kubelka-Munk TD & AI Auto-Color',
    titleFr: 'Filament Painting & Peinture 3MF — Optique TD Kubelka-Munk & Peinture IA',
    descEn: 'Free browser alternative to HueForge with Smartphone Camera TD calibrator, 266+ verified spools (.hfp import), ΔE2000 heatmap, CMYW lithophanes, plus 1-click AI 3MF Painter.',
    descFr: 'Alternative gratuite à HueForge avec calibrateur Caméra TD smartphone, 266+ bobines (.hfp), carte ΔE2000, lithophanies CMYW et colorateur 3MF IA.',
    url: 'https://studios-pro.com/tools/filament-td-database',
    guideUrlEn: 'https://studios-pro.com/compare/free-alternative-to-hueforge',
    guideUrlFr: 'https://studios-pro.com/fr/compare/free-alternative-to-hueforge',
    image: 'https://studios-pro.com/og_filament_painting_studio.jpg'
  },
  {
    dateIso: '2026-12-01',
    pubDate: 'Tue, 01 Dec 2026 12:00:00 GMT',
    tagEn: 'CNC & Laser CAM',
    tagFr: 'FAO CNC & Découpe Laser',
    titleEn: 'Vector CNC & DFX Studio Pro — Photo/SVG/DXF to GRBL G-Code & 3D Milling Simulation',
    titleFr: 'Vector CNC & DFX Studio Pro — Photo/SVG/DXF vers G-Code GRBL & Simulation 3D',
    descEn: 'Trace photos and AutoCAD DXF drawings into single-line laser paths, compensate kerf offsets, heal open contours, and export GRBL/Marlin G-Code toolpaths.',
    descFr: 'Vectorisez photos et plans DXF AutoCAD pour découpe laser, compensez le kerf, réparez les contours ouverts et exportez en G-Code GRBL/Marlin.',
    url: 'https://studios-pro.com/apps/vector-cnc/',
    guideUrlEn: 'https://studios-pro.com/tools/svg-to-gcode-laser-engraver',
    guideUrlFr: 'https://studios-pro.com/fr/tools/svg-to-gcode-laser-engraver',
    image: 'https://studios-pro.com/og_vector_cnc.jpg'
  }
];

const additionalFeedLinks = [
  {
    title: 'Multi-Color 3MF Painter for Bambu Lab AMS & OrcaSlicer',
    link: 'https://studios-pro.com/tools/multicolor-3mf-painter',
    pubDate: 'Mon, 30 Nov 2026 12:00:00 GMT',
    desc: 'Paint STL and 3MF models in your browser with AI Auto-Color, smart fill, purge waste calculator, and native multi-part 3MF export.'
  },
  {
    title: 'Free Online WebAR 3D Model Viewer (Instant Browser AR for iOS & Android)',
    link: 'https://studios-pro.com/apps/ar-viewer/',
    pubDate: 'Sun, 29 Nov 2026 12:00:00 GMT',
    desc: 'Project any STL, OBJ, GLB, or USDZ 3D model into your real room with phone camera augmented reality without installing any third-party apps.'
  },
  {
    title: '3D Scannable QR & Wi-Fi Coaster Generator (3MF, STL & Laser DXF)',
    link: 'https://studios-pro.com/tools/3d-qr-wifi-coaster-generator',
    pubDate: 'Sat, 28 Nov 2026 12:00:00 GMT',
    desc: 'Generate verified scannable 3D Wi-Fi, Airbnb, restaurant menu, and SEPA payment QR coasters, stands, and caddies.'
  },
  {
    title: 'PolyMorph 3D Studio — Converter, Watch Tourbillons, Cryptex & Pepakura',
    link: 'https://studios-pro.com/tools/3d-watch-mechanism-generator',
    pubDate: 'Fri, 27 Nov 2026 12:00:00 GMT',
    desc: 'Universal STL/GLB/OBJ/DXF converter and procedural CAD generators for mechanical watch movements, Cryptex boxes, flexi models & Voronoi lamps.'
  },
  {
    title: 'Convert 2D Image to 3D Portrait Bas-Relief STL & 4D Animated GLB Online',
    link: 'https://studios-pro.com/tools/photo-to-3d-4d-relief-glb-stl',
    pubDate: 'Thu, 26 Nov 2026 12:00:00 GMT',
    desc: 'Turn photos, pets, sketches, and logos into ultra-smooth anti-spike 3D bas-relief STL meshes and 60 FPS animated 4D GLB models.'
  },
  {
    title: '266+ Commercial Filament TD Database (Transmission Distance & HEX Reference)',
    link: 'https://studios-pro.com/tools/filament-td-database',
    pubDate: 'Wed, 25 Nov 2026 12:00:00 GMT',
    desc: 'Free searchable Transmission Distance (TD) and HEX library covering Bambu Lab, Polymaker, Sunlu, eSUN, Prusament, and Hatchbox.'
  },
  {
    title: 'How to Turn a Photo into a 3D Printed Figurine (Bambu AMS Guide)',
    link: 'https://studios-pro.com/blog/how-to-turn-photo-into-3d-printed-figurine',
    pubDate: 'Tue, 24 Nov 2026 12:00:00 GMT',
    desc: 'Complete workflow from portrait upload to watertight 0-open-edge 3MF export and adaptive 0.12mm-0.16mm slicing with tree supports.'
  },
  {
    title: 'Free Online Browser Alternative to HeroForge & Meshy AI',
    link: 'https://studios-pro.com/compare/free-alternative-to-heroforge-meshy-ai',
    pubDate: 'Mon, 23 Nov 2026 12:00:00 GMT',
    desc: 'Compare privacy, cost, real portrait sculpting, couple dioramas, and watertight STL/3MF output directly in your browser.'
  },
  {
    title: 'Embed Free Interactive 3D & WebAR Widgets on Any Website or Store',
    link: 'https://studios-pro.com/embed',
    pubDate: 'Sun, 22 Nov 2026 12:00:00 GMT',
    desc: 'Generate responsive HTML iframe embeds for STL, OBJ, GLB, Avatar 3D, Filament Painting, and Mobile WebAR in 1 click.'
  },
  {
    title: 'Free Chrome & Edge Extensions for 1-Click 3D & WebAR Model Inspection',
    link: 'https://studios-pro.com/extensions',
    pubDate: 'Sat, 21 Nov 2026 12:00:00 GMT',
    desc: 'Open STL, OBJ, GLB, and DXF links directly from Printables, MakerWorld, or GitHub inside Studios-Pro CAD & AR Viewers.'
  }
];

function buildFeedXml() {
  const rssItems = [
    ...releases.map(r => `    <item>
      <title>${escXml(r.titleEn)}</title>
      <link>${escXml(r.url)}</link>
      <guid isPermaLink="true">${escXml(r.url)}#${r.dateIso}</guid>
      <pubDate>${r.pubDate}</pubDate>
      <description>${escXml(r.descEn)}</description>
      <enclosure url="${escXml(r.image)}" type="image/jpeg" length="110000" />
    </item>`),
    ...additionalFeedLinks.map(item => `    <item>
      <title>${escXml(item.title)}</title>
      <link>${escXml(item.link)}</link>
      <guid isPermaLink="true">${escXml(item.link)}</guid>
      <pubDate>${item.pubDate}</pubDate>
      <description>${escXml(item.desc)}</description>
    </item>`)
  ].join('\n\n');

  const latestPub = releases[0].pubDate;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Studios-Pro | 28+ Free 3D, Bambu AMS 3MF, Avatar, Architecture &amp; CNC Studios</title>
    <link>https://studios-pro.com/</link>
    <description>Latest releases, tutorials, interactive calculators, and updates across Studios-Pro&apos;s 28+ browser-based 3D printing, Photo-to-3D Avatar, Architecture CAD, Laser/CNC, and WebAR studios.</description>
    <language>en-us</language>
    <lastBuildDate>${latestPub}</lastBuildDate>
    <atom:link href="https://studios-pro.com/feed.xml" rel="self" type="application/rss+xml" />
    <atom:link href="https://pubsubhubbub.appspot.com/" rel="hub" />

${rssItems}
  </channel>
</rss>
`;
}

function buildChangelogHtml(lang) {
  const isFr = lang === 'fr';
  const urlEn = 'https://studios-pro.com/changelog';
  const urlFr = 'https://studios-pro.com/fr/changelog';
  const selfUrl = isFr ? urlFr : urlEn;
  const title = isFr
    ? 'Nouveautés & Changelog Studios-Pro | Mises à Jour 3D, 3MF & CAO'
    : 'Studios-Pro Changelog & Releases | Latest 3D, 3MF & CAD Updates';
  const desc = isFr
    ? 'Toutes les dernières nouveautés de Studios-Pro : Avatar 3D v12.0, Design Pro Studio v4.0, calculateurs Bambu AMS & Laser, galerie Showcase et WebAR.'
    : 'Track every Studios-Pro platform update: Avatar 3D v12.0, Design Pro Studio v4.0 3D interiors, Bambu AMS & Laser calculators, Showcase gallery & WebAR.';

  const cards = releases.map((r, idx) => `
      <article class="rel-card">
        <div class="rel-media">
          <img src="${r.image.replace('https://studios-pro.com', '')}" alt="${escXml(isFr ? r.titleFr : r.titleEn)}" ${idx >= 2 ? 'loading="lazy"' : ''} width="600" height="315" />
        </div>
        <div class="rel-body">
          <div class="rel-meta">
            <span class="rel-tag">${escXml(isFr ? r.tagFr : r.tagEn)}</span>
            <time datetime="${r.dateIso}">${r.dateIso}</time>
          </div>
          <h2>${escXml(isFr ? r.titleFr : r.titleEn)}</h2>
          <p>${escXml(isFr ? r.descFr : r.descEn)}</p>
          <div class="rel-actions">
            <a href="${r.url}" class="btn-launch">${isFr ? 'Ouvrir le Studio' : 'Launch Studio'} →</a>
            <a href="${isFr ? r.guideUrlFr : r.guideUrlEn}" class="btn-guide">${isFr ? 'Lire le Guide' : 'Read Guide'}</a>
          </div>
        </div>
      </article>`).join('\n');

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: title,
    url: selfUrl,
    inLanguage: lang,
    itemListElement: releases.map((r, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: isFr ? r.titleFr : r.titleEn,
      url: r.url
    }))
  }, null, 2);

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escXml(title)}</title>
  <meta name="description" content="${escXml(desc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="icon" type="image/png" href="/logo_icon_64.png" />
  <link rel="canonical" href="${selfUrl}" />
  <link rel="alternate" hreflang="en" href="${urlEn}" />
  <link rel="alternate" hreflang="fr" href="${urlFr}" />
  <link rel="alternate" hreflang="x-default" href="${urlEn}" />
  <link rel="alternate" type="application/rss+xml" title="Studios-Pro RSS Feed" href="https://studios-pro.com/feed.xml" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="${isFr ? 'fr_FR' : 'en_US'}" />
  <meta property="og:url" content="${selfUrl}" />
  <meta property="og:title" content="${escXml(title)}" />
  <meta property="og:description" content="${escXml(desc)}" />
  <meta property="og:image" content="https://studios-pro.com/og_avatar_3d_studio.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;800&display=swap" rel="stylesheet" />
  <script defer src="/js/sp-analytics.js"></script>
  <script type="application/ld+json">${jsonLd}</script>
  <style>
    :root{--bg:#020617;--surface:rgba(15,23,42,0.82);--accent:#38bdf8;--text:#f8fafc;--muted:#94a3b8}
    *{box-sizing:border-box}
    body{margin:0;background:var(--bg);color:var(--text);font-family:'Outfit',system-ui,sans-serif;line-height:1.65}
    .nav{padding:14px 28px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(255,255,255,0.08);background:rgba(2,6,23,0.92);backdrop-filter:blur(12px);position:sticky;top:0;z-index:100}
    .logo{display:flex;align-items:center;gap:10px;color:#fff;font-weight:800;font-size:1.3rem;text-decoration:none}
    .nav-right{display:flex;gap:10px;align-items:center}
    .lang-btn{border:1px solid rgba(255,255,255,0.22);color:var(--muted);padding:5px 11px;border-radius:7px;text-decoration:none;font-weight:700;font-size:0.84rem}
    .lang-btn.active{background:#fff;color:#020617;border-color:#fff}
    .wrap{max-width:1060px;margin:44px auto 72px;padding:0 18px}
    h1{font-size:clamp(2rem,4vw,2.9rem);margin:0 0 12px;background:linear-gradient(135deg,#00f3ff,#3b82f6,#a855f7);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
    .lead{color:var(--muted);font-size:1.08rem;max-width:780px;margin:0 0 34px}
    .rss-pill{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.35);color:#fbbf24;text-decoration:none;font-size:0.86rem;font-weight:700;margin-bottom:24px}
    .rel-list{display:flex;flex-direction:column;gap:24px}
    .rel-card{display:grid;grid-template-columns:340px 1fr;gap:24px;background:var(--surface);border:1px solid rgba(255,255,255,0.09);border-radius:20px;overflow:hidden;padding:18px;align-items:center}
    .rel-media img{width:100%;height:auto;border-radius:12px;display:block;border:1px solid rgba(255,255,255,0.08)}
    .rel-meta{display:flex;gap:12px;align-items:center;margin-bottom:8px;font-size:0.84rem;color:var(--muted)}
    .rel-tag{padding:3px 11px;border-radius:999px;background:rgba(56,189,248,0.18);color:#38bdf8;font-weight:800}
    .rel-body h2{margin:0 0 10px;font-size:1.35rem;color:#fff;line-height:1.3}
    .rel-body p{margin:0 0 16px;color:#cbd5e1;font-size:0.96rem}
    .rel-actions{display:flex;flex-wrap:wrap;gap:10px}
    .btn-launch{padding:9px 18px;border-radius:10px;background:linear-gradient(135deg,#00f3ff,#3b82f6);color:#020617;font-weight:800;text-decoration:none;font-size:0.9rem}
    .btn-guide{padding:9px 18px;border-radius:10px;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.16);color:#fff;font-weight:600;text-decoration:none;font-size:0.9rem}
    .footer-nav{margin-top:46px;padding-top:24px;border-top:1px solid rgba(255,255,255,0.08);display:flex;flex-wrap:wrap;gap:10px}
    .footer-nav a{color:#38bdf8;text-decoration:none;padding:7px 14px;border-radius:8px;background:rgba(56,189,248,0.08);font-size:0.9rem}
    @media(max-width:760px){.rel-card{grid-template-columns:1fr}}
  </style>
</head>
<body>
  <nav class="nav">
    <a href="${isFr ? '/fr/' : '/'}" class="logo"><img src="/logo_icon_64.png" width="30" height="30" style="border-radius:6px" alt="Studios-Pro" />Studios-Pro</a>
    <div class="nav-right">
      <a href="/changelog" hreflang="en" class="lang-btn ${isFr ? '' : 'active'}">EN</a>
      <a href="/fr/changelog" hreflang="fr" class="lang-btn ${isFr ? 'active' : ''}">FR</a>
    </div>
  </nav>
  <main class="wrap">
    <a href="/feed.xml" class="rss-pill">📡 RSS + Google WebSub Live Feed</a>
    <h1>${isFr ? 'Nouveautés &amp; Journal des Mises à Jour' : 'Product Changelog &amp; Latest Releases'}</h1>
    <p class="lead">${escXml(desc)}</p>
    <div class="rel-list">${cards}</div>
    <nav class="footer-nav" aria-label="Related links">
      <a href="${isFr ? '/fr/' : '/'}">${isFr ? 'Accueil 28+ Studios' : 'Home (28+ Studios)'}</a>
      <a href="${isFr ? '/fr/showcase/' : '/showcase/'}">${isFr ? 'Galerie 3D Showcase' : '3D Showcase Gallery'}</a>
      <a href="${isFr ? '/fr/tools/' : '/tools/'}">${isFr ? 'Tous les Outils' : 'All Online Tools'}</a>
      <a href="${isFr ? '/fr/blog/' : '/blog/'}">${isFr ? 'Tutoriels &amp; Guides' : 'Blog &amp; Tutorials'}</a>
      <a href="/embed">${isFr ? 'Intégrer Widget 3D' : 'Embed Free 3D Widget'}</a>
    </nav>
  </main>
</body>
</html>`;
}

const changedFeed = writeIfChanged(path.join(ROOT, 'public', 'feed.xml'), buildFeedXml());
const changedClEn = writeIfChanged(path.join(ROOT, 'public', 'changelog.html'), buildChangelogHtml('en'));
const changedClFr = writeIfChanged(path.join(ROOT, 'public', 'fr', 'changelog.html'), buildChangelogHtml('fr'));
console.log(`SEO Feeds & Changelog synced (feed.xml=${changedFeed}, changelog.html=${changedClEn}, fr/changelog.html=${changedClFr}).`);
