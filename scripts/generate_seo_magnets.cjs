#!/usr/bin/env node
/**
 * Studios-Pro High-CTR Traffic Magnets & Interactive Utility Pages Generator
 * =========================================================================
 * Generates EN & FR indexable acquisition magnets with Schema.org JSON-LD,
 * hreflang alternates, and 1-click studio funnels:
 *  1. Bambu AMS Purge Cost & .STL/.3MF Bed Fit Calculator
 *  2. Laser Kerf Compensation & CNC Speeds Reference Calculator
 *  3. 3D Print Ring Size (US/EU/UK/JP) & Resin Shrinkage Converter
 *  4. Public "Made with Studios-Pro" 3D Showcase & Templates Gallery (/showcase/)
 *  5. Free Website 3D/AR Embed Widget Generator (/embed)
 *  6. Chrome & Edge Browser Extensions Hub (/extensions)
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

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderShell({ lang, canonical, altEn, altFr, title, desc, ogImage, jsonLd, styles = '', bodyHtml, scriptHtml = '' }) {
  const isFr = lang === 'fr';
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="icon" type="image/png" href="/logo_icon_64.png" />
  <link rel="canonical" href="${canonical}" />
  <link rel="alternate" hreflang="en" href="${altEn}" />
  <link rel="alternate" hreflang="fr" href="${altFr}" />
  <link rel="alternate" hreflang="x-default" href="${altEn}" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="${isFr ? 'fr_FR' : 'en_US'}" />
  <meta property="og:locale:alternate" content="${isFr ? 'en_US' : 'fr_FR'}" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:image" content="${ogImage || 'https://studios-pro.com/og_banner.jpg'}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(desc)}" />
  <meta name="twitter:image" content="${ogImage || 'https://studios-pro.com/og_banner.jpg'}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <script defer src="/js/sp-analytics.js"></script>
  <script type="application/ld+json">${JSON.stringify(jsonLd, null, 2)}</script>
  <style>
    :root{--bg:#020617;--surface:rgba(15,23,42,0.82);--accent:#38bdf8;--accent2:#a855f7;--text:#f8fafc;--muted:#94a3b8}
    *{box-sizing:border-box}
    body{margin:0;background:var(--bg);color:var(--text);font-family:'Outfit',system-ui,sans-serif;line-height:1.65}
    .nav{padding:14px 28px;display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:1px solid rgba(255,255,255,0.08);background:rgba(2,6,23,0.92);backdrop-filter:blur(12px);position:sticky;top:0;z-index:100}
    .logo{display:flex;align-items:center;gap:10px;color:#fff;font-weight:800;font-size:1.3rem;text-decoration:none}
    .nav-links{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
    .nav-pill{padding:6px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.14);color:#e2e8f0;text-decoration:none;font-size:0.86rem;font-weight:600}
    .nav-pill:hover{border-color:var(--accent);color:var(--accent)}
    .lang-btn{border:1px solid rgba(255,255,255,0.22);color:var(--muted);padding:5px 11px;border-radius:7px;text-decoration:none;font-weight:700;font-size:0.84rem}
    .lang-btn.active{background:#fff;color:#020617;border-color:#fff}
    .wrap{max-width:1100px;margin:40px auto 72px;padding:0 18px}
    h1{font-size:clamp(1.95rem,4vw,2.85rem);margin:0 0 12px;line-height:1.18;background:linear-gradient(135deg,#00f3ff,#3b82f6,#a855f7);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
    .lead{color:var(--muted);font-size:1.08rem;max-width:820px;margin:0 0 28px}
    .panel{background:var(--surface);border:1px solid rgba(255,255,255,0.09);border-radius:18px;padding:24px;margin-bottom:24px}
    .grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px}
    .field label{display:block;font-size:0.84rem;font-weight:700;color:#cbd5e1;margin-bottom:6px}
    .field input,.field select,.field textarea{width:100%;padding:10px 12px;border-radius:10px;background:#0f172a;border:1px solid rgba(148,163,184,0.28);color:#fff;font-family:inherit;font-size:0.95rem}
    .stat-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:14px;margin-top:18px}
    .stat-box{background:rgba(2,6,23,0.72);border:1px solid rgba(56,189,248,0.25);border-radius:14px;padding:15px}
    .stat-box small{display:block;color:var(--muted);font-size:0.78rem;font-weight:700;text-transform:uppercase}
    .stat-box strong{display:block;font-size:1.4rem;color:#38bdf8;margin-top:4px}
    .cta-row{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px}
    .cta-primary{display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border-radius:999px;background:linear-gradient(135deg,#00f3ff,#3b82f6,#a855f7);color:#020617;font-weight:800;text-decoration:none;font-size:0.95rem;border:0;cursor:pointer}
    .cta-secondary{display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:999px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.35);color:#38bdf8;font-weight:700;text-decoration:none;font-size:0.92rem;cursor:pointer}
    .footer-nav{margin-top:44px;padding-top:24px;border-top:1px solid rgba(255,255,255,0.08);display:flex;flex-wrap:wrap;gap:10px}
    .footer-nav a{color:#38bdf8;text-decoration:none;padding:7px 14px;border-radius:8px;background:rgba(56,189,248,0.08);font-size:0.9rem}
    @media(max-width:640px){.nav{padding:12px 14px}}
    ${styles}
  </style>
</head>
<body>
  <nav class="nav">
    <a href="${isFr ? '/fr/' : '/'}" class="logo"><img src="/logo_icon_64.png" width="30" height="30" style="border-radius:6px" alt="Studios-Pro" />Studios-Pro</a>
    <div class="nav-links">
      <a href="${isFr ? '/fr/showcase/' : '/showcase/'}" class="nav-pill">${isFr ? 'Galerie 3D' : 'Showcase'}</a>
      <a href="${isFr ? '/fr/tools/' : '/tools/'}" class="nav-pill">${isFr ? 'Outils' : 'Tools'}</a>
      <a href="${isFr ? '/fr/blog/' : '/blog/'}" class="nav-pill">${isFr ? 'Tutoriels' : 'Blog'}</a>
      <a href="${altEn.replace('https://studios-pro.com', '')}" hreflang="en" class="lang-btn ${isFr ? '' : 'active'}">EN</a>
      <a href="${altFr.replace('https://studios-pro.com', '')}" hreflang="fr" class="lang-btn ${isFr ? 'active' : ''}">FR</a>
    </div>
  </nav>
  <main class="wrap">${bodyHtml}
    <nav class="footer-nav" aria-label="${isFr ? 'Navigation' : 'Footer Navigation'}">
      <a href="${isFr ? '/fr/' : '/'}">${isFr ? 'Accueil 28+ Studios' : 'Home (28+ Studios)'}</a>
      <a href="${isFr ? '/fr/showcase/' : '/showcase/'}">${isFr ? 'Galerie 3D Showcase' : '3D Showcase Gallery'}</a>
      <a href="${isFr ? '/fr/tools/bambu-ams-purge-cost-calculator' : '/tools/bambu-ams-purge-cost-calculator'}">${isFr ? 'Calculateur Purge Bambu AMS' : 'Bambu AMS Purge Calculator'}</a>
      <a href="${isFr ? '/fr/tools/laser-kerf-cnc-feeds-calculator' : '/tools/laser-kerf-cnc-feeds-calculator'}">${isFr ? 'Calculateur Kerf Laser & CNC' : 'Laser Kerf & CNC Calculator'}</a>
      <a href="${isFr ? '/fr/tools/base-donnees-td-filaments' : '/tools/filament-td-database'}">${isFr ? 'Base TD Filaments' : 'Filament TD Database'}</a>
      <a href="${isFr ? '/fr/changelog' : '/changelog'}">${isFr ? 'Nouveautés' : 'Changelog'}</a>
      <a href="/embed">${isFr ? 'Widget Embed 3D' : 'Embed 3D Widget'}</a>
      <a href="/extensions">${isFr ? 'Extensions Navigateur' : 'Browser Extensions'}</a>
    </nav>
  </main>
  ${scriptHtml}
</body>
</html>`;
}

// =========================================================================
// 1. BAMBU AMS PURGE COST & LIVE .STL / .3MF BED-FIT CALCULATOR
// =========================================================================
function buildAmsCalculator(lang) {
  const isFr = lang === 'fr';
  const urlEn = 'https://studios-pro.com/tools/bambu-ams-purge-cost-calculator';
  const urlFr = 'https://studios-pro.com/fr/tools/bambu-ams-purge-cost-calculator';
  const canonical = isFr ? urlFr : urlEn;
  const title = isFr
    ? 'Calculateur Purge Bambu AMS & Inspecteur STL/3MF Gratuit | Studios-Pro'
    : 'Bambu Lab AMS Purge Cost & STL/3MF Bed Fit Calculator | Studios-Pro';
  const desc = isFr
    ? 'Estimez gratuitement les pertes de purge Bambu AMS, changements de filament et coûts PLA, plus analyse instantanée STL/3MF pour A1 Mini, A1, P1S et X1C.'
    : 'Free Bambu Lab AMS flush/purge waste calculator & instant browser STL/3MF analyzer: check filament swaps, poop grams, print cost & 180mm/256mm bed compatibility.';

  const styles = `.dropzone{border:2px dashed rgba(56,189,248,0.45);border-radius:16px;padding:26px;text-align:center;background:rgba(56,189,248,0.06);cursor:pointer;transition:0.2s}
    .dropzone:hover,.dropzone.drag{background:rgba(56,189,248,0.14);border-color:#00f3ff}`;

  const bodyHtml = `
    <h1>${isFr ? 'Calculateur Purge Bambu AMS &amp; Inspecteur .STL / .3MF' : 'Bambu AMS Purge Cost Calculator &amp; .STL / .3MF Inspector'}</h1>
    <p class="lead">${esc(desc)}</p>

    <section class="panel">
      <h2 style="margin-top:0;color:#38bdf8;">${isFr ? '1. Calculateur de Purge &amp; Coût Multicouleur (AMS / MMU)' : '1. Multi-Color Filament Swap &amp; Purge Cost Estimator'}</h2>
      <div class="grid2">
        <div class="field"><label>${isFr ? 'Hauteur du modèle (mm)' : 'Model Height (mm)'}</label><input id="ams-h" type="number" value="150" min="5" max="400" /></div>
        <div class="field"><label>${isFr ? 'Hauteur de couche (mm)' : 'Layer Height (mm)'}</label><select id="ams-lh"><option value="0.08">0.08 mm (Extra Fine / HueForge)</option><option value="0.12">0.12 mm (Fine Detail)</option><option value="0.16" selected>0.16 mm (Optimal Avatar / Print)</option><option value="0.20">0.20 mm (Standard Fast)</option></select></div>
        <div class="field"><label>${isFr ? 'Nombre de couleurs actives (AMS)' : 'Active Filament Colors (AMS Slots)'}</label><input id="ams-cols" type="number" value="4" min="1" max="16" /></div>
        <div class="field"><label>${isFr ? 'Multiplicateur de purge (Volume)' : 'Flushing Volume Multiplier'}</label><select id="ams-flush"><option value="0.5">0.50 (Calibrated Eco Flush)</option><option value="0.7" selected>0.70 (Bambu Studio Balanced)</option><option value="1.0">1.00 (Stock Full Purge ~0.55g/swap)</option></select></div>
        <div class="field"><label>${isFr ? 'Prix bobine PLA / PETG ($ / kg)' : 'Spool Price ($ USD / kg)'}</label><input id="ams-price" type="number" value="20" min="5" max="120" /></div>
        <div class="field"><label>${isFr ? 'Poids net modèle (grammes)' : 'Model Net Filament Weight (g)'}</label><input id="ams-modelg" type="number" value="65" min="1" max="5000" /></div>
      </div>
      <div class="stat-row">
        <div class="stat-box"><small>${isFr ? 'Couches totales' : 'Total Layers'}</small><strong id="out-layers">938</strong></div>
        <div class="stat-box"><small>${isFr ? 'Changements AMS estimés' : 'Est. Filament Swaps'}</small><strong id="out-swaps">0</strong></div>
        <div class="stat-box"><small>${isFr ? 'Déchet purge estimé' : 'Purge Waste (Poop)'}</small><strong id="out-waste">0 g</strong></div>
        <div class="stat-box"><small>${isFr ? 'Coût total impression' : 'Total Material Cost'}</small><strong id="out-cost">$0.00</strong></div>
      </div>
      <div class="cta-row">
        <a href="/?ref=painter" class="cta-primary">🎨 ${isFr ? 'Ouvrir Peinture 3MF AI' : 'Open MultiColor 3MF Painter'}</a>
        <a href="/?ref=avatar" class="cta-secondary">🧑‍🚀 ${isFr ? 'Avatar 3D (Calculateur intégré)' : 'Avatar 3D Studio'}</a>
        <a href="/?ref=filament-painting-studio" class="cta-secondary">🌈 ${isFr ? 'Mode Économie Layer-Swap (0 purge)' : 'Layer-Swap Studio (Zero Waste)'}</a>
      </div>
    </section>

    <section class="panel">
      <h2 style="margin-top:0;color:#a855f7;">${isFr ? '2. Inspecteur Instantané .STL (100 % Local — Zéro Envoi Cloud)' : '2. Instant Browser .STL Bed-Fit Analyzer (100% Local)'}</h2>
      <div id="stl-drop" class="dropzone">
        <input id="stl-file" type="file" accept=".stl" hidden />
        <strong>📦 ${isFr ? 'Glissez un fichier .STL ici ou cliquez pour analyser dimensions & compatibilité plateau Bambu' : 'Drop a binary or ASCII .STL file here or click to inspect mm dimensions & Bambu Bed Fit'}</strong>
        <p style="margin:6px 0 0;color:var(--muted);font-size:0.88rem;">${isFr ? 'Calculé instantanément sur votre navigateur — aucun fichier envoyé.' : 'Computed instantly in your browser — zero server uploads.'}</p>
      </div>
      <div class="stat-row" id="stl-stats">
        <div class="stat-box"><small>${isFr ? 'Dimensions (L × P × H)' : 'Dimensions (W × D × H)'}</small><strong id="stl-dims">—</strong></div>
        <div class="stat-box"><small>${isFr ? 'Triangles' : 'Triangles'}</small><strong id="stl-tris">—</strong></div>
        <div class="stat-box"><small>Bambu A1 Mini (180³)</small><strong id="stl-mini">—</strong></div>
        <div class="stat-box"><small>X1C / P1S / A1 (256³)</small><strong id="stl-x1">—</strong></div>
      </div>
    </section>
  `;

  const scriptHtml = `<script>
  (function(){
    function calc(){
      var h = Math.max(1, parseFloat(document.getElementById('ams-h').value)||150);
      var lh = parseFloat(document.getElementById('ams-lh').value)||0.16;
      var cols = Math.max(1, parseInt(document.getElementById('ams-cols').value,10)||1);
      var mult = parseFloat(document.getElementById('ams-flush').value)||0.7;
      var price = Math.max(1, parseFloat(document.getElementById('ams-price').value)||20);
      var modG = Math.max(1, parseFloat(document.getElementById('ams-modelg').value)||65);
      var layers = Math.ceil(h / lh);
      var swaps = cols <= 1 ? 0 : Math.round(layers * (cols - 1) * 0.65);
      var wasteG = swaps * 0.55 * mult;
      var totalG = modG + wasteG;
      var cost = (totalG / 1000) * price;
      document.getElementById('out-layers').textContent = layers;
      document.getElementById('out-swaps').textContent = swaps;
      document.getElementById('out-waste').textContent = wasteG.toFixed(1) + ' g';
      document.getElementById('out-cost').textContent = '$' + cost.toFixed(2);
    }
    ['ams-h','ams-lh','ams-cols','ams-flush','ams-price','ams-modelg'].forEach(function(id){
      document.getElementById(id).addEventListener('input', calc);
      document.getElementById(id).addEventListener('change', calc);
    });
    calc();

    var drop = document.getElementById('stl-drop');
    var input = document.getElementById('stl-file');
    function parseStl(buf){
      var dv = new DataView(buf);
      var minX=1e9,minY=1e9,minZ=1e9,maxX=-1e9,maxY=-1e9,maxZ=-1e9,tris=0;
      if(buf.byteLength >= 84){
        var count = dv.getUint32(80, true);
        if(84 + count * 50 === buf.byteLength){
          tris = count;
          for(var i=0;i<count;i++){
            var off = 84 + i * 50 + 12;
            for(var v=0;v<3;v++){
              var x=dv.getFloat32(off,true), y=dv.getFloat32(off+4,true), z=dv.getFloat32(off+8,true);
              if(x<minX)minX=x;if(y<minY)minY=y;if(z<minZ)minZ=z;
              if(x>maxX)maxX=x;if(y>maxY)maxY=y;if(z>maxZ)maxZ=z;
              off += 12;
            }
          }
        }
      }
      if(!tris){
        var txt = new TextDecoder().decode(buf.slice(0, Math.min(buf.byteLength, 4000000)));
        var re = /vertex\\s+([-+0-9.eE]+)\\s+([-+0-9.eE]+)\\s+([-+0-9.eE]+)/g, m, verts=0;
        while((m=re.exec(txt))!==null){
          verts++;
          var vx=parseFloat(m[1]), vy=parseFloat(m[2]), vz=parseFloat(m[3]);
          if(vx<minX)minX=vx;if(vy<minY)minY=vy;if(vz<minZ)minZ=vz;
          if(vx>maxX)maxX=vx;if(vy>maxY)maxY=vy;if(vz>maxZ)maxZ=vz;
        }
        tris = Math.floor(verts/3);
      }
      if(!tris || !isFinite(minX)) return;
      var dx=(maxX-minX), dy=(maxY-minY), dz=(maxZ-minZ);
      document.getElementById('stl-dims').textContent = dx.toFixed(1)+'×'+dy.toFixed(1)+'×'+dz.toFixed(1)+' mm';
      document.getElementById('stl-tris').textContent = tris.toLocaleString();
      var fitMini = dx<=180 && dy<=180 && dz<=180;
      var fitX1 = dx<=256 && dy<=256 && dz<=256;
      document.getElementById('stl-mini').textContent = fitMini ? '✅ Fits 180³' : '⚠️ Scale Down';
      document.getElementById('stl-x1').textContent = fitX1 ? '✅ Fits 256³' : '⚠️ Scale Down';
    }
    drop.addEventListener('click', function(){ input.click(); });
    drop.addEventListener('dragover', function(e){ e.preventDefault(); drop.classList.add('drag'); });
    drop.addEventListener('dragleave', function(){ drop.classList.remove('drag'); });
    drop.addEventListener('drop', function(e){
      e.preventDefault(); drop.classList.remove('drag');
      if(e.dataTransfer.files[0]) e.dataTransfer.files[0].arrayBuffer().then(parseStl);
    });
    input.addEventListener('change', function(){
      if(input.files[0]) input.files[0].arrayBuffer().then(parseStl);
    });
  })();
  </script>`;

  return renderShell({
    lang, canonical, altEn: urlEn, altFr: urlFr, title, desc,
    ogImage: 'https://studios-pro.com/og_multicolor_3mf_painter.jpg',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: title, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Web', url: canonical, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: isFr ? 'Accueil' : 'Home', item: isFr ? 'https://studios-pro.com/fr/' : 'https://studios-pro.com/' },
        { '@type': 'ListItem', position: 2, name: isFr ? 'Outils' : 'Tools', item: isFr ? 'https://studios-pro.com/fr/tools/' : 'https://studios-pro.com/tools/' },
        { '@type': 'ListItem', position: 3, name: isFr ? 'Calculateur Purge Bambu AMS' : 'Bambu AMS Calculator', item: canonical }
      ]}
    ],
    styles, bodyHtml, scriptHtml
  });
}

// =========================================================================
// 2. LASER KERF COMPENSATION & CNC FEEDS/SPEEDS CALCULATOR
// =========================================================================
function buildLaserKerfCalculator(lang) {
  const isFr = lang === 'fr';
  const urlEn = 'https://studios-pro.com/tools/laser-kerf-cnc-feeds-calculator';
  const urlFr = 'https://studios-pro.com/fr/tools/laser-kerf-cnc-feeds-calculator';
  const canonical = isFr ? urlFr : urlEn;
  const title = isFr
    ? 'Calculateur Kerf Laser & Vitesses CNC (Bois/Acrylique) | Studios-Pro'
    : 'Free Laser Kerf Compensation & CNC Speeds Calculator | Studios-Pro';
  const desc = isFr
    ? 'Calculez le retrait kerf laser exact pour boîtes à encoches (contreplaqué, MDF, acrylique), vitesses mm/min et avances CNC pour LightBurn, LaserGRBL et Vector CNC.'
    : 'Calculate exact press-fit laser kerf compensation for finger-joint boxes (birch plywood, MDF, acrylic), speed/power settings & CNC router chip load online.';

  const bodyHtml = `
    <h1>${isFr ? 'Calculateur de Kerf Laser &amp; Vitesses Découpe / CNC' : 'Laser Kerf Compensation &amp; CNC Feeds Calculator'}</h1>
    <p class="lead">${esc(desc)}</p>

    <section class="panel">
      <div class="grid2">
        <div class="field"><label>${isFr ? 'Matériau &amp; Épaisseur' : 'Material &amp; Thickness'}</label>
          <select id="lk-mat">
            <option value="ply3">Baltic Birch Plywood — 3.0 mm</option>
            <option value="ply6">Baltic Birch Plywood — 6.0 mm</option>
            <option value="mdf3">MDF — 3.0 mm</option>
            <option value="acr3">Cast Acrylic — 3.0 mm</option>
            <option value="acr5">Cast Acrylic — 5.0 mm</option>
            <option value="hard6">Walnut / Cherry Hardwood — 6.0 mm</option>
          </select>
        </div>
        <div class="field"><label>${isFr ? 'Type de Machine Laser' : 'Laser / CNC Machine'}</label>
          <select id="lk-mach">
            <option value="diode10">10W Optical Diode (xTool / Sculpfun / Ortur)</option>
            <option value="diode20" selected>20W–40W High-Power Diode</option>
            <option value="co2_60">50W–60W CO2 Laser (Omtech / Thunder)</option>
            <option value="co2_100">80W–100W CO2 Laser</option>
          </select>
        </div>
        <div class="field"><label>${isFr ? 'Largeur nominale encoche (mm)' : 'Nominal Tab / Finger Width (mm)'}</label><input id="lk-tab" type="number" value="12.0" min="2" max="100" step="0.5" /></div>
        <div class="field"><label>${isFr ? 'Ajustement tolérance serrage' : 'Fit Preference'}</label><select id="lk-fit"><option value="0.02">Tight Press-Fit (Glue Optional)</option><option value="0" selected>Standard Clean Fit (PVA Wood Glue)</option><option value="-0.04">Loose Slip Fit (Easy Dry Assembly)</option></select></div>
      </div>

      <div class="stat-row">
        <div class="stat-box"><small>${isFr ? 'Kerf Laser estimé' : 'Estimated Beam Kerf'}</small><strong id="lk-kerf">0.14 mm</strong></div>
        <div class="stat-box"><small>${isFr ? 'Décalage CAO à appliquer' : 'CAD Offset per Edge'}</small><strong id="lk-offset">+0.07 mm</strong></div>
        <div class="stat-box"><small>${isFr ? 'Encoche ajustée' : 'Compensated Slot Width'}</small><strong id="lk-slot">11.86 mm</strong></div>
        <div class="stat-box"><small>${isFr ? 'Vitesse / Puissance / Passes' : 'Speed · Power · Passes'}</small><strong id="lk-spd">420 mm/min · 90% · 1x</strong></div>
      </div>

      <div class="cta-row">
        <a href="/?ref=mkr7" class="cta-primary">📦 ${isFr ? 'Créer une Boîte Laser (Maker Studio 7)' : 'Open Laser Box Generator (Maker 7)'}</a>
        <a href="/?ref=vcnc" class="cta-secondary">⚡ ${isFr ? 'Générer G-Code GRBL (Vector CNC)' : 'Generate GRBL G-Code (Vector CNC)'}</a>
        <a href="/?ref=dfx" class="cta-secondary">📐 ${isFr ? 'Inspecter DXF (DFX Studio)' : 'Inspect &amp; Heal DXF'}</a>
      </div>
    </section>
  `;

  const scriptHtml = `<script>
  (function(){
    var kerfMap = { diode10:0.11, diode20:0.14, co2_60:0.18, co2_100:0.22 };
    var recMap = {
      ply3:{ diode10:'260 mm/min · 95% · 1-2x', diode20:'480 mm/min · 90% · 1x', co2_60:'24 mm/s · 65% · 1x', co2_100:'35 mm/s · 50% · 1x' },
      ply6:{ diode10:'140 mm/min · 100% · 3x', diode20:'240 mm/min · 95% · 2x', co2_60:'12 mm/s · 80% · 1x', co2_100:'20 mm/s · 70% · 1x' },
      mdf3:{ diode10:'220 mm/min · 95% · 2x', diode20:'400 mm/min · 90% · 1x', co2_60:'20 mm/s · 70% · 1x', co2_100:'32 mm/s · 55% · 1x' },
      acr3:{ diode10:'Opaque Dark Only 160 mm/min · 2x', diode20:'Opaque Only 300 mm/min · 1x', co2_60:'18 mm/s · 65% · 1x', co2_100:'28 mm/s · 50% · 1x' },
      acr5:{ diode10:'Not Recommended (Use CO2)', diode20:'Opaque 160 mm/min · 2x', co2_60:'10 mm/s · 85% · 1x', co2_100:'18 mm/s · 70% · 1x' },
      hard6:{ diode10:'120 mm/min · 100% · 4x', diode20:'210 mm/min · 100% · 2x', co2_60:'10 mm/s · 85% · 1x', co2_100:'18 mm/s · 72% · 1x' }
    };
    function update(){
      var mat = document.getElementById('lk-mat').value;
      var mach = document.getElementById('lk-mach').value;
      var tab = parseFloat(document.getElementById('lk-tab').value)||12;
      var fit = parseFloat(document.getElementById('lk-fit').value)||0;
      var kerf = (kerfMap[mach]||0.15) + (mat==='acr5'||mat==='ply6'||mat==='hard6' ? 0.03 : 0);
      var effKerf = kerf + fit;
      document.getElementById('lk-kerf').textContent = kerf.toFixed(2) + ' mm';
      document.getElementById('lk-offset').textContent = '+' + (effKerf/2).toFixed(3) + ' mm';
      document.getElementById('lk-slot').textContent = (tab - effKerf).toFixed(2) + ' mm';
      document.getElementById('lk-spd').textContent = (recMap[mat] && recMap[mat][mach]) || 'Check test card';
    }
    ['lk-mat','lk-mach','lk-tab','lk-fit'].forEach(function(id){
      document.getElementById(id).addEventListener('change', update);
      document.getElementById(id).addEventListener('input', update);
    });
    update();
  })();
  </script>`;

  return renderShell({
    lang, canonical, altEn: urlEn, altFr: urlFr, title, desc,
    ogImage: 'https://studios-pro.com/og_vector_cnc.jpg',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: title, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Web', url: canonical, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: isFr ? 'Accueil' : 'Home', item: isFr ? 'https://studios-pro.com/fr/' : 'https://studios-pro.com/' },
        { '@type': 'ListItem', position: 2, name: isFr ? 'Outils' : 'Tools', item: isFr ? 'https://studios-pro.com/fr/tools/' : 'https://studios-pro.com/tools/' },
        { '@type': 'ListItem', position: 3, name: isFr ? 'Calculateur Kerf Laser' : 'Laser Kerf Calculator', item: canonical }
      ]}
    ],
    bodyHtml, scriptHtml
  });
}

// =========================================================================
// 3. 3D PRINT RING SIZE CONVERTER (US / EU / UK / JP) + RESIN SHRINKAGE
// =========================================================================
function buildRingConverter(lang) {
  const isFr = lang === 'fr';
  const urlEn = 'https://studios-pro.com/tools/ring-size-mm-3d-print-converter';
  const urlFr = 'https://studios-pro.com/fr/tools/ring-size-mm-3d-print-converter';
  const canonical = isFr ? urlFr : urlEn;
  const title = isFr
    ? 'Convertisseur Taille de Bague US/EU/UK en mm (Impression 3D) | Studios-Pro'
    : '3D Print Ring Size Converter (US, EU, UK, mm & Resin Shrinkage) | Studios-Pro';
  const desc = isFr
    ? 'Convertissez instantanément vos tailles de bagues US, EU, UK et JP en diamètre mm exact avec compensation de retrait pour résine calcinable SLA et fonte à cire perdue.'
    : 'Convert US, EU/ISO, UK, and JP ring sizes to exact millimeter diameter and circumference with SLA castable wax resin shrinkage scale factor for Jewelry Maker Pro.';

  const sizes = [
    ['5', '49', 'J 1/2', '9', 15.7], ['5.5', '50', 'K 1/2', '10', 16.1], ['6', '52', 'L 1/2', '12', 16.5],
    ['6.5', '53', 'M 1/2', '13', 16.9], ['7', '54', 'N 1/2', '14', 17.3], ['7.5', '55.5', 'O 1/2', '15', 17.7],
    ['8', '57', 'P 1/2', '16', 18.1], ['8.5', '58', 'Q 1/2', '17', 18.5], ['9', '59.5', 'R 1/2', '18', 18.9],
    ['9.5', '61', 'S 1/2', '19', 19.4], ['10', '62', 'T 1/2', '20', 19.8], ['10.5', '63.5', 'U 1/2', '22', 20.2],
    ['11', '64.5', 'V 1/2', '23', 20.6], ['12', '67.5', 'Y', '25', 21.4], ['13', '70', 'Z+1', '27', 22.2]
  ];
  const opts = sizes.map((s, i) => `<option value="${s[4]}" ${s[0]==='8'?'selected':''}>US ${s[0]} · EU ${s[1]} · UK ${s[2]} (${s[4]} mm)</option>`).join('');
  const tableRows = sizes.map(s => `<tr><td>US ${s[0]}</td><td>EU ${s[1]}</td><td>UK ${s[2]}</td><td>JP ${s[3]}</td><td><strong>${s[4].toFixed(1)} mm</strong></td><td>${(s[4]*Math.PI).toFixed(1)} mm</td></tr>`).join('');

  const bodyHtml = `
    <h1>${isFr ? 'Convertisseur Tailles de Bague US/EU/UK &amp; Compensation Résine 3D' : '3D Print Ring Size Converter (US / EU / UK) &amp; Shrinkage Calculator'}</h1>
    <p class="lead">${esc(desc)}</p>

    <section class="panel">
      <div class="grid2">
        <div class="field"><label>${isFr ? 'Sélectionner la taille de bague' : 'Select Target Ring Size'}</label><select id="rs-size">${opts}</select></div>
        <div class="field"><label>${isFr ? 'Compensation retrait impression / fonte (%)' : 'Resin / Casting Shrinkage Scale Factor (%)'}</label>
          <select id="rs-shrink">
            <option value="1.0">0.0% (Standard PLA / Trial Fit Print)</option>
            <option value="1.012" selected>+1.2% (SLA Wax Resin + Investment Shrink)</option>
            <option value="1.022">+2.2% (Heavy Sterling Silver / Gold Cast)</option>
          </select>
        </div>
      </div>
      <div class="stat-row">
        <div class="stat-box"><small>${isFr ? 'Diamètre intérieur réel' : 'Finished Inner Diameter'}</small><strong id="rs-diam">18.10 mm</strong></div>
        <div class="stat-box"><small>${isFr ? 'Circonférence (EU)' : 'Inner Circumference'}</small><strong id="rs-circ">56.9 mm</strong></div>
        <div class="stat-box"><small>${isFr ? 'Diamètre STL à imprimer' : '3D Print STL Target Ø'}</small><strong id="rs-stl">18.32 mm</strong></div>
      </div>
      <div class="cta-row">
        <a href="/?ref=jewelry-pro" class="cta-primary">💍 ${isFr ? 'Concevoir cette Bague (Jewelry Maker Pro)' : 'Design Custom Ring in Jewelry Maker Pro'}</a>
      </div>
    </section>

    <section class="panel" style="overflow-x:auto">
      <h2 style="margin-top:0;color:#f59e0b;">${isFr ? 'Tableau de Correspondance International' : 'International Ring Size Chart'}</h2>
      <table style="width:100%;border-collapse:collapse;text-align:left">
        <thead><tr style="border-bottom:1px solid rgba(255,255,255,0.14)"><th>US</th><th>EU / ISO</th><th>UK / AU</th><th>Japan</th><th>${isFr ? 'Diamètre' : 'Inner Ø'}</th><th>${isFr ? 'Circonférence' : 'Circumference'}</th></tr></thead>
        <tbody>${tableRows}</tbody>
      </table>
    </section>
  `;

  const scriptHtml = `<script>
  (function(){
    function up(){
      var d = parseFloat(document.getElementById('rs-size').value)||18.1;
      var f = parseFloat(document.getElementById('rs-shrink').value)||1.0;
      document.getElementById('rs-diam').textContent = d.toFixed(2) + ' mm';
      document.getElementById('rs-circ').textContent = (d*Math.PI).toFixed(1) + ' mm';
      document.getElementById('rs-stl').textContent = (d*f).toFixed(2) + ' mm';
    }
    document.getElementById('rs-size').addEventListener('change', up);
    document.getElementById('rs-shrink').addEventListener('change', up);
    up();
  })();
  </script>`;

  return renderShell({
    lang, canonical, altEn: urlEn, altFr: urlFr, title, desc,
    ogImage: 'https://studios-pro.com/og_jewelry_maker_pro.jpg',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: title, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Web', url: canonical, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }
    ],
    bodyHtml, scriptHtml
  });
}

// =========================================================================
// 4. PUBLIC "MADE WITH STUDIOS-PRO" 3D SHOWCASE GALLERY (/showcase/)
// =========================================================================
function buildShowcaseGallery(lang) {
  const isFr = lang === 'fr';
  const urlEn = 'https://studios-pro.com/showcase/';
  const urlFr = 'https://studios-pro.com/fr/showcase/';
  const canonical = isFr ? urlFr : urlEn;
  const title = isFr
    ? 'Galerie Showcase 3D, Architecture & CNC — Modèles Prêts à Personnaliser | Studios-Pro'
    : '3D Print, Avatar & Architecture Showcase Gallery | Studios-Pro';
  const desc = isFr
    ? 'Découvrez des figurines Avatar 3D, coupes Z-SLICE, plans 3D PBR Design Pro v4, bagues GIA et parcours CNC prêts à personnaliser et imprimer en 1 clic.'
    : 'Explore ready-to-customize 3D printable figurines, Z-SLICE cross-sections, 3D architectural floor plans, castable rings & laser CNC projects created with Studios-Pro.';

  const items = [
    { cat: 'avatar', img: '/showcase/img/avatar-astronaut.jpg', spec: '0.16mm · ~57g PLA · Bambu AMS 3MF', ref: 'avatar', tEn: 'Orbital Astronaut Custom Photo Figurine', tFr: 'Figurine Astronaute Orbital depuis Photo', dEn: 'Sculpted front portrait fitted onto an astronaut collector body with visor & AO wash.', dFr: 'Portrait sculpté depuis photo sur corps astronaute avec visière et lavis AO.' },
    { cat: 'avatar', img: '/showcase/img/avatar-zslice.jpg', spec: 'Z-SLICE Inspection · 150mm Height', ref: 'avatar', tEn: 'Live Z-SLICE Layer Check & Hollow Audit', tFr: 'Inspecteur de Coupe Z-SLICE & Audit 3D', dEn: 'Slice dynamically through any millimeter Z plane and export Time-Lapse AMS .WEBM.', dFr: 'Inspectez chaque coupe millimétrique en direct et générez un Time-Lapse AMS .WEBM.' },
    { cat: 'avatar', img: '/showcase/img/avatar-knight-ao.jpg', spec: '4 AO Ink Washes · 24 Models', ref: 'avatar', tEn: 'Royal Knight with Charcoal / Bronze AO Wash', tFr: 'Chevalier Royal avec Lavis AO Fusain / Bronze', dEn: 'Real-time Ambient Occlusion cavity ink washes and 1-click Multi-Color 3MF handoff.', dFr: 'Rendu lavis AO temps réel dans les creux et transfert 1-clic vers Peinture 3MF.' },
    { cat: 'arch', img: '/showcase/img/designpro-living.jpg', spec: '2D CAD + 3D PBR · Split-Screen', ref: 'desp', tEn: 'Modern Parisian Living Room (Design Pro v4)', tFr: 'Salon Parisien Moderne 3D PBR (Design Pro v4)', dEn: 'Synchronized 2D floor plan with smart doors, oak parquet, and ergonomic clearance zones.', dFr: 'Plan 2D synchronisé avec portes intelligentes, parquet chêne et zones d’ergonomie.' },
    { cat: 'arch', img: '/showcase/img/designpro-night.jpg', spec: 'Live Sun & Interior Lighting · WebAR', ref: 'desp', tEn: 'Moody Night Architectural Interior Render', tFr: 'Rendu Intérieur Architecture Éclairage Nuit', dEn: 'Toggle warm lamp illumination, night shadows, BOM quotes & 1:1 room mobile WebAR.', dFr: 'Basculez en éclairage de nuit chaleureux, calcul devis m² et projection WebAR 1:1.' },
    { cat: 'jewelry', img: '/showcase/img/jewelry-ring.jpg', spec: '1:1 mm CAD · X-Ray Check · Castable STL', ref: 'jewelry-pro', tEn: 'Two-Tone Cathedral Solitaire 3D Ring', tFr: 'Bague Solitaire Cathédrale Bi-Ton 3D', dEn: 'Faceted GIA gem prongs with live finger try-on, ASET scope & lost-wax STL export.', dFr: 'Sertissage GIA à facettes avec essai sur doigt, scope ASET et export STL cire perdue.' },
    { cat: 'cnc', img: '/showcase/img/vcnc-toolpath.jpg', spec: 'GRBL / Marlin G-Code · 3D Sim', ref: 'vcnc', tEn: '3D Machining Toolpath & Laser Vector CNC', tFr: 'Simulation Parcours d’Usinage 3D & Laser CNC', dEn: 'Real stepover pass verification from PNG, SVG or AutoCAD DXF straight to GRBL G-Code.', dFr: 'Vérification 3D des passes depuis PNG, SVG ou DXF AutoCAD jusqu’au G-Code GRBL.' }
  ];

  const cardsHtml = items.map(it => `
    <article class="sc-card" data-cat="${it.cat}">
      <img src="${it.img}" alt="${esc(isFr ? it.tFr : it.tEn)}" width="800" height="500" loading="lazy" />
      <div class="sc-body">
        <span class="sc-spec">${esc(it.spec)}</span>
        <h2>${esc(isFr ? it.tFr : it.tEn)}</h2>
        <p>${esc(isFr ? it.dFr : it.dEn)}</p>
        <a href="/?ref=${it.ref}" class="cta-primary" style="padding:9px 18px;font-size:0.86rem;">⚡ ${isFr ? 'Personnaliser en 1 Clic' : 'Customize in 1 Click'}</a>
      </div>
    </article>`).join('');

  const styles = `.filters{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:24px}
    .f-btn{padding:8px 16px;border-radius:999px;background:rgba(15,23,42,0.85);border:1px solid rgba(255,255,255,0.14);color:#cbd5e1;font-weight:700;cursor:pointer;font-family:inherit}
    .f-btn.active{background:var(--accent);color:#020617;border-color:var(--accent)}
    .sc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:22px}
    .sc-card{background:var(--surface);border:1px solid rgba(255,255,255,0.09);border-radius:18px;overflow:hidden;display:flex;flex-direction:column}
    .sc-card img{width:100%;height:205px;object-fit:cover;display:block}
    .sc-body{padding:18px;display:flex;flex-direction:column;gap:10px;flex:1}
    .sc-spec{display:inline-block;align-self:flex-start;padding:3px 10px;border-radius:999px;background:rgba(56,189,248,0.16);color:#38bdf8;font-size:0.78rem;font-weight:800}
    .sc-body h2{margin:0;font-size:1.18rem;color:#fff}
    .sc-body p{margin:0;color:var(--muted);font-size:0.92rem;flex:1}`;

  const bodyHtml = `
    <h1>${isFr ? 'Galerie Showcase 3D, Architecture &amp; CNC' : 'Made with Studios-Pro — 3D &amp; CAD Showcase'}</h1>
    <p class="lead">${esc(desc)}</p>
    <div class="filters">
      <button type="button" class="f-btn active" data-f="all">${isFr ? 'Tout' : 'All Projects'}</button>
      <button type="button" class="f-btn" data-f="avatar">${isFr ? 'Avatars 3D' : '3D Avatars'}</button>
      <button type="button" class="f-btn" data-f="arch">${isFr ? 'Architecture 3D' : '3D Architecture'}</button>
      <button type="button" class="f-btn" data-f="jewelry">${isFr ? 'Bijoux CAD' : 'Jewelry CAD'}</button>
      <button type="button" class="f-btn" data-f="cnc">${isFr ? 'Laser & CNC' : 'Laser & CNC'}</button>
    </div>
    <div class="sc-grid">${cardsHtml}</div>
  `;

  const scriptHtml = `<script>
    document.querySelectorAll('.f-btn').forEach(function(b){
      b.addEventListener('click', function(){
        document.querySelectorAll('.f-btn').forEach(function(x){ x.classList.remove('active'); });
        b.classList.add('active');
        var f = b.dataset.f;
        document.querySelectorAll('.sc-card').forEach(function(c){
          c.style.display = (f==='all' || c.dataset.cat===f) ? '' : 'none';
        });
      });
    });
  </script>`;

  return renderShell({
    lang, canonical, altEn: urlEn, altFr: urlFr, title, desc,
    ogImage: 'https://studios-pro.com/og_avatar_3d_studio.jpg',
    jsonLd: {
      '@context': 'https://schema.org', '@type': 'ItemList', name: title, url: canonical,
      itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: isFr ? it.tFr : it.tEn, image: 'https://studios-pro.com' + it.img }))
    },
    styles, bodyHtml, scriptHtml
  });
}

// =========================================================================
// 5. EMBED FREE 3D / AR WIDGET GENERATOR (/embed)
// =========================================================================
function buildEmbedPage(lang) {
  const isFr = lang === 'fr';
  const urlEn = 'https://studios-pro.com/embed';
  const urlFr = 'https://studios-pro.com/fr/embed';
  const canonical = isFr ? urlFr : urlEn;
  const title = isFr
    ? 'Intégrer un Visualiseur 3D & WebAR Gratuit sur Votre Site | Studios-Pro'
    : 'Embed Free Interactive 3D & WebAR Widgets on Your Website | Studios-Pro';
  const desc = isFr
    ? 'Ajoutez gratuitement nos studios WebAR, Avatar 3D, Filament Painting ou Visionneuse STL sur WordPress, Shopify ou votre blog avec un simple code iframe.'
    : 'Embed Studios-Pro interactive STL/GLB viewers, Mobile WebAR, Avatar 3D Studio, or MultiColor 3MF Painter directly inside Shopify, WordPress, Notion, or Etsy sites.';

  const bodyHtml = `
    <h1>${isFr ? 'Intégrer nos Studios 3D &amp; WebAR sur Votre Site (Gratuit)' : 'Embed Free 3D Viewers, WebAR &amp; CAD Studios on Your Site'}</h1>
    <p class="lead">${esc(desc)}</p>
    <section class="panel">
      <div class="grid2">
        <div class="field"><label>${isFr ? 'Choisir le studio à intégrer' : 'Select Studio / Tool'}</label>
          <select id="em-tool">
            <option value="https://studios-pro.com/apps/ar-viewer/?embed=true">WebAR 3D Phone &amp; Desktop Viewer</option>
            <option value="https://studios-pro.com/apps/avatar-3d-studio/?embed=true">Avatar 3D Studio (Photo → Figurine 3D)</option>
            <option value="https://studios-pro.com/apps/filament-painting-studio/?embed=true">Filament Painting Studio (HueForge Alt)</option>
            <option value="https://studios-pro.com/apps/multicolor-3mf-painter/?embed=true">MultiColor 3MF Painter (Bambu AMS)</option>
            <option value="https://studios-pro.com/apps/design-pro-studio/?embed=true">Design Pro Studio v4 (3D Interior CAD)</option>
            <option value="https://studios-pro.com/?embed=true&ref=s3dviewer">Studio 3D CAD Viewer (STL/OBJ/GLB)</option>
          </select>
        </div>
        <div class="field"><label>${isFr ? 'Hauteur (px)' : 'Iframe Height (px)'}</label><input id="em-h" type="number" value="620" min="360" max="1200" /></div>
      </div>
      <div class="field" style="margin-top:16px">
        <label>${isFr ? 'Code HTML à copier-coller' : 'Copy-Paste Embed HTML Snippet'}</label>
        <textarea id="em-code" rows="4" readonly></textarea>
      </div>
      <div class="cta-row"><button type="button" id="em-copy" class="cta-primary">📋 ${isFr ? 'Copier le Code HTML' : 'Copy Embed Code'}</button><span id="em-msg" style="color:#10b981;font-weight:700;align-self:center"></span></div>
    </section>`;

  const scriptHtml = `<script>
  (function(){
    var sel = document.getElementById('em-tool'), h = document.getElementById('em-h'), ta = document.getElementById('em-code'), msg = document.getElementById('em-msg');
    function gen(){
      ta.value = '<iframe src="' + sel.value + '" width="100%" height="' + (parseInt(h.value,10)||620) + '" allow="camera; xr-spatial-tracking; fullscreen" style="border:1px solid rgba(56,189,248,0.25);border-radius:14px;" loading="lazy"></iframe>\\n<p style="text-align:center;font-size:12px;"><a href="https://studios-pro.com/" target="_blank" rel="noopener">Powered by Studios-Pro 3D Suite</a></p>';
    }
    sel.addEventListener('change', gen); h.addEventListener('input', gen); gen();
    document.getElementById('em-copy').addEventListener('click', function(){
      if(navigator.clipboard) navigator.clipboard.writeText(ta.value).catch(function(){});
      msg.textContent = '${isFr ? '✅ Copié !' : '✅ Copied to clipboard!'}';
      setTimeout(function(){ msg.textContent=''; }, 2000);
    });
  })();
  </script>`;

  return renderShell({ lang, canonical, altEn: urlEn, altFr: urlFr, title, desc, jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: canonical }, bodyHtml, scriptHtml });
}

// =========================================================================
// 6. CHROME & EDGE EXTENSIONS HUB (/extensions)
// =========================================================================
function buildExtensionsPage(lang) {
  const isFr = lang === 'fr';
  const urlEn = 'https://studios-pro.com/extensions';
  const urlFr = 'https://studios-pro.com/fr/extensions';
  const canonical = isFr ? urlFr : urlEn;
  const title = isFr
    ? 'Extensions Chrome & Edge Gratuites : Visualiseur 3D STL & WebAR | Studios-Pro'
    : 'Free Chrome & Edge Extensions for 1-Click 3D STL & WebAR Viewing | Studios-Pro';
  const desc = isFr
    ? 'Installez nos extensions gratuites Manifest V3 pour ouvrir n’importe quel fichier STL, OBJ, GLB ou DXF depuis Printables, MakerWorld ou GitHub en 1 clic.'
    : 'Install our lightweight Manifest V3 browser extensions to right-click any STL, OBJ, GLB, or DXF link on Printables, MakerWorld, or GitHub into 3D or WebAR view.';

  const bodyHtml = `
    <h1>${isFr ? 'Extensions Navigateur Gratuites (Chrome, Edge &amp; Brave)' : 'Free Browser Extensions for 1-Click 3D &amp; WebAR'}</h1>
    <p class="lead">${esc(desc)}</p>
    <div class="grid2">
      <div class="panel">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px"><img src="/extension/icon.png" width="48" height="48" alt="CAD 3D Viewer Extension" style="border-radius:10px" /><h2 style="margin:0;color:#fff">Studios-Pro CAD &amp; 3D Viewer</h2></div>
        <p style="color:var(--muted)">${isFr ? 'Ouvrez instantanément tout lien .STL, .OBJ, .GLB ou .DXF depuis le menu contextuel sans télécharger de logiciel.' : 'Right-click any STL, OBJ, GLB, or DXF link on the web to measure, slice, and inspect it immediately in Chrome.'}</p>
        <a href="/extension/studios-pro-extension.zip" download class="cta-primary">⬇️ ${isFr ? 'Télécharger Extension CAD (.ZIP)' : 'Download CAD Extension (.ZIP)'}</a>
      </div>
      <div class="panel">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px"><img src="/extension-ar/icon.png" width="48" height="48" alt="AR 3D Extension" style="border-radius:10px" /><h2 style="margin:0;color:#fff">Studios-Pro AR 3D Viewer</h2></div>
        <p style="color:var(--muted)">${isFr ? 'Générez un QR code WebAR 1:1 en 1 clic à partir de n’importe quel modèle 3D trouvé en ligne.' : 'Send any online 3D model straight into real-scale phone WebAR via instant QR code with one browser click.'}</p>
        <a href="/extension-ar/studios-pro-ar-extension.zip" download class="cta-secondary">⬇️ ${isFr ? 'Télécharger Extension WebAR (.ZIP)' : 'Download AR Extension (.ZIP)'}</a>
      </div>
    </div>
    <section class="panel">
      <h2 style="margin-top:0;color:#38bdf8;">${isFr ? 'Installation Rapide (Manifest V3)' : 'Quick Chrome / Edge Installation (Manifest V3)'}</h2>
      <ol style="color:#cbd5e1;padding-left:20px;line-height:1.8">
        <li>${isFr ? 'Téléchargez et décompressez le fichier .ZIP souhaité.' : 'Download and unzip your preferred extension package above.'}</li>
        <li>${isFr ? 'Ouvrez <code>chrome://extensions</code> (ou <code>edge://extensions</code>) et activez le Mode Développeur.' : 'Open <code>chrome://extensions</code> (or <code>edge://extensions</code>) and toggle Developer Mode on.'}</li>
        <li>${isFr ? 'Cliquez sur « Charger l’extension non empaquetée » et sélectionnez le dossier.' : 'Click "Load unpacked" and select the extracted extension folder.'}</li>
      </ol>
    </section>`;

  return renderShell({
    lang, canonical, altEn: urlEn, altFr: urlFr, title, desc, ogImage: 'https://studios-pro.com/og_ar_viewer.jpg',
    jsonLd: { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Studios-Pro Browser Extensions', operatingSystem: 'Chrome, Microsoft Edge, Brave', applicationCategory: 'BrowserApplication', url: canonical },
    bodyHtml
  });
}

const outputs = [
  ['public/tools/bambu-ams-purge-cost-calculator.html', buildAmsCalculator('en')],
  ['public/fr/tools/bambu-ams-purge-cost-calculator.html', buildAmsCalculator('fr')],
  ['public/tools/laser-kerf-cnc-feeds-calculator.html', buildLaserKerfCalculator('en')],
  ['public/fr/tools/laser-kerf-cnc-feeds-calculator.html', buildLaserKerfCalculator('fr')],
  ['public/tools/ring-size-mm-3d-print-converter.html', buildRingConverter('en')],
  ['public/fr/tools/ring-size-mm-3d-print-converter.html', buildRingConverter('fr')],
  ['public/showcase/index.html', buildShowcaseGallery('en')],
  ['public/fr/showcase/index.html', buildShowcaseGallery('fr')],
  ['public/embed.html', buildEmbedPage('en')],
  ['public/fr/embed.html', buildEmbedPage('fr')],
  ['public/extensions.html', buildExtensionsPage('en')],
  ['public/fr/extensions.html', buildExtensionsPage('fr')]
];

let changed = 0;
for (const [rel, content] of outputs) {
  if (writeIfChanged(path.join(ROOT, rel), content)) changed++;
}
console.log(`Generated/verified ${outputs.length} SEO magnet pages (EN+FR calculators, Showcase, Embed, Extensions). Changed: ${changed}.`);
